// Local light is collected from *drawn* objects, using their final screen
// coordinates. The climate veil goes below the emission, the sights above it.
import {REFERENCE_GROUND_SPRITES} from './reference-vehicle-layout.js';
import {bannerVehicleSize} from './banner-vehicles.js';
import {PACIFIC_CANNON_SPRITES} from './vehicle-aim.js';
import {skyFrame} from './scene-weather.js';
import {lightGain} from './light-settings.js';
import {LEV_LAYOUT,levHeight} from './leviathan-layout.js';
import {TRANSPORT_LAYOUT,TRANSPORT_HEIGHT,TRANSPORT_WIDTH,TRANSPORT_SCALE} from './transport-art.js';

const clamp=x=>Math.min(1,Math.max(0,x));
export function lightingForWeather(g){
 const {night,dusk,rain,fog,sand}=skyFrame(g);
 const haze=fog+.78*sand+.32*rain;
 return {
  headlights:Math.max(night,dusk*.6,.96*fog+.87*sand+.62*rain),haze,
  darkness:Math.max(night,dusk*.36,haze*.48),
 };
}

// Only merge secondary detail at a distance. This binning never touches
// projectiles, impact positions, attached fire, alerts or simulation data.
export function distantDetail(r,p){
 const l=r.lights;
 return !!l?.wide&&((p.x-l.focusX)**2+(p.y-l.focusY)**2>l.near2);
}
export function overlappingEffect(r,p,layer,spacing){
 if(!distantDetail(r,p))return false;
 const used=r.lights.occupied;
 if(r.massBattle)spacing*=1.6;
 const key=layer*16777216+Math.floor(p.x/spacing)+Math.floor(p.y/spacing)*4096;
 if(used.has(key))return true;
 used.add(key);return false;
}
export function beginBattleLights(r,hero=r.game?.player){
 const l=r.lights??={traces:[]};
 Object.assign(l,lightingForWeather(r.game));
 l.headlights*=lightGain(r,'headlampLight');
 l.opacity=1;l.active=false;
 l.lampCount=l.heatCount=l.traceCount=l.flashCount=l.sparkCount=0;
 l.reduced=(r.graphics?.effects??2)-(r.detailDrop??0)<1;
 l.wide=(!!r.massBattle||r.camera?.zoom<.76)&&!r.game.training;
 if(l.wide){
  const focus=hero?r.project(hero):null;
  l.focusX=focus?.x??r.width/2;l.focusY=focus?.y??r.height*.57;
  l.near2=Math.max(115,(r.massBattle?360:420)*r.scale)**2;
  (l.occupied??=new Set()).clear();
 }
}

// The PNGs face left. Register the headlamp glass in hull pixels so the
// suspension follows the chassis independently of gun traversal and reverse.
const lensPixels={
 'T-62':[830,387],Hyena:[250,523],RedTruck:[174,476],
 'T-90M':[404,582],Abrams:[367,470],'Leopard 2':[379,563],ZTZ100:[279,575],
 Bradley:[228,462],BMPT:[176,613],CV90:[128,560],ZBL:[308,560],
};

export function headlampAnchor(r,v,model){
 const p=r.project(v.x,v.z),s=p.scale;
 if(model==='Leviathan'){
  const facing=v.direction||(v.team?-1:1);
  return {x:p.x+facing*(LEV_LAYOUT.originX-LEV_LAYOUT.lamp[0])*LEV_LAYOUT.scale*s,y:p.y-levHeight(LEV_LAYOUT.lamp[1])*s,ground:p.y,scale:s,facing,originX:p.x};
 }
 const sprite=REFERENCE_GROUND_SPRITES[model]??PACIFIC_CANNON_SPRITES[model];
 const facing=sprite?v.direction||(v.team?-1:1):(v.team?-1:1);
 if(!sprite){
  if(model==='bb')return {x:p.x+facing*131.5*s,y:p.y-61.2*s,ground:p.y,scale:s,facing,originX:p.x};
  const lamp=TRANSPORT_LAYOUT[model]?.lamp;
  const x=lamp?(lamp[0]-TRANSPORT_WIDTH/2)*TRANSPORT_SCALE:96;
  const h=lamp?(TRANSPORT_HEIGHT-lamp[1])*TRANSPORT_SCALE:24;
  return {x:r.snap(p.x)+facing*x*s,y:r.snap(p.y)-h*s,ground:p.y,scale:s,facing,originX:p.x};
 }
 const [sx,sy]=lensPixels[model];
 const pacific=!!PACIFIC_CANNON_SPRITES[model];
 const anchorX=pacific?r.snap(p.x):p.x,anchorY=pacific?r.snap(p.y):p.y;
 const pivotY=p.y-(pacific?48:46*bannerVehicleSize(model))*s,tilt=v.bodyMotion?.tilt||0;
 const dx=anchorX-p.x+(sprite.origin[0]-sx)*sprite.scale*s*facing;
 const dy=anchorY-pivotY+(sy-sprite.origin[1])*sprite.scale*s;
 return {
  x:p.x+dx*Math.cos(tilt)-dy*Math.sin(tilt),y:pivotY+dy*Math.cos(tilt)+dx*Math.sin(tilt),
  ground:anchorY+(sprite.bounds[3]-sprite.origin[1])*sprite.scale*s,scale:s,facing,originX:p.x,
 };
}

export function headlampReach(covers,x,z,facing,range){
 let reach=range;
 for(const o of covers){
  if(!o.terrainSolid||o.blocksProjectiles===false||o.h<24||Math.abs(o.z-z)>o.d*.5+5)continue;
  const center=(o.x-x)*facing;
  if(center+o.w*.5<=0)continue;
  reach=Math.min(reach,Math.max(0,center-o.w*.5));
 }
 return reach;
}

export function vehicleLight(r,v,model){
 const l=r.lights;
 if(!l?.headlights||l.opacity<=0||v.hp<=0||v.destroyed||v.state==='death'||v.wreckVisualAge!=null)return;
 const p=headlampAnchor(r,v,model),s=p.scale;
 const range=(lensPixels[model]?455:342)*(1-.28*l.haze);
 if(p.x+range*s<0||p.x-range*s>r.width||p.ground+115*s<0||p.y-115*s>r.height)return;
 const x=v.x+(p.x-p.originX)/s;
 const reach=headlampReach(r.game.covers??[],x,v.z,p.facing,range);
 l.lampCount++;
 const lamp={...p,range,reach,alpha:l.headlights*l.opacity};
 const sub=lightSurface(r);
 if(sub)shine(sub,l,lamp);
 return lamp;
}

// Emit from individual fuel patches, hull vents and flame tongues. Keep the
// same fade as the fire itself and never retain world positions across frames.
export function fireLight(r,p,size,alpha,phase=0){
 const l=r.lights;
 if(!l||!(size>0)||!(alpha>0)||!l.opacity)return;
 const gain=lightGain(r,'fireLight');
 if(!gain)return;
 const pulse=r.graphics?.motion===false?1:.96+.07*Math.sin(phase*11)+.04*Math.sin(phase*17.3);
 const radius=size*(l.reduced?2.44:3.15)*pulse;
 if(p.x+radius<0||p.x-radius>r.width||p.y+radius<0||p.y-radius>r.height)return;
 if(l.wide&&overlappingEffect(r,p,1,15))return;
 l.heatCount++;
 const sub=lightSurface(r);
 if(!sub)return;
 const brightness=clamp(alpha*l.opacity*pulse)*gain,y=p.y-size*.38;
 pool(sub,bank.fire,p.x,y,radius*1.14,radius,brightness*.75);
 pool(sub,bank.coal,p.x,y,radius*.36,radius*.36,brightness*.74);
}

// All callers supply the already corrected, projected span. Do not infer
// height from the gun, extend behind the muzzle or project the shot twice.
export function tracerLight(r,tail,head,width,alpha=1,hue='gold',live=true,channel='gunTracer'){
 const l=r.lights;
 if(!l||!l.opacity||!(alpha>0))return;
 const gain=lightGain(r,channel);
 if(!gain)return;
 const pad=width*3+6;
 if(Math.max(tail.x,head.x)<-pad||Math.min(tail.x,head.x)>r.width+pad||
  Math.max(tail.y,head.y)<-pad||Math.min(tail.y,head.y)>r.height+pad)return;
 const trace=l.traces[l.traceCount++]??={};
 trace.x=tail.x;trace.y=tail.y;trace.dx=head.x-tail.x;trace.dy=head.y-tail.y;
 trace.width=width;trace.hue=hue;trace.live=live;trace.alpha=clamp(alpha*l.opacity)*gain;
}

// These flashes use the same projected point as the corresponding artwork.
// The soft fringe cools before the last bright pixel of each fragment.
export function flashLight(r,channel,p,size,alpha=1,tint='amber'){
 const l=r.lights;
 if(!l||!l.opacity||!(alpha>0))return;
 const gain=lightGain(r,channel);
 if(!gain)return;
 const {x,y}=p,d=size*(p.scale??1);
 if(!(d>0)||x+d<0||x-d>r.width||y+d<0||y-d>r.height)return;
 l.flashCount++;
 const c=lightSurface(r);
 if(!c)return;
 const intensity=clamp(alpha*l.opacity)*gain;
 pool(c,bank.bloom[tint],x,y,d,d,intensity*.82);
 if(!l.reduced&&!overlappingEffect(r,p,2,12))pool(c,bank.lens,x,y,d*.32,d*.25,intensity*.59);
}

// Retain every contact, sampling secondary streaks under heavy fire. Their
// feathered texture follows the existing particle, with its hot end at tip.
export function sparkLight(r,channel,tail,tip,scale,alpha,index=0){
 const l=r.lights;
 if(!l||!l.opacity||!(alpha>.015))return;
 const gain=lightGain(r,channel);
 if(!gain)return;
 const stride=l.reduced?3:l.sparkCount>480?4:l.sparkCount>240||l.sparkCount>90&&distantDetail(r,tip)?2:1;
 if(index%stride)return;
 const width=Math.max(4,scale*(channel==='a10Spark'?14:11));
 const dx=tip.x-tail.x,dy=tip.y-tail.y;
 if(Math.max(tail.x,tip.x)<-width||Math.min(tail.x,tip.x)>r.width+width||
    Math.max(tail.y,tip.y)<-width||Math.min(tail.y,tip.y)>r.height+width)return;
 l.sparkCount++;
 const c=lightSurface(r);
 if(!c)return;
 const strength=clamp(alpha*l.opacity)*gain;
 const length=Math.hypot(dx,dy);
 if(length>width*.5){
  const u=dx/length,v=dy/length,k=1/l.step;
  c.setTransform(u*k,v*k,-v*k,u*k,tail.x*k,tail.y*k);
  stampLight(c,bank.spark,-width*.28,-width,length+width*.64,2*width,strength*.86);
  c.setTransform(k,0,0,k,0,0);
 }
 if(length<=width*.5||!l.reduced&&index%3===0)
  pool(c,bank.bloom.amber,tip.x,tip.y,width*1.28,width*1.28,strength*.72);
}

// The atlas contains the impact star, but no moving embers. Grow short,
// deterministic streaks from the exact surface point without spawning objects
// in the simulation or taking random values from the combat stream.
export function gunImpactGlints(r,e,p,life){
 const l=r.lights;
 if(!l||!l.opacity||life<=.04||!lightGain(r,'gunSpark'))return;
 const seed=e.x*.61+e.z*.87+(e.h??0)*.13;
 const direction=-Math.sign(e.projectile?.dx||((e.team??0)?-1:1));
 const t=1-life,scale=p.scale,reach=1-life*life;
 const count=l.reduced?1:e.armorImpact?4:3;
 for(let i=0;i<count;i++){
  const angle=.29+i*.64+.2*Math.sin(seed+i*13.19);
  const distance=scale*(23+9*Math.sin(seed+2.3*i)+i*3);
  const dx=direction*Math.cos(angle)*distance,dy=-Math.sin(angle)*distance;
  const a=Math.max(0,reach-.46*life),b=.08+reach;
  const tail={x:p.x+a*dx,y:p.y+a*dy+5*scale*t*t};
  const tip={x:p.x+b*dx,y:p.y+b*dy+7*scale*t*t};
  sparkLight(r,'gunSpark',tail,tip,scale*.87,life**.68,i);
 }
}

// Exhaust positions are expressed in the same local axis as the missile body.
export function exhaustLight(r,tip,angle,offset,radius){
 const x=tip.x-Math.cos(angle)*offset,y=tip.y-Math.sin(angle)*offset;
 flashLight(r,'exhaustLight',{x,y},radius,.69);
}

// Generate the shared textures once and reuse them without a blur filter per shot.
function stamp(w,h,paint){
 const image=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
 image.width=w;image.height=h;
 if(paint){
  paint(image.getContext('2d'),w,h);
  // Glow kernels are immutable. Only the full light layer below is writable.
  if(image.transferToImageBitmap)return image.transferToImageBitmap();
 }
 return image;
}
function halo(color){
 return stamp(112,112,c=>{
  const gradient=c.createRadialGradient(56,56,0,56,56,56);
  for(const [t,a] of [[0,'ff'],[.12,'c8'],[.33,'6a'],[.6,'26'],[.83,'09'],[1,'00']])gradient.addColorStop(t,color+a);
  c.fillStyle=gradient;c.fillRect(0,0,112,112);
 });
}
function ribbon(w,h,profile){
 return stamp(w,h,c=>{
  const pixels=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const [red,green,blue,a]=profile((x+.5)/w,Math.abs((y+.5)*2/h-1));
   const i=(y*w+x)*4;
   pixels.data[i]=red;pixels.data[i+1]=green;pixels.data[i+2]=blue;pixels.data[i+3]=255*clamp(a);
  }
  c.putImageData(pixels,0,0);
 });
}
const hues={gold:[255,160,53],red:[255,37,18],cyan:[71,224,255]};
const bell=x=>Math.exp(-x*x);
function tracerRibbon([red,green,blue]){
 return ribbon(128,48,(t,y)=>{
  const flare=bell(y/(.28+.23*t)),hot=bell(y/(.047+.05*t))*t;
  const feather=clamp((1-t)*9);
  return [red+(255-red)*hot,green+(255-green)*hot,blue+(238-blue)*hot,t**.75*(flare*.41*feather+hot*.8)];
 });
}
function textures(){
 const tracers={};
 for(const [key,rgb] of Object.entries(hues)){
  tracers[key]={ray:tracerRibbon(rgb),tip:halo({gold:'#ffbf58',red:'#ff4226',cyan:'#67f1ff'}[key])};
 }
 return {
  tracers,fire:halo('#ff5310'),coal:halo('#ffb342'),lens:halo('#fff3bd'),spill:halo('#ffe19c'),
  bloom:{beacon:halo('#ff0016'),amber:halo('#ff9c36'),red:halo('#ff4819'),blue:halo('#63cbff'),cold:halo('#a3eeff')},
  spark:ribbon(96,40,(t,y)=>{
   const heat=bell(y/.17)*bell((t-.75)/.44);
   const halo=bell(y/.55)*bell((t-.64)/.36);
   return [255,111+124*heat,22+143*heat,(.57*halo+.68*heat)*clamp(t*9)*clamp((1-t)*7)];
  }),
  shaft:ribbon(256,128,(t,y)=>{
   const width=.054+t*.95,penumbra=bell(y/width),core=bell(y/(width*.55));
   return [255,230,166,(penumbra*.28+core*.28)*(1-t)**1.23];
  }),
 };
}
let bank;
// Canvas ignores globalAlpha > 1. A second, fractional pass keeps highlights
// continuous all the way up to 200%, including under additive composition.
function stampLight(c,image,x,y,w,h,alpha){
 if(!(alpha>0))return;
 c.globalAlpha=Math.min(1,alpha);c.drawImage(image,x,y,w,h);
 if(alpha>1){c.globalAlpha=alpha-1;c.drawImage(image,x,y,w,h);}
}
function pool(c,image,x,y,rx,ry,alpha){
 stampLight(c,image,x-rx,y-ry,rx*2,ry*2,alpha);
}
function shine(c,l,lamp){
 const {x,y,ground,scale:s,facing,range,reach,alpha}=lamp;
 const drop=(ground-y)/s;
 c.save();c.translate(x,y);c.scale(facing*s,s);
 if(reach>2){
  c.save();
  if(reach<range){
   c.beginPath();c.rect(0,-140,reach,drop+300);c.clip();
  }
  // Ground wash and suspended dust share a vanishing angle. A nearby
  // building intercepts the beam rather than shortening its focal length.
  const width=94+l.haze*34;
  pool(c,bank.spill,range*.49,drop,range*.52,width*.84,alpha*.31);
  if(!l.reduced)pool(c,bank.lens,range*.46,drop+4,range*.37,width*.38,alpha*.21);
  if(reach<range)pool(c,bank.spill,reach,drop*reach/range,64,65,alpha*(1-reach/range)*.5);
  c.transform(1,drop/(range*.63),0,1,0,0);
  stampLight(c,bank.shaft,0,-width,range,width*2,alpha);
  c.restore();
 }
 pool(c,bank.spill,0,0,62,55,alpha*.71);
 pool(c,bank.lens,0,0,34,15,alpha*.64);
 pool(c,bank.lens,0,0,52,3.6,alpha*.63);
 c.globalAlpha=clamp(alpha);c.fillStyle='#fffadc';c.fillRect(-5,-3.5,11,7);
 c.restore();
}
function shineTrace(c,l,t,step){
 const {ray,tip}=bank.tracers[t.hue],span=Math.hypot(t.dx,t.dy);
 const w=Math.max(step*1.1,t.width),spread=Math.min(36,w*2.5+step*3.3);
 const glow=t.alpha*(.44+.56*l.darkness);
 if(span>.3){
  c.save();
  c.transform(t.dx/span,t.dy/span,-t.dy/span,t.dx/span,t.x,t.y);
  stampLight(c,ray,0,-spread,span,2*spread,glow);
  c.restore();
 }
 if(!t.live||l.reduced&&w<=2)return;
 const radius=spread*1.43;
 pool(c,tip,t.x+t.dx,t.y+t.dy,radius,radius,glow*.59);
 if(w>2)pool(c,bank.lens,t.x+t.dx,t.y+t.dy,w*1.22,w*1.22,glow*.66);
}

// Light is laid down in depth order on a reduced-resolution surface. Source-
// over here limits overlapping fuel patches to one hot core. Add the surface
// once after the sky tint, keeping player indicators and the reticle sharp.
function lightSurface(r){
 const l=r.lights;
 if(l.active)return l.sub;
 if(!r.ctx.drawImage||(typeof OffscreenCanvas!=='function'&&typeof document==='undefined'))return null;
 bank??=textures();
 const step=(r.pixelStep||1)*(l.reduced?4:l.wide?3:2);
 const w=Math.ceil(r.width/step),h=Math.ceil(r.height/step);
 const buffer=l.map??=stamp(w,h);
 if(buffer.width!==w||buffer.height!==h){buffer.width=w;buffer.height=h;}
 const sub=buffer.getContext('2d');
 sub.setTransform(1/step,0,0,1/step,0,0);
 sub.clearRect(0,0,w*step,h*step);
 l.active=true;l.step=step;l.sub=sub;
 return sub;
}

export function maskBattleLights(r,drawFacade){
 const l=r.lights;
 if(!l?.active)return;
 const c=l.sub;
 c.save();c.globalAlpha=1;c.globalCompositeOperation='destination-out';
 drawFacade(c);
 c.restore();
}

export function drawBattleLights(r){
 const l=r.lights;
 if(!(l?.active||l?.traceCount)||!r.ctx.drawImage||
  (typeof OffscreenCanvas!=='function'&&typeof document==='undefined'))return;
 bank??=textures();
 const c=r.ctx;
 c.save();
 c.imageSmoothingEnabled=true;
 c.globalCompositeOperation='lighter';
 if(l.active){
  c.globalAlpha=.46+l.darkness*.54;
  c.drawImage(l.map,0,0,l.map.width*l.step,l.map.height*l.step);
 }
 for(let i=0;i<l.traceCount;i++)shineTrace(c,l,l.traces[i],r.pixelStep||1);
 c.restore();
}
