import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {SUPPORTS,MISSILE_RULES,deployPendingSupport,updateTacticalSupport} from '../tactical-support.js';
import {updateFieldSupport} from '../field-support.js';

const make=(config={})=>new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1700,...config});
function encounter(){
 const game=make();game.units=[];game.covers=[];game.vehicles=[];
 const a=game.spawnUnit(0,{x:500,z:380,weapon:'AK'}),enemy=game.spawnUnit(1,{x:1000,z:380,weapon:'AK'});
 a.cooldown=0;a.grenades=0;a.medkits=0;enemy.action={type:'hold',targetId:enemy.id};enemy.actionTime=Infinity;return {game,a,enemy};
}
function tick(game,n){for(let i=0;i<n;i++){game.tick(1/60,{});game.events.length=0;}}
const fund=(game,team=0)=>{game.state.support.points[team]=1000;};

test('a fresh enemy down earns ten points and a confirmed kill earns twenty without duplicate death credit',()=>{
 const {game,a,enemy}=encounter();game.downUnit(enemy,a);
 assert.equal(game.state.support.points[0],10,'the initial down earns its separate award');
 game.hit(enemy,1,{attacker:a,kind:'melee'});
 assert.equal(game.state.support.points[0],30);assert.equal(game.state.support.earned[0],30);
 game.killUnit(enemy,a);game.hit(enemy,1000,{attacker:a});assert.equal(game.state.support.points[0],30,'already dead target cannot farm credit');
 const ally=game.spawnUnit(0,{x:600,z:380});game.killUnit(ally,a);assert.equal(game.state.support.points[0],30,'friendly fire never awards points');
 const stray=game.spawnUnit(1,{x:1500,z:380});game.killUnit(stray);assert.equal(game.state.support.points[0],30,'unattributed environment deaths do not award points');
});

test('AI, virtual support attackers, executions and delayed bleed credit the right team',()=>{
 for(const team of [0,1]){
  const game=make(),a=game.units.find(u=>u.team===team),victim=game.units.find(u=>u.team!==team);
  game.downUnit(victim,a);game.hit(victim,1000,{kind:'bleed'});assert.equal(game.state.support.points[team],30);
  const other=game.spawnUnit(1-team);game.killUnit(other,{id:'virtual-armor',team});assert.equal(game.state.support.points[team],50);
  const friendly=game.spawnUnit(team);game.downUnit(friendly,a);game.killUnit(friendly,{team});assert.equal(game.state.support.points[team],50);
 }
 const game=new Game({mode:'Monster',playerTeam:0},{legacyFactions:true}),a=game.units.find(u=>u.team===0),victim=game.units.find(u=>u.team===1);game.killUnit(victim,a);assert.deepEqual(game.state.support.points,[0,0]);
});

test('support spending validates kind, team, mode, target, funds and cooldown without partial debit',()=>{
 const game=make();assert.equal(game.requestSupport(0,'missile',{x:1200,z:380}).ok,false);assert.equal(game.state.support.points[0],0);
 fund(game);for(const [team,kind,target]of [[2,'heavy',{}],[0,'missing',{}],[0,'artillery',{x:1200,z:380}],[0,'constructor',{}],[0,'missile',{}],[0,'armor',{x:NaN,z:380}]])assert.equal(game.requestSupport(team,kind,target).ok,false);
 assert.equal(game.state.support.points[0],1000);
 game.state.paused=true;assert.equal(game.requestSupport(0,'missile',{x:-999,z:9999}).ok,true,'paused purchase menu is permitted');
 assert.equal(game.state.support.points[0],920);assert.equal(game.state.support.spent[0],80);assert.equal(game.supports[0].x,25);assert.equal(game.supports[0].z,game.depth-25);
 assert.equal(game.requestSupport(0,'missile',{x:1200,z:380}).ok,false);assert.equal(game.state.support.points[0],920);
 const other=make({mode:'Monster'});fund(other);assert.equal(other.requestSupport(0,'heavy').ok,false);assert.equal(other.state.support.points[0],1000);
 game.state.winner=1;assert.equal(game.requestSupport(0,'heavy').ok,false);assert.equal(game.state.support.points[0],920);
});

test('heavy soldiers can no longer be bought or deployed through legacy tactical calls',()=>{
 const game=make({leftFaction:'Bandit'});fund(game);
 const before=structuredClone(game.state.support);assert.equal(game.requestSupport(0,'heavy').ok,false);assert.deepEqual(game.state.support,before);
 game.state.support.pending.push({id:999,kind:'heavy',team:0,readyAt:Infinity});deployPendingSupport(game);assert.equal(game.units.some(u=>u.supportRole==='heavy'),false);assert.equal(game.state.support.pending.length,0);
 const heavy=game.spawnUnit(0,{supportRole:'heavy'});assert.equal(heavy.weapon,'Gatling');assert.equal(heavy.faction,'Russia');assert.equal(heavy.maxHp,1200);assert.equal(heavy.ammo,600);assert.equal(heavy.grenades,0);assert.equal(heavy.medkits,1);
 game.fieldSupport.nextAssignment=0;updateFieldSupport(game);assert.equal(heavy.garrisonRole,null,'heavy never replaces a fixed PK operator');
 game.control(heavy);assert.equal(heavy.maxHp,1200,'taking control does not apply the normal infantry player bonus');
 const station=game.supplyStations.find(s=>s.team===0);heavy.x=station.x;heavy.z=station.z;
 assert.deepEqual(game.supplyWeapons(heavy),['Gatling','HeavyFlamethrower','HeavyRPG']);
 assert.equal(game.changeWeaponAtSupply(heavy,'HeavyFlamethrower'),true);assert.equal(heavy.ammo,65);
 game.state.time+=1;
 assert.equal(game.changeWeaponAtSupply(heavy,'HeavyRPG'),true);assert.equal(heavy.ammo,1);
 const ordinary=game.units.find(u=>u!==heavy&&u.team===0);
 ordinary.x=station.x;ordinary.z=station.z;
 assert.ok(game.supplyWeapons(ordinary).includes('AK'));
 assert.ok(!game.supplyWeapons(ordinary).includes('HeavyRPG'));
 game.equip(heavy,'AK');assert.equal(heavy.weapon,'Gatling');
});

test('heavy armor and movement penalties apply while Gatling keeps its firing cadence and reloads faster',()=>{
 const {game,a,enemy}=encounter(),heavy=game.spawnUnit(0,{supportRole:'heavy',x:600,z:380});
 const hp=heavy.hp;game.hit(heavy,100,{attacker:enemy,kind:'bullet'});assert.equal(heavy.hp,hp-60);
 assert.equal(game.moveSpeed(heavy,true),game.moveSpeed(a,true)*.75);
 heavy.cooldown=0;game.random=()=>.5;game.fire(heavy,enemy);assert.equal(heavy.ammo,599);assert.equal(heavy.shotInterval,.05);assert.equal(game.bullets.length,1);
 heavy.ammo=0;assert.equal(game.requestReload(heavy),true);assert.equal(heavy.reloadTime,4.8/1.5);
 assert.equal(WEAPONS.Gatling.supportOnly,true);
});

test('heavy AI sustains firing rather than stopping after ordinary short bursts',()=>{
 const {game,enemy}=encounter();game.units=game.units.filter(u=>u.team===1);
 const heavy=game.spawnUnit(0,{supportRole:'heavy',x:650,z:380});heavy.cooldown=0;heavy.medkits=0;heavy.invulnerable=true;enemy.hp=enemy.maxHp=100000;
 for(let i=0;i<120;i++){game.tick(1/60,{});game.events.length=0;}
 const rounds=heavy.magSize-heavy.ammo;assert.ok(rounds>20,`Gatling consumed ${rounds} real rounds in two seconds`);assert.equal(heavy.garrisonRole,null);assert.equal(heavy.rushTime,0);
});

test('one air-to-ground missile warns and flies before damaging enemies and cover, leaving allies safe',()=>{
 const {game,a,enemy}=encounter();fund(game);a.x=enemy.x=1300;a.z=enemy.z=380;enemy.hp=enemy.maxHp=100000;
 const bag={id:'enemy-bag',type:'sandbag',rearDefense:true,team:1,x:1300,z:380,w:92,d:48,h:52,hp:1500,maxHp:1500};game.covers=[bag];
 assert.equal(game.requestSupport(0,'missile',{x:1300,z:380}).ok,true);const call=game.supports[0],allyHp=a.hp,hp=enemy.hp;
 const midFlight=MISSILE_RULES.FLIGHT_SECONDS/2;
 updateTacticalSupport(game,MISSILE_RULES.WARNING_SECONDS-.001);assert.equal(enemy.hp,hp);assert.equal(bag.hp,1500);assert.ok(call.delay>0);assert.equal(call.pose.phase,'warning');
 updateTacticalSupport(game,midFlight+.001);assert.equal(enemy.hp,hp);assert.equal(call.pose.phase,'flight');assert.ok(call.pose.h>0&&call.pose.h<760);
 updateTacticalSupport(game,midFlight);assert.equal(enemy.hp,hp-1500);assert.equal(bag.hp,0);assert.equal(call.impacts,1);assert.equal(call.pose.phase,'impact');assert.equal(a.hp,allyHp);
 updateTacticalSupport(game,2);assert.equal(game.supports.length,0);assert.equal(game.events.filter(e=>e.type==='explosion'&&e.kind==='missile').length,1);
});

test('armored support enters along the chosen lane and fires finite projectiles that credit real kills',()=>{
 const {game,a,enemy}=encounter();fund(game);a.invulnerable=true;enemy.x=400;enemy.z=380;enemy.hp=enemy.maxHp=10000;
 assert.equal(game.requestSupport(0,'armor',{x:1200,z:380}).ok,true);const car=game.supports[0],x=car.x,hp=enemy.hp;game.random=()=>.5;
 updateTacticalSupport(game,.12);assert.ok(car.x>x);assert.equal(car.z,380);assert.ok(game.bullets.length>0);assert.equal(enemy.hp,hp,'vehicle fire is not hitscan');
 assert.equal(car.cannon.weapon,'BradleyCannon');assert.equal(car.machineGun,undefined);
 game.updateBullets(.5);assert.ok(enemy.hp<hp);
 const victim=game.spawnUnit(1,{x:car.x+150,z:380});victim.hp=1;victim.maxHp=200;game.random=()=>.1;car.cannon.cooldown=0;updateTacticalSupport(game,.12);game.updateBullets(.5);
 assert.ok(game.state.support.points[0]>=860,'the vehicle earns twenty points for a confirmed kill after its 160-point purchase');
 assert.equal(car.life,Infinity);
 game.state.time+=120;updateTacticalSupport(game,120);
 assert.ok(game.supports.includes(car)&&car.deploymentComplete);
 assert.ok(car.x>=car.radius&&car.x<=game.width-car.radius);
});

test('missile never damages units or cover beyond its marked area',()=>{
 const {game,enemy}=encounter();fund(game);game.random=()=>.999;
 enemy.x=1300+MISSILE_RULES.BLAST_RADIUS+1;enemy.z=380;enemy.hp=enemy.maxHp=100000;
 const bag={id:'outside-mark',type:'sandbag',rearDefense:true,team:1,x:1300+MISSILE_RULES.BLAST_RADIUS+52,z:380,w:100,d:48,h:52,hp:1500,maxHp:1500};game.covers=[bag];
 game.requestSupport(0,'missile',{x:1300,z:380});updateTacticalSupport(game,MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS);
 assert.equal(enemy.hp,100000);assert.equal(bag.hp,1500);
});

test('pending support does not avert a battlefield wipe and all active calls stop after victory',()=>{
 const game=make();fund(game);game.requestSupport(0,'tank',{x:1200,z:380});game.requestSupport(0,'armor',{x:1200,z:380});
 for(const u of game.units.filter(u=>u.team===0)){u.hp=0;u.state='death';}game.state.time=4;
 game.checkVictory();deployPendingSupport(game);updateTacticalSupport(game,3);
 assert.equal(game.state.winner,1);assert.equal(game.units.some(u=>u.kind==='tank'),false);
 const car=game.supports[0],x=car.x;updateTacticalSupport(game,1);assert.equal(car.x,x);
 game.tick(1/60,{});assert.equal(game.supports.length,0);assert.equal(game.state.support.pending.length,0);
 game.restart();assert.deepEqual(game.state.support.points,[0,0]);assert.deepEqual(game.state.support.earned,[0,0]);assert.deepEqual(game.state.support.spent,[0,0]);assert.equal(game.supports.length,0);assert.equal(game.state.support.pending.length,0);
});

test('ordinary soldiers never randomly receive support-only Gatlings',()=>{
 for(const faction of ['Normal','Hanza','Fascist','Stalker','Communist','Bandit']){
  const game=make({leftFaction:faction});for(let i=0;i<100;i++)assert.notEqual(WEAPONS[game.randomWeapon(faction)].supportOnly,true);
 }
 assert.deepEqual(Object.keys(SUPPORTS),['missile','armor','tank','a10','incendiary','nuke','steelFlood']);
});
