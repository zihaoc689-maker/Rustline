import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateNuclearStrike} from '../nuclear-support.js';

function scene(team=0){
 const g=new Game({mode:'Battle',playerTeam:team,leftFaction:'Normal',rightFaction:'Normal',seed:134});g.units=[];g.vehicles=[];g.covers=[];g.playerId=null;
 const ally=g.spawnUnit(team,{x:400,z:400,weapon:'AK'}),enemy=g.spawnUnit(1-team,{x:g.width-400,z:400,weapon:'AK'});
 for(const u of [ally,enemy])Object.assign(u,{action:{type:'hold',targetId:u.id},actionTime:Infinity,cooldown:Infinity,grenades:0,medkits:0});
 g.control(ally);g.state.support.points=[10000,10000];g.events=[];g.state.nextVehicle=[Infinity,Infinity];return {g,ally,enemy,team};
}
function advance(g,dt){if(!g.state.paused)g.state.time+=dt;updateNuclearStrike(g,dt);}
const blasts=g=>g.events.filter(e=>e.type==='nuclearDetonation');
const armed=g=>g.events.filter(e=>e.type==='nuclearArmed');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

test('paying5000 arms a target-free10-second countdown without early damage, sound, flash, camera effects or victory',()=>{
 for(const team of [0,1]){
  const {g,ally,enemy}=scene(team);g.state.time=12.5;const hp=[ally.hp,enemy.hp];assert.equal(g.state.nuclearStrike,null);assert.equal(g.requestSupport(team,'nuke').ok,true);
  const s=g.state.nuclearStrike;assert.equal(s.phase,'armed');assert.equal(s.team,team);assert.equal(s.remaining,10);assert.equal(s.armedAt,12.5);assert.equal(s.deadline,22.5);assert.equal(g.state.support.spent[team],5000);assert.equal(g.state.support.points[team],5000);
  assert.equal(armed(g).length,1);assert.equal(armed(g)[0].supportId,s.id);assert.equal(armed(g)[0].remaining,10);assert.equal(armed(g)[0].deadline,22.5);
  advance(g,9.999999);assert.ok(s.remaining>0);assert.equal(s.phase,'armed');assert.equal(g.winner,null);assert.deepEqual([ally.hp,enemy.hp],hp);assert.equal(g.effects.length,0);assert.equal(g.events.filter(e=>e.type==='explosion').length,0);assert.equal(blasts(g).length,0);
  advance(g,.000001);assert.equal(s.remaining,0);assert.equal(s.phase,'detonated');close(s.detonatedAt,22.5);assert.equal(enemy.state,'wounded');assert.equal(ally.hp,hp[0]);assert.equal(g.winner,null);assert.equal(blasts(g).length,1);assert.equal(g.effects.filter(e=>e.type==='nuclearExplosion').length,1);
 }
});

test('a pending countdown blocks both armies from paying again while ordinary supports remain purchasable',()=>{
 const {g}=scene();assert.equal(g.requestSupport(0,'nuke').ok,true);const strike=g.state.nuclearStrike;
 for(const team of [0,1]){const points=g.state.support.points[team],spent=g.state.support.spent[team];const result=g.requestSupport(team,'nuke');assert.equal(result.ok,false);assert.match(result.reason,/倒计时/);assert.equal(g.state.support.points[team],points);assert.equal(g.state.support.spent[team],spent);assert.equal(g.state.nuclearStrike,strike);}
 assert.equal(armed(g).length,1);assert.equal(g.requestSupport(1,'missile',{x:2000,z:700}).ok,true);assert.equal(g.supports.filter(s=>s.kind==='missile').length,1);assert.equal(strike.remaining,10);assert.equal(g.winner,null);
});

test('pause and invalid elapsed values freeze the countdown, then simulation resumes without a wall-clock jump',()=>{
 const {g}=scene();g.requestSupport(0,'nuke');advance(g,3.25);const strike=g.state.nuclearStrike;close(strike.remaining,6.75);
 g.state.paused=true;advance(g,500);g.step(20,{});assert.equal(g.time,3.25);close(strike.remaining,6.75);assert.equal(blasts(g).length,0);
 g.state.paused=false;for(const dt of [NaN,Infinity,0,-1])updateNuclearStrike(g,dt);close(strike.remaining,6.75);
 advance(g,6.749999);assert.equal(strike.phase,'armed');advance(g,.000001);assert.equal(strike.phase,'detonated');assert.equal(blasts(g).length,1);
});

test('30/60/144Hz, variable-speed steps and a large dt each arm once and detonate only once',()=>{
 for(const hz of [30,60,144]){
  const {g}=scene();g.requestSupport(0,'nuke');for(let i=0;i<hz*10-1;i++)advance(g,1/hz);assert.equal(g.winner,null);assert.equal(blasts(g).length,0);advance(g,1/hz);
  assert.equal(g.state.nuclearStrike.phase,'detonated');assert.equal(blasts(g).length,1);close(g.time,10);updateNuclearStrike(g,100);assert.equal(blasts(g).length,1);
 }
 const variable=scene().g;variable.requestSupport(0,'nuke');for(const dt of [1,.5,2.5,3.25,2.749])advance(variable,dt);assert.equal(blasts(variable).length,0);advance(variable,.001);assert.equal(blasts(variable).length,1);
 const whole=scene().g;whole.requestSupport(0,'nuke');advance(whole,100);assert.equal(blasts(whole).length,1);assert.equal(armed(whole).length,1);assert.equal(whole.state.support.spent[0],5000);assert.equal(whole.winner,null);
});

test('real engine steps advance the countdown while combat deployments and convoy movement continue normally',()=>{
 const {g}=scene();assert.equal(g.requestSupport(0,'tank',{x:500,z:500}).ok,true);assert.equal(g.requestSupport(0,'nuke').ok,true);g.state.nextVehicle=[0,0];
 g.step(4,{});close(g.state.nuclearStrike.remaining,6);assert.equal(g.winner,null);assert.ok(g.units.some(u=>u.kind==='tank'&&u.team===0));assert.equal(g.state.support.pending.length,0);
 assert.equal(g.vehicles.length,2);const vehicles=g.vehicles.map(v=>[v,v.x]);g.step(1,{});close(g.state.nuclearStrike.remaining,5);assert.ok(vehicles.every(([v,x])=>v.x!==x));assert.equal(blasts(g).length,0);
});

test('a natural wipe of either army at the countdown boundary wins normally and cancels the untriggered blast',()=>{
 for(const wipedTeam of [0,1]){
  const {g,ally,enemy}=scene();g.requestSupport(0,'nuke');advance(g,9.99);g.killUnit(wipedTeam===0?ally:enemy,{team:1-wipedTeam});g.step(.01,{});
  assert.equal(g.winner,1-wipedTeam);assert.equal(g.state.nuclearStrike.phase,'cancelled');assert.equal(g.state.nuclearStrike.remaining,0);assert.equal(g.events.filter(e=>e.type==='nuclearCancelled').length,1);assert.equal(blasts(g).length,0);assert.equal(g.effects.some(e=>e.type==='nuclearExplosion'),false);
  updateNuclearStrike(g,100);assert.equal(blasts(g).length,0);assert.equal(g.state.support.spent[0],5000);
 }
 const {g,ally,enemy}=scene();g.requestSupport(0,'nuke');g.killUnit(ally,{team:1});g.killUnit(enemy,{team:0});g.checkVictory();assert.equal(g.winner,'draw');assert.equal(g.state.nuclearStrike.phase,'cancelled');assert.equal(blasts(g).length,0);
});

test('restart near the deadline removes all pending nuclear state and never resurrects the old strike',()=>{
 const {g}=scene();g.requestSupport(0,'nuke');advance(g,9.999);const id=g.state.nuclearStrike.id;g.restart();assert.equal(g.state.nuclearStrike,null);assert.equal(g.winner,null);assert.deepEqual(g.state.support.points,[0,0]);assert.deepEqual(g.state.support.spent,[0,0]);
 updateNuclearStrike(g,100);assert.equal(g.state.nuclearStrike,null);assert.equal(blasts(g).length,0);assert.equal(g.effects.some(e=>e.type==='nuclearExplosion'),false);assert.ok(!g.events.some(e=>e.type==='nuclearDetonation'&&e.supportId===id));
});
