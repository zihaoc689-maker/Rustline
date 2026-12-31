import {bonuses} from './veterancy.js';
import {levRoot,levReach} from './leviathan-layout.js';
import {referenceGroundRoot,referenceGunSlot} from './reference-vehicle-layout.js';

// Angles are measured in the game's canonical 2.5D plane (x, z * .68).
// Perspective is presentation only: the physical limits never depend on camera.
const RAD=Math.PI/180;
export const VEHICLE_AIM_RULES=Object.freeze({
 DEPTH_SCALE:.68,
 tank:Object.freeze({UP:20,DOWN:10}),
 bradley:Object.freeze({UP:45,DOWN:25}),
 zbl:Object.freeze({UP:30,DOWN:15}),
 bmpt:Object.freeze({UP:30,DOWN:15}),
});
export const groundPerspective=(z,depth)=>.83+.24*Math.max(0,Math.min(1,z/depth));
export const VEHICLE_TRAVERSE_SPEEDS=Object.freeze({
 AbramsCannon:75,AbramsCoax:75,BradleyCannon:110,ZBLCanister:110,BMPTAutocannon:110,AbramsRemote:180,BradleyHMG:180,
});
const BASE_TANK_SIZE_FACTOR=1.102;
export const TANK_SIZE_FACTOR=BASE_TANK_SIZE_FACTOR*1.05;
export const tankSizeFactor=faction=>faction==='wp'?BASE_TANK_SIZE_FACTOR:TANK_SIZE_FACTOR;
export const ZBL_SIZE_FACTOR=.9;
const TANK_ART_SCALE=2.4*TANK_SIZE_FACTOR;
export const TANK_BORE_DESIGN=Object.freeze({
 us:Object.freeze({mantlet:31,coaxReach:16}),
 eu:Object.freeze({mantlet:39,coaxReach:12}),
 ru:Object.freeze({mantlet:28,coaxReach:16}),
 wp:Object.freeze({mantlet:32,coaxReach:15}),
});
export const tankBoreSlot=weapon=>weapon==='AbramsCannon'?'cannon':weapon==='AbramsCoax'?'coax':null;

// Registration in source pixels for the shared moving art and physical bore.
export const PACIFIC_CANNON_SPRITES=Object.freeze({
 ZTZ100:Object.freeze({pivot:[742,420],tip:[49,420],origin:[1035,671],bounds:[225,105,1700,803],scale:.29}),
 ZBL:Object.freeze({pivot:[873,359],tip:[56,359],origin:[975,700],turretRing:[1168,454],bounds:[246,74,1685,875],scale:.261*ZBL_SIZE_FACTOR}),
});
const pacificBoreLayout=({pivot,tip,origin,scale})=>({
 pivot:(origin[0]-pivot[0])*scale,height:(origin[1]-pivot[1])*scale,length:(pivot[0]-tip[0])*scale,
});
const ZTZ100_BORE=pacificBoreLayout(PACIFIC_CANNON_SPRITES.ZTZ100);
const ZBL_BORE=pacificBoreLayout(PACIFIC_CANNON_SPRITES.ZBL);
const boreRoot=(vehicle,facing,layout)=>({x:vehicle.x+facing*layout.pivot,z:vehicle.z,h:layout.height});
const boreDistance=(length,axis)=>length/Math.hypot(axis.dx,axis.dz*VEHICLE_AIM_RULES.DEPTH_SCALE);
const borePoint=(root,axis,distance)=>({x:root.x+axis.dx*distance,z:root.z+axis.dz*distance,h:root.h});

function zblTurretRing(vehicle){
 const {origin,turretRing,scale}=PACIFIC_CANNON_SPRITES.ZBL;
 const hullFacing=vehicle.hullFacing||vehicle.direction||1;
 return {x:vehicle.x+hullFacing*(origin[0]-turretRing[0])*scale,z:vehicle.z};
}

function zblBoreRoot(ring,facing){
 const {pivot,turretRing,scale}=PACIFIC_CANNON_SPRITES.ZBL;
 return {...ring,x:ring.x+facing*(turretRing[0]-pivot[0])*scale,h:ZBL_BORE.height};
}

const ZTZ100_ROOF_PIVOT=Object.freeze([1073,209]);
const ZTZ100_ROOF_BARREL_LENGTH=142*PACIFIC_CANNON_SPRITES.ZTZ100.scale;
export function ztz100RoofRoot(tank,turretFacing){
 const {origin,scale}=PACIFIC_CANNON_SPRITES.ZTZ100;
 return {x:tank.x+(origin[0]-ZTZ100_ROOF_PIVOT[0])*scale*turretFacing,z:tank.z,
  h:(origin[1]-ZTZ100_ROOF_PIVOT[1])*scale};
}

/** The roof station turns on its own pivot, which is already synced on the firing actor. */
export function ztz100RoofBore(actor,axis){
 const root={x:actor.x,z:actor.z,h:actor.muzzleHeight},cannonLength=boreDistance(ZTZ100_ROOF_BARREL_LENGTH,axis);
 return {root,cannon:borePoint(root,axis,cannonLength),cannonLength};
}

export function tankBoreRoot(tank,team,facing){
 if(team==='lev')return levRoot(tank,facing);
 if(team==='wp')return boreRoot(tank,facing,ZTZ100_BORE);
 const {mantlet}=TANK_BORE_DESIGN[team]??TANK_BORE_DESIGN.us;
 return {x:tank.x+facing*mantlet*TANK_ART_SCALE,z:tank.z,h:66*TANK_SIZE_FACTOR};
}

export function tankBoreGeometry(tank,team,axis){
 const {mantlet,coaxReach}=TANK_BORE_DESIGN[team]??TANK_BORE_DESIGN.us;
 const artScale=2.4*tankSizeFactor(team);
 const root=tankBoreRoot(tank,team,axis.facing),coaxStart=5*artScale;
 const cannonLength=team==='lev'?boreDistance(levReach(tank),axis):team==='wp'?boreDistance(ZTZ100_BORE.length,axis):260*TANK_SIZE_FACTOR-mantlet*TANK_ART_SCALE;
 const coaxLength=coaxReach*artScale;
 const at=distance=>borePoint(root,axis,distance);
 return {root,coaxRoot:at(coaxStart),cannon:at(cannonLength),coax:at(coaxLength),cannonLength,coaxLength};
}

export function zblCanisterBore(vehicle,axis){
 const root=zblBoreRoot(zblTurretRing(vehicle),axis.facing),cannonLength=boreDistance(ZBL_BORE.length,axis);
 return {root,cannon:borePoint(root,axis,cannonLength),cannonLength};
}

/** Same straight projected bore for the model, the aim guide and the shot.
 * Keep the real world projection's x, so advancing and contact location stay
 * synchronized under the game's depth-dependent horizontal magnification. */
export function tankBoreScreen(r,{root,cannon},axis){
 const origin=r.project(root.x,root.z,root.h);
 const reference=r.project(cannon.x,cannon.z,cannon.h);
 const sx=reference.x-origin.x,sy=reference.y-origin.y;
 const axisAngle=Math.atan2(sy,sx),canonicalAngle=Math.atan2(axis.dz*VEHICLE_AIM_RULES.DEPTH_SCALE,axis.dx);
 const at=(p,screenOrigin=origin,heading=axis)=>{
  const {x,y,scale}=r.project(p.x,p.z,p.h);
  const rotation=heading===axis?0:Math.atan2(heading.dz*VEHICLE_AIM_RULES.DEPTH_SCALE,heading.dx)-canonicalAngle;
  const headingAngle=axisAngle+rotation;
  if(Math.abs(Math.cos(headingAngle))<1e-7)return {x,y,scale};
  return {x,y:screenOrigin.y+(x-screenOrigin.x)*Math.tan(headingAngle),scale};
 };
 return {origin,angle:axisAngle,at};
}

function tankBoreActor(actor,kind){
 return kind==='tank'&&actor.tankBoreFaction!=null;
}
function vehicleAimOrigin(actor,target,kind){
 const x=actor.x??0,z=actor.z??0,tx=Number.isFinite(target?.x)?target.x:x;
 const previous=actor.facing||actor.direction||1;
 if(actor.referenceVehicle){
  const vehicle=actor.referenceVehicle,slot=referenceGunSlot(actor.weapon,vehicle);
  const root=referenceGroundRoot(vehicle,vehicle.referenceGroundModel,slot,Math.sign(tx-vehicle.x)||previous);
  const axisOrigin=slot==='roof'?root.x:vehicle.x;
  return {...root,facing:Math.sign(tx-axisOrigin)||previous};
 }
 if(actor.weapon==='ZBLCanister'){
  const ring=zblTurretRing({...actor,x,z}),facing=Math.sign(tx-ring.x)||previous;
  return {...zblBoreRoot(ring,facing),facing};
 }
 const facing=Math.sign(tx-x)||previous;
 if(!tankBoreActor(actor,kind))return {x,z,facing};
 const root=tankBoreRoot(actor,actor.tankBoreFaction,facing);
 return {...root,facing};
}
export const BMPT_AUTOCANNON_MOUNTS=Object.freeze([
 Object.freeze({zOffset:-8,muzzleHeight:72,muzzleForward:146}),
 Object.freeze({zOffset:8,muzzleHeight:86,muzzleForward:146}),
]);
export function vehicleAimKind(weapon){
 if(weapon==='BMPTAutocannon')return 'bmpt';
 if(weapon==='ZBLCanister')return 'zbl';
 return weapon==='BradleyCannon'?'bradley':['AbramsCannon','AbramsCoax'].includes(weapon)?'tank':null;
}

/** Preserve target distance while stopping the gun at its mechanical limit. */
export function constrainedVehicleAim(actor,target,kind=vehicleAimKind(actor.weapon)){
 const {x,z,facing}=vehicleAimOrigin(actor,target,kind),tx=Number.isFinite(target?.x)?target.x:x,tz=Number.isFinite(target?.z)?target.z:z;
 const originalX=tx-x,rawX=originalX*facing<0?0:originalX,rawZ=tz-z,distance=Math.hypot(rawX,rawZ),a=VEHICLE_AIM_RULES;
 const requestedAngle=distance?Math.atan2(rawZ*a.DEPTH_SCALE,Math.abs(rawX)):0,rules=a[kind];
 const angle=rules?Math.max(-rules.UP*RAD,Math.min(rules.DOWN*RAD,requestedAngle)):requestedAngle,limited=Math.abs(angle-requestedAngle)>1e-10;
 let dx=distance?rawX/distance:facing,dz=distance?rawZ/distance:0;
 if(limited){const vx=Math.cos(angle)*facing,vz=Math.sin(angle)/a.DEPTH_SCALE,length=Math.hypot(vx,vz);dx=vx/length;dz=vz/length;}
 return {...target,x:limited||originalX!==rawX?x+dx*distance:tx,z:limited?z+dz*distance:tz,dx,dz,facing,angle,requestedAngle,limited,distance,elevationDegrees:-angle/RAD};
}

export function initializeVehicleAim(actor,vehicle){
 actor.aimHeading=actor.facing<0?Math.PI:0;
 if(vehicle)Object.defineProperty(actor,'weaponVehicle',{value:vehicle});
 return actor;
}

function headingElevation(heading){
 return Math.atan2(Math.sin(heading),Math.abs(Math.cos(heading)));
}

function barrelAxis(angle,facing){
 const x=Math.cos(angle)*facing,z=Math.sin(angle)/VEHICLE_AIM_RULES.DEPTH_SCALE,length=Math.hypot(x,z);
 return {dx:x/length,dz:z/length,facing,angle,elevationDegrees:-angle/RAD};
}

/** Use the current side and elevation for drawing. */
export function currentVehicleAim(actor,target,kind=vehicleAimKind(actor.weapon)){
 if(!Number.isFinite(actor.aimHeading))return constrainedVehicleAim(actor,target,kind);
 const facing=actor.facing??(Math.cos(actor.aimHeading)<0?-1:1);
 return {...barrelAxis(headingElevation(actor.aimHeading),facing),limited:!!actor.aimLimited,slewing:actor.aimAligned===false,fireable:actor.aimFireable!==false};
}

/** Mirror onto the target side immediately and slew only the local elevation. */
export function slewVehicleAim(actor,target,dt,sharedAxis){
 const kind=vehicleAimKind(actor.weapon),desired=sharedAxis??constrainedVehicleAim(actor,target,kind);
 const start=headingElevation(actor.aimHeading??0),delta=desired.angle-start;
 const maxTurn=VEHICLE_TRAVERSE_SPEEDS[actor.weapon]*(actor.weaponVehicle?.faults?.turret?.55:1)*(actor.traverseSpeedMultiplier??1)*bonuses(actor.weaponVehicle).traverse*RAD*Math.max(0,dt);
 const aligned=sharedAxis?.aligned??(Math.abs(delta)<=maxTurn+1e-10);
 const angle=sharedAxis||aligned?desired.angle:start+Math.max(-maxTurn,Math.min(maxTurn,delta));
 const axis=barrelAxis(angle,desired.facing),heading=sharedAxis?.heading??Math.atan2(axis.dz*VEHICLE_AIM_RULES.DEPTH_SCALE,axis.dx),rules=VEHICLE_AIM_RULES[kind];
 const fireable=!rules||axis.angle>=-rules.UP*RAD-1e-8&&axis.angle<=rules.DOWN*RAD+1e-8;
 const origin=vehicleAimOrigin(actor,target,kind);
 const x=aligned&&!sharedAxis?desired.x:origin.x+axis.dx*desired.distance,z=aligned&&!sharedAxis?desired.z:origin.z+axis.dz*desired.distance;
 Object.assign(actor,{aimX:x,aimZ:z,facing:axis.facing,aimAngle:axis.angle,aimHeading:heading,aimLimited:desired.limited,aimAligned:aligned,aimFireable:fireable});
 return {...target,...axis,x,z,heading,distance:desired.distance,limited:desired.limited,aligned,fireable};
}

/** AI selects a reachable enemy instead of repeatedly firing at the limit. */
export function vehicleAimWithinArc(actor,target,kind=vehicleAimKind(actor.weapon)){
 // AI checks entire rosters here. Preserve the pivot, side and tolerance of
 // constrainedVehicleAim without copying the candidate's full entity record.
 const {x,z,facing}=vehicleAimOrigin(actor,target,kind);
 const tx=Number.isFinite(target?.x)?target.x:x,tz=Number.isFinite(target?.z)?target.z:z;
 const dx=(tx-x)*facing<0?0:tx-x,dz=tz-z;
 if(Math.abs(dx)<=1e-8&&Math.abs(dz)<=1e-8&&Math.hypot(dx,dz)<=1e-8)return false;
 const rules=VEHICLE_AIM_RULES[kind];
 if(!rules)return true;
 const requested=Math.atan2(dz*VEHICLE_AIM_RULES.DEPTH_SCALE,Math.abs(dx));
 return Math.abs(Math.max(-rules.UP*RAD,Math.min(rules.DOWN*RAD,requested))-requested)<=1e-10;
}

/** Weapon spread cannot push a main/coaxial round past the physical stop. */
export function constrainedVehicleFiringAngle(actor,angle){
 const kind=vehicleAimKind(actor.weapon);if(!kind)return angle;
 const a=constrainedVehicleAim({x:actor.x,z:actor.z,facing:actor.facing},{x:actor.x+Math.cos(angle),z:actor.z+Math.sin(angle)},kind);
 return Math.atan2(a.dz,a.dx);
}
