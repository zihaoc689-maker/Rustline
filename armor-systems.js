// Per-vehicle failures. Coordinates are normalized against the same deck and
// facing as the hit test. There is no extra collider on the wheels or barrel.
import {groundVehicleHull} from './ground-vehicle-collision.js';
import {sample} from './operations.js';

export const SYSTEMS=Object.freeze({
 drive:{name:'行走机构',detail:'移速降低 38%，严重时停驶 2 秒'},
 engine:{name:'发动机',detail:'起步加速度降低 50%'},
 gun:{name:'主武器',detail:'射速降低 32%，严重时停火 2 秒'},
 turret:{name:'炮塔',detail:'转速降低 45%'},
 optic:{name:'观瞄镜',detail:'自主索敌距离降低 40%，散布增加 45%'},
 rack:{name:'弹药舱',detail:'如未修复，被击毁时可能殉爆'},
 aps:{name:'主动防御',detail:'暂停拦截，备弹仍会补充'},
});
export function moduleAt(v,point){
 const p=point?.visibleArmorContact??point,box=groundVehicleHull(v);
 if(!box||!Number.isFinite(p?.x)||!Number.isFinite(p.h))return null;
 const dir=v.direction||(v.team?-1:1),turret=v.cannon?.facing??dir;
 const y=(p.h-box.minH)/box.height;
 const x=(p.x-(box.minX+box.maxX)/2)/(box.maxX-box.minX);
 if(y<.53)return 'drive';
 if(y<1)return x*dir<-.20?'engine':Math.abs(x)<.17?'rack':'turret';
 if(y>1.45&&v.ztz100Defense&&Math.abs(x)>.058)return 'aps';
 if(y>1.32)return 'optic';
 return x*turret>.07?'gun':x*turret<-.09?'rack':'turret';
}
export function damageModule(g,v,impact,amount){
 if(!g.front||v.hp<=0||v.bannerTruck||!impact||amount<=0||g.time<(v.systemsReady??0))return;
 const part=moduleAt(v,impact);
 if(!part||v.faults?.[part]||Object.keys(v.faults??{}).length>=2)return;
 // Light fire only chips the module per hit. A single pellet cannot jam a gun.
 const heavy=amount>=v.maxHp*.08;
 const pressure=v.wear??={};
 const wear=pressure[part]=(pressure[part]||0)+amount/v.maxHp;
 const roll=sample(g.config.seed,v.id*1601+Math.round(g.time*60));
 if(wear<.24&&(!heavy||roll>=Math.min(.60,.19+amount/v.maxHp)))return;
 const severe=amount>=v.maxHp*.2||wear>=.34;
 const faults=v.faults??={};
 faults[part]={at:g.time,left:16,lockUntil:g.time+(severe?2:0)};
 pressure[part]=0;
 v.systemsReady=g.time+3;
 g.emit('moduleHit',{unitId:v.id,part,severe,x:v.x,z:v.z,team:v.team});
 g.effect('faultSpark',impact.visibleArmorContact??impact,{duration:.65,life:.65,seed:v.id,targetId:v.id});
}
export function repairModules(g,v,dt,station){
 if(!g.front||v.hp<=0||!dt)return;
 if(station&&v.wear)delete v.wear;
 if(!v.faults)return;
 const engineer=g.time<(v.mendingUntil??0);
 for(const [key,f] of Object.entries(v.faults)){
  f.left-=dt*(station?8:engineer?4:g.time-v.lastArmorDamageAt>=3?1:0);
  if(f.left>1e-6)continue;
  delete v.faults[key];
  g.emit('moduleRestored',{unitId:v.id,team:v.team,part:key});
 }
 if(!Object.keys(v.faults).length)delete v.faults;
}
export function driveFactor(v,now){
 const f=v.faults?.drive;
 return !f?1:now<f.lockUntil?0:.62;
}
export const isPrimary=actor=>actor?.weaponVehicle?.cannon===actor||actor?.weaponVehicle?.autocannons?.includes(actor);
export function moduleSight(observer,range){
 const v=observer?.weaponVehicle??observer;
 return v?.faults?.optic?Math.min(1650,range)*.6:range;
}
export function prepareCookoff(g,v,source){
 if(!g.front||!v.faults?.rack||source?.reportSupport==='nuke'||sample(g.config.seed,v.id*797+15)>.52)return;
 v.cookoffAt=g.time+.45;
 v.turretEjected=v.kind==='tank';
 g.front.cookoffs.push({x:v.x,z:v.z,at:v.cookoffAt,team:v.team,id:v.id});
}
export function advanceCookoffs(g){
 const list=g.front.cookoffs;
 for(let i=list.length-1;i>=0;i--){
  const f=list[i];
  if(g.time<f.at)continue;
  list.splice(i,1);
  g.effect('explosion',f,{life:.64,duration:.64,radius:170});
  g.emit('explosion',{x:f.x,z:f.z,team:f.team,weapon:'AbramsCannon',support:true});
  g.emit('cookoff',{unitId:f.id,team:f.team,x:f.x,z:f.z});
  for(const u of g.combatants()){
   if(u.hp<=0||u.h>90||u.state==='ride'||u.team===f.team)continue;
   const d=Math.hypot(u.x-f.x,u.z-f.z);
   if(d<170)g.hit(u,230*(1-d/170),{kind:'blast',attacker:{...f,hostileOnly:true,reportSupport:'cookoff'},knockback:.22});
  }
 }
}
