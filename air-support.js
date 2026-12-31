import {clamp} from './catalog.js';
import {armoredImpactFromAbove,COVER_BLOCK_CHANCE} from './ballistics.js';
import {airCannonCover,airstrikeRearClear,damageAirstrikeCover} from './fortifications.js';
import {SU25_PATTERN,supportFaction} from './faction-support.js';
import {TYPHOON_PATTERN,TYPHOON_RULES,prepareTyphoonClusters,updateTyphoonClusters} from './typhoon-cluster.js';
import {sweepZtz100Missile} from './ztz100-passives.js';
import {sweepAegisMissile,interceptAegisMissile} from './ultimate-air-defense.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from './reference-aircraft-layout.js';
import {monsterSpritePose} from './monster-silhouette.js';

export const GAU8_ARMOR_SPARK_SECONDS=.46;

export const A10_RULES=Object.freeze({
 DEFAULT_WIDTH:2090,DEFAULT_DEPTH:700,MIN_WIDTH:240,MAX_WIDTH:2090,MIN_DEPTH:160,MAX_DEPTH:700,
 WARNING_SECONDS:1.2,PLANES:2,PLANE_STAGGER:1,INGRESS_SECONDS:1.2,RUN_SECONDS:1.35,EGRESS_SECONDS:1.4,
 ATTACK_SPEED_MULTIPLIER:.7695,MAX_TRANSIT_SPEED:3000,
 FIRE_ENTRY_OFFSET:1400,FIRE_EXIT_OFFSET:250,INGRESS_DISTANCE:650,EGRESS_DISTANCE:900,BOUNDARY_MARGIN:500,
 ENTRY_HEIGHT:360,FIRE_ENTRY_HEIGHT:260,STRAFE_HEIGHT:140,EXIT_HEIGHT:500,HEIGHT_SEPARATION:40,DIVE_SECONDS:1.1,
 CANNON_ROUNDS_PER_PLANE:229,CANNON_DAMAGE:360,CANNON_HIT_RADIUS:26,CANNON_SPEED:4000,CANNON_IMPACT_SECONDS:1.1,CANNON_X_SCATTER:.035,
 CANNON_SPLASH_RADIUS:64,CANNON_SPLASH_MULTIPLIER:.30,
 CANNON_ARMORED_DAMAGE_MULTIPLIER:1,
 ROCKETS_PER_PLANE:12,ROCKET_START_FRACTION:.075,ROCKET_DEPTH_STRIPS:3,ROCKET_X_SCATTER:.05,ROCKET_DAMAGE:900,ROCKET_RADIUS:180,ROCKET_SPEED:950,ARMORED_DAMAGE_MULTIPLIER:2,
});
export const SU25_RULES=Object.freeze({...A10_RULES,
 DEFAULT_WIDTH:1900,DEFAULT_DEPTH:1000,MAX_WIDTH:1900,MAX_DEPTH:1000,RUN_SECONDS:1.65,
 ATTACK_SPEED_MULTIPLIER:.855,ATTACK_SPEED_REFERENCE_SECONDS:1.8,
 // Translate ingress and the firing pass together so the pod pitch at launch
 // stays identical, even on long maps where the transit speed cap kicks in.
 FIRE_ENTRY_OFFSET:1950,FIRE_EXIT_OFFSET:800,INGRESS_MARGIN:800,
 CANNON_ROUNDS_PER_PLANE:0,ROCKETS_PER_PLANE:36,ROCKET_START_FRACTION:.02,
 ROCKET_DEPTH_STRIPS:6,ROCKET_X_SCATTER:.06,ROCKET_DAMAGE:720,ROCKET_RADIUS:230,ROCKET_SPEED:3000,
});
const strafeRules=pattern=>pattern===SU25_PATTERN?SU25_RULES:A10_RULES;
export const airstrikeTargetRules=pattern=>pattern===TYPHOON_PATTERN?TYPHOON_RULES:strafeRules(pattern);
const live=u=>u.hp>0&&!['death','ride'].includes(u.state);
const stand=u=>live(u)&&u.state!=='wounded'&&(u.h??0)<=100;
const armored=u=>u.kind==='tank'||u.vehicleKind==='bradley';
// Armor penetration is a support-specific multiplier before each vehicle's armor.
const damageAgainst=(p,u)=>p.damage*(armored(u)?
 p.kind==='cannon'?A10_RULES.CANNON_ARMORED_DAMAGE_MULTIPLIER:A10_RULES.ARMORED_DAMAGE_MULTIPLIER:1);

/** Keep the entire selected rectangle on the field, including edge selections. */
export function normalizeAirstrikeTarget(target,world,rules=A10_RULES){
 if(!target||!Number.isFinite(target.x)||!Number.isFinite(target.z))return null;
 for(const name of ['width','depth'])if(target[name]!==undefined&&!Number.isFinite(target[name]))return null;
 if((target.width??1)<=0||(target.depth??1)<=0||!Number.isFinite(world.width)||!Number.isFinite(world.depth)||world.width<50||world.depth<50)return null;
 const width=clamp(target.width??rules.DEFAULT_WIDTH,Math.min(rules.MIN_WIDTH,world.width-20),Math.min(rules.MAX_WIDTH,world.width-20)),depth=clamp(target.depth??rules.DEFAULT_DEPTH,Math.min(rules.MIN_DEPTH,world.depth-20),Math.min(rules.MAX_DEPTH,world.depth-20));
 return {x:clamp(target.x,width/2+10,world.width-width/2-10),z:clamp(target.z,depth/2+10,world.depth-depth/2-10),width,depth};
}
export function insideAirstrike(s,p){return Math.abs(p.x-s.x)<=s.width/2+1e-7&&Math.abs(p.z-s.z)<=s.depth/2+1e-7;}

/** Measure away from the firing corridor, matching its speed at t=0. */
function flyover(t,distance,seconds,attackSpeed){
 const averageSpeed=distance/seconds,slope=attackSpeed/averageSpeed-1,remaining=1-t;
 return {
  offset:distance*(t+slope*t*remaining*remaining),
  speed:averageSpeed*(1+slope*remaining*(1-3*t)),
 };
}

function transitDuration(distance,minimumSeconds,attackSpeed,peakVerticalSpeed,maxSpeed){
 const horizontalLimit=Math.sqrt(maxSpeed**2-peakVerticalSpeed**2);
 // The horizontal curve peaks at the firing speed or at t=2/3, where
 // its speed is (4*averageSpeed-attackSpeed)/3.
 const averageLimit=(3*horizontalLimit+attackSpeed)/4;
 return Math.max(minimumSeconds,distance/averageLimit);
}

function strafeFlightPlan(s,rules){
 const direction=s.team===0?1:-1,{FIRE_ENTRY_OFFSET,FIRE_EXIT_OFFSET,BOUNDARY_MARGIN}=rules;
 const first=s.x-direction*(s.width/2+FIRE_ENTRY_OFFSET);
 // Keep the calibrated flight speed when an aircraft shortens its firing pass.
 const firingFraction=rules.RUN_SECONDS/(rules.ATTACK_SPEED_REFERENCE_SECONDS??rules.RUN_SECONDS);
 const runDistance=(s.width+FIRE_ENTRY_OFFSET-FIRE_EXIT_OFFSET)*rules.ATTACK_SPEED_MULTIPLIER*firingFraction;
 const last=first+direction*runDistance,attackSpeed=runDistance/rules.RUN_SECONDS;
 const startMargin=rules.INGRESS_MARGIN??BOUNDARY_MARGIN;
 const entryEdge=direction>0?-startMargin:s.worldWidth+startMargin;
 const exitEdge=direction>0?s.worldWidth+BOUNDARY_MARGIN:-BOUNDARY_MARGIN;
 // Some near-edge selections start firing well outside the map. Start
 // farther out if needed to preserve a forward approach into that point.
 const ingressDistance=Math.max((first-entryEdge)*direction,rules.INGRESS_DISTANCE,attackSpeed*rules.INGRESS_SECONDS/2);
 const egressDistance=Math.max((exitEdge-last)*direction,rules.EGRESS_DISTANCE,attackSpeed*rules.EGRESS_SECONDS/2);
 const diveSpeed=(rules.ENTRY_HEIGHT-rules.FIRE_ENTRY_HEIGHT)/rules.INGRESS_SECONDS;
 const peakClimbSpeed=(rules.EXIT_HEIGHT-rules.STRAFE_HEIGHT)*1.5/rules.EGRESS_SECONDS;
 const ingressSeconds=transitDuration(ingressDistance,rules.INGRESS_SECONDS,attackSpeed,diveSpeed,rules.MAX_TRANSIT_SPEED);
 const egressSeconds=transitDuration(egressDistance,rules.EGRESS_SECONDS,attackSpeed,peakClimbSpeed,rules.MAX_TRANSIT_SPEED);
 return {direction,first,last,attackSpeed,ingressDistance,egressDistance,ingressSeconds,egressSeconds};
}

const firstShotOffset=rules=>rules.CANNON_ROUNDS_PER_PLANE>0?0:rules.RUN_SECONDS*rules.ROCKET_START_FRACTION;

function typhoonPose(s,index,age){
 const a=A10_RULES,direction=s.team===0?1:-1,entryAt=index*a.PLANE_STAGGER;
 const exitAt=entryAt+TYPHOON_RULES.PASS_SECONDS;
 const progress=clamp((age-entryAt)/(exitAt-entryAt),0,1);
 const x=direction===1?-a.BOUNDARY_MARGIN:s.worldWidth+a.BOUNDARY_MARGIN;
 const visible=age>=entryAt&&age<=exitAt;
 return {id:s.id+':plane:'+index,index,team:s.team,model:'typhoon',x:x+direction*(s.worldWidth+2*a.BOUNDARY_MARGIN)*progress,
  z:s.z+(index===0?-.25:.25)*s.depth,h:TYPHOON_RULES.LEVEL_ALTITUDE+index*TYPHOON_RULES.ALTITUDE_STEP,direction,
  entryAt,exitAt,visible,active:visible,phase:'flyover',phaseProgress:progress,pitch:0,bank:0,enginePower:1};
}

/** All flight, muzzle art and launch physics share this time-based aircraft pose. */
export function aircraftPose(s,index,age=s.age){
 if(s.attackPattern===TYPHOON_PATTERN)return typhoonPose(s,index,age);
 const a=strafeRules(s.attackPattern);
 const {direction,first,last,attackSpeed,ingressDistance,egressDistance,ingressSeconds,egressSeconds}=s.flightPlan??strafeFlightPlan(s,a);
 const entry=index*a.PLANE_STAGGER,attackStart=entry+ingressSeconds,attackEnd=attackStart+a.RUN_SECONDS,exit=attackEnd+egressSeconds;
 const firstShotAt=attackStart+firstShotOffset(a),level=a.STRAFE_HEIGHT+index*a.HEIGHT_SEPARATION;
 let x,h,phase,phaseProgress,forwardSpeed,verticalSpeed;
 if(age<attackStart){
  const t=clamp((age-entry)/ingressSeconds,0,1),route=flyover(1-t,ingressDistance,ingressSeconds,attackSpeed);
  phaseProgress=t;x=first-direction*route.offset;h=a.ENTRY_HEIGHT+(a.FIRE_ENTRY_HEIGHT-a.ENTRY_HEIGHT)*t+index*a.HEIGHT_SEPARATION;phase='ingress';forwardSpeed=route.speed;verticalSpeed=(a.FIRE_ENTRY_HEIGHT-a.ENTRY_HEIGHT)/ingressSeconds;
 }else if(age<attackEnd){
  const t=clamp((age-attackStart)/a.RUN_SECONDS,0,1),dive=clamp((age-attackStart)/a.DIVE_SECONDS,0,1),startSlope=(a.FIRE_ENTRY_HEIGHT-a.ENTRY_HEIGHT)/ingressSeconds*a.DIVE_SECONDS,delta=a.STRAFE_HEIGHT-a.FIRE_ENTRY_HEIGHT;
  // Hermite descent retains the incoming downward speed, then levels out.
  const elevation=a.FIRE_ENTRY_HEIGHT+startSlope*dive+(3*delta-2*startSlope)*dive*dive+(startSlope-2*delta)*dive*dive*dive;
  const slope=startSlope+2*(3*delta-2*startSlope)*dive+3*(startSlope-2*delta)*dive*dive;
  phaseProgress=t;x=first+(last-first)*t;h=elevation+index*a.HEIGHT_SEPARATION;phase='strafing';forwardSpeed=attackSpeed;verticalSpeed=dive<1?slope/a.DIVE_SECONDS:0;
 }else{
  const t=clamp((age-attackEnd)/egressSeconds,0,1),ease=t*t*(3-2*t),route=flyover(t,egressDistance,egressSeconds,attackSpeed);
  phaseProgress=t;x=last+direction*route.offset;h=level+(a.EXIT_HEIGHT-a.STRAFE_HEIGHT)*ease;phase='egress';forwardSpeed=route.speed;verticalSpeed=(a.EXIT_HEIGHT-a.STRAFE_HEIGHT)*6*t*(1-t)/egressSeconds;
 }
 const visible=age>=entry&&age<=exit;
 return {id:s.id+':plane:'+index,index,team:s.team,model:s.attackPattern===SU25_PATTERN?'su25':'a10',x,z:s.z+(index===0?-.23:.23)*s.depth,h,direction,
  entryAt:entry,attackStart,attackEnd,firstShotAt,exitAt:exit,visible,active:visible,phase,phaseProgress,
  speed:Math.hypot(forwardSpeed,verticalSpeed),pitch:Math.atan2(-verticalSpeed,forwardSpeed),bank:0,enginePower:phase==='egress'?1.15:phase==='strafing'?1:.72};
}

export function createAirstrike(game,team,target,id,faction=supportFaction(game,team)){
 const attackPattern=faction==='eu'?TYPHOON_PATTERN:faction==='ru'?SU25_PATTERN:undefined;
 const rect=normalizeAirstrikeTarget(target,game,airstrikeTargetRules(attackPattern));if(!rect)return null;
 const a=strafeRules(attackPattern);
 const s={id,kind:'a10',team,...rect,worldWidth:game.width,age:0,projectiles:[],planes:[],cannonShots:0,rocketShots:0,impacts:0};
 if(attackPattern)s.attackPattern=attackPattern;
 if(attackPattern!==TYPHOON_PATTERN){
  s.flightPlan=strafeFlightPlan(s,a);
  s.scatterSeed=Math.imul(Number(game.config?.seed),0x9e3779b9)^Math.imul(id,0x85ebca6b);
 }
 s.planes=Array.from({length:a.PLANES},(_,index)=>({...aircraftPose(s,index),cannonShots:0,rocketShots:0,lastCannonShotAt:-Infinity,lastRocketShotAt:-Infinity}));
 // Cluster bomblets outlast the Typhoon's level flyover on their own schedule.
 s.life=s.flightPlan?s.planes.at(-1).exitAt+.8:TYPHOON_RULES.SUPPORT_LIFETIME;
 s.delay=s.warningSeconds=s.planes[0].firstShotAt??a.WARNING_SECONDS;
 if(attackPattern===TYPHOON_PATTERN)prepareTyphoonClusters(s,aircraftPose);
 return s;
}

function scatterUnit(seed){
 seed=Math.imul(seed^(seed>>>16),0x7feb352d);
 seed=Math.imul(seed^(seed>>>15),0x846ca68b);
 return ((seed^(seed>>>16))>>>0)/0x100000000;
}

function impactPoint(s,planeIndex,index,kind,rules){
 const cannon=kind==='cannon',count=cannon?rules.CANNON_ROUNDS_PER_PLANE:rules.ROCKETS_PER_PLANE;
 const planeSeed=s.scatterSeed^Math.imul(planeIndex+1,0xc2b2ae35)^(cannon?0x94d049bb:0xda942043);
 // Round-indexed samples keep the same impacts even if a tick catches up on several launches.
 const seed=planeSeed^Math.imul(index+1,0x27d4eb2f),progress=(index+.5)/count,direction=s.team===0?1:-1;
 const spread=cannon?rules.CANNON_X_SCATTER:rules.ROCKET_X_SCATTER;
 const jitter=(2*scatterUnit(seed)-1)*spread*4*progress*(1-progress);
 let across=scatterUnit(seed^0x165667b1);
 if(!cannon){
  // Each small salvo spans its half of the depth, with a new order and offset per salvo.
  const strips=rules.ROCKET_DEPTH_STRIPS,group=Math.floor(index/strips);
  const order=planeSeed^Math.imul(group+1,0x52dce729);
  const first=Math.floor(scatterUnit(order)*strips),step=scatterUnit(order^0x68bc21eb)<.5?1:strips-1;
  across=((first+index%strips*step)%strips+across)/strips;
 }
 return {x:s.x+direction*s.width*(.94*(progress-.5)+jitter),z:s.z+(planeIndex===0?-1:1)*s.depth*(.025+.44*across)};
}

/** Body-local forward/lateral axes rotated by real nose-down/nose-up pitch.
 * Art uses the same projected basis: x=direction*cos(pitch), y=sin(pitch).
 */
export function aircraftLocalPoint(plane,forward,lateral=0){
 const pitch=plane.pitch||0;
 return {x:plane.x+plane.direction*forward*Math.cos(pitch),z:plane.z+lateral,h:plane.h-forward*Math.sin(pitch)};
}

/** Registered fuselage aperture and alternating wing pods. */
export function aircraftMuzzle(plane,kind='cannon',index=0){
 const model=plane.model??(plane.supportFaction==='ru'?'su25':'a10'),mounts=REFERENCE_AIRCRAFT[model]?.mounts;
 const point=kind==='cannon'?mounts?.cannon:mounts?.rockets?.[index%2];
 return point?referenceAircraftPoint(plane,model,point):aircraftLocalPoint(plane,kind==='cannon'?142:50,kind==='rocket'?(index%2?68:-68):2);
}
function launch(game,s,plane,index,kind,at,rules){
 const pose=aircraftPose(s,plane.index,at),origin=aircraftMuzzle(pose,kind,index),target=impactPoint(s,plane.index,index,kind,rules),speed=kind==='cannon'?rules.CANNON_SPEED:rules.ROCKET_SPEED,length=Math.hypot(target.x-origin.x,target.z-origin.z,origin.h);
 const rocketWeapon=s.attackPattern===SU25_PATTERN?'Su25_Rocket':'A10_Rocket';
 const weapon=kind==='cannon'?'A10_GAU8':rocketWeapon;
 s.projectiles.push({id:++game.id,kind,weapon,team:s.team,supportId:s.id,planeId:plane.id,index,bornAt:at,age:0,speed,flightSeconds:length/speed,x:origin.x,z:origin.z,h:origin.h,prevX:origin.x,prevZ:origin.z,prevH:origin.h,originX:origin.x,originZ:origin.z,originH:origin.h,targetX:target.x,targetZ:target.z,trail:[{...origin}],damage:kind==='cannon'?rules.CANNON_DAMAGE:rules.ROCKET_DAMAGE,radius:kind==='cannon'?rules.CANNON_HIT_RADIUS:rules.ROCKET_RADIUS});
 if(kind==='cannon'){plane.cannonShots++;s.cannonShots++;plane.lastCannonShotAt=game.time-(s.age-at);}else{plane.rocketShots++;s.rocketShots++;plane.lastRocketShotAt=game.time-(s.age-at);}
 game.emit('shot',{weapon,team:s.team,unitId:plane.id,planeId:plane.id,supportId:s.id,x:origin.x,z:origin.z,h:origin.h});
}

function monsterImpactFromAbove(game,unit,point,fallbackRadius){
 if(Math.abs(point.z-unit.z)>(unit.radius??fallbackRadius))return null;
 const pose=monsterSpritePose(unit,game.time),silhouette=pose?.silhouette;
 if(!silhouette)return Math.hypot(point.x-unit.x,point.z-unit.z)<=fallbackRadius?point:null;
 const localX=(point.x-unit.x)*pose.facing/pose.scaleX;
 if(localX<silhouette.left||localX>silhouette.right)return null;
 // Axial fire uses the occupied silhouette column for the visible contact.
 for(const [index,spans] of silhouette.rows.entries()){
  if(!spans?.length)continue;
  for(let i=0;i<spans.length;i+=2)if(localX>=spans[i]&&localX<=spans[i+1]){
   return {x:point.x,z:unit.z,h:(unit.h??0)-(silhouette.top+index+.5)*pose.scaleY};
  }
 }
 return null;
}

function impact(game,s,p){
 if(p.kind==='rocket'&&interceptAegisMissile(game,p,{x:p.targetX,z:p.targetZ},p.damage))return;
 const point={x:p.targetX,z:p.targetZ,h:0},attacker={id:p.planeId,team:s.team,ownerFaction:s.ownerFaction,x:point.x,z:point.z,
  reportSupport:s.attackPattern===SU25_PATTERN?'su25':'a10'};s.impacts++;
 if(!airstrikeRearClear(game,s.team,point))return;
 if(p.kind==='rocket'){
  game.effect('cannonExplosion',point,{radius:p.radius,life:.55,duration:.55,team:s.team,kind:'a10',sourceId:s.id});
  game.effect('cameraShake',point,{life:.16,duration:.16,strength:3,startedAt:game.time,sourceId:s.id});
  game.emit('explosion',{...point,team:s.team,weapon:p.weapon,kind:'a10',support:true,supportId:s.id,planeId:p.planeId,radius:p.radius});
  for(const u of game.blastCandidates?.(point,p.radius)||game.combatants?.()||game.units){if(!live(u)||u.team===s.team||(u.h??0)>100||!insideAirstrike(s,u)||!airstrikeRearClear(game,s.team,u))continue;const d=Math.hypot(u.x-point.x,u.z-point.z);if(d<=p.radius)game.hit(u,damageAgainst(p,u)*(1-d/p.radius),{attacker,kind:'blast',knockback:.45});}
  damageAirstrikeCover(game,point,p.radius,p.damage,attacker,{within:cover=>insideAirstrike(s,cover)});
 }else{
  const {CANNON_SPLASH_RADIUS:radius,CANNON_SPLASH_MULTIPLIER:multiplier}=A10_RULES;
  const targets=[];
  let target,directContact,directDistance=Infinity;
  for(const u of game.blastCandidates?.(point,radius,true)||game.combatants?.()||game.units){
   if(u.team===s.team||!stand(u))continue;
   const isArmor=armored(u),isMonster=u.kind==='monster';
   if(!isArmor&&!isMonster&&(Math.abs(u.x-point.x)>=radius||Math.abs(u.z-point.z)>=radius))continue;
   const distance=Math.hypot(u.x-point.x,u.z-point.z);
   if(!insideAirstrike(s,u)||!airstrikeRearClear(game,s.team,u))continue;
   if(distance<radius)targets.push({u,distance});
   const contact=isArmor?armoredImpactFromAbove(u,point,p.radius):isMonster?monsterImpactFromAbove(game,u,point,p.radius):null;
   if((isArmor||isMonster)?!contact:distance>p.radius)continue;
   if(distance<directDistance||distance===directDistance&&(!target||u.id<target.id)){
    target=u;
    directDistance=distance;
    directContact=contact;
   }
  }
  const cover=airCannonCover(game,point,target,s.team);
  const blocked=cover&&game.random()<COVER_BLOCK_CHANCE;
  if(blocked){
   directContact=null;
   game.damageCover(cover,p.damage,attacker,'bullet',point);
  }
  else if(target)game.hit(target,damageAgainst(p,target),{attacker,kind:'bullet',knockback:.06,
   ...(target.kind==='monster'&&directContact?{impactPoint:directContact}:{})});
  const splashDamage=p.damage*multiplier;
  for(const {u,distance} of targets){
   if(u===target)continue;
   const falloff=1-distance/radius,coverScale=game.lineBlocked(attacker,u)?.35:1;
   game.hit(u,splashDamage*falloff*coverScale,{attacker,kind:'blast',knockback:0});
  }
  damageAirstrikeCover(game,point,radius,splashDamage,attacker,{within:bag=>!(blocked&&bag===cover)&&insideAirstrike(s,bag)});
  const duration=A10_RULES.CANNON_IMPACT_SECONDS;
  const armorContact=directContact&&armored(target)?directContact:null;
  game.effect('a10CannonImpact',point,{radius:p.radius,life:duration,duration,team:s.team,kind:'a10',sourceId:p.id,blocked:!!blocked,
   ...(armorContact?{armorContact,armorApproach:{x:p.originX-point.x,z:p.originZ-point.z,h:p.originH}}:{})});
  game.emit('bulletImpact',{...(directContact??point),weapon:p.weapon,unitId:p.planeId,supportId:s.id,...(blocked?{coverId:cover.id}:target?{targetId:target.id}:{})});
 }
}

/** New rounds preserve their exact launch time even when a large tick catches up. */
export function updateAirstrike(game,s,dt){
 if(!Number.isFinite(dt)||dt<=0||game.state.paused||game.state.winner!==null)return;
 const a=strafeRules(s.attackPattern),cluster=s.attackPattern===TYPHOON_PATTERN;s.delay=Math.max(0,(s.warningSeconds??a.WARNING_SECONDS)-s.age);
 for(const plane of s.planes){
  const oldActive=plane.active;Object.assign(plane,aircraftPose(s,plane.index));
  if(!oldActive&&plane.active)game.emit('a10Flyby',{team:s.team,unitId:plane.id,supportId:s.id,x:plane.x,z:plane.z});
  if(cluster)continue;
  const start=plane.attackStart,rocketStart=start+a.RUN_SECONDS*a.ROCKET_START_FRACTION;
  while(plane.cannonShots<a.CANNON_ROUNDS_PER_PLANE&&start+plane.cannonShots*a.RUN_SECONDS/a.CANNON_ROUNDS_PER_PLANE<=s.age+1e-8)launch(game,s,plane,plane.cannonShots,'cannon',start+plane.cannonShots*a.RUN_SECONDS/a.CANNON_ROUNDS_PER_PLANE,a);
  // Keep every pod launch inside the accelerated firing pass, before the climb.
  while(plane.rocketShots<a.ROCKETS_PER_PLANE&&rocketStart+plane.rocketShots*a.RUN_SECONDS/a.ROCKETS_PER_PLANE<=s.age+1e-8)launch(game,s,plane,plane.rocketShots,'rocket',rocketStart+plane.rocketShots*a.RUN_SECONDS/a.ROCKETS_PER_PLANE,a);
 }
 if(cluster){updateTyphoonClusters(game,s,aircraftPose,insideAirstrike);return;}
 const arrived=[];
 for(let i=s.projectiles.length-1;i>=0;i--){
  const p=s.projectiles[i];p.prevX=p.x;p.prevZ=p.z;p.prevH=p.h;p.age=Math.max(0,s.age-p.bornAt);const t=clamp(p.age/p.flightSeconds,0,1);
  p.x=p.originX+(p.targetX-p.originX)*t;p.z=p.originZ+(p.targetZ-p.originZ)*t;p.h=p.originH*(1-t);
  if(p.kind==='rocket'){
   const from={x:p.prevX,z:p.prevZ,h:p.prevH};
   if(sweepAegisMissile(game,p,from,p,p.damage)??sweepZtz100Missile(game,p,from,p,
    {x:p.targetX,z:p.targetZ,h:0},p.radius,tank=>insideAirstrike(s,tank)&&airstrikeRearClear(game,s.team,tank))){
    s.projectiles.splice(i,1);
    continue;
   }
  }
  p.trail.push({x:p.x,z:p.z,h:p.h});if(p.trail.length>6)p.trail.shift();
  if(t>=1){arrived.push(p);s.projectiles.splice(i,1);}
 }
 // Resolve in physical arrival order, including when a slow frame catches up
 // across several launches. A later rocket cannot precede an earlier impact.
 arrived.sort((a,b)=>(a.bornAt+a.flightSeconds)-(b.bornAt+b.flightSeconds)||a.id-b.id);
 for(const p of arrived)impact(game,s,p);
}
