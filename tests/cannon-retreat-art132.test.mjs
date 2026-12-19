import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {ABRAMS_PENETRATOR_TRAIL} from '../ballistics.js';
import {drawProjectile,ABRAMS_CANNON_TRACER_STYLE as C,COAX_TRACER_STYLE,BMPT_TRACER_STYLE} from '../vehicle-art.js';
import {drawBradleyMissile,drawMissileGround,drawMissileBlast} from '../missile-art.js';
import {bradleyMissilePose} from '../bradley-missiles.js';
import {Renderer} from '../renderer.js';
import {updateTank} from '../tank-support.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function fixture(scale=1){
 const calls=[],state={globalAlpha:1},stack=[],ctx=new Proxy(state,{get(o,k){if(k==='save')return()=>stack.push(o.globalAlpha);if(k==='restore')return()=>{o.globalAlpha=stack.pop();};if(k in o)return o[k];return(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),k);calls.push([k,...args]);};},set(o,k,v){if(typeof v==='number')assert.ok(Number.isFinite(v),k);o[k]=v;return true;}});
 const r={ctx,clock:1,snap:Math.round,project:(x,z,h=0)=>({x:x*scale,y:(z*.68-h)*scale,scale}),line:(...args)=>calls.push(['line',...args]),rect:(...args)=>calls.push(['rect',...args]),poly:(...args)=>calls.push(['poly',...args]),groundRing:(...args)=>calls.push(['ring',...args])};return {r,calls};
}
function bullet(distance,dx=1,dz=0){const originX=500,originZ=400,startH=66,targetH=65,aimDistance=600,h=d=>startH+(targetH-startH)*Math.min(1,d/aimDistance);return {weapon:'AbramsCannon',visual:'cannon',originX,originZ,x:originX+dx*distance,z:originZ+dz*distance,h:h(distance),startH,targetH,aimDistance,distance,dx,dz,trail:Array.from({length:14},(_,i)=>{const d=distance*i/13;return{x:originX+dx*d,z:originZ+dz*d,h:h(d)};})};}

test('white tank muzzle smoke rises and dissipates from a fixed world origin in either firing direction',()=>{
 for(const direction of [1,-1])for(const scale of [.45,1.5]){
  const {r,calls}=fixture(scale),draw=r.rect;
  r.rect=(...args)=>draw(...args,r.ctx.globalAlpha);
  const e={type:'tankMuzzleSmoke',x:900,z:400,h:95,dx:direction,dz:0,duration:3,sourceId:274,puffIndex:0};
  const frame=life=>{
   calls.length=0;
   Renderer.prototype.effect.call(r,{...e,life});
   assert.equal(r.ctx.globalAlpha,1);
   return calls.filter(c=>c[0]==='rect'&&c[5]==='#f0f5ef');
  };
  const start=frame(3),early=frame(2.75),late=frame(.25);
  assert.equal(start.length,1);
  assert.equal(early.length,1);
  assert.equal(late.length,1);
  const origin=r.project(e.x,e.z,e.h);
  assert.ok(early.every(c=>(c[1]+c[3]/2-origin.x)*direction>0&&c[2]<origin.y));
  assert.ok(late[0].at(-1)<early[0].at(-1));
  assert.ok(late[0][3]>early[0][3]);
  assert.deepEqual(frame(0),[]);
 }
});

test('tank muzzle fire gives way to an expanding smoke ring at the shot angle',()=>{
 for(const angle of [-.55,Math.PI+.55])for(const penetrating of [false,true]){
  const {r,calls}=fixture(),cells=[],e={type:'cannonMuzzle',weapon:'AbramsCannon',sourceId:4,x:900,z:400,h:95,duration:.38,penetrating};
  r.armorMuzzles=new Map([[e.sourceId,{AbramsCannon:{x:710,y:191,angle}}]]);
  r.ctx.fillRect=(x,y,w,h)=>cells.push({x,y,w,h,color:r.ctx.fillStyle,alpha:r.ctx.globalAlpha});
  const frame=age=>{
   cells.length=0;calls.length=0;
   Renderer.prototype.effect.call(r,{...e,life:e.duration-age});
   assert.equal(r.ctx.globalAlpha,1);
   return cells.slice();
  };
  const first=frame(.016);
  for(const call of [['translate',710,191],['rotate',angle]])assert.deepEqual(calls.find(c=>c[0]===call[0]),call);
  assert.ok(first.some(c=>c.x===0&&c.w>=50));
  assert.ok(first.some(c=>c.x===0&&c.color===(penetrating?'#f0fff5':'#fff4c5')));
  const ringAt=age=>frame(age).filter(c=>c.color==='#89928b');
  const radius=cells=>Math.max(...cells.map(c=>c.y+c.h))-Math.min(...cells.map(c=>c.y));
  const early=ringAt(.072),late=ringAt(.26);
  assert.equal(early.length,24);
  assert.equal(late.length,24);
  assert.ok(radius(late)>radius(early)*1.45);
  assert.ok(Math.max(...late.map(c=>c.alpha))<Math.max(...early.map(c=>c.alpha)));
  assert.deepEqual(frame(.38),[]);
 }
});

test('tank shells travel at 3375 while retaining damage, range, blast and trace geometry',()=>{
 const g=new Game({mode:'Battle',playerTeam:-1,seed:1321});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
 const actor={id:'cannon',team:0,x:500,z:600,h:0,hp:1,state:'idle',kind:'human',faction:'Normal',weapon:'AbramsCannon',ammo:100,magSize:100,cooldown:0,muzzleForward:260,muzzleHeight:66};assert.ok(g.fire(actor,{x:4000,z:600}));const b=g.bullets[0];assert.equal(b.damage,860);assert.equal(b.speed,3375);assert.equal(b.range,1800);assert.equal(b.blastRadius,260);assert.equal(WEAPONS.AbramsCannon.rate,1/3);
 for(let i=0;i<20;i++)g.updateBullets(.005);near(b.distance,337.5);assert.equal(b.trail.length,14);g.updateBullets(1);const t=g.traces.at(-1);assert.equal(t.weapon,'AbramsCannon');assert.equal(t.life,.075);near(Math.hypot(t.x1-t.x0,t.z1-t.z0),110);assert.ok(t.x0>=b.originX);near(t.h0,b.startH+(b.targetH-b.startH)*Math.min(1,(b.distance-110)/b.aimDistance));
});

test('tank shell body, history and local impact traces are heavier while clipping at the actual launch point',()=>{
 assert.deepEqual(C,{length:110,glowWidth:12,bodyWidth:6,coreWidth:4,trailLength:260,historyPoints:14});assert.deepEqual(COAX_TRACER_STYLE,{length:110,glowWidth:5,bodyWidth:2,coreWidth:2,trailLength:220,historyPoints:14});
 for(const scale of [.4,1,1.5])for(const [dx,dz]of [[1,0],[-1,0],[.8,.6],[-.8,-.6]])for(const distance of [0,12,80,200,500]){
  const {r,calls}=fixture(scale),b=bullet(distance,dx,dz);r.ctx.globalAlpha=.43;const shape=drawProjectile(r,b);assert.equal(shape.kind,'abramsCannon');assert.equal(r.ctx.globalAlpha,.43);assert.equal(shape.length,Math.min(distance,110));assert.equal(shape.glowWidth,12);assert.equal(shape.bodyWidth,6);assert.equal(shape.coreWidth,4);
  for(const p of [...shape.trailWorld,shape.tailWorld]){const traveled=(p.x-b.originX)*dx+(p.z-b.originZ)*dz;assert.ok(traveled>=-1e-7&&traveled<=distance+1e-7);near(p.h,b.startH+(b.targetH-b.startH)*Math.min(1,traveled/b.aimDistance));assert.ok(Math.hypot(p.x-b.x,p.z-b.z)<=260+1e-7);}
  calls.length=0;Renderer.prototype.trace.call(r,{weapon:'AbramsCannon',x0:b.x-dx*shape.length,z0:b.z-dz*shape.length,h0:shape.tailWorld.h,x1:b.x,z1:b.z,h1:b.h,life:.075});assert.deepEqual(calls.filter(c=>c[0]==='line').map(c=>c[4]),[12,6]);assert.equal(r.ctx.globalAlpha,.43);
 }
});

test('Abrams penetrator keeps a thick turquoise path that fades without its projectile head',()=>{
 for(const direction of [1,-1]){
  const {r,calls}=fixture(),b={...bullet(1000,direction),range:3600,tracerStyle:'abramsPenetrator'};
  const shape=drawProjectile(r,b);
  assert.equal(shape.kind,'abramsPenetrator');assert.equal(shape.length,190);
  near(Math.abs(b.x-shape.trailWorld[0].x),840);
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#499eb3'&&c[4]===30));
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#86e0dc'&&c[4]===19));
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#c9fff0'&&c[4]===10));
  assert.ok(calls.some(c=>c[0]==='rect'&&c[3]===22&&c[4]===12&&c[5]==='#f0fff5'));
  calls.length=0;r.shotMuzzle=()=>null;
  const drawLine=r.line;
  r.line=(...args)=>drawLine(...args,r.ctx.globalAlpha);
  const fade=life=>{
   calls.length=0;
   Renderer.prototype.trace.call(r,{weapon:'AbramsCannon',projectile:b,life,duration:ABRAMS_PENETRATOR_TRAIL.FADE_SECONDS});
   assert.ok(calls.every(c=>c[0]==='line'&&c[3]!=='#86e0dc'));
   const lines=calls.filter(c=>c[3]==='#6eb7b9');
   assert.ok(lines.length>1&&lines.every(c=>c[4]===9));
   const glowLines=calls.filter(c=>c[3]==='#499eb3');
   assert.ok(glowLines.length===lines.length&&glowLines.every(c=>c[4]===17));
   assert.ok(Math.abs(Math.abs(lines[0][1].x-lines.at(-1)[2].x)-840)<.01);
   return lines.at(-1)[5];
  };
  const early=fade(.65),late=fade(.25);
  assert.ok(early>late&&late>0);
 }
});

test('armored penetrator hits show a long bright spark fan and hot flash in either direction and at distance',()=>{
 for(const direction of [1,-1])for(const scale of [.5,1]){
  const {r,calls}=fixture(scale),e={type:'penetratorImpact',x:600,z:400,h:66,dx:direction,dz:0,life:.08,duration:.16};
  Renderer.prototype.effect.call(r,e);
  assert.equal(calls.filter(c=>c[0]==='line').length,9);
  assert.ok(calls.some(c=>c[0]==='rect'&&c.at(-1)==='#f0fff5'));
  calls.length=0;
  Renderer.prototype.effect.call(r,{...e,armored:true,life:.14,duration:.28});
  const metal=calls.filter(c=>c[0]==='line'&&c[3]==='#ff993f');
  const reach=metal.map(c=>(c[2].x-e.x*scale)*direction);
  assert.ok(metal.length>22&&metal.every(c=>c[4]>=4*scale));
  assert.ok(reach.every(n=>n>0)&&Math.max(...reach)>110*scale);
  assert.ok(calls.some(c=>c[0]==='rect'&&c.at(-1)==='#fff6d2'&&c[3]>=10*scale));
  assert.equal(r.ctx.globalAlpha,1);
 }
});

test('BMPT cannon bolts and impact fade show an extended tracer and a trail clipped to travel',()=>{
 for(const [dx,dz] of [[1,0],[-1,0],[.8,.6],[-.8,-.6]])for(const distance of [0,12,105,270,500]){
  const {r,calls}=fixture(),b={...bullet(distance,dx,dz),weapon:'BMPTAutocannon',range:1450};
  r.ctx.globalAlpha=.43;
  const shape=drawProjectile(r,b),visible=Math.min(distance,105),trail=Math.min(distance,235);
  assert.equal(shape.kind,'bmptAutocannon');near(shape.length,visible);
  near(Math.hypot(shape.trailWorld[0].x-b.x,shape.trailWorld[0].z-b.z),trail);
  assert.ok(distance===0||shape.trailSegments>=1);
  for(const p of [...shape.trailWorld,shape.tailWorld]){
   const traveled=(p.x-b.originX)*dx+(p.z-b.originZ)*dz;
   assert.ok(traveled>=-1e-7&&traveled<=distance+1e-7);
   near(p.h,b.startH+(b.targetH-b.startH)*Math.min(1,traveled/b.aimDistance));
  }
  assert.equal(BMPT_TRACER_STYLE.historyPoints,14);
  calls.length=0;r.shotMuzzle=()=>null;
  Renderer.prototype.trace.call(r,{weapon:'BMPTAutocannon',projectile:b,life:.03});
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#bb8d61')||distance===0);
  assert.equal(r.ctx.globalAlpha,.43);
 }
});

test('CV90 cannon uses its own fading trail along actual flight and clips it at the muzzle',()=>{
 for(const direction of [1,-1])for(const distance of [12,80,450]){
  const {r,calls}=fixture(),base={...bullet(distance,direction,0),weapon:'BradleyCannon',range:1875};
  drawProjectile(r,base);assert.equal(calls.some(c=>c[0]==='line'&&c[3]==='#efb268'),false);calls.length=0;
  const b={...base,tracerStyle:'cv90Cannon'},shape=drawProjectile(r,b);
  assert.equal(shape.kind,'cv90Cannon');near(shape.length,Math.min(distance,58));
  near(Math.hypot(shape.trailWorld[0].x-b.x,shape.trailWorld[0].z-b.z),Math.min(distance,360));
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#efb268'&&c[4]===4));
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#c9884c'&&c[4]===9));
  assert.ok(calls.some(c=>c[0]==='rect'&&c.at(-1)==='#fff8d1'));
  r.shotMuzzle=()=>null;
  const record=r.line;r.line=(...args)=>record(...args,r.ctx.globalAlpha);
  const wake=life=>{
   calls.length=0;
   const traced=Renderer.prototype.trace.call(r,{weapon:'BradleyCannon',projectile:b,life,duration:.26});
   assert.equal(traced.length,0);
   assert.deepEqual(traced.trailWorld,shape.trailWorld);
   assert.ok(calls.every(c=>c[0]==='line'&&['#c9884c','#efb268'].includes(c[3])));
   return calls.filter(c=>c[3]==='#efb268').at(-1)[5];
  };
  assert.ok(wake(.26)>wake(.05)&&wake(.05)>0);
 }
});

test('a CV90 cannon shell leaves its full timed wake at the wall it actually hits',()=>{
 const g=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Europe',rightFaction:'US',seed:251});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
 g.state.support.points[0]=1000;
 assert.ok(g.requestSupport(0,'armor',{x:900,z:600}).ok);
 const v=g.supports.find(s=>s.kind==='armor');
 Object.assign(v,{x:900,z:600,phase:'holding',deploymentComplete:true});
 Object.assign(v.cannon,{x:v.x,z:v.z,cooldown:0});
 g.covers=[{id:'wake-wall',x:1510,z:600,w:20,d:200,h:200,terrainSolid:true}];
 assert.ok(g.fire(v.cannon,{x:2000,z:600}));
 const [shell]=g.bullets;
 g.updateBullets(.25);
 const trace=g.traces.find(t=>t.projectile===shell);
 assert.ok(trace&&g.events.some(e=>e.type==='bulletImpact'&&e.coverId==='wake-wall'));
 assert.equal(trace.life,.26);assert.equal(trace.duration,.26);
 near(trace.x1,1500);near(trace.z1,600);near(Math.hypot(trace.x1-trace.x0,trace.z1-trace.z0),360);
});

test('Leopard 2 mounts extend actual projectile travel and main shells keep their tail at impact',()=>{
 const g=new Game({mode:'Battle',playerTeam:-1,seed:1712});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
 const tank=g.spawnUnit(0,{kind:'tank',supportFaction:'eu',x:500,z:600});
 const american=g.spawnUnit(0,{kind:'tank',supportFaction:'us',x:500,z:600});
 tank.hp=tank.maxHp*.60;
 for(const [slot,range] of [['cannon',1980],['coax',1485],['remote',1232]]){
  const aim={x:tank.x+3000,z:tank[slot].z};
  assert.ok(g.fire(tank[slot],aim));
  assert.ok(g.fire(american[slot],aim));
  const [b,standard]=g.bullets;
  near(b.range,range);near(standard.range,WEAPONS[standard.weapon].range);
  g.updateBullets(.9);
  assert.equal(g.bullets.length,0);
  near(b.distance,range);near(standard.distance,standard.range);
  if(slot!=='cannon')continue;
  assert.equal(b.tracerStyle,'leopardCannon');assert.equal(standard.tracerStyle,undefined);
  const {r,calls}=fixture();
  const shape=drawProjectile(r,b);
  assert.equal(shape.kind,'leopardCannon');
  near(Math.hypot(b.x-shape.trailWorld[0].x,b.z-shape.trailWorld[0].z),400);
  const t=g.traces.find(trace=>trace.projectile===b);
  assert.equal(t.life,.34);assert.equal(t.duration,.34);
  near(Math.hypot(t.x1-t.x0,t.z1-t.z0),400);
  calls.length=0;r.shotMuzzle=()=>null;
  const wake=Renderer.prototype.trace.call(r,t);
  assert.deepEqual(wake.trailWorld,shape.trailWorld);
  assert.ok(calls.every(call=>call[0]==='line'&&['#d5ddce','#b69d72'].includes(call[3])));
  assert.ok(calls.some(call=>call[3]==='#d5ddce'&&call[4]===6));
 }
});

test('calibrated Leopard critical shots have a red body and a red wake which fades after impact',()=>{
 for(const direction of [1,-1]){
  const g=new Game({mode:'Battle',playerTeam:-1,seed:207});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];
  const tank=g.spawnUnit(direction===1?0:1,{kind:'tank',supportFaction:'eu',x:1300,z:600});
  g.state.time=2;updateTank(g,tank,2,{});g.random=()=>.1;
  assert.ok(g.fire(tank.cannon,{x:tank.x+direction*1100,z:tank.z}));
  const b=g.bullets[0];g.updateBullets(600/b.speed);
  assert.equal(g.bullets[0],b);assert.equal(Math.sign(b.dx),direction);
  const {r,calls}=fixture(),shape=drawProjectile(r,b);
  assert.equal(shape.kind,'leopardCriticalCannon');
  assert.ok(shape.trailSegments>1);
  near(Math.hypot(b.x-shape.trailWorld[0].x,b.z-shape.trailWorld[0].z),405);
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#fa423e'));
  assert.ok(calls.some(c=>c[0]==='line'&&c[3]==='#e43c45'));
  assert.ok(calls.some(c=>c[0]==='rect'&&c[5]==='#ffd0c7'));
  g.updateBullets(1);
  const t=g.traces.find(trace=>trace.projectile===b);
  assert.ok(t);assert.equal(g.bullets.length,0);
  r.shotMuzzle=()=>null;
  const drawLine=r.line;
  r.line=(...args)=>drawLine(...args,r.ctx.globalAlpha);
  const fade=life=>{
   calls.length=0;
   Renderer.prototype.trace.call(r,{...t,life});
   assert.ok(calls.every(c=>c[0]==='line'&&['#e43c45','#b91b33'].includes(c[3])));
   const wake=calls.filter(c=>c[3]==='#e43c45');
   assert.ok(wake.length>1);
   return wake.at(-1)[5];
  };
  const early=fade(t.life),late=fade(t.life/4);
  assert.ok(early>late&&late>0);
 }
});

test('each Bradley missile follows its independent curved pose and exhaust, including mirrored launch and impact',()=>{
 for(const direction of [1,-1])for(const age of [0,.01,.15,.5,.99,1,2]){
  const p={id:32,team:direction===1?0:1,originX:1000,originZ:600,originH:105.2,targetX:1000+direction*850,targetZ:700,targetH:0,age,flightSeconds:1,direction,arcHeight:100};
  const {r,calls}=fixture(),pose=bradleyMissilePose(p),shape=drawBradleyMissile(r,p);assert.equal(!!shape,pose.visible);if(!shape){assert.equal(calls.length,0);continue;}
  assert.deepEqual(shape.screenTip,r.project(pose.x,pose.z,pose.h));assert.ok(Number.isFinite(shape.angle));assert.equal(shape.smokeManaged,true);assert.equal(shape.kind,'bradleyMissile');assert.ok(calls.some(c=>c[0]==='fillRect'));
 }
 const src=fs.readFileSync(new URL('../renderer.js',import.meta.url),'utf8');assert.match(src,/for\(const missile of this\.game\.supportMissiles\|\|\[\]\)this\.bradleyMissile\(missile\)/);assert.doesNotMatch(src,/for\([^\n]+support\.missiles/);
});

test('missile warnings and blasts use their actual radius for both vehicle and air-ground variants',()=>{
 const shapes=[],flashes=[];for(const radius of [150,360]){const {r,calls}=fixture(),ground=drawMissileGround(r,{x:1000,z:700,radius,age:0,team:0});assert.equal(ground.radius,radius);assert.equal(calls.find(c=>c[0]==='ring')[3],radius);shapes.push(drawMissileBlast(r,{x:1000,z:700,radius,life:.8,duration:1.5,sourceId:5}));calls.length=0;drawMissileBlast(r,{x:1000,z:700,radius,life:1.5,duration:1.5,sourceId:5});flashes.push(calls.find(c=>c[0]==='rect'&&c.at(-1)==='#fff0ba')[3]);}near(shapes[1].shockRadius/shapes[0].shockRadius,360/150);near(flashes[1]/flashes[0],360/150);
});
