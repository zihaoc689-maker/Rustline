import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateFieldCoverAI,FIELD_COVER_RULES} from '../cover-tactics.js';

function encounter(){
 const game=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1193});
 game.covers=[];game.units=[];game.vehicles=[];game.grenades=[];game.bullets=[];
 const cover={id:'mid',type:'crate',x:1000,z:380,w:120,d:120,h:75};game.covers.push(cover);
 const u=game.spawnUnit(0,{x:750,z:350,weapon:'AK'}),enemy=game.spawnUnit(1,{x:1400,z:380,weapon:'AK'});
 u.cooldown=0;u.grenades=0;u.medkits=0;enemy.cooldown=Infinity;enemy.hp=enemy.maxHp=10000;
 return {game,u,enemy,cover};
}
function tickCover(game,u,enemy,steps){
 for(let i=0;i<steps;i++){
  game.state.time+=1/60;u.cooldown=Math.max(0,u.cooldown-1/60);
  if(u.reloadTime>0){u.reloadTime=Math.max(0,u.reloadTime-1/60);if(!u.reloadTime)u.ammo=u.magSize;}
  updateFieldCoverAI(game,u,1/60,enemy);
  game.updateBullets?.(1/60);
 }
}
test('a rifle AI navigates to the protected side of central cover, attaches, and shoots from it',()=>{
 const {game,u,enemy,cover}=encounter(),before=u.x;
 tickCover(game,u,enemy,90);
 assert.equal(u.covering?.coverId,cover.id);assert.ok(u.x>before);assert.ok(u.x<cover.x-cover.w/2);
 assert.equal(u.tacticalState,'cover');assert.ok(u.ammo<u.magSize||u.reloadTime>0);assert.ok(game.events.some(e=>e.type==='shot'));
 tickCover(game,u,enemy,30);assert.ok(enemy.hp<enemy.maxHp,'real shots from the cover eventually hit after travel');
});
test('the real game AI loop seeks central cover and its travelling rounds damage the enemy',()=>{
 const {game,u,enemy,cover}=encounter();
 enemy.action={type:'hold',targetId:enemy.id};enemy.actionTime=Infinity;
 for(let i=0;i<150;i++)game.tick(1/60);
 assert.equal(u.covering?.coverId,cover.id);assert.equal(u.tacticalState,'cover');
 assert.ok(game.events.some(e=>e.type==='shot'&&e.unitId===u.id));
 assert.ok(enemy.hp<enemy.maxHp,'entity rounds arrive during the actual fixed update');
});
test('two cover seats are enforced while approaching and downed users free their reservations',()=>{
 const {game,u,enemy,cover}=encounter();
 const v=game.spawnUnit(0,{x:750,z:420,weapon:'AK'}),third=game.spawnUnit(0,{x:750,z:500,weapon:'AK'});
 updateFieldCoverAI(game,u,1/60,enemy);updateFieldCoverAI(game,v,1/60,enemy);
 assert.notEqual(u.fieldCover.slot,v.fieldCover.slot);assert.equal(updateFieldCoverAI(game,third,1/60,enemy),false);
 u.state='wounded';game.state.time=1;assert.equal(updateFieldCoverAI(game,third,1/60,enemy),true);
 assert.equal(third.fieldCover.coverId,cover.id);
});
test('cover occupation has a bounded holding time and releases for charge orders, grenades and close enemies',()=>{
 for(const reason of ['timeout','order','grenade','close']){
  const {game,u,enemy}=encounter();tickCover(game,u,enemy,85);assert.ok(u.covering);
  if(reason==='timeout')game.state.time=u.fieldCover.until+.01;
  if(reason==='order')u.order={kind:'charge',until:game.time+18};
  if(reason==='grenade')game.grenades.push({x:u.x,z:u.z,ttl:.6});
  if(reason==='close')enemy.x=u.x+80;
  assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false,reason);assert.equal(u.fieldCover,null);assert.equal(u.covering,null);
 }
 assert.ok(FIELD_COVER_RULES.HOLD_MAX<=3);
});
test('blocked firing positions are abandoned after a short pause and destroyed cover is not reused',()=>{
 const {game,u,enemy,cover}=encounter();tickCover(game,u,enemy,85);assert.ok(u.covering);
 // A static wall blocks the firing seat even when no second soldier is nearby.
 game.covers.push({id:'obstruction',type:'wall',x:1250,z:380,w:70,d:240,h:75});
 updateFieldCoverAI(game,u,1/60,enemy);game.state.time+=FIELD_COVER_RULES.BLOCKED_LIMIT+.01;assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false);assert.equal(u.covering,null);
 game.covers=[cover];game.state.time+=FIELD_COVER_RULES.SAME_COVER_DELAY+.1;u.x=800;u.z=380;updateFieldCoverAI(game,u,1/60,enemy);assert.ok(u.fieldCover);
 game.covers=[];assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false);assert.equal(u.fieldCover,null);
});
test('healthy riflemen skip cover that sends them backward and do not immediately recycle the same position',()=>{
 const {game,u,enemy,cover}=encounter();u.x=1150;u.z=350;
 assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false,'rear-facing seat would give up more than fifty-five units of progress');
 u.x=800;u.z=380;game.state.time=2;tickCover(game,u,enemy,85);assert.ok(u.covering);
 game.state.time=u.fieldCover.until+.01;assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false);const released=game.time;
 game.state.time=released+FIELD_COVER_RULES.RETRY_DELAY+.01;
 assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false,'same cover is avoided beyond the general retry delay');
 assert.equal(u.covering,null);assert.equal(u.fieldCover,null);
});
test('guard duty, monsters, knife units, and rear defenses do not enter the central cover policy',()=>{
 for(const change of [{garrisonRole:'guard'},{kind:'monster'},{faction:'Bandit'},{weapon:'Blade'},{mounted:{id:'pk0'}}]){
  const {game,u,enemy}=encounter();Object.assign(u,change);assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false);
 }
 const {game,u,enemy,cover}=encounter();cover.rearDefense=true;cover.team=0;assert.equal(updateFieldCoverAI(game,u,1/60,enemy),false);
});
