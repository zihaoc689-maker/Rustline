import {isAce} from './veterancy.js';
import {distance} from './catalog.js';
import {hasUpgrade,income,sample} from './operations.js';

export const ROLES=Object.freeze({
 rifle:{name:'普通步兵',color:'#cad4cd',share:60,detail:'保留原有装备与战斗能力'},
 medic:{name:'医疗兵',color:'#7ce2ad',share:15,detail:'救援速度 +50%，为 145 内友军步兵每秒恢复 10 点生命'},
 engineer:{name:'工程兵',color:'#ffb562',share:10,detail:'在 165 内每秒修复沙袋 100 点、友军装甲 36 点'},
 ammo:{name:'弹药兵',color:'#f7d978',share:10,detail:'180 内友军步兵换弹速度 +20%'},
 radio:{name:'通讯兵',color:'#85d3fd',share:5,detail:'每 5 秒为所属阵营提供 2 点支援积分'},
});
export function assignDuty(game,unit){
 if(game.usesLegacyFactions||unit.kind!=='human'||unit.supportRole)return;
 const roll=sample(game.config.seed,unit.id+90000);
 unit.duty=roll<.6?'rifle':roll<.75?'medic':roll<.85?'engineer':roll<.95?'ammo':'radio';
}
const present=u=>u.hp>0&&u.state!=='death'&&u.state!=='wounded'&&u.state!=='ride'&&u.h<=1;
const near=(a,b,d)=>Math.abs(a.x-b.x)<=d&&Math.abs(a.z-b.z)<=d&&distance(a,b)<=d;
export function hasAmmunitionSupport(game,u){
 return !game.usesLegacyFactions&&u.kind==='human'&&game.units.some(a=>a.duty==='ammo'&&a.team===u.team&&present(a)&&near(a,u,180));
}
export function coalitionProtection(game,target){
 if(!game.coalition||target.team!==0||!hasUpgrade(game,'together')||!target.ownerFaction)return false;
 const allied=u=>u.team===0&&u.ownerFaction&&target.ownerFaction!==u.ownerFaction&&present(u)&&near(u,target,240);
 return game.units.some(allied)||game.supports.some(u=>u.persistentArmor&&allied(u));
}
function restore(u,amount){
 u.hp=Math.min(u.maxHp,u.hp+amount);
}
const pulse=.25;
// Resolve each aura per recipient. More nearby specialists never multiply a bonus.
export function updateDuties(game,dt){
 if(game.training||game.usesLegacyFactions||game.winner!==null||game.state.paused)return;
 const s=game.state;
 s.dutyElapsed=(s.dutyElapsed??0)+dt;
 if(s.dutyElapsed<pulse-1e-8)return;
 const seconds=s.dutyElapsed;s.dutyElapsed=0;
 const humans=[],medics=[],engineers=[],radio=new Set(),guards=[],medical=hasUpgrade(game,'firstAid');
 for(const u of game.units){
  if(u.kind!=='human'||!present(u))continue;
  humans.push(u);
  if(u.duty==='medic')medics.push(u);
  if(u.duty==='engineer')engineers.push(u);
  if(u.duty==='radio')radio.add(game.coalition?game.coalitionFactions.indexOf(u.ownerFaction):u.team);
  if(u.action?.type==='rescue')guards.push(u);
 }
 const clocks=s.radioSeconds??=s.support.points.map(()=>0);
 for(const slot of radio){
  if(slot<0)continue;
  clocks[slot]+=seconds;
  if(clocks[slot]>=5-1e-8){clocks[slot]-=5;income(game,slot,2,'radio');}
 }
 for(const u of humans){
  if(u.hp>=u.maxHp)continue;
  if(medical&&u.team===0&&!(u.veteran?.role==='infantry'&&isAce(u))&&game.time-(u.lastInjury??0)>=5)restore(u,u.maxHp*.02*seconds);
  if(medics.some(a=>u!==a&&u.team===a.team&&near(u,a,145))){
   restore(u,10*seconds);u.treatedUntil=game.time+.3;
  }
 }
 if(engineers.length){
  for(const c of game.covers){
   if(c.type==='sandbag'&&c.hp>0&&c.hp<c.maxHp&&engineers.some(a=>a.team===c.team&&near(a,c,165))){
    restore(c,100*seconds);c.mendingUntil=game.time+.3;
   }
  }
  for(const list of [game.units,game.supports])for(const u of list){
   if(u.kind!=='tank'&&!u.persistentArmor||!present(u)||u.hp>=u.maxHp||!engineers.some(a=>a.team===u.team&&near(a,u,165)))continue;
   restore(u,36*seconds);u.mendingUntil=game.time+.3;
  }
 }
 for(const medic of guards){
  if(sample(game.config.seed,medic.id+medic.action.targetId*97)>.7)continue;
  const guard=humans.find(u=>u!==medic&&u.team===medic.team&&!u.player&&!u.garrisonRole&&!u.order&&!u.action&&!u.mounted&&near(u,medic,195));
  if(guard)guard.guardUntil=game.time+.4;
 }
}
export function medicGoal(game,u){
 if(u.order||u.garrisonRole||u.mounted||u.hp>=u.maxHp*.62||u.duty==='medic')return;
 if((u.checkMedicAt??0)<=game.time){
  u.checkMedicAt=game.time+.45;
  let min=450;u.medicGoal=null;
  for(const a of game.units){
   if(a.team!==u.team||a.duty!=='medic'||!present(a))continue;
   const d=distance(u,a);
   if(d<min){u.medicGoal=a;min=d;}
  }
 }
 return u.medicGoal&&present(u.medicGoal)?u.medicGoal:null;
}
export function safeCrawlPoint(game,u){
 if(game.usesLegacyFactions)return null;
 if(u.checkCrawlAt>game.time)return u.crawlAlly&&present(u.crawlAlly)?u.crawlAlly:null;
 u.checkCrawlAt=game.time+.5;
 let best=430;u.crawlAlly=null;
 const facing=u.team?-1:1;
 for(const a of game.units){
  if(a.kind!=='human'||!present(a)||a.team!==u.team||a.medkits<=0||(a.x-u.x)*facing>0||game.coalition&&u.ownerFaction!==a.ownerFaction)continue;
  const cost=distance(a,u)-(a.duty==='medic'?75:0);
  if(cost>=best||game.lineBlocked(u,a))continue;
  u.crawlAlly=a;best=cost;
 }
 return u.crawlAlly;
}
