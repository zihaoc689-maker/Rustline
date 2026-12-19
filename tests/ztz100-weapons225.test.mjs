import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
import {slewVehicleAim,ztz100RoofRoot} from '../vehicle-aim.js';
import {bulletHeightAt} from '../ballistics.js';
import {projectileProjection} from '../vehicle-art.js';
import {Renderer} from '../renderer.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const context=()=>new Proxy({},{
 get:(obj,key)=>obj[key]??(()=>{}),
 set:(obj,key,value)=>{obj[key]=value;return true;},
});

function scene(t){
 const old=globalThis.OffscreenCanvas;
 globalThis.OffscreenCanvas=class{getContext(){return context();}};
 t.after(()=>{if(old)globalThis.OffscreenCanvas=old;else delete globalThis.OffscreenCanvas;});
 const game=new Game({mode:'Battle',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:225});
 Object.assign(game,{units:[],vehicles:[],covers:[],supports:[],supplyStations:[],effects:[]});
 game.random=()=>.5;
 game.state.paused=false;
 const tank=game.spawnUnit(0,{kind:'tank',x:1700,z:900});
 game.control(tank);tank.deploymentComplete=true;
 const canvas={clientWidth:1400,clientHeight:830,style:{},getContext:context,addEventListener(){}};
 const assets={pacificVehicleSources:{ZTZ100:{naturalWidth:1774,naturalHeight:887}}};
 const renderer=new Renderer(canvas,game,assets);
 renderer.assets=assets;renderer.camera.x=tank.x;renderer.camera.z=tank.z;
 return {game,tank,renderer};
}

test('ZTZ100 main and coax sights share their pitch in either facing while the roof gun tracks on its own',t=>{
 const {game,tank,renderer}=scene(t);
 const hostile=game.spawnUnit(1,{x:tank.x-450,z:tank.z+330});
 for(const side of [-1,1])for(const pitch of [-1,1]){
  game.state.time++;
  game.bullets=[];game.effects=[];
  for(const slot of ['cannon','coax','remote'])tank[slot].cooldown=0;
  Object.assign(hostile,{x:tank.x-450*side,z:tank.z-260*pitch});
  updateTank(game,tank,1,{fire:true,aim:{x:tank.x+640*side,z:tank.z+850*pitch}});
  const shape=renderer.abramsTank(tank);
  const {mainBarrel,coaxialBarrel,roofBarrel}=shape;
  assert.equal(shape.cannon.facing,side);
  assert.equal(shape.coax.facing,side);
  assert.equal(shape.remote.facing,-side);
  near(mainBarrel.angle,coaxialBarrel.angle);
  const a=mainBarrel.muzzle,b=coaxialBarrel.muzzle,c=roofBarrel.muzzle;
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>60);
  near((b.x-a.x)*Math.sin(mainBarrel.angle),(b.y-a.y)*Math.cos(mainBarrel.angle));
  assert.ok(roofBarrel.connected&&roofBarrel.root&&c.sharedBore);
  assert.deepEqual(roofBarrel.root,renderer.project(ztz100RoofRoot(tank,side)));

  renderer.pointer={x:renderer.width/2,y:renderer.height/2};
  const aim=renderer.aimIndicator();
  assert.equal(aim.lines.length,2);
  const [guide,coaxGuide]=aim.lines;
  near((coaxGuide.screenTo.x-guide.screenFrom.x)*Math.sin(mainBarrel.angle),
   (coaxGuide.screenTo.y-guide.screenFrom.y)*Math.cos(mainBarrel.angle));

  assert.equal(game.bullets.length,3);
  for(const [weapon,muzzle] of [['AbramsCannon',a],['AbramsCoax',b],['AbramsRemote',c]]){
   const b=game.bullets.find(b=>b.weapon===weapon);
   assert.ok(b?.tankBore.sharedPacific&&!b.muzzleClipped);
   const mapped=projectileProjection(renderer,b)(b.tankBore.origin);
   near(mapped.x,muzzle.x);near(mapped.y,muzzle.y);
   const flash=game.effects.find(effect=>effect.weapon===weapon);
   assert.deepEqual(flash.tankBore,b.tankBore);
   assert.equal(renderer.shotMuzzle(b),null);
  }
 }
});

test('ZTZ100 roof gun holds its mount and muzzle at a completely vertical depth angle',t=>{
 const {game,tank,renderer}=scene(t);
 renderer.project=(x,z,h=0)=>({x,y:z*.68-h,scale:1});
 const roof=tank.remote,root=ztz100RoofRoot(tank,tank.cannon.facing);
 const aim=slewVehicleAim(roof,{x:root.x,z:root.z-480},1);
 assert.ok(game.fire(roof,aim));
 const shape=renderer.abramsTank(tank),shot=game.bullets.at(-1),painted=shape.roofBarrel;
 assert.deepEqual(painted.root,renderer.project(root.x,root.z,root.h));
 near(painted.root.x,painted.muzzle.x);
 assert.ok(painted.muzzle.y<painted.root.y-40);
 near(shot.originX,shape.remote.worldMuzzle.x);
 near(shot.originZ,shape.remote.worldMuzzle.z);
 const p=projectileProjection(renderer,shot)(shot.tankBore.origin);
 near(p.x,painted.muzzle.x);
 near(p.y,painted.muzzle.y);
});

test('ZTZ100 roof tracers keep one straight line from launch to impact on both bearings',t=>{
 const {game,tank,renderer}=scene(t);
 const enemy=game.spawnUnit(1,{x:tank.x+170,z:tank.z+390});
 enemy.hp=enemy.maxHp=10000;
 for(const side of [-1,1])for(const depth of [-1,1]){
  game.state.time++;
  game.bullets=[];game.traces=[];tank.remote.cooldown=0;
  Object.assign(enemy,{x:tank.x+side*170,z:tank.z+depth*390});
  updateTank(game,tank,1,{aim:{x:tank.x+side*500,z:tank.z}});
  const bullet=game.bullets.find(b=>b.weapon==='AbramsRemote');
  assert.ok(bullet&&!bullet.muzzleClipped&&bullet.targetH===bullet.startH);
  const point=distance=>({x:bullet.originX+bullet.dx*distance,z:bullet.originZ+bullet.dz*distance,h:bulletHeightAt(bullet,distance)});
  for(const zoom of [.61,1.4]){
   renderer.camera.zoom=zoom;
   renderer.camera.x=tank.x+side*240;renderer.camera.z=tank.z-depth*180;
   renderer.resize();
   const project=projectileProjection(renderer,bullet),{root,muzzle}=renderer.abramsTank(tank).roofBarrel;
   const start=project(point(0)),end=project(point(bullet.aimDistance));
   near(start.x,muzzle.x);near(start.y,muzzle.y);
   near((end.y-start.y)*(muzzle.x-root.x),(end.x-start.x)*(muzzle.y-root.y));
   const span=Math.hypot(muzzle.x-root.x,muzzle.y-root.y),dx=(muzzle.x-root.x)/span,dy=(muzzle.y-root.y)/span;
   for(const distance of [18,38,85,120,165,280,bullet.aimDistance*1.25]){
    const p=project(point(distance)),actual=renderer.project(point(distance));
    near((p.x-start.x)*dy,(p.y-start.y)*dx);
    near((actual.x-p.x)*dx+(actual.y-p.y)*dy,0);
   }
  }
  // The hit trace still uses its original launch point after the live gun turns.
  const project=projectileProjection(renderer,bullet),before=enemy.hp;
  game.updateBullets(.5);
  assert.ok(enemy.hp<before);
  const trace=game.traces.find(trace=>trace.projectile===bullet);
  assert.ok(trace);
  slewVehicleAim(tank.remote,{x:tank.x-side*400,z:tank.z-depth*250},1);
  renderer.abramsTank(tank);
  const lines=[];
  renderer.line=(a,z)=>lines.push([a,z]);
  renderer.trace(trace);
  assert.deepEqual(lines,[[project({x:trace.x0,z:trace.z0,h:trace.h0}),project({x:trace.x1,z:trace.z1,h:trace.h1})]]);
 }
});
