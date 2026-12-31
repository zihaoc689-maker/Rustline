import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Game} from '../engine.js';
import {BANNER,BANNER_SKILLS,bannerGasSpeed} from '../banner-rules.js';
import {advanceBannerMist,advanceBannerAssault,chooseBannerPoint} from '../banner-support.js';
import {armorSupportCount,tankSupportCount,updateTacticalSupport,deployPendingSupport} from '../tactical-support.js';
import {FACTION_RADIO} from '../radio.js';
import {headlampAnchor} from '../battle-lighting.js';
import {groundVehicleClearance,groundVehicleHull,groundVehicleHitVolumes} from '../ground-vehicle-collision.js';
import {snapshot,restore} from '../battle-archive.js';

function battle(options={}){
 const g=new Game({mode:'ArmorConflict',map:10,playerTeam:0,leftFaction:'BrokenBanner',rightFaction:'US',seed:309,...options});
 g.state.support.points.fill(9999);
 g.events=[];
 return g;
}
const center=g=>({x:g.width/2,z:g.depth/2});
const arrivals=g=>g.events.filter(e=>e.type==='supportArrived');
const detonations=g=>g.events.filter(e=>e.type==='bannerDetonation');

test('断旗 ships only six support reports with the new short Hyena call and no unit responses',()=>{
 const root=new URL('../assets/support-radio/',import.meta.url);
 const clips=JSON.parse(readFileSync(new URL('manifest.json',root))).files.filter(f=>f.faction==='bb');
 const ids=Object.keys(BANNER_SKILLS).map(k=>'bb-'+k).sort();
 assert.deepEqual(Object.keys(FACTION_RADIO).filter(k=>k.startsWith('bb-')).sort(),ids);
 assert.deepEqual(readdirSync(root).filter(k=>k.startsWith('bb-')).sort(),ids.map(k=>k+'.mp3'));
 assert.deepEqual(clips.map(f=>f.id).sort(),ids);
 for(const f of clips){
  assert.equal(f.take,f.kind==='armor'?'R0':'A');
  assert.equal(f.title,BANNER_SKILLS[f.kind].label);
  if(f.kind==='armor'){assert.equal(f.script,"Let's rock and roll!");assert.ok(f.time>=1&&f.time<2);}
  else assert.ok(f.time>=2.5&&f.time<=3.3);
 }
});
test('infantry, heavy weapons, mounting the PK and ordinary reinforcement trucks stay off the radio',()=>{
 const g=battle(),pk=g.covers.find(c=>c.type==='pk'&&c.team===0&&!c.owner);
 assert.ok(pk);
 const unit=g.spawnUnit(0,{x:pk.x,z:pk.z});
 assert.equal(unit.maxHp,207);
 assert.ok(g.takeControl(unit));
 assert.ok(g.interact(unit,pk));
 assert.equal(unit.mounted,pk);
 g.dismount(unit);
 for(const weapon of ['Gatling','HeavyRPG','HeavyFlamethrower']){
  const heavy=g.spawnUnit(0,{supportRole:'heavy',weapon});
  assert.equal(heavy.maxHp,1000);
  assert.ok(g.takeControl(heavy));
 }
 g.spectate();
 assert.ok(g.dispatchVehicle(0,3));
 assert.deepEqual(arrivals(g),[]);
});
test('separate charge supports use ground routes, allow manual takeover and do not occupy regular slots',()=>{
 const g=battle(),point=center(g),count=g.armorConflictInfantryCount(0);
 const squad=g.requestSupport(0,'missile'),van=g.requestSupport(0,'a10');
 assert.equal(squad.supportCount,8);assert.equal(van.supportCount,1);
 assert.deepEqual(arrivals(g).map(e=>e.kind),['missile','a10']);
 assert.equal(g.armorConflictInfantryCount(0),count);
 assert.equal(armorSupportCount(g,0),0);
 const red=g.units.filter(u=>u.supportRole==='runner'),car=g.supports.find(u=>u.bannerTruck);
 assert.equal(red.length,8);assert.ok(car);assert.equal(new Set(red.map(u=>u.z)).size,8);
 for(const u of [...red,car]){
  assert.equal(g.takeControl(u),true);
  g.spectate();
  const x=u.x;
  for(let i=0;i<8;i++)advanceBannerAssault(g,u,1/60);
  assert.ok(u.x>x&&u.x<point.x);
 }
 assert.equal(g.state.support.points[0],9999-135-300);
 assert.equal(g.state.support.readyAt[0].missile,35);
 assert.equal(g.state.support.readyAt[0].a10,60);
 assert.equal(g.requestSupport(0,'missile',point).ok,false);
 assert.equal(arrivals(g).length,2);
});
test('intercepted and successful charges each detonate once with kill credit only for interception',()=>{
 for(const kind of ['missile','a10'])for(const stopped of [true,false]){
  const g=battle(),point=center(g);
  g.covers=[];g.units=[];
  const call=g.requestSupport(0,kind,point);
  const unit=g.combatants().find(u=>u.id===call.supportId);
  Object.assign(unit,point);
  const foe=g.spawnUnit(1,{x:point.x+30,z:point.z});
  const ally=g.spawnUnit(0,{x:point.x+34,z:point.z});
  if(stopped)g.hit(unit,100000,{attacker:foe,kind:'bullet'});
  advanceBannerAssault(g,unit,.02);advanceBannerAssault(g,unit,.02);
  assert.equal(unit.state,'death');assert.equal(unit.hp,0);
  assert.equal(ally.hp,ally.maxHp);
  assert.ok(foe.hp<foe.maxHp);
  assert.deepEqual(detonations(g).map(e=>e.intercepted),[stopped]);
  assert.equal(g.state.kills[1],stopped?1:0);
 }
});
test('mist respects rear line and warning, applies thirty pulses then eight lingering pulses',()=>{
 const g=battle({rightFaction:'Russia'}),at=center(g);
 assert.equal(g.requestSupport(0,'incendiary',{x:g.width-100,z:at.z}).ok,false);
 assert.equal(g.state.support.points[0],9999);
 const call=g.requestSupport(0,'incendiary',at);
 assert.equal(call.ok,true);assert.equal(call.cost,270);
 const zone=g.supports.find(s=>s.kind==='banner-mist');
 g.units=[];
 const soldier=g.spawnUnit(1,at),monster=g.spawnUnit(1,{kind:'monster',...at});
 const ally=g.spawnUnit(0,at),wounded=g.spawnUnit(1,at),tank=g.spawnUnit(1,{kind:'tank',...at});
 wounded.state='wounded';
 for(const u of g.units)Object.assign(u,{hp:1000,maxHp:1000,shield:false});
 const tick=t=>{zone.age=g.state.time=t;advanceBannerMist(g,zone);};
 tick(2.49);assert.equal(soldier.hp,1000);assert.equal(bannerGasSpeed(soldier,g.time),1);
 tick(2.5);assert.equal(soldier.hp,978);assert.equal(bannerGasSpeed(soldier,g.time),.7);
 soldier.x+=601;assert.equal(bannerGasSpeed(soldier,g.time),.7);
 tick(3);assert.equal(soldier.hp,956);
 for(let n=7;n<=34;n++)tick(n/2);
 assert.equal(bannerGasSpeed(soldier,g.time),1);
 assert.equal(soldier.hp,1000-8*22);assert.equal(monster.hp,1000-30*22);
 tick(17.5);assert.equal(zone.phase,'fading');assert.equal(bannerGasSpeed(monster,g.time),.7);
 for(let n=36;n<=43;n++)tick(n/2);
 assert.equal(monster.hp,1000-38*22);assert.equal(bannerGasSpeed(monster,g.time),1);
 for(const u of [ally,wounded,tank]){assert.equal(u.hp,1000);assert.equal(bannerGasSpeed(u,g.time),1);}
});
test('scrap convoy is eight distinct playable vehicles with one call and no consumption of regular slots',()=>{
 const g=battle(),p=center(g),initial=tankSupportCount(g,0);
 assert.equal(g.requestSupport(0,'steelFlood',p).ok,false);
 g.state.time=150;
 const call=g.requestSupport(0,'steelFlood',p);
 assert.equal(call.supportCount,8);assert.equal(call.cost,1500);
 assert.equal(new Set(call.supportIds).size,8);
 assert.equal(arrivals(g).length,1);assert.equal(arrivals(g)[0].supportKind,'steelFlood');
 assert.equal(armorSupportCount(g,0),0);assert.equal(tankSupportCount(g,0),initial);
 const tanks=g.units.filter(u=>u.steelFlood),pickups=g.supports.filter(u=>u.steelFlood);
 assert.equal(tanks.length,3);assert.equal(pickups.length,5);
 for(const u of [...tanks,...pickups]){
  assert.ok(call.supportIds.includes(u.id));
  assert.equal(u.maxHp,u.kind==='tank'?3800:1800);
  u.deploymentComplete=true;
  assert.ok(g.takeControl(u));
 }
 assert.equal(arrivals(g).length,1);
});
test('Hyena fires only its visible mounted machine gun from the actual muzzle on both sides',()=>{
 for(const team of [0,1]){
  const g=battle({rightFaction:'BrokenBanner',playerTeam:team}),{z}=center(g),dir=team?-1:1;
  g.units=[];g.covers=[];
  const purchase=g.requestSupport(team,'armor',center(g));
  assert.ok(purchase.ok);
  const car=g.supports.find(u=>u.id===purchase.supportId);
  g.supports=[car];
  Object.assign(car,{x:2000,z,deploymentComplete:true,phase:'free',direction:dir,facing:dir});
  assert.ok(g.takeControl(car));
  for(let n=0;n<60&&!g.bullets.length;n++)updateTacticalSupport(g,1/60,{aim:{x:2000+dir*400,z},fire:true});
  assert.equal(g.bullets.length,1);
  const bullet=g.bullets[0];
  assert.equal(bullet.weapon,'BradleyHMG');
  assert.ok(Math.abs(bullet.tankBore.origin.x-(2000+dir*48.195))<.01);
  assert.ok(Math.abs(bullet.tankBore.origin.h-121.905)<.01);
  assert.equal(bullet.tankBore.origin.z,z);
  assert.equal(car.missiles.length,0);
 }
});
test('Hyena shrink applies to both teams, convoy, training, restored saves and tilted headlights',()=>{
 const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected);
 const check=v=>{
  assert.equal(v.referenceGroundModel,'Hyena');
  const hull=groundVehicleHull(v),clearance=groundVehicleClearance(v),[body,gunner]=groundVehicleHitVolumes(v);
  near(v.radius,67.5);near(hull.maxX-hull.minX,332.64*.9);
  near(clearance.x,166.32*.9);near(clearance.z,58.212*.9);
  near(body.maxZ-v.z,clearance.z-4);
  assert.ok(gunner.maxH>hull.maxH&&gunner.maxH<181.02*.9);
  for(const tilt of [-.04,0,.04]){
   const view={project:()=>({x:200,y:320,scale:1.2})};
   const lamp=headlampAnchor(view,{...v,bodyMotion:{tilt}},'Hyena');
   const dx=133.56*v.direction,dy=46-75.81;
   near(lamp.x,200+1.2*.9*(dx*Math.cos(tilt)-dy*Math.sin(tilt)));
   near(lamp.y,320+1.2*.9*(dx*Math.sin(tilt)+dy*Math.cos(tilt)-46));
  }
 };
 for(const team of [0,1]){
  const g=battle({rightFaction:'BrokenBanner',playerTeam:team});
  g.state.time=150;
  assert.ok(g.requestSupport(team,'armor',center(g)).ok);
  assert.ok(g.requestSupport(team,'steelFlood').ok);
  const fleet=()=>g.supports.filter(v=>v.referenceGroundModel==='Hyena'&&v.team===team);
  assert.equal(fleet().length,7);fleet().forEach(check);
  const save=structuredClone(snapshot(g));
  save.game.supports.find(v=>v.referenceGroundModel==='Hyena').radius=75;
  restore(g,save);fleet().forEach(check);
 }
 const range=battle({training:true,rightFaction:'BrokenBanner',drill:{course:'armor',role:'armor'}});
 check(range.player);
 const targets=range.training.targets.filter(t=>t.vehicleKind==='bradley');
 assert.ok(targets.length);targets.forEach(check);
});
test('coalition lanes pay and announce separately, normal tank only announces when it arrives',()=>{
 const g=battle({mode:'Monster',map:0,coalitionLanes:['Europe','BrokenBanner','Russia'],playerFaction:'BrokenBanner',playerLane:1});
 const n=g.coalitionCount('BrokenBanner');
 for(const kind of ['tank','missile'])assert.ok(g.requestSupport(0,kind,center(g),'BrokenBanner').ok);
 assert.equal(g.coalitionCount('BrokenBanner'),n);
 assert.deepEqual(g.state.support.points,[9999,9999-350-135,9999]);
 assert.deepEqual(arrivals(g).map(e=>e.kind),['missile']);
 g.state.time=4;deployPendingSupport(g);
 assert.deepEqual(arrivals(g).map(e=>e.kind),['missile','tank']);
 for(const e of arrivals(g)){assert.equal(e.ownerFaction,'BrokenBanner');assert.equal(e.supportFaction,'bb');}
 assert.equal(g.requestSupport(0,'steelFlood',center(g),'BrokenBanner').ok,false);
});
test('breakthrough respects its existing restrictions and delivers the faction pickup',()=>{
 const g=battle({mode:'Breakthrough',map:1});
 const point={x:1500,z:g.depth/2};
 assert.equal(g.requestSupport(0,'a10',point).ok,false);
 assert.equal(g.requestSupport(0,'armor',point).ok,false);
 g.state.time=181;
 const order=g.requestSupport(0,'armor',point);
 assert.ok(order.ok,order.reason);
 const car=g.supports.find(u=>u.id===order.supportId);
 assert.equal(car.referenceGroundModel,'Hyena');
 assert.ok(g.takeControl(car));
});
test('the commander can target lone armor and combines enemies across different lanes',()=>{
 const g=battle(),{x,z}=center(g);
 const tank=g.spawnUnit(1,{kind:'tank',x,z});
 const infantry=[50,65,80,95].map((dx,i)=>g.spawnUnit(1,{x:x-1300+dx,z:70+i*(g.depth-140)/3}));
 const lone=chooseBannerPoint(g,0,[tank]);
 assert.equal(lone.x,x);assert.equal(lone.width,BANNER.mist.width);assert.equal(lone.depth,g.depth);
 const cloud=chooseBannerPoint(g,0,[tank,...infantry]);
 assert.equal(cloud.count,4);
 assert.ok(infantry.every(e=>Math.abs(cloud.x-e.x)<=BANNER.mist.width/2));
});
