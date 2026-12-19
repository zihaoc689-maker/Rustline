import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {COALITION_FACTIONS} from '../battle-rules.js';
import {issueOrder} from '../field-support.js';
import {TOWER_DEFENSE_RULES,towerDefensePost} from '../tactics.js';
import {SUPPORT_AI_RULES,deployPendingSupport,updateSupportCommander} from '../tactical-support.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const tick=1/60;

function defenseGame(){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:218});
 game.units=game.units.filter(u=>u.kind==='human');
 game.state.nextMonster=Infinity;
 return game;
}

test('all three factions take distinct traversable tower posts on the actual map',()=>{
 const game=defenseGame(),tower=game.state.signalTower;
 const defenders=game.units.map(unit=>({unit,post:towerDefensePost(game,unit)})).filter(row=>row.post);
 assert.equal(defenders.length,71);
 assert.equal(new Set(defenders.map(({post})=>`${post.x},${post.z}`)).size,defenders.length);
 for(const faction of COALITION_FACTIONS){
  const group=defenders.filter(({unit})=>unit.ownerFaction===faction);
  assert.ok(group.some(({post})=>post.x>tower.x+220));
  assert.ok(group.some(({post})=>post.z<tower.z-220));
  assert.ok(group.some(({post})=>post.z>tower.z+220));
 }
 for(let i=0;i<35*60;i++)game.step(tick,{});
 assert.ok(defenders.every(({unit,post})=>distance(unit,post)<=TOWER_DEFENSE_RULES.ARRIVAL));
 assert.ok(defenders.every(({unit})=>unit.tacticalState==='guard'));
 assert.equal(game.units.filter(unit=>unit.mounted).length,0);
 assert.equal(towerDefensePost(game,game.player),null);
});

test('defenders hold their posts against distant threats and fire on a local attacker',()=>{
 const game=defenseGame(),unit=game.units.find(u=>u.ownerFaction==='Europe'&&towerDefensePost(game,u));
 const post=towerDefensePost(game,unit),far=game.spawnUnit(1,{kind:'monster',x:post.x+2200,z:post.z});
 game.covers=[];
 game.equip(unit,'AK');
 Object.assign(unit,{...post,cooldown:0,grenadeCooldown:Infinity});
 game.updateAI(unit,tick);
 assert.equal(unit.targetId,null);
 assert.equal(unit.tacticalState,'guard');
 assert.equal(distance(unit,post),0);
 assert.equal(game.bullets.length,0);

 const near=game.spawnUnit(1,{kind:'monster',x:post.x,z:post.z+210});
 game.state.time+=1;
 game.updateAI(unit,tick);
 assert.notEqual(near.id,far.id);
 assert.equal(unit.targetId,near.id);
 assert.equal(distance(unit,post),0);
 assert.ok(game.events.some(event=>event.type==='shot'&&event.unitId===unit.id));

 game.state.signalTower.spawnClosed=true;
 assert.equal(towerDefensePost(game,unit),null,'the defenders can pursue the final stragglers after spawning ends');
});

test('explicit orders take precedence and new infantry reuse a lost squad member’s post',()=>{
 const game=defenseGame(),unit=game.units.find(u=>u.ownerFaction==='US'&&towerDefensePost(game,u));
 const post=towerDefensePost(game,unit),slot=unit.towerDefenseSlot;
 Object.assign(unit,post);
 assert.ok(issueOrder(game,game.player,'retreat')>0);
 assert.equal(unit.order.kind,'retreat');
 assert.equal(towerDefensePost(game,unit),null);
 game.updateAI(unit,tick);
 assert.ok(unit.x<post.x);
 assert.equal(unit.tacticalState,'retreat');

 game.killUnit(unit);
 const replacement=game.spawnUnit(0,{ownerFaction:'US'});
 assert.equal(replacement.towerDefenseSlot,slot);
 assert.deepEqual(towerDefensePost(game,replacement),post);
 const battle=new Game({mode:'Battle',seed:218});
 assert.ok(battle.units.every(u=>towerDefensePost(battle,u)===null));
});

test('automatic tank support reinforces distinct tower sectors while manual selection stays free',()=>{
 const first=[['US',780,-60],['Russia',220,-780],['Europe',200,780]];
 const fronts={east:[1500,0],north:[0,-1500],south:[0,1500]};
 for(const dominant of ['balanced',...Object.keys(fronts)]){
  const game=defenseGame(),tower=game.state.signalTower;
  const support=game.state.support,tankPlan=SUPPORT_AI_RULES.PLAN.indexOf('tank');
  for(const [front,[dx,dz]] of Object.entries(fronts)){
   for(let i=0;i<(front===dominant?24:6);i++){
    const enemy=game.spawnUnit(1,{kind:'monster',monsterVariant:'walker',x:tower.x+dx,z:tower.z+dz});
    enemy.hordeFront=front;
   }
  }
  support.points.fill(1200);
  support.autoEnabled[0].tank=true;
  game.state.time=20;
  support.ai.plan.fill(tankPlan);
  updateSupportCommander(game);
  const positions=units=>units.map(u=>[u.ownerFaction,u.x-tower.x,u.z-tower.z]);
  assert.deepEqual(positions(support.pending),first,dominant);
  const calls=()=>game.events.filter(e=>e.type==='supportCalled'&&e.kind==='tank');
  game.state.time=120;
  if(dominant!=='balanced')deployPendingSupport(game);
  support.ai.plan.fill(tankPlan);
  updateSupportCommander(game);
  assert.equal(calls().length,3,dominant);
  assert.deepEqual(positions(support.pending),dominant==='balanced'?first:[],dominant);
  game.state.time=124;
  deployPendingSupport(game);
  const tanks=game.units.filter(u=>u.kind==='tank');
  assert.equal(tanks.length,3);
  for(const tank of tanks)assert.deepEqual(game.route(tank,tank.deployTarget).at(-1),tank.deployTarget,dominant);

  const lostIndex=dominant==='north'?1:dominant==='south'?2:0;
  const lost=tanks.find(tank=>tank.ownerFaction===first[lostIndex][0]);
  game.killUnit(lost);
  support.points.fill(1200);
  support.ai.plan.fill(tankPlan);
  game.state.time=136;
  updateSupportCommander(game);
  assert.equal(calls().length,4,dominant);
  assert.deepEqual(positions(support.pending),[first[lostIndex]],dominant);
 }

 const manual=defenseGame();
 manual.state.support.points[0]=500;
 const point={x:3200,z:1880};
 assert.ok(manual.requestSupport(0,'tank',point,'US').ok);
 assert.deepEqual([manual.state.support.pending[0].x,manual.state.support.pending[0].z],[point.x,point.z]);
});
