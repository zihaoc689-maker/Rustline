import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {LEOPARD_CRITICAL_TRAIL} from '../ballistics.js';
import {leopardCalibrationReady} from '../faction-support.js';
import {updateTank} from '../tank-support.js';
import {GameAudio,LEOPARD_CRITICAL_IMPACT_AUDIO} from '../audio.js';
import {Renderer} from '../renderer.js';

function arena(){
 const game=new Game({mode:'ArmorConflict',map:1,playerTeam:0,playerFaction:'Europe',leftFaction:'Europe',rightFaction:'Russia',seed:207});
 Object.assign(game,{units:[],vehicles:[],supports:[],covers:[],supplyStations:[],events:[],bullets:[],traces:[]});
 const leopard=game.spawnUnit(0,{kind:'tank',x:1200,z:680,targetX:1200,targetZ:680});
 const enemy=game.spawnUnit(1,{kind:'tank',x:2000,z:680});
 const nearby=game.spawnUnit(1,{kind:'tank',x:2000,z:780});
 leopard.remote.cooldown=Infinity;
 const step=dt=>{game.state.time+=dt;updateTank(game,leopard,dt,{});};
 return {game,leopard,enemy,nearby,step};
}

function fire(game,actor,target,criticalRoll){
 const rolls=[.5,.5,criticalRoll];
 let calls=0;
 game.random=()=>rolls[calls++]??.9;
 assert.ok(game.fire(actor,target));
 return {bullet:game.bullets.at(-1),calls};
}

test('the first fired Leopard calibration round is critical without a roll, then uses the new 35 percent boundary',()=>{
 const {game,leopard,enemy,step}=arena();
 const cannon=leopard.cannon;
 const uncalibrated=fire(game,cannon,enemy,0);
 assert.equal(uncalibrated.calls,2);
 assert.equal(uncalibrated.bullet.tracerStyle,'leopardCannon');
 assert.equal(uncalibrated.bullet.leopardCriticalShot,undefined);
 assert.equal(uncalibrated.bullet.speed,4725);

 step(2);
 assert.ok(leopardCalibrationReady(leopard));
 let rejectedRolls=0;
 game.random=()=>{rejectedRolls++;return 0;};
 assert.equal(game.fire(cannon,enemy),false);
 assert.equal(rejectedRolls,0);
 cannon.cooldown=0;
 const critical=fire(game,cannon,enemy,.99);
 assert.equal(critical.calls,2);
 assert.equal(critical.bullet.tracerStyle,'leopardCriticalCannon');
 assert.equal(critical.bullet.leopardCriticalShot,true);
 assert.equal(critical.bullet.damage,uncalibrated.bullet.damage*2);
 assert.equal(critical.bullet.speed,uncalibrated.bullet.speed*1.20);
 assert.ok(leopardCalibrationReady(leopard));

 cannon.cooldown=0;
 const regular=fire(game,cannon,enemy,.35);
 assert.equal(regular.calls,3);
 assert.equal(regular.bullet.tracerStyle,'leopardCannon');
 assert.equal(regular.bullet.damage,uncalibrated.bullet.damage);
 assert.equal(regular.bullet.speed,critical.bullet.speed);
 assert.equal(regular.bullet.range,critical.bullet.range);
 assert.equal(regular.bullet.blastRadius,critical.bullet.blastRadius);
 cannon.cooldown=0;
 const laterCritical=fire(game,cannon,enemy,.349999);
 assert.equal(laterCritical.calls,3);
 assert.equal(laterCritical.bullet.leopardCriticalShot,true);
});

test('other weapons, other tanks, and interrupted calibration cannot trigger Leopard critical rounds',()=>{
 const {game,leopard,enemy,step}=arena();
 step(2);
 for(const [weapon,target] of [[leopard.coax,enemy],[leopard.remote,enemy],[enemy.cannon,leopard]]){
  weapon.cooldown=0;
  const {bullet,calls}=fire(game,weapon,target,0);
  assert.equal(calls,2);
  assert.equal(bullet.leopardCriticalShot,undefined);
 }
 assert.equal(fire(game,leopard.cannon,enemy,.99).bullet.leopardCriticalShot,true,'machine guns do not consume the opening round');

 assert.ok(game.hit(leopard,100,{attacker:enemy,kind:'blast'})>0);
 assert.equal(leopardCalibrationReady(leopard),false);
 leopard.cannon.cooldown=0;
 assert.equal(fire(game,leopard.cannon,enemy,0).calls,2);
 step(2);
 leopard.cannon.cooldown=0;
 assert.equal(fire(game,leopard.cannon,enemy,.99).bullet.leopardCriticalShot,true);
});

function discardOpeningRound(game,leopard,enemy){
 assert.equal(fire(game,leopard.cannon,enemy,.99).bullet.leopardCriticalShot,true);
 game.bullets.pop();
 leopard.cannon.cooldown=0;
}

test('a Leopard critical shell doubles direct and splash damage, retaining its red impact tracer',()=>{
 function impact(criticalRoll){
  const {game,leopard,enemy,nearby,step}=arena();
  step(2);
  discardOpeningRound(game,leopard,enemy);
  const {bullet}=fire(game,leopard.cannon,enemy,criticalRoll);
  game.random=()=>.9;
  game.updateBullets(1);
  assert.ok(game.events.some(event=>event.type==='bulletImpact'&&event.targetId===enemy.id));
  assert.equal(game.bullets.length,0);
  const trace=game.traces.at(-1);
  assert.equal(trace.projectile,bullet);
  return {direct:enemy.maxHp-enemy.hp,splash:nearby.maxHp-nearby.hp,trace};
 }
 const regular=impact(.35),critical=impact(.1);
 assert.ok(regular.direct>regular.splash&&regular.splash>0);
 assert.equal(critical.direct,regular.direct*2);
 assert.ok(Math.abs(critical.splash-regular.splash*2)<1e-8);
 assert.equal(critical.trace.projectile.tracerStyle,'leopardCriticalCannon');
 assert.equal(LEOPARD_CRITICAL_TRAIL.FADE_SECONDS,.45);
 assert.equal(critical.trace.life,LEOPARD_CRITICAL_TRAIL.FADE_SECONDS);
 assert.equal(critical.trace.duration,critical.trace.life);
 const expectedLength=Math.min(critical.trace.projectile.distance,LEOPARD_CRITICAL_TRAIL.LENGTH);
 assert.ok(Math.abs(Math.hypot(critical.trace.x1-critical.trace.x0,critical.trace.z1-critical.trace.z0)-expectedLength)<1e-8);
});

function impactFeedback(criticalRoll,ricochetRoll){
 const {game,leopard,enemy,step}=arena();
 step(2);
 discardOpeningRound(game,leopard,enemy);
 const {bullet}=fire(game,leopard.cannon,enemy,criticalRoll);
 game.random=()=>ricochetRoll;
 game.updateBullets(1);
 const cue=game.events.find(event=>event.type==='leopardCriticalImpact');
 const sparks=game.effects.find(effect=>effect.type==='leopardCriticalImpact');
 return {game,bullet,enemy,cue,sparks};
}

test('only confirmed critical contacts produce the stronger fading spark fan',()=>{
 const {game,bullet,enemy,cue,sparks}=impactFeedback(.1,.9);
 assert.equal(game.events.filter(event=>event.type==='leopardCriticalImpact').length,1);
 assert.equal(cue.targetId,enemy.id);
 assert.equal(cue.x,bullet.x);
 assert.equal(cue.z,bullet.z);
 assert.equal(cue.h,bullet.h);
 assert.equal(sparks.life,sparks.duration);
 assert.equal(sparks.x,cue.x);
 assert.equal(sparks.z,cue.z);
 const lines=[],rects=[],ctx={globalAlpha:.9,save(){this.saved=this.globalAlpha;},restore(){this.globalAlpha=this.saved;}};
 const painter={ctx,project:(x,z,h)=>({x,y:z-h,scale:1}),line:(...line)=>lines.push([...line,ctx.globalAlpha]),rect:(...rect)=>rects.push(rect)};
 Renderer.prototype.effect.call(painter,{...sparks,life:sparks.duration*.75});
 assert.equal(lines.filter(line=>line[2]==='#f34a2e').length,36);
 assert.ok(lines.some(line=>Math.abs(line[1].x-sparks.x)>135),'the early spark fan extends beyond the previous impact radius');
 assert.ok(lines.some(line=>line[0].x-line[1].x>20&&line[2]==='#fff7d6'));
 assert.ok(rects.some(rect=>rect.at(-1)==='#fffae6'));
 const earlyAlpha=lines.at(-1).at(-1);
 lines.length=rects.length=0;
 Renderer.prototype.effect.call(painter,{...sparks,life:sparks.duration*.2});
 assert.ok(lines.at(-1).at(-1)<earlyAlpha);
 assert.equal(rects.some(rect=>rect.at(-1)==='#fffae6'),false);
 assert.equal(ctx.globalAlpha,.9);

 const normal=impactFeedback(.35,.9);
 assert.equal(normal.sparks,undefined);
 assert.equal(normal.cue,undefined);
 const deflected=impactFeedback(.10,0);
 assert.ok(deflected.game.events.some(event=>event.type==='armorRicochet'));
 assert.equal(deflected.sparks,undefined);
 assert.equal(deflected.cue,undefined);
 assert.equal(deflected.game.traces.at(-1).duration,.45);
});

test('a Leopard critical hit plays a cached spatial cue over the usual blast on the effects bus',async()=>{
 const {game,cue}=impactFeedback(.1,.9),audio=new GameAudio(),sources=[];
 const node=()=>({connect(dest){this.destination=dest;},disconnect(){}});
 audio.effectsOutput={gain:{value:.7}};
 audio.voiceOutput={gain:{value:.9}};
 let builds=0;
 audio.context={state:'running',currentTime:1,sampleRate:48000,
  createBuffer(channels,length,sampleRate){builds++;const data=new Float32Array(length);return {duration:length/sampleRate,getChannelData:()=>data};},
  createBufferSource(){const source={...node(),start(...args){this.args=args;}};sources.push(source);return source;},
  createGain(){return {...node(),gain:{value:0}};},
  createStereoPanner(){return {...node(),pan:{value:0}};},
 };
 const profile=LEOPARD_CRITICAL_IMPACT_AUDIO,ordinary={name:'explosion'};
 assert.equal(profile.gain,2.625);
 audio.buffers.set('explosion',ordinary);
 const listener={x:cue.x-300,z:cue.z};
 const events=game.events.filter(e=>e.type==='explosion'||e===cue);
 assert.deepEqual(await audio.handle(events,listener),[true,true]);
 const source=sources.find(voice=>voice.buffer!==ordinary),data=source.buffer.getChannelData(0);
 assert.equal(source.buffer.duration,profile.duration);
 assert.equal(source.buffer,audio.buffers.get(profile.sample));
 assert.equal(source.destination.destination.destination,audio.effectsOutput);
 assert.equal(source.destination.destination.pan.value,.3);
 assert.equal(source.destination.gain.value,profile.gain*(1-300/profile.audibleRange));
 assert.ok(data.every(Number.isFinite));
 assert.ok(data.slice(1000,4500).some(n=>Math.abs(n)>.2));
 assert.ok(Math.abs(data.at(-1))<1e-4);
 assert.deepEqual(await audio.handle([cue],listener),[true]);
 assert.equal(sources.at(-1).buffer,source.buffer);
 assert.equal(builds,1);
 audio.enabled=false;
 assert.deepEqual(await audio.handle([cue],listener),[false]);
 assert.equal(sources.length,3);
 assert.equal(audio.playedShots,0);
});
