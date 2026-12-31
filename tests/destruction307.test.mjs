import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {isBuilding,sceneOptions,SCENE_OPTIONS} from '../scene-plan.js';
import {SceneAudio} from '../scene-audio.js';
import {buildCollapseSound,COLLAPSE_SECONDS} from '../collapse-audio.js';
import {fragmentsFor,shardFlight} from '../collapse-motion.js';
import {drawNuclearBlast,nuclearVisualPhase} from '../nuclear-art.js';
import {updateNuclearStrike} from '../nuclear-support.js';
import {allowsTacticalSupport} from '../game-modes.js';
import {supportAccount} from '../tactical-support.js';

const config={mode:'ArmorConflict',map:10,playerTeam:0,seed:307};
function collapse(g){
 const b=g.covers.find(o=>o.terrainSolid&&isBuilding(o));
 g.damageCover(b,1e6,null,'bullet',{x:b.x-.15*b.w,z:b.z,h:15});
 return g.scene.collapses.at(-1);
}

test('fresh profiles and restore defaults enable collapses, explicit choices and training survive',()=>{
 assert.equal(SCENE_OPTIONS.collapse,true);
 assert.equal(sceneOptions({crates:false}).collapse,true);
 assert.equal(sceneOptions({collapse:false}).collapse,false);
 assert.equal(sceneOptions({collapse:true},true).collapse,false);
 for(const [mode,map] of [['ArmorConflict',10],['Breakthrough',4],['Monster',9]]){
  const g=new Game({...config,mode,map});
  assert.ok(collapse(g));
  g.restart({...config,mode,map,scene:{collapse:false}});
  assert.equal(collapse(g),undefined);
  assert.equal(g.scene.ruins.length,0);
 }
});

for(const [index,faction] of ['Russia','US','Europe','Pacific'].entries()){
 test(faction+' can order the Armor Conflict nuke on every map without replacing Steel Flood',()=>{
  for(const map of [10,11,12]){
   const t=index%2;
   const g=new Game({...config,map,ultimateMode:"classic",playerTeam:t,leftFaction:t?'US':faction,rightFaction:t?faction:'Europe'});
   const bank=g.state.support,account=supportAccount(g,t);
   assert.equal(g.map.id,map);
   assert.equal(account.readyAt.nuke,0);
   assert.equal(account.autoEnabled.nuke,true);
   assert.ok(account.readyAt.steelFlood>0);
   assert.equal(account.nukeLimit,null);
   bank.points[t]=4999;
   assert.equal(g.requestSupport(t,'nuke').ok,false);
   assert.equal(bank.points[t],4999);
   bank.points[t]=bank.points[1-t]=5000;
   const result=g.requestSupport(t,'nuke');
   assert.equal(result.ok,true);
   const strike=g.state.nuclearStrike;
   assert.equal(strike.x,g.width/2);
   assert.equal(strike.z,g.depth/2);
   assert.equal(bank.points[t],0);
   assert.equal(g.requestSupport(1-t,'nuke').ok,false);
   assert.equal(bank.points[1-t],5000);
   const allied=g.units.filter(u=>u.team===t),before=allied.map(u=>u.hp);
   const enemy=g.units.filter(u=>u.team!==t);
   const distance=u=>Math.hypot(u.x-strike.x,u.z-strike.z);
   const farthest=enemy.filter(u=>u.kind==='human').sort((a,b)=>distance(b)-distance(a)||a.id-b.id)[0];
   g.state.paused=true;updateNuclearStrike(g,10);
   assert.equal(strike.remaining,10);
   g.state.paused=false;
   g.state.time+=9.9;updateNuclearStrike(g,9.9);
   assert.equal(strike.phase,'armed');
   g.state.time+=.1;updateNuclearStrike(g,.1);
   assert.equal(strike.phase,'detonated');
   assert.equal(g.winner,null);
   assert.equal(farthest.state,'wounded');
   assert.ok(enemy.every(u=>u===farthest||u.state==='death'));
   assert.deepEqual(allied.map(u=>u.hp),before);
   assert.equal(g.nuclearCraters.length,1);
   assert.equal(g.events.filter(e=>e.type==='nuclearDetonation').length,1);
   assert.ok(g.effects.some(e=>e.type==='nuclearExplosion'&&e.life===26));
  }
  assert.equal(allowsTacticalSupport('Breakthrough','nuke'),false);
 });
}

function context(){
 const param=()=>({value:0,setTargetAtTime(value){this.value=value;}});
 const node=()=>({connect(output){this.output=output;},disconnect(){this.disconnected=true;}});
 return {
  currentTime:0,state:'running',buffers:0,
  createBuffer(channels,length,sampleRate){
   const mono=new Float32Array(length);
   this.buffers++;
   return {sampleRate,duration:length/sampleRate,getChannelData:()=>mono};
  },
  createBufferSource:()=>({...node(),playbackRate:param(),start(t,offset){this.offset=offset;},stop(){this.stopRequested=true;}}),
  createGain:()=>({...node(),gain:param()}),createStereoPanner:()=>({...node(),pan:param()})
 };
}

test('a fall renders one bounded clip with a low rolling body and separate debris transients at landing',()=>{
 const f=collapse(new Game(config)),ctx=context();
 const sound=buildCollapseSound(ctx,f),a=sound.getChannelData(0);
 assert.deepEqual(a,buildCollapseSound(ctx,f).getChannelData(0));
 assert.equal(sound.duration,COLLAPSE_SECONDS);
 assert.ok(a.every(x=>Math.abs(x)<1));
 assert.equal(Math.abs(a[0])+Math.abs(a.at(-1)),0);
 const pieces=fragmentsFor(f);
 const power=(start,length,step)=>{
  let total=0;
  const n=Math.round(sound.sampleRate*length),i0=Math.round(start*sound.sampleRate);
  for(let i=i0;i<i0+n;i++)total+=(step?a[i]-a[i-step]:a[i])**2;
  return Math.sqrt(total/n);
 };
 assert.ok(power(.28,.74,0)>.08);
 assert.ok(power(.28,.74,0)>10*power(2.91,.25,0));
 let bright=0;
 for(const p of pieces){
  const at=p.start+p.contacts.hit;
  assert.ok(shardFlight(p.contacts.hit,p.h,p.speed,p.contacts).height<1e-8);
  assert.ok(at+p.contacts.end<COLLAPSE_SECONDS);
  if(power(at,.007,1)>power(at-.009,.007,1)*1.08)bright++;
 }
 assert.ok(bright>=6);
 const metal={...f,building:{...f.building,battlefieldKind:'rollingStock'}};
 const brick={...f,building:{...f.building,battlefieldKind:'castingShed'}};
 const tin=buildCollapseSound(ctx,metal).getChannelData(0);
 const buildBrick=buildCollapseSound(ctx,brick).getChannelData(0);
 assert.ok(tin.some((v,i)=>v!==buildBrick[i]));
});

test('collapse follows the effects bus with weather muted, seeks on resume and stops on mute or restart',()=>{
 const g=new Game(config),f=collapse(g);
 const mixer={context:context(),enabled:true,effectsVolume:1,effectsOutput:{},voiceSpeed:1};
 const audio=new SceneAudio(mixer,0),voices=audio.collapses.voices;
 const camera={x:f.building.x-300,z:f.building.z,zoom:1};
 const update=(playing=true)=>audio.update(g,camera,playing);
 update();
 const v=voices.get(f);
 assert.equal(v.pan.output,mixer.effectsOutput);
 assert.ok(v.pan.pan.value>0&&v.gain.gain.value>0);
 assert.equal(audio.bed,null);
 g.state.time=mixer.context.currentTime=.32;update();
 assert.equal(voices.get(f),v);
 g.state.paused=true;update();
 assert.equal(voices.size,0);
 assert.ok(v.src.stopRequested);
 g.state.paused=false;mixer.voiceSpeed=2;update();
 assert.equal(voices.get(f).src.offset,.32);
 assert.equal(voices.get(f).src.playbackRate.value,2);
 assert.equal(mixer.context.buffers,1);
 v.src.onended();
 assert.equal(voices.size,1);
 mixer.effectsVolume=0;update();assert.equal(voices.size,0);
 mixer.effectsVolume=1;update();assert.equal(voices.size,1);
 mixer.enabled=false;update();assert.equal(voices.size,0);
 mixer.enabled=true;update();assert.equal(voices.size,1);
 update(false);assert.equal(voices.size,0);
 update();g.restart();update();assert.equal(voices.size,0);
});

test('simultaneous collapses keep the four nearest voices and retire the tail',()=>{
 const g=new Game(config),f=collapse(g);
 const mixer={context:context(),enabled:true,effectsOutput:{},effectsVolume:1};
 const audio=new SceneAudio(mixer,0),voices=audio.collapses.voices;
 const camera={x:f.building.x,z:f.building.z,zoom:1};
 for(const d of [4100,1000,700,500,300,150])g.scene.collapses.push({...f,building:{...f.building,x:camera.x+d}});
 audio.update(g,camera,true);
 assert.equal(voices.size,4);
 assert.ok([...voices.keys()].every(x=>x.building.x-camera.x<=500));
 g.state.time=COLLAPSE_SECONDS+.001;audio.update(g,camera,true);
 assert.equal(voices.size,0);
});

test('blast continues to rise after the flash, with an independent shock front, cooling and drift',()=>{
 const effect=age=>({type:'nuclearExplosion',x:0,z:0,sourceId:307,radius:7400,duration:26,life:26-age});
 const pass=age=>{
  const trace=[];
  const add=(...args)=>trace.push(args);
  const r={width:1280,height:720,ctx:{save(){},restore(){}},line:add,rect:add,poly:add,groundRing:add,
   project:(x,z,h)=>({x:x*.5,y:z*.34-h*.5,scale:.5})};
  const metrics=drawNuclearBlast(r,effect(age));
  return {trace,metrics};
 };
 const early=pass(.53).metrics,mid=pass(1.8).metrics,end=pass(4.5).metrics,cold=pass(14).metrics;
 assert.ok(early.shockRadius<mid.shockRadius&&mid.shockRadius<end.shockRadius);
 assert.ok(mid.shock>0&&mid.flashAlpha===0&&end.shock===0);
 assert.ok(mid.crown.height<end.crown.height&&mid.crown.width<end.crown.width);
 assert.ok(end.crown.x<cold.crown.x&&end.crown.y>cold.crown.y);
 assert.ok(nuclearVisualPhase(effect(1)).core===1&&nuclearVisualPhase(effect(6)).core===0);
 assert.deepEqual(pass(3.74),pass(3.74));
 assert.equal(pass(26).trace.length,0);
});
