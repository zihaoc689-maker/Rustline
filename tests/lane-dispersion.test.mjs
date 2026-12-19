import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {LANE_RULES,selectLaneEnemy,laneAdvanceGoal} from '../tactics.js';

function battle(Type=Game,map=1,faction='Normal',mode='Battle'){
 const g=new Type({mode,map,playerTeam:-1,leftFaction:faction,rightFaction:'Normal',seed:1130+map});g.state.nextVehicle=[Infinity,Infinity];
 for(const u of g.units){Object.assign(u,{invulnerable:true,grenades:1,grenadeCooldown:Infinity,medkits:Infinity});if(faction!=='Bandit'||u.team===1)g.equip(u,'AK');}
 return g;
}
function simulate(g,n){let shots=0;g.laneShotCounts=[0,0];for(let i=0;i<n;i++){g.tick(1/60,{});for(const e of g.events)if(e.type==='shot'){shots++;const team=g.units.find(u=>u.id===e.unitId)?.team;if(team===0||team===1)g.laneShotCounts[team]++;}g.events.length=0;}return shots;}
function distribution(g,team){const units=g.units.filter(u=>u.team===team&&!u.garrisonRole&&u.kind==='human');return {units,bins:[0,1,2].map(i=>units.filter(u=>u.z>=i*g.depth/3&&u.z<(i+1)*g.depth/3).length),center:units.filter(u=>Math.abs(u.z-g.depth/2)<120).length,span:Math.max(...units.map(u=>u.z))-Math.min(...units.map(u=>u.z)),advance:units.reduce((sum,u)=>sum+(team?g.width-u.x:u.x),0)/units.length};}

test('six spawn-time lanes remain stable, spread reinforcement arrivals and reset with the match',()=>{
 const g=battle(),original=g.units.map(u=>[u.id,u.laneIndex,u.laneZ]);assert.equal(LANE_RULES.COUNT,6);
 for(const team of [0,1])assert.equal(new Set(g.units.filter(u=>u.team===team).map(u=>u.laneIndex)).size,6);
 simulate(g,300);for(const [id,lane,z]of original){const u=g.units.find(u=>u.id===id);assert.equal(u.laneIndex,lane);assert.equal(u.laneZ,z);}
 g.restart({seed:1131});assert.deepEqual(g.units.map(u=>[u.id,u.laneIndex,u.laneZ]),original);
});

test('new terrain battlefields retain active flanks, forward contact and collision-safe infantry',()=>{
 // The old 1.12 empty-lane measurements are not a like-for-like baseline for
 // the larger authored 1.21 structures. Check the tactical behavior directly.
 let totalShots=0;
 for(const map of [1,4,7]){
  const current=battle(Game,map),shots=simulate(current,1500);totalShots+=shots;
  assert.ok(shots>100,`${map}: soldiers still exchange real fire (${shots})`);
  for(const team of [0,1]){
   const b=distribution(current,team);
   assert.ok(b.bins[0]>=2&&b.bins[2]>=2,`${map}/${team}: both flank thirds remain populated ${b.bins}`);
   assert.ok(b.span>current.depth*.6,`${map}/${team}: troops occupy most of the expanded depth (${b.span})`);
   assert.ok(b.center<=Math.ceil(b.units.length/2),`${map}/${team}: a majority does not stack in the center`);
   assert.ok(b.advance>current.width/3,`${map}/${team}: the assault has reached the middle third (${b.advance})`);
   assert.ok(current.laneShotCounts[team]>25,`${map}/${team}: this side actively fires (${current.laneShotCounts[team]})`);
   assert.ok(b.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.z)&&u.x>=u.radius&&u.x<=current.width-u.radius&&u.z>=u.radius&&u.z<=current.depth-u.radius));
   assert.ok(b.units.every(u=>!current.covers.some(c=>c.terrainSolid&&Math.abs(u.x-c.x)<c.w/2+u.radius-.05&&Math.abs(u.z-c.z)<c.d/2+u.radius-.05)),`${map}/${team}: no soldier rests inside a fixed structure`);
  }
 }
 assert.ok(totalShots>500,`real firing remains active across the three different layouts (${totalShots})`);
});

test('different human factions in reinforcement battle retain both flanks without changing rear gunner duties',()=>{
 for(const faction of ['Communist','Fascist','Stalker']){
  const g=battle(Game,4,faction,'Battle');simulate(g,900);
  for(const team of [0,1]){const d=distribution(g,team);assert.ok(d.bins[0]>0&&d.bins[2]>0,`${faction}/${team}: ${d.bins}`);assert.equal(g.units.filter(u=>u.team===team&&u.garrisonRole==='pk').length,3);assert.ok(d.advance>700);}
 }
});

test('the native smoke seed retains both flanks with its original mixed weapons and supplied troops',()=>{
 const g=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1132});g.state.nextVehicle=[Infinity,Infinity];
 // Keep the original random loadouts. Full supplies prevent a permanent forced
 // refill order from masking ordinary combat; supply withdrawal has separate tests.
 for(const u of g.units)Object.assign(u,{invulnerable:true,grenades:1,grenadeCooldown:Infinity,medkits:Infinity});
 assert.ok(new Set(g.units.map(u=>u.weapon)).size>5,'mixed weapon ranges remain in the scenario');
 const shots=simulate(g,1500);assert.ok(shots>100,`mixed weapon battle fires ${shots} shots`);
 for(const team of [0,1]){
  const d=distribution(g,team);assert.ok(d.bins[0]>=2&&d.bins[2]>=2,`${team}: ${d.bins}`);assert.ok(new Set(d.units.map(u=>u.laneIndex)).size>=5);assert.ok(d.advance>850);
  assert.ok(d.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.z)&&u.x>=u.radius&&u.x<=g.width-u.radius&&u.z>=u.radius&&u.z<=g.depth-u.radius));
 }
});

test('close threats override lane preference and ordinary riflemen can fire across depth lanes',()=>{
 const g=battle();g.covers=[];g.units=[];g.laneSerial=[0,0];
 const u=g.spawnUnit(0,{x:900,z:570,weapon:'AK'});u.laneZ=100;for(let i=0;i<3;i++)g.spawnUnit(0,{x:700,z:200+i*300,weapon:'AK'});
 const close=g.spawnUnit(1,{x:1000,z:570,weapon:'AK'}),sameLane=g.spawnUnit(1,{x:1400,z:100,weapon:'AK'});assert.equal(selectLaneEnemy(g,u),close);
 close.x=2000;const goal=laneAdvanceGoal(g,u,sameLane,360);assert.ok(goal&&goal.z<250);u.cooldown=0;assert.equal(g.fire(u,{x:1500,z:650}),true,'assigned lane never locks the gun to its own row');
 const lane=u.laneZ;u.order={kind:'follow',until:100};assert.equal(laneAdvanceGoal(g,u,sameLane,360),null,'explicit player orders take priority');assert.equal(u.laneZ,lane);
});
