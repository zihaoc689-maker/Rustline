import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Renderer} from '../renderer.js';
import {INCENDIARY_RULES as F,MISSILE_RULES as M,missilePose,updateTacticalSupport} from '../tactical-support.js';
import {Game} from '../engine.js';
import {AIRCRAFT_TRAIL_SECONDS} from '../aircraft-trail-art.js';
import {drawBurningUnit,drawBurningZone,drawIncendiaryAirstrike} from '../incendiary-art.js';
import {THERMOBARIC_RULES as T} from '../incendiary-support.js';
import {TYPHOON_RULES} from '../typhoon-cluster.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from '../reference-aircraft-layout.js';
const assets=JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
const midFlight=M.WARNING_SECONDS+M.FLIGHT_SECONDS/2,arrival=M.WARNING_SECONDS+M.FLIGHT_SECONDS;
function fixture(){
 const calls=[],ctx=new Proxy({},{get:(_,key)=>(...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),key);calls.push([key,...args]);},set:()=>true});
 const u={id:1,x:1000,z:380,h:0,hp:1200,maxHp:1200,team:0,facing:1,kind:'human',faction:'Normal',weapon:'Gatling',supportRole:'heavy',aimX:1500,aimZ:380,state:'idle',anim:'idle'};
 const game={width:2600,depth:760,time:4,player:u,units:[u]},canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,game,{...assets,atlas:{}});r.assets={...assets,atlas:{}};return {r,u,calls};
}

test('GAU-8 hits rise into dust after the flash and stop drawing after their lifetime',()=>{
 const {r,calls}=fixture();
 const impact={type:'a10CannonImpact',x:1000,z:380,h:0,sourceId:265,duration:1.10};
 const paint=(age,props={})=>{
  calls.length=0;
  r.effect({...impact,...props,life:impact.duration-age});
  return calls.filter(([method])=>method==='fillRect');
 };
 const flash=paint(.03);
 const lifting=paint(.32);
 const highest=items=>Math.min(...items.map(([,x,y])=>y));
 assert.ok(flash.length>lifting.length&&lifting.length>=15);
 assert.ok(highest(lifting)<highest(flash));
 assert.deepEqual(lifting,paint(.32));
 assert.equal(paint(.2,{x:10000}).length,0);
 const lingering=paint(.9),origin=r.project(impact);
 assert.ok(lingering.length>=15&&highest(lingering)<origin.y-140*origin.scale);
 assert.equal(paint(1.11).length,0);
 r.project=()=>({...origin,y:r.height+150*origin.scale});
 assert.ok(highest(paint(.9))<r.height);
});

test('GAU-8 armor hits throw nine tall, narrow sparks back toward the round approach',()=>{
 const {r}=fixture(),sparks=[];
 r.line=(from,to,color,width)=>sparks.push({from,to,color,width});
 const armorContact={x:1000,z:380,h:95},impact={type:'a10CannonImpact',x:1000,z:380,h:0,armorContact,sourceId:272,duration:1.1};
 r.effect({...impact,life:1.04});
 const origin=r.project(armorContact);
 assert.equal(sparks.length,18);
 assert.equal(new Set(sparks.map(({to})=>`${to.x},${to.y}`)).size,9);
 assert.ok(sparks.every(({from})=>Math.hypot(from.x-origin.x,from.y-origin.y)<1e-6));
 for(const side of [-1,1]){
  sparks.length=0;
  r.effect({...impact,life:.9,armorApproach:{x:side*700,z:0,h:130}});
  assert.equal(sparks.length,18);
  assert.ok(sparks.every(({to})=>side*(to.x-origin.x)>0&&to.y<origin.y));
  assert.ok(sparks.some(({to})=>to.y<origin.y-95*origin.scale));
  const xs=sparks.map(({to})=>to.x);
  assert.ok(Math.max(...xs)-Math.min(...xs)<70*origin.scale);
  assert.ok(sparks.every(({width})=>width<=4*origin.scale));
 }
 sparks.length=0;
 r.effect({...impact,life:.63});
 assert.equal(sparks.length,0);
});

test('signal tower is painted at the objective with a live beacon, damage meter and collapsed mast',()=>{
 const {r,calls}=fixture(),tower={x:1000,z:380,radius:76,hp:100000,maxHp:100000,endsAt:900};
 const geometry=()=>calls.filter(([method])=>method==='lineTo');
 const alive=r.signalTower(tower),intactBeamCount=geometry().length;
 assert.deepEqual(alive,{destroyed:false,hit:false,fraction:1});
 assert.ok(intactBeamCount>100);
 assert.ok(calls.some(([method,text])=>method==='fillText'&&text==='联军信号塔'));
 calls.length=0;
 Object.assign(tower,{hp:20000,lastHitAt:r.game.time});
 assert.deepEqual(r.signalTower(tower),{destroyed:false,hit:true,fraction:.2});
 calls.length=0;
 tower.hp=0;
 assert.deepEqual(r.signalTower(tower),{destroyed:true,hit:false,fraction:0});
 assert.ok(geometry().length<intactBeamCount);
 assert.ok(calls.some(([method,text])=>method==='fillText'&&text==='信号塔失守'));
 calls.length=0;
 assert.equal(r.signalTower({...tower,x:9000}),null);
 assert.equal(calls.length,0);
});

test('Su-34 blast expands a wide pixel fireball and a bright pressure band before the smoke clears',()=>{
 const {r,calls}=fixture(),area={x:1000,z:380,radius:T.RADIUS,impactAt:1,impacted:true,burstId:1701};
 const rings=[],groundRing=r.groundRing.bind(r);
 r.groundRing=(x,z,radius,color,fill)=>{rings.push({radius,color});groundRing(x,z,radius,color,fill);};
 const drawAt=age=>{
  rings.length=calls.length=0;
  return drawIncendiaryAirstrike(r,{attackPattern:'thermobaric',age:1+age,areas:[area]}).bursts[0];
 };
 const fireball=drawAt(.09);
 assert.ok(fireball.flash&&fireball.fireballRadius>T.BURST_RADIUS&&fireball.wavePatches===0);
 assert.ok(fireball.embers>=30&&fireball.plumes>11);
 assert.ok(calls.filter(c=>c[0]==='fillRect').length>100);
 const expanding=drawAt(T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS/2);
 assert.ok(!expanding.flash&&Math.abs(expanding.waveRadius-T.RADIUS/2)<1e-7&&expanding.wavePatches===40);
 assert.ok(rings.some(p=>p.color==='#ffdeb0'&&p.radius===expanding.waveRadius));
 const completed=drawAt(T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS+.01);
 assert.equal(completed.waveRadius,T.RADIUS);
 assert.equal(completed.fireballRadius,0);
 const smoke=drawAt(1.12);
 assert.equal(smoke.wavePatches,0);
 assert.equal(smoke.embers,0);
 assert.ok(smoke.plumes>11);
 assert.equal(drawAt(T.VISUAL_SECONDS+.001),undefined);
});
test('heavy infantry draws armor and a six-barrel gun across live, wounded and death states',()=>{
 for(const state of ['idle','walk','run','fire','reload','wounded','death','heal','melee','victory']){
  const {r,u,calls}=fixture();Object.assign(u,{state,anim:state,moving:state==='walk'||state==='run',hp:state==='death'?0:1200,reloadTime:state==='reload'?2:0,reloadDuration:4.8});
  r.unit(u);assert.ok(calls.some(c=>c[0]==='drawImage'),state);assert.ok(calls.filter(c=>c[0]==='fillRect').length>(['wounded','death'].includes(state)?4:20),state);
  assert.equal(r.boxes.length,1,state);
 }
});
test('Gatling muzzle tracks the pointer on both sides using its extended barrel pivot',()=>{
 const {r,u}=fixture();for(const facing of [1,-1])for(const dy of [-100,0,100]){
  u.facing=facing;const p=r.project(u.x,u.z,67.62);r.pointer={x:p.x+facing*400,y:p.y+dy};
  const pose=r.aimPose(u),dx=r.pointer.x-pose.p.x,py=r.pointer.y-pose.p.y,mx=pose.muzzle.x-pose.p.x,my=pose.muzzle.y-pose.p.y;
  assert.ok(Math.abs(dx*my-py*mx)<.0001);assert.ok(dx*mx+py*my>0);
 }
});

test('heavy body remains 1.3 times wide and scales to 1.4 times tall around its foot pivot',()=>{
 const {r,u,calls}=fixture();r.game.faction=()=> 'US';
 const base={...u,supportRole:undefined,weapon:'Gatling',faction:'US'},heavy={...u,faction:'US'};
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
 for(const actor of [base,heavy]){
  calls.length=0;r.unit(actor);
  const p=r.project(actor.x,actor.z,actor.h);
  assert.deepEqual(calls.find(([name])=>name==='translate').slice(1),[r.snap(p.x),r.snap(p.y)]);
 }
 const [ordinary,armored]=r.boxes;
 close(armored.w,ordinary.w*1.3);close(armored.h,ordinary.h*1.4);
 for(const crouched of [false,true]){
  base.crouched=heavy.crouched=crouched;
  const a=r.aimPose(base),b=r.aimPose(heavy);
  close(b.h,1.4*a.h);close(b.s,a.s);
  close(Math.hypot(b.muzzle.x-b.p.x,b.muzzle.y-b.p.y),Math.hypot(a.muzzle.x-a.p.x,a.muzzle.y-a.p.y));
  heavy.mounted={};close(r.aimPose(heavy).h,a.h);heavy.mounted=null;
 }
});

test('attached flames rise and widen with a heavy unit, with no change to world coordinates',()=>{
 const {r,u}=fixture(),project=r.project.bind(r),points=[];
 r.project=(x,z,h)=>{points.push({x,z,h});return project(x,z,h);};
 const far={...u,burning:{remaining:2}},infantry={...far,supportRole:undefined};
 for(const [state,crouched,height] of [['idle',false,40],['idle',true,25],['wounded',false,13]]){
  Object.assign(far,{state,crouched});Object.assign(infantry,{state,crouched});
  points.length=0;drawBurningUnit(r,infantry);const regular=points.slice();
  points.length=0;drawBurningUnit(r,far);const heavy=points.slice();
  assert.deepEqual(regular[0],{x:u.x,z:u.z,h:height});
  assert.deepEqual(heavy[0],{x:u.x,z:u.z,h:height*1.4});
  assert.ok(Math.min(...heavy.map(p=>p.x))<Math.min(...regular.map(p=>p.x)));
  assert.ok(Math.max(...heavy.map(p=>p.x))>Math.max(...regular.map(p=>p.x)));
 }
});

test('modern army soldiers and their heavy reserve use their own body frames across animation states',()=>{
 for(const faction of ['US','Russia','Europe']){
  const {r,u,calls}=fixture();r.game.faction=()=>faction;
  for(const heavy of [false,true])for(const [state,moving] of [['idle',false],['run',true],['crouch',false],['reload',false],['wounded',false],['death',false]]){
   Object.assign(u,{faction:heavy&&state==='idle'?'Normal':faction,weapon:heavy?'Gatling':'AK',supportRole:heavy?'heavy':null,
    state,anim:state,moving,running:moving,crouched:state==='crouch',reloadTime:state==='reload'?1:0,reloadDuration:3,hp:state==='death'?0:1200});
   calls.length=0;r.unit(u);
   const aiming=state!=='wounded'&&state!=='death',key=`${faction}/${heavy?'HeavyBody':aiming?'Body':'AK'}`;
   const bodyFrames=assets.animations[key][state].map(frame=>assets.frames[frame]);
   const draw=calls.find(c=>c[0]==='drawImage'),atlasPose=bodyFrames[0];
   if(state!=='reload')assert.deepEqual(draw.slice(2,6),[atlasPose.x,atlasPose.y,atlasPose.w,atlasPose.h]);
   else assert.ok(bodyFrames.some(frame=>frame.x===draw[2]&&frame.y===draw[3]));
   if(heavy)assert.equal(calls.some(c=>c[0]==='fillRect'&&c[3]===43),aiming,'only live, aimed poses draw the separate Gatling');
   if(!heavy&&state==='reload'){
    const armDraw=calls.filter(c=>c[0]==='drawImage')[1];
    const armFrames=assets.animations[`${faction}/Arms/AK`].reload.map(frame=>assets.frames[frame]);
    assert.ok(armFrames.some(frame=>frame.x===armDraw[2]&&frame.y===armDraw[3]));
   }
  }
 }
});
test('armored support and single-missile warnings render finite geometry and target previews',()=>{
 for(const team of [0,1])for(const age of [0,M.WARNING_SECONDS-.3,midFlight,arrival,arrival+.8]){
  const {r,calls}=fixture();r.clock=age;r.armoredVehicle({x:1200,z:380,team,direction:team?-1:1,aimX:team?800:1700,aimZ:340,lastShotAt:3.95});
  const call={id:20,x:1300,z:380,team,age};r.missileGround(call);r.missile(call);
  for(const kind of ['missile','armor']){r.supportTarget={kind,x:1300,z:380,radius:kind==='missile'?M.BLAST_RADIUS:170,team};r.targeting();}
  assert.equal(calls.filter(c=>c[0]==='drawImage').length,0);assert.ok(calls.filter(c=>c[0]==='fillRect').length>200);assert.ok(calls.some(c=>c[0]==='fillText'));
 }
});

test('the one incoming missile renders its actual shared three-dimensional pose and stops at impact',()=>{
 for(const team of [0,1]){
  const {r}=fixture(),game=new Game({mode:'Battle',playerTeam:0,leftFaction:'US',rightFaction:'US',seed:1301});game.units=[];game.covers=[];game.vehicles=[];game.state.support.points[team]=80;game.requestSupport(team,'missile',{x:1950,z:570});r.game=game;
  const call=game.supports[0];assert.equal(r.missile(call),null);updateTacticalSupport(game,midFlight);const pose=missilePose(call),shape=r.missile(call);assert.ok(shape&&shape.visible);assert.deepEqual(shape.screenTip,r.project(pose.x,pose.z,pose.h));assert.equal(shape.x,pose.x);assert.equal(shape.z,pose.z);assert.equal(shape.h,pose.h);assert.equal(shape.smokeManaged,true);
  updateTacticalSupport(game,M.WARNING_SECONDS+M.FLIGHT_SECONDS-call.age);assert.equal(r.missile(call),null);const impact=game.effects.find(e=>e.type==='missileExplosion');assert.equal(impact.x,call.x);assert.equal(impact.z,call.z);assert.equal(game.events.filter(e=>e.type==='explosion'&&e.kind==='missile').length,1);
 }
});

test('missile art follows warning, flight and impact boundaries without any legacy shell schedule',()=>{
 const {r,calls}=fixture(),call={id:41,x:1300,z:380,team:0};
 for(const [age,visible]of [[0,false],[M.WARNING_SECONDS-.01,false],[M.WARNING_SECONDS,true],[midFlight,true],[arrival-.001,true],[arrival,false],[arrival+.5,false]])assert.equal(!!r.missile({...call,age}),visible,`age ${age}`);
 assert.equal(r.missileGround({...call,age:0}).warning,true);assert.ok(calls.some(([method,label])=>method==='fillText'&&label==='导弹锁定 2s'));
 const launchAge=Array.from({length:120}).reduce(sum=>sum+1/60,0);assert.equal(r.missileGround({...call,age:launchAge}).warning,false);assert.ok(r.missile({...call,age:launchAge}));
 const mirrored={...call,team:1,age:midFlight},a=r.missile({...call,age:midFlight}),b=r.missile(mirrored);assert.equal(a.direction,1);assert.equal(b.direction,-1);assert.equal(a.h,b.h);assert.ok(a.x<call.x&&b.x>call.x);
});

test('missile explosions use bounded staged pixel flash, smoke, fragments and ground pressure without atlas sprites',()=>{
 for(const team of [0,1])for(const age of [0,.07,.2,.65,1.25,1.49]){
  const {r,calls}=fixture(),shape=r.effect({type:'missileExplosion',x:1300,z:380,team,sourceId:58,radius:300,duration:1.5,life:1.5-age});assert.equal(shape.expired,false);assert.equal(shape.debris,24);assert.equal(shape.dustPuffs,12);assert.ok(shape.smokePuffs<=18&&shape.fireballs<=9);assert.ok(shape.shockRadius>=36&&shape.shockRadius<=342);assert.ok(calls.filter(c=>c[0]==='fillRect').length>60);assert.equal(calls.filter(c=>c[0]==='drawImage').length,0);assert.equal(calls.filter(c=>c[0]==='save').length,calls.filter(c=>c[0]==='restore').length);
  if(age===0)assert.ok(shape.fireballs>0);if(age>.6)assert.equal(shape.smokePuffs,18);
 }
 const {r,calls}=fixture();assert.equal(r.effect({type:'missileExplosion',x:1300,z:380,radius:300,duration:1.5,life:0}).expired,true);assert.equal(calls.length,0);
});

test('edge-selected missiles render the same impact point while ordinary grenade sprites keep their old size',()=>{
 const {r,calls}=fixture(),game=new Game({mode:'Battle',playerTeam:0,seed:1301});game.units=[];game.covers=[];game.state.support.points[0]=80;game.requestSupport(0,'missile',{x:25,z:25});updateTacticalSupport(game,arrival);const impact=game.effects.find(e=>e.type==='missileExplosion');assert.equal(impact.x,25);assert.equal(impact.z,25);r.game=game;r.effect(impact);
 const effect={type:'explosion',x:1300,z:380,h:0,life:.3},draw=e=>{calls.length=0;r.effect(e);return calls.find(c=>c[0]==='drawImage');},scale=r.project(effect.x,effect.z).scale;
 const grenade=draw({...effect,radius:235}),unknown=draw({...effect,radius:999});assert.equal(grenade[8],64*3.4*scale);assert.equal(unknown[8],grenade[8]);
});

function airTrailFixture(kind,team=0,faction='US'){
 const {r,calls}=fixture(),g=new Game({mode:'Battle',playerTeam:-1,seed:1450,[team===0?'leftFaction':'rightFaction']:faction});
 g.units=[];g.covers=[];g.vehicles=[];g.state.support.points[team]=1000;r.game=g;
 Object.assign(r.camera,{x:g.width/2,z:850,zoom:.45,follow:false,followPlayer:false});
 const point={x:g.width/2,z:850},areas=[{...point,x:point.x-550},point,{...point,x:point.x+550}];
 assert.ok(g.requestSupport(team,kind,kind==='a10'||faction==='Europe'?point:{areas}).ok);
 return {r,calls,g,s:g.supports[0],advance:dt=>{g.state.time+=dt;updateTacticalSupport(g,dt);}};
}

test('all six jets draw two wakes from their registered wingtips along both passes',()=>{
 for(const kind of ['a10','incendiary'])for(const faction of ['US','Russia','Europe'])for(const team of [0,1]){
  const {r,advance,s,calls}=airTrailFixture(kind,team,faction);
  assert.equal(r.aircraftTrails().trails,0,'no trail before movement');
  advance(kind==='a10'&&faction==='US'?3.65:2.85);
  const drawn=r.aircraftTrails();assert.equal(drawn.trails,kind==='a10'?4:6);
  assert.ok(drawn.drawnSegments>0);assert.ok(drawn.segments<120);
  assert.deepEqual(r.aircraftTrails(),drawn,'rendering again at the same age does not accumulate wake');
  const direction=team===0?1:-1;
  for(const path of drawn.paths){
   const plane=s.planes.find(p=>p.id===path.planeId);
   assert.equal(path.attached,true);assert.equal(path.kind,kind);
   assert.ok((path.head.x-path.tail.x)*direction>0);
   const wingtip=REFERENCE_AIRCRAFT[plane.model].wingtips[path.wingtip];
   assert.deepEqual(path.head,{...referenceAircraftPoint(plane,plane.model,wingtip),fade:0});
   if(plane.model==='a10'&&plane.index===0)assert.ok(path.head.h-path.tail.h>80,'the wingtip wake records the climb');
  }
  calls.length=0;r.draw();assert.ok(calls.some(call=>call[0]==='fill'),'normal renderer entry produces wake polygons');
 }
});

test('departed trails persist independently, fade even off-camera, and clear on restart or rewind',()=>{
 for(const kind of ['a10','incendiary']){
  const {r,g,s,advance}=airTrailFixture(kind);
  const exit=s.planes.at(-1).exitAt,id=s.planes.at(-1).id;
  advance(exit-.2);const attached=r.aircraftTrails().paths.find(p=>p.planeId===id);assert.ok(attached?.attached);
  advance(.4);const detached=r.aircraftTrails().paths.find(p=>p.planeId===id);
  assert.ok(detached&&!detached.attached&&detached.opacity<attached.opacity);
  g.supports=[];r.camera.x=1e5;
  advance(.2);const offCamera=r.aircraftTrails(),faded=offCamera.paths.find(p=>p.planeId===id);
  assert.ok(faded&&!faded.attached&&faded.opacity<detached.opacity);assert.equal(offCamera.drawnSegments,0);
  advance(AIRCRAFT_TRAIL_SECONDS);assert.equal(r.aircraftTrails().trails,0);
  g.restart({seed:1450});g.state.support.points[0]=1000;
  const point={x:g.width/2,z:850};
  const strikeTarget=kind==='a10'?point:{areas:[point,{...point,x:point.x-550},{...point,x:point.x+550}]};
  assert.ok(g.requestSupport(0,kind,strikeTarget).ok);
  advance(2);assert.ok(r.aircraftTrails().trails>0);
  g.state.time=0;g.supports=[];assert.equal(r.aircraftTrails().trails,0,'clock rewind discards old wake');
  g.state.support.readyAt[0][kind]=0;
  assert.ok(g.requestSupport(0,kind,strikeTarget).ok);
  advance(2);assert.ok(r.aircraftTrails().trails>0);
  g.restart({seed:1450});assert.equal(r.aircraftTrails().trails,0,'restart discards old wake');
 }
});

test('incendiary impact draws an expanding fire wave and ends with the larger ground fire still active',()=>{
 const {r,s,g,advance,calls}=airTrailFixture('incendiary');
 advance(s.areas[0].impactAt+.035);
 const zone=g.incendiaryZones[0];
 const first=drawBurningZone(r,zone);
 assert.ok(first.igniting&&first.waveRadius>59&&first.waveRadius<100);assert.equal(first.wavePatches,24);assert.equal(first.impactEmbers,30);
 assert.ok(calls.filter(c=>c[0]==='fill').length>=first.wavePatches*2);
 const camera={...r.camera},local={x:zone.x,z:zone.z};Object.assign(r.camera,local);
 const near=r.updateShake();assert.ok(Math.hypot(near.x,near.y)>0&&Math.hypot(near.x,near.y)<=10+1e-8);
 assert.equal(r.camera.x,local.x);r.camera.x+=2200;
 const distant=r.updateShake();assert.ok(Math.hypot(distant.x,distant.y)<Math.hypot(near.x,near.y));
 g.state.paused=true;assert.deepEqual(r.updateShake(),{x:0,y:0});
 assert.deepEqual(drawBurningZone(r,zone),drawBurningZone(r,zone));
 g.state.paused=false;Object.assign(r.camera,camera);
 advance(.2);const second=drawBurningZone(r,zone);assert.ok(second.igniting&&second.waveRadius>first.waveRadius+60&&second.waveRadius<F.RADIUS);
 advance(.3);calls.length=0;const after=drawBurningZone(r,zone);
 assert.equal(after.igniting,false);assert.equal(after.waveRadius,0);assert.equal(after.flames,22);assert.equal(after.radius,297);
 assert.ok(calls.filter(([name])=>name==='fillRect').length>=after.flames*16);
 assert.ok(!calls.some(([name])=>name==='closePath'),'lingering flames draw no closed perimeter');
 assert.ok(Math.hypot(...Object.values(r.updateShake()))>0,'the second bomb can still shake the camera');
 advance(.1);
 assert.deepEqual(r.updateShake(),{x:0,y:0});
});

test('overlapping Typhoon bomblets have a separate 5.5 pixel shake limit',()=>{
 const {r}=fixture(),{x,z}=r.camera,cap=TYPHOON_RULES.BOMBLET_SHAKE_CAP;
 const cluster=Array.from({length:9},(_,i)=>({type:'cameraShake',kind:'typhoonBomblet',x,z,life:.14,duration:.14,
  strength:TYPHOON_RULES.BOMBLET_SHAKE_STRENGTH,startedAt:4,sourceId:i*9,allowAfterVictory:true}));
 const length=()=>{const p=r.updateShake();return Math.hypot(p.x,p.y);};
 r.game.effects=cluster.slice(0,1);
 assert.ok(length()>0&&length()<cap);
 r.game.effects=cluster;
 assert.ok(Math.abs(length()-5.5)<1e-7);
 r.game.effects=[...cluster,{...cluster[0],kind:'rafaleGuided',strength:9,maxPixels:12}];
 assert.ok(length()>8&&length()<=12+1e-7);
});
