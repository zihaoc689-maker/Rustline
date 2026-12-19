import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {GameAudio,JET_FLYBY_AUDIO,TRACKS_AUDIO} from '../audio.js';
import {Game} from '../engine.js';
import {updateTacticalSupport} from '../tactical-support.js';

function context(){
 const sources=[],gains=[],pans=[];
 const node=()=>({connect(){},disconnect(){this.disconnected=true;}});
 return {state:'running',currentTime:4,sources,gains,pans,createGain(){const n={...node(),gain:{value:0}};gains.push(n);return n;},createStereoPanner(){const n={...node(),pan:{value:0}};pans.push(n);return n;},createBufferSource(){
  const ctx=this,n={...node(),playbackRate:{value:1},started:false,stopped:false,start(when,offset){this.started=true;this.offset=offset;},stop(at=ctx.currentTime){this.stopAt=at;if(at<=ctx.currentTime)this.finish();},finish(){this.stopped=true;this.onended?.();}};sources.push(n);return n;
 }};
}
function scene(){
 const audio=new GameAudio();audio.context=context();audio.output={};for(const p of Object.values(TRACKS_AUDIO))audio.buffers.set(p.sample,{name:p.sample});
 const bradley={id:1,kind:'armor',x:700,z:570,hp:700,movementDirection:1},tank={id:2,kind:'tank',x:1500,z:570,hp:4000,moving:true};
 const game={state:{paused:false,winner:null},supports:[bradley],units:[tank]};return {audio,game,bradley,tank};
}

function aircraftScene(kind,team){
 const {audio}=scene(),game=new Game({mode:'Battle',playerTeam:0,map:1,seed:1440});
 game.units=[];game.covers=[];game.vehicles=[];game.state.nextVehicle=[Infinity,Infinity];game.state.support.points[team]=3000;
 const x=game.width/2,z=game.depth/2,target=kind==='a10'?{x,z}:{areas:[{x:x-300,z},{x,z},{x:x+300,z}]};
 assert.equal(game.requestSupport(team,kind,target).ok,true);
 const support=game.supports[0],plane=support.planes[0],key='A10:'+plane.id;
 return {audio,game,support,plane,key};
}

test('both aircraft models enter at zero volume and follow a smooth gain envelope and stereo position',async()=>{
 for(const kind of ['a10','incendiary'])for(const team of [0,1]){
  const {audio,game,support,plane,key}=aircraftScene(kind,team);
  const at=async age=>{
   if(age>support.age)updateTacticalSupport(game,age-support.age);
   await audio.updateVehicles(game,{x:plane.x,z:plane.z});return audio.tracksVoices.get(key).gain.gain.value/plane.enginePower;
  };
  assert.equal(await at(plane.entryAt),0);
  const {source}=audio.tracksVoices.get(key),full=1.04*2;
  assert.equal(source.playbackRate.value,kind==='a10'?1:1.16);
  assert.equal(await at(plane.entryAt+.4),full/2);
  assert.equal(await at(plane.entryAt+.8),full);
  await audio.updateVehicles(game,{x:plane.x-400,z:plane.z});
  assert.ok(Math.abs(audio.tracksVoices.get(key).pan.pan.value - .4)<1e-12);
  await audio.updateVehicles(game,{x:plane.x+400,z:plane.z});
  assert.ok(Math.abs(audio.tracksVoices.get(key).pan.pan.value + .4)<1e-12);
  assert.ok(Math.abs(await at(plane.exitAt-.5)-full/2)<1e-12);
  assert.ok(await at(plane.exitAt-.05)<full*.01);
  assert.equal(audio.tracksVoices.get(key).source,source);
 }
});

test('the WZ10 formation has separate spatial rotor loops through ingress, cover and egress',async()=>{
 const {audio}=scene(),game=new Game({mode:'Battle',playerTeam:0,map:1,leftFaction:'Pacific',rightFaction:'US',seed:1441});
 game.units=[];game.covers=[];game.vehicles=[];game.state.nextVehicle=[Infinity,Infinity];game.state.support.points[0]=3000;
 assert.equal(game.requestSupport(0,'incendiary',{x:game.width/2,z:game.depth/2,width:1300,depth:850}).ok,true);
 const support=game.supports[0],[lead,wing]=support.planes,profile=TRACKS_AUDIO.WZ10;
 assert.ok(Math.abs(profile.gain/3.315-1.40)<1e-9);
 function voice(plane){return audio.tracksVoices.get('WZ10:'+plane.id);}
 async function at(age,offset=0){
  if(age>support.age)updateTacticalSupport(game,age-support.age);
  await audio.updateVehicles(game,{x:lead.x-offset,z:lead.z});return voice(lead).gain.gain.value/lead.enginePower;
 }
 function equalGain(actual,expected){assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);}
 assert.equal(await at(lead.entryAt),0);
 assert.equal(audio.tracksVoices.size,2);
 const leadVoice=voice(lead),wingVoice=voice(wing);
 assert.equal(wingVoice.gain.gain.value,0);
 assert.notEqual(leadVoice.source,wingVoice.source);
 assert.ok([leadVoice,wingVoice].every(entry=>entry.source.buffer.name==='WZ10_Rotor'&&entry.source.loop));
 assert.equal(leadVoice.source.offset,0);
 assert.ok(wingVoice.source.offset>0&&wingVoice.source.playbackRate.value>leadVoice.source.playbackRate.value);
 equalGain(await at(lead.entryAt+.6),profile.gain/2);
 equalGain(await at(lead.entryAt+1.2),profile.gain);
 equalGain(await at(support.fireStart+.1,profile.audibleRange/2),profile.gain/2);
 assert.equal(leadVoice.pan.pan.value,.8);
 equalGain(await at(lead.exitAt-.7),profile.gain/2);
 assert.ok(await at(lead.exitAt-.05)<profile.gain*.01);
 assert.equal(voice(lead).source,leadVoice.source);
 const fades=[];
 leadVoice.gain.gain.setTargetAtTime=(...args)=>fades.push(args);
 updateTacticalSupport(game,lead.exitAt-support.age+.01);await audio.updateVehicles(game);
 assert.deepEqual(fades,[[0,4,.02]]);
 assert.equal(leadVoice.source.stopAt,4+.18);
 assert.equal(wingVoice.source.stopAt,4+.18);
 audio.context.currentTime=leadVoice.source.stopAt;
 leadVoice.source.finish();wingVoice.source.finish();
 assert.equal(audio.tracksVoices.size,0);
 assert.equal(audio.active,0);
});

function flybyScene(kind,faction,team){
 const {audio}=scene();
 audio.buffers.set(JET_FLYBY_AUDIO.sample,{name:JET_FLYBY_AUDIO.sample});
 audio.effectsOutput=audio.context.createGain();
 const game=new Game({mode:'Battle',playerTeam:-1,map:1,seed:273,leftFaction:team?'US':faction,rightFaction:team?faction:'US'});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[]});
 game.state.support.points[team]=3000;
 const x=game.width/2,z=game.depth/2;
 const target=kind==='incendiary'&&!['Europe','Pacific'].includes(faction)?{areas:[{x:x-300,z},{x,z},{x:x+300,z}]}:{x,z};
 assert.ok(game.requestSupport(team,kind,target).ok);
 const support=game.supports[0],listener={x,z,zoom:1};
 audio.updateListener(listener,{spectating:true});
 const tick=async(dt=.04)=>{game.state.time+=dt;updateTacticalSupport(game,dt);await audio.updateVehicles(game);};
 return {game,audio,support,listener,tick};
}

test('all six jets give each plane its own positional whoosh and retain its independent engine loop',async()=>{
 for(const [kind,faction]of [['a10','US'],['a10','Russia'],['a10','Europe'],['incendiary','US'],['incendiary','Russia'],['incendiary','Europe']])for(const team of [0,1]){
  const {game,audio,support,tick}=flybyScene(kind,faction,team),started=new Map(),panned=new Set();
  for(let i=0;i<450&&game.supports.includes(support);i++){
   await tick();
   for(const plane of support.planes){
    const pass=audio.jetFlybys.get(plane);if(!pass?.voice)continue;
    const direction=team?-1:1;
    if(!started.has(plane)){
     assert.ok(pass.voice.pan.pan.value*direction<0,'initial whoosh comes from the approach side');
     assert.ok(audio.tracksVoices.get('A10:'+plane.id).source.loop);
     assert.ok(pass.voice.gain.gain.value>JET_FLYBY_AUDIO.gain*.42);
     started.set(plane,pass.voice.source);
    }else assert.equal(pass.voice.source,started.get(plane),'same plane does not retrigger during flight');
    if(pass.voice.pan.pan.value*direction>.05)panned.add(plane);
   }
  }
  assert.equal(started.size,support.planes.length,kind+'/'+faction+'/'+team);
  assert.equal(panned.size,started.size);
  assert.equal(audio.context.sources.filter(s=>s.buffer.name===JET_FLYBY_AUDIO.sample).length,started.size);
  assert.equal(audio.jetFlybys.size,0);
 }
});

test('jet flyby restarts only the remaining cue after pause and uses the live camera and SFX bus',async()=>{
 const {game,audio,support,listener,tick}=flybyScene('a10','US',0),plane=support.planes[0],routes=[];
 const createPanner=audio.context.createStereoPanner.bind(audio.context);
 audio.context.createStereoPanner=()=>Object.assign(createPanner(),{connect:target=>routes.push(target)});
 let pass;
 for(let i=0;i<210&&!pass?.voice;i++){await tick();pass=audio.jetFlybys.get(plane);}
 assert.ok(pass?.voice);
 assert.ok(routes.includes(audio.effectsOutput));
 audio.setEffectsVolume(.36);assert.equal(audio.effectsOutput.gain.value,.36);
 const original=pass.voice.source,originGain=pass.voice.gain.gain.value;
 audio.updateListener({...listener,z:listener.z+960,zoom:1.6},{spectating:true});
 await audio.updateVehicles(game);
 assert.ok(pass.voice.gain.gain.value<originGain);
 game.state.paused=true;await audio.updateVehicles(game);assert.equal(pass.voice,null);assert.ok(original.stopped);
 const position=support.age;
 await tick();assert.equal(pass.voice,null);assert.equal(support.age,position);
 game.state.paused=false;await tick(.10);
 assert.ok(pass.voice?.source.offset>original.offset+.09);
 assert.equal(pass.voice.source.loop,undefined);
 game.finish(0);await audio.updateVehicles(game);assert.equal(pass.voice,null);
});

test('distant camera passes and WZ10 never start a jet cue',async()=>{
 for(const [kind,faction]of [['a10','US'],['incendiary','Pacific']]){
  const {game,audio,support,listener,tick}=flybyScene(kind,faction,0);
  if(faction==='US')audio.updateListener({...listener,z:listener.z+4000},{spectating:true});
  for(let i=0;i<540&&game.supports.includes(support);i++)await tick(.06);
  assert.equal(audio.context.sources.filter(s=>s.buffer.name===JET_FLYBY_AUDIO.sample).length,0);
  assert.ok(audio.context.sources.some(s=>s.buffer.name===TRACKS_AUDIO[faction==='Pacific'?'WZ10':'A10'].sample&&s.loop));
 }
});

test('an edge camera hears a jet already approaching inside cue range on its first visible frame',async()=>{
 for(const team of [0,1]){
  const {game,audio,support,listener,tick}=flybyScene('incendiary','US',team),plane=support.planes[0];
  const edge={...listener,x:team?game.width-30:30};
  audio.updateListener(edge,{spectating:true});
  await tick();
  const pass=audio.jetFlybys.get(plane);
  assert.ok(pass?.voice&&pass.voice.source.offset>0&&pass.voice.source.offset<JET_FLYBY_AUDIO.peakAt);
  assert.ok(pass.voice.pan.pan.value*plane.direction<0);
  await tick();
  assert.equal(audio.context.sources.filter(s=>s.buffer.name===JET_FLYBY_AUDIO.sample).length,1);
 }
 const {audio,support,tick}=flybyScene('incendiary','US',0),plane=support.planes[0];
 audio.listener=null;
 await tick(1.15);
 audio.updateListener({x:30,z:plane.z,zoom:1},{spectating:true});
 await tick();
 assert.ok(!audio.jetFlybys.get(plane)?.voice,'a plane already past the edge camera does not replay its approach');
});

test('jet flyby PCM swells early with musical headroom and keeps an airy tail',async()=>{
 const audio=new GameAudio(),sampleRate=44100;
 audio.context={sampleRate,createBuffer:(channels,length)=>{
  const pcm=new Float32Array(length);return {getChannelData:()=>pcm,duration:length/sampleRate};
 }};
 const buffer=await audio.buffer(JET_FLYBY_AUDIO.sample),pcm=buffer.getChannelData(0);
 assert.equal(buffer.duration,JET_FLYBY_AUDIO.duration);
 const rms=(start,end)=>{const samples=pcm.slice(start*sampleRate,end*sampleRate);return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);};
 const peak=rms(.21,.43),intro=rms(0,.06),tail=rms(.65,.87),end=rms(1.23,1.30);
 assert.ok(peak>.20&&peak>intro*5&&tail>.035&&tail<peak*.55&&end<tail*.15);
 assert.ok(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<.89));
});

test('normal departure fades its existing loop and clears it, while a pause, win or restart stops it immediately',async()=>{
 for(const kind of ['a10','incendiary'])for(const reason of ['departed','pause','win','restart']){
  const {audio,game,support,plane,key}=aircraftScene(kind,0);
  updateTacticalSupport(game,plane.exitAt-.2);
  await audio.updateVehicles(game,{x:plane.x,z:plane.z});
  const entry=audio.tracksVoices.get(key),{source}=entry,settles=[];
  entry.gain.gain.setTargetAtTime=(...args)=>settles.push(args);
  updateTacticalSupport(game,plane.exitAt-support.age+.01);await audio.updateVehicles(game);
  assert.deepEqual(settles,[[0,4,.02]]);assert.equal(source.stopAt,4.12);assert.equal(source.stopped,false);
  await audio.updateVehicles(game);assert.deepEqual(settles,[[0,4,.02]],'the fade is scheduled one time');
  if(reason==='departed'){audio.context.currentTime=source.stopAt;source.finish();}
  if(reason==='pause')game.state.paused=true;
  if(reason==='win')game.state.winner=1;
  if(reason==='restart')game.restart(game.config);
  await audio.updateVehicles(game);
  assert.equal(audio.tracksVoices.has(key),false);assert.equal(source.stopped,true);assert.equal(source.disconnected,true);
  if(reason!=='departed')assert.equal(audio.active,0);
 }
});

test('each moving vehicle owns one distinct spatial loop and repeated frames never duplicate it',async()=>{
 const {audio,game,bradley}=scene(),listener={x:1000,z:570};await audio.updateVehicles(game,listener);
 assert.equal(audio.tracksVoices.size,2);assert.equal(audio.context.sources.length,2);assert.equal(audio.active,2);
 assert.deepEqual(new Set(audio.context.sources.map(s=>s.buffer.name)),new Set(['tracks_Bradley','tracks_Abrams']));assert.ok(audio.context.sources.every(s=>s.loop&&s.started));
 for(let i=0;i<20;i++)await audio.updateVehicles(game,listener);assert.equal(audio.context.sources.length,2);
 const entry=audio.tracksVoices.get('Bradley:1'),oldVolume=entry.gain.gain.value;assert.equal(entry.pan.pan.value,-.3);
 bradley.x=1200;await audio.updateVehicles(game,listener);assert.equal(entry.pan.pan.value,.2);assert.ok(entry.gain.gain.value>oldVolume);assert.equal(audio.context.sources.length,2);
});

test('tracks and aircraft follow the shared spectator camera mix while their loops stay running',async()=>{
 const {audio,game,support,plane,key}=aircraftScene('a10',0);
 updateTacticalSupport(game,plane.entryAt+.9);
 const tank={id:1,kind:'tank',x:plane.x,z:plane.z,hp:4000,moving:true};
 game.units=[tank];
 audio.updateListener({x:plane.x,z:plane.z,zoom:1},{spectating:true});await audio.updateVehicles(game);
 const voices=[audio.tracksVoices.get(key),audio.tracksVoices.get('Abrams:1')];
 const sources=voices.map(entry=>entry.source),full=voices.map(entry=>entry.gain.gain.value);
 assert.ok(full.every(value=>value>0));assert.ok(voices.every(entry=>entry.pan.pan.value===0));
 audio.updateListener({x:plane.x-950,z:plane.z,zoom:1},{spectating:true});await audio.updateVehicles(game);
 assert.ok(voices.every((entry,i)=>Math.abs(entry.gain.gain.value/full[i]-.5)<1e-9&&entry.pan.pan.value===.8));
 audio.updateListener({x:plane.x-950,z:plane.z,zoom:.25},{spectating:true});await audio.updateVehicles(game);
 assert.ok(voices.every((entry,i)=>Math.abs(entry.gain.gain.value/full[i]-.75)<1e-9&&entry.pan.pan.value===.2375&&entry.source===sources[i]));
});

test('parking stops only that vehicle, and reverse movement starts a fresh loop',async()=>{
 const {audio,game,bradley,tank}=scene();await audio.updateVehicles(game,{x:1000,z:570});const original=audio.tracksVoices.get('Bradley:1').source,tankSource=audio.tracksVoices.get('Abrams:2').source;
 bradley.movementDirection=0;await audio.updateVehicles(game);assert.equal(original.stopped,true);assert.equal(audio.tracksVoices.size,1);assert.equal(tankSource.stopped,false);
 bradley.movementDirection=-1;await audio.updateVehicles(game);assert.equal(audio.tracksVoices.size,2);assert.notEqual(audio.tracksVoices.get('Bradley:1').source,original);assert.equal(audio.context.sources.length,3);
 tank.moving=false;await audio.updateVehicles(game);assert.equal(tankSource.stopped,true);assert.equal(audio.tracksVoices.size,1);
});

test('pause, mute, victory, destruction, removal and game replacement stop movement loops immediately',async()=>{
 for(const reason of ['pause','mute','victory','destroyed','dead','removed','replacement']){
  const {audio,game,bradley,tank}=scene();await audio.updateVehicles(game);const initial=[...audio.context.sources];let next=game;
  if(reason==='pause')game.state.paused=true;if(reason==='mute')audio.enabled=false;if(reason==='victory')game.state.winner=0;
  if(reason==='destroyed'){bradley.destroyed=true;tank.state='death';}if(reason==='dead'){bradley.hp=0;tank.hp=0;}
  if(reason==='removed'){game.supports=[];game.units=[];}if(reason==='replacement')next={state:{paused:false,winner:null},supports:[],units:[]};
  await audio.updateVehicles(next);assert.equal(audio.tracksVoices.size,0,reason);assert.equal(audio.active,0,reason);assert.ok(initial.every(s=>s.stopped&&s.disconnected),reason);
  if(reason==='pause'){game.state.paused=false;await audio.updateVehicles(game);assert.equal(audio.tracksVoices.size,2);assert.equal(audio.context.sources.length,4);}
 }
});

test('late decoding cannot resurrect an already stopped, removed or replaced loop',async()=>{
 for(const reason of ['parked','removed','muted','paused','restart']){
  const {audio,game,bradley}=scene();game.units=[];let resolve;audio.buffer=()=>new Promise(done=>resolve=done);
  const pending=audio.updateVehicles(game);assert.equal(audio.tracksVoices.size,1);
  if(reason==='parked')bradley.movementDirection=0;if(reason==='removed')game.supports=[];if(reason==='muted')audio.enabled=false;if(reason==='paused')game.state.paused=true;if(reason==='restart')audio.stopVehicleLoops();
  if(reason!=='restart')await audio.updateVehicles(game);resolve({name:'tracks_Bradley'});await pending;
  assert.equal(audio.tracksVoices.size,0,reason);assert.equal(audio.context.sources.length,0,reason);assert.equal(audio.active,0,reason);
 }
});

test('two pending generations sharing an ID cannot cancel or restart one another',async()=>{
 const {audio,game,bradley}=scene();game.units=[];const pending=[];audio.buffer=()=>new Promise(resolve=>pending.push(resolve));
 const first=audio.updateVehicles(game);const replacement={...bradley};game.supports=[replacement];const second=audio.updateVehicles(game);
 assert.equal(pending.length,2);pending[0]({name:'old'});await first;assert.equal(audio.tracksVoices.size,1);assert.equal(audio.context.sources.length,0);
 pending[1]({name:'new'});await second;assert.equal(audio.context.sources.length,1);assert.equal(audio.context.sources[0].buffer.name,'new');assert.equal(audio.tracksVoices.size,1);
});

test('stopping loops and restarting the battle never truncate independent gunfire tails',async()=>{
 const {audio,game}=scene();audio.buffers.set('AK',{name:'AK'});audio.buffers.set('menu',{name:'menu'});
 await audio.handle([{type:'shot',weapon:'AK'}]);const shot=audio.context.sources[0];await audio.updateVehicles(game);assert.equal(audio.active,3);
 audio.stopVehicleLoops();assert.equal(audio.tracksVoices.size,0);assert.equal(audio.active,1);assert.equal(shot.stopped,false);assert.equal(shot.disconnected,undefined);
 await audio.updateVehicles(game);assert.equal(audio.tracksVoices.size,2);await audio.handle([{type:'start'}]);assert.equal(audio.tracksVoices.size,0);assert.equal(shot.stopped,false);
});

test('original periodic loops are distinct PCM with a continuous, non-silent wrap and mixing headroom',()=>{
 const folder=new URL('../assets/audio/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',folder),'utf8')),hashes=new Set();
 for(const [vehicle,profile]of Object.entries(TRACKS_AUDIO)){
  const bytes=fs.readFileSync(new URL(profile.sample+'.wav',folder)),asset=manifest.assets[profile.sample],hash=crypto.createHash('sha256').update(bytes).digest('hex');
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.readUInt32LE(24),44100);assert.equal(bytes.readUInt16LE(34),16);assert.equal(bytes.readUInt16LE(22),1);
  assert.equal(asset.source.kind,'original-synthesis');assert.equal(asset.loop,true);assert.equal(asset.sha256,hash);assert.equal(manifest.vehicleLoops[vehicle].file,profile.sample+'.wav');hashes.add(hash);
  const n=(bytes.length-44)/2,sample=i=>bytes.readInt16LE(44+2*((i+n)%n))/32768;assert.equal(n/44100,asset.duration);assert.equal(sample(0),0);
  let peak=0,energy=0,maxStep=0;for(let i=0;i<n;i++){const x=sample(i);peak=Math.max(peak,Math.abs(x));energy+=x*x;maxStep=Math.max(maxStep,Math.abs(x-sample(i-1)));}
  assert.ok(peak>=.5&&peak<=.6);assert.ok(Math.sqrt(energy/n)>.08);assert.ok(Math.abs(sample(n-1)-sample(0))<.025,'no seam click');
  assert.ok(Math.abs((sample(0)-sample(n-1))-(sample(1)-sample(0)))<.01,'wrap derivative stays continuous');assert.ok(maxStep<.25);
  const tailEnergy=Array.from({length:4410},(_,i)=>sample(n-4410+i)**2).reduce((a,b)=>a+b)/4410;assert.ok(tailEnergy>.003,'the loop does not fade to an audible gap');
 }
 assert.equal(hashes.size,Object.keys(TRACKS_AUDIO).length);
});
