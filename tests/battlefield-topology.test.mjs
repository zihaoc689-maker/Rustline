import {isBuilding} from '../scene-plan.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Game} from '../engine.js';
import {MAPS,MONSTER_BATTLEFIELD,SCENE_SCALE,createBattlefieldCovers} from '../battlefields.js';
import {segmentClear} from '../terrain-navigation.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {stagingX} from './fixtures/rear-staging.mjs';

const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const overlap=(u,c,r=u.radius)=>Math.abs(u.x-c.x)<c.w/2+r-.01&&Math.abs(u.z-c.z)<c.d/2+r-.01;
function make(map=1,mode='Battle',playerTeam=-1,legacyFactions=false){const g=new Game({map,mode,playerTeam,leftFaction:'Normal',rightFaction:'Normal',seed:1210},{legacyFactions});g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;return g;}

test('eight proportional topologies keep fixed structures inside the scaled battle core without changing the historical catalog',()=>{
 assert.deepEqual(MAPS.map(m=>m.depth),[1728,1920,2160,1584,1920,2016,2304,2112]);
 const signatures=new Set();for(const map of MAPS){const g=make(map.id);assert.equal(g.width,4680);assert.equal(g.depth,map.depth);assert.ok(Object.isFrozen(map.layout.solids));
  const fixed=g.covers.filter(c=>c.terrainSolid);assert.ok(fixed.length>=6);signatures.add(fixed.map(c=>`${c.kind}:${c.x}:${c.z}:${c.w}:${c.d}`).join('|'));
  assert.deepEqual(map.coreBounds,{x:0,z:0,width:g.width,depth:g.depth});
  for(const c of fixed){assert.ok(c.x-c.w/2>=750*SCENE_SCALE&&c.x+c.w/2<=3150*SCENE_SCALE,`${map.key}/${c.id}: fixed structures stay clear of both rear zones after scaling their positions`);assert.equal(g.blocksCoverFor(c,0),true);assert.equal(g.blocksCoverFor(c,1),true);assert.equal(c.indestructible,!isBuilding(c));assert.equal(g.damageCover(c,100000,{team:0}),isBuilding(c)?c.structureMax:0);}
  assert.ok(map.layout.routes.length>=2);assert.ok(map.layout.regions.length>=3);
  assert.deepEqual(createBattlefieldCovers(map).filter(c=>c.terrainSolid).map(c=>c.id),fixed.map(c=>c.id));
 }assert.equal(signatures.size,8);
});

test('all 96 infantry/tank cross-field routes are clear in both directions and all three depth bands',()=>{
 for(const map of MAPS){const g=make(map.id);for(const radius of [18,62])for(const team of [0,1])for(const band of [.16,.5,.84]){
  const z=g.depth*band,actor={x:stagingX(g,team,radius),z,team,radius},goal={x:stagingX(g,1-team,radius),z},path=g.route(actor,goal),walls=g.covers.filter(c=>g.blocksCoverFor(c,team));assert.ok(path.length,`${map.key}/${radius}/${team}/${band}`);
  let previous=actor;for(const point of path){assert.ok(Number.isFinite(point.x)&&Number.isFinite(point.z));assert.ok(segmentClear(previous,point,walls,radius-.01),`${map.key} path cannot cut a wall`);previous=point;}near(path.at(-1).x,goal.x);near(path.at(-1).z,goal.z);
 }}
});

test('navigation reuses geometry by team and body radius instead of rebuilding it for each soldier',()=>{
 const g=make(1),u={x:580,z:g.depth/2,team:0,radius:18},goal={x:g.width-580,z:g.depth/2};g.route(u,goal);const builds=g.navigationStats.builds,t=performance.now();for(let i=0;i<200;i++)assert.ok(g.route(u,goal).length);const elapsed=performance.now()-t;
 assert.equal(g.navigationStats.builds,builds);assert.ok(g.navigationStats.hits>=200);assert.ok(g._navigationGraphs.size<=16);assert.ok(elapsed<2000,`200 cached queries took ${elapsed}ms`);
 g.covers.push({id:'occupied-extra',type:'crate',x:g.width/2,z:g.depth/2,w:160,d:100});const holder=g.spawnUnit(0,{x:g.width/2-100,z:g.depth/2});holder.covering={coverId:'occupied-extra',x:holder.x,z:holder.z,side:-1,slot:0};g.route(u,goal);assert.ok(g.navigationStats.builds>builds,'newly occupied cover invalidates the graph');
});

test('solid walls stop actual projectiles on both teams at every cover-probability roll, pits do not',()=>{
 for(const team of [0,1])for(const roll of [0,.749999,.75,.999999])for(const pit of [false,true]){
  const g=make();g.units=[];g.covers=[{id:'physical',type:'terrain',terrainSolid:true,indestructible:true,blocksProjectiles:!pit,x:1100,z:700,w:120,d:150,h:100}];g.vehicles=[];
  const shooter=g.spawnUnit(team,{x:team?1450:750,z:700,weapon:'AK'}),enemy=g.spawnUnit(1-team,{x:team?750:1450,z:700});enemy.hp=enemy.maxHp=10000;shooter.cooldown=0;g.random=()=>.5;assert.equal(g.fire(shooter,enemy),true);g.random=()=>roll;g.updateBullets(1);
  assert.equal(enemy.hp<10000,pit);assert.equal(g.lineBlocked(shooter,enemy),!pit);assert.equal(g.blocksCoverFor(g.covers[0],team),true);assert.equal(g.blocksBulletFor(g.covers[0],team),!pit);
  assert.equal(g.interact(shooter),false);assert.ok(!shooter.covering);
 }
});

test('a large diagonal move cannot tunnel through a wall or pit, and a contacting soldier can slide away',()=>{
 for(const radius of [18,62])for(const terrain of ['wall','pit']){const g=make();g.covers=[{id:terrain,type:'terrain',terrainSolid:true,blocksProjectiles:terrain!=='pit',x:1500,z:750,w:300,d:300}];const actor={x:1100,z:350,radius,h:0,team:0};
  g.resolveCover(actor,900,900);assert.equal(overlap(actor,g.covers[0]),false);assert.ok(actor.x<1350-radius||actor.z<600-radius,'swept diagonal never crosses the interior');
  const before={...actor};g.resolveCover(actor,-100,-100);assert.ok(actor.x<before.x&&actor.z<before.z,'contact can be left without sticking');
 }
});

test('historical Bradley follows and retraces safe routes on all eight maps, holds six seconds, and finishes only at its entry',()=>{
 for(const map of MAPS)for(const team of [0,1]){const g=make(map.id,'Battle',-1,true);g.units=[];g.state.support.points[team]=1000;g.requestSupport(team,'armor',{x:g.width/2,z:g.depth/2});const car=g.supports[0],fixed=g.covers.filter(c=>c.terrainSolid);let hold=0,reverse=false,zChanged=false;
  for(let i=0;i<2400&&g.supports.includes(car);i++){updateTacticalSupport(g,.02);if(car.phase==='holding')hold+=.02;if(car.phase==='reversing')reverse=true;zChanged||=Math.abs(car.z-g.depth/2)>30;assert.ok(!fixed.some(c=>overlap(car,c,75)),`${map.key}/${team} vehicle enters terrain`);}
  assert.equal(car.phase,'finished');near(car.x,car.entryX);near(car.life,0);near(car.trackDistance,0,.001);near(hold,6,.021);assert.ok(reverse&&zChanged);assert.ok(car.terrainRoute.waypoints.length>=4);assert.equal(g.supports.includes(car),false);
 }
});

test('historical Bradley uses its straight support route when the arena has no terrain',()=>{
 const g=make(1,'Battle',-1,true);g.units=[];g.covers=[];g.state.support.points[0]=160;g.requestSupport(0,'armor',{x:1950,z:430});const car=g.supports[0];updateTacticalSupport(g,car.life+.1);assert.equal(car.terrainRoute,undefined);assert.equal(car.phase,'finished');near(car.x,car.entryX);near(car.z,430);
});

test('modern Monster matches always use the isolated industrial battlefield and coalition rear facilities',()=>{
 for(const map of MAPS)for(const playerFaction of ['US','Russia','Europe']){
  const g=new Game({map:map.id,mode:'Monster',playerFaction,seed:1210});
  assert.equal(g.map,MONSTER_BATTLEFIELD);
  assert.deepEqual(g.covers.filter(c=>c.terrainSolid).map(c=>c.id),g.map.layout.solids.map(c=>c.id));
  assert.equal(g.covers.filter(c=>c.rearDefense&&c.team===g.state.monsterTeam).length,0);
  assert.deepEqual(g.supplyStations.map(s=>s.ownerFaction),['US','Russia','Europe']);
  assert.equal(g.player.ownerFaction,playerFaction);
 }
});

test('historical Monster matches retain the selected battlefield topology and a single human rear',()=>{
 for(const map of MAPS)for(const playerTeam of [0,1]){
  const g=new Game({map:map.id,mode:'Monster',playerTeam,seed:1210},{legacyFactions:true});
  assert.equal(g.map,map);
  assert.deepEqual(g.covers.filter(c=>c.terrainSolid).map(c=>c.id),map.layout.solids.map(c=>c.id));
  assert.equal(g.covers.filter(c=>c.rearDefense&&c.team===g.state.monsterTeam).length,0);
  assert.equal(g.supplyStations.length,1);
 }
});

test('ordinary AI leaves a blocked firing lane and gets a clear shot around a fixed wall',()=>{
 const g=make();g.units=[];g.covers=[{id:'wall',type:'terrain',terrainSolid:true,blocksProjectiles:true,x:1450,z:700,w:180,d:360}];g.vehicles=[];
 const u=g.spawnUnit(0,{x:1050,z:700,weapon:'AK'}),enemy=g.spawnUnit(1,{x:1950,z:700,weapon:'AK'});g.units=[u,enemy];for(const v of [u,enemy]){v.invulnerable=true;v.grenades=0;v.medkits=0;v.rushCooldown=Infinity;}enemy.action={type:'hold',targetId:enemy.id};enemy.actionTime=Infinity;u.cooldown=0;const original={x:u.x,z:u.z};let clear=false,shot=false;
 for(let i=0;i<1200;i++){g.tick(1/60,{});clear||=!g.lineBlocked(u,enemy);shot||=g.events.some(e=>e.type==='shot'&&e.unitId===u.id);assert.ok(!overlap(u,g.covers[0]));if(clear&&shot)break;}
 assert.ok(Math.abs(u.z-original.z)>120,'AI uses vertical space to go around the obstacle');assert.ok(clear&&shot,'AI reaches a real firing lane instead of stepping in place');
});
