import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {loadVehicleSprites,drawVehicleLayer} from '../vehicle-sprites.js';
// v1.17 production assets are retained as an archive, outside the current renderer.
const folder=new URL('../assets/vehicles/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest-v117.json',folder))),creation=JSON.parse(fs.readFileSync(new URL('creation-v117.json',folder)));

// Read alpha without editing the delivered image or requiring a native image
// package. PNG filters are reversed exactly as the browser decoder does.
function decodeAlpha(bytes){
 assert.equal(bytes.readUInt8(24),8);assert.equal(bytes.readUInt8(25),6);const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20),idat=[];let at=8;
 while(at<bytes.length){const length=bytes.readUInt32BE(at),tag=bytes.toString('ascii',at+4,at+8);if(tag==='IDAT')idat.push(bytes.subarray(at+8,at+8+length));at+=length+12;}
 const raw=inflateSync(Buffer.concat(idat)),stride=width*4,alpha=Buffer.alloc(width*height);let previous=Buffer.alloc(stride),offset=0;
 const paeth=(a,b,c)=>{const p=a+b-c,aa=Math.abs(p-a),bb=Math.abs(p-b),cc=Math.abs(p-c);return aa<=bb&&aa<=cc?a:bb<=cc?b:c;};
 for(let y=0;y<height;y++){
  const filter=raw[offset++],row=Buffer.alloc(stride);
  for(let x=0;x<stride;x++){const a=x>=4?row[x-4]:0,b=previous[x],c=x>=4?previous[x-4]:0,v=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c);row[x]=(raw[offset++]+v)&255;}
  for(let x=0;x<width;x++)alpha[y*width+x]=row[x*4+3];previous=row;
 }
 return {width,height,alpha};
}

test('the archived v1.17 reference images have separated alpha layers and match the recorded original tool outputs',()=>{
 for(const key of ['bradley','abrams']){
  const spec=manifest.vehicles[key],bytes=fs.readFileSync(new URL(spec.image,folder)),{width,height,alpha}=decodeAlpha(bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),creation.assets[key].sha256);assert.deepEqual([width,height],spec.size);
  let transparent=0,solid=0;for(const v of alpha){if(v===0)transparent++;if(v>=250)solid++;}assert.ok(transparent>width*height*.4);assert.ok(solid>width*height*.15);
  const middle=Math.floor(height/2);for(let y=middle-7;y<=middle+7;y++)assert.ok(alpha.subarray(y*width,(y+1)*width).every(v=>v<=5),'no opaque background or paint bridges the hull/turret separator');
  for(const name of ['hull','turret']){const [x,y,w,h]=spec[name].source;let count=0;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)if(alpha[yy*width+xx]>=250)count++;assert.ok(count>w*h*.45,name+' contains actual painted geometry');}
 }
});

test('measured deck and gun-axis anchors join the authored layers without flattening their aspect ratio',()=>{
 for(const [key,gunHeight]of [['bradley',74],['abrams',66]]){
  const spec=manifest.vehicles[key],h=spec.hull,t=spec.turret,s=h.worldWidth/h.source[2],ts=t.worldWidth/t.source[2];assert.equal(h.anchor[0],h.deckSource[0]);assert.ok(Math.abs((h.anchor[1]-h.deckSource[1])*s-spec.deckHeight)<1e-8);
  const turretBase=gunHeight-(t.ringSource[1]-t.anchor[1])*ts;assert.ok(Math.abs(turretBase-spec.deckHeight)<5,'the lower turret ring meets the hull deck');assert.equal(t.anchor[0],t.ringSource[0]);assert.ok(t.barrelStart>0&&t.barrelStart<100);
 }
});

test('the loader waits for both independent images, rejects wrong-size images and propagates an explicit missing-asset failure',async()=>{
 const loaded=await loadVehicleSprites(new URL('manifest-v117.json',folder),{readJSON:async()=>manifest,loadImage:async()=>({naturalWidth:1254,naturalHeight:1254})});assert.ok(loaded.bradley.image&&loaded.abrams.image);assert.notEqual(loaded.bradley.image,loaded.abrams.image);
 await assert.rejects(loadVehicleSprites(new URL('manifest-v117.json',folder),{readJSON:async()=>manifest,loadImage:async()=>({naturalWidth:32,naturalHeight:32})}),/尺寸不符/);
 await assert.rejects(loadVehicleSprites(new URL('manifest-v117.json',folder),{readJSON:async()=>manifest,loadImage:async()=>{throw new Error('载具参考素材加载失败：missing.png');}}),/素材加载失败/);
});

test('burnt atlas variants preserve transparent canvas bounds and are built once rather than filtering every frame',()=>{
 const old=globalThis.OffscreenCanvas,created=[],draws=[];
 try{
  globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;this.context={drawImage:(...args)=>draws.push({args,filter:this.context.filter})};created.push(this);}getContext(){return this.context;}};
  const spec=manifest.vehicles.abrams,image={source:'original-alpha'},sprite={...spec,image,variants:new Map([['healthy',image]])},calls=[],r={vehicleSprites:{abrams:sprite},ctx:new Proxy({},{get:(_,k)=>(...args)=>calls.push([k,...args]),set:()=>true}),project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),snap:Math.round};
  const first=drawVehicleLayer(r,'abrams','hull',{x:1000,z:570},{variant:'destroyed'}),second=drawVehicleLayer(r,'abrams','turret',{x:1000,z:570,h:66},{variant:'destroyed'});assert.equal(created.length,1);assert.equal(draws.length,1);assert.equal(draws[0].args[0],image);assert.match(draws[0].filter,/grayscale/);assert.deepEqual([created[0].width,created[0].height],spec.size);assert.equal(calls.filter(c=>c[0]==='drawImage')[0][1],created[0]);assert.equal(first.variant,second.variant);
 }finally{if(old===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=old;}
});
