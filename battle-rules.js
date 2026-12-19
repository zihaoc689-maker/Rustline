// Runtime balance uses the historical catalog as its base.
export const SIMULATION_STEP_SECONDS=1/60;
export const HEAVY_INFANTRY_WIDTH_SCALE=1.3;
export const HEAVY_INFANTRY_HEIGHT_SCALE=1.4;
export const COALITION_FACTIONS=Object.freeze(['US','Russia','Europe']);
export const PACIFIC_COALITION_FACTIONS=Object.freeze(['Pacific','Russia','Europe']);
export const COALITION_INFANTRY_CAP=24;
export const COALITION_TANK_CAP=1;
export const COALITION_ARMOR_CAP=2;
export const COALITION_SUPPORT_COOLDOWN_REDUCTION=10;
export const COALITION_ARMOR_ROUTE=Object.freeze({forwardFraction:.7,stopSeconds:10});

export const BATTLE_RULES=Object.freeze({
 FIELD_WIDTH:3900,
 FIELD_DEPTH:1140,
 HEALTH_MULTIPLIER:2,
 INFANTRY_HEALTH_MULTIPLIER:1.15,
 INFANTRY_FIREARM_DAMAGE_MULTIPLIER:1.10,
 PLAYER_HEALTH_BONUS:200,
 RESERVES:48,
 BATTLE_RESERVES:Infinity,
 INITIAL:Object.freeze({Duel:1,Conflict:16,Battle:16,Attack:16,Capture:18,Monster:24}),
 MONSTER_INITIAL:36,
 BATTLE_CAP:36,
 CAPTURE_REFILL_THRESHOLD:14,
 CAPTURE_CAP:24,
 CAPTURE_BATCH:6,
 HUMAN_CAP:48,
 MONSTER_CAP:96,
 MONSTER_WAVE_BASE:8,
 MONSTER_WAVE_GROWTH:4,
 VEHICLE_BATCH_MIN:6,
 VEHICLE_BATCH_MAX:8,
 HEAVY_POPULATION_FRACTION:.1,
 HEAVY_VEHICLE_CHANCE:.2,
 INFANTRY_MAGAZINE_MULTIPLIER:2,
 INFANTRY_RELOAD_SPEED_MULTIPLIER:1.5,
 PK_MAGAZINE:120,
 FIXED_PK_MAGAZINE:240,
 FIXED_PK_FIRE_RATE_MULTIPLIER:2,
});

/** Six spaced depth rows avoid repeating or overlapping a five-row formation. */
export function deploymentPosition(team,index,count,width=BATTLE_RULES.FIELD_WIDTH,depth=BATTLE_RULES.FIELD_DEPTH){
 const row=count===1?0:index%6,column=count===1?0:Math.floor(index/6);
 const x=170+column*54,z=count===1?depth/2:76+row*(depth-152)/5;
 return {x:team===1?width-x:x,z};
}
