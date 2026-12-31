import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../engine.js';
import {BATTLE_RULES,COALITION_FACTIONS,COALITION_INFANTRY_CAP,PACIFIC_COALITION_FACTIONS} from '../battle-rules.js';
import {pacificFlankGoal,towerDefensePost,towerFrontPressure} from '../tactics.js';
import {SUPPORTS,supportAccount,setAutomaticSupport,updateSupportCommander} from '../tactical-support.js';
import {factionSupportDefinition} from '../faction-support.js';
import {allowsTacticalSupport,ARMOR_CONFLICT_RULES} from '../game-modes.js';
import {Renderer} from '../renderer.js';

const close=(n,expected)=>assert.ok(Math.abs(n-expected)<1e-7,`${n} != ${expected}`);

test('Pacific infantry gain twenty percent along the depth axis for walking and crawling',()=>{
 const game=new Game({leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:221});
 game.covers=[];
 const start={x:850,z:520},player=game.player,ally=game.spawnUnit(0,{...start});
 const other=game.spawnUnit(1,{...start});
 const move=(unit,x,z)=>{Object.assign(unit,start);game.move(unit,x,z,.5);return [unit.x-start.x,unit.z-start.z];};
 close(move(player,1,0)[0],move(other,1,0)[0]);
 close(move(player,0,1)[1],move(other,0,1)[1]*1.2);
 const [pacificX,pacificZ]=move(ally,1,1),[regularX,regularZ]=move(other,1,1);
 close(pacificX,regularX);close(pacificZ,regularZ*1.2);
 Object.assign(ally,start);game.navigate(ally,{x:start.x+400,z:start.z+400},.5);
 close(ally.x-start.x,ally.z-start.z);
 const crawl=unit=>{
  Object.assign(unit,{...start,state:'wounded'});
  game.updatePlayer(unit,.5,{moveZ:1});
  return unit.z-start.z;
 };
 close(crawl(player),crawl(other)*1.2);
});

test('Pacific field AI initially places more units on flanking lanes and takes the outward route toward a distant enemy',()=>{
 const game=new Game({leftFaction:'Pacific',rightFaction:'US',playerTeam:-1,seed:221});
 const pacific=game.units.filter(u=>u.team===0),regular=game.units.filter(u=>u.team===1);
 const outer=u=>u.laneIndex<2||u.laneIndex>3;
 assert.ok(pacific.filter(outer).length>regular.filter(outer).length);
 const flank=pacific.find(u=>u.laneIndex===0&&!u.garrisonRole),target=regular.find(u=>!u.garrisonRole);
 game.covers=[];game.units=pacific.filter(u=>!u.garrisonRole).concat(target);
 Object.assign(flank,{x:850,z:game.depth/2});Object.assign(target,{x:flank.x+900,z:flank.z});
 const goal=pacificFlankGoal(game,flank,target);
 assert.ok(goal.z<flank.z-150&&goal.x>flank.x);
 const oldZ=flank.z;game.updateAI(flank,1/60);
 assert.ok(flank.z<oldZ);
 target.x=flank.x+180;target.z=flank.z;
 assert.equal(pacificFlankGoal(game,flank,target),null);
});

test('selecting Pacific for Monster preserves three allied fronts and independent Pacific logistics',()=>{
 const game=new Game({mode:'Monster',playerFaction:'Pacific',seed:221});
 assert.deepEqual(game.coalitionFactions,PACIFIC_COALITION_FACTIONS);
 assert.equal(game.coalitionFactions.length,3);assert.equal(game.coalitionBase('US'),undefined);
 assert.equal(game.player.faction,'Pacific');
 assert.equal(game.rearDefenses.length,0);
 assert.ok(game.covers.every(cover=>cover.type!=='pk'));
 for(const faction of game.coalitionFactions){
  assert.equal(game.coalitionCount(faction),COALITION_INFANTRY_CAP);
  assert.equal(game.supplyStations.filter(v=>v.ownerFaction===faction).length,1);
  assert.equal(game.units.filter(u=>u.ownerFaction===faction&&u.garrisonRole==='pk').length,0);
 }
 assert.equal(supportAccount(game,0,'Pacific').slot,0);
 assert.equal(supportAccount(game,0,'Pacific').nukeRemaining,3);
 assert.equal(supportAccount(game,0,'US'),null);
 const monster=game.units.find(u=>u.team===1);
 game.killUnit(monster,game.player);
 assert.equal(supportAccount(game,0,'Pacific').points,10);
 assert.equal(supportAccount(game,0,'Russia').points,0);
 const soldier=game.units.find(u=>u.ownerFaction==='Pacific'&&!u.player&&!u.garrisonRole);
 game.killUnit(soldier);game.state.time=8;game.updateMode(1/60);
 assert.equal(game.vehicles.find(v=>v.ownerFaction==='Pacific').cargo[0].faction,'Pacific');
 game.restart({playerFaction:'US'});
 assert.deepEqual(game.coalitionFactions,COALITION_FACTIONS);
 assert.equal(game.player.faction,'US');
});

test('Pacific factions have complete support definitions including shared nuke and steel flood cards',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const game=new Game({mode,leftFaction:'Pacific',rightFaction:'Pacific',playerFaction:'Pacific',ultimateMode:'classic',seed:223});
  for(const team of mode==='Monster'?[0]:[0,1]){
   const cards=Object.entries(SUPPORTS).filter(([kind])=>allowsTacticalSupport(mode,kind)).map(([kind,base])=>factionSupportDefinition(game,team,kind,base));
   assert.deepEqual(cards.map(card=>card.label),['侧翼投送','游骑突击车','飞驰轻坦','双线烟幕','火力掩护','战术核弹',...(mode==='ArmorConflict'?['钢铁洪流']:[])]);
   for(const card of cards)assert.ok(card.description.length&&card.cost>0);
  }
 }
});

test('Pacific smoke and ground armor show and charge the faction prices in every mode',()=>{
 for(const [mode,team] of [['Battle',0],['Battle',1],['ArmorConflict',0],['ArmorConflict',1],['Monster',0]]){
  const game=new Game({mode,leftFaction:team===0?'Pacific':'US',rightFaction:team===1?'Pacific':'US',
   coalitionLanes:['US','Pacific','Europe'],playerLane:1,playerTeam:team,seed:251});
  const owner=mode==='Monster'?'Pacific':undefined;
  const {slot}=supportAccount(game,team,owner);
  const x=game.width/2,z=game.depth/2,at={x,z};
  for(const [kind,cost,target] of [['a10',180,{areas:[at,{x:x+350,z}]}],['tank',450,at],['armor',150,at]]){
   assert.equal(factionSupportDefinition(game,team,kind,SUPPORTS[kind],owner).cost,cost);
   const before=game.state.support.spent[slot];
   game.state.support.points[slot]=cost-1;
   assert.equal(game.requestSupport(team,kind,target,owner).reason,'积分不足。');
   assert.equal(game.state.support.spent[slot],before);
   game.state.support.points[slot]=cost;
   const result=game.requestSupport(team,kind,target,owner);
   assert.equal(result.ok,true,`${mode}/${team}/${kind}: ${result.reason??''}`);
   assert.equal(result.cost,cost);
   assert.equal(game.state.support.points[slot],0);
   assert.equal(game.state.support.spent[slot]-before,cost);
   assert.equal(game.events.findLast(event=>event.type==='supportCalled').cost,cost);
  }
 }
});

function cappedPacificTransport(mode,team=0){
 const game=new Game({mode,map:1,playerTeam:team,leftFaction:team===0?'Pacific':'US',rightFaction:team===1?'Pacific':'US',
  playerFaction:'Pacific',...(mode==='Monster'?{coalitionLanes:['Europe','Pacific','US'],playerLane:1}:{}),seed:232});
 const owner=game.coalition?'Pacific':undefined;
 const cap=game.coalition?COALITION_INFANTRY_CAP:mode==='ArmorConflict'?ARMOR_CONFLICT_RULES.INFANTRY_CAP:BATTLE_RULES.BATTLE_CAP;
 const count=()=>game.coalition?game.coalitionCount(owner):mode==='ArmorConflict'?game.armorConflictInfantryCount(team):
  game.units.filter(u=>u.team===team&&u.hp>0&&!u.steelFlood).length;
 while(count()<cap)game.spawnUnit(team,owner?{ownerFaction:owner}:{});
 return {game,owner,cap,count,slot:supportAccount(game,team,owner).slot,
  landing:{x:game.width*(team===0?.18:.82),z:game.depth*.25}};
}

test('Pacific flank transports unload ten soldiers beyond the active cap on either side and in Monster coalition',()=>{
 for(const [mode,team] of [['Battle',0],['Battle',1],['ArmorConflict',0],['ArmorConflict',1],['Monster',0]]){
  const {game,owner,cap,count,slot,landing}=cappedPacificTransport(mode,team);
  game.state.support.points[slot]=250;
  const result=game.requestSupport(team,'missile',landing,owner),transport=game.vehicles.find(v=>v.flankRoute);
  assert.equal(result.ok,true,`${mode}/${team}: ${result.reason??''}`);
  const passengers=[...transport.cargo];
  assert.equal(result.passengers,10);
  assert.equal(passengers.length,10);
  assert.ok(passengers.every(u=>u.team===team&&u.faction==='Pacific'&&u.state==='ride'&&u.invulnerable));
  if(owner){
   assert.ok(passengers.every(u=>u.ownerFaction===owner));
   assert.equal(game.coalitionCount('Europe'),cap);
   assert.equal(game.coalitionCount('US'),cap);
  }
  assert.equal(count(),cap+10);
  game.state.support.readyAt[slot].missile=0;
  const duplicate=game.requestSupport(team,'missile',landing,owner);
  assert.equal(duplicate.ok,false);
  assert.match(duplicate.reason,/尚未返回/);
  assert.equal(game.state.support.points[slot],150);
  game.state.time=8;
  game.updateMode(1/60);
  assert.ok(!game.vehicles.some(v=>v.team===team&&!v.flankRoute&&(!owner||v.ownerFaction===owner)));
  for(let frame=0;frame<1800&&game.vehicles.includes(transport);frame++)game.updateVehicles(1/60);
  assert.ok(!game.vehicles.includes(transport),'the empty transport returns off the map');
  assert.equal(count(),cap+10);
  assert.ok(passengers.every(u=>u.state==='idle'&&!u.invulnerable&&u.h===0&&u.x>0&&u.x<game.width));
  assert.equal(game.requestSupport(team,'missile',landing,owner).passengers,10);
  assert.equal(count(),cap+20);
 }
});

test('automatic Pacific support chooses the ten-passenger flank transport at a full population cap',()=>{
 for(const [mode,team] of [['Battle',1],['ArmorConflict',0],['Monster',0]]){
  const {game,owner,cap,count,slot}=cappedPacificTransport(mode,team);
  game.state.support.points[slot]=100;
  assert.equal(setAutomaticSupport(game,team,'missile',true,owner),true);
  game.state.time=game.state.support.ai.nextThink[slot];
  updateSupportCommander(game);
  const calls=game.events.filter(e=>e.type==='supportAutoCall');
  assert.equal(calls.length,1,mode);
  assert.equal(calls[0].kind,'missile');
  assert.equal(game.vehicles.find(v=>v.team===team&&v.flankRoute).cargo.length,10);
  assert.equal(game.state.support.points[slot],0);
  assert.equal(count(),cap+10);
 }
});

test('custom Monster lanes place faction infantry and logistics in lane order and keep independent points',()=>{
 const roster=['Europe','Pacific','US'],game=new Game({mode:'Monster',coalitionLanes:roster,playerLane:1,seed:223});
 assert.deepEqual(game.coalitionFactions,roster);
 assert.equal(game.config.playerFaction,'Pacific');
 assert.equal(game.player.ownerFaction,'Pacific');
 assert.equal(game.coalitionBase('Russia'),undefined);
 for(const [lane,faction] of roster.entries()){
  const home=game.map.coalitionBases[lane];
  assert.equal(game.coalitionBase(faction),home);
  assert.equal(supportAccount(game,0,faction).slot,lane);
  assert.equal(game.coalitionCount(faction),COALITION_INFANTRY_CAP);
  assert.ok(game.units.filter(u=>u.ownerFaction===faction).every(u=>Math.abs(u.z-home.z)<=300));
  assert.equal(game.supplyStations.find(s=>s.ownerFaction===faction).z,home.z);
 }
 game.killUnit(game.units.find(u=>u.kind==='monster'),game.player);
 assert.deepEqual(roster.map(faction=>supportAccount(game,0,faction).points),[0,10,0]);
 game.restart({playerLane:2});
 assert.deepEqual(game.coalitionFactions,roster);
 assert.equal(game.config.playerFaction,'US');
 assert.equal(game.player.ownerFaction,'US');
});

test('saved Monster lane selections preserve valid positions when filling duplicates and invalid factions',()=>{
 const game=new Game({mode:'Monster',coalitionLanes:['US','US','Russia'],playerLane:'2',seed:223});
 assert.deepEqual(game.coalitionFactions,['US','Europe','Russia']);
 assert.equal(game.player.ownerFaction,'Russia');
 game.restart({coalitionLanes:['Unknown','Pacific','Unknown'],playerLane:'invalid',playerFaction:'Pacific'});
 assert.deepEqual(game.coalitionFactions,['US','Pacific','Europe']);
 assert.equal(game.config.playerLane,1);
 assert.equal(game.player.ownerFaction,'Pacific');
 game.restart({coalitionLanes:'invalid',playerFaction:'US',playerLane:2});
 assert.deepEqual(game.coalitionFactions,COALITION_FACTIONS);
 assert.equal(game.player.ownerFaction,'Europe');
 const converted=new Game({mode:'Monster',playerFaction:'Pacific',playerLane:1,seed:223});
 assert.deepEqual(converted.coalitionFactions,PACIFIC_COALITION_FACTIONS);
 assert.equal(converted.player.ownerFaction,'Russia');
});

test('Pacific reserves react on both tower flanks while inner posts stay filled',()=>{
 const game=new Game({mode:'Monster',playerFaction:'Pacific',seed:221}),tower=game.state.signalTower;
 game.units=game.units.filter(u=>u.team===0);
 const infantry=game.units.filter(u=>u.ownerFaction==='Pacific'&&!u.player&&!u.garrisonRole);
 const inner=infantry.find(u=>u.towerDefenseSlot<16);
 for(const u of game.units){const post=towerDefensePost(game,u);if(post)Object.assign(u,post);}
 const original=towerDefensePost(game,inner);
 const attacks=sign=>Array.from({length:27},(_,i)=>game.spawnUnit(1,{kind:'monster',x:tower.x+i%9*12,z:tower.z+sign*1150}));
 const first=attacks(-1);game.state.time=2;
 const north=towerFrontPressure(game);
 assert.equal(north.leadingFront,'north');assert.equal(north.nextSampleAt,3);
 assert.ok(infantry.some(u=>north.reservePosts.has(u.id)&&towerDefensePost(game,u).z<tower.z));
 for(const monster of first)game.killUnit(monster);
 attacks(1);game.state.time=4;
 const south=towerFrontPressure(game);
 assert.equal(south.leadingFront,'south');
 assert.ok(infantry.some(u=>south.reservePosts.has(u.id)&&towerDefensePost(game,u).z>tower.z));
 assert.equal(towerDefensePost(game,inner),original);
});

test('Pacific infantry and heavy poses use dedicated tiles with complete, aligned animations',()=>{
 const load=name=>JSON.parse(readFileSync(new URL(`../assets/${name}.json`,import.meta.url),'utf8'));
 const base=load('pixel-atlas'),pacificManifest=load('pacific-infantry');
 const atlas={},pacificAtlas={},renderer=Object.create(Renderer.prototype);
 renderer.assets={...base,atlas,pacificAtlas,pacificManifest};
 const usKeys=Object.keys(base.animations).filter(key=>key.startsWith('US/'));
 assert.equal(Object.keys(pacificManifest.animations).length,usKeys.length);
 for(const usKey of usKeys){
  const pacificKey=usKey.replace('US/','Pacific/'),poses=pacificManifest.animations[pacificKey];
  assert.deepEqual(Object.keys(poses),Object.keys(base.animations[usKey]),pacificKey);
  for(const [action,sequence] of Object.entries(poses)){
   assert.equal(sequence.length,base.animations[usKey][action].length,`${pacificKey} ${action}`);
   const frame=renderer.frame(pacificKey,action,0);
   assert.equal(frame,pacificManifest.frames[sequence[0]]);
   const baseFrame=renderer.frame(usKey,action,0);
   for(const extent of ['w','h','px','py'])assert.equal(frame[extent],baseFrame[extent]);
   assert.equal(renderer.spriteTexture(pacificKey,frame).image,pacificAtlas);
   assert.equal(renderer.spriteTexture(usKey,baseFrame).image,atlas);
  }
 }
 renderer.assets={...base,atlas};
 assert.equal(renderer.frame('Pacific/Body'),null);
});
