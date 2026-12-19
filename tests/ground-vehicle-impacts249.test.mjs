import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {armoredFiringPoint} from '../ballistics.js';
import {groundVehicleHull,groundVehicleHitVolumes} from '../ground-vehicle-collision.js';
import {PACIFIC_CANNON_SPRITES,slewVehicleAim,tankBoreGeometry,VEHICLE_AIM_RULES} from '../vehicle-aim.js';
import {referenceGroundBore,referenceTurretOffset} from '../reference-vehicle-layout.js';
import {updateTank} from '../tank-support.js';
import {drawBmptProjectile,drawCannonBlast,projectileContactScreen,projectileProjection} from '../vehicle-art.js';
import {Renderer} from '../renderer.js';

const factions=['US','Russia','Europe','Pacific'];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);

function field(faction='Europe'){
 const g=new Game({mode:'Battle',leftFaction:'US',rightFaction:faction,playerTeam:-1,seed:249});
 Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[],effects:[],bullets:[],traces:[]});
 g.state.time=10;
 g.random=()=>.5;
 return g;
}

function armor(g,kind,direction){
 const x=1800,z=700;
 if(kind==='tank'){
  const unit=g.spawnUnit(1,{kind,x,z});
  unit.direction=direction;
  return unit;
 }
 g.state.support.points[1]=1000;
 assert.ok(g.requestSupport(1,'armor',{x,z}).ok);
 const unit=g.supports.find(s=>s.kind==='armor');
 return Object.assign(unit,{x,z,direction,phase:'roaming',deploymentComplete:true});
}

function sweep(g,{x,z,h,dx=1,dz=0,targetH=h,aimDistance=700,weapon='AK',blastRadius=0}){
 const b={id:++g.id,shotId:g.id,unitId:'shot',team:0,weapon,dx,dz,x,z,h,startH:h,targetH,aimDistance,
  prevX:x,prevZ:z,prevH:h,originX:x,originZ:z,distance:0,age:0,range:1000,speed:4000,blastRadius,
  damage:40,knockback:0,ignoreCoverIds:[],passedCoverIds:[],trail:[{x,z,h}]};
 g.bullets.push(b);
 g.updateBullets(.22);
 return b;
}

const impact=(g,u)=>g.events.findLast(e=>e.type==='bulletImpact'&&e.targetId===u.id);
const spark=(g,u)=>g.effects.findLast(e=>e.type==='spark'&&e.armorImpact&&e.targetId===u.id);

function contourSection(contour,axis,value){
 const lookup=axis==='x'?'h':'x',crossings=[];
 for(let i=0;i<contour.length;i++){
  const a=contour[i],b=contour[(i+1)%contour.length];
  if((a[axis]>value)!==(b[axis]>value))crossings.push(a[lookup]+(b[lookup]-a[lookup])*(value-a[axis])/(b[axis]-a[axis]));
 }
 return crossings.sort((a,b)=>a-b);
}

test('both Pacific turrets restore their original v2.56 contour in either orientation',()=>{
 const cases=[
  {kind:'tank',model:'ZTZ100',minX:-109.9709,maxX:94.25,seam:50.46,roof:136.0709,trimmedRoof:90.0711},
  {kind:'armor',model:'ZBL',minX:-158.550453,maxX:29.883978,seam:59.6646,roof:115.328853,trimmedRoof:89.327772},
 ];
 for(const {kind,model,minX,maxX,seam,roof,trimmedRoof} of cases){
  for(const facing of [-1,1]){
   const g=field('Pacific'),unit=armor(g,kind,-facing);
   unit.cannon.facing=facing;
   const [body,turret]=groundVehicleHitVolumes(unit,g.depth);
   const sprite=PACIFIC_CANNON_SPRITES[model];
   const anchor=unit.x+(sprite.turretRing?referenceTurretOffset(sprite,-facing,facing):0);
   const localMin=facing===1?turret.minX-anchor:anchor-turret.maxX;
   const localMax=facing===1?turret.maxX-anchor:anchor-turret.minX;
   close(localMin,minX);
   close(localMax,maxX);
   close(turret.maxH,roof);
   close(turret.minH,seam);
   assert.ok(turret.minH<=body.maxH);
   const shot={x:turret.minX-170,z:unit.z,dx:1};
   sweep(g,{...shot,h:turret.maxH+5});
   assert.equal(impact(g,unit),undefined);
   const h=(trimmedRoof+roof)/2,[entry]=contourSection(turret.contour,'h',h);
   assert.ok(Number.isFinite(entry));
   sweep(g,{...shot,h});
   close(impact(g,unit).x,entry);
  }
 }
});

test('eight hulls stop low shots through their ends in both orientations and place a spark at the contact',()=>{
 for(const faction of factions)for(const kind of ['tank','armor'])for(const direction of [-1,1]){
  const g=field(faction),unit=armor(g,kind,direction),raw=groundVehicleHull(unit),hp=unit.hp;
  const [box]=groundVehicleHitVolumes(unit,g.depth);
  assert.ok(box.minH>raw.minH,'running gear lies below the useful side armor');
  const h=(box.minH+box.maxH)/2;
  const cut=contourSection(box.contour,'h',h),wing=direction>0?cut.at(-1)-1:cut[0]+1;
  assert.ok(Math.abs(wing-unit.x)>unit.radius);
  for(const x of [box.minX-4,box.maxX+4])sweep(g,{x,z:unit.z,h:(box.minH+raw.minH)/2,dx:0,dz:1});
  assert.equal(unit.hp,hp);
  assert.ok(!impact(g,unit));
  sweep(g,{x:wing,z:box.minZ-300,h,dx:0,dz:1});
  assert.ok(unit.hp<hp,`${faction} ${kind} ${direction}`);
  const hit=impact(g,unit),fx=spark(g,unit);
  close(hit.x,wing);close(hit.z,box.minZ);close(hit.h,h);
  assert.deepEqual([fx.x,fx.z,fx.h],[hit.x,hit.z,hit.h]);
  assert.ok(g.effects.every(e=>e.type!=='spark'||e.armorImpact));
 }
});

test('a ray over the silhouette misses, and a descending shell strikes the turret at its swept height',()=>{
 const g=field(),unit=armor(g,'tank',-1),hp=unit.hp;
 const [hull,turret]=groundVehicleHitVolumes(unit);
 sweep(g,{x:hull.minX-150,z:unit.z,h:turret.maxH+20});
 assert.ok(!impact(g,unit));
 assert.equal(unit.hp,hp);

 const x=(turret.minX+turret.maxX)/2,roof=contourSection(turret.contour,'x',x).at(-1),z=unit.z-40;
 sweep(g,{x,z,h:roof+24,dx:0,dz:1,weapon:'BradleyCannon',blastRadius:125,targetH:roof-72,aimDistance:96});
 const hit=impact(g,unit),fx=spark(g,unit),fire=g.effects.find(e=>e.type==='cannonExplosion');
 close(hit.x,x);close(hit.z,z+24);close(hit.h,roof);
 close(fx.x,hit.x);close(fx.h,hit.h);
 close(fire.x,hit.x);close(fire.h,hit.h);
 assert.ok(hit.h>hull.maxH);
 assert.ok(unit.hp<hp);
});

test('all eight turret outlines reject an overflight and give the exact first tapered surface contact',()=>{
 for(const faction of factions)for(const kind of ['tank','armor'])for(const direction of [-1,1]){
  const g=field(faction),unit=armor(g,kind,direction);
  unit.cannon.facing=direction;
  const [body,turret]=groundVehicleHitVolumes(unit);
  const label=faction+' '+kind+' '+direction;
  close(turret.minZ+turret.maxZ,unit.z*2);
  assert.ok(turret.minH<=body.maxH&&turret.maxH>body.maxH,label);
  const x=Math.min(body.minX,turret.minX)-230,h=turret.maxH-1,hp=unit.hp;
  sweep(g,{x,z:unit.z,h:turret.maxH+2});
  assert.equal(unit.hp,hp,label);
  assert.ok(!impact(g,unit),label);
  sweep(g,{x,z:unit.z,h});
  assert.ok(unit.hp<hp,label);
  close(impact(g,unit).x,contourSection(turret.contour,'h',h)[0]);
 }
});

test('a swept building before the vehicle prevents an armor hit in the same simulation step',()=>{
 const g=field(),unit=armor(g,'tank',1),box=groundVehicleHull(unit),hp=unit.hp;
 g.covers=[{id:'wall',x:box.minX-64,z:unit.z,w:12,d:160,h:180,terrainSolid:true}];
 sweep(g,{x:box.minX-600,z:unit.z,h:26});
 assert.equal(unit.hp,hp);
 assert.ok(!spark(g,unit));
 assert.equal(g.events.findLast(e=>e.type==='bulletImpact').coverId,'wall');
});

test('aimed roof bullets can hit shorter armor and render a spark along the incoming straight tracer',()=>{
 const g=field('US'),target=armor(g,'tank',-1);
 const firing=g.spawnUnit(0,{kind:'tank',x:1180,z:700});
 const hp=target.hp;
 assert.ok(g.fire(firing.remote,target));
 const b=g.bullets[0];
 assert.ok(b.tankBore.straight&&b.targetH<b.startH);
 g.updateBullets(.25);
 assert.ok(target.hp<hp);
 const fx=spark(g,target);
 assert.equal(fx.projectile,b);
 const canvas={style:{},clientWidth:1280,clientHeight:720,getContext:()=>({}),addEventListener(){}};
 const r=new Renderer(canvas,g,{});
 r.camera.x=1450;r.camera.z=750;
 const p=projectileContactScreen(r,fx),trace=g.traces.at(-1);
 const project=projectileProjection(r,b,r.shotMuzzle(b));
 const start=project({x:trace.x0,z:trace.z0,h:trace.h0}),end=project(fx);
 let segment;
 r.ctx={save(){},restore(){}};
 r.line=(from,to,color)=>{if(color==='#e8c580')segment={from,to};};
 r.rect=()=>{};
 r.trace(trace);
 close(segment.to.x,p.x);
 close(segment.to.y,p.y);
 close(segment.to.x-segment.from.x,end.x-start.x);
 close(segment.to.y-segment.from.y,end.y-start.y);
 assert.ok(Math.hypot(p.x-r.project(target.x,target.z,0).x,p.y-r.project(target.x,target.z,0).y)>30);
});

test('BMPT flight, fading tracer and blast share a swept armor contact or elevated range endpoint',()=>{
 for(const direction of [-1,1])for(const depth of [-110,0,110])for(const direct of [true,false]){
  const game=new Game({mode:'Battle',map:1,leftFaction:'Russia',rightFaction:'US',playerTeam:-1,seed:271});
  Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],events:[],effects:[],bullets:[],traces:[]});
  game.state.support.points=[1000,1000];
  game.random=()=>.5;
  const x=game.width/2,z=game.depth/2;
  const [bmpt,target]=[[0,x,z],[1,x+direction*365,z+depth]].map(([team,ax,az])=>{
   assert.ok(game.requestSupport(team,'armor',{x:ax,z:az}).ok);
   const vehicle=game.supports.at(-1);
   Object.assign(vehicle,{x:ax,z:az,deploymentComplete:true});
   for(const gun of vehicle.autocannons??[vehicle.cannon])Object.assign(gun,{x:ax,z:az+(gun.zOffset??0)});
   return vehicle;
  });
  const gun=bmpt.autocannons[direction===1?0:1];
  assert.ok(game.fire(gun,slewVehicleAim(gun,armoredFiringPoint(target),1)));
  const [round]=game.bullets;
  assert.ok(round.targetH>0&&round.targetH<round.startH);
  const canvas={style:{},clientWidth:1440,clientHeight:900,getContext:()=>({}),addEventListener(){}};
  const renderer=new Renderer(canvas,game,{});
  Object.assign(renderer.camera,{x:x+direction*365/2,z,zoom:1.4});
  renderer.resize();
  const project=projectileProjection(renderer,round);
  const hp=target.hp;
  // Move out of the shot after launch to exercise a missed shot's airburst.
  if(!direct)target.z+=350;
  game.updateBullets(.01);
  assert.equal(game.bullets[0],round);
  assert.deepEqual(project(round),renderer.project(round.x,round.z,round.h));
  game.updateBullets(.8);
  assert.equal(game.bullets.length,0);
  const event=game.events.findLast(e=>e.type==='bulletImpact'&&e.explosive);
  assert.equal(event.targetId,direct?target.id:undefined);
  assert.equal(target.hp<hp,direct);
  const blast=game.effects.find(e=>e.type==='cannonExplosion'&&e.weapon===round.weapon);
  assert.equal(blast.projectile,round);
  assert.deepEqual([blast.x,blast.z,blast.h],[event.x,event.z,event.h]);
  const end=project(round);
  assert.deepEqual(projectileContactScreen(renderer,blast),end);
  if(direct)assert.deepEqual(projectileContactScreen(renderer,spark(game,target)),end);

  const trace=game.traces.at(-1),ends=[];
  renderer.ctx={save(){},restore(){}};
  renderer.rect=()=>{};
  renderer.line=(_,to)=>ends.push(to);
  drawBmptProjectile(renderer,round);
  assert.deepEqual(ends.at(-1),end);
  renderer.trace(trace);
  assert.deepEqual(ends.at(-1),end);
 }
});

test('tank cannon explosions and shockwaves follow the projectile at raised and lowered aim',()=>{
 const {DEPTH_SCALE}=VEHICLE_AIM_RULES;
 for(const faction of factions)for(const facing of [-1,1])for(const pitch of [-18,8])for(const blocked of [false,true]){
  const game=field(faction),tank=armor(game,'tank',-facing);
  Object.assign(tank,{player:true,deploymentComplete:true});
  game.playerId=tank.id;
  tank.coax.cooldown=10;
  const canvas={style:{},clientWidth:1440,clientHeight:900,getContext:()=>({}),addEventListener(){}};
  const renderer=new Renderer(canvas,game,{});
  Object.assign(renderer.camera,{x:tank.x+facing*275,z:tank.z-60,zoom:1.4});
  renderer.resize();
  renderer.shakeOffset={x:5,y:-3};
  const angle=pitch*Math.PI/180,dx=Math.cos(angle)*facing,dz=Math.sin(angle)/DEPTH_SCALE,length=Math.hypot(dx,dz);
  const axis={facing,dx:dx/length,dz:dz/length};
  const bore=tank.referenceGroundModel?referenceGroundBore(tank,tank.referenceGroundModel,'cannon',axis,game.time,DEPTH_SCALE):
   tankBoreGeometry(tank,tank.supportFaction,axis);
  const root=renderer.project(bore.root),muzzle=renderer.project(bore.cannon);
  const cursor={x:root.x+(muzzle.x-root.x)*3.4,y:root.y+(muzzle.y-root.y)*3.4};
  const aim={...renderer.aimWorldAt(cursor.x,cursor.y),viewX:renderer.camera.x};
  if(blocked){
   game.random=()=>.9;
   game.covers.push({id:'wall',x:bore.cannon.x+axis.dx*130,z:bore.cannon.z+axis.dz*130,w:38,d:130,h:180,terrainSolid:true});
  }
  updateTank(game,tank,.4,{aim,fire:true});
  const round=game.bullets.find(b=>b.weapon==='AbramsCannon');
  assert.ok(round);
  assert.equal(tank.aimLimited,false);
  game.updateBullets(2);
  const event=game.events.findLast(e=>e.type==='bulletImpact'&&e.explosive);
  assert.equal(event.coverId,blocked?'wall':undefined);
  const blast=game.effects.find(e=>e.type==='cannonExplosion');
  const trace=game.traces.find(t=>t.projectile===round);
  assert.equal(blast.projectile,round);
  assert.deepEqual([blast.x,blast.z,blast.h],[trace.x1,trace.z1,trace.h1]);
  const end=projectileContactScreen(renderer,blast);
  if(blocked){
   assert.ok(Math.hypot(end.x-cursor.x,end.y-cursor.y)>30);
   assert.notEqual(round.dz,round.tankBore.axis.dz,'the shot keeps its spread');
  }else{
   assert.ok(Math.hypot(end.x-cursor.x,end.y-cursor.y)<1e-5,`${faction} ${facing} at ${pitch} degrees`);
  }
  const centers=[];
  renderer.ctx={save(){},restore(){}};
  renderer.line=renderer.rect=renderer.poly=()=>{};
  renderer.groundRing=(x,z,_radius,_color,_fill,project)=>centers.push(project(x,z));
  assert.ok(drawCannonBlast(renderer,blast).shockRadius>0);
  for(const center of centers){close(center.x,end.x);close(center.y,end.y);}
 }
});

for(const faction of factions)for(const kind of ['tank','armor']){
 test(`${faction} ${kind} draws a depth-offset hull strike on the visible plate`,()=>{
  const g=field(faction),target=armor(g,kind,-1);
  target.cannon.facing=1;
  const [body]=groundVehicleHitVolumes(target,g.depth);
  const h=body.maxH-3,z=body.minZ+3;
  const hp=target.hp;
  sweep(g,{x:body.minX-120,z,h});
  const hit=g.events.find(e=>e.type==='bulletImpact'&&e.targetId===target.id),fx=spark(g,target);
  assert.ok(hit&&fx&&target.hp<hp);
  close(hit.z,z);
  close(hit.h,h);
  assert.deepEqual(fx.visibleArmorContact,{x:hit.x,z:target.z,h:hit.h});
  assert.deepEqual(g.traces.at(-1).visibleArmorContact,fx.visibleArmorContact);
 });
}

test('two light gun hits produce distinct sparks at their true contact positions',()=>{
 const g=field(),target=armor(g,'tank',1),[box]=groundVehicleHitVolumes(target);
 const expected=[];
 for(const offset of [-25,25]){
  const x=box.minX-440,z=target.z+offset,h=(box.maxH+box.minH)/2;
  sweep(g,{x,z,h});
  const fx=spark(g,target),hit=impact(g,target);
  close(fx.x,contourSection(box.contour,'h',h)[0]);close(fx.z,z);
  close(fx.h,hit.h);
  expected.push(fx);
 }
 assert.notEqual(expected[0],expected[1]);
 assert.ok(Math.abs(expected[0].z-expected[1].z)>40);
});

test('a standing rifle aimed at the visible Pacific running gear passes without an armor impact',()=>{
 const cases=[['tank','ZTZ100',500],['armor','ZBL',607]];
 for(const [kind,model,wheelX] of cases)for(const facing of [-1,1]){
  const g=field('Pacific'),target=armor(g,kind,facing),before=target.hp;
  if(target.ztz100Defense)target.ztz100Defense.charges=0;
  const sprite=PACIFIC_CANNON_SPRITES[model];
  const x=target.x+(sprite.origin[0]-wheelX)*sprite.scale*facing;
  const canvas={style:{},clientWidth:1280,clientHeight:720,getContext:()=>({}),addEventListener(){}};
  const r=new Renderer(canvas,g,{});
  r.camera.x=target.x;
  r.camera.z=target.z;
  const wheel=r.project(x,target.z,-20);
  const aim=r.screenToWorld(wheel.x,wheel.y,65);
  assert.ok(aim.z>groundVehicleHull(target).maxZ);
  const actor=g.spawnUnit(0,{x:aim.x-facing*550,z:aim.z,weapon:'AK'});
  actor.cooldown=0;
  assert.ok(g.fire(actor,aim));
  const bullet=g.bullets[0];
  const shotHeight=bullet.startH;
  close(shotHeight,48.3);
  assert.ok(!actor.crouched);
  g.updateBullets(.6);
  assert.equal(target.hp,before,model+' '+facing);
  assert.equal(impact(g,target),undefined);
 }
});

test('armor side projection still catches a foreground ray that visually crosses the hull',()=>{
 for(const faction of factions)for(const kind of ['tank','armor']){
  const g=field(faction),target=armor(g,kind,1),[box]=groundVehicleHitVolumes(target,g.depth);
  if(target.ztz100Defense)target.ztz100Defense.charges=0;
  const canvas={style:{},clientWidth:1280,clientHeight:720,getContext:()=>({}),addEventListener(){}};
  const r=new Renderer(canvas,g,{});
  r.camera.x=target.x;r.camera.z=target.z;
  const h=(box.minH+box.maxH)/2,flightH=h+120;
  const view=r.project(target.x,target.z,h),foreground=r.screenToWorld(view.x,view.y,flightH);
  assert.ok(foreground.z>box.maxZ);
  sweep(g,{x:box.minX-250,z:foreground.z,h:flightH});
  const hit=impact(g,target),fx=spark(g,target);
  close(hit.x,contourSection(box.contour,'h',h)[0]);close(hit.z,foreground.z);
  assert.deepEqual([fx.x,fx.z,fx.h],[hit.x,hit.z,hit.h]);
  close(projectileContactScreen(r,fx).y,view.y);
 }
});

test('rounds just outside the projected Pacific hull and wheels retain overflight and building blocking',()=>{
 for(const kind of ['tank','armor']){
  const g=field('Pacific'),target=armor(g,kind,1),box=groundVehicleHull(target),hp=target.hp;
  if(target.ztz100Defense)target.ztz100Defense.charges=0;
  sweep(g,{x:box.minX-350,z:box.minZ+3,h:110,weapon:'AbramsCannon'});
  assert.equal(target.hp,hp);
  assert.ok(!impact(g,target));
  const z=target.z+103;
  g.covers=[{id:'wall',x:box.minX-30,z,w:20,d:120,h:150,terrainSolid:true}];
  sweep(g,{x:box.minX-350,z,h:65});
  assert.equal(target.hp,hp);
  assert.ok(!spark(g,target));
  assert.equal(g.events.findLast(e=>e.type==='bulletImpact').coverId,'wall');
 }
});
