// Destruction is a visual afterimage. The original solid leaves the simulation
// on the fatal hit; no rubble or airborne piece participates in collision.
import {noise,quality} from './scene-plan.js';
import {clamp01,inView} from './scene-draw.js';
import {billow} from './smoke-art.js';

export const FACADE_SECONDS=1.12;
const metal=new Set(['shelf','container','cargoStack','rollingStock','machine','engineBlock','blastFurnace','coolingBank']);
const tin=['#303a3d','#656f6e','#a4ada0','#aa7350'];
const brick=['#432f29','#99543e','#e49663','#6b4237'];
const stone=['#3c3936','#897d6d','#d9c7a7','#60594d'];

export function fallPhase(fall,x,age){
 const u=clamp01(x);
 const delay=.055+.32*Math.abs(u-fall.origin)+.106*noise(fall.seed,Math.floor(u*11));
 const t=clamp01((age-delay)/.47);
 const drop=t*t;
 const settle=clamp01((age-delay-.47)/.16);
 return {delay,drop,opacity:1-settle*settle*(3-2*settle)};
}

// Jagged shared seams divide the original roof texture and front into slabs.
// Roof panels descend at their full depth, walls buckle from the top down.
function seam(c,x,y0,y1,k,sign,step,amp){
 const n=Math.ceil((y1-y0)/step);
 for(let j=0;j<=n;j++){
  const i=sign>0?j:n-j;
  c.lineTo(x+Math.round((noise(k,i)-.5)*amp)*2,y0+(y1-y0)*i/n);
 }
}
export function fallingFacade(c,img,data,fall,age,shear,wallHeight){
 const {width:w,height:h,cx,cy}=data;
 const count=Math.max(4,Math.min(12,Math.ceil(fall.building.w/67)));
 const pitch=w/count,amp=Math.min(pitch*.17,13);
 for(let i=0;i<count;i++){
  const u=(i+.5)/count,k=fall.seed*71+i;
  const {drop,opacity}=fallPhase(fall,u,age);
  if(!opacity)continue;
  const split=clamp01((age-.018)*10);
  const x=pitch*i-cx,dx=(u-.5)*(split*4+drop*23)+(noise(k,5)-.5)*drop*39;
  const tilt=(noise(k,7)-.5)*drop*.36;
  const sink=wallHeight*drop*(.75+noise(k,20)*.19);
  c.save();
  c.globalAlpha*=opacity;
  c.translate(x+pitch*.5+dx,sink);
  c.rotate(tilt);
  c.translate(-x-pitch*.5,0);
  c.beginPath();
  seam(c,x,-cy,h-cy,k,1,19,amp);
  seam(c,x+pitch,-cy,h-cy,k+1,-1,19,amp);
  c.closePath();c.clip();
  c.save();
  c.scale(1,Math.max(.06,1-sink/wallHeight));
  c.drawImage(img,0,cy,w,h-cy,-cx,0,w,h-cy);
  c.restore();
  c.transform(1,0,shear,1,0,0);
  c.drawImage(img,0,0,w,cy,-cx,-cy,w,cy);
  c.restore();
 }
}

// A ballistic arc and a short, damped rebound, both evaluated from the game
// clock so pausing or skipping a frame does not move the landing point.
export function shardFlight(t,h,v){
 const gravity=680,hit=(v+Math.sqrt(v*v+2*gravity*h))/gravity;
 const after=Math.max(0,t-hit);
 const rebound=(gravity*hit-v)*.24;
 const end=2*rebound/gravity;
 const height=t<hit?h+t*(v-gravity*t*.5):after*(rebound-gravity*after*.5);
 return {height:Math.max(0,height),travel:Math.min(t,hit)+.42*Math.min(end,after),
  opacity:1-clamp01((after-end-.19)/.52)};
}

function debris(r,f,age,q){
 const o=f.building,c=r.ctx,steel=metal.has(o.kind);
 const count=Math.min(90,Math.ceil(24+o.w*.098));
 const alpha=c.globalAlpha;
 for(let i=0;i<count;i++){
  if(i%4>q+1)continue;
  const k=f.seed*101+i;
  const u=noise(k,9),v=noise(k,11),side=u>f.origin?1:-1;
  const t=age-fallPhase(f,u,age).delay-.48*noise(k,1);
  if(t<0)continue;
  const h=o.h*(.22+.81*noise(k,17));
  const {height,travel,opacity}=shardFlight(t,h,80+noise(k,6)*155);
  if(!opacity)continue;
  const x=o.x+o.w*(u-.5)+travel*(side*(39+noise(k,2)*168));
  const z=o.z+o.d*(v-.5)+travel*((v-.28)*194+30);
  const p=r.project(x,z,height),s=p.scale;
  const size=5+noise(k,4)**2*15;
  const colors=steel&&i%3?tin:i%3===1?brick:stone;
  const w=size*s*(colors===tin?1.42:1),d=w*(colors===tin?.29:.48+.33*noise(k,16));
  if(size>10&&height>2){
   c.globalAlpha=alpha*opacity*.32;c.fillStyle='#241d1b';
   c.fillRect(p.x-w*.57,p.y+s*height,w*1.14,d*.42);
  }
  c.save();
  c.globalAlpha=alpha*opacity;
  c.translate(r.snap(p.x),r.snap(p.y));c.rotate((noise(k,3)-.5)*(4+travel*26));
  c.fillStyle=colors[0];c.fillRect(-w*.54,-d*.56,w*1.08,d*1.12);
  c.fillStyle=colors[1];c.fillRect(-w*.46,-d*.44,w*.89,d*.74);
  c.fillStyle=colors[2];c.fillRect(-w*.45,-d*.44,w*.79,d*.23);
  c.fillStyle=colors[3];c.fillRect(w*.19,-d*.18,w*.25,d*.53);
  c.restore();
 }
 c.globalAlpha=alpha;
}

function dust(r,f,age,q,front){
 const o=f.building,c=r.ctx,alpha=c.globalAlpha;
 const count=Math.ceil(6+o.w/50);
 for(let i=0;i<count;i++){
  const k=f.seed*103+i+(front?427:0),u=(i+noise(k,1))/count;
  const delay=fallPhase(f,u,age).delay+(front?.38:.018)+noise(k,5)*.16;
  const t=(age-delay)/(1.48+.91*noise(k,9));
  if(t<=0||t>=1)continue;
  const grow=1-(1-t)**3,thick=clamp01(t*8)*(1-t)**1.55;
  const outward=(u-.5)*(1+noise(k,7));
  const x=o.x+o.w*(u-.5)+outward*grow*168+32*t;
  const z=o.z+o.d*(front?.38:noise(k,2)*.84-.48)+(front?1:-1)*grow*84*noise(k,3);
  const h=(front?6:o.h*.57)+grow*(24+noise(k,8)*84)+t*47;
  const p=r.project(x,z,h);
  const size=(27+(92+noise(k,4)*83)*grow)*p.scale;
  const strength=alpha*thick*(front?.81:.73);
  billow(r,p.x,p.y,size*1.15,size*(.65+noise(k,11)*.32),strength,k,true);
  if(q>0)billow(r,p.x+outward*size*.59,p.y+size*.41,size*.98,size*.46,strength*.71,k+1,true);
  if(q>1)billow(r,p.x-size*.24,p.y-size*.44,size*.65,size*.62,strength*.57,k+2,true);
 }
 c.globalAlpha=alpha;
}
export function drawCollapseEffects(r){
 if(r.graphics?.motion===false)return;
 const effects=r.game.scene?.collapses;
 if(!effects?.length)return;
 const q=Math.min(quality(r),Math.max(0,(r.graphics?.smoke??2)-(r.detailDrop||0)));
 const c=r.ctx;
 c.save();c.imageSmoothingEnabled=false;
 for(const f of effects){
  const o=f.building,age=r.game.time-f.born;
  if(age<0||!inView(r,o.x,o.z,o.w/2+330,o.d/2+265,o.h+325))continue;
  dust(r,f,age,q,false);
  debris(r,f,age,quality(r));
  dust(r,f,age,q,true);
 }
 c.restore();
}

// Low, broken silhouettes stay on the ground after the dust lifts. Bake six
// small heaps once, so old ruins cost only a few blits even in a long match.
const heaps=new Map();
function heap(index,steel){
 const key=index+(steel?3:0);
 if(heaps.has(key))return heaps.get(key);
 const canvas=new OffscreenCanvas(96,46),c=canvas.getContext('2d');
 c.fillStyle='#1f1c1aa0';
 c.beginPath();c.ellipse(48,32,43,10,0,0,Math.PI*2);c.fill();
 for(let i=0;i<27;i++){
  const k=key*39+i,dx=(noise(k,5)-.5)*71;
  const y=32+(i/27-.5)*13-noise(k,9)*(1-Math.abs(dx/37))*14;
  const w=4+noise(k,37)**2*13,h=w*(.43+.41*noise(k,39));
  const colors=steel&&i%2?tin:i%3?stone:brick;
  c.save();c.translate(48+dx,y);c.rotate((noise(k,17)-.5)*1.56);
  c.fillStyle=colors[0];c.fillRect(-w*.59,-h*.68,w*1.17,h*1.36);
  c.fillStyle=colors[1];c.fillRect(-w*.5,-h*.52,w,h*.92);
  c.fillStyle=colors[2];c.fillRect(-w*.5,-h*.52,w*.8,h*.28);
  c.restore();
  if(i===16){
   // Scorched beams, flanges and sheared bolt holes.
   c.save();c.translate(48,23);c.rotate((index-1)*.43+(noise(key,73)-.5)*.22);
   c.fillStyle='#242627';c.fillRect(-33,-4,66,10);
   c.fillStyle=steel?'#616963':'#65534a';c.fillRect(-31,-3,62,6);
   c.fillStyle='#ada486';c.fillRect(-32,-4,63,2);
   for(let x=-28;x<30;x+=10){c.fillStyle='#312e2b';c.fillRect(x,-1,3,3);}
   c.restore();
  }
 }
 const image=canvas.transferToImageBitmap?.()??canvas;
 heaps.set(key,image);
 return image;
}

export function drawRubble(r,o,q){
 if(typeof OffscreenCanvas==='undefined'||!r.ctx.drawImage)return;
 const c=r.ctx;
 const settled=r.graphics?.motion===false?1:clamp01((r.game.time-o.born-.44)/.56);
 if(!settled)return;
 const count=Math.min(q?13:6,Math.ceil(o.w*o.d/13200)+3),steel=metal.has(o.kind);
 c.save();c.globalAlpha*=settled*.91;c.imageSmoothingEnabled=false;
 for(let i=0;i<count;i++){
  const k=o.seed*19+i;
  const u=(i*.618+noise(o.seed,19))%1;
  const v=noise(k,11);
  const p=r.project(o.x+(u-.5)*o.w*.98,o.z+(v-.5)*o.d);
  const scale=p.scale*(.56+noise(k,23)*.72);
  c.save();
  c.translate(p.x,p.y);
  if(noise(k,44)<.5)c.scale(-1,1);
  c.rotate((noise(k,55)-.5)*.32);
  c.drawImage(heap(k%3,steel),-48*scale,-31*scale,96*scale,46*scale);
  c.restore();
 }
 c.restore();
}
