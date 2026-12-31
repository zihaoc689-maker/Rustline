import {distance,clamp} from './catalog.js';
import {WEAPONS} from './arsenal.js';
import {bonuses} from './veterancy.js';
import {BANNER} from './banner-rules.js';
import {VEHICLE_PASSIVE_RULES as rules} from './faction-support.js';
import {armoredFiringPoint,weaponRange} from './ballistics.js';
import {swarmMarked} from './ultimate-air.js';
import {infantryFiringPoint} from './infantry-silhouette.js';
import {slewVehicleAim,vehicleAimWithinArc} from './vehicle-aim.js';
import {alignLeviathanGun} from './leviathan-layout.js';

export const BRADLEY_INITIAL_DELAY=.1;
export function fitBradleyCannon(gun){
 gun.weapon='BradleyCannon';
 gun.spreadCapMultiplier=rules.bradleySpreadCapMultiplier;
 gun.damageMultiplier=rules.bradleyCannonDamageMultiplier;
}

// Credit only the time parked, including the tick when motion ends. There
// is no low-health rate bonus on this weapon, regardless of its carrier.
export function bradleyTiming(vehicle,dt,movingDt,suppresses=true){
 const parked=movingDt===0||vehicle.phase==='holding';
 const holdingRate=rules.bradleyHoldingRateMultiplier;
 const rate=suppresses&&parked?holdingRate:1;
 const stopped=suppresses?clamp(dt-movingDt,0,dt):0;
 const extra=bonuses(vehicle).rate;
 return {rate,cooldownDt:(dt*(1+extra)+stopped*(holdingRate-1))/(rate+extra)};
}
export function vehicleCombatRange(actor){
 return weaponRange(actor,WEAPONS[actor.weapon])+(actor.weapon==='ZBLCanister'?actor.muzzleForward:0);
}
export function inVehicleArc(game,vehicle,actor,u,range=vehicleCombatRange(actor)){
 const separation=distance(actor,u);
 return separation<range*(swarmMarked(game,vehicle.team,u)?1.25:1)&&(game.aiCanAcquire?.(vehicle,u,range,separation)??true)&&vehicleAimWithinArc(actor,u);
}

// Shared weapon clock, aiming and discharge path. A secondary mount never
// overwrites the carrier's own primary aim, recoil or human controls.
export function updateVehicleWeapon(game,vehicle,actor,target,dt,slot,rateMultiplier=1,cooldownDt=dt,{trigger=true,manual=false}={}){
 const previousRate=actor.fireRateMultiplier??1;
 const extra=bonuses(vehicle).rate;
 if(previousRate!==rateMultiplier)actor.cooldown*=(previousRate+extra)/(rateMultiplier+extra);
 const carryCooldown=rateMultiplier+extra>1||actor.weapon==='ZBLCanister';
 const residual=carryCooldown&&actor.cooldown>0?Math.max(0,cooldownDt-actor.cooldown):0;
 actor.fireRateMultiplier=rateMultiplier;
 actor.cooldown=Math.max(0,actor.cooldown-cooldownDt);actor.fireTime=Math.max(0,(actor.fireTime||0)-dt);
 if((slot==='mg'||carryCooldown)&&actor.cooldown<1e-9)actor.cooldown=0;
 if(!target)return;
 const point=manual?target:armoredFiringPoint(target)??infantryFiringPoint(game,actor,target)??target;
 const aim=slewVehicleAim(actor,point,dt);actor.targetId=target.id;
 if(slot==='cannon'){
  vehicle.cannonAimX=aim.x;vehicle.cannonAimZ=aim.z;vehicle.cannonTargetId=target.id;vehicle.aimX=aim.x;vehicle.aimZ=aim.z;vehicle.facing=actor.facing;
 }else if(slot==='secondary'){
  alignLeviathanGun(actor,aim,game.depth);
 }else{vehicle.mgAimX=aim.x;vehicle.mgAimZ=aim.z;vehicle.mgTargetId=target.id;}
 if(!trigger||!aim.fireable||(!manual&&(!aim.aligned||swarmMarked(game,vehicle.team,target)&&distance(actor,target)>=vehicleCombatRange(actor)))||!game.fire(actor,aim))return;
 if(residual>0)actor.cooldown=Math.max(0,actor.cooldown-residual);
 const muzzle=game.bullets.at(-1)||{x:actor.x,z:actor.z,h:actor.muzzleHeight};
 const large=slot!=='mg'&&vehicle.supportFaction!==BANNER.KEY;
 game.effect(large?'cannonMuzzle':'hmgMuzzle',muzzle,{life:large?.11:.065,unitId:actor.id,sourceId:vehicle.id,team:vehicle.team,weapon:actor.weapon,
  dx:muzzle.dx??actor.facing,dz:muzzle.dz??0,...(muzzle.tankBore?{tankBore:muzzle.tankBore}:{})});
 if(slot==='cannon'){
  if(muzzle.tankBore?.referenceVehicle)vehicle.cannonRecoilAtShot=muzzle.tankBore.recoil;
  vehicle.lastCannonShotAt=game.time;vehicle.cannonShots++;
 }else if(slot==='mg'){vehicle.lastMGShotAt=game.time;vehicle.mgShots++;}
 if(large)game.effect('cameraShake',actor,{life:.22,duration:.22,strength:4,startedAt:game.time,sourceId:vehicle.id});
}
