import {REFERENCE_GROUND_SPRITES,referenceTurretOffset} from './reference-vehicle-layout.js';
import {PACIFIC_CANNON_SPRITES} from './vehicle-aim.js';
import {GROUND_ARMOR_CONTOURS} from './ground-vehicle-contours.js';
import {LEV_LAYOUT as L,levHeight} from './leviathan-layout.js';

// The contour generator applies this Euclidean inset to the sprite's visible
// armor. The same amount trims the existing footprint in its hidden depth axis.
export const GROUND_HIT_INSET=4;
const SPRITES={...REFERENCE_GROUND_SPRITES,...PACIFIC_CANNON_SPRITES};

// Inset armour outlines in the supplied broadside artwork. The two flanking
// turrets remain on the deck when the independently registered upper tier turns.
const leviathanSide=outline=>{
 const inset=outline.map(([x,y])=>({x:(L.originX-x)*L.scale,h:levHeight(y)}));
 const xs=inset.map(p=>p.x),hs=inset.map(p=>p.h);
 return {contour:inset,penetratorContour:inset,minX:Math.min(...xs),maxX:Math.max(...xs),minH:Math.min(...hs),maxH:Math.max(...hs)};
};
const LEVIATHAN_PROFILE={
 sprite:{origin:[0,0],scale:1,turretRing:[(L.ring-L.originX)*L.scale,0]},hull:[-509,-126,509,0],halfDepth:98,
 bodySide:leviathanSide([[133,527],[159,500],[219,476],[265,473],[281,420],[300,398],[326,398],[340,424],
  [340,466],[440,445],[569,444],[574,412],[583,365],[644,360],[651,332],[691,332],[699,349],[743,363],
  [762,379],[756,441],[787,441],[796,418],[886,417],[933,346],[1370,346],[1413,428],[1540,429],
  [1552,370],[1577,357],[1641,348],[1649,317],[1702,317],[1706,351],[1738,358],[1745,427],
  [1850,431],[1882,457],[1905,456],[1909,407],[1932,407],[1939,454],[1960,454],[1965,407],[1987,407],
  [1993,457],[2026,473],[2031,435],[2040,416],[2061,416],[2074,445],[2077,479],[2103,503],[2103,527],
  [2054,567],[183,569],[133,536]]),
 turretSide:leviathanSide([[871,216],[957,198],[1018,192],[1025,136],[1041,126],[1050,106],[1072,106],
  [1094,137],[1090,191],[1119,191],[1123,162],[1149,162],[1154,191],[1194,189],[1177,161],[1177,141],
  [1194,128],[1216,129],[1232,148],[1227,177],[1258,173],[1272,159],[1286,107],[1255,100],[1267,48],
  [1325,42],[1310,99],[1305,106],[1323,163],[1363,165],[1374,151],[1441,151],[1464,193],
  [1558,201],[1590,168],[1626,218],[1622,302],[1604,308],[1494,308],[1440,349],[1395,356],
  [968,356],[902,344],[862,317]]),
};

function localSide({inset,penetrator},sprite){
 const [ox,oy]=sprite.origin,scale=sprite.scale;
 const fromSource=points=>points.map(([x,y])=>({x:(ox-x)*scale,h:(oy-y)*scale}));
 const contour=fromSource(inset),xs=contour.map(p=>p.x),heights=contour.map(p=>p.h);
 return {contour,penetratorContour:fromSource(penetrator),minX:Math.min(...xs),maxX:Math.max(...xs),
  minH:Math.min(...heights),maxH:Math.max(...heights)};
}

const PROFILES=Object.fromEntries(Object.entries(GROUND_ARMOR_CONTOURS).map(([model,armor])=>{
 const sprite=SPRITES[model];
 const [left,,right,bottom]=sprite.bounds;
 const deck=sprite.turretRing?.[1]??499;
 return [model,{sprite,hull:[left,deck,right,bottom],bodySide:localSide(armor.hull,sprite),turretSide:localSide(armor.turret,sprite),
  halfDepth:(right-left)*sprite.scale*(model==='ZBL'?.19:.175)}];
}));

function profileFor(vehicle){
 if(vehicle.ultimateKind==='leviathan')return LEVIATHAN_PROFILE;
 const model=vehicle.referenceGroundModel??(vehicle.supportFaction==='wp'
  ?vehicle.kind==='tank'?'ZTZ100':vehicle.vehicleKind==='bradley'?'ZBL':null
  :null);
 return PROFILES[model];
}
const facingFor=vehicle=>vehicle.direction||(vehicle.team===1?-1:1);
function sourceBox(vehicle,sprite,bounds,facing,halfDepth,shift=0){
 const [left,top,right,bottom]=bounds,[ox,oy]=sprite.origin;
 const a=(ox-left)*sprite.scale*facing,b=(ox-right)*sprite.scale*facing,h=vehicle.h??0;
 return {minX:vehicle.x+shift+Math.min(a,b),maxX:vehicle.x+shift+Math.max(a,b),
  minZ:vehicle.z-halfDepth,maxZ:vehicle.z+halfDepth,
  minH:h+(oy-bottom)*sprite.scale,maxH:h+(oy-top)*sprite.scale};
}

export function groundVehicleHull(vehicle){
 const profile=profileFor(vehicle);
 if(profile){
  const {sprite,hull,halfDepth}=profile;
  const box=sourceBox(vehicle,sprite,hull,facingFor(vehicle),halfDepth);
  return {...box,height:box.maxH-box.minH};
 }
 if(!Array.isArray(vehicle.cargo)&&!vehicle.groundTransport)return null;
 const halfWidth=Math.max((vehicle.w??205)/2,55*2.4),halfDepth=(vehicle.d??88)/2,h=vehicle.h??0;
 return {minX:vehicle.x-halfWidth,maxX:vehicle.x+halfWidth,minZ:vehicle.z-halfDepth,maxZ:vehicle.z+halfDepth,
  minH:h,maxH:h+90,height:90};
}

function armoredVolume(side,vehicle,facing,shift,halfDepth,fieldDepth){
 const x=vehicle.x+shift,h=vehicle.h??0,z=vehicle.z,depth=halfDepth-GROUND_HIT_INSET;
 const translate=polygon=>polygon.map(p=>({x:x+p.x*facing,h:h+p.h}));
 const left=x+side.minX*facing,right=x+side.maxX*facing;
 const volume={minX:Math.min(left,right),maxX:Math.max(left,right),minZ:z-depth,maxZ:z+depth,
  minH:h+side.minH,maxH:h+side.maxH,contour:translate(side.contour),penetratorContour:translate(side.penetratorContour)};
 if(fieldDepth>0)volume.projectedSide={anchorZ:z,fieldDepth};
 return volume;
}

export function groundVehicleHitVolumes(vehicle,fieldDepth){
 const profile=profileFor(vehicle);
 if(!profile)return [];
 const {sprite,bodySide,turretSide,halfDepth}=profile;
 const hullFacing=facingFor(vehicle),turretFacing=vehicle.cannon?.facing??vehicle.facing??hullFacing;
 const shift=sprite.turretRing?referenceTurretOffset(sprite,hullFacing,turretFacing):0;
 return [armoredVolume(bodySide,vehicle,hullFacing,0,halfDepth,fieldDepth),
  armoredVolume(turretSide,vehicle,turretFacing,shift,halfDepth*.78,fieldDepth)];
}

export function groundVehicleClearance(vehicle){
 const profile=profileFor(vehicle);
 if(profile){
  const {sprite,hull,halfDepth}=profile,facing=facingFor(vehicle);
  const a=(sprite.origin[0]-hull[0])*sprite.scale*facing,b=(sprite.origin[0]-hull[2])*sprite.scale*facing;
  const left=-Math.min(a,b),right=Math.max(a,b);
  return {left,right,x:Math.max(left,right),z:halfDepth};
 }
 if(!Array.isArray(vehicle.cargo)&&!vehicle.groundTransport)return null;
 const x=Math.max((vehicle.w??205)/2,55*2.4),z=(vehicle.d??88)/2;
 return {left:x,right:x,x,z};
}
