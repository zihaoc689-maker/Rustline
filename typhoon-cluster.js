import {clamp} from './catalog.js';
import {airstrikeRearClear,damageAirstrikeCover} from './fortifications.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from './reference-aircraft-layout.js';

const SCATTER_COLUMNS=7,SCATTER_ROWS=6;
const BOMBLET_FIRST_FLIGHT_SECONDS=.28,BOMBLET_IMPACT_WINDOW_SECONDS=.414;
const BOMBLET_SOUND_INTERVAL=7;
export const TYPHOON_RULES=Object.freeze({
 DEFAULT_WIDTH:2200,DEFAULT_DEPTH:1150,MIN_WIDTH:240,MIN_DEPTH:160,MAX_WIDTH:2200,MAX_DEPTH:1150,
 BOMBS_PER_PLANE:2,BOMBLETS_PER_BOMB:SCATTER_COLUMNS*SCATTER_ROWS,BOMBLET_DAMAGE:435,BOMBLET_RADIUS:250,
 BOMBLET_ARMORED_DAMAGE_MULTIPLIER:1.5,
 BOMBLET_SHAKE_STRENGTH:2.6,BOMBLET_SHAKE_CAP:5.5,
 PASS_SECONDS:3.52,SUPPORT_LIFETIME:6.2,LEVEL_ALTITUDE:412.5,ALTITUDE_STEP:50,QUADRANT_HALF_WIDTH:.24,QUADRANT_HALF_DEPTH:.24,
});
export const TYPHOON_PATTERN='typhoon-cluster';

function releaseAt(aircraftPose,strike,plane,releaseX){
 const direction=plane.direction;
 let low=plane.entryAt,high=plane.exitAt;
 for(let i=0;i<28;i++){
  const middle=(low+high)/2;
  if((aircraftPose(strike,plane.index,middle).x-releaseX)*direction<0)low=middle;
  else high=middle;
 }
 return (low+high)/2;
}

export function prepareTyphoonClusters(strike,aircraftPose){
 strike.clusterDrops=0;
 strike.bombletImpacts=0;
 for(const plane of strike.planes){
  plane.attackPattern=TYPHOON_PATTERN;
  plane.clusterDrops=0;
  plane.lastClusterDropAt=-Infinity;
  plane.clusterTargets=Array.from({length:TYPHOON_RULES.BOMBS_PER_PLANE},(_,index)=>{
   const x=strike.x+(index===0?-.25:.25)*plane.direction*strike.width;
   const z=strike.z+(plane.index===0?-.25:.25)*strike.depth;
   const at=releaseAt(aircraftPose,strike,plane,x-plane.direction*85);
   return {x,z,at};
  });
 }
}

function toss(game,strike,plane,pose,{x,z,at}){
 const origin=referenceAircraftPoint(pose,'typhoon',REFERENCE_AIRCRAFT.typhoon.mounts.bombs[plane.clusterDrops]);
 const id=++game.id,payload={id,kind:'cluster',planeId:plane.id,bornAt:at,flightSeconds:.4,origin,
  scatterIndex:plane.index*TYPHOON_RULES.BOMBS_PER_PLANE+plane.clusterDrops,
  target:{x,z,h:(pose.h-7)*.57},...origin,prevX:origin.x,prevZ:origin.z,prevH:origin.h,trail:[origin]};
 strike.projectiles.push(payload);
 plane.clusterDrops++;
 strike.clusterDrops++;
 plane.lastClusterDropAt=game.time-(strike.age-at);
 game.emit('typhoonClusterDrop',{...origin,team:strike.team,supportId:strike.id,planeId:plane.id,payloadId:id});
}

function advanceProjectile(projectile,age){
 const {origin,target,trail}=projectile;
 const t=clamp((age-projectile.bornAt)/projectile.flightSeconds,0,1);
 const vertical=t*t;
 projectile.prevX=projectile.x;
 projectile.prevZ=projectile.z;
 projectile.prevH=projectile.h;
 projectile.x=origin.x+(target.x-origin.x)*t;
 projectile.z=origin.z+(target.z-origin.z)*t;
 projectile.h=origin.h+(target.h-origin.h)*vertical;
 trail.push({x:projectile.x,z:projectile.z,h:projectile.h});
 if(trail.length>6)trail.shift();
 return t>=1;
}

function scatterRandom(seed){
 let state=seed||123456789;
 return ()=>{
  state^=state<<13;
  state^=state>>>17;
  state^=state<<5;
  return (state>>>0)/4294967296;
 };
}

function scatterOffset(cell,count,offset){
 // Keep the outer cells near the edge so every strike covers the whole quadrant.
 if(cell===0)offset*=.5;
 if(cell===count-1)offset=.5+offset*.5;
 return 2*(cell+offset)/count-1;
}

function separation(game,strike,payload){
 const {target:origin,planeId,id}=payload,at=payload.bornAt+payload.flightSeconds;
 const effect={radius:84,life:.42,duration:.42,team:strike.team,sourceId:id};
 game.effect('typhoonClusterBurst',origin,effect);
 game.emit('typhoonClusterBurst',{...origin,team:strike.team,supportId:strike.id,planeId,payloadId:id});
 // Draw each canister's scatter from a separate stream so update timing and combat RNG cannot move its landing points.
 const seed=Math.imul(Number(game.config?.seed),0x9e3779b9)^Math.imul(strike.id,0x85ebca6b)^Math.imul(payload.scatterIndex+1,0xc2b2ae35);
 const random=scatterRandom(seed);
 const targets=Array.from({length:TYPHOON_RULES.BOMBLETS_PER_BOMB},(_,index)=>{
  const column=index%SCATTER_COLUMNS,row=Math.floor(index/SCATTER_COLUMNS);
  return {x:origin.x+scatterOffset(column,SCATTER_COLUMNS,random())*strike.width*TYPHOON_RULES.QUADRANT_HALF_WIDTH,
   z:origin.z+scatterOffset(row,SCATTER_ROWS,random())*strike.depth*TYPHOON_RULES.QUADRANT_HALF_DEPTH,h:0};
 });
 for(let index=targets.length-1;index>0;index--){
  const other=Math.floor(random()*(index+1));
  [targets[index],targets[other]]=[targets[other],targets[index]];
 }
 for(const [index,target] of targets.entries()){
  const flightSeconds=BOMBLET_FIRST_FLIGHT_SECONDS+BOMBLET_IMPACT_WINDOW_SECONDS*index/(targets.length-1),projectileId=++game.id;
  strike.projectiles.push({id:projectileId,kind:'bomblet',index,planeId,payloadId:id,bornAt:at,
   flightSeconds,origin,target,...origin,prevX:origin.x,prevZ:origin.z,prevH:origin.h,trail:[origin]});
 }
}

function blast(game,strike,piece,insideAirstrike){
 const {target:point,planeId}=piece,team=strike.team;
 const radius=TYPHOON_RULES.BOMBLET_RADIUS,damage=TYPHOON_RULES.BOMBLET_DAMAGE;
 const attacker={id:planeId,team,ownerFaction:strike.ownerFaction,x:point.x,z:point.z,reportSupport:'typhoon'};
 strike.bombletImpacts++;
 strike.impacts++;
 if(!airstrikeRearClear(game,team,point))return;
 game.effect('typhoonBombletBlast',point,{radius,life:.38,duration:.38,team,sourceId:piece.id});
 game.effect('cameraShake',point,{kind:'typhoonBomblet',life:.14,duration:.14,strength:TYPHOON_RULES.BOMBLET_SHAKE_STRENGTH,startedAt:game.time,sourceId:piece.id,allowAfterVictory:true});
 // Sample the impact sequence at the real contact points so the dense salvo
 // leaves room in the audio mix for the separate canister bursts.
 if(piece.index%BOMBLET_SOUND_INTERVAL===0){
  game.emit('explosion',{...point,team,weapon:'TyphoonBomblet',kind:'typhoon',support:true,
   supportId:strike.id,planeId,radius,bombletIndex:piece.index,payloadId:piece.payloadId});
 }
 for(const unit of game.blastCandidates?.(point,radius)||game.combatants?.()||game.units){
  if(unit.team===team||unit.hp<=0||['death','ride'].includes(unit.state)||(unit.h??0)>100||!insideAirstrike(strike,unit)||!airstrikeRearClear(game,team,unit))continue;
  const d=Math.hypot(unit.x-point.x,unit.z-point.z);
  if(d>=radius)continue;
  const vehicleMultiplier=unit.kind==='tank'||unit.vehicleKind==='bradley'?TYPHOON_RULES.BOMBLET_ARMORED_DAMAGE_MULTIPLIER:1;
  game.hit(unit,damage*(1-d/radius)*vehicleMultiplier,{attacker,kind:'blast',knockback:.35});
 }
 damageAirstrikeCover(game,point,radius,damage,attacker,{within:cover=>insideAirstrike(strike,cover)});
}

export function updateTyphoonClusters(game,strike,aircraftPose,insideAirstrike){
 for(const plane of strike.planes){
  let next=plane.clusterTargets[plane.clusterDrops];
  while(next&&next.at<=strike.age+1e-8){
   toss(game,strike,plane,aircraftPose(strike,plane.index,next.at),next);
   next=plane.clusterTargets[plane.clusterDrops];
  }
 }
 // Resolve canisters and their payloads by impact time, including a tick that
 // spans release, separation, and impacts in one update.
 const timeOf=p=>p.bornAt+p.flightSeconds;
 const laterFirst=(a,b)=>timeOf(b)-timeOf(a)||b.id-a.id;
 const pending=[];
 strike.projectiles.sort(laterFirst);
 while(strike.projectiles.length){
  const piece=strike.projectiles.pop();
  if(!advanceProjectile(piece,strike.age)){pending.push(piece);continue;}
  if(piece.kind==='cluster'){
   separation(game,strike,piece);
   strike.projectiles.sort(laterFirst);
  }else blast(game,strike,piece,insideAirstrike);
 }
 strike.projectiles.push(...pending);
}
