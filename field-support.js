import {TEAM_TASKS,TASK_POINTS,queueSquadOrder,escortTarget,orderedFire} from './platoons.js';
import {mistCanSee} from './banner-rules.js';
import {rankOf} from './veterancy.js';
import {distance,clamp} from './catalog.js';
import {HEAVY_WEAPONS,WEAPONS} from './arsenal.js';
import {armoredFiringPoint} from './ballistics.js';
import {unitBaseAnchor,createSupplyStations,nearestSupplyStation} from './fortifications.js';
import {COALITION_FACTIONS} from './battle-rules.js';
import {infantryTacticsEnabled,spacedInfantryAdvance} from './tactics.js';
import {updateFieldCoverAI} from './cover-tactics.js';

export const SUPPORT_RULES=Object.freeze({GARRISON_SIZE:3,SUPPLY_RADIUS:112,SUPPLY_COOLDOWN:8,WEAPON_CHANGE_COOLDOWN:.5,ORDER_DURATION:18,FOLLOW_RADIUS:350});
const ready=u=>u.hp>0&&u.kind==='human'&&u.supportRole!=='runner'&&!['death','wounded','ride'].includes(u.state);
const gunner=u=>ready(u)&&!u.supportRole&&!u.ultimateId&&u.faction!=='Bandit'&&!WEAPONS[u.weapon]?.melee;
const now=game=>game.state?.time||0;
const removeOrder=u=>{u.order=null;};
export const canCommandUnit=u=>!!u&&u.supportRole!=='runner'&&u.hp>0&&(u.kind==='human'||u.kind==='tank'||u.persistentArmor&&u.deploymentComplete)&&!['death','wounded','ride'].includes(u.state);

export function initializeFieldSupport(game){
 if(game.training)game.supplyStations=[];
 else createSupplyStations(game);
 game.fieldSupport={nextAssignment:0,garrisonCounts:[0,0],lastOrder:null};
 for(const u of game.units){u.garrisonRole=null;u.garrisonSlot=null;u.order=null;u.supplyReadyAt=0;u.weaponChangeReadyAt=0;}
 updateFieldSupport(game,0);
 return game.fieldSupport;
}

function releaseGarrison(game,u){
 const hadDuty=!!u.garrisonRole;
 u.garrisonRole=null;u.garrisonSlot=null;u.garrisonGunId=null;u.guardCoverId=null;
 if(hadDuty){
  removeOrder(u);
  game.releaseCover?.(u);u.fieldCover=null;u.navGoal=null;u.navPath=[];u.navUntil=0;u.nextTacticalAssessment=0;
  if(!u.player&&u.id!==game.playerId&&u.mounted)game.dismount(u);
  if(ready(u)&&!u.player){u.crouched=false;u.tacticalState='advance';}
 }
}

/** Reserve one existing AI for each rear PK; all remaining infantry fight forward. */
export function updateFieldSupport(game,dt=0){
 if(!game.fieldSupport){initializeFieldSupport(game);return;}
 const support=game.fieldSupport,t=now(game);
 for(const u of game.units){
  if(u.order&&u.order.until<=t)removeOrder(u);
  if(u.garrisonRole&&(!gunner(u)||u.player||u.id===game.playerId||game.config.mode==='Duel'||!game.covers.some(c=>c.type==='pk'&&c.rearDefense&&c.team===u.team&&c.id===u.garrisonGunId)))releaseGarrison(game,u);
 }
 support.garrisonCounts=[0,1].map(team=>game.units.filter(u=>u.team===team&&u.garrisonRole).length);
 if(t<support.nextAssignment)return;
 support.nextAssignment=t+.25;
 const groups=game.coalition?(game.coalitionFactions??COALITION_FACTIONS).map(faction=>({team:0,faction})):[{team:0},{team:1}];
 support.garrisonCounts=[0,0];
 for(const {team,faction} of groups){
  const belongs=u=>u.team===team&&(!game.coalition||u.ownerFaction===faction);
  const guns=game.covers.filter(c=>c.type==='pk'&&c.rearDefense&&belongs(c)).sort((a,b)=>a.sector-b.sector||a.z-b.z).slice(0,SUPPORT_RULES.GARRISON_SIZE);
  const candidates=game.units.filter(u=>belongs(u)&&gunner(u)&&!u.player&&u.id!==game.playerId);
  const assignments=new Map(),used=new Set(),available=[];
  for(const gun of guns){
   const owner=game.units.find(u=>u.id===gun.owner&&ready(u)&&u.team===team&&u.mounted===gun);
   if(!owner)gun.owner=null;
   if(game.config.mode==='Duel'||owner&&(owner.player||owner.id===game.playerId))continue;
   available.push(gun);
   if(owner&&candidates.includes(owner)&&!used.has(owner)){assignments.set(gun,owner);used.add(owner);}
  }
  // Preserve every current gun assignment before filling another vacancy. A
  // nearer volunteer must not steal a healthy operator from a different PK.
  for(const gun of available)if(!assignments.has(gun)){
   const prior=candidates.find(u=>!used.has(u)&&u.garrisonRole==='pk'&&u.garrisonGunId===gun.id);
   if(prior){assignments.set(gun,prior);used.add(prior);}
  }
  for(const gun of available)if(!assignments.has(gun)){
   const point={x:gun.mountX??gun.x,z:gun.mountZ??gun.z};
   const operator=candidates.filter(u=>!used.has(u)).sort((a,b)=>distance(a,point)-distance(b,point)||a.id-b.id)[0];
   if(operator){assignments.set(gun,operator);used.add(operator);}
  }
  for(const u of game.units)if(belongs(u)&&!used.has(u)){
   releaseGarrison(game,u);
   if(u.mounted&&!u.player&&u.id!==game.playerId)game.dismount(u);
  }
  for(const [gun,operator]of assignments){
   if(operator.garrisonGunId!==gun.id){operator.navGoal=null;operator.navPath=[];operator.navUntil=0;if(operator.mounted&&operator.mounted!==gun)game.dismount(operator);}
   removeOrder(operator);game.releaseCover?.(operator);operator.fieldCover=null;
   operator.garrisonRole='pk';operator.garrisonSlot=gun.sector;operator.garrisonGunId=gun.id;operator.guardCoverId=null;
   operator.tacticalState='guard';
  }
  support.garrisonCounts[team]+=assignments.size;
 }
}

function maximumGrenades(u){return u.supportRole==='heavy'||u.kind==='monster'||u.faction==='Bandit'?0:u.faction==='Stalker'?3:1;}
const maximumMedical=u=>u.supportRole==='heavy'?1:u.faction==='Communist'?Infinity:2;
function missingSupplies(u){return u.ammo<u.magSize||u.grenades<maximumGrenades(u)||u.medkits<maximumMedical(u);}

function atFriendlyStation(game,u){
 if(!u||!ready(u)||u.h>1||u.action||u.mounted)return false;
 const station=nearestSupplyStation(game,u);
 return !!station&&distance(u,station)<=SUPPORT_RULES.SUPPLY_RADIUS;
}

/** Catalog keys only; the station cannot bypass a faction's equipment rules. */
export function availableSupplyWeapons(game,u){
 if(!atFriendlyStation(game,u))return [];
 if(u.supportRole==='heavy')return [...HEAVY_WEAPONS];
 if(u.faction==='Bandit')return ['Blade'];
 return Object.keys(WEAPONS).filter(key=>!WEAPONS[key].supportOnly&&!WEAPONS[key].melee&&key!=='PK');
}

/** Weapon exchange is independent of the grenade/medicine supply cooldown. */
export function changeSupplyWeapon(game,u,key){
 if(!availableSupplyWeapons(game,u).includes(key)||key===u.weapon||now(game)<(u.weaponChangeReadyAt||0))return false;
 game.releaseCover?.(u);u.fieldCover=null;
 game.equip(u,key);
 u.reloadDuration=0;u.fireTime=0;u.lastShotAt=undefined;u.state='idle';
 u.cooldown=Math.max(.2,u.cooldown||0);u.weaponChangeReadyAt=now(game)+SUPPORT_RULES.WEAPON_CHANGE_COOLDOWN;
 game.setAnim(u,'idle');game.emit('weaponChange',{unitId:u.id,weapon:key,team:u.team});
 return true;
}

/** F interaction: refill magazines, grenades and medical supplies, never health. */
export function resupplyAtStation(game,u){
 if(!ready(u)||u.h>1||u.action||u.mounted)return false;
 const station=nearestSupplyStation(game,u);
 if(!station||distance(u,station)>SUPPORT_RULES.SUPPLY_RADIUS)return false;
 if(now(game)<(u.supplyReadyAt||0))return false;
 if(!missingSupplies(u))return false;
 u.ammo=u.magSize;
 u.grenades=maximumGrenades(u);
 u.medkits=maximumMedical(u);
 u.reloadTime=0;
 if(u.state==='reload'){u.state='idle';game.setAnim(u,'idle');}
 u.supplyReadyAt=now(game)+SUPPORT_RULES.SUPPLY_COOLDOWN;
 game.effect('heal',u,{life:.35});
 game.emit('resupply',{unitId:u.id,stationId:station.id,team:u.team});
 return true;
}

export const ORDER_LABELS=Object.freeze({charge:'冲锋',retreat:'撤退',follow:'跟随',hold:'坚守',focus:'集火',move:'转移',rescue:'救援'});
export const POINT_ORDERS=['hold','focus','move','rescue'];
export const COMMAND_RADIUS=720;
export function resolveOrderPoint(game,player,kind,point){
 if(!Number.isFinite(point?.x)||!Number.isFinite(point?.z))return null;
 const x=clamp(point.x,0,game.width),z=clamp(point.z,0,game.depth);
 if(kind!=='focus')return {x,z};
 const enemy=game.combatants().filter(a=>a.team!==player.team&&a.hp>0&&!['wounded','ride','death'].includes(a.state)&&distance(a,{x,z})<=180&&mistCanSee(game,player,a)&&
  (game.sightLimit===Infinity||game.combatants().some(v=>v.team===player.team&&canCommandUnit(v)&&game.aiCanAcquire(v,a))));
 const target=enemy.find(a=>a.id===point.targetId)??enemy.sort((a,b)=>distance(a,{x,z})-distance(b,{x,z}))[0];
 return target?{x:target.x,z:target.z,targetId:target.id}:null;
}
export function orderDestination(game,u){
 const order=u.order;
 if(!order?.point)return null;
 if(order.fixed)return order.point;
 const large=u.kind!=='human',n=order.slot;
 const radius=large?130+75*Math.sqrt(n):n===0?0:Math.min(200,44*Math.sqrt(n));
 const angle=n*2.4+(large?Math.PI/2:0);
 const edge=large?160:32;
 return {x:clamp(order.point.x+Math.cos(angle)*radius,edge,game.width-edge),z:clamp(order.point.z+Math.sin(angle)*radius,edge,game.depth-edge)};
}
export function issueOrder(game,player,kind,target){
 const armorMode=game.config.mode==='ArmorConflict';
 const advanced=game.front&&Object.hasOwn(TEAM_TASKS,kind);
 if(!canCommandUnit(player)||game.state.paused||game.state.winner!==null||!advanced&&!Object.hasOwn(ORDER_LABELS,kind))return 0;
 const directed=POINT_ORDERS.includes(kind)||TASK_POINTS.includes(kind);
 const point=kind==='escort'?escortTarget(game,target):directed?resolveOrderPoint(game,player,kind,target):null;
 const members=game.front&&Array.isArray(target?.ids)?new Set(target.ids):null;
 if(directed&&!point)return 0;
 const source=target?.source&&Number.isFinite(target.source.x)&&Number.isFinite(target.source.z)?{x:target.source.x,z:target.source.z}:player;
 updateFieldSupport(game,0);
 const t=now(game),slots={human:0,tank:0,armor:0},units=game.combatants();
 for(const u of units){
  if(!canCommandUnit(u)||u.kind==='tank'&&!armorMode&&!members||u.team!==player.team||game.coalition&&u.ownerFaction!==player.ownerFaction||u===player||u.player||u.garrisonRole)continue;
  if(members&&!members.has(u.id)||!members&&(directed||advanced||target?.source)&&distance(u,source)>COMMAND_RADIUS)continue;
  if(kind==='rescue'&&(u.kind!=='human'||u.medkits<=0)||kind==='repair'&&u.kind==='human'||kind==='escort'&&u.id===point.targetId)continue;
  if(game.front){
   if(!members&&kind==='follow'&&distance(u,player)>SUPPORT_RULES.FOLLOW_RADIUS)continue;
   if(queueSquadOrder(game,u,{task:kind,leaderId:player.id,selected:!!members,slot:slots[u.kind],unitIndex:slots.human+slots.tank+slots.armor,point:point&&{...point}},!!target?.queue)){
    slots[u.kind]++;
    if(kind==='charge'&&infantryTacticsEnabled(game,u))u.fieldCoverNextAt=t;
   }
   continue;
  }
  removeOrder(u);
  if(kind==='follow'&&distance(u,player)>SUPPORT_RULES.FOLLOW_RADIUS)continue;
  if(u.mounted)game.dismount(u);
  game.releaseCover?.(u);
  u.fieldCover=null;u.infantryLeapfrog=null;u.fieldCoverNextAt=kind==='charge'&&infantryTacticsEnabled(game,u)?t:t+.8;
  u.order={kind,leaderId:player.id,until:t+SUPPORT_RULES.ORDER_DURATION,slot:slots[u.kind]++,...(point?{point}:{})};
  u.navGoal=null;u.navUntil=0;u.navPath=[];u.tacticalState=kind==='retreat'?'retreat':'advance';
 }
 const tankCount=slots.tank,armorCount=slots.armor,count=slots.human+tankCount+armorCount;
 const armorOrder=armorCount?{armorCount}:{};
 game.fieldSupport.lastOrder={kind,leaderId:player.id,time:t,count,tankCount,...armorOrder,...(point?{point}:{})};
 game.emit('order',{unitId:player.id,kind,count,tankCount,...armorOrder});
 return count;
}

function engage(game,u,enemy){
 if(!enemy)return;
 const armorAim=armoredFiringPoint(enemy),point=armorAim??enemy;
 u.targetId=enemy.id;u.aimX=point.x;u.aimZ=point.z;
 if(Math.abs(point.x-u.x)>3)u.facing=point.x<u.x?-1:1;
 const key=u.mounted?'PK':u.weapon,w=WEAPONS[key],d=distance(u,enemy);
 if(enemy.state==='wounded'){
  if(d<100&&!game.lineBlocked(u,enemy)){if(u.mounted)game.dismount(u);game.melee(u);}
  return;
 }
 if(u.mounted?u.mounted.ammo<=0:u.ammo<=0){if(!w.melee)game.requestReload(u);}
 if(d<100&&!game.lineBlocked(u,enemy)&&!u.mounted&&enemy.kind!=='tank'&&enemy.vehicleKind!=='bradley'){game.melee(u);return;}
 if(!w.melee&&d<w.range){
  const error=12+d*.055;
  game.fire(u,armorAim??{x:enemy.x+game.rand(-error*.4,error*.4),z:enemy.z+game.rand(-error,error)});
 }
}

function updateGarrison(game,u,dt,enemy){
 const rear=unitBaseAnchor(game,u);
 const gun=game.covers.find(c=>c.id===u.garrisonGunId);
 if(u.garrisonRole!=='pk'||!gun||gun.owner&&gun.owner!==u.id){releaseGarrison(game,u);game.fieldSupport.nextAssignment=0;return false;}
 if(u.mounted!==gun){
  if(u.mounted)game.dismount(u);
  game.releaseCover?.(u);
  const goal={x:gun.mountX??gun.x-rear.facing*35,z:gun.mountZ??gun.z};
  if(distance(u,goal)<45)game.interact(u,gun);else navigateFromRearCover(game,u,goal,dt,rear);
 }
 if(!u.moving)u.crouched=!!u.covering;
 if(game.state.breakthrough&&u.mounted){
  // Short controlled bursts leave a window to cross the approach.
  if(!enemy||distance(u,enemy)>870||game.lineBlocked(u,enemy))return true;
  if((game.time+gun.sector*1.45)%3.4>(game.state.breakthrough.line===2?1.7:.85))return true;
 }
 engage(game,u,enemy);
 return true;
}

function navigateFromRearCover(game,u,goal,dt,rear){
 // Cover seats intentionally sit inside the navigator's conservative clearance.
 // Step backward out of that margin before trying to route to a different post.
 const tight=game.covers.some(c=>c.rearDefense&&c.team===u.team&&c.type==='sandbag'&&game.blocksCoverFor?.(c,u.team)!==false&&(u.x-c.x)*rear.facing<0&&Math.abs(u.x-c.x)<c.w/2+u.radius+11&&Math.abs(u.z-c.z)<c.d/2+u.radius+11);
 if(tight){game.move(u,-rear.facing,0,dt,true);return;}
 game.navigate(u,goal,dt,true);
}

function updateOrder(game,u,dt,enemy){
 const order=u.order,t=now(game);
 if(!order||order.until<=t){removeOrder(u);return false;}
 const leader=game.findControllable(order.leaderId);
 if(!leader||leader.hp<=0||leader.state==='death'){removeOrder(u);return false;}
 if(order.directive&&orderedFire(game,u,dt))return true;
 if(order.point){
  if(order.kind==='focus'){
   const target=game.combatants().find(a=>a.id===order.point.targetId&&a.hp>0&&!['death','ride','wounded'].includes(a.state));
   if(!target){removeOrder(u);return false;}
   const visible=game.aiCanAcquire(u,target);
   if(visible){order.point.x=target.x;order.point.z=target.z;}
   const reach=WEAPONS[u.weapon].melee?75:WEAPONS[u.weapon].range*.78;
   if(!visible||distance(u,target)>reach||game.lineBlocked(u,target))game.navigate(u,order.point,dt,true);
   engage(game,u,visible?target:enemy);return true;
  }
  const destination=orderDestination(game,u);
  if(order.kind==='rescue'){
   const ally=game.units.filter(a=>a.team===u.team&&a.kind==='human'&&a.state==='wounded'&&a.hp>0&&distance(order.point,a)<390&&!game.units.some(m=>m.action?.targetId===a.id))
    .sort((a,b)=>rankOf(b)-rankOf(a)||distance(u,a)-distance(u,b))[0];
   if(ally&&u.medkits>0){
    if(distance(u,ally)<82)game.beginHeal(u,ally);else game.navigate(u,ally,dt,true);
    return true;
   }
  }
  const arrived=distance(u,destination)<48;
  u.crouched=arrived&&order.kind!=='move';
  if(!arrived)game.navigate(u,destination,dt,true);
  else if(order.kind==='move')removeOrder(u);
  engage(game,u,enemy);
  return true;
 }
 const advancing=order.kind==='charge'&&infantryTacticsEnabled(game,u)&&enemy?.state!=='wounded';
 if(advancing&&updateFieldCoverAI(game,u,dt,enemy,{advance:true}))return true;
 game.releaseCover?.(u);u.crouched=false;
 let goal;
 if(order.kind==='retreat'){
  const rear=unitBaseAnchor(game,u);
  const z=game.coalition?rear.z+(order.slot%9-4)*74:100+(order.slot*109)%Math.max(100,game.depth-200);
  goal={x:rear.x-rear.facing*(45+(order.slot%2)*40),z};
  u.tacticalState='retreat';
 }else if(order.kind==='follow'){
  const facing=leader.facing|| (u.team?-1:1);
  goal={x:leader.x-facing*(85+Math.floor(order.slot/2)*42),z:leader.z+(order.slot%2?1:-1)*(65+Math.floor(order.slot/2)*18)};
  goal.x=Math.max(30,Math.min(game.width-30,goal.x));goal.z=Math.max(30,Math.min(game.depth-30,goal.z));
  u.tacticalState='advance';
 }else{
  goal=enemy||{x:game.width/2,z:game.depth/2};
  if(advancing)goal=spacedInfantryAdvance(game,u,goal);
  u.tacticalState='advance';
 }
 const desired=order.kind==='charge'?(enemy?.state==='wounded'||WEAPONS[u.weapon].melee?75:180):45;
 if(distance(u,goal)>desired)game.navigate(u,goal,dt,true);
 engage(game,u,enemy);
 return true;
}

/** Called after emergency dodge/rescue logic, before the normal tactical AI. */
export function updateSupportAI(game,u,dt,enemy){
 if(!ready(u)||u.player||u.h>1||u.action)return false;
 if(u.garrisonRole&&!game.covers.some(c=>c.type==='pk'&&c.rearDefense&&c.team===u.team&&c.id===u.garrisonGunId))releaseGarrison(game,u);
 if(enemy===undefined)enemy=game.nearestEnemy(u);
 if(u.garrisonRole)return updateGarrison(game,u,dt,enemy);
 if(u.order&&updateOrder(game,u,dt,enemy))return true;
 const needs=u.grenades<maximumGrenades(u)||u.medkits===0;
 if(needs&&(game.coalition||game.covers.some(c=>c.rearDefense&&c.team===u.team))&&now(game)>=(u.supplyReadyAt||0)&&(!enemy||distance(u,enemy)>500)){
  const station=nearestSupplyStation(game,u);
  if(station){
   u.tacticalState='regroup';
   if(!resupplyAtStation(game,u))game.navigate(u,station,dt,true);
   engage(game,u,enemy);return true;
  }
 }
 return false;
}
