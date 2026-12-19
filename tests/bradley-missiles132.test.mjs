import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {ABRAMS_PERK_RULES} from '../faction-support.js';
import {BRADLEY_RULES,BRADLEY_MISSILE_RULES as B,MISSILE_RULES as M,bradleyMissilePose,updateTacticalSupport} from '../tactical-support.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const launches=(g,volley='retreat')=>g.events.filter(e=>e.type==='missileLaunch'&&e.kind==='bradleyMissile'&&e.volley===volley);
const impacts=g=>g.events.filter(e=>e.type==='explosion'&&e.weapon==='BradleyMissile');
function step(g,dt){g.state.time+=dt;updateTacticalSupport(g,dt);}
function scene(team=0,terrain=false){
 const g=new Game({mode:'Battle',playerTeam:team,leftFaction:'Normal',rightFaction:'Normal',map:2,seed:132});g.units=[];if(!terrain)g.covers=[];g.vehicles=[];g.random=()=>.99;
 g.state.support.points[team]=160;assert.equal(g.requestSupport(team,'armor',{x:g.width/2,z:g.depth/2}).ok,true);
 const car=g.supports[0];car.cannon.cooldown=Infinity;
 // This fixture exercises the retained finite sortie and its retreat missile volley.
 Object.assign(car,{persistentArmor:false,phase:'advancing',life:2*Math.abs(car.centerX-car.entryX)/car.travelSpeed+car.stopRemaining});
 if(!terrain)Object.assign(car,{x:car.centerX,phase:'holding',stopRemaining:0});
 g.events=[];return {g,car,team};
}
function enemy(g,team,x,z,hp=10000){const u=g.spawnUnit(1-team,{x,z,weapon:'AK'});u.hp=u.maxHp=hp;u.shield=false;return u;}

test('both Bradleys finish the full six-second stop before launching exactly two missiles at .65-second spacing',()=>{
 assert.equal(BRADLEY_RULES.STOP_SECONDS,6);assert.deepEqual(B,{COUNT:2,INTERVAL:.65,DAMAGE:600,BLAST_RADIUS:150,SPEED:900,ARC_HEIGHT:90});
 for(const team of [0,1]){
  const {g,car}=scene(team);car.stopRemaining=6;const victim=enemy(g,team,car.x+car.direction*700,car.z);
  step(g,5.99);assert.equal(car.phase,'holding');assert.equal(launches(g).length,0);assert.equal(victim.hp,10000);
  step(g,.01);assert.equal(car.phase,'reversing');assert.equal(car.missileShots,1);assert.equal(g.supportMissiles.length,1);close(g.supportMissiles[0].age,0);
  step(g,.649);assert.equal(launches(g).length,1);step(g,.001);assert.equal(launches(g).length,2);assert.equal(car.missileShots,2);
  const [a,b]=launches(g);close(b.launchedAt-a.launchedAt,.65);assert.equal(a.h,105.2);assert.equal(b.h,90.8);assert.equal(a.tube,0);assert.equal(b.tube,1);assert.ok((b.x-a.x)*car.direction<0);
  assert.equal(g.supportMissiles.length,2);assert.equal(victim.hp,10000,'neither missile teleports to its target');
 }
});

test('every visible pose is finite, follows a real arc and reaches the selected ground point',()=>{
 for(const team of [0,1]){
  const {g,car}=scene(team),target=enemy(g,team,car.x-car.direction*700,car.z+120);step(g,.001);const p=g.supportMissiles[0];
  assert.equal(p.targetId,target.id);assert.equal(p.speed,900);assert.equal(p.damage,600);assert.equal(p.radius,150);
  const start=bradleyMissilePose(p,0),middle=bradleyMissilePose(p,p.flightSeconds/2),end=bradleyMissilePose(p,p.flightSeconds);
  assert.equal(start.x,p.originX);assert.equal(start.z,p.originZ);assert.equal(start.h,p.originH);assert.ok(middle.h>p.originH/2);
  close(end.x,target.x);close(end.z,target.z);close(end.h,0);assert.equal(end.visible,false);assert.equal(end.phase,'impact');
  for(const age of [0,.01,p.flightSeconds*.5,p.flightSeconds]){const q=bradleyMissilePose(p,age);assert.ok([q.x,q.z,q.h,q.vx,q.vz,q.vh,q.progress].every(Number.isFinite));assert.ok(q.progress>=0&&q.progress<=1);}
  const hp=target.hp;step(g,p.flightSeconds-.002);assert.equal(target.hp,hp);step(g,.002);close(target.hp,hp-600);assert.equal(impacts(g).length,1);
 }
});

test('each launch reacquires a live enemy, while friendlies, wounded, riders, airborne and invulnerable units never draw fire',()=>{
 const {g,car,team}=scene();const first=enemy(g,team,car.x+400,car.z);step(g,.01);assert.equal(launches(g)[0].targetId,first.id);
 first.hp=0;first.state='death';const invalid=[];
 for(const state of ['wounded','ride','death']){const u=enemy(g,team,car.x+100,car.z);u.state=state;invalid.push(u);}
 const invulnerable=enemy(g,team,car.x+80,car.z);invulnerable.invulnerable=true;
 const airborne=enemy(g,team,car.x+80,car.z);airborne.h=101;g.spawnUnit(team,{x:car.x+70,z:car.z,weapon:'AK'});
 step(g,1);assert.equal(car.missileShots,1);assert.equal(launches(g).length,1);
 const next=enemy(g,team,car.x-300,car.z+100);step(g,.001);assert.equal(car.missileShots,2);assert.equal(launches(g)[1].targetId,next.id);
 step(g,3);assert.equal(launches(g).length,2);assert.ok(invalid.every(u=>!launches(g).some(e=>e.targetId===u.id)));
});

test('no enemy means no ammunition is wasted; a later enemy creates a new firing opportunity during retreat',()=>{
 const {g,car,team}=scene();step(g,2);assert.equal(car.missileShots,0);assert.equal(g.supportMissiles.length,0);assert.equal(launches(g).length,0);
 enemy(g,team,car.x+700,car.z);step(g,.01);assert.equal(car.missileShots,1);step(g,.65);assert.equal(car.missileShots,2);close(launches(g)[1].launchedAt-launches(g)[0].launchedAt,.65);
});

test('Bradley missile blasts retain 600/150 linear falloff, friendly safety and vehicle armor without the air-missile multiplier',()=>{
 const {g,car,team}=scene(),x=car.x+700,z=car.z,victim=enemy(g,team,x,z),half=enemy(g,team,x,z+75),outside=enemy(g,team,x,z+151),ally=g.spawnUnit(team,{x,z,weapon:'AK'}),tank=g.spawnUnit(1-team,{kind:'tank',x,z});
 g.state.support.points[1-team]=160;g.requestSupport(1-team,'armor',{x,z});const rival=g.supports.find(s=>s!==car);Object.assign(rival,{x,z,phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0,roamPlan:{path:[],replanAt:Infinity}});rival.cannon.cooldown=Infinity;
 const friendlyCover={id:'friendly',type:'sandbag',rearDefense:true,team,x,z,w:92,d:48,h:52,hp:1500,maxHp:1500},enemyCover={...friendlyCover,id:'enemy',team:1-team},fixed={...enemyCover,id:'fixed',indestructible:true};
 // Keep the source on its already selected straight route while testing blast guards.
 g.covers=[friendlyCover,enemyCover];const allyHP=ally.hp,tankHP=tank.hp;step(g,.001);const p=g.supportMissiles[0];g.covers.push(fixed);
 const escort=ABRAMS_PERK_RULES.ESCORT_DAMAGE_MULTIPLIER;
 step(g,p.flightSeconds-.001+.00001);close(victim.hp,10000-600*escort);close(half.hp,10000-300*escort);assert.equal(outside.hp,10000);assert.equal(ally.hp,allyHP);close(tank.hp,tankHP-240);close(rival.hp,rival.maxHp-390);
 assert.equal(enemyCover.hp,900);assert.equal(friendlyCover.hp,1500);assert.equal(fixed.hp,1500);assert.equal(impacts(g)[0].radius,150);
});

test('a close first kill is processed before launch two at every dt, causing the second missile to choose another live target',()=>{
 function run(hz){const {g,car,team}=scene();const first=enemy(g,team,car.x+30,car.z,100),next=enemy(g,team,car.x+700,car.z);if(hz)for(let i=0;i<hz*3;i++)step(g,1/hz);else step(g,3);return {g,car,first,next};}
 const whole=run(0);for(const hz of [30,60,144]){const split=run(hz);assert.deepEqual(launches(split.g).map(e=>e.targetId),[split.first.id,split.next.id]);assert.deepEqual(launches(whole.g).map(e=>e.targetId),[whole.first.id,whole.next.id]);close(split.next.hp,whole.next.hp);assert.equal(split.first.state,whole.first.state);assert.equal(impacts(split.g).length,2);assert.equal(split.g.supportMissiles.length,0);close(launches(split.g)[1].launchedAt,.65);}
});

test('destruction prevents remaining launches while a fired missile naturally completes after the wreck is removed',()=>{
 const {g,car,team}=scene(),victim=enemy(g,team,car.x+700,car.z);step(g,.01);assert.equal(car.missileShots,1);g.killUnit(car,{team:1-team});g.supports=[];step(g,2);
 assert.equal(car.missileShots,1);assert.equal(launches(g).length,1);assert.equal(impacts(g).length,1);assert.equal(g.supportMissiles.length,0);close(victim.hp,9400);
 const fresh=scene();enemy(fresh.g,fresh.team,fresh.car.x+700,fresh.car.z);fresh.g.killUnit(fresh.car,{team:1-fresh.team});step(fresh.g,10);assert.equal(launches(fresh.g).length,0);
});

test('both in-flight missiles survive carrier departure; pause freezes them and victory or restart clears them',()=>{
 for(const team of [0,1]){
  const {g,car}=scene(team),victim=enemy(g,team,car.x+car.direction*1200,car.z);step(g,.7);assert.equal(g.supportMissiles.length,2);const ages=g.supportMissiles.map(p=>p.age),positions=g.supportMissiles.map(p=>[p.x,p.z,p.h]);
  g.state.paused=true;step(g,10);assert.deepEqual(g.supportMissiles.map(p=>p.age),ages);assert.deepEqual(g.supportMissiles.map(p=>[p.x,p.z,p.h]),positions);
  g.state.paused=false;g.supports=[];step(g,3);assert.equal(g.supportMissiles.length,0);assert.equal(impacts(g).length,2);close(victim.hp,8800);
 }
 for(const ending of ['winner','restart']){const {g,car,team}=scene();enemy(g,team,car.x+700,car.z);step(g,.1);assert.equal(g.supportMissiles.length,1);if(ending==='winner'){g.state.winner=0;updateTacticalSupport(g,1);}else g.restart();assert.equal(g.supportMissiles.length,0);}
});

test('terrain route launch coordinates and timing agree between a whole-frame mission and many small steps for both teams',()=>{
 function run(team,hz){const {g,car}=scene(team,true);enemy(g,team,car.centerX+car.direction*700,g.depth/2,100000);if(hz)for(let i=0;i<hz*60;i++)step(g,1/hz);else step(g,60);return {g,car};}
 for(const team of [0,1]){const whole=run(team,0),split=run(team,50);assert.ok(whole.car.terrainRoute.waypoints.length>=4);assert.equal(whole.car.phase,'finished');assert.equal(split.car.phase,'finished');assert.equal(launches(whole.g).length,2);assert.equal(launches(split.g).length,2);
  for(const volley of ['entry','retreat'])for(let i=0;i<2;i++)for(const key of ['x','z','h','launchedAt'])close(launches(whole.g,volley)[i][key],launches(split.g,volley)[i][key]);assert.equal(impacts(whole.g).length,4);assert.equal(impacts(split.g).length,4);assert.equal(whole.g.supportMissiles.length,0);assert.equal(split.g.supportMissiles.length,0);
 }
});

test('the improved air missile alone has 1500 damage, 360 radius and a 2x vehicle multiplier before normal armor',()=>{
 assert.equal(M.DAMAGE,1500);assert.equal(M.BLAST_RADIUS,360);assert.equal(M.VEHICLE_DAMAGE_MULTIPLIER,2);
 for(const team of [0,1])for(const ratio of [0,.5]){
  const {g,car}=scene(team);g.supports=[];const x=2000,z=500,infantry=enemy(g,team,x,z+360*ratio),tank=g.spawnUnit(1-team,{kind:'tank',x,z:z+360*ratio});
  g.state.support.points[1-team]=160;g.requestSupport(1-team,'armor',{x,z});const rival=g.supports[0];Object.assign(rival,{x,z:z+360*ratio,phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0,roamPlan:{path:[],replanAt:Infinity},hp:10000});rival.cannon.cooldown=Infinity;
  g.state.support.points[team]=80;g.requestSupport(team,'missile',{x,z});const tankHP=tank.hp;step(g,M.WARNING_SECONDS+M.FLIGHT_SECONDS);
  close(infantry.hp,10000-1500*(1-ratio)*ABRAMS_PERK_RULES.ESCORT_DAMAGE_MULTIPLIER);close(tank.hp,tankHP-1200*(1-ratio));close(rival.hp,10000-1950*(1-ratio));assert.equal(car.missileShots,0);
 }
});
