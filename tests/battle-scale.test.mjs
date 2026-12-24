import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,FACTIONS,MAPS,MODES,WORLD} from '../engine.js';
import {BATTLE_RULES,COALITION_FACTIONS,COALITION_INFANTRY_CAP,deploymentPosition} from '../battle-rules.js';
import {ARMOR_BATTLEFIELD,ARMOR_BATTLEFIELDS,MONSTER_BATTLEFIELD} from '../battlefields.js';
import {HORDE_RULES,MONSTER_VARIANTS} from '../monster-horde.js';
import {ARMOR_CONFLICT_RULES} from '../game-modes.js';
import {deployPendingSupport,tankSupportCount} from '../tactical-support.js';

const make=(config={},legacyFactions=false)=>new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:0x1400,...config},{legacyFactions});
const active=(game,team)=>game.units.filter(u=>u.team===team&&u.hp>0);
const tick=(game,count)=>{for(let i=0;i<count;i++){game.tick(1/60,{});game.events.length=0;}};
function quiet(game){for(const u of game.units){u.invulnerable=true;u.cooldown=Infinity;u.grenades=0;u.medkits=Infinity;}}

test('Battle opens with sixteen infantry and Armor Conflict with thirty-two per side, both with infinite reserves',()=>{
 for(const mode of ['Battle','ArmorConflict'])for(const playerTeam of [-1,0,1]){
  const game=make({mode,playerTeam});
  const count=mode==='ArmorConflict'?32:16;
  assert.deepEqual([0,1].map(team=>active(game,team).filter(u=>u.kind==='human').length),[count,count]);
  if(mode==='ArmorConflict')assert.deepEqual([0,1].map(team=>active(game,team).filter(u=>u.kind==='tank').length),[2,2]);
  assert.deepEqual(game.state.reserves,[Infinity,Infinity]);
 }
});

test('Monster deploys three full factions against the opening horde',()=>{
 for(const playerFaction of COALITION_FACTIONS){
  const game=make({mode:'Monster',playerFaction});
  assert.equal(game.map,MONSTER_BATTLEFIELD);
  assert.equal(game.state.humanTeam,0);assert.equal(game.state.monsterTeam,1);
  assert.deepEqual(COALITION_FACTIONS.map(faction=>game.coalitionCount(faction)),[24,24,24]);
  assert.equal(active(game,1).length,HORDE_RULES.INITIAL);
  assert.ok(active(game,0).every(u=>u.faction===u.ownerFaction&&u.maxHp===(u.ownerFaction==='Russia'?276:230)+(u.player?200:0)));
  assert.ok(active(game,1).every(u=>u.faction==='Monster'&&u.weapon==='MonsterBlade'&&u.maxHp===MONSTER_VARIANTS[u.monsterVariant].hp&&u.grenades===0&&u.medkits===0));
  assert.equal(game.player.ownerFaction,playerFaction);
  game.spectate();
  assert.equal(game.takeControl(active(game,0).find(u=>u.ownerFaction!==playerFaction)),false);
  assert.equal(game.takeControl(active(game,0).find(u=>u.ownerFaction===playerFaction)),true);
 }
});

test('ordinary infantry receive the modern health boost and the player receives the same bonus once',()=>{
 for(const faction of Object.keys(FACTIONS)){
  const game=make({leftFaction:faction});
  const unit=game.units.find(u=>u.team===0),initial=faction==='Russia'?276:faction==='BrokenBanner'?207:230;
  assert.equal(unit.maxHp,initial);assert.equal(unit.hp,initial);
  assert.equal(game.control(unit),true);
  const playerHp=initial+BATTLE_RULES.PLAYER_HEALTH_BONUS;
  assert.equal(unit.maxHp,playerHp);assert.equal(unit.hp,playerHp);
  unit.hp-=31;game.spectate();game.control(unit);game.control(unit);
  assert.equal(unit.maxHp,playerHp);assert.equal(unit.hp,playerHp-31,'taking control again is not a free heal');
  const next=game.units.find(u=>u.team===0&&u!==unit);game.control(next);game.control(unit);
  assert.equal(unit.maxHp,playerHp);assert.equal(unit.hp,playerHp-31);
 }
 const legacy=make({},true).units.find(u=>u.team===0);assert.equal(legacy.hp,200);assert.equal(legacy.maxHp,200);
 const monster=make({mode:'Monster'},true).units.find(u=>u.kind==='monster');assert.equal(monster.hp,1000);assert.equal(monster.maxHp,1000);
});

test('deployment spreads all thirty-six monsters across distinct bounded positions',()=>{
 for(const team of [0,1]){
  const points=Array.from({length:36},(_,i)=>deploymentPosition(team,i,36));
  assert.equal(new Set(points.map(p=>`${p.x},${p.z}`)).size,36);
  assert.ok(points.every(p=>p.x>=25&&p.x<=BATTLE_RULES.FIELD_WIDTH-25&&p.z>=25&&p.z<=BATTLE_RULES.FIELD_DEPTH-25));
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert.ok(Math.hypot(points[i].x-points[j].x,points[i].z-points[j].z)>=53.9);
 }
});

test('Armor Conflict uses ten to twelve passengers per truck; Battle and historical Monster keep six to eight',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster'])for(const roll of [0,.5,.999]){
  const game=make({mode},mode==='Monster');quiet(game);game.random=()=>roll;
  const amount=(mode==='ArmorConflict'?10:6)+Math.floor(roll*3),teams=mode==='Monster'?[game.state.humanTeam]:[0,1];
  game.state.time=8;game.updateMode(1/60);
  assert.equal(game.vehicles.length,teams.length*(mode==='ArmorConflict'?2:1));
  assert.ok(game.vehicles.every(v=>v.cargo.length===amount&&teams.includes(v.team)));
  assert.deepEqual(game.state.reserves,mode==='Monster'?[48,48]:[Infinity,Infinity]);
  const before=teams.map(team=>active(game,team).length);
  for(let i=0;i<120;i++){game.state.time+=.25;game.updateVehicles(.25);}
  assert.equal(game.vehicles.length,0);assert.ok(game.units.every(u=>u.state!=='ride'));
  for(const [i,team]of teams.entries())assert.equal(active(game,team).length,before[i]);
 }
});

test('two Armor Conflict waves fill a quiet match with two trucks per side per wave',()=>{
 const game=make({mode:'ArmorConflict'});game.random=()=>.5;
 for(const [expected,population] of [[11,54],[5,64]]){
  game.state.time=Math.max(...game.state.nextVehicle);
  game.updateMode(0);
  assert.deepEqual(game.vehicles.map(v=>v.cargo.length),[expected,expected,expected,expected]);
  const counts=()=>[0,1].map(team=>game.armorConflictInfantryCount(team));
  assert.deepEqual(counts(),[population,population]);
  game.state.time+=8;game.updateMode(0);
  assert.equal(game.vehicles.length,4,'a new wave waits for both trucks to leave');
  for(let tick=0;tick<120;tick++)game.updateVehicles(.25);
  assert.equal(game.vehicles.length,0);
  assert.ok(game.units.every(u=>u.state!=='ride'));
 }
 game.state.time=Math.max(...game.state.nextVehicle);
 game.updateMode(0);
 assert.equal(game.vehicles.length,0);
});

test('Armor Conflict opens two distinct rear approaches simultaneously on all three maps',()=>{
 for(const map of ARMOR_BATTLEFIELDS)for(const roll of [0,.5,.999]){
  const game=make({mode:'ArmorConflict',map:map.id});
  game.random=()=>roll;game.state.time=8;game.updateMode(0);
  for(const team of [0,1]){
   const trucks=game.vehicles.filter(v=>v.team===team),stations=game.supplyStations.filter(s=>s.team===team);
   assert.equal(trucks.length,2);assert.equal(new Set(trucks.map(v=>v.z)).size,2);
   assert.ok(trucks.every(v=>stations.some(s=>v.rearStationId===s.id&&v.z===s.z)));
   assert.ok(trucks.every(v=>v.targetX===(team===0?340:game.width-340)));
   const third=stations.find(s=>!trucks.some(v=>v.rearStationId===s.id));
   assert.equal(game.dispatchVehicle(team,1,undefined,{rearStationId:third.id}),null);
  }
  for(let i=0;i<120&&game.vehicles.length;i++)game.updateVehicles(.25);
  assert.equal(game.vehicles.length,0,map.name);
 }
});

test('vehicle dispatch defaults to six, seven or eight while explicit counts remain supported',()=>{
 for(const roll of [0,.5,.999]){
  const game=make();game.random=()=>roll;
  const car=game.dispatchVehicle(0);assert.equal(car.cargo.length,6+Math.floor(roll*3));
  assert.equal(game.dispatchVehicle(0),null,'an in-flight vehicle blocks a second dispatch');
  const other=game.dispatchVehicle(1,2);assert.equal(other.cargo.length,2,'partial final transport count is honored');
 }
});

test('Battle, Armor Conflict and historical Monster transport batches honor the remaining battlefield places',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster'])for(const vacant of [1,2,5]){
  const game=make({mode},mode==='Monster'),team=mode==='Monster'?game.state.humanTeam:0;
  const cap=mode==='Monster'?48:mode==='ArmorConflict'?ARMOR_CONFLICT_RULES.INFANTRY_CAP:36;
  const counts=()=>active(game,team).filter(u=>mode!=='ArmorConflict'||u.kind==='human').length;
  while(counts()<cap-vacant)game.spawnUnit(team);
  game.random=()=>.999;game.state.time=8;game.updateMode(1/60);
  const trucks=game.vehicles.filter(v=>v.team===team);
  assert.equal(trucks.length,mode==='ArmorConflict'?Math.min(2,vacant):1);
  assert.equal(trucks.reduce((total,truck)=>total+truck.cargo.length,0),vacant,`${mode}/${vacant}`);
  assert.equal(counts(),cap);
 }
});

test('both Armor Conflict teams reinforce up to 64 infantry while tank slots remain independent',()=>{
 assert.equal(ARMOR_CONFLICT_RULES.INFANTRY_CAP,64);
 const game=make({mode:'ArmorConflict'});
 for(const team of [0,1]){
  while(game.armorConflictInfantryCount(team)<63)game.spawnUnit(team);
  const soldier=game.units.find(u=>u.team===team&&u.kind==='human');
  assert.ok(game.downUnit(soldier));
  assert.equal(game.armorConflictInfantryCount(team),63,'a soldier awaiting rescue still has a slot');
 }
 game.random=()=>.999;game.state.time=8;game.updateMode(1/60);
 assert.deepEqual(game.vehicles.map(car=>car.cargo.length),[1,1],'convoy clips at the remaining space');
 assert.deepEqual([0,1].map(team=>game.armorConflictInfantryCount(team)),[64,64],'passengers reserve their slot before unloading');
 for(let i=0;i<100;i++)game.updateVehicles(.25);
 assert.equal(game.vehicles.length,0);
 assert.equal(game.dispatchVehicle(0,8),null);
 assert.equal(game.dispatchVehicle(1,8),null);
 game.state.support.points=[500,500];
 for(const team of [0,1])assert.ok(game.requestSupport(team,'tank',{x:game.width/2,z:game.depth/2}).ok);
 game.state.time+=5;
 deployPendingSupport(game);
 assert.deepEqual([0,1].map(team=>tankSupportCount(game,team)),[3,3],'infantry cap does not block tank support');
 assert.equal(game.state.support.pending.length,0);
 assert.deepEqual([0,1].map(team=>game.armorConflictInfantryCount(team)),[64,64]);
});

test('the three allied convoys simultaneously refill their own lanes and clip their loads to twenty-four',()=>{
 const game=make({mode:'Monster',playerFaction:'Europe'}),vacancies=[1,2,5];
 assert.equal(game.dispatchVehicle(0,8,'Europe'),null,'a full allied faction cannot add passengers');
 assert.equal(game.dispatchVehicle(1,8,'Europe'),null,'monsters use their own wave system');
 for(const [i,faction] of COALITION_FACTIONS.entries()){
  const troops=active(game,0).filter(u=>u.ownerFaction===faction&&u!==game.player);
  for(const u of troops.slice(0,vacancies[i]))game.killUnit(u);
  game.downUnit(troops[vacancies[i]]);
  assert.equal(game.coalitionCount(faction),COALITION_INFANTRY_CAP-vacancies[i],'wounded troops retain their slot');
 }
 game.random=()=>.99;game.state.time=8;game.updateMode(1/60);
 assert.equal(game.vehicles.length,COALITION_FACTIONS.length);
 for(const [i,faction] of COALITION_FACTIONS.entries()){
  const car=game.vehicles.find(v=>v.ownerFaction===faction),base=game.coalitionBase(faction);
  assert.equal(car.z,base.z);assert.equal(car.targetX,base.x);
  assert.equal(car.cargo.length,vacancies[i]);
  assert.ok(car.cargo.every(u=>u.ownerFaction===faction&&u.state==='ride'));
  assert.equal(game.coalitionCount(faction),COALITION_INFANTRY_CAP);
  assert.equal(game.dispatchVehicle(0,8,faction),null);
 }
 assert.equal(new Set(game.vehicles.map(v=>v.z)).size,3);
 for(let i=0;i<120;i++)game.updateVehicles(.25);
 assert.equal(game.vehicles.length,0);
 assert.ok(game.units.every(u=>u.state!=='ride'));
 assert.deepEqual(COALITION_FACTIONS.map(faction=>game.coalitionCount(faction)),[24,24,24]);
});

test('Battle infinite reserves survive one hundred twenty real transport waves without exceeding the field cap',()=>{
 const game=make({mode:'Battle'}),delivered=[0,0],casualties=[0,0],passengerIds=new Set();
 game.state.time=7.99;game.updateMode(1/60);assert.equal(game.vehicles.length,0,'the eight-second dispatch schedule remains');
 for(let wave=0;wave<120;wave++){
  // Repeated losses leave a viable sixteen-person army. A total battlefield
  // wipe is tested separately and must still end the match before any refill.
  for(const team of [0,1])for(const u of active(game,team).slice(16)){u.hp=0;u.state='death';casualties[team]++;}
  game.units=game.units.filter(u=>u.hp>0);
  game.random=()=>[0,.5,.999][wave%3];
  game.state.time=Math.max(game.state.time,...game.state.nextVehicle);
  game.updateMode(1/60);assert.equal(game.vehicles.length,2);
  for(const car of game.vehicles){
   const amount=car.cargo.length;assert.ok(amount>=6&&amount<=8);delivered[car.team]+=amount;
   for(const u of car.cargo){assert.equal(passengerIds.has(u.id),false,'each delivered soldier is a real unique unit');passengerIds.add(u.id);assert.equal(u.state,'ride');}
  }
  const counts=[0,1].map(team=>active(game,team).length);game.updateMode(1/60);
  assert.deepEqual([0,1].map(team=>active(game,team).length),counts,'no second in-flight car or extra passengers');
  let steps=0;while(game.vehicles.length&&steps++<120){game.state.time+=.25;game.updateVehicles(.25);}
  assert.equal(game.vehicles.length,0,'both cars unload and return');
  assert.ok(game.units.every(u=>u.state!=='ride'));
  for(const team of [0,1]){
   assert.ok(active(game,team).length<=36,'field capacity remains finite');
   assert.equal(active(game,team).length,16+delivered[team]-casualties[team],'no phantom reinforcement units');
  }
  game.checkVictory();assert.equal(game.state.winner,null);assert.deepEqual(game.state.reserves,[Infinity,Infinity]);
 }
 assert.ok(delivered.every(n=>n>48),'both armies receive more than the previous finite reserve');
 assert.equal(passengerIds.size,delivered[0]+delivered[1]);
});

test('historical Monster waves and human vehicle reinforcement stop at ninety-six and forty-eight',()=>{
 const game=make({mode:'Monster'},true);quiet(game);
 for(let i=0;i<120*60;i++){quiet(game);game.tick(1/60,{});game.events.length=0;}
 assert.equal(active(game,game.state.humanTeam).length,48);
 assert.equal(active(game,game.state.monsterTeam).length,96);
 assert.ok(game.vehicles.every(v=>v.cargo.length<=8),'transport respects its new eight-person maximum');
 const late=make({mode:'Monster'},true);late.units=late.units.filter(u=>u.team!==late.state.monsterTeam||u.id===active(late,late.state.monsterTeam)[0].id);
 for(let i=1;i<95;i++)late.spawnUnit(late.state.monsterTeam,{kind:'monster'});
 late.state.time=30;late.state.nextMonster=30;late.updateMode(1/60);
 assert.equal(active(late,late.state.monsterTeam).length,96,'last wave is clipped at its cap');
});

for(const mode of Object.keys(MODES))test(`${mode}: larger armies remain finite on its playable maps`,()=>{
 for(const map of mode==='Monster'?[MONSTER_BATTLEFIELD]:mode==='ArmorConflict'?[ARMOR_BATTLEFIELD]:MAPS){
  const game=make({mode,map:map.id,leftFaction:map.id%2?'Bandit':'Communist',rightFaction:map.id%3?'Fascist':'Stalker',seed:0x1400+map.id*17});
  tick(game,720);
  for(const u of game.units){for(const key of ['x','z','h','hp','maxHp','ammo'])assert.ok(Number.isFinite(u[key]),`${mode}/${map.id}/${u.id}.${key}`);if(u.state!=='ride'){assert.ok(u.x>=u.radius-.01&&u.x<=game.width-u.radius+.01);assert.ok(u.z>=u.radius-.01&&u.z<=game.depth-u.radius+.01);}}
 }
});
