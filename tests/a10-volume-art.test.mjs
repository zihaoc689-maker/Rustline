import test from 'node:test';
import assert from 'node:assert/strict';
import {drawA10} from '../aircraft-art.js';
import {aircraftMuzzle} from '../air-support.js';

function render(overrides={}){
 const faces=[],rects=[],outlines=[];let path=[];
 const context=new Proxy({beginPath(){path=[];},moveTo(x,y){path.push([x,y]);},lineTo(x,y){path.push([x,y]);},fill(){faces.push({color:this.fillStyle,points:path});},
  fillRect(...args){rects.push({color:this.fillStyle,args});},stroke(){outlines.push({color:this.strokeStyle,points:path});}},{get:(o,k)=>k in o?o[k]:()=>{}});
 const plane={id:'volume',team:0,index:0,direction:1,x:1000,z:570,h:260,visible:true,pitch:0,...overrides};
 const art=drawA10({ctx:context,clock:3,game:{time:3},project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),snap:Math.round},plane);
 return {faces,rects,outlines,art,plane};
}

test('the aircraft has separate raised nacelle, tail and skin faces in both dive directions',()=>{
 for(const direction of [1,-1])for(const pitch of [-.54,0,.37]){
  const {faces,rects,outlines,art,plane}=render({direction,pitch,team:direction===1?0:1});
  assert.equal(art.volumetric,true);assert.ok(art.surfaceFaces>25);assert.ok(art.nacelleFaces>=6);assert.ok(art.tailFaces>=6);assert.equal(art.raisedCanopy,true);assert.ok(art.wingThickness>0);
  assert.equal(faces.length,art.surfaceFaces);
  for(const color of ['#b7cbbd','#78938f','#3d5c60'])assert.ok(faces.filter(face=>face.color===color).length>=2,'each engine has a lit crown, mid side and dark lower face');
  assert.ok(faces.some(face=>face.color==='#3c5b60'),'vertical fins expose a dark trailing side');
  assert.ok(faces.every(face=>face.points.length>=3&&face.points.flat().every(Number.isFinite)));
  assert.ok(outlines.length>=5&&outlines.every(face=>face.color==='#101a1b'));
  assert.ok(rects.length>150);assert.deepEqual(art.nose,aircraftMuzzle(plane));assert.deepEqual(art.rocketMounts,[aircraftMuzzle(plane,'rocket',0),aircraftMuzzle(plane,'rocket',1)]);
 }
});

test('the alternating rocket flash follows only the actual left or right launch pod',()=>{
 for(const [rocketShots,center]of [[1,-34],[2,34],[11,-34],[12,34]]){
  const {rects}=render({rocketShots,lastRocketShotAt:3});
  const flashes=rects.filter(rect=>rect.color==='#e9ac60');assert.equal(flashes.length,1);
  assert.equal(flashes[0].args[0],24);assert.equal(flashes[0].args[1]+flashes[0].args[3]/2,center);
 }
 assert.equal(render({rocketShots:1,lastRocketShotAt:2.8}).rects.filter(rect=>rect.color==='#e9ac60').length,0);
});
