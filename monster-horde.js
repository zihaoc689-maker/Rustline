import {mistCanSee,mistSight} from './banner-rules.js';
import {clamp,distance} from './catalog.js';
import {segmentClear} from './terrain-navigation.js';
import {monsterApproachFront} from './tactics.js';
import {createSiege,siegeStage,scheduleSiege} from './horde-waves.js';
import {updateStoneThrow} from './horde-siege.js';

export const HORDE_RULES=Object.freeze({
 INITIAL:60,
 INITIAL_INTERVAL:7,
 MIN_INTERVAL:2,
 EARLY_INTERVAL_REDUCTION:4,
 INTERVAL_STEP:.45,
 FIRST_WAVE:31,
 WAVE_GROWTH:5,
 BASE_MAX_WAVE:99,
 FINAL_WAVE_BONUS:27,
 INITIAL_CAP:108,
 BASE_MAX_CAP:198,
 SECOND_FRONT_AT:180,
 THIRD_FRONT_AT:360,
 ELITE_WAVE_START:720,
 FINAL_WAVE_START:810,
 ADVANCE_SPEED:1.12,
 HEALTH_GAIN_PER_MINUTE:.06,
});

export const SIGNAL_TOWER_RULES=Object.freeze({
 DEFENSE_SECONDS:15*60,
 HEALTH:100000,
 RADIUS:76,
 DAMAGE_MULTIPLIER:.25,
 INTERCEPT_RANGE:360,
 DEFENSE_RADIUS:1750,
});

export const HORDE_BOSS_RULES=Object.freeze({
 VARIANT:'overlord',LABEL:'裂城巨兽',ENTRY_SECONDS:SIGNAL_TOWER_RULES.DEFENSE_SECONDS,HEALTH:264600,ENRAGE_FRACTION:.5,
 BODY_SCALE:1.6,ENRAGE_SPEED:1.2,NUCLEAR_DAMAGE_FRACTION:.25,
 ATTACKS:Object.freeze([
  Object.freeze({kind:'slam',label:'震地重击',phases:Object.freeze([
   Object.freeze({reach:250,radius:310,windup:1.25,recovery:2.72,damage:405,coverDamage:2295,towerDamage:16200}),
   Object.freeze({reach:280,radius:375,windup:1,recovery:2.04,damage:567,coverDamage:3240,towerDamage:24300}),
  ])}),
  Object.freeze({kind:'fissure',label:'地裂冲击',phases:Object.freeze([
   Object.freeze({reach:660,radius:75,windup:1.45,recovery:2.72,damage:364.5,coverDamage:1890,towerDamage:8370}),
   Object.freeze({reach:775,radius:105,windup:1.12,recovery:2.16,damage:492.75,coverDamage:2565,towerDamage:12150}),
  ])}),
  Object.freeze({kind:'barrage',label:'飞岩连袭',phases:Object.freeze([
   Object.freeze({reach:990,radius:155,windup:1.8,recovery:3.2,damage:324,coverDamage:1485,towerDamage:5400}),
   Object.freeze({reach:1150,radius:190,windup:1.4,recovery:2.56,damage:438.75,coverDamage:2092.5,towerDamage:7560}),
  ])}),
 ]),
});

export const MONSTER_VARIANTS=Object.freeze({
 walker:Object.freeze({label:'游荡者',hp:828,speed:88,radius:25,meleeRange:108,attackInterval:1.08,damageMin:55,damageMax:94,widthScale:1,heightScale:1,gaitRate:1.1}),
 runner:Object.freeze({label:'疾袭者',hp:460,speed:144,radius:20,meleeRange:94,attackInterval:.69,damageMin:30,damageMax:59,widthScale:.78,heightScale:.84,gaitRate:1.55}),
 brute:Object.freeze({label:'重甲怪',hp:1725,speed:72,radius:33,meleeRange:123,attackInterval:1.45,damageMin:86,damageMax:138,widthScale:1.29,heightScale:1.12,gaitRate:.87}),
 titan:Object.freeze({label:'泰坦',hp:2760,speed:58,radius:39,meleeRange:148,attackInterval:2.05,damageMin:138,damageMax:201,widthScale:1.49,heightScale:1.53,gaitRate:.71,damagesArmor:true}),
 overlord:Object.freeze({label:HORDE_BOSS_RULES.LABEL,hp:HORDE_BOSS_RULES.HEALTH,speed:112,
  radius:65*HORDE_BOSS_RULES.BODY_SCALE,meleeRange:250,widthScale:2.04*HORDE_BOSS_RULES.BODY_SCALE,
  heightScale:2.15*HORDE_BOSS_RULES.BODY_SCALE,gaitRate:.7,damagesArmor:true,boss:true}),
});

const earlyFormation=['walker','runner','walker','brute','walker','runner','walker','runner','walker','walker'];
const heavyFormation=['brute','walker','runner','walker','titan','runner','walker','brute','runner','walker'];
const lateFormation=['titan','runner','brute','walker','runner','brute','walker','titan','runner','walker'];
const eliteFormation=['titan','runner','brute','walker','titan','brute','walker','titan','runner','brute'];
const finalFormation=['titan','brute','runner','brute','titan','brute','walker','titan','runner','brute'];

const assaultWindows=[
 {id:'north-heavy',front:'north',label:'重甲群冲击',startsAt:735,endsAt:760,
  formation:['brute','brute','titan','brute','brute','walker','titan','brute','runner','brute']},
 {id:'south-runners',front:'south',label:'疾袭群突进',startsAt:795,endsAt:820,
  formation:['runner','runner','brute','runner','runner','walker','runner','titan','runner','runner']},
 {id:'east-titans',front:'east',label:'泰坦群推进',startsAt:855,endsAt:880,
  formation:['titan','brute','titan','titan','runner','titan','brute','titan','titan','brute']},
];
const ASSAULT_WARNING_SECONDS=18,BOSS_APPROACH_WARNING_SECONDS=20;
export const HORDE_FRONT_LABELS=Object.freeze({east:'东侧',north:'上路',south:'下路'});

export function hordeAssaultAt(time,defenseEndsAt=SIGNAL_TOWER_RULES.DEFENSE_SECONDS){
 if(time>=defenseEndsAt)return null;
 if(time>=defenseEndsAt-BOSS_APPROACH_WARNING_SECONDS)return {id:'boss-approach',front:'east',label:HORDE_BOSS_RULES.LABEL,startsAt:defenseEndsAt,phase:'warning'};
 const assault=assaultWindows.find(window=>time>=window.startsAt-ASSAULT_WARNING_SECONDS&&time<window.endsAt);
 return assault?{...assault,phase:time<assault.startsAt?'warning':'active'}:null;
}

function formationFor(time,wave){
 if(time>=HORDE_RULES.FINAL_WAVE_START)return finalFormation;
 if(time>=HORDE_RULES.ELITE_WAVE_START)return eliteFormation;
 return wave<3?earlyFormation:wave<8?heavyFormation:lateFormation;
}

export function monsterProfile(unit){
 const variant=unit?.monsterVariant;
 return Object.hasOwn(MONSTER_VARIANTS,variant)?MONSTER_VARIANTS[variant]:undefined;
}

export const isHordeBoss=unit=>monsterProfile(unit)?.boss===true;

export function monsterHealthMultiplier(elapsed){
 // Match the simulation's clock tolerance so a rounded-down fixed step still reaches the minute.
 const minutes=Math.floor((Math.max(0,elapsed)+1e-7)/60);
 return 1+minutes*HORDE_RULES.HEALTH_GAIN_PER_MINUTE;
}

function updateMonsterHealthGrowth(game){
 const horde=game.state.horde,multiplier=monsterHealthMultiplier(game.time);
 if(horde.healthMultiplier===multiplier)return;
 for(const unit of game.units){
  if(unit.monsterHealthMultiplier===undefined||unit.hp<=0||unit.state==='death')continue;
  const growth=multiplier/unit.monsterHealthMultiplier;
  unit.maxHp*=growth;
  unit.hp*=growth;
  // Growth scales HP without erasing damage already counted toward an interrupt.
  if(unit.siegeCast)unit.siegeCast.threshold*=growth;
  unit.monsterHealthMultiplier=multiplier;
 }
 horde.healthMultiplier=multiplier;
}

export function hordePressure(elapsed,completedWaves){
 const rules=HORDE_RULES,time=Math.max(0,elapsed);
 const surge=Math.min(1,time/SIGNAL_TOWER_RULES.DEFENSE_SECONDS)**1.5;
 const waveBonus=Math.round(rules.FINAL_WAVE_BONUS*surge);
 const earlyReduction=Math.min(rules.EARLY_INTERVAL_REDUCTION,completedWaves*rules.INTERVAL_STEP);
 const finalReduction=rules.INITIAL_INTERVAL-rules.EARLY_INTERVAL_REDUCTION-rules.MIN_INTERVAL;
 return {
  activeCap:siegeStage(time).activeCap,
  nextWaveSize:Math.min(rules.BASE_MAX_WAVE,rules.FIRST_WAVE+completedWaves*rules.WAVE_GROWTH)+waveBonus,
  interval:rules.INITIAL_INTERVAL-earlyReduction-finalReduction*surge,
 };
}

const hordeFronts=['east','north','south'];
function entriesFor(game,wave,opening){
 if(opening)return game.map.hordeEntries;
 const frontCount=game.time>=HORDE_RULES.THIRD_FRONT_AT?3:game.time>=HORDE_RULES.SECOND_FRONT_AT?2:1;
 const primary=(wave-1)%hordeFronts.length;
 const fronts=Array.from({length:frontCount},(_,offset)=>hordeFronts[(primary+offset)%hordeFronts.length]);
 return game.map.hordeEntries.filter(entry=>fronts.includes(entry.side));
}

function spawnHorde(game,count,wave,opening=false,assault,rehearsal){
 if(!count)return [];
 const entries=entriesFor(game,wave,opening),priority=assault?entries.filter(entry=>entry.side===assault.front):[];
 const lanes=[...entries,...priority,...priority],usedFronts=new Set();
 const orderedEntries=Array.from({length:count},(_,i)=>lanes[(i+wave)%lanes.length]);
 const sizes=new Map(),positions=new Map();
 for(const entry of orderedEntries)sizes.set(entry,(sizes.get(entry)??0)+1);
 const formation=formationFor(game.time,wave);
 const gate=rehearsal&&entries.filter(e=>e.side===rehearsal.front)
   .sort((a,b)=>distance(a,game.state.signalTower)-distance(b,game.state.signalTower))[0];
 let assaultIndex=0;
 for(const [i,entry] of orderedEntries.entries()){
  const position=positions.get(entry)??0,inLane=sizes.get(entry);
  positions.set(entry,position+1);
  const columns=entry.side==='east'?5:8;
  const row=Math.floor(position/columns);
  const rowSize=Math.min(columns,inLane-row*columns),column=position%columns;
  const pattern=assault?.front===entry.side?assault.formation:formation;
  const patternIndex=pattern===formation?i:assaultIndex++;
  // The forward rank is part of the original sixty. Starting one file
  // ahead lets the player see the first shoulder flash before tanks arrive.
  const lead=entry===gate&&column>=columns/2&&column<columns/2+rehearsal.count&&row===0;
  const monsterVariant=lead?'brute':pattern[(patternIndex+wave*3)%pattern.length],radius=MONSTER_VARIANTS[monsterVariant].radius;
  const across=(column-(rowSize-1)/2)*62,inward=lead?205:row*76;
  const x=Math.max(radius,Math.min(game.width-radius,entry.x+(entry.side==='east'?-inward:across)+game.rand(-5,5)));
  const z=Math.max(radius,Math.min(game.depth-radius,entry.z+(entry.side==='east'?across:entry.side==='north'?inward:-inward)+game.rand(-6,6)));
  usedFronts.add(entry.side);
  const unit=game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant,x,z});
  unit.hordeFront=entry.side;
  if(lead){
   unit.siegeWave=0;unit.siegeRole=rehearsal.role;unit.siegeGate=rehearsal.gate;
   rehearsal.leaderId??=unit.id;rehearsal.deployedAt=0;rehearsal.entry=entry;
   rehearsal.deployed=(rehearsal.deployed??0)+1;
  }
 }
 return hordeFronts.filter(front=>usedFronts.has(front));
}

export function initializeMonsterHorde(game){
 const count=HORDE_RULES.INITIAL,pressure=hordePressure(0,0);
 const {DEFENSE_SECONDS,HEALTH,RADIUS}=SIGNAL_TOWER_RULES;
 game.state.signalTower={id:'signal-tower',team:game.state.humanTeam??0,x:game.width/2,z:game.depth/2,h:0,
  hp:HEALTH,maxHp:HEALTH,radius:RADIUS,endsAt:DEFENSE_SECONDS,breachedAt:null,spawnClosed:false,damageByMinute:[]};
 const siege=createSiege(),lastFronts=spawnHorde(game,count,0,true,null,siege.waves[0].groups[0]);
 siege.waves[0].planned=true;
 game.state.horde={...pressure,lastWaveSize:count,totalSpawned:count,lastFronts,healthMultiplier:1,bossId:null,siege};
 game.state.nextMonster=pressure.interval;
}

export function monsterCount(game){
 let count=0;
 for(const unit of game.units)if(unit.kind==='monster'&&unit.hp>0&&unit.state!=='death'&&unit.state!=='ride')count++;
 return count;
}

export function closeMonsterSpawn(game){
 const {state}=game,tower=state.signalTower;
 if(!tower||tower.hp<=0||state.paused||state.winner!==null||game.time+1e-7<tower.endsAt)return false;
 if(!tower.spawnClosed){
  state.horde.activeCap=siegeStage(game.time).activeCap;
  if(state.horde.siege){state.horde.siege.alert=null;state.horde.siege.reserved=0;}
  spawnHordeBoss(game);
  tower.spawnClosed=true;
  state.nextMonster=null;
  game.emit('hordeFinalSweep',{x:tower.x,z:tower.z,remaining:monsterCount(game)});
 }
 return true;
}

export function damageSignalTower(game,amount,attacker,kind){
 const tower=game.state.signalTower;
 if(!tower||tower.hp<=0||game.state.winner!==null||(kind!=='melee'&&kind!=='siege')||attacker?.kind!=='monster'||attacker.team===tower.team||
  !Number.isFinite(amount)||amount<=0)return 0;
 const old=tower.hp;
 if(old<tower.maxHp*.30&&game.state.growth?.levels.includes('lastStand'))amount*=.8;
 // Siege damage is the advertised post-armor value. Last Stand still applies.
 tower.hp=Math.max(0,old-amount*(kind==='siege'?1:SIGNAL_TOWER_RULES.DAMAGE_MULTIPLIER));
 tower.lastHitAt=game.time;
 const damage=old-tower.hp,point={x:tower.x,z:tower.z,h:30};
 const recordedFront=Object.hasOwn(HORDE_FRONT_LABELS,attacker.hordeFront)?attacker.hordeFront:'east';
 const front=Number.isFinite(attacker.x)&&Number.isFinite(attacker.z)?monsterApproachFront(attacker,tower)??recordedFront:recordedFront;
 const minute=Math.floor((Math.max(0,game.time)+1e-7)/60),history=tower.damageByMinute??(tower.damageByMinute=[]);
 const row=history[minute]??(history[minute]={east:0,north:0,south:0});
 row[front]+=damage;
 game.effect('spark',point,{life:.19,amount:damage});
 game.emit('signalTowerHit',{...point,hp:tower.hp,maxHp:tower.maxHp,damage,front,minute,attackerId:attacker.id,kind});
 if(tower.hp===0){
  tower.breachedAt=game.time;
  game.effect('explosion',point,{life:.8,radius:180});
  game.emit('signalTowerDestroyed',point);
  game.emit('explosion',{...point,radius:180});
 }
 return damage;
}

function spawnHordeBoss(game){
 const {horde,signalTower:tower,monsterTeam}=game.state;
 if(horde.bossId!==null)return;
 const entry=game.map.hordeEntries.filter(point=>point.side==='east').reduce((nearest,point)=>
  Math.abs(point.z-tower.z)<Math.abs(nearest.z-tower.z)?point:nearest);
 const boss=game.spawnUnit(monsterTeam,{kind:'monster',monsterVariant:HORDE_BOSS_RULES.VARIANT,x:entry.x,z:entry.z});
 boss.hordeFront=entry.side;
 horde.bossId=boss.id;
 horde.totalSpawned++;
 game.emit('hordeBossEntered',{unitId:boss.id,x:boss.x,z:boss.z});
}

function distanceToFissure(strike,point){
 const dx=strike.x-strike.originX,dz=strike.z-strike.originZ,lengthSquared=dx*dx+dz*dz;
 const t=lengthSquared?clamp(((point.x-strike.originX)*dx+(point.z-strike.originZ)*dz)/lengthSquared,0,1):0;
 return Math.hypot(point.x-strike.originX-dx*t,point.z-strike.originZ-dz*t);
}

function strikeTouchesCover(game,strike,cover){
 if(strike.kind!=='fissure')return (strike.zones??[strike]).some(point=>game.coverDistance(point,cover)<=strike.radius);
 const start={x:strike.originX,z:strike.originZ};
 if(!segmentClear(start,strike,[cover],0)||game.coverDistance(start,cover)<=strike.radius||
    game.coverDistance(strike,cover)<=strike.radius)return true;
 for(const x of [cover.x-cover.w/2,cover.x+cover.w/2])for(const z of [cover.z-cover.d/2,cover.z+cover.d/2]){
  if(distanceToFissure(strike,{x,z})<=strike.radius)return true;
 }
 return false;
}

function bossStrikeReaches(game,boss,strike,target){
 const reach=strike.radius+(target.radius??0);
 if(strike.kind==='fissure')return distanceToFissure(strike,target)<=reach&&!game.lineBlocked(boss,target);
 if(strike.kind==='barrage'){
  return strike.zones.some(zone=>distance(zone,target)<=reach&&!game.lineBlocked({...zone,team:boss.team},target));
 }
 const origin={x:strike.x,z:strike.z,team:boss.team};
 return distance(strike,target)<=reach&&!game.lineBlocked(boss,target)&&!game.lineBlocked(origin,target);
}

export function hordeBossThreatensTower(game,boss,tower){
 return !!boss.bossStrike&&bossStrikeReaches(game,boss,boss.bossStrike,tower);
}

function impactBossStrike(game,boss,strike,tower){
 const {radius,damage,coverDamage,towerDamage}=strike;
 const origin={x:strike.x,z:strike.z,h:0,team:boss.team};
 for(const unit of game.combatants()){
  if(unit.team===boss.team||unit.hp<=0||unit.state==='ride'||unit.h>55||!bossStrikeReaches(game,boss,strike,unit))continue;
  game.hit(unit,damage,{attacker:boss,kind:'blast',knockback:.65});
 }
 if(bossStrikeReaches(game,boss,strike,tower))game.hit(tower,towerDamage,{attacker:boss,kind:'melee'});
 for(const cover of [...game.covers]){
  if(cover.towerBarricade&&cover.team!==boss.team&&strikeTouchesCover(game,strike,cover))game.damageCover(cover,coverDamage,boss,'melee');
 }
 game.effect('bossShockwave',origin,{...strike,life:.7});
 game.effect('cameraShake',origin,{life:.43,duration:.43,strength:12,maxPixels:12});
 game.emit('explosion',{...origin,radius,kind:'hordeBoss'});
}

function barrageZones(game,x,z,dx,dz,radius){
 const spacing=radius*1.16,zones=[{x,z}];
 // Near map edges, move a wing inward instead of placing it over the center.
 const offsets=[[-dz,dx],[dz,-dx],[-2*dz,2*dx],[2*dz,-2*dx],[1,0],[-1,0],[0,1],[0,-1]];
 for(const [ox,oz] of offsets){
  const point={x:x+ox*spacing,z:z+oz*spacing};
  if(point.x<0||point.x>game.width||point.z<0||point.z>game.depth||
     zones.some(zone=>distance(point,zone)<radius*.65))continue;
  zones.push(point);
  if(zones.length===3)break;
 }
 return zones;
}

function beginBossAttack(game,boss,tower,barricade,separation){
 const {ATTACKS}=HORDE_BOSS_RULES,cursor=boss.bossAttackCursor??0;
 const towerBlocked=separation<=ATTACKS[1].phases[boss.bossPhase-1].reach&&game.lineBlocked(boss,tower);
 for(let offset=0;offset<ATTACKS.length;offset++){
  const index=(cursor+offset)%ATTACKS.length,{kind,label,phases}=ATTACKS[index];
  const phase=phases[boss.bossPhase-1],{reach,radius,windup}=phase;
  const towerInReach=mistCanSee(game,boss,tower,separation)&&separation<=reach+(kind==='slam'?tower.radius:0)&&(kind==='barrage'||!towerBlocked);
  const target=towerInReach?tower:kind==='slam'&&barricade?barricade:game.nearestEnemy(boss,reach);
  if(!target||kind!=='barrage'&&target!==barricade&&game.lineBlocked(boss,target))continue;
  const d=distance(boss,target),dx=d?(target.x-boss.x)/d:boss.facing,dz=d?(target.z-boss.z)/d:0;
  const length=kind==='fissure'?reach:Math.min(d,reach);
  const x=clamp(boss.x+dx*length,0,game.width),z=clamp(boss.z+dz*length,0,game.depth);
  const strike={...phase,kind,label,x,z,startedAt:game.time,impactAt:game.time+windup};
  if(kind==='fissure')Object.assign(strike,{originX:boss.x,originZ:boss.z});
  if(kind==='barrage')strike.zones=barrageZones(game,x,z,dx,dz,radius);
  boss.aimX=target.x;boss.aimZ=target.z;
  if(Math.abs(dx)>.01)boss.facing=Math.sign(dx);
  boss.bossStrike=strike;boss.bossAttackCursor=(index+1)%ATTACKS.length;
  boss.bossAttackWindup=0;boss.fireTime=windup;
  game.setAnim(boss,'melee');
  return true;
 }
 return false;
}

export function updateHordeBoss(game,boss,dt){
 const tower=game.state.signalTower;
 if(!tower||tower.hp<=0||boss.hp<=0||game.state.winner!==null)return;
 if(!boss.bossEnraged&&boss.hp<=boss.maxHp*HORDE_BOSS_RULES.ENRAGE_FRACTION){
  boss.bossPhase=2;boss.bossEnraged=true;
  game.emit('hordeBossEnraged',{unitId:boss.id,x:boss.x,z:boss.z});
 }
 if(updateStoneThrow(game,boss,tower))return;
 const strike=boss.bossStrike;
 if(strike){
  boss.bossAttackWindup=Math.min(1,(game.time-strike.startedAt)/strike.windup);
  if(game.time+1e-7<strike.impactAt)return;
  delete boss.bossStrike;
  boss.bossAttackWindup=0;
  boss.cooldown=strike.recovery;
  boss.fireTime=.32;
  game.setAnim(boss,'melee');
  impactBossStrike(game,boss,strike,tower);
  return;
 }
 if(!mistSight(game,boss)){
  boss.targetId=null;
  game.navigate(boss,tower,dt,true);return;
 }
 const range=HORDE_BOSS_RULES.ATTACKS[0].phases[boss.bossPhase-1].reach,separation=distance(boss,tower);
 const fortified=game.covers.filter(cover=>cover.towerBarricade&&game.blocksCoverFor(cover,boss.team));
 const barricade=fortified.reduce((nearest,cover)=>{
  const gap=game.coverDistance(boss,cover);
  return gap<=range&&mistCanSee(game,boss,cover,gap)&&(!nearest||gap<game.coverDistance(boss,nearest))?cover:nearest;
 },null);
 const towerInReach=mistCanSee(game,boss,tower,separation)&&separation<=range+tower.radius&&!game.lineBlocked(boss,tower);
 if(boss.cooldown<=0&&beginBossAttack(game,boss,tower,barricade,separation))return;
 if(barricade||towerInReach)return;
 // The boss is too wide to path through the standing ring. Approach the outside first,
 // then break a gap before requesting a route to the tower itself.
 const approach=fortified.length&&separation>540?520/separation:0;
 game.navigate(boss,{x:tower.x+(boss.x-tower.x)*approach,z:tower.z+(boss.z-tower.z)*approach},dt,true);
}

export function updateMonsterHorde(game){
 const {state}=game;
 if(!state.horde||state.paused||state.winner!==null||state.signalTower.hp<=0)return;
 updateMonsterHealthGrowth(game);
 if(closeMonsterSpawn(game))return;
 const assault=hordeAssaultAt(game.time,state.signalTower.endsAt);
 if(assault?.phase==='warning'&&state.horde.lastAssaultWarning!==assault.id){
  state.horde.lastAssaultWarning=assault.id;
  const {id,front,label,startsAt}=assault;
  game.emit('hordeAssaultWarning',{id,front,label,startsAt});
 }
 const ordinaryCap=HORDE_RULES.BASE_MAX_CAP-1;
 state.horde.activeCap=siegeStage(game.time).activeCap;
 scheduleSiege(game,MONSTER_VARIANTS,ordinaryCap);
 if(game.time<state.nextMonster)return;
 const pressure=hordePressure(game.time,state.waves),live=monsterCount(game);
 // Empty waves expire. A large area strike must not release accumulated spawns.
 const available=Math.min(ordinaryCap,pressure.activeCap)-live-(state.horde.siege?.reserved??0);
 const count=Math.max(0,Math.min(pressure.nextWaveSize,available,Math.max(41,Math.ceil(pressure.activeCap*.30))));
 const wave=++state.waves;
 const attack=assault?.phase==='active'?assault:undefined;
 const fronts=spawnHorde(game,count,wave,false,attack);
 const next=hordePressure(game.time,wave);
 Object.assign(state.horde,next,{lastWaveSize:count,totalSpawned:state.horde.totalSpawned+count,lastFronts:fronts});
 state.nextMonster=game.time+next.interval;
 if(count)game.emit('hordeWave',{wave,count,active:live+count,fronts,...(attack?{assaultId:attack.id}:{})});
}

