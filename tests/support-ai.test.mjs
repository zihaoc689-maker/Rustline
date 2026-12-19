import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {heavySupportLimit,MISSILE_RULES,SUPPORTS,SUPPORT_AI_RULES,heavySupportCount,deployPendingSupport,updateSupportCommander,setAutomaticSupport} from '../tactical-support.js';
import {airstrikeForwardPoint} from '../fortifications.js';

const make=(config={})=>new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1900,...config});
const automaticOff=Object.fromEntries(Object.keys(SUPPORTS).map(kind=>[kind,false]));
const calls=g=>g.events.filter(e=>e.type==='supportAI');
function decide(g,time){g.state.time=time;updateSupportCommander(g);}
function moveOutOfRear(g){
 for(const unit of g.units)unit.x=unit.team?g.width-1120:1120;
 return g;
}
function formation(config){
 const g=make(config);g.units=[];g.covers=[];g.vehicles=[];g.playerId=null;
 for(let i=0;i<4;i++)g.spawnUnit(1,{x:2300+i*30,z:100+i*100});
 for(const [x,z]of [[1000,300],[1030,320],[1060,340],[500,700]])g.spawnUnit(0,{x,z});
 return g;
}

test('heavy slot counts include wounded and riding passengers but never legacy paid calls',()=>{
 const g=make();assert.equal(heavySupportLimit(g),4);g.state.support.points=[1000,1000];
 const a=g.spawnUnit(0,{supportRole:'heavy'}),b=g.spawnUnit(0,{supportRole:'heavy'}),c=g.spawnUnit(0,{supportRole:'heavy'});b.state='wounded';c.state='ride';
 assert.equal(heavySupportCount(g,0),3);assert.equal(heavySupportCount(g,1),0);g.state.support.pending.push({id:999,team:0,kind:'heavy',readyAt:Infinity});assert.equal(heavySupportCount(g,0),3);
 const before=g.state.support.points[0];assert.equal(g.requestSupport(0,'heavy').ok,false);assert.equal(g.state.support.points[0],before);deployPendingSupport(g);assert.equal(g.state.support.pending.length,0);
 g.killUnit(a,{team:1});assert.equal(heavySupportCount(g,0),2);assert.equal(g.state.support.readyAt[0].heavy,undefined);
});

test('automatic support defaults on for either player side and both sides in spectator mode',()=>{
 for(const playerTeam of [0,1,-1]){
  const g=moveOutOfRear(make({playerTeam}));g.state.support.points=[1000,1000];decide(g,7.99);assert.equal(calls(g).length,0);
  decide(g,8);const teams=calls(g).map(e=>e.team);assert.deepEqual(teams,playerTeam<0?[0,1]:[1-playerTeam]);assert.ok(calls(g).every(e=>e.kind==='missile'));
  assert.deepEqual(g.state.support.points,[920,920]);
  if(playerTeam>=0)assert.ok(g.events.some(e=>e.type==='supportAutoCall'&&e.team===playerTeam&&e.kind==='missile'));
 }
 const g=make({playerTeam:-1,automaticSupport:automaticOff});g.state.support.points=[1000,1000];const u=g.units.find(u=>u.team===0);assert.equal(g.takeControl(u.id),true);decide(g,8);assert.deepEqual(calls(g).map(e=>e.team),[1]);
 assert.equal(g.state.support.points[0],1000);
});

test('ten real enemy kills fund paid opposing missile while removed heavy support is never selected',()=>{
 const g=moveOutOfRear(make()),attacker=g.units.find(u=>u.team===1);
 for(let i=0;i<10;i++){const victim=g.spawnUnit(0);g.killUnit(victim,attacker);g.killUnit(victim,attacker);}
 assert.equal(g.state.support.points[1],200);assert.equal(g.state.support.earned[1],200);decide(g,8);
 assert.equal(calls(g).length,1);assert.equal(calls(g)[0].kind,'missile');assert.equal(calls(g)[0].cost,80);assert.equal(g.state.support.points[1],120);assert.equal(g.state.support.spent[1],80);assert.equal(g.state.support.readyAt[1].missile,33);
 assert.equal(g.state.support.pending.length,0);assert.equal(g.supports[0].kind,'missile');assert.ok(!SUPPORT_AI_RULES.PLAN.includes('heavy'));
});

test('planned purchases use all five targeted support types and respect real call intervals',()=>{
 const g=formation();g.state.support.points[1]=1300;
 for(const time of [8,8.1,11,15.99])decide(g,time);assert.deepEqual(calls(g).map(e=>e.kind),['missile']);
 decide(g,16);decide(g,24);assert.deepEqual(calls(g).map(e=>e.kind),['missile','armor','tank']);assert.deepEqual(SUPPORT_AI_RULES.PLAN,['missile','armor','tank','a10','incendiary']);
 assert.equal(g.state.support.points[1],560);assert.equal(g.state.support.spent[1],740);assert.equal(g.state.support.pending.filter(p=>p.kind==='tank'&&p.team===1).length,1);
 assert.equal(SUPPORT_AI_RULES.DECISION_INTERVAL,3);assert.equal(SUPPORT_AI_RULES.CALL_GAP,8);const count=calls(g).length;for(let i=0;i<100;i++)decide(g,24+i*.01);assert.equal(calls(g).length,count);
 decide(g,32);decide(g,40);assert.deepEqual(calls(g).map(e=>e.kind),SUPPORT_AI_RULES.PLAN);assert.equal(g.state.support.points[1],40);assert.equal(g.state.support.spent[1],1260);
});

test('missile uses the densest live cluster and armor uses the busiest depth row',()=>{
 for(const [kind,cost]of [['missile',80],['armor',160]]){
  const g=formation();g.state.support.ai.plan[1]=SUPPORT_AI_RULES.PLAN.indexOf(kind);g.state.support.points[1]=cost;decide(g,8);
  const center={x:1030,z:320},expected=kind==='missile'?airstrikeForwardPoint(g,1,center,MISSILE_RULES.BLAST_RADIUS):center;
  const call=calls(g)[0];assert.equal(call.kind,kind);assert.equal(call.targetCount,3);assert.equal(call.x,expected.x);assert.equal(call.z,expected.z);assert.equal(g.supports[0].team,1);assert.equal(g.state.support.points[1],0);
 }
});

test('an affordable missile does not consume the budget saved for a planned vehicle or ultimate tank',()=>{
 for(const [kind,cost]of [['armor',160],['tank',500]]){
  const g=formation();g.state.support.ai.plan[1]=SUPPORT_AI_RULES.PLAN.indexOf(kind);g.state.support.points[1]=100;decide(g,8);assert.equal(calls(g).length,0);assert.equal(g.state.support.points[1],100);
  g.state.support.points[1]=cost-1;decide(g,11);assert.equal(calls(g).length,0);g.state.support.points[1]=cost;decide(g,14);assert.equal(calls(g)[0].kind,kind);assert.equal(g.state.support.points[1],0);
 }
});

test('cooling supports and an occupied tank slot are skipped without bypassing restrictions',()=>{
 const g=formation();g.spawnUnit(1,{kind:'tank'});g.state.support.points[1]=1000;g.state.support.readyAt[1].missile=40;g.state.support.readyAt[1].armor=60;g.state.support.readyAt[1].a10=70;g.state.support.readyAt[1].incendiary=80;
 decide(g,8);decide(g,16);assert.equal(calls(g).length,0);assert.equal(g.state.support.points[1],1000);
 g.state.support.readyAt[1].armor=0;decide(g,19);assert.equal(calls(g)[0].kind,'armor');assert.equal(g.state.support.points[1],840);
});

test('support AI stays idle when disabled by mode, while paused or finished, and without living combatants',()=>{
 for(const reason of ['mode','paused','winner','own-wounded','enemies-wounded','enemies-dead']){
  const g=formation();g.state.support.points[1]=1000;
  if(reason==='mode')g.config.mode='Monster';if(reason==='paused')g.state.paused=true;if(reason==='winner')g.state.winner=1;
  if(reason==='own-wounded')for(const u of g.units.filter(u=>u.team===1))g.downUnit(u,{team:0});
  if(reason==='enemies-wounded')for(const u of g.units.filter(u=>u.team===0))g.downUnit(u,{team:1});
  if(reason==='enemies-dead')for(const u of g.units.filter(u=>u.team===0)){u.hp=0;u.state='death';}
  const balance=g.state.support.points[1];decide(g,8);assert.equal(calls(g).length,0,reason);assert.equal(g.state.support.points[1],balance,reason);
 }
});

test('the fixed update spends paid enemy missile, resets planner state, and resolves wipes first',()=>{
 const g=make();g.state.nextVehicle=[Infinity,Infinity];g.state.support.points[1]=80;g.state.support.earned[1]=80;
 for(let i=0;i<12*60;i++){for(const u of g.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenadeCooldown:Infinity,grenades:u.supportRole?0:1,medkits:Infinity});g.tick(1/60,{});}
 assert.ok(calls(g).some(e=>e.kind==='missile'&&e.team===1));assert.equal(g.state.support.spent[1],80);assert.equal(g.state.support.points[1],0);assert.ok(g.events.some(e=>e.type==='explosion'&&e.kind==='missile'&&e.team===1));assert.equal(g.units.some(u=>u.supportRole==='heavy'),false);
 g.restart();assert.deepEqual(g.state.support.ai,{nextThink:[8,8],nextCall:[8,8],plan:[0,0],lastCall:null});assert.deepEqual(g.state.support.points,[0,0]);
 const wipe=formation();wipe.state.support.points[1]=1000;wipe.state.time=8;for(const u of wipe.units.filter(u=>u.team===0)){u.hp=0;u.state='death';}wipe.tick(1/60,{});assert.equal(wipe.state.winner,1);assert.equal(calls(wipe).length,0);assert.equal(wipe.state.support.spent[1],0);
});

test('an enabled team card calls the selected support through normal spending, placement and cooldown',()=>{
 const battleCards=Object.keys(make().state.support.readyAt[0]);
 for(const team of [0,1])for(const kind of battleCards){
  const spec=SUPPORTS[kind];
  const g=moveOutOfRear(make({playerTeam:team,automaticSupport:automaticOff}));g.state.support.points[team]=10000;
  assert.equal(setAutomaticSupport(g,1-team,kind,true),false);
  assert.equal(setAutomaticSupport(g,team,kind,true),true);
  g.state.paused=true;decide(g,8);assert.equal(g.state.support.spent[team],0);
  g.state.paused=false;decide(g,8);decide(g,8.1);
  const events=g.events.filter(e=>e.type==='supportAutoCall');assert.deepEqual(events.map(e=>[e.team,e.kind,e.cost]),[[team,kind,spec.cost]]);
  assert.equal(g.state.support.points[team],10000-spec.cost);assert.equal(g.state.support.readyAt[team][kind],8+spec.cooldown);
  if(kind==='tank')assert.equal(g.state.support.pending[0].kind,'tank');
  else if(kind==='nuke')assert.equal(g.state.nuclearStrike.phase,'armed');
  else assert.equal(g.supports[0].kind,kind);
  assert.equal(setAutomaticSupport(g,team,kind,false),true);
  decide(g,100);assert.equal(g.events.filter(e=>e.type==='supportAutoCall').length,1);
  g.restart();assert.equal(g.state.support.autoEnabled[team][kind],false);
 }
});

test('automatic support settings keep explicit choices through restart, mode changes and a saved configuration',()=>{
 const g=make();
 assert.ok(g.state.support.autoEnabled.every(cards=>Object.values(cards).every(Boolean)));
 assert.equal(setAutomaticSupport(g,0,'nuke',false),true);
 assert.equal(setAutomaticSupport(g,0,'tank',false),true);
 g.restart();assert.equal(g.state.support.autoEnabled[0].nuke,false);
 assert.equal(g.state.support.autoEnabled[0].tank,false);
 assert.equal(g.state.support.autoEnabled[0].a10,true);
 g.restart({mode:'ArmorConflict'});
 assert.equal(g.state.support.autoEnabled[0].steelFlood,true);
 assert.equal(g.state.support.autoEnabled[0].tank,true);
 assert.equal(Object.hasOwn(g.state.support.autoEnabled[0],'nuke'),false);
 assert.equal(setAutomaticSupport(g,0,'steelFlood',false),true);
 const saved=JSON.parse(JSON.stringify(g.config)), restored=new Game(saved);
 assert.equal(restored.state.support.autoEnabled[0].steelFlood,false);
 restored.restart({mode:'Monster',playerFaction:'US'});
 assert.equal(restored.state.support.autoEnabled[0].nuke,false);
 assert.equal(restored.state.support.autoEnabled[0].armor,true);
 restored.restart({mode:'ArmorConflict'});
 assert.equal(restored.state.support.autoEnabled[0].steelFlood,false);
});

test('automatic support filters wounded targets and locked cards and keeps the shared spend interval',()=>{
 const g=formation({automaticSupport:automaticOff});g.state.support.points[0]=1000;
 for(const kind of ['missile','armor','tank'])assert.equal(setAutomaticSupport(g,0,kind,true),true);
 g.state.support.readyAt[0].missile=30;g.spawnUnit(0,{kind:'tank'});
 for(const u of g.units.filter(u=>u.team===1))g.downUnit(u,{team:0});
 decide(g,8);assert.equal(g.events.some(e=>e.type==='supportAutoCall'),false);
 const enemy=g.units.find(u=>u.team===1);enemy.state='idle';enemy.hp=100;
 decide(g,11);decide(g,18.99);assert.deepEqual(g.events.filter(e=>e.type==='supportAutoCall').map(e=>e.kind),['armor']);
 decide(g,30);assert.deepEqual(g.events.filter(e=>e.type==='supportAutoCall').map(e=>e.kind),['armor','missile']);
});

test('enabled nuclear support takes priority when a valid active target is present',()=>{
 const g=formation();g.state.support.points[0]=6000;
 assert.equal(setAutomaticSupport(g,0,'missile',true),true);assert.equal(setAutomaticSupport(g,0,'nuke',true),true);
 decide(g,8);assert.equal(g.state.nuclearStrike.team,0);assert.deepEqual(g.events.filter(e=>e.type==='supportAutoCall').map(e=>e.kind),['nuke']);
 assert.equal(g.supports.length,0);assert.equal(g.state.support.points[0],1000);
});

test('the controlled team saves for the next selected regular support in the rotation',()=>{
 const g=formation({automaticSupport:automaticOff});g.state.support.points[0]=160;
 for(const kind of ['missile','tank','a10'])assert.equal(setAutomaticSupport(g,0,kind,true),true);
 decide(g,8);assert.equal(g.state.support.spent[0],80);
 g.state.support.points[0]=230;decide(g,33);assert.equal(g.state.support.spent[0],80);
 g.state.support.points[0]=500;decide(g,36);
 assert.deepEqual(g.events.filter(e=>e.type==='supportAutoCall').map(e=>e.kind),['missile','tank']);
 assert.equal(g.state.support.points[0],0);
});
