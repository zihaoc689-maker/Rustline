import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BattleReport,reportProjectileContact} from '../battle-report.js';
import {towerDamageSummary} from '../battle-report-ui.js';
import {aimMarkerOnGuide} from '../renderer.js';
import {spawnBullets} from '../ballistics.js';

test('the bore marker follows the actual guide without moving the pointer and respects the ends',()=>{
 const start={x:180,y:60},end={x:20,y:110},pointer={x:100,y:35};
 assert.equal(aimMarkerOnGuide(start,end,pointer).y,85);
 assert.equal(aimMarkerOnGuide(start,end,{x:0,y:35}).x,20);
 assert.equal(aimMarkerOnGuide(start,end,{x:200,y:35}).x,180);
 assert.deepEqual(pointer,{x:100,y:35});
});

test('training boots quietly with controllable armor and real targets, then resets between battles',()=>{
 const g=new Game({training:true,seed:289,leftFaction:'Europe',rightFaction:'US'});
 const {targets}=g.training;
 assert.equal(g.player.kind,'tank');
 assert.equal(targets.length,3);
 assert.ok(g.isDeployedArmor(g.supports[0])&&g.canControl(g.supports[0]));
 for(let i=0;i<145;i++)g.step(1/60,{});
 assert.equal(g.events.filter(event=>event.type==='shot').length,0);
 assert.equal(g.vehicles.length,0);
 assert.ok(targets.every(target=>target.hp===target.maxHp));
 const armor=targets[0];g.killUnit(armor,g.player);
 for(let i=0;i<125;i++)g.step(1/60,{});
 assert.equal(armor.hp,armor.maxHp);
 assert.equal(g.armorWrecks.includes(armor),false);
 assert.equal(g.state.winner,null);
 g.restart({mode:'Battle',seed:289});assert.equal(g.training,null);
});

test('real shot and hit update the report while multiple contacts on one trigger count once',()=>{
 const g=new Game({training:true,seed:289});
 const shooter=g.units.find(unit=>unit.team===0&&unit.kind==='human');
 assert.ok(g.takeControl(shooter));
 const target=g.training.targets.find(unit=>unit.kind==='human'&&!unit.supportRole);
 shooter.x=target.x-420;shooter.z=target.z;
 spawnBullets(g,shooter,'AK',target,0,0);
 const shot=g.bullets.at(-1);
 g.updateBullets(.25);
 assert.equal(g.training.lastContact?.outcome,'direct');
 reportProjectileContact(g,shot,'direct',target);
 assert.deepEqual(g.roundStats.sides[0].weapons.get('AK'),{shots:1,direct:1});
});

test('support records actual hostile HP lost and reports resuscitations per faction',()=>{
 const g=new Game({training:true,seed:289});
 const target=g.training.targets[0],attacker={team:0,ownerFaction:'US',reportSupport:'a10'};
 const before=target.hp;
 const dealt=g.hit(target,300,{attacker,kind:'blast'});
 assert.equal(before-target.hp,dealt);
 assert.equal(g.roundStats.sides[0].support.get('a10'),dealt);
 assert.equal(g.roundStats.factions.get('US').support.get('a10'),dealt);
 g.roundStats.recordDamage(attacker,g.player,1000);
 assert.equal(g.roundStats.sides[0].support.get('a10'),dealt);
 const report=new BattleReport();report.recordRescue(0,'US');report.recordCapture(1,'Europe');
 assert.equal(report.sides[0].rescues,1);assert.equal(report.sides[1].captures,1);
});

test('tower recap gets the worst minute and independent highest-damage direction',()=>{
 const rows=[];
 rows[11]={north:40,east:120,south:5};rows[12]={north:110,east:0,south:0};
 const result=towerDamageSummary(rows);
 assert.equal(result.peak.minute,11);assert.equal(result.front,'north');
 assert.deepEqual(result.totals,{north:150,east:120,south:5});
 assert.equal(towerDamageSummary().peak,null);
});
