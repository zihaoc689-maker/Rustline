import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {GameAudio} from '../audio.js';
import {SupportRadio,RADIO_AUDIO,RADIO_GAIN} from '../radio.js';

function context(){
 const sources=[],gains=[];
 const node=()=>({connections:[],connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;}});
 return {state:'running',currentTime:5,sources,gains,createGain(){const n={...node(),gain:{value:0}};gains.push(n);return n;},createBufferSource(){const n={...node(),started:false,stopped:false,start(){this.started=true;},stop(){this.stopped=true;this.onended?.();}};sources.push(n);return n;},async decodeAudioData(bytes){return {duration:2,bytes};}};
}
function audioScene(){const audio=new GameAudio();audio.context=context();audio.output={};audio.radio.setReceiverTeam(0);for(const kind of Object.keys(RADIO_AUDIO))audio.radio.buffers.set(kind,{kind,duration:2});return audio;}
const arrived=(kind,id=1,team=0)=>({type:'supportArrived',kind,supportId:id,team,x:-50000,z:50000});
const ready=async audio=>{if(audio.radio.current?.promise)await audio.radio.current.promise;};
const game=()=>({config:{playerTeam:0},state:{paused:false,winner:null},supports:[],units:[]});

test('the six MP3 reports retain user originals, exact hashes, and separate stable asset paths',()=>{
 const folder=new URL('../assets/radio/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',folder),'utf8'));
 assert.equal(manifest.version,'1.45.0');assert.equal(manifest.source,'user-provided');assert.equal(manifest.gain,RADIO_GAIN);assert.equal(manifest.gain,manifest.previousGain*2);assert.equal(manifest.gainMultiplier,2);assert.equal(manifest.files.length,6);
 const hashes=new Set();let total=0;
 for(const entry of manifest.files){
  const profile=RADIO_AUDIO[entry.kind];assert.ok(profile);assert.equal(profile.file,'./assets/radio/'+entry.file);
  assert.equal(profile.normalizationGain,entry.normalizationGain);assert.equal(profile.gain*profile.normalizationGain,entry.effectiveGain);
  const previous=manifest.loudnessCalibration.measurements.find(m=>m.kind===entry.kind)??manifest.release144.measurement;
  assert.equal(entry.effectiveGain,previous.effectiveGain*2);
  const bytes=fs.readFileSync(new URL(entry.file,folder));assert.equal(bytes.length,entry.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);assert.ok(bytes.subarray(0,3).toString()==='ID3'||bytes[0]===255);hashes.add(entry.sha256);total+=bytes.length;
 }
 assert.equal(hashes.size,6);assert.equal(total,manifest.totalBytes);assert.equal(total,1060140);assert.deepEqual(fs.readdirSync(folder).sort(),['manifest.json',...manifest.files.map(t=>t.file)].sort());
 const file=manifest.files.find(entry=>entry.kind==='incendiary'),measurement=manifest.release144.measurement,profile=RADIO_AUDIO.incendiary;
 assert.equal(file.sha256,'f79aa6c7ae1d3c7194cb3d0ceb93369ae0c27ac1b380eefe3539485a9f4c7b5b');
 assert.equal(measurement.sha256,file.sha256);
 assert.ok(Math.abs(measurement.activeRMS*profile.normalizationGain-manifest.loudnessCalibration.targetActiveRMS)<1e-10);
 assert.ok(measurement.peak*profile.normalizationGain<=manifest.loudnessCalibration.safeNormalizedPeak);
});

test('actual entry events are deduplicated and three reports play in order without overlapping or positional fading',async()=>{
 const audio=audioScene(),events=[arrived('armor',1),arrived('tank',2),arrived('a10',3),arrived('a10',3),{type:'a10Flyby',supportId:3,kind:'a10'},{type:'supportCalled',supportId:4,kind:'tank'}];
 assert.deepEqual(await audio.handle(events,{x:0,z:0}),[true,true,true,false]);await ready(audio);
 assert.equal(audio.context.sources.length,1);assert.equal(audio.radio.queue.length,2);assert.equal(audio.radio.current.kind,'armor');assert.equal(audio.context.gains[0].gain.value,RADIO_GAIN);assert.deepEqual(audio.context.gains[0].connections,[audio.output]);assert.equal(audio.active,0,'radio has its own voice accounting');
 audio.context.sources[0].onended();await ready(audio);assert.equal(audio.radio.current.kind,'tank');assert.equal(audio.context.sources.length,2);
 audio.context.sources[1].onended();await ready(audio);assert.equal(audio.radio.current.kind,'a10');assert.equal(audio.context.sources.length,3);
 audio.context.sources[2].onended();assert.equal(audio.radio.current,null);assert.equal(audio.radio.queue.length,0);assert.deepEqual(audio.radio.played.map(p=>p.kind),['armor','tank','a10']);assert.equal(audio.radio.playedCount,3);assert.ok(audio.context.sources.every(s=>s.loop===false&&s.disconnected));
});

test('global mute stops the current report immediately, clears queued reports, and consumes muted arrivals without later replay',async()=>{
 const audio=audioScene();await audio.handle([arrived('armor',1),arrived('tank',2)]);await ready(audio);const first=audio.context.sources[0];
 audio.enabled=false;assert.equal(first.stopped,true);assert.equal(audio.radio.current,null);assert.equal(audio.radio.queue.length,0);assert.deepEqual(await audio.handle([arrived('a10',3)]),[false]);
 audio.enabled=true;assert.deepEqual(await audio.handle([arrived('a10',3),arrived('tank',2),arrived('tank',4)]),[false,false,true]);await ready(audio);assert.equal(audio.radio.playedCount,2);assert.equal(audio.radio.current.supportId,4);
});

test('restart cancels decoding and queued old calls while allowing the same support ID in the new battle',async()=>{
 const audio=audioScene();audio.radio.buffers.clear();let resolve;audio.radio.buffer=()=>new Promise(done=>resolve=done);
 await audio.handle([arrived('armor',1),arrived('tank',2)]);const old=audio.radio.current.promise;await audio.handle([{type:'start'}]);resolve({duration:2});await old;
 assert.equal(audio.context.sources.length,0);assert.equal(audio.radio.queue.length,0);audio.radio.buffer=async()=>({duration:2});assert.deepEqual(await audio.handle([arrived('armor',1)]),[true]);await ready(audio);assert.equal(audio.radio.playedCount,1);assert.equal(audio.radio.current.supportId,1);
});

test('radio survives a pause but victory and in-place game.restart state replacement clear it',async()=>{
 const audio=audioScene(),g=game();await audio.updateVehicles(g);await audio.handle([arrived('armor',1)]);await ready(audio);const first=audio.radio.current.source;
 g.state.paused=true;await audio.updateVehicles(g);assert.equal(audio.radio.current.source,first);assert.equal(first.stopped,false);
 g.state.winner=0;await audio.updateVehicles(g);assert.equal(first.stopped,true);assert.equal(audio.radio.current,null);assert.deepEqual(await audio.handle([arrived('tank',2)]),[false]);
 g.state={paused:true,winner:null};await audio.updateVehicles(g);assert.deepEqual(await audio.handle([arrived('armor',1)]),[true]);await ready(audio);const second=audio.radio.current.source;g.state={paused:true,winner:null};await audio.updateVehicles(g);assert.equal(second.stopped,true);assert.equal(audio.radio.current,null);
 const replacement=game();await audio.handle([arrived('tank',4)]);await ready(audio);const third=audio.radio.current.source;await audio.updateVehicles(replacement);assert.equal(third.stopped,true);
});

test('late decoding after mute or a game-state change never resurrects a report',async()=>{
 for(const reason of ['mute','state','victory']){
  const audio=audioScene(),g=game();await audio.updateVehicles(g);let resolve;audio.radio.buffer=()=>new Promise(done=>resolve=done);await audio.handle([arrived('a10',3)]);const old=audio.radio.current.promise;
  if(reason==='mute')audio.enabled=false;if(reason==='state')g.state={paused:true,winner:null};if(reason==='victory')g.state.winner=0;await audio.updateVehicles(g);resolve({duration:2});await old;assert.equal(audio.context.sources.length,0,reason);assert.equal(audio.radio.current,null,reason);
 }
});

test('failed loading advances the radio queue and retries a different entry without an unhandled rejection',async()=>{
 const ctx=context(),output={};let calls=0;const radio=new SupportRadio({context:()=>ctx,output:()=>output,receiverTeam:0,enabled:()=>true,fetch:()=>{if(++calls===1)throw new Error('unavailable');return Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)});}});
 assert.equal(radio.enqueue(arrived('armor',1)),true);const failed=radio.current.promise;assert.equal(radio.enqueue(arrived('tank',2)),true);assert.equal(await failed,false);await radio.current.promise;assert.equal(radio.current.kind,'tank');assert.equal(radio.playedCount,1);assert.equal(ctx.sources.length,1);assert.equal(radio.pending.size,0);
});

test('a suspended context during decode cannot leave a dead current report blocking the next arrival',async()=>{
 const audio=audioScene(),g=game();await audio.updateVehicles(g);let resolve;audio.radio.buffer=()=>new Promise(done=>resolve=done);
 await audio.handle([arrived('armor',1),arrived('tank',2)]);const first=audio.radio.current.promise;audio.context.state='suspended';resolve({duration:2});await first;assert.equal(audio.radio.current,null);assert.equal(audio.radio.queue.length,1);
 audio.radio.buffer=async()=>({duration:2});audio.context.state='running';await audio.updateVehicles(g);await ready(audio);assert.equal(audio.radio.current.kind,'tank');assert.equal(audio.radio.playedCount,1);
});

test('preloading shares six radio decodes without changing the existing effect cache and infinite-battle bookkeeping stays bounded',async()=>{
 const ctx=context(),output={};let fetched=0;const radio=new SupportRadio({context:()=>ctx,output:()=>output,receiverTeam:0,enabled:()=>true,fetch:async()=>{fetched++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};}});
 await Promise.all([radio.preload(),radio.preload()]);assert.equal(fetched,6);assert.equal(radio.buffers.size,6);assert.equal(radio.pending.size,0);
 for(let id=0;id<70;id++){radio.enqueue(arrived('armor',id));await radio.current.promise;radio.current.source.onended();}assert.equal(radio.playedCount,70);assert.equal(radio.played.length,64);
 let enabled=false;const muted=new SupportRadio({context:()=>ctx,output:()=>output,receiverTeam:0,enabled:()=>enabled});for(let id=0;id<600;id++)muted.enqueue(arrived('a10',id));assert.equal(muted.seen.size,512);assert.equal(muted.queue.length,0);
 const audio=audioScene();audio.buffers.set('AK',{});assert.equal(audio.buffers.size,1);assert.equal(audio.radio.buffers.size,6);
});
