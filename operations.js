import {distance,clamp} from './catalog.js';
import {ARMOR_CONFLICT_RULES} from './game-modes.js';
import {initializeFrontline,updateFrontline,FRONTLINE_RULES} from './frontline-control.js';
import {updateCanalRelay} from './canal-relay.js';

// Separated from combat randomness. Menus, visual settings and draft choices never
// consume the sequence used for shots, reinforcement rolls or AI decisions.
export function sample(seed,index){
 let n=Math.imul((seed|0)^(index|0),0x45d9f3b);
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
export const WEATHER=Object.freeze({
 clear:{name:'晴天',note:'能见度良好'},
 clouds:{name:'阴天',note:'冷色天光，柔和阴影'},
 rain:{name:'大雨',note:'地面燃烧时间缩短 20%',fire:.8},
 sand:{name:'沙尘',note:'远处能见度降低',sight:1250},
 fog:{name:'大雾',note:'远处能见度显著降低',sight:950},
 dusk:{name:'黄昏',note:'金色斜阳，地面长影'},
 night:{name:'夜晚',note:'夜间能见度降低，灯光增强',sight:1100},
});
export function matchWeather(config){
 if(config.training)return 'clear';
 const list=Object.keys(WEATHER);
 return config.weather==='random'?list[Math.floor(sample(config.seed,290)*list.length)]:
  Object.hasOwn(WEATHER,config.weather)?config.weather:'clear';
}
export const ARMOR_PHASES=Object.freeze([
 {at:0,name:'前线接触',hint:'步兵占领前线设施'},
 {at:180,name:'全面交战',hint:'支援积分收益 +10%'},
 {at:480,name:'战斗升级',hint:'增援间隔缩短 15%'},
 {at:780,name:'决战阶段',hint:'双方各追加 8 名增援'},
]);
const facilities={
 10:{name:'工业维修厂',type:'workshop',radius:210,lane:2,hint:'控制后为附近友方装甲维修'},
 12:{name:'采矿运输站',type:'depot',radius:195,lane:4,hint:'控制期间每 10 秒获得 20 积分'},
};
export const UPGRADES=Object.freeze({
 fitness:{name:'强化体质',tier:0,icon:'health',text:'全体步兵生命上限 +20%，现有部队同步提升。'},
 firstAid:{name:'战地医疗',tier:1,icon:'medic',text:'步兵连续 5 秒未损失生命后，每秒回复 2% 生命。'},
 plating:{name:'装甲强化',tier:1,icon:'armor',text:'坦克与战车生命上限 +15%，包括后续支援。'},
 service:{name:'快速整备',tier:0,icon:'tool',text:'坦克与战车自动维修速度提高 30%。'},
 recruits:{name:'紧急动员',tier:0,icon:'people',text:'每车增援人数 +25%，不超过各阵营人数上限。'},
 logistics:{name:'后勤保障',tier:1,icon:'coins',text:'联军各阵营的支援积分收益提高 15%。'},
 fortify:{name:'坚固防线',tier:1,icon:'tower',text:'信号塔耐久上限 +20%，同时补入新增耐久。'},
 restore:{name:'应急抢修',tier:0,icon:'repair',text:'立即恢复信号塔 25% 的最大耐久。'},
 together:{name:'协同作战',tier:2,icon:'link',text:'附近 240 内有其他阵营友军时，受到伤害降低 8%。'},
 lastStand:{name:'最后防线',tier:2,icon:'shield',text:'信号塔耐久低于 30% 时，受到伤害降低 20%。'},
});
export const RARITIES=['普通','稀有','史诗'];
export function initializeOperations(game){
 const s=game.state;
 game.weather=matchWeather(game.config);
 game.sightLimit=WEATHER[game.weather].sight??Infinity;
 s.incomeCarry=game.state.support.points.map(()=>0);
 if(game.coalition)s.growth={levels:[],offer:null,nextAt:180};
 if(game.config.mode!=='ArmorConflict')return;
 s.armorStage=0;
 initializeFrontline(game);
 const def=facilities[game.map.id];
 if(def)s.facility={...def,x:game.width/2,z:def.type==='depot'?2775:game.depth/2,owner:null,progress:0,contested:false,presence:[0,0],incomeTime:0};
}
export const hasUpgrade=(game,key)=>game.state.growth?.levels.includes(key)??false;
export function applyVitality(game,unit){
 if(unit.team!==0||unit.growthApplied||unit.kind==='monster'||unit.hp<=0)return;
 const isHuman=unit.kind==='human';
 if(!hasUpgrade(game,isHuman?'fitness':'plating'))return;
 const old=unit.maxHp;
 unit.maxHp=Math.round(old*(isHuman?1.2:1.15));
 if(unit.state!=='wounded')unit.hp=Math.min(unit.maxHp,unit.hp+unit.maxHp-old);
 unit.growthApplied=true;
}
export function offerGrowth(game){
 const growth=game.state.growth;
 if(!growth||growth.offer||!Number.isFinite(growth.nextAt)||game.time+1e-7<growth.nextAt||game.winner!==null)return null;
 const pool=Object.keys(UPGRADES).filter(key=>!growth.levels.includes(key)&&(key!=='restore'||game.state.signalTower.hp<game.state.signalTower.maxHp));
 const picks=[];
 for(let n=0;n<3;n++){
  const weights=pool.map(key=>[6,4,2][UPGRADES[key].tier]);
  let draw=sample(game.config.seed,3300+growth.levels.length*10+n)*weights.reduce((a,b)=>a+b,0);
  let i=0;while(i<weights.length-1&&draw>=weights[i])draw-=weights[i++];
  picks.push(pool.splice(i,1)[0]);
 }
 growth.offer=picks;
 game.emit('growthReady',{level:growth.levels.length+1});
 return picks;
}
export function chooseGrowth(game,key){
 const s=game.state,growth=s.growth,tower=s.signalTower;
 if(!growth?.offer?.includes(key)||s.winner!==null||!tower||tower.hp<=0)return false;
 growth.levels.push(key);growth.offer=null;
 growth.nextAt=growth.levels.length===5?Infinity:180*(growth.levels.length+1);
 if(key==='fitness'||key==='plating')for(const u of game.combatants())applyVitality(game,u);
 if(key==='fortify'){
  const increase=Math.round(tower.maxHp*.2);
  tower.maxHp+=increase;tower.hp+=increase;
 }
 if(key==='restore')tower.hp=Math.min(tower.maxHp,tower.hp+tower.maxHp*.25);
 game.emit('growthChoice',{key,level:growth.levels.length});
 return true;
}
import {population} from './match-options.js';
export function income(game,slot,base,reason,info={}){
 const s=game.state,account=s.support;
 if(s.winner!==null||!(base>0)||!Number.isFinite(account.points[slot]))return 0;
 const line=s.frontline;
 const restricted=line?.active&&line.team===slot&&(reason==='kill'||reason==='down');
 const rate=reason==='frontline'?1:s.armorStage===1?1.1:hasUpgrade(game,'logistics')?1.15:1;
 if(restricted)base*=FRONTLINE_RULES.COMBAT_RATE;
 const carry=s.incomeCarry??=account.points.map(()=>0);
 const sum=base*rate+(carry[slot]||0),amount=Math.floor(sum+1e-8);
 carry[slot]=sum-amount;
 if(!amount)return 0;
 account.points[slot]+=amount;account.earned[slot]+=amount;
 game.emit('supportPoints',{team:game.coalition?0:slot,...(game.coalition?{ownerFaction:game.coalitionFactions[slot]}:{}),
  amount,total:account.points[slot],reason,...info});
 return amount;
}
export function facilityGoal(game,u){
 const f=game.state.facility;
 if(!f||u.kind!=='human'||u.order||u.mounted||u.garrisonRole||u.hp<u.maxHp*.45||u.laneIndex!==f.lane)return;
 // Keep troops already engaged in a different lane on their own frontage.
 if(Math.abs(u.z-f.z)>800&&Math.abs(u.x-f.x)<1600)return;
 if(f.owner===u.team&&!f.contested&&u.id%3!==1)return;
 return {x:f.x+(u.team?55:-55),z:f.z+(u.id%5-2)*28};
}
export function updateArmorBattle(game,dt){
 const s=game.state;
 if(s.armorStage==null||s.paused||s.winner!==null)return;
 const phase=ARMOR_PHASES.findLastIndex(stage=>game.time+1e-7>=stage.at);
 if(phase!==s.armorStage){
  s.armorStage=phase;game.emit('armorStage',{phase});
  if(phase===3)s.extraReserves=[8,8];
 }
 if(phase===3)for(const team of [0,1]){
  const seats=Math.min(s.extraReserves[team],population(game)-game.armorConflictInfantryCount(team));
  for(let n=0;n<seats;n++){
   const index=8-s.extraReserves[team]--;
   const at=game.supplyStations.filter(p=>p.team===team)[index%3];
   game.spawnUnit(team,{x:(at?.x??(team?game.width-200:200))+(team?-1:1)*65,z:(at?.z??game.depth/2)+Math.floor(index/3)*55-55,reinforcement:true});
  }
 }
 const bonus=updateFrontline(game,dt);
 if(bonus)income(game,1-s.frontline.team,bonus,'frontline');
 const f=s.facility;
 if(!f)return;
 const old=f.owner;
 updateCanalRelay(game,dt,f);
 if(old!==f.owner)f.incomeTime=0;
 if(f.owner===null||f.contested)return;
 if(f.type==='depot'){
  f.incomeTime+=dt;
  if(f.incomeTime>=10-1e-7){f.incomeTime-=10;income(game,f.owner,20,'depot');}
 }else for(const list of [game.units,game.supports])for(const u of list){
  if(u.team!==f.owner||u.kind!=='tank'&&!u.persistentArmor||u.hp<=0||u.hp>=u.maxHp||distance(u,f)>285)continue;
  u.hp=clamp(u.hp+120*dt,0,u.maxHp);u.workshopUntil=game.time+.12;
 }
}
