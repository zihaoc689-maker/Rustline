import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {bonuses,rankOf,THRESHOLDS,EXPERIENCE,veteranSurvival,veteranReport,retreatThreshold} from '../veterancy.js';
import {drawVeteranBadge,aceFlash,aceTrace,aceImpact} from '../veterancy-art.js';
import {createArmoredSupport,updateTacticalSupport} from '../tactical-support.js';
import {updateTank,repairArmorInField} from '../tank-support.js';
import {attachIncendiaryBurn,updateIncendiaryFire} from '../incendiary-support.js';
import {detonateMissile} from '../missile-support.js';
import {recordWeaponShot,weaponSpread} from '../ballistics.js';
import {buildPromotionCue} from '../audio.js';

function scene(leftFaction='US',mode='Battle'){
 const g=new Game({mode,map:1,leftFaction,rightFaction:'Russia',playerTeam:0,seed:297});
 Object.assign(g,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[]});
 g.random=()=>.5;
 return g;
}
const near=(value,want,tol=1e-7)=>assert.ok(Math.abs(value-want)<tol,value+' vs '+want);
const roles=['infantry','heavy','armor','tank'];
function combatant(g,role='infantry',team=0,x=900,z=800,weapon='AK'){
 if(role==='armor'){
  const faction=({US:'us',Russia:'ru',Europe:'eu',Pacific:'wp'})[g.faction(team)];
  const vehicle=createArmoredSupport(g,team,x,z,faction,{});
  g.supports.push(vehicle);
  Object.assign(vehicle,{x,z,deploymentComplete:true});
  return vehicle;
 }
 return g.spawnUnit(team,{x,z,weapon,...(role==='heavy'?{supportRole:'heavy'}:role==='tank'?{kind:'tank'}:{})});
}
function kill(g,actor,role='infantry'){
 const victim=combatant(g,role,1,1700);
 g.killUnit(victim,actor);
 return victim;
}
test('v2.97 all four roles, on both sides, cross exact cumulative thresholds without consuming XP',()=>{
 assert.deepEqual(THRESHOLDS,{infantry:[0,20,60,120],heavy:[0,40,100,160],armor:[0,100,240,480],tank:[0,200,400,700]});
 for(const role of roles)for(const side of [0,1]){
  const g=scene(),u=combatant(g,role,side);
  g.events=[];const thresholds=THRESHOLDS[role];const hp=u.hp;
  for(let i=20;i<=thresholds[3]+20;i+=20){
   const victim=combatant(g,'infantry',1-side,1850);
   g.killUnit(victim,u);
   assert.equal(u.veteran.xp,i);
   assert.equal(rankOf(u),thresholds.filter(t=>t<=i).length-1);
   assert.equal(u.hp,hp);
   assert.equal(g.killUnit(victim,u),false);
  }
  assert.deepEqual(g.events.filter(e=>e.type==='promotion').map(e=>e.level),[1,2,3]);
  assert.deepEqual(veteranReport(g,side).counts,[0,1,1,1]);
 }
});
test('v2.97 one high-value kill promotes straight to ace with a single cue and no duplicate credit',()=>{
 const g=scene(),actor=combatant(g);g.control(actor);g.events=[];
 kill(g,actor,'tank');
 assert.deepEqual(g.events.filter(e=>e.type==='promotion').map(({from,level,xp,controlled})=>[from,level,xp,controlled]),[[0,3,200,true]]);
 const buddy=combatant(g);g.takeControl(buddy);
 assert.equal(rankOf(buddy),0);assert.equal(rankOf(actor),3);
 g.state.time=26;g.killUnit(actor,null);
 g.state.time=59;g.units=g.units.filter(u=>u.state!=='death');
 const report=veteranReport(g,0);
 assert.equal(report.best.tank,1);assert.equal(report.best.seconds,26);assert.equal(report.best.xp,200);
 kill(g,actor);assert.equal(actor.veteran.xp,200);
 assert.equal(g.veterancy.live.has(actor.id),false);
 g.restart();assert.deepEqual(veteranReport(g,0),{counts:[0,0,0,0],best:null});
});
test('v2.97 all monster variants have fixed values, coalition factions retain separate battle records',()=>{
 const g=scene('US','Monster'),[one,two]=g.coalitionFactions;
 const actor=g.spawnUnit(0,{faction:one}),other=g.spawnUnit(0,{faction:two});
 for(const [monsterVariant,value] of Object.entries({runner:2,walker:4,brute:12,titan:30,overlord:300})){
  const monster=g.spawnUnit(1,{kind:'monster',monsterVariant}),before=actor.veteran.xp;
  assert.equal(monster.veteran,undefined);
  g.killUnit(monster,actor);assert.equal(actor.veteran.xp-before,value);
 }
 g.killUnit(g.spawnUnit(1,{kind:'monster',monsterVariant:'titan'}),other);
 assert.equal(veteranReport(g,0,one).best.xp,348);
 assert.equal(veteranReport(g,0,two).best.xp,30);
 assert.deepEqual(veteranReport(g,0).counts,[0,2,1,1]);
 assert.equal(veteranReport(g,0).best.monster,5);
});
test('v2.97 wounds, rescue, bleed and independent support kills cannot duplicate or transfer credit',()=>{
 const g=scene(),a=combatant(g),b=combatant(g),victim=combatant(g,'heavy',1,920);
 victim.veteran.level=2;victim.veteran.xp=100;
 g.downUnit(victim,a);
 assert.equal(a.veteran.xp,0);
 const helper=combatant(g,'infantry',1,925);
 helper.action={targetId:victim.id};helper.actionTime=.001;
 g.step(1/60,{});
 assert.notEqual(victim.state,'wounded');assert.equal(victim.veteran.level,2);
 g.downUnit(victim,b);g.hit(victim,999,{kind:'bleed'});
 assert.equal(b.veteran.xp,60);assert.equal(a.veteran.xp,0);
 const t=combatant(g,'tank');const casualty=combatant(g,'infantry',1);
 g.downUnit(casualty,t.remote);assert.equal(t.veteran.xp,0);
 g.hit(casualty,999,{kind:'bleed'});assert.equal(t.veteran.xp,20);
 for(const reportSupport of ['a10','wz10','nuke','incendiary','rafale','typhoon','thermobaric','missile']){
  kill(g,{id:a.id,team:0,reportSupport});
 }
 g.killUnit(combatant(g),a);
 assert.equal(a.veteran.xp,0);
 assert.equal(new Game({training:true}).veterancy,null);
 assert.equal(new Game({},{legacyFactions:true}).veterancy,null);
});
test('v2.97 mounted PK, cannons, coax, roof gun, burn and vehicle missiles credit the original unit',()=>{
 const g=scene(),tank=combatant(g,'tank'),bradley=combatant(g,'armor'),gunner=combatant(g);
 const victim=combatant(g,'infantry',1,1400);victim.hp=1;
 gunner.mounted={type:'pk',ammo:80,x:gunner.x,z:gunner.z};gunner.cooldown=0;
 g.random=()=>.1;
 assert.ok(g.fire(gunner,victim));
 for(let i=0;i<40;i++)g.updateBullets(1/60);
 if(victim.state==='wounded')g.hit(victim,999,{kind:'bleed'});
 assert.equal(gunner.veteran.xp,20);
 for(const slot of ['cannon','coax','remote'])kill(g,tank[slot]);
 assert.equal(tank.veteran.xp,60);
 kill(g,bradley.cannon,'heavy');
 const burned=combatant(g,'infantry',1,1830);burned.hp=1;
 attachIncendiaryBurn(g,burned,bradley.cannon);updateIncendiaryFire(g,.8);
 assert.equal(bradley.veteran.xp,80);
 const missileVictim=combatant(g,'infantry',1,2370);missileVictim.hp=1;
 detonateMissile(g,{kind:'bradleyMissile',team:0,sourceId:bradley.id,targetX:2370,targetZ:800,ace:true},{damage:600,radius:150});
 assert.equal(bradley.veteran.xp,100);assert.equal(rankOf(bradley.cannon),1);
 assert.ok(g.effects.some(e=>e.type==='missileExplosion'&&e.aceImpact));
});

test('v2.97 infantry and heavy actual weapon damage, reload, cone, pace and damage taken',()=>{
 for(const role of ['infantry','heavy']){
  const g=scene(),a=combatant(g,role),b=combatant(g,role),d=combatant(g,'infantry',1,1520);
  b.veteran.level=3;
  const heavy=role==='heavy',damage=heavy?1.15:1.2;
  const gun=WEAPONS[a.weapon];
  near(g.moveSpeed(b)/g.moveSpeed(a),1.1);
  near(weaponSpread(b,gun,0)/weaponSpread(a,gun,0),heavy?.8:.7);
  const fire=u=>{u.cooldown=0;assert.ok(g.fire(u,d));return g.bullets.at(-1);};
  const normal=fire(a),ace=fire(b);
  near(ace.damage/normal.damage,damage);near(a.shotInterval/b.shotInterval,1.15);
  assert.equal(g.effects.find(e=>e.unitId===b.id&&e.type==='muzzle').ace,true);
  assert.ok(g.requestReload(a)&&g.requestReload(b));near(a.reloadTime/b.reloadTime,1.3);
  const hit=u=>g.hit(u,60,{attacker:d,kind:'blast',forceKnockback:true});
  near(hit(b)/hit(a),heavy?.85:.8);
  near(b.velocity.x/a.velocity.x,heavy?.4:1);
  assert.equal(retreatThreshold(b,.3),.4);
 }
});
test('v2.97 reserve field treatment starts at the fourth clean second, stops on injury, never revives',()=>{
 const g=scene(),a=combatant(g);a.veteran.level=3;
 a.maxHp=100;a.hp=40;a.lastInjury=3;
 veteranSurvival(a,7,.1);near(a.hp,40);
 veteranSurvival(a,7.3,1);near(a.hp,40.9);
 veteranSurvival(a,8.3,1);near(a.hp,43.9);
 g.state.time=8.3;g.hit(a,2,{kind:'burn'});const hp=a.hp;
 veteranSurvival(a,11,.2);near(a.hp,hp);
 veteranSurvival(a,70,40);near(a.hp,100);
 g.downUnit(a);const down=a.hp;veteranSurvival(a,80,1);assert.equal(a.hp,down);
 const h=combatant(g,'heavy');h.veteran.level=3;h.hp=20;veteranSurvival(h,100,1);near(h.hp,20);
});
test('v2.97 repair onset, +30% throughput and caps on all eight vehicles',()=>{
 for(const faction of ['US','Europe','Russia','Pacific'])for(const role of ['tank','armor']){
  const g=scene(faction),v=combatant(g,role),tank=role==='tank';
  v.veteran.level=3;v.hp=1000;
  const delay=(faction==='Pacific'?3:5)-(tank?0:2);
  g.state.time=delay;repairArmorInField(g,v,1);near(v.hp,1000);
  g.state.time+=.5;repairArmorInField(g,v,1);near(v.hp,1078);
  g.state.time+=100;repairArmorInField(g,v,100);near(v.hp,v.maxHp*(tank?1:.9));
  assert.equal(v.fieldRepairing,false);
  assert.equal(retreatThreshold(v,.3),.4);
  if(tank){
   near(bonuses(v).disable,.75);near(bonuses(v.cannon).damage,1.12);
   near(bonuses(v.remote).damage,1.15);near(bonuses(v.coax).rate,0);
   const gun=WEAPONS[v.cannon.weapon];
   const base=weaponSpread(v.cannon,gun,0);recordWeaponShot(v.cannon,gun,0,3);
   assert.ok(weaponSpread(v.cannon,gun,2.6)>base);
   // At 2.8s the 3.5s recoil is recovered. The separate sustained-fire
   // charge starts cooling after the 3s reload and remains on the shot.
   const settled=weaponSpread(v.cannon,gun,2.8);
   assert.ok(settled>base);
   near(weaponSpread(v.cannon,gun,3),settled);
   near(weaponSpread(v.cannon,gun,3.32),base);
  }else near(bonuses(v.cannon).damage,1.15);
 }
});
test('v2.97 first shot and impacts from all vehicle guns carry the firing tier through later promotion or death',()=>{
 for(const faction of ['US','Russia','Europe','Pacific'])for(const role of ['tank','armor']){
  const g=scene(faction),u=combatant(g,role),target=combatant(g,'tank',1,1540);
  target.hp=target.maxHp=1e6;
  u.veteran.level=3;g.control(u);g.state.time=1;
  const input={fire:true,aim:{x:target.x,z:target.z}};
  if(role==='tank')updateTank(g,u,.5,input);else updateTacticalSupport(g,.5,input);
  const count=role==='tank'?3:1;
  assert.equal(g.bullets.length,count,faction+' '+role);
  assert.equal(g.effects.filter(e=>['cannonMuzzle','hmgMuzzle'].includes(e.type)&&e.ace).length,count);
  assert.ok(g.bullets.every(b=>b.ace));
  g.killUnit(u,target);
  for(let i=0;i<60;i++)g.updateBullets(1/60);
  assert.equal(g.effects.filter(e=>e.aceImpact).length,count);
  assert.ok(g.traces.some(t=>t.ace));
 }
});
test('v2.97 ranked weapons retain fractional ticks instead of rounding away the rate bonus',()=>{
 for(const level of [0,1,2,3]){
  const g=scene('Russia','ArmorConflict'),v=combatant(g,'armor');
  v.autocannonCooldown=0;v.veteran.level=level;g.control(v);
  const input={fire:true,aim:{x:1670,z:800}};
  for(let i=1;i<=600;i++){g.state.time=i/60;updateTacticalSupport(g,1/60,input);}
  assert.equal(v.cannonShots,120+6*level);
  const f=scene(),a=combatant(f);combatant(f,'infantry',1,4050,1400);
  f.control(a);a.ammo=500;a.cooldown=0;a.veteran.level=level;
  for(let i=0;i<600;i++)f.step(1/60,input);
  near(a.shotSequence,10*WEAPONS.AK.rate*(1+level*.05),1);
 }
});
test('v2.97 promotion badge stays on the rear of the hull, even when aiming backwards, and disappears on death',()=>{
 const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??(()=>{})});
 const r={ctx:c,width:900,height:720,game:{time:1},line(){this.lines=(this.lines||0)+1;}};
 const bar={x:340,y:200},u={kind:'tank',direction:1,facing:-1,veteran:{level:0},hp:2};
 assert.equal(drawVeteranBadge(r,u,bar,1,55),undefined);
 for(const level of [1,2,3]){
  u.veteran={level,promotedAt:.8};
  for(const side of [1,-1]){
   u.direction=side;u.facing=-side;
   const badge=drawVeteranBadge(r,u,bar,1,55);
   assert.ok((bar.x-badge.x)*side>68&&badge.y<bar.y);
  }
 }
 u.hp=0;assert.equal(drawVeteranBadge(r,u,bar,1,55),undefined);
 aceFlash(r,bar,0,50,.95);aceTrace(r,bar,{x:510,y:240},3,1);
 assert.equal(r.lines,3);
 aceImpact(r,{type:'cannonExplosion',duration:.55,life:.54,x:55},bar);assert.ok(r.lines>20);
 const count=r.lines;r.graphics={shellSpark:0,gunTracer:0};
 aceTrace(r,bar,{x:510,y:240},3,1);aceImpact(r,{type:'cannonExplosion',duration:.55,life:.54,x:55},bar);
 assert.equal(r.lines,count);
});
test('v2.97 ace shell sparks leave the fireball at the projected point and honor shell brightness and reduced detail',()=>{
 const p={x:340,y:200,scale:1};
 const simulate=(e,graphics={})=>{
  let bits=0,span=0,lines=0;
  const r={ctx:{save(){},restore(){},fillRect(){bits++;}},graphics,width:1000,height:500,
   line(a,b){lines++;span=Math.max(span,Math.hypot(b.x-p.x,b.y-p.y));}};
  aceImpact(r,e,p);
  return {bits,span,lines};
 };
 const e={x:920,z:580,projectile:{weapon:'AbramsCannon',id:12},duration:.55,life:.43,type:'cannonExplosion'};
 const first=simulate(e),rapid=simulate({...e,projectile:{weapon:'BMPTAutocannon',id:12},weapon:'BMPTAutocannon'});
 assert.ok(first.span>100&&first.span<180&&first.bits===14);
 assert.ok(rapid.span<first.span*.7&&rapid.bits===0);
 assert.deepEqual(simulate(e,{shellSpark:0}),{span:0,bits:0,lines:0});
 assert.equal(simulate({...e,type:'armorRicochet'},{shellSpark:0}).lines,0);
 assert.equal(simulate(e,{effects:0}).lines,8);assert.equal(simulate(e,{effects:0}).bits,0);
 assert.equal(simulate({...e,life:.13}).lines,0);
 assert.deepEqual(simulate(e),first);
});
test('v2.97 independent mono cues have distinct lengths, a release and headroom',()=>{
 for(const sampleRate of [44100,48000]){
  const audio={sampleRate,createBuffer(channels,size){const samples=new Float32Array(size);return {samples,getChannelData:()=>samples};}};
  let last=0;
  for(const tier of [1,2,3]){
   const {samples}=buildPromotionCue(audio,tier);
   const peak=samples.reduce((value,sample)=>Math.max(value,Math.abs(sample)),0);
   assert.ok(peak>.25&&peak<1);assert.ok(samples.length>last);last=samples.length;
   assert.equal(samples.at(-1),0);
  }
 }
});
