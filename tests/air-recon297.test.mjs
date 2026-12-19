import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {AIR_RECON,advanceRecon,observeSortie,airSpotted,hasRecon,drawReconMap} from '../air-recon.js';
import {detectable,sightOpacity} from '../field-art.js';
import {createAirstrike} from '../air-support.js';
import {createIncendiarySupport,createRafaleSupport,RAFALE_RULES} from '../incendiary-support.js';
import {createWz10Support} from '../wz10-support.js';
import {updateTacticalSupport} from '../tactical-support.js';

function scene(playerTeam=0,faction='US'){
 const game=new Game({mode:'Battle',map:1,weather:'night',leftFaction:faction,rightFaction:faction,playerTeam,seed:297});
 Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[]});
 return game;
}
const target={x:2340,z:864,width:1400,depth:640,areas:[{x:1700,z:820},{x:2350,z:890},{x:3000,z:900}]};
const flights=[
 ['A-10','US',1,(g,t)=>createAirstrike(g,t,target,++g.id,'us')],
 ['Su-25','Russia',1,(g,t)=>createAirstrike(g,t,target,++g.id,'ru')],
 ['Typhoon','Europe',1,(g,t)=>createAirstrike(g,t,target,++g.id,'eu')],
 ['F-4E','US',6,(g,t)=>createIncendiarySupport(t,target,++g.id,g,'US')],
 ['Su-34','Russia',3,(g,t)=>createIncendiarySupport(t,target,++g.id,g,'Russia')],
 ['Rafale','Europe',1,(g,t)=>createRafaleSupport(t,target,++g.id,g)],
 ['WZ10','Pacific',1,(g,t)=>createWz10Support(g,t,target,++g.id,'Pacific')]
];
for(const [model,faction,zones,create] of flights)test('v2.97 '+model+' covers its actual passage, target and enemy rear on either side, then expires',()=>{
 for(const team of [0,1]){
  const g=scene(team,faction),s=create(g,team),side=g.airRecon[team];
  g.supports.push(s);
  const enemy={x:team?200:g.width-200,z:target.z,team:1-team};
  const end=s.life+AIR_RECON.hold+1;
  let seenRear=false,aircraft=0,maxAreas=0;
  assert.ok(!hasRecon(g,team)&&!detectable(g,enemy));
  for(let i=1;i<end*60;i++){
   g.state.time=i/60;
   updateTacticalSupport(g,1/60);
   assert.equal(hasRecon(g,1-team),false);
   if(airSpotted(g,team,enemy)){
    seenRear=true;assert.ok(detectable(g,enemy));
   }
   aircraft=Math.max(aircraft,side.tracks.size);
   maxAreas=Math.max(maxAreas,side.zones.size);
   for(const path of side.tracks.values()){
    assert.ok(path.points.length<=Math.ceil(AIR_RECON.hold/AIR_RECON.sample)+2);
    assert.ok(path.points[0].time>=g.time-AIR_RECON.hold-1e-6);
   }
   for(const area of side.zones.values()){
    if(model==='Rafale')assert.equal(area.radius,RAFALE_RULES.SEARCH_RADIUS);
    else if(zones===1){assert.equal(area.width,s.width);assert.equal(area.depth,s.depth);}
    else assert.ok(s.areas.some(a=>a.released&&area.x===a.x&&area.z===a.z&&area.radius===a.radius));
   }
  }
  assert.ok(seenRear);assert.equal(aircraft,s.planes.length);assert.equal(maxAreas,zones);
  assert.ok(!hasRecon(g,team)&&!airSpotted(g,team,enemy)&&!detectable(g,enemy));
 }
});
test('v2.97 friendly shared sight, actual radius, normal fade, no warning leak or extra firing range',()=>{
 const g=scene(),observer=g.spawnUnit(0,{x:200,z:500}),enemy=g.spawnUnit(1,{x:2300,z:500});
 const p={id:'p',x:1400,z:920,visible:false,firstShotAt:1,attackEnd:2};
 const s={id:1,team:0,age:0,x:3000,z:500,width:800,depth:450,planes:[p],projectiles:[]};
 const see=()=>observeSortie(g,s);
 see();
 assert.equal(sightOpacity(g,enemy),0);
 assert.equal(g.aiCanAcquire(observer,enemy),false);
 assert.ok(!hasRecon(g));
 // Crossing between updates still detects targets between samples, including the exact rim.
 p.visible=true;see();assert.ok(!airSpotted(g,0,enemy));
 g.state.time=.12;p.x=3400;see();
 assert.ok(airSpotted(g,0,enemy));
 assert.ok(!airSpotted(g,0,{...enemy,z:499}));
 assert.equal(g.nearestEnemy(observer),enemy);assert.equal(g.aiCanAcquire(observer,enemy,1400),false);
 assert.ok(g.aiCanAcquire(observer,enemy,2400));
 assert.ok(!airSpotted(g,1,observer));assert.ok(!airSpotted(g,0,{...enemy,team:0}));
 assert.equal(sightOpacity(g,enemy),0);
 g.state.time=.5;assert.equal(sightOpacity(g,enemy),1);
 const corner={x:3400,z:275,team:1};assert.equal(airSpotted(g,0,corner),false);
 s.age=1;see();assert.ok(airSpotted(g,0,corner));assert.ok(!airSpotted(g,0,{...corner,x:3401}));
 g.abramsSmokeZones.push({team:1,x:enemy.x,z:enemy.z,endsAt:6,radius:200});
 assert.ok(!g.aiCanAcquire(observer,enemy,2400));
 const calls=[],brush=new Proxy({},{get:(o,k)=>o[k]??((...v)=>calls.push([k,...v]))});
 drawReconMap(brush,g,300,120);
 assert.ok(calls.some(([type])=>type==='stroke'));assert.ok(calls.some(([type])=>type==='fillRect'));
 assert.equal(calls[0][0],'save');assert.equal(calls.at(-1)[0],'restore');
 g.state.time=4.51;advanceRecon(g);assert.equal(hasRecon(g),false);assert.equal(detectable(g,enemy),false);
 assert.equal(sightOpacity(g,enemy),1);g.state.time+=.46;assert.equal(sightOpacity(g,enemy),0);
});
test('v2.97 path slices age out individually, pause freezes, settlement and restart drop all shared vision',()=>{
 const g=scene(),p={id:6,visible:true,x:1000,z:1100},s={team:0,planes:[p]};
 for(let i=0;i<=60;i++){
  g.state.time=i/10;p.x=1000+500*g.time;
  advanceRecon(g);observeSortie(g,s);
 }
 const near=x=>airSpotted(g,0,{x,z:1100,team:1});
 assert.equal(near(1200),false);assert.ok(near(2000)&&near(3500));
 g.state.paused=true;const count=g.airRecon[0].tracks.size;g.tick(1,{});assert.equal(g.time,6);assert.equal(count,1);
 g.state.paused=false;g.finish(0);assert.equal(g.airRecon[0].tracks.size,0);
 g.restart();assert.equal(hasRecon(g),false);
});
