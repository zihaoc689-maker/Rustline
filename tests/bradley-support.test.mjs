import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {updateTacticalSupport,BRADLEY_RULES} from '../tactical-support.js';
import {BULLET_SPEEDS,weaponRange} from '../ballistics.js';
import {VEHICLE_AIM_RULES,constrainedVehicleAim,vehicleAimWithinArc} from '../vehicle-aim.js';
import {VEHICLE_MOTION} from '../vehicle-motion.js';
import {referenceGroundRoot} from '../reference-vehicle-layout.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

function timedSortie(team=0,army='US'){
 const game=new Game({mode:'Battle',playerTeam:-1,leftFaction:team===0?army:'US',rightFaction:team===1?army:'US',map:1,seed:1800});
 game.units=[];game.covers=[];game.vehicles=[];game.random=()=>.5;
 const ally=game.spawnUnit(team,{x:200,z:100,weapon:'AK'});
 const enemy=game.spawnUnit(1-team,{x:team?1600:1000,z:380,weapon:'AK'});enemy.hp=enemy.maxHp=100000;
 game.state.support.points[team]=1000;assert.equal(game.requestSupport(team,'armor',{x:1300,z:380}).ok,true);
 const car=game.supports[0];
 Object.assign(car,{persistentArmor:false,phase:'advancing',x:team?car.centerX+180:600});
 car.life=2*Math.abs(car.centerX-car.entryX)/car.travelSpeed+car.stopRemaining;
 if(team)enemy.x=car.x-400;
 return {game,car,ally,enemy};
}
function update(game,dt=1/60){game.state.time+=dt;updateTacticalSupport(game,dt);}

test('Bradley fields a stronger main cannon and does not have a roof gun',()=>{
 for(const team of [0,1]){
  const {game,car,enemy}=timedSortie(team),hp=enemy.hp;update(game,.12);
  assert.equal(car.cannonShots,1);assert.equal(car.mgShots,0);assert.equal(car.machineGun,undefined);
  assert.deepEqual(game.bullets.map(b=>b.weapon),['BradleyCannon']);
  assert.equal(game.bullets[0].damage,200);
  assert.equal(game.bullets[0].tracerStyle,undefined);
  assert.equal(enemy.hp,hp,'the projectile needs real flight time');
  assert.equal(car.cannon.cooldown,.5);
  assert.equal(car.cannon.muzzleHeight,74);assert.ok(!game.units.includes(car.cannon));
  assert.equal(game.events.filter(e=>e.type==='shot'&&e.weapon==='BradleyCannon').length,1);
  assert.equal(game.events.filter(e=>e.type==='shot'&&e.weapon==='BradleyHMG').length,0);
 }
});

test('Bradley cooldown gates the main cannon and each shot applies one camera impulse',()=>{
 const {game,car}=timedSortie();update(game,.12);const cannon=car.cannonShots;
 update(game,.12);assert.equal(car.cannonShots,cannon);
 car.cannon.cooldown=0;update(game,1/60);
 assert.equal(car.cannonShots,cannon+1);
 const kicks=game.effects.filter(e=>e.type==='cameraShake');assert.equal(kicks.length,2);
 assert.ok(kicks.every(e=>e.duration===.22&&e.strength===4&&e.sourceId===car.id));
});

test('Bradley cannon prefers a cluster over the nearest enemy',()=>{
 const {game,car,enemy}=timedSortie();enemy.x=850;enemy.z=380;
 const clusterA=game.spawnUnit(1,{x:1350,z:370}),clusterB=game.spawnUnit(1,{x:1390,z:420});
 clusterA.hp=clusterB.hp=10000;
 update(game,.12);
 assert.ok([clusterA.id,clusterB.id].includes(car.cannonTargetId));
 assert.notEqual(car.cannonTargetId,enemy.id);
 assert.equal(car.cannonAimX,game.units.find(u=>u.id===car.cannonTargetId).x);
});

test('empty target lists do not create phantom shots',()=>{
 const {game,car,enemy}=timedSortie();enemy.x=2050;
 update(game,.12);assert.equal(car.cannonShots,1);assert.equal(car.mgShots,0);
 enemy.hp=0;enemy.state='death';const count=game.bullets.length;
 for(let i=0;i<120;i++)update(game);assert.equal(car.cannonShots,1);assert.equal(car.mgShots,0);assert.equal(game.bullets.length,count);
});

test('CV90 cannon acquires and hits targets beyond the Bradley range on either side',()=>{
 for(const team of [0,1]){
  const {game,car,enemy}=timedSortie(team,'Europe');
  Object.assign(car,{x:car.centerX,phase:'holding',stopRemaining:6});
  const mount=car.cannon,profile=WEAPONS[mount.weapon],speed=4462.5,range=1875;
  mount.cooldown=0;
  enemy.x=car.x+car.direction*(profile.range+220);enemy.shield=false;
  update(game);
  assert.equal(game.bullets.length,1);
  const round=game.bullets[0],hp=enemy.hp;
  assert.equal(round.unitId,mount.id);
  assert.equal(round.speed,speed);
  assert.equal(weaponRange(mount,profile),range);
  assert.equal(round.range,round.aimDistance);
  assert.equal(round.tracerStyle,'cv90Cannon');
  assert.equal(round.damage,160);assert.equal(car.machineGun,undefined);
  assert.ok(round.range>profile.range);
  const beforeImpact=(Math.hypot(enemy.x-round.originX,enemy.z-round.originZ)-enemy.radius-1)/speed;
  for(let i=0;i<16;i++)game.updateBullets(beforeImpact/16);
  assert.equal(enemy.hp,hp);
  assert.equal(round.trail.length,14);
  near(round.distance,beforeImpact*speed);
  game.updateBullets(.02);
  assert.ok(enemy.hp<hp);
  const trace=game.traces.at(-1);
  assert.equal(trace.life,.26);
  assert.equal(trace.duration,.26);
  near(Math.hypot(trace.x1-trace.x0,trace.z1-trace.z0),360);
  enemy.x=mount.x+car.direction*(range+2);mount.cooldown=0;
  update(game);
  assert.equal(game.bullets.length,0);
  game.units=[];
  assert.equal(game.fire(mount,{x:mount.x+car.direction*(range+mount.muzzleForward+20),z:mount.z}),true);
  const maxFlight=game.bullets[0];
  assert.equal(maxFlight.range,range);
  game.updateBullets(maxFlight.range/speed+.01);
  assert.equal(game.bullets.length,0);
  near(maxFlight.distance,range);
 }
});

test('Bradley cannon reaches a 25 percent higher spread cap without faster initial buildup or CV90 flight tuning',()=>{
 function volley(faction){
  const {game,car}=timedSortie(0,faction),mount=car.cannon,profile=WEAPONS[mount.weapon];
  game.units=[];game.random=()=>.75;
  const angles=[];
  for(let i=0;i<46;i++){
   mount.cooldown=0;
   assert.ok(game.fire(mount,{x:mount.x+profile.range,z:mount.z}));
   const round=game.bullets.at(-1);
   angles.push(Math.atan2(round.dz,round.dx));
   if(faction==='US')assert.equal(round.speed,BULLET_SPEEDS[mount.weapon]);
   game.state.time+=mount.shotInterval;
  }
  if(faction==='US'){
   update(game);
   assert.equal(mount.spreadCapMultiplier,1.25);
   assert.equal(weaponRange(mount,profile),profile.range);
  }
  return angles;
 }
 const bradley=volley('US'),cv90=volley('Europe');
 for(let i=0;i<4;i++)near(bradley[i],cv90[i]);
 near(bradley.at(-1),cv90.at(-1)*1.25);
 near(bradley.at(-1),bradley.at(-2));
});

test('two-second fixed ticks retain cannon cadence and impulse counts',()=>{
 const {game,car}=timedSortie();car.phase='holding';car.stopRemaining=6;for(let i=0;i<120;i++)update(game);
 assert.equal(car.cannonShots,5);
 assert.equal(car.mgShots,0);
 assert.equal(game.effects.filter(e=>e.type==='cameraShake').length,car.cannonShots);
 assert.equal(game.effects.filter(e=>e.type==='cannonMuzzle').length,car.cannonShots);
 assert.equal(game.effects.filter(e=>e.type==='hmgMuzzle').length,car.mgShots);
});

test('Bradley remains nonblocking and stops when paused, after returning or after victory',()=>{
 const {game,car}=timedSortie();assert.equal(game.state.support.points[0],840);assert.equal(game.state.support.readyAt[0].armor,55);
 const positions=game.units.map(u=>({id:u.id,x:u.x,z:u.z}));update(game,.12);
 assert.ok(car.x>600);assert.deepEqual(game.units.map(u=>({id:u.id,x:u.x,z:u.z})),positions);
 const counts=[car.cannonShots,car.mgShots],position=car.x,age=car.age;game.state.paused=true;update(game,1);assert.equal(car.x,position);assert.equal(car.age,age);assert.deepEqual([car.cannonShots,car.mgShots],counts);
 game.state.paused=false;game.finish(0);update(game,1);assert.deepEqual([car.cannonShots,car.mgShots],counts);
 const other=timedSortie();other.car.x=other.car.entryX;update(other.game,other.car.life+.001);assert.equal(other.game.supports.length,0);assert.equal(other.car.cannonShots,0,'completed return emits no last-frame shot');
 assert.equal(WEAPONS.BradleyCannon.explosiveRadius,125);assert.equal(WEAPONS.BradleyCannon.supportOnly,true);assert.equal(WEAPONS.BradleyHMG.supportOnly,true);
});

test('both teams reach the center, stay exactly six seconds and reverse to their own entry without turning',()=>{
 for(const team of [0,1]){
  const {game,car}=timedSortie(team),direction=team===0?1:-1;car.x=car.entryX;
  const travelSeconds=Math.abs(car.centerX-car.entryX)/BRADLEY_RULES.SPEED;assert.ok(Math.abs(car.life-(2*travelSeconds+6))<1e-8);update(game,travelSeconds);assert.equal(car.x,game.width/2);assert.equal(car.phase,'holding');assert.equal(car.stopRemaining,6);assert.equal(car.movementDirection,0);
  const tracks=car.trackDistance;update(game,5.99);assert.equal(car.x,game.width/2);assert.equal(car.trackDistance,tracks);assert.equal(car.phase,'holding');assert.ok(Math.abs(car.stopRemaining-.01)<1e-8);
  update(game,.01);assert.equal(car.phase,'reversing');assert.equal(car.x,game.width/2);assert.equal(car.direction,direction);assert.equal(car.movementDirection,-direction);
  update(game,travelSeconds-.01);assert.equal(car.phase,'reversing');assert.ok(game.supports.includes(car));assert.ok(Math.abs(car.x-car.entryX)<3);assert.ok(car.trackDistance>0&&car.trackDistance<3);assert.equal(car.direction,direction);
  update(game,.02);assert.equal(car.phase,'finished');assert.equal(car.x,car.entryX);assert.equal(car.life,0);assert.ok(!game.supports.includes(car));assert.ok(Math.abs(car.trackDistance)<1e-8);
 }
});

test('Bradley cannon continues shooting while stationary and reversing',()=>{
 for(const team of [0,1]){
  const {game,car,enemy}=timedSortie(team);car.x=car.centerX;enemy.x=car.centerX+car.direction*450;
  update(game,1/60);assert.equal(car.phase,'holding');const approach=car.cannonShots;
  for(let i=0;i<120;i++)update(game);assert.equal(car.phase,'holding');assert.ok(car.cannonShots>approach);
  for(let i=0;i<241;i++)update(game);assert.equal(car.phase,'reversing');const stop=car.cannonShots,x=car.x;
  for(let i=0;i<30;i++)update(game);assert.ok((car.x-x)*car.direction<0);assert.ok(car.cannonShots>stop);
 }
});

test('Bradley keeps its 15 percent parked bonus and CV90 gains 25 percent in every phase',()=>{
 for(const [army,atCenter] of [['US',true],['US',false],['Europe',true]]){
  const {game,car,enemy}=timedSortie(0,army);
  Object.assign(car,{x:car.centerX-(atCenter?0:200),phase:'holding',stopRemaining:6});
  enemy.x=car.x+400;car.cannon.cooldown=0;
  const boost=army==='US'?1.15:1.25,mainShots=[];
  for(let i=0;i<240;i++){
   const shots=car.cannonShots;update(game);
   if(car.cannonShots>shots)mainShots.push(car.lastCannonShotAt);
  }
  assert.deepEqual([car.cannonShots,car.mgShots],[10,0]);
  near(car.cannon.shotInterval,1/(WEAPONS.BradleyCannon.rate*boost));
  assert.ok(Math.abs(mainShots.at(-1)-mainShots[0]-(mainShots.length-1)/(2*boost))<=1/60);
  car.phase='reversing';car.stopRemaining=0;car.cannon.cooldown=0;
  update(game);
  near(car.cannon.shotInterval,1/(WEAPONS.BradleyCannon.rate*(army==='US'?1:1.25)));
 }
});

test('an advancing Bradley accelerates its cannon during a tactical pause, then resumes normal cadence',()=>{
 const {game,car}=timedSortie(),origin=car.x;
 Object.assign(car,{advancePauseUsed:true,advancePauseRemaining:.35});
 car.cannon.cooldown=.8;
 update(game,.2);
 assert.equal(car.phase,'advancing');
 assert.equal(car.x,origin);
 near(car.cannon.fireRateMultiplier,1.15);
 near(car.cannon.cooldown,.8/1.15-.2);
 update(game,.3);
 assert.ok(car.x>origin);
 near(car.cannon.fireRateMultiplier,1);
 near(car.cannon.cooldown,.8-.35*1.15-.15);
});

test('player-controlled Bradley suppression follows actual transverse movement far from the center',()=>{
 const game=new Game({mode:'ArmorConflict',leftFaction:'US',playerTeam:0,seed:220});
 game.covers=[];game.units=[];game.state.support.points[0]=160;
 const x=850,z=game.depth/2;
 assert.ok(game.requestSupport(0,'armor',{x,z}).ok);
 const car=game.supports[0];
 Object.assign(car,{x,z,phase:'roaming',deploymentComplete:true});
 assert.ok(game.takeControl(car.id));
 const step=input=>{game.state.time+=1/60;updateTacticalSupport(game,1/60,input);};
 const rate=()=>car.cannon.fireRateMultiplier;
 step({});
 assert.equal(rate(),1.15);
 step({moveZ:1});
 assert.ok(car.z>z);
 assert.equal(car.x,x);
 assert.equal(rate(),1);
 const rollingZ=car.z;
 step({});
 assert.ok(car.z>rollingZ);
 assert.equal(rate(),1);
 for(let i=0;i<=VEHICLE_MOTION.ifv.brakingSeconds*60;i++)step({});
 assert.equal(rate(),1.15);
});

test('Bradley keeps reload progress on ticks that cross arrival and departure of either center route',()=>{
 for(const team of [0,1])for(const routed of [false,true]){
  const {game,car}=timedSortie(team),approach=.01,arrivalDt=.025,initial=.41,boost=1.15,departure=.007,departureDt=.02;
  const stop={x:car.centerX+(routed?car.direction*80:0),z:car.z+(routed?40:0)};
  car.x=stop.x-car.direction*car.travelSpeed*approach;car.z=stop.z;
  if(routed){
   const waypoints=[{x:car.entryX,z:car.z-40},{x:stop.x-car.direction*240,z:stop.z},stop];
   const lengths=waypoints.slice(1).map(({x,z},i)=>Math.hypot(x-waypoints[i].x,z-waypoints[i].z));
   const total=lengths.reduce((sum,n)=>sum+n,0);
   car.terrainRoute={waypoints,lengths,total,progress:total-car.travelSpeed*approach};
  }
  car.cannon.cooldown=initial;
  update(game,arrivalDt);
  assert.equal(car.phase,'holding');assert.equal(car.cannon.fireRateMultiplier,boost);
  const remaining=(initial-approach)/boost-(arrivalDt-approach);
  near(car.cannon.cooldown,remaining);
  car.stopRemaining=departure;
  update(game,departureDt);
  assert.equal(car.phase,'reversing');assert.equal(car.cannon.fireRateMultiplier,1);
  near(car.cannon.cooldown,(remaining-departure)*boost-(departureDt-departure));
  assert.equal(car.cannonShots,0);
 }
});

test('a tick crossing arrival and the full stop preserves all remaining reverse time',()=>{
 for(const team of [0,1]){
  const {game,car}=timedSortie(team);car.x=car.centerX-car.direction*100;
  update(game,7.25);const reverseTime=7.25-100/car.travelSpeed-6;
  assert.equal(car.phase,'reversing');assert.ok(Math.abs(car.x-(car.centerX-car.direction*car.travelSpeed*reverseTime))<1e-8);assert.equal(car.stopRemaining,0);
 }
});

test('Russian BMPT alternates its faster autocannons at twelve rounds per second out to its longer range',()=>{
 for(const team of [0,1]){
  const {game,car,enemy}=timedSortie(team,'Russia');car.phase='holding';car.stopRemaining=6;
  assert.equal(car.supportFaction,'ru');assert.equal(car.cannon,car.autocannons[0]);
  assert.equal(car.machineGun,undefined);assert.equal(WEAPONS.BMPTAutocannon.range,1595);assert.equal(WEAPONS.BMPTAutocannon.rate,12);
  enemy.x=car.x+car.direction*1550;enemy.z=car.z;
  const barrels=car.autocannons.map(a=>a.id);
  assert.equal(game.state.support.points[team],840);assert.equal(game.state.support.readyAt[team].armor,55);
  const shotTimes=[];
  for(let i=0;i<120;i++){
   const previous=car.cannonShots;
   update(game);
   if(car.cannonShots>previous)shotTimes.push(game.time);
  }
  shotTimes.forEach((time,i)=>near(time-(shotTimes[i-1]??0),1/12));
  const rounds=game.bullets.filter(b=>b.weapon==='BMPTAutocannon'),shots=game.events.filter(e=>e.type==='shot'&&e.weapon==='BMPTAutocannon');
  assert.equal(rounds.length,24);assert.equal(shots.length,24);assert.equal(car.cannonShots,24);assert.equal(car.mgShots,0);
  assert.ok(game.events.filter(e=>e.type==='shot').every(e=>e.weapon==='BMPTAutocannon'));
  assert.ok(!game.effects.some(e=>e.type==='hmgMuzzle'));
  assert.deepEqual(rounds.map(b=>b.unitId),Array.from({length:24},(_,i)=>barrels[i%2]));
  assert.deepEqual(shots.map(b=>b.unitId),rounds.map(b=>b.unitId));
  const target=infantryFiringPoint(game,car.cannon,enemy)??enemy;
  const axis=constrainedVehicleAim(car.cannon,target);
  for(const [index,b] of rounds.entries()){
   const actor=car.autocannons[index%2],z=car.z+(index%2?8:-8),h=index%2?86:72;
   assert.equal(actor.z,z);assert.equal(actor.muzzleHeight,h);assert.equal(b.speed,3906.25);near(b.damage,54);assert.equal(b.blastRadius,60);
   assert.equal(b.tankBore.referenceVehicle,'BMPT');
   assert.deepEqual({x:b.x,z:b.z,h:b.h},b.tankBore.muzzle);
   near(b.tankBore.axis.dx,axis.dx);near(b.tankBore.axis.dz,axis.dz);
  }
  assert.equal(enemy.hp,enemy.maxHp);
  const flashes=game.effects.filter(e=>e.type==='cannonMuzzle'&&e.weapon==='BMPTAutocannon');
  assert.deepEqual(flashes.map(e=>[e.x,e.z,e.h,e.unitId]),rounds.map(b=>[b.x,b.z,b.h,b.unitId]));
 }
});

test('BMPT skips armored targets outside its narrower elevation and engages in-arc targets',()=>{
 const radians=Math.PI/180,depth=VEHICLE_AIM_RULES.DEPTH_SCALE;
 for(const team of [0,1])for(const [outside,inside] of [[-40,-29],[20,14]]){
  const {game,car,enemy}=timedSortie(team,'Russia');
  Object.assign(car,{phase:'holding',stopRemaining:6});
  const front=car.autocannons[0],origin={...referenceGroundRoot(car,'BMPT','cannon',car.direction),weapon:front.weapon};
  const armored=game.spawnUnit(1-team,{kind:'tank',x:origin.x+car.direction*250,z:origin.z+Math.tan(outside*radians)*250/depth});
  const reachable={x:origin.x+car.direction*360,z:origin.z+Math.tan(inside*radians)*360/depth};
  Object.assign(enemy,reachable);
  enemy.h=Math.max(0,origin.h-78);
  assert.equal(vehicleAimWithinArc(origin,armored,'bradley'),true);
  assert.equal(vehicleAimWithinArc(origin,armored),false);
  assert.equal(vehicleAimWithinArc(origin,enemy),true);
  for(let i=0;i<30;i++)update(game);
  assert.equal(car.cannonTargetId,enemy.id);
  assert.ok(car.cannonShots>=2);
  const [first,second]=car.autocannons;
  near(first.aimAngle,inside*radians);near(second.aimAngle,first.aimAngle);
  for(const round of game.bullets)near(Math.atan2(round.dz*depth,Math.abs(round.dx)),inside*radians);
  enemy.hp=0;enemy.state='death';const shots=car.cannonShots;
  for(let i=0;i<30;i++)update(game);
  assert.equal(car.cannonShots,shots);
 }
});

test('BMPT retains reverse missiles and fires larger autocannon blasts',()=>{
 for(const army of ['US','Europe']){
  const {game,car}=timedSortie(0,army);update(game,.12);
  assert.equal(car.autocannons,undefined);
  assert.deepEqual(game.bullets.map(b=>b.weapon),['BradleyCannon']);
 }
 const {game,car,enemy}=timedSortie(0,'Russia');car.x=car.centerX;car.phase='holding';car.stopRemaining=.24;
 enemy.x=car.x+440;
 const friend=game.spawnUnit(0,{x:enemy.x,z:enemy.z}),hp=friend.hp;
 for(let i=0;i<60;i++)update(game);
 assert.equal(car.phase,'reversing');assert.equal(car.missileShots,2);assert.equal(car.mgShots,0);assert.equal(car.cannonShots,12);
 game.state.paused=true;update(game,2);assert.equal(car.cannonShots,12);game.state.paused=false;
 const before=enemy.hp,b=game.bullets.find(p=>p.weapon==='BMPTAutocannon');
 game.bullets=[b];game.updateBullets(1);
 assert.equal(friend.hp,hp);assert.ok(enemy.hp<before);
 const impact=game.effects.find(e=>e.type==='cannonExplosion'&&e.weapon==='BMPTAutocannon');
 assert.equal(impact.radius,60);assert.equal(impact.duration,.34);
 game.finish(0);update(game,2);assert.equal(car.cannonShots,12);
});
