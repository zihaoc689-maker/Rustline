// Field Logistics has its own cooldowns, decisions and accounting detail. The
// support ledger remains the single source of truth for unspent combat points.
import {population} from './match-options.js';
import {reservePoints} from './support-plan.js';
import {BATTLE_RULES,COALITION_INFANTRY_CAP} from './battle-rules.js';
import {breachKinds,INFANTRY_SUPPORT} from './breakthrough-support.js';
import {ARMOR_CONFLICT_RULES,BREACH_RULES} from './game-modes.js';
import {armorSupportCallSize,tankSupportCallSize,supportAccount,SUPPORTS} from './tactical-support.js';
import {factionSupportDefinition} from './faction-support.js';
import {tankStationRepairRadius} from './tank-support.js';
import {nearestSupplyStation,STATION_BOOST} from './fortifications.js';

export const LOGISTICS_OPEN_AT=300;
export const LOGISTICS_RESERVE=5000;
const RUSH_SECONDS=15,REBUILD_LIMIT=6,CARE_FRACTION=.30,TOWER_FRACTION=.10,TOWER_USES=2;
const action=(label,cost,cooldown,hint,verb,duration=0)=>Object.freeze({label,cost,cooldown,hint,verb,duration});
export const LOGISTICS=Object.freeze({
 rush:action('紧急整备',1500,60,'指定一项普通支援，剩余冷却缩短 15 秒。','加急整备'),
 repair:action('战地抢修',1000,45,'本方全部补给站维修速度提高 50%，持续 15 秒。','加速维修',STATION_BOOST.seconds),
 rebuild:action('防线重建',800,45,'在所选防区原位重建最多 6 个已毁沙袋。','重建防线'),
 convoy:action('紧急补员',1200,60,'立即增派 1 辆增援车，按剩余空位补员。','派出增援'),
 care:action('战地医疗',1500,60,'在场步兵和重甲兵在 5 秒内恢复 30% 最大生命值。','展开救治',5),
 tower:action('信号塔维修',2000,90,'恢复 10% 最大耐久。联军共用 2 次机会和冷却。','抢修信号塔'),
});
const regular=['rush','repair','rebuild','convoy','care'];
const ordinarySupport=['missile','armor','tank','a10','incendiary'];
const EPS=1e-7;
const playerAccount=(g,team,owner)=>g.coalition?owner===g.config.playerFaction:team===Number(g.config.playerTeam);
const belongs=(u,a)=>u.team===a.team&&(!a.owner||u.ownerFaction===a.owner);
const alive=u=>u.hp>0&&u.state!=='death'&&u.state!=='ride'&&u.state!=='wounded';
const patient=(u,a)=>u.kind==='human'&&belongs(u,a)&&alive(u);
const fail=reason=>({ok:false,reason});
const clockLeft=(until,t)=>Math.max(0,Math.ceil((until||0)-t-EPS));
export const logisticsKinds=g=>g.coalition?[...regular,'tower']:regular;
export const logisticsReserve=(g,account)=>playerAccount(g,account.team,account.owner)?
 reservePoints(g.config.logisticsReserve,LOGISTICS_RESERVE):LOGISTICS_RESERVE;

export function initializeLogistics(game){
 const s=game.state;
 if(game.config.training||game.usesLegacyFactions||!['Breakthrough','Battle','ArmorConflict','Monster'].includes(game.config.mode))return;
 game.config.logisticsReserve=reservePoints(game.config.logisticsReserve,LOGISTICS_RESERVE);
 const keys=logisticsKinds(game);
 const accounts=(game.coalition?game.coalitionFactions:[0,1]).map((side,slot)=>{
  const team=game.coalition?0:side,owner=game.coalition?side:undefined;
  const player=playerAccount(game,team,owner);
  return {slot,team,owner,readyAt:{},uses:{},spent:0,nextThink:LOGISTICS_OPEN_AT+slot*.28,
   auto:Object.fromEntries(keys.map(kind=>[kind,!player||game.config.automaticLogistics?.[kind]!==false]))};
 });
 // Only the original friendly sandbags are rebuildable. Never copy temporary
 // occupancy, navigation state or damage marks from scenery after destruction.
 const plans=game.covers.filter(c=>c.rearDefense&&c.type==='sandbag').map(c=>({...c}));
 s.logistics={accounts,plans,announced:false,towerRemaining:game.coalition?TOWER_USES:0,towerReadyAt:0};
}

export function logisticsAccount(g,team,owner){
 const bank=supportAccount(g,team,owner);
 return bank?g.state.logistics?.accounts[bank.slot]:undefined;
}

// A neutral observer may join a team already in play. Keep its timers and ledger,
// but apply the player's saved switches when they assume command.
export function joinLogistics(g,team){
 const a=logisticsAccount(g,team);
 if(!a||!playerAccount(g,team,a.owner))return;
 for(const key of Object.keys(a.auto))a.auto[key]=g.config.automaticLogistics?.[key]!==false;
}

export function setAutomaticLogistics(g,team,kind,enabled,owner){
 const a=logisticsAccount(g,team,owner);
 if(!a||!Object.hasOwn(a.auto,kind)||!playerAccount(g,team,a.owner)||g.state.winner!==null)return false;
 a.auto[kind]=enabled===true;
 g.config.automaticLogistics={...g.config.automaticLogistics,[kind]:a.auto[kind]};
 return true;
}

function rushChoices(g,a){
 const bank=supportAccount(g,a.team,a.owner);
 return (g.state.breakthrough?breachKinds(a.team):ordinarySupport).map(key=>{
  const spec=INFANTRY_SUPPORT[key]??factionSupportDefinition(g,a.team,key,SUPPORTS[key],a.owner);
  const left=clockLeft(bank.readyAt[key],g.time);
  const canDeploy=key==='tank'?tankSupportCallSize(g,a.team,a.owner)>0:key!=='armor'||armorSupportCallSize(g,a.team,a.owner)>0;
  return {key,label:spec.label,left,info:left?left+' 秒':'已就绪',available:left>0,
   auto:(!playerAccount(g,a.team,a.owner)||bank.autoEnabled[key])&&canDeploy&&left>=RUSH_SECONDS};
 });
}

function defenseChoices(g,a){
 const present=new Set(g.covers.map(c=>c.id));
 const missing=g.state.logistics.plans.filter(c=>c.team===a.team&&!present.has(c.id));
 const tower=g.state.signalTower;
 const zones=tower?[
  ['east','塔东侧',p=>p.x>tower.x],['north','塔北侧',p=>p.z<tower.z],
  ['south','塔南侧',p=>p.z>tower.z],['west','塔西侧',p=>p.x<tower.x],
 ]:[
  ['north','上路',p=>p.z<g.depth/3],['center','中路',p=>p.z>=g.depth/3&&p.z<g.depth*2/3],
  ['south','下路',p=>p.z>=g.depth*2/3],
 ];
 return zones.map(([key,label,inside])=>{
  const sites=missing.filter(inside).slice(0,REBUILD_LIMIT);
  return {key,label,sites,count:sites.length,available:!!sites.length,info:sites.length?'可建 '+sites.length+' 个':'完好'};
 });
}

function openSeats(g,a){
 if(g.coalition)return Math.max(0,population(g)-g.coalitionCount(a.owner));
 const free=g.state.breakthrough?population(g)-g.armorConflictInfantryCount(a.team):g.config.mode==='ArmorConflict'?population(g)-g.armorConflictInfantryCount(a.team):
  BATTLE_RULES.BATTLE_CAP-g.units.filter(u=>u.team===a.team&&u.hp>0&&!u.steelFlood).length;
 return Math.max(0,Math.min(free,g.state.reserves[a.team]));
}

function hurtAtStations(g,a){
 const radius=tankStationRepairRadius(g);
 let count=0,missing=0;
 for(const u of g.combatants()){
  if(!(u.kind==='tank'||u.vehicleKind==='bradley'&&u.deploymentComplete)||!belongs(u,a)||!alive(u)||u.hp>=u.maxHp||u.h>1)continue;
  const station=nearestSupplyStation(g,u);
  if(!station||Math.hypot(u.x-station.x,u.z-station.z)>radius)continue;
  count++;missing+=u.maxHp-u.hp;
 }
 return {count,missing};
}

function optionsFor(g,a,kind,target){
 const result={info:'',choices:[]};
 switch(kind){
  case 'rush':
  case 'rebuild':{
   const rush=kind==='rush',choices=rush?rushChoices(g,a):defenseChoices(g,a);
   const best=choices.filter(c=>c.available).sort((x,y)=>rush?y.left-x.left:y.count-x.count)[0];
   const choice=target==null?best:choices.find(c=>c.key===target);
   result.choices=choices;result.choice=choice;
   if(!choice?.available)result.blocked=rush?(best?'请选择冷却中的普通支援':'普通支援均已就绪'):(best?'请选择受损防区':'沙袋防线完好');
   else result.info=rush?'整备后剩余 '+Math.max(0,choice.left-RUSH_SECONDS)+' 秒':'将重建 '+choice.count+' 个沙袋';
   break;
  }
  case 'repair':{
   if(!g.supplyStations.some(s=>belongs(s,a)))result.blocked='没有可用的补给站';
   result.armor=hurtAtStations(g,a);
   result.info='站内受损载具 '+result.armor.count+' 辆';
   break;
  }
  case 'convoy':{
   result.seats=openSeats(g,a);
   result.info='当前空位 '+result.seats+' 人';
   if(result.seats<=0)result.blocked='当前没有补员空位';
   else if(g.vehicles.some(v=>v.expedited&&belongs(v,a)))result.blocked='紧急增援车仍在途中';
   break;
  }
  case 'care':{
   let count=0,needed=0;
   for(const u of g.units)if(patient(u,a)&&u.hp<u.maxHp){
    count++;needed+=Math.min(CARE_FRACTION,1-u.hp/u.maxHp);
   }
   result.wounded=count;result.needed=needed;
   result.info='可救治 '+count+' 人';
   if(!count)result.blocked='暂无可救治的步兵';
   break;
  }
  case 'tower':{
   const l=g.state.logistics,tower=g.state.signalTower;
   result.info='联军剩余 '+l.towerRemaining+' / '+TOWER_USES+' 次';
   if(!tower||tower.hp<=0)result.blocked='信号塔已损毁';
   else if(l.towerRemaining<=0)result.blocked='联军次数已用尽';
   else if(tower.hp>=tower.maxHp)result.blocked='信号塔耐久已满';
   break;
  }
 }
 return result;
}

// The panel, keyboard shortcuts, and AI use the same checks. A caller that
// submits a stale selection must revalidate it before touching the ledger.
export function logisticsStatus(g,team,kind,target,owner){
 const a=logisticsAccount(g,team,owner);
 if(!a||!Object.hasOwn(a.auto,kind))return fail('本局无法调用这项后勤');
 const spec=LOGISTICS[kind],t=g.time,unlock=clockLeft(LOGISTICS_OPEN_AT,t);
 const cooldown=clockLeft(kind==='tower'?g.state.logistics.towerReadyAt:a.readyAt[kind],t);
 const active=clockLeft(a[kind+'Until'],t);
 const short=Math.max(0,spec.cost-g.state.support.points[a.slot]);
 const opt=optionsFor(g,a,kind,target);
 const reason=g.state.winner!==null?'战局已结束':unlock?'尚未解锁':cooldown?'冷却 '+cooldown+' 秒':
  opt.blocked||(short?'还差 '+short+' 分':'');
 return {...opt,unlock,cooldown,active,short,reason,ok:!reason};
}

function restoreDefense(g,sites){
 for(const p of sites){
  g.covers.push({...p,hp:p.maxHp});
  g.effect('spark',{x:p.x,z:p.z,h:25},{life:.3});
 }
 if(g.scene){
  g.scene.ruins=g.scene.ruins.filter(r=>r.type!=='sandbag'||!sites.some(p=>r.x===p.x&&r.z===p.z));
  g.scene.revision++;
 }
 g._navigationGraphs?.clear();
 if(g.fieldSupport)g.fieldSupport.nextAssignment=0;
 for(const u of g.units){u.navUntil=0;u.navPath=[];}
}

function extraTruck(g,a,seats){
 const s=g.state,armor=g.config.mode==='ArmorConflict';
 const lane=armor?g.supplyStations.find(station=>station.team===a.team&&
  !g.vehicles.some(v=>v.team===a.team&&v.rearStationId===station.id)):null;
 const truck=g.dispatchVehicle(a.team,Math.min(seats,g.reinforcementBatch()),a.owner,
  {expedited:true,rearStationId:lane?.id});
 if(!truck)return 0;
 if(!g.coalition&&!s.breakthrough&&Number.isFinite(s.reserves[a.team]))s.reserves[a.team]-=truck.cargo.length;
 return truck.cargo.length;
}

function activate(g,a,kind,status){
 const t=g.time,until=t+LOGISTICS[kind].duration;
 switch(kind){
  case 'rush':{
   const {key,label}=status.choice;
   const ready=g.state.support.readyAt[a.slot],before=ready[key];
   ready[key]=Math.max(t,before-RUSH_SECONDS);
   return {target:key,amount:before-ready[key],detail:label+' · 缩短 '+Math.ceil(before-ready[key]-EPS)+' 秒'};
  }
  case 'rebuild':{
   const {key,label,sites}=status.choice;
   restoreDefense(g,sites);
   return {target:key,amount:sites.length,detail:label+' · '+sites.length+' 个沙袋'};
  }
  case 'repair':{
   a.repairUntil=until;
   for(const station of g.supplyStations)if(belongs(station,a))station.boostUntil=until;
   return {detail:'维修加速 15 秒'};
  }
  case 'convoy':{
   const amount=extraTruck(g,a,status.seats);
   return amount?{amount,detail:'增援 '+amount+' 人'}:null;
  }
  case 'care':{
   a.careUntil=until;
   g.state.logistics.lastCareEnd=until;
   for(const u of g.units)if(patient(u,a))u.fieldCareUntil=until;
   return {amount:status.wounded,detail:'救治 '+status.wounded+' 人'};
  }
  case 'tower':{
   const l=g.state.logistics,tower=g.state.signalTower;
   const amount=Math.min(tower.maxHp-tower.hp,tower.maxHp*TOWER_FRACTION);
   tower.hp+=amount;
   l.towerRemaining--;l.towerReadyAt=t+LOGISTICS.tower.cooldown;
   return {amount,detail:'恢复 '+Math.round(amount)+' 耐久'};
  }
 }
}

export function requestLogistics(g,team,kind,target,owner,automatic=false){
 const status=logisticsStatus(g,team,kind,target,owner);
 if(!status.ok)return fail(status.reason);
 const spec=LOGISTICS[kind],a=logisticsAccount(g,team,owner),bank=g.state.support;
 if(automatic&&(!a.auto[kind]||bank.points[a.slot]-spec.cost<logisticsReserve(g,a)))return fail('后勤预留积分不足');
 if(status.choices.length&&target==null)return fail('请先选择后勤目标');
 const outcome=activate(g,a,kind,status);
 if(!outcome)return fail('暂时无法派遣');
 bank.points[a.slot]-=spec.cost;bank.spent[a.slot]+=spec.cost;
 a.spent+=spec.cost;a.uses[kind]=(a.uses[kind]||0)+1;
 a.readyAt[kind]=g.time+spec.cooldown;
 a.nextThink=g.time+6;
 const event={kind,team,ownerFaction:a.owner,automatic,cost:spec.cost,...outcome};
 g.emit('logisticsCalled',event);
 return {ok:true,...event};
}

// Every commander judges the local need using its own bank, after ordinary
// support has had a chance to use its existing priority and ready times.
function autoOrder(g,a,kind){
 const spec=LOGISTICS[kind],s=g.state.support;
 const readyAt=kind==='tower'?g.state.logistics.towerReadyAt:a.readyAt[kind];
 if(!a.auto[kind]||g.time+EPS<readyAt||s.points[a.slot]<logisticsReserve(g,a)+spec.cost)return;
 const opt=optionsFor(g,a,kind);
 if(opt.blocked)return;
 if(kind==='tower'){
  const tower=g.state.signalTower;
  if(tower.hp>tower.maxHp*.55)return;
 }else if(kind==='rush'){
  const item=opt.choices.filter(c=>c.auto).sort((x,y)=>y.left-x.left)[0];
  if(!item)return;
  return {kind,target:item.key};
 }else if(kind==='repair'){
  if(opt.armor.missing<850)return;
 }else if(kind==='convoy'){
  const armor=g.config.mode==='ArmorConflict';
  const due=g.coalition?g.state.coalitionVehicleAt[a.owner]:g.state.breakthrough?.nextSupply[a.team]??g.state.nextVehicle[a.team];
  // Do not spend on a duplicate of a free truck about to arrive.
  const pending=g.vehicles.some(v=>!v.flankRoute&&!v.expedited&&belongs(v,a));
  const minimum=(armor?ARMOR_CONFLICT_RULES:BATTLE_RULES).VEHICLE_BATCH_MIN;
  if(opt.seats<minimum||!pending&&due-g.time<3)return;
 }else if(kind==='care'){
  if(opt.wounded<3||opt.needed<.75)return;
 }else if(kind==='rebuild'&&opt.choice.count<3)return;
 return {kind,target:opt.choice?.key};
}

export function updateLogistics(g){
 const state=g.state.logistics,t=g.time;
 if(!state||g.state.paused||g.winner!==null||t+EPS<LOGISTICS_OPEN_AT)return;
 if(!state.announced){state.announced=true;g.emit('logisticsUnlocked',{});}
 for(const a of state.accounts){
  if(t+EPS<a.nextThink)continue;
  a.nextThink=t+1;
  if(g.state.support.points[a.slot]<logisticsReserve(g,a)+LOGISTICS.rebuild.cost)continue;
  for(const kind of ['tower','care','repair','rebuild','convoy','rush']){
   const order=autoOrder(g,a,kind);
   if(order&&requestLogistics(g,a.team,kind,order.target,a.owner,true).ok)break;
  }
 }
}

export function advanceFieldCare(g,dt){
 const state=g.state.logistics;
 if(!state?.lastCareEnd||g.time-dt>=state.lastCareEnd||g.winner!==null)return;
 const duration=LOGISTICS.care.duration;
 for(const u of g.units){
  const end=u.fieldCareUntil;
  if(!end)continue;
  if(!alive(u)){delete u.fieldCareUntil;continue;}
  const step=Math.max(0,Math.min(g.time,end)-Math.max(g.time-dt,end-duration));
  if(step>0&&u.hp<u.maxHp){
   u.hp=Math.min(u.maxHp,u.hp+u.maxHp*CARE_FRACTION*step/duration);
   u.fieldCarePulse=Math.min(end,g.time+.3);
  }
  if(g.time+EPS>=end)delete u.fieldCareUntil;
 }
 if(g.time+EPS>=state.lastCareEnd)delete state.lastCareEnd;
}

export function logisticsReport(g,slot){
 const accounts=g.state.logistics?.accounts??[];
 const selected=slot==null?accounts:accounts.filter(a=>a.slot===slot);
 const rows=[];
 for(const kind of logisticsKinds(g)){
  const uses=selected.reduce((n,a)=>n+(a.uses[kind]||0),0);
  if(uses)rows.push([LOGISTICS[kind].label,uses,uses*LOGISTICS[kind].cost]);
 }
 return rows;
}
