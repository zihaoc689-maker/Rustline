import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {BULLET_SPEEDS,SHOT_SPREAD_RULES,TANK_CANNON_SPREAD_RULES,WEAPON_SPREAD_PROFILES,weaponRange,weaponSpread} from '../ballistics.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {BRADLEY_RULES,supportAccount,updateTacticalSupport} from '../tactical-support.js';
import {factionSupportDefinition,vehicleSnareSpeedMultiplier} from '../faction-support.js';
import {detonateMissile} from '../missile-support.js';
import {initializeVehicleAim,VEHICLE_TRAVERSE_SPEEDS} from '../vehicle-aim.js';
import {groundVehicleHitVolumes,groundVehicleHull} from '../ground-vehicle-collision.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);

function game(leftFaction,rightFaction='US',legacyFactions=false){
 const g=new Game({mode:'Battle',leftFaction,rightFaction,playerTeam:-1,seed:15917},{legacyFactions});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
 return g;
}

function armor(g,team=0){
 g.state.support.points[team]=160;
 assert.equal(g.requestSupport(team,'armor',{x:g.width/2,z:570}).ok,true);
 const vehicle=g.supports.at(-1);
 // Explicit finite hold and reverse phases keep the motion-sensitive weapon tests deterministic.
 Object.assign(vehicle,{persistentArmor:false,x:vehicle.centerX,phase:'holding',movementDirection:0});
 return vehicle;
}

function tank(g,team,x,z=570){
 const vehicle=g.spawnUnit(team,{kind:'tank',x,z});
 vehicle.deploymentComplete=true;
 vehicle.remote.cooldown=vehicle.coax.cooldown=Infinity;
 return vehicle;
}

function supportStep(g,dt=1/60){
 g.state.time+=dt;
 updateTacticalSupport(g,dt);
}

function fireTank(g,shooter,target){
 shooter.cannon.cooldown=0;
 updateTank(g,shooter,1,{fire:true,aim:target});
 g.updateBullets(1);
}

function fireAtArmor(g,actor,target,roll){
 const random=g.random;
 g.random=()=>.5;
 actor.cooldown=0;
 assert.equal(g.fire(actor,target),true);
 const projectile=g.bullets.at(-1);
 g.random=roll;
 g.updateBullets(1);
 g.random=random;
 return projectile;
}

test('Abrams deflects direct main cannon rounds from tanks, IFVs, and BMPT even below sixty percent HP',()=>{
 for(const [faction,key,side] of [['Russia','AbramsCannon',1],['Europe','BradleyCannon',1],['Russia','BMPTAutocannon',1],['Europe','BradleyCannon',0]]){
  const g=side===1?game(faction):game('US',faction),origin=side===1?1200:2400;
  const target=tank(g,side,1800),splash=g.spawnUnit(side,{x:1800,z:610});
  target.hp=1100;g.state.time=10;
  const attacker=key==='AbramsCannon'?tank(g,1-side,origin):armor(g,1-side);
  Object.assign(attacker,{x:origin,z:570});
  const cannon=attacker.cannon;
  assert.equal(cannon.weapon,key);
  Object.assign(cannon,{x:origin,z:570,armorTractionDebuff:key==='AbramsCannon'});
  let rolls=0;
  const projectile=fireAtArmor(g,cannon,target,()=>{rolls++;return .1499;});
  assert.equal(rolls,1);
  assert.equal(target.hp,1100);
  assert.equal(splash.hp,splash.maxHp);
  assert.equal(target.tractionSlowUntil,undefined);
  near(target.ricochetFeedbackUntil,10.9);
  const event=g.events.find(e=>e.type==='armorRicochet'),impact=g.events.find(e=>e.type==='bulletImpact');
  const effect=g.effects.find(e=>e.type==='armorRicochet');
  assert.equal(event.targetId,target.id);
  assert.equal(event.weapon,key);
  assert.equal(impact.targetId,target.id);
  assert.equal(impact.ricochet,true);
  assert.equal(impact.explosive,false);
  assert.equal(effect.x,projectile.x);
  assert.equal(effect.h,projectile.h);
  assert.equal(effect.life,effect.duration);
  near(effect.incomingX,side===1?1:-1);
  near(effect.dx,-effect.incomingX);
  near(Math.hypot(effect.dx,effect.dz),1);
  assert.equal(g.bullets.length,0);
  assert.ok(!g.effects.some(e=>e.type==='cannonExplosion'));
  assert.ok(!g.events.some(e=>e.type==='explosion'));
 }
});

test('ricochet rolls independently and a failed roll retains regular Abrams armor and blast damage',()=>{
 const g=game('Russia'),shooter=tank(g,0,1200),target=tank(g,1,1800);
 target.hp=target.maxHp=100000;
 let rolls=0;
 for(const roll of [.1499,.15,.02,.90]){
  const hp=target.hp;
  const projectile=fireAtArmor(g,shooter.cannon,target,()=>{rolls++;return roll;});
  const damage=roll<.15?0:projectile.damage*1.5*TANK_RULES.BLAST_MULTIPLIER*.8;
  near(hp-target.hp,damage);
 }
 assert.equal(rolls,4);
 assert.equal(g.events.filter(e=>e.type==='armorRicochet').length,2);
 assert.equal(g.events.filter(e=>e.type==='explosion').length,2);
});

test('T-90M and Leopard 2 deflect main cannon impacts below a five percent roll',()=>{
 for(const [faction,variant] of [['Russia','ru'],['Europe','eu']]){
  const g=game('US',faction),target=tank(g,1,1800),shooter=tank(g,0,1200);
  assert.equal(target.supportFaction,variant);
  target.hp=2000;
  g.state.time=10;
  let rolls=0;
  fireAtArmor(g,shooter.cannon,target,()=>{rolls++;return .0499;});
  assert.equal(target.hp,2000);
  near(target.ricochetFeedbackUntil,10.9);
  assert.equal(g.events.findLast(e=>e.type==='armorRicochet').targetId,target.id);
  assert.equal(g.events.findLast(e=>e.type==='bulletImpact').ricochet,true);
  assert.equal(g.events.filter(e=>e.type==='explosion').length,0);
  const projectile=fireAtArmor(g,shooter.cannon,target,()=>{rolls++;return .05;});
  near(2000-target.hp,projectile.damage*1.5*TANK_RULES.BLAST_MULTIPLIER);
  assert.equal(rolls,2);
  assert.equal(g.events.filter(e=>e.type==='armorRicochet').length,1);
  assert.equal(g.events.filter(e=>e.type==='explosion').length,1);
 }
});

test('ricochet excludes bullets, missile splash, intercepted shots, and IFV targets',()=>{
 const unexpectedRoll=()=>assert.fail('this hit must not roll for ricochet');
 const g=game('Russia'),shooter=tank(g,0,1200),abrams=tank(g,1,1800);
 for(const actor of [shooter.coax,shooter.remote]){
  const hp=abrams.hp;
  fireAtArmor(g,actor,abrams,unexpectedRoll);
  assert.ok(abrams.hp<hp);
 }
 const primary=g.spawnUnit(0,{x:1200,z:570,weapon:'AK'});
 const bulletHP=abrams.hp;
 fireAtArmor(g,primary,abrams,unexpectedRoll);
 assert.ok(abrams.hp<bulletHP);

 const splashHP=abrams.hp;
 fireAtArmor(g,shooter.cannon,{x:1800,z:720},unexpectedRoll);
 assert.ok(abrams.hp<splashHP);
 const beforeMissile=abrams.hp;
 detonateMissile(g,{x:abrams.x,z:abrams.z,team:0},{damage:100,radius:190});
 near(beforeMissile-abrams.hp,40);

 const wall={id:'cover',type:'wall',terrainSolid:true,x:1640,z:570,w:12,d:130,h:90};
 g.covers=[wall];
 const againstCover=abrams.hp;
 fireAtArmor(g,shooter.cannon,abrams,unexpectedRoll);
 assert.ok(abrams.hp<againstCover);
 assert.equal(g.events.findLast(e=>e.type==='bulletImpact').coverId,wall.id);
 assert.equal(abrams.ricochetFeedbackUntil,undefined);
 assert.ok(!g.events.some(e=>e.type==='armorRicochet'));

 const modern=game('US','Europe'),ifv=armor(modern,1),friendly=tank(modern,0,ifv.x-600);
 fireAtArmor(modern,friendly.cannon,ifv,unexpectedRoll);
 assert.ok(ifv.hp<ifv.maxHp);
 assert.equal(ifv.ricochetFeedbackUntil,undefined);

 const legacy=game('Normal','Normal',true),oldTarget=tank(legacy,1,1800),oldShooter=tank(legacy,0,1200);
 fireAtArmor(legacy,oldShooter.cannon,oldTarget,unexpectedRoll);
 assert.ok(oldTarget.hp<oldTarget.maxHp);
});

test('each infantry fighting vehicle card exposes its model passive',()=>{
 for(const [faction,armorName] of [['Normal','驻位压制'],['Communist','集中火力'],['Hanza','行进稳定'],['Pacific','应急脱离与遮蔽整备']]){
  const g=game(faction);
  const support=factionSupportDefinition(g,0,'armor',{label:'',description:''});
  assert.equal(support.vehiclePassive.label,armorName);
  assert.match(support.vehiclePassive.description,/%/);
  assert.equal(support.vehiclePassive.groups,undefined);
 }
});

test('all four tank cards expose individual passives under the three common conditions',()=>{
 const tanks=[
  ['Normal','US',[['快速维修','贫铀贯穿弹','跳弹'],['爆反装甲','装甲护航'],['应急机动','撤离烟幕']]],
  ['Communist','Russia',[['履带震损','愈战愈勇','跳弹'],['灵活跟瞄','接力集火'],['临界火力','近距警戒']]],
  ['Hanza','Europe',[['射程强化','稳固射击','跳弹'],['远程优势','远距校准'],['低血量装甲','韧性底盘','紧急维修']]],
  ['Pacific','Pacific',[['主动防御','战场维修','跳弹'],['行进射击','火力回补'],['受击机动','快速装填']]],
 ];
 const definition={label:'艾布拉姆斯主战坦克',description:'艾布拉姆斯坦克永久驻场。',cost:600,cooldown:80};
 const passives=new Map();
 for(const [faction,ownerFaction,names] of tanks){
  const card=factionSupportDefinition(game(faction),0,'tank',definition);
  const coalition=new Game({mode:'Monster',playerFaction:ownerFaction});
  assert.equal(card.cost,faction==='Pacific'?450:definition.cost);
  assert.equal(card.cooldown,definition.cooldown);
  assert.equal(factionSupportDefinition(coalition,0,'tank',definition).vehiclePassive,card.vehiclePassive);
  assert.deepEqual(card.vehiclePassive.groups.map(group=>group.condition),['常驻被动技能：','生命值＞60%时：','生命值＜30%时：']);
  assert.deepEqual(card.vehiclePassive.groups.map(group=>group.skills.map(skill=>skill.name)),names);
  const skills=card.vehiclePassive.groups.flatMap(group=>group.skills);
  assert.ok(skills.every(skill=>skill.effect.endsWith('。')));
  assert.equal(new Set(skills.map(skill=>skill.name)).size,skills.length);
  passives.set(faction,Object.fromEntries(skills.map(skill=>[skill.name,skill.effect])));
 }
 assert.match(passives.get('Normal').爆反装甲,/达到 60% 即生效/);
 assert.match(passives.get('Hanza').紧急维修,/低于 10%.*0\.8 秒.*20%.*75 秒/);
 assert.match(passives.get('Pacific').受击机动,/直击.*15%.*2 秒/);
});

test('Abrams repairs 300 HP per second at its own station vs 240 for other tanks',()=>{
 for(const [faction,legacy,rate] of [['Normal',false,300],['Russia',false,240],['Europe',false,240],['Normal',true,240]]){
  const g=game(faction,'Normal',legacy),[own,other]=g.supplyStations;
  const vehicle=tank(g,0,other.x,other.z);
  vehicle.hp=2100;
  updateTank(g,vehicle,1,{});
  assert.equal(vehicle.hp,2100);
  Object.assign(vehicle,{x:own.x,z:own.z});
  updateTank(g,vehicle,1,{});
  near(vehicle.hp,2100+rate);
  vehicle.hp=vehicle.maxHp-10;
  updateTank(g,vehicle,1,{});
  assert.equal(vehicle.hp,5000);
 }
});

test('Abrams reactive armor uses pre-hit health and reactivates after repairs reach sixty percent',()=>{
 const g=game('US'),base=g.supplyStations[0],vehicle=tank(g,0,base.x,base.z),attacker={team:1};
 const hit=kind=>g.hit(vehicle,100,{attacker,kind});
 for(const [kind,damage] of [['bullet',22.4],['blast',40],['burn',40]]){
  vehicle.hp=3500;
  near(hit(kind),damage);
 }
 vehicle.hp=3000;
 near(hit('blast'),40);
 near(vehicle.hp,2960);
 near(hit('blast'),50);
 vehicle.hp=2999;
 near(hit('bullet'),28);
 vehicle.hp=2850;
 updateTank(g,vehicle,.5,{});
 near(vehicle.hp,3000);
 near(hit('burn'),40);
 vehicle.hp=vehicle.maxHp;
 g.killUnit(vehicle,attacker);
 assert.equal(vehicle.state,'death');
 assert.equal(vehicle.hp,0);
});

test('reactive armor belongs to modern Abrams tanks on either side only',()=>{
 const g=game('Europe','US'),leopard=tank(g,0,1200),abrams=tank(g,1,3500),bradley=armor(g,1);
 near(g.hit(leopard,100,{attacker:{team:1},kind:'blast'}),50);
 near(g.hit(abrams,100,{attacker:{team:0},kind:'blast'}),40);
 near(g.hit(bradley,100,{attacker:{team:0},kind:'blast'}),65);
 const legacy=game('Normal','Fascist',true),oldAbrams=tank(legacy,0,1200);
 near(legacy.hit(oldAbrams,100,{attacker:{team:1},kind:'blast'}),50);
});

test('Bradley parked suppression applies to its cannon anywhere on the map',()=>{
 for(const parkedAtCenter of [true,false]){
  const g=game('US'),vehicle=armor(g);
  if(!parkedAtCenter)vehicle.x-=210;
  vehicle.cannon.cooldown=0;
  tank(g,1,vehicle.x+400);
  for(let i=0;i<240;i++)supportStep(g);
  assert.equal(vehicle.cannonShots,10);assert.equal(vehicle.mgShots,0);
  near(vehicle.cannon.shotInterval,1/(WEAPONS.BradleyCannon.rate*1.15));
  vehicle.phase='reversing';vehicle.cannon.cooldown=0;
  supportStep(g);
  near(vehicle.cannon.shotInterval,1/WEAPONS.BradleyCannon.rate);
 }
});

test('T-90M direct hits slow both enemy armor classes by 25 percent for three seconds and refresh the effect',()=>{
 const g=game('Russia'),shooter=tank(g,0,1200),first=tank(g,1,1850),second=armor(g,1);
 const ally=tank(g,0,1700,700),soldier=g.spawnUnit(1,{x:1850,z:710});
 g.state.time=2;fireTank(g,shooter,first);
 assert.equal(first.tractionSlowUntil,5);
 near(g.moveSpeed(first),TANK_RULES.SPEED*.75);
 assert.equal(ally.tractionSlowUntil,undefined);
 assert.equal(soldier.tractionSlowUntil,undefined);
 g.state.time=4.25;
 near(g.moveSpeed(first),TANK_RULES.SPEED*.75);
 fireTank(g,shooter,first);
 assert.equal(first.tractionSlowUntil,7.25);
 near(g.moveSpeed(first),TANK_RULES.SPEED*.75);
 g.state.time=7.25;
 assert.equal(vehicleSnareSpeedMultiplier(first,g.time),1);
 near(g.moveSpeed(first),TANK_RULES.SPEED);
 first.x=950;second.x=1850;
 fireTank(g,shooter,second);
 assert.equal(second.tractionSlowUntil,10.25);
 second.burning={remaining:10};
 const before=second.x;second.phase='reversing';second.cannon.cooldown=Infinity;
 supportStep(g,.5);
 near(second.x-before,BRADLEY_RULES.SPEED*.75*.75*.5);
});

test('all tank mounts and the BMPT prioritize eligible armor in their own ranges',()=>{
 const g=game('Russia'),t90=tank(g,0,1350),infantry=g.spawnUnit(1,{x:1670,z:585});
 const enemyArmor=armor(g,1);
 const hullCenterX=vehicle=>{
  const [{minX,maxX}]=groundVehicleHitVolumes(vehicle);
  return (minX+maxX)/2;
 };
 const infantryAimX=(game,gun,target)=>(infantryFiringPoint(game,gun,target)??target).x;
 Object.assign(enemyArmor,{x:2100,z:570});
 updateTank(g,t90,.3);
 assert.equal(t90.cannonAimX,hullCenterX(enemyArmor));
 assert.equal(t90.remoteAimX,hullCenterX(enemyArmor));

 enemyArmor.x=2570;
 updateTank(g,t90,.3);
 assert.equal(t90.cannonAimX,hullCenterX(enemyArmor));
 near(t90.remoteAimX,infantryAimX(g,t90.remote,infantry));

 Object.assign(enemyArmor,{x:1400,z:1070});
 updateTank(g,t90,.65);
 near(t90.cannonAimX,infantryAimX(g,t90.cannon,infantry));
 assert.equal(t90.remoteAimX,hullCenterX(enemyArmor));

 Object.assign(enemyArmor,{x:2100,z:570});
 updateTank(g,t90,.65,{fire:true,aim:infantry});
 assert.equal(t90.cannonAimX,infantry.x);
 assert.equal(t90.remoteAimX,hullCenterX(enemyArmor));

 const bmpt=armor(g);
 Object.assign(enemyArmor,{x:bmpt.x+755,z:bmpt.z,phase:'holding',stopRemaining:100});
 Object.assign(infantry,{x:bmpt.x+165,z:bmpt.z+56});
 g.spawnUnit(1,{x:infantry.x+12,z:infantry.z});
 supportStep(g,.3);
 assert.equal(bmpt.cannonTargetId,enemyArmor.id);
 assert.equal(bmpt.machineGun,undefined);

 enemyArmor.x=bmpt.x+1110;
 supportStep(g,.3);
 assert.equal(bmpt.cannonTargetId,enemyArmor.id);

 enemyArmor.hp=0;
 supportStep(g,.3);
 assert.equal(bmpt.cannonTargetId,infantry.id);

 for(const faction of ['US','Europe']){
  const comparison=game(faction),other=tank(comparison,0,1350),closer=comparison.spawnUnit(1,{x:1670,z:585});
  const enemyIfv=armor(comparison,1);
  Object.assign(enemyIfv,{x:2100,z:710});
  updateTank(comparison,other,.3);
  assert.equal(other.cannonAimX,hullCenterX(enemyIfv),faction);
  assert.equal(other.remoteAimX,hullCenterX(enemyIfv),faction);
  updateTank(comparison,other,.3,{aim:closer});
  assert.equal(other.cannonAimX,closer.x,faction+' preserves manual main-gun aim');
  assert.equal(other.remoteAimX,hullCenterX(enemyIfv),faction+' still prioritizes armor in the automatic mount');

  comparison.covers.push({id:++comparison.id,terrainSolid:true,type:'building',x:1900,z:670,w:88,d:120});
  updateTank(comparison,other,.3);
  near(other.cannonAimX,infantryAimX(comparison,other.cannon,closer));
  near(other.remoteAimX,infantryAimX(comparison,other.remote,closer));
 }
});

test('T-90M main cannon limits splash to 200 and deals 30 percent extra damage to armor',()=>{
 const g=game('Russia','Europe'),shooter=tank(g,0,1200),direct=tank(g,1,1900),splash=armor(g,1);
 const soldier=g.spawnUnit(1,{x:1850,z:670}),outside=g.spawnUnit(1,{x:1850,z:805}),friendly=tank(g,0,1850,690);
 Object.assign(splash,{x:1840,z:700});
 for(const unit of [direct,splash,soldier,outside,friendly])unit.hp=unit.maxHp=100000;
 g.state.time=2;
 fireTank(g,shooter,direct);
 const impact=g.events.find(e=>e.type==='bulletImpact'&&e.weapon==='AbramsCannon');
 const radius=200,falloff=distance=>Math.max(.2,1-distance/radius);
 const hull=groundVehicleHull(splash);
 const hullDistance=Math.hypot(Math.max(hull.minX-impact.x,0,impact.x-hull.maxX),Math.max(hull.minZ-impact.z,0,impact.z-hull.maxZ));
 assert.equal(impact.targetId,direct.id);
 assert.equal(g.events.find(e=>e.type==='explosion'&&e.weapon==='AbramsCannon').radius,radius);
 near(direct.maxHp-direct.hp,860*1.5*TANK_RULES.BLAST_MULTIPLIER*1.30);
 near(splash.maxHp-splash.hp,860*1.5*falloff(hullDistance)*BRADLEY_RULES.BLAST_MULTIPLIER*1.30);
 near(soldier.maxHp-soldier.hp,860*.5*falloff(Math.hypot(soldier.x-impact.x,soldier.z-impact.z)));
 assert.equal(outside.hp,outside.maxHp);
 assert.equal(friendly.hp,friendly.maxHp);
 assert.equal(direct.tractionSlowUntil,5);
 assert.equal(splash.tractionSlowUntil,undefined);
});

test('T-90M and BMPT use their adjusted blasts in all public modes',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const g=new Game({mode,leftFaction:'Russia',rightFaction:'Europe',playerFaction:'Russia',playerTeam:-1,seed:18719});
  g.units=[];g.covers=[];g.random=()=>.5;
  const aim={x:1700,z:570},shooter=tank(g,0,1200),owner=g.coalition?'Russia':undefined;
  updateTank(g,shooter,1,{fire:true,aim});
  assert.equal(g.bullets.pop().blastRadius,200,mode);
  const {slot}=supportAccount(g,0,owner);
  g.state.support.points[slot]=160;
  assert.equal(g.requestSupport(0,'armor',aim,owner).ok,true,mode);
  const bmpt=g.supports[0];
  Object.assign(bmpt,{x:1200,z:570});
  const cannon=bmpt.autocannons[0];
  Object.assign(cannon,{x:1200,z:570});
  const targetKind=g.coalition?'monster':'human';
  const splash=g.spawnUnit(1,{kind:targetKind,x:1700,z:620}),outside=g.spawnUnit(1,{kind:targetKind,x:1700,z:638});
  assert.equal(g.fire(cannon,aim),true,mode);
  const shell=g.bullets[0];
  assert.equal(shell.blastRadius,60,mode);
  near(shell.damage,54);
  g.updateBullets(.5);
  near(splash.maxHp-splash.hp,10.8);
  assert.equal(outside.hp,outside.maxHp,mode);
 }
});

test('BMPT adds 15 percent at the fourth confirmed direct armor hit and two points per successive hit',()=>{
 const g=game('Russia'),vehicle=armor(g),target=tank(g,1,vehicle.x+500),rival=tank(g,1,vehicle.x+600,700);
 target.hp=target.maxHp=rival.hp=rival.maxHp=100000;
 function shot(time,focus){
  target.x=vehicle.x+(focus===target?500:650);
  rival.x=vehicle.x+(focus===rival?500:650);
  target.z=rival.z=570;
  vehicle.autocannonCooldown=0;
  for(const actor of vehicle.autocannons)actor.cooldown=0;
  g.state.time=time;
  updateTacticalSupport(g,1/60);
  const hp=focus.hp;
  g.updateBullets(.5);
  return hp-focus.hp;
 }
 const plain=shot(1,target);
 assert.equal(WEAPONS.BMPTAutocannon.armoredDamageMultiplier,.8);
 near(plain,54*TANK_RULES.BLAST_MULTIPLIER*.8*.8);
 for(const t of [1.22,1.44])near(shot(t,target),plain);
 near(shot(1.66,target),plain*1.15);
 near(shot(1.88,target),plain*1.17);
 near(shot(2.10,target),plain*1.19);
 near(shot(2.32,target),plain*1.21);
 assert.equal(vehicle.focusBurst.hits,7);
 near(shot(2.56,rival),plain);
 near(shot(2.78,target),plain);
 for(const t of [3,3.22])near(shot(t,target),plain);
 target.invulnerable=true;
 near(shot(3.44,target),0);
 target.invulnerable=false;
 near(shot(3.66,target),plain*1.15);
 assert.equal(vehicle.focusBurst.hits,4);
 near(shot(5.15,target),plain*1.17);
 assert.equal(vehicle.focusBurst.hits,5);
 near(shot(6.66,target),plain);
 assert.equal(vehicle.focusBurst.hits,1);
});

test('BMPT splash to a nearby enemy hull applies the armor penalty without interrupting focus',()=>{
 const g=game('Russia'),vehicle=armor(g),target=tank(g,1,vehicle.x+500),splash=tank(g,1,target.x-22,670);
 target.hp=target.maxHp=splash.hp=splash.maxHp=100000;
 const damage=[];
 for(let i=0;i<5;i++){
  vehicle.autocannonCooldown=0;
  vehicle.nextAutocannon=0;
  for(const actor of vehicle.autocannons)actor.cooldown=0;
  // Keep the nearby hull out of target selection while it catches splash.
  splash.h=101;
  g.state.time=(i+1)*.2;
  updateTacticalSupport(g,1/60);
  splash.h=0;
  const shell=g.bullets[0];
  const hp=[target.hp,splash.hp];
  g.updateBullets(.5);
  damage.push([hp[0]-target.hp,hp[1]-splash.hp]);
  if(i===0){
   const hull=groundVehicleHull(splash),impact=g.events.findLast(e=>e.type==='explosion');
   const dx=Math.max(hull.minX-impact.x,0,impact.x-hull.maxX);
   const dz=Math.max(hull.minZ-impact.z,0,impact.z-hull.maxZ);
   const falloff=Math.max(.2,1-Math.hypot(dx,dz)/shell.blastRadius);
   near(damage[0][1],shell.damage*falloff*TANK_RULES.BLAST_MULTIPLIER*.8*.8);
  }
 }
 assert.ok(damage[0][0]>0&&damage[0][1]>0,JSON.stringify(damage));
 near(damage[3][0],damage[0][0]*1.15);
 near(damage[3][1],damage[0][1]);
 near(damage[4][0],damage[0][0]*1.17);
 near(damage[4][1],damage[0][1]);
});

test('BMPT direct fire applies the armor penalty to an infantry fighting vehicle',()=>{
 const g=game('Russia','Europe'),source=armor(g),target=armor(g,1),cannon=source.cannon;
 Object.assign(target,{x:source.x+500,z:source.z});
 Object.assign(cannon,{x:source.x,z:source.z});
 assert.equal(g.fire(cannon,target),true);
 const shell=g.bullets[0],hp=target.hp;
 g.updateBullets(.5);
 assert.ok(g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id));
 near(hp-target.hp,shell.damage*BRADLEY_RULES.BLAST_MULTIPLIER*.8);
});

test('BMPT keeps accurate projectile history and damages infantry without direct or splash knockback',()=>{
 for(const faction of ['Russia','US']){
  const g=game(faction),vehicle=armor(g),bmpt=faction==='Russia';
  const direct=g.spawnUnit(1,{x:vehicle.x+1140,z:570,weapon:'AK'}),splash=g.spawnUnit(1,{x:direct.x,z:direct.z+50,weapon:'AK'});
  if(vehicle.machineGun)vehicle.machineGun.cooldown=Infinity;
  vehicle.cannon.cooldown=0;
  if(bmpt)vehicle.autocannonCooldown=0;
  for(const unit of [direct,splash])unit.hp=unit.maxHp=2000;
  supportStep(g);
  const projectile=g.bullets[0];
  assert.equal(projectile.weapon,bmpt?'BMPTAutocannon':'BradleyCannon');
  for(let i=0;i<15;i++)g.updateBullets(1/90);
  assert.ok(g.bullets.includes(projectile));
  assert.equal(projectile.trail.length,bmpt?14:5);
  g.random=()=>0;
  g.updateBullets(.5);
  assert.ok(g.events.some(e=>e.type==='bulletImpact'&&e.targetId===direct.id));
  for(const unit of [direct,splash]){
   assert.ok(unit.hp<unit.maxHp);
   assert.equal(unit.h,bmpt?0:1);
   assert.equal(unit.velocity.h,bmpt?0:260);
  }
  if(bmpt){
   const trace=g.traces.at(-1);
   assert.equal(trace.projectile,projectile);
   assert.equal(trace.life,.075);
   near(Math.hypot(trace.x1-trace.x0,trace.z1-trace.z0),105);
  }
 }
});

test('Leopard caps main and coax spread after a full second still, resets on travel, and leaves roof unaffected',()=>{
 const g=game('Europe'),vehicle=tank(g,0,1200);
 const guns=[vehicle.cannon,vehicle.coax,vehicle.remote];
 function spread(){
  return guns.map(actor=>{
   const weapon=WEAPONS[actor.weapon],isCannon=actor===vehicle.cannon;
   const base=isCannon?TANK_CANNON_SPREAD_RULES.BASE_MULTIPLIER:1;
   actor.shotSpread={weapon:actor.weapon,interval:1/weapon.rate,charge:1,time:g.time};
   return weaponSpread(actor,weapon,g.time)/(weapon.spread*1.35*base*WEAPON_SPREAD_PROFILES[actor.weapon].maxMultiplier);
  });
 }
 updateTank(g,vehicle,.99,{});
 spread().forEach(value=>near(value,1));
 updateTank(g,vehicle,.01,{});
 spread().forEach((value,i)=>near(value,i===2?1:.8));
 updateTank(g,vehicle,1/60,{moveZ:1});
 assert.equal(vehicle.stationaryTime,0);
 spread().forEach(value=>near(value,1));
});

test('parked Leopard main gun fires 20 percent faster after one second with partial reload progress preserved',()=>{
 const baseInterval=1/WEAPONS.AbramsCannon.rate,boostedInterval=baseInterval/1.2;
 for(const manual of [false,true]){
  const g=game('Europe'),vehicle=tank(g,0,1200),aim=tank(g,1,1700);
  if(manual)g.control(vehicle);
  vehicle.coax.cooldown=vehicle.remote.cooldown=0;
  const step=(dt,input=manual?{fire:true,aim}:null)=>{
   g.state.time+=dt;
   updateTank(g,vehicle,dt,input);
  };
  const secondary=()=>{
   near(vehicle.coax.shotInterval,1/WEAPONS.AbramsCoax.rate);
   near(vehicle.remote.shotInterval,1/WEAPONS.AbramsRemote.rate);
  };
  step(.99);
  assert.equal(vehicle.cannonShots,1);
  near(vehicle.cannon.fireRateMultiplier,1);
  near(vehicle.cannon.cooldown,baseInterval);
  secondary();

  step(.03);
  assert.equal(vehicle.cannonShots,1);
  near(vehicle.cannon.fireRateMultiplier,1.2);
  const remaining=(baseInterval-.01)/1.2-.02;
  near(vehicle.cannon.cooldown,remaining);
  step(remaining-.001);
  assert.equal(vehicle.cannonShots,1);
  step(.001);
  assert.equal(vehicle.cannonShots,2);
  near(vehicle.cannon.cooldown,boostedInterval);

  step(boostedInterval-.001);
  assert.equal(vehicle.cannonShots,2);
  step(.001);
  assert.equal(vehicle.cannonShots,3);
  near(vehicle.cannon.cooldown,boostedInterval);
  secondary();

  step(.25,{moveZ:1,fire:true,aim});
  assert.equal(vehicle.stationaryTime,0);
  assert.equal(vehicle.cannonShots,3);
  near(vehicle.cannon.fireRateMultiplier,1);
  near(vehicle.cannon.cooldown,baseInterval-.25);
  secondary();
 }
});

test('CV90 cannon gains 25 percent lower spread growth and cap while traveling',()=>{
 function sample(g,vehicle,expected){
  const mounts=[vehicle.cannon,vehicle.machineGun].filter(Boolean),shots=[vehicle.cannonShots,vehicle.mgShots];
  for(const actor of mounts){actor.cooldown=0;actor.shotSpread=null;}
  if(vehicle.autocannons)vehicle.autocannonCooldown=0;
  supportStep(g);
  assert.deepEqual([vehicle.cannonShots,vehicle.mgShots],[shots[0]+1,shots[1]+Number(!!vehicle.machineGun)]);
  for(const actor of mounts){
   const weapon=WEAPONS[actor.weapon],profile=WEAPON_SPREAD_PROFILES[actor.weapon],interval=actor.shotSpread.interval;
   const normalGrowth=Math.min(SHOT_SPREAD_RULES.MAX_STEP,interval/profile.buildSeconds);
   near(actor.shotSpread.charge/normalGrowth,expected);
   actor.shotSpread.charge=1;
   near(weaponSpread(actor,weapon,g.time)/(weapon.spread*1.35*profile.maxMultiplier),expected);
  }
 }
 const g=game('Europe'),vehicle=armor(g);
 tank(g,1,vehicle.centerX+400);
 sample(g,vehicle,1);
 Object.assign(vehicle,{phase:'advancing',x:vehicle.centerX-100});
 sample(g,vehicle,.75);
 vehicle.x=vehicle.centerX-vehicle.travelSpeed/60;
 sample(g,vehicle,1);
 assert.equal(vehicle.phase,'holding');
 vehicle.phase='reversing';
 sample(g,vehicle,.75);

 for(const faction of ['US','Russia']){
  const other=game(faction),carrier=armor(other);
  tank(other,1,carrier.x+400);
  carrier.phase='reversing';
  sample(other,carrier,1);
 }
});


test('tanks take 20% less bullet damage without changing blast or fire mitigation',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const g=new Game({mode,playerTeam:-1,leftFaction:'Russia',playerFaction:'Russia',rightFaction:'US',seed:216});
  const armoredTank=g.spawnUnit(0,{kind:'tank',x:1500,z:800,ownerFaction:'Russia'});
  const attacker={team:1,x:1700,z:800};
  const expected={bullet:28,blast:50,burn:50,melee:0};
  for(const [kind,amount] of Object.entries(expected)){
   armoredTank.hp=5000;
   near(g.hit(armoredTank,100,{attacker,kind}),amount);
  }
 }
});

test('Leopard 2 critical armor checks pre-hit health and reduces incoming damage across damage types',()=>{
 const g=game('Europe'),vehicle=tank(g,0,1200),attacker={team:1};
 const damage=(kind)=>g.hit(vehicle,100,{attacker,kind});
 // The hit which first drops it below 30% uses its starting health.
 vehicle.hp=vehicle.maxHp*.30;
 near(damage('bullet'),28);
 near(damage('bullet'),23.8);
 for(const kind of ['blast','burn']){
  vehicle.hp=1499;
  near(damage(kind),42.5);
  vehicle.hp=1500;
  near(damage(kind),50);
 }
 vehicle.hp=1499;
 vehicle.forcefield={hp:100,maxHp:100};
 near(damage('blast'),0);
 near(vehicle.forcefield.hp,57.5);
 const old=game('Normal','Fascist',true),oldVehicle=old.spawnUnit(0,{kind:'tank',supportFaction:'eu',x:1200,z:570});
 oldVehicle.hp=1499;
 near(old.hit(oldVehicle,100,{attacker,kind:'blast'}),50);
});

test('Leopard 2 high health extends the live ranges of all three guns and enables longer AI engagements',()=>{
 const g=game('Europe'),vehicle=tank(g,0,800);
 g.supplyStations=[];
 const distant=g.spawnUnit(1,{x:2900,z:vehicle.z,weapon:'AK'});
 for(const [hp,expected] of [[3001,[2178,1633.5,1355.2]],[3000,[1980,1485,1232]],[3001,[2178,1633.5,1355.2]]]){
  vehicle.hp=hp;
  for(const [i,actor] of [vehicle.cannon,vehicle.coax,vehicle.remote].entries()){
   const w=WEAPONS[actor.weapon];
   near(weaponRange(actor,w),expected[i]);
   actor.cooldown=0;
   assert.ok(g.fire(actor,{x:vehicle.x+3000,z:actor.z}));
   near(g.bullets.at(-1).range,expected[i]);
  }
 }
 vehicle.hp=3000;vehicle.cannon.cooldown=0;
 updateTank(g,vehicle,0);
 assert.equal(vehicle.cannonShots,0,'outside Leopard 2 standard AI targeting range');
 vehicle.hp=3001;vehicle.cannon.cooldown=0;
 updateTank(g,vehicle,0);
 assert.equal(vehicle.cannonShots,0,'the distant shot waits for calibration');
 g.state.time+=2;
 updateTank(g,vehicle,2);
 assert.equal(vehicle.cannonShots,1,'within Leopard 2 high-health AI targeting range');
 near(vehicle.cannonAimX,(infantryFiringPoint(g,vehicle.cannon,distant)??distant).x);
});

test('T-90M above 60 percent health slews both guns 35 percent faster while retaining ordinary ballistics',()=>{
 const g=game('Russia'),vehicle=tank(g,0,1200);
 g.random=()=>.9;
 const enemy=tank(g,1,1600,1070),rad=Math.PI/180;
 const actors=[vehicle.cannon,vehicle.coax,vehicle.remote];
 const dt=.05;
 for(const [hp,multiplier] of [[3000,1],[3001,1.35],[3000,1]]){
  vehicle.hp=hp;
  for(const actor of actors)initializeVehicleAim(actor);
  g.state.time+=dt;
  updateTank(g,vehicle,dt,{aim:enemy});
  near(vehicle.cannon.aimAngle,VEHICLE_TRAVERSE_SPEEDS.AbramsCannon*multiplier*dt*rad);
  near(vehicle.coax.aimAngle,vehicle.cannon.aimAngle);
  near(vehicle.remote.aimAngle,VEHICLE_TRAVERSE_SPEEDS.AbramsRemote*multiplier*dt*rad);
  for(const actor of actors){
   const w=WEAPONS[actor.weapon];
   actor.cooldown=0;
   assert.ok(g.fire(actor,{x:actor.x+500,z:actor.z}));
   const b=g.bullets.at(-1);
   near(b.speed,BULLET_SPEEDS[actor.weapon]);
   assert.ok(weaponSpread(actor,w,g.time)>0);
   assert.ok(Math.abs(b.dz)>1e-4);
  }
 }
});
