import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Game} from '../engine.js';
const legacy=new URL('../../web-v36/engine.js',import.meta.url);
const BaselineGame=(await import('node:fs')).existsSync(legacy)?(await import(legacy)).Game:null;
import {WEAPONS,FACTIONS} from '../catalog.js';
import {Renderer} from '../renderer.js';
const assets=JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
function fixture(Type,faction='Normal',weapon='AK'){
 const game=new Type({mode:'Battle',map:1,playerTeam:0,leftFaction:faction,rightFaction:'Normal',weapon,seed:834},{legacyFactions:true});
 game.covers=[];const u=game.player;game.units=[u];u.x=600;u.z=380;u.cooldown=0;return {game,u};
}
test('infantry reloads are 50 percent faster than baseline while medical action duration holds',{skip:BaselineGame?false:'Optional v36 comparison'},()=>{
 for(const faction of Object.keys(FACTIONS)){
  if(faction==='Bandit')continue;
  for(const weapon of Object.keys(WEAPONS).filter(k=>!WEAPONS[k].melee&&k!=='PK')){
   const a=fixture(BaselineGame,faction,weapon),b=fixture(Game,faction,weapon);a.u.ammo=b.u.ammo=0;
   assert.equal(a.game.requestReload(a.u),true);assert.equal(b.game.requestReload(b.u),true);
   assert.ok(Math.abs(b.u.reloadDuration*1.5-a.u.reloadTime)<1e-10,`${faction}/${weapon}`);
   assert.equal(b.u.reloadTime,b.u.reloadDuration);
  }
  const a=fixture(BaselineGame,faction),b=fixture(Game,faction);a.u.hp=b.u.hp=35;
  assert.equal(a.game.beginHeal(a.u),true);assert.equal(b.game.beginHeal(b.u),true);assert.equal(b.u.actionDuration,a.u.actionTime);
 }
});
test('each successful round restarts its animation without changing the original shot interval',{skip:BaselineGame?false:'Optional v36 comparison'},()=>{
 for(const faction of ['Normal','Fascist'])for(const weapon of Object.keys(WEAPONS).filter(k=>!WEAPONS[k].melee&&k!=='PK')){
  const a=fixture(BaselineGame,faction,weapon),b=fixture(Game,faction,weapon),aim={x:1500,z:380};
  assert.equal(a.game.fire(a.u,aim),true);assert.equal(b.game.fire(b.u,aim),true);
  assert.equal(b.u.shotInterval,a.u.cooldown);assert.equal(b.u.shotSequence,1);
  b.game.state.time+=b.u.shotInterval;b.u.cooldown=0;assert.equal(b.game.fire(b.u,aim),true);
  assert.equal(b.u.shotSequence,2);assert.equal(b.u.lastShotAt,b.game.time);
 }
});
test('normalized reload frames run once from removal to closure despite a long wall-clock time',()=>{
 const r=Object.create(Renderer.prototype);r.assets=assets;
 for(const weapon of ['AK','Toz','M240','PK','USAS12']){
  const key=`Normal/Arms/${weapon}`,seq=assets.animations[key].reload;
  assert.equal(r.frame(key,'reload',99,1,0),assets.frames[seq[0]]);
  assert.equal(r.frame(key,'reload',0,1,.5),assets.frames[seq[Math.floor(seq.length/2)]]);
  assert.equal(r.frame(key,'reload',99,1,1),assets.frames[seq.at(-1)]);
 }
});
test('authored movement uses at least twenty poses and a higher playback rate',()=>{
 for(const key of ['Normal/Body','Bandit/Blade','Monster'])for(const anim of ['walk','run'])assert.ok(assets.animations[key][anim].length>=20,`${key}/${anim}`);
 assert.ok(assets.animationFPS.walk>=24);assert.ok(assets.animationFPS.run>=30);
});
