import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';

function scene(mode='Battle',legacyFactions=false){
 const game=new Game({mode,map:1,playerTeam:0,playerFaction:'Europe',leftFaction:'Europe',rightFaction:'Russia',seed:192},{legacyFactions});
 Object.assign(game,{units:[],covers:[],supports:[],supplyStations:[],vehicles:[],events:[]});
 const tank=game.spawnUnit(0,{kind:'tank',faction:'Europe',supportFaction:'eu',x:900,z:680,targetX:900,targetZ:680});
 const enemy=game.spawnUnit(1,{x:2000,z:680,...(mode==='Monster'?{kind:'monster'}:{})});
 return {game,tank,enemy};
}

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
function updateAt(game,tank,time){
 game.state.time=time;
 updateTank(game,tank,0,{});
}

test('a survivable hit queues an 0.8-second recovery after the strictly below 10 percent threshold',()=>{
 for(const mode of ['Battle','Monster','ArmorConflict']){
  const {game,tank,enemy}=scene(mode);
  tank.hp=534;game.state.time=6;
  assert.equal(game.hit(tank,80,{attacker:enemy,kind:'blast'}),34,mode);
  assert.equal(tank.hp,500,mode);
  assert.equal(tank.leopardEmergencyRepairAt,undefined,mode);
  near(game.hit(tank,8,{attacker:enemy,kind:'blast'}),3.4);
  near(tank.hp,496.6);
  assert.equal(tank.leopardEmergencyRepairAt,6,mode);
  assert.equal(tank.leopardEmergencyRepairReadyAt,81,mode);
  assert.ok(tank.leopardEmergencyRepair);
  updateAt(game,tank,6.4);
  near(tank.hp,996.6);
  assert.ok(tank.leopardEmergencyRepair);
  assert.ok(!game.events.some(e=>e.type==='emergencyRepair'));
  updateAt(game,tank,6.8);
  near(tank.hp,1496.6);
  assert.equal(tank.leopardEmergencyRepair,undefined,mode);
  const repairs=game.events.filter(e=>e.type==='emergencyRepair');
  assert.equal(repairs.length,1,mode);
  near(repairs[0].restored,1000);
 }
});

test('ongoing repair preserves damage and a defeated tank cannot complete the recovery',()=>{
 const {game,tank,enemy}=scene();
 tank.hp=490;game.state.time=6;
 near(game.hit(tank,8,{attacker:enemy,kind:'blast'}),3.4);
 updateAt(game,tank,6.4);
 near(tank.hp,986.6);
 near(game.hit(tank,80,{attacker:enemy,kind:'blast'}),34);
 updateAt(game,tank,6.8);
 near(tank.hp,1452.6);

 const fatal=scene();
 fatal.tank.hp=490;fatal.game.state.time=6;
 near(fatal.game.hit(fatal.tank,8,{attacker:fatal.enemy,kind:'blast'}),3.4);
 updateAt(fatal.game,fatal.tank,6.1);
 assert.ok(fatal.tank.leopardEmergencyRepair);
 fatal.game.hit(fatal.tank,2000,{attacker:fatal.enemy,kind:'blast'});
 updateAt(fatal.game,fatal.tank,6.8);
 assert.equal(fatal.tank.hp,0);
 assert.ok(!fatal.game.events.some(e=>e.type==='emergencyRepair'));
});

test('the independent cooldown starts at trigger and waits to schedule another recovery',()=>{
 const {game,tank,enemy}=scene('ArmorConflict');
 const reserve=game.spawnUnit(0,{kind:'tank',x:1000,z:935,targetX:1000,targetZ:935});
 game.state.time=4;tank.hp=530;
 assert.equal(game.hit(tank,100,{attacker:enemy,kind:'blast'}),42.5);
 near(tank.hp,487.5);
 updateAt(game,tank,4.8);
 near(tank.hp,1487.5);
 tank.hp=420;reserve.hp=400;
 updateAt(game,tank,11);updateAt(game,reserve,11);
 assert.equal(tank.hp,420);
 assert.equal(reserve.hp,400);
 assert.equal(reserve.leopardEmergencyRepairReadyAt,86);
 updateAt(game,reserve,11.8);
 near(reserve.hp,1400);
 updateAt(game,tank,78.99);
 assert.equal(tank.hp,420);
 game.state.paused=true;
 updateAt(game,tank,79);
 assert.equal(tank.leopardEmergencyRepair,undefined);
 game.state.paused=false;
 updateAt(game,tank,79);
 assert.equal(tank.hp,420);
 assert.ok(tank.leopardEmergencyRepair);
 assert.equal(tank.leopardEmergencyRepairReadyAt,154);
 updateAt(game,tank,79.8);
 near(tank.hp,1420);
});

test('a forcefield breaking hit cannot trigger emergency repair and a lethal hit cannot revive the tank',()=>{
 const {game,tank,enemy}=scene();
 tank.hp=530;tank.forcefield={hp:10,maxHp:500};
 assert.equal(game.hit(tank,160,{attacker:enemy,kind:'blast'}),0);
 assert.equal(tank.hp,530);
 assert.equal(game.hit(tank,2000,{attacker:enemy,kind:'blast'}),530);
 assert.equal(tank.hp,0);
 updateTank(game,tank,0,{});
 assert.equal(tank.state,'death');
 assert.ok(!game.events.some(e=>e.type==='emergencyRepair'));

 const legacy=scene('Battle',true);
 legacy.tank.hp=490;
 updateTank(legacy.game,legacy.tank,0,{});
 assert.equal(legacy.tank.hp,490);
});
