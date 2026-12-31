// A projectile can cause one near miss per soldier. Use only the part of the
// segment actually flown, after the first obstacle and active defence tests.
export function pressureCells(game,combatants){
 if(!game.front)return;
 const cells=new Map();
 for(const u of combatants){
  if(u.kind!=='human'||u.supportRole==='runner'||u.hp<=0||u.h>5||['wounded','death','ride'].includes(u.state))continue;
  const key=(u.x>>7)+((u.z>>7)<<12);
  let bucket=cells.get(key);
  if(!bucket)cells.set(key,bucket=[]);
  bucket.push(u);
 }
 return cells;
}
export function passingFire(g,cells,b,length){
 if(!cells||length<=0||b.h>139||b.weapon==='HeavyFlamethrower'||b.canisterShell)return;
 const radius=b.blastRadius?98:75;
 const x0=b.prevX,z0=b.prevZ,dx=b.x-x0,dz=b.z-z0,q=dx*dx+dz*dz;
 if(!(q>0))return;
 const xmin=(Math.min(x0,b.x)-radius)>>7,xmax=(Math.max(x0,b.x)+radius)>>7;
 const zmin=(Math.min(z0,b.z)-radius)>>7,zmax=(Math.max(z0,b.z)+radius)>>7;
 for(let z=zmin;z<=zmax;z++)for(let x=xmin;x<=xmax;x++){
  const bucket=cells.get(x+(z<<12));if(!bucket)continue;
  for(const u of bucket){
   if(u.team===b.team||g.time<(u.pressureAt??-1)+.065)continue;
   // Perpendicular crossing, not the nearest point on every tick.
   const a=u.x-x0,c=u.z-z0,t=(a*dx+c*dz)/q;
   if(t<0||t>=1)continue;
   const d2=(a-dx*t)**2+(c-dz*t)**2;
   if(d2>=radius*radius)continue;
   const base=b.blastRadius?31:b.canisterFragment?8:16;
   pressInfantry(g,u,base*(1-.48*d2/(radius*radius)));
  }
 }
}
export function pressInfantry(g,u,n){
 if(!g.front||u.kind!=='human'||u.supportRole==='runner'||u.hp<=0||u.state==='wounded'||g.time<(u.pressureAt??-1)+.065)return;
 if(g.time<u.tideRushUntil)n*=.3;
 if(g.time<u.levEscortUntil)n*=.6;
 const was=u.pressure??0;
 u.pressure=Math.min(100,was+n*(u.covering||u.prone?.58:u.crouched?.8:1)*(u.supportRole==='heavy'?.72:1));
 u.pressureAt=g.time;
 if(was<72&&u.pressure>=72)g.emit('pinned',{unitId:u.id,team:u.team,x:u.x,z:u.z});
}
export const suppression=u=>u.pressure>=72?3:u.pressure>=45?2:u.pressure>=20?1:0;
export function infantryPace(u){
 const level=suppression(u);
 return (u.tidePace??1)*(u.prone?.64:u.sprinting?1.38:1)*(u.limping?.82:1)*(level===3?.72:level===2?.85:1);
}
export function handlingMultiplier(actor){
 const v=actor.weaponVehicle;
 if(v)return v.faults?.optic?1.45:1;
 if(actor.kind!=='human')return 1;
 return (actor.prone?.68:actor.sprinting?1.85:1)*[1,1.16,1.40,1.72][suppression(actor)];
}
export function updateStance(g,u,dt){
 if(!g.front||u.kind!=='human'||u.supportRole==='runner')return;
 if(u.pressure>0&&g.time-u.pressureAt>.65)u.pressure=Math.max(0,u.pressure-dt*(u.covering?42:27));
 if(u.id===g.playerId)return;
 u.sprinting=false;
 u.limping=u.hp>0&&u.hp<u.maxHp*.27;
 u.prone=u.hp>0&&u.pressure>=72&&u.state!=='wounded'&&!u.order&&!u.action&&!u.covering&&!u.mounted&&
  !u.toss&&!u.infantryEvade&&!u.garrisonRole&&u.tacticalState!=='retreat'&&u.h<=1;
 if(u.prone){u.crouched=true;u.autoCrouch=true;}
 else if(u.autoCrouch){u.crouched=false;delete u.autoCrouch;}
}
export function chooseStance(g,u,i){
 if(!g.front||u.kind!=='human'||u.supportRole==='runner')return;
 u.limping=u.hp>0&&u.hp<u.maxHp*.27;
 u.prone=i.prone&&!u.mounted&&!u.covering&&!u.action&&u.state!=='wounded'&&!u.toss&&u.h<=1;
 u.crouched=!!(u.prone||i.crouch||u.covering);u.autoCrouch=false;
 u.sprinting=!!(i.run&&!u.crouched&&!u.mounted&&!u.action&&!u.limping&&!i.fire&&(i.x||i.z)&&u.state!=='wounded');
}
import {nearestShelter} from './field-debris.js';
export function seekCover(g,u,dt,enemy){
 if(!(u.pressure>=45)||u.order||u.mounted||u.action||u.garrisonRole||u.covering||u.infantryEvade||
  u.supportRole==='runner'||!enemy||u.prone||!g.front)return false;
 if(!(u.coverCheck>g.time)){
  u.coverCheck=g.time+.45;
  let goal=nearestShelter(g,u,218);
  if(goal&&g.lineBlocked(u,goal))goal=null;
  let best=goal?Math.hypot(u.x-goal.x,u.z-goal.z):248;
  for(const c of g.covers){
   if(c.type==='pk'||c.hp<=0||Math.abs(c.x-u.x)>240||Math.abs(c.z-u.z)>215)continue;
   const side=enemy.x>c.x?-1:1;
   const p={x:c.x+side*(c.w*.5+31),z:c.z};
   const cost=Math.hypot(p.x-u.x,p.z-u.z)+(p.x-u.x)*side*-.12;
   if(cost<best&&p.x>20&&p.x<g.width-20&&!g.lineBlocked(u,p)){best=cost;goal=p;}
  }
  u.shelter=goal;
 }
 const p=u.shelter;
 if(!p||Math.hypot(p.x-u.x,p.z-u.z)<25)return false;
 g.navigate(u,p,dt,true);return true;
}
