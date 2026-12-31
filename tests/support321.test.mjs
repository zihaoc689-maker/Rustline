import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {snapshot,restore} from '../battle-archive.js';
import {supportAccount,updateSupportCommander} from '../tactical-support.js';
import {updateUltimates,commandUltimate} from '../ultimates.js';
import {absorbAegis,interceptAegisRound,interceptAegisMissile} from '../ultimate-air-defense.js';
import {activeInfo} from '../ultimate-overlay.js';

const scene=(faction='Europe',settings={})=>new Game({mode:'ArmorConflict',map:10,seed:321,
 playerTeam:0,leftFaction:faction,rightFaction:'Europe',ultimateMode:'faction',...settings});
const location=g=>({x:g.width/2,z:g.depth/2});
function wait(g,seconds){g.state.time+=seconds;updateUltimates(g,seconds);}
function deploy(g,team=0){
 const ticket=g.requestSupport(team,'nuke',location(g));assert.ok(ticket.ok,ticket.reason);
 return g.state.ultimates.find(u=>u.id===ticket.supportId);
}
test('Armor Conflict on either side keeps the launch and cooldown costs after a fourth use',()=>{
 for(const team of [0,1]){
  const g=scene();g.state.support.points[team]=20000;
  assert.equal(g.requestSupport(team,'nuke',location(g)).ok,false);
  for(let i=0;i<4;i++){
   wait(g,i?120:180);deploy(g,team);
   wait(g,60);
   const s=supportAccount(g,team);
   assert.equal(s.points,20000-5000*(i+1));
   assert.equal(s.readyAt.nuke-g.time,120);
   assert.equal(s.nukeRemaining,null);assert.equal(s.nukeLimit,null);
   assert.equal(g.requestSupport(team,'nuke',location(g)).ok,false);
  }
  wait(g,120);assert.match(g.requestSupport(team,'nuke',location(g)).reason,/积分/);
 }
});
test('The AI keeps a funded ultimate in rotation past the previous limit',()=>{
 const g=scene('US',{supportPlan:{style:'custom',order:['nuke']}});
 const bank=g.state.support;
 bank.points[0]=20000;
 for(const k of Object.keys(bank.autoEnabled[0]))bank.autoEnabled[0][k]=k==='nuke';
 for(let i=0;i<4;i++){
  g.state.time=180*(i+1);updateSupportCommander(g);
  assert.equal(bank.points[0],15000-i*5000);assert.equal(g.state.ultimates.length,1);
  // Remove the expired flight without changing any account timers.
  g.state.ultimates[0].phase='finished';updateUltimates(g,1/60);
 }
});
test('A depleted old save recovers its account and all Aegis cores without replaying deployment',()=>{
 const g=scene();g.state.support.points[0]=10000;wait(g,180);
 const u=deploy(g);wait(g,8);
 const data=structuredClone(snapshot(g)),old=data.game.state.ultimates[0];
 data.game.state.support.nukeRemaining=[0,1];old.nodes[1].hp=0;old.shield=0;old.lostAt=8;old.charges=2;delete old.absorbed;
 const copy=restore(scene(),data),field=copy.state.ultimates[0];
 assert.equal(supportAccount(copy,0).nukeRemaining,null);
 assert.equal(copy.state.support.nukeRemaining,undefined);
 assert.ok(field.nodes.every(n=>n.hp===Infinity));assert.equal(field.shield,Infinity);
 assert.equal(field.absorbed,36000);assert.equal(field.charges,2);
 assert.equal(field.age,u.age);assert.equal(field.id,u.id);
 assert.equal(copy.requestSupport(0,'nuke',location(copy)).ok,false);
 wait(copy,173);deploy(copy);assert.equal(copy.state.support.points[0],0);
});
test('Unlimited absorption, capped rail cells, internal firefights and a precise 50s lifetime',()=>{
 const g=scene();g.state.support.points[0]=5000;wait(g,180);const u=deploy(g);wait(g,6);
 const p=location(g),outside={team:1,x:p.x+1600,z:p.z};
 const target={team:0,...p};
 for(let i=0;i<100;i++){
  assert.ok(interceptAegisRound(g,{team:1,x:p.x+90,z:p.z,h:40,dx:-1,dz:0,damage:9000},50));
  assert.ok(interceptAegisMissile(g,outside,p,72000));
  assert.equal(absorbAegis(g,target,10000,outside,'blast'),1500);
  assert.equal(absorbAegis(g,target,2000,outside,'bullet'),0);
 }
 assert.ok(u.nodes.every(n=>n.hp===Infinity));assert.equal(u.shield,Infinity);
 assert.equal(u.absorbed,8250000);assert.equal(u.charges,3);assert.ok(u.stored<6000);
 assert.ok(commandUltimate(g,u,{x:p.x+900,z:p.z}).ok);assert.equal(u.charges,2);
 assert.match(activeInfo(g,u),/∞/);
 assert.equal(absorbAegis(g,target,50,{...p,team:1},'bullet'),50);
 assert.equal(absorbAegis(g,target,70,outside,'burn'),70);
 wait(g,49.98);assert.equal(g.state.ultimates.length,1);wait(g,.02);
 assert.equal(g.state.ultimates.length,0);assert.equal(interceptAegisMissile(g,outside,p,10),false);
});
test('Black Tide changes only its 15-second rush, retaining the ordinary movement speed afterwards',()=>{
 const g=scene('BrokenBanner');g.state.support.points[0]=5000;wait(g,180);const u=deploy(g);wait(g,6);
 const troops=g.units.filter(a=>a.ultimateId===u.id);
 assert.equal(troops.length,120);
 const baseline=g.units.find(a=>a.team===0&&a.kind==='human'&&!a.ultimateId&&!a.supportRole);
 const rifle=troops.find(a=>!a.supportRole);
 const ratio=()=>g.moveSpeed(rifle,true)/g.moveSpeed(baseline,true);
 assert.ok(Math.abs(ratio()-1.48*1.2)<1e-7);wait(g,8.01);
 assert.ok(Math.abs(ratio()-1.3*1.2)<1e-7);wait(g,7.01);
 assert.equal(ratio(),1);
});
test('Monster tower keeps three calls per faction, and the tower mitigation ratio is unchanged',()=>{
 const g=scene('Europe',{mode:'Monster',coalitionLanes:['Europe','US','Russia'],playerLane:0});
 const a=supportAccount(g,0,'Europe');g.state.support.points[a.slot]=25000;
 const tower=g.state.signalTower;
 for(let i=0;i<3;i++){
  wait(g,i?174:180);
  assert.ok(g.requestSupport(0,'nuke',tower,'Europe').ok);wait(g,6);
  assert.equal(absorbAegis(g,tower,1000,{team:1,x:tower.x+40,z:tower.z},'melee'),300);
  assert.equal(supportAccount(g,0,'Europe').nukeRemaining,2-i);
 }
 wait(g,180);assert.equal(g.requestSupport(0,'nuke',tower,'Europe').ok,false);
 assert.equal(supportAccount(g,0,'US').nukeRemaining,3);
});
