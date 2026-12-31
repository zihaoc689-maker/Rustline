import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {Game} from '../engine.js';
import {GameAudio} from '../audio.js';
import {RADIO_AUDIO,RADIO_GAIN} from '../radio.js';
import {updateNuclearStrike} from '../nuclear-support.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
function context(){
 const sources=[],gains=[],node=()=>({connections:[],connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;}});
 return {state:'running',currentTime:0,sources,gains,
  createGain(){const n={...node(),gain:{value:0}};gains.push(n);return n;},createStereoPanner(){return {...node(),pan:{value:0}};},
  createBufferSource(){const n={...node(),playbackRate:{value:1},started:false,stopped:false,start(...args){this.args=args;this.started=true;},stop(){this.stopped=true;this.onended?.();}};sources.push(n);return n;},
 };
}
async function scene(playerTeam=0,config={}){
 const g=new Game({mode:'Battle',playerTeam,leftFaction:'Normal',rightFaction:'Normal',seed:135,...config});g.events=[];
 g.state.support.points.fill(10000);
 const audio=new GameAudio();audio.context=context();audio.output={gain:{value:.3}};audio.voiceOutput={gain:{value:1}};audio.effectsOutput={gain:{value:1}};
 for(const kind of Object.keys(RADIO_AUDIO))audio.radio.buffers.set(kind,{kind,duration:kind==='nuclearWarning'?12.408:2.52});
 for(const kind of ['explosion','victory','menu'])audio.buffers.set(kind,{kind});await audio.updateVoices(g,1);return {g,audio};
}
async function arm(s,team=0){assert.equal(s.g.requestSupport(team,'nuke').ok,true);await s.audio.updateVoices(s.g,1);await s.audio.handle(s.g.events.splice(0));return s.audio.warning.current.source;}
async function advance(s,dt,speed=1){s.g.state.time+=dt;s.audio.context.currentTime+=dt/speed;updateNuclearStrike(s.g,dt);await s.audio.updateVoices(s.g,speed);await s.audio.handle(s.g.events.splice(0));}
const arrival=(kind,id,team=0)=>({type:'supportArrived',kind,supportId:id,team});
const ready=async audio=>{if(audio.radio.current?.promise)await audio.radio.current.promise;};
const warnings=audio=>audio.context.sources.filter(s=>s.buffer?.kind==='nuclearWarning');

test('all five unchanged MP3s have measured active-RMS normalization, equal target level and safe normalized peaks',()=>{
 const report=JSON.parse(fs.readFileSync(new URL('../verification/v135-radio-levels.json',import.meta.url),'utf8'));
 assert.deepEqual(report.measurements.map(m=>m.kind),['armor','tank','a10','missile','nuclearWarning']);assert.equal(report.measurements.length,5);assert.equal(RADIO_GAIN,2*report.radioGain);
 for(const m of report.measurements){
  const p=RADIO_AUDIO[m.kind],bytes=fs.readFileSync(new URL('../'+m.file,import.meta.url));assert.equal(bytes.length,m.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),m.sha256);
  assert.equal(p.normalizationGain,m.normalizationGain);close(p.gain*p.normalizationGain,2*m.effectiveGain);close(m.activeRMS*p.normalizationGain,report.targetActiveRMS);assert.ok(m.peak*p.normalizationGain<=report.safeNormalizedPeak);
 }
 const warning=report.measurements.find(m=>m.kind==='nuclearWarning');assert.equal(warning.analysisSeconds,10);assert.ok(warning.duration>10);assert.equal(warning.bytes,496370);assert.equal(report.measurements.find(m=>m.kind==='missile').bytes,126770);
 if(process.env.RUSTLINE_MEDIA)for(const [file,original]of [['nuclear-warning.mp3','核武预警.mp3'],['missile.mp3','空对地.mp3']])assert.deepEqual(fs.readFileSync(new URL('../assets/radio/'+file,import.meta.url)),fs.readFileSync(process.env.RUSTLINE_MEDIA+'/'+original));
});

test('five ordinary reports each use their own calibrated voice gain and remain sequential',async()=>{
 const {audio}=await scene();await audio.handle(['armor','tank','a10','missile','incendiary'].map((kind,i)=>arrival(kind,i+1)));await ready(audio);
 for(const kind of ['armor','tank','a10','missile','incendiary']){const e=audio.radio.current;assert.equal(e.kind,kind);assert.equal(e.gain.gain.value,RADIO_GAIN*RADIO_AUDIO[kind].normalizationGain);assert.deepEqual(e.gain.connections,[audio.voiceOutput]);assert.equal(audio.context.sources.filter(s=>s.started&&!s.stopped&&!s.disconnected).length,1);e.source.onended();await ready(audio);}
 assert.equal(audio.radio.current,null);assert.equal(audio.radio.playedCount,5);assert.equal(audio.radio.enqueue(arrival('nuclearWarning',10)),false);
});

test('an actual paid missile speaks exactly once for its friendly receiver, while rejected or enemy calls stay silent',async()=>{
 for(const team of [0,1]){const s=await scene(team);const before=s.audio.radio.playedCount;assert.equal(s.audio.radio.queue.length,0,'a cancelled preview has no entry event');
  const point={x:s.g.width/2,z:s.g.depth/2};
  s.g.state.support.points[team]=0;assert.equal(s.g.requestSupport(team,'missile',point).ok,false);assert.equal(s.g.events.length,0);
  s.g.state.support.points[team]=80;assert.equal(s.g.requestSupport(1-team,'missile',point).ok,true);assert.equal(s.g.requestSupport(team,'missile',point).ok,true);
  const entries=s.g.events.splice(0).filter(e=>e.type==='supportArrived');assert.equal(entries.length,2);assert.deepEqual(await s.audio.handle([...entries,...entries]),[false,true,false,false]);await ready(s.audio);
  assert.equal(s.audio.radio.playedCount,before+1);assert.equal(s.audio.radio.current.kind,'missile');assert.equal(s.audio.radio.current.team,team);
 }
});

test('either army and an unaffiliated spectator receive one priority warning for an armed nuclear strike',async()=>{
 for(const [receiver,team]of [[0,0],[0,1],[1,0],[1,1],[-1,1]]){const s=await scene(receiver),source=await arm(s,team);
  assert.equal(warnings(s.audio).length,1);assert.equal(source.loop,false);assert.deepEqual(source.args,[0,0]);assert.equal(source.playbackRate.value,1);assert.equal(s.audio.warning.state.playing,true);assert.equal(s.audio.warning.state.remaining,10);assert.equal(s.audio.radio.priorityBlocked,true);
  assert.equal(s.audio.warning.current.gain.gain.value,RADIO_GAIN*RADIO_AUDIO.nuclearWarning.normalizationGain);assert.deepEqual(s.audio.warning.current.gain.connections,[s.audio.voiceOutput]);
  await s.audio.updateVoices(s.g,1);assert.equal(warnings(s.audio).length,1);
 }
});

test('all three coalition factions have nuclear warnings, while ordinary allied radio stays filtered',async()=>{
 for(const faction of ['US','Russia','Europe']){
  const s=await scene(0,{mode:'Monster',ultimateMode:'classic',playerFaction:'Europe'}),{g,audio}=s;
  assert.deepEqual(await audio.handle([{...arrival('missile',200),ownerFaction:'US'},{...arrival('missile',201),ownerFaction:'Europe'}]),[false,true]);
  await ready(audio);
  const ordinary=audio.radio.current.source;
  assert.ok(g.requestSupport(0,'nuke',{},faction).ok);
  await audio.updateVoices(g);
  await audio.handle(g.events.splice(0));
  assert.equal(g.state.nuclearStrike.remaining,10);
  assert.equal(warnings(audio).length,1);
  assert.equal(ordinary.stopped,true);
  assert.equal(audio.warning.state.playing,true);
  assert.equal(audio.radio.priorityBlocked,true);
  await audio.updateVoices(g);
  assert.equal(warnings(audio).length,1);
  await advance(s,10);
  assert.equal(g.state.nuclearStrike.phase,'detonated');
  assert.equal(audio.warning.state.playing,false);
  assert.ok(audio.context.sources.some(source=>source.buffer?.kind==='explosion'));
 }
});

test('pausing stops the warning immediately and resumes from simulated progress instead of wall time',async()=>{
 const s=await scene(),source=await arm(s);await advance(s,3);s.g.state.paused=true;await s.audio.updateVoices(s.g,1);assert.equal(source.stopped,true);assert.equal(s.audio.warning.state.paused,true);assert.equal(s.audio.warning.state.playing,false);
 s.audio.context.currentTime+=100;await s.audio.updateVoices(s.g,1);assert.equal(warnings(s.audio).length,1);assert.equal(s.g.state.nuclearStrike.remaining,7);
 s.g.state.paused=false;await s.audio.updateVoices(s.g,1);const resumed=s.audio.warning.current.source;assert.notEqual(resumed,source);assert.deepEqual(resumed.args,[103,3]);assert.equal(resumed.playbackRate.value,1);
});

test('2x and3x playback follows countdown speed with exact resampling after a rate change or simulation drift',async()=>{
 const s=await scene(),first=await arm(s);await advance(s,2);await s.audio.updateVoices(s.g,2);const second=s.audio.warning.current.source;assert.equal(first.stopped,true);assert.equal(second.playbackRate.value,2);assert.deepEqual(second.args,[2,2]);
 await advance(s,2,2);assert.equal(s.audio.warning.current.source,second);await s.audio.updateVoices(s.g,3);const third=s.audio.warning.current.source;assert.equal(second.stopped,true);assert.equal(third.playbackRate.value,3);assert.deepEqual(third.args,[3,4]);
 s.audio.context.currentTime+=1;await s.audio.updateVoices(s.g,3);assert.equal(third.stopped,true);assert.deepEqual(s.audio.warning.current.source.args,[4,4]);
 await advance(s,6,3);assert.equal(s.g.winner,null);assert.equal(s.g.state.nuclearStrike.phase,'detonated');assert.equal(s.audio.warning.state.playing,false);assert.equal(s.audio.warning.current,null);assert.ok(warnings(s.audio).every(p=>p.stopped));
});

test('a shorter supplied warning loops only inside the remaining countdown and uses the current modulo offset on resume',async()=>{
 const s=await scene();s.audio.radio.buffers.set('nuclearWarning',{kind:'nuclearWarning',duration:2});const first=await arm(s);assert.equal(first.loop,true);await advance(s,7.25);
 s.g.state.paused=true;await s.audio.updateVoices(s.g);s.g.state.paused=false;await s.audio.updateVoices(s.g);assert.deepEqual(s.audio.warning.current.source.args,[7.25,1.25]);await advance(s,2.75);assert.equal(s.audio.warning.current,null);assert.equal(s.g.state.nuclearStrike.phase,'detonated');
});

test('global mute and a zero voice slider stop warning sources immediately and restore only the current countdown position',async()=>{
 for(const reason of ['mute','voice']){const s=await scene(),source=await arm(s);await advance(s,2);
  if(reason==='mute')s.audio.enabled=false;else s.audio.setVoiceVolume(0);assert.equal(source.stopped,true);assert.equal(s.audio.warning.state.playing,false);await advance(s,2);assert.equal(warnings(s.audio).length,1);
  if(reason==='mute')s.audio.enabled=true;else s.audio.setVoiceVolume(.5);await s.audio.updateVoices(s.g);assert.equal(warnings(s.audio).length,2);assert.deepEqual(s.audio.warning.current.source.args,[4,4]);assert.equal(s.audio.effectsVolume,1);
 }
});

test('cancellation, detonation, restart and final victory stop warnings without late-decoding resurrection',async()=>{
 for(const reason of ['cancel','detonate','restart','victory']){const s=await scene(),source=await arm(s);
  if(reason==='cancel'){s.g.state.nuclearStrike.phase='cancelled';await s.audio.handle([{type:'nuclearCancelled'}]);}
  if(reason==='detonate')await advance(s,10);
  if(reason==='restart'){s.g.restart();await s.audio.handle(s.g.events.splice(0));}
  if(reason==='victory'){s.g.finish(1);await s.audio.updateVoices(s.g);}
  assert.equal(source.stopped,true,reason);await s.audio.updateVoices(s.g);assert.equal(s.audio.warning.current,null,reason);assert.equal(s.audio.radio.priorityBlocked,false,reason);
 }
 for(const reason of ['cancel','restart','mute']){const s=await scene();s.audio.radio.buffers.delete('nuclearWarning');let release;s.audio.radio.buffer=()=>new Promise(resolve=>release=resolve);s.g.requestSupport(0,'nuke');const pending=s.audio.updateVoices(s.g);
  if(reason==='cancel'){s.g.state.nuclearStrike.phase='cancelled';s.audio.updateVoices(s.g);}if(reason==='restart'){s.g.restart();s.audio.updateVoices(s.g);}if(reason==='mute')s.audio.enabled=false;
  release({kind:'nuclearWarning',duration:12.408});assert.equal(await pending,false);assert.equal(warnings(s.audio).length,0,reason);
 }
});

test('priority warning interrupts the current report, retains later friendly reports, and never overlaps the voice queue',async()=>{
 const s=await scene();await s.audio.handle([arrival('armor',200),arrival('tank',201)]);await ready(s.audio);const ordinary=s.audio.radio.current.source;const warning=await arm(s,1);
 assert.equal(ordinary.stopped,true);assert.equal(s.audio.radio.current,null);assert.equal(s.audio.radio.queue.length,1);assert.equal(s.audio.radio.enqueue(arrival('missile',202)),true);assert.equal(s.audio.radio.queue.length,2);assert.equal(s.audio.radio.current,null);
 s.g.state.nuclearStrike.phase='cancelled';await s.audio.updateVoices(s.g);await ready(s.audio);assert.equal(warning.stopped,true);assert.equal(s.audio.radio.current.kind,'tank');assert.equal(s.audio.radio.queue.length,1);assert.equal(s.audio.context.sources.filter(p=>p.started&&!p.stopped&&!p.disconnected).length,1);
});
