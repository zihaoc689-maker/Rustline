import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {missilePose,MISSILE_RULES as M} from '../missile-support.js';
import {bradleyMissilePose,updateBradleyMissiles} from '../bradley-missiles.js';
import {initializeMissileSmoke,emitMissileSmoke,updateMissileSmoke,missileSmokeAlpha,MISSILE_SMOKE_RULES as S} from '../missile-smoke.js';
import {nuclearFlashAlpha} from '../nuclear-art.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const arrival=M.WARNING_SECONDS+M.FLIGHT_SECONDS;
function game(map=1){const g=new Game({map,mode:'Battle',playerTeam:-1,seed:1341});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.effects=[];g.state.nextVehicle=[Infinity,Infinity];g.state.winner=null;return g;}
function renderer(g,w=1440,h=800){const calls=[],events={},stack=[],state={globalAlpha:1},ctx=new Proxy(state,{get(o,k){if(k==='save')return()=>stack.push(o.globalAlpha);if(k==='restore')return()=>{o.globalAlpha=stack.pop();};if(k in o)return o[k];return(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),k);calls.push([k,...args]);};},set(o,k,v){o[k]=v;return true;}}),canvas={clientWidth:w,clientHeight:h,style:{},getContext:()=>ctx,addEventListener:(name,fn)=>events[name]=fn};const r=new Renderer(canvas,g,{});return{r,calls,events};}

test('air missile smoke survives impact and carrier deletion, then dissipates independently',()=>{
 const g=game();g.state.support.points[0]=80;g.requestSupport(0,'missile',{x:3000,z:800});const carrier=g.supports[0],gameplayId=g.id;updateTacticalSupport(g,arrival);updateMissileSmoke(g,arrival);assert.ok(carrier.impacted);assert.equal(g.missileSmoke.length,57);assert.equal(g.id,gameplayId,'visual particles do not consume gameplay identifiers');
 near(g.missileSmoke[0].sampleAge,M.WARNING_SECONDS);near(g.missileSmoke.at(-1).sampleAge,arrival);
 for(const p of g.missileSmoke){const pose=missilePose(carrier,p.sampleAge);near(p.originX,pose.x);near(p.originZ,pose.z);near(p.originH,pose.h);assert.ok(p.sampleAge>=M.WARNING_SECONDS&&p.sampleAge<=arrival+1e-7);assert.ok(p.baseAlpha>=.168&&p.baseAlpha<=.462);}
 g.supports=[];g.supportMissiles=[];g.vehicles=[];const p=g.missileSmoke.at(-1),life=p.life,alpha=missileSmokeAlpha(p),x=p.x;updateMissileSmoke(g,.3);assert.ok(g.missileSmoke.length>0);near(p.life,life-.3);assert.ok(missileSmokeAlpha(p)<alpha);assert.notEqual(p.x,x);
 const before=JSON.stringify(g.missileSmoke);g.state.paused=true;updateMissileSmoke(g,2);assert.equal(JSON.stringify(g.missileSmoke),before);g.state.paused=false;g.state.winner=0;updateMissileSmoke(g,2);assert.equal(g.missileSmoke.length,0);g.restart();assert.equal(g.missileSmoke.length,0);assert.equal(g.missileSmokeTime,0);
});

test('Bradley curved smoke survives projectile impact with bounded storage and independent identifiers',()=>{
 const g=game(),p={id:32,kind:'bradleyMissile',team:0,sourceId:30,originX:1000,originZ:600,originH:105.2,targetX:1800,targetZ:700,flightSeconds:1,age:0,damage:600,radius:150};g.supportMissiles=[p];updateBradleyMissiles(g,.6);updateMissileSmoke(g,.6);assert.ok(g.missileSmoke.length>20);for(const smoke of g.missileSmoke){const actual=bradleyMissilePose(p,smoke.sampleAge);near(smoke.originX,actual.x);near(smoke.originZ,actual.z);near(smoke.originH,actual.h);}
 updateBradleyMissiles(g,.5);updateMissileSmoke(g,.5);assert.equal(g.supportMissiles.length,0);assert.ok(g.missileSmoke.length>0);const {r}=renderer(g),shape=r.missileSmoke();assert.equal(shape.particles,g.missileSmoke.length);assert.ok(shape.maxAlpha<=.462);assert.ok(shape.segments>0);
 initializeMissileSmoke(g);const gameplayId=g.id;for(let i=0;i<30;i++){const s={id:i,kind:'missile',team:0,x:2500,z:800,age:M.WARNING_SECONDS+1};emitMissileSmoke(g,s,missilePose,M.WARNING_SECONDS,arrival,s.age);}assert.equal(g.missileSmoke.length,S.MAX_PARTICLES);assert.equal(g.id,gameplayId);updateMissileSmoke(g,10);assert.equal(g.missileSmoke.length,0);
});

test('real engine steps keep smoke frozen in pause and aging through victory and restart',()=>{
 const g=game();for(const team of [0,1]){const u=g.spawnUnit(team,{x:team?4200:300,z:700});Object.assign(u,{hp:100000,maxHp:100000,cooldown:Infinity,grenades:0,medkits:0});}g.state.support.points[0]=80;g.requestSupport(0,'missile',{x:3000,z:800});for(let i=0;i<Math.ceil((M.WARNING_SECONDS+.4)*60);i++)g.tick(1/60);assert.ok(g.missileSmoke.length>0);g.state.paused=true;const snapshot=JSON.stringify(g.missileSmoke);for(let i=0;i<30;i++)g.tick(1/60);assert.equal(JSON.stringify(g.missileSmoke),snapshot);g.state.paused=false;g.state.winner=0;g.supports=[];for(let i=0;i<120;i++)g.tick(1/60);assert.equal(g.missileSmoke.length,0);g.restart();assert.equal(g.missileSmoke.length,0);
});

test('nuclear flash holds pure white then linearly recovers over 1.5 seconds',()=>{
 for(const [age,expected]of [[0,1],[.12,1],[.5,1-.38/1.5],[.87,.5],[1.62,0],[2,0]])near(nuclearFlashAlpha({type:'nuclearExplosion',duration:2.6,life:2.6-age}),expected);assert.equal(nuclearFlashAlpha({type:'nuclearCountdown',duration:10,life:10}),0);assert.equal(nuclearFlashAlpha({type:'nuclearExplosion',duration:2.6,life:0}),0);
});

test('detonation zooms out by two wheel notches on every map and preserves camera tracking',()=>{
 for(let map=1;map<=8;map++)for(const [w,h]of [[1440,800],[1280,720],[900,1000]]){
  const g=game(map),{r,events}=renderer(g,w,h),zoom=.93,follow=map%2===0;
  Object.assign(r.camera,{zoom,x:g.width*.42,z:g.depth*.57,follow,followPlayer:follow});
  const before={...r.camera};
  g.state.nuclearStrike={phase:'armed',remaining:5};r.syncNuclearZoom();assert.deepEqual(r.camera,before);
  const notch={preventDefault(){},deltaY:120};events.wheel(notch);events.wheel(notch);
  const expected=r.camera.zoom;r.camera.zoom=zoom;
  g.effects=[{type:'nuclearExplosion',sourceId:137,life:26,duration:26}];r.syncNuclearZoom();
  near(r.camera.zoom,expected);assert.deepEqual({...r.camera,zoom},before);
  g.effects=[];r.syncNuclearZoom();near(r.camera.zoom,expected);
  g.restart({map});r.syncNuclearZoom();near(r.camera.zoom,zoom);assert.equal(r.camera.follow,follow);assert.equal(r.nuclearZoomSource,null);
 }
});

test('nuclear zoom applies once per strike and respects manual zoom and the minimum zoom',()=>{
 const g=game(),{r,events}=renderer(g);r.camera.zoom=.45;
 g.effects=[{type:'nuclearExplosion',sourceId:137,life:26,duration:26}];r.syncNuclearZoom();near(r.camera.zoom,.4);
 events.wheel({preventDefault(){},deltaY:-500});const manualZoom=r.camera.zoom;
 r.syncNuclearZoom();near(r.camera.zoom,manualZoom);
 g.effects.push({type:'nuclearExplosion',sourceId:138,life:26,duration:26});r.syncNuclearZoom();near(r.camera.zoom,manualZoom*Math.exp(-.24));
 r.syncNuclearZoom();near(r.camera.zoom,manualZoom*Math.exp(-.24));
 r.game=game(8);r.syncNuclearZoom();near(r.camera.zoom,.45);assert.equal(r.nuclearZoomSource,null);
});
