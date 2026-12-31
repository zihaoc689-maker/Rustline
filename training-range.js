import {groundVehicleHitVolumes} from './ground-vehicle-collision.js';
import {infantrySpritePose} from './infantry-silhouette.js';
import {monsterSpritePose} from './monster-silhouette.js';
export {buildRange as initializeTrainingRange,noteDamage as recordTrainingDamage} from './training-drills.js';

function drawMask(r,unit,mask,scaleX,scaleY,facing){
 const origin=r.project(unit),sx=origin.scale*scaleX,sy=origin.scale*scaleY;
 for(const [row,spans] of mask.rows.entries()){
  for(let i=0;i<spans.length;i+=2){
   const left=facing>0?spans[i]:-spans[i+1];
   r.rect(origin.x+left*sx,origin.y+(mask.top+row)*sy,(spans[i+1]-spans[i])*sx,sy,'#7ffacb56');
  }
 }
}

// A burst readout stays attached to the damaged target, never to the cursor.
// Throttle labels in large groups and avoid printing two values in one place.
function drawReadouts(r,t){
 const ctx=r.ctx,placed=[],time=r.game.time;
 ctx.save();
 ctx.font='bold 13px Consolas, "Microsoft YaHei"';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const a of t.targets){
  const mark=a.trainingImpact;
  if(!mark||time-mark.at>1.05)continue;
  const dead=a.hp<=0||a.state==='wounded';
  const age=time-mark.at;
  const p=r.project(a.x,a.z,(a.cannon?190:a.supportRole==='heavy'||a.kind==='monster'?144:112));
  const label=(dead?'击破  ':'')+'−'+Math.max(1,Math.round(mark.hp));
  const w=Math.ceil(ctx.measureText(label).width)+14;
  const x=Math.round(p.x),y=Math.round(p.y-11-23*age);
  if(x<w/2||x>r.width-w/2||y<12||y>r.height-12)continue;
  if(placed.some(b=>Math.abs(b.x-x)<(w+b.w)/2+3&&Math.abs(b.y-y)<22))continue;
  placed.push({x,y,w});
  ctx.globalAlpha=Math.min(1,(1.05-age)/.3);
  ctx.fillStyle='#0b1723ea';ctx.fillRect(x-w/2,y-10,w,20);
  ctx.fillStyle=dead?'#ffaf4b':mark.direct?'#fff3cb':'#86d9f0';
  ctx.fillText(label,x,y+.5);
  if(placed.length>=10)break;
 }
 ctx.restore();
}

export function drawTrainingVolumes(r){
 const training=r.game.training;
 if(!training?.diagnostics)return;
 for(const unit of training.targets){
  if(unit.hp<=0||unit.state==='wounded')continue;
  if(unit.kind==='tank'||unit.kind==='armor'){
   for(const volume of groundVehicleHitVolumes(unit,r.game.depth)){
    const points=volume.contour.map(point=>r.project(point.x,unit.z,point.h));
    r.poly(points,'#8aefbf31');
    for(let i=0;i<points.length;i++)r.line(points[i],points[(i+1)%points.length],'#8aefbf',1.5);
   }
  }else{
   const pose=unit.kind==='monster'?monsterSpritePose(unit,r.game.time):infantrySpritePose(unit,r.game.time,r.game.faction(unit.team),r.game.depth,false);
   if(pose?.silhouette)drawMask(r,unit,pose.silhouette,pose.scaleX,pose.scaleY,pose.facing);
  }
 }
 if(!r.cinema)drawReadouts(r,training);
 const contact=training.lastContact;
 if(!contact||r.game.time-contact.time>1.25)return;
 const p=r.project(contact.point),color=contact.outcome==='miss'?'#d0b477':'#9dead2';
 r.line({x:p.x-5,y:p.y},{x:p.x+5,y:p.y},color,2);
 r.line({x:p.x,y:p.y-5},{x:p.x,y:p.y+5},color,2);
}
