import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {SUPPORTS,SUPPORT_AI_RULES,NUCLEAR_RULES,MISSILE_RULES,updateSupportCommander,updateTacticalSupport,deployPendingSupport} from '../tactical-support.js';
import {updateNuclearStrike} from '../nuclear-support.js';

function scene(team=0){
 const g=new Game({mode:'Battle',playerTeam:team,leftFaction:'Normal',rightFaction:'Normal',seed:133});g.units=[];g.vehicles=[];g.playerId=null;
 const ally=g.spawnUnit(team,{x:400,z:400,weapon:'AK'}),enemy=g.spawnUnit(1-team,{x:g.width-400,z:400,weapon:'AK'});
 g.control(ally);g.events=[];g.state.support.points[team]=5000;return {g,ally,enemy,team};
}
const nuclear=g=>g.events.filter(e=>e.type==='nuclearDetonation');
const arrive=g=>{g.state.time+=10;updateNuclearStrike(g,10);};

test('Monster nuclear calls move the blast, crater and AI call report a quarter-map right of center',()=>{
 for(const automated of [false,true]){
  const g=new Game({mode:'Monster',ultimateMode:'classic',playerTeam:0,playerFaction:'US',seed:217});
  const owner=automated?'Russia':'US';
  const enemies=g.units.filter(u=>u.team===1).slice(0,2);
  g.units=[g.units.find(u=>u.ownerFaction===owner),...enemies];
  g.state.time=g.state.support.ai.nextCall[automated?1:0];
  g.state.support.points[automated?1:0]=5000;
  const point={x:g.width*.75,z:g.depth*.5};
  const atPoint=e=>e?.x===point.x&&e?.z===point.z;
  if(automated){
   const tower=g.state.signalTower;
   Object.assign(enemies[0],{x:tower.x+tower.radius+25,z:tower.z});
   assert.ok(g.hit(tower,50,{attacker:enemies[0],kind:'melee'})>0);
   updateSupportCommander(g);
   assert.ok(atPoint(g.events.find(e=>e.type==='supportAI'&&e.kind==='nuke')));
  }else{
   assert.ok(g.requestSupport(0,'nuke',{x:25,z:25},owner).ok);
  }
  assert.ok(atPoint(g.state.nuclearStrike));
  assert.ok(atPoint(g.events.find(e=>e.type==='supportCalled'&&e.kind==='nuke')));
  arrive(g);
  assert.ok(atPoint(nuclear(g)[0]));
  assert.ok(atPoint(g.effects.find(e=>e.type==='nuclearExplosion')));
  assert.ok(atPoint(g.nuclearCraters[0]));
  assert.equal(enemies.filter(u=>u.hp>0).length,1);
  assert.equal(g.winner,null);
 }
 const {g}=scene();
 assert.ok(g.requestSupport(0,'nuke').ok);
 assert.equal(g.state.nuclearStrike.x,g.width/2);
});

test('the timed target-free nuke leaves the last enemy wounded and awards a down without declaring victory on either side',()=>{
 assert.deepEqual(Object.keys(SUPPORTS),['missile','armor','tank','a10','incendiary','nuke','steelFlood']);assert.deepEqual(NUCLEAR_RULES,{COST:5000,COUNTDOWN_SECONDS:10,EFFECT_SECONDS:26});
 assert.equal(SUPPORTS.nuke.cost,5000);assert.equal(SUPPORTS.nuke.targeted,false);assert.equal(SUPPORTS.nuke.cooldown,0);
 for(const team of [0,1]){
  const {g,ally,enemy}=scene(team),hp=ally.hp,result=g.requestSupport(team,'nuke',null);
  assert.equal(g.winner,null);assert.equal(g.state.nuclearStrike.phase,'armed');assert.equal(enemy.state,'idle');assert.equal(g.state.support.points[team],0);assert.equal(nuclear(g).length,0);arrive(g);
  assert.equal(result.ok,true);assert.equal(result.cost,5000);assert.equal(g.winner,null);assert.equal(enemy.state,'wounded');assert.equal(enemy.hp,15);assert.equal(enemy.bleedTime,18.75);assert.equal(ally.hp,hp);assert.notEqual(ally.anim,'victory');
  assert.equal(g.state.support.spent[team],5000);assert.equal(g.state.support.earned[team],10);assert.equal(g.state.support.points[team],10);assert.equal(g.state.support.readyAt[team].nuke,0);
  assert.equal(nuclear(g).length,1);assert.equal(nuclear(g)[0].kills,0);assert.equal(nuclear(g)[0].survivorId,enemy.id);assert.equal(g.events.filter(e=>e.type==='down').length,1);assert.equal(g.events.filter(e=>e.type==='victory').length,0);
  assert.ok(g.events.findIndex(e=>e.type==='supportCalled'&&e.kind==='nuke')<g.events.findIndex(e=>e.type==='nuclearDetonation'));
 }
});

test('nuke retains the farthest soldier at detonation and eliminates the remaining soldiers and armor without a mortality lottery',()=>{
 for(const team of [0,1]){
  const {g,ally,enemy}=scene(team),other=1-team;g.state.support.points[other]=2000;
  assert.equal(g.requestSupport(other,'tank',{x:2000,z:500}).ok,true);assert.equal(g.requestSupport(other,'armor',{x:2000,z:500}).ok,true);const bradley=g.supports.find(s=>s.kind==='armor');
  const wounded=g.spawnUnit(other,{weapon:'AK'});g.downUnit(wounded,ally);
  const tank=g.spawnUnit(other,{kind:'tank'}),shield=g.spawnUnit(other,{weapon:'RiotSMG'}),airborne=g.spawnUnit(other,{weapon:'AK'}),immortal=g.spawnUnit(other,{weapon:'AK'});airborne.h=500;immortal.invulnerable=true;enemy.invulnerable=true;
  const convoy=g.dispatchVehicle(other,2);assert.ok(convoy);const riders=[...convoy.cargo];assert.ok(riders.every(u=>u.state==='ride'&&u.invulnerable));
  const x=other?g.width-45:45;for(const rider of riders)Object.assign(rider,{x,z:g.depth/2});
  const survivor=g.spawnUnit(other,{x:g.width/2,z:g.depth/2,weapon:'AK'}),sameDistance=g.spawnUnit(other,{x,z:45,weapon:'AK'});
  for(const u of [enemy,wounded,shield,airborne,immortal])Object.assign(u,{x:other?g.width-22:22,z:g.depth/2});
  const enemies=g.units.filter(u=>u.team===other&&u.hp>0),friendTank=g.spawnUnit(team,{kind:'tank'}),friendHp=friendTank.hp,coverState=g.covers.map(c=>[c.id,c.hp]);
  const pointsBefore=g.state.support.points[team],earnedBefore=g.state.support.earned[team];g.random=()=>{throw new Error('nuclear strike must not roll ordinary fatality or armor');};
  assert.equal(g.requestSupport(team,'nuke').ok,true);Object.assign(survivor,{x,z:g.depth-45});arrive(g);
  assert.deepEqual(enemies.filter(u=>u.hp>0),[survivor]);assert.equal(survivor.state,'wounded');assert.equal(sameDistance.state,'death');assert.equal(bradley.state,'death');
  assert.equal(shield.state,'death');assert.equal(tank.state,'death');assert.equal(wounded.state,'death');assert.ok(riders.every(u=>u.state==='death'));
  const infantryKills=enemies.filter(u=>u!==tank&&u!==survivor);
  const earned=10+100+200+infantryKills.reduce((sum,u)=>sum+(u.supportRole==='heavy'?100:20),0);
  assert.equal(nuclear(g)[0].survivorId,survivor.id);assert.equal(nuclear(g)[0].kills,enemies.length);assert.equal(g.state.support.points[team],pointsBefore-5000+earned);assert.equal(g.state.support.earned[team],earnedBefore+earned);
  assert.equal(g.state.kills[team],enemies.length);assert.equal(friendTank.hp,friendHp);assert.equal(ally.hp,ally.maxHp);assert.deepEqual(g.covers.map(c=>[c.id,c.hp]),coverState);assert.equal(g.winner,null);
 }
});

test('the delayed detonation removes only hostile transports, queued deployments, attack supports and projectiles',()=>{
 const {g,ally}=scene(),enemy=1;g.state.support.points=[10000,10000];
 for(const team of [0,1])for(const kind of ['tank','armor','missile','a10'])assert.equal(g.requestSupport(team,kind,{x:2000,z:700}).ok,true);
 const friendSupports=g.supports.filter(s=>s.team===0),friendQueued=g.state.support.pending.filter(s=>s.team===0),friendConvoy=g.dispatchVehicle(0,2),enemyConvoy=g.dispatchVehicle(enemy,2);
 const rider=enemyConvoy.cargo[0];Object.assign(rider,{x:g.width+50,z:g.depth/2});
 const friendMissile={id:'friend-flight',team:0},hostileMissile={id:'enemy-flight',team:1},friendBullet={id:'friend-round',team:0},hostileBullet={id:'enemy-round',team:1},friendGrenade={id:'friend-grenade',team:0},hostileGrenade={id:'enemy-grenade',team:1};
 g.supportMissiles=[friendMissile,hostileMissile];g.bullets=[friendBullet,hostileBullet];g.grenades=[friendGrenade,hostileGrenade];const reserves=[...g.state.reserves],nextVehicle=[...g.state.nextVehicle],hp=ally.hp;
 assert.equal(g.requestSupport(0,'nuke',{x:NaN,z:Infinity}).ok,true);
 arrive(g);
 assert.deepEqual(g.supports,friendSupports);assert.deepEqual(g.state.support.pending,friendQueued);assert.deepEqual(g.vehicles,[friendConvoy]);assert.ok(!g.vehicles.includes(enemyConvoy));
 assert.deepEqual(g.supportMissiles,[friendMissile]);assert.deepEqual(g.bullets,[friendBullet]);assert.deepEqual(g.grenades,[friendGrenade]);assert.deepEqual(g.state.reserves,reserves);assert.deepEqual(g.state.nextVehicle,nextVehicle);
 assert.equal(ally.hp,hp);assert.ok(friendConvoy.cargo.every(u=>u.hp>0&&u.state==='ride'));
 assert.deepEqual(g.units.filter(u=>u.team===1&&u.hp>0),[rider]);assert.equal(rider.state,'wounded');assert.equal(rider.invulnerable,false);assert.equal(rider.h,0);assert.ok(rider.x<=g.width-rider.radius);
 g.state.time=500;deployPendingSupport(g);g.updateMode(1);assert.ok(g.vehicles.some(v=>v.team===1),'ordinary reinforcements resume');assert.ok(!g.units.some(u=>u.team===1&&u.kind==='tank'));
});

test('invalid or unaffordable requests never mutate the bank, while a paused purchase arms once and waits for simulation time',()=>{
 for(const reason of ['funds','mode','winner','team']){
  const {g}=scene();if(reason==='funds')g.state.support.points[0]=4999;if(reason==='mode')g.config.mode='Monster';if(reason==='winner')g.state.winner=1;
  const before=structuredClone(g.state.support),hp=g.units.map(u=>u.hp);assert.equal(g.requestSupport(reason==='team'?2:0,'nuke').ok,false);assert.deepEqual(g.state.support,before);assert.deepEqual(g.units.map(u=>u.hp),hp);assert.equal(nuclear(g).length,0);
 }
 const {g}=scene();g.state.paused=true;assert.equal(g.requestSupport(0,'nuke').ok,true);assert.equal(g.winner,null);assert.equal(nuclear(g).length,0);updateNuclearStrike(g,10);assert.equal(g.state.nuclearStrike.remaining,10);
 const before=structuredClone(g.state.support);assert.equal(g.requestSupport(0,'nuke').ok,false);assert.deepEqual(g.state.support,before);assert.equal(nuclear(g).length,0);g.state.paused=false;arrive(g);assert.equal(g.winner,null);
 g.restart();assert.equal(g.winner,null);assert.equal(g.state.nuclearStrike,null);assert.deepEqual(g.state.support.points,[0,0]);assert.equal(g.state.support.readyAt[0].nuke,0);assert.equal(g.effects.some(e=>e.type==='nuclearExplosion'),false);
});

test('the opponent uses a funded nuke at the existing commander cadence without consuming a turn in the rotating purchase plan',()=>{
 assert.deepEqual(SUPPORT_AI_RULES.PLAN,['missile','armor','tank','a10','incendiary']);
 for(const playerTeam of [0,1]){
  const {g}=scene(playerTeam),enemy=1-playerTeam;g.state.support.points=[0,0];g.state.support.points[enemy]=5000;g.state.support.ai.plan[enemy]=2;
  g.state.time=7.99;updateSupportCommander(g);assert.equal(nuclear(g).length,0);g.state.time=8;updateSupportCommander(g);
  assert.equal(g.state.nuclearStrike.phase,'armed');assert.equal(g.winner,null);arrive(g);
  assert.equal(g.winner,null);assert.equal(g.player.state,'wounded');assert.equal(nuclear(g).length,1);assert.equal(g.state.support.spent[enemy],5000);assert.equal(g.state.support.ai.plan[enemy],2);assert.equal(g.state.support.ai.nextCall[enemy],16);assert.equal(g.state.support.ai.lastCall.kind,'nuke');assert.equal(g.state.support.ai.lastCall.reason,'ultimate');
  assert.deepEqual(g.events.filter(e=>e.type==='supportAI').map(e=>e.kind),['nuke']);
 }
 const {g}=scene();g.state.support.points[1]=0;g.state.time=8;updateSupportCommander(g);assert.equal(nuclear(g).length,0,'AI cannot spend the controlled player bank');
});

test('a wounded survivor still bleeds out normally, while the blast effect and shake freeze on pause and then expire',()=>{
 const {g,enemy}=scene();g.state.nextVehicle=[Infinity,Infinity];g.requestSupport(0,'nuke');arrive(g);const effect=g.effects.find(e=>e.type==='nuclearExplosion'),shake=g.effects.find(e=>e.type==='cameraShake'&&e.allowAfterVictory);
 const duration=NUCLEAR_RULES.EFFECT_SECONDS;
 assert.equal(effect.life,duration);assert.equal(effect.duration,duration);assert.equal(shake.maxPixels,14);assert.equal(shake.global,true);assert.equal(shake.strength,24);assert.equal(shake.duration,1.1);
 g.state.paused=true;g.step(3,{});assert.equal(effect.life,duration);assert.equal(shake.life,1.1);assert.equal(enemy.bleedTime,18.75);
 g.state.paused=false;g.step(3,{});assert.equal(g.effects.includes(effect),true);assert.ok(effect.life>duration-4);assert.equal(g.effects.includes(shake),false);assert.equal(g.winner,null);
 g.step(16,{});assert.equal(enemy.state,'death');assert.equal(g.winner,0);assert.equal(g.effects.includes(effect),true);
 g.step(duration-18,{});assert.equal(g.effects.includes(effect),false);assert.equal(nuclear(g).length,1);
});

test('when only a tank remains it is disabled and the normal down timer continues',()=>{
 const {g,ally,enemy}=scene();g.killUnit(enemy,ally);g.state.nextVehicle=[Infinity,Infinity];
 const tank=g.spawnUnit(1,{kind:'tank'});tank.movementDirection=-1;
 g.requestSupport(0,'nuke');arrive(g);
 assert.equal(nuclear(g)[0].survivorId,tank.id);assert.equal(tank.state,'wounded');assert.equal(tank.movementDirection,0);assert.equal(g.winner,null);
 const {x,z}=tank;g.step(1,{});assert.deepEqual([tank.x,tank.z],[x,z]);assert.equal(tank.cannonShots,0);assert.equal(tank.bleedTime,17.75);
 g.step(18,{});assert.equal(tank.state,'death');assert.equal(g.winner,0);
});

test('battle effects cannot evict the active nuclear cloud before its decay completes',()=>{
 const {g,ally}=scene();g.state.nextVehicle=[Infinity,Infinity];g.requestSupport(0,'nuke');arrive(g);const effect=g.effects.find(e=>e.type==='nuclearExplosion');
 for(let i=0;i<181;i++)g.effect('spark',ally,{life:1});
 g.step(.1,{});assert.equal(g.effects.length,180);assert.ok(g.effects.includes(effect));
});

test('both missile families emit the stronger finite shake only on actual impact',()=>{
 for(const kind of ['missile','armor']){
  const {g,enemy}=scene();g.covers=[];g.vehicles=[];enemy.x=3000;enemy.z=700;enemy.hp=enemy.maxHp=100000;g.state.support.points[0]=160;
  assert.equal(g.requestSupport(0,kind,{x:3000,z:700}).ok,true);const s=g.supports[0];if(kind==='armor'){Object.assign(s,{x:s.centerX,z:700,phase:'holding',stopRemaining:0});s.cannon.cooldown=Infinity;}
  updateTacticalSupport(g,.001);assert.equal(g.effects.filter(e=>e.type==='cameraShake').length,0);updateTacticalSupport(g,MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS-.001);
  const shakes=g.effects.filter(e=>e.type==='cameraShake');assert.ok(shakes.length>=1);assert.ok(shakes.every(e=>e.strength===16&&e.duration===.55&&e.life===.55&&e.maxPixels===14));
 }
});
