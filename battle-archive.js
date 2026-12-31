import {SIMULATION_STEP_SECONDS as STEP} from './battle-rules.js';
import {commandUltimate,restoreAirCalls} from './ultimates.js';
import {captureWarnings,restoreWarnings} from './tactics.js';
import {BattleReport} from './battle-report.js';
import {registerReferenceWeapons} from './reference-vehicle-layout.js';
import {bindTankTraits} from './tank-support.js';
import {chooseGrowth} from './operations.js';
import {resupplyAtStation} from './field-support.js';
import {setAutomaticSupport} from './tactical-support.js';
import {LOGISTICS_RESERVE,setAutomaticLogistics} from './field-logistics.js';

// Use native structured clone (not JSON) for cross-linked actors, Maps, Sets,
// shared shot counters and infinite timers. Never persist functions or render caches.
export const RECORD_FORMAT='3.16.1';
export function snapshot(g){
 const copy={...g,events:[],accumulator:0,airRecon:g.airRecon.map(side=>({
  tracks:side.tracks,zones:side.zones,revision:side.revision,lastHitUntil:side.lastHitUntil,
  hits:g.combatants().flatMap(a=>side.hits.get(a)>g.time?[[a,side.hits.get(a)]]:[])
 }))};
 delete copy._navigationGraphs;
 const approaches=Array.from(g._navigationGraphs,([key,v])=>[key,{approaches:v.approaches}]);
 return {format:RECORD_FORMAT,game:copy,approaches,warnings:captureWarnings(g)};
}
export function restore(g,save){
 if(!save?.game?.front||save.format!==RECORD_FORMAT||!save.game.state)throw Error('此存档与当前版本不兼容');
 const b=save.game;
 b.config.ultimateMode??='classic';b.state.ultimates??=[];
 b.config.logisticsReserve??=LOGISTICS_RESERVE;
 // A prior Armor Conflict save may have already spent its last use.
 if(b.config.mode==='ArmorConflict'&&b.state.support)delete b.state.support.nukeRemaining;
 b.roundStats=Object.assign(new BattleReport(),b.roundStats);
 b.airRecon=b.airRecon.map(s=>({...s,cache:new WeakMap(),hits:new WeakMap(s.hits)}));
 b._navigationGraphs=new Map(save.approaches);
 restoreWarnings(b,save.warnings);
 const vehicles=new Set([...b.units,...b.supports,...b.armorWrecks,...b.remains]);
 for(const v of vehicles){
  if(!v.cannon||v.kind!=='tank'&&v.kind!=='armor')continue;
  const tank=v.kind==='tank';
  const guns=(tank?[v.cannon,v.coax,v.remote]:v.autocannons??[v.cannon,v.machineGun]).filter(Boolean);
  for(const gun of guns)Object.defineProperty(gun,'weaponVehicle',{value:v});
  if(tank)bindTankTraits(g,v);
  registerReferenceWeapons(v,guns,tank);
 }
 b.state.paused=false;
 for(const k of Object.keys(g))if(!Object.hasOwn(b,k))delete g[k];
 Object.assign(g,b);
 restoreAirCalls(g);
 return g;
}

const buttons=['run','prone','crouch','fire','melee','reload','heal','rescue','interact','grenade'];
const journals=new WeakMap();
export function startRecording(g,tape){
 if(!g.front){journals.delete(g);return null;}
 const book=tape??{id:Date.now().toString(36)+'-'+g.config.seed,format:RECORD_FORMAT,config:structuredClone(g.config),
  ticks:0,inputs:[],events:[],cuts:[],created:Date.now()};
 journals.set(g,book);
 return book;
}
export function journal(g,key,...args){
 const t=journals.get(g);
 if(t&&g.winner===null)t.events.push([t.ticks,key,structuredClone(args)]);
}
export function recordInput(g,input){
 const t=journals.get(g);
 if(!t||g.winner!==null)return;
 const i=g.inputState(input),a=i.aim??{};
 let mask=0;
 for(let n=0;n<buttons.length;n++)if(i[buttons[n]])mask|=1<<n;
 const prev=t.inputs.at(-1);
 if(!prev||prev[1]!==i.x||prev[2]!==i.z||prev[3]!==mask||prev[4]!==a.x||prev[5]!==a.z||prev[6]!==a.h||prev[7]!==a.viewX||prev[8]!==a.cannonReticleHeight)
  t.inputs.push([t.ticks,i.x,i.z,mask,a.x,a.z,a.h,a.viewX,a.cannonReticleHeight]);
 t.ticks++;
}
function decode([,moveX,moveZ,mask,x,z,h,viewX,cannonReticleHeight]){
 const aim={x,z};
 if(h!=null)aim.h=h;
 if(cannonReticleHeight!=null)aim.cannonReticleHeight=cannonReticleHeight;
 if(viewX!=null)aim.viewX=viewX;
 const input={moveX,moveZ,aim};
 for(let i=0;i<buttons.length;i++)input[buttons[i]]=!!(mask&1<<i);
 return input;
}
// Only explicit presentation-layer actions are replayed. Internal AI requests
// and control transfers are already reproduced by the deterministic step.
function perform(g,[,key,value]){
 const args=structuredClone(value);
 switch(key){
  case 'take':g.takeControl(args[0]);break;
  case 'free':g.spectate();break;
  case 'order':g.issueOrder(g.player,...args);break;
  case 'support':g.requestSupport(...args);break;
  case 'ultimate':commandUltimate(g,g.state.ultimates.find(u=>u.id===args[0]),args[1],args[2]);break;
  case 'logistics':g.requestLogistics(...args);break;
  case 'automatic':setAutomaticSupport(g,...args);break;
  case 'supplyAuto':setAutomaticLogistics(g,...args);break;
  case 'weapon':g.changeWeaponAtSupply(g.player,args[0]);break;
  case 'reload':resupplyAtStation(g,g.player);break;
  case 'growth':chooseGrowth(g,args[0]);break;
  case 'plan':g.config.supportPlan=args[0];break;
  case 'reserve':g.config.supportReserve=args[0];break;
  case 'logisticsReserve':g.config.logisticsReserve=args[0];break;
  case 'release':if(g.player)g.player.detonateHold=0;break;
  case 'group':Object.assign(g.front,{selection:args[0],groups:args[1],formation:args[2]??0,selecting:!!args[3]});break;
 }
}
export function openPlayback(g,tape){
 if(tape?.format!==RECORD_FORMAT||!tape.inputs?.length||!tape.config)throw Error('此录像与当前版本不兼容');
 journals.delete(g);
 let tick=0,event=0,index=0,input,seek=0;
 const setCursor=n=>{
  tick=n;event=tape.events.findIndex(a=>a[0]>=n);if(event<0)event=tape.events.length;
  index=Math.max(0,tape.inputs.findLastIndex(a=>a[0]<=n));input=decode(tape.inputs[index]);
 };
 function reset(){
  g.config={};g.restart({ultimateMode:'classic',...structuredClone(tape.config)});g.events.length=0;setCursor(0);
 }
 function advance(){
  if(tick>=tape.ticks||g.winner!==null)return false;
  while(tape.events[event]?.[0]===tick)perform(g,tape.events[event++]);
  if(tape.inputs[index+1]?.[0]===tick)input=decode(tape.inputs[++index]);
  g.step(STEP,input);tick++;return true;
 }
 reset();
 return {advance,tape,get tick(){return tick;},get ended(){return tick>=tape.ticks||g.winner!==null;},
  cancel(){seek++;},
  async jump(to,fetch,progress){
   const mine=++seek,end=Math.min(tape.ticks,Math.max(0,Math.round(to)));
   const cut=tape.cuts.findLast(t=>t<=end);
   if(end<tick||cut>tick){
    const checkpoint=cut&&fetch?await fetch(tape.id,cut).catch(()=>null):null;
    if(seek!==mine)return;
    if(checkpoint){
     restore(g,checkpoint);setCursor(cut);
     // UI orders can land after this step but before the checkpoint. They
     // were already applied when saving, so skip that prefix on a seek.
     event=Math.max(event,checkpoint.eventCount??0);
    }
    else if(end<tick)reset();
   }
   while(tick<end&&mine===seek&&g.winner===null){
    const stop=performance.now()+14;
    do{advance();g.events.length=0;}while(tick<end&&g.winner===null&&performance.now()<stop);
    progress?.(tick,end);
    if(tick<end)await new Promise(r=>setTimeout(r,0));
   }
  }
 };
}
const STORE='matches';
let opening;
function database(){
 return opening??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('rustline-field-records',1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>{opening=null;reject(request.error);};
 });
}
async function transact(write,action){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,write?'readwrite':'readonly');
  tx.onabort=tx.onerror=()=>reject(tx.error??Error('本机存储不可用'));
  let result;
  try{result=action(tx.objectStore(STORE));}catch(error){tx.abort();reject(error);return;}
  tx.oncomplete=()=>resolve(result?.result);
 });
}
// Sliders and mouse motion can generate tens of thousands of input rows.
// Keep doubles lossless, using NaN for the optional coordinates on disk.
const fields=9;
export function packInputs(inputs){
 const packed=new Float64Array(inputs.length*fields);
 for(let i=0;i<inputs.length;i++)for(let j=0;j<fields;j++)packed[i*fields+j]=inputs[i][j]??NaN;
 return packed;
}
export function unpackInputs(packed){
 if(!(packed instanceof Float64Array))return packed;
 const rows=new Array(packed.length/fields);
 for(let i=0;i<rows.length;i++){
  const row=new Array(fields);
  for(let j=0;j<fields;j++){
   const v=packed[i*fields+j];row[j]=Number.isNaN(v)?undefined:v;
  }
  rows[i]=row;
 }
 return rows;
}
export async function readArchive(key){
 const result=await transact(false,s=>{
  const q=s.get(key);
  if(key==='save')q.onsuccess=()=>{
   const value=q.result;
   if(value?.frame){
    const saved=s.get(value.frame);
    saved.onsuccess=()=>{value.data=saved.result;};
   }
  };
  return q;
 });
 if(result?.tape)result.tape.inputs=unpackInputs(result.tape.inputs);
 return result;
}
const keyframe=(id,t)=>'clip/'+id+'/'+t;
export const fetchFrame=(id,t)=>readArchive(keyframe(id,t));
export async function storeBattle(g,finished=false,checkpoint=false){
 const tape=journals.get(g);
 if(!tape||!tape.ticks||finished!==(g.winner!==null))return false;
 // Once the transaction opens, snapshot and IDB put both run synchronously
 // in this step. Share the object-store entry with the replay rather than
 // serializing a second copy of the whole world for a concurrent auto-save.
 const saved=await transact(true,s=>{
  if(tape!==journals.get(g)||finished!==(g.winner!==null))return;
  const meta={id:tape.id,format:RECORD_FORMAT,mode:g.config.mode,map:g.config.map,time:g.time,at:Date.now(),
   faction:g.faction(g.config.playerTeam),winner:g.winner};
  const name=finished?'replay':'save';
  const inputs=packInputs(tape.inputs),cuts=tape.cuts.slice();
  const payload={meta,tape:{...tape,inputs,cuts}};
  if(!finished){
   const state=snapshot(g);
   if(checkpoint){
    const frame=payload.frame=keyframe(tape.id,tape.ticks);
    state.eventCount=tape.events.length;
    s.put(state,frame);
    if(cuts.at(-1)!==tape.ticks)cuts.push(tape.ticks);
    if(cuts.length>60)s.delete(keyframe(tape.id,cuts.shift()));
   }else payload.data=state;
  }
  s.put(payload,name);s.put(meta,name+'Meta');
  if(finished){
   const q=s.get('saveMeta');
   q.onsuccess=()=>{if(q.result?.id===meta.id){s.delete('save');s.delete('saveMeta');}};
  }
  return {result:cuts};
 });
 if(saved&&checkpoint)tape.cuts=saved;
 return !!saved;
}
export async function pruneArchives(){
 // Keep the interrupted game and the last finished replay independent.
 await transact(true,s=>{
  const active=new Set();
  for(const name of ['saveMeta','replayMeta']){
   const request=s.get(name);request.onsuccess=()=>active.add(request.result?.id);
  }
  const keys=s.getAllKeys();
  keys.onsuccess=()=>{for(const key of keys.result)if(key.startsWith('clip/')&&!active.has(key.split('/')[1]))s.delete(key);};
 });
}
