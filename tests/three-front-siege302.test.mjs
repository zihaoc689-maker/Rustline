import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {SIEGE_RULES,advanceSiege,bagAt,gateAt,gateIndex,heldStone,predictedTowerDamage,updateStoneThrow} from '../horde-siege.js';
import {createSiege,siegeStage,scheduleSiege,travelToFront} from '../horde-waves.js';
import {MONSTER_VARIANTS,monsterCount,updateMonsterHorde} from '../monster-horde.js';
import {monsterSpritePose} from '../monster-silhouette.js';
import {towerDefensePost,towerFrontPressure} from '../tactics.js';
import {drawSiegeMap,siegeCallout} from '../horde-siege-art.js';
import {buildBreachCue} from '../audio.js';
import {issueOrder} from '../field-support.js';
import {createIncendiarySupport,updateIncendiarySupport} from '../incendiary-support.js';
const step=1/60;
function battle(){
 const g=new Game({mode:'Monster',playerFaction:'US',seed:302,weather:'clear'});
 g.units=[];g.supports=[];g.vehicles=[];g.events=[];
 g.spectate();g.state.paused=false;
 for(const faction of g.coalitionFactions)g.state.coalitionVehicleAt[faction]=Infinity;
 g.state.nextMonster=Infinity;
 return g;
}
function unit(g,front='east',role='thrower',range=1530,variant=role==='breacher'?'brute':role==='raider'?'runner':'titan'){
 const t=g.state.signalTower,x=t.x+(front==='east'?range:0),z=t.z+(front==='north'?-range:front==='south'?range:0);
 const u=g.spawnUnit(g.state.monsterTeam,{kind:'monster',monsterVariant:variant,x,z});
 return Object.assign(u,{hordeFront:front,siegeRole:role,siegeGate:gateIndex(front),cooldown:0});
}
const byType=(g,type)=>g.events.filter(e=>e.type===type);
function arrive(g,u){g.updateHordeAI(u,step);return u.siegeCast;}
function elapse(g,time){g.state.time=time;advanceSiege(g);}
function toss(g,u){
 const cast=u.siegeCast;g.state.time=cast.endsAt;arrive(g,u);
 return g.state.horde.siege.stones.at(-1);
}

test('four capped phases, three merged assault windows, one rehearsal, 22 siege waves and 58 designated titans',()=>{
 assert.deepEqual([0,179.98,180,359.98,360,599.99,600,899.99,900].map(t=>siegeStage(t).activeCap),[108,108,144,144,168,168,198,198,198]);
 const {waves}=createSiege();
 assert.deepEqual(waves.map(w=>w.at),[10,90,135,180,225,270,315,360,400,440,480,520,560,600,630,660,690,720,750,780,810,840,870]);
 assert.deepEqual([750,810,870].map(t=>waves.find(w=>w.at===t).primary),['north','south','east']);
 let count=0;
 for(const wave of waves){
  const slots=wave.groups.filter(g=>g.role==='thrower');
  assert.equal(slots.length,siegeStage(wave.at).throwers);
  assert.equal(new Set(slots.map(s=>s.front)).size,slots.length);count+=slots.length;
  if(wave.at>=180&&wave.at<360){
   const decoy=wave.groups.find(g=>g.variant==='walker'),flank=wave.groups.find(g=>g.role==='breacher');
   assert.notEqual(decoy.front,flank.front);assert.equal(flank.offset-decoy.offset,6);
  }
  if(wave.at>=360)assert.equal(wave.groups.find(g=>g.role==='raider').count,5);
 }
 assert.equal(count,58);
});

test('the vanguard warns before arrival and late raiders split rather than queuing on one lane',()=>{
 const g=battle(),s=g.state.horde.siege;
 g.state.nextMonster=2000;
 for(let i=120;i<=400;i++){g.state.time=i/5;updateMonsterHorde(g);}
 assert.equal(s.alert.at,90);
 assert.equal(s.alert.groups.filter(group=>group.role==='thrower').length,1);
 const release=s.waves[1].groups.find(group=>group.role==='thrower');
 assert.ok(release.launchAt>80&&release.launchAt<90);
 for(let i=401;i<=450;i++){g.state.time=i/5;updateMonsterHorde(g);}
 assert.ok(release.deployedAt<90);
 assert.equal(release.deployed,1);
 for(const wave of s.waves){
  const packs=wave.groups.filter(group=>group.role==='raider');
  const expected=wave.at>=720?2:wave.at>=360?1:0;
  assert.equal(packs.length,expected);
  assert.equal(new Set(packs.map(p=>p.front)).size,expected);
  assert.equal(packs.reduce((sum,p)=>sum+p.count,0),expected*5);
 }
});

test('ordinary monsters get the siege movement bonus only in tower defense',()=>{
 const g=battle(),siege=g.state.horde;
 for(const variant of ['walker','runner','brute','titan','overlord']){
  const u=unit(g,'east',null,1550,variant);
  g.state.horde=null;
  const outside=g.moveSpeed(u);
  g.state.horde=siege;
  const ratio=g.moveSpeed(u)/outside;
  assert.ok(Math.abs(ratio-(variant==='overlord'?1:1.12))<1e-8);
 }
});

test('10 second warning is one-shot, includes real approaches, remains on both maps and closes on time',()=>{
 const g=battle(),s=g.state.horde.siege;
 g.state.nextMonster=2000;
 for(let i=0;i<=66*5;i++){
  g.state.time=534+i/5;updateMonsterHorde(g);
 }
 const warn=byType(g,'siegeWarning').find(e=>e.at===600);
 assert.equal(warn.time,590);assert.equal(warn.lanes.length,3);
 assert.match(siegeCallout(s.alert),/投石×3/);
 assert.equal(byType(g,'siegeWarning').filter(e=>e.at===600).length,1);
 for(const compact of [false,true]){
  const labels=[];let polygons=0;
  const c=new Proxy({fillText:label=>labels.push(label),measureText:label=>({width:label.length*13}),closePath:()=>polygons++},{get:(o,k)=>o[k]??(()=>{})});
  drawSiegeMap(g,c,compact?240:1024,compact?84:480,compact);
  assert.ok(polygons>=6);
  if(!compact)assert.equal(labels.filter(x=>x.includes('主攻')).length,1);
 }
 const first=s.waves.find(w=>w.at===600);
 assert.ok(first.groups.find(g=>g.front==='east'&&g.role==='thrower').deployedAt<570);
 g.state.time=609;updateMonsterHorde(g);assert.equal(s.alert,null);
 g.state.time=900;updateMonsterHorde(g);
 assert.equal(s.reserved,0);assert.equal(g.state.signalTower.spawnClosed,true);
 const size=g.state.horde.totalSpawned;
 g.state.time=960;updateMonsterHorde(g);assert.equal(g.state.horde.totalSpawned,size);
});

test('real terrain and speeds synchronize three fronts; unattended breaches allow a five-unit pack through a real gap',()=>{
 const g=battle(),s=g.state.horde.siege,t=g.state.signalTower;
 const wave=s.waves.find(w=>w.at===600);s.waves=[wave];g.state.nextMonster=2000;
 let charges=0;const recorded=[];
 for(let frame=0;frame<94*60;frame++){
  g.state.time=544+frame*step;
  scheduleSiege(g,MONSTER_VARIANTS,197);
  for(const u of g.units){
   u.cooldown=Math.max(0,u.cooldown-step);u.fireTime=Math.max(0,u.fireTime-step);u.moving=false;
   g.updateHordeAI(u,step);
  }
  g.separateUnits();advanceSiege(g);charges=Math.max(charges,s.casts.length);recorded.push(...g.events);g.events.length=0;
 }
 const slots=wave.groups.filter(g=>g.role==='thrower');
 assert.ok(slots.every(g=>Math.abs(g.crossedAt-600)<4));
 assert.ok(slots.find(g=>g.front==='east').deployedAt<slots.find(g=>g.front==='north').deployedAt);
 assert.equal(charges,2);
 g.events=recorded;
 const breaches=byType(g,'siegeBreach'),rushes=byType(g,'siegeRush');
 assert.equal(breaches.filter(e=>e.opened).length,2);assert.equal(rushes.length,5);
 assert.ok(rushes.every(e=>e.time>=breaches[0].time+.8-1e-6));
 const pack=g.units.filter(u=>u.siegeRole==='raider');
 assert.equal(new Set(pack.map(u=>u.siegeGate)).size,1);assert.equal(bagAt(g,pack[0].siegeGate),undefined);
 assert.ok(pack.every(u=>u.rushHit));
 assert.equal(byType(g,'signalTowerHit').filter(e=>e.damage===900).length,5);
 assert.ok(t.hp<t.maxHp-15000);
});

test('focus orders use real gunfire: an in-range squad interrupts, the opposite line cannot teleport its fire',()=>{
 for(const station of [600,-720]){
  const g=new Game({mode:'Monster',playerFaction:'US',seed:302,weather:'clear'});
  const tower=g.state.signalTower,player=g.player;
  const squad=g.units.filter(u=>u.kind==='human'&&u.ownerFaction===player.ownerFaction&&u!==player).slice(0,4);
  g.units=[player,...squad];g.supports=[];g.vehicles=[];g.events=[];g.state.nextMonster=Infinity;
  g.state.horde.siege.waves=[];
  for(const faction of g.coalitionFactions)g.state.coalitionVehicleAt[faction]=Infinity;
  player.x=tower.x;player.z=tower.z+100;
  for(const [i,soldier] of squad.entries()){
   soldier.x=tower.x+station+60*(i%2);soldier.z=tower.z+(i-2)*44;g.resolveCover(soldier,0,0);
  }
  const titan=g.spawnUnit(1,{kind:'monster',monsterVariant:'titan',x:tower.x+1190,z:tower.z});
  titan.siegeRole='thrower';titan.hordeFront='east';
  assert.ok(updateStoneThrow(g,titan,tower));
  const source={x:tower.x+station,z:tower.z};
  assert.equal(issueOrder(g,player,'focus',{x:titan.x,z:titan.z,targetId:titan.id,source}),4);
  for(let i=0;i<310;i++)g.step(step,{});
  assert.equal(byType(g,'siegeInterrupted').length,station>0?1:0);
  assert.equal(byType(g,'siegeImpact').length,station>0?0:1);
  assert.equal(tower.maxHp-tower.hp,station>0?0:6500);
 }
});

test('route ETA follows real speed, extra bends and initial engagement',()=>{
 const g=battle(),t=g.state.signalTower,u=unit(g,'east','thrower',4500);
 const baseline=travelToFront(g,u,[t]);assert.ok(baseline>35);
 assert.equal(travelToFront(g,t,[u]),0);
 assert.equal(travelToFront(g,u,[]),Infinity);
 assert.ok(travelToFront(g,u,[{x:u.x,z:u.z+470},t])>baseline);
 const speed=g.moveSpeed.bind(g);g.moveSpeed=(...args)=>.5*speed(...args);
 assert.ok(Math.abs(travelToFront(g,u,[t])-2*baseline)<1e-8);
});

test('no spawn debt after saturation, even when a new wave opens a larger cap',()=>{
 const g=battle();
 g.units=Array.from({length:197},(_,i)=>({id:5000+i,kind:'monster',hp:1}));
 g.state.time=728;g.state.nextMonster=g.time;g.state.waves=72;
 updateMonsterHorde(g);assert.equal(g.state.horde.lastWaveSize,0);
 assert.ok(g.state.horde.siege.reserved>0);
 assert.equal(monsterCount(g),197);g.units.length=0;
 g.state.time+=.03;updateMonsterHorde(g);assert.equal(monsterCount(g),0);
 g.state.time=g.state.nextMonster;updateMonsterHorde(g);
 assert.ok(monsterCount(g)>0&&monsterCount(g)<=60);
});

test('no ordinary titan throws; exactly one unarmored 6,500 point tower hit follows actual projectile flight',()=>{
 const g=battle(),tower=g.state.signalTower,u=unit(g,'east','thrower',1601);
 g.state.time=409;
 assert.equal(updateStoneThrow(g,u,tower),false);
 u.x=tower.x+1600;u.siegeRole=null;assert.equal(updateStoneThrow(g,u,tower),false);
 u.siegeRole='thrower';const wind=arrive(g,u);
 assert.equal(wind.duration,3);assert.equal(wind.threshold,u.maxHp*.3);
 g.state.time=411.99;assert.equal(arrive(g,u),wind);
 const stone=toss(g,u),origin=heldStone(wind,1);
 for(const key of ['x','z','h'])assert.equal(stone[key],origin[key]);
 assert.equal(g.state.horde.siege.casts.length,0);
 elapse(g,stone.endsAt-.01);assert.equal(tower.hp,100000);
 elapse(g,stone.endsAt);assert.equal(tower.hp,93500);
 assert.equal(updateStoneThrow(g,u,tower),false);
 elapse(g,stone.endsAt+12);assert.equal(tower.hp,93500);
 assert.equal(byType(g,'siegeImpact').length,1);
 tower.hp=29000;g.state.growth.levels.push('lastStand');
 assert.equal(predictedTowerDamage(g,5000),4000);
 assert.equal(g.hit(tower,5000,{attacker:u,kind:'siege'}),4000);
});

test('two charge slots and a delayed third persist across immediate interrupts',()=>{
 const g=battle();g.state.time=613;
 const a=unit(g),b=unit(g,'north'),c=unit(g,'south'),d=unit(g);
 arrive(g,a);arrive(g,b);arrive(g,c);arrive(g,d);
 assert.equal(g.state.horde.siege.casts.length,2);
 assert.ok(!c.siegeCast&&!d.siegeCast);
 g.hit(a,.30*a.maxHp,{kind:'blast'});assert.ok(!a.siegeCast);
 elapse(g,616.99);arrive(g,c);assert.ok(!c.siegeCast);
 elapse(g,617);arrive(g,c);assert.equal(c.siegeCast.front,'south');
 assert.equal(c.siegeAttempts,1);
});
for(const reason of ['damage','killed','launched','disabled']){
 test('casting is interrupted once by '+reason+' without retry or damage',()=>{
  const g=battle(),u=unit(g),cast=arrive(g,u);
  const two={kind:'blast',attacker:{team:0,x:4800,z:2100}};
  if(reason==='damage'){
   g.hit(u,cast.threshold-1,two);assert.equal(u.siegeCast,cast);assert.equal(cast.loss,cast.threshold-1);
   g.hit(u,1,two);
  }else if(reason==='killed')g.killUnit(u);
  else if(reason==='launched')g.hit(u,1,{...two,forceKnockback:true});
  else{u.disabledUntil=2;advanceSiege(g);}
  assert.equal(u.siegeCast,undefined);
  const events=byType(g,'siegeInterrupted');assert.equal(events.length,1);assert.equal(events[0].cause,reason);
  elapse(g,8);assert.equal(updateStoneThrow(g,u,g.state.signalTower),false);
  assert.equal(g.state.signalTower.hp,100000);assert.equal(g.state.horde.siege.stones.length,0);
 });
}
test('the half-health boss still needs range, a four-second window and eight seconds between starts',()=>{
 const g=battle(),t=g.state.signalTower;
 g.state.time=900;updateMonsterHorde(g);const b=g.units[0];assert.equal(b.maxHp,264600);
 b.hp=b.maxHp*.46;
 assert.equal(arrive(g,b),undefined);assert.equal(b.siegeAttempts,undefined);
 b.x=t.x+1599;
 const first=arrive(g,b);assert.equal(first.duration,4);assert.equal(first.threshold,13230);
 g.hit(b,13229,{kind:'blast'});assert.ok(b.siegeCast);
 g.hit(b,1,{kind:'blast'});assert.equal(b.siegeCast,undefined);
 elapse(g,907.99);assert.equal(arrive(g,b),undefined);
 elapse(g,908);const second=arrive(g,b);assert.equal(second.startedAt,908);
 const rock=toss(g,b);assert.equal(b.siegeAttempts,2);
 g.killUnit(b);g.checkVictory();assert.equal(g.winner,null,'in-flight stone survives launcher death');
 elapse(g,rock.endsAt);g.checkVictory();
 assert.equal(t.hp,t.maxHp-12000);assert.equal(g.winner,0);
});

test('simultaneous tower loss and final kill cannot grant a false victory',()=>{
 const g=battle(),t=g.state.signalTower;
 g.state.time=900;updateMonsterHorde(g);const b=g.units[0];b.x=t.x+1560;
 arrive(g,b);const rock=toss(g,b);
 t.hp=12000;g.killUnit(b);g.checkVictory();assert.equal(g.winner,null);
 elapse(g,rock.endsAt);g.checkVictory();assert.equal(t.hp,0);assert.equal(g.winner,g.state.monsterTeam);
});

test('live thermobaric disable cancels a boss stone even below its interrupt threshold',()=>{
 const g=battle();g.state.time=900;updateMonsterHorde(g);
 const b=g.units[0];b.x=g.state.signalTower.x+1400;arrive(g,b);
 const target={x:b.x,z:b.z,areas:[{x:b.x,z:b.z},{x:b.x+1250,z:b.z},{x:b.x+1950,z:b.z}]};
 const strike=createIncendiarySupport(0,target,++g.id,g,'Russia');
 strike.age=strike.areas[0].impactAt+.01;g.state.time+=.2;
 updateIncendiarySupport(g,strike,strike.age);advanceSiege(g);
 assert.ok(b.hp>b.maxHp*.95);assert.equal(b.siegeCast,undefined);assert.ok(b.disabledUntil>g.time);
 assert.equal(byType(g,'siegeInterrupted')[0].cause,'disabled');
});

test('the opening demonstration uses three of the starting sixty and announces their real gate',()=>{
 const g=new Game({mode:'Monster',playerFaction:'Pacific',seed:302});
 const {siege}=g.state.horde,lead=g.units.filter(u=>u.siegeRole==='breacher');
 assert.equal(g.monsterCount(),60);assert.equal(lead.length,3);
 assert.equal(new Set(lead.map(u=>u.siegeGate)).size,1);
 assert.ok(lead.every(u=>u.siegeWave===0&&u.hordeFront==='north'&&u.monsterVariant==='brute'));
 g.state.time=.01;updateMonsterHorde(g);
 assert.equal(g.monsterCount(),60);assert.equal(siege.alert.front,lead[0].hordeFront);
 assert.equal(siege.alert.groups[0].count,3);
 assert.ok(lead.every(u=>Math.abs(u.x-siege.alert.groups[0].x)<230));
});

test('an uninterrupted shoulder strike takes 1.2 seconds per half of the original wall',()=>{
 const g=battle(),b=unit(g,'north','breacher'),bag=bagAt(g,b.siegeGate);
 Object.assign(b,gateAt(g.state.signalTower,b.siegeGate,486));
 const full=bag.hp;
 for(let i=0;i<2;i++){
  arrive(g,b);const {startedAt,endsAt}=b.breachWindup;
  assert.equal(endsAt-startedAt,1.2);
  elapse(g,endsAt-.001);arrive(g,b);assert.equal(bag.hp,full*(1-i*.5));
  elapse(g,endsAt);arrive(g,b);assert.equal(bag.hp,full*(.5-i*.5));
 }
 assert.deepEqual(byType(g,'siegeBreach').map(e=>e.opened),[false,true]);
 assert.equal(bagAt(g,b.siegeGate),undefined);
});
test('a pack member crouches at a real gap and the sprint lasts exactly two seconds',()=>{
 const g=battle(),r=unit(g,'east','raider'),bag=bagAt(g,r.siegeGate);
 Object.assign(r,gateAt(g.state.signalTower,r.siegeGate,585));
 g.damageCover(bag,bag.hp,r,'melee');
 const speed=g.moveSpeed(r);
 arrive(g,r);assert.equal(r.rushWindup.endsAt,.8);
 g.state.time=.79;arrive(g,r);assert.equal(g.moveSpeed(r),speed);
 g.state.time=.8;arrive(g,r);assert.ok(Math.abs(g.moveSpeed(r)/speed-1.35)<1e-7);
 g.state.time=2.8;assert.equal(g.moveSpeed(r),speed);assert.equal(byType(g,'siegeRush').length,1);
});

test('only the quiet outer line rotates to a flank and casualties are replaced at the tower',()=>{
 const g=new Game({mode:'Monster',playerFaction:'US',seed:313});g.spectate();
 const t=g.state.signalTower;
 g.units=g.units.filter(u=>u.kind==='human');
 const soldiers=g.units.slice();
 for(const u of soldiers)Object.assign(u,towerDefensePost(g,u));
 const position=(side,i)=>({x:t.x+(side==='east'?1100:0)+4*i,z:t.z+(side==='north'?-950:side==='south'?950:0)});
 for(const [front,n] of [['east',22],['south',6],['north',1]])for(let i=0;i<n;i++){
  const u=unit(g,front,undefined,1300,'walker');delete u.siegeRole;Object.assign(u,position(front,i));
 }
 g.state.time=4;
 const first=towerFrontPressure(g);
 assert.equal(first.leadingFront,'east');assert.equal(first.innerPosts.size,18);
 const dispatch=soldiers.filter(u=>first.reservePosts.has(u.id));
 assert.equal(dispatch.length,9);
 assert.ok(dispatch.every(u=>u.towerDefenseSlot>=18&&u.towerDefenseSlot<21&&towerDefensePost(g,u).x>t.x));
 assert.equal(new Set([...first.innerPosts.values()].map(p=>p.x+','+p.z)).size,18);
 for(const u of soldiers.filter(u=>u.towerDefenseSlot<2)){u.state='death';u.hp=0;}
 for(const u of g.units)if(u.kind==='monster'&&u.hordeFront==='east')Object.assign(u,position('north',0));
 g.state.time=8;
 const next=towerFrontPressure(g);
 assert.equal(next.leadingFront,'north');assert.equal(next.innerPosts.size,18);
 for(const [id,p] of next.innerPosts){
  const a=soldiers.find(u=>u.id===id);assert.ok(a.hp>0);assert.ok(Math.hypot(p.x-t.x,p.z-t.z)<261);assert.equal(next.reservePosts.has(id),false);
 }
 assert.ok(soldiers.some(u=>u.towerDefenseSlot>=6&&next.innerPosts.has(u.id)));
 assert.ok([...next.reservePosts.keys()].every(id=>{const u=soldiers.find(a=>a.id===id);return u.towerDefenseSlot>=15&&u.towerDefenseSlot<18;}));
});
test('pre-wave, casting and cancellation sounds are distinct, finite and below clipping',()=>{
 const ctx={sampleRate:24000,createBuffer:(_,n)=>{const d=new Float32Array(n);return {getChannelData:()=>d};}};
 const lengths=new Set();
 for(const cue of ['siegeWarning','siegeWindup','siegeInterrupted']){
  const data=buildBreachCue(ctx,cue).getChannelData(0);
  lengths.add(data.length);assert.ok(data.some(x=>Math.abs(x)>.2));
  assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
 }
 assert.equal(lengths.size,3);
});
