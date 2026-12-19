import test from 'node:test';
import assert from 'node:assert/strict';
import {drawAbrams,drawBradley} from '../vehicle-art.js';
import {drawA10,drawA10Shadow} from '../aircraft-art.js';
import {aircraftMuzzle} from '../air-support.js';
import {BMPT_AUTOCANNON_MOUNTS,VEHICLE_AIM_RULES} from '../vehicle-aim.js';
import {drawF4E,drawIncendiaryAirstrike,drawIncendiaryShadow} from '../incendiary-art.js';
import {drawFactionTank,drawFactionBradley,drawFactionA10,drawFactionA10Shadow,drawFactionIncendiaryPlane,drawFactionIncendiaryAirstrike,drawFactionIncendiaryShadow,drawFactionTransport} from '../faction-support-art.js';

function render(draw,subject){
 const calls=[];
 const ctx=new Proxy({}, {
  get:(_,name)=>(...args)=>{
   assert.ok(args.every(value=>typeof value!=='number'||Number.isFinite(value)),name);
   calls.push([name,...args]);
  },
  set:(_,name,value)=>{calls.push([name,value]);return true;},
 });
 const r={ctx,clock:4,width:1920,height:1080,game:{time:4},snap:Math.round,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),shadow(){},line(){},rect(){}};
 const value=draw(r,subject),geometry=calls.filter(([key])=>['moveTo','lineTo','fillRect','transform','scale','rotate'].includes(key));
 assert.equal(calls.filter(([key])=>key==='save').length,calls.filter(([key])=>key==='restore').length);
 return {value,geometry,calls};
}

const ground={id:20,x:1000,z:600,team:0,direction:1,hp:2200,maxHp:2200,trackDistance:-30,aimX:1600,aimZ:760};
const plane={id:30,index:0,x:1000,z:600,h:260,direction:1,team:0,pitch:.3,visible:true,active:true,lastCannonShotAt:4,lastRocketShotAt:4};

test('US aircraft share the native A-10 and F-4E art and the ground fleet keeps every weapon pose',()=>{
 for(const [variant,legacy,subject] of [[drawFactionA10,drawA10,plane],[drawFactionA10Shadow,drawA10Shadow,plane],[drawFactionIncendiaryPlane,drawF4E,plane]]){
  for(const supportFaction of ['us',undefined]){
   assert.deepEqual(render(variant,{...subject,supportFaction}),render(legacy,subject));
  }
 }
 for(const [variant,legacy,model,wheels,slots] of [
  [drawFactionBradley,drawBradley,'Bradley',6,['cannon','mg']],
  [drawFactionTank,drawAbrams,'Abrams',7,['cannon','coax','remote']],
 ]){
  const specimen=variant===drawFactionBradley?{...ground,machineGun:{}}:ground;
  const original=render(legacy,specimen),redrawn=render(variant,{...specimen,supportFaction:'us'});
  assert.deepEqual(redrawn,render(variant,specimen));
  assert.equal(redrawn.value.model,model);assert.equal(redrawn.value.roadWheels,wheels);
  assert.notDeepEqual(redrawn.geometry,original.geometry);
  for(const slot of slots)assert.deepEqual(redrawn.value[slot],original.value[slot]);
 }
 const transports=['us','ru','eu','wp'].map(supportFaction=>render(drawFactionTransport,{...ground,supportFaction}));
 assert.ok(transports.every(({value,calls})=>value&&calls.some(([name,color])=>name==='fillStyle'&&color==='#101a1b')));
 assert.equal(new Set(transports.map(({geometry})=>JSON.stringify(geometry))).size,4);
 assert.deepEqual(render(drawFactionTransport,ground),{value:false,geometry:[],calls:[]});
});

test('ground vehicles have distinct faction hulls and preserve the simulation muzzle projections',()=>{
 for(const [draw,legacy,models,slots] of [[drawFactionBradley,drawBradley,['BMPT','CV90'],['cannon','mg']],
  [drawFactionTank,drawAbrams,['T-90M','Leopard 2'],['cannon','coax','remote']]]){
  const result=[];
  for(const [i,supportFaction] of ['ru','eu'].entries()){
   for(const direction of [1,-1]){
    const spec=draw===drawFactionBradley&&supportFaction==='eu'?{...ground,machineGun:{}}:ground;
    const specimen={...spec,supportFaction,direction,aimX:1000+direction*600},scene=render(draw,specimen);
    const standard=render(legacy,specimen).value;
    assert.equal(scene.value.model,models[i]);assert.equal(scene.value.roadWheels,i===0?6:7);
    assert.equal(scene.value.healthFraction,1);assert.equal(scene.value.turret.angle,0);
    const scale=2.4*(slots.includes('coax')?1.102*1.05:.94);
    assert.ok(scene.geometry.some(([op,x,y])=>op==='scale'&&Math.abs(x-direction*scale)<1e-8&&Math.abs(y-scale)<1e-8));
    const twin=scene.value.model==='BMPT';
    if(!twin)for(const slot of slots)assert.deepEqual(scene.value[slot],standard[slot]);
    if(twin){
     assert.equal(scene.value.autocannons.length,2);
     assert.equal(scene.value.visibleCannonBarrels,1);
     assert.deepEqual(scene.value.cannon,scene.value.autocannons[0]);
     assert.notDeepEqual(scene.value.autocannons[0].worldMuzzle,scene.value.autocannons[1].worldMuzzle);
     assert.equal(scene.value.mg,undefined);
     assert.equal(scene.value.roofBarrel,undefined);
     assert.equal(scene.value.visibleMachineGunTip,undefined);
    }
    const wreck=render(draw,{...specimen,hp:0,destroyed:true}).value;
    assert.equal(wreck.damageState,'destroyed');assert.equal(wreck.healthFraction,0);
    for(const slot of twin?['cannon']:slots)assert.deepEqual(wreck[slot].worldMuzzle,scene.value[slot].worldMuzzle);
    if(direction===1)result.push(scene.geometry);
   }
  }
  assert.notDeepEqual(result[0],result[1]);
  assert.notDeepEqual(result[0],render(legacy,ground).geometry);
 }
});

test('tank models and bore lengths grow together except on the ZTZ100',()=>{
 const previousFactor=1.102;
 for(const [supportFaction,mantlet,coaxReach] of [['us',31,16],['ru',28,16],['eu',39,12],['wp',32,15]]){
  const {value}=render(drawFactionTank,{...ground,supportFaction,aimZ:ground.z});
  const size=previousFactor*(supportFaction==='wp'?1:1.05),bore=value.cannon.boreGeometry;
  assert.ok(Math.abs(value.visualScale-size)<1e-8);
  assert.ok(Math.abs(bore.coaxLength-coaxReach*2.4*size)<1e-8);
  const cannonLength=supportFaction==='wp'?(742-49)*.29:(260-mantlet*2.4)*size;
  assert.ok(Math.abs(bore.cannonLength-cannonLength)<1e-8);
 }
});

test('all remaining roof stations overlap the turret and keep their bearing while the gun traverses',()=>{
 for(const [draw,slot] of [[drawFactionTank,'remote'],[drawFactionBradley,'machineGun']]){
  const factions=draw===drawFactionTank?['us','ru','eu']:['us','eu'];
  for(const supportFaction of factions)for(const turretDirection of [-1,1])for(const hullDirection of [-1,1]){
   const cannon={x:ground.x,z:ground.z,aimX:ground.x+turretDirection*600,aimZ:ground.z-400};
   const specimen={...ground,supportFaction,direction:hullDirection,cannon},mounts=[];
   for(const gunDirection of [-1,1])for(const depth of [-350,350]){
    const remote={x:ground.x-18,z:ground.z,aimX:ground.x+gunDirection*300,aimZ:ground.z+depth};
    const {value,geometry}=render(draw,{...specimen,[slot]:remote}),{roofBarrel}=value;
    assert.equal(value.turret.facing,turretDirection);
    assert.ok(roofBarrel.seatOverlap>=24,value.model+' flange touches solid roof pixels');
    assert.equal(roofBarrel.root.x,roofBarrel.seat.x);
    assert.ok(roofBarrel.root.y<roofBarrel.seat.y);
    assert.equal(Math.sign(roofBarrel.muzzle.x-roofBarrel.root.x),gunDirection);
    assert.equal(Math.sign(roofBarrel.muzzle.y-roofBarrel.root.y),Math.sign(depth));
    assert.deepEqual(roofBarrel.physicalMuzzle,(value.remote??value.mg).muzzle);
    assert.ok(geometry.some(([op,x,y,w,h])=>op==='fillRect'&&x===-6&&w===13&&h===4));
    mounts.push([roofBarrel.root,roofBarrel.seat]);
   }
   assert.ok(mounts.every(([root,seat])=>root.x===mounts[0][0].x&&root.y===mounts[0][0].y&&seat.y===mounts[0][1].y));
  }
 }
});

test('BMPT rotates one masked cannon around a fixed point inside the turret',()=>{
 const bodyScale=2.4*.94,foot={x:ground.x,y:Math.round(ground.z*.68)+2.4*19};
 const bodyY=foot.y-bodyScale*19;
 const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} ≈ ${expected}`);
 for(const facing of [1,-1]){
  const root={x:foot.x-facing*3*bodyScale,y:bodyY-39*bodyScale};
  const {UP,DOWN}=VEHICLE_AIM_RULES.bmpt;
  for(const elevation of [-UP,0,DOWN].map(degrees=>degrees*Math.PI/180)){
   const autocannons=BMPT_AUTOCANNON_MOUNTS.map(mount=>({...mount,x:ground.x,z:ground.z+mount.zOffset,facing,aimHeading:facing===1?elevation:Math.PI-elevation}));
   const vehicle={...ground,direction:-facing,supportFaction:'ru',autocannons};
   const {value,calls}=render(drawFactionBradley,vehicle),tip=value.visibleCannonTip;
   assert.deepEqual(value.visibleCannonRoot,root);
   near((tip.x-root.x)/bodyScale,facing*Math.cos(elevation)*54.5);
   near((tip.y-root.y)/bodyScale,Math.sin(elevation)*54.5);
   near(Math.cos(tip.angle),facing*Math.cos(elevation));
   near(Math.sin(tip.angle),Math.sin(elevation));
   const maskAtPivot=calls.find(([op,,y,,h])=>op==='rect'&&y===-39&&h===1);
   assert.equal(maskAtPivot[1],14);
   assert.ok(calls.findIndex(([op])=>op==='clip')<calls.findLastIndex(([op])=>op==='rotate'));
   if(elevation===0)near((tip.x-foot.x)*facing/bodyScale-maskAtPivot[1],37.5);
   for(const actor of [0,1]){
    const firing=autocannons.map((pose,index)=>index===actor?{...pose,lastShotAt:4}:pose);
    const shot=render(drawFactionBradley,{...vehicle,autocannons:firing}).value;
    assert.equal(shot.visibleCannonActor,actor);
    assert.equal(shot.visibleCannonBarrels,1);
    assert.deepEqual(shot.visibleCannonRoot,root);
    assert.deepEqual(shot.autocannons.map(pose=>pose.worldMuzzle),value.autocannons.map(pose=>pose.worldMuzzle));
    assert.ok(Math.hypot(shot.visibleCannonTip.x-root.x,shot.visibleCannonTip.y-root.y)<54.5*bodyScale);
    near(Math.cos(shot.visibleCannonTip.angle),Math.cos(tip.angle));
    near(Math.sin(shot.visibleCannonTip.angle),Math.sin(tip.angle));
   }
  }
 }
});

test('roof station recoil shortens the moving gun while keeping the fastened base and physical muzzle',()=>{
 for(const [draw,clockKey] of [[drawFactionTank,'lastRemoteShotAt'],[drawFactionBradley,'lastMGShotAt']]){
  const specimen=draw===drawFactionBradley?{...ground,machineGun:{}}:ground;
  const atRest=render(draw,specimen).value.roofBarrel,afterShot=render(draw,{...specimen,[clockKey]:4}).value.roofBarrel;
  assert.deepEqual(afterShot.seat,atRest.seat);assert.deepEqual(afterShot.root,atRest.root);
  assert.deepEqual(afterShot.physicalMuzzle,atRest.physicalMuzzle);
  const reach=barrel=>Math.hypot(barrel.root.x-barrel.muzzle.x,barrel.root.y-barrel.muzzle.y);
  assert.ok(reach(afterShot)<reach(atRest));
 }
});

test('faction jets mirror actual flight and cast distinct shadows while retaining shared attack origins',()=>{
 for(const direction of [1,-1]){
  const specimen={...plane,direction};
  for(const [faction,attack,strike] of [['ru','Su-25','Su-34'],['eu','Typhoon','Rafale']]){
   const jet={...specimen,supportFaction:faction},a=render(drawFactionA10,jet),b=render(drawFactionIncendiaryPlane,jet);
   assert.equal(a.value.model,attack);assert.equal(b.value.model,strike);
   assert.equal(a.value.wingStyle,faction==='ru'?'swept':'delta');
   assert.equal(b.value.tailFinCount,faction==='ru'?2:1);
   assert.equal(b.value.engineCount,2);assert.equal(a.value.engineCount,2);
   assert.deepEqual(a.value.nose,aircraftMuzzle(jet));
   assert.deepEqual(a.value.rocketMounts,[aircraftMuzzle(jet,'rocket',0),aircraftMuzzle(jet,'rocket',1)]);
   assert.ok(a.geometry.some(([op,x,y])=>op==='transform'&&Math.sign(x)===direction&&y>0));
   assert.notDeepEqual(a.geometry,b.geometry);assert.notDeepEqual(a.geometry,render(drawA10,jet).geometry);
   const shadow=render(drawFactionA10Shadow,jet);assert.ok(shadow.value.parts>=3);
   assert.notDeepEqual(shadow.geometry,render(drawA10Shadow,jet).geometry);
   assert.equal(render(drawFactionA10,{...jet,visible:false}).value,null);
  }
 }
});

test('the incendiary dispatcher inherits a strike faction and retains the previous bomb renderer',()=>{
 const bomb={x:1000,z:600,h:100,vx:60,vz:0,vh:-90};
 const strike={planes:[plane],bombs:[bomb]};
 assert.deepEqual(render(drawFactionIncendiaryAirstrike,strike),render(drawIncendiaryAirstrike,strike));
 assert.deepEqual(render(drawFactionIncendiaryShadow,strike),render(drawIncendiaryShadow,strike));
 for(const [supportFaction,model] of [['ru','Su-34'],['eu','Rafale']]){
  const result=render(drawFactionIncendiaryAirstrike,{...strike,supportFaction}).value;
  assert.equal(result.planes,1);assert.equal(result.bombs,1);assert.equal(result.aircraft[0].model,model);
  assert.equal(render(drawFactionIncendiaryShadow,{...strike,supportFaction}).value,1);
 }
 assert.notDeepEqual(render(drawFactionTransport,{...ground,supportFaction:'ru'}).geometry,render(drawFactionTransport,{...ground,supportFaction:'eu'}).geometry);
});
