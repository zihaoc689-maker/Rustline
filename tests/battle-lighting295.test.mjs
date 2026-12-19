import test from 'node:test';
import assert from 'node:assert/strict';
import {lightingForWeather,beginBattleLights,headlampAnchor,headlampReach,vehicleLight,fireLight,tracerLight} from '../battle-lighting.js';
import {updateSceneClock} from '../scene-state.js';
import {drawBurningZone,drawBurningUnit} from '../incendiary-art.js';
import {drawProjectile} from '../vehicle-art.js';
import {WEATHER} from '../operations.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const fixture=(weather='night')=>{
 const r={width:1600,height:900,game:{time:2,weather,covers:[]},graphics:{effects:2},
  ctx:{save(){},restore(){}},project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),
  snap:Math.round,line(){},rect(){},poly(){}};
 beginBattleLights(r);
 return r;
};
const active={x:800,z:630,team:0,hp:100,direction:1};
test('lamps respond to every restricted visibility preset, rain and twilight',()=>{
 for(const [weather,preset] of Object.entries(WEATHER)){
  const field=lightingForWeather({weather});
  assert.equal(field.headlights>0,!!preset.sight||weather==='rain'||weather==='dusk',weather);
 }
 const at=time=>lightingForWeather({scene:{lastWeather:'clear',changedAt:10},time,weather:'fog'});
 near(at(10).headlights,0);
 near(at(13).headlights,at(16).headlights*.5);
 near(at(16).haze,1);
 const r=fixture('fog');
 assert.ok(vehicleLight(r,active,'ZBL').range<vehicleLight(fixture(),active,'ZBL').range);
});
test('day cycle drives headlamps, including sunrise and sunset under an otherwise clear sky',()=>{
 const g={state:{},weather:'clear',scene:{options:{dayCycle:true},clockOffset:0,change:0,initial:'clear'}};
 const at=t=>{g.time=t;updateSceneClock(g);return lightingForWeather(g).headlights;};
 near(at(10),0);
 assert.ok(at(160)>0&&at(160)<1);
 near(at(250),1);
 assert.ok(at(340)>0&&at(340)<1);
 near(at(365),0);
});
test('all eight models mirror the lamps with their chassis, independently of aim and reverse',()=>{
 const r=fixture();
 for(const model of ['T-90M','Abrams','Leopard 2','ZTZ100','Bradley','BMPT','CV90','ZBL']){
  const v=Object.freeze({...active,facing:-1,aimX:10,movementDirection:-1});
  const a=headlampAnchor(r,v,model),b=headlampAnchor(r,{...v,direction:-1},model);
  assert.ok(a.x>v.x+60&&a.y<a.ground,model);
  near((a.x+b.x)/2,v.x);near(a.y,b.y);near(a.facing,-b.facing);
  assert.deepEqual(a,headlampAnchor(r,{...v,aimX:1800,facing:1,movementDirection:1},model));
  assert.ok(headlampAnchor(r,{...v,bodyMotion:{tilt:.03}},model).y>a.y,model);
  near(vehicleLight(r,v,model).alpha,1);
 }
 assert.equal(r.lights.lampCount,8);
});
test('reinforcement truck cabs support both directions without requiring a tank hp field',()=>{
 const r=fixture();
 for(const model of ['us','ru','eu','wp']){
  const truck={x:800,z:600,cargo:[],state:'arriving',team:0};
  const a=vehicleLight(r,truck,model),b=vehicleLight(r,{...truck,team:1},model);
  near(a.x-800,800-b.x);
  assert.ok(a.y<a.ground&&a.facing===1&&b.facing===-1);
 }
});
test('first solid wall stops beams on either side, ignoring pits and distant lanes',()=>{
 const wall={terrainSolid:true,x:320,z:120,d:40,w:60,h:100};
 const covers=[wall,{...wall,x:41},{...wall,x:205,blocksProjectiles:false},
  {...wall,x:247,z:170},{...wall,x:215,h:8},{...wall,x:150,terrainSolid:false}];
 near(headlampReach(covers,170,120,1,455),120);
 near(headlampReach(covers,170,120,-1,455),99);
 near(headlampReach(covers,170,120,1,55),55);
 near(headlampReach(covers,311,120,1,455),0);
});
test('wrecks, hidden subjects, daylight and off-camera lamps stay dark',()=>{
 const r=fixture();
 for(const state of [{hp:0},{destroyed:true},{state:'death'},{wreckVisualAge:0},{x:-2000}]){
  vehicleLight(r,{...active,...state},'CV90');
 }
 r.lights.opacity=0;vehicleLight(r,active,'Abrams');
 fireLight(r,{x:300,y:80},22,1);
 assert.equal(r.lights.lampCount+r.lights.heatCount,0);
 r.lights.opacity=.35;
 near(vehicleLight(r,active,'Abrams').alpha,.35);
 r.game.weather='clear';beginBattleLights(r);
 vehicleLight(r,active,'Abrams');
 assert.equal(r.lights.lampCount,0);
});
test('ground patches and burning units light only while the corresponding flames exist',()=>{
 const r=fixture(),zone=Object.freeze({id:78,x:800,z:600,radius:135,age:2,life:4});
 const u=Object.freeze({...active,id:1,burning:{remaining:2},state:'idle'});
 drawBurningZone(r,zone);
 const count=r.lights.heatCount;
 assert.ok(count>4);
 drawBurningUnit(r,u);
 assert.equal(r.lights.heatCount,count+3);
 beginBattleLights(r);
 drawBurningZone(r,{...zone,life:0});drawBurningUnit(r,{...u,burning:{remaining:0}});
 drawBurningUnit(r,{...u,state:'ride'});drawBurningUnit(r,{...u,hp:0});
 assert.equal(r.lights.heatCount,0);
});
test('gun, autocannon and special shell glows terminate on the same screen coordinates as the projectile',()=>{
 const r=fixture();
 for(const [weapon,tracerStyle,hue] of [['AK',null,'gold'],['BMPTAutocannon',null,'gold'],['AbramsCoax',null,'gold'],
  ['AbramsCannon','leopardCriticalCannon','red'],['AbramsCannon','abramsPenetrator','cyan'],['BradleyCannon','cv90Cannon','gold']]){
  const bullet=Object.freeze({weapon,tracerStyle,x:702,z:704,h:49,dx:1,dz:0,originX:425,originZ:704,startH:49,distance:277,aimDistance:480,trail:[]});
  beginBattleLights(r);drawProjectile(r,bullet);
  assert.equal(r.lights.traceCount,1,weapon);
  const t=r.lights.traces[0];
  assert.equal(t.hue,hue);near(t.x+t.dx,702);near(t.y+t.dy,704*.68-49);
  assert.ok(t.x>=bullet.originX&&t.x<702);
 }
 beginBattleLights(r);
 drawProjectile(r,{weapon:'AK',x:870,z:430,h:25,distance:12,dx:1,dz:0},null,.4,{x:867,z:428,h:30});
 const t=r.lights.traces[0];
 near(t.alpha,.4);near(t.x+t.dx,867);near(t.y+t.dy,428*.68-30);near(t.dx,12);
});
test('light collection reuses tracers without leaving stale tips or expired lights',()=>{
 const r=fixture(),a={x:80,y:95},b={x:150,y:97};
 tracerLight(r,a,b,3,.8,'red');
 const t=r.lights.traces[0];beginBattleLights(r);
 tracerLight(r,a,b,3,0);tracerLight(r,{x:-400,y:100},{x:-80,y:110},3);
 assert.equal(r.lights.traceCount,0);
 tracerLight(r,b,a,1,.15,'gold',false);
 assert.equal(t,r.lights.traces[0]);assert.equal(t.hue,'gold');assert.equal(t.live,false);
});
