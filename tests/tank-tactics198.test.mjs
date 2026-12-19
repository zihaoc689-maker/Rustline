import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {distance} from '../catalog.js';
import {BULLET_SPEEDS,weaponRange} from '../ballistics.js';
import {ABRAMS_PERK_RULES,leopardCalibrationReady,VEHICLE_PASSIVE_RULES} from '../faction-support.js';
import {TANK_RALLY_RULES,resetTankRally,updateTank} from '../tank-support.js';
import {LEOPARD_ADVANCE_RULES} from '../tank-ai-position.js';

function field(faction,{mode='Battle',enemyTeam=false}={}){
 const team=enemyTeam?1:0,opponent=team===0?1:0;
 const game=new Game({mode,map:1,leftFaction:team===0?faction:'US',rightFaction:team===1?faction:'Russia',playerTeam:team,seed:19834});
 Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],bullets:[],effects:[],playerId:null});
 game.random=()=>.5;
 const spawn=(side,kind,x,z=800,options={})=>game.spawnUnit(side,{kind,x,z,targetX:x,targetZ:z,...options});
 const start={x:game.width/2-(team===0?1:-1)*1100,z:800};
 const tank=spawn(team,'tank',start.x,start.z);
 resetTankRally(game,tank);
 return {game,spawn,start,tank,team,opponent,forward:team===0?1:-1};
}

function advance(game,tank,seconds,{input=null,projectiles=false}={}){
 const ticks=Math.round(seconds*60);
 for(let i=0;i<ticks;i++){
  const dt=1/60;
  game.state.time+=dt;
  updateTank(game,tank,dt,input);
  if(projectiles)game.updateBullets(dt);
 }
}

function chargeScene(faction,withOrder,enemyTeam=false,mode='ArmorConflict'){
 const {game,spawn,start,tank,team,opponent,forward}=field(faction,{mode,enemyTeam});
 const at=(delta)=>start.x+delta*forward;
 const enemy=spawn(opponent,'tank',at(1900));
 const infantry=spawn(team,'human',at(430),start.z+200);
 const ally=spawn(team,'tank',at(330),start.z-200);
 const leader=spawn(team,'human',at(-210));
 infantry.tacticalState='advance';
 if(withOrder){
  game.control(leader);
  game.issueOrder(leader,'charge');
  assert.equal(tank.order?.kind,'charge',faction);
 }
 const ticks=faction==='Europe'&&mode==='ArmorConflict'?720:525;
 let minimumZ=tank.z;
 for(let i=0;i<ticks;i++){
  advance(game,tank,1/60);
  minimumZ=Math.min(minimumZ,tank.z);
 }
 return {game,tank,enemy,infantry,ally,start,forward,minimumZ};
}

for(const charge of [false,true]){
 test(`same open field distinguishes escort, firing position and armored coordination ${charge?'after Q charge':'under autonomous movement'}`,()=>{
  const us=chargeScene('US',charge),eu=chargeScene('Europe',charge),ru=chargeScene('Russia',charge);
  assert.ok(distance(us.tank,us.infantry)<distance(us.start,us.infantry), 'Abrams approaches the active infantry');
  assert.ok(distance(us.tank,us.infantry)<=ABRAMS_PERK_RULES.ESCORT_RADIUS,'Abrams keeps its infantry in the escort area');
  assert.ok(us.tank.z>us.start.z+65,'Abrams seeks the infantry lane');
  assert.ok(ru.minimumZ<ru.start.z-30,'T-90M seeks the friendly armor lane before closing range');
  assert.ok(distance(ru.tank,ru.enemy)<distance(eu.tank,eu.enemy)-150,'T-90M approaches farther into machine-gun range');
  assert.ok(distance(eu.tank,eu.enemy)>weaponRange(eu.tank.cannon,WEAPONS.AbramsCannon)*.58,'Leopard holds further from the enemy');
  assert.ok(eu.tank.stationaryTime>=1,'Leopard settles at a position');
  if(charge){
   for(const scenario of [us,eu,ru]){
    assert.ok((scenario.tank.x-scenario.start.x)*scenario.forward>25,'charge advances the tank');
    assert.equal(scenario.tank.order.kind,'charge');
   }
  }
 });
}

test('enemy-side Abrams escorts its infantry in the opposite direction and stays in its Battle rally area',()=>{
 const {tank,start,forward}=chargeScene('US',false,true,'Battle');
 assert.ok((tank.x-start.x)*forward>20,'advances toward the opposing side when team is mirrored');
 assert.ok(tank.z>start.z+60,'shifts toward the present friendly infantry');
 assert.ok(distance(tank,start)<=TANK_RALLY_RULES.RADIUS+1);
});

test('Leopard re-establishes a long firing lane when solid terrain blocks its current view',()=>{
 const {game,spawn,start,tank,opponent}=field('Europe',{mode:'ArmorConflict'});
 const enemy=spawn(opponent,'tank',start.x+1880);
 game.covers.push({id:++game.id,type:'building',terrainSolid:true,x:start.x+930,z:start.z,w:220,d:140});
 assert.ok(game.lineBlocked(tank,enemy));
 advance(game,tank,8);
 assert.ok(!game.lineBlocked(tank,enemy));
 assert.ok(distance(tank,enemy)>weaponRange(tank.cannon,WEAPONS.AbramsCannon)*.58);
 assert.ok(tank.cannonShots>0);
});

test('Leopard advances in short legs and fires from prepared stops under normal AI and Q charge',()=>{
 const {LEG_DISTANCE,CALIBRATED_STOP_SECONDS}=LEOPARD_ADVANCE_RULES;
 for(const command of [false,true]){
  const {game,spawn,start,tank,team,opponent}=field('Europe',{mode:'ArmorConflict'});
  spawn(opponent,'tank',start.x+1900);
  if(command){
   const leader=spawn(team,'human',start.x-190);
   game.control(leader);
   game.issueOrder(leader,'charge');
   assert.equal(tank.order?.kind,'charge');
  }
  const legs=[];
  let legStart=null,shotsDuringMovement=0;
  for(let i=0;i<23*60;i++){
   const stillBefore=tank.stationaryTime,travelBefore=tank.trackDistance,shotsBefore=tank.cannonShots;
   advance(game,tank,1/60);
   if(tank.moving){
    legStart??={x:tank.x,travel:travelBefore,still:stillBefore};
    shotsDuringMovement+=tank.cannonShots-shotsBefore;
   }else if(legStart){
    legs.push({length:tank.trackDistance-legStart.travel,advance:tank.x-legStart.x,still:legStart.still});
    legStart=null;
   }
  }
  assert.ok(legs.length>=2, 'takes multiple steps toward a distant contact');
  assert.ok(legs.every(leg=>leg.advance>150&&leg.length<=LEG_DISTANCE+1));
  assert.ok(legs.every(leg=>leg.still>=CALIBRATED_STOP_SECONDS), 'holds a calibrated firing position between movement legs');
  assert.equal(shotsDuringMovement,0,'the main gun is held during a ranged advance');
  assert.ok(tank.cannonShots>=2,'the main gun fires while parked');
 }
});

test('calibrated Leopard repositions later than an uncalibrated one when both have a shot',()=>{
 for(const mode of ['Battle','Monster','ArmorConflict']){
  const reposition=calibrated=>{
   const {game,spawn,start,tank,opponent}=field('Europe',{mode});
   spawn(opponent,'tank',start.x+1620);
   // Start far enough below the threshold that field repair does not
   // activate calibration while measuring the ordinary stopping window.
   if(!calibrated)tank.hp=tank.maxHp*.45;
   for(let tick=0;tick<600;tick++){
    const still=tank.stationaryTime,readyBeforeMove=leopardCalibrationReady(tank);
    advance(game,tank,1/60);
    if(tank.moving){
     assert.equal(readyBeforeMove,calibrated);
     assert.ok(tank.cannonShots>0);
     return still;
    }
   }
   assert.fail(`Leopard did not reposition in ${mode}`);
  };
  const ordinary=reposition(false),calibrated=reposition(true);
  assert.ok(calibrated>=LEOPARD_ADVANCE_RULES.CALIBRATED_STOP_SECONDS,mode);
  assert.ok(calibrated-ordinary>=1,mode);
 }
});

test('losing a firing lane lets a calibrated Leopard resume movement early',()=>{
 const {game,spawn,start,tank,opponent}=field('Europe',{mode:'ArmorConflict'});
 const enemy=spawn(opponent,'tank',start.x+1880);
 advance(game,tank,4);
 assert.ok(leopardCalibrationReady(tank));
 assert.equal(tank.trackDistance,0);
 game.covers.push({id:++game.id,type:'building',terrainSolid:true,x:start.x+930,z:start.z,w:220,d:140});
 assert.ok(game.lineBlocked(tank,enemy));
 advance(game,tank,2);
 assert.ok(tank.trackDistance>20);
 assert.equal(leopardCalibrationReady(tank),false);
});

test('Leopard also pauses between Q charge legs before it sees an enemy',()=>{
 const {game,spawn,start,tank,team}=field('Europe',{mode:'ArmorConflict'});
 const leader=spawn(team,'human',start.x-190);
 game.control(leader);
 game.issueOrder(leader,'charge');
 advance(game,tank,6.2);
 const moved=tank.x-start.x,holdAt=tank.x;
 assert.ok(moved>180&&moved<=LEOPARD_ADVANCE_RULES.LEG_DISTANCE);
 advance(game,tank,.6);
 assert.equal(tank.x,holdAt);
 advance(game,tank,2);
 assert.ok(tank.x>holdAt+50);
});

test('Abrams AI holds its next penetrator for a clear armor shot while the other weapons remain active',()=>{
 const {game,spawn,start,tank,opponent}=field('US');
 const soldier=spawn(opponent,'human',start.x+800,start.z+32);
 tank.cannon.shotSequence=3;
 advance(game,tank,.25);
 assert.equal(tank.cannonShots,0);
 assert.ok(tank.coaxShots+tank.remoteShots>0,'retaining the next main round does not silence machine guns');
 assert.equal(tank.cannon.shotSequence,3);
 const target=spawn(opponent,'tank',start.x+1160,start.z-65);
 assert.ok(distance(tank,target)>distance(tank,soldier));
 advance(game,tank,.25);
 const shell=game.bullets.find(b=>b.weapon==='AbramsCannon');
 assert.equal(tank.cannonShots,1);
 assert.ok(shell?.penetrating);
 assert.ok(shell.dz<0,'the round was directed toward armor rather than infantry');
});

test('Abrams AI can spend the penetrator on aligned infantry or after a bounded wait',()=>{
 for(const aligned of [false,true]){
  const {game,spawn,start,tank,opponent}=field('US');
  tank.cannon.shotSequence=3;
  spawn(opponent,'human',start.x+820);
  if(aligned)spawn(opponent,'human',start.x+1150);
  advance(game,tank,.25);
  assert.equal(tank.cannonShots,Number(aligned));
  if(!aligned)advance(game,tank,3.5);
  assert.equal(tank.cannonShots,1);
  assert.ok(game.bullets.find(b=>b.weapon==='AbramsCannon')?.penetrating);
 }
});

test('Leopard AI calibrates its distant first cannon shot but immediately defends at close range',()=>{
 const {game,spawn,start,tank,opponent}=field('Europe');
 spawn(opponent,'tank',start.x+1880);
 const calibration=VEHICLE_PASSIVE_RULES.leopardCalibrationSeconds;
 advance(game,tank,calibration-.1);
 assert.equal(tank.cannonShots,0);
 advance(game,tank,.2);
 assert.equal(tank.cannonShots,1);
 const shell=game.bullets.find(b=>b.weapon==='AbramsCannon');
 assert.equal(shell.speed,5670);

 const close=field('Europe');
 close.spawn(close.opponent,'tank',close.start.x+500);
 advance(close.game,close.tank,.25);
 assert.equal(close.tank.cannonShots,1);
 assert.equal(close.game.bullets.find(b=>b.weapon==='AbramsCannon').speed,4725);
 assert.equal(close.game.bullets.find(b=>b.weapon==='AbramsCoax')?.speed,BULLET_SPEEDS.AbramsCoax);
 assert.equal(close.game.bullets.find(b=>b.weapon==='AbramsRemote')?.speed,BULLET_SPEEDS.AbramsRemote);
});

test('T-90M completes a machine-gun streak on its original target and a nearby allied tank follows the mark',()=>{
 const {game,spawn,start,tank,team,opponent}=field('Russia');
 const focus=spawn(opponent,'tank',start.x+850,start.z-15);
 const ally=spawn(team,'tank',start.x-120,start.z+30,{supportFaction:'us'});
 resetTankRally(game,ally);
 tank.cannon.cooldown=Infinity;
 tank.remote.cooldown=Infinity;
 advance(game,tank,.3,{projectiles:true});
 assert.equal(tank.t90TeamFireStreak?.targetId,focus.id,'the first coax impact begins the streak');

 const closer=spawn(opponent,'tank',start.x+560,start.z+100);
 tank.remote.cooldown=0;
 advance(game,tank,.35,{projectiles:true});
 assert.equal(tank.t90TeamFireMark?.targetId,focus.id);
 assert.ok(tank.remoteShots>0);
 assert.equal(closer.hp,closer.maxHp);

 advance(game,ally,.18);
 assert.ok(ally.cannonShots>0);
 assert.ok(Math.abs(ally.cannonAimX-focus.x)<1,'the ally selects the farther marked target');
});

test('a solo T-90M follows its own traction hit over a newly available closer tank',()=>{
 const {game,spawn,start,tank,opponent}=field('Russia');
 const focus=spawn(opponent,'tank',start.x+900,start.z-45);
 tank.coax.cooldown=Infinity;
 tank.remote.cooldown=Infinity;
 advance(game,tank,.4,{projectiles:true});
 assert.ok(focus.tractionSlowUntil>game.time);

 const closer=spawn(opponent,'tank',start.x+570,start.z+110);
 advance(game,tank,.3);
 assert.ok(distance(tank,closer)<distance(tank,focus));
 assert.ok(Math.abs(tank.cannonAimX-focus.x)<1,'primary gun tracks the target actually slowed by this tank');
});

test('manual primary fire remains available before Leopard calibration and while Abrams would save its penetrator',()=>{
 for(const faction of ['Europe','US']){
  const {game,spawn,start,tank,opponent}=field(faction);
  const target=spawn(opponent,'human',start.x+(faction==='Europe'?1880:820));
  assert.ok(game.takeControl(tank));
  if(faction==='US')tank.cannon.shotSequence=3;
  advance(game,tank,1/60,{input:{fire:true,aim:{x:target.x,z:target.z}}});
  assert.equal(tank.cannonShots,1,faction);
  game.spectate();
  assert.equal(tank.player,false);
  assert.equal(tank.rally.anchor.x,tank.x);
 }
});
