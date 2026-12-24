import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {updateBullets,weaponRange,HYENA_TRACER} from '../ballistics.js';
import {updateTacticalSupport,createArmoredSupport} from '../tactical-support.js';
import {advanceBannerAssault,advanceBannerMist,createBannerMist} from '../banner-support.js';
import {bannerMortarPoint} from '../banner-art.js';
import {BANNER,bannerInMist} from '../banner-rules.js';
import {FACTION_RADIO} from '../radio.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function battle(team=0){
 const g=new Game({mode:'ArmorConflict',map:10,playerTeam:team,leftFaction:'BrokenBanner',rightFaction:'BrokenBanner',seed:311});
 g.spectate();g.units=[];g.covers=[];g.supports=[];g.vehicles=[];g.effects=[];g.events=[];g.sightLimit=Infinity;
 g.state.support.points.fill(10000);
 for(const a of g.state.support.autoEnabled)for(const k in a)a[k]=false;
 return g;
}
function order(g,team,kind,x,z=g.depth/2){
 const call=g.requestSupport(team,kind);
 assert.ok(call.ok);
 const unit=g.combatants().find(u=>u.id===call.supportId);
 return Object.assign(unit,{x,z});
}
const blasts=g=>g.events.filter(e=>e.type==='bannerDetonation');

test('Interception by direct fire, blast, or burning uses contact damage once at the stop point and preserves the kill',()=>{
 for(const skill of ['missile','a10'])for(const team of [0,1])for(const kind of ['bullet','blast','burn']){
  const g=battle(team),x=g.width/2,z=g.depth/2,u=order(g,team,skill,x);
  const truck=skill==='a10',b=truck?BANNER.truck:BANNER.runners;
  assert.equal(u.hp,truck?4000:1200);
  const fighter=(side,dx)=>Object.assign(g.spawnUnit(side,{x:x+dx,z}),{hp:20000,maxHp:20000,shield:false});
  const ally=fighter(team,30),within=fighter(1-team,b.radius*.8),away=fighter(1-team,b.radius+10);
  const old=g.state.kills[1-team];
  g.hit(u,100000,{attacker:away,kind});
  g.hit(u,100000,{attacker:away,kind});g.killUnit(u,away);
  advanceBannerAssault(g,u,.05);
  assert.equal(g.state.kills[1-team],old+1);
  assert.equal(u.hp,0);assert.equal(u.state,'death');assert.ok(u.spentCharge);
  near(within.maxHp-within.hp,b.damage*.36);
  assert.equal(away.hp,away.maxHp);assert.equal(ally.hp,ally.maxHp);
  assert.deepEqual(blasts(g).map(e=>[e.x,e.z,e.intercepted,e.truck]),[[x,z,true,truck]]);
  assert.equal(g.events.filter(e=>e.type==='explosion'&&e.unitId===u.id).length,1);
  assert.equal(g.effects.filter(e=>e.type==='cameraShake'&&e.sourceId===u.id).length,1);
  assert.deepEqual(g.effects.filter(e=>e.kind==='banner').map(e=>[e.radius,e.duration]),[[truck?800:420,truck?3.1:1.4]]);
  if(truck)assert.equal(g.armorWrecks.filter(w=>w===u).length,1);
 }
});

test('Opposing runner chain reactions do not feed back into a previous death',()=>{
 const g=battle(),x=g.width/2,z=g.depth/2;
 const left=order(g,0,'missile',x),right=order(g,1,'missile',x+40);
 const tail=g.units.find(u=>u.team===0&&u!==left);
 Object.assign(tail,{x:x+75,z});
 const shooter=g.spawnUnit(1,{x:x+1300,z});
 g.hit(left,9999,{attacker:shooter,kind:'blast'});
 assert.deepEqual(blasts(g).map(e=>e.unitId),[left.id,right.id,tail.id]);
 assert.deepEqual(g.state.kills,[1,2]);
 assert.ok([left,right,tail].every(u=>u.hp===0&&u.spentCharge));
 assert.equal(shooter.hp,shooter.maxHp);
});

test('A mortar salvo crosses the frontline as a set of arcs and releases a single full-depth hostile wall on landing',()=>{
 for(const team of [0,1]){
  const g=battle(team),x=g.width/2,s=createBannerMist(g,{x},team,'BrokenBanner');
  const act=t=>{g.state.time=t;s.age=t;advanceBannerMist(g,s);};
  assert.ok(s.shells.length>=3);
  assert.equal(new Set(s.shells.map(q=>q.launchAt)).size,s.shells.length);
  for(const q of s.shells){
   const {point,origin,launchAt,landAt,peak}=q,apex=bannerMortarPoint(q,(landAt+launchAt)*.5);
   assert.ok((point.x-origin.x)*(team?-1:1)>0);
   assert.ok(Math.abs(point.x-x)<s.width/2&&point.z>0&&point.z<s.depth);
   assert.equal(landAt,s.warning);assert.ok(apex.h>=peak&&peak>300);
   near(apex.x,(point.x+origin.x)*.5);near(apex.z,(point.z+origin.z)*.5);
   const final=bannerMortarPoint(q,landAt);near(final.x,point.x);near(final.z,point.z);near(final.h,0);
  }
  const hostile=[1,s.z,g.depth-1].map(z=>g.spawnUnit(1-team,{x,z}));
  const friend=g.spawnUnit(team,{x,z:s.z});
  act(.1);assert.ok(s.shells.some(q=>q.launched)&&s.shells.some(q=>!q.launched));
  act(s.warning-.001);
  assert.ok(s.shells.every(q=>q.launched&&!q.landed));
  assert.ok(hostile.every(u=>u.hp===u.maxHp&&!u.bannerGas));
  assert.equal(g.effects.filter(e=>e.kind==='bannerMist').length,0);
  act(s.warning);act(s.warning);act(s.warning+.02);
  assert.ok(s.shells.every(q=>q.landed));
  assert.deepEqual(g.effects.filter(e=>e.kind==='bannerMist').map(e=>[e.x,e.z]),s.shells.map(q=>[q.point.x,q.point.z]));
  for(const type of ['bannerMortarLaunch','bannerMortarImpact'])assert.equal(g.events.filter(e=>e.type===type).length,s.shells.length);
  assert.ok(hostile.every(u=>bannerInMist(u,g.time)&&u.hp===u.maxHp-22));
  assert.ok(!friend.bannerGas&&friend.hp===friend.maxHp);
 }
});

test('Hyena AI acquires a soldier beyond 1000 and manual fire uses the same longer, travel-limited tracer in either direction',()=>{
 for(const team of [0,1])for(const manual of [false,true]){
  const g=battle(team),x=g.width/2,z=g.depth/2,dir=team?-1:1;
  const v=createArmoredSupport(g,team,x,z,'bb',{});
  Object.assign(v,{x,z,phase:'free',deploymentComplete:true,direction:dir,facing:dir});g.supports.push(v);
  const foe=g.spawnUnit(1-team,{x:x+dir*1350,z});
  if(manual)assert.ok(g.takeControl(v));
  for(let i=0;i<60&&!g.bullets.length;i++){
   g.state.time+=1/60;
   updateTacticalSupport(g,1/60,manual?{aim:{x:foe.x,z},fire:true}:{});
  }
  const b=g.bullets[0];assert.ok(b?.tankBore);
  assert.equal(b.tracerStyle,'hyenaHMG');assert.equal(b.range,1500);
  assert.equal(weaponRange(v.cannon,WEAPONS.BradleyHMG),1500);
  assert.equal(weaponRange({},WEAPONS.BradleyHMG),1000);
  assert.equal(HYENA_TRACER.LENGTH,110);
  if(!manual)assert.equal(v.cannonTargetId,foe.id);
  for(const distance of [24,470]){
   g.bullets=[{...b,range:distance}];g.traces=[];updateBullets(g,1);
   const t=g.traces[0];
   assert.ok(t);near(Math.hypot(t.x1-t.x0,t.z1-t.z0),Math.min(110,distance));
   near(t.duration,HYENA_TRACER.FADE_SECONDS);assert.equal(t.projectile.tracerStyle,'hyenaHMG');
  }
 }
});

test('The new Hyena support call has the reviewed text, normalized volume and matching local media',()=>{
 const dir=new URL('../assets/support-radio/',import.meta.url);
 const clip=JSON.parse(readFileSync(new URL('manifest.json',dir))).files.find(f=>f.id==='bb-armor');
 assert.equal(clip.script,"Let's rock and roll!");assert.ok(clip.time<2);
 assert.equal(clip.normalizationGain,FACTION_RADIO[clip.id].normalizationGain);
 near(clip.normalizationGain*clip.activeRMS,.09141894374264277);
 assert.equal(createHash('sha256').update(readFileSync(new URL(clip.file,dir))).digest('hex'),clip.sha256);
});
