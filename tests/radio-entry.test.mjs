import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BATTLE_RULES} from '../battle-rules.js';
import {deployPendingSupport,updateTacticalSupport,updateSupportCommander} from '../tactical-support.js';

function scene(config={}){
 const game=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1250,...config});
 game.state.support.points=[4000,4000];game.state.nextVehicle=[Infinity,Infinity];
 const entries=[],events=[],emit=game.emit;
 game.emit=function(type,data={}){events.push({type,...data});if(type==='supportArrived')entries.push({type,...data});return emit.call(this,type,data);};
 return {game,entries,events};
}
const target=game=>({x:game.width/2,z:game.depth/2});
const callTarget=(game,kind)=>{
 const middle=target(game);
 return kind==='incendiary'?{areas:[middle,{x:middle.x-600,z:middle.z},{x:middle.x+600,z:middle.z}]}:middle;
};

test('each Bradley, A-10, missile and incendiary call announces one entry with the support identifier',()=>{
 for(const team of [0,1])for(const kind of ['armor','a10','missile','incendiary']){
  const {game,entries,events}=scene(),result=game.requestSupport(team,kind,callTarget(game,kind));
  assert.equal(result.ok,true);assert.equal(entries.length,1);
  const support=game.supports.find(s=>s.id===result.supportId),entry=entries[0];
  assert.deepEqual(entry,{type:'supportArrived',team,kind,supportFaction:'us',supportId:support.id,x:support.x,z:support.z});
  assert.equal(events.filter(e=>e.type==='supportCalled'&&e.kind===kind).length,1,'existing purchase notification remains');
  if(kind==='armor'){assert.equal(events.filter(e=>e.type==='vehicle').length,1);assert.equal(support.phase,'deploying');assert.equal(support.x,team?game.width+180:-180);}
  else if(kind==='missile')assert.equal(support.launched,false);
  else{assert.equal(support.planes.length,kind==='a10'?2:3);assert.equal(support.planes[0].visible,true);}
 }
});

test('an Abrams entry is silent while queued and announces exactly once when its three-second deployment succeeds',()=>{
 for(const team of [0,1]){
  const {game,entries}=scene(),result=game.requestSupport(team,'tank',target(game));
  assert.equal(result.ok,true);assert.equal(entries.length,0);assert.equal(game.state.support.pending.length,1);
  game.state.time=2.999;deployPendingSupport(game);assert.equal(entries.length,0);
  game.state.time=3;deployPendingSupport(game);const tank=game.units.find(u=>u.kind==='tank'&&u.team===team);
  assert.ok(tank);assert.deepEqual(entries,[{type:'supportArrived',team,kind:'tank',supportFaction:'us',supportId:result.supportId,unitId:tank.id,x:tank.x,z:tank.z}]);
  for(let i=0;i<120;i++){game.state.time+=1/60;deployPendingSupport(game);}
  assert.equal(entries.length,1);assert.equal(game.state.support.pending.length,0);
 }
});

test('full population delays the tank radio until a real vacancy, and defeat never announces an undeployed tank',()=>{
 for(const team of [0,1]){
  const {game,entries}=scene(),result=game.requestSupport(team,'tank',target(game));
  while(game.units.filter(u=>u.team===team).length<BATTLE_RULES.BATTLE_CAP)game.spawnUnit(team);
  game.state.time=30;deployPendingSupport(game);assert.equal(entries.length,0);assert.equal(game.state.support.pending.length,1);
  const index=game.units.findIndex(u=>u.team===team);game.units.splice(index,1);deployPendingSupport(game);
  assert.equal(entries.length,1);assert.equal(entries[0].supportId,result.supportId);assert.equal(game.units.filter(u=>u.team===team).length,BATTLE_RULES.BATTLE_CAP);
 }
 const {game,entries}=scene();game.requestSupport(0,'tank',target(game));game.state.time=30;game.state.winner=1;deployPendingSupport(game);assert.equal(entries.length,0);
});

test('AI commanders use the same entry events for all five ordinary supports from both armies',()=>{
 for(const team of [0,1])for(const [kind,index]of [['armor',1],['tank',2],['a10',3],['missile',0],['incendiary',4]]){
  const {game,entries,events}=scene({playerTeam:1-team});game.state.time=8;game.state.support.ai.plan[team]=index;
  game.state.support.points[1-team]=0;
  for(const unit of game.units)unit.x=game.width/2+(unit.team===0?-1:1)*400;
  updateSupportCommander(game);assert.equal(events.filter(e=>e.type==='supportAI'&&e.team===team&&e.kind===kind).length,1);
  assert.equal(entries.length,kind==='tank'?0:1);
  if(kind==='tank'){game.state.time=11;deployPendingSupport(game);assert.equal(entries.length,1);}
  assert.equal(entries[0].team,team);assert.equal(entries[0].kind,kind);assert.equal(typeof entries[0].supportId,'number');
 }
});

test('entry does not repeat on later aircraft arrivals or after the Bradley begins roaming',()=>{
 for(const kind of ['armor','a10','incendiary']){
  const {game,entries}=scene();game.units=[];game.covers=[];game.vehicles=[];
  const result=game.requestSupport(0,kind,callTarget(game,kind));assert.equal(result.ok,true);
  const support=game.supports[0];let lastVisible=false;
  for(let i=0;i<2400;i++){game.state.time+=1/60;updateTacticalSupport(game,1/60);lastVisible ||= !!support.planes?.at(-1)?.visible;}
  assert.equal(entries.length,1);assert.equal(entries[0].supportId,result.supportId);
  if(kind==='armor'){assert.equal(support.phase,'roaming');assert.ok(game.supports.includes(support));}
  else assert.equal(lastVisible,true);
 }
});

test('rejected calls and previews do not announce, while a fresh restarted battle can reuse a support id',()=>{
 for(const kind of ['armor','tank','a10','incendiary']){
  const {game,entries}=scene();const preview=callTarget(game,kind);assert.equal(entries.length,0);
  game.state.support.points[0]=0;assert.equal(game.requestSupport(0,kind,preview).ok,false);
  game.state.support.points[0]=10000;assert.equal(game.requestSupport(0,kind,{x:NaN,z:500}).ok,false);
  assert.equal(game.requestSupport(2,kind,preview).ok,false);game.state.support.readyAt[0][kind]=10;
  assert.equal(game.requestSupport(0,kind,preview).ok,false);assert.equal(entries.length,0);
  game.config.mode='Monster';assert.equal(game.requestSupport(0,kind,preview).ok,false);assert.equal(entries.length,0);
 }
 const {game,entries}=scene(),first=game.requestSupport(0,'a10',target(game));game.restart({seed:1250});game.state.support.points[0]=10000;
 const second=game.requestSupport(0,'a10',target(game));assert.equal(second.supportId,first.supportId);assert.equal(entries.length,2);
 assert.equal(entries[0].supportId,entries[1].supportId,'consumer start reset permits reused ids from a new battle');
});
