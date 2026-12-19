import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {BULLET_SPEEDS} from '../ballistics.js';
import {drawProjectile,COAX_TRACER_STYLE} from '../vehicle-art.js';
import {drawMissileBlast} from '../missile-art.js';
import {Renderer} from '../renderer.js';
import {MISSILE_RULES,updateTacticalSupport} from '../tactical-support.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function renderer(scale=1){
 const calls=[],state={globalAlpha:1},stack=[],ctx=new Proxy(state,{get(o,k){if(k==='save')return()=>{stack.push(o.globalAlpha);calls.push(['save']);};if(k==='restore')return()=>{o.globalAlpha=stack.pop();calls.push(['restore']);};if(k in o)return o[k];return(...args)=>{args.filter(v=>typeof v==='number').forEach(v=>assert.ok(Number.isFinite(v),k));calls.push([k,...args]);};},set(o,k,v){if(typeof v==='number')assert.ok(Number.isFinite(v),k);o[k]=v;return true;}});
 const r={ctx,clock:1,snap:Math.round,project:(x,z,h=0)=>({x:x*scale,y:z*.68*scale-h*scale,scale}),line:(a,b,color,width)=>calls.push(['line',a,b,color,width]),rect:(...v)=>calls.push(['rect',...v]),poly:(...v)=>calls.push(['poly',...v]),groundRing:(...v)=>calls.push(['ring',...v])};return {r,calls};
}
function bullet(distance=200,dx=1,dz=0){const startH=66,targetH=65,aimDistance=600,originX=500,originZ=400,h=d=>startH+(targetH-startH)*Math.min(1,d/aimDistance);return {weapon:'AbramsCoax',visual:'hmg',originX,originZ,x:originX+dx*distance,z:originZ+dz*distance,h:h(distance),distance,dx,dz,startH,targetH,aimDistance,trail:Array.from({length:14},(_,i)=>{const d=distance*i/13;return {x:originX+dx*d,z:originZ+dz*d,h:h(d)};})};}

test('coaxial traces retain their extended tail with the original HMG thickness at every zoom',()=>{
 for(const scale of [.4,1,1.5]){const {r,calls}=renderer(scale),b=bullet(),shape=drawProjectile(r,b),body=calls.find(c=>c[0]==='line'&&c[3]==='#f0c779');assert.equal(shape.length,110);assert.equal(shape.bodyWidth,2);assert.ok(shape.trailSegments>1);near(Math.hypot(body[2].x-body[1].x,(body[2].y-body[1].y)),Math.hypot(110*scale,110/600*scale));assert.ok(calls.filter(c=>c[0]==='line'&&c[3]==='#c99b58').every(c=>c[4]===2));
  calls.length=0;drawProjectile(r,{...b,weapon:'AbramsRemote'});const remote=calls.find(c=>c[0]==='line'),remoteBody=calls.find(c=>c[0]==='line'&&c[3]==='#e8c580');assert.equal(remote[4],shape.glowWidth);assert.equal(remoteBody[4],shape.bodyWidth);assert.ok(Math.abs(remote[2].x-remote[1].x)<shape.length*scale);
  calls.length=0;Renderer.prototype.trace.call(r,{weapon:'AbramsCoax',x0:b.x-110,z0:b.z,h0:b.h,x1:b.x,z1:b.z,h1:b.h,life:.075});assert.deepEqual(calls.filter(c=>c[0]==='line').map(c=>c[4]),[remote[4],remoteBody[4]]);
 }
});

test('short and reversed coax tails never extend behind their real origin and preserve actual flight height',()=>{
 for(const [dx,dz]of [[1,0],[-1,0],[.8,.6],[-.8,-.6]])for(const distance of [0,12,80,200,500]){const {r}=renderer(),b=bullet(distance,dx,dz),shape=drawProjectile(r,b);assert.ok(shape.length<=distance);for(const p of [...shape.trailWorld,shape.tailWorld]){const traveled=(p.x-b.originX)*dx+(p.z-b.originZ)*dz;assert.ok(traveled>=-1e-7);assert.ok(traveled<=distance+1e-7);near(p.h,b.startH+(b.targetH-b.startH)*Math.min(1,traveled/b.aimDistance));assert.ok(Math.hypot(p.x-b.x,p.z-b.z)<=COAX_TRACER_STYLE.trailLength+1e-7);}}
});

test('actual coax bullets retain fourteen history points and a bounded local impact tail at the new speed',()=>{
 const g=new Game({mode:'Battle',map:1,playerTeam:-1,seed:1304});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
 const actor={id:'coax',team:0,x:500,z:600,h:0,hp:1,state:'idle',faction:'Normal',kind:'human',weapon:'AbramsCoax',ammo:100,magSize:100,cooldown:0,muzzleForward:150,muzzleHeight:66};assert.equal(g.fire(actor,{x:4000,z:600}),true);const b=g.bullets[0];assert.equal(b.damage,38);assert.equal(b.speed,3000);assert.equal(b.range,1350);for(let i=0;i<20;i++)g.updateBullets(.005);assert.equal(b.trail.length,14);g.updateBullets(1);assert.equal(g.bullets.length,0);const trace=g.traces.at(-1);assert.equal(trace.weapon,'AbramsCoax');assert.equal(trace.life,.075);near(Math.hypot(trace.x1-trace.x0,trace.z1-trace.z0),110);assert.ok(trace.x0>=b.originX);near(trace.h0,b.startH+(b.targetH-b.startH)*Math.min(1,(b.distance-110)/b.aimDistance));assert.deepEqual(WEAPONS.AbramsCoax.damage,[30,45]);assert.equal(WEAPONS.AbramsCoax.rate,8);assert.equal(WEAPONS.AbramsCoax.spread,.025);assert.equal(BULLET_SPEEDS.AbramsCoax,3000);
});

test('missile blasts restore drawing alpha and bound the staged particles throughout their lifetime',()=>{
 for(const life of [1.5,1.35,.9,.3,.01]){const {r}=renderer();r.ctx.globalAlpha=.43;const shape=drawMissileBlast(r,{x:500,z:500,life,duration:1.5,radius:300,sourceId:5});assert.equal(r.ctx.globalAlpha,.43);assert.equal(shape.debris,24);assert.equal(shape.dustPuffs,12);assert.ok(shape.smokePuffs<=18&&shape.fireballs<=9);}
});

test('air-to-ground missile fireballs rise above vehicle missile fireballs with the same blast footprint',()=>{
 const game=new Game({mode:'Battle',map:1,playerTeam:-1,seed:273});
 game.state.support.points[0]=80;
 assert.ok(game.requestSupport(0,'missile',{x:game.width/2,z:game.depth/2}).ok);
 updateTacticalSupport(game,MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS+.001);
 const effect=game.effects.find(e=>e.type==='missileExplosion');
 assert.equal(effect.airToGround,true);
 const {r,calls}=renderer(),blast={...effect,life:effect.duration*.7};
 const fireTop=()=>Math.min(...calls.filter(c=>c[0]==='rect'&&['#ab582d','#ffe1a0'].includes(c[5])).map(c=>c[2]));
 const air=drawMissileBlast(r,blast),airTop=fireTop(),rings=calls.filter(c=>c[0]==='ring');
 calls.length=0;
 const ground=drawMissileBlast(r,{...blast,airToGround:false});
 assert.ok(fireTop()-airTop>70);
 assert.equal(ground.shockRadius,air.shockRadius);
 assert.deepEqual(calls.filter(c=>c[0]==='ring'),rings);
});


test('guided airbursts center the flash and pressure rings on the missile altitude',()=>{
 for(const weapon of [undefined,'WZ10_HeavyMissile']){
  const {r,calls}=renderer();
  const event={x:650,z:510,h:240,duration:1.5,life:1.45,radius:300,sourceId:8,weapon};
  const expected=r.project(event.x,event.z,event.h);
  drawMissileBlast(r,event);
  const rings=calls.filter(([kind])=>kind==='ring');
  assert.equal(rings.length,weapon?3:2);
  for(const ring of rings)assert.deepEqual(ring[6](event.x,event.z),expected);
  assert.ok(calls.every(([kind])=>kind!=='poly'),'an airburst leaves no ground scorch');
  const flash=calls.find(call=>call[0]==='rect'&&call[5]===(weapon?'#fffdeb':'#fff7ce'));
  assert.ok(flash);
  near(flash[1]+flash[3]/2,expected.x);
  near(flash[2]+flash[4]/2,expected.y);
 }
});
