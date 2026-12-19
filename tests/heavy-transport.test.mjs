import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {HEAVY_WEAPONS,WEAPONS} from '../arsenal.js';
import {BATTLE_RULES} from '../battle-rules.js';
import {heavySupportLimit} from '../tactical-support.js';

const make=(config={},legacyFactions=false)=>new Game({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1130,...config},{legacyFactions});
const heavies=(g,team)=>g.units.filter(u=>u.team===team&&u.supportRole==='heavy'&&u.hp>0&&u.state!=='death');
function unload(g,car){car.x=car.targetX;car.state='unloading';for(let i=0;i<18;i++)g.updateVehicles(.6);}

test('one convoy gets one twenty-percent chance and replaces a passenger rather than adding one',()=>{
 assert.equal(BATTLE_RULES.HEAVY_VEHICLE_CHANCE,.2);
 for(const roll of [0,.1,.199999,.2,.999999])for(const count of [6,7,8]){
  const g=make();g.random=()=>roll;const before=g.units.length,car=g.dispatchVehicle(0,count),expected=roll<.2?1:0;
  assert.equal(car.cargo.length,count);assert.equal(g.units.length,before+count);assert.equal(car.cargo.filter(u=>u.supportRole==='heavy').length,expected);
  assert.ok(car.cargo.every(u=>u.state==='ride'&&u.invulnerable));assert.equal(g.state.support.spent[0],0);assert.equal(g.state.support.points[0],0);
  if(expected){const h=car.cargo[0];assert.equal(h.maxHp,1200);assert.ok(HEAVY_WEAPONS.includes(h.weapon));assert.equal(h.faction,g.faction(0));}
 }
 const g=make();let draw=0;g.random=()=>draw++===0?.9:0;assert.equal(g.dispatchVehicle(0,8).cargo.filter(u=>u.supportRole==='heavy').length,0,'later passenger RNG cannot turn the same car into another heavy lottery');
});

test('ten percent rounded up reserves four Battle slots and seven Armor Conflict slots, including riders and wounded',()=>{
 for(const [mode,limit] of [['Battle',4],['ArmorConflict',7]]){
  const g=make({mode});assert.equal(heavySupportLimit(g),limit);
  for(let i=1;i<limit;i++)g.spawnUnit(0,{supportRole:'heavy'});
  g.downUnit(heavies(g,0)[0],{team:1});g.random=()=>0;
  const car=g.dispatchVehicle(0,8);assert.equal(heavies(g,0).length,limit);assert.equal(car.cargo.filter(u=>u.supportRole==='heavy').length,1);
  g.vehicles=[];const second=g.dispatchVehicle(0,8);assert.equal(second.cargo.filter(u=>u.supportRole==='heavy').length,0,'a rider reserves its place');assert.equal(heavies(g,0).length,limit);
  g.killUnit(heavies(g,0)[0],{team:1});g.vehicles=[];assert.equal(g.dispatchVehicle(0,6).cargo.filter(u=>u.supportRole==='heavy').length,1);assert.equal(heavies(g,0).length,limit);
 }
});

test('team heavy limits are independent and only human transports receive the lottery',()=>{
 for(const mode of ['Battle','Monster']){
  const g=make({mode},mode==='Monster');g.random=()=>0;assert.equal(heavySupportLimit(g),mode==='Monster'?5:4);
  for(let i=0;i<heavySupportLimit(g);i++)g.spawnUnit(0,{supportRole:'heavy'});
  const left=g.dispatchVehicle(0,6);assert.equal(left.cargo.filter(u=>u.supportRole==='heavy').length,0);
  const right=g.dispatchVehicle(1,6);assert.equal(right.cargo.filter(u=>u.supportRole==='heavy').length,mode==='Monster'?0:1);
 }
 for(const playerTeam of [0,1]){
  const g=make({mode:'Monster',playerTeam},true);g.random=()=>0;const car=g.dispatchVehicle(g.state.humanTeam,6);assert.equal(car.cargo.filter(u=>u.supportRole==='heavy').length,1);
 }
 assert.equal(make().units.filter(u=>u.supportRole==='heavy').length,0,'normal opening deployment is not a convoy');
});

test('coalition heavy limits apply to each ally faction rather than the common human team',()=>{
 const g=make({mode:'Monster'});
 assert.equal(heavySupportLimit(g),3);
 for(const faction of ['US','Russia']){
  for(const unit of g.units.filter(u=>u.ownerFaction===faction&&u!==g.player).slice(0,6))g.killUnit(unit);
 }
 for(let i=0;i<3;i++)g.spawnUnit(0,{ownerFaction:'US',supportRole:'heavy'});
 g.random=()=>0;
 const us=g.dispatchVehicle(0,6,'US'),russia=g.dispatchVehicle(0,6,'Russia');
 assert.equal(us.cargo.filter(u=>u.supportRole==='heavy').length,0);
 assert.equal(russia.cargo.filter(u=>u.supportRole==='heavy'&&u.ownerFaction==='Russia').length,1);
 assert.equal(g.dispatchVehicle(1,6),null);
});

test('the three weapons can arrive in normal convoys and only a heavy can equip the new variants',()=>{
 for(const [roll,weapon] of [[.03,'Gatling'],[.1,'HeavyFlamethrower'],[.17,'HeavyRPG']]){
  const g=make();g.random=()=>roll;
  const heavy=g.dispatchVehicle(0,6).cargo[0];
  assert.equal(heavy.weapon,weapon);
  assert.equal(heavy.magSize,WEAPONS[weapon].mag*(weapon==='Gatling'?2:1));
  const infantry=g.spawnUnit(0,{weapon});
  assert.ok(!HEAVY_WEAPONS.includes(infantry.weapon));
  if(WEAPONS[weapon].heavyOnly){g.equip(infantry,weapon);assert.equal(infantry.weapon,'AK');}
 }
});

test('a transported heavy unloads as a real controllable soldier and the cargo fans into different exits',()=>{
 for(const team of [0,1]){
  const g=make();g.random=()=>0;const car=g.dispatchVehicle(team,8),passengers=[...car.cargo],heavy=passengers[0];assert.equal(g.dispatchVehicle(team,8),null,'an arriving transport still owns its team slot');unload(g,car);
  assert.ok(passengers.every(u=>u.state!=='ride'&&!u.invulnerable&&u.hp>0));assert.equal(heavy.weapon,'Gatling');assert.equal(heavy.maxHp,1200);assert.ok(new Set(passengers.map(u=>u.z)).size>=6);
  assert.ok(passengers.every(u=>u.x>=u.radius&&u.x<=g.width-u.radius&&u.z>=u.radius&&u.z<=g.depth-u.radius));
  g.config.playerTeam=team;assert.equal(g.takeControl(heavy.id),true);assert.equal(heavy.maxHp,1200);assert.equal(g.player,heavy);
 }
});

test('the seeded convoy sample stays close to twenty percent without ever carrying two heavies',()=>{
 const g=make(),base=[...g.units];let positive=0;
 for(let i=0;i<1000;i++){g.units=[...base];g.vehicles=[];const cargo=g.dispatchVehicle(0,8).cargo,n=cargo.filter(u=>u.supportRole==='heavy').length;assert.ok(n<=1);positive+=n;}
 assert.ok(positive>=165&&positive<=235,`${positive} of 1000 convoys carried a heavy`);
});
