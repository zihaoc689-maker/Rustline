import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {COALITION_FACTIONS} from '../battle-rules.js';
import {TOWER_DEFENSE_RULES,towerDefensePost,towerFrontPressure} from '../tactics.js';

function prepare(stage=true){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:219});
 game.units=game.units.filter(unit=>unit.kind==='human');
 game.state.nextMonster=Infinity;
 const tower=game.state.signalTower;
 if(stage){
  for(const unit of game.units){
   const post=towerDefensePost(game,unit);
   if(post)Object.assign(unit,post);
  }
  game.state.time+=TOWER_DEFENSE_RULES.PRESSURE_INTERVAL;
 }
 const add=(side,n)=>Array.from({length:n},(_,i)=>{
  const offset=(i%8-4)*58;
  const point={east:{x:tower.x+1280,z:tower.z+offset},north:{x:tower.x+offset,z:tower.z-1280},south:{x:tower.x+offset,z:tower.z+1280}}[side];
  return game.spawnUnit(1,{...point,kind:'monster',monsterVariant:'walker'});
 });
 return {game,tower,add};
}

test('all three factions send reserves to the dominant direction and keep dedicated tower guards',()=>{
 const {game,tower,add}=prepare();
 const defenders=game.units.map(u=>[u,towerDefensePost(game,u)]).filter(([,p])=>p);
 const guards=defenders.filter(([u,p])=>u.towerDefenseSlot<TOWER_DEFENSE_RULES.RESERVE_START_SLOT||tower.z-p.z>=Math.abs(tower.x-p.x));
 add('east',5);add('north',22);add('south',3);
 game.state.time+=TOWER_DEFENSE_RULES.PRESSURE_INTERVAL;
 const pressure=towerFrontPressure(game);
 assert.deepEqual(pressure.counts,{east:5,north:22,south:3});
 assert.equal(pressure.leadingFront,'north');
 assert.equal(new Set([...pressure.reservePosts.values()].map(p=>`${p.x},${p.z}`)).size,pressure.reservePosts.size);
 for(const faction of COALITION_FACTIONS){
  const reserve=game.units.filter(u=>u.ownerFaction===faction&&pressure.reservePosts.has(u.id));
  assert.ok(reserve.length>2&&reserve.length<=5);
  assert.ok(guards.filter(([u])=>u.ownerFaction===faction).length>8);
  for(const unit of reserve){
   const post=towerDefensePost(game,unit);
   assert.ok(post.z<=tower.z-560&&post.z>=tower.z-740);
   assert.ok(defenders.every(([,fixed])=>Math.hypot(post.x-fixed.x,post.z-fixed.z)>=TOWER_DEFENSE_RULES.POST_CLEARANCE));
   assert.deepEqual(game.route(unit,post).at(-1),post,'rally point reachable on the actual terrain');
  }
 }
 assert.ok(guards.every(([u,post])=>!pressure.reservePosts.has(u.id)&&towerDefensePost(game,u)===post));
});

test('brief shifts do not send the reserves back and forth, but a new dominant side is reinforced',()=>{
 const {game,tower,add}=prepare();
 add('north',22);add('south',16);
 const first=towerFrontPressure(game);
 assert.equal(first.leadingFront,'north');
 add('south',8);
 game.state.time+=.2;
 assert.equal(towerFrontPressure(game),first,'front counts are shared and sampled at a bounded cadence');
 game.state.time+=TOWER_DEFENSE_RULES.PRESSURE_INTERVAL;
 const close=towerFrontPressure(game);
 assert.equal(close.counts.south,24);
 assert.equal(close.leadingFront,'north','near-even pressure does not reverse movement');
 add('south',12);
 game.state.time+=TOWER_DEFENSE_RULES.PRESSURE_INTERVAL;
 const later=towerFrontPressure(game);
 assert.equal(later.leadingFront,'south');
 assert.ok(later.reservePosts.size>close.reservePosts.size);
 assert.ok([...later.reservePosts.values()].every(post=>post.z>=tower.z+560&&post.z<=tower.z+740));
 const id=later.reservePosts.keys().next().value,u=game.units.find(u=>u.id===id),post=towerDefensePost(game,u);
 Object.assign(u,{x:post.x,z:post.z-140,cooldown:Infinity});
 game.updateAI(u,1/60);
 assert.ok(u.z>post.z-140,'the assigned defender actually advances toward the new front');
 u.order={kind:'retreat'};
 assert.equal(towerDefensePost(game,u),null,'an explicit order has priority over pressure assignments');
 game.state.signalTower.spawnClosed=true;
 assert.equal(towerFrontPressure(game),null);
});

test('entry side is tracked at range, but opponents close to the tower count for their current approach',()=>{
 const {game,tower,add}=prepare();
 const [distant]=add('east',1),[close]=add('north',1),[defeated]=add('south',1);
 Object.assign(distant,{x:tower.x+1870,z:tower.z-1740,hordeFront:'north'});
 Object.assign(close,{x:tower.x+450,z:tower.z,hordeFront:'north'});
 game.killUnit(defeated);
 assert.deepEqual(towerFrontPressure(game).counts,{east:1,north:1,south:0});
 assert.equal(towerFrontPressure(game).leadingFront,null);
 const battle=new Game({mode:'Battle',seed:219});
 assert.equal(towerFrontPressure(battle),null);
});

test('distant gate waves do not pull defenders away from monsters nearing the tower',()=>{
 const {game,tower,add}=prepare();
 add('north',12);
 const wave=add('east',42);
 for(const unit of wave)unit.x=tower.x+TOWER_DEFENSE_RULES.PRESSURE_RADIUS+300;
 const initial=towerFrontPressure(game);
 assert.deepEqual(initial.counts,{east:0,north:12,south:0});
 assert.equal(initial.leadingFront,'north');
 for(const unit of wave)unit.x-=600;
 game.state.time+=TOWER_DEFENSE_RULES.PRESSURE_INTERVAL;
 const incoming=towerFrontPressure(game);
 assert.equal(incoming.counts.east,42);
 assert.equal(incoming.leadingFront,'east');
});

test('outer reserves stage at the signal tower before moving across the battlefield',()=>{
 const {game,add}=prepare(false);
 add('south',20);
 const initial=towerFrontPressure(game);
 assert.equal(initial.leadingFront,'south');
 assert.equal(initial.reservePosts.size,0,'newly entering defenders first advance to their ring around the tower');
 for(const unit of game.units){
  const post=towerDefensePost(game,unit);
  if(post)Object.assign(unit,post);
 }
 game.state.time+=TOWER_DEFENSE_RULES.PRESSURE_INTERVAL;
 assert.ok(towerFrontPressure(game).reservePosts.size>0);
});
