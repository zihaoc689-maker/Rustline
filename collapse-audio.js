// Render the impacts for one falling building into one mono voice. The time
// offsets come from the actual facade sections and the first and second
// ground contacts of each fragment. No per-fragment Web Audio nodes.
import {noise} from './scene-plan.js';
import {fragmentsFor,sectionCount,fallPhase,SECTION_FALL,isMetal} from './collapse-motion.js';

const RATE=24000,TAU=Math.PI*2;
export const COLLAPSE_SECONDS=3.18;
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
function sample(seconds,seed,render){
 const a=new Float32Array(Math.ceil(seconds*RATE));
 let low=0,bass=0,sub=0,mid=0,body=0,top=0;
 for(let i=0;i<a.length;i++){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const n=(seed>>>0)/2147483648-1;
  bass+=.044*(n-bass);low+=.036*(bass-low);sub+=.009*(low-sub);
  mid+=.24*(n-mid);body+=.22*(mid-body);top+=.68*(n-top);
  a[i]=render(i/RATE,(low-sub)*17,(body-low)*5,(top-mid)*1.5)
   *Math.min(1,i/16,(a.length-1-i)/144);
 }
 return a;
}

// Inharmonic modes distinguish a brick breaking on the ground from a sheet
// ringing on its edge. A second, duller contact is played on the rebound.
function chip(type,i){
 const tin=type==='tin',brick=type==='brick';
 const pitch=(tin?378:brick?720:400)*(.74+.62*noise(i,63));
 const dur=tin?.36:brick?.15:.20;
 return sample(dur,6721+i*157+(tin?1559:brick?439:0),(t,low,mid,top)=>{
  const p=TAU*t*pitch;
  const click=(mid*.55+top*(tin?.64:brick?.53:.38))*Math.exp(-t*250);
  const modes=Math.sin(p)*.48+Math.sin(p*1.73)*.29+Math.sin(p*2.87)*.2+Math.sin(p*4.28)*.13;
  const grit=(mid*.24+top*.135)*Math.exp(-t*41)*(.3+.7*Math.sin(t*612)**2);
  return click+grit+modes*(tin?.95:.83)*Math.exp(-t*(tin?19:45))
   +(mid*.22+low*.17)*Math.exp(-t*(tin?48:39));
 });
}
let bank;
export function prepareCollapseSounds(){
 if(bank)return bank;
 const roll=sample(2.83,162001,(t,low,mid,top)=>{
  const surge=(at,spread)=>Math.exp(-(((t-at)/spread)**2));
  const body=.48*surge(.19,.17)+.71*surge(.65,.32)+.48*surge(1.01,.27)+.29*surge(1.42,.47)+.12*surge(1.88,.52);
  const tremor=.86+.09*Math.cos(t*31)+.05*Math.sin(t*17);
  return (low*.65+mid*.085+top*.012)*body*tremor
   +(.09*low+.085*mid+.025*top)*Math.exp(-t*2.8)*(.6+.4*Math.sin(t*102));
 });
 const blocks=[],cracks=[],stones={brick:[],stone:[],tin:[]};
 for(let j=0;j<5;j++){
  blocks.push(sample(.78,761235+j*103,(t,low,mid,top)=>{
   const w=TAU*((40+j*6)*t+1.2*(1-Math.exp(-43*t)));
   return (Math.sin(w)*.64+Math.sin(1.84*w)*.26+low*.68)*Math.exp(-7*t)
    +(mid*.42+top*.13)*Math.exp(-t*26);
  }));
  cracks.push(sample(.27,929+j*331,(t,low,mid,top)=>
   (low*.3+mid*.61+top*.36)*Math.exp(-t*38)*(.7+.3*Math.sin(t*(159+j*83)))));
  for(const type of Object.keys(stones))stones[type].push(chip(type,j));
 }
 bank={roll,blocks,cracks,stones};
 return bank;
}

function mix(dst,src,when,gain){
 const offset=Math.round(when*RATE),n=Math.min(dst.length-offset,src.length);
 for(let i=0;i<n;i++)dst[offset+i]+=src[i]*gain;
}
export function buildCollapseSound(context,fall){
 const {roll,blocks,cracks,stones}=prepareCollapseSounds();
 const out=context.createBuffer(1,Math.ceil(RATE*COLLAPSE_SECONDS),RATE),a=out.getChannelData(0);
 const n=sectionCount(fall.building),pieces=fragmentsFor(fall),metal=isMetal(fall.building);
 const mass=clamp(Math.sqrt(fall.building.w*fall.building.d/95000),.65,1.24);
 mix(a,roll,.012,.65*mass);
 mix(a,cracks[fall.seed%5],.004,.39);
 for(let i=0;i<n;i++){
  const d=fallPhase(fall,(i+.5)/n,0).delay,j=(fall.seed+i)%5;
  mix(a,cracks[j],d,.56/Math.sqrt(n));
  mix(a,blocks[j],d+SECTION_FALL,1.1*mass/Math.sqrt(n));
  if(metal)mix(a,stones.tin[j],d+.1,.19);
 }
 const strength=clamp(Math.sqrt(52/pieces.length),.77,1.18);
 for(const p of pieces){
  const bank=stones[p.material],j=p.k%5;
  const hit=p.start+p.contacts.hit;
  const weight=strength*(.06+.65*(p.size/20)**2);
  mix(a,bank[j],hit,weight);
  mix(a,bank[(j+2)%5],hit+p.contacts.end,weight*.50);
  if(p.size>10){
   const scatter=hit+p.contacts.end+.036;
   mix(a,stones.brick[j],scatter,.16*weight);
   mix(a,stones.stone[(j+3)%5],scatter+.046+noise(j,4)*.064,.094*weight);
  }
  if(p.size>12)mix(a,cracks[(j+3)%5],hit+.018,weight*.13);
 }
 // Diffuse short reflections and a decaying low-frequency tail.
 let air=0;
 for(let i=0;i<a.length;i++){
  const echo=(i>=1759?a[i-1759]*.32:0)+(i>=3229?a[i-3229]*.23:0)+(i>=5437?a[i-5437]*.15:0);
  air+=.53*(echo-air);
  a[i]=.93*Math.tanh((a[i]+air)*1.17)*Math.min(1,(a.length-i-1)/1800);
 }
 return out;
}

const MAX_VOICES=4;
export class CollapseAudio{
 constructor(mixer){
  this.mixer=mixer;this.voices=new Map();this.cache=new WeakMap();
 }
 release(fall,voice){
  this.voices.delete(fall);
  const now=voice.context.currentTime;
  voice.gain.gain.cancelScheduledValues?.(now);
  voice.gain.gain.setTargetAtTime?.(0,now,.006);
  voice.src.stop(now+.035);
 }
 stop(){
  for(const [f,v] of this.voices)this.release(f,v);
 }
 start(fall,age,rate){
  const m=this.mixer,c=m.context;
  let buffer=this.cache.get(fall);
  if(!buffer){
   buffer=buildCollapseSound(c,fall);
   this.cache.set(fall,buffer);
  }
  const src=c.createBufferSource(),gain=c.createGain(),pan=c.createStereoPanner();
  const v={src,gain,pan,context:c,at:c.currentTime,age,rate};
  src.buffer=buffer;src.playbackRate.value=rate;gain.gain.value=0;
  src.connect(gain);gain.connect(pan);pan.connect(m.effectsOutput||m.output);
  src.onended=()=>{
   if(this.voices.get(fall)===v)this.voices.delete(fall);
   src.disconnect();gain.disconnect();pan.disconnect();
  };
  src.start(0,age);this.voices.set(fall,v);
  return v;
 }
 sync(g,camera,playing){
  const falls=g.scene?.collapses;
  if(!falls?.length&&!this.voices.size)return;
  const m=this.mixer,c=m.context;
  if(!playing||!m.enabled||m.effectsVolume===0||g.state.paused||g.winner!=null||c?.state!=='running'){
   this.stop();return;
  }
  const rate=m.voiceSpeed||1,now=c.currentTime;
  const range=2650/Math.sqrt(clamp(camera.zoom??1,.28,1.6)),near=[];
  for(const f of falls||[]){
   const age=g.time-f.born,dx=f.building.x-camera.x;
   if(age<0||age>=COLLAPSE_SECONDS)continue;
   const level=1-Math.hypot(dx,f.building.z-camera.z)/range;
   if(level>.025)near.push({f,age,level,dx});
  }
  if(near.length>MAX_VOICES){
   near.sort((a,b)=>b.level-a.level);near.length=MAX_VOICES;
  }
  for(const [f,v] of this.voices)if(!near.some(p=>p.f===f))this.release(f,v);
  const norm=1/Math.sqrt(Math.max(1,near.reduce((sum,p)=>sum+p.level*p.level,0)));
  for(const {f,age,level,dx} of near){
   let v=this.voices.get(f);
   if(v&&(v.rate!==rate||Math.abs(v.age+(now-v.at)*rate-age)>.16)){
    this.release(f,v);v=null;
   }
   if(!v)v=this.start(f,age,rate);
   const gain=2.32*norm*level,pan=clamp(dx*1.43/range,-.78,.78);
   if(gain!==v.level)v.gain.gain.setTargetAtTime(gain,now,v.level==null?.006:.05);
   if(pan!==v.balance)v.pan.pan.setTargetAtTime(pan,now,.035);
   v.level=gain;v.balance=pan;
  }
 }
}
