import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {packInputs,unpackInputs,openPlayback,journal,startRecording,snapshot,restore,recordInput} from '../battle-archive.js';
import {stepVehicleMotion,VEHICLE_MOTION} from '../vehicle-motion.js';
import {prepareCookoff,advanceCookoffs,repairModules} from '../armor-systems.js';
import {interceptZtz100Threat,advanceZtz100Defense} from '../ztz100-passives.js';
import {addShelter,lowShelter,coverProtection,grazeFixture,nearestShelter} from '../field-debris.js';
import {breakProp,damageStructure} from '../scene-state.js';
import {proneFrame} from '../prone-art.js';
import {pressureCells,passingFire,pressInfantry,updateStance} from '../infantry-pressure.js';
import {selectSquad,useSquad,updateSquadOrders,eligible,escortTarget} from '../platoons.js';
import {doctrine,combatWeight,directFront,safeDuty,coordinateFire,reserveShell} from '../front-director.js';
import {completeAmmoAssist,updateDuties} from '../squad-roles.js';
import {visibleBalance,trend,convoyEta} from '../front-map.js';
import {sampleField,recordCall,resolveCombat,recordImpact} from '../field-record.js';
import {defaultCareer,updateCareer} from '../match-options.js';
import {markStrike,availableTargets,supportPolicy,reserveFor} from '../support-plan.js';
import {beginBattleLights,overlappingEffect} from '../battle-lighting.js';
import {GameAudio} from '../audio.js';

const battle=(opts={})=>new Game({mode:'ArmorConflict',map:10,seed:31616,playerTeam:0,leftFaction:'US',rightFaction:'Russia',...opts});
const tank=g=>g.units.find(a=>a.kind==='tank'&&a.team===0);
const foot=g=>g.units.filter(a=>a.kind==='human'&&eligible(g,a));
const time=(g,t)=>{g.state.time=t;};
const factions=['US','Russia','Europe','Pacific','BrokenBanner'];

test('engine damage affects acceleration without changing top speed or applying a delayed velocity after a drive lock',()=>{
 const a={},b={faults:{engine:{}}},step=v=>stepVehicleMotion(v,1,0,.05,180,VEHICLE_MOTION.tank);
 step(a);step(b);assert.equal(a.driveVelocityX,b.driveVelocityX*2);
 for(let i=0;i<42;i++){step(a);step(b);}
 assert.equal(a.driveVelocityX,b.driveVelocityX);b.faults.drive={};
 stepVehicleMotion(b,-1,0,.01,0,VEHICLE_MOTION.tank);assert.equal(b.driveVelocityX,0);
});
test('a broken main weapon cannot fire through the lock, coax still works and recovery preserves reload time',()=>{
 const g=battle(),v=tank(g),c=v.cannon,aim={x:v.x+550,z:v.z};
 time(g,8);g.covers=[];g.control(v);
 c.cooldown=0;v.coax.cooldown=0;v.faults={gun:{lockUntil:9,left:4}};
 assert.equal(g.fire(c,aim),false);assert.equal(g.fire(v.coax,aim),true);
 time(g,10);assert.ok(g.fire(c,aim));const delay=c.cooldown;
 repairModules(g,v,1,true);assert.equal(c.cooldown,delay);
 c.cooldown=0;assert.ok(g.fire(c,aim));assert.ok(Math.abs(c.shotInterval/delay-.68)<.00001);
});
test('a damaged ZTZ100 keeps accumulating charges but cannot intercept until repaired',()=>{
 const g=battle({leftFaction:'Pacific'}),v=tank(g);
 time(g,15);v.faults={aps:{left:16}};
 const shell={team:1,weapon:'AbramsCannon',x:v.x+400,z:v.z,h:55,originX:v.x+1100,originZ:v.z,dx:-1,dz:0};
 const n=v.ztz100Defense.charges;
 assert.equal(interceptZtz100Threat(g,v,shell),false);
 advanceZtz100Defense(v,10);assert.equal(v.ztz100Defense.charges,n+1);
 repairModules(g,v,2,true);assert.equal(interceptZtz100Threat(g,v,shell),true);
 assert.equal(v.ztz100Defense.charges,n);assert.equal(g.front.record.intercepts,1);
});
test('an ammo rack can burst once after a delay, sparing allies and respecting the nuclear exclusion',()=>{
 const g=battle(),v=tank(g),a=g.player,b=g.units.find(u=>u.team===1&&u.kind==='human');
 v.faults={rack:{left:2}};time(g,10);
 prepareCookoff(g,v,{reportSupport:'nuke'});assert.equal(g.front.cookoffs.length,0);
 for(let n=1;!v.turretEjected&&n<100;n++){g.config.seed=n;prepareCookoff(g,v,{});}
 assert.ok(v.turretEjected);
 for(const u of [a,b]){u.x=v.x;u.z=v.z;u.invulnerable=false;}
 const friendly=a.hp,hp=b.hp;
 time(g,10.44);advanceCookoffs(g);assert.equal(b.hp,hp);
 time(g,10.46);advanceCookoffs(g);advanceCookoffs(g);
 assert.equal(a.hp,friendly);assert.ok(b.hp<hp);assert.equal(g.events.filter(e=>e.type==='cookoff').length,1);
});
test('all five factions have opposed standing and moving prone masks matching every painted body pixel',()=>{
 for(const faction of factions)for(const heavy of [false,true])for(const phase of [0,.25,.75]){
  const {mask,rects}=proneFrame({moving:true,gaitPhase:phase,faction,supportRole:heavy?'heavy':undefined});
  const marked=new Set();
  for(const [x,y,w,h] of rects)for(let a=x;a<x+w;a++)for(let b=y;b<y+h;b++)marked.add(a+','+b);
  for(let y=mask.top;y<mask.bottom;y++){
   const row=mask.rows[y-mask.top];
   for(let i=0;i<row.length;i+=2)for(let x=row[i];x<row[i+1];x++)assert.ok(marked.delete(x+','+y));
  }
  assert.equal(marked.size,0);
 }
});
test('one near miss excludes allies, unflown segments and units behind the shooter, and pinning recovers in cover',()=>{
 const g=battle(),[a,b]=foot(g),e=g.units.find(u=>u.team===1&&u.kind==='human');
 for(const [i,u] of [a,b,e].entries()){u.x=[170,245,180][i];u.z=130;}
 const cells=pressureCells(g,[a,b,e]),round={team:1,h:45,prevX:100,x:200,prevZ:100,z:100};
 passingFire(g,cells,round,100);assert.ok(a.pressure>0);assert.ok(!b.pressure&&!e.pressure);
 const value=a.pressure;passingFire(g,cells,round,100);assert.equal(a.pressure,value);
 time(g,1);pressInfantry(g,a,250);updateStance(g,a,.1);assert.ok(a.prone);
 time(g,2);a.covering={};updateStance(g,a,1);assert.equal(a.pressure,58);assert.ok(!a.prone);
});
test('a lamp passed this step may break, a lamp in the unflown extension of the same ray may not',()=>{
 const g=battle(),make=x=>({x,z:100,h:70,kind:'lamp',hp:30}),one=make(110),two=make(137);
 g.scene.shootable=[one,two];
 const b={prevX:100,prevZ:100,x:120,z:100,dx:1,dz:0,h:40,id:41,damage:40};
 grazeFixture(g,b,20,breakProp);assert.ok(one.broken&&!two.broken);
 grazeFixture(g,b,20,breakProp);assert.ok(!two.broken);
});
test('debris protection is finite, stance-dependent and independent of the solid wall collider',()=>{
 const g=battle(),u=g.player,b=g.covers.find(c=>c.terrainSolid&&c.structureHP>0);
 assert.ok(b);const hit={x:b.x,z:b.z,h:35};
 damageStructure(g,b,b.structureHP*.6,hit);assert.ok(b.fracture);
 damageStructure(g,b,b.structureHP+5,hit);
 assert.ok(!g.covers.includes(b));u.x=b.x;u.z=b.z;
 time(g,1.5);assert.equal(lowShelter(g,u),'rubble');
 u.prone=true;assert.equal(coverProtection(g,u,'bullet'),.76);
 u.prone=false;u.crouched=false;assert.equal(coverProtection(g,u,'bullet'),1);
 time(g,46);assert.equal(lowShelter(g,u),undefined);
 addShelter(g,u,'wreck');time(g,47);assert.ok(nearestShelter(g,u,100));
 time(g,77);assert.equal(nearestShelter(g,u,100),undefined);
});

test('groups 1–5 store stable friendly IDs, drop casualties on recall and never convert empty selection to a broadcast',()=>{
 const g=battle(),a=foot(g)[0],b=tank(g);
 const one=selectSquad(g,null,'human');assert.ok(one.includes(a.id)&&!one.includes(b.id));
 for(const n of [1,2,3,4,5])assert.deepEqual(useSquad(g,n,true),one);
 const both=selectSquad(g,null,'tank',true);assert.ok(both.includes(b.id));
 a.state='wounded';const returned=useSquad(g,1);
 assert.ok(!returned.includes(a.id)&&!returned.includes(b.id));
 for(const id of returned)assert.ok(eligible(g,g.findControllable(id)));
 assert.deepEqual(selectSquad(g,{minX:-3,minZ:-3,maxX:-1,maxZ:-1}),[]);
 assert.equal(g.issueOrder(g.player,'retreat',{ids:g.front.selection}),0);
 assert.ok(!b.order);assert.ok(g.front.selecting);
});
test('orders are independent of range for a stored group and Shift appends without resetting a command',()=>{
 const g=battle(),[a,b]=foot(g),v=tank(g);
 a.x=g.width-500;a.z=g.depth/2;
 const ids=[a.id,v.id],p={ids,x:3700,z:850};
 assert.equal(g.issueOrder(g.player,'suppress',p),2);
 assert.equal(a.order.zone.x,p.x);assert.ok(!b.order);
 assert.equal(g.issueOrder(g.player,'spread',{ids,queue:true}),2);
 assert.equal(a.order.directive,'suppress');
 assert.equal(a.orderQueue.length,1);time(g,19);updateSquadOrders(g,g.units);
 assert.equal(a.order.directive,'spread');assert.equal(a.orderQueue.length,0);
 assert.notDeepEqual(a.order.point,v.order.point);assert.ok(!b.order);
 assert.equal(g.issueOrder(g.player,'repair',{ids}),1);
 assert.equal(v.order.directive,'repair');assert.ok(v.order.point);
});
test('covering withdrawal staggers the two teams, and taking over a guard clears its pending orders',()=>{
 const g=battle(),[a,b]=foot(g),ids=[a.id,b.id];
 assert.equal(g.issueOrder(g.player,'coverExit',{ids}),2);
 assert.deepEqual([a.order.kind,b.order.kind],['retreat','hold']);
 time(g,3.21);updateSquadOrders(g,g.units);
 assert.equal(b.order.kind,'retreat');
 const target=tank(g),p=escortTarget(g,{...target,targetId:target.id});
 assert.equal(p.targetId,target.id);assert.equal(g.issueOrder(g.player,'escort',{...p,ids}),2);
 const x=a.order.point.x;target.x=g.width/2;updateSquadOrders(g,g.units);
 assert.notEqual(a.order.point.x,x);
 g.issueOrder(g.player,'silent',{ids,queue:true});
 g.control(a);assert.ok(!a.order&&!a.orderQueue);
 target.hp=0;updateSquadOrders(g,g.units);assert.equal(b.order.directive,'silent');
});
test('explicit armor commands also apply in tower and breakthrough while preserving coalition ownership',()=>{
 for(const mode of ['Monster','Breakthrough']){
  const g=battle({mode,playerFaction:'US',coalitionFactions:['US','Europe','Russia']});
  const v=g.spawnUnit(0,{kind:'tank',x:360,z:g.depth/2,ownerFaction:'US'}),ids=[v.id];
  assert.ok(eligible(g,v));
  assert.equal(g.issueOrder(g.player,'silent',{ids}),1);
  g.step(1/60,{});assert.equal(v.order?.directive,'silent');
  if(mode==='Monster'){
   const ally=g.spawnUnit(0,{kind:'tank',ownerFaction:'Europe'});
   assert.equal(eligible(g,ally),false);assert.equal(g.issueOrder(g.player,'silent',{ids:[ally.id]}),0);
  }
 }
});
test('a cease-fire holds against a close contact instead of taking a free shot',()=>{
 const g=battle(),a=foot(g)[0],b=g.units.find(u=>u.team===1);
 g.units=[g.player,a,b];g.covers=[];a.x=2400;a.z=650;b.x=2680;b.z=650;
 a.cooldown=0;a.burstRest=0;a.ammo=50;
 assert.equal(g.issueOrder(g.player,'silent',{ids:[a.id]}),1);
 for(let i=0;i<8;i++)g.updateAI(a,1/60);
 assert.ok(!g.bullets.some(p=>p.unitId===a.id));assert.equal(a.ammo,50);
});
test('strength uses readiness, role and rank; movement is measured vs 30s, convoys include road bends',()=>{
 const g=battle(),a=foot(g)[0],v=tank(g);
 a.duty='rifle';a.z=v.z=g.depth/2;
 assert.equal(combatWeight(a),1);assert.equal(combatWeight(v),12);
 assert.deepEqual(visibleBalance(g,[a,v]),[[0,0],[13,0],[0,0]]);
 v.faults={gun:{}};assert.ok(combatWeight(v)<12);
 a.state='wounded';assert.equal(combatWeight(a),0);
 time(g,65);g.front.record.samples=[{at:35,edge:[410,750,null]},{at:65,edge:[590,290,98]}];
 assert.equal(trend(g,0),'↑180');assert.equal(trend(g,1),'↓460');assert.equal(trend(g,2),'');
 assert.equal(convoyEta(g,{x:20,z:100,terrainRoute:[{x:460,z:100},{x:460,z:320}]}),3);
});
test('different doctrines and automatic strike exclusion allow other sides and recovery after expiry',()=>{
 const g=battle({supportPlan:{style:'save'}}),p={x:2000,z:360},e={x:4000,z:400};
 assert.equal(new Set(factions.map(faction=>doctrine({faction}))).size,5);
 assert.equal(reserveFor(g,supportPolicy(g,true,'US'),true),500);
 markStrike(g,0,'a10',{},p);
 assert.deepEqual(availableTargets(g,0,[p,e]),[e]);assert.deepEqual(availableTargets(g,1,[p,e]),[p,e]);
 time(g,8);assert.deepEqual(availableTargets(g,0,[p,e]),[p,e]);assert.equal(g.front.strikes.length,0);
});

test('a lethal in-flight tank shell diverts a second shooter without overriding deliberate focus',()=>{
 const g=battle(),[a,b]=g.units.filter(u=>u.kind==='tank'&&!u.team);
 const list=g.units.filter(u=>u.team===1&&u.kind==='human').slice(0,2),[t,other]=list;
 g.covers=[];t.hp=90;
 const shot={weapon:'AbramsCannon',team:a.team,x:t.x-230,z:t.z};
 reserveShell(g,a,t,shot);g.bullets.push(shot);
 let picks=list.slice();coordinateFire(g,b,picks);assert.deepEqual(picks,[other]);
 b.order={kind:'focus'};picks=list.slice();coordinateFire(g,b,picks);assert.deepEqual(picks,list);
 b.order=null;g.bullets=[];picks=list.slice();coordinateFire(g,b,picks);assert.deepEqual(picks,list);
});
test('engineering, healing, ammunition and relay credits pay only for actual work',()=>{
 const g=battle(),[engineer,medic,radio,ammo,recipient]=foot(g),v=tank(g);
 g.units=[v,engineer,medic,radio,ammo,recipient];g.covers=[];
 for(const a of g.units){a.x=3200;a.z=420;}
 engineer.duty='engineer';medic.duty='medic';ammo.duty='ammo';radio.duty='radio';recipient.duty='rifle';
 recipient.hp-=45;v.hp-=150;
 for(let i=0;i<22;i++){time(g,g.time+.25);updateDuties(g,.25);}
 assert.equal(v.hp,v.maxHp);assert.equal(recipient.hp,recipient.maxHp);
 assert.equal(engineer.service.repairs,150);assert.equal(medic.service.aid,45);assert.equal(radio.service.relay,2);
 assert.equal(ammo.veteran.xp,0);recipient.ammoSource={id:ammo.id,portion:1};completeAmmoAssist(g,recipient);completeAmmoAssist(g,recipient);
 assert.equal(ammo.service.ammunition,1);assert.ok([engineer,medic,radio,ammo].every(u=>u.veteran.xp>0));
});
test('a nearby engineer will seek a damaged tank without ignoring an explicit order',()=>{
 const g=battle(),a=foot(g)[0],v=tank(g);
 g.units=[a,v];g.covers=[];v.hp*=.5;a.duty='engineer';v.x=3000;a.x=2550;a.z=v.z=1250;
 time(g,10);directFront(g);assert.equal(a.directed?.reason,'service');
 a.directed=null;a.order={kind:'hold'};time(g,11);g.front.planSide=0;directFront(g);assert.ok(!a.directed);
 a.exposedUntil=13;assert.equal(safeDuty(g,a),false);time(g,14);assert.ok(safeDuty(g,a));
});
test('kills, assists and support points are attributed separately, excluding an anonymous blast',()=>{
 const g=battle(),r=g.front.record,[a,b]=foot(g),t=g.units.find(u=>u.team===1);
 const flight={team:0,id:2010,planes:[{id:2011},{}],kind:'a10'};
 time(g,8);recordCall(g,flight,{cost:200,label:'扫射'},'a10');
 assert.ok(!r.callById.has(undefined));
 recordImpact(g,t,{team:0},7,'blast');assert.equal(r.calls[0].damage,0);
 recordImpact(g,t,a,28,'bullet');recordImpact(g,t,b,12,'bullet');
 const round={team:0,reportSupport:'a10',sourceId:2011};
 recordImpact(g,t,round,90,'bullet');resolveCombat(g,t,round,true,15);
 assert.equal(r.roster.get(a.id).assists,0);assert.equal(r.calls[0].downs,1);
 t.state='wounded';resolveCombat(g,t,null,false,20);
 assert.equal(r.calls[0].kills,1);assert.equal(r.calls[0].damage,90);assert.equal(r.calls[0].points,35);
 for(const u of [a,b]){assert.equal(r.roster.get(u.id).assists,1);assert.equal(u.service.assists,1);}
 assert.equal(r.indirectKills,1);
});
test('recent hits expire after ten seconds and repeated impacts from one source merge',()=>{
 const g=battle(),p=g.player,foe=g.units.find(u=>u.team===1);
 time(g,1);recordImpact(g,p,foe,2,'bullet');time(g,15);recordImpact(g,p,foe,20,'bullet');
 time(g,15.2);recordImpact(g,p,foe,70,'bullet');resolveCombat(g,p,foe,false,0);
 assert.equal(g.front.record.loss.hits.length,1);assert.equal(g.front.record.loss.hits[0].amount,90);
 assert.ok(Number.isFinite(g.front.record.bearings.at(-1).theta));
});
test('a last contact stays put after leaving visibility and expires after 15 s',()=>{
 const g=battle({weather:'night'}),p=g.player,t=g.units.find(u=>u.team!==p.team);
 g.units=[p,t];p.z=t.z=g.depth/2;p.x=420;t.x=610;
 time(g,1);sampleField(g);const last=g.front.record.contacts.get(t.id);
 assert.equal(last?.x,610);t.x=g.width-220;time(g,3);sampleField(g);
 assert.equal(g.front.record.contacts.get(t.id)?.x,610);time(g,17);sampleField(g);
 assert.equal(g.front.record.contacts.has(t.id),false);
});
test('career is local per match and medals cannot be granted by repeating the report or watching',()=>{
 const g=battle(),c=defaultCareer();
 time(g,100);sampleField(g);assert.deepEqual(updateCareer(c,g,'b'),[]);
 g.finish(0);const earned=updateCareer(c,g,'b');assert.ok(earned.includes('初战告捷'));
 assert.deepEqual(updateCareer(c,g,'b'),[]);assert.equal(c.wins,1);assert.equal(c.matches,1);
 g.config.playerTeam=-1;assert.deepEqual(updateCareer(c,g,'c'),[]);assert.equal(c.matches,1);
});
test('mass battle presentation merges far flashes only within a layer and resets every frame',()=>{
 const g=battle(),r={game:g,massBattle:true,scale:1,width:1280,height:720,camera:{zoom:1},project:()=>({x:630,y:360})};
 const near={x:630,y:360},far={x:24,y:24};
 beginBattleLights(r);for(let i=0;i<3;i++)assert.equal(overlappingEffect(r,near,7,24),false);
 assert.equal(overlappingEffect(r,far,7,24),false);assert.equal(overlappingEffect(r,far,7,24),true);
 assert.equal(overlappingEffect(r,far,8,24),false);beginBattleLights(r);
 assert.equal(overlappingEffect(r,far,7,24),false);
});

test('mass battle sound only combines adjacent distant repeats on the same side',async()=>{
 const sound=new GameAudio(),node=()=>({connect(){},gain:{value:0},pan:{value:0}});
 sound.output={};sound.massBattle=true;
 sound.context={state:'running',currentTime:1,createGain:node,createStereoPanner:node,createBufferSource(){return {...node(),start(){}};}};
 sound.buffers.set('AK',{});
 const listener={x:1200,z:250},shot=x=>sound.play('AK',x,250,listener,true);
 assert.ok(await shot(200));assert.ok(!await shot(210));assert.ok(await shot(2200));
 assert.ok(await shot(1180));assert.ok(await shot(1181));sound.context.currentTime+=.1;assert.ok(await shot(200));
});
test('an interrupted round keeps RNG, actor references, contact history, orders, gun mounts and promotion owners',()=>{
 const g=battle(),v=tank(g),[a]=foot(g);
 g.front.selection=[a.id,v.id];useSquad(g,2,true);g.issueOrder(g.player,'spread',{ids:[a.id,v.id]});
 for(let i=0;i<12;i++)g.step(1/60,{});
 const copy=battle();restore(copy,structuredClone(snapshot(g)));
 const w=tank(copy);
 assert.notEqual(v,w);assert.equal(w.cannon.weaponVehicle,w);assert.equal(w.coax.weaponVehicle,w);
 assert.equal(copy.veterancy.live.get(w.id),w);assert.deepEqual(copy.front.groups,g.front.groups);
 assert.deepEqual(copy.front.record.contacts,g.front.record.contacts);
 for(let i=0;i<60;i++){
  const input={fire:i>30,aim:{x:960.125,z:800}};
  g.step(1/60,input);copy.step(1/60,input);
 }
 const record=d=>[d.rng,d.state.kills,d.units.map(u=>[u.id,u.x,u.z,u.h,u.hp,u.targetId,u.veteran?.xp])];
 assert.deepEqual(record(g),record(copy));
 assert.throws(()=>restore(copy,{format:'old'}),/不兼容/);
});
test('compressed input preserves subpixel aim and back-seeking cannot execute an order twice',async()=>{
 const g=battle(),[a]=foot(g),t=startRecording(g),fixed={moveZ:-.3,aim:{x:1242.00000031,z:1111.111111111,h:14.54,viewX:827.423}};
 let cut;
 for(let i=0;i<55;i++){
  if(i===8||i===15||i===25){
   const k=i===8?'spread':i===15?'coverExit':'silent',p={ids:[a.id],queue:true};
   journal(g,'order',k,p);g.issueOrder(g.player,k,p);
   if(i===15){cut=structuredClone(snapshot(g));cut.eventCount=t.events.length;t.cuts=[i];}
  }
  const input={...fixed,prone:i>24};recordInput(g,input);g.step(1/60,input);
 }
 assert.equal(t.inputs.length,2);assert.deepEqual(unpackInputs(packInputs(t.inputs)),t.inputs);
 const d=battle(),r=openPlayback(d,t),state=h=>[h.rng,h.player.x,h.player.z,h.units.find(u=>u.id===a.id).orderQueue.map(o=>o.task)];
 while(r.advance()){}assert.deepEqual(state(d),state(g));
 await r.jump(19,async()=>structuredClone(cut));assert.equal(state(d).at(-1).length,1);
 await r.jump(54);r.advance();assert.deepEqual(state(d),state(g));assert.ok(r.ended);
});
test('playback can fall back to the initial state when a stored keyframe is missing',async()=>{
 const g=battle(),t=startRecording(g);
 for(let i=0;i<30;i++){recordInput(g,{});g.step(1/60,{});}
 t.cuts=[9];const v=openPlayback(battle(),t);await v.jump(17);assert.equal(v.tick,17);
 await v.jump(11,async()=>{throw Error('No frame');});assert.equal(v.tick,11);
 assert.throws(()=>openPlayback(g,{...t,format:'mismatch'}),/不兼容/);
});
