import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {armorSupportCallSize,armorSupportCount,armorSupportLimit,updateSupportCommander,updateTacticalSupport} from '../tactical-support.js';
import {tankStationRepairRadius,TANK_RULES} from '../tank-support.js';
import {stopVehicleMotion} from '../vehicle-motion.js';

function fixture(mode='ArmorConflict',faction='US'){
 const game=new Game({mode,leftFaction:faction,rightFaction:'Europe',playerFaction:faction,playerTeam:0,seed:217});
 Object.assign(game,{units:[],covers:[],vehicles:[],events:[]});
 game.state.paused=false;
 game.state.support.points.fill(2000);
 const call=team=>game.requestSupport(team,'armor',{x:game.width/2,z:game.depth/2});
 const tick=(dt=1/60,input)=>{game.state.time+=dt;updateTacticalSupport(game,dt,input);};
 return {game,call,tick};
}

test('each side has its own four slots, arrivals occupy slots, and wrecks release one immediately',()=>{
 const {game,call}=fixture(),state=game.state.support;
 assert.equal(armorSupportLimit(game),4);
 assert.equal(call(0).supportCount,2);
 assert.equal(call(1).supportCount,2);
 assert.ok(game.supports.every(vehicle=>!vehicle.deploymentComplete));
 assert.equal(armorSupportCount(game,0),2);
 assert.equal(armorSupportCount(game,1),2);
 game.state.time=35;
 assert.equal(call(0).supportCount,2);
 assert.equal(call(1).supportCount,2);
 game.state.time=70;
 for(const team of [0,1]){
  const before=[state.points[team],state.spent[team],state.readyAt[team].armor];
  assert.equal(armorSupportCallSize(game,team),0);
  assert.match(call(team).reason,/4 辆上限/);
  assert.deepEqual([state.points[team],state.spent[team],state.readyAt[team].armor],before);
  const lost=game.supports.find(u=>u.team===team);
  game.killUnit(lost,{team:1-team});
  assert.ok(game.supports.includes(lost),'a retained wreck frees the slot at destruction');
  assert.equal(armorSupportCount(game,team),3);
  assert.equal(armorSupportCallSize(game,team),1);
  const replacement=call(team);
  assert.equal(replacement.supportCount,1);
  assert.deepEqual(replacement.supportIds,[replacement.supportId]);
  assert.equal(armorSupportCount(game,team),4);
 }
});

test('an AI team at cap can use another ready support and its next armor call fills only the free slot',()=>{
 const {game,call}=fixture(),state=game.state.support;
 game.spawnUnit(0,{x:game.width*.35,z:game.depth/2});
 game.spawnUnit(1,{x:game.width*.65,z:game.depth/2});
 assert.equal(call(1).supportCount,2);
 game.state.time=35;
 assert.equal(call(1).supportCount,2);
 game.state.time=71;
 state.readyAt[1].tank=Infinity;
 updateSupportCommander(game);
 assert.equal(armorSupportCount(game,1),4);
 assert.ok(game.events.some(event=>event.type==='supportAI'&&event.team===1&&event.kind!=='armor'));
 game.killUnit(game.supports.find(u=>u.team===1&&u.kind==='armor'),{team:0});
 game.state.time=80;
 updateSupportCommander(game);
 assert.equal(armorSupportCount(game,1),4);
 assert.equal(game.events.findLast(event=>event.type==='supportCalled'&&event.kind==='armor'&&event.team===1).supportCount,1);
});

test('AI drives in reverse to its nearest friendly supply point, stays until fully repaired, then returns to combat in all modes',()=>{
 for(const [mode,team] of [['ArmorConflict',0],['ArmorConflict',1],['Battle',0],['Battle',1],['Monster',0]]){
  const {game,call,tick}=fixture(mode),forward=team===0?1:-1;
  call(team);
  const [vehicle]=game.supports;
  const station=game.supplyStations.find(s=>s.team===team&&(game.coalition?s.ownerFaction===vehicle.ownerFaction:s.z===game.depth/2));
  const radius=tankStationRepairRadius(game),front=station.x+forward*(radius+400);
  Object.assign(vehicle,{x:front,z:station.z,direction:forward,deploymentComplete:true,phase:'roaming',hp:vehicle.maxHp*.30});
  game.spawnUnit(1-team,{x:front+forward*1200,z:station.z});
  tick();
  assert.equal(vehicle.repairRoute,null,'at 30 percent, the AI remains on the front');
  vehicle.hp=vehicle.maxHp*.29;
  const launchX=vehicle.x,firstTrack=vehicle.trackDistance;
  tick(.1);
  assert.equal(vehicle.repairRoute.phase,'withdraw');
  assert.equal(vehicle.repairRoute.station,station);
  assert.equal(vehicle.direction,forward);
  assert.equal(vehicle.movementDirection,-forward);
  assert.ok((launchX-vehicle.x)*forward>0&&vehicle.trackDistance<firstTrack);
  assert.equal(vehicle.hp,vehicle.maxHp*.29);
  for(let i=0;i<300&&!vehicle.repairing;i++)tick();
  assert.ok(vehicle.repairing);
  assert.ok(vehicle.moving,'tracks still turn while entering the repair circle');
  const repairStartX=vehicle.x;
  for(let i=0;i<60&&vehicle.moving;i++)tick();
  assert.equal(vehicle.moving,false);
  assert.ok((repairStartX-vehicle.x)*forward>0,'vehicle settles inside the repair circle');
  assert.ok(Math.hypot(vehicle.x-station.x,vehicle.z-station.z)<=radius);
  const parkedX=vehicle.x;
  while(vehicle.hp<vehicle.maxHp){
   assert.equal(vehicle.repairRoute.phase,'withdraw');
   tick(.25);
   assert.equal(vehicle.x,parkedX);
  }
  assert.equal(vehicle.repairing,false);
  tick(.1);
  assert.equal(vehicle.repairRoute.phase,'return');
  assert.equal(vehicle.movementDirection,forward);
  for(let i=0;i<300&&vehicle.repairRoute;i++)tick();
  assert.equal(vehicle.repairRoute,null);
  assert.ok(Math.abs(vehicle.x-front)<50);
  assert.equal(vehicle.hp,vehicle.maxHp);
 }
});

test('manual control takes precedence while friendly stations repair all IFVs only within their radius',()=>{
 const {game,call,tick}=fixture();call(0);
 const [vehicle]=game.supports;
 const station=game.supplyStations.find(s=>s.team===0),opponent=game.supplyStations.find(s=>s.team===1);
 const radius=tankStationRepairRadius(game),hp=vehicle.maxHp*.25;
 Object.assign(vehicle,{x:station.x+radius+110,z:station.z,deploymentComplete:true,phase:'roaming',hp});
 tick();
 assert.equal(vehicle.repairRoute.phase,'withdraw');
 const start=vehicle.x;
 assert.ok(game.takeControl(vehicle.id));
 tick(.2,{moveX:1});
 assert.equal(vehicle.repairRoute,null);
 assert.ok(vehicle.x>start);
 assert.equal(vehicle.hp,hp);
 Object.assign(vehicle,{x:opponent.x,z:opponent.z});
 stopVehicleMotion(vehicle);
 tick(.2);
 assert.equal(vehicle.hp,hp);
 Object.assign(vehicle,{x:station.x+radius,z:station.z});
 stopVehicleMotion(vehicle);
 tick(.25);
 assert.equal(vehicle.hp,hp+TANK_RULES.REPAIR_HP_PER_SECOND*.25);
 assert.equal(vehicle.repairing,true);
});

test('each parked AI fighting vehicle resumes targeting and firing at 30 percent while repairs continue',()=>{
 for(const faction of ['US','Russia','Europe','Pacific']){
  const {game,call,tick}=fixture('Battle',faction);
  assert.ok(call(0).ok);
  const [vehicle]=game.supports;
  const station=game.supplyStations.find(s=>s.team===0);
  const target=game.spawnUnit(1,{x:station.x+500,z:station.z});
  const threshold=vehicle.maxHp*.30,healPerTick=TANK_RULES.REPAIR_HP_PER_SECOND*.1;
  Object.assign(vehicle,{x:station.x,z:station.z,phase:'roaming',deploymentComplete:true,
   hp:threshold-2*healPerTick,entryVolleyRemaining:0,autocannonCooldown:0});
  for(const actor of vehicle.autocannons??[vehicle.cannon])actor.cooldown=0;
  tick(.1);
  assert.equal(vehicle.hp,threshold-healPerTick,faction);
  assert.equal(vehicle.cannonTargetId,undefined,faction);
  assert.equal(vehicle.cannonShots,0,faction);
  tick(.1);
  assert.equal(vehicle.hp,threshold,faction);
  assert.equal(vehicle.cannonTargetId,target.id,faction);
  assert.equal(vehicle.cannonShots,1,faction);
  assert.equal(vehicle.repairing,true,faction);
  assert.equal(vehicle.moving,false,faction);
  assert.equal(vehicle.repairRoute.phase,'withdraw',faction);
 }
});

test('the repair return completes beside a solid wall even when a safe endpoint is offset',()=>{
 const game=new Game({mode:'ArmorConflict',leftFaction:'US',rightFaction:'Russia',playerTeam:-1,seed:217});
 Object.assign(game,{units:[],vehicles:[]});
 game.state.support.points[0]=160;
 game.requestSupport(0,'armor',{x:game.width/2,z:game.depth*.85});
 const [vehicle]=game.supports;
 Object.assign(vehicle,{deploymentComplete:true,phase:'roaming',x:game.width*.38,z:game.depth*.85,hp:vehicle.maxHp*.29});
 game.resolveCover(vehicle,0,0);
 const start={x:vehicle.x,z:vehicle.z};
 let returned=false;
 for(let i=1;i<=800;i++){
  game.state.time=i*.05;updateTacticalSupport(game,.05);
  if(vehicle.hp===vehicle.maxHp&&!vehicle.repairRoute){returned=true;break;}
 }
 assert.ok(returned);
 assert.ok(Math.hypot(vehicle.x-start.x,vehicle.z-start.z)<50);
});

test('Battle and Monster support one armor vehicle per purchase, mode-specific caps, and station repair',()=>{
 for(const [mode,limit] of [['Battle',4],['Monster',2]]){
  const {game,call,tick}=fixture(mode);call(0);
  const [vehicle]=game.supports;
  assert.equal(armorSupportLimit(game),limit);
  assert.equal(armorSupportCallSize(game,0),1);
  for(let i=1;i<limit;i++){
   game.state.time+=60;
   assert.ok(call(0).ok);
  }
  game.state.time+=60;
  assert.equal(armorSupportCallSize(game,0),0);
  assert.match(call(0).reason,new RegExp(`${limit} 辆上限`));
  if(game.coalition){
   assert.equal(armorSupportCallSize(game,0,'Russia'),1);
   const other=game.requestSupport(0,'armor',{x:game.width/2,z:game.depth/2},'Russia');
   assert.equal(other.ok,true);
   assert.equal(armorSupportCount(game,0,'Russia'),1);
   const lost=game.supports.find(u=>u!==vehicle&&u.ownerFaction===vehicle.ownerFaction);
   game.killUnit(lost,{team:1});
   assert.ok(game.supports.includes(lost));
   assert.ok(call(0).ok);
   assert.equal(armorSupportCount(game,0),2);
  }
  const station=game.supplyStations.find(s=>s.team===0&&(!game.coalition||s.ownerFaction===vehicle.ownerFaction)),hp=vehicle.maxHp*.2;
  Object.assign(vehicle,{x:station.x,z:station.z,hp,phase:'roaming',deploymentComplete:true});
  assert.ok(game.takeControl(vehicle.id));
  tick(.5);
  assert.equal(vehicle.hp,hp+.5*TANK_RULES.REPAIR_HP_PER_SECOND);
  assert.equal(vehicle.repairing,true);
  assert.equal(vehicle.repairRoute,null);
  assert.equal(vehicle.persistentArmor,true);
 }
});
