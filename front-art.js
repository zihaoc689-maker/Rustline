import {groundVehicleHull} from './ground-vehicle-collision.js';
import {pixels} from './scene-draw.js';
import {noise} from './scene-plan.js';
import {suppression} from './infantry-pressure.js';

export function throwTurret(r,v,ground){
 if(!v.turretEjected||r.game?.time<v.cookoffAt)return false;
 const t=Math.min(1.21,Math.max(0,r.game.time-v.cookoffAt)),u=t/1.21;
 const spin=v.id%2?1:-1,s=ground.scale,x=ground.x,y=ground.y-98*s,c=r.ctx;
 const flight=(1-u)*u*815;
 const landing=60*Math.max(0,(u-.8)*5)**2;
 c.save();
 c.translate(x+spin*230*s*u,y+(-flight+landing)*s);
 c.rotate(spin*(Math.PI+.32)*u);c.translate(-x,-y);
 return true;
}
const marks={drive:[0,.24],engine:[-.28,.64],rack:[-.12,.78],turret:[0,1.01],optic:[.065,1.42],gun:[.19,1.19],aps:[-.105,1.36]};
export function drawFaults(r,u){
 if(!u.faults||u.hp<=0)return;
 const box=groundVehicleHull(u);if(!box)return;
 const time=r.game.time;
 for(const [key,status] of Object.entries(u.faults)){
  const [f,h]=marks[key],sign=(h>=1?u.cannon?.facing:u.direction)||1;
  const x=(box.minX+box.maxX)/2+sign*f*(box.maxX-box.minX);
  const {rect:R,wire:L}=pixels(r,x,u.z,box.minH+h*box.height);
  R(-12,-5,24,9,'#372821');R(-7,-9,13,17,'#342828');R(-8,-4,14,8,'#161b20');
  if(key==='drive'){
   for(let i=-1;i<2;i++){
    L(i*11-3,-6,i*11+3,7,'#171d21',6);
    L(i*11-2,-5,i*11+2,3,'#bba183',2);
   }
  }
  if(key==='gun'||key==='turret')L(6,0,18,-6,'#15171a',3);
  if(key==='optic'||key==='aps'){R(-6,-4,9,4,'#8fa8b5');R(-2,-5,3,7,'#292327');}
  if(key==='engine'||key==='rack'){
   R(-5,-4,8,5,'#b14320');R(-4,-5,5,4,'#f88335');
  }
  if(r.graphics?.motion!==false&&time-status.at<1.4||time<status.lockUntil){
   const a=(time*4)%1;
   for(let i=0;i<4;i++){
    const dx=(noise(u.id,i)-.5)*45,y=-12-noise(i,u.id)*24;
    L(dx*a,y*a,dx*a*.75,y*a*.7,i%2?'#ffb857':'#ffe595',2);
   }
  }
 }
}
export function faultBurst(r,e){
 const pt=r.project(e.x,e.z,e.h),t=1-e.life/e.duration,s=pt.scale,c=r.ctx;
 c.save();c.globalAlpha*=1-t;
 for(let i=0;i<11;i++){
  const x=pt.x+s*(noise(e.seed,i)-.5)*146*t,y=pt.y+s*((94*t-138)*t*noise(i,e.seed));
  r.rect(x,y,s*(i%3+2),s*3,i%3===0?'#ffc16a':i%3===1?'#302d2b':'#a7aa97');
 }
 c.restore();
}
export function drawPressure(r,u){
 if(!r.game.front||u.hp<=0||u.state==='wounded'||u.kind!=='human'||u.team!==r.game.config.playerTeam||r.cinema)return;
 const status=suppression(u),picked=r.game.front.selection.includes(u.id);
 if(!status&&!picked&&!u.sprinting&&!u.limping)return;
 const {p,s,wire:L,rect:R}=pixels(r,u.x,u.z,u.h??0);
 if(status&&s>=.33){
  for(let i=0;i<3;i++){
   R(-17+i*12,11,10,5,'#19272b');
   if(i<status)R(-16+i*12,12,8,3,status>2?'#ff7856':'#ffca60');
  }
 }
 if(!u.moving||!u.sprinting&&!u.limping||s<.4)return;
 const f=u.gaitFacing||u.facing||1,a=(u.gaitPhase??0)*6.283;
 if(u.sprinting){
  for(let i=0;i<3;i++){
   const k=(a/6.283+i*.31)%1;
   const w=3+6*k;R((-13-30*k)*f,1-7*k,w,4,i===2?'#d8be8f77':'#a69a7c69');
  }
 }else if(u.limping&&Math.sin(a)>.3){
  L(-6*f,-14,-4*f,-22,'#a35743',4);
  L(-6*f,-13,-5*f,-19,'#e5b99a',2);
 }
}
export function drawSelection(r){
 const g=r.game,front=g.front;
 if(!front||r.cinema||r.replayView||g.winner!=null)return;
 const c=r.ctx;
 if(front.selection.length){
  c.save();
  for(const id of front.selection){
   const u=g.findControllable(id);
   if(!u||u.hp<=0||u.player||u.state==='wounded')continue;
   const pt=r.project(u.x,u.z,2),span=(u.kind==='human'?26:150)*pt.scale;
   for(const side of [-1,1]){
    const x=pt.x+side*span,y=pt.y+6;
    r.line({x,y},{x:x-side*13,y},'#71f2c7',3);
    r.line({x,y},{x,y:y-9},'#71f2c7',3);
   }
   const o=u.order?.zone??u.order?.point;
   if(!o||front.selection.length>14)continue;
   const dest=r.project(o.x,o.z,0);
   c.save();c.setLineDash?.([5,7]);r.line(pt,dest,'#a3edc78c',2);c.restore();
  }
  c.restore();
 }
 const hero=g.player;if(!hero)return;
 const p=r.project(hero.x,hero.z,hero.kind==='human'?42:75);
 const seen=new Set();
 for(const b of front.record.bearings.slice().reverse()){
  const age=g.time-b.at,sector=Math.round(b.theta*6/Math.PI);
  if(b.unitId!==hero.id||age>.94||seen.has(sector))continue;
  seen.add(sector);const radius=(hero.kind==='human'?87:184)*p.scale;
  c.save();c.translate(p.x,p.y);c.rotate(b.theta);c.globalAlpha*=1-(age/.94)**1.25;
  const x=Math.max(61,radius);
  for(const side of [-1,1]){
   r.line({x:x-10,y:side*19},{x:x+1,y:0},'#46231ee8',6);
   r.line({x:x-10,y:side*18},{x:x+1,y:0},b.amount>hero.maxHp*.12?'#ff744b':'#ffbb75',3);
  }
  c.restore();
 }
}
