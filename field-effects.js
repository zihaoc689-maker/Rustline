import {skyFrame} from './scene-weather.js';
import {clamp} from './catalog.js';
import {sample} from './operations.js';
import {LIGHT_DEFAULTS,MAX_LIGHT} from './light-settings.js';

export const GRAPHICS=Object.freeze({scene:2,occlusion:true,motion:true,effects:2,smoke:2,marks:2,shadows:true,weather:2,shake:100,fps:60,meter:false,adaptive:true,...LIGHT_DEFAULTS});
export function graphicsSettings(input={}){
 const data={...GRAPHICS};
 for(const key of Object.keys(data)){
  const v=input?.[key];
  if(typeof data[key]==='boolean'){if(typeof v==='boolean')data[key]=v;continue;}
  if(!Number.isInteger(v))continue;
  if(Object.hasOwn(LIGHT_DEFAULTS,key)){data[key]=clamp(v,0,MAX_LIGHT);continue;}
  if(key==='fps'){if([0,30,60,90,120].includes(v))data.fps=v;continue;}
  data[key]=clamp(v,0,key==='shake'?100:key==='weather'||key==='smoke'||key==='scene'?2:3);
 }
 return data;
}
export function initFieldEffects(game){
 game.fieldFX={serial:0,marks:[],tracks:[],puffs:[],pool:[],marksSpare:[],trackSpare:[],craters:[],nextTrackTime:0};
}
function mark(game,kind,x,z,size,angle=0){
 const fx=game.fieldFX;
 if(!fx||!Number.isFinite(x)||!Number.isFinite(z)||x<0||x>game.width||z<0||z>game.depth)return;
 const track=kind==='track'||kind==='tire'||kind==='turn'||kind==='skid';
 const list=track?fx.tracks:fx.marks,spare=track?fx.trackSpare:fx.marksSpare;
 const slot=(list.length>=(track?560:340)?list.shift():spare.pop())??{};
 const id=++fx.serial;
 Object.assign(slot,{x,z,kind,id,angle,size,born:game.time,life:track?22:kind==='wreck'?120:80+sample(id,5)*25});
 list.push(slot);
 if(kind==='crater'&&size>24){
  if(fx.craters.length>=45)fx.craters.shift();
  fx.craters.push({x,z,born:game.time,life:slot.life,r:size});
 }
}
function puff(game,kind,x,z,h,vx,vz,vh,size,life){
 const fx=game.fieldFX;
 const p=fx.puffs.length>=230?fx.puffs.shift():fx.pool.pop()??{};
 Object.assign(p,{id:++fx.serial,kind,x,z,h,vx,vz,vh,size,life,born:game.time});
 fx.puffs.push(p);
}
export function recordCoverMark(game,c,point,amount=1){
 if(!game.fieldFX||!c||!c.blocksProjectiles&&c.terrainSolid||!Number.isFinite(c.w)||c.type==='pk')return;
 if((c.lastHoleAt??-1)+.065>game.time)return;
 c.lastHoleAt=game.time;
 const holes=c.holes??=[],height=c.h??55;
 if(holes.length>=12)holes.shift();
 const id=++game.fieldFX.serial;
 holes.push({dx:clamp(point.x-c.x,-c.w*.46,c.w*.46),h:clamp(point.h??sample(id,88)*height,6,Math.max(6,height-5)),born:game.time,id});
 // Collapse-enabled facades use actual structural loss for cracks and smoke.
 // Still place the impact hole without charging visual damage a second time.
 if(!c.terrainSolid||!c.structureMax)c.weathering=Math.min(1,(c.weathering||0)+clamp(amount/1800,.024,.25));
}
export function recordArmorMark(game,u,p,amount){
 if(!game.fieldFX||!p||!(amount>0)||(u.lastScarAt??-1)+.11>game.time)return;
 u.lastScarAt=game.time;
 const holes=u.hitScars??=[];
 if(holes.length>=7)holes.shift();
 holes.push({x:clamp((p.x-u.x)*(u.direction||1),-98,98),h:clamp(p.h??42,23,64),size:clamp(Math.sqrt(amount)*.8,3,11)});
}
export function recordFieldEvent(game,type,p,e){
 if(!game.fieldFX||!p||game.winner!==null)return;
 if(type==='wreck'||type==='sand'){
  mark(game,type,p.x,p.z,type==='wreck'?125:43);
  if(type==='sand')for(let i=0;i<11;i++)puff(game,'sand',p.x,p.z,10,120*Math.cos(i*2.4),75*Math.sin(i*2.4),80+i*11,4,.72);
  return;
 }
 if(type==='burn'){mark(game,'burn',p.x,p.z,Math.min(160,e.radius*.56));return;}
 if(type!=='explosion'&&type!=='typhoonBombletBlast'&&type!=='missileExplosion'&&type!=='cannonExplosion'&&type!=='bossShockwave'&&type!=='thermobaric')return;
 const size=clamp((e.radius??120)*.23,12,106),fx=game.fieldFX,seed=fx.serial;
 if(type==='typhoonBombletBlast'&&sample(seed+Math.floor(p.x),Math.floor(p.z))>.42)return;
 if((p.h??0)<125)mark(game,'crater',p.x,p.z,size);
 const energy=size>=30?1:.55;
 for(let n=0;n<(energy===1?7:3);n++){
  const a=n*2.4+seed,velocity=70+sample(n,seed)*125;
  puff(game,n%2?'debris':'spark',p.x,p.z,Math.min(90,p.h||0)+5,velocity*Math.cos(a),velocity*Math.sin(a),125+n*22,3+sample(n,33)*4,.52+n*.04);
 }
 for(const c of game.covers){
  if(!c.terrainSolid||!c.blocksProjectiles)continue;
  const dx=Math.max(0,Math.abs(c.x-p.x)-c.w/2),dz=Math.max(0,Math.abs(c.z-p.z)-c.d/2);
  if(dx*dx+dz*dz<size*size*6.25)recordCoverMark(game,c,p,size*11);
 }
 if(size>=30)for(const u of game.units){
  if(u.kind!=='human'||u.hp<=0||u.state==='ride'||Math.abs(p.x-u.x)>285)continue;
  if(Math.hypot(p.x-u.x,p.z-u.z)<Math.min(285,size*4.8))u.startledUntil=game.time+.28;
 }
}
function prune(list,spare,now){
 let count=0;
 for(let i=0;i<list.length;i++){
  const item=list[i];
  if(item.born+item.life>now)list[count++]=item;
  else if(spare)spare.push(item);
 }
 list.length=count;
}
function roadSurface(game,x,z){
 const region=game.map.layout?.regions.find(o=>Math.abs(x-o.x)<=o.w*.5&&Math.abs(z-o.z)<=o.d*.5);
 if(region&&/road|pad|pool|yard|bridge|depot|apron|base|plaza|concrete/i.test(region.kind))return 'paved';
 return game.map.key==='quarry'?'rock':game.map.key==='ironworks'?'paved':'dirt';
}
function vehicleStep(game,u,dt){
 const facing=u.direction||(u.team?-1:1),x=u.x,z=u.z,fx=game.fieldFX,t=game.time;
 const v=u.bodyMotion??={x,z,mx:x,mz:z,tilt:0,velocity:0,speed:0,nextDust:0,exhaust:0};
 const dx=x-v.x,dz=z-v.z,move=Math.hypot(dx,dz),speed=move/dt;
 v.x=x;v.z=z;
 if(speed>1050){Object.assign(v,{mx:x,mz:z,speed:0,tilt:0,velocity:0});return;}
 const accel=(speed-v.speed)/dt;
 if(v.speed<12&&speed>12)v.exhaust=t+.6;
 const offset=Math.hypot(x-v.mx,z-v.mz);
 const surface=move>.01?roadSurface(game,x,z):'paved';
 let bump=surface==='paved'?0:(surface==='rock'?.012:.005)*Math.min(1,speed/60)*Math.sin(x*.049+z*.035);
 if(move>.01)for(const hole of fx.craters){
  if(Math.abs(x-hole.x)>hole.r+75||Math.abs(z-hole.z)>hole.r)continue;
  const gap=(x-hole.x)/hole.r;
  if(Math.abs(gap)<1)bump+=Math.sin(gap*3.14)*.022;
 }
 const desired=clamp(-Math.sign(dx||facing)*accel*.00002+bump,-.027,.027);
 v.velocity+=((desired-v.tilt)*168-v.velocity*16)*dt;
 v.tilt=clamp(v.tilt+v.velocity*dt,-.025,.025);
 if(v.speed>38&&speed<v.speed*.7&&t>(v.brakeAt||0)){
  mark(game,'skid',x,z,Math.min(55,22+v.speed*.18),v.lastHeading||0);v.brakeAt=t+.35;
 }
 if(move>.1&&offset>=26){
  const heading=Math.atan2(z-v.mz,x-v.mx);
  if(v.lastHeading!=null&&Math.abs(Math.sin(heading-v.lastHeading))>.28)mark(game,'turn',x,z,33,heading);
  v.lastHeading=heading;
  const tire=u.supportFaction==='wp'&&u.vehicleKind==='bradley'||!!u.cargo;
  mark(game,tire?'tire':'track',(x+v.mx)/2,(z+v.mz)/2,Math.min(42,offset),Math.atan2(z-v.mz,x-v.mx));
  v.mx=x;v.mz=z;
 }
 if(t>=v.nextDust&&move>.03){
  const wet=skyFrame(game).wet>sample(fx.serial,819),rock=surface==='rock',tail=x-(Math.sign(dx)||facing)*(u.kind==='tank'?122:91);
  const id=fx.serial;
  puff(game,wet?'splash':rock?'grit':'dust',tail,z+8,1,-dx*12,-dz*9,wet?118:27+sample(id,7)*14,wet?6:rock?19:surface==='paved'?7:14,wet?.48:surface==='paved'?.42:.78);
  if(t<=v.exhaust||accel>90)puff(game,'exhaust',x-facing*(u.kind==='tank'?115:91),z,42,-facing*35,7,41,13,.85);
  v.nextDust=t+.085;
 }
 v.speed=speed;
}
export function tickFieldEffects(game,dt){
 const fx=game.fieldFX;
 if(!fx||game.winner!==null||dt<=0)return;
 prune(fx.puffs,fx.pool,game.time);
 if(fx.nextTrackTime<=game.time){
  prune(fx.marks,fx.marksSpare,game.time);prune(fx.tracks,fx.trackSpare,game.time);prune(fx.craters,null,game.time);
  fx.nextTrackTime=game.time+.5;
 }
 for(const list of [game.units,game.supports,game.vehicles])for(const v of list){
  if(v.kind!=='tank'&&!v.persistentArmor&&!v.cargo||v.hp<=0)continue;
  vehicleStep(game,v,dt);
 }
}
