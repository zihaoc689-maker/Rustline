// Registration of the unmodified left-facing leviathan.png. Pixel coordinates
// describe the ring centre, physical trunnions and ends of the bore, independent
// of camera zoom. All moving attachments restore from ordinary snapshot fields.
export const LEV_LAYOUT=Object.freeze({
 width:2163,height:727,originX:1118,originY:682,scale:.512,ring:1158,
 primary:[{pivot:877,y:234,tip:175},{pivot:884,y:296,tip:175}],
 // One physical socket per firing actor. The roof mount is also the
 // platform's anti-aircraft gun: no second logical barrel behind it.
 aux:[
  {socket:665,pivot:579,y:380,tip:402},
  {socket:1648,pivot:1742,y:371,tip:1911},
  {socket:300,pivot:274,y:430,tip:189},
  {socket:1053,pivot:1024,y:138,tip:928,roof:true},
  {socket:2053,pivot:2082,y:438,tip:2155},
 ],
 launcher:[1589,162],lamp:[189,542],
});
const L=LEV_LAYOUT;
export const LEV_ROOF=3;
// Seconds since the fatal impact, source pixel, flash radius and attachment.
// Shared by simulation bursts and all the cosmetic layers, even after a seek.
export const LEV_FAILURES=Object.freeze([
 [0,1820,528,148],       // engine grille
 [.38,1510,616,119],      // rear running gear
 [.94,1589,219,192,true], // missile pack
 [1.41,665,380,159],      // forward turret
 [2.04,399,540,210],      // armour skirt
 [2.81,1648,371,182],     // aft turret
 [3.38,1294,131,135,true],// antenna
 [4.19,1090,417,262],     // crew deck
 [5.44,1158,258,540,true] // magazine
]);
export const LEV_EJECT=LEV_FAILURES.at(-1)[0];
export const levHeight=y=>(L.originY-y)*L.scale;
export const levHullX=(v,px)=>v.x+(L.originX-px)*L.scale*(v.direction||(v.team?-1:1));
// Damage decals, vent fires and newly emitted world-space smoke all start
// at these sockets. Already emitted smoke is never attached to a moving hull.
export const LEV_VENTS=Object.freeze([[1814,493],[1438,535],[405,515]]);
export function levSmokePort(v,severe,seed){
 const slot=severe&&seed%2===0?(v.hp<v.maxHp*.10&&seed%4===0?2:1):0;
 const [px,py]=LEV_VENTS[slot];
 return {x:levHullX(v,px),z:v.z+seed%7-3,h:levHeight(py)};
}
export const levTurretX=(v,px,facing=v.cannon?.facing||v.direction||1)=>levHullX(v,L.ring)+(L.ring-px)*L.scale*facing;
export function levBurst(v,i){
 const [at,px,py,radius,upper]=LEV_FAILURES[i];
 return {at,x:upper?levTurretX(v,px):levHullX(v,px),z:v.z,h:levHeight(py),radius};
}
export function levRoot(v,facing,tube=v.cannon?.levTube??v.levTube??0){
 const a=L.primary[tube];
 return {x:levTurretX(v.weaponVehicle??v,a.pivot,facing),z:v.z,h:levHeight(a.y)};
}
export const levReach=v=>{
 const a=L.primary[v.cannon?.levTube??v.levTube??0];
 return (a.pivot-a.tip)*L.scale;
};
export function auxRoot(v,i,facing=v.levGuns?.[i]?.facing||v.direction){
 const a=L.aux[i],center=a.roof?levTurretX(v,a.socket):levHullX(v,a.socket);
 return {x:center+Math.abs(a.socket-a.pivot)*L.scale*facing,z:v.z,h:levHeight(a.y),
  center,length:Math.abs(a.pivot-a.tip)*L.scale};
}

// Preserve the actual contact height while finding the point on the barrel
// axis occupied by the muzzle. A level ray at roof height will miss the body
// of every nearby soldier. Save the whole pose at discharge so later hull
// movement, yaw and camera pans cannot drag a tracer onto another mount.
export function alignLeviathanGun(gun,axis,depth,airHeight){
 const root={x:gun.x,z:gun.z,h:gun.muzzleHeight};
 const target={x:axis.x,z:axis.z,h:airHeight??axis.armorAimHeight??65};
 const dx=target.x-root.x,dz=target.z-root.z,d=Math.hypot(dx,dz);
 const perspective=z=>.83+.24*Math.min(1,Math.max(0,z/depth));
 const k=perspective(root.z),s=perspective(target.z);
 const reach=Math.abs(L.aux[gun.levMount].tip-L.aux[gun.levMount].pivot)*L.scale;
 const screenLength=Math.hypot(dx*s,dz*.68+root.h*k-target.h*s);
 const fraction=Math.min(.996,reach*k/Math.max(.001,screenLength));
 const cannon={x:root.x+dx*fraction,z:root.z+dz*fraction,h:root.h+(target.h-root.h)*fraction};
 return gun.levSight={root,cannon,cannonLength:d*fraction,levTarget:target,levFraction:fraction};
}

// Interpolate on the projected chord, not across three separately projected
// 3D points. A varying perspective makes the latter curve with depth.
export function levScreenBore(r,pose,anchor=pose.root){
 const {root,levTarget:aim,levFraction:f}=pose;
 const pivot=r.project(anchor.x,anchor.z,anchor.h);
 const end=r.project(aim.x+anchor.x-root.x,aim.z+anchor.z-root.z,aim.h);
 const dx=end.x-pivot.x,dy=end.y-pivot.y;
 return {pivot,end,muzzle:{x:pivot.x+dx*f,y:pivot.y+dy*f,scale:pivot.scale},angle:Math.atan2(dy,dx)};
}

// Anti-drone shots use the same on-screen elevation, socket and reload as
// the ground gun. Return the physical tip only once the weapon is on target.
export function leviathanFlakMuzzle(g,v,target){
 const gun=v.levGuns?.[LEV_ROOF];
 if(!gun||gun.cooldown>1e-8||v.hp<=0||v.destroyed)return null;
 const side=Math.sign(target.x-levTurretX(v,L.aux[LEV_ROOF].socket))||gun.facing;
 const root=auxRoot(v,LEV_ROOF,side),rise=(target.z-v.z)*.68+root.h-(target.h??0);
 const request=Math.atan2(rise,Math.max(.001,(target.x-root.x)*side));
 const before=gun.aimAngle??0,diff=request-before,step=Math.PI/6;
 const pitch=before+Math.min(step,Math.max(-step,diff));
 const dx=side*Math.cos(pitch),dz=Math.sin(pitch)/.68;
 gun.x=root.x;gun.z=v.z;gun.facing=side;gun.aimAngle=pitch;
 gun.aimHeading=Math.atan2(dz*.68,dx);gun.aimAligned=Math.abs(diff)<=step;
 gun.aimFireable=gun.aimAligned;
 if(!gun.aimAligned){gun.flakHoldUntil=g.time+.18;delete gun.levSight;return null;}
 const sight=alignLeviathanGun(gun,target,g.depth,target.h??0);
 // Flak segments share the generic world-space beam renderer. Interpolate
 // homogeneous coordinates so its first point lies exactly on the drawn tip.
 const f=sight.levFraction,tip=sight.cannon;
 const a=.83+.24*root.z/g.depth,b=.83+.24*target.z/g.depth,k=(1-f)*a+f*b;
 tip.x=((1-f)*root.x*a+f*target.x*b)/k;
 tip.h=((1-f)*root.h*a+f*(target.h??0)*b)/k;
 gun.cooldown=gun.shotInterval=gun.baseInterval/(gun.fireRateMultiplier||1);
 gun.lastShotAt=g.time;gun.flakHoldUntil=g.time+gun.cooldown;
 g.effect('hmgMuzzle',tip,{life:.065,duration:.065,unitId:gun.id,sourceId:v.id,team:v.team,
  weapon:gun.weapon,dx,dz,tankBore:{...sight,muzzle:tip,axis:{dx,dz},referenceVehicle:'Leviathan'}});
 return tip;
}
