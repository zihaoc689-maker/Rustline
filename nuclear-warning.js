import {RADIO_AUDIO} from './radio.js';

export const NUCLEAR_WARNING_RULES=Object.freeze({COUNTDOWN_SECONDS:10,DRIFT_SECONDS:.15});

/** A single priority voice follows simulation progress, including pause and speed. */
export class NuclearWarning{
 constructor({context,output,enabled,buffer,priority}){this.getContext=context;this.getOutput=output;this.isEnabled=enabled;this.getBuffer=buffer;this.priority=priority;this.current=null;this.game=null;this.gameState=null;this.played=[];this.playedCount=0;this.lastError='';}
 get state(){const e=this.current;return {playing:!!e?.source,paused:!!e?.paused,supportId:e?.id??null,remaining:e?.remaining??0,elapsed:e?.elapsed??0,rate:e?.rate??1,playedCount:this.playedCount,error:this.lastError};}
 stopVoice(entry=this.current){
  if(!entry)return;entry.generation++;entry.loading=false;
  const source=entry.source;entry.source=null;if(source){source.onended=null;try{source.stop();}catch{}try{source.disconnect();}catch{}}
  try{entry.gain?.disconnect();}catch{}entry.gain=null;
 }
 silence(){this.stopVoice();}
 reset({detach=false}={}){this.stopVoice();this.current=null;this.priority(false);this.lastError='';if(detach){this.game=null;this.gameState=null;}}
 eligible(game){
  const strike=game.state?.nuclearStrike;
  return game===this.game&&game.state===this.gameState&&strike?.phase==='armed'&&strike.id===this.current?.id&&strike.remaining>0&&game.state.winner==null;
 }
 sync(game,speed=1){
  if(!game?.state){this.reset({detach:true});return Promise.resolve(false);}
  if(this.game&&(this.game!==game||this.gameState!==game.state))this.reset();this.game=game;this.gameState=game.state;
  const strike=game.state.nuclearStrike;
  if(strike?.phase!=='armed'||game.state.winner!=null||!(strike.remaining>0)){this.reset();return Promise.resolve(false);}
  if(this.current?.id!==strike.id){this.reset();this.current={id:strike.id,generation:0,loading:false,source:null,gain:null,rate:1,elapsed:0,remaining:strike.remaining,paused:false,promise:null};}
  this.priority(true);const e=this.current,total=Number.isFinite(strike.deadline-strike.armedAt)?strike.deadline-strike.armedAt:NUCLEAR_WARNING_RULES.COUNTDOWN_SECONDS;
  e.remaining=strike.remaining;e.elapsed=Math.max(0,total-strike.remaining);e.paused=!!game.state.paused;const rate=Number.isFinite(speed)&&speed>0?speed:1,context=this.getContext();
  if(e.paused||!this.isEnabled()||context?.state!=='running'||!this.getOutput()){this.stopVoice(e);e.rate=rate;return Promise.resolve(false);}
  if(e.source){const expected=e.startElapsed+Math.max(0,context.currentTime-e.startedAt)*e.rate;if(e.rate!==rate||Math.abs(expected-e.elapsed)>NUCLEAR_WARNING_RULES.DRIFT_SECONDS)this.stopVoice(e);else return Promise.resolve(true);}
  e.rate=rate;if(e.loading)return e.promise;
  const generation=++e.generation;e.loading=true;
  e.promise=(async()=>{
   try{
    const buffer=await this.getBuffer();
    if(this.current!==e||e.generation!==generation)return false;e.loading=false;
    if(!buffer||!this.eligible(game)||game.state.paused||!this.isEnabled()||this.getContext()?.state!=='running'){if(!buffer)this.lastError='核武预警暂时无法播放。';return false;}
    const live=game.state.nuclearStrike,elapsed=Math.max(0,total-live.remaining),context=this.getContext(),source=context.createBufferSource(),gain=context.createGain(),profile=RADIO_AUDIO.nuclearWarning;
    source.buffer=buffer;source.loop=buffer.duration<total;if(source.playbackRate)source.playbackRate.value=e.rate;
    gain.gain.value=profile.gain*profile.normalizationGain;source.connect(gain);gain.connect(this.getOutput());
    e.source=source;e.gain=gain;e.startElapsed=elapsed;e.startedAt=context.currentTime||0;e.elapsed=elapsed;e.remaining=live.remaining;
    source.onended=()=>{if(e.source===source){e.source=null;e.gain=null;}try{source.disconnect();gain.disconnect();}catch{}};
    const offset=buffer.duration>0?elapsed%buffer.duration:0;source.start(context.currentTime||0,offset);this.playedCount++;this.lastError='';
    this.played.push({supportId:e.id,offset,rate:e.rate,duration:buffer.duration});if(this.played.length>64)this.played.shift();return true;
   }catch{if(this.current===e&&e.generation===generation){e.loading=false;this.stopVoice(e);this.lastError='核武预警暂时无法播放。';}return false;}
  })();return e.promise;
 }
}
