import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {weaponSpread} from '../ballistics.js';
import {leopardCalibrationReady} from '../faction-support.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {updateIncendiarySupport} from '../incendiary-support.js';

const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-8,`${value} != ${expected}`);

function arena(mode='Battle'){
 const game=new Game({mode,map:1,playerTeam:0,playerFaction:'Europe',leftFaction:'Europe',rightFaction:'Russia',seed:195});
 Object.assign(game,{units:[],vehicles:[],supports:[],covers:[],supplyStations:[],events:[],bullets:[]});
 const tank=game.spawnUnit(0,{kind:'tank',faction:'Europe',x:1300,z:680,targetX:1300,targetZ:680});
 return {game,tank};
}

test('a stationary Leopard keeps its calibrated cannon through successive shots for the player and AI',()=>{
 for(const [mode,manual] of [['Battle',true],['ArmorConflict',false],['Monster',true]]){
  const {game,tank}=arena(mode),mount=tank.cannon;
  if(manual)game.control(tank);
  const step=(dt,input=manual?{}:null)=>{game.state.time+=dt;updateTank(game,tank,dt,input);};
  step(1.99);
  assert.equal(leopardCalibrationReady(tank),false);
  const uncalibrated=weaponSpread(mount,WEAPONS.AbramsCannon,game.time);
  step(.01);
  assert.equal(leopardCalibrationReady(tank),true);
  const calibrated=weaponSpread(mount,WEAPONS.AbramsCannon,game.time);
  near(calibrated,uncalibrated*.60);
  const target=game.spawnUnit(1,{x:2100,z:680});
  game.random=()=>.75;
  mount.cooldown=1;
  assert.equal(game.fire(mount,target),false);
  assert.equal(leopardCalibrationReady(tank),true);
  mount.cooldown=0;
  step(.1,manual?{fire:true,aim:target}:null);
  const shot=game.bullets.find(b=>b.weapon==='AbramsCannon');
  assert.equal(shot.leopardCriticalShot,true);
  const axis=shot.tankBore.axis;
  near(Math.atan2(shot.dz,shot.dx)-Math.atan2(axis.dz,axis.dx),calibrated*.5);
  assert.equal(shot.speed,5670);
  assert.equal(leopardCalibrationReady(tank),true);
  step(mount.cooldown+1e-6,manual?{fire:true,aim:target}:null);
  const shells=game.bullets.filter(b=>b.weapon==='AbramsCannon');
  assert.equal(shells.length,2);
  assert.equal(shells[1].leopardCriticalShot,undefined);
  assert.equal(shells[1].speed,shot.speed);
  assert.equal(leopardCalibrationReady(tank),true);
 }
});

test('moving or falling to 60 percent clears the Leopard calibration until it qualifies again',()=>{
 const {game,tank}=arena();
 game.control(tank);
 const step=(dt,input={})=>{game.state.time+=dt;updateTank(game,tank,dt,input);};
 tank.hp=.60*tank.maxHp;
 step(2.5);
 assert.equal(leopardCalibrationReady(tank),false);
 tank.hp+=1;
 step(2);
 assert.equal(leopardCalibrationReady(tank),true);
 const aim={x:tank.x+800,z:tank.z};
 game.random=()=>.99;
 assert.ok(game.fire(tank.cannon,aim));
 assert.equal(game.bullets.at(-1).leopardCriticalShot,true);
 step(.05,{moveX:1});
 assert.equal(leopardCalibrationReady(tank),false);
 step(.1);
 step(2);
 assert.equal(leopardCalibrationReady(tank),true);
 tank.cannon.cooldown=0;
 assert.ok(game.fire(tank.cannon,aim));
 assert.equal(game.bullets.at(-1).leopardCriticalShot,true,'stopping again rearms the opening round');
 tank.hp=.60*tank.maxHp;
 step(0);
 tank.hp+=1;
 step(1.99);
 assert.equal(leopardCalibrationReady(tank),false);
 step(.01);
 tank.cannon.cooldown=0;
 assert.ok(game.fire(tank.cannon,aim));
 assert.equal(game.bullets.at(-1).leopardCriticalShot,true,'qualifying again after low health rearms the opening round');
 assert.equal(leopardCalibrationReady(tank),true);
 assert.equal(game.bullets.at(-1).speed,5670);
});

test('hostile hits interrupt Leopard calibration and restart the full stationary interval on repeated hits',()=>{
 for(const [mode,kind] of [['Battle','bullet'],['ArmorConflict','blast'],['Monster','burn']]){
  const {game,tank}=arena(mode);
  const foe=game.spawnUnit(1,{x:2000,z:680});
  const ally=game.spawnUnit(0,{x:1350,z:680});
  game.control(tank);
  const step=dt=>{game.state.time+=dt;updateTank(game,tank,dt,{});};
  step(2);
  assert.equal(leopardCalibrationReady(tank),true);
  assert.equal(game.hit(tank,0,{attacker:foe,kind}),0);
  game.hit(tank,100,{attacker:ally,kind:'bullet'});
  game.hit(tank,10,{attacker:foe,kind:'melee'});
  assert.equal(leopardCalibrationReady(tank),true,'ignored hits leave calibration active');
  assert.ok(game.hit(tank,100,{attacker:foe,kind})>0);
  assert.equal(leopardCalibrationReady(tank),false);
  updateTank(game,tank,1/60,{});
  assert.equal(tank.leopardCalibrationTime,0,'time before the impact in the current tick does not count');
  step(1.5);
  assert.equal(leopardCalibrationReady(tank),false);
  assert.ok(game.hit(tank,100,{attacker:foe,kind})>0);
  step(1.99);
  assert.equal(leopardCalibrationReady(tank),false);
  step(.01);
  assert.equal(leopardCalibrationReady(tank),true);
 }
});

test('a fully shielded hit and an armor ricochet each interrupt Leopard calibration',()=>{
 const {game,tank}=arena(),shooter=game.spawnUnit(1,{kind:'tank',x:1950,z:680});
 game.control(tank);
 const step=dt=>{game.state.time+=dt;updateTank(game,tank,dt,{});};
 step(2);
 tank.forcefield={hp:500,maxHp:500};
 assert.equal(game.hit(tank,100,{attacker:shooter,kind:'blast'}),0);
 assert.equal(tank.hp,tank.maxHp);
 assert.ok(tank.forcefield.hp<500);
 assert.equal(leopardCalibrationReady(tank),false);
 step(2);
 assert.equal(leopardCalibrationReady(tank),true);
 shooter.coax.cooldown=shooter.remote.cooldown=Infinity;
 game.random=()=>.5;
 updateTank(game,shooter,0,{fire:true,aim:tank});
 game.random=()=>0;
 game.updateBullets(1);
 assert.ok(game.events.some(event=>event.type==='armorRicochet'&&event.targetId===tank.id));
 assert.equal(tank.hp,tank.maxHp);
 assert.equal(leopardCalibrationReady(tank),false);
 step(2);
 assert.equal(leopardCalibrationReady(tank),true);
});

function applyTractionHit(game,leopard,time){
 const shooter=game.units.find(u=>u.team===1&&u.kind==='tank')??
  game.spawnUnit(1,{x:leopard.x+650,z:leopard.z,kind:'tank'});
 game.state.time=time;
 game.random=()=>.5;
 shooter.cannon.cooldown=0;
 shooter.coax.cooldown=shooter.remote.cooldown=Infinity;
 updateTank(game,shooter,0,{fire:true,aim:leopard});
 assert.ok(game.bullets.some(b=>b.armorTractionDebuff));
 game.updateBullets(1);
}

test('low-health Leopard reduces new traction slow, while a longer ongoing slow is preserved',()=>{
 const {game,tank}=arena();
 tank.hp=1500;
 tank.forcefield={hp:1,maxHp:1};
 applyTractionHit(game,tank,5);
 assert.equal(tank.hp,1500);
 near(tank.tractionSlowUntil,8);
 tank.hp=1499;
 applyTractionHit(game,tank,5.5);
 near(tank.tractionSlowUntil,8);
 applyTractionHit(game,tank,8.5);
 near(tank.tractionSlowUntil,10.3);
 tank.hp=3300;
 near(tank.tractionSlowUntil,10.3);
});

test('Leopard chassis attenuates each active movement slow below 30 percent health',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const {game,tank}=arena(mode);
  game.state.time=10;
  const threshold=tank.maxHp*.30;
  for(const [hp,multiplier] of [[threshold,.75],[threshold-1,.85],[threshold,.75]]){
   tank.hp=hp;
   for(const [burning,traction] of [[true,false],[false,true],[true,true],[false,false]]){
    tank.burning=burning?{remaining:1}:null;
    tank.tractionSlowUntil=traction?11:10;
    const expected=TANK_RULES.SPEED*multiplier**(Number(burning)+Number(traction));
    near(game.moveSpeed(tank),expected);
    const previous=tank.x;
    game.move(tank,1,0,.1);
    near(tank.x-previous,expected*.1);
   }
  }
 }
});

test('a new thermobaric disable lasts 1.8 seconds on a low-health Leopard',()=>{
 for(const [hp,duration] of [[1499,1.8],[1500,3]]){
  const {game,tank}=arena();
  tank.hp=hp;
  tank.forcefield={hp:1,maxHp:1};
  game.state.support.points[1]=1000;
  assert.ok(game.requestSupport(1,'incendiary',{areas:[tank,{x:2200,z:680},{x:3100,z:680}]}).ok);
  const strike=game.supports.at(-1),impact=strike.areas.find(a=>a.x===tank.x&&a.z===tank.z).impactAt;
  game.state.time=strike.age=impact+.01;
  updateIncendiarySupport(game,strike,strike.age);
  assert.equal(tank.hp,hp);
  near(tank.disabledUntil,impact+duration);
 }
});
