import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {advanceFieldCare,LOGISTICS,logisticsAccount,logisticsReserve,logisticsStatus,logisticsReport,requestLogistics,setAutomaticLogistics,updateLogistics} from '../field-logistics.js';
import {createArmoredSupport,updateSupportCommander,updateTacticalSupport} from '../tactical-support.js';
import {prepareBattle} from '../field-hub.js';
import {snapshot,restore,startRecording,journal,recordInput,openPlayback} from '../battle-archive.js';
import {stationRepairTime} from '../fortifications.js';
import {TANK_RULES,updateTank} from '../tank-support.js';

function match(mode='ArmorConflict',opts={}){
 const g=new Game({mode,playerTeam:0,leftFaction:'Europe',rightFaction:'Russia',seed:293,...opts});
 g.state.time=300;
 g.state.support.points.fill(10000);g.state.support.earned.fill(10000);
 return g;
}
const allOff=Object.fromEntries(Object.keys(LOGISTICS).map(k=>[k,false]));
const check=(actual,n)=>assert.ok(Math.abs(actual-n)<1e-5,actual+' != '+n);
const call=(g,kind,target)=>g.requestLogistics(0,kind,target);
function wound(g,team=0,n=4,owner){
 const units=g.units.filter(u=>u.team===team&&u.kind==='human'&&(!owner||u.ownerFaction===owner)).slice(0,n);
 for(const u of units)u.hp=u.maxHp*.4;
 return units;
}
function advanceCare(g,seconds){
 for(let i=0;i<Math.round(seconds*60);i++){
  g.state.time+=1/60;advanceFieldCare(g,1/60);
 }
}
function breakLine(g,north=7){
 const bags=g.covers.filter(c=>c.rearDefense&&c.type==='sandbag'&&c.team===0&&c.z<g.depth/3).slice(0,north);
 for(const c of bags)g.damageCover(c,c.maxHp*2,{team:1});
 return bags;
}

test('all three battles have a five-minute lock, independent order budget and clean resets',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const g=match(mode),a=logisticsAccount(g,0),s=g.state.support;
  g.state.time=299.999;assert.ok(!call(g,'repair').ok);
  assert.equal(s.spent[a.slot],0);
  g.state.time=300;g.state.paused=true;
  assert.ok(call(g,'repair').ok);g.tick(.25);
  assert.equal(g.time,300);assert.equal(s.spent[a.slot],1000);assert.equal(a.spent,1000);
  assert.deepEqual(logisticsReport(g,a.slot),[['战地抢修',1,1000]]);
  assert.equal(s.points[a.slot],9000);
  assert.ok(!call(g,'repair').ok);
  g.state.time=344.99;assert.ok(!call(g,'repair').ok);
  g.state.time=345;assert.ok(call(g,'repair').ok);
  g.finish(1);g.state.time+=95;assert.ok(!call(g,'repair').ok);
  g.restart();assert.equal(logisticsAccount(g,0).spent,0);assert.equal(g.state.support.points[0],0);
  assert.ok(g.supplyStations.every(station=>!station.boostUntil));
 }
 const range=match('Battle',{training:true});
 assert.ok(!range.state.logistics);assert.equal(call(range,'repair').ok,false);
});

test('ordinary support cooldown only, never an ultimate or a fabricated target, never a double debit',()=>{
 const g=match(),bank=g.state.support,ready=bank.readyAt[0];
 Object.assign(ready,{tank:345,armor:304,steelFlood:400,nuke:399});
 for(const key of ['steelFlood','nuke','constructor',undefined,'incendiary','__proto__']){
  assert.equal(call(g,'rush',key).ok,false);
 }
 assert.equal(bank.spent[0],0);
 assert.ok(call(g,'rush','tank').ok);assert.equal(ready.tank,330);assert.equal(ready.armor,304);
 assert.equal(ready.steelFlood,400);assert.equal(ready.nuke,399);
 assert.ok(!call(g,'rush','armor').ok);assert.equal(bank.points[0],8500);
 g.state.time=360;ready.a10=369;
 assert.equal(call(g,'rush','a10').amount,9);
 assert.equal(ready.a10,360);
 assert.equal(bank.points[0],7000);
 assert.equal(bank.readyAt[1].a10,0);
});

test('rebuild restores only missing friendly geometry in the selected sector and clears its debris',()=>{
 for(const mode of ['Battle','ArmorConflict']){
  const g=match(mode);
  const lost=breakLine(g),ids=lost.map(b=>b.id);
  const revision=g.scene.revision;
  assert.equal(lost.length,7);
  assert.ok(!call(g,'rebuild','south').ok);
  assert.equal(call(g,'rebuild','north').amount,6);
  assert.equal(g.covers.filter(b=>ids.includes(b.id)&&b.hp===b.maxHp).length,6);
  assert.ok(g.scene.revision>revision);
  assert.equal(g.scene.ruins.filter(r=>r.type==='sandbag').length,1);
  g.state.time+=45;assert.equal(call(g,'rebuild','north').amount,1);
  g.state.time+=45;assert.ok(!call(g,'rebuild','north').ok);
  assert.equal(g.state.support.spent[0],1600);
  for(const original of lost){
   const restored=g.covers.filter(c=>c.id===original.id);
   assert.equal(restored.length,1);
   for(const key of ['x','z','w','h','d','team'])assert.equal(restored[0][key],original[key]);
  }
 }
});

test('emergency vehicles use their own dispatch slot, respect riders, reserves and the correct cap',()=>{
 for(const [mode,cap] of [['Battle',36],['ArmorConflict',64],['Monster',24]]){
  const g=match(mode),a=logisticsAccount(g,0),owner=a.owner;
  if(g.coalition)wound(g,0,10,owner).forEach(u=>u.hp=0);
  const free=logisticsStatus(g,0,'convoy').seats;
  const normal=g.dispatchVehicle(0,free-3,owner);
  assert.ok(normal);
  const schedule=g.state.nextVehicle.slice();
  const order=call(g,'convoy');assert.equal(order.amount,3);
  assert.equal(g.vehicles.filter(v=>v.expedited).length,1);
  assert.deepEqual(g.state.nextVehicle,schedule);
  assert.equal(g.coalition?g.coalitionCount(owner):g.armorConflictInfantryCount(0),cap);
  g.state.time+=61;assert.ok(!call(g,'convoy').ok);
  assert.equal(g.state.support.spent[a.slot],1200);
 }
 const g=match();g.state.reserves[0]=2;assert.equal(call(g,'convoy').amount,2);assert.equal(g.state.reserves[0],0);
});

test('medical treatment is gradual, excludes casualties, monsters, vehicles, new arrivals and enemies',()=>{
 const g=match('Battle'),[normal,down,rider,hurt,full]=wound(g,0,5);
 const heavy=g.spawnUnit(0,{supportRole:'heavy'}),tank=g.spawnUnit(0,{kind:'tank'}),[enemy]=wound(g,1,1);
 heavy.hp=heavy.maxHp*.4;tank.hp=tank.maxHp*.4;down.state='wounded';rider.state='ride';full.hp=full.maxHp*.96;
 const order=call(g,'care');
 assert.equal(order.amount,4);
 const fresh=g.spawnUnit(0,{});fresh.hp=fresh.maxHp*.4;
 advanceCare(g,2.5);check(normal.hp/normal.maxHp,.55);check(heavy.hp/heavy.maxHp,.55);
 hurt.state='wounded';advanceCare(g,1);hurt.state='idle';advanceCare(g,2.5);
 check(hurt.hp/hurt.maxHp,.55);
 check(full.hp/full.maxHp,1);check(normal.hp/normal.maxHp,.7);check(heavy.hp/heavy.maxHp,.7);
 for(const unhealed of [down,rider,enemy,tank,fresh])check(unhealed.hp/unhealed.maxHp,.4);
 assert.ok(!normal.fieldCareUntil);
});

test('station bonus reaches both armored classes and only the chosen faction and exact time interval',()=>{
 const g=match(),station=g.supplyStations.find(s=>s.team===0),x=station.x,z=station.z;
 g.units=[];g.covers=[];
 const tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
 const vehicle=createArmoredSupport(g,0,x,z,'eu',{});
 if(!g.supports.includes(vehicle))g.supports.push(vehicle);
 for(const u of [tank,vehicle])Object.assign(u,{x,z,h:0,hp:u.maxHp-1400,deploymentComplete:true});
 assert.ok(call(g,'repair').ok);
 assert.equal(g.supplyStations.filter(s=>s.boostUntil===315).length,3);
 assert.ok(g.supplyStations.filter(s=>s.team===1).every(s=>!s.boostUntil));
 for(let i=0;i<60;i++){
  g.state.time+=1/60;
  updateTank(g,tank,1/60,{});
  updateTacticalSupport(g,1/60,{});
 }
 for(const u of [tank,vehicle])check(u.maxHp-u.hp,1400-TANK_RULES.REPAIR_HP_PER_SECOND*1.5);
 g.state.time=315.5;check(stationRepairTime(g,station,1),1.25);
 g.state.time=317;check(stationRepairTime(g,station,1),1);
});

test('allied accounts are isolated but tower calls share two uses and one 90s timer',()=>{
 const g=match('Monster'),bank=g.state.support,team=g.coalitionFactions,tower=g.state.signalTower;
 tower.hp=tower.maxHp*.5;
 assert.ok(g.requestLogistics(0,'tower',null,team[1]).ok);check(tower.hp/tower.maxHp,.6);
 assert.ok(!g.requestLogistics(0,'tower',null,team[0]).ok);
 g.state.time+=90;
 assert.ok(g.requestLogistics(0,'tower',null,team[0]).ok);check(tower.hp/tower.maxHp,.7);
 g.state.time+=90;
 assert.ok(!g.requestLogistics(0,'tower',null,team[2]).ok);
 assert.deepEqual(bank.spent,[2000,2000,0]);
 const [one]=wound(g,0,1,team[0]),[two]=wound(g,0,1,team[1]);
 assert.ok(g.requestLogistics(0,'care',null,team[0]).ok);
 assert.ok(g.requestLogistics(0,'repair',null,team[2]).ok);
 advanceCare(g,5);check(one.hp/one.maxHp,.7);check(two.hp/two.maxHp,.4);
 assert.deepEqual(bank.spent,[3500,2000,1000]);
 assert.deepEqual(g.supplyStations.filter(s=>s.boostUntil).map(s=>s.ownerFaction),[team[2]]);
 for(const b of [...g.covers].filter(b=>b.towerBarricade&&b.x>tower.x))g.damageCover(b,b.maxHp*2,{team:1});
 assert.equal(g.requestLogistics(0,'rebuild','east',team[0]).amount,6);
 assert.equal(g.covers.filter(c=>c.towerBarricade).length,12);
 assert.ok(!g.requestLogistics(0,'tower',null,'not-a-faction').ok);
});

test('AI spends only genuine surplus after eligibility, respects player toggles and does not call on pause',()=>{
 const g=match('Battle',{automaticLogistics:allOff,supportReserve:9000,logisticsReserve:4500}),bank=g.state.support;
 bank.points=[5999,6499];wound(g,0);wound(g,1);
 assert.equal(setAutomaticLogistics(g,1,'care',false),false);
 assert.equal(setAutomaticLogistics(g,0,'care',true),true);
 g.state.paused=true;updateLogistics(g);assert.equal(g.state.logistics.announced,false);
 g.state.paused=false;g.state.time=301;updateLogistics(g);
 assert.deepEqual(bank.spent,[0,0]);
 bank.points=[6000,6500];g.state.time+=2;
 updateLogistics(g);assert.deepEqual(bank.spent,[1500,1500]);
 assert.deepEqual(bank.points,[4500,5000]);
 assert.equal(g.events.filter(e=>e.type==='logisticsUnlocked').length,1);
 assert.equal(g.events.filter(e=>e.type==='logisticsCalled'&&e.automatic).length,2);
 assert.equal(call(g,'repair').ok,true);
 assert.equal(bank.points[0],3500);
 g.restart();assert.equal(logisticsAccount(g,0).auto.care,true);assert.equal(logisticsAccount(g,0).auto.repair,false);
});

test('separate automatic spending floors allow either desk to use the same balance, including an explicit zero',()=>{
 const g=match('ArmorConflict',{supportReserve:0}),s=g.state.support;
 assert.equal(logisticsReserve(g,logisticsAccount(g,0)),5000);
 s.points=[1500,0];
 updateSupportCommander(g);
 assert.equal(s.points[0],0);
 assert.equal(s.spent[0],1500);
 g.config.supportReserve=99999;
 s.points[0]=1000;
 assert.ok(!requestLogistics(g,0,'repair',null,undefined,true).ok);
 g.config.logisticsReserve=0;
 assert.ok(requestLogistics(g,0,'repair',null,undefined,true).ok);
 assert.equal(s.points[0],0);
 assert.equal(s.spent[0],2500);
 assert.equal(g.config.supportReserve,99999);
});

test('independent reserve values follow the player profile and old preferences default logistics to 5000',()=>{
 const prefs={formations:{'ArmorConflict/Europe':{supportReserve:8300},'Monster/Europe':{supportReserve:100,logisticsReserve:0}}};
 const c={mode:'ArmorConflict',playerTeam:0,leftFaction:'Europe'};
 prepareBattle(c,prefs);
 assert.deepEqual([c.supportReserve,c.logisticsReserve],[8300,5000]);
 Object.assign(c,{mode:'Monster',playerFaction:'Europe'});
 prepareBattle(c,prefs);
 assert.deepEqual([c.supportReserve,c.logisticsReserve],[100,0]);
 const g=match('Monster',c);
 for(const a of g.state.logistics.accounts)assert.equal(logisticsReserve(g,a),a.owner==='Europe'?0:5000);
 c.playerFaction='Russia';prepareBattle(c,prefs);
 assert.deepEqual([c.supportReserve,c.logisticsReserve],[0,5000]);
});

test('save and replay restore each reserve without reinterpreting older support events as logistics',()=>{
 const g=match('ArmorConflict',{supportReserve:8100,logisticsReserve:0});
 const data=structuredClone(snapshot(g));
 const read=c=>[c.supportReserve,c.logisticsReserve];
 assert.deepEqual(read(restore(match(),structuredClone(data)).config),[8100,0]);
 delete data.game.config.logisticsReserve;
 assert.deepEqual(read(restore(match(),data).config),[8100,5000]);
 const tape=startRecording(g);
 journal(g,'reserve',9700);recordInput(g,{});
 journal(g,'logisticsReserve',1500);recordInput(g,{});
 const replay=match(),player=openPlayback(replay,tape);
 player.advance();assert.deepEqual(read(replay.config),[9700,0]);
 player.advance();assert.deepEqual(read(replay.config),[9700,1500]);
});

test('joining as an observer adopts personal switches without resetting the team ledger or opponent choices',()=>{
 const g=match('ArmorConflict',{playerTeam:-1,automaticLogistics:{care:false,repair:false}});
 const a=logisticsAccount(g,1),enemy=logisticsAccount(g,0);
 assert.ok(a.auto.care&&a.auto.repair&&enemy.auto.care);
 assert.ok(g.requestLogistics(1,'repair').ok);
 const soldier=g.units.find(u=>u.kind==='human'&&u.team===1&&g.canControl(u));
 assert.ok(g.takeControl(soldier));assert.equal(g.config.playerTeam,1);
 assert.ok(!a.auto.care&&!a.auto.repair&&a.auto.rebuild);
 assert.ok(enemy.auto.repair&&enemy.auto.care);
 assert.equal(a.spent,1000);assert.equal(a.readyAt.repair,345);
 assert.equal(g.requestLogistics(1,'repair').ok,false);
});

test('personal support preferences do not prevent opposing AI from preparing its own regular support',()=>{
 const g=match('Battle',{automaticSupport:{a10:false}});
 const bank=g.state.support;
 for(const ready of bank.readyAt)ready.a10=339;
 g.state.time=302;updateLogistics(g);
 assert.equal(bank.readyAt[0].a10,339);assert.equal(bank.readyAt[1].a10,324);
 assert.equal(logisticsAccount(g,0).spent,0);assert.equal(logisticsAccount(g,1).spent,1500);
});
