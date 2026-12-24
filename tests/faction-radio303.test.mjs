import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Game} from '../engine.js';
import {GameAudio} from '../audio.js';
import {FACTION_RADIO,RADIO_AUDIO} from '../radio.js';
import {deployPendingSupport} from '../tactical-support.js';

const factions={Russia:'ru',Europe:'eu',Pacific:'wp',BrokenBanner:'bb',US:'us'};
const kinds=['tank','armor','a10','incendiary','missile','steelFlood'];
function probe(g){
 const a=new GameAudio();
 a.context={state:'running',currentTime:0,createGain:()=>({gain:{},connect(){},disconnect(){}}),
  createBufferSource:()=>({connect(){},disconnect(){},start(){this.active=true},stop(){this.active=false}})};
 a.output={};a.voiceOutput={};
 for(const id of [...Object.keys(FACTION_RADIO),...Object.keys(RADIO_AUDIO)])a.radio.buffers.set(id,{id,duration:2.5});
 a.radio.sync(g);
 return a;
}
test('24 approved radio MP3s, distinct clips, calibrated to the US voice bus',()=>{
 const data=JSON.parse(readFileSync(new URL('../assets/support-radio/manifest.json',import.meta.url)));
 assert.equal(data.files.length,24);assert.equal(new Set(data.files.map(f=>f.sha256)).size,24);
 const target=JSON.parse(readFileSync(new URL('../assets/radio/manifest.json',import.meta.url))).loudnessCalibration.targetActiveRMS;
 for(const f of data.files){
  const clip=FACTION_RADIO[f.id];
  const raw=readFileSync(new URL('../'+clip.file,import.meta.url));
  assert.equal(createHash('sha256').update(raw).digest('hex'),f.sha256);
  assert.ok(Math.abs(f.activeRMS*clip.normalizationGain-target)<1e-6);
  assert.ok(f.peak*clip.normalizationGain<.9);
  if(f.faction==='wp')assert.match(f.script,/^[\x20-\x7e]+$/);
  if(f.id==='eu-steelFlood')assert.equal(f.accent,'德语口音');
 }
});
for(const [name,code] of Object.entries(factions))for(const team of [0,1]){
 test(name+' / side '+team+': all six support purchases announce exactly once each',async()=>{
  const g=new Game({mode:'ArmorConflict',map:10,playerTeam:team,leftFaction:name,rightFaction:name,seed:303});
  g.state.time=160;g.state.support.points=[15000,15000];g.events=[];
  const a=probe(g),x=g.width/2,z=g.depth/2;
  for(const kind of kinds){
   const target=kind==='missile'&&code==='wp'?{x:g.width*(team?.82:.18),z:g.depth*.25}:
    {x,z,areas:code==='wp'?[{x,z},{x:x+450,z}]:[{x:x-600,z},{x,z},{x:x+600,z}]};
   const call=g.requestSupport(team,kind,target);
   assert.ok(call.ok,kind+': '+call.reason);
   if(kind==='tank'){
    assert.ok(!g.events.some(e=>e.type==='supportArrived'));
    g.state.time+=4;deployPendingSupport(g);
   }
   const events=g.events.splice(0).filter(e=>['supportArrived','supportCalled'].includes(e.type));
   const played=await a.handle([...events,...events]);
   assert.equal(played.filter(Boolean).length,1,kind);
   const curr=a.radio.current;
   await curr.promise;
   const expected=code==='us'?(kind==='steelFlood'?'tank':kind):code+'-'+kind;
   assert.equal(curr.source.buffer.id,expected);
   assert.equal(curr.supportId,call.supportId);
   assert.equal(curr.gain.gain.value,(FACTION_RADIO[expected]||RADIO_AUDIO[expected]).normalizationGain*6.3);
   curr.source.onended();assert.equal(a.radio.current,null);
  }
  assert.equal(a.radio.playedCount,6);
 });
}
test('coalition Pacific smoke excludes allies and is interrupted by a priority warning',async()=>{
 const g=new Game({mode:'Monster',playerTeam:0,playerFaction:'Pacific',coalitionLanes:['Europe','Pacific','US'],playerLane:1});
 const a=probe(g);
 g.events=[];g.state.support.points=[1000,1000,1000];
 assert.ok(g.requestSupport(0,'missile',null,'Europe').ok);
 const x=g.width/2,z=g.depth/2;
 assert.ok(g.requestSupport(0,'a10',{areas:[{x,z},{x:x+350,z}]},'Pacific').ok);
 await a.handle(g.events);await a.radio.current.promise;
 const src=a.radio.current.source;
 assert.equal(a.radio.playedCount,1);assert.equal(src.buffer.id,'wp-a10');
 a.radio.setPriorityBlocked(true);assert.ok(!src.active);assert.equal(a.radio.current,null);
});