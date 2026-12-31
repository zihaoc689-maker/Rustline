import {ultimateCard} from './ultimate-rules.js';
import {BANNER,BANNER_SKILLS} from './banner-rules.js';
import {COALITION_ARMOR_ROUTE} from './battle-rules.js';
import {PACIFIC_SUPPORT_RULES} from './pacific-support.js';
import {ARMOR_CONFLICT_RULES,usesPersistentArmorSupport} from './game-modes.js';
import {ZTZ100_PASSIVES} from './ztz100-passives.js';
import {WEAPONS} from './arsenal.js';

export const FORCEFIELD_RULES=Object.freeze({HEALTH_FRACTION:.10});
export const ALL_OUT_ATTACK_RULES=Object.freeze({COST:100,COOLDOWN_SECONDS:35,DURATION:10,DAMAGE_MULTIPLIER:1.15,MOVEMENT_MULTIPLIER:1.10});
export const SU25_PATTERN='su25-rockets';
export const directWeaponDamageMultiplier=(actor,time)=>time<(actor?.allOutAttackUntil??-Infinity)?ALL_OUT_ATTACK_RULES.DAMAGE_MULTIPLIER:1;
export const allOutAttackMovementMultiplier=(unit,time)=>time<(unit?.allOutAttackUntil??-Infinity)?ALL_OUT_ATTACK_RULES.MOVEMENT_MULTIPLIER:1;

export const ABRAMS_PERK_RULES=Object.freeze({
 ESCORT_RADIUS:350,
 ESCORT_DAMAGE_MULTIPLIER:.85,
 SMOKE_RADIUS:300,
 SMOKE_SECONDS:5,
 SMOKE_FADE_SECONDS:2,
 SMOKE_COOLDOWN:50,
 SMOKE_ACQUISITION_MULTIPLIER:.60,
});

const models=Object.freeze({
 BrokenBanner:Object.freeze({key:BANNER.KEY}),
 Russia:Object.freeze({key:'ru',armor:'BMPT 坦克支援车',tank:'T-90M 主战坦克',a10:'苏-25 双机扫射',incendiary:'苏-34 温压弹空袭'}),
 Europe:Object.freeze({key:'eu',armor:'CV90 步兵战车',tank:'豹 2 主战坦克',a10:'台风集束轰炸',incendiary:'阵风追踪导弹空袭'}),
 Pacific:Object.freeze({key:'wp',armor:'游骑突击车',tank:'飞驰轻坦',a10:'双线烟幕',incendiary:'火力掩护'}),
});
const pacificSkills=Object.freeze({
 missile:Object.freeze({label:'侧翼投送',effectKind:'pacific-transport',shape:'point',cost:100,cooldown:35,
  description:`在己方半场选择上路或下路落点。运输车从己方边缘入场，投送 ${PACIFIC_SUPPORT_RULES.TRANSPORT_CAPACITY} 名步兵后沿原路撤离。本次投送无视人数上限。`}),
 armor:Object.freeze({label:'游骑突击车',model:'ZBL',cost:150,description:'ZBL 轮式战车可接管，AI 优先攻击敌方步兵。龙息霰弹炮发射 32 枚随机散布弹丸，命中敌军后附着火焰，造成持续伤害。每枚最多命中两个敌方步兵或怪物。',
  vehiclePassive:Object.freeze({label:'应急脱离与遮蔽整备',description:'生命值降至 35% 以下时，移速提高 15%，持续 4 秒，冷却 25 秒。在友军烟幕内满足自动维修条件时，维修速度提高 50%，最高恢复至 90% 生命值。'})}),
 tank:Object.freeze({label:'飞驰轻坦',model:'ZTZ100',cost:450,description:'ZTZ100 轻型坦克永久驻场，可由玩家接管。车速提高 38%，生命值降低 15%。AI 在相邻战线之间机动支援。'}),
 a10:Object.freeze({label:'双线烟幕',effectKind:'pacific-smoke',attackPattern:'pacific-smoke',shape:'two-circles',cost:180,
  description:`选两个落点，炮击后生成两片烟幕，每片持续 ${PACIFIC_SUPPORT_RULES.SMOKE_SECONDS} 秒，半径 ${PACIFIC_SUPPORT_RULES.SMOKE_RADIUS}。烟幕中的友军更难被远距离索敌，移速提高 ${Math.round((PACIFIC_SUPPORT_RULES.SMOKE_MOVE_MULTIPLIER-1)*100)}%。自主呼叫优先掩护撤退载具，其次掩护撤退步兵。`}),
 incendiary:Object.freeze({label:'火力掩护',effectKind:'wz10-cover',attackPattern:'wz10-cover',shape:'rectangle',cost:300,cooldown:65,
  description:'两架 WZ10 从选区前方掩护 10 秒。机炮与直射火箭弹分别按各自节奏开火和停火。直射火箭弹跳过已倒地的士兵。离场途中，重型跟踪导弹优先锁定航线附近的坦克和装甲车，两机尽量分散锁定，并跳过倒地士兵。'}),
});
const armorAdvance='沿指定纵深推进，前方压力大时会短暂停车交火，友军推进顺利时可继续深入。';
const armorRetreat='撤退时朝有效敌军先后发射 2 枚导弹。';
const russiaRocketSupport=Object.freeze({attackPattern:SU25_PATTERN,shape:'rectangle',description:'框选矩形区域。两架苏-25 依次入场，以密集的火箭弹覆盖整个选区。'});
const russiaAirSupport=Object.freeze({attackPattern:'thermobaric',shape:'three-circles',description:'指定三片区域。三架苏-34 各投一枚温压弹，爆燃后的冲击波将步兵和普通怪物震飞。命中的步兵、怪物和载具基础失能 4 秒，对载具造成 3 倍伤害。'});
const europeanAirSupport=Object.freeze({
 a10:Object.freeze({attackPattern:'typhoon-cluster',shape:'rectangle',description:'框选矩形。两架台风平飞掠过，每架投放 2 枚集束弹，子弹药随机散落在选区四角，每枚触地爆炸时触发震屏。'}),
 incendiary:Object.freeze({attackPattern:'rafale-guided',shape:'point',description:'指定搜索中心。每架阵风携带 6 枚追踪导弹，分散锁定敌方目标，优先瞄准坦克和装甲车。每次命中爆炸时触发震屏。'}),
});

export const VEHICLE_PASSIVE_RULES=Object.freeze({
 abramsRepairMultiplier:1.25,bradleyHoldingRateMultiplier:1.15,bradleySpreadCapMultiplier:1.25,bradleyCannonDamageMultiplier:1.25,
 abramsReactiveArmorHealthThreshold:.60,abramsReactiveArmorDamageMultiplier:.80,
 tankCriticalHealthFraction:.30,abramsCriticalMoveSpeedMultiplier:1.25,t90CriticalMainRateMultiplier:1.25,
 tankHighHealthFraction:.60,t90FlexibleTrackingTraverseMultiplier:1.35,
 t90VeteranKillsPerStack:4,t90VeteranVehicleCredit:4,t90VeteranStackRateBonus:.03,t90VeteranCoaxStackRateBonus:.01,t90VeteranMaxStacks:50,
 t90TeamFireHits:3,t90TeamFireWindow:2,t90TeamFireDuration:4,t90TeamFireAllyRadius:1000,
 t90TeamFireDamageTakenMultiplier:1.20,
 t90CloseDefenseRadius:400,t90CloseDefenseDamageMultiplier:1.20,t90CloseDefenseFireRateMultiplier:1.25,
 leopardCriticalArmorDamageMultiplier:.85,leopardHighHealthRangeMultiplier:1.10,
 leopardEmergencyRepairThreshold:.10,leopardEmergencyRepairFraction:.20,leopardEmergencyRepairSeconds:.8,leopardEmergencyRepairCooldown:75,
 tankMainShellRicochetChance:.05,abramsMainShellRicochetChance:.15,
 t90SlowSpeedMultiplier:.75,t90SlowSeconds:3,t90VehicleDamageMultiplier:1.30,t90MainBlastRadius:200,
 bmptFocusHits:4,bmptFocusGapSeconds:1.5,bmptFocusDamageMultiplier:1.15,bmptFocusDamageStep:.02,
 leopardStationarySeconds:1,leopardSpreadCapMultiplier:.80,leopardStationaryMainRateMultiplier:1.20,leopardWeaponRangeMultiplier:1.10,
 leopardCannonSpeedMultiplier:1.40,
 leopardCalibrationSeconds:2,leopardCalibrationSpreadMultiplier:.60,leopardCalibrationProjectileSpeedMultiplier:1.20,
 leopardCalibrationCriticalChance:.35,leopardCalibrationCriticalDamageMultiplier:2,
 leopardResilientChassisDurationMultiplier:.60,leopardResilientChassisSlowStrengthMultiplier:.60,
 cv90MovingSpreadGrowthMultiplier:.75,cv90MovingSpreadCapMultiplier:.75,
 cv90ProjectileSpeedMultiplier:2.10,cv90WeaponRangeMultiplier:1.25,cv90CannonRateMultiplier:1.25,
});

const passiveRules=VEHICLE_PASSIVE_RULES,abramsRules=ABRAMS_PERK_RULES,ztzRules=ZTZ100_PASSIVES;
const percent=fraction=>`${Math.round(fraction*100)}%`;
const armorDetails=Object.freeze({
 us:`布莱德利进场时朝有效敌军先后发射 2 枚导弹。主炮单发伤害提高 ${percent(passiveRules.bradleyCannonDamageMultiplier-1)}。`,
 ru:`双联机炮交替开火，优先攻击敌方载具。对载具的直击与溅射伤害降低 ${percent(1-WEAPONS.BMPTAutocannon.armoredDamageMultiplier)}。`,
 eu:`主炮弹速为战车基础值的 ${passiveRules.cv90ProjectileSpeedMultiplier} 倍，射程延长 ${percent(passiveRules.cv90WeaponRangeMultiplier-1)}，射速提高 ${percent(passiveRules.cv90CannonRateMultiplier-1)}。`,
});

const armorPassives=Object.freeze({
 us:Object.freeze({label:'驻位压制',description:'停车时，主炮射速提高 15%。主炮散布上限全程提高 25%。'}),
 ru:Object.freeze({label:'集中火力',description:'机炮连续直击同一敌方载具时，第 4 次伤害提高 15%，之后每次直击再增加 2 个百分点。切换目标或停火超过 1.5 秒后重置。'}),
 eu:Object.freeze({label:'行进稳定',description:'行进时，主炮的散布增长速度及散布上限均降低 25%。'}),
});

const ricochet=(chance=passiveRules.tankMainShellRicochetChance)=>
 ['跳弹',`被敌方坦克或装甲车的常规主炮炮弹直击时，有 ${percent(chance)} 概率弹开炮弹。`];
const tankPassiveConditions=['常驻被动技能：',`生命值＞${percent(passiveRules.tankHighHealthFraction)}时：`,`生命值＜${percent(passiveRules.tankCriticalHealthFraction)}时：`];
const tankPassiveGroups=(...groups)=>Object.freeze({groups:Object.freeze(groups.map((skills,index)=>Object.freeze({
 condition:tankPassiveConditions[index],
 skills:Object.freeze(skills.map(([name,effect])=>Object.freeze({name,effect}))),
})))});

const tankPassives=Object.freeze({
 us:tankPassiveGroups([
  ['快速维修',`补给站维修与脱战自动维修的速度提高 ${percent(passiveRules.abramsRepairMultiplier-1)}。`],
  ['贫铀贯穿弹','每第 4 发主炮为贫铀弹，可穿过敌方步兵、载具、沙袋与木箱。伤害为常规炮弹的 1.8 倍，弹速为 1.5 倍，射程为 2 倍。'],
  ricochet(passiveRules.abramsMainShellRicochetChance),
 ],[
  ['爆反装甲',`生命值达到 ${percent(passiveRules.abramsReactiveArmorHealthThreshold)} 即生效，受到的伤害降低 ${percent(1-passiveRules.abramsReactiveArmorDamageMultiplier)}。`],
  ['装甲护航',`在可见的 ${abramsRules.ESCORT_RADIUS} 游戏单位护航范围内，友军步兵受到的所有伤害降低 ${percent(1-abramsRules.ESCORT_DAMAGE_MULTIPLIER)}。多个护航圈重叠时只应用一次减伤。`],
 ],[
  ['应急机动',`移动速度提高 ${percent(passiveRules.abramsCriticalMoveSpeedMultiplier-1)}。`],
  ['撤离烟幕',`生命值跌破 ${percent(passiveRules.tankCriticalHealthFraction)} 时释放半径 ${abramsRules.SMOKE_RADIUS} 的烟幕，冷却 ${abramsRules.SMOKE_COOLDOWN} 秒。烟幕内友军被敌方自动索敌的距离缩短 ${percent(1-abramsRules.SMOKE_ACQUISITION_MULTIPLIER)}，持续 ${abramsRules.SMOKE_SECONDS} 秒，随后用 ${abramsRules.SMOKE_FADE_SECONDS} 秒渐散。`],
 ]),
 ru:tankPassiveGroups([
  ['履带震损',`主炮爆炸半径 ${passiveRules.t90MainBlastRadius}，对载具伤害提高 ${percent(passiveRules.t90VehicleDamageMultiplier-1)}。直击载具使其移速降低 ${percent(1-passiveRules.t90SlowSpeedMultiplier)}，持续 ${passiveRules.t90SlowSeconds} 秒，重复直击刷新时间。`],
  ['愈战愈勇',`击倒或击杀敌方步兵、击杀怪物均计 1 点。同一辆 T-90M 对一次击倒及其后续击杀合计 1 点。每累计 ${passiveRules.t90VeteranKillsPerStack} 点或击毁 1 辆敌方载具获得 1 层。每层使主炮和同轴机枪分别增加基础射速的 ${percent(passiveRules.t90VeteranStackRateBonus)} 和 ${percent(passiveRules.t90VeteranCoaxStackRateBonus)}，最多 ${passiveRules.t90VeteranMaxStacks} 层。`],
  ricochet(),
 ],[
  ['灵活跟瞄',`主炮和遥控机枪的转向速度提高 ${percent(passiveRules.t90FlexibleTrackingTraverseMultiplier-1)}。`],
  ['接力集火',`同轴或遥控机枪在 ${passiveRules.t90TeamFireWindow} 秒内连续命中同一敌方载具 ${passiveRules.t90TeamFireHits} 次时，标记该目标 ${passiveRules.t90TeamFireDuration} 秒。被标记目标受到的伤害提高 ${percent(passiveRules.t90TeamFireDamageTakenMultiplier-1)}，${passiveRules.t90TeamFireAllyRadius} 单位内的友军载具优先攻击它。`],
 ],[
  ['临界火力',`主炮射速提高 ${percent(passiveRules.t90CriticalMainRateMultiplier-1)}。`],
  ['近距警戒',`同轴和遥控机枪的射速提高 ${percent(passiveRules.t90CloseDefenseFireRateMultiplier-1)}。暂无可攻击载具时，遥控机枪优先攻击 ${passiveRules.t90CloseDefenseRadius} 单位内的敌方步兵和怪物，对这些近距离目标的伤害提高 ${percent(passiveRules.t90CloseDefenseDamageMultiplier-1)}。`],
 ]),
 eu:tankPassiveGroups([
  ['射程强化',`主炮、同轴机枪和遥控机枪的射程全程提高 ${percent(passiveRules.leopardWeaponRangeMultiplier-1)}。`],
  ['稳固射击',`停车满 ${passiveRules.leopardStationarySeconds} 秒后，主炮射速提高 ${percent(passiveRules.leopardStationaryMainRateMultiplier-1)}，主炮和同轴机枪的散布上限降低 ${percent(1-passiveRules.leopardSpreadCapMultiplier)}。静止时，主炮开炮后的额外散布收拢速度提高 75%。`],
  ricochet(),
 ],[
  ['远程优势',`三门武器的射程在常驻加成基础上再提高 ${percent(passiveRules.leopardHighHealthRangeMultiplier-1)}。`],
  ['远距校准',`停车满 ${passiveRules.leopardCalibrationSeconds} 秒后，主炮散布降低 ${percent(1-passiveRules.leopardCalibrationSpreadMultiplier)}，弹速提高 ${percent(passiveRules.leopardCalibrationProjectileSpeedMultiplier-1)}。校准后的第一发必定暴击，之后每发有 ${percent(passiveRules.leopardCalibrationCriticalChance)} 概率造成 ${passiveRules.leopardCalibrationCriticalDamageMultiplier} 倍暴击伤害。暴击弹与尾迹呈红色，直击时伴有火花与专属音效。开炮后继续生效，起步或被敌方攻击命中后中断。`],
 ],[
  ['低血量装甲',`受到的伤害降低 ${percent(1-passiveRules.leopardCriticalArmorDamageMultiplier)}。`],
  ['韧性底盘',`各项减速幅度降低 ${percent(1-passiveRules.leopardResilientChassisSlowStrengthMultiplier)}，新受到的履带减速和载具失能时间缩短 ${percent(1-passiveRules.leopardResilientChassisDurationMultiplier)}。受履带或燃烧减速时显示徽标。`],
  ['紧急维修',`生命值低于 ${percent(passiveRules.leopardEmergencyRepairThreshold)} 时启动，在 ${passiveRules.leopardEmergencyRepairSeconds} 秒内恢复最大生命值的 ${percent(passiveRules.leopardEmergencyRepairFraction)}，冷却 ${passiveRules.leopardEmergencyRepairCooldown} 秒。`],
 ]),
 bb:tankPassiveGroups([
  ['改装榴弹','主炮爆炸半径扩大至 300，伤害降低 10%。'],
  ricochet(),
 ],[
  ['稳架射击','停车时主炮散布缩小 20%，车顶亮起金色枪架。'],
  ['抢占先机','主炮射速提高 15%。'],
 ],[
  ['紧急撤离','移速提高 15%。'],
  ['拆件抢修','脱战自动维修时，车顶亮起绿色扳手，维修速度提高 50%。恢复至 30% 后加速结束。'],
 ]),
 wp:tankPassiveGroups([
  ['主动防御',`拦截各方向来袭的常规坦克主炮弹、CV90 和布莱德利主炮弹以及导弹。距装甲命中点不足 ${ztzRules.SHELL_MIN_LAUNCH_DISTANCE} 游戏单位射出的炮弹、豹 2 暴击炮弹与艾布拉姆斯贫铀弹可穿过主动防御。进场携带 ${ztzRules.DEFENSE_INITIAL_CHARGES} 发，最多储备 ${ztzRules.DEFENSE_CAPACITY} 发，每 ${ztzRules.RECHARGE_SECONDS} 秒补 1 发。`],
  ['战场维修',`连续 3 秒未损失生命值后开始自动维修，最高恢复至最大生命值的 ${percent(ztzRules.FIELD_REPAIR_CAP)}。`],
  ricochet(),
 ],[
  ['行进射击',`移动时主炮射速提高 ${percent(ztzRules.MOVING_MAIN_RATE_MULTIPLIER-1)}。`],
  ['火力回补',`主炮造成的实际生命值伤害有 ${percent(ztzRules.DAMAGE_REPAIR_FRACTION)} 用于恢复自身生命值。`],
 ],[
  ['受击机动',`被敌方载具主武器直击后，移动速度提高 ${percent(ztzRules.IMPACT_SPEED_MULTIPLIER-1)}，持续 ${ztzRules.IMPACT_SPEED_SECONDS} 秒。`],
  ['快速装填',`主动防御拦截弹的装填速度提高 ${percent(ztzRules.CRITICAL_RECHARGE_MULTIPLIER-1)}。`],
 ]),
});

function factionForSupport(game,team,ownerFaction){
 return game.coalition&&team===0?ownerFaction??game.config.playerFaction:game.faction?.(team);
}

export function supportFaction(game,team,ownerFaction){
 const faction=factionForSupport(game,team,ownerFaction);
 return Object.hasOwn(models,faction)?models[faction].key:'us';
}

export function factionSupportDefinition(game,team,kind,definition,ownerFaction){
 const card=baseSupportCard(game,team,kind,definition,ownerFaction);
 const price=Number(game.config?.supportPrice);
 if(!Number.isFinite(price)||price===1||price<.5||price>2)return card;
 const cost=Math.round(card.cost*price);
 return {...card,cost,description:kind==='nuke'?card.description.replace('5000 积分',cost+' 积分'):card.description};
}
function baseSupportCard(game,team,kind,definition,ownerFaction){
 if(kind==='nuke'){
  const card=ultimateCard(game,game.coalition?ownerFaction??game.config.playerFaction:game.faction?.(team),definition);
  if(card)return card;
 }
 if(game.coalition&&kind==='nuke')return {...definition,description:'5000 积分启动 10 秒倒计时。引爆后只留下最远的一只怪物，后续怪物会继续涌入。'};
 const faction=factionForSupport(game,team,ownerFaction),profile=Object.hasOwn(models,faction)?models[faction]:null,name=profile?.[kind];
 const factionKey=profile?.key??'us';
 const vehiclePassive=kind==='tank'?tankPassives[factionKey]:kind==='armor'?armorPassives[factionKey]:null;
 const spec=vehiclePassive?{...definition,vehiclePassive}:definition;
 if(faction===BANNER.FACTION&&Object.hasOwn(BANNER_SKILLS,kind))return {...spec,...BANNER_SKILLS[kind]};
 if(faction==='Pacific'&&kind!=='armor'&&Object.hasOwn(pacificSkills,kind))return {...spec,...pacificSkills[kind]};
 if(faction==='Europe'&&kind==='missile')return {...definition,label:'力场护盾',targeted:false,effectKind:'forcefield',
  forcefieldFraction:FORCEFIELD_RULES.HEALTH_FRACTION,
  description:`立即为欧洲联军现存单位施加护盾，容量为各自最大生命值的 ${Math.round(FORCEFIELD_RULES.HEALTH_FRACTION*100)}%。一次伤害超过剩余护盾值时，护盾破碎并挡下整次伤害。再次呼叫会补满护盾。`};
 if(faction==='Russia'&&kind==='missile'){
  const rules=ALL_OUT_ATTACK_RULES;
  return {...definition,label:'全军强攻',targeted:false,effectKind:'allOutAttack',
   cost:rules.COST,cooldown:rules.COOLDOWN_SECONDS,duration:rules.DURATION,damageMultiplier:rules.DAMAGE_MULTIPLIER,movementMultiplier:rules.MOVEMENT_MULTIPLIER,
   description:`立即强化在场的俄军步兵与装甲单位，持续 ${rules.DURATION} 秒。期间移动速度提高 ${Math.round((rules.MOVEMENT_MULTIPLIER-1)*100)}%，武器直击和近战伤害提高 ${Math.round((rules.DAMAGE_MULTIPLIER-1)*100)}%；爆炸溅射、持续伤害与其他支援不受影响。`};
 }
 if(kind==='armor'){
  const persistent=usesPersistentArmorSupport(game);
  const variants=factionKey==='wp'?pacificSkills.armor:null;
  const details=variants?.description??armorDetails[factionKey];
  const position=game.coalition?`战场 ${Math.round(COALITION_ARMOR_ROUTE.forwardFraction*100)}% 处`:'战场中央';
  const stopSeconds=game.coalition?COALITION_ARMOR_ROUTE.stopSeconds:6;
  const dispatch=game.config?.mode==='ArmorConflict'?`按空余名额部署最多 ${ARMOR_CONFLICT_RULES.ARMOR_PER_CALL} 辆战车。`:'';
  const description=persistent?`${dispatch}${definition.description}${details}`:
   `${armorAdvance}常规推进至${position}，停留 ${stopSeconds} 秒后倒车返回。${armorRetreat}${details}`;
  return {...spec,...variants,label:name??definition.label,description};
 }
 if(!name)return spec;
 if(faction==='Russia'&&kind==='a10')return {...spec,label:name,...russiaRocketSupport};
 if(faction==='Russia'&&kind==='incendiary')return {...spec,label:name,...russiaAirSupport};
 if(faction==='Europe'&&Object.hasOwn(europeanAirSupport,kind))return {...spec,label:name,...europeanAirSupport[kind]};
 const description=definition.description.replace('布莱德利',name).replace('艾布拉姆斯',name).replace('F-4E',profile.key==='ru'?'苏-34':'阵风');
 const cannonSpeed=faction==='Europe'&&kind==='tank'?`主炮基础弹速提高 ${percent(passiveRules.leopardCannonSpeedMultiplier-1)}。`:'';
 return {...spec,label:name,description:description+cannonSpeed};
}

export function vehicleSnareSpeedMultiplier(vehicle,time){
 return time<(vehicle.tractionSlowUntil??-Infinity)?VEHICLE_PASSIVE_RULES.t90SlowSpeedMultiplier:1;
}

export function abramsReactiveArmorActive(vehicle){
 return vehicle.kind==='tank'&&vehicle.supportFaction==='us'&&vehicle.maxHp>0&&vehicle.hp>=vehicle.maxHp*VEHICLE_PASSIVE_RULES.abramsReactiveArmorHealthThreshold;
}

export function tankCriticalHealthActive(vehicle){
 return vehicle.kind==='tank'&&vehicle.hp>0&&vehicle.hp<vehicle.maxHp*VEHICLE_PASSIVE_RULES.tankCriticalHealthFraction;
}

function tankHighHealthActive(vehicle){
 return vehicle.kind==='tank'&&vehicle.maxHp>0&&vehicle.hp>vehicle.maxHp*VEHICLE_PASSIVE_RULES.tankHighHealthFraction;
}

export function ironSteadyShotActive(vehicle){
 return vehicle.supportFaction===BANNER.KEY&&tankHighHealthActive(vehicle)&&!vehicle.moving;
}

export function ironSalvageEligible(vehicle){
 return vehicle.supportFaction===BANNER.KEY&&tankCriticalHealthActive(vehicle);
}

export function abramsEscortActive(vehicle){
 return vehicle.supportFaction==='us'&&!vehicle.destroyed&&!['death','wounded','ride'].includes(vehicle.state)&&tankHighHealthActive(vehicle);
}

export function leopardCriticalArmorActive(vehicle){
 return vehicle.supportFaction==='eu'&&tankCriticalHealthActive(vehicle);
}

export function leopardHighHealthRangeActive(vehicle){
 return vehicle.supportFaction==='eu'&&tankHighHealthActive(vehicle);
}

export function leopardCalibrationReady(vehicle){
 return leopardHighHealthRangeActive(vehicle)&&
  (vehicle.leopardCalibrationTime??0)+1e-9>=VEHICLE_PASSIVE_RULES.leopardCalibrationSeconds;
}

function leopardResilientChassisActive(game,vehicle){
 return !game.usesLegacyFactions&&leopardCriticalArmorActive(vehicle);
}

export function leopardControlDurationMultiplier(game,vehicle){
 return leopardResilientChassisActive(game,vehicle)?VEHICLE_PASSIVE_RULES.leopardResilientChassisDurationMultiplier:1;
}

export function mitigateLeopardSlow(game,vehicle,speedMultiplier){
 if(speedMultiplier>=1||!leopardResilientChassisActive(game,vehicle))return speedMultiplier;
 return 1-(1-speedMultiplier)*VEHICLE_PASSIVE_RULES.leopardResilientChassisSlowStrengthMultiplier;
}

export function t90FlexibleTrackingActive(vehicle){
 return vehicle.supportFaction==='ru'&&tankHighHealthActive(vehicle);
}

export function t90TeamFireActive(vehicle){
 return vehicle.supportFaction==='ru'&&tankHighHealthActive(vehicle);
}

export function t90CloseDefenseActive(vehicle){
 return vehicle.supportFaction==='ru'&&tankCriticalHealthActive(vehicle);
}

export function t90CloseDefenseTarget(target,origin){
 return (target.kind==='human'||target.kind==='monster')&&Math.hypot(target.x-origin.x,target.z-origin.z)<=VEHICLE_PASSIVE_RULES.t90CloseDefenseRadius;
}

export function t90AlliedFireTargets(game,vehicle){
 const targets=new Set();
 if(game.usesLegacyFactions)return targets;
 for(const source of game.units){
  const mark=source.t90TeamFireMark;
  if(mark?.until>game.time&&source.id!==vehicle.id&&source.team===vehicle.team&&source.hp>0
    &&Math.hypot(source.x-vehicle.x,source.z-vehicle.z)<=VEHICLE_PASSIVE_RULES.t90TeamFireAllyRadius)targets.add(mark.targetId);
 }
 return targets;
}

export function t90VeteranStacks(vehicle){
 if(vehicle.kind!=='tank'||vehicle.supportFaction!=='ru')return 0;
 return Math.min(VEHICLE_PASSIVE_RULES.t90VeteranMaxStacks,Math.floor((vehicle.t90ConfirmedKills??0)/VEHICLE_PASSIVE_RULES.t90VeteranKillsPerStack));
}

