import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {bulletHeightAt} from '../ballistics.js';
import {projectileProjection} from '../vehicle-art.js';
import {SIMULATION_STEP_SECONDS} from '../battle-rules.js';
import {updateTank} from '../tank-support.js';

function setup(faction){
 const g=new Game({mode:'Battle',map:1,playerTeam:-1,seed:158,leftFaction:faction,rightFaction:faction});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
 const ctx={save(){},restore(){}},canvas={style:{},clientWidth:1280,clientHeight:720,getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,g,{});r.camera.x=1500;r.camera.z=560;
 return {g,r};
}

const trajectory=(b,d)=>({x:b.originX+b.dx*d,z:b.originZ+b.dz*d,h:bulletHeightAt(b,d)});
const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);

for(const weapon of ['AbramsRemote','BradleyHMG']){
 test(`${weapon} keeps its muzzle and straight tracer through aim, depth, and impact`,()=>{
  const {g,r}=setup(),tank=g.spawnUnit(0,{kind:'tank',x:1400,z:410});
  const actor={...tank.remote,weapon};
  const target=g.spawnUnit(1,{x:850,z:550});target.hp=target.maxHp=10000;
  assert.equal(g.fire(actor,target),true);
  const b=g.bullets[0],shotAt=r.project(b.originX-24,b.originZ-15,b.startH);
  r.armorMuzzles.set(tank.id,{[weapon]:shotAt});
  const muzzle=r.shotMuzzle(b);
  r.armorMuzzles.set(tank.id,{[weapon]:{x:shotAt.x+180,y:shotAt.y+90}});
  assert.equal(r.shotMuzzle(b),muzzle);
  for(const zoom of [.65,1.35]){
   r.camera.zoom=zoom;r.scale=zoom;r.camera.x+=75;r.shakeOffset={x:12,y:-3};
   const project=projectileProjection(r,b,muzzle),start=project(trajectory(b,0)),end=project(trajectory(b,650));
   const expected=r.project(muzzle);
   assert.ok(Math.hypot(start.x-expected.x,start.y-expected.y)<1e-7);
   for(const d of [40,175,190,205,310,450,600])assert.ok(Math.abs(cross(start,end,project(trajectory(b,d))))<1e-6);
  }
  g.updateBullets(.5);
  assert.ok(target.hp<target.maxHp);
  const trace=g.traces.at(-1);assert.equal(trace.projectile,b);
  const project=projectileProjection(r,b,muzzle),actual=[];
  r.line=(a,z)=>actual.push([a,z]);r.trace(trace);
  for(const [a,z] of actual){
   assert.deepEqual(a,project({x:trace.x0,z:trace.z0,h:trace.h0}));
   assert.deepEqual(z,project({x:trace.x1,z:trace.z1,h:trace.h1}));
  }
  assert.ok(actual.length>0);
 });
}

test('a roof round that hits in one tick still draws its bullet head on the armor',()=>{
 const {g,r}=setup('Russia');
 const tank=g.spawnUnit(0,{kind:'tank',x:2000,z:850});
 const target=g.spawnUnit(1,{kind:'tank',x:2090,z:770});
 updateTank(g,tank,1,{fire:false});
 const bullet=g.bullets.find(b=>b.weapon==='AbramsRemote');
 assert.ok(bullet);
 g.bullets=[bullet];
 const hp=target.hp;
 g.updateBullets(SIMULATION_STEP_SECONDS);
 assert.equal(g.bullets.length,0);
 assert.ok(target.hp<hp);
 assert.ok(bullet.distance>8);
 const trace=g.traces.at(-1);
 assert.ok(trace.duration>3*SIMULATION_STEP_SECONDS);
 const contact=r.project(trace.visibleArmorContact);
 const heads=[],streaks=[];
 r.line=(from,to,color)=>{if(color==='#e8c580')streaks.push({from,to});};
 r.rect=(x,y,w,h,color)=>{if(color==='#fff8d1')heads.push({x,y,w,h});};
 r.trace(trace);
 assert.equal(heads.length,1);
 assert.ok(Math.hypot(heads[0].x+1-contact.x,heads[0].y+1-contact.y)<1e-7);
 assert.equal(heads[0].w,3);
 assert.equal(streaks.length,1);
 assert.ok(Math.hypot(streaks[0].from.x-contact.x,streaks[0].from.y-contact.y)>1);
});

test('a diagonally fired roof round advances from the muzzle to the same plate as the impact',()=>{
 const {g,r}=setup('Pacific');
 const tank=g.spawnUnit(0,{kind:'tank',x:2000,z:850});
 const target=g.spawnUnit(1,{kind:'tank',x:2220,z:510});
 updateTank(g,tank,1,{fire:false});
 const bullet=g.bullets.find(b=>b.weapon==='AbramsRemote');
 assert.ok(bullet&&!bullet.muzzleClipped);
 g.bullets=[bullet];
 const project=projectileProjection(r,bullet);
 const muzzle=r.project(bullet.tankBore.muzzle),start=project(trajectory(bullet,0));
 assert.ok(Math.hypot(start.x-muzzle.x,start.y-muzzle.y)<1e-7);
 let previous=0;
 while(g.bullets.length){
  g.updateBullets(SIMULATION_STEP_SECONDS);
  const head=project(bullet),traveled=Math.hypot(head.x-start.x,head.y-start.y);
  assert.ok(traveled>previous);
  previous=traveled;
 }
 const trace=g.traces.at(-1),end=project(bullet),contact=r.project(trace.visibleArmorContact);
 assert.ok(Math.hypot(end.x-contact.x,end.y-contact.y)<1e-7);
 assert.ok(Math.abs(cross(start,end,project(trajectory(bullet,bullet.distance/2))))<1e-6);
 assert.ok(g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id));
});

test('cover-shortened shots retain their physical origin and remain blocked',()=>{
 const {g,r}=setup(),tank=g.spawnUnit(0,{kind:'tank',x:1100,z:400}),beyond=g.spawnUnit(1,{x:1400,z:400});
 g.covers=[{id:'wall',x:1140,z:400,w:18,d:90,terrainSolid:true}];
 const prior=beyond.hp;
 assert.equal(g.fire(tank.coax,beyond),true);
 const b=g.bullets[0];assert.equal(b.muzzleClipped,true);
 r.armorMuzzles.set(tank.id,{AbramsCoax:r.project(1250,400,b.startH)});
 assert.equal(r.shotMuzzle(b),null);
 assert.deepEqual(projectileProjection(r,b)(trajectory(b,0)),r.project(trajectory(b,0)));
 g.updateBullets(.2);
 assert.equal(beyond.hp,prior);
 assert.equal(g.traces.at(-1).projectile,b);
});

test('ricochet spark fan and upward tracer taper away from the impact and fade',()=>{
 const {r}=setup();
 r.project=(x,z,h)=>({x,y:z*.68-h,scale:1});
 const effect={type:'armorRicochet',x:1600,z:600,h:65,dx:1,dz:0,duration:.4};
 const draw=progress=>{
  const lines=[],pixels=[];
  r.line=(a,b,color,width)=>lines.push({a,b,color,width,alpha:r.ctx.globalAlpha});
  r.rect=(x,y,w,h,color)=>pixels.push({x,y,w,h,color,alpha:r.ctx.globalAlpha});
  r.effect({...effect,life:effect.duration*(1-progress)});
  return {lines,pixels,trail:lines.filter(line=>line.color==='#ea783a')};
 };
 const early=draw(.35),late=draw(.68),expired=draw(1);
 const start=early.trail[0],end=early.trail.at(-1),later=late.trail.at(-1);
 assert.equal(early.trail.length,7);
 assert.deepEqual(start.a,r.project(effect.x,effect.z,effect.h));
 assert.ok(end.b.x-start.a.x>95&&start.a.y-end.b.y>46);
 assert.ok(end.width>=10&&end.width>start.width);
 assert.ok(later.b.x>end.b.x&&later.b.y<end.b.y&&later.alpha<end.alpha);
 assert.equal(early.lines.filter(line=>['#ffb15d','#fff0c2'].includes(line.color)).length,16);
 assert.ok(early.pixels.some(pixel=>pixel.color==='#fffbe3'));
 assert.ok(late.pixels.every(pixel=>pixel.color!=='#fffbe3'));
 assert.deepEqual(expired,{lines:[],pixels:[],trail:[]});
});
