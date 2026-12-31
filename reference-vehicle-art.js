import {drawTruckChassis} from './truck-debris.js';
import {makeHyenaMount,drawHyenaMount,hyenaWreckMount} from './hyena-mount.js';
import {bannerVehicleSize} from './banner-vehicles.js';
import {currentVehicleAim,tankBoreScreen,VEHICLE_AIM_RULES} from './vehicle-aim.js';
import {REFERENCE_GROUND_SPRITES,referenceGroundBore,referenceTurretOffset} from './reference-vehicle-layout.js';

const fineContours=new WeakMap();
const CONTOUR_TRIM=1.45;
const CONTOUR_INK_LIMIT=44;

// The right-facing 断旗 originals have a finer exterior than the other sprites.
// Expand only into transparent pixels, once per source before separating layers.
function inkBannerRim(pixels,scale){
 const {width:w,height:h,data}=pixels;
 const radius=Math.max(1,Math.round(1.45/scale)),far=radius+1,d=new Uint8Array(w*h);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  if(data[4*i+3]>=128)continue;
  d[i]=Math.min(far,1+Math.min(x?d[i-1]:far,y?d[i-w]:far));
 }
 for(let y=h-1,i=d.length-1;y>=0;y--)for(let x=w-1;x>=0;x--,i--){
  if(!d[i])continue;
  d[i]=Math.min(d[i],1+Math.min(x<w-1?d[i+1]:far,y<h-1?d[i+w]:far));
  if(d[i]>radius)continue;
  const p=4*i;
  data[p]=19;data[p+1]=19;data[p+2]=18;data[p+3]=242;
 }
}

export function fineGroundVehicleImage(source,scale,banner=false){
 if(fineContours.has(source))return fineContours.get(source);
 if(typeof OffscreenCanvas==='undefined')return source;
 const width=source.naturalWidth??source.width,height=source.naturalHeight??source.height;
 if(!width||!height)return source;
 const canvas=new OffscreenCanvas(width,height),c=canvas.getContext('2d',{willReadFrequently:true});
 if(!c?.getImageData)return source;
 c.drawImage(source,0,0);
 const pixels=c.getImageData(0,0,width,height);
 if(!pixels?.data)return source;
 if(banner){
  inkBannerRim(pixels,scale);c.putImageData(pixels,0,0);
  fineContours.set(source,canvas);return canvas;
 }
 const {data}=pixels,depth=new Uint8Array(width*height);
 const rim=Math.max(1,Math.round(CONTOUR_TRIM/scale));

 // Measure distance into the supplied silhouette, then soften only the baked outer ink.
 for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i++){
  if(data[i*4+3]<128)continue;
  depth[i]=1+Math.min(x?depth[i-1]:0,y?depth[i-width]:0,rim);
 }
 for(let y=height-1,i=depth.length-1;y>=0;y--)for(let x=width-1;x>=0;x--,i--){
  if(!depth[i])continue;
  depth[i]=Math.min(depth[i],1+Math.min(x<width-1?depth[i+1]:0,y<height-1?depth[i+width]:0));
  const p=i*4;
  if(depth[i]<=rim&&Math.max(data[p],data[p+1],data[p+2])<=CONTOUR_INK_LIMIT){
   const opacity=.25+.4*(depth[i]-1)/rim;
   data[p+3]=Math.round(data[p+3]*opacity);
  }
 }
 c.putImageData(pixels,0,0);
 fineContours.set(source,canvas);
 return canvas;
}

export async function loadReferenceGroundSources(readImage,baseUrl){
 const entries=Object.entries(REFERENCE_GROUND_SPRITES);
 return Object.fromEntries(await Promise.all(entries.map(async ([model,{file,scale,rightFacingWidth}])=>{
  let source=await readImage(new URL(file,baseUrl));
  if(rightFacingWidth&&typeof OffscreenCanvas!=='undefined'){
   const canvas=new OffscreenCanvas(rightFacingWidth,source.naturalHeight??source.height);
   const c=canvas.getContext('2d');
   c.translate(rightFacingWidth,0);c.scale(-1,1);c.drawImage(source,0,0);
   source=canvas.transferToImageBitmap();
  }
  fineGroundVehicleImage(source,scale,!!rightFacingWidth);
  return [model,source];
 })));
}

export function referenceWeaponPose(r,v,model,slot,actor={}){
 const isRoof=slot==='roof',isCoax=slot==='coax';
 const source=isCoax?v.cannon??actor:actor;
 const facing=source.facing??v.facing??v.direction??1;
 const weapon=source.weapon??(isRoof?v.kind==='tank'?'AbramsRemote':'BradleyHMG':
  v.kind==='tank'?'AbramsCannon':model==='BMPT'?'BMPTAutocannon':'BradleyCannon');
 const x=source.x??v.x,z=source.z??v.z;
 const referenceVehicle=v.referenceGroundModel?v:{...v,referenceGroundModel:model};
 const axis=currentVehicleAim(Number.isFinite(source.aimHeading)&&source.facing!=null?source:{...source,weapon,x,z,facing,referenceVehicle},
  {x:source.aimX??v.aimX??x+600*facing,z:source.aimZ??v.aimZ??z});
 const geometry=referenceGroundBore(v,model,slot,axis,r.game?.time??0,VEHICLE_AIM_RULES.DEPTH_SCALE);
 const screen=tankBoreScreen(r,geometry,axis),worldMuzzle=isCoax?geometry.coax:geometry.cannon;
 const pivot=screen.origin,muzzle=screen.at(worldMuzzle),scale=pivot.scale*2.4;
 return {pivot,muzzle,facing:axis.facing,scale,angle:Math.atan2(muzzle.y-pivot.y,(muzzle.x-pivot.x)*axis.facing),
  aimAngle:axis.angle,elevationDegrees:axis.elevationDegrees,limited:axis.limited,slewing:!!axis.slewing,fireable:axis.fireable!==false,
  length:Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)/scale,recoil:geometry.slide,dx:axis.dx,dz:axis.dz,h:worldMuzzle.h,worldMuzzle,
  boreScreenOrigin:pivot,boreGeometry:geometry,...(isCoax?{coaxScreenRoot:screen.at(geometry.coaxRoot)}:{})};
}

const layerCache=new WeakMap();
const mod=(n,d)=>((n%d)+d)%d;
function polygon(c,points,offsetX=0,offsetY=0){
 c.beginPath();
 for(const [i,[x,y]] of points.entries()){
  if(i)c.lineTo(x-offsetX,y-offsetY);else c.moveTo(x-offsetX,y-offsetY);
 }
 c.closePath();
}
function gunImage(image,[left,top,width,height],mask){
 const canvas=new OffscreenCanvas(width,height);
 const c=canvas.getContext('2d');
 if(mask){polygon(c,mask,left,top);c.clip();}
 c.drawImage(image,left,top,width,height,0,0,width,height);
 return canvas;
}
function erase(c,mask,rect){
 if(mask){polygon(c,mask);c.fill();}
 else c.fillRect(...rect);
}
function layersFor(image,sprite){
 if(layerCache.has(image))return layerCache.get(image);
 if(typeof OffscreenCanvas==='undefined')return null;
 const width=image.naturalWidth??image.width,height=image.naturalHeight??image.height;
 const hull=new OffscreenCanvas(width,height),turret=new OffscreenCanvas(width,height);
 const base=hull.getContext('2d'),top=turret.getContext('2d');
 base.drawImage(image,0,0);base.globalCompositeOperation='destination-out';
 polygon(base,sprite.turret);base.fill();
 polygon(top,sprite.turret);top.clip();top.drawImage(image,0,0);
 top.globalCompositeOperation='destination-out';
 erase(top,sprite.gunMask,sprite.gunLayer);
 if(sprite.roof?.layer)erase(top,sprite.roof.mask,sprite.roof.layer);
 const layers={hull,turret,cannon:gunImage(image,sprite.gunLayer,sprite.rightFacingWidth?sprite.gunMask:null),
  roof:sprite.roof?.layer&&gunImage(image,sprite.roof.layer,sprite.roof.mask)};
 for(const key of ['hull','turret','cannon','roof']){
  if(layers[key]?.transferToImageBitmap)layers[key]=layers[key].transferToImageBitmap();
 }
 if(sprite.articulatedGun)layers.mount=makeHyenaMount(image,sprite);
 layerCache.set(image,layers);
 return layers;
}
function char(source,plates=[]){
 const canvas=new OffscreenCanvas(source.width,source.height),c=canvas.getContext('2d');
 c.drawImage(source,0,0);c.globalCompositeOperation='source-atop';
 c.fillStyle='#211d1be0';c.fillRect(0,0,canvas.width,canvas.height);
 c.globalCompositeOperation='destination-out';
 for(const [x,y] of plates){
  c.fillRect(x-18,y-14,31,23);c.fillRect(x-14,y-20,24,6);c.fillRect(x+13,y-9,9,13);
 }
 return canvas;
}
function wreckLayers(layers,damage){
 if(layers.mount)return layers.wreck??={
  hull:char(layers.hull,damage?.hull?.slice(-1)),
  wreckMount:char(hyenaWreckMount(layers.mount,layers.hull.width))
 };
 return layers.wreck??=Object.fromEntries(['hull','turret','cannon','roof'].map(key=>[key,layers[key]&&char(layers[key],damage?.[key]?.slice(-1))]));
}
function inSource(c,anchor,sprite,facing,zoom,paint){
 c.save();
 const sx=-facing*zoom;
 if(c.transform)c.transform(sx,0,0,zoom,anchor.x-sprite.origin[0]*sx,anchor.y-sprite.origin[1]*zoom);
 else{c.translate(anchor.x,anchor.y);c.scale(sx,zoom);c.translate(-sprite.origin[0],-sprite.origin[1]);}
 c.imageSmoothingEnabled=false;
 paint();
 c.restore();
}
// Bake the circular wheel clips and a wrapping track strip once per model.
// During movement only the angle and the source offset change.
const runningGear=new WeakMap();
function gearFor(image,{wheels,tread}){
 let gear=runningGear.get(image);
 if(gear)return gear;
 const discs=wheels.centers.map(([x,y])=>{
  const r=wheels.core,w=Math.ceil(r)*2+2,canvas=new OffscreenCanvas(w,w),c=canvas.getContext('2d');
  c.beginPath();c.arc(w/2,w/2,r,0,2*Math.PI);c.clip();
  c.drawImage(image,x-w/2,y-w/2,w,w,0,0,w,w);
  return {x,y,w,image:canvas.transferToImageBitmap()};
 });
 gear={discs};
 if(tread){
  const {left,right,top,bottom,sourceX,pitch}=tread,h=bottom-top;
  const canvas=new OffscreenCanvas(right-left+pitch*2,h),c=canvas.getContext('2d');
  for(let x=0;x<canvas.width;x+=pitch)c.drawImage(image,sourceX,top,pitch,h,x,0,pitch,h);
  gear.strip=canvas.transferToImageBitmap();
 }
 runningGear.set(image,gear);return gear;
}
function rotatedDiscs(c,discs,angle){
 const cos=Math.cos(angle),sin=Math.sin(angle);
 for(const part of discs){
  c.save();
  if(c.transform)c.transform(cos,sin,-sin,cos,part.x,part.y);
  else{c.translate(part.x,part.y);c.rotate(angle);}
  c.drawImage(part.image,-part.w/2,-part.w/2);c.restore();
 }
}
// All road wheels on one hull turn through the same angle. For ordinary
// and distant views a 72-frame strip keeps rim movement within 0.6 screen
// pixels of the full transform. The original discs remain live on close-ups.
const PHASES=72;
function wheelRow(c,gear,scale,angle){
 const {discs}=gear,frames=gear.frames??=[];
 const phase=mod(Math.round(angle*PHASES/(2*Math.PI)),PHASES);
 if(!frames[phase]){
  const left=discs[0].x-discs[0].w*.5,top=discs[0].y-discs[0].w*.5;
  const w=discs.at(-1).x+discs[0].w*.5-left,h=discs[0].w;
  const layer=new OffscreenCanvas(Math.ceil(w*scale*1.6),Math.ceil(h*scale*1.6)),ctx=layer.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.scale(layer.width/w,layer.height/h);ctx.translate(-left,-top);
  rotatedDiscs(ctx,discs,phase*2*Math.PI/PHASES);
  frames[phase]={img:layer.transferToImageBitmap(),left,top,w,h};
 }
 const f=frames[phase];c.drawImage(f.img,f.left,f.top,f.w,f.h);
}
function roll(c,image,sprite,distance,scale){
 if(typeof c.arc!=='function')return;
 if(typeof OffscreenCanvas==='function'&&OffscreenCanvas.prototype.transferToImageBitmap&&image?.width){
  const gear=gearFor(image,sprite),{discs,strip}=gear,angle=-distance/(sprite.wheels.radius*sprite.scale);
  if(scale<=1.02&&discs.length>1)wheelRow(c,gear,sprite.scale,angle);
  else rotatedDiscs(c,discs,angle);
  if(strip){
   const {left,right,top,bottom,pitch}=sprite.tread;
   const x=pitch-Math.round(mod(distance/sprite.scale,pitch)),w=right-left,h=bottom-top;
   c.drawImage(strip,x,0,w,h,left,top,w,h);
  }
  return;
 }
 const {centers,radius,core}=sprite.wheels,tread=sprite.tread;
 for(const [x,y] of centers){
  const w=core*2+2;
  c.save();c.beginPath();c.arc(x,y,core,0,2*Math.PI);c.clip();
  c.translate(x,y);c.rotate(-distance/(radius*sprite.scale));
  c.drawImage(image,x-w/2,y-w/2,w,w,-w/2,-w/2,w,w);c.restore();
 }
 if(!tread)return;
 const {left,right,top,bottom,sourceX,pitch}=tread,phase=mod(distance/sprite.scale,pitch);
 c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
 for(let x=left+phase-pitch;x<right;x+=pitch)c.drawImage(image,sourceX,top,pitch,bottom-top,Math.round(x),top,pitch,bottom-top);
 c.restore();
}
function scars(c,points,report){
 const critical=report.stage==='critical'||report.stage==='destroyed',dead=report.stage==='destroyed';
 for(const [i,[x,y]] of (points??[]).entries()){
  c.fillStyle=dead?'#342822':'#42382d';c.fillRect(x-24,y-5,45,11);
  c.fillRect(x+5,y+4,20,8);
  c.fillStyle=dead?'#6c5544':'#a28d70';c.fillRect(x-20,y+5,25,5);c.fillRect(x+10,y-8,15,4);
  report.scuffs++;
  if(dead&&i===points.length-1){report.detachedPlates++;continue;}
  if(!critical||i%2)continue;
  c.fillStyle='#151615';c.fillRect(x-18,y-17,37,32);c.fillRect(x-28,y-7,52,14);
  c.fillStyle='#735744';c.fillRect(x-18,y+12,32,6);c.fillRect(x-29,y-7,7,14);
  report.breaches++;
 }
}
function barrel(c,image,source,pose,zoom,dead=false){
 const root=pose.boreScreenOrigin,tip=pose.muzzle,dx=tip.x-root.x,dy=tip.y-root.y;
 const angle=Math.atan2(dy,dx),{sourceReach,slide}=pose.boreGeometry;
 const shift=slide/(zoom/root.scale),along=Math.hypot(dx,dy)/Math.max(1,sourceReach-shift);
 c.save();c.translate(root.x,root.y);c.rotate(angle);
 c.scale(-along,pose.facing*zoom);c.imageSmoothingEnabled=false;
 const [left,top,width,height]=source.layer;
 const x=left-source.pivot[0]+shift,y=top-source.pivot[1];
 if(dead){c.beginPath();c.rect(-sourceReach*.52,y,width,height);c.clip();}
 c.drawImage(image,x,y);c.restore();
}
function supplementalRoof(c,roof,zoom){
 const {pivot,muzzle}=roof,angle=Math.atan2(muzzle.y-pivot.y,muzzle.x-pivot.x),length=Math.hypot(muzzle.y-pivot.y,muzzle.x-pivot.x);
 const unit=zoom*8;
 c.save();c.translate(pivot.x,pivot.y);c.rotate(angle);
 c.fillStyle='#191a18';c.fillRect(-2*unit,-unit,length+2*unit,2*unit);
 c.fillStyle='#777776';c.fillRect(0,-unit*.5,length-unit,unit*.55);c.restore();
}
function supplementalCoax(c,coax,zoom){
 const {coaxScreenRoot:root,muzzle}=coax,dx=muzzle.x-root.x,dy=muzzle.y-root.y;
 const length=Math.hypot(dx,dy),unit=zoom*10;
 c.save();c.translate(root.x,root.y);c.rotate(Math.atan2(dy,dx));
 c.fillStyle='#20211f';c.fillRect(length*.44,-unit*.60,length*.56,unit*1.20);
 c.fillStyle='#88816d';c.fillRect(length*.47,-unit*.38,length*.48,unit*.32);
 c.restore();
}
function barrelReport(pose){
 const root=pose.coaxScreenRoot??pose.boreScreenOrigin,muzzle={...pose.muzzle,originalAsset:true,sharedBore:true};
 const origin=pose.boreScreenOrigin;
 return {root,muzzle,physicalMuzzle:pose.muzzle,angle:Math.atan2(muzzle.y-origin.y,muzzle.x-origin.x),connected:true,visible:true};
}

const convoySprite={origin:[887,870],scale:.17,wheels:{centers:[[341,730],[624,730],[1500,730]],radius:139,core:114}};
export function drawBannerConvoy(r,v){
 const original=r.assets?.bannerArt?.convoy;
 if(!original)return false;
 const source=fineGroundVehicleImage(original,convoySprite.scale,true);
 const p=r.project(v.x,v.z),c=r.ctx,s=p.scale*convoySprite.scale;
 if(p.x+887*s<0||p.x-887*s>r.width||p.y<0||p.y-940*s>r.height)return true;
 const facing=v.team?-1:1;
 inSource(c,p,convoySprite,-facing,s,()=>{
  c.drawImage(source,0,0);
  if(v.trackDistance)roll(c,source,convoySprite,-v.trackDistance,p.scale);
  if(v.state==='unloading'&&Math.floor((r.game?.time??0)*4)%2===0){
   c.fillStyle='#ffd979';c.fillRect(63,490,32,21);
  }
 });
 const count=v.cargo?.length??0;
 if(count){
  const color=v.team?'#ffa574':'#77d8ec',k=p.scale;
  r.rect(p.x-(4*count+2)*k,p.y-870*s-11*k,(8*count+4)*k,10*k,'#182326');
  for(let i=0;i<count;i++)r.rect(p.x+(8*i-4*count)*k,p.y-870*s-9*k,6*k,6*k,color);
 }
 return true;
}

const truckWrecks=new WeakMap();
export function drawRedTruck(r,v,dead,health){
 const sprite=REFERENCE_GROUND_SPRITES.RedTruck,c=r.ctx;
 const image=fineGroundVehicleImage(r.assets.referenceGroundSources.RedTruck,sprite.scale,true);
 const p=r.project(v.x,v.z),zoom=p.scale*sprite.scale,facing=v.direction||(v.team?-1:1);
 const [l,t,right,b]=sprite.bounds;
 r.groundVehicleShadow?.(v,(right-l)*sprite.scale,42,'wheeled');
 const stage=dead?'destroyed':health<.35?'critical':health<.65?'damaged':'healthy';
 const damageVisual={stage,scuffs:0,breaches:0,detachedPlates:0,brokenGuns:0};
 if(dead&&v.spentCharge){
  const bounds=drawTruckChassis(c,p,facing);
  return {referenceModel:'RedTruck',damageVisual,visualBounds:bounds};
 }
 if(dead&&!truckWrecks.has(image))truckWrecks.set(image,char(image,sprite.damage.hull));
 inSource(c,p,sprite,facing,zoom,()=>{
  c.drawImage(dead?truckWrecks.get(image):image,0,0);
  if(!dead){
   if(v.trackDistance)roll(c,image,sprite,v.trackDistance,p.scale);
   const blink=Math.floor((r.game?.time??0)*7)%2;
   const beacon=blink?475:302;
   c.fillStyle='#ffb22333';c.fillRect(beacon-65,23,130,84);
   c.fillStyle='#ffcb4f99';c.fillRect(beacon-41,44,82,38);
   c.fillStyle='#fffdd4';c.fillRect(beacon-28,52,56,19);
  }
  if(stage!=='healthy')scars(c,sprite.damage.hull,damageVisual);
 });
 return {originalAsset:true,referenceModel:'RedTruck',damageVisual,
  visualBounds:{x:p.x+(facing>0?sprite.origin[0]-right:l-sprite.origin[0])*zoom,
  y:p.y+(t-sprite.origin[1])*zoom,w:(right-l)*zoom,h:(b-t)*zoom}};
}

import {throwTurret} from './front-art.js';
export function drawReferenceGroundArtwork(r,v,model,cannon,coax,roof,dead,health){
 const sprite=REFERENCE_GROUND_SPRITES[model],source=r.assets.referenceGroundSources[model],c=r.ctx;
 const image=fineGroundVehicleImage(source,sprite.scale,!!sprite.rightFacingWidth);
 const ground=r.project(v.x,v.z),zoom=ground.scale*sprite.scale;
 const hullFacing=v.direction||(v.team?-1:1),turretFacing=cannon.facing;
 const offset=referenceTurretOffset(sprite,hullFacing,turretFacing);
 const turretAnchor={x:ground.x+offset*ground.scale,y:ground.y};
 const neutral=!sprite.articulatedGun&&!dead&&hullFacing===turretFacing&&Math.abs(cannon.aimAngle)<1e-8&&!cannon.recoil&&
  (!roof||!sprite.roof?.layer||roof.facing===turretFacing&&Math.abs(roof.aimAngle)<1e-8);
 const layers=neutral?null:layersFor(image,sprite),art=layers&&dead?wreckLayers(layers,sprite.damage):layers;
 const travel=dead?0:v.trackDistance??0,rolling=Math.abs(travel)>1e-7;
 const stage=dead?'destroyed':health<.35?'critical':health<.65?'damaged':'healthy';
 const damageVisual={stage,scuffs:0,breaches:0,detachedPlates:0,brokenGuns:0};
 const damaged=stage!=='healthy';
 const [left,top,right,bottom]=sprite.bounds;
 const shadowWidth=(right-left)*sprite.scale;
 const bodyHeight=46*bannerVehicleSize(model);
 r.groundVehicleShadow?.(v,shadowWidth,bodyHeight,model==='Hyena'?'wheeled':'tracked');
 const tilt=!dead&&v.bodyMotion?.tilt;
 if(tilt){c.save();c.translate(ground.x,ground.y-bodyHeight*ground.scale);c.rotate(tilt);c.translate(-ground.x,bodyHeight*ground.scale-ground.y);}
 inSource(c,ground,sprite,hullFacing,zoom,()=>{
  if(dead&&sprite.articulatedGun&&!art&&c.clip){
   // A canvas without offscreen layers still must not draw the gunner.
   c.save();polygon(c,sprite.turret);c.rect(0,0,image.width,image.height);
   c.clip('evenodd');c.drawImage(image,0,0);c.restore();
  }else c.drawImage(art?.hull??image,0,0);
  if(art?.wreckMount){c.drawImage(art.wreckMount,0,0);damageVisual.brokenGuns++;}
  if(rolling)roll(c,image,sprite,travel,ground.scale);
  if(damaged)scars(c,sprite.damage?.hull,damageVisual);
 });
 if(tilt)c.restore();
 if(art?.mount){
  drawHyenaMount(c,art.mount,cannon,zoom);
  if(damaged)inSource(c,turretAnchor,sprite,turretFacing,zoom,()=>scars(c,sprite.damage?.turret,damageVisual));
 }else if(art&&!art.wreckMount){
  const detached=throwTurret(r,v,ground);
  barrel(c,art.cannon,{layer:sprite.gunLayer,pivot:sprite.pivot},cannon,zoom,dead);
  if(dead)damageVisual.brokenGuns++;
  inSource(c,turretAnchor,sprite,turretFacing,zoom,()=>{
   c.drawImage(art.turret,0,0);
   if(art.roof&&!roof)c.drawImage(art.roof,sprite.roof.layer[0],sprite.roof.layer[1]);
   if(damaged)scars(c,sprite.damage?.turret,damageVisual);
  });
  if(detached)c.restore();
 }else if(damaged&&!sprite.articulatedGun){
  inSource(c,turretAnchor,sprite,turretFacing,zoom,()=>scars(c,sprite.damage?.turret,damageVisual));
 }
 if(roof&&!sprite.roof.layer&&!dead&&(Math.abs(roof.aimAngle)>1e-8||roof.facing!==turretFacing||(r.game?.time??0)-(v.lastMGShotAt??-Infinity)<.25)){
  supplementalRoof(c,roof,zoom);
 }
 if(coax&&!dead&&(r.game?.time??0)-(v.lastCoaxShotAt??-Infinity)<.16)supplementalCoax(c,coax,zoom);
 if(art?.roof&&roof&&!dead)barrel(c,art.roof,sprite.roof,roof,zoom);
 const visualBounds={x:ground.x+Math.min((left-sprite.origin[0])*-hullFacing,(right-sprite.origin[0])*-hullFacing)*zoom,
  y:ground.y+(top-sprite.origin[1])*zoom,w:shadowWidth*ground.scale,h:(bottom-top)*zoom};
 const mainBarrel=barrelReport(cannon),coaxialBarrel=coax&&barrelReport(coax),roofBarrel=roof?barrelReport(roof):undefined;
 const roofSeat=roofBarrel&&{x:roofBarrel.root.x,y:roofBarrel.root.y+9*ground.scale};
 const visibleCannonActor=model==='BMPT'&&v.cannonShots>0?1-(v.nextAutocannon??0):0;
 return {originalAsset:true,referenceModel:model,visualBounds,damageVisual,roadWheelAngle:-travel/(sprite.wheels.radius*sprite.scale),
  mainBarrel,mainBarrelConnected:true,visibleCoaxialBarrel:!!coax&&!dead,coaxialBarrel,roofBarrel,
  visibleCannonBarrels:dead&&sprite.articulatedGun?0:1,visibleCannonRecoil:cannon.recoil,visibleCannonActor,visibleCannonRoot:mainBarrel.root,
  visibleCannonTip:{...mainBarrel.muzzle,angle:mainBarrel.angle},
  ...(roofBarrel?{visibleMachineGunMount:roofSeat,visibleMachineGunPivot:roofBarrel.root,visibleMachineGunTip:{...roofBarrel.muzzle,angle:roofBarrel.angle}}:{})};
}
