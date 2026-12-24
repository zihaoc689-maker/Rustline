import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {armoredFiringPoint} from '../ballistics.js';
import {createMissileSupport,updateMissileSupport} from '../missile-support.js';
import {bradleyMissilePose,updateBradleyMissiles} from '../bradley-missiles.js';
import {createWz10Support,updateWz10Support,WZ10_RULES} from '../wz10-support.js';
import {createRafaleSupport,updateIncendiarySupport} from '../incendiary-support.js';
import {createAirstrike,updateAirstrike,A10_RULES} from '../air-support.js';
import {sweepZtz100Missile,ZTZ100_PASSIVES} from '../ztz100-passives.js';
import {groundVehicleHull} from '../ground-vehicle-collision.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);

function scenario(mode='Battle',rightFaction='US'){
 const game=new Game({mode,leftFaction:'Pacific',rightFaction,playerFaction:'Pacific',playerTeam:0,seed:223});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[],effects:[],bullets:[]});
 game.random=()=>.5;
 const tank=game.spawnUnit(0,{kind:'tank',x:2000,z:900});
 game.control(tank);
 tank.deploymentComplete=true;
 const step=(dt,input={})=>{
  game.state.time+=dt;
  updateTank(game,tank,dt,input);
 };
 return {game,tank,step};
}

function shell(game,tank,{dx=1,dz=0,weapon='AbramsCannon',team=1,spacing=400,offsetZ=0,range=1200,dt=.25}={}){
 const x=tank.x-dx*spacing,z=tank.z-dz*spacing+offsetZ,h=60;
 const round={id:++game.id,shotId:game.id,unitId:'enemy:cannon',team,weapon,dx,dz,x,z,h,
  prevX:x,prevZ:z,prevH:h,originX:x,originZ:z,startH:h,targetH:h,aimDistance:spacing,
  blastRadius:150,speed:2600,distance:0,range,age:0,damage:400,knockback:0,
  ignoreCoverIds:[],passedCoverIds:[],trail:[{x,z,h}]};
 game.bullets.push(round);
 game.updateBullets(dt);
 return round;
}

test('four charges stop hostile tank main shells in all directions, and the fifth can damage the tank',()=>{
 const {game,tank,step}=scenario();
 assert.equal(tank.ztz100Defense.charges,2);
 step(20);
 assert.equal(tank.ztz100Defense.charges,4);
 for(const [i,[dx,dz]] of [[1,0],[-1,0],[0,1],[0,-1]].entries()){
  shell(game,tank,{dx,dz});
  assert.equal(tank.ztz100Defense.charges,3-i);
  assert.equal(tank.hp,tank.maxHp);
 }
 assert.equal(game.events.filter(e=>e.type==='ztz100Intercept').length,4);
 assert.equal(game.effects.some(e=>e.type==='cannonExplosion'),false);
 shell(game,tank);
 near(tank.hp,tank.maxHp-300);
});

test('front, rear and lower-side shells intercept at 335 units while upper-side shells retain 268',()=>{
 for(const [dx,dz,radius] of [[1,0,335],[-1,0,335],[0,-1,335],[0,1,268]]){
  const {game,tank}=scenario();
  const round=shell(game,tank,{dx,dz,dt:100/2600});
  if(radius===268){
   assert.ok(game.bullets.includes(round));
   assert.equal(tank.ztz100Defense.charges,2);
   game.updateBullets(50/2600);
  }
  assert.ok(!game.bullets.includes(round));
  const hit=game.events.find(event=>event.type==='ztz100Intercept');
  assert.ok(hit);
  near(Math.hypot(hit.x-tank.x,hit.z-tank.z,hit.h-72),radius);
  assert.equal(tank.ztz100Defense.charges,1);
  assert.equal(tank.hp,tank.maxHp);
 }
});

test('front, rear and lower-side missiles intercept at 400 units while upper and overhead attacks retain 320',()=>{
 for(const [x,z,h,radius] of [[1,0,0,400],[-1,0,0,400],[0,1,0,400],[0,-1,0,320],[0,0,1,320]]){
  const {game,tank}=scenario();
  const point=distance=>({x:tank.x+x*distance,z:tank.z+z*distance,h:72+h*distance});
  const round={team:1,id:++game.id,kind:'missile'},impactPoint={x:tank.x,z:tank.z};
  let hit=sweepZtz100Missile(game,round,point(450),point(365),impactPoint,150);
  if(radius===320){
   assert.equal(hit,null);
   assert.equal(tank.ztz100Defense.charges,2);
   hit=sweepZtz100Missile(game,round,point(365),point(295),impactPoint,150);
  }
  assert.ok(hit);
  near(Math.hypot(hit.x-tank.x,hit.z-tank.z,hit.h-72),radius);
  assert.equal(tank.ztz100Defense.charges,1);
 }
});

test('an incoming shell is stopped outside the hull and a blocked line preserves the charge',()=>{
 const {game,tank}=scenario();
 const left=shell(game,tank,{dt:.06});
 assert.ok(!game.bullets.includes(left));
 const hit=game.events.find(e=>e.type==='ztz100Intercept');
 assert.ok(hit.x<tank.x-250&&hit.launcher==='rear');
 assert.ok(hit.emitter.x<tank.x&&tank.ztz100Defense.charges===1);
 game.covers.push({id:'test:wall',x:groundVehicleHull(tank).maxX+166,z:tank.z,w:24,d:220,h:200,terrainSolid:true,blocksProjectiles:true});
 shell(game,tank,{dx:-1,spacing:520});
 assert.equal(tank.ztz100Defense.charges,1);
 assert.equal(tank.hp,tank.maxHp);
});

test('ordinary shells must fly at least 120 game units from launch to the hit contour to trigger defense',()=>{
 const minimum=ZTZ100_PASSIVES.SHELL_MIN_LAUNCH_DISTANCE;
 assert.equal(minimum,120);
 for(const [dx,dz,weapon] of [[1,0,'AbramsCannon'],[-1,0,'AbramsCannon'],[0,1,'BradleyCannon'],[0,-1,'BradleyCannon']]){
  const probe=scenario();
  probe.tank.ztz100Defense.charges=0;
  const reach=400-shell(probe.game,probe.tank,{dx,dz,weapon}).distance;
  for(const [distance,intercepted] of [[minimum-.5,false],[minimum,true],[minimum+.5,true]]){
   const {game,tank}=scenario();
   const round=shell(game,tank,{dx,dz,weapon,spacing:reach+distance,dt:.01});
   game.updateBullets(.25);
   assert.ok(!game.bullets.includes(round));
   assert.equal(game.events.some(e=>e.type==='ztz100Intercept'),intercepted);
   assert.equal(tank.ztz100Defense.charges,intercepted?1:2);
   if(intercepted)assert.equal(tank.hp,tank.maxHp);
   else{
    near(round.distance,distance);
    near(tank.hp,tank.maxHp-(weapon==='AbramsCannon'?300:200));
   }
  }
 }
});

test('a main gun fired by a touching hostile vehicle reaches ZTZ100 without spending a charge',()=>{
 const {game,tank}=scenario();
 const shooter=game.spawnUnit(1,{kind:'tank',supportFaction:'us',x:tank.x+450,z:tank.z});
 const hullGap=groundVehicleHull(shooter).minX-groundVehicleHull(tank).maxX;
 assert.ok(hullGap>0&&hullGap<2);
 const aim={...armoredFiringPoint(tank),heading:Math.PI,facing:-1,dx:-1,dz:0};
 shooter.cannon.cooldown=0;
 assert.ok(game.fire(shooter.cannon,aim));
 const [round]=game.bullets;
 assert.equal(round.weapon,'AbramsCannon');
 assert.ok(!round.muzzleClipped);
 shooter.x+=800;
 game.updateBullets(.025);
 assert.equal(tank.hp,tank.maxHp);
 game.updateBullets(.25);
 assert.ok(round.distance>0&&round.distance<ZTZ100_PASSIVES.SHELL_MIN_LAUNCH_DISTANCE);
 assert.ok(tank.hp<tank.maxHp);
 assert.equal(tank.ztz100Defense.charges,2);
 assert.ok(!game.events.some(e=>e.type==='ztz100Intercept'));
});

test('the defense ignores friendly and peripheral fire and does not engage BMPT autocannon rounds',()=>{
 const {game,tank}=scenario();
 shell(game,tank,{team:0});
 shell(game,tank,{offsetZ:400});
 assert.equal(tank.ztz100Defense.charges,2);
 shell(game,tank,{weapon:'BMPTAutocannon'});
 assert.equal(tank.ztz100Defense.charges,2);
 near(tank.hp,tank.maxHp-200);
});

test('ZTZ100 intercepts the primary shells fired by both Bradley and CV90 outside its hull',()=>{
 for(const [faction,tracerStyle] of [['US',undefined],['Europe','cv90Cannon']]){
  const {game,tank}=scenario('Battle',faction);
  const target={x:tank.x+600,z:tank.z};
  game.state.support.points[1]=1000;
  const call=game.requestSupport(1,'armor',target);
  assert.equal(call.ok,true);
  const car=game.supports.find(unit=>unit.id===call.supportId);
  Object.assign(car,{...target,deploymentComplete:true,phase:'roaming',entryVolleyRemaining:0});
  const shoot=()=>{
   car.cannon.cooldown=0;
   game.state.time+=1/60;
   updateTacticalSupport(game,1/60);
   const round=game.bullets.find(bullet=>bullet.unitId===car.cannon.id);
   assert.ok(round);
   assert.equal(round.weapon,'BradleyCannon');
   assert.equal(round.tracerStyle,tracerStyle);
   game.updateBullets(.5);
   assert.ok(!game.bullets.includes(round));
   return round;
  };
  for(const charges of [1,0]){
   const round=shoot();
   const hit=game.events.find(event=>event.type==='ztz100Intercept'&&event.projectileId===round.id);
   assert.ok(hit);
   assert.equal(hit.threat,'shell');
   assert.ok(hit.x>groundVehicleHull(tank).maxX);
   assert.equal(tank.ztz100Defense.charges,charges);
   assert.equal(tank.hp,tank.maxHp);
  }
  assert.equal(game.effects.some(effect=>effect.type==='cannonExplosion'),false);
  shoot();
  assert.ok(tank.hp<tank.maxHp);
  assert.equal(game.events.filter(event=>event.type==='ztz100Intercept').length,2);
 }
});

test('Leopard 2 critical shells and Abrams penetrators bypass active defense while ordinary shells consume a charge',()=>{
 for(const [faction,special,feedback] of [['eu','leopardCriticalShot','leopardCriticalImpact'],['us','penetrating','penetratorImpact']]){
  const {game,tank}=scenario();
  const shooter=game.spawnUnit(1,{kind:'tank',supportFaction:faction,x:tank.x+660,z:tank.z});
  const aim={...armoredFiringPoint(tank),heading:Math.PI,facing:-1,dx:-1,dz:0};
  shooter.cannon.cooldown=0;
  if(faction==='eu'){
   shooter.leopardCalibrationTime=2;
   shooter.leopardOpeningCriticalPending=true;
  }else shooter.cannon.shotSequence=3;
  assert.ok(game.fire(shooter.cannon,aim));
  const [round]=game.bullets;
  assert.equal(round[special],true);
  game.updateBullets(.5);
  assert.equal(tank.ztz100Defense.charges,2);
  assert.ok(tank.hp<tank.maxHp);
  assert.ok(game.events.some(e=>e.type===feedback));
  assert.ok(!game.events.some(e=>e.type==='ztz100Intercept'));

  game.bullets=[];
  const hp=tank.hp;
  shooter.cannon.cooldown=0;
  shooter.leopardCalibrationTime=0;
  assert.ok(game.fire(shooter.cannon,aim));
  assert.ok(!game.bullets[0][special]);
  game.updateBullets(.5);
  assert.equal(tank.ztz100Defense.charges,1);
  assert.equal(tank.hp,hp);
  assert.ok(game.events.some(e=>e.type==='ztz100Intercept'));
 }
});

test('the defense only consumes a charge for hostile missiles with a damaging footprint',()=>{
 const {game,tank,step}=scenario();
 step(20);
 const away=createMissileSupport(game,1,{x:700,z:600},++game.id);
 away.age=2.7;updateMissileSupport(game,away,2.7);
 assert.equal(away.impacts,1);
 assert.equal(tank.ztz100Defense.charges,4);
 const friendly=createMissileSupport(game,0,tank,++game.id);
 friendly.age=2.7;updateMissileSupport(game,friendly,2.7);
 assert.equal(friendly.impacts,1);
 assert.equal(tank.ztz100Defense.charges,4);
 const incoming=createMissileSupport(game,1,tank,++game.id);
 incoming.age=2.6;updateMissileSupport(game,incoming,2.6);
 assert.equal(incoming.intercepted,true);
 assert.equal(incoming.impacts,0);
 assert.equal(tank.ztz100Defense.charges,3);
 assert.ok(incoming.pose.h>150);
 const bradley={team:1,id:++game.id,kind:'bradleyMissile',targetX:tank.x,targetZ:tank.z,
  originX:tank.x-670,originZ:tank.z,originH:100,flightSeconds:1,age:0,damage:600,radius:150};
 Object.assign(bradley,bradleyMissilePose(bradley));
 game.supportMissiles.push(bradley);
 updateBradleyMissiles(game,.8);
 assert.ok(bradley.intercepted&&!game.supportMissiles.includes(bradley));
 assert.equal(tank.ztz100Defense.charges,2);
 const wz10=createWz10Support(game,1,{x:tank.x,z:tank.z,width:1000,depth:430},++game.id);
 wz10.age=wz10.fireStart+2;
 for(const plane of wz10.planes)Object.assign(plane,{cannonSlot:WZ10_RULES.CANNON_ROUNDS,rocketSlot:WZ10_RULES.ROCKETS});
 wz10.projectiles.push({id:++game.id,team:1,kind:'rocket',weapon:'WZ10_Rocket',bornAt:wz10.fireStart,
  flightSeconds:1,origin:{x:tank.x-600,z:tank.z,h:250},x:tank.x-600,z:tank.z,h:250,targetX:tank.x,targetZ:tank.z,trail:[]});
 updateWz10Support(game,wz10,2);
 assert.equal(wz10.impacts,0);
 assert.equal(tank.ztz100Defense.charges,1);
 const rafale=createRafaleSupport(1,tank,++game.id,game),dt=1/60;
 for(let i=0;i<400&&tank.ztz100Defense.charges;i++){
  game.state.time+=dt;rafale.age+=dt;
  updateIncendiarySupport(game,rafale,dt);
 }
 assert.equal(rafale.impacts,0);
 assert.equal(tank.ztz100Defense.charges,0);
 assert.ok(game.events.some(e=>e.type==='ztz100Intercept'&&e.weapon==='rafaleMissile'));
 assert.equal(tank.hp,tank.maxHp);
});

test('defense reload retains partial progress, speeds up by 40 percent below 30 percent, and never stockpiles above four',()=>{
 const {game,tank,step}=scenario();
 tank.ztz100Defense.charges=0;
 step(9.99);assert.equal(tank.ztz100Defense.charges,0);
 step(.01);assert.equal(tank.ztz100Defense.charges,1);
 tank.hp=tank.maxHp*.30;
 tank.lastArmorDamageAt=game.time;
 step(3);near(tank.ztz100Defense.recharge,3);
 tank.hp=tank.maxHp*.10;
 tank.lastArmorDamageAt=game.time;
 step(4.99);assert.equal(tank.ztz100Defense.charges,1);
 step(.01);assert.equal(tank.ztz100Defense.charges,2);
 step(40);assert.deepEqual(tank.ztz100Defense,{charges:4,recharge:0});
 shell(game,tank);
 assert.deepEqual(tank.ztz100Defense,{charges:3,recharge:0});
 game.state.paused=true;
 step(20);assert.deepEqual(tank.ztz100Defense,{charges:3,recharge:0});
});

test('ZTZ100 starts field repair after three unharmed seconds and a new hit resets the delay',()=>{
 const {game,tank,step}=scenario();
 const enemy={id:'repair-test-enemy',team:1,x:2500,z:900};
 tank.hp=tank.maxHp*.70;
 game.hit(tank,100,{attacker:enemy,kind:'bullet'});
 const damaged=tank.hp;
 step(2.99);near(tank.hp,damaged);
 step(.02);near(tank.hp,damaged+1.2);
 assert.ok(tank.fieldRepairing);
 game.hit(tank,100,{attacker:enemy,kind:'bullet'});
 const again=tank.hp;
 assert.equal(tank.fieldRepairing,false);
 step(2.99);near(tank.hp,again);
 step(.26);near(tank.hp,again+30);
});

test('the defense destroys an A-10 rocket in flight without absorbing GAU-8 ammunition',()=>{
 const {game,tank}=scenario();
 const strike=createAirstrike(game,1,tank,++game.id,'us');
 for(const plane of strike.planes){plane.cannonShots=A10_RULES.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A10_RULES.ROCKETS_PER_PLANE;}
 const rocket={id:++game.id,team:1,kind:'rocket',weapon:'A10_Rocket',bornAt:0,flightSeconds:1,
  x:tank.x-650,z:tank.z,h:250,originX:tank.x-650,originZ:tank.z,originH:250,targetX:tank.x,targetZ:tank.z,
  radius:A10_RULES.ROCKET_RADIUS,trail:[]};
 const gun={...rocket,id:++game.id,kind:'cannon',weapon:'A10_GAU8',damage:10,radius:26,trail:[]};
 strike.projectiles.push(rocket,gun);
 strike.age=.7;updateAirstrike(game,strike,.7);
 assert.ok(!strike.projectiles.includes(rocket)&&strike.projectiles.includes(gun));
 assert.equal(tank.ztz100Defense.charges,1);
 assert.equal(strike.impacts,0);
 strike.age=1;updateAirstrike(game,strike,.3);
 assert.equal(strike.impacts,1);
 assert.equal(tank.ztz100Defense.charges,1);
 assert.ok(tank.hp<tank.maxHp);
});

test('the main gun speeds up only while moving and strictly above 60 percent, and field repair stops at 90 percent in every mode',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const {game,tank,step}=scenario(mode);
  tank.hp=tank.maxHp*.60;
  step(.1,{moveZ:1});assert.equal(tank.cannon.fireRateMultiplier,1);
  tank.hp+=1;
  step(.1,{moveZ:1});assert.equal(tank.cannon.fireRateMultiplier,1.2);
  step(.1);assert.equal(tank.cannon.fireRateMultiplier,1.2);
  step(.1);step(.1);assert.equal(tank.cannon.fireRateMultiplier,1);
  tank.hp=tank.maxHp*.85;tank.lastArmorDamageAt=game.time;
  step(3);assert.equal(tank.fieldRepairing,false);
  step(1);assert.equal(tank.fieldRepairing,true);
  near(tank.hp,tank.maxHp*.85+120);
  step(10);assert.equal(tank.fieldRepairing,false);
  near(tank.hp,tank.maxHp*.9);
 }
});

test('one main shell repairs 10 percent of its real combined direct and splash life damage at high health',()=>{
 const {game,tank,step}=scenario();
 const enemies=[game.spawnUnit(1,{kind:'tank',x:2600,z:900}),game.spawnUnit(1,{kind:'tank',x:2660,z:1000})];
 tank.coax.cooldown=tank.remote.cooldown=Infinity;
 tank.hp=tank.maxHp*.70;
 const initialHp=tank.hp,total=()=>enemies.reduce((sum,other)=>sum+other.hp,0),enemyHp=total();
 step(1/60,{fire:true,aim:{x:enemies[0].x,z:enemies[0].z}});
 assert.ok(game.bullets.some(b=>b.ztz100MainRepair));
 game.updateBullets(.5);
 assert.ok(enemies.every(other=>other.hp<other.maxHp));
 near(tank.hp,initialHp+(enemyHp-total())*.10);
 game.bullets=[];tank.cannon.cooldown=0;
 step(1/60,{fire:true,aim:{x:enemies[0].x,z:enemies[0].z}});
 tank.hp=tank.maxHp*.60;
 game.updateBullets(.5);
 near(tank.hp,tank.maxHp*.60);
});

test('a surviving direct vehicle cannon hit at low health triggers a temporary 15 percent speed boost',()=>{
 const {game,tank}=scenario();
 tank.hp=tank.maxHp*.29;
 tank.ztz100Defense.charges=0;
 const initialSpeed=game.moveSpeed(tank),initialHp=tank.hp;
 shell(game,tank,{weapon:'BradleyCannon',offsetZ:-100,range:400});
 assert.ok(tank.hp<initialHp);
 near(game.moveSpeed(tank),initialSpeed);
 shell(game,tank,{weapon:'BradleyCannon'});
 near(game.moveSpeed(tank),initialSpeed*1.15);
 game.state.time=1.999;
 near(game.moveSpeed(tank),initialSpeed*1.15);
 game.state.time=2;
 near(game.moveSpeed(tank),initialSpeed);
});
