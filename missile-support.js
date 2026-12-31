import {clamp} from './catalog.js';
import {emitMissileSmoke} from './missile-smoke.js';
import {airstrikeRearClear,damageAirstrikeCover} from './fortifications.js';
import {sweepZtz100Missile} from './ztz100-passives.js';
import {interceptAegisMissile,sweepAegisMissile} from './ultimate-air-defense.js';

export const MISSILE_RULES=Object.freeze({
 WARNING_SECONDS:2,FLIGHT_SECONDS:.7,BLAST_RADIUS:360,DAMAGE:1500,VEHICLE_DAMAGE_MULTIPLIER:2,
 START_HEIGHT:760,ENTRY_OFFSET:650,ENTRY_DEPTH_OFFSET:120,EFFECT_SECONDS:1.5,
 SMOKE_STEP_SECONDS:.0125,
});

/** Ease off thrust if a close lock lies inside the projectile's current turn. */
export function arcadeMissilePace(current,desired,distance,cruise,turnRate,previous,span){
 const dot=clamp(current.dx*desired.dx+current.dz*desired.dz+current.dh*desired.dh,-1,1);
 const room=Math.max(dot<0?1:0,2.25*Math.sqrt(Math.max(0,1-dot*dot)));
 const requested=room===0?cruise:clamp(distance*turnRate/room,cruise*.1,cruise);
 const response=requested<previous ? .025 : .10;
 return previous+(requested-previous)*Math.min(1,span/response);
}

/** Sample both the position and tangent of a curved arcade flight segment. */
export function arcadeMissileArc(origin,current,desired,speed,turnRate,endSpeed=speed,span=1){
 const {x,z,h}=origin,{dx,dz,dh}=current;
 const dot=clamp(dx*desired.dx+dz*desired.dz+dh*desired.dh,-1,1);
 const turn=Math.acos(dot),turnTime=turn/turnRate,radius=speed/turnRate;
 const acceleration=span>0?(endSpeed-speed)/span:0;
 const distanceAt=time=>(speed+acceleration*time*.5)*time;
 const elapsedAt=(fraction,interval=span)=>{
  const distance=distanceAt(interval)*fraction;
  return 2*distance/(speed+Math.sqrt(Math.max(0,speed*speed+2*acceleration*distance)));
 };
 if(turn<1e-7)return {distanceAt,elapsedAt,poseAt(time){
  const distance=distanceAt(time);
  return {x:x+desired.dx*distance,z:z+desired.dz*distance,h:Math.max(0,h+desired.dh*distance),
   dx:desired.dx,dz:desired.dz,dh:desired.dh,speed:speed+acceleration*time};
 }};
 let tx=desired.dx-dx*dot,tz=desired.dz-dz*dot,th=desired.dh-dh*dot;
 let length=Math.hypot(tx,tz,th);
 if(length<1e-8){
  // A target directly behind has no unique turning plane. Pick a horizontal bend.
  tx=-dz;tz=dx;th=0;
  length=Math.hypot(tx,tz);
  if(length<1e-8){tx=1;tz=0;length=1;}
 }
 tx/=length;tz/=length;th/=length;
 return {distanceAt,elapsedAt,poseAt(time){
  const rotating=Math.min(turnTime,time),angle=rotating*turnRate,sine=Math.sin(angle),cosine=Math.cos(angle);
  const radiusAtTurn=(speed+acceleration*rotating)/turnRate,curvatureAcceleration=acceleration/turnRate**2;
  const forward=radiusAtTurn*sine-curvatureAcceleration*(1-cosine);
  const across=radius-radiusAtTurn*cosine+curvatureAcceleration*sine;
  const straight=distanceAt(time)-distanceAt(rotating);
  const tangent=time>=turnTime?desired:{dx:dx*cosine+tx*sine,dz:dz*cosine+tz*sine,dh:dh*cosine+th*sine};
  return {x:x+dx*forward+tx*across+tangent.dx*straight,
   z:z+dz*forward+tz*across+tangent.dz*straight,
   h:Math.max(0,h+dh*forward+th*across+tangent.dh*straight),...tangent,speed:speed+acceleration*time};
 }};
}

/** Detect the closest forward point of this short simulation slice. */
export function arcadeMissileArrival(origin,end,target,arc,tolerance){
 const dx=end.x-origin.x,dz=end.z-origin.z,dh=end.h-origin.h;
 const lengthSquared=dx*dx+dz*dz+dh*dh;
 if(lengthSquared<=1e-12)return null;
 const fraction=((target.x-origin.x)*dx+(target.z-origin.z)*dz-origin.h*dh)/lengthSquared;
 if(fraction<=0||fraction>1+1e-8)return null;
 const elapsed=arc.elapsedAt(Math.min(1,fraction)),point=arc.poseAt(elapsed);
 const distance=Math.hypot(point.x-target.x,point.z-target.z,point.h);
 if(distance>tolerance)return null;
 return {elapsed,point,distance};
}

/** The same timed trajectory drives the projectile artwork and the impact. */
export function missilePose(s,age=s.age){
 const a=MISSILE_RULES,time=Number.isFinite(age)?age:0,direction=s.team===0?1:-1;
 const boundaryTime=time+1e-8;
 const phase=boundaryTime<a.WARNING_SECONDS?'warning':boundaryTime<a.WARNING_SECONDS+a.FLIGHT_SECONDS?'flight':'impact';
 const progress=phase==='warning'?0:phase==='impact'?1:clamp((time-a.WARNING_SECONDS)/a.FLIGHT_SECONDS,0,1);
 return {x:s.x-direction*a.ENTRY_OFFSET*(1-progress),z:s.z-a.ENTRY_DEPTH_OFFSET*(1-progress),h:a.START_HEIGHT*(1-progress),
  direction,phase,progress,visible:phase==='flight',targetX:s.x,targetZ:s.z,
  vx:direction*a.ENTRY_OFFSET/a.FLIGHT_SECONDS,vz:a.ENTRY_DEPTH_OFFSET/a.FLIGHT_SECONDS,vh:-a.START_HEIGHT/a.FLIGHT_SECONDS};
}

export function createMissileSupport(game,team,target,id){
 const a=MISSILE_RULES,s={id,kind:'missile',team,x:target.x,z:target.z,age:0,
  radius:a.BLAST_RADIUS,blastRadius:a.BLAST_RADIUS,damage:a.DAMAGE,
  warningSeconds:a.WARNING_SECONDS,flightSeconds:a.FLIGHT_SECONDS,delay:a.WARNING_SECONDS,
  life:a.WARNING_SECONDS+a.FLIGHT_SECONDS+a.EFFECT_SECONDS,launched:false,impacted:false,impacts:0};
 s.pose=missilePose(s);return s;
}

/** Called after the support clock advances. Crossing the arrival time deals one blast. */
export function updateMissileSupport(game,s,dt){
 if(!Number.isFinite(dt)||dt<=0||game.state.paused||game.state.winner!==null||s.intercepted)return;
 const a=MISSILE_RULES;s.pose=missilePose(s);s.delay=s.pose.phase==='warning'?a.WARNING_SECONDS-s.age:0;
 if(!s.launched&&s.pose.phase!=='warning'){
  s.launched=true;const start=missilePose(s,a.WARNING_SECONDS);
  game.emit('missileLaunch',{team:s.team,kind:'missile',supportId:s.id,x:start.x,z:start.z,h:start.h});
 }
 const flightEnd=a.WARNING_SECONDS+a.FLIGHT_SECONDS;
 const from=missilePose(s,Math.max(a.WARNING_SECONDS,s.age-dt));
 const hit=s.launched&&!s.impacted&&(sweepAegisMissile(game,s,from,s.pose,a.DAMAGE)??
  sweepZtz100Missile(game,s,from,s.pose,{x:s.x,z:s.z,h:0},a.BLAST_RADIUS,
   tank=>airstrikeRearClear(game,s.team,tank)));
 const smokeEnd=hit?a.WARNING_SECONDS+(1-hit.h/a.START_HEIGHT)*a.FLIGHT_SECONDS:flightEnd;
 emitMissileSmoke(game,s,missilePose,a.WARNING_SECONDS,smokeEnd,dt,0,a.SMOKE_STEP_SECONDS);
 if(hit){
  s.intercepted=s.impacted=true;
  s.pose={...s.pose,...hit,phase:'impact',visible:false};
  return;
 }
 if(s.impacted||s.pose.phase!=='impact')return;
 s.impacted=true;
 if(detonateMissile(game,s,{damage:a.DAMAGE,radius:a.BLAST_RADIUS,vehicleMultiplier:a.VEHICLE_DAMAGE_MULTIPLIER}))s.impacts++;
}

/** Both missile families share friendly safety, falloff and normal vehicle armor. */
export function detonateMissile(game,s,{damage,radius,vehicleMultiplier=1}){
 if(s.intercepted)return false;
 const point={x:s.targetX??s.x,z:s.targetZ??s.z,h:0},sourceId=s.sourceId??s.id,attacker={id:sourceId,team:s.team,ownerFaction:s.ownerFaction,...point,
  ...(s.ultimateId?{ultimateId:s.ultimateId,ultimateKind:s.ultimateKind}:{}),
  reportSupport:s.kind==='bradleyMissile'?'bradleyMissile':'missile'};
 const protectRear=s.kind==='missile';
 if(protectRear&&!airstrikeRearClear(game,s.team,point))return false;
 if(game.state?.ultimates?.length&&interceptAegisMissile(game,s,point,damage))return false;
 game.effect('missileExplosion',point,{...(s.ace?{aceImpact:true}:{}),radius,life:MISSILE_RULES.EFFECT_SECONDS,duration:MISSILE_RULES.EFFECT_SECONDS,team:s.team,sourceId,kind:'missile',airToGround:s.kind==='missile'});
 game.effect('cameraShake',point,{life:.55,duration:.55,strength:16,maxPixels:14,startedAt:game.time,sourceId});
 game.emit('explosion',{...point,team:s.team,support:true,kind:'missile',weapon:s.kind==='bradleyMissile'?'BradleyMissile':undefined,supportId:sourceId,projectileId:s.kind==='bradleyMissile'?s.id:undefined,radius});
 for(const u of game.combatants?.()||game.units){
  if(u.team===s.team||u.hp<=0||['death','ride'].includes(u.state)||u.h>100||protectRear&&!airstrikeRearClear(game,s.team,u))continue;
  const distance=Math.hypot(u.x-point.x,u.z-point.z);if(distance>=radius)continue;
  const armored=u.kind==='tank'||u.vehicleKind==='bradley';
  game.hit(u,damage*(1-distance/radius)*(armored?vehicleMultiplier:1),{attacker,kind:'blast',knockback:.6});
 }
 damageAirstrikeCover(game,point,radius,damage,attacker,{protectRear});
 return true;
}
