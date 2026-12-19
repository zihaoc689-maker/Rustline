import test from 'node:test';
import assert from 'node:assert/strict';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from '../reference-aircraft-layout.js';
import {Game} from '../engine.js';
import {INCENDIARY_RULES as R,incendiaryHorizontalReach,normalizeIncendiaryTarget} from '../incendiary-support.js';
import {Renderer} from '../renderer.js';
import {BRADLEY_RULES, SUPPORTS, setAutomaticSupport, updateSupportCommander, updateTacticalSupport} from '../tactical-support.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {detonateNuclear} from '../nuclear-support.js';
import {ABRAMS_PERK_RULES} from '../faction-support.js';
import {airstrikeForwardPoint} from '../fortifications.js';

const center={x:1900,z:550},pair={x:center.x+R.BOMB_HALF_SPACING,z:center.z};
const target={areas:[pair,{x:2650,z:550},{x:3350,z:750}]};
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
const explosions=g=>g.events.filter(e=>e.type==='explosion'&&e.kind==='incendiary');
const shakes=g=>g.effects.filter(e=>e.type==='cameraShake'&&e.kind==='incendiary');
function scene(legacyFactions=false){
 const g=new Game({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1410},{legacyFactions});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.events=[];g.state.nextVehicle=[Infinity,Infinity];
 g.spawnUnit(0,{x:900,z:900});g.spawnUnit(1,{x:4000,z:1250});g.state.support.points[0]=1000;
 return g;
}
function advance(g,seconds){g.state.time+=seconds;updateTacticalSupport(g,seconds);}

test('three separate normalized areas are required before a single payment and cooldown',()=>{
 const g=scene(),first={x:0,z:0},second={x:2800,z:380};
 assert.equal(SUPPORTS.incendiary.shape,'three-circles');
 assert.deepEqual(normalizeIncendiaryTarget({areas:[first]},g,{partial:true}),{areas:[{x:incendiaryHorizontalReach()+10,z:R.RADIUS+10}]});
 for(const areas of [[],[first,second],[first,second,{x:NaN,z:550}],[first,second,{x:30,z:20}],[...target.areas,first]]){
  assert.equal(g.requestSupport(0,'incendiary',{areas}).ok,false);
  assert.deepEqual(g.state.support.points,[1000,0]);assert.equal(g.supports.length,0);
 }
 assert.equal(g.requestSupport(0,'incendiary',target).ok,true);
 assert.equal(g.state.support.spent[0],R.COST);assert.equal(g.state.support.readyAt[0].incendiary,R.COOLDOWN);
 assert.equal(g.requestSupport(0,'incendiary',target).ok,false);assert.equal(g.state.support.spent[0],R.COST);
});

test('three staggered aircraft each drop two bombs over intersecting circles and leave independent fire zones',()=>{
 const g=scene();g.requestSupport(0,'incendiary',target);const s=g.supports[0];
 assert.equal(s.planes.length,3);assert.equal(new Set(s.planes.map(p=>p.id)).size,3);
 assert.ok(s.planes.every(p=>p.aircraft==='F-4E'));
 assert.deepEqual(s.planes.map(p=>p.visible),[true,false,false]);
 const firstRelease=s.planes[0].releaseAt,lastExit=s.planes.at(-1).exitAt;
 advance(g,firstRelease-.01);assert.equal(s.bombs.length,0);assert.equal(explosions(g).length,0);
 advance(g,.11);assert.equal(s.bombs.length,1);assert.ok(s.planes[0].visible&&s.bombs[0].h>0);assert.equal(s.bombs[0].planeId,s.planes[0].id);assert.equal(g.incendiaryZones.length,0);
 advance(g,.07);assert.equal(s.bombs.length,2);assert.deepEqual(s.bombs.map(b=>b.bombIndex),[0,1]);
 assert.deepEqual(s.planes.map(p=>p.visible),[true,false,false]);
 assert.deepEqual(s.planes.map(p=>p.released),[true,false,false]);
 advance(g,lastExit-s.age+.05);assert.ok(!g.supports.includes(s));assert.equal(explosions(g).length,6);assert.equal(s.impacts,6);
 const planeIds=s.planes.flatMap(p=>[p.id,p.id]),releases=g.events.filter(e=>e.type==='incendiaryRelease');
 assert.deepEqual(releases.map(e=>e.planeId),planeIds);
 for(let i=0;i<releases.length;i+=2)near(releases[i+1].releaseAt-releases[i].releaseAt,R.DROP_GAP_SECONDS);
 assert.deepEqual(explosions(g).map(e=>e.planeId),planeIds);
 const centers=target.areas.flatMap(({x,z})=>[{x:x-R.BOMB_HALF_SPACING,z},{x:x+R.BOMB_HALF_SPACING,z}]);
 assert.deepEqual(g.incendiaryZones.map(({x,z})=>({x,z})),centers);
 const ignitionTimes=s.areas.map(a=>a.impactAt);
 g.incendiaryZones.forEach((zone,i)=>near(zone.life,R.GROUND_SECONDS-(s.age-ignitionTimes[i])));
 const expiry=ignitionTimes.at(-1)+R.GROUND_SECONDS;
 advance(g,expiry-s.age-.01);assert.equal(g.incendiaryZones.length,1);
 advance(g,.02);assert.equal(g.incendiaryZones.length,0);assert.equal(explosions(g).length,6);
});

test('each completed and previewed F-4E selection draws both impact circles',()=>{
 const rings=[],labels=[],next=target.areas[1],placed=target.areas[0];
 Renderer.prototype.targeting.call({
  supportTarget:{kind:'incendiary',radius:R.RADIUS,areas:[placed],...next},
  groundRing:(x,z,radius)=>rings.push({x,z,radius}),project:(x,z)=>({x,y:z}),rect(){},
  ctx:{fillText:label=>labels.push(label)},
 });
 assert.deepEqual(rings,[placed,next].flatMap(({x,z})=>[
  {x:x-R.BOMB_HALF_SPACING,z,radius:R.RADIUS},{x:x+R.BOMB_HALF_SPACING,z,radius:R.RADIUS},
 ]));
 assert.deepEqual(labels,['1','2']);
});

test('both teams cross all eight maps outside edge to outside edge without banking or diving',()=>{
 assert.equal(R.ENTRY_GAP_SECONDS,.8);
 assert.equal(R.PASS_SPEED,1796.875);
 assert.equal(R.LEVEL_ALTITUDE,425);
 for(const map of [1,2,3,4,5,6,7,8])for(const team of [0,1]){
  const g=new Game({mode:'Battle',map,playerTeam:team,leftFaction:'US',rightFaction:'US',seed:1430});
  g.units=[];g.supports=[];g.covers=[];g.state.support.points[team]=R.COST;
  const areas=[{x:g.width,z:g.depth/3},{x:g.width/2,z:g.depth*.75},{x:0,z:g.depth/3}]
   .map(point=>airstrikeForwardPoint(g,team,point,incendiaryHorizontalReach()));
  assert.ok(g.requestSupport(team,'incendiary',{areas}).ok);
  const s=g.supports[0],direction=team===0?1:-1;
  const standardEntry=team===0?-R.EDGE_CLEARANCE:g.width+R.EDGE_CLEARANCE;
  const entry=s.planes[0].entryX;
  assert.ok((standardEntry-entry)*direction>0,'the near-edge drop extends the inbound path');
  const exit=team===0?g.width+R.EDGE_CLEARANCE:-R.EDGE_CLEARANCE;
  const ages=s.planes.flatMap(plane=>[plane.entryAt,plane.entryAt+.01,plane.exitAt-.01,plane.exitAt+.01]);
  ages.push(...s.areas.map(area=>area.releaseAt));
  ages.push(s.areas.at(-1).impactAt+.01);
  ages.sort((a,b)=>a-b);
  for(const age of ages){
   if(age>s.age)advance(g,age-s.age);
   for(const [index,plane] of s.planes.entries()){
    near(plane.h,R.LEVEL_ALTITUDE+R.ALTITUDE_STEP*index);near(plane.pitch,0);near(plane.bank,0);
    const drops=s.areas.filter(area=>area.planeId===plane.id);
    assert.equal(drops.length,2);assert.ok((drops[1].x-drops[0].x)*direction>0);
    near(plane.z,drops[0].z);near(plane.entryAt,R.ENTRY_GAP_SECONDS*index);
    near(plane.entryX,entry);near(plane.exitX,exit);
    near(plane.x,entry+direction*R.PASS_SPEED*Math.max(0,Math.min(plane.exitAt-plane.entryAt,age-plane.entryAt)));
    if(plane.visible){assert.ok(age>=plane.entryAt-1e-8&&age<plane.exitAt+1e-8);assert.ok(plane.active);}
    if(age<plane.entryAt-.005||age>plane.exitAt+.005)assert.equal(plane.visible,false);
    for(const drop of drops)if(Math.abs(age-drop.releaseAt)<1e-8){
     const bomb=s.bombs.find(b=>b.planeId===plane.id&&b.bombIndex===drop.bombIndex),mount=referenceAircraftPoint(plane,'f4e',REFERENCE_AIRCRAFT.f4e.mounts.bombs[0]);
     assert.ok(bomb);near(bomb.x,mount.x);near(bomb.z,mount.z);near(bomb.h,mount.h);assert.ok(bomb.h<plane.h);
    }
   }
  }
  assert.equal(s.impacts,6);assert.ok(!g.supports.includes(s));
 }
});

test('ignition applies one instantaneous enemy blast with falloff before the first burn tick',()=>{
 assert.deepEqual([R.RADIUS,R.IGNITION_RADIUS,R.TICK_SECONDS],[297,165,.25]);
 const g=scene(),direct=g.spawnUnit(1,center),edge=g.spawnUnit(1,{x:center.x-R.IGNITION_RADIUS,z:center.z}),
  groundOnly=g.spawnUnit(1,{x:center.x-286,z:center.z}),outside=g.spawnUnit(1,{x:center.x-R.RADIUS-1,z:center.z}),ally=g.spawnUnit(0,center);
 outside.x-=outside.radius;
 const airborne=g.spawnUnit(1,center);airborne.h=96;
 g.requestSupport(0,'incendiary',target);const impactAt=g.supports[0].areas[0].impactAt;
 advance(g,impactAt-.001);assert.equal(direct.hp,direct.maxHp);assert.equal(explosions(g).length,0);
 advance(g,.001);near(direct.maxHp-direct.hp,R.IGNITION_INFANTRY_DAMAGE);
 near(edge.maxHp-edge.hp,R.IGNITION_INFANTRY_DAMAGE*R.IGNITION_EDGE_SCALE);
 for(const u of [groundOnly,outside,ally,airborne])assert.equal(u.hp,u.maxHp);
 assert.equal(explosions(g).length,1);assert.equal(g.incendiaryZones[0].ignitionRadius,R.IGNITION_RADIUS);
 assert.equal(g.incendiaryZones[0].flashSeconds,R.FLASH_SECONDS);
 advance(g,R.TICK_SECONDS-.001);near(direct.maxHp-direct.hp,R.IGNITION_INFANTRY_DAMAGE);
 advance(g,.001);near(direct.maxHp-direct.hp,R.IGNITION_INFANTRY_DAMAGE+R.INFANTRY_GROUND_DPS*R.TICK_SECONDS);
 near(groundOnly.maxHp-groundOnly.hp,R.INFANTRY_GROUND_DPS*R.TICK_SECONDS);
 for(const u of [outside,ally])assert.equal(u.hp,u.maxHp);
 assert.equal(explosions(g).length,2);
});

test('each impact creates one correctly timed local shake and a skipped expiry does not replay it',()=>{
 const g=scene();g.requestSupport(0,'incendiary',{areas:[center,{x:1900,z:900},{x:1900,z:1250}]});
 const support=g.supports[0];
 for(const area of support.areas){
  advance(g,area.impactAt-support.age-.01);assert.equal(shakes(g).length,support.impacts);
  advance(g,.03);
  const zone=g.incendiaryZones.at(-1),shake=shakes(g).at(-1);
  assert.equal(shakes(g).length,support.impacts);assert.equal(shake.sourceId,zone.id);
  assert.deepEqual([shake.x,shake.z,shake.duration,shake.strength,shake.maxPixels],[zone.x,zone.z,.42,12,10]);
  assert.equal(shake.global,undefined);near(shake.startedAt,area.impactAt);near(shake.life,.4);
  g.state.paused=true;updateTacticalSupport(g,.4);g.state.paused=false;
  assert.equal(shakes(g).at(-1),shake);near(zone.age,.02);
 }
 const later=scene();later.requestSupport(0,'incendiary',target);
 advance(later,later.supports[0].areas.at(-1).impactAt+.44);
 assert.equal(explosions(later).length,6);assert.equal(shakes(later).length,0);
});

test('fire attaches to enemy personnel and armor, ticks outside the field, and ignores friendlies',()=>{
 assert.deepEqual([R.IGNITION_INFANTRY_DAMAGE,R.INFANTRY_GROUND_DPS,R.INFANTRY_STICK_DPS],[120,85.5,31.5]);
 assert.deepEqual([R.IGNITION_VEHICLE_DAMAGE,R.VEHICLE_GROUND_DPS,R.VEHICLE_STICK_DPS],[126,135,48.6]);
 const g=scene(),infantry=g.spawnUnit(1,center),friendly=g.spawnUnit(0,center),tank=g.spawnUnit(1,{...center,kind:'tank'});
 g.state.support.points[1]=SUPPORTS.armor.cost;g.requestSupport(1,'armor',center);
 const bradley=g.supports[0];Object.assign(bradley,{...center,phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0,roamPlan:{path:[],replanAt:Infinity}});
 bradley.cannon.cooldown=Infinity;
 g.requestSupport(0,'incendiary',target);const s=g.supports.find(support=>support.kind==='incendiary');advance(g,s.areas[0].impactAt+.5);
 const escort=ABRAMS_PERK_RULES.ESCORT_DAMAGE_MULTIPLIER;
 near(infantry.maxHp-infantry.hp,(R.IGNITION_INFANTRY_DAMAGE+R.INFANTRY_GROUND_DPS*.5)*escort);
 near(tank.maxHp-tank.hp,(R.IGNITION_VEHICLE_DAMAGE+R.VEHICLE_GROUND_DPS*.5)*TANK_RULES.BLAST_MULTIPLIER*.8);
 near(bradley.maxHp-bradley.hp,(R.IGNITION_VEHICLE_DAMAGE+R.VEHICLE_GROUND_DPS*.5)*BRADLEY_RULES.BLAST_MULTIPLIER);
 assert.equal(friendly.burning,undefined);assert.equal(friendly.hp,friendly.maxHp);
 for(const enemy of [infantry,tank,bradley])Object.assign(enemy,{x:1000,z:1210});
 const before=infantry.hp,beforeTank=tank.hp,beforeBradley=bradley.hp;advance(g,2);
 near(before-infantry.hp,R.INFANTRY_STICK_DPS*2*escort);near(beforeTank-tank.hp,R.VEHICLE_STICK_DPS*TANK_RULES.BLAST_MULTIPLIER*.8*2);
 near(beforeBradley-bradley.hp,R.VEHICLE_STICK_DPS*BRADLEY_RULES.BLAST_MULTIPLIER*2);
 near(infantry.burning.remaining,2);near(tank.burning.remaining,3);near(bradley.burning.remaining,3);
 g.state.paused=true;const zoneCount=g.incendiaryZones.length;advance(g,1);near(infantry.burning.remaining,2);assert.equal(g.incendiaryZones.length,zoneCount);
 g.state.paused=false;advance(g,3.5);assert.equal(infantry.burning,undefined);assert.equal(tank.burning,undefined);assert.equal(bradley.burning,undefined);
 assert.equal(g.incendiaryBurning.size,0);
});

test('burning can finish a downed soldier and award one confirmed kill to the fire source',()=>{
 const g=scene(),downed=g.spawnUnit(1,{x:center.x-R.IGNITION_RADIUS-10,z:center.z}),medic=g.spawnUnit(1,{x:downed.x,z:downed.z+50});
 g.downUnit(downed,g.units[0]);g.random=()=>.99;
 assert.ok(g.beginHeal(medic,downed));
 const hp=downed.hp,bleedTime=downed.bleedTime;
 g.requestSupport(0,'incendiary',target);
 const beforeTick=.01;
 advance(g,g.supports[0].areas[0].impactAt+R.TICK_SECONDS-beforeTick);
 assert.equal(downed.state,'wounded');
 near(downed.hp,hp);near(downed.bleedTime,bleedTime);
 advance(g,beforeTick);
 assert.equal(downed.state,'death');assert.equal(downed.hp,0);assert.equal(downed.burning,undefined);
 advance(g,1);
 assert.deepEqual(g.events.filter(e=>e.type==='supportPoints'&&e.targetId===downed.id).map(e=>[e.team,e.reason,e.amount]),[[0,'down',10],[0,'kill',20]]);
 assert.ok(!g.incendiaryBurning.has(downed));
});

test('both tank driving paths slow during fire and regain full speed when it expires',()=>{
 assert.equal(R.VEHICLE_SPEED_MULTIPLIER,.75);
 for(const player of [false,true]){
  const g=scene(),tank=g.spawnUnit(1,{...center,kind:'tank',targetX:3800,targetZ:1400});
  const infantry=g.spawnUnit(1,{...center}),infantrySpeed=g.moveSpeed(infantry);
  g.requestSupport(0,'incendiary',target);advance(g,g.supports[0].areas[0].impactAt+.1);
  assert.ok(tank.burning&&infantry.burning);near(g.moveSpeed(infantry),infantrySpeed);
  Object.assign(tank,{x:1900,z:1400});
  const input=player?{moveX:1}:null;
  if(player)g.control(tank);
  updateTank(g,tank,1,input);
  near(tank.x,1900+TANK_RULES.SPEED*.75*(1-.9/2));near(tank.trackDistance,tank.x-1900);
  near(tank.driveVelocityX,TANK_RULES.SPEED*.75);
  advance(g,R.VEHICLE_STICK_SECONDS);assert.equal(tank.burning,undefined);
  const before=tank.x;updateTank(g,tank,1,input);
  assert.ok(tank.x-before>TANK_RULES.SPEED*.75&&tank.x-before<TANK_RULES.SPEED);
  near(tank.driveVelocityX,TANK_RULES.SPEED);
 }
});

test('historical Bradley advance and reverse honor the burn speed penalty on straight and terrain routes',()=>{
 for(const routed of [false,true]){
  const g=scene(true);g.state.support.points[1]=SUPPORTS.armor.cost;
  g.requestSupport(1,'armor',center);const car=g.supports[0];
  Object.assign(car,{...center,phase:'holding',stopRemaining:30});
  car.cannon.cooldown=Infinity;
  g.requestSupport(0,'incendiary',target);
  const aircraft=g.supports.find(s=>s.kind==='incendiary');advance(g,aircraft.areas[0].impactAt+.1);
  assert.ok(car.burning);Object.assign(car,{x:car.entryX,z:1400,phase:'advancing',stopRemaining:6});
  if(routed)g.covers.push({id:'wall',type:'terrain',terrainSolid:true,x:3500,z:1400,w:150,d:150});
  advance(g,4.5);assert.equal(Boolean(car.terrainRoute),routed);
  near(car.trackDistance,4.5*car.travelSpeed*.75);
  car.phase='reversing';
  const before=car.trackDistance;advance(g,.5);
  near(before-car.trackDistance,.5*car.travelSpeed*.75);assert.equal(car.burning,undefined);
  const cooled=car.trackDistance;advance(g,.5);near(cooled-car.trackDistance,.5*car.travelSpeed);
 }
});

test('overlapping flames damage only once and produce the weighted support award for a kill',()=>{
 const g=scene(),heavy=g.spawnUnit(1,{...center,supportRole:'heavy'}),tank=g.spawnUnit(1,{...center,kind:'tank'});
 g.requestSupport(0,'incendiary',{areas:[center,{x:3200,z:550},{x:3350,z:920}]});
 const s=g.supports[0];advance(g,s.areas[0].impactAt+1.5);assert.equal(g.incendiaryZones.length,2);
 const twoBlastScale=2*(1-(1-R.IGNITION_EDGE_SCALE)*R.BOMB_HALF_SPACING/R.IGNITION_RADIUS);
 near(heavy.maxHp-heavy.hp,(twoBlastScale*R.IGNITION_INFANTRY_DAMAGE+1.5*R.INFANTRY_GROUND_DPS)*.6*ABRAMS_PERK_RULES.ESCORT_DAMAGE_MULTIPLIER);
 near(tank.maxHp-tank.hp,(twoBlastScale*R.IGNITION_VEHICLE_DAMAGE+1.5*R.VEHICLE_GROUND_DPS)*TANK_RULES.BLAST_MULTIPLIER*.8);
 heavy.hp=.1;tank.hp=.1;g.random=()=>0;advance(g,.5);
 assert.equal(heavy.state,'death');assert.equal(tank.state,'death');
 assert.equal(g.state.support.earned[0],300);assert.equal(g.incendiaryBurning.size,0);
});

test('automatic calls select three valid areas and victory, a hostile nuke, and restart clear fire',()=>{
 const g=scene(),enemy=g.spawnUnit(1,center);
 enemy.hp=enemy.maxHp=2000;
 g.state.support.autoEnabled[0]={};
 assert.ok(setAutomaticSupport(g,0,'incendiary',true));g.state.time=8;updateSupportCommander(g);
 const support=g.supports.find(s=>s.kind==='incendiary');assert.ok(support);assert.equal(support.planes.length,R.AREAS);
 assert.equal(support.areas.length,R.AREAS*R.BOMBS_PER_PLANE);
 assert.ok(g.events.some(e=>e.type==='supportAutoCall'&&e.kind==='incendiary'&&e.targetCount>0));
 advance(g,support.areas.at(-1).impactAt+.5);assert.ok(enemy.burning&&g.incendiaryZones.length);
 detonateNuclear(g,{id:++g.id,team:1,x:g.width/2,z:g.depth/2});
 assert.equal(g.incendiaryZones.length,0);assert.equal(enemy.burning,undefined);assert.ok(!g.supports.includes(support));
 g.state.support.readyAt[0].incendiary=0;assert.ok(g.requestSupport(0,'incendiary',target).ok);
 advance(g,g.supports.find(s=>s.kind==='incendiary').areas[0].impactAt+.5);assert.ok(enemy.burning&&g.incendiaryZones.length);
 g.finish(0);assert.equal(g.incendiaryZones.length,0);assert.equal(enemy.burning,undefined);assert.ok(!g.supports.some(s=>s.kind==='incendiary'));
 g.restart();assert.equal(g.incendiaryZones.length,0);assert.equal(g.incendiaryBurning.size,0);assert.equal(g.state.support.readyAt[0].incendiary,0);
});
