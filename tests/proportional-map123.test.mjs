import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Game} from '../engine.js';
import {MAPS,BUILDING_KINDS,PIT_KINDS,isFixedSizeTerrain,scaleScenePoint,scaleSceneFootprint} from '../battlefields.js';
import {segmentClear} from '../terrain-navigation.js';
import {updateTacticalSupport,BRADLEY_RULES} from '../tactical-support.js';
import {stagingX} from './fixtures/rear-staging.mjs';

const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/battlefields-v121.json',import.meta.url),'utf8'));
const near=(a,b,label,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${label}: ${a} != ${b}`);
const overlap=(u,c,r=75)=>Math.abs(u.x-c.x)<c.w/2+r-.01&&Math.abs(u.z-c.z)<c.d/2+r-.01;
const make=(map=1,mode='Battle',playerTeam=-1,legacyFactions=mode==='Monster')=>{const g=new Game({map,mode,playerTeam,leftFaction:'Normal',rightFaction:'Normal',seed:1230},{legacyFactions});g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;return g;};

test('every building and pit retains original body dimensions, material, count and projectile behavior',()=>{
 let buildings=0,pits=0;
 for(const map of MAPS){const old=baseline.maps.find(m=>m.id===map.id).layout;
  for(const kinds of [BUILDING_KINDS,PIT_KINDS]){const before=old.solids.filter(s=>kinds.includes(s.kind)),after=map.layout.solids.filter(s=>kinds.includes(s.kind));
   assert.equal(after.length,before.length,map.key+' fixed body count');
   for(let i=0;i<before.length;i++){const a=after[i],b=before[i];for(const key of ['id','kind','w','d','h','material','blocksProjectiles'])assert.equal(a[key],b[key],map.key+'/'+b.id+'/'+key);near(a.x,b.x*1.2,b.id+' x');near(a.z,b.z*1.2,b.id+' z');}
   if(kinds===BUILDING_KINDS)buildings+=before.length;else pits+=before.length;
  }
 }assert.ok(buildings>=35);assert.equal(pits,8);
});

test('loose debris and ordinary covers enlarge their ground footprint while preserving physical height and count',()=>{
 let debris=0,covers=0;
 for(const map of MAPS){const old=baseline.maps.find(m=>m.id===map.id).layout;
  const before=old.solids.filter(s=>!isFixedSizeTerrain(s)),after=map.layout.solids.filter(s=>!isFixedSizeTerrain(s));assert.equal(after.length,before.length);
  for(let i=0;i<before.length;i++){assert.equal(after[i].id,before[i].id);assert.equal(after[i].kind,before[i].kind);assert.equal(after[i].h,before[i].h);near(after[i].w,before[i].w*1.2,'rubble width');near(after[i].d,before[i].d*1.2,'rubble depth');debris++;}
  assert.equal(map.layout.covers.length,old.covers.length);for(let i=0;i<old.covers.length;i++){const a=map.layout.covers[i],b=old.covers[i];for(const key of ['id','type','h'])assert.equal(a[key],b[key]);near(a.w,b.w*1.2,'cover width');near(a.d,b.d*1.2,'cover depth');covers++;}
 }assert.equal(debris,4);assert.equal(covers,48);
});

test('shared scene transforms are pure and keep fixed bodies and vertical dimensions explicit',()=>{
 const source=Object.freeze({id:'sample',x:125,z:75,w:160,d:90,h:55,material:'brick',kind:'ticketBooth',extra:'kept'});
 assert.deepEqual(scaleScenePoint(source),{...source,x:150,z:90});assert.deepEqual(scaleSceneFootprint(source),{...source,x:150,z:90,w:192,d:108});assert.deepEqual(scaleSceneFootprint(source,true),{...source,x:150,z:90});
 assert.deepEqual(source,{id:'sample',x:125,z:75,w:160,d:90,h:55,material:'brick',kind:'ticketBooth',extra:'kept'});assert.equal(isFixedSizeTerrain(source),true);assert.equal(isFixedSizeTerrain({battlefieldKind:'crater'}),true);assert.equal(isFixedSizeTerrain('rubble'),false);
});

test('160 routes cross all eight proportionally enlarged topologies in five depth bands and both directions',()=>{
 let count=0;for(const map of MAPS){const g=make(map.id);for(const radius of [18,62])for(const team of [0,1])for(const band of [.03,.16,.5,.84,.97]){
  const z=Math.max(radius+16,Math.min(g.depth-radius-16,g.depth*band)),actor={x:stagingX(g,team,radius),z,team,radius},goal={x:stagingX(g,1-team,radius),z},path=g.route(actor,goal),walls=g.covers.filter(c=>g.blocksCoverFor(c,team));assert.ok(path.length,`${map.key}/${radius}/${team}/${band}`);
  let last=actor;for(const p of path){assert.ok(segmentClear(last,p,walls,radius-.01),`${map.key} route intersects terrain`);last=p;}near(last.x,goal.x,'route goal x');near(last.z,goal.z,'route goal z');count++;
 }}assert.equal(count,160);
});

test('16 historical Bradley trips avoid unchanged buildings and pits, hold six seconds, then retrace to entry',()=>{
 let count=0;for(const map of MAPS)for(const team of [0,1]){const g=make(map.id,'Battle',-1,true);g.units=[];g.state.support.points[team]=160;assert.equal(g.requestSupport(team,'armor',{x:g.width/2,z:g.depth/2}).ok,true);
  const car=g.supports[0],walls=g.covers.filter(c=>c.terrainSolid);let hold=0,reversed=false;
  for(let i=0;i<2800&&g.supports.includes(car);i++){updateTacticalSupport(g,.02);if(car.phase==='holding')hold+=.02;reversed||=car.phase==='reversing';assert.equal(walls.some(c=>overlap(car,c)),false,`${map.key}/${team} terrain collision`);}
  assert.equal(car.phase,'finished');assert.ok(reversed);assert.equal(g.supports.includes(car),false);near(hold,BRADLEY_RULES.STOP_SECONDS,'holding duration',.021);near(car.x,car.entryX,'returned to entry');near(car.life,0,'support ended');count++;
 }assert.equal(count,16);
});

test('both historical Monster orientations retain all transformed terrain and omit monster rear facilities',()=>{
 let count=0;for(const map of MAPS)for(const playerTeam of [0,1]){const g=make(map.id,'Monster',playerTeam);
  assert.deepEqual(g.covers.filter(c=>c.terrainSolid).map(c=>[c.id,c.x,c.z,c.w,c.d,c.h]),map.layout.solids.map(c=>[c.id,c.x,c.z,c.w,c.d,c.h]));
  assert.equal(g.covers.filter(c=>c.rearDefense&&c.team===g.state.monsterTeam).length,0);assert.equal(g.supplyStations.length,1);
  const human=g.state.humanTeam,radius=25,goalX=team=>team===human?stagingX(g,team,radius):team?g.width-580:580;
  for(const team of [0,1]){const actor={x:goalX(team),z:g.depth/2,team,radius};assert.ok(g.route(actor,{x:goalX(1-team),z:g.depth/2}).length);}count++;
 }assert.equal(count,16);
});
