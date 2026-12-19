import test from 'node:test';
import assert from 'node:assert/strict';
import {ARMOR_BATTLEFIELD as MAP,ARMOR_BATTLEFIELDS,LIVE_MAPS,MONSTER_BATTLEFIELD,createBattlefieldCovers,getBattlefield} from '../battlefields.js';
import {drawBattlefieldGround,drawTerrainObstacle,terrainIsPit} from '../battlefield-art.js';
import {createRearDefenses,createSupplyStations,nearestSupplyStation} from '../fortifications.js';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {createScenery,drawSceneryProp} from '../scenery.js';
import {STEEL_FLOOD_RULES} from '../tactical-support.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {moveWithTerrain,routeGround,segmentClear} from '../terrain-navigation.js';

const field=()=>{
 const game={map:MAP,width:MAP.width,depth:MAP.depth,config:{mode:'ArmorConflict'},covers:createBattlefieldCovers(MAP),
  blocksCoverFor:(c,team)=>c.terrainSolid||c.type==='sandbag'&&c.rearDefense&&c.team!==team};
 createRearDefenses(game);createSupplyStations(game);return game;
};
const RADIUS=80;

test('the dedicated foundry is larger in both axes and absent from the ordinary reinforcement pool',()=>{
 assert.equal(getBattlefield(MAP.id),MAP);assert.notEqual(MAP,MONSTER_BATTLEFIELD);
 for(const m of LIVE_MAPS){assert.ok(MAP.width>m.width&&MAP.depth>m.depth);assert.notEqual(MAP.id,m.id);}
 assert.equal(LIVE_MAPS.length,8);
 assert.deepEqual(MAP.coreBounds,{x:0,z:0,width:MAP.width,depth:MAP.depth});
 assert.ok(Object.isFrozen(MAP.layout.solids)&&Object.isFrozen(MAP.openingTankLanes));
 const ids=[...MAP.layout.regions,...MAP.layout.covers,...MAP.layout.solids,...MAP.layout.routes].map(r=>r.id);
 assert.equal(new Set(ids).size,ids.length);
});

test('each new armor battlefield is independently selectable and isolated from other modes',()=>{
 for(const [map,width,depth] of [[ARMOR_BATTLEFIELDS[1],7200,3400],[ARMOR_BATTLEFIELDS[2],7600,3500]]){
  const game=new Game({mode:'ArmorConflict',map:String(map.id),playerTeam:-1,seed:210});
  assert.equal(game.map,map);
  assert.equal(getBattlefield(map.id),map);
  assert.deepEqual([game.width,game.depth],[width,depth]);
  assert.deepEqual([0,1].map(team=>game.supplyStations.filter(s=>s.team===team).map(s=>s.z)),Array(2).fill([depth*.2,depth/2,depth*.8]));
  for(const team of [0,1]){
   const tanks=game.units.filter(u=>u.team===team&&u.kind==='tank');
   assert.deepEqual(tanks.map(tank=>tank.z),map.openingTankLanes);
   for(const tank of tanks)assert.deepEqual(game.route(tank,tank.deployTarget).at(-1),tank.deployTarget);
  }
  game.restart({mode:'Battle',map:map.id});assert.equal(game.map,LIVE_MAPS[0]);
  game.restart({mode:'Monster',map:map.id});assert.equal(game.map,MONSTER_BATTLEFIELD);
  game.restart({mode:'ArmorConflict',map:1});assert.equal(game.map,MAP);
 }
});

test('the dry canal blocks tanks between crossings but allows all five declared passage lanes',()=>{
 const game=new Game({mode:'ArmorConflict',map:11,playerTeam:-1,seed:210});
 const canal=game.covers.filter(c=>terrainIsPit(c)&&Math.abs(c.x-game.width/2)<c.w/2);
 assert.equal(canal.length,4);
 assert.ok(canal.every(c=>c.terrainSolid&&!c.blocksProjectiles));
 assert.ok(canal.some(c=>c.z-c.d/2===0)&&canal.some(c=>c.z+c.d/2===game.depth));
 const tank=game.units.find(u=>u.team===0&&u.kind==='tank'),x=game.width/2;
 game.covers=canal;
 for(const z of game.map.steelFloodLanes){
  assert.deepEqual(moveWithTerrain(game,{...tank,x:x-600,z},1200,0),{x:x+600,z});
 }
 for(const c of canal){
  const z=Math.max(80,Math.min(game.depth-80,c.z));
  assert.ok(moveWithTerrain(game,{...tank,x:x-600,z},1200,0).x<x);
 }
});

test('steel flood reaches five midfield approach lanes from either side of both new maps',()=>{
 for(const map of ARMOR_BATTLEFIELDS.slice(1))for(const team of [0,1]){
  const game=new Game({mode:'ArmorConflict',map:map.id,playerTeam:-1,leftFaction:'Europe',rightFaction:'Pacific',seed:210});
  game.units=game.units.filter(u=>u.team===team);
  game.state.time=STEEL_FLOOD_RULES.OPENING_COOLDOWN_SECONDS;
  game.state.support.points[team]=STEEL_FLOOD_RULES.COST;
  assert.equal(game.requestSupport(team,'steelFlood').supportCount,5);
  const tanks=game.units.filter(u=>u.steelFlood);
  assert.deepEqual(tanks.map(tank=>tank.deployTarget.z),map.steelFloodLanes);
  for(const tank of tanks)assert.deepEqual(game.route(tank,tank.deployTarget).at(-1),tank.deployTarget,`${map.name}, team ${team}, lane ${tank.z}`);
  for(let tick=0;tick<2100&&tanks.some(tank=>!tank.deploymentComplete);tick++){
   game.state.time+=.05;
   for(const tank of tanks)if(!tank.deploymentComplete)updateTank(game,tank,.05);
  }
  for(const tank of tanks){
   assert.ok(tank.deploymentComplete&&tank.roam&&!tank.rally,`${map.name}, team ${team}, lane ${tank.deployTarget.z}`);
   assert.ok(Math.hypot(tank.x-tank.deployTarget.x,tank.z-tank.deployTarget.z)<=26);
   const supply=nearestSupplyStation(game,tank),endpoint=game.route(tank,supply).at(-1);
   assert.ok(endpoint&&Math.hypot(endpoint.x-supply.x,endpoint.z-supply.z)<=540);
  }
  const tank=tanks[2];
  tank.hp=tank.maxHp*.25;
  const station=nearestSupplyStation(game,tank);
  const travelBudget=(game.width/TANK_RULES.SPEED+30)/.05;
  for(let tick=0;tick<travelBudget&&tank.hp<tank.maxHp;tick++){
   game.state.time+=.05;
   updateTank(game,tank,.05);
  }
  assert.equal(tank.hp,tank.maxHp,`${map.name} team ${team} reaches station repair`);
  assert.ok(Math.hypot(tank.x-station.x,tank.z-station.z)<=540);
 }
});

test('three armor corridors and both crossovers are clear across all their bends for vehicle-sized traffic',()=>{
 const game=field(),walls=game.covers.filter(c=>c.terrainSolid),routes=MAP.layout.routes;
 assert.deepEqual(routes.map(r=>r.id),['freight','casting','slag','west-link','east-link']);
 for(const r of routes){
  assert.ok(r.width>=RADIUS*2+16,r.id);
  for(let i=1;i<r.points.length;i++)assert.ok(segmentClear(r.points[i-1],r.points[i],walls,RADIUS+8),r.id+' segment '+i+' cuts an obstacle');
 }
 for(const corridor of routes.slice(0,3)){
  assert.ok(corridor.points[0].x<=700);
  assert.ok(corridor.points.at(-1).x>=MAP.width-700);
 }
 for(const link of routes.slice(3)){
  const [a,b]=link.points;
  assert.equal(a.x,b.x);
  for(const r of routes.slice(0,3)){
   const i=r.points.findIndex(p=>p.x>a.x),left=r.points[i-1],right=r.points[i];
   const z=left.z+(right.z-left.z)*(a.x-left.x)/(right.x-left.x);
   assert.ok(z>=a.z-r.width/2&&z<=b.z+r.width/2,link.id+' connects '+r.id);
  }
 }
});

test('only the northwest furnace and southeast slag building are removed, including collision and roof props',()=>{
 const game=field(), walls=game.covers.filter(c=>c.terrainSolid),props=createScenery(game);
 const id=(side,kind)=>'terrain-ironworks-'+side+'-'+kind;
 for(const [side,kind,x,z] of [['west','furnace',2730,1052],['east','slag-rampart',4560,2130]]){
  const removed=id(side,kind),kept=id(side==='west'?'east':'west',kind);
  assert.ok(!walls.some(c=>c.id===removed)&&!props.some(p=>p.anchorTerrainId===removed));
  assert.ok(walls.some(c=>c.id===kept));
  assert.ok(segmentClear({x:x-100,z},{x:x+100,z},walls,62));
 }
 assert.ok(props.some(p=>p.anchorTerrainId===id('east','furnace')));
});

test('both bases reach all five central flood lanes, opening tank lanes and repair stations without crossing solid scenery',()=>{
 const game=field();
 assert.equal(game.supplyStations.length,6);
 const byTeam=[0,1].map(team=>game.supplyStations.filter(s=>s.team===team));
 assert.deepEqual(byTeam.map(stations=>stations.map(s=>s.z)),[[656,1640,2624],[656,1640,2624]]);
 assert.ok(byTeam[0].every((s,i)=>s.x+byTeam[1][i].x===game.width));
 const depths=Array.from({length:5},(_,i)=>game.depth/2+(i-2)*350);
 function fullRoute(from,destination,team,radius){
  const path=routeGround(game,{...from,team,radius},destination),walls=game.covers.filter(c=>game.blocksCoverFor(c,team));
  assert.deepEqual(path.at(-1),destination,'no silent substitution of blocked goal');
  let previous=from;for(const point of path){assert.ok(segmentClear(previous,point,walls,radius-.01));previous=point;}
 }
 for(const team of [0,1]){
  const supply=byTeam[team][1],facing=team?-1:1;
  for(const z of depths){
   const central={x:game.width/2,z};
   fullRoute({x:supply.x,z},central,team,62);
   fullRoute(central,{x:supply.x,z:supply.z},team,62);
  }
  for(const z of MAP.openingTankLanes)fullRoute({x:supply.x+320*facing,z}, {x:game.width*(team?.6:.4),z},team,62);
  for(const side of [0,2]){
   const s=byTeam[team][side],front={team,x:game.width*(team?.6:.4),z:MAP.openingTankLanes[side===0?0:1]};
   assert.equal(nearestSupplyStation(game,front),s);
   fullRoute(front,{x:s.x,z:s.z},team,62);
  }
 }
});

test('soldiers can reload and change weapons at any of their own three stations',()=>{
 const g=new Game({mode:'ArmorConflict',seed:213,playerTeam:-1});
 for(const [i,station] of g.supplyStations.entries()){
  const u=g.spawnUnit(station.team,{x:station.x,z:station.z,weapon:'VAL'});
  u.ammo=0;u.supplyReadyAt=0;
  assert.equal(nearestSupplyStation(g,u),station);
  assert.equal(g.supplyWeapons(u).includes('AK'),true);
  assert.equal(g.changeWeaponAtSupply(u,'AK'),true);
  u.ammo=0;
  assert.equal(g.interact(u),true,`station ${i+1}`);
  assert.equal(u.ammo,u.magSize);
  const enemy=g.spawnUnit(1-u.team,{x:u.x,z:u.z,weapon:'VAL'});
  assert.deepEqual(g.supplyWeapons(enemy),[]);
 }
 const regular=new Game({mode:'Battle',seed:213,playerTeam:-1});
 assert.equal(regular.supplyStations.length,2);
});

test('foundry scenery uses its authored collision geometry and adds distinct animated roof props',()=>{
 const game=field(),calls=[],ctx=new Proxy({},{get:(_,k)=>(...args)=>calls.push([k,...args]),set:()=>true});
 const r={game,ctx,width:1420,height:800,snap:Math.round,project:(x,z,h=0)=>({x:710+(x-game.width/2)*.18,y:455+(z-game.depth/2)*.13-h*.18,scale:.18}),
  rect:(...a)=>calls.push(['rect',...a]),poly:(...a)=>calls.push(['poly',...a]),line:(...a)=>calls.push(['line',...a]),groundRect:(...a)=>calls.push(['ground',...a])};
 assert.ok(drawBattlefieldGround(r,MAP));
 assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]==='中央铸造区'));
 assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#b0b4a1'),'north railway steel rail');
 for(const c of game.covers.filter(c=>c.terrainSolid)){
  const shape=drawTerrainObstacle(r,c);
  assert.equal(shape.pit,terrainIsPit(c));assert.equal(shape.pit,!c.blocksProjectiles);
  assert.deepEqual(shape.footprint,[[c.x-c.w/2,c.z-c.d/2],[c.x+c.w/2,c.z-c.d/2],[c.x+c.w/2,c.z+c.d/2],[c.x-c.w/2,c.z+c.d/2]].map(([x,z])=>r.project(x,z)));
 }
 const props=createScenery(game),chimney=props.find(p=>p.kind==='furnaceStack'&&p.anchorTerrainId);assert.ok(chimney);
 assert.equal(game.covers.find(c=>c.id===chimney.anchorTerrainId).battlefieldKind,'blastFurnace');
 assert.equal(chimney.blocksMovement,false);assert.deepEqual(props,createScenery(game));
 const begin=calls.length;drawSceneryProp(r,chimney,.35);const a=calls.slice(begin),next=calls.length;drawSceneryProp(r,chimney,1.6);
 assert.ok(a.length>8);assert.notDeepEqual(a,calls.slice(next),'furnace smoke drifts over time');
 const finite=v=>{if(typeof v==='number')assert.ok(Number.isFinite(v));else if(Array.isArray(v))v.forEach(finite);else if(v&&typeof v==='object')Object.values(v).forEach(finite);};calls.forEach(finite);
});

test('a centered overview fits all armor battlefields even in a wide, short viewport',()=>{
 for(const map of ARMOR_BATTLEFIELDS)for(const [width,height] of [[1360,860],[1920,476]]){
  const canvas={clientWidth:width,clientHeight:height,style:{},getContext:()=>({}),addEventListener(){}};
  const game=new Game({mode:'ArmorConflict',map:map.id,playerTeam:-1,seed:210});
  const renderer=new Renderer(canvas,game,{frames:{},atlas:{}});
  renderer.adjustZoom(100000);renderer.resize();
  assert.ok(renderer.camera.zoom<.4);
  for(const x of [0,map.width])for(const z of [0,map.depth]){
   const p=renderer.project(x,z);
   assert.ok(p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height,JSON.stringify(p));
  }
 }
});
