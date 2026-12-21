import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {income,updateArmorBattle} from '../operations.js';
import {containmentPost,frontlineStatus} from '../frontline-control.js';
import {rearAirstrikeEdge} from '../fortifications.js';
import {awardDownPoints,awardKillPoints} from '../tactical-support.js';

const config={mode:'ArmorConflict',map:10,seed:308,playerTeam:0,leftFaction:'Russia',rightFaction:'Europe'};
const soldiers=(g,t)=>g.units.filter(u=>u.team===t&&u.kind==='human');
const advance=(g,dt)=>{g.state.time+=dt;updateArmorBattle(g,dt);};
const progress=(g,t,x)=>t?g.width-x:x;
function form(map=10,team=0){
 const g=new Game({...config,map,playerTeam:team});
 const rear=soldiers(g,team),front=soldiers(g,1-team);
 for(const u of [...rear,...front]){
  u.garrisonRole=null;u.mounted=null;u.z=450;
  u.x=progress(g,u.team,850);
 }
 for(const u of rear.slice(0,24))u.x=rearAirstrikeEdge(g.rearDefenses[team]);
 for(const u of front.slice(0,6))u.x=progress(g,1-team,g.width*.45);
 return {g,rear,front,line:g.state.frontline};
}

test('frontline · symmetric on three maps and no detection by order count alone',()=>{
 for(const map of [10,11,12])for(const team of [0,1]){
  const {g,line}=form(map,team);
  const rng=g.rng;
  advance(g,7.99);
  assert.equal(line.warning,false);
  advance(g,.01);
  assert.equal(line.warning,true);
  assert.equal(line.active,false);
  assert.equal(frontlineStatus(line,team).tone,'risk');
  assert.match(frontlineStatus(line,team).hint,/10 秒.*再派 1 人/);
  assert.doesNotMatch(frontlineStatus(line,1-team).hint,/再派|人数/);
  assert.match(frontlineStatus(line,-1).label,team?/橙队/:/蓝队/);
  assert.equal(g.events.filter(e=>e.type==='frontlineWarning').length,1);
  advance(g,9.99);assert.equal(line.active,false);
  advance(g,.01);assert.equal(line.active,true);
  assert.equal(line.team,team);
  assert.equal(g.rng,rng);
  assert.equal(frontlineStatus(line,1-team).tone,'hold');
  assert.equal(g.events.filter(e=>e.type==='frontlineLocked').length,1);
  assert.deepEqual(g.state.support.points,[0,0]);
  advance(g,4.99);assert.deepEqual(g.state.support.points,[0,0]);
  advance(g,.01);assert.equal(g.state.support.earned[1-team],50);
  assert.equal(g.state.support.points[team],0);
  advance(g,10);assert.equal(g.state.support.points[1-team],150);
 }
 const g=new Game(config);
 for(let i=0;i<40;i++){assert.ok(g.issueOrder(g.player,'retreat')>0);advance(g,1);}
 assert.equal(g.state.frontline.team,null);
 assert.deepEqual(g.state.support.points,[0,0]);
});

test('frontline · ignore casualties, PK operators, passengers, aircraft, weak squads and no midfield lead',()=>{
 const cases=[
  ({rear})=>{rear[0].x+=.01;},
  ({rear})=>{rear[0].state='ride';},
  ({rear})=>{rear[0].state='wounded';},
  ({rear})=>{rear[0].state='death';},
  ({rear})=>{rear[0].hp=0;},
  ({rear})=>{rear[0].hp=rear[0].maxHp*.44;},
  ({rear})=>{rear[0].mounted={};},
  ({rear})=>{rear[0].garrisonRole='pk';},
  ({rear})=>{rear[0].parachute=true;},
  ({rear})=>{rear[0].h=40;},
  ({rear})=>{rear[0].x=-1;},
  ({g,rear})=>{rear.at(-1).x=g.width/2;},
  ({g})=>{g.spawnUnit(0,{x:1200,z:400});},
  ({front})=>{front[5].x+=.01;},
  ({g})=>{g.rearDefenses=[];},
 ];
 for(const mutate of cases){
  const scene=form();mutate(scene);advance(scene.g,40);
  assert.equal(scene.line.team,null,mutate.toString());
  assert.equal(frontlineStatus(scene.line,1),null);
 }
 const {g,rear,line}=form();
 rear[0].hp=rear[0].maxHp*.45;
 advance(g,18);assert.equal(line.active,true);
 for(const u of rear.slice(0,10))u.state='wounded';
 advance(g,.01);assert.equal(line.active,false);
});

test('frontline · only new down and kill awards are halved, also for delayed kills and armor',()=>{
 const {g,front,rear}=form();
 const bank=g.state.support;
 income(g,0,200,'radio');
 advance(g,18);
 assert.deepEqual(bank.points,[200,0]);
 awardDownPoints(g,front[0],rear[0]);
 front[0].lastDamageTeam=0;
 awardKillPoints(g,front[0]);
 assert.equal(bank.earned[0],215);
 awardDownPoints(g,{team:1,kind:'human',supportRole:'heavy'},rear[0]);
 awardKillPoints(g,{team:1,kind:'human',supportRole:'heavy'},rear[0]);
 awardKillPoints(g,{team:1,vehicleKind:'bradley'},rear[0]);
 awardKillPoints(g,{team:1,kind:'tank'},rear[0]);
 assert.equal(bank.earned[0],440);
 awardKillPoints(g,rear[1],front[2]);assert.equal(bank.earned[1],20);
 assert.equal(income(g,0,20,'depot'),20);
 assert.equal(income(g,0,10,'radio'),10);
 assert.deepEqual(bank.points,[470,20]);
 assert.deepEqual(bank.earned,bank.points);
 assert.deepEqual(bank.spent,[0,0]);
 g.state.time=180;advance(g,5);
 assert.equal(bank.points[1],70,'line bonus remains 50 during the +10% phase');
 assert.equal(income(g,0,10,'down')+income(g,0,10,'down'),11);
 assert.equal(income(g,1,10,'kill'),11);
});

test('frontline · no double payouts, pauses and short breaks cannot restart or advance the clock',()=>{
 const {g,front,rear,line}=form();
 advance(g,17);
 front[5].x+=100;advance(g,2.9);
 assert.equal(line.elapsed,17);
 front[5].x-=100;advance(g,1);advance(g,4);
 g.state.paused=true;updateArmorBattle(g,60);
 assert.equal(line.payout,4);g.state.paused=false;
 const at=rear[0].x;rear[0].x=1200;
 advance(g,2);assert.equal(line.active,true);
 assert.match(frontlineStatus(line,0).hint,/1 秒/);
 assert.equal(line.payout,4);
 rear[0].x=at;advance(g,1);
 assert.equal(g.state.support.points[1],50);
 rear[0].x=1200;advance(g,3);
 assert.equal(line.team,null);assert.equal(line.payout,0);
 assert.equal(income(g,0,10,'down'),10);
 assert.equal(g.events.filter(e=>e.type==='frontlineLifted'&&e.active).length,1);
 rear[0].x=at;advance(g,18);
 assert.equal(g.state.support.points[1],50);
 g.finish(0);updateArmorBattle(g,10);
 assert.equal(g.state.support.points[1],50);
 g.restart(config);assert.equal(g.state.frontline.elapsed,0);
 assert.equal(g.state.frontline.active,false);assert.deepEqual(g.state.support.earned,[0,0]);
 for(const mode of ['Monster','Breakthrough','Battle']){
  g.restart({mode});assert.equal(g.state.frontline,undefined);
  assert.equal(containmentPost(g,g.units[0],null),undefined);
 }
});

test('frontline · autonomous screen rotates under armor cover, never overrides manual orders or local threats',()=>{
 const {g,front,rear,line}=form();
 advance(g,8);
 const u=front.find(u=>u.id%5===0),post=containmentPost(g,u,rear[0]);
 assert.ok(post&&post.x<g.width*.55&&post.x>g.width*.25);
 assert.equal(containmentPost(g,u,{x:g.width*.4}),undefined);
 u.order={kind:'charge'};assert.equal(containmentPost(g,u,null),undefined);
 u.order=null;u.player=true;assert.equal(containmentPost(g,u,null),undefined);
 u.player=false;
 advance(g,10);assert.equal(line.escorted,false);
 assert.ok(containmentPost(g,u,null));
 const tank=g.units.find(a=>a.team===1&&a.kind==='tank');
 tank.x=g.width*.4;tank.deploymentComplete=true;
 advance(g,.1);assert.equal(line.escorted,true);
 assert.equal(containmentPost(g,u,null),undefined);
 advance(g,20);assert.ok(containmentPost(g,u,null));
 const next=front.find(a=>a.id%5===1);
 assert.equal(containmentPost(g,next,null),undefined);
 tank.hp=tank.maxHp*.3;advance(g,.1);
 assert.ok(containmentPost(g,next,null));
});

test('frontline · repeating retreat during a real opening triggers a counter, a breakout lifts it',()=>{
 const g=new Game(config),dt=1/60;
 for(let i=0;i<45*60;i++){
  if(i%180===0)assert.ok(g.issueOrder(g.player,'retreat')>0);
  g.step(dt,{});
 }
 assert.equal(g.state.frontline.active,true);
 assert.ok(g.state.support.earned[1]>=100);
 const line=g.state.frontline,needed=line.rear[0]-Math.ceil(line.fit[0]*.75)+1;
 assert.ok(frontlineStatus(line,0).hint.includes('再派 '+needed+' 人'));
 assert.doesNotMatch(frontlineStatus(line,-1).hint,/再派/);
 assert.ok(g.armorConflictInfantryCount(0)>=50,'reinforcements have not been cancelled');
 assert.ok(g.issueOrder(g.player,'charge')>0);
 for(let i=0;i<10*60;i++)g.step(dt,{});
 assert.equal(g.state.frontline.active,false);
 assert.ok(g.state.frontline.rear[0]<g.state.frontline.fit[0]*.75);
});
