import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {COALITION_FACTIONS} from '../battle-rules.js';
import {MONSTER_NUCLEAR_RULES,isSignalTowerThreatened,updateNuclearStrike} from '../nuclear-support.js';
import {NUCLEAR_RULES,SUPPORT_AI_RULES,supportAccount,setAutomaticSupport,updateSupportCommander} from '../tactical-support.js';

const {USES_PER_FACTION,THREAT_RADIUS,THREAT_COUNT,RECENT_HIT_SECONDS}=MONSTER_NUCLEAR_RULES;
const account=(game,faction)=>supportAccount(game,0,faction);
const remaining=(game,faction)=>account(game,faction).nukeRemaining;
const fund=(game,faction,points=NUCLEAR_RULES.COST)=>{game.state.support.points[account(game,faction).slot]=points;};
const advanceStrike=game=>{
 game.state.time+=NUCLEAR_RULES.COUNTDOWN_SECONDS;
 updateNuclearStrike(game,NUCLEAR_RULES.COUNTDOWN_SECONDS);
 assert.equal(game.state.nuclearStrike.phase,'detonated');
};
function testBattle(){
 const game=new Game({mode:'Monster',playerFaction:'US',ultimateMode:"classic",seed:219});
 game.units=game.units.filter(u=>u.team===0);
 game.covers=[];
 return game;
}
function enemyAt(game,distance,dz=0){
 const tower=game.state.signalTower;
 return game.spawnUnit(1,{kind:'monster',monsterVariant:'walker',x:tower.x+distance,z:tower.z+dz});
}
function decide(game,faction){
 const {slot}=account(game,faction),{nextCall,nextThink}=game.state.support.ai;
 game.state.time=Math.max(game.time,nextCall[slot],nextThink[slot]);
 updateSupportCommander(game);
}

test('manual arming spends one charge from its own faction and rejects failures without spending',()=>{
 const game=testBattle();
 assert.ok(COALITION_FACTIONS.every(faction=>remaining(game,faction)===USES_PER_FACTION));
 enemyAt(game,2500);
 fund(game,'US',NUCLEAR_RULES.COST-1);
 assert.match(game.requestSupport(0,'nuke').reason,/积分不足/);
 assert.equal(remaining(game,'US'),3);
 fund(game,'US',4*NUCLEAR_RULES.COST);
 fund(game,'Russia');
 for(let i=0;i<USES_PER_FACTION;i++){
  assert.equal(isSignalTowerThreatened(game),false,'manual activation does not require a threat');
  assert.ok(game.requestSupport(0,'nuke').ok);
  assert.equal(remaining(game,'US'),USES_PER_FACTION-i-1);
  assert.match(game.requestSupport(0,'nuke',undefined,'Russia').reason,/倒计时/);
  assert.equal(remaining(game,'Russia'),3);
  assert.equal(account(game,'Russia').points,NUCLEAR_RULES.COST);
  advanceStrike(game);
 }
 assert.match(game.requestSupport(0,'nuke').reason,/次数已用尽/);
 assert.equal(account(game,'US').points,NUCLEAR_RULES.COST);
 assert.ok(game.requestSupport(0,'nuke',undefined,'Russia').ok);
 assert.equal(remaining(game,'Russia'),2);
 assert.equal(remaining(game,'Europe'),3);
 game.restart();
 assert.ok(COALITION_FACTIONS.every(faction=>remaining(game,faction)===3));
});

test('allied AI ignores distant monsters and lone stragglers, then responds to an actual current tower attack',()=>{
 const game=testBattle(),tower=game.state.signalTower;
 for(let i=0;i<THREAT_COUNT+3;i++)enemyAt(game,2500,i*16);
 fund(game,'Russia');
 decide(game,'Russia');
 assert.equal(game.state.nuclearStrike,null);
 assert.equal(remaining(game,'Russia'),3);

 game.units=game.units.filter(u=>u.team===0);
 game.state.time=tower.endsAt;
 tower.spawnClosed=true;
 const attacker=enemyAt(game,tower.radius+90);
 fund(game,'Russia');
 decide(game,'Russia');
 assert.equal(game.state.nuclearStrike,null,'one idle straggler after the cutoff is insufficient');
 assert.equal(remaining(game,'Russia'),3);

 game.state.time+=SUPPORT_AI_RULES.CALL_GAP;
 fund(game,'Russia');
 assert.ok(game.hit(tower,60,{attacker,kind:'melee'})>0);
 decide(game,'Russia');
 assert.equal(game.state.nuclearStrike?.ownerFaction,'Russia');
 assert.equal(remaining(game,'Russia'),2);
 assert.equal(remaining(game,'US'),3);
});

test('the player auto preference obeys the same local threat and never spends with charges exhausted',()=>{
 const game=testBattle(),tower=game.state.signalTower;
 const lone=enemyAt(game,tower.radius+85);
 for(let i=1;i<THREAT_COUNT;i++)enemyAt(game,THREAT_RADIUS-35,i*8);
 fund(game,'US',5*NUCLEAR_RULES.COST);
 assert.equal(isSignalTowerThreatened(game),true);
 const slot=account(game,'US').slot;
 assert.equal(game.state.support.autoEnabled[slot].nuke,true);
 game.state.support.autoEnabled[slot]={};
 assert.ok(setAutomaticSupport(game,0,'nuke',false));
 decide(game,'US');
 assert.equal(game.state.nuclearStrike,null,'an explicit opt-out leaves an eligible strike idle');
 assert.ok(setAutomaticSupport(game,0,'nuke',true));
 game.killUnit(lone);
 tower.lastHitAt=game.time-RECENT_HIT_SECONDS-1;
 decide(game,'US');
 assert.equal(game.state.nuclearStrike,null,'the close cluster is still below the live count threshold');
 for(let i=0;i<USES_PER_FACTION;i++){
  for(let j=0;j<THREAT_COUNT;j++)enemyAt(game,THREAT_RADIUS-50,j*7);
  decide(game,'US');
  assert.equal(game.state.nuclearStrike?.phase,'armed');
  assert.equal(remaining(game,'US'),USES_PER_FACTION-i-1);
  assert.equal(game.state.support.ai.lastCall.kind,'nuke');
  assert.ok(game.events.some(e=>e.type==='supportAutoCall'&&e.kind==='nuke'));
  advanceStrike(game);
 }
 for(let j=0;j<THREAT_COUNT;j++)enemyAt(game,THREAT_RADIUS-50,j*7);
 assert.ok(isSignalTowerThreatened(game));
 const points=account(game,'US').points;
 decide(game,'US');
 assert.equal(game.state.nuclearStrike.phase,'detonated');
 assert.equal(account(game,'US').points,points);
 assert.equal(remaining(game,'US'),0);
});

test('a recent hit without an enemy still in melee reach does not trigger an automatic nuke',()=>{
 const game=testBattle(),tower=game.state.signalTower,attacker=enemyAt(game,tower.radius+80);
 game.state.time=20;
 assert.ok(game.hit(tower,60,{attacker,kind:'melee'})>0);
 attacker.x=tower.x+tower.radius+200;
 assert.equal(isSignalTowerThreatened(game),false);
 attacker.x=tower.x+tower.radius+80;
 assert.equal(isSignalTowerThreatened(game),true);
 game.state.time+=RECENT_HIT_SECONDS+.01;
 assert.equal(isSignalTowerThreatened(game),false);
});
