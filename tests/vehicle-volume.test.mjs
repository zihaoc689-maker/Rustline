import test from 'node:test';
import assert from 'node:assert/strict';
import {drawBradley,drawAbrams} from '../vehicle-art.js';

function fixture(){
 const calls=[],styles=[],ctx=new Proxy({},{get:(_,key)=>(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),key);calls.push([key,...args]);},set:(_,key,value)=>{styles.push([key,value]);return true;}});
 const r={ctx,game:{time:10},clock:10,project:(x,z,h=0)=>({x,y:z*.68-h,scale:.8}),snap:Math.round,shadow(){},line(){},rect(){}};return {r,calls,styles};
}
const specimens=[[drawBradley,2200,6,'#b8a377'],[drawAbrams,4000,7,'#bbaa7d']];
const hullCalls=calls=>calls.slice(0,calls.findIndex(c=>c[0]==='restore')+1);

test('restored v1.15 vehicle hulls use fixed-scale pixel geometry with six and seven road wheels',()=>{
 for(const [draw,hp,wheels]of specimens)for(const direction of [1,-1]){
  const {r,calls}=fixture(),result=draw(r,{x:1400,z:570,direction,team:direction===1?0:1,hp,maxHp:hp,state:'idle'});
  assert.equal(result.roadWheels,wheels);assert.equal(result.damageState,'healthy');
  assert.equal(calls.filter(c=>c[0]==='drawImage').length,0);
  assert.ok(calls.filter(c=>c[0]==='fillRect').length>200);
  assert.deepEqual(calls.find(c=>c[0]==='scale'),['scale',direction*.8*2.4,.8*2.4]);
 }
});

test('restored hull dimensions stay fixed while independent turrets reverse around their physical pivots',()=>{
 for(const [draw,hp]of specimens){
  const {r,calls}=fixture(),v={x:1400,z:570,direction:1,team:0,hp,maxHp:hp,cannonAimX:2200,cannonAimZ:700,mgAimX:500,mgAimZ:400,aimX:2200,aimZ:700};
  const a=draw(r,v),body=hullCalls(calls);calls.length=0;Object.assign(v,{cannonAimX:500,cannonAimZ:300,mgAimX:2300,mgAimZ:900,aimX:500,aimZ:300});const b=draw(r,v);
  assert.deepEqual(hullCalls(calls),body);assert.notDeepEqual(a.cannon.worldMuzzle,b.cannon.worldMuzzle);assert.deepEqual(a.cannon.pivot,b.cannon.pivot);assert.notEqual(a.cannon.facing,b.cannon.facing);assert.equal(a.roadWheels,b.roadWheels);
 }
});

test('restored wrecks use charred pixel geometry while preserving wheel count and all physical muzzles',()=>{
 for(const [draw,hp,wheels,sand]of specimens){
  const {r,calls,styles}=fixture(),v={x:1400,z:570,direction:-1,team:1,hp,maxHp:hp,aimX:800,aimZ:570},live=draw(r,v);assert.ok(styles.some(([key,value])=>key==='fillStyle'&&value===sand));
  styles.length=0;v.hp=0;v.destroyed=true;v.state='death';const dead=draw(r,v);
  assert.equal(dead.damageState,'destroyed');assert.equal(dead.roadWheels,wheels);assert.equal(dead.healthFraction,0);assert.ok(!styles.some(([key,value])=>key==='fillStyle'&&value===sand));assert.equal(calls.filter(c=>c[0]==='drawImage').length,0);
  for(const slot of ['cannon','mg','coax','remote'])if(live[slot])assert.deepEqual(dead[slot].worldMuzzle,live[slot].worldMuzzle);
 }
});
