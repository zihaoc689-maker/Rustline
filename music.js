// User-provided music is streamed by one media element, independently of SFX.
// Match the quietest original track so the slider never has to boost decoded audio.
export const MUSIC_TARGET_LUFS=-19.33;
export const MUSIC_TRACKS=Object.freeze([
 ['killing-machine','Killing Machine',-16.01],['new-dawn','New dawn',-15.80],['rising-sun','Rising Sun',-8.79],
 ['rocket-racing','Rocket Racing',-10.42],['rose-at-eclipse','Rose at eclipse',-7.64],
 ['sad-robot','Sad robot',-19.33],['the-meet','The meet',-16.73],
].map(([id,title,integratedLufs])=>Object.freeze({id,title,artist:'小k橘子',file:`./assets/music/${id}.ogg`,
 integratedLufs,normalizationGain:10**((MUSIC_TARGET_LUFS-integratedLufs)/20)})));
export const DEFAULT_MUSIC_VOLUME=.35;
const volumeValue=value=>{const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):DEFAULT_MUSIC_VOLUME;};

export class MusicPlayer{
 constructor({trackId,volume=DEFAULT_MUSIC_VOLUME,muted=false,onChange}={}, {createAudio=()=>new globalThis.Audio()}={}){
  this.tracks=MUSIC_TRACKS;this.track=this.tracks.find(t=>t.id===trackId)||this.tracks[0];
  this._volume=volumeValue(volume);this._muted=!!muted;this._unlocked=false;this._status='locked';this._error='';
  this._generation=0;this._flight=null;this._disposed=false;this._onChange=typeof onChange==='function'?onChange:null;
  this.element=createAudio();const audio=this.element;
  audio.loop=true;audio.preload='metadata';audio.autoplay=false;this._applyVolume();audio.muted=this._muted;
  this._events={
   playing:()=>{if(this._disposed)return;this._status='playing';this._error='';this._notify();},
   pause:()=>{if(this._disposed||!audio.paused||this._status==='loading'||this._status==='locked')return;this._status='paused';this._notify();},
   error:()=>{if(this._disposed||!audio.error)return;this._status='error';this._error='无法播放这首音乐，请切换其他曲目。';this._notify();},
  };
  for(const [name,handler]of Object.entries(this._events))audio.addEventListener(name,handler);
  audio.src=this.track.file;
 }
 get trackId(){return this.track.id;}
 get volume(){return this._volume;}
 get muted(){return this._muted;}
 get status(){return this._status;}
 get error(){return this._error;}
 get state(){return {trackId:this.trackId,title:this.track.title,volume:this.volume,muted:this.muted,playing:!this._disposed&&!this.element.paused,unlocked:this._unlocked,status:this.status,error:this.error};}
 _notify(){if(this._onChange&&!this._disposed){try{this._onChange(this.state);}catch{ /* A UI callback must not reject a playback promise. */ }}}
 _applyVolume(){this.element.volume=this.volume*this.track.normalizationGain*(this._cueGain??1);}
 // Temporary gain only. Sliders, song normalization and saved levels are unchanged.
 beginCue(seconds,stamp=performance.now()){
  if(this._disposed)return;
  this._cue={start:stamp,from:this._cueGain??1,release:stamp+Math.max(0,(seconds||0)*1000-350)};
 }
 updateCue(stamp){
  const cue=this._cue;
  if(!cue||this._disposed)return;
  const smooth=x=>x*x*(3-2*x),floor=.26;
  const elapsed=Math.max(0,stamp-cue.start);
  const low=cue.release===cue.start?cue.from:floor;
  let value=low;
  if(stamp>=cue.release)value=low+(1-low)*smooth(Math.min(1,(stamp-cue.release)/690));
  else if(elapsed<95)value=cue.from+(low-cue.from)*smooth(elapsed/95);
  if(value!==this._cueGain){this._cueGain=value;this._applyVolume();}
  if(stamp>=cue.release+690)this._cue=null;
 }
 setVolume(value){if(this._disposed)return this.volume;this._volume=volumeValue(value);this._applyVolume();this._notify();return this.volume;}
 setMuted(value){if(this._disposed)return;this._muted=!!value;this.element.muted=this.muted;this._notify();}
 async _play(){
  if(this._disposed||!this._unlocked)return false;
  const generation=this._generation;
  if(this._flight?.generation===generation)return this._flight.promise;
  this._status='loading';this._error='';this._notify();
  // Call play synchronously in the originating click/key gesture. Every promise
  // is observed, and an obsolete request cannot overwrite a newly selected song.
  const request={generation,promise:null};this._flight=request;
  request.promise=(async()=>{
   try{
    await this.element.play();
    if(this._disposed||generation!==this._generation)return false;
    this._status='playing';this._error='';this._notify();return true;
   }catch(error){
    if(this._disposed||generation!==this._generation)return false;
    this._status=error?.name==='NotAllowedError'?'blocked':'error';
    this._error=this._status==='blocked'?'点击继续游戏或切换曲目以播放背景音乐。':'无法播放这首音乐，请切换其他曲目。';
    this._notify();return false;
   }finally{if(this._flight===request)this._flight=null;}
  })();
  return request.promise;
 }
 unlock(){if(this._disposed)return Promise.resolve(false);this._unlocked=true;return this._play();}
 selectTrack(id){
  if(this._disposed)return Promise.resolve(false);
  const track=this.tracks.find(t=>t.id===id);if(!track)return Promise.resolve(false);
  if(track.id===this.trackId)return this._unlocked?this._play():Promise.resolve(true);
  this._generation++;this._status=this._unlocked?'loading':'locked';this._error='';
  this.element.pause();this.track=track;this._applyVolume();this.element.src=track.file;this.element.loop=true;
  this.element.load();this._notify();
  return this._unlocked?this._play():Promise.resolve(true);
 }
 next(){return this.selectTrack(this.tracks[(this.tracks.indexOf(this.track)+1)%this.tracks.length].id);}
 previous(){return this.selectTrack(this.tracks[(this.tracks.indexOf(this.track)+this.tracks.length-1)%this.tracks.length].id);}
 dispose(){
  if(this._disposed)return;this._disposed=true;this._generation++;
  for(const [name,handler]of Object.entries(this._events))this.element.removeEventListener(name,handler);
  this.element.pause();this.element.removeAttribute('src');this.element.load();this._flight=null;this._onChange=null;
 }
}
