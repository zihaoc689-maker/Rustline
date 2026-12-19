import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BATTLE_RULES} from '../battle-rules.js';
import {WEAPONS} from '../arsenal.js';
import {BULLET_SPEEDS} from '../ballistics.js';
import {WEAPON_AUDIO} from '../audio.js';
import {deployPendingSupport} from '../tactical-support.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

const active=(g,team)=>g.units.filter(u=>u.team===team&&u.hp>0);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function make(mode='Battle'){
 const g=new Game({mode,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1220},{legacyFactions:mode==='Monster'});g.covers=[];g.vehicles=[];g.random=()=>.5;return g;
}
function quiet(u){Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});return u;}
function shotLog(g){const shots=[],emit=g.emit;g.emit=function(type,data={}){if(type==='shot')shots.push({time:this.time,...data});return emit.call(this,type,data);};return shots;}

test('Battle grows from sixteen to thirty-six per team and historical Monster honors its original caps',()=>{
 assert.equal(BATTLE_RULES.BATTLE_CAP,36);assert.equal(BATTLE_RULES.INITIAL.Battle,16);assert.equal(BATTLE_RULES.HUMAN_CAP,48);assert.equal(BATTLE_RULES.MONSTER_CAP,96);
 const g=make();assert.deepEqual([0,1].map(team=>active(g,team).length),[16,16]);
 for(let wave=0;wave<4;wave++){
  g.state.time=8+wave*32;g.updateMode(1/60);
  for(const car of g.vehicles){assert.ok(car.cargo.length>=1&&car.cargo.length<=8);assert.ok(active(g,car.team).length<=36);}
  for(let i=0;i<120;i++){g.state.time+=.25;g.updateVehicles(.25);}
  assert.equal(g.vehicles.length,0);assert.ok(g.units.every(u=>u.state!=='ride'));g.checkVictory();assert.equal(g.winner,null);
 }
 assert.deepEqual([0,1].map(team=>active(g,team).length),[36,36]);assert.deepEqual(g.state.reserves,[Infinity,Infinity]);
 g.state.time+=100;g.updateMode(1/60);assert.equal(g.vehicles.length,0,'full armies cannot get extra passengers');
 const m=make('Monster'),human=m.state.humanTeam;while(active(m,human).length<47)m.spawnUnit(human);
 m.state.time=8;m.updateMode(1/60);assert.equal(m.vehicles.find(v=>v.team===human).cargo.length,1);assert.equal(active(m,human).length,48);
});

test('wounded, heavy and tank units plus passengers all occupy places in the thirty-six-person reinforcement budget',()=>{
 const g=make();g.units=[];g.spawnUnit(1,{x:3000,z:570});const wounded=g.spawnUnit(0,{x:600,z:570}),heavy=g.spawnUnit(0,{supportRole:'heavy',x:650,z:570}),tank=g.spawnUnit(0,{kind:'tank',x:700,z:570});
 wounded.state='wounded';wounded.hp=20;while(active(g,0).length<34)g.spawnUnit(0);
 g.state.nextVehicle=[8,Infinity];g.state.time=8;g.updateMode(1/60);const car=g.vehicles.find(v=>v.team===0);
 assert.equal(car.cargo.length,2);assert.equal(active(g,0).length,36);assert.ok([wounded,heavy,tank].every(u=>active(g,0).includes(u)));
 assert.ok(car.cargo.every(u=>u.state==='ride'&&active(g,0).includes(u)));
 const ids=car.cargo.map(u=>u.id);g.state.time=30;g.updateMode(1/60);assert.equal(g.vehicles.filter(v=>v.team===0).length,1);assert.equal(active(g,0).length,36);
 for(let i=0;i<120;i++){g.state.time+=.25;g.updateVehicles(.25);}assert.ok(ids.every(id=>g.units.some(u=>u.id===id&&u.state!=='ride')));assert.equal(active(g,0).length,36);
});

test('a paid tank waits behind a full 36-person army and uses exactly one freed place',()=>{
 const g=make();g.state.support.points[0]=500;assert.equal(g.requestSupport(0,'tank',{x:1400,z:570}).ok,true);
 while(active(g,0).length<36)g.spawnUnit(0);g.state.time=3;deployPendingSupport(g);assert.equal(g.units.some(u=>u.team===0&&u.kind==='tank'),false);assert.equal(g.state.support.pending.length,1);
 const casualty=active(g,0).find(u=>!u.supportRole);g.killUnit(casualty,{team:1});deployPendingSupport(g);
 assert.equal(active(g,0).length,36);assert.equal(active(g,0).filter(u=>u.kind==='tank').length,1);assert.equal(g.state.support.pending.length,0);assert.equal(g.state.support.spent[0],500);
});

test('the Abrams roof sentry emits exactly twelve shots per second at 60 Hz while main and coax stay under player control',()=>{
 const g=make();g.units=[];g.playerId=null;g.state.nextVehicle=[Infinity,Infinity];
 const tank=g.spawnUnit(0,{kind:'tank',x:1400,z:570,targetX:1400,targetZ:570}),far=quiet(g.spawnUnit(1,{x:600,z:570})),roofTarget=quiet(g.spawnUnit(1,{x:1700,z:810}));
 g.control(tank);const shots=shotLog(g),input={aim:{x:far.x,z:far.z}};
 for(let i=0;i<60&&!tank.remoteShots;i++)g.tick(1/60,input);assert.equal(tank.remoteShots,1);
 for(let i=0;i<119;i++)g.tick(1/60,input);
 const roof=shots.filter(s=>s.weapon==='AbramsRemote');assert.equal(roof.length,24);assert.equal(tank.remoteShots,24);assert.equal(tank.cannonShots,0);assert.equal(tank.coaxShots,0);
 for(let i=1;i<roof.length;i++)near(roof[i].time-roof[i-1].time,1/12);
 const target=infantryFiringPoint(g,tank.remote,roofTarget)??roofTarget;
 near(tank.remote.aimX,target.x);near(tank.remote.aimZ,target.z);assert.ok(tank.cannon.aimX<tank.x&&tank.remote.aimX>tank.x);
 assert.equal(WEAPONS.AbramsRemote.rate,12);assert.deepEqual(WEAPONS.AbramsRemote.damage,[24,36]);assert.equal(WEAPONS.AbramsRemote.range,1120);assert.equal(WEAPONS.AbramsRemote.spread,.03);
 assert.equal(tank.remote.muzzleForward,95);assert.equal(tank.remote.muzzleHeight,108);assert.equal(BULLET_SPEEDS.AbramsRemote,3125);assert.equal(WEAPON_AUDIO.AbramsRemote.gain,.62475);assert.equal(WEAPON_AUDIO.AbramsRemote.normalizationGain,1.65);
 assert.deepEqual(WEAPONS.AbramsCannon.damage,[760,960]);assert.equal(WEAPONS.AbramsCannon.rate,1/3);assert.equal(WEAPONS.AbramsCannon.explosiveRadius,260);assert.deepEqual(WEAPONS.AbramsCoax.damage,[30,45]);assert.equal(WEAPONS.AbramsCoax.rate,8);
});

test('parked Bradley cannon keeps its accelerated cadence and prioritizes an in-arc cluster',()=>{
 const g=make();g.units=[];g.playerId=null;g.state.nextVehicle=[Infinity,Infinity];quiet(g.spawnUnit(0,{x:200,z:100}));
 const close=quiet(g.spawnUnit(1,{x:1540,z:940})),clusterA=quiet(g.spawnUnit(1,{x:2100,z:570}));quiet(g.spawnUnit(1,{x:2140,z:600}));
 g.state.support.points[0]=160;g.requestSupport(0,'armor',{x:1900,z:570});const car=g.supports[0];Object.assign(car,{x:1400,phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0,roamPlan:{path:[],replanAt:Infinity}});const shots=shotLog(g);g.tick(1/60,{});
 assert.notEqual(car.cannonTargetId,close.id);assert.ok([clusterA.id,clusterA.id+1].includes(car.cannonTargetId));
 for(let i=0;i<60&&!car.cannonShots;i++)g.tick(1/60,{});
 assert.equal(car.cannonShots,1);
 for(let i=0;i<119;i++)g.tick(1/60,{});
 const cannon=shots.filter(s=>s.weapon==='BradleyCannon'),interval=1/(2*1.15);
 assert.equal(cannon.length,5);assert.equal(car.cannonShots,5);assert.equal(car.mgShots,0);
 assert.equal(shots.some(s=>s.weapon==='BradleyHMG'),false);
 near(car.cannon.shotInterval,interval);
 assert.ok(Math.abs(cannon.at(-1).time-cannon[0].time-(cannon.length-1)*interval)<=1/60);
 assert.deepEqual(WEAPONS.BradleyCannon.damage,[140,180]);assert.equal(WEAPONS.BradleyCannon.rate,2);assert.equal(WEAPONS.BradleyCannon.explosiveRadius,125);
});
