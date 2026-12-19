import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {VEHICLE_PASSIVE_RULES} from '../faction-support.js';
import {drawVehiclePassiveFeedback} from '../vehicle-passive-art.js';

function fixture(faction){
 const game=new Game({mode:'Battle',leftFaction:faction,rightFaction:'US',playerTeam:-1,seed:16004});
 game.units=[];game.covers=[];game.vehicles=[];game.supports=[];
 game.random=()=>.5;
 const marks=[],alphas=[];
 const view={
  game,ctx:{globalAlpha:1,save(){alphas.push(this.globalAlpha);},restore(){this.globalAlpha=alphas.pop();}},
  project(x,z,h=0){return {x,y:z-h,scale:.8};},
  rect(x,y,w,h,color){assert.ok([x,y,w,h].every(Number.isFinite));marks.push(color);},
  line(a,b,color,width){assert.ok([a.x,a.y,b.x,b.y,width].every(Number.isFinite));marks.push(color);},
 };
 const feedback=vehicle=>drawVehiclePassiveFeedback(view,vehicle,{top:{x:100,y:50,scale:.8},sizeFactor:1.1});
 return {game,view,marks,feedback};
}

function armor(game){
 game.state.support.points[0]=160;
 assert.equal(game.requestSupport(0,'armor',{x:game.width/2,z:570}).ok,true);
 const vehicle=game.supports.at(-1);
 Object.assign(vehicle,{x:vehicle.centerX,phase:'roaming',deploymentComplete:true,movementDirection:0,
  roamPlan:{path:[],replanAt:Infinity}});
 return vehicle;
}

function tank(game,team,x,z=570){
 const vehicle=game.spawnUnit(team,{kind:'tank',x,z});
 vehicle.deploymentComplete=true;
 vehicle.coax.cooldown=vehicle.remote.cooldown=Infinity;
 return vehicle;
}

test('repair, suppression, stabilization and movement indicators use simulated passive activation',()=>{
 const us=fixture('US'),[station]=us.game.supplyStations;
 const abrams=tank(us.game,0,station.x,station.z);
 const bradley=armor(us.game);
 bradley.x-=210;
 abrams.hp-=500;
 updateTank(us.game,abrams,1/60,{});
 assert.equal(us.feedback(abrams).badge,'repair');
 assert.deepEqual(us.feedback(abrams).badges,['repair','reactiveArmor','abramsEscort']);
 abrams.hp=abrams.maxHp;
 updateTank(us.game,abrams,1/60,{});
 assert.equal(us.feedback(abrams).badge,'reactiveArmor');
 updateTacticalSupport(us.game,1/60);
 assert.equal(us.feedback(bradley).badge,'suppression');
 bradley.hp-=100;
 bradley.repairing=true;
 assert.deepEqual(us.feedback(bradley).badges,['repair','suppression']);
 bradley.repairing=false;
 assert.ok(us.game.takeControl(bradley));
 updateTacticalSupport(us.game,1/60,{moveX:-1});
 assert.equal(us.feedback(bradley).badge,null);

 const eu=fixture('Europe'),leopard=tank(eu.game,0,1200),cv90=armor(eu.game);
 updateTank(eu.game,leopard,.99,{});
 assert.deepEqual(eu.feedback(leopard).badges,['leopardHighHealthRange']);
 updateTank(eu.game,leopard,.01,{});
 assert.deepEqual(eu.feedback(leopard).badges,['stabilization','leopardHighHealthRange']);
 updateTank(eu.game,leopard,1/60,{moveZ:1});
 assert.deepEqual(eu.feedback(leopard).badges,['leopardHighHealthRange']);
 updateTacticalSupport(eu.game,1/60);
 assert.equal(eu.feedback(cv90).badge,null);
 assert.ok(eu.game.takeControl(cv90));
 updateTacticalSupport(eu.game,1/60,{moveX:-1});
 assert.equal(eu.feedback(cv90).badge,'movement');
});

test('every tank can show the framed repair wrench while the repair service is active',()=>{
 for(const faction of ['US','Russia','Europe']){
  const {game,feedback,marks}=fixture(faction),station=game.supplyStations.find(s=>s.team===0);
  const vehicle=tank(game,0,station.x,station.z);
  vehicle.hp-=500;
  updateTank(game,vehicle,1/60,{});
  assert.ok(feedback(vehicle).badges.includes('repair'));
  assert.ok(marks.includes('#83d9aa')&&marks.includes('#23383e'));
  vehicle.hp=vehicle.maxHp;
  updateTank(game,vehicle,1/60,{});
  assert.ok(!feedback(vehicle).badges.includes('repair'));
 }
});

test('the penetrator badge anticipates the fourth main-gun shot and persists until it fires',()=>{
 const {game,feedback,marks}=fixture('US'),vehicle=tank(game,0,1200),aim={x:2200,z:570};
 const badge=()=>feedback(vehicle).badges.includes('penetrator');
 assert.equal(badge(),false);
 for(let i=1;i<=8;i++){
  game.state.time=i*3;vehicle.cannon.cooldown=0;
  assert.equal(badge(),i%4===0);
  updateTank(game,vehicle,1/60,{fire:true,aim});
  assert.equal(!!game.bullets.at(-1).penetrating,i%4===0);
  assert.equal(badge(),i%4===3);
  if(i%4===3){
   game.state.time+=2.5;
   updateTank(game,vehicle,1/60,{fire:true,aim});
   assert.equal(vehicle.cannon.shotSequence,i);
   assert.equal(badge(),true);
  }
 }
 assert.ok(marks.includes('#89f2dd'));
});

test('reactive armor shield appears at the inclusive Abrams threshold and clears below it',()=>{
 const {game,feedback,marks}=fixture('US'),abrams=tank(game,0,1800);
 abrams.hp=abrams.maxHp*.60;
 assert.deepEqual(feedback(abrams).badges,['reactiveArmor']);
 assert.ok(marks.includes('#a5dae9'));
 abrams.hp-=.01;
 assert.deepEqual(feedback(abrams).badges,[]);
});

test('low health shows the correct tank icon beside repair and clears at 30 percent',()=>{
 for(const [faction,kind,color] of [
  ['US','criticalMoveSpeed','#c7eb85'],['Russia','criticalMainCannonRate','#ffc77c'],
 ]){
  const {game,feedback,marks}=fixture(faction);
  const station=game.supplyStations.find(s=>s.team===0);
  const vehicle=tank(game,0,station.x,station.z);
  const threshold=vehicle.maxHp*VEHICLE_PASSIVE_RULES.tankCriticalHealthFraction;
  vehicle.hp=threshold;
  assert.deepEqual(feedback(vehicle).badges,[]);
  vehicle.hp=threshold-10;
  if(faction==='US')vehicle.cannon.shotSequence=3;
  updateTank(game,vehicle,1/60,{});
  const concurrent=faction==='US'?['repair','penetrator']:['repair'];
  assert.deepEqual(feedback(vehicle).badges,[...concurrent,kind,...(faction==='Russia'?['t90CloseDefense']:[])]);
  assert.ok(marks.includes(color)&&marks.includes('#23383e'));
  vehicle.hp=threshold;
  assert.deepEqual(feedback(vehicle).badges,concurrent);
  updateTank(game,vehicle,1/60,{});
  assert.ok(vehicle.hp>threshold);
  assert.deepEqual(feedback(vehicle).badges,concurrent);
 }
});

test('Leopard 2 and T-90M show armor, range and tracking badges at strict health thresholds',()=>{
 for(const [faction,critical,high,criticalColor,highColor] of [
  ['Europe','leopardCriticalArmor','leopardHighHealthRange','#dfe994','#b7bcfa'],
  ['Russia','criticalMainCannonRate','t90FlexibleTracking','#ffc77c','#addfd9'],
 ]){
  const {game,feedback,marks}=fixture(faction),vehicle=tank(game,0,1800);
  const lowBadges=faction==='Europe'?[critical]:[critical,'t90CloseDefense'];
  for(const [fraction,expected] of [[.2999,lowBadges],[.30,[]],[.60,[]],[.6001,[high]],[.60,[]]]){
   vehicle.hp=vehicle.maxHp*fraction;
   assert.deepEqual(feedback(vehicle).badges,expected);
  }
  assert.ok(marks.includes(criticalColor)&&marks.includes(highColor)&&marks.includes('#23383e'));
 }
});

test('Leopard resilient chassis feedback reflects traction and burning slows at low health',()=>{
 const {game,feedback}=fixture('Europe'),vehicle=tank(game,0,1800);
 vehicle.hp=vehicle.maxHp*.29;
 const active=()=>feedback(vehicle).badges.includes('leopardChassis');
 assert.equal(active(),false);
 game.state.time=8;
 vehicle.tractionSlowUntil=9;
 assert.equal(active(),true);
 game.state.time=9;
 assert.equal(active(),false);
 vehicle.burning={remaining:.25};
 assert.equal(active(),true);
 vehicle.hp=vehicle.maxHp*.30;
 assert.equal(active(),false);
 vehicle.hp=vehicle.maxHp*.29;
 vehicle.burning.remaining=0;
 assert.equal(active(),false);
});

test('Leopard emergency repair feedback stays visible briefly beside active armor feedback',()=>{
 const {game,feedback,marks}=fixture('Europe'),vehicle=tank(game,0,1800);
 vehicle.hp=vehicle.maxHp*.29;
 vehicle.leopardEmergencyRepairAt=8;
 game.state.time=8;
 assert.deepEqual(feedback(vehicle).badges,['leopardCriticalArmor','leopardEmergencyRepair']);
 assert.ok(marks.includes('#a4f0bf'));
 game.state.time=9.59;
 assert.ok(feedback(vehicle).badges.includes('leopardEmergencyRepair'));
 game.state.time=8+1.6;
 assert.deepEqual(feedback(vehicle).badges,['leopardCriticalArmor']);
});

test('a T-90M veteran counter appears at the first milestone and fits beside another badge',()=>{
 const {view,feedback,marks,game}=fixture('Russia'),vehicle=tank(game,0,1800),frames=[];
 const rect=view.rect;
 view.rect=(x,y,w,h,color)=>{
  rect(x,y,w,h,color);
  if(color==='#0b191e')frames.push({x,w});
 };
 vehicle.t90ConfirmedKills=3;
 assert.deepEqual(feedback(vehicle).badges,['t90FlexibleTracking']);
 frames.length=0;
 vehicle.t90ConfirmedKills=4;
 assert.deepEqual(feedback(vehicle).badges,['t90FlexibleTracking','t90Veteran']);
 const oneDigitWidth=frames[1].w;
 frames.length=0;
 vehicle.t90ConfirmedKills=50;
 assert.deepEqual(feedback(vehicle).badges,['t90FlexibleTracking','t90Veteran']);
 assert.equal(frames.length,2);
 assert.ok(frames[0].x+frames[0].w<frames[1].x);
 assert.ok(frames[1].w>oneDigitWidth);
 assert.ok(marks.includes('#ffd082'));
 game.killUnit(vehicle);
 assert.deepEqual(feedback(vehicle).badges,[]);
});

test('confirmed T-90M direct cannon hit puts a short badge on the shooter and sparks on the affected tracks',()=>{
 const {game,view,marks,feedback}=fixture('Russia');
 const t90=tank(game,0,1200),victim=tank(game,1,1850),splash=tank(game,1,1850,780);
 game.state.time=2;
 updateTank(game,t90,1,{fire:true,aim:victim});
 assert.deepEqual(feedback(t90).badges,['t90FlexibleTracking']);
 game.updateBullets(1);
 assert.equal(t90.tractionHitFeedbackUntil,2.9);
 assert.equal(victim.tractionSlowUntil,2+VEHICLE_PASSIVE_RULES.t90SlowSeconds);
 assert.equal(splash.tractionSlowUntil,undefined);
 assert.deepEqual(feedback(t90).badges,['traction','t90FlexibleTracking']);
 assert.equal(feedback(victim).badge,'reactiveArmor');
 assert.ok(feedback(victim).tractionSparks>0);
 assert.ok(marks.includes('#fff0b0'));
 game.state.time=3;
 assert.deepEqual(feedback(t90).badges,['t90FlexibleTracking']);
 assert.ok(feedback(victim).tractionSparks>0);
 game.state.time=4.5;
 assert.ok(feedback(victim).tractionSparks>0);
 game.state.time=5;
 assert.deepEqual(feedback(victim),{badge:'reactiveArmor',badges:['reactiveArmor','abramsEscort'],focusHits:0,tractionSparks:0});
 assert.equal(view.ctx.globalAlpha,1);
});

test('BMPT badge counts confirmed hits, highlights the fourth and clears after a firing gap',()=>{
 const {game,marks,feedback}=fixture('Russia');
 const bmpt=armor(game),target=tank(game,1,bmpt.x+500);
 const actual=[];
 for(let i=0;i<4;i++){
  game.state.time=1+i*.25;
  bmpt.autocannonCooldown=0;
  for(const actor of bmpt.autocannons)actor.cooldown=0;
  updateTacticalSupport(game,1/60);
  game.updateBullets(.5);
  actual.push(feedback(bmpt));
 }
 assert.deepEqual(actual.map(value=>value.badge),Array(4).fill('focus'));
 assert.deepEqual(actual.map(value=>value.focusHits),[1,2,3,4]);
 assert.ok(marks.includes('#ffe7b4'));
 game.state.time=bmpt.lastCannonShotAt+1.5;
 assert.equal(feedback(bmpt).badge,'focus');
 game.state.time=bmpt.lastCannonShotAt+1.51;
 assert.equal(feedback(bmpt).badge,null);
 game.state.time=bmpt.lastCannonShotAt;
 game.state.winner=0;
 assert.equal(feedback(bmpt).badge,null);
 game.state.winner=null;
 game.killUnit(bmpt);
 assert.equal(feedback(bmpt).badge,null);
});
