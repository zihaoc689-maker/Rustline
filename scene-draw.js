import {noise} from './scene-plan.js';
import {lightGain} from './light-settings.js';
export const INK='#162329',LIGHT='#dedac0',RUST='#ab6445';
export const clamp01=v=>Math.min(1,Math.max(0,v));
export const inView=(r,x,z,w=90,d=w,h=160)=>!r.worldBoundsVisible||r.worldBoundsVisible(x,z,w,d,-32,h);
// Ground-plane primitives always use the same projective transform as physical footprints.
export const floor=(r,x,z,w,d,c,edge)=>r.groundRect(x,z,w,d,c,edge);
export function line(r,x,z,xx,zz,c,w=2,h=0,hh=h){
 const p=r.project(x,z,h);r.line(p,r.project(xx,zz,hh),c,w*p.scale);
}
export function face(r,points,col,edge){
 r.poly(points.map(([x,z,h])=>r.project(x,z,h||0)),col,edge);
}
export function stamp(r,x,z,h,text,col='#d1cbbb',size=14,align='center'){
 const p=r.project(x,z,h);
 if(p.scale*size<7)return;
 const c=r.ctx;c.save();c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;
 c.font='bold '+Math.max(7,Math.round(p.scale*size))+'px Consolas,"Microsoft YaHei",sans-serif';
 c.fillText(text,r.snap(p.x),r.snap(p.y));c.restore();
}
// Small screen-facing components, units in world pixels measured from the ground contact.
export function pixels(r,x,z,h=0,zoom=1){
 const p=r.project(x,z,h),s=p.scale*zoom;
 const pt=(a,b)=>({x:p.x+a*s,y:p.y+b*s});
 const rect=(a,b,w,d,col)=>r.rect(p.x+a*s,p.y+b*s,w*s,d*s,col);
 const wire=(a,b,c,d,col,w=2)=>r.line(pt(a,b),pt(c,d),col,w*s);
 const poly=(points,col,edge)=>r.poly(points.map(([a,b])=>pt(a,b)),col,edge);
 function panel(a,b,w,d,col,hi='#d7d2b0',shade='#313b3c',lw=2){
  rect(a,b,w,d,INK);rect(a+lw,b+lw,w-lw*2,d-lw*2,col);
  rect(a+lw,b+lw,w-2*lw,lw,hi);rect(a+lw,b+d-2*lw,w-2*lw,lw,shade);
 }
 return {pt,rect,wire,poly,panel,s,p};
}
export function light(r,x,z,h,size,col,core=0,channel='fixtureLight'){
 const p=r.project(x,z,h),s=size*p.scale;
 if(p.x<-s||p.x>r.width+s||p.y<-s||p.y>r.height+s)return;
 const gain=lightGain(r,channel);
 if(!gain)return;
 const c=r.ctx,alpha=c.globalAlpha;
 c.globalAlpha=alpha*Math.min(1,gain);
 for(let i=3;i>0;i--){
  const d=s*i/3;
  r.rect(p.x-d,p.y-d*.55,d*2,d*1.1,col+(i===1?'2d':i===2?'12':'08'));
  r.rect(p.x-d*.62,p.y-d*.83,d*1.24,d*1.66,col+'0c');
 }
 if(core)r.rect(p.x-core*p.scale,p.y-1.6*p.scale,2*core*p.scale,3.2*p.scale,col);
 if(gain>1){
  c.globalAlpha=alpha*(gain-1);
  r.rect(p.x-s*.55,p.y-s*.35,s*1.1,s*.7,col+'46');
 }
 c.globalAlpha=alpha;
}
export function fleck(r,x,z,size,color,shine,seed){
 const p=r.project(x,z),s=size*p.scale;
 r.rect(p.x,p.y,s,Math.max(1,s*.48),color);
 if(s>3)r.rect(p.x+s*.15,p.y-s*.14,s*(.4+noise(seed,33)*.4),s*.26,shine);
}
export function patch(r,x,z,rx,rz,col,seed=0){
 const pts=[];
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,s=.73+noise(i+79,seed)*.36;
  pts.push(r.project(x+Math.cos(a)*s*rx,z+Math.sin(a)*s*rz));
 }
 r.poly(pts,col);
}
export function cable(r,x,z,xx,zz,h,hh,sag,col,w=2){
 let p=r.project(x,z,h);
 for(let i=1;i<=8;i++){
  const t=i/8,q=r.project(x+(xx-x)*t,z+(zz-z)*t,h+(hh-h)*t-Math.sin(t*Math.PI)*sag);
  r.line(p,q,col,w*p.scale);p=q;
 }
}
