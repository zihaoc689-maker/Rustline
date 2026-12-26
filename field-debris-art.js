import {noise,quality} from './scene-plan.js';
import {inView,line,light,pixels,patch} from './scene-draw.js';

export function debrisBed(r){
 const g=r.game,list=g.front?.debris;
 if(!list?.length)return;
 for(const a of list){
  if(g.time<a.at||g.time>=a.until||!inView(r,a.x,a.z,a.w+55,a.d+50))continue;
  const hue=a.kind==='wreck'?'#2728286b':'#5b514765';
  const seed=Math.floor(a.x+a.z);
  const ctx=r.ctx;ctx.save();ctx.globalAlpha*=Math.min(1,(a.until-g.time)/2);
  patch(r,a.x,a.z,a.w*.63,a.d*.57,hue,seed);
  for(let i=0;i<8;i++){
   const x=a.x+(noise(i,seed)-.5)*a.w,z=a.z+(noise(seed,i)-.3)*a.d;
   const {rect:R,wire:L}=pixels(r,x,z);
   const w=6+noise(seed,i+77)*16;
   R(-w*.5,0,w+4,4,'#101917a3');
   R(-w*.5,-5,w,7,'#252a2c');R(-w*.5+2,-6,w-3,4,i%2?'#857d69':'#575753');
   if(i%3===0)L(3,-4,13,-13,'#393630',3);
  }
  ctx.restore();
 }
}
export function drawVerge(r,a){
 const g=r.game,ctx=r.ctx,dt=a.broken?g.time-a.brokenAt:0;
 const tree=a.kind==='tree',seed=a.seed,t=Math.min(1,dt/.58),drop=t*t;
 const tilt=a.lean*(drop*1.51+(t===1?0:.05*Math.sin(dt*22)));
 const {rect:R,poly:P,wire:L,p,s}=pixels(r,a.x,a.z);
 const high=quality(r)>0;
 if(!inView(r,a.x,a.z,210,100,205))return;
 line(r,a.x-12,a.z,a.x+29,a.z,'#13212163',15);
 if(a.broken&&dt>22){R(-7,-15,14,16,'#221e1b');R(-5,-15,10,4,'#aa865b');return;}
 const faded=g.units?.some(u=>u.hp>0&&u.state!=='ride'&&u.z<=a.z&&u.z>a.z-186&&Math.abs(u.x-a.x)<70);
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(tilt);ctx.translate(-p.x,-p.y);
 if(faded)ctx.globalAlpha*=.38;
 if(a.broken)ctx.globalAlpha*=Math.min(1,22-dt);
 const h=Math.round(a.h);
 if(tree){
  const leaf=g.map.key.includes('quarry')?['#635740','#837049','#ac9658']:['#364734','#4e5a3a','#77834d'];
  P([[-10,0],[-6,-40],[-8,-h+18],[2,-h+17],[7,-41],[10,0]],'#534032','#1f2521');
  R(-5,-50,4,46,'#96704d');L(-3,-52,-29,-79,'#272322',7);L(2,-45,24,-h+26,'#302722',7);
  for(let i=0;i<6;i++){
   const x=Math.round((noise(seed,13+i)-.5)*58),y=-h+Math.round(noise(seed,i)*42),w=10+Math.round(noise(i,seed)*13);
   P([[x-w,y+6],[x-w,y-7],[x-9,y-7],[x-9,y-16],[x+w-6,y-16],[x+w-6,y-9],[x+w,y-9],[x+w,y+9],[x+5,y+9],[x+5,y+14],[x-9,y+14],[x-9,y+6]],leaf[i%2],'#202d24');
   R(x-7,y-14,w-1,4,leaf[2]);R(x-w+3,y-6,9,5,leaf[1]);
   if(high)for(let j=0;j<5;j++)R(x-12+Math.floor(noise(i*7+j,seed)*24),y-11+Math.floor(noise(i*7+j,33)*16),5,4,leaf[j%3]);
  }
 }else{
  R(-6,-h,13,h,'#161f24');R(-3,-h+2,7,h-5,'#60594e');R(-3,-h+2,2,h-7,'#a59071');
  for(const y of [-h+14,-h+31]){
   R(-27,y,55,7,'#191d1b');R(-25,y+1,51,3,'#71624b');
   for(const x of [-24,21]){R(x-3,y-10,8,11,'#161f24');R(x-1,y-9,4,5,'#a5b9b9');}
  }
  R(-7,-36,14,9,'#ceb660');R(-7,-23,14,9,'#ceb660');
 }
 ctx.restore();
 if(!tree&&!a.broken&&g.scene.darkness>.2)light(r,a.x,a.z,a.h,29,'#ff7042',4);
 if(!a.broken||dt>1.14)return;
 for(let i=0;i<10;i++){
  const d=dt*(.7+noise(seed,i)*.8),x=p.x+s*(a.lean*d*87+(noise(i,12)-.5)*d*120);
  const y=p.y+s*Math.min(0,-a.h*.66-63*d+175*d*d);
  r.rect(x,y,s*6,s*4,tree?(i%2?'#ae9458':'#535c32'):i%2?'#ffc163':'#54463b');
 }
}
