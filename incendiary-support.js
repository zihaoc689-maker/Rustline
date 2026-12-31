import {skyFrame} from './scene-weather.js';
import {bonuses} from './veterancy.js';
import {disturbScene} from './scene-state.js';
import {recordFieldEvent} from './field-effects.js';
import {WORLD,clamp,distance} from './catalog.js';
import {emitMissileSmoke,RAFALE_MISSILE_SMOKE_RULES} from './missile-smoke.js';
import {leopardControlDurationMultiplier,supportFaction} from './faction-support.js';
import {sweepZtz100Missile} from './ztz100-passives.js';
import {sweepAegisMissile,interceptAegisMissile} from './ultimate-air-defense.js';
import {arcadeMissileArc,arcadeMissileArrival,arcadeMissilePace} from './missile-support.js';
import {airstrikeForwardPoint,airstrikeRearClear,damageAirstrikeCover,isHostileSandbag} from './fortifications.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from './reference-aircraft-layout.js';

const PASS_SPEED=1796.875,DROP_GAP_SECONDS=.16;
export const INCENDIARY_RULES=Object.freeze({
 AREAS:3,RADIUS:297,MIN_SEPARATION:110,COST:300,COOLDOWN:65,
 EDGE_CLEARANCE:260,ENTRY_GAP_SECONDS:.8,PASS_SPEED,LEVEL_ALTITUDE:425,ALTITUDE_STEP:24,
 BOMBS_PER_PLANE:2,DROP_GAP_SECONDS,BOMB_HALF_SPACING:PASS_SPEED*DROP_GAP_SECONDS/2,
 IGNITION_RADIUS:165,IGNITION_INFANTRY_DAMAGE:120,IGNITION_VEHICLE_DAMAGE:126,IGNITION_EDGE_SCALE:.35,FLASH_SECONDS:.5,
 IMPACT_SHAKE_SECONDS:.42,IMPACT_SHAKE_STRENGTH:12,IMPACT_SHAKE_MAX_PIXELS:10,
 GROUND_SECONDS:16,INFANTRY_STICK_SECONDS:4,VEHICLE_STICK_SECONDS:5,TICK_SECONDS:.25,
 INFANTRY_GROUND_DPS:85.5,INFANTRY_STICK_DPS:31.5,VEHICLE_GROUND_DPS:135,VEHICLE_STICK_DPS:48.6,VEHICLE_SPEED_MULTIPLIER:.75,
});

export const RAFALE_RULES=Object.freeze({
 PLANES:3,MISSILES_PER_PLANE:6,SEARCH_RADIUS:950,ENTRY_GAP_SECONDS:.8,LAUNCH_GAP_SECONDS:.18,FIRST_LAUNCH_LEAD:2000,
 MISSILE_SPEED:1464,MAX_FLIGHT_SECONDS:3.2,IMPACT_RADIUS:285,DAMAGE:415,VEHICLE_MULTIPLIER:2,
 TURN_RADIANS_PER_SECOND:Math.PI*16/15,LOCK_TOLERANCE:12,RELOCK_FUSE_RADIUS:60,
 IMPACT_SHAKE_SECONDS:.35,IMPACT_SHAKE_STRENGTH:9,IMPACT_SHAKE_MAX_PIXELS:12,
});

export const THERMOBARIC_RULES=Object.freeze({
 RADIUS:598,BURST_RADIUS:218.5,BURST_INFANTRY_DAMAGE:320,WAVE_INFANTRY_DAMAGE:780,
 VEHICLE_DAMAGE_MULTIPLIER:3,VEHICLE_DISABLE_SECONDS:4,
 INFANTRY_DISABLE_SECONDS:4,INFANTRY_KNOCKBACK_MULTIPLIER:1.5,
 WAVE_DELAY_SECONDS:.18,WAVE_SECONDS:.46,EDGE_DAMAGE_MULTIPLIER:.15,
 VISUAL_SECONDS:1.85,BURST_SHAKE_SECONDS:.62,BURST_SHAKE_STRENGTH:16,WAVE_SHAKE_SECONDS:.42,WAVE_SHAKE_STRENGTH:11,SHAKE_MAX_PIXELS:14,
});

const epsilon=1e-8;
const fireTarget=u=>u.hp>0&&!u.invulnerable&&!['death','ride'].includes(u.state);
const armored=u=>u.kind==='tank'||u.vehicleKind==='bradley';
const rafaleGroundTarget=(u,world)=>fireTarget(u)&&u.state!=='wounded'&&(u.h??0)<=95&&
 u.x>=0&&u.x<=world.width&&u.z>=0&&u.z<=world.depth;

export function burningArmorSpeedMultiplier(unit){
 return unit.burning?.remaining>epsilon?INCENDIARY_RULES.VEHICLE_SPEED_MULTIPLIER:1;
}

export function thermobaricDisabled(unit,time){
 return (unit.disabledUntil??0)>time+epsilon;
}
export {thermobaricDisabled as vehicleThermobaricDisabled};

export function incendiaryAttackPattern(game,team,ownerFaction){
 return !game.usesLegacyFactions&&supportFaction(game,team,ownerFaction)==='ru'?'thermobaric':undefined;
}

const payloadRadius=attackPattern=>attackPattern==='thermobaric'?THERMOBARIC_RULES.RADIUS:INCENDIARY_RULES.RADIUS;

export function incendiaryHorizontalReach(attackPattern){
 return payloadRadius(attackPattern)+(attackPattern==='thermobaric'?0:INCENDIARY_RULES.BOMB_HALF_SPACING);
}

export function incendiaryBombCenters({x,z},attackPattern){
 if(attackPattern==='thermobaric')return [{x,z}];
 const offset=INCENDIARY_RULES.BOMB_HALF_SPACING;
 return [{x:x-offset,z},{x:x+offset,z}];
}

export function normalizeIncendiaryTarget(target,world,{partial=false,attackPattern}={}){
 const rules=INCENDIARY_RULES,marginX=incendiaryHorizontalReach(attackPattern)+10,marginZ=payloadRadius(attackPattern)+10,source=target?.areas;
 if(!Array.isArray(source)||source.length>rules.AREAS||!partial&&source.length!==rules.AREAS||
  !Number.isFinite(world.width)||world.width<2*marginX||!Number.isFinite(world.depth)||world.depth<2*marginZ)return null;
 const areas=[];
 for(const point of source){
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.z))return null;
  const area={x:clamp(point.x,marginX,world.width-marginX),z:clamp(point.z,marginZ,world.depth-marginZ)};
  if(areas.some(a=>distance(a,area)<rules.MIN_SEPARATION-epsilon))return null;
  areas.push(area);
 }
 if(partial)return {areas};
 return {areas,x:areas.reduce((sum,a)=>sum+a.x,0)/areas.length,z:areas.reduce((sum,a)=>sum+a.z,0)/areas.length};
}

/** Choose distinct clusters, using nearby empty ground as a fallback. */
export function chooseIncendiaryTarget(enemies,world,{attackPattern,team}={}){
 if(!enemies.length)return null;
 const radius=payloadRadius(attackPattern),reach=incendiaryHorizontalReach(attackPattern),{AREAS}=INCENDIARY_RULES,remaining=new Set(enemies),areas=[];
 const partial={partial:true,attackPattern};
 const candidate=point=>normalizeIncendiaryTarget({areas:[team===undefined?point:airstrikeForwardPoint(world,team,point,reach)]},world,partial)?.areas[0];
 const candidates=enemies.map(candidate).filter(Boolean);
 const anchor=candidates[0];if(!anchor)return null;
 for(const x of [-1,0,1])for(const z of [-1,0,1]){
  const point=candidate({x:anchor.x+x*radius,z:anchor.z+z*radius});
  if(point)candidates.push(point);
 }
 for(let i=0;i<AREAS;i++){
  let best,cluster=[];
  for(const point of candidates){
   if(!normalizeIncendiaryTarget({areas:[...areas,point]},world,partial))continue;
   const centers=incendiaryBombCenters(point,attackPattern),group=[];
   for(const u of remaining)if(centers.some(center=>distance(u,center)<=radius))group.push(u);
   if(!best||group.length>cluster.length){best=point;cluster=group;}
  }
  if(!best)return null;
  areas.push(best);for(const u of cluster)remaining.delete(u);
 }
 const target=normalizeIncendiaryTarget({areas},world,{attackPattern});
 return target&&{...target,count:enemies.length-remaining.size};
}

export function normalizeRafaleTarget(target,world){
 const margin=25;
 if(![target?.x,target?.z,world.width,world.depth].every(Number.isFinite)||world.width<2*margin||world.depth<2*margin)return null;
 return {x:clamp(target.x,margin,world.width-margin),z:clamp(target.z,margin,world.depth-margin)};
}

export function chooseRafaleTarget(enemies,world,team){
 const groundTargets=enemies.filter(u=>rafaleGroundTarget(u,world));
 let best=null,bestArmored=0;
 for(const enemy of groundTargets){
  const candidate=team===undefined?enemy:airstrikeForwardPoint(world,team,enemy,RAFALE_RULES.SEARCH_RADIUS);
  const point=normalizeRafaleTarget(candidate,world);if(!point)continue;
  let count=0,armoredCount=0;
  for(const other of groundTargets){
   if(distance(point,other)>RAFALE_RULES.SEARCH_RADIUS)continue;
   count++;
   if(armored(other))armoredCount++;
  }
  if(!best||armoredCount>bestArmored||armoredCount===bestArmored&&count>best.count){
   best={...point,count};bestArmored=armoredCount;
  }
 }
 return best;
}

function updateFlightPose(plane,age){
 const progress=clamp((age-plane.entryAt)/(plane.exitAt-plane.entryAt),0,1);
 const visible=age>=plane.entryAt&&age<plane.exitAt;
 Object.assign(plane,{visible,active:visible,x:plane.entryX+(plane.exitX-plane.entryX)*progress});
}

export function createIncendiarySupport(team,target,id,world,ownerFaction){
 const rules=INCENDIARY_RULES,direction=team===0?1:-1;
 const attackPattern=incendiaryAttackPattern(world,team,ownerFaction),thermobaric=attackPattern==='thermobaric',radius=payloadRadius(attackPattern);
 const left=-rules.EDGE_CLEARANCE,right=world.width+rules.EDGE_CLEARANCE;
 const standardEntryX=direction===1?left:right,exitX=direction===1?right:left;
 const model=thermobaric?'su34':'f4e',vx=rules.PASS_SPEED*direction;
 // Sort the releases along the flight path for either team.
 const sorted=target.areas.slice().sort((a,b)=>direction*(a.x-b.x)||a.z-b.z);
 const passes=sorted.map((center,i)=>{
  const h=rules.LEVEL_ALTITUDE+i*rules.ALTITUDE_STEP;
  const mount=referenceAircraftPoint({x:0,z:center.z,h,direction},model,REFERENCE_AIRCRAFT[model].mounts.bombs[0]);
  const flightSeconds=Math.sqrt(2*mount.h/WORLD.gravity);
  const centers=incendiaryBombCenters(center,attackPattern);
  if(direction<0)centers.reverse();
  return {h,mount,flightSeconds,drops:centers.map(area=>({...area,releaseX:area.x-mount.x-vx*flightSeconds}))};
 });
 // Include enough inbound airspace even when the first hardpoint release is off-map.
 const entryX=direction*Math.min(direction*standardEntryX,...passes.map(pass=>direction*pass.drops[0].releaseX-rules.PASS_SPEED*.1));
 const crossingSeconds=Math.abs(exitX-entryX)/rules.PASS_SPEED;
 const areas=[];
 const planes=passes.map(({h,mount,flightSeconds,drops},i)=>{
  const planeId=`${id}:${model}:${i+1}`,entryAt=i*rules.ENTRY_GAP_SECONDS;
  const releaseAt=entryAt+Math.abs(drops[0].releaseX-entryX)/rules.PASS_SPEED;
  const plane={id:planeId,model,aircraft:thermobaric?'Su-34':'F-4E',index:i,team,direction,entryAt,releaseAt,exitAt:entryAt+crossingSeconds,
   entryX,exitX,z:drops[0].z,h,pitch:0,bank:0,enginePower:.92,released:false};
  for(const [bombIndex,{x,z,releaseX}] of drops.entries()){
   const at=entryAt+Math.abs(releaseX-entryX)/rules.PASS_SPEED,releasePoint={...mount,x:releaseX+mount.x};
   areas.push({x,z,radius,planeId,planeIndex:i,bombIndex,releaseAt:at,releaseHeight:h,releasePoint,flightSeconds,
    impactAt:at+flightSeconds,released:false,impacted:false});
  }
  updateFlightPose(plane,0);return plane;
 });
 const endOfPayload=areas.at(-1).impactAt+(thermobaric?THERMOBARIC_RULES.VISUAL_SECONDS:0);
 return {id,kind:'incendiary',team,x:target.x,z:target.z,age:0,areas,planes,bombs:[],
  life:Math.max(endOfPayload,planes.at(-1).exitAt),impacts:0,...(thermobaric?{attackPattern:'thermobaric'}:{})};
}

export function createRafaleSupport(team,target,id,world){
 const rules=RAFALE_RULES,flight=INCENDIARY_RULES,direction=team===0?1:-1;
 const firstLaunchX=target.x-direction*rules.FIRST_LAUNCH_LEAD;
 // Extend the inbound pass when an edge selection needs an off-map launch.
 const entryForLaunch=firstLaunchX-direction*flight.PASS_SPEED*.1;
 const entryX=direction===1?Math.min(-flight.EDGE_CLEARANCE,entryForLaunch):Math.max(world.width+flight.EDGE_CLEARANCE,entryForLaunch);
 const exitX=direction===1?world.width+flight.EDGE_CLEARANCE:-flight.EDGE_CLEARANCE;
 const crossingSeconds=Math.abs(exitX-entryX)/flight.PASS_SPEED;
 const first=Math.abs(firstLaunchX-entryX)/flight.PASS_SPEED;
 const planes=[],launches=[];
 for(let i=0;i<rules.PLANES;i++){
  const entryAt=i*rules.ENTRY_GAP_SECONDS,releaseAt=entryAt+first,exitAt=entryAt+crossingSeconds;
  const plane={id:`${id}:rafale:${i+1}`,model:'rafale',aircraft:'Rafale',index:i,team,direction,entryAt,releaseAt,exitAt,
   entryX,exitX,z:clamp(target.z+(i-1)*42,25,world.depth-25),h:flight.LEVEL_ALTITUDE+i*flight.ALTITUDE_STEP,
   pitch:0,bank:0,enginePower:.92,released:false,missileShots:0,lastMissileLaunchAt:-Infinity};
  updateFlightPose(plane,0);planes.push(plane);
  for(let slot=0;slot<rules.MISSILES_PER_PLANE;slot++)launches.push({plane,slot,at:releaseAt+slot*rules.LAUNCH_GAP_SECONDS});
 }
 // Staggered aircraft can be launching at the same time. Advance missiles in launch order.
 launches.sort((a,b)=>a.at-b.at);
 return {id,kind:'incendiary',attackPattern:'rafale-guided',team,x:target.x,z:target.z,age:0,
  life:planes.at(-1).exitAt+rules.MAX_FLIGHT_SECONDS,areas:[],planes,bombs:[],missiles:[],
  launches,launchIndex:0,missileTime:0,missileShots:0,impacts:0,locksByTarget:new Map()};
}

const lockable=(unit,s,world)=>unit.team!==s.team&&rafaleGroundTarget(unit,world)&&airstrikeRearClear(world,s.team,unit);

function selectRafaleLock(game,s){
 // Spread locks across the entire mission. Each round starts with armored targets.
 let best,bestLoad=Infinity,bestArmor=-1,bestDistance=Infinity;
 for(const unit of game.combatants?.()||game.units){
  if(!lockable(unit,s,game))continue;
  const range=distance(unit,s);
  if(range>RAFALE_RULES.SEARCH_RADIUS)continue;
  const load=s.locksByTarget.get(unit.id)??0,armor=Number(armored(unit));
  if(load<bestLoad||load===bestLoad&&(armor>bestArmor||armor===bestArmor&&range<bestDistance)){
   best=unit;bestLoad=load;bestArmor=armor;bestDistance=range;
  }
 }
 return best;
}

function assignRafaleLock(s,missile,target){
 const previous=missile.targetId,counts=s.locksByTarget;
 if(previous!==undefined){
  const count=counts.get(previous);
  if(count>1)counts.set(previous,count-1);
  else counts.delete(previous);
 }
 missile.target=target;
 missile.targetId=target?.id;
 if(target)counts.set(target.id,(counts.get(target.id)??0)+1);
}

function rafaleAim(missile,target){
 const dx=target.x-missile.x,dz=target.z-missile.z,dh=-missile.h,pathLength=Math.hypot(dx,dz,dh);
 const scale=pathLength>epsilon?1/pathLength:0;
 return {dx:dx*scale,dz:dz*scale,dh:dh*scale,pathLength};
}

function launchRafaleMissile(game,s,{plane,slot,at},frameStart){
 const target=selectRafaleLock(game,s);if(!target)return;
 const progress=(at-plane.entryAt)/(plane.exitAt-plane.entryAt),aircraftX=plane.entryX+(plane.exitX-plane.entryX)*progress;
 const {x,z,h}=referenceAircraftPoint({...plane,x:aircraftX},'rafale',REFERENCE_AIRCRAFT.rafale.mounts.missiles[slot%2]);
 const launchedAt=game.time-Math.max(0,s.age-Math.max(at,frameStart));
 const missile={id:++game.id,kind:'rafaleMissile',sourceId:s.id,team:s.team,planeId:plane.id,slot,x,z,h,age:0,launchedAt};
 assignRafaleLock(s,missile,target);
 const {dx,dz,dh}=rafaleAim(missile,target),speed=RAFALE_RULES.MISSILE_SPEED;
 missile.vx=dx*speed;missile.vz=dz*speed;missile.vh=dh*speed;
 s.missiles.push(missile);
 plane.released=true;plane.missileShots++;plane.lastMissileLaunchAt=launchedAt;s.missileShots++;
 game.emit('missileLaunch',{kind:missile.kind,team:s.team,supportId:s.id,projectileId:missile.id,planeId:plane.id,slot,targetId:target.id,x,z,h,launchedAt});
}

function impactRafaleMissile(game,s,p,point,dt,frameOffset){
 const rules=RAFALE_RULES,attacker={id:s.id,team:s.team,ownerFaction:s.ownerFaction,...point,reportSupport:'rafale'};
 if(interceptAegisMissile(game,p,point,rules.DAMAGE)){
  p.intercepted=true;assignRafaleLock(s,p);return;
 }
 const elapsed=Math.max(0,dt-frameOffset),duration=.88,life=duration-elapsed;
 s.impacts++;
 if(!airstrikeRearClear(game,s.team,point))return;
 if(life>epsilon)game.effect('missileExplosion',point,{kind:'rafaleGuided',life,duration,radius:rules.IMPACT_RADIUS,team:s.team,sourceId:p.id});
 if(elapsed<rules.IMPACT_SHAKE_SECONDS)game.effect('cameraShake',point,{kind:'rafaleGuided',life:rules.IMPACT_SHAKE_SECONDS-elapsed,
  duration:rules.IMPACT_SHAKE_SECONDS,strength:rules.IMPACT_SHAKE_STRENGTH,maxPixels:rules.IMPACT_SHAKE_MAX_PIXELS,
  startedAt:game.time-elapsed,sourceId:p.id,allowAfterVictory:true});
 game.emit('explosion',{kind:'rafaleMissile',support:true,supportId:s.id,projectileId:p.id,planeId:p.planeId,targetId:p.targetId,team:s.team,radius:rules.IMPACT_RADIUS,...point});
 for(const other of game.combatants?.()||game.units){
  if(other.team===s.team||!fireTarget(other)||(other.h??0)>95||!airstrikeRearClear(game,s.team,other))continue;
  const range=distance(point,other);if(range>=rules.IMPACT_RADIUS)continue;
  const amount=rules.DAMAGE*(1-range/rules.IMPACT_RADIUS)*(armored(other)?rules.VEHICLE_MULTIPLIER:1);
  game.hit(other,amount,{attacker,kind:'blast'});
 }
 damageAirstrikeCover(game,point,rules.IMPACT_RADIUS,rules.DAMAGE,attacker);
}

function selfDetonateRafaleMissile(game,s,p,dt,frameOffset){
 const {x,z,h}=p;
 assignRafaleLock(s,p);
 p.expired=true;
 impactRafaleMissile(game,s,p,{x,z,h},dt,frameOffset);
}

function advanceRafaleMissiles(game,s,from,to,frameStart,dt){
 const units=new Set(game.combatants?.()||game.units);
 // Small slices retain moving locks and process each hit before choosing the next lock.
 for(let time=from;time+epsilon<to&&s.missiles.length;){
  const span=Math.min(1/60,to-time),frameOffset=clamp(time-frameStart,0,dt);
  for(const p of s.missiles){
   if(!units.has(p.target)||!lockable(p.target,s,game)){
    assignRafaleLock(s,p,selectRafaleLock(game,s));
    if(!p.target){selfDetonateRafaleMissile(game,s,p,dt,frameOffset);continue;}
    p.relockSpeed??=Math.hypot(p.vx,p.vz,p.vh);
   }
   const {MISSILE_SPEED,TURN_RADIANS_PER_SECOND,LOCK_TOLERANCE,MAX_FLIGHT_SECONDS}=RAFALE_RULES;
   const aim=rafaleAim(p,p.target),remaining=Math.max(0,MAX_FLIGHT_SECONDS-p.age);
   const target={x:p.target.x,z:p.target.z,h:0};
   if(aim.pathLength<=epsilon){
    p.expired=true;impactRafaleMissile(game,s,p,target,dt,frameOffset);
    continue;
   }
   const previous=Math.hypot(p.vx,p.vz,p.vh);
   const current={dx:p.vx/previous,dz:p.vz/previous,dh:p.vh/previous};
   const from={x:p.x,z:p.z,h:p.h},startAge=p.age;
   const available=Math.min(span,remaining);
   const stepSpeed=p.relockSpeed??previous;
   const endSpeed=p.relockSpeed??arcadeMissilePace(current,aim,aim.pathLength,MISSILE_SPEED,TURN_RADIANS_PER_SECOND,previous,available);
   const arc=arcadeMissileArc(from,current,aim,stepSpeed,TURN_RADIANS_PER_SECOND,endSpeed,available);
   const end=arc.poseAt(available);
   // A last-moment relock can be inside the turning circle. Fuse on the
   // closest pass so the heading and speed can stay continuous.
   const fuseRadius=p.relockSpeed===undefined?LOCK_TOLERANCE:RAFALE_RULES.RELOCK_FUSE_RADIUS;
   const arrived=arcadeMissileArrival(from,end,target,arc,fuseRadius);
   const elapsed=arrived?.elapsed??available;
   const {x,z,h,dx,dz,dh,speed}=arrived?.point??end;
   Object.assign(p,{x,z,h,vx:dx*speed,vz:dz*speed,vh:dh*speed,age:startAge+elapsed});
   const hit=sweepAegisMissile(game,p,from,p,RAFALE_RULES.DAMAGE)??sweepZtz100Missile(game,p,from,p,target,RAFALE_RULES.IMPACT_RADIUS,
    tank=>fireTarget(tank)&&(tank.h??0)<=95&&airstrikeRearClear(game,s.team,tank));
   const smokeEnd=hit?startAge+arc.elapsedAt(Math.hypot(hit.x-from.x,hit.z-from.z,hit.h-from.h)/
    Math.max(epsilon,Math.hypot(x-from.x,z-from.z,h-from.h)),elapsed):p.age;
   const smoke=RAFALE_MISSILE_SMOKE_RULES;
   emitMissileSmoke(game,p,(_,sample)=>{
    const pose=arc.poseAt(clamp(sample-startAge,0,elapsed)),offset=smoke.NOZZLE_OFFSET;
    return {x:pose.x-pose.dx*offset,z:pose.z-pose.dz*offset,h:Math.max(0,pose.h-pose.dh*offset)};
   },0,smokeEnd,elapsed,frameOffset,smoke.STEP_SECONDS);
   if(hit){
    Object.assign(p,hit);
    assignRafaleLock(s,p);
    p.intercepted=p.expired=true;
    continue;
   }
   if(arrived){
    impactRafaleMissile(game,s,p,arrived.distance<=LOCK_TOLERANCE?target:{x,z,h},dt,frameOffset+elapsed);
    p.expired=true;
   }else if(remaining<=elapsed+epsilon)selfDetonateRafaleMissile(game,s,p,dt,frameOffset+elapsed);
  }
  s.missiles=s.missiles.filter(p=>!p.expired);time+=span;
 }
}

function updateRafaleSupport(game,s,dt){
 const frameStart=s.age-dt;
 for(const plane of s.planes)updateFlightPose(plane,s.age);
 while(s.launchIndex<s.launches.length&&s.launches[s.launchIndex].at<=s.age+epsilon){
  const launch=s.launches[s.launchIndex++];
  advanceRafaleMissiles(game,s,s.missileTime,launch.at,frameStart,dt);
  launchRafaleMissile(game,s,launch,frameStart);s.missileTime=launch.at;
 }
 advanceRafaleMissiles(game,s,s.missileTime,s.age,frameStart,dt);s.missileTime=s.age;
 if(s.age>=s.planes.at(-1).exitAt&&!s.missiles.length)s.life=0;
}

// The vehicle or runner has already delivered its blast. Start just the flame
// field here, with no aircraft, second flash, ignition damage, or second report.
export function igniteAssaultGround(game,source,rules){
 const {x,z,team,ownerFaction,id:sourceId,bannerTruck}=source;
 const duration=rules.fireSeconds*(1-.2*skyFrame(game).rain);
 const zone={id:++game.id,sourceId,team,ownerFaction,x,z,radius:rules.radius,age:0,life:duration,duration,
  groundAssault:true,reportSupport:bannerTruck?'truckBlast':'runnerBlast'};
 game.incendiaryZones.push(zone);
 recordFieldEvent(game,'burn',zone,zone);
 return zone;
}

function ignite(game,s,area,plane,dt){
 const rules=INCENDIARY_RULES;
 area.impacted=true;s.impacts++;
 // Ground life starts at the impact frame, and stays independent of the plane.
 const offset=clamp(dt-(s.age-area.impactAt),0,dt),duration=rules.GROUND_SECONDS*(1-.2*skyFrame(game).rain);
 const zone={id:++game.id,sourceId:s.id,team:s.team,ownerFaction:s.ownerFaction,planeId:plane.id,x:area.x,z:area.z,radius:area.radius,reportSupport:'incendiary',
  age:-offset,life:duration+offset,duration,ignitionRadius:rules.IGNITION_RADIUS,flashSeconds:rules.FLASH_SECONDS};
 game.incendiaryZones.push(zone);
 recordFieldEvent(game,'burn',area,zone);
 disturbScene(game,'burn',area,{radius:rules.IGNITION_RADIUS});
 game.emit('explosion',{x:area.x,z:area.z,team:s.team,kind:'incendiary',support:true,supportId:s.id,planeId:plane.id,radius:rules.IGNITION_RADIUS});
 const shakeAge=clamp(s.age-area.impactAt,0,dt),shakeLife=rules.IMPACT_SHAKE_SECONDS-shakeAge;
 if(shakeLife>epsilon)game.effect('cameraShake',area,{life:shakeLife,duration:rules.IMPACT_SHAKE_SECONDS,
  strength:rules.IMPACT_SHAKE_STRENGTH,maxPixels:rules.IMPACT_SHAKE_MAX_PIXELS,startedAt:game.time-shakeAge,sourceId:zone.id,kind:'incendiary'});
 const attacker={id:s.id,team:s.team,ownerFaction:s.ownerFaction,x:area.x,z:area.z,reportSupport:'incendiary'};
 for(const u of game.blastCandidates?.(area,rules.IGNITION_RADIUS)||game.combatants?.()||game.units){
  if(u.team===s.team||!fireTarget(u)||(u.h??0)>95||!airstrikeRearClear(game,s.team,u))continue;
  const d=distance(area,u);if(d>rules.IGNITION_RADIUS)continue;
  const base=armored(u)?rules.IGNITION_VEHICLE_DAMAGE:rules.IGNITION_INFANTRY_DAMAGE;
  const scale=1-(1-rules.IGNITION_EDGE_SCALE)*d/rules.IGNITION_RADIUS;
  game.hit(u,base*scale,{attacker,kind:'blast'});
 }
 damageAirstrikeCover(game,area,rules.IGNITION_RADIUS,rules.IGNITION_INFANTRY_DAMAGE,attacker,{edgeScale:rules.IGNITION_EDGE_SCALE});
}

function hitThermobaricTargets(game,s,area,outerRadius,dt,wave=false){
 const rules=THERMOBARIC_RULES,innerRadius=wave?area.waveRadius:0;
 const damageRadius=wave?area.radius:rules.BURST_RADIUS,hitIds=wave?area.waveHitIds:null;
 const infantryDamage=wave?rules.WAVE_INFANTRY_DAMAGE:rules.BURST_INFANTRY_DAMAGE;
 const attacker={id:s.id,team:s.team,ownerFaction:s.ownerFaction,x:area.x,z:area.z,reportSupport:'thermobaric'};
 for(const unit of game.blastCandidates?.(area,outerRadius)||game.combatants?.()||game.units){
  if(unit.team===s.team||!fireTarget(unit)||(unit.h??0)>95||hitIds?.has(unit.id)||!airstrikeRearClear(game,s.team,unit))continue;
  const d=distance(area,unit);if(d<innerRadius||d>outerRadius+epsilon)continue;
  const falloff=1-(1-rules.EDGE_DAMAGE_MULTIPLIER)*clamp(d/damageRadius,0,1);
  const vehicle=armored(unit),damage=infantryDamage*falloff*(vehicle?rules.VEHICLE_DAMAGE_MULTIPLIER:1);
  const priorShield=unit.forcefield?.hp??0;
  const dealt=game.hit(unit,damage,{attacker,kind:'blast',forceKnockback:!vehicle,knockbackScale:rules.INFANTRY_KNOCKBACK_MULTIPLIER});
  const infantry=unit.kind==='human'||unit.kind==='monster';
  const affected=dealt>0||(unit.forcefield?.hp??0)<priorShield||(infantry&&unit.state==='wounded');
  if((vehicle||infantry)&&affected&&unit.hp>0){
   const arrivalAge=area.impactAt+(wave?rules.WAVE_DELAY_SECONDS+rules.WAVE_SECONDS*d/damageRadius:0);
   const hitTime=game.time-clamp(s.age-arrivalAge,0,dt);
   const duration=vehicle?rules.VEHICLE_DISABLE_SECONDS*leopardControlDurationMultiplier(game,unit):rules.INFANTRY_DISABLE_SECONDS;
   unit.disabledUntil=Math.max(unit.disabledUntil??0,hitTime+duration*bonuses(unit).disable);
   if(unit.bossStrike){delete unit.bossStrike;unit.bossAttackWindup=0;}
  }
  hitIds?.add(unit.id);
 }
 damageAirstrikeCover(game,area,damageRadius,infantryDamage,attacker,
  {edgeScale:rules.EDGE_DAMAGE_MULTIPLIER,reach:outerRadius,hitIds:wave?area.waveCoverHitIds:undefined});
}

function thermobaricPulse(game,s,area,kind,radius,at,dt,shakeSeconds,strength){
 game.emit('explosion',{x:area.x,z:area.z,team:s.team,kind,support:true,supportId:s.id,planeId:area.planeId,radius});
 const elapsed=clamp(s.age-at,0,dt),life=shakeSeconds-elapsed;
 if(life>epsilon)game.effect('cameraShake',area,{kind,life,duration:shakeSeconds,strength,maxPixels:THERMOBARIC_RULES.SHAKE_MAX_PIXELS,
  startedAt:game.time-elapsed,sourceId:area.burstId,team:s.team,allowAfterVictory:true});
}

function startThermobaricBurst(game,s,area,dt){
 const rules=THERMOBARIC_RULES;
 recordFieldEvent(game,'thermobaric',area,area);
 disturbScene(game,'thermobaric',area,{radius:rules.BURST_RADIUS});
 area.impacted=true;area.burstId=++game.id;s.impacts++;
 area.waveRadius=0;area.waveHitIds=new Set();area.waveCoverHitIds=new Set();
 thermobaricPulse(game,s,area,'thermobaric',rules.BURST_RADIUS,area.impactAt,dt,rules.BURST_SHAKE_SECONDS,rules.BURST_SHAKE_STRENGTH);
 hitThermobaricTargets(game,s,area,rules.BURST_RADIUS,dt);
}

function advanceThermobaricWave(game,s,area,dt){
 const rules=THERMOBARIC_RULES,waveAt=area.impactAt+rules.WAVE_DELAY_SECONDS;
 if(area.waveComplete||s.age+epsilon<waveAt)return;
 if(!area.waveStarted){
  area.waveStarted=true;
  thermobaricPulse(game,s,area,'thermobaricWave',area.radius,waveAt,dt,rules.WAVE_SHAKE_SECONDS,rules.WAVE_SHAKE_STRENGTH);
 }
 const progress=clamp((s.age-waveAt)/rules.WAVE_SECONDS,0,1);
 const waveRadius=progress*area.radius;
 hitThermobaricTargets(game,s,area,waveRadius,dt,true);
 area.waveRadius=waveRadius;
 if(progress>=1-epsilon){area.waveComplete=true;delete area.waveHitIds;delete area.waveCoverHitIds;}
}

/** Flight and ground ignition share exact times, even across a long update. */
export function updateIncendiarySupport(game,s,dt){
 if(s.attackPattern==='rafale-guided'){
  if(Number.isFinite(dt)&&dt>0&&!game.state.paused&&game.state.winner===null)updateRafaleSupport(game,s,dt);
  return;
 }
 const thermobaric=s.attackPattern==='thermobaric';
 s.bombs=[];
 for(const plane of s.planes)updateFlightPose(plane,s.age);
 for(const [index,area] of s.areas.entries()){
  const plane=s.planes[area.planeIndex];
  if(area.impacted){if(thermobaric)advanceThermobaricWave(game,s,area,dt);continue;}
  if(s.age+epsilon<area.releaseAt)continue;
  const id=`${s.id}:${thermobaric?'thermobaric':'fire'}:${index+1}`,origin=area.releasePoint;
  if(!area.released){
   area.released=true;plane.released=true;
   game.emit(thermobaric?'thermobaricRelease':'incendiaryRelease',{supportId:s.id,id,team:s.team,planeId:plane.id,bombIndex:area.bombIndex,releaseAt:area.releaseAt,...origin});
  }
  if(s.age+epsilon>=area.impactAt){
   if(!airstrikeRearClear(game,s.team,area,area.radius)){
    area.impacted=area.waveComplete=true;
    continue;
   }
   if(thermobaric){startThermobaricBurst(game,s,area,dt);advanceThermobaricWave(game,s,area,dt);}
   else ignite(game,s,area,plane,dt);
   continue;
  }
  const elapsed=Math.max(0,s.age-area.releaseAt),vx=plane.direction*INCENDIARY_RULES.PASS_SPEED;
  s.bombs.push({id,team:s.team,planeId:plane.id,bombIndex:area.bombIndex,x:origin.x+vx*elapsed,z:origin.z,h:origin.h-WORLD.gravity*elapsed*elapsed/2,
   elapsed,progress:elapsed/area.flightSeconds,vx,vz:0,vh:-WORLD.gravity*elapsed,
   ...(thermobaric?{kind:'thermobaric'}:{})});
 }
}

function applyBurn(game,target,burning,seconds,rate){
 const interval=INCENDIARY_RULES.TICK_SECONDS;
 while(seconds>epsilon&&target.hp>0){
  const step=Math.min(interval-burning.elapsed,seconds);
  burning.elapsed+=step;burning.damage+=rate*step;seconds-=step;
  if(burning.elapsed+epsilon>=interval){
   game.hit(target,burning.damage,{attacker:burning,kind:'burn'});burning.elapsed=0;burning.damage=0;
  }
 }
}

export function initializeIncendiaryFire(game){
 game.incendiaryZones=[];game.incendiaryBurning=new Set();
}

export function clearIncendiaryFire(game,team){
 if(team===undefined)game.supports=game.supports.filter(s=>s.kind!=='incendiary');
 game.incendiaryZones=team===undefined?[]:game.incendiaryZones.filter(zone=>zone.team!==team);
 for(const u of game.incendiaryBurning){
  if(team!==undefined&&u.burning?.team!==team)continue;
  delete u.burning;game.incendiaryBurning.delete(u);
 }
}

/** Refresh the shared attached fire without resetting the pending damage tick. */
export function attachIncendiaryBurn(game,target,source){
 if(target.team===source.team||!fireTarget(target))return null;
 const rules=INCENDIARY_RULES,duration=armored(target)?rules.VEHICLE_STICK_SECONDS:rules.INFANTRY_STICK_SECONDS;
 const burning=target.burning??{elapsed:0,damage:0};
 Object.assign(burning,{id:source.sourceId??source.id,team:source.team,ownerFaction:source.ownerFaction??source.faction,
  ultimateId:source.ultimateId,ultimateKind:source.ultimateKind,supportVehicleId:source.supportVehicleId,reportSupport:source.reportSupport,x:source.x,z:source.z,remaining:duration,duration});
 target.burning=burning;
 game.incendiaryBurning.add(target);
 return burning;
}

function continueBurn(game,target,seconds,rate){
 const burn=target.burning;if(!burn)return;
 const elapsed=Math.min(burn.remaining,seconds);
 applyBurn(game,target,burn,elapsed,rate);burn.remaining-=elapsed;
 if(burn.remaining>epsilon&&target.hp>0)return;
 if(target.hp>0&&burn.damage>epsilon)game.hit(target,burn.damage,{attacker:burn,kind:'burn'});
 delete target.burning;game.incendiaryBurning.delete(target);
}

/** One burn state per target prevents stacked damage where areas overlap. */
export function updateIncendiaryFire(game,dt){
 if(game.state.paused||game.state.winner!==null||!Number.isFinite(dt)||dt<=0)return;
 const rules=INCENDIARY_RULES,zones=game.incendiaryZones,burningUnits=game.incendiaryBurning;
 if(!zones.length&&!burningUnits.size)return;
 const windows=zones.map(zone=>{
  const start=Math.max(0,-zone.age),end=Math.min(dt,zone.life);
  zone.age+=dt;zone.life-=dt;return {zone,start,end};
 }).filter(window=>window.end>window.start).sort((a,b)=>a.start-b.start||b.end-a.end);
 for(const cover of game.covers??[]){
  let end=0,seconds=0,source;
  for(const {zone,start,end:until} of windows){
   if(zone.groundAssault||until<=end||!isHostileSandbag(cover,zone.team)||!airstrikeRearClear(game,zone.team,cover)||game.coverDistance(zone,cover)>zone.radius)continue;
   seconds+=until-Math.max(start,end);end=until;source=zone;
  }
  if(source)game.damageCover(cover,rules.INFANTRY_GROUND_DPS*seconds,source,'burn');
 }
 const targets=zones.length?new Set([...(game.combatants?.()||game.units),...burningUnits]):burningUnits;
 for(const u of targets){
  if(!fireTarget(u)){delete u.burning;burningUnits.delete(u);continue;}
  const vehicle=armored(u);
  const groundRate=vehicle?rules.VEHICLE_GROUND_DPS:rules.INFANTRY_GROUND_DPS,stickyRate=vehicle?rules.VEHICLE_STICK_DPS:rules.INFANTRY_STICK_DPS;
  let end=0;
  if((u.h??0)<=95)for(const window of windows){
   const {zone,start,end:until}=window;
   if(u.hp<=0||until<=end||zone.team===u.team)continue;
   // A land detonation follows its own exact blast footprint even at a base.
   // Only air-delivered fire has a protected rear and a hull-radius allowance.
   if(zone.groundAssault?distance(zone,u)>zone.radius:
      !airstrikeRearClear(game,zone.team,u)||distance(zone,u)>zone.radius+(u.radius??0))continue;
   continueBurn(game,u,Math.max(0,start-end),stickyRate);if(u.hp<=0)break;
   const burning=attachIncendiaryBurn(game,u,zone);
   if(!burning)break;
   applyBurn(game,u,burning,until-Math.max(start,end),groundRate);end=until;
  }
  continueBurn(game,u,dt-end,stickyRate);
 }
 game.incendiaryZones=zones.filter(z=>z.life>epsilon);
}
