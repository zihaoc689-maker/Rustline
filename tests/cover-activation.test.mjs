import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';

function scene(){
 const game=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1121});game.units=[];game.covers=[];game.vehicles=[];game.random=()=>.5;
 const cover={id:'middle',type:'crate',x:1000,z:570,w:100,d:100,h:75};game.covers=[cover];const shooter=game.spawnUnit(0,{x:500,z:570,weapon:'AK'}),target=game.spawnUnit(1,{x:1450,z:570,weapon:'AK'});target.hp=target.maxHp=10000;shooter.cooldown=0;return {game,cover,shooter,target};
}
function occupy(game,cover,team=0,options={}){const u=game.spawnUnit(team,{x:cover.x-75,z:cover.z-24,...options});assert.equal(game.attachCover(u,cover),true);return u;}
function shoot(game,shooter,target,roll=.5){shooter.cooldown=0;game.random=()=>.5;assert.equal(game.fire(shooter,target),true);game.random=()=>roll;game.updateBullets(.6);}

test('unoccupied middle cover passes actual bullets and movement without a blocking roll',()=>{
 const {game,cover,shooter,target}=scene();assert.equal(game.blocksCoverFor(cover,0),false);assert.equal(game.blocksCoverFor(cover,1),false);const before=target.hp;shoot(game,shooter,target,0);assert.ok(target.hp<before);assert.ok(!game.events.some(e=>e.type==='bulletImpact'&&e.coverId===cover.id));
 const walker=game.spawnUnit(0,{x:800,z:570});game.resolveCover(walker,200,0);assert.equal(walker.x,1000);
});

test('a real occupied seat activates movement collision and retains the 75-percent projectile rule',()=>{
 for(const roll of [.749999,.75]){
  const {game,cover,shooter,target}=scene();occupy(game,cover);assert.equal(game.blocksCoverFor(cover,0),true);assert.equal(game.blocksCoverFor(cover,1),true);const hp=target.hp;shoot(game,shooter,target,roll);assert.equal(target.hp<hp,roll>=.75);
  const walker=game.spawnUnit(1,{x:800,z:570});game.resolveCover(walker,200,0);assert.ok(Math.abs(walker.x-cover.x)>=cover.w/2+walker.radius);
 }
});

test('AI approach reservations and an abandoned distant seat do not make neutral cover solid',()=>{
 const {game,cover}=scene(),u=game.spawnUnit(0,{x:900,z:500});u.fieldCover={coverId:cover.id,slot:0,approachUntil:100};assert.equal(game.blocksCoverFor(cover,1),false);
 u.covering={coverId:cover.id,x:900,z:500};u.x+=12.01;assert.equal(game.blocksCoverFor(cover,1),false);u.x-=.01;assert.equal(game.blocksCoverFor(cover,1),true);
});

test('either team can activate a middle cover and its seated shooter can fire over it',()=>{
 for(const team of [0,1]){
  const {game,cover}=scene();game.units=[];
  const u=occupy(game,cover,team),victim=game.spawnUnit(1-team,{x:1450,z:u.z});victim.hp=victim.maxHp=10000;assert.equal(game.blocksCoverFor(cover,1-team),true);const hp=victim.hp;shoot(game,u,victim,0);assert.ok(victim.hp<hp,'an active seated shooter retains guaranteed muzzle clearance');
 }
});

test('last occupant leaving, falling down or dying immediately restores passage',()=>{
 for(const action of ['leave','down','death']){
  const {game,cover}=scene(),u=occupy(game,cover);assert.equal(game.blocksCoverFor(cover,1),true);if(action==='leave')game.releaseCover(u);if(action==='down')game.downUnit(u,{team:1});if(action==='death')game.killUnit(u,{team:1});assert.equal(game.blocksCoverFor(cover,1),false,action);
 }
});

test('cover occupancy follows seating, displacement and knockdown within one simulation step',()=>{
 const {game,cover,shooter,target}=scene();
 Object.assign(shooter,{x:cover.x-75,z:cover.z-24});
 let checked=false;
 game.updateAI=u=>{
  if(u===shooter){
   assert.equal(game.blocksBulletFor(cover,target.team),false);
   assert.equal(game.attachCover(shooter,cover),true);
   return;
  }
  assert.equal(game.blocksBulletFor(cover,target.team),true);
  const seatX=shooter.x;
  shooter.x+=13;
  assert.equal(game.blocksBulletFor(cover,target.team),false);
  shooter.x=seatX;
  assert.equal(game.blocksBulletFor(cover,target.team),true);
  assert.equal(game.downUnit(shooter,target),true);
  assert.equal(game.blocksBulletFor(cover,target.team),false);
  checked=true;
 };
 game.step(1/60,{});
 assert.equal(checked,true);
});

test('two valid seats keep cover active until both are vacated and retain the two-person capacity',()=>{
 const {game,cover}=scene(),a=occupy(game,cover),b=occupy(game,cover);const third=game.spawnUnit(0,{x:925,z:570});assert.equal(game.attachCover(third,cover),false);game.releaseCover(a);assert.equal(game.blocksCoverFor(cover,1),true);game.releaseCover(b);assert.equal(game.blocksCoverFor(cover,1),false);
});

test('heavy human soldiers can activate cover but tanks and monsters cannot do so by carrying a stale seat',()=>{
 const {game,cover}=scene(),u=occupy(game,cover,0,{supportRole:'heavy'});assert.equal(u.kind,'human');assert.equal(game.blocksCoverFor(cover,1),true);for(const kind of ['tank','monster']){u.kind=kind;assert.equal(game.blocksCoverFor(cover,1),false,kind);}u.kind='human';u.state='ride';assert.equal(game.blocksCoverFor(cover,1),false);
});

test('rear defenses retain their team-specific movement and bullet rules while empty',()=>{
 const game=new Game({mode:'Battle',playerTeam:-1,seed:1122}),bag=game.covers.find(c=>c.rearDefense&&c.type==='sandbag'&&c.team===0),pk=game.covers.find(c=>c.type==='pk');game.units=[];assert.equal(game.blocksCoverFor(bag,0),false);assert.equal(game.blocksCoverFor(bag,1),true);assert.equal(game.blocksCoverFor(pk,1),false);bag.hp=0;assert.equal(game.blocksCoverFor(bag,1),false);
});

test('central sandbags and crates use the same occupation gate and non-cover scenery is unaffected',()=>{
 const {game,cover}=scene();cover.type='sandbag';assert.equal(game.blocksCoverFor(cover,1),false);const u=occupy(game,cover);assert.equal(game.blocksCoverFor(cover,1),true);game.releaseCover(u);assert.equal(game.blocksCoverFor(cover,1),false);assert.equal(game.blocksCoverFor({...cover,type:'wall'},1),true);
});
