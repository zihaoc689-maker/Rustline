import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEATHER} from '../operations.js';
import {updateSceneClock,atmosphere} from '../scene-state.js';
import {SKY_FADE_SECONDS,skyFrame,skySight,easeSky} from '../scene-weather.js';
import {lightingForWeather} from '../battle-lighting.js';
import {nearestSource} from '../scene-audio.js';
import {drawReferenceAircraft,wingBeaconStrength} from '../reference-aircraft-art.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from '../reference-aircraft-layout.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const make=(scene={},weather='clear')=>new Game({mode:'ArmorConflict',map:10,leftFaction:'US',rightFaction:'Russia',
 playerTeam:-1,weather,seed:299,scene});
const seek=(g,t)=>{g.state.time=t;updateSceneClock(g);return skyFrame(g);};
test('v2.99 variable fog and sight approach both endpoints smoothly',()=>{
 const g=make({variableWeather:true});
 g.scene.weatherIndex=2;
 assert.equal(SKY_FADE_SECONDS,18);
 assert.equal(seek(g,180).mix,0);assert.equal(g.sightLimit,Infinity);
 assert.equal(atmosphere(g),'晴天 → 大雾');
 assert.equal(seek(g,189).fog,.5);close(g.sightLimit,1900);
 close(lightingForWeather(g).headlights,.48);
 assert.equal(seek(g,198).fog,1);close(g.sightLimit,950);assert.equal(atmosphere(g),'大雾');
 assert.equal(seek(g,360).fog,1);close(g.sightLimit,950);
 assert.equal(seek(g,369).fog,.5);close(g.sightLimit,1900);
 assert.equal(seek(g,378).fog,0);assert.equal(g.sightLimit,Infinity);
});
test('v2.99 all 20 atmospheric changes mix without mid-transition jumps',()=>{
 const air=['clear','fog','rain','sand','clouds'];
 for(const from of air)for(const weather of air){
  if(from===weather)continue;
  const g={weather,scene:{lastWeather:from,changedAt:240,options:{variableWeather:true}}};
  let previous=null;
  for(let i=0;i<=180;i++){
   g.time=240+i/10;const frame=skyFrame(g);
   assert.strictEqual(frame,skyFrame(g));close(frame.mix,easeSky(i/180));
   if(from!=='clear')close(frame[from],1-frame.mix);
   if(weather!=='clear')close(frame[weather],frame.mix);
   const a=lightingForWeather(g),now=[a.headlights,a.haze,a.darkness,frame.wet,950/skySight(frame,WEATHER)];
   now.forEach((n,j)=>{assert.ok(n>=0&&n<=1.00001);if(previous)assert.ok(Math.abs(n-previous[j])<.011);});
   previous=now;
  }
 }
});
test('v2.99 wet surfaces and indoor rain sounds track the front independently',()=>{
 const g={weather:'rain',map:{key:'market'},scene:{lastWeather:'clear',changedAt:0,options:{variableWeather:true},leaks:[{x:0,z:0}]},covers:[]};
 const listener={x:0,z:0};
 g.time=2;assert.ok(skyFrame(g).rain>0);assert.equal(skyFrame(g).wet,0);
 g.time=9;close(nearestSource(g,listener).level,.5);assert.ok(skyFrame(g).wet<.5);
 g.weather='clear';g.scene.lastWeather='rain';
 assert.ok(skyFrame(g).wet>.5);close(nearestSource(g,listener).level,.5);
 g.time=18;assert.equal(skyFrame(g).wet,0);assert.equal(nearestSource(g,listener).level,0);
});
test('v2.99 stepping and seeking reach the same weather, night and visibility',()=>{
 const a=make({variableWeather:true,dayCycle:true}),b=make({variableWeather:true,dayCycle:true});
 for(const t of [0,178,183,201,369,559,722,901,1272,1816,2166]){
  for(let sec=Math.floor(a.time)+1;sec<t;sec++)seek(a,sec);
  assert.deepEqual(seek(a,t),seek(b,t));assert.equal(a.sightLimit,b.sightLimit);
  assert.ok(a.scene.darkness>=0&&a.scene.darkness<=1);
 }
 const g=make({},'night');assert.equal(seek(g,951).night,1);assert.equal(g.sightLimit,1100);
});
test('v2.99 two flashes per pair, separate formation phases, steady reduced motion',()=>{
 const g={time:.09,weather:'night'};
 close(wingBeaconStrength(g),1);assert.ok(wingBeaconStrength(g,1)<.2);
 g.time=.294;assert.ok(wingBeaconStrength(g)>.9);
 g.time=.6;assert.ok(wingBeaconStrength(g)<.2);
 close(wingBeaconStrength(g,0,false),.83);
 g.time=1.21;close(wingBeaconStrength(g,0),1);
 for(const weather of ['clear','clouds'])assert.equal(wingBeaconStrength({weather,time:.09}),0);
 for(const weather of ['fog','sand','rain','dusk'])assert.ok(wingBeaconStrength({weather,time:.09})>.7);
});
function draw(model,direction,pitch,graphics={}){
 const ink=[],sprite={width:1774,height:887};
 const ctx={save(){},restore(){},translate(){},transform(...values){this.matrix=values;},
  fillRect(x,y,w,h){ink.push({color:this.fillStyle,x,y,w,h});},
  drawImage(img){if(img===sprite)ink.push({color:'airframe'});}};
 const project=(x,z,h=0)=>({x:600+x*.8,y:300+z*.68-h*.8,scale:.8});
 const plane={x:-112,z:54,h:60,index:0,direction,pitch,visible:true};
 const game={time:.09,weather:'night'};
 const r={game,ctx,graphics,project,width:1280,height:720,assets:{referenceAircraftSources:{[model]:sprite}}};
 const report=drawReferenceAircraft(r,plane,model);
 return {project,plane,report,ink,ctx};
}
for(const [model,flames] of Object.entries({a10:0,su25:0,f4e:2,su34:2,typhoon:1,rafale:1})){
 test('v2.99 '+model+' nozzle bore and wing lamps stay attached in mirrored climbs and dives',()=>{
  const layout=REFERENCE_AIRCRAFT[model];
  for(const dir of [1,-1])for(const pitch of [-.24,0,.29]){
   const {ink,plane,ctx,report,project}=draw(model,dir,pitch);
   const roots=ink.filter(a=>a.color==='#408ef8');
   assert.equal(report.blueFlames,flames);assert.equal(roots.length,flames);
   assert.equal(report.wingLightAnchors.length,2);
   const index=ink.findIndex(a=>a.color==='airframe');
   const center=project(plane.x,plane.z,plane.h),[a,b,,d]=ctx.matrix;
   for(const [i,root] of roots.entries()){
    assert.ok(ink.indexOf(root)<index);
    close(root.h,.94*layout.exhausts[i].bore);
    close(center.x+root.x*a,report.exhaustAnchors[i].x);
    close(center.y+root.x*b+(root.y+root.h*.5)*d,report.exhaustAnchors[i].y);
   }
   for(const [i,wing] of layout.wingLights.entries()){
    const world=referenceAircraftPoint(plane,model,wing);
    assert.deepEqual(report.wingLightAnchors[i],project(world.x,world.z,world.h));
    assert.notDeepEqual(report.wingLightAnchors[i],report.wingtipAnchors[i]);
   }
   assert.equal(ink.slice(index+1).filter(a=>a.color==='#ff1422').length,2);
   const dark=draw(model,dir,pitch,{wingLight:0,exhaustLight:0});
   assert.deepEqual(dark.ink,[{color:'airframe'}]);
  }
 });
}
test('v2.99 F-4E far nozzle is recessed and smaller, exposed single jets are wider',()=>{
 const {f4e,su34,rafale,typhoon}=REFERENCE_AIRCRAFT;
 const [far,near]=f4e.exhausts;
 assert.ok(far.x<near.x&&far.y<near.y&&far.bore<near.bore);
 for(const single of [rafale,typhoon])for(const pair of [f4e,su34]){
  assert.ok(single.exhausts[0].bore*single.scale>Math.max(...pair.exhausts.map(e=>e.bore*pair.scale)));
 }
});
