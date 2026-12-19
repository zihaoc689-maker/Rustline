import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Game} from '../engine.js';
import {detonateNuclear,NUCLEAR_RULES} from '../nuclear-support.js';
import {drawNuclearBlast,drawNuclearCrater,nuclearVisualPhase,nuclearFlashAlpha,NUCLEAR_VISUAL_STYLE as V} from '../nuclear-art.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const effect=age=>({type:'nuclearExplosion',x:2800,z:1000,radius:6000,duration:V.duration,life:V.duration-age,sourceId:135});
function fixture(scale=1){const calls=[],stack=[],ctx={globalAlpha:.43,save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();}},r={ctx,width:1440,height:800,project:(x,z,h=0)=>({x:x*scale,y:(z*.68-h)*scale,scale}),rect:(...args)=>calls.push(['rect',...args,ctx.globalAlpha]),poly:(...args)=>calls.push(['poly',...args,ctx.globalAlpha]),line:(...args)=>calls.push(['line',...args,ctx.globalAlpha]),groundRing:(...args)=>calls.push(['ring',...args,ctx.globalAlpha])};return{r,calls};}

test('nuclear expansion, strong fire, held cloud and gradual dissipation use independent second-based phases',()=>{
 assert.equal(NUCLEAR_RULES.COUNTDOWN_SECONDS,10);assert.equal(NUCLEAR_RULES.EFFECT_SECONDS,V.duration);assert.equal(V.duration,26);assert.equal(V.expansionSeconds,.35);
 const start=nuclearVisualPhase(effect(0)),fast=nuclearVisualPhase(effect(.2)),expanded=nuclearVisualPhase(effect(.35));assert.equal(start.expansion,0);assert.ok(fast.expansion>.9);assert.equal(expanded.expansion,1);
 assert.equal(nuclearVisualPhase(effect(4)).fire,1);
 near(nuclearVisualPhase(effect(8)).fire,.5);
 assert.equal(nuclearVisualPhase(effect(12)).fire,0);
 assert.equal(nuclearVisualPhase(effect(10)).cloud,1);
 near(nuclearVisualPhase(effect(18)).cloud,.5);
 assert.ok(nuclearVisualPhase(effect(25.9)).cloud<.001);
 assert.equal(nuclearVisualPhase(effect(7)).dust,1);
 near(nuclearVisualPhase(effect(15.5)).dust,.5);
 assert.equal(nuclearVisualPhase(effect(24)).dust,0);
 assert.equal(nuclearVisualPhase(effect(26)).expired,true);
 near(nuclearFlashAlpha(effect(.87)),.5);assert.equal(nuclearFlashAlpha(effect(1.62)),0);
});

test('held flames render at four seconds while dust and clouds fade separately through twenty-six seconds',()=>{
 for(const age of [0,.2,.35,4,8,10,12,18,23.99,24,25.99,26]){
  const {r,calls}=fixture(.3),shape=drawNuclearBlast(r,effect(age));
  assert.equal(r.ctx.globalAlpha,.43);
  if(age===26){assert.equal(shape.expired,true);assert.equal(calls.length,0);continue;}
  assert.equal(shape.capPuffs,22);
  assert.equal(shape.stemPuffs,12);
  assert.equal(shape.dustPuffs,age<24?20:0);
  assert.ok(calls.length<400);
  if(age<=4){assert.equal(shape.firePuffs,14);assert.ok(shape.fireAlpha>.9);assert.ok(calls.some(c=>c[0]==='rect'&&c.includes('#ffd075')));}
  if(age>=12){assert.equal(shape.firePuffs,0);assert.ok(!calls.some(c=>c[0]==='rect'&&c.includes('#ffd075')));}
  if(age===10)near(shape.cloudAlpha,.64);
  if(age===18)near(shape.cloudAlpha,.32);
  if(age>25)assert.ok(shape.cloudAlpha<.001);
 }
});

test('nuclear craters persist outside capped effects without altering the original battlefield physics',()=>{
 const g=new Game({map:7,mode:'Battle',playerTeam:-1,seed:1351});g.units=[];g.vehicles=[];g.supports=[];g.state.nextVehicle=[Infinity,Infinity];g.spawnUnit(0,{x:300,z:500});g.spawnUnit(1,{x:1800,z:800});
 const physical=()=>g.covers.map(({id,type,x,z,w,d,h,hp,maxHp,terrainSolid})=>({id,type,x,z,w,d,h,hp,maxHp,terrainSolid})),before=structuredClone(physical()),layout=JSON.stringify(g.map.layout);detonateNuclear(g,{id:135,team:0,x:g.width/2,z:g.depth/2});assert.equal(g.winner,null);assert.equal(g.nuclearCraters.length,1);assert.deepEqual(physical(),before);assert.equal(JSON.stringify(g.map.layout),layout);const crater=structuredClone(g.nuclearCraters[0]);assert.equal(crater.depth,36);assert.ok(crater.radius>=420&&crater.radius<=680);
 const blast=g.effects.find(e=>e.type==='nuclearExplosion');assert.equal(blast.life,V.duration);g.state.paused=true;for(let i=0;i<180;i++)g.step(1/60,{});assert.equal(blast.life,V.duration);assert.deepEqual(g.nuclearCraters,[crater]);g.state.paused=false;for(let i=0;i<V.duration*60+5;i++)g.step(1/60,{});assert.equal(g.effects.some(e=>e.type==='nuclearExplosion'),false);assert.deepEqual(g.nuclearCraters,[crater]);
 for(let i=0;i<200;i++)g.effect('spark',{x:100,z:100});g.step(1/60,{});assert.ok(g.effects.length<=180);assert.deepEqual(g.nuclearCraters,[crater]);g.restart();assert.deepEqual(g.nuclearCraters,[]);
});

test('craters render fractured sunken faces, charred centers, ejecta and cracks before combat objects',()=>{
 for(const scale of [.12,.5,1.2]){
  const {r,calls}=fixture(scale);
  const shape=drawNuclearCrater(r,{id:135,x:2800,z:1000,radius:560,depth:36});
  assert.equal(shape.physical,false);
  assert.equal(shape.rimSegments,32);
  assert.equal(shape.cracks,18);
  assert.equal(shape.ejecta,28);
  assert.equal(r.ctx.globalAlpha,.43);
  assert.ok(calls.filter(c=>c[0]==='poly').length>=35);
  assert.ok(calls.filter(c=>c[0]==='line').length>=36);
  const details=calls.filter(c=>c[0]==='rect');
  assert.equal(details.filter(c=>c[5]==='#242a2666').length,shape.ejecta);
  assert.ok(details.length>shape.ejecta);
  assert.ok(details.every(c=>c.slice(1,5).every(Number.isFinite)));
 }
 const source=fs.readFileSync(new URL('../renderer.js',import.meta.url),'utf8');assert.ok(source.indexOf('this.nuclearCraters();')<source.indexOf('const objects=[]'));
});
