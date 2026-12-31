import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {HORDE_BOSS_RULES,updateMonsterHorde} from '../monster-horde.js';
import {detonateNuclear,isSignalTowerThreatened} from '../nuclear-support.js';

function battle(){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:258});
 game.units=[];
 game.state.nextMonster=Infinity;
 for(const faction of game.coalitionFactions)game.state.coalitionVehicleAt[faction]=Infinity;
 return game;
}

function spawnBoss(game){
 game.state.time=15*60;
 updateMonsterHorde(game);
 const boss=game.units.find(unit=>unit.id===game.state.horde.bossId);
 // These fixtures isolate the legacy melee pattern after the two siege windows.
 boss.siegeAttempts=2;
 return boss;
}

test('the enlarged final boss enters once from the center east gate when the victory check crosses 15:00',()=>{
 const game=battle(),tower=game.state.signalTower;
 game.state.time=15*60-1/60;
 updateMonsterHorde(game);
 assert.equal(game.state.horde.bossId,null);
 assert.equal(tower.spawnClosed,false);
 game.step(1/60,{});
 const boss=game.units.find(unit=>unit.id===game.state.horde.bossId);
 assert.equal(game.state.winner,null);
 assert.equal(tower.spawnClosed,true);
 assert.equal(game.state.nextMonster,null);
 assert.equal(boss.monsterVariant,HORDE_BOSS_RULES.VARIANT);
 assert.equal(boss.hp,264600);
 assert.equal(boss.maxHp,boss.hp);
 assert.equal(boss.radius,104);
 assert.equal(boss.hordeFront,'east');
 assert.equal(boss.z,tower.z);
 assert.equal(boss.x,9300);
 assert.equal(game.events.filter(event=>event.type==='hordeBossEntered').length,1);
 updateMonsterHorde(game);
 game.checkVictory();
 assert.equal(game.events.filter(event=>event.type==='hordeBossEntered').length,1);
 let nearest=boss.x-tower.x;
 for(let frame=0;frame<60*60&&tower.hp===tower.maxHp;frame++){
  game.step(1/60,{});
  nearest=Math.min(nearest,Math.hypot(boss.x-tower.x,boss.z-tower.z));
  game.events.length=0;
 }
 assert.ok(nearest<=1600&&nearest>1000);
 assert.equal(boss.siegeAttempts,1);
 assert.equal(tower.maxHp-tower.hp,12000);
 // The first throw must not replace the original close-range advance.
 for(let frame=0;frame<60*30&&nearest>=1000;frame++){
  game.step(1/60,{});
  nearest=Math.min(nearest,Math.hypot(boss.x-tower.x,boss.z-tower.z));
 }
 assert.ok(nearest<1000);
 assert.ok(tower.hp<tower.maxHp,'the boss can reach and damage the actual map tower within its first minute');
 game.killUnit(boss);
 updateMonsterHorde(game);
 assert.equal(game.monsterCount(),0);
 assert.equal(game.state.horde.bossId,boss.id);
 game.restart({mode:'Monster'});
 assert.equal(game.state.horde.bossId,null);
 const ordinary=new Game({mode:'Battle',seed:258});
 ordinary.state.time=15*60;
 ordinary.updateMode(1/60);
 assert.ok(ordinary.units.every(unit=>unit.monsterVariant!==HORDE_BOSS_RULES.VARIANT));
});

test('the ground warning precedes damage, sandbags protect the tower, and phase two hits harder',()=>{
 const game=battle(),boss=spawnBoss(game),tower=game.state.signalTower;
 const bag=game.covers.find(cover=>cover.towerBarricade&&cover.x>tower.x&&cover.z>tower.z);
 Object.assign(boss,{x:bag.x+(bag.x-tower.x)*.36,z:bag.z+(bag.z-tower.z)*.36,cooldown:0});
 game.updateHordeAI(boss,1/60);
 const first=boss.bossStrike;
 assert.equal(first.kind,'slam');
 assert.equal(first.radius,310);
 game.state.time=first.impactAt-.05;
 game.updateHordeAI(boss,1/60);
 assert.equal(bag.hp,bag.maxHp);
 assert.ok(boss.bossAttackWindup>.9);
 game.state.time=first.impactAt;
 game.updateHordeAI(boss,1/60);
 assert.equal(bag.hp,bag.maxHp-2295);
 assert.equal(tower.hp,tower.maxHp);
 assert.ok(game.effects.some(effect=>effect.type==='bossShockwave'&&effect.radius===first.radius));
 game.covers=[];
 const phaseOneSpeed=game.moveSpeed(boss);
 Object.assign(boss,{x:tower.x+245,z:tower.z,cooldown:0,bossAttackCursor:0,hp:boss.maxHp*.5});
 const tank=game.spawnUnit(0,{kind:'tank',x:tower.x+50,z:tower.z+80});
 const infantry=game.spawnUnit(0,{x:tower.x,z:tower.z-50});
 game.updateHordeAI(boss,1/60);
 assert.equal(boss.bossPhase,2);
 assert.ok(game.moveSpeed(boss)>phaseOneSpeed);
 assert.equal(boss.bossStrike.kind,'slam');
 assert.equal(boss.bossStrike.radius,375);
 assert.equal(tower.hp,tower.maxHp);
 game.state.time=boss.bossStrike.impactAt;
 game.updateHordeAI(boss,1/60);
 assert.equal(tower.hp,tower.maxHp-6075);
 assert.ok(tank.hp<tank.maxHp);
 assert.ok(infantry.hp<infantry.maxHp);
 assert.equal(game.events.filter(event=>event.type==='hordeBossEnraged').length,1);
});

const empoweredStrikes=[
 [[405,2295,16200],[364.5,1890,8370],[324,1485,5400]],
 [[567,3240,24300],[492.75,2565,12150],[438.75,2092.5,7560]],
];

const attackTimings=[
 [[1.25,2.72],[1.45,2.72],[1.8,3.2]],
 [[1,2.04],[1.12,2.16],[1.4,2.56]],
];

for(const [phase,expectedStrikes] of empoweredStrikes.entries()){
 test(`phase ${phase+1} preserves attack warnings and starts the next strike after the shorter recovery`,()=>{
  const game=battle(),boss=spawnBoss(game),tower=game.state.signalTower;
  game.covers=[];
  Object.assign(boss,{x:tower.x+235,z:tower.z,cooldown:0});
  if(phase===1)boss.hp=boss.maxHp/2;
  const dt=1/60,attacks=['slam','fissure','barrage'];
  game.updateHordeAI(boss,dt);
  for(const [index,kind] of attacks.entries()){
   const strike=boss.bossStrike;
   const [windup,recovery]=attackTimings[phase][index];
   assert.equal(strike.kind,kind);
   assert.equal(boss.bossPhase,phase+1);
   assert.equal(boss.bossAttackCursor,(index+1)%3);
   assert.equal(strike.windup,windup);
   assert.deepEqual([strike.damage,strike.coverDamage,strike.towerDamage],expectedStrikes[index]);
   const {x,z,radius}=strike;
   const points={inside:{x,z},outside:{x,z:z+radius+60}};
   if(kind==='fissure'){
    assert.deepEqual([strike.originX,strike.originZ],[boss.x,boss.z]);
    assert.ok(x<tower.x,'the fissure reaches past its target along the original heading');
    const middleX=(strike.originX+x)/2;
    points.inside={x:middleX,z:z+radius-8};
    points.outside={x:middleX,z:z+radius+55};
   }else if(kind==='barrage'){
    assert.equal(strike.zones.length,3);
    const [center,side,otherSide]=strike.zones;
    assert.deepEqual(center,{x,z});
    assert.ok((side.z-z)*(otherSide.z-z)<0);
    assert.ok(Math.hypot(side.x-x,side.z-z)>radius);
    points.inside=side;
    points.overlap={x:(center.x+side.x)/2,z:(center.z+side.z)/2};
    points.outside={x:x-radius-55,z:side.z};
   }
   const targets=Object.fromEntries(Object.entries(points).map(([name,position])=>{
    const unit=game.spawnUnit(0,{...position,weapon:'AK'});
    unit.hp=unit.maxHp=2000;
    return [name,unit];
   }));
   const monster=game.spawnUnit(boss.team,{kind:'monster',...points.inside});
   const monsterHp=monster.hp,before=tower.hp;
   const locked=boss.bossStrike;
   game.state.time=locked.impactAt-.05;
   game.updateHordeAI(boss,1/60);
   assert.equal(boss.bossStrike,locked);
   assert.equal(tower.hp,before);
   assert.ok(Object.values(targets).every(unit=>unit.hp===2000));
   game.state.time=locked.impactAt;
   game.updateHordeAI(boss,1/60);
   assert.equal(boss.bossStrike,undefined);
   assert.equal(boss.cooldown,recovery);
   assert.equal(targets.inside.hp,2000-strike.damage);
   assert.equal(targets.outside.hp,2000);
   if(targets.overlap)assert.equal(targets.overlap.hp,2000-strike.damage,'overlapping circles apply damage once');
   assert.equal(monster.hp,monsterHp);
   assert.equal(tower.hp,before-strike.towerDamage*.25);
   assert.equal(game.effects.filter(effect=>effect.type==='bossShockwave').at(-1).kind,kind);
   game.units=[boss];
   for(let i=0;i<=Math.ceil(recovery/dt)&&!boss.bossStrike;i++)game.step(dt,{});
   assert.equal(boss.bossStrike?.kind,attacks[(index+1)%attacks.length]);
   const gap=boss.bossStrike.startedAt-locked.impactAt;
   assert.ok(gap>=recovery-1e-7&&gap<=recovery+dt+1e-7,`expected ${recovery}s recovery, got ${gap}s`);
  }
 });
}

test('an active boss gates victory beyond 15 minutes, resists knockback, and takes capped nuclear damage',()=>{
 const game=battle(),boss=spawnBoss(game),tower=game.state.signalTower;
 game.covers=[];
 Object.assign(boss,{x:tower.x+230,z:tower.z,cooldown:0});
 const attacker={team:0,ownerFaction:'US',x:tower.x,z:tower.z};
 assert.equal(isSignalTowerThreatened(game),true);
 game.hit(boss,200,{attacker,kind:'blast',forceKnockback:true});
 assert.equal(boss.h,0);
 const strike={id:258,team:0,ownerFaction:'US',x:game.width*.75,z:tower.z};
 const old=boss.hp;
 detonateNuclear(game,strike);
 assert.equal(old-boss.hp,boss.maxHp*.25);
 game.state.time=tower.endsAt;
 game.checkVictory();
 assert.equal(tower.spawnClosed,true);
 assert.equal(game.winner,null);
 game.updateHordeAI(boss,1/60);
 assert.ok(boss.bossStrike);
 game.hit(boss,boss.hp,{attacker,kind:'bullet'});
 assert.equal(boss.state,'death');
 assert.equal(boss.bossStrike,undefined);
 assert.equal(game.events.filter(event=>event.type==='hordeBossDefeated').length,1);
 game.checkVictory();
 assert.equal(game.winner,0);
});
