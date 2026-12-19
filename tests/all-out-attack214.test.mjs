import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {ALL_OUT_ATTACK_RULES as RULES,directWeaponDamageMultiplier,factionSupportDefinition} from '../faction-support.js';
import {SUPPORTS,setAutomaticSupport,supportAccount,supportCooldownSeconds,updateSupportCommander,updateTacticalSupport} from '../tactical-support.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
const scene=(mode='Battle',options={})=>{
 const g=new Game({mode,leftFaction:'Russia',rightFaction:'US',playerFaction:'Russia',playerTeam:0,seed:214,...options});
 Object.assign(g,{units:[],covers:[],vehicles:[],supplyStations:[],supports:[],events:[],effects:[],bullets:[]});
 g.state.time=20;g.random=()=>.5;return g;
};
const funds=(g,n,team=0,owner)=>{g.state.support.points[supportAccount(g,team,owner).slot]=n;};
const shotTarget=(g,x,z)=>Object.assign(g.spawnUnit(1,{weapon:'AK',x,z}),{hp:15000,maxHp:15000,shield:false});

for(const mode of ['Battle','ArmorConflict','Monster'])test(`All Out Attack is an instant owned-unit cast with a distinct Russian budget in ${mode}`,()=>{
 const g=scene(mode),owner=mode==='Monster'?'Russia':undefined;
 const foot=g.spawnUnit(0,{x:1100,z:760,faction:'Russia'}),tank=g.spawnUnit(0,{kind:'tank',x:900,z:810,ownerFaction:owner});
 const ride=g.spawnUnit(0,{x:1120,z:950,faction:'Russia'}),wounded=g.spawnUnit(0,{x:1120,z:980,faction:'Russia'}),late=g.spawnUnit(0,{x:-40,z:980,faction:'Russia'});
 ride.state='ride';late.x=-40;g.downUnit(wounded);
 const corpse=g.spawnUnit(0,{x:1250,z:1000,faction:'Russia'}),enemy=shotTarget(g,1700,760);g.killUnit(corpse);
 const ally=mode==='Monster'?g.spawnUnit(0,{faction:'Europe',x:1100,z:1000}):null;
 const spec=factionSupportDefinition(g,0,'missile',SUPPORTS.missile,owner);
 assert.equal(spec.label,'全军强攻');assert.equal(spec.targeted,false);
 assert.equal(spec.cost,100);assert.equal(spec.cooldown,35);assert.equal(spec.duration,10);assert.equal(spec.damageMultiplier,1.15);assert.equal(spec.movementMultiplier,1.10);
 funds(g,99,0,owner);assert.equal(g.requestSupport(0,'missile').ok,false);
 funds(g,200,0,owner);g.state.paused=true;
 const result=g.requestSupport(0,'missile',undefined,owner);
 assert.equal(result.ok,true);assert.equal(result.effectKind,'allOutAttack');assert.equal(result.affectedUnits,3);
 for(const u of [foot,wounded,tank,tank.cannon,tank.coax,tank.remote])assert.equal(u.allOutAttackUntil,g.time+RULES.DURATION);
 for(const u of [ride,late,corpse,enemy,...(ally?[ally]:[])])assert.equal(u.allOutAttackUntil,undefined);
 assert.equal(g.supports.length,0);
 assert.equal(g.events.some(e=>e.type==='supportArrived'),false);
 const call=g.events.find(e=>e.type==='supportCalled');
 assert.equal(call.effectKind,'allOutAttack');assert.equal(call.affectedUnits,3);
 const account=supportAccount(g,0,owner);
 assert.equal(account.points,100);assert.equal(account.spent,100);
 const cooldown=mode==='Monster'?25:35;
 assert.equal(account.readyAt.missile,g.time+cooldown);
 assert.equal(supportCooldownSeconds(g,'missile',0,owner),cooldown);
 assert.equal(g.requestSupport(0,'missile').ok,false);
 assert.equal(directWeaponDamageMultiplier(foot,g.time+9.999),1.15);
 assert.equal(directWeaponDamageMultiplier(foot,g.time+10),1);
 const fresh=g.spawnUnit(0,{x:1100,z:1150,faction:'Russia'});
 assert.equal(directWeaponDamageMultiplier(fresh,g.time+1),1);
});

for(const mode of ['Battle','ArmorConflict','Monster'])test(`All Out Attack speeds up walking, crawling and tanks in ${mode} only before expiry`,()=>{
 const g=scene(mode),owner=mode==='Monster'?'Russia':undefined;
 const foot=g.spawnUnit(0,{x:1300,z:750}),wounded=g.spawnUnit(0,{x:1300,z:950});
 const tank=g.spawnUnit(0,{kind:'tank',x:1300,z:1100,ownerFaction:owner});
 const enemy=g.spawnUnit(1,{x:2050,z:1300});
 const ally=mode==='Monster'?g.spawnUnit(0,{faction:'Europe',x:1300,z:1400}):enemy;
 g.downUnit(wounded);
 const trial=(unit,dt=0.2)=>{
  const x=unit.x;
  if(unit.state==='wounded')g.updatePlayer(unit,dt,{moveX:1,aim:{x:x+100,z:unit.z}});
  else g.move(unit,1,0,dt);
  const distance=unit.x-x;unit.x=x;
  return distance;
 };
 const participants=[foot,wounded,tank],base=participants.map(u=>trial(u)),unaffected=trial(ally);
 funds(g,100,0,owner);assert.ok(g.requestSupport(0,'missile',undefined,owner).ok);
 for(const time of [20,29.999,30]){
  g.state.time=time;
  for(const [i,unit] of participants.entries())near(trial(unit),base[i]*(time<30?1.1:1));
  near(trial(ally),unaffected);
 }
});

test('All Out Attack accelerates old timed sorties and free-roaming armored vehicles',()=>{
 const measure=(mode,caseName,timed)=>{
  const g=scene(mode),owner=mode==='Monster'?'Russia':undefined;
  funds(g,300,0,owner);
  assert.ok(g.requestSupport(0,'armor',{x:g.width*.56,z:g.depth*.5},owner).ok);
  const vehicle=g.supports.find(u=>u.kind==='armor');
  if(timed)Object.assign(vehicle,{persistentArmor:false,phase:'advancing'});
  const advance=seconds=>{
   for(let i=0;i<Math.round(seconds*60);i++){
    g.state.time+=1/60;updateTacticalSupport(g,1/60);
   }
  };
  advance(2);
  assert.ok(vehicle.x>0&&vehicle.x<g.width);
  if(caseName!=='ordinary')assert.ok(g.requestSupport(0,'missile',undefined,owner).ok);
  if(caseName==='expired')g.state.time+=10;
  advance(.75);
  const start={x:vehicle.x,z:vehicle.z};
  advance(.2);
  return Math.hypot(vehicle.x-start.x,vehicle.z-start.z);
 };
 for(const [mode,timed] of [['Battle',true],['Battle',false],['ArmorConflict',false],['Monster',false]]){
  const ordinary=measure(mode,'ordinary',timed);
  assert.ok(ordinary>0);
  near(measure(mode,'buffed',timed),ordinary*1.1);
  near(measure(mode,'expired',timed),ordinary);
 }
});

test('the Russian slot cannot charge when empty; the US missile and coalition shield retain their own costs and effects',()=>{
 const g=scene('Monster'),point={x:3000,z:800};
 for(const faction of ['US','Russia','Europe'])funds(g,200,0,faction);
 assert.equal(g.requestSupport(0,'missile',undefined,'Russia').ok,false);
 assert.equal(supportAccount(g,0,'Russia').points,200);
 const soldier=g.spawnUnit(0,{faction:'Europe',x:1200,z:800});
 assert.equal(g.requestSupport(0,'missile',undefined,'US').ok,false);
 const shield=g.requestSupport(0,'missile',undefined,'Europe');
 assert.equal(shield.effectKind,'forcefield');assert.equal(shield.cost,80);
 assert.equal(soldier.forcefield.hp,soldier.maxHp*.1);
 assert.equal(g.requestSupport(0,'missile',point,'US').cost,80);
 assert.equal(g.supports[0].kind,'missile');
 assert.equal(supportCooldownSeconds(g,'missile',0,'US'),15);
 assert.equal(supportCooldownSeconds(g,'missile',0,'Europe'),15);
});

test('automatic and AI Russian casts wait for contact, use 100 points and never launch a missile',()=>{
 for(const controlled of [true,false]){
  const g=scene('Battle',{playerTeam:controlled?0:1});
  const u=g.spawnUnit(0,{x:950,z:760,weapon:'AK'}),e=shotTarget(g,3200,760);
  const event=controlled?'supportAutoCall':'supportAI';
  funds(g,99);
  if(controlled)assert.ok(setAutomaticSupport(g,0,'missile',true));
  updateSupportCommander(g);assert.equal(g.events.some(e=>e.type===event),false);
  g.state.time+=3;e.x=1400;updateSupportCommander(g);assert.equal(g.events.some(e=>e.type===event),false);
  funds(g,100);g.state.time+=3;updateSupportCommander(g);
  const called=g.events.find(e=>e.type===event);
  assert.equal(called?.effectKind,'allOutAttack');assert.equal(called?.cost,100);assert.equal(called?.targetCount,1);
  assert.equal(u.allOutAttackUntil,g.time+10);assert.equal(g.supports.length,0);
  assert.equal(g.state.support.points[0],0);
 }
});

test('buffed rifle rounds snapshot their bonus on launch; melee checks the current buff',()=>{
 const shot=(castBefore,castMidflight,launchTime=20)=>{
  const g=scene(),unit=g.spawnUnit(0,{x:1050,z:780,weapon:'AK'}),target=shotTarget(g,1660,780);
  unit.cooldown=0;
  const cast=()=>{funds(g,100);assert.ok(g.requestSupport(0,'missile').ok);};
  if(castBefore)cast();
  g.state.time=launchTime;
  assert.ok(g.fire(unit,target));
  if(castMidflight)cast();
  const base=g.bullets[0].damage,before=target.hp;
  g.state.time=31;g.updateBullets(.5);
  return (before-target.hp)/base;
 };
 near(shot(true,false,29.999),1.15);
 near(shot(true,false,30),1);
 near(shot(false,true),1);
 const swing=boosted=>{
  const g=scene(),melee=g.spawnUnit(0,{x:1200,z:760,weapon:'AK'}),target=shotTarget(g,1260,760);
  melee.cooldown=0;
  melee.aimX=target.x;melee.aimZ=target.z;
  if(boosted){funds(g,100);assert.ok(g.requestSupport(0,'missile').ok);}
  const before=target.hp;assert.ok(g.melee(melee));return before-target.hp;
 };
 near(swing(true)/swing(false),1.15);
});

test('T-90M and both BMPT mounts boost their exact target without boosting blast splash',()=>{
 for(const platform of ['tank','bmptLeft','bmptRight']){
  const shot=boosted=>{
   const g=scene(),x=1200,z=800,target=shotTarget(g,x+665,z),other=shotTarget(g,x+625,z+48);
   let shooter;
   if(platform==='tank')shooter=g.spawnUnit(0,{kind:'tank',x,z}).cannon;
   else{
    funds(g,180);assert.ok(g.requestSupport(0,'armor',{x:2300,z}).ok);
    const ifv=g.supports[0];Object.assign(ifv,{x,z});
    shooter=ifv.autocannons[platform==='bmptRight'?1:0];Object.assign(shooter,{x,z,cooldown:0});
   }
   if(boosted){funds(g,100);assert.ok(g.requestSupport(0,'missile').ok);}
   const h0=target.hp,h1=other.hp;
   assert.ok(g.fire(shooter,infantryFiringPoint(g,shooter,target)??target));g.updateBullets(.75);
   assert.ok(g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id));
   return [h0-target.hp,h1-other.hp];
  };
  const [direct,splash]=shot(false),[buffedDirect,buffedSplash]=shot(true);
  assert.ok(direct>0&&splash>0,platform);
  near(buffedDirect/direct,1.15);
  near(buffedSplash,splash);
 }
});
