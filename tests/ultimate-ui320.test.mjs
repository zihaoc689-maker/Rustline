import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {ultimateTarget} from '../ultimates.js';
import {ultimateCommands,drawUltimateMap,drawUltimateTarget,drawUltimateHints,ownedUltimate} from '../ultimate-overlay.js';
import {ultimatePreview,confirmUltimate,ultimateInstructions} from '../ultimate-ui.js';
import {activeSupports} from '../tactical-map.js';

const battle=()=>new Game({mode:'ArmorConflict',map:10,playerTeam:0,ultimateMode:'faction',seed:320});
const aim=(kind,props={})=>({kind:'nuke',team:0,ultimateKind:kind,fixedPoints:[],...props});
const plan=(g,t,p,from=null)=>ultimatePreview(g,t,p,from,ultimateTarget);

test('Automatic calls ignore cursor, area and drag direction, with no follow-up targets',()=>{
 const g=battle(),p={x:500,z:200},q={x:820,z:330};
 for(const kind of ['rolling','swarm']){
  const n=plan(g,aim(kind),p,q);
  assert.equal(n.x,g.width/2);assert.equal(n.z,g.depth/2);assert.equal(n.dir,1);
  assert.deepEqual(ultimateCommands(g,{...n,phase:'active',kind}),[]);
  if(kind==='rolling')assert.deepEqual(n.area,{x:n.x,z:n.z,width:g.width,depth:g.depth});
  else assert.equal(n.points.length,3);
 }
});

test('Aegis stages exactly three snapped positions before authorizing the purchase',()=>{
 const g=battle(),t=aim('aegis');
 let payload;
 for(const [i,p] of [{x:1700,z:400},{x:1800,z:2100},{x:6200,z:2600}].entries()){
  assert.ok(ultimateInstructions(t).includes((i+1)+' / 3'));
  const v=plan(g,t,p);
  assert.equal(v.points.length,i+1);
  assert.equal(v.fixed,i);assert.deepEqual(v.points.slice(0,i),t.fixedPoints);
  payload=confirmUltimate(g,t,v);
  if(i<2)assert.equal(payload,null);
 }
 assert.equal(payload.points.length,3);
 const applied=ultimateTarget(g,0,'aegis',payload);
 for(const [i,p] of applied.points.entries()){
  const q=payload.points[i];assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<1e-6);
 }
 const fire=aim('aegis',{orderId:104,group:3});
 const order=confirmUltimate(g,fire,plan(g,fire,{x:3500,z:1200}));
 assert.deepEqual([order.x,order.z],[3500,1200]);
});

test('UI blocks unavailable follow-up commands and never takes over an allied coalition call',()=>{
 const g=battle();
 const aegis={team:0,faction:'Europe',id:11,phase:'active',kind:'aegis',charges:1,age:8,nextRail:8.25};
 const swarm={team:0,faction:'Pacific',id:12,phase:'active',kind:'swarm',
  groups:[{count:3},{count:3},{count:3}]};
 const tide={team:0,faction:'BrokenBanner',id:13,phase:'active',kind:'tide',deployed:120,alive:120};
 g.state.ultimates=[aegis,swarm,tide];
 assert.equal(ownedUltimate(g,0,'Pacific'),swarm);assert.equal(ownedUltimate(g,0,'Russia'),undefined);
 assert.deepEqual(ultimateCommands(g,swarm),[]);
 assert.equal(ultimateCommands(g,aegis)[0].disabled,true);
 aegis.age=9;assert.equal(ultimateCommands(g,aegis)[0].disabled,false);
 aegis.charges=0;assert.equal(ultimateCommands(g,aegis)[0].disabled,true);
 assert.equal(ultimateCommands(g,tide).length,0);
});

test('warning and map overlays draw finite coordinates for all five calls and preserve canvas state',()=>{
 const g=battle(),p={x:3200,z:1630};
 let depth=0,marks=0;
 const fn=(...v)=>{marks++;for(const n of v)if(typeof n==='number')assert.ok(Number.isFinite(n));};
 const ctx=new Proxy({save(){depth++},restore(){depth--;assert.ok(depth>=0)}},{get:(o,k)=>o[k]??fn});
 const r={ctx,game:g,project:(x,z)=>typeof x==='object'?{x:x.x,y:x.z}:{x,y:z},groundRing:fn,groundRect:fn};
 for(const kind of ['rolling','leviathan','aegis','swarm','tide']){
  marks=0;
  const v=plan(g,aim(kind),p);
  const u={...v,kind,age:1,remaining:4,phase:'warning'};
  g.state.ultimates=[u];
  drawUltimateTarget(r,v);drawUltimateHints(r);drawUltimateMap(ctx,g,240,84,v);drawUltimateMap(ctx,g,1120,560);
  assert.equal(depth,0);assert.ok(marks>3);
  const live=activeSupports(g);
  assert.ok(live.labels.some(item=>item.name.includes('4 秒')));
  u.phase='finished';assert.ok(!activeSupports(g).labels.some(item=>item.name.includes('4 秒')));
 }
});
