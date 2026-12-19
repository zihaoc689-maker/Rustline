import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,MODES as ENGINE_MODES} from '../engine.js';
import {MODES as HISTORICAL_MODES} from '../catalog.js';
import {PLAYABLE_MODES,normalizeMode,normalizeMatchConfig} from '../game-modes.js';

test('breakthrough, armor conflict and monster survival are publicly playable',()=>{
 assert.deepEqual(Object.keys(PLAYABLE_MODES),['Breakthrough','ArmorConflict','Monster']);
 assert.equal(PLAYABLE_MODES.ArmorConflict.label,'装甲冲突');
 assert.equal(ENGINE_MODES,PLAYABLE_MODES);
 assert.deepEqual(Object.keys(HISTORICAL_MODES),['Conflict','Battle','Capture','Attack','Duel','Monster'],'the original catalog remains a historical snapshot');
 for(const mode of Object.keys(PLAYABLE_MODES)){
  const game=new Game({mode,playerTeam:-1,seed:1140});
  assert.equal(game.config.mode,mode);assert.equal(game.state.mode,mode);
  assert.equal(game.events.find(e=>e.type==='start').mode,mode);
 }
});

test('retired or invalid selections migrate to Battle on construction and restart',()=>{
 for(const mode of ['Conflict','Capture','Attack','Duel','invalid','toString','__proto__',null,undefined,4]){
  assert.equal(normalizeMode(mode),'Battle');
  const game=new Game({mode,map:4,leftFaction:'Hanza',rightFaction:'Communist',playerTeam:1,weapon:'VAL',seed:1141});
  assert.equal(game.config.mode,'Battle');assert.equal(game.state.mode,'Battle');
  assert.equal(game.config.map,4);assert.equal(game.config.leftFaction,'Europe');assert.equal(game.config.rightFaction,'Russia');assert.equal(game.config.playerTeam,1);assert.equal(game.player.weapon,'VAL');
  game.restart({mode:'Monster'});assert.equal(game.config.mode,'Monster');
  game.restart({mode});assert.equal(game.config.mode,'Battle');assert.equal(game.units.filter(u=>u.kind==='monster').length,0);
 }
});

test('old saved match config retains valid map, faction, weapon and control settings during mode migration',()=>{
 const saved={mode:'Capture',map:7,leftFaction:'Fascist',rightFaction:'Stalker',weapon:'M240',playerTeam:0,seed:1142};
 const migrated=normalizeMatchConfig(saved);
 assert.deepEqual(migrated,{...saved,mode:'Battle'});assert.equal(saved.mode,'Capture');
 assert.equal(normalizeMatchConfig({mode:'Monster'}).mode,'Monster');
 assert.deepEqual(normalizeMatchConfig({...saved,mode:'ArmorConflict'}),{...saved,mode:'ArmorConflict'});
});

test('reload events include remaining rounds and actual faction-aware capacity for both handheld and mounted weapons',()=>{
 const game=new Game({mode:'Battle',leftFaction:'US',playerTeam:0,weapon:'Uboyneg',seed:1143}),u=game.player;
 u.ammo=3;u.covering={coverId:'test'};assert.equal(game.requestReload(u),true);
 let event=game.events.filter(e=>e.type==='reload').at(-1);assert.equal(event.weapon,'Uboyneg');assert.equal(event.ammo,3);assert.equal(event.capacity,12);assert.equal(event.covering,true);
 u.reloadTime=0;u.action=null;u.state='idle';u.mounted={ammo:11,magSize:240};
 assert.equal(game.requestReload(u),true);event=game.events.filter(e=>e.type==='reload').at(-1);
 assert.equal(event.weapon,'PK');assert.equal(event.ammo,11);assert.equal(event.capacity,240);
});
