import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {GameAudio,RELOAD_AUDIO,WEAPON_AUDIO,reloadSequence} from '../audio.js';
import {Game} from '../engine.js';

const folder=new URL('../assets/audio/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',folder),'utf8'));
function context(){
 const sources=[],node=()=>({connect(){},disconnect(){this.disconnected=true;}});
 return {state:'running',currentTime:300,sources,createGain:()=>({...node(),gain:{value:0}}),createStereoPanner:()=>({...node(),pan:{value:0}}),
  createBufferSource(){const s={...node(),started:false,stopped:false,start(...args){this.args=args;this.started=true;},stop(){this.stopped=true;this.onended?.();}};sources.push(s);return s;}};
}
function fixture(weapon='AK',duration=2.6){
 const audio=new GameAudio();audio.context=context();audio.output={};
 for(const name of ['menu','hit'])audio.buffers.set(name,{name});
 for(const p of Object.values(RELOAD_AUDIO))for(const cue of [...p.sequence,...p.coverSequence||[]])audio.buffers.set(cue.sample,{name:cue.sample});
 const unit={id:9,weapon,hp:200,state:'reload',reloadTime:duration,x:1000,z:570},game={units:[unit],supports:[],state:{paused:false,winner:null}};
 return {audio,unit,game,duration};
}

test('all thirteen firearm reload profiles match the documented original normal and cover frame tables',()=>{
 assert.equal(Object.keys(manifest.reloads).length,13);
 for(const [weapon,documented]of Object.entries(manifest.reloads)){
  const profile=RELOAD_AUDIO[weapon];assert.equal(documented.sourceKind,'legacy-swf');assert.ok(documented.mappingEvidence.length>60);
  assert.deepEqual(profile.sequence,documented.sequence,weapon);
  if(profile.coverSequence)assert.deepEqual(profile.coverSequence,documented.coverSequence,weapon+' in cover');
 }
 assert.equal(manifest.reloadSource.sha256,'60966a039940649a400d1c3c3fea30aacd0c0eb6eff6b6ee6fbcc29ba4f502ed');assert.equal(manifest.reloadSource.runtimeDependency,false);
 const expected={AK:['ak_out','ak_put','ak_slide'],VAL:['val_out','val_put','val_slide'],Varlet:['open','input','click','ak_slide'],DoubleBarrel:['toz_reload1','toz_reload2','toz_reload2','toz_reload3'],PK:['open','input','w1300_open','shell','w1300_close','empty']};
 for(const [weapon,cues]of Object.entries(expected))assert.deepEqual(RELOAD_AUDIO[weapon].sequence.map(c=>c.cue),cues);
 assert.deepEqual(RELOAD_AUDIO.M240.sequence,RELOAD_AUDIO.PK.sequence);assert.deepEqual(RELOAD_AUDIO.Gatling.sequence,RELOAD_AUDIO.PK.sequence);
});

test('seventeen verified original reload cues replace the five synthesized mechanisms without pitch or filter processing',()=>{
 const cues=manifest.files.filter(name=>name.startsWith('legacy_reload_'));assert.equal(cues.length,17);
 for(const file of cues){
  const name=file.slice(0,-4),asset=manifest.assets[name],source=asset.source,bytes=fs.readFileSync(new URL(file,folder));
  assert.equal(source.kind,'legacy-swf-reload');assert.ok(Number.isInteger(source.characterId));assert.equal(source.sourceSWFSHA256,manifest.reloadSource.sha256);
  assert.equal(source.processing.pitchChange,false);assert.equal(source.processing.filter,false);assert.equal(source.processing.timeStretch,false);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),asset.sha256);
 }
 for(const name of ['single','break','magazine','belt','drum'])assert.equal(fs.existsSync(new URL('reload_'+name+'.wav',folder)),false);
});

test('Uboyneg plays one original loading cue per missing round, including the doubled Fascist magazine',()=>{
 for(const missing of [1,2,6,12]){
  const cues=reloadSequence({weapon:'Uboyneg',ammo:12-missing,capacity:12});assert.equal(cues.length,missing);assert.ok(cues.every(c=>c.sample==='legacy_reload_w1300'&&c.phase>0&&c.phase<1));
  assert.ok(cues.every((c,i)=>i===0||c.phase>cues[i-1].phase));
 }
 const empty=reloadSequence({weapon:'Uboyneg',ammo:0,capacity:6}),cover=reloadSequence({weapon:'Uboyneg',ammo:0,capacity:6,covering:true});
 assert.deepEqual(empty.map(c=>c.phase),[18,40,63,86,109,132].map(frame=>frame/147));
 assert.deepEqual(cover.map(c=>c.phase),[14,34,54,74,94,114].map(frame=>frame/133));
});

test('actual reload events carry the faster duration and original missing-ammunition metadata',async()=>{
 for(const faction of ['Normal','Fascist']){
  const g=new Game({mode:'Battle',playerTeam:0,leftFaction:faction,rightFaction:'Stalker',seed:1144},{legacyFactions:true}),u=g.player;
  g.equip(u,'Uboyneg');u.ammo=2;u.action=null;u.reloadTime=0;g.events=[];assert.equal(g.requestReload(u),true);
  const event=g.events.find(e=>e.type==='reload');assert.equal(event.ammo,2);assert.equal(event.capacity,u.magSize);assert.equal(event.covering,false);
  assert.equal(reloadSequence(event).length,u.magSize-2);
  assert.equal(event.duration,2.2/(1.5*(faction==='Fascist'?1.5:1)));assert.equal(event.duration,u.reloadDuration);
 }
});

test('reload sound advances only with simulation progress and full legacy cues survive accelerated actions',async()=>{
 const {audio,unit,game}=fixture('AK',2.6);await audio.handle([{type:'reload',weapon:'AK',unitId:9,duration:2.6}]);
 await audio.updateReloads(game);audio.context.currentTime+=60;await audio.updateReloads(game);assert.equal(audio.context.sources.length,0,'elapsed wall time alone never fires a future click');
 unit.reloadTime=2.6*.85;await audio.updateReloads(game);assert.equal(audio.context.sources.length,1);assert.equal(audio.context.sources[0].buffer.name,'legacy_reload_ak_out');
 unit.reloadTime=2.6*.2;await audio.updateReloads(game);assert.equal(audio.context.sources.length,3);assert.deepEqual(audio.context.sources.map(s=>s.buffer.name),['legacy_reload_ak_out','legacy_reload_ak_put','legacy_reload_ak_slide']);
 assert.ok(audio.context.sources.every(s=>s.args.length===2&&s.args[1]===0),'no fixed-length slices or pitch changes');
});

test('pause cancels pending and active cue voices without advancing the original sequence; resume continues at the next cue',async()=>{
 const {audio,unit,game}=fixture();await audio.handle([{type:'reload',weapon:'AK',unitId:9,duration:2.6}]);unit.reloadTime=2.2;await audio.updateReloads(game);const first=audio.context.sources[0];
 game.state.paused=true;await audio.updateReloads(game);assert.equal(first.stopped,true);assert.equal(audio.active,0);const next=audio.reloadActions.get(9).next;
 audio.context.currentTime+=100;await audio.updateReloads(game);assert.equal(audio.reloadActions.get(9).next,next);assert.equal(audio.context.sources.length,1);
 game.state.paused=false;unit.reloadTime=1.1;await audio.updateReloads(game);assert.equal(audio.context.sources.length,2);assert.equal(audio.context.sources[1].buffer.name,'legacy_reload_ak_put');
});

test('down, death, gun changes, resupply, restart, mute and victory cancel reload work and playing voices',async()=>{
 for(const reason of ['down','death','weaponChange','resupply','start','mute','victory']){
  const {audio,unit,game}=fixture();await audio.handle([{type:'reload',weapon:'AK',unitId:9,duration:2.6}]);unit.reloadTime=2.2;await audio.updateReloads(game);const source=audio.context.sources[0];
  if(reason==='mute'){audio.enabled=false;await audio.updateReloads(game);}else if(reason==='victory'){game.state.winner=0;await audio.updateReloads(game);}else await audio.handle([{type:reason,unitId:9}]);
  assert.equal(source.stopped,true,reason);assert.equal(audio.reloadActions.size,0,reason);assert.equal(audio.reloadVoices.size,0,reason);assert.equal(audio.active,['start','down'].includes(reason)?1:0,reason);
 }
});

test('a decoding cue cannot start after the soldier is downed or the game is replaced',async()=>{
 for(const reason of ['down','replacement']){
  const {audio,unit,game}=fixture();let finish;audio.buffers.clear();audio.buffer=()=>new Promise(resolve=>finish=resolve);
  await audio.handle([{type:'reload',weapon:'AK',unitId:9,duration:2.6}]);unit.reloadTime=2.2;const pending=audio.updateReloads(game);
  if(reason==='down'){unit.state='wounded';await audio.updateReloads(game);}else await audio.updateReloads({units:[],state:{paused:false,winner:null}});
  finish({name:'legacy_reload_ak_out'});assert.deepEqual(await pending,[false]);assert.equal(audio.context.sources.length,0);assert.equal(audio.reloadActions.size,0);
 }
});

test('the last cue keeps its cancellation epoch while decoding even when the reload has already completed',async()=>{
 const {audio,unit,game}=fixture();let finish;const decoded=new Promise(resolve=>finish=resolve);audio.buffers.clear();audio.buffer=()=>decoded;
 await audio.handle([{type:'reload',weapon:'AK',unitId:9,duration:2.6}]);unit.reloadTime=0;const pending=audio.updateReloads(game);
 assert.equal(audio.reloadActions.get(9).pending,3);game.state.paused=true;await audio.updateReloads(game);finish({name:'delayed legacy cue'});
 assert.deepEqual(await pending,[false,false,false]);assert.equal(audio.context.sources.length,0);assert.equal(audio.active,0);
});

test('two A-10 aircraft own separate moving jet loops and their cannon and rocket shots own independent reports',async()=>{
 const {audio,game}=fixture();audio.reloadActions.clear();
 const planes=[{id:'air1',active:true,visible:true,x:900,z:420},{id:'air2',active:true,visible:true,x:1100,z:700}],support={kind:'a10',planes};game.supports=[support];
 for(const name of ['A10_Engine','A10_GAU8','A10_Rocket'])audio.buffers.set(name,{name});
 await audio.updateVehicles(game,{x:1000,z:570});assert.equal(audio.tracksVoices.size,2);assert.ok(audio.context.sources.every(s=>s.loop));
 for(let i=0;i<10;i++)await audio.updateVehicles(game);assert.equal(audio.context.sources.length,2);
 const sounds=await audio.handle([{type:'shot',weapon:'A10_GAU8',x:1000,z:570},{type:'shot',weapon:'A10_Rocket',x:1000,z:570}]);assert.deepEqual(sounds,[true,true]);
 assert.equal(audio.playedShots,2);assert.notEqual(audio.context.sources[2].buffer,audio.context.sources[3].buffer);assert.equal(WEAPON_AUDIO.A10_GAU8.sample,'A10_GAU8');
 planes[0].active=planes[0].visible=false;await audio.updateVehicles(game);assert.equal(audio.tracksVoices.size,1);
 game.state.paused=true;await audio.updateVehicles(game);assert.equal(audio.tracksVoices.size,0);assert.equal(audio.context.sources[2].stopped,false,'jet loop cleanup leaves cannon tails independent');
});
