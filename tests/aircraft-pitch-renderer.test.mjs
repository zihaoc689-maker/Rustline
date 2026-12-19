import test from 'node:test';
import assert from 'node:assert/strict';
import {drawFactionA10} from '../faction-support-art.js';
import {aircraftMuzzle} from '../air-support.js';
import {REFERENCE_AIRCRAFT} from '../reference-aircraft-layout.js';

test('diving and climbing art keeps the physical nose and rocket launches aligned for both approach directions',()=>{
 for(const [model,supportFaction] of [['a10','us'],['su25','ru']])for(const direction of [1,-1])for(const pitch of [-.35,0,.3]){
  let translation,matrix;
  const context=new Proxy({translate:(...v)=>translation=v,transform:(...v)=>matrix=v},{get:(o,k)=>o[k]||(()=>{})});
  const project=(x,z,h=0)=>({x,y:z*.68-h,scale:1});
  const plane={id:'air',x:1000,z:500,h:260,direction,pitch,visible:true,team:direction===1?0:1,model,supportFaction};
  const assets={referenceAircraftSources:{[model]:{width:1800,height:920}}};
  drawFactionA10({ctx:context,project,game:{time:1.2},assets},plane);
  const {origin,mounts}=REFERENCE_AIRCRAFT[model];
  for(const [kind,index,source] of [['cannon',0,mounts.cannon],...mounts.rockets.map((point,i)=>['rocket',i,point])]){
   const localX=source.x-origin.x,localY=source.y-origin.y;
   const muzzle=aircraftMuzzle(plane,kind,index),actual=project(muzzle.x,muzzle.z,muzzle.h),[a,b,c,d,e,f]=matrix;
   const rendered={x:translation[0]+a*localX+c*localY+e,y:translation[1]+b*localX+d*localY+f};
   assert.ok(Math.hypot(actual.x-rendered.x,actual.y-rendered.y)<1e-8,`${model}/${direction}/${pitch}/${kind}: launch follows rendered mount`);
   assert.ok((muzzle.x-plane.x)*direction>0);
   const level=aircraftMuzzle({...plane,pitch:0},kind,index);
   if(pitch>0)assert.ok(muzzle.h<level.h,'diving nose points down');
   if(pitch<0)assert.ok(muzzle.h>level.h,'climbing nose points up');
  }
 }
});
