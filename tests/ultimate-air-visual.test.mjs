import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadUltimateImages,ultimateImage} from '../ultimate-assets.js';
import {drawUltimateAirThumbnail,drawUltimateAir} from '../ultimate-air-art.js';
import {paintAircraft,paintDrone} from '../ultimate-air-sprites.js';
import {AIR_MOUNTS,cargoPose,cargoRamp,bomberHatch,droneGunBase,droneMuzzle} from '../ultimate-air-mounts.js';

// Canvas recorder with real transform composition. Exercise registered image
// coordinates in Node even when the desktop browser is unavailable.
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
function recorder(){
 let m=[1,0,0,1,0,0],stack=[];
 const context={globalAlpha:1,images:[],lines:[],
  save(){stack.push([m.slice(),this.globalAlpha]);},
  restore(){[m,this.globalAlpha]=stack.pop();},
  translate(x,y){m[4]+=x*m[0]+y*m[2];m[5]+=x*m[1]+y*m[3];},
  scale(x,y){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y;},
  rotate(t){const [a,b,c,d]=m,u=Math.cos(t),v=Math.sin(t);
   m[0]=a*u+c*v;m[1]=b*u+d*v;m[2]=c*u-a*v;m[3]=d*u-b*v;
  },
  drawImage(img,...args){assert.ok(img&&m.every(Number.isFinite)&&args.every(Number.isFinite));this.images.push({img,args,m:m.slice()});},
  moveTo(x,y){this.lines.push({x,y});},
 };
 return new Proxy(context,{get:(t,k)=>t[k]??(()=>{})});
}
function transform({m},x,y){return {x:m[0]*x+m[2]*y+m[4],y:m[1]*x+m[3]*y+m[5]};}
const project=(p,scale)=>({x:725+scale*p.x,y:557+scale*(p.z*.68-p.h),scale});
test.before(async()=>{
 globalThis.Image=class {
  set src(s){const data=readFileSync(new URL(s));this.width=data.readUInt32BE(16);this.height=data.readUInt32BE(20);this.onload();}
 };
 globalThis.OffscreenCanvas=class {
  constructor(width,height){Object.assign(this,{width,height});this.ctx=recorder();}
  getContext(){return this.ctx;}
 };
 await loadUltimateImages();
});
test.after(()=>{delete globalThis.Image;delete globalThis.OffscreenCanvas;});

test('support thumbnails use the PNG sources and the three-ship B-2 formation',()=>{
 for(const [kind,key,count,dimensions] of [['rolling','b2',3,[1842,854]],['aegis','c130j',1,[1842,854]],['swarm','drone',3,[1774,887]]]){
  const c=recorder(),img=ultimateImage(key);assert.deepEqual([img.width,img.height],dimensions);
  drawUltimateAirThumbnail(c,kind,14,9,452,166);
  assert.equal(c.images.filter(a=>a.img===img).length,count);
 }
});
test('changing heading keeps aircraft cargo sockets, both B-2 trails and drop positions aligned',()=>{
 for(const direction of [-1,1])for(const scale of [.46,1.3]){
  const p={x:12,z:18,h:370,index:0,direction,model:'b2',visible:true};
  const c=recorder(),r={ctx:c,width:1450,height:920,project:(x,z,h=0)=>project({x,z,h},scale)};
  drawUltimateAir(r,{age:1,kind:'rolling',planes:[p],bombs:[],pulses:[]});
  const plane=c.images.find(i=>i.img===ultimateImage('b2'));
  assert.ok(plane);
  for(const [i,[x,y]] of [[1494,169],[1484,705]].entries()){
   const a=transform(plane,x,y),trail=c.lines[i*10];
   near(a.x,trail.x);near(a.y,trail.y);
  }
  const middle=project(bomberHatch(p),scale),door=transform(plane,833,515);
  near(door.x,middle.x);near(door.y,middle.y);
  const ship={...p,model:'c130j'},q=project(ship,scale),ramp=cargoRamp(ship);
  const context=recorder();paintAircraft(context,ship,q,2.35);
  const aft=transform(context.images[0],1396,542);
  const drop=cargoPose({age:2.35,warning:6},{dropAt:2.35,x:ramp.x+direction*400,z:ship.z,fromX:ramp.x,fromH:ramp.h});
  near(aft.x,project(drop,scale).x);near(aft.y,project(drop,scale).y);
 }
});
test('C-130J has four animated six-blade propellers and readable text and serial on the reverse pass',()=>{
 const draw=t=>{
  const c=recorder();paintAircraft(c,{model:'c130j',direction:1},{x:40,y:20,scale:.84},t);
  const stencils=c.images.filter(a=>a.args[0]===373||a.args[0]===1580);
  assert.equal(stencils.length,2);assert.ok(stencils.every(a=>a.m[0]>0));
  return c.images.filter(a=>a.img.width===50&&a.img.height===86).map(a=>a.m);
 };
 const before=draw(.01),after=draw(.063);
 assert.equal(before.length,24);assert.equal(after.length,24);
 assert.ok(before.every((m,i)=>Math.abs(m[0]-after[i][0])>1e-7));
});
test('quadrotor weapon rotates rigidly about its mount, with the visible muzzle at the actual firing point',()=>{
 for(const facing of [-1,1])for(const scale of [.5,1,2.1])for(const pitch of [-1.4,-.6,.25]){
  const d={x:222,z:167,h:288,id:2,facing,heading:(facing===1?0:Math.PI)+.21,pitch},c=recorder();
  const base=project(droneGunBase(d),scale),tip=project(droneMuzzle(d),scale);
  paintDrone(c,d,project(d,scale),base,tip,.06);
  const gun=c.images[0],p=transform(gun,0,0),muzzle=transform(gun,400-AIR_MOUNTS.drone.cx,0);
  near(base.x,p.x);near(base.y,p.y);near(tip.x,muzzle.x);near(tip.y,muzzle.y);
  assert.equal(c.images.filter(a=>a.img===ultimateImage('drone')).length,4);
 }
});

function drawStation(team,age,node,shield,pulses=[],scale=1,reduced=false){
 const n={x:0,z:0,h:0,hp:4500,index:0,landed:true,...node};
 const u={kind:'aegis',team,phase:age>=6?'active':'warning',age,warning:6,charges:1,stored:1720,
  shield,planes:[],nodes:[n],pulses};
 const c=recorder(),before=structuredClone(u);
 const r={ctx:c,width:1450,height:1000,scale,massBattle:reduced,
  project:(x,z,h=0)=>project(typeof x==='object'?x:{x,z,h},scale)};
 drawUltimateAir(r,u);assert.deepEqual(u,before);assert.equal(c.globalAlpha,1);
 return c;
}
test('Aegis air pallet leaves either tail ramp, descends under canopy and unfolds into the powered station',()=>{
 for(const team of [0,1]){
  const dir=team?-1:1,at=2.73;
  const exit=cargoRamp({x:-dir*227.2,z:0,h:496.6,direction:dir});
  const n={landed:false,fromX:exit.x,fromZ:exit.z,fromH:exit.h,dropAt:at};
  assert.equal(drawStation(team,at-.001,n,36000).images.length,0);
  const packed=drawStation(team,at,n,36000);
  assert.equal(packed.images.length,2);
  const base=transform(packed.images[0],0,0),door=project(exit,1);
  near(base.x,door.x);near(base.y,door.y);
  const chute=drawStation(team,3.55,n,36000);
  assert.ok(chute.images.length>packed.images.length&&chute.lines.length>=6);
  const rising=drawStation(team,5.95,{},36000);
  const active=drawStation(team,6.9,{},36000);
  assert.ok(active.images.length>rising.images.length);
  assert.ok(active.lines.length>rising.lines.length);
  const destroyed=drawStation(team,8,{hp:0},36000);
  assert.equal(destroyed.images.length,1);
 }
});
test('Aegis fires from the recoiling rail tip at either heading, even for steep shots and changed zoom',()=>{
 for(const team of [0,1])for(const dz of [-700,225])for(const scale of [.53,2.05]){
  const dir=team?-1:1;
  const rail={type:'rail',x:0,z:0,h:97,tx:512*dir,tz:dz,th:36,born:12,duration:.55};
  const c=drawStation(team,12.09,{aim:dir,fireAt:12},0,[rail],scale);
  const beam=c.lines[0],pivot=project(rail,scale);
  const muzzle=c.images.find(image=>{
   const q=transform(image,46,0);return Math.hypot(beam.x-q.x,beam.y-q.y)<1e-6;
  });
  assert.ok(muzzle,'beam must originate at the visible end of the rails');
  const target=project({x:rail.tx,z:rail.tz,h:rail.th},scale);
  near((beam.x-pivot.x)*(target.y-pivot.y),(beam.y-pivot.y)*(target.x-pivot.x));
 }
});
test('Aegis weak-field fractures and local interception flashes use fewer paths in mass battles',()=>{
 const pulses=Array.from({length:55},(_,i)=>({type:'shield',x:120+i,z:44,h:68,born:14,duration:.38}));
 const full=drawStation(0,14.1,{hp:800},4500,pulses);
 const light=drawStation(0,14.1,{hp:800},4500,pulses,1,true);
 assert.ok(full.lines.length>light.lines.length&&full.lines.length<500);
 const repeat=drawStation(0,14.1,{hp:800},4500,pulses);
 assert.deepEqual(repeat.lines,full.lines);
});
