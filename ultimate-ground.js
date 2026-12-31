// Visible hulls and troops are ordinary combatants; a call only owns its
// deployment schedule. All clocks and targeting state survive snapshot/restore.
import {clamp,distance} from './catalog.js';
import {WEAPONS} from './arsenal.js';
import {armoredFiringPoint} from './ballistics.js';
import {initializeVehicleAim,slewVehicleAim,vehicleAimWithinArc} from './vehicle-aim.js';
import {bradleyMissilePose} from './bradley-missiles.js';
import {initializeZtz100Defense} from './ztz100-passives.js';
import {groundVehicleClearance} from './ground-vehicle-collision.js';
import {LEV_LAYOUT,LEV_ROOF,LEV_FAILURES,levBurst,levTurretX,levHeight,auxRoot} from './leviathan-layout.js';
import {alignLeviathanGun} from './leviathan-layout.js';
import {fitBradleyCannon,BRADLEY_INITIAL_DELAY,bradleyTiming,inVehicleArc,vehicleCombatRange,updateVehicleWeapon} from './bradley-cannon.js';

export const LEVIATHAN=Object.freeze({
 hp:30000,speed:.55,serviceCap:.60,escortRadius:500,
 missileRange:2050,missileSalvo:4,missilePeriod:12,
});
export const BLACK_TIDE=Object.freeze({count:120,main:72,flank:24,rush:15,charge:8,rushSpeed:1.20});
const tag=u=>({ultimateId:u.id,ultimateKind:u.kind});
const living=u=>u.hp>0&&u.state!=='death';
const hostile=(t,a)=>a.team!==t.team&&living(a)&&!a.invulnerable&&a.h<=100&&!['wounded','ride'].includes(a.state);
const armored=a=>a.kind==='tank'||a.vehicleKind==='bradley';

export function groundProtection(g,target,attacker,kind,point){
 if(target.kind==='human'&&kind==='blast'&&target.levEscortUntil>g.time)return .75;
 if(target.ultimateKind!=='leviathan'||!attacker||kind==='burn'||kind==='mist')return 1;
 const incoming=point?.projectile;
 const dx=Number.isFinite(incoming?.dx)?-incoming.dx:attacker.x-target.x;
 const dz=Number.isFinite(incoming?.dz)?-incoming.dz:attacker.z-target.z;
 if(!Number.isFinite(dx)||!Number.isFinite(dz))return 1;
 const forward=dx*target.direction;
 if(Math.abs(forward)<Math.abs(dz))return .9;
 return forward>0?.7:1;
}

export {auxRoot};
export const LEV_GUNS=LEV_LAYOUT.aux;
function fitBattery(tank,restoring=false){
 // Early v3.20 saves had two actors in the same roof socket. Keep the visible
 // one's aim, drop its duplicate, and preserve the rear gun's cooldown.
 if(tank.levGuns.length===6)tank.levGuns.splice(3,1);
 for(const [i,gun] of tank.levGuns.entries()){
  const previous=gun.weapon;
  gun.levMount=i;
  gun.id=tank.id+':aux'+i;
  gun.weapon=i<2?'BradleyCannon':'AbramsRemote';
  gun.baseInterval=1/WEAPONS[gun.weapon].rate;
  if(i<2){
   if(restoring&&(!gun.bradleyClock||previous!=='BradleyCannon')){
    // Convert fractional time left on the former high-speed battery once.
    const old=gun.shotInterval||1/(WEAPONS[previous].rate*(gun.fireRateMultiplier||1));
    const {rate}=bradleyTiming(tank,1,tank.moving?1:0);
    const interval=gun.baseInterval/rate;
    gun.cooldown=gun.shotInterval?clamp(gun.cooldown/old,0,1)*interval:Math.min(BRADLEY_INITIAL_DELAY,gun.cooldown);
    if(gun.shotInterval)gun.shotInterval=interval;
    if(gun.shotSpread?.weapon==='BradleyCannon')gun.shotSpread.interval=interval;
    else delete gun.shotSpread;
    gun.fireRateMultiplier=rate;
    gun.allOutAttackUntil=tank.allOutAttackUntil;
   }
   gun.bradleyClock=true;
   fitBradleyCannon(gun);
  }
 }
 tank.remote=tank.levGuns[LEV_ROOF];
}
function configure(tank,call,game){
 Object.assign(tank,tag(call),{name:'陆地战列舰 · 利维坦',speedMultiplier:LEVIATHAN.speed,
  hp:LEVIATHAN.hp,maxHp:LEVIATHAN.hp,radius:98,levAuxDamage:[0,0],levSalvoAt:game.time+2,
  levTubeAt:[-100,-100],levLids:[-100,-100,-100,-100]});
 game.veterancy?.live.delete(tank.id);delete tank.veteran;
 Object.assign(tank.cannon,tag(call),{damageMultiplier:1.65,explosiveRadius:295,weaponRangeMultiplier:1.18,levTube:0,
  fireRateMultiplier:2,projectileSpeedMultiplier:1.07});
 initializeZtz100Defense(tank);
 tank.levGuns=LEV_GUNS.map((mount,i)=>{
  const facing=tank.direction*Math.sign(mount.pivot-mount.tip);
  const {x,h,length}=auxRoot(tank,i,facing);
  const gun={...tank.remote,...tag(call),
   x,z:tank.z,h:0,muzzleHeight:h,muzzleForward:length,
   facing,cooldown:i<2?BRADLEY_INITIAL_DELAY:i*.055,nextScan:0};
  return initializeVehicleAim(gun,tank);
 });
 fitBattery(tank);
}
export function restoreLeviathanMounts(tank){
 if(tank.levGuns)fitBattery(tank,true);
 for(const gun of tank.levGuns??[])Object.defineProperty(gun,'weaponVehicle',{value:tank});
}

function deployLeviathan(g,u){
 const dir=u.team?-1:1,tower=g.state.signalTower,base=g.coalitionBase?.(u.ownerFaction);
 const z=tower?tower.z:u.z;
 const targetX=tower?tower.x+640:g.width/2,midZ=clamp(z,120,g.depth-120);
 const opts={supportFaction:'lev',ownerFaction:u.ownerFaction??'Russia',faction:'Russia',kind:'tank',x:dir===1?512:g.width-512,z:midZ,targetX,targetZ:midZ};
 const v=g.spawnUnit(u.team,opts);configure(v,u,g);
 // Choose an actual reachable lane before leaving the depot. Narrow bends,
 // barricades and different map widths rule out simple proportional spawns.
 const margin=groundVehicleClearance(v);
 let best;
 const depot=tower?tower.x-735:dir===1?margin.x+4:g.width-margin.x-4;
 const zs=tower?[midZ,base?.z??midZ,...(g.map.coalitionBases??[]).map(b=>b.z)]:[midZ];
 const lanes=g.map.openingTankLanes??[g.depth*.2,g.depth*.8];
 const alternatives=[...zs,...lanes,g.depth/2,midZ-160,midZ+160,g.depth*.12,g.depth*.88];
 for(const lane of alternatives){
  v.x=depot;v.z=clamp(lane,margin.z,g.depth-margin.z);g.resolveCover(v,0,0);
  const path=g.route(v,v.deployTarget),end=path.at(-1)??v;
  const error=distance(end,v.deployTarget);
  const score=error*20+Math.abs(v.z-z)+Math.abs(v.x-depot)*2;
  if(!best||score<best.score)best={score,x:v.x,z:v.z,end:{x:end.x,z:end.z}};
  if(error<10&&Math.abs(v.z-z)<60)break;
 }
 v.x=best.x;v.z=best.z;v.deployTarget=best.end;
 v.aimX=v.x+dir*1200;v.aimZ=v.z;
 u.unitId=v.id;u.entrance={x:v.x,z:v.z};
 g.effect('cameraShake',v,{life:.65,duration:.65,strength:10,startedAt:g.time,sourceId:v.id});
 g.emit('leviathanDeployed',{unitId:v.id,x:v.x,z:v.z,team:v.team});
}

function launch(g,tank,enemies){
 if(g.time+1e-8<tank.levSalvoAt)return;
 const range=LEVIATHAN.missileRange;
 const tried=tank.levTargets??=[];
 let target=null,best=Infinity;
 for(const a of enemies){
  if(!hostile(tank,a))continue;
  const d=distance(tank,a);
  if(d>range||!g.aiCanAcquire(tank,a,range,d))continue;
  const score=d+(tried.includes(a.id)?4800:0)-(armored(a)?2400:0);
  if(score<best){best=score;target=a;}
 }
 if(!target){tank.levSalvoAt=g.time+.4;return;}
 const tube=tried.length,originX=levTurretX(tank,LEV_LAYOUT.launcher[0]),originZ=tank.z,originH=levHeight(LEV_LAYOUT.launcher[1]);
 const targetX=target.x,targetZ=target.z;
 const p={id:++g.id,kind:'bradleyMissile',ultimateId:tank.ultimateId,ultimateKind:'leviathan',sourceId:tank.id,volley:'vertical',
  team:tank.team,ownerFaction:tank.ownerFaction,tube,originX,originZ,originH,targetX,targetZ,targetH:0,targetId:target.id,
  flightSeconds:1+Math.hypot(targetX-originX,targetZ-originZ)/1350,age:0,damage:975,radius:192,speed:1350,impacted:false,launchedAt:g.time};
 Object.assign(p,bradleyMissilePose(p));g.supportMissiles.push(p);
 g.emit('missileLaunch',{team:tank.team,kind:p.kind,volley:p.volley,supportId:tank.id,projectileId:p.id,tube,targetId:target.id,
  x:originX,z:originZ,h:originH,targetX,targetZ,launchedAt:p.launchedAt});
 tank.levLids[tube]=g.time;
 tried.push(target.id);
 const complete=tried.length>=LEVIATHAN.missileSalvo;
 tank.levSalvoAt=g.time+(complete?LEVIATHAN.missilePeriod:.23)/(tank.hp<tank.maxHp*.25?1.35:1);
 if(complete)tank.levTargets=[];
}
function chooseAuxTarget(g,tank,gun,i,enemies){
 let result=null,best=Infinity;
 const range=vehicleCombatRange(gun),originX=gun.x,center=i<2?auxRoot(tank,i).center:0;
 for(const e of enemies){
  if(!hostile(tank,e))continue;
  if(i<2){
   gun.x=auxRoot(tank,i,Math.sign(e.x-center)||gun.facing).x;
   if(!inVehicleArc(g,tank,gun,e,range))continue;
  }
  const d=distance(gun,e);if(i>=2&&d>range)continue;
  const score=d+(armored(e)?(i<2?-200:880):0)+((e.x-gun.x)*(gun.x-tank.x)<0?435:0);
  if(score>=best||i>=2&&(!g.aiCanAcquire(tank,e,range,d)||!vehicleAimWithinArc(gun,e))||g.lineBlocked(gun,e))continue;
  result=e;best=score;
 }
 gun.x=originX;
 return result;
}

export function fireLeviathanAux(g,tank,enemies,dt,disabled){
 const rage=tank.hp<.25*tank.maxHp;
 const {rate,cooldownDt}=bradleyTiming(tank,dt,tank.moving?tank.driveElapsed||dt:0);
 for(const [i,gun] of tank.levGuns.entries()){
  const auto=i<2,broken=auto&&tank.levAuxDamage[i]>0;
  const safe=disabled||broken||tank.order?.directive==='silent'||g.time<gun.flakHoldUntil;
  let root=auxRoot(tank,i);
  Object.assign(gun,{x:root.x,z:root.z,muzzleHeight:root.h,ammo:99999});
  // Revalidate the actual socket before each shot, including after a reversal.
  if(!safe&&(auto||g.time+1e-8>=gun.nextScan)){
   gun.levTarget=chooseAuxTarget(g,tank,gun,i,enemies)?.id;
   gun.nextScan=g.time+.18+.017*i;
  }
  const enemy=!safe&&gun.levTarget&&enemies.find(e=>e.id===gun.levTarget);
  if(enemy){
   root=auxRoot(tank,i,Math.sign(enemy.x-root.center)||gun.facing);
   gun.x=root.x;
  }
  if(auto){
   updateVehicleWeapon(g,tank,gun,enemy,dt,'secondary',rate,cooldownDt);
   continue;
  }
  const mgRate=rage?1.35:1;
  const left=gun.cooldown*(gun.fireRateMultiplier??1)/mgRate;
  gun.cooldown=left>dt+1e-9?left-dt:0;
  gun.fireRateMultiplier=mgRate;
  if(!enemy)continue;
  const point=armoredFiringPoint(enemy)??{x:enemy.x,z:enemy.z,armorAimHeight:enemy.kind==='monster'?49:56};
  const axis=slewVehicleAim(gun,point,dt);
  alignLeviathanGun(gun,axis,g.depth);
  if(!axis.aligned||axis.limited||gun.cooldown>1e-8||!g.fire(gun,axis))continue;
  const b=g.bullets.at(-1);
  g.effect('hmgMuzzle',b,{life:.065,duration:.065,unitId:gun.id,sourceId:tank.id,team:tank.team,
   weapon:gun.weapon,dx:axis.dx,dz:axis.dz,tankBore:b.tankBore});
 }
 if(!disabled&&tank.order?.directive!=='silent')launch(g,tank,enemies);
}

function platformTick(g,u,dt){
 const v=g.findControllable(u.unitId)??g.armorWrecks.find(a=>a.id===u.unitId);
 if(!v){u.phase='finished';return;}
 if(!living(v)){
  const age=g.time-v.deathAt;
  u.salvageStage??=0;
  while(u.salvageStage<LEV_FAILURES.length&&age+1e-8>=LEV_FAILURES[u.salvageStage][0]){
   const i=u.salvageStage++,main=i===LEV_FAILURES.length-1;
   const {x,z,h,radius}=levBurst(v,i),point={x,z,h},duration=main?1.55:.64+radius/1300;
   g.effect('cannonExplosion',point,{life:duration,duration,radius,weapon:'AbramsCannon',sourceId:v.id,team:v.team});
   g.emit('explosion',{...point,team:v.team,weapon:'AbramsCannon',radius,unitId:v.id});
   if(main)g.effect('cameraShake',point,{life:.65,duration:.65,strength:16,startedAt:g.time,sourceId:v.id});
  }
  if(age>=6)u.phase='finished';
  return;
 }
 const rate=v.levServicing?8:g.time<v.mendingUntil?4:0;
 for(let i=0;i<2;i++)if(v.levAuxDamage[i]>0){
  v.levAuxDamage[i]=Math.max(0,v.levAuxDamage[i]-rate*dt);
  if(!v.levAuxDamage[i])g.emit('moduleRestored',{unitId:v.id,part:i?'secondaryRear':'secondaryFront',team:v.team});
 }
 // A short-lived aura avoids scanning the entire roster for each explosion.
 for(const a of g.units)if(a.kind==='human'&&a.team===v.team&&living(a)&&distance(a,v)<=LEVIATHAN.escortRadius)a.levEscortUntil=g.time+.05;
}

// Six squads share a spawn tick. Keep each squad's equipment mix but give
// every soldier a separate starting slot and an individual staging point.
function deployTrooper(g,u,n,lane,slot){
 const lanes=g.map.openingTankLanes??[g.depth*.2,g.depth*.8];
 const z=[lanes[0],g.depth*.5,lanes[1]][lane];
 const main=lane===u.mainLane,rows=main?9:6,row=slot%rows,column=Math.floor(slot/rows);
 const side=u.team?-1:1,base=g.coalitionBase?.(u.ownerFaction);
 // Stagger alternating files. Leave an open interval between the three
 // deployment areas even on the upper and lower coalition pads.
 const offsetZ=(row-(rows-1)/2)*(base?91:106)+(column%2?22:-22);
 const offsetX=column*105+(row%2?33:0);
 const center=base?clamp(base.z,1000,g.depth-1000)+(lane-1)*578:z;
 const posZ=clamp(center+offsetZ+g.rand(-12,12),28,g.depth-28);
 const posX=(base?base.x-347:u.team?g.width-65:65)+side*(offsetX+g.rand(-13,13));
 const weapon=n===4||n===15?'HeavyRPG':n===9?'HeavyFlamethrower':n===2||n===12||n===18?'M240':null;
 const heavy=weapon?.startsWith('Heavy');
 const unit=g.spawnUnit(u.team,{x:posX,z:posZ,ownerFaction:u.ownerFaction??'BrokenBanner',faction:'BrokenBanner',
  supportRole:heavy?'heavy':undefined,weapon:weapon??g.pick(['AK','Abakan','Toz','RiotSMG','Varlet','M7','VAL'])});
 g.veterancy?.live.delete(unit.id);delete unit.veteran;
 const advanceZ=clamp(z+offsetZ*1.06,80,g.depth-80);
 Object.assign(unit,tag(u),{tideLane:lane,tideFlag:n===0||n===12||n===16,tideRushUntil:g.time+BLACK_TIDE.rush,
  tidePace:1.48*BLACK_TIDE.rushSpeed,laneZ:advanceZ,tideGoal:{x:g.width/2+side*(90+column*98+(row%2)*35),z:advanceZ,until:g.time+24,reason:'break'}});
 if(g.coalition){
  delete unit.towerDefenseSlot;delete unit.tideGoal;
  const tower=g.state.signalTower;
  const angle=(lane-1)*Math.PI/2+(row-(rows-1)/2)*1.47/rows+(column%2?.042:-.042);
  const radius=374+column*(main?69:146);
  unit.towerDefensePoint={x:tower.x+radius*Math.cos(angle),z:tower.z+radius*Math.sin(angle)};
 }
}
function deployTide(g,u){
 u.mainLane=clamp(Math.floor(u.z*3/g.depth),0,2);
 const start=u.deployed??0;
 const slots=[0,0,0];
 for(let index=0;index<BLACK_TIDE.count;index++){
  const n=index%20;
  const lane=n<12?u.mainLane:(u.mainLane+(n<16?1:2))%3;
  const slot=slots[lane]++;
  if(index>=start)deployTrooper(g,u,n,lane,slot);
 }
 u.deployed=BLACK_TIDE.count;
 u.alive=BLACK_TIDE.count;
 u.finalRushUntil=g.time+BLACK_TIDE.charge;
 g.emit('tideCharge',{team:u.team,supportId:u.id,count:u.deployed-start,x:u.team?g.width:0,z:u.z});
 if(!start)g.emit('supportArrived',{team:u.team,supportId:u.id,ownerFaction:u.ownerFaction,kind:'last',ultimateKind:'last',x:u.team?g.width:0,z:u.z});
}
function tideTick(g,u){
 // A resumed older save can still contain troops waiting in its wave queue.
 if(u.deployed<BLACK_TIDE.count)deployTide(g,u);
 let count=0,fallen;
 for(const a of g.units){
  if(a.ultimateId!==u.id)continue;
  if(!living(a)){
   if(!a.tideFallen){a.tideFallen=true;(fallen??=[]).push(a);}
   continue;
  }
  count++;
  if(g.time>=a.tideSurgeUntil)a.tideStacks=0;
  const rushing=g.time<a.tideRushUntil;
  a.tidePace=(rushing?BLACK_TIDE.rushSpeed:1)*(1+(rushing?.30:0)+(a.tideStacks??0)*.055+(g.time<u.finalRushUntil?.18:0));
 }
 if(fallen)for(const a of g.units){
  if(a.ultimateId!==u.id||!living(a))continue;
  let nearby=0;
  for(const other of fallen){
   if((a.x-other.x)**2+(a.z-other.z)**2>=430**2)continue;
   if(++nearby===3)break;
  }
  if(!nearby)continue;
  const prior=a.tideStacks??0;
  a.tideSurgeUntil=g.time+3;a.tideStacks=Math.min(3,prior+nearby);
  a.tidePace+=(a.tideStacks-prior)*.055*(g.time<a.tideRushUntil?BLACK_TIDE.rushSpeed:1);
 }
 u.alive=count;
 if(count===0)u.phase='finished';
}
export function startGround(g,u){
 if(u.kind==='leviathan')deployLeviathan(g,u);
 else deployTide(g,u);
}
export function updateGround(g,u,dt){
 if(u.kind==='leviathan')platformTick(g,u,dt);
 else tideTick(g,u);
}
