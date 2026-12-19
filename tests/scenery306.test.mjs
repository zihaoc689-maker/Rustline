import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Game} from '../engine.js';
import {isBuilding} from '../scene-plan.js';
import {tickScenery} from '../scene-state.js';
import {FACADE_SECONDS,fallPhase,shardFlight} from '../collapse-art.js';
import {drawSmokeScreen,screenPhase} from '../smoke-art.js';
import {FACTION_RADIO} from '../radio.js';

test('Typhoon keeps the accepted D recording, PTT and script',()=>{
 const raw=readFileSync(new URL('../'+FACTION_RADIO['eu-a10'].file,import.meta.url));
 const manifest=JSON.parse(readFileSync(new URL('../assets/support-radio/manifest.json',import.meta.url)));
 const profile=manifest.files.find(a=>a.id==='eu-a10');
 assert.equal(profile.script,'Clear the grid. Clusters inbound.');
 assert.equal(profile.time,2.04);
 assert.equal(createHash('sha256').update(raw).digest('hex'),'c1a49ea4356cd69d828696a12e0e001a4007584800d8231a0f7390885ff1f81f');
});

for(let map=1;map<=12;map++){
 test('map '+map+' retires the solid once and cleans up the visual collapse',()=>{
  const mode=map===9?'Monster':map>=10?'ArmorConflict':'Breakthrough';
  const g=new Game({mode,map,playerTeam:-1,seed:306,scene:{collapse:true}});
  const walls=g.covers.filter(o=>isBuilding(o)&&o.terrainSolid);
  assert.ok(walls.length);
  const now=g.time;
  for(const o of walls){
   const hit={x:o.x-o.w*.4,z:o.z,h:o.h*.3};
   g.damageCover(o,o.structureMax-1,null,'bullet',hit);
   assert.ok(g.covers.includes(o));
   assert.equal(g.damageCover(o,100,null,'bullet',hit),1);
   assert.equal(g.damageCover(o,100),0);
   assert.ok(!g.covers.includes(o));
   const f=g.scene.collapses.at(-1);
   assert.equal(f.building,o);
   assert.ok(Math.abs(f.origin-.1)<1e-6);
   assert.ok(fallPhase(f,.1,.3).drop>fallPhase(f,.93,.3).drop);
   assert.equal(fallPhase(f,.93,FACADE_SECONDS).opacity,0);
  }
  const crate=g.covers.find(c=>c.type==='crate');
  if(crate)g.damageCover(crate,1e6);
  assert.equal(g.scene.collapses.length,walls.length);
  g.state.time=now+1.5;tickScenery(g);
  assert.equal(g.scene.collapses.length,walls.length);
  g.state.time=now+3.6;tickScenery(g);
  assert.equal(g.scene.collapses.length,0);
  assert.equal(g.scene.pieces.length,0);
  assert.equal(g.scene.ruins.filter(o=>o.type==='terrain').length,walls.length);
  g.restart(g.config);
  assert.ok(!g.scene.collapses.length&&!g.scene.ruins.length);
 });
}

test('fragments fall, rebound once and settle above the ground plane',()=>{
 const arc=Array.from({length:301},(_,i)=>shardFlight(i*.01,75,165));
 const peaks=arc.filter((v,i)=>v.height>arc[i-1]?.height&&v.height>arc[i+1]?.height);
 assert.equal(peaks.length,2);
 assert.ok(peaks[0].height>75&&peaks[1].height<15);
 assert.ok(arc.every((v,i)=>v.height>=0&&(!i||v.travel>=arc[i-1].travel)));
 assert.equal(arc.at(-1).height,0);
 assert.equal(arc.at(-1).opacity,0);
});

for(const [radius,secs,tail] of [[300,5,2],[500,15,2],[310,13,2.6]]){
 test('smoke '+radius+' blooms, drifts, thins and preserves its tactical radius',()=>{
  const z=Object.freeze({x:300,z:430,radius,startedAt:1,endsAt:1+secs,visualEndsAt:1+secs+tail});
  assert.equal(screenPhase(z,0),null);
  assert.ok(screenPhase(z,1.1).spread<screenPhase(z,2).spread);
  assert.equal(screenPhase(z,z.endsAt).opacity,1);
  assert.ok(Math.abs(screenPhase(z,z.endsAt+tail*.5).opacity-.5)<1e-6);
  assert.equal(screenPhase(z,z.visualEndsAt),null);
  const art=[],rings=[];
  const ctx={globalAlpha:1,save(){},restore(){},beginPath(){},ellipse(...args){art.push(args)},fill(){}};
  const r={ctx,game:{time:2},graphics:{smoke:2},project:(x,z,h)=>({x,y:z*.68-h,scale:1}),groundRing:(x,v,d)=>rings.push(d)};
  const draw=()=>{art.length=0;ctx.globalAlpha=1;assert.equal(drawSmokeScreen(r,z),24);return art.slice()};
  const frame=draw();
  assert.deepEqual(draw(),frame);
  r.game.time+=1;
  assert.notDeepEqual(draw(),frame);
  r.graphics.smoke=0;
  assert.ok(draw().length<frame.length);
  assert.deepEqual(rings,[radius,radius,radius,radius]);
  r.game.time=z.endsAt+.2;draw();assert.equal(rings.length,4);
  r.game.time=z.visualEndsAt;
  assert.equal(drawSmokeScreen(r,z),0);
 });
}
