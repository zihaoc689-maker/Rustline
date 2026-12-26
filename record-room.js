import {Game} from './engine.js';
import {SIMULATION_STEP_SECONDS as STEP} from './battle-rules.js';
import {startRecording,openPlayback,storeBattle,readArchive,fetchFrame,pruneArchives,RECORD_FORMAT} from './battle-archive.js';
import {updateCareer} from './match-options.js';
import {clock} from './field-panels.js';

const $=id=>document.getElementById(id);
const interval=Math.round(30/STEP);
export function recordRoom(g,r,prefs,{audio,ambience,savePreferences,refreshSlot,load,clear,warn,present}){
 let tape,finished=false,failNotified=false,view,stopped=false,buffer=0,scene,previous,serial=0;
 const keys=new Set();
 const vx={x:0,z:0};
 const speed=$('replay-speed'),seek=$('replay-seek'),toggle=$('replay-toggle'),status=$('replay-status');
 let pending=null,scheduled=interval,dragTime=false,following=null,busy=false;
 function failed(reason){
  if(failNotified)return;
  failNotified=true;
  warn('本机存档不可用 · 请检查可用空间');
  console.warn('archive',reason?.message??reason);
 }
 function begin(prior){
  tape=startRecording(g,prior);
  finished=failNotified=false;
  scheduled=((tape?.ticks??0)-((tape?.ticks??0)%interval))+interval;
  $('full-report').hidden=!tape;
 }
 async function save(checkpoint=false){
  if(!tape||finished||view||!tape.ticks||g.winner!==null)return false;
  try{
   const saved=await storeBattle(g,false,checkpoint);
   if(saved)refreshSlot();
   return saved;
  }catch(err){failed(err);return false;}
 }
 function finish(){
  finished=true;
  const medals=updateCareer(prefs.career,g,tape.id);
  if(medals.length)warn('解锁勋章　'+medals.join(' · '));
  savePreferences();
  pending=storeBattle(g,true).then(()=>{refreshSlot();return pruneArchives();}).catch(failed);
 }
 function update(){
  if(!tape||finished||view)return;
  if(g.winner!==null){finish();return;}
  if(tape.ticks<scheduled)return;
  scheduled+=interval;
  pending=save(true).then(ok=>ok&&pruneArchives()).catch(failed);
 }
 function error(text){
  if($('field-hub').open)$('office-notice').textContent=text;
  else warn(text);
 }
 async function resume(){
  try{
   if(pending)await pending;
   const slot=await readArchive('save');
   if(!slot?.data?.game?.front||slot.data.format!==RECORD_FORMAT||slot.tape.format!==RECORD_FORMAT)throw Error();
   load(slot);
  }catch(err){error('无法载入此档案，进度可能来自不同的版本。');console.warn('resume',err);}
 }
 function cinema(active){
  r.cinema=active;document.body.classList.toggle('cinematic',active);
  r.resize();
 }
 function pause(on){
  stopped=on;buffer=0;
  toggle.textContent=on?(view?.ended?'重播':'播放'):'暂停';
 }
 function togglePause(){
  if(view?.ended){jump(0,true);return;}
  pause(!stopped);
 }
 function updateRail(){
  if(!view)return;
  if(!dragTime)seek.value=view.tick;
  $('replay-clock').textContent=clock((dragTime?+seek.value:view.tick)*STEP)+' / '+clock(view.tape.ticks*STEP);
  status.textContent=busy?'正在定位…':view.ended?'播放完毕':stopped?'已暂停':following!=null?'跟随 #'+following:'自由镜头';
 }
 async function jump(frame,run=!stopped){
  if(!view)return;
  const own=++serial;
  busy=true;pause(true);dragTime=false;
  try{
   await view.jump(frame,fetchFrame,updateRail);
  }catch(err){
   if(own===serial){exit();error('片段读取失败，请尝试从头播放。');}
   console.warn('seek',err);
  }
  if(own!==serial)return;
  busy=false;pause(!run||view.ended);updateRail();
 }
 async function replay(event,current=false){
  if(view)return;
  try{
   if(pending&&!current)await pending;
   const data=current?tape:(await readArchive('replay'))?.tape;
   if(!data?.inputs?.length||data.format!==RECORD_FORMAT)throw Error();
   // A separate simulation owns the recording. Seeking can never alter a live
   // match, the commander's records, or the contents of either save slot.
   scene=new Game(structuredClone(data.config));
   view=openPlayback(scene,data);
   previous={camera:{...r.camera},pointer:r.pointer,modal:[...document.querySelectorAll('dialog[open]')],paused:g.state.paused,
    active:r.cinema,page:$('field-hub').open?$('office-tabs').querySelector('[aria-pressed=true]')?.dataset.page:null};
   for(const modal of previous.modal.slice().reverse())modal.close();
   clear();g.state.paused=true;
   r.game=scene;r.pointer={x:-1,y:-1};r.aimControlsBlocked=true;r.replayView=true;
   r.camera={x:Number.isFinite(event?.x)?event.x:scene.player?.x??scene.width/2,z:Number.isFinite(event?.z)?event.z:scene.player?.z??scene.depth/2,
    zoom:event?1:.86,follow:false,followPlayer:false};
   r.drag=null;keys.clear();following=null;vx.x=vx.z=0;busy=false;
   document.body.classList.add('replaying');$('replay-console').hidden=false;
   cinema(false);speed.value='1';seek.max=view.tape.ticks;
   pause(false);updateRail();audio.unlock();
   if(event?.at>5)await jump((event.at-5)/STEP,true);
  }catch(err){
   if(view)exit();error('这份录像无法在当前版本播放。');console.warn('replay',err);
  }
 }
 function exit(){
  if(!view)return;
  ++serial;view.cancel();view=null;busy=dragTime=false;keys.clear();scene=null;
  r.game=g;r.replayView=false;r.camera=previous.camera;r.pointer=previous.pointer;r.drag=null;
  g.state.paused=previous.paused;
  $('replay-console').hidden=true;document.body.classList.remove('replaying');
  cinema(previous.active);clear();
  for(const modal of previous.modal)if(!modal.open)modal.showModal();
  audio.updateVoices(g,1);audio.updateVehicles(g);audio.updateReloads(g);
  if(!previous.modal.length)present(performance.now(),true);
 }
 function key(code,event,down){
  if(!view)return;
  if(event.target===seek&&['ArrowRight','ArrowLeft'].includes(code))return;
  event.preventDefault();
  if(!down){keys.delete(code);return;}
  keys.add(code);
  if(event.repeat)return;
  if(code==='Escape')exit();
  if(code==='Space'||code==='KeyP')togglePause();
  if(code==='F8')cinema(!r.cinema);
  if(code==='ArrowLeft'||code==='ArrowRight')jump(view.tick+(code==='ArrowRight'?10:-10)/STEP);
 }
 function frame(stamp,elapsed){
  const scale=+speed.value,cam=r.camera;
  if(!busy&&!stopped){
   buffer+=elapsed*scale;let limit=18;
   while(buffer>=STEP&&limit-->0){
    if(!view.advance()){pause(true);break;}
    buffer-=STEP;
   }
   if(scene.events.length)audio.handle(scene.events.splice(0),cam);
   if(view.ended)pause(true);
  }
  const dx=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),dz=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
  if(dx||dz||r.drag)following=null;
  const unit=scene.findControllable(following);
  const ease=1-Math.exp(-elapsed*7),step=950*elapsed/cam.zoom;
  vx.x+=(dx-vx.x)*ease;vx.z+=(dz-vx.z)*ease;
  if(unit&&unit.hp>0){cam.x+=(unit.x-cam.x)*ease;cam.z+=(unit.z-cam.z)*ease;}
  else{following=null;cam.x+=step*vx.x;cam.z+=step*vx.z;}
  if(!busy)present(stamp,stopped);
  audio.updateListener(cam,{spectating:true});scene.state.paused=stopped||busy;
  audio.updateVoices(scene,scale);audio.updateVehicles(scene);audio.updateReloads(scene);
  ambience.update(scene,cam,!document.hidden&&!busy&&!stopped);
  scene.state.paused=false;
  updateRail();
 }
 $('replay-back').onclick=()=>jump(view.tick-10/STEP);
 $('replay-ahead').onclick=()=>jump(view.tick+10/STEP);
 $('replay-exit').onclick=exit;toggle.onclick=togglePause;
 seek.oninput=()=>{dragTime=true;updateRail();};
 seek.onchange=()=>jump(Number(seek.value));seek.onpointercancel=()=>{dragTime=false;};
 return {frame,begin,save,update,resume,replay,key,cinema,exit,
  get playing(){return !!view;},get canSave(){return !!tape?.ticks&&!finished&&g.winner===null;},
  point(x,y){following=r.pickUnit(x,y)?.id??null;},
  blur(){keys.clear();pause(true);}
 };
}
