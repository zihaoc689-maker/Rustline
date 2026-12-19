import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {SUPPORTS,SUPPORT_AI_RULES,TANK_LIMIT,tankSupportCount,deployPendingSupport,updateSupportCommander} from '../tactical-support.js';
import {TANK_RALLY_RULES,TANK_RULES,tankStationRepairRadius,updateTank} from '../tank-support.js';
import {WEAPONS} from '../arsenal.js';
import {BULLET_SPEEDS} from '../ballistics.js';
import {updateFieldSupport} from '../field-support.js';
import {VEHICLE_PASSIVE_RULES} from '../faction-support.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';
import {currentVehicleAim,tankBoreGeometry,VEHICLE_AIM_RULES} from '../vehicle-aim.js';
import {referenceGroundBore} from '../reference-vehicle-layout.js';

const make=(config={})=>new Game({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1112,...config});
function scene(config){
 const g=make(config);g.units=[];g.covers=[];g.vehicles=[];g.playerId=null;g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;
 const tank=g.spawnUnit(0,{kind:'tank',x:700,z:570,targetX:700,targetZ:570}),far=g.spawnUnit(1,{x:1500,z:570}),near=g.spawnUnit(1,{x:950,z:800});
 for(const u of [far,near])Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});
 g.control(tank);return {g,tank,far,near};
}
function ticks(g,n,input={}){for(let i=0;i<n;i++)g.tick(1/60,input);}

test('retained tactical supports keep their current prices and exact cooldown boundaries',()=>{
 for(const [mode,kind,cost,cd] of [['Battle','missile',80,25],['Battle','armor',160,55],['ArmorConflict','armor',160,35]]){
  const g=make({mode});g.state.support.points[0]=1000;const target={x:1300,z:570};assert.equal(SUPPORTS[kind].cost,cost);
  assert.equal(g.requestSupport(0,kind,target).ok,true);g.state.time=cd-.001;assert.equal(g.requestSupport(0,kind,target).ok,false);assert.equal(g.state.support.points[0],1000-cost);
  g.state.time=cd;assert.equal(g.requestSupport(0,kind,target).ok,true);assert.equal(g.state.support.points[0],1000-2*cost);
 }
});

test('tank purchases validate location and funds, reserve one team slot and deploy only at a real vacancy',()=>{
 const g=make();g.state.support.points=[1000,1000];assert.equal(TANK_LIMIT,1);assert.equal(g.requestSupport(0,'tank',{}).ok,false);assert.equal(g.state.support.points[0],1000);
 assert.equal(g.requestSupport(0,'tank',{x:1400,z:900}).ok,true);assert.equal(g.state.support.points[0],500);assert.equal(g.state.support.readyAt[0].tank,90);assert.equal(tankSupportCount(g,0),1);assert.equal(tankSupportCount(g,1),0);
 while(g.units.filter(u=>u.team===0&&u.hp>0).length<36)g.spawnUnit(0);
 g.state.time=2.99;deployPendingSupport(g);assert.equal(g.units.some(u=>u.kind==='tank'),false);g.state.time=3;deployPendingSupport(g);assert.equal(g.units.some(u=>u.kind==='tank'),false);
 const casualty=g.units.find(u=>u.team===0);g.killUnit(casualty,{team:1});deployPendingSupport(g);const tank=g.units.find(u=>u.kind==='tank');
 assert.ok(tank);assert.equal(g.units.filter(u=>u.team===0&&u.hp>0).length,36);assert.deepEqual(tank.deployTarget,{x:1400,z:900});assert.equal(tank.faction,'US');assert.equal(tank.hp,5000);assert.equal(tankSupportCount(g,0),1);
 g.state.time=100;const points=g.state.support.points[0];assert.equal(g.requestSupport(0,'tank',{x:1300,z:570}).ok,false);assert.equal(g.state.support.points[0],points,'the live tank prevents another debit even after cooldown');
 g.killUnit(tank,{team:1});assert.equal(tankSupportCount(g,0),0);assert.equal(g.requestSupport(0,'tank',{x:1300,z:570}).ok,true);
});

test('Armor Conflict reserves three tank slots per side and reopens a destroyed tank slot after cooldown',()=>{
 const g=make({mode:'ArmorConflict'}),target={x:1400,z:650},teams=[0,1];
 g.state.support.points=[3000,3000];
 const deployed=team=>g.units.filter(u=>u.kind==='tank'&&u.team===team&&u.hp>0);
 const call=team=>g.requestSupport(team,'tank',target);
 for(const team of teams){
  assert.equal(tankSupportCount(g,team),2);
  assert.equal(call(team).ok,true);
  assert.equal(tankSupportCount(g,team),3);
  assert.equal(deployed(team).length,2);
 }
 g.state.time=3;deployPendingSupport(g);
 for(const team of teams)assert.equal(deployed(team).length,3);
 g.state.time=59.99;
 for(const team of teams)assert.match(call(team).reason,/冷却/);
 g.state.time=60;
 const balance=[...g.state.support.points];
 for(const team of teams)assert.match(call(team).reason,/3 辆上限/);
 assert.deepEqual(g.state.support.points,balance);
 g.killUnit(deployed(0)[0],{team:1});
 assert.equal(call(0).ok,true);
 assert.equal(tankSupportCount(g,0),3);
 assert.equal(tankSupportCount(g,1),3);
 assert.match(call(1).reason,/3 辆上限/);
});

test('left fire triggers main and coax together while the roof gun independently engages another target',()=>{
 const {g,tank,far,near}=scene();const aim={x:far.x,z:far.z};tank.remote.cooldown=15/60;ticks(g,14,{aim});ticks(g,1,{fire:true,aim});
 assert.equal(tank.cannonShots,1);assert.equal(tank.coaxShots,1);assert.equal(tank.remoteShots,1);
 const axis=a=>{const dx=a.aimX-a.x,dz=a.aimZ-a.z,d=Math.hypot(dx,dz);return [dx/d,dz/d];};assert.deepEqual(axis(tank.cannon),axis(tank.coax));
 const target=infantryFiringPoint(g,tank.remote,near)??near;assert.deepEqual([tank.remote.aimX,tank.remote.aimZ],[target.x,target.z]);
 assert.deepEqual(new Set(g.bullets.map(b=>b.weapon)),new Set(['AbramsCannon','AbramsCoax','AbramsRemote']));assert.equal(g.events.filter(e=>e.type==='shot'&&e.weapon.startsWith('Abrams')).length,3);
 const main=tank.cannonShots,coax=tank.coaxShots,roof=tank.remoteShots;ticks(g,30,{fire:true,aim});assert.equal(tank.cannonShots,main);assert.ok(tank.coaxShots>coax&&tank.remoteShots>roof);
 ticks(g,180,{fire:true,aim});assert.ok(tank.cannonShots>main);const counts=[tank.cannonShots,tank.coaxShots,tank.remoteShots];ticks(g,30,{aim});assert.equal(tank.cannonShots,counts[0]);assert.equal(tank.coaxShots,counts[1]);assert.ok(tank.remoteShots>counts[2],'releasing left fire leaves the roof sentry running');
});

test('each tank cannon shot issues seven independent muzzle puffs that all expire within three active seconds',()=>{
 for(const [faction,direction] of [['US',1],['Russia',-1],['Europe',1],['Pacific',-1]]){
  const {g,tank,far}=scene({leftFaction:faction});
  Object.assign(far,{x:g.width-1200,z:g.depth-150});
  g.units=[tank,far];
  // Exercise a depleted-uranium round through the same firing path.
  if(faction==='US')tank.cannon.shotSequence=3;
  const x=direction<0?1300:700;
  Object.assign(tank,{x,z:570,deployTarget:{x,z:570}});
  g.state.time=10;
  updateTank(g,tank,1/60,{fire:true,aim:{x:x+direction*600,z:tank.z+75}});
  const shell=g.bullets.find(b=>b.weapon==='AbramsCannon'),smoke=g.effects.filter(e=>e.type==='tankMuzzleSmoke');
  assert.ok(shell,faction);
  if(faction==='US')assert.equal(shell.penetrating,true);
  assert.equal(smoke.length,1,faction);
  const [cloud]=smoke,{muzzle,axis}=shell.tankBore;
  assert.deepEqual({x:cloud.x,z:cloud.z,h:cloud.h},muzzle,faction);
  assert.deepEqual([cloud.dx,cloud.dz,cloud.sourceId],[axis.dx,axis.dz,shell.id],faction);
  assert.equal(cloud.life,3);
  assert.equal(cloud.duration,3);
  const flash=g.effects.find(e=>e.type==='cannonMuzzle'&&e.sourceId===tank.id);
  assert.equal(flash.life,.38);
  assert.equal(flash.duration,.38);
  assert.equal(flash.tankBore,shell.tankBore);

  g.state.paused=true;
  g.step(.25,{});
  assert.equal(cloud.life,3);
  g.state.paused=false;
  for(let i=1;i<7;i++){
   tank.x-=direction*35;
   g.step(.09,{aim:{x:tank.x+direction*560,z:tank.z-80}});
   const puffs=g.effects.filter(e=>e.type==='tankMuzzleSmoke'&&e.sourceId===shell.id);
   assert.equal(puffs.length,i+1,`${faction} puff ${i}`);
   const axis=currentVehicleAim(tank.cannon,{x:tank.aimX,z:tank.aimZ});
   const bore=tank.referenceGroundModel?
    referenceGroundBore(tank,tank.referenceGroundModel,'cannon',axis,g.time,VEHICLE_AIM_RULES.DEPTH_SCALE):
    tankBoreGeometry(tank,tank.supportFaction,axis);
   const latest=puffs.at(-1);
   assert.deepEqual({x:latest.x,z:latest.z,h:latest.h},bore.cannon);
   assert.notEqual(latest.x,cloud.x);
   assert.equal(latest.puffIndex,i);
   assert.ok(Math.abs(latest.life-(3-i*.09))<1e-8);
   assert.deepEqual({x:cloud.x,z:cloud.z,h:cloud.h},muzzle);
  }
  assert.equal(tank.muzzleSmokeBursts,undefined);
  g.state.winner=0;
  tank.x+=250;
  tank.z+=100;
  g.step(2.335,{});
  assert.deepEqual({x:cloud.x,z:cloud.z,h:cloud.h},muzzle);
  assert.ok(Math.abs(cloud.life-.125)<1e-8);
  g.step(.125001,{});
  assert.ok(!g.effects.some(e=>e.type==='tankMuzzleSmoke'));
 }
});

test('vehicle rounds start at three physical mounts, travel with real velocity and do not damage allies',()=>{
 const {g,tank,far}=scene();const ally=g.spawnUnit(0,{x:1300,z:570}),hp=ally.hp;tank.remote.cooldown=15/60;ticks(g,14,{aim:far});ticks(g,1,{fire:true,aim:far});
 for(const [slot,forward,height]of [['cannon',260,66],['coax',150,66],['remote',95,108]]){
  const actor=tank[slot],shot=g.bullets.find(b=>b.weapon===actor.weapon);assert.ok(shot);assert.equal(actor.muzzleForward,forward);assert.equal(actor.muzzleHeight,height);assert.equal(shot.speed,BULLET_SPEEDS[actor.weapon]);assert.ok(shot.distance>0,'the fixed update advances the projectile');assert.ok(shot.speed>0);
 }
 g.updateBullets(2);assert.equal(ally.hp,hp);assert.equal(tank.hp,5000);assert.ok(g.effects.some(e=>e.type==='cannonExplosion'));
});

test('tank armor reduces bullet and blast damage, resists melee and never enters the infantry rescue state',()=>{
 const {g,tank,far}=scene();tank.invulnerable=false;assert.ok(Math.abs(g.hit(tank,100,{attacker:far})-22.4)<1e-7);assert.ok(Math.abs(tank.hp-(tank.maxHp-22.4))<1e-7);
 assert.equal(g.hit(tank,100,{attacker:far,kind:'blast',knockback:1}),40);assert.equal(g.hit(tank,100,{attacker:far,kind:'melee',knockback:1}),0);assert.equal(tank.h,0);assert.deepEqual(tank.velocity,{x:0,z:0,h:0});
 assert.equal(g.downUnit(tank,far),false);assert.notEqual(tank.state,'wounded');const ally=g.spawnUnit(0);assert.equal(g.hit(tank,100,{attacker:ally}),0);
 tank.hp=5;g.hit(tank,1,{attacker:far});assert.notEqual(tank.state,'wounded');const before=g.state.support.points[1];g.hit(tank,1000,{attacker:far});assert.equal(tank.state,'death');assert.equal(tank.hp,0);assert.equal(g.state.support.points[1],before+200);
 g.hit(tank,1000,{attacker:far});g.killUnit(tank,far);assert.equal(g.state.support.points[1],before+200,'a destroyed hull awards only one confirmed kill');
});

test('taking control preserves tank armor and excludes infantry healing, armory, PK and grenade actions',()=>{
 const {g,tank}=scene();assert.equal(tank.maxHp,5000);g.spectate();assert.equal(g.takeControl(tank.id),true);assert.equal(tank.maxHp,5000);assert.equal(tank.grenades,0);assert.equal(tank.medkits,0);assert.equal(tank.deploymentComplete,true);
 const station=g.supplyStations.find(s=>s.team===0);tank.x=station.x;tank.z=station.z;tank.hp=3000;assert.deepEqual(g.supplyWeapons(tank),[]);assert.equal(g.changeWeaponAtSupply(tank,'AK'),false);assert.equal(g.beginHeal(tank),false);assert.equal(g.interact(tank),false);assert.equal(g.requestReload(tank),false);assert.equal(g.throwGrenade(tank,{x:1000,z:570}),false);assert.equal(g.melee(tank),false);
 g.equip(tank,'AK');assert.equal(tank.weapon,'AbramsCannon');updateFieldSupport(g);assert.ok(!tank.garrisonRole);
 const infantry=g.spawnUnit(0,{x:500,z:500});assert.equal(g.issueOrder(tank,'charge'),1);assert.equal(infantry.order.leaderId,tank.id);
 assert.equal(g.takeControl(infantry.id),true);assert.equal(tank.player,false);assert.equal(g.player,infantry);
});

test('active matches repair tanks within 540 in Armor Conflict and 420 in other modes',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const {g,tank}=scene({mode});
  const own=g.supplyStations.find(s=>s.team===tank.team&&(!g.coalition||s.ownerFaction===tank.ownerFaction));
  const other=g.supplyStations.find(s=>s.team!==own.team||g.coalition&&s.ownerFaction!==own.ownerFaction);
  const radius=mode==='ArmorConflict'?540:420;
  tank.hp=3000;
  Object.assign(tank,{x:other.x,z:other.z});ticks(g,60);assert.equal(tank.hp,3000);
  Object.assign(tank,{x:own.x+radius+1,z:own.z});ticks(g,60);assert.equal(tank.hp,3000);assert.equal(tank.repairing,false);
  Object.assign(tank,{x:own.x+radius,z:own.z});ticks(g,60);assert.equal(tank.hp,3300);assert.equal(tank.repairing,true);
  g.state.paused=true;ticks(g,60);assert.equal(tank.hp,3300);
  g.state.paused=false;g.spectate();tank.deploymentComplete=true;tank.hp=tank.maxHp-10;
  ticks(g,60);assert.equal(tank.hp,tank.maxHp);assert.equal(tank.repairing,false);
  g.killUnit(tank,{team:1});ticks(g,60);assert.equal(tank.hp,0);
 }
});

test('AI tanks reverse around terrain and fire during their withdrawal and forward return',()=>{
 for(const team of [0,1]){
  const g=make({playerTeam:-1});g.units=[];g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];
  const station=g.supplyStations.find(s=>s.team===team),direction=team===0?1:-1;
  const front={x:station.x+direction*830,z:station.z},target={x:front.x+direction*480,z:front.z};
  const tank=g.spawnUnit(team,{...front,kind:'tank',targetX:front.x,targetZ:front.z});tank.deploymentComplete=true;
  const enemy=g.spawnUnit(1-team,{...target,weapon:'AK'});
  Object.assign(enemy,{hp:10000,maxHp:10000,invulnerable:true,cooldown:Infinity,action:{type:'hold',targetId:enemy.id},actionTime:Infinity});
  g.covers=[{id:'repair-wall',x:station.x+direction*520,z:station.z,w:100,d:160,terrainSolid:true}];
  tank.hp=tank.maxHp*TANK_RULES.REPAIR_RETREAT_FRACTION;ticks(g,1);assert.equal(tank.repairRoute,undefined);assert.equal(tank.x,front.x);
  tank.hp=tank.maxHp*TANK_RULES.REPAIR_RETREAT_FRACTION-1;tank.cannon.cooldown=tank.coax.cooldown=0;const startTrack=tank.trackDistance;
  ticks(g,1);assert.equal(tank.repairRoute.phase,'withdraw');assert.deepEqual(tank.repairRoute.front,front);
  assert.equal(tank.direction,direction);assert.equal(tank.movementDirection,-direction);assert.ok(tank.trackDistance<startTrack);
  let stoppedForRepair=false,returnedFull=false,detoured=false;
  const fired={withdraw:{cannon:false,coax:false},return:{cannon:false,coax:false}};
  for(let step=0;step<2400&&tank.repairRoute;step++){
   const {x,z,hp,trackDistance,cannonShots,coaxShots,driveVelocityX=0,driveVelocityZ=0}=tank;
   ticks(g,1);detoured||=Math.abs(tank.z-front.z)>80;
   const phase=tank.repairRoute?.phase;
   if(phase&&tank.moving){
    const scale=phase==='withdraw'?-1:1,travel=Math.hypot(tank.x-x,tank.z-z);
    assert.equal(tank.direction,direction);assert.equal(tank.movementDirection,direction*scale);
    assert.ok(Math.abs(tank.trackDistance-trackDistance-scale*travel)<1e-7);
    const normal=TANK_RULES.SPEED*(tank.supportFaction==='us'&&hp<tank.maxHp*.30?1.25:1);
    const speed=Math.max(normal,Math.hypot(driveVelocityX,driveVelocityZ));
    assert.ok(travel>0&&travel<=speed/60+1e-7);
    fired[phase].cannon||=tank.cannonShots>cannonShots;fired[phase].coax||=tank.coaxShots>coaxShots;
   }
   if(tank.repairing&&!tank.moving){
    stoppedForRepair=true;assert.ok(Math.hypot(tank.x-station.x,tank.z-station.z)<=TANK_RULES.REPAIR_RADIUS);assert.equal(phase,'withdraw');
    assert.equal(tank.movementDirection,0);assert.equal(tank.trackDistance,trackDistance);
    if(tank.hp<tank.maxHp*TANK_RULES.REPAIR_FIRE_FRACTION){
     assert.equal(tank.cannonShots,cannonShots);assert.equal(tank.coaxShots,coaxShots);
    }
   }
   if(phase==='return'){
    assert.equal(tank.hp,5000);returnedFull=true;
   }
  }
  assert.ok(stoppedForRepair&&returnedFull&&detoured);assert.deepEqual(fired,{withdraw:{cannon:true,coax:true},return:{cannon:true,coax:true}});
  assert.equal(tank.repairRoute,null);assert.ok(Math.hypot(tank.x-front.x,tank.z-front.z)<=25);
  const shots=tank.cannonShots;ticks(g,200);assert.ok(tank.cannonShots>shots);
 }
});

test('tanks advance, pull back, and regroup within their rally radius in both modes while manual control takes priority',()=>{
 for(const [mode,team] of [['Battle',0],['Battle',1],['Monster',0]]){
  const g=make({mode,playerFaction:'US'});g.units=[];g.covers=[];g.supports=[];
  const anchor={x:g.width*.42,z:g.depth/2},forward=team===0?1:-1;
  const tank=g.spawnUnit(team,{kind:'tank',x:anchor.x-350*forward,z:anchor.z,targetX:anchor.x,targetZ:anchor.z});
  const startingGap=mode==='Monster'?410:240;
  const enemy=g.spawnUnit(1-team,{kind:mode==='Monster'?'monster':'human',x:anchor.x+startingGap*forward,z:anchor.z});
  const offset=()=>forward*(tank.x-anchor.x);
  const advance=(seconds,input=null)=>{
   for(let step=0;step<seconds*60;step++){
    g.state.time+=1/60;
    updateTank(g,tank,1/60,input);
    if(tank.rally)assert.ok(Math.hypot(tank.x-anchor.x,tank.z-anchor.z)<=TANK_RALLY_RULES.RADIUS);
   }
  };
  advance(4);assert.equal(tank.deploymentComplete,true);assert.deepEqual(tank.rally.anchor,anchor);
  assert.ok(Math.abs(offset())<=TANK_RALLY_RULES.ARRIVAL_DISTANCE);
  if(mode==='Monster')enemy.x=anchor.x+240*forward;
  advance(4);assert.ok(offset()<-175);assert.ok(tank.cannonShots>0);
  enemy.x=anchor.x+1300*forward;
  advance(7);assert.ok(offset()>180);
  enemy.hp=0;
  advance(5);assert.ok(Math.abs(offset())<=20);
  assert.equal(g.control(tank),true);advance(1.3,{moveX:-forward});assert.ok(offset()<-85);
  assert.deepEqual(tank.deployTarget,anchor);
  const handoff={x:tank.x,z:tank.z};
  g.spectate();assert.deepEqual(tank.deployTarget,handoff);assert.deepEqual(tank.rally.anchor,handoff);
  advance(4);assert.deepEqual({x:tank.x,z:tank.z},handoff);
 }
});

function rallyCadenceScene(mode,faction){
 const g=make({mode,leftFaction:faction,playerFaction:faction});g.units=[];g.covers=[];g.supports=[];
 const anchor={x:g.width*.42,z:g.depth/2};
 const tank=g.spawnUnit(0,{kind:'tank',...anchor,targetX:anchor.x,targetZ:anchor.z,ownerFaction:faction});
 const enemy=g.spawnUnit(1,{kind:mode==='Monster'?'monster':'human',x:anchor.x+1300,z:anchor.z});
 const untilMovement=(moving,seconds)=>{
  for(let tick=0;tick<Math.ceil(seconds*60);tick++){
   const priorStillTime=tank.stationaryTime;
   g.state.time+=1/60;updateTank(g,tank,1/60);
   if(tank.moving===moving)return priorStillTime;
  }
  assert.fail(`Tank never ${moving?'started':'stopped'} moving in ${mode} (${faction})`);
 };
 return {g,tank,enemy,anchor,untilMovement};
}

test('Leopard 2 waits six stationary seconds between combat repositioning moves in both rally modes',()=>{
 const stillTime=TANK_RALLY_RULES.LEOPARD_STILL_SECONDS;
 assert.equal(stillTime,6);
 for(const mode of ['Battle','Monster'])for(const faction of ['US','Russia','Europe']){
  const {tank,enemy,anchor,untilMovement}=rallyCadenceScene(mode,faction);
  const first=untilMovement(true,stillTime+2);
  untilMovement(false,5);
  const stoppedX=tank.x;
  assert.ok(stoppedX>anchor.x+180);
  enemy.x=stoppedX+(mode==='Monster'?410:190);
  const second=untilMovement(true,stillTime+2);
  assert.ok(tank.x<stoppedX);
  if(faction==='Europe')assert.ok(first>=stillTime&&second>=stillTime);
  else assert.ok(first<stillTime&&second<stillTime);
 }
});

test('Leopard 2 promptly regroups when the last enemy disappears',()=>{
 const {g,tank,enemy,anchor,untilMovement}=rallyCadenceScene('Battle','Europe');
 untilMovement(true,TANK_RALLY_RULES.LEOPARD_STILL_SECONDS+2);untilMovement(false,5);
 const formerX=tank.x,clearedAt=g.time;
 enemy.hp=0;
 untilMovement(true,TANK_RALLY_RULES.REPLAN_SECONDS+2/60);
 assert.ok(tank.x<formerX);
 assert.ok(g.time-clearedAt<TANK_RALLY_RULES.LEOPARD_STILL_SECONDS);
 untilMovement(false,5);
 assert.ok(Math.hypot(tank.x-anchor.x,tank.z-anchor.z)<=20);
});

test('Armor Conflict reinforcements reach the entry point, then advance past the original rally radius on either side',()=>{
 for(const team of [0,1]){
  const g=make({mode:'ArmorConflict',playerTeam:team});
  g.units=[];g.covers=[];g.supports=[];g.supplyStations=[];
  const mirror=x=>team?g.width-x:x,requested={x:mirror(950),z:650},direction=team?-1:1;
  g.state.support.points[team]=500;
  assert.equal(g.requestSupport(team,'tank',requested).supportCount,2);
  g.state.time=3;deployPendingSupport(g);
  const tank=g.units.find(u=>u.kind==='tank');
  const anchor={...tank.deployTarget};
  const wall={id:'independent-tank-route',x:mirror(1510),z:anchor.z,w:150,d:300,h:140,terrainSolid:true};
  g.covers=[wall];
  const enemy=g.spawnUnit(1-team,{x:mirror(3100),z:anchor.z});
  const step=input=>{g.state.time+=1/60;updateTank(g,tank,1/60,input);};
  for(let i=0;i<12*60&&!tank.deploymentComplete;i++)step();
  assert.equal(tank.deploymentComplete,true);assert.equal(tank.rally,null);
  assert.ok(Math.hypot(tank.x-anchor.x,tank.z-anchor.z)<=TANK_RALLY_RULES.ARRIVAL_DISTANCE);
  let detoured=false;
  for(let i=0;i<28*60;i++){
   step();
   if(Math.abs(tank.x-wall.x)<=wall.w/2+tank.radius)detoured=true;
   assert.ok(Math.abs(tank.x-wall.x)>=wall.w/2+tank.radius-.01||Math.abs(tank.z-wall.z)>=wall.d/2+tank.radius-.01);
  }
  assert.ok(detoured&&(tank.x-anchor.x)*direction>2*TANK_RALLY_RULES.RADIUS);
  assert.ok(tank.cannonShots>0);assert.deepEqual(tank.deployTarget,anchor);
  assert.equal(g.control(tank),true);
  for(let i=0;i<60;i++)step({moveX:-direction});
  const handoff={x:tank.x,z:tank.z};
  g.spectate();
  assert.equal(tank.rally,null);assert.deepEqual(tank.deployTarget,anchor);assert.deepEqual(tank.roam.path,[]);
  enemy.x=mirror(3800);
  for(let i=0;i<22*60;i++)step();
  assert.ok((tank.x-handoff.x)*direction>TANK_RALLY_RULES.RADIUS);
  g.killUnit(enemy);
  const stopped={x:tank.x,z:tank.z};
  for(let i=0;i<240;i++)step();
  assert.deepEqual({x:tank.x,z:tank.z},stopped);
 }
});

test('a roaming tank resumes autonomous movement after repair instead of recreating a rally point',()=>{
 const g=make({mode:'ArmorConflict',playerTeam:0});
 g.units=[];g.covers=[];g.supports=[];
 const station={x:500,z:650,team:0};g.supplyStations=[station];
 const tank=g.spawnUnit(0,{kind:'tank',x:1450,z:650,targetX:1450,targetZ:650});
 g.control(tank);g.spectate();
 tank.hp=tank.maxHp*.25;
 const step=()=>{g.state.time+=1/60;updateTank(g,tank,1/60);};
 for(let i=0;i<45*60&&tank.hp<tank.maxHp;i++)step();
 step();
 const repaired={x:tank.x,z:tank.z};
 assert.ok(Math.hypot(tank.x-station.x,tank.z-station.z)<=tankStationRepairRadius(g));
 assert.equal(tank.repairRoute,null);assert.equal(tank.rally,null);
 for(let i=0;i<240;i++)step();
 assert.deepEqual({x:tank.x,z:tank.z},repaired);
 g.spawnUnit(1,{x:2800,z:650});
 for(let i=0;i<16*60;i++)step();
 assert.ok(tank.x>repaired.x+TANK_RALLY_RULES.RADIUS);
 assert.equal(tank.rally,null);
});

test('switching away from a tank during pause resets its rally and sends later repair returns there',()=>{
 const {g,tank,far}=scene(),station=g.supplyStations.find(s=>s.team===tank.team);
 const handoff={x:station.x+780,z:station.z+105},old={...tank.deployTarget};
 Object.assign(tank,{...handoff,hp:1250,repairRoute:{phase:'return',front:old},navGoal:old,navPath:[old]});
 g.state.paused=true;
 assert.equal(g.takeControl(tank.id),true);
 assert.equal(g.takeControl(far.id),false);
 assert.deepEqual(tank.deployTarget,old);
 const infantry=g.spawnUnit(0,{x:handoff.x,z:handoff.z+85});
 assert.equal(g.takeControl(infantry.id),true);
 assert.equal(g.player,infantry);assert.equal(tank.player,false);
 assert.deepEqual(tank.deployTarget,handoff);assert.deepEqual(tank.rally.anchor,handoff);
 assert.deepEqual(tank.rally.path,[]);assert.equal(tank.navGoal,null);assert.deepEqual(tank.navPath,[]);assert.equal(tank.repairRoute,null);
 g.state.paused=false;
 const advance=()=>{g.state.time+=1/60;updateTank(g,tank,1/60);};
 advance();
 assert.equal(tank.repairRoute.phase,'withdraw');assert.deepEqual(tank.repairRoute.front,handoff);
 for(let step=0;step<2300&&tank.repairRoute;step++)advance();
 assert.equal(tank.hp,tank.maxHp);assert.equal(tank.repairRoute,null);
 assert.ok(Math.hypot(tank.x-handoff.x,tank.z-handoff.z)<=TANK_RALLY_RULES.ARRIVAL_DISTANCE);
 assert.deepEqual(tank.rally.anchor,handoff);
});

test('a tank rally selected inside an obstacle resolves to a walkable anchor and keeps the requested point',()=>{
 const g=make();g.units=[];g.supports=[];
 const selected={x:1600,z:500},wall={...selected,id:'rally-wall',terrainSolid:true,w:120,d:100};
 g.covers=[wall];
 const tank=g.spawnUnit(0,{kind:'tank',x:1150,z:selected.z,targetX:selected.x,targetZ:selected.z});
 for(let step=0;step<360;step++){
  g.state.time+=1/60;updateTank(g,tank,1/60);
 }
 assert.ok(tank.deploymentComplete);assert.deepEqual(tank.deployTarget,selected);
 assert.notDeepEqual(tank.rally.anchor,selected);
 assert.ok(Math.abs(tank.rally.anchor.x-wall.x)>=wall.w/2+tank.radius||Math.abs(tank.rally.anchor.z-wall.z)>=wall.d/2+tank.radius);
 assert.ok(Math.hypot(tank.x-tank.rally.anchor.x,tank.z-tank.rally.anchor.z)<=TANK_RALLY_RULES.ARRIVAL_DISTANCE);
});

test('a parked AI tank resumes the main gun and coax at exactly 30 percent health and continues repairing',()=>{
 const {g,tank,far}=scene(),station=g.supplyStations.find(s=>s.team===tank.team);
 const front={x:station.x+700,z:station.z},healPerTick=25;
 const dt=healPerTick/(TANK_RULES.REPAIR_HP_PER_SECOND*VEHICLE_PASSIVE_RULES.abramsRepairMultiplier);
 g.units=[tank,far];
 Object.assign(far,{x:station.x+720,z:station.z});
 Object.assign(tank,{x:station.x,z:station.z,hp:tank.maxHp*.30-2*healPerTick,repairRoute:{phase:'withdraw',front},deploymentComplete:true});
 updateTank(g,tank,dt);
 assert.equal(tank.hp,1475);
 assert.deepEqual([tank.cannonShots,tank.coaxShots],[0,0]);
 assert.equal(tank.remoteShots,1);
 updateTank(g,tank,dt);
 assert.equal(tank.hp,1500);
 assert.deepEqual([tank.cannonShots,tank.coaxShots],[1,1]);
 assert.equal(tank.repairing,true);
 assert.equal(tank.repairRoute.phase,'withdraw');
 assert.equal(tank.movementDirection,0);
 assert.equal(tank.x,station.x);
});

test('withdrawal aligns a backward-facing tank once and manual input resets the autonomous route',()=>{
 const {g,tank,far}=scene(),station=g.supplyStations.find(s=>s.team===tank.team);
 g.units=[tank,far];
 const z=g.depth/2;
 g.supplyStations=[{...station,z}];
 Object.assign(tank,{x:station.x+800,z,direction:-1,hp:tank.maxHp*TANK_RULES.REPAIR_RETREAT_FRACTION-1,deploymentComplete:true});
 g.spectate();ticks(g,1);
 const x=tank.x;
 assert.equal(tank.direction,1);assert.equal(tank.movementDirection,-1);assert.equal(tank.repairRoute.phase,'withdraw');
 assert.ok(x<station.x+800);
 assert.ok(g.control(tank));tank.cannon.cooldown=tank.coax.cooldown=0;const main=tank.cannonShots,coax=tank.coaxShots;
 ticks(g,1,{moveX:1,fire:true,aim:{x:tank.x+500,z:tank.z}});
 assert.equal(tank.repairRoute,null);
 for(let i=0;i<120&&tank.x<=x;i++)ticks(g,1,{moveX:1});
 assert.equal(tank.movementDirection,1);assert.ok(tank.x>x);
 assert.ok(tank.cannonShots>main);assert.ok(tank.coaxShots>coax);
 g.spectate();const current={x:tank.x,z:tank.z};ticks(g,1);
 assert.deepEqual(tank.repairRoute.front,current);
 for(let i=0;i<180&&tank.x>=current.x;i++)ticks(g,1);
 assert.equal(tank.direction,1);assert.equal(tank.movementDirection,-1);
 assert.ok(tank.x<current.x);assert.ok(far.hp>0);
});

test('tank steering remains independent of aim, diagonal input stays normalized and Shift adds no gear',()=>{
 const a=scene(),b=scene(),c=scene();const aim={x:1800,z:570};ticks(a.g,30,{moveX:-1,fire:true,aim});ticks(b.g,30,{moveX:-1,moveZ:1,aim});ticks(c.g,30,{moveX:-1,run:true,keys:new Set(['ShiftLeft']),aim});
 assert.ok(a.tank.x<700);assert.equal(a.tank.direction,-1);assert.ok(a.tank.cannon.aimX>a.tank.x);assert.equal(a.tank.x,c.tank.x);assert.ok(Math.abs(Math.hypot(b.tank.x-700,b.tank.z-570)-Math.abs(a.tank.x-700))<1e-7);assert.equal(a.g.moveSpeed(a.tank),TANK_RULES.SPEED);
});

test('only Abrams accelerates below thirty percent, including manual driving and the AI repair withdrawal',()=>{
 const dt=1/60;
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const g=make({mode,leftFaction:'US',rightFaction:'Russia',playerFaction:'US'});
  g.units=[];g.covers=[];g.supplyStations=[{team:0,ownerFaction:'US',x:250,z:570}];
  const tank=g.spawnUnit(0,{kind:'tank',x:1200,z:570,targetX:1200,targetZ:570,ownerFaction:'US'});
  const speedWith=(hp,tractionSlowUntil=-Infinity)=>{
   tank.hp=hp;tank.tractionSlowUntil=tractionSlowUntil;
   for(let i=0;i<90;i++)updateTank(g,tank,dt,{moveX:1});
   return tank.driveVelocityX;
  };
  const boundary=tank.maxHp*.30;
  assert.ok(Math.abs(speedWith(boundary)-115.5)<1e-8);
  assert.ok(Math.abs(speedWith(boundary-1)-144.375)<1e-8);
  assert.ok(Math.abs(speedWith(boundary-1,g.time+1)-108.28125)<1e-8);
  tank.tractionSlowUntil=-Infinity;
  updateTank(g,tank,dt);
  assert.equal(tank.repairRoute.phase,'withdraw');
  for(let i=0;i<180&&tank.driveVelocityX>-144.375+1e-8;i++)updateTank(g,tank,dt);
  assert.equal(tank.movementDirection,-1);
  assert.ok(Math.abs(tank.driveVelocityX+144.375)<1e-8);
  const other=g.spawnUnit(0,{kind:'tank',x:1200,z:690,supportFaction:'ru'});
  other.hp=other.maxHp*.30-1;
  assert.equal(g.moveSpeed(other),115.5);
 }
});

test('T-90M low-health main gun fires after 2.4 seconds and preserves cooldown progress when health changes',()=>{
 const g=make({leftFaction:'Russia',rightFaction:'US'}),dt=1/60;
 g.units=[];g.covers=[];g.supplyStations=[{team:0,x:250,z:570}];
 const tank=g.spawnUnit(0,{kind:'tank',x:1200,z:570,targetX:1200,targetZ:570});
 const target=g.spawnUnit(1,{x:1950,z:570}),input={aim:target,fire:true};
 const step=(count=1,controls=input)=>{
  for(let i=0;i<count;i++){g.state.time+=dt;updateTank(g,tank,dt,controls);}
 };
 const boundary=tank.maxHp*.30;
 tank.hp=boundary;
 step();
 assert.equal(tank.cannon.shotInterval,3);
 assert.equal(tank.coax.shotInterval,1/WEAPONS.AbramsCoax.rate);
 tank.hp=boundary-1;
 step(143);
 assert.equal(tank.cannonShots,1);
 step();
 assert.equal(tank.cannonShots,2);
 assert.ok(Math.abs(tank.cannon.shotInterval-2.4)<1e-8);
 assert.equal(tank.coax.shotInterval,1/(WEAPONS.AbramsCoax.rate*1.25));
 tank.hp=boundary;
 step();
 assert.ok(Math.abs(tank.cannon.cooldown-(3-dt))<1e-8);
 step(178);
 assert.equal(tank.cannonShots,2);
 step();
 assert.equal(tank.cannonShots,3);
 assert.equal(tank.cannon.shotInterval,3);
 tank.hp=boundary-1;tank.lastArmorDamageAt=g.time;tank.cannon.cooldown=0;
 step(1,null);
 assert.equal(tank.repairRoute.phase,'withdraw');
 assert.equal(tank.cannonShots,4);
 assert.ok(Math.abs(tank.cannon.shotInterval-2.4)<1e-8);
 tank.x=g.supplyStations[0].x+200;
 step(1,null);
 assert.ok(tank.hp>=boundary);
 assert.ok(Math.abs(tank.cannon.cooldown-(3-dt))<1e-8);
 assert.equal(tank.cannonShots,4,'repair reaches the firing threshold without skipping the remaining cooldown');
});

test('a permanent tank survives long simulated time, pauses exactly, and does not play infantry victory animation',()=>{
 const {g,tank}=scene();tank.invulnerable=true;ticks(g,60*100);assert.ok(g.units.includes(tank)&&tank.hp===5000);assert.ok(!Number.isFinite(tank.life));
 const before={x:tank.x,z:tank.z,time:g.time,shots:tank.remoteShots};g.state.paused=true;ticks(g,60,{moveX:1,fire:true,aim:{x:1500,z:570}});assert.deepEqual({x:tank.x,z:tank.z,time:g.time,shots:tank.remoteShots},before);
 g.state.paused=false;g.finish(0);ticks(g,10);assert.equal(tank.anim,'idle');assert.equal(tank.remoteShots,before.shots);assert.ok(g.units.includes(tank));
});

test('enemy commanders buy the ultimate tank with their own points and wipe settlement precedes paid deployment',()=>{
 const g=make();for(const u of g.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0});g.state.support.points[1]=500;g.state.support.ai.plan[1]=SUPPORT_AI_RULES.PLAN.indexOf('tank');g.state.time=8;updateSupportCommander(g);
 assert.equal(g.state.support.points[1],0);assert.equal(g.state.support.spent[1],500);assert.ok(g.events.some(e=>e.type==='supportAI'&&e.team===1&&e.kind==='tank'));assert.equal(tankSupportCount(g,1),1);assert.equal(g.state.support.points[0],0);
 const wipe=make();wipe.state.support.points[0]=500;assert.equal(wipe.requestSupport(0,'tank',{x:1300,z:570}).ok,true);for(const u of wipe.units.filter(u=>u.team===0)){u.hp=0;u.state='death';}wipe.state.time=3;ticks(wipe,1);assert.equal(wipe.state.winner,1);assert.equal(wipe.units.some(u=>u.kind==='tank'),false);assert.equal(wipe.state.support.pending.length,0);
});
