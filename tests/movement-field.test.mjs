import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {existsSync} from 'node:fs';
const v19=new URL('../../_build/rustline-before-1.10/app-1.9/engine.js',import.meta.url);
const Version19Game=existsSync(v19)?(await import(v19)).Game:null;
const compare19={skip:existsSync(v19)?false:'Missing archived v1.9 engine'};
import {FACTIONS,WORLD} from '../catalog.js';
import {LIVE_MAPS as MAPS} from '../battlefields.js';
import {BATTLE_RULES,deploymentPosition} from '../battle-rules.js';
import {createScenery} from '../scenery.js';

const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-7,`${label}: ${a} vs ${b}`);
function quiet(u){Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});return u;}
function scene(GameType=Game,faction='Normal'){
 const game=new GameType({mode:'Battle',playerTeam:0,leftFaction:faction,rightFaction:'Normal',seed:1100},{legacyFactions:true});
 game.covers=[];game.vehicles=[];game.units=[];game.playerId=null;
 const player=game.spawnUnit(0,{x:900,z:570,faction,weapon:'AK'});game.control(player);player.invulnerable=true;player.grenades=0;
 const enemy=quiet(game.spawnUnit(1,{x:2100,z:570,weapon:'AK'}));
 return {game,player,enemy};
}
function tick(game,count,input={}){for(let i=0;i<count;i++)game.tick(1/60,input);}

test('Shift and the old run flag no longer select another movement gear',compare19,()=>{
 for(const faction of Object.keys(FACTIONS)){
  const old=scene(Version19Game,faction),normal=scene(Game,faction),shift=scene(Game,faction),flag=scene(Game,faction);
  close(normal.game.moveSpeed(normal.player),old.game.moveSpeed(old.player,true),faction+' former sprint');
  for(const input of [{keys:new Set(['ShiftLeft'])},{keys:new Set(['ShiftRight'])},{run:true},{run:true,keys:new Set(['Shift'])}])assert.equal(normal.game.inputState(input).run,false,faction);
  tick(old.game,30,{moveX:1,run:true});tick(normal.game,30,{moveX:1});tick(shift.game,30,{moveX:1,keys:new Set(['ShiftLeft'])});tick(flag.game,30,{moveX:1,run:true});
  close(normal.player.x,old.player.x,faction+' default displacement');close(shift.player.x,normal.player.x,faction+' Shift displacement');close(flag.player.x,normal.player.x,faction+' old flag displacement');
 }
});

test('the single fast movement gear preserves crouching and monster mobility',compare19,()=>{
 for(const faction of Object.keys(FACTIONS)){
  const old=scene(Version19Game,faction),current=scene(Game,faction);
  tick(old.game,30,{moveX:1,crouch:true});tick(current.game,30,{moveX:1,crouch:true,keys:new Set(['ShiftLeft'])});
  close(current.player.x,old.player.x,faction+' crouch displacement');
 }
 const oldMonster=scene(Version19Game),newMonster=scene();
 close(newMonster.game.moveSpeed(newMonster.game.spawnUnit(0,{kind:'monster'})),oldMonster.game.moveSpeed(oldMonster.game.spawnUnit(0,{kind:'monster'})),'monster movement');
});

test('heavy armor mobility limits',()=>{
 const current=scene(),heavy=current.game.spawnUnit(0,{supportRole:'heavy',x:500,z:570});
 close(current.game.moveSpeed(heavy),current.game.moveSpeed(current.player)*.75,'heavy mobility');
});

test('default fast movement keeps diagonal travel normalized and permits firing while retreating',()=>{
 const axis=scene(),diagonal=scene();tick(axis.game,20,{moveX:1});tick(diagonal.game,20,{moveX:1,moveZ:1});
 close(axis.player.x-900,Math.hypot(diagonal.player.x-900,diagonal.player.z-570),'diagonal displacement');
 for(const facing of [-1,1]){
  const {game,player,enemy}=scene();enemy.x=player.x+facing*700;player.cooldown=0;
  const x=player.x,ammo=player.ammo;
  tick(game,15,{moveX:-facing,fire:true,aim:{x:enemy.x,z:enemy.z}});
  assert.ok((player.x-x)*facing<0,'actor retreats away from the target');assert.equal(player.facing,facing,'body follows the gun');
  assert.ok(player.ammo<ammo&&game.events.some(e=>e.type==='shot'&&e.unitId===player.id),'retreating actor fires real rounds');
 }
});

test('each runtime battlefield uses its authored expanded depth, fixed structure and reachable rear facilities',()=>{
 assert.equal(WORLD.depth,760,'the historical catalog stays frozen');assert.equal(BATTLE_RULES.FIELD_DEPTH,1140,'the historical runtime fallback remains available');
 const depths=[1728,1920,2160,1584,1920,2016,2304,2112];
 for(const [index,map]of MAPS.entries()){
  const game=new Game({mode:'Battle',map:map.id,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1100+map.id});
  assert.equal(game.depth,depths[index],map.key);assert.equal(game.width,4680);assert.equal(game.objective.z,map.depth/2);
  assert.equal(game.map.layoutVersion,'terrain-1.23');assert.ok(map.layout.solids.length>=6);assert.ok(map.layout.routes.length>=2);
  for(const obstacle of [...map.layout.solids,...map.layout.covers]){
   const cover=game.covers.find(c=>c.id===obstacle.id);assert.ok(cover,map.key+' physical '+obstacle.id);
   for(const key of ['x','z','w','d','h'])assert.equal(cover[key],obstacle[key],map.key+' authored '+key);
   if(cover.terrainSolid){assert.equal(game.blocksCoverFor(cover,0),true);assert.equal(game.blocksCoverFor(cover,1),true);}
  }
  for(const team of [0,1]){
   const guns=game.covers.filter(c=>c.team===team&&c.type==='pk');assert.equal(guns.length,3);assert.equal(guns.find(c=>c.id===`pk${team}`).z,map.depth/2);
   assert.ok(Math.max(...guns.map(c=>c.z))>WORLD.depth,'lower defensive sector uses the added space');
   assert.equal(game.supplyStations.find(s=>s.team===team).z,map.depth/2);
  }
  assert.ok(createScenery(game).some(p=>p.z>game.depth),'near-edge scenery remains beyond the actual edge');
  const positions=Array.from({length:36},(_,i)=>deploymentPosition(0,i,36,game.width,game.depth));
  assert.ok(positions.some(p=>p.z>1140),'deployment uses depth unavailable in the previous shared field');assert.ok(positions.every(p=>p.z>0&&p.z<map.depth));
 }
});

test('reinforcement vehicles and random infantry use the enlarged battlefield instead of the former center row',()=>{
 const game=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1101});
 for(const team of [0,1]){
  const car=game.dispatchVehicle(team,6);assert.equal(car.z,game.depth/2);assert.ok(car.cargo.every(u=>u.z===game.depth/2));
 }
 game.random=()=>.999;const lower=game.spawnUnit(0);assert.ok(lower.z>760&&lower.z<=game.depth-100,'default spawn reaches the added depth');
 const {game:g,player}=scene();player.z=800;const frames=Math.ceil(g.depth/g.moveSpeed(player)*60)+2;tick(g,frames,{moveZ:1});close(player.z,g.depth-player.radius,'expanded lower boundary');
 tick(g,frames,{moveZ:-1});close(player.z,player.radius,'upper boundary');
});
