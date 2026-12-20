import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {segmentClear,coverIndex,localWalls} from '../terrain-navigation.js';
import {SCENE_THEME,SCENE_OPTIONS,SCENE_RULES,sceneOptions,sceneRoutes,isPit,quality} from '../scene-plan.js';
import {atmosphere,disturbScene,soilSpeed,tickScenery,updateSceneClock} from '../scene-state.js';
import {prepareOcclusion} from '../scene-architecture.js';
import {SceneAudio,SOUNDS,nearestSource} from '../scene-audio.js';
import {graphicsSettings} from '../field-effects.js';
import {chartSurface} from '../scene-chart.js';
const all=Object.fromEntries(Object.keys(SCENE_OPTIONS).map(key=>[key,true]));
const make=(map,scene,extra={})=>new Game({map,mode:map===9?'Monster':map>=10?'ArmorConflict':'Battle',
 leftFaction:'US',rightFaction:'Russia',playerTeam:-1,weather:'clear',seed:291,scene,...extra});
function clock(g,t){g.state.time=t;updateSceneClock(g);}
function chart(g,preview=false,mini=false){
 const ops=[],ctx=new Proxy({},{get:(o,k)=>o[k]??((...args)=>ops.push([k,...args]))});
 chartSurface({width:520,height:280,getContext:()=>ctx},g.map,preview?null:g,preview,mini,true);
 return ops;
}
for(let id=1;id<=12;id++){
 test('v2.91 map '+id+' has clear route guides, matching fixtures, ground and maps',()=>{
  const g=make(id,all),m=g.map,s=g.scene;
  assert.equal(m.id,id);assert.equal(s.theme,SCENE_THEME[m.key]);assert.ok(SOUNDS[m.key]);
  assert.equal(s.leaks.length,s.theme.indoor?5:0);
  assert.equal(s.soil.length>0,!s.theme.indoor);
  for(const a of s.leaks)for(const o of m.layout.solids)assert.ok(Math.abs(a.x-o.x)>=o.w*.5+96||Math.abs(a.z-o.z)>=o.d*.5+52);
  assert.ok(s.fixtures.length>=8);assert.equal(new Set(s.fixtures.map(a=>a.id)).size,s.fixtures.length);
  for(const p of s.fixtures)if(p.anchor)assert.ok(g.covers.some(o=>o.id===p.anchor&&o.terrainSolid&&!isPit(o)));
  for(const a of s.soil)for(const o of m.layout.solids){
   assert.ok(Math.abs(a.x-o.x)>o.w/2+a.rx||Math.abs(a.z-o.z)>o.d/2+a.rz,m.key+' mud / '+o.id);
  }
  const guides=sceneRoutes(m);
  assert.equal(guides.length,m.layout.routes.length);assert.ok(guides.length>0);
  for(const r of guides){
   for(let i=1;i<r.points.length;i++){
    assert.ok(segmentClear(r.points[i-1],r.points[i],m.layout.solids,0),m.key+' '+r.id+' segment '+i);
   }
  }
  for(const ops of [chart(g,true),chart(g),chart(g,false,true)]){
   assert.equal(ops.filter(a=>a[0]==='ellipse').length,s.soil.length);
   assert.ok(ops.every(a=>a.flat().filter(v=>typeof v==='number').every(Number.isFinite)));
  }
  const f=s.fixtures[0],near={x:f.x,z:f.z,h:0};
  g.effect('explosion',near,{radius:115});
  assert.ok(f.broken);assert.ok(s.pieces.length>=10);
  const n=s.serial;disturbScene(g,'explosion',near,{radius:115});assert.equal(s.serial,n);
  clock(g,3);tickScenery(g);assert.equal(s.pieces.length,0);
 });
}

test('scene rules are strict, saved independently and disabled at the range',()=>{
 assert.deepEqual(make(1).scene.options,SCENE_OPTIONS);
 assert.deepEqual(sceneOptions({collapse:'false',crates:0,notAnOption:true}),SCENE_OPTIONS);
 const g=make(1,all,{training:true});
 assert.ok(g.training);assert.ok(!Object.values(g.scene.options).some(Boolean));
 assert.equal(g.scene.fixtures.length,0);assert.equal(g.scene.structures.length,0);
 const pref=graphicsSettings({scene:-1,motion:false,occlusion:false});
 assert.equal(pref.scene,0);assert.equal(pref.motion,false);assert.equal(pref.occlusion,false);
 assert.equal(quality({graphics:graphicsSettings(),detailDrop:1}),1);
 assert.equal(quality({graphics:{scene:1},detailDrop:2}),0);
});

test('building collapse invalidates visibility, navigation, both live charts and cover immediately',()=>{
 const g=make(3,{collapse:true}),o=g.covers.find(o=>o.kind==='shelf');
 const u=g.units[0],a={x:o.x-156,z:o.z,team:0,radius:18},b={x:o.x+156,z:o.z};
 const index=coverIndex(g);
 assert.ok(g.lineBlocked(a,b));assert.ok(g.route(a,b).length>1);
 const original=g.map.layout.solids.length,preview=chart(g,true),tactical=chart(g),radar=chart(g,false,true);
 u.navPath=[b];u.navUntil=100;u.covering={coverId:o.id};u.fieldCover={coverId:o.id};
 assert.equal(g.damageCover(o,1200),1200);
 assert.ok(o.weathering>0&&o.structureHP>0);assert.ok(g.covers.includes(o));
 g.damageCover(o,1e6);
 assert.equal(g._navigationGraphs.size,0);
 assert.deepEqual(g.route(a,b),[b]);assert.ok(!g.lineBlocked(a,b));
 assert.ok(!localWalls(index,g,a,2,2).includes(o));assert.ok(!u.covering&&!u.fieldCover);assert.deepEqual(u.navPath,[]);
 assert.equal(g.map.layout.solids.length,original);
 assert.equal(g.scene.ruins.length,1);assert.equal(g.scene.revision,1);assert.ok(g.scene.pieces.length>0);
 assert.notDeepEqual(chart(g),tactical);assert.notDeepEqual(chart(g,false,true),radar);
 assert.deepEqual(chart(g,true),preview);
 assert.equal(g.damageCover(o,150),0);assert.equal(g.scene.revision,1);
 g.restart(g.config);assert.ok(g.covers.some(c=>c.id===o.id));assert.equal(g.scene.revision,0);
});

test('with collapse disabled architecture can wear but persists, while boxes break at 850 damage and leave debris',()=>{
 const g=make(3,{collapse:false}),o=g.covers.find(o=>o.terrainSolid),box=g.covers.find(o=>o.type==='crate');
 assert.equal(g.damageCover(o,1e6),0);
 for(let i=0;i<12;i++)g.effect('cannonExplosion',{x:o.x,z:o.z},{radius:124});
 assert.ok(o.weathering>.25&&o.weathering<.5,'blast wear plus the first surface scar');
 for(let i=0;i<24;i++)g.effect('cannonExplosion',{x:o.x,z:o.z},{radius:124});
 assert.ok(o.weathering>.7);assert.ok(g.covers.includes(o));
 assert.equal(box.structureHP,850);assert.equal(g.damageCover(box,849),849);
 assert.ok(g.covers.includes(box));g.damageCover(box,1);
 assert.ok(!g.covers.includes(box));assert.equal(g.scene.lastBreak.kind,'crate');
 const other=make(3,{crates:false}),fixed=other.covers.find(o=>o.type==='crate');
 assert.equal(other.damageCover(fixed,1e6),0);assert.ok(other.covers.includes(fixed));
});

test('splash sources affect breakable structures, never open pits and respect effect budget',()=>{
 const g=make(1,all),o=g.covers.find(c=>c.kind==='ticketBooth'),pit=g.covers.find(isPit);
 assert.ok(o&&pit);assert.equal(g.damageCover(pit,1e7),0);assert.ok(g.covers.includes(pit));
 for(const type of ['explosion','a10CannonImpact','typhoonBombletBlast','thermobaric','burn','missileExplosion']){
  const hp=o.structureHP;
  disturbScene(g,type,{x:o.x,z:o.z},{radius:65});assert.ok(o.structureHP<hp,type);
 }
 const hp=o.structureHP;
 g.effect('cannonExplosion',{x:o.x,z:o.z},{radius:160,coverBlast:true});
 assert.equal(o.structureHP,hp,'an effect must not charge a second hit on a physical blast');
 disturbScene(g,'explosion',{x:o.x,z:o.z,h:400},{radius:100});
 assert.equal(o.structureHP,hp);
 for(const c of [...g.covers])if(c.structureHP)g.damageCover(c,1e7);
 assert.ok(g.scene.pieces.length<=140);assert.ok(g.covers.includes(pit));
});


test('adaptive occlusion uses the already filtered render list and fades locally in both directions',()=>{
 const old=globalThis.OffscreenCanvas;
 globalThis.OffscreenCanvas=class {};
 try{
  const g=make(3),o=g.covers.find(a=>a.kind==='shelf'),u={x:o.x,z:o.z-o.d/2-22,h:0,hp:100};
  const r={game:g,graphics:{occlusion:true},clock:0,worldBoundsVisible:()=>true,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1})};
  const wall={kind:0,item:o},soldier={kind:2,item:u};
  function draw(t,items){r.clock=t;prepareOcclusion(r,items);return r.cutaways.get(o).get(u)?.alpha||0;}
  assert.equal(draw(0,[wall]),0);
  assert.ok(Math.abs(draw(.075,[wall,soldier])-.5)<.00001);
  assert.equal(draw(.15,[wall,soldier]),1);
  assert.ok(draw(.25,[wall])>.6);
  draw(.35,[wall]);draw(.45,[wall]);assert.equal(draw(.5,[wall]),0);
  u.z=o.z+o.d;assert.equal(draw(.6,[wall,soldier]),0);
  u.z=o.z-o.d/2-22;u.hp=0;assert.equal(draw(.7,[wall,soldier]),0);
  r.graphics.occlusion=false;u.hp=100;assert.equal(draw(.8,[wall,soldier]),0);
 }finally{if(old===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=old;}
});

test('weather, sun and scenario clock are deterministic, independent of combat RNG, and freeze at the result',()=>{
 const day=make(6,{dayCycle:true}),weather=make(6,{variableWeather:true}),both=make(6,all);
 const seed=both.rng;
 clock(day,165);assert.equal(atmosphere(day),'暮光');
 clock(day,220);assert.equal(atmosphere(day),'夜间');assert.equal(day.sightLimit,1100);
 clock(day,360);assert.equal(day.sightLimit,Infinity);assert.equal(atmosphere(day),'晴天');
 const conditions=new Set();
 for(let t=0;t<=1800;t+=30){
  clock(weather,t);clock(both,t);
  assert.equal(both.weather,weather.weather);conditions.add(weather.weather);
  assert.equal(weather.scene.darkness,0);
  assert.equal(weather.scene.change,Math.floor(t/180));
 }
 assert.equal(conditions.size,5);assert.equal(both.rng,seed);
 const fixed=make(6,{variableWeather:true},{weather:'night'});
 clock(fixed,365);assert.equal(fixed.scene.darkness,1);assert.ok(fixed.sightLimit<=1100);
 const fast=make(6,all);clock(fast,1800);assert.equal(fast.weather,both.weather);
 const snapshot=both.scene.darkness;both.state.winner=0;clock(both,1980);
 assert.equal(both.scene.darkness,snapshot);
 const night=make(6,{dayCycle:true},{weather:'night'});
 assert.equal(atmosphere(night),'夜间');
});

test('quarantine incidents at 3-minute boundaries are visual and do not reschedule enemies',()=>{
 const g=make(9),before=g.units.length;
 for(let i=0;i<6;i++){
  if(i){clock(g,180*i-.001);assert.equal(g.scene.phase,i-1);}
  clock(g,180*i);assert.equal(g.scene.phase,i);
 }
 clock(g,1101);assert.equal(g.scene.phase,5);assert.equal(g.units.length,before);
 assert.ok(!g.covers.some(o=>o.type==='pk'));assert.ok(g.state.signalTower.hp>0);
});

test('soil slows ground movement only inside marked patches, and stems recover after seven seconds',()=>{
 const g=make(10,all),a=g.scene.soil[0],unit=g.units.find(u=>u.kind==='human'),tank=g.units.find(u=>u.kind==='tank');
 assert.ok(unit&&tank);
 for(const u of [tank,unit]){
  u.x=a.x+2*a.rx;u.z=a.z;u.h=0;
  const base=g.moveSpeed(u);assert.equal(soilSpeed(g,u),1);
  u.x=a.x;
  assert.ok(Math.abs(g.moveSpeed(u)/base-(u===unit?SCENE_RULES.mudFactor:SCENE_RULES.mudArmor))<1e-6);
  u.h=5;assert.equal(soilSpeed(g,u),1);u.h=0;
 }
 assert.equal(soilSpeed(g,{...a,persistentArmor:true}),.9);
 assert.equal(soilSpeed(make(10),a),1);
 tank.moving=true;clock(g,10);tickScenery(g);assert.ok(g.scene.wornGrass.size);
 tank.moving=false;clock(g,17.2);tickScenery(g);assert.equal(g.scene.wornGrass.size,0);
});

test('sound scene follows the listener position and enforces master mute and a separate range',()=>{
 const g=make(9),tower=g.state.signalTower,near=nearestSource(g,tower);
 assert.equal(near.level,1);assert.equal(near.source,tower);
 assert.equal(nearestSource(g,{x:0,z:0}).level,0);
 assert.ok(nearestSource(g,{x:tower.x-400,z:tower.z}).pan>0);
 assert.ok(nearestSource(g,{x:tower.x+400,z:tower.z}).pan<0);
 const a=new SceneAudio({enabled:false,context:{},output:{}},1.8);
 assert.equal(a.volume,1);a.update(g,tower,true);assert.equal(a.bed,null);
 a.setVolume(-.7);assert.equal(a.volume,0);
 a.mixer.enabled=true;a.update(g,tower,true);assert.equal(a.bed,null);
});

