// One ledger per battle. Only real combatants are enrolled, never a weapon proxy,
// reinforcement truck, aircraft, training target or specialist's equipment.
export const RANK_NAMES=Object.freeze(['新兵','老兵','精锐','王牌']);
export const ROLES=Object.freeze({infantry:'普通步兵',heavy:'重甲兵',armor:'战车',tank:'坦克'});
export const EXPERIENCE=Object.freeze({infantry:20,heavy:60,armor:100,tank:200,runner:2,walker:4,brute:12,titan:30,overlord:300});
export const THRESHOLDS=Object.freeze({
 infantry:[0,20,60,120],heavy:[0,40,100,160],armor:[0,100,240,480],tank:[0,200,400,700],
});
const models={us:['布莱德利','艾布拉姆斯'],ru:['BMPT','T-90M'],eu:['CV90','豹 2'],wp:['ZBL','ZTZ100'],bb:['鬣狗','铁棺']};
const base=Object.freeze({damage:1,protection:1,rate:0,spread:1,reload:1,speed:1,traverse:1,disable:1,launch:1});
function ranks(rows){
 return [base,...rows.map(([damage,reduction,rate,spread,speed,reload=0,traverse=0,disable=0,launch=0])=>Object.freeze({
  damage:1+damage/100,protection:1-reduction/100,rate:rate/100,spread:1-spread/100,speed:1+speed/100,
  reload:1+reload/100,traverse:1+traverse/100,disable:1-disable/100,launch:1-launch/100,
 }))];
}
// Each row is the total for the tier, in percentage points. Tanks have separate MG damage.
const modifiers={
 infantry:ranks([[5,5,5,10,3,10],[10,10,10,20,6,20],[20,20,15,30,10,30]]),
 heavy:ranks([[5,5,5,5,3,10],[10,10,10,10,6,20],[15,15,15,20,10,30,0,30,60]]),
 armor:ranks([[5,4,5,8,5,0,5],[10,8,10,16,10,0,10],[15,12,15,25,15,0,20]]),
 tank:ranks([[4,3,4,8,3,0,5],[8,6,8,16,6,0,10],[12,10,12,25,10,0,15,25]]),
 tankMG:[base,...[1.05,1.1,1.15].map(damage=>Object.freeze({...base,damage}))],
};
export function combatRole(unit){
 if(unit?.kind==='human')return unit.supportRole==='heavy'?'heavy':'infantry';
 if(unit?.kind==='tank')return 'tank';
 if(unit?.vehicleKind==='bradley'||unit?.kind==='armor')return 'armor';
 return null;
}
export function initVeterancy(game){
 game.veterancy=game.usesLegacyFactions||game.config.training?null:{live:new Map(),records:[]};
}
export function enrollVeteran(game,unit){
 const role=combatRole(unit);
 if(!game.veterancy||!role)return;
 const model=models[unit.supportFaction];
 const name=role==='armor'||role==='tank'?model?.[role==='armor'?0:1]??ROLES[role]:ROLES[role];
 unit.veteran={...(game.state.breakthrough&&unit.kind==='human'?{thresholds:THRESHOLDS[role].map(n=>n*.8)}:{}),id:unit.id,name,role,team:unit.team,faction:unit.ownerFaction??game.faction(unit.team),
  started:game.time,level:0,xp:0,infantry:0,heavy:0,armor:0,tank:0,monster:0};
 game.veterancy.live.set(unit.id,unit);
}
export const rankOf=unit=>(unit?.weaponVehicle??unit)?.veteran?.level??0;
export const isAce=unit=>rankOf(unit)===3;
export const rankBonuses=(role,level)=>modifiers[role][level];
export function bonuses(unit){
 const v=(unit?.weaponVehicle??unit)?.veteran;
 if(!v?.level)return base;
 const role=v.role==='tank'&&unit.weaponVehicle&&unit.weapon!=='AbramsCannon'?'tankMG':v.role;
 return rankBonuses(role,v.level);
}
export function experienceOwner(attacker){
 if(!attacker||attacker.reportSupport&&attacker.reportSupport!=='bradleyMissile')return null;
 return attacker.supportVehicleId??attacker.id;
}
// This is called only on the confirmed death transition. The per-death record
// outlives the corpse but contains neither an actor nor a reference to the map.
export function recordVeteranKill(game,target,attacker,sourceVehicleId){
 const ledger=game.veterancy;
 if(!ledger)return;
 if(target.veteran){
  target.veteran.ended=game.time;
  ledger.live.delete(target.id);
 }
 if(game.winner!=null||target.trainingDummy||attacker?.team===target.team)return;
 const id=attacker?experienceOwner(attacker):target.state==='wounded'?target.downedByUnitId:null;
 if(attacker?.reportSupport&&attacker.reportSupport!=='bradleyMissile')return;
 const source=ledger.live.get(sourceVehicleId??id);
 if(!source||source.hp<=0||source.state==='death'||source.team===target.team||source.destroyed)return;
 const kind=target.kind==='monster'?'monster':combatRole(target);
 const value=EXPERIENCE[kind==='monster'?target.monsterVariant??'walker':kind];
 if(!value)return;
 source.veteran[kind]++;
 grantExperience(game,source,target.ultimateKind==='tide'?value*.2:value);
}
export function grantExperience(game,source,value){
 const v=source?.veteran;
 if(!v||value<=0||game.winner!=null||!game.veterancy?.live.has(source.id))return;
 const thresholds=v.thresholds??THRESHOLDS[v.role],from=v.level;
 if(!v.xp)game.veterancy.records.push(v);
 v.xp+=value;
 while(v.level<3&&v.xp>=thresholds[v.level+1])v.level++;
 if(v.level===from)return;
 v.promotedAt=game.time;
 // One audiovisual cue at the highest tier even if a single kill crosses three thresholds.
 game.emit('promotion',{unitId:source.id,team:source.team,controlled:source.id===game.playerId,x:source.x,z:source.z,from,level:v.level,xp:v.xp});
}
export function veteranReport(game,team,faction=null){
 const counts=[0,0,0,0];
 let best=null;
 for(const record of game.veterancy?.records??[]){
  if(record.team!==team||faction&&record.faction!==faction)continue;
  for(let i=1;i<=record.level;i++)counts[i]++;
  if(!best||record.xp>best.xp||record.xp===best.xp&&record.level>best.level)best=record;
 }
 return {counts,best:best&&{...best,seconds:Math.floor((best.ended??game.time)-best.started+1e-6)}};
}
export function veteranSurvival(unit,now,dt){
 if(unit.veteran?.role!=='infantry'||unit.veteran.level!==3||unit.hp>=unit.maxHp||
    unit.hp<=0||unit.state==='wounded'||unit.state==='death'||unit.state==='ride')return;
 const elapsed=Math.min(dt,now-(unit.lastInjury??unit.veteran.started)-4);
 if(elapsed>0)unit.hp=Math.min(unit.maxHp,unit.hp+unit.maxHp*.03*elapsed);
}
export function retreatThreshold(unit,normal){
 if(!isAce(unit))return normal;
 return unit.kind==='human'?Math.max(.4,normal+.1):.4;
}
