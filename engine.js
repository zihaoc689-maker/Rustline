import {addShelter,coverProtection} from './field-debris.js';
import {population,pace} from './match-options.js';
import {newRecord,observeEvent,recordImpact,resolveCombat,sampleField} from './field-record.js';
import {directFront,maneuver,doctrine,safeDuty} from './front-director.js';
import {updateSquadOrders} from './platoons.js';
import {damageModule,driveFactor,isPrimary,moduleSight,advanceCookoffs,prepareCookoff} from './armor-systems.js';
import {chooseStance,updateStance,seekCover,pressInfantry,infantryPace} from './infantry-pressure.js';
import {sharedSpotted,hasSharedSight,resetRecon,spotProjectileHit} from './air-recon.js';
import {initVeterancy,enrollVeteran,experienceOwner,recordVeteranKill,bonuses,rankOf,isAce,veteranSurvival,retreatThreshold} from './veterancy.js';
import {initializeScene,updateSceneClock,damageStructure,disturbScene,ruinCover,soilSpeed,tickScenery} from './scene-state.js';
import {initFieldEffects,tickFieldEffects,recordArmorMark,recordFieldEvent,recordCoverMark} from './field-effects.js';
import {dutyCredit,ammoSupplier,completeAmmoAssist,assignDuty,coalitionProtection,hasAmmunitionSupport,medicGoal,safeCrawlPoint,updateDuties} from './squad-roles.js';
import {containmentPost} from './frontline-control.js';
import {updateUltimates} from './ultimates.js';
import {groundProtection} from './ultimate-ground.js';
import {levSmokePort} from './leviathan-layout.js';
import {spaceTideMovement} from './tide-movement.js';
import {swarmAccuracy,swarmMarked,absorbAegis} from './ultimate-air.js';
import {applyVitality,facilityGoal,hasUpgrade,initializeOperations,offerGrowth,updateArmorBattle} from './operations.js';
import {BANNER,isBannerAssaultUnit,bannerGasSpeed,bannerVulnerable,bannerInMist,mistSight,mistCanSee,mistAim} from './banner-rules.js';
import {advanceBannerAssault,detonateBannerAssault,resetAssaultControl} from './banner-support.js';
import {WORLD,FACTIONS as LEGACY_FACTIONS,CATALOGS,clamp,distance} from './catalog.js';
import {initializeCanalRelay,updateCanalRelay,canalRelayGoal,canalRelayStop,planCanalConvoy,fallBackCanalConvoy,recheckCanalConvoy} from './canal-relay.js';
import {FACTIONS,DEFAULT_FACTIONS,defaultCoalitionFactions,normalizeFaction,normalizeFactionConfig} from './factions.js';
import {ABRAMS_PERK_RULES,abramsEscortActive,abramsReactiveArmorActive,allOutAttackMovementMultiplier,directWeaponDamageMultiplier,factionSupportDefinition,leopardCriticalArmorActive,mitigateLeopardSlow,tankCriticalHealthActive,vehicleSnareSpeedMultiplier,VEHICLE_PASSIVE_RULES} from './faction-support.js';
import {MAPS,battlefieldForMode,createBattlefieldCovers} from './battlefields.js';
import {ContactGrid} from './combat-grid.js';
import {routeGround,moveWithTerrain,groundVehicleEntrance,coverIndex,localWalls} from './terrain-navigation.js';
import {groundVehicleClearance,groundVehicleHull} from './ground-vehicle-collision.js';
import {advanceInfantryGait,advanceCrawlPose,infantryFiringPoint,attachGrenadePose,captureGrenadeRelease,THROW_POSE} from './infantry-silhouette.js';
import {ARMOR_CONFLICT_RULES,PLAYABLE_MODES,isReinforcementMode,normalizeMode} from './game-modes.js';
import {HEAVY_WEAPONS,WEAPONS} from './arsenal.js';
import {initializeLogistics,joinLogistics,advanceFieldCare,updateLogistics,requestLogistics} from './field-logistics.js';
import {awardDrone, SUPPORTS,initializeTacticalSupport,heavySupportCount,heavySupportLimit,awardKillPoints,awardDownPoints,requestTacticalSupport,updateTacticalSupport,deployPendingSupport,updateSupportCommander,absorbForcefield,BRADLEY_RULES} from './tactical-support.js';
import {TUNING,TOWER_DEFENSE_RULES,assessTacticalState,assignTacticalLane,selectLaneEnemy,laneAdvanceGoal,captureApproachGoal,pacificFlankGoal,towerDefensePost,selectTowerThreat,
 spacedInfantryAdvance,infantrySafeDestination,infantryRescueSafe,updateInfantryEvasion} from './tactics.js';
import {TOWER_FORTIFICATION,approachEnemyRearDefense,createRearDefenses,createTowerBarricade,unitBaseAnchor} from './fortifications.js';
import {GAU8_ARMOR_SPARK_SECONDS} from './air-support.js';
import {initializeFieldSupport,updateFieldSupport,updateSupportAI,resupplyAtStation,issueOrder,availableSupplyWeapons,changeSupplyWeapon} from './field-support.js';
import {updateFieldCoverAI,updateInfantryArmorShelter} from './cover-tactics.js';
import {armoredFiringPoint,recordWeaponShot,shotBlockedBy,spawnBullets,updateBullets,weaponSpread} from './ballistics.js';
import {BATTLE_RULES,COALITION_FACTIONS,COALITION_INFANTRY_CAP,SIMULATION_STEP_SECONDS,deploymentPosition} from './battle-rules.js';
import {creditT90VeteranProgress,tryLeopardEmergencyRepair,initializeTank,updateTank,resetTankRally,TANK_RULES} from './tank-support.js';
import {updateNuclearStrike,cancelNuclearStrike} from './nuclear-support.js';
import {PACIFIC_SUPPORT_RULES,advanceTransportPath,advanceTransportLeg,pacificSmokeMovementMultiplier} from './pacific-support.js';
import {initializeMissileSmoke,updateMissileSmoke} from './missile-smoke.js';
import {burningArmorSpeedMultiplier,clearIncendiaryFire,thermobaricDisabled} from './incendiary-support.js';
import {SIEGE_RULES,advanceSiege,updateSiegeRole,recordSiegeDamage,interruptSiege} from './horde-siege.js';
import {HORDE_RULES,HORDE_BOSS_RULES,MONSTER_VARIANTS,SIGNAL_TOWER_RULES,isHordeBoss,monsterProfile,monsterHealthMultiplier,initializeMonsterHorde,updateMonsterHorde,updateHordeBoss,monsterCount,closeMonsterSpawn,damageSignalTower} from './monster-horde.js';
import {ZTZ100_PASSIVES,ztz100ImpactSpeedActive} from './ztz100-passives.js';
import {planBreach,imminentBreachTask,updateBreachInfantry} from './breakthrough-ai.js';
import {BREACH_RULES} from './game-modes.js';
import {initBreakthrough,workBreach,advanceBreakthrough,checkBreachVictory,reinforceBreach,breachSeats,routeBreachTruck,breachDeployment,breachNotice} from './breakthrough.js';
import {grantExperience} from './veterancy.js';
import {BattleReport} from './battle-report.js';
import {advanceTraining,trainingControl,beginDrill} from './training-drills.js';
import {initializeTrainingRange,recordTrainingDamage} from './training-range.js';
export {CATALOGS,WEAPONS,FACTIONS,MAPS,PLAYABLE_MODES,PLAYABLE_MODES as MODES,WORLD};
export const ARMOR_WRECK_DURATION=BRADLEY_RULES.WRECK_SECONDS;
export const ARMOR_WRECK_EFFECT_DURATION=16;
const ARMOR_DAMAGE_SMOKE_SECONDS=2.45;
export const INFANTRY_CORPSE_DURATION=36;
const MONSTER_CORPSE_DURATION=18;
export const REMAINS_FADE_SECONDS=4;
export const corpseDuration=u=>u.kind==='monster'?MONSTER_CORPSE_DURATION:INFANTRY_CORPSE_DURATION;
export const remainsOpacity=(age,duration)=>clamp((duration-age)/REMAINS_FADE_SECONDS,0,1);

const TAU=Math.PI*2;
const living=u=>u.hp>0&&u.state!=='death'&&u.state!=='ride';
const healthy=u=>living(u)&&u.state!=='wounded';
const armored=u=>u?.kind==='tank'||u?.vehicleKind==='bradley';
const factionProfile=faction=>Object.hasOwn(FACTIONS,faction)?FACTIONS[faction]:Object.hasOwn(LEGACY_FACTIONS,faction)?LEGACY_FACTIONS[faction]:undefined;
function infantryMaxHealth(faction,legacyFactions){
 const base=(factionProfile(faction)?.hp??100)*BATTLE_RULES.HEALTH_MULTIPLIER;
 return legacyFactions?base:Math.round(base*BATTLE_RULES.INFANTRY_HEALTH_MULTIPLIER);
}
const depthMoveMultiplier=u=>u.kind==='human'?(factionProfile(u.faction)?.depthMoveMultiplier??1):1;
const infantryWeapons=Object.keys(WEAPONS).filter(key=>!WEAPONS[key].supportOnly&&!WEAPONS[key].melee&&key!=='PK');
const sq=n=>n*n;
const normalize=(x,z)=>{const d=Math.hypot(x,z);return d>.0001?{x:x/d,z:z/d}:{x:0,z:0};};
const rectContains=(x,z,c,r=0)=>Math.abs(x-c.x)<c.w/2+r&&Math.abs(z-c.z)<c.d/2+r;

import {rayBox} from './structure-occlusion.js';
export {rayBox};
function rayCircle(x,z,dx,dz,u,r){const px=u.x-x,pz=u.z-z,along=px*dx+pz*dz;if(along<0)return Infinity;const dd=px*px+pz*pz-along*along;if(dd>r*r)return Infinity;return Math.max(0,along-Math.sqrt(r*r-dd));}

function attackerVehicleId(attacker){
 return attacker?.supportVehicleId??(attacker?.kind==='tank'?attacker.id:undefined);
}

export class Game {
 #legacyFactions;
 #coverOccupants=null;
 #coverIndex=null;
 #opponents=null;
 #sectors=null;
 #blast=null;
 #survey=null;
 #casualties=null;
 #aid=null;
 constructor(config={}, {legacyFactions=false}={}){this.#legacyFactions=legacyFactions;this.restart(config);}
 random(){let s=this.rng|0;s^=s<<13;s^=s>>>17;s^=s<<5;this.rng=s;return (s>>>0)/4294967296;}
 rand(a,b){return a+this.random()*(b-a);}
 pick(list){return list[Math.floor(this.random()*list.length)];}
 get player(){const u=this.findControllable(this.playerId);return u&&u.hp>0&&u.state!=='death'?u:undefined;}
 get time(){return this.state.time;}
 get usesLegacyFactions(){return this.#legacyFactions;}
 get coalitionFactions(){return this.coalition?this.config.coalitionLanes??defaultCoalitionFactions(this.config.playerFaction):COALITION_FACTIONS;}
 get winner(){return this.state.winner;}
 get trolleys(){return this.vehicles;}
 get projectiles(){return this.grenades;}
 restart(config={}){
  const defaults=this.#legacyFactions?{leftFaction:'Normal',rightFaction:'Stalker'}:DEFAULT_FACTIONS;
  this.config={map:1,mode:'Battle',ultimateMode:'faction',...defaults,playerTeam:0,weapon:'AK',seed:Date.now(),...this.config,...config};
  if(Object.hasOwn(config,'playerFaction')&&!Object.hasOwn(config,'playerLane'))delete this.config.playerLane;
  this.config.training=config.training===true;
  this.config.mode=this.config.training?'Battle':normalizeMode(this.config.mode);
  if(this.#legacyFactions){
   for(const side of ['leftFaction','rightFaction'])if(!Object.hasOwn(FACTIONS,this.config[side])&&!Object.hasOwn(LEGACY_FACTIONS,this.config[side]))this.config[side]=defaults[side];
  }else this.config=normalizeFactionConfig(this.config);
  this.coalition=!this.#legacyFactions&&this.config.mode==='Monster';
  this.config.playerTeam=this.coalition||this.config.training?0:[0,1,'0','1'].includes(this.config.playerTeam)?Number(this.config.playerTeam):-1;
  this.rng=(Number(this.config.seed)||123456789)|0;this.id=0;this.playerId=null;this.spectating=false;this.accumulator=0;this.previousInput={};this.lastKeys=new Set();
  const battlefieldMode=this.config.mode==='Monster'&&!this.coalition?'Battle':this.config.mode;
  this.map=battlefieldForMode(battlefieldMode,this.config.map);
  this.config.map=this.map.id;
  this.width=this.map.width;this.depth=this.map.depth;this.bounds={width:this.width,depth:this.depth};
  this.units=[];this.remains=[];this.remainsRevision=0;this.covers=[];this.grenades=[];this.bullets=[];this.traces=[];this.effects=[];this.abramsSmokeZones=[];this.vehicles=[];this.armorWrecks=[];this.events=[];this.drops=[];this.laneSerial=[0,0];this._navigationGraphs=new Map();this.navigationStats={queries:0,builds:0,hits:0};
  const mode=this.config.mode,reinforcement=isReinforcementMode(mode);
  const reserves=reinforcement?BATTLE_RULES.BATTLE_RESERVES:BATTLE_RULES.RESERVES;
  this.state={time:0,winner:null,paused:false,mode:this.config.mode,score:[0,0],reserves:[reserves,reserves],capture:0,captureOwner:null,waves:0,humanTeam:Number(this.config.playerTeam)===1?1:0,monsterTeam:Number(this.config.playerTeam)===1?0:1,nextMonster:10,nextVehicle:[pace(this,8),pace(this,8)],kills:[0,0],message:'战斗开始',started:true};
  if(mode==='Breakthrough')initBreakthrough(this);
  this.front=!this.usesLegacyFactions&&!this.config.training&&['ArmorConflict','Breakthrough','Monster'].includes(mode)&&this.config.fieldCommand!==false?
   {record:newRecord(),cookoffs:[],groups:[[],[],[],[],[]],selection:[],formation:0}:null;
  this.roundStats=new BattleReport();
  initVeterancy(this);
  resetRecon(this);
  this.training=null;
  initializeTacticalSupport(this);
  initializeMissileSmoke(this);
  this.nuclearCraters=[];
  this.objective={x:this.width/2,z:this.depth/2,r:155,progress:0,owner:null};
  this.covers.push(...createBattlefieldCovers(this.map));
  createRearDefenses(this);
  initializeCanalRelay(this);
  initializeOperations(this);
  initFieldEffects(this);
  initializeScene(this);
  const n=this.state.breakthrough?BREACH_RULES.INITIAL:mode==='ArmorConflict'?ARMOR_CONFLICT_RULES.INITIAL_INFANTRY:BATTLE_RULES.INITIAL[reinforcement?'Battle':mode];
  if(this.config.training){
   initializeTrainingRange(this);
   initializeFieldSupport(this);
   this.events.push({type:'start',mode});return this;
  }
  if(this.coalition){
   this.state.coalitionVehicleAt=Object.fromEntries(this.coalitionFactions.map(faction=>[faction,pace(this,8)]));
   for(const faction of this.coalitionFactions){
    const base=this.coalitionBase(faction);
    for(let i=0;i<population(this);i++)this.spawnUnit(0,{faction,x:base.x+260+Math.floor(i/6)*54,z:base.z+(i%6-2.5)*112});
   }
   initializeMonsterHorde(this);
   createTowerBarricade(this);
  }else for(let team=0;team<2;team++){
   const count=mode==='Monster'&&team===this.state.monsterTeam?BATTLE_RULES.MONSTER_INITIAL:n;
   for(let i=0;i<count;i++)this.spawnUnit(team,{kind:mode==='Monster'&&team===this.state.monsterTeam?'monster':'human',...(this.state.breakthrough?breachDeployment(this,team,i):deploymentPosition(team,i,count,this.width,this.depth)),...(this.state.breakthrough&&!team&&i<2?{supportRole:'heavy',weapon:i?'HeavyRPG':'HeavyFlamethrower'}:{}),player:false});
  }
  initializeLogistics(this);
  if(mode==='ArmorConflict')this.#deployOpeningTanks();
  const pTeam=Number(this.config.playerTeam);
  if(pTeam===0||pTeam===1){const candidates=this.units.filter(u=>this.canControl(u)&&u.kind==='human');if(candidates.length){const u=candidates[Math.floor(candidates.length/2)];this.control(u);if(u.faction!=='Bandit'&&WEAPONS[this.config.weapon]&&!WEAPONS[this.config.weapon].melee&&!WEAPONS[this.config.weapon].supportOnly)this.equip(u,this.config.weapon);}}
  initializeFieldSupport(this);
  this.events.push({type:'start',mode});return this;
 }
 #deployOpeningTanks(){
  const {INITIAL_TANKS,OPENING_TANK_FRONT_CLEARANCE}=ARMOR_CONFLICT_RULES;
  for(const rear of this.rearDefenses){
   const {team,facing,frontX}=rear;
   const name=factionSupportDefinition(this,team,'tank',SUPPORTS.tank).label;
   const barricadeFront=this.covers.reduce((front,cover)=>cover.coverGroup===rear.coverGroup&&cover.type==='sandbag'
    ?Math.max(front,cover.x*facing+cover.w/2):front,frontX*facing);
   const x=(barricadeFront+OPENING_TANK_FRONT_CLEARANCE)*facing,targetX=this.width*(team===0?.40:.60);
   for(let i=0;i<INITIAL_TANKS;i++){
    const z=this.map.openingTankLanes?.[i]??this.depth*(i+1)/(INITIAL_TANKS+1);
    const tank=this.spawnUnit(team,{kind:'tank',x,z,targetX,targetZ:z});
    tank.name=name;
   }
  }
 }
 faction(team){return team===0?(this.coalition?this.config.playerFaction:this.config.leftFaction):this.config.rightFaction;}
 coalitionBase(faction){return this.coalition?this.map.coalitionBases[this.coalitionFactions.indexOf(faction)]:undefined;}
 coalitionCount(faction){return this.units.filter(u=>u.team===0&&u.kind==='human'&&!u.ultimateId&&u.supportRole!=='runner'&&u.ownerFaction===faction&&u.hp>0).length;}
 monsterCount(){return monsterCount(this);}
 armorConflictInfantryCount(team){
  let count=0;
  for(const u of this.units)if(u.team===team&&u.kind==='human'&&!u.ultimateId&&u.supportRole!=='runner'&&u.hp>0&&u.state!=='death')count++;
  return count;
 }
 randomWeapon(faction){
  const roll=this.random();
  const profile=Object.hasOwn(FACTIONS,faction)?FACTIONS[faction]:null;
  if(profile){
   const {preferences,preferenceChance}=profile;
   if(roll<preferences.length*preferenceChance)return preferences[Math.floor(roll/preferenceChance)];
   return this.pick(infantryWeapons.filter(key=>!preferences.includes(key)));
  }
  if(faction==='Bandit')return 'Blade';
  if(faction==='Hanza'&&roll<.4)return 'Varlet';
  if(faction==='Fascist'){if(roll<.25)return 'USAS12';if(roll<.5)return 'M240';return this.pick(infantryWeapons.filter(k=>k!=='USAS12'&&k!=='M240'));}
  return this.pick(faction==='Hanza'?infantryWeapons.filter(k=>k!=='Varlet'):infantryWeapons);
 }
 spawnUnit(team,options={}){
  const tank=options.kind==='tank'||options.supportRole==='tank',heavy=options.supportRole==='heavy',kind=tank?'tank':heavy?'human':options.kind||'human';
  const teamFaction=this.faction(team),faction=this.#legacyFactions
   ?tank||heavy?'Normal':factionProfile(options.faction)?options.faction:teamFaction
   :kind==='monster'?'Monster':normalizeFaction(options.ownerFaction??options.faction,teamFaction);
  const f=factionProfile(faction);
  const weapon=tank?'AbramsCannon':heavy?(HEAVY_WEAPONS.includes(options.weapon)?options.weapon:'Gatling'):
   kind==='monster'?'MonsterBlade':faction==='Bandit'?'Blade':WEAPONS[options.weapon]&&!WEAPONS[options.weapon].supportOnly?options.weapon:this.randomWeapon(faction);
  const monsterVariant=this.coalition&&kind==='monster'?(Object.hasOwn(MONSTER_VARIANTS,options.monsterVariant)?options.monsterVariant:'walker'):null;
  const variant=MONSTER_VARIANTS[monsterVariant];
  const monsterHealth=variant&&!variant.boss?monsterHealthMultiplier(this.time):1;
  const maxHp=tank?TANK_RULES.HEALTH:heavy?(faction===BANNER.FACTION?BANNER.HEAVY_HP:1200):variant?variant.hp*monsterHealth:
   kind==='human'?infantryMaxHealth(faction,this.#legacyFactions):(kind==='monster'?500:f.hp)*BATTLE_RULES.HEALTH_MULTIPLIER;
  const u={id:++this.id,x:options.x??(team?this.width-100:100),z:options.z??this.rand(100,this.depth-100),h:0,facing:team?-1:1,kind,faction,weapon,hp:maxHp,maxHp,team,state:'idle',anim:'idle',animTime:0,ammo:0,magSize:0,cooldown:this.rand(.1,.65),reloadTime:0,downTime:0,bleedTime:0,grenades:kind==='monster'||faction==='Bandit'?0:faction==='Stalker'?3:1,medkits:kind==='monster'?0:faction==='Communist'?Infinity:2,action:null,actionTime:0,velocity:{x:0,z:0,h:0},radius:kind==='monster'?25:18,targetId:null,think:0,strafe:this.rand(-1,1),grenadeCooldown:this.rand(4,12),rushCooldown:0,rushTime:0,shield:weapon==='RiotSMG',mounted:null,invulnerable:false,player:false,deadTime:0,crouched:false,aimX:(options.x??(team?this.width-100:100))+(team?-300:300),aimZ:options.z??this.depth/2,moving:false,body:this.pick([0,1,2]),variation:Math.floor(this.random()*4)};
  if(heavy){u.supportRole='heavy';u.armor=.6;u.grenades=0;u.medkits=1;}
  if(variant){
   u.monsterVariant=monsterVariant;u.radius=variant.radius;
   if(variant.boss){u.bossPhase=1;u.bossAttackWindup=0;}
   else u.monsterHealthMultiplier=monsterHealth;
  }
  if(this.coalition&&team===0)u.ownerFaction=faction;
  if(tank){initializeTank(this,u,options);u.faction=faction;}
  enrollVeteran(this,u);
  if(options.reinforcement)assignDuty(this,u);
  if(this.state.growth)applyVitality(this,u);
  assignTacticalLane(this,u);u.aimX=u.x+(team?-300:300);u.aimZ=u.z;this.equip(u,weapon);this.units.push(u);this.resolveCover(u,0,0);if(options.player)this.control(u);return u;
 }
 magazineCapacity(u,key=u.mounted?'PK':u.weapon){
  const weapon=WEAPONS[key];
  const factionMultiplier=u.faction==='Fascist'?2:1;
  if(key==='PK')return (u.mounted?BATTLE_RULES.FIXED_PK_MAGAZINE:BATTLE_RULES.PK_MAGAZINE)*factionMultiplier;
  const infantryMultiplier=!weapon.supportOnly||key==='Gatling'?BATTLE_RULES.INFANTRY_MAGAZINE_MULTIPLIER:1;
  return weapon.mag*infantryMultiplier*factionMultiplier;
 }
 equip(u,weapon){
  const heavy=u.supportRole==='heavy';
  if(heavy&&!HEAVY_WEAPONS.includes(weapon))weapon='Gatling';
  if(u.kind==='tank')weapon='AbramsCannon';
  if(u.kind==='monster')weapon='MonsterBlade';
  if(u.faction==='Bandit'&&!heavy)weapon='Blade';
  if(!WEAPONS[weapon]||WEAPONS[weapon].heavyOnly&&!heavy)weapon='AK';
  u.weapon=weapon;u.magSize=this.magazineCapacity(u,weapon);u.ammo=u.magSize;u.shield=!!WEAPONS[weapon].shield;u.reloadTime=0;u.shotSpread=null;
 }
 relinquishUnit(u){
  if(!u)return;
  u.player=false;
  if(isBannerAssaultUnit(u))resetAssaultControl(u);
  if(u.kind==='tank')resetTankRally(this,u);
  if(u.persistentArmor){u.order=null;u.roamPlan=null;u.deployTarget=null;}
 }
 isDeployedArmor(u){return u?.vehicleKind==='bradley'&&u.persistentArmor===true&&u.deploymentComplete===true;}
 findControllable(id){if(id==null)return undefined;return this.units.find(u=>u.id===id)??this.supports.find(u=>u.id===id&&(u.bannerTruck||this.isDeployedArmor(u)));}
 control(u){
  if(!u||!healthy(u)||(isBannerAssaultUnit(u)||!['human','tank'].includes(u.kind))&&!this.canControl(u))return false;
  const old=this.player;if(old!==u)this.relinquishUnit(old);
  if(old?.state==='player')old.state='idle';
  if(this.front&&old!==u){u.order=null;delete u.orderQueue;delete u.prone;delete u.sprinting;}
  u.player=true;this.playerId=u.id;this.spectating=false;
  if(this.training)trainingControl(this,u);
  if(isBannerAssaultUnit(u)){if(old!==u)resetAssaultControl(u);return true;}
  if(u.kind==='tank')u.deploymentComplete=true;
  if(this.isDeployedArmor(u)){u.order=null;u.roamPlan=null;u.deployTarget=null;return true;}
  if(u.kind==='human'&&!u.supportRole&&u.faction!=='Bandit'&&!u.playerHealthBoosted&&(u.growthApplied||u.maxHp===infantryMaxHealth(u.faction,this.#legacyFactions))){
   const bonus=BATTLE_RULES.PLAYER_HEALTH_BONUS*(u.growthApplied?1.2:1);u.maxHp+=bonus;u.hp=Math.min(u.maxHp,u.hp+bonus);u.playerHealthBoosted=true;
  }
  return true;
 }
 canControl(u){return !!u&&healthy(u)&&(isBannerAssaultUnit(u)
  ?!u.spentCharge&&!u.destroyed&&!u.pounce&&this.findControllable(u.id)===u
  :['human','tank'].includes(u.kind)||this.isDeployedArmor(u)&&this.supports.includes(u))&&
  (this.coalition?u.team===0&&u.ownerFaction===this.config.playerFaction:Number(this.config.playerTeam)<0||u.team===Number(this.config.playerTeam));}
 takeControl(id){const u=typeof id==='object'?id:this.findControllable(id);if(!this.canControl(u))return false;if(Number(this.config.playerTeam)<0){this.config.playerTeam=u.team;joinLogistics(this,u.team);}return this.control(u);}
 spectate(){this.relinquishUnit(this.player);this.playerId=null;this.spectating=true;}
 setAnim(u,anim){if(u.kind==='tank'&&anim==='victory')anim='idle';if(u.anim!==anim){u.anim=anim;u.animTime=0;}}
 emit(type,data={}){if(type==='droneDown')awardDrone(this,data);observeEvent(this,type,data);this.events.push({type,time:this.state.time,...data});if(this.events.length>300)this.events.splice(0,this.events.length-300);}
 effect(type,u,extra={}){disturbScene(this,type,u,extra);recordFieldEvent(this,type,u,extra);this.effects.push({type,x:u.x,z:u.z,h:u.h||0,life:type==='explosion'?.65:.35,...(u.ace?{ace:true}:{}),...extra});}
 #emitArmorDamageSmoke(vehicle){
  const health=vehicle.hp/vehicle.maxHp;
  if(!living(vehicle)||!Number.isFinite(health)||health>=.35||vehicle.damageSmokeAt>this.time+1e-8)return;
  const severe=health<.18;
  vehicle.damageSmokeAt=this.time+(severe?.25:.34);
  // Record the exhaust position once. The renderer only drifts this puff as it ages.
  const hull=groundVehicleHull(vehicle),facing=vehicle.direction||(vehicle.team?-1:1);
  const seed=(vehicle.id*37+Math.round(this.time*60)*13)%97;
  const ventOffset=severe&&seed%2===0?.18:.34;
  const x=hull?(hull.minX+hull.maxX)/2-facing*(hull.maxX-hull.minX)*ventOffset:
   vehicle.x-facing*(vehicle.kind==='tank'?110:85);
  const h=hull?hull.minH+hull.height*.83:(vehicle.h??0)+45;
  this.effect('armorDamageSmoke',vehicle.ultimateKind==='leviathan'?levSmokePort(vehicle,severe,seed):{x,z:vehicle.z+seed%7-3,h},{
   sourceId:vehicle.id,seed,life:ARMOR_DAMAGE_SMOKE_SECONDS,duration:ARMOR_DAMAGE_SMOKE_SECONDS,
  });
 }
 combatants(){return this.units.concat(this.supports.filter(s=>s.vehicleKind==='bradley'&&living(s)));}
 /** Restrict automatic acquisition of a unit within its friendly smoke cloud. */
 aiCanAcquire(observer,target,range=Infinity,separation=distance(observer,target)){
  if(swarmMarked(this,observer.team,target))range*=1.25;
  if(separation>moduleSight(observer,range))return false;
  if(observer.bannerGas&&!mistCanSee(this,observer,target,separation))return false;
  if(separation>range||observer.kind!=='monster'&&separation>this.sightLimit&&!sharedSpotted(this,observer.team,target))return false;
  if(this.state.breakthrough&&separation>165&&this.abramsSmokeZones.some(zone=>zone.infantry&&zone.team===target.team&&zone.team!==observer.team&&this.time<zone.endsAt&&distance(zone,target)<=zone.radius))return false;
  if(!this.abramsSmokeZones.length||!this.abramsSmokeZones.some(zone=>zone.team===target.team&&zone.team!==observer.team
   &&this.time<zone.endsAt&&distance(zone,target)<=zone.radius))return true;
  const weapon=WEAPONS[observer.mounted?'PK':observer.weapon];
  const baseRange=Number.isFinite(range)?range:weapon?.melee
   ?monsterProfile(observer)?.meleeRange??100
   :weapon?.range??WEAPONS.AK.range;
  return separation<=baseRange*ABRAMS_PERK_RULES.SMOKE_ACQUISITION_MULTIPLIER;
 }
 // The tick-local lists preserve stable target ordering. Only the unit AI
 // pass uses them; callers outside that pass see the up-to-date full roster.
 opponentsOf(u){return this.#opponents?.[u.team]??this.combatants();}
 nearbyAllies(u,range){
  // The reverse contact list has the friendly units, including the
  // positions of troops that already moved earlier this tick.
  if(!this.#opponents||this.#opponents[1-u.team]?.length<44)return this.units;
  const team=1-u.team,grids=this.#sectors??=[];
  return (grids[team]??=new ContactGrid(this.#opponents[team])).query(u,range);
 }
 blastCandidates(point,radius,overhead=false){
  if(!this.#blast||!this.front||this.units.length<70||!Number.isFinite(radius)||radius>1050)return this.combatants();
  // Only between movement and the end of the support pass. Blast impulses
  // change velocity, not x/z. Mobile IFVs are appended from their current
  // poses, and the original order of victims is retained for seeded rolls.
  if(this.#blast.count!==this.units.length||this.#blast.list!==this.units){
   this.#blast={count:this.units.length,list:this.units,grid:new ContactGrid(this.units)};
  }
  const reach=radius+(overhead?650:330);
  const result=this.#blast.grid.query(point,reach).slice();
  for(const u of this.supports)if(u.vehicleKind==='bradley'&&living(u))result.push(u);
  return result;
 }
 localOpponents(u,range){
  const roster=this.opponentsOf(u);
  if(!this.#opponents||!(range<=1500)||roster.length<48)return roster;
  const grids=this.#sectors??=[];
  const lookup=grids[u.team]??=new ContactGrid(roster);
  return lookup.query(u,range);
 }
 nearestEnemy(u,max=Infinity){
  if(u.bannerGas)max=Math.min(max,mistSight(this,u));
  const baseRange=max,linked=!!this.state.ultimates?.some(a=>a.kind==='swarm'&&a.team===u.team);
  if(linked)max*=1.25;
  const recon=u.kind!=='monster'&&max>this.sightLimit&&hasSharedSight(this,u.team);
  if(!recon&&u.kind!=='monster')max=Math.min(max,this.sightLimit);
  if(!(max>0))return null;
  let best=null,downed=null,dd=max*max,downDistance=dd;
  const smoke=this.abramsSmokeZones.length&&this.abramsSmokeZones.some(zone=>this.time<zone.endsAt);
  const meleeOnly=!u.mounted&&WEAPONS[u.weapon]?.melee&&!monsterProfile(u)?.damagesArmor;
  const roster=this.localOpponents(u,max),x=u.x,z=u.z;
  for(let i=0;i<roster.length;i++){
   const e=roster[i],wounded=e.state==='wounded';
   const dx=e.x-x,dz=e.z-z,squared=dx*dx+dz*dz;
   if(!(squared<(wounded?downDistance:dd))||e.team===u.team||!living(e)||e.h>80||meleeOnly&&armored(e))continue;
   if((linked||smoke||recon)&&!this.aiCanAcquire(u,e,linked?baseRange:max,Math.sqrt(squared)))continue;
   if(wounded){downed=e;downDistance=squared;}
   else{best=e;dd=squared;}
  }
  return best||downed;
 }
 tryAbramsSmoke(tank,previousHp){
  if(this.usesLegacyFactions||this.state.paused||this.state.winner!==null||tank.kind!=='tank'||tank.supportFaction!=='us')return;
  const threshold=tank.maxHp*VEHICLE_PASSIVE_RULES.tankCriticalHealthFraction;
  if(previousHp<threshold||!tankCriticalHealthActive(tank)||this.time<(tank.abramsSmokeReadyAt??-Infinity))return;
  const {x,z,team,id:sourceId}=tank,startedAt=this.time,endsAt=startedAt+ABRAMS_PERK_RULES.SMOKE_SECONDS;
  const visualEndsAt=endsAt+ABRAMS_PERK_RULES.SMOKE_FADE_SECONDS;
  const zone={x,z,team,sourceId,startedAt,endsAt,visualEndsAt,radius:ABRAMS_PERK_RULES.SMOKE_RADIUS};
  this.abramsSmokeZones.push(zone);
  tank.abramsSmokeUntil=endsAt;
  tank.abramsSmokeReadyAt=startedAt+ABRAMS_PERK_RULES.SMOKE_COOLDOWN;
  this.emit('abramsSmoke',{...zone});
 }
 canFireOver(u,cover,aim){
  if(cover.terrainSolid)return false;
  if(u.covering?.coverId===cover.id&&distance(u,u.covering)<12&&(aim.x-u.x)*-u.covering.side>0)return true;
  return !!(u.mounted?.fireClearance&&cover.rearDefense&&cover.team===u.team&&cover.coverGroup===u.mounted.coverGroup&&(aim.x-u.x)*(u.mounted.facing||(u.team?-1:1))>0);}
 blocksCoverFor(c,team){
  if(c.terrainSolid)return true;
  if(c.type==='pk'||Number.isFinite(c.hp)&&c.hp<=0||c.rearDefense&&c.type==='sandbag'&&c.team===team)return false;
  if(!c.rearDefense&&c.team==null&&(c.type==='crate'||c.type==='sandbag')){
   const occupants=this.#coverOccupants?this.#coverOccupants.get(c.id):this.units;
   if(!occupants)return false;
   for(const u of occupants){
    if(u.covering?.coverId===c.id&&u.kind==='human'&&healthy(u)&&distance(u,u.covering)<=12)return true;
   }
   return false;
  }
  return true;
 }
 blocksBulletFor(c,team){return c.blocksProjectiles!==false&&this.blocksCoverFor(c,team);}
 lineBlocked(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
  if(d<=22)return false;
  const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),top=Math.min(a.z,b.z),bottom=Math.max(a.z,b.z);
  const index=this.#coverIndex;
  if(index?.list===this.covers&&index.shape.length===this.covers.length){
   for(const s of index.shape){
    if(s.right<left||s.left>right||s.bottom<top||s.top>bottom)continue;
    const c=s.object;
    if(shotBlockedBy(this,a,b,dx/d,dz/d,d,c)&&this.blocksBulletFor(c,a.team)&&!this.canFireOver(a,c,b))return true;
   }
   return false;
  }
  return this.covers.some(c=>c.x+c.w/2>=left&&c.x-c.w/2<=right&&c.z+c.d/2>=top&&c.z-c.d/2<=bottom
   &&shotBlockedBy(this,a,b,dx/d,dz/d,d,c)&&this.blocksBulletFor(c,a.team)&&!this.canFireOver(a,c,b));
 }
 moveSpeed(u,run=false){
  const gas=bannerGasSpeed(u,this.time);
  if(u.supportRole==='runner')return BANNER.runners.speed*gas*soilSpeed(this,u);
  if(u.kind==='monster'){
   const profile=monsterProfile(u);
   const pace=profile?.boss?(u.bossEnraged?HORDE_BOSS_RULES.ENRAGE_SPEED:1):this.state.horde?HORDE_RULES.ADVANCE_SPEED:1;
   return (profile?.speed??78)*TUNING.MOVEMENT_MULTIPLIER*pace*(this.time<(u.rushUntil??0)?SIEGE_RULES.RUSH_SPEED:1)*soilSpeed(this,u)*gas;
  }
  const offenseBoost=allOutAttackMovementMultiplier(u,this.time)*gas;
  const smokeBoost=pacificSmokeMovementMultiplier(this,u)*soilSpeed(this,u)*bonuses(u).speed;
  if(u.kind==='tank'){
   let criticalBoost=!this.usesLegacyFactions&&u.supportFaction==='us'&&tankCriticalHealthActive(u)
    ?VEHICLE_PASSIVE_RULES.abramsCriticalMoveSpeedMultiplier:1;
   if(!this.usesLegacyFactions&&ztz100ImpactSpeedActive(u,this.time))criticalBoost*=ZTZ100_PASSIVES.IMPACT_SPEED_MULTIPLIER;
   if(u.supportFaction===BANNER.KEY&&tankCriticalHealthActive(u))criticalBoost*=1.15;
   const burning=mitigateLeopardSlow(this,u,burningArmorSpeedMultiplier(u));
   const traction=mitigateLeopardSlow(this,u,vehicleSnareSpeedMultiplier(u,this.time));
   return TANK_RULES.SPEED*driveFactor(u,this.time)*(u.speedMultiplier??1)*criticalBoost*burning*traction*offenseBoost*smokeBoost;
  }
  return infantryPace(u)*((u.crouched?9:20)+(u.faction===BANNER.FACTION&&(u.crouched||u.supportRole)?0:factionProfile(u.faction)?.move||0))*9*TUNING.MOVEMENT_MULTIPLIER*(u.supportRole==='heavy'?.75:1)*offenseBoost*smokeBoost;
 }
 resolveCover(u,dx,dz,turningHull=false){
  const footprint=groundVehicleClearance(u);
  const margin=turningHull&&footprint?{x:footprint.x,z:footprint.z}:footprint;
  const nearby=footprint?this.covers:localWalls(this.#coverIndex,this,u,dx,dz);
  const position=moveWithTerrain(this,u,dx,dz,margin,nearby);u.x=position.x;u.z=position.z;
  if(this.training)u.z=clamp(u.z,140,this.depth-100);
  if(footprint||u.h>90)return;
  // A push can cross a bin edge. Resolve the uncommon overlap in full map order.
  if(nearby!==this.covers){
   let contact=false;
   for(const c of nearby)if(rectContains(u.x,u.z,c,u.radius)&&this.blocksCoverFor(c,u.team)){contact=true;break;}
   if(!contact)return;
  }
  for(const c of this.covers){if(!rectContains(u.x,u.z,c,u.radius)||!this.blocksCoverFor(c,u.team))continue;const left=c.x-c.w/2-u.radius,right=c.x+c.w/2+u.radius,top=c.z-c.d/2-u.radius,bottom=c.z+c.d/2+u.radius;const q=[[Math.abs(u.x-left),'x',left],[Math.abs(u.x-right),'x',right],[Math.abs(u.z-top),'z',top],[Math.abs(u.z-bottom),'z',bottom]].sort((a,b)=>a[0]-b[0]);u[q[0][1]]=q[0][2];}
  u.x=clamp(u.x,u.radius,this.width-u.radius);u.z=clamp(u.z,u.radius,this.depth-u.radius);
 }
 move(u,dx,dz,dt,run=false){
  if(u.mounted||u.h>1||u.state==='ride')return;
  const magnitude=Math.hypot(dx,dz);
  if(u.covering&&magnitude>.01)this.releaseCover(u);
  const speed=this.moveSpeed(u,run)*(u.crouched?.52:1),oldX=u.x,oldZ=u.z;
  let nx=magnitude>.0001?dx/magnitude:0,nz=magnitude>.0001?dz/magnitude:0;
  if(u.ultimateKind==='tide'&&!u.player&&!u.order&&magnitude>.01){
   const step=spaceTideMovement(this,u,nx,nz);
   nx=step.x;nz=step.z;
  }
  this.resolveCover(u,nx*speed*dt,nz*speed*dt*depthMoveMultiplier(u));
  if(u.kind==='tank'){if(Math.abs(u.x-oldX)>.001)u.direction=u.x>oldX?1:-1;u.movementDirection=Math.hypot(u.x-oldX,u.z-oldZ)>.001?u.direction:0;u.trackDistance+=Math.hypot(u.x-oldX,u.z-oldZ);u.moving=u.movementDirection!==0;return;}
  u.moving=magnitude>.01;
  u.running=u.moving&&!u.crouched;
  if(u.moving){
   if(Math.abs(u.aimX-u.x)>3)u.facing=u.aimX<u.x?-1:1;
   if(u.kind==='human'){
    advanceInfantryGait(u,u.x-oldX,u.z-oldZ);
    // A distant objective or a stale target is not an active firing pose.
    // Keep manual aim and close engagements independent from foot direction.
    if(!u.player&&u.gaitFacing&&!(u.fireTime>0)){
     const range=WEAPONS[u.weapon]?.range??0;
     if(u.targetId==null||(u.aimX-u.x)**2+(u.aimZ-u.z)**2>range*range){
      u.facing=u.gaitFacing;u.aimX=u.x+u.facing*300;u.aimZ=u.z;
     }
    }
   }
   if(!u.action&&!u.reloadTime&&u.cooldown<.12)this.setAnim(u,u.running?'run':'walk');
  }
 }
 crawl(u,dx,dz,dt,limit=Infinity){
  const direction=normalize(dx,dz),x=u.x,z=u.z;
  const speed=(2+(factionProfile(u.faction)?.move||0))*9*TUNING.MOVEMENT_MULTIPLIER*
   allOutAttackMovementMultiplier(u,this.time)*pacificSmokeMovementMultiplier(this,u);
  const travel=Math.min(speed*dt*soilSpeed(this,u),limit);
  this.resolveCover(u,direction.x*travel,direction.z*travel*depthMoveMultiplier(u));
  u.moving=Math.hypot(u.x-x,u.z-z)>.001;
  if(u.moving)advanceCrawlPose(u,u.x-x,u.z-z);
  u.running=false;
 }

 woundedRetreatPoint(u){
  const rear=unitBaseAnchor(this,u);
  let post,best=Infinity;
  for(const cover of this.covers){
   if(cover.type!=='pk'||!cover.rearDefense||cover.team!==u.team||this.coalition&&cover.ownerFaction!==u.ownerFaction)continue;
   const depth=Math.abs((cover.mountZ??cover.z)-u.z);
   if(depth<best){post=cover;best=depth;}
  }
  return {x:post?.mountX??post?.x??rear.x,z:post?.mountZ??post?.z??(this.coalition?rear.z:u.z),facing:rear.facing};
 }

 route(u,target){return routeGround(this,u,target);}

 navigate(u,target,dt,run=true){
  if(!target)return;
  const destination=u.kind==='human'?infantrySafeDestination(this,u,target):target,detour=destination!==target;
  if(!destination)return;
  target=destination;
  const distantHorde=!!u.monsterVariant&&distance(u,target)>480;
  if(this.#survey&&!detour&&u.kind==='human'&&!u.order&&!u.navPath?.length&&u.navGoal&&u.nextPathCheck>this.time&&
   distance(u.navGoal,target)<42&&u.pathObstacleCount===this.covers.length)return;
  const maxTargetShift=detour||u.navHazardDetour?15:distantHorde?225:80;
  if(!u.navGoal||distance(u.navGoal,target)>maxTargetShift||u.navUntil<this.state.time||!u.navPath?.length){
   u.navGoal={x:target.x,z:target.z};u.navPath=this.route(u,target);
   if(this.#survey&&u.kind==='human'){
    u.nextPathCheck=this.time+(5+u.id%6)*SIMULATION_STEP_SECONDS;
    u.pathObstacleCount=this.covers.length;
   }
   if(u.navSolo)u.navSolo=false;
   if(detour||u.navHazardDetour)u.navHazardDetour=detour;
   // Spread route refreshes from large waves over several ticks.
   u.navUntil=this.state.time+(distantHorde?2.55+(u.id%13)*.055:this.#survey?1.18+(u.id%11)*.018:1.25);
  }
  while(u.navPath.length&&distance(u,u.navPath[0])<10)u.navPath.shift();
  const point=u.navPath[0];if(!point)return;
  const dx=point.x-u.x,dz=(point.z-u.z)/depthMoveMultiplier(u);
  if(u.state==='wounded'){
   const previousX=u.x;
   this.crawl(u,dx,dz,dt,Math.hypot(dx,dz));
   if(Math.abs(u.x-previousX)>.001)u.facing=Math.sign(u.x-previousX);
  }else if(distantHorde){
   const x=u.x,z=u.z;
   this.move(u,dx,dz,dt,run);
   if(Math.abs(u.x-x)+Math.abs(u.z-z)<dt*4){
    // A jammed body retries by itself. Do not invalidate its neighbors.
    u.navStuck=(u.navStuck??0)+dt;
    if(u.navStuck>.18){u.navSolo=true;u.navUntil=-1;u.navStuck=0;}
   }else if(u.navStuck)u.navStuck=0;
  }else this.move(u,dx,dz,dt,run);
 }
 requestLogistics(team,kind,target,ownerFaction){return requestLogistics(this,team,kind,target,ownerFaction);}
 requestSupport(team,kind,target,ownerFaction){return requestTacticalSupport(this,team,kind,target,ownerFaction);}
 requestReload(u){
  if(u.kind==='tank'||!healthy(u)||u.action||u.reloadTime>0)return false;
  const w=WEAPONS[u.mounted?'PK':u.weapon],max=u.mounted?this.magazineCapacity(u):u.magSize;
  const ammo=u.mounted?u.mounted.ammo:u.ammo;
  if(w.melee||ammo>=max)return false;
  let scale=u.faction==='Fascist'?1.5:1;
  if(u.faction==='Normal'&&['Toz','DoubleBarrel'].includes(u.weapon))scale*=1.3;
  if(u.kind==='human')scale*=BATTLE_RULES.INFANTRY_RELOAD_SPEED_MULTIPLIER*bonuses(u).reload;
  if(hasAmmunitionSupport(this,u)){
   scale*=1.2;
   const donor=this.front&&ammoSupplier(this,u);
   u.ammoSource=donor?{id:donor.id,portion:Math.min(1,(max-ammo)/max)}:null;
  }
  const multiplier=u.supportRole?1:(factionProfile(u.faction)?.reloadTimeMultiplier??1);
  u.reloadTime=w.reload*multiplier/scale;u.reloadDuration=u.reloadTime;u.state='reload';this.setAnim(u,'reload');
  this.emit('reload',{unitId:u.id,weapon:w.name,duration:u.reloadDuration,ammo,capacity:max,covering:!!u.covering,x:u.x,z:u.z});return true;
 }
 fire(u,aim){
  if(u.kind==='tank')return false;
  if(!healthy(u)||u.h>1||u.action||u.reloadTime>0||u.cooldown>0)return false;
  if((u.weaponVehicle??u).order?.directive==='silent')return false;
  const fault=isPrimary(u)&&u.weaponVehicle.faults?.gun;
  if(fault&&this.time<fault.lockUntil)return false;
  const key=u.mounted?'PK':u.weapon,w=WEAPONS[key];if(w.melee)return this.melee(u);
  let ammo=u.mounted?u.mounted.ammo:u.ammo;if(ammo<=0){this.requestReload(u);return false;}
  if(u.supportVehicleId==null)aim=infantryFiringPoint(this,u,aim)??aim;
  let dir=normalize(aim.x-u.x,aim.z-u.z);if(!dir.x&&!dir.z)return false;
  const spread=weaponSpread(u,w,this.time)*swarmAccuracy(this,u,aim),angle=Math.atan2(dir.z,dir.x)+this.rand(-spread,spread);dir={x:Math.cos(angle),z:Math.sin(angle)};
  if(u.mounted&&dir.x*(u.team===0?1:-1)<.1)return false;
  if(u.mounted)u.mounted.ammo--;else u.ammo--;
  const mountRate=u.mounted?BATTLE_RULES.FIXED_PK_FIRE_RATE_MULTIPLIER:1;
  u.shotInterval=1/((fault?.68:1)*w.rate*mountRate*(u.faction==='Fascist'?1.1:1)*((u.fireRateMultiplier??1)+bonuses(u).rate));
  u.cooldown=u.shotInterval+(u.mounted||u.veteran?Math.min(0,u.cooldown):0);
  u.lastShotAt=this.time;u.shotSequence=(u.shotSequence||0)+1;u.facing=u.referenceVehicle&&aim.facing?aim.facing:aim.x<u.x?-1:1;u.aimX=aim.x;u.aimZ=aim.z;u.fireTime=.15;this.setAnim(u,'fire');
  const sx=u.x+dir.x*25,sz=u.z+dir.z*25;spawnBullets(this,u,key,aim,angle,spread);
  recordWeaponShot(u,w,this.time,u.shotInterval);
  if(!w.supportOnly||key==='Gatling'||(isAce(u)&&u.kind==='human'&&u.supportVehicleId==null))
   this.effect('muzzle',{x:sx,z:sz,h:u.h+65},{unitId:u.id,life:.08,facing:u.facing,...(isAce(u)?{ace:true,weapon:key}:{})});
  const penetrating=key==='AbramsCannon'&&this.bullets.at(-1)?.penetrating===true;
  this.emit('shot',{weapon:key,unitId:u.id,x:u.x,z:u.z,...(penetrating?{penetrating:true}:{})});return true;
 }
 melee(u,attackCover=null){
  if(u.kind==='tank')return false;
  if(!healthy(u)||u.h>1||u.cooldown>0||u.action||u.reloadTime>0)return false;
  if(u.mounted){this.dismount(u);return false;}
  const monster=u.kind==='monster',profile=monsterProfile(u),range=profile?.meleeRange??(monster?112:105);
  u.cooldown=profile?.attackInterval??(monster?1.15:u.faction==='Bandit'?.5:1);
  u.actionAnimStarted=this.time;u.actionAnimDuration=u.faction==='Bandit'&&!monster?.16:.32;u.fireTime=u.actionAnimDuration;this.setAnim(u,'melee');
  const aim=normalize((u.aimX||u.x+u.facing*100)-u.x,(u.aimZ??u.z)-u.z);
  let struck=false;
  for(const e of profile?.damagesArmor?this.combatants():this.units){
   if(!living(e)||e.team===u.team||distance(u,e)>range||e.h>60||profile&&!profile.damagesArmor&&armored(e))continue;
   const dir=normalize(e.x-u.x,e.z-u.z);
   if(dir.x*aim.x+dir.z*aim.z<-.1||this.lineBlocked(u,e))continue;
   const damage=Math.floor(this.rand(profile?.damageMin??(monster?50:30),profile?.damageMax??(monster?90:55)));
   const armorStrike=profile?.damagesArmor&&armored(e);
   this.hit(e,damage*bonuses(u).damage*directWeaponDamageMultiplier(u,this.time),{attacker:u,kind:armorStrike?'blast':'melee',knockback:armorStrike?0:e.faction==='Bandit'?.2:.5});
   struck=true;
  }
  if(profile&&attackCover?.towerBarricade&&this.coverDistance(u,attackCover)<=range){
   const damage=Math.floor(this.rand(profile.damageMin,profile.damageMax));
   struck=this.damageCover(attackCover,damage,u,'melee')>0||struck;
  }
  const tower=this.state.signalTower;
  if(monster&&tower?.hp>0&&u.hordeTarget===tower&&distance(u,tower)<=range+tower.radius&&!this.lineBlocked(u,tower)){
   const rush=u.siegeRole==='raider'&&u.rushStarted!=null&&!u.rushHit;
   const damage=rush?SIEGE_RULES.RUSH_DAMAGE:Math.floor(this.rand(profile.damageMin,profile.damageMax));
   const loss=this.hit(tower,damage,{attacker:u,kind:rush?'siege':'melee'});
   if(rush&&loss>0){u.rushHit=true;u.hordeTargetUntil=0;}
   struck=loss>0||struck;
  }
  this.emit('melee',{unitId:u.id,hit:struck,x:u.x,z:u.z});return true;
 }
 coverDistance(u,c){return Math.hypot(Math.max(0,Math.abs(u.x-c.x)-(c.w||0)/2),Math.max(0,Math.abs(u.z-c.z)-(c.d||0)/2));}
 #trackCoverOccupant(u){
  const id=u.covering.coverId;
  if(!this.#coverOccupants.has(id))this.#coverOccupants.set(id,new Set());
  this.#coverOccupants.get(id).add(u);
 }
 releaseCover(u){
  if(!u.covering)return;
  this.#coverOccupants?.get(u.covering.coverId)?.delete(u);
  u.covering=null;u.crouched=false;
 }
 attachCover(u,c){
  if(u.kind==='tank')return false;
  if(!healthy(u)||u.kind==='monster'||u.mounted||u.h>1||!c||c.type==='pk'||c.type==='supply'||this.coverDistance(u,c)>92)return false;
  if(u.covering?.coverId===c.id)return true;
  const occupants=[],roster=this.#coverOccupants?this.#coverOccupants.get(c.id)??[]:this.units;
  for(const a of roster)if(a!==u&&a.covering?.coverId===c.id&&healthy(a))occupants.push(a);
  if(occupants.length>=2)return false;
  const side=u.x<c.x?-1:u.x>c.x?1:u.team===0?-1:1;
  const candidates=[0,1].filter(slot=>!occupants.some(a=>a.covering.slot===slot)).map(slot=>({coverId:c.id,slot,side,x:clamp(c.x+side*(c.w/2+u.radius+5),u.radius,this.width-u.radius),z:clamp(c.z+(slot===0?-1:1)*Math.min(24,Math.max(19,c.d*.3)),u.radius,this.depth-u.radius)}));
  candidates.sort((a,b)=>distance(u,a)-distance(u,b));const spot=candidates[0];if(!spot||distance(u,spot)>175)return false;
  this.releaseCover(u);u.x=spot.x;u.z=spot.z;this.resolveCover(u,0,0);spot.x=u.x;spot.z=u.z;u.covering=spot;
  if(this.#coverOccupants)this.#trackCoverOccupant(u);
  u.crouched=true;u.moving=false;this.setAnim(u,'crouch');this.emit('cover',{unitId:u.id,coverId:c.id});return true;
 }
 downUnit(target,attacker=null,fromLethalHit=false,{allowTank=false}={}){
  if(target.supportRole==='runner'){this.killUnit(target,attacker);return true;}
  if(target.kind==='tank'&&!allowTank||target.vehicleKind==='bradley'||!healthy(target)&&!(fromLethalHit&&target.hp===0&&!['death','wounded','ride'].includes(target.state)))return false;
  target.hp=Math.max(1,Math.min(15,target.hp));target.state='wounded';target.downTime=0;target.bleedTime=this.state.breakthrough?BREACH_RULES.BLEED:18.75;target.action=null;target.reloadTime=0;target.velocity={x:0,z:0,h:0};target.h=0;target.lastAttackerTeam=attacker?.team??(1-target.team);this.dismount(target);this.releaseCover(target);this.setAnim(target,'wounded');
  target.prone=false;target.sprinting=false;target.crouched=false;target.running=false;target.moving=false;
  // Melee can down a unit mid-turn. Revert to the ordered live roster immediately.
  this.#casualties=null;
  target.woundedRetreatGoal=null;target.navGoal=null;target.navPath=[];
  if(target.kind==='human'){
   target.casualty={phase:0,facing:target.toss?.facing||target.facing||1};
   delete target.toss;
  }
  if(attacker&&attacker.team!==target.team){
   target.lastDamageTeam=attacker.team;
   target.lastUltimateId=attacker.ultimateId;
   if(this.coalition)target.lastDamageFaction=attacker.ownerFaction??attacker.faction;
  }
  target.downedByUnitId=experienceOwner(attacker);
  target.downedByVehicleId=attackerVehicleId(attacker);
  if(target.kind==='human')creditT90VeteranProgress(this,target.downedByVehicleId,target);
  this.emit('down',{unitId:target.id,x:target.x,z:target.z});
  if(target.kind==='tank'){target.moving=false;target.movementDirection=0;}
  const points=awardDownPoints(this,target,attacker);resolveCombat(this,target,attacker,true,points);return true;
 }
 killUnit(target,attacker=null,sourceVehicleId=attackerVehicleId(attacker)){
  if(target.state==='death')return false;
  if(target.siegeCast||target.breachWindup||target.rushWindup)interruptSiege(this,target,'killed');
  if(attacker?.reportSupport==='nuke')this.roundStats.recordDamage(attacker,target,target.hp);
  if(attacker?.reportSupport==='nuke')recordImpact(this,target,attacker,target.hp,'blast');
  const points=awardKillPoints(this,target,attacker);resolveCombat(this,target,attacker,false,points);
  if(this.state.breakthrough&&isAce(target)&&target.kind==='human')breachNotice(this,(target.team?'防守方':'进攻方')+'王牌'+target.veteran.name+'阵亡',target);
  recordVeteranKill(this,target,attacker,sourceVehicleId);
  const creditedOnDown=target.kind==='human'&&target.state==='wounded'&&target.downedByVehicleId===sourceVehicleId;
  if(sourceVehicleId!=null&&!creditedOnDown)creditT90VeteranProgress(this,sourceVehicleId,target);
  delete target.forcefield;
  target.hp=0;target.state='death';target.action=null;target.reloadTime=0;target.deadTime=0;target.deathAt=this.time;this.dismount(target);this.releaseCover(target);this.setAnim(target,'death');this.state.kills[attacker?.team??target.lastAttackerTeam??(1-target.team)]++;this.emit('death',{unitId:target.id,team:target.team});
  if(isHordeBoss(target)){
   delete target.bossStrike;target.bossAttackWindup=0;
   this.emit('hordeBossDefeated',{unitId:target.id,x:target.x,z:target.z});
  }
  if(armored(target)){
   target.destroyed=true;target.moving=false;target.movementDirection=0;target.repairing=false;target.fieldRepairing=false;
   prepareCookoff(this,target,attacker);addShelter(this,target,'wreck');
   target.wreckVisualAge=0;this.armorWrecks.push(target);
   if(!target.bannerTruck){
    this.emit('explosion',{x:target.x,z:target.z,team:target.team,unitId:target.id,support:true,weapon:target.kind==='tank'?'AbramsCannon':'BradleyCannon'});
    const strength=target.kind==='tank'?10:8,duration=.42;
    this.effect('cameraShake',target,{life:duration,duration,strength,maxPixels:strength,sourceId:target.id,allowAfterVictory:true});
   }
   if(target.vehicleKind==='bradley'){
    target.wreckLife=BRADLEY_RULES.WRECK_SECONDS;target.life=target.wreckLife;
    this.emit('vehicleDestroyed',{unitId:target.id,team:target.team,vehicleKind:'bradley',x:target.x,z:target.z});
   }
  }
  if(target.bannerTruck||target.supportRole==='runner')detonateBannerAssault(this,target);
 }
 interruptLeopardCalibration(target,attackerTeam){
  if(this.usesLegacyFactions||target.kind!=='tank'||target.supportFaction!=='eu'||attackerTeam==null||attackerTeam===target.team)return;
  target.leopardCalibrationTime=0;
  target.leopardCalibrationInterruptedAt=this.time;
 }
 hit(target,amount,{attacker=null,kind='bullet',knockback=0,forceKnockback=false,knockbackScale=1,impactPoint}={}){
  if(attacker?.hostileOnly&&target?.team===attacker.team)return 0;
  if(this.state.ultimates?.length&&amount>0&&Number.isFinite(amount)&&!target?.invulnerable){
   amount=absorbAegis(this,target,amount,attacker,kind);
   if(amount<=0)return 0;
  }
  if(target&&target===this.state.signalTower)return damageSignalTower(this,amount,attacker,kind);
  if(!living(target)||target.invulnerable||!Number.isFinite(amount)||amount<=0)return 0;
  if(kind!=='blast'&&attacker&&attacker.team===target.team)return 0;
  // Direct bullet contacts include fixed guns and aircraft cannon rounds.
  // Record them before absorption so a shield cannot hide a confirmed hit.
  if(kind==='bullet'&&attacker)spotProjectileHit(this,attacker.team,target);
  if(attacker&&attacker.team!==target.team){
   target.lastDamageTeam=attacker.team;
   target.lastUltimateId=attacker.ultimateId;
   if(this.coalition)target.lastDamageFaction=attacker.ownerFaction??attacker.faction;
  }
  amount*=bonuses(target).protection;
  if(this.state.ultimates?.length)amount*=groundProtection(this,target,attacker,kind,impactPoint);
  if(coalitionProtection(this,target))amount*=.92;
  if(kind==='bleed'){
   if(armored(target)&&target.state!=='wounded')return 0;
   const old=target.hp;
   const sourceVehicleId=attacker?attackerVehicleId(attacker):target.downedByVehicleId;
   this.killUnit(target,attacker,sourceVehicleId);
   return old;
  }
  if(armored(target)){
   if(kind==='melee')return 0;
   if(bannerVulnerable(target,this.time)&&attacker?.team!==target.team)amount*=BANNER.mist.vulnerability;
   this.interruptLeopardCalibration(target,attacker?.team);
   const armor=target.vehicleKind==='bradley'?BRADLEY_RULES:TANK_RULES,old=target.hp;
   amount*=kind==='blast'||kind==='burn'?armor.BLAST_MULTIPLIER:armor.BULLET_MULTIPLIER;
   if(!this.usesLegacyFactions){
    if(abramsReactiveArmorActive(target))amount*=VEHICLE_PASSIVE_RULES.abramsReactiveArmorDamageMultiplier;
    if(leopardCriticalArmorActive(target))amount*=VEHICLE_PASSIVE_RULES.leopardCriticalArmorDamageMultiplier;
    if(this.units.some(source=>living(source)&&source.team!==target.team&&source.t90TeamFireMark?.targetId===target.id
     &&source.t90TeamFireMark.until>this.time))amount*=VEHICLE_PASSIVE_RULES.t90TeamFireDamageTakenMultiplier;
   }
   amount=absorbForcefield(this,target,amount);
   if(amount<=0)return 0;
   target.hp=Math.max(0,old-amount);
   const dealt=old-target.hp;
   if(attacker?.reportSupport)this.roundStats.recordDamage(attacker,target,dealt);
   if(this.training)recordTrainingDamage(this,attacker,target,kind,dealt,!!impactPoint);
   if(dealt>0){
    recordImpact(this,target,attacker,dealt,kind);
    recordArmorMark(this,target,impactPoint,dealt);
    if(attacker?.team!==target.team)damageModule(this,target,impactPoint,dealt);
    target.lastArmorDamageAt=this.time;
    target.fieldRepairing=false;
   }
   if(impactPoint)this.effect('spark',impactPoint,{life:.15,duration:.15,amount,armorImpact:true,targetId:target.id,projectile:impactPoint.projectile,...(impactPoint.ace?{aceImpact:true}:{}),
    ...(impactPoint.visibleArmorContact?{visibleArmorContact:impactPoint.visibleArmorContact}:{})});
   if(target.hp<=0)this.killUnit(target,attacker);
   else{
    if(!impactPoint)this.effect('spark',target,{life:.15,amount});
    tryLeopardEmergencyRepair(this,target);
    this.tryAbramsSmoke(target,old);
   }
   return dealt;
  }
  // A valid close-range melee hit executes an already downed opponent. Armor,
  // knockback and the standing fatality lottery do not reopen a rescue window.
  if(kind==='melee'&&target.state==='wounded'){const old=target.hp;recordImpact(this,target,attacker,old,kind);this.effect('blood',target,{amount:old});this.killUnit(target,attacker);return old;}
  amount*=coverProtection(this,target,kind);
  if(target.supportRole==='heavy')amount*=.6;
  if(!this.usesLegacyFactions&&target.kind==='human'
   &&this.units.some(tank=>tank.team===target.team&&abramsEscortActive(tank)
    &&distance(tank,target)<=ABRAMS_PERK_RULES.ESCORT_RADIUS))amount*=ABRAMS_PERK_RULES.ESCORT_DAMAGE_MULTIPLIER;
  if(kind==='melee'&&target.faction==='Bandit'&&target.kind!=='monster')amount*=.7;
  const shield=target.shield&&target.weapon==='RiotSMG';
  if(kind!=='burn'&&kind!=='mist'){
   if(shield&&attacker&&(attacker.x-target.x)*target.facing>=0)amount*=.4;
   if(target.mounted&&attacker&&(attacker.x-target.x)*target.facing>=0)amount*=.5;
  }
  // Wounded infantry take a timer penalty from bullets rather than more HP loss.
  const wounded=target.state==='wounded';
  amount=absorbForcefield(this,target,amount);
  if(amount<=0&&!forceKnockback)return 0;
  if(amount>0&&kind!=='burn'&&kind!=='mist')this.effect('blood',impactPoint??target,{amount,...(impactPoint?.ace?{aceImpact:true}:{})});
  // Fire can finish a casualty. Other follow-up damage shortens the rescue window.
  const old=target.hp;
  if(!wounded&&amount>0&&attacker?.team!==target.team&&['bullet','blast'].includes(kind))pressInfantry(this,target,kind==='blast'?29:14);
  if(amount>0&&wounded&&kind!=='burn'){
   target.bleedTime=Math.max(3,target.bleedTime-Math.min(2,amount*.025));
  }else if(amount>0){
   if(attacker?.ultimateId&&isHordeBoss(target)){
    const ledger=target.ultimateDamage??={},id=attacker.ultimateId;
    const prior=ledger[id]??0,limit=target.maxHp*HORDE_BOSS_RULES.NUCLEAR_DAMAGE_FRACTION;
    amount=Math.min(amount,limit-prior);
    if(amount<=0)return 0;
    ledger[id]=prior+amount;
   }
   target.lastInjury=this.time;target.hp=Math.max(0,target.hp-amount);
   recordImpact(this,target,attacker,old-target.hp,kind);
   if(target.hp<=0){
    if(wounded||target.kind==='monster'||this.random()<.5)this.killUnit(target,attacker);
    else this.downUnit(target,attacker,true);
   }else if(!wounded&&!shield&&target.kind!=='monster'&&target.hp<=15){
    this.downUnit(target,attacker);
   }
  }
  // Explosions still deal damage and can apply suppression. Even forced
  // thermobaric launch must not cancel a runner's own airborne dive.
  const blastBraced=target.supportRole==='runner'&&kind==='blast';
  if(!blastBraced&&!isHordeBoss(target)&&(forceKnockback||(!wounded&&healthy(target)&&!shield&&knockback>0&&this.random()<(kind==='melee'&&target.faction==='Bandit'?.2:knockback)))){
   const direction=attacker?normalize(target.x-attacker.x,target.z-attacker.z):{x:target.facing,z:0};
   const n=forceKnockback&&!direction.x&&!direction.z?{x:target.facing||1,z:0}:direction,speed=145*knockbackScale*bonuses(target).launch;
   if(target.pounce)delete target.pounce;
   target.velocity={x:n.x*speed,z:n.z*speed,h:260};target.h=Math.max(1,target.h);target.action=null;this.dismount(target);this.releaseCover(target);
   if(forceKnockback&&target.state==='death')target.thermobaricLaunch=true;
  }
  const dealt=old-target.hp;
  if(target.siegeCast||target.breachWindup||target.rushWindup)recordSiegeDamage(this,target,dealt);
  if(attacker?.reportSupport)this.roundStats.recordDamage(attacker,target,dealt);
  if(this.training)recordTrainingDamage(this,attacker,target,kind,dealt,!!impactPoint);
  return dealt;
 }
 throwGrenade(u,aim){
  if(u.kind==='tank')return false;
  if(!healthy(u)||u.action||u.reloadTime>0||u.grenades<=0||u.faction==='Bandit'||u.cooldown>0)return false;
  aim=mistAim(this,u,aim);
  const dx=aim.x-u.x,dz=aim.z-u.z,d=Math.hypot(dx,dz),duration=1.15,n=normalize(dx,dz),range=Math.min(d,720);u.grenades--;u.cooldown=u.faction==='Stalker'?.48:.75;u.actionAnimStarted=this.time;u.actionAnimDuration=.35;u.fireTime=.35;this.setAnim(u,'grenade');
  if(this.training&&u.id===this.playerId)beginDrill(this);
  this.grenades.push({id:++this.id,x:u.x,z:u.z,h:65,vx:n.x*range/duration,vz:n.z*range/duration,vh:WORLD.gravity*duration/2,team:u.team,ownerFaction:u.ownerFaction,creator:u.id,damageMultiplier:bonuses(u).damage,ace:isAce(u),ttl:2.6,bounces:0});
  attachGrenadePose(u,this.grenades.at(-1),this.time,dx);
  this.emit('grenade',{unitId:u.id,x:u.x,z:u.z});return true;
 }
 receivingAid(u){
  // Cancellations (hits, knockback or out-of-range) are visible immediately.
  for(const medic of this.#aid??this.units)if(medic.action?.targetId===u.id)return true;
  return false;
 }
 beginHeal(u,target=u){
  if(u.kind==='tank'||target.kind==='tank'||u.vehicleKind==='bradley'||target.vehicleKind==='bradley')return false;
  if(!healthy(u)||u.action||u.reloadTime>0||u.medkits<=0||target.hp<=0||target.hp>=target.maxHp||u.h>1)return false;
  if(target!==u&&(target.team!==u.team||target.state!=='wounded'||distance(u,target)>85))return false;
  const profile=factionProfile(u.faction),multiplier=u.supportRole?1:(profile?.medicalTimeMultiplier??1);
  this.#aid?.add(u);
  u.action={type:target===u?'heal':'rescue',targetId:target.id,
   facing:target!==u&&Math.abs(target.x-u.x)>1?Math.sign(target.x-u.x):u.facing||1};
  u.actionTime=(target===u?3:2.8)/(profile?.medical||1.5)*multiplier/(target!==u&&u.duty==='medic'?1.5:1);u.actionDuration=u.actionTime;u.state='heal';this.setAnim(u,'heal');return true;
 }
 dismount(u){if(!u.mounted)return;u.mounted.owner=null;u.mounted=null;if(u.state!=='death'&&u.state!=='wounded'){u.state='idle';this.setAnim(u,'idle');}}
 supplyWeapons(u=this.player){return availableSupplyWeapons(this,u);}
 changeWeaponAtSupply(u,key){return changeSupplyWeapon(this,u,key);}
 issueOrder(u,kind,target){return issueOrder(this,u,kind,target);}
 interact(u,requestedPK=null){
  if(u.kind==='tank')return false;
  if(!healthy(u)||u.kind==='monster')return false;
  if(u.mounted){this.dismount(u);return true;}
  if(u.covering&&!requestedPK){this.releaseCover(u);return true;}
  if(!requestedPK&&resupplyAtStation(this,u))return true;
  const pks=u.faction==='Bandit'?[]:this.covers.filter(c=>c.type==='pk'&&(!requestedPK||c===requestedPK)&&c.team===u.team&&!c.owner&&distance(u,c)<105);
  pks.sort((a,b)=>distance(u,a)-distance(u,b));
  const covers=requestedPK?[]:this.covers.filter(c=>!c.terrainSolid&&c.type!=='pk'&&c.type!=='supply'&&this.coverDistance(u,c)<92&&this.units.filter(a=>healthy(a)&&a.covering?.coverId===c.id).length<2).sort((a,b)=>distance(u,a)-distance(u,b));
  const pk=pks[0],cover=covers[0];
  if(cover&&(!pk||distance(u,cover)<distance(u,pk)-10))return this.attachCover(u,cover);
  if(pk){this.releaseCover(u);u.mounted=pk;const size=this.magazineCapacity(u);pk.ammo=pk.ammo===pk.magSize?size:Math.min(size,pk.ammo);pk.magSize=size;pk.owner=u.id;pk.reservedBy=null;u.x=pk.mountX??pk.x+(u.team?35:-35);u.z=pk.mountZ??pk.z+25;u.facing=pk.facing||(u.team?-1:1);u.state='mounted';u.tacticalState='attack';this.setAnim(u,'idle');return true;}
  if(cover)return this.attachCover(u,cover);
  if(u.faction==='Bandit')return false;
  const drop=this.drops.find(d=>distance(u,d)<70);if(drop){this.equip(u,drop.weapon);this.drops.splice(this.drops.indexOf(drop),1);return true;}return false;
 }
 inputState(input){
  const keys=input.keys instanceof Set?input.keys:new Set(input.keys||[]),has=(...k)=>k.some(v=>keys.has(v));
  return {x:Number(input.moveX)||((input.right||has('KeyD','ArrowRight','d','D'))?1:0)-((input.left||has('KeyA','ArrowLeft','a','A'))?1:0),z:Number(input.moveZ)||((input.down||has('KeyS','ArrowDown','s','S'))?1:0)-((input.up||has('KeyW','ArrowUp','w','W'))?1:0),run:!!input.run||has('ShiftLeft','ShiftRight'),prone:!!input.prone||has('KeyZ','z'),crouch:!!input.crouch||has('KeyC','ControlLeft','ControlRight','c','Control'),fire:!!input.fire,melee:!!input.melee||has('Space',' '),reload:!!input.reload||has('KeyR','r','R'),heal:!!input.heal||has('KeyH','h','H'),rescue:!!input.rescue||has('KeyE','e','E'),interact:!!input.interact||has('KeyF','f','F'),grenade:!!input.grenade||has('KeyG','g','G'),aim:input.aim||{x:this.player?.x+300||this.width/2,z:this.player?.z??this.depth/2}};
 }
 updatePlayer(u,dt,input){
  const i=this.inputState(input),edge=k=>i[k]&&!this.previousInput[k];
  if(thermobaricDisabled(u,this.time)){this.previousInput=i;return;}
  u.aimX=i.aim.x;u.aimZ=i.aim.z;if(Math.abs(i.aim.x-u.x)>3)u.facing=i.aim.x<u.x?-1:1;u.crouched=i.crouch||!!u.covering;
  chooseStance(this,u,i);
  if(u.state==='wounded'){
   u.crouched=false;
   if(!this.receivingAid(u))this.crawl(u,i.x,i.z,dt);
   this.previousInput=i;return;
  }
  if(this.state.breakthrough&&i.interact&&workBreach(this,u)){this.previousInput=i;return;}
  if(edge('interact'))this.interact(u);
  if(!u.action)this.move(u,i.x,i.z,dt,i.run);
  if(i.reload)this.requestReload(u);
  if(edge('heal'))this.beginHeal(u);
  if(edge('rescue')){const ally=this.units.filter(a=>a!==u&&a.team===u.team&&a.state==='wounded'&&distance(u,a)<85).sort((a,b)=>distance(u,a)-distance(u,b))[0];if(ally)this.beginHeal(u,ally);}
  if(edge('grenade'))this.throwGrenade(u,i.aim);
  if(i.melee)this.melee(u);else if(i.fire)this.fire(u,i.aim);
  this.previousInput=i;
 }
 #scanApproach(u){
  if(!this.#survey||u.order||u.mounted||u.bannerGas||u.state!=='idle'&&u.state!=='run'&&u.state!=='walk'||u.sprinting&&u.pressure>=45)
   return this.nearestEnemy(u);
  // Only stagger detection at a distance. Danger reactions, firing,
  // handoffs, moving targets and the last 420 units still run at 60 Hz.
  const info=u.nextScan;
  if(info&&info.at>this.time){
   if(info.id==null)return null;
   const e=this.#survey.get(info.id);
   if(e&&healthy(e)&&e.h<=80&&this.aiCanAcquire(u,e)){
    const dx=e.x-u.x,dz=e.z-u.z;
    if(dx*dx+dz*dz>420*420)return e;
   }
  }
  const next=this.nearestEnemy(u);
  if(!next||healthy(next)&&distance(next,u)>490){
   const ticks=next?5:8;
   u.nextScan={id:next?.id,at:this.time+(info?ticks:1+u.id%ticks)*SIMULATION_STEP_SECONDS};
  }else u.nextScan=null;
  return next;
 }
 updateAI(u,dt){
  if(u.h>1||thermobaricDisabled(u,this.time)||u.kind==='human'&&updateInfantryEvasion(this,u,dt)||u.action)return;
  if(u.state==='wounded'){
   if(u.kind==='human'&&!this.receivingAid(u)){
    const target=u.woundedRetreatGoal??=this.woundedRetreatPoint(u);
    const friend=distance(u,target)>300&&safeCrawlPoint(this,u);
    if(friend){if(distance(u,friend)>55)this.navigate(u,friend,dt,false);}
    else if((u.x-target.x)*target.facing>0&&distance(u,target)>=10)this.navigate(u,target,dt,false);
   }
   return;
  }
  if(u.monsterVariant){this.updateHordeAI(u,dt);return;}
  const post=towerDefensePost(this,u);
  const nearest=post?null:this.#scanApproach(u);
  const enemy=post?selectTowerThreat(this,u,post):selectLaneEnemy(this,u,nearest),d=enemy?distance(u,enemy):Infinity;
  const armorAim=armoredFiringPoint(enemy);
  if(enemy){const point=armorAim??enemy;u.targetId=enemy.id;u.aimX=point.x;u.aimZ=point.z;if(Math.abs(point.x-u.x)>3)u.facing=point.x<u.x?-1:1;}
  else if(u.kind==='human')u.targetId=null;
  const nearbyGrenade=this.grenades.find(g=>g.ttl<1.5&&Math.abs(g.x-u.x)<240&&Math.abs(g.z-u.z)<240&&Math.hypot(g.x-u.x,g.z-u.z)<240);
  if(nearbyGrenade){if(u.mounted)this.dismount(u);this.move(u,u.x-nearbyGrenade.x,u.z-nearbyGrenade.z,dt,true);return;}
  if(!post&&maneuver(this,u,enemy,dt))return;
  if(this.state.breakthrough&&imminentBreachTask(this,u))return updateBreachInfantry(this,u,dt,enemy);
  if(u.kind!=='monster'&&!u.reloadTime){
   const rear=u.garrisonRole?unitBaseAnchor(this,u):null;
   // Point commands handle their own rescue area. Incidental casualties along
   // the route must not pull a squad away from an explicit order.
   let ally=null;
   if(!u.order&&d>300&&u.medkits>0)for(const a of this.#casualties??this.units){
    if(a===u||a.team!==u.team||a.state!=='wounded'||ally&&rankOf(a)<=rankOf(ally))continue;
    const gap=distance(u,a);
    if(gap>=(u.duty==='medic'?380:260)||rear&&gap>=85&&(a.x-rear.frontX)*rear.facing>=35)continue;
    if(!safeDuty(this,a)||!infantryRescueSafe(this,u,a,enemy)||this.receivingAid(a))continue;
    ally=a;
    if(isAce(a))break;
   }
   if(ally){if(u.mounted)this.dismount(u);if(distance(u,ally)<80)this.beginHeal(u,ally);else this.navigate(u,ally,dt,true);return;}
   const medic=!u.order&&d>300&&medicGoal(this,u);
   if(medic){if(distance(u,medic)>105)this.navigate(u,medic,dt,true);else u.crouched=true;return;}
   if(!u.order&&u.hp<u.maxHp*.45&&d>450&&u.medkits>0){this.beginHeal(u);return;}
  }
  if(this.state.breakthrough&&u.kind==='human'&&!u.order)return updateBreachInfantry(this,u,dt,enemy);
  if(u.guardUntil>this.time&&!u.order){u.crouched=true;if(enemy&&d<WEAPONS[u.weapon].range&&!this.lineBlocked(u,enemy))this.fire(u,armorAim??enemy);return;}
  if(u.coverLostUntil>this.time&&enemy&&!u.order&&updateFieldCoverAI(this,u,dt,enemy))return;
  if(seekCover(this,u,dt,enemy))return;
  if(u.prone&&enemy&&!u.order&&!this.lineBlocked(u,enemy)&&d<(WEAPONS[u.weapon]?.range??0)){
   u.crouched=true;this.fireInfantryBurst(u,enemy,d,WEAPONS[u.weapon],false);return;
  }
  if(!u.order&&updateInfantryArmorShelter(this,u,dt,enemy))return;
  if(updateSupportAI(this,u,dt,this.coalition?enemy:nearest))return;
  const withdrawing=isAce(u)&&u.hp<u.maxHp*.4&&d<820;
  if(withdrawing){
   u.rushTime=0;
   if(u.fieldCover){u.fieldCover=null;this.releaseCover(u);}
   if(u.tacticalState!=='retreat')u.nextTacticalAssessment=0;
  }
  if(post&&!(u.hp<u.maxHp*retreatThreshold(u,TUNING.RETREAT_HEALTH)&&d<820)){
   this.updateDefensePost(u,dt,post,enemy,d);return;
  }
  const relayGoal=canalRelayGoal(this,u)??facilityGoal(this,u);
  if(!withdrawing&&relayGoal&&d>Math.max(500,WEAPONS[u.weapon].range*.85)){
   if(distance(u,relayGoal)>35){u.crouched=false;this.navigate(u,relayGoal,dt,true);}
   return;
  }
  const screen=!withdrawing&&containmentPost(this,u,enemy);
  if(screen){this.updateDefensePost(u,dt,screen,enemy,d);return;}
  if(!withdrawing&&enemy?.state==='wounded'){
   // Bullets pass through downed bodies; mobile infantry closes for a melee
   // finish instead of repeatedly wasting ammunition at its normal gun range.
   if(u.mounted)this.dismount(u);this.releaseCover(u);u.fieldCover=null;u.crouched=false;u.tacticalState='advance';
   const blocked=this.lineBlocked(u,enemy);
   if(d<100&&!blocked)this.melee(u);else this.navigate(u,(blocked&&approachEnemyRearDefense(this,u,enemy))||enemy,dt,true);
   return;
  }
  const rushWeapon=WEAPONS[u.weapon],armoredEnemy=armored(enemy);if(armoredEnemy&&!rushWeapon.melee)u.rushTime=0;
  if(enemy&&!armoredEnemy&&u.kind==='human'&&!u.supportRole&&!u.mounted&&!rushWeapon.melee&&!u.reloadTime&&u.ammo>0&&u.hp>u.maxHp*.45&&u.rushCooldown<=0&&u.rushTime<=0&&d>TUNING.RUSH_DISTANCE_MIN&&d<TUNING.RUSH_DISTANCE_MAX&&!this.lineBlocked(u,enemy)&&assessTacticalState(this,u,enemy).state!=='retreat'){
   u.rushCooldown=this.rand(TUNING.RUSH_COOLDOWN_MIN,TUNING.RUSH_COOLDOWN_MAX);
   const chance=this.config.mode==='Monster'&&u.team===this.state.humanTeam?TUNING.MONSTER_RUSH_CHANCE:TUNING.HUMAN_RUSH_CHANCE;
   if(this.random()<chance){this.releaseCover(u);u.fieldCover=null;u.rushTime=TUNING.RUSH_DURATION;u.tacticalState='advance';return;}
  }
  if(!withdrawing&&updateFieldCoverAI(this,u,dt,enemy))return;
  const tower=this.state.signalTower;
  if(!enemy){
   if((this.sightLimit<Infinity||bannerInMist(u,this.time))&&!tower&&u.kind==='human'&&!u.mounted&&this.config.mode!=='Capture'){
    // Restricted sight removes the usual enemy target at the start. Approach
    // the open side of the defending line until contact, never its sealed rear.
    const rear={team:1-u.team,x:u.team?240:this.width-240,z:u.laneZ??u.z};
    const goal=approachEnemyRearDefense(this,u,rear)??rear;
    if(distance(u,goal)>65)this.navigate(u,goal,dt,true);
   }
   if(this.config.mode==='Capture')this.navigate(u,spacedInfantryAdvance(this,u,captureApproachGoal(this,u)),dt,true);
   return;
  }
  if((u.nextTacticalAssessment??0)<=this.time){
   // First reactions are immediate. Spread subsequent assessments over 18
   // simulation ticks in crowds, independently of graphics or wall-clock FPS.
   const stagger=this.units.length+this.remains.length>=80&&u.nextTacticalAssessment==null?(u.id%18)*SIMULATION_STEP_SECONDS:0;
   u.nextTacticalAssessment=this.time+TUNING.DECISION_INTERVAL-stagger;const assessment=assessTacticalState(this,u,enemy);
   if(tower&&assessment.reason==='outnumbered'&&u.hp>=u.maxHp*.3&&u.ammo>0&&distance(u,tower)<=SIGNAL_TOWER_RULES.DEFENSE_RADIUS){
    assessment.state='attack';assessment.reason='tower-defense';
   }
   if(!u.tacticalState||assessment.state===u.tacticalState||this.time>=(u.tacticalHoldUntil||0)||(assessment.state==='retreat'&&(u.ammo<=0||u.hp<u.maxHp*(isAce(u)?.4:.2)))){
    if(assessment.state!==u.tacticalState)u.tacticalHoldUntil=this.time+TUNING.MIN_DECISION_TIME;
    u.tacticalState=assessment.state;u.tacticalReason=assessment.reason;
   }
   u.tacticalAssessment=assessment;
  }
  const weapon=WEAPONS[u.weapon];
  if(u.mounted){if(!u.reloadTime&&d<WEAPONS.PK.range)this.fire(u,armorAim??enemy);if(d<140)this.dismount(u);return;}
  if(u.tacticalState==='retreat'||u.tacticalState==='regroup'){
   const home=unitBaseAnchor(this,u),fallback={x:home.x,z:this.coalition?home.z:clamp(u.z,110,this.depth-110)};
   if(distance(u,fallback)>45)this.navigate(u,fallback,dt,true);
   if(u.ammo<=0&&!weapon.melee)this.requestReload(u);
   if(!weapon.melee&&!u.reloadTime&&d<weapon.range)this.fire(u,armorAim??enemy);
   if(d<95&&!armoredEnemy&&!this.lineBlocked(u,enemy))this.melee(u);
   return;
  }
  if(u.reloadTime>0)return;
  const flank=pacificFlankGoal(this,u,enemy);
  if(flank){this.navigate(u,flank,dt,true);return;}
  if(weapon.melee||u.rushTime>0){
   const blocked=this.lineBlocked(u,enemy);
   if(d<100&&!blocked)this.melee(u);else this.navigate(u,(blocked&&approachEnemyRearDefense(this,u,enemy))||enemy,dt,true);
   return;
  }
  if(u.ammo<=0){this.requestReload(u);return;}
  if(u.grenades>0&&u.grenadeCooldown<=0&&d>240&&d<680&&!this.lineBlocked(u,enemy)&&this.random()<dt*(u.faction==='Stalker'?1.7:.28)){
   this.throwGrenade(u,enemy);u.grenadeCooldown=u.faction==='Stalker'?4:10;return;
  }
  if(d<110&&u.weapon!=='HeavyFlamethrower'&&!armoredEnemy&&!this.lineBlocked(u,enemy)){this.melee(u);return;}
  const blocked=this.lineBlocked(u,enemy),preferred=Math.min(weapon.range*.94,(u.tacticalAssessment?.preferredRange||(weapon.shotgun?240:470))*(this.front&&!u.order?doctrine(u).line:1)),laneGoal=laneAdvanceGoal(this,u,enemy,preferred);
  if(this.config.mode==='Capture'&&distance(u,this.objective)>this.objective.r&&d>350){this.navigate(u,spacedInfantryAdvance(this,u,captureApproachGoal(this,u)),dt,true);}
  else if(blocked||d>Math.min(preferred*1.06,weapon.range*.85)){
   const direction=normalize(enemy.x-u.x,enemy.z-u.z);
   const target=blocked?approachEnemyRearDefense(this,u,enemy)??enemy:laneGoal|| ({x:enemy.x-direction.x*preferred*.8,z:enemy.z-direction.z*preferred*.8});
   this.navigate(u,spacedInfantryAdvance(this,u,target),dt,true);
  }else if(d<preferred*.38)this.move(u,u.x-enemy.x,(u.z-enemy.z)+u.strafe*60,dt,false);
  else if(laneGoal&&Math.abs(laneGoal.z-u.z)>45&&u.cooldown<.15)this.move(u,0,laneGoal.z-u.z,dt,false);
  else if(!laneGoal&&Math.abs(enemy.z-u.z)>170&&u.cooldown<.15)this.move(u,0,enemy.z-u.z,dt,false);
  const terrainBlocked=blocked&&d<weapon.range&&this.covers.some(c=>c.terrainSolid&&this.blocksBulletFor(c,u.team)&&shotBlockedBy(this,u,enemy,(enemy.x-u.x)/Math.max(1,d),(enemy.z-u.z)/Math.max(1,d),d,c));
  u.crouched=!!u.covering||(d>450&&!u.moving);
  this.fireInfantryBurst(u,enemy,d,weapon,terrainBlocked);
 }
 updateDefensePost(u,dt,post,enemy,d){
  const weapon=WEAPONS[u.weapon],inPosition=distance(u,post)<=TOWER_DEFENSE_RULES.ARRIVAL;
  u.rushTime=0;
  u.tacticalState=inPosition?'guard':'advance';
  if(!enemy){
   const tower=this.state.signalTower;
   u.targetId=null;
   u.aimX=inPosition?u.x+(tower?post.x-tower.x:u.team?-350:350):post.x;
   u.aimZ=inPosition?u.z+(tower?post.z-tower.z:0):post.z;
   if(Math.abs(u.aimX-u.x)>3)u.facing=Math.sign(u.aimX-u.x);
  }
  if(!inPosition){
   if(u.fieldCover){this.releaseCover(u);u.fieldCover=null;}
   u.crouched=false;
   this.navigate(u,post,dt,true);
  }else if(enemy&&updateFieldCoverAI(this,u,dt,enemy))return;
  if(u.reloadTime>0)return;
  if(!weapon.melee&&u.ammo<=0){this.requestReload(u);return;}
  if(!enemy||this.lineBlocked(u,enemy))return;
  if(d<105&&u.weapon!=='HeavyFlamethrower'&&!armored(enemy)){this.melee(u);return;}
  if(enemy.state==='wounded'||weapon.melee)return;
  if(u.grenades>0&&u.grenadeCooldown<=0&&d>240&&d<680&&this.random()<dt*(u.faction==='Stalker'?1.7:.28)){
   this.throwGrenade(u,enemy);u.grenadeCooldown=u.faction==='Stalker'?4:10;return;
  }
  u.crouched=!!u.covering||(d>450&&!u.moving);
  this.fireInfantryBurst(u,enemy,d,weapon,false);
 }
 fireInfantryBurst(u,enemy,d,weapon,terrainBlocked){
  const error=26+d*.13;
  const armorAim=armoredFiringPoint(enemy),body=infantryFiringPoint(this,u,enemy)??enemy;
  if(u.supportRole==='heavy'&&d<weapon.range&&!terrainBlocked){
   this.fire(u,armorAim??{x:body.x+this.rand(-error*.25,error*.25),z:body.z+this.rand(-error*.65,error*.65)});
  }else if(d<weapon.range&&!terrainBlocked&&(u.burstRest||0)<=0){
   if(!u.burstRemaining)u.burstRemaining=2+Math.floor(this.random()*3);
   if(this.fire(u,armorAim??{x:body.x+this.rand(-error*.45,error*.45),z:body.z+this.rand(-error,error)})){
    u.burstRemaining--;if(u.burstRemaining===0)u.burstRest=this.rand(TUNING.BURST_REST_MIN,TUNING.BURST_REST_MAX);
   }
  }
  const point=armorAim??body;u.aimX=point.x;u.aimZ=point.z;if(Math.abs(point.x-u.x)>3)u.facing=point.x<u.x?-1:1;
 }
 updateHordeAI(u,dt){
  const profile=monsterProfile(u),prior=u.hordeTarget,tower=this.state.signalTower;
  if(profile.boss){updateHordeBoss(this,u,dt);return;}
  // Keep heading for the objective, but drop cached contacts and do not
  // start a melee attack against the tower while blinded.
  if(!mistSight(this,u)&&!u.siegeCast){
   u.targetId=null;u.hordeTarget=null;u.hordeTargetUntil=0;
   delete u.breachWindup;delete u.rushWindup;
   if(tower?.hp>0)this.navigate(u,tower,dt,true);
   return;
  }
  if(u.siegeVia){
   if(this.time<u.siegeVia.until&&distance(u,u.siegeVia)>30&&distance(u,tower)>SIEGE_RULES.RANGE){
    this.navigate(u,u.siegeVia,dt,true);return;
   }
   delete u.siegeVia;u.navPath=[];u.hordeTargetUntil=0;
  }
  if(u.siegeRole&&updateSiegeRole(this,u,profile,dt))return;
  if(this.time>=(u.hordeTargetUntil??0)||prior&&(!living(prior)||(u.bannerGas||this.abramsSmokeZones.length)&&!this.aiCanAcquire(u,prior)||prior.state==='wounded'&&!u.trackingDown)){
   const oldGoal=prior;
   const enemy=this.nearestEnemy(u,tower?SIGNAL_TOWER_RULES.INTERCEPT_RANGE:Infinity);
   u.hordeTarget=enemy??(tower?.hp>0?tower:null);
   u.trackingDown=enemy?.state==='wounded';
   if(oldGoal!==u.hordeTarget){u.navPath=[];u.navUntil=-1;}
   u.hordeTargetUntil=this.time+.24+(u.id%9)*.015;
  }
  const target=u.hordeTarget;
  if(!target)return;
  const dx=target.x-u.x,dz=target.z-u.z;
  const separation=Math.hypot(dx,dz);
  const barricade=tower&&separation>0&&distance(u,tower)<=TOWER_FORTIFICATION.radius+TOWER_FORTIFICATION.width+profile.meleeRange
   ?this.reachableTowerBarricade(u,dx/separation,dz/separation,separation,profile.meleeRange):null;
  const aim=barricade??target;
  u.targetId=target.id;u.aimX=aim.x;u.aimZ=aim.z;
  if(Math.abs(aim.x-u.x)>3)u.facing=Math.sign(aim.x-u.x);
  if(u.bannerGas&&!mistCanSee(this,u,aim)){this.navigate(u,target,dt,true);return;}
  if(barricade)this.melee(u,barricade);
  else if(separation<=profile.meleeRange+(target===tower?tower.radius:0)&&!this.lineBlocked(u,target))this.melee(u);
  else this.navigate(u,target,dt,true);
 }
 reachableTowerBarricade(u,dx,dz,distanceToTarget,range){
  let closest=distanceToTarget,obstacle=null;
  for(const cover of this.covers){
   if(!cover.towerBarricade||!this.blocksCoverFor(cover,u.team))continue;
   const contact=rayBox(u.x,u.z,dx,dz,cover);
   if(contact<closest&&this.coverDistance(u,cover)<=range){closest=contact;obstacle=cover;}
  }
  return obstacle;
 }
 reinforcementBatch(){
  const {VEHICLE_BATCH_MIN:min,VEHICLE_BATCH_MAX:max}=this.config.mode==='ArmorConflict'?ARMOR_CONFLICT_RULES:BATTLE_RULES;
  const n=min+Math.floor(this.random()*(max-min+1));
  return hasUpgrade(this,'recruits')?Math.round(n*1.25):n;
 }
 dispatchVehicle(team,count,ownerFaction=this.config.playerFaction,{flank=null,rearStationId,forwardStop=null,expedited=false}={}){
  if(this.state.winner!==null)return null;
  const base=this.coalitionBase(ownerFaction);
  if(this.coalition&&(team!==0||!base))return null;
  const armor=this.config.mode==='ArmorConflict';
  const station=armor&&!flank&&rearStationId!==undefined?this.supplyStations.find(s=>s.team===team&&s.id===rearStationId):undefined;
  const active=this.vehicles.filter(v=>v.team===team&&Boolean(v.expedited)===expedited&&Boolean(v.flankRoute)===Boolean(flank)&&(!this.coalition||v.ownerFaction===ownerFaction));
  if(active.length&&(!station||active.length>=ARMOR_CONFLICT_RULES.VEHICLES_PER_WAVE||active.some(v=>v.rearStationId===undefined||v.rearStationId===station.id)))return null;
  if(count===undefined)count=this.reinforcementBatch();
  const vacancy=this.state.breakthrough?breachSeats(this,team):flank?Infinity:this.coalition?population(this)-this.coalitionCount(ownerFaction)
   :armor?population(this)-this.armorConflictInfantryCount(team):Infinity;
  const amount=Math.min(vacancy,Math.max(0,Math.floor(count)));if(amount<=0)return null;
  const humanVehicle=this.config.mode!=='Monster'||team===this.state.humanTeam;
  const heavyRoll=!flank&&humanVehicle&&heavySupportCount(this,team,ownerFaction)<heavySupportLimit(this)?this.random():1;
  const heavyChance=BATTLE_RULES.HEAVY_VEHICLE_CHANCE;
  // Split the successful part of the existing convoy roll into equal weapon slots.
  const heavyWeapon=heavyRoll<heavyChance?HEAVY_WEAPONS[Math.floor(heavyRoll/heavyChance*HEAVY_WEAPONS.length)]:null;
  const z=flank?.entry.z??base?.z??station?.z??this.depth/2,ownership=base?{ownerFaction}:{};
  const cargo=[];for(let i=0;i<amount;i++){const u=this.spawnUnit(team,{...ownership,reinforcement:true,x:team?this.width+140:-140,z,...(heavyWeapon&&i===0?{supportRole:'heavy',weapon:heavyWeapon}:{})});u.state='ride';u.invulnerable=true;this.setAnim(u,'ride');cargo.push(u);}
  const car={...ownership,id:++this.id,x:team?this.width+220:-220,z,h:0,team,cargo,state:'arriving',targetX:flank?.x??base?.x??(team?this.width-340:340),unloadTime:.35,w:205,d:88,trackDistance:0};
  if(expedited)car.expedited=true;
  if(station)car.rearStationId=station.id;
  if(this.state.breakthrough)routeBreachTruck(this,car);
  else if(flank)Object.assign(car,{flankRoute:[flank.entry,...flank.route],flankIndex:1,w:160,d:76});
  else if(!(station&&forwardStop&&planCanalConvoy(this,car,forwardStop))&&!this.usesLegacyFactions&&this.covers.some(c=>c.terrainSolid)){
   const entry=groundVehicleEntrance(this,car);
   if(entry){
    const target={x:car.targetX,z},path=this.route({...car,...entry},target);
    if(entry.z!==z||path.length!==1||distance(path[0],target)>1e-7){
     car.z=entry.z;car.terrainRoute=[{x:team?this.width+260:-260,z:entry.z},entry,...path];car.terrainIndex=1;
    }
   }
  }
  this.vehicles.push(car);this.emit('vehicle',{...ownership,team,count:amount,x:car.x,z:car.z});return car;
 }
 #dispatchArmorReinforcements(team){
  const state=this.state,{VEHICLES_PER_WAVE,VEHICLE_BATCH_MIN}=ARMOR_CONFLICT_RULES,INFANTRY_CAP=population(this);
  if(state.time<state.nextVehicle[team]||this.vehicles.some(vehicle=>vehicle.team===team&&!vehicle.flankRoute&&!vehicle.expedited))return;
  let free=Math.min(state.reserves[team],INFANTRY_CAP-this.armorConflictInfantryCount(team));
  if(free<=0)return;
  const stations=this.supplyStations.filter(station=>station.team===team);
  const forwardStop=canalRelayStop(this,team);
  const northIndex=forwardStop?stations.findIndex(station=>station.id.endsWith('-north')):-1;
  const truckCount=Math.min(VEHICLES_PER_WAVE,stations.length,free);
  for(let i=0;i<truckCount;i++){
   const forward=i===0&&northIndex>=0;
   const [station]=stations.splice(forward?northIndex:Math.floor(this.random()*stations.length),1);
   // Split a small final wave across both lanes when each truck can carry someone.
   const forSecond=i===0&&truckCount>1?Math.min(VEHICLE_BATCH_MIN,Math.floor(free/2)):0;
   const passengers=Math.min(this.reinforcementBatch(),free-forSecond);
   const truck=this.dispatchVehicle(team,passengers,undefined,{rearStationId:station.id,forwardStop:forward?forwardStop:null});
   if(!truck)continue;
   free-=truck.cargo.length;
   if(Number.isFinite(state.reserves[team]))state.reserves[team]-=truck.cargo.length;
   state.nextVehicle[team]=state.time+pace(this,state.armorStage===2?6.8:8);
  }
 }
 tick(dt,input={}){
  if(!Number.isFinite(dt)||dt<=0)return;const seconds=Math.min(dt,.25);if(this.state.paused)return;
  this.accumulator+=seconds;let loops=0;while(this.accumulator>=SIMULATION_STEP_SECONDS&&loops++<16){this.step(SIMULATION_STEP_SECONDS,input);this.accumulator-=SIMULATION_STEP_SECONDS;}
 }
 step(dt,input){
  if(this.state.paused||this.training?.phase==='complete')return;
  // Keep the occupant list current within this tick. Position and health are
  // checked on each read, since movement and combat can affect a seat mid-tick.
  this.#coverOccupants=new Map();
  try{
   this.#coverIndex=coverIndex(this);
   for(const u of this.units)if(u.covering)this.#trackCoverOccupant(u);
   this.#advanceBattle(dt,input);
  }finally{this.#blast=this.#survey=this.#aid=null;this.#coverOccupants=null;this.#coverIndex=null;this.#sectors=null;this.#opponents=null;this.#casualties=null;}
 }
 #advanceBattle(dt,input){
  this.state.time+=this.state.winner!==null?0:dt;
  updateSceneClock(this);
  if(this.training){advanceTraining(this,dt);if(this.training.phase==='complete')return;}
  if(this.front&&this.winner===null){
   advanceCookoffs(this);directFront(this);
   updateSquadOrders(this,this.units);updateSquadOrders(this,this.supports);
  }
  for(let i=this.abramsSmokeZones.length-1;i>=0;i--){
   if(this.abramsSmokeZones[i].visualEndsAt<=this.time)this.abramsSmokeZones.splice(i,1);
  }
  for(const c of this.covers){if(c.type==='pk'&&c.owner&&!this.units.some(u=>healthy(u)&&u.id===c.owner&&u.mounted===c))c.owner=null;}
  if(this.state.winner===null&&!this.training){advanceFieldCare(this,dt);updateFieldSupport(this,dt);updateDuties(this,dt);if(this.state.breakthrough)planBreach(this);}
  for(const list of [this.traces,this.effects])for(let i=list.length-1;i>=0;i--){list[i].life-=dt;if(list[i].life<=0)list.splice(i,1);}
  if(this.units.length+this.remains.length>48&&this.state.winner===null){
   const teams=[[],[]];this.#casualties=[];this.#aid=new Set();
   const survey=this.#survey=this.front&&this.units.length>95?new Map():null;
   for(const u of this.units){
    if(u.action)this.#aid.add(u);
    if(u.state==='wounded')this.#casualties.push(u);
    if((u.team===0||u.team===1)&&living(u)){
     teams[1-u.team].push(u);
     if(survey)survey.set(u.id,u);
    }
   }
   for(const a of this.supports)if(a.vehicleKind==='bradley'&&living(a)&&teams[1-a.team]){
    teams[1-a.team].push(a);
    if(survey)survey.set(a.id,a);
   }
   this.#opponents=teams;
  }
  let previous,oldX,oldZ;
  for(const u of this.units){
   if(previous&&this.#sectors)this.#sectors[1-previous.team]?.relocate(previous,oldX,oldZ);
   previous=u;oldX=u.x;oldZ=u.z;
   if(u.state==='ride'&&this.state.winner!==null)continue;
   u.animTime+=dt;
   if(this.training&&u.trainingDummy)continue;
   u.moving=false;
   if(u.toss&&this.time-u.toss.started>=THROW_POSE.duration)delete u.toss;
   if(this.training&&u.trainingStand&&u.id!==this.playerId)continue;
   // Carry one tick of overshoot through a burst so small promotion bonuses
   // survive fixed-rate simulation. Never bank time while idle.
   u.cooldown=(u.mounted||u.veteran)&&u.kind==='human'&&u.cooldown>0?u.cooldown-dt:Math.max(0,u.cooldown-dt);
   u.grenadeCooldown-=dt;u.rushCooldown-=dt;u.burstRest=(u.burstRest||0)-dt;u.rushTime=Math.max(0,(u.rushTime||0)-dt);u.fireTime=Math.max(0,(u.fireTime||0)-dt);
   if(u.state==='ride')continue;
   if(u.covering&&(!this.covers.some(c=>c.id===u.covering.coverId)||distance(u,u.covering)>12))this.releaseCover(u);
   if(u.parachute){
    u.h=Math.max(0,u.h-133*dt);
    if(u.h<=0||u.state==='death'||u.state==='wounded'){u.h=0;u.parachute=false;this.resolveCover(u,0,0);}
   }else if(!u.pounce&&(u.state!=='death'||u.thermobaricLaunch)&&(u.h>0||u.velocity.h>0)){
    u.h+=u.velocity.h*dt;u.velocity.h-=WORLD.gravity*dt;this.resolveCover(u,u.velocity.x*dt,u.velocity.z*dt);
    if(u.h<=0){u.h=0;u.velocity={x:0,z:0,h:0};if(u.thermobaricLaunch)u.thermobaricLaunch=false;}
   }
   if(u.state==='death'){this.releaseCover(u);this.dismount(u);continue;}
   if(this.state.winner===null&&u.state==='wounded'){
    u.downTime+=dt;u.bleedTime-=dt;
    if(u.faction==='Hanza'&&u.downTime>=8){u.hp=40;u.state='idle';delete u.casualty;u.downTime=0;u.bleedTime=0;this.setAnim(u,'idle');this.effect('heal',u);this.emit('revive',{unitId:u.id});}
    else if(u.bleedTime<=0&&!this.receivingAid(u)){this.hit(u,999,{kind:'bleed'});continue;}
   }
   if(u.kind==='tank'){
    if(this.state.winner===null){updateTank(this,u,dt,u.id===this.playerId?input:null);this.#emitArmorDamageSmoke(u);}
    else{u.moving=false;u.movementDirection=0;this.setAnim(u,'idle');}
    continue;
   }
   if(this.state.winner===null&&u.veteran?.level===3)veteranSurvival(u,this.time,dt);
   if(u.reloadTime>0){u.reloadTime=Math.max(0,u.reloadTime-dt);if(u.reloadTime===0){completeAmmoAssist(this,u);if(u.mounted){u.mounted.magSize=this.magazineCapacity(u);u.mounted.ammo=u.mounted.magSize;}else u.ammo=u.magSize;u.state='idle';this.setAnim(u,'idle');}}
   if(u.action){
    const t=this.#survey?.get(u.action.targetId)??this.units.find(a=>a.id===u.action.targetId);if(!t||t.hp<=0||(t!==u&&(distance(u,t)>100||t.state!=='wounded'))){u.action=null;u.state='idle';}
    else {
     u.actionTime-=dt;
     if(t.casualty&&t.state==='wounded'&&(t.casualty.aidAt!==this.time||u.actionTime<t.casualty.aidRemaining)){
      t.casualty.aidAt=this.time;t.casualty.aidRemaining=u.actionTime;
     }
     if(u.actionTime<=0){
      if(t!==u&&u.kind==='human'&&t.state==='wounded')dutyCredit(this,u,'rescues',1);
      delete t.downCall;delete t.contributors;
      t.hp=t.maxHp;if(t.state==='wounded'){t.state='idle';delete t.casualty;t.downTime=0;t.bleedTime=0;this.setAnim(t,'idle');if(t!==u&&u.kind==='human'){this.roundStats.recordRescue(u.team,u.ownerFaction??this.faction(u.team));if(this.state.breakthrough){if(!this.front)grantExperience(this,u,8);this.state.breakthrough.byTeam[u.team].rescues++;}}}if(Number.isFinite(u.medkits))u.medkits--;u.action=null;u.state='idle';this.effect('heal',t);this.emit('heal',{unitId:u.id,targetId:t.id});}}
   }
   if(this.state.winner!==null){if(healthy(u)&&u.h<=0&&!u.action&&!u.reloadTime){this.dismount(u);this.setAnim(u,'victory');}continue;}
   if(u.h>0&&!u.pounce)continue;
   updateStance(this,u,dt);
   if(u.supportRole==='runner'){advanceBannerAssault(this,u,dt,input);continue;}
   if(u.id===this.playerId)this.updatePlayer(u,dt,input);else this.updateAI(u,dt);
   if(!u.moving&&!u.action&&!u.reloadTime&&u.fireTime<=0&&healthy(u))this.setAnim(u,'idle');
  }
  this.#opponents=null;this.#casualties=null;this.#sectors=null;
  this.separateUnits();updateUltimates(this,dt);if(this.state.winner===null){this.#blast={};this.updateBullets(dt);this.updateGrenades(dt);updateTacticalSupport(this,dt,input);this.#blast=null;}
  if(this.coalition)advanceSiege(this);
  if(this.state.breakthrough)advanceBreakthrough(this,dt);
  // A battlefield wipe is resolved before an incoming passenger can arrive.
  if(this.state.winner===null)this.checkVictory();
  if(this.state.winner===null)for(const support of this.supports){
   if(support.vehicleKind==='bradley')this.#emitArmorDamageSmoke(support);
  }
  updateNuclearStrike(this,dt);
  if(this.state.winner!==null){
   this.bullets.length=0;this.supports=this.supports.filter(u=>this.isDeployedArmor(u)&&living(u));
   for(const armor of this.supports){armor.moving=false;armor.movementDirection=0;armor.order=null;armor.state='idle';}
   if(this.supportMissiles)this.supportMissiles.length=0;this.state.support.pending.length=0;
  }
  this.updateVehicles(dt);
  if(this.state.winner===null){
   if(!this.training){updateSupportCommander(this);this.updateMode(dt);updateLogistics(this);}
   deployPendingSupport(this);this.autoControl();
  }
  updateMissileSmoke(this,dt);
  let overflow=this.effects.length-180;
  if(overflow>0)this.effects=this.effects.filter(effect=>{
   const armorSparks=effect.type==='a10CannonImpact'&&effect.armorContact&&effect.life>effect.duration-GAU8_ARMOR_SPARK_SECONDS;
   if(overflow===0||effect.kind==='banner'||effect.kind==='bannerMist'||effect.type==='nuclearExplosion'||effect.type==='tankMuzzleSmoke'||effect.type==='siegeBreak'||effect.type==='siegeImpact'||armorSparks)return true;
   overflow--;
   return false;
  });
  tickFieldEffects(this,dt);tickScenery(this);
  if(this.state.winner===null)sampleField(this);
  this.updateRemains(dt);
 }
 updateRemains(dt){
  const finished=this.state.winner!==null;
  let expired=false;
  for(let i=this.armorWrecks.length-1;i>=0;i--){
   const wreck=this.armorWrecks[i];
   if(finished){
    // Fire and smoke dissipate on the results screen while the wreck stays visible.
    wreck.wreckEffectsAge=Math.min(ARMOR_WRECK_EFFECT_DURATION,(wreck.wreckEffectsAge??wreck.wreckVisualAge)+dt);
    continue;
   }
   if(wreck.deathAt!==this.time)wreck.wreckVisualAge+=dt;
   if(wreck.wreckVisualAge+1e-9>=ARMOR_WRECK_DURATION){
    recordFieldEvent(this,'wreck',wreck);expired||=wreck.kind==='tank';this.armorWrecks.splice(i,1);
   }
  }
  if(finished)return;
  // Keep rescue, the fall, burning and detonation physics on the live roster.
  // Retired sprites have no AI/collisions. Projectiles can still credit their owner.
  const retired=this.remains;
  let written=0;
  for(const u of retired){
   if(u.deathAt!==this.time)u.deadTime+=dt;
   if(u.deadTime+1e-9<corpseDuration(u))retired[written++]=u;
  }
  if(written!==retired.length){retired.length=written;this.remainsRevision++;}
  const largeBattle=this.coalition||this.config.mode==='ArmorConflict';
  let moved=null;
  for(const u of this.units){
   if(u.state!=='death'||u.kind==='tank')continue;
   if(u.deathAt!==this.time)u.deadTime=(u.deadTime??0)+dt;
   if(u.spentCharge||u.deadTime+1e-9>=corpseDuration(u)){expired=true;continue;}
   if(!largeBattle||u.deadTime<1||!(u.animTime>=1)||u.thermobaricLaunch||u.burning||isHordeBoss(u))continue;
   retired.push(u);(moved??=new Set()).add(u);
  }
  if(moved)this.remainsRevision++;
  if(moved||expired){
   this.units=this.units.filter(u=>u.state!=='death'||!(u.kind==='tank'
    ?u.wreckVisualAge+1e-9>=ARMOR_WRECK_DURATION:u.spentCharge||moved?.has(u)||u.deadTime+1e-9>=corpseDuration(u)));
  }
 }
 separateUnits(){
  const active=[],teams=new Map();
  for(let i=0;i<this.units.length;i++){
   const u=this.units[i];
   if(!healthy(u)||u.h>1||u.mounted)continue;
   active.push(i);
   if(!teams.has(u.team))teams.set(u.team,[]);
   teams.get(u.team).push(i);
  }
  if(teams.size<2)return;
  const [first,second]=teams;
  // Preserve the original order of pushes while skipping same-team pairs.
  for(const i of active){
   const a=this.units[i],opponents=teams.size===2?(a.team===first[0]?second[1]:first[1]):active;
   for(const j of opponents){
    if(j<=i)continue;
    const b=this.units[j];
    if(a.team===b.team)continue;
    const r=a.radius+b.radius;
    let dx=b.x-a.x,dz=b.z-a.z;
    if(Math.abs(dx)>=r||Math.abs(dz)>=r)continue;
    let d=Math.hypot(dx,dz);
    if(d>=r)continue;
    if(d<.001){dx=1;dz=(a.id%2?1:-1)*.1;d=Math.hypot(dx,dz);}
    const push=(r-d)*.5;
    this.resolveCover(a,-dx/d*push,-dz/d*push);
    this.resolveCover(b,dx/d*push,dz/d*push);
   }
  }
 }
 projectileObstacles(b,length){return localWalls(this.#coverIndex,this,b,length,length);}
 updateBullets(dt){updateBullets(this,dt);}
 damageCover(c,amount,attacker=null,kind='bullet',contact){
  if(contact)recordCoverMark(this,c,contact,amount);
  if(c?.terrainSolid||c?.type==='crate')return damageStructure(this,c,amount,contact);
  if(!c||!c.rearDefense||c.type!=='sandbag'||!Number.isFinite(c.hp)||c.hp<=0||!Number.isFinite(amount)||amount<=0)return 0;
  if(kind!=='blast'&&attacker?.team===c.team)return 0;
  const old=c.hp;c.hp=Math.max(0,c.hp-amount);this.emit('coverHit',{coverId:c.id,hp:c.hp,maxHp:c.maxHp,x:c.x,z:c.z});
  if(c.hp===0){ruinCover(this,c);recordFieldEvent(this,'sand',c);this.covers=this.covers.filter(other=>other!==c);for(const u of this.units){if(u.covering?.coverId===c.id||u.fieldCover?.coverId===c.id){this.releaseCover(u);u.fieldCover=null;u.fieldCoverNextAt=0;u.coverLostUntil=this.time+2;}u.navUntil=0;u.navPath=[];}if(this.fieldSupport)this.fieldSupport.nextAssignment=0;this.effect('spark',{x:c.x,z:c.z,h:25},{life:.25});this.emit('coverDestroyed',{coverId:c.id,team:c.team,x:c.x,z:c.z});}
  return old-c.hp;
 }
 updateGrenades(dt){
  for(let i=this.grenades.length-1;i>=0;i--){const g=this.grenades[i];g.ttl-=dt;g.x=clamp(g.x+g.vx*dt,8,this.width-8);g.z=clamp(g.z+g.vz*dt,8,this.depth-8);g.h+=g.vh*dt;g.vh-=WORLD.gravity*dt;
   if(g.h<=5){g.h=5;g.vh=Math.abs(g.vh)*.3;g.vx*=.75;g.vz*=.75;g.bounces++;if(g.bounces>5){g.vx*=.7;g.vz*=.7;}}
   if(g.h<85){for(const c of this.covers){if(this.blocksCoverFor(c,g.team)&&rectContains(g.x,g.z,c,4)){g.x-=g.vx*dt*1.5;g.z-=g.vz*dt*1.5;g.vx*=-.35;g.vz*=-.35;break;}}}
   if(g.toss)captureGrenadeRelease(this,g);
   if(g.ttl<=0){const creator=this.units.find(u=>u.id===g.creator)??this.remains.find(u=>u.id===g.creator)??{x:g.x,z:g.z,team:g.team,ownerFaction:g.ownerFaction};this.effect('explosion',g,{kind:'grenade',grenadeId:g.id,radius:235,life:1.12,duration:1.12,...(g.ace?{aceImpact:true}:{})});this.emit('explosion',{x:g.x,z:g.z});for(const u of this.blastCandidates(g,235)){if(!living(u)||this.coalition&&u.team===g.team)continue;const d=distance(u,g);if(d>235)continue;const blocked=this.lineBlocked(g,u),damage=85*(g.damageMultiplier??1)*(1-d/235)*(blocked?.35:1);this.hit(u,damage,{attacker:{...creator,x:g.x,z:g.z},kind:'blast',knockback:.5});}for(const c of [...this.covers]){if(!c.rearDefense||c.type!=='sandbag'||this.coalition&&c.team===g.team)continue;const d=this.coverDistance(g,c);if(d<235)this.damageCover(c,85*(g.damageMultiplier??1)*(1-d/235),creator,'blast');}this.grenades.splice(i,1);}
  }
 }
 updateVehicles(dt){
  if(this.state.winner!==null)return;
  for(let i=this.vehicles.length-1;i>=0;i--){const v=this.vehicles[i],direction=v.team?-1:1;
   // Next departure also waits for both trucks to return. Shorten the
   // actual cycle along with the timer, never the independent flank call.
   let remaining=this.state.armorStage===2&&!v.flankRoute?dt/.85:dt;
   if(this.front&&!v.flankRoute&&!v.expedited)remaining/=pace(this,1);
   if(v.canalRearIndex!==undefined&&v.state==='arriving')recheckCanalConvoy(this,v,dt);
   let routed=v.flankRoute||v.terrainRoute;
   if(v.state==='arriving'){
    const motion=routed?advanceTransportPath(v,remaining,v.flankRoute?PACIFIC_SUPPORT_RULES.TRANSPORT_SPEED:220):advanceTransportLeg(v,{x:v.targetX,z:v.z},remaining,220,1);
    remaining=Math.max(0,remaining-motion.elapsed);
    if(motion.arrived){
     v.state='unloading';
     if(v.canalExitRoute){routed=v.terrainRoute=v.canalExitRoute;delete v.canalExitRoute;}
    }
   }
   if(v.state==='unloading'&&v.canalRearIndex!==undefined&&!canalRelayStop(this,v.team))fallBackCanalConvoy(this,v);
   if(v.state==='unloading'){
    v.routeSpeed=0;
    const wait=Math.min(remaining,Math.max(0,v.unloadTime));
    v.unloadTime-=wait;remaining-=wait;
    if(v.unloadTime<=0&&v.cargo.length){
     const u=v.cargo.shift(),offset=v.flankRoute?((u.id%4)-1.5)*28:((u.laneZ??v.z)-v.z)*.22;
     u.x=clamp(v.x-direction*(v.flankRoute?72:110),30,this.width-30);u.z=clamp(v.z+offset,30,this.depth-30);
     u.state='idle';u.invulnerable=false;if(v.flankRoute)u.h=0;
     this.setAnim(u,'idle');this.resolveCover(u,0,0);v.unloadTime=.55;
    }
    if(v.cargo.length===0){v.state='leaving';if(routed)v[v.flankRoute?'flankIndex':'terrainIndex']=routed.length-2;}
   }
   if(v.state==='leaving'&&remaining>0){
    const motion=routed?advanceTransportPath(v,remaining,v.flankRoute?PACIFIC_SUPPORT_RULES.TRANSPORT_SPEED:250):advanceTransportLeg(v,{x:v.team?this.width+260:-260,z:v.z},remaining,250,-1);
    if(motion.arrived)this.vehicles.splice(i,1);
   }
   v.cargo.forEach((u,n)=>{const columns=Math.min(4,v.cargo.length),column=n%4,row=Math.floor(n/4);u.x=v.x+(column-(columns-1)/2)*30;u.z=v.z+(row-.5)*26;u.h=20;});
  }
 }
 updateMode(dt){
  const s=this.state,mode=this.config.mode;
  if(s.winner!==null)return;
  if(s.breakthrough){reinforceBreach(this);return;}
  if(this.coalition){
   updateMonsterHorde(this);
   offerGrowth(this);
   for(const faction of this.coalitionFactions){
    if(s.time<s.coalitionVehicleAt[faction]||this.coalitionCount(faction)>=population(this))continue;
    if(this.dispatchVehicle(0,undefined,faction))s.coalitionVehicleAt[faction]=s.time+pace(this,8);
   }
   return;
  }
  if(mode==='Monster'){
   if(s.time>=s.nextMonster){const current=this.units.filter(u=>u.team===s.monsterTeam&&u.hp>0).length,n=Math.min(BATTLE_RULES.MONSTER_CAP-current,BATTLE_RULES.MONSTER_WAVE_BASE+BATTLE_RULES.MONSTER_WAVE_GROWTH*Math.floor(s.time/30));for(let i=0;i<n;i++)this.spawnUnit(s.monsterTeam,{kind:'monster',x:s.monsterTeam?this.width-35:35,z:this.rand(70,this.depth-70)});s.nextMonster+=10;s.waves++;}
   const humans=this.units.filter(u=>u.team===s.humanTeam&&u.hp>0).length;
   if(s.time>=s.nextVehicle[s.humanTeam]&&humans<BATTLE_RULES.HUMAN_CAP&&!this.vehicles.some(v=>v.team===s.humanTeam)){this.dispatchVehicle(s.humanTeam,Math.min(this.reinforcementBatch(),BATTLE_RULES.HUMAN_CAP-humans));s.nextVehicle[s.humanTeam]=s.time+8;}
  }else if(mode==='ArmorConflict'){
   updateCanalRelay(this,dt);
   updateArmorBattle(this,dt);
   this.#dispatchArmorReinforcements(0);this.#dispatchArmorReinforcements(1);
  }else if(isReinforcementMode(mode)||mode==='Attack'){
   for(let t=0;t<2;t++){const active=this.units.filter(u=>u.team===t&&u.hp>0&&!u.steelFlood&&u.supportRole!=='runner').length;if(active<BATTLE_RULES.BATTLE_CAP&&s.reserves[t]>0&&s.time>=s.nextVehicle[t]&&!this.vehicles.some(v=>v.team===t&&!v.flankRoute&&!v.expedited)){const n=Math.min(this.reinforcementBatch(),BATTLE_RULES.BATTLE_CAP-active,s.reserves[t]);this.dispatchVehicle(t,n);if(Number.isFinite(s.reserves[t]))s.reserves[t]-=n;s.nextVehicle[t]=s.time+8;}}
  }else if(mode==='Capture'){
   const near=[0,0];for(const u of this.units)if(healthy(u)&&distance(u,this.objective)<=this.objective.r)near[u.team]++;
   if(near[0]&&!near[1])s.capture=clamp(s.capture-dt/4,-1,1);else if(near[1]&&!near[0])s.capture=clamp(s.capture+dt/4,-1,1);
   if(s.capture===-1)s.captureOwner=0;if(s.capture===1)s.captureOwner=1;if(s.captureOwner===0&&s.capture>=0||s.captureOwner===1&&s.capture<=0)s.captureOwner=null;
   if(!(near[0]&&near[1])&&s.captureOwner!==null)s.score[s.captureOwner]+=dt;
   this.objective.progress=s.capture;this.objective.owner=s.captureOwner;
   for(let t=0;t<2;t++){if(s.score[t]>=90)this.finish(t,'占领获胜');const n=this.units.filter(u=>u.team===t&&u.hp>0).length;if(n<BATTLE_RULES.CAPTURE_REFILL_THRESHOLD&&s.reserves[t]>0&&s.time>=s.nextVehicle[t]){const amount=Math.min(BATTLE_RULES.CAPTURE_BATCH,BATTLE_RULES.CAPTURE_CAP-n,s.reserves[t]);for(let k=0;k<amount;k++){this.spawnUnit(t);s.reserves[t]--;}s.nextVehicle[t]=s.time+10;}}
  }
 }
 checkVictory(){
  if(this.training)return;
  if(this.state.breakthrough)return checkBreachVictory(this);
  const tower=this.state.signalTower;
  if(tower){
   if(tower.hp<=0)this.finish(this.state.monsterTeam,'信号塔已被摧毁');
   else if(closeMonsterSpawn(this)&&this.monsterCount()===0&&!this.state.horde?.siege?.stones.length)this.finish(this.state.humanTeam,'守塔成功，怪物已清除');
   return;
  }
  const counts=[0,0];for(const u of this.units)if(living(u)&&u.supportRole!=='runner'&&u.ultimateKind!=='tide')counts[u.team]++;
  for(const u of this.supports)if(this.isDeployedArmor(u)&&living(u))counts[u.team]++;
  if(counts[0]===0&&counts[1]===0)this.finish('draw','双方全灭');else if(counts[0]===0)this.finish(1,'敌方全灭');else if(counts[1]===0)this.finish(0,'敌方全灭');
 }
 finish(winner,message='战斗结束'){
  if(this.state.winner!==null)return;
  this.state.winner=winner;this.state.ultimates=[];resetRecon(this);cancelNuclearStrike(this);clearIncendiaryFire(this);
  this.abramsSmokeZones.length=0;
  this.state.message=message;
  for(const u of this.units){
   delete u.abramsSmokeUntil;
   if(u.pounce){delete u.pounce;u.h=0;u.moving=false;}
   if(healthy(u)&&!u.action&&!u.reloadTime){this.dismount(u);this.setAnim(u,'victory');}
  }
  this.emit('victory',{winner});
 }
 autoControl(){if(this.spectating||Number(this.config.playerTeam)!==0&&Number(this.config.playerTeam)!==1)return;if(this.player&&this.player.hp>0)return;const unit=this.units.find(u=>!isBannerAssaultUnit(u)&&this.canControl(u))??this.supports.find(u=>!isBannerAssaultUnit(u)&&this.canControl(u));if(unit)this.control(unit);}
}
