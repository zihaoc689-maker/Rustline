import {clamp} from './catalog.js';
import {cargoRamp,transportAltitude} from './ultimate-air-mounts.js';
import {airstrikeRearClear} from './fortifications.js';
import {observeSortie,sharedSpotted} from './air-recon.js';
import {active,armor,boss,sq,source,pulse,flyby} from './ultimate-air-shared.js';

export const AEGIS=Object.freeze({radius:750,coreHP:Infinity,capacity:Infinity,duration:50,
 perCharge:6000,maxCharges:3,reach:2600,autoDelay:8,railDamage:5400});
const airborne=new Set(['a10','su25','typhoon','missile','rafale','incendiary','thermobaric','wz10','swarm','rolling']);
const inside=(n,p)=>n.hp>0&&sq(n,p)<=AEGIS.radius**2;
const inNet=(u,p)=>u.nodes.some(n=>inside(n,p));
const deployed=u=>u.kind==='aegis'&&u.phase==='active'&&u.age>=u.warning-1e-8;

export function deployAegis(g,u){
 const direction=u.team?-1:1;
 u.shield=AEGIS.capacity;u.absorbed=0;u.charges=0;u.stored=0;u.chargedAt=null;u.nextRail=0;
 u.nodes=u.points.map(({x,z},i)=>({x,z,dropAt:2.25+i*.48,hp:AEGIS.coreHP,h:0,index:i}));
 u.planes=u.nodes.map(n=>{
  const p={id:u.id+':C130J:'+n.index,model:'c130j',index:n.index,direction,
   x:direction>0?-500:g.width+500,z:n.z,h:transportAltitude(n.index),visible:false};
  n.fromX=n.x-direction*400;n.fromZ=n.z;
  p.releaseX=n.fromX-cargoRamp({...p,x:0}).x;
  n.fromH=cargoRamp(p).h;
  return p;
 });
}
function deployFlight(g,u){
 for(const p of u.planes){
  const n=u.nodes[p.index],time=u.age-n.dropAt,dir=p.direction,start=dir>0?-500:g.width+500;
  const release=p.releaseX;
  // The aft loading ramp, cargo pallet and opening canopy have a common origin.
  const f=clamp(u.age/n.dropAt,0,1),v=dir*795;
  p.x=time<0?start+(release-start)*f*(2-f)+v*n.dropAt*f*(f-1):release+v*time+dir*350*time*time;
  p.visible=p.x>=-420&&p.x<=g.width+420;
  if(!p.heard&&time>=-.39)flyby(g,u,p);
  if(!n.landed&&u.age>=u.warning-.26){
   n.landed=true;g.effect('spark',n,{life:.28,duration:.28});
   pulse(u,'land',n,.52);
  }
 }
 observeSortie(g,u);
}
// The perimeter lasts for a fixed interval. Accumulate actual interceptions
// separately from the limited counterfire magazine, even when already full.
function absorb(g,u,n,amount,where){
 if(!(amount>0)||!Number.isFinite(amount))return 0;
 u.absorbed+=amount;
 if(g.time>=(n.nextRipple??0)||amount>275){
  n.nextRipple=g.time+.058;
  pulse(u,'shield',where,.39,n);
 }
 const total=u.stored+amount;
 const gained=Math.floor(total/AEGIS.perCharge);
 u.stored=total%AEGIS.perCharge;
 if(gained>0){
  if(u.charges===0)u.chargedAt=g.time;
  u.charges=Math.min(AEGIS.maxCharges,u.charges+gained);
 }
 return amount;
}
// The combat plane and renderer share the same 750-unit footprint. Find the
// first contact along this tick's segment, not merely its endpoint.
function entry(b,n,r){
 const x=n.x-b.x,z=n.z-b.z,along=x*b.dx+z*b.dz;
 const det=r*r-(x*b.dz-z*b.dx)**2;
 if(det<0||along<0)return Infinity;
 return Math.max(0,along-Math.sqrt(det));
}
export function interceptAegisRound(g,b,length){
 if(!g.state?.ultimates?.length||!(b.damage>0))return false;
 for(const u of g.state.ultimates){
  if(!deployed(u)||b.team===u.team)continue;
  let node,contact=Infinity,bubble=false;
  const outside=u.shield>0&&!inNet(u,b);
  for(const n of u.nodes){
   if(!n.hp)continue;
   if(outside){
    const along=entry(b,n,AEGIS.radius);
    if(along<contact&&along<=length){node=n;contact=along;bubble=true;}
   }
   if(b.h>119)continue;
   const core=entry(b,n,55);
   if(core<contact&&core<=length){node=n;contact=core;bubble=false;}
  }
  if(!node)continue;
  const hit={x:b.x+b.dx*contact,z:b.z+b.dz*contact,h:b.h};
  if(bubble){
   absorb(g,u,node,b.damage,hit);
   b.damage=0;
  }else{
   node.flashUntil=u.age+.145;
   g.effect('spark',hit,{life:.17,duration:.17});
  }
  pulse(u,'stop',b,.11,hit);
  g.emit('bulletImpact',{x:hit.x,z:hit.z,unitId:b.unitId,weapon:b.weapon,intercepted:bubble,supportId:u.id});
  return true;
 }
 return false;
}
function stopMissile(g,u,n,s,point,damage){
 // Intercept just this warhead. Other shots in the same salvo still fly.
 absorb(g,u,n,damage,point);
 pulse(u,'burst',point,.53);
 g.effect('spark',point,{life:.23,duration:.23});
 g.emit('aegisIntercept',{...point,team:u.team,supportId:u.id,projectileId:s.id});
}
// First entry of the swept 3-D segment into a hemispherical field. Return
// the collision point for the caller's existing smoke/trail integration.
export function sweepAegisMissile(g,s,from,to,damage){
 if(!g.state?.ultimates?.length||!(damage>0))return null;
 const k=AEGIS.radius/310,vx=to.x-from.x,vz=to.z-from.z,vh=to.h-from.h;
 const aa=vx*vx+vz*vz+(k*vh)**2;
 if(!(aa>1e-10))return null;
 let first=Infinity,node,field;
 for(const u of g.state.ultimates){
  if(!deployed(u)||!u.shield||s.team===u.team)continue;
  for(const n of u.nodes){
   if(!n.hp)continue;
   const x=n.x-from.x,z=n.z-from.z,h=-from.h*k;
   const cc=x*x+z*z+h*h-AEGIS.radius**2;
   if(cc<0)continue;
   const dot=x*vx+z*vz+h*vh*k,det=dot*dot-aa*cc;
   if(dot<=0||det<0)continue;
   const t=(dot-Math.sqrt(det))/aa;
   if(t<0||t>1||t>=first)continue;
   first=t;node=n;field=u;
  }
 }
 if(!node)return null;
 const hit={x:from.x+vx*first,z:from.z+vz*first,h:from.h+vh*first};
 stopMissile(g,field,node,s,hit,damage);
 return hit;
}
export function interceptAegisMissile(g,s,point,damage){
 if(!g.state?.ultimates?.length||!(damage>0))return false;
 for(const u of g.state.ultimates){
  if(!deployed(u)||s.team===u.team)continue;
  const n=u.nodes.find(o=>inside(o,point));
  if(!n)continue;
  const above={x:point.x,z:point.z,h:310*Math.sqrt(Math.max(0,1-sq(point,n)/AEGIS.radius**2))};
  const internal=s.kind==='bradleyMissile'&&inside(n,{x:s.originX,z:s.originZ});
  if(u.shield>0&&!internal){
   stopMissile(g,u,n,s,above,damage);
   return true;
  }
  for(const core of u.nodes)if(sq(core,point)<165**2)core.flashUntil=u.age+.145;
 }
 return false;
}
// Fallback for area damage: incoming air attacks and splashes between nodes
// can arrive without a ballistics round. Never absorb bleed or burning ticks.
export function absorbAegis(g,target,amount,attacker,kind){
 if(!g.state?.ultimates?.length||!target||!attacker||target.team===attacker.team||!(amount>0)||kind==='bleed'||kind==='burn')return amount;
 for(const u of g.state.ultimates){
  if(!deployed(u)||target.team!==u.team||!u.shield)continue;
  const n=u.nodes.find(o=>inside(o,target));
  if(!n)continue;
  const tower=target===g.state.signalTower;
  if(!tower&&(kind==='melee'||!airborne.has(attacker.reportSupport)&&inNet(u,attacker)))continue;
  const scale=tower?.7:kind==='bullet'?1:.85;
  const h=kind==='bullet'?44:105+205*Math.sqrt(Math.max(0,1-sq(n,target)/AEGIS.radius**2));
  amount-=absorb(g,u,n,amount*scale,{x:target.x,z:target.z,h});
  if(amount<=0)return 0;
 }
 return amount;
}
function closestNode(u,p){
 let best=null,d=AEGIS.reach**2;
 for(const n of u.nodes){
  if(!n.hp)continue;
  const dist=sq(n,p);
  if(dist<=d){best=n;d=dist;}
 }
 return best;
}
function validTarget(g,u,a){
 return active(a)&&a.team!==u.team&&airstrikeRearClear(g,u.team,a)&&(a.h??0)<=120&&
  (Math.abs(a.x-u.x)<(g.sightLimit??Infinity)||sharedSpotted(g,u.team,a)||inNet(u,a));
}
export function fireRail(g,u,p,auto=false){
 if(!u.charges)return {ok:false,reason:'电磁炮尚未充能。'};
 if(u.age<u.nextRail)return {ok:false,reason:'电磁炮冷却中。'};
 const targets=g.combatants();
 let point=p,best=auto?Infinity:350**2;
 for(const a of targets){
  if(!validTarget(g,u,a)||!closestNode(u,a))continue;
  const score=auto?sq(u,a)-(armor(a)||boss(a)?1e8:0):sq(a,p);
  if(score<best){best=score;point=a;}
 }
 if(!point)return {ok:false,reason:'射程内暂无目标。'};
 const n=closestNode(u,point);
 if(!n)return {ok:false,reason:'目标超出 2600 射程。'};
 const len=Math.sqrt(sq(n,point)),dx=len?(point.x-n.x)/len:u.team?-1:1,dz=len?(point.z-n.z)/len:0;
 // The beam stops at the edge of the battlefield and never scores a rear-area hit.
 const edge=(v,d,end)=>d>0?(end-v)/d:d<0?-v/d:Infinity;
 const reach=Math.min(AEGIS.reach,edge(n.x,dx,g.width),edge(n.z,dz,g.depth));
 const muzzle={x:n.x,z:n.z,h:97};
 pulse(u,'rail',muzzle,.55,{x:n.x+dx*reach,z:n.z+dz*reach,h:36});
 n.aim=dx<0?-1:1;n.fireAt=u.age;
 u.charges--;u.chargedAt=u.charges?g.time:null;u.nextRail=u.age+.85;
 g.effect('cameraShake',muzzle,{life:.22,duration:.22,strength:5,maxPixels:4,startedAt:g.time,sourceId:u.id});
 g.emit('ultimateRail',{team:u.team,supportId:u.id,...muzzle});
 const attacker=source(u,muzzle);
 for(const a of targets){
  if(a.team===u.team||!active(a)||a.h>120||!airstrikeRearClear(g,u.team,a))continue;
  const x=a.x-n.x,z=a.z-n.z,along=x*dx+z*dz;
  if(along<0||along>reach||Math.abs(x*dz-z*dx)>(armor(a)?103:45))continue;
  const impact={x:a.x,z:a.z,h:armor(a)?64:40};
  pulse(u,'burst',impact,.37);
  g.hit(a,AEGIS.railDamage,{attacker,kind:'blast',knockback:.35,impactPoint:impact});
 }
 return {ok:true};
}
export function advanceAegis(g,u){
 if(u.age<10)deployFlight(g,u);
 else for(const plane of u.planes)plane.visible=false;
 if(u.age<u.warning-1e-8)return;
 if(u.age>=u.warning+AEGIS.duration-1e-8){
  u.phase='finished';return;
 }
 if(u.charges&&u.age>=u.nextRail&&(u.charges>=3||g.time-u.chargedAt>=AEGIS.autoDelay)){
  const result=fireRail(g,u,null,true);
  if(!result.ok)u.nextRail=u.age+.45;
 }
}
