import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {GameAudio,ZTZ100_INTERCEPT_AUDIO} from '../audio.js';
import {interceptZtz100Missile,interceptZtz100Threat} from '../ztz100-passives.js';
import {drawZtz100Intercept} from '../vehicle-passive-art.js';

test('ZTZ100 displays destroyed shell and missile fragments without playing a normal impact',()=>{
 const game=new Game({mode:'Battle',leftFaction:'Pacific',rightFaction:'US',seed:226});
 game.state.paused=false;
 const tank=game.spawnUnit(0,{x:1500,z:600,kind:'tank',supportRole:'tank',supportFaction:'wp'});
 const shell={id:231,team:1,weapon:'AbramsCannon',x:1232,z:606,h:73,dx:1,dz:0};
 assert.ok(interceptZtz100Threat(game,tank,shell));
 const point={x:1500,z:600,h:0},missile={id:232,team:1,kind:'missile',origin:{x:1700,z:680,h:400}};
 assert.ok(interceptZtz100Missile(game,missile,point,240));
 assert.equal(tank.ztz100Defense.charges,0);
 const effects=game.effects.filter(item=>item.type==='ztz100Intercept');
 assert.equal(effects.length,2);
 assert.equal(effects[0].x,shell.x);
 assert.equal(effects[0].threat,'shell');
 assert.equal(effects[1].threat,'missile');
 assert.ok(effects[1].x>point.x&&effects[1].h>90&&effects[1].incoming.x<0);
 assert.equal(effects[0].launcher,'rear');
 assert.equal(effects[1].launcher,'front');
 assert.ok(effects[0].emitter.x<tank.x&&effects[1].emitter.x>tank.x);
 assert.equal(game.effects.some(e=>e.type==='missileExplosion'||e.type==='cannonExplosion'),false);
 const ink=[];
 const r={project:(x,z,h)=>({x,y:z*.68-h,scale:1}),ctx:{save(){},restore(){},translate(){},rotate(){}},
  line:(from,to)=>ink.push([from.x,from.y,to.x,to.y]),rect:(...args)=>ink.push(args.slice(0,4))};
 for(const effect of effects){
  const launching=drawZtz100Intercept(r,{...effect,life:effect.duration-.035});
  assert.ok(launching.interceptorVisible&&launching.launcherTrail&&launching.trailPuffs>=5&&launching.flash===0);
  const visible=drawZtz100Intercept(r,{...effect,life:effect.duration-.20});
  assert.ok(visible.launcherTrail&&visible.flash>=4&&visible.shockwave===2);
  assert.ok(visible.fragments>=12&&visible.sparks>=16&&visible.smoke>=7);
  const afterImpact=drawZtz100Intercept(r,{...effect,life:effect.duration-.41});
  assert.ok(!afterImpact.interceptorVisible&&afterImpact.trailPuffs>=8&&afterImpact.flash===0);
  const afterFade=drawZtz100Intercept(r,{...effect,life:effect.duration-.66});
  assert.ok(!afterFade.launcherTrail&&afterFade.trailPuffs===0);
 }
 assert.ok(ink.flat().every(Number.isFinite));
});

test('active protection plays a separate audible effect for intercepted shell and missile hits',async()=>{
 const audio=new GameAudio();
 audio.context={
  sampleRate:44100,
  createBuffer(_channels,count,rate){
   const data=new Float32Array(count);
   return {getChannelData:()=>data,duration:count/rate};
  },
 };
 const effect=await audio.buffer('ztz100Intercept'),ricochet=await audio.buffer('armorRicochet');
 assert.notEqual(effect,ricochet);
 assert.ok(effect.duration>.4&&effect.duration>ricochet.duration);
 assert.strictEqual(await audio.buffer('ztz100Intercept'),effect);
 const data=effect.getChannelData(0),initial=data.slice(0,Math.floor(audio.context.sampleRate*.08));
 const rms=Math.sqrt(initial.reduce((sum,v)=>sum+v*v,0)/initial.length);
 assert.ok(rms>.18&&Math.max(...initial)<1);
 const calls=[];
 audio.play=async(name,x,z,listener,shot,options)=>{calls.push({name,x,z,listener,shot,options});return true;};
 const listener={x:400,z:600};
 const defended=threat=>({type:'ztz100Intercept',threat,x:455,z:600,flightSeconds:.085});
 assert.deepEqual(await audio.handle([defended('shell'),defended('missile')],listener),[true,true]);
 assert.ok(calls.every(call=>call.name==='ztz100Intercept'&&call.listener===listener&&!call.shot&&call.options.gain===ZTZ100_INTERCEPT_AUDIO.gain&&call.options.delay===.085));
 assert.ok(calls[0].options.rate>calls[1].options.rate);
});
