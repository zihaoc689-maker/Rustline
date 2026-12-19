import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {ARMOR_CONFLICT_RULES} from '../game-modes.js';
import {deployPendingSupport,tankSupportCallSize,tankSupportCount,updateSupportCommander} from '../tactical-support.js';

const make=(config={})=>new Game({mode:'ArmorConflict',playerTeam:0,leftFaction:'US',rightFaction:'Russia',seed:199,...config});
const living=(game,team)=>game.units.filter(unit=>unit.team===team&&unit.hp>0);
const tanks=(game,team)=>living(game,team).filter(unit=>unit.kind==='tank');
const events=(game,type,team)=>game.events.filter(event=>event.type===type&&event.team===team&&event.kind==='tank');

test('Armor Conflict reserves and deploys a tank pair for one fee with separate routes',()=>{
 for(const [team,faction] of [[0,'us'],[1,'ru']]){
  const game=make(),state=game.state.support;
  const [casualty,remaining]=tanks(game,team);
  game.killUnit(casualty);
  game.events=[];
  state.points[team]=1000;
  const target={x:game.width/2,z:team===0?25:game.depth-25};
  assert.equal(tankSupportCallSize(game,team),2);
  assert.equal(game.requestSupport(team,'tank',{...target,z:NaN}).ok,false);
  assert.equal(state.points[team],1000);
  const call=game.requestSupport(team,'tank',target),queued=state.pending.filter(unit=>unit.team===team);
  assert.deepEqual(call,{ok:true,kind:'tank',cost:500,supportId:queued[0].id,supportCount:2,supportIds:queued.map(unit=>unit.id)});
  assert.equal(state.spent[team],500);
  assert.equal(state.points[team],500);
  assert.equal(state.readyAt[team].tank,60);
  assert.equal(tankSupportCount(game,team),3);
  assert.equal(tankSupportCallSize(game,team),0);
  assert.equal(events(game,'supportCalled',team).length,1);
  assert.equal(events(game,'supportCalled',team)[0].supportCount,2);
  assert.equal(events(game,'supportArrived',team).length,0);
  assert.equal(queued[1].z-queued[0].z,350);
  assert.ok(queued.every(unit=>unit.z>=80&&unit.z<=game.depth-80));

  game.state.time=2.99;deployPendingSupport(game);
  assert.deepEqual(tanks(game,team),[remaining]);
  game.state.time=3;deployPendingSupport(game);
  const pair=tanks(game,team).filter(unit=>unit!==remaining).sort((a,b)=>a.z-b.z);
  assert.equal(pair.length,2);
  assert.equal(state.pending.length,0);
  assert.deepEqual(pair.map(unit=>unit.deployTarget),queued.map(unit=>({x:unit.x,z:unit.z})));
  assert.ok(pair.every(unit=>unit.supportFaction===faction&&!unit.player&&unit.cannon.supportVehicleId===unit.id));
  assert.equal(pair[1].z-pair[0].z,350);
  const arrivals=events(game,'supportArrived',team);
  assert.deepEqual(new Set(arrivals.map(event=>event.supportId)),new Set([call.supportId]));
  assert.deepEqual(new Set(arrivals.map(event=>event.deploymentId)),new Set(call.supportIds));
  assert.deepEqual(new Set(arrivals.map(event=>event.unitId)),new Set(pair.map(unit=>unit.id)));
  assert.equal(arrivals.length,2);
 }
});

test('a reserved tank pair can deploy with all 64 infantry slots occupied',()=>{
 const game=make(),team=0,state=game.state.support;
 for(const tank of tanks(game,team))game.killUnit(tank);
 while(game.armorConflictInfantryCount(team)<ARMOR_CONFLICT_RULES.INFANTRY_CAP)game.spawnUnit(team);
 state.points[team]=1000;
 const target={x:game.width/2,z:game.depth/2};
 const call=game.requestSupport(team,'tank',target);
 assert.equal(call.supportCount,2);
 assert.equal(state.pending.length,2);
 assert.equal(tankSupportCount(game,team),2);
 game.state.time=3;deployPendingSupport(game);
 assert.equal(tanks(game,team).length,2);
 assert.equal(state.pending.length,0);
 assert.equal(game.armorConflictInfantryCount(team),64);
 assert.equal(state.spent[team],500);
 assert.deepEqual(events(game,'supportArrived',team).map(event=>event.supportId),[call.supportId,call.supportId]);
});

test('both commanders buy the full available pair before other supports during Steel Flood cooldown',()=>{
 const game=make(),state=game.state.support;
 for(const team of [0,1])game.killUnit(tanks(game,team)[0]);
 state.points=[660,660];
 state.readyAt[1].steelFlood=120;
 updateSupportCommander(game);
 assert.deepEqual(state.points,[160,160]);
 assert.deepEqual(state.spent,[500,500]);
 assert.deepEqual([0,1].map(team=>tankSupportCount(game,team)),[3,3]);
 for(const [team,type] of [[0,'supportAutoCall'],[1,'supportAI']]){
  assert.equal(events(game,type,team).length,1);
  assert.equal(events(game,type,team)[0].supportCount,2);
 }
});

test('a single tank slot and modes outside Armor Conflict use single deliveries',()=>{
 for(const mode of ['ArmorConflict','Battle','Monster']){
  const game=make({mode,playerFaction:'US'}),team=0,state=game.state.support;
  state.points[team]=500;
  assert.equal(tankSupportCallSize(game,team),1);
  const call=game.requestSupport(team,'tank',{x:game.width/2,z:game.depth/2});
  assert.deepEqual(call,{ok:true,kind:'tank',cost:500,supportId:state.pending[0].id});
  assert.equal(state.pending.length,1);
 }
});
