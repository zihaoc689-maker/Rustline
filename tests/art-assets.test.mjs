import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const atlas=JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
const sequence=(key,anim)=>atlas.animations[key][anim];
const distinct=keys=>new Set(keys.map(k=>atlas.frames[k].x+','+atlas.frames[k].y)).size;
test('higher-rate locomotion contains additional authored poses instead of duplicated timing alone',()=>{
 for(const faction of ['Normal','Hanza','Stalker','Fascist','Communist','Bandit']){
  const key=faction==='Bandit'?'Bandit/Blade':faction+'/Body';
  assert.equal(sequence(key,'walk').length,20);assert.equal(sequence(key,'run').length,20);
  assert.ok(distinct(sequence(key,'walk'))>=18,key);assert.equal(distinct(sequence(key,'run')),20,key);
 }
 assert.equal(distinct(sequence('Monster','run')),20);
 assert.ok(atlas.animationFPS.walk>=24);assert.ok(atlas.animationFPS.run>=30);
});
test('all firearm reloads have a normalized 24-frame sequence with identifiable separate stages',()=>{
 for(const [weapon,style] of Object.entries(atlas.reloadStyles)){
  for(const faction of ['Normal','Hanza','Stalker','Fascist','Communist']){
   const frames=sequence(`${faction}/Arms/${weapon}`,'reload');
   assert.equal(frames.length,24);assert.ok(distinct(frames)>=(weapon==='Uboyneg'?12:22),weapon);
   assert.ok(atlas.reloadPhases[style].length>=3);assert.equal(atlas.reloadPhases[style].at(-1).end,1);
  }
 }
 assert.equal(atlas.reloadStyles.M240,'belt');assert.equal(atlas.reloadStyles.PK,'belt');
 assert.equal(atlas.reloadStyles.DoubleBarrel,'break');assert.equal(atlas.reloadStyles.USAS12,'drum');
});
test('weapon muzzle anchors follow distinct barrel lengths while retaining the stable shoulder pivot',()=>{
 for(const [weapon,muzzle] of Object.entries(atlas.weaponMuzzles)){
  assert.ok(muzzle.x>50&&muzzle.x<(weapon==='PK'?96:64));assert.equal(muzzle.y,35);
  const f=atlas.frames[sequence('Normal/Arms/'+weapon,'idle')[0]];
  assert.equal(f.px,30);assert.equal(f.py,35);
 }
 assert.ok(atlas.weaponMuzzles.M240.x>atlas.weaponMuzzles.RiotSMG.x);
 assert.ok(atlas.weaponMuzzles.PK.x-atlas.weaponMuzzles.M240.x>=20);
});
test('deduplicated atlas coordinates remain inside a texture below the 8192-pixel side limit',()=>{
 let right=0,bottom=0;
 for(const f of Object.values(atlas.frames)){
  right=Math.max(right,f.x+f.w);bottom=Math.max(bottom,f.y+f.h);
  assert.ok(f.w===64||f.w===96);assert.equal(f.h,64);
 }
 assert.ok(right<=8192&&bottom<=8192);assert.ok(atlas.uniqueTiles<Object.keys(atlas.frames).length);
});
test('the long PK uses wide arms and emplacement frames without enlarging the body',()=>{
 for(const faction of ['Normal','Hanza','Stalker','Fascist','Communist']){
  for(const anim of ['idle','fire','reload'])for(const key of sequence(`${faction}/Arms/PK`,anim)){
   const f=atlas.frames[key];assert.equal(f.w,96);assert.equal(f.px,30);assert.equal(f.py,35);
   assert.ok(atlas.weaponMuzzles.PK.x<f.w-8,'barrel has room beyond its muzzle');
  }
  assert.equal(atlas.frames[sequence(`${faction}/Body`,'idle')[0]].w,64);
 }
 assert.equal(atlas.frames[sequence('PK','idle')[0]].w,96);
 assert.equal(atlas.artRevision,'3.01-field-infantry');
});

test('the three modern armies have different atlas bodies and full pose sets with unchanged animation anchors',()=>{
 const factions=['US','Russia','Europe'];
 for(const [pose,frameCount] of Object.entries({idle:8,walk:20,run:20,reload:24,wounded:12,death:16,heal:16,victory:16,ride:8})){
  const keys=factions.map(faction=>sequence(`${faction}/Body`,pose));
  assert.equal(distinct(keys.map(frames=>frames[Math.floor(frameCount/2)])),3);
  for(const frames of keys){
   assert.equal(frames.length,frameCount);
   for(const key of frames){const {px,py,w,h}=atlas.frames[key];assert.deepEqual([px,py,w,h],[32,58,64,64]);}
   if(pose==='run')assert.equal(distinct(frames),20);
  }
 }
 for(const faction of factions)for(const weapon of Object.keys(atlas.reloadStyles)){
  const frames=sequence(`${faction}/Arms/${weapon}`,'reload');
  assert.equal(frames.length,24);assert.ok(distinct(frames)>=(weapon==='Uboyneg'?12:22),weapon);
  for(const key of frames){const {px,py}=atlas.frames[key];assert.deepEqual([px,py],[30,35]);}
 }
});

test('heavy infantry has its own faction-specific textures across every body animation without changing the pivot',()=>{
 const factions=['US','Russia','Europe'];
 const poses=Object.keys(atlas.animations['US/Body']);
 for(const pose of poses){
  const ordinary=factions.map(faction=>sequence(faction+'/Body',pose));
  const armored=factions.map(faction=>sequence(faction+'/HeavyBody',pose));
  assert.equal(distinct(armored.map(frames=>frames[Math.floor(frames.length/2)])),3,pose);
  for(const [index,frames] of armored.entries()){
   assert.equal(frames.length,ordinary[index].length,pose);
   for(const [i,key] of frames.entries()){
    const {px,py,w,h}=atlas.frames[key];
    assert.deepEqual([px,py,w,h],[32,58,64,64]);
    assert.equal(distinct([key,ordinary[index][i]]),2,pose);
   }
  }
 }
});
