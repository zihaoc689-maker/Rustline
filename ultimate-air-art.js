import {clamp} from './catalog.js';
import {flashLight} from './battle-lighting.js';
import {lightGain} from './light-settings.js';
import {ultimateImage} from './ultimate-assets.js';
import {AIR_MOUNTS,droneGunBase,droneMuzzle} from './ultimate-air-mounts.js';
import {paintAircraft,paintDrone} from './ultimate-air-sprites.js';
import {drawAegis,aegisMiniature} from './ultimate-aegis-art.js';

const tau=Math.PI*2,ink='#102233';
const inView=(r,p,side)=>p.x>=-side&&p.x<=r.width+side&&p.y>=-side&&p.y<=r.height+side;
const box=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
function line(c,a,b,color,width=1){
 c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function ellipse(c,p,rx,ry,color,fill,width=1){
 c.beginPath();c.ellipse(p.x,p.y,rx,ry,0,0,tau);
 if(fill){c.fillStyle=fill;c.fill();}
 if(color){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
}
function under(c,x,y,w,h,a=.23){ellipse(c,{x,y},w,h,null,'rgba(4,16,27,'+a+')');}
const wingStations={
 b2:[[1494,169],[1484,705]],
 c130j:[[637,165],[1310,764]]
};
function aircraft(r,u,p){
 if(!p.visible)return;
 const m=AIR_MOUNTS[p.model];if(!m)return;
 const c=r.ctx,q=r.project(p.x,p.z,p.h),s=r.project(p.x,p.z,0);
 const span=p.model==='b2'?480:355;
 if(inView(r,s,span*s.scale))paintAircraft(c,p,{x:s.x+26*s.scale,y:s.y+11*s.scale,scale:s.scale},u.age,true);
 const trail=p.model==='b2'?760:415;
 if(!inView(r,q,(span+trail)*q.scale))return;
 const lights=lightGain(r,'wingLight'),blink=lights&&r.lights?.darkness>.14&&
  (r.graphics?.motion===false||(u.age+p.index*.12)%1.08<.126);
 const spots=[];
 for(const [x,y] of wingStations[p.model]){
  const tip={x:q.x+(m.cx-x)*p.direction*m.scale*q.scale,y:q.y+(y-m.cy)*m.scale*q.scale,scale:q.scale};
  let prev=tip;
  for(let j=1;j<=10;j++){
   const a=j/10,next={x:tip.x-a*trail*q.scale*p.direction,y:tip.y+a*Math.sin(u.age*1.8+j*.45)*6*q.scale};
   line(c,prev,next,'rgba(229,239,241,'+(.44*(1-a))+')',Math.max(1.25,q.scale*(3+a*7)));
   prev=next;
  }
  if(blink)spots.push(tip);
 }
 paintAircraft(c,p,q,u.age);
 for(const tip of spots){
  box(c,tip.x-4*q.scale,tip.y-4*q.scale,8*q.scale,8*q.scale,'#ff6452');
  flashLight(r,'wingLight',tip,73,1,'beacon');
 }
}
function payload(r,u,b){
 const c=r.ctx,f=clamp((u.age-b.at)/(b.end-b.at),0,1);
 const x=b.fromX+(b.x-b.fromX)*f,z=b.fromZ+(b.z-b.fromZ)*f,h=b.fromH*(1-f*f);
 const q=r.project(x,z,h);if(!inView(r,q,82))return;
 const s=r.project(x,z),k=q.scale*2.08;
 const next=r.project(x+(b.x-b.fromX)*.02,z+(b.z-b.fromZ)*.02,h-b.fromH*(2*f+.02)*.02);
 if(f>.46)under(c,s.x,s.y,14*k,3*k,.3*f);
 c.save();c.translate(q.x,q.y);c.rotate(Math.atan2(next.y-q.y,next.x-q.x));c.scale(k,k);
 box(c,-23,-1,14,2,'#ffe4a731');box(c,-9,-3,14,6,'#171b1c');box(c,5,-2,3,4,ink);
 box(c,-13,-4,5,8,'#242627');box(c,-13,-3,4,5,'#6c7461');
 box(c,-8,-2,12,4,'#56604b');box(c,-7,-2,11,1,'#abb496');box(c,3,-2,2,4,'#eab94b');box(c,-11,0,5,1,'#9d9a81');
 c.restore();
}
function droneShot(r,base,tip,elapsed){
 const c=r.ctx,s=tip.scale,life=1-elapsed/.067;
 if(life<=0||life>1)return;
 const len=(12+life*18)*s;
 c.save();c.globalAlpha*=life;
 c.translate(tip.x,tip.y);c.rotate(Math.atan2(tip.y-base.y,tip.x-base.x));
 box(c,-2*s,-5*s,len*.65,10*s,'#ff8a36c0');
 box(c,0,-2.6*s,len,5.2*s,'#ffca6c');box(c,2*s,-1.4*s,len*.68,2.8*s,'#fffbce');
 box(c,3*s,-8*s,3*s,16*s,'#ffb953ae');c.restore();
 flashLight(r,'blastLight',tip,58,life*.95);
}
function droneTracer(r,b){
 const q=r.project(b.x,b.z,b.h),k=q.scale;
 if(!inView(r,q,k*255))return;
 const c=r.ctx,d=Math.min(197,b.distance);
 if(!(d>0))return;
 const tail=r.project(b.x-b.dx*d,b.z-b.dz*d,b.h-b.dh*d);
 const tip={x:q.x-(q.x-tail.x)*.28,y:q.y-(q.y-tail.y)*.28};
 const light=lightGain(r,'gunTracer');
 c.save();c.globalAlpha*=.42+.58*Math.min(1,light);
 line(c,tail,q,'#f68a3233',Math.max(2,6*k));
 line(c,tail,q,'#fbb64ca6',Math.max(1,2.4*k));
 line(c,tip,q,'#fff5bc',Math.max(1.25,2.9*k));
 c.restore();flashLight(r,'gunTracer',q,31,.84);
}
function drones(r,u){
 const c=r.ctx,light=lightGain(r,'wingLight');
 const controlled=u.team===Number(r.game.config.playerTeam)||r.game.config.playerTeam<0||r.replayView;
 if(controlled){
  for(const a of r.game.combatants()){
   if(!a.swarmMark||a.swarmMark.id!==u.id||a.swarmMark.until<=r.game.time||a.hp<=0||a.state==='death')continue;
   const motor=a.kind==='tank'||a.vehicleKind==='bradley';
   const q=r.project(a.x,a.z,motor?201:124);if(!inView(r,q,22))continue;
   c.save();c.translate(q.x,q.y+Math.sin(u.age*5)*2);c.rotate(Math.PI*.25);
   c.strokeStyle='#071e21';c.lineWidth=4;c.strokeRect(-4,-4,8,8);
   c.strokeStyle='#89fff4';c.lineWidth=2;c.strokeRect(-4,-4,8,8);c.restore();
  }
 }
 for(const b of u.rounds??[])droneTracer(r,b);
 for(const d of u.drones){
  if(!d.hp)continue;
  const q=r.project(d),s=q.scale;if(!inView(r,q,95*s))continue;
  const ground=r.project(d.x,d.z);
  under(c,ground.x,ground.y,48*s,9*s,.18);
  const base=r.project(droneGunBase(d)),tip=r.project(droneMuzzle(d));
  paintDrone(c,d,q,base,tip,u.age);
  if(Number.isFinite(d.fired))droneShot(r,base,tip,u.age-d.fired);
  const led={x:q.x-d.facing*17*s,y:q.y-7*s,scale:s};
  const blink=r.graphics?.motion===false||(u.age+d.id*.134)%.97<.18;
  if(blink&&light>0){
   box(c,led.x-2*s,led.y-1.5*s,4*s,3*s,'#ff8043');
   flashLight(r,'wingLight',led,31,.84,'beacon');
  }else if(r.lights?.darkness>.2)flashLight(r,'wingLight',led,16,.25);
 }
}
function droneImpacts(r,u){
 const c=r.ctx;
 for(const a of u.pulses){
  const f=clamp((u.age-a.born)/a.duration,0,1),q=r.project(a),s=q.scale;
  c.save();c.globalAlpha*=1-f;
  if(a.type==='fall'){
   const p=r.project(a.x+f*90,a.z+f*26,a.h*(1-f*f));
   line(c,q,p,'#362b29ab',5*s);box(c,p.x-5*s,p.y,12*s,6*s,ink);box(c,p.x,p.y-6*s,7*s,8*s,'#ff8f37');
  }else if(a.type==='flak'){
   const to=r.project(a.tx,a.tz,a.th),k=Math.max(0,f*1.39-.5);
   const part={x:q.x+(to.x-q.x)*k,y:q.y+(to.y-q.y)*k};
   line(c,part,to,'#ffc7699c',Math.max(1.3,1.8*s));
   box(c,to.x-2*s,to.y-2*s,5*s,4*s,'#fff3bf');
   flashLight(r,'gunTracer',to,43,.76*(1-f));
  }
  c.restore();
 }
}
export function drawUltimateAir(r,u){
 if(u.phase==='finished')return;
 const c=r.ctx;c.save();
 if(u.kind==='aegis')drawAegis(r,u);
 if(u.kind==='rolling')for(const bomb of u.bombs)payload(r,u,bomb);
 if(u.kind==='swarm')drones(r,u);
 for(const p of u.planes??[])aircraft(r,u,p);
 if(u.kind==='swarm')droneImpacts(r,u);
 c.restore();
}

// Cards use the original, unanimated art. The supplied aircraft face left.
export function drawUltimateAirThumbnail(c,kind,x,y,w,h){
 c.save();c.translate(x+w*.5,y+h*.5);
 const size=Math.min(w/452,h/166);c.scale(size,size);
 const draw=(key,X,Y,k,alpha=1)=>{
  const image=ultimateImage(key),m=AIR_MOUNTS[key];if(!image)return;
  c.save();c.globalAlpha*=alpha;c.imageSmoothingEnabled=false;c.translate(X,Y);
  c.scale(k,k);c.drawImage(image,-m.cx,-m.cy);c.restore();
 };
 if(kind==='rolling'){
  draw('b2',145,-42,.119,.87);draw('b2',145,42,.119,.87);
  draw('b2',-88,0,.212);
 }else if(kind==='swarm'){
  draw('drone',151,-40,.079,.85);draw('drone',151,34,.079,.85);
  draw('drone',-72,-6,.179);
 }else if(kind==='aegis'){
  draw('c130j',-45,9,.21);
  aegisMiniature(c);
 }
 c.restore();
}
