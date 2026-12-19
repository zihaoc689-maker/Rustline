import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../engine.js';
import {HEAVY_INFANTRY_WIDTH_SCALE} from '../battle-rules.js';
import {infantrySpritePose,advanceInfantryGait,INFANTRY_SPRITE_SCALE} from '../infantry-silhouette.js';
import {INFANTRY_MASK_ANIMATIONS,INFANTRY_MASKS,INFANTRY_GAIT_TRAVEL} from '../infantry-silhouette-data.js';
import {Renderer} from '../renderer.js';

const atlas=name=>JSON.parse(readFileSync(new URL('../assets/'+name+'.json',import.meta.url),'utf8'));
const main=atlas('pixel-atlas'),pacificManifest=atlas('pacific-infantry');
const view=Object.assign(Object.create(Renderer.prototype),{assets:{...main,pacificManifest}});
const body=(faction,heavy,running,facing=1)=>({kind:'human',hp:100,weapon:heavy?'Gatling':'AK',state:'idle',
 faction,moving:true,running,facing,anim:'idle',gaitPhase:0,...(heavy?{supportRole:'heavy'}:{})});

test('every movement frame has the same phase in the rendered atlas and the collision rows, in both directions',()=>{
 assert.deepEqual(main.gaitTravel,INFANTRY_GAIT_TRAVEL);
 for(const faction of ['US','Russia','Europe','Pacific'])for(const heavy of [true,false])
 for(const running of [true,false])for(const facing of [1,-1]){
  const u=body(faction,heavy,running,facing),anim=running?'run':'walk';
  const key=faction+'/'+(heavy?'HeavyBody':'Body');
  const bank=view.spriteManifest(key),frames=bank.animations[key][anim];
  assert.equal(frames.length,20);
  const unique=new Set();
  for(let frame=0;frame<20;frame++){
   u.gaitPhase=(frame+.01)/20;
   const pose=infantrySpritePose(u,13.736,faction);
   assert.equal(pose.anim,anim);
   assert.equal(pose.facing,facing);
   const tile=view.frame(pose.key,pose.anim,pose.time,pose.rate,pose.progress);
   assert.equal(tile,bank.frames[frames[frame]]);
   assert.equal(pose.silhouette,INFANTRY_MASKS[INFANTRY_MASK_ANIMATIONS[key][anim][frame]]);
   unique.add(tile.x+','+tile.y);
  }
  assert.equal(unique.size,20,key+' '+anim);
 }
});

test('stance advances with travel even when firing behind and adapts to the heavier body scale',()=>{
 for(const running of [true,false])for(const heavy of [true,false])for(const facing of [-1,1]){
  const u=body('Europe',heavy,running,facing);
  const stride=INFANTRY_GAIT_TRAVEL[running?'run':'walk']*INFANTRY_SPRITE_SCALE*(heavy?HEAVY_INFANTRY_WIDTH_SCALE:1);
  advanceInfantryGait(u,facing*stride*.25,0);
  assert.equal(u.gaitPhase,.25);
  advanceInfantryGait(u,-facing*stride*.125,0);
  assert.equal(u.gaitPhase,.375);
  assert.equal(infantrySpritePose(u,1).footFacing,-facing);
  advanceInfantryGait(u,-facing*stride*.375,0);
  assert.equal(u.gaitPhase,.75);
  const still=infantrySpritePose(u,51);
  advanceInfantryGait(u,0,0);
  assert.equal(infantrySpritePose(u,205).progress,still.progress);
  advanceInfantryGait(u,0,stride*.1/.68);
  assert.ok(Math.abs(u.gaitPhase-.85)<1e-7);
  assert.equal(u.facing,facing);
 }
});

test('independent gun actions do not restart a stride, and special poses keep their own time',()=>{
 const u=body('Pacific',false,true);
 u.gaitPhase=.625;
 for(const anim of ['idle','fire','reload','crouch']){
  Object.assign(u,{anim,reloadTime:anim==='reload'?.2:0,reloadDuration:1});
  const pose=infantrySpritePose(u,91);
  assert.equal(pose.progress,.625);
  assert.equal(pose.anim,'run');
 }
 Object.assign(u,{anim:'wounded',state:'wounded',running:false});
 const wounded=infantrySpritePose(u,91);
 assert.equal(wounded.anim,'wounded');
 assert.equal(wounded.progress,undefined);
});

test('the engine feeds both AI and controlled soldiers actual displacement after wall resolution',()=>{
 const game=new Game({mode:'Battle',map:1,seed:292,leftFaction:'Europe',rightFaction:'Pacific',playerTeam:-1});
 game.covers=[];
 for(const team of [0,1]){
  const u=game.spawnUnit(team,{x:game.width*.5,z:game.depth*.5,weapon:'AK'});
  u.player=team===0;u.gaitPhase=0;
  const sign=team?-1:1;
  game.move(u,sign,0,1/60);
  const initial=u.gaitPhase;
  assert.ok(initial>0&&initial<.1);
  const resolver=game.resolveCover;
  game.resolveCover=()=>{};
  game.move(u,sign,0,1/60);
  assert.equal(u.gaitPhase,initial);
  game.resolveCover=resolver;
  u.crouched=true;
  game.move(u,0,1,1/60);
  assert.ok(u.gaitPhase>initial);
  assert.equal(infantrySpritePose(u,game.time).anim,'walk');
 }
});

