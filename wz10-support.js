import {clamp} from './catalog.js';
import {insideAirstrike,normalizeAirstrikeTarget} from './air-support.js';
import {BULLET_SPEED_MULTIPLIER,COVER_BLOCK_CHANCE} from './ballistics.js';
import {airCannonCover,airstrikeRearClear,damageAirstrikeCover} from './fortifications.js';
import {emitMissileSmoke,WZ10_ROCKET_SMOKE_RULES,WZ10_HEAVY_MISSILE_SMOKE_RULES} from './missile-smoke.js';
import {arcadeMissileArc,arcadeMissileArrival,arcadeMissilePace} from './missile-support.js';
import {sweepZtz100Missile} from './ztz100-passives.js';
import {sweepAegisMissile,interceptAegisMissile} from './ultimate-air-defense.js';

export const WZ10_PATTERN='wz10-cover';
export const WZ10_ROCKET_RACKS=Object.freeze(['left','right']);
export const WZ10_HEAVY_MISSILE_MOUNTS=Object.freeze([
 Object.freeze([723,566]),Object.freeze([723,566]),Object.freeze([723,622]),Object.freeze([723,622]),
]);
export const wz10VisibleRackIndex=direction=>direction<0?0:1;
const HEAVY_MISSILE_FAR_RACK_DEPTH=18;
const COVERAGE_SECONDS=10,BURST_SECONDS=4/3,BURST_PAUSE_SECONDS=2/3;
const BURST_COUNT=COVERAGE_SECONDS/(BURST_SECONDS+BURST_PAUSE_SECONDS);
const CANNON_BURST_SECONDS=1.8,CANNON_BURST_PAUSE_SECONDS=.6,CANNON_INTERVAL=1/12;
const CANNON_PERIOD=CANNON_BURST_SECONDS+CANNON_BURST_PAUSE_SECONDS;
const CANNON_ROUNDS_PER_BURST=Math.ceil(CANNON_BURST_SECONDS/CANNON_INTERVAL),ROCKETS_PER_BURST=8;
const CANNON_ROUNDS=Math.floor(COVERAGE_SECONDS/CANNON_PERIOD)*CANNON_ROUNDS_PER_BURST+
 Math.ceil(Math.min(CANNON_BURST_SECONDS,COVERAGE_SECONDS%CANNON_PERIOD)/CANNON_INTERVAL);
const CANNON_TIMING={period:CANNON_PERIOD,rounds:CANNON_ROUNDS_PER_BURST,interval:CANNON_INTERVAL};
const ROCKET_TIMING={period:BURST_SECONDS+BURST_PAUSE_SECONDS,rounds:ROCKETS_PER_BURST,interval:BURST_SECONDS/ROCKETS_PER_BURST};
export const WZ10_RULES=Object.freeze({
 COST:300,COOLDOWN:65,AIRCRAFT_COUNT:2,FIRE_SECONDS:COVERAGE_SECONDS,FIELD_MARGIN:350,APPROACH_SPEED:1184*.8,
 MIN_APPROACH_SECONDS:1.953125/.8,MIN_EXIT_SECONDS:2.1875/.8,FORMATION_TRAIL:140,FORMATION_HEIGHT:32,
 DEFAULT_WIDTH:2025,DEFAULT_DEPTH:1237.5,MIN_WIDTH:240,MIN_DEPTH:160,MAX_WIDTH:2025,MAX_DEPTH:1237.5,
 HEIGHT:260,VISUAL_SCALE:1.584,FIRE_START_STANDOFF:536,FIRE_END_STANDOFF:376,MAX_LATERAL_OFFSET:138,COVER_DRIFT:.28*.8,
 BURST_SECONDS,BURST_PAUSE_SECONDS,CANNON_BURST_SECONDS,CANNON_BURST_PAUSE_SECONDS,CANNON_ROUNDS_PER_BURST,ROCKETS_PER_BURST,
 CANNON_ROUNDS,ROCKETS:BURST_COUNT*ROCKETS_PER_BURST,
 CANNON_DAMAGE:160,CANNON_SOFT_TARGET_MULTIPLIER:1.5,CANNON_RADIUS:44,
 CANNON_SPREAD_RADIANS:.0611,CANNON_SPREAD_CAP:119.6,
 ROCKET_DAMAGE:504,ROCKET_RADIUS:190,ARMOR_ROCKET_MULTIPLIER:3,ROCKET_SPREAD_RADIUS:200,ROCKET_SPREAD_AREA_FRACTION:.43,
 CANNON_SPEED:2800*BULLET_SPEED_MULTIPLIER,ROCKET_SPEED:3600,
 HEAVY_MISSILES:WZ10_HEAVY_MISSILE_MOUNTS.length,HEAVY_MISSILE_DAMAGE:1500,HEAVY_MISSILE_RADIUS:300,HEAVY_MISSILE_SPEED:2100,HEAVY_MISSILE_ARMOR_MULTIPLIER:1.5,
 HEAVY_MISSILE_INTERVAL:.26,HEAVY_MISSILE_MAX_FLIGHT_SECONDS:4,HEAVY_MISSILE_EFFECT_SECONDS:1.72,
 HEAVY_MISSILE_CORRIDOR:300,HEAVY_MISSILE_FORWARD_RANGE:1400,HEAVY_MISSILE_TURN_RADIANS:Math.PI*2,
 HEAVY_MISSILE_LOCK_TOLERANCE:28,HEAVY_MISSILE_RELOCK_FUSE_RADIUS:64,
});

const epsilon=1e-8;
const missileStep=1/60;
const active=u=>u.hp>0&&u.state!=='death'&&u.state!=='ride'&&(u.h??0)<=100;
const armored=u=>u.kind==='tank'||u.vehicleKind==='bradley';
const heavyMissileTarget=u=>active(u)&&u.state!=='wounded';
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;

export const normalizeWz10Target=(target,world)=>normalizeAirstrikeTarget(target,world,WZ10_RULES);

function wz10Route(game,team,{x,z,width,depth},index){
 const rules=WZ10_RULES,direction=team===0?1:-1;
 const nearEdge=x-direction*width/2;
 const firstFireX=nearEdge-direction*rules.FIRE_START_STANDOFF;
 const lastFireX=nearEdge-direction*rules.FIRE_END_STANDOFF;
 const ingressEdge=direction>0?-rules.FIELD_MARGIN:game.width+rules.FIELD_MARGIN;
 const trailingDistance=rules.FORMATION_TRAIL*(rules.AIRCRAFT_COUNT-1);
 const exitX=direction>0?game.width+rules.FIELD_MARGIN+trailingDistance:-rules.FIELD_MARGIN-trailingDistance;
 // Keep enough approach distance even when the rectangle touches the entry-side map edge.
 const entryX=direction>0?Math.min(ingressEdge,firstFireX-rules.FIELD_MARGIN)
  :Math.max(ingressEdge,firstFireX+rules.FIELD_MARGIN);
 const trail=index*rules.FORMATION_TRAIL*direction;
 const lateral=Math.min(rules.MAX_LATERAL_OFFSET,Math.max(95,depth*.27));
 const lane=clamp(z+direction*(index===0?1:-1)*lateral,65,game.depth-65);
 return {direction,entryX:entryX-trail,firstFireX:firstFireX-trail,lastFireX:lastFireX-trail,exitX:exitX-trail,lane};
}

export function wz10Pose(s,age=s.age,planeIndex=0){
 const rules=WZ10_RULES,{direction,entryX,firstFireX,lastFireX,exitX,lane}=s.planes[planeIndex].route;
 const elevation=rules.HEIGHT+planeIndex*rules.FORMATION_HEIGHT;
 let x,z,h,phase,progress;
 if(age<s.fireStart){
  progress=clamp(age/s.fireStart,0,1);
  x=lerp(entryX,firstFireX,1-(1-progress)**2);z=lane;
  h=lerp(elevation+72,elevation,smooth(progress));phase='ingress';
 }else if(age<s.fireEnd){
  progress=(age-s.fireStart)/rules.FIRE_SECONDS;
  x=lerp(firstFireX,lastFireX,smooth(progress));
  z=clamp(lane+Math.sin(Math.PI*2*progress)*(lane-s.z)*rules.COVER_DRIFT,65,s.worldDepth-65);
  h=elevation+Math.sin(Math.PI*8*progress)*5.6;phase='covering';
 }else{
  progress=clamp((age-s.departureAt)/(s.exitAt-s.departureAt),0,1);
  x=lerp(lastFireX,exitX,progress**2);z=lane;
  h=lerp(elevation,elevation+130,smooth(progress));phase='egress';
 }
 const visible=age>=0&&age<s.exitAt;
 return {x,z,h,direction,phase,phaseProgress:progress,visible,active:visible,entryAt:0,exitAt:s.exitAt,rotorPhase:age*52,
  enginePower:(phase==='covering'?.78:1)+Math.sin(age*38+planeIndex)*.14};
}

const mountScale=.18*WZ10_RULES.VISUAL_SCALE;

export function wz10CannonPose(plane,target=plane.cannonTarget){
 // Source [218,666] is the pivot behind the [82,666] muzzle.
 const pivot={x:plane.x+620*plane.direction*mountScale,z:plane.z,h:plane.h-212*mountScale};
 const dx=target?target.x-pivot.x:plane.direction,dz=target?target.z-pivot.z:0,dh=target?(target.h??0)-pivot.h:0;
 const length=136*mountScale/Math.max(1e-8,Math.hypot(dx,dz,dh));
 return {pivot,muzzle:{x:pivot.x+dx*length,z:pivot.z+dz*length,h:pivot.h+dh*length}};
}

/** These coordinates also anchor the drawn barrel and each pylon's launch flash. */
export function wz10Muzzle(plane,kind='cannon',index=0){
 if(kind==='cannon')return wz10CannonPose(plane).muzzle;
 if(kind==='heavyMissile'){
  const [x,y]=WZ10_HEAVY_MISSILE_MOUNTS[index];
  const depth=index%2===wz10VisibleRackIndex(plane.direction)?0:HEAVY_MISSILE_FAR_RACK_DEPTH;
  return {x:plane.x+(838-x)*plane.direction*mountScale,z:plane.z-depth,h:plane.h-(y-454)*mountScale};
 }
 return {x:plane.x+115*plane.direction*mountScale,z:plane.z,h:plane.h-(index%2?168:112)*mountScale};
}

export function createWz10Support(game,team,target,id,ownerFaction){
 const rect=normalizeWz10Target(target,game);
 if(!rect)return null;
 const rules=WZ10_RULES,route=wz10Route(game,team,rect,0);
 const fireStart=Math.max(rules.MIN_APPROACH_SECONDS,Math.abs(route.firstFireX-route.entryX)/rules.APPROACH_SPEED);
 const fireEnd=fireStart+rules.FIRE_SECONDS;
 const exitDistance=Math.abs(route.exitX-route.lastFireX),exitSeconds=Math.max(rules.MIN_EXIT_SECONDS,exitDistance/rules.APPROACH_SPEED);
 const departureAt=fireEnd,exitAt=departureAt+exitSeconds;
 const maxDepth=rect.depth/2+rules.MAX_LATERAL_OFFSET*(1+rules.COVER_DRIFT);
 const maxFlight=Math.hypot(rect.width+rules.FIRE_START_STANDOFF+rules.FORMATION_TRAIL,maxDepth,
  rules.HEIGHT+rules.FORMATION_HEIGHT+7)/Math.min(rules.CANNON_SPEED,rules.ROCKET_SPEED);
 const life=Math.max(fireEnd+maxFlight,exitAt+rules.HEAVY_MISSILE_MAX_FLIGHT_SECONDS)+.25;
 const s={id,kind:'incendiary',attackPattern:WZ10_PATTERN,supportFaction:'wp',team,ownerFaction,...rect,route,
  worldDepth:game.depth,fireStart,fireEnd,departureAt,exitAt,delay:fireStart,life,age:0,
  projectiles:[],cannonShots:0,rocketShots:0,heavyMissileShots:0,impacts:0,
  heavyMissileTime:fireEnd,heavyMissileLocks:new Map()};
 s.planes=Array.from({length:rules.AIRCRAFT_COUNT},(_,index)=>({id:`${id}:wz10:${index}`,index,model:'wz10',team,
  supportFaction:'wp',route:index===0?route:wz10Route(game,team,rect,index),lastCannonShotAt:-Infinity,
  cannonSlot:0,rocketSlot:0,cannonShots:0,rocketShots:0,heavyMissileShots:0,heavyMissileSlotsFired:[],
  nextHeavyMissileAt:fireEnd+missileStep}));
 for(const plane of s.planes)Object.assign(plane,wz10Pose(s,0,plane.index));
 return s;
}

const trackPoint=({id,x,z})=>({x,z,h:0,targetId:id});

function trackedCannonTarget(targets,plane){
 let target=null,nearest=Infinity;
 for(const unit of targets){
  if(unit.state==='wounded')continue;
  if(unit.id===plane.cannonTarget?.targetId)return trackPoint(unit);
  const range=Math.hypot(unit.x-plane.x,unit.z-plane.z);
  if(range<nearest){target=unit;nearest=range;}
 }
 return target&&trackPoint(target);
}

function rocketAim(s,index,targets){
 const columns=12,rows=Math.ceil(WZ10_RULES.ROCKETS*WZ10_RULES.AIRCRAFT_COUNT/columns);
 const column=index%columns,row=Math.floor(index/columns)%rows;
 const mark={x:s.x+((column+.5)/columns-.5)*s.width*.91,z:s.z+((row+.5)/rows-.5)*s.depth*.88};
 let best=null,score=Infinity;
 for(const unit of targets){
  if(unit.state==='wounded')continue;
  const cost=Math.hypot(unit.x-mark.x,unit.z-mark.z)-(armored(unit)?55:0);
  if(cost<score){best=unit;score=cost;}
 }
 return best&&trackPoint(best);
}

function insideDepartureRoute(plane,unit){
 const {direction,lastFireX,exitX,lane}=plane.route;
 return direction*(unit.x-lastFireX)>=0&&direction*(exitX-unit.x)>=0&&
  Math.abs(unit.z-lane)<=WZ10_RULES.HEAVY_MISSILE_CORRIDOR;
}

function heavyMissileAim(s,targets,plane,origin,missile){
 // Share assignments across both aircraft, including missiles that already arrived.
 const inFlight=new Map();
 for(const p of s.projectiles)if(p.kind==='heavyMissile'&&p!==missile){
  inFlight.set(p.targetId,(inFlight.get(p.targetId)??0)+1);
 }
 const earlier=id=>s.heavyMissileLocks.get(id)??0;
 return targets.filter(unit=>{
  if(!heavyMissileTarget(unit)||!insideDepartureRoute(plane,unit))return false;
  const forward=plane.route.direction*(unit.x-origin.x);
  return forward>=0&&forward<=WZ10_RULES.HEAVY_MISSILE_FORWARD_RANGE;
 }).sort((a,b)=>
  (inFlight.get(a.id)??0)-(inFlight.get(b.id)??0)||
  Number(earlier(a.id)>0)-Number(earlier(b.id)>0)||
  Number(armored(b))-Number(armored(a))||
  earlier(a.id)-earlier(b.id)||
  Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z)||a.id-b.id)[0];
}

function recordHeavyMissileLock(s,targetId){
 s.heavyMissileLocks.set(targetId,(s.heavyMissileLocks.get(targetId)??0)+1);
}

function cannonSpread(s,aim,origin,index){
 const rules=WZ10_RULES,angle=(index+1)*2.399963229728653;
 const spread=Math.min(rules.CANNON_SPREAD_CAP,Math.hypot(aim.x-origin.x,aim.z-origin.z)*Math.tan(rules.CANNON_SPREAD_RADIANS));
 const radius=spread*Math.sqrt(((index+1)*.61803398875)%1);
 return {x:clamp(aim.x+Math.cos(angle)*radius,s.x-s.width/2,s.x+s.width/2),
  z:clamp(aim.z+Math.sin(angle)*radius,s.z-s.depth/2,s.z+s.depth/2)};
}

function reflectInside(point,center,extent){
 const min=center-extent/2,max=center+extent/2;
 if(point<min)return 2*min-point;
 if(point>max)return 2*max-point;
 return point;
}

function rocketSpread(s,aim,index){
 const {ROCKET_SPREAD_RADIUS:limit,ROCKET_SPREAD_AREA_FRACTION:coverage}=WZ10_RULES;
 const angle=(index+.5)*2.399963229728653+(s.id??0)*.71;
 // Mix the shot and mission IDs so neighboring directions do not get linked radii.
 const seed=Math.imul(index+1,0x9e3779b9)^Math.imul(s.id??0,0x85ebca6b);
 const mixed=Math.imul(seed^(seed>>>16),0x7feb352d);
 const radius=Math.sqrt((Math.imul(mixed^(mixed>>>15),0x846ca68b)>>>0)/0x100000000);
 const dx=Math.cos(angle)*radius*Math.min(limit,s.width*coverage);
 const dz=Math.sin(angle)*radius*Math.min(limit,s.depth*coverage);
 return {x:reflectInside(aim.x+dx,s.x,s.width),z:reflectInside(aim.z+dz,s.z,s.depth)};
}

function launch(game,s,plane,kind,index,at,aim,patternIndex=index){
 const rules=WZ10_RULES,cannon=kind==='cannon',heavy=kind==='heavyMissile',pose=wz10Pose(s,at,plane.index);
 const rackIndex=index%WZ10_ROCKET_RACKS.length;
 const rackInfo=cannon?{}:{rack:WZ10_ROCKET_RACKS[rackIndex]};
 if(heavy)rackInfo.mountIndex=index;
 const origin=wz10Muzzle({...pose,cannonTarget:aim},kind,heavy?index:rackIndex);
 const point=cannon?cannonSpread(s,aim,origin,patternIndex):heavy?aim:rocketSpread(s,aim,patternIndex);
 const weapon=cannon?'WZ10_Cannon':heavy?'WZ10_HeavyMissile':'WZ10_Rocket';
 const speed=cannon?rules.CANNON_SPEED:heavy?rules.HEAVY_MISSILE_SPEED:rules.ROCKET_SPEED;
 const offsetX=point.x-origin.x,offsetZ=point.z-origin.z,aimDistance=Math.hypot(offsetX,offsetZ);
 const travelSeconds=Math.hypot(aimDistance,origin.h)/speed;
 const flightSeconds=kind==='rocket'?travelSeconds:Math.max(.11,travelSeconds);
 // Only the heavy missiles update their target during flight.
 const projectile={id:++game.id,kind,weapon,team:s.team,planeIndex:plane.index,unitId:plane.id,bornAt:at,flightSeconds,origin,...rackInfo,
  aimX:aim.x,aimZ:aim.z,targetId:aim.targetId,targetX:point.x,targetZ:point.z,
  dx:offsetX/Math.max(1e-8,aimDistance),dz:offsetZ/Math.max(1e-8,aimDistance),distance:0,aimDistance,startH:origin.h,targetH:0,
  trail:[origin],x:origin.x,z:origin.z,h:origin.h,prevX:origin.x,prevZ:origin.z,prevH:origin.h};
 if(heavy){
  const {dx,dz,dh}=heavyMissileHeading(projectile,point);
  Object.assign(projectile,{age:0,dx,dz,dh});
 }
 s.projectiles.push(projectile);
 const shotTime=game.time-(s.age-at);
 if(cannon){plane.cannonShots++;s.cannonShots++;plane.lastCannonShotAt=shotTime;plane.lastCannonTarget=point;}
 else if(heavy){
  plane.heavyMissileShots++;s.heavyMissileShots++;plane.lastHeavyMissileLaunch={...rackInfo,at:shotTime,target:point};
  plane.heavyMissileSlotsFired.push(index);
  recordHeavyMissileLock(s,aim.targetId);
 }else{plane.rocketShots++;s.rocketShots++;plane.lastRocketLaunch={...rackInfo,at:shotTime,target:point};}
 game.emit('shot',{...origin,...rackInfo,team:s.team,unitId:plane.id,planeIndex:plane.index,supportId:s.id,weapon,kind:WZ10_PATTERN,firedAt:shotTime,
  ...(heavy?{projectileId:projectile.id,launchedAt:shotTime}:{}),
  aimX:aim.x,aimZ:aim.z,targetId:aim.targetId,targetX:point.x,targetZ:point.z});
}

function impact(game,s,p,point={x:p.targetX,z:p.targetZ,h:0}){
 const rules=WZ10_RULES,cannon=p.kind==='cannon',heavy=p.kind==='heavyMissile';
 const attacker={id:p.unitId??s.planes[0].id,team:s.team,ownerFaction:s.ownerFaction,...point,reportSupport:'wz10'};
 const radius=cannon?rules.CANNON_RADIUS:heavy?rules.HEAVY_MISSILE_RADIUS:rules.ROCKET_RADIUS;
 const blastDamage=heavy?rules.HEAVY_MISSILE_DAMAGE:rules.ROCKET_DAMAGE;
 if(!cannon&&interceptAegisMissile(game,p,point,blastDamage)){p.intercepted=true;return;}
 const armoredDamage=heavy?rules.HEAVY_MISSILE_ARMOR_MULTIPLIER:rules.ARMOR_ROCKET_MULTIPLIER;
 s.impacts++;
 if(!airstrikeRearClear(game,s.team,point))return;
 let nearest=null,nearestDistance=Infinity;
 for(const unit of game.combatants?.()||game.units){
  if(unit.team===s.team||!active(unit)||(!heavy&&!insideAirstrike(s,unit))||!airstrikeRearClear(game,s.team,unit))continue;
  if(p.kind==='rocket'&&unit.state==='wounded')continue;
  const distance=Math.hypot(unit.x-point.x,unit.z-point.z);
  if(distance>radius)continue;
  if(!cannon){
   const damage=blastDamage*(1-distance/radius)*(armored(unit)?armoredDamage:1);
   if(damage>0)game.hit(unit,damage,{attacker,kind:'blast',knockback:heavy?.6:.25});
  }else if(unit.state!=='wounded'&&distance<nearestDistance){nearest=unit;nearestDistance=distance;}
 }
 if(!cannon)damageAirstrikeCover(game,point,radius,blastDamage,attacker,heavy?undefined:{within:cover=>insideAirstrike(s,cover)});
 if(heavy){
  const duration=rules.HEAVY_MISSILE_EFFECT_SECONDS;
  game.effect('missileExplosion',point,{life:duration,duration,radius,sourceId:s.id,team:s.team,kind:'missile',weapon:p.weapon,projectileId:p.id});
  game.effect('cameraShake',point,{life:.55,duration:.55,strength:16,maxPixels:14,startedAt:game.time,sourceId:s.id});
  game.emit('explosion',{...point,weapon:p.weapon,kind:'missile',team:s.team,support:true,supportId:s.id,projectileId:p.id,targetId:p.targetId,radius});
 }else if(!cannon){
  game.effect('cannonExplosion',point,{life:.52,duration:.52,radius,sourceId:s.id,team:s.team});
  game.effect('cameraShake',point,{life:.17,duration:.17,strength:3,startedAt:game.time,sourceId:s.id});
  game.emit('explosion',{...point,weapon:p.weapon,kind:WZ10_PATTERN,team:s.team,support:true,supportId:s.id,radius});
 }else{
  const cover=airCannonCover(game,point,nearest,s.team);
  const blocked=cover&&game.random()<COVER_BLOCK_CHANCE;
  if(blocked)game.damageCover(cover,rules.CANNON_DAMAGE,attacker,'bullet');
  else if(nearest){
   const softTarget=nearest.kind==='human'||nearest.kind==='monster';
   const damage=rules.CANNON_DAMAGE*(softTarget?rules.CANNON_SOFT_TARGET_MULTIPLIER:1);
   game.hit(nearest,damage,{attacker,kind:'bullet'});
  }
  game.effect('cannonExplosion',point,{life:.34,duration:.34,radius,weapon:'BMPTAutocannon',sourceId:s.id,team:s.team});
  game.emit('explosion',{...point,weapon:p.weapon,team:s.team,support:true,supportId:s.id,radius});
  game.emit('bulletImpact',{...point,weapon:p.weapon,unitId:attacker.id,supportId:s.id,...(blocked?{coverId:cover.id}:nearest?{targetId:nearest.id}:{})});
 }
}

function heavyMissileHeading(projectile,target){
 const x=target.x-projectile.x,z=target.z-projectile.z,h=-projectile.h;
 const length=Math.hypot(x,z,h),scale=1/Math.max(epsilon,length);
 return {dx:x*scale,dz:z*scale,dh:h*scale,length};
}

function selfDetonateHeavyMissile(game,s,p){
 const {x,z,h}=p;
 p.targetId=undefined;
 impact(game,s,p,{x,z,h});
 return true;
}

function advanceHeavyMissile(game,s,p,targets,span,frameOffset){
 const rules=WZ10_RULES,plane=s.planes[p.planeIndex];
 const locked=targets.find(unit=>unit.id===p.targetId&&heavyMissileTarget(unit)&&insideDepartureRoute(plane,unit));
 const target=locked??heavyMissileAim(s,targets,plane,p,p);
 if(!target)return selfDetonateHeavyMissile(game,s,p);
 if(p.targetId!==target.id){
  recordHeavyMissileLock(s,target.id);
  p.relockSpeed??=p.flightSpeed??rules.HEAVY_MISSILE_SPEED;
 }
 p.targetId=target.id;p.targetX=target.x;p.targetZ=target.z;
 const desired=heavyMissileHeading(p,target),cruise=rules.HEAVY_MISSILE_SPEED;
 if(desired.length<=epsilon){impact(game,s,p);return true;}
 const available=Math.max(0,Math.min(span,rules.HEAVY_MISSILE_MAX_FLIGHT_SECONDS-p.age));
 const from={dx:p.dx,dz:p.dz,dh:p.dh};
 const previous={x:p.x,z:p.z,h:p.h},startAge=p.age,smoke=WZ10_HEAVY_MISSILE_SMOKE_RULES;
 const destination={x:p.targetX,z:p.targetZ,h:0};
 const previousSpeed=p.relockSpeed??p.flightSpeed??cruise,turnRate=rules.HEAVY_MISSILE_TURN_RADIANS;
 const endSpeed=p.relockSpeed??arcadeMissilePace(from,desired,desired.length,cruise,turnRate,previousSpeed,available);
 const arc=arcadeMissileArc(previous,from,desired,previousSpeed,turnRate,endSpeed,available),end=arc.poseAt(available);
 const tolerance=rules.HEAVY_MISSILE_LOCK_TOLERANCE;
 const fuseRadius=p.relockSpeed===undefined?tolerance:rules.HEAVY_MISSILE_RELOCK_FUSE_RADIUS;
 const arrived=arcadeMissileArrival(previous,end,destination,arc,fuseRadius);
 const elapsed=arrived?.elapsed??available,{x,z,h,dx,dz,dh,speed}=arrived?.point??end;
 Object.assign(p,{prevX:previous.x,prevZ:previous.z,prevH:previous.h,x,z,h,dx,dz,dh,age:startAge+elapsed,distance:p.distance+arc.distanceAt(elapsed),flightSpeed:speed});
 const hit=sweepAegisMissile(game,p,previous,p,rules.HEAVY_MISSILE_DAMAGE)??
  sweepZtz100Missile(game,p,previous,p,destination,rules.HEAVY_MISSILE_RADIUS,tank=>airstrikeRearClear(game,s.team,tank));
 const smokeEnd=hit?startAge+arc.elapsedAt(Math.hypot(hit.x-previous.x,hit.z-previous.z,hit.h-previous.h)/
  Math.max(epsilon,Math.hypot(x-previous.x,z-previous.z,h-previous.h)),elapsed):p.age;
 emitMissileSmoke(game,p,(_,sample)=>{
  const pose=arc.poseAt(clamp(sample-startAge,0,elapsed)),offset=smoke.NOZZLE_OFFSET;
  return {x:pose.x-pose.dx*offset,z:pose.z-pose.dz*offset,h:Math.max(0,pose.h-pose.dh*offset)};
 },0,smokeEnd,elapsed,frameOffset,smoke.STEP_SECONDS);
 if(hit){Object.assign(p,hit);p.intercepted=true;return true;}
 if(arrived){impact(game,s,p,arrived.distance<=tolerance?destination:{x,z,h});return true;}
 if(p.age>=rules.HEAVY_MISSILE_MAX_FLIGHT_SECONDS-epsilon)return selfDetonateHeavyMissile(game,s,p);
 p.trail.push({x:p.x,z:p.z,h:p.h});if(p.trail.length>9)p.trail.shift();
 return false;
}

function updateHeavyMissiles(game,s,targets,dt){
 const rules=WZ10_RULES,frameStart=s.age-dt;
 while(s.heavyMissileTime+missileStep<=s.age+epsilon){
  const time=s.heavyMissileTime,at=time+missileStep;
  const frameOffset=clamp(time-frameStart,0,dt);
  for(let i=s.projectiles.length-1;i>=0;i--){
   const p=s.projectiles[i];
   if(p.kind==='heavyMissile'&&advanceHeavyMissile(game,s,p,targets,missileStep,frameOffset))s.projectiles.splice(i,1);
  }
  for(const plane of s.planes){
   if(at>=s.exitAt||plane.heavyMissileShots>=rules.HEAVY_MISSILES||at+epsilon<plane.nextHeavyMissileAt)continue;
   const pose=wz10Pose(s,at,plane.index),mount=plane.heavyMissileShots;
   const origin=wz10Muzzle(pose,'heavyMissile',mount);
   const lock=heavyMissileAim(s,targets,plane,origin);
   if(lock){
    launch(game,s,plane,'heavyMissile',mount,at,trackPoint(lock));
    plane.nextHeavyMissileAt=at+rules.HEAVY_MISSILE_INTERVAL;
   }
  }
  s.heavyMissileTime=at;
 }
}

// The visible nozzle behind the straight rocket nose is tracked in world space.
function wz10ExhaustPose(projectile,age){
 const {origin,targetX,targetZ,flightSeconds}=projectile;
 const pathLength=Math.hypot(targetX-origin.x,targetZ-origin.z,origin.h);
 const rules=WZ10_ROCKET_SMOKE_RULES;
 const offset=rules.NOZZLE_OFFSET/Math.max(1,pathLength);
 const fraction=clamp(age/flightSeconds-offset,0,1);
 return {x:lerp(origin.x,targetX,fraction),z:lerp(origin.z,targetZ,fraction),h:origin.h*(1-fraction)};
}

function advanceRocketSmoke(game,s,p,dt){
 const from={x:p.prevX,z:p.prevZ,h:p.prevH},point={x:p.targetX,z:p.targetZ,h:0};
 const rules=WZ10_ROCKET_SMOKE_RULES,radius=WZ10_RULES.ROCKET_RADIUS;
 const intercepted=sweepAegisMissile(game,p,from,p,WZ10_RULES.ROCKET_DAMAGE)??
  sweepZtz100Missile(game,p,from,p,point,radius,tank=>insideAirstrike(s,tank)&&airstrikeRearClear(game,s.team,tank));
 const span=Math.hypot(p.x-from.x,p.z-from.z,p.h-from.h);
 const endAge=Math.min(p.age,p.flightSeconds),startAge=clamp(p.age-dt,0,p.flightSeconds);
 const flightEnd=intercepted&&span>0?endAge-(endAge-startAge)*
  clamp(Math.hypot(p.x-intercepted.x,p.z-intercepted.z,p.h-intercepted.h)/span,0,1):p.flightSeconds;
 emitMissileSmoke(game,p,wz10ExhaustPose,0,Math.max(0,flightEnd),dt,0,rules.STEP_SECONDS);
 return Boolean(intercepted);
}

function groundShotTime(s,slot,{period,rounds,interval},offset){
 const burst=Math.floor(slot/rounds),round=slot%rounds;
 return s.fireStart+burst*period+(round+offset)*interval;
}

export function updateWz10Support(game,s,dt){
 if(!Number.isFinite(dt)||dt<=0||game.state.paused||game.state.winner!==null)return;
 const rules=WZ10_RULES;
 s.delay=Math.max(0,s.fireStart-s.age);
 const targets=s.age>=s.fireStart-.6?(game.combatants?.()||game.units).filter(unit=>unit.team!==s.team&&active(unit)&&airstrikeRearClear(game,s.team,unit)):[];
 const coverageTargets=targets.filter(unit=>insideAirstrike(s,unit));
 const shots=[];
 for(const plane of s.planes){
  Object.assign(plane,wz10Pose(s,s.age,plane.index));
  const aim=trackedCannonTarget(coverageTargets,plane),offset=plane.index/rules.AIRCRAFT_COUNT;
  plane.cannonTarget=s.age<s.fireEnd?aim:null;
  // Each weapon has its own clock. Slots without targets are skipped.
  while(plane.cannonSlot<rules.CANNON_ROUNDS){
   const at=groundShotTime(s,plane.cannonSlot,CANNON_TIMING,offset);
   if(at>=s.fireEnd||at>s.age+epsilon)break;
   const pattern=plane.cannonSlot++*rules.AIRCRAFT_COUNT+plane.index;
   if(aim)shots.push({plane,kind:'cannon',at,aim,pattern});
  }
  while(plane.rocketSlot<rules.ROCKETS){
   const at=groundShotTime(s,plane.rocketSlot,ROCKET_TIMING,.38+offset);
   if(at>s.age+epsilon)break;
   const pattern=plane.rocketSlot++*rules.AIRCRAFT_COUNT+plane.index,target=rocketAim(s,pattern,coverageTargets);
   if(target)shots.push({plane,kind:'rocket',at,aim:target,pattern});
  }
 }
 shots.sort((a,b)=>a.at-b.at);
 for(const {plane,kind,at,aim,pattern} of shots)launch(game,s,plane,kind,
  kind==='cannon'?plane.cannonShots:plane.rocketShots,at,aim,pattern);
 const arrived=[];
 for(let i=s.projectiles.length-1;i>=0;i--){
  const p=s.projectiles[i];if(p.kind==='heavyMissile')continue;
  p.age=s.age-p.bornAt;
  const fraction=clamp(p.age/p.flightSeconds,0,1);
  p.prevX=p.x;p.prevZ=p.z;p.prevH=p.h;
  p.x=lerp(p.origin.x,p.targetX,fraction);p.z=lerp(p.origin.z,p.targetZ,fraction);p.h=p.origin.h*(1-fraction);
  p.distance=p.aimDistance*fraction;
  if(p.kind==='rocket'&&advanceRocketSmoke(game,s,p,dt)){s.projectiles.splice(i,1);continue;}
  if(fraction===1){arrived.push(p);s.projectiles.splice(i,1);continue;}
  p.trail.push({x:p.x,z:p.z,h:p.h});if(p.trail.length>9)p.trail.shift();
 }
 arrived.sort((a,b)=>a.bornAt+a.flightSeconds-b.bornAt-b.flightSeconds||a.id-b.id);
 for(const p of arrived)impact(game,s,p);
 const pendingHeavy=s.age-dt<s.exitAt&&s.planes.some(plane=>plane.heavyMissileShots<rules.HEAVY_MISSILES);
 if((pendingHeavy||s.projectiles.some(p=>p.kind==='heavyMissile'))&&s.age>s.departureAt)updateHeavyMissiles(game,s,targets,dt);
}
