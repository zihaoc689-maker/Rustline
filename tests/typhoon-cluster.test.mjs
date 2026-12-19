import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {MAPS} from '../battlefields.js';
import {A10_RULES,SU25_RULES,aircraftPose,insideAirstrike,normalizeAirstrikeTarget} from '../air-support.js';
import {airstrikeForwardPoint} from '../fortifications.js';
import {TYPHOON_RULES,TYPHOON_PATTERN} from '../typhoon-cluster.js';
import {BRADLEY_RULES,updateTacticalSupport} from '../tactical-support.js';
import {Renderer} from '../renderer.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from '../reference-aircraft-layout.js';

function start(faction='Europe',team=0,map=1,target={x:1950,z:650},seed=165){
 const g=new Game({mode:'Battle',playerTeam:-1,map,seed,leftFaction:team?'US':faction,rightFaction:team?faction:'US'});
 g.units=[];g.covers=[];g.vehicles=[];g.random=()=>.5;
 g.state.support.points[team]=1000;
 const rect=normalizeAirstrikeTarget(target,g,faction==='Europe'?TYPHOON_RULES:faction==='Russia'?SU25_RULES:A10_RULES);
 assert.equal(g.requestSupport(team,'a10',airstrikeForwardPoint(g,team,rect,rect.width/2)).ok,true);
 return {g,strike:g.supports[0]};
}

function step(g,dt){
 if(!g.state.paused&&g.state.winner===null)g.state.time+=dt;
 updateTacticalSupport(g,dt);
}

test('both Typhoons fly straight and level across the full map and land 168 distinct bomblets',()=>{
 for(const map of MAPS)for(const team of [0,1])for(const [x,z] of [[0,0],[map.width,map.depth]])for(const [width,depth] of [[240,160],[2200,1150]]){
  const {g,strike}=start('Europe',team,map.id,{x,z,width,depth});
  assert.equal(strike.attackPattern,TYPHOON_PATTERN);
  assert.deepEqual(strike.planes.map(p=>p.clusterTargets.length),[2,2]);
  for(const plane of strike.planes){
   const entry=aircraftPose(strike,plane.index,plane.entryAt),exit=aircraftPose(strike,plane.index,plane.exitAt);
   if(team){assert.ok(entry.x>=map.width+A10_RULES.BOUNDARY_MARGIN);assert.ok(exit.x<=-A10_RULES.BOUNDARY_MARGIN);}
   else{assert.ok(entry.x<=-A10_RULES.BOUNDARY_MARGIN);assert.ok(exit.x>=map.width+A10_RULES.BOUNDARY_MARGIN);}
   assert.ok(Math.abs((plane.exitAt-plane.entryAt)-3.52)<1e-8);
   assert.ok(plane.clusterTargets.every(({at})=>at>plane.entryAt&&at<plane.exitAt));
   assert.equal(plane.h,412.5+plane.index*50);
   let previous=entry;
   for(let i=1;i<=20;i++){
    const pose=aircraftPose(strike,plane.index,plane.entryAt+(plane.exitAt-plane.entryAt)*(i/20));
    assert.ok(pose.visible&&pose.active);
    assert.ok((pose.x-previous.x)*pose.direction>0);
    assert.equal(pose.h,entry.h);
    assert.equal(pose.z,entry.z);
    assert.equal(pose.pitch,0);
    assert.equal(pose.bank,0);
    previous=pose;
   }
  }
  step(g,strike.life+.01);
  assert.deepEqual(strike.planes.map(p=>p.clusterDrops),[2,2]);
  assert.equal(strike.clusterDrops,4);assert.equal(strike.bombletImpacts,168);
  assert.equal(strike.cannonShots,0);assert.equal(strike.rocketShots,0);
  assert.equal(strike.projectiles.length,0);assert.ok(!g.supports.includes(strike));
  const drops=g.events.filter(e=>e.type==='typhoonClusterDrop');
  for(const plane of strike.planes){
   const releases=drops.filter(e=>e.planeId===plane.id);
   assert.equal(releases.length,2);
   for(const [index,release] of releases.entries()){
    const pose=aircraftPose(strike,plane.index,plane.clusterTargets[index].at);
    const origin=referenceAircraftPoint(pose,'typhoon',REFERENCE_AIRCRAFT.typhoon.mounts.bombs[index]);
    assert.deepEqual({x:release.x,z:release.z,h:release.h},origin);
   }
  }
  const bursts=g.effects.filter(e=>e.type==='typhoonClusterBurst'),hits=g.effects.filter(e=>e.type==='typhoonBombletBlast');
  assert.equal(bursts.length,4);assert.ok(bursts.every(e=>e.h>0&&insideAirstrike(strike,e)));
  assert.equal(hits.length,168);assert.ok(hits.every(e=>e.h===0&&e.radius===250&&insideAirstrike(strike,e)));
  assert.equal(new Set(hits.map(({x,z})=>x+','+z)).size,168);
  const dx=hits.map(p=>(p.x-strike.x)/strike.width),dz=hits.map(p=>(p.z-strike.z)/strike.depth);
  for(const [offsets,minimum,maximum] of [[dx,.45,.49],[dz,.43,.49]]){
   assert.ok(Math.min(...offsets)<-minimum&&Math.min(...offsets)>=-maximum);
   assert.ok(Math.max(...offsets)>minimum&&Math.max(...offsets)<=maximum);
   assert.ok(new Set(offsets).size>=160);
  }
  const shakes=g.effects.filter(e=>e.type==='cameraShake'&&e.kind==='typhoonBomblet');
  assert.equal(shakes.length,hits.length);
  assert.deepEqual(shakes.map(e=>[e.sourceId,e.x,e.z]),hits.map(e=>[e.sourceId,e.x,e.z]));
  assert.ok(shakes.every(e=>e.strength===2.6&&e.duration===.14&&e.allowAfterVictory));
  const reports=g.events.filter(e=>e.type==='explosion'&&e.weapon==='TyphoonBomblet');
  assert.equal(reports.length,24);
  for(const payloadId of new Set(reports.map(e=>e.payloadId))){
   const salvo=reports.filter(e=>e.payloadId===payloadId);
   assert.deepEqual(salvo.map(e=>e.bombletIndex),[0,7,14,21,28,35]);
   assert.ok(salvo.every(e=>hits.some(hit=>hit.x===e.x&&hit.z===e.z)));
  }
 }
});

test('bomblets resolve after visible flight, spare friendly and out-of-zone units, and award normal support points',()=>{
 const {g,strike}=start('Europe',0,1,{x:1950,z:650,width:240,depth:160});
 const {x,z,at}=strike.planes[0].clusterTargets[0];
 const mark={x:x-strike.width*.22,z:z-strike.depth*.21};
 const enemy=g.spawnUnit(1,{kind:'tank',...mark}),friend=g.spawnUnit(0,{kind:'tank',...mark});
 const outside=g.spawnUnit(1,{kind:'tank',x:strike.x-strike.width/2-1,z:mark.z});
 const foot=g.spawnUnit(1,{...mark,weapon:'AK'});
 const health=enemy.hp,points=g.state.support.points[0];
 step(g,at+.03);
 assert.ok(strike.projectiles.some(p=>p.kind==='cluster'&&p.h>0));
 step(g,.41);
 assert.ok(strike.projectiles.some(p=>p.kind==='bomblet'&&p.h>0));
 assert.equal(enemy.hp,health);
 g.state.paused=true;step(g,3);
 assert.equal(enemy.hp,health);assert.equal(strike.bombletImpacts,0);
 g.state.paused=false;step(g,.3);
 assert.ok(enemy.hp<=health-TYPHOON_RULES.BOMBLET_DAMAGE*.5);
 assert.equal(friend.hp,health);assert.equal(outside.hp,health);
 assert.ok(['wounded','death'].includes(foot.state));assert.ok(g.state.support.points[0]>points);
});

test('a single Typhoon bomblet applies 1.5× damage to tanks and IFVs before armor and retains infantry damage',()=>{
 const {g,strike}=start('Europe',0,1,{x:2390,z:870,width:2200,depth:1150});
 const {at}=strike.planes[0].clusterTargets[0];
 step(g,at+.42);
 const {target:{x,z}}=strike.projectiles.find(p=>p.kind==='bomblet'&&p.index===0);
 const contact={x,z:z+Math.sign(strike.z-z)*235};
 const tank=g.spawnUnit(1,{kind:'tank',...contact}),infantry=g.spawnUnit(1,contact);
 g.state.support.points[1]=1000;
 assert.ok(g.requestSupport(1,'armor',contact).ok);
 const ifv=g.supports.find(support=>support.vehicleKind==='bradley');
 Object.assign(ifv,{...contact,phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0,roamPlan:{path:[],replanAt:Infinity}});
 ifv.cannon.cooldown=Infinity;
 const tankHealth=tank.hp,ifvHealth=ifv.hp;
 const nominalDamage=new Map(),hit=g.hit.bind(g);
 g.hit=(unit,amount,options)=>{nominalDamage.set(unit.id,amount);return hit(unit,amount,options);};
 step(g,.261);
 assert.equal(TYPHOON_RULES.BOMBLET_DAMAGE,435);
 assert.equal(strike.bombletImpacts,1);
 const baseDamage=435*(1-235/250);
 assert.ok(Math.abs(nominalDamage.get(infantry.id)-baseDamage)<1e-7);
 assert.ok(Math.abs(tankHealth-tank.hp-baseDamage*1.5*.5*.8)<1e-7);
 assert.ok(Math.abs(ifvHealth-ifv.hp-baseDamage*1.5*BRADLEY_RULES.BLAST_MULTIPLIER)<1e-7);
});

test('Typhoon, A-10 and Su-25 default to their maximum rectangles',()=>{
 const target={x:0,z:0,width:9999,depth:9999};
 for(const [faction,maximumSize] of [
  ['Europe',[2200,1150]],['US',[2090,700]],['Russia',[1900,1000]],
 ]){
  const {strike:defaultStrike}=start(faction);
  assert.deepEqual([defaultStrike.width,defaultStrike.depth],maximumSize);
  const {strike}=start(faction,0,1,target);
  assert.deepEqual([strike.width,strike.depth],maximumSize);
  assert.equal(strike.x,strike.width/2+10);
  assert.equal(strike.z,strike.depth/2+10);
 }
});

test('seeded scatter is independent of update timing and does not consume the game RNG',()=>{
 function sequence(dt,seed){
  const {g,strike}=start('Europe',1,1,{x:4680,z:1444,width:1400,depth:700},seed);
  g.random=()=>assert.fail('scatter consumed the gameplay RNG');
  while(g.supports.includes(strike))step(g,dt);
  return g.effects.filter(e=>e.type==='typhoonBombletBlast').map(({x,z})=>[x,z]);
 }
 const fast=sequence(10,165);
 assert.deepEqual(fast,sequence(1/60,165));
 assert.notDeepEqual(fast,sequence(10,166));
});

test('A-10 and Su-25 retain their distinct strafing payloads without cluster effects',()=>{
 for(const [faction,rules] of [['US',A10_RULES],['Russia',SU25_RULES]]){
  const {g,strike}=start(faction);
  assert.ok(aircraftPose(strike,0,1.2).pitch>0&&aircraftPose(strike,0,3.5).pitch<0);
  step(g,8);
  assert.equal(strike.clusterDrops,undefined);
  assert.equal(strike.cannonShots,rules.PLANES*rules.CANNON_ROUNDS_PER_PLANE);
  assert.equal(strike.rocketShots,rules.PLANES*rules.ROCKETS_PER_PLANE);
  assert.equal(g.effects.some(e=>e.type==='typhoonClusterBurst'||e.type==='typhoonBombletBlast'),false);
 }
});

test('rendered Typhoon impacts resolve from a detailed ground flash to fading debris and dust',()=>{
 const {g,strike}=start();
 step(g,strike.life+.01);
 const paint=(effect,progress)=>{
  const commands=[],ctx={globalAlpha:1,save(){},restore(){this.globalAlpha=1;}};
  const record=(type,parts,color)=>commands.push({type,parts,color,alpha:ctx.globalAlpha});
  const renderer=Object.assign(Object.create(Renderer.prototype),{
   ctx,game:{random:()=>assert.fail('blast art consumed gameplay randomness')},
   project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),
   poly(points,color){record('polygon',points,color);},
   line(a,b,color,width){record('line',[a,b,width],color);},
   rect(x,y,w,h,color){record('pixel',[x,y,w,h],color);},
  });
  const instance={...effect,life:effect.duration*(1-progress)},before={...instance};
  const details=renderer.effect(instance);
  assert.deepEqual(instance,before);
  assert.equal(ctx.globalAlpha,1);
  for(const {alpha,parts} of commands){
   assert.ok(alpha>=0&&alpha<=1);
   assert.ok(parts.every(value=>typeof value==='number'?Number.isFinite(value):Number.isFinite(value.x)&&Number.isFinite(value.y)));
  }
  return {details,commands};
 };
 const impact=g.effects.find(effect=>effect.type==='typhoonBombletBlast');
 const first=paint(impact,.10),mid=paint(impact,.45),late=paint(impact,.84),end=paint(impact,1);
 assert.deepEqual(first,paint(impact,.10),'each bomb has a stable visual shape');
 assert.notDeepEqual(first.commands,paint({...impact,sourceId:impact.sourceId+1},.10).commands);
 assert.ok(first.commands.some(command=>command.color==='#fff9e9'&&command.alpha>.45));
 assert.ok(first.details.shockSegments>12&&first.details.fireLobes>=6);
 assert.ok(first.details.dustPuffs>=8&&first.details.smokePuffs>=5&&first.details.embers>=12&&first.details.fragments>=4);
 assert.equal(mid.details.flashCells,0);
 assert.ok(mid.details.fireLobes>0&&mid.details.shockSegments>0);
 assert.equal(late.details.fireLobes,0);
 assert.equal(late.details.shockSegments,0);
 assert.ok(late.details.smokePuffs>0&&late.commands.every(command=>command.alpha<.3));
 assert.deepEqual(end.commands,[]);
 const separation=g.effects.find(effect=>effect.type==='typhoonClusterBurst'),air=paint(separation,.12);
 assert.ok(air.details.aerial&&air.details.embers>0&&air.details.fragments>0&&air.details.fireLobes>0);
 assert.equal(air.details.shockSegments,0);
 assert.equal(air.details.dustPuffs,0);
});
