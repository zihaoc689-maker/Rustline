import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {WEAPONS as HISTORICAL_WEAPONS} from '../catalog.js';
import {BULLET_SPEEDS} from '../ballistics.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';
import {slewVehicleAim} from '../vehicle-aim.js';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,`${x} != ${y}`);
function empty(legacyFactions=false){
 const g=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1291},{legacyFactions});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.playerId=null;g.random=()=>.5;g.state.nextVehicle=[Infinity,Infinity];g.events=[];
 return g;
}
function target(g,team,x,z){
 const u=g.spawnUnit(1-team,{x,z});
 Object.assign(u,{hp:100000,maxHp:100000,cooldown:Infinity,grenades:0,medkits:0,invulnerable:true,action:{type:'hold',targetId:u.id},actionTime:Infinity});
 return u;
}
function tankScene(team,range){
 const g=empty(),direction=team?-1:1,x=team?3500:1100,z=g.depth/2;
 const tank=g.spawnUnit(team,{kind:'tank',x,z,targetX:x,targetZ:z});tank.deploymentComplete=true;
 const enemy=target(g,team,x+direction*range,z);g.events=[];
 for(const mount of [tank.cannon,tank.remote]){
  slewVehicleAim(mount,infantryFiringPoint(g,mount,enemy)??enemy,1);
 }
 updateTank(g,tank,0);
 return {g,vehicle:tank,enemy,bullet:g.bullets.find(b=>b.weapon==='AbramsRemote')};
}
function legacyBradleyScene(team,range){
 const g=empty(true),direction=team?-1:1,x=g.width/2,z=g.depth/2;
 g.spawnUnit(team,{x:team?g.width-100:100,z:100});
 const enemy=target(g,team,x+direction*range,z);g.state.support.points[team]=160;
 assert.equal(g.requestSupport(team,'armor',{x,z}).ok,true);
 const car=g.supports.find(s=>s.kind==='armor');
 Object.assign(car,{x,z,phase:'holding',stopRemaining:6});g.events=[];
 updateTacticalSupport(g,.2);
 return {g,vehicle:car,enemy,bullet:g.bullets.find(b=>b.weapon==='BradleyHMG')};
}

test('only the two independent roof-gun ranges shrink by twenty percent; cannon and coax reach and cadence stay intact',()=>{
 assert.equal(WEAPONS.AbramsRemote.range,1400*.8);assert.equal(WEAPONS.BradleyHMG.range,1250*.8);
 assert.deepEqual([WEAPONS.AbramsRemote.rate,WEAPONS.AbramsRemote.damage,WEAPONS.AbramsRemote.spread,BULLET_SPEEDS.AbramsRemote],[12,[24,36],.03,3125]);
 assert.deepEqual([WEAPONS.BradleyHMG.rate,WEAPONS.BradleyHMG.damage,WEAPONS.BradleyHMG.spread,BULLET_SPEEDS.BradleyHMG],[15,[24,36],.04,3125]);
 assert.deepEqual([WEAPONS.AbramsCannon.range,WEAPONS.AbramsCannon.rate,WEAPONS.AbramsCannon.damage],[1800,1/3,[760,960]]);
 assert.deepEqual([WEAPONS.AbramsCoax.range,WEAPONS.AbramsCoax.rate,WEAPONS.AbramsCoax.damage],[1350,8,[30,45]]);
 assert.deepEqual([WEAPONS.BradleyCannon.range,WEAPONS.BradleyCannon.rate,WEAPONS.BradleyCannon.damage],[1500,2,[140,180]]);
 for(const [key,weapon]of Object.entries(HISTORICAL_WEAPONS))assert.equal(WEAPONS[key],weapon,`${key} remains the frozen historical object`);
});

test('both armies stop tank roof fire inside the retired range while the main and coax still fire at that enemy',()=>{
 for(const team of [0,1]){
  const {g,vehicle:tank,enemy}=tankScene(team,1250);
  assert.ok(Math.hypot(enemy.x-tank.x,enemy.z-tank.z)<1400);
  assert.equal(tank.remoteShots,0);assert.equal(g.events.some(e=>e.type==='shot'&&e.weapon==='AbramsRemote'),false);
  assert.equal(tank.cannonShots,1);assert.equal(tank.coaxShots,1);
  const aim=infantryFiringPoint(g,tank.cannon,enemy)??enemy;
  near(tank.cannon.aimX,aim.x);near(tank.cannon.aimZ,aim.z);
  assert.ok(g.bullets.some(b=>b.weapon==='AbramsCannon'));
  assert.ok(g.bullets.some(b=>b.weapon==='AbramsCoax'));
 }
});

test('both tank roof sentries retain real independent shots against enemies inside the new reach',()=>{
 for(const team of [0,1]){
  const {g,vehicle:tank,enemy,bullet}=tankScene(team,1070);
  assert.equal(tank.remoteShots,1);assert.equal(tank.cannonShots,1);assert.equal(tank.coaxShots,1);
  const aim=infantryFiringPoint(g,tank.remote,enemy)??enemy;
  near(tank.remote.aimX,aim.x);near(tank.remote.aimZ,aim.z);
  assert.ok(bullet);assert.equal(bullet.range,1120);assert.equal(bullet.speed,3125);
  assert.equal(g.events.filter(e=>e.type==='shot'&&e.weapon==='AbramsRemote').length,1);
 }
});

test('legacy Bradley rejects an old-range enemy with the roof gun while its cannon keeps firing',()=>{
 for(const team of [0,1]){
  const {g,vehicle:car,enemy}=legacyBradleyScene(team,1100),distance=Math.hypot(enemy.x-car.machineGun.x,enemy.z-car.machineGun.z);
  assert.ok(distance>1000&&distance<1250);assert.equal(car.mgShots,0);
  assert.equal(g.events.some(e=>e.type==='shot'&&e.weapon==='BradleyHMG'),false);
  assert.equal(car.cannonShots,1);assert.equal(car.cannonTargetId,enemy.id);
  assert.ok(g.bullets.some(b=>b.weapon==='BradleyCannon'));
 }
});

test('legacy Bradley roof targeting fires finite projectiles within range',()=>{
 for(const team of [0,1]){
  const {g,vehicle:car,enemy,bullet}=legacyBradleyScene(team,920);
  assert.equal(car.mgShots,1);assert.equal(car.cannonShots,1);assert.equal(car.mgTargetId,enemy.id);
  assert.ok(bullet);assert.equal(bullet.range,1000);assert.equal(bullet.speed,3125);
  assert.equal(g.events.filter(e=>e.type==='shot'&&e.weapon==='BradleyHMG').length,1);
 }
});

test('real roof projectiles expire at their reduced flight distance on both sides, without invisible overrange hits',()=>{
 for(const [make,key,range]of [[tankScene,'AbramsRemote',1120],[legacyBradleyScene,'BradleyHMG',1000]])for(const team of [0,1]){
  const {g,bullet}=make(team,900);assert.ok(bullet);g.bullets=[bullet];g.units=[];g.supports=[];g.covers=[];
  const x=bullet.originX,z=bullet.originZ;
  g.updateBullets((range-1)/bullet.speed);assert.equal(g.bullets.length,1);near(bullet.distance,range-1);
  g.updateBullets(1);assert.equal(g.bullets.length,0);near(bullet.distance,range);near(Math.hypot(bullet.x-x,bullet.z-z),range);
  assert.equal(bullet.weapon,key);assert.equal(g.events.some(e=>e.type==='bulletImpact'&&e.weapon===key),false);
  assert.equal(g.traces.length,1);assert.ok(g.traces[0].local);
 }
});
