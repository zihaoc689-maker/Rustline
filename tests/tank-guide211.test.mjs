import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {updateTank} from '../tank-support.js';
import {VEHICLE_AIM_RULES} from '../vehicle-aim.js';
import {bulletHeightAt} from '../ballistics.js';
import {projectileProjection} from '../vehicle-art.js';

function fixture(faction){
 const game=new Game({mode:'ArmorConflict',leftFaction:faction,rightFaction:'US',playerTeam:0,seed:211});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
 const tank=game.spawnUnit(0,{kind:'tank',x:game.width/2,z:game.depth/2});
 const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
 const canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,game,{frames:{},atlas:{}});
 const pointers=[];
 r.line=(from,to,color)=>{if(color==='#f3a4a64e')pointers.push({from,to});};
 game.control(tank);
 return {r,game,tank,pointers};
}

function signedOffset(a,b,p){
 const dx=b.x-a.x,dy=b.y-a.y;
 return (dx*(p.y-a.y)-dy*(p.x-a.x))/Math.hypot(dx,dy);
}

for(const faction of ['US','Europe','Russia'])test(faction+' main and coaxial guides extend the painted tube at both elevation stops',()=>{
 const {r,tank,game,pointers}=fixture(faction);
 for(const direction of [-1,1])for(const pitch of [-1,1])for(const view of [.6,1.35]){
  r.camera.x=game.width/2-direction*220;
  r.camera.z=game.depth/2+pitch*270;
  r.camera.zoom=view;r.resize();
  r.armorMuzzles.clear();
  const aim={x:tank.x+direction*400,z:tank.z+pitch*900};
  r.pointer={x:r.width/2,y:r.height/2};
  r.aimWorldAt=()=>aim;
  updateTank(game,tank,1,{aim});
  const shape=r.abramsTank(tank),{root,muzzle}=shape.mainBarrel;
  assert.equal(shape.cannon.facing,direction);
  assert.equal(shape.cannon.limited,true);
  assert.ok(Math.abs(shape.cannon.elevationDegrees-(pitch<0?VEHICLE_AIM_RULES.tank.UP:-VEHICLE_AIM_RULES.tank.DOWN))<1e-7);
  const sight=r.aimIndicator(),{lines}=sight;
  assert.deepEqual(lines.map(l=>l.weapon),['AbramsCannon','AbramsCoax']);
  assert.deepEqual({x:sight.x,y:sight.y},r.pointer);
  pointers.length=0;r.cursor();
  assert.deepEqual(pointers,lines.map(l=>({from:l.screenFrom,to:l.screenTo})));
  for(const [i,{from,to,screenFrom,screenTo,range}] of lines.entries()){
   const rendered=(i===0?shape.mainBarrel:shape.coaxialBarrel).muzzle;
   assert.deepEqual(screenFrom,rendered);
   assert.ok(Math.abs(signedOffset(root,muzzle,screenFrom))<1e-7);
   assert.ok(Math.abs(signedOffset(root,muzzle,screenTo))<1e-7);
   assert.equal(Math.sign(screenTo.x-screenFrom.x),direction);
   assert.equal(Math.sign(screenTo.y-screenFrom.y),pitch);
   assert.ok(Math.abs(Math.hypot(to.x-from.x,to.z-from.z)-range)<1e-7);
   const a=r.project(from),b=r.project(to);
   assert.ok(Math.abs(Math.hypot(screenTo.x-screenFrom.x,screenTo.y-screenFrom.y)-Math.hypot(b.x-a.x,b.y-a.y))<1e-7);
  }
 }
});

for(const faction of ['US','Europe','Russia'])test(faction+' rounds originate on actual barrel tips, follow the clamped bore and stay on their physical flight',()=>{
 const {r,tank,game}=fixture(faction);
 for(const direction of [1,-1])for(const pitch of [1,-1]){
  const aim={x:tank.x+direction*700,z:tank.z+pitch*900};
  updateTank(game,tank,1,{aim});
  game.random=()=>.5;game.bullets=[];tank.cannon.cooldown=tank.coax.cooldown=0;
  updateTank(game,tank,0,{aim,fire:true});
  const shots=game.bullets.filter(b=>['AbramsCannon','AbramsCoax'].includes(b.weapon));
  assert.equal(shots.length,2);
  for(const zoom of [.64,1.28]){
   r.camera.x=tank.x+direction*220;r.camera.z=tank.z+pitch*140;r.camera.zoom=zoom;r.resize();
   const shape=r.abramsTank(tank);
   for(const b of shots){
    const {origin,axis,muzzle}=b.tankBore,project=projectileProjection(r,b);
    const physical=distance=>({x:origin.x+b.dx*distance,z:origin.z+b.dz*distance,h:bulletHeightAt(b,distance)});
    const painted=b.weapon==='AbramsCannon'?shape.mainBarrel.muzzle:shape.coaxialBarrel.muzzle;
    assert.deepEqual(origin,muzzle);
    assert.ok(Math.abs(b.dx-axis.dx)<1e-10&&Math.abs(b.dz-axis.dz)<1e-10);
    assert.ok(Math.hypot(project(physical(0)).x-painted.x,project(physical(0)).y-painted.y)<1e-8);
    assert.ok(Math.abs(signedOffset(shape.mainBarrel.root,shape.mainBarrel.muzzle,project(physical(35))))<1e-7);
    assert.deepEqual(project(physical(800)),r.project(physical(800)));
   }
  }
 }
});

test('spread still fans around the bore and never moves either muzzle',()=>{
 const {r,tank,game}=fixture('US'),aim={x:tank.x+1200,z:tank.z-95};
 updateTank(game,tank,1,{aim});
 const round=roll=>{
  game.random=()=>roll;game.bullets=[];tank.cannon.cooldown=tank.coax.cooldown=0;
  delete tank.cannon.shotSpread;delete tank.coax.shotSpread;
  updateTank(game,tank,0,{aim,fire:true});
  return game.bullets.filter(b=>b.tankBore);
 };
 const first=round(.01),second=round(.99),shape=r.abramsTank(tank);
 for(const [i,left] of first.entries()){
  const right=second[i];
  assert.deepEqual(left.tankBore.origin,right.tankBore.origin);
  const offset=b=>signedOffset(shape.mainBarrel.root,shape.mainBarrel.muzzle,
   projectileProjection(r,b)({x:b.originX+b.dx*35,z:b.originZ+b.dz*35,h:b.startH}));
  assert.ok(offset(left)<0&&offset(right)>0);
 }
});
