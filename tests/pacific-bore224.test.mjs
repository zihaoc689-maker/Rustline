import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {deployPendingSupport} from '../tactical-support.js';
import {slewVehicleAim} from '../vehicle-aim.js';
import {abramsGunPose,drawVehicleMuzzle,projectileProjection,vehicleGunPose} from '../vehicle-art.js';

const scene=()=>{
 const g=new Game({mode:'ArmorConflict',leftFaction:'Pacific',rightFaction:'US',seed:224});
 Object.assign(g,{covers:[],units:[],vehicles:[],supports:[]});
 g.random=()=>.5;
 g.state.paused=false;g.state.support.points[0]=2000;
 const x=1500,z=g.depth/2;
 assert.ok(g.requestSupport(0,'armor',{x,z}).ok);
 assert.ok(g.requestSupport(0,'tank',{x,z}).ok);
 g.state.time=Math.max(...g.state.support.pending.map(row=>row.readyAt));
 deployPendingSupport(g);
 const tank=g.units.find(u=>u.kind==='tank'),car=g.supports.find(u=>u.kind==='armor');
 for(const u of [tank,car]){
  Object.assign(u,{x,z});
  Object.assign(u.cannon,{x,z});
 }
 return {g,tank,car};
};

const project=(x,z,h=0)=>{
 const scale=.7+z/8000;
 return {x:290+(x-1200)*scale,y:180+z*.42-h*scale,scale};
};
const almost=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,[actual,expected].join(' vs '));

test('both Pacific cannons launch from the physical bore at either elevation limit and facing',()=>{
 const {g,tank,car}=scene(),renderer={project,game:g,snap:Math.round};
 for(const [vehicle,pose,count] of [[tank,abramsGunPose,1],[car,vehicleGunPose,1]]){
  for(const facing of [-1,1])for(const depth of [-1800,1800]){
   const cannon=vehicle.cannon;
   const target={x:vehicle.x+440*facing,z:vehicle.z+depth};
   const aim=slewVehicleAim(cannon,target,1);
   const gun=pose(renderer,vehicle);
   Object.assign(cannon,{cooldown:0,shotSpread:null});
   g.bullets=[];
   assert.ok(g.fire(cannon,aim));
   assert.equal(g.bullets.length,count);
   if(vehicle===car)assert.ok(g.bullets[0].canisterShell);
   assert.equal(gun.facing,facing);
   assert.ok(Math.abs(gun.muzzle.y-gun.boreScreenOrigin.y)>1);
   for(const b of g.bullets){
    assert.equal(b.tankBore.sharedPacific,true);
    assert.equal(b.muzzleClipped,false);
    for(const [field,axis] of [['originX','x'],['originZ','z'],['startH','h']])almost(b[field],gun.worldMuzzle[axis]);
    const painted=projectileProjection(renderer,b)(b.tankBore.origin);
    almost(painted.x,gun.muzzle.x);
    almost(painted.y,gun.muzzle.y);
   }
   const shot=g.bullets[0];
   const {origin}=shot.tankBore;
   const translations=[];
   renderer.ctx={save(){},restore(){},rotate(){},scale(){},fillRect(){},translate:(x,y)=>translations.push([x,y])};
   drawVehicleMuzzle(renderer,{...origin,weapon:shot.weapon,type:'cannonMuzzle',tankBore:shot.tankBore},
    {x:-5000,y:-5000,originalAsset:true});
   assert.deepEqual(translations,[[Math.round(gun.muzzle.x),Math.round(gun.muzzle.y)]]);
   // A swing to the other side cannot tug the already airborne shell back to the hull.
   slewVehicleAim(cannon,{x:vehicle.x-440*facing,z:vehicle.z-depth},1);
   const pinned=projectileProjection(renderer,shot)(origin);
   almost(pinned.x,gun.muzzle.x);
   almost(pinned.y,gun.muzzle.y);
  }
 }
});

test('Pacific app guns still cannot spawn shells through terrain between the vehicle and its muzzle',()=>{
 const {g,tank,car}=scene();
 for(const vehicle of [tank,car]){
  g.bullets=[];
  g.covers=[{id:5000,team:-1,terrainSolid:true,x:vehicle.x+118,z:vehicle.z,w:20,d:130,h:300}];
  const actor=vehicle.cannon,aim=slewVehicleAim(actor,{x:vehicle.x+600,z:vehicle.z},1);
  actor.cooldown=0;
  assert.ok(g.fire(actor,aim));
  assert.ok(g.bullets.every(b=>b.tankBore.sharedPacific&&b.muzzleClipped&&b.originX<g.covers[0].x-10));
 }
});
