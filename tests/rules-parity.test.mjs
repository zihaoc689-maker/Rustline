import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as pixel from '../catalog.js';
const original=fs.existsSync(new URL('../../web-v36/catalog.js',import.meta.url))?await import('../../web-v36/catalog.js'):null;
import {Game} from '../engine.js';
const here=relative=>new URL(relative,import.meta.url);
const baseline=JSON.parse(fs.readFileSync(here('../rules-baseline.json'),'utf8'));
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
test('the frozen v36 baseline and current catalog remain byte-identical',()=>{
 assert.equal(sha(here('../catalog.js')),baseline.catalogSHA256);
 if(original)assert.equal(sha(here('../../web-v36/catalog.js')),baseline.catalogSHA256);
 if(original)assert.equal(sha(here('../../web-v36/engine.js')),baseline.engineSHA256,'historical v36 engine was not overwritten');
 assert.equal(baseline.authorizedChanges.revision,'rear-defense-tactics-1');
 assert.equal(baseline.authorizedChanges.movementMultiplier,1.25);
});
test('world, weapon, faction, map and mode numbers preserve the frozen baseline',()=>{
 for(const key of ['WORLD','WEAPONS','FACTIONS','MAPS','MODES']){
  assert.deepEqual(pixel[key],baseline.rules[key],key+' differs from frozen configuration');
  if(original)assert.deepEqual(pixel[key],original[key],key+' differs from original configuration');
 }
});
function method(source,name){
 source=source.replace(/\r\n/g,'\n');
 const begin=source.indexOf('\n '+name+'(');assert.ok(begin>=0,'method '+name+' exists');
 const following=/\n [A-Za-z_$][\w$]*\([^\n]*\)\{/g;following.lastIndex=begin+2;const end=following.exec(source);
 return source.slice(begin,end?end.index:source.lastIndexOf('\n}')).trim();
}
test('match settlement preserves victory rules and clears active support and smoke',{skip:original?false:'Optional v36 comparison'},()=>{
 const a=fs.readFileSync(here('../engine.js'),'utf8'),b=fs.readFileSync(here('../../web-v36/engine.js'),'utf8');
 assert.ok(baseline.authorizedChanges.nuclearCountdown134);
 assert.ok(baseline.authorizedChanges.tankPerks195);
 const finish=method(a,'finish');
 const cleanup=['this.state.ultimates=[];','resetRecon(this);','cancelNuclearStrike(this);','clearIncendiaryFire(this);','this.abramsSmokeZones.length=0;','delete u.abramsSmokeUntil;','if(u.pounce){delete u.pounce;u.h=0;u.moving=false;}'];
 const preserved=cleanup.reduce((source,line)=>{
  assert.ok(source.includes(line),'match settlement includes '+line);
  return source.replace(line,'');
 },finish);
 assert.equal(preserved.replace(/\n\s*/g,'')
  .replace("for(const u of this.units){if(healthy(u)&&!u.action&&!u.reloadTime){this.dismount(u);this.setAnim(u,'victory');}}",
   "for(const u of this.units)if(healthy(u)&&!u.action&&!u.reloadTime){this.dismount(u);this.setAnim(u,'victory');}"),
  method(b,'finish'));
});
test('only deployed permanent armor counts for a battlefield wipe',()=>{
 const game=new Game({mode:'ArmorConflict',leftFaction:'US',rightFaction:'Russia'});
 game.units=[{team:1,hp:100,state:'idle'}];
 const deployed={kind:'armor',vehicleKind:'bradley',persistentArmor:true,deploymentComplete:true,team:0,hp:500,state:'idle'};
 const inbound={...deployed,deploymentComplete:false};
 game.supports=[deployed,inbound];
 game.checkVictory();
 assert.equal(game.state.winner,null);
 game.supports=[{...deployed,persistentArmor:false},{...deployed,hp:0,state:'death'},inbound];
 game.checkVictory();
 assert.equal(game.state.winner,1);
});
test('the simulation and original SWF remain independent of old visual resources',()=>{
 for(const filename of ['engine.js','catalog.js'])assert.doesNotMatch(fs.readFileSync(here('../'+filename),'utf8'),/web-v36|\.swf\b|_decompiled|atlas\.png|\.mp3\b/i,filename);
 if(fs.existsSync(here('../../597069_PreloaderAnimsDefault_v35.swf')))assert.equal(sha(here('../../597069_PreloaderAnimsDefault_v35.swf')),baseline.originalSWFSHA256);
});
