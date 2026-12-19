// Pixel coordinates are registrations on the supplied left-facing PNGs.
// Ground origins follow the collision body. The aircraft origin follows flight pose.
import {PACIFIC_CANNON_SPRITES} from './vehicle-aim.js';
import {fineGroundVehicleImage} from './reference-vehicle-art.js';

const {ZTZ100,ZBL}=PACIFIC_CANNON_SPRITES;
const profiles={
 ZTZ100:{...ZTZ100,file:'reference-vehicles/ztz100-detailed.png',cannon:ZTZ100.tip,coax:[605,420],remote:[973,112]},
 ZBL:{...ZBL,file:'reference-vehicles/zbl-detailed.png',cannon:ZBL.tip},
 WZ10:{file:'pacific-wz10.png',scale:.18,origin:[838,454],bounds:[74,147,1918,753],
  cannon:[82,666],rockets:[[723,566],[723,622]]},
};

export async function loadPacificVehicleSources(readImage,baseUrl){
 const sources=await Promise.all(Object.entries(profiles).map(async ([model,{file,scale}])=>{
  const image=await readImage(new URL(file,baseUrl));
  if(model!=='WZ10')fineGroundVehicleImage(image,scale);
  return [model,image];
 }));
 return Object.fromEntries(sources);
}

/** Paint the supplied sprite with uniform scale and a heading mirror. */
export function drawPacificVehicleSource(renderer,model,pose,facing,paint){
 const source=renderer.assets?.pacificVehicleSources?.[model];
 if(!source)return null;
 const {scale,origin,bounds,cannon,coax,remote,rockets}=profiles[model];
 const image=model==='WZ10'?source:fineGroundVehicleImage(source,scale);
 const zoom=pose.scale*scale,mirror=facing>0?-1:1;
 const x=renderer.snap(pose.x),y=renderer.snap(pose.y),c=renderer.ctx;
 const point=([px,py])=>({x:x+(px-origin[0])*mirror*zoom,y:y+(py-origin[1])*zoom,scale:pose.scale,originalAsset:true});
 const start=point(bounds.slice(0,2)),end=point(bounds.slice(2));
 c.save();c.translate(x,y);c.scale(mirror*zoom,zoom);c.imageSmoothingEnabled=false;
 if(paint)paint(c,image,-origin[0],-origin[1]);
 else c.drawImage(image,-origin[0],-origin[1]);
 c.restore();
 return {originalAsset:true,cannonTip:point(cannon),coaxialTip:coax&&point(coax),remoteTip:remote&&point(remote),
  rocketTips:rockets?.map(point),
  visualBounds:{x:Math.min(start.x,end.x),y:start.y,w:Math.abs(end.x-start.x),h:end.y-start.y}};
}

export function pacificSourceBarrel(tip,pose){
 if(!tip||!pose)return undefined;
 const angle=Math.atan2(Math.sin(pose.angle),pose.facing*Math.cos(pose.angle));
 return {muzzle:tip,angle,physicalMuzzle:pose.muzzle,connected:true,visible:true};
}
