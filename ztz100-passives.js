import {PACIFIC_CANNON_SPRITES} from './vehicle-aim.js';
import {levHullX,levHeight} from './leviathan-layout.js';

export const ZTZ100_PASSIVES=Object.freeze({
 DEFENSE_INITIAL_CHARGES:2,DEFENSE_CAPACITY:4,RECHARGE_SECONDS:10,CRITICAL_RECHARGE_MULTIPLIER:1.40,
 SHELL_INTERCEPT_RADIUS:268,SHELL_MIN_LAUNCH_DISTANCE:120,MISSILE_INTERCEPT_RADIUS:320,EXTENDED_INTERCEPT_RANGE_MULTIPLIER:1.25,INTERCEPT_FLIGHT_SECONDS:.085,
 FIELD_REPAIR_CAP:.90,HIGH_HEALTH_FRACTION:.60,MOVING_MAIN_RATE_MULTIPLIER:1.20,
 DAMAGE_REPAIR_FRACTION:.10,CRITICAL_HEALTH_FRACTION:.30,
 IMPACT_SPEED_MULTIPLIER:1.15,IMPACT_SPEED_SECONDS:2,
});

const active=tank=>tank?.kind==='tank'&&tank.supportFaction==='wp'&&tank.hp>0&&
 !tank.destroyed&&!['death','wounded','ride'].includes(tank.state);

export const ztz100HighHealthActive=tank=>active(tank)&&tank.hp>tank.maxHp*ZTZ100_PASSIVES.HIGH_HEALTH_FRACTION;
export const ztz100CriticalHealthActive=tank=>active(tank)&&tank.hp<tank.maxHp*ZTZ100_PASSIVES.CRITICAL_HEALTH_FRACTION;
export const ztz100ImpactSpeedActive=(tank,time)=>active(tank)&&time<(tank.ztz100ImpactSpeedUntil??-Infinity);

export function initializeZtz100Defense(tank){
 tank.ztz100Defense={charges:ZTZ100_PASSIVES.DEFENSE_INITIAL_CHARGES,recharge:0};
}

export function advanceZtz100Defense(tank,dt){
 const defense=tank.ztz100Defense,rules=ZTZ100_PASSIVES;
 if(!defense||defense.charges>=rules.DEFENSE_CAPACITY||!(dt>0))return;
 defense.recharge+=dt*(ztz100CriticalHealthActive(tank)?rules.CRITICAL_RECHARGE_MULTIPLIER:1);
 const restored=Math.floor((defense.recharge+1e-9)/rules.RECHARGE_SECONDS);
 if(restored===0)return;
 defense.charges=Math.min(rules.DEFENSE_CAPACITY,defense.charges+restored);
 defense.recharge=defense.charges===rules.DEFENSE_CAPACITY?0:Math.max(0,defense.recharge-restored*rules.RECHARGE_SECONDS);
}

// Bradley and CV90 both fire the BradleyCannon projectile.
export const isZtz100DefenseShell=round=>round.weapon==='AbramsCannon'||round.weapon==='BradleyCannon';

function canIntercept(game,tank,round){
 const specialShell=round.weapon==='AbramsCannon'&&(round.penetrating||round.leopardCriticalShot);
 const platform=tank.ultimateKind==='leviathan'&&tank.hp>0&&!tank.destroyed&&tank.state!=='wounded';
 return !specialShell&&!game.usesLegacyFactions&&!game.state.paused&&game.state.winner===null&&(active(tank)||platform)&&
  tank.team!==round.team&&!tank.faults?.aps&&!tank.invulnerable&&(tank.h??0)<=100&&tank.ztz100Defense?.charges>0;
}

const INTERCEPT_SECONDS=.88;
const LAUNCHER_SPRITES=Object.freeze({front:[827,285],rear:[1206,285]});

function segmentPoint(from,to,t){
 return {x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t,h:(from.h??0)+((to.h??0)-(from.h??0))*t};
}

function crossing(tank,from,to,radius){
 const a={x:from.x-tank.x,z:from.z-tank.z,h:(from.h??0)-(tank.h??0)-72};
 const delta={x:to.x-from.x,z:to.z-from.z,h:(to.h??0)-(from.h??0)};
 const dot=a.x*delta.x+a.z*delta.z+a.h*delta.h;
 const speed2=delta.x**2+delta.z**2+delta.h**2;
 if(speed2<=1e-10||dot>=0)return null;
 const distance2=a.x**2+a.z**2+a.h**2-radius**2;
 const determinant=dot**2-speed2*distance2;
 if(determinant<0)return null;
 const fraction=distance2<=0?0:(-dot-Math.sqrt(determinant))/speed2;
 if(fraction<0||fraction>1+1e-8)return null;
 const point=segmentPoint(from,to,Math.min(1,fraction));
 // An arriving shot already inside the body has no remaining outer interception window.
 if(Math.hypot(point.x-tank.x,point.z-tank.z)<=(tank.radius??62)+12&&point.h<(tank.h??0)+144)return null;
 return {point,fraction};
}

function launcherFor(tank,point){
 if(tank.ultimateKind==='leviathan'){
  const sign=point.x>=tank.x?1:-1;
  const front=sign===tank.direction;
  return {launcher:front?'front':'rear',emitter:{x:levHullX(tank,front?667:1670),z:tank.z,h:levHeight(front?331:318)}};
 }
 const facing=tank.cannon?.facing||tank.direction||(tank.team?-1:1);
 const launcher=(point.x-tank.x)*facing>=0?'front':'rear';
 const [sx,sy]=LAUNCHER_SPRITES[launcher],{origin,scale}=PACIFIC_CANNON_SPRITES.ZTZ100;
 return {launcher,emitter:{x:tank.x+(origin[0]-sx)*scale*facing,z:tank.z,h:(tank.h??0)+(origin[1]-sy)*scale}};
}

function terrainInPath(game,from,to){
 return game.covers?.some(c=>{
  if(!c.terrainSolid||c.blocksProjectiles===false)return false;
  let near=0,far=1;
  for(const [start,end,min,max] of [[from.x,to.x,c.x-c.w/2,c.x+c.w/2],[from.z,to.z,c.z-c.d/2,c.z+c.d/2],[from.h??0,to.h??0,0,c.h??100]]){
   const delta=end-start;
   if(Math.abs(delta)<1e-8){if(start<min||start>max)return false;continue;}
   const a=(min-start)/delta,b=(max-start)/delta;
   near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
   if(near>far)return false;
  }
  return near<1;
 });
}

export function findZtz100Intercept(game,round,from,to,radiusFor,threatens){
 let nearest=null;
 const dx=to.x-from.x,dz=to.z-from.z;
 // Left/right approach covers both hull bearings. A negative depth velocity
 // comes from below on screen; pure height changes keep the original range.
 const extended=Math.hypot(dx,dz)>1e-8&&(Math.abs(dx)>=Math.abs(dz)||dz<0);
 const multiplier=extended?ZTZ100_PASSIVES.EXTENDED_INTERCEPT_RANGE_MULTIPLIER:1;
 for(const tank of game.units){
  if(!canIntercept(game,tank,round))continue;
  const raw=radiusFor(tank);
  const radius=tank.ultimateKind==='leviathan'&&raw>0?Math.max(590,raw+85):raw*multiplier;
  if(!(radius>0))continue;
  const hit=crossing(tank,from,to,radius);
  if(!hit||nearest&&nearest.fraction<=hit.fraction)continue;
  if(!threatens(tank)||terrainInPath(game,launcherFor(tank,hit.point).emitter,hit.point))continue;
  nearest={tank,...hit};
 }
 return nearest;
}

export function interceptZtz100Threat(game,tank,round,point=round,from,to){
 if(!canIntercept(game,tank,round))return false;
 const defense=tank.ztz100Defense;
 defense.charges--;
 const pose=round.pose??round;
 const origin=round.origin??{x:round.originX,z:round.originZ,h:round.originH??round.startH};
 const hasOrigin=Number.isFinite(origin.x)&&Number.isFinite(origin.z);
 const velocity=from&&to?{x:to.x-from.x,z:to.z-from.z,h:(to.h??0)-(from.h??0)}:
  Number.isFinite(pose.vx)&&Number.isFinite(pose.vz)?{x:pose.vx,z:pose.vz,h:pose.vh??0}:
  hasOrigin?{x:point.x-origin.x,z:point.z-origin.z,h:(point.h??0)-(origin.h??0)}:{x:round.dx??0,z:round.dz??0,h:0};
 const length=Math.hypot(velocity.x,velocity.z,velocity.h);
 const incoming=length>1e-7?{x:velocity.x/length,z:velocity.z/length,h:velocity.h/length}:{x:1,z:0,h:0};
 const threat=isZtz100DefenseShell(round)?'shell':'missile';
 const intercept={x:point.x,z:point.z,h:point.h??0};
 const reach=threat==='missile'?138:108;
 const incomingStart={x:intercept.x-incoming.x*reach,z:intercept.z-incoming.z*reach,h:Math.max(0,intercept.h-incoming.h*reach)};
 const feedback={team:tank.team,unitId:tank.id,projectileId:round.id,weapon:round.weapon??round.kind,
  charges:defense.charges,incoming,incomingStart,threat,...launcherFor(tank,intercept),
  flightSeconds:ZTZ100_PASSIVES.INTERCEPT_FLIGHT_SECONDS,life:INTERCEPT_SECONDS,duration:INTERCEPT_SECONDS};
 game.effect('ztz100Intercept',intercept,feedback);
 game.emit('ztz100Intercept',{...intercept,...feedback});
 return true;
}

/** Select the first protected hull along the actual advancing missile segment. */
export function sweepZtz100Missile(game,round,from,to,impactPoint,blastRadius,inside){
 const reach=blastRadius*blastRadius;
 const radiusFor=tank=>{
  const dx=tank.x-impactPoint.x,dz=tank.z-impactPoint.z,impactDistance2=dx*dx+dz*dz;
  if(impactDistance2>=reach||inside&&!inside(tank))return 0;
  // Keep a stand-off window even for a nearby blast that lands short of the hull.
  return Math.max(ZTZ100_PASSIVES.MISSILE_INTERCEPT_RADIUS,Math.sqrt(impactDistance2+72**2)+76);
 };
 const hit=findZtz100Intercept(game,round,from,to,radiusFor,()=>true);
 return hit&&interceptZtz100Threat(game,hit.tank,round,hit.point,from,to)?hit.point:null;
}

export function interceptZtz100Missile(game,round,point,radius,inside){
 const origin=round.origin??{x:round.originX,z:round.originZ,h:round.originH};
 if(!Number.isFinite(origin.x)||!Number.isFinite(origin.z))return false;
 return !!sweepZtz100Missile(game,round,origin,point,point,radius,inside);
}

export function triggerZtz100ImpactSpeed(game,target,source){
 if(game.usesLegacyFactions||target.team===source.team||!ztz100CriticalHealthActive(target))return;
 target.ztz100ImpactSpeedUntil=game.time+ZTZ100_PASSIVES.IMPACT_SPEED_SECONDS;
}

export function repairZtz100FromShell(game,round,damage){
 if(!round.ztz100MainRepair||!(damage>0))return;
 const source=game.units.find(tank=>tank.id===round.sourceVehicleId);
 if(!ztz100HighHealthActive(source)||source.hp>=source.maxHp)return;
 source.hp=Math.min(source.maxHp,source.hp+damage*ZTZ100_PASSIVES.DAMAGE_REPAIR_FRACTION);
 source.ztz100DamageRepairUntil=game.time+.9;
}
