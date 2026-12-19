import test from 'node:test';
import assert from 'node:assert/strict';
import {GameAudio,WEAPON_AUDIO,TRACKS_AUDIO,RELOAD_GAIN,RICOCHET_AUDIO,ABRAMS_PENETRATOR_FIRE_AUDIO,ABRAMS_PENETRATOR_IMPACT_AUDIO,IMPACT_EXPLOSION_GAIN,MISSILE_EXPLOSION_GAIN,BRADLEY_MISSILE_EXPLOSION_GAIN,NUCLEAR_EXPLOSION_GAIN,INCENDIARY_EXPLOSION_GAIN,THERMOBARIC_EXPLOSION_GAIN,THERMOBARIC_WAVE_GAIN} from '../audio.js';
import {Game} from '../engine.js';
import {spawnBullets} from '../ballistics.js';
import {MISSILE_RULES,updateTacticalSupport} from '../tactical-support.js';

function audioScene(){
 const sources=[],gains=[],pans=[],node=()=>({connections:[],connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;}});
 const audio=new GameAudio();audio.output={};audio.effectsOutput={gain:{value:.4}};audio.voiceOutput={gain:{value:.8}};
 audio.context={state:'running',currentTime:7,sources,gains,pans,
  createBufferSource(){const n={...node(),start(...args){this.args=args;},stop(){this.stopped=true;this.onended?.();}};sources.push(n);return n;},
  createGain(){const n={...node(),gain:{value:0}};gains.push(n);return n;},
  createStereoPanner(){const n={...node(),pan:{value:0}};pans.push(n);return n;},
 };
 for(const name of ['explosion',...Object.keys(WEAPON_AUDIO)])audio.buffers.set(name,{name});
 return audio;
}
const listener={x:900,z:400};
const close=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-10,`${value} != ${expected}`);

test('explosion gains distinguish incendiary, air-to-ground missile, Bradley missile, nuclear, main-gun and ordinary impacts',async()=>{
 const audio=audioScene(),events=[
  {type:'explosion',weapon:'AbramsCannon'},
  {type:'explosion',weapon:'BradleyCannon'},
  {type:'explosion',kind:'missile'},
  {type:'explosion',kind:'missile',weapon:'BradleyMissile'},
  {type:'explosion',kind:'nuke'},
  {type:'explosion',kind:'incendiary'},
  {type:'explosion'},
  {type:'explosion',kind:'grenade'},
  {type:'explosion',weapon:'A10_Rocket',kind:'a10'},
  {type:'explosion',kind:'armor'},
  {type:'explosion',kind:'tank'},
 ].map(e=>({...e,...listener}));
 assert.equal(IMPACT_EXPLOSION_GAIN,3.5);assert.equal(MISSILE_EXPLOSION_GAIN,28);assert.equal(BRADLEY_MISSILE_EXPLOSION_GAIN,7);assert.equal(NUCLEAR_EXPLOSION_GAIN,7);assert.equal(INCENDIARY_EXPLOSION_GAIN,4);
 assert.deepEqual(await audio.handle(events,listener),events.map(()=>true));
 assert.deepEqual(audio.context.gains.map(n=>n.gain.value),[3.5,3.5,28,7,7,4,1,1,1,1,1]);
 assert.equal(audio.playedShots,0);assert.equal(audio.active,events.length);assert.equal(new Set(audio.context.sources).size,events.length);
 assert.ok(audio.context.sources.every(s=>s.buffer===audio.buffers.get('explosion')));
 assert.ok(audio.context.pans.every(p=>p.connections[0]===audio.effectsOutput));
 assert.equal(audio.effectsOutput.gain.value,.4);assert.equal(audio.voiceOutput.gain.value,.8);
});

test('Su-25 rocket impacts use their higher gain while launch and other rocket reports stay distinct',async()=>{
 const audio=audioScene(),context=audio.context;
 const filter=()=>({frequency:{},Q:{},gain:{},connect(){}});
 context.createBiquadFilter=filter;
 const impact='Su25_RocketImpact';
 audio.buffers.set(impact,{name:impact});
 const events=[
  {type:'shot',weapon:'Su25_Rocket'},
  {type:'explosion',weapon:'Su25_Rocket',kind:'a10'},
  {type:'shot',weapon:'A10_Rocket'},
  {type:'explosion',weapon:'A10_Rocket',kind:'a10'},
  {type:'shot',weapon:'WZ10_Rocket',kind:'wz10-cover'},
  {type:'explosion',weapon:'WZ10_Rocket',kind:'wz10-cover'},
 ].map(event=>({...event,...listener}));
 assert.deepEqual(await audio.handle(events,listener),events.map(()=>true));
 assert.deepEqual(context.sources.map(source=>source.buffer.name),['Su25_Rocket',impact,'A10_Rocket','explosion','A10_Rocket','explosion']);
 assert.equal(context.pans[0].connections[0],audio.effectsOutput);
 assert.equal(context.pans[1].connections[0],context.pans[3].connections[0]);
 assert.equal(context.pans[1].connections[0].frequency.value,1520);
 assert.deepEqual(context.gains.map(node=>node.gain.value),[1.35,8.775,3.6,1,3.06,3.2]);
 assert.equal(audio.playedShots,3);
});

test('thermobaric onset and pressure wave have separate sound cues on the effects bus',async()=>{
 const audio=audioScene(),createSource=audio.context.createBufferSource.bind(audio.context);
 audio.context.createBufferSource=()=>Object.assign(createSource(),{playbackRate:{value:1}});
 const events=['thermobaric','thermobaricWave','incendiary'].map(kind=>({type:'explosion',kind,...listener}));
 events.push({type:'explosion',kind:'thermobaricWave',x:listener.x+2000,z:listener.z});
 assert.equal(THERMOBARIC_EXPLOSION_GAIN,9);assert.equal(THERMOBARIC_WAVE_GAIN,5.2);
 assert.deepEqual(await audio.handle(events,listener),[true,true,true,true]);
 const gains=audio.context.gains.map(n=>n.gain.value);
 assert.deepEqual(gains.slice(0,3),[THERMOBARIC_EXPLOSION_GAIN,THERMOBARIC_WAVE_GAIN,INCENDIARY_EXPLOSION_GAIN]);
 close(gains[3],5.2*(1-2000/2300));
 assert.deepEqual(audio.context.sources.map(n=>n.playbackRate.value),[.92,.68,1,.68]);
 assert.ok(audio.context.pans.every(n=>n.connections[0]===audio.effectsOutput));
});

test('detonations share toned effects buses while launch, metal and voice routes keep their mix',async()=>{
 const audio=audioScene(),context=audio.context,filters=[];
 context.createBiquadFilter=()=>{
  const filter={frequency:{},Q:{},gain:{},connections:[],connect(destination){this.connections.push(destination);}};
  filters.push(filter);
  return filter;
 };
 for(const cue of ['ztz100Intercept','armorRicochet','typhoonClusterSeparation','rafaleMissileLaunch'])audio.buffers.set(cue,{name:cue});
 const groups=[
  [{type:'explosion',weapon:'BMPTAutocannon'},{type:'explosion',weapon:'WZ10_Cannon'},
   {type:'explosion',kind:'a10'},{type:'explosion',kind:'typhoon'},{type:'pacificSmokeImpact'},{type:'ztz100Intercept'}],
  [{type:'explosion'},{type:'explosion',weapon:'AbramsCannon'},{type:'explosion',weapon:'BradleyCannon'},{type:'explosion',kind:'wz10-cover'}],
  [{type:'explosion',kind:'missile'},{type:'explosion',kind:'missile',weapon:'BradleyMissile'},
   {type:'explosion',kind:'missile',weapon:'WZ10_HeavyMissile'},{type:'explosion',kind:'rafaleMissile'},
   {type:'explosion',kind:'incendiary'},{type:'explosion',kind:'thermobaric'}],
  [{type:'explosion',kind:'nuke'},{type:'explosion',kind:'thermobaricWave'},{type:'explosion',kind:'hordeBoss'}],
 ];
 const exact=[{type:'pacificSmokeLaunch'},{type:'typhoonClusterBurst'},
  {type:'missileLaunch',kind:'rafaleMissile'},{type:'armorRicochet'},{type:'shot',weapon:'AbramsCannon'}];
 const events=[...groups.flat(),...exact].map(event=>({...event,...listener}));
 audio.updateListener({...listener,zoom:1},{spectating:true});
 assert.deepEqual(await audio.handle(events),events.map(()=>true));
 assert.equal(filters.length,8);
 let voice=0;
 for(const [index,group] of groups.entries()){
  const [lowpass,body]=filters.slice(index*2,index*2+2);
  assert.equal(lowpass.type,'lowpass');
  assert.equal(lowpass.frequency.value,[1520,1120,880,660][index]);
  assert.equal(lowpass.connections[0],body);
  assert.equal(body.type,'peaking');
  assert.ok(body.frequency.value<=190&&body.gain.value>0);
  assert.equal(body.connections[0],audio.effectsOutput);
  for(const _ of group)assert.equal(context.pans[voice++].connections[0],lowpass);
 }
 for(const _ of exact)assert.equal(context.pans[voice++].connections[0],audio.effectsOutput);
 const original=context.gains[0].gain.value;
 audio.updateListener({x:listener.x-950,z:listener.z,zoom:1},{spectating:true});
 close(context.gains[0].gain.value,original*.5);
 assert.equal(context.pans[0].pan.value,.8);
 audio.setEffectsVolume(.15);
 assert.equal(audio.effectsOutput.gain.value,.15);
 assert.equal(audio.voiceOutput.gain.value,.8);
 context.sources[0].onended();
 assert.equal(filters[0].connections[0],filters[1]);
});

test('impact amplification preserves spatial falloff and does not amplify main-gun muzzle shots',async()=>{
 const audio=audioScene(),events=[
  {type:'explosion',weapon:'AbramsCannon',x:listener.x+950,z:listener.z},
  {type:'explosion',kind:'missile',x:listener.x+3800,z:listener.z},
  {type:'shot',weapon:'AbramsCannon',kind:'missile',...listener},
  {type:'shot',weapon:'BradleyCannon',...listener},
 ];
 assert.deepEqual(await audio.handle(events,listener),[true,true,true,true]);
 const values=audio.context.gains.map(n=>n.gain.value);close(values[0],.5*3.5);close(values[1],.055*28);
 assert.deepEqual(values.slice(2),[3.8025,4.8608625]);assert.equal(audio.playedShots,2);
 assert.deepEqual(audio.context.pans.map(p=>p.pan.value),[.8,.8,0,0]);
 audio.context.sources[0].onended();assert.equal(audio.active,3);assert.equal(audio.context.sources[1].stopped,undefined);
});

test('a real Abrams ricochet plays one cached metal strike with effects volume, attenuation, and mute',async()=>{
 const g=new Game({mode:'Battle',leftFaction:'Russia',rightFaction:'US',playerTeam:-1,seed:173});
 g.units=[];g.covers=[];g.vehicles=[];g.events=[];
 const cannon=g.spawnUnit(0,{kind:'tank',x:600,z:400}).cannon;
 const abrams=g.spawnUnit(1,{kind:'tank',x:1500,z:400});
 g.random=()=>.05;
 spawnBullets(g,cannon,'AbramsCannon',abrams,0,0);
 g.updateBullets(1);
 const hit=g.events.find(e=>e.type==='armorRicochet');
 assert.ok(hit);
 assert.ok(g.events.some(e=>e.type==='bulletImpact'&&e.ricochet));
 assert.ok(!g.events.some(e=>e.type==='explosion'));

 const audio=audioScene();
 let builds=0;
 audio.context.sampleRate=48000;
 audio.context.createBuffer=(channels,length,sampleRate)=>{
  builds++;
  assert.equal(channels,1);
  const data=new Float32Array(length);
  return {duration:length/sampleRate,getChannelData:()=>data};
 };
 assert.deepEqual(await audio.handle(g.events,listener),[true]);
 assert.equal(audio.context.sources.length,1);
 assert.equal(audio.playedShots,0);
 const [source]=audio.context.sources,data=source.buffer.getChannelData(0);
 assert.equal(source.buffer,audio.buffers.get('armorRicochet'));
 assert.equal(source.buffer.duration,RICOCHET_AUDIO.duration);
 assert.ok(data.every(Number.isFinite));
 const peak=Math.max(...data.map(Math.abs));
 assert.ok(peak>.35&&peak<.86,peak);
 assert.ok(data.slice(1000,4300).some(n=>Math.abs(n)>.1));
 assert.ok(Math.abs(data.at(-1))<.001);
 close(audio.context.gains[0].gain.value,RICOCHET_AUDIO.gain*(1-Math.abs(hit.x-listener.x)/RICOCHET_AUDIO.audibleRange));
 close(audio.context.pans[0].pan.value,(hit.x-listener.x)/1000);
 assert.equal(audio.context.pans[0].connections[0],audio.effectsOutput);
 audio.setEffectsVolume(0);
 assert.equal(audio.effectsOutput.gain.value,0);
 assert.equal(audio.voiceOutput.gain.value,.8);
 assert.deepEqual(await audio.handle([hit],listener),[true]);
 assert.equal(audio.context.sources[1].buffer,source.buffer);
 assert.equal(builds,1);
 audio.enabled=false;
 assert.deepEqual(await audio.handle([hit],listener),[false]);
 assert.equal(audio.context.sources.length,2);
});

test('Abrams penetrator fires a separate report and every armored contact owns a spatial metal voice',async()=>{
 const game=new Game({mode:'Battle',leftFaction:'US',rightFaction:'Europe',playerTeam:-1,seed:1881});
 game.units=[];game.covers=[];game.vehicles=[];game.supports=[];game.random=()=>.5;
 const cannon=game.spawnUnit(0,{kind:'tank',x:600,z:570}).cannon;
 const tank=game.spawnUnit(1,{kind:'tank',x:1200,z:570});
 const infantry=game.spawnUnit(1,{x:1550,z:570,weapon:'AK'});
 game.state.support.points[1]=160;assert.ok(game.requestSupport(1,'armor',{x:1900,z:570}).ok);
 const armor=game.supports[0];Object.assign(armor,{x:1900,z:570});
 game.events=[];
 for(let i=0;i<4;i++){
  cannon.cooldown=0;game.bullets=[];assert.ok(game.fire(cannon,tank));
 }
 const shots=game.events.filter(e=>e.type==='shot');
 assert.deepEqual(shots.map(e=>!!e.penetrating),[false,false,false,true]);
 game.updateBullets(.32);
 const impacts=game.events.filter(e=>e.type==='penetratorImpact');
 assert.deepEqual(impacts.map(e=>e.targetId),[tank.id,armor.id]);
 assert.ok(game.events.some(e=>e.type==='bulletImpact'&&e.targetId===infantry.id));

 const audio=audioScene(),buffers=[];
 audio.context.sampleRate=48000;
 audio.context.createBuffer=(channels,length,sampleRate)=>{
  assert.equal(channels,1);
  const data=new Float32Array(length),buffer={duration:length/sampleRate,getChannelData:()=>data};
  buffers.push(buffer);return buffer;
 };
 audio.updateListener({x:900,z:570,zoom:1},{spectating:true});
 assert.deepEqual(await audio.handle([...shots,...impacts,{type:'penetratorImpact',armored:false,x:infantry.x,z:infantry.z}]),[true,true,true,true,true,true]);
 const {sources,gains,pans}=audio.context;
 const launch=ABRAMS_PENETRATOR_FIRE_AUDIO,impact=ABRAMS_PENETRATOR_IMPACT_AUDIO;
 const ordinary=audio.buffers.get('AbramsCannon');
 assert.ok(sources.slice(0,3).every(s=>s.buffer===ordinary));
 assert.deepEqual(sources.slice(3).map(s=>s.buffer),[buffers[0],buffers[1],buffers[1]]);
 assert.equal(audio.buffers.get(launch.sample),buffers[0]);
 assert.equal(audio.buffers.get(impact.sample),buffers[1]);
 assert.equal(audio.playedShots,4);
 for(const [source,profile] of [[sources[3],launch],[sources[4],impact],[sources[5],impact]]){
  assert.equal(source.args[2],profile.duration);
  const samples=source.buffer.getChannelData(0);
  assert.ok(samples.every(Number.isFinite));
  const peak=samples.reduce((max,n)=>Math.max(max,Math.abs(n)),0);
  assert.ok(peak>.4&&peak<.9,peak);
  assert.ok(Math.abs(samples.at(-1))<.001);
 }
 close(gains[3].gain.value,(1-300/launch.audibleRange)*launch.gain);
 close(gains[4].gain.value,(1-(impacts[0].x-900)/impact.audibleRange)*impact.gain);
 assert.ok(gains[4].gain.value>gains[5].gain.value);
 audio.updateListener({x:1500,z:570,zoom:1},{spectating:true});
 assert.ok(pans[4].pan.value<0&&pans[5].pan.value>0);
 assert.equal(sources.length,6);
 assert.ok(pans.every(node=>node.connections[0]===audio.effectsOutput));
 audio.setEffectsVolume(.2);
 assert.equal(audio.effectsOutput.gain.value,.2);assert.equal(audio.voiceOutput.gain.value,.8);
 for(const source of sources)source.onended();
 assert.equal(audio.spatialVoices.size,0);assert.equal(audio.active,0);
 assert.equal(buffers.length,2);
});

test('A-10 gun and rocket gains remain independent of the jet engine volume',async()=>{
 const audio=audioScene(),weapons=['A10_GAU8','A10_Rocket','AK','AbramsCoax','AbramsRemote','BradleyHMG'];
 await audio.handle(weapons.map(weapon=>({type:'shot',weapon,...listener})),listener);
 assert.deepEqual(audio.context.gains.map(n=>n.gain.value),[2.1375,3.6,.42,1.816875,.62475*1.65,.994914375*1.55]);
 close(WEAPON_AUDIO.A10_GAU8.gain/1.425,1.5);close(WEAPON_AUDIO.A10_Rocket.gain/2.4,1.5);
 assert.deepEqual([TRACKS_AUDIO.Bradley.gain,TRACKS_AUDIO.Abrams.gain,TRACKS_AUDIO.A10.gain],[.36,.46,2.08]);assert.equal(RELOAD_GAIN,.425);
 assert.equal(audio.context.sources.length,weapons.length);assert.equal(audio.playedShots,weapons.length);
});

test('real shell, air support and Bradley missile arrivals select the respective impact voice gains',async()=>{
 const events=[];
 for(const weapon of ['AbramsCannon','BradleyCannon']){
  const game=new Game({mode:'Battle',playerTeam:0,seed:131});game.covers=[];game.vehicles=[];game.bullets=[];game.random=()=>.5;
  const shooter=game.player;shooter.x=500;shooter.z=400;shooter.h=0;game.units=[shooter];
  const target=game.spawnUnit(1,{x:1000,z:400});target.hp=target.maxHp=10000;game.events=[];
  spawnBullets(game,shooter,weapon,target,0,0);assert.equal(game.events.filter(e=>e.type==='explosion').length,0);
  game.updateBullets(1);const blasts=game.events.filter(e=>e.type==='explosion');assert.equal(blasts.length,1);assert.equal(blasts[0].weapon,weapon);events.push(blasts[0]);
 }
 const game=new Game({mode:'Battle',playerTeam:0,seed:131});game.units=[];game.covers=[];game.vehicles=[];game.events=[];game.state.support.points[0]=80;
 assert.equal(game.requestSupport(0,'missile',listener).ok,true);updateTacticalSupport(game,MISSILE_RULES.WARNING_SECONDS+.1);assert.equal(game.events.filter(e=>e.type==='explosion').length,0);
 updateTacticalSupport(game,MISSILE_RULES.FLIGHT_SECONDS-.1);const blasts=game.events.filter(e=>e.type==='explosion');assert.equal(blasts.length,1);assert.equal(blasts[0].kind,'missile');assert.equal(blasts[0].weapon,undefined);events.push(blasts[0]);
 game.events=[];game.state.support.points[0]=160;
 assert.equal(game.requestSupport(0,'armor',listener).ok,true);
 const car=game.supports.find(s=>s.kind==='armor');Object.assign(car,{x:car.centerX,phase:'holding',stopRemaining:0});car.cannon.cooldown=Infinity;
 const enemy=game.spawnUnit(1,{x:car.x+700,z:car.z});enemy.hp=enemy.maxHp=10000;
 updateTacticalSupport(game,3);
 const retreatBlasts=game.events.filter(e=>e.type==='explosion');assert.equal(retreatBlasts.length,2);
 assert.ok(retreatBlasts.every(e=>e.kind==='missile'&&e.weapon==='BradleyMissile'));events.push(...retreatBlasts);
 const audio=audioScene();await audio.handle(events.map(e=>({...e,...listener})),listener);assert.deepEqual(audio.context.gains.map(n=>n.gain.value),[3.5,3.5,28,7,7]);
});

test('each real incendiary impact doubles its v1.45 explosion gain at the same listener position',async()=>{
 const game=new Game({mode:'Battle',playerTeam:0,seed:145});game.units=[];game.covers=[];game.vehicles=[];game.state.support.points[0]=1000;
 const areas=[listener,{x:listener.x+650,z:listener.z},{x:listener.x+1300,z:listener.z}];
 assert.equal(game.requestSupport(0,'incendiary',{areas}).ok,true);
 const support=game.supports.find(s=>s.kind==='incendiary');updateTacticalSupport(game,support.areas.at(-1).impactAt+.01);
 const impacts=game.events.filter(e=>e.type==='explosion'&&e.kind==='incendiary');assert.equal(impacts.length,6);
 const audio=audioScene();
 for(const impact of impacts){
  const gainIndex=audio.context.gains.length;
  await audio.handle([impact,{...impact,kind:'grenade'}],listener);
  const [incendiary,ordinary]=audio.context.gains.slice(gainIndex).map(node=>node.gain.value);
  assert.equal(incendiary,ordinary*2*2);
 }
});

test('muting and suspended audio still suppress impact and A-10 voices',async()=>{
 for(const reason of ['muted','suspended']){
  const audio=audioScene();if(reason==='muted')audio.enabled=false;else audio.context.state='suspended';
  assert.deepEqual(await audio.handle([{type:'explosion',kind:'missile',...listener},{type:'shot',weapon:'A10_GAU8',...listener}],listener),[false,false]);
  assert.equal(audio.context.sources.length,0);assert.equal(audio.active,0);assert.equal(audio.playedShots,0);
 }
});
