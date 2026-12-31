import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {COALITION_ARMOR_ROUTE} from '../battle-rules.js';
import {factionSupportDefinition} from '../faction-support.js';
import {BRADLEY_ADVANCE_RULES,STEEL_FLOOD_RULES,SUPPORTS,armorSupportCount,deployPendingSupport,setAutomaticSupport,supportAccount,supportCooldownSeconds,tankSupportCount,tankSupportLimit,updateSupportCommander,updateTacticalSupport} from '../tactical-support.js';
import {SupportReadyNotices} from '../support-notices.js';
import {updateNuclearStrike} from '../nuclear-support.js';
import {updateTank} from '../tank-support.js';
import {segmentClear} from '../terrain-navigation.js';

const factions=['US','Russia','Europe'];
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
function scene(playerFaction='Russia',ultimateMode='faction'){
 const game=new Game({mode:'Monster',playerFaction,ultimateMode,seed:17419});
 game.units=[];game.covers=[];game.vehicles=[];game.events=[];
 return game;
}
const account=(g,faction)=>supportAccount(g,0,faction);
function fund(g,faction,points){
 g.state.support.points[account(g,faction).slot]=points;
}
function target(g,x,z,hp){
 const monster=g.spawnUnit(1,{kind:'monster',x,z});
 if(hp!==undefined)monster.hp=hp;
 return monster;
}
function advance(g,seconds){
 for(let remaining=seconds;remaining>1e-9;){
  const dt=Math.min(remaining,1/15);
  remaining-=dt;g.state.time+=dt;updateTacticalSupport(g,dt);
 }
}

function armorScenario(mode,faction,team=0){
 const g=new Game({mode,playerFaction:faction,leftFaction:team?'US':faction,rightFaction:team?faction:'US',seed:178});
 g.units=[];g.covers=[];g.vehicles=[];
 const owner=g.coalition?faction:undefined,z=g.depth/2;
 g.state.support.points[supportAccount(g,team,owner).slot]=160;
 assert.equal(g.requestSupport(team,'armor',{x:g.width/2,z},owner).ok,true);
 const vehicle=g.supports[0],dir=vehicle.direction;
 // Retained finite sorties exercise the original advance, stop, and reverse path.
 Object.assign(vehicle,{persistentArmor:false,phase:'advancing',life:2*Math.abs(vehicle.centerX-vehicle.entryX)/vehicle.travelSpeed+vehicle.stopRemaining});
 const step=dt=>{g.state.time+=dt;updateTacticalSupport(g,dt);};
 const ally=(x,depth=z)=>g.spawnUnit(team,{faction,x,z:depth});
 const enemy=(x,depth=z)=>{
  const unit=g.spawnUnit(1-team,{kind:g.coalition?'monster':'human',x,z:depth});
  unit.hp=unit.maxHp=100000;return unit;
 };
 return {g,vehicle,dir,z,step,ally,enemy};
}

test('Bradley, BMPT and CV90 interrupt an exposed approach once and fire with the tracks stopped',()=>{
 for(const [mode,faction,team] of [['Battle','US',0],['Battle','Europe',1],['Monster','Russia',0]]){
  const {g,vehicle,dir,z,step,enemy}=armorScenario(mode,faction,team),report=BRADLEY_ADVANCE_RULES;
  const x=team?g.width*.75:g.width*.25;
  step(Math.abs(x-vehicle.entryX)/vehicle.travelSpeed);
  const tracks=vehicle.trackDistance;
  for(let i=0;i<4;i++)enemy(x+dir*(380+i*27),z+(i-1.5)*35);
  step(.12);
  assert.equal(vehicle.phase,'advancing');assert.equal(vehicle.movementDirection,0);assert.equal(vehicle.advancePauseUsed,true);
  close(vehicle.x,x);close(vehicle.trackDistance,tracks);close(vehicle.advancePauseRemaining,report.PAUSE_SECONDS-.12);
  assert.ok(vehicle.cannonShots>0);
  assert.equal(vehicle.machineGun,undefined);assert.equal(vehicle.mgShots,0);
  const unspent=vehicle.advancePauseRemaining;
  g.state.paused=true;step(.5);close(vehicle.advancePauseRemaining,unspent);g.state.paused=false;
  step(unspent+.1);close(vehicle.x,x+dir*vehicle.travelSpeed*.1);close(vehicle.advancePauseRemaining,0);
  step(.1);assert.equal(vehicle.movementDirection,dir);close(vehicle.x,x+dir*vehicle.travelSpeed*.2);
 }
});

test('support IFVs extend their actual route after the nominal hold and fire both missiles on the extended reverse',()=>{
 for(const [mode,faction,team] of [['Battle','Europe',0],['Battle','Russia',1],['Monster','US',0]]){
  const {g,vehicle,dir,z,step,ally,enemy}=armorScenario(mode,faction,team),report=BRADLEY_ADVANCE_RULES;
  const x=vehicle.centerX,hold=vehicle.stopRemaining;
  const wall={id:'deep-wall',x:x+dir*245,z,w:120,d:135,h:120,type:'building',terrainSolid:true,blocksProjectiles:true};
  g.covers=[wall];step(1/60);
  const route=vehicle.terrainRoute,initial=route.total;
  step((initial-route.progress)/vehicle.travelSpeed);assert.equal(vehicle.phase,'holding');close(vehicle.x,x);
  const arrived=g.time;
  for(const offset of [125,275,425])ally(x+dir*offset,z+235);
  enemy(x+dir*1100,z);
  step(hold-.01);assert.equal(vehicle.phase,'holding');close(vehicle.x,x);
  step(.01);assert.equal(vehicle.phase,'advancing');assert.equal(vehicle.deepAdvance,true);close(vehicle.deepGoalX,x+dir*report.DEEP_DISTANCE);
  assert.ok(route.total-initial>report.DEEP_DISTANCE);assert.ok(route.waypoints.some(p=>Math.abs(p.z-z)>80));
  const extension=route.waypoints.findIndex(p=>p.x===x&&p.z===z);
  const path=route.waypoints.slice(extension);
  assert.ok(path.slice(1).every((point,i)=>segmentClear(path[i],point,[wall],80)));
  assert.ok(path.every(point=>(point.x-x)*dir<=report.DEEP_DISTANCE+1e-8));
  step((route.total-route.progress)/vehicle.travelSpeed);close(vehicle.x,vehicle.deepGoalX);close(vehicle.z,z);
  assert.equal(vehicle.phase,'holding');close(vehicle.stopRemaining,report.DEEP_STOP_SECONDS);assert.equal(vehicle.missileShots,0);
  const deepArrival=g.time;
  step(report.DEEP_STOP_SECONDS+.7);assert.equal(vehicle.phase,'reversing');assert.equal(vehicle.movementDirection,-dir);
  const missiles=g.events.filter(e=>e.type==='missileLaunch'&&e.supportId===vehicle.id&&e.volley==='retreat');
  assert.equal(missiles.length,2);close(missiles[0].launchedAt,deepArrival+report.DEEP_STOP_SECONDS);close(missiles[1].launchedAt-missiles[0].launchedAt,.65);
  assert.ok(missiles[0].launchedAt>arrived+hold);assert.ok((missiles[0].x-x)*dir>0);
  step(route.progress/vehicle.travelSpeed);assert.equal(vehicle.phase,'finished');close(vehicle.x,vehicle.entryX);close(vehicle.trackDistance,0);
 }
});

test('a damaged or unsupported IFV reverses at the nominal stop instead of advancing into a crowded lane',()=>{
 for(const reason of ['health','pressure','unaccompanied','close threat','no threat']){
  const {vehicle,dir,step,ally,enemy}=armorScenario('Battle','US'),x=vehicle.centerX;
  step(Math.abs(x-vehicle.entryX)/vehicle.travelSpeed);assert.equal(vehicle.phase,'holding');
  if(reason!=='unaccompanied')for(const offset of [150,325])ally(x+dir*offset);
  if(reason!=='no threat')enemy(x+dir*(reason==='close threat'?450:1000));
  if(reason==='pressure')enemy(x+dir*1200);
  if(reason==='health')vehicle.hp=vehicle.maxHp*.44;
  step(vehicle.stopRemaining);assert.equal(vehicle.phase,'reversing',reason);close(vehicle.x,x);assert.equal(vehicle.deepAdvance,undefined);
 }
});

test('coalition armor deploys on its faction lane and stays available for the rest of the defense',()=>{
 assert.deepEqual(COALITION_ARMOR_ROUTE,{forwardFraction:.7,stopSeconds:10});
 for(const faction of factions){
  const g=new Game({mode:'Monster',playerFaction:faction,seed:17519});
  g.units=[];g.events=[];
  const deployment=g.coalitionBase(faction),point={x:g.width*.47,z:deployment.z};
  fund(g,faction,160);
  assert.equal(g.requestSupport(0,'armor',point,faction).ok,true);
  const vehicle=g.supports[0];
  assert.equal(vehicle.ownerFaction,faction);
  assert.equal(vehicle.phase,'deploying');
  assert.equal(vehicle.life,Infinity);
  assert.equal(vehicle.z,deployment.z);
  assert.deepEqual(vehicle.deployTarget,point);
  const card=factionSupportDefinition(g,0,'armor',SUPPORTS.armor,faction);
  assert.match(card.description,/接管/);
  if(faction==='US')assert.match(card.vehiclePassive.description,/^停车时.*主炮射速提高 15%/);

  advance(g,2);
  assert.equal(vehicle.deploymentComplete,true);
  assert.equal(vehicle.phase,'roaming');
  assert.ok(vehicle.x>0&&vehicle.x<point.x);
  assert.ok(g.canControl(vehicle));
  const entered=vehicle.x;
  advance(g,55);
  assert.ok(vehicle.x>entered&&vehicle.x<g.width);
  assert.ok(g.supports.includes(vehicle));
  assert.equal(vehicle.phase,'roaming');
  assert.equal(vehicle.missileShots,0);
 }
});

test('each allied faction earns and spends from its own balance with independent cooldowns',()=>{
 const g=scene(),point={x:3600,z:1450};
 assert.equal(account(g).faction,'Russia');
 assert.equal(supportAccount(g,1),null);
 assert.equal(supportAccount(g,0,'Monster'),null);
 for(const faction of factions){
  const unit=g.spawnUnit(0,{faction,x:600,z:1450});
  g.killUnit(target(g,3500,1350),unit);
  assert.equal(account(g,faction).earned,10);
  assert.equal(account(g,faction).points,10);
  assert.ok(g.events.some(e=>e.type==='supportPoints'&&e.ownerFaction===faction&&e.total===10));
 }
 fund(g,'US',80);fund(g,'Russia',100);
 assert.equal(g.requestSupport(0,'missile',point,'US').ok,true);
 assert.equal(g.requestSupport(0,'missile',point).ok,true);
 assert.equal(g.requestSupport(0,'missile',point,'Europe').ok,false);
 assert.equal(g.requestSupport(0,'missile',point,'Monster').ok,false);
 assert.equal(g.requestSupport(1,'missile',point,'Russia').ok,false);
 assert.deepEqual(factions.map(f=>account(g,f).readyAt.missile),[15,25,0]);
 assert.deepEqual(factions.map(f=>account(g,f).spent),[80,100,0]);
 assert.deepEqual(g.events.filter(e=>e.type==='supportCalled').map(e=>e.ownerFaction),['US','Russia']);
});

test('each faction has one tank slot including pending deployments and repairs only at its own supply station',()=>{
 const g=scene('Europe'),point={x:4200,z:1900};
 assert.equal(tankSupportLimit(g),1);
 for(const faction of factions){
  fund(g,faction,1000);
  assert.equal(g.requestSupport(0,'tank',point,faction).ok,true);
  assert.equal(tankSupportCount(g,0,faction),1);
  assert.equal(account(g,faction).pending.length,1);
  const bank=account(g,faction);
  bank.readyAt.tank=0;
  assert.match(g.requestSupport(0,'tank',point,faction).reason,/1 辆上限/);
  assert.equal(account(g,faction).points,500);
  bank.readyAt.tank=80;
 }
 g.state.time=3;deployPendingSupport(g);
 assert.equal(g.state.support.pending.length,0);
 const types={US:'us',Russia:'ru',Europe:'eu'};
 for(const faction of factions){
  const tank=g.units.find(u=>u.kind==='tank'&&u.ownerFaction===faction);
  assert.ok(tank);assert.equal(tank.supportFaction,types[faction]);
  assert.equal(tank.cannon.ownerFaction,faction);
  assert.equal(tank.z,g.coalitionBase(faction).z);
  const own=g.supplyStations.find(s=>s.ownerFaction===faction);
  const other=g.supplyStations.find(s=>s.ownerFaction!==faction);
  tank.hp=2000;Object.assign(tank,{x:other.x,z:other.z});updateTank(g,tank,.1,{});
  assert.equal(tank.hp,2000);
  Object.assign(tank,{x:own.x,z:own.z});updateTank(g,tank,1,{});
  assert.equal(tank.hp,faction==='US'?2300:2240);
 }
 g.state.time=79.999;
 assert.match(g.requestSupport(0,'tank',point).reason,/冷却/);
 g.state.time=80;
 for(const faction of factions){
  assert.match(g.requestSupport(0,'tank',point,faction).reason,/1 辆上限/);
  assert.equal(account(g,faction).points,500);
  assert.equal(tankSupportCount(g,0,faction),1);
  assert.equal(account(g,faction).pending.length,0);
 }
 const casualty=g.units.find(u=>u.kind==='tank'&&u.ownerFaction==='Europe');
 g.killUnit(casualty,{team:1});
 assert.equal(tankSupportCount(g,0),0);
 assert.equal(g.requestSupport(0,'tank',point).ok,true);
 assert.equal(tankSupportCount(g,0),1);
 assert.equal(account(g).pending.length,1);
});

test('paid support cooldowns and nuclear availability follow the current mode',()=>{
 const point={x:1500,z:700};
 const targets={missile:point,armor:point,tank:point,a10:{...point,width:1000,depth:550},incendiary:point,steelFlood:point};
 const cooldowns={Battle:[25,55,90,50,65,0,null],ArmorConflict:[25,35,60,50,65,0,120],Monster:[15,45,80,40,55,0,null]};
 for(const [mode,expected] of Object.entries(cooldowns)){
  const g=new Game({mode,leftFaction:'Europe',playerFaction:'Europe',playerTeam:0,ultimateMode:"classic",seed:176});
  const {slot}=supportAccount(g,0);
  g.state.support.points[slot]=20000;
  g.state.time=10;
  for(const [index,kind] of Object.keys(SUPPORTS).entries()){
   const seconds=expected[index];
   if(seconds===null){
    assert.equal(g.requestSupport(0,kind,targets[kind]).ok,false,kind);
    assert.ok(!Object.hasOwn(supportAccount(g,0).readyAt,kind));
    continue;
   }
   assert.equal(supportCooldownSeconds(g,kind),seconds);
   if(kind==='steelFlood')g.state.time=STEEL_FLOOD_RULES.OPENING_COOLDOWN_SECONDS;
   assert.equal(g.requestSupport(0,kind,targets[kind]).ok,true,kind);
   assert.equal(supportAccount(g,0).readyAt[kind],g.time+seconds,kind);
  }
  assert.equal(g.state.nuclearStrike?.remaining,10);
 }
});

test('paid support keeps its owner through direct fire, missile impact and faction-specific air formation',()=>{
 const g=scene('US'),first={x:3600,z:1450},second={x:4600,z:1450};
 const a=target(g,first.x,first.z,20),b=target(g,second.x,second.z,20);
 const friendly=g.spawnUnit(0,{faction:'Russia',weapon:'AK',x:first.x-300,z:first.z});
 const initialHP=friendly.hp;
 fund(g,'Russia',100);fund(g,'US',80);
 assert.equal(g.requestSupport(0,'missile',undefined,'Russia').effectKind,'allOutAttack');
 assert.equal(g.requestSupport(0,'missile',second,'US').ok,true);
 friendly.cooldown=0;g.random=()=>.5;
 assert.ok(g.fire(friendly,a));g.updateBullets(.5);
 advance(g,3);
 assert.equal(a.state,'death');assert.equal(b.state,'death');assert.equal(friendly.hp,initialHP);
 assert.deepEqual(factions.map(f=>account(g,f).earned),[10,10,0]);
 const plans=[
  ['US','us','A-10','F-4E',undefined],['Russia','ru','苏-25','Su-34','thermobaric'],
  ['Europe','eu','台风','Rafale','rafale-guided'],
 ];
 for(const [faction,skin,light,heavy,pattern] of plans){
  fund(g,faction,1000);
  assert.equal(g.requestSupport(0,'a10',{x:3700,z:1700,width:1400,depth:620},faction).ok,true);
  const air=g.supports.at(-1);
  assert.equal(air.ownerFaction,faction);
  assert.ok(air.planes.every(plane=>plane.supportFaction===skin));
  assert.ok(factionSupportDefinition(g,0,'a10',SUPPORTS.a10,faction).label.startsWith(light));
  const selection=faction==='Europe'?first:{areas:[first,second,{x:4200,z:2700}]};
  assert.equal(g.requestSupport(0,'incendiary',selection,faction).ok,true);
  const payload=g.supports.at(-1);assert.equal(payload.ownerFaction,faction);assert.equal(payload.planes[0].aircraft,heavy);assert.equal(payload.attackPattern,pattern);
  assert.equal(factionSupportDefinition(g,0,'incendiary',SUPPORTS.incendiary,faction).attackPattern,pattern);
 }
});

test('burn damage earns credit for the faction that launched it after the aircraft is gone',()=>{
 const g=scene('Europe'),areas=[{x:3600,z:1450},{x:4600,z:1450},{x:5100,z:2450}];
 const enemy=target(g,areas[0].x,areas[0].z,160);
 fund(g,'US',300);
 assert.equal(g.requestSupport(0,'incendiary',{areas},'US').ok,true);
 const support=g.supports[0],arrival=support.areas[0].impactAt;
 // The target survives ignition. Burn continues independently after deleting aircraft.
 advance(g,arrival+.02);
 assert.ok(enemy.hp>0&&enemy.hp<160);
 g.supports=[];advance(g,2);
 assert.equal(enemy.state,'death');
 assert.equal(account(g,'US').earned,10);assert.equal(account(g).earned,0);
});

test('released infantry and tank rounds retain their faction after the attacker is removed',()=>{
 const g=scene('US');g.random=()=>.5;
 const infantry=g.spawnUnit(0,{faction:'Europe',weapon:'M7',x:3000,z:1300});
 const tank=g.spawnUnit(0,{faction:'Russia',kind:'tank',x:3000,z:2200});
 const victims=[target(g,3650,1300,10),target(g,3500,2200,10)];
 const weapons=[infantry,tank.cannon];
 for(const [index,actor] of weapons.entries()){
  actor.cooldown=0;
  assert.ok(g.fire(actor,victims[index]));
 }
 assert.deepEqual(g.bullets.map(b=>b.ownerFaction),['Europe','Russia']);
 g.units=g.units.filter(u=>u.team===1);
 g.updateBullets(.5);
 assert.deepEqual(victims.map(u=>u.state),['death','death']);
 assert.deepEqual(factions.map(f=>account(g,f).earned),[0,10,10]);
});

test('other coalition commanders spend their own balances while the player controls their own automatic cards',()=>{
 const g=scene(),tracker=new SupportReadyNotices();
 target(g,1100,1600);g.covers=[];
 for(const faction of factions){g.spawnUnit(0,{faction,weapon:'AK',x:800,z:1600});fund(g,faction,faction==='Russia'?100:80);}
 assert.equal(setAutomaticSupport(g,0,'missile',true,'US'),false);
 assert.equal(setAutomaticSupport(g,0,'missile',true),true);
 g.state.time=10;updateSupportCommander(g);
 assert.deepEqual(factions.map(f=>account(g,f).points),[0,0,0]);
 assert.deepEqual(g.events.filter(e=>e.type==='supportAI').map(e=>e.ownerFaction),['US','Europe']);
 assert.deepEqual(g.events.filter(e=>e.type==='supportAutoCall').map(e=>e.ownerFaction),['Russia']);
 tracker.update(g,0,SUPPORTS);
 account(g,'US').readyAt.armor=11;account(g,'Russia').readyAt.tank=15;
 g.state.time=11;assert.deepEqual(tracker.update(g,0,SUPPORTS),[]);
 g.state.time=15;assert.deepEqual(tracker.update(g,0,SUPPORTS).map(n=>n.kind),['tank']);
});

test('all coalition commanders can order one tank and skip the tank card at their cap',()=>{
 const g=scene(),orders=()=>g.events.filter(e=>['supportAI','supportAutoCall'].includes(e.type)&&e.kind==='tank');
 target(g,4800,1500);
 for(const faction of factions){
  g.spawnUnit(0,{faction,x:800,z:1500});
  fund(g,faction,1000);
  g.state.support.ai.plan[account(g,faction).slot]=2;
 }
 g.state.support.autoEnabled[account(g,'Russia').slot]={};
 assert.equal(setAutomaticSupport(g,0,'tank',true),true);
 g.state.time=10;updateSupportCommander(g);
 assert.deepEqual(orders().map(e=>[e.ownerFaction,e.type]),[['US','supportAI'],['Russia','supportAutoCall'],['Europe','supportAI']]);
 assert.deepEqual(factions.map(faction=>tankSupportCount(g,0,faction)),[1,1,1]);
 g.state.time=13;deployPendingSupport(g);
 assert.equal(g.state.support.pending.length,0);
 for(const faction of factions)g.state.support.ai.plan[account(g,faction).slot]=2;
 g.state.time=90;updateSupportCommander(g);
 assert.equal(orders().length,3);
 assert.deepEqual(factions.map(faction=>tankSupportCount(g,0,faction)),[1,1,1]);
 const strikes=()=>g.events.filter(e=>e.type==='supportAI'&&e.kind==='a10').map(e=>e.ownerFaction);
 assert.deepEqual(strikes(),['US'],'do not repeat a second airstrike on the same isolated enemy');
 target(g,2150,620);
 const eu=account(g,'Europe').slot;
 g.state.support.ai.plan[eu]=3;g.state.support.ai.nextThink[eu]=g.state.support.ai.nextCall[eu]=93;
 fund(g,'Europe',500);
 g.state.time=93;updateSupportCommander(g);
 assert.deepEqual(strikes(),['US','Europe']);
 assert.equal(account(g).points,500);
});

test('coalition commanders obey two armored vehicle slots and can replace destroyed armor independently',()=>{
 const g=scene(),point={x:2200,z:1450};
 target(g,4800,1500);
 for(const faction of factions){
  g.spawnUnit(0,{faction,x:800,z:1500});
  fund(g,faction,1500);
  assert.equal(g.requestSupport(0,'armor',point,faction).ok,true);
 }
 g.state.support.autoEnabled[account(g).slot]={};
 assert.equal(setAutomaticSupport(g,0,'armor',true),true);
 const orders=()=>g.events.filter(e=>['supportAI','supportAutoCall'].includes(e.type)&&e.kind==='armor');
 const thinkAt=time=>{
  for(const faction of factions)g.state.support.ai.plan[account(g,faction).slot]=1;
  g.state.time=time;
  updateSupportCommander(g);
 };
 thinkAt(45);
 assert.deepEqual(orders().map(e=>[e.ownerFaction,e.type]),[['US','supportAI'],['Russia','supportAutoCall'],['Europe','supportAI']]);
 assert.deepEqual(factions.map(faction=>armorSupportCount(g,0,faction)),[2,2,2]);
 thinkAt(90);
 assert.equal(orders().length,3);
 assert.deepEqual(factions.map(faction=>armorSupportCount(g,0,faction)),[2,2,2]);
 const lost=g.supports.find(u=>u.kind==='armor'&&u.ownerFaction==='Europe');
 g.killUnit(lost,{team:1});
 assert.ok(g.supports.includes(lost));
 assert.deepEqual(factions.map(faction=>armorSupportCount(g,0,faction)),[2,2,1]);
 thinkAt(103);
 assert.equal(orders().length,4);
 assert.equal(orders().at(-1).ownerFaction,'Europe');
 assert.deepEqual(factions.map(faction=>armorSupportCount(g,0,faction)),[2,2,2]);
});

test('coalition nuclear blast saves the farthest monster and credits the faction paying for the strike',()=>{
 const g=scene('Europe','classic'),ally=g.spawnUnit(0,{faction:'US',x:650,z:1450});
 const a=target(g,g.width/2,g.depth/2),b=target(g,g.width-100,g.depth-100);
 fund(g,'Russia',5000);
 assert.equal(g.requestSupport(0,'nuke',undefined,'Russia').ok,true);
 assert.equal(account(g,'Russia').points,0);
 g.state.time=10;updateNuclearStrike(g,10);
 assert.equal(a.state,'death');assert.ok(b.hp>0&&b.state!=='wounded');assert.ok(ally.hp>0);
 assert.equal(g.state.winner,null);
 assert.equal(account(g,'Russia').earned,10);assert.equal(account(g).earned,0);
});
