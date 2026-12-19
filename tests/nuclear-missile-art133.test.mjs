import test from 'node:test';
import assert from 'node:assert/strict';
import {drawMissile,drawBradleyMissile,MISSILE_VISUAL_STYLE as V} from '../missile-art.js';
import {missilePose,MISSILE_RULES} from '../missile-support.js';
import {bradleyMissilePose} from '../bradley-missiles.js';
import {drawNuclearBlast,NUCLEAR_VISUAL_STYLE as N} from '../nuclear-art.js';
import {Renderer} from '../renderer.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function fixture(){
 const calls=[],state={globalAlpha:1},stack=[],ctx=new Proxy(state,{get(o,k){if(k==='save')return()=>stack.push(o.globalAlpha);if(k==='restore')return()=>{o.globalAlpha=stack.pop();};if(k in o)return o[k];return(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),k);calls.push([k,...args,o.globalAlpha]);};},set(o,k,v){if(typeof v==='number')assert.ok(Number.isFinite(v),k);o[k]=v;return true;}});
 const game={width:5600,depth:2000,time:10,state:{time:10,winner:null,paused:false},units:[],effects:[]},canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,game,{});r.rect=(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v));calls.push(['rect',...args,r.ctx.globalAlpha]);};r.groundRing=(...args)=>calls.push(['ring',...args]);r.poly=(...args)=>calls.push(['poly',...args]);r.camera.x=2800;r.camera.z=1000;return {r,game,calls};
}

test('missile bodies retain their sizes while delegating smoke to the independent simulation',()=>{
 assert.equal(V.smokeSamples,40);near(V.smokeSamples*V.smokeStepSeconds,V.smokeSeconds);
 for(const draw of [drawMissile,drawBradleyMissile]){const {r,calls}=fixture(),p=draw===drawMissile?{x:3000,z:1000,team:0,age:MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS/2}:{originX:2000,originZ:800,originH:105.2,targetX:3500,targetZ:1100,age:.95,flightSeconds:2};r.ctx.globalAlpha=.37;const shape=draw(r,p);assert.equal(shape.smokeManaged,true);assert.equal(shape.bodyScale,draw===drawMissile?1.65:.8);assert.equal(r.ctx.globalAlpha,.37);assert.equal(calls.filter(c=>c[0]==='rect').length,0);}
});

test('nuclear world effects expose the final-overlay flash and restore canvas state',()=>{
 for(const age of [0,.05,.14,.4,1,4,10,12,18,24,25.99,26,27]){const {r,calls}=fixture();r.ctx.globalAlpha=.43;const e={type:'nuclearExplosion',x:2800,z:1000,life:N.duration-age,duration:N.duration,radius:5946,sourceId:13},shape=Renderer.prototype.effect.call(r,e);assert.equal(r.ctx.globalAlpha,.43);assert.equal(shape.expired,age>=N.duration);if(shape.expired){assert.equal(calls.length,0);continue;}
  assert.ok(shape.flashAlpha>=0&&shape.flashAlpha<=1);if(age>=N.flashSeconds)assert.equal(shape.flashAlpha,0);assert.ok(shape.cloudAlpha<=.64);assert.equal(shape.capPuffs,22);assert.equal(shape.stemPuffs,12);assert.equal(shape.dustPuffs,age<N.dustEndSeconds?20:0);assert.ok(shape.debris<=32);assert.ok(calls.filter(c=>c[0]==='rect').length<400);
 }
 const {r,calls}=fixture();assert.equal(drawNuclearBlast(r,{duration:0,life:0}).expired,true);assert.equal(calls.length,0);assert.equal(N.duration,26);
});

test('enhanced missile shake raises only its own limit and remains bounded with accurate inverse aim',()=>{
 const {r,game}=fixture(),camera={...r.camera},base={type:'cameraShake',x:2800,z:1000,life:.55,duration:.55,strength:16,startedAt:10,sourceId:1};
 game.effects=[base];const old=r.updateShake();assert.ok(Math.hypot(old.x,old.y)<=8+1e-7);game.effects=[{...base,maxPixels:14}];const enhanced=r.updateShake();assert.ok(Math.hypot(enhanced.x,enhanced.y)>8);assert.ok(Math.hypot(enhanced.x,enhanced.y)<=14+1e-7);
 for(const z of [0,100,1000,1999,2000]){let p=r.project(3100,z),a=r.screenToWorld(p.x,p.y);near(a.x,3100);near(a.z,z);p=r.project(3100,z,65);a=r.aimWorldAt(p.x,p.y);near(a.x,3100);near(a.z,z);}assert.deepEqual(r.camera,camera);game.state.paused=true;assert.deepEqual(r.updateShake(),{x:0,y:0});
});

test('nuclear shake ages by effect life after victory and is silent while paused',()=>{
 const {r,game}=fixture(),effect={type:'cameraShake',x:2800,z:1000,life:1.1,duration:1.1,strength:24,maxPixels:14,allowAfterVictory:true,global:true,startedAt:0,sourceId:3};game.time=99;game.state.winner=0;game.effects=[effect];const first=r.updateShake();assert.ok(Math.hypot(first.x,first.y)>0);assert.ok(Math.hypot(first.x,first.y)<=14+1e-7);effect.life=.3;const next=r.updateShake();assert.notDeepEqual(next,first);assert.ok(Math.hypot(next.x,next.y)<Math.hypot(first.x,first.y));effect.life=0;assert.deepEqual(r.updateShake(),{x:0,y:0});effect.life=1.1;game.state.paused=true;assert.deepEqual(r.updateShake(),{x:0,y:0});game.state.paused=false;delete effect.allowAfterVictory;assert.deepEqual(r.updateShake(),{x:0,y:0});
});
