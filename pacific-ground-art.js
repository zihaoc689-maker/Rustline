import {PACIFIC_CANNON_SPRITES} from './vehicle-aim.js';
import {drawPacificVehicleSource,pacificSourceBarrel} from './pacific-vehicle-art.js';
import {fineGroundVehicleImage} from './reference-vehicle-art.js';

const TAU=2*Math.PI;
const profiles={
 ZTZ100:{
  // The dividing edge follows the turret ring without picking up the hull's deck hatches.
  turret:[[0,0],[1434,0],[1434,461],[1375,497],[710,497],[681,476],[0,470]],
  gunMask:[0,374,698,88],gunLayer:[0,374,770,90],
  // Keep the original optics and pale support behind the new traversing gun.
  roofGunMask:[[952,97],[1104,97],[1104,221],[1014,221],[1014,192],[952,142]],
  wheels:[500,692,884,1072,1263,1449],wheelY:719,wheelCore:43,wheelRadius:56,
  tread:{left:457,right:1499,top:776,bottom:793,sourceX:545,pitch:44},
  damage:{
   hull:{scuffs:[[369,578,8,1],[573,605,7,-1],[1354,558,9,-1]],breaches:[[1086,573,7],[1494,606,6]]},
   turret:{scuffs:[[828,391,6,1],[1163,452,7,-1]],breaches:[[1267,386,6]]},
   wheel:4,axleDepth:42,barrelBreak:365,
   hullCuts:[
    [[1192,719],[1219,719],[1219,690],[1298,690],[1298,719],[1327,719],[1327,768],[1353,768],[1353,823],[1192,823]],
    [[1435,678],[1457,678],[1457,654],[1509,654],[1509,644],[1555,644],[1555,681],[1531,681],[1531,714],[1435,714]],
   ],
   turretCuts:[[[1174,272],[1264,272],[1264,281],[1309,281],[1309,307],[1287,307],[1287,321],[1221,321],[1221,308],[1174,308]]],
   hullTears:[[1282,678,6],[1494,642,8]],turretTears:[[1245,320,6]],
  },
 },
 ZBL:{
  // Keep the ring and deck fixed to the hull when the turret turns around.
  turret:[[0,0],[1674,0],[1674,440],[1499,441],[1442,446],[843,446],[817,424],[782,417],[530,416],[520,395],[0,396]],
  gunMask:[0,300,831,122],gunLayer:[0,300,897,125],
  wheels:[607,865,1176,1447],wheelY:751,wheelCore:98,wheelRadius:112,
  damage:{
   hull:{scuffs:[[438,546,8,1],[849,555,7,-1],[1455,546,8,-1]],breaches:[[1000,530,7],[1495,505,6]]},
   turret:{scuffs:[[1098,351,6,-1],[1518,382,7,1]],breaches:[[1198,342,6]]},
   wheel:3,axleDepth:100,barrelBreak:360,
   hullCuts:[
    [[1336,718],[1350,718],[1350,689],[1391,689],[1391,662],[1479,662],[1479,680],[1525,680],[1525,719],[1562,719],[1562,888],[1336,888]],
    [[742,607],[770,607],[770,597],[824,597],[824,604],[863,604],[863,626],[836,626],[836,650],[742,650]],
   ],
   turretCuts:[[[1441,179],[1564,179],[1564,251],[1527,251],[1527,243],[1441,243]]],
   hullTears:[[768,601,7],[1438,663,8]],turretTears:[[1438,243,6]],
  },
 },
};
const layersByImage=new WeakMap();
const positiveMod=(x,n)=>((x%n)+n)%n;

function polygon(c,points){
 c.beginPath();
 for(const [i,[x,y]] of points.entries()){
  if(i)c.lineTo(x,y);else c.moveTo(x,y);
 }
 c.closePath();
}

function groundLayers(image,profile){
 if(layersByImage.has(image))return layersByImage.get(image);
 if(typeof OffscreenCanvas==='undefined')return null;
 const w=image.naturalWidth??image.width,h=image.naturalHeight??image.height;
 if(!w||!h)return null;
 const {turret,gunMask,gunLayer}=profile;
 const hull=new OffscreenCanvas(w,h),turretArt=new OffscreenCanvas(w,h);
 const hullCtx=hull.getContext('2d'),turretCtx=turretArt.getContext('2d');
 if(!hullCtx||!turretCtx)return null;
 hullCtx.drawImage(image,0,0);
 polygon(hullCtx,turret);hullCtx.globalCompositeOperation='destination-out';hullCtx.fill();
 polygon(turretCtx,turret);turretCtx.clip();turretCtx.drawImage(image,0,0);turretCtx.clearRect(...gunMask);
 if(profile.roofGunMask){
  turretCtx.globalCompositeOperation='destination-out';
  polygon(turretCtx,profile.roofGunMask);
  turretCtx.fill();
 }
 const [gx,gy,gw,gh]=gunLayer;
 const barrel=new OffscreenCanvas(gw,gh),barrelCtx=barrel.getContext('2d');
 if(!barrelCtx)return null;
 polygon(barrelCtx,turret.map(([x,y])=>[x-gx,y-gy]));barrelCtx.clip();
 barrelCtx.drawImage(image,gx,gy,gw,gh,0,0,gw,gh);
 const layers={hull,turret:turretArt,barrel};
 layersByImage.set(image,layers);
 return layers;
}

function charredLayer(source,cuts){
 const art=new OffscreenCanvas(source.width,source.height),c=art.getContext('2d');
 c.drawImage(source,0,0);
 c.globalCompositeOperation='source-atop';
 c.fillStyle='rgba(43,33,29,.68)';c.fillRect(0,0,art.width,art.height);
 c.globalCompositeOperation='destination-out';
 for(const cut of cuts){polygon(c,cut);c.fill();}
 return art;
}

function wreckLayers(layers,damage){
 if(!layers.wreck)layers.wreck={
  hull:charredLayer(layers.hull,damage.hullCuts),
  turret:charredLayer(layers.turret,damage.turretCuts),
  barrel:charredLayer(layers.barrel,[]),
 };
 return layers.wreck;
}

const abrasion=[
 [0,0,4,1,'#655c43'],[2,1,5,1,'#594f3b'],[5,2,5,1,'#564d38'],[8,3,4,1,'#605742'],
 [2,1,2,1,'#f0e1b9'],[5,2,2,1,'#d8c79b'],[8,3,2,1,'#bca885'],[10,4,3,1,'#c0aa84'],
 [1,3,2,1,'#82745b'],[5,4,3,1,'#a99067'],[11,2,2,1,'#b39975'],[4,5,1,1,'#ddc6a1'],
];
const wreckAbrasion=[
 [0,0,4,1,'#3e332b'],[2,1,5,1,'#2e2724'],[5,2,5,1,'#352b25'],[8,3,4,1,'#46362c'],
 [2,1,2,1,'#aa8b70'],[5,2,2,1,'#876c55'],[8,3,2,1,'#997552'],[10,4,3,1,'#6c503b'],
 [1,3,2,1,'#846248'],[5,4,3,1,'#725440'],[11,2,2,1,'#8b5f43'],[4,5,1,1,'#a97f55'],
];
const scorchOutline=[[1,5],[3,5],[3,2],[6,2],[6,0],[12,0],[12,2],[16,2],[16,4],[18,4],[18,8],[15,8],[15,10],[10,10],[10,12],[5,12],[5,10],[2,10],[2,8],[1,8]];
const rupture=[[4,5],[6,5],[6,3],[11,3],[11,4],[14,4],[14,6],[15,6],[15,8],[12,8],[12,10],[8,10],[8,9],[5,9],[5,7],[4,7]];
const ruptureEdges=[
 [6,3,5,1,'#887457'],[4,5,2,1,'#a28b67'],[5,8,3,1,'#725545'],[10,9,2,1,'#ad8b67'],
 [12,8,2,1,'#b79969'],[14,6,1,2,'#72553e'],[12,3,1,1,'#ac8661'],
 [3,11,2,1,'#827156'],[15,9,2,1,'#68513d'],[13,11,1,1,'#564537'],
 [8,7,2,1,'#423b2c'],[10,5,2,1,'#4c3d2b'],[10,7,1,1,'#352b25'],
];
const rippedPanel=[
 [-9,0,21,2,'#302723'],[-6,-1,17,1,'#59493a'],[-4,0,11,1,'#987552'],[8,1,5,2,'#6e503a'],
 [-8,2,9,2,'#42312a'],[-7,4,5,1,'#866645'],[0,3,5,1,'#211f1d'],[4,2,3,2,'#47372a'],
 [5,5,2,1,'#2f2521'],[-5,5,2,1,'#42352b'],
];
const brokenAxle=[
 [-9,0,18,4,'#38312d'],[-8,4,16,8,'#463b33'],[-6,12,12,4,'#1c1c1b'],
 [-7,4,1,7,'#806a53'],[6,5,1,6,'#645344'],[-4,5,8,8,'#21201f'],[-2,7,4,4,'#564a42'],
 [-1,8,2,2,'#92806c'],[7,8,3,2,'#282623'],[-9,13,4,3,'#1a1a18'],
];
const exposedBore=[
 [-2,-5,3,10,'#171919'],[-2,-4,3,1,'#8c7661'],[-2,4,3,1,'#5d4b3d'],
 [-1,-3,2,6,'#4c3d31'],[-1,-2,1,4,'#0d1110'],[-2,0,1,3,'#25221e'],
];

function paintMark(c,x,y,scale,rects,side=1){
 c.save();c.translate(x,y);c.scale(scale*side,scale);paintGunRects(c,rects);c.restore();
}

function paintHullAxle(c,profile){
 const x=profile.wheels[profile.damage.wheel],y=profile.wheelY;
 paintMark(c,x,y-68,profile.damage.axleDepth/12,brokenAxle);
}

function paintDamage(c,profile,part,report){
 const {scuffs,breaches}=profile.damage[part],dead=report.stage==='destroyed';
 for(const [x,y,scale,side] of scuffs){
  paintMark(c,x,y,scale,dead?wreckAbrasion:abrasion,side);report.scuffs++;
 }
 if(report.stage==='damaged')return;
 for(const [x,y,scale] of breaches){
  c.save();c.translate(x,y);c.scale(scale,scale);
  c.fillStyle=dead?'#3b2922':'#716049';polygon(c,scorchOutline);c.fill();
  c.fillStyle=dead?'#111412':'#23221d';polygon(c,rupture);c.fill();
  paintGunRects(c,ruptureEdges);c.restore();
  report.breaches++;
 }
 if(!dead)return;
 const tears=profile.damage[part+'Tears'];
 for(const [x,y,scale] of tears)paintMark(c,x,y,scale,rippedPanel);
 report.detachedPlates+=tears.length;
 if(part==='hull'){paintHullAxle(c,profile);report.missingWheels++;}
}

function inSourceFrame(c,anchor,sprite,facing,zoom,draw){
 c.save();
 c.translate(anchor.x,anchor.y);
 c.scale(facing<0?zoom:-zoom,zoom);
 c.translate(-sprite.origin[0],-sprite.origin[1]);
 c.imageSmoothingEnabled=false;
 draw();
 c.restore();
}

function paintRollingGear(c,image,profile,distance,zoom){
 const {wheels,wheelY,wheelCore,tread}=profile,angle=-distance/(profile.wheelRadius*zoom);
 const extent=wheelCore+1,width=2*extent;
 for(const x of wheels){
  c.save();
  c.beginPath();c.arc(x,wheelY,wheelCore,0,TAU);c.clip();
  c.translate(x,wheelY);c.rotate(angle);
  c.drawImage(image,x-extent,wheelY-extent,width,width,-extent,-extent,width,width);
  c.restore();
 }
 // The lower run moves opposite to the hull. Keep the painted track edges in place.
 if(tread){
  const {left,right,top,bottom,sourceX,pitch}=tread,phase=positiveMod(distance/zoom,pitch),height=bottom-top;
  c.save();c.beginPath();c.rect(left,top,right-left,height);c.clip();
  for(let x=left+phase-pitch;x<right;x+=pitch)c.drawImage(image,sourceX,top,pitch,height,x,top,pitch,height);
  c.restore();
 }
}

function transformPoint(anchor,sprite,facing,zoom,[x,y]){
 return {x:anchor.x+(x-sprite.origin[0])*zoom*(facing<0?1:-1),y:anchor.y+(y-sprite.origin[1])*zoom};
}

const mountInk='#161814',mountShadow='#494a36',gunMetal='#727459',mountSand='#b5a682',mountLight='#ded0a8';
const coaxArt=[
 [ -3,-3,10,6,mountInk],[-2,-2,8,4,mountSand],[0,-2,6,1,mountLight],
 [5,-2,11,4,mountInk],[6,-1,8,2,gunMetal],[8,-1,6,1,mountLight],
 [14,-2,2,4,mountShadow],[15,-1,1,2,mountInk],
];
const roofBase=[
 [-6,1,12,7,mountInk],[-5,2,10,5,mountShadow],[-4,2,8,2,mountSand],[-3,3,6,2,mountLight],
];
const roofGunArt=[
 [-7,-5,14,11,mountInk],[-6,-4,12,9,mountSand],[-5,-4,10,2,mountLight],[-5,2,9,3,mountShadow],
 [-8,-3,4,7,mountInk],[-7,-2,2,5,mountShadow],[-5,-7,7,4,mountInk],[-4,-6,5,2,mountSand],
 [-3,-6,2,1,'#9aaf8c'],[-2,-2,2,2,mountShadow],[1,-2,3,1,gunMetal],
 [5,-2,12,4,mountInk],[6,-1,9,2,gunMetal],[8,-1,6,1,mountLight],
 [15,-2,3,4,mountInk],[16,-1,1,2,mountSand],[17,-1,1,2,mountInk],
];
function paintGunRects(c,sprite){
 for(const [x,y,w,h,color] of sprite){c.fillStyle=color;c.fillRect(x,y,w,h);}
}

/** Paint each gun from its physical pivot to its own endpoint. */
function paintZtz100Gun(c,pose,root,art,extent,heightScale,pedestal){
 const tip=pose.muzzle,dx=tip.x-root.x,dy=tip.y-root.y,angle=Math.atan2(dy,dx);
 const scale=pose.boreScreenOrigin.scale;
 if(pedestal){
  c.save();c.translate(root.x,root.y);c.scale(scale*1.44,scale*1.44);paintGunRects(c,pedestal);c.restore();
 }
 c.save();c.translate(root.x,root.y);c.rotate(angle);
 c.scale(Math.hypot(dx,dy)/extent,heightScale*scale*pose.facing);
 paintGunRects(c,art);c.restore();
 return {root,muzzle:{...tip,originalAsset:true,sharedBore:true},angle,physicalMuzzle:tip,connected:true,visible:true};
}

import {throwTurret} from './front-art.js';
export function drawPacificGroundArtwork(r,v,model,cannon,coax,roof,dead){
 const source=r.assets?.pacificVehicleSources?.[model];
 if(!source)return null;
 const tank=model==='ZTZ100',profile=profiles[model],sprite=PACIFIC_CANNON_SPRITES[model];
 const image=fineGroundVehicleImage(source,sprite.scale);
 const pose=r.project(v.x,v.z),anchor={x:r.snap(pose.x),y:r.snap(pose.y)},zoom=pose.scale*sprite.scale;
 const hullFacing=v.direction||(v.team?-1:1),turretFacing=cannon.facing,c=r.ctx;
 const turretRing=sprite.turretRing&&transformPoint(anchor,sprite,hullFacing,zoom,sprite.turretRing);
 const pivot=cannon.boreScreenOrigin,muzzle=cannon.muzzle;
 const angle=Math.atan2(muzzle.y-(pivot?.y??muzzle.y),muzzle.x-(pivot?.x??muzzle.x));
 const distance=dead?0:v.trackDistance??0,rolling=Math.abs(distance)>1e-7;
 const tilting=!!pivot&&Math.abs(muzzle.y-pivot.y)>1e-5;
 const stage=dead?'destroyed':v.hp<v.maxHp*.35?'critical':v.hp<v.maxHp*.65?'damaged':'healthy';
 const damageVisual={stage,scuffs:0,breaches:0,detachedPlates:0,missingWheels:0,brokenGuns:0};
 const damaged=stage!=='healthy';
 const [left,top,right,bottom]=sprite.bounds;
 const footing={x:(sprite.origin[0]-(left+right)/2)*sprite.scale,y:(bottom-sprite.origin[1])*sprite.scale};
 r.groundVehicleShadow?.(v,(right-left)*sprite.scale,46,tank?'tracked':'wheeled',footing);
 const tilt=!dead&&v.bodyMotion?.tilt;
 const split=!!pivot&&(tilt||tank&&roof?.boreGeometry||hullFacing!==turretFacing||tilting||damaged);
 const layers=split?groundLayers(image,profile):null;
 const parts=layers&&dead?wreckLayers(layers,profile.damage):layers;
 let art;

 if(!layers){
  art=drawPacificVehicleSource(r,model,pose,turretFacing);
  if(rolling&&typeof c.arc==='function'||damaged)inSourceFrame(c,anchor,sprite,turretFacing,zoom,()=>{
   if(rolling&&typeof c.arc==='function')paintRollingGear(c,image,profile,distance,sprite.scale);
   if(damaged){paintDamage(c,profile,'hull',damageVisual);paintDamage(c,profile,'turret',damageVisual);}
  });
 }else{
  if(tilt){c.save();c.translate(pose.x,pose.y-48*pose.scale);c.rotate(tilt);c.translate(-pose.x,48*pose.scale-pose.y);}
  inSourceFrame(c,anchor,sprite,hullFacing,zoom,()=>{
   c.drawImage(parts.hull,0,0);
   if(rolling)paintRollingGear(c,image,profile,distance,sprite.scale);
   if(damaged)paintDamage(c,profile,'hull',damageVisual);
  });
  if(tilt)c.restore();
  const detached=throwTurret(r,v,pose);
  const axialScale=Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)/(sprite.pivot[0]-sprite.tip[0]);
  const [gx,gy,gw,gh]=profile.gunLayer,barrelX=gx-sprite.pivot[0],barrelY=gy-sprite.pivot[1];
  c.save();c.translate(pivot.x,pivot.y);c.rotate(angle+(dead?turretFacing*.09:0));
  c.scale(-axialScale,turretFacing*zoom);c.imageSmoothingEnabled=false;
  if(dead){
   const cut=-profile.damage.barrelBreak;
   c.beginPath();c.rect(cut,barrelY,barrelX+gw-cut,gh);c.clip();
   c.drawImage(parts.barrel,barrelX,barrelY);
   paintMark(c,cut+9,0,8,exposedBore);
   damageVisual.brokenGuns++;
  }else c.drawImage(parts.barrel,barrelX,barrelY);
  c.restore();
  const mirroredRing=turretRing&&transformPoint(anchor,sprite,turretFacing,zoom,sprite.turretRing);
  const turretAnchor=mirroredRing?{x:anchor.x+turretRing.x-mirroredRing.x,y:anchor.y}:anchor;
  inSourceFrame(c,turretAnchor,sprite,turretFacing,zoom,()=>{
   c.drawImage(parts.turret,0,0);
   if(damaged)paintDamage(c,profile,'turret',damageVisual);
  });
  if(detached)c.restore();
  const a=transformPoint(anchor,sprite,hullFacing,zoom,[left,top]);
  const b=transformPoint(anchor,sprite,hullFacing,zoom,[right,bottom]);
  art={originalAsset:true,visualBounds:{x:Math.min(a.x,b.x),y:a.y,w:Math.abs(a.x-b.x),h:b.y-a.y}};
 }

 const cannonTip=pivot?{...muzzle,originalAsset:true,sharedBore:true}:art.cannonTip;
 const mainBarrel=pacificSourceBarrel(cannonTip,cannon);
 const result={...art,cannonTip,animatedBarrel:!!layers&&tilting&&!dead,movingArtwork:rolling,damageVisual,
  roadWheelAngle:-distance/(profile.wheelRadius*sprite.scale)};
 if(!tank)return {...result,turretRing,visibleCannonTip:{...mainBarrel.muzzle,angle:mainBarrel.angle}};
 if(dead&&layers){
  damageVisual.brokenGuns+=2;
  const root=roof?.boreScreenOrigin;
  if(root&&(!v.turretEjected||r.game.time<v.cookoffAt))paintMark(c,root.x,root.y+3*pose.scale,pose.scale*1.3,rippedPanel);
  return {...result,mainBarrel,mainBarrelConnected:true,visibleCoaxialBarrel:false};
 }
 const coaxialBarrel=coax?.coaxScreenRoot&&layers?paintZtz100Gun(c,coax,coax.coaxScreenRoot,coaxArt,16,1.12):
  pacificSourceBarrel(art.coaxialTip,coax);
 const roofBarrel=roof?.boreGeometry&&layers?paintZtz100Gun(c,roof,roof.boreScreenOrigin,roofGunArt,18,1.44,roofBase):
  pacificSourceBarrel(art.remoteTip,roof);
 return {...result,mainBarrel,mainBarrelConnected:true,visibleCoaxialBarrel:!!coaxialBarrel,coaxialBarrel,roofBarrel};
}
