import {CollapseAudio} from './collapse-audio.js';
import {skyFrame} from './scene-weather.js';
import {noise,isPit} from './scene-plan.js';
// A quiet, camera-relative stem. It goes to the global limiter but never into the
// combat or radio gain. No timers run outside the match and no audio files are fetched.
export const SOUNDS=Object.freeze({
 station:{low:192,hum:50,beat:6.7,detail:'chime',note:594,wind:.55},
 stairs:{low:384,hum:81,beat:3.3,detail:'drip',note:719,wind:.44},
 warehouse:{low:237,hum:109,beat:5.2,detail:'metal',note:268,wind:.58},
 tunnel:{low:143,hum:62,beat:3.9,detail:'drip',note:458,wind:.93},
 workshop:{low:277,hum:97,beat:4.8,detail:'tool',note:341,wind:.78},
 market:{low:430,hum:74,beat:7.3,detail:'chime',note:875,wind:.35},
 ruins:{low:585,hum:41,beat:4.1,detail:'rubble',note:173,wind:.68},
 depot:{low:356,hum:92,beat:6.2,detail:'chain',note:411,wind:.74},
 quarantine:{low:250,hum:57,beat:4.5,detail:'signal',note:530,wind:.66},
 ironworks:{low:223,hum:56,beat:3.4,detail:'forge',note:127,wind:1.16},
 'dry-canal':{low:544,hum:68,beat:6.2,detail:'chain',note:273,wind:.69},
 quarry:{low:471,hum:49,beat:4.9,detail:'rubble',note:98,wind:.84}
});
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
function volume(v){return Number.isFinite(v)?clamp(v):.52;}
function glide(param,target,time,lag=.16){
 if(param?.setTargetAtTime)param.setTargetAtTime(target,time,lag);
 else if(param)param.value=target;
}
export function nearestSource(g,camera){
 let level=0,pan=0,source=null;
 const profile=SOUNDS[g.map.key],wet=skyFrame(g).rain;
 const consider=(u,reach=1100)=>{
  const dx=u.x-camera.x,dz=u.z-camera.z;
  if(Math.abs(dx)>reach||Math.abs(dz)>reach)return;
  const a=Math.max(0,1-Math.hypot(dx,dz)/reach);
  if(a<=level)return;
  level=a;pan=clamp(dx/reach,-.77,.77);source=u;
 };
 if(g.coalition&&g.state.signalTower?.hp>0)consider(g.state.signalTower,2050);
 else{
  const mix=g.scene.leaks.length?(profile?.detail==='drip'?1:wet):0;
  if(mix<1)for(const a of g.covers)if(a.terrainSolid&&!isPit(a))consider(a);
  if(mix>0){
   const dryLevel=level,dryPan=pan,drySource=source;
   level=pan=0;source=null;
   for(const a of g.scene.leaks)consider(a,1370);
   pan=dryPan*(1-mix)+pan*mix;
   if(dryLevel*(1-mix)>level*mix)source=drySource;
   level=dryLevel*(1-mix)+level*mix;
  }
 }
 return {level,pan,source};
}
export class SceneAudio{
 constructor(mixer,value){
  this.mixer=mixer;this.collapses=new CollapseAudio(mixer);this.volume=volume(value);this.next=0;this.bed=null;this.grains=new Set();this.ticks=0;
 }
 setVolume(value){
  this.volume=volume(value);
  if(this.bed)glide(this.bed.out.gain,this.awake?this.volume:0,this.bed.c.currentTime,.06);
 }
 start(g){
  this.stopBed();
  const c=this.mixer.context,out=c.createGain(),p=SOUNDS[g.map.key]||SOUNDS.station;
  out.gain.value=0;out.connect(this.mixer.output);
  if(!this.noise||this.noise.sampleRate!==c.sampleRate){
   const b=this.noise=c.createBuffer(1,Math.floor(c.sampleRate*2.67),c.sampleRate),a=b.getChannelData(0);
   for(let j=0;j<a.length;j++)a[j]=(2*noise(j,4901)-1)*.8;
  }
  const wash=(type,cut,factor)=>{
   const src=c.createBufferSource(),filter=c.createBiquadFilter(),mix=c.createGain();
   src.buffer=this.noise;src.loop=true;src.playbackRate.value=factor;filter.type=type;
   filter.frequency.value=cut;filter.Q.value=.62;mix.gain.value=0;
   src.connect(filter);filter.connect(mix);mix.connect(out);src.start();
   return {src,filter,mix};
  };
  const wind=wash('lowpass',p.low,.86),weather=wash('bandpass',1830,1.03);
  const hum=c.createOscillator(),humGain=c.createGain(),pan=c.createStereoPanner?.()??c.createGain();
  hum.type='sine';hum.frequency.value=p.hum;humGain.gain.value=0;
  hum.connect(humGain);humGain.connect(pan);pan.connect(out);hum.start();
  this.bed={c,out,p,wind,weather,hum,humGain,pan,state:g.state};
  this.next=0;this.latestBreak=g.scene.lastBreak;this.detailAt=g.time+1.15;this.lastPhase=g.scene.phase;this.seq=0;
 }
 stop(){this.collapses.stop();this.stopBed();}
 stopBed(){
  const bed=this.bed;
  this.awake=false;
  if(!bed)return;
  const t=bed.c.currentTime;
  glide(bed.out.gain,0,t,.025);
  const src=[bed.hum,bed.wind.src,bed.weather.src];
  for(const node of src)node.stop(t+.17);
  bed.hum.onended=()=>bed.out.disconnect();
  this.bed=null;
 }
 // Small metal impacts, drips and brief two-tone signals, with a bounded release.
 grain(freq,offset,seconds,amplitude,noisy=false,sweep=1,position=null){
  if(this.grains.size>=14)return;
  const {c,pan}=this.bed,now=c.currentTime+offset;
  const n=noisy?c.createBufferSource():c.createOscillator(),a=c.createGain();
  if(noisy){
   n.buffer=this.noise;
   const filter=c.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.45;filter.frequency.value=freq;
   n.connect(filter);filter.connect(a);
  }else{
   n.type='sine';n.frequency.setValueAtTime(freq,now);n.frequency.exponentialRampToValueAtTime(freq*sweep,now+seconds*.36);
   n.connect(a);
  }
  if(position!=null&&c.createStereoPanner){
   const at=c.createStereoPanner();at.pan.value=position;a.connect(at);at.connect(this.bed.out);
  }else a.connect(pan);
  a.gain.setValueAtTime(0,now);a.gain.linearRampToValueAtTime(amplitude,now+.012);a.gain.exponentialRampToValueAtTime(.0001,now+seconds);
  this.grains.add(n);n.onended=()=>{this.grains.delete(n);n.disconnect();a.disconnect();};n.start(now);n.stop(now+seconds+.02);
 }
 accent(level,alert){
  const p=this.bed.p,n=p.note,u=.012+level*.045;
  if(alert){
   for(const t of [0,.42])this.grain(334,t,.38,.065,false,1.28);
   return;
  }
  switch(p.detail){
   case 'drip':this.grain(n,0,.36,u*.62,false,1.6);this.grain(n,.15,.55,u*.2,false,1.4);break;
   case 'metal':case 'tool':case 'forge':{
    for(const t of p.detail==='tool'?[0,.18,.75]:[0,.47]){
     this.grain(n*4,t,.33,u*2.4,true);this.grain(n,t,.79,u*.77,false,.97);this.grain(n*2.65,t,.56,u*.35);
    }break;
   }
   case 'chime':this.grain(n,0,.96,u*.45);this.grain(n*.75,.27,1.35,u*.39);break;
   case 'rubble':
    for(let i=0;i<5;i++)this.grain(n*(3+i*.42),i*.12,.63,u*2.5,true);break;
   case 'chain':
    for(let i=0;i<4;i++){this.grain(n*(2.2-.23*i),i*.14,.36,u*.6);this.grain(n*4,i*.14,.14,u*1.4,true);}break;
   case 'signal':this.grain(n,0,.27,u*.6);this.grain(n*1.5,.21,.3,u*.48);break;
  }
 }
 update(g,camera,playing){
  // Structural impacts are effects, independent of the ambient wind and rain mix.
  this.collapses.sync(g,camera,playing);
  const c=this.mixer.context;
  const active=!!(playing&&g.scene&&!g.training&&!g.state.paused&&g.winner==null&&this.mixer.enabled&&this.volume>0&&c&&this.mixer.output);
  if(!active){
   if(this.awake&&this.bed)glide(this.bed.out.gain,0,this.bed.c.currentTime,.038);
   this.awake=false;
   if(this.bed&&(!playing||g.winner!=null||g.state!==this.bed.state))this.stopBed();
   return;
  }
  if(!this.bed||this.bed.state!==g.state||this.bed.c!==c)this.start(g);
  const now=c.currentTime;
  if(this.awake&&now<this.next)return;
  this.next=now+.12;this.ticks++;
  const {out,wind,weather,hum,humGain,pan,p}=this.bed;
  if(!this.awake){glide(out.gain,this.volume,now,.33);this.awake=true;}
  const pos=nearestSource(g,camera),s=g.scene,t=g.time;
  glide(pan.pan,pos.pan,now);
  glide(humGain.gain,(.012+.034*pos.level)*(s.phase===2?.24:1),now,.29);
  glide(hum.frequency,p.hum*(1+Math.sin(t*.41)*.015),now,.3);
  glide(wind.mix.gain,(.18+.065*Math.sin(t*.48)+.16*pos.level)*p.wind,now,.42);
  const {rain,sand,clouds}=skyFrame(g),cover=s.theme.indoor?.32:1;
  glide(weather.mix.gain,(.24*rain+.27*sand+.06*clouds)*cover,now,.73);
  glide(weather.filter.frequency,581+1559*rain,now,.9);
  const impact=s.lastBreak;
  if(impact&&impact!==this.latestBreak){
   this.latestBreak=impact;
   const dx=impact.x-camera.x,level=1-Math.hypot(dx,impact.z-camera.z)/1300;
   if(impact.kind!=='terrain'&&level>0&&t-impact.at<.47){
    const x=clamp(dx/1100,-.88,.88),glass=impact.kind==='lamp';
    this.grain(glass?3150:640,0,.45,.25*level,true,1,x);
    this.grain(glass?1660:216,.03,.23,.07*level,false,.91,x);
   }
  }
  const alert=this.lastPhase<s.phase&&g.coalition;
  if(t>=this.detailAt||alert){
   this.accent(pos.level,alert);this.lastPhase=s.phase;
   this.detailAt=t+p.beat*(.84+noise(++this.seq,g.map.id)*.47);
  }
 }
}

