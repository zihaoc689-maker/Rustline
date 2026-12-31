import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
import {updateUltimates,commandUltimate} from '../ultimates.js';
import {LEVIATHAN,startGround,updateGround} from '../ultimate-ground.js';
import {heavySupportCount,tankSupportCount,updateTacticalSupport,createArmoredSupport} from '../tactical-support.js';
import {WEAPONS} from '../arsenal.js';
import {weaponSpread,weaponRange,bulletHeightAt} from '../ballistics.js';
import {wreckMotion} from '../leviathan-wreck.js';
import {snapshot,restore} from '../battle-archive.js';
import {pressInfantry} from '../infantry-pressure.js';
import {groundVehicleClearance,groundVehicleHitVolumes} from '../ground-vehicle-collision.js';
import {bradleyMissilePose,updateBradleyMissiles} from '../bradley-missiles.js';
import {interceptZtz100Threat} from '../ztz100-passives.js';
import {moduleAt} from '../armor-systems.js';
import {towerDefensePost} from '../tactics.js';
import {drawLeviathanThumbnail,leviathanGunPose} from '../ultimate-ground-art.js';
import {Renderer} from '../renderer.js';
import {drawProjectile,projectileProjection,projectileContactScreen} from '../vehicle-art.js';
import {groundPerspective} from '../vehicle-aim.js';
import {LEV_LAYOUT,LEV_ROOF,LEV_FAILURES,LEV_EJECT,levBurst,leviathanFlakMuzzle,auxRoot} from '../leviathan-layout.js';
import {headlampAnchor} from '../battle-lighting.js';
import {readFileSync} from 'node:fs';

const make=(leftFaction,options={})=>new Game({map:10,mode:'ArmorConflict',playerTeam:0,leftFaction,rightFaction:'US',seed:320,...options});
const dt=1/60;
function requested(faction,z=1640){
 const g=make(faction);
 g.state.time=181;g.state.support.points[0]=5200;
 const result=g.requestSupport(0,'nuke',{x:3600,z});assert.ok(result.ok,result.reason);
 const u=g.state.ultimates[0],warning=u.warning;
 g.state.time+=warning-.02;updateUltimates(g,warning-.02);assert.equal(u.phase,'warning');
 g.state.time+=.02;updateUltimates(g,.02);assert.equal(u.phase,'active');
 assert.equal(g.state.support.points[0],200);
 return {g,u,v:g.findControllable(u.unitId)};
}
const alive=(g,u)=>g.units.filter(v=>v.ultimateId===u.id&&v.hp>0);
function platform(){
 const scene=requested('Russia'),{g,v}=scene;
 g.units=[v];g.covers=[];g.supplyStations=[];g.supports=[];
 v.x=1600;v.z=1640;v.direction=1;v.cannon.x=v.x;v.cannon.z=v.z;
 return scene;
}
test('Leviathan enters both sides of all three maps, with true armor volume, and reaches each ordered lane',()=>{
 for(const map of [10,11,12])for(const team of [0,1])for(const z of [650,1700,2730]){
  const g=make('Russia',{map,rightFaction:'Russia'});g.units=[];
  const u={team,id:++g.id,x:g.width/2,z,kind:'leviathan'};
  startGround(g,u);const v=g.findControllable(u.unitId);
  assert.equal(v.hp,30000);assert.equal(v.supportFaction,'lev');
  assert.equal(groundVehicleClearance(v).x,509);
  const [hull,turret]=groundVehicleHitVolumes(v,g.depth);
  assert.ok(hull.maxX-hull.minX>=1000&&hull.minH>0&&turret.maxH>=265);
  assert.equal(tankSupportCount(g,team),0);
  for(let i=0;i<570&&!v.deploymentComplete;i++){g.state.time+=.125;updateTank(g,v,.125);}
  assert.ok(v.deploymentComplete);assert.ok(Math.abs(v.x-g.width/2)<25&&Math.abs(v.z-z)<110);
 }
});
test('Unchanged PNG, lamp, upper tier and five independent weapon origins share the same broadside registration',()=>{
 const src=readFileSync(new URL('../assets/ultimate/leviathan.png',import.meta.url));
 assert.deepEqual([src.readUInt32BE(16),src.readUInt32BE(20)],[LEV_LAYOUT.width,LEV_LAYOUT.height]);
 const {v,g}=platform();
 const dir=[1,-1,1,1,-1];
 const tips=[[402,380],[1911,371],[189,430],[928,138],[2155,438]];
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
 for(const f of [-1,1]){
  v.direction=v.cannon.facing=f;
  for(const [i,[px,py]] of tips.entries()){
   const facing=dir[i]*f,gun=auxRoot(v,i,facing);
   near(gun.x+gun.length*facing,v.x+(1118-px)*.512*f);
   near(gun.h,(682-py)*.512);
  }
  const lamp=headlampAnchor({project:(x,z)=>({x,y:z,scale:1})},v,'Leviathan');
  near(lamp.x,v.x+(1118-189)*.512*f);near(lamp.y,v.z-(682-542)*.512);
  const [hull,top]=groundVehicleHitVolumes(v,g.depth);
  v.cannon.facing=-f;
  const [same,flipped]=groundVehicleHitVolumes(v,g.depth);
  assert.deepEqual(hull,same);near(top.maxX+flipped.minX,2*(v.x-40*.512*f));
  assert.ok(top.maxH>320&&hull.minH>50&&hull.maxH>170);
 }
});
test('Traversing over the rear deck and pitching both ways preserves both actual tube tips',()=>{
 const {g,v}=platform();g.takeControl(v.id);
 for(const body of [1,-1])for(const gun of [-1,1])for(const incline of [-1,1]){
  v.direction=body;
  const aim={x:v.x+1350*gun,z:v.z+185*incline};
  updateTank(g,v,.75,{aim});
  for(const tube of [0,1]){
   v.cannon.cooldown=0;
   const tick=v.cannonShots;
   updateTank(g,v,dt,{aim,fire:true});
   assert.equal(v.cannonShots,tick+1);
   const b=g.bullets.at(-1),pivot=tube?884:877;
   assert.equal(v.cannon.facing,gun);
   assert.ok(Math.abs(b.tankBore.root.x-v.x-(-40*body+(1158-pivot)*gun)*.512)<1e-6);
   assert.ok(Math.abs(Math.hypot(b.x-b.tankBore.root.x,(b.z-v.z)*.68)-(pivot-175)*.512)<1e-6);
   assert.equal(b.originX,b.tankBore.muzzle.x);
   assert.equal(b.originZ,b.tankBore.muzzle.z);
   assert.equal(Math.sign(b.z-v.z),incline);
  }
 }
});
test('Manual twin gun alternates actual muzzle heights, rage increases reload rate and destroyed weapon stops fire',()=>{
 const {g,v,u}=platform();
 assert.ok(g.takeControl(v.id));
 const input={aim:{x:v.x+1800,z:v.z},fire:true};
 const shots=[];
 for(let i=0;i<=90;i++){
  g.state.time+=dt;updateTank(g,v,dt,input);
  if(g.bullets.length>shots.length)shots.push(g.bullets.at(-1));
 }
 assert.equal(shots.length,2);
 assert.deepEqual(shots.map(b=>b.startH),[(682-234)*.512,(682-296)*.512]);
 assert.ok(shots.every(b=>Math.abs(b.originX-v.x-(1118-175)*.512)<.01&&b.ultimateId===u.id));
 v.hp=7200;updateTank(g,v,dt,input);assert.equal(v.cannon.fireRateMultiplier,2.7);
 const point={x:v.x+25,z:v.z,h:186};
 g.hit(v,7800,{kind:'blast',impactPoint:point,attacker:{x:v.x-450,z:v.z,team:1}});
 assert.ok(v.faults.gun);v.cannon.cooldown=0;updateTank(g,v,dt,input);
 assert.equal(v.cannonShots,2);
});
test('Independent secondary stations track, fire from their pivots, and loft missiles with live lock',()=>{
 const {g,v,u}=platform();
 for(let j=0;j<4;j++)g.spawnUnit(1,{x:v.x+(j%2?-1:1)*(750+j*30),z:v.z+23*j});
 const before=g.state.support.points[0];
 for(let i=0;i<171;i++){
  g.state.time+=dt;updateTank(g,v,dt,{aim:{x:v.x+1400,z:v.z}});
 }
 for(const gun of v.levGuns){
  const shot=g.bullets.find(b=>b.unitId===gun.id);
  assert.ok(shot&&shot.ultimateId===u.id,gun.id);
  assert.ok(Math.abs(shot.tankBore.root.x-gun.x)<.1);
  assert.equal(shot.originX,shot.tankBore.muzzle.x);
  assert.equal(shot.originZ,shot.tankBore.muzzle.z);
 }
 assert.equal(g.supportMissiles.length,4);
 assert.equal(new Set(g.supportMissiles.map(p=>p.targetId)).size,4);
 const missile=g.supportMissiles[0];assert.equal(missile.volley,'vertical');
 assert.equal(missile.originH,(682-162)*.512);
 const pose=bradleyMissilePose(missile,0);assert.ok(pose.vh>0&&pose.vx===0);
 const original=missile.targetX;g.findControllable(missile.targetId).x+=20;
 updateBradleyMissiles(g,.03);assert.ok(missile.targetX>original);
 assert.ok(interceptZtz100Threat(g,v,{team:1,id:10001,weapon:'AbramsCannon',x:v.x+580,z:v.z,h:99}));
 assert.equal(v.ztz100Defense.charges,1);
 updateBradleyMissiles(g,2.5);
 assert.equal(g.supportMissiles.length,0);assert.equal(g.state.support.points[0],before);
});
test('Directional armor, escort protection, local damage and station cap are independent of system upgrades',()=>{
 const {g,v,u}=platform();v.x=1800;v.z=1600;
 const foe={team:1,x:v.x+900,z:v.z};
 const hit=()=>g.hit(v,1000,{kind:'blast',attacker:foe});
 assert.equal(hit(),350);foe.x=v.x-900;assert.equal(hit(),500);foe.x=v.x;foe.z=v.z+550;assert.equal(hit(),450);
 const ally=g.spawnUnit(0,{x:v.x+140,z:v.z});updateGround(g,u,dt);
 assert.equal(g.hit(ally,40,{attacker:foe,kind:'blast'}),30);
 assert.equal(ally.pressure,29*.60);
 for(const [x,h,key] of [[-310,100,'engine'],[65,62,'drive'],[-80,297,'optic'],[232,150,'secondaryFront'],[-272,149,'secondaryRear']]){
  assert.equal(moduleAt(v,{x:v.x+x,h}),key);
 }
 g.hit(v,6200,{kind:'blast',attacker:foe,impactPoint:{x:v.x+230,h:140,z:v.z}});
 assert.ok(v.levAuxDamage[0]>0&&v.levAuxDamage[1]===0);
 g.supplyStations=[{team:0,x:v.x,z:v.z}];v.hp=17980;
 for(let i=0;i<140;i++){g.state.time+=dt;updateTank(g,v,dt,{});updateGround(g,u,dt);}
 assert.equal(v.hp,v.maxHp*LEVIATHAN.serviceCap);assert.equal(v.levAuxDamage[0],0);
 g.killUnit(v,foe);
 for(let i=0;i<61;i++){g.state.time+=.1;updateGround(g,u,.1);}
 assert.equal(u.salvageStage,9);assert.ok(g.armorWrecks.includes(v));assert.equal(u.phase,'finished');
});
test('All 120 tide units charge on the same tick with the full role mix and no queue',()=>{
 const {g,u}=requested('BrokenBanner',90);
 const units=alive(g,u);
 assert.equal(u.alive,120);assert.equal(u.deployed,120);
 assert.equal(new Set(units.map(a=>a.tideRushUntil)).size,1);
 assert.deepEqual([0,1,2].map(i=>units.filter(x=>x.tideLane===i).length),[72,24,24]);
 assert.equal(g.armorConflictInfantryCount(0),32);assert.equal(heavySupportCount(g,0),0);
 assert.equal(commandUltimate(g,u,{x:3500,z:3000}).ok,false);
 assert.equal(g.events.filter(e=>e.type==='tideCharge').length,1);
 assert.equal(g.events.filter(e=>e.type==='tideWave').length,0);
 const advance=seconds=>{g.state.time+=seconds;updateUltimates(g,seconds);};
 const roster=g.units.filter(a=>a.ultimateId===u.id);
 assert.equal(roster.filter(a=>a.weapon==='M240').length,18);
 assert.equal(roster.filter(a=>a.weapon==='HeavyRPG').length,12);
 assert.equal(roster.filter(a=>a.weapon==='HeavyFlamethrower').length,6);
 assert.equal(roster.filter(a=>a.supportRole!=='heavy'&&a.weapon!=='M240').length,84);
 assert.ok(g.time<u.finalRushUntil);assert.ok(alive(g,u).some(a=>a.tidePace>1.45));
 for(const a of alive(g,u))g.killUnit(a);
 advance(dt);assert.equal(g.state.ultimates.length,0);
});
test('Tide troops gain suppression resistance, short-lived rally stacks and never prevent a defeat',()=>{
 const {g,u}=requested('BrokenBanner');
 const [a,b]=alive(g,u);
 pressInfantry(g,a,100);assert.equal(a.pressure,30);
 g.killUnit(b);updateGround(g,u,dt);assert.equal(a.tideStacks,1);
 assert.ok(a.tidePace>1.3);
 g.state.time+=16;updateGround(g,u,dt);assert.equal(a.tidePace,1);
 g.units=g.units.filter(a=>a.team===1||a.ultimateId===u.id);g.checkVictory();assert.equal(g.winner,1);
});
test('Horde platform covers the tower and extra troops have valid perimeter posts without consuming reinforcement slots',()=>{
 const g=make('Russia',{map:9,mode:'Monster',playerFaction:'Russia',coalitionLanes:['BrokenBanner','Russia','Europe']});
 const n=g.coalitionCount('BrokenBanner'),tower=g.state.signalTower;
 const call={kind:'tide',team:0,id:++g.id,z:tower.z,ownerFaction:'BrokenBanner'};
 startGround(g,call);assert.equal(g.coalitionCount('BrokenBanner'),n);
 for(const a of alive(g,call)){const p=towerDefensePost(g,a);assert.ok(Number.isFinite(p?.x)&&Math.hypot(p.x-tower.x,p.z-tower.z)<875);}
 const platform={kind:'leviathan',id:++g.id,team:0,z:tower.z,ownerFaction:'Russia'};
 startGround(g,platform);const v=g.findControllable(platform.unitId);
 assert.ok(v.deployTarget.x>tower.x&&v.x>=tower.x-900);
});
test('Save/restore reconnects every physical mount, preserves activation timestamps and produces deterministic shots',()=>{
 const {g,v}=platform();g.takeControl(v.id);
 g.spawnUnit(1,{x:v.x+1130,z:v.z+160});
 const save=structuredClone(snapshot(g)),copy=make('Russia');restore(copy,save);
 assert.ok(copy.player.levGuns.every(a=>a.weaponVehicle===copy.player));
 for(const state of [g,copy])for(let i=0;i<36;i++)state.step(dt,{fire:true,aim:{x:2760,z:1660}});
 assert.deepEqual(copy.bullets,g.bullets);
 assert.deepEqual(copy.state.ultimates,g.state.ultimates);
 const noop=()=>{};
 const ctx={save:noop,restore:noop,fillRect:noop,rotate:noop,translate:noop,scale:noop};
 const card=drawLeviathanThumbnail(ctx,0,0,375,128);
 assert.ok(card.visualBounds.w>300&&card.mainBarrel.muzzle.x<75);
});
function comparison(type,steps,movement,health=1){
 const g=make(type==='US'?'US':'Russia');Object.assign(g,{units:[],supports:[],covers:[],supplyStations:[]});
 const z=1640;
 let v;
 if(type==='US'){
  v=createArmoredSupport(g,0,4700,z,'us',{});
  Object.assign(v,{x:1600,z,phase:'roaming',deploymentComplete:true,entryMissileShots:2});
  g.supports.push(v);
 }else{
  const call={id:++g.id,team:0,x:3500,z,kind:'leviathan'};
  startGround(g,call);v=g.findControllable(call.unitId);v.x=1600;v.z=z;
 }
 v.hp=v.maxHp*health;
 g.takeControl(v.id);
 const right=g.spawnUnit(1,{kind:'tank',x:v.x+810,z});
 const left=g.spawnUnit(1,{kind:'tank',x:v.x-810,z});
 const guns=type==='US'?[v.cannon]:v.levGuns.slice(0,2);
 g.random=()=>.5;
 const rounds=guns.map(()=>[]);
 const frames=[];
 for(let i=0;i<steps;i++){
  right.x=v.x+810;left.x=v.x-810;
  const input={moveX:movement(i),aim:{x:right.x,z},fire:type==='US'};
  const prev=g.bullets.length;
  g.state.time+=dt;
  if(type==='US')updateTacticalSupport(g,dt,input);else updateTank(g,v,dt,input);
  frames.push(v.moving);
  for(const b of g.bullets.slice(prev)){
   const j=guns.findIndex(actor=>actor.id===b.unitId);if(j===-1)continue;
   const actor=guns[j],w=WEAPONS[b.weapon];
   rounds[j].push([i,b.weapon,b.speed,b.damage,b.blastRadius,b.armoredDamageMultiplier,b.leopardCriticalShot,b.directDamageMultiplier,weaponRange(actor,w),actor.shotInterval,weaponSpread(actor,w,g.time),actor.shotSpread.charge,actor.fireRateMultiplier]);
  }
 }
 return {g,v,frames,rounds};
}
test('Both independent side guns follow a real US Bradley shot for shot over eight seconds in motion or at rest',()=>{
 for(const moving of [0,1])for(const health of [.18,1]){
  const us=comparison('US',480,()=>moving,health);
  const lev=comparison('Russia',480,()=>moving,health);
  assert.ok(us.frames.every(k=>Number(k)===moving));
  assert.deepEqual(lev.frames,us.frames);
  const record=us.rounds[0];
  assert.equal(record.length,moving?16:19);
  for(const salvo of lev.rounds)assert.deepEqual(salvo,record);
  assert.equal(record[0][9],moving?.5:1/2.3);
  assert.equal(record.at(-1)[10],.0216*1.35*2);
  const bradley=us.v.cannon;
  for(const gun of lev.v.levGuns.slice(0,2)){
   assert.equal(gun.weapon,bradley.weapon);
   assert.equal(gun.damageMultiplier,bradley.damageMultiplier);
   assert.equal(gun.spreadCapMultiplier,bradley.spreadCapMultiplier);
  }
  for(const b of lev.g.bullets.filter(b=>b.weapon==='BradleyCannon')){
   assert.equal(b.visual,'cannon');
   assert.equal(b.blastRadius,125);assert.equal(b.speed,2125);
   assert.equal(b.armoredDamageMultiplier,undefined);
   assert.equal(b.leopardCriticalShot,undefined);
   assert.equal(b.directDamageMultiplier,undefined);
   assert.equal(b.damage,200);
  }
  assert.ok(lev.g.effects.some(e=>e.type==='cannonMuzzle'&&e.weapon==='BradleyCannon'&&e.life===.11));
 }
});
test('A single roof socket shares cooldown and muzzle with flak, including a restored six-mount prototype',()=>{
 const {g,v}=platform();
 assert.equal(LEV_LAYOUT.aux.filter(x=>x.roof).length,1);
 assert.equal(v.levGuns.length,5);assert.equal(v.levGuns[LEV_ROOF],v.remote);
 const saved=structuredClone(snapshot(g)),old=saved.game.units[0],copy=make('Russia');
 old.levGuns.splice(3,0,{...old.remote,aimHeading:1.45});old.remote={...old.remote,id:'obsolete'};
 for(const [i,gun] of old.levGuns.slice(0,2).entries()){
  delete gun.bradleyClock;
  gun.weapon=i?'BradleyCannon':'BMPTAutocannon';gun.fireRateMultiplier=i?6:1;
  gun.cooldown=1/24;gun.shotInterval=1/12;
 }
 restore(copy,saved);const t=copy.units[0];
 assert.equal(t.levGuns.length,5);assert.equal(t.remote,t.levGuns[LEV_ROOF]);
 for(const gun of t.levGuns.slice(0,2)){
  assert.equal(gun.weapon,'BradleyCannon');assert.equal(gun.fireRateMultiplier,1.15);
  assert.equal(gun.cooldown,.5/2.3);
 }
 assert.equal(new Set(t.levGuns.map(a=>a.id)).size,5);
 t.remote.cooldown=0;
 const drone={x:t.x+550,z:t.z,h:t.remote.muzzleHeight};
 const tip=leviathanFlakMuzzle(copy,t,drone);
 const origin=auxRoot(t,LEV_ROOF);
 assert.ok(Math.abs(tip.x-origin.x-origin.length)<1e-8);
 assert.equal(leviathanFlakMuzzle(copy,t,drone),null);
 copy.spawnUnit(1,{x:t.x+700,z:t.z});
 updateTank(copy,t,dt,{aim:{x:t.x+1900,z:t.z}});
 assert.equal(copy.bullets.filter(b=>b.unitId===t.remote.id).length,0);
});
test('Independent wreck phases progress in order and detached armour has a deterministic landing',()=>{
 const {g,v,u}=platform();
 const foe={team:1,x:v.x-800,z:v.z};
 g.killUnit(v,foe);g.effects.length=0;
 for(const [i,[at]] of LEV_FAILURES.entries()){
  g.state.time=v.deathAt+at;updateGround(g,u,dt);
  const b=levBurst(v,i),blasts=g.effects.filter(e=>e.type==='cannonExplosion');
  assert.equal(u.salvageStage,i+1);assert.equal(blasts.length,i+1);
  for(const k of ['x','z','h','radius'])assert.equal(blasts[i][k],b[k]);
 }
 assert.ok(LEV_EJECT>5&&LEV_EJECT<6);
 const arc=t=>wreckMotion(t,1,350,210,290,3);
 assert.ok(arc(.42).y<0);assert.equal(arc(1).landed,true);
 assert.ok(arc(1.1).y<arc(1).y);assert.deepEqual(arc(2),arc(12));
 assert.equal(arc(2).x,350);assert.equal(arc(2).y,210);
});
function projection(g,v,scale,pan){
 const lines=[];
 const r={scale,width:1678,height:916,camera:{x:v.x+pan,z:v.z-205},ctx:{save(){},restore(){}},rect(){},
  line:(a,b)=>lines.push(a,b),lines,perspective:z=>groundPerspective(z,g.depth),project:Renderer.prototype.project};
 return r;
}
function distanceToBore(b,p){
 const dx=b.muzzle.x-b.pivot.x,dy=b.muzzle.y-b.pivot.y;
 return Math.abs((p.x-b.pivot.x)*dy-(p.y-b.pivot.y)*dx)/Math.hypot(dx,dy);
}
test('All five live mounts, shot origins and projected trails share an axis in both directions, at close range and while moving',()=>{
 let worst=0,n=0;
 for(const i of [0,1,2,3,4])for(const d of [1,-1])for(const m of [0,1])for(const [range,dz] of [[144,38],[345,-125],[770,271],[835,-275]]){
  const {g,v}=platform();g.random=()=>.5;
  const gun=v.levGuns[i],root=auxRoot(v,i,d);
  g.spawnUnit(1,{x:root.x+range*d,z:v.z+dz,weapon:'AK'});
  let b;
  for(let frame=0;frame<48&&!b;frame++){
   g.state.time+=dt;updateTank(g,v,dt,{moveX:m,aim:{x:v.x+1550*d,z:v.z}});
   b=g.bullets.find(b=>b.unitId===gun.id);
  }
  assert.ok(b&&b.tankBore.levTarget,gun.id+' did not fire '+[d,m,range,dz]);
  for(const [scale,pan] of [[.55,174],[1.6,-343],[2.18,22]]){
   const r=projection(g,v,scale,pan),bore=leviathanGunPose(r,v,i);
   const project=projectileProjection(r,b);
   const tip=project(b.tankBore.origin);
   worst=Math.max(worst,Math.hypot(tip.x-bore.muzzle.x,tip.y-bore.muzzle.y));
   for(const t of [.08,.39,.72,1]){
    const distance=t*b.aimDistance;
    const shot={...b,x:b.originX+b.dx*distance,z:b.originZ+b.dz*distance,distance,h:bulletHeightAt(b,distance)};
    drawProjectile(r,shot);
    for(const p of r.lines)worst=Math.max(worst,distanceToBore(bore,p));
    r.lines.length=0;n++;
   }
  }
 }
 assert.equal(n,960);
 assert.ok(worst<1e-6,'maximum screen error '+worst);
});
test('Impact sparks, autocannon blast and the final streak meet the same visible armour edge across depth offsets',()=>{
 let hits=0;
 for(const i of [0,1,2,3,4])for(const dir of [1,-1])for(const [range,dz] of [[255,38],[345,-125],[770,271],[835,-275],[583,130],[470,65],[770,-39]]){
  const {g,v}=platform();g.random=()=>.5;
  const gun=v.levGuns[i],root=auxRoot(v,i,dir);
  g.spawnUnit(1,{x:root.x+range*dir,z:v.z+dz,kind:'tank'});
  let b;
  for(let frame=0;frame<48&&!b;frame++){
   g.state.time+=dt;updateTank(g,v,dt,{aim:{x:v.x+1550*dir,z:v.z}});
   b=g.bullets.find(b=>b.unitId===gun.id);
  }
  assert.ok(b);
  g.bullets=[b];g.effects=[];g.traces=[];
  const r=projection(g,v,1.35,227),bore=leviathanGunPose(r,v,i);
  for(let step=0;step<41&&g.bullets.length;step++)g.updateBullets(dt);
  const hit=g.effects.find(e=>e.visibleArmorContact);
  assert.ok(hit&&b.levArmor);
  const blast=projectileContactScreen(r,hit);
  assert.ok(distanceToBore(bore,blast)<1e-6);
  drawProjectile(r,b,null,1,hit.visibleArmorContact,false);
  for(const point of r.lines)assert.ok(distanceToBore(bore,point)<1e-6);
  assert.ok(Math.hypot(blast.x-r.lines[1].x,blast.y-r.lines[1].y)<1e-6);
  hits++;
 }
 assert.equal(hits,70);
});
test('The anti-aircraft beam shares the same projected socket, including steep off-axis shots',()=>{
 const {g,v}=platform();
 for(const dir of [-1,1])for(const dz of [-415,0,316]){
  v.remote.cooldown=0;
  const target={x:v.x+dir*323,z:v.z+dz,h:141};
  let tip;
  for(let i=0;i<10&&!tip;i++)tip=leviathanFlakMuzzle(g,v,target);
  assert.ok(tip);
  const r=projection(g,v,1.9,-255),pose=leviathanGunPose(r,v,LEV_ROOF);
  const muzzle=r.project(tip);
  assert.ok(Math.hypot(muzzle.x-pose.muzzle.x,muzzle.y-pose.muzzle.y)<1e-6);
  assert.ok(distanceToBore(pose,r.project(target))<1e-6);
 }
});
