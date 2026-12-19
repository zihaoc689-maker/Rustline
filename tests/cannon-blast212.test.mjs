import test from 'node:test';
import assert from 'node:assert/strict';
import {drawCannonBlast} from '../vehicle-art.js';
import {Renderer} from '../renderer.js';

function fixture(scale=.8){
 const ops=[],stack=[],ctx={globalAlpha:.52,save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();}};
 const add=(type,...args)=>{
  const check=v=>{if(typeof v==='number')assert.ok(Number.isFinite(v));else if(Array.isArray(v))v.forEach(check);else if(v&&typeof v==='object')Object.values(v).forEach(check);};
  args.forEach(check);assert.ok(ctx.globalAlpha>=0&&ctx.globalAlpha<=1);
  ops.push({type,args,alpha:ctx.globalAlpha});
 };
 const r=Object.assign(Object.create(Renderer.prototype),{ctx,width:2000,height:1000,pixelStep:1,
  project:(x,z,h=0)=>({x:x*scale,y:(z*.68-h)*scale,scale}),rect:(...a)=>add('pixel',...a),
  groundRing:(x,z,radius,color,fill)=>add('ring',x,z,radius,color,fill),poly:(...a)=>add('chip',...a),line:(...a)=>add('streak',...a)});
 return {ops,r};
}

function snapshot(t,weapon='AbramsCannon',scale=.8,zoom=1){
 const {r,ops}=fixture(scale),rapid=weapon==='BMPTAutocannon',duration=rapid?.34:.55;
 r.camera={zoom};
 const e=Object.freeze({type:'cannonExplosion',weapon,x:950,z:380,radius:rapid?110:260,duration,life:(1-t)*duration});
 const stats=drawCannonBlast(r,e);
 assert.equal(r.ctx.globalAlpha,.52,'the next world draw keeps its opacity');
 return {stats,ops};
}

test('main cannon explosion evolves from an expanding bright ring and layered fire into drifting smoke',()=>{
 const early=snapshot(.16),mid=snapshot(.38),late=snapshot(.77);
 assert.equal(early.stats.kind,'cannon');
 assert.ok(early.stats.shockRadius>40&&mid.stats.shockRadius>early.stats.shockRadius);
 assert.ok(early.ops.some(op=>op.type==='pixel'&&op.args.at(-1)==='#fffbea'));
 assert.ok(early.stats.flame>=8&&early.stats.debris>=6&&early.stats.sparks>20);
 assert.ok(mid.ops.some(op=>op.type==='ring'&&op.args[3]==='#ffe0a1'));
 assert.ok(late.stats.smoke>0&&late.stats.dust>0&&late.stats.flame===0&&late.stats.shockRadius===0);
 assert.ok(late.ops.some(op=>op.type==='pixel'&&op.args.at(-1)==='#3f3b37'&&op.alpha>0));
 assert.ok(!late.ops.some(op=>op.type==='pixel'&&op.args.at(-1)==='#ffe3a0'));
 assert.deepEqual(snapshot(1).ops,[]);
});
test('overview zoom reduces blast dust, smoke and fragments while keeping timing and impact sparks',()=>{
 const near=snapshot(.18),wide=snapshot(.18,'AbramsCannon',.5,.6);
 assert.equal(wide.stats.shockRadius,near.stats.shockRadius);
 assert.equal(wide.stats.sparks,near.stats.sparks);
 assert.equal(wide.stats.flame,near.stats.flame);
 assert.equal(wide.stats.smoke,near.stats.smoke*.5);
 assert.equal(wide.stats.dust,near.stats.dust*.5);
 assert.ok(wide.stats.debris<near.stats.debris);
 assert.ok(wide.ops.length<near.ops.length);
});

test('rapid autocannon blasts stay light and the pixel sequences are deterministic at different camera scales',()=>{
 const main=snapshot(.27),rapid=snapshot(.27,'BMPTAutocannon');
 assert.equal(rapid.stats.kind,'autocannon');
 assert.ok(rapid.stats.shockRadius<main.stats.shockRadius*.55);
 assert.ok(rapid.stats.sparks<main.stats.sparks/2&&rapid.stats.debris===0&&main.stats.debris>0);
 for(const scale of [.42,1.3,1.8]){
  assert.deepEqual(snapshot(.27,'BradleyCannon',scale),snapshot(.27,'BradleyCannon',scale));
  assert.equal(snapshot(.27,'BradleyCannon',scale).stats.smoke,main.stats.smoke);
 }
 const {r,ops}=fixture();r.effect({type:'cannonExplosion',x:900,z:450,radius:240,duration:.55,life:.36});
 assert.ok(ops.some(op=>op.type==='chip')&&ops.some(op=>op.type==='ring')&&ops.some(op=>op.type==='streak'));
 ops.length=0;
 r.effect({type:'cannonExplosion',x:6000,z:450,radius:240,duration:.55,life:.36});
 assert.deepEqual(ops,[]);
});
test('cannon shockwaves use the visible armor contact when it differs from the collision point',()=>{
 const {r,ops}=fixture();
 r.groundRing=Renderer.prototype.groundRing;
 const visibleArmorContact={x:900,z:355,h:122};
 const effect={type:'cannonExplosion',weapon:'BradleyCannon',x:945,z:380,h:95,radius:120,
  duration:.55,life:.47,visibleArmorContact};
 r.effect(effect);
 const rings=ops.filter(op=>op.type==='chip'&&op.args[0].length===40);
 assert.equal(rings.length,3);
 const contact=r.project(visibleArmorContact.x,visibleArmorContact.z,visibleArmorContact.h);
 for(const {args:[points]} of rings){
  const origin={x:(points[0].x+points[20].x)/2,y:(points[0].y+points[20].y)/2};
  assert.ok(Math.hypot(origin.x-contact.x,origin.y-contact.y)<.001);
 }
});
