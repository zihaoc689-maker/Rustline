import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {DOWN_POINTS,KILL_POINTS,SUPPORT_AI_RULES,updateSupportCommander,deployPendingSupport} from '../tactical-support.js';

const make=(config={})=>new Game({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1123,...config});
const awards=game=>game.events.filter(e=>e.type==='supportPoints');

test('one real knockdown awards ten points and a later execution adds twenty kill points',()=>{
 const g=make(),attacker=g.units.find(u=>u.team===1),victim=g.units.find(u=>u.team===0);g.random=()=>.75;assert.equal(DOWN_POINTS,10);assert.equal(KILL_POINTS,20);
 g.hit(victim,99999,{attacker});assert.equal(victim.state,'wounded');assert.equal(g.state.support.points[1],10);assert.equal(g.state.support.earned[1],10);assert.equal(g.downUnit(victim,attacker),false);
 g.hit(victim,50,{attacker,kind:'blast'});assert.equal(g.state.support.points[1],10,'follow-up blast damage cannot reroll the knockdown award');g.hit(victim,1,{attacker,kind:'melee'});assert.equal(victim.state,'death');assert.equal(g.state.support.points[1],30);
 g.killUnit(victim,attacker);assert.equal(g.downUnit(victim,attacker),false);assert.equal(g.state.support.points[1],30);assert.deepEqual(awards(g).map(({reason,amount})=>[reason,amount]),[['down',10],['kill',20]]);
});

test('fatal hits grant the doubled award for each infantry class to the attacking side',()=>{
 for(const team of [0,1]){
  const g=make(),attacker=g.units.find(u=>u.team===team),enemy=1-team;
  const soldier=g.units.find(u=>u.team===enemy),heavy=g.spawnUnit(enemy,{supportRole:'heavy'});
  g.random=()=>.1;
  g.hit(soldier,99999,{attacker});g.hit(heavy,99999,{attacker});
  assert.equal(soldier.state,'death');assert.equal(heavy.state,'death');
  assert.equal(g.state.support.points[team],120);assert.equal(g.state.support.earned[team],120);
  assert.equal(g.state.support.points[enemy],0);
  assert.deepEqual(awards(g).map(({team,reason,amount})=>[team,reason,amount]),[[team,'kill',20],[team,'kill',100]]);
 }
});

test('an actual teammate rescue makes the same enemy eligible for another knockdown award',()=>{
 const g=make();g.units=[];g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];const victim=g.spawnUnit(0,{x:700,z:570}),medic=g.spawnUnit(0,{x:750,z:570}),attacker=g.spawnUnit(1,{x:3000,z:570});g.control(medic);
 for(const u of g.units)Object.assign(u,{cooldown:Infinity,grenades:0,medkits:0});medic.medkits=Infinity;g.downUnit(victim,attacker);assert.equal(g.beginHeal(medic,victim),true);
 for(let i=0;i<150;i++)g.tick(1/60,{});assert.notEqual(victim.state,'wounded');assert.equal(victim.hp,victim.maxHp);assert.ok(g.events.some(e=>e.type==='heal'&&e.targetId===victim.id));assert.equal(g.downUnit(victim,attacker),true);assert.equal(g.state.support.points[1],20);assert.equal(awards(g).filter(e=>e.reason==='down').length,2);
});

test('each revived enemy can be downed again while continuous wounded state never farms extra points',()=>{
 const g=make(),victim=g.units.find(u=>u.team===1),attacker=g.units.find(u=>u.team===0);
 for(let n=0;n<5;n++){victim.state='idle';victim.hp=victim.maxHp;assert.equal(g.downUnit(victim,attacker),true);assert.equal(g.downUnit(victim,attacker),false);assert.equal(g.state.support.points[0],(n+1)*10);}assert.equal(g.state.support.earned[0],50);
});

test('friendly, unattributed, unsupported-mode and post-victory knockdowns award no points',()=>{
 for(const reason of ['friendly','environment','other-mode','finished']){
  const g=make(),victim=g.units.find(u=>u.team===0);let attacker=g.units.find(u=>u.team===1);if(reason==='friendly')attacker=g.units.find(u=>u.team===0&&u!==victim);if(reason==='environment')attacker=null;if(reason==='other-mode')g.config.mode='Monster';if(reason==='finished')g.finish(1);
  g.downUnit(victim,attacker);assert.deepEqual(g.state.support.points,[0,0],reason);assert.equal(awards(g).length,0,reason);
 }
});

test('retained enemy attribution supports a deferred low-health knockdown without granting friendly credit',()=>{
 const g=make(),victim=g.units.find(u=>u.team===0);victim.lastDamageTeam=1;g.downUnit(victim);assert.equal(g.state.support.points[1],10);const ally=g.units.find(u=>u.team===0&&u!==victim);victim.state='idle';victim.hp=100;g.downUnit(victim,ally);assert.equal(g.state.support.points[1],10);assert.equal(g.state.support.points[0],0);
});

test('tank and Bradley immunity to the wounded state prevents down-point awards',()=>{
 const g=make(),attacker=g.units.find(u=>u.team===1),tank=g.spawnUnit(0,{kind:'tank',x:700,z:570});g.state.support.points[0]=160;g.requestSupport(0,'armor',{x:1950,z:570});const car=g.supports[0];assert.equal(g.downUnit(tank,attacker),false);assert.equal(g.downUnit(car,attacker),false);assert.equal(g.state.support.points[1],0);
});

test('heavy infantry and armored targets grant their own down and kill values once per valid event',()=>{
 const g=make(),attacker=g.units.find(u=>u.team===0),s=g.state.support;
 const heavy=g.spawnUnit(1,{supportRole:'heavy'}),tank=g.spawnUnit(1,{kind:'tank'});
 s.points[1]=160;assert.ok(g.requestSupport(1,'armor',{x:1950,z:570}).ok);const car=g.supports[0];
 assert.ok(g.downUnit(heavy,attacker));assert.equal(g.downUnit(heavy,attacker),false);
 heavy.state='idle';heavy.hp=heavy.maxHp;
 assert.ok(g.downUnit(heavy,attacker));g.killUnit(heavy,attacker);g.killUnit(heavy,attacker);
 g.killUnit(car,attacker);g.killUnit(car,attacker);
 assert.ok(g.downUnit(tank,attacker,false,{allowTank:true}));g.killUnit(tank,attacker);g.killUnit(tank,attacker);
 assert.equal(s.points[0],700);assert.equal(s.earned[0],700);
 assert.deepEqual(awards(g).map(({reason,amount,total})=>[reason,amount,total]),[
  ['down',50,50],['down',50,100],['kill',100,200],['kill',100,300],['down',200,500],['kill',200,700],
 ]);
});

test('fifty enemy knockdowns fund an enemy tank through the ordinary paid commander and deployment rules',()=>{
 const g=make(),victim=g.units.find(u=>u.team===0),attacker=g.units.find(u=>u.team===1);
 for(let n=0;n<50;n++){victim.state='idle';victim.hp=victim.maxHp;g.downUnit(victim,attacker);}assert.equal(g.state.support.points[1],500);assert.equal(g.state.support.earned[1],500);assert.equal(g.state.support.points[0],0);
 g.state.time=8;g.state.support.ai.plan[1]=SUPPORT_AI_RULES.PLAN.indexOf('tank');updateSupportCommander(g);assert.equal(g.state.support.points[1],0);assert.equal(g.state.support.spent[1],500);assert.ok(g.events.some(e=>e.type==='supportAI'&&e.team===1&&e.kind==='tank'));assert.equal(g.state.support.pending.filter(p=>p.team===1&&p.kind==='tank').length,1);
 g.state.time=11;deployPendingSupport(g);const tank=g.units.find(u=>u.kind==='tank'&&u.team===1);assert.ok(tank);assert.equal(tank.hp,5000);assert.equal(g.state.support.points[0],0);
});
