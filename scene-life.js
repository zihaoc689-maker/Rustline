import {drawRubble} from './collapse-art.js';
import {looseFooting} from './scene-foundations.js';
import {skyFrame} from './scene-weather.js';
import {fireLight,sparkLight} from './battle-lighting.js';
import {noise,quality,artSeed,isPit,stageLabels} from './scene-plan.js';
import {HORDE_RULES} from './monster-horde.js';
import {pixels,line,face,patch,light,stamp,clamp01,floor,cable,inView,fleck,INK} from './scene-draw.js';
const steel='#75887f',amber='#eab669',white='#e7ddad',danger='#f07c54',sh='#304039';
const motion=r=>r.graphics?.motion!==false&&(r.game?.time||0);
const sharp=(r,x,z,w=125,h=145,d=w)=>inView(r,x,z,w,d,h);
const envCache=new WeakMap();
function props(g){
 const {scene:s,map:m}=g;
 let data=envCache.get(s);
 if(data)return data;
 const tufts=[],loose=[],roofs=new Map(),border=[];
 // Cell positions are fixed for each map so changing quality never moves an object.
 for(let i=0;i<Math.ceil(g.width/321);i++)for(let j=0;j<Math.ceil(g.depth/291);j++){
  const k=i*1931+j*3+m.id*743,x=321*(i+noise(k,3)),z=291*(j+noise(k,4));
  if(x>g.width-22||z>g.depth-23)continue;
  const onSteel=m.id===11&&Math.abs(x-3600)<333||m.id===12&&Math.abs(x-3800)<300&&Math.abs(z-2775)<118;
  const onPad=m.id===9&&Math.hypot(x-4800,z-2100)<202||m.id===10&&Math.abs(x-3550)<443&&Math.abs(z-1640)<276;
  if(!onSteel&&!onPad&&!s.theme.indoor&&noise(k,9)<(m.id===7||m.id===11?.87:.52)){
   if(!m.layout.solids.some(o=>Math.abs(x-o.x)<o.w/2+24&&Math.abs(z-o.z)<o.d/2+19))tufts.push({x,z,k,key:Math.floor(x/72)+256*Math.floor(z/72)});
  }
  if(noise(k,21)<.114)loose.push({x,z,k});
 }
 for(const a of s.fixtures){
  if(!a.anchor)border.push(a);
  else roofs.set(a.anchor,a);
 }
 data={tufts,loose,roofs,border};envCache.set(s,data);return data;
}
export function curatedScenery(g,objects){
 if(!g.scene||g.training)return objects;
 const keep=new Map(g.covers.map(o=>[o.id,o]));
 return objects.filter(o=>{
  // The gatehouse louvers and cooling ducts are part of the new roof mesh.
  if(o.anchorTerrainId)return keep.has(o.anchorTerrainId)&&
   (o.kind==='furnaceStack'||o.kind==='warningBeacon'||o.kind==='brokenPipe'&&g.map.key==='tunnel');
  if(o.kind==='lamp'||o.kind==='burningBarrel')return false;
  if(o.kind==='wreckedCar')return g.map.id===7&&!o.id.endsWith('-0');
  if(o.z<0&&g.map.id<=6)return ['forklift','ticketBooth','platformSign','bench','exitSign','workbench','engineCrane','generator','marketSign'].includes(o.kind);
  return true;
 }).map(o=>{
  if(!o.anchorTerrainId||o.kind!=='warningBeacon')return o;
  const site=keep.get(o.anchorTerrainId);
  if(site.kind==='castingShed')return {...o,h:site.h+44};
  if(site.kind==='quarantineFilter')return {...o,z:site.z-site.d*.5+35,h:site.h*.68+12};
  return o;
 });
}
function buildingShadows(r){
 if(r.graphics?.shadows===false)return;
 const g=r.game,s=g.scene,{soft,dusk,night}=skyFrame(g);
 const reach=(1-soft*.63)*(s.theme.indoor?.46:1)*(1+dusk*1.18)*(1-night*.4);
 for(const o of g.covers)shadow(o,1);
 if(r.graphics.motion!==false)for(const f of s.collapses){
  const fade=clamp01((g.time-f.born-.08)/.82);
  if(fade>=1)continue;
  r.ctx.save();r.ctx.globalAlpha*=1-fade*fade;
  shadow(f.building,1-fade);r.ctx.restore();
 }
 function shadow(o,height){
  if(!o.terrainSolid||isPit(o)||!sharp(r,o.x,o.z,o.w/2+190,205,o.d/2+144))return;
  const {x,z,w,d,h}=o,l=x-w/2,a=x+w/2,t=z-d/2,b=z+d/2;
  const loose=looseFooting(o),q=r.graphics.scene??2,factor=loose?.6:1;
  const dx=h*.44*reach*factor*height,dz=h*.39*reach*factor*height;
  const id=artSeed(o),cut=Math.min(w*.13,d*.19);
  // Separate penumbra, cast shadow and short contact occlusion. Keep the
  // bottom anchored even as cloud cover and sun elevation shift.
  for(let j=q>0?2:1;j>=0;j--){
   const u=dx+j*4,v=dz+j*4;
   const path=[[l,t+5],[a-10,t],[a+u-cut,t+v],[a+u,t+v+cut]];
   const steps=loose?8:3;
   for(let i=1;i<=steps;i++){
    const f=loose?.45+.55*noise(i,id):1;
    path.push([a+u*f,t+v+cut+i*(d-2*cut)/steps]);
   }
   path.push([a+u-cut,b+v]);
   if(loose)for(let i=1;i<=10;i++)path.push([a+u-cut-i*(w-2*cut)/11,b+v*(.24+.76*noise(id,i))]);
   else if(o.kind==='canalLockhouse'||o.kind==='castingShed')path.push([x+u+w*.19,b+v],[x+u,b+v+9*reach],[x+u-w*.19,b+v]);
   path.push([l+u+cut,b+v],[l,b-6]);
   face(r,path,j===2?'#0c181d11':j===1?'#0b171c1c':'#101b2137');
  }
  const lip=loose?5:10;
  face(r,[[l-4,t+6],[a+5,t+7],[a+8,b-8],[a-1,b+lip],[l+6,b+lip],[l-5,b-5]],'#10202643');
  if(!loose){
   line(r,l+6,b+3,a-4,b+3,'#0f191db0',6);
   line(r,l-1,t+14,l-1,b-2,'#1a21234a',4);
  }
 }
}
function scars(r){
 const s=r.game.scene,q=quality(r);
 for(const o of s.ruins){
  if(!sharp(r,o.x,o.z,o.w+32,70,o.d+34))continue;
  const wood=o.type==='crate',wall=o.type==='terrain';
  patch(r,o.x,o.z,o.w*.59,o.d*.61,'#352b2870',o.seed);
  if(wall){
   floor(r,o.x,o.z,o.w-9,o.d-12,'#48423c70','#252f2f9c');
   for(const side of [-1,1])for(let j=0;j<6;j++)floor(r,o.x+side*(o.w*.5-11),o.z+o.d*(j/6-.42),13,o.d*.14,'#695f50');
  }
  for(let i=0;i<(wall?16:6)*(q?2:1);i++){
   const x=o.x+o.w*(noise(i,o.seed)-.5),z=o.z+o.d*(noise(o.seed,i)-.5);
   if(wood){
    line(r,x-10,z+4,x+3,z-7,'#392d24',7);line(r,x-9,z+3,x+3,z-8,'#bb945f',4);
   }else fleck(r,x,z,wall?6+noise(i,o.seed+38)*17:12,i%2?'#6d5b43':'#78684e','#b49f77',i);
  }
  if(wall)drawRubble(r,o,q);
 }
}
function shimmer(r,x,z,h,n,t,scale=1,hot=false){
 const cycle=(t*.73+noise(99,n))%1,P=pixels(r,x,z,h),s=scale;
 for(let j=0;j<5;j++){
  const v=(cycle+j*.2)%1,u=Math.sin(n+v*5)*4*v+9*v*v,alpha=Math.floor(58*(1-v)).toString(16).padStart(2,'0'),d=(4+v*10)*s;
  P.rect((u-4)*s,-v*39*s,d,d*.78,(hot?'#202223':'#c1d2c5')+alpha);
  P.rect((u-7)*s,-v*42*s+3,d*.73,d*.91,(hot?'#312927':'#e6e8d8')+alpha);
 }
}
function spark(r,x,z,h,time,id){
 const {wire,pt,s}=pixels(r,x,z,h);
 for(let i=0;i<6;i++){
  const f=(time*3+noise(i,id))%1,dx=(noise(id,i)-.5)*40;
  const y=u=>u*u*46-(11+noise(i,34)*23)*u;
  sparkLight(r,'fixtureLight',pt(dx*f,y(f)),pt(dx*(f+.14),y(f+.14)),s,1-f,i);
  wire(dx*f,y(f),dx*(f+.14),y(f+.14),i%2?'#e39a4f':'#fff2b4',1.8);
 }
}
function wet(r,data,q,t){
 const g=r.game;
 const sky=skyFrame(g);
 if(!sky.wet||!r.graphics.weather)return;
 r.ctx.save();r.ctx.globalAlpha=sky.wet;
 const points=g.scene.theme.indoor?g.scene.leaks:data.loose;
 for(const {x,z} of points){
  if(!sharp(r,x,z,130,310))continue;
  const n=artSeed({x,z});
  patch(r,x,z,93,47,'#8db4b820',n);patch(r,x+17,z,46,28,'#9dbebe20',n+23);
  line(r,x-38,z,x-25,z,'#b6d5d453',2);
  if(!q)continue;
  r.ctx.globalAlpha=sky.rain;
  for(let i=0;i<(g.scene.theme.indoor?5:2);i++){
   const v=(t*(.85+noise(n,i)*.8)+noise(i,n))%1,u=x+noise(i+4,n)*56-28,a=z+noise(i,n+93)*44-22;
   if(v>.72){
    const k=(v-.72)/.28;
    for(let s of [-1,1]){
     line(r,u-10*k,a+s*k*7,u+10*k,a+s*k*7,'#c9ebf07e',1.4);
     line(r,u+s*12*k,a-3*k,u+s*12*k,a+3*k,'#c9ebef7d',1.5);
    }
   }else if(g.scene.theme.indoor&&v>.14){
    const hh=214*(1-v/.72);
    line(r,u,a,u,a,'#b0e6ed91',2,hh,hh+11);
   }
  }
  r.ctx.globalAlpha=sky.wet;
 }
 r.ctx.restore();
}
export function drawSceneGround(r){
 if(!r.game.scene||r.game.training||!r.graphics)return;
 const g=r.game,s=g.scene,q=quality(r),data=props(g),t=motion(r)||0;
 buildingShadows(r);scars(r);wet(r,data,q,t);
 for(let j=0;j<data.tufts.length;j++){
  if(q===0&&j%5>=2||q===1&&j%4===3)continue;
  const {x,z,k,key}=data.tufts[j];
  if(!sharp(r,x,z,62,45))continue;
  const flat=clamp01(((s.wornGrass.get(key)||0)-g.time)/2);
  const lean=2+Math.sin(k+1.8*t+x*.003)*3+flat*9+Math.sin(t*.31)*2;
  const dry=g.map.id===12||g.map.id===10||skyFrame(g).sand>noise(k,114);
  for(let i=0;i<(q?7:4);i++){
   const xx=x+i*4,zz=z+noise(i,k)*15,y=(8+noise(k,i)*15)*(1-.82*flat);
   line(r,xx,zz,xx+lean+i*1.7-6,zz,dry?'#6b593e':'#40503f',3,0,y);
   if(i%2)line(r,xx+1,zz,xx+lean+i*1.7-4,zz,dry?'#b99860':'#849057',2,2,y+3);
  }
 }
 if(q>0&&t)for(const [i,a] of data.loose.entries()){
  if(q===1&&i%2||!sharp(r,a.x,a.z,216,52))continue;
  const phase=(t*.09+noise(a.k,9))%1,x=a.x+Math.sin(phase*6.28)*151,z=a.z+Math.sin(t*.94+a.k)*32,y=Math.max(0,Math.sin(phase*13))*12;
  const {rect:R}=pixels(r,x,z,y);
  R(-4,0,12,4,s.theme.indoor?'#ded5b586':'#b2a78768');R(-4,-3,Math.max(1,4+Math.sin(t*5+a.k)*4),4,'#fbedd467');
 }
 if(g.coalition)gateMarks(r);
 if(g.map.id===11||g.map.id===10)signalPosts(r);
}
function signalPosts(r){
 const canal=r.game.map.id===11,x=canal?3600:3550,z=canal?660:1640;
 if(!sharp(r,x,z,721,75,380))return;
 for(const s of [-1,1])for(const u of [-1,1]){
  const xx=x+s*(canal?305:406),zz=z+u*(canal?270:180);
  const {panel:B,rect:R}=pixels(r,xx,zz);
  B(-13,-7,26,11,'#4b5043');R(-7,-5,14,5,canal?'#c3dda6':'#dd9658');
  if(quality(r)>0)light(r,xx,zz,3,33,canal?'#c1d89e':'#dda350');
 }
}
function gateMarks(r){
 const g=r.game,s=g.scene,t=motion(r)||0,q=quality(r),wait=g.state.nextMonster-g.time;
 if(!g.map.hordeEntries)return;
 const fronts=['east','north','south'];
 for(const a of g.map.hordeEntries){
  const {x,z,side}=a;
  if(!sharp(r,x,z,410,178,345))continue;
  const E=side==='east',N=side==='north',D=E?0:N?1:-1;
  const start=g.state.waves??0,frontCount=g.time+Math.max(0,wait)>=HORDE_RULES.THIRD_FRONT_AT?3:g.time+Math.max(0,wait)>=HORDE_RULES.SECOND_FRONT_AT?2:1;
  const pending=wait<2.5&&wait>=0&&((fronts.indexOf(side)-start%3+3)%3)<frontCount;
  const alarm=pending||s.phase===5&&E&&z===2100;
  const v=alarm&&(!t||Math.sin(t*11)>-.36)?'#fb7648':s.phase>=2?'#bb6141':'#b69958';
  const Q=pixels(r,x+(E?187:0),z-D*162),{rect:R,panel:B,wire:L,poly:G}=Q;
  if(E){
   for(let j=-1;j<=1;j+=2){
    B(-19,j*101-42,44,79,'#524743','#98846b');
    for(let u=0;u<4;u++)R(-11,j*101-33+15*u,29,6,u%2?INK:'#d09353');
   }
   L(1,-68,14,-35,'#9e795a',12);L(3,65,-7,34,'#473d36',17);
  }else if(N){
   for(const s of [-1,1]){
    G([[s*53,-23],[s*84,-41],[s*160,-47],[s*169,8],[s*41,4]],'#504c42',INK);
    for(let i=0;i<4;i++)L(s*(69+i*25),-23,s*(66+i*23),-48-i*3,'#272c2a',3);
    R(s*121-11,-29,22,9,'#ae8c65');
   }
  }else{
   for(const s of [-1,1]){
    B(s*117-29,-20,58,45,'#546463');B(s*117-20,-15,40,31,'#344241');
    R(s*117-24,-22,48,6,'#9a8b64');
    for(let i=0;i<4;i++)R(s*117-15+i*9,-9,4,23,INK);
   }
  }
  for(const u of [-1,1]){
   const xx=x+(E?168:u*153),zz=z+(E?u*142:-D*149);
   const P=pixels(r,xx,zz);
   P.panel(-13,-12,26,16,sh);P.rect(-8,-11,16,8,v);
   if(alarm){
    light(r,xx,zz,11,66,v,6);
    if(q>0&&t)shimmer(r,xx,zz,7,u*47,t,2.3,true);
   }
  }
 }
}


const poleMount={coolingBank:.43,quarantineFilter:.62,engineBlock:.54,machine:.56,cargoStack:.48,castingShed:.7,canalLockhouse:.7};
function pole(r,a,t,q,site){
 const {x,z,h,side}=a;
 if(!sharp(r,x,z,87,214))return;
 const g=r.game,s=g.scene,roof=!!a.anchor,sign=a.kind==='sign';
 const v=roof&&site?Math.min(h-32,site.h*(poleMount[site.kind]||1)):0,base=a.broken;
 if(base&&roof)return;
 const mount=base?30:h;
 const {wire:L,rect:R,panel:B}=pixels(r,x,z,mount);
 const length=mount-v;
 R(-4,-5,9,length+6,INK);R(-2,-5,4,length,'#6b756d');R(-2,0,2,length,'#9a9e85');
 R(-8,length-8,18,11,INK);
 if(base){
  L(-3,-3,18,6,'#6f7569',6);
  if(t&&g.time-a.brokenAt<.8&&q)spark(r,x,z,28,t,a.seed);
  return;
 }
 if(sign){
  const size=roof?75:109;
  B(-size/2,-15,size,31,'#314746',s.theme.trim,sh,3);
  const text=roof?a.label:s.theme.sign;
  stamp(r,x,z,h,text,s.theme.light,15);
  if(q)for(const u of [-1,1])R(u*(size/2-6)-1,-11,3,3,white);
 }else{
  const hot=s.phase>=4||s.phase===1&&a.seed%2===0;
  const blackout=s.phase===2&&a.seed%3!==1||s.phase===3;
  const lit=!blackout&&(!t||a.seed%3!==0||Math.sin(t*3+a.seed)*Math.cos(t*11+a.seed)<.9);
  const c=hot?danger:s.theme.indoor?s.theme.light:amber;
  const len=roof?14:25;
  L(0,2,side*len,-10,INK,7);L(-1,1,side*len,-11,'#82928b',3);
  B(side*len-17,-14,34,15,steel);
  R(side*len-11,-5,22,5,lit?c:sh);
  if(lit&&q)light(r,x+side*len,z,h+4,20+(s.darkness+s.sunset)*50,c,4);
  if(!lit&&t&&q===2&&!blackout)spark(r,x,z,h,t,a.seed);
 }
}
// Obstacles stay intact under a cutaway. Small fixtures use the same occlusion decision.
export function animateSite(r,o){
 if(!r.game?.scene||r.game.training||!r.graphics||!o.terrainSolid||!sharp(r,o.x,o.z,o.w/2+100,o.h+124,o.d*.5+40))return;
 const q=quality(r),s=r.game.scene,t=motion(r)||0;
 const {x,z,w,d,h,kind}=o,b=z+d/2;
 const poleData=props(r.game).roofs.get(o.id);
 if(poleData&&!r.cutaways?.get(o)?.size)pole(r,poleData,t,q,o);
 if(o.structureHP===0||o.structureHP>0&&o.structureHP<=o.structureMax*.22){
  if(q&&t&&r.graphics.smoke)shimmer(r,x+(o.fracture?.u??0)*w,b,h*.48,artSeed(o),t,1.3,true);
  return;
 }
 if(kind==='blastFurnace'){
  for(const j of [-1,0,1]){
   const u=x+j*w*.275;
   light(r,u,b,24,43+Math.sin(t*9+j)*6,'#f5823b',10,'fireLight');
   const p=r.project(u,b,24);fireLight(r,p,31*p.scale,.63,t+j);
   if(q&&t&&r.graphics.smoke)shimmer(r,u,z,h-7,artSeed(o)+j,t,1.5,true);
  }
 }
 if(!q||!t)return;
 if(o.weathering>.45&&r.graphics.smoke)shimmer(r,x+w*.24,z-d*.19,h,artSeed(o),t,1.6,true);
 if(s.phase>=3&&(kind==='quarantineFilter'||kind==='brokenWall')){
  const u=x+w*.24;light(r,u,b,h*.58,74+7*Math.sin(8*t),danger,8,'fireLight');
  const p=r.project(u,b,h*.58);fireLight(r,p,38*p.scale,.65,t);
  if(r.graphics.smoke)shimmer(r,u,b,h*.6,874,t,3,true);
  if(q===2&&Math.sin(t*4)>.65)spark(r,u,b,h*.63,t,x);
 }
 if(r.graphics.smoke&&['engineBlock','coolingBank','quarantineFilter','machine'].includes(kind)){
  const f=(t+11*noise(o.x,o.z))%7.5;
  if(f<2.9){
   const c=r.ctx;c.save();c.globalAlpha=Math.min(1,f*3,2.9-f);
   shimmer(r,x+w*.21,z,h,50,t,2.45);c.restore();
  }
 }
 if(kind==='tunnelWall'&&Math.sin(t*3.4+x)>.963)spark(r,x+202,b,h*.72,t,z);
 if(kind==='engineBlock'||kind==='coolingBank'||kind==='quarantineFilter'){
  const n=w>=580?4:3;
  const u=kind==='engineBlock'?x-w*.225:kind==='quarantineFilter'&&n===4?x-(w-32)/8:x,v=kind==='engineBlock'?z-24:z;
  const radius=kind==='engineBlock'?Math.min(26,w*.14,d*.16):kind==='quarantineFilter'?Math.min(46,d*.19):26;
  for(let i=0;i<4;i++){
   const a=t*1.8+i*Math.PI/2;
   line(r,u+Math.cos(a)*6,v+Math.sin(a)*6,u+Math.cos(a)*radius,v+Math.sin(a)*radius,'#adb7959c',5,h+6);
  }
 }
}
export function towerStage(r,o){
 if(!r.game.scene||r.game.training||!r.graphics)return;
 const {x,z,hp,maxHp}=o,s=r.game.scene,q=quality(r),t=motion(r)||0;
 const f=clamp01(hp/maxHp),pal=f<=.25?'#fc744d':f<=.5?'#e6994f':f<=.75?'#efc457':'#91d19d';
 const P=pixels(r,x,z+19);
 if(f===0){
  for(let j=0;j<13;j++)fleck(r,x+noise(j,21)*187-87,z+noise(87,j)*68-14,9+noise(j,1)*16,'#3d4035','#807560',j);
  if(q&&r.graphics.smoke)shimmer(r,x+34,z,43,73,t,3,true);
  return;
 }
 for(const side of [-1,1]){
  cable(r,x+side*12,z, x+side*71,z+18,184,13,17,'#182628',3);
  cable(r,x+side*13,z,x+side*50,z+21,116,19,10,'#374640',2);
  P.panel(side*59-11,-48,22,41,'#4d6155','#a3ab88','#374340');
  P.rect(side*59-8,-41,16,5,pal);
  for(let i=0;i<4;i++)P.rect(side*59-6,-21-i*4,12,2,'#253b3b');
 }
 for(let j=0;j<4;j++){
  const v=65+j*39;
  P.rect(-8,-v,16,9,INK);
  P.rect(-6,-v+2,12,5,j<Math.ceil(f*4)?pal:'#464d49');
 }
 const a=t*1.58;
 const head=pixels(r,x,z,225);
 if(q>0){
  head.wire(-Math.cos(a)*38,-3,Math.cos(a)*38,3,'#324643',5);
  head.rect(Math.cos(a)*38-3,0,8,5,pal);
  if(!t||Math.cos(t*(f<.3?10:4))>.42)light(r,x,z,244,45,pal,5);
  if(r.graphics.smoke&&f<.5)shimmer(r,x-19,z,75,113,t,f<.25?3:1.4,true);
  if(f<.25&&t&&Math.sin(7*t)>.15)spark(r,x+23,z,100,t,71);
 }
 if(s.phase&&r.scale>.43){
  const p=r.project(x,z,313),c=r.ctx;
  c.save();c.textAlign='center';c.textBaseline='middle';c.font='bold 12px "Microsoft YaHei",sans-serif';
  r.rect(p.x-38,p.y-13,76,18,'#18282df0');
  c.fillStyle=s.phase>2?'#ffd68e':'#ece0bd';
  c.fillText(stageLabels[s.phase],r.snap(p.x),r.snap(p.y-4));c.restore();
 }
}
export function drawFittings(r,near){
 if(!r.game?.scene||!r.graphics||r.game.training)return;
 const q=quality(r),t=motion(r)||0,data=props(r.game);
 for(const a of data.border){
  if((a.side<0)!==near)continue;
  // Near-edge poles are deliberately short and translucent when a visible unit crosses the lip.
  if(near){
   const c=r.ctx;c.save();c.globalAlpha=.47;
   pole(r,a,t,q);c.restore();
  }else pole(r,a,t,q);
 }
 if(!near||r.graphics.motion===false)return;
 if(r.graphics.smoke)for(const o of r.game.scene.ruins){
  if(o.type==='terrain')continue; // Built structures have their own multi-stage cloud.
  const age=r.game.time-o.born;
  if(age<0||age>.62||!sharp(r,o.x,o.z,o.w+100,158,o.d+64))continue;
  const c=r.ctx;c.save();
  for(let j=0;j<2+q;j++){
   const f=age/.62-.16*noise(j,o.seed);
   if(f<0||f>=1)continue;
   const n=noise(o.seed,11+j),d=(12+f*20)*(.8+n*.48);
   const x=o.x+(noise(j+6,o.seed)-.5)*(o.w+105*f);
   const z=o.z+(noise(j+3,o.seed)-.5)*(o.d+73*f);
   const {rect}=pixels(r,x,z,4+d*.5+f*26);
   c.globalAlpha=.47*clamp01(f*11)*(1-f)**1.45;
   rect(-d,-d*.36,d*2,d*.72,'#8a7e72');rect(-d*.65,-d*.59,d*1.34,d,'#baa891');
   rect(-d*.44,-d*.72,d*.9,d*.26,'#d0c0a2');
  }
  c.restore();
 }
 for(const a of r.game.scene.pieces){
  const dt=r.game.time-a.born;
  if(dt>a.life||dt<0)continue;
  const x=a.x+a.vx*dt,z=a.z+a.vz*dt,h=Math.max(0,a.h+dt*(a.vh-350*dt));
  const p=pixels(r,x,z,h);
  const v=a.size*Math.min(1,(a.life-dt)*6);
  p.rect(-v*.5,-v*.5,v,v*.75,INK);p.rect(-v*.5,-v*.5,v*.82,v*.58,a.color);
 }
}

