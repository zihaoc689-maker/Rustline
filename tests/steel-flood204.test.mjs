import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BATTLE_RULES} from '../battle-rules.js';
import {ARMOR_BATTLEFIELD} from '../battlefields.js';
import {allowsTacticalSupport} from '../game-modes.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {
 STEEL_FLOOD_RULES,SUPPORTS,deployPendingSupport,
 setAutomaticSupport,tankSupportCallSize,tankSupportCount,updateSupportCommander,
} from '../tactical-support.js';

const make=(options={})=>new Game({mode:'ArmorConflict',leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:204,...options});
const alive=(game,team)=>game.units.filter(unit=>unit.team===team&&unit.hp>0);
const formation=(game,team)=>alive(game,team).filter(unit=>unit.steelFlood);
const point=game=>({x:game.width/2,z:game.depth/2});
const {OPENING_COOLDOWN_SECONDS,COOLDOWN_SECONDS}=STEEL_FLOOD_RULES;

test('Steel Flood is exclusive to Armor Conflict and rejected calls spend no points',()=>{
 for(const mode of ['Battle','Monster','ArmorConflict']){
  const game=make({mode,playerFaction:'US'}),account=game.state.support;
  const eligible=mode==='ArmorConflict';
  assert.equal(allowsTacticalSupport(mode,'steelFlood'),eligible);
  assert.ok(account.readyAt.every(deadlines=>Object.hasOwn(deadlines,'steelFlood')===eligible));
  assert.equal(setAutomaticSupport(game,0,'steelFlood',true),eligible);
  game.state.time=OPENING_COOLDOWN_SECONDS;
  account.points[0]=1499;
  assert.equal(game.requestSupport(0,'steelFlood').ok,false);
  account.points[0]=1500;
  if(!eligible)assert.equal(game.requestSupport(0,'steelFlood').ok,false);
  assert.deepEqual([account.points[0],account.spent[0],formation(game,0).length],[1500,0,0]);
  game.state.winner=1;
  assert.equal(game.requestSupport(0,'steelFlood').ok,false);
  assert.equal(account.points[0],1500);
 }
});

test('both sides start Steel Flood on a 150-second cooldown and can buy ordinary support meanwhile',()=>{
 const game=make(),bank=game.state.support;
 assert.deepEqual(bank.readyAt.map(deadlines=>deadlines.steelFlood),[150,150]);
 assert.ok(bank.readyAt.every(deadlines=>deadlines.tank===0&&deadlines.armor===0));
 setAutomaticSupport(game,0,'steelFlood',true);
 bank.points=[1500,1500];
 for(const team of [0,1])assert.equal(game.requestSupport(team,'steelFlood').ok,false);
 game.state.time=149.99;
 for(const team of [0,1])assert.equal(game.requestSupport(team,'steelFlood').ok,false);
 assert.deepEqual(bank.points,[1500,1500]);
 updateSupportCommander(game);
 const called=()=>game.events.filter(event=>event.type==='supportCalled').map(event=>[event.team,event.kind]);
 assert.deepEqual(called(),[[0,'tank'],[1,'tank']]);
 assert.deepEqual(bank.readyAt.map(deadlines=>deadlines.steelFlood),[150,150]);
 assert.deepEqual(bank.points,[1000,1000]);
 game.state.time=150;
 bank.points=[1500,1500];
 updateSupportCommander(game);
 assert.deepEqual(called(),[[0,'tank'],[1,'tank'],[0,'steelFlood'],[1,'steelFlood']]);
 assert.deepEqual(bank.readyAt.map(deadlines=>deadlines.steelFlood),[270,270]);
 game.restart();
 assert.equal(game.time,0);
 assert.deepEqual(game.state.support.readyAt.map(deadlines=>deadlines.steelFlood),[150,150]);
});

test('Steel Flood directly deploys five faction tanks toward mid-map over the ordinary cap',()=>{
 assert.equal(SUPPORTS.steelFlood.targeted,false);
 for(const [team,faction] of [[0,'us'],[1,'ru'],[0,'eu']]){
  const game=make(team===0&&faction==='eu'?{leftFaction:'Europe'}:{});
  const account=game.state.support,deployment=point(game);
  account.points[team]=500+2*STEEL_FLOOD_RULES.COST;
  assert.equal(game.requestSupport(team,'tank',deployment).ok,true);
  game.state.time=3;
  deployPendingSupport(game);
  assert.equal(tankSupportCount(game,team),3);
  assert.equal(tankSupportCallSize(game,team),0);
  assert.equal(game.requestSupport(team,'tank',deployment).ok,false);

  game.state.time=OPENING_COOLDOWN_SECONDS;
  const result=game.requestSupport(team,'steelFlood'),tanks=formation(game,team);
  assert.equal(result.ok,true);
  assert.equal(result.cost,1500);
  assert.equal(result.supportCount,5);
  assert.deepEqual(result.supportIds,tanks.map(tank=>tank.id));
  assert.equal(tanks.length,5);
  assert.ok(tanks.every(tank=>tank.kind==='tank'&&tank.supportFaction===faction&&game.canControl(tank)===(team===0)));
  assert.equal(account.pending.length,0);
  assert.equal(account.points[team],1500);
  assert.equal(account.spent[team],2000);
  const repeatAt=OPENING_COOLDOWN_SECONDS+COOLDOWN_SECONDS;
  assert.equal(account.readyAt[team].steelFlood,repeatAt);
  assert.equal(tankSupportCount(game,team),3);
  const lanes=tanks.map(tank=>tank.deployTarget.z);
  assert.equal(lanes[2],deployment.z);
  assert.equal(lanes[0]+lanes[4],game.depth);
  assert.equal(lanes[1]+lanes[3],game.depth);
  assert.ok(tanks.every(tank=>tank.deployTarget.x===deployment.x&&tank.deployTarget.z>=80&&tank.deployTarget.z<=game.depth-80));
  assert.equal(new Set(tanks.map(tank=>tank.z)).size,5);

  const direction=team?-1:1,xBefore=tanks.map(tank=>tank.x);
  for(let tick=0;tick<30;tick++){
   game.state.time+=1/60;
   for(const tank of tanks)updateTank(game,tank,1/60);
  }
  assert.ok(tanks.every((tank,index)=>(tank.x-xBefore[index])*direction>0));
  const arrivals=game.events.filter(event=>event.type==='supportArrived'&&event.supportKind==='steelFlood');
  const purchases=game.events.filter(event=>event.type==='supportCalled'&&event.kind==='steelFlood');
  assert.deepEqual(arrivals.map(event=>[event.kind,event.supportId,event.supportCount]),[['tank',result.supportId,5]]);
  assert.deepEqual(purchases.map(event=>[event.x,event.z,event.supportCount]),[[deployment.x,deployment.z,5]]);
  game.state.time=repeatAt-.01;
  assert.equal(game.requestSupport(team,'steelFlood').ok,false);
  assert.equal(formation(game,team).length,5);
  game.state.time=repeatAt;
  assert.equal(game.requestSupport(team,'steelFlood',{x:25,z:25}).supportCount,5);
  assert.equal(formation(game,team).length,10);
  assert.deepEqual(formation(game,team).slice(5).map(tank=>tank.deployTarget),tanks.map(tank=>tank.deployTarget),
   'old caller coordinates do not redirect the deployment');
  assert.equal(tankSupportCount(game,team),3);
  assert.equal(account.points[team],0);
 }
});

test('both sides reach the central area of the dedicated battlefield and then gain free tank movement',()=>{
 for(const team of [0,1]){
  const game=make({map:ARMOR_BATTLEFIELD.id});
  game.state.time=OPENING_COOLDOWN_SECONDS;
  game.state.support.points[team]=STEEL_FLOOD_RULES.COST;
  assert.ok(game.requestSupport(team,'steelFlood').ok);
  const tanks=formation(game,team),reach=new Map();
  const travelBudget=(game.width/2/TANK_RULES.SPEED+10)/.05;
  for(let tick=0;tick<travelBudget&&reach.size<5;tick++){
   game.state.time+=.05;
   for(const tank of tanks){
    if(reach.has(tank.id))continue;
    updateTank(game,tank,.05);
    if(tank.deploymentComplete){
     reach.set(tank.id,tank.x);
     assert.equal(tank.rally,null);
     assert.ok(tank.roam);
    }
   }
   game.bullets=[];
  }
  assert.equal(reach.size,5,`team ${team}`);
  assert.ok([...reach.values()].every(x=>Math.abs(x-game.width/2)<=200),`central area for team ${team}`);
 }
});

test('a flood at the ordinary field limit leaves ordinary queued tank reservations intact',()=>{
 const game=make(),account=game.state.support,team=0;
 while(alive(game,team).length<BATTLE_RULES.BATTLE_CAP-1)game.spawnUnit(team);
 game.state.time=OPENING_COOLDOWN_SECONDS;
 account.points[team]=STEEL_FLOOD_RULES.COST+SUPPORTS.tank.cost;
 assert.ok(game.requestSupport(team,'tank',point(game)).ok);
 assert.equal(game.requestSupport(team,'steelFlood').supportCount,5);
 assert.equal(account.pending.length,1);
 assert.equal(alive(game,team).length,BATTLE_RULES.BATTLE_CAP+4);
 game.state.time+=3;
 deployPendingSupport(game);
 assert.equal(account.pending.length,0);
 assert.equal(alive(game,team).length,BATTLE_RULES.BATTLE_CAP+5);
 assert.equal(tankSupportCount(game,team),3);
});

test('commanders prefer Steel Flood over ordinary support even while strategic decisions are on hold',()=>{
 const automatic=enabled=>{
  const game=make(),state=game.state.support;
  setAutomaticSupport(game,0,'steelFlood',enabled);
  state.points=[1500,1500];
  game.state.time=OPENING_COOLDOWN_SECONDS;
  state.ai.nextCall=[game.time+90,game.time+90];
  updateSupportCommander(game);
  return game;
 };
 const game=automatic(true);
 assert.deepEqual([0,1].map(team=>formation(game,team).length),[5,5]);
 assert.deepEqual(game.state.support.points,[0,0]);
 assert.deepEqual(game.events.filter(event=>['supportAutoCall','supportAI'].includes(event.type))
  .map(event=>[event.team,event.kind,event.reason,event.supportCount]),
 [[0,'steelFlood','ultimate',5],[1,'steelFlood','ultimate',5]]);
 assert.ok(game.events.filter(event=>event.kind==='steelFlood')
  .every(event=>event.x===game.width/2&&event.z===game.depth/2));
 assert.equal(game.state.support.pending.length,0);
 const disabled=automatic(false);
 assert.deepEqual([0,1].map(team=>formation(disabled,team).length),[0,5]);
 assert.equal(disabled.state.support.points[0],1000,'ordinary armor priority still buys an available tank slot');
});

test('commanders save while Steel Flood is ready and spend on ordinary support while it cools down',()=>{
 const game=make(),bank=game.state.support,{COST}=STEEL_FLOOD_RULES;
 const calledKinds=()=>game.events.filter(event=>event.type==='supportCalled').map(event=>event.kind);
 setAutomaticSupport(game,0,'steelFlood',true);
 setAutomaticSupport(game,0,'missile',true);
 bank.points=[COST-1,COST-1];
 game.state.time=OPENING_COOLDOWN_SECONDS;
 updateSupportCommander(game);
 assert.deepEqual(calledKinds(),[]);
 assert.deepEqual(bank.points,[COST-1,COST-1]);

 bank.points=[COST,COST];
 updateSupportCommander(game);
 assert.deepEqual(calledKinds(),['steelFlood','steelFlood']);
 assert.deepEqual(bank.points,[0,0]);
 const expiresAt=game.time+COOLDOWN_SECONDS;

 bank.points=[COST-1,COST-1];
 game.state.time=OPENING_COOLDOWN_SECONDS+1;
 updateSupportCommander(game);
 game.state.time=OPENING_COOLDOWN_SECONDS+2;
 updateSupportCommander(game);
 game.state.time=OPENING_COOLDOWN_SECONDS+10;
 updateSupportCommander(game);
 // The Russian army has no targets in direct-fire reach yet and substitutes
 // its next eligible card for All Out Attack while the flood is cooling.
 const cooldownCalls=['steelFlood','steelFlood','tank','tank','armor','armor','missile','a10'];
 assert.deepEqual(calledKinds(),cooldownCalls);

 bank.points=[COST-1,COST-1];
 game.state.time=expiresAt;
 updateSupportCommander(game);
 assert.deepEqual(calledKinds(),cooldownCalls);
 assert.deepEqual(bank.points,[COST-1,COST-1]);
 bank.points=[COST,COST];
 updateSupportCommander(game);
 assert.deepEqual(calledKinds(),[...cooldownCalls,'steelFlood','steelFlood']);
 assert.deepEqual(bank.points,[0,0]);
});
