import {WEAPONS} from './arsenal.js';
import {swarmMarked} from './ultimate-air-swarm.js';
import {ABRAMS_PENETRATOR_RULES,isNextAbramsPenetrator,terrainLineBlocked,weaponRange} from './ballistics.js';
import {distance} from './catalog.js';
import {
 leopardCalibrationReady,leopardHighHealthRangeActive,t90AlliedFireTargets,t90CloseDefenseActive,
 t90CloseDefenseTarget,t90TeamFireActive,VEHICLE_PASSIVE_RULES,
} from './faction-support.js';
import {vehicleAimWithinArc,ztz100RoofRoot} from './vehicle-aim.js';
import {LEOPARD_ADVANCE_RULES,leopardAimWithinArc} from './tank-ai-position.js';

const PENETRATOR_PATIENCE_SECONDS=2;
const PENETRATOR_CLOSE_RANGE_FRACTION=.30;
const PENETRATOR_LINE_CANDIDATES=12;
const LEOPARD_CALIBRATION_RANGE_FRACTION=.55;
const LEOPARD_TRANSIT_WAIT=.75;
const LEOPARD_CONTACT_GRACE=.4;
const armored=unit=>unit.kind==='tank'||unit.vehicleKind==='bradley';

function withMarkedPriority(targetOrder,marked){
 return (a,b)=>Number(marked.has(b.id))-Number(marked.has(a.id))||targetOrder(a,b);
}

function mountOrigin(tank,slot){
 const roof=slot==='remote'&&tank.supportFaction==='wp'?ztz100RoofRoot(tank,tank.cannon.facing):null;
 const gun=tank[slot];
 return {x:roof?.x??tank.x-(slot==='remote'?18:0),z:tank.z,team:tank.team,weapon:gun.weapon,tankBoreFaction:gun.tankBoreFaction,
  muzzleHeight:roof?.h??gun.muzzleHeight,muzzleForward:gun.muzzleForward,referenceVehicle:gun.referenceVehicle};
}

export function selectTankRoofTarget(game,tank,enemies,{faction,targetOrder,marked=t90AlliedFireTargets(game,tank)}){
 const origin=mountOrigin(tank,'remote');
 const range=weaponRange(tank.remote,WEAPONS.AbramsRemote);
 let candidates=enemies.filter(unit=>game.aiCanAcquire(tank,unit,range,distance(origin,unit))&&vehicleAimWithinArc(origin,unit))
  .sort(withMarkedPriority(targetOrder,marked));
 if(candidates.some(a=>swarmMarked(game,tank.team,a)&&distance(origin,a)>range)){
  const inRange=candidates.filter(a=>distance(origin,a)<=range);
  if(inRange.length)candidates=inRange;
 }
 const clear=unit=>!game.lineBlocked(origin,unit);
 const armor=candidates.find(unit=>armored(unit)&&clear(unit));
 if(armor)return armor;
 if(faction==='ru'&&t90CloseDefenseActive(tank)&&(!game.coalition||tank.player)){
  const close=candidates.find(unit=>t90CloseDefenseTarget(unit,tank)&&clear(unit));
  if(close)return close;
 }
 return candidates.find(clear)??candidates[0];
}

function overlappingShot(origin,primary,targets,range){
 const dx=primary.x-origin.x,dz=primary.z-origin.z,length=Math.hypot(dx,dz);
 return targets.some(other=>{
  if(other===primary)return false;
  const x=other.x-origin.x,z=other.z-origin.z;
  const along=(dx*x+dz*z)/length,cross=Math.abs(dx*z-dz*x)/length;
  return along>0&&along<=range&&cross<=(other.radius??0)*(other.crouched?.85:1)+ABRAMS_PENETRATOR_RULES.COLLISION_PADDING;
 });
}

function abramsMainAim(game,tank,candidates,origin,range,dt,aim,marked){
 // Allied focus calls and a clear armored target both justify the special shot at once.
 const clearTargets=candidates.filter(unit=>!terrainLineBlocked(game,origin,unit));
 const valuable=clearTargets.find(unit=>marked.has(unit.id))??clearTargets.find(armored)
  ??clearTargets.slice(0,PENETRATOR_LINE_CANDIDATES).find(unit=>overlappingShot(origin,unit,clearTargets,range));
 if(valuable)return {aim:valuable,trigger:true};
 const fallback=clearTargets[0]??aim;
 if(distance(tank,fallback)<=WEAPONS.AbramsCannon.range*PENETRATOR_CLOSE_RANGE_FRACTION&&clearTargets.length){
  return {aim:fallback,trigger:true};
 }
 const sequence=(tank.cannon.shotSequence??0)+1;
 if(tank.cannon.cooldown<=dt+1e-9&&tank.aiPenetratorHold?.sequence!==sequence){
  tank.aiPenetratorHold={sequence,until:game.time+PENETRATOR_PATIENCE_SECONDS};
 }
 return {aim:fallback,trigger:tank.aiPenetratorHold?.sequence===sequence&&game.time+1e-9>=tank.aiPenetratorHold.until};
}

function leopardTarget(game,tank,candidates,origin,marked){
 // Check the expensive sprite hit points in priority order, only until a
 // valid shot is found. Keep a breachable obstacle as a last resort.
 let breach=null;
 for(const unit of candidates){
  if(!leopardAimWithinArc(game,tank,tank,unit))continue;
  if(game.lineBlocked(origin,unit)){
   if(!breach&&!terrainLineBlocked(game,origin,unit,true))breach=unit;
   continue;
  }
  // Two near-equidistant enemies on opposite elevations can trade priority
  // every tick. Finish one legal traverse before accepting a lateral switch.
  const wait=tank.aiLeopardWait;
  if(wait&&tank.cannon.aimAligned===false&&wait.targetId!==unit.id&&game.time<wait.trackUntil){
   const current=candidates.find(other=>other.id===wait.targetId);
   if(current&&armored(current)===armored(unit)&&!marked.has(unit.id)&&
      leopardAimWithinArc(game,tank,tank,current)&&!game.lineBlocked(origin,current))return current;
  }
  return unit;
 }
 return breach;
}

function leopardMainTrigger(game,tank,aim,range,dt){
 if(tank.cannon.cooldown>dt+1e-9)return false;
 const {leopardStationarySeconds,leopardCalibrationSeconds}=VEHICLE_PASSIVE_RULES;
 const separation=distance(tank,aim);
 // One patience budget per loaded shell. Moving, switching targets or losing
 // calibration must not restart the clock. Short gaps can occur at the arc edge.
 let wait=tank.aiLeopardWait;
 if(!wait||game.time-wait.lastContact>LEOPARD_CONTACT_GRACE+dt){
  // Preserve the short prepared advances. Initial deployment can take much longer.
  const transit=tank.moving&&!tank.deploymentComplete;
  const budget=transit?LEOPARD_TRANSIT_WAIT:leopardCalibrationSeconds+(tank.moving?leopardStationarySeconds:0);
  wait=tank.aiLeopardWait={until:game.time+budget,lastContact:game.time};
 }
 wait.lastContact=game.time;
 if(wait.targetId!==aim.id){
  wait.targetId=aim.id;
  wait.trackUntil=game.time+.45;
 }
 if(separation<=LEOPARD_ADVANCE_RULES.CLOSE_DEFENSE_DISTANCE||leopardCalibrationReady(tank))return true;
 const underFire=game.time-(tank.leopardCalibrationInterruptedAt??-Infinity)<leopardStationarySeconds;
 const distant=separation>=range*LEOPARD_CALIBRATION_RANGE_FRACTION;
 const prepare=distant&&leopardHighHealthRangeActive(tank)&&!underFire;
 if(!tank.moving&&tank.stationaryTime+1e-9>=leopardStationarySeconds&&!prepare)return true;
 if(underFire)wait.until=Math.min(wait.until,game.time+LEOPARD_TRANSIT_WAIT);
 return game.time+1e-9>=wait.until;
}

function t90Aim(game,tank,candidates,origin,aim,marked,coaxOrigin,coaxRange,roofOrigin,roofRange){
 if(!aim)return null;
 const armorTargets=candidates.filter(armored);
 if(!armorTargets.length)return aim;
 const hasLine=unit=>!game.lineBlocked(origin,unit);
 const alliedFocus=armorTargets.find(unit=>marked.has(unit.id)&&hasLine(unit));
 if(alliedFocus)return alliedFocus;
 if(tank.t90SlowTargetUntil>game.time){
  const allyNearby=unit=>unit.id!==tank.id&&unit.team===tank.team&&unit.hp>0&&armored(unit)
   &&distance(unit,tank)<=VEHICLE_PASSIVE_RULES.t90TeamFireAllyRadius;
  const alliedArmor=game.units.some(allyNearby)||game.supports?.some(allyNearby);
  const slowed=!alliedArmor&&armorTargets.find(unit=>unit.id===tank.t90SlowTargetId&&hasLine(unit));
  if(slowed)return slowed;
 }
 const streak=tank.t90TeamFireStreak,mark=tank.t90TeamFireMark;
 const withinBothGuns=unit=>game.aiCanAcquire(tank,unit,coaxRange,distance(coaxOrigin,unit))
  &&game.aiCanAcquire(tank,unit,roofRange,distance(roofOrigin,unit))
  &&vehicleAimWithinArc(roofOrigin,unit)&&hasLine(unit)&&!game.lineBlocked(coaxOrigin,unit)&&!game.lineBlocked(roofOrigin,unit);
 if(t90TeamFireActive(tank)){
  const streakTargetId=streak?.times?.some(time=>game.time-time<=VEHICLE_PASSIVE_RULES.t90TeamFireWindow+1e-9)?streak.targetId:undefined;
  const focus=armorTargets.find(unit=>unit.id===streakTargetId&&withinBothGuns(unit))
   ??armorTargets.find(unit=>unit.id===mark?.targetId&&mark.until>game.time&&withinBothGuns(unit))
   ??armorTargets.find(withinBothGuns);
  if(focus)return focus;
 }
 return armorTargets.find(hasLine)??aim;
}

/** Target selection and delays affect autonomous trigger pulls only. */
import {coordinateFire} from './front-director.js';
export function selectTankAiFire(game,tank,enemies,{faction,canFireMain,repairRouteActive,targetOrder,dt=0}){
 const marked=t90AlliedFireTargets(game,tank),order=withMarkedPriority(targetOrder,marked);
 const origin=mountOrigin(tank,'cannon'),range=weaponRange(tank.cannon,WEAPONS.AbramsCannon);
 let candidates=canFireMain?enemies.filter(unit=>game.aiCanAcquire(tank,unit,range,distance(origin,unit))
  &&(faction==='eu'||vehicleAimWithinArc(origin,unit))).sort(order):[];
 if(candidates.some(a=>swarmMarked(game,tank.team,a)&&distance(origin,a)>range)){
  const inRange=candidates.filter(a=>distance(origin,a)<=range);
  if(inRange.length)candidates=inRange;
 }
 coordinateFire(game,tank,candidates);
 const coaxOrigin=mountOrigin(tank,'coax'),roofOrigin=mountOrigin(tank,'remote');
 const coaxRange=weaponRange(tank.coax,WEAPONS.AbramsCoax),roofRange=weaponRange(tank.remote,WEAPONS.AbramsRemote);
 let aim=faction==='eu'?leopardTarget(game,tank,candidates,origin,marked):
  candidates.find(unit=>!game.lineBlocked(origin,unit))??candidates[0]??null;
 let cannonTrigger=!!aim;
 if(faction==='us'){
  if(!repairRouteActive&&isNextAbramsPenetrator(tank.cannon)){
   if(aim)({aim,trigger:cannonTrigger}=abramsMainAim(game,tank,candidates,origin,range,dt,aim,marked));
  }else delete tank.aiPenetratorHold;
 }else if(faction==='eu'){
  if(aim&&!repairRouteActive){
   cannonTrigger=leopardMainTrigger(game,tank,aim,range,dt);
  }else if(repairRouteActive)delete tank.aiLeopardWait;
 }else if(faction==='ru'&&!repairRouteActive){
  aim=t90Aim(game,tank,candidates,origin,aim,marked,coaxOrigin,coaxRange,roofOrigin,roofRange);
 }
 const imminent=candidates[0];
 if(game.front&&!repairRouteActive&&(imminent?.bannerTruck||imminent?.supportRole==='runner')&&distance(tank,imminent)<1260&&!game.lineBlocked(origin,imminent)&&(faction!=='eu'||leopardAimWithinArc(game,tank,tank,imminent))){aim=imminent;cannonTrigger=true;}
 if(tank.order?.kind==='focus'&&!repairRouteActive){
  const focus=candidates.find(a=>a.id===tank.order.point?.targetId&&!game.lineBlocked(origin,a)
   &&(faction!=='eu'||leopardAimWithinArc(game,tank,tank,a)));
  if(focus){aim=focus;cannonTrigger=true;}
 }
 // A data-link contact can slew a mount early. It never extends ammunition
 // range, and must not waste reloads or steal a nearer target's firing slot.
 const linked=aim&&swarmMarked(game,tank.team,aim);
 if(linked&&distance(origin,aim)>range)cannonTrigger=false;
 const coaxTrigger=!!aim&&(!linked||distance(coaxOrigin,aim)<=coaxRange)&&game.aiCanAcquire(tank,aim,coaxRange);
 let remote=selectTankRoofTarget(game,tank,enemies,{faction,targetOrder,marked});
 const closeDefense=remote&&t90CloseDefenseActive(tank)&&t90CloseDefenseTarget(remote,tank);
 if(faction==='ru'&&!repairRouteActive&&aim&&armored(aim)&&!closeDefense
   &&game.aiCanAcquire(tank,aim,roofRange,distance(roofOrigin,aim))
   &&vehicleAimWithinArc(roofOrigin,aim)&&!game.lineBlocked(roofOrigin,aim)){
  remote=aim;
 }
 return {aim,cannonTrigger,coaxTrigger,remote};
}
