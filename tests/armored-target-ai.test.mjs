import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateSupportAI} from '../field-support.js';

function scene(targetKind='bradley',weapon='AK',team=0,distance=80){
 const g=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1125});
 g.units=[];g.covers=[];g.vehicles=[];g.random=()=>.5;
 const u=g.spawnUnit(team,{x:900,z:570,weapon,...(weapon==='Gatling'?{supportRole:'heavy'}:{})});
 Object.assign(u,{cooldown:0,grenades:0,medkits:0,rushCooldown:Infinity});
 let enemy;
 if(targetKind==='bradley'){
  g.state.support.points[1-team]=160;g.requestSupport(1-team,'armor',{x:1950,z:570});enemy=g.supports[0];enemy.x=900+distance;enemy.z=570;
 }else enemy=g.spawnUnit(1-team,{x:900+distance,z:570,kind:targetKind});
 g.events=[];return {g,u,enemy};
}

test('nearby riflemen and heavy gunners shoot armored targets instead of using ineffective melee',()=>{
 for(const targetKind of ['bradley','tank'])for(const weapon of ['AK','Gatling'])for(const team of [0,1]){
  const {g,u,enemy}=scene(targetKind,weapon,team),ammo=u.ammo,hp=enemy.hp;
  assert.equal(g.nearestEnemy(u),enemy);g.updateAI(u,1/60);
  assert.equal(u.ammo,ammo-1,`${targetKind}/${weapon}/${team} fires one real round`);
  assert.ok(g.events.some(e=>e.type==='shot'&&e.weapon===weapon));assert.ok(!g.events.some(e=>e.type==='melee'));
  g.updateBullets(.2);assert.ok(enemy.hp<hp,`${targetKind}/${weapon}/${team} receives physical projectile damage`);
 }
});

test('armored targets cannot trigger a rifle melee rush and cancel a stale rush from a previous target',()=>{
 for(const targetKind of ['bradley','tank'])for(const rushTime of [0,3]){
  const {g,u}=scene(targetKind,'AK',0,200);u.rushCooldown=0;u.rushTime=rushTime;g.random=()=>0;
  const ammo=u.ammo;g.updateAI(u,1/60);assert.equal(u.rushTime,0);assert.equal(u.ammo,ammo-1);assert.ok(!g.events.some(e=>e.type==='melee'));
 }
});

test('an unmounted rear operator keeps firing while moving toward its post beside enemy armor',()=>{
 for(const targetKind of ['bradley','tank']){
  const {g,u}=scene(targetKind);const gun={id:'test-pk',type:'pk',team:0,rearDefense:true,x:500,z:570,mountX:465,mountZ:570,sector:1,owner:null};g.covers=[gun];u.garrisonRole='pk';u.garrisonGunId=gun.id;u.garrisonSlot=1;
  const ammo=u.ammo,x=u.x;assert.equal(updateSupportAI(g,u,1/60),true);assert.equal(u.mounted,null);assert.ok(u.x<x,'the operator still moves to its assigned post');
  assert.equal(u.ammo,ammo-1);assert.ok(g.events.some(e=>e.type==='shot'));assert.ok(!g.events.some(e=>e.type==='melee'));
 }
});

test('ordered infantry also fires at point-blank armor and respects ammunition and cooldowns',()=>{
 for(const targetKind of ['bradley','tank']){
  const {g,u}=scene(targetKind);const leader=g.spawnUnit(0,{x:500,z:570});u.order={kind:'charge',leaderId:leader.id,until:20,slot:0};const ammo=u.ammo;
  assert.equal(updateSupportAI(g,u,1/60),true);assert.equal(u.ammo,ammo-1);assert.ok(!g.events.some(e=>e.type==='melee'));
  g.events=[];assert.equal(updateSupportAI(g,u,1/60),true);assert.equal(u.ammo,ammo-1,'the weapon cooldown prevents an extra round');
  u.cooldown=0;u.ammo=0;g.events=[];assert.equal(updateSupportAI(g,u,1/60),true);assert.ok(u.reloadTime>0);assert.ok(!g.events.some(e=>e.type==='shot'||e.type==='melee'));
 }
});

test('ordinary enemy infantry retains close melee and the existing optional rifle rush',()=>{
 const {g,u,enemy}=scene('human'),ammo=u.ammo,hp=enemy.hp;g.updateAI(u,1/60);
 assert.equal(u.ammo,ammo);assert.ok(g.events.some(e=>e.type==='melee'));assert.ok(enemy.hp<hp);
 const far=scene('human','AK',0,200);far.u.rushCooldown=0;far.g.random=()=>0;far.g.updateAI(far.u,1/60);assert.equal(far.u.rushTime,3);
});

test('knife-only units prefer attackable infantry and do not pursue immune hulls when no infantry remains',()=>{
 for(const kind of ['bandit','monster'])for(const targetKind of ['bradley','tank']){
  const {g,u,enemy}=scene(targetKind);if(kind==='bandit'){u.faction='Bandit';g.equip(u,'Blade');}else{u.kind='monster';g.equip(u,'MonsterBlade');}
  const infantry=g.spawnUnit(1,{x:1700,z:570});assert.equal(g.nearestEnemy(u),infantry);g.killUnit(infantry,u);assert.equal(g.nearestEnemy(u),null);
  const hp=enemy.hp,x=u.x;g.events=[];g.updateAI(u,1/60);assert.equal(enemy.hp,hp);assert.equal(u.x,x);assert.ok(!g.events.some(e=>e.type==='melee'));
 }
});
