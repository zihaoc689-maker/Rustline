import {flashLight,sparkLight} from './battle-lighting.js';
import {THERMOBARIC_RULES as T} from './incendiary-support.js';

const TAU=2*Math.PI;
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=t=>1-(1-clamp(t))**3;
const random=(seed,i)=>{
 const n=Math.sin(seed*.731+i*21.517)*17539.27;
 return n-Math.floor(n);
};

// Identical relief in every palette lets a rising lobe cool in place. The
// variants are shared by all three bombs, regardless of camera or blast size.
const WHITE=0,FIRE=1,CINDER=2,SOOT=3,DUST=4;
const ramps=[
 ['#e95520','#ff8d28','#ffb036','#ffd456','#ffe683','#fff4af','#fffbd4','#ffffef'],
 ['#802a22','#ac3620','#d33d19','#f76216','#ff9021','#ffbf35','#ffe16b','#fff3a0'],
 ['#341f24','#522824','#742d20','#93351c','#b9471e','#e65b17','#ff9829','#ffda64'],
 ['#27242b','#332c2f','#413437','#50403c','#675047','#806454','#9a7862','#be9069'],
 ['#573e36','#6c4e40','#88624a','#a67b55','#c3996a','#d9ae7c','#efcc9b','#ffe6b8'],
];
const SIDE=44,clouds=[];
// Spread first-use work over the approach instead of the impact frame.
let nextTile=0;
export function prepareThermobaricArt(){
 if(nextTile<6&&typeof OffscreenCanvas==='function')cloudTile(nextTile++);
}
function cloudTile(key){
 if(clouds[key])return clouds[key];
 const rand=i=>random(513+key,i);
 const lobes=[{x:0,y:0,r:.73}];
 for(let i=0;i<13;i++){
  const a=(i+rand(i)*.6)*TAU/13,d=.34+.28*rand(i+20);
  lobes.push({x:d*Math.cos(a),y:d*Math.sin(a),r:Math.min(.98-d,.23+rand(i+40)*.24)});
 }
 // Small overlapping caps break up the face of the main cloud.
 for(let i=0;i<19;i++){
  const a=TAU*rand(65+i),d=.61*Math.sqrt(rand(86+i));
  const x=d*Math.cos(a),y=d*Math.sin(a);
  lobes.push({x,y,r:.16+rand(113+i)*.18,detail:true});
 }
 const rows=[];
 const azimuth=rand(161)*2.6-1.3;
 const lx=Math.sin(azimuth),ly=Math.cos(azimuth);
 for(let y=0;y<SIDE;y++){
  const v=(y+.5)*2/SIDE-1;
  let run;
  for(let x=0;x<SIDE;x++){
   const u=(x+.5)*2/SIDE-1,grain=rand(y*SIDE+x+98)-.5;
   const dx=u+.045*Math.sin(v*15+key)+.026*Math.cos(u*21+v*19);
   const dy=v+.054*Math.cos(u*14-key)+.018*Math.sin(v*24-u*17);
   let depth=-1,light=0,bump=0;
   for(const l of lobes){
    const a=dx-l.x,b=dy-l.y,h=l.r*l.r-a*a-b*b;
    if(l.detail){
     if(h>0)bump=Math.max(bump,(.36*h/l.r-.25*(lx*a+ly*b))/l.r);
    }else if(h>depth){
     depth=h;
     light=(.64*h/l.r-.37*(lx*a+ly*b))/l.r;
    }
   }
   if(depth+grain*.033<=0){run=null;continue;}
   const value=clamp(.18+light*.57-.14*v+.16*grain+.78*bump);
   const tone=Math.floor(value*7.99);
   if(run?.tone===tone)run.width++;
   else{run={x,y,width:1,tone};rows.push(run);}
  }
 }
 let image=null;
 if(typeof OffscreenCanvas==='function'){
  image=new OffscreenCanvas(SIDE,SIDE*ramps.length);
  const ctx=image.getContext('2d'),pixels=ctx.createImageData(image.width,image.height);
  for(let k=0;k<ramps.length;k++){
   const palette=ramps[k].map(hex=>parseInt(hex.slice(1),16));
   for(const run of rows){
    const rgb=palette[run.tone];
    let j=((run.y+k*SIDE)*SIDE+run.x)*4;
    for(let n=0;n<run.width;n++){
     pixels.data[j++]=rgb>>16;
     pixels.data[j++]=(rgb>>8)&255;
     pixels.data[j++]=rgb&255;
     pixels.data[j++]=255;
    }
   }
  }
  ctx.putImageData(pixels,0,0);
 }
 return clouds[key]={image,rows:image?null:rows};
}

function puff(r,p,w,h,alpha,tone,i){
 if(alpha<=.008)return;
 const c=r.ctx,tile=cloudTile(i%6);
 const x=Math.round(p.x-w/2),y=Math.round(p.y-h/2);
 c.globalAlpha=alpha;
 if(tile.image){
  c.drawImage(tile.image,0,tone*SIDE,SIDE,SIDE,x,y,Math.ceil(w),Math.ceil(h));
 }else{
  for(const run of tile.rows)r.rect(x+run.x*w/SIDE,y+run.y*h/SIDE,run.width*w/SIDE,h/SIDE,ramps[tone][run.tone]);
 }
}

// The leading edge follows the damage front exactly. Loose earth is kicked
// up behind it and keeps drifting after the pressure has passed.
function pressure(r,area,age,radius,progress,seed,stride){
 const {x,z}=area,c=r.ctx,after=Math.max(0,age-T.WAVE_DELAY_SECONDS-T.WAVE_SECONDS);
 const fade=1-clamp(after/.36);
 if(!radius||!fade)return 0;
 const count=40,width=Math.min(radius*.54,58-26*progress);
 const point=(a,d,h=0)=>r.project(x+d*Math.cos(a),z+d*Math.sin(a),h);
 const edge=[];
 for(let i=0;i<count;i++){
  const a=i*TAU/count;
  edge.push({front:point(a,radius),crest:point(a,radius-width*.19,2),
   inner:point(a,radius-width*(.51+.72*random(seed,20+i)))});
 }
 for(let i=0;i<count;i++){
  const a=edge[i],b=edge[(i+1)%count];
  c.globalAlpha=fade*(.18+.20*random(seed,i+62));
  r.poly([a.inner,b.inner,b.crest,a.crest],'#e9ad74');
  c.globalAlpha=fade*(.61+.27*random(seed,i+104));
  r.poly([a.crest,b.crest,b.front,a.front],'#fff5d3');
 }
 c.globalAlpha=.93*fade;r.groundRing(x,z,radius,'#ffdeb0',null);
 for(let i=0;i<56;i+=stride){
  const a=(i+random(seed,i+154))*(TAU/56),q=random(seed,i+212);
  const distance=radius*(.989-q*.21)+after*(20+54*q);
  const p=point(a,distance,(6+q*22)*progress+after*(60+q*39));
  const size=(38+q*112)*(.34+progress*.84+after)*p.scale;
  puff(r,p,size*1.45,size*(.33+.39*random(seed,i+274)),fade*(.26+.41*q),DUST,i);
  const wake=point(a-.041,distance*.86,7+q*51*progress);
  puff(r,wake,size*1.87,size*.57,fade*(.16+.14*q),DUST,i+1);
  if(i%2===0){
   const tip=point(a,distance,progress*(21+q*61)+after*36);
   const d=(2+q*4)*tip.scale;
   c.globalAlpha=fade*.86;
   r.rect(tip.x,tip.y,d*1.3,d,'#6c4833');
   r.rect(tip.x,tip.y,d,d*.4,'#f4c589');
  }
 }
 return count;
}

function billows(r,{x,z},age,seed){
 const c=r.ctx,base=T.BURST_RADIUS,bloom=ease(age/.18),lift=ease(age/1.64);
 const heat=1-clamp(age/.61),flash=1-clamp(age/.24),opacity=1-clamp((age-.53)/(T.VISUAL_SECONDS-.53));
 const radius=base*(.53+.62*bloom),center=r.project(x,z,base*(.11+.39*bloom+.46*lift));
 const plumes=18,parts=[];
 c.globalAlpha=opacity*.30;
 r.groundRing(x,z,radius*.88,null,'#301e20');
 if(heat){
  flashLight(r,'blastLight',center,radius*1.45,heat);
  c.globalAlpha=.4*heat;
  puff(r,r.project(x,z),radius*2.05*center.scale,radius*1.24*center.scale,.84*heat,FIRE,seed);
 }
 for(let i=0;i<plumes;i++){
  const a=(i+random(seed,340+i)*.86)*TAU/plumes;
  const q=random(seed,360+i),outer=i%3!==1;
  const d=radius*(outer?.52+.28*q:.17+.26*q)*(1+.24*lift);
  const h=base*(.10+(.10+.37*random(seed,380+i))*bloom+(.23+.75*q)*lift)+(outer?0:80*lift);
  const p=r.project(x+Math.cos(a)*d+age*(12+q*26),z+Math.sin(a)*d*.69,h);
  const size=p.scale*(radius*(.46+.47*random(seed,400+i))+lift*115);
  parts.push({i,p,size,q,order:Math.sin(a)-q*.43});
 }
 parts.sort((a,b)=>a.order-b.order);
 // A hot core partly hidden by cooler, rolling foreground smoke.
 for(let j=0;j<plumes;j++){
  const {p,size,q,i}=parts[j];
  const cool=clamp((age-.14-q*.27)/.31);
  const alpha=(.76+.18*q)*opacity**1.18;
  const w=size*(1+.28*lift),h=size*(.94+.24*lift);
  puff(r,p,w,h,alpha,SOOT,i);
  if(cool<1){
   puff(r,p,w,h,(1-cool)*.96,CINDER,i);
   puff(r,{x:p.x+w*.03,y:p.y+h*.055},w*.90,h*.89,(1-cool)**2,FIRE,i+2);
   puff(r,{x:p.x-w*.06,y:p.y+h*.08},w*.6,h*.53,flash*.86,WHITE,i+3);
  }
  if(j===11&&heat){
   const s=radius*center.scale;
   puff(r,center,s*1.65,s*1.21,heat**.57,FIRE,seed);
   puff(r,center,s*1.25,s*.96,heat**1.5,WHITE,seed+1);
  }
 }
 if(flash){
  const p=r.project(x,z,base*(.12+.24*bloom)),w=radius*p.scale;
  puff(r,p,w*1.29,w*.9,flash**.75,WHITE,seed+4);
  c.globalAlpha=flash**.8;
  r.poly([{x:p.x-w*1.35,y:p.y},{x:p.x-w*.15,y:p.y-w*.06},{x:p.x,y:p.y-w*.22},
   {x:p.x+w*.10,y:p.y-w*.045},{x:p.x+w*1.48,y:p.y},{x:p.x+w*.14,y:p.y+w*.035},
   {x:p.x-w*.23,y:p.y+w*.04}],'#fff6c2');
 }
 // A lower, slower dust skirt connects the buoyant plume to the impact.
 const skirt=1-clamp(age/1.36);
 if(skirt){
  for(let i=0;i<16;i++){
   const q=random(seed,i+730),a=i*TAU/16;
   const d=radius*(.45+.55*q)*(.74+.54*lift);
   const p=r.project(x+Math.cos(a)*d,z+Math.sin(a)*d*.71,(.08+.15*q)*base*lift);
   const size=p.scale*radius*(.59+.68*q);
   puff(r,p,size*1.19,size*(.46+.25*q),skirt*(.22+.33*q),DUST,i+seed);
   puff(r,p,size,size*.41,.72*heat**1.3,FIRE,i+seed);
  }
 }
 return {plumes,fireballRadius:heat?radius:0};
}

function ejecta(r,{x,z},age,seed,stride){
 if(age>=1.04)return 0;
 let count=0;
 for(let i=0;i<64;i+=stride){
  const t=age/(.46+.58*random(seed,441+i));
  if(t>=1)continue;
  const a=(i+random(seed,508+i))*TAU/64;
  const distance=T.BURST_RADIUS*(.94+random(seed,576+i)*1.52);
  const lift=36+random(seed,643+i)*256;
  const at=u=>{
   const d=distance*(.21+.79*ease(u*.85));
   return r.project(x+Math.cos(a)*d,z+Math.sin(a)*d,8+lift*4*u*(1-u));
  };
  const p=at(t),tail=at(Math.max(0,t-.061*(1-t))),s=p.scale,glow=1-t;
  const c=r.ctx;
  c.globalAlpha=glow**.68;
  r.line(tail,p,i%4?'#f4782f':'#ffce70',Math.max(1.2,s*(2+i%3)));
  r.rect(p.x-1,p.y-1,s*(3+i%4),s*(2+i%3),i%4?'#ffd476':'#fff4cd');
  sparkLight(r,'blastLight',tail,p,s,glow,i);
  count++;
 }
 return count;
}

export function drawThermobaricBurst(r,area,age){
 const p=r.project(area.x,area.z),margin=(area.radius+270)*p.scale;
 if(p.x+margin<0||p.x-margin>r.width||p.y+margin<0||p.y-margin>r.height)return null;
 const seed=(area.burstId??0)>>>0,stride=r.effectParticleStep?.()??1;
 const progress=clamp((age-T.WAVE_DELAY_SECONDS)/T.WAVE_SECONDS),waveRadius=area.radius*progress;
 r.ctx.save();
 r.ctx.imageSmoothingEnabled=false;
 const wavePatches=pressure(r,area,age,waveRadius,progress,seed,stride);
 const {plumes,fireballRadius}=billows(r,area,age,seed);
 const embers=ejecta(r,area,age,seed,stride);
 r.ctx.restore();
 return {id:area.burstId,age,waveRadius,flash:age<.24,plumes,fireballRadius,wavePatches,embers};
}
