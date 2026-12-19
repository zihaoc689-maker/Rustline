import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Renderer} from '../renderer.js';

const assets=JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
function fixture(direction=1,z=570){
 const calls=[],ctx=new Proxy({},{get:(_,key)=>(...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),key);calls.push([key,...args]);},set:()=>true});
 const tank={id:70,kind:'tank',supportRole:'tank',team:direction===1?0:1,x:1300,z,h:0,hp:4000,maxHp:4000,state:'idle',direction,trackDistance:420};
 for(const [slot,forward,height,aimX,aimZ]of [['cannon',260,66,2100,z+90],['coax',150,66,2100,z+90],['remote',95,108,500,z-90]])tank[slot]={x:tank.x,z:z+(slot==='coax'?12:0),muzzleForward:forward,muzzleHeight:height,aimX,aimZ};
 const game={width:2600,depth:1140,time:10,state:{time:10,paused:false,winner:null},units:[tank],effects:[],player:tank},canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,game,{...assets,atlas:{}});r.assets={...assets,atlas:{}};r.camera.x=1300;r.camera.z=570;return {r,tank,game,calls};
}

test('Abrams has seven wheels and each of its three muzzles matches its physical actor',()=>{
 for(const direction of [1,-1])for(const z of [100,570,1040]){
  const {r,tank}=fixture(direction,z),shape=r.abramsTank(tank);assert.equal(shape.roadWheels,7);
  for(const slot of ['cannon','coax','remote']){
   const a=tank[slot],p=shape[slot],projected=r.project(p.worldMuzzle);
   if(slot==='remote'){
    assert.ok(Math.abs(Math.hypot(p.worldMuzzle.x-a.x,p.worldMuzzle.z-a.z)-a.muzzleForward)<1e-8);
    assert.deepEqual(projected,p.muzzle);
    assert.equal(p.h,a.muzzleHeight);
   }else{
    const painted=slot==='cannon'?shape.mainBarrel:shape.coaxialBarrel;
    assert.deepEqual(p.worldMuzzle,p.boreGeometry[slot]);
    assert.ok(Math.hypot(p.muzzle.x-painted.muzzle.x,p.muzzle.y-painted.muzzle.y)<1e-8);
   }
  }
  assert.equal(shape.cannon.facing,1);assert.equal(shape.coax.facing,1);assert.equal(shape.remote.facing,-1);
 }
});

test('main and coaxial guns follow the turret while the remote station can aim the other way',()=>{
 const {r,tank}=fixture();r.pointer={x:0,y:0};
 const before=r.abramsTank(tank);assert.equal(before.cannon.facing,before.coax.facing);assert.notEqual(before.cannon.facing,before.remote.facing);
 tank.remote.aimX=2200;tank.remote.aimZ=tank.z+150;const after=r.abramsTank(tank);
 assert.deepEqual(after.cannon.worldMuzzle,before.cannon.worldMuzzle);assert.deepEqual(after.coax.worldMuzzle,before.coax.worldMuzzle);assert.notDeepEqual(after.remote.worldMuzzle,before.remote.worldMuzzle);
 tank.lastCannonShotAt=10;tank.lastCoaxShotAt=0;tank.lastRemoteShotAt=0;
 assert.ok(r.abramsGunPose(tank).recoil>0);assert.equal(r.abramsGunPose(tank,'coax').recoil,0);assert.equal(r.abramsGunPose(tank,'remote').recoil,0);
 tank.lastCannonShotAt=0;tank.lastCoaxShotAt=10;tank.lastRemoteShotAt=10;
 assert.equal(r.abramsGunPose(tank).recoil,0);assert.ok(r.abramsGunPose(tank,'coax').recoil>0&&r.abramsGunPose(tank,'remote').recoil>0);
});

test('lower Abrams and Leopard 2 roof mounts keep the remote muzzle and shot effects aligned through steep and reverse aim',()=>{
 for(const [supportFaction,mountHeight] of [['us',4],['eu',11]])for(const direction of [1,-1]){
  const {r,tank,calls}=fixture(direction);
  tank.supportFaction=supportFaction;
  tank.cannon.aimX=tank.x+direction*700;
  const fixedRoot=r.abramsTank(tank).roofBarrel.root;
  for(const remoteDirection of [1,-1])for(const pitch of [1,-1]){
   tank.remote.aimX=tank.x+remoteDirection*270;
   tank.remote.aimZ=tank.z+pitch*500;
   const shape=r.abramsTank(tank),barrel=shape.roofBarrel;
   const pixelScale=shape.cannon.scale*shape.visualScale;
   assert.deepEqual(barrel.root,fixedRoot);
   assert.ok(Math.abs(barrel.seat.y-barrel.root.y-mountHeight*pixelScale)<1e-8);
   assert.ok(barrel.seatOverlap>=24);
   assert.equal(Math.sign(barrel.muzzle.x-barrel.root.x),remoteDirection);
   assert.equal(Math.sign(barrel.muzzle.y-barrel.root.y),pitch);
   assert.deepEqual(barrel.physicalMuzzle,shape.remote.muzzle);
   assert.deepEqual(r.armorMuzzles.get(tank.id).AbramsRemote,{...barrel.muzzle,angle:barrel.angle});
   const {x,z,h}=shape.remote.worldMuzzle;
   const tracerOrigin=r.project(r.shotMuzzle({sourceVehicleId:tank.id,weapon:'AbramsRemote',age:0,startH:h}));
   assert.ok(Math.hypot(tracerOrigin.x-barrel.muzzle.x,tracerOrigin.y-barrel.muzzle.y)<1e-8);
   calls.length=0;
   r.effect({type:'hmgMuzzle',weapon:'AbramsRemote',sourceId:tank.id,x,z,h});
   assert.deepEqual(calls.find(([op])=>op==='translate'),['translate',r.snap(barrel.muzzle.x),r.snap(barrel.muzzle.y)]);
  }
 }
});

test('tank drawing bypasses infantry art and exposes an enemy hover box without aim snapping',()=>{
 const {r,tank,game,calls}=fixture();r.unit(tank);assert.equal(calls.filter(c=>c[0]==='drawImage').length,0,'v1.15 tank geometry does not sample infantry or vehicle sprite images');
 const b=r.boxes.find(b=>b.unit===tank);assert.ok(b&&b.w>200&&b.h>70);
 const pointer=r.project(tank.x,tank.z,60);assert.equal(r.pickUnit(pointer.x,pointer.y),tank);
 assert.equal(r.pickUnit(pointer.x,pointer.y,{enemiesOnly:true}),null);
 game.player={team:1};
 assert.equal(r.pickUnit(pointer.x,pointer.y,{enemiesOnly:true}),tank);
 assert.deepEqual(r.aimWorldAt(pointer.x,pointer.y),r.screenToWorld(pointer.x,pointer.y,65));
});

test('the enlarged tank bounds scale with depth and include its lower near-side tread',()=>{
 for(const direction of [1,-1])for(const z of [100,570,1040]){
  const {r,tank}=fixture(direction,z),shape=r.abramsTank(tank),p=r.project(tank.x,tank.z);
  assert.ok(Math.abs(shape.visualScale-1.102*1.05)<1e-8);
  assert.deepEqual(shape.bounds,{...shape.visualBounds,unit:tank});
  assert.ok(shape.bounds.w>352*p.scale);assert.ok(shape.bounds.h>148*p.scale);
  assert.equal(r.pickUnit(p.x,p.y+12*p.scale),tank);
 }
});

test('tank tracks stay still while parked and reverse without changing the hull direction',()=>{
 for(const direction of [1,-1]){
  const {r,tank}=fixture(direction),first=r.abramsTank(tank);r.clock=50;assert.equal(r.abramsTank(tank).trackStep,first.trackStep);
  tank.trackDistance+=10;const forward=r.abramsTank(tank);assert.equal(forward.trackStep,(first.trackStep+7)%8);assert.equal(forward.upperTrackStep,(first.upperTrackStep+1)%8);
  tank.trackDistance-=20;const reverse=r.abramsTank(tank);assert.equal(reverse.trackStep,(first.trackStep+1)%8);assert.equal(reverse.upperTrackStep,(first.upperTrackStep+7)%8);assert.equal(tank.direction,direction);
 }
});

test('a destroyed tank retains its wreck silhouette without becoming a selectable soldier',()=>{
 const {r,tank,calls}=fixture();r.unit(tank);const stale=r.boxes[0];r.boxes=[];calls.length=0;tank.hp=0;tank.state='death';r.clock=3;
 const shape=r.abramsTank(tank);assert.equal(shape.roadWheels,7);assert.ok(shape.bounds.w>0&&shape.bounds.h>0);
 assert.equal(r.boxes.length,0);assert.equal(calls.filter(c=>c[0]==='drawImage').length,0);assert.ok(calls.some(c=>c[0]==='fillRect'));
 const p=r.project(tank.x,tank.z,50);assert.equal(r.pickUnit(p.x,p.y),null);r.boxes.push(stale);assert.equal(r.pickUnit(p.x,p.y),null,'a stale frame cannot select the wreck');
});
test('Abrams critical damage preserves three physical aim axes and reports the live health fraction',()=>{
 const {r,tank}=fixture(),healthy=r.abramsTank(tank);tank.hp=900;const damaged=r.abramsTank(tank);assert.equal(damaged.damageState,'critical');assert.equal(damaged.healthFraction,.225);
 for(const slot of ['cannon','coax','remote'])assert.deepEqual(damaged[slot].worldMuzzle,healthy[slot].worldMuzzle);
 tank.hp=0;tank.state='death';const wreck=r.abramsTank(tank);assert.equal(wreck.damageState,'destroyed');assert.equal(wreck.healthFraction,0);assert.equal(wreck.roadWheels,7);
});

test('tank support targeting marks a local assembly point instead of a full-depth Bradley lane',()=>{
 const {r}=fixture(),rings=[],rectangles=[];r.groundRing=(...args)=>rings.push(args);r.groundRect=(...args)=>rectangles.push(args);
 r.supportTarget={kind:'tank',team:0,x:1700,z:900,radius:75};r.targeting();
 assert.equal(rings[0][2],75);assert.ok(rectangles.some(a=>a[0]===1700&&a[1]===900&&a[2]===150&&a[3]===95));assert.ok(rectangles.every(a=>a[2]<r.game.width));
});

test('repair sparks originate at four mirrored hull seams and freeze with simulation time',()=>{
 for(const direction of [1,-1]){
  const {r,tank,game}=fixture(direction),project=r.project.bind(r),origins=[],streaks=[];
  r.project=(x,z,h)=>{
   if(typeof x==='number'&&z===tank.z&&[14,15,43,49].includes(h))origins.push(x-tank.x);
   return project(x,z,h);
  };
  const line=r.line.bind(r);r.line=(...args)=>{if(['#efa241','#ffcf7a'].includes(args[2]))streaks.push(args);return line(...args);};
  tank.hp=2400;tank.repairing=true;
  assert.ok(r.abramsTank(tank).repairIcon);
  const first=streaks.splice(0);assert.ok(first.length>=4&&first.length<=32);
  assert.deepEqual(origins.splice(0),[-152,-72,109,156].map(x=>x*direction));
  game.state.paused=true;r.clock+=50;
  assert.equal(r.abramsTank(tank).repairSparks,first.length);
  assert.deepEqual(streaks.splice(0),first);
  game.state.paused=false;game.time+=.10;
  const next=r.abramsTank(tank);assert.ok(next.repairSparks>0);assert.notDeepEqual(streaks,first);
 }
});

test('a stale repair flag cannot show welding on healed, defeated, wounded, or wrecked tanks',()=>{
 const cases=[{unit:{hp:4000}},{unit:{hp:0}},{unit:{state:'death'}},{unit:{state:'wounded'}},{unit:{destroyed:true}},
  {unit:{repairing:false}},{winner:0}];
 for(const {unit,winner} of cases){
  const {r,tank,game}=fixture();Object.assign(tank,{hp:2400,repairing:true},unit);
  game.state.winner=winner??null;
  const shape=r.abramsTank(tank);assert.equal(shape.repairSparks,0);assert.equal(shape.repairIcon,false);
 }
});

test('Leopard emergency repair welds with brighter, denser sparks during the active recovery',()=>{
 const {r,tank,game}=fixture();
 tank.supportFaction='eu';tank.hp=950;tank.leopardEmergencyRepairAt=10;
 tank.leopardEmergencyRepair={total:1000,spent:0,restored:0};
 const sparks=[];
 const line=r.line.bind(r);
 r.line=(...args)=>{if(args[2]==='#ffa542')sparks.push(args);return line(...args);};
 const started=r.abramsTank(tank);
 const initial=sparks.splice(0);
 assert.equal(started.emergencyRepairSparks,60);
 assert.equal(started.repairSparks,60);
 assert.equal(initial.length,60);
 assert.ok(started.passiveFeedback.badges.includes('leopardEmergencyRepair'));
 game.state.paused=true;r.clock+=50;
 r.abramsTank(tank);
 assert.deepEqual(sparks.splice(0),initial);
 game.state.paused=false;game.time=10.79;
 r.abramsTank(tank);
 assert.notDeepEqual(sparks.splice(0),initial);
 delete tank.leopardEmergencyRepair;
 assert.equal(r.abramsTank(tank).emergencyRepairSparks,0);
 assert.equal(sparks.length,0);
});
