import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {t90AlliedFireTargets,VEHICLE_PASSIVE_RULES} from '../faction-support.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {armoredFiringPoint} from '../ballistics.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

function scene(){
 const game=new Game({mode:'Battle',map:1,playerFaction:'Russia',leftFaction:'Russia',rightFaction:'US',seed:195});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
 game.random=()=>.5;
 const unit=(team,kind,x,z=680)=>game.spawnUnit(team,{kind,x,z,targetX:x,targetZ:z,weapon:'AK'});
 const source=unit(0,'tank',1250);
 const shot=(slot,target,at)=>{
  game.state.time=at;
  const actor=source[slot];
  actor.cooldown=0;
  assert.ok(game.fire(actor,target));
  game.updateBullets(.5);
 };
 return {game,source,unit,shot};
}

test('T-90M marks one armored enemy after three consecutive confirmed hits within two seconds',()=>{
 const {game,source,unit,shot}=scene();
 const first=unit(1,'tank',1800,640),second=unit(1,'tank',1800,780);
 first.forcefield={hp:300,maxHp:300};
 shot('coax',first,1);
 assert.ok(first.forcefield.hp<300,'a hit absorbed by an active shield is still contact');
 shot('remote',first,1.9);
 shot('coax',second,2);
 shot('remote',first,2.1);
 shot('coax',first,3.2);
 shot('remote',first,4.21);
 assert.equal(source.t90TeamFireMark,undefined,'an interrupted or >2-second streak cannot mark');

 shot('coax',first,4.6);
 assert.deepEqual(source.t90TeamFireMark,{targetId:first.id,until:8.6});
 shot('remote',second,4.7);
 shot('coax',second,4.8);
 shot('remote',second,4.9);
 assert.deepEqual(source.t90TeamFireMark,{targetId:second.id,until:8.9});
 assert.deepEqual(game.events.filter(e=>e.type==='t90TeamFireMark').map(e=>e.targetId),[first.id,second.id]);

 source.hp=source.maxHp*.6;
 shot('remote',first,5);
 shot('coax',first,5.1);
 shot('remote',first,5.2);
 assert.equal(source.t90TeamFireMark.targetId,second.id,'exactly 60% does not mark another target');
});

test('mark priority is limited to allied vehicles near the marking T-90M and expires at four seconds',()=>{
 const {game,source,unit,shot}=scene();
 const target=unit(1,'tank',1970);
 shot('coax',target,1);
 shot('remote',target,1.1);
 shot('coax',target,1.2);
 const nearer=unit(1,'tank',1650);
 const ally=unit(0,'tank',1100);
 const distant=unit(0,'tank',200);
 source.cannon.cooldown=source.coax.cooldown=source.remote.cooldown=Infinity;
 ally.cannon.cooldown=ally.coax.cooldown=ally.remote.cooldown=Infinity;
 assert.ok(t90AlliedFireTargets(game,ally).has(target.id));
 assert.equal(t90AlliedFireTargets(game,distant).size,0);
 assert.equal(t90AlliedFireTargets(game,source).size,0);
 assert.equal(t90AlliedFireTargets(game,nearer).size,0);
 updateTank(game,ally,0);
 assert.equal(ally.cannonAimX,armoredFiringPoint(target).x);
 assert.equal(ally.remoteAimX,armoredFiringPoint(target).x);

 game.state.support.points[0]=1000;
 assert.ok(game.requestSupport(0,'armor',{x:1100,z:680}).ok);
 const bmpt=game.supports[0];
 Object.assign(bmpt,{x:1100,z:680,phase:'roaming',deploymentComplete:true,roamPlan:{path:[],replanAt:Infinity}});
 game.state.time+=.05;
 updateTacticalSupport(game,.05);
 assert.equal(bmpt.cannonTargetId,target.id);

 game.state.time=source.t90TeamFireMark.until;
 updateTank(game,ally,0);
 assert.equal(ally.cannonAimX,armoredFiringPoint(nearer).x);
 assert.equal(ally.remoteAimX,armoredFiringPoint(nearer).x);
 updateTacticalSupport(game,.05);
 assert.equal(bmpt.cannonTargetId,nearer.id);
});

test('a relay-fire mark adds 20 percent to incoming vehicle damage before shields without stacking',()=>{
 const {game,source,unit,shot}=scene();
 const target=unit(1,'tank',1900),unmarked=unit(1,'tank',1900,760),ally=unit(0,'tank',1500,760);
 shot('coax',target,1);
 shot('remote',target,1.1);
 shot('coax',target,1.2);
 assert.equal(source.t90TeamFireMark.targetId,target.id);

 const compare=(kind,expected)=>{
  const options={attacker:ally,kind};
  const plain=game.hit(unmarked,100,options),marked=game.hit(target,100,options);
  assert.ok(Math.abs(marked-plain*expected)<1e-8,kind);
 };
 for(const kind of ['bullet','blast','burn'])compare(kind,1.2);
 const other=unit(0,'tank',1000);
 other.t90TeamFireMark={...source.t90TeamFireMark};
 compare('blast',1.2);

 target.forcefield={hp:300,maxHp:300};
 unmarked.forcefield={hp:300,maxHp:300};
 assert.equal(game.hit(target,100,{attacker:ally,kind:'blast'}),0);
 assert.equal(game.hit(unmarked,100,{attacker:ally,kind:'blast'}),0);
 assert.ok(Math.abs((300-target.forcefield.hp)-(300-unmarked.forcefield.hp)*1.2)<1e-8);
 delete target.forcefield;
 delete unmarked.forcefield;

 game.state.time=source.t90TeamFireMark.until;
 compare('blast',1);
 other.t90TeamFireMark.until=game.time+1;
 game.killUnit(other,target);
 // Killing the marking tank ends the debuff, and promotes the survivor once.
 assert.equal(target.veteran.level,1);
 compare('blast',.97);
});

test('low-health T-90M roof gun favors nearby infantry when armor is unavailable and multiplies only qualifying launch-distance bullet hits',()=>{
 const {game,source,unit}=scene();
 const armor=unit(1,'tank',1830),foot=unit(1,'monster',1650);
 source.hp=source.maxHp*.3;
 source.cannon.cooldown=source.coax.cooldown=source.remote.cooldown=Infinity;
 updateTank(game,source,0);
 assert.equal(source.remoteAimX,armoredFiringPoint(armor).x);
 source.hp-=1;
 updateTank(game,source,0);
 assert.equal(source.cannonAimX,armoredFiringPoint(armor).x);
 assert.equal(source.remoteAimX,armoredFiringPoint(armor).x);
 armor.hp=0;
 updateTank(game,source,0);
 assert.equal(source.remoteAimX,foot.x);

 const damage=(slot,initial,final,hpFraction=.29)=>{
  const {game,source,unit}=scene(),victim=unit(1,'human',source.x+initial);
  source.hp=source.maxHp*hpFraction;
  const before=victim.hp;
  const mount=source[slot],aim=infantryFiringPoint(game,mount,victim)??victim;
  assert.ok(game.fire(mount,aim));
  const raw=game.bullets[0].damage;
  victim.x=source.x+final;
  source.hp=source.maxHp;
  game.updateBullets(.5);
  return {dealt:before-victim.hp,raw};
 };
 const near=damage('remote',400,425);
 assert.ok(Math.abs(near.dealt-near.raw*VEHICLE_PASSIVE_RULES.t90CloseDefenseDamageMultiplier)<1e-8);
 for(const excess of [damage('remote',401,395),damage('remote',400,400,.3),damage('coax',400,400)]){
  assert.ok(Math.abs(excess.dealt-excess.raw)<1e-8);
 }
});

test('T-90M flexible tracking increases main and roof traverse by 35 percent above 60 percent health',()=>{
 const caseAt=(manual,fraction)=>{
  const {game,source,unit}=scene();
  const enemy=unit(1,'tank',source.x+650,source.z-250);
  source.hp=source.maxHp*fraction;
  source.cannon.cooldown=source.coax.cooldown=source.remote.cooldown=Infinity;
  if(manual)game.control(source);
  updateTank(game,source,1/60,manual?{aim:enemy}:null);
  return [source.cannon,source.coax,source.remote].map(mount=>Math.abs(mount.aimAngle));
 };
 for(const manual of [true,false]){
  const base=caseAt(manual,.6),boosted=caseAt(manual,.6001);
  assert.equal(boosted[0],boosted[1],'coax follows the main mount');
  for(let i=0;i<base.length;i++){
   assert.ok(base[i]>0);
   assert.ok(Math.abs(boosted[i]-base[i]*1.35)<1e-9);
  }
 }
});

test('T-90M close vigilance speeds up both machine guns and preserves cooldown progress across 30 percent health',()=>{
 const {game,source,unit}=scene();
 const enemy=unit(1,'tank',source.x+650);
 game.control(source);source.cannon.cooldown=Infinity;
 const mounts=[source.coax,source.remote],input={aim:enemy,fire:true};
 source.hp=source.maxHp*.3;
 updateTank(game,source,0,input);
 assert.deepEqual(mounts.map(m=>m.shotSequence),[1,1]);
 const base=mounts.map(m=>m.cooldown);
 updateTank(game,source,1/60,input);
 const before=mounts.map(m=>m.cooldown);
 source.hp-=1;
 updateTank(game,source,0,input);
 for(let i=0;i<mounts.length;i++)assert.ok(Math.abs(mounts[i].cooldown-before[i]/1.25)<1e-9);
 updateTank(game,source,Math.max(...before)/1.25,input);
 assert.deepEqual(mounts.map(m=>m.shotSequence),[2,2]);
 for(let i=0;i<mounts.length;i++)assert.ok(Math.abs(mounts[i].shotInterval-base[i]/1.25)<1e-9);
 source.hp=source.maxHp*.3;
 updateTank(game,source,0,input);
 for(let i=0;i<mounts.length;i++)assert.ok(Math.abs(mounts[i].cooldown-base[i])<1e-9);
});
