import {REFERENCE_TANK_SPRITES} from './reference-tank-sprites.js';
import {REFERENCE_IFV_SPRITES} from './reference-ifv-sprites.js';

import {BANNER_VEHICLES,HYENA_SIZE_FACTOR} from './banner-vehicles.js';
export const REFERENCE_GROUND_SPRITES={...REFERENCE_TANK_SPRITES,...REFERENCE_IFV_SPRITES,...BANNER_VEHICLES};

const tankModels={bb:'T-62',us:'Abrams',ru:'T-90M',eu:'Leopard 2'};
const ifvModels={bb:'Hyena',us:'Bradley',ru:'BMPT',eu:'CV90'};

export function referenceGroundModel(faction,tank){
 return (tank?tankModels:ifvModels)[faction];
}

export function registerReferenceWeapons(vehicle,actors,tank){
 const model=referenceGroundModel(vehicle.supportFaction,tank);
 if(!model)return;
 vehicle.referenceGroundModel=model;
 // Registration also runs when restoring a battle. Never rescale a saved radius twice.
 if(model==='Hyena')vehicle.radius=75*HYENA_SIZE_FACTOR;
 for(const actor of actors.filter(Boolean)){
  Object.defineProperty(actor,'referenceVehicle',{value:vehicle});
 }
}

export function referenceGunSlot(weapon,vehicle){
 if(vehicle?.referenceGroundModel==='Hyena')return 'cannon';
 if(weapon==='AbramsCoax')return 'coax';
 if(weapon==='AbramsRemote'||weapon==='BradleyHMG')return 'roof';
 return 'cannon';
}

export function referenceTurretOffset(sprite,hullFacing,turretFacing){
 return (sprite.origin[0]-sprite.turretRing[0])*sprite.scale*(hullFacing-turretFacing);
}

function weaponPoint(vehicle,sprite,turretFacing,[x,y]){
 const hullFacing=vehicle.direction||(vehicle.team?-1:1);
 return {x:vehicle.x+referenceTurretOffset(sprite,hullFacing,turretFacing)+(sprite.origin[0]-x)*sprite.scale*turretFacing,
  z:vehicle.z,h:(sprite.origin[1]-y)*sprite.scale};
}

export function referenceRoofPivot(vehicle,model,turretFacing){
 const sprite=REFERENCE_GROUND_SPRITES[model];
 return sprite?.roof&&weaponPoint(vehicle,sprite,turretFacing,sprite.roof.pivot);
}

export function referenceGroundRoot(vehicle,model,slot,facing){
 const sprite=REFERENCE_GROUND_SPRITES[model];
 if(slot==='roof')return referenceRoofPivot(vehicle,model,vehicle.cannon?.facing??vehicle.facing??vehicle.direction??1);
 return weaponPoint(vehicle,sprite,facing,sprite.pivot);
}

function cannonRecoil(vehicle,model,time){
 if(model==='Hyena')return 0;
 const duration=model==='BMPT'?.16:vehicle.kind==='tank'?.28:.20;
 const distance=model==='BMPT'?9:vehicle.kind==='tank'?13:7;
 const kick=.035;
 const age=time-(vehicle.lastCannonShotAt??-Infinity);
 if(age<0||age>=duration)return 0;
 const before=vehicle.cannonRecoilAtShot??0;
 return age<kick?before+(distance-before)*age/kick:distance*(duration-age)/(duration-kick);
}

export function referenceGroundBore(vehicle,model,slot,axis,time,depthScale){
 const sprite=REFERENCE_GROUND_SPRITES[model];
 const {facing,dx,dz}=axis;
 const roof=slot==='roof',mount=roof?sprite.roof:sprite;
 const root=referenceGroundRoot(vehicle,model,slot,facing);
 const sourceReach=Math.abs(mount.pivot[0]-mount.tip[0]);
 const flatReach=sourceReach*sprite.scale;
 const slide=roof?0:cannonRecoil(vehicle,model,time);
 const axisScale=Math.hypot(dx,dz*depthScale);
 const point=reach=>({x:root.x+dx*reach/axisScale,z:root.z+dz*reach/axisScale,h:root.h});
 const cannonLength=(flatReach-slide)/axisScale;
 // Coax is mounted on the same bore line inside the mantlet, ahead of its root.
 const coaxLength=(flatReach*.28-slide*.20)/axisScale;
 const cannon=point(flatReach-slide);
 return {root,cannon,coax:point(flatReach*.28-slide*.20),coaxRoot:point(flatReach*.06),
  cannonLength,coaxLength,sourceReach,slide};
}
