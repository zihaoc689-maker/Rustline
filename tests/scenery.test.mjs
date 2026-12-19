import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../engine.js';
import {MAPS,MONSTER_BATTLEFIELD} from '../battlefields.js';
import {createScenery,drawSceneryProp,SCENERY_THEMES} from '../scenery.js';

const originalMaps=JSON.parse(readFileSync(new URL('./fixtures/battlefields-v121.json',import.meta.url),'utf8')).maps;

const make=(map=1,more={})=>new Game({map,mode:'Battle',leftFaction:'Normal',rightFaction:'Normal',playerTeam:-1,seed:71004,...more});
function recorder(center={x:1300,z:380}){
 const calls=[],ctx={save(){},restore(){},fillText(...args){calls.push(['text',...args]);}};
 const r={ctx,width:1440,height:1000,snap:v=>Math.round(v),project:(x,z,h=0)=>({x:720+(x-center.x),y:500+(z-center.z)-h,scale:.95}),rect:(...args)=>calls.push(['rect',...args]),poly:(...args)=>calls.push(['poly',...args]),line:(...args)=>calls.push(['line',...args])};
 return {r,calls};
}

test('all eight maps have distinct scenery with interior props restricted to fixed terrain',()=>{
 const signatures=new Set();
 for(const map of MAPS){
  const game=make(map.id),props=createScenery(game);
  assert.ok(props.length>=12,map.key);
  assert.equal(new Set(props.map(p=>p.id)).size,props.length);
  for(const kind of ['lamp','burningBarrel','wreckedCar'])assert.ok(props.some(p=>p.kind===kind),map.key+' '+kind);
  assert.ok(props.some(p=>SCENERY_THEMES[map.key].some(([kind])=>kind===p.kind)));
  signatures.add(props.map(p=>`${p.kind}:${p.x}:${p.z}`).join('|'));
  for(const prop of props){assert.equal(prop.theme,map.key);assert.equal(prop.decorative,true);assert.equal(prop.blocksMovement,false);if(prop.z>=0&&prop.z<=game.depth){const terrain=game.covers.find(c=>c.id===prop.anchorTerrainId);assert.ok(terrain?.terrainSolid,'interior decoration has a real fixed-terrain anchor');assert.doesNotMatch(String(terrain.kind).toLowerCase(),/pit|trench|ditch|crater|track|pool|water/,'roof decorations never float over holes');assert.ok(Math.abs(prop.x-terrain.x)<=terrain.w/2&&Math.abs(prop.z-terrain.z)<=terrain.d/2,'decorative anchor never takes a walkable alley');}else assert.equal(prop.anchorTerrainId,undefined);}
 }
 assert.equal(signatures.size,8);
});

test('scenery rebuilds deterministically without consuming simulation RNG or changing collision and navigation',()=>{
 const game=make(5),rng=game.rng,covers=JSON.stringify(game.covers),units=JSON.stringify(game.units);
 const a=createScenery(game),b=createScenery(game);
 assert.deepEqual(a,b);assert.equal(game.rng,rng);assert.equal(JSON.stringify(game.covers),covers);assert.equal(JSON.stringify(game.units),units);
 const u=game.units.find(u=>u.team===0),goal={x:950,z:380},path=game.route(u,goal);
 createScenery(game);assert.deepEqual(game.route(u,goal),path);
});

test('scene expansion spreads edge decoration and keeps decorative bodies and building-mounted props at their original size',()=>{
 for(const original of originalMaps){
  const game=make(original.id),current=createScenery(game),before=createScenery({map:original,width:original.width,depth:original.depth,covers:[]});
  const edge=current.filter(p=>!p.anchorTerrainId);assert.equal(edge.length,before.length,original.key+' edge decoration count');
  for(const old of before){
   const prop=edge.find(p=>p.id===old.id);assert.ok(prop);assert.ok(Math.abs(prop.x-old.x*1.2)<1e-9);assert.ok(Math.abs(prop.z-old.z*1.2)<1e-9);
   const a=recorder(old),b=recorder(prop);drawSceneryProp(a.r,old,1.234);drawSceneryProp(b.r,prop,1.234);assert.deepEqual(b.calls,a.calls,old.id+' painted body is unchanged');
  }
  for(const prop of current.filter(p=>p.anchorTerrainId)){
   const solid=game.covers.find(c=>c.id===prop.anchorTerrainId);assert.equal(prop.x,solid.x);assert.equal(prop.z,solid.z);assert.equal(prop.sortZ,solid.z+solid.d/2+.01);assert.equal(prop.h,Math.min(112,solid.h||65));
   assert.doesNotMatch(String(solid.kind).toLowerCase(),/pit|crater/,'decoration remains attached to physical solid roofs');
  }
 }
});

test('each decorative prop draws finite native pixel geometry at every map and time',()=>{
 const drawn=new Set();
 for(const map of MAPS)for(const prop of createScenery(make(map.id))){
  const {r,calls}=recorder(prop);drawSceneryProp(r,prop,1.234);drawn.add(prop.kind);assert.ok(calls.length>3,prop.kind);
  const walk=value=>{if(typeof value==='number')assert.ok(Number.isFinite(value),prop.kind);else if(Array.isArray(value))value.forEach(walk);else if(value&&typeof value==='object')Object.values(value).forEach(walk);};
  calls.forEach(walk);
 }
 assert.ok(drawn.size>=24);
});

test('lamps, barrel flame, leaking pipes and quarantine beacons visibly animate without randomness',()=>{
 for(const [kind,t0,t1]of [['lamp',0,.7],['burningBarrel',0,.17],['brokenPipe',0,.21],['leak',0,.28],['warningBeacon',0,.55]]){
  const prop={kind,x:1000,z:-15,variant:1,phase:0},a=recorder(),b=recorder(),again=recorder();
  drawSceneryProp(a.r,prop,t0);drawSceneryProp(b.r,prop,t1);drawSceneryProp(again.r,prop,t1);
  assert.notDeepEqual(a.calls,b.calls,kind+' changes');assert.deepEqual(b.calls,again.calls,kind+' deterministic');
 }
});

test('the coalition has only tower sandbags and keeps three supply depots',()=>{
 const game=make(1,{mode:'Monster',playerFaction:'US'});
 assert.equal(game.map,MONSTER_BATTLEFIELD);
 assert.equal(game.rearDefenses.length,0);
 assert.deepEqual(game.fieldSupport.garrisonCounts,[0,0]);
 assert.ok(game.covers.every(c=>c.type!=='pk'&&(c.type!=='sandbag'||c.towerBarricade&&c.team===0)));
 assert.equal(game.supplyStations.length,3);
 for(const faction of game.coalitionFactions){
  const depot=game.supplyStations.find(s=>s.ownerFaction===faction),base=game.coalitionBase(faction);
  assert.deepEqual([depot.x,depot.z],[base.x,base.z]);
 }
 assert.ok(game.supplyStations.every(s=>s.team===0));
});

test('historical monster mode removes only the monster rear line, PKs, supplies and guard assignments on either orientation',()=>{
 for(const playerTeam of [0,1])for(const map of MAPS){
  const game=new Game({map:map.id,mode:'Monster',playerTeam,seed:71004},{legacyFactions:true}),monster=game.state.monsterTeam,human=game.state.humanTeam;
  assert.equal(game.rearDefenses.length,1);assert.equal(game.rearDefenses[0].team,human);
  assert.equal(game.covers.filter(c=>c.rearDefense&&c.team===monster).length,0);
  assert.equal(game.covers.filter(c=>c.type==='pk'&&c.team===monster).length,0);
  assert.equal(game.supplyStations.filter(c=>c.team===monster).length,0);
  assert.equal(game.units.filter(u=>u.team===monster&&u.garrisonRole).length,0);
  assert.equal(game.fieldSupport.garrisonCounts[monster],0);
  assert.equal(game.covers.filter(c=>c.type==='sandbag'&&c.rearDefense&&c.team===human).length,36);
  assert.equal(game.covers.filter(c=>c.type==='pk'&&c.team===human).length,3);
  assert.equal(game.supplyStations.filter(c=>c.team===human).length,1);
  const retained=map.layout.covers.filter(c=>c.type!=='sandbag'||(monster===1?c.x<game.width/2:c.x>game.width/2));
  assert.equal(game.covers.filter(c=>!c.rearDefense&&!c.terrainSolid).length,retained.length,'only monster-half neutral sandbags are removed');
  assert.deepEqual(game.covers.filter(c=>c.terrainSolid).map(c=>c.id),map.layout.solids.map(c=>c.id),'real map topology survives either Monster orientation');
 }
});
