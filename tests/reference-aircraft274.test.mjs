import assert from 'node:assert/strict';
import test from 'node:test';
import {drawFactionA10,drawFactionIncendiaryPlane} from '../faction-support-art.js';
import {REFERENCE_AIRCRAFT} from '../reference-aircraft-layout.js';

const aircraft=[
 ['a10','us',drawFactionA10,284/1627],['f4e','us',drawFactionIncendiaryPlane,346/1530],
 ['su25','ru',drawFactionA10,306/1584],['su34','ru',drawFactionIncendiaryPlane,374/1660],
 ['typhoon','eu',drawFactionA10,280/1691],['rafale','eu',drawFactionIncendiaryPlane,356/1617],
];

test('Su-25 scales up by 10 percent and all six jets retain registered flames and wingtips',()=>{
 const referenceAircraftSources=Object.fromEntries(aircraft.map(([model])=>[model,{width:1774,height:887}]));
 const scale=.83;
 for(const [model,supportFaction,draw,baselineScale] of aircraft)for(const direction of [1,-1]){
  const source=referenceAircraftSources[model],profile=REFERENCE_AIRCRAFT[model];
  const calls=[],ctx={save(){},restore(){},translate(...args){calls.push(['translate',...args]);},
   transform(...args){calls.push(['transform',...args]);},drawImage(...args){calls.push(['image',...args]);},
   fillRect(...args){calls.push(['paint',this.fillStyle,...args]);}};
  const project=(x,z,h)=>({x:.83*x+14,y:.68*z-h*scale+6,scale});
  const r={ctx,assets:{referenceAircraftSources},width:1600,height:900,game:{time:2.4},project};
  const plane={x:910,z:730,h:290,visible:true,pitch:.31,index:1,direction,supportFaction};
  const paint=draw(r,plane),center=project(plane.x,plane.z,plane.h),k=scale*profile.scale;
  assert.equal(paint.originalAsset,true);
  assert.equal(paint.direction,direction);
  const sizeFromOriginal={a10:1.452,su25:1.452,rafale:1.254,typhoon:1.5972}[model]??1.32;
  assert.ok(Math.abs(profile.scale/baselineScale-sizeFromOriginal)<1e-10);
  assert.deepEqual(calls[0],['translate',center.x,center.y]);
  const matrix=[-direction*k*Math.cos(plane.pitch),-k*Math.sin(plane.pitch),0,k,0,0];
  assert.deepEqual(calls[1],['transform',...matrix]);
  assert.deepEqual(calls.at(-1),['image',source,-profile.origin.x,-profile.origin.y]);
  assert.equal(ctx.imageSmoothingEnabled,false);
  const blue=calls.filter(call=>call[0]==='paint'&&call[1]==='#408ef8');
  assert.equal(paint.blueFlames,['a10','su25'].includes(model)?0:profile.exhausts.length);
  assert.equal(blue.length,paint.blueFlames);
  for(const [i,call] of blue.entries()){
   assert.equal(call[2],profile.exhausts[i].x-profile.origin.x);
   assert.ok(Math.abs(call[3]+call[5]/2-(profile.exhausts[i].y-profile.origin.y))<1e-8);
  }
  for(const [points,anchors] of [[profile.exhausts,paint.exhaustAnchors],[profile.wingtips,paint.wingtipAnchors]]){
   for(const [i,point] of points.entries()){
    const dx=point.x-profile.origin.x,dy=point.y-profile.origin.y,anchor=anchors[i];
    assert.ok(Math.abs(anchor.x-(center.x+matrix[0]*dx))<1e-8);
    assert.ok(Math.abs(anchor.y-(center.y+matrix[1]*dx+matrix[3]*dy))<1e-8);
   }
  }
  const flashAt=(shot,point)=>{
   calls.length=0;
   draw(r,{...plane,...shot});
   const flashes=calls.filter(call=>call[0]==='paint'&&call[1]==='#d68d47');
   assert.equal(flashes.length,1);
   const [, ,left,top,width,height]=flashes[0];
   assert.ok(Math.abs(left+width-(point.x-profile.origin.x))<1e-8);
   assert.ok(Math.abs(top+height/2-(point.y-profile.origin.y))<1e-8);
  };
  if(profile.mounts.cannon)flashAt({lastCannonShotAt:r.game.time},profile.mounts.cannon);
  for(const [i,point] of (profile.mounts.rockets??[]).entries()){
   flashAt({lastRocketShotAt:r.game.time,rocketShots:i+1},point);
  }
  calls.length=0;
  assert.equal(draw(r,{...plane,visible:false}),null);
  assert.deepEqual(calls,[]);
 }
});
