import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {loadAssets} from '../renderer.js';

const v115=new URL('../../_build/rustline-before-1.16/app-1.15/vehicle-art.js',import.meta.url);
test('fallback vehicle hull artwork preserves v1.15 beyond the track animation',{skip:fs.existsSync(v115)?false:'Missing archived v1.15 art'},()=>{
 const current=fs.readFileSync(new URL('../vehicle-art.js',import.meta.url),'utf8'),old=fs.readFileSync(v115,'utf8');
 const hull=(s,name)=>{
  const a=s.indexOf('export function '+name+'('),b=s.indexOf(' const cannon=',a);
  return s.slice(a,b).replace(/\r\n/g,'\n').replace(/^ const (?:upperStep|step)=.*\btrackDistance\b.*\n(?: for\(let x=-\d+\+(?:step|upperStep);.*\n)*/m,'');
 };
 for(const name of ['drawBradley','drawAbrams'])assert.equal(hull(current,name),hull(old,name),name+' retains original v1.15 hull pixels');
});

test('the supplied WZ10 source remains byte-identical when aircraft drawing is updated',()=>{
 const source=fs.readFileSync(new URL('../assets/pacific-wz10.png',import.meta.url));
 assert.equal(crypto.createHash('sha256').update(source).digest('hex'),'336593b551a3b685847b1bf7a3794c503a68c341edaab70f9a5ccf0e9928f392');
});

test('runtime loads troop atlases and all supplied aircraft and vehicle images',async()=>{
 const oldFetch=globalThis.fetch,oldImage=globalThis.Image,requests=[],images=[];
 try{
  globalThis.fetch=async url=>{
   requests.push(String(url));
   const image=String(url).endsWith('banner-infantry.json')?'banner-infantry.png':String(url).endsWith('pacific-infantry.json')?'pacific-infantry.png':'pixel-atlas.png';
   return {ok:true,json:async()=>({image,frames:{}})};
  };
  globalThis.Image=class {set src(value){images.push(value);queueMicrotask(()=>this.onload());}};
  const assets=await loadAssets(new URL('https://example.test/game/assets/pixel-atlas.json'));
  assert.deepEqual(requests,['https://example.test/game/assets/pixel-atlas.json','https://example.test/game/assets/pacific-infantry.json','https://example.test/game/assets/banner-infantry.json']);
  assert.deepEqual(images.map(url=>new URL(url).pathname),[
   '/game/assets/pixel-atlas.png','/game/assets/monster-v175.png','/game/assets/pacific-infantry.png',
   '/game/assets/reference-vehicles/ztz100-detailed.png','/game/assets/reference-vehicles/zbl-detailed.png','/game/assets/pacific-wz10.png',
   '/game/assets/reference-vehicles/t90m-render.png','/game/assets/reference-vehicles/abrams.png','/game/assets/reference-vehicles/leopard2-detailed.png',
   '/game/assets/reference-vehicles/bmpt.png','/game/assets/reference-vehicles/bradley.png','/game/assets/reference-vehicles/cv90.png',
   '/game/assets/banner/iron.png','/game/assets/banner/hyena.png','/game/assets/banner/truck.png',
   '/game/assets/reference-aircraft/a10.png','/game/assets/reference-aircraft/f4e.png','/game/assets/reference-aircraft/su25.png',
   '/game/assets/reference-aircraft/su34.png','/game/assets/reference-aircraft/typhoon.png','/game/assets/reference-aircraft/rafale.png',
   ...['rifle','heavy','rocket','flame','pk','runner','convoy','mist'].map(name=>'/game/assets/banner/'+name+'.png'),
   '/game/assets/banner-infantry.png',
   ...['leviathan','b2','drone','c130j'].map(key=>'/game/assets/ultimate/'+key+'.png'),
  ]);
  assert.ok(assets.atlas instanceof globalThis.Image);assert.equal('vehicleSprites' in assets,false);
  assert.ok(assets.monsterAtlas instanceof globalThis.Image);
  assert.ok(assets.pacificAtlas instanceof globalThis.Image);
  assert.deepEqual(Object.keys(assets.pacificVehicleSources),['ZTZ100','ZBL','WZ10']);
  assert.ok(Object.values(assets.pacificVehicleSources).every(image=>image instanceof globalThis.Image));
  assert.equal(Object.values(assets.referenceGroundSources).length,9);
  assert.ok(Object.values(assets.referenceGroundSources).every(image=>image instanceof globalThis.Image));
  assert.deepEqual(Object.keys(assets.referenceAircraftSources),['a10','f4e','su25','su34','typhoon','rafale']);
  assert.ok(Object.values(assets.referenceAircraftSources).every(image=>image instanceof globalThis.Image));
  assert.equal(assets.bannerManifest.image,'banner-infantry.png');
  assert.ok(assets.bannerAtlas instanceof globalThis.Image);
  assert.equal(assets.pacificManifest.image,'pacific-infantry.png');
 }finally{globalThis.fetch=oldFetch;if(oldImage===undefined)delete globalThis.Image;else globalThis.Image=oldImage;}
});
