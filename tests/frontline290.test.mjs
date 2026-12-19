import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {assignDuty,ROLES,updateDuties,safeCrawlPoint,medicGoal,coalitionProtection} from '../squad-roles.js';
import {ARMOR_PHASES,WEATHER,matchWeather,offerGrowth,UPGRADES,chooseGrowth,updateArmorBattle,applyVitality,income} from '../operations.js';
import {detectable} from '../field-art.js';
import {GRAPHICS,graphicsSettings,recordFieldEvent,tickFieldEffects,recordCoverMark,recordArmorMark} from '../field-effects.js';
import {infantrySpritePose} from '../infantry-silhouette.js';
import {tacticalSummary,activeSupports} from '../tactical-map.js';
import {updateSupportCommander} from '../tactical-support.js';
import {ORDER_LABELS,orderDestination,updateSupportAI} from '../field-support.js';
import {repairArmorInField} from '../tank-support.js';
import {damageSignalTower} from '../monster-horde.js';

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,'expected '+a+' ≈ '+b);
const battle=(options={})=>new Game({mode:'Battle',leftFaction:'US',rightFaction:'Europe',playerTeam:0,seed:290,...options});
const armor=(map=10)=>battle({mode:'ArmorConflict',map});
const horde=()=>battle({mode:'Monster',playerFaction:'US'});
const openMap=()=>{const g=battle();g.covers=[];g.units=[];g.playerId=null;return g;};
const base={x:1300,z:680};
const troop=(g,opts={})=>g.spawnUnit(0,{...base,weapon:'AK',...opts});
const hero=g=>troop(g,{player:true});
const take=(g,key)=>{g.state.growth.offer=[key];assert.equal(chooseGrowth(g,key),true);};
const wounded={state:'wounded',hp:5,downTime:0,bleedTime:20};

test('2.90 | exactly seven orders, scoped map selection, spaced hold and single use move',()=>{
 const g=openMap(),leader=hero(g),one=troop(g,{x:2400}),two=troop(g,{x:2440}),other=troop(g);
 const p={x:2800,z:420,source:{x:2410,z:680}};
 assert.deepEqual(Object.keys(ORDER_LABELS),['charge','retreat','follow','hold','focus','move','rescue']);
 assert.equal(g.issueOrder(leader,'hold',p),2);
 assert.ok(!other.order);
 const a=orderDestination(g,one),b=orderDestination(g,two);
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>30);
 Object.assign(one,a);
 updateSupportAI(g,one,.01,null);
 assert.equal(one.crouched,true);
 assert.equal(g.issueOrder(leader,'move',p),2);
 Object.assign(one,orderDestination(g,one));
 updateSupportAI(g,one,.01,null);
 assert.equal(one.order,null);
 assert.equal(g.issueOrder(leader,'hold',{}),0);
});
test('2.90 | a focus command follows a moving enemy, ignores casualties and expires on death',()=>{
 const g=openMap(),leader=hero(g),one=troop(g),target=g.spawnUnit(1,{x:1750,z:690});
 assert.equal(g.issueOrder(leader,'focus',target),1);
 target.x+=85;g.updateAI(one,.016);
 assert.equal(one.order.point.targetId,target.id);
 assert.equal(one.order.point.x,target.x);
 Object.assign(target,wounded);g.updateAI(one,.016);
 assert.equal(one.order,null);
 assert.equal(g.issueOrder(leader,'focus',target),0);
});
test('2.90 | rescue orders prioritize the designated area, avoid duplicate aid and exclude vehicles',()=>{
 const g=openMap(),leader=hero(g),med=troop(g),other=troop(g,{x:1340});
 const spare=Object.assign(troop(g,{x:1250}),wounded);
 const target=Object.assign(troop(g,{x:2200}),wounded);
 const tank=troop(g,{kind:'tank'});
 assert.equal(g.issueOrder(leader,'rescue',target),2);assert.ok(!tank.order);
 g.updateAI(med,.016);assert.notEqual(med.action?.targetId,spare.id);
 med.x=other.x=target.x-45;
 g.updateAI(med,.016);g.updateAI(other,.016);
 assert.equal(med.action?.targetId,target.id);assert.ok(!other.action);
});
test('2.90 | directed orders count armored units, reserve mounted garrisons and keep coalition ownership',()=>{
 const g=armor(),leader=g.player,tk=g.units.find(u=>!u.team&&u.kind==='tank');
 g.state.support.points[0]=500;
 assert.equal(g.requestSupport(0,'armor',base).ok,true);
 const v=g.supports.find(u=>u.persistentArmor);v.deploymentComplete=true;
 for(const a of [leader,tk,v])Object.assign(a,base);
 g.issueOrder(leader,'hold',base);
 assert.equal(tk.order.kind,'hold');assert.equal(v.order.kind,'hold');
 assert.ok(Number.isFinite(orderDestination(g,v).x));assert.equal(g.fieldSupport.lastOrder.armorCount,1);
 assert.ok(!g.units.some(u=>u.garrisonRole&&u.order));
 const m=horde();
 for(const u of m.units)if(u.kind==='human')Object.assign(u,base);
 assert.ok(m.issueOrder(m.player,'hold',base)>0);
 assert.ok(m.units.every(u=>!u.order||u.ownerFaction===m.player.ownerFaction));
});
test('2.90 | reserve is AI only, applies to priority calls and does not affect the other side',()=>{
 const g=armor(),s=g.state.support;
 g.config.supportReserve=500;s.points=[650,650];
 updateSupportCommander(g);
 assert.deepEqual(s.points,[650,150]);
 assert.equal(g.requestSupport(0,'tank',base).ok,true);assert.equal(s.points[0],150);
 const f=armor();f.state.time=155;f.config.supportReserve=500;
 f.state.support.points[0]=1999;updateSupportCommander(f);
 assert.equal(f.state.support.points[0],1999);
 f.state.support.points[0]=2000;updateSupportCommander(f);
 assert.equal(f.state.support.points[0],500);
 assert.equal(f.units.filter(u=>u.steelFlood).length,5);
});
test('2.90 | reserve protects the selected coalition account only and guards a nuclear call',()=>{
 const g=horde(),s=g.state.support,i=g.coalitionFactions.indexOf('US');
 g.config.supportReserve=500;g.state.time=90;g.state.signalTower.lastHitAt=89;
 s.points.fill(499);s.points[i]=5400;
 const m=g.units.find(u=>u.kind==='monster');
 m.x=g.state.signalTower.x+100;m.z=g.state.signalTower.z;
 updateSupportCommander(g);
 assert.equal(g.state.nuclearStrike,null);
 assert.ok(s.points[i]>=500);
 assert.ok(s.points.some((p,n)=>n!==i&&p<499));
});
test('2.90 | reinforcement duties respect the 60/15/10/10/5 distribution, exclude heavy and do not consume combat RNG',()=>{
 const g=battle(),seed=g.rng,counts={};
 for(let id=1;id<=20000;id++){
  const u={id,kind:'human'};assignDuty(g,u);counts[u.duty]=(counts[u.duty]||0)+1;
 }
 for(const [id,role] of Object.entries(ROLES))near(counts[id]/200,role.share,1.5);
 assert.equal(seed,g.rng);
 assert.ok(g.units.every(u=>!u.duty));
 assert.ok(g.dispatchVehicle(0,11).cargo.every(u=>u.supportRole?!u.duty:!!ROLES[u.duty]));
});
test('2.90 | medic heals, engineer repairs, radio pays only once for multiple specialists',()=>{
 const g=openMap(),u=hero(g),tank=troop(g,{kind:'tank'}),c={...base,type:'sandbag',hp:330,maxHp:1000,team:0};
 u.hp-=100;tank.hp-=300;g.covers.push(c);
 for(const duty of ['medic','engineer','radio'])for(let n=0;n<2;n++)Object.assign(troop(g),{duty});
 for(let n=0;n<20;n++){g.state.time+=.25;updateDuties(g,.25);}
 near(u.hp,u.maxHp-50);near(tank.hp,tank.maxHp-120);near(c.hp,830);
 assert.equal(g.state.support.points[0],2);
 assert.equal(g.state.support.earned[0],2);
 assert.equal(g.state.support.points[1],0);
});
test('2.90 | rescue speed and reload bonus work once and vanish outside their radius',()=>{
 const g=openMap(),a=hero(g),b=troop(g),casualty=Object.assign(troop(g),wounded);
 b.duty='medic';assert.ok(g.beginHeal(a,casualty));assert.ok(g.beginHeal(b,casualty));
 near(a.actionTime/b.actionTime,1.5);
 const hero2=troop(g);hero2.ammo=0;assert.ok(g.requestReload(hero2));
 const normal=hero2.reloadTime;
 a.duty=b.duty='ammo';
 const fast=troop(g);fast.ammo=0;assert.ok(g.requestReload(fast));near(normal/fast.reloadTime,1.2);
 const away=troop(g,{x:1750});away.ammo=0;assert.ok(g.requestReload(away));near(away.reloadTime,normal);
});
test('2.90 | low-health and downed allies choose nearby available medics, guards protect a rescue',()=>{
 const g=openMap(),person=troop(g),med=troop(g,{x:1120}),guard=troop(g,{x:1150});
 med.duty='medic';person.hp=60;
 assert.equal(medicGoal(g,person),med);Object.assign(person,wounded);
 assert.equal(safeCrawlPoint(g,person),med);
 med.x=1220;assert.ok(g.beginHeal(med,person));
 for(let i=0;!guard.guardUntil&&i<20;i++){g.config.seed=i;updateDuties(g,.25);}
 assert.ok(guard.guardUntil>g.time);
});
test('2.90 | all weather presets and random seeds are stable and independent of graphics',()=>{
 assert.equal(Object.keys(WEATHER).length,7);
 const all=new Set();
 for(let i=0;i<2048;i++)all.add(matchWeather({weather:'random',seed:i}));
 assert.equal(all.size,7);
 const a=battle({weather:'random'}),b=battle({weather:'random'});
 assert.equal(a.weather,b.weather);assert.equal(a.rng,b.rng);
 assert.equal(matchWeather({training:true,weather:'fog'}),'clear');
 assert.equal(matchWeather({weather:'typo'}),'clear');
 assert.equal(graphicsSettings({fps:1000,marks:-1,shake:180}).fps,60);
 assert.deepEqual(graphicsSettings(),GRAPHICS);
 assert.equal(graphicsSettings({fps:0,marks:-1,shake:180}).marks,0);
 assert.equal(graphicsSettings({fps:0}).fps,0);
});
test('2.90 | shared sight filters the field, direct acquisition, map and focus under poor visibility',()=>{
 const g=openMap(),leader=hero(g),u=troop(g),enemy=g.spawnUnit(1,{...base,x:2780});
 g.sightLimit=WEATHER.fog.sight;
 assert.equal(g.aiCanAcquire(leader,enemy),false);
 assert.equal(g.nearestEnemy(leader),null);assert.equal(detectable(g,enemy),false);
 assert.equal(g.issueOrder(leader,'focus',enemy),0);
 assert.ok(!tacticalSummary(g).units.includes(enemy));
 u.x=2300;g.state.time=.18;
 assert.ok(tacticalSummary(g).units.includes(enemy));assert.equal(g.issueOrder(leader,'focus',enemy),0);
 assert.equal(g.issueOrder(leader,'focus',{...enemy,source:u}),1);
});
test('2.90 | tactical map uses actual faction support shapes',()=>{
 const g=battle({leftFaction:'Europe'}),center={x:g.width/2,z:g.depth/2};
 g.state.support.points[0]=3000;
 assert.ok(g.requestSupport(0,'a10',center).ok);
 assert.ok(g.requestSupport(0,'incendiary',center).ok);
 const ops=activeSupports(g);
 assert.ok(ops.areas.some(p=>p.width>0&&p.depth>0));
 assert.ok(ops.areas.some(p=>p.radius===950));
 assert.ok(ops.labels.some(p=>p.name.includes('阵风')));
});

test('2.90 | lingering zones stay on the tactical chart after an aircraft exits, then disappear',()=>{
 const g=battle();
 const zone={team:0,x:2500,z:800,radius:182,life:1};
 g.incendiaryZones.push(zone);
 const chart=activeSupports(g);
 assert.ok(chart.labels.some(p=>p.name==='地面燃烧'));
 assert.equal(chart.areas.filter(p=>p.x===zone.x&&p.z===zone.z&&p.radius===zone.radius).length,1);
 zone.life=0;
 assert.ok(!activeSupports(g).labels.some(p=>p.name==='地面燃烧'));
});

test('2.90 | distinct infantry-only facilities on all three maps, ties freeze progress and income',()=>{
 for(const [id,kind] of [[10,'workshop'],[11,'bridge'],[12,'depot']]){
  const g=armor(id),s=g.state,site=s.facility??s.canalRelay;
  assert.equal(site.type??'bridge',kind);
  assert.equal(!!s.canalRelay,id===11);
  const tank=g.units.find(u=>u.kind==='tank'&&!u.team);
  const stand={x:site.x,z:site.z,h:0};
  Object.assign(tank,stand);tank.hp-=500;const before=tank.hp;
  const update=dt=>g.updateMode(dt);
  update(6);assert.equal(site.owner,null);
  Object.assign(g.player,stand);update(3);near(site.progress,-.5);
  const rival=g.units.find(u=>u.team&&u.kind==='human');
  Object.assign(rival,stand);update(4);near(site.progress,-.5);assert.ok(site.contested);
  rival.x+=700;update(3);
  assert.equal(site.owner,0);
  if(kind==='workshop'){
   const start=tank.hp;update(.25);near(tank.hp-start,30);assert.ok(tank.hp<=tank.maxHp);
  }else near(tank.hp,before);
  if(kind==='depot'){
   const old=s.support.points[0];for(let n=0;n<40;n++)update(.25);
   near(s.support.points[0],old+20);
   Object.assign(rival,stand);update(10);near(s.support.points[0],old+20);
  }
 }
});
test('2.90 | timed phases do not stack and delayed additional reserves obey 64 seats',()=>{
 const g=armor(),s=g.state;
 assert.deepEqual(ARMOR_PHASES.map(a=>a.at),[0,180,480,780]);
 for(const [time,k] of [[179.99,0],[180,1],[479.99,1],[480,2],[779.99,2]]){
  s.time=time;updateArmorBattle(g,1/60);assert.equal(s.armorStage,k);
  assert.equal(income(g,0,100,'test'),k===1?110:100);
 }
 for(let i=0;i<10;i++)income(g,1,1,'test');
 assert.equal(s.support.earned[1],10);
 while(g.armorConflictInfantryCount(0)<62)troop(g);
 s.time=780;updateArmorBattle(g,.1);
 assert.equal(s.armorStage,3);
 assert.deepEqual(s.extraReserves,[6,0]);
 assert.equal(g.armorConflictInfantryCount(0),64);assert.equal(g.armorConflictInfantryCount(1),40);
 for(const u of g.units.filter(u=>u.team===0&&u.kind==='human'&&!u.player).slice(0,3))u.hp=0;
 updateArmorBattle(g,.1);
 assert.deepEqual(s.extraReserves,[3,0]);assert.equal(g.armorConflictInfantryCount(0),64);
 assert.equal(s.support.points[0],520);
});
test('2.90 | effective convoy cycle shortens by 15 percent with no changes to seats or route',()=>{
 function travel(time){
  const g=armor(),s=g.state;
  s.time=time;s.nextVehicle=[time,Infinity];g.updateMode(1/60);
  const lanes=g.vehicles.map(v=>[v.rearStationId,v.cargo.length]);
  const minDelay=s.nextVehicle[0]-time;
  for(let i=0;i<4500&&g.vehicles.length;i++){g.updateVehicles(1/60);s.time+=1/60;}
  assert.equal(g.vehicles.length,0);
  return {elapsed:s.time-time,lanes,minDelay};
 }
 const a=travel(90),b=travel(500);
 assert.deepEqual(a.lanes,b.lanes);assert.equal(a.lanes.length,2);
 near(a.minDelay,8);near(b.minDelay,6.8);near(b.elapsed/a.elapsed,.85,.017);
});
test('2.90 | 3, 6, 9, 12, 15 minute choices are distinct, non-repeating and final offer coincides with boss',()=>{
 for(let seed=0;seed<30;seed++){
  const g=horde(),s=g.state;
  g.config.seed=seed;
  const rng=g.rng;
  for(let i=1;i<=5;i++){
   s.time=180*i-.01;assert.equal(offerGrowth(g),null);
   s.time=180*i;
   const choices=offerGrowth(g);
   assert.equal(choices.length,3);assert.equal(new Set(choices).size,3);
   assert.ok(choices.every(k=>UPGRADES[k]&&!s.growth.levels.includes(k)&&k!=='restore'));
   assert.equal(offerGrowth(g),null);assert.equal(chooseGrowth(g,'bogus'),false);
   const key=choices[i%3];assert.ok(chooseGrowth(g,key));assert.ok(!chooseGrowth(g,key));
  }
  assert.equal(g.rng,rng);
  s.time=2400;assert.equal(offerGrowth(g),null);assert.equal(s.growth.levels.length,5);
 }
 const g=horde();g.state.time=900;g.state.growth.nextAt=900;
 g.updateMode(1/60);
 assert.ok(g.state.growth.offer);assert.ok(g.units.some(u=>u.monsterVariant==='overlord'));
 g.restart({mode:'Battle'});assert.equal(g.state.growth,undefined);
});
test('2.90 | vitality upgrades include future recruits and armor, no bonus to enemies or reapplying',()=>{
 const g=horde(),soldier=g.player,monster=g.units.find(u=>u.kind==='monster');
 const enemyHP=monster.maxHp,old=soldier.maxHp;
 const normal=troop(g,{ownerFaction:'US'}),baseHP=normal.maxHp;
 const tank=troop(g,{kind:'tank'}),tankHP=tank.maxHp;
 take(g,'fitness');take(g,'plating');
 assert.equal(monster.maxHp,enemyHP);assert.equal(soldier.maxHp,Math.round(old*1.2));
 assert.equal(normal.maxHp,Math.round(1.2*baseHP));assert.equal(tank.maxHp,Math.round(tankHP*1.15));
 const next=troop(g,{ownerFaction:'US',reinforcement:true});
 applyVitality(g,next);assert.equal(next.maxHp,normal.maxHp);
 const summoned=troop(g,{kind:'tank'});assert.equal(summoned.maxHp,tank.maxHp);
 g.state.support.points.fill(1000);
 assert.ok(g.requestSupport(0,'armor',base,'US').ok);
 const deployed=g.supports.find(a=>a.persistentArmor);
 assert.ok(deployed.growthApplied);near(deployed.maxHp,Math.round(3240*1.15));
 const oldHealth=g.player.maxHp;g.control(next);assert.equal(next.maxHp,oldHealth);g.control(soldier);assert.equal(soldier.maxHp,oldHealth);
});
test('2.90 | tower capacity, repair and strict last-stand threshold',()=>{
 const g=horde(),tower=g.state.signalTower,m=g.units.find(u=>u.kind==='monster'),max=tower.maxHp;
 tower.hp*=.5;take(g,'fortify');near(tower.hp,.7*max);near(tower.maxHp,1.2*max);
 take(g,'restore');near(tower.hp,max);
 take(g,'lastStand');tower.hp=tower.maxHp*.30;
 const regular=damageSignalTower(g,100,m,'melee'),low=damageSignalTower(g,100,m,'melee');
 near(low,regular*.8);
});
test('2.90 | field medicine, logistics, shared protection, recruitment and auto-repair',()=>{
 const g=horde(),p=g.player;
 take(g,'firstAid');p.hp-=100;const before=p.hp;p.lastInjury=1;
 g.state.time=5.95;updateDuties(g,.25);near(p.hp,before);
 g.state.time=6.2;updateDuties(g,.25);near(p.hp,before+p.maxHp*.005);
 take(g,'logistics');
 for(let i=0;i<3;i++){
  for(let n=0;n<20;n++)income(g,i,1,'test');
  assert.equal(g.state.support.points[i],23);
 }
 take(g,'together');const a=g.units.find(u=>!u.team&&u.ownerFaction!==p.ownerFaction&&u.kind==='human');
 Object.assign(p,base);Object.assign(a,base);assert.ok(coalitionProtection(g,p));
 a.x+=700;assert.ok(!coalitionProtection(g,p));
 const rng=g.rng,oldSize=g.reinforcementBatch();g.rng=rng;take(g,'recruits');
 assert.equal(g.reinforcementBatch(),Math.round(oldSize*1.25));
 const tank=troop(g,{kind:'tank'});tank.lastArmorDamageAt=0;tank.hp=100;
 g.state.time=20;repairArmorInField(g,tank,1);
 const normal=tank.hp-100;
 take(g,'service');tank.hp=100;repairArmorInField(g,tank,1);
 near(tank.hp-100,normal*1.3);assert.ok(normal>0);
});
test('2.90 | marks, debris and local damage are bounded, recycled and separated from combat RNG',()=>{
 const g=openMap(),fx=g.fieldFX,c={...base,w:170,d:55,type:'sandbag'},tank=troop(g,{kind:'tank'});
 const seed=g.rng;
 for(let i=0;i<500;i++){
  recordFieldEvent(g,'explosion',base,{radius:190});recordCoverMark(g,c,base,10);recordArmorMark(g,tank,{x:base.x+20,h:42},50);
  g.state.time+=.12;
 }
 assert.equal(g.rng,seed);
 assert.equal(fx.puffs.length,230);assert.equal(fx.marks.length,340);assert.equal(fx.craters.length,45);
 assert.equal(c.holes.length,12);assert.equal(tank.hitScars.length,7);
 assert.ok(c.holes.every(h=>Number.isFinite(h.h)));
 g.state.time+=122;tickFieldEffects(g,.016);
 assert.equal(fx.marks.length,0);assert.equal(fx.craters.length,0);assert.equal(fx.pool.length,230);
 recordFieldEvent(g,'sand',base);recordFieldEvent(g,'wreck',base);
 assert.equal(fx.pool.length,219);assert.equal(fx.craters.length,0);
});
test('2.90 | heavy blasts trigger a temporary shared flinch without shifting mounted or wounded actors',()=>{
 const g=openMap(),u=hero(g);
 const pose=()=>infantrySpritePose(u,g.time).scaleY;
 const idle=pose();g.effect('explosion',base,{radius:210});
 g.state.time=.14;assert.ok(pose()<idle);
 u.state='wounded';near(pose(),idle);u.state='idle';
 g.state.time=.3;near(pose(),idle);
});
test('2.90 | vehicle motion records ground tracks, exhaust, dry dust, wet spray and settling',()=>{
 const g=armor(12),v=g.units.find(u=>u.kind==='tank');g.units=[v];
 Object.assign(v,{x:2350,z:3100});const step=()=>{g.state.time+=1/60;tickFieldEffects(g,1/60);};
 step();for(let i=0;i<20;i++){v.x+=2;step();}
 assert.ok(g.fieldFX.tracks.length>0);
 assert.ok(g.fieldFX.puffs.some(p=>p.kind==='exhaust'));
 assert.ok(g.fieldFX.puffs.some(p=>p.kind==='grit'));
 assert.ok(Math.abs(v.bodyMotion.tilt)>1e-5);
 g.weather='rain';for(let i=0;i<10;i++){v.x+=2;step();}
 assert.ok(g.fieldFX.puffs.some(p=>p.kind==='splash'));
 for(let i=0;i<120;i++)step();
 near(v.bodyMotion.tilt,0,.0001);
});

test('2.90 | fog, sand and night patrols can leave both bases on every reinforcement and armor map',()=>{
 for(const weather of ['fog','sand','night'])for(const map of [1,2,3,4,5,6,7,8,10,11,12]){
  const g=battle({mode:map>=10?'ArmorConflict':'Battle',map,weather,leftFaction:'Pacific',rightFaction:'Russia',playerTeam:-1,seed:302});
  g.spectate();
  const route=g.route.bind(g),calls=[0,0],forward=[0,0],start=new Map(g.units.map(u=>[u.id,u.x]));
  g.route=(u,target)=>{
   const path=route(u,target);
   if(u.kind==='human'&&!u.garrisonRole){
    calls[u.team]++;
    assert.ok(path.length,weather+' map '+map+' unit '+u.id+' has no path through the field');
   }
   return path;
  };
  for(let i=0;i<8;i++)g.tick(1/60,{});
  for(const u of g.units)if(u.kind==='human'&&!u.garrisonRole&&(u.x-start.get(u.id))*(u.team?-1:1)>1)forward[u.team]++;
  for(const team of [0,1]){
   assert.ok(forward[team]>=6,weather+' map '+map+' team '+team+' is blocked at spawn');
   assert.ok(calls[team]<=g.units.length,'patrol should not replan every frame');
  }
 }
});

test('2.90 | blocked path reuse is scoped to one start, goal and live wall layout',()=>{
 const g=openMap(),u=troop(g);
 const barrier={id:5007,type:'sandbag',rearDefense:true,team:1,x:g.width/2,z:g.depth/2,w:90,d:g.depth,hp:900};
 const goal={x:g.width-340,z:g.depth/2};
 g.covers=[barrier];
 assert.deepEqual(g.route(u,goal),[]);
 const previous=g.navigationStats.blockedHits||0;
 assert.deepEqual(g.route(u,goal),[]);
 assert.equal(g.navigationStats.blockedHits,previous+1);
 assert.equal(g.route(u,{x:u.x+300,z:u.z}).length,1);
 const saved=u.x;u.x=goal.x-160;assert.equal(g.route(u,goal).length,1);u.x=saved;
 barrier.hp=0;assert.deepEqual(g.route(u,goal),[goal]);
 barrier.hp=900;barrier.d=g.depth*.6;
 const detour=g.route(u,goal);assert.ok(detour.length>1);assert.deepEqual(detour.at(-1),goal);
});
