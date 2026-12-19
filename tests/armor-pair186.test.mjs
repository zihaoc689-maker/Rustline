import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {ARMOR_BATTLEFIELD} from '../battlefields.js';
import {distance} from '../catalog.js';
import {resetTankRally,updateTank} from '../tank-support.js';
import {armorVehiclesPerCall,BRADLEY_RULES,updateTacticalSupport} from '../tactical-support.js';

const expectedFaction={US:'us',Russia:'ru',Europe:'eu'};
const armor=(game,team)=>game.supports.filter(unit=>unit.kind==='armor'&&unit.team===team);
const events=(game,type)=>game.events.filter(event=>event.type===type);
const makeGame=(config={})=>new Game({mode:'ArmorConflict',playerTeam:-1,seed:186,...config});

test('an armor call dispatches a faction-matched pair with separate guns for one charge and one announcement',()=>{
 for(const faction of Object.keys(expectedFaction))for(const team of [0,1]){
  const game=makeGame({leftFaction:faction,rightFaction:faction});
  const support=game.state.support;
  support.points[team]=320;
  const target={x:game.width/2,z:game.depth/2};
  const failed=game.requestSupport(team,'armor',{...target,z:NaN});
  assert.equal(failed.ok,false);
  assert.equal(support.points[team],320);
  assert.deepEqual(armor(game,team),[]);
  const call=game.requestSupport(team,'armor',target);
  const pair=armor(game,team);
  assert.equal(armorVehiclesPerCall(game),2);
  assert.deepEqual(call,{ok:true,kind:'armor',cost:160,supportId:pair[0].id,supportCount:2,supportIds:pair.map(vehicle=>vehicle.id)});
  assert.notEqual(pair[0].id,pair[1].id);
  assert.notEqual(pair[0].missiles,pair[1].missiles);
  for(const vehicle of pair){
   assert.equal(vehicle.supportFaction,expectedFaction[faction]);
   assert.equal(vehicle.hp,BRADLEY_RULES.HEALTH);
   assert.equal(vehicle.phase,'deploying');
   assert.equal(vehicle.persistentArmor,true);
   assert.equal(vehicle.life,Infinity);
   assert.equal(vehicle.deploymentComplete,false);
   assert.equal(vehicle.cannon.supportVehicleId,vehicle.id);
   assert.equal(vehicle.machineGun,undefined);
   if(faction==='Russia'){
    assert.equal(vehicle.autocannons.length,2);
    assert.ok(vehicle.autocannons.every(gun=>gun.weapon==='BMPTAutocannon'&&gun.supportVehicleId===vehicle.id));
   }else if(faction==='Europe')assert.equal(vehicle.cannon.tracerStyle,'cv90Cannon');
  }
  for(const type of ['supportCalled','supportArrived','vehicle']){
   const all=events(game,type);
   assert.equal(all.length,1);
   assert.equal(all[0].supportCount,2);
   assert.deepEqual(all[0].supportIds,call.supportIds);
  }
  assert.equal(support.points[team],160);
  assert.equal(support.spent[team],160);
  assert.equal(support.readyAt[team].armor,35);
  assert.equal(game.requestSupport(team,'armor',target).ok,false);
  assert.equal(armor(game,team).length,2);
  game.state.time=35;
  assert.equal(game.requestSupport(team,'armor',target).supportCount,2);
  assert.equal(armor(game,team).length,4);
  assert.equal(support.points[team],0);
  assert.equal(support.spent[team],320);
  assert.equal(support.readyAt[team].armor,70);
 }
});

test('the paired vehicles enter on separate lanes and become mobile without a precomputed sortie',()=>{
 for(const team of [0,1])for(const offset of [0,.25,.5,.67,.75,1]){
  const game=makeGame({map:ARMOR_BATTLEFIELD.id});
  game.state.support.points[team]=160;
  const target={x:game.width/2,z:game.depth*offset};
  assert.equal(game.requestSupport(team,'armor',target).ok,true);
  const [a,b]=armor(game,team);
  assert.ok(a.z>=80&&b.z<=game.depth-80&&b.z-a.z>300);
  assert.equal(a.x,team?game.width+180:-180);
  assert.equal(b.x,a.x);
  updateTacticalSupport(game,1/60);
  assert.ok((a.x-a.entryX)*a.direction>0&&(b.x-b.entryX)*b.direction>0);
  for(let i=2;i<=150&&(!a.deploymentComplete||!b.deploymentComplete);i++){
   game.state.time=i/60;updateTacticalSupport(game,1/60);
  }
  for(const vehicle of [a,b]){
   assert.equal(vehicle.terrainRoute,undefined);
   assert.ok(vehicle.deploymentComplete&&vehicle.phase==='roaming');
   assert.ok(vehicle.x>=vehicle.radius&&vehicle.x<=game.width-vehicle.radius);
   assert.ok(vehicle.roamPlan?.replanAt>game.time);
  }
 }
});

test('destroying one vehicle leaves its partner roaming well beyond the former timed sortie',()=>{
 const game=makeGame();
 game.covers=[];game.units=[];
 game.state.support.points[0]=160;
 assert.equal(game.requestSupport(0,'armor',{x:game.width/2,z:game.depth/2}).ok,true);
 const [wreck,partner]=armor(game,0);
 game.killUnit(wreck,{team:1});
 assert.equal(game.state.support.points[1],100);
 assert.equal(wreck.hp,0);
 const x=partner.x;
 updateTacticalSupport(game,1);
 assert.equal(wreck.movementDirection,0);
 assert.ok(partner.x>x);
 assert.equal(partner.hp,BRADLEY_RULES.HEALTH);
 for(let i=0;i<160;i++){game.state.time+=.25;updateTacticalSupport(game,.25);}
 assert.equal(partner.phase,'roaming');
 assert.ok(armor(game,0).includes(partner)&&partner.life===Infinity);
 assert.ok(!armor(game,0).includes(wreck));
 assert.equal(partner.missileShots,0);
});

test('both Bradleys fire their cannons and launch separate entry salvos without a retreat volley',()=>{
 const game=makeGame({leftFaction:'US'});
 game.covers=[];game.units=[];game.state.support.points[0]=160;
 assert.equal(game.requestSupport(0,'armor',{x:game.width/2,z:game.depth/2}).ok,true);
 const pair=armor(game,0),targets=pair.map(vehicle=>{
  const enemy=game.spawnUnit(1,{x:900,z:vehicle.z});
  enemy.hp=enemy.maxHp=100000;
  return enemy;
 });
 for(let i=1;i<=180;i++){game.state.time=i/60;updateTacticalSupport(game,1/60);}
 assert.ok(pair.every(vehicle=>vehicle.cannonShots>0&&vehicle.mgShots===0));
 const shots=events(game,'shot').map(shot=>shot.unitId);
 assert.deepEqual(new Set(shots),new Set(pair.map(vehicle=>vehicle.cannon.id)));
 const launches=events(game,'missileLaunch');
 assert.equal(launches.length,4);
 assert.equal(new Set(launches.map(launch=>launch.projectileId)).size,4);
 for(const [index,vehicle] of pair.entries()){
  assert.equal(vehicle.phase,'roaming');
  assert.equal(vehicle.missileShots,0);
  assert.equal(vehicle.entryMissileShots,2);
  assert.ok(launches.filter(launch=>launch.supportId===vehicle.id).every(e=>e.volley==='entry'));
  assert.deepEqual(launches.filter(launch=>launch.supportId===vehicle.id).map(launch=>launch.targetId),[targets[index].id,targets[index].id]);
 }
});

test('Battle and Monster still dispatch one armored vehicle and retain their existing result shape',()=>{
 for(const mode of ['Battle','Monster']){
  const game=makeGame({mode,playerFaction:'US'}),team=0;
  game.state.support.points[0]=160;
  const call=game.requestSupport(team,'armor',{x:game.width/2,z:game.depth/2});
  const [vehicle]=armor(game,team);
  assert.equal(armorVehiclesPerCall(game),1);
  assert.deepEqual(call,{ok:true,kind:'armor',cost:160,supportId:vehicle.id});
  assert.equal(armor(game,team).length,1);
  assert.equal(events(game,'supportArrived').length,1);
 }
});

test('every permanent IFV supports direct driving and firing, then resumes AI without leaving',()=>{
 for(const faction of Object.keys(expectedFaction)){
  const game=makeGame({leftFaction:faction,playerTeam:0});
  game.covers=[];game.units=[];game.state.support.points[0]=160;
  const z=game.depth/2;
  assert.equal(game.requestSupport(0,'armor',{x:1600,z}).ok,true);
  const [car]=armor(game,0);
  assert.equal(game.canControl(car),false,'entry is not yet complete');
  const step=(dt,input)=>{game.state.time+=dt;updateTacticalSupport(game,dt,input);};
  for(let i=0;i<150&&!car.deploymentComplete;i++)step(1/60);
  assert.equal(game.takeControl(car.id),true);
  assert.equal(game.player,car);
  const start={x:car.x,z:car.z};
  const enemy=game.spawnUnit(1,{x:car.x+670,z:car.z-100});
  enemy.hp=enemy.maxHp=100000;
  const shots=car.cannonShots;
  step(1/60,{moveZ:-1,aim:enemy,fire:true});
  assert.ok(car.x>start.x,'entry momentum carries through the start of the turn');
  for(let i=0;i<79;i++)step(1/60,{moveZ:-1,aim:enemy,fire:true});
  assert.ok(car.z<start.z-100);
  assert.equal(car.driveVelocityX,0,'lateral movement takes over after the turn');
  assert.ok(car.cannonShots>=shots+2);
  if(faction==='Russia'){
   const actors=game.events.filter(e=>e.type==='shot'&&e.weapon==='BMPTAutocannon').map(e=>e.unitId);
   assert.ok(car.autocannons.every(a=>actors.includes(a.id)));
  }
  assert.equal(car.mgShots,0);
  const before=car.cannonShots;
  for(let i=0;i<50;i++)step(1/60,{aim:enemy});
  assert.equal(car.cannonShots,before,'the player sets the trigger');
  game.spectate();
  for(let i=0;i<100;i++)step(1/60);
  assert.ok(car.cannonShots>before,'the AI resumes firing');
  game.state.winner=0;
  const snapshot=[car.x,car.z,car.age,car.cannonShots];
  step(200,{moveX:1,aim:enemy,fire:true});
  assert.deepEqual([car.x,car.z,car.age,car.cannonShots],snapshot);
  assert.equal(car.phase,'roaming');
 }
});

test('temporary and permanent IFVs gain the same ten percent speed only during All Out Attack',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const measure=boost=>{
   const game=makeGame({mode,playerFaction:'Russia',leftFaction:'Russia'});
   game.units=[];game.covers=[];game.state.time=1;
   game.state.support.points[game.coalition?1:0]=400;
   const z=game.depth/2,owner=game.coalition?'Russia':undefined;
   assert.ok(game.requestSupport(0,'armor',{x:1800,z},owner).ok);
   const car=armor(game,0)[0];
   if(car.persistentArmor){car.deploymentComplete=true;car.phase='roaming';}
   car.x=500;
   if(boost)assert.ok(game.requestSupport(0,'missile',undefined,owner).ok);
   updateTacticalSupport(game,.2);
   return car.x-500;
  };
  const normal=measure(false),boost=measure(true);
  assert.ok(Math.abs(boost/normal-1.10)<1e-8,mode);
 }
});

test('persistent IFVs follow Armor Conflict commands along terrain-safe paths without exiting',()=>{
 const game=makeGame({leftFaction:'Europe',playerTeam:0});
 game.covers=[];game.units=[];game.state.support.points[0]=160;
 const x=2200,z=game.depth/2,leader=game.spawnUnit(0,{x:x+110,z,weapon:'AK'});
 const enemy=game.spawnUnit(1,{x:x+1300,z,weapon:'AK'});
 game.control(leader);
 assert.ok(game.requestSupport(0,'armor',{x,z}).ok);
 const pair=armor(game,0);
 pair.forEach((car,i)=>Object.assign(car,{x:x-140,z:z-130+i*260,deploymentComplete:true,phase:'roaming'}));
 const drive=(seconds)=>{for(let i=0;i<Math.round(seconds*60);i++){game.state.time+=1/60;updateTacticalSupport(game,1/60);}};
 assert.equal(game.issueOrder(leader,'follow'),2);
 assert.ok(pair.every(car=>car.order?.leaderId===leader.id));
 const before=pair.map(car=>car.x);
 leader.x+=520;
 drive(1);
 assert.ok(pair.every((car,i)=>car.x>before[i]+100));
 assert.equal(game.issueOrder(leader,'retreat'),2);
 const front=pair.map(car=>car.x);
 drive(.12);
 assert.ok(pair.every((car,i)=>car.x>front[i]),'the vehicles brake before reversing');
 drive(2);
 assert.ok(pair.every((car,i)=>car.x<front[i]-100));
 drive(9);
 assert.ok(pair.every(car=>car.phase==='roaming'&&car.x>=car.radius&&armor(game,0).includes(car)));
 assert.ok(game.units.includes(enemy));
});

test('mixed armor formations spread across firing lanes even when all hulls start at one point',()=>{
 for(const faction of ['US','Russia','Europe','Pacific'])for(const team of [0,1]){
  const game=makeGame({leftFaction:faction,rightFaction:faction,seed:24700});
  Object.assign(game,{units:[],supports:[],covers:[],vehicles:[],supplyStations:[],playerId:null});
  const x=game.width*(team?.68:.32),z=game.depth*.5;
  const tanks=[0,1].map(()=>game.spawnUnit(team,{kind:'tank',x,z,targetX:x,targetZ:z}));
  for(const tank of tanks)resetTankRally(game,tank);
  game.state.support.points[team]=160;
  assert.equal(game.requestSupport(team,'armor',{x,z}).supportCount,2);
  const ifvs=armor(game,team);
  for(const vehicle of ifvs)Object.assign(vehicle,{x,z,deploymentComplete:true,phase:'roaming',entryVolleyRemaining:0});
  game.spawnUnit(1-team,{kind:'tank',x:x+(team?-2000:2000),z});
  for(let i=0;i<600;i++){
   game.state.time+=1/60;
   for(const tank of tanks)updateTank(game,tank,1/60);
   updateTacticalSupport(game,1/60);
   game.bullets.length=0;
  }
  const formation=[...tanks,...ifvs],depths=formation.map(vehicle=>vehicle.z);
  const gaps=formation.flatMap((a,i)=>formation.slice(i+1).map(b=>distance(a,b)));
  const side=faction+' team '+team;
  assert.ok(Math.max(...depths)-Math.min(...depths)>400,side);
  assert.ok(Math.min(...gaps)>120,side);
  assert.ok(formation.every(vehicle=>vehicle.cannonShots>0),side);
 }
});
