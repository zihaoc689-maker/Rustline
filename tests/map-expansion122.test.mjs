import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {Game} from '../engine.js';
import {MAPS,createBattlefieldCovers,SCENE_SCALE,BUILDING_KINDS,PIT_KINDS} from '../battlefields.js';
import {segmentClear} from '../terrain-navigation.js';
import {groundVehicleHull} from '../ground-vehicle-collision.js';
import {stagingX} from './fixtures/rear-staging.mjs';

// Independent geometry captured from the shipped v1.21, before either expansion.
const previous=JSON.parse(fs.readFileSync(new URL('./fixtures/battlefields-v121.json',import.meta.url),'utf8'));
const expectedDepths=[1728,1920,2160,1584,1920,2016,2304,2112];
const fixedKinds=['ticketBooth','retainingWall','shelf','cargoStack','tunnelWall','engineBlock','machine','marketBlock','marketStall','ruinedBuilding','brokenWall','container','railPit','servicePit','crater'];
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-7,`${label}: ${a} != ${b}`);
const point=p=>({...p,x:p.x*1.2,z:p.z*1.2});
const rect=(r,fixed=false)=>({...point(r),w:r.w*(fixed?1:1.2),d:r.d*(fixed?1:1.2)});
const make=id=>new Game({map:id,mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1230+id});

test('v1.21 authoring stays byte-identical and v1.22 outer dimensions remain without border padding',()=>{
 const source=fs.readFileSync(new URL('../battlefields.js',import.meta.url),'utf8'),start=source.indexOf('const layouts=['),end=source.indexOf('\n];',start)+3;
 assert.ok(start>=0&&end>start);assert.equal(crypto.createHash('sha256').update(source.slice(start,end)).digest('hex'),previous.authoredLayoutsSHA256);
 assert.equal(SCENE_SCALE,1.2);assert.deepEqual([...BUILDING_KINDS,...PIT_KINDS],fixedKinds);assert.deepEqual(MAPS.map(m=>m.depth),expectedDepths);
 for(const map of MAPS){const old=previous.maps.find(m=>m.id===map.id);
  assert.equal(map.key,old.key);assert.equal(map.width,4680);near(map.width/old.width,1.2,'width ratio');near(map.depth/old.depth,1.2,'depth ratio');
  assert.deepEqual(map.sourceBounds,{x:0,z:0,width:old.width,depth:old.depth});assert.deepEqual(map.coreBounds,{x:0,z:0,width:map.width,depth:map.depth});assert.deepEqual(map.layout.coreBounds,map.coreBounds);
  assert.equal(map.sourceWidth,old.width);assert.equal(map.sourceDepth,old.depth);assert.equal(map.layout.sourceDepth,old.depth);assert.equal(map.layout.depth,map.depth);assert.equal(map.layoutVersion,'terrain-1.23');
  assert.deepEqual(map.expansion,{revision:'scene-1.23',mode:'proportional',sourceVersion:'1.21.0',sceneScale:1.2,widthFactor:1.2,depthFactor:1.2,paddingX:0,paddingZ:0,addedWidth:map.width-old.width,addedDepth:map.depth-old.depth,positionsScaled:true,preservesGeometry:false,preservesBuildings:true,preservesPits:true});
  assert.ok(Object.isFrozen(map.layout.solids));assert.ok(Object.isFrozen(map.expansion));
 }
});

test('every scene center, ground area, cover footprint and route scales from the independent original',()=>{
 for(const map of MAPS){const old=previous.maps.find(m=>m.id===map.id).layout;
  assert.equal(map.layout.title,old.title);assert.equal(map.layout.description,old.description);
  assert.deepEqual(map.layout.regions,old.regions.map(r=>rect(r)));assert.deepEqual(map.layout.covers,old.covers.map(r=>rect(r)));
  assert.deepEqual(map.layout.solids,old.solids.map(r=>rect(r,fixedKinds.includes(r.kind))));
  assert.deepEqual(map.layout.routes,old.routes.map(r=>({...r,width:r.width*1.2,points:r.points.map(point)})));
  assert.deepEqual(map.obstacles,map.layout.covers.map(c=>[c.x,c.z,c.w,c.d]));
  const runtime=createBattlefieldCovers(map);assert.equal(runtime.length,old.solids.length+old.covers.length);
  for(let i=0;i<map.layout.solids.length;i++){const expected=map.layout.solids[i];for(const key of ['id','kind','x','z','w','d','h','material','blocksProjectiles'])assert.equal(runtime[i][key],expected[key]);assert.equal(runtime[i].terrainSolid,true);assert.equal(runtime[i].indestructible,true);}
 }
});

test('all pairwise scene spacing and authored route leg lengths expand by 1.2 instead of translating',()=>{
 let nonTranslation=0;
 for(const map of MAPS){const old=previous.maps.find(m=>m.id===map.id).layout,before=[...old.solids,...old.covers],after=[...map.layout.solids,...map.layout.covers];
  for(let i=0;i<before.length;i++){if(Math.abs(after[i].x-before[i].x-390)>1e-7)nonTranslation++;for(let j=i+1;j<before.length;j++)near(Math.hypot(after[i].x-after[j].x,after[i].z-after[j].z),Math.hypot(before[i].x-before[j].x,before[i].z-before[j].z)*1.2,map.key+' spacing');}
  for(let i=0;i<old.routes.length;i++)for(let j=1;j<old.routes[i].points.length;j++){const a=old.routes[i].points,b=map.layout.routes[i].points;near(Math.hypot(b[j].x-b[j-1].x,b[j].z-b[j-1].z),Math.hypot(a[j].x-a[j-1].x,a[j].z-a[j-1].z)*1.2,map.key+' route length');}
 }assert.ok(nonTranslation>50);
});

test('64 outer depth routes stay navigable for both infantry and tanks on both teams',()=>{
 for(const map of MAPS){const g=make(map.id);for(const radius of [18,62])for(const team of [0,1])for(const band of [.03,.97]){
  const z=Math.max(radius+16,Math.min(g.depth-radius-16,g.depth*band)),actor={x:stagingX(g,team,radius),z,team,radius},goal={x:stagingX(g,1-team,radius),z},path=g.route(actor,goal),walls=g.covers.filter(c=>g.blocksCoverFor(c,team));assert.ok(path.length,`${map.key}/${radius}/${team}/${band}`);
  let prev=actor;for(const p of path){assert.ok(segmentClear(prev,p,walls,radius-.01));assert.ok(p.x>=radius&&p.x<=g.width-radius&&p.z>=radius&&p.z<=g.depth-radius);prev=p;}near(path.at(-1).x,goal.x,'destination x');near(path.at(-1).z,goal.z,'destination z');
 }}
});

test('infantry and tanks can move along all four sides of every expanded arena',()=>{
 for(const map of MAPS)for(const kind of ['human','tank'])for(const side of ['north','south','west','east']){
  const g=make(map.id);g.units=[];const radius=kind==='tank'?62:18,edge=Math.max(radius+20,g.depth*.04),horizontal=side==='north'||side==='south';
  const x=side==='west'?g.width*.06:side==='east'?g.width*.94:g.width/2,z=side==='north'?edge:side==='south'?g.depth-edge:g.depth/2;
  // Each edge exercise uses the team that owns its rear cover.
  const u=g.spawnUnit(side==='east'?1:0,{kind,x,z}),speed=g.moveSpeed(u,false);
  g.move(u,horizontal?1:0,horizontal?0:1,.25,false);
  near(Math.hypot(u.x-x,u.z-z),speed*.25,map.key+'/'+kind+'/'+side);
  const hull=groundVehicleHull(u)??{minX:u.x-radius,maxX:u.x+radius,minZ:u.z-radius,maxZ:u.z+radius};
  assert.ok(hull.minX>=0&&hull.maxX<=g.width&&hull.minZ>=0&&hull.maxZ<=g.depth);
 }
});
