import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {factionSupportDefinition,FORCEFIELD_RULES} from '../faction-support.js';
import {detonateNuclear} from '../nuclear-support.js';
import {createRafaleSupport,updateIncendiarySupport} from '../incendiary-support.js';
import {SUPPORTS,deployPendingSupport,setAutomaticSupport,supportAccount,updateSupportCommander} from '../tactical-support.js';

const position={x:1900,z:710};
const expectShield=unit=>({hp:unit.maxHp*.10,maxHp:unit.maxHp*.10});
function scene(mode='Battle',playerFaction='Europe'){
 const g=new Game({mode,playerFaction,playerTeam:0,leftFaction:'Europe',rightFaction:'Russia',seed:180});
 g.units=[];g.covers=[];g.events=[];
 return g;
}
function fund(game,faction,amount,team=0){
 game.state.support.points[supportAccount(game,team,faction).slot]=amount;
}
function unit(game,faction,extra={}){
 return game.spawnUnit(0,{faction,...position,weapon:'AK',...extra});
}

test('European forcefield grants each existing own unit ten percent of its own maximum health',()=>{
 const game=scene('Monster','US');
 const infantry=unit(game,'Europe'),heavy=unit(game,'Europe',{supportRole:'heavy'}),
  tank=unit(game,'Europe',{kind:'tank'}),down=unit(game,'Europe'),rider=unit(game,'Europe');
 game.downUnit(down);rider.state='ride';rider.invulnerable=true;
 const americans=unit(game,'US'),russians=unit(game,'Russia'),enemy=game.spawnUnit(1,{...position,kind:'monster'});
 const wreck=unit(game,'Europe');game.killUnit(wreck);
 fund(game,'Europe',900);
 assert.ok(game.requestSupport(0,'armor',position,'Europe').ok);
 const cv90=game.supports.find(s=>s.kind==='armor');
 const stats=factionSupportDefinition(game,0,'missile',SUPPORTS.missile,'Europe');
 assert.equal(stats.label,'力场护盾');
 assert.equal(stats.targeted,false);
 assert.equal(stats.forcefieldFraction,FORCEFIELD_RULES.HEALTH_FRACTION);
 assert.equal(stats.effectKind,'forcefield');
 const before=[infantry,heavy,tank,down,rider,cv90].map(u=>u.hp);
 const cast=game.requestSupport(0,'missile',undefined,'Europe');
 assert.ok(cast.ok);
 assert.deepEqual({kind:cast.kind,effectKind:cast.effectKind,cost:cast.cost,affectedUnits:cast.affectedUnits},
  {kind:'missile',effectKind:'forcefield',cost:80,affectedUnits:6});
 for(const member of [infantry,heavy,tank,down,rider,cv90])assert.deepEqual(member.forcefield,expectShield(member));
 assert.deepEqual([infantry,heavy,tank,down,rider,cv90].map(u=>u.hp),before);
 for(const other of [americans,russians,enemy,wreck,unit(game,'Europe')])assert.equal(other.forcefield,undefined);
 assert.equal(supportAccount(game,0,'Europe').readyAt.missile,15);
 assert.equal(supportAccount(game,0,'US').readyAt.missile,0);
 assert.equal(game.effects.filter(e=>e.type==='forcefieldGranted').length,6);
 assert.ok(!game.events.some(e=>e.type==='supportArrived'&&e.kind==='missile'));
 assert.ok(!game.supports.some(s=>s.kind==='missile'));

 game.killUnit(tank);
 game.state.time=15;
 assert.ok(game.requestSupport(0,'tank',position,'Europe').ok);
 const [pending]=game.state.support.pending;
 assert.ok(game.requestSupport(0,'missile',undefined,'Europe').ok);
 assert.equal(pending.forcefield,undefined);
 game.state.time=pending.readyAt;
 deployPendingSupport(game);
 const replacement=game.units.find(u=>u.kind==='tank'&&u.ownerFaction==='Europe'&&u.hp>0);
 assert.ok(replacement);
 assert.equal(replacement.forcefield,undefined);
});

test('armored targets apply mitigation first, block the full breaking hit, and take damage from the next hit',()=>{
 const game=scene(),infantry=unit(game,'Europe'),tank=unit(game,'Europe',{kind:'tank'}),hp=tank.hp;
 const enemy=game.spawnUnit(1,{...position,weapon:'AK'});
 fund(game,'Europe',160);
 assert.ok(game.requestSupport(0,'missile').ok);
 assert.equal(supportAccount(game,0).readyAt.missile,25);
 assert.equal(game.hit(infantry,5,{attacker:enemy}),0);
 assert.equal(infantry.forcefield.hp,infantry.maxHp*.10-5);
 assert.equal(infantry.hp,infantry.maxHp);
 assert.equal(game.hit(tank,1200,{attacker:enemy,kind:'blast'}),0);
 assert.equal(tank.hp,hp);
 assert.equal(tank.forcefield.hp,0);
 assert.ok(game.effects.some(e=>e.type==='forcefieldHit'&&e.unitId===tank.id&&e.amount===500&&e.broken));
 assert.equal(game.hit(tank,200,{attacker:enemy,kind:'blast'}),100);
 assert.equal(tank.hp,hp-100);
 assert.match(game.requestSupport(0,'missile').reason,/冷却/);
 game.state.time=25;
 assert.ok(game.requestSupport(0,'missile').ok);
 assert.deepEqual(infantry.forcefield,expectShield(infantry));
 assert.deepEqual(tank.forcefield,expectShield(tank));
 assert.equal(tank.hp,hp-100);
});

test('forcefield protects health while absolute execution, forced launch and nuclear lethality retain their rules',()=>{
 const game=scene(),infantry=unit(game,'Europe'),down=unit(game,'Europe'),wounded=unit(game,'Europe'),
  survivor=unit(game,'Europe',{x:400,z:380}),enemy=game.spawnUnit(1,{...position});
 game.downUnit(down,enemy);game.downUnit(wounded,enemy);
 fund(game,'Europe',80);
 assert.ok(game.requestSupport(0,'missile').ok);
 assert.equal(game.hit(infantry,1,{attacker:enemy,kind:'blast',forceKnockback:true}),0);
 assert.ok(infantry.h>0&&infantry.velocity.h>0);
 assert.equal(game.hit(down,1,{attacker:enemy,kind:'melee'}),15);
 assert.equal(down.state,'death');
 assert.equal(down.forcefield,undefined);
 assert.equal(game.hit(wounded,1,{attacker:enemy,kind:'bleed'}),15);
 assert.equal(wounded.state,'death');
 const result=detonateNuclear(game,{id:1000,team:1,x:game.width/2,z:game.depth/2});
 assert.equal(result.survivorId,survivor.id);
 assert.equal(survivor.state,'wounded');
 assert.equal(infantry.state,'death');
 assert.equal(infantry.forcefield,undefined);
});

test('a hit exactly equal to the remaining shield breaks it once and leaves all HP intact',()=>{
 const game=scene(),infantry=unit(game,'Europe'),enemy=game.spawnUnit(1,{...position});
 fund(game,'Europe',80);assert.ok(game.requestSupport(0,'missile').ok);
 infantry.hp=40;game.state.time=7;
 assert.equal(game.hit(infantry,5,{attacker:enemy}),0);
 assert.equal(infantry.forcefield.hitAt,7);
 assert.ok(game.effects.some(e=>e.type==='forcefieldHit'&&!e.broken));
 assert.ok(!game.events.some(e=>e.type==='forcefieldBreak'));
 const capacity=infantry.forcefield.hp;
 game.state.time=8;
 assert.equal(game.hit(infantry,capacity,{attacker:enemy}),0);
 assert.equal(infantry.hp,40);assert.notEqual(infantry.state,'wounded');
 assert.equal(infantry.forcefield.hp,0);assert.equal(infantry.forcefield.hitAt,8);
 const breaks=game.events.filter(e=>e.type==='forcefieldBreak');
 assert.equal(breaks.length,1);
 assert.deepEqual(breaks[0],{type:'forcefieldBreak',time:8,x:infantry.x,z:infantry.z,h:infantry.h,amount:capacity,
  broken:true,team:0,unitId:infantry.id,lethal:false,duration:.52,kind:infantry.kind,vehicleKind:undefined,supportRole:infantry.supportRole});
 assert.ok(game.effects.some(e=>e.type==='forcefieldBreak'&&e.life===.52));
 game.random=()=>.1;
 assert.equal(game.hit(infantry,40,{attacker:enemy}),40);
 assert.equal(infantry.state,'death');assert.equal(infantry.forcefield,undefined);
 assert.equal(game.events.filter(e=>e.type==='forcefieldBreak').length,1);
});

test('nonlethal overflow is blocked for bullets, blast damage, and each eligible burn tick',()=>{
 for(const kind of ['bullet','blast','burn']){
  const game=scene(),infantry=unit(game,'Europe'),enemy=game.spawnUnit(1,{...position});
  fund(game,'Europe',80);assert.ok(game.requestSupport(0,'missile').ok);
  const hp=infantry.hp,capacity=infantry.forcefield.hp;
  assert.equal(game.hit(infantry,capacity+1,{attacker:enemy,kind}),0,kind);
  assert.equal(infantry.hp,hp,kind);
  assert.equal(infantry.forcefield.hp,0,kind);
  assert.equal(game.hit(infantry,3,{attacker:enemy,kind}),3,kind);
  assert.equal(infantry.hp,hp-3,kind);
  const breaks=game.events.filter(e=>e.type==='forcefieldBreak');
  assert.deepEqual(breaks.map(e=>[e.amount,e.lethal]),[[capacity,false]],kind);
 }
});

test('after armor mitigation, a cannon hit breaks both shields and protects the direct victim and nearby splash victim',()=>{
 const game=scene(),tank=unit(game,'Europe',{kind:'tank'}),neighbor=unit(game,'Europe',{kind:'tank',z:position.z+100});
 const enemy=game.spawnUnit(1,{x:position.x-700,z:position.z,kind:'tank'});
 fund(game,'Europe',80);assert.ok(game.requestSupport(0,'missile').ok);
 for(const vehicle of [tank,neighbor]){
  vehicle.hp=40;
  assert.equal(game.hit(vehicle,2000,{attacker:enemy}),0);
  assert.ok(Math.abs(vehicle.forcefield.hp-24)<1e-7);
 }
 game.random=()=>.5;
 assert.ok(game.fire(enemy.cannon,tank));game.updateBullets(1);
 assert.ok(game.events.some(e=>e.type==='bulletImpact'&&e.targetId===tank.id&&e.weapon==='AbramsCannon'));
 assert.equal(tank.hp,40);assert.equal(tank.forcefield.hp,0);
 assert.equal(neighbor.hp,40);assert.equal(neighbor.forcefield.hp,0);
 const order=game.events.filter(e=>e.type==='forcefieldBreak');
 assert.deepEqual(order.map(e=>[e.unitId,e.lethal]),[[tank.id,true],[neighbor.id,true]]);
 assert.equal(game.effects.filter(e=>e.type==='cannonExplosion').length,1);
});

test('a homing Rafale missile breaks the shields on its locked target and a nearby unit without HP damage',()=>{
 const game=scene(),tank=unit(game,'Europe',{kind:'tank'}),neighbor=unit(game,'Europe',{z:position.z+80});
 fund(game,'Europe',80);assert.ok(game.requestSupport(0,'missile').ok);
 const enemy=game.spawnUnit(1,{x:position.x-700,z:position.z});
 assert.equal(game.hit(tank,1400,{attacker:enemy}),0);tank.hp=35;neighbor.hp=35;
 const support=createRafaleSupport(1,position,1000,game);
 support.launches.length=1;
 game.random=()=>.1;
 for(let step=0;step<540&&support.impacts===0;step++){
  const dt=1/120;game.state.time+=dt;support.age+=dt;updateIncendiarySupport(game,support,dt);
 }
 assert.equal(support.impacts,1);
 assert.ok(game.events.some(e=>e.type==='explosion'&&e.kind==='rafaleMissile'&&e.targetId===tank.id));
 assert.equal(tank.hp,35);assert.equal(tank.forcefield.hp,0);
 assert.equal(neighbor.hp,35);assert.equal(neighbor.forcefield.hp,0);
 assert.deepEqual(game.events.filter(e=>e.type==='forcefieldBreak').map(e=>[e.unitId,e.lethal]),[[tank.id,true],[neighbor.id,true]]);
});

test('auto support casts a European forcefield without targeting and skips undamaged full shields',()=>{
 const game=scene(),infantry=unit(game,'Europe'),enemy=game.spawnUnit(1,{...position});
 fund(game,'Europe',160);
 game.state.support.autoEnabled[0]={};
 assert.ok(setAutomaticSupport(game,0,'missile',true));
 game.state.time=8;
 updateSupportCommander(game);
 const calls=()=>game.events.filter(e=>e.type==='supportAutoCall');
 assert.equal(calls().length,1);
 assert.equal(calls()[0].effectKind,'forcefield');
 assert.equal(calls()[0].targetCount,1);
 assert.deepEqual(infantry.forcefield,expectShield(infantry));
 game.state.time=33;
 updateSupportCommander(game);
 assert.equal(calls().length,1);
 assert.equal(supportAccount(game,0).points,80);
 game.hit(infantry,1,{attacker:enemy});
 game.state.time=36;
 updateSupportCommander(game);
 assert.equal(calls().length,2);
 assert.equal(supportAccount(game,0).points,0);
 assert.deepEqual(infantry.forcefield,expectShield(infantry));
 fund(game,'Russia',100,1);
 assert.equal(game.requestSupport(1,'missile').effectKind,'allOutAttack');
 assert.equal(enemy.allOutAttackUntil,46);
 assert.ok(game.supports.every(s=>s.kind!=='missile'));
 assert.equal(enemy.forcefield,undefined);
});
