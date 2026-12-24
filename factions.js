import {BANNER} from './banner-rules.js';
import {COALITION_FACTIONS,PACIFIC_COALITION_FACTIONS} from './battle-rules.js';

function faction(name,label,color,description,preferences,passives={}){
 return Object.freeze({name,label,color,description,preferences:Object.freeze(preferences),preferenceChance:.2,
  hp:100,move:0,medical:1.5,reloadTimeMultiplier:1,medicalTimeMultiplier:1,...passives});
}

export const FACTIONS=Object.freeze({
 US:faction('US','美军','#a0a875','换弹时间缩短 20%。M7 和 M240 各有 20% 的基础出场率。',['M7','M240'],{reloadTimeMultiplier:.8}),
 Russia:faction('Russia','俄军','#777d65','普通步兵生命值提高 20%。AK 和 Abakan 各有 20% 的基础出场率。',['AK','Abakan'],{hp:120}),
 Europe:faction('Europe','欧洲联军','#80949a','救援和自救时间缩短 25%。Varlet 和 Uboyneg 各有 20% 的基础出场率。',['Varlet','Uboyneg'],{medicalTimeMultiplier:.75}),
 Pacific:faction('Pacific','西太平洋阵线','#b5ae62','步兵上下移动速度提高 20%，机动部队优先从上下两侧穿插。守塔时，预备队优先补向受压方向。',[],{depthMoveMultiplier:1.2}),
 BrokenBanner:faction(BANNER.FACTION,'断旗','#cf654b','普通步兵生命值降低 10%，站立移速提高 10%。重甲兵生命值 1000。坦克与战车上限各加 1。突击手和快车自主索敌，毒雾墙削弱敌方装甲。',['AK','Toz'],{hp:90,move:2}),
});

export const DEFAULT_FACTIONS=Object.freeze({leftFaction:'US',rightFaction:'Russia'});
const oldFactionNames=Object.freeze({Normal:'US',Stalker:'Russia',Communist:'Russia',Hanza:'Europe',Fascist:'Europe',Bandit:'Russia'});

export function normalizeFaction(value,fallback=DEFAULT_FACTIONS.leftFaction){
 if(Object.hasOwn(FACTIONS,value))return value;
 return Object.hasOwn(oldFactionNames,value)?oldFactionNames[value]:fallback;
}

const bannerLanes=Object.freeze([BANNER.FACTION,'Russia','Europe']);
export function defaultCoalitionFactions(playerFaction){
 if(playerFaction===BANNER.FACTION)return bannerLanes;
 return playerFaction==='Pacific'?PACIFIC_COALITION_FACTIONS:COALITION_FACTIONS;
}

export function normalizeCoalitionLanes(lanes){
 const occupied=new Set();
 const roster=COALITION_FACTIONS.map((_,i)=>{
  const selected=normalizeFaction(lanes[i],null);
  if(!selected||occupied.has(selected))return null;
  occupied.add(selected);return selected;
 });
 return Object.freeze(roster.map((selected,i)=>{
  if(selected)return selected;
  const preferred=COALITION_FACTIONS[i];
  const available=occupied.has(preferred)?Object.keys(FACTIONS).find(faction=>!occupied.has(faction)):preferred;
  occupied.add(available);return available;
 }));
}

export function normalizeFactionConfig(config){
 const {coalitionLanes:storedLanes,...settings}=config;
 const leftFaction=normalizeFaction(config.leftFaction,DEFAULT_FACTIONS.leftFaction);
 const rightFaction=normalizeFaction(config.rightFaction,DEFAULT_FACTIONS.rightFaction);
 const playerFaction=normalizeFaction(config.playerFaction,leftFaction);
 const coalitionLanes=Array.isArray(storedLanes)?normalizeCoalitionLanes(storedLanes):undefined;
 const normalized={...settings,leftFaction,rightFaction,...(coalitionLanes?{coalitionLanes}:{})};
 if(config.mode!=='Monster')return config.playerFaction?{...normalized,playerFaction}:normalized;
 const roster=coalitionLanes??defaultCoalitionFactions(playerFaction);
 const validLane=[0,1,2,'0','1','2'].includes(config.playerLane);
 const playerLane=validLane?Number(config.playerLane):Math.max(0,roster.indexOf(playerFaction));
 const selected=roster[playerLane];
 return {...normalized,...(!coalitionLanes&&roster!==defaultCoalitionFactions(selected)?{coalitionLanes:roster}:{}),playerLane,playerFaction:selected};
}
