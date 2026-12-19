import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Game} from '../engine.js';
import {GameAudio,MATCH_CUES,resultCue} from '../audio.js';
import {MusicPlayer} from '../music.js';

const load=name=>fs.readFileSync(new URL('../assets/audio/'+name,import.meta.url));
const catalog=JSON.parse(load('manifest.json')),sources=JSON.parse(load('sources.json'));

function stage(){
 const audio=new GameAudio(),started=[];
 const node=()=>({gain:{value:1},pan:{value:0},connect(){},disconnect(){}});
 audio.context={currentTime:3,state:'running',createGain:node,createStereoPanner:node,
  createBufferSource:()=>({...node(),start(){started.push(this);},stop(at){this.stopAt=at;}})};
 audio.output={};
 for(const name of MATCH_CUES)audio.buffers.set(name,{duration:catalog.assets[name].duration,name});
 return {audio,started};
}

test('four composed signals ship as separate verified offline cues with a clean attack and release',()=>{
 const hashes=new Set();
 for(const name of MATCH_CUES){
  const item=catalog.assets[name],bytes=load(item.file);
  assert.deepEqual(sources.effects[name],catalog.effects[name]);
  assert.equal(item.source.generator,'tools/make-match-audio.py');
  assert.equal(item.sha256,createHash('sha256').update(bytes).digest('hex'));
  assert.equal(item.duration,(bytes.length-44)/88200);
  assert.ok(item.rms>=.145&&item.peak<.87);
  assert.equal(bytes.readInt16LE(44),0);assert.equal(bytes.readInt16LE(bytes.length-2),0);
  hashes.add(item.sha256);
 }
 assert.equal(hashes.size,4);
 assert.ok(catalog.assets.menu.duration<2.5);
 assert.ok(catalog.assets.defeat.duration>catalog.assets.victory.duration);
});

test('both sides, Monster defense, temporary spectator and neutral observer hear the correct outcome once',async()=>{
 for(const [team,winner,cue,mode] of [
  [0,0,'victory'],[1,0,'defeat'],[1,1,'victory'],[0,1,'defeat'],
  [1,'RIGHT','victory'],[1,'LEFT','defeat'],[0,-1,'ceasefire'],[1,'DRAW','ceasefire'],
  [-1,0,'ceasefire'],[-1,1,'ceasefire'],[0,0,'victory','Monster'],[0,1,'defeat','Monster'],
 ]){
  const g=new Game({mode:mode??'ArmorConflict',playerTeam:team,seed:293});
  const {audio,started}=stage();
  audio.updateVoices(g);await audio.handle(g.events.splice(0));
  assert.equal(audio.matchCue.name,'menu');
  audio.updateListener({x:-9999,z:20000,zoom:.1},{spectating:true});
  g.playerId=null;g.spectating=true;g.finish(winner);g.finish(1);
  assert.equal(g.events.filter(e=>e.type==='victory').length,1);
  audio.updateVoices(g);await audio.handle(g.events.splice(0));
  assert.equal(audio.matchCue.name,cue);assert.equal(audio.matchCue.gain.gain.value,1);
  assert.equal(started.length,2);
  assert.equal(started[0].stopAt,3.045);
  assert.equal(audio.spatialVoices.size,0);
 }
 assert.equal(resultCue(0,'0'),'victory');
 assert.equal(resultCue('draw',1),'ceasefire');
});

test('rapid restart cancels a stale decode, stops the old voice and respects effect mute',async()=>{
 const {audio,started}=stage(),buffer=audio.buffer.bind(audio);
 let finish;
 audio.buffer=name=>name==='defeat'?new Promise(resolve=>{finish=resolve;}):buffer(name);
 const delayed=audio.handle([{type:'victory',winner:0,playerTeam:1}]);
 await audio.handle([{type:'start'}]);finish({name:'defeat',duration:4});
 assert.deepEqual(await delayed,[false]);
 assert.equal(started.length,1);
 assert.equal(audio.matchCue.name,'menu');
 await audio.handle([{type:'victory',winner:1,playerTeam:1}]);started[0].onended();
 assert.equal(audio.matchCue.name,'victory');
 audio.setEffectsVolume(0);assert.equal(audio.matchCue,null);assert.equal(started[1].stopAt,3.045);
 await audio.handle([{type:'start'}]);assert.equal(started.length,2);
 audio.setEffectsVolume(.8);audio.enabled=false;
 await audio.handle([{type:'start'}]);assert.equal(started.length,2);
});

test('first click can wait for the unlocking context and the newest signal alone starts',async()=>{
 const {audio,started}=stage();
 let wake;
 audio.context.state='suspended';
 audio.resuming=new Promise(resolve=>{wake=resolve;});
 const first=audio.handle([{type:'start'}]);
 const next=audio.handle([{type:'victory',winner:0,playerTeam:0}]);
 audio.context.state='running';wake();
 assert.deepEqual(await first,[false]);assert.deepEqual(await next,[true]);
 assert.equal(started.length,1);assert.equal(audio.matchCue.name,'victory');
});

test('music level eases down and back without changing the track or stored slider value',()=>{
 const el={addEventListener(){},paused:false};
 const music=new MusicPlayer({volume:.53},{createAudio:()=>el});
 const first=el.volume,src=el.src;
 music.beginCue(2.34,100);
 music.updateCue(130);assert.ok(el.volume<first&&el.volume>first*.26);
 music.updateCue(200);assert.equal(el.volume,first*.26);
 music.setVolume(.71);assert.equal(el.volume,.71*music.track.normalizationGain*.26);
 music.updateCue(2400);assert.ok(el.volume>.71*music.track.normalizationGain*.26);
 music.updateCue(3100);
 assert.equal(el.volume,.71*music.track.normalizationGain);
 assert.equal(el.src,src);
 assert.equal(music.volume,.71);
 assert.equal(music._cue,null);
});
