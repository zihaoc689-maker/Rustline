import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {ARMOR_BATTLEFIELD} from '../battlefields.js';
import {SUPPORTS,setAutomaticSupport,tankSupportCount,updateSupportCommander} from '../tactical-support.js';

const make=(config={})=>new Game({mode:'ArmorConflict',leftFaction:'Russia',rightFaction:'Europe',playerTeam:0,seed:186,...config});
const tanks=(game,team)=>game.units.filter(u=>u.team===team&&u.kind==='tank'&&u.hp>0);
const calls=game=>game.events.filter(e=>['supportAI','supportAutoCall'].includes(e.type));

test('both sides open with two named AI tanks on separate routes on the dedicated battlefield',()=>{
 const game=make();
 assert.equal(game.map,ARMOR_BATTLEFIELD);
 for(const [team,direction,name] of [[0,1,'T-90M 主战坦克'],[1,-1,'豹 2 主战坦克']]){
  const opening=tanks(game,team);
  assert.equal(opening.length,2);
  assert.equal(tankSupportCount(game,team),2);
  assert.ok(opening.every(u=>!u.player&&u.name===name&&!u.deploymentComplete));
  for(const u of opening){
   const destination=game.route(u,u.deployTarget).at(-1);
   assert.ok(destination&&Math.hypot(destination.x-u.deployTarget.x,destination.z-u.deployTarget.z)<100);
   assert.ok(game.covers.filter(c=>c.terrainSolid).every(c=>Math.abs(c.x-u.x)>=c.w/2+u.radius||Math.abs(c.z-u.z)>=c.d/2+u.radius));
  }
  assert.ok(opening.every(u=>(u.deployTarget.x-u.x)*direction>0));
  assert.ok(Math.abs(opening[0].z-opening[1].z)>2*opening[0].radius);
  assert.notDeepEqual(opening[0].deployTarget,opening[1].deployTarget);
 }
 assert.equal(game.player.kind,'human');
 assert.deepEqual(game.state.support.points,[0,0]);
 assert.deepEqual(game.state.support.spent,[0,0]);
 assert.equal(game.state.support.pending.length,0);
 assert.ok(!game.events.some(e=>e.type==='supportCalled'||e.type==='supportArrived'));
 game.restart({mode:'Battle'});
 assert.equal(game.units.filter(u=>u.kind==='tank').length,0);
 game.restart({mode:'Monster'});
 assert.equal(game.units.filter(u=>u.kind==='tank').length,0);
});

test('vehicle priority works before plan timers while Steel Flood cools down',()=>{
 for(const playerTeam of [-1,0,1]){
  const game=make({playerTeam}),bank=game.state.support;
  bank.points=[660,660];
  for(const readyAt of bank.readyAt)readyAt.steelFlood=100;
  bank.ai.nextThink=[100,100];
  bank.ai.nextCall=[100,100];
  updateSupportCommander(game);
  const expected=team=>team===playerTeam?'supportAutoCall':'supportAI';
  assert.deepEqual(calls(game).map(e=>[e.team,e.kind,e.type,e.reason]),[[0,'tank',expected(0),'armorPriority'],[1,'tank',expected(1),'armorPriority']]);
  assert.deepEqual(bank.points,[160,160]);
  assert.deepEqual(bank.readyAt.map(t=>t.tank),[60,60]);
  assert.deepEqual([0,1].map(team=>tankSupportCount(game,team)),[3,3]);
  game.state.time=1/60;
  updateSupportCommander(game);
  assert.deepEqual(calls(game).slice(2).map(e=>[e.team,e.kind,e.type]),[[0,'armor',expected(0)],[1,'armor',expected(1)]]);
  assert.deepEqual(bank.points,[0,0]);
  assert.deepEqual(bank.readyAt.map(t=>t.armor),[35+1/60,35+1/60]);
  assert.ok(bank.autoEnabled.every(settings=>Object.values(settings).every(Boolean)));
 }
});

test('vehicle priority uses actual cooldowns and slots and respects pause and victory',()=>{
 const game=make({automaticSupport:Object.fromEntries(Object.keys(SUPPORTS).map(kind=>[kind,false]))}),bank=game.state.support;
 bank.points=[1500,0];
 game.state.paused=true;
 updateSupportCommander(game);
 assert.equal(calls(game).length,0);
 game.state.paused=false;
 updateSupportCommander(game);
 assert.deepEqual(calls(game).map(e=>e.kind),['tank']);
 assert.equal(tankSupportCount(game,0),3);
 game.state.time=1;
 updateSupportCommander(game);
 assert.deepEqual(calls(game).map(e=>e.kind),['tank','armor']);
 game.killUnit(tanks(game,0)[0]);
 game.state.time=35.999;
 updateSupportCommander(game);
 assert.equal(calls(game).length,2);
 game.state.time=36;
 updateSupportCommander(game);
 assert.deepEqual(calls(game).map(e=>e.kind),['tank','armor','armor']);
 game.state.time=59.999;
 updateSupportCommander(game);
 assert.equal(calls(game).length,3);
 game.state.time=60;
 updateSupportCommander(game);
 assert.deepEqual(calls(game).map(e=>e.kind),['tank','armor','armor','tank']);
 assert.equal(tankSupportCount(game,0),3);
 game.state.winner=0;
 bank.points[0]=1000;
 game.state.time=150;
 updateSupportCommander(game);
 assert.equal(calls(game).length,4);
});

test('when neither vehicle is affordable, existing opt-in and opposing missile plans are retained',()=>{
 const game=make({rightFaction:'US'}),bank=game.state.support;
 game.covers=[];
 const ours=game.units.find(u=>u.team===0&&u.kind==='human'),theirs=game.units.find(u=>u.team===1&&u.kind==='human');
 Object.assign(ours,{x:2100,z:800});Object.assign(theirs,{x:2390,z:800});
 bank.points=[100,SUPPORTS.missile.cost];
 bank.readyAt[1].steelFlood=100;
 bank.autoEnabled[0].missile=true;
 game.state.time=8;
 updateSupportCommander(game);
 assert.deepEqual(calls(game).map(e=>[e.team,e.kind,e.reason]),[[0,'missile','planned'],[1,'missile','planned']]);
 assert.equal(calls(game)[0].effectKind,'allOutAttack');
 assert.ok(game.supports.some(s=>s.team===1&&s.kind==='missile')&&game.supports.every(s=>s.team!==0));
});

test('Armor Conflict lets each commander call a funded nuclear strike with the original global lock',()=>{
 for(const team of [0,1]){
  const game=make({rightFaction:'US',ultimateMode:'classic'}),bank=game.state.support;
  assert.equal(bank.readyAt[team].nuke,0);
  assert.equal(bank.autoEnabled[team].nuke,true);
  Object.assign(bank.readyAt[team],{tank:100,armor:100,steelFlood:100});
  bank.points[team]=5000;
  game.state.time=8;
  updateSupportCommander(game);
  assert.equal(game.state.nuclearStrike.team,team);
  assert.equal(game.state.nuclearStrike.remaining,10);
  assert.deepEqual(calls(game).map(e=>[e.team,e.kind]),[[team,'nuke']]);
  assert.equal(bank.spent[team],5000);
  bank.points[1-team]=5000;
  assert.match(game.requestSupport(1-team,'nuke').reason,/倒计时/);
  assert.equal(bank.spent[1-team],0);
  assert.equal(bank.points[1-team],5000);
  assert.equal(game.events.filter(e=>e.type==='nuclearArmed').length,1);
 }
});
