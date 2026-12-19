import test from 'node:test';
import assert from 'node:assert/strict';
import {drawIndependentMissileSmoke} from '../missile-art.js';

test('guided missile smoke links bend through every particle with matching tangents',()=>{
 for(const kind of ['rafaleMissile','wz10HeavyMissile']){
  const curves=[];
  let start;
  const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){start=[x,y];},
   bezierCurveTo(...path){curves.push({start,path});},stroke(){}};
  const renderer={ctx,pixelStep:1,project:(x,z)=>({x,y:z,scale:1}),rect(){},
   line(){assert.fail('Guided smoke must use a curved link');}};
  const particles=[[0,0],[18,2],[33,9],[43,22]].map(([x,z],i)=>({id:i,emitterId:kind+':sample',kind,
   x,z,h:0,size:12,baseAlpha:.3,sampleAge:.03*i,age:.12-.03*i,life:2,duration:2.1}));
  const {segments}=drawIndependentMissileSmoke(renderer,particles);
  assert.equal(segments,3);
  assert.equal(curves.length,3);
  for(let i=1;i<curves.length;i++){
   const {path:[,,controlX,controlY,x,y]}=curves[i-1];
   const {start:[nextX,nextY],path:[nextControlX,nextControlY]}=curves[i];
   assert.deepEqual([x,y],[nextX,nextY]);
   assert.ok(Math.abs((x-controlX)-(nextControlX-x))<1e-9);
   assert.ok(Math.abs((y-controlY)-(nextControlY-y))<1e-9);
  }
 }
});
