// Sprite pivots and rig dimensions in source pixels. Airframes look left in the artwork.
// All consumers use world x / z / height so zoom never shifts a release or a tracer.
// Flight levels are real world height, shared by render poses, ordnance and shadow projection.
export const HEAVY_AIRLIFT_HEIGHT=1.30;
export const bomberAltitude=index=>(463-index*39)*HEAVY_AIRLIFT_HEIGHT;
export const transportAltitude=index=>(340+index*42)*HEAVY_AIRLIFT_HEIGHT;

export const AIR_MOUNTS=Object.freeze({
 b2:{cx:886,cy:446,scale:.72},
 c130j:{cx:964,cy:478,scale:.4},
 drone:{cx:887,cy:424,scale:.09}
});
function planeSocket(p,model,sx,sy){
 const {cx,cy,scale}=AIR_MOUNTS[model];
 return {x:p.x+p.direction*(cx-sx)*scale,z:p.z,h:p.h+(cy-sy)*scale};
}
export function bomberHatch(p,side=0){
 const point=planeSocket(p,'b2',833,515);point.z+=side*35;return point;
}
export const cargoRamp=p=>planeSocket(p,'c130j',1396,542);
export function cargoPose(u,n){
 const f=Math.max(0,Math.min(1,(u.age-n.dropAt)/(u.warning-.26-n.dropAt)));
 return {x:n.x+(n.fromX-n.x)*(1-f)**2,z:n.z,h:n.fromH*(1-f),f};
}
export function droneGunBase(d){
 return {x:d.x,z:d.z,h:d.h+(AIR_MOUNTS.drone.cy-619)*AIR_MOUNTS.drone.scale};
}
export function droneGunAxis(d){
 const pitch=d.pitch??0,heading=d.heading??(d.facing<0?Math.PI:0),reach=Math.cos(pitch);
 return {dx:Math.cos(heading)*reach,dz:Math.sin(heading)*reach,dh:Math.sin(pitch)};
}
export function droneMuzzle(d){
 const p=droneGunBase(d),{dx,dz,dh}=droneGunAxis(d),len=(887-400)*AIR_MOUNTS.drone.scale;
 return {x:p.x+dx*len,z:p.z+dz*len,h:p.h+dh*len};
}
