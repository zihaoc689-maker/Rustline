// Independent 3-D air-to-ground trajectories. Each tick is swept, so high
// speed rounds cannot skip a target between two sampled positions.
import {airstrikeRearClear} from './fortifications.js';
import {groundVehicleHitVolumes} from './ground-vehicle-collision.js';
import {sweepAegisMissile} from './ultimate-air-defense.js';
import {active,armor,boss,source} from './ultimate-air-shared.js';

export function droneAimHeight(a){
 if(armor(a))return a.ultimateKind==='leviathan'?105:68;
 if(boss(a))return 141;
 if(a.monsterVariant==='titan')return 68;
 return a.prone?11:a.crouched?29:a.supportRole==='heavy'?46:36;
}

// Slab intersection on the bounded segment. Avoid constructing three
// arrays for each muzzle/cover candidate during simultaneous volleys.
function box(b,len,x1,x2,z1,z2,h1,h2){
 let lo=0,hi=len;
 if(Math.abs(b.dx)<1e-8){if(b.x<x1||b.x>x2)return Infinity;}
 else{
  const near=(x1-b.x)/b.dx,far=(x2-b.x)/b.dx;
  lo=Math.max(lo,Math.min(near,far));hi=Math.min(hi,Math.max(near,far));
  if(hi<lo)return Infinity;
 }
 if(Math.abs(b.dz)<1e-8){if(b.z<z1||b.z>z2)return Infinity;}
 else{
  const near=(z1-b.z)/b.dz,far=(z2-b.z)/b.dz;
  lo=Math.max(lo,Math.min(near,far));hi=Math.min(hi,Math.max(near,far));
  if(hi<lo)return Infinity;
 }
 if(Math.abs(b.dh)<1e-8){if(b.h<h1||b.h>h2)return Infinity;}
 else{
  const near=(h1-b.h)/b.dh,far=(h2-b.h)/b.dh;
  lo=Math.max(lo,Math.min(near,far));hi=Math.min(hi,Math.max(near,far));
 }
 return hi<lo?Infinity:lo;
}
function unitHit(b,len,a,cache){
 if(armor(a)){
  let volumes=cache.get(a);
  if(!volumes){volumes=groundVehicleHitVolumes(a);cache.set(a,volumes);}
  if(volumes.length){
   let best=Infinity;
   for(const v of volumes){
    const along=box(b,len,v.minX,v.maxX,v.minZ,v.maxZ,v.minH,v.maxH);
    if(along<best)best=along;
   }
   return best;
  }
 }
 const r=armor(a)?106:boss(a)?120:a.prone?45:Math.max(18,a.radius||19);
 const h=a.h||0;
 return box(b,len,a.x-r,a.x+r,a.z-r,a.z+r,h,h+2*droneAimHeight(a));
}
function fly(g,u,b,frame,dt){
 const budget=b.range-b.distance,len=Math.min(b.speed*dt,budget);
 let contact=b.dh<0?-b.h/b.dh:Infinity,body=null,wall=null;
 const lowest=Math.min(b.h,b.h+b.dh*len);
 if(lowest<=frame.maxH)for(const item of frame.targets){
  const a=item.unit;
  if(lowest>item.top||Math.abs(a.x-b.x)>len+item.span||Math.abs(a.z-b.z)>len+item.span||!active(a))continue;
  const t=unitHit(b,len,a,frame.volumes);
  if(t<contact){contact=t;body=a;}
 }
 for(const c of g.covers){
  if(lowest>(c.h??70)||c.team===b.team||Math.abs(c.x-b.x)>len+c.w*.5||Math.abs(c.z-b.z)>len+c.d*.5||
   !g.blocksBulletFor(c,b.team)||!airstrikeRearClear(g,b.team,c))continue;
  const t=box(b,len,c.x-c.w/2,c.x+c.w/2,c.z-c.d/2,c.z+c.d/2,0,c.h??70);
  if(t<contact){contact=t;wall=c;body=null;}
 }
 const d=Math.min(contact,len),p={x:b.x+b.dx*d,z:b.z+b.dz*d,h:Math.max(0,b.h+b.dh*d)};
 if(!airstrikeRearClear(g,b.team,p)||p.x<0||p.x>g.width||p.z<0||p.z>g.depth)return false;
 if(frame.shields&&sweepAegisMissile(g,b,b,p,b.damage))return false;
 b.age+=d/b.speed;b.distance+=d;Object.assign(b,p);
 if(contact>len)return budget>len;
 const from=source(u,{x:b.originX,z:b.originZ,h:b.originH});
 if(body){
  const amount=armor(body)?b.armorDamage:b.damage;
  const dealt=g.hit(body,amount,{attacker:from,kind:'bullet',impactPoint:p});
  if(dealt>0)u.contacts++;
 }else if(wall)g.damageCover(wall,b.damage,from,'bullet',p);
 if(!body||!armor(body))g.effect('spark',p,{life:.1,duration:.1});
 g.emit('bulletImpact',{...p,team:b.team,weapon:'droneMG',supportId:u.id,projectileId:b.id,targetId:body?.id});
 return false;
}
export function advanceDroneRounds(g,u,foes,dt){
 const frame={targets:[],volumes:new Map(),maxH:0,
  shields:g.state.ultimates.some(a=>a.kind==='aegis'&&a.team!==u.team&&a.shield>0)};
 // The same ordered target and armour list applies to every airborne
 // round for this tick. Health is still rechecked at individual contact.
 for(const unit of foes){
  if(!airstrikeRearClear(g,u.team,unit))continue;
  const vehicle=armor(unit),top=vehicle?Infinity:(unit.h||0)+2*droneAimHeight(unit);
  const span=vehicle?(unit.ultimateKind==='leviathan'?555:299):boss(unit)?155:78;
  frame.targets.push({unit,top,span});frame.maxH=Math.max(top,frame.maxH);
 }
 let i=0;
 for(const b of u.rounds)if(fly(g,u,b,frame,dt))u.rounds[i++]=b;
 u.rounds.length=i;
}
