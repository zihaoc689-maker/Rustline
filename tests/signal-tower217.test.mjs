import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {HORDE_RULES,SIGNAL_TOWER_RULES,hordePressure} from '../monster-horde.js';

function siege(){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:217});
 Object.assign(game,{units:[],vehicles:[],supports:[],events:[]});
 return game;
}

test('only the modern Monster map places the signal tower at its exact center with safe approaches',()=>{
 const game=siege(),tower=game.state.signalTower;
 assert.deepEqual([tower.x,tower.z,tower.endsAt,tower.hp],[4800,2100,900,SIGNAL_TOWER_RULES.HEALTH]);
 assert.equal(tower.spawnClosed,false);
 assert.equal(tower.breachedAt,null);
 assert.ok(game.covers.every(cover=>!cover.terrainSolid||game.coverDistance(tower,cover)>tower.radius+39));
 for(const mode of ['Battle','ArmorConflict']){
  game.restart({mode});
  assert.equal(game.state.signalTower,undefined);
 }
 game.restart({mode:'Monster'});
 assert.equal(game.state.signalTower.hp,tower.maxHp);
 assert.equal(game.monsterCount(),HORDE_RULES.INITIAL);
 assert.equal(new Game({mode:'Monster'},{legacyFactions:true}).state.signalTower,undefined);
});

test('monsters advance on the signal tower and destroy it through ordinary melee attacks',()=>{
 const game=siege(),tower=game.state.signalTower;
 const monster=game.spawnUnit(1,{kind:'monster',monsterVariant:'runner',x:tower.x+490,z:tower.z});
 const before=monster.x;
 monster.cooldown=0;
 game.updateHordeAI(monster,.25);
 assert.equal(monster.hordeTarget,tower);
 assert.ok(monster.x<before);
 assert.equal(tower.hp,tower.maxHp);
 monster.x=tower.x+145;
 game.updateHordeAI(monster,1/60);
 assert.equal(monster.anim,'melee');
 assert.ok(tower.hp<tower.maxHp);
 assert.equal(tower.lastHitAt,game.time);
 assert.ok(game.events.some(e=>e.type==='signalTowerHit'&&e.attackerId===monster.id));
 const defender=game.spawnUnit(0,{x:tower.x-150,z:tower.z});
 assert.equal(game.hit(tower,100,{attacker:defender,kind:'melee'}),0);
 assert.equal(game.hit(tower,100,{attacker:monster,kind:'bullet'}),0);
 game.units.splice(game.units.indexOf(defender),1);
 tower.hp=1;monster.cooldown=0;
 game.step(1/60,{});
 assert.equal(tower.hp,0);
 assert.equal(tower.breachedAt,game.time);
 assert.equal(game.winner,1);
 assert.equal(game.state.message,'信号塔已被摧毁');
 assert.ok(game.events.some(e=>e.type==='signalTowerDestroyed'));
});

test('the defenders can draw an approaching monster away from the tower',()=>{
 const game=siege(),tower=game.state.signalTower;
 const monster=game.spawnUnit(1,{kind:'monster',x:tower.x+180,z:tower.z});
 const defender=game.spawnUnit(0,{x:tower.x+230,z:tower.z});
 monster.cooldown=0;
 game.updateHordeAI(monster,1/60);
 assert.equal(monster.hordeTarget,defender);
 assert.ok(defender.hp<defender.maxHp);
 assert.equal(tower.hp,tower.maxHp);
});

test('early wipes do not finish the siege, and coalition convoys still come after losses',()=>{
 const game=siege(),tower=game.state.signalTower;
 game.state.time=8;
 game.checkVictory();
 assert.equal(game.winner,null);
 game.updateMode(1/60);
 assert.equal(game.monsterCount(),HORDE_RULES.FIRST_WAVE);
 assert.equal(game.vehicles.length,3);
 assert.equal(tower.hp,tower.maxHp);
 game.units=game.units.filter(unit=>unit.kind!=='monster');
 game.state.time=899.999;
 game.checkVictory();
 assert.equal(game.winner,null);
});

test('the exact 15-minute threshold replaces a due wave with the boss and requires both to be cleared',()=>{
 const game=siege(),tower=game.state.signalTower;
 game.state.time=tower.endsAt-.25;
 game.state.nextMonster=game.time;
 game.updateMode(1/60);
 assert.equal(game.monsterCount(),hordePressure(game.time,0).nextWaveSize);
 const last=game.units.find(unit=>unit.kind==='monster');
 game.units=game.units.filter(unit=>unit.kind!=='monster'||unit===last);
 game.state.time=tower.endsAt;
 game.state.nextMonster=tower.endsAt;
 const previous=game.state.horde.totalSpawned;
 game.updateMode(1/60);game.checkVictory();
 assert.equal(game.state.horde.totalSpawned,previous+1);
 assert.equal(game.state.nextMonster,null);
 assert.equal(tower.spawnClosed,true);
 assert.equal(game.winner,null);
 const boss=game.units.find(unit=>unit.id===game.state.horde.bossId);
 assert.equal(boss.monsterVariant,'overlord');
 const sweep=game.events.filter(event=>event.type==='hordeFinalSweep');
 assert.deepEqual(sweep.map(event=>event.remaining),[2]);
 game.killUnit(boss);game.checkVictory();
 assert.equal(game.winner,null);
 game.killUnit(last);game.checkVictory();
 assert.equal(game.winner,0);
 assert.equal(game.state.message,'守塔成功，怪物已清除');
 game.step(1/60,{});
 assert.equal(game.time,tower.endsAt);
});

test('tower destruction takes precedence over the time limit and final monster kill',()=>{
 const game=siege(),tower=game.state.signalTower;
 game.state.time=tower.endsAt;
 tower.hp=0;
 game.checkVictory();
 assert.equal(game.winner,1);
 assert.equal(game.events.some(event=>event.type==='hordeFinalSweep'),false);
 assert.equal(game.state.horde.bossId,null);
});
