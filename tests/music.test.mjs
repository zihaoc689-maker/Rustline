import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {MUSIC_TRACKS,MUSIC_TARGET_LUFS,MusicPlayer,DEFAULT_MUSIC_VOLUME} from '../music.js';

class FakeAudio{
 constructor(){this.paused=true;this.events=new Map();this.playCalls=0;this.pauseCalls=0;this.loadCalls=0;this.src='';this.pending=[];}
 addEventListener(name,handler){this.events.set(name,handler);}
 removeEventListener(name,handler){if(this.events.get(name)===handler)this.events.delete(name);}
 play(){this.playCalls++;const pending=this.pending.shift();if(pending)return pending();this.paused=false;this.events.get('playing')?.();return Promise.resolve();}
 pause(){this.pauseCalls++;this.paused=true;this.events.get('pause')?.();}
 load(){this.loadCalls++;}
 removeAttribute(name){if(name==='src')this.src='';}
}
function setup(options={}){let created=0;const element=new FakeAudio(),changes=[];const player=new MusicPlayer({...options,onChange:s=>changes.push(s)},{createAudio:()=>{created++;return element;}});return {player,element,changes,created:()=>created};}
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};

test('all seven music tracks are original user-supplied Ogg copies with distinct hashes and stable local paths',()=>{
 const folder=new URL('../assets/music/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',folder),'utf8'));
 assert.equal(MUSIC_TRACKS.length,7);assert.equal(manifest.tracks.length,7);assert.equal(manifest.source,'user-provided');assert.equal(manifest.singleTrackLoop,true);assert.equal(manifest.defaultVolume,DEFAULT_MUSIC_VOLUME);
 const hashes=new Set();let total=0;
 assert.equal(manifest.loudnessNormalization.targetLufs,MUSIC_TARGET_LUFS);
 for(const track of MUSIC_TRACKS){const entry=manifest.tracks.find(t=>t.id===track.id);assert.ok(entry);assert.equal(entry.title,track.title);assert.equal(entry.artist,track.artist);assert.equal(entry.integratedLufs,track.integratedLufs);assert.match(track.file,/^\.\/assets\/music\/[a-z-]+\.ogg$/);const bytes=fs.readFileSync(new URL(entry.file,folder));assert.equal(bytes.toString('ascii',0,4),'OggS');assert.equal(bytes.length,entry.bytes);const sha=crypto.createHash('sha256').update(bytes).digest('hex');assert.equal(sha,entry.sha256);assert.match(entry.sourceName,/\.ogg$/);hashes.add(sha);total+=bytes.length;}
 assert.equal(hashes.size,7);assert.equal(total,manifest.totalBytes);assert.deepEqual(fs.readdirSync(folder).sort(),['manifest.json',...manifest.tracks.map(t=>t.file)].sort());
});

test('one streaming element waits for a gesture, loops the selected song, and never follows the game pause state',async()=>{
 const {player,element,created}=setup();assert.equal(created(),1);assert.equal(player.trackId,'killing-machine');assert.equal(player.volume,.35);assert.equal(element.loop,true);assert.equal(element.preload,'metadata');assert.equal(element.autoplay,false);assert.equal(element.playCalls,0);assert.equal(player.status,'locked');
 assert.equal(await player.unlock(),true);assert.equal(player.state.playing,true);assert.equal(player.status,'playing');
 // A native loop retains its source and track selection. No ended handler can
 // switch songs, and simulation pauses do not control the media element.
 const source=element.src;assert.equal(element.events.has('ended'),false);assert.equal(element.loop,true);assert.equal(element.src,source);assert.equal(created(),1);assert.equal(element.pauseCalls,0);
});

test('track changes and wraparound reuse the same element, stop the old source and retain volume',async()=>{
 const {player,element,created}=setup({volume:.27});await player.unlock();const original=element.src;
 assert.equal(await player.selectTrack('new-dawn'),true);assert.notEqual(element.src,original);assert.equal(element.pauseCalls,1);assert.equal(element.loadCalls,1);assert.equal(player.trackId,'new-dawn');assert.equal(element.volume,.27*player.track.normalizationGain);assert.equal(player.state.volume,.27);assert.equal(element.loop,true);assert.equal(created(),1);
 element.events.get('pause')();assert.equal(player.status,'playing','a queued old pause event cannot mark the new playing source paused');
 await player.selectTrack('killing-machine');await player.previous();assert.equal(player.trackId,'the-meet');await player.next();assert.equal(player.trackId,'killing-machine');assert.equal(created(),1);
 const before=element.src,plays=element.playCalls;assert.equal(await player.selectTrack('../bad.ogg'),false);assert.equal(element.src,before);assert.equal(element.playCalls,plays);
});

test('selecting before unlock loads only the current track without autoplay and restores valid preferences',async()=>{
 const {player,element}=setup({trackId:'rose-at-eclipse',volume:.63,muted:true});assert.equal(player.trackId,'rose-at-eclipse');assert.equal(element.volume,.63*player.track.normalizationGain);assert.equal(element.muted,true);
 await player.selectTrack('sad-robot');assert.equal(player.trackId,'sad-robot');assert.equal(element.playCalls,0);assert.equal(player.status,'locked');await player.unlock();assert.equal(element.playCalls,1);assert.equal(player.trackId,'sad-robot');assert.equal(element.muted,true);
 assert.equal(setup({trackId:'missing'}).player.trackId,MUSIC_TRACKS[0].id);
});

test('volume is bounded independently from SFX and global mute retains the chosen volume and position',async()=>{
 const {player,element}=setup({volume:.4});await player.unlock();element.currentTime=12;
 player.setVolume(2);assert.equal(player.volume,1);assert.equal(element.volume,player.track.normalizationGain);player.setVolume(-1);assert.equal(player.volume,0);assert.equal(element.volume,0);player.setVolume('invalid');assert.equal(player.volume,.35);player.setVolume('.24');
 const plays=element.playCalls;player.setMuted(true);assert.equal(element.muted,true);assert.equal(player.volume,.24);assert.equal(element.currentTime,12);assert.equal(element.paused,false);player.setMuted(false);assert.equal(element.muted,false);assert.equal(element.volume,.24*player.track.normalizationGain);assert.equal(element.playCalls,plays);assert.equal(element.currentTime,12);
});

test('each measured track plays at the same loudness at a fixed slider setting',async()=>{
 const slider=.42,{player,element}=setup({volume:slider});
 const expected=MUSIC_TARGET_LUFS+20*Math.log10(slider);
 for(const track of MUSIC_TRACKS){
  assert.equal(await player.selectTrack(track.id),true);
  assert.equal(player.volume,slider);
  assert.ok(track.normalizationGain>0&&track.normalizationGain<=1);
  const measured=track.integratedLufs+20*Math.log10(element.volume);
  assert.ok(Math.abs(measured-expected)<.01);
 }
});

test('autoplay rejection is observed and a later user gesture recovers without creating another player',async()=>{
 const {player,element,created}=setup();element.pending.push(()=>Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'})));
 assert.equal(await player.unlock(),false);assert.equal(player.status,'blocked');assert.ok(player.error.length>0);assert.equal(await player.unlock(),true);assert.equal(player.status,'playing');assert.equal(player.error,'');assert.equal(created(),1);
 element.error={code:4};element.events.get('error')();assert.equal(player.status,'error');assert.ok(player.error.includes('切换'));await player.selectTrack('new-dawn');assert.equal(player.error,'');assert.equal(player.status,'playing');
});

test('duplicate unlock calls share one play request, while obsolete rejections cannot overwrite a new song',async()=>{
 const {player,element}=setup();const old=deferred();element.pending.push(()=>old.promise);const first=player.unlock(),duplicate=player.unlock();assert.equal(element.playCalls,1);
 assert.equal(await player.selectTrack('new-dawn'),true);assert.equal(player.status,'playing');assert.equal(player.trackId,'new-dawn');old.reject(Object.assign(new Error('old source interrupted'),{name:'AbortError'}));assert.equal(await first,false);assert.equal(await duplicate,false);assert.equal(player.status,'playing');assert.equal(player.trackId,'new-dawn');assert.equal(player.error,'');
});

test('late completion after disposal stays silent and all media event listeners are released',async()=>{
 const {player,element,changes}=setup();const pending=deferred();element.pending.push(()=>pending.promise);const started=player.unlock();player.dispose();const events=changes.length;pending.resolve();assert.equal(await started,false);assert.equal(element.events.size,0);assert.equal(element.src,'');assert.equal(element.paused,true);assert.equal(changes.length,events);assert.equal(await player.unlock(),false);assert.equal(await player.next(),false);player.dispose();
});
