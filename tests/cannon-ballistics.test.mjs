import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BULLET_SPEEDS} from '../ballistics.js';

function scene(weapon='BradleyCannon'){
 const game=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1802});
 game.units=[];game.covers=[];game.vehicles=[];game.bullets=[];game.events=[];game.effects=[];
 const actor={id:'bradley:test:'+weapon,team:0,x:500,z:380,h:0,hp:1,maxHp:1,state:'idle',faction:'Normal',kind:'human',weapon,ammo:99999,magSize:99999,cooldown:0,muzzleForward:weapon==='BradleyCannon'?144:80,muzzleHeight:weapon==='BradleyCannon'?74:100};
 const target=game.spawnUnit(1,{x:1000,z:380,weapon:'AK'});target.hp=target.maxHp=10000;game.random=()=>.5;
 return {game,actor,target};
}
const enemy=(game,x,z,hp=10000)=>{const u=game.spawnUnit(1,{x,z,weapon:'AK'});u.hp=u.maxHp=hp;return u;};
const bag=(id,team,x,z=380)=>({id,type:'sandbag',rearDefense:true,team,x,z,w:20,d:30,h:52,hp:1500,maxHp:1500});

test('Bradley cannon and HMG have separate finite flight speeds and physical muzzle heights',()=>{
 for(const key of ['BradleyCannon','BradleyHMG']){
  const {game,actor,target}=scene(key),hp=target.hp;assert.equal(game.fire(actor,target),true);
  const b=game.bullets[0];assert.equal(b.x,500+actor.muzzleForward);assert.equal(b.h,actor.muzzleHeight);
  assert.equal(b.speed,key==='BradleyCannon'?2125:3125);assert.equal(b.speed,BULLET_SPEEDS[key]);
  assert.equal(b.visual,key==='BradleyCannon'?'cannon':'hmg');assert.equal(b.blastRadius,key==='BradleyCannon'?125:0);
  assert.equal(target.hp,hp);game.updateBullets(.01);assert.equal(target.hp,hp);assert.ok(game.bullets[0].x>b.originX);
 }
});

test('one cannon impact damages its direct target and nearby enemies exactly once with falloff',()=>{
 const {game,actor,target}=scene(),near=enemy(game,1020,430),edge=enemy(game,1115,380),far=enemy(game,1125,380);
 const ally=game.spawnUnit(0,{x:1000,z:410}),allyHp=ally.hp,hits=new Map(),originalHit=game.hit.bind(game);
 game.hit=(u,...args)=>{hits.set(u.id,(hits.get(u.id)||0)+1);return originalHit(u,...args);};
 game.fire(actor,target);const damage=game.bullets[0].damage;game.updateBullets(.3);
 assert.equal(target.hp,10000-damage,'direct victim receives one payload, without an extra direct hit');
 assert.ok(near.hp<10000);assert.ok(near.hp>target.hp,'nearby splash attenuates');assert.ok(Math.abs(edge.hp-(10000-damage*.2))<1e-8);
 assert.equal(far.hp,10000);assert.equal(ally.hp,allyHp);assert.equal(hits.get(target.id),1);assert.equal(hits.get(near.id),1);
 assert.equal(game.effects.filter(e=>e.type==='cannonExplosion').length,1);assert.equal(game.events.filter(e=>e.type==='explosion').length,1);assert.equal(game.bullets.length,0);
});

test('splash preserves invulnerability and friendly safety while virtual shell kills earn team points',()=>{
 const {game,actor,target}=scene(),second=enemy(game,1000,430,10),immune=enemy(game,1000,420);
 const ally=game.spawnUnit(0,{x:1000,z:400});immune.invulnerable=true;target.hp=100;
 const allyHp=ally.hp;game.fire(actor,target);game.random=()=>.1;game.updateBullets(.3);
 assert.equal(target.state,'death');assert.equal(second.state,'death');assert.equal(immune.hp,10000);assert.equal(ally.hp,allyHp);
 assert.equal(game.state.support.points[0],40);assert.equal(game.state.support.earned[0],40);
 game.updateBullets(1);assert.equal(game.state.support.points[0],40,'a removed shell cannot credit kills twice');
});

test('a cannon stopped by cover detonates at the front and damages the enemy bag only once',()=>{
 const {game,actor,target}=scene(),wall=bag('enemy-wall',1,900),friendly=bag('friendly-wall',0,900,425);game.covers=[wall,friendly];
 game.fire(actor,target);const damage=game.bullets[0].damage;game.random=()=>.5;game.updateBullets(.3);
 assert.equal(wall.hp,1500-damage);assert.equal(friendly.hp,1500);assert.ok(target.hp<10000,'nearby blast can reach behind the point of impact');
 const burst=game.effects.find(e=>e.type==='cannonExplosion');assert.equal(burst.x,890);assert.equal(burst.z,380);
 assert.equal(game.events.filter(e=>e.type==='coverHit'&&e.coverId===wall.id).length,1);
});

test('the same 75 percent cover decision lets a cannon shell pass and burst behind the wall',()=>{
 for(const roll of [.749999,.75]){
  const {game,actor,target}=scene(),wall=bag('wall',1,800);game.covers=[wall];game.fire(actor,target);
  const projectile=game.bullets[0];game.random=()=>roll;game.updateBullets(.4);
  const burst=game.effects.find(e=>e.type==='cannonExplosion');
  if(roll<.75)assert.equal(burst.x,790);
  else{
   assert.ok(burst.x>wall.x+wall.w/2&&burst.x<target.x);
   assert.equal(game.events.find(e=>e.type==='bulletImpact').targetId,target.id);
  }
  assert.equal(projectile.passedCoverIds.includes('wall'),roll>=.75);assert.equal(target.hp<10000,roll>=.75);
 }
});

test('HMG rounds damage one intercepted enemy without cannon area damage',()=>{
 const {game,actor,target}=scene('BradleyHMG'),near=enemy(game,1000,430);game.fire(actor,target);const damage=game.bullets[0].damage;
 game.updateBullets(.3);assert.equal(target.hp,10000-damage);assert.equal(near.hp,10000);assert.equal(game.effects.some(e=>e.type==='cannonExplosion'),false);
});

test('extended vehicle barrels never teleport a cannon round past a close victim',()=>{
 const {game,actor,target}=scene();target.x=550;game.fire(actor,target);
 const projectile=game.bullets[0];assert.ok(projectile.x<target.x);assert.equal(projectile.h,74);assert.equal(target.hp,10000);
 game.updateBullets(1/60);assert.ok(target.hp<10000);assert.equal(game.bullets.length,0);
});

test('downed units do not intercept the shell before its intended impact',()=>{
 const {game,actor,target}=scene(),downed=enemy(game,700,380);game.downUnit(downed,actor);const bleed=downed.bleedTime;
 game.fire(actor,target);game.updateBullets(.1);assert.ok(game.bullets[0].x>downed.x+downed.radius);assert.equal(downed.bleedTime,bleed);
 game.updateBullets(.2);assert.equal(downed.bleedTime,bleed,'the final blast is outside the distant casualty');assert.ok(target.hp<10000);
});

test('a missed cannon round explodes at its last aimed point, while a long shot respects maximum range',()=>{
 const {game,actor,target}=scene();game.fire(actor,target);target.z=650;const nearby=enemy(game,1040,420);
 game.updateBullets(.5);assert.equal(game.effects.find(e=>e.type==='cannonExplosion').x,1000);assert.equal(target.hp,10000);assert.ok(nearby.hp<10000);
 game.units=game.units.filter(u=>u!==nearby);game.effects=[];actor.cooldown=0;game.fire(actor,{x:2500,z:380});game.updateBullets(2);
 assert.equal(game.effects.find(e=>e.type==='cannonExplosion').x,2144);assert.equal(game.bullets.length,0);
});

test('out-of-world cannon expiration keeps its explosion inside the map bounds',()=>{
 const {game,actor}=scene();actor.x=game.width-250;game.fire(actor,{x:game.width+1000,z:380});game.updateBullets(.3);
 const burst=game.effects.find(e=>e.type==='cannonExplosion');assert.ok(burst.x>=0&&burst.x<=game.width);assert.ok(burst.z>=0&&burst.z<=game.depth);
 assert.equal(game.bullets.length,0);
});

test('pause freezes armed shells and victory prevents any later cannon damage',()=>{
 const {game,actor,target}=scene();game.fire(actor,target);const before=JSON.stringify(game.bullets);game.state.paused=true;game.updateBullets(2);
 assert.equal(JSON.stringify(game.bullets),before);assert.equal(target.hp,10000);
 game.state.paused=false;game.finish(0);game.updateBullets(2);assert.equal(target.hp,10000);assert.equal(game.effects.some(e=>e.type==='cannonExplosion'),false);
});
