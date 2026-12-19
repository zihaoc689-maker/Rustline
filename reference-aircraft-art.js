import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from './reference-aircraft-layout.js';
import {flashLight} from './battle-lighting.js';
import {skyFrame} from './scene-weather.js';
import {lightInk,lightGain} from './light-settings.js';

const names={a10:'A-10',f4e:'F-4E',su25:'Su-25',su34:'Su-34',typhoon:'Typhoon',rafale:'Rafale'};
const shadowMasks=new WeakMap();

export async function loadReferenceAircraftSources(loadImage,base){
 const entries=await Promise.all(Object.keys(names).map(async model=>
  [model,await loadImage(new URL(`reference-aircraft/${model}.png`,base))]));
 return Object.fromEntries(entries);
}

function shadowMask(image){
 if(shadowMasks.has(image))return shadowMasks.get(image);
 const width=image.naturalWidth??image.width,height=image.naturalHeight??image.height;
 const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):
  typeof document!=='undefined'?document.createElement('canvas'):null;
 if(!canvas)return null;
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 if(!ctx)return null;
 ctx.drawImage(image,0,0);
 ctx.globalCompositeOperation='source-in';
 ctx.fillStyle='#07171d';ctx.fillRect(0,0,width,height);
 shadowMasks.set(image,canvas);
 return canvas;
}

function band(ctx,x,y,length,height,color){
 ctx.fillStyle=color;
 ctx.fillRect(x,y-height/2,length,height);
}

// A compact pixel atlas keeps the fine mixing layer and the alternating
// compression cells sharp at game zoom. Each frame is shared by every plane.
const jetFrames=[];
function flameFrame(index){
 if(jetFrames[index])return jetFrames[index];
 if(typeof OffscreenCanvas!=='function')return null;
 const w=64,h=26,image=new OffscreenCanvas(w,h),c=image.getContext('2d');
 const phase=index*Math.PI/10;
 for(let u=0;u<w;u++){
  const t=u/w,fade=1-t,wave=Math.sin(phase-u*.52),wake=Math.sin(phase*2-u*.27);
  const center=h/2+Math.round((wave*.83+wake)*t**1.4);
  const r=6.9*fade**.77*(.93+.07*Math.cos(22*t+phase*.35)+.04*wave);
  function strip(spread,color,alpha,offset=0){
   const size=Math.round(spread);
   if(size<1||alpha<.02)return;
   c.globalAlpha=Math.min(1,alpha);c.fillStyle=color;
   c.fillRect(u,center-size+offset,1,size*2);
  }
  strip(r*1.55+1,'#5257eb',fade*.22);
  strip(r*1.24,'#3353eb',fade**.65*.58);
  strip(r,'#248aff',.91*fade**.53);
  strip(r*.68,'#45d4ff',fade*.9);
  const cell=(t*4.1+.076*Math.sin(phase-t*6))%1,diamond=1-Math.abs(2*cell-1);
  strip(r*(.23+.52*diamond),'#9aeaff',.87*fade);
  strip(r*(.1+.47*diamond),'#edfcff',fade**1.4);
  strip(3.5-13*t,'#fffef7',.92);
  if(t>.26&&wave>.44){
   c.globalAlpha=fade*.62;c.fillStyle='#b7deff';
   c.fillRect(u,Math.round(center+(wake>0?1:-1)*r*.96),1,1);
  }
  if(t>.66&&wake>.1){c.globalAlpha=fade*1.24;c.fillStyle='#8ea2ff';c.fillRect(u,center,1,1);}
 }
 return jetFrames[index]=image;
}

function paintExhaust(ctx,exhaust,layout,phase,power,ink){
 if(ink<=0)return;
 const x=exhaust.x-layout.origin.x,y=exhaust.y-layout.origin.y;
 const intensity=Math.min(1.3,Math.max(.25,power));
 const pulse=1+.045*Math.sin(phase)+.025*Math.sin(phase*.47);
 const width=exhaust.bore;
 const length=width*exhaust.extent*(.5+.5*intensity)*pulse;
 ctx.save();
 ctx.globalAlpha=ink;
 band(ctx,x,y,width*.46,width*.94,'#408ef8');
 const frame=flameFrame(Math.floor(phase*1.26)%20);
 if(frame){
  ctx.drawImage(frame,x,y-width,length,width*2);
 }else{
  for(let i=0;i<12;i++){
   const t=i/12;
   ctx.globalAlpha=(1-t)*ink;
   band(ctx,x+t*length,y,length/11,width*(1-t),'#3689ff');
   band(ctx,x+t*length,y,length/11,width*(1-t)*(i%3===1?.63:.31),'#c8faff');
  }
 }
 ctx.restore();
}

export function wingBeaconStrength(g,index=0,motion=true){
 const {night,dusk,rain,sand,fog}=skyFrame(g);
 const strength=Math.max(night,dusk*.72,Math.min(1,fog+sand+rain*.85));
 if(!strength)return 0;
 if(!motion)return strength*.83;
 // One synchronized pair per aircraft, staggered between formation members.
 const age=((g?.time||0)+(index%4)*.41)%1.12;
 const blink=(at,w)=>Math.max(0,1-Math.abs(age-at)/w);
 return strength*(.12+.88*Math.max(blink(.09,.085),.9*blink(.294,.076)));
}

export function paintWingBeacon(r,point,strength){
 const intensity=strength*lightGain(r,'wingLight');
 if(!(intensity>0))return;
 const c=r.ctx,pixel=r.pixelStep||1;
 const s=Math.max(pixel*.65,point.scale);
 const x=Math.round(point.x/pixel)*pixel,y=Math.round(point.y/pixel)*pixel;
 // The small glass stays on the sprite. The red bloom is composited over
 // fog and night together with the other local lights.
 c.save();
 c.globalAlpha=Math.min(1,intensity*1.4);
 band(c,x-s*4,y,8*s,5*s,'#ae1421');
 band(c,x-2.7*s,y,5.4*s,4*s,'#ff1422');
 c.globalAlpha=Math.min(1,intensity);
 band(c,x-1.56*s,y,3.12*s,2.1*s,'#fff0d4');
 c.globalAlpha=Math.min(.82,intensity*strength*.93);
 band(c,x-11*s,y,22*s,1.1*s,'#ff4545');
 band(c,x-.6*s,y,1.2*s,12*s,'#ff6262');
 c.restore();
 flashLight(r,'wingLight',{x,y},s*(18+26*strength),strength,'beacon');
}

function paintMuzzle(ctx,source,layout,rocket=false){
 const x=source.x-layout.origin.x,y=source.y-layout.origin.y,k=1/layout.scale;
 const length=(rocket?23:31)*k,width=(rocket?7:6)*k;
 band(ctx,x-length,y,length,width,'#d68d47');
 band(ctx,x-length*.80,y,length*.80,width*.62,'#ffcc78');
 band(ctx,x-length*.60,y,length*.60,width*.29,'#fff0be');
 band(ctx,x-5*k,y,5*k,width*1.7,'#ffe4a1');
}

/** The source faces left. The same pitch and mirror as referenceAircraftPoint drive the sprite. */
export function drawReferenceAircraft(r,plane,model){
 const image=r.assets?.referenceAircraftSources?.[model],layout=REFERENCE_AIRCRAFT[model];
 if(!plane?.visible||!image||!layout)return null;
 const ctx=r.ctx,p=r.project(plane.x,plane.z,plane.h),facing=plane.direction||1,pitch=plane.pitch||0;
 const k=p.scale*layout.scale;
 const w=image.naturalWidth??image.width,h=image.naturalHeight??image.height;
 const margin=Math.max(w,h)*k+65*p.scale;
 if(Number.isFinite(r.width)&&(p.x<-margin||p.x>r.width+margin||p.y<-margin||p.y>r.height+margin))return null;
 const {x,y}=layout.origin,{cannon,rockets=[]}=layout.mounts;
 const now=r.game?.time??r.clock??0,phase=(r.graphics?.motion===false?0:now*19)+(plane.index??0)*2.1,power=plane.enginePower??1;
 const hasBlueFlames=model!=='a10'&&model!=='su25';
 ctx.save();
 ctx.translate(p.x,p.y);
 ctx.transform(-facing*k*Math.cos(pitch),-k*Math.sin(pitch),0,k,0,0);
 ctx.imageSmoothingEnabled=false;
 if(hasBlueFlames)layout.exhausts.forEach((nozzle,i)=>paintExhaust(ctx,nozzle,layout,phase+i*1.65,power,lightInk(r,'exhaustLight',0)));
 ctx.drawImage(image,-x,-y);
 const cannonAge=now-(plane.lastCannonShotAt??-Infinity),rocketAge=now-(plane.lastRocketShotAt??-Infinity);
 ctx.globalAlpha=lightInk(r,'muzzleLight');
 const firing=cannon&&cannonAge>=0&&cannonAge<.055;
 if(firing)paintMuzzle(ctx,cannon,layout);
 let rack;
 if(rockets.length&&rocketAge>=0&&rocketAge<.10){
  const index=(Math.max(1,plane.rocketShots??1)-1)%rockets.length;
  rack=rockets[index];paintMuzzle(ctx,rack,layout,true);
 }
 ctx.restore();
 const world=point=>referenceAircraftPoint(plane,model,point);
 const screen=point=>{
  const {x,z,h}=world(point);
  return r.project(x,z,h);
 };
 const exhaustAnchors=layout.exhausts.map(screen),wingLightAnchors=layout.wingLights.map(screen);
 const beacon=wingBeaconStrength(r.game,plane.index,r.graphics?.motion!==false);
 if(beacon)for(const pt of wingLightAnchors)paintWingBeacon(r,pt,beacon);
 if(hasBlueFlames)for(const [i,nozzle] of exhaustAnchors.entries()){
  const bore=layout.exhausts[i].bore*k,offset=bore*1.08;
  flashLight(r,'exhaustLight',{x:nozzle.x-facing*offset*Math.cos(pitch),y:nozzle.y-offset*Math.sin(pitch)},bore*2.14,.64,'blue');
 }
 if(firing)flashLight(r,'muzzleLight',screen(cannon),49,1-cannonAge/.055);
 if(rack)flashLight(r,'muzzleLight',screen(rack),51,1-rocketAge/.10);
 return {model:names[model],originalAsset:true,direction:facing,team:plane.team,
  engineCount:2,exhausts:layout.exhausts.length,wingLightAnchors,beacon,
  blueFlames:hasBlueFlames?layout.exhausts.length:0,exhaustAnchors,wingtipAnchors:layout.wingtips.map(screen),
  ...(cannon?{nose:world(cannon),cannonAnchor:screen(cannon)}:{}),rocketMounts:rockets.map(world)};
}

export function drawReferenceAircraftShadow(r,plane,model){
 const image=r.assets?.referenceAircraftSources?.[model],layout=REFERENCE_AIRCRAFT[model];
 if(!plane?.visible||!image||!layout)return null;
 const p=r.project(plane.x,plane.z,0),scale=p.scale*layout.scale;
 const margin=(image.naturalWidth??image.width)*scale;
 if(Number.isFinite(r.width)&&(p.x<-margin||p.x>r.width+margin||p.y<-margin||p.y>r.height+margin))return null;
 const mask=shadowMask(image);
 if(!mask)return null;
 const ctx=r.ctx;
 ctx.save();
 ctx.translate(p.x,p.y);
 ctx.scale(-(plane.direction||1)*scale,scale*.68);
 ctx.globalAlpha=.13;
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(mask,-layout.origin.x,-layout.origin.y);
 ctx.restore();
 return {opacity:.13,parts:1,originalAsset:true};
}
