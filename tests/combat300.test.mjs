import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {createArmoredSupport} from '../tactical-support.js';
import {spawnBullets,updateBullets} from '../ballistics.js';
import {Renderer} from '../renderer.js';
import {beginBattleLights,headlampAnchor} from '../battle-lighting.js';
import {TRANSPORT_LAYOUT,TRANSPORT_SCALE,TRANSPORT_HEIGHT,TRANSPORT_WIDTH,drawFactionTransport} from '../transport-art.js';

const near=(a,b,epsilon=1e-5)=>assert.ok(Math.abs(a-b)<epsilon,a+' does not match '+b);
function fixture(zoom=1){
 const calls=[],saves=[];
 const ctx=new Proxy({globalAlpha:1},{
  get(o,k){
   if(k==='save')return ()=>saves.push({...o});
   if(k==='restore')return ()=>{assert.ok(saves.length);for(const key of Object.keys(o))delete o[key];Object.assign(o,saves.pop());};
   if(k in o)return o[k];
   return (...args)=>{assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)),String(k));calls.push([k,...args,o.fillStyle,o.globalAlpha]);};
  }
 });
 const r={ctx,clock:1,width:20000,height:9000,graphics:{},game:{state:{},time:2,weather:'clear'},
  project(x,z,h=0){return{x:x*zoom,y:(z*.68-h)*zoom,scale:zoom};},snap:Math.round,
  line(...args){calls.push(['line',...args,ctx.globalAlpha]);},rect(...args){calls.push(['rect',...args,ctx.globalAlpha]);},
  shotMuzzle:()=>null};
 return {r,calls,saves};
}

function launch(faction,tank,direction,special=false,angleOffset=0){
 const game=new Game({mode:'ArmorConflict',map:10,seed:430,leftFaction:'Europe',rightFaction:'Russia',playerTeam:-1});
 game.units.length=game.covers.length=game.supports.length=game.vehicles.length=0;
 const team=direction<0?1:0,x=game.width*.5,z=game.depth*.5;
 const vehicle=tank?game.spawnUnit(team,{kind:'tank',x,z,targetX:x+direction*1450,targetZ:z,supportFaction:faction}):
  createArmoredSupport(game,team,x,z,faction,{});
 Object.assign(vehicle,{x,z,direction,facing:direction});
 const gun=Object.create(vehicle.cannon);
 Object.assign(gun,{x,z,facing:direction,shotSequence:special?4:1});
 if(faction==='eu'&&tank)Object.defineProperty(gun,'consumeLeopardCriticalChance',{value:()=>special?1:0});
 const aim={x:x+direction*1300,z:z+angleOffset*1300,armorAimHeight:68};
 spawnBullets(game,gun,gun.weapon,aim,Math.atan2(aim.z-z,aim.x-x),0);
 const b=game.bullets[0];
 b.range=Math.min(b.range,1120);
 return {game,b,vehicle};
}
const roundTypes=[
 ['CV90','eu',false,false,360,.26,'gold'],['Leopard 2','eu',true,false,400,.34,'gold'],
 ['Leopard 2 critical','eu',true,true,405,.45,'red'],['Abrams DU','us',true,true,840,1.5,'cyan'],
 ['Abrams','us',true,false,110,.075,'gold'],['T-90M','ru',true,false,110,.075,'gold'],
 ['ZTZ100','wp',true,false,110,.075,'gold'],['BMPT','ru',false,false,105,.075,'gold'],
 ['Bradley','us',false,false,58,.045,'gold'],['ZBL','wp',false,false,125,.075,'gold'],
];
function trace(r,b,t){
 beginBattleLights(r);
 if(t)Renderer.prototype.trace.call(r,t);
 else Renderer.prototype.bullet.call(r,b);
 assert.equal(r.lights.traceCount,1);
 return {...r.lights.traces[0]};
}
for(const [name,faction,tank,special,limit,life,hue] of roundTypes){
 test(name+' has a continuous in-flight and impact span in both directions',()=>{
  for(const direction of [-1,1])for(const ace of [false,true]){
   const {r,calls,saves}=fixture(ace?.61:1.25);
   const {game,b}=launch(faction,tank,direction,special,direction*.08);
   b.ace=ace;
   // Simulate the real muzzle, weapon profile, travel and final saved trace at
   // both low and high frame rates. Snapshot the live glow at the same point.
   const dt=ace?1/30:1/144;
   let lastFlight;
   for(let i=0;i<500&&game.bullets.includes(b);i++){
    updateBullets(game,dt);
    const flight=trace(r,b);
    assert.equal(flight.hue,hue);
    assert.ok(flight.live);
    assert.ok(Number.isFinite(flight.dx)&&Number.isFinite(flight.dy));
    const span=Math.abs(flight.dx)/r.project(0,0).scale;
    assert.ok(span<=Math.min(limit,b.distance)+.02,[name,b.distance,span].join('/'));
    if(game.bullets.includes(b))lastFlight=span;
    calls.length=0;
   }
   const impact=game.traces.find(t=>t.projectile===b);
   assert.ok(impact);near(impact.life,life);
   const f=trace(r,b),a=trace(r,b,impact),late=trace(r,b,{...impact,life:life*.18});
   assert.equal(a.hue,hue);assert.equal(a.live,false);
   assert.ok(a.alpha<=f.alpha&&late.alpha<a.alpha);
   for(const key of ['x','y','dx','dy']){
    near(a[key],f[key]);near(late[key],a[key]);
   }
   const nominal=Math.abs(f.dx/b.dx)/r.project(0,0).scale;
   near(nominal,limit,1);
   assert.ok(nominal<=lastFlight/Math.abs(b.dx)+b.speed*dt+.05,'impact revealed more than the final simulation step');
   assert.equal(saves.length,0);assert.equal(r.ctx.globalAlpha,1);
   r.graphics={shellTracer:0,gunTracer:200};
   beginBattleLights(r);Renderer.prototype.bullet.call(r,b);Renderer.prototype.trace.call(r,impact);
   assert.equal(r.lights.traceCount,0,'impact leaked into the rifle tracer channel');
  }
 });
}


test('the ZBL burst uses the fragment origin for both its in-flight glow and the fade',()=>{
 const {game,b:shell}=launch('wp',false,1),{r}=fixture();
 while(game.bullets.includes(shell))updateBullets(game,1/120);
 const b=game.bullets[0];assert.ok(b.canisterFragment);
 near(b.originX,shell.x);near(b.originZ,shell.z);
 for(let i=0;i<200&&game.bullets.includes(b);i++)updateBullets(game,1/96);
 const contact=game.traces.find(t=>t.projectile===b);
 assert.ok(contact);
 const live=trace(r,b),hit=trace(r,b,contact);
 near(live.dx,hit.dx);near(live.dy,hit.dy);near(Math.abs(hit.dx/b.dx),180);
 assert.equal(hit.live,false);
});

test('an early armour hit translates the existing CV90 trail without drawing through its muzzle',()=>{
 const {game,b}=launch('eu',false,-1),{r}=fixture();
 b.range=23;
 updateBullets(game,.1);const t=game.traces[0];assert.ok(t);
 const surface={x:b.x+9,z:b.z+3,h:b.h+6};
 const f=trace(r,b),hit=trace(r,b,{...t,visibleArmorContact:surface});
 const expected=r.project(surface.x,surface.z,surface.h);
 near(f.x,b.originX);near(f.dx,hit.dx);near(f.dy,hit.dy);
 near(hit.x+hit.dx,expected.x);near(hit.y+hit.dy,expected.y);
});

test('infantry and heavy hand grenades keep the 2.6s fuse, damage, falloff, cover and one blast event',()=>{
 for(const heavy of [false,true]){
  const g=new Game({mode:'ArmorConflict',map:10,playerTeam:-1,seed:49});
  g.covers=[];g.units.length=g.supports.length=0;
  const u=g.spawnUnit(0,{x:1500,z:900,...(heavy?{supportRole:'heavy',weapon:'HeavyRPG'}:{})});
  u.cooldown=0;u.grenades=1;
  assert.equal(g.throwGrenade(u,{x:2000,z:900}),true);
  const gr=g.grenades[0];near(gr.ttl,2.6);
  for(let i=0;i<259;i++)g.updateGrenades(.01);
  assert.equal(g.grenades.length,1);
  Object.assign(gr,{x:2000,z:900,h:5,vx:0,vz:0,vh:0,ace:heavy});
  const targets=[0,117.5,-117.5,236].map(d=>g.spawnUnit(1,{x:gr.x+d,z:gr.z}));
  const hits=[],sounds=[];
  g.lineBlocked=(_,t)=>t===targets[2];g.hit=(t,d)=>hits.push(d);g.emit=type=>sounds.push(type);
  g.updateGrenades(.02);g.updateGrenades(.04);
  assert.equal(g.grenades.length,0);assert.equal(hits.length,3);
  near(hits[0],85);near(hits[1],42.5);near(hits[2],42.5*.35);
  assert.equal(sounds.filter(type=>type==='explosion').length,1);
  const blasts=g.effects.filter(e=>e.kind==='grenade');
  assert.equal(blasts.length,1);
  const e=blasts[0];assert.equal(e.type,'explosion');assert.equal(e.grenadeId,gr.id);
  assert.equal(e.radius,235);assert.equal(e.duration,e.life);
  assert.equal(!!e.aceImpact,heavy);
 }
});

test('grenade flash, hot fragments, falling ash and dust fade independently and deterministically',()=>{
 const {r,calls,saves}=fixture(),fixed=Object.freeze({type:'explosion',kind:'grenade',x:400,z:600,h:5,duration:1.12,grenadeId:702});
 const draw=(age,extra={})=>{
  calls.length=0;beginBattleLights(r);
  Renderer.prototype.effect.call(r,{...fixed,life:1.12-age,...extra});
  assert.equal(saves.length,0);assert.equal(r.ctx.globalAlpha,1);
  return {flash:r.lights.flashCount,sparks:r.lights.sparkCount,ink:[...calls]};
 };
 const hot=draw(.12),cool=draw(.79);
 assert.ok(hot.flash&&hot.sparks&&cool.ink.length);
 assert.equal(cool.flash+cool.sparks,0);
 assert.deepEqual(hot,draw(.12));
 assert.notDeepEqual(hot.ink,draw(.12,{grenadeId:703}).ink);
 assert.equal(draw(1.12).ink.length,0);
 assert.equal(draw(.13,{x:-260}).ink.length,0);
 r.graphics={effects:0,smoke:0,blastLight:0};const low=draw(.12);
 assert.ok(low.ink.length&&low.ink.length<hot.ink.length);
 assert.equal(low.flash+low.sparks,0);
});

test('four distinct carriers use the same registration for tyres, lamp glass, mirror and cargo',()=>{
 const patterns=new Set();
 for(const team of [0,1])for(const [supportFaction,model] of Object.entries(TRANSPORT_LAYOUT)){
  const {r,calls,saves}=fixture(.66);
  const v={x:1400,z:740,team,supportFaction,state:'arriving',trackDistance:0,cargo:Array(15)};
  const lens=headlampAnchor(r,v,supportFaction),p=r.project(v.x,v.z),scale=p.scale*TRANSPORT_SCALE;
  near(lens.x,Math.round(p.x)+(team?-1:1)*(model.lamp[0]-TRANSPORT_WIDTH/2)*scale);
  near(lens.y,Math.round(p.y)-(TRANSPORT_HEIGHT-model.lamp[1])*scale);
  assert.equal(model.wheels.length,['us','eu'].includes(supportFaction)?3:4);
  const render=(d,count)=>{
   calls.length=0;
   assert.equal(drawFactionTransport(r,{...v,trackDistance:d,cargo:Array(count)}),true);
   assert.equal(saves.length,0);
   assert.ok(calls.some(row=>row[0]==='scale'&&row[1]===scale*(team?-1:1)));
   assert.equal(calls.filter(row=>row[0]==='fillRect'&&row[2]<0&&row[3]===3&&row[4]===3).length,count);
   return calls.filter(row=>row[0]==='fillRect');
  };
  const parked=render(0,15);assert.deepEqual(parked,render(0,15));
  assert.notDeepEqual(render(-8,15),render(8,15));
  const empty=render(0,0);
  assert.equal(parked.length-empty.length,16);
  if(team===0)patterns.add(JSON.stringify(empty));
 }
 assert.equal(patterns.size,4);
});


test('AI Bradley and CV90 airbursts and their shockwaves stay on the last tracer pixel',()=>{
 for(const faction of ['us','eu'])for(const sign of [-1,1]){
  const {game,b}=launch(faction,false,sign,false,sign*.11),{r}=fixture(1.4);
  assert.ok(!b.manualCannon);
  for(let j=0;j<200&&game.bullets.length;j++)updateBullets(game,1/120);
  const e=game.effects.find(e=>e.type==='cannonExplosion');
  assert.ok(e&&e.h>0);
  const tip=trace(r,b,game.traces[0]);let center;
  const {x,y}=r.project(e.x,e.z,e.h);
  near(x,tip.x+tip.dx);near(y,tip.y+tip.dy);
  r.worldBoundsVisible=()=>true;r.poly=()=>{};
  r.groundRing=(cx,cz,radius,edge,fill,project)=>{center=project(cx,cz);};
  Renderer.prototype.effect.call(r,{...e,life:e.duration-.022});
  assert.ok(center);near(center.x,tip.x+tip.dx);near(center.y,tip.y+tip.dy);
 }
});
