import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {groundVehicleHull} from '../ground-vehicle-collision.js';
import {moduleAt,damageModule,driveFactor,repairModules,moduleSight} from '../armor-systems.js';
import {selectSquad,useSquad,eligible,updateSquadOrders} from '../platoons.js';
import {pressInfantry,handlingMultiplier,updateStance,chooseStance} from '../infantry-pressure.js';
import {directFront,coordinateFire,reserveShell,combatWeight} from '../front-director.js';
import {sampleField} from '../field-record.js';
import {recordInput,journal,snapshot,restore,startRecording,openPlayback} from '../battle-archive.js';
import {updateSupportCommander,SUPPORTS} from '../tactical-support.js';
import {defaultCareer,updateCareer,population} from '../match-options.js';
import {factionSupportDefinition} from '../faction-support.js';
import {orderedSkills,conditionsAt} from '../support-plan.js';

const battle=(opts={})=>new Game({mode:'ArmorConflict',seed:42501,...opts});
function advance(g,n,input={}){for(let i=0;i<n;i++){g.step(1/60,input);g.events.length=0;}}
function state(g){
 return {id:g.id,rng:g.rng,playerId:g.playerId,winner:g.winner,time:g.time,
  points:g.state.support.points,heroes:g.combatants().map(u=>[u.id,u.x,u.z,u.hp,u.state,u.targetId,u.shots,u.pressure]),
  projectiles:g.bullets.map(b=>[b.id,b.x,b.z,b.h,b.damage])};
}
test('module zones use visual contact, direction and the live hull; repair never resets other attributes',()=>{
 const g=battle({leftFaction:'Pacific'}),v=g.units.find(a=>!a.team&&a.kind==='tank'),box=groundVehicleHull(v);
 const contact=(x,y)=>({x:(box.minX+box.maxX)/2+(box.maxX-box.minX)*x,h:box.minH+y*box.height,z:v.z});
 assert.equal(moduleAt(v,contact(0,.1)),'drive');assert.equal(moduleAt(v,contact(-.34,.71)),'engine');
 assert.equal(moduleAt(v,{visibleArmorContact:contact(0,.8)}),'rack');
 v.direction=-1;assert.equal(moduleAt(v,contact(.34,.71)),'engine');
 assert.equal(moduleAt(v,contact(0,1.4)),'optic');
 const deal=()=>damageModule(g,v,contact(0,.2),v.maxHp*.25);
 deal();assert.equal(v.faults,undefined);
 g.state.time=5;deal();assert.equal(driveFactor(v,5),0);
 assert.equal(driveFactor(v,7),.62);
 damageModule(g,v,contact(0,1.4),v.maxHp*.25);assert.equal(moduleSight(v,1200),1200);
 g.state.time=9;damageModule(g,v,contact(0,1.4),v.maxHp*.25);assert.equal(moduleSight(v,1200),720);
 v.lastArmorDamageAt=9;repairModules(g,v,1,false);assert.equal(v.faults.drive.left,16);
 v.mendingUntil=12;repairModules(g,v,2,false);assert.equal(v.faults.drive.left,8);
 repairModules(g,v,1,true);assert.equal(v.faults,undefined);assert.equal(v.hp,v.maxHp);
});
test('squad selection, member scope, FIFO, cease fire and live-member recall',()=>{
 const g=battle(),hero=g.player,a=g.units.find(u=>eligible(g,u)&&u.kind==='human'),b=g.units.find(u=>eligible(g,u)&&u.kind==='human'&&u!==a);
 const box={minX:a.x-1,maxX:a.x+1,minZ:a.z-1,maxZ:a.z+1};
 const ids=selectSquad(g,box,'human');
 assert.ok(ids.includes(a.id)&&!ids.includes(hero.id));useSquad(g,2,true);
 assert.equal(g.issueOrder(hero,'silent',{ids}),ids.length);
 assert.equal(a.order.directive,'silent');assert.equal(g.fire(a,{x:a.x+120,z:a.z}),false);
 assert.equal(g.issueOrder(hero,'suppress',{x:a.x+150,z:a.z,ids,queue:true}),ids.length);
 assert.equal(a.orderQueue.length,1);assert.ok(!b.order);
 g.state.time=20;updateSquadOrders(g,g.units);assert.equal(a.order.directive,'suppress');
 a.state='death';assert.ok(!useSquad(g,2).includes(a.id));
});
test('infantry suppression has hysteresis, player can sprint or go prone and severe wounds prevent sprint',()=>{
 const g=battle(),u=g.player;const clean=handlingMultiplier(u);
 pressInfantry(g,u,80);assert.ok(handlingMultiplier(u)>clean);
 chooseStance(g,u,{prone:true});assert.equal(u.prone,true);
 chooseStance(g,u,{run:true,x:1});assert.equal(u.sprinting,true);
 u.hp=.18*u.maxHp;chooseStance(g,u,{run:true,x:1});assert.equal(u.sprinting,false);
 for(let i=0;i<500;i++){g.state.time+=.02;updateStance(g,u,.02);}
 assert.ok(!(u.pressure>0));
});
test('combat value and lane snapshots distinguish tanks from foot and do not track contacts outside visual range',()=>{
 const g=battle(),v=g.units.find(u=>u.kind==='tank'),e=g.units.find(u=>u.team===1&&u.kind==='human');
 assert.ok(combatWeight(v)>4*combatWeight(g.player));
 g.sightLimit=450;e.x=g.player.x+15;e.z=g.player.z;sampleField(g);
 const contact=g.front.record.contacts.get(e.id);assert.ok(contact);
 e.x=g.width-30;g.state.time=1;sampleField(g);assert.deepEqual(g.front.record.contacts.get(e.id),contact);
 g.state.time=20;sampleField(g);assert.ok(!g.front.record.contacts.has(e.id));
});
test('armor coordination keeps an incoming shot off duplicate targets but honours manual focus',()=>{
 const g=battle(),[v,w]=g.units.filter(a=>a.kind==='tank'&&a.team===0),[a,b]=g.units.filter(a=>a.team===1);
 a.hp=50;a.x=v.x+300;a.z=v.z;b.x=v.x+500;b.z=v.z;g.covers=[];
 const shell={weapon:'AbramsCannon',team:0,x:v.x,z:v.z};g.bullets=[shell];
 reserveShell(g,w,a,shell);
 const list=[a,b];coordinateFire(g,v,list);assert.deepEqual(list.map(u=>u.id),[b.id]);
 v.order={kind:'focus'};list.unshift(a);coordinateFire(g,v,list);assert.equal(list.length,2);
 delete v.order;g.bullets=[];a.bannerTruck=true;list.reverse();coordinateFire(g,v,list);assert.equal(list[0],a);
});
test('engineers prefer nearby faulted vehicles but never override orders',()=>{
 const g=battle(),v=g.units.find(u=>u.kind==='tank'&&!u.team);
 const helper=g.units.find(u=>eligible(g,u)&&u.kind==='human');
 g.units=[v,helper];helper.duty='engineer';helper.x=v.x+345;helper.z=v.z;v.faults={engine:{left:10}};
 g.state.time=3;directFront(g);assert.equal(helper.directed.reason,'service');
 delete helper.directed;helper.order={kind:'hold'};g.front.planSide=0;g.state.time=4;directFront(g);
 assert.ok(!helper.directed);
});
test('custom calls check trigger, switches, reserve and actual price, including armor',()=>{
 const p={style:'custom',conditions:{tank:'armor'},order:['tank','armor','a10']};
 const g=battle({supportPlan:p,supportPrice:1.25,supportReserve:100,automaticSupport:{tank:false},armyScale:1.5});
 assert.equal(population(g),96);
 assert.equal(factionSupportDefinition(g,0,'armor',SUPPORTS.armor).cost,200);
 assert.equal(orderedSkills(p,['a10','armor','tank'])[0],'tank');
 assert.equal(conditionsAt(g,p,0,[],[])('tank'),false);
 const s=g.state.support;
 g.state.time=20;s.points[0]=299;updateSupportCommander(g);assert.equal(s.points[0],299);
 g.state.time=25;s.points[0]=1100;updateSupportCommander(g);
 assert.equal(s.points[0],900);assert.equal(s.pending.length,0);
 assert.equal(g.front.record.calls[0].cost,200);
});
test('contribution, assists, unit ranking and medals use actual opposing HP and settlement only once',()=>{
 const g=battle(),a=g.player,b=g.units.find(u=>eligible(g,u)&&u.kind==='human'),t=g.units.find(u=>u.team===1&&u.kind==='tank');
 g.hit(t,90,{attacker:a});g.hit(t,1e7,{attacker:b});
 const l=g.front.record;assert.equal(l.roster.get(a.id).assists,1);
 assert.equal(l.roster.get(b.id).vehicles,1);assert.ok(l.roster.get(b.id).damage<=t.maxHp);
 assert.equal(a.service.assists,1);
 const c=defaultCareer();assert.deepEqual(updateCareer(c,g,'match-1'),[]);
 g.finish(0);assert.ok(updateCareer(c,g,'match-1').includes('初战告捷'));
 updateCareer(c,g,'match-1');assert.equal(c.wins,1);assert.equal(c.vehicles,1);
});
test('save restores linked weapons and reports with all five factions, including live fog and aircraft',()=>{
 for(const side of ['US','Pacific','Russia','Europe','BrokenBanner']){
  const g=battle({leftFaction:side,weather:'night'});g.state.support.points[0]=900;
  g.requestSupport(0,'armor',{x:g.width/2,z:g.depth/2});
  if(side==='US')g.requestSupport(0,'a10',{x:g.width/2,z:g.depth/2});
  advance(g,23);
  const copy=structuredClone(snapshot(g)),b=battle();restore(b,copy);
  for(const a of b.combatants())if(a.cannon){
   assert.equal(a.cannon.weaponVehicle,a);
   if(a.referenceGroundModel)assert.equal(a.cannon.referenceVehicle,a);
   if(a.supportFaction==='eu'&&a.kind==='tank')assert.equal(typeof a.cannon.consumeLeopardCriticalChance,'function');
  }
  assert.throws(()=>restore(b,{...copy,format:'old'}));
  advance(g,40);advance(b,40);assert.deepEqual(state(g),state(b));
 }
});
test('full tape replays controls and commands, seek can jump back and resume at a checkpoint',async()=>{
 const g=battle(),t=startRecording(g),firstTank=g.units.find(u=>!u.team&&u.kind==='tank');
 let cut;
 for(let i=0;i<196;i++){
  if(i===25){journal(g,'order','retreat',{});g.issueOrder(g.player,'retreat',{});}
  if(i===66){journal(g,'take',firstTank.id);assert.equal(g.takeControl(firstTank.id),true);}
  if(i===95){cut=structuredClone(snapshot(g));t.cuts.push(i);}
  const input={right:i<90,aim:{x:1250+i,z:365,viewX:800,cannonReticleHeight:160},fire:i>115};
  recordInput(g,input);advance(g,1,input);
 }
 const g2=battle(),view=openPlayback(g2,t);
 while(view.advance())g2.events=[];
 assert.deepEqual(state(g),state(g2));await view.jump(3);assert.equal(view.tick,3);
 await view.jump(t.ticks,async()=>structuredClone(cut));assert.deepEqual(state(g),state(g2));
});

test('drag capture handles a synthetic click, a cancelled pointer and a live drag separately',async()=>{
 const {captureDrag}=await import('../pointer-input.js');
 const call=[],el={setPointerCapture(id){call.push(id);if(id===1)throw new DOMException('Released','NotFoundError');}};
 captureDrag(el,{isTrusted:false,pointerId:-1,buttons:1});
 captureDrag(el,{isTrusted:true,pointerId:0,buttons:0});
 captureDrag(el,{isTrusted:true,pointerId:1,buttons:1});
 captureDrag(el,{isTrusted:true,pointerId:3,buttons:1});
 assert.deepEqual(call,[1,3]);
 assert.throws(()=>captureDrag({setPointerCapture(){throw new Error('unexpected');}},{isTrusted:true,buttons:1}),/unexpected/);
});
