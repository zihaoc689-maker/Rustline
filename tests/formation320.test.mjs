import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateUltimates} from '../ultimates.js';
import {snapshot,restore} from '../battle-archive.js';
import {bomberHatch,cargoPose,cargoRamp} from '../ultimate-air-mounts.js';
import {spaceTideMovement} from '../tide-movement.js';

function start(faction,team,map,z){
 const g=new Game({mode:map===9?'Monster':'ArmorConflict',map,seed:1310+map,
  leftFaction:faction,rightFaction:faction,playerTeam:team,playerLane:1,
  coalitionLanes:['Russia',faction,'Europe'].map((f,i)=>i!==1&&f===faction?'US':f)});
 g.state.time=181;
 g.state.support.points[g.coalition?1:team]=5000;
 const result=g.requestSupport(team,'nuke',{x:g.width/2,z:z??g.depth/2},g.coalition?faction:undefined);
 assert.equal(result.ok,true,result.reason);
 return g;
}
const advance=(g,t)=>{g.state.time+=t;updateUltimates(g,t)};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);

test('High delta formation stays rigid from approach to exit. Drops remain forward and cover the entire 12 seconds.',()=>{
 for(const map of [9,10,11,12])for(const team of map===9?[0]:[0,1]){
  const g=start('US',team,map);
  const u=g.state.ultimates[0],dir=team?-1:1;
  const [north,lead,south]=u.planes;
  assert.deepEqual(u.planes.map(a=>a.h),[463,424,385].map(a=>a*1.3));
  const gap=dir*(lead.x-north.x);
  assert.ok(gap>795&&gap<1100);near(lead.z,g.depth/2);
  assert.ok(north.impactStart>lead.impactStart);
  near(lead.impactStart,7);near(north.impactEnd,19);near(south.impactEnd,19);
  let t=0;
  for(const goal of [4,7,8.125,11,14.175,16.8,18.1,19,21]){
   advance(g,goal-t);t=goal;
   near(north.x,south.x);near(dir*(lead.x-south.x),gap);
   for(const b of u.bombs){
    const plane=u.planes[b.frame],x=plane.startX+(b.at-plane.firstShotAt)*plane.speed;
    const hatch=bomberHatch({...plane,x},b.side);
    near(hatch.x,b.fromX);near(hatch.h,b.fromH);near(hatch.z,b.fromZ);
    assert.ok((b.x-b.fromX)*dir>0);
   }
  }
  assert.equal(u.dropped,576);assert.equal(u.impacts,576);
 }
});
test('C-130J higher altitudes preserve each release origin and the shield landing site',()=>{
 for(const side of [0,1]){
  const g=start('Europe',side,10),u=g.state.ultimates[0];
  for(const n of u.nodes){
   const p=u.planes[n.index];near(p.h,(340+n.index*42)*1.30);
   advance(g,n.dropAt-u.age);
   const hatch=cargoRamp(p),start=cargoPose(u,n);
   near(start.x,hatch.x);near(start.z,hatch.z);near(start.h,hatch.h);
   const end=cargoPose({...u,age:u.warning},n);
   near(end.x,n.x);near(end.z,n.z);near(end.h,0);
  }
 }
});
test('The 120-person assault remains simultaneous, staggered, and spread, including the tower base',()=>{
 for(const map of [9,10,11,12])for(const side of map===9?[0]:[0,1])for(const lane of [0,1,2]){
  const g=start('BrokenBanner',side,map,[510,1660,3070][lane]),u=g.state.ultimates[0];
  advance(g,6);
  const troops=g.units.filter(a=>a.ultimateId===u.id),main=troops.filter(a=>a.tideLane===lane);
  assert.equal(troops.length,120);assert.equal(main.length,72);
  const width=key=>Math.max(...main.map(a=>a[key]))-Math.min(...main.map(a=>a[key]));
  assert.ok(width('x')>685);assert.ok(width('z')>708);
  assert.ok(troops.every(a=>a.x>0&&a.x<g.width&&a.z>0&&a.z<g.depth));
  if(g.coalition)assert.equal(new Set(troops.map(a=>JSON.stringify(a.towerDefensePoint))).size,120);
 }
});
test('Moving tide troops steer apart, do not reverse, and reproduce their spacing after a save',()=>{
 const g=start('BrokenBanner',0,10);advance(g,6);
 const [a,b]=g.units.filter(a=>a.ultimateKind==='tide');
 g.units=[a,b];Object.assign(a,{x:70,z:1250});Object.assign(b,{x:70,z:1273});
 const left=spaceTideMovement(g,a,1,0),right=spaceTideMovement(g,b,1,0);
 assert.ok(left.z<0&&right.z>0&&left.x>.4&&right.x>.4);
 const copy=restore(new Game(g.config),structuredClone(snapshot(g)));
 assert.deepEqual(spaceTideMovement(copy,copy.units[0],1,0),left);
});
