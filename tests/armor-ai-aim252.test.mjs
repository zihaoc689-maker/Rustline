import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPONS} from '../arsenal.js';
import {Game} from '../engine.js';
import {groundVehicleHitVolumes} from '../ground-vehicle-collision.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {updateTank} from '../tank-support.js';

function scene(){
 const g=new Game({mode:'Battle',leftFaction:'Russia',rightFaction:'Pacific',playerTeam:-1,seed:252});
 Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],random:()=>.5});
 g.state.paused=false;
 g.state.time=8;
 const target=g.spawnUnit(1,{kind:'tank',x:1900,z:590});
 target.ztz100Defense.charges=0;
 const [hull]=groundVehicleHitVolumes(target);
 const x=(hull.minX+hull.maxX)/2,z=(hull.minZ+hull.maxZ)/2;
 const heights=hull.contour.flatMap((a,i)=>{
  const b=hull.contour[(i+1)%hull.contour.length];
  return (a.x>x)!==(b.x>x)?[a.h+(b.h-a.h)*(x-a.x)/(b.x-a.x)]:[];
 }).sort((a,b)=>a-b);
 assert.equal(heights.length,2,'center X passes through the uninterrupted armor plate');
 const h=(heights[0]+heights[1])/2;
 assert.notEqual(x,target.x,'the asymmetric source art makes the registered hull center distinct');
 assert.ok(h>=hull.minH&&h<=hull.maxH,'the requested elevation is covered by the hull');
 return {g,target,x,z,h};
}

test('AI cannon, coaxial and roof weapons share the armored center in their firing solutions',()=>{
 const {g,z,x,h}=scene(),tank=g.spawnUnit(0,{kind:'tank',x:1200,z,targetX:1200,targetZ:z});
 updateTank(g,tank,1);
 assert.deepEqual(g.bullets.map(b=>b.weapon),['AbramsCannon','AbramsCoax','AbramsRemote']);
 for(const slot of ['cannon','coax','remote']){
  assert.equal(tank[slot+'AimX'],x);
  assert.equal(tank[slot+'AimZ'],z);
 }
 assert.ok(g.bullets.every(b=>Math.abs(b.targetH-h)<1e-7));
});

test('manual tank cannon and coaxial fire keep the indicated point while the automatic roof gun centers on armor',()=>{
 const {g,target,z,x,h}=scene(),tank=g.spawnUnit(0,{kind:'tank',x:1200,z,targetX:1200,targetZ:z});
 const cursor={x:target.x+65,z};
 updateTank(g,tank,1,{aim:cursor,fire:true});
 assert.deepEqual(g.bullets.map(b=>b.weapon),['AbramsCannon','AbramsCoax','AbramsRemote']);
 assert.equal(tank.cannonAimX,cursor.x);
 assert.equal(tank.coaxAimX,cursor.x);
 assert.equal(tank.remoteAimX,x);
 assert.notEqual(g.bullets[0].targetH,h);
 assert.ok(Math.abs(g.bullets[2].targetH-h)<1e-7);
});

test('BMPT and ordinary AI infantry use the same center without suppressing weapon spread',()=>{
 const {g,target,z,x,h}=scene();
 g.state.support.points[0]=1000;
 assert.equal(g.requestSupport(0,'armor',{x:1500,z}).ok,true);
 const [bmpt]=g.supports;
 Object.assign(bmpt,{x:1200,z});
 updateTacticalSupport(g,.1);
 assert.equal(bmpt.cannonAimX,x);
 assert.equal(bmpt.cannonTargetId,target.id);
 assert.ok(Math.abs(g.bullets.at(-1).targetH-h)<1e-7);

 const u=g.spawnUnit(0,{weapon:'M7',x:1450,z});
 u.cooldown=0;
 g.random=()=>.92;
 g.fireInfantryBurst(u,target,target.x-u.x,WEAPONS[u.weapon],false);
 const round=g.bullets.at(-1);
 assert.equal(round.unitId,u.id);
 assert.ok(Math.abs(round.targetH-h)<1e-7);
 assert.equal(u.aimX,x);
 assert.equal(u.aimZ,z);
 assert.ok(round.dz>0,'ordinary weapon dispersion still modifies the centered shot');
});
