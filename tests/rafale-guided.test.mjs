import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {RAFALE_RULES,chooseRafaleTarget,createRafaleSupport,normalizeRafaleTarget,updateIncendiarySupport} from '../incendiary-support.js';
import {drawIncendiaryAirstrike} from '../incendiary-art.js';
import {drawIndependentMissileSmoke} from '../missile-art.js';
import {arcadeMissileArc} from '../missile-support.js';
import {RAFALE_MISSILE_SMOKE_RULES,updateMissileSmoke} from '../missile-smoke.js';
import {BRADLEY_RULES} from '../tactical-support.js';
import {TANK_RULES} from '../tank-support.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from '../reference-aircraft-layout.js';

function scenario(team=0,anchorAt=game=>({x:game.width/2,z:game.depth/2})){
 const game=new Game({mode:'Battle',map:8,seed:1603,playerTeam:-1});
 game.units=[];game.covers=[];game.vehicles=[];game.events=[];
 const anchor=anchorAt(game);
 const support=createRafaleSupport(team,anchor,101,game);
 const spawn=(targetTeam,dx,dz,options={})=>{
  const target=game.spawnUnit(targetTeam,{x:anchor.x+dx,z:anchor.z+dz});
  return Object.assign(target,{hp:20000,maxHp:20000,weapon:'AK',shield:false},options);
 };
 function advance(dt){
  game.state.time+=dt;support.age+=dt;support.life-=dt;
  updateIncendiarySupport(game,support,dt);
 }
 const events=(type)=>game.events.filter(e=>e.type===type&&e.kind==='rafaleMissile');
 return {game,anchor,support,spawn,advance,events};
}

test('the European support uses one anchor and identifies a populated scan area for AI',()=>{
 const {game,anchor,spawn}=scenario();
 assert.deepEqual(normalizeRafaleTarget({x:-40,z:8000},game),{x:25,z:game.depth-25});
 assert.equal(normalizeRafaleTarget({areas:[anchor,anchor,anchor]},game),null);
 const west=spawn(1,-1450,-20),east=spawn(1,120,-30),near=spawn(1,240,10);
 const air=spawn(1,150,0,{h:160});
 assert.deepEqual(chooseRafaleTarget([west,east,near,air],game),{x:east.x,z:east.z,count:2});
 west.kind='tank';
 assert.deepEqual(chooseRafaleTarget([east,near,air,west],game),{x:west.x,z:west.z,count:1});
});

test('each of three planes launches six ordered missiles at enemy ground units on either mirrored pass',()=>{
 for(const team of [0,1]){
  const {game,support,spawn,advance,events}=scenario(team);
  const ground=spawn(1-team,0,0),ally=spawn(team,-5,-5),air=spawn(1-team,8,0,{h:180});
  for(let i=0;i<540;i++)advance(1/60);
  const launches=events('missileLaunch'),impacts=events('explosion');
  assert.deepEqual(support.planes.map(p=>p.missileShots),[6,6,6]);
  assert.ok(support.planes.every(p=>!p.visible&&p.pitch===0));
  assert.deepEqual([...new Set(support.planes.map(p=>p.entryX))],[team===0?-260:game.width+260]);
  assert.deepEqual([...new Set(support.planes.map(p=>p.exitX))],[team===0?game.width+260:-260]);
  assert.equal(launches.length,18);assert.equal(impacts.length,18);assert.equal(support.impacts,18);
  for(const plane of support.planes){
   assert.equal(plane.h,425+plane.index*24);
   assert.ok(Math.abs(Math.abs(plane.exitX-plane.entryX)/(plane.exitAt-plane.entryAt)-1796.875)<1e-8);
   assert.deepEqual(launches.filter(e=>e.planeId===plane.id).map(e=>e.slot),[0,1,2,3,4,5]);
  }
  assert.ok(launches.find(e=>e.planeId===support.planes[1].id).launchedAt<launches.find(e=>e.planeId===support.planes[0].id&&e.slot===5).launchedAt);
  const direction=team===0?1:-1;
  assert.equal(RAFALE_RULES.FIRST_LAUNCH_LEAD,2000);
  for(const launch of launches.filter(e=>e.slot===0))assert.ok(Math.abs(launch.x-(support.x-direction*2000))<1e-8);
  for(const launch of launches){
   const {plane,at}=support.launches.find(sample=>sample.plane.id===launch.planeId&&sample.slot===launch.slot);
   const progress=(at-plane.entryAt)/(plane.exitAt-plane.entryAt);
   const origin=referenceAircraftPoint({...plane,x:plane.entryX+(plane.exitX-plane.entryX)*progress},'rafale',
    REFERENCE_AIRCRAFT.rafale.mounts.missiles[launch.slot%2]);
   assert.deepEqual({x:launch.x,z:launch.z,h:launch.h},origin);
  }
  assert.ok(launches.every((e,i)=>e.targetId===ground.id&&(!i||e.launchedAt>launches[i-1].launchedAt)));
  assert.ok(impacts.every(e=>Math.abs(e.x-ground.x)<1e-8&&Math.abs(e.z-ground.z)<1e-8));
  assert.equal(ground.hp,20000-18*RAFALE_RULES.DAMAGE);
  assert.equal(ally.hp,20000);assert.equal(air.hp,20000);
  assert.equal(support.missiles.length,0);assert.equal(game.incendiaryZones.length,0);
 }
});

test('earlier volleys retain all hits on the far edge of the search area for both teams',()=>{
 for(const team of [0,1]){
  const {support,spawn,advance,events}=scenario(team),direction=team===0?1:-1;
  const distant=spawn(1-team,direction*RAFALE_RULES.SEARCH_RADIUS,0);
  advance(support.planes[0].releaseAt+.05);
  assert.equal(RAFALE_RULES.MISSILE_SPEED,1464);
  assert.equal(support.missiles.length,1);
  const {vx,vz,vh}=support.missiles[0];
  assert.ok(Math.abs(Math.hypot(vx,vz,vh)-1464)<1e-8);
  advance(support.planes[2].releaseAt+3.2-support.age);
  assert.equal(support.impacts,18);
  assert.equal(distant.hp,20000-18*415);
  assert.ok(events('explosion').every(e=>e.targetId===distant.id));
 }
});

test('search centers at either friendly map edge extend entry for the full 2000-unit lead',()=>{
 for(const team of [0,1]){
  const {game,support,spawn,advance,events}=scenario(team,game=>({x:team===0?25:game.width-25,z:game.depth/2}));
  const direction=team===0?1:-1;
  const distant=spawn(1-team,direction*RAFALE_RULES.SEARCH_RADIUS,0);
  advance(9);
  const firstLaunches=events('missileLaunch').filter(launch=>launch.slot===0);
  assert.equal(firstLaunches.length,3);
  for(const [i,launch] of firstLaunches.entries()){
   const plane=support.planes[i];
   assert.ok(Math.abs(launch.launchedAt-plane.entryAt-.1)<1e-8);
   assert.ok(Math.abs(launch.x-(support.x-direction*2000))<1e-8);
   assert.equal(plane.entryX,team===0?-2154.6875:game.width+2154.6875);
   assert.equal(plane.exitX,team===0?game.width+260:-260);
   assert.ok(Math.abs((plane.exitX-plane.entryX)/(plane.exitAt-plane.entryAt)-direction*1796.875)<1e-8);
  }
  assert.equal(support.impacts,18);
  assert.equal(distant.hp,20000-18*415);
 }
});

test('the first missile catches a vehicle retreating from the far edge of either search area',()=>{
 for(const team of [0,1]){
  const {game,anchor,support,advance,events}=scenario(team),direction=team===0?1:-1;
  game.state.support.points[1-team]=500;
  assert.ok(game.requestSupport(1-team,'armor',anchor).ok);
  const [ifv]=game.supports;
  ifv.x=anchor.x+direction*RAFALE_RULES.SEARCH_RADIUS;
  advance(support.planes[0].releaseAt);
  const [launch]=events('missileLaunch');
  assert.equal(launch.targetId,ifv.id);
  const step=1/120;
  for(let i=0;i<Math.ceil(RAFALE_RULES.MAX_FLIGHT_SECONDS/step)&&!events('explosion').length;i++){
   ifv.x+=direction*BRADLEY_RULES.SPEED*step;
   advance(step);
  }
  const [impact]=events('explosion');
  assert.equal(impact?.projectileId,launch.projectileId);
  assert.equal(impact?.targetId,ifv.id);
  assert.ok(game.time-launch.launchedAt>2&&game.time-launch.launchedAt<3);
 }
});

test('the 285-unit blast deals 415 at the center and scales down to the expanded edge',()=>{
 const {game,anchor,support,spawn,advance,events}=scenario();
 const direct=spawn(1,0,0);
 support.launches.length=1;
 advance(support.planes[0].releaseAt);
 const splash=spawn(1,0,275),outside=spawn(1,0,286),friendly=spawn(0,0,10);
 const tank=game.spawnUnit(1,{kind:'tank',x:anchor.x,z:anchor.z+130});
 const tankHP=tank.hp;
 for(let i=0;i<240&&!events('explosion').length;i++)advance(1/120);
 const [impact]=events('explosion');
 assert.equal(impact.targetId,direct.id);
 assert.equal(impact.radius,285);
 assert.equal(direct.hp,20000-415);
 assert.ok(Math.abs(splash.hp-(20000-415*(1-275/285)))<1e-8);
 assert.ok(Math.abs(tank.hp-(tankHP-415*2*TANK_RULES.BLAST_MULTIPLIER*(1-130/285)))<1e-8);
 assert.equal(outside.hp,20000);
 assert.equal(friendly.hp,20000);
});

test('tanks and IFVs are locked before infantry in each round and both receive double blast damage',()=>{
 const {game,anchor,spawn,advance,events}=scenario();
 const infantry=spawn(1,-280,80);
 const tank=game.spawnUnit(1,{kind:'tank',x:anchor.x+250,z:anchor.z-220});
 game.state.support.points[1]=500;
 assert.ok(game.requestSupport(1,'armor',{x:anchor.x+500,z:anchor.z+120}).ok);
 const [ifv]=game.supports;
 ifv.x=anchor.x+500;
 for(let i=0;i<540;i++)advance(1/60);
 const launches=events('missileLaunch'),impacts=events('explosion');
 const targetOrder=[tank.id,ifv.id,infantry.id];
 assert.deepEqual(launches.map(e=>e.targetId),Array.from({length:6},()=>targetOrder).flat());
 assert.equal(impacts.length,18);
 for(const id of targetOrder)assert.equal(impacts.filter(e=>e.targetId===id).length,6);
 assert.equal(tank.hp,tank.maxHp-6*415*2*TANK_RULES.BLAST_MULTIPLIER);
 assert.ok(Math.abs(ifv.hp-(ifv.maxHp-6*415*2*BRADLEY_RULES.BLAST_MULTIPLIER))<1e-8);
 assert.equal(infantry.hp,20000-6*415);
 const shakes=game.effects.filter(e=>e.type==='cameraShake'&&e.kind==='rafaleGuided');
 assert.deepEqual(shakes.map(e=>e.sourceId),impacts.map(e=>e.projectileId));
 assert.ok(shakes.every(e=>e.life>0&&e.allowAfterVictory));
 assert.ok(shakes.every(e=>e.duration===.35&&e.strength===9&&e.maxPixels===12));
});

test('guided units follow a moving lock, reacquire after its death, and spawn no shots with no valid locks',()=>{
 const {game,anchor,support,spawn,advance,events}=scenario();
 const original=spawn(1,0,0),replacement=spawn(1,300,140);
 advance(support.planes[0].releaseAt);
 assert.equal(support.missiles[0].targetId,original.id);
 const first=support.missiles[0];
 original.x+=170;original.z+=250;
 advance(.08);
 assert.ok(first.vz>0);
 game.killUnit(original,{team:0});
 advance(.08);
 assert.equal(first.targetId,replacement.id);
 assert.equal(support.locksByTarget.has(original.id),false);
 assert.equal(support.locksByTarget.get(replacement.id),1);
 advance(8);
 assert.ok(events('explosion').some(e=>e.projectileId===first.id&&e.targetId===replacement.id));
 assert.ok(game.missileSmoke.some(p=>p.emitterId===`rafaleMissile:${first.id}`));
 const empty=scenario();
 empty.spawn(0,0,0);empty.spawn(1,RAFALE_RULES.SEARCH_RADIUS+200,0);
 empty.spawn(1,0,0,{state:'wounded'});
 empty.advance(12);
 assert.equal(empty.events('missileLaunch').length,0);assert.equal(empty.events('explosion').length,0);
 assert.equal(empty.support.life,0);assert.equal(empty.support.x,anchor.x);
});

test('a reacquired Rafale missile steers in a continuous arc on either side of the map',()=>{
 const turn=(a,b)=>{
  const dot=a.vx*b.vx+a.vz*b.vz+a.vh*b.vh;
  const magnitudes=Math.hypot(a.vx,a.vz,a.vh)*Math.hypot(b.vx,b.vz,b.vh);
  return Math.acos(Math.max(-1,Math.min(1,dot/magnitudes)));
 };
 const step=1/60;
 for(const team of [0,1]){
  const {game,support,spawn,advance,events}=scenario(team),direction=team===0?1:-1;
  const original=spawn(1-team,direction*300,0),replacement=spawn(1-team,-direction*600,400);
  support.launches.length=1;
  advance(support.planes[0].releaseAt+1.55);
  const [missile]=support.missiles;
  assert.equal(missile.targetId,original.id);
  assert.ok(direction*(replacement.x-missile.x)<0,'replacement requires a turn back across the pass');
  game.killUnit(original,{team});
  let total=0,curveSteps=0;
  while(support.missiles.includes(missile)){
   const previous={vx:missile.vx,vz:missile.vz,vh:missile.vh};
   advance(step);
   const change=turn(previous,missile);
   assert.ok(change<=RAFALE_RULES.TURN_RADIANS_PER_SECOND*step+1e-7);
   assert.ok(Math.abs(Math.hypot(missile.vx,missile.vz,missile.vh)-Math.hypot(previous.vx,previous.vz,previous.vh))<1e-7);
   total+=change;
   if(change>.005)curveSteps++;
  }
  assert.ok(total>Math.PI/2&&curveSteps>=20,'a large turn is spread over many simulation steps');
  const [impact]=events('explosion');
  assert.equal(impact?.projectileId,missile.id);
  assert.equal(impact.targetId,replacement.id);
  assert.equal(replacement.hp,20000-RAFALE_RULES.DAMAGE);
 }
});

test('a close Rafale relock retains speed and fuses on its pass without a sharp turn',()=>{
 for(const team of [0,1]){
  const {game,support,spawn,anchor,advance,events}=scenario(team),direction=team===0?1:-1;
  const original=spawn(1-team,0,0);
  support.launches.length=1;
  advance(support.planes[0].releaseAt+1.375);
  const [missile]=support.missiles;
  const replacement=spawn(1-team,missile.x-anchor.x+direction*40,missile.z-anchor.z+50);
  game.killUnit(original,{team});
  const speed=Math.hypot(missile.vx,missile.vz,missile.vh),dt=1/60;
  for(let i=0;i<15&&support.missiles.includes(missile);i++){
   const {vx,vz,vh}=missile;
   advance(dt);
   assert.equal(missile.targetId,replacement.id);
   assert.ok(Math.abs(Math.hypot(missile.vx,missile.vz,missile.vh)-speed)<1e-8);
   const dot=(vx*missile.vx+vz*missile.vz+vh*missile.vh)/speed**2;
   assert.ok(Math.acos(Math.max(-1,Math.min(1,dot)))<=RAFALE_RULES.TURN_RADIANS_PER_SECOND*dt+1e-8);
  }
  const [impact]=events('explosion');
  assert.equal(impact?.targetId,replacement.id);
  assert.ok(Math.hypot(impact.x-replacement.x,impact.z-replacement.z,impact.h)<RAFALE_RULES.RELOCK_FUSE_RADIUS);
  assert.ok(replacement.hp<replacement.maxHp);
 }
});

test('a live Rafale missile with no replacement detonates at its last position and leaves its smoke',()=>{
 const {game,support,spawn,advance,events}=scenario();
 const target=spawn(1,0,0),outside=spawn(1,RAFALE_RULES.SEARCH_RADIUS+200,0);
 spawn(1,50,50,{state:'wounded'});
 support.launches.length=1;
 advance(support.planes[0].releaseAt+.25);
 const [missile]=support.missiles,{x,z,h}=missile;
 assert.ok(h>0&&game.missileSmoke.some(p=>p.sourceId===missile.id));
 game.units=game.units.filter(u=>u!==target);
 advance(1/60);
 assert.equal(support.missiles.length,0);
 assert.equal(support.locksByTarget.has(target.id),false);
 const [blast]=events('explosion');
 assert.deepEqual([blast.x,blast.z,blast.h,blast.targetId],[x,z,h,undefined]);
 assert.equal(blast.projectileId,missile.id);
 assert.ok(game.effects.some(e=>e.type==='missileExplosion'&&e.h===h&&e.sourceId===missile.id));
 assert.ok(game.missileSmoke.some(p=>p.sourceId===missile.id));
 assert.equal(outside.hp,outside.maxHp);
 advance(1/60);
 assert.equal(events('explosion').length,1);
});

test('Rafale flight expiry also detonates at the last live point',()=>{
 const {support,spawn,advance,events}=scenario();
 spawn(1,0,0);
 support.launches.length=1;
 advance(support.planes[0].releaseAt+.25);
 const [missile]=support.missiles;
 missile.age=RAFALE_RULES.MAX_FLIGHT_SECONDS-.004;
 advance(1/60);
 assert.equal(support.missiles.length,0);
 const [blast]=events('explosion');
 assert.deepEqual([blast.x,blast.z,blast.h,blast.targetId],[missile.x,missile.z,missile.h,undefined]);
 assert.equal(blast.projectileId,missile.id);
});

test('curved missile samples share the continuous tangent when braking and straightening',()=>{
 const start={x:0,z:0,h:200},facing={dx:1,dz:0,dh:0},finish={dx:0,dz:1,dh:0};
 const arc=arcadeMissileArc(start,facing,finish,1200,Math.PI/2,600,2);
 const delta=1e-5,begin=arc.poseAt(0),ahead=arc.poseAt(delta);
 assert.ok(Math.abs((ahead.x-begin.x)/delta-1200)<.01);
 for(const t of [.3,1,1.65]){
  const point=arc.poseAt(t),a=arc.poseAt(t-delta),b=arc.poseAt(t+delta);
  assert.ok(Math.abs((b.x-a.x)/(2*delta)-point.speed*point.dx)<.01);
  assert.ok(Math.abs((b.z-a.z)/(2*delta)-point.speed*point.dz)<.01);
  assert.ok(Math.abs(arc.elapsedAt(arc.distanceAt(t)/arc.distanceAt(2))-t)<1e-10);
 }
});

test('a catch-up frame retains every eligible launch and paints the live missile independently of the aircraft',()=>{
 const {support,spawn,advance,events}=scenario();
 spawn(1,80,100);
 advance(support.planes[0].releaseAt+.11);
 const polygons=[];let current=[];
 const ctx=new Proxy({beginPath(){current=[];},moveTo(x,y){current.push([x,y]);},lineTo(x,y){current.push([x,y]);},fill(){polygons.push({color:this.fillStyle,points:current});}}, {get:(state,key)=>state[key]??(()=>{})});
 const r={ctx,width:9999,height:9999,project:(x,z,h=0)=>({x,y:z-h,scale:1}),snap:Math.round};
 assert.equal(drawIncendiaryAirstrike(r,support,()=>null).missiles,1);
 assert.deepEqual(polygons.map(p=>p.color),['#d66b3f','#ffad50']);
 assert.ok(Math.min(...polygons[0].points.map(([x])=>x))<=-65);
 advance(9);
 assert.equal(events('missileLaunch').length,18);
 assert.equal(events('explosion').length,18);
 assert.equal(drawIncendiaryAirstrike(r,support,()=>null).missiles,0);
});

test('Rafale exhaust starts at the rear and retains a continuous, fading trail after impact',()=>{
 const {game,support,spawn,advance,events}=scenario();
 spawn(1,150,100);
 const frame=()=>{advance(1/60);updateMissileSmoke(game,1/60);};
 while(support.age<support.planes[0].releaseAt+1.25)frame();
 const launch=events('missileLaunch')[0],missileId=launch.projectileId;
 const smoke=()=>game.missileSmoke.filter(p=>p.sourceId===missileId);
 const trail=smoke();assert.ok(trail.length>25);
 const first=trail[0],last=trail.at(-1);
 assert.equal(first.kind,'rafaleMissile');assert.equal(first.sampleAge,0);
 const offset=Math.hypot(launch.x-first.originX,launch.z-first.originZ,launch.h-first.originH);
 assert.ok(Math.abs(offset-RAFALE_MISSILE_SMOKE_RULES.NOZZLE_OFFSET)<1e-8);
 assert.ok(first.originX<launch.x&&last.originX-first.originX>1400);
 assert.equal(last.duration,2.25);
 const segments=[],ctx={save(){},restore(){}};
 const r={ctx,project:(x,z,h=0)=>({x,y:z-h,scale:1}),line:(from,to)=>segments.push({from,to}),rect(){}};
 const shape=drawIndependentMissileSmoke(r,trail);
 assert.equal(shape.segments,trail.length-1);
 assert.ok(segments[0].from.x<trail.find(p=>p.age<.8).x);
 const untilImpact=support.age+1;
 while(support.age<untilImpact&&!events('explosion').some(e=>e.projectileId===missileId))frame();
 assert.ok(events('explosion').some(e=>e.projectileId===missileId));
 assert.ok(!support.missiles.some(p=>p.id===missileId));
 const afterImpact=support.age;
 while(support.age<afterImpact+1.7)frame();
 assert.ok(smoke().length>0,'smoke outlives the old 1.6 second smoke duration');
 while(support.age<afterImpact+2.3)frame();
 assert.equal(smoke().length,0);
});
