import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {groundVehicleHull,groundVehicleHitVolumes} from '../ground-vehicle-collision.js';

const newField=team=>new Game({mode:'Battle',leftFaction:team,rightFaction:team,playerTeam:-1,seed:249});
const overlaps=(box,wall)=>box.minX<wall.x+wall.w/2&&box.maxX>wall.x-wall.w/2&&box.minZ<wall.z+wall.d/2&&box.maxZ>wall.z-wall.d/2;
function armor(field,category,facing,point){
 if(category==='tank')return Object.assign(field.spawnUnit(0,{...point,kind:'tank'}),{direction:facing});
 field.state.support.points[0]=1000;
 assert.ok(field.requestSupport(0,'armor',point).ok);
 return Object.assign(field.supports[0],point,{direction:facing,deploymentComplete:true,phase:'roaming'});
}

test('each tracked and wheeled armor hull stops with its nose, tail or side clear of a building',()=>{
 for(const faction of ['US','Russia','Europe','Pacific'])for(const category of ['tank','ifv'])for(const facing of [-1,1]){
  const field=newField(faction),point={x:1700,z:field.depth/2};
  Object.assign(field,{units:[],covers:[],supports:[]});
  const vehicle=armor(field,category,facing,point),volumes=groundVehicleHitVolumes(vehicle);
  assert.equal(volumes.length,2);
  assert.ok(groundVehicleHull(vehicle).maxX-groundVehicleHull(vehicle).minX>300);
  for(const axis of ['x','z'])for(const sign of [-1,1]){
   Object.assign(vehicle,point);
   const wall={...point,[axis]:point[axis]+sign*450,id:'wall',w:110,d:110,terrainSolid:true};
   field.covers=[wall];
   field.resolveCover(vehicle,axis==='x'?sign*780:0,axis==='z'?sign*780:0);
   const hull=groundVehicleHull(vehicle),edge=axis==='x'?sign===1?hull.maxX:hull.minX:sign===1?hull.maxZ:hull.minZ;
   assert.ok(!overlaps(hull,wall),`${faction}/${category}/${facing}/${axis}/${sign}`);
   assert.ok(Math.abs(edge-(wall[axis]-sign*55)-.001*sign)<.003);
  }
 }
});

test('a tank path and an obstructed truck entrance route clear the buildings with the whole body',()=>{
 const field=newField('Pacific'),point={x:1050,z:field.depth/2};
 Object.assign(field,{units:[],covers:[],supports:[]});
 const tank=armor(field,'tank',1,point),wall={x:1700,z:point.z,w:160,d:120,id:'tank-wall',terrainSolid:true};
 field.covers=[wall];
 const route=field.route(tank,{x:2300,z:point.z});
 assert.ok(route.length>1);
 let from=point;
 for(const to of route){
  const samples=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/8);
  for(let i=0;i<=samples;i++){
   const f=i/samples,center={x:from.x+(to.x-from.x)*f,z:from.z+(to.z-from.z)*f};
   assert.ok(!overlaps(groundVehicleHull({...tank,...center}),wall));
  }
  from=to;
 }
 const inlet={x:200,z:point.z,w:70,d:232,id:'entry-wall',terrainSolid:true};
 field.covers=[inlet];
 const truck=field.dispatchVehicle(0,1),passenger=truck.cargo[0];
 assert.ok(truck.terrainRoute?.length>=3);
 for(let i=0;i<1800&&field.vehicles.includes(truck);i++){
  field.updateVehicles(1/60);
  assert.ok(!overlaps(groundVehicleHull(truck),inlet));
 }
 assert.ok(!field.vehicles.includes(truck));
 assert.equal(passenger.state,'idle');
});
