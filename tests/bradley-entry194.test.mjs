import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BRADLEY_MISSILE_RULES,updateTacticalSupport} from '../tactical-support.js';
import {VEHICLE_MOTION} from '../vehicle-motion.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const step=(g,dt)=>{g.state.time+=dt;updateTacticalSupport(g,dt);};
const launched=(g,volley)=>g.events.filter(e=>e.type==='missileLaunch'&&e.volley===volley);
const crossingTime=(g,car)=>Math.abs((car.team?g.width:0)-car.entryX)/car.travelSpeed+VEHICLE_MOTION.ifv.accelerationSeconds/2;
function scene({mode='Battle',faction='US',team=0,terrain=false,legacyFactions=false}={}){
 const g=new Game({mode,leftFaction:faction,rightFaction:faction,playerTeam:team,map:2,seed:194},{legacyFactions});
 g.units=[];g.vehicles=[];
 if(!terrain)g.covers=[];
 g.state.support.points[team]=160;
 assert.equal(g.requestSupport(team,'armor',{x:g.width/2,z:g.depth/2}).ok,true);
 const cars=g.supports.filter(v=>v.kind==='armor');
 for(const car of cars){
  car.cannon.cooldown=Infinity;
  if(car.machineGun)car.machineGun.cooldown=Infinity;
 }
 g.events=[];
 return {g,cars,car:cars[0],team};
}
function target(g,team,x,z){
 const hostile=g.spawnUnit(1-team,{x,z});
 hostile.hp=hostile.maxHp=10000;
 return hostile;
}

test('a Bradley fires two real rounds at and after entering either edge, distinct from retreat',()=>{
 for(const terrain of [false,true])for(const team of [0,1]){
  const {g,car}=scene({team,terrain}),edge=team?g.width:0,dir=car.direction;
  const victim=target(g,team,edge+dir*1100,car.z);
  const crossing=crossingTime(g,car),spacing=BRADLEY_MISSILE_RULES.INTERVAL;
  step(g,crossing-.001);assert.equal(launched(g,'entry').length,0);
  step(g,.002);assert.equal(car.phase,'deploying');
  const [first]=launched(g,'entry');
  assert.equal(first.targetId,victim.id);
  assert.equal(first.tube,0);close(first.x,edge-dir*36);close(first.launchedAt,crossing);
  assert.equal(car.missileShots,0);assert.equal(car.entryMissileShots,1);
  step(g,spacing-.002);assert.equal(launched(g,'entry').length,1);
  step(g,.002);const second=launched(g,'entry')[1];
  assert.equal(second.tube,1);close(second.launchedAt-first.launchedAt,spacing);
  assert.equal(car.entryMissileShots,2);assert.equal(g.supportMissiles.length,2);
  assert.ok(g.supportMissiles.every(p=>p.volley==='entry'&&p.sourceId===car.id));
  step(g,3);assert.equal(victim.hp,8800);
  assert.equal(launched(g,'entry').length,2);
  assert.equal(launched(g,'retreat').length,0);
 }
});

test('entry volley waits for a live hostile, preserves both rounds, and halts when its vehicle is destroyed',()=>{
 const {g,car,team}=scene();
 const incapacitated=target(g,team,600,car.z);incapacitated.state='wounded';
 step(g,1.2);assert.equal(car.entryMissileShots,0);assert.equal(launched(g,'entry').length,0);
 const victim=target(g,team,1000,car.z);
 step(g,.01);assert.equal(launched(g,'entry')[0].targetId,victim.id);
 g.killUnit(car,{team:1-team});
 step(g,2);assert.equal(car.entryMissileShots,1);assert.equal(launched(g,'entry').length,1);
 assert.equal(victim.hp,9400);
});

test('both US support vehicles each fire an entry salvo, while CV90, BMPT and legacy cases keep their approach',()=>{
 const {g,cars,team}=scene({mode:'ArmorConflict'});
 assert.equal(cars.length,2);
 for(const car of cars)target(g,team,1400,car.z);
 step(g,crossingTime(g,cars[0])+BRADLEY_MISSILE_RULES.INTERVAL+.05);
 const events=launched(g,'entry');
 assert.equal(events.length,4);
 assert.equal(new Set(events.map(e=>e.projectileId)).size,4);
 for(const car of cars){
  const own=events.filter(e=>e.supportId===car.id);
  assert.equal(own.length,2);
  close(own[1].launchedAt-own[0].launchedAt,BRADLEY_MISSILE_RULES.INTERVAL);
  assert.equal(car.missileShots,0);
 }
 for(const config of [{faction:'Russia'},{faction:'Europe'},{faction:'Normal',legacyFactions:true}]){
  const {g,car,team}=scene(config);target(g,team,1400,car.z);
  step(g,2);assert.equal(car.entryMissileShots,0);assert.equal(launched(g,'entry').length,0);
 }
});
