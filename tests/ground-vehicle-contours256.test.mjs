import test from 'node:test';
import assert from 'node:assert/strict';
import {GROUND_ARMOR_CONTOURS} from '../ground-vehicle-contours.js';
import {GROUND_HIT_INSET,groundVehicleHitVolumes,groundVehicleHull} from '../ground-vehicle-collision.js';
import {REFERENCE_GROUND_SPRITES} from '../reference-vehicle-layout.js';
import {PACIFIC_CANNON_SPRITES} from '../vehicle-aim.js';

const sprites={...REFERENCE_GROUND_SPRITES,...PACIFIC_CANNON_SPRITES};
const highest=(points,axis)=>Math.max(...points.map(point=>point[axis]));
const near=(actual,expected,delta=1e-6)=>assert.ok(Math.abs(actual-expected)<delta,`${actual} differs from ${expected}`);

function contains(points,[x,y]){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [ax,ay]=points[i],[bx,by]=points[j];
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside;
}

test('every registered armored vehicle has a close contour with a four-unit retreat from the lower and rear armor edges',()=>{
 assert.equal(GROUND_HIT_INSET,4);
 assert.deepEqual(Object.keys(GROUND_ARMOR_CONTOURS).sort(),Object.keys(sprites).sort());
 for(const [model,{hull,turret}] of Object.entries(GROUND_ARMOR_CONTOURS)){
  const sprite=sprites[model];
  for(const axis of [0,1])near((highest(hull.raw,axis)-highest(hull.inset,axis))*sprite.scale,4,.005);
  for(const part of [hull,turret]){
   assert.ok(part.inset.length>=3,model);
   assert.ok(part.inset.every(point=>point.every(Number.isFinite)),model);
  }
 }
});

test('armor traces omit main muzzles, roof barrels, wheel centers, and exposed lower tracks',()=>{
 const pacificWheels={ZTZ100:[[500,719],[692,719],[884,719],[1072,719],[1263,719],[1449,719]],
  ZBL:[[607,751],[865,751],[1176,751],[1447,751]]};
 const pacificTrack={ZTZ100:[900,787]};
 for(const [model,{hull,turret}] of Object.entries(GROUND_ARMOR_CONTOURS)){
  const sprite=sprites[model],samples=[sprite.tip,...(sprite.wheels?.centers??pacificWheels[model]??[])];
  if(sprite.roof?.layer)samples.push(sprite.roof.tip);
  if(sprite.tread)samples.push([(sprite.tread.left+sprite.tread.right)/2,(sprite.tread.top+sprite.tread.bottom)/2]);
  if(pacificTrack[model])samples.push(pacificTrack[model]);
  for(const point of samples)assert.ok(!contains(hull.inset,point)&&!contains(turret.inset,point),`${model}: ${point}`);
 }
});

test('both armor contours mirror on their sprite anchors while movement retains its wider footprint',()=>{
 for(const [model,{hull,turret}] of Object.entries(GROUND_ARMOR_CONTOURS))for(const facing of [-1,1]){
  const sprite=sprites[model],vehicle={referenceGroundModel:model,x:1500,z:600,h:27,direction:facing,cannon:{facing:-facing}};
  const [ox,oy]=sprite.origin,scale=sprite.scale,turretFacing=-facing;
  const turn=(ox-(sprite.turretRing?.[0]??ox))*scale*(facing-turretFacing);
  const [body,upper]=groundVehicleHitVolumes(vehicle,1700),foot=groundVehicleHull(vehicle);
  for(const [part,volume,offset,side] of [[hull,body,0,facing],[turret,upper,turn,turretFacing]]){
   const converted=([x,y])=>({x:vehicle.x+offset+(ox-x)*scale*side,h:vehicle.h+(oy-y)*scale});
   assert.deepEqual(volume.contour,part.inset.map(converted));
   assert.deepEqual(volume.penetratorContour,part.penetrator.map(converted));
   assert.deepEqual(volume.projectedSide,{anchorZ:600,fieldDepth:1700});
  }
  assert.ok(foot.minH<body.minH,model);
  near(body.minZ-foot.minZ,4);
  near(foot.maxZ-body.maxZ,4);
 }
});
