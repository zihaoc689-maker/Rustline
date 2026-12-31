// Shared by the HUD, support targeting and both map scales. Does not mutate the simulation.
import {ULTIMATES} from './ultimate-rules.js';
export const ULTIMATE_LABELS=Object.fromEntries(Object.values(ULTIMATES).map(a=>[a.kind,a.label]));
export const ULTIMATE_PREP=Object.fromEntries(Object.values(ULTIMATES).map(a=>[a.kind,a.warning]));
export const ultimateById=(g,id)=>g.state.ultimates?.find(u=>u.id===id&&u.phase!=='finished');
export function ownedUltimate(g,team,owner){
 return g.state.ultimates?.find(u=>u.team===team&&(!owner||u.faction===owner)&&u.phase==='active');
}
export function ultimateCommands(g,u){
 if(u?.phase!=='active')return [];
 if(u.kind==='aegis'){
  const wait=Math.max(0,Math.ceil((u.nextRail-u.age)*10));
  return [{group:3,label:'电磁反击 · '+(wait?(wait/10)+' 秒':(u.charges||0)+' / 3'),disabled:!u.charges||wait>0}];
 }
 return [];
}
export function activeInfo(g,u){
 if(!u)return '';
 const seconds=max=>Math.max(0,Math.ceil(max-u.age))+' 秒';
 switch(u.kind){
  case 'leviathan':{
   const a=g.findControllable(u.unitId);
   return a?'利维坦　'+Math.ceil(a.hp).toLocaleString('zh-CN')+' HP':'利维坦出动';
  }
  case 'tide':return '全体冲锋　'+u.alive+' / 120 人在场';
  case 'aegis':return '护盾 ∞　已吸收 '+Math.floor(u.absorbed||0).toLocaleString('zh-CN')+'　'+seconds(56);
  case 'swarm':return '自主巡猎　'+(u.drones||[]).filter(d=>d.hp>0).length+' / 18 架　'+seconds(50);
  case 'rolling':return u.age>=19?'轰炸编队返航':'全图轰炸　'+(u.dropped||0)+' / 576 枚　'+seconds(19);
  default:return '';
 }
}
function marker(ctx,p,c,text,small=false){
 const size=small?23:24,w=size+(text.length-1)*9,x=Math.round(p.x),y=Math.round(p.y);
 ctx.fillStyle='#0e1723ed';ctx.strokeStyle=c;ctx.lineWidth=small?1:2;
 ctx.fillRect(x-w/2,y-size/2,w,size);ctx.strokeRect(x-w/2,y-size/2,w,size);
 ctx.font='bold 16px Consolas';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=c;ctx.fillText(text,x,y+.5);
}
function arrow(ctx,start,end,c,small=false){
 const len=Math.hypot(end.x-start.x,end.y-start.y);
 if(len<2)return;
 ctx.save();ctx.translate(start.x,start.y);ctx.rotate(Math.atan2(end.y-start.y,end.x-start.x));
 ctx.lineWidth=small?1:2.5;ctx.strokeStyle=c;ctx.setLineDash(small?[4,3]:[11,6]);
 ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);ctx.stroke();ctx.setLineDash([]);
 const d=Math.min(len*.4,small?6:15);
 ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(len,0);ctx.lineTo(len-d,-d*.65);ctx.lineTo(len-d*.72,0);ctx.lineTo(len-d,d*.65);ctx.closePath();ctx.fill();ctx.restore();
}
function overlay(r,o,k,preview){
 const {x,z}=o,g=r.game,c=r.ctx;
 const allied=g.config.playerTeam<0?o.team===0:o.team===g.config.playerTeam;
 const col=o.valid===false?'#ff7767':preview?'#ffda75':allied?'#78dfee':'#ff926a';
 const highlight=preview?'22':'0d';
 c.save();
 if(k==='rolling'&&o.area){
  const a=o.area,dir=o.dir||1,w=a.width,d=a.depth;
  r.groundRect(a.x,a.z,w,d,col+highlight,col);
  const now=o.age??0;
  for(let i=0;i<3;i++){
   const p=o.planes?.[i],row=p?.z??a.z+(i-1)*d/3;
   if(p&&now>=p.impactEnd)continue;
   if(o.phase==='warning'||preview)arrow(c,r.project(a.x-w*.455*dir,row),r.project(a.x+w*.455*dir,row),col);
   else if(p&&now>=p.impactStart){
    const tip=r.project(p.sweepX,row);
    // Moving chevrons track the danger front of this strip, not the old
    // centreline shared by all three aircraft.
    for(let j=0;j<3;j++){
     const left=tip.x-dir*(j*20);
     c.strokeStyle=col;c.lineWidth=3;c.beginPath();c.moveTo(left,tip.y-10);c.lineTo(left+12*dir,tip.y);c.lineTo(left,tip.y+10);c.stroke();
    }
   }
  }
 }else if(k==='aegis'&&o.orderId){
  const origin=ultimateById(g,o.orderId)?.nodes?.filter(n=>n.hp>0).sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0];
  const tone=origin&&Math.hypot(origin.x-x,origin.z-z)>2600?'#ff7767':col;
  if(origin)arrow(c,r.project(origin.x,origin.z),r.project(x,z),tone);
  r.groundRing(x,z,350,tone,tone+highlight);marker(c,r.project(x,z),tone,'+');
 }else if(k==='swarm'){
  for(const p of o.points??[])arrow(c,r.project(o.team?g.width:0,p.z),r.project(p.x,p.z),col);
 }else if(k==='aegis'){
  const points=o.points?.length?o.points:[{x,z}];
  for(const [i,p] of points.entries()){
   const color=i<o.fixed?'#96efd7':col;
   const q=r.project(p.x,p.z);
   if(i>0)arrow(c,r.project(points[i-1]),q,color);

   r.groundRing(p.x,p.z,750,color,color+highlight);
   marker(c,q,color,String(i+1));
  }
 }else{
  const start=o.team?g.width:0;
  const lines=k==='tide'?[g.depth*.1667,g.depth*.5,g.depth*.8333]:[z];
  for(const row of lines){
   const main=Math.abs(row-z)<=g.depth/6,zz=main?z:row;
   const from=r.project(start,zz),to=r.project(x,zz);
   c.globalAlpha=main?1:.45;
   arrow(c,from,to,col);
   r.groundRing(x,zz,main?155:74,col,col+highlight);
   if(main)marker(c,to,col,'★');
  }
 }
 c.restore();
}
export function drawUltimateTarget(r,o){overlay(r,o,o.ultimateKind,true);}
export function drawUltimateHints(r){
 if(r.supportTarget||r.game.state?.winner!=null)return;
 for(const u of r.game.state?.ultimates||[]){
  if(u.phase==='warning'||u.kind==='rolling'&&u.phase==='active'&&u.age<19)overlay(r,u,u.kind,false);
 }
}
// Draw the actual commanded footprint. Enemy troop positions remain subject to normal visibility.
export function drawUltimateMap(ctx,g,w,h,preview=null){
 const list=g.state?.ultimates;
 if(!list?.length&&!preview)return;
 const small=w<480,X=x=>x/g.width*w,Y=z=>z/g.depth*h,P=p=>({x:X(p.x),y:Y(p.z)});
 ctx.save();ctx.lineWidth=small?1.4:2;
 const paint=(u,k,isPreview)=>{
  if(u.phase==='finished')return;
  const warning=u.phase==='warning',color=isPreview?'#ffdc7c':u.team?'#ff8c62':'#7adef5';
  if(!isPreview&&!warning&&k==='leviathan')return;
  const marked=u.team===g.config.playerTeam||g.config.playerTeam<0;
  if(!isPreview&&!warning&&!marked&&k!=='rolling'&&k!=='aegis')return;
  ctx.strokeStyle=color;ctx.fillStyle=color+(warning?'3e':'23');
  if(k==='rolling'&&u.area){
   const {x,z,width,depth}=u.area,dir=u.dir||1;
   ctx.fillRect(X(x-width/2),Y(z-depth/2),X(width),Y(depth));
   ctx.strokeRect(X(x-width/2),Y(z-depth/2),X(width),Y(depth));
   const lead=u.planes?.[1];
   for(let i=0;i<3;i++){
    const p=u.planes?.[i],row=Y(p?.z??z+(i-1)*depth/3);
    if(warning||isPreview||!lead){
     const at=i===1?.40:.27;
     arrow(ctx,{x:X(x-width*.4*dir),y:row},{x:X(x+width*at*dir),y:row},color,small);
    }else if(p?.visible){
     const cx=X(p.x),r=small?4:8;
     if(cx<0||cx>w)continue;
     ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(cx+dir*r,row);
     ctx.lineTo(cx-dir*r,row-r);ctx.lineTo(cx-dir*r*.54,row);ctx.lineTo(cx-dir*r,row+r);ctx.closePath();ctx.fill();
    }
   }
  }else if(k==='swarm'){
   if(warning){
    for(const p of u.points??[])arrow(ctx,{x:u.team?w:0,y:Y(p.z)},P(p),color,small);
   }else if(marked){
    ctx.fillStyle=color;
    for(const d of u.drones??[]){
     if(d.hp<=0)continue;
     const p=P(d),rad=small?2.2:4;
     ctx.beginPath();ctx.moveTo(p.x,p.y-rad);ctx.lineTo(p.x+rad,p.y);ctx.lineTo(p.x,p.y+rad);ctx.lineTo(p.x-rad,p.y);ctx.closePath();ctx.fill();
    }
   }
  }else if(k==='aegis'&&!u.orderId){
   const pts=u.nodes||u.points||[];
   for(const [i,p] of pts.entries()){
    if(p.hp<=0)continue;
    const q=P(p);
    ctx.strokeStyle=color;ctx.fillStyle=color+'18';ctx.beginPath();ctx.ellipse(q.x,q.y,X(750),Y(750),0,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(small){ctx.fillStyle=color;ctx.fillRect(q.x-2,q.y-2,4,4);}
    else marker(ctx,q,color,String(i+1),true);
   }
  }else if(k==='aegis'){
   const q=P(u);ctx.beginPath();ctx.arc(q.x,q.y,5,0,2*Math.PI);ctx.stroke();
  }else{
   arrow(ctx,{x:u.team?w:0,y:Y(u.z)},P(u),color,small);
   if(!small)marker(ctx,P(u),color,'★',true);
  }
 };
 for(const u of list||[])paint(u,u.kind,false);
 if(preview?.ultimateKind)paint(preview,preview.ultimateKind,true);
 ctx.restore();
}
