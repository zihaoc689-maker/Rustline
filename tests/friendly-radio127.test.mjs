import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {GameAudio} from '../audio.js';
import {SupportRadio,FACTION_RADIO,RADIO_GAIN} from '../radio.js';
import {deployPendingSupport} from '../tactical-support.js';

const arrived=(kind='armor',supportId=1,team=0)=>({type:'supportArrived',kind,supportId,team});
function scene(receiverTeam=null){
 const sources=[],node=()=>({connect(){},disconnect(){this.disconnected=true;}}),context={state:'running',currentTime:3,createGain:()=>({...node(),gain:{value:0}}),createBufferSource(){const source={...node(),start(){this.started=true;},stop(){this.stopped=true;this.onended?.();}};sources.push(source);return source;}};
 const radio=new SupportRadio({context:()=>context,output:()=>({}),enabled:()=>true,receiverTeam});for(const kind of ['armor','tank','a10','missile','incendiary',...Object.keys(FACTION_RADIO)])radio.buffers.set(kind,{duration:2});return {radio,sources,context};
}
const ready=async radio=>{if(radio.current?.promise)await radio.current.promise;};
const game=(team=0,player)=>({config:{playerTeam:team},player,state:{paused:false,winner:null}});

test('unknown affiliation and unaffiliated spectator never accept radio from either army',()=>{
 const {radio}=scene();for(const team of [0,1])for(const kind of ['armor','tank','a10','missile','incendiary'])assert.equal(radio.enqueue(arrived(kind,1,team)),false);
 assert.equal(radio.seen.size,0);assert.equal(radio.current,null);radio.sync(game(-1));assert.equal(radio.state.receiverTeam,null);assert.equal(radio.enqueue(arrived()),false);
});

test('both receiver teams accept only their own entries, without enemy dedup keys swallowing a matching friendly ID',async()=>{
 for(const team of [0,1]){
  const {radio,sources}=scene(team);assert.equal(radio.enqueue(arrived('armor',7,1-team)),false);assert.equal(radio.seen.size,0);assert.equal(radio.enqueue(arrived('armor',7,team)),true);await ready(radio);
  const current=radio.current;assert.equal(sources.length,1);assert.equal(current.gain.gain.value,6.3);assert.equal(RADIO_GAIN,6.3);
  for(const kind of ['armor','tank','a10','missile','incendiary'])assert.equal(radio.enqueue(arrived(kind,8,1-team)),false);
  assert.equal(radio.current,current);assert.equal(sources[0].stopped,undefined);assert.equal(radio.queue.length,0);assert.equal(radio.seen.size,1);
 }
});

test('controlled unit takes priority, while death and tab spectating retain the configured friendly army',()=>{
 const {radio}=scene();const g=game(0,{team:1,hp:0});radio.sync(g);assert.equal(radio.receiverTeam,1);
 g.config.playerTeam=1;g.player=null;radio.sync(g);assert.equal(radio.receiverTeam,1);g.spectating=true;radio.sync(g);assert.equal(radio.receiverTeam,1);
 g.config.playerTeam=-1;radio.sync(g);assert.equal(radio.receiverTeam,null);g.player={team:0};radio.sync(g);assert.equal(radio.receiverTeam,0);
});

test('changing receiver cancels current and queued old-team reports before the new team speaks',async()=>{
 const {radio,sources}=scene(0);radio.enqueue(arrived('armor',1,0));await ready(radio);radio.enqueue(arrived('tank',2,0));const old=sources[0];
 radio.setReceiverTeam(1);assert.equal(old.stopped,true);assert.equal(old.disconnected,true);assert.equal(radio.current,null);assert.equal(radio.queue.length,0);
 assert.equal(radio.enqueue(arrived('tank',2,0)),false);assert.equal(radio.enqueue(arrived('a10',1,1)),true);await ready(radio);assert.equal(radio.current.team,1);assert.equal(sources.length,2);
});

test('an old decode completing after affiliation changes cannot resurrect a foreign voice',async()=>{
 const {radio,sources}=scene(0);let release;radio.buffer=()=>new Promise(resolve=>release=resolve);radio.enqueue(arrived('armor',1,0));const old=radio.current.promise;
 radio.sync(game(1));release({duration:2});await old;assert.equal(sources.length,0);assert.equal(radio.current,null);assert.equal(radio.queue.length,0);
 radio.buffer=async()=>({duration:2});assert.equal(radio.enqueue(arrived('tank',2,1)),true);await ready(radio);assert.equal(sources.length,1);assert.equal(radio.current.team,1);
});

test('actual support calls retain only physical entry events and only the selected army reaches audio',async()=>{
 for(const team of [0,1]){
  const g=new Game({mode:'Battle',playerTeam:team,seed:127}),a=new GameAudio(),s=scene();a.context=s.context;a.output={};a.radio.buffers=s.radio.buffers;g.state.paused=true;g.state.support.points=[2000,2000];g.events=[];
  const x=g.width/2,z=g.depth/2,target={x,z,areas:[{x:x-300,z},{x,z},{x:x+300,z}]};
  for(const army of [0,1])for(const kind of ['armor','a10','missile','tank','incendiary'])assert.ok(g.requestSupport(army,kind,target).ok);
  g.state.time=3;deployPendingSupport(g);
  const entries=g.events.filter(e=>e.type==='supportArrived');assert.equal(entries.length,9);a.radio.sync(g);const result=await a.handle(entries);await ready(a.radio);
  const accepted=entries.filter((e,i)=>result[i]).map(e=>e.kind);
  assert.deepEqual(accepted,team===0?['armor','a10','missile','incendiary','tank']:['armor','a10','incendiary','tank']);
  assert.equal(a.radio.current?.team,team);assert.ok(a.radio.queue.every(e=>e.team===team));assert.equal(a.radio.queue.filter(e=>e.kind==='incendiary').length,1);
  await a.handle([{type:'start'}]);assert.equal(a.radio.receiverTeam,team);assert.equal(a.radio.current,null);assert.equal(a.radio.queue.length,0);
 }
});

test('coalition radio routes missiles and instant grants to their selected faction only',async()=>{
 for(const playerFaction of ['US','Russia','Europe']){
  const g=new Game({mode:'Monster',playerFaction,seed:175}),audio=new GameAudio();
  const {context,radio}=scene();audio.context=context;audio.output={};audio.radio.buffers=radio.buffers;
  g.state.support.points=[400,400,400];
  for(const faction of ['US','Russia','Europe']){
   assert.ok(g.requestSupport(0,'missile',{x:g.width*.7,z:g.depth/2},faction).ok);
  }
  const events=g.events.filter(e=>e.type==='start'||e.type==='supportArrived'||(e.type==='supportCalled'&&e.affectedUnits>0));
  const fx=[];audio.play=async(name)=>{fx.push(name);return true;};
  await audio.updateVoices(g);
  const plays=await audio.handle([...events,{type:'explosion',team:0,ownerFaction:'US',kind:'missile'}]);
  await ready(audio.radio);
  assert.equal(events[0].type,'start');
  assert.deepEqual(events.slice(1).map(e=>e.ownerFaction),['US','Russia','Europe']);
  assert.deepEqual(events.slice(1).filter((_,index)=>plays[index+1]).map(e=>e.ownerFaction),[playerFaction]);
  assert.equal(audio.radio.playedCount,1);
  assert.equal(audio.radio.current?.ownerFaction,playerFaction);
  assert.equal(audio.radio.queue.length,0);
  assert.deepEqual(fx,['menu','explosion']);
  assert.equal(audio.radio.enqueue(arrived('missile',500)),false);
 }
});

test('changing coalition faction within the same team clears its active and queued reports',async()=>{
 const {radio,sources}=scene();
 const g={...game(0),coalition:true};g.config.playerFaction='US';radio.sync(g);
 assert.equal(radio.enqueue({...arrived('armor',1),ownerFaction:'US'}),true);await ready(radio);
 assert.equal(radio.enqueue({...arrived('missile',2),ownerFaction:'US'}),true);
 g.config.playerFaction='Russia';radio.sync(g);
 assert.equal(sources[0].stopped,true);
 assert.equal(radio.current,null);assert.equal(radio.queue.length,0);
 assert.equal(radio.enqueue({...arrived('missile',2),ownerFaction:'Russia'}),true);await ready(radio);
 assert.equal(radio.current.ownerFaction,'Russia');
 assert.equal(sources.length,2);
});

test('an in-flight coalition voice decode rechecks selected ownership before starting',async()=>{
 const {radio,sources}=scene();
 const g={...game(0),coalition:true};g.config.playerFaction='Europe';radio.sync(g);
 let release;radio.buffer=()=>new Promise(resolve=>release=resolve);
 assert.equal(radio.enqueue({...arrived('missile',1),ownerFaction:'Europe'}),true);
 const pending=radio.current.promise;g.config.playerFaction='US';
 release({duration:2});assert.equal(await pending,false);
 assert.equal(sources.length,0);assert.equal(radio.current,null);
});
