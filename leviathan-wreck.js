import {levHeight,levHullX,LEV_FAILURES,LEV_EJECT,levBurst} from './leviathan-layout.js';
import {fireLight} from './battle-lighting.js';

// The renderer samples elapsed time, not frame steps. Particles, ejected
// objects and all of their shadows remain stable when a replay is scrubbed.
const clamp=t=>Math.min(1,Math.max(0,t)),wave=Math.PI*2;
const hash=(i,n)=>((Math.imul(Math.imul(i+17,0x9e3779b9)^(n*413),0x85ebca6b)>>>0)%16381)/16381;
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
function oval(c,x,y,w,h,color){
 for(let i=-h;i<=h;i++){
  const r=Math.ceil(w*Math.sqrt(1-(i/(h+.5))**2));
  rect(c,x-r,y+i,2*r,1,color);
 }
}
function stamp(w,h,paint){
 const img=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
 img.width=w;img.height=h;paint(img.getContext('2d'));return img;
}
function split(c,x,y,size,seed){
 c.save();c.translate(x,y);c.scale(size,size);
 oval(c,0,0,16,9,'#241c18aa');
 for(let j=0;j<18;j++){
  const a=j*2.4+seed,d=5+10*hash(j,seed+4);
  const q=Math.cos(a)*d,s=Math.sin(a)*d*.67;
  rect(c,q-4,s-2,8,4,j%2?'#261d17':'#292625');
  rect(c,q-2,s,6,1,j%4?'#645446':'#ba7642');
  for(let k=2;k<8;k++)rect(c,q+k*Math.cos(a),s+k*Math.sin(a),2,1,'#211e1b');
 }
 oval(c,0,0,10,6,'#100f12');
 for(let j=0;j<10;j++){
  const u=j*1.1,v=4+4*hash(j,seed);
  rect(c,Math.cos(u)*v,Math.sin(u)*v*.55,2,2,j%3?'#703f22':'#ad4f23');
 }
 c.restore();
}
// Damage is baked to transparent sprite layers, never the source PNG.
export function scarPlate(c,w,h,hull){
 c.save();c.globalCompositeOperation='source-atop';
 rect(c,0,0,w,h,'#2c211aca');
 const n=hull?620:Math.round(w*h/1450);
 for(let j=0;j<n;j++){
  const x=w*hash(j,7),y=hull?468+199*hash(j,51):h*hash(j,51);
  rect(c,x,y,5+Math.round(hash(j,44)*17),j%4+2,j%5?'#100f125e':'#a7967666');
 }
 if(hull){
  for(const [x,y,s] of [[1814,524,4.4],[438,522,2.8],[886,536,1.7],[1140,450,3.3],[1481,543,2.7],[680,476,1.5],[120,518,1.7]])split(c,x,y,s,x);
  // Exposed cables and broken radiator fins under the stripped skirt.
  for(const [x,y] of [[530,517],[974,510],[1590,504]]){
   for(let j=0;j<6;j++){
    rect(c,x+j*15,y+j%2*8,11,58-j*5,'#18191a');
    rect(c,x+j*15,y+j%2*8,3,46-j*5,'#877761');
    rect(c,x+j*15,y+j%2*8+11,11,5,'#994225');
   }
  }
  for(const [x,y] of [[350,608],[1552,588],[1948,594]]){
   oval(c,x,y,47,28,'#161519');
   oval(c,x,y,31,17,'#413a32');oval(c,x,y,19,12,'#16161a');
  }
  for(let j=0;j<13;j++)rect(c,1293+j*19,650+j%4*3,15,24,'#161416');
 }else if(w>500&&h>140){
  split(c,339,212,3.6,37);split(c,685,230,3.0,26);split(c,131,251,1.6,16);
 }
 c.restore();
}

// An analytic ballistic arc, first bounce, second contact, short skid.
export function wreckMotion(t,duration,travel,drop,height,spin){
 const a=clamp(t/duration),b=clamp((t-duration)/(.26*duration)),q=clamp((t-duration*1.26)/(.18*duration));
 const x=travel*(.81*a+.13*b+.06*q);
 const y=drop*a-height*4*a*(1-a)-height*.29*b*(1-b)-height*.08*q*(1-q);
 return {x,y,angle:spin*(.91*a+.07*b+.02*q),landed:t>=duration};
}
export function throwPart(c,p,age,i,dir){
 const main=i===8,radar=i===6,side=i===3?1:-1;
 const time=age-LEV_FAILURES[i][0];if(time<=0)return;
 const pose=main?wreckMotion(time,1.22,-dir*346,207,386,-dir*3.045):
  radar?wreckMotion(time,1.17,-dir*462,337,171,-dir*6.77):
  wreckMotion(time,.84,side*dir*301,151,156,side*dir*2.94);
 c.translate(p.x+p.scale*pose.x,p.y+p.scale*pose.y);
 c.rotate(pose.angle);c.translate(-p.x,-p.y);
}

let cells;
function sprites(){
 if(cells)return cells;
 const smoke=[],fire=[];
 for(let frame=0;frame<8;frame++){
  smoke.push(stamp(37,34,c=>{
   for(let j=0;j<7;j++){
    const a=j*2.4+frame*.63,x=18+Math.cos(a)*9,y=17+Math.sin(a)*7;
    oval(c,x,y,8,7,'#14151b');oval(c,x-1,y-2,7,6,j%2?'#383336':'#302c31');
    oval(c,x-2,y-5,5,2,'#64534c75');
   }
   oval(c,18,19,9,8,'#242329');
  }));
 }
 for(let frame=0;frame<18;frame++)fire.push(stamp(52,64,c=>{
  const phase=frame/18*wave;
  for(let y=0;y<57;y++){
   const height=y/57;
   const bend=Math.sin(phase*2-height*6)*4*height-height*4;
   const tongue=Math.sin(phase*3-height*9),left=10+3*Math.cos(phase*2-height*5),right=38+3*Math.sin(phase-height*13);
   for(let x=1;x<=50;x++){
    const q=x-bend;
    const core=1-height-Math.abs(q-26-tongue*5)/15;
    const l=.47+.14*Math.sin(phase)-height-Math.abs(q-left)/13;
    const r=.66+.15*Math.sin(phase*2)-height-Math.abs(q-right)/15;
    const heat=Math.max(core,l,r)+.085*Math.sin(x*.66+phase-height*13)+.045*Math.cos(y*.69+x*.18-phase*2);
    if(heat<=0)continue;
    rect(c,x,59-y,1,1,heat<.045?'#f43d0e80':heat<.14?'#e84311':heat<.25?'#f87714':heat<.47?'#ffbc31':heat<.71?'#fff48c':'#fffad5');
   }
  }
  for(let j=0;j<11;j++){
   const u=(frame/18+j*.163)%1;
   rect(c,9+j*3+Math.sin(u*6+j)*4,39-31*u,1+j%2,2+j%3,j%2?'#eb6d1b':'#ffc557');
  }
  oval(c,26,57,13,3,'#fff5b9');
 }));
 return cells={smoke,fire};
}

// The burning engine uses the same palette and cached flame cells as the wreck.
export function leviathanFlame(t){
 const {fire}=sprites();
 return fire[Math.floor(Math.abs(t)*17)%fire.length];
}

const scrap=[
 [304,573,92,87],[1457,575,86,84],[1557,492,152,56],[854,496,121,66],[1223,488,115,72],
 [575,423,74,19],[1006,581,146,20],[1759,491,98,66],[1415,484,63,71],
];
function scatter(r,c,v,p,age,src,reduced){
 const step=reduced?2:1,scale=p.scale;
 for(let i=0;i<LEV_FAILURES.length;i++){
  const t=age-LEV_FAILURES[i][0];if(t<0)break;
  const b=levBurst(v,i),base=r.project(b.x,b.z,b.h);
  const main=i===8,hot=clamp(1-t/3),seed=v.id*97+i*35;
  const pieces=main?11:3;
  for(let j=0;j<pieces;j+=step){
   const h=seed+j,cut=scrap[(h*7)%scrap.length],k=.135+.224*hash(h,9);
   const forward=(h%2?1:-1)*(v.direction||1);
   const flight=.55+hash(h,37)*.77,dx=forward*(87+hash(h,33)*(main?407:268)),height=65+hash(h,53)*(main?280:139);
   const pose=wreckMotion(t,flight,dx,b.h+15+hash(h,7)*73,height,(hash(h,14)-.5)*13.7);
   const x=base.x+pose.x*scale,y=base.y+pose.y*scale,size=scale*k;
   const [sx,sy,w,l]=cut;
   rect(c,x-w*size*.5,base.y+(b.h+15+hash(h,7)*73)*scale,w*size,7*size,'#0c1218a0');
   c.save();c.translate(x,y);c.rotate(pose.angle);
   c.drawImage(src,sx,sy,w,l,-w*size*.5,-l*size*.5,w*size,l*size);
   c.restore();
   if(t>flight&&t<flight+.23){
    c.save();c.globalAlpha*=1-(t-flight)/.23;
    rect(c,x-size*57,y+size*6,114*size,12*size,'#c3a68197');
    rect(c,x-size*33,y-size*20,52*size,24*size,'#cbb49486');c.restore();
   }
  }
  if(t>1.1)continue;
  c.save();c.globalAlpha*=hot;
  for(let j=0;j<(main?38:17);j+=step){
   const h=seed+j,u=t/(.34+.765*hash(h,8));if(u>=1)continue;
   const dx=(hash(h,41)-.50)*(main?950:520),lift=63+hash(h,29)*(main?280:139);
   const x=base.x+dx*u*scale,y=base.y+(u*(b.h+10)-lift*4*u*(1-u))*scale;
   c.save();c.translate(x,y);c.rotate(Math.atan2(b.h+10-4*lift*(1-2*u),dx));
   const tail=(1-u)*(19+4*(j%4))*scale;
   rect(c,-tail,-scale*2,tail,scale*4,'#ef531bb3');
   rect(c,-tail*.4,-scale,tail*.4+scale*2,scale*2,'#ffde7a');c.restore();
  }
  c.restore();
 }
}
export function burnLeviathan(r,v,p,age,src){
 const {smoke,fire}=sprites();
 const c=r.ctx,s=p.scale,smokeLevel=r.graphics?.smoke??2;
 const reduced=r.massBattle||r.detailDrop>0||s<.54;
 const lasting=clamp((16-age)/3),wind=v.direction||1;
 c.save();c.imageSmoothingEnabled=false;
 scatter(r,c,v,p,age,src,reduced);
 if(lasting>0)for(const [at,px,py,size,life] of [[0,1806,505,1.12,15],[.5,1563,558,.47,6],[1.41,641,429,.82,13],[2.04,433,511,.65,9],[2.81,1632,428,.72,10],[4.19,1045,427,1.1,9],[LEV_EJECT,1185,385,1.62,11]]){
  const t=age-at;if(t<0||t>life)continue;
  const base=r.project(levHullX(v,px),v.z,levHeight(py)),heat=clamp((life-t)/3)*lasting;
  const phase=t*1.14+px*.37;
  c.save();
  if(smokeLevel>0){
   const count=reduced||smokeLevel===1?5:10;
   for(let k=count-1;k>=0;k--){
    const u=(k/count+phase*.41)%1;if(u*2.14>t)continue;
    const twist=u*7+k;
    const x=base.x+s*wind*(u*68+22*u*Math.sin(twist)),y=base.y-u*(180+83*size)*s-19*s;
   const w=(35+u*195)*size*s;
    c.globalAlpha=heat*(1-u)**1.4*.83;
    c.drawImage(smoke[k%8],x-w/2,y-w/2,w,w*.91);
   }
  }
  c.globalAlpha=heat;
  const edge=age<7?.98:clamp(1-(age-7)/13);
  const w=(75+9*Math.cos(t*13+px))*size*s*edge,h=(98+19*Math.sin(t*7+px))*size*s*edge;
  c.drawImage(fire[Math.floor(phase*17)%18],base.x-w*.54,base.y-h*.9,w,h);
  if(!reduced){
   for(let j=0;j<8;j++){
    const u=(j*.257+t*(.88+(j%3)*.35))%1;
    const x=base.x+w*((hash(j,px)-.5)*.69+u*.37+Math.sin(phase+u*6)*u*.18);
    c.globalAlpha=heat*(1-u);
    rect(c,x,base.y-(.45+1.39*u)*h,2.7*s,(2+j%4)*s,j%3?'#ffaf3a':'#ffe297');
   }
  }
  c.restore();
  fireLight(r,base,77*size*s*edge,.75*heat,phase);
 }
 c.restore();
}
