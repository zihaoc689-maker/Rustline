import test from 'node:test';
import assert from 'node:assert/strict';
import {drawFactionBradley,drawFactionTank} from '../faction-support-art.js';

const profiles=[
 [drawFactionTank,'us',[-48,-31,-14,3,20,38,55],3,'#a89164'],
 [drawFactionTank,'ru',[-42,-24,-6,13,30,49],3,'#a29a72'],
 [drawFactionTank,'eu',[-47,-30,-14,2,18,34,50],3,'#798288'],
 [drawFactionBradley,'us',[-47,-29,-11,8,27,46],8,'#e1c791'],
 [drawFactionBradley,'ru',[-43,-24,-6,12,30,49],9,'#baac84'],
 [drawFactionBradley,'eu',[-43,-28,-13,2,17,32,47],9,'#8a8e8b'],
];

function render(draw,supportFaction,direction,trackDistance,time=1,dead=false){
 const pixels=[];
 const ctx=new Proxy({
  fillRect(x,y,w,h){if(w===1&&h===1)pixels.push([this.fillStyle,x,y]);},
 },{get:(target,key)=>key in target?target[key]:()=>{}});
 const r={ctx,game:{time},clock:time,snap:Math.round,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),shadow(){},line(){},rect(){}};
 const v={team:0,supportFaction,direction,x:1000,z:400,h:0,hp:dead?0:4000,maxHp:4000,destroyed:dead,
  aimX:1000+direction*500,aimZ:400,trackDistance};
 return {appearance:draw(r,v),pixels};
}

test('every side-view wheel rolls with signed travel in either hull direction',()=>{
 for(const [draw,faction,centers,y,lip] of profiles){
  for(const direction of [-1,1]){
   for(const [travel,dx,dy,angle] of [[0,4,0,0],[30,0,4,Math.PI/2],[-30,0,-4,-Math.PI/2]]){
    const {appearance,pixels}=render(draw,faction,direction,travel);
    assert.ok(Math.abs(appearance.roadWheelAngle-angle)<1e-9,appearance.model);
    assert.equal(appearance.roadWheels,centers.length,appearance.model);
    for(const x of centers){
     assert.ok(pixels.some(([paint,px,py])=>paint===lip&&px===x+dx&&py===y+dy),appearance.model);
    }
   }
  }
 }
});

test('wheel pixels hold when parked, and wrecks always use the same wheel pose',()=>{
 for(const [draw,faction] of profiles){
  const parked=render(draw,faction,1,24),later=render(draw,faction,1,24,80);
  assert.equal(later.appearance.roadWheelAngle,parked.appearance.roadWheelAngle);
  assert.deepEqual(later.pixels,parked.pixels);
  const wreck=render(draw,faction,1,24,1,true),movedWreck=render(draw,faction,1,-89,1,true);
  assert.equal(wreck.appearance.roadWheelAngle,0);
  assert.equal(movedWreck.appearance.roadWheelAngle,0);
  assert.deepEqual(movedWreck.pixels,wreck.pixels);
 }
});
