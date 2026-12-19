import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {hordeDefenseOverview} from '../horde-defense-ui.js';
import {hordeAssaultAt,hordePressure,updateMonsterHorde} from '../monster-horde.js';

function battle(){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:289});
 game.events=[];
 game.units=[];
 return game;
}

test('three distinct preannounced attacks build the main force on their announced approach',()=>{
 const game=battle();
 for(const [time,front,variant] of [[735,'north','brute'],[795,'south','runner'],[855,'east','titan']]){
  game.units=[];game.events=[];
  game.state.time=time-18;
  game.state.nextMonster=time;
  const forecast=hordeAssaultAt(game.time);
  assert.equal(forecast.front,front);
  assert.equal(forecast.phase,'warning');
  updateMonsterHorde(game);updateMonsterHorde(game);
  assert.equal(game.events.filter(event=>event.type==='hordeAssaultWarning').length,1);
  assert.ok(game.units.every(u=>u.siegeWave!=null),'only pre-launched members of the timed siege may be en route');
  assert.equal(game.events.some(e=>e.type==='hordeWave'),false);
  game.state.time=time;
  game.state.waves=80;
  updateMonsterHorde(game);
  assert.equal(hordeAssaultAt(time).phase,'active');
  const wave=game.units.filter(unit=>unit.siegeWave==null);
  assert.equal(wave.length,game.state.horde.lastWaveSize);
  assert.deepEqual(new Set(wave.map(unit=>unit.hordeFront)),new Set(['east','north','south']));
  const mainForce=wave.filter(unit=>unit.hordeFront===front);
  assert.ok(mainForce.length>wave.length/2);
  assert.ok(mainForce.filter(unit=>unit.monsterVariant===variant).length>mainForce.length/2);
  assert.equal(game.events.at(-1).assaultId,forecast.id);
  assert.equal(new Set(wave.map(unit=>unit.x+':'+unit.z)).size,wave.length);
  assert.equal(hordeAssaultAt(time+25)?.id,time===855?'boss-approach':undefined);
 }
});

test('boss warning opens 20 seconds before the untouched 15-minute cutoff',()=>{
 const game=battle();
 game.state.time=880;
 game.state.nextMonster=Infinity;
 assert.deepEqual(hordeAssaultAt(game.time),{id:'boss-approach',front:'east',label:'裂城巨兽',startsAt:900,phase:'warning'});
 updateMonsterHorde(game);
 assert.equal(game.events.at(-1).id,'boss-approach');
 assert.equal(game.state.horde.bossId,null);
 game.state.time=899.99;
 updateMonsterHorde(game);
 assert.equal(game.events.filter(event=>event.type==='hordeAssaultWarning').length,1);
 assert.equal(game.state.horde.bossId,null);
 game.state.time=900;
 updateMonsterHorde(game);updateMonsterHorde(game);
 assert.equal(game.state.signalTower.spawnClosed,true);
 assert.equal(hordeAssaultAt(game.time),null);
 assert.equal(game.units.length,1);
 assert.equal(game.units[0].hordeFront,'east');
 assert.equal(game.units[0].monsterVariant,'overlord');
 assert.equal(game.events.filter(event=>event.type==='hordeBossEntered').length,1);
});

test('the late assault keeps one slot for the final boss under saturated wave pressure',()=>{
 const game=battle();
 game.state.time=875;
 game.state.nextMonster=875;
 game.state.waves=90;
 const cap=hordePressure(875,game.state.waves).activeCap;
 game.units=Array.from({length:cap-3},(_,id)=>({kind:'monster',hp:20,id}));
 updateMonsterHorde(game);
 assert.equal(game.units.length,cap-1);
 assert.equal(game.state.horde.lastWaveSize,2);
 assert.ok(game.units.length<hordePressure(900,game.state.waves).activeCap);
});

test('tower recap totals actual HP lost by elapsed minute and actual approach',()=>{
 const game=battle(),tower=game.state.signalTower,monsters=game.state.monsterTeam;
 const north=game.spawnUnit(monsters,{kind:'monster',monsterVariant:'brute',x:tower.x,z:tower.z-90});
 const east=game.spawnUnit(monsters,{kind:'monster',monsterVariant:'titan',x:tower.x+120,z:tower.z});
 north.hordeFront='east';
 game.state.time=59.9;
 assert.equal(game.hit(tower,200,{attacker:north,kind:'melee'}),50);
 assert.equal(game.hit(tower,400,{attacker:north,kind:'melee'}),100);
 assert.equal(game.hit(tower,400,{attacker:east,kind:'blast'}),0);
 game.state.time=60;
 assert.equal(game.hit(tower,300,{attacker:east,kind:'melee'}),75);
 const remaining=tower.hp;
 assert.equal(game.hit(tower,remaining*10,{attacker:east,kind:'melee'}),remaining);
 assert.deepEqual(tower.damageByMinute,[{east:0,north:150,south:0},{east:75+remaining,north:0,south:0}]);
 assert.equal(game.events.find(event=>event.type==='signalTowerHit').front,'north');
 assert.equal(tower.damageByMinute.reduce((sum,row)=>sum+row.east+row.north+row.south,0),tower.maxHp);
});

test('radar overview reports the three live attack fronts and counts nearby ready allied garrison',()=>{
 const game=battle(),tower=game.state.signalTower;
 for(const [x,z,front] of [[1100,0,'east'],[0,-1000,'north'],[0,900,'south'],[0,1050,'south'],[3300,0,'east']]){
  const unit=game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant:'runner',x:tower.x+x,z:tower.z+z});
  unit.hordeFront=front;
 }
 const soldier=game.spawnUnit(tower.team,{x:tower.x+80,z:tower.z});
 const wounded=game.spawnUnit(tower.team,{x:tower.x+100,z:tower.z});
 wounded.state='wounded';
 game.spawnUnit(tower.team,{x:tower.x+800,z:tower.z});
 game.spawnUnit(tower.team,{kind:'tank',x:tower.x-160,z:tower.z});
 game.state.time=717;
 const defense=hordeDefenseOverview(game);
 assert.deepEqual(defense.counts,{east:1,north:1,south:2});
 assert.equal(defense.infantry,1);
 assert.equal(defense.armor,1);
 assert.equal(defense.assault.front,'north');
 soldier.state='wounded';
 game.state.time+=.3;
 assert.equal(hordeDefenseOverview(game).infantry,0);
});
