import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BANNER,BANNER_SKILLS,detonationProgress,isBannerAssaultUnit} from '../banner-rules.js';
import {advanceBannerAssault,detonateBannerAssault,manualDivePoint} from '../banner-support.js';
import {resupplyAtStation} from '../field-support.js';
import {armorSupportCount} from '../tactical-support.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const dt=1/60;
function field(options={}){
 const g=new Game({mode:'ArmorConflict',map:10,leftFaction:'BrokenBanner',rightFaction:'BrokenBanner',playerTeam:0,weather:'clear',seed:314,...options});
 g.spectate();g.covers=[];g.units=[];g.vehicles=[];g.supports=[];g.effects=[];g.events=[];
 g.state.support.points.fill(9999);g.sightLimit=Infinity;
 for(const a of g.state.support.autoEnabled)for(const k in a)a[k]=false;
 return g;
}
function call(g,truck=false,team=0){
 const kind=truck?'a10':'missile';
 const order=g.requestSupport(team,kind,undefined,'BrokenBanner');
 assert.ok(order.ok,JSON.stringify(order));
 const u=g.combatants().find(v=>v.id===order.supportId);
 if(!truck)g.units=g.units.filter(v=>v.team!==team||v.supportRole!=='runner'||v===u);
 return Object.assign(u,{x:g.width/2,z:g.depth/2});
}
const blasts=(g,u)=>g.events.filter(e=>e.type==='bannerDetonation'&&e.unitId===u.id);
const tick=(g,n,input={})=>{for(let i=0;i<n;i++)g.tick(dt,input);};

for(const truck of [false,true]){
 const key=truck?'a10':'missile',name=truck?'truck':'runner';
 test(name+' cooldown starts on dispatch, not control or detonation',()=>{
  const g=field(),seconds=truck?60:35;
  g.state.time=11.25;
  const u=call(g,truck);
  assert.equal(BANNER_SKILLS[key].cooldown,seconds);
  assert.equal(g.state.support.readyAt[0][key],11.25+seconds);
  assert.ok(g.takeControl(u.id));
  advanceBannerAssault(g,u,.61,{fire:true});
  g.state.time+=seconds-.01;assert.ok(!g.requestSupport(0,key).ok);
  g.state.time=11.25+seconds;assert.ok(g.requestSupport(0,key).ok);
 });
 for(const team of [0,1])test(name+' player '+team+' drives via normal simulation, cancels a partial hold, detonates once in 0.6 s',()=>{
  const g=field({playerTeam:team}),u=call(g,truck,team),{x,z}=u;
  const standby=g.spawnUnit(team,{x:team?g.width-420:420,z:200});
  g.spawnUnit(1-team,{x:team?420:g.width-420,z:g.depth-200});
  assert.equal(armorSupportCount(g,team),0);
  assert.equal(g.armorConflictInfantryCount(team),1);
  assert.ok(g.takeControl(u.id));assert.equal(g.player,u);
  assert.equal(g.isDeployedArmor(u),false);
  const aim={x:x-200,z:z-200};
  tick(g,6,{keys:new Set(['KeyA','KeyW']),aim});
  assert.ok(u.x<x&&u.z<z);assert.ok(u.moving);
  if(truck){assert.ok(u.trackDistance>0);assert.equal(u.direction,-1);}
  const stop={x:u.x,z:u.z};
  tick(g,24,{fire:true,aim});near(detonationProgress(u),2/3);
  near(u.x,stop.x);near(u.z,stop.z);
  tick(g,1);assert.equal(detonationProgress(u),0);
  tick(g,35,{fire:true});assert.equal(g.player,u);assert.equal(blasts(g,u).length,0);
  tick(g,1,{fire:true});assert.equal(blasts(g,u).length,1);
  assert.equal(g.player,standby);assert.equal(u.player,false);assert.ok(!g.canControl(u));
  assert.equal(standby.hp,standby.maxHp);
  detonateBannerAssault(g,u);tick(g,5);
  assert.equal(blasts(g,u).length,1);
  if(truck)assert.equal(g.armorWrecks.filter(v=>v===u).length,1);
 });
 test(name+' manual control suppresses contact triggers, AI takeover reacquires at contact',()=>{
  const g=field(),u=call(g,truck);
  const enemy=g.spawnUnit(1,{x:u.x+20,z:u.z});
  assert.ok(g.takeControl(u));
  advanceBannerAssault(g,u,.4,{fire:true});
  assert.ok(!u.spentCharge&&!u.pounce&&u.detonateHold>0);
  g.spectate();assert.equal(u.detonateHold,0);
  advanceBannerAssault(g,u,dt);
  assert.equal(blasts(g,u).length,1);assert.equal(enemy.hp,0);
 });
 test(name+' cannot transfer a partial hold or be picked as the next default combatant',()=>{
  const g=field(),u=call(g,truck),another=call(g,!truck);
  g.spectating=false;g.autoControl();assert.equal(g.player,undefined);
  assert.ok(g.takeControl(u));
  advanceBannerAssault(g,u,.51,{fire:true});assert.ok(g.takeControl(another.id));
  assert.equal(u.detonateHold,0);assert.equal(another.detonateHold,0);
  advanceBannerAssault(g,another,.11,{fire:true});
  assert.ok(g.takeControl(u.id));assert.equal(another.detonateHold,0);
  u.disabledUntil=1;advanceBannerAssault(g,u,.61,{fire:true,melee:true,moveX:1});
  assert.ok(!u.spentCharge&&!u.pounce&&u.detonateHold===0);
  g.state.time=1.1;advanceBannerAssault(g,u,.51,{fire:true});
  g.killUnit(u);assert.equal(blasts(g,u).length,1);assert.equal(blasts(g,u)[0].intercepted,true);
  assert.equal(u.detonateHold,0);assert.equal(g.player,undefined);
 });
 test(name+' enforces ownership and lifetime even under manual control',()=>{
  const g=field(),foe=call(g,truck,1);assert.ok(!g.takeControl(foe.id));assert.ok(!g.control(foe));
  const own=call(g,truck);assert.ok(!g.takeControl({...own}));
  assert.ok(g.takeControl(own));
  g.state.time=own.expires;
  advanceBannerAssault(g,own,dt,{fire:true,melee:true});
  assert.ok(own.spentCharge&&!g.canControl(own));assert.equal(blasts(g,own).length,0);
 });
 test(name+' can be controlled only by its own lane faction in Monster',()=>{
  for(const playerFaction of ['Europe','BrokenBanner']){
   const g=field({mode:'Monster',map:0,coalitionLanes:['Europe','BrokenBanner','Russia'],playerFaction,playerLane:playerFaction==='Europe'?0:1});
   const u=call(g,truck);
   assert.equal(g.takeControl(u),playerFaction==='BrokenBanner');
  }
 });
}

test('Space commits to the indicated ground point, including short and reverse dives, with or without an enemy',()=>{
 for(const [dx,dz] of [[-90,32],[360,480],[2,0],[0,-500]]){
  const g=field(),u=call(g),{x,z}=u,aim={x:x+dx,z:z+dz};
  const dest=manualDivePoint(g,u,aim),ratio=Math.min(1,240/Math.hypot(dx,dz));
  near(dest.x,x+dx*ratio);near(dest.z,z+dz*ratio);
  assert.ok(g.takeControl(u));
  advanceBannerAssault(g,u,.3,{fire:true});
  advanceBannerAssault(g,u,dt,{keys:new Set(['Space']),aim});
  assert.ok(u.pounce&&u.h>0&&u.detonateHold===0);
  assert.equal(g.events.filter(e=>e.type==='bannerPounce').length,1);
  g.spectate();assert.ok(!g.takeControl(u.id));
  for(let j=0;j<22;j++)advanceBannerAssault(g,u,dt,{moveX:1,aim:{x:x+600,z}});
  near(u.x,dest.x);near(u.z,dest.z);assert.equal(blasts(g,u).length,1);
 }
});
test('manual dive stops at the near side of hard cover and the map boundary',()=>{
 const g=field(),u=call(g),{x,z,radius}=u,aim={x:x+500,z};
 g.covers.push({id:++g.id,x:x+147,z,w:50,d:240,hp:40000,maxHp:40000,type:'wall',terrainSolid:true});
 const dest=manualDivePoint(g,u,aim);
 near(dest.x,x+122-radius);
 assert.ok(g.takeControl(u));
 for(let i=0;i<25;i++)advanceBannerAssault(g,u,dt,{melee:true,aim});
 near(u.x,dest.x);assert.equal(blasts(g,u).length,1);
 const edge=manualDivePoint(g,{...u,x:radius+10,z:radius+10},{x:-900,z:-900});
 near(edge.x,radius);near(edge.z,radius);
});
test('Space never triggers the truck, and the supply station cannot turn a runner into a rifleman',()=>{
 const g=field(),truck=call(g,true),u=call(g);assert.ok(g.takeControl(truck));
 advanceBannerAssault(g,truck,1,{melee:true});assert.ok(!truck.spentCharge&&!truck.pounce);
 assert.ok(g.takeControl(u));const station=g.supplyStations.find(s=>s.team===0);
 Object.assign(u,{x:station.x,z:station.z});
 assert.ok(isBannerAssaultUnit(u));assert.deepEqual(g.supplyWeapons(u),[]);
 assert.equal(resupplyAtStation(g,u),false);assert.equal(u.weapon,'Blade');
 assert.equal(BANNER.HOLD_SECONDS,.6);
});
