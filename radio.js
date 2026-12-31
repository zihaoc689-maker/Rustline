// Short faction entry reports share the SFX context, with their own cache.
export const RADIO_GAIN=6.3;
export const RADIO_AUDIO=Object.freeze(Object.fromEntries([
 ['armor','bradley','布莱德利',1],['tank','abrams','艾布拉姆斯',.9781690446639694],['a10','a10','A-10',1.0070432618381226],
 ['missile','missile','空对地导弹',.8264975422468667],['nuclearWarning','nuclear-warning','核武预警',1.0121410470613743],
 ['incendiary','incendiary','燃烧弹空袭',.6264468670747448],
].map(([kind,id,label,normalizationGain])=>[kind,Object.freeze({id,label,file:`./assets/radio/${id}.mp3`,gain:RADIO_GAIN,normalizationGain,warning:kind==='nuclearWarning'})])));

// The six original profiles retain their IDs, including the global warning.
export const FACTION_RADIO=Object.freeze(Object.fromEntries([
 ['eu-tank','豹 2 主战坦克',0.6862407],
 ['eu-armor','CV90 步兵战车',0.6917277],
 ['eu-a10','台风集束轰炸',0.7259825],
 ['eu-incendiary','阵风追踪导弹',0.6701521],
 ['eu-missile','力场护盾',0.6801418],
 ['eu-steelFlood','钢铁洪流',0.6932921],
 ['ru-tank','T-90M 主战坦克',0.680112],
 ['ru-armor','BMPT 坦克支援车',0.6875561],
 ['ru-a10','苏-25 双机扫射',0.6781622],
 ['ru-incendiary','苏-34 温压弹空袭',0.6858106],
 ['ru-missile','全军强攻',0.6755135],
 ['ru-steelFlood','钢铁洪流',0.6858887],
 ['wp-tank','ZTZ100 飞驰轻坦',0.6748213],
 ['wp-armor','ZBL 游骑突击车',0.6869435],
 ['wp-missile','侧翼投送',0.6832582],
 ['wp-a10','双线烟幕',0.6961804],
 ['wp-incendiary','WZ10 火力掩护',0.6896361],
 ['wp-steelFlood','钢铁洪流',0.6821256],
 ['bb-missile','亡命冲锋',0.9296832],
 ['bb-armor','鬣狗',0.9038047],
 ['bb-tank','铁棺',0.9047348],
 ['bb-a10','死亡快车',0.8788377],
 ['bb-incendiary','毒雾轰击',0.888894],
 ['bb-steelFlood','废铁洪流',0.8595307],
].map(([id,label,normalizationGain])=>[id,Object.freeze({id,label,file:'./assets/support-radio/'+id+'.mp3',gain:RADIO_GAIN,normalizationGain})])));
import {ULTIMATES} from './ultimate-rules.js';
export const ULTIMATE_RADIO=Object.freeze(Object.fromEntries([...Object.values(ULTIMATES),{kind:"last",label:"黑潮冲锋"}].map(({kind,label})=>[kind,Object.freeze({
 id:kind,label,file:'./assets/ultimate/'+kind+'.mp3',gain:RADIO_GAIN,normalizationGain:.84
})])));
const profiles=Object.freeze({...RADIO_AUDIO,...FACTION_RADIO,...ULTIMATE_RADIO});
function arrivalClip(event){
 if(event.kind===event.ultimateKind&&Object.hasOwn(ULTIMATE_RADIO,event.kind))return event.kind;
 const faction=event.supportFaction??'us';
 if(faction==='us')return Object.hasOwn(RADIO_AUDIO,event.kind)&&!RADIO_AUDIO[event.kind].warning?event.kind:null;
 // Steel Flood reuses the tank arrival event, but has a distinct formation call.
 const kind=event.supportKind==='steelFlood'?'steelFlood':event.kind;
 const key=faction+'-'+kind;
 return Object.hasOwn(FACTION_RADIO,key)?key:null;
}

const validTeam=value=>value===0||value==='0'?0:value===1||value==='1'?1:null;
const selectedRadioFaction=game=>game?.coalition?game.config?.playerFaction??null:null;

export function supportRadioOwnerMatches(game,ownerFaction){
  const receiver=selectedRadioFaction(game);
  return !game?.coalition||receiver!==null&&ownerFaction===receiver;
}

export class SupportRadio{
 constructor({context,output,enabled,receiverTeam=null,fetch:fetcher=(...args)=>globalThis.fetch(...args)}){
  this.getContext=context;this.getOutput=output;this.isEnabled=enabled;this.fetch=fetcher;this.receiverTeam=validTeam(receiverTeam);this.receiverFaction=null;
  this.buffers=new Map();this.pending=new Map();this.queue=[];this.current=null;this.seen=new Set();
  this.played=[];this.playedCount=0;this.lastError='';this.epoch=0;this.game=null;this.gameState=null;this.finished=false;this.priorityBlocked=false;
 }
 get state(){return {receiverTeam:this.receiverTeam,queued:this.queue.length,currentKind:this.current?.kind??null,playing:!!this.current?.started,decoded:this.buffers.size,playedCount:this.playedCount,error:this.lastError};}
 setReceiverTeam(team){
  const next=validTeam(team);if(next===this.receiverTeam)return next;
  // A receiver cannot finish old-team reports after changing allegiance.
  this.reset();this.receiverTeam=next;return next;
 }
 async buffer(kind){
  if(this.buffers.has(kind))return this.buffers.get(kind);
  if(this.pending.has(kind))return this.pending.get(kind);
  const profile=profiles[kind],context=this.getContext();if(!profile||!context)return null;
  const request=Promise.resolve().then(async()=>{
   try{
    const response=await this.fetch(profile.file);if(!response.ok)return null;
    const buffer=await context.decodeAudioData(await response.arrayBuffer());
    if(buffer)this.buffers.set(kind,buffer);return buffer;
   }catch{return null;}finally{if(this.pending.get(kind)===request)this.pending.delete(kind);}
  });
  this.pending.set(kind,request);return request;
 }
 preload(allFactions=false){return Promise.all(Object.keys(allFactions?profiles:RADIO_AUDIO).map(kind=>this.buffer(kind)));}
 available(){return !!this.isEnabled()&&!this.finished&&this.getContext()?.state==='running'&&!!this.getOutput();}
 canPlay(){return this.available()&&!this.priorityBlocked;}
 setPriorityBlocked(value){
  const blocked=!!value;if(blocked===this.priorityBlocked)return;
  this.priorityBlocked=blocked;
  if(blocked&&this.current){const entry=this.current;this.current=null;this.finish(entry,true);}else if(!blocked)this.pump();
 }
 enqueue(event){
  if(this.receiverTeam===null||validTeam(event.team)!==this.receiverTeam)return false;
  if(!supportRadioOwnerMatches(this.game,event.ownerFaction))return false;
  const clip=arrivalClip(event);if(!clip)return false;
  const id=event.supportId??event.unitId;if(id==null)return false;
  const key=`${event.team}:${clip}:${id}`;if(this.seen.has(key))return false;
  this.seen.add(key);if(this.seen.size>512)this.seen.delete(this.seen.values().next().value);
  // Muted/unavailable entries are consumed, never replayed after sound resumes.
  if(!this.available())return false;
  this.queue.push({clip,kind:event.kind,team:validTeam(event.team),ownerFaction:event.ownerFaction,supportId:id,key,epoch:this.epoch,source:null,gain:null,started:false,promise:null});
  this.pump();return true;
 }
 pump(){
  if(this.current||!this.queue.length||!this.canPlay()||this.receiverTeam===null)return;
  const entry=this.queue.shift();this.current=entry;
  entry.promise=(async()=>{
   const buffer=await this.buffer(entry.clip);
   if(this.current!==entry||entry.epoch!==this.epoch)return false;
   if(!this.canPlay()||entry.team!==this.receiverTeam||(this.game&&this.game.state!==this.gameState)||!supportRadioOwnerMatches(this.game,entry.ownerFaction)){this.finish(entry);return false;}
   if(!buffer){this.lastError='无线电语音暂时无法播放。';this.finish(entry);return false;}
   try{
    const context=this.getContext(),source=context.createBufferSource(),gain=context.createGain();
    entry.source=source;entry.gain=gain;source.buffer=buffer;source.loop=false;gain.gain.value=profiles[entry.clip].gain*profiles[entry.clip].normalizationGain;
    source.connect(gain);gain.connect(this.getOutput());source.onended=()=>this.finish(entry);
    source.start();entry.started=true;this.lastError='';this.playedCount++;
    this.played.push({clip:entry.clip,kind:entry.kind,team:entry.team,supportId:entry.supportId,key:entry.key,at:context.currentTime||0,duration:buffer.duration});
    if(this.played.length>64)this.played.shift();return true;
   }catch{this.lastError='无线电语音暂时无法播放。';this.finish(entry,true);return false;}
  })();
 }
 finish(entry,stop=false){
  if(this.current===entry)this.current=null;
  if(entry.source){entry.source.onended=null;if(stop)try{entry.source.stop();}catch{}}
  for(const node of [entry.source,entry.gain])try{node?.disconnect();}catch{}
  entry.started=false;this.pump();
 }
 reset({forgetSeen=true,detach=false}={}){
  this.epoch++;this.queue.length=0;const current=this.current;this.current=null;
  if(current)this.finish(current,true);
  if(forgetSeen)this.seen.clear();
  if(detach){this.game=null;this.gameState=null;this.receiverFaction=null;}
  this.finished=false;this.lastError='';
 }
 sync(game){
  const faction=selectedRadioFaction(game);
  if(this.receiverFaction!==faction||(this.game&&(this.game!==game||this.gameState!==game.state)))this.reset();
  this.game=game;this.gameState=game.state;this.receiverFaction=faction;
  this.setReceiverTeam(validTeam(game.player?.team)??validTeam(game.config?.playerTeam));
  if(!this.isEnabled()||game.state?.winner!=null){this.reset({forgetSeen:false});this.finished=game.state?.winner!=null;}
  else this.pump();
  // A pause freezes the battle, while an already received radio report continues.
 }
}
