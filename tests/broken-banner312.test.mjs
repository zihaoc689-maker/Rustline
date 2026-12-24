import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BANNER,BANNER_SKILLS,bannerVulnerable} from '../banner-rules.js';
import {advanceBannerAssault,detonateBannerAssault,createBannerMist,advanceBannerMist} from '../banner-support.js';
import {createArmoredSupport,updateTacticalSupport} from '../tactical-support.js';
import {INCENDIARY_RULES,updateIncendiaryFire} from '../incendiary-support.js';
import {infantrySpritePose} from '../infantry-silhouette.js';
import {runnerDiveFrame} from '../runner-dive.js';
import {truckFragments,fragmentPose} from '../truck-debris.js';
import {BANNER_BLAST_AUDIO,GameAudio} from '../audio.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function battle(team=0){
 const g=new Game({mode:'ArmorConflict',map:10,playerTeam:team,leftFaction:'BrokenBanner',rightFaction:'BrokenBanner',seed:312,weather:'clear'});
 g.spectate();g.units=[];g.supports=[];g.covers=[];g.vehicles=[];g.events=[];g.effects=[];g.sightLimit=Infinity;
 g.state.support.points.fill(10000);
 for(const a of g.state.support.autoEnabled)for(const k in a)a[k]=false;
 return g;
}
function charge(g,team=0,truck=false){
 const order=g.requestSupport(team,truck?'a10':'missile');
 assert.ok(order.ok);
 const u=g.combatants().find(u=>u.id===order.supportId);
 if(!truck)g.units=g.units.filter(v=>v.supportRole!=='runner'||v===u);
 return Object.assign(u,{x:g.width/2,z:g.depth/2});
}
const fighter=(g,team,u,dx=0)=>Object.assign(g.spawnUnit(team,{x:u.x+dx,z:u.z}),{hp:50000,maxHp:50000,shield:false,supportRole:undefined});
const boom=g=>g.events.filter(e=>e.type==='bannerDetonation');

test('Each order deploys eight distinct runners at the current cost and raises their running speed by 20%',()=>{
 for(const team of [0,1]){
  const g=battle(team),call=g.requestSupport(team,'missile');
  assert.equal(new Set(call.supportIds).size,8);assert.equal(g.units.length,8);
  assert.equal(new Set(g.units.map(u=>u.z)).size,8);
  assert.ok(g.units.every(u=>u.hp===1200&&g.canControl(u)));
  assert.equal(g.state.support.points[team],9865);
  near(BANNER.runners.speed,365*1.2);
 }
});

test('Enemy blast and forced launch inflict damage without launching the runner or changing the normal infantry reaction',()=>{
 const g=battle(),u=charge(g),friend=fighter(g,0,u,-65),enemy=fighter(g,1,u,220);
 for(const forceKnockback of [false,true]){
  const hit={kind:'blast',knockback:1,forceKnockback,knockbackScale:2,attacker:enemy};
  near(g.hit(u,100,hit),100);near(u.h,0);near(u.velocity.h,0);
  g.hit(friend,100,hit);assert.ok(friend.h>0&&friend.velocity.h>0);
 }
 assert.equal(u.hp,1000);
 u.disabledUntil=1;
 advanceBannerAssault(g,u,.01);assert.ok(!u.pounce&&!u.moving);
 g.state.time=1;advanceBannerAssault(g,u,.055);assert.ok(u.pounce);
 const saved=u.pounce,h=u.h;
 g.hit(u,10,{kind:'blast',attacker:enemy,forceKnockback:true});
 assert.equal(u.pounce,saved);near(u.h,h);near(u.velocity.h,0);
 g.hit(u,5000,{kind:'blast',attacker:enemy,forceKnockback:true});
 assert.equal(boom(g).length,1);assert.ok(boom(g)[0].intercepted);
 assert.ok(!u.pounce&&!u.thermobaricLaunch);near(u.velocity.h,0);
});

test('A dive locks the ground point in both directions, arcs visibly, uses its own silhouette and detonates once',()=>{
 for(const team of [0,1]){
  const g=battle(team),u=charge(g,team),dir=team?-1:1;
  const enemy=fighter(g,1-team,u,dir*230),x=enemy.x;
  advanceBannerAssault(g,u,.12);
  assert.equal(u.pounce.targetId,enemy.id);assert.ok(u.h>60&&u.h<=64);
  const pose=infantrySpritePose(u,g.time);
  assert.equal(pose.facing,dir);assert.equal(pose.silhouette,runnerDiveFrame(u.pounce.progress).mask);
  enemy.x+=dir*180;
  advanceBannerAssault(g,u,.15);advanceBannerAssault(g,u,.1);
  near(u.x,x);near(u.h,0);assert.equal(boom(g).length,1);
  assert.equal(boom(g)[0].intercepted,false);
  assert.equal(g.state.kills[1-team],0);assert.ok(!u.pounce);
 }
});
test('Match settlement safely ends an airborne dive without a post-victory detonation',()=>{
 const g=battle(),u=charge(g);fighter(g,1,u,230);
 advanceBannerAssault(g,u,.12);assert.ok(u.pounce&&u.h>0);
 g.finish(0);assert.ok(!u.pounce&&!u.moving);near(u.h,0);
 g.step(.1,{});assert.equal(boom(g).length,0);assert.equal(g.incendiaryZones.length,0);
});
test('A blocked path or an expired order cannot trigger a dive or leave a fire field',()=>{
 for(const truck of [false,true]){
  const g=battle(),u=charge(g,0,truck);fighter(g,1,u,226);
  g.covers.push({id:++g.id,terrainSolid:true,x:u.x+113,z:u.z,w:70,d:180,h:150,type:'wall',hp:15000,maxHp:15000});
  advanceBannerAssault(g,u,1/60);assert.ok(!u.pounce);
  g.state.time=u.expires;advanceBannerAssault(g,u,1/60);
  assert.equal(boom(g).length,0);assert.equal(g.incendiaryZones.length,0);assert.equal(g.armorWrecks.length,0);
 }
});

test('Direct and intercepted blasts deal exactly double the previous base damage and leave a single enemy-only fire field',()=>{
 for(const team of [0,1])for(const truck of [false,true])for(const intercepted of [false,true]){
  const g=battle(team),u=charge(g,team,truck),b=truck?BANNER.truck:BANNER.runners;
  const ally=fighter(g,team,u,20),foe=fighter(g,1-team,u),outside=fighter(g,1-team,u,b.radius+1);
  const friendTank=g.spawnUnit(team,{x:u.x-46,z:u.z,kind:'tank'});
  const armorHP=friendTank.hp;
  // The shooter earns promotion before the blast. Keep the target at the centre unpromoted.
  if(intercepted)g.hit(u,100000,{attacker:outside,kind:'bullet'});
  else advanceBannerAssault(g,u,.01);
  detonateBannerAssault(g,u);
  assert.equal(boom(g).length,1);assert.equal(boom(g)[0].intercepted,intercepted);
  near(foe.maxHp-foe.hp,2*(truck?5400:2160));
  assert.equal(g.incendiaryZones.length,1);assert.equal(g.armorWrecks.length,truck?1:0);
  const zone=g.incendiaryZones[0];near(zone.duration,truck?8:6);near(zone.radius,truck?800:420);
  assert.equal(zone.sourceId,u.id);assert.equal(zone.team,team);
  assert.equal(g.events.filter(e=>e.type==='explosion'&&e.kind===zone.reportSupport).length,1);
  foe.h=0;
  const initial=foe.hp;
  updateIncendiaryFire(g,.5);
  near(initial-foe.hp,INCENDIARY_RULES.INFANTRY_GROUND_DPS*.5);
  assert.ok(foe.burning);assert.equal(foe.burning.reportSupport,zone.reportSupport);
  foe.x+=b.radius+3;
  updateIncendiaryFire(g,4.25);
  near(initial-foe.hp,INCENDIARY_RULES.INFANTRY_GROUND_DPS*.5+4*INCENDIARY_RULES.INFANTRY_STICK_DPS);
  assert.ok(!foe.burning);updateIncendiaryFire(g,4);assert.equal(g.incendiaryZones.length,0);
  assert.equal(friendTank.hp,armorHP);assert.ok(!ally.burning&&!friendTank.burning&&!outside.burning);
  near(ally.hp,ally.maxHp);near(ally.h,0);near(ally.velocity.h,0);near(outside.hp,outside.maxHp);
 }
});

test('Eight overlapping fires keep the F-4E tick rate. A friendly vehicle does not ignite, and match end clears the fires',()=>{
 const g=battle();g.requestSupport(0,'missile');
 const at={x:g.width/2,z:g.depth/2};
 for(const u of g.units)detonateBannerAssault(g,Object.assign(u,at));
 assert.equal(g.incendiaryZones.length,8);
 const enemy=fighter(g,1,at),car=g.spawnUnit(1,{...at,kind:'tank'}),friend=g.spawnUnit(0,{...at,kind:'tank'});
 const tick=g.hit(car,INCENDIARY_RULES.VEHICLE_GROUND_DPS,{kind:'burn',attacker:{team:0}}),hp=car.hp;
 updateIncendiaryFire(g,1);
 near(enemy.maxHp-enemy.hp,INCENDIARY_RULES.INFANTRY_GROUND_DPS);
 near(hp-car.hp,tick);assert.equal(car.burning.remaining,5);assert.ok(!friend.burning);
 g.finish(0);assert.equal(g.incendiaryZones.length,0);assert.equal(g.incendiaryBurning.size,0);
});

test('Mist doubles enemy armor damage without stacking during the four-second residue, and the displayed bonus matches',()=>{
 assert.equal(BANNER.mist.vulnerability,2);
 for(const text of [BANNER_SKILLS.incendiary.summary,BANNER_SKILLS.incendiary.description])assert.ok(text.includes('+100%'));
 for(const team of [0,1]){
  const g=battle(team),at={x:g.width/2,z:g.depth/2},enemy=g.spawnUnit(1-team,{...at,kind:'tank'}),ally=g.spawnUnit(team,{...at,kind:'tank'});
  const hit=(target,side)=>g.hit(target,100,{attacker:{team:side},kind:'bullet'});
  const base=hit(enemy,team),normal=hit(ally,1-team);
  for(let i=0;i<2;i++){
   const wall=createBannerMist(g,at,team,'BrokenBanner');
   g.state.time=wall.age=2.5;advanceBannerMist(g,wall);
   near(hit(enemy,team),base*2);near(hit(ally,1-team),normal);
  }
  assert.ok(bannerVulnerable(enemy,2.5));assert.ok(!bannerVulnerable(ally,2.5));
  enemy.x+=660;g.state.time=6.499;near(hit(enemy,team),base*2);
  g.state.time=6.5;assert.ok(!bannerVulnerable(enemy,g.time));near(hit(enemy,team),base);
 }
});

test('The 100% vehicle penalty applies once to a charge, its ground fire and the attached burn, and expires independently',()=>{
 function measure(truck,armor,walls){
  const g=battle(),chargeUnit=charge(g,0,truck),{x,z}=chargeUnit;
  const target=armor?createArmoredSupport(g,1,x,z,'bb',{}):g.spawnUnit(1,{x,z,kind:'tank'});
  Object.assign(target,{x,z,hp:120000,maxHp:120000});
  if(armor){Object.assign(target,{deploymentComplete:true,phase:'free'});g.supports.push(target);}
  for(let i=0;i<walls;i++){
   const field=createBannerMist(g,{x,z},0,'BrokenBanner');g.state.time=field.age=2.5;advanceBannerMist(g,field);
  }
  g.state.time=2.5;
  detonateBannerAssault(g,chargeUnit);
  const blast=target.maxHp-target.hp,post=target.hp;
  updateIncendiaryFire(g,.5);
  const ground=post-target.hp,off=target.hp;
  target.x+=900;g.state.time+=.5;
  updateIncendiaryFire(g,.5);
  const sticky=off-target.hp;assert.ok(sticky>0);
  g.state.time=6.5;
  const expired=target.hp;
  updateIncendiaryFire(g,.5);
  return [blast,ground,sticky,expired-target.hp];
 }
 for(const truck of [false,true])for(const armor of [false,true]){
  const normal=measure(truck,armor,0);
  for(const walls of [1,2]){
   const coated=measure(truck,armor,walls);
   for(let i=0;i<4;i++)near(coated[i],normal[i]*(i===3?1:2));
  }
 }
});

test('The Hyena damage modifier is specific to its turret, including manual fire, and never affects the standard HMG',()=>{
 for(const manual of [false,true]){
  const g=battle(),x=g.width/2,z=g.depth/2,v=createArmoredSupport(g,0,x,z,'bb',{});
  Object.assign(v,{x,z,phase:'free',deploymentComplete:true,direction:1,facing:1});g.supports.push(v);
  const target=fighter(g,1,v,900);
  assert.ok(createArmoredSupport(g,1,x,z,'us',{}).cannon.damageMultiplier!==1.2);
  assert.equal(v.cannon.damageMultiplier,1.2);
  if(manual)assert.ok(g.takeControl(v));
  const rand=g.rand.bind(g);
  g.rand=(a,b)=>a===24&&b===37?30:rand(a,b);
  for(let i=0;i<65&&!g.bullets.length;i++){
   g.state.time+=1/60;updateTacticalSupport(g,1/60,manual?{aim:target,fire:true}:{});
  }
  assert.equal(g.bullets[0].tracerStyle,'hyenaHMG');near(g.bullets[0].damage,36);
 }
});

test('Truck debris fans out in both directions, lands and coasts without altering the scene simulation',()=>{
 for(const facing of [-1,1]){
  const e={sourceId:312,facing},p=truckFragments(e);
  assert.equal(p.length,36);assert.equal(p.filter(o=>o.big).length,12);assert.equal(truckFragments(e),p);
  for(const kind of ['door','wheel','plate'])assert.equal(new Set(p.filter(o=>o.kind===kind).map(o=>Math.sign(o.vx))).size,2);
  for(const a of p){
   const t=a.start+a.flight;
   assert.equal(fragmentPose(a,0),null);assert.ok(fragmentPose(a,t*.5).lift>100);
   near(fragmentPose(a,t).lift,0);assert.ok(fragmentPose(a,t+a.bounce*.5).lift>0);
   const resting=fragmentPose(a,3.1);near(resting.lift,0);near(resting.coast,1);
   const later=fragmentPose(a,4);
   for(const k of ['x','z','angle','flip','lift','coast'])near(resting[k],later[k]);
  }
 }
});

test('The truck has its own louder, longer-range report and an eight-runner burst uses eight distinct spatial cues',()=>{
 const {truckBlast:t,runnerBlast:r}=BANNER_BLAST_AUDIO;
 assert.ok(t.gain>r.gain&&t.audibleRange>r.audibleRange);assert.notEqual(t.sample,r.sample);
 const g=battle();g.requestSupport(0,'missile');g.requestSupport(0,'a10');
 for(const u of g.combatants())detonateBannerAssault(g,u);
 const sounds=[],audio=new GameAudio();
 audio.play=(sample,x,z,l,loop,mix)=>sounds.push({sample,x,z,mix});
 audio.handle(g.events.filter(e=>e.type==='explosion'),{x:0,z:0});
 const group=sounds.filter(o=>o.sample===r.sample);assert.equal(group.length,8);
 assert.equal(sounds.filter(o=>o.sample===t.sample).length,1);
 assert.equal(new Set(group.map(o=>o.z)).size,8);assert.ok(group[0].mix.gain>group[7].mix.gain);
});
