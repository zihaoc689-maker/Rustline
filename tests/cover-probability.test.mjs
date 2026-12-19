import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {COVER_BLOCK_CHANCE,BULLET_SPEEDS} from '../ballistics.js';

function scene(weapon='AK'){
 const game=new Game({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',weapon,seed:17007});
 const player=game.player;game.units=[player];game.covers=[];game.vehicles=[];game.bullets=[];
 Object.assign(player,{x:500,z:380,cooldown:0,crouched:false});
 const target=game.spawnUnit(1,{x:1000,z:380,weapon:'AK'});target.hp=target.maxHp=1e9;
 return {game,player,target};
}
const crate=(id='wall',x=760,w=20)=>({id,x,z:380,w,d:220,h:75,type:'crate'});
function fire(game,player,target){
 // A real friendly soldier activates neutral cover; being on the shooter's
 // team keeps the observer off the projectile's enemy-collision list.
 for(const c of game.covers)if(!c.rearDefense&&['crate','sandbag'].includes(c.type)&&!game.units.some(u=>u.covering?.coverId===c.id)){
  const owner=game.spawnUnit(player.team,{x:c.x-c.w/2-23,z:c.z+24,weapon:'AK'});owner.invulnerable=true;assert.equal(game.attachCover(owner,c),true,'probability fixture is actually occupied');
 }
 game.random=()=>.5;player.cooldown=0;player.ammo=player.magSize;game.events=[];assert.equal(game.fire(player,target),true);
}

test('cover blocks rolls below 75 percent and passes rolls at or above the boundary',()=>{
 assert.equal(COVER_BLOCK_CHANCE,.75);
 for(const roll of [0,.749999,.75,.999999]){
  const {game,player,target}=scene();game.covers=[crate()];fire(game,player,target);
  let draws=0;game.random=()=>{draws++;return roll;};const hp=target.hp;game.updateBullets(.4);
  assert.equal(draws,1);assert.equal(target.hp<hp,roll>=.75);
  assert.equal(game.events.some(e=>e.type==='bulletImpact'&&e.coverId==='wall'),roll<.75);
  assert.equal(game.bullets.length,0);
 }
});

test('a seeded four-thousand-shot sample blocks approximately seventy-five percent',()=>{
 const {game,player,target}=scene();game.covers=[crate()];let blocked=0,rng=0x17a5;
 for(let n=0;n<4000;n++){
  fire(game,player,target);game.random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
  game.updateBullets(.4);blocked+=Number(game.events.some(e=>e.type==='bulletImpact'&&e.coverId==='wall'));
 }
 assert.ok(blocked>2880&&blocked<3120,`${blocked}/4000 rounds blocked`);
});

test('a thick cover is rolled only on contact and never rerolled during later flight steps',()=>{
 const {game,player,target}=scene();game.covers=[crate('thick',700,200)];fire(game,player,target);
 let draws=0;game.random=()=>{draws++;return .9;};const hp=target.hp;
 for(let i=0;i<5;i++)game.updateBullets(.001);assert.equal(draws,0,'unreached cover does not consume RNG');
 for(let i=0;i<30;i++)game.updateBullets(.001);assert.equal(draws,1);assert.ok(game.bullets[0].x>600&&game.bullets[0].x<800);
 assert.deepEqual(game.bullets[0].passedCoverIds,['thick']);
 for(let i=0;i<220;i++)game.updateBullets(.001);
 assert.equal(draws,1);assert.ok(target.hp<hp);assert.equal(game.bullets.length,0);
});

test('multiple covers roll in travel order and a blocking foreground cover prevents any rear roll',()=>{
 for(const rolls of [[.9,.1],[.1,.9],[.9,.9]]){
  const {game,player,target}=scene();game.covers=[crate('far',860),crate('near',700)];fire(game,player,target);
  let draws=0;game.random=()=>rolls[draws++];const hp=target.hp;game.updateBullets(.4);
  const blockedBy=game.events.find(e=>e.type==='bulletImpact')?.coverId;
  assert.equal(draws,rolls[0]<.75?1:2);
  assert.equal(blockedBy,rolls[0]<.75?'near':rolls[1]<.75?'far':undefined);
  assert.equal(target.hp<hp,rolls.every(n=>n>=.75));
 }
});

test('cover behind the nearest victim consumes no roll, even when a cover in front is passed',()=>{
 const {game,player,target}=scene();target.x=800;game.covers=[crate('behind',920),crate('front',700)];fire(game,player,target);
 let draws=0;game.random=()=>{draws++;return .9;};const hp=target.hp;game.updateBullets(.4);
 assert.equal(draws,1);assert.ok(target.hp<hp);assert.ok(game.events.some(e=>e.targetId===target.id));
 const noFront=scene();noFront.target.x=700;noFront.game.covers=[crate('behind',900)];fire(noFront.game,noFront.player,noFront.target);
 noFront.game.random=()=>{throw new Error('wall behind victim must not consume a roll');};noFront.game.updateBullets(.4);
 assert.ok(noFront.target.hp<noFront.target.maxHp);
});

test('each shotgun pellet independently encounters the same cover once',()=>{
 const {game,player,target}=scene('Toz');target.x=900;game.covers=[crate('wide',700,80)];fire(game,player,target);
 let draws=0;game.random=()=>[.1,.9,.1,.9,.1][draws++];game.updateBullets(.4);
 assert.equal(draws,5);assert.equal(game.events.filter(e=>e.coverId==='wide').length,3);
 assert.equal(game.events.filter(e=>e.targetId===target.id).length,2);
});

test('friendly rear sandbags and supported fire retain their guaranteed clearance without cover rolls',()=>{
 for(const supported of [false,true]){
  const {game,player,target}=scene();
  const c={...crate('clear',650,80),type:'sandbag',...(supported?{}:{rearDefense:true,team:0,hp:1500,maxHp:1500})};game.covers=[c];
  if(supported){player.x=570;assert.equal(game.attachCover(player,c),true);}
  fire(game,player,target);game.random=()=>{throw new Error('friendly/supported cover must not consume a roll');};game.updateBullets(.4);
  assert.ok(target.hp<target.maxHp);
 }
});

test('Gatling rounds use finite high-speed travel and the same probabilistic cover rule',()=>{
 const {game,player,target}=scene();game.equip(player,'Gatling');game.covers=[crate()];fire(game,player,target);
 assert.equal(game.bullets[0].speed,BULLET_SPEEDS.Gatling);assert.equal(BULLET_SPEEDS.Gatling,2750);
 game.random=()=>.9;game.updateBullets(.4);assert.ok(target.hp<target.maxHp);
});
