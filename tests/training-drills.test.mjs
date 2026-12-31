import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {spawnBullets} from '../ballistics.js';
import {trainingKey,refillTraining} from '../training-drills.js';
import {supportAccount,SUPPORTS} from '../tactical-support.js';
import {factionSupportDefinition} from '../faction-support.js';
import {reportProjectileContact} from '../battle-report.js';
const scene=(drill={},side='US',enemy='Russia')=>new Game({training:true,seed:8234,leftFaction:side,rightFaction:enemy,drill});
function tick(g,n,input={}){
 for(let i=0;i<n;i++)g.step(1/60,input);
}
test('drills use real units on the selected tracks, without altering a subsequent match',()=>{
 for(const [course,n] of [['free',3],['tracking',3],['armor',3],['crowd',20],['support',25]]){
  const g=scene({course,range:1400,speed:150},'Europe','Pacific'),t=g.training;
  assert.equal(t.targets.length,n);assert.equal(t.options.course,course);
  assert.equal(g.player.supportFaction,'eu');
  assert.equal(g.rearDefenses.length+g.supplyStations.length,0);
  const f=t.targets.map(a=>[a.x,a.z]);
  tick(g,60);assert.ok(t.targets.some((v,i)=>Math.hypot(v.x-f[i][0],v.z-f[i][1])>10));
  for(const a of t.targets){
   assert.ok(a.trainingDummy);assert.equal(a.hp,a.maxHp);
   if(a.cannon)assert.equal(a.supportFaction,'wp');
  }
  assert.equal(t.phase,'ready');assert.equal(g.winner,null);
  g.restart({mode:'ArmorConflict',map:10,training:false});
  assert.equal(g.training,null);assert.ok(g.front);assert.equal(g.state.support.readyAt[0].nuke,180);
  assert.ok(g.supplyStations.length>0);assert.equal(g.units.some(a=>a.trainingDummy),false);
 }
});
test('armour, heavy, infantry and monster dummies survive repeat destruction and continue moving',()=>{
 for(const type of ['tank','armor','infantry','heavy','monster']){
  const g=scene({course:'tracking',target:type,speed:230,range:1000,role:'rifle',weapon:'AK'});
  const a=g.training.targets[0];assert.equal(a.trainingType,type);
  assert.equal(a.x-g.player.x,1000);
  for(let k=0;k<3;k++){
   const hp=a.hp;
   g.hit(a,1e7,{attacker:g.player,kind:'bullet',impactPoint:{x:a.x,z:a.z,h:30}});
   assert.equal(g.training.stats.kills,k+1);assert.ok(g.training.stats.damage<=(k+1)*hp);
   tick(g,60);assert.ok(a.state==='death'||a.state==='wounded');
   tick(g,70);assert.equal(a.hp,hp);assert.ok(g.combatants().includes(a));assert.ok(!g.armorWrecks.includes(a));
   assert.ok(a.moving);assert.equal(a.trainingDefeated,undefined);
  }
 }
});
test('shotgun fans have a single accuracy credit per trigger, and the challenge clock starts on discharge',()=>{
 const g=scene({course:'tracking',challenge:true,range:600,speed:0,target:'infantry',role:'rifle',weapon:'Toz'});
 tick(g,125);const t=g.training;assert.equal(t.remaining,60);assert.equal(t.phase,'ready');
 const a=t.targets[0],shooter=g.player;
 spawnBullets(g,shooter,'Toz',a,0,0);
 assert.ok(g.bullets.length>1);assert.equal(t.stats.shots,1);assert.equal(t.phase,'running');
 for(const b of g.bullets)reportProjectileContact(g,b,'direct',a);
 assert.equal(t.stats.hits,1);assert.equal(t.stats.accuracy,100);
 tick(g,60);assert.ok(t.stats.damage>0);assert.equal(t.stats.score,Math.floor(t.stats.damage/10)+100*t.stats.kills);
 assert.equal(g.requestSupport(0,'nuke').ok,false);assert.equal(refillTraining(g),false);
 const left=t.remaining;g.state.paused=true;tick(g,720);assert.equal(t.remaining,left);
 g.state.paused=false;tick(g,3540);assert.equal(t.phase,'complete');assert.equal(t.remaining,0);
 assert.equal(g.winner,null);assert.equal(g.state.paused,true);
 assert.equal(t.stats.elapsed,60);assert.ok(t.stats.dps>0);
 assert.notEqual(trainingKey(t.options),trainingKey({...t.options,speed:80}));
});
test('real Bradley and Leviathan are selectable and automatic stations can be isolated',()=>{
 const us=scene({course:'armor',role:'armor',range:1000,speed:0});
 const b=us.player.cannon;
 const lev=scene({course:'armor',role:'leviathan',range:1000,speed:0},'Russia','US');
 const t=lev.player;
 assert.equal(t.ultimateKind,'leviathan');
 for(const gun of t.levGuns.slice(0,2)){
  assert.equal(gun.weapon,b.weapon);assert.equal(gun.damageMultiplier,b.damageMultiplier);
  assert.equal(gun.spreadCapMultiplier,b.spreadCapMultiplier);
 }
 tick(lev,180);assert.ok(lev.training.stats.shots>0);
 assert.ok(lev.events.some(e=>e.type==='shot'&&e.weapon==='BradleyCannon'));
 for(const options of [{auxiliary:false},{challenge:true,auxiliary:true}]){
  const g=scene({course:'armor',role:'leviathan',...options},'Russia','US');
  tick(g,210);assert.equal(g.training.stats.shots,0);assert.equal(g.training.stats.damage,0);
  assert.equal(g.training.phase,'ready');
 }
});
test('manual vehicle and infantry weapons remain usable during the challenge for all five factions',()=>{
 for(const side of ['Russia','US','Pacific','Europe','BrokenBanner']){
  for(const role of ['rifle','heavy','tank','armor']){
   const g=scene({role,weapon:role==='heavy'?'HeavyRPG':'M240',range:600,challenge:true},side);
   tick(g,75);assert.equal(g.training.stats.shots,0);
   const target=g.training.targets[0];
   tick(g,100,{fire:true,aim:{x:target.x,z:target.z,h:65}});
   assert.ok(g.training.stats.shots>0,side+' '+role);
   assert.ok(g.training.stats.hits<=g.training.stats.shots);
  }
 }
});
test('all five live support decks and ultimates work without spending or automatic orders',()=>{
 for(const side of ['Russia','US','Pacific','Europe','BrokenBanner']){
  const g=scene({course:'support',challenge:true},side),t=g.training;
  const a=supportAccount(g,0);
  assert.equal(t.options.challenge,false);assert.equal(a.nukeLimit,null);
  assert.ok(Object.values(a.autoEnabled).every(x=>x===false));
  assert.ok(Object.values(a.readyAt).every(x=>x===0));
  assert.ok(refillTraining(g));
  for(const [key,base] of Object.entries(SUPPORTS)){
   const def=factionSupportDefinition(g,0,key,base);
   const standard={x:2800,z:850,width:1400,depth:580,areas:[{x:1400,z:300},{x:2400,z:820},{x:3400,z:1350}]};
   if(side==='Pacific'&&key==='a10')standard.areas.pop();
   if(side==='Pacific'&&key==='missile')Object.assign(standard,{x:950,z:250});
   const result=g.requestSupport(0,key,def.targeted?standard:undefined);
   assert.ok(result.ok,side+' '+key+' '+result.reason);
  }
  assert.equal(a.readyAt.nuke,180);assert.equal(g.state.support.points[0],a.points);
  assert.equal(g.state.ultimates.length,1);assert.equal(g.state.nuclearStrike,null);
  tick(g,640);assert.ok(g.state.ultimates[0].phase==='active');
  assert.equal(g.winner,null);assert.equal(g.state.support.spent[0],0);
  assert.ok(refillTraining(g));assert.equal(a.readyAt.nuke,0);
  assert.equal(g.requestSupport(0,'nuke',{x:2800,z:850}).ok,false);
 }
});
