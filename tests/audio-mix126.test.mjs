import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {GameAudio,WEAPON_AUDIO,JET_FLYBY_AUDIO,DEFAULT_EFFECTS_VOLUME,DEFAULT_VOICE_VOLUME} from '../audio.js';
import {RADIO_GAIN} from '../radio.js';

const folder=new URL('../assets/weapon-audio/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',folder),'utf8'));
const sample=(kind,id)=>({type:'supportArrived',kind,supportId:id,team:0});
function context(){
 const node=()=>({connections:[],connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;}}),sources=[],gains=[],pans=[];
 return {state:'running',currentTime:10,sampleRate:44100,destination:{},sources,gains,pans,
  createGain(){const n={...node(),gain:{value:0}};gains.push(n);return n;},
  createBuffer(channels,length,rate){const pcm=new Float32Array(length);return {duration:length/rate,getChannelData:()=>pcm};},
  createStereoPanner(){const n={...node(),pan:{value:0}};pans.push(n);return n;},
  createBufferSource(){const n={...node(),loop:false,start(...args){this.started=true;this.args=args;},stop(){this.stopped=true;this.onended?.();}};sources.push(n);return n;},
  createDynamicsCompressor(){return {...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}};},
  createWaveShaper(){return node();},async resume(){this.state='running';},
  async decodeAudioData(bytes){return {duration:.5,bytes};},
 };
}
async function unlocked(configure=()=>{}){
 const oldWindow=globalThis.window,oldFetch=globalThis.fetch,requests=[];
 try{
  globalThis.window={AudioContext:class{constructor(){Object.assign(this,context());}}};
  globalThis.fetch=async file=>{requests.push(file);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};};
  const audio=new GameAudio();audio.radio.setReceiverTeam(0);configure(audio);await audio.unlock();await Promise.all([audio.ready,audio.radioReady]);return {audio,requests};
 }finally{globalThis.window=oldWindow;globalThis.fetch=oldFetch;}
}

test('the two supplied MP3s keep exact bytes and map only the three existing armored machine-gun mounts',()=>{
 assert.equal(manifest.version,'1.35.0');assert.equal(manifest.totalBytes,33700);assert.equal(manifest.files.length,2);
 const hashes=new Set();for(const entry of manifest.files){const bytes=fs.readFileSync(new URL(entry.file,folder));assert.equal(bytes.length,entry.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);hashes.add(entry.sha256);assert.ok(bytes.toString('ascii',0,3)==='ID3'||bytes[0]===255);}
 assert.equal(hashes.size,2);assert.deepEqual(fs.readdirSync(folder).sort(),['coax.mp3','remote.mp3','manifest.json'].sort());
 for(const [weapon,name]of [['AbramsCoax','coax'],['AbramsRemote','remote'],['BradleyHMG','remote']]){assert.equal(WEAPON_AUDIO[weapon].sample,weapon);assert.equal(WEAPON_AUDIO[weapon].file,`./assets/weapon-audio/${name}.mp3`);assert.equal(WEAPON_AUDIO[weapon].gain,manifest.weapons[weapon].gain);}
 assert.deepEqual(Object.keys(WEAPON_AUDIO).filter(k=>WEAPON_AUDIO[k].file).sort(),['AbramsCoax','AbramsRemote','BradleyHMG']);
 const report=JSON.parse(fs.readFileSync(new URL('../verification/v126-sample-levels.json',import.meta.url),'utf8'));
 const rms=file=>report.find(r=>r.file===file).full.rms;
 const previous={AbramsCoax:2.1375,AbramsRemote:.735,BradleyHMG:1.1704875},factors={AbramsCoax:.85,AbramsRemote:.85,BradleyHMG:.85};
 for(const key of Object.keys(previous)){assert.ok(Math.abs(WEAPON_AUDIO[key].gain/previous[key]-factors[key])<1e-8);assert.equal(manifest.weapons[key].previousGain,previous[key]);assert.equal(manifest.weapons[key].gainMultiplier,factors[key]);}
 assert.equal(WEAPON_AUDIO.AbramsRemote.normalizationGain,1.65);assert.equal(WEAPON_AUDIO.BradleyHMG.normalizationGain,1.55);
 assert.equal(manifest.loudnessMeasurement.version,'1.26.0');assert.match(manifest.loudnessMeasurement.status,/Historical/);
 for(const key of ['AbramsRemote','BradleyHMG']){const historical=manifest.loudnessMeasurement[key],ratio=rms('assets/weapon-audio/remote.mp3')/rms(`assets/audio/${key}.wav`)*1.25*WEAPON_AUDIO[key].normalizationGain;assert.ok(Math.abs(ratio-historical.effectiveRMSRatio)<1e-8);assert.ok(Math.abs(manifest.currentMix[key].effectiveGain-WEAPON_AUDIO[key].gain*WEAPON_AUDIO[key].normalizationGain)<1e-8);}
 assert.equal(manifest.currentMix.AbramsCoax.effectiveGain,1.816875);
 for(const [key,previousGain,currentGain]of [['BradleyCannon',4.8608625,4.8608625],['AbramsCannon',3.8025,3.8025]]){assert.ok(Math.abs(WEAPON_AUDIO[key].gain/previousGain-1)<1e-8);assert.equal(manifest.currentMix[key].gain,currentGain);assert.equal(manifest.currentMix[key].gainMultiplier,1);assert.equal(manifest.currentMix[key].file,`./assets/audio/${key}.wav`);assert.equal(WEAPON_AUDIO[key].file,undefined);}
});

test('unlock resolves the new MP3 paths while preserving the logical effect cache keys and the separate radio cache',async()=>{
 const {audio,requests}=await unlocked();assert.equal(audio.buffers.size,56);assert.ok(audio.buffers.has('WZ10_Rotor'));
 assert.equal(audio.buffers.get(JET_FLYBY_AUDIO.sample).duration,JET_FLYBY_AUDIO.duration);
 assert.ok(requests.every(file=>!file.includes(JET_FLYBY_AUDIO.sample)));
 assert.ok(requests.every(file=>!file.includes(WEAPON_AUDIO.HeavyFlamethrower.sample)));
 for(const key of ['Su25_Rocket','Su25_RocketImpact','bannerRunnerBlast','bannerTruckBlast']){assert.ok(audio.buffers.has(key));assert.ok(requests.includes(`./assets/audio/${key}.wav`));}assert.equal(audio.radio.buffers.size,36);
 for(const key of ['rolling','leviathan','aegis','swarm','tide','last'])assert.equal(requests.filter(path=>path==='./assets/ultimate/'+key+'.mp3').length,1);
 const newReports=requests.filter(path=>path.startsWith('./assets/support-radio/'));
 assert.equal(newReports.length,24);assert.equal(new Set(newReports).size,24);
 assert.equal(requests.filter(p=>p==='./assets/radio/incendiary.mp3').length,1);
 assert.equal(requests.filter(p=>p==='./assets/weapon-audio/coax.mp3').length,1);assert.equal(requests.filter(p=>p==='./assets/weapon-audio/remote.mp3').length,2);
 for(const key of ['AbramsCoax','AbramsRemote','BradleyHMG']){assert.ok(audio.buffers.has(key));assert.ok(!requests.includes(`./assets/audio/${key}.wav`));}
 assert.ok(requests.includes('./assets/audio/AbramsCannon.wav'));assert.ok(requests.includes('./assets/audio/BradleyCannon.wav'));
});

test('each fast armored shot owns a full MP3 source and applies the retuned report gains without changing weapon timing',async()=>{
 const {audio}=await unlocked();const keys=['AbramsCoax','AbramsRemote','BradleyHMG'],events=Array.from({length:90},(_,i)=>({type:'shot',weapon:keys[i%3],x:300,z:400}));
 const result=await audio.handle(events,{x:300,z:400});assert.ok(result.every(Boolean));assert.equal(audio.playedShots,90);assert.equal(audio.context.sources.length,90);assert.equal(new Set(audio.context.sources).size,90);
 for(let i=0;i<90;i++){const p=WEAPON_AUDIO[keys[i%3]],source=audio.context.sources[i],gain=source.connections[0];assert.equal(source.buffer,audio.buffers.get(p.sample));assert.equal(gain.gain.value,p.gain*(p.normalizationGain||1));assert.deepEqual(source.args,[10,0]);}
});

test('stored effect and voice levels sanitize independently and initialize distinct live buses before any sound starts',async()=>{
 const fresh=new GameAudio();assert.equal(fresh.effectsVolume,DEFAULT_EFFECTS_VOLUME);assert.equal(fresh.voiceVolume,DEFAULT_VOICE_VOLUME);assert.equal(DEFAULT_EFFECTS_VOLUME,1);assert.equal(DEFAULT_VOICE_VOLUME,1);
 assert.equal(fresh.setEffectsVolume(-2),0);assert.equal(fresh.setVoiceVolume(5),1);assert.equal(fresh.setEffectsVolume(NaN),1);assert.equal(fresh.setVoiceVolume(Infinity),1);
 const {audio}=await unlocked(a=>{a.setEffectsVolume(.27);a.setVoiceVolume(.64);});
 assert.notEqual(audio.effectsOutput,audio.voiceOutput);assert.equal(audio.effectsOutput.gain.value,.27);assert.equal(audio.voiceOutput.gain.value,.64);assert.equal(audio.output.gain.value,.30);
 assert.deepEqual(audio.effectsOutput.connections,[audio.output]);assert.deepEqual(audio.voiceOutput.connections,[audio.output]);
});

test('shot, reload, blast and movement loops reach only the effects bus; entry speech reaches only the voice bus',async()=>{
 const {audio}=await unlocked(),g={config:{playerTeam:0},state:{paused:false,winner:null},supports:[{id:40,kind:'armor',x:500,z:400,hp:100,movementDirection:1}],units:[{id:2,hp:200,weapon:'M240',state:'reload',reloadTime:1,reloadDuration:4}]};
 await audio.handle([{type:'shot',weapon:'AbramsCoax',x:500,z:400},{type:'explosion',x:500,z:400},{type:'reload',unitId:2,weapon:'M240',duration:4},sample('armor',50)],{x:500,z:400});
 await audio.radio.current.promise;await audio.updateReloads(g,{x:500,z:400});await audio.updateVehicles(g,{x:500,z:400});
 assert.ok(audio.context.pans.length>=4);assert.ok(audio.context.pans.every(n=>n.connections.length===1&&n.connections[0]===audio.effectsOutput));
 assert.deepEqual(audio.radio.current.gain.connections,[audio.voiceOutput]);assert.equal(audio.radio.current.gain.gain.value,RADIO_GAIN);
 const speech=audio.radio.current.source,shots=audio.context.sources.filter(s=>s!==speech);audio.setEffectsVolume(0);assert.equal(audio.effectsOutput.gain.value,0);assert.equal(audio.voiceOutput.gain.value,1);assert.ok(!speech.stopped);
 audio.setVoiceVolume(0);assert.equal(audio.voiceOutput.gain.value,0);assert.equal(audio.effectsOutput.gain.value,0);assert.ok(!speech.stopped);assert.ok(shots.every(s=>!s.stopped));
 audio.setEffectsVolume(.45);assert.equal(audio.effectsOutput.gain.value,.45);assert.equal(audio.voiceOutput.gain.value,0);audio.setVoiceVolume(.8);assert.equal(audio.voiceOutput.gain.value,.8);assert.equal(audio.effectsOutput.gain.value,.45);
});

test('global mute silences the shared output immediately without overwriting category volumes, then restores only their chosen mix',async()=>{
 const {audio}=await unlocked(a=>{a.setEffectsVolume(.33);a.setVoiceVolume(.77);});await audio.handle([{type:'shot',weapon:'AK'},sample('tank',5)]);await audio.radio.current.promise;const speech=audio.radio.current.source;
 audio.enabled=false;assert.equal(audio.output.gain.value,0);assert.equal(speech.stopped,true);assert.equal(audio.radio.current,null);assert.equal(audio.effectsOutput.gain.value,.33);assert.equal(audio.voiceOutput.gain.value,.77);
 audio.enabled=true;assert.equal(audio.output.gain.value,.30);assert.equal(audio.effectsVolume,.33);assert.equal(audio.voiceVolume,.77);assert.equal(audio.radio.current,null);
 const muted=await unlocked(a=>{a.enabled=false;a.setEffectsVolume(.12);a.setVoiceVolume(.34);});assert.equal(muted.audio.output.gain.value,0);assert.equal(muted.audio.effectsOutput.gain.value,.12);assert.equal(muted.audio.voiceOutput.gain.value,.34);
});
