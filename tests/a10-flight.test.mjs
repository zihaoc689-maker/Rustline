import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {MAPS} from '../battlefields.js';
import {SUPPORTS,updateTacticalSupport} from '../tactical-support.js';
import {SU25_PATTERN,factionSupportDefinition} from '../faction-support.js';
import {A10_RULES as A,SU25_RULES,aircraftPose,aircraftMuzzle,aircraftLocalPoint,insideAirstrike,normalizeAirstrikeTarget} from '../air-support.js';
import {REFERENCE_AIRCRAFT} from '../reference-aircraft-layout.js';
import {airstrikeForwardPoint} from '../fortifications.js';

const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);
const A10_TOTAL_ROUNDS=482;
function scene(team=0,target={x:1950,z:570},map=1,seed=1150){
 const g=new Game({mode:'Battle',map,playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed});g.units=[];g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];g.state.support.points[team]=1000;
 const rect=normalizeAirstrikeTarget(target,g);
 const result=g.requestSupport(team,'a10',airstrikeForwardPoint(g,team,rect,rect.width/2));assert.equal(result.ok,true);return {g,s:g.supports[0]};
}

function assertScattered(rounds,strike,depthCoverage){
 const depths=rounds.map(p=>p.targetZ);
 const uniqueDepths=new Set(depths.map(z=>Math.round(z*10))).size;
 assert.ok(uniqueDepths>rounds.length*.9,'impacts do not repeat a few perfectly straight rows');
 assert.ok(Math.max(...depths)-Math.min(...depths)>depthCoverage*strike.depth,'the aircraft still covers its half of the rectangle');
 const gaps=rounds.slice(1).map((p,i)=>p.targetX-rounds[i].targetX);
 assert.ok(Math.max(...gaps)-Math.min(...gaps)>.03*strike.width,'spacing along the sweep varies as well');
}

test('both flights begin firing 1400 units before the rectangle, at 1.2 and 2.2 seconds',()=>{
 for(const team of [0,1]){
  const {g,s}=scene(team),direction=team?-1:1,nearEdge=s.x-direction*s.width/2;
  updateTacticalSupport(g,1.199);assert.deepEqual(s.planes.map(p=>p.cannonShots),[0,0]);
  updateTacticalSupport(g,.001);assert.deepEqual(s.planes.map(p=>p.cannonShots),[1,0]);
  const first=s.projectiles[0];near(first.bornAt,1.2);assert.ok(first.h<aircraftPose(s,0,1.2).h,'nose is below the diving aircraft');
  near((nearEdge-aircraftPose(s,0,1.2).x)*direction,1400);assert.ok((first.targetX-first.originX)*direction>850,'fire travels forward from the advanced entry point into the rectangle');
  updateTacticalSupport(g,.10025);assert.equal(s.planes[0].rocketShots,0);updateTacticalSupport(g,.001);const rocket=s.projectiles.find(p=>p.kind==='rocket');near(rocket.bornAt,1.30125);
  updateTacticalSupport(g,.89775);assert.equal(s.planes[1].cannonShots,0);updateTacticalSupport(g,.001);assert.equal(s.planes[1].cannonShots,1);
  const second=s.projectiles.find(p=>p.planeId===s.planes[1].id&&p.kind==='cannon');near(second.bornAt-first.bornAt,1);near((nearEdge-aircraftPose(s,1,2.2).x)*direction,1400);
  updateTacticalSupport(g,.10125);const secondRocket=s.projectiles.find(p=>p.planeId===s.planes[1].id&&p.kind==='rocket');near(secondRocket.bornAt-rocket.bornAt,1);
  near(A.WARNING_SECONDS,1.2);near(A.PLANE_STAGGER,1);
 }
});

test('real altitude dives through early firing, levels out, then climbs above the battlefield without phase jumps',()=>{
 for(const team of [0,1])for(const index of [0,1]){
  const {s}=scene(team),{attackStart:start,attackEnd:end,entryAt:entry,exitAt:exit}=s.planes[index],offset=index*40;
  const samples=[entry,start,start+A.DIVE_SECONDS,end,(end+exit)/2,exit].map(age=>aircraftPose(s,index,age));
  [360,260,140,140,320,500].forEach((h,i)=>near(samples[i].h,h+offset));
  const direction=team?-1:1,nearEdge=s.x-direction*s.width/2;
  near(samples[1].x,nearEdge-direction*1400);near((samples[3].x-samples[1].x)*direction,(s.width+1400-250)*.855*.9);
  assert.equal(aircraftPose(s,index,entry-.0001).visible,false);assert.equal(samples[0].visible,true);assert.equal(samples[5].visible,true);assert.equal(aircraftPose(s,index,exit+.0001).visible,false);
  assert.ok(aircraftPose(s,index,entry+.3).pitch>0);assert.ok(aircraftPose(s,index,start+.3).pitch>0);near(aircraftPose(s,index,start+1.2).pitch,0);assert.ok(aircraftPose(s,index,end+.5).pitch<0);near(samples[5].pitch,0);
  for(const boundary of [start,start+A.DIVE_SECONDS,end]){
   const at=aircraftPose(s,index,boundary),before=aircraftPose(s,index,boundary-1e-6),after=aircraftPose(s,index,boundary+1e-6);
   near(before.h,after.h,.001);near(before.x,after.x,.005);near(before.pitch,after.pitch,.00001);
   near((at.x-before.x)/1e-6,(after.x-at.x)/1e-6,.02);
  }
  for(let age=entry;age<=exit;age+=.02){const p=aircraftPose(s,index,age);assert.ok([p.x,p.z,p.h,p.pitch,p.phaseProgress].every(Number.isFinite));assert.ok(p.h>=140+offset-1e-7&&p.h<=500+offset+1e-7);assert.equal(p.bank,0);}
 }
});

test('both mirrored aircraft cross every map from beyond one edge to beyond the other without reversing',()=>{
 for(const map of MAPS)for(const team of [0,1])for(const x of [0,map.width/2,map.width])for(const width of [A.MIN_WIDTH,A.MAX_WIDTH]){
  const {s}=scene(team,{x,z:map.depth/2,width},map.id),direction=team?-1:1;
  const origin=team?map.width:0,destination=team?0:map.width;
  assert.equal(s.worldWidth,map.width);
  for(const index of [0,1]){
   const {entryAt:start,exitAt:end}=s.planes[index];
   const before=aircraftPose(s,index,start-.01),entry=aircraftPose(s,index,start),exit=aircraftPose(s,index,end),after=aircraftPose(s,index,end+.01);
   assert.ok((origin-entry.x)*direction>=A.BOUNDARY_MARGIN-1e-7);
   assert.ok((exit.x-destination)*direction>=A.BOUNDARY_MARGIN-1e-7);
   near(before.x,entry.x);near(after.x,exit.x);
   assert.equal(before.active,false);assert.equal(after.active,false);
   let previous=entry.x;
   for(let i=1;i<=220;i++){
    const pose=aircraftPose(s,index,i===220?end:start+(end-start)*i/220);
    assert.ok(pose.visible&&pose.active);
    assert.ok((pose.x-previous)*direction>0,'each plane always moves toward the opposite edge');
    previous=pose.x;
   }
  }
 }
});

test('minimum, maximum and edge rectangles preserve forward fire and pitched physical mounts for every launch',()=>{
 const targets=[{x:1950,z:570,width:240,depth:160},{x:1950,z:570,width:2090,depth:700},...[0,3900].flatMap(x=>[0,1140].flatMap(z=>[{x,z,width:240,depth:160},{x,z,width:2090,depth:700}]))];
 for(const team of [0,1])for(const target of targets){
  const {g,s}=scene(team,target),launched=[],push=s.projectiles.push;
  s.projectiles.push=function(...rounds){launched.push(...rounds);return push.apply(this,rounds);};updateTacticalSupport(g,6.800001);
  assert.equal(launched.length,A10_TOTAL_ROUNDS);assert.equal(s.impacts,A10_TOTAL_ROUNDS);assert.equal(s.projectiles.length,0);assert.equal(g.supports.length,0);
  for(const p of launched){
   const index=s.planes.find(plane=>plane.id===p.planeId).index,pose=aircraftPose(s,index,p.bornAt),mount=aircraftMuzzle(pose,p.kind,p.index);
   near(p.originX,mount.x);near(p.originZ,mount.z);near(p.originH,mount.h);assert.ok(p.originH>0);assert.ok((p.targetX-p.originX)*pose.direction>55,'every weapon shoots ahead through the full pass');assert.ok(insideAirstrike(s,{x:p.targetX,z:p.targetZ}));
   near(p.flightSeconds,Math.hypot(p.targetX-p.originX,p.targetZ-p.originZ,p.originH)/p.speed);assert.equal(p.damage,p.kind==='cannon'?360:900);
  }
 }
});

test('the farther initial gun position retains true flight time before its first ground hit in both directions',()=>{
 for(const team of [0,1])for(const index of [0,1]){
  const {g,s}=scene(team),start=1.2+index;updateTacticalSupport(g,start);
  const p=s.projectiles.find(p=>p.kind==='cannon'&&p.planeId===s.planes[index].id&&p.index===0),pose=aircraftPose(s,index,start),direction=team?-1:1;
  const enemy=g.spawnUnit(1-team,{x:p.targetX,z:p.targetZ});enemy.hp=enemy.maxHp=10000;
  const mount=aircraftMuzzle(pose);near(p.originX,mount.x);near(p.originZ,mount.z);near(p.originH,mount.h);assert.ok(p.originH<pose.h);assert.ok(p.flightSeconds>.31&&p.flightSeconds<.36);
  const flightAtFormerSpeed=Math.hypot(p.targetX-p.originX,p.targetZ-p.originZ,p.originH)/1600;
  near(p.flightSeconds,flightAtFormerSpeed*1600/4000);
  // The previous 1000-unit entry was nearer. Extra travel must remain physical.
  const oldForwardSpeed=(s.width+1000-250)/3.6,oldPitch=Math.atan2(100/1.2,oldForwardSpeed),oldBodyX=s.x-direction*s.width/2-direction*1000;
  const oldOrigin={x:oldBodyX+direction*142*Math.cos(oldPitch),h:260+index*40-142*Math.sin(oldPitch)},oldFlight=Math.hypot(p.targetX-oldOrigin.x,p.targetZ-p.originZ,oldOrigin.h)/1600;
  assert.ok(flightAtFormerSpeed-oldFlight>.2,'the additional 400 world units take actual time to fly at the same speed');
  s.projectiles=[p];for(const plane of s.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=12;}const impacts=s.impacts;
  updateTacticalSupport(g,p.flightSeconds-1e-5);assert.equal(enemy.hp,10000);assert.ok(p.h>0);assert.equal(s.impacts,impacts);assert.equal(g.events.some(e=>e.type==='bulletImpact'&&e.targetId===enemy.id),false);
  updateTacticalSupport(g,2e-5);assert.equal(enemy.hp,10000-360);assert.equal(s.impacts,impacts+1);assert.equal(s.projectiles.length,0);assert.ok(g.events.some(e=>e.type==='bulletImpact'&&e.targetId===enemy.id&&e.x===p.targetX&&e.z===p.targetZ));
 }
});

test('attitude transforms lower the diving nose and lift the climbing nose for both mirrored headings',()=>{
 for(const team of [0,1]){
  const {s}=scene(team);
  for(const age of [A.WARNING_SECONDS+.3,A.WARNING_SECONDS+A.RUN_SECONDS+.5]){
   const plane=aircraftPose(s,0,age),nose=aircraftMuzzle(plane),left=aircraftMuzzle(plane,'rocket',0),right=aircraftMuzzle(plane,'rocket',1);
   assert.ok((nose.x-plane.x)*plane.direction>100);assert.equal(Math.sign(plane.h-nose.h),Math.sign(plane.pitch));
   near(left.z,plane.z);near(right.z,plane.z);assert.ok(left.h>right.h);
   const origin=aircraftLocalPoint(plane,0);near(origin.x,plane.x);near(origin.z,plane.z);near(origin.h,plane.h);
   const layout=REFERENCE_AIRCRAFT.a10;
   const back=aircraftLocalPoint(plane,(layout.mounts.cannon.x-layout.origin.x)*layout.scale);
   near((nose.x+back.x)/2,plane.x);near((nose.h+back.h)/2,plane.h);
  }
 }
});


test('both aircraft deliver 229 separately timed cannon rounds and twelve rockets inside each 1.35-second pass',()=>{
 for(const team of [0,1]){
  const {g,s}=scene(team),launched=[],push=s.projectiles.push;
  s.projectiles.push=function(...rounds){launched.push(...rounds);return push.apply(this,rounds);};
  updateTacticalSupport(g,9);
  for(const index of [0,1]){
   const rounds=launched.filter(p=>p.kind==='cannon'&&p.planeId===s.planes[index].id),rockets=launched.filter(p=>p.kind==='rocket'&&p.planeId===s.planes[index].id),start=1.2+index;
   assert.equal(rounds.length,229);assert.equal(rockets.length,12);
   const cannonInterval=1.35/229;
   for(const [j,p]of rounds.entries()){
    near(p.bornAt,start+j*cannonInterval);if(j)near(p.bornAt-rounds[j-1].bornAt,cannonInterval);
    assert.equal(p.damage,360);assert.equal(p.speed,4000);assert.ok(p.flightSeconds>0);assert.ok(insideAirstrike(s,{x:p.targetX,z:p.targetZ}));
   }
   near(rounds.at(-1).bornAt,start+1.35-cannonInterval);assert.ok(rounds.at(-1).bornAt<start+1.35);
   for(const [j,p]of rockets.entries()){
    near(p.bornAt,start+.10125+j*.1125);assert.ok(p.bornAt>=start&&p.bornAt<start+1.35);
    assert.equal(aircraftPose(s,index,p.bornAt).phase,'strafing');assert.equal(p.speed,950);
   }
   assert.ok(Math.abs(rounds.at(-1).targetX-rounds[0].targetX)>.93*s.width,'denser fire still sweeps the full marked length');
   assertScattered(rounds,s,.4);
   assertScattered(rockets,s,.27);
  }
  const first=launched.filter(p=>p.kind==='cannon'&&p.index===0);near(first[1].bornAt-first[0].bornAt,1);
  assert.equal(s.cannonShots,458);assert.equal(s.rocketShots,24);assert.equal(s.impacts,A10_TOTAL_ROUNDS);assert.equal(s.projectiles.length,0);assert.equal(g.supports.includes(s),false);
 }
});


test('a slower firing pass retains the 1.35-second salvo duration',()=>{
 near(A.RUN_SECONDS,1.35);
 for(const team of [0,1])for(const index of [0,1]){
  const {s}=scene(team),{attackStart:start,attackEnd:end,exitAt}=s.planes[index],direction=team?-1:1;
  const first=aircraftPose(s,index,start),half=aircraftPose(s,index,(start+end)/2),last=aircraftPose(s,index,end),climb=aircraftPose(s,index,end+.65),gone=aircraftPose(s,index,exitAt+.0001);
  near(half.x,(first.x+last.x)/2);
  near((last.x-first.x)*direction/A.RUN_SECONDS,(s.width+1400-250)/1.35*.855*.9);
  near(end-start,1.35);
  assert.equal(half.phase,'strafing');assert.equal(last.phase,'egress');assert.ok(climb.visible&&climb.pitch<0&&climb.h>140+40*index);assert.equal(gone.visible,false);
 }
 const {g,s}=scene();updateTacticalSupport(g,s.life+.000001);assert.equal(s.cannonShots,458);assert.equal(s.rocketShots,24);assert.equal(s.impacts,A10_TOTAL_ROUNDS);assert.equal(s.projectiles.length,0);assert.equal(g.supports.includes(s),false);
});

test('the 3D transit speed cap extends long approaches and exits, with first shot and warning on the same schedule',()=>{
 for(const faction of ['US','Russia'])for(const team of [0,1])for(const distant of [false,true]){
  const direction=team?-1:1;
  const g=new Game({mode:'ArmorConflict',playerTeam:team,leftFaction:faction,rightFaction:faction,seed:269});
  g.units=[];g.covers=[];g.vehicles=[];g.state.support.points[team]=1000;
  const x=(distant?direction:-direction)>0?g.width:0;
  const call=g.requestSupport(team,'a10',airstrikeForwardPoint(g,team,{x,z:g.depth/2,width:240,depth:160},120));
  assert.equal(call.ok,true);
  const s=g.supports[0],[lead,wing]=s.planes,rules=faction==='Russia'?SU25_RULES:A;
  const {ingressSeconds,egressSeconds}=s.flightPlan;
  assert.ok(distant?ingressSeconds>rules.INGRESS_SECONDS:egressSeconds>rules.EGRESS_SECONDS);
  near(lead.attackEnd-lead.attackStart,rules.RUN_SECONDS);
  near(wing.firstShotAt-lead.firstShotAt,1);
  near(s.warningSeconds,lead.firstShotAt);
  const start=aircraftPose(s,0,lead.attackStart),end=aircraftPose(s,0,lead.attackEnd);
  const speedReferenceSeconds=faction==='Russia'?1.8:1.35;
  near((end.x-start.x)*direction/rules.RUN_SECONDS,(s.width+1400-250)/speedReferenceSeconds*.855*(faction==='Russia'?1:.9));
  const phases=[[lead.entryAt,lead.attackStart],[lead.attackEnd,lead.exitAt]];
  for(const [from,to] of phases){
   let previous=aircraftPose(s,0,from);
   const spacing=(to-from)/360;
   for(let i=1;i<=360;i++){
    const pose=aircraftPose(s,0,i===360?to:from+i*spacing);
    assert.ok(pose.speed<=rules.MAX_TRANSIT_SPEED+1e-7);
    assert.ok(Math.hypot(pose.x-previous.x,pose.h-previous.h)/spacing<=3000+1e-7);
    assert.ok((pose.x-previous.x)*direction>0);
    previous=pose;
   }
  }
  updateTacticalSupport(g,lead.firstShotAt-.001);
  assert.equal(s.cannonShots+s.rocketShots,0);
  near(s.delay,.001);
  updateTacticalSupport(g,.001);
  assert.equal(s.cannonShots+s.rocketShots,1);
  near(s.projectiles[0].bornAt,lead.firstShotAt);
  near(s.delay,0);
  updateTacticalSupport(g,s.life+.000001);
  assert.equal(s.impacts,faction==='Russia'?72:A10_TOTAL_ROUNDS);
  assert.equal(g.supports.includes(s),false);
 }
});

test('seeded scatter and its launch schedule agree at 30, 60, 144 Hz and across a whole-call catch-up',()=>{
 function run(step,seed=1150){
  const {g,s}=scene(0,undefined,1,seed),launched=[],push=s.projectiles.push;
  s.projectiles.push=function(...rounds){launched.push(...rounds);return push.apply(this,rounds);};
  let remaining=5.750001;while(remaining>1e-10){const dt=Math.min(step,remaining);updateTacticalSupport(g,dt);remaining-=dt;}
  assert.equal(launched.length,A10_TOTAL_ROUNDS);assert.equal(s.impacts,A10_TOTAL_ROUNDS);assert.equal(g.supports.includes(s),false);
  return launched.map(p=>({plane:s.planes.findIndex(a=>a.id===p.planeId),kind:p.kind,index:p.index,bornAt:p.bornAt,x:p.originX,z:p.originZ,h:p.originH,targetX:p.targetX,targetZ:p.targetZ,flightSeconds:p.flightSeconds,damage:p.damage})).sort((a,b)=>a.plane-b.plane||a.kind.localeCompare(b.kind)||a.index-b.index);
 }
 const expected=run(9);for(const step of [1/30,1/60,1/144])assert.deepEqual(run(step),expected);
 const other=run(9,1151);
 assert.deepEqual(other.map(round=>round.bornAt),expected.map(round=>round.bornAt));
 for(const kind of ['cannon','rocket']){
  const landingPoints=rounds=>rounds.filter(round=>round.kind===kind).map(round=>[round.targetX,round.targetZ]);
  assert.notDeepEqual(landingPoints(other),landingPoints(expected),kind+' has different impacts in another seeded match');
 }
});


test('expanded live-map corners keep all 482 A-10 rounds inside each actual rectangle and resolve before cleanup',()=>{
 for(const map of MAPS)for(const team of [0,1])for(const x of [0,map.width])for(const z of [0,map.depth])for(const [width,depth]of [[240,160],[2090,700]]){
  const {g,s}=scene(team,{x,z,width,depth},map.id),launched=[],push=s.projectiles.push;s.projectiles.push=function(...rounds){launched.push(...rounds);return push.apply(this,rounds);};
  assert.equal(g.width,map.width);assert.equal(g.depth,map.depth);assert.ok(s.x-s.width/2>=10&&s.x+s.width/2<=map.width-10);assert.ok(s.z-s.depth/2>=10&&s.z+s.depth/2<=map.depth-10);
  updateTacticalSupport(g,6.800001);assert.equal(launched.length,A10_TOTAL_ROUNDS);assert.equal(s.impacts,A10_TOTAL_ROUNDS);assert.equal(s.projectiles.length,0);assert.equal(g.supports.includes(s),false);
  for(const p of launched){assert.ok(insideAirstrike(s,{x:p.targetX,z:p.targetZ}));assert.ok(p.targetX>=10&&p.targetX<=map.width-10&&p.targetZ>=10&&p.targetZ<=map.depth-10);assert.ok(p.flightSeconds>0&&Number.isFinite(p.flightSeconds));}
 }
});

test('the Su-25 pair opens fire 250 units earlier with 36 launches per 1.65-second pass',()=>{
 const r=SU25_RULES;
 assert.equal(r.RUN_SECONDS,1.65);
 for(const team of [0,1])for(const expanded of [false,true]){
  const factions=team?{leftFaction:'US',rightFaction:'Russia'}:{leftFaction:'Russia',rightFaction:'US'};
  const game=new Game({mode:'Battle',map:1,playerTeam:team,seed:263,...factions});
  game.units=[];game.covers=[];game.vehicles=[];game.state.support.points[team]=1000;
  const card=factionSupportDefinition(game,team,'a10',SUPPORTS.a10);
  assert.equal(card.attackPattern,SU25_PATTERN);
  assert.match(card.description,/火箭弹/);
  const selection=expanded?{x:team?game.width:0,z:0,width:2400,depth:1100}:{x:1950,z:730};
  assert.ok(game.requestSupport(team,'a10',selection).ok);
  const [call]=game.supports,launched=[],events=[];
  const emit=game.emit.bind(game);
  game.emit=(type,event)=>{events.push({type,...event});return emit(type,event);};
  const record=call.projectiles.push.bind(call.projectiles);
  call.projectiles.push=(...rounds)=>{launched.push(...rounds);return record(...rounds);};
  assert.equal(call.attackPattern,SU25_PATTERN);
  assert.deepEqual([call.width,call.depth],[1900,1000]);
  updateTacticalSupport(game,9);
  assert.equal(call.cannonShots,0);
  assert.equal(call.rocketShots,72);
  assert.equal(call.impacts,72);
  assert.ok(!game.supports.includes(call));
  assert.equal(events.some(e=>e.weapon==='A10_GAU8'||e.weapon==='A10_Rocket'),false);
  assert.equal(events.filter(e=>e.type==='shot'&&e.weapon==='Su25_Rocket').length,72);
  assert.equal(events.filter(e=>e.type==='explosion'&&e.weapon==='Su25_Rocket'&&e.kind==='a10').length,72);
  for(const plane of call.planes){
   const rockets=launched.filter(round=>round.planeId===plane.id);
   assert.equal(rockets.length,36);
   near(plane.attackEnd-plane.attackStart,1.65);
   const approachEdge=call.x-plane.direction*call.width/2;
   const firstLaunch=aircraftPose(call,plane.index,rockets[0].bornAt);
   const passSpeed=(call.width+1400-250)*.855/1.8;
   near((approachEdge-firstLaunch.x)*plane.direction,1950-passSpeed*.033);
   near(rockets[0].bornAt,plane.attackStart+.033);
   near(rockets[0].bornAt,r.WARNING_SECONDS+plane.index*r.PLANE_STAGGER+.033);
   assert.ok(rockets.at(-1).bornAt<plane.attackEnd);
   assertScattered(rockets,call,.34);
   assert.ok(Math.abs(rockets.at(-1).targetX-rockets[0].targetX)>.91*call.width);
   for(const [index,p] of rockets.entries()){
    assert.equal(p.weapon,'Su25_Rocket');
    assert.equal(p.speed,3000);assert.equal(p.damage,720);
    near(p.flightSeconds,Math.hypot(p.targetX-p.originX,p.targetZ-p.originZ,p.originH)/3000);
    assert.equal(p.radius,230);
    assert.ok(insideAirstrike(call,{x:p.targetX,z:p.targetZ}));
    const pose=aircraftPose(call,plane.index,p.bornAt);
    const mount=aircraftMuzzle(pose,'rocket',index);
    assert.equal(pose.phase,'strafing');
    assert.ok((p.targetX-p.originX)*pose.direction>70);
    near(p.originX,mount.x);near(p.originZ,mount.z);near(p.originH,mount.h);
    if(index)near(p.bornAt-rockets[index-1].bornAt,1.65/36);
   }
  }
 }
});
