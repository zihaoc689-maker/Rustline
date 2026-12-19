import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
const legacy=new URL('../../web-v36/engine.js',import.meta.url);
const PreviousGame=(await import('node:fs')).existsSync(legacy)?(await import(legacy)).Game:null;
import {existsSync} from 'node:fs';
const v13=new URL('../../_build/rustline-before-1.4/app-1.3/engine.js',import.meta.url);
const Version13Game=existsSync(v13)?(await import(v13)).Game:null;
const compare13={skip:existsSync(v13)?false:'Missing archived v1.3 engine'};
const v19=new URL('../../_build/rustline-before-1.10/app-1.9/engine.js',import.meta.url);
const Version19Game=existsSync(v19)?(await import(v19)).Game:null;
const compare19={skip:existsSync(v19)?false:'Missing archived v1.9 engine'};
import {FACTIONS,WORLD} from '../catalog.js';
import {ARMOR_BATTLEFIELD,BREAKTHROUGH_MAPS,LIVE_MAPS as MAPS,MONSTER_BATTLEFIELD} from '../battlefields.js';
import {PLAYABLE_MODES as MODES} from '../game-modes.js';
import {TUNING,assessTacticalState} from '../tactics.js';
import {BATTLE_RULES} from '../battle-rules.js';

function step(game,count,input={}){for(let i=0;i<count;i++)game.tick(1/60,input);}
function quiet(u){u.invulnerable=true;u.cooldown=Infinity;u.grenades=0;u.medkits=0;return u;}
function isolated(GameType=Game,faction='Normal'){
 const game=new GameType({mode:'Battle',map:1,leftFaction:faction,rightFaction:'Normal',playerTeam:0,weapon:'AK',seed:743},{legacyFactions:true});
 game.covers=[];game.units=[];game.vehicles=[];game.playerId=null;
 const u=quiet(game.spawnUnit(0,{x:500,z:380,faction,weapon:'AK'}));game.control(u);
 quiet(game.spawnUnit(1,{x:2350,z:650,faction:'Normal',weapon:'AK'}));
 return {game,u};
}
function scenario({friends=0,enemies=1,range=650,hpRatio=1,ammo=10,GameType=Game}={}){
 const game=new GameType({mode:'Battle',map:1,leftFaction:'Normal',rightFaction:'Normal',playerTeam:-1,seed:731},{legacyFactions:true});
 game.covers=[];game.units=[];game.vehicles=[];
 const u=quiet(game.spawnUnit(0,{x:900,z:380,faction:'Normal',weapon:'AK'}));u.hp=u.maxHp*hpRatio;u.ammo=ammo;u.rushCooldown=Infinity;
 for(let i=0;i<friends;i++)quiet(game.spawnUnit(0,{x:810-i*30,z:270+i*70,faction:'Normal',weapon:'AK'}));
 for(let i=0;i<enemies;i++)quiet(game.spawnUnit(1,{x:900+range+i*24,z:380+(i%2?70:-70),faction:'Normal',weapon:'AK'}));
 return {game,u};
}
function finite(game,label){
 for(const u of game.units){
  for(const key of ['x','z','h','hp','maxHp','ammo'])assert.ok(Number.isFinite(u[key]),`${label} ${u.id}.${key}`);
  if(u.state!=='ride'){assert.ok(u.x>=u.radius-.01&&u.x<=game.width-u.radius+.01,`${label} x`);assert.ok(u.z>=u.radius-.01&&u.z<=game.depth-u.radius+.01,`${label} z`);}
 }
}

test('ordinary movement uses the former sprint speed for every faction',compare19,()=>{
 for(const faction of Object.keys(FACTIONS)){
  const a=isolated(Version19Game,faction),b=isolated(Game,faction);
  for(const run of [false,true])assert.equal(b.game.moveSpeed(b.u,run),a.game.moveSpeed(a.u,true),`${faction} run=${run}`);
  for(const input of [{moveX:1},{moveZ:1,run:true}]){
   a.u.x=b.u.x=500;a.u.z=b.u.z=380;
   const p={x:a.u.x,z:a.u.z};step(a.game,20,{...input,run:true});step(b.game,20,input);
   const original=Math.hypot(a.u.x-p.x,a.u.z-p.z),updated=Math.hypot(b.u.x-p.x,b.u.z-p.z);
   assert.ok(Math.abs(updated-original)<.0001,`${faction} actual displacement`);
  }
 }
});

test('monsters retain their speed relative to the web baseline',{skip:PreviousGame?false:'Optional v36 comparison'},()=>{
 assert.equal(TUNING.MOVEMENT_MULTIPLIER,1.25);
 const a=isolated(PreviousGame),b=isolated(Game);
 const oldMonster=a.game.spawnUnit(0,{kind:'monster'}),newMonster=b.game.spawnUnit(0,{kind:'monster'});
 assert.equal(b.game.moveSpeed(newMonster),a.game.moveSpeed(oldMonster)*1.25);
});

test('wounded player crawl keeps each faction offset and gains the same 25 percent',{skip:PreviousGame?false:'Optional v36 comparison'},()=>{
 for(const faction of Object.keys(FACTIONS)){
  const a=isolated(PreviousGame,faction),b=isolated(Game,faction);
  for(const f of [a,b]){f.u.state='wounded';f.u.hp=10;f.u.bleedTime=1000;f.u.downTime=0;}
  step(a.game,20,{moveZ:1});step(b.game,20,{moveZ:1});
  assert.ok(Math.abs((b.u.z-380)-(a.u.z-380)*1.25)<.0001,faction);
 }
});

test('the faster movement still normalizes diagonals and freezes while paused',()=>{
 const a=isolated(),b=isolated();step(a.game,30,{moveX:1,run:true});step(b.game,30,{moveX:1,moveZ:1,run:true});
 assert.ok(Math.abs((a.u.x-500)-Math.hypot(b.u.x-500,b.u.z-380))<.0001);
 const before=JSON.stringify({x:b.u.x,z:b.u.z,time:b.game.state.time});b.game.state.paused=true;step(b.game,100,{moveX:1,moveZ:1,run:true});
 assert.equal(JSON.stringify({x:b.u.x,z:b.u.z,time:b.game.state.time}),before);
});

test('an advantaged rifle squad actively advances into effective firing distance',()=>{
 const {game,u}=scenario({friends:3,range:650});const x=u.x;
 step(game,90);assert.ok(u.x>x+40,`advance ${x} -> ${u.x}`);assert.ok(['advance','attack'].includes(u.tacticalState));
});

test('an outnumbered rifleman retreats toward his own rear line',()=>{
 const {game,u}=scenario({enemies:4,range:300});const x=u.x;
 step(game,65);assert.equal(u.tacticalState,'retreat');assert.ok(u.x<x-35,`retreat ${x} -> ${u.x}`);
});

test('an empty magazine near enemies triggers a moving retreat and normal reload',()=>{
 const {game,u}=scenario({range:300,ammo:0});const x=u.x;
 step(game,45);assert.ok(u.x<x-20,`empty-mag retreat ${x} -> ${u.x}`);assert.ok(u.reloadTime>0||u.ammo>0);
 step(game,240);assert.ok(u.ammo>0,'magazine restored after original reload duration');
});

test('tactical intent persists briefly and returns to advance after the threat disappears',()=>{
 const {game,u}=scenario({enemies:4,range:300});step(game,4);assert.equal(u.tacticalState,'retreat');
 const current=u.tacticalState;
 for(const e of game.units)if(e.team===1){e.x=1550;e.z=380;}
 for(let i=0;i<4;i++)quiet(game.spawnUnit(0,{x:u.x-30-i*20,z:250+i*60,weapon:'AK'}));
 step(game,15);assert.equal(u.tacticalState,current,'ordinary changes do not reverse intent within a quarter second');
 step(game,100);assert.ok(['advance','attack'].includes(u.tacticalState),u.tacticalState);
});

test('AI burst pauses are shorter while weapon fire cadence stays in the catalog',()=>{
 assert.ok(TUNING.BURST_REST_MIN>=.2&&TUNING.BURST_REST_MIN<.55);
 assert.ok(TUNING.BURST_REST_MAX<=.65);
 const {game,u}=scenario({range:470});u.cooldown=0;const enemy=game.units.find(e=>e.team===1);enemy.action={type:'hold',targetId:enemy.id};enemy.actionTime=Infinity;
 let sawPause=false;for(let i=0;i<420;i++){game.tick(1/60,{});if(u.burstRest>0){sawPause=true;assert.ok(u.burstRest<=TUNING.BURST_REST_MAX+.0001);}}
 assert.ok(sawPause,'real rifle AI completes bursts and pauses');
});

test('healthy infantry keeps advancing against a modest numerical disadvantage but still withdraws from severe odds',()=>{
 const modest=scenario({enemies:2,range:600}),severe=scenario({enemies:4,range:300});
 step(modest.game,30);assert.equal(modest.u.tacticalState,'advance');assert.ok(modest.u.x>930,'healthy rifleman closes distance instead of returning home');
 step(severe.game,30);assert.equal(severe.u.tacticalState,'retreat');assert.ok(severe.u.x<880);
});

test('aggressive infantry preserves a real withdrawal for critical health and a melee pursuit for knife units',()=>{
 const {game,u}=scenario({hpRatio:.18,range:300});step(game,35);assert.equal(u.tacticalState,'retreat');assert.ok(u.x<870);
 const knife=game.spawnUnit(0,{faction:'Bandit',x:900,z:380});knife.hp=knife.maxHp*.1;
 assert.equal(assessTacticalState(game,knife,game.nearestEnemy(knife)).state,'advance','knife troops retain their pursuit role');
});

test('v1.3 comparison baseline retreats against two opponents',compare13,()=>{
 const old=scenario({enemies:2,range:600,GameType:Version13Game});
 assert.equal(old.game.nearestEnemy(old.u).team,1);step(old.game,30);assert.equal(old.u.tacticalState,'retreat');
});

test('the same rifle engagement advances farther and sends more rounds than version 1.3',compare13,()=>{
 const previous=scenario({range:650,GameType:Version13Game}),current=scenario({range:650});
 // Keep enough ammunition for both policies: this compares forward pressure
 // and burst pauses, independently of the empty-magazine withdrawal policy.
 for(const {game,u}of [previous,current]){u.cooldown=0;u.ammo=u.magSize=80;u.rushCooldown=Infinity;const enemy=game.units.find(e=>e.team===1);enemy.action={type:'hold',targetId:enemy.id};enemy.actionTime=Infinity;}
 step(previous.game,240);step(current.game,240);
 const oldShots=previous.game.events.filter(e=>e.type==='shot'&&e.unitId===previous.u.id).length,newShots=current.game.events.filter(e=>e.type==='shot'&&e.unitId===current.u.id).length;
 assert.ok(current.u.x>previous.u.x+50,`forward pressure ${previous.u.x} -> ${current.u.x}`);
 assert.ok(newShots>oldShots,`shots ${oldShots} -> ${newShots}`);
});

test('a clear healthy rifleman can rush in ordinary combat and the monster-mode preference is sixty percent',()=>{
 const {game,u}=scenario({range:350});u.rushCooldown=0;u.cooldown=0;game.random=()=>.1;
 step(game,1);assert.equal(u.rushTime,TUNING.RUSH_DURATION);assert.equal(u.tacticalState,'advance');
 const x=u.x;step(game,30);assert.ok(u.x>x+60,'rush closes real distance');
 assert.equal(TUNING.MONSTER_RUSH_CHANCE,.6);assert.equal(TUNING.HUMAN_RUSH_CHANCE,.22);
});

for(const mode of Object.keys(MODES))test(`${mode}: playable maps retain finite actors with the tactics and defenses`,()=>{
 for(const map of mode==='Monster'?[MONSTER_BATTLEFIELD]:mode==='ArmorConflict'?[ARMOR_BATTLEFIELD]:mode==='Breakthrough'?BREAKTHROUGH_MAPS:MAPS){
  const game=new Game({mode,map:map.id,playerTeam:-1,leftFaction:map.id%2?'Communist':'Fascist',rightFaction:map.id%3?'Stalker':'Bandit',seed:0x5700+map.id*21+mode.length});
  for(let tick=0;tick<720;tick++){game.tick(1/60,{});if(tick%120===0)finite(game,`${mode}/${map.id}/${tick}`);game.events.length=0;}
  finite(game,`${mode}/${map.id}/final`);
  assert.equal(game.width,map.width);assert.equal(game.depth,map.depth);assert.equal(game.map,map);
 }
});
