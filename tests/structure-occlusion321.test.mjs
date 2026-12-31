import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,rayBox} from '../engine.js';
import {bulletHeightAt,spawnBullets,terrainLineBlocked} from '../ballistics.js';
import {Renderer} from '../renderer.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {structureContact} from '../structure-occlusion.js';

function fixture(map,dir,faction='US'){
 const g=new Game({mode:'ArmorConflict',map,leftFaction:faction,rightFaction:'Russia',playerTeam:0,seed:321});
 const c=g.covers.find(o=>o.kind===(map===11?'rubble':'coolingBank'));
 Object.assign(g,{units:[],covers:[c],vehicles:[],supports:[],supplyStations:[],effects:[]});
 g.state.paused=false;
 g.spectate();
 g.random=()=>.5;
 const r=new Renderer({clientWidth:1440,clientHeight:820,style:{},getContext:()=>({}),addEventListener(){}},g,{frames:{},atlas:{}});
 const edge=c.x-dir*c.w/2,rear=c.z-c.d/2;
 Object.assign(r.camera,{x:edge-dir*240,z:rear+150,zoom:1});
 r.resize();
 return {g,c,r,edge,rear};
}

function expectDirectHit(g,round,target,dt){
 const hp=target.hp;
 g.bullets=[round];
 for(let i=0;i<160&&g.bullets.length;i++)g.updateBullets(dt);
 const impact=g.events.findLast(e=>e.type==='bulletImpact'&&e.weapon===round.weapon);
 assert.equal(impact?.targetId,target.id);
 assert.equal(impact.coverId,undefined);
 assert.ok(target.hp<hp);
}

test('a ground rifleman can shoot across the upper rim at a soldier above the roof, but not through its side',()=>{
 for(const map of [10,11])for(const dir of [1,-1])for(const clear of [true,false]){
  const {g,c,r,edge,rear}=fixture(map,dir);
  // Choose the line so the AK round overlaps the ground rectangle by 3 units
  // in the grazing case. The target stands entirely above the building.
  const gap=145,overlap=clear?3:39;
  const shooter=g.spawnUnit(0,{weapon:'AK',x:edge-dir*460,z:rear+overlap+(gap+overlap)*4.6});
  const target=g.spawnUnit(1,{x:edge+dir*100,z:rear-gap});
  const top=map===10?r.project(c.x,c.z-57,c.h+4):r.project(c.x,rear,c.h);
  assert.ok(r.project(target).y<top.y);
  shooter.cooldown=0;
  assert.ok(g.fire(shooter,target));
  const [round]=g.bullets,entry=rayBox(round.x,round.z,round.dx,round.dz,c);
  const hitZ=round.z+round.dz*entry,hitH=bulletHeightAt(round,entry);
  assert.ok(Math.abs(hitZ-rear-overlap)<.001);
  const eaveH=map===10?c.h*.52:c.h;
  assert.ok(hitH>eaveH);
  assert.equal(r.project(edge,hitZ,hitH).y<r.project(edge,rear,eaveH).y,clear);
  assert.equal(g.lineBlocked(shooter,target),!clear);
  assert.equal(terrainLineBlocked(g,shooter,target),!clear);
  if(clear)expectDirectHit(g,round,target,dir>0?1:1/120);
  else{
   const hp=target.hp;
   g.updateBullets(1);
   assert.equal(g.events.findLast(e=>e.type==='bulletImpact')?.coverId,c.id);
   assert.equal(target.hp,hp);
  }
 }
});

test('manual tank and IFV sights clear the cooling tower toward the same visible infantry pixel in either direction',()=>{
 for(const kind of ['tank','armor'])for(const faction of ['US','Russia','Europe'])for(const dir of [1,-1]){
  const {g,c,r,edge,rear}=fixture(10,dir,faction);
  const x=edge-dir*620,z=rear+224;
  let v;
  if(kind==='tank')v=g.spawnUnit(0,{kind,x,z,targetX:x,targetZ:z});
  else{
   g.state.support.points[0]=2000;
   assert.ok(g.requestSupport(0,'armor',{x,z}).ok);
   v=g.supports[0];
   Object.assign(v,{x,z});
   for(const gun of v.autocannons??[v.cannon,v.machineGun]){
    if(gun)Object.assign(gun,{x,z:z+(gun.zOffset??0)});
   }
  }
  Object.assign(v,{deploymentComplete:true,systemsReady:0});
  assert.ok(g.control(v));
  const target=g.spawnUnit(1,{x:edge+dir*238,z:rear-130});
  target.hp=target.maxHp=5000;
  const cursor=r.project(target.x,target.z,65),aim=r.aimWorldAt(cursor.x,cursor.y);
  for(let i=0;i<105;i++){
   const input={aim,fire:i>=99};
   if(kind==='tank')updateTank(g,v,1/60,input);
   else updateTacticalSupport(g,1/60,input);
  }
  const round=g.bullets.find(b=>b.weapon===v.cannon.weapon);
  assert.ok(round);
  const entry=rayBox(round.x,round.z,round.dx,round.dz,c);
  assert.ok(entry>0&&entry<round.aimDistance);
  const roof=r.project(c.x,c.z-57,c.h+4);
  assert.ok(r.project(target).y<roof.y);
  assert.ok(r.project(edge,round.z+entry*round.dz,bulletHeightAt(round,entry)).y<roof.y);
  expectDirectHit(g,round,target,dir>0?1/120:1);
 }
});

test('a tank muzzle may extend across a low roof, while the same guns aimed through the facade are blocked',()=>{
 for(const slot of ['remote','coax','cannon'])for(const dir of [1,-1])for(const clear of [true,false]){
  const {g,c,edge,rear}=fixture(11,dir);
  const x=edge-dir*64,z=rear+(clear?1:160);
  const tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
  const gun=tank[slot];
  // Place the pivot near the wall independently of the spawn clearance.
  Object.assign(tank,{x,z});
  Object.assign(gun,{x,z});
  const target=g.spawnUnit(1,{x:edge+dir*560,z:z-(slot==='remote'?118:52)});
  target.hp=target.maxHp=5000;
  assert.equal(g.lineBlocked(gun,target),!clear);
  spawnBullets(g,gun,gun.weapon,{x:target.x,z},dir>0?0:Math.PI,0);
  const [round]=g.bullets;
  if(clear){
   assert.equal(round.muzzleClipped,false);
   if(slot==='cannon')assert.ok((round.x-edge)*dir>150);
   expectDirectHit(g,round,target,1/60);
  }else{
   assert.ok((round.x-edge)*dir<0);
   g.updateBullets(1);
   assert.equal(g.events.findLast(e=>e.type==='bulletImpact')?.coverId,c.id);
   assert.equal(target.hp,target.maxHp);
  }
 }
});

test('a descending shot hits inside the roof footprint in one long frame or several short frames',()=>{
 const {g,r}=fixture(10,1);
 const wall={x:1400,z:1100,w:400,d:200,h:100,terrainSolid:true};
 const roof=r.project(wall.x,1000,wall.h);
 for(const dx of [-1,1]){
  const b={x:wall.x-dx*300,z:1005,dx,dz:0,startH:175,targetH:65,aimDistance:280};
  const entry=rayBox(b.x,b.z,dx,b.dz,wall);
  const hit=structureContact(b,wall,g.depth,entry,600);
  assert.ok(hit>entry&&hit<b.aimDistance);
  assert.ok(Math.abs(r.project(wall.x,b.z,bulletHeightAt(b,hit)).y-roof.y)<.0001);
  assert.equal(structureContact(b,wall,g.depth,entry,hit-.1),Infinity);
  const stepped={...b,x:b.x+dx*150,distance:150};
  assert.ok(Math.abs(150+structureContact(stepped,wall,g.depth,0,90)-hit)<.0001);
  const front={...b,x:wall.x,z:1300,dx:0,dz:-1,h:45,startH:45};
  assert.equal(structureContact(front,wall,g.depth,100,450),100);
 }
});
