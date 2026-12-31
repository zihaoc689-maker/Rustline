import {LEV_VENTS,levHullX,levHeight} from './leviathan-layout.js';
import {leviathanFlame} from './leviathan-wreck.js';
import {fireLight} from './battle-lighting.js';

// Live wear is purely visual. Recalculate from HP even when loading a replay,
// repairing in place or reversing a turret. Destruction owns separate layers.
export function leviathanWear(v){
 const hp=v.hp/v.maxHp;
 if(!(hp>0)||v.destroyed||v.state==='death')return 0;
 return hp<.10?5:hp<.25?4:hp<.35?3:hp<=.50?2:hp<=.75?1:0;
}

const soot='#231e1d',coal='#131318',iron='#454248',black='#0c0e12',ash='#89837a';
const snap=x=>Math.round(x/4)*4;
const hash=(i,n)=>((Math.imul(i*27103+n,0x9e3779b9)>>>0)%16381)/16381;
function box(c,x,y,w,h,col){
 c.fillStyle=col;
 c.fillRect(snap(x),snap(y),Math.max(4,snap(w)),Math.max(4,snap(h)));
}
function gouge(c,x,y,w,h,col){
 const n=Math.max(1,Math.ceil(Math.max(Math.abs(w),Math.abs(h))/4));
 for(let k=0;k<=n;k++)box(c,x+w*k/n,y+h*k/n,4,4,col);
}
function blast(c,x,y,w,h,seed){
 for(let j=0;j<4;j++){
  c.fillStyle=['#2b211c19','#2119142e','#221b1961','#171718ad'][j];
  const scale=1-.206*j,d=Math.ceil(h*scale/4);
  for(let i=-d;i<=d;i++){
   const radius=w*scale*Math.sqrt(1-(i/(d+.25))**2);
   const l=radius*(.82+.28*hash(i+seed,11)),r=radius*(.82+.28*hash(i-seed,27));
   c.fillRect(snap(x-l),snap(y)+i*4,snap(l+r),4);
  }
 }
}
function impact(c,x,y,r,hot=false){
 const seed=x+y;
 blast(c,x,y,r*2.25,r*1.6,seed);
 const count=r>17?8:4;
 for(let j=0;j<count;j++){
  const angle=seed+j*2.41,extent=r*(1.24+.91*hash(j,seed));
  const dx=extent*Math.cos(angle),dy=extent*.68*Math.sin(angle);
  gouge(c,x,y,dx,dy,coal);
  gouge(c,x+dx,y+dy,dx*.4-dy*.52,dy*.18+dx*.22,soot);
 }
 for(let j=0;j<10;j++){
  const dx=r*Math.cos(j*.629),dy=r*.7*Math.sin(j*.629);
  box(c,x+dx*.90-r*.38,y+dy-4,r*.76,r*.58,j<4?'#c7ae8e':j%2?iron:'#51433b');
 }
 box(c,x-r,y-r*.36,2*r,r*.78,black);
 box(c,x-r*.62,y-r*.66,r*1.25,r*1.32,black);
 gouge(c,x-r*.62,y+r*.16,r*.76,r*.21,hot?'#fc6f22':'#57402e');
 if(hot){
  box(c,x-r*.52,y-6,r*.6,6,'#c0441c');
  box(c,x+r*.65,y-r*.2,4,6,'#faa32b');
  box(c,x-r*.44,y+3,6,5,'#ffd668');
 }
}
function scrape(c,x,y,span){
 gouge(c,x,y,span,-span*.35,'#f4ddbb');
 gouge(c,x,y-5,span,-span*.35,'#473c35');
 gouge(c,x+span*.3,y+8,span*.52,-span*.18,'#554c41');
 box(c,x-6,y-2,11,7,'#322e2e');
}
// Torn side skirt. Deep recess, angled braces, hydraulic lines, sheared
// hinge and a strip of armour folded out at the lower corner.
function exposed(c,x,y,hot){
 blast(c,x+64,y+38,139,69,x);
 for(let i=0;i<18;i++){
  const l=i<5?23-i*4:i%3*4,r=i>11?134-(i-11)*4:132-i%4*4;
  box(c,x+l-6,y+i*4,r-l+14,4,'#615240');
  box(c,x+l,y+i*4,r-l,4,black);
 }
 for(let i=0;i<5;i++){
  const X=x+17+21*i,Y=y+15-2*(i%3);
  box(c,X,Y,13,52,iron);box(c,X,Y,5,52,ash);
  box(c,X-4,Y+5,21,10,coal);box(c,X-4,Y+35,19,7,'#312c27');
  box(c,X+2,Y+48,9,5,hot?'#fc9c3f':'#774329');
 }
 for(let j=0;j<2;j++){
  const Y=y+23+j*7;
  gouge(c,x+23,Y,27,11,black);gouge(c,x+50,Y+11,60,-17,black);
  gouge(c,x+23,Y,27,11,j?'#8c4a2e':'#bb835b');
  gouge(c,x+50,Y+11,60,-17,j?'#8c4a2e':'#bb835b');
 }
 for(let i=0;i<6;i++){
  const X=x+98+i*4;
  box(c,X,y+39-i*4,8,24+i*4,soot);
  box(c,X+4,y+39-i*4,4,19+i*4,'#947559');
  box(c,X+4,y+39-i*4,5,4,'#f6d6a1');
 }
 box(c,x+12,y+54,20,12,'#a5805d');box(c,x+15,y+56,9,4,black);
}
function damagedGrille(c,heat){
 blast(c,1828,511,169,92,827);
 box(c,1754,489,168,65,black);
 for(let i=0;i<8;i++){
  const x=1763+i*19;
  box(c,x,491,12,61,i%2?'#423332':iron);box(c,x,493,4,49,'#846c57');
  box(c,x+6,514-i%3*5,8,27,heat?'#a93712':'#362527');
  if(heat)box(c,x+7,526-i%2*8,4,15,'#ffae38');
 }
 // Warped fins curl around a hole in the radiator.
 for(let i=0;i<5;i++){
  const y=489+i*13,span=[78,39,18,45,69][i];
  box(c,1750,y-2,span,9,coal);box(c,1750,y,span,4,'#ae916f');
  gouge(c,1748+span,y-4,17,(i-2)*6,'#675449');
  box(c,1876+i%2*12,y-2,48-i%2*12,8,coal);
  box(c,1876+i%2*12,y,48-i%2*12,4,'#92704f');
 }
}
function body(c,n){
 for(const [x,y,r] of [[378,512,15],[433,539,9],[1319,524,15],[1987,522,10],[843,446,9]])impact(c,x,y,r);
 for(const [x,y,w] of [[509,547,76],[1039,513,58],[149,516,42],[1450,540,52],[1236,450,40]])scrape(c,x,y,w);
 if(n>=2){
  exposed(c,681,488,n>=4);impact(c,1074,540,24);impact(c,1950,499,23);
  gouge(c,1057,384,22,-16,'#e6f3f3');gouge(c,1068,375,12,16,'#cdf2f5');
  for(let j=0;j<3;j++)impact(c,1211+j*16,533-j*13,8);
  blast(c,1849,500,167,99,61);
  blast(c,1783,573,139,85,44);
 }
 if(n>=3){
  damagedGrille(c,n>=4);
  exposed(c,1391,487,true);
  impact(c,371,530,21);impact(c,871,516,17);impact(c,574,513,19);
  box(c,1047,370,41,21,black);box(c,1045,371,29,5,'#4b4446');
  blast(c,510,557,188,96,952);
  blast(c,1393,574,122,87,6);
 }
 if(n>=4){
  blast(c,1479,496,179,102,48);blast(c,1808,478,228,138,569);
  impact(c,684,532,18,true);impact(c,1583,521,30,true);
  impact(c,1137,442,23);impact(c,301,512,16);
  blast(c,1801,594,215,83,33);
  scrape(c,835,545,85);
 }
 if(n>=5){
  blast(c,411,498,214,106,38);
  exposed(c,324,491,true);
  impact(c,969,506,31,true);impact(c,1324,465,24,true);
  blast(c,1634,494,200,99,382);
  impact(c,2003,544,17);
  blast(c,414,586,196,75,16);
  blast(c,760,571,88,66,24);
  blast(c,1535,573,234,85,38);
  for(const x of [1109,1003]){
   box(c,x,369,38,23,'#10131a');box(c,x,386,22,4,'#bd5a22');
  }
 }
}
function turret(c,n){
 impact(c,1347,250,15);scrape(c,1049,279,40);scrape(c,1520,268,74);
 if(n>=2){
  impact(c,978,302,20);impact(c,1316,287,17);
  blast(c,1516,242,125,83,135);
 }
 if(n>=3){
  impact(c,1078,232,26);impact(c,1352,264,33,n>=4);
  blast(c,1426,240,174,115,132);
  gouge(c,1199,264,24,35,black);gouge(c,1223,299,34,26,black);
 }
 if(n>=4){
  impact(c,1461,248,16,true);impact(c,1552,250,18);
  blast(c,925,266,109,75,214);
 }
 if(n>=5){
  impact(c,960,242,34);
  blast(c,1178,259,160,91,120);
  impact(c,1195,267,27,true);
  impact(c,1508,271,26);
 }
}

// Mask the static overlay at the native art resolution. The source alpha
// clips every mark to its own moving part. No state enters the simulation.
const layers=new WeakMap();
export function paintWear(c,part,stage,type,x=0,y=0){
 if(!stage)return;
 const {pic}=part;
 let list=layers.get(pic);
 if(!list){list=[];layers.set(pic,list);}
 if(!list[stage]){
  // Only cache the visible body strip. The thin film of soot crosses the
  // rotating wheels without replacing their artwork or phase.
  const top=type==='hull'?346:part.y,height=type==='hull'?337:pic.height;
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(pic.width,height):document.createElement('canvas');
  canvas.width=pic.width;canvas.height=height;
  const p=canvas.getContext('2d');
  p.translate(-part.x,-top);
  if(stage>=2){
   p.fillStyle=['','','#42271c19','#331e1a42','#2b1e1b73','#231915a0'][stage];
   p.fillRect(part.x,top,pic.width,height);
  }
  if(type==='hull')body(p,stage);
  else if(type==='main')turret(p,stage);
  else if(type==='tube'){
   blast(p,part.x+pic.width-25,top+pic.height*.5,193,58,top);
   scrape(p,part.x+pic.width*.4,top+pic.height*.58,46);
  }else if(type==='side'){
   impact(p,part.x+pic.width*.60,part.y+pic.height*.63,stage>=4?14:9);
   if(stage>=4)blast(p,part.x+pic.width*.52,part.y+pic.height*.76,pic.width*.6,pic.height*.63,874);
  }
  p.globalCompositeOperation='destination-in';p.drawImage(pic,part.x,part.y);
  list[stage]={canvas,top};
 }
 const layer=list[stage];
 c.drawImage(layer.canvas,part.x-x,layer.top-y);
}

// Flames are attached to material; drifting smoke lives in engine effects.
export function paintVentFires(r,v,stage){
 if(stage<4&&!v.faults?.engine)return;
 const reduced=r.massBattle||r.detailDrop>0||r.graphics?.motion===false;
 const time=r.graphics?.motion===false?0:r.game.time;
 const c=r.ctx,count=stage<4?1:stage===4?2:3;
 for(let i=0;i<count;i++){
  const [px,py]=LEV_VENTS[i],base=r.project(levHullX(v,px),v.z,levHeight(py));
  const phase=time+i*.43+(v.id%29)*.179;
  const scale=base.scale*(stage===5?1.17:1)*(i===0?1:i===1?.67:.81);
  const w=(58+6*Math.cos(phase*9))*scale,h=(82+11*Math.sin(phase*12))*scale;
  c.drawImage(leviathanFlame(phase),base.x-w*.54,base.y-h*.91,w,h);
  if(!reduced&&base.scale>.50){
   for(let k=0;k<6;k++){
    const age=(phase*(.88+.07*(k%3))+k*.22)%1;
    const x=base.x+w*((k-2.5)*.11+.18*Math.sin(phase*3+age*7+k)*age);
    c.fillStyle=k%2?'#ff9b29':'#ffdc63';
    c.fillRect(Math.round(x),Math.round(base.y-(.43+age*.94)*h),Math.max(1,2*base.scale),3*base.scale);
   }
  }
  fireLight(r,base,42*scale,.82,phase);
 }
}
