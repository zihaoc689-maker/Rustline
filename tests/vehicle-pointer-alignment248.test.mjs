import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {slewVehicleAim} from '../vehicle-aim.js';
import {projectileContactScreen} from '../vehicle-art.js';

function fixture(faction, kind) {
 const game = new Game({mode:'Battle',leftFaction:faction,rightFaction:'US',playerTeam:0,seed:248});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],effects:[]});
 game.state.paused=false;
 const x=game.width/2,z=game.depth/2;
 let vehicle;
 if(kind==='tank'){
  vehicle=game.spawnUnit(0,{kind,x,z,targetX:x,targetZ:z});
 }else{
  game.state.support.points[0]=2000;
  assert.ok(game.requestSupport(0,'armor',{x,z}).ok);
  vehicle=game.supports[0];
  Object.assign(vehicle,{x,z});
  for(const actor of vehicle.autocannons??[vehicle.cannon,vehicle.machineGun]){
   if(actor)Object.assign(actor,{x,z:z+(actor.zOffset??0)});
  }
 }
 vehicle.deploymentComplete=true;
 assert.ok(game.control(vehicle));
 const canvas={clientWidth:1440,clientHeight:820,style:{},getContext:()=>({}),addEventListener(){}};
 const renderer=new Renderer(canvas,game,{frames:{},atlas:{}});
 Object.assign(renderer.camera,{x,z,zoom:1});
 renderer.resize();
 const pose=()=>kind==='tank'?renderer.abramsGunPose(vehicle):renderer.vehicleGunPose(vehicle);
 const step=(seconds,aim,fire=false)=>kind==='tank'?updateTank(game,vehicle,seconds,{aim,fire}):
  updateTacticalSupport(game,seconds,{aim,fire});
 return {game,vehicle,renderer,pose,step};
}

function sightMiss(line,pointer) {
 const x=pointer.x-line.screenFrom.x,y=pointer.y-line.screenFrom.y;
 const dx=line.screenTo.x-line.screenFrom.x,dy=line.screenTo.y-line.screenFrom.y;
 const length=Math.hypot(dx,dy);
 return {offset:Math.abs(x*dy-y*dx)/length,along:(x*dx+y*dy)/length,length};
}

test('tank and IFV guides settle through the free pointer beyond the muzzle at either bearing',()=>{
 for(const faction of ['US','Russia','Europe','Pacific'])for(const kind of ['tank','armor']){
  const {vehicle,renderer,pose,step}=fixture(faction,kind);
  for(const facing of [-1,1])for(const pitch of [-1,1])for(const distance of [28,480]){
   const label=[faction,kind,facing,pitch,distance].join('/');
   vehicle.direction=-facing;
   Object.assign(renderer.camera,{x:vehicle.x+facing*215,z:vehicle.z+pitch*70,zoom:distance<30?1.4:.76});
   renderer.resize();
   renderer.shakeOffset={x:3.25,y:-4.5};
   const goal={x:vehicle.x+facing*780,z:vehicle.z+pitch*140};
   slewVehicleAim(vehicle.cannon,goal,1);
   const {muzzle,boreScreenOrigin:pivot}=pose();
   const length=Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y);
   const pointer={x:muzzle.x+(muzzle.x-pivot.x)*distance/length,y:muzzle.y+(muzzle.y-pivot.y)*distance/length};
   renderer.pointer=pointer;
   const aim=renderer.aimWorldAt(pointer.x,pointer.y);
   slewVehicleAim(vehicle.cannon,{x:goal.x,z:vehicle.z-pitch*140},1);
   step(1/60,aim);
   const initial=renderer.aimIndicator();
   assert.deepEqual({x:initial.x,y:initial.y},pointer,label);
   assert.ok(sightMiss(initial.lines[0],pointer).offset>1,label+' slew');
   for(let i=0;i<60;i++)step(1/60,aim);
   assert.equal(pose().slewing,false,label);
   const settled=renderer.aimIndicator();
   assert.deepEqual({x:settled.x,y:settled.y},pointer,label);
   for(const line of settled.lines){
    const {offset,along,length}=sightMiss(line,pointer);
    assert.ok(offset<.0002,label+' offset '+offset);
    assert.ok(along>0&&along<length,label+' range');
   }
  }
 }
});

test('aiming above the mechanical stop or outside weapon range keeps the mouse reticle free',()=>{
 const {vehicle,renderer,pose,step}=fixture('Europe','tank');
 const root=pose().boreScreenOrigin;
 const pointer={x:root.x+280,y:root.y-220};
 renderer.pointer=pointer;
 step(1,renderer.aimWorldAt(pointer.x,pointer.y));
 const limited=renderer.aimIndicator();
 assert.equal(pose().limited,true);
 assert.deepEqual({x:limited.x,y:limited.y},pointer);
 assert.ok(sightMiss(limited.lines[0],pointer).offset>10);

 renderer.camera.zoom=.4;
 renderer.camera.x=vehicle.x+400;
 renderer.resize();
 const distant={x:renderer.width-30,y:pose().boreScreenOrigin.y};
 renderer.pointer=distant;
 step(1,renderer.aimWorldAt(distant.x,distant.y));
 const sight=renderer.aimIndicator(),miss=sightMiss(sight.lines[0],distant);
 assert.deepEqual({x:sight.x,y:sight.y},distant);
 assert.ok(miss.offset<.0002);
 assert.ok(miss.along>miss.length);

 const behind={x:sight.lines[0].screenFrom.x-25,y:sight.lines[0].screenFrom.y};
 renderer.pointer=behind;
 step(1,renderer.aimWorldAt(behind.x,behind.y));
 const near=renderer.aimIndicator(),nearMiss=sightMiss(near.lines[0],behind);
 assert.deepEqual({x:near.x,y:near.y},behind);
 assert.ok(nearMiss.along<0);
});

test('a centered player IFV round detonates at the reticle through depth perspective',()=>{
 for(const faction of ['US','Russia','Europe'])for(const facing of [-1,1])for(const depthOffset of [-95,0,95]){
  const {game,vehicle,renderer,pose,step}=fixture(faction,'armor');
  const label=[faction,facing,depthOffset].join('/');
  game.rand=(min,max)=>(min+max)/2;
  Object.assign(renderer.camera,{x:vehicle.x+facing*220,z:vehicle.z,zoom:.85});
  renderer.resize();
  renderer.shakeOffset={x:5,y:-7};
  slewVehicleAim(vehicle.cannon,{x:vehicle.x+facing*600,z:vehicle.z},1);
  const pivot=pose().boreGeometry.root;
  const pointer=renderer.project(pivot.x+facing*570,pivot.z+depthOffset,pivot.h);
  const aim=renderer.aimWorldAt(pointer.x,pointer.y);
  step(1,aim,true);
  assert.equal(game.bullets.length,1,label);
  const [round]=game.bullets;
  game.updateBullets(1);
  const blast=game.effects.find(effect=>effect.type==='cannonExplosion');
  assert.ok(blast,label);
  assert.equal(blast.projectile,round,label);
  assert.equal(blast.h,round.h,label);
  const contact=projectileContactScreen(renderer,blast);
  assert.ok(Math.hypot(contact.x-pointer.x,contact.y-pointer.y)<.01,label);

  const rings=[];
  Object.assign(renderer.ctx,{save(){},restore(){}});
  Object.assign(renderer,{rect(){},line(){},poly(points,fill,stroke){
   if(points.length===40)rings.push({points,fill,stroke});
  }});
  renderer.effect(blast);
  assert.equal(rings.length,faction==='Russia'?2:3,label);
  assert.equal(rings[0].stroke,faction==='Russia'?'#e6a56d':'#ffe0a1',label);
  assert.equal(rings.at(-1).fill,'#342a2866',label);
  for(const {points} of rings){
   // Side extrema share the impact depth, so their midpoint is the ring origin.
   const left=points[20],right=points[0];
   assert.ok(Math.hypot((left.x+right.x)/2-contact.x,(left.y+right.y)/2-contact.y)<.01,label);
  }
 }
});

test('manual IFV blast feedback still follows spread and the nearer solid cover',()=>{
 for(const blocked of [false,true]){
  const {game,vehicle,renderer,pose,step}=fixture('US','armor');
  game.rand=(min,max)=>blocked?(min+max)/2:max;
  const pivot=pose().boreGeometry.root;
  const pointer=renderer.project(pivot.x+700,pivot.z,pivot.h);
  const aim=renderer.aimWorldAt(pointer.x,pointer.y);
  if(blocked)game.covers.push({id:'wall',terrainSolid:true,type:'wall',x:pivot.x+400,z:pivot.z,w:60,d:180,hp:1000});
  step(1,aim,true);
  assert.equal(game.bullets.length,1);
  const [round]=game.bullets;
  game.updateBullets(1);
  const blast=game.effects.find(effect=>effect.type==='cannonExplosion');
  const event=game.events.findLast(event=>event.type==='bulletImpact'&&event.explosive);
  assert.equal(blast.projectile,round);
  assert.equal(blast.h,round.h);
  assert.equal(blast.x,event.x);
  assert.equal(blast.z,event.z);
  const contact=projectileContactScreen(renderer,blast);
  if(blocked){
   assert.equal(event.coverId,'wall');
   assert.ok(blast.x<aim.x-200);
   assert.ok(Math.abs(contact.y-pointer.y)<.01);
  }else{
   assert.equal(event.coverId,undefined);
   assert.ok(Math.abs(contact.y-pointer.y)>1);
  }
 }
});
