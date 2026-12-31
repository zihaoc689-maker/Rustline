import {clamp} from './catalog.js';
import {spotProjectileHit} from './air-recon.js';
import {mistCanSee} from './banner-rules.js';
import {airstrikeRearClear,airstrikeForwardPoint} from './fortifications.js';
import {active,armor,sq,pulse} from './ultimate-air-shared.js';
import {leviathanFlakMuzzle} from './leviathan-layout.js';
import {droneGunAxis,droneGunBase,droneMuzzle} from './ultimate-air-mounts.js';
import {advanceDroneRounds,droneAimHeight} from './ultimate-drone-rounds.js';

export const SWARM=Object.freeze({duration:45,speed:755,scan:995,hold:3,spread:.7,groups:3,perGroup:6,
 hp:460,interval:.079,range:917,bulletSpeed:2630,damage:34,armorDamage:81});
const shortest=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const turn=(from,to,step)=>from+clamp(shortest(from,to),-step,step);
const routeZ=(g,index)=>g.depth*(.19+.31*index);
// Each route launches a pair of three-drone flights. IDs 0..8 still identify
// the original flight in saved projectiles and in combat records.
const FLIGHT=3,LEAD_COUNT=SWARM.groups*FLIGHT;
function destination(g,u,d,p,direction){
 const j=d.id%FLIGHT,rank=d.rank;
 // When all 18 converge on one opponent, use three columns and six
 // altitude-staggered rows instead of parking several guns at one point.
 const side=p&&p.x<770?-1:p&&p.x>g.width-770?1:direction;
 const x=p?p.x-side*(230+j*191)+Math.sin(u.age*.93+d.angle)*36:
  d.patrolX-direction*((j===1?0:186)+rank*398);
 const row=(d.group-1)*256+(rank-.5)*124+(j-1)*29;
 const z=p?clamp(p.z,414,g.depth-414)+row+Math.cos(u.age*.77+d.angle)*31:
  routeZ(g,d.group)+(j-1)*196+(rank-.5)*96;
 return airstrikeForwardPoint(g,u.team,{x:clamp(x,102,g.width-102),z:clamp(z,100,g.depth-100)},92);
}
function newDrone(g,u,k,j,rank){
 const dir=u.team?-1:1,edge=u.team?g.width:0;
 const id=rank*LEAD_COUNT+k*FLIGHT+j,startX=edge-dir*(282+Math.abs(1-j)*186+rank*398);
 const startZ=routeZ(g,k)+(j-1)*196+(rank-.5)*96;
 const arrivalX=g.width*.5-dir*(154+Math.abs(1-j)*186+rank*398);
 return {id,group:k,rank,type:'quad',hp:SWARM.hp,x:startX,z:startZ,h:265,
  startX,startZ,arrivalX,patrolX:edge+dir*g.width*.8,targetId:null,angle:id*2.39996,
  aimX:g.width*.5,aimZ:startZ,aimH:35,heading:dir===1?0:Math.PI,pitch:-.16,facing:dir,
  vx:0,vz:0,roll:0,fired:-1,nextShot:u.warning+.041*j+.023*k+.065*rank};
}
export function deploySwarm(g,u){
 u.scanAt=u.warning;u.drones=[];u.groups=[];u.rounds=[];u.lost=0;u.shots=0;u.contacts=0;
 u.points=[];
 for(let k=0;k<SWARM.groups;k++){
  const z=routeZ(g,k);
  const q={x:g.width*.5,z,cx:u.team?g.width+350:-350,cz:z,count:SWARM.perGroup,index:k};
  u.groups.push(q);u.points.push({x:q.x,z});
  for(let rank=0;rank<2;rank++)for(let j=0;j<FLIGHT;j++){
   const d=newDrone(g,u,k,j,rank);
   u.drones[d.id]=d;
  }
 }
}
export function upgradeNineDroneCall(g,u){
 if(u?.kind!=='swarm'||u.drones?.length!==LEAD_COUNT)return;
 const dir=u.team?-1:1;
 for(const q of u.groups)q.count=0;
 u.lost=0;
 for(let i=0;i<LEAD_COUNT;i++){
  const a=u.drones[i];
  a.rank=0;
  const d=newDrone(g,u,a.group,i%FLIGHT,1);
  d.hp=a.hp;
  if(d.hp<=0){d.hp=0;u.lost+=2;}
  else u.groups[d.group].count+=2;
  if(u.phase==='active'){
   d.arrived=true;d.x=clamp(a.x-dir*242,90,g.width-90);d.z=clamp(a.z+104,95,g.depth-95);
   d.heading=a.heading;d.pitch=a.pitch;d.facing=a.facing;d.h=a.h-18;
   d.nextShot=Math.max(a.nextShot,u.age)+.06;
  }
  u.drones.push(d);
 }
 u.scanAt=Math.min(u.scanAt,u.age);
}
export function swarmMarked(g,team,target){
 const mark=target?.swarmMark;
 return !!mark&&mark.team===team&&mark.until>g.time&&target.team!==team;
}
export function swarmAccuracy(g,unit,aim){
 if(!aim||!g.state.ultimates?.length)return 1;
 if(swarmMarked(g,unit.team,aim)||swarmMarked(g,unit.team,aim.target))return SWARM.spread;
 if(!g.state.ultimates.some(u=>u.kind==='swarm'&&u.team===unit.team&&u.phase==='active'))return 1;
 const actors=g.opponentsOf?.(unit)??g.units;
 for(const a of actors)if(swarmMarked(g,unit.team,a)&&(a.id===aim.targetId||a.id===unit.targetId&&!unit.player||sq(aim,a)<(armor(a)?115:53)**2))return SWARM.spread;
 return 1;
}
function inSmoke(g,a){
 return g.abramsSmokeZones.some(zone=>zone.team===a.team&&zone.endsAt>g.time&&sq(zone,a)<=zone.radius**2);
}
// A single broad scan per wing update. Maintain existing locks unless a
// neighbouring drone has the same target and there is a better open lane.
function scan(g,u,foes){
 const choices=[];
 for(const a of foes){
  if(!active(a)||!airstrikeRearClear(g,u.team,a)||inSmoke(g,a))continue;
  choices.push({a,assigned:0,marked:false,lane:clamp(Math.floor(3*a.z/g.depth),0,2)});
 }
 for(const d of u.drones){
  if(d.hp<=0)continue;
  let best=Infinity,pick;
  for(const item of choices){
   const a=item.a;
   const range=Math.sqrt(sq(d,a));
   if(!item.marked&&range<=SWARM.scan){
    item.marked=true;a.swarmMark={team:u.team,id:u.id,until:g.time+SWARM.hold};spotProjectileHit(g,u.team,a);
   }
   const score=range+Math.abs(item.lane-d.group)*335+item.assigned*2430-(d.targetId===a.id?460:0);
   if(score<best){pick=item;best=score;}
  }
  if(pick)pick.assigned++;
  const id=pick?.a.id??null;
  if(id!==d.targetId){
   d.targetId=id;d.targetVx=0;d.targetVz=0;d.priorX=pick?.a.x;d.priorZ=pick?.a.z;
  }
 }
}
function fire(g,u,d){
 const m=droneMuzzle(d),axis=droneGunAxis(d),id=u.id+':mg:'+ ++u.shots;
 d.fired=u.age;d.nextShot=(d.nextShot<u.age-SWARM.interval?u.age:d.nextShot)+SWARM.interval;
 u.rounds.push({id,team:u.team,...m,...axis,originX:m.x,originZ:m.z,originH:m.h,
  age:0,time:u.age,distance:0,speed:SWARM.bulletSpeed,range:SWARM.range+102,
  damage:SWARM.damage,armorDamage:SWARM.armorDamage,droneId:d.id,targetId:d.targetId});
 g.emit('shot',{...m,team:u.team,weapon:'droneMG',supportId:u.id,droneId:d.id,projectileId:id});
}
function move(g,u,d,enemy,dt){
 const dir=u.team?-1:1,age=u.age;
 d.h=268+d.group*10-d.rank*24+14*Math.sin(age*2+d.angle);
 if(age<u.warning){
  const t=age/u.warning,approach=1-(1-t)**1.38;
  d.x=d.startX+(d.arrivalX-d.startX)*approach;
  d.z=d.startZ+Math.sin(t*Math.PI)*47*Math.cos(d.angle);return;
 }
 if(!d.arrived){d.x=d.arrivalX;d.z=d.startZ;d.arrived=true;}
 const goal=destination(g,u,d,enemy,dir);
 if(!enemy&&Math.abs(goal.x-d.x)<78)d.patrolX=g.width-d.patrolX;
 let gx=goal.x-d.x,gz=goal.z-d.z;
 // Steer before aiming, not after firing. Two flights may attack the same
 // armour from nearby lanes; keep the projected rotor discs apart.
 for(const other of u.drones){
  const dx=d.x-other.x;
  if(d===other||other.hp<=0||Math.abs(dx)>=172)continue;
  const dz=d.z-other.z-(d.h-other.h)/.68;
  if(Math.abs(dz)>=130)continue;
  const gap=(dx/172)**2+(dz/130)**2;
  if(gap>=1)continue;
  const scale=Math.min(16,1.7*(1-gap)/Math.sqrt(Math.max(.0001,gap)));
  gx+=(gap<.0001?(d.id<other.id?-10:10):dx)*scale;gz+=dz*scale;
 }
 const distance=Math.hypot(gx,gz),gain=1-Math.exp(-dt*6),v=Math.min(2.05,SWARM.speed/(distance||1));
 d.vx+=(gx*v-d.vx)*gain;d.vz+=(gz*v-d.vz)*gain;
 d.x=clamp(d.x+d.vx*dt,90,g.width-90);d.z=clamp(d.z+d.vz*dt,95,g.depth-95);
 let pitch=-.19,heading=Math.atan2(d.vz,d.vx),range=Infinity;
 if(enemy){
  const base=droneGunBase(d);
  d.targetVx+=(clamp((enemy.x-d.priorX)/dt,-480,480)-d.targetVx)*gain;
  d.targetVz+=(clamp((enemy.z-d.priorZ)/dt,-480,480)-d.targetVz)*gain;
  d.priorX=enemy.x;d.priorZ=enemy.z;
  const lead=Math.min(.31,Math.sqrt(sq(d,enemy))/SWARM.bulletSpeed);
  d.aimX=enemy.x+lead*d.targetVx;d.aimZ=enemy.z+lead*d.targetVz;
  d.aimH=(enemy.h||0)+droneAimHeight(enemy);
  const x=d.aimX-base.x,z=d.aimZ-base.z,h=d.aimH-base.h,ground=Math.hypot(x,z);
  range=Math.hypot(ground,h);
  heading=Math.atan2(z,x);pitch=clamp(Math.atan2(h,ground),-1.569,1.569);
 }
 d.heading=turn(d.heading,heading,dt*5.1);d.pitch=turn(d.pitch,pitch,dt*4.2);
 if(Math.abs(Math.cos(d.heading))>.08)d.facing=Math.cos(d.heading)>=0?1:-1;
 if(range<=SWARM.range&&d.nextShot<=age+1e-8&&Math.abs(shortest(d.heading,heading))<.016&&Math.abs(d.pitch-pitch)<.016)fire(g,u,d);
}
function counterfire(g,u,foes){
 for(const a of foes){
  if(!a.mounted&&!armor(a)||a.order?.directive==='silent'||a.antiDroneReady>g.time||a.disabledUntil>g.time)continue;
  const turret=a.kind==='tank'?a.remote:a.vehicleKind==='bradley'?a.cannon:a;
  if(!turret||turret.reloadTime>0||a.faults?.gun?.lockUntil>g.time)continue;
  const feed=a.mounted??turret;
  if(feed.ammo<=0||turret.player&&a.kind!=='tank')continue;
  let closest,best=(a.mounted?705:880)**2;
  for(const d of u.drones){
   if(d.hp<=0||Math.abs(a.x-d.x)>880)continue;
   const dist=sq(a,d);
   if(dist<best&&mistCanSee(g,a,d,Math.sqrt(dist))){closest=d;best=dist;}
  }
  if(!closest)continue;
  const start=a.ultimateKind==='leviathan'?leviathanFlakMuzzle(g,a,closest):
   {x:turret.x??a.x,z:a.z,h:turret.muzzleHeight??(a.mounted?53:96)};
  if(!start)continue;
  if(Number.isFinite(feed.ammo))feed.ammo--;
  a.antiDroneReady=g.time+(a.kind==='tank'?.59:a.mounted?.44:.815);
  pulse(u,'flak',start,.164,closest);
  closest.hp-=a.kind==='tank'?49:a.mounted?32:80;
  if(closest.hp<=0){
   closest.hp=0;closest.targetId=null;u.lost++;
   const group=u.groups[closest.group];group.count--;
   pulse(u,'fall',closest,.805);
   g.effect('spark',closest,{life:.18,duration:.18});
   g.emit('droneDown',{x:closest.x,z:closest.z,team:a.team,unitId:a.id,ownerFaction:a.ownerFaction,supportId:u.id});
  }
 }
}
export function advanceSwarm(g,u,dt){
 const timeUp=u.age>=u.warning+SWARM.duration-1e-8;
 if(timeUp||u.lost===u.drones.length&&!u.pulses.length&&!u.rounds.length){
  u.rounds.length=0;u.phase='finished';return;
 }
 const live=u.age+1e-8>=u.warning;
 const foes=[],byId=new Map();
 if(live)for(const a of g.combatants()){
  if(a.team===u.team||!active(a)||a.h>100)continue;
  foes.push(a);byId.set(a.id,a);
 }
 // Advance existing rounds first: a new tracer starts at the very same muzzle
 // that the renderer draws this frame and cannot deal instantaneous damage.
 if(u.rounds.length)advanceDroneRounds(g,u,foes,dt);
 if(live&&u.age+1e-8>=u.scanAt){
  u.scanAt=u.age+1/6;counterfire(g,u,foes);scan(g,u,foes);
 }
 for(const q of u.groups){q.cx=0;q.cz=0;}
 for(const d of u.drones){
  if(d.hp<=0)continue;
  const lock=byId.get(d.targetId);
  const target=active(lock)&&airstrikeRearClear(g,u.team,lock)&&!inSmoke(g,lock)?lock:null;
  if(!target&&d.targetId!=null){d.targetId=null;u.scanAt=Math.min(u.scanAt,u.age+dt);}
  move(g,u,d,target,dt);
  const q=u.groups[d.group];q.cx+=d.x;q.cz+=d.z;
 }
 for(const q of u.groups)if(q.count){q.cx/=q.count;q.cz/=q.count;q.x=q.cx;q.z=q.cz;}
}
