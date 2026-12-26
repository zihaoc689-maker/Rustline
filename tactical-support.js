import {breachKinds,breachBlock,breachTargetError,INFANTRY_SUPPORT,requestInfantryCall,advanceBreachSupport,breachCommander} from './breakthrough-support.js';
import {breachBase} from './breakthrough.js';
import {enrollVeteran,rankOf,bonuses,retreatThreshold} from './veterancy.js';
import {advanceRecon,observeSortie} from './air-recon.js';
import {soilSpeed} from './scene-state.js';
import {clamp,distance} from './catalog.js';
import {BATTLE_RULES,COALITION_FACTIONS,COALITION_INFANTRY_CAP,COALITION_ARMOR_ROUTE,COALITION_TANK_CAP,COALITION_ARMOR_CAP,COALITION_SUPPORT_COOLDOWN_REDUCTION} from './battle-rules.js';
import {ARMOR_CONFLICT_RULES,BREACH_RULES,allowsTacticalSupport,isReinforcementMode,usesPersistentArmorSupport} from './game-modes.js';
import {WEAPONS} from './arsenal.js';
import {registerReferenceWeapons} from './reference-vehicle-layout.js';
import {groundVehicleClearance} from './ground-vehicle-collision.js';
import {groundVehicleEntrance} from './terrain-navigation.js';
import {armoredFiringPoint,armoredVehiclePriority,weaponRange} from './ballistics.js';
import {infantryFiringPoint} from './infantry-silhouette.js';
import {VEHICLE_MOTION,stepVehicleMotion,stepVehicleRoute,stopVehicleMotion} from './vehicle-motion.js';
import {orderDestination} from './field-support.js';
import {applyVitality,income} from './operations.js';
import {TANK_RULES,repairArmorInField,tankStationRepairRadius} from './tank-support.js';
import {armorCrowding,armorLanePoints,armorNeedsRoom,hordeArmorSteering,hordeArmorTargetOrder,limitHordeArmorMotion} from './tank-ai-position.js';
import {A10_RULES,airstrikeTargetRules,normalizeAirstrikeTarget,createAirstrike,updateAirstrike} from './air-support.js';
import {MISSILE_RULES,createMissileSupport,updateMissileSupport} from './missile-support.js';
import {BRADLEY_MISSILE_RULES,scheduleBradleyMissiles,updateBradleyMissiles} from './bradley-missiles.js';
import {NUCLEAR_RULES,MONSTER_NUCLEAR_RULES,armNuclearStrike,nuclearStrikePoint,isSignalTowerThreatened} from './nuclear-support.js';
import {INCENDIARY_RULES,RAFALE_RULES,burningArmorSpeedMultiplier,vehicleThermobaricDisabled,incendiaryAttackPattern,incendiaryHorizontalReach,normalizeIncendiaryTarget,chooseIncendiaryTarget,createIncendiarySupport,updateIncendiarySupport,initializeIncendiaryFire,updateIncendiaryFire,normalizeRafaleTarget,chooseRafaleTarget,createRafaleSupport} from './incendiary-support.js';
import {allOutAttackMovementMultiplier,t90AlliedFireTargets,supportFaction,factionSupportDefinition,vehicleSnareSpeedMultiplier,VEHICLE_PASSIVE_RULES,FORCEFIELD_RULES} from './faction-support.js';
import {BMPT_AUTOCANNON_MOUNTS,initializeVehicleAim,slewVehicleAim,vehicleAimWithinArc} from './vehicle-aim.js';
import {AIRSTRIKE_REAR_NOTICE,airstrikeForwardPoint,airstrikeRearClear,nearestSupplyStation,unitBaseAnchor,stationRepairTime} from './fortifications.js';
import {towerFrontPressure} from './tactics.js';
import {PACIFIC_SUPPORT_RULES,normalizePacificTransport,normalizePacificSmoke,createPacificSmoke,updatePacificSmoke,pacificSmokeMovementMultiplier} from './pacific-support.js';
import {WZ10_RULES,normalizeWz10Target,createWz10Support,updateWz10Support} from './wz10-support.js';
export {A10_RULES,normalizeAirstrikeTarget} from './air-support.js';
export {MISSILE_RULES,missilePose} from './missile-support.js';
export {BRADLEY_MISSILE_RULES,bradleyMissilePose} from './bradley-missiles.js';
export {NUCLEAR_RULES} from './nuclear-support.js';
export {INCENDIARY_RULES,normalizeIncendiaryTarget} from './incendiary-support.js';

import {BANNER,bannerAssault,bannerMist,bannerWall,hyenaSuppressionActive} from './banner-rules.js';
import {deployBannerAssault,advanceBannerAssault,createBannerMist,advanceBannerMist,chooseBannerPoint} from './banner-support.js';
export const SUPPORT_POINT_VALUES=Object.freeze({infantry:10,heavy:50,bradley:100,tank:200});
const INFANTRY_KILL_MULTIPLIER=2;
export const SUPPORT_KILL_POINT_VALUES=Object.freeze({...SUPPORT_POINT_VALUES,
 infantry:SUPPORT_POINT_VALUES.infantry*INFANTRY_KILL_MULTIPLIER,heavy:SUPPORT_POINT_VALUES.heavy*INFANTRY_KILL_MULTIPLIER});
export const KILL_POINTS=SUPPORT_KILL_POINT_VALUES.infantry;
export const DOWN_POINTS=SUPPORT_POINT_VALUES.infantry;
export const BRADLEY_RULES=Object.freeze({HEALTH:3240,BULLET_MULTIPLIER:.4,BLAST_MULTIPLIER:.65,WRECK_SECONDS:32,SPEED:2960/12,STOP_SECONDS:6});
export const BRADLEY_ADVANCE_RULES=Object.freeze({PAUSE_SECONDS:2.4,PAUSE_DISTANCE:780,PAUSE_MIN_ENEMIES:4,LANE_HALF_WIDTH:300,
 PAUSE_AFTER_FRACTION:.18,PAUSE_MIN_TO_STOP:180,DEEP_DISTANCE:520,DEEP_STOP_SECONDS:2.5,DEEP_MIN_HEALTH:.45,DEEP_MIN_ALLIES:2,
 DEEP_THREAT_RANGE:1400,DEEP_STANDOFF:360,DEEP_MIN_DISTANCE:210,REAR_MARGIN:700});
const PERSISTENT_ARMOR_RULES=Object.freeze({ENTRY_VOLLEY_SECONDS:3.25,REPLAN_SECONDS:.9,REPLAN_RANGE:110,ARRIVAL:24,
 STANDOFF_MIN:580,STANDOFF_MAX:1000,STANDOFF_SCALE:.62});
export const TANK_LIMIT=TANK_RULES.MAX_PER_TEAM;
export const STEEL_FLOOD_RULES=Object.freeze({COUNT:5,COST:1500,OPENING_COOLDOWN_SECONDS:ARMOR_CONFLICT_RULES.STEEL_FLOOD_OPENING_COOLDOWN_SECONDS,COOLDOWN_SECONDS:120});
export const SUPPORT_AI_RULES=Object.freeze({OPENING_DELAY:8,DECISION_INTERVAL:3,CALL_GAP:8,PLAN:Object.freeze(['missile','armor','tank','a10','incendiary'])});
export const SUPPORTS=Object.freeze({
 missile:Object.freeze({label:'空对地导弹',cost:80,cooldown:25,targeted:true,description:`指定落点，${MISSILE_RULES.WARNING_SECONDS} 秒预警后，一发空对地导弹飞行 ${MISSILE_RULES.FLIGHT_SECONDS} 秒命中。爆炸半径 ${MISSILE_RULES.BLAST_RADIUS}，爆心伤害 ${MISSILE_RULES.DAMAGE}，对载具造成 ${MISSILE_RULES.VEHICLE_DAMAGE_MULTIPLIER} 倍伤害。`}),
 armor:Object.freeze({label:'布莱德利装甲战车',cost:160,cooldown:55,targeted:true,description:'战车从己方后方入场，自由机动并持续驻场。可由玩家接管，在己方补给站维修。'}),
 tank:Object.freeze({label:'艾布拉姆斯主战坦克',cost:500,cooldown:90,targeted:true,description:`${TANK_RULES.HEALTH} 生命重装主战坦克，永久驻留至被摧毁；点击接管，左键主炮与同轴齐射，顶部遥控机枪自动索敌。`}),
 a10:Object.freeze({label:'A-10 双机扫射',cost:220,cooldown:50,targeted:true,shape:'rectangle',description:`框选矩形区域。双机相隔 ${A10_RULES.PLANE_STAGGER} 秒从地图边界外入场，以 ${A10_RULES.PLANES*A10_RULES.CANNON_ROUNDS_PER_PLANE} 发机炮弹和 ${A10_RULES.PLANES*A10_RULES.ROCKETS_PER_PLANE} 枚火箭俯冲扫射。机炮弹落地时造成小范围溅射。`}),
 incendiary:Object.freeze({label:'燃烧弹空袭',cost:INCENDIARY_RULES.COST,cooldown:INCENDIARY_RULES.COOLDOWN,targeted:true,shape:'three-circles',description:`选择 ${INCENDIARY_RULES.AREAS} 片区域，每片包含两个相交的火区。每架 F-4E 平飞连续投放 ${INCENDIARY_RULES.BOMBS_PER_PLANE} 枚燃烧弹，火区持续 ${INCENDIARY_RULES.GROUND_SECONDS} 秒。火焰会持续灼伤倒地敌军，使燃烧中的敌方载具减速 ${Math.round((1-INCENDIARY_RULES.VEHICLE_SPEED_MULTIPLIER)*100)}%。`}),
 nuke:Object.freeze({label:'战术核弹',cost:NUCLEAR_RULES.COST,cooldown:0,targeted:false,description:'5000 积分启动 10 秒倒计时。爆炸将击倒离爆点最远的一名敌兵，消灭其余敌军和已入场增援。友军安全，对局继续。'}),
 steelFlood:Object.freeze({label:'钢铁洪流',cost:STEEL_FLOOD_RULES.COST,cooldown:STEEL_FLOOD_RULES.COOLDOWN_SECONDS,targeted:false,description:`立即派出 ${STEEL_FLOOD_RULES.COUNT} 辆本阵营坦克，从己方后方分路推进至地图中央，随后自由机动。钢铁洪流的坦克使用独立名额，可由玩家接管。`}),
});
const BRADLEY_ROUTE_RADIUS=80,SUPPORT_LANE_SPACING=350;
const healthy=u=>u.hp>0&&!['death','ride','wounded'].includes(u.state);
const active=u=>u.hp>0&&u.state!=='death';
const supportEnabled=game=>isReinforcementMode(game.config.mode)||game.coalition;
const ownedBy=(u,team,faction)=>u.team===team&&(faction===undefined||(u.ownerFaction??u.faction)===faction);
const deployedTankCount=(game,team,faction)=>game.units.filter(u=>ownedBy(u,team,faction)&&u.kind==='tank'&&!u.steelFlood&&active(u)).length;

function forcefieldUnits(combatants,team,owner){
 return combatants.filter(u=>ownedBy(u,team,owner)&&active(u)&&u.maxHp>0&&Number.isFinite(u.maxHp));
}

function allOutAttackUnits(game,combatants,team,owner){
 return combatants.filter(u=>ownedBy(u,team,owner)&&active(u)&&u.state!=='ride'
  &&(u.kind==='human'||u.kind==='tank'||u.vehicleKind==='bradley')
  &&u.x>=0&&u.x<=game.width&&u.z>=0&&u.z<=game.depth);
}

function grantAllOutAttack(unit,until){
 unit.allOutAttackUntil=until;
 for(const actor of [unit.cannon,unit.coax,unit.remote,unit.machineGun,...(unit.autocannons??[])])
  if(actor)actor.allOutAttackUntil=until;
}

export function absorbForcefield(game,target,amount){
 const shield=target.forcefield;
 if(!(shield?.hp>0))return amount;
 const absorbed=Math.min(shield.hp,amount);
 shield.hp-=absorbed;shield.hitAt=game.time;
 const hit={amount:absorbed,broken:shield.hp===0,team:target.team,unitId:target.id};
 game.effect('forcefieldHit',target,{life:.35,...hit});
 if(hit.broken){
  const duration=.52,snapshot={...hit,lethal:amount-absorbed>=target.hp,duration,kind:target.kind,vehicleKind:target.vehicleKind,supportRole:target.supportRole};
  game.effect('forcefieldBreak',target,{life:duration,...snapshot});
  game.emit('forcefieldBreak',{x:target.x,z:target.z,h:target.h??0,...snapshot});
 }
 // The hit that depletes the shield is blocked in full.
 return 0;
}

export function supportCooldownSeconds(game,kind,team=Number(game.config?.playerTeam),ownerFaction){
 if(game.state?.breakthrough&&Object.hasOwn(INFANTRY_SUPPORT,kind))return INFANTRY_SUPPORT[kind].cooldown;
 const base=factionSupportDefinition(game,team,kind,SUPPORTS[kind],ownerFaction).cooldown;
 if(game.coalition)return Math.max(0,base-COALITION_SUPPORT_COOLDOWN_REDUCTION);
 if(game.config?.mode==='ArmorConflict'){
  if(kind==='tank')return Math.max(0,base-ARMOR_CONFLICT_RULES.TANK_COOLDOWN_REDUCTION);
  if(kind==='armor')return Math.max(0,base-ARMOR_CONFLICT_RULES.ARMOR_COOLDOWN_REDUCTION);
 }
 return base;
}

/** Armor Conflict dispatches up to two vehicles per purchase. */
export function armorVehiclesPerCall(game){
 return game.config?.mode==='ArmorConflict'?ARMOR_CONFLICT_RULES.ARMOR_PER_CALL:1;
}

function extraVehicleSlot(game,team,ownerFaction){
 return supportFaction(game,team,ownerFaction)===BANNER.KEY?1:0;
}
export function armorSupportLimit(game,team=Number(game.config?.playerTeam),ownerFaction){
 const base=game.state?.breakthrough?1:game.coalition?COALITION_ARMOR_CAP:
  usesPersistentArmorSupport(game)?ARMOR_CONFLICT_RULES.ARMOR_CAP:Infinity;
 return base+extraVehicleSlot(game,team,ownerFaction);
}

export function armorSupportCount(game,team,ownerFaction){
 const faction=game.coalition?ownerFaction??game.config.playerFaction:undefined;
 return (game.supports??[]).filter(u=>u.kind==='armor'&&!u.bannerTruck&&!u.steelFlood&&ownedBy(u,team,faction)&&active(u)&&!u.destroyed).length;
}

export function armorSupportCallSize(game,team,ownerFaction){
 const limit=armorSupportLimit(game,team,ownerFaction),perCall=armorVehiclesPerCall(game);
 return Number.isFinite(limit)?clamp(limit-armorSupportCount(game,team,ownerFaction),0,perCall):perCall;
}

export function tankSupportLimit(game,team=Number(game.config?.playerTeam),ownerFaction){
 if(game.state?.breakthrough&&team===1)return 0;
 const base=game.state?.breakthrough?1:game.coalition?COALITION_TANK_CAP:
  game.config?.mode==='ArmorConflict'?ARMOR_CONFLICT_RULES.TANK_CAP:TANK_LIMIT;
 return base+extraVehicleSlot(game,team,ownerFaction);
}

/** Battle keeps its two team slots. The coalition uses one slot per human faction. */
export function supportAccount(game,team,ownerFaction){
 const s=game.state?.support;
 if(!s||![0,1].includes(team)||game.coalition&&team!==0)return null;
 const faction=game.coalition?ownerFaction??game.config.playerFaction:undefined;
 const slot=game.coalition?(game.coalitionFactions??COALITION_FACTIONS).indexOf(faction):team;
 if(slot<0)return null;
 const nukeLimit=game.coalition?MONSTER_NUCLEAR_RULES.USES_PER_FACTION:null;
 return {slot,faction,points:s.points?.[slot]??0,earned:s.earned?.[slot]??0,spent:s.spent?.[slot]??0,
  nukeLimit,nukeRemaining:nukeLimit===null?null:s.nukeRemaining[slot],
  readyAt:s.readyAt?.[slot]??{},autoEnabled:s.autoEnabled?.[slot]??{},pending:(s.pending??[]).filter(p=>ownedBy(p,team,faction))};
}

import {heavySlotsFor} from './match-options.js';
import {recordCall} from './field-record.js';
import {supportPolicy,orderedSkills,reserveFor,conditionsAt,availableTargets,markStrike} from './support-plan.js';
export function initializeTacticalSupport(game){
 const kinds=game.state.breakthrough?breachKinds(0):Object.keys(SUPPORTS).filter(kind=>allowsTacticalSupport(game.config.mode,kind));
 const readyAt=()=>Object.fromEntries(kinds.map(kind=>[kind,kind==='steelFlood'?STEEL_FLOOD_RULES.OPENING_COOLDOWN_SECONDS:0]));
 const autoEnabled=()=>Object.fromEntries(kinds.map(kind=>[
  kind,(!game.config.supportPlan&&game.config.mode==='ArmorConflict'&&(kind==='armor'||kind==='tank'))||game.config.automaticSupport?.[kind]!==false,
 ]));
 const slots=game.coalition?game.coalitionFactions??COALITION_FACTIONS:[0,1],zeroes=()=>slots.map(()=>0);
 const openings=slots.map((_,i)=>SUPPORT_AI_RULES.OPENING_DELAY+(game.coalition?i:0));
 game.state.support={points:zeroes(),earned:zeroes(),spent:zeroes(),readyAt:slots.map(readyAt),pending:[],autoEnabled:slots.map(autoEnabled),ai:{nextThink:[...openings],nextCall:[...openings],plan:zeroes(),lastCall:null}};
 if(game.state.breakthrough){
  const s=game.state.support;
  s.points=[260,120];s.earned=[260,120];
  s.readyAt[0].armor=BREACH_RULES.ARMOR_READY;s.readyAt[1].armor=BREACH_RULES.ARMOR_READY;
  delete s.readyAt[1].tank;delete s.autoEnabled[1].tank;
 }
 if(game.coalition)game.state.support.nukeRemaining=slots.map(()=>MONSTER_NUCLEAR_RULES.USES_PER_FACTION);
 game.supports=[];game.supportMissiles=[];game.state.nuclearStrike=null;
 initializeIncendiaryFire(game);
}

/** Record the player's choices while the other sides retain their AI behavior. */
export function setAutomaticSupport(game,team,kind,enabled,ownerFaction){
 const account=supportAccount(game,team,ownerFaction);
 if(!supportEnabled(game)||game.state.winner!==null||!account||!(game.state.breakthrough?breachKinds(team).includes(kind):Object.hasOwn(SUPPORTS,kind)))return false;
 if(!allowsTacticalSupport(game.config.mode,kind))return false;
 if(game.coalition?account.faction!==game.config.playerFaction:team!==Number(game.config.playerTeam))return false;
 const active=enabled===true;
 account.autoEnabled[kind]=active;
 game.config.automaticSupport={...game.config.automaticSupport,[kind]:active};
 return true;
}

/** Convoy passengers and wounded soldiers occupy the same heavy slots as ready ones. */
export function heavySupportCount(game,team,ownerFaction){
 const faction=game.coalition?ownerFaction??game.config.playerFaction:undefined;
 return game.units.filter(u=>ownedBy(u,team,faction)&&u.supportRole==='heavy'&&active(u)).length;
}
export function heavySupportLimit(game){
 const mode=game.config.mode;
 if(game.coalition||mode==='ArmorConflict'||mode==='Breakthrough')return heavySlotsFor(game);
 const populationCap=mode==='Monster'?BATTLE_RULES.HUMAN_CAP:BATTLE_RULES.BATTLE_CAP;
 return Math.ceil(populationCap*BATTLE_RULES.HEAVY_POPULATION_FRACTION);
}
export function tankSupportCount(game,team,ownerFaction){
 const faction=game.coalition?ownerFaction??game.config.playerFaction:undefined;
 return deployedTankCount(game,team,faction)+(game.state.support?.pending||[]).filter(p=>p.kind==='tank'&&ownedBy(p,team,faction)).length;
}

export function tankSupportCallSize(game,team,ownerFaction){
 const perCall=game.config?.mode==='ArmorConflict'?ARMOR_CONFLICT_RULES.TANK_PER_CALL:1;
 return clamp(tankSupportLimit(game,team,ownerFaction)-tankSupportCount(game,team,ownerFaction),0,perCall);
}

function awardCombatPoints(game,target,attacker,reason){
 if(!supportEnabled(game)||game.state.winner!==null)return;
 const team=attacker?attacker.team:target.lastDamageTeam;
 if(![0,1].includes(team)||team===target.team)return;
 const faction=attacker?(attacker.ownerFaction??attacker.faction):target.lastDamageFaction;
 if(game.coalition&&!(game.coalitionFactions??COALITION_FACTIONS).includes(faction))return;
 const account=supportAccount(game,team,faction);
 if(!account)return;
 const role=target.kind==='tank'?'tank':target.vehicleKind==='bradley'?'bradley':target.supportRole==='heavy'?'heavy':'infantry';
 const values=reason==='kill'&&target.kind==='human'?SUPPORT_KILL_POINT_VALUES:SUPPORT_POINT_VALUES;
 return income(game,account.slot,values[role],reason,{targetId:target.id});
}

/** One confirmed enemy death is one shared-team award, including delayed bleed. */
export function awardKillPoints(game,target,attacker=null){
 return awardCombatPoints(game,target,attacker,'kill');
}

/** A fresh enemy knockdown is credited separately from a later confirmed kill. */
export function awardDownPoints(game,target,attacker=null){
 return awardCombatPoints(game,target,attacker,'down');
}

function isAttackAirstrike(kind,spec){
 if(bannerAssault(spec))return false;
 return kind==='a10'&&spec.effectKind!=='pacific-smoke'||kind==='incendiary'||kind==='missile'&&!spec.effectKind;
}

export function airstrikeTargetRearClear(game,team,kind,spec,target){
 if(!isAttackAirstrike(kind,spec))return true;
 if(bannerMist(spec))return airstrikeRearClear(game,team,target,Math.min(game.width,BANNER.mist.width)/2);
 if(kind==='a10'||spec.effectKind==='wz10-cover')return airstrikeRearClear(game,team,target,target.width/2);
 if(kind==='missile')return airstrikeRearClear(game,team,target,MISSILE_RULES.BLAST_RADIUS);
 if(spec.attackPattern==='rafale-guided')return airstrikeRearClear(game,team,target,RAFALE_RULES.SEARCH_RADIUS);
 const reach=incendiaryHorizontalReach(spec.attackPattern);
 return (target.areas??[target]).every(point=>airstrikeRearClear(game,team,point,reach));
}

export function requestTacticalSupport(game,team,kind,target={},ownerFaction){
 const base=Object.hasOwn(SUPPORTS,kind)?SUPPORTS[kind]:null,s=game.state.support,account=supportAccount(game,team,ownerFaction);
 if(!supportEnabled(game))return {ok:false,reason:'当前模式无法调用战术支援。'};
 if(game.state.winner!==null)return {ok:false,reason:'战局已结束。'};
 if(game.state.breakthrough&&account){
  const reason=breachBlock(game,team,kind);
  if(reason)return {ok:false,reason};
  if(Object.hasOwn(INFANTRY_SUPPORT,kind))return requestInfantryCall(game,team,kind,target,account);
  const invalid=breachTargetError(game,team,kind,target);
  if(invalid)return {ok:false,reason:invalid};
 }
 if(!account||!base)return {ok:false,reason:'无效的支援请求。'};
 if(!allowsTacticalSupport(game.config.mode,kind))return {ok:false,reason:kind==='steelFlood'?'钢铁洪流仅在装甲冲突模式可用。':'当前模式不提供这项支援。'};
 const {slot,faction:owner}=account,ownership=owner===undefined?{}:{ownerFaction:owner};
 const spec=factionSupportDefinition(game,team,kind,base,owner),isForcefield=spec.effectKind==='forcefield',isAllOutAttack=spec.effectKind==='allOutAttack';
 const isTransport=spec.effectKind==='pacific-transport',isSmoke=spec.effectKind==='pacific-smoke',isWz10=spec.effectKind==='wz10-cover';
 if(kind==='nuke'&&game.state.nuclearStrike?.phase==='armed')return {ok:false,reason:'已有战术核弹正在倒计时。'};
 if(kind==='nuke'&&account.nukeRemaining===0)return {ok:false,reason:'本阵营核弹次数已用尽。'};
 if(account.points<spec.cost)return {ok:false,reason:'积分不足。'};
 if(game.time<account.readyAt[kind])return {ok:false,reason:'此项支援正在冷却。'};
 const tankCount=kind==='tank'?tankSupportCallSize(game,team,owner):0;
 if(kind==='tank'&&!tankCount)return {ok:false,reason:`主战坦克已达所属阵营 ${tankSupportLimit(game,team,owner)} 辆上限（含等待出场）。`};
 const armorCount=kind==='armor'?armorSupportCallSize(game,team,owner):0;
 if(kind==='armor'&&!armorCount)return {ok:false,reason:`装甲战车已达每${game.coalition?'阵营':'方'} ${armorSupportLimit(game,team,owner)} 辆上限（含入场中的战车）。`};
 if(spec.targeted&&(kind!=='incendiary'||bannerMist(spec))&&!isSmoke&&(!Number.isFinite(target?.x)||!bannerMist(spec)&&!Number.isFinite(target?.z)))return {ok:false,reason:'请在战场上指定支援位置。'};
 const recipients=isForcefield?forcefieldUnits(game.combatants?.()||game.units,team,owner):
  isAllOutAttack?allOutAttackUnits(game,game.combatants?.()||game.units,team,owner):null;
 if(recipients&&!recipients.length)return {ok:false,reason:isForcefield?'当前没有可以施加护盾的单位。':'当前没有可以强化的在场单位。'};
 const faction=supportFaction(game,team,owner),rafale=faction==='eu'&&kind==='incendiary';
 const attackPattern=kind==='incendiary'?incendiaryAttackPattern(game,team,owner):undefined;
 const airstrikeRules=airstrikeTargetRules(spec.attackPattern);
 const airTarget=bannerAssault(spec)?null:bannerMist(spec)?bannerWall(game,target.x):isSmoke?normalizePacificSmoke(target,game):isWz10?normalizeWz10Target(target,game):kind==='a10'?normalizeAirstrikeTarget(target,game,airstrikeRules):rafale?normalizeRafaleTarget(target,game):kind==='incendiary'?normalizeIncendiaryTarget(target,game,{attackPattern}):null;
 if(isSmoke&&!airTarget)return {ok:false,reason:'请指定两个不同的烟幕落点。'};
 if(isWz10&&!airTarget)return {ok:false,reason:'请框选有效的火力掩护区域。'};
 if(kind==='a10'&&!airTarget&&!bannerAssault(spec))return {ok:false,reason:'请指定有效的矩形空袭区域。'};
 if(kind==='incendiary'&&!airTarget)return {ok:false,reason:rafale?'请指定导弹搜索中心。':attackPattern==='thermobaric'?'请选择三个中心分开的温压弹打击区域。':'请选择三个中心分开的燃烧区域。'};
 const flank=isTransport?normalizePacificTransport(target,game,team):null;
 if(isTransport&&!flank)return {ok:false,reason:'请在己方半场选一处可通行的侧翼落点。'};
 const transport=isTransport?game.dispatchVehicle(team,PACIFIC_SUPPORT_RULES.TRANSPORT_CAPACITY,owner,{flank}):null;
 if(isTransport&&!transport)return {ok:false,reason:'上一辆侧翼运输车尚未返回。'};
 const fixedPoint=bannerAssault(spec)?game.coalitionBase(owner)??{x:team?game.width-245:245,z:game.depth/2}:flank??(kind==='nuke'?nuclearStrikePoint(game):kind==='steelFlood'?{x:game.width/2,z:game.depth/2}:null);
 const x=fixedPoint?.x??clamp(airTarget?.x??target?.x??(team?game.width-250:250),25,game.width-25),z=fixedPoint?.z??clamp(airTarget?.z??target?.z??game.depth/2,25,game.depth-25);
 if(!airstrikeTargetRearClear(game,team,kind,spec,airTarget??{x,z}))return {ok:false,reason:AIRSTRIKE_REAR_NOTICE};
 s.points[slot]-=spec.cost;s.spent[slot]+=spec.cost;s.readyAt[slot][kind]=game.time+supportCooldownSeconds(game,kind,team,owner);
 let support,deployment={};
 if(bannerAssault(spec)){
  const group=deployBannerAssault(game,team,owner,kind==='a10');
  support=group[0];
  deployment={supportCount:group.length,supportIds:group.map(v=>v.id)};
 }else if(bannerMist(spec)){
  support=createBannerMist(game,{x,z},team,owner);
 }else if(isTransport){
  support=transport;deployment={passengers:transport.cargo.length};
 }else if(isSmoke){
  support=createPacificSmoke(game,team,airTarget,++game.id,owner);game.supports.push(support);
 }else if(isWz10){
  support=createWz10Support(game,team,airTarget,++game.id,owner);game.supports.push(support);
 }else if(isForcefield){
  support={id:++game.id,kind,team,x,z};
  for(const unit of recipients){
   const cap=unit.maxHp*spec.forcefieldFraction;
   unit.forcefield={hp:cap,maxHp:cap};
   game.effect('forcefieldGranted',unit,{life:.55,amount:cap,team,unitId:unit.id});
  }
 }else if(isAllOutAttack){
  support={id:++game.id,kind,team,x,z};
  for(const unit of recipients)grantAllOutAttack(unit,game.time+spec.duration);
 }else if(kind==='nuke'){
  support={id:++game.id,kind,team,x,z};
 }else if(kind==='tank'){
  const lanes=tankCount>1?supportLanes(game,z,tankCount):[z];
  const tanks=lanes.map(lane=>({id:++game.id,kind,team,readyAt:game.time+TANK_RULES.DEPLOY_DELAY,x,z:lane,supportFaction:faction,...ownership}));
  support=tanks[0];
  if(tanks.length>1){
   deployment={supportCount:tanks.length,supportIds:tanks.map(tank=>tank.id)};
   for(const tank of tanks)tank.supportCallId=support.id;
  }
  s.pending.push(...tanks);
 }else if(kind==='steelFlood'){
  support={id:++game.id,kind,team,x:tankEntryX(game,team),z};
  const lanes=game.map?.steelFloodLanes??supportLanes(game,z,STEEL_FLOOD_RULES.COUNT);
  const scrap=faction===BANNER.KEY;
  const group=(scrap?[lanes[0],lanes[2],lanes[4]]:lanes).map(lane=>deployTank(game,{kind,team,x,z:lane,supportFaction:faction,...ownership}));
  if(scrap)for(const lane of lanes){
   const pickup=createArmoredSupport(game,team,x,lane,faction,ownership);
   pickup.steelFlood=true;
   game.supports.push(pickup);group.push(pickup);
  }
  deployment={supportCount:group.length,supportIds:group.map(v=>v.id)};
 }else if(kind==='missile'){
  support=createMissileSupport(game,team,{x,z},++game.id);game.supports.push(support);
 }else if(kind==='a10'){
  support=createAirstrike(game,team,airTarget,++game.id,faction);game.supports.push(support);
 }else if(kind==='incendiary'){
  support=rafale?createRafaleSupport(team,airTarget,++game.id,game):createIncendiarySupport(team,airTarget,++game.id,game,owner);game.supports.push(support);
 }else{
  const lanes=armorCount>1?supportLanes(game,z,armorCount):[z];
  const vehicles=lanes.map(lane=>createArmoredSupport(game,team,x,lane,faction,ownership));
  support=vehicles[0];
  if(game.config.mode==='ArmorConflict')deployment={supportCount:vehicles.length,supportIds:vehicles.map(vehicle=>vehicle.id)};
  game.supports.push(...vehicles);
  game.emit('vehicle',{team,support:true,x:support.x,z:(lanes[0]+lanes.at(-1))/2,...deployment});
 }
 // These supports enter immediately; tanks announce only after their queued deployment.
 Object.assign(support,{supportFaction:faction,...ownership});
 if(support.planes)for(const plane of support.planes)plane.supportFaction=support.supportFaction;
 if(!recipients&&(kind==='armor'||kind==='a10'||kind==='incendiary'||kind==='missile'||kind==='steelFlood')){
  const arrivalKind=kind==='steelFlood'?{kind:'tank',supportKind:kind}:{kind};
  game.emit('supportArrived',{team,...arrivalKind,supportFaction:support.supportFaction,...ownership,supportId:support.id,x:support.x,z:support.z,...deployment});
 }
 const effect=recipients?{effectKind:spec.effectKind,affectedUnits:recipients.length,supportFaction:faction,supportId:support.id}:spec.effectKind?{effectKind:spec.effectKind}:{};
 recordCall(game,support,spec,kind,{...effect,...deployment});
 markStrike(game,team,kind,spec,airTarget??target);
 game.emit('supportCalled',{team,kind,...ownership,cost:spec.cost,x,z,...effect,...deployment});
 if(kind==='nuke'){
  armNuclearStrike(game,support);
  if(account.nukeLimit!==null)s.nukeRemaining[slot]--;
 }
 return {ok:true,kind,cost:spec.cost,supportId:support.id,...effect,...deployment};
}

function missileTarget(enemies){
 let best=null,bestCount=-1;
 for(const enemy of enemies){const group=enemies.filter(u=>distance(enemy,u)<=MISSILE_RULES.BLAST_RADIUS);if(group.length>bestCount){best=group;bestCount=group.length;}}
 return {x:best.reduce((sum,u)=>sum+u.x,0)/best.length,z:best.reduce((sum,u)=>sum+u.z,0)/best.length,count:best.length};
}
function armorTarget(enemies){
 let best=null,bestCount=-1;
 for(const enemy of enemies){const row=enemies.filter(u=>Math.abs(enemy.z-u.z)<=70);if(row.length>bestCount){best=row;bestCount=row.length;}}
 return {x:best.reduce((sum,u)=>sum+u.x,0)/best.length,z:best.reduce((sum,u)=>sum+u.z,0)/best.length,count:best.length};
}
const TOWER_TANK_POSTS={
 BrokenBanner:{front:'east',fixed:[565,160],reserve:{east:[660,-130],north:[315,-635],south:[485,690]}},
 US:{front:'east',fixed:[780,-60],reserve:{east:[780,190],north:[450,-780],south:[690,780]}},
 Pacific:{front:'east',fixed:[710,0],reserve:{east:[800,-245],north:[430,-750],south:[660,750]}},
 Russia:{front:'north',fixed:[220,-780],reserve:{east:[780,-310],north:[-5,-780],south:[-430,640]}},
 Europe:{front:'south',fixed:[200,780],reserve:{east:[780,315],north:[-240,-780],south:[425,780]}},
};
function coalitionTankDefensePoint(game,team,owner,count){
 const tower=game.state.signalTower,posts=TOWER_TANK_POSTS[owner];
 if(!tower||tower.hp<=0||tower.spawnClosed||!posts)return null;
 const point=([dx,dz])=>({x:tower.x+dx,z:tower.z+dz,count});
 const first=point(posts.fixed);
 const isOwnedTank=u=>u.kind==='tank'&&u.team===team&&u.ownerFaction===owner;
 const occupied=game.units.some(u=>isOwnedTank(u)&&active(u)&&distance(first,u.deployTarget??u)<125)||
  game.state.support.pending.some(u=>isOwnedTank(u)&&distance(first,u)<125);
 if(!occupied)return first;
 const front=towerFrontPressure(game)?.leadingFront??posts.front;
 return point(posts.reserve[front]);
}
function airstrikeTarget(enemies,rules=A10_RULES){
 let best=null,bestCount=-1;
 for(const enemy of enemies){const group=enemies.filter(u=>Math.abs(enemy.x-u.x)<=rules.DEFAULT_WIDTH/2&&Math.abs(enemy.z-u.z)<=rules.DEFAULT_DEPTH/2);if(group.length>bestCount){best=group;bestCount=group.length;}}
 return {x:best.reduce((sum,u)=>sum+u.x,0)/best.length,z:best.reduce((sum,u)=>sum+u.z,0)/best.length,count:best.length};
}

function pacificTransportTarget(game,team,enemies){
 const pressure=towerFrontPressure(game)?.leadingFront,half=game.depth/2;
 const north=enemies.filter(unit=>unit.z<=half).length;
 const upper=pressure==='north'||pressure!=='south'&&north<=enemies.length-north;
 const z=game.depth*(upper?.27:.73),side=team?-1:1;
 const x=game.width/2-side*(game.coalition?390:game.width*.09);
 const count=upper?north:enemies.length-north;
 for(const retreat of [0,290,650]){
  const point={x:clamp(x-retreat*side,100,game.width-100),z,count};
  if(normalizePacificTransport(point,game,team))return point;
 }
 return {x,z,count};
}

function smokeRetreatPath(game,unit,armor){
 const home=unitBaseAnchor(game,unit),ordered=unit.order?.kind==='retreat'&&unit.order.until>game.time;
 if(armor&&unit.repairRoute?.phase==='withdraw'){
  const station=unit.repairRoute.station??nearestSupplyStation(game,unit);
  if(!station||distance(unit,station)<=tankStationRepairRadius(game))return null;
  const path=unit.kind==='tank'?unit.navPath:unit.roamPlan?.repairPhase==='withdraw'?unit.roamPlan.path:null;
  return path?.length?path:game.route(unit,station);
 }
 if(armor&&unit.repairRoute?.phase==='return')return null;
 const retreating=ordered||(armor?unit.phase==='reversing':!unit.order&&unit.tacticalState==='retreat');
 if(!retreating)return null;
 const fallback={x:home.x,z:game.coalition||armor?home.z:unit.z};
 const plan=ordered&&unit.roamPlan?.order===unit.order?unit.roamPlan:null;
 const goal=plan?.goal??unit.navGoal??fallback;
 if(distance(unit,goal)<=45||(unit.x-goal.x)*home.facing<=0)return null;
 const path=plan?.path??unit.navPath;
 return path?.length?path:game.route(unit,goal);
}

function smokeRoutePoint(unit,path,distanceAlong){
 let previous=unit;
 for(const point of path){
  const length=distance(previous,point);
  if(length>distanceAlong){const fraction=distanceAlong/length;
   return {x:previous.x+(point.x-previous.x)*fraction,z:previous.z+(point.z-previous.z)*fraction};}
  distanceAlong-=length;previous=point;
 }
 return previous;
}

export function pacificRetreatSmokeTarget(game,team,owner,combatants=game.combatants?.()||game.units){
 const candidates=combatants.filter(u=>ownedBy(u,team,owner)&&healthy(u)&&!u.player&&!u.action&&!u.mounted&&u.h<=1&&
  u.x>=0&&u.x<=game.width&&u.z>=0&&u.z<=game.depth&&(u.kind==='human'||u.kind==='tank'||u.kind==='armor'&&(!u.persistentArmor||u.deploymentComplete)));
 const armor=u=>u.kind==='tank'||u.kind==='armor';
 candidates.sort((a,b)=>Number(armor(b))-Number(armor(a))||rankOf(b)-rankOf(a)||a.hp/a.maxHp-b.hp/b.maxHp||a.id-b.id);
 for(const unit of candidates){
  const vehicle=armor(unit),path=smokeRetreatPath(game,unit,vehicle);
  if(!path?.length)continue;
  const start=smokeRoutePoint(unit,path,130),end=smokeRoutePoint(unit,path,470);
  let target=normalizePacificSmoke({areas:[start,end]},game)??normalizePacificSmoke({areas:[unit,end]},game);
  if(!target){
   // A short retreat near the supply line still gets smoke across its approach.
   const side=unit.team?-1:1;
   target=normalizePacificSmoke({areas:[end,{x:end.x+side*320,z:end.z}]},game);
  }
  if(target)return {...target,count:1,reason:vehicle?'retreatArmor':'retreatInfantry'};
 }
 return null;
}

/** Armor Conflict commanders save for ready Steel Flood calls before buying ordinary support. */
export function updateSupportCommander(game){
 if(!supportEnabled(game)||game.state.paused||game.state.winner!==null)return;
 if(game.state.breakthrough)return breachCommander(game,SUPPORTS);
 const s=game.state.support,ai=s.ai,t=game.time,controlled=Number(game.config.playerTeam);
 const armorConflict=game.config.mode==='ArmorConflict';
 const nuclearAllowed=allowsTacticalSupport(game.config.mode,'nuke');
 let towerThreat;
 for(const side of game.coalition?game.coalitionFactions??COALITION_FACTIONS:[0,1]){
  const team=game.coalition?0:side,owner=game.coalition?side:undefined;
  const {slot,points:balance,nukeRemaining,autoEnabled:enabled,readyAt}=supportAccount(game,team,owner);
  const playerTeam=game.coalition?owner===game.config.playerFaction:team===controlled;
  const policy=supportPolicy(game,playerTeam,owner??game.faction?.(team));
  const plan=policy?orderedSkills(policy,Object.keys(readyAt)):SUPPORT_AI_RULES.PLAN;
  const points=Math.max(0,balance-reserveFor(game,policy,playerTeam));
  const planReady=(!playerTeam||Object.entries(enabled).some(([kind,active])=>active===true&&allowsTacticalSupport(game.config.mode,kind)))
   &&t>=ai.nextThink[slot]&&t>=ai.nextCall[slot];
  let priority=null;
  if(armorConflict&&!policy){
   const readyVehicle=kind=>t>=readyAt[kind]&&points>=factionSupportDefinition(game,team,kind,SUPPORTS[kind],owner).cost;
   if((!playerTeam||enabled.steelFlood===true)&&t>=readyAt.steelFlood){
    if(points<factionSupportDefinition(game,team,'steelFlood',SUPPORTS.steelFlood,owner).cost)continue;
    priority='steelFlood';
   }
   else if(readyVehicle('tank')&&tankSupportCallSize(game,team,owner)>0)priority='tank';
   else if(readyVehicle('armor')&&armorSupportCallSize(game,team,owner)>0)priority='armor';
  }
  if(!priority&&!planReady)continue;
  const combatants=game.combatants?.()||game.units;
  const own=combatants.some(u=>u.supportRole!=='runner'&&(u.kind!=='armor'||u.persistentArmor&&u.deploymentComplete)&&ownedBy(u,team,owner)&&healthy(u)),
   enemies=combatants.filter(u=>u.team!==team&&healthy(u)&&u.h<=100);
  const event=playerTeam?'supportAutoCall':'supportAI';
  const ownership=owner===undefined?{}:{ownerFaction:owner};
  if(priority&&(own||game.units.some(u=>u.team===team&&active(u)&&u.state==='wounded'))){
   const isSteelFlood=priority==='steelFlood';
   const point=!isSteelFlood&&enemies.length?armorTarget(enemies):{x:game.width/2,z:game.depth/2,count:isSteelFlood?enemies.length:0};
   const target={x:clamp(point.x,25,game.width-25),z:clamp(point.z,25,game.depth-25)};
   const result=requestTacticalSupport(game,team,priority,isSteelFlood?undefined:target,owner);
   if(result.ok){
    ai.nextCall[slot]=t+SUPPORT_AI_RULES.CALL_GAP;
    ai.lastCall={team,...ownership,kind:priority,cost:result.cost,time:t,reason:isSteelFlood?'ultimate':'armorPriority',...target,targetCount:point.count,
     ...(result.supportCount>1?{supportCount:result.supportCount}:{})};
    game.emit(event,{...ai.lastCall});
    continue;
   }
  }
  if(!planReady)continue;
  ai.nextThink[slot]=t+SUPPORT_AI_RULES.DECISION_INTERVAL;
  const nuclearReady=nuclearAllowed&&nukeRemaining!==0&&own&&points>=factionSupportDefinition(game,team,'nuke',SUPPORTS.nuke,owner).cost&&t>=readyAt.nuke&&game.state.nuclearStrike?.phase!=='armed';
  const nuclearTarget=nuclearReady&&(!playerTeam||enabled.nuke)&&(game.coalition?(towerThreat??=isSignalTowerThreatened(game)):
   playerTeam?enemies.length>0:combatants.some(u=>u.team!==team&&active(u)));
  if(nuclearTarget&&!policy){
   const result=requestTacticalSupport(game,team,'nuke',undefined,owner);
   if(result.ok){
    const {x,z}=game.state.nuclearStrike;
    ai.nextCall[slot]=t+SUPPORT_AI_RULES.CALL_GAP;ai.lastCall={team,...ownership,kind:'nuke',x,z,cost:result.cost,time:t,reason:'ultimate',targetCount:enemies.length};game.emit(event,{...ai.lastCall});return;
   }
  }
  if(!own)continue;
  const smokeSupport=factionSupportDefinition(game,team,'a10',SUPPORTS.a10,owner);
  const pacificSmoke=smokeSupport.effectKind==='pacific-smoke';
  const retreatSmoke=pacificSmoke&&t>=readyAt.a10&&(!playerTeam||enabled.a10)?pacificRetreatSmokeTarget(game,team,owner,combatants):null;
  const smokePriority=retreatSmoke&&points>=smokeSupport.cost;
  if(!enemies.length&&!smokePriority&&!policy)continue;
  const missileSupport=factionSupportDefinition(game,team,'missile',SUPPORTS.missile,owner);
  const forcefieldSupport=missileSupport.effectKind==='forcefield',allOutAttackSupport=missileSupport.effectKind==='allOutAttack';
  const needsForcefield=forcefieldSupport&&forcefieldUnits(combatants,team,owner).some(u=>(u.forcefield?.hp??0)<u.maxHp*FORCEFIELD_RULES.HEALTH_FRACTION);
  const hasEngagement=allOutAttackSupport&&allOutAttackUnits(game,combatants,team,owner).some(u=>{
   if(!healthy(u)||u.allOutAttackUntil>t)return false;
   const actor=u.cannon??u,w=WEAPONS[actor.weapon];
   if(!w)return false;
   const range=weaponRange(actor,w);
   return enemies.some(enemy=>distance(u,enemy)<=range&&!game.lineBlocked?.(u,enemy));
  });
  const transportAvailable=missileSupport.effectKind!=='pacific-transport'||!game.vehicles.some(v=>v.team===team&&v.flankRoute&&(!game.coalition||v.ownerFaction===owner));
  const ownUnits=policy?combatants.filter(u=>ownedBy(u,team,owner)&&active(u)):[];
  if(policy&&(Number.isFinite(game.sightLimit)||game.state.mistVisionUntil>t)){
   for(let i=enemies.length-1;i>=0;i--)if(!ownUnits.some(a=>healthy(a)&&game.aiCanAcquire(a,enemies[i])))enemies.splice(i,1);
  }
  const passes=policy?conditionsAt(game,policy,team,ownUnits,enemies):()=>true;
  const openTargets=availableTargets(game,team,enemies);
  const airEnemies=openTargets.filter(u=>airstrikeRearClear(game,team,u));
  const specFor=kind=>kind==='missile'?missileSupport:kind==='a10'?smokeSupport:factionSupportDefinition(game,team,kind,SUPPORTS[kind],owner);
  const bannerTargets=new Map();
  function hasBannerTarget(kind){
   const spec=specFor(kind);
   if(!bannerMist(spec))return true;
   if(!bannerTargets.has(kind))bannerTargets.set(kind,chooseBannerPoint(game,team,airEnemies));
   return !!bannerTargets.get(kind);
  }
  const available=kind=>t>=readyAt[kind]&&passes(kind)&&(kind!=='nuke'||nuclearTarget)&&
   (enemies.length||kind==='tank'||kind==='armor'||kind==='steelFlood'||kind==='a10'&&pacificSmoke)&&
   (kind!=='missile'||!missileSupport.targeted||openTargets.length)&&hasBannerTarget(kind)&&(kind!=='tank'||tankSupportCallSize(game,team,owner)>0)
   &&(kind!=='armor'||armorSupportCallSize(game,team,owner)>0)
   &&(kind!=='a10'||!pacificSmoke||retreatSmoke)
   &&(airEnemies.length||!isAttackAirstrike(kind,specFor(kind)))
   &&(kind!=='missile'||transportAvailable&&(!forcefieldSupport||needsForcefield)&&(!allOutAttackSupport||hasEngagement))&&(!playerTeam||enabled[kind]);
  let index=policy&&policy.style!=='balanced'?0:ai.plan[slot],selected=smokePriority&&policy?.style!=='custom'&&available('a10')?plan.indexOf('a10'):-1;
  // Save for the next eligible card instead of using its budget on cheaper calls.
  for(let n=0;selected<0&&n<plan.length;n++){const candidate=(index+n)%plan.length;if(available(plan[candidate]))selected=candidate;}
  if(selected<0)continue;index=selected;
  const kind=plan[index],spec=specFor(kind);
  if(points<spec.cost)continue;
  const instant=kind==='nuke'||kind==='steelFlood'||bannerAssault(spec)||kind==='missile'&&!spec.targeted;
  const airstrikeRules=airstrikeTargetRules(spec.attackPattern);
  const towerPost=kind==='tank'?coalitionTankDefensePoint(game,team,owner,enemies.length):null;
  const pacificTarget=spec.effectKind==='pacific-transport'?pacificTransportTarget(game,team,enemies):spec.effectKind==='pacific-smoke'?retreatSmoke:null;
  const foes=isAttackAirstrike(kind,spec)?airEnemies:kind==='missile'&&spec.targeted?openTargets:enemies;
  const bannerTarget=bannerTargets.get(kind);
  const reservePost=!foes.length&&(kind==='tank'||kind==='armor')?{x:game.width/2,z:game.depth/2,count:0}:null;
  const point=instant?null:bannerTarget??pacificTarget??towerPost??reservePost??(kind==='missile'?missileTarget(foes):kind==='armor'||kind==='tank'?armorTarget(foes):spec.effectKind==='wz10-cover'?airstrikeTarget(foes,WZ10_RULES):kind==='a10'?airstrikeTarget(foes,airstrikeRules):spec.attackPattern==='rafale-guided'?chooseRafaleTarget(foes,game,team):chooseIncendiaryTarget(foes,game,{attackPattern:spec.attackPattern,team}));
  if(!instant&&!point)continue;
  const rectangleRules=spec.effectKind==='wz10-cover'?WZ10_RULES:kind==='a10'&&!instant&&!pacificSmoke&&!bannerTarget?airstrikeRules:null;
  const center=point&&rectangleRules?airstrikeForwardPoint(game,team,point,rectangleRules.DEFAULT_WIDTH/2):point;
  const fieldPoint=point&&{x:clamp(point.x,25,game.width-25),z:clamp(point.z,25,game.depth-25)};
  const aimedPoint=kind==='missile'&&!instant&&!spec.effectKind?airstrikeForwardPoint(game,team,fieldPoint,MISSILE_RULES.BLAST_RADIUS):fieldPoint;
  const target=instant?undefined:bannerTarget??pacificTarget??(rectangleRules?normalizeAirstrikeTarget(center,game,rectangleRules):kind==='incendiary'?point:aimedPoint);
  const result=requestTacticalSupport(game,team,kind,target,owner);
  if(!result.ok)continue;
  ai.plan[slot]=(index+1)%plan.length;ai.nextCall[slot]=t+SUPPORT_AI_RULES.CALL_GAP;
  const effect=instant?{effectKind:result.effectKind,targetCount:result.affectedUnits??result.supportCount}:{x:target.x,z:target.z,targetCount:point.count};
  ai.lastCall={team,...ownership,kind,cost:spec.cost,time:t,reason:pacificTarget?.reason??'planned',...effect};
  game.emit(event,{...ai.lastCall});
 }
}

function supportLanes(game,z,count){
 const radius=Math.min(BRADLEY_ROUTE_RADIUS,game.depth/2);
 const spacing=Math.min(SUPPORT_LANE_SPACING,(game.depth-2*radius)/(count-1));
 const half=spacing*(count-1)/2;
 const center=clamp(z,radius+half,game.depth-radius-half);
 return Array.from({length:count},(_,i)=>center-half+i*spacing);
}

const PACIFIC_IFV_RULES=Object.freeze({HEALTH_MULTIPLIER:.85,SPEED_MULTIPLIER:1.25,ENGAGE_SECONDS:1.25,LANE_SHIFT:340,ESCAPE_HP:.35,ESCAPE_SECONDS:4,ESCAPE_COOLDOWN:25,ESCAPE_SPEED:1.15,SMOKE_REPAIR_RATE:1.5,SMOKE_REPAIR_CAP:.9});

import {directionFor,coordinateFire} from './front-director.js';
import {suppressionAim} from './platoons.js';
import {repairModules,driveFactor} from './armor-systems.js';
export function createArmoredSupport(game,team,x,z,faction,ownership){
 const direction=team===0?1:-1;
 const hyena=faction===BANNER.KEY,pacific=faction==='wp',permanent=usesPersistentArmorSupport(game);
 const entryX=team===0?-180:game.width+180,travelSpeed=BRADLEY_RULES.SPEED*(hyena?BANNER.HYENA_SPEED:pacific?PACIFIC_IFV_RULES.SPEED_MULTIPLIER:1);
 const centerX=game.width*(game.coalition?COALITION_ARMOR_ROUTE.forwardFraction:.5);
 const stopRemaining=game.coalition?COALITION_ARMOR_ROUTE.stopSeconds:BRADLEY_RULES.STOP_SECONDS;
 const hp=hyena?BANNER.HYENA_HP:BRADLEY_RULES.HEALTH*(pacific?PACIFIC_IFV_RULES.HEALTH_MULTIPLIER:1);
 const life=2*Math.abs(centerX-entryX)/travelSpeed+stopRemaining;
 const support={id:++game.id,kind:'armor',supportFaction:faction,vehicleKind:'bradley',state:'idle',h:0,hp,maxHp:hp,radius:75,team,...ownership,x:entryX,z,life,age:0,direction,facing:direction,phase:'advancing',entryX,centerX,travelSpeed,stopRemaining,movementDirection:direction,trackDistance:0,aimX:x,aimZ:z,cannonAimX:x,cannonAimZ:z,mgAimX:x,mgAimZ:z,cannonShots:0,mgShots:0,missileShots:0,entryMissileShots:0,missiles:[],retreatTime:0,nextRetreatMissileAt:0,lastCannonShotAt:-Infinity,lastMGShotAt:-Infinity};
 enrollVeteran(game,support);
 support.lastArmorDamageAt=game.time;
 if(game.front)support.systemsReady=game.time+4;
 support.fieldRepairing=false;
 if(permanent)Object.assign(support,{
  persistentArmor:true,phase:'deploying',life:Infinity,deploymentComplete:false,deployTarget:{x,z},
  initialLane:z,entryVolleyRemaining:PERSISTENT_ARMOR_RULES.ENTRY_VOLLEY_SECONDS,repairRoute:null,repairing:false,
 });
 if(faction==='ru'){
  support.autocannons=BMPT_AUTOCANNON_MOUNTS.map(({muzzleHeight,muzzleForward,zOffset},index)=>
   vehicleWeapon(support,`autocannon${index}`,'BMPTAutocannon',muzzleForward,muzzleHeight,0,zOffset));
  support.cannon=support.autocannons[0];
  support.nextAutocannon=0;
  support.autocannonCooldown=1/WEAPONS[support.cannon.weapon].rate;
 }else if(hyena){
  support.name='鬣狗';
  support.cannon=vehicleWeapon(support,'cannon','BradleyHMG',40,94,.05);
  support.cannon.weaponRangeMultiplier=BANNER.HYENA_RANGE/WEAPONS.BradleyHMG.range;
  support.cannon.damageMultiplier=BANNER.HYENA_DAMAGE;
  support.cannon.projectileSpeedMultiplier=BANNER.HYENA_PROJECTILE_SPEED_MULTIPLIER;
  support.cannon.tracerStyle='hyenaHMG';
 }else if(pacific){
  support.cannon=vehicleWeapon(support,'cannon','ZBLCanister',240,90,.1);
  support.cannon.hullFacing=direction;
 }else{
  support.cannon=vehicleWeapon(support,'cannon','BradleyCannon',144,74,.1);
  if(game.usesLegacyFactions)support.machineGun=vehicleWeapon(support,'mg','BradleyHMG',80,100,.05);
 }
 if(!game.usesLegacyFactions){
  registerReferenceWeapons(support,support.autocannons??[support.cannon],false);
  const entry=groundVehicleEntrance(game,support);
  if(entry){support.z=entry.z;if(permanent)support.initialLane=entry.z;}
  if(faction==='eu'){
   support.cannon.tracerStyle='cv90Cannon';
   support.cannon.projectileSpeedMultiplier=VEHICLE_PASSIVE_RULES.cv90ProjectileSpeedMultiplier;
   support.cannon.weaponRangeMultiplier=VEHICLE_PASSIVE_RULES.cv90WeaponRangeMultiplier;
  }
  if(faction==='us'){
   support.cannon.spreadCapMultiplier=VEHICLE_PASSIVE_RULES.bradleySpreadCapMultiplier;
   support.cannon.damageMultiplier=VEHICLE_PASSIVE_RULES.bradleyCannonDamageMultiplier;
  }
 }
 if(game.state.breakthrough){
  const base=breachBase(game,team);
  Object.assign(support,{x:base.x,z:base.z,initialLane:z,deploymentComplete:true,phase:'roaming'});
 }
 if(game.state.growth)applyVitality(game,support);
 return support;
}

function vehicleWeapon(vehicle,slot,weapon,muzzleForward,muzzleHeight,cooldown,zOffset=0){
 return initializeVehicleAim({id:`${vehicle.id}:${slot}`,supportVehicleId:vehicle.id,team:vehicle.team,ownerFaction:vehicle.ownerFaction,x:vehicle.x-(slot==='mg'?15:0),z:vehicle.z+zOffset,zOffset,h:0,hp:1,maxHp:1,state:'idle',kind:'human',faction:'Normal',weapon,ammo:99999,magSize:99999,radius:28,cooldown,reloadTime:0,muzzleForward,muzzleHeight,aimX:vehicle.aimX,aimZ:vehicle.aimZ,facing:vehicle.direction},vehicle);
}

function armorTargetPriority(vehicle,a,b,marked){
 const markedPriority=Number(marked?.has(b.id)??false)-Number(marked?.has(a.id)??false);
 if(vehicle.supportFaction==='wp'||vehicle.supportFaction===BANNER.KEY){
  const infantryPriority=Number(b.kind==='human')-Number(a.kind==='human');
  return infantryPriority||markedPriority||armoredVehiclePriority(b,a);
 }
 return markedPriority||(vehicle.supportFaction==='ru'?armoredVehiclePriority(a,b):0);
}

function vehicleCombatRange(actor){
 return weaponRange(actor,WEAPONS[actor.weapon])+(actor.weapon==='ZBLCanister'?actor.muzzleForward:0);
}

function vehicleTargets(game,combatants,vehicle,actor){
 const range=vehicleCombatRange(actor);
 return combatants.filter(u=>{
  if(u.team===vehicle.team||!healthy(u)||u.h>100)return false;
  const separation=distance(actor,u);
  return separation<range&&(game.aiCanAcquire?.(vehicle,u,range,separation)??true)&&vehicleAimWithinArc(actor,u);
 });
}

function updateVehicleWeapon(game,vehicle,actor,target,dt,slot,rateMultiplier=1,cooldownDt=dt,{trigger=true,manual=false}={}){
 const previousRate=actor.fireRateMultiplier??1;
 const extra=bonuses(vehicle).rate;
 if(previousRate!==rateMultiplier)actor.cooldown*=(previousRate+extra)/(rateMultiplier+extra);
 const carryCooldown=rateMultiplier+extra>1||actor.weapon==='ZBLCanister';
 const residual=carryCooldown&&actor.cooldown>0?Math.max(0,cooldownDt-actor.cooldown):0;
 actor.fireRateMultiplier=rateMultiplier;
 actor.cooldown=Math.max(0,actor.cooldown-cooldownDt);actor.fireTime=Math.max(0,(actor.fireTime||0)-dt);
 if((slot==='mg'||carryCooldown)&&actor.cooldown<1e-9)actor.cooldown=0;
 if(!target)return;
 const point=manual?target:armoredFiringPoint(target)??infantryFiringPoint(game,actor,target)??target;
 const aim=slewVehicleAim(actor,point,dt);actor.targetId=target.id;
 if(slot==='cannon'){
  vehicle.cannonAimX=aim.x;vehicle.cannonAimZ=aim.z;vehicle.cannonTargetId=target.id;vehicle.aimX=aim.x;vehicle.aimZ=aim.z;vehicle.facing=actor.facing;
 }else{vehicle.mgAimX=aim.x;vehicle.mgAimZ=aim.z;vehicle.mgTargetId=target.id;}
 if(!trigger||!aim.fireable||(!manual&&!aim.aligned)||!game.fire(actor,aim))return;
 if(residual>0)actor.cooldown=Math.max(0,actor.cooldown-residual);
 const muzzle=game.bullets.at(-1)||{x:actor.x,z:actor.z,h:actor.muzzleHeight};
 const large=slot==='cannon'&&vehicle.supportFaction!==BANNER.KEY;
 game.effect(large?'cannonMuzzle':'hmgMuzzle',muzzle,{life:large?.11:.065,unitId:actor.id,sourceId:vehicle.id,team:vehicle.team,weapon:actor.weapon,
  dx:muzzle.dx??actor.facing,dz:muzzle.dz??0,...(muzzle.tankBore?{tankBore:muzzle.tankBore}:{})});
 if(slot==='cannon'){
  if(muzzle.tankBore?.referenceVehicle)vehicle.cannonRecoilAtShot=muzzle.tankBore.recoil;
  vehicle.lastCannonShotAt=game.time;vehicle.cannonShots++;
  if(large)game.effect('cameraShake',actor,{life:.22,duration:.22,strength:4,startedAt:game.time,sourceId:vehicle.id});
 }else{vehicle.lastMGShotAt=game.time;vehicle.mgShots++;}
}

function updateAreaWeapon(game,v,aim,dt){
 const trigger=distance(v,aim)<vehicleCombatRange(v.cannon);
 if(v.autocannons)updateBmptAutocannons(game,v,aim,dt,{trigger});
 else updateVehicleWeapon(game,v,v.cannon,aim,dt,'cannon',1,dt,{trigger});
}
function updateBmptAutocannons(game,vehicle,target,dt,{trigger=true,manual=false}={}){
 const barrels=vehicle.autocannons;
 const gap=VEHICLE_PASSIVE_RULES.bmptFocusGapSeconds;
 if(vehicle.focusBurst&&game.time-vehicle.lastCannonShotAt>gap)vehicle.focusBurst=null;
 const residual=vehicle.veteran?.level&&vehicle.autocannonCooldown>0?Math.max(0,dt-vehicle.autocannonCooldown):0;
 const elapsed=Math.max(0,vehicle.autocannonCooldown-dt);
 vehicle.autocannonCooldown=elapsed<1e-9?0:elapsed;
 for(const actor of barrels){
  actor.cooldown=Math.max(0,actor.cooldown-dt);
  if(actor.cooldown<1e-9)actor.cooldown=0;
  actor.fireTime=Math.max(0,(actor.fireTime||0)-dt);
 }
 if(!target)return;
 // The turret carries both barrels on one rising axis. Each keeps its own
 // offset, recoil clock and spread while taking turns on the shared trigger.
 const main=barrels[0],point=manual?target:armoredFiringPoint(target)??infantryFiringPoint(game,main,target)??target;
 const aim=slewVehicleAim(main,point,dt);
 const alternateAim=slewVehicleAim(barrels[1],point,dt,aim);
 vehicle.cannonAimX=aim.x;vehicle.cannonAimZ=aim.z;vehicle.cannonTargetId=target.id;
 vehicle.aimX=aim.x;vehicle.aimZ=aim.z;vehicle.facing=main.facing;
 const index=vehicle.nextAutocannon,actor=barrels[index],shotAim=index===0?aim:alternateAim;
 if(vehicle.autocannonCooldown||!trigger||!shotAim.fireable||(!manual&&!shotAim.aligned)||!game.fire(actor,shotAim))return;
 vehicle.autocannonCooldown=Math.max(0,actor.cooldown-residual);
 vehicle.nextAutocannon=1-index;
 vehicle.lastCannonShotAt=game.time;vehicle.cannonShots++;
 const muzzle=game.bullets.at(-1);
 if(muzzle.tankBore?.referenceVehicle)vehicle.cannonRecoilAtShot=muzzle.tankBore.recoil;
 if(!game.usesLegacyFactions){
  const targetId=target.id??target.target?.id??null;
  if(!vehicle.focusBurst||vehicle.focusBurst.aimTargetId!==targetId)vehicle.focusBurst={aimTargetId:targetId,sequence:vehicle.cannonShots};
  muzzle.focusBurst=vehicle.focusBurst.sequence;
 }
 game.effect('cannonMuzzle',muzzle,{life:.065,unitId:actor.id,sourceId:vehicle.id,team:vehicle.team,weapon:actor.weapon,dx:muzzle.dx,dz:muzzle.dz,
  ...(muzzle.tankBore?{tankBore:muzzle.tankBore}:{})});
 game.effect('cameraShake',actor,{life:.10,duration:.10,strength:1.7,startedAt:game.time,sourceId:vehicle.id});
}

function forwardLane(vehicle,position,u,min,max){
 const ahead=(u.x-position.x)*vehicle.direction;
 return u!==vehicle&&healthy(u)&&u.h<=100&&ahead>=min&&ahead<=max
  &&Math.abs(u.z-position.z)<=BRADLEY_ADVANCE_RULES.LANE_HALF_WIDTH;
}

function pauseBradleyAdvance(game,vehicle,combatants,dt){
 const rules=BRADLEY_ADVANCE_RULES;
 if(vehicle.phase!=='advancing'||vehicle.deepAdvance||dt<=0)return 0;
 if(!vehicle.advancePauseUsed&&(vehicle.team?game.width-vehicle.x:vehicle.x)>=game.width*rules.PAUSE_AFTER_FRACTION
  &&(vehicle.centerX-vehicle.x)*vehicle.direction>=rules.PAUSE_MIN_TO_STOP){
  let exposed=0;
  for(const u of combatants){
   if(u.team===vehicle.team||!forwardLane(vehicle,vehicle,u,0,rules.PAUSE_DISTANCE)||game.lineBlocked(vehicle,u))continue;
   exposed++;
   if(exposed<rules.PAUSE_MIN_ENEMIES&&u.kind!=='tank'&&u.vehicleKind!=='bradley')continue;
   vehicle.advancePauseUsed=true;
   vehicle.advancePauseRemaining=rules.PAUSE_SECONDS;
   break;
  }
 }
 const elapsed=Math.min(dt,vehicle.advancePauseRemaining??0);
 if(elapsed>0)vehicle.advancePauseRemaining=Math.max(0,vehicle.advancePauseRemaining-elapsed);
 return elapsed;
}

function deepenBradleyAdvance(game,vehicle,combatants,route){
 const rules=BRADLEY_ADVANCE_RULES;
 if(vehicle.deepAdvance||vehicle.hp<vehicle.maxHp*rules.DEEP_MIN_HEALTH)return false;
 const point=route?bradleyRoutePosition(route,route.progress):vehicle;
 const allies=combatants.filter(u=>u.team===vehicle.team&&forwardLane(vehicle,point,u,80,880));
 if(allies.length<rules.DEEP_MIN_ALLIES)return false;
 const threats=combatants.filter(u=>u.team!==vehicle.team&&forwardLane(vehicle,point,u,0,rules.DEEP_THREAT_RANGE));
 const pressure=threats.reduce((count,u)=>count+(u.kind==='tank'||u.vehicleKind==='bradley'?2:1),0);
 if(!threats.length||allies.length<=pressure)return false;
 const nearest=Math.min(...threats.map(u=>(u.x-point.x)*vehicle.direction));
 const x=clamp(point.x+vehicle.direction*Math.min(rules.DEEP_DISTANCE,nearest-rules.DEEP_STANDOFF),rules.REAR_MARGIN,game.width-rules.REAR_MARGIN);
 const nominalLimit=vehicle.centerX+vehicle.direction*rules.DEEP_DISTANCE;
 const goalX=vehicle.direction===1?Math.min(x,nominalLimit):Math.max(x,nominalLimit);
 const ahead=(goalX-point.x)*vehicle.direction;
 if(ahead<rules.DEEP_MIN_DISTANCE)return false;
 if(route){
  const goal={x:goalX,z:point.z},points=game.route({...point,team:vehicle.team,radius:80},goal);
  if(!points.length||distance(points.at(-1),goal)>60||points.some(p=>(p.x-goalX)*vehicle.direction>1e-7))return false;
  const lengths=points.map((p,i)=>distance(p,i?points[i-1]:point)),total=lengths.reduce((n,d)=>n+d,0);
  if(total>rules.DEEP_DISTANCE*1.65)return false;
  route.waypoints.push(...points);route.lengths.push(...lengths);route.total+=total;
 }
 vehicle.deepAdvance=true;vehicle.deepGoalX=goalX;vehicle.phase='advancing';vehicle.stopRemaining=rules.DEEP_STOP_SECONDS;
 return true;
}

function bradleyEntryCanFire(game,vehicle){
 return !game.usesLegacyFactions&&vehicle.supportFaction==='us'&&!vehicle.deepAdvance&&vehicle.entryMissileShots<BRADLEY_MISSILE_RULES.COUNT;
}

function addBradleyEntrySegment(segments,offset,duration,offFieldTime,positionAt){
 if(offFieldTime>duration+1e-9)return;
 const start=clamp(offFieldTime,0,duration);
 segments.push({volley:'entry',offset:offset+start,duration:duration-start,positionAt:t=>positionAt(start+t)});
}

/** Carry unused time through the rally stops and back along the approach. */
function moveBradley(game,vehicle,combatants,dt,speed){
 let remaining=dt,movingDt=0;const segments=[];
 while(remaining>1e-9&&vehicle.phase!=='finished'){
  if(vehicle.phase==='holding'){
   const elapsed=Math.min(remaining,vehicle.stopRemaining);vehicle.stopRemaining=Math.max(0,vehicle.stopRemaining-elapsed);remaining-=elapsed;
   if(vehicle.stopRemaining<=1e-9){
    if(deepenBradleyAdvance(game,vehicle,combatants))continue;
    vehicle.stopRemaining=0;vehicle.phase='reversing';const x=vehicle.x,z=vehicle.z;segments.push({offset:dt-remaining,duration:0,positionAt:()=>({x,z})});
   }else break;
  }else{
   const advancing=vehicle.phase==='advancing',goal=advancing?(vehicle.deepGoalX??vehicle.centerX):vehicle.entryX,sign=vehicle.direction*(advancing?1:-1),distance=Math.max(0,(goal-vehicle.x)*sign),elapsed=Math.min(remaining,distance/speed),travel=elapsed*speed;
   const x=vehicle.x,z=vehicle.z,offset=dt-remaining,positionAt=t=>({x:x+sign*speed*t,z});
   if(!advancing)segments.push({offset,duration:elapsed,positionAt});
   else if(bradleyEntryCanFire(game,vehicle)){
    const boundary=vehicle.team===0?0:game.width;
    addBradleyEntrySegment(segments,offset,elapsed,(boundary-x)*sign/speed,positionAt);
   }
   vehicle.x+=sign*travel;vehicle.trackDistance+=(advancing?1:-1)*travel;remaining-=elapsed;
   if(travel>0)movingDt+=elapsed;
   if(distance-travel<=1e-7){vehicle.x=goal;vehicle.phase=advancing?'holding':'finished';}else break;
  }
 }
 vehicle.movementDirection=vehicle.phase==='advancing'?vehicle.direction:vehicle.phase==='reversing'?-vehicle.direction:0;
 const destination=vehicle.deepGoalX??vehicle.centerX;
 vehicle.life=vehicle.phase==='advancing'?Math.abs(destination-vehicle.x)/speed+vehicle.stopRemaining+Math.abs(destination-vehicle.entryX)/speed:vehicle.phase==='holding'?vehicle.stopRemaining+Math.abs(destination-vehicle.entryX)/speed:vehicle.phase==='reversing'?Math.abs(vehicle.entryX-vehicle.x)/speed:0;
 return {segments,movingDt};
}

function bradleyRoutePosition(route,position){
 let progress=clamp(position,0,route.total),leg=0;while(leg<route.lengths.length-1&&progress>route.lengths[leg])progress-=route.lengths[leg++];
 const a=route.waypoints[leg],b=route.waypoints[leg+1],fraction=route.lengths[leg]>0?progress/route.lengths[leg]:0;
 return {x:a.x+(b.x-a.x)*fraction,z:a.z+(b.z-a.z)*fraction};
}

/** Route armored support around permanent battlefield structures, then retrace it. */
function moveBradleyThroughTerrain(game,vehicle,combatants,dt,speed){
 let route=vehicle.terrainRoute;
 if(!route){
  const radius=BRADLEY_ROUTE_RADIUS,start={x:vehicle.team?game.width-radius:radius,z:clamp(vehicle.z,radius,game.depth-radius),team:vehicle.team,radius};
  let points=game.route(start,{x:vehicle.centerX,z:start.z});
  if(!points.length)points=game.route(start,{x:vehicle.centerX,z:game.depth/2});
  if(!points.length){vehicle.phase='finished';vehicle.life=0;vehicle.movementDirection=0;return {segments:[],movingDt:0};}
  const waypoints=[{x:vehicle.entryX,z:start.z},{x:start.x,z:start.z},...points],lengths=waypoints.slice(1).map((p,i)=>distance(p,waypoints[i]));
  route=vehicle.terrainRoute={waypoints,lengths,total:lengths.reduce((n,d)=>n+d,0),progress:0};
 }
 let remaining=dt,movingDt=0;const segments=[];
 while(remaining>1e-9&&vehicle.phase!=='finished'){
  if(vehicle.phase==='holding'){
   const consumed=Math.min(remaining,vehicle.stopRemaining);vehicle.stopRemaining=Math.max(0,vehicle.stopRemaining-consumed);remaining-=consumed;
   if(vehicle.stopRemaining<=1e-9){
    if(deepenBradleyAdvance(game,vehicle,combatants,route))continue;
    vehicle.stopRemaining=0;vehicle.phase='reversing';const position=route.progress;segments.push({offset:dt-remaining,duration:0,positionAt:()=>bradleyRoutePosition(route,position)});
   }else break;
  }else{
   const forward=vehicle.phase==='advancing',left=forward?route.total-route.progress:route.progress,consumed=Math.min(remaining,Math.max(0,left)/speed),travel=consumed*speed;
   const progress=route.progress,offset=dt-remaining,direction=forward?1:-1;
   const positionAt=t=>bradleyRoutePosition(route,progress+direction*speed*t);
   if(!forward)segments.push({offset,duration:consumed,positionAt});
   else if(bradleyEntryCanFire(game,vehicle)){
    const boundary=vehicle.team===0?0:game.width;
    addBradleyEntrySegment(segments,offset,consumed,(Math.abs(boundary-vehicle.entryX)-progress)/speed,positionAt);
   }
   route.progress=clamp(route.progress+(forward?travel:-travel),0,route.total);vehicle.trackDistance+=(forward?travel:-travel);remaining-=consumed;
   if(travel>0)movingDt+=consumed;
   if(left-travel<=1e-7){vehicle.phase=forward?'holding':'finished';if(!forward)route.progress=0;}else break;
  }
 }
 Object.assign(vehicle,bradleyRoutePosition(route,route.progress));
 vehicle.movementDirection=vehicle.phase==='advancing'?vehicle.direction:vehicle.phase==='reversing'?-vehicle.direction:0;
 vehicle.life=vehicle.phase==='advancing'?(2*route.total-route.progress)/speed+vehicle.stopRemaining:vehicle.phase==='holding'?vehicle.stopRemaining+route.total/speed:vehicle.phase==='reversing'?route.progress/speed:0;
 return {segments,movingDt};
}

function drivePersistentArmor(game,vehicle,dx,dz,dt,speed,{reverse=false,arrival=Infinity,guarded=false}={}){
 const motion=vehicle.supportFaction==='wp'?VEHICLE_MOTION.zbl:VEHICLE_MOTION.ifv;
 const proposed=stepVehicleMotion(vehicle,dx,dz,dt,speed*soilSpeed(game,vehicle),motion,arrival);
 const step=guarded?limitHordeArmorMotion(game,vehicle,proposed):proposed;
 if(step.blocked)stopVehicleMotion(vehicle);
 if(Math.hypot(step.x,step.z)<1e-9)return 0;
 const x=vehicle.x,z=vehicle.z;
 const turns=!reverse&&Math.abs(step.x)>1e-6&&Math.sign(step.x)!==vehicle.direction;
 game.resolveCover(vehicle,step.x,step.z,turns);
 const mx=vehicle.x-x,mz=vehicle.z-z,moved=Math.hypot(mx,mz);
 if(Math.abs(mx-step.x)>1e-4)vehicle.driveVelocityX=0;
 if(Math.abs(mz-step.z)>1e-4)vehicle.driveVelocityZ=0;
 if(moved<1e-6)return 0;
 if(Math.abs(mx)>1e-6&&!reverse)vehicle.direction=Math.sign(mx);
 const travelDirection=Math.abs(mx)>1e-6?Math.sign(mx):reverse?-vehicle.direction:vehicle.direction;
 vehicle.trackDistance+=moved*travelDirection*vehicle.direction;
 vehicle.movementDirection=travelDirection;
 vehicle.moving=true;
 return step.elapsed;
}

function pacificArmorFlank(game,vehicle,target,range,combatants,crowding){
 const rules=PACIFIC_IFV_RULES,plan=vehicle.pacificFlank;
 if(plan?.point&&game.time<plan.until&&distance(vehicle,plan.point)>38)return plan.point;
 if(plan?.until>game.time&&!plan.point)return null;
 const distanceToTarget=distance(vehicle,target);
 if(distanceToTarget>range*.89||distanceToTarget<390||!vehicleAimWithinArc(vehicle.cannon,target)||game.lineBlocked(vehicle,target)){
  vehicle.pacificFlank=null;
  return undefined;
 }
 if(!plan||plan.point){vehicle.pacificFlank={until:game.time+rules.ENGAGE_SECONDS};return null;}
 const facing=Math.sign(target.x-vehicle.x)||(vehicle.team?-1:1);
 const candidates=[-1,1].map(side=>({x:clamp(vehicle.x+facing*110,vehicle.radius,game.width-vehicle.radius),
  z:clamp(vehicle.z+side*rules.LANE_SHIFT,vehicle.radius,game.depth-vehicle.radius),team:vehicle.team}));
 const cost=point=>{
  const threats=combatants.filter(u=>u.team!==vehicle.team&&healthy(u)&&distance(u,point)<490).length;
  return threats*105+Math.abs(distance(point,target)-670)*.3+(game.lineBlocked(point,target)?280:0)+crowding(point);
 };
 for(const point of candidates.sort((a,b)=>cost(a)-cost(b))){
  const path=game.route(vehicle,point),end=path.at(-1);
  if(end&&Math.abs(end.z-vehicle.z)>150){vehicle.pacificFlank={point:end,until:game.time+5.5};return end;}
 }
 vehicle.pacificFlank={until:game.time+rules.ENGAGE_SECONDS};
 return null;
}

function planPersistentArmor(game,vehicle,combatants){
 const rules=PERSISTENT_ARMOR_RULES,order=vehicle.order,forward=vehicle.team?-1:1;
 const crowding=armorCrowding(game,vehicle,combatants),needsRoom=armorNeedsRoom(vehicle,crowding);
 const spread=(goal,laneCost=()=>0)=>{
  if(crowding(goal)===0)return goal;
  const cost=point=>crowding(point)+distance(point,goal)*.62+distance(point,vehicle)*.12+laneCost(point);
  return armorLanePoints(game,vehicle,goal).map(point=>({point,value:cost(point)})).sort((a,b)=>a.value-b.value)[0].point;
 };
 if(order?.point&&order.kind!=='focus'){
  const goal=orderDestination(game,vehicle);
  if(distance(vehicle,goal)<45){if(order.kind==='move')vehicle.order=null;return null;}
  return spread(goal);
 }
 if(order?.kind==='retreat')return spread(unitBaseAnchor(game,vehicle));
 if(order?.kind==='follow'){
  const leader=combatants.find(u=>u.id===order.leaderId&&healthy(u));
  if(leader&&leader!==vehicle)return spread({x:leader.x-forward*220,z:leader.z+Math.sign(vehicle.z-leader.z||1)*115});
 }
 if(game.state.breakthrough&&!order){
  if(!vehicle.team&&game.state.breakthrough.unlockAt>game.time){
   const stage=breachBase(game,0);
   return distance(vehicle,stage)>165?spread(stage):null;
  }
  const sector=game.state.breakthrough.active.filter(p=>p.status!=='destroyed');
  const site=sector.find(p=>p.status==='armed')??sector.sort((a,b)=>Math.abs(vehicle.initialLane-a.z)-Math.abs(vehicle.initialLane-b.z))[0];
  if(site){
   const goal={x:site.x-forward*380,z:site.z+(site.z>game.depth/2?-128:128)};
   if(distance(vehicle,goal)>120)return spread(goal);
   return null;
  }
 }
 const range=vehicleCombatRange(vehicle.cannon),marked=t90AlliedFireTargets(game,vehicle);
 const list=combatants.filter(u=>u.team!==vehicle.team&&healthy(u)&&u.h<=100&&u.x>=0&&u.x<=game.width);
 const visible=u=>game.aiCanAcquire?.(vehicle,u)??true;
 const acquired=list.filter(visible);
 const candidates=acquired.length?acquired:list;
 const orderTargets=(a,b)=>armorTargetPriority(vehicle,a,b,marked)||distance(vehicle,a)-distance(vehicle,b)||a.id-b.id;
 const ahead=order?.kind==='charge'?candidates.filter(u=>(u.x-vehicle.x)*forward>=0):candidates;
 const focus=order?.kind==='focus'&&acquired.find(a=>a.id===order.point?.targetId);
 const target=focus||(ahead.length?ahead:candidates).sort(orderTargets)[0];
 if(!target){
  const deployment=vehicle.deployTarget;
  if(deployment&&distance(vehicle,deployment)>rules.ARRIVAL)return spread(deployment);
  vehicle.deployTarget=null;
  const patrolX=game.width*(vehicle.team?.56:.44);
  if(Math.abs(vehicle.x-patrolX)>rules.ARRIVAL)return spread({x:patrolX,z:vehicle.initialLane});
  return needsRoom?spread(vehicle):null;
 }
 vehicle.deployTarget=null;
 if(!needsRoom&&vehicle.supportFaction==='wp'&&order?.kind!=='charge'){
  const flank=pacificArmorFlank(game,vehicle,target,range,combatants,crowding);
  if(flank!==undefined)return flank;
 }
 const separation=distance(vehicle,target),engagement=order?.kind==='charge'?.5:rules.STANDOFF_SCALE;
 const standOff=clamp(range*engagement,rules.STANDOFF_MIN,rules.STANDOFF_MAX);
 const hasLine=!game.lineBlocked(vehicle,target),canFire=vehicleAimWithinArc(vehicle.cannon,target);
 const firingCost=point=>{
  const from={...point,team:vehicle.team,weapon:vehicle.cannon.weapon};
  return (game.lineBlocked(from,target)?750:0)+(vehicleAimWithinArc(from,target)?0:560)+
   Math.max(0,distance(from,target)-range*.94)*.9;
 };
 if(visible(target)&&hasLine&&canFire&&separation<=range*.94&&separation>=standOff*.72&&separation<=standOff*1.17){
  if(!needsRoom)return null;
  const lane=spread(vehicle,firingCost);
  return distance(lane,vehicle)>rules.ARRIVAL?lane:null;
 }
 const facing=Math.sign(target.x-vehicle.x)||forward,goal={x:target.x-facing*standOff,z:target.z};
 if(hasLine&&canFire)return spread(goal,firingCost);
 // Try an offset with a shooting lane when the enemy is behind a building.
 const offsets=[0,-260,260,-450,450],safe=point=>({
  x:clamp(point.x,vehicle.radius,game.width-vehicle.radius),z:clamp(point.z,vehicle.radius,game.depth-vehicle.radius),
  team:vehicle.team,
 });
 return offsets.map(dz=>safe({x:goal.x,z:goal.z+dz})).sort((a,b)=>{
  const cost=p=>distance(p,vehicle)+(game.lineBlocked(p,target)?750:0)+.3*Math.abs(p.z-target.z)+crowding(p);
  return cost(a)-cost(b);
 })[0];
}

function updateArmorRepairRoute(game,vehicle,manual,station,radius){
 if(manual||vehicle.order?.until>game.time||!station||!vehicle.deploymentComplete){vehicle.repairRoute=null;return null;}
 let route=vehicle.repairRoute;
 if(vehicle.hp<vehicle.maxHp*retreatThreshold(vehicle,TANK_RULES.REPAIR_RETREAT_FRACTION)&&route?.phase!=='withdraw'){
  const outside=distance(vehicle,station)>radius;
  const front=route?.front??(outside?{x:vehicle.x,z:vehicle.z}:null);
  route=vehicle.repairRoute={phase:'withdraw',front,station};
  if(outside)vehicle.direction=Math.sign(vehicle.x-station.x)||vehicle.direction;
 }
 if(!route)return null;
 if(route.phase==='withdraw'){
  if(vehicle.hp<vehicle.maxHp)return {phase:'withdraw',goal:distance(vehicle,station)>radius?route.station:null};
  route.phase='return';
 }
 // Terrain routing can snap a near-wall origin to a safe nearby endpoint.
 const returnPoint=(vehicle.roamPlan?.repairPhase==='return'&&vehicle.roamPlan.destination)||route.front;
 if(returnPoint&&distance(vehicle,returnPoint)>PERSISTENT_ARMOR_RULES.ARRIVAL)return {phase:'return',goal:route.front};
 vehicle.repairRoute=null;
 return null;
}

function serviceArmor(game,vehicle,dt,radius){
 if(!vehicle.deploymentComplete||vehicle.h>1||vehicle.hp>=vehicle.maxHp&&!vehicle.faults)return false;
 const station=nearestSupplyStation(game,vehicle);
 if(!station||distance(vehicle,station)>radius)return false;
 vehicle.hp=Math.min(vehicle.maxHp,vehicle.hp+stationRepairTime(game,station,dt)*TANK_RULES.REPAIR_HP_PER_SECOND);
 vehicle.repairing=vehicle.hp<vehicle.maxHp;
 return true;
}

/** After a short border entry, make an autonomous decision instead of replaying a sortie. */
function movePersistentArmor(game,vehicle,combatants,driveDt,speed,manual,repair){
 const segments=[];
 const starting={x:vehicle.x,z:vehicle.z};
 const boundary=vehicle.team?game.width:0,forward=vehicle.team?-1:1;
 let entry=null,offset=0,beforeBorder=0,activeDt=driveDt,movingDt=0;
 if(!vehicle.deploymentComplete){
  const margin=groundVehicleClearance(vehicle);
  const safeX=vehicle.team?game.width-(margin?.right??vehicle.radius):margin?.left??vehicle.radius;
  const gap=Math.max(0,(safeX-vehicle.x)*forward);
  const motion=vehicle.supportFaction==='wp'?VEHICLE_MOTION.zbl:VEHICLE_MOTION.ifv;
  entry=stepVehicleRoute(vehicle,driveDt,Infinity,speed,motion);
  const step=limitHordeArmorMotion(game,vehicle,{x:forward*Math.min(gap,entry.travel),z:0});
  const travel=Math.abs(step.x),reached=travel>=gap-1e-7;
  if(step.blocked)stopVehicleMotion(vehicle);
  const borderGap=Math.max(0,(boundary-starting.x)*forward);
  beforeBorder=travel>=borderGap-1e-7?entry.timeAt(borderGap):Infinity;
  vehicle.x+=forward*travel;vehicle.trackDistance+=travel;
  offset=reached?entry.timeAt(gap):entry.elapsed;
  if(travel>0){vehicle.movementDirection=forward;vehicle.moving=true;movingDt+=offset;}
  if(reached){
   vehicle.driveVelocityX=forward*entry.speedAt(offset);
   vehicle.routeSpeed=0;
   vehicle.deploymentComplete=true;vehicle.phase='roaming';
  }
  activeDt-=offset;
 }
 const enteredAt={x:vehicle.x,z:vehicle.z};
 if(vehicle.deploymentComplete){
  if(manual){
   vehicle.phase='roaming';
   vehicle.order=null;vehicle.deployTarget=null;vehicle.roamPlan=null;
   if(activeDt>0)movingDt+=drivePersistentArmor(game,vehicle,manual.x,manual.z,activeDt,speed);
  }else if(activeDt>0){
   if(vehicle.order?.until<=game.time||vehicle.order?.point&&!combatants.some(a=>a.id===vehicle.order.leaderId&&healthy(a)))vehicle.order=null;
   const order=vehicle.order,plan=vehicle.roamPlan;
   if(!plan||plan.order!==order||plan.repairPhase!==repair?.phase||repair&&Boolean(plan.goal)!==Boolean(repair.goal)||plan.replanAt<=game.time){
    const goal=repair?repair.goal:directionFor(game,vehicle)??planPersistentArmor(game,vehicle,combatants);
    const changed=goal&&(!plan?.goal||distance(goal,plan.goal)>PERSISTENT_ARMOR_RULES.REPLAN_RANGE);
    const path=goal?(changed||!plan?.path?.length?game.route(vehicle,goal):plan.path):[];
    vehicle.roamPlan={order,repairPhase:repair?.phase,goal,path,destination:path.at(-1),replanAt:game.time+PERSISTENT_ARMOR_RULES.REPLAN_SECONDS+(vehicle.id%7)*.023};
   }
   const path=vehicle.roamPlan.path;
   while(path.length&&distance(vehicle,path[0])<=(path.length>1?5:PERSISTENT_ARMOR_RULES.ARRIVAL))path.shift();
   const withdraw=repair?repair.phase==='withdraw':order?.kind==='retreat';
   const move=repair&&!repair.goal?{point:null,reverse:withdraw}:hordeArmorSteering(game,vehicle,path[0],withdraw);
   const {point,reverse}=move;
   movingDt+=drivePersistentArmor(game,vehicle,point?point.x-vehicle.x:0,point?point.z-vehicle.z:0,activeDt,speed,
    {reverse,arrival:point?distance(vehicle,point):Infinity,guarded:true});
  }
 }
 if(bradleyEntryCanFire(game,vehicle)&&vehicle.entryVolleyRemaining>0&&Number.isFinite(beforeBorder)){
  const duration=Math.min(vehicle.entryVolleyRemaining,Math.max(0,driveDt-beforeBorder));
  if(duration>0){
   const at=t=>{
    const elapsed=beforeBorder+t;
    if(entry&&elapsed<=offset)return {x:starting.x+forward*entry.distanceAt(elapsed),z:starting.z};
    const fraction=(elapsed-offset)/Math.max(1e-8,driveDt-offset);
    return {x:enteredAt.x+(vehicle.x-enteredAt.x)*fraction,z:enteredAt.z+(vehicle.z-enteredAt.z)*fraction};
   };
   segments.push({volley:'entry',offset:beforeBorder,duration,positionAt:at});
   vehicle.entryVolleyRemaining-=duration;
  }
 }
 return {segments,movingDt};
}

function zblEscapeMultiplier(vehicle,now){
 const rules=PACIFIC_IFV_RULES,low=vehicle.hp<vehicle.maxHp*rules.ESCAPE_HP;
 if(low&&!vehicle.zblWasLow&&now>=(vehicle.zblEscapeReadyAt??-Infinity)){
  vehicle.zblEscapeUntil=now+rules.ESCAPE_SECONDS;
  vehicle.zblEscapeReadyAt=now+rules.ESCAPE_COOLDOWN;
 }
 vehicle.zblWasLow=low;
 return now<(vehicle.zblEscapeUntil??-Infinity)?rules.ESCAPE_SPEED:1;
}

/** Each vehicle engages targets during the approach, stop and reverse. */
function updateBradley(game,vehicle,dt,controls){
 const disabled=vehicleThermobaricDisabled(vehicle,game.time),pacific=vehicle.cannon?.weapon==='ZBLCanister';
 const escape=pacific?zblEscapeMultiplier(vehicle,game.time):1;
 const speed=vehicle.travelSpeed*driveFactor(vehicle,game.time)*bonuses(vehicle).speed*burningArmorSpeedMultiplier(vehicle)*vehicleSnareSpeedMultiplier(vehicle,game.time)*allOutAttackMovementMultiplier(vehicle,game.time)*pacificSmokeMovementMultiplier(game,vehicle)*escape;
 const trackDistance=vehicle.trackDistance;
 const combatants=game.combatants?.()||game.units;
 const enabledDt=clamp(game.time-(vehicle.disabledUntil??-Infinity),0,dt);
 const persistent=vehicle.persistentArmor===true;
 const controlled=persistent&&vehicle.deploymentComplete&&vehicle.id===game.playerId;
 const manual=controlled&&!disabled?game.inputState(controls??{}):null;
 const driveDt=persistent?enabledDt:enabledDt-pauseBradleyAdvance(game,vehicle,combatants,enabledDt);
 const repairRadius=persistent?tankStationRepairRadius(game):0;
 const repair=persistent?updateArmorRepairRoute(game,vehicle,controlled,nearestSupplyStation(game,vehicle),repairRadius):null;
 if(persistent){vehicle.moving=false;vehicle.movementDirection=0;vehicle.repairing=false;}
 vehicle.fieldRepairing=false;
 if(pacific)vehicle.zblSmokeRepairing=false;
 if(driveDt===0)vehicle.movementDirection=0;
 if(disabled)stopVehicleMotion(vehicle);
 const {segments,movingDt}=driveDt<=0?{segments:[],movingDt:0}:persistent?movePersistentArmor(game,vehicle,combatants,driveDt,speed,manual,repair):
  vehicle.terrainRoute||game.covers.some(c=>c.terrainSolid)?moveBradleyThroughTerrain(game,vehicle,combatants,driveDt,speed):moveBradley(game,vehicle,combatants,driveDt,speed);
 const serviced=persistent&&serviceArmor(game,vehicle,dt,repairRadius);
 repairModules(game,vehicle,dt,serviced);
 if(!serviced&&vehicle.phase!=='finished'&&vehicle.x>=0&&vehicle.x<=game.width){
  const smoke=pacific&&game.abramsSmokeZones?.some(zone=>zone.team===vehicle.team&&game.time<zone.endsAt&&distance(vehicle,zone)<=zone.radius);
  if(smoke)repairArmorInField(game,vehicle,dt,PACIFIC_IFV_RULES.SMOKE_REPAIR_RATE,PACIFIC_IFV_RULES.SMOKE_REPAIR_CAP);
  else repairArmorInField(game,vehicle,dt);
  vehicle.zblSmokeRepairing=!!smoke&&vehicle.fieldRepairing;
 }
 // Launches use offsets relative to the whole tick, including disabled or paused time.
 for(const segment of segments)segment.offset+=dt-driveDt;
 const launches=pacific||vehicle.order?.directive==='silent'||vehicle.supportFaction===BANNER.KEY?[]:scheduleBradleyMissiles(game,vehicle,segments,dt);if(vehicle.phase==='finished')return launches;
 const cannon=vehicle.cannon;
 if(pacific)cannon.hullFacing=vehicle.direction;
 const faction=game.usesLegacyFactions?null:vehicle.supportFaction;
 for(const actor of vehicle.autocannons??[cannon]){actor.x=vehicle.x;actor.z=vehicle.z+(actor.zOffset??0);}
 const parkedRepair=repair?.phase==='withdraw'&&vehicle.repairing&&!vehicle.moving&&vehicle.hp<vehicle.maxHp*TANK_RULES.REPAIR_FIRE_FRACTION;
 const cannonTargets=disabled||manual||parkedRepair?[]:vehicleTargets(game,combatants,vehicle,cannon);
 const radius=WEAPONS[cannon.weapon].explosiveRadius??150;
 const densities=new Map();
 const density=target=>{
  if(!densities.has(target))densities.set(target,cannonTargets.reduce((count,u)=>count+(distance(target,u)<=radius?1:0),0));
  return densities.get(target);
 };
 const marked=disabled?null:t90AlliedFireTargets(game,vehicle);
 const targetPriority=(a,b)=>game.usesLegacyFactions?0:armorTargetPriority(vehicle,a,b,marked);
 const order=(a,b)=>targetPriority(a,b)||density(b)-density(a)||distance(cannon,a)-distance(cannon,b)||a.id-b.id;
 cannonTargets.sort(hordeArmorTargetOrder(game,vehicle,order));
 coordinateFire(game,vehicle,cannonTargets);
 if(vehicle.order?.kind==='focus'){
  const i=cannonTargets.findIndex(a=>a.id===vehicle.order.point.targetId&&!game.lineBlocked(cannon,a));
  if(i>0)cannonTargets.unshift(cannonTargets.splice(i,1)[0]);
 }
 const area=disabled||manual?null:suppressionAim(game,vehicle);
 if(area){
  updateAreaWeapon(game,vehicle,area,dt);return launches;
 }
 const preferredCannon=game.coalition?cannonTargets.find(enemy=>!game.lineBlocked(cannon,enemy))??cannonTargets[0]:cannonTargets[0];
 if(vehicle.autocannons){
  updateBmptAutocannons(game,vehicle,manual?.aim??preferredCannon,dt,{manual:!!manual,trigger:manual?.fire??true});
  return launches;
 }

 if(faction===BANNER.KEY){
  const target=manual?.aim??cannonTargets.find(enemy=>!game.lineBlocked(cannon,enemy));
  updateVehicleWeapon(game,vehicle,cannon,target,dt,'cannon',hyenaSuppressionActive(vehicle,game.time)?BANNER.HYENA_RATE:1,dt,{manual:!!manual,trigger:manual?.fire??true});
  return launches;
 }
 if(pacific){
  const target=manual?.aim??cannonTargets.find(enemy=>!game.lineBlocked(cannon,enemy));
  updateVehicleWeapon(game,vehicle,cannon,target,dt,'cannon',1,dt,{manual:!!manual,trigger:manual?.fire??true});
  return launches;
 }
 const stabilized=faction==='eu'&&vehicle.movementDirection!==0&&Math.abs(vehicle.trackDistance-trackDistance)>1e-7;
 if(faction==='eu'){
  cannon.spreadGrowthMultiplier=stabilized?VEHICLE_PASSIVE_RULES.cv90MovingSpreadGrowthMultiplier:1;
  cannon.spreadCapMultiplier=stabilized?VEHICLE_PASSIVE_RULES.cv90MovingSpreadCapMultiplier:1;
 }
 const inField=vehicle.x>=0&&vehicle.x<=game.width&&(!persistent||vehicle.deploymentComplete);
 const parked=movingDt===0||vehicle.phase==='holding';
 const suppresses=faction==='us'&&inField;
 const holdingRate=VEHICLE_PASSIVE_RULES.bradleyHoldingRateMultiplier,bradleyRate=suppresses&&parked?holdingRate:1;
 const rateMultiplier=faction==='eu'?VEHICLE_PASSIVE_RULES.cv90CannonRateMultiplier:bradleyRate;
 // Track the parked portion of a tick that crosses arrival or departure.
 const spentAtStop=suppresses?clamp(dt-movingDt,0,dt):0;
 const extra=bonuses(vehicle).rate;
 const cooldownDt=(dt*(1+extra)+spentAtStop*(holdingRate-1))/(bradleyRate+extra);
 updateVehicleWeapon(game,vehicle,cannon,manual?.aim??preferredCannon,dt,'cannon',rateMultiplier,cooldownDt,{manual:!!manual,trigger:manual?.fire??true});
 const mg=vehicle.machineGun;
 if(mg){
  mg.x=vehicle.x-15;mg.z=vehicle.z;
  const targets=disabled?[]:vehicleTargets(game,combatants,vehicle,mg);
  targets.sort((a,b)=>targetPriority(a,b)||distance(mg,a)-distance(mg,b)||a.id-b.id);
  updateVehicleWeapon(game,vehicle,mg,targets[0],dt,'mg',rateMultiplier,cooldownDt);
 }
 return launches;
}

const tankEntryX=(game,team)=>team===0?250:game.width-250;

function deployTank(game,call){
 const base=game.state.breakthrough?breachBase(game,call.team):game.coalition?game.coalitionBase(call.ownerFaction):null;
 const x=base?.x??tankEntryX(game,call.team),z=base?.z??call.z;
 const tank=game.spawnUnit(call.team,{supportRole:'tank',x,z,kind:'tank',targetX:call.x,targetZ:call.z,
  supportFaction:call.supportFaction,ownerFaction:call.ownerFaction,faction:call.ownerFaction});
 tank.name=factionSupportDefinition(game,call.team,'tank',SUPPORTS.tank,call.ownerFaction).label;
 if(call.kind==='steelFlood')tank.steelFlood=true;
 tank.cooldown=.4;
 return tank;
}

/** Deployment follows the wipe check, so a queued call cannot rescue a wiped army. */
export function deployPendingSupport(game){
 if(!supportEnabled(game)||game.state.winner!==null)return;
 const s=game.state.support;
 for(let i=s.pending.length-1;i>=0;i--){
  const call=s.pending[i];
  if(call.kind!=='tank'){s.pending.splice(i,1);continue;}
  if(game.time<call.readyAt)continue;
  if(deployedTankCount(game,call.team,call.ownerFaction)>=tankSupportLimit(game,call.team,call.ownerFaction))continue;
  if(!game.state.breakthrough&&!game.coalition&&game.config.mode!=='ArmorConflict'&&game.units.filter(u=>u.team===call.team&&!u.steelFlood&&u.supportRole!=='runner'&&active(u)).length>=BATTLE_RULES.BATTLE_CAP)continue;
  const u=deployTank(game,call);
  // Paired arrivals share the purchase ID so their radio report plays once.
  const identity=call.supportCallId===undefined?{supportId:call.id}:{supportId:call.supportCallId,deploymentId:call.id};
  s.pending.splice(i,1);game.emit('supportArrived',{team:call.team,kind:call.kind,supportFaction:u.supportFaction,
   ...(game.coalition?{ownerFaction:call.ownerFaction}:{}),...identity,unitId:u.id,x:u.x,z:u.z});
 }
}

/** Timed damage and real-projectile vehicle strafing run on fixed game ticks. */
export function updateTacticalSupport(game,dt,input){
 if(game.state.winner!==null){if(game.supportMissiles)game.supportMissiles.length=0;return;}
 if(!supportEnabled(game)||game.state.paused||!Number.isFinite(dt)||dt<=0)return;
 advanceRecon(game);
 if(game.state.breakthrough){
  advanceBreachSupport(game,dt);
  const b=game.state.breakthrough,period=BREACH_RULES.INCOME_INTERVAL;
  const tick=Math.floor((game.time+1e-8)/period);
  if(tick>(b.paidTick||0)){
   const count=tick-Math.max(b.paidTick||0,Math.floor((game.time-dt+1e-8)/period));
   b.paidTick=tick;
   if(count>0)for(const [team,amount] of BREACH_RULES.INCOME.entries())income(game,team,count*amount,'command');
  }
 }
 const launches=[];
 for(let i=game.supports.length-1;i>=0;i--){
  const s=game.supports[i];s.age+=dt;
  if(s.kind==='armor'&&(s.destroyed||s.state==='death'||s.hp<=0)){
   s.movementDirection=0;s.wreckLife=Math.max(0,(s.wreckLife??BRADLEY_RULES.WRECK_SECONDS)-dt);s.life=s.wreckLife;
   if(s.wreckLife<=0)game.supports.splice(i,1);continue;
  }
  if(s.kind!=='armor')s.life-=dt;
  if(s.kind==='banner-mist'){
   advanceBannerMist(game,s);
  }else if(s.bannerTruck){
   advanceBannerAssault(game,s,dt,input);
  }else if(s.kind==='missile'){
   updateMissileSupport(game,s,dt);
  }else if(s.kind==='armor'){
   if(!s.trainingParked||s.id===game.playerId)launches.push(...updateBradley(game,s,dt,input));
  }else if(s.kind==='a10'){
   updateAirstrike(game,s,dt);
  }else if(s.kind==='pacific-smoke'){
   updatePacificSmoke(game,s);
  }else if(s.kind==='incendiary'){
   if(s.attackPattern==='wz10-cover')updateWz10Support(game,s,dt);
   else updateIncendiarySupport(game,s,dt);
  }
  if(s.planes)observeSortie(game,s,RAFALE_RULES.SEARCH_RADIUS);
  if(s.life<=0)game.supports.splice(i,1);
 }
 updateBradleyMissiles(game,dt,launches);
 updateIncendiaryFire(game,dt);
}
