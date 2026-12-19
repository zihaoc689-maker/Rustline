import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BREACH_RULES as R,PLAYABLE_MODES,deploymentMode,allowsTacticalSupport} from '../game-modes.js';
import {BREAKTHROUGH_MAPS as maps,battlefieldForMode} from '../battlefields.js';
import {advanceBreakthrough,breachBase,checkBreachVictory,createBreachDefenses,routeBreachTruck,workableSite,workBreach} from '../breakthrough.js';
import {breachCatalog,breachCommander,INFANTRY_SUPPORT} from '../breakthrough-support.js';
import {SUPPORTS,armorSupportLimit,tankSupportLimit,updateTacticalSupport,deployPendingSupport} from '../tactical-support.js';
import {planBreach} from '../breakthrough-ai.js';
import {rankOf} from '../veterancy.js';

function match(config={}){
 return new Game({mode:'Breakthrough',leftFaction:'US',rightFaction:'Russia',map:1,seed:298,playerTeam:-1,...config});
}
const first=(g,t=0)=>g.units.find(u=>u.team===t&&u.kind==='human'&&!u.supportRole);
const place=(u,p)=>Object.assign(u,{x:p.x+(u.team?32:-32),z:p.z,h:0});
const advance=(g,t)=>{g.state.time+=t;advanceBreakthrough(g,t);checkBreachVictory(g);};
function operate(g,u,p,seconds){
 place(u,p);
 assert.equal(workBreach(g,u),true,p.id);
 advance(g,seconds);
}
function plant(g,p,u=first(g)){
 operate(g,u,p,3);assert.equal(p.status,'armed');
}
function takeLine(g){
 const b=g.state.breakthrough;
 for(const p of b.active)plant(g,p);
 advance(g,20);
}

test('deployment migrates Battle and exposes only three live modes',()=>{
 assert.deepEqual(Object.keys(PLAYABLE_MODES),['Breakthrough','ArmorConflict','Monster']);
 for(const key of [undefined,'Battle','Breakthrough','removed'])assert.equal(deploymentMode(key),'Breakthrough');
 for(const mode of ['ArmorConflict','Monster'])assert.equal(deploymentMode(mode),mode);
 for(const role of [-1,0,1]){
  const g=match({playerTeam:role}),s=g.state;
  assert.equal(g.player?.team??-1,role);
  assert.deepEqual(s.reserves,[150,Infinity]);
  assert.deepEqual(s.breakthrough.active.map(p=>p.id),['A1','A2']);
  assert.equal(s.breakthrough.endAt,480);
  for(const t of [0,1])assert.equal(g.armorConflictInfantryCount(t),24);
  assert.equal(armorSupportLimit(g),1);assert.equal(tankSupportLimit(g,0),1);assert.equal(tankSupportLimit(g,1),0);
 }
 for(const mode of ['ArmorConflict','Monster','Battle']){
  const g=match({mode});
  assert.ok(!g.state.breakthrough);
  assert.equal(breachCatalog(g,0,SUPPORTS),SUPPORTS);
  assert.equal(allowsTacticalSupport(mode,'mortar'),false);
 }
});

for(const map of maps)test('three complete sectors and passable service lanes · '+map.name,()=>{
 const g=match({map:map.id}),b=g.state.breakthrough;
 assert.equal(maps.length,8);
 assert.notEqual(g.map.layout,battlefieldForMode('Battle',map.id).layout);
 assert.deepEqual(b.sites.map(p=>p.id),['A1','A2','B1','B2','C']);
 assert.equal(new Set(b.sites.map(p=>p.name)).size,5);
 assert.equal(g.map.layout.routes.length,3);
 for(let line=0;line<3;line++){
  b.line=line;b.active=b.sites.filter(p=>p.line===line);
  createBreachDefenses(g);
  const pk=g.covers.filter(c=>c.type==='pk');
  assert.equal(pk.length,2);assert.ok(pk.every(c=>c.team===1));
  assert.equal(g.covers.filter(c=>c.type==='sandbag').length,line===2?14:10);
  const objects=g.covers.concat(b.active.map(p=>({...p,w:242,d:242})),g.supplyStations.map(p=>({...p,w:188,d:150})));
  for(const [i,a] of objects.entries())for(const c of objects.slice(i+1)){
   assert.ok(Math.abs(c.x-a.x)>=(a.w+c.w)/2||Math.abs(c.z-a.z)>=(a.d+c.d)/2,a.id+' overlaps '+c.id);
  }
  for(const team of [0,1]){
   const base=breachBase(g,team),station=g.supplyStations.find(s=>s.team===team);
   assert.equal(station.x,base.x-base.facing*95);
   for(const expedited of [false,true]){
    const car={team,w:205,d:88,expedited,cargo:[]};
    routeBreachTruck(g,car);
    for(const c of g.covers){
     const dz=Math.abs(car.z-c.z),dx=Math.abs((car.x+car.targetX)*.5-c.x);
     assert.ok(dz>=(car.d+c.d)/2||dx>=(Math.abs(car.targetX-car.x)+car.w+c.w)/2,c.id+' in convoy path');
    }
   }
   for(const p of b.active){
    const path=g.route({...first(g,team),x:base.x,z:base.z},p),end=path.at(-1);
    assert.ok(end&&Math.hypot(end.x-p.x,end.z-p.z)<R.RADIUS,p.id+' unreachable from '+base.x);
   }
  }
 }
});
test('only conscious infantry in range can operate, no shared progress, delay, death and releasing F reset it',()=>{
 const g=match({playerTeam:0}),b=g.state.breakthrough,[p,q]=b.active;
 const u=g.player,a=g.units.find(t=>t.team===0&&t!==u),d=first(g,1);
 assert.equal(workableSite(g,place(d,p)),null);
 assert.equal(workableSite(g,place(u,b.sites[2])),null);
 for(const change of [{h:5},{mounted:{}},{state:'ride'},{state:'wounded'},{hp:0},{action:{}},{kind:'tank'},{x:p.x+127}]){
  assert.equal(workableSite(g,{...place(u,p),...change}),null);
 }
 const hold=()=>g.updatePlayer(u,1/60,{keys:new Set(['KeyF'])});
 hold();advance(g,2);assert.equal(p.work,2);
 g.updatePlayer(u,1/60,{});advance(g,.1);assert.equal(p.work,0);
 hold();advance(g,2);assert.equal(workBreach(g,place(a,p)),false);
 place(u,q);advance(g,.1);assert.equal(p.work,0);
 operate(g,u,p,2);g.control(a);operate(g,u,p,.2);assert.equal(p.work,.2);
 assert.ok(workBreach(g,u));u.state='wounded';advance(g,3);assert.equal(p.status,'open');assert.equal(p.work,0);
 plant(g,p,a);assert.equal(a.veteran.xp,12);
 operate(g,d,p,3.9);assert.equal(p.status,'armed');
 operate(g,d,p,.1);assert.equal(p.status,'open');assert.equal(p.fuseAt,null);
 assert.equal(d.veteran.xp,16);assert.equal(rankOf(d),1);
 assert.equal(b.disarmed,1);assert.equal(b.planted,1);
 assert.equal(b.byTeam[1].actions,1);assert.equal(p.plants,1);assert.equal(p.defuses,1);
 assert.ok(g.events.some(e=>e.type==='breachAlarm'));
});

test('A2 may fall first, no premature advance, then locked regroup, forward bases, supplies and C victory',()=>{
 const g=match(),s=g.state,b=s.breakthrough,[p,q]=b.active;
 const initial=g.supplyStations.map(c=>c.x);
 plant(g,q);advance(g,19.9);assert.equal(q.status,'armed');advance(g,.1);
 assert.equal(b.cleared,1);assert.equal(b.line,0);assert.equal(s.reserves[0],150);
 assert.equal(workableSite(g,place(first(g),q)),null);
 plant(g,p);advance(g,20);
 assert.equal(b.line,1);assert.equal(b.endAt,600);assert.equal(s.reserves[0],200);
 assert.deepEqual(b.active.map(p=>p.status),['locked','locked']);
 assert.ok(g.supplyStations.every((c,i)=>c.x>initial[i]));
 assert.ok(g.covers.every(c=>!c.breachPosition||c.id.startsWith('line-1-')));
 assert.equal(g.armorConflictInfantryCount(1),36);
 assert.equal(g.units.filter(u=>u.supportRole==='heavy'&&u.team===1).length,2);
 advance(g,14.99);assert.equal(workableSite(g,place(first(g),b.active[0])),null);
 advance(g,.01);assert.equal(b.active[0].status,'open');
 takeLine(g);assert.equal(b.endAt,720);assert.equal(s.reserves[0],250);assert.equal(b.active[0].id,'C');
 advance(g,15);takeLine(g);
 assert.equal(b.cleared,5);assert.equal(s.winner,0);
 const time=g.time;g.step(1/60,{});assert.equal(g.time,time);assert.equal(b.cleared,5);
});

test('overtime settles live fuses only and a completed line restores the clock',()=>{
 const g=match(),b=g.state.breakthrough,[p,q]=b.active;
 g.state.time=476;plant(g,p);advance(g,1);assert.equal(b.overtime,true);
 assert.equal(workBreach(g,place(first(g),q)),false);
 operate(g,first(g,1),p,4);assert.equal(g.state.winner,1);
 const h=match(),a=h.state.breakthrough;
 h.state.time=473;plant(h,a.active[0]);plant(h,a.active[1]);advance(h,1);
 advance(h,16);assert.equal(h.state.winner,null);assert.equal(a.cleared,1);
 advance(h,3);assert.equal(a.line,1);assert.equal(a.overtime,false);assert.equal(a.endAt,h.time+120);
 const k=match();k.state.time=478;operate(k,first(k),k.state.breakthrough.active[0],3);
 assert.equal(k.state.winner,1);assert.equal(k.state.breakthrough.planted,0);
});
test('no attacker reserves allows a final live charge or passengers but no tank-only win',()=>{
 const g=match(),s=g.state;
 s.reserves[0]=1;const truck=g.dispatchVehicle(0,8);
 assert.equal(truck.cargo.length,1);assert.equal(s.reserves[0],0);
 const u=truck.cargo[0];
 g.units=g.units.filter(a=>a.team||a===u);checkBreachVictory(g);assert.equal(s.winner,null);
 u.state='wounded';g.spawnUnit(0,{kind:'tank',x:340,z:400,targetX:370,targetZ:420});
 checkBreachVictory(g);assert.equal(s.winner,1);
 const h=match(),b=h.state.breakthrough;
 takeLine(h);advance(h,15);takeLine(h);advance(h,15);plant(h,b.active[0]);
 h.units=h.units.filter(u=>u.team);h.state.reserves[0]=0;checkBreachVictory(h);
 assert.equal(h.state.winner,null);advance(h,20);assert.equal(h.state.winner,0);
});

import {airSpotted} from '../air-recon.js';
import {requestLogistics,logisticsStatus} from '../field-logistics.js';
import {setAutomaticSupport,heavySupportLimit} from '../tactical-support.js';
function funded(config={}){
 const g=match(config);
 g.state.support.points.fill(10000);g.state.support.earned.fill(10000);
 return g;
}
test('infantry calls share points, reject invalid coordinates, disabled airstrikes, overspending and reuse',()=>{
 const g=funded(),s=g.state,p=s.breakthrough.active[0],before=s.support.points[0];
 assert.deepEqual(Object.keys(INFANTRY_SUPPORT),['screen','aid','mortar','veterans','drone','paradrop','assault']);
 for(const team of [0,1]){
  const kinds=Object.keys(breachCatalog(g,team,SUPPORTS));
  assert.equal(kinds.length,team?8:9);
  for(const kind of ['missile','nuke','a10','incendiary','steelFlood','unknown']){
   assert.equal(allowsTacticalSupport('Breakthrough',kind),false);
   assert.equal(g.requestSupport(team,kind,p).ok,false);
  }
 }
 for(const point of [null,{z:0,x:Infinity},{x:g.width,z:43},{x:-1,z:500}]){
  assert.equal(g.requestSupport(0,'mortar',point).ok,false);
 }
 const wall=g.covers.find(c=>c.terrainSolid&&c.x>400&&c.x<1500);
 assert.equal(g.requestSupport(0,'paradrop',wall).ok,false);
 assert.equal(s.support.points[0],before);
 assert.equal(g.requestSupport(0,'screen',p).ok,true);
 assert.equal(g.requestSupport(0,'screen',p).ok,false);
 assert.equal(s.support.points[0],before-80);
 assert.equal(s.support.spent[0],80);
 const friend=place(first(g),p),foe=first(g,1);
 Object.assign(foe,{x:friend.x+400,z:friend.z});
 assert.equal(g.aiCanAcquire(foe,friend),false);
 s.time=13.1;assert.equal(g.aiCanAcquire(foe,friend),true);
 s.support.points[0]=99;
 assert.equal(g.requestSupport(0,'drone',p).ok,false);
 assert.equal(s.support.readyAt[0].drone,0);
});
test('twelve seconds of recon, six seconds of field healing, six mortar shells, objectives remain intact',()=>{
 const g=funded(),s=g.state,p=s.breakthrough.active[0];
 const u=place(first(g),p),d=place(first(g,1),p);
 const down=g.units.find(a=>a.team===0&&a!==u);
 Object.assign(place(down,p),{state:'wounded',hp:2});
 u.hp=u.maxHp*.2;
 assert.equal(g.requestSupport(0,'aid',p).ok,true);
 assert.equal(g.requestSupport(0,'drone',p).ok,true);
 assert.equal(g.requestSupport(0,'mortar',p).ok,true);
 const call=s.breakthrough.calls.find(c=>c.kind==='mortar');
 assert.ok(airSpotted(g,0,d));
 assert.equal(airSpotted(g,1,u),false);
 for(let i=1;i<=60;i++){
  s.time=i/10;updateTacticalSupport(g,.1,{});
  if(i<18)assert.equal(call.rounds,0);
 }
 assert.equal(call.rounds,6);assert.equal(p.status,'open');
 assert.ok(g.roundStats.sides[0].support.get('mortar')>0);
 assert.ok(Math.abs(u.hp-u.maxHp*.65)<.0001);
 assert.equal(down.hp,2);
 s.time=11.99;assert.ok(airSpotted(g,0,d));
 s.time=12;updateTacticalSupport(g,.01,{});assert.equal(airSpotted(g,0,d),false);assert.equal(s.breakthrough.calls.length,0);
});
test('veterans, parachutists and two distinct heavies respect all caps, reserve debit and landing',()=>{
 const g=funded(),s=g.state;
 assert.deepEqual(first(g).veteran.thresholds,[0,16,48,96]);
 assert.equal(heavySupportLimit(g),4);
 assert.ok(g.requestSupport(0,'veterans').ok);
 assert.ok(g.units.slice(-4).every(u=>rankOf(u)===1));
 assert.ok(g.requestSupport(0,'assault').ok);
 assert.deepEqual(g.units.slice(-2).map(u=>u.weapon),['HeavyFlamethrower','HeavyRPG']);
 s.support.readyAt[0].assault=0;
 assert.equal(g.requestSupport(0,'assault').ok,false);
 assert.ok(g.requestSupport(0,'paradrop',s.breakthrough.active[0]).ok);
 const air=g.units.slice(-6);
 assert.ok(air.every(u=>u.h>0&&u.parachute&&!workableSite(g,u)));
 assert.equal(g.armorConflictInfantryCount(0),36);
 assert.equal(g.dispatchVehicle(0,1),null);
 assert.equal(s.reserves[0],138);
 assert.equal(s.breakthrough.byTeam[0].received,12);
 assert.ok(g.requestSupport(1,'veterans').ok);assert.equal(s.reserves[1],Infinity);
 s.breakthrough.nextAI=[Infinity,Infinity];
 g.updateAI=()=>{};
 for(let i=0;i<240;i++)g.step(1/60,{});
 assert.ok(air.every(u=>u.h===0&&!u.parachute));
 assert.equal(s.support.spent[0],850);
});
test('no tank on A, attack gets one from B, one permanent IFV per side in all four factions',()=>{
 for(const side of ['US','Europe','Russia','Pacific']){
  const g=funded({leftFaction:side,rightFaction:side}),s=g.state,b=s.breakthrough;
  assert.equal(g.requestSupport(0,'tank',b.active[0]).ok,false);
  assert.equal(g.requestSupport(0,'armor',b.active[0]).ok,false);
  takeLine(g);advance(g,15);
  const site=b.active[0];
  s.time=R.ARMOR_READY-1;
  assert.equal(g.requestSupport(0,'armor',site).ok,false);
  s.time=R.ARMOR_READY;
  assert.equal(g.requestSupport(1,'tank',site).ok,false);
  assert.equal(g.requestSupport(0,'tank',site).ok,true);
  s.support.readyAt[0].tank=0;
  assert.equal(g.requestSupport(0,'tank',site).ok,false);
  s.time=s.support.pending[0].readyAt+.1;deployPendingSupport(g);
  const tank=g.units.find(u=>u.kind==='tank');
  assert.ok(tank);assert.equal(tank.team,0);
  assert.equal(tank.x,breachBase(g,0).x);
  for(const t of [0,1]){
   assert.equal(g.requestSupport(t,'armor',site).ok,true);
   const vehicle=g.supports.find(u=>u.team===t&&u.kind==='armor');
   assert.ok(g.isDeployedArmor(vehicle));assert.equal(vehicle.x,breachBase(g,t).x);
   s.support.readyAt[t].armor=0;
   assert.equal(g.requestSupport(t,'armor',site).ok,false);
  }
 }
});
test('automatic calls obey player settings and retained points, AI distributes the two wings',()=>{
 const g=funded({playerTeam:0,supportReserve:10000}),s=g.state,b=s.breakthrough;
 assert.equal(setAutomaticSupport(g,0,'screen',false),true);
 assert.equal(setAutomaticSupport(g,0,'nuke',true),false);
 assert.equal(setAutomaticSupport(g,1,'mortar',false),false);
 s.time=2;planBreach(g);breachCommander(g);
 assert.equal(s.support.spent[0],0);
 assert.deepEqual([...new Set(g.units.filter(u=>u.team===0&&u.breachSite).map(u=>u.breachSite))].sort(),['A1','A2']);
 const active=b.active[1];active.status='armed';active.fuseAt=25;
 s.time=5;g.config.supportReserve=0;
 planBreach(g);breachCommander(g);assert.ok(s.support.spent[0]>0);
 assert.equal(s.support.readyAt[0].screen,0);
 assert.ok(g.units.some(u=>u.team===1&&u.breachRunner&&u.breachSite===active.id));
});
test('logistics uses the current tactical deck and debits convoy riders once',()=>{
 const g=funded({playerTeam:0}),s=g.state;
 assert.equal(requestLogistics(g,0,'convoy').ok,false);
 s.time=310;assert.ok(g.requestSupport(0,'screen',s.breakthrough.active[0]).ok);
 const options=logisticsStatus(g,0,'rush');
 assert.ok(options.choices.some(c=>c.key==='screen'&&c.available));
 assert.ok(options.choices.every(c=>!['nuke','missile','a10','incendiary','steelFlood'].includes(c.key)));
 const before=s.reserves[0];
 assert.ok(requestLogistics(g,0,'convoy').ok);
 const truck=g.vehicles.find(v=>v.expedited);
 assert.equal(s.reserves[0],before-truck.cargo.length);
});


test('command budget is awarded once per full five seconds of play, never during a menu pause',()=>{
 const g=match(),s=g.state,b=s.breakthrough;
 b.nextAI=[Infinity,Infinity];
 const before=s.support.points.slice();
 s.time=5-1e-10;
 s.paused=true;updateTacticalSupport(g,1/60,{});
 assert.deepEqual(s.support.points,before);
 s.paused=false;updateTacticalSupport(g,1/60,{});updateTacticalSupport(g,1/60,{});
 assert.deepEqual(s.support.points,[before[0]+35,before[1]+14]);
 s.time=5+1/60;updateTacticalSupport(g,1/60,{});
 assert.deepEqual(s.support.points,[before[0]+35,before[1]+14]);
 s.time=10;updateTacticalSupport(g,1/60,{});
 assert.deepEqual(s.support.points,[before[0]+70,before[1]+28]);
});
test('C relief keeps survivors and cooldown rules, reserves deployment room and never fields a second IFV',()=>{
 const g=funded(),s=g.state,b=s.breakthrough;
 s.time=R.ARMOR_READY+5;
 assert.ok(g.requestSupport(1,'armor',b.active[1]).ok);
 const armor=g.supports.find(a=>a.kind==='armor');
 assert.equal(armor.initialLane,b.active[1].z);
 takeLine(g);advance(g,R.REGROUP);
 for(const u of g.units.filter(u=>u.team===1).slice(2)){u.hp=0;u.state='death';}
 s.support.readyAt[1].armor=s.time+125;
 s.support.readyAt[1].mortar=s.time+125;
 takeLine(g);
 assert.equal(b.line,2);assert.equal(g.armorConflictInfantryCount(1),36);
 assert.equal(g.units.filter(u=>u.hp>0&&u.team===1&&u.supportRole==='heavy').length,4);
 assert.equal(s.support.readyAt[1].armor,s.time);
 assert.equal(s.support.readyAt[1].mortar,b.unlockAt);
 assert.equal(g.requestSupport(1,'armor',b.active[0]).ok,false);
});
test('mortar flight and impact use the same point for each of the six rounds',()=>{
 const g=funded(),s=g.state,b=s.breakthrough;
 b.nextAI=[Infinity,Infinity];
 const p=b.active[0];assert.ok(g.requestSupport(0,'mortar',p).ok);
 const call=b.calls[0],hits=[];
 const original=g.effect.bind(g);
 g.effect=(type,origin,opts)=>{if(type==='explosion'&&opts?.radius===177)hits.push({x:origin.x,z:origin.z});return original(type,origin,opts);};
 for(let i=0;i<6;i++){
  const pt=call.impact;
  assert.ok(Math.hypot(pt.x-p.x,pt.z-p.z)<call.radius);
  s.time=call.next;updateTacticalSupport(g,1/60,{});
  assert.deepEqual(hits[i],pt);
 }
 assert.equal(call.impact,null);
 assert.equal(new Set(hits.map(p=>p.x)).size,6);
});

import {selectLaneEnemy} from '../tactics.js';

test('all opening and replacement platoons have room for each soldier outside cover',()=>{
 for(const map of maps){
  const g=match({map:map.id}),b=g.state.breakthrough;
  for(let line=0;line<3;line++){
   assert.equal(b.line,line);
   for(const u of g.units){
    if(u.hp<=0||line&&u.team===0)continue;
    for(const c of g.covers){
     if(c.type==='pk')continue;
     const overlap=Math.abs(u.x-c.x)<c.w/2+u.radius&&Math.abs(u.z-c.z)<c.d/2+u.radius;
     assert.equal(overlap,false,map.name+' · '+line+' · '+c.id+' · unit '+u.id);
    }
   }
   if(line===2)break;
   for(const u of g.units)if(u.team===1){u.hp=0;u.state='death';}
   takeLine(g);advance(g,R.REGROUP);
  }
 }
});
test('an RPG specialist covers exposed armor but prioritizes an immediate threat and respects smoke',()=>{
 const g=funded(),u=g.units.find(u=>u.team===0&&u.weapon==='HeavyRPG'),p=first(g,1);
 g.state.time=R.ARMOR_READY;
 assert.ok(g.requestSupport(1,'armor',g.state.breakthrough.active[1]).ok);
 const v=g.supports.find(u=>u.kind==='armor');
 Object.assign(u,{x:340,z:g.depth/2});
 Object.assign(p,{x:500,z:g.depth/2});
 Object.assign(v,{x:730,z:g.depth/2});
 assert.equal(selectLaneEnemy(g,u,p).id,v.id);
 p.x=u.x+80;
 assert.equal(selectLaneEnemy(g,u,p).id,p.id);
 p.x=500;
 g.abramsSmokeZones.push({team:1,infantry:true,endsAt:g.time+10,x:v.x,z:v.z,radius:120});
 assert.equal(selectLaneEnemy(g,u,p).id,p.id);
});