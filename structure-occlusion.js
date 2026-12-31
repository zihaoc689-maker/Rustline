import {groundPerspective,VEHICLE_AIM_RULES} from './vehicle-aim.js';

const {DEPTH_SCALE}=VEHICLE_AIM_RULES;
const EPSILON=1e-8;
export const bulletHeightAt=(b,distance)=>Number.isFinite(b.startH)&&Number.isFinite(b.targetH)&&b.aimDistance>0?
 b.startH+(b.targetH-b.startH)*Math.max(0,Math.min(1,distance/b.aimDistance)):b.h??48;

/** Line/axis-aligned-box intersection in ground space, returning first ray t. */
export function rayBox(x,z,dx,dz,c,padding=0){
 const minX=c.x-c.w/2-padding,maxX=c.x+c.w/2+padding;
 const minZ=c.z-c.d/2-padding,maxZ=c.z+c.d/2+padding;
 let lo=0,hi=Infinity;
 if(Math.abs(dx)<EPSILON){
  if(x<minX||x>maxX)return Infinity;
 }else{
  lo=Math.max(0,((dx>0?minX:maxX)-x)/dx);
  hi=((dx>0?maxX:minX)-x)/dx;
  if(lo>hi)return Infinity;
 }
 if(Math.abs(dz)<EPSILON){
  if(z<minZ||z>maxZ)return Infinity;
 }else{
  lo=Math.max(lo,((dz>0?minZ:maxZ)-z)/dz);
  hi=Math.min(hi,((dz>0?maxZ:minZ)-z)/dz);
 }
 return lo<=hi?lo:Infinity;
}

export function quadraticRoots(a,b,c){
 if(Math.abs(a)<EPSILON)return Math.abs(b)<EPSILON?[]:[-c/b];
 const delta=b*b-4*a*c;
 if(delta<0)return [];
 if(delta===0)return [-b/(2*a)];
 // This form avoids subtracting almost equal numbers near straight flight.
 const q=-.5*(b+(b<0?-1:1)*Math.sqrt(delta));
 return [q/a,c/q];
}

// Only the part of the ground footprint below the visible roof edge can
// intercept a shot. Use the same camera-independent vertical projection as
// infantry and armor. Projected height is quadratic when both z and h vary.
function roofCrossing(b,depth,roofY,lo,hi){
 const distance=b.distance??0,z=b.z+b.dz*lo,h=bulletHeightAt(b,distance+lo);
 const scale=groundPerspective(z,depth),offset=z*DEPTH_SCALE-h*scale-roofY;
 if(offset>=-EPSILON)return lo;
 if(hi<=lo)return Infinity;
 const dz=b.dz*(hi-lo),dh=bulletHeightAt(b,distance+hi)-h;
 const ds=groundPerspective(z+dz,depth)-scale;
 const linear=dz*DEPTH_SCALE-dh*scale-h*ds,quadratic=-dh*ds;
 let first=Infinity;
 for(const t of quadraticRoots(quadratic,linear,offset)){
  if(t>=0&&t<=1+EPSILON)first=Math.min(first,lo+(hi-lo)*Math.min(t,1));
 }
 return first;
}

function sweepRoof(b,depth,rear,height,lo,hi){
 if(lo>hi)return Infinity;
 const roofY=rear*DEPTH_SCALE-height*groundPerspective(rear,depth);
 // The round levels out at its aim point, possibly inside this footprint.
 const level=b.aimDistance-(b.distance??0);
 if(level>lo&&level<hi){
  const contact=roofCrossing(b,depth,roofY,lo,level);
  if(contact!==Infinity)return contact;
  lo=level;
 }
 return roofCrossing(b,depth,roofY,lo,hi);
}

/** First contact after the ground-space broad phase. Low field cover keeps
 * its own chance, occupancy and pass-through rules. Movement is unchanged. */
export function structureContact(b,c,depth,entry,limit){
 if(entry>limit||entry===Infinity)return Infinity;
 if(!c.terrainSolid||!(c.h>0)||!(depth>0))return entry;
 const rear=c.z-c.d/2;
 let exit=limit;
 if(Math.abs(b.dx)>=EPSILON)exit=Math.min(exit,(c.x+Math.sign(b.dx)*c.w/2-b.x)/b.dx);
 if(Math.abs(b.dz)>=EPSILON)exit=Math.min(exit,(c.z+Math.sign(b.dz)*c.d/2-b.z)/b.dz);
 if(c.kind==='coolingBank'){
  // The raised fan housings sit on a much lower platform (scene-architecture).
  // A diagonal shot grazing the rear deck never reaches the fan bank.
  const deck=sweepRoof(b,depth,rear,c.h*.52,entry,exit);
  const fans=c.z-57;
  if(b.dz>EPSILON)entry=Math.max(entry,(fans-b.z)/b.dz);
  else if(b.dz<-EPSILON)exit=Math.min(exit,(fans-b.z)/b.dz);
  else if(b.z<fans)return deck;
  return Math.min(deck,sweepRoof(b,depth,fans,c.h+4,entry,exit));
 }
 return sweepRoof(b,depth,rear,c.h,entry,exit);
}
