import {isAce,retreatThreshold,bonuses} from './veterancy.js';
import {WEAPONS} from './arsenal.js';
import {swarmMarked} from './ultimate-air-swarm.js';
import {clamp,distance} from './catalog.js';
import {currentVehicleAim,initializeVehicleAim,slewVehicleAim,tankBoreGeometry,vehicleAimWithinArc,VEHICLE_AIM_RULES,ztz100RoofRoot} from './vehicle-aim.js';
import {referenceGroundBore,registerReferenceWeapons} from './reference-vehicle-layout.js';
import {infantryFiringPoint} from './infantry-silhouette.js';
import {ironSteadyShotActive,ironSalvageEligible,leopardCalibrationReady,leopardHighHealthRangeActive,supportFaction,t90CloseDefenseActive,t90FlexibleTrackingActive,t90TeamFireActive,t90VeteranStacks,tankCriticalHealthActive,VEHICLE_PASSIVE_RULES} from './faction-support.js';
import {advanceLeopardCannonRecovery,armoredFiringPoint,armoredVehiclePriority,weaponRange} from './ballistics.js';
import {vehicleThermobaricDisabled} from './incendiary-support.js';
import {nearestSupplyStation,unitBaseAnchor,stationRepairTime} from './fortifications.js';
import {ARMOR_CONFLICT_RULES} from './game-modes.js';
import {canCommandUnit,orderDestination} from './field-support.js';
import {armorCrowding,armorLanePoints,hordeArmorSteering,hordeArmorTargetOrder,limitHordeArmorMotion,tankSpacingPath,tankStylePath} from './tank-ai-position.js';
import {selectTankAiFire,selectTankRoofTarget} from './tank-ai-fire.js';
import {towerFrontPressure} from './tactics.js';
import {ZTZ100_PASSIVES,initializeZtz100Defense,advanceZtz100Defense,ztz100HighHealthActive} from './ztz100-passives.js';
import {hasUpgrade} from './operations.js';
import {VEHICLE_MOTION,stepVehicleMotion,stopVehicleMotion} from './vehicle-motion.js';

import {BANNER} from './banner-rules.js';
import {LEVIATHAN,fireLeviathanAux,restoreLeviathanMounts} from './ultimate-ground.js';
export const TANK_RULES=Object.freeze({MAX_PER_TEAM:1,HEALTH:5000,SPEED:115.5,BULLET_MULTIPLIER:.28,BLAST_MULTIPLIER:.5,DEPLOY_DELAY:3,REPAIR_RADIUS:420,REPAIR_HP_PER_SECOND:240,REPAIR_RETREAT_FRACTION:.30,REPAIR_FIRE_FRACTION:.30,FIELD_REPAIR_DELAY:5,FIELD_REPAIR_RATE_MULTIPLIER:.5,FIELD_REPAIR_CAP:.75});
export const PACIFIC_FIELD_REPAIR_DELAY=3;
export const TANK_MUZZLE_SMOKE_SECONDS=3;
const TANK_MUZZLE_SMOKE_PUFFS=7;
const TANK_MUZZLE_SMOKE_INTERVAL=.09;
export const TANK_RALLY_RULES=Object.freeze({RADIUS:280,RETREAT_DISTANCE:440,ADVANCE_DISTANCE:1050,REPLAN_SECONDS:1.25,ARRIVAL_DISTANCE:25,LEOPARD_STILL_SECONDS:6});
export const PACIFIC_TANK_RULES=Object.freeze({HEALTH_MULTIPLIER:.85,SPEED_MULTIPLIER:1.38,RALLY_RADIUS:660});
const ready=u=>u.hp>0&&!['death','wounded','ride'].includes(u.state)&&u.h<=100;
const freeTankMovement=game=>game.config.mode==='ArmorConflict';
export const tankStationRepairRadius=game=>freeTankMovement(game)?ARMOR_CONFLICT_RULES.TANK_REPAIR_RADIUS:TANK_RULES.REPAIR_RADIUS;

/** Heal for the part of this tick spent past the damage-free delay. */
export function repairArmorInField(game,vehicle,dt,repairMultiplier=1,capFraction=TANK_RULES.FIELD_REPAIR_CAP){
 if(hasUpgrade(game,'service'))repairMultiplier*=1.3;
 const ace=isAce(vehicle);
 if(ace){
  repairMultiplier*=1.3;
  capFraction=Math.max(capFraction,vehicle.kind==='tank'?1:.9);
 }
 const cap=vehicle.maxHp*capFraction;
 if(dt<=0||vehicle.h>1||vehicle.hp>=cap)return;
 const delay=(vehicle.supportFaction==='wp'?PACIFIC_FIELD_REPAIR_DELAY:TANK_RULES.FIELD_REPAIR_DELAY)-(ace&&vehicle.kind==='armor'?2:0);
 const readySince=vehicle.lastArmorDamageAt+delay;
 const repairDt=clamp(game.time-readySince,0,dt);
 if(!(repairDt>0))return;
 vehicle.hp=Math.min(cap,vehicle.hp+repairDt*TANK_RULES.REPAIR_HP_PER_SECOND*repairMultiplier*TANK_RULES.FIELD_REPAIR_RATE_MULTIPLIER);
 vehicle.fieldRepairing=vehicle.hp<cap;
}

function weaponActor(tank,slot,key,forward,height){
 return initializeVehicleAim({id:`${tank.id}:${slot}`,supportVehicleId:tank.id,team:tank.team,ownerFaction:tank.ownerFaction,x:tank.x-(slot==='remote'?18:0),z:tank.z,h:0,hp:1,maxHp:1,state:'idle',kind:'human',faction:'Normal',weapon:key,ammo:99999,magSize:99999,cooldown:0,reloadTime:0,radius:28,muzzleForward:forward,muzzleHeight:height,aimX:tank.aimX,aimZ:tank.aimZ,facing:tank.direction},tank);
}

import {directionFor,reserveShell} from './front-director.js';
import {suppressionAim} from './platoons.js';
import {repairModules} from './armor-systems.js';
export function initializeTank(game,tank,options={}){
 if(game.front)tank.systemsReady=game.time+4;
 if(game.coalition)tank.ownerFaction=options.ownerFaction??options.faction??tank.ownerFaction??game.config.playerFaction;
 Object.assign(tank,{name:'艾布拉姆斯主战坦克',supportRole:'tank',kind:'tank',faction:'Normal',hp:TANK_RULES.HEALTH,maxHp:TANK_RULES.HEALTH,radius:62,weapon:'AbramsCannon',grenades:0,medkits:0,shield:false,crouched:false,direction:tank.team?-1:1,movementDirection:0,trackDistance:0,cannonShots:0,coaxShots:0,remoteShots:0,lastCannonShotAt:-Infinity,lastCoaxShotAt:-Infinity,lastRemoteShotAt:-Infinity,deployTarget:{x:clamp(options.targetX??game.width/2,62,game.width-62),z:clamp(options.targetZ??tank.z,62,game.depth-62)},deploymentComplete:false});
 tank.cannon=weaponActor(tank,'cannon','AbramsCannon',260,66);
 tank.lastArmorDamageAt=game.time;
 tank.fieldRepairing=false;
 tank.coax=weaponActor(tank,'coax','AbramsCoax',150,66);
 tank.remote=weaponActor(tank,'remote','AbramsRemote',95,108);
 tank.supportFaction=options.supportFaction??supportFaction(game,tank.team,tank.ownerFaction);
 if(tank.supportFaction===BANNER.KEY){
  tank.name='铁棺';tank.maxHp=tank.hp=BANNER.IRON_HP;
  tank.cannon.explosiveRadius=BANNER.IRON_BLAST;
  tank.cannon.damageMultiplier=.90;

 }
 if(tank.supportFaction==='wp'){
  tank.maxHp=TANK_RULES.HEALTH*PACIFIC_TANK_RULES.HEALTH_MULTIPLIER;
  tank.hp=tank.maxHp;
  tank.speedMultiplier=PACIFIC_TANK_RULES.SPEED_MULTIPLIER;
  tank.name='ZTZ100 飞驰轻坦';
  const mount=ztz100RoofRoot(tank,tank.cannon.facing);
  Object.assign(tank.remote,{x:mount.x,muzzleHeight:mount.h,tankBoreFaction:'wp'});
  if(!game.usesLegacyFactions)initializeZtz100Defense(tank);
 }
 tank.cannon.tankBoreFaction=tank.coax.tankBoreFaction=tank.supportFaction;
 if(!game.usesLegacyFactions)registerReferenceWeapons(tank,[tank.cannon,tank.coax,tank.remote],true);
 if(!game.usesLegacyFactions&&tank.supportFaction==='us')tank.cannon.abramsPenetrator=true;
 if(!game.usesLegacyFactions&&tank.supportFaction==='ru'){
  tank.cannon.explosiveRadius=VEHICLE_PASSIVE_RULES.t90MainBlastRadius;
  tank.t90ConfirmedKills=0;
  tank.coax.t90TeamFire=tank.remote.t90TeamFire=true;
 }
 if(!game.usesLegacyFactions&&tank.supportFaction==='eu'){
  tank.leopardCalibrationTime=0;
  tank.leopardOpeningCriticalPending=false;
  tank.cannon.tracerStyle='leopardCannon';
 }
 tank.stationaryTime=0;
 bindTankTraits(game,tank);
 return tank;
}

// Also used after a structured-clone restore. Keep persistent values such as
// calibration time, critical-shot readiness, health and veteran stacks intact.
export function bindTankTraits(game,tank){
 if(tank.ultimateKind==='leviathan')return restoreLeviathanMounts(tank);
 if(tank.supportFaction===BANNER.KEY){
  Object.defineProperty(tank.cannon,'shotSpreadMultiplier',{get:()=>ironSteadyShotActive(tank)?.8:1});
 }
 if(!game.usesLegacyFactions&&tank.supportFaction==='ru'){
  for(const actor of [tank.cannon,tank.remote])Object.defineProperty(actor,'traverseSpeedMultiplier',{
   get:()=>t90FlexibleTrackingActive(tank)?VEHICLE_PASSIVE_RULES.t90FlexibleTrackingTraverseMultiplier:1,
  });
  for(const actor of [tank.coax,tank.remote])Object.defineProperty(actor,'fireRateMultiplier',{
   get:()=>{
    const veteran=actor===tank.coax?1+t90VeteranStacks(tank)*VEHICLE_PASSIVE_RULES.t90VeteranCoaxStackRateBonus:1;
    return veteran+(t90CloseDefenseActive(tank)?VEHICLE_PASSIVE_RULES.t90CloseDefenseFireRateMultiplier-1:0);
   },
  });
  Object.defineProperty(tank.remote,'t90CloseDefenseOrigin',{
   get:()=>t90CloseDefenseActive(tank)?{x:tank.x,z:tank.z}:null,
  });
 }
 if(!game.usesLegacyFactions&&tank.supportFaction==='eu'){
  for(const actor of [tank.cannon,tank.coax,tank.remote]){
   Object.defineProperty(actor,'weaponRangeMultiplier',{
    enumerable:true,
    get:()=>VEHICLE_PASSIVE_RULES.leopardWeaponRangeMultiplier*(leopardHighHealthRangeActive(tank)?VEHICLE_PASSIVE_RULES.leopardHighHealthRangeMultiplier:1),
   });
  }
  Object.defineProperties(tank.cannon,{
   shotSpreadMultiplier:{enumerable:true,get:()=>leopardCalibrationReady(tank)?VEHICLE_PASSIVE_RULES.leopardCalibrationSpreadMultiplier:1},
   projectileSpeedMultiplier:{enumerable:true,get:()=>VEHICLE_PASSIVE_RULES.leopardCannonSpeedMultiplier*
    (leopardCalibrationReady(tank)?VEHICLE_PASSIVE_RULES.leopardCalibrationProjectileSpeedMultiplier:1)},
   consumeLeopardCriticalChance:{value:()=>{
    if(!leopardCalibrationReady(tank))return 0;
    if(!tank.leopardOpeningCriticalPending)return VEHICLE_PASSIVE_RULES.leopardCalibrationCriticalChance;
    tank.leopardOpeningCriticalPending=false;
    return 1;
   }},
  });
 }
}

export function creditT90VeteranProgress(game,sourceId,target){
 if(game.usesLegacyFactions||sourceId==null)return false;
 const tank=game.units.find(unit=>unit.id===sourceId&&unit.kind==='tank'&&unit.supportFaction==='ru');
 if(!tank||tank.team===target.team)return false;
 const armor=target.kind==='tank'||target.vehicleKind==='bradley';
 const credit=armor?VEHICLE_PASSIVE_RULES.t90VeteranVehicleCredit:1;
 tank.t90ConfirmedKills=(tank.t90ConfirmedKills??0)+credit;
 return true;
}

export function tryLeopardEmergencyRepair(game,tank){
 if(game.usesLegacyFactions||game.state.paused||game.state.winner!==null||tank.kind!=='tank'||tank.supportFaction!=='eu'||tank.destroyed||!ready(tank))return false;
 const {leopardEmergencyRepairThreshold,leopardEmergencyRepairFraction,leopardEmergencyRepairCooldown}=VEHICLE_PASSIVE_RULES;
 if(tank.leopardEmergencyRepair||tank.hp>=tank.maxHp*leopardEmergencyRepairThreshold||game.time<(tank.leopardEmergencyRepairReadyAt??-Infinity))return false;
 tank.leopardEmergencyRepairAt=game.time;
 tank.leopardEmergencyRepairReadyAt=game.time+leopardEmergencyRepairCooldown;
 tank.leopardEmergencyRepair={total:tank.maxHp*leopardEmergencyRepairFraction,spent:0,restored:0};
 return true;
}

function advanceLeopardEmergencyRepair(game,tank){
 const repair=tank.leopardEmergencyRepair;
 if(!repair)return;
 const duration=VEHICLE_PASSIVE_RULES.leopardEmergencyRepairSeconds;
 const elapsed=game.time-tank.leopardEmergencyRepairAt;
 const complete=elapsed>=duration-1e-9;
 const scheduled=complete?repair.total:repair.total*clamp(elapsed/duration,0,1);
 const earned=Math.max(0,scheduled-repair.spent);
 if(earned>0){
  const oldHp=tank.hp;
  tank.hp=Math.min(tank.maxHp,oldHp+earned);
  repair.spent=scheduled;
  repair.restored+=tank.hp-oldHp;
 }
 if(complete){
  delete tank.leopardEmergencyRepair;
  game.emit('emergencyRepair',{unitId:tank.id,team:tank.team,x:tank.x,z:tank.z,restored:repair.restored,hp:tank.hp,readyAt:tank.leopardEmergencyRepairReadyAt});
 }
}

function emitTankMuzzlePuff(game,tank,muzzle,axis,burst,index){
 const duration=TANK_MUZZLE_SMOKE_SECONDS-index*TANK_MUZZLE_SMOKE_INTERVAL;
 const life=burst.startedAt+TANK_MUZZLE_SMOKE_SECONDS-game.time;
 if(life<=0)return;
 game.effect('tankMuzzleSmoke',muzzle,{life:Math.min(life,duration),duration,
  dx:axis.dx,dz:axis.dz,sourceId:burst.id,puffIndex:index,team:tank.team});
}

function advanceTankMuzzleSmoke(game,tank){
 const bursts=tank.muzzleSmokeBursts;
 if(!bursts?.length)return;
 let axis,bore;
 for(let i=bursts.length-1;i>=0;i--){
  const burst=bursts[i];
  while(burst.next<TANK_MUZZLE_SMOKE_PUFFS&&burst.startedAt+burst.next*TANK_MUZZLE_SMOKE_INTERVAL<=game.time+1e-9){
   if(!bore){
    axis=currentVehicleAim(tank.cannon,{x:tank.aimX,z:tank.aimZ});
    bore=tank.referenceGroundModel?
     referenceGroundBore(tank,tank.referenceGroundModel,'cannon',axis,game.time,VEHICLE_AIM_RULES.DEPTH_SCALE):
     tankBoreGeometry(tank.levTubeAt?{x:tank.x,z:tank.z,direction:tank.direction,levTube:burst.levTube}:tank,tank.supportFaction,axis);
   }
   emitTankMuzzlePuff(game,tank,bore.cannon,axis,burst,burst.next++);
  }
  if(burst.next===TANK_MUZZLE_SMOKE_PUFFS)bursts.splice(i,1);
 }
 if(!bursts.length)delete tank.muzzleSmokeBursts;
}

function fireMount(game,tank,slot,aim,trigger,dt,mainAxis=null,cooldownDt=dt){
 const actor=tank[slot],key=slot[0].toUpperCase()+slot.slice(1);
 const t90Mount=!game.usesLegacyFactions&&tank.supportFaction==='ru';
 if(t90Mount&&slot!=='cannon'){
  const rate=actor.fireRateMultiplier,previousRate=actor.cooldownRateMultiplier??1;
  if(rate!==previousRate)actor.cooldown*=previousRate/rate;
  actor.cooldownRateMultiplier=rate;
 }
 const residual=slot==='cannon'&&tank.veteran?.level&&actor.cooldown>0?Math.max(0,cooldownDt-actor.cooldown):0;
 const roofRoot=slot==='remote'&&tank.supportFaction==='wp'?ztz100RoofRoot(tank,tank.cannon.facing):null;
 actor.x=roofRoot?.x??tank.x-(slot==='remote'?18:0);actor.z=tank.z;actor.player=!!tank.player;actor.ammo=99999;actor.cooldown=Math.max(0,actor.cooldown-cooldownDt);actor.fireTime=Math.max(0,(actor.fireTime||0)-dt);
 // Fixed tick cooldowns can end with floating-point residue.
 if((slot==='remote'||actor.fireRateMultiplier>1||t90Mount)&&actor.cooldown<1e-9)actor.cooldown=0;
 if(!aim)return;
 // Coax keeps its own physical mount while sharing the main barrel's axis.
 const solved=slewVehicleAim(actor,aim,dt,mainAxis);
 tank[slot+'AimX']=solved.x;tank[slot+'AimZ']=solved.z;
 if(slot==='cannon'){tank.aimX=solved.x;tank.aimZ=solved.z;tank.facing=actor.facing;tank.aimLimited=solved.limited;}
 if(!trigger||!solved.fireable||!solved.aligned&&(!tank.player||slot==='remote')||!game.fire(actor,solved))return solved;
 if(residual)actor.cooldown=Math.max(0,actor.cooldown-residual);
 tank[slot+'Shots']++;tank['last'+key+'ShotAt']=game.time;
 if(tank.ultimateKind==='leviathan'&&slot==='cannon'){
  tank.levTubeAt[actor.levTube]=game.time;
  actor.levTube=1-actor.levTube;
 }
 const b=game.bullets.at(-1),cannon=slot==='cannon';
 if(cannon&&b?.tankBore?.referenceVehicle)tank.cannonRecoilAtShot=b.tankBore.recoil;
 if(b&&cannon&&tank.ztz100Defense)b.ztz100MainRepair=true;
 const muzzleDuration=cannon?.38:.065;
 game.effect(cannon?'cannonMuzzle':'hmgMuzzle',b||{x:actor.x,z:actor.z,h:actor.muzzleHeight},{life:muzzleDuration,duration:muzzleDuration,unitId:actor.id,sourceId:tank.id,team:tank.team,weapon:actor.weapon,dx:b?.dx??actor.facing,dz:b?.dz??0,...(b?.tankBore?{tankBore:b.tankBore}:{}),...(b?.penetrating?{penetrating:true}:{})});
 if(cannon){
  if(tank.aiLeopardWait)delete tank.aiLeopardWait;
  if(b){
   // Propellant exits the physical barrel even when a nearby obstacle clips the shot.
   const bore=b.tankBore,muzzle=bore?.muzzle??b,axis=bore?.axis??b;
   const burst={id:b.id,startedAt:game.time,next:1,...(tank.levTubeAt?{levTube:1-actor.levTube}:{})};
   emitTankMuzzlePuff(game,tank,muzzle,axis,burst,0);
   (tank.muzzleSmokeBursts??=[]).push(burst);
  }
  game.effect('cameraShake',actor,{life:.28,duration:.28,strength:8,startedAt:game.time,sourceId:tank.id});
 }
 return solved;
}

function driveTank(game,tank,dx,dz,dt,{reverse=false,arrival=Infinity,guarded=false}={}){
 if(tank.h>1||tank.mounted||dt<=0)return;
 const motion=tank.supportFaction==='wp'?VEHICLE_MOTION.ztz100:VEHICLE_MOTION.tank;
 const proposed=stepVehicleMotion(tank,dx,dz,dt,game.moveSpeed(tank),motion,arrival);
 const step=guarded?limitHordeArmorMotion(game,tank,proposed):proposed;
 if(step.blocked)stopVehicleMotion(tank);
 if(Math.hypot(step.x,step.z)<1e-9)return;
 const x=tank.x,z=tank.z;
 const turns=!reverse&&Math.abs(step.x)>.001&&Math.sign(step.x)!==tank.direction;
 game.resolveCover(tank,step.x,step.z,turns);
 const mx=tank.x-x,mz=tank.z-z,traveled=Math.hypot(mx,mz);
 if(Math.abs(mx-step.x)>1e-4)tank.driveVelocityX=0;
 if(Math.abs(mz-step.z)>1e-4)tank.driveVelocityZ=0;
 if(traveled<=1e-7)return;
 if(Math.abs(mx)>.001&&!reverse)tank.direction=Math.sign(mx);
 tank.movementDirection=Math.abs(mx)>.001?Math.sign(mx):reverse?-tank.direction:tank.direction;
 tank.trackDistance+=tank.movementDirection*tank.direction*traveled;
 tank.moving=true;
 tank.driveElapsed=step.elapsed;
}

function navigateTank(game,tank,target,dt,reverse=false){
 if(!tank.navGoal||distance(tank.navGoal,target)>80||tank.navUntil<game.time||!tank.navPath?.length){
  tank.navGoal={x:target.x,z:target.z};
  tank.navPath=game.route(tank,target);
  tank.navUntil=game.time+1.25;
 }
 const endpoint=tank.navPath.at(-1);
 followTankPath(game,tank,tank.navPath,dt,reverse);
 return endpoint;
}

function updateTankRepairRoute(game,tank,station,radius,dt){
 if(!station){tank.repairRoute=null;return false;}
 const low=tank.hp<tank.maxHp*retreatThreshold(tank,TANK_RULES.REPAIR_RETREAT_FRACTION);
 let route=tank.repairRoute;
 if(low&&route?.phase!=='withdraw'){
  const front=route?.front??(tank.deploymentComplete&&distance(tank,station)>radius?{x:tank.x,z:tank.z}:tank.deployTarget);
  route=tank.repairRoute={phase:'withdraw',front};tank.navGoal=null;
  if(distance(tank,station)>radius)tank.direction=Math.sign(tank.x-station.x)||tank.direction;
 }
 if(!route)return false;
 if(route.phase==='withdraw'){
  if(tank.hp<tank.maxHp*(tank.levTubeAt?LEVIATHAN.serviceCap:1)){
   if(distance(tank,station)>radius)navigateTank(game,tank,station,dt,true);
   return true;
  }
  if(freeTankMovement(game)&&tank.deploymentComplete){tank.repairRoute=null;tank.navGoal=null;return false;}
  route.phase='return';tank.navGoal=null;
  tank.direction=Math.sign(route.front.x-tank.x)||tank.direction;
 }
 if(distance(tank,route.front)>25){navigateTank(game,tank,route.front,dt);return true;}
 tank.repairRoute=null;tank.deploymentComplete=true;return false;
}

function completeTankDeployment(game,tank,anchor){
 tank.deploymentComplete=true;
 const plan={replanAt:game.time+TANK_RALLY_RULES.REPLAN_SECONDS,path:[]},free=freeTankMovement(game);
 tank.rally=free?null:{...plan,anchor:{...anchor}};
 tank.roam=free?plan:null;
}

export function resetTankRally(game,tank){
 if(!freeTankMovement(game))tank.deployTarget={x:tank.x,z:tank.z};
 tank.order=null;
 tank.navGoal=null;
 tank.navPath=[];
 tank.repairRoute=null;
 completeTankDeployment(game,tank,tank.deployTarget);
}

function rallyPath(game,tank,enemies,targetOrder,minimumStationaryTime){
 const {RADIUS,RETREAT_DISTANCE,ADVANCE_DISTANCE}=TANK_RALLY_RULES,{anchor}=tank.rally;
 const range=weaponRange(tank.cannon,WEAPONS.AbramsCannon);
 const nearby=enemies.filter(enemy=>distance(anchor,enemy)<=range*(swarmMarked(game,tank.team,enemy)?1.25:1)+RADIUS);
 // Leopard 2 holds its firing position between combat movements. Regrouping remains available.
 if(nearby.length&&tank.stationaryTime+1e-9<minimumStationaryTime)return tank.rally.path;
 const target=nearby.sort(targetOrder)[0];
 const crowding=armorCrowding(game,tank);
 const positions=[anchor];
 if(target){
  const bearing=Math.atan2(target.z-anchor.z,target.x-anchor.x);
  for(let step=0;step<8;step++){
   const angle=bearing+step*Math.PI/4,reach=RADIUS-30;
   positions.push({x:clamp(anchor.x+Math.cos(angle)*reach,tank.radius,game.width-tank.radius),z:clamp(anchor.z+Math.sin(angle)*reach,tank.radius,game.depth-tank.radius)});
  }
 }
 const score=point=>{
  const base=distance(point,tank)*.17+distance(point,anchor)*(target ? .12 : .7)+crowding(point);
  if(!target)return base;
  const origin={x:point.x,z:point.z,team:tank.team,weapon:tank.cannon.weapon},shotDistance=distance(point,target);
  let clearance=RETREAT_DISTANCE;
  for(const enemy of nearby)clearance=Math.min(clearance,distance(point,enemy));
  return base+(RETREAT_DISTANCE-clearance)*2.8+Math.max(0,shotDistance-ADVANCE_DISTANCE)*.72
   +(vehicleAimWithinArc(origin,target)?0:135)+(game.lineBlocked(origin,target)?125:0);
 };
 const stay=score(tank);
 const ranked=positions.filter(point=>distance(tank,point)>20).map(point=>({point,cost:score(point)})).sort((a,b)=>a.cost-b.cost);
 for(const {point,cost} of ranked){
  if(cost>=stay-12)break;
  const path=game.route(tank,point);
  if(path.length&&distance(path.at(-1),point)<=18&&path.every(waypoint=>distance(waypoint,anchor)<=RADIUS))return path;
 }
 return [];
}

function roamPath(game,tank,enemies,targetOrder){
 const target=enemies.slice().sort(targetOrder)[0];
 if(!target)return [];
 const {RETREAT_DISTANCE,ADVANCE_DISTANCE}=TANK_RALLY_RULES;
 // Find a useful firing position around the current opponent, without referring
 // back to the original deployment point. Guard enough space to engage.
 const bearing=Math.atan2(tank.z-target.z,tank.x-target.x);
 const reach=clamp(distance(tank,target),RETREAT_DISTANCE+120,ADVANCE_DISTANCE-200);
 const points=Array.from({length:8},(_,i)=>({
  x:clamp(target.x+Math.cos(bearing+i*Math.PI/4)*reach,tank.radius,game.width-tank.radius),
  z:clamp(target.z+Math.sin(bearing+i*Math.PI/4)*reach,tank.radius,game.depth-tank.radius),
 }));
 const nearby=enemies.filter(enemy=>distance(target,enemy)<=ADVANCE_DISTANCE||distance(tank,enemy)<=ADVANCE_DISTANCE);
 const crowding=armorCrowding(game,tank);
 const cost=point=>{
  const origin={x:point.x,z:point.z,team:tank.team,weapon:tank.cannon.weapon};
  const nearest=nearby.reduce((min,enemy)=>Math.min(min,distance(point,enemy)),RETREAT_DISTANCE);
  return (RETREAT_DISTANCE-nearest)*2.8+Math.max(0,distance(point,target)-ADVANCE_DISTANCE)*.72
   +(vehicleAimWithinArc(origin,target)?0:210)+(game.lineBlocked(origin,target)?360:0)+distance(tank,point)*.17+crowding(point);
 };
 const stay=cost(tank);
 const ranked=points.filter(point=>distance(tank,point)>20).map(point=>({point,cost:cost(point)})).sort((a,b)=>a.cost-b.cost);
 for(const candidate of ranked){
  if(candidate.cost>=stay-12)break;
  const path=game.route(tank,candidate.point),end=path.at(-1);
  if(end&&distance(tank,end)>20&&cost(end)<stay-12)return path;
 }
 return [];
}

function followTankPath(game,tank,path,dt,reverse=false){
 while(path.length&&distance(tank,path[0])<1e-7)path.shift();
 const move=hordeArmorSteering(game,tank,path[0],reverse),point=move.point;
 if(point)driveTank(game,tank,point.x-tank.x,point.z-tank.z,dt,{arrival:distance(tank,point),reverse:move.reverse,guarded:true});
}

function updateTankRally(game,tank,enemies,targetOrder,dt,faction){
 const {RADIUS,REPLAN_SECONDS}=TANK_RALLY_RULES,rally=tank.rally;
 if(!rally||dt<=0)return;
 const radius=faction==='wp'?PACIFIC_TANK_RULES.RALLY_RADIUS:RADIUS;
 if(faction==='wp'){
  const tower=game.state.signalTower,front=tower&&towerFrontPressure(game)?.leadingFront;
  if(front&&rally.pacificFront!==front){
   rally.pacificFront=front;
   const x=front==='east'?tower.x+655:tower.x+270;
   const z=front==='east'?tower.z+80:tower.z+(front==='north'?-750:750);
   rally.anchor=game.route(tank,{x,z}).at(-1)??{x,z};
   rally.path=[];rally.replanAt=game.time;
  }
 }
 if(distance(tank,rally.anchor)>radius){navigateTank(game,tank,rally.anchor,dt);return;}
 if(game.time>=rally.replanAt){
  const minimumStationaryTime=faction==='eu'?TANK_RALLY_RULES.LEOPARD_STILL_SECONDS:0;
  const waitForPosition=faction==='eu'&&tank.stationaryTime+1e-9<minimumStationaryTime;
  const styledPath=faction&&!waitForPosition?tankStylePath(game,tank,enemies,{targetOrder,anchor:rally.anchor,radius}):null;
  rally.path=styledPath??rallyPath(game,tank,enemies,targetOrder,minimumStationaryTime);
  if(!rally.path.length&&!waitForPosition)rally.path=tankSpacingPath(game,tank,{anchor:rally.anchor,radius});
  rally.replanAt=game.time+REPLAN_SECONDS;
 }
 followTankPath(game,tank,rally.path,dt);
}

function tankReplanDelay(tank,faction,path){
 // Let the T-90M reach the intended flank while accelerating away from a stop.
 const pullingAway=faction==='ru'&&path?.length&&!tank.driveVelocityX&&!tank.driveVelocityZ;
 return TANK_RALLY_RULES.REPLAN_SECONDS+(pullingAway?VEHICLE_MOTION.tank.accelerationSeconds/2:0);
}

function updateTankRoam(game,tank,enemies,targetOrder,dt,faction){
 if(dt<=0)return;
 const directed=directionFor(game,tank);
 if(directed){navigateTank(game,tank,directed,dt);return;}
 const roam=tank.roam??(tank.roam={replanAt:game.time,path:[]});
 if(game.time>=roam.replanAt){
  const styledPath=faction?tankStylePath(game,tank,enemies,{targetOrder}):null;
  roam.path=styledPath??roamPath(game,tank,enemies,targetOrder);
  if(!roam.path.length&&(faction!=='eu'||!enemies.length||tank.stationaryTime>=TANK_RALLY_RULES.LEOPARD_STILL_SECONDS)){
   roam.path=tankSpacingPath(game,tank);
  }
  roam.replanAt=game.time+tankReplanDelay(tank,faction,roam.path);
 }
 followTankPath(game,tank,roam.path,dt);
}

function updateTankOrder(game,tank,station,enemies,targetOrder,dt,faction){
 const {order}=tank;
 if(!order||!order.selected&&!freeTankMovement(game))return false;
 const leader=game.findControllable(order.leaderId);
 if(order.until<=game.time||!canCommandUnit(leader)||leader.team!==tank.team){
  tank.order=null;
  return false;
 }
 if(dt<=0)return true;
 const keepOnField=({x,z})=>({
  x:clamp(x,tank.radius,game.width-tank.radius),
  z:clamp(z,tank.radius,game.depth-tank.radius),
 });
 if(order.point){
  if(order.kind==='focus'){
   const enemy=enemies.find(a=>a.id===order.point.targetId);
   if(!enemy){tank.order=null;return false;}
   if(game.aiCanAcquire(tank,enemy))Object.assign(order.point,{x:enemy.x,z:enemy.z});
   if(distance(tank,order.point)>WEAPONS.AbramsCannon.range*.75||game.lineBlocked(tank,enemy))navigateTank(game,tank,order.point,dt);
  }else{
   const goal=orderDestination(game,tank);
   if(distance(tank,goal)>45)navigateTank(game,tank,goal,dt);
   else if(order.kind==='move')tank.order=null;
  }
  return true;
 }
 const row=Math.floor(order.slot/2),lane=order.slot%2?1:-1;
 if(order.kind==='retreat'){
  const rear=unitBaseAnchor(game,tank);
  const rearPosition=station??rear;
  const goal=keepOnField({x:rearPosition.x+rear.facing*90,z:rearPosition.z+lane*(75+row*150)});
  if(distance(tank,goal)>45){
   tank.direction=rear.facing;
   navigateTank(game,tank,goal,dt,true);
  }
 }else if(order.kind==='follow'){
  const facing=leader.facing||(tank.team?-1:1);
  const goal=keepOnField({x:leader.x-facing*(155+row*130),z:leader.z+lane*(90+row*42)});
  if(distance(tank,goal)>45)navigateTank(game,tank,goal,dt);
 }else{
  if(faction){
   if(game.time>=(order.tankReplanAt??-Infinity)){
    order.tankPath=tankStylePath(game,tank,enemies,{targetOrder,charge:true,slot:order.slot});
    if(order.tankPath?.length===0&&(faction!=='eu'||tank.stationaryTime>=TANK_RALLY_RULES.LEOPARD_STILL_SECONDS)){
     order.tankPath=tankSpacingPath(game,tank,{charge:true,forward:tank.team?-1:1});
    }
    order.tankReplanAt=game.time+tankReplanDelay(tank,faction,order.tankPath);
   }
   if(order.tankPath){followTankPath(game,tank,order.tankPath,dt);return true;}
  }
  const direction=tank.team?-1:1;
  const contact=enemies.filter(u=>(!faction||(u.x-tank.x)*direction>=0)&&game.aiCanAcquire(tank,u)).sort(targetOrder)[0];
  const goal=contact??{x:game.width/2,z:tank.z};
  const forward=contact||(game.width/2-tank.x)*direction>0;
  if(forward&&distance(tank,goal)>(contact?550:45)){
   const crowding=armorCrowding(game,tank);
   const cost=point=>crowding(point)+distance(point,goal)*.55+distance(point,tank)*.12;
   const lane=armorLanePoints(game,tank,goal,1).sort((a,b)=>cost(a)-cost(b))[0];
   navigateTank(game,tank,lane,dt);
  }
 }
 return true;
}

/** Three independent mounts; the roof gun always remains an automatic sentry. */
export function updateTank(game,tank,dt,input=null){
 tank.repairing=false;
 tank.fieldRepairing=false;
 if(!ready(tank)||game.state.paused||game.state.winner!==null)return;
 advanceZtz100Defense(tank,dt);
 tryLeopardEmergencyRepair(game,tank);
 const emergencyActive=!!tank.leopardEmergencyRepair;
 advanceLeopardEmergencyRepair(game,tank);
 tank.moving=false;tank.movementDirection=0;tank.driveElapsed=0;
 const faction=game.usesLegacyFactions?null:tank.supportFaction;
 const station=nearestSupplyStation(game,tank), repairRadius=tankStationRepairRadius(game);
 const disabled=vehicleThermobaricDisabled(tank,game.time);
 const driveDt=clamp(game.time-(tank.disabledUntil??-Infinity),0,dt);
 const enemies=disabled?[]:(game.combatants?.()||game.units).filter(u=>u.team!==tank.team&&ready(u));
 const normalOrder=(a,b)=>armoredVehiclePriority(a,b)||distance(tank,a)-distance(tank,b)||a.id-b.id;
 const targetOrder=input?normalOrder:hordeArmorTargetOrder(game,tank,normalOrder);
 if(faction==='ru'&&tank.t90TeamFireStreak&&!t90TeamFireActive(tank))tank.t90TeamFireStreak=null;
 let aim=null,cannonTrigger=false,coaxTrigger=false,remote=null,repairRouteActive=false,orderActive=false;
 if(disabled){
  if(tank.aiLeopardWait)delete tank.aiLeopardWait;
  tank.crouched=false;
  stopVehicleMotion(tank);
 }else if(input){
  // Manual steering supersedes any incomplete autonomous repair trip.
  if(tank.repairRoute){tank.repairRoute=null;tank.navGoal=null;}
  tank.order=null;
  delete tank.aiPenetratorHold;
  delete tank.aiLeopardWait;
  const i=game.inputState(input);tank.crouched=false;driveTank(game,tank,i.x,i.z,driveDt);aim=i.aim;cannonTrigger=coaxTrigger=i.fire;game.previousInput=i;
 }else{
  tank.crouched=false;
  orderActive=updateTankOrder(game,tank,station,enemies,targetOrder,driveDt,faction);
  if(orderActive)tank.repairRoute=null;
  else repairRouteActive=updateTankRepairRoute(game,tank,station,repairRadius,driveDt);
  if(!repairRouteActive&&!orderActive&&!tank.deploymentComplete&&
   (distance(tank,tank.deployTarget)>TANK_RALLY_RULES.ARRIVAL_DISTANCE||tank.driveVelocityX||tank.driveVelocityZ)){
   const endpoint=navigateTank(game,tank,tank.deployTarget,driveDt);
   // A selected point inside solid scenery resolves to the nearest navigable endpoint.
   if(endpoint&&distance(tank,endpoint)<1e-7)completeTankDeployment(game,tank,endpoint);
  }
 }
 if(!repairRouteActive&&!tank.rally&&!tank.roam&&!tank.moving&&distance(tank,tank.deployTarget)<=TANK_RALLY_RULES.ARRIVAL_DISTANCE)completeTankDeployment(game,tank,tank.deployTarget);
 const lev=tank.ultimateKind==='leviathan';
 const serviceMax=tank.maxHp*(lev?LEVIATHAN.serviceCap:1);
 const servicing=station&&tank.h<=1&&tank.hp<serviceMax&&distance(tank,station)<=repairRadius;
 if(input||disabled||repairRouteActive||orderActive||servicing){
  const plan=tank.rally??tank.roam;
  if(plan){plan.path=[];plan.replanAt=game.time+TANK_RALLY_RULES.REPLAN_SECONDS;}
 }else if(tank.deploymentComplete&&!tank.moving){
  if(freeTankMovement(game))updateTankRoam(game,tank,enemies,targetOrder,driveDt,faction);
  else updateTankRally(game,tank,enemies,targetOrder,driveDt,faction);
 }
 if(!disabled&&!input&&!tank.moving){
  driveTank(game,tank,0,0,driveDt,{reverse:repairRouteActive&&tank.repairRoute?.phase==='withdraw'||orderActive&&tank.order?.kind==='retreat',guarded:true});
 }
 const repairStation=nearestSupplyStation(game,tank);
 const atRepairStation=repairStation&&tank.h<=1&&distance(tank,repairStation)<=repairRadius;
 repairModules(game,tank,dt,atRepairStation);
 if(lev)tank.levServicing=!!atRepairStation;
 const repairMultiplier=faction==='us'?VEHICLE_PASSIVE_RULES.abramsRepairMultiplier:1;
 if(dt>0&&atRepairStation&&tank.hp<serviceMax){
  tank.hp=Math.min(serviceMax,tank.hp+stationRepairTime(game,repairStation,dt)*TANK_RULES.REPAIR_HP_PER_SECOND*repairMultiplier);
  tank.repairing=tank.hp<serviceMax;
 }else if(!atRepairStation&&!emergencyActive){
  const cap=lev?.3:faction==='wp'?ZTZ100_PASSIVES.FIELD_REPAIR_CAP:TANK_RULES.FIELD_REPAIR_CAP;
  const salvage=!game.usesLegacyFactions&&ironSalvageEligible(tank);
  repairArmorInField(game,tank,dt,salvage?1.5:repairMultiplier,salvage?.30:cap);
 }
 const beforeStill=tank.stationaryTime;
 const parkedDt=Math.max(0,dt-tank.driveElapsed);
 tank.stationaryTime=tank.moving?parkedDt:beforeStill+parkedDt;
 if(faction==='eu'){
  advanceLeopardCannonRecovery(tank.cannon,game.time,parkedDt,parkedDt>0);
  const wasCalibrated=leopardCalibrationReady(tank);
  const calibrationDt=clamp(game.time-(tank.leopardCalibrationInterruptedAt??-Infinity),0,parkedDt);
  const priorCalibration=tank.moving?0:tank.leopardCalibrationTime??0;
  tank.leopardCalibrationTime=!leopardHighHealthRangeActive(tank)?0:Math.min(VEHICLE_PASSIVE_RULES.leopardCalibrationSeconds,priorCalibration+calibrationDt);
  if(!leopardCalibrationReady(tank))tank.leopardOpeningCriticalPending=false;
  else if(!wasCalibrated)tank.leopardOpeningCriticalPending=true;
 }
 const stabilized=faction==='eu'&&tank.stationaryTime+1e-9>=VEHICLE_PASSIVE_RULES.leopardStationarySeconds;
 tank.cannon.spreadCapMultiplier=tank.coax.spreadCapMultiplier=stabilized?VEHICLE_PASSIVE_RULES.leopardSpreadCapMultiplier:1;
 tank.cannon.armorTractionDebuff=faction==='ru';
 let rate=lev?2*(tank.hp<tank.maxHp*.25?1.35:1):1;
 if(faction===BANNER.KEY&&tank.hp>tank.maxHp*.60)rate=1.15;
 if(stabilized)rate=VEHICLE_PASSIVE_RULES.leopardStationaryMainRateMultiplier;
 if(faction==='ru'){
  rate+=t90VeteranStacks(tank)*VEHICLE_PASSIVE_RULES.t90VeteranStackRateBonus;
  if(tankCriticalHealthActive(tank))rate+=VEHICLE_PASSIVE_RULES.t90CriticalMainRateMultiplier-1;
 }
 if(faction==='wp'&&tank.moving&&ztz100HighHealthActive(tank))rate*=ZTZ100_PASSIVES.MOVING_MAIN_RATE_MULTIPLIER;
 const previousRate=tank.cannon.fireRateMultiplier??1;
 let cannonDt=dt;
 if(rate!==previousRate){
  // Spend the part before the threshold at the old rate, then preserve the remaining reload progress.
  const beforeChange=stabilized?clamp(VEHICLE_PASSIVE_RULES.leopardStationarySeconds-beforeStill,0,dt):0;
  tank.cannon.cooldown=Math.max(0,tank.cannon.cooldown-beforeChange)*(previousRate+bonuses(tank).rate)/(rate+bonuses(tank).rate);
  cannonDt-=beforeChange;
 }
 tank.cannon.fireRateMultiplier=rate;
 if(!disabled){
  if(input)remote=selectTankRoofTarget(game,tank,enemies,{faction,targetOrder});
  else{
   // At the station, the main gun and coax resume as soon as repairs cross the firing threshold.
   const canFireMain=!repairRouteActive||tank.moving||atRepairStation&&tank.hp>=tank.maxHp*TANK_RULES.REPAIR_FIRE_FRACTION;
   ({aim,cannonTrigger,coaxTrigger,remote}=selectTankAiFire(game,tank,enemies,{faction,canFireMain,repairRouteActive,targetOrder,dt:cannonDt}));
  }
 }
 if(!disabled&&!input&&tank.order?.directive==='suppress'){
  aim=suppressionAim(game,tank);cannonTrigger=distance(tank,aim)<=weaponRange(tank.cannon,WEAPONS.AbramsCannon);coaxTrigger=distance(tank,aim)<WEAPONS.AbramsCoax.range;
 }
 const mainTarget=input?aim:armoredFiringPoint(aim)??infantryFiringPoint(game,tank.cannon,aim)??aim;
 const previousShot=game.bullets.at(-1);
 const mainAxis=fireMount(game,tank,'cannon',mainTarget,cannonTrigger&&!(lev&&tank.faults?.gun),dt,null,cannonDt);
 if(!input&&game.bullets.at(-1)!==previousShot)reserveShell(game,tank,aim,game.bullets.at(-1));
 advanceTankMuzzleSmoke(game,tank);
 if(lev){if(!tank.trainingStand||game.training?.options.auxiliary)fireLeviathanAux(game,tank,enemies,dt,disabled);}
 else{
  fireMount(game,tank,'coax',mainTarget,coaxTrigger&&!!mainTarget,dt,mainAxis);
  const inReach=!!remote&&(!swarmMarked(game,tank.team,remote)||distance(tank.remote,remote)<=weaponRange(tank.remote,WEAPONS.AbramsRemote));
  fireMount(game,tank,'remote',armoredFiringPoint(remote)??infantryFiringPoint(game,tank.remote,remote)??remote,inReach,dt);
 }
 tank.ammo=tank.cannon.ammo;tank.magSize=tank.cannon.magSize;
 tank.cooldown=tank.cannon.cooldown;tank.fireTime=Math.max(tank.cannon.fireTime||0,tank.coax.fireTime||0,tank.remote.fireTime||0);
 tank.state=tank.moving?'drive':tank.fireTime>0?'fire':'idle';
}
