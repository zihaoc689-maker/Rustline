import {ARMOR_CONFLICT_RULES,BREACH_RULES} from './game-modes.js';
import {BATTLE_RULES,COALITION_INFANTRY_CAP} from './battle-rules.js';

export const SCALES=[.75,1,1.25,1.5];
export const CAPTIONS={armyScale:'步兵上限',supplyRate:'增援频率',supportPrice:'支援费用',weatherRate:'天气变化频率'};
export const validScale=v=>SCALES.includes(Number(v))?Number(v):1;
export const pace=(g,seconds)=>seconds/validScale(g.config?.supplyRate);
export function headLimit(config){
 const count=config.mode==='Monster'?COALITION_INFANTRY_CAP:config.mode==='Breakthrough'?BREACH_RULES.CAP:ARMOR_CONFLICT_RULES.INFANTRY_CAP;
 return Math.round(count*validScale(config.armyScale));
}
export const population=g=>headLimit(g.config);
export const heavySlotsFor=g=>Math.ceil(population(g)*BATTLE_RULES.HEAVY_POPULATION_FRACTION);
export function rulesFor(p={}){
 return Object.fromEntries(Object.keys(CAPTIONS).map(key=>[key,validScale(p[key])]));
}
export const defaultCareer=()=>({matches:0,wins:0,kills:0,vehicles:0,assists:0,rescues:0,intercepts:0,aces:0,repairs:0,minutes:0,
 factions:{},models:{},badges:{},played:[]});
export const MEDALS=[
 ['first','初战告捷','取得首场胜利',a=>a.wins>0],
 ['hunter','破甲先锋','累计击毁 20 辆敌军装甲',a=>a.vehicles>=20],
 ['shield','钢铁穹顶','累计成功拦截 10 发来袭弹药',a=>a.intercepts>=10],
 ['medic','不落一人','累计救起 20 名队友',a=>a.rescues>=20],
 ['garage','野战工坊','累计完成 5000 点野战维修',a=>a.repairs>=5000],
 ['ace','百战精锐','累计培养 10 名三级单位',a=>a.aces>=10],
 ['all','联合指挥','用五个阵营各打完一局',a=>Object.keys(a.factions).length>=5],
 ['tower','守到黎明','赢得一场怪物守塔',(_,g)=>g.coalition&&g.winner===0],
 ['last','绝境翻盘','曾落后至少 15 人并在装甲冲突中获胜',(_,g)=>g.config.mode==='ArmorConflict'&&g.winner===g.config.playerTeam&&g.front.record.samples.some(s=>s.counts[1-g.winner]-s.counts[g.winner]>=15)]
];
export function updateCareer(c,g,id){
 const team=g.config.playerTeam;
 if(!g.front||team<0||g.winner===null||!id||c.played.includes(id))return [];
 const l=g.front.record,faction=g.faction(team);
 c.played.push(id);if(c.played.length>512)c.played.shift();
 c.matches++;if(g.winner===team)c.wins++;
 c.factions[faction]=(c.factions[faction]??0)+1;
 c.minutes+=g.time/60;
 for(const a of l.roster.values()){
  if(a.team!==team||g.coalition&&a.ownerFaction!==faction)continue;
  for(const key of ['kills','vehicles','assists','rescues','repairs'])c[key]+=a[key]||0;
  if(a.level===3)c.aces++;
  if(a.group==='armor')c.models[a.name]=(c.models[a.name]??0)+1;
 }
 c.intercepts+=l.intercepts;
 c.kills+=l.indirectKills??0;c.vehicles+=l.indirectVehicles??0;
 const earned=[];
 for(const [key,title,,check] of MEDALS)if(!c.badges[key]&&check(c,g)){c.badges[key]=Date.now();earned.push(title);}
 return earned;
}
