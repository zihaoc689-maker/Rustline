import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {THERMOBARIC_RULES,createIncendiarySupport,updateIncendiarySupport} from '../incendiary-support.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {BRADLEY_MISSILE_RULES,updateTacticalSupport} from '../tactical-support.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';
import {slewVehicleAim} from '../vehicle-aim.js';
import {updateMonsterHorde} from '../monster-horde.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);

function field(leftFaction='US'){
 const g=new Game({mode:'Battle',playerTeam:0,leftFaction,rightFaction:'Russia',seed:171});
 g.units=[];g.vehicles=[];g.covers=[];g.supports=[];g.events=[];g.random=()=>.5;
 g.state.support.points=[1000,1000];
 return g;
}

function hitWithSu34(g,vehicle){
 const separation=THERMOBARIC_RULES.RADIUS+120;
 const areas=[0,-separation,separation].map(offset=>({x:vehicle.x+offset,z:vehicle.z}));
 assert.ok(g.requestSupport(1,'incendiary',{areas}).ok);
 const strike=g.supports.at(-1);
 const impact=strike.areas.find(area=>area.x===vehicle.x&&area.z===vehicle.z).impactAt;
 assert.equal(strike.attackPattern,'thermobaric');
 g.state.time=strike.age=impact+.01;
 updateIncendiarySupport(g,strike,strike.age);
 assert.ok(vehicle.hp>0&&vehicle.hp<vehicle.maxHp);
 near(vehicle.disabledUntil,impact+3);
 // Isolate the direct hit deadline. The subsequent wave can extend it.
 g.supports.pop();
 return impact+3;
}

for(const manual of [false,true]){
 test(`a Su-34 hit disables ${manual?'manual':'AI'} tank driving and all mounts for three seconds`,()=>{
  const g=field(),x=g.width/2,z=g.depth/2;
  const tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x+350,targetZ:z});
  const aim=g.spawnUnit(1,{x:x+650,z});
  const mainPoint=manual?aim:infantryFiringPoint(g,tank.cannon,aim)??aim;
  slewVehicleAim(tank.cannon,mainPoint,1);
  slewVehicleAim(tank.remote,infantryFiringPoint(g,tank.remote,aim)??aim,1);
  if(manual)g.control(tank);
  const deadline=hitWithSu34(g,tank),input=manual?{moveX:1,fire:true,aim}:null;
  const shots=()=>[tank.cannonShots,tank.coaxShots,tank.remoteShots];
  g.state.time=deadline-.01;
  updateTank(g,tank,.02,input);
  assert.equal(tank.x,x);assert.equal(tank.z,z);
  assert.equal(tank.trackDistance,0);assert.equal(tank.movementDirection,0);
  assert.deepEqual(shots(),[0,0,0]);
  assert.equal(g.bullets.length,0);

  g.state.time=deadline+.01;
  updateTank(g,tank,.02,input);
  near(tank.x-x,TANK_RULES.SPEED*.01**2/(2*.9));
  assert.equal(tank.z,z);
  assert.equal(tank.movementDirection,1);
  assert.deepEqual(shots(),[1,1,1]);
  assert.deepEqual(g.bullets.map(b=>b.weapon),['AbramsCannon','AbramsCoax','AbramsRemote']);
 });
}

for(const [faction,name,mainGun] of [['US','Bradley','BradleyCannon'],['Russia','BMPT','BMPTAutocannon']]){
 test(`a Su-34 hit disables ${name} propulsion, gunfire and retreat missile launches`,()=>{
  const g=field(faction),x=g.width/2,z=g.depth/2;
  assert.ok(g.requestSupport(0,'armor',{x,z}).ok);
  const vehicle=g.supports[0];
  // Retained finite sorties use a dedicated timer for their retreat launch sequence.
  Object.assign(vehicle,{persistentArmor:false,x,phase:'reversing',stopRemaining:0,movementDirection:-vehicle.direction});
  vehicle.cannon.cooldown=0;
  if(vehicle.machineGun)vehicle.machineGun.cooldown=0;
  if(vehicle.autocannons)vehicle.autocannonCooldown=0;
  g.spawnUnit(1,{x:x+700,z});
  const deadline=hitWithSu34(g,vehicle);
  const launches=()=>g.events.filter(e=>e.type==='missileLaunch'&&e.kind==='bradleyMissile');
  g.state.time=deadline-.01;
  updateTacticalSupport(g,.02);
  assert.equal(vehicle.x,x);assert.equal(vehicle.z,z);
  assert.equal(vehicle.trackDistance,0);assert.equal(vehicle.movementDirection,0);
  assert.equal(vehicle.retreatTime,0);
  assert.deepEqual([vehicle.cannonShots,vehicle.mgShots,vehicle.missileShots],[0,0,0]);
  assert.deepEqual(g.bullets,[]);assert.deepEqual(launches(),[]);

  g.state.time=deadline+.03;
  updateTacticalSupport(g,.04);
  near(x-vehicle.x,vehicle.travelSpeed*.03);
  near(vehicle.retreatTime,.03);
  assert.equal(vehicle.movementDirection,-vehicle.direction);
  assert.deepEqual([vehicle.cannonShots,vehicle.mgShots,vehicle.missileShots],[1,Number(!!vehicle.machineGun),1]);
  assert.deepEqual(g.bullets.map(b=>b.weapon),[mainGun]);
  assert.equal(launches().length,1);
  near(launches()[0].launchedAt,deadline);

  const untilSecondShot=BRADLEY_MISSILE_RULES.INTERVAL-vehicle.retreatTime;
  g.state.time+=untilSecondShot;
  updateTacticalSupport(g,untilSecondShot);
  assert.equal(launches().length,2);
  near(launches()[1].launchedAt,deadline+BRADLEY_MISSILE_RULES.INTERVAL);
 });
}

function holdOpponent(g,x,z){
 const u=g.spawnUnit(1,{x,z});
 Object.assign(u,{invulnerable:true,cooldown:Infinity,action:{type:'hold',targetId:u.id},actionTime:Infinity});
 return u;
}

const step=1/60;
function until(g,time,input={}){while(g.time+step<time-1e-8)g.step(step,input);}

test('a disabled infantry player travels through the knockback arc, then waits to move, fire or rescue',()=>{
 const g=field(),x=g.width/2,z=g.depth/2;
 g.state.nextVehicle=[Infinity,Infinity];
 const player=g.spawnUnit(0,{x,z,weapon:'AK'}),enemy=holdOpponent(g,x+380,z);
 g.control(player);
 const deadline=hitWithSu34(g,player),ammo=player.ammo;
 g.state.support.points=[0,0];
 while(player.h>0)g.step(step,{});
 const landed=player.x;
 assert.ok(landed-x>125,'the stronger launch increases travel on open ground');
 const casualty=g.spawnUnit(0,{x:landed+30,z});g.downUnit(casualty);
 const input={moveX:1,fire:true,rescue:true,aim:enemy};
 const pausedAt=g.time;
 g.state.paused=true;g.step(1,input);assert.equal(g.time,pausedAt);g.state.paused=false;
 until(g,deadline,input);
 assert.equal(player.x,landed);assert.equal(player.ammo,ammo);assert.equal(player.action,null);
 assert.equal(casualty.state,'wounded');
 g.step(step,{moveX:1,fire:true,aim:enemy});
 assert.ok(player.x>landed);assert.equal(player.ammo,ammo-1);
 g.step(step,{rescue:true,aim:enemy});
 assert.equal(player.action?.targetId,casualty.id);
});

for(const kind of ['human','monster']){
 test(`a surviving AI ${kind} resumes movement or combat once its thermobaric stun ends`,()=>{
  const g=field(),x=g.width/2,z=g.depth/2;
  g.state.nextVehicle=[Infinity,Infinity];g.spectating=true;
  const unit=g.spawnUnit(0,{x,z,kind,weapon:'AK'}),enemy=holdOpponent(g,x+620,z);
  unit.hp=unit.maxHp=5000;
  const deadline=hitWithSu34(g,unit);
  g.state.support.points=[0,0];
  while(unit.h>0)g.step(step,{});
  const before={x:unit.x,z:unit.z,ammo:unit.ammo};
  until(g,deadline);
  assert.deepEqual({x:unit.x,z:unit.z,ammo:unit.ammo},before);
  assert.equal(g.events.some(event=>['shot','melee'].includes(event.type)&&event.unitId===unit.id),false);
  until(g,deadline+.2);
  assert.ok(unit.x>before.x||unit.ammo<before.ammo);
  assert.ok(enemy.hp>0);
 });
}

test('the final boss loses a pending attack and cannot start a new one during thermobaric suppression',()=>{
 const g=new Game({mode:'Monster',playerFaction:'Russia',seed:278});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.state.nextMonster=Infinity;
 for(const faction of g.coalitionFactions)g.state.coalitionVehicleAt[faction]=Infinity;
 const tower=g.state.signalTower;
 g.state.time=tower.endsAt;
 updateMonsterHorde(g);
 const boss=g.units.find(unit=>unit.id===g.state.horde.bossId);
 Object.assign(boss,{x:tower.x+225,z:tower.z,cooldown:0,siegeAttempts:2});
 g.updateHordeAI(boss,step);
 const pending=boss.bossStrike;
 assert.ok(pending);
 const target={x:boss.x,z:boss.z,areas:[{x:boss.x,z:boss.z},{x:boss.x+1250,z:boss.z},{x:boss.x+1950,z:boss.z}]};
 const strike=createIncendiarySupport(0,target,++g.id,g,'Russia');
 const impact=strike.areas[0].impactAt;
 strike.age=impact+.01;g.state.time+=.2;
 updateIncendiarySupport(g,strike,strike.age);
 assert.equal(boss.h,0);assert.equal(boss.bossStrike,undefined);
 assert.equal(boss.bossAttackWindup,0);assert.ok(boss.disabledUntil>pending.impactAt);
 const before=tower.hp;
 until(g,boss.disabledUntil);
 assert.equal(tower.hp,before);assert.equal(boss.bossStrike,undefined);
 g.step(step,{});
 assert.ok(boss.bossStrike?.startedAt>=boss.disabledUntil-1e-8);
});
