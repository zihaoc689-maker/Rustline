import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,FACTIONS as GAME_FACTIONS} from '../engine.js';
import {FACTIONS,DEFAULT_FACTIONS,normalizeFactionConfig} from '../factions.js';
import {WEAPONS} from '../arsenal.js';

const factions=Object.keys(FACTIONS);
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

test('canonical faction config migrates historic choices, ignores the old-mode flag in saves, and keeps explicit picks',()=>{
 assert.deepEqual(factions,['US','Russia','Europe','Pacific','BrokenBanner']);assert.equal(GAME_FACTIONS,FACTIONS);
 assert.deepEqual(factions.map(key=>FACTIONS[key].label),['美军','俄军','欧洲联军','西太平洋阵线','断旗']);
 assert.deepEqual(normalizeFactionConfig({leftFaction:'__proto__',rightFaction:'constructor'}),DEFAULT_FACTIONS);
 for(const [former,current] of [['Normal','US'],['Stalker','Russia'],['Communist','Russia'],['Bandit','Russia'],['Hanza','Europe'],['Fascist','Europe']]){
  const game=new Game({leftFaction:former,rightFaction:former,legacyFactions:true,playerTeam:-1,seed:1500});
  assert.equal(game.faction(0),current);assert.equal(game.faction(1),current);
  assert.ok(game.units.every(unit=>unit.faction===current&&unit.grenades===1&&unit.medkits===2));
 }
 const game=new Game({leftFaction:'Europe',rightFaction:'US',playerTeam:0,weapon:'VAL',seed:1500});
 assert.equal(game.player.faction,'Europe');assert.equal(game.player.weapon,'VAL');
 game.restart();assert.equal(game.faction(0),'Europe');assert.equal(game.faction(1),'US');
});

test('Battle infantry and reinforcements inherit the faction chosen for either team',()=>{
 for(const team of [0,1])for(const faction of factions){
  const side=team?'rightFaction':'leftFaction';
  const game=new Game({mode:'Battle',[side]:faction,playerTeam:team,seed:1501});
  const infantry=game.units.filter(unit=>unit.team===team),infantryHP=faction==='Russia'?276:faction==='BrokenBanner'?207:230;
  assert.ok(infantry.every(unit=>unit.faction===faction));
  assert.ok(infantry.every(unit=>unit.maxHp===infantryHP+(unit.player?200:0)));
  game.random=()=>.9;
  const ordinary=game.dispatchVehicle(team,4);
  assert.ok(ordinary.cargo.every(unit=>unit.faction===faction&&unit.maxHp===infantryHP&&unit.state==='ride'&&unit.invulnerable));
  const tank=game.spawnUnit(team,{kind:'tank'}),heavy=game.spawnUnit(team,{supportRole:'heavy'});
  assert.deepEqual([tank.faction,tank.maxHp,tank.weapon],[faction,faction==='Pacific'?4250:faction==='BrokenBanner'?3800:5000,'AbramsCannon']);
  assert.deepEqual([heavy.faction,heavy.maxHp,heavy.weapon,heavy.grenades,heavy.medkits],[faction,faction==='BrokenBanner'?1000:1200,'Gatling',0,1]);
  heavy.ammo=0;assert.ok(game.requestReload(heavy));close(heavy.reloadDuration,WEAPONS.Gatling.reload/1.5);
 }
});

test('ordinary infantry specializes in reload, health or medical time without inheriting old faction passives',()=>{
 for(const faction of factions){
  const game=new Game({leftFaction:faction,rightFaction:faction,playerTeam:-1,seed:1502});
  game.units=[];game.covers=[];
  const member=(team,x)=>game.spawnUnit(team,{x,z:380,weapon:'AK'});
  const actor=member(0,500),wounded=member(0,550),enemy=member(1,1100),reloader=member(0,580);
  assert.equal(actor.weapon,'AK');assert.equal(actor.magSize,WEAPONS.AK.mag*2);assert.equal(actor.grenades,1);assert.equal(actor.medkits,2);
  actor.cooldown=0;assert.ok(game.fire(actor,enemy));close(actor.cooldown,1/WEAPONS.AK.rate);
  assert.ok(game.requestReload(actor));close(actor.reloadDuration,WEAPONS.AK.reload*(faction==='US'?.8:1)/1.5);
  reloader.mounted={ammo:3,magSize:240};assert.ok(game.requestReload(reloader));close(reloader.reloadDuration,WEAPONS.PK.reload*(faction==='US'?.8:1)/1.5);
  assert.equal(game.events.filter(event=>event.type==='reload').at(-1).capacity,240);
  const medic=member(0,510);game.downUnit(wounded,enemy);
  assert.ok(game.beginHeal(medic,wounded));close(medic.actionDuration,faction==='Europe'?1.4:2.8/1.5);
  const self=member(0,520);self.hp-=50;
  assert.ok(game.beginHeal(self));close(self.actionDuration,faction==='Europe'?1.5:2);
 }
});

test('weapon preferences preserve the established slots and the Pacific armory is open',()=>{
 const game=new Game({seed:1503});
 const preferred={US:['M7','M240'],Russia:['AK','Abakan'],Europe:['Varlet','Uboyneg']};
 for(const faction of Object.keys(preferred)){
  const options=[];
  for(const roll of [0,.199,.2,.399]){
   game.random=()=>roll;options.push(game.randomWeapon(faction));
  }
  assert.deepEqual(options,[preferred[faction][0],preferred[faction][0],preferred[faction][1],preferred[faction][1]]);
  game.random=()=>.4;
  let pool;
  game.pick=items=>{pool=items;return items[0];};game.randomWeapon(faction);
  assert.equal(pool.length,9);
  assert.ok(pool.every(weapon=>!preferred[faction].includes(weapon)&&!WEAPONS[weapon].melee&&!WEAPONS[weapon].supportOnly&&weapon!=='PK'));
 }
 let fullPool;
 game.pick=items=>{fullPool=items;return items[0];};game.randomWeapon('Pacific');
 assert.equal(fullPool.length,11);
});
