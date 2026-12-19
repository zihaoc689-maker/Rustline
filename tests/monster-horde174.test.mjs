import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Renderer,monsterSpriteFrame} from '../renderer.js';
import {MONSTER_BATTLEFIELD} from '../battlefields.js';
import {Game} from '../engine.js';
import {TOWER_FORTIFICATION} from '../fortifications.js';
import {HORDE_RULES,MONSTER_VARIANTS,hordePressure,initializeMonsterHorde,monsterHealthMultiplier,monsterProfile,updateMonsterHorde} from '../monster-horde.js';

function fixture(){
 const width=9600,depth=4200;
 return {
  width,depth,
  map:MONSTER_BATTLEFIELD,
  units:[],events:[],
  state:{time:0,winner:null,paused:false,waves:0,monsterTeam:1},
  get time(){return this.state.time;},
  rand(lo,hi){return (lo+hi)/2;},
  spawnUnit(team,spec){
   const variant=monsterProfile(spec);
   const unit={...spec,team,hp:variant.hp,maxHp:variant.hp,id:this.units.length+1};
   this.units.push(unit);
   return unit;
  },
  emit(type,spec){this.events.push({type,...spec});},
 };
}

test('one ring of coalition sandbags surrounds the tower with traversable approaches',()=>{
 const game=new Game({mode:'Monster',playerFaction:'US',seed:255}),tower=game.state.signalTower;
 const bags=game.covers.filter(c=>c.type==='sandbag');
 assert.equal(bags.length,12);
 for(const bag of bags){
  const radius=Math.hypot(bag.x-tower.x,bag.z-tower.z);
  assert.ok(bag.towerBarricade&&Math.abs(radius-TOWER_FORTIFICATION.radius)<1e-7);
  assert.equal(bag.hp,4500);
  assert.ok(game.blocksCoverFor(bag,game.state.monsterTeam)&&!game.blocksCoverFor(bag,tower.team));
  assert.ok(game.covers.filter(c=>c.terrainSolid).every(c=>Math.abs(bag.x-c.x)>=(bag.w+c.w)/2||Math.abs(bag.z-c.z)>=(bag.d+c.d)/2));
 }
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const titan=game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant:'titan',x:tower.x+dx*465,z:tower.z+dz*465});
  const path=game.route(titan,tower);
  assert.deepEqual(path,[{x:tower.x,z:tower.z}],'a large monster can enter along each principal approach');
 }
});

test('a monster breaches a blocking sandbag with melee and keeps attacking the signal tower',()=>{
 const game=new Game({mode:'Monster',playerFaction:'US',seed:255}),tower=game.state.signalTower;
 game.units=[];
 game.state.nextMonster=Infinity;
 game.state.coalitionVehicleAt=Object.fromEntries(game.coalitionFactions.map(faction=>[faction,Infinity]));
 game.random=()=>.5;
 const bag=game.covers.find(c=>c.id==='tower-bag-0'),distance=TOWER_FORTIFICATION.radius;
 const runner=game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant:'runner',
  x:bag.x+(bag.x-tower.x)*100/distance,z:bag.z+(bag.z-tower.z)*100/distance});
 const initialHp=bag.hp,initialTowerHp=tower.hp;
 runner.cooldown=0;
 game.updateHordeAI(runner,1/60);
 assert.ok(bag.hp<initialHp&&tower.hp===initialTowerHp);
 assert.ok(game.events.some(e=>e.type==='coverHit'&&e.coverId===bag.id));
 bag.hp=1;
 runner.cooldown=0;
 game.updateHordeAI(runner,1/60);
 assert.ok(!game.covers.includes(bag));
 assert.ok(game.events.some(e=>e.type==='coverDestroyed'&&e.coverId===bag.id));
 for(let frame=0;frame<450&&tower.hp===initialTowerHp;frame++)game.step(1/60,{});
 assert.ok(tower.hp<initialTowerHp);
});

test('the smaller opening formations use seven gates on three map edges with distinct spawn points',()=>{
 const game=fixture();
 initializeMonsterHorde(game);
 const {units,state}=game;
 assert.equal(units.length,60);
 assert.equal(state.horde.totalSpawned,units.length);
 assert.equal(state.horde.lastWaveSize,units.length);
 assert.equal(state.nextMonster,7);
 assert.deepEqual(state.horde.lastFronts,['east','north','south']);
 assert.deepEqual(new Set(units.map(u=>u.monsterVariant)),new Set(['walker','runner','brute']));
 assert.equal(new Set(units.map(u=>u.x+':'+u.z)).size,units.length);
 assert.ok(units.every(u=>u.team===1));
 for(const gate of game.map.hordeEntries){
  const arrivals=units.filter(u=>Math.abs(u.x-gate.x)<=230&&Math.abs(u.z-gate.z)<=230);
  assert.ok(arrivals.length>=8&&arrivals.length<=9);
  assert.ok(arrivals.every(u=>u.hordeFront===gate.side));
 }
 assert.ok(MONSTER_VARIANTS.runner.speed>MONSTER_VARIANTS.walker.speed);
 assert.ok(MONSTER_VARIANTS.runner.attackInterval<MONSTER_VARIANTS.walker.attackInterval);
 assert.ok(MONSTER_VARIANTS.brute.hp>MONSTER_VARIANTS.walker.hp);
 assert.ok(MONSTER_VARIANTS.titan.damagesArmor);
 assert.equal(monsterProfile({kind:'monster'}),undefined);
 assert.equal(monsterProfile({monsterVariant:'__proto__'}),undefined);
});

test('early waves arrive in batches from alternating edges and later waves intensify toward the cutoff',()=>{
 const game=fixture();
 initializeMonsterHorde(game);
 for(const [front,expected,nearEdge] of [
  ['east',31,u=>u.x>=9100],['north',36,u=>u.z<=480],['south',41,u=>u.z>=3680],
 ]){
  game.units=[];
  game.state.time=game.state.nextMonster;
  updateMonsterHorde(game);
  assert.equal(game.units.length,expected);
  assert.ok(game.units.every(nearEdge));
  assert.equal(game.events.at(-1).count,expected);
  assert.deepEqual(game.events.at(-1).fronts,[front]);
 }
 assert.ok(game.units.some(u=>u.monsterVariant==='titan'));
 assert.ok(game.state.horde.interval<7);
 const mature=[179.9,180,450,630,899.9].map(time=>hordePressure(time,80));
 assert.deepEqual(mature.map(p=>p.activeCap),[108,144,168,198,198]);
 for(let i=1;i<mature.length;i++){
  if(i>1)assert.ok(mature[i].nextWaveSize>mature[i-1].nextWaveSize);
  assert.ok(mature[i].interval<mature[i-1].interval);
 }
 assert.deepEqual(hordePressure(900,100),{activeCap:198,nextWaveSize:126,interval:2});
 for(const [time,sides] of [[179,1],[180,2],[359.9,2],[360,3]]){
  game.units=[];game.state.time=game.state.nextMonster=time;
  updateMonsterHorde(game);
  assert.equal(game.state.horde.lastFronts.length,sides);
 }
 game.state.time=899.9;game.state.nextMonster=game.time;
 const cap=hordePressure(game.time,game.state.waves).activeCap;
 game.units=Array.from({length:cap-2},()=>({kind:'monster',hp:120}));
 updateMonsterHorde(game);
 assert.equal(game.units.length,cap-1);
 assert.equal(game.state.horde.lastWaveSize,1);
 assert.equal(game.units.filter(unit=>unit.monsterVariant==='overlord').length,0);
 const waves=game.state.waves;
 game.state.time=game.state.nextMonster=900;
 updateMonsterHorde(game);
 assert.equal(game.units.length,cap);
 assert.equal(game.units.filter(unit=>unit.monsterVariant==='overlord').length,1);
 assert.equal(game.state.waves,waves);
 assert.equal(game.state.signalTower.spawnClosed,true);
});

test('late timed waves raise the share of both heavy monsters and titans without changing their strengthened profiles',()=>{
 const game=fixture();
 initializeMonsterHorde(game);
 const sample=time=>{
  game.units=[];game.state.time=game.state.nextMonster=time;game.state.waves=80;
  updateMonsterHorde(game);
  const wave=game.units.filter(unit=>unit.monsterVariant!=='overlord');
  const ratio=variant=>wave.filter(u=>u.monsterVariant===variant).length/wave.length;
  return {brute:ratio('brute'),titan:ratio('titan')};
 };
 const mature=sample(719.9),surge=sample(720),final=sample(899.9);
 for(const variant of ['brute','titan']){
  assert.ok(surge[variant]>mature[variant]+.07);
  assert.ok(final[variant]>mature[variant]+.07);
 }
 assert.ok(final.brute+final.titan>surge.brute+surge.titan+.05);
 assert.deepEqual(['walker','runner','brute','titan'].map(key=>{
  const {hp,damageMin,damageMax}=MONSTER_VARIANTS[key];return [hp,damageMin,damageMax];
 }),[
  [828,55,94],[460,30,59],[1725,86,138],[2760,138,201],
 ]);
});

test('the wave timer neither advances nor creates offspring while paused or after victory',()=>{
 const game=fixture();
 initializeMonsterHorde(game);
 game.state.time=20;
 game.state.paused=true;
 updateMonsterHorde(game);
 assert.equal(game.units.length,HORDE_RULES.INITIAL);
 game.state.paused=false;
 game.state.winner=0;
 updateMonsterHorde(game);
 assert.equal(game.units.length,HORDE_RULES.INITIAL);
 assert.equal(game.state.waves,0);
 assert.equal(game.state.nextMonster,HORDE_RULES.INITIAL_INTERVAL);
});

test('whole elapsed minutes strengthen both existing monsters and new waves by 2% of base health',()=>{
 const game=new Game({mode:'Monster',playerFaction:'US',seed:220});
 const monster=game.units.find(unit=>unit.monsterVariant==='walker');
 const human=game.player,base=MONSTER_VARIANTS.walker.hp,playerHealth=human.maxHp;
 assert.equal(monster.maxHp,base);
 game.hit(monster,base*.6,{attacker:human});
 assert.ok(Math.abs(monster.hp/monster.maxHp-.4)<1e-10);
 game.state.nextMonster=Infinity;
 game.state.time=59.9;
 game.state.paused=true;
 game.step(1,{});
 assert.equal(game.time,59.9);
 assert.equal(monster.maxHp,base);
 game.state.paused=false;
 game.state.time=60-1/60-1e-12;
 game.step(1/60,{});
 assert.equal(monster.maxHp,base*1.02);
 assert.ok(Math.abs(monster.hp/monster.maxHp-.4)<1e-10);
 game.state.time=60.1;
 game.updateMode(1/60);
 assert.equal(monster.maxHp,base*1.02,'same-minute updates do not stack');
 const known=new Set(game.units);
 game.state.time=game.state.nextMonster=120;
 game.updateMode(1/60);
 const newWave=game.units.filter(unit=>unit.kind==='monster'&&!known.has(unit));
 assert.ok(newWave.length>0);
 for(const spawned of newWave)assert.equal(spawned.hp,monsterProfile(spawned).hp*1.04);
 assert.ok(Math.abs(monster.maxHp-base*1.04)<1e-10);
 assert.ok(Math.abs(monster.hp/monster.maxHp-.4)<1e-10);
 assert.equal(human.maxHp,playerHealth);
 assert.equal(monsterHealthMultiplier(119.99),1.02);
 assert.equal(monsterHealthMultiplier(120),1.04);
});

test('surviving monsters keep strengthening during cleanup and dead monsters stay dead',()=>{
 const game=new Game({mode:'Monster',playerFaction:'US',seed:220});
 const live=game.units.find(unit=>unit.monsterVariant==='brute');
 const dead=game.units.find(unit=>unit!==live&&unit.kind==='monster');
 Object.assign(game,{units:[game.player,live,dead]});
 const base=live.maxHp,deadMax=dead.maxHp;
 live.hp=base*.55;
 game.killUnit(dead);
 game.state.time=game.state.nextMonster=900;
 game.updateMode(1/60);
 assert.ok(game.state.signalTower.spawnClosed);
 assert.ok(Math.abs(live.maxHp-base*1.3)<1e-10);
 const boss=game.units.find(unit=>unit.id===game.state.horde.bossId);
 assert.equal(game.monsterCount(),2);
 assert.equal(boss.maxHp,189000);
 game.state.time=960;
 game.updateMode(1/60);
 assert.ok(Math.abs(live.maxHp-base*1.32)<1e-10);
 assert.ok(Math.abs(live.hp/live.maxHp-.55)<1e-10);
 assert.equal(game.monsterCount(),2);
 assert.equal(boss.maxHp,189000,'boss max HP stays fixed during cleanup');
 assert.equal(dead.hp,0);
 assert.equal(dead.maxHp,deadMax);
 game.killUnit(live);
 game.killUnit(boss);
 game.checkVictory();
 assert.equal(game.winner,0);
 game.step(1/60,{});
 assert.equal(game.time,960);
 game.restart();
 assert.equal(game.monsterCount(),60);
 assert.ok(game.units.filter(unit=>unit.kind==='monster').every(unit=>unit.hp===monsterProfile(unit).hp));
});

test('four complete monster sprites keep separate silhouettes and animated poses in view',async()=>{
 const frames=JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
 const pixels=fs.readFileSync(new URL('../assets/monster-v175.png',import.meta.url));
 const monsterAtlas={width:pixels.readUInt32BE(16),height:pixels.readUInt32BE(20)};
 assert.deepEqual([monsterAtlas.width,monsterAtlas.height],[1280,3840]);
 const draws=[],scales=[],c=new Proxy({
  drawImage(...args){draws.push({args,alpha:this.globalAlpha});},scale(...args){scales.push(args);},
 }, {get:(target,key)=>target[key]??(()=>{})});
 const canvas={clientWidth:1450,clientHeight:800,style:{},getContext:()=>c,addEventListener(){}};
 const renderer=new Renderer(canvas,fixture(),{...frames,atlas:{},monsterAtlas});
 await renderer.ready;
 const u={kind:'monster',id:1,x:4800,z:2100,hp:400,maxHp:400,team:1,state:'idle',facing:1};
 const dimensions={};
 for(const [row,variant] of ['walker','runner','brute','titan'].entries()){
  renderer.boxes.length=0;draws.length=0;
  renderer.unit({...u,monsterVariant:variant});
  const box=renderer.boxes[0];
  assert.ok(box);
  dimensions[variant]=[box.w,box.h];
  assert.equal(draws.length,1);
  const idle=monsterSpriteFrame(variant);
  assert.deepEqual(draws[0].args,[monsterAtlas,idle.x,idle.y,idle.w,idle.h,-idle.px,-idle.py,idle.w,idle.h]);
  assert.equal(idle.slot,64*row);
  assert.equal(monsterSpriteFrame(variant,'walk',.04).index,0);
  assert.equal(monsterSpriteFrame(variant,'walk',.04,{gait:1.55}).index,1);
  const melee=monsterSpriteFrame(variant,'melee',0,{progress:.5});
  assert.equal(melee.slot,idle.slot+33);
  const fallen=monsterSpriteFrame(variant,'death',500);
  assert.equal(fallen.slot,idle.slot+55);
  assert.ok(fallen.x+fallen.w<=monsterAtlas.width&&fallen.y+fallen.h<=monsterAtlas.height);
 }
 assert.ok(dimensions.runner[0]>dimensions.walker[0]&&dimensions.runner[1]<dimensions.walker[1]);
 assert.ok(dimensions.brute[0]>dimensions.walker[0]);
 assert.ok(dimensions.titan[0]>dimensions.brute[0]&&dimensions.titan[1]>dimensions.brute[1]);
 draws.length=0;scales.length=0;
 renderer.unit({...u,monsterVariant:'titan',hp:0,state:'death',animTime:2,deadTime:16,facing:-1});
 const frame=monsterSpriteFrame('titan','death',2);
 assert.deepEqual(draws.at(-1).args.slice(0,5),[monsterAtlas,frame.x,frame.y,frame.w,frame.h]);
 assert.ok(scales.at(-1)[0]<0&&draws.at(-1).alpha<1);
 renderer.boxes.length=0;draws.length=0;
 renderer.unit({...u,x:9500,monsterVariant:'titan'});
 assert.equal(renderer.boxes.length,0);
 assert.equal(draws.length,0);
 renderer.unit({...u});
 assert.equal(draws.at(-1).args[0],renderer.assets.atlas);
});
