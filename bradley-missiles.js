import {mistCanSee,mistAim} from './banner-rules.js';
import {bonuses,isAce} from './veterancy.js';
import {clamp} from './catalog.js';
import {detonateMissile} from './missile-support.js';
import {sweepAegisMissile} from './ultimate-air-defense.js';
import {emitMissileSmoke} from './missile-smoke.js';
import {sweepZtz100Missile} from './ztz100-passives.js';

export const BRADLEY_MISSILE_RULES=Object.freeze({COUNT:2,INTERVAL:.65,DAMAGE:600,BLAST_RADIUS:150,SPEED:900,ARC_HEIGHT:90});

/** Sampling earlier ages drives the visible smoke trail along the real flight. */
export function bradleyMissilePose(p,age=p.age){
 const progress=clamp(age/p.flightSeconds,0,1),dx=p.targetX-p.originX,dz=p.targetZ-p.originZ,phase=age<0?'pending':progress>=1-1e-8?'impact':'flight';
 if(p.volley==='vertical'){
  const t=progress,t2=t*t;
  const h=p.originH*(1-t2)+1160*t*(1-t);
  return {x:p.originX+dx*t2,z:p.originZ+dz*t2,h,progress,phase,visible:phase==='flight',direction:dx>=0?1:-1,
   vx:2*t*dx/p.flightSeconds,vz:2*t*dz/p.flightSeconds,vh:(1160*(1-2*t)-2*t*p.originH)/p.flightSeconds};
 }
 return {x:p.originX+dx*progress,z:p.originZ+dz*progress,h:p.originH*(1-progress)+BRADLEY_MISSILE_RULES.ARC_HEIGHT*Math.sin(Math.PI*progress),
  progress,phase,visible:phase==='flight',direction:dx>=0?1:-1,
  vx:dx/p.flightSeconds,vz:dz/p.flightSeconds,vh:(-p.originH+BRADLEY_MISSILE_RULES.ARC_HEIGHT*Math.PI*Math.cos(Math.PI*progress))/p.flightSeconds};
}

function missileTarget(game,vehicle,origin){
 return (game.combatants?.()||game.units).filter(u=>u.team!==vehicle.team&&u.hp>0&&!u.invulnerable&&!['death','ride','wounded'].includes(u.state)&&u.h<=100&&u.x>=0&&u.x<=game.width&&u.z>=0&&u.z<=game.depth&&mistCanSee(game,vehicle,u))
  .sort((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z)||String(a.id).localeCompare(String(b.id)))[0];
}

const volleyFields={
 entry:{shots:'entryMissileShots',time:'entryMissileTime',next:'nextEntryMissileAt'},
 retreat:{shots:'missileShots',time:'retreatTime',next:'nextRetreatMissileAt'},
};

/** Movement supplies exact on-field approach and reversal slices. */
export function scheduleBradleyMissiles(game,vehicle,segments,frameDt){
 const rules=BRADLEY_MISSILE_RULES,launches=[];
 const planned={entry:vehicle.entryMissileShots??0,retreat:vehicle.missileShots??0};
 vehicle.missiles??=[];game.supportMissiles??=[];
 for(const segment of segments){
  const volley=segment.volley??'retreat',fields=volleyFields[volley];
  const start=vehicle[fields.time]??0,end=start+segment.duration;
  let due=Math.max(start,vehicle[fields.next]??0);
  while(planned[volley]<rules.COUNT&&due<=end+1e-9){
   const local=clamp(due-start,0,segment.duration);
   launches.push({vehicle,volley,offset:segment.offset+local,position:segment.positionAt(local),volleyTime:due,frameDt});
   planned[volley]++;
   due+=rules.INTERVAL;
   // Adjacent route slices must not schedule the same launch twice.
   vehicle[fields.next]=due;
  }
  vehicle[fields.time]=end;
 }
 return launches;
}

function launchMissile(game,event){
 const {vehicle,position,offset,frameDt,volley,volleyTime}=event,rules=BRADLEY_MISSILE_RULES,fields=volleyFields[volley];
 const tube=vehicle[fields.shots]??0;
 if(vehicle.destroyed||vehicle.state==='death'||vehicle.hp<=0||tube>=rules.COUNT)return;
 const target=missileTarget(game,vehicle,position);
 if(!target){
  vehicle[fields.next]=Math.min(vehicle[fields.next]??0,volleyTime);
  return;
 }
 const facing=vehicle.cannon?.facing||vehicle.direction,originX=position.x-36*facing,originZ=position.z,originH=tube===0?105.2:90.8;
 const aim=mistAim(game,vehicle,target);
 const targetX=aim.x,targetZ=aim.z,flightSeconds=Math.max(.12,Math.hypot(targetX-originX,targetZ-originZ,originH)/rules.SPEED);
 const p={id:++game.id,kind:'bradleyMissile',volley,sourceId:vehicle.id,team:vehicle.team,ownerFaction:vehicle.ownerFaction,tube,originX,originZ,originH,targetX,targetZ,targetH:0,targetId:target.id,flightSeconds,age:0,damage:rules.DAMAGE*bonuses(vehicle).damage,ace:isAce(vehicle),radius:rules.BLAST_RADIUS,speed:rules.SPEED,impacted:false,launchedAt:game.time-frameDt+offset,launchAge:vehicle.age-frameDt+offset};
 Object.assign(p,bradleyMissilePose(p));game.supportMissiles.push(p);vehicle.missiles.push(p);vehicle[fields.shots]=tube+1;
 vehicle[fields.next]=volleyTime+rules.INTERVAL;
 game.emit('missileLaunch',{team:vehicle.team,kind:'bradleyMissile',volley,supportId:vehicle.id,projectileId:p.id,tube,targetId:target.id,x:originX,z:originZ,h:originH,targetX,targetZ,launchedAt:p.launchedAt,launchAge:p.launchAge});
}

function advanceProjectiles(game,dt,frameOffset=0){
 const projectiles=game.supportMissiles??[];
 const ordered=[...projectiles].sort((a,b)=>(a.flightSeconds-a.age)-(b.flightSeconds-b.age)||a.id-b.id);
 for(const p of ordered){
  if(p.volley==='vertical'){
   const a=game.combatants().find(v=>v.id===p.targetId&&v.hp>0&&v.state!=='wounded'&&v.state!=='ride');
   if(a){
    const f=1-Math.exp(-12*dt);
    p.targetX+=(a.x-p.targetX)*f;p.targetZ+=(a.z-p.targetZ)*f;
   }
  }
  const startAge=p.age,endAge=Math.min(startAge+dt,p.flightSeconds),target={x:p.targetX,z:p.targetZ,h:0};
  p.prevX=p.x;p.prevZ=p.z;p.prevH=p.h;
  let interceptAge;
  for(let age=startAge;age+1e-9<endAge;){
   const nextAge=Math.min(age+1/30,endAge);
   const from=bradleyMissilePose(p,age),to=bradleyMissilePose(p,nextAge);
   const hit=sweepAegisMissile(game,p,from,to,p.damage)??sweepZtz100Missile(game,p,from,to,target,p.radius);
   if(hit){
    const span=Math.hypot(to.x-from.x,to.z-from.z,to.h-from.h);
    interceptAge=age+(nextAge-age)*Math.hypot(hit.x-from.x,hit.z-from.z,hit.h-from.h)/span;
    Object.assign(p,hit);
    break;
   }
   age=nextAge;
  }
  p.age+=dt;
  emitMissileSmoke(game,p,bradleyMissilePose,0,interceptAge??p.flightSeconds,dt,frameOffset);
  if(interceptAge!==undefined){
   p.intercepted=p.impacted=true;
   projectiles.splice(projectiles.indexOf(p),1);
   continue;
  }
  Object.assign(p,bradleyMissilePose(p));
  if(p.phase!=='impact')continue;
  p.impacted=true;detonateMissile(game,p,{damage:p.damage,radius:p.radius});projectiles.splice(projectiles.indexOf(p),1);
 }
}

/** Process impacts before the next launch, so dead targets are reselected at any dt. */
export function updateBradleyMissiles(game,dt,launches=[]){
 let elapsed=0;launches.sort((a,b)=>a.offset-b.offset||a.vehicle.id-b.vehicle.id);
 for(const event of launches){advanceProjectiles(game,Math.max(0,event.offset-elapsed),elapsed);elapsed=event.offset;launchMissile(game,event);}
 advanceProjectiles(game,Math.max(0,dt-elapsed),elapsed);
 for(const s of new Set([...game.supports,...launches.map(e=>e.vehicle)]))if(s.kind==='armor'&&s.missiles)s.missiles=s.missiles.filter(p=>!p.impacted);
}
