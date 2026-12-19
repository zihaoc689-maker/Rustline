import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {abramsEscortActive} from '../faction-support.js';
import {updateTank} from '../tank-support.js';
import {selectLaneEnemy} from '../tactics.js';
import {Renderer} from '../renderer.js';

function scene(mode='Battle',legacyFactions=false){
 const game=new Game({mode,map:1,playerTeam:0,playerFaction:'US',leftFaction:'US',rightFaction:'Russia',seed:195},{legacyFactions});
 Object.assign(game,{units:[],covers:[],supports:[],supplyStations:[],vehicles:[],events:[]});
 const tank=game.spawnUnit(0,{kind:'tank',supportFaction:'us',x:900,z:680,targetX:900,targetZ:680});
 const enemy=game.spawnUnit(1,{kind:'human',weapon:'AK',x:1700,z:680});
 return {game,tank,enemy};
}

test('armored escort reduces all infantry damage within 350 units only at strictly over 60% HP and never stacks',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const {game,tank,enemy}=scene(mode);
  const friend=game.spawnUnit(0,{faction:'Europe',weapon:'AK',x:1250,z:680});
  friend.hp=friend.maxHp=1000;
  const reserve=game.spawnUnit(0,{kind:'tank',supportFaction:'us',x:1100,z:680});
  assert.ok(abramsEscortActive(tank));
  for(const kind of ['bullet','blast','burn','melee']){
   assert.equal(game.hit(friend,100,{attacker:enemy,kind}),85,`${mode}: ${kind}`);
  }
  reserve.x=1800;
  tank.hp=tank.maxHp*.60;
  assert.equal(abramsEscortActive(tank),false);
  assert.equal(game.hit(friend,100,{attacker:enemy}),100);
  tank.hp++;
  assert.equal(game.hit(friend,100,{kind:'burn'}),85);
  friend.x+=.1;
  assert.equal(game.hit(friend,100,{attacker:enemy}),100);
  enemy.x=tank.x;
  assert.equal(game.hit(enemy,100,{attacker:friend}),100,'enemies receive no protection');
  const vehicle=game.spawnUnit(0,{kind:'tank',supportFaction:'ru',x:1100,z:680});
  assert.equal(game.hit(vehicle,100,{attacker:enemy,kind:'blast'}),50,'armored vehicles receive no protection');
 }
 const legacy=scene('Battle',true);
 const recipient=legacy.game.spawnUnit(0,{x:1000,z:680});
 assert.equal(legacy.game.hit(recipient,100,{attacker:legacy.enemy}),100);
});

test('armored escort reduces numerical damage before shield and wound processing',()=>{
 const {game,enemy}=scene();
 const protectedInfantry=game.spawnUnit(0,{x:1000,z:680});
 protectedInfantry.forcefield={hp:100,maxHp:100};
 assert.equal(game.hit(protectedInfantry,100,{attacker:enemy,kind:'burn'}),0);
 assert.equal(protectedInfantry.forcefield.hp,15);

 const downed=game.spawnUnit(0,{weapon:'AK',x:1020,z:680});
 game.downUnit(downed,enemy);
 const bleedTime=downed.bleedTime;
 assert.equal(game.hit(downed,40,{attacker:enemy,kind:'blast'}),0);
 assert.ok(Math.abs(downed.bleedTime-(bleedTime-.85))<1e-7);
 const remainingHp=downed.hp;
 assert.equal(game.hit(downed,1,{attacker:enemy,kind:'melee'}),remainingHp);
 assert.equal(downed.state,'death');
});

test('smoke protects for five seconds, then remains visible for two and requires a fresh crossing after cooldown',()=>{
 const {game,tank,enemy}=scene();
 tank.hp=1550;
 game.state.time=4;
 assert.equal(game.hit(tank,100,{attacker:enemy,kind:'blast'}),50);
 assert.equal(game.abramsSmokeZones.length,0);
 assert.equal(game.hit(tank,8,{attacker:enemy,kind:'blast'}),4);
 assert.deepEqual(game.abramsSmokeZones,[{
  x:900,z:680,team:0,sourceId:tank.id,startedAt:4,endsAt:9,visualEndsAt:11,radius:300,
 }]);
 assert.equal(tank.abramsSmokeUntil,9);
 assert.equal(tank.abramsSmokeReadyAt,54);
 tank.hp=1550;tank.x=1100;
 game.state.time=8;game.hit(tank,110,{attacker:enemy,kind:'blast'});
 assert.equal(game.abramsSmokeZones.length,1);
 assert.equal(game.abramsSmokeZones[0].x,900);
 game.state.time=9;game.step(1/60,{});
 assert.equal(game.abramsSmokeZones.length,1);
 assert.equal(game.aiCanAcquire(enemy,{x:900,z:980,team:0},1200,721),true);
 game.state.time=10;game.state.paused=true;game.step(2,{});
 assert.equal(game.time,10);
 assert.equal(game.abramsSmokeZones.length,1);
 game.state.paused=false;game.state.time=11;game.step(1/60,{});
 assert.equal(game.abramsSmokeZones.length,0);
 game.state.time=54;game.hit(tank,8,{attacker:enemy,kind:'blast'});
 assert.equal(game.abramsSmokeZones.length,0);
 const nextX=tank.x;
 tank.hp=1550;game.hit(tank,110,{attacker:enemy,kind:'blast'});
 assert.equal(game.abramsSmokeZones.length,1);
 assert.equal(game.abramsSmokeZones[0].x,nextX);
 assert.equal(game.events.filter(event=>event.type==='abramsSmoke').length,2);
 game.finish(0);
 assert.equal(game.abramsSmokeZones.length,0);
 assert.equal(tank.abramsSmokeUntil,undefined);
 const fatal=scene();
 fatal.tank.hp=1550;
 fatal.game.hit(fatal.tank,9000,{attacker:fatal.enemy,kind:'blast'});
 assert.equal(fatal.game.abramsSmokeZones.length,0);
});

test('smoke restricts both nearest and cached squad acquisition by 40% of effective range',()=>{
 const {game,tank,enemy}=scene();
 const protectedAlly=game.spawnUnit(0,{x:940,z:680});
 const exposedAlly=game.spawnUnit(0,{x:930,z:1000});
 for(let i=0;i<2;i++)game.spawnUnit(1,{x:1770+i*50,z:680});
 enemy.laneTargetId=protectedAlly.id;enemy.laneTargetUntil=20;
 assert.equal(selectLaneEnemy(game,enemy),protectedAlly);
 tank.hp=1550;game.hit(tank,110,{attacker:enemy,kind:'blast'});
 assert.equal(game.aiCanAcquire(enemy,protectedAlly,1200,720),true);
 assert.equal(game.aiCanAcquire(enemy,protectedAlly,1200,720.01),false);
 assert.equal(game.aiCanAcquire(enemy,{x:900,z:980,team:0},1200,721),false);
 assert.equal(game.aiCanAcquire(enemy,{x:900,z:980.01,team:0},1200,721),true);
 assert.equal(game.nearestEnemy(enemy),exposedAlly);
 assert.equal(selectLaneEnemy(game,enemy),exposedAlly);
 enemy.x=1500;
 assert.equal(game.nearestEnemy(enemy),protectedAlly);
 enemy.x=1700;game.state.time=5;
 assert.equal(game.nearestEnemy(enemy),protectedAlly);
});

test('tank AI checks smoke separately for the cannon, coax and roof gun',()=>{
 const {game,tank,enemy}=scene();
 const observer=game.spawnUnit(1,{kind:'tank',supportFaction:'ru',x:1850,z:680,targetX:1850,targetZ:680});
 tank.hp=1550;
 game.hit(tank,110,{attacker:enemy,kind:'blast'});
 updateTank(game,observer,1/60);
 assert.equal(observer.cannonShots,1);
 assert.equal(observer.coaxShots,0);
 assert.equal(observer.remoteShots,0);
 game.state.time=5;
 updateTank(game,observer,1/60);
 assert.equal(observer.coaxShots,1);
 assert.equal(observer.remoteShots,1);
});


test('smoke renderer thickens the active cloud, then steadily fades without drawing a live area ring',()=>{
 const zone={x:900,z:680,radius:300,startedAt:4,endsAt:9,visualEndsAt:11};
 function sample(now){
  const alphas=[],rings=[];
  const view={
   game:{time:now},ctx:{globalAlpha:1,save(){this.saved=this.globalAlpha;},restore(){this.globalAlpha=this.saved;}},
   project(x,z,h){return {x,y:z-h,scale:.8};},
   poly(){alphas.push(this.ctx.globalAlpha);},
   groundRing(x,z,radius){rings.push(radius);},
  };
  const drawn=Renderer.prototype.abramsSmoke.call(view,zone);
  assert.equal(view.ctx.globalAlpha,1);
  return {drawn,peak:Math.max(0,...alphas),rings};
 }
 const active=sample(8.9),onEnd=sample(9),midFade=sample(10),late=sample(10.9);
 assert.equal(active.drawn,24);
 assert.deepEqual(active.rings,[300]);
 assert.ok(active.peak>.27);
 assert.deepEqual(onEnd,{...active,rings:[]});
 assert.equal(midFade.drawn,24);
 assert.ok(onEnd.peak>midFade.peak&&midFade.peak>late.peak&&late.peak>0);
 assert.deepEqual(sample(11),{drawn:0,peak:0,rings:[]});
});
