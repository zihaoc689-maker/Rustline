import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {MAPS,MONSTER_BATTLEFIELD,getBattlefield,createBattlefieldCovers} from '../battlefields.js';
import {moveWithTerrain,routeGround,segmentClear} from '../terrain-navigation.js';
import {drawBattlefieldGround,drawTerrainObstacle,terrainIsPit} from '../battlefield-art.js';
import {createScenery} from '../scenery.js';

const map=MONSTER_BATTLEFIELD;

test('the coalition battlefield has three bases and seven breaches across three open edges',()=>{
 assert.equal(getBattlefield('9'),map);
 assert.equal(MAPS.length,8);
 assert.ok(!MAPS.includes(map));
 assert.ok(map.width>MAPS[0].width*2&&map.depth>MAPS[0].depth*2);
 assert.equal(new Set(map.coalitionBases.map(p=>p.z)).size,3);
 assert.deepEqual(['east','north','south'].map(side=>map.hordeEntries.filter(p=>p.side===side).length),[3,2,2]);
 const covers=createBattlefieldCovers(map);
 assert.equal(new Set(covers.map(c=>c.id)).size,covers.length);
 assert.ok(covers.every(c=>c.x-c.w/2>=0&&c.x+c.w/2<=map.width&&c.z-c.d/2>=0&&c.z+c.d/2<=map.depth));
 assert.ok(map.layout.routes.some(route=>route.points[0].z<1000&&route.points.at(-1).z>3200));
 for(const entry of map.hordeEntries){
  const atEdge=entry.side==='east'?map.width-entry.x:entry.side==='north'?entry.z:map.depth-entry.z;
  assert.ok(atEdge>0&&atEdge<=300);
  assert.ok(!covers.some(c=>c.terrainSolid&&Math.abs(entry.x-c.x)<c.w/2+220&&Math.abs(entry.z-c.z)<c.d/2+220));
 }
});

test('only the indicated west basin is removed, opening a direct ground crossing to the signal tower',()=>{
 const walls=createBattlefieldCovers(map).filter(c=>c.terrainSolid);
 assert.ok(!walls.some(c=>c.id==='terrain-quarantine-basin'));
 assert.ok(walls.some(c=>c.id==='terrain-quarantine-settling-trench'));
 assert.ok(walls.some(c=>c.id==='terrain-quarantine-rail-ditch'));
 assert.ok(segmentClear({x:3700,z:2080},{x:4800,z:2100},walls,39));
});

test('the former buildings west of the north and south breaches are clear for vehicle traffic',()=>{
 const game=new Game({mode:'Monster',seed:240});
 assert.equal(game.map,map);
 const removed=[
  {id:'terrain-quarantine-north-building',x:3590,z:455,halfWidth:320},
  {id:'terrain-quarantine-scrap-stacks',x:3010,z:3760,halfWidth:250},
 ];
 const walls=game.covers.filter(cover=>cover.terrainSolid);
 for(const {id,x,z,halfWidth} of removed){
  assert.ok(!map.layout.solids.some(solid=>solid.id===id));
  assert.ok(!game.covers.some(cover=>cover.id===id));
  const reach=halfWidth+110;
  const start={x:x-reach,z,radius:62,team:0};
  const end={x:x+reach,z};
  assert.ok(segmentClear(start,end,walls,start.radius));
  assert.deepEqual(routeGround(game,start,end),[end]);
  assert.deepEqual(moveWithTerrain(game,start,end.x-start.x,0),end);
 }
 const mounted=createScenery(game).filter(prop=>prop.anchorTerrainId);
 assert.deepEqual(mounted.map(prop=>[prop.anchorTerrainId,prop.kind,prop.variant]),[
  ['terrain-quarantine-filter-n','warningBeacon',0],
  ['terrain-quarantine-freight-yard','powerBox',1],
  ['terrain-quarantine-reactor','brokenPipe',3],
  ['terrain-quarantine-west-works','warningBeacon',4],
  ['terrain-quarantine-plant-barrier','powerBox',0],
  ['terrain-quarantine-plant-dam','fuelDrums',1],
 ]);
});

test('all monster breaches connect to all coalition bases around real walls and pits',()=>{
 const covers=createBattlefieldCovers(map),walls=covers.filter(c=>c.terrainSolid);
 const game={width:map.width,depth:map.depth,covers,blocksCoverFor:c=>c.terrainSolid};
 for(const radius of [24,62])for(const base of map.coalitionBases)for(const entry of map.hordeEntries){
  const unit={...entry,radius,team:1},route=routeGround(game,unit,base);
  assert.deepEqual(route.at(-1),base);
  let previous=unit;
  for(const point of route){
   assert.ok(segmentClear(previous,point,walls,radius));
   previous=point;
  }
 }
 assert.ok(game.navigationStats.builds<=2);
});

test('coalition camps, breaches, filtration structures and fence beacons match the authored map',()=>{
 const ground=[],labels=[];
 const ctx={save(){},restore(){},fillText(value){labels.push(value);}};
 const game={map,width:map.width,depth:map.depth,covers:createBattlefieldCovers(map)};
 const r={
  width:1200,height:640,ctx,game,snap:Math.round,
  project:(x,z,h=0)=>({x:x*.25,y:(z-h)*.2,scale:.25}),
  screenToWorld:(x,y)=>({x:2000+x,z:1300+y}),
  rect(){},line(){},poly(){},
  groundRect(...args){ground.push(args);},
 };
 assert.equal(drawBattlefieldGround(r,map),true);
 for(const zone of map.layout.regions.filter(a=>a.kind==='coalitionPad'||a.kind==='breach')){
  assert.ok(ground.some(([x,z,w,d])=>x===zone.x&&z===zone.z&&w===zone.w&&d===zone.d));
 }
 for(const label of ['美军防线','俄军防线','欧洲联军防线','东侧封锁线'])assert.ok(labels.includes(label));
 const slabs=ground.filter(a=>['#44504a','#414b45','#384440'].includes(a[4]));
 assert.ok(slabs.length>0&&slabs.length<40,'industrial surface details are culled to the viewport');
 for(const cover of game.covers.filter(c=>c.terrainSolid)){
  assert.equal(drawTerrainObstacle(r,cover).pit,terrainIsPit(cover));
  assert.equal(cover.blocksProjectiles,!terrainIsPit(cover));
 }
 assert.ok(labels.includes('FILTER'));
 const scenery=createScenery(game);
 assert.ok(scenery.filter(o=>o.kind==='warningBeacon').length>=4);
 assert.ok(scenery.every(o=>o.theme===map.key&&!o.blocksMovement));
 assert.ok(scenery.filter(o=>o.anchorTerrainId).every(o=>game.covers.some(c=>c.terrainSolid&&c.id===o.anchorTerrainId)));
});
