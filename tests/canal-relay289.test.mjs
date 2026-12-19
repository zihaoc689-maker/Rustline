import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {CANAL_RELAY_RULES,canalRelayGoal,updateCanalRelay} from '../canal-relay.js';

const field=config=>new Game({mode:'ArmorConflict',map:11,playerTeam:-1,seed:289,...config});
const advanceUntil=(game,done)=>{
 for(let i=0;i<1800&&!done();i++)game.updateVehicles(.05);
 assert.ok(done(),'convoy missed the expected phase');
};

test('only the North Bridge has an infantry relay, with a neutral point after restarting',()=>{
 const game=field(),relay=game.state.canalRelay;
 assert.equal(relay.owner,null);
 assert.equal(relay.x,game.width/2);
 assert.equal(relay.z,660);
 assert.ok(relay.forwardStops[0].x<relay.x&&relay.forwardStops[1].x>relay.x);
 relay.owner=0;
 game.restart();assert.equal(game.state.canalRelay.owner,null);
 for(const [mode,map] of [['ArmorConflict',10],['ArmorConflict',12],['Battle',11],['Monster',11]]){
  game.restart({mode,map});assert.equal(game.state.canalRelay,undefined);
 }
});

test('infantry occupy, contest, neutralize and recapture the relay, preserving progress while paused',()=>{
 const game=field(),relay=game.state.canalRelay,captures=[];
 game.roundStats={recordCapture:(team,faction)=>captures.push([team,faction])};
 const soldier=game.spawnUnit(0,relay),opponent=game.spawnUnit(1,{x:relay.x+25,z:relay.z});
 const tank=game.spawnUnit(1,{kind:'tank',x:relay.x,z:relay.z});
 opponent.state='wounded';
 const duration=CANAL_RELAY_RULES.CAPTURE_SECONDS;
 updateCanalRelay(game,duration/2);assert.equal(relay.progress,-.5);
 opponent.state='idle';
 updateCanalRelay(game,duration/2);assert.equal(relay.progress,-.5);assert.equal(relay.contested,true);
 opponent.h=35;
 game.state.paused=true;updateCanalRelay(game,duration);assert.equal(relay.progress,-.5);
 game.state.paused=false;
 updateCanalRelay(game,duration/2);assert.equal(relay.owner,0);
 soldier.state='ride';opponent.h=0;
 updateCanalRelay(game,duration);assert.equal(relay.owner,null);
 updateCanalRelay(game,duration);assert.equal(relay.owner,1);
 assert.deepEqual(captures,[[0,game.faction(0)],[1,game.faction(1)]]);
 assert.equal(tank.state,'idle');
 assert.equal(game.events.filter(event=>event.type==='canalRelayNeutralized').length,1);
});

test('mobile AI infantry assigned to the north can approach the relay without ignoring orders',()=>{
 const game=field(),relay=game.state.canalRelay;
 const soldier=game.units.find(u=>u.team===0&&u.kind==='human'&&u.laneIndex===0&&!u.garrisonRole);
 assert.ok(soldier);
 const goal=canalRelayGoal(game,soldier);
 assert.ok(goal&&Math.hypot(goal.x-relay.x,goal.z-relay.z)<relay.radius);
 soldier.order={kind:'hold'};
 assert.equal(canalRelayGoal(game,soldier),null);
});

test('the next eligible wave diverts one truck to the north bank and unloads the normal passenger count',()=>{
 for(const team of [0,1]){
  const game=field(),relay=game.state.canalRelay,stop=relay.forwardStops[team];
  game.random=()=>.5;
  game.spawnUnit(team,relay);updateCanalRelay(game,CANAL_RELAY_RULES.CAPTURE_SECONDS);
  game.state.time=8;game.updateMode(0);
  const trucks=game.vehicles.filter(truck=>truck.team===team);
  assert.equal(trucks.length,2);
  const [north,rear]=trucks;
  assert.ok(north.rearStationId.endsWith('-north'));
  assert.equal(north.targetX,stop.x);
  assert.notEqual(rear.targetX,stop.x);
  assert.equal(north.cargo.length,11);
  const passengers=[...north.cargo];
  advanceUntil(game,()=>north.state==='unloading');
  assert.deepEqual([north.x,north.z],[stop.x,stop.z]);
  advanceUntil(game,()=>!game.vehicles.includes(north));
  assert.ok(passengers.every(passenger=>passenger.state==='idle'&&!passenger.invulnerable&&Math.abs(passenger.x-stop.x)<140));
 }
});

test('an enemy in the forward drop zone makes the loaded north convoy retrace the road to the rear',()=>{
 const game=field(),relay=game.state.canalRelay,stop=relay.forwardStops[0];
 game.random=()=>.5;
 game.spawnUnit(0,relay);updateCanalRelay(game,CANAL_RELAY_RULES.CAPTURE_SECONDS);
 game.state.time=8;game.updateMode(0);
 const truck=game.vehicles.find(vehicle=>vehicle.canalRearIndex!==undefined),passengers=[...truck.cargo];
 assert.ok(truck);
 advanceUntil(game,()=>truck.terrainIndex>truck.canalRearIndex&&truck.x>1600);
 game.spawnUnit(1,stop);
 advanceUntil(game,()=>truck.canalExitRoute);
 assert.ok(truck.x<stop.x-400,'the truck turns back before entering the unsafe unload area');
 assert.ok(passengers.every(unit=>unit.state==='ride'));
 advanceUntil(game,()=>truck.state==='unloading');
 assert.equal(truck.x,340);
 advanceUntil(game,()=>!game.vehicles.includes(truck));
 assert.ok(passengers.every(unit=>unit.state==='idle'&&!unit.invulnerable&&unit.x<340));
});
