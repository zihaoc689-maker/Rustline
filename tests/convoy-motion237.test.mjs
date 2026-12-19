import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';

const frame=1/60;
const advanceUntil=(game,done)=>{
 for(let i=0;i<1800&&!done();i++)game.updateVehicles(frame);
 assert.ok(done(),'transport did not reach the requested phase');
};

test('reinforcement convoys build speed, brake at the unloading point, and reverse from rest',()=>{
 for(const team of [0,1]){
  const game=new Game({mode:'Battle',playerTeam:-1,seed:237});
  const truck=game.dispatchVehicle(team,1),passenger=truck.cargo[0];
  const start=truck.x;
  game.updateVehicles(frame);
  assert.ok(Math.abs(truck.x-start)>0&&Math.abs(truck.x-start)<220*frame);
  assert.ok(truck.routeSpeed<220);
  advanceUntil(game,()=>truck.routeSpeed>=219.9);
  advanceUntil(game,()=>truck.routeSpeed<100);
  assert.equal(truck.state,'arriving');
  advanceUntil(game,()=>truck.state==='unloading');
  assert.equal(truck.x,truck.targetX);
  assert.equal(truck.routeSpeed,0);
  advanceUntil(game,()=>truck.state==='leaving');
  const departure=truck.x;
  game.updateVehicles(frame);
  assert.ok(Math.abs(truck.x-departure)>0&&Math.abs(truck.x-departure)<250*frame);
  assert.notEqual(passenger.state,'ride');
  advanceUntil(game,()=>!game.vehicles.includes(truck));
 }
});

test('a Pacific transport brakes at a turn, stays on the route and unloads only once it stops',()=>{
 const game=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Pacific',seed:237});
 const entry={x:-220,z:400},corner={x:600,z:400},stop={x:600,z:800};
 const truck=game.dispatchVehicle(0,2,'Pacific',{flank:{...stop,entry,route:[corner,stop]}});
 const passengers=[...truck.cargo];
 advanceUntil(game,()=>truck.routeSpeed>410);
 advanceUntil(game,()=>truck.routeSpeed<65);
 assert.equal(truck.z,corner.z);
 assert.ok(truck.x<corner.x);
 advanceUntil(game,()=>truck.flankIndex===2);
 assert.equal(truck.x,corner.x);
 assert.ok(truck.routeSpeed<40);
 assert.equal(truck.cargo.length,2);
 advanceUntil(game,()=>truck.state==='unloading');
 assert.deepEqual([truck.x,truck.z,truck.routeSpeed],[stop.x,stop.z,0]);
 advanceUntil(game,()=>!game.vehicles.includes(truck));
 assert.ok(passengers.every(unit=>unit.state==='idle'&&!unit.invulnerable));
 assert.ok(Math.abs(truck.trackDistance)<1e-7);
});
