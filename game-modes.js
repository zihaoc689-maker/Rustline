export const ARMOR_CONFLICT_RULES=Object.freeze({
 INITIAL_INFANTRY:32,INFANTRY_CAP:64,VEHICLE_BATCH_MIN:10,VEHICLE_BATCH_MAX:12,VEHICLES_PER_WAVE:2,
 SUPPLY_STATIONS_PER_SIDE:3,TANK_REPAIR_RADIUS:540,
 INITIAL_TANKS:2,OPENING_TANK_FRONT_CLEARANCE:260,TANK_CAP:3,TANK_PER_CALL:2,TANK_COOLDOWN_REDUCTION:30,ARMOR_COOLDOWN_REDUCTION:20,ARMOR_CAP:4,ARMOR_PER_CALL:2,STEEL_FLOOD_OPENING_COOLDOWN_SECONDS:150,
});

// The old Battle simulation is retained for the training range and archived replays.
export const BREACH_RULES=Object.freeze({
 INITIAL:24,CAP:36,HEAVY_CAP:4,RESERVES:150,BONUS:50,TIME:480,EXTRA:120,
 REGROUP:15,ARMOR_READY:180,DEFENSE_BUDGET:300,INCOME:Object.freeze([35,14]),INCOME_INTERVAL:5,PLANT:3,DEFUSE:4,FUSE:20,RADIUS:126,BLEED:25,
});
export const BREACH_CALLS=Object.freeze(['screen','aid','mortar','veterans','drone','paradrop','assault','armor','tank']);
export const PLAYABLE_MODES=Object.freeze({
 Breakthrough:Object.freeze({name:'Breakthrough',label:'突破战',description:'步兵攻防，逐段突破 A、B 两道防线并爆破指挥中心。每方步兵上限 36 人，进攻方有 150 名后备兵力。'}),
 ArmorConflict:Object.freeze({
  name:'ArmorConflict',
  label:'装甲冲突',
  description:`双方各以 ${ARMOR_CONFLICT_RULES.INITIAL_INFANTRY} 名步兵和 2 台坦克开局，步兵上限各 ${ARMOR_CONFLICT_RULES.INFANTRY_CAP} 人。每波最多 ${ARMOR_CONFLICT_RULES.VEHICLES_PER_WAVE} 辆增援车从不同路抵达后方，每辆补员 ${ARMOR_CONFLICT_RULES.VEHICLE_BATCH_MIN}–${ARMOR_CONFLICT_RULES.VEHICLE_BATCH_MAX} 人，接近上限时按空位补员。双方后方各有 ${ARMOR_CONFLICT_RULES.SUPPLY_STATIONS_PER_SIDE} 座补给站，为坦克和装甲车提供 ${ARMOR_CONFLICT_RULES.TANK_REPAIR_RADIUS} 半径的维修。普通坦克每方上限 3 辆，装甲车每方上限 ${ARMOR_CONFLICT_RULES.ARMOR_CAP} 辆。断旗各多 1 辆。支援每次按空余名额派出最多 2 辆。装甲车持续驻场，可由玩家接管，AI 在生命值低于 30% 时倒车返回补给站，修满后回前线。钢铁洪流开局冷却 ${ARMOR_CONFLICT_RULES.STEEL_FLOOD_OPENING_COOLDOWN_SECONDS} 秒，冷却结束后 AI 优先攒满 1500 积分呼叫。钢铁洪流额外派出 5 辆坦克，断旗的废铁洪流派出 3 辆铁棺与 5 辆鬣狗，均不占常规名额。专属终极支援基础消耗 5000 积分，开局及每次使用冷却 180 秒，每局不限呼叫次数。部署时可改为经典核武或禁用。主力长时间驻守后方并失去中场优势会遭到封锁，击倒和击杀的积分减半。`,
 }),
 Monster:Object.freeze({name:'Monster',label:'怪物守塔',description:'三路破围。第 90 秒迎击首轮投石，第 6 分钟起三路夹击。守住信号塔 15 分钟，击败裂城巨兽并清除余敌。'}),
});

export function isReinforcementMode(mode){
 return mode==='Battle'||mode==='ArmorConflict'||mode==='Breakthrough';
}

export function usesPersistentArmorSupport(game){
 return !game.usesLegacyFactions||game.config?.mode==='ArmorConflict';
}

export function allowsTacticalSupport(mode,kind,training=false){
 if(mode==='Breakthrough')return BREACH_CALLS.includes(kind);
 if(BREACH_CALLS.includes(kind)&&kind!=='armor'&&kind!=='tank')return false;
 if(kind==='steelFlood')return mode==='ArmorConflict'||training===true&&mode==='Battle';
 return true;
}

export function normalizeMode(mode){
 return Object.hasOwn(PLAYABLE_MODES,mode)?mode:'Battle';
}

export function deploymentMode(mode){
 return Object.hasOwn(PLAYABLE_MODES,mode)?mode:'Breakthrough';
}

export function normalizeMatchConfig(config={}){
 return {...config,mode:normalizeMode(config?.mode)};
}
