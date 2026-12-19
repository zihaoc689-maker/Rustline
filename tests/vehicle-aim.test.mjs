import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {drawBradley,drawAbrams,vehicleGunPose,abramsGunPose} from '../vehicle-art.js';
import {VEHICLE_AIM_RULES as A,VEHICLE_TRAVERSE_SPEEDS as S,constrainedVehicleAim,vehicleAimWithinArc,constrainedVehicleFiringAngle} from '../vehicle-aim.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const angle=(dx,dz)=>Math.atan2(dz*A.DEPTH_SCALE,Math.abs(dx))*180/Math.PI;
const elevationChange=(from,to)=>Math.abs(to-from)*180/Math.PI;
function game(){const g=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1191});g.units=[];g.covers=[];g.vehicles=[];g.bullets=[];g.events=[];g.effects=[];g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;return g;}
function render(){
 const groups=[],stack=[],ctx=new Proxy({save(){stack.push([]);},restore(){const calls=stack.pop();groups.push(calls);}}, {get:(o,k)=>k in o?o[k]:(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),k);stack.at(-1)?.push([k,...args]);},set:()=>true});
 const r={ctx,game:{time:10},clock:10,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),snap:Math.round,shadow(){},line(){},rect(){}};return {r,groups};
}

test('main gun limits stop both mirror directions at their canonical 2.5D boundaries',()=>{
 assert.deepEqual(A.tank,{UP:20,DOWN:10});assert.deepEqual(A.bradley,{UP:45,DOWN:25});assert.deepEqual(A.bmpt,{UP:30,DOWN:15});
 assert.ok(Object.isFrozen(A)&&Object.isFrozen(A.tank)&&Object.isFrozen(A.bradley)&&Object.isFrozen(A.bmpt));
 for(const kind of ['tank','bradley','bmpt'])for(const facing of [1,-1])for(const up of [true,false]){
  const actor={x:1500,z:570,facing},target={x:1500+facing,z:570+(up?-10000:10000)},aim=constrainedVehicleAim(actor,target,kind);
  near(angle(aim.dx,aim.dz),up?-A[kind].UP:A[kind].DOWN);assert.equal(aim.facing,facing);assert.equal(aim.limited,true);
  near(Math.hypot(aim.x-actor.x,aim.z-actor.z),Math.hypot(target.x-actor.x,target.z-actor.z));
  assert.equal(vehicleAimWithinArc(actor,target,kind),false);
  const inside={x:1500+facing*700,z:570+(up?-50:50)},unchanged=constrainedVehicleAim(actor,inside,kind);assert.equal(unchanged.limited,false);assert.equal(unchanged.x,inside.x);assert.equal(unchanged.z,inside.z);
 }
});

test('vertical, zero-distance and crossing aims stay finite without rotating the turret through intermediate directions',()=>{
 for(const kind of ['tank','bradley','bmpt'])for(const facing of [1,-1]){
  const actor={x:100,z:100,facing};
  for(const dz of [-1000,0,1000]){const a=constrainedVehicleAim(actor,{x:100,z:100+dz},kind);assert.equal(a.facing,facing);assert.ok([a.dx,a.dz,a.x,a.z,a.angle].every(Number.isFinite));}
  assert.equal(constrainedVehicleAim(actor,{x:99.999,z:50},kind).facing,-1);assert.equal(constrainedVehicleAim(actor,{x:100.001,z:50},kind).facing,1);
 }
});

test('level turrets keep identical pixel armor and optics while only the barrel pitch and recoil change',()=>{
 for(const [draw,hp]of [[drawBradley,2200],[drawAbrams,4000]])for(const facing of [1,-1]){
  const {r,groups}=render(),v={x:1500,z:570,direction:facing,team:0,hp,maxHp:hp,aimX:1500+facing*700,aimZ:500,cannonAimX:1500+facing*700,cannonAimZ:500};
  const before=draw(r,v),body=groups[0],turret=groups[1];assert.ok(!turret.some(c=>c[0]==='rotate'));assert.deepEqual(before.turret,{facing,angle:0,recoil:0});
  groups.length=0;v.aimZ=v.cannonAimZ=900;v.lastCannonShotAt=10;const after=draw(r,v);
  assert.deepEqual(groups[0],body);assert.deepEqual(groups[1],turret);assert.deepEqual(after.turret,before.turret);assert.notEqual(after.cannon.aimAngle,before.cannon.aimAngle);assert.ok(after.cannon.recoil>0);
  assert.ok(groups[2].some(c=>c[0]==='rotate'),'the separate barrel group pivots');
 }
});

test('physical cannon and coaxial firing use the same clamped axis as the rendered barrels',()=>{
 for(const facing of [1,-1])for(const z of [-5000,5000]){
  const g=game(),tank=g.spawnUnit(facing<0?1:0,{kind:'tank',x:1800,z:570});tank.player=true;tank.deploymentComplete=true;
  for(let i=0;i<20;i++)updateTank(g,tank,1/60,{aim:{x:1800+facing,z}});
  updateTank(g,tank,1/60,{fire:true,aim:{x:1800+facing,z}});
  assert.equal(tank.cannonShots,1);assert.equal(tank.coaxShots,1);assert.equal(tank.aimLimited,true);
  const {r}=render();for(const slot of ['cannon','coax']){
   const a=tank[slot],b=g.bullets.find(b=>b.weapon===a.weapon),p=abramsGunPose(r,tank,slot),axis=constrainedVehicleAim(a,{x:a.aimX,z:a.aimZ});
   near(b.dx,p.dx);near(b.dz,p.dz);near(b.x,p.worldMuzzle.x);near(b.z,p.worldMuzzle.z);near(b.h,p.worldMuzzle.h);near(angle(b.dx,b.dz),z<570?-20:10);
   near(axis.dx,p.dx);near(axis.dz,p.dz);
  }
  const c=g.bullets.find(b=>b.weapon==='AbramsCannon'),m=g.bullets.find(b=>b.weapon==='AbramsCoax');near(c.dx,m.dx);near(c.dz,m.dz);
 }
});

test('BMPT renderer respects its own limits when a pose has no stored heading',()=>{
 const {r}=render(),x=1500,z=570;
 for(const facing of [1,-1])for(const up of [true,false]){
  const v={x,z,direction:facing,supportFaction:'ru',cannon:{x,z,aimX:x+facing,aimZ:z+(up?-10000:10000)}};
  const pose=vehicleGunPose(r,v);
  near(angle(pose.dx,pose.dz),up?-A.bmpt.UP:A.bmpt.DOWN);
  assert.equal(pose.facing,facing);assert.equal(pose.limited,true);
 }
});

test('mouse aim mirrors immediately through cooldown and stays independent of backing up',()=>{
 const g=game(),tank=g.spawnUnit(0,{kind:'tank',x:1800,z:570});tank.player=true;tank.deploymentComplete=true;tank.cannon.cooldown=tank.coax.cooldown=5;
 updateTank(g,tank,.1,{moveX:-1,aim:{x:2500,z:300}});const first=constrainedVehicleAim(tank.cannon,{x:tank.cannon.aimX,z:tank.cannon.aimZ});
 assert.ok(tank.x<1800);assert.equal(tank.direction,-1);assert.equal(first.facing,1);assert.equal(tank.cannonShots,0);
 const elevation=tank.cannon.aimAngle,input={moveX:-1,aim:{x:700,z:900}};
 updateTank(g,tank,0,input);
 const {r}=render(),mirrored=abramsGunPose(r,tank);
 assert.equal(tank.facing,-1);near(tank.cannon.aimAngle,elevation);near(mirrored.dx,-first.dx);near(mirrored.dz,first.dz);
 assert.equal(tank.coax.aimHeading,tank.cannon.aimHeading);assert.equal(tank.cannonShots,0);
 updateTank(g,tank,.1,input);near(elevationChange(elevation,tank.cannon.aimAngle),S.AbramsCannon*.1);
 for(let i=0;i<4;i++)updateTank(g,tank,.1,input);
 assert.equal(tank.facing,-1);assert.equal(tank.direction,-1);assert.equal(tank.cannonShots,0);assert.ok(tank.cannon.aimAngle>0);
});

test('AI main guns prefer reachable targets and a tank roof gun can engage outside the main arc',()=>{
 const g=game(),tank=g.spawnUnit(0,{kind:'tank',x:1800,z:570});tank.deploymentComplete=true;
 const outside=g.spawnUnit(1,{x:1810,z:1000}),reachable=g.spawnUnit(1,{x:2500,z:570});updateTank(g,tank,.1);
 assert.equal(tank.remoteShots,0);updateTank(g,tank,.5);
 const cannon=infantryFiringPoint(g,tank.cannon,reachable)??reachable,roof=infantryFiringPoint(g,tank.remote,outside)??outside;
 near(tank.cannon.aimX,cannon.x);near(tank.cannon.aimZ,cannon.z);near(tank.remote.aimX,roof.x);near(tank.remote.aimZ,roof.z);
 reachable.hp=0;reachable.state='death';tank.cannon.cooldown=0;tank.remote.cooldown=0;const n=tank.cannonShots;updateTank(g,tank,.1);assert.equal(tank.cannonShots,n);assert.ok(tank.remoteShots>1);
 const h=game();h.state.support.points[0]=1000;h.requestSupport(0,'armor',{x:1950,z:570});const car=h.supports[0];Object.assign(car,{x:car.centerX,phase:'roaming',deploymentComplete:true,roamPlan:{path:[],replanAt:Infinity}});
 const high=h.spawnUnit(1,{x:car.x+10,z:1000}),far=h.spawnUnit(1,{x:car.x+700,z:570});h.state.time+=.5;updateTacticalSupport(h,.5);
 assert.equal(car.cannonTargetId,far.id);assert.notEqual(car.cannonTargetId,high.id);assert.equal(car.cannonShots,1);assert.equal(car.mgShots,0);
 const {r}=render(),pose=vehicleGunPose(r,car);near(pose.dx,h.bullets.find(b=>b.weapon==='BradleyCannon').dx);near(pose.dz,h.bullets.find(b=>b.weapon==='BradleyCannon').dz);
});

test('all vehicle barrels switch sides immediately, bound elevation, and fire along the rendered axes',()=>{
 const dt=1/60,{r}=render(),g=game(),tank=g.spawnUnit(0,{kind:'tank',x:1800,z:570});tank.player=true;tank.deploymentComplete=true;
 const enemy=g.spawnUnit(1,{x:1100,z:680});
 const h=game();h.state.support.points[0]=160;h.requestSupport(0,'armor',{x:1700,z:570});
 const car=h.supports[0];Object.assign(car,{x:1800,phase:'roaming',deploymentComplete:true,roamPlan:{path:[],replanAt:Infinity}});h.spawnUnit(1,{x:1100,z:680});
 const mounts=[[tank.cannon,tank,'cannon',abramsGunPose,g],[tank.coax,tank,'coax',abramsGunPose,g],[tank.remote,tank,'remote',abramsGunPose,g],[car.cannon,car,'cannon',vehicleGunPose,h]];
 const fired=new Set();
 for(let i=0;i<30;i++){
  const prior=mounts.map(([a])=>a.aimAngle??0);g.bullets=[];h.bullets=[];
  updateTank(g,tank,dt,{fire:true,aim:enemy});updateTacticalSupport(h,dt);
  assert.equal(tank.cannon.aimHeading,tank.coax.aimHeading);
  for(const [j,[actor,v,slot,poseFor,game]]of mounts.entries()){
   const turned=elevationChange(prior[j],actor.aimAngle),pose=poseFor(r,v,slot),shot=game.bullets.find(p=>p.weapon===actor.weapon);
   assert.equal(pose.facing,-1,actor.weapon);assert.equal(pose.fireable,true,actor.weapon);
   assert.ok(turned<=S[actor.weapon]*dt+1e-8,actor.weapon);
   if(i===0){near(turned,S[actor.weapon]*dt);assert.equal(pose.slewing,true);}
   if(shot){fired.add(actor.weapon);near(shot.dx,pose.dx);near(shot.dz,pose.dz);near(shot.x,pose.worldMuzzle.x);near(shot.z,pose.worldMuzzle.z);}
  }
 }
 assert.equal(fired.size,mounts.length);assert.ok(mounts.every(([actor])=>actor.facing===-1&&actor.aimAligned));
});

test('main-gun spread respects each physical limit while roof guns and infantry keep their independent full aim',()=>{
 for(const [weapon,kind]of [['BradleyCannon','bradley'],['BMPTAutocannon','bmpt'],['AbramsCannon','tank'],['AbramsCoax','tank']])for(const facing of [1,-1])for(const up of [true,false]){
  const actor={weapon,x:100,z:100,facing},raw=Math.atan2(up?-100:100,facing*.01),a=constrainedVehicleFiringAngle(actor,raw);
  near(angle(Math.cos(a),Math.sin(a)),up?-A[kind].UP:A[kind].DOWN);
 }
 for(const weapon of ['AK','BradleyHMG','AbramsRemote'])for(const raw of [-2,-1,0,1,2])assert.equal(constrainedVehicleFiringAngle({weapon,x:0,z:0},raw),raw);
});

test('actual main and coaxial projectiles stay at the stop even when random spread pushes outward',()=>{
 for(const [weapon,kind]of [['BradleyCannon','bradley'],['BMPTAutocannon','bmpt'],['AbramsCannon','tank'],['AbramsCoax','tank']])for(const facing of [1,-1])for(const up of [true,false]){
  const g=game(),actor={id:'limit',team:0,x:1800,z:570,h:0,hp:1,maxHp:1,state:'idle',kind:'human',faction:'Normal',weapon,ammo:100,magSize:100,cooldown:0,muzzleForward:100,muzzleHeight:66,facing};
  // The positive/negative world-angle side reverses when aiming left.
  g.random=()=>up===(facing===1)?0:1;
  const target=constrainedVehicleAim(actor,{x:1800+facing,z:up?-10000:10000},kind);assert.equal(g.fire(actor,target),true);
  const bullet=g.bullets[0];near(angle(bullet.dx,bullet.dz),up?-A[kind].UP:A[kind].DOWN);
 }
});
