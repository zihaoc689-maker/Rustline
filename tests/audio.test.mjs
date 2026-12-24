import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {WEAPONS} from '../catalog.js';
import {Game} from '../engine.js';
import {GameAudio,WEAPON_AUDIO,RELOAD_AUDIO,JET_FLYBY_AUDIO,reloadSequence} from '../audio.js';

const folder=new URL('../assets/audio/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',folder),'utf8'));

test('every firearm owns a distinct legacy-derived sample with a documented mapping and character',()=>{
 const firearms=Object.keys(WEAPONS).filter(name=>!WEAPONS[name].melee);
 assert.deepEqual(Object.keys(WEAPON_AUDIO).sort(),[...firearms,'Gatling','HeavyFlamethrower','HeavyRPG','BradleyCannon','ZBLCanister','BradleyHMG','AbramsCannon','AbramsCoax','AbramsRemote','BMPTAutocannon','A10_GAU8','A10_Rocket','Su25_Rocket'].sort());
 const hashes=new Set();
 for(const name of firearms){
  const sound=WEAPON_AUDIO[name];assert.equal(sound.sample,name);
  assert.equal(manifest.weapons[name].file,name+'.wav');
  assert.ok(manifest.weapons[name].character.length>20);
  assert.equal(manifest.weapons[name].source.kind,'legacy-swf-processed');
  assert.ok(manifest.weapons[name].source.mappingEvidence.length>15);
  const bytes=fs.readFileSync(new URL(name+'.wav',folder));
  const hash=crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(hash,manifest.assets[name].sha256);hashes.add(hash);
 }
 assert.equal(hashes.size,firearms.length);
 assert.equal(WEAPON_AUDIO.ZBLCanister.sample,'BradleyCannon');
 assert.ok(WEAPON_AUDIO.ZBLCanister.duration<.3);
 assert.ok(WEAPON_AUDIO.M240.gain>WEAPON_AUDIO.AK.gain);
 assert.ok(WEAPON_AUDIO.VAL.gain<WEAPON_AUDIO.AK.gain);
});

test('all shipped WAV effects are playable PCM, audible, and leave mixing headroom',()=>{
 assert.equal(manifest.files.length,54);
 for(const cue of ['menu','victory','defeat','ceasefire','bannerRunnerBlast','bannerTruckBlast'])assert.ok(manifest.files.includes(cue+'.wav'));
 assert.ok(!manifest.files.includes('heal.wav'));
 assert.ok(!manifest.files.includes('death.wav'));assert.ok(!manifest.files.includes('reload.wav'));
 for(const name of manifest.files){
  const bytes=fs.readFileSync(new URL(name,folder));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WAVE');
  assert.equal(bytes.readUInt16LE(20),1);assert.equal(bytes.readUInt16LE(22),1);
  assert.equal(bytes.readUInt32LE(24),44100);assert.equal(bytes.readUInt16LE(34),16);
  assert.equal(bytes.toString('ascii',36,40),'data');assert.equal(bytes.readUInt32LE(40),bytes.length-44);
  let peak=0,energy=0;for(let i=44;i<bytes.length;i+=2){const v=bytes.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(v));energy+=v*v;}
  assert.ok(peak>.2,`${name} is audible`);assert.ok(peak<=.881,`${name} does not clip`);
  assert.ok(Math.sqrt(energy/((bytes.length-44)/2))>.01,`${name} carries a usable body`);
  assert.equal(bytes.readInt16LE(44),0,`${name} starts at zero`);
 }
});

test('the rotary support gun has an original distinct report and belt reload mechanism',()=>{
 const bytes=fs.readFileSync(new URL('Gatling.wav',folder));
 assert.equal(manifest.weapons.Gatling.source.kind,'original-synthesis');
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),manifest.assets.Gatling.sha256);
 assert.notEqual(manifest.assets.Gatling.sha256,manifest.assets.M240.sha256);
 assert.equal(WEAPON_AUDIO.Gatling.sample,'Gatling');assert.deepEqual(RELOAD_AUDIO.Gatling.sequence,RELOAD_AUDIO.PK.sequence);
 assert.ok(manifest.reloads.Gatling.adaptation.includes('no original counterpart'));
});

function mockContext(){
 const sources=[],gains=[],buffers=[];
 const node=()=>({connections:[],connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;},gain:{value:0},pan:{value:0}});
 return {state:'running',sampleRate:48000,sources,gains,buffers,
  createGain(){const n=node();gains.push(n);return n;},createStereoPanner:node,
  createBufferSource(){const s={...node(),playbackRate:{value:1},started:false,start(...args){this.started=true;this.args=args;}};sources.push(s);return s;},
  createBuffer(channels,length,sampleRate){
   const samples=new Float32Array(length),buffer={channels,length,duration:length/sampleRate,getChannelData:()=>samples};
   buffers.push(buffer);return buffer;
  },
 };
}

test('both heavy weapons use separate positional firing cues',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 const rocket={name:'A10_Rocket'};
 audio.buffers.set('A10_Rocket',rocket);
 await audio.handle([{type:'shot',weapon:'HeavyFlamethrower',x:1500,z:685},{type:'shot',weapon:'HeavyRPG',x:1450,z:690}]);
 assert.equal(audio.playedShots,2);
 const [flame,launcher]=audio.context.sources,samples=flame.buffer.getChannelData(0);
 assert.equal(launcher.buffer,rocket);assert.notEqual(flame.buffer,rocket);
 assert.equal(flame.buffer.duration,WEAPON_AUDIO.HeavyFlamethrower.duration);
 assert.equal(Math.abs(samples[0]),0);assert.ok(Math.abs(samples.at(-1))<.001);
 assert.ok(samples.some(value=>Math.abs(value)>.15));
});

test('camera pan and zoom change the volume and stereo position of a live effect without replaying it',async()=>{
 const audio=new GameAudio(),camera={x:1500,z:570,zoom:1};
 audio.context=mockContext();audio.output={};audio.buffers.set('explosion',{});
 audio.updateListener(camera,{spectating:true});
 await audio.handle([{type:'explosion',x:1500,z:570}]);
 const [source]=audio.context.sources,voice=audio.spatialVoices.get(source);
 assert.equal(voice.gain.gain.value,1);assert.equal(voice.pan.pan.value,0);
 camera.x=500;audio.updateListener(camera,{spectating:true});
 const closeZoomVolume=voice.gain.gain.value;
 assert.ok(closeZoomVolume>0&&closeZoomVolume<.5);assert.equal(voice.pan.pan.value,.8);
 camera.zoom=.25;audio.updateListener(camera,{spectating:true});
 assert.ok(voice.gain.gain.value>closeZoomVolume);assert.equal(voice.pan.pan.value,.25);
 camera.x=2500;audio.updateListener(camera,{spectating:true});assert.equal(voice.pan.pan.value,-.25);
 camera.z=5000;audio.updateListener(camera,{spectating:true});assert.equal(voice.gain.gain.value,0);
 audio.updateListener({x:800,z:570,zoom:.25});
 assert.deepEqual(audio.listener,{x:800,z:570,zoom:1,spectating:false});
 assert.equal(voice.gain.gain.value,1-700/1900);assert.equal(voice.pan.pan.value,.7);
 assert.equal(audio.context.sources.length,1);
 source.onended();assert.equal(audio.spatialVoices.size,0);assert.equal(audio.active,0);
});

test('effects that finish decoding after a camera move use the latest frame, while menu and victory stay unpositioned',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 let finishDecode;
 const delayed=new Promise(resolve=>{finishDecode=resolve;});audio.buffer=async()=>delayed;
 audio.updateListener({x:4750,z:570,zoom:1},{spectating:true});
 const playing=audio.handle([{type:'shot',weapon:'M240',x:1500,z:570},{type:'victory'}]);
 audio.updateListener({x:1500,z:570,zoom:1},{spectating:true});
 finishDecode({});assert.deepEqual(await playing,[true,true]);
 const [shot,victory]=audio.context.sources;
 assert.equal(audio.spatialVoices.get(shot)?.gain.gain.value,WEAPON_AUDIO.M240.gain);
 assert.equal(audio.spatialVoices.has(victory),false);assert.equal(audio.context.gains[1].gain.value,1);
});

test('canister separation and Rafale launch create distinct short effects with separate sources for an entire volley',async()=>{
 const audio=new GameAudio(),listener={x:1500,z:700};
 audio.context=mockContext();audio.output={};audio.effectsOutput={gain:{value:1}};audio.voiceOutput={gain:{value:1}};
 const separation={type:'typhoonClusterBurst',x:listener.x,z:listener.z};
 const launch={type:'missileLaunch',kind:'rafaleMissile',x:listener.x-2000,z:listener.z};
 const salvo=Array.from({length:4},(_,slot)=>({...launch,x:launch.x+207*slot}));
 const voices=await audio.handle([separation,...salvo,{...launch,kind:'bradleyMissile'},{...launch,kind:'missile'}],listener);
 assert.deepEqual(voices,[true,true,true,true,true]);assert.equal(audio.playedShots,0);
 const {sources,buffers,gains}=audio.context;
 const [split,missile]=buffers;
 assert.notEqual(split,missile);assert.equal(buffers.length,2);
 assert.equal(split,audio.buffers.get('typhoonClusterSeparation'));
 assert.equal(missile,audio.buffers.get('rafaleMissileLaunch'));
 assert.equal(split.duration,.205);assert.equal(missile.duration,.22);
 for(const sound of buffers){
  const samples=sound.getChannelData(0),peak=Math.max(...samples.map(Math.abs));
  const rms=Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);
  assert.equal(sound.channels,1);assert.equal(Math.abs(samples[0]),0);
  assert.ok(Math.abs(samples.at(-1))<.001&&peak>.17&&peak<.95&&rms>.025);
 }
 assert.equal(new Set(sources).size,5);
 assert.ok(sources.slice(1).every(source=>source.buffer===missile&&source.playbackRate.value===1));
 assert.equal(gains[0].gain.value,1.95);
 assert.ok(Math.abs(gains[1].gain.value-(1-2000/3900)*1.56)<1e-8);
 assert.ok(gains[1].gain.value<gains[4].gain.value,'distant launches stay audible and nearer launches gain presence');
 assert.equal(gains[1].connections[0].pan.value,-.8);
 assert.ok(gains.every(gain=>gain.connections[0].connections[0]===audio.effectsOutput));
 audio.setEffectsVolume(0);assert.equal(audio.effectsOutput.gain.value,0);assert.equal(audio.voiceOutput.gain.value,1);
 await audio.updateVoices({state:{},supports:[]},3);await audio.handle([launch],listener);
 assert.equal(sources.at(-1).playbackRate.value,2);assert.ok(missile.duration/2<.18);
 audio.enabled=false;assert.deepEqual(await audio.handle([separation,launch],listener),[false,false]);
 for(const source of sources)source.onended();
 assert.equal(audio.active,0);assert.ok(sources.every(source=>source.disconnected));
});

test('cluster detonations use their own deep report with staggered pitch and spatial effects volume',async()=>{
 const audio=new GameAudio(),listener={x:1500,z:700};
 audio.context=mockContext();audio.output={};audio.effectsOutput={gain:{value:1}};
 audio.context.createBiquadFilter=()=>({
  frequency:{},Q:{},gain:{},connections:[],connect(destination){this.connections.push(destination);},
 });
 audio.buffers.set('explosion',{name:'explosion'});
 const split={type:'typhoonClusterBurst',x:listener.x,z:listener.z};
 const reports=[0,4,8,12,16,20].map(bombletIndex=>({
  type:'explosion',kind:'typhoon',weapon:'TyphoonBomblet',payloadId:7,bombletIndex,x:listener.x-500,z:listener.z,
 }));
 const distant={...reports[0],x:listener.x-2750};
 const voices=await audio.handle([split,...reports,distant,{type:'explosion',...listener}],listener);
 assert.deepEqual(voices,Array(9).fill(true));
 const {sources,gains}=audio.context;
 const separation=audio.buffers.get('typhoonClusterSeparation'),impact=audio.buffers.get('typhoonBombletBlast');
 assert.notEqual(impact,separation);
 assert.notEqual(impact,audio.buffers.get('explosion'));
 assert.equal(impact.duration,.33);
 assert.equal(sources[0].buffer,separation);
 assert.ok(sources.slice(1,8).every(source=>source.buffer===impact));
 assert.equal(sources[8].buffer,audio.buffers.get('explosion'));
 assert.equal(new Set(sources.slice(1,7).map(source=>source.playbackRate.value)).size,6);
 assert.equal(gains[0].gain.value,1.95);
 assert.ok(Math.abs(gains[1].gain.value-(1-500/2750)*7.425)<1e-9);
 assert.equal(gains[1].connections[0].pan.value,-.5);
 assert.ok(gains[7].gain.value<gains[1].gain.value);
 assert.equal(gains[1].connections[0].connections[0],audio.explosionBuses.get('light'));
 const samples=impact.getChannelData(0),rms=Math.sqrt(samples.reduce((sum,sample)=>sum+sample*sample,0)/samples.length);
 assert.ok(rms>.08&&samples[0]===0&&Math.abs(samples.at(-1))<.001);
 audio.setEffectsVolume(0);
 assert.equal(audio.effectsOutput.gain.value,0);
});

test('BMPT barrel reports use separate short voices and keep the Bradley report intact',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 const sample={name:'BradleyCannon'};audio.buffers.set(sample.name,sample);
 await audio.handle(['BMPTAutocannon','BMPTAutocannon','BradleyCannon'].map((weapon,unitId)=>({type:'shot',weapon,unitId})));
 const [first,second,bradley]=audio.context.sources;
 assert.equal(audio.playedShots,3);assert.notEqual(first,second);
 assert.deepEqual([first.args[2],second.args[2],bradley.args.length],[.19,.19,2]);
 assert.ok(audio.context.sources.every(source=>source.buffer===sample));
});

test('simultaneous Bradley cannon and machine-gun shots keep separate voices and distinct reports',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 for(const name of ['BradleyCannon','BradleyHMG']){
  audio.buffers.set(name,{name});assert.equal(manifest.weapons[name].source.kind,'original-synthesis');
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL(name+'.wav',folder))).digest('hex'),manifest.assets[name].sha256);
 }
 assert.notEqual(manifest.assets.BradleyCannon.sha256,manifest.assets.BradleyHMG.sha256);
 const voices=await audio.handle([{type:'shot',weapon:'BradleyCannon',unitId:'vehicle:cannon'},{type:'shot',weapon:'BradleyHMG',unitId:'vehicle:mg'}]);
 assert.deepEqual(voices,[true,true]);assert.equal(audio.playedShots,2);assert.notEqual(audio.context.sources[0].buffer,audio.context.sources[1].buffer);
});

test('Bradley main cannon gains thirty percent while its HMG follows the current remote-gun mix',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 for(const weapon of ['BradleyCannon','BradleyHMG'])audio.buffers.set(weapon,{weapon});
 await audio.handle([{type:'shot',weapon:'BradleyCannon',x:1200,z:570},{type:'shot',weapon:'BradleyHMG',x:1200,z:570}],{x:1200,z:570});
 assert.ok(Math.abs(audio.context.gains[0].gain.value/3.739125-1.3)<1e-8);assert.equal(audio.context.gains[1].gain.value,0.994914375*1.55);assert.equal(audio.active,2);
});

test('tank main, coaxial and remote guns use three distinct concurrent reports without infantry reload audio',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};const weapons=['AbramsCannon','AbramsCoax','AbramsRemote'],hashes=new Set();
 for(const weapon of weapons){
  audio.buffers.set(weapon,{weapon});assert.equal(RELOAD_AUDIO[weapon],undefined);assert.equal(manifest.weapons[weapon].source.kind,'original-synthesis');
  const hash=crypto.createHash('sha256').update(fs.readFileSync(new URL(weapon+'.wav',folder))).digest('hex');assert.equal(hash,manifest.assets[weapon].sha256);hashes.add(hash);
 }
 const result=await audio.handle(weapons.map(weapon=>({type:'shot',weapon,x:1300,z:570})),{x:1300,z:570});
 assert.deepEqual(result,[true,true,true]);assert.equal(audio.playedShots,3);assert.equal(new Set(audio.context.sources.map(s=>s.buffer)).size,3);assert.equal(hashes.size,3);
 assert.deepEqual(audio.context.gains.map(g=>g.gain.value),[3.8025,1.816875,.62475*1.65]);
 assert.deepEqual(await audio.handle(weapons.map(weapon=>({type:'reload',weapon,unitId:'tank:'+weapon}))),[]);
});
test('every infantry report is thirty percent softer than 1.12 while preserving its weapon character',async()=>{
 const original={AK:.6,Abakan:.588,VAL:.432,M7:.648,M240:.672,Uboyneg:.672,DoubleBarrel:.672,Toz:.636,Varlet:.528,RiotSMG:.552,USAS12:.648,PK:.684,Gatling:.552};
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 for(const weapon of Object.keys(original))audio.buffers.set(weapon,{weapon});
 await audio.handle(Object.keys(original).map(weapon=>({type:'shot',weapon,x:900,z:570})),{x:900,z:570});
 Object.entries(original).forEach(([weapon,gain],i)=>{assert.equal(WEAPON_AUDIO[weapon].sample,weapon);assert.ok(Math.abs(audio.context.gains[i].gain.value-gain*.7)<1e-8,weapon);});
 assert.equal(new Set(audio.context.sources.map(s=>s.buffer)).size,Object.keys(original).length);
});

test('rapid fire keeps every shot voice, including more than 60 simultaneous tails',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 for(const name of Object.keys(WEAPON_AUDIO))audio.buffers.set(name,{name});
 const events=Array.from({length:144},(_,i)=>({type:'shot',weapon:i%2?'VAL':'M240',x:200,z:380}));
 const result=await audio.handle(events,{x:200,z:380});
 assert.equal(result.filter(Boolean).length,144);assert.equal(audio.playedShots,144);assert.equal(audio.active,144);
 assert.equal(audio.context.sources.length,144);assert.ok(audio.context.sources.every(s=>s.started));
 assert.equal(new Set(audio.context.sources).size,144);
 assert.equal(audio.context.sources.filter(s=>s.buffer.name==='M240').length,72);
 for(const source of audio.context.sources)source.onended();
 assert.equal(audio.active,0);assert.ok(audio.context.sources.every(s=>s.disconnected));
});

test('distant reports keep one tail per weapon and side while close fire and main guns stay distinct',async()=>{
 const audio=new GameAudio(),listener={x:3000,z:600};
 audio.context=mockContext();audio.output={};
 for(const key of ['AK','AbramsCannon'])audio.buffers.set(key,{key});
 const shots=(weapon,x,count)=>Array.from({length:count},()=>({type:'shot',weapon,x,z:listener.z}));
 const played=await audio.handle([...shots('AK',5500,8),...shots('AK',500,8),...shots('AK',3100,5),...shots('AbramsCannon',5500,3)],listener);
 assert.equal(played.filter(Boolean).length,10);
 assert.equal(audio.context.sources.filter(s=>s.buffer.key==='AK').length,7);
 assert.equal(audio.context.sources.filter(s=>s.buffer.key==='AbramsCannon').length,3);
 audio.context.currentTime=.13;
 assert.deepEqual(await audio.handle(shots('AK',5500,2),listener),[true,false]);
});

test('muting prevents new sources while existing source lifetimes can still clean up',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};audio.buffers.set('AK',{});
 await audio.handle([{type:'shot',weapon:'AK'}],{x:0,z:0});
 audio.enabled=false;
 assert.deepEqual(await audio.handle([{type:'shot',weapon:'AK'}]),[false]);
 assert.equal(audio.context.sources.length,1);assert.equal(audio.active,1);
 audio.context.sources[0].onended();assert.equal(audio.active,0);
});

test('concurrent first shots share one decode but still create individual sources',async()=>{
 const previousFetch=globalThis.fetch;let requests=0,decodes=0;
 try{
  globalThis.fetch=async()=>{requests++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};};
  const audio=new GameAudio();audio.context=mockContext();audio.output={};
  audio.context.decodeAudioData=async()=>{decodes++;return {decoded:true};};
  await audio.handle(Array.from({length:8},()=>({type:'shot',weapon:'VAL'})));
  assert.equal(requests,1);assert.equal(decodes,1);assert.equal(audio.context.sources.length,8);assert.equal(audio.playedShots,8);
 }finally{globalThis.fetch=previousFetch;}
});

test('unlock preloads every effect and bounds the final mix below full scale',async()=>{
 const previousWindow=globalThis.window,previousFetch=globalThis.fetch;
 let waveShaper,compressor;
 try{
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)});
  globalThis.window={AudioContext:class{
   constructor(){Object.assign(this,mockContext());this.destination={};}
   async resume(){} async decodeAudioData(){return {};}
   createDynamicsCompressor(){compressor={connect(){},threshold:{},knee:{},ratio:{},attack:{},release:{}};return compressor;}
   createWaveShaper(){waveShaper={connect(){}};return waveShaper;}
  }};
  const audio=new GameAudio();await audio.unlock();await audio.ready;
  assert.equal(audio.enabled,true);assert.equal(audio.buffers.size,manifest.files.length+2);
  assert.ok(audio.buffers.has(JET_FLYBY_AUDIO.sample));
  assert.ok(audio.buffers.has(WEAPON_AUDIO.HeavyFlamethrower.sample));
  assert.equal(compressor.ratio.value,10);assert.equal(waveShaper.curve.length,4097);
  assert.ok(waveShaper.curve.every(value=>Math.abs(value)<=.961));assert.equal(waveShaper.curve[2048],0);
 }finally{globalThis.window=previousWindow;globalThis.fetch=previousFetch;}
});
test('death, medical and automatic-revival events create no voice, including after preload',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};audio.buffers.set('heal',{});
 const result=await audio.handle([{type:'heal'},{type:'revive'},{type:'heal',unitId:4},{type:'death',unitId:4}]);
 assert.deepEqual(result,[]);assert.equal(audio.context.sources.length,0);assert.equal(audio.active,0);
 assert.deepEqual(manifest.silentEvents,['heal','revive','death']);
});
test('original belt and shotgun cues follow actual simulation progress without clipping each sample',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.context.currentTime=100;audio.output={};
 const records=[];audio.context.createBufferSource=()=>{const source={connect(){},disconnect(){},start(...args){records.push({args,sample:this.buffer.name});}};audio.context.sources.push(source);return source;};
 for(const name of new Set(Object.values(RELOAD_AUDIO).flatMap(p=>p.sequence.map(c=>c.sample))))audio.buffers.set(name,{name});
 await audio.handle([{type:'reload',weapon:'M240',duration:4.2,unitId:1},{type:'reload',weapon:'DoubleBarrel',duration:2.1,unitId:2}]);
 const units=[{id:1,weapon:'M240',hp:200,state:'reload',reloadTime:4.2},{id:2,weapon:'DoubleBarrel',hp:200,state:'reload',reloadTime:2.1}],game={units,state:{paused:false,winner:null}};
 await audio.updateReloads(game);assert.equal(records.length,0,'nothing is wall-clock scheduled ahead of its animation cue');
 for(let i=1;i<=100;i++){units[0].reloadTime=4.2*(1-i/100);units[1].reloadTime=2.1*(1-i/100);await audio.updateReloads(game);}
 assert.equal(records.length,10);assert.deepEqual(records.filter(r=>!r.sample.includes('toz_')).map(r=>r.sample),RELOAD_AUDIO.M240.sequence.map(c=>c.sample));
 assert.deepEqual(records.filter(r=>r.sample.includes('toz_')).map(r=>r.sample),RELOAD_AUDIO.DoubleBarrel.sequence.map(c=>c.sample));
 assert.ok(records.every(r=>r.args.length===2&&r.args[1]===0),'each cue plays its full original sound, never a 0.24-second synthetic slice');
});
test('a death or weapon switch cancels reload voices before pending decoding starts them',async()=>{
 const audio=new GameAudio();audio.context=mockContext();audio.output={};audio.buffers.set('legacy_reload_open',{});
 const results=await audio.handle([{type:'reload',weapon:'PK',duration:4,unitId:9},{type:'death',unitId:9}]);
 assert.deepEqual(results,[]);assert.equal(audio.context.sources.length,0);assert.equal(audio.reloadActions.size,0);
});
test('legacy mappings preserve real cues and disclose the originally shared sources',()=>{
 assert.equal(manifest.sourceSWF.sha256,'60966a039940649a400d1c3c3fea30aacd0c0eb6eff6b6ee6fbcc29ba4f502ed');
 assert.equal(manifest.sourceSWF.runtimeDependency,false);
 const expected={AK:'ak_1',Abakan:'ak_3',VAL:'val_1',M7:'m7_shoot',M240:'m240_shoot',Uboyneg:'toz_shoot',DoubleBarrel:'toz_shoot',Toz:'toz_shoot',Varlet:'MP40',RiotSMG:'riot_smg_shoot',USAS12:'usas12_shoot',PK:'groza'};
 for(const [name,cue]of Object.entries(expected))assert.equal(manifest.weapons[name].source.linkage,cue);
 assert.notEqual(manifest.weapons.Toz.source.processing.playbackSpeed,manifest.weapons.DoubleBarrel.source.processing.playbackSpeed);
 assert.notEqual(manifest.weapons.DoubleBarrel.source.processing.playbackSpeed,manifest.weapons.Uboyneg.source.processing.playbackSpeed);
});

test('battlefield cues carry the emitter position and melee has forty percent less local gain',async()=>{
 const game=new Game({mode:'Battle',seed:177,leftFaction:'US',rightFaction:'Russia'});
 game.units=[];game.covers=[];game.events=[];
 const fighter=game.spawnUnit(0,{x:1170,z:530}),enemy=game.spawnUnit(1,{x:1800,z:680});
 fighter.cooldown=0;
 assert.equal(game.melee(fighter),true);
 fighter.cooldown=0;fighter.grenades=1;
 assert.equal(game.throwGrenade(fighter,enemy),true);
 assert.equal(game.downUnit(enemy,fighter),true);
 const convoy=game.dispatchVehicle(1,2);
 assert.ok(convoy);
 const events=game.events.filter(event=>['melee','grenade','down','vehicle'].includes(event.type));
 assert.deepEqual(events.map(e=>[e.type,e.x,e.z]),[
  ['melee',fighter.x,fighter.z],['grenade',fighter.x,fighter.z],['down',enemy.x,enemy.z],['vehicle',convoy.x,convoy.z],
 ]);
 const audio=new GameAudio();audio.context=mockContext();audio.output={};
 for(const cue of ['melee','grenade'])audio.buffers.set(cue,{});
 assert.deepEqual(await audio.handle(events.slice(0,2),fighter),[true,true]);
 assert.deepEqual(audio.context.gains.map(node=>node.gain.value),[.6,1]);
});
