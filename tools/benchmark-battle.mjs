import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=resolve(process.argv[2]??fileURLToPath(new URL('../',import.meta.url)));
const steps=Number(process.argv[3]??360),step=1/60;
if(!Number.isInteger(steps)||steps<1)throw new Error('Pass a positive integer step count');
const load=name=>import(pathToFileURL(resolve(root,name)).href);
const {Game}=await load('engine.js');
const {createAirstrike}=await load('air-support.js');
const {GameAudio}=await load('audio.js');
const {Renderer}=await load('renderer.js');
const {drawA10CannonImpact}=await load('aircraft-art.js');
const {drawCannonBlast}=await load('vehicle-art.js');

// Extra CPU fixture: two full custom armies, vehicle calls, debris, smoke
// and simultaneous support flights. The first two fixtures keep their
// original fixed seeds and sizes to compare older revisions.
function armorBattle(stress=false){
 const game=new Game({mode:'ArmorConflict',map:10,leftFaction:'US',rightFaction:'Europe',playerTeam:-1,seed:289,...(stress?{armyScale:1.5,supplyRate:1.5,weather:'night',supportPlan:{style:'balanced'}}:{})});
 game.state.nextVehicle=[Infinity,Infinity];
 for(const team of [0,1]){
  while(game.armorConflictInfantryCount(team)<(stress?96:64))game.spawnUnit(team);
  const troops=game.units.filter(unit=>unit.team===team&&unit.kind==='human');
  for(const [i,unit] of troops.entries()){
   unit.x=game.width/2+(team?1:-1)*(225+Math.floor(i/16)*145);
   unit.z=game.depth/2+(i%16-7.5)*104;
   game.resolveCover(unit,0,0);
  }
 }
 if(stress)for(const team of [0,1]){
  game.state.support.points[team]=1200;
  game.requestSupport(team,'armor',{x:game.width/2,z:game.depth/2});
  game.requestSupport(team,'a10',{x:game.width/2,z:game.depth/2});
 }
 return game;
}

function lateHorde(){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:289});
 game.spectate();
 game.state.time=899;
 game.state.nextMonster=Infinity;
 const tower=game.state.signalTower;
 for(const [i,unit] of game.units.filter(unit=>unit.kind==='human').entries()){
  const angle=i*Math.PI/36,radius=230+Math.floor(i/24)*100;
  unit.x=tower.x+Math.cos(angle)*radius;
  unit.z=tower.z+Math.sin(angle)*radius;
  game.resolveCover(unit,0,0);
 }
 const enemies=game.units.filter(unit=>unit.kind==='monster');
 const fronts=['east','north','south'],variants=['walker','runner','brute','titan'];
 while(enemies.length<375)enemies.push(game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant:variants[enemies.length%4]}));
 for(const [i,unit] of enemies.entries()){
  const group=Math.floor(i/125),side=fronts[group],row=Math.floor(i%125/15),column=i%15-7;
  unit.x=tower.x+(side==='east'?380+row*84:column*65);
  unit.z=tower.z+(side==='east'?column*64:(side==='north'?-1:1)*(420+row*84));
  unit.hordeFront=side;
  game.resolveCover(unit,0,0);
 }
 for(const faction of ['us','ru','eu']){
  game.supports.push(createAirstrike(game,0,{x:tower.x+600,z:tower.z},++game.id,faction));
 }
 return game;
}

function measure(makeScenario){
 const game=makeScenario(),initialUnits=game.units.length,times=[];
 const peaks={projectiles:0,effects:0,actors:initialUnits};
 let shots=0;
 for(let frame=0;frame<steps;frame++){
  const started=performance.now();
  game.step(step,{});
  times.push(performance.now()-started);
  peaks.projectiles=Math.max(peaks.projectiles,game.bullets.length+game.supports.reduce((n,support)=>n+(support.projectiles?.length??0),0));
  peaks.effects=Math.max(peaks.effects,game.effects.length);
  peaks.actors=Math.max(peaks.actors,game.combatants().length);
  shots+=game.events.filter(event=>event.type==='shot').length;
  game.events.length=0;
 }
 times.sort((a,b)=>a-b);
 const percentile=fraction=>Number(times[Math.min(times.length-1,Math.floor(times.length*fraction))].toFixed(3));
 const outcome={kills:game.state.kills,towerHp:game.state.signalTower?.hp,shots,units:game.units.map(unit=>[unit.id,unit.x,unit.z,unit.hp,unit.targetId])};
 return {initialUnits,finalUnits:game.units.length,peaks,shots,p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99),
  overFrameBudget:times.filter(t=>t>1000/60).length,totalMs:Number(times.reduce((sum,ms)=>sum+ms,0).toFixed(3)),outcomeSHA256:createHash('sha256').update(JSON.stringify(outcome)).digest('hex')};
}

async function presentationWork(){
 const paint=zoom=>{
  let commands=0;
  const record=()=>commands++;
  const renderer=Object.assign(Object.create(Renderer.prototype),{camera:{zoom},width:1440,height:900,
   ctx:{save(){},restore(){}},line:record,rect:record,poly:record,groundRing:record,
   project:(x,z,h=0)=>({x:720+x*zoom,y:450+(z*.68-h)*zoom,scale:zoom})});
  for(let i=0;i<32;i++){
   drawA10CannonImpact(renderer,{sourceId:i,x:200,z:120,h:0,life:1,duration:1.1});
   drawCannonBlast(renderer,{x:200,z:120,life:.39,duration:.55,radius:260});
  }
  return commands;
 };
 const audio=new GameAudio(),node=()=>({connect(){},gain:{value:0},pan:{value:0}});
 audio.output={};
 audio.context={state:'running',createGain:node,createStereoPanner:node,createBufferSource(){return {...node(),start(){}};}};
 audio.buffers.set('AK',{});
 const shots=Array.from({length:120},(_,i)=>({type:'shot',weapon:'AK',x:i%3===0?2800:i%3===1?5100:900,z:400}));
 await audio.handle(shots,{x:3000,z:400});
 return {normalDrawCommands:paint(1),overviewDrawCommands:paint(.45),reportEvents:shots.length,audioVoices:audio.active};
}

const stress=process.argv.includes('--stress');
const results={steps,armorConflict:measure(armorBattle),lateMonster:measure(lateHorde),presentation:await presentationWork()};
if(stress)results.extendedArmor=measure(()=>armorBattle(true));
console.log(JSON.stringify(results,null,2));
