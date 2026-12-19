import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {armoredFiringPoint,HEAVY_FLAME_WAKE} from '../ballistics.js';
import {HEAVY_RPG,HEAVY_RPG_PROJECTILE_SPEED,HEAVY_RPG_TRAIL} from '../heavy-rpg.js';
import {TANK_RULES} from '../tank-support.js';
import {updateIncendiaryFire} from '../incendiary-support.js';

function range(weapon){
 const game=new Game({mode:'Battle',map:1,leftFaction:'US',rightFaction:'Russia',playerTeam:-1,seed:840});
 Object.assign(game,{units:[],covers:[],bullets:[],effects:[],events:[]});
 game.random=()=>.5;
 const actor=game.spawnUnit(0,{supportRole:'heavy',weapon,x:500,z:650});
 assert.equal(actor.weapon,weapon);
 actor.cooldown=0;
 return {game,actor};
}

test('heavy RPG flies before hitting armor and resolves one compact blast',()=>{
 const {game,actor}=range('HeavyRPG');
 const tank=game.spawnUnit(1,{kind:'tank',x:1100,z:650});
 const target=armoredFiringPoint(tank);
 const nearby=game.spawnUnit(1,{x:930,z:731});
 const ally=game.spawnUnit(0,{x:930,z:727});
 const armorHp=tank.hp,infantryHp=nearby.hp,friendlyHp=ally.hp;
 assert.ok(game.fire(actor,target));
 assert.equal(actor.ammo,0);
 const [rocket]=game.bullets;
 assert.equal(game.bullets.length,1);
 assert.equal(rocket.speed,HEAVY_RPG_PROJECTILE_SPEED);
 assert.equal(rocket.speed,1612);
 assert.equal(rocket.armoredDirectDamageMultiplier,1.62);
 assert.equal(rocket.blastRadius,HEAVY_RPG.explosiveRadius);
 game.updateBullets(.05);
 assert.ok(Math.abs(rocket.distance-80.6)<1e-8);
 assert.equal(tank.hp,armorHp);
 game.random=()=>0;
 game.updateBullets(1);
 const directDamage=rocket.damage*HEAVY_RPG.armoredDamageMultiplier*HEAVY_RPG.armoredDirectDamageMultiplier*TANK_RULES.BLAST_MULTIPLIER;
 assert.ok(Math.abs(tank.hp-(armorHp-directDamage))<1e-8);
 assert.equal(ally.hp,friendlyHp);
 assert.equal(game.events.filter(event=>event.type==='explosion'&&event.weapon==='HeavyRPG').length,1);
 const impacts=game.effects.filter(effect=>effect.type==='cannonExplosion');
 assert.equal(impacts.length,1);
 const splashDistance=Math.hypot(nearby.x-impacts[0].x,nearby.z-impacts[0].z);
 const splashDamage=rocket.damage*Math.max(.2,1-splashDistance/rocket.blastRadius);
 assert.ok(splashDistance<rocket.blastRadius&&Math.abs(nearby.hp-(infantryHp-splashDamage))<1e-8);
 assert.equal(game.traces.at(-1).life,HEAVY_RPG_TRAIL.FADE_SECONDS);
 assert.equal(game.bullets.length,0);
});

test('a solid wall stops the heavy RPG at its true impact point',()=>{
 const {game,actor}=range('HeavyRPG');
 const wall={id:'barrier',type:'terrain',x:700,z:650,w:50,d:110,h:100,terrainSolid:true,blocksProjectiles:true,indestructible:true};
 game.covers=[wall];
 const target=game.spawnUnit(1,{x:1050,z:650,weapon:'AK'}),hp=target.hp;
 assert.ok(game.fire(actor,target));
 game.updateBullets(1);
 const impact=game.effects.find(effect=>effect.type==='cannonExplosion');
 assert.equal(impact.x,wall.x-wall.w/2);
 assert.equal(target.hp,hp);
});

test('heavy RPG can make direct contact beyond its previous range and remains bounded at 1350',()=>{
 const {game,actor}=range('HeavyRPG');
 const enemy=game.spawnUnit(1,{kind:'tank',x:actor.x+1450,z:actor.z});
 const aim=armoredFiringPoint(enemy),before=enemy.hp;
 assert.ok(game.fire(actor,aim));
 const [rocket]=game.bullets;
 assert.ok(rocket.range>1050&&rocket.range<=1350);
 game.updateBullets(1050/rocket.speed);
 assert.equal(enemy.hp,before);
 game.updateBullets(1);
 assert.ok(enemy.hp<before);
 assert.ok(game.events.some(event=>event.type==='explosion'&&event.weapon==='HeavyRPG'));
 game.covers=[];actor.cooldown=0;actor.ammo=1;
 assert.ok(game.fire(actor,{x:actor.x+2000,z:actor.z+50}));
 assert.equal(game.bullets.at(-1).range,1350);
});

test('the broad flame stream ignites a confirmed hit and leaves protected targets unaffected',()=>{
 for(const guard of ['none','wall','shield']){
  const {game,actor}=range('HeavyFlamethrower');
  const target=game.spawnUnit(1,{x:765,z:650,weapon:'AK'}),hp=target.hp;
  if(guard==='wall')game.covers=[{id:'panel',type:'terrain',x:688,z:650,w:42,d:145,h:100,terrainSolid:true,blocksProjectiles:true,indestructible:true}];
  if(guard==='shield')target.forcefield={hp:70,maxHp:70};
  assert.ok(game.fire(actor,target));
  assert.equal(game.bullets.length,5);
  assert.equal(new Set(game.bullets.map(round=>round.dz)).size,5);
  game.updateBullets(1);
  if(guard==='none'){
   assert.ok(target.hp<hp&&target.burning);
   const afterContact=target.hp;
   updateIncendiaryFire(game,1);
   assert.ok(target.hp<afterContact);
  }else{
   assert.equal(target.burning,undefined);
   assert.equal(target.hp,hp);
  }
 }
});

test('the expanded flame fan reaches farther and spreads the same damage across five paths',()=>{
 const {game,actor}=range('HeavyFlamethrower');
 const enemy=game.spawnUnit(1,{x:945,z:650,weapon:'AK'}),enemyHealth=enemy.hp;
 assert.ok(game.fire(actor,enemy));
 const angles=game.bullets.map(round=>Math.atan2(round.dz,round.dx));
 assert.ok(Math.abs(angles[4]-angles[0]-.658)<1e-8);
 assert.ok(game.bullets.every(round=>round.range===400));
 assert.equal(game.bullets.reduce((damage,round)=>damage+round.damage,0),21);
 game.updateBullets(1);
 assert.ok(enemy.hp<enemyHealth&&enemy.burning);
 assert.ok(game.traces.every(trace=>trace.duration===HEAVY_FLAME_WAKE.FADE_SECONDS));
});
