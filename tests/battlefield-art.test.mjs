import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAPS,createBattlefieldCovers} from '../battlefields.js';
import {drawBattlefieldGround,drawTerrainObstacle,terrainIsPit} from '../battlefield-art.js';
import {Renderer} from '../renderer.js';

const originalMaps=JSON.parse(readFileSync(new URL('./fixtures/battlefields-v121.json',import.meta.url),'utf8')).maps;
const fixedBodies=new Set(['ticketBooth','retainingWall','shelf','cargoStack','tunnelWall','engineBlock','machine','marketBlock','marketStall','ruinedBuilding','brokenWall','container','railPit','servicePit','crater']);

function recording(map=MAPS[0]){
 const calls=[],ctx=new Proxy({},{get:(_,k)=>(...args)=>calls.push([k,...args]),set:()=>true});
 const game={map,width:map.width,depth:map.depth,covers:createBattlefieldCovers(map),rearDefenses:[],state:{paused:true,winner:null,time:0},effects:[],units:[],vehicles:[],supplyStations:[],supports:[],grenades:[],bullets:[],traces:[]};
 const r={game,ctx,width:1440,height:960,camera:{x:1950,z:map.depth/2},snap:Math.round,project:(x,z,h=0)=>({x:720+(x-1950)*.32,y:480+(z-map.depth/2)*.24-h*.32,scale:.32}),rect:(...args)=>calls.push(['rect',...args]),line:(...args)=>calls.push(['line',...args]),poly:(...args)=>calls.push(['poly',...args]),groundRect:(...args)=>calls.push(['ground',...args])};
 return {r,game,calls,ctx};
}
function finite(value){if(typeof value==='number')assert.ok(Number.isFinite(value));else if(Array.isArray(value))value.forEach(finite);else if(value&&typeof value==='object')Object.values(value).forEach(finite);}

test('eight ground layouts draw distinct authored routes and regions rather than sharing a road and twin rails',()=>{
 const signatures=new Set();
 for(const map of MAPS){
  const {r,calls}=recording(map);assert.equal(drawBattlefieldGround(r,map),true);calls.forEach(finite);
  assert.ok(calls.length>100,map.key);signatures.add(JSON.stringify(calls));
  for(const a of map.layout.regions)assert.ok(calls.some(c=>c[0]==='ground'&&c[1]===a.x&&c[2]===a.z&&c[3]===a.w&&c[4]===a.d),map.key+'/'+a.id+' uses authored ground footprint');
  const railLines=calls.filter(c=>c[0]==='line'&&c[3]==='#b0b4a1');assert.equal(railLines.length>0,map.key==='station','only an authored rail region gets railway tracks');
 }
 assert.equal(signatures.size,8);const legacy=recording();assert.equal(drawBattlefieldGround(legacy.r,{key:'station'}),false);assert.equal(legacy.calls.length,0);
});

test('permanent obstacle art exposes the exact collision footprint for every wall, rack, container and pit',()=>{
 const kinds=new Set();
 for(const map of MAPS)for(const o of createBattlefieldCovers(map).filter(c=>c.terrainSolid)){
  const {r,calls}=recording(map),shape=drawTerrainObstacle(r,o),left=o.x-o.w/2,right=o.x+o.w/2,far=o.z-o.d/2,near=o.z+o.d/2;
  assert.deepEqual(shape.footprint,[[left,far],[right,far],[right,near],[left,near]].map(([x,z])=>r.project(x,z,0)));assert.equal(shape.pit,terrainIsPit(o));assert.ok(calls.length>10,o.id);calls.forEach(finite);kinds.add(shape.kind);
  if(shape.pit){assert.equal(shape.height,0);assert.equal(shape.top,undefined,'ground holes never masquerade as high walls');}else{assert.ok(shape.height>=24&&shape.height<=112);assert.equal(shape.top.length,4);}
 }
 assert.ok(kinds.size>=13,'scene identities include booths, retaining walls, racks, pits, machines, stalls, ruined buildings and cargo');
});

test('the current renderer draws fixed terrain without using an infantry cover sprite',()=>{
 const map=MAPS[2],{game,ctx,calls}=recording(map),canvas={clientWidth:1440,clientHeight:900,style:{},getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,game,{frames:{},atlas:{}});r.assets={frames:{},atlas:{}};
 for(const c of game.covers.filter(c=>c.terrainSolid))assert.ok(r.cover(c)?.footprint);
 assert.equal(calls.filter(c=>c[0]==='drawImage').length,0);
});

test('sunken terrain draws before units and walls sort by their real front edge',()=>{
 const map=MAPS[0],{game,ctx}=recording(map),canvas={clientWidth:1440,clientHeight:900,style:{},getContext:()=>ctx,addEventListener(){}};
 const wall=game.covers.find(c=>c.terrainSolid&&!terrainIsPit(c)),pit=game.covers.find(c=>c.terrainSolid&&terrainIsPit(c));game.covers=[wall,pit];game.units=[{id:'behind',x:wall.x,z:wall.z+wall.d/2-15,hp:200},{id:'front',x:wall.x,z:wall.z+wall.d/2+30,hp:200}];
 const r=new Renderer(canvas,game,{frames:{},atlas:{}}),order=[];r.assets={frames:{},atlas:{}};r.sceneryKey=map.key;r.scenery=[];r.cover=o=>order.push(o.id);r.unit=o=>order.push(o.id);r.draw(.016);
 assert.deepEqual(order,['behind',wall.id,'front']);assert.ok(!order.includes(pit.id),'pits have already rendered in the ground pass');
});

test('proportional scenes draw expanded ground and routes throughout the field rather than around a padded core',()=>{
 for(const original of originalMaps){
  const map=MAPS.find(m=>m.key===original.key),{r,calls}=recording(map);drawBattlefieldGround(r,map);
  for(const a of original.layout.regions)assert.ok(calls.some(c=>c[0]==='ground'&&c[1]===a.x*1.2&&c[2]===a.z*1.2&&c[3]===a.w*1.2&&c[4]===a.d*1.2),map.key+'/'+a.id+' expanded ground is painted at its proportional position');
  for(const route of original.layout.routes)for(let i=1;i<route.points.length;i++){
   const a=route.points[i-1],b=route.points[i],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz),ox=-dz/n*route.width/2,oz=dx/n*route.width/2;
   const expected=[[a.x+ox,a.z+oz],[b.x+ox,b.z+oz],[b.x-ox,b.z-oz],[a.x-ox,a.z-oz]].map(([x,z])=>r.project(x*1.2,z*1.2));
   assert.ok(calls.some(c=>c[0]==='poly'&&c[1].length===4&&c[1].every((p,j)=>Math.abs(p.x-expected[j].x)<1e-8&&Math.abs(p.y-expected[j].y)<1e-8)),map.key+'/'+route.id+' expanded route ribbon');
  }
 }
});

test('buildings and holes keep their original painted body dimensions at proportionally spread centers',()=>{
 for(const original of originalMaps){
  const map=MAPS.find(m=>m.key===original.key),covers=createBattlefieldCovers(map),{r}=recording(map);
  for(const source of original.layout.solids){
   const o=covers.find(c=>c.id===source.id),shape=drawTerrainObstacle(r,o),factor=fixedBodies.has(source.kind)?1:1.2;
   const x=source.x*1.2,z=source.z*1.2,w=source.w*factor,d=source.d*factor;
   assert.deepEqual(shape.footprint,[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]].map(([xx,zz])=>r.project(xx,zz)),map.key+'/'+source.id);
   assert.equal(shape.height,terrainIsPit(source)?0:Math.max(24,Math.min(112,source.h||65)),source.id+' keeps its rendered height');
   if(terrainIsPit(source))assert.equal(shape.top,undefined,source.id+' remains a ground depression');
  }
 }
});
