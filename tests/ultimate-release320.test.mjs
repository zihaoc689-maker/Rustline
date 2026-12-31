import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {ULTIMATES} from '../ultimate-rules.js';
import {commandUltimate,updateUltimates,ultimateTarget} from '../ultimates.js';
import {supportAccount,updateSupportCommander,setAutomaticSupport,SUPPORTS} from '../tactical-support.js';
import {factionSupportDefinition} from '../faction-support.js';
import {airstrikeRearClear} from '../fortifications.js';
import {attachIncendiaryBurn,updateIncendiaryFire} from '../incendiary-support.js';
import {snapshot,restore,startRecording,recordInput,openPlayback} from '../battle-archive.js';
const setup=(side='US',config={})=>new Game({mode:'ArmorConflict',map:10,leftFaction:side,rightFaction:'Pacific',playerTeam:0,seed:3320,...config});
const centre=g=>({x:g.width/2,z:g.depth/2});
function arm(g,team=0,owner){
 const a=supportAccount(g,team,owner);
 g.state.time=180;g.state.support.points[a.slot]=5000;
 const card=factionSupportDefinition(g,team,'nuke',SUPPORTS.nuke,owner);
 const p=g.requestSupport(team,'nuke',card.targeted?centre(g):undefined,owner);
 assert.ok(p.ok,p.reason);return g.state.ultimates.find(u=>u.id===p.supportId);
}
for(const [side,info] of Object.entries(ULTIMATES)){
 test(side+' uses the paid ultimate account once, respects pause and resumes the deployment',()=>{
  const g=setup(side),a=supportAccount(g,0);
  assert.equal(g.config.ultimateMode,'faction');
  assert.equal(a.nukeLimit,null);assert.equal(a.readyAt.nuke,180);
  g.state.support.points[0]=5000;g.state.time=179.999;
  assert.equal(g.requestSupport(0,'nuke',centre(g)).ok,false);
  assert.equal(g.state.support.points[0],5000);
  g.state.time=180;
  const card=factionSupportDefinition(g,0,'nuke',SUPPORTS.nuke);
  assert.equal(card.targeted,!['rolling','swarm'].includes(info.kind));
  if(card.targeted)assert.equal(g.requestSupport(0,'nuke',{}).ok,false);
  const u=arm(g);
  assert.equal(u.kind,info.kind);assert.equal(a.readyAt.nuke,360);assert.equal(g.state.nuclearStrike,null);
  assert.equal(g.state.support.points[0],0);assert.equal(supportAccount(g,0).nukeRemaining,null);
  g.state.paused=true;updateUltimates(g,8);assert.equal(u.age,0);
  g.state.paused=false;const clone=restore(setup(side),structuredClone(snapshot(g)));
  for(const q of [g,clone]){
   q.state.time+=info.warning;
   updateUltimates(q,info.warning);assert.equal(q.state.ultimates[0].phase,'active');
   q.state.support.points[0]=5000;assert.equal(q.requestSupport(0,'nuke',centre(q)).ok,false);
  }
  assert.equal(clone.rng,g.rng);
  assert.equal(clone.state.ultimates[0].kind,info.kind);
  g.finish(1);assert.equal(g.state.ultimates.length,0);
 });
}
test('Classic, disabled, and breach games keep mutually exclusive options',()=>{
 const g=setup('Russia',{ultimateMode:'classic'});
 g.state.support.points[0]=5000;assert.equal(g.requestSupport(0,'nuke').ok,true);
 assert.equal(g.state.nuclearStrike.remaining,10);
 for(const c of [{ultimateMode:'off'},{mode:'Breakthrough'}]){
  const q=setup('Europe',c);q.state.support.points[0]=9000;q.state.time=210;
  assert.equal(q.requestSupport(0,'nuke',centre(q)).ok,false);
  assert.equal(q.state.support.points[0],9000);assert.equal(setAutomaticSupport(q,0,'nuke',true),false);
 }
 const old=structuredClone(snapshot(g));delete old.game.config.ultimateMode;delete old.game.state.ultimates;
 assert.equal(restore(setup(),old).config.ultimateMode,'classic');
});
test('Different forms of opposing ultimates may overlap, no shared lock. No allied retask.',()=>{
 const g=setup(),b=arm(g),s=arm(g,1);
 assert.equal(g.state.ultimates.length,2);
 assert.equal(b.team,0);assert.equal(s.team,1);g.state.time+=7;updateUltimates(g,7);
 assert.equal(commandUltimate(g,s,centre(g),1).ok,false);
});
test('AI respects rear protection for the hunting drones while rolling covers the entire field',()=>{
 for(const style of ['balanced','save','custom'])for(const side of ['US','Pacific']){
  const g=setup(side,{supportPlan:{style,order:['nuke']}});
  g.state.time=181;g.state.support.points[0]=6000;
  for(const k in g.state.support.autoEnabled[0])g.state.support.autoEnabled[0][k]=k==='nuke';
  for(const x of g.units)x.x=x.team?g.width-100:g.width-310;
  updateSupportCommander(g);
  if(side==='US'){
   assert.equal(g.state.support.points[0],1000);assert.equal(g.state.ultimates[0].kind,'rolling');continue;
  }
  assert.equal(g.state.support.points[0],6000);assert.equal(g.state.ultimates.length,0);
  for(const a of g.units)a.x=g.width*.52;
  g.state.time+=15;updateSupportCommander(g);
  assert.equal(g.state.ultimates.length,1);assert.equal(g.state.ultimates[0].automatic,true);
 }
});
test('All three bombers take off together and cover both rear positions from either side',()=>{
 for(const map of [10,11,12])for(const team of [0,1]){
  const g=setup('US',{map,rightFaction:'US'});const u=arm(g,team);
  assert.deepEqual(u.area,{...centre(g),width:g.width,depth:g.depth});
  assert.equal(u.dir,team?-1:1);assert.equal(u.planes.length,3);
  const [north,lead,south]=u.planes;
  assert.equal(north.firstShotAt,south.firstShotAt);
  assert.ok((lead.x-north.x)*u.dir>=800);
  assert.ok(Math.abs(north.x-south.x)<1e-6);
  for(const p of u.planes){
   assert.equal(p.model,'b2');assert.equal(p.targets.length,192);
   assert.ok(p.targets.some(q=>!airstrikeRearClear(g,team,q)));
   assert.ok(p.targets.some(q=>!airstrikeRearClear(g,1-team,q)));
  }
 }
});
test('Three coalition accounts spend independently, boss damage accumulates by purchase, not projectile',()=>{
 const g=setup('Europe',{mode:'Monster',coalitionLanes:['US','Europe','Pacific'],playerLane:2});
 for(const f of g.coalitionFactions){arm(g,0,f);assert.equal(supportAccount(g,0,f).nukeRemaining,2);assert.equal(supportAccount(g,0,f).readyAt.nuke,360)}
 assert.equal(g.state.ultimates.length,3);
 const p=centre(g),boss=g.spawnUnit(1,{kind:'monster',monsterVariant:'overlord',...p});
 const max=boss.maxHp;
 for(const id of [1,2]){
  const attacker={...p,team:0,ultimateId:id,ownerFaction:'US'};
  for(let n=0;n<8;n++)g.hit(boss,max*.11,{attacker,kind:'blast'});
  assert.equal(boss.hp,max*(1-id*.25));
 }
});
test('No farming points through attached flames or wounded bleed-out',()=>{
 const g=setup('BrokenBanner');
 const t=g.spawnUnit(1,{...centre(g)}),s={...centre(g),team:0,ownerFaction:'BrokenBanner',ultimateId:79,ultimateKind:'tide'};
 t.hp=1;const before=g.state.support.points[0];
 attachIncendiaryBurn(g,t,s);updateIncendiaryFire(g,1);
 assert.equal(t.state,'death');assert.equal(g.state.support.points[0],before);
 const v=g.spawnUnit(1,{...centre(g)});g.downUnit(v,s,true);g.killUnit(v);
 assert.equal(g.state.support.points[0],before);
});
test('An autonomous swarm survives a mid-flight playback seek and one instruction costs no extra credits',async()=>{
 const g=setup('Pacific');const u=arm(g);g.state.time+=5;updateUltimates(g,5);
 const tape=startRecording(g);
 recordInput(g,{});g.step(1/60,{});
 const frame=structuredClone(snapshot(g));tape.cuts=[1];assert.equal(u.drones.length,18);
 const p={x:g.width*.42,z:g.depth*.26};
 assert.equal(commandUltimate(g,u,p,2).ok,false);
 assert.equal(tape.events.length,0);assert.equal(g.state.support.points[0],0);
 for(let i=0;i<24;i++){recordInput(g,{});g.step(1/60,{})}
 const movie=setup('US'),player=openPlayback(movie,tape);
 await player.jump(25,async()=>structuredClone(frame));
 assert.equal(player.tick,25);
 assert.deepEqual(movie.state.ultimates[0].drones,u.drones);
 assert.equal(movie.rng,g.rng);
});
test('Scaled price uses one value for the card and purchase; unlimited calls still require funds and cooldown',()=>{
 const g=setup('Europe',{supportPrice:.75});
 assert.equal(factionSupportDefinition(g,0,'nuke',SUPPORTS.nuke).cost,3750);
 g.state.time=180;g.state.support.points[0]=11250;
 for(let n=0;n<2;n++){
  assert.ok(g.requestSupport(0,'nuke',centre(g)).ok);
  g.state.time+=180;updateUltimates(g,180);
 }
 assert.equal(supportAccount(g,0).nukeRemaining,null);assert.equal(supportAccount(g,1).nukeRemaining,null);
 assert.equal(g.state.support.points[0],3750);
 assert.ok(g.requestSupport(0,'nuke',centre(g)).ok);
 assert.equal(g.state.support.points[0],0);
 assert.equal(g.requestSupport(0,'nuke',centre(g)).ok,false);
});
