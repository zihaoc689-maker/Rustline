import {gateAt,gateIndex,bagAt,SIEGE_RULES} from './horde-siege.js';
import {clamp} from './catalog.js';

export const SIEGE_STAGES=Object.freeze([
 {at:0,name:'摸清方向',activeCap:108,fronts:1,period:0,throwers:0},
 {at:90,name:'先锋突袭',activeCap:108,fronts:1,period:45,throwers:1},
 {at:180,name:'双路佯攻',activeCap:144,fronts:2,period:45,throwers:2},
 {at:360,name:'夹击缺口',activeCap:168,fronts:3,period:40,throwers:3},
 {at:600,name:'三面合围',activeCap:198,fronts:3,period:30,throwers:3},
 {at:900,name:'首领决战',activeCap:198,fronts:1,period:0,throwers:0},
].map(Object.freeze));
const fronts=['east','north','south'];
const EPS=1e-7;
export function siegeStage(time){
 for(let i=SIEGE_STAGES.length-1;i>0;i--)if(time+EPS>=SIEGE_STAGES[i].at)return SIEGE_STAGES[i];
 return SIEGE_STAGES[0];
}
function waveAt(at,id){
 const stage=siegeStage(at),index=id%3;
 // Three themed assaults share the existing 18 s callouts and the same
 // roster as their corresponding siege, not three extra sets of specials.
 const primary=!stage.period?'north':at===750?'north':at===810?'south':at===870?'east':fronts[index];
 const primaryIndex=fronts.indexOf(primary);
 const lanes=Array.from({length:stage.fronts},(_,i)=>fronts[(primaryIndex+i)%3]);
 const wave={id,at,primary,lanes,name:stage.name,groups:[],shift:0};
 const add=(front,variant,role,count,offset=0)=>{
  const gate=gateIndex(front,id%2===0);
  wave.groups.push({front,variant,role,count,gate,offset});
 };
 if(!stage.period){
  add(primary,'brute','breacher',3);
  return wave;
 }
 // A screen reaches the outer line shortly before the exposed thrower.
 // These are regular members of the same wave, without extra HP or abilities.
 for(let i=0;i<stage.throwers;i++){
  const delay=stage.at===180&&i===0?6:0;
  add(lanes[i],'titan','thrower',1,delay);
  if(stage.at!==180||i===0){
   add(lanes[i],'brute',null,3,delay-2.4);
   // The southern gate opens onto a longer firing line. Its second rank
   // consists of ordinary, non-throwing titans, paid for out of the same cap.
   if(lanes[i]==='south'&&stage.at>=360)add(lanes[i],'titan',null,2,delay-1.2);
  }
 }
 if(stage.fronts===1){
  add(primary,'brute','breacher',3);
 }else if(stage.fronts===2){
  add(lanes[1],'walker',null,10);
  add(primary,'brute','breacher',3,6);
 }else{
  add(primary,'brute','breacher',stage.at===600?4:3);
  add(lanes[1],'brute','breacher',2);
  add(lanes[1],'walker',null,5);
  const raid=at===810?'south':lanes[2];
  add(raid,'runner','raider',SIEGE_RULES.PACK_LIMIT);
  // A second pack follows the main breachers after minute twelve. Keep the
  // two packs on distinct approaches, even in the southern themed assault.
  if(at>=720)add(raid===primary?lanes[1]:primary,'runner','raider',SIEGE_RULES.PACK_LIMIT,3);
 }
 return wave;
}
export function createSiege(){
 const waves=[waveAt(10,0)];
 for(const [index,stage] of SIEGE_STAGES.entries())if(stage.period){
  for(let at=stage.at;at<SIEGE_STAGES[index+1].at;at+=stage.period)waves.push(waveAt(at,waves.length));
 }
 return {waves,next:0,notBefore:{},casts:[],stones:[],alert:null,reserved:0,nextScan:0};
}

// Compute time to the first crossing of the outer engagement ring along a
// real, navigable polyline. Weather/mud and each type's walk speed are sampled
// along the route. The long eastern approach is sent first.
export function travelToFront(game,unit,path,approach){
 const tower=game.state.signalTower,range=SIEGE_RULES.RANGE;
 let x=unit.x,z=unit.z,seconds=0;
 if(Math.hypot(x-tower.x,z-tower.z)<=range)return 0;
 const body={kind:'monster',monsterVariant:unit.monsterVariant,x,z,h:0};
 for(const to of path){
  const vx=to.x-x,vz=to.z-z,length=Math.hypot(vx,vz);
  if(length<1e-6)continue;
  const dx=vx/length,dz=vz/length,a=x-tower.x,b=z-tower.z;
  const along=-(a*dx+b*dz),lateral=a*dz-b*dx;
  const entry=along>0&&Math.abs(lateral)<=range?along-Math.sqrt(Math.max(0,range*range-lateral*lateral)):Infinity;
  const span=Math.min(length,Math.max(0,entry));
  const pieces=Math.max(1,Math.ceil(span/160));
  for(let i=0;i<pieces;i++){
   const s=span*(i+.5)/pieces;
   body.x=x+dx*s;body.z=z+dz*s;
   seconds+=span/pieces/Math.max(1,game.moveSpeed(body));
  }
  if(approach)approach.push({x:x+dx*span,z:z+dz*span});
  if(entry<=length)return seconds;
  x=to.x;z=to.z;
 }
 return Infinity;
}
function gateFor(game,group){
 if(!group.role||group.role==='thrower')return game.state.signalTower;
 if(group.role==='breacher'&&!bagAt(game,group.gate)){
  const other=gateIndex(group.front,group.gate===gateIndex(group.front));
  if(bagAt(game,other))group.gate=other;
 }
 return gateAt(game.state.signalTower,group.gate,group.role==='raider'?585:487);
}
function prepare(game,wave,profiles){
 // The closest clear entrance on each side is the spearhead. Other entrance
 // points remain available for the background pressure on that lane.
 const tower=game.state.signalTower;
 for(const group of wave.groups){
  const goal=gateFor(game,group),variant=group.variant;
  let entries=game.map.hordeEntries.filter(e=>e.side===group.front);
  // A straight eastern column spends most of the approach exposed on the main
  // road. Rotate between that road and the two real service yards. Keep each
  // wave together and use the longer route for the departure calculation.
  if(group.front==='east'&&wave.at!==870&&wave.id%4!==3){
   const side=wave.id%2?-1:1;
   entries=entries.filter(e=>(e.z-tower.z)*side>0);
   group.via={x:tower.x+1270,z:tower.z+side*1680,until:wave.at+10};
  }
  let best=Infinity;
  for(const entry of entries){
   const unit={kind:'monster',monsterVariant:variant,team:game.state.monsterTeam,x:entry.x,z:entry.z,radius:profiles[variant].radius};
   const route=game.route(unit,group.via??goal);
   if(group.via&&route.length){
    route.push(...(group.tail??=game.route({...unit,...group.via},goal)));
   }
   const approach=group.role?[]:undefined;
   const journey=travelToFront(game,unit,route,approach);
   if(journey<best){best=journey;group.entry=entry;group.approach=approach;}
  }
  if(!group.entry){
   group.entry=entries[0];
   best=Math.max(0,Math.hypot(group.entry.x-tower.x,group.entry.z-tower.z)-SIEGE_RULES.RANGE)/profiles[variant].speed;
  }
  group.travel=best;
  group.launchAt=wave.at+group.offset-best;
 }
 wave.planned=true;
}
function observeFront(game,wave){
 const tower=game.state.signalTower;
 let lag=0;
 for(const group of wave.groups){
  if(!group.leaderId||group.crossedAt!=null)continue;
  const unit=game.units.find(u=>u.id===group.leaderId&&u.hp>0);
  if(!unit){group.leaderId=null;continue;}
  if(Math.hypot(unit.x-tower.x,unit.z-tower.z)<=SIEGE_RULES.RANGE){
   group.crossedAt=game.time;
   game.emit('siegeArrival',{wave:wave.id,front:group.front,unitId:unit.id,role:group.role,at:wave.at+group.offset});
  }else if(unit.navPath?.length&&group.travel>12){
   const remaining=unit.siegeVia?unit.navPath.concat(group.tail??[]):unit.navPath;
   const left=travelToFront(game,unit,remaining);
   if(Number.isFinite(left))lag=Math.max(lag,game.time+left-wave.at-group.offset);
  }
 }
 // Mild traffic can hold the shorter lanes briefly. Destroyed or completely
 // blocked vanguards never stop the clock for other lanes. Do not move the
 // deadline backwards if the tracked leader is killed or reaches the ring.
 wave.shift=clamp(Math.max(wave.shift,lag),0,3);
}
function deployGroup(game,wave,group,count){
 const entry=group.entry,pack=group.role==='raider'?{gate:group.gate}:null;
 for(let i=0;i<count;i++){
  const shift=Math.ceil(i/2)*(i%2?1:-1)*53;
  const x=entry.x+(entry.side==='east'?0:shift);
  const z=entry.z+(entry.side==='east'?shift:0);
  const unit=game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant:group.variant,x,z});
  unit.hordeFront=group.front;unit.siegeWave=wave.id;
  if(group.via)unit.siegeVia=group.via;
  if(group.role){
   unit.siegeRole=group.role;unit.siegeGate=group.gate;
   if(pack)unit.siegePack=pack;
  }
  if(i===0)group.leaderId=unit.id;
 }
 group.deployedAt=game.time;group.deployed=count;
 game.state.horde.totalSpawned+=count;
 game.emit('siegeReinforcements',{wave:wave.id,front:group.front,count,role:group.role,at:wave.at,entry});
}
export function scheduleSiege(game,profiles,ordinaryCap){
 const h=game.state.horde,s=h.siege,now=game.time;
 if(!s||s.nextScan>now+EPS||game.state.nextMonster===Infinity||!game.route||!game.moveSpeed)return;
 s.nextScan=now+.2;s.reserved=0;
 const cap=Math.min(ordinaryCap,siegeStage(now).activeCap);
 let room=Math.max(0,cap-game.monsterCount());
 if(s.alert&&now>=s.alert.until)s.alert=null;
 for(let i=s.next;i<s.waves.length;i++){
  const wave=s.waves[i];
  if(wave.at>now+65)break;
  if(wave.at+12<now){
   s.next=i+1;continue;
  }
  if(!wave.planned)prepare(game,wave,profiles);
  observeFront(game,wave);
  if(!wave.warned&&now+EPS>=wave.at-SIEGE_RULES.ALERT&&now<wave.at+EPS){
   wave.warned=true;
   s.alert={id:wave.id,at:wave.at,until:wave.at+8,front:wave.primary,name:wave.name,lanes:wave.lanes,
    groups:wave.groups.filter(g=>g.role).map(({front,role,count,entry,approach})=>({front,role,count,x:entry.x,z:entry.z,approach}))};
   game.emit('siegeWarning',{...s.alert});
  }
  for(const group of wave.groups){
   if(group.deployedAt!=null)continue;
   const due=group.launchAt+wave.shift;
   if(due>now+EPS){
    if(due<=now+20||group.role==='thrower'&&due<=now+32)s.reserved+=group.count;
    continue;
   }
   if(now>due+2.2){group.deployedAt=now;group.deployed=0;continue;}
   // Keep room for the announced throwers before accepting an ordinary escort.
   const pending=group.role==='thrower'?0:wave.groups.filter(g=>g.role==='thrower'&&g.deployedAt==null).length;
   if(room<=pending)continue;
   const count=Math.min(room-pending,group.count);
   deployGroup(game,wave,group,count);room-=count;
  }
 }
}
