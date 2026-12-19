import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,WEAPONS,MAPS,MODES} from '../engine.js';
import {BULLET_SPEEDS,SHOT_SPREAD_RULES,TANK_CANNON_SPREAD_RULES,WEAPON_SPREAD_PROFILES,maximumShotSpread,spawnBullets,weaponSpread} from '../ballistics.js';
import {updateTank} from '../tank-support.js';
import {VEHICLE_MOTION} from '../vehicle-motion.js';
import {attachIncendiaryBurn,updateIncendiaryFire} from '../incendiary-support.js';

function scene(weapon='AK',legacyFactions=false){
 const game=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',weapon,seed:48921},{legacyFactions});
 const player=game.player;game.covers=[];game.bullets=[];game.units=[player];game.vehicles=[];
 player.x=500;player.z=380;player.cooldown=0;player.crouched=false;
 const target=game.spawnUnit(1,{x:1000,z:380,weapon:'AK'});target.hp=target.maxHp=10000;target.cooldown=Infinity;target.grenades=0;
 return {game,player,target};
}
test('bullets have finite weapon-specific speed and apply damage only when flight reaches the victim',()=>{
 const {game,player,target}=scene();game.random=()=>.5;const hp=target.hp;
 assert.equal(game.fire(player,target),true);assert.equal(target.hp,hp);assert.equal(game.bullets.length,1);assert.equal(game.traces.length,0);
 const bullet=game.bullets[0],x=bullet.x;assert.equal(bullet.speed,BULLET_SPEEDS.AK);assert.ok(bullet.h<50,'muzzle is below helmet height');
 game.updateBullets(1/60);assert.ok(bullet.x>x);assert.equal(target.hp,hp);assert.ok(bullet.x<target.x);
 game.updateBullets(.3);assert.ok(target.hp<hp);assert.equal(game.bullets.length,0);assert.ok(game.traces.every(t=>t.local&&Math.hypot(t.x1-t.x0,t.z1-t.z0)<=35.001));
});

test('attached fire triples tank and IFV weapon spread only for the burn duration',()=>{
 for(const faction of ['US','Russia','Europe','Pacific']){
  const game=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:faction,rightFaction:'US',seed:272});
  Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],bullets:[]});
  game.state.support.points[0]=1000;
  const spot={x:1600,z:580},fire={id:272,team:1,...spot};
  const infantry=game.spawnUnit(0,{x:1500,z:420,weapon:'AK'});
  const tank=game.spawnUnit(0,{kind:'tank',...spot});
  assert.ok(game.requestSupport(0,'armor',spot).ok);
  const car=game.supports[0];
  Object.assign(car,{...spot,deploymentComplete:true});
  const guns=[tank.cannon,tank.coax,tank.remote,...(car.autocannons??[car.cannon])];
  const spreads=()=>guns.map(gun=>weaponSpread(gun,WEAPONS[gun.weapon],game.time));
  const normal=spreads(),rifle=weaponSpread(infantry,WEAPONS.AK,game.time);
  for(const unit of [tank,car,infantry])assert.ok(attachIncendiaryBurn(game,unit,fire));
  assert.deepEqual(spreads(),normal.map(spread=>spread*3));
  assert.equal(weaponSpread(infantry,WEAPONS.AK,game.time),rifle);
  tank.cannon.player=true;
  const cone=maximumShotSpread(tank.cannon,WEAPONS.AbramsCannon,game.time);
  let firedSpread;
  game.rand=(min,max)=>{if(firedSpread===undefined)firedSpread=max;return (min+max)/2;};
  assert.ok(game.fire(tank.cannon,{x:2100,z:spot.z}));
  assert.equal(firedSpread,cone);
  tank.cannon.player=false;
  tank.cannon.shotSpread=null;
  updateIncendiaryFire(game,5.01);
  assert.deepEqual(spreads(),normal);
 }
});

test('modern ordinary infantry get ten percent firearm damage without strengthening fixed PKs or heavy infantry',()=>{
 for(const [legacy,mounted,weapon,multiplier] of [[false,false,'AK',1.10],[true,false,'AK',1],[false,true,'PK',1],[false,false,'Gatling',1]]){
  const {game,player,target}=scene('AK',legacy);
  if(mounted)player.mounted={ammo:10};
  const shooter=weapon==='Gatling'?game.spawnUnit(0,{x:500,z:380,supportRole:'heavy'}):player;
  shooter.cooldown=0;
  game.random=()=>.5;
  assert.ok(game.fire(shooter,target));
  const [min,max]=WEAPONS[weapon].damage,base=Math.floor((min+max+1)/2);
  assert.ok(Math.abs(game.bullets.at(-1).damage-base*multiplier)<1e-8,weapon);
 }
});

test('heavy Gatling rounds start at the raised shoulder while horizontal range and emplacement geometry stay fixed',()=>{
 const {game,target}=scene(),heavy=game.spawnUnit(0,{x:500,z:380,supportRole:'heavy'});
 game.units=[heavy,target];game.random=()=>.5;
 for(const [crouched,mounted,height] of [[false,false,67.62],[true,false,47.04],[false,true,48.3]]){
  heavy.crouched=crouched;heavy.cooldown=0;
  heavy.mounted=mounted?{ammo:10}:null;
  assert.ok(game.fire(heavy,target));
  const round=game.bullets.at(-1);
  assert.ok(Math.abs(round.startH-height)<1e-8);
  assert.equal(round.x-heavy.x,115.5);
  assert.equal(round.range,WEAPONS[mounted?'PK':'Gatling'].range);
 }
});

test('weapon rounds apply the global flight speed multiplier and the additional BMPT upgrade',()=>{
 const previousSpeeds={Uboyneg:1950,DoubleBarrel:1450,AK:1950,Abakan:2100,VAL:1650,Toz:1500,Varlet:1600,M7:2200,M240:2050,RiotSMG:1600,USAS12:1550,PK:2150,Gatling:2200,BradleyCannon:1700,BMPTAutocannon:2000,BradleyHMG:2500,AbramsCannon:2700,AbramsCoax:2400,AbramsRemote:2500};
 assert.deepEqual(Object.keys(BULLET_SPEEDS).sort(),Object.keys(WEAPONS).filter(key=>WEAPONS[key].spread>0).sort());
 const {game,player}=scene();game.units=[player];game.random=()=>.5;
 for(const [weapon,priorSpeed] of Object.entries(previousSpeeds)){
  const profile=WEAPONS[weapon],target={x:player.x+profile.range+400,z:player.z},dt=.05;
  const speedMultiplier=weapon==='BMPTAutocannon'?1.25**3:1.25;
  assert.equal(spawnBullets(game,player,weapon,target,0,profile.spread),profile.shotgun?5:1);
  game.updateBullets(dt);
  for(const round of game.bullets){
   assert.equal(round.speed,priorSpeed*speedMultiplier,weapon);
   assert.equal(round.range,profile.range,weapon);
   assert.ok(Math.abs(Math.hypot(round.x-round.originX,round.z-round.originZ)/(priorSpeed*dt)-speedMultiplier)<1e-8,weapon);
  }
  game.bullets=[];
 }
});
test('sustained shots widen the real projectile angles to the cap and recover on the simulation clock',()=>{
 const {game,player,target}=scene('M240'),profile=WEAPONS.M240,base=profile.spread*.55;
 game.random=()=>1;const initialAmmo=player.ammo,angles=[],max=WEAPON_SPREAD_PROFILES.M240.maxMultiplier;
 for(let i=0;i<24;i++){
  assert.ok(game.fire(player,target));
  const p=game.bullets.at(-1);angles.push(Math.atan2(p.dz,p.dx));
  assert.equal(p.range,profile.range);assert.equal(player.cooldown,1/profile.rate);
  game.state.time+=player.cooldown;player.cooldown=0;
 }
 assert.ok(Math.abs(angles[0]-base)<1e-8);
 assert.ok(angles[1]>angles[0]&&angles[2]>angles[1]);
 assert.ok(angles[1]<base*(1+(max-1)/(profile.rate*.9)),'the second round widens less than under the former 0.9-second buildup');
 assert.ok(angles.every(a=>a<=base*max+1e-8));
 assert.ok(angles.slice(-6).every(a=>Math.abs(a-base*max)<1e-8));
 assert.equal(player.ammo,initialAmmo-24);
 const time=game.time,cap=weaponSpread(player,profile,time);game.state.paused=true;
 for(let i=0;i<120;i++)game.tick(1/60,{});
 assert.equal(game.time,time);assert.equal(weaponSpread(player,profile,game.time),cap);
 game.state.paused=false;game.state.time+=SHOT_SPREAD_RULES.RECOVERY_GRACE_SECONDS+SHOT_SPREAD_RULES.RECOVERY_SECONDS/2;
 assert.ok(Math.abs(weaponSpread(player,profile,game.time)-base*(1+max)/2)<1e-8);
 game.state.time+=SHOT_SPREAD_RULES.RECOVERY_SECONDS/2;
 assert.ok(game.fire(player,target));assert.ok(Math.abs(Math.atan2(game.bullets.at(-1).dz,game.bullets.at(-1).dx)-base)<1e-8);
});

test('all projectile weapons have profiles and slower single shots build less spread at their real cadence',()=>{
 assert.deepEqual(Object.keys(WEAPON_SPREAD_PROFILES).sort(),Object.keys(WEAPONS).filter(key=>WEAPONS[key].spread>0).sort());
 const samples={};
 for(const key of ['M240','Uboyneg','AbramsCannon']){
  const {game,player,target}=scene(key==='AbramsCannon'?'AK':key),w=WEAPONS[key],profile=WEAPON_SPREAD_PROFILES[key];
  const actor=key==='AbramsCannon'?game.spawnUnit(0,{kind:'tank',x:player.x,z:player.z}).cannon:player;
  game.random=()=>1;const base=weaponSpread(actor,w,game.time),angles=[];
  for(let i=0;i<6;i++){
   // Measure the sustained charge independently of the cannon's short post-shot recoil.
   if(key==='AbramsCannon'&&actor.shotSpread)actor.shotSpread.recoilSpread=0;
   assert.equal(game.fire(actor,target),true,key);
   const bullet=game.bullets.at(-1);
   angles.push(Math.atan2(bullet.dz,bullet.dx)/base);
   game.state.time+=actor.shotInterval;actor.cooldown=0;
  }
  assert.ok(Math.abs(angles[0]-1)<1e-8,key);
  assert.ok(angles[1]>1,key);
  assert.ok(angles.every(angle=>angle<=profile.maxMultiplier+1e-8),key);
  samples[key]=angles[1];
 }
 assert.ok(samples.M240>samples.Uboyneg&&samples.Uboyneg>samples.AbramsCannon);
 assert.ok(WEAPON_SPREAD_PROFILES.M240.maxMultiplier>2);
 assert.ok(WEAPON_SPREAD_PROFILES.Uboyneg.maxMultiplier<2&&WEAPON_SPREAD_PROFILES.AbramsCannon.maxMultiplier<2);
});

test('a shotgun adds spread once per shell and rejected triggers add none',()=>{
 const {game,player,target}=scene('USAS12'),profile=WEAPONS.USAS12,base=weaponSpread(player,profile,game.time);
 game.random=()=>.5;assert.ok(game.fire(player,target));assert.equal(game.bullets.length,5);
 const shot=player.shotSpread,{maxMultiplier,buildSeconds}=WEAPON_SPREAD_PROFILES.USAS12;
 const step=Math.min(SHOT_SPREAD_RULES.MAX_STEP,player.cooldown/buildSeconds);
 assert.ok(Math.abs(weaponSpread(player,profile,game.time)-base*(1+(maxMultiplier-1)*step))<1e-8);
 assert.equal(game.fire(player,target),false);assert.equal(player.shotSpread,shot);
 game.equip(player,'AK');game.equip(player,'USAS12');
 assert.equal(weaponSpread(player,profile,game.time),base);
});

test('stationary guns and distinct vehicle barrels keep separate spread charge',()=>{
 const {game,player,target}=scene(),pk={id:'bloom-pk',type:'pk',team:0,x:530,z:380,owner:null,ammo:30,magSize:30,mountX:500,mountZ:380,facing:1};
 game.covers=[pk];game.random=()=>.5;
 assert.ok(game.interact(player,pk));assert.ok(game.fire(player,target));
 const mounted=weaponSpread(player,WEAPONS.PK,game.time);assert.ok(mounted>WEAPONS.PK.spread*.55);
 game.dismount(player);assert.equal(weaponSpread(player,WEAPONS.AK,game.time),WEAPONS.AK.spread*.55);
 const replacement=game.spawnUnit(0,{x:500,z:380});game.control(replacement);assert.ok(game.interact(replacement,pk));
 assert.equal(weaponSpread(replacement,WEAPONS.PK,game.time),mounted);
 const tank=game.spawnUnit(0,{kind:'tank',x:650,z:580}),axis={x:1500,z:580};
 const main=weaponSpread(tank.cannon,WEAPONS.AbramsCannon,game.time),coax=weaponSpread(tank.coax,WEAPONS.AbramsCoax,game.time);
 assert.ok(game.fire(tank.cannon,axis));
 assert.ok(weaponSpread(tank.cannon,WEAPONS.AbramsCannon,game.time)>main);
 assert.equal(weaponSpread(tank.coax,WEAPONS.AbramsCoax,game.time),coax);
});

test('each tank cannon has a wider real first shot and immediately blooms its next shot cone',()=>{
 const {BASE_MULTIPLIER,BLOOM_MULTIPLIER,RECOVERY_SECONDS}=TANK_CANNON_SPREAD_RULES;
 const w=WEAPONS.AbramsCannon,{maxMultiplier,buildSeconds}=WEAPON_SPREAD_PROFILES.AbramsCannon;
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
 near(BASE_MULTIPLIER,1.35*1.20);
 assert.equal(BLOOM_MULTIPLIER,5);
 assert.equal(RECOVERY_SECONDS,3.5);
 for(const faction of ['us','ru','eu']){
  const {game,target}=scene();
  const tank=game.spawnUnit(0,{kind:'tank',supportFaction:faction,x:500,z:380}),main=tank.cannon;
  main.player=true;
  game.random=()=>1;
  game.state.time=5;
  const base=w.spread*.55*BASE_MULTIPLIER;
  near(weaponSpread(main,w,game.time),base);
  assert.ok(game.fire(main,target));
  near(Math.atan2(game.bullets.at(-1).dz,game.bullets.at(-1).dx),base);
  near(maximumShotSpread(main,w,game.time),base*BLOOM_MULTIPLIER);
  const shotState=main.shotSpread,interval=main.shotInterval;
  assert.equal(game.fire(main,target),false);
  assert.equal(main.shotSpread,shotState);
  const sustained=base*(1+(maxMultiplier-1)*Math.min(SHOT_SPREAD_RULES.MAX_STEP,interval/buildSeconds));

  game.state.paused=true;
  for(let i=0;i<60;i++)game.tick(1/60,{});
  near(maximumShotSpread(main,w,game.time),base*BLOOM_MULTIPLIER);
  game.state.paused=false;
  game.state.time+=RECOVERY_SECONDS/2;
  const halfway=weaponSpread(main,w,game.time);
  near(halfway,(base*BLOOM_MULTIPLIER+sustained)/2);
  near(weaponSpread(main,w,game.time+RECOVERY_SECONDS/2),base);
  near(weaponSpread(main,w,shotState.time+interval+SHOT_SPREAD_RULES.RECOVERY_GRACE_SECONDS+SHOT_SPREAD_RULES.RECOVERY_SECONDS),base);

  main.cooldown=0;
  assert.ok(game.fire(main,target));
  near(Math.atan2(game.bullets.at(-1).dz,game.bullets.at(-1).dx),halfway);
 }
});

test('Leopard calibration still tightens its cannon shot and parking suppresses post-shot bloom',()=>{
 const game=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'Europe',rightFaction:'Russia',seed:200});
 game.covers=[];game.units=[];game.supports=[];game.supplyStations=[];
 const tank=game.spawnUnit(0,{kind:'tank',x:500,z:380}),w=WEAPONS.AbramsCannon,main=tank.cannon;
 game.control(tank);
 const aim={x:tank.x+700,z:tank.z},near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
 game.random=()=>1;
 game.state.time=2;
 updateTank(game,tank,2,{fire:false,aim});
 const base=w.spread*.55*TANK_CANNON_SPREAD_RULES.BASE_MULTIPLIER;
 near(maximumShotSpread(main,w,game.time),base*.60);
 assert.ok(game.fire(main,aim));
 near(Math.atan2(game.bullets.at(-1).dz,game.bullets.at(-1).dx),base*.60);
 near(maximumShotSpread(main,w,game.time),base*TANK_CANNON_SPREAD_RULES.BLOOM_MULTIPLIER*.80*.60);
});

test('Leopard accrues faster cannon recovery when parked and retains it on starting again',()=>{
 const game=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'Europe',rightFaction:'Russia',seed:201});
 game.covers=[];game.units=[];game.supports=[];game.supplyStations=[];
 const tank=game.spawnUnit(0,{kind:'tank',x:500,z:380}),w=WEAPONS.AbramsCannon,main=tank.cannon;
 game.control(tank);
 tank.hp=tank.maxHp*.55;
 const aim={x:tank.x+700,z:tank.z},near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
 const {RECOVERY_SECONDS,LEOPARD_PARKED_RECOVERY_MULTIPLIER}=TANK_CANNON_SPREAD_RULES;
 const step=(dt,moveX=0)=>{
  game.state.time+=dt;
  updateTank(game,tank,dt,{moveX,aim});
 };
 const recoil=()=>weaponSpread(main,w,game.time)-weaponSpread({
  ...main,shotSpread:{...main.shotSpread,recoilSpread:0},
 },w,game.time);
 updateTank(game,tank,0,{aim,fire:true});
 const peak=recoil();
 assert.ok(peak>0);
 step(.4,1);
 near(recoil(),peak*(1-.4/RECOVERY_SECONDS));
 step(.55);
 const {accelerationSeconds,brakingSeconds}=VEHICLE_MOTION.tank;
 const coastTime=.4/accelerationSeconds*brakingSeconds;
 const atRest=.4+coastTime+(.55-coastTime)*LEOPARD_PARKED_RECOVERY_MULTIPLIER;
 near(recoil(),peak*(1-atRest/RECOVERY_SECONDS));
 step(.35,1);
 near(recoil(),peak*(1-(atRest+.35)/RECOVERY_SECONDS));
 step(2);
 near(recoil(),0);
});

test('a fast swept segment cannot tunnel through thin cover and a moving target can leave the path',()=>{
 const {game,player,target}=scene('M7');game.random=()=>.5;
 const c={id:'thin',x:760,z:380,w:2,d:80,h:75,type:'crate'};game.covers=[c];const observer=game.spawnUnit(0,{x:736,z:404,weapon:'AK'});assert.equal(game.attachCover(observer,c),true);const hp=target.hp;
 game.fire(player,target);game.updateBullets(.4);assert.equal(target.hp,hp);assert.equal(game.bullets.length,0);assert.equal(game.traces.at(-1).x1,759);
 game.covers=[];player.cooldown=0;game.fire(player,target);target.z+=100;game.updateBullets(.5);assert.equal(target.hp,hp,'flight aims at the shot location, not a homing target');
});
test('each shotgun launches five independently spread pellets for one round and one sound event',()=>{
 for(const weapon of ['DoubleBarrel','Toz','USAS12']){
  const {game,player,target}=scene(weapon);target.x=700;game.random=()=>.5;const hp=target.hp,ammo=player.ammo;game.events=[];
  game.fire(player,target);assert.equal(game.bullets.length,5);assert.equal(player.ammo,ammo-1);assert.equal(game.events.filter(e=>e.type==='shot').length,1);
  assert.equal(new Set(game.bullets.map(b=>Math.atan2(b.dz,b.dx))).size,5);assert.equal(new Set(game.bullets.map(b=>b.shotId)).size,1);
  const total=game.bullets.reduce((sum,b)=>sum+b.damage,0);
  assert.ok(Math.abs(total-1.10*Math.floor((WEAPONS[weapon].damage[0]+WEAPONS[weapon].damage[1]+1)/2))<1e-8);
  game.updateBullets(.3);assert.ok(Math.abs(hp-target.hp-total)<1e-6,'close centered pellets add up to the shell damage budget');
 }
});
test('five pellets can hit five separate narrow targets rather than repeating damage on one ray',()=>{
 const {game,player}=scene('DoubleBarrel');game.units=[player];game.random=()=>.5;
 const spread=WEAPONS.DoubleBarrel.spread*.55,targets=[];
 // Three-unit practice targets isolate the five pellet paths from sprite silhouettes.
 for(let i=0;i<5;i++){const u=game.spawnUnit(1,{kind:'target',x:900,z:380+Math.tan((i-2)/2*spread)*400});u.radius=3;u.hp=u.maxHp=1000;targets.push(u);}
 game.fire(player,{x:900,z:380});game.updateBullets(.4);
 assert.ok(targets.every(u=>u.hp<1000));assert.equal(game.bullets.length,0);
});
test('long PK muzzles start beyond the operator but never teleport past a nearby victim',()=>{
 const {game,player,target}=scene();const pk={id:'pk-test',type:'pk',team:0,x:530,z:380,owner:null,ammo:30,magSize:30,mountX:500,mountZ:380,facing:1};game.covers=[pk];game.interact(player,pk);game.random=()=>.5;
 target.x=900;game.fire(player,target);assert.ok(Math.abs(game.bullets[0].x-615.5)<1e-8);
 game.bullets=[];player.cooldown=0;target.x=550;game.fire(player,target);assert.ok(game.bullets[0].x<target.x);const hp=target.hp;
 game.updateBullets(1/60);assert.ok(target.hp<hp,'the close victim intercepts the first finite segment');
});
test('a downed enemy at the PK muzzle neither shortens the barrel spawn nor absorbs the shot',()=>{
 const {game,player,target}=scene();
 const pk={id:'pk-test',type:'pk',team:0,x:530,z:380,owner:null,ammo:60,magSize:60,mountX:500,mountZ:380,facing:1};game.covers=[pk];game.interact(player,pk);
 const down=game.spawnUnit(1,{x:550,z:380});game.downUnit(down,player);game.random=()=>.5;game.events=[];
 const hp=down.hp,bleed=down.bleedTime,behind=target.hp;
 assert.equal(game.fire(player,target),true);assert.ok(Math.abs(game.bullets[0].x-615.5)<1e-8);
 game.updateBullets(.3);
 assert.equal(down.hp,hp);assert.equal(down.bleedTime,bleed);assert.equal(down.state,'wounded');assert.ok(target.hp<behind);
 assert.ok(!game.events.some(e=>e.type==='bulletImpact'&&e.targetId===down.id));
});
test('rifle and all five shotgun pellets pass through a downed foreground soldier into the standing enemy',()=>{
 for(const weapon of ['AK','DoubleBarrel','Toz','USAS12']){
  const {game,player,target}=scene(weapon);target.x=700;
  const down=game.spawnUnit(1,{x:600,z:380});game.downUnit(down,player);game.random=()=>.5;game.events=[];
  const hp=down.hp,bleed=down.bleedTime,standingHp=target.hp;game.fire(player,target);
  const count=game.bullets.length;assert.equal(count,WEAPONS[weapon].shotgun?5:1);game.updateBullets(.3);
  assert.equal(down.hp,hp,weapon);assert.equal(down.bleedTime,bleed,weapon);assert.equal(down.state,'wounded');assert.ok(target.hp<standingHp,weapon);
  const impacts=game.events.filter(e=>e.type==='bulletImpact');assert.equal(impacts.length,count);assert.ok(impacts.every(e=>e.targetId===target.id));
 }
});
test('a soldier downed while a round is in flight immediately stops intercepting that round',()=>{
 const {game,player,target}=scene();target.x=800;game.random=()=>.5;
 const behind=game.spawnUnit(1,{x:1000,z:380});behind.hp=behind.maxHp=10000;
 game.fire(player,target);game.updateBullets(.04);assert.ok(game.bullets[0].x<target.x-target.radius);
 game.downUnit(target,player);const hp=target.hp,bleed=target.bleedTime,backHp=behind.hp;game.events=[];
 game.updateBullets(.3);
 assert.equal(target.hp,hp);assert.equal(target.bleedTime,bleed);assert.equal(target.state,'wounded');assert.ok(behind.hp<backHp);
 assert.ok(game.events.some(e=>e.type==='bulletImpact'&&e.targetId===behind.id));assert.ok(!game.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id));
});
test('a rescued soldier becomes a bullet target again after leaving the downed state',()=>{
 const {game,player,target}=scene();target.x=700;game.downUnit(target,player);game.random=()=>.5;
 const behind=game.spawnUnit(1,{x:1000,z:380});behind.hp=behind.maxHp=10000;
 game.fire(player,behind);game.updateBullets(.3);assert.ok(behind.hp<10000);
 target.state='idle';target.hp=target.maxHp;player.cooldown=0;game.events=[];const backHp=behind.hp;
 game.fire(player,behind);game.updateBullets(.3);
 assert.ok(target.hp<target.maxHp);assert.equal(behind.hp,backHp);assert.ok(game.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id));
});
test('real melee executes a downed enemy including Bandits while preserving allies and invulnerability',()=>{
 for(const kind of ['Normal','Bandit','monster']){
  const {game,player,target}=scene();
  const attacker=kind==='monster'?game.spawnUnit(0,{kind:'monster',x:500,z:380}):player;
  if(kind==='Bandit'){attacker.faction='Bandit';game.equip(attacker,'Blade');}
  Object.assign(attacker,{x:500,z:380,cooldown:0,aimX:1000,aimZ:380});
  target.x=580;target.faction='Bandit';game.downUnit(target,attacker);
  const ally=game.spawnUnit(0,{x:570,z:390}),protectedEnemy=game.spawnUnit(1,{x:565,z:370});
  game.downUnit(ally);game.downUnit(protectedEnemy);protectedEnemy.invulnerable=true;game.random=()=>.99;game.events=[];
  const before=game.state.kills[0];assert.equal(game.melee(attacker),true,kind);
  assert.equal(target.state,'death',kind);assert.equal(target.hp,0);assert.equal(target.h,0,'execution has no launch');assert.equal(game.state.kills[0],before+1);
  assert.equal(ally.state,'wounded');assert.equal(protectedEnemy.state,'wounded');assert.equal(game.events.filter(e=>e.type==='death').length,1);
 }
});
test('melee execution still requires reach, forward aim and a clear path',()=>{
 for(const barrier of ['distance','behind','cover']){
  const {game,player,target}=scene();target.x=barrier==='distance'?700:barrier==='behind'?420:580;game.downUnit(target,player);
  player.aimX=1000;player.aimZ=380;game.random=()=>.99;
  // An authored wall isolates melee line-of-sight from occupiable field cover.
  if(barrier==='cover')game.covers=[{id:'wall',type:'wall',x:550,z:380,w:4,d:150,h:75}];
  assert.equal(game.melee(player),true);assert.equal(target.state,'wounded',barrier);assert.ok(target.hp>0);
 }
});
test('pause freezes bullets and bounded flight expires safely at the configured range',()=>{
 const {game,player,target}=scene('VAL');target.z=600;game.fire(player,{x:2400,z:380});const before=JSON.stringify(game.bullets);
 game.state.paused=true;game.updateBullets(1);assert.equal(JSON.stringify(game.bullets),before);
 game.state.paused=false;game.updateBullets(2);assert.equal(game.bullets.length,0);assert.ok(game.traces.every(t=>Number.isFinite(t.x1)&&Number.isFinite(t.z1)));
 game.restart();assert.deepEqual(game.bullets,[]);
});
test('victory removes remaining projectiles rather than suspending them over the celebration',()=>{
 const {game,player}=scene();game.fire(player,{x:2400,z:400});assert.ok(game.bullets.length);
 game.finish(0);game.tick(1/60,{});assert.equal(game.bullets.length,0);
});
test('fatal human attacks make one fifty percent choice, while wounded follow-up hits do not reroll',()=>{
 const {game,player,target}=scene();let dead=0,down=0;
 for(let i=0;i<2000;i++){
  target.hp=target.maxHp=100;target.state='idle';target.h=0;target.bleedTime=0;target.action=null;
  game.hit(target,1000,{attacker:player,kind:i%2?'bullet':'melee'});if(target.state==='death')dead++;else if(target.state==='wounded')down++;
 }
 assert.equal(dead+down,2000);assert.ok(dead>900&&dead<1100,`mortality ${dead}/2000`);
 target.hp=100;target.state='idle';let rolls=0;game.random=()=>{rolls++;return .75;};game.hit(target,1000,{attacker:player});
 for(let i=0;i<5;i++)game.hit(target,1000,{attacker:player});assert.equal(target.state,'wounded');assert.equal(rolls,1);
 const monster=game.spawnUnit(1,{kind:'monster'}),beforeMonster=rolls;game.hit(monster,10000,{attacker:player});assert.equal(monster.state,'death');assert.equal(rolls,beforeMonster,'monsters have no human mortality lottery');
});
test('a lethal five-pellet shell makes one fatal attack instead of prematurely triggering a low-health down',()=>{
 for(const roll of [.25,.75]){
  const {game,player,target}=scene('DoubleBarrel');target.x=700;target.hp=target.maxHp=90;game.random=()=>roll;
  game.fire(player,target);game.updateBullets(.3);assert.equal(target.state,roll<.5?'death':'wounded');
 }
});
test('friendly units overlap without displacement while enemies still separate',()=>{
 const {game,player,target}=scene();const ally=game.spawnUnit(0,{x:player.x,z:player.z,weapon:'AK'});const before={x:player.x,z:player.z};
 game.separateUnits();assert.deepEqual({x:player.x,z:player.z},before);assert.equal(ally.x,player.x);assert.equal(ally.z,player.z);
 target.x=player.x;target.z=player.z;game.separateUnits();assert.ok(Math.hypot(target.x-player.x,target.z-player.z)>1);
});
test('rear sandbags have 4500 durability, pass friendly rounds, and absorb opposing rounds',()=>{
 const game=new Game({mode:'Battle',map:1,playerTeam:-1,seed:42}),bag=game.covers.find(c=>c.rearDefense&&c.team===1&&c.type==='sandbag');game.covers=[bag];game.units=[];game.random=()=>.5;
 const attacker=game.spawnUnit(0,{x:bag.x-280,z:bag.z,weapon:'AK'}),defender=game.spawnUnit(1,{x:bag.x+180,z:bag.z,weapon:'AK'});attacker.cooldown=defender.cooldown=0;attacker.hp=attacker.maxHp=defender.hp=defender.maxHp=1000;
 assert.equal(bag.hp,4500);assert.equal(bag.maxHp,4500);game.fire(attacker,defender);game.updateBullets(.3);assert.ok(bag.hp<bag.maxHp);assert.equal(defender.hp,1000);
 const hp=bag.hp;game.fire(defender,attacker);game.updateBullets(.3);assert.equal(bag.hp,hp);assert.ok(attacker.hp<1000);
 assert.equal(game.blocksCoverFor(bag,1),false);assert.equal(game.blocksCoverFor(bag,0),true);
});
test('destroyed sandbags release occupants, clear routes, and stop blocking shots or infantry',()=>{
 const game=new Game({mode:'Battle',playerTeam:-1,seed:43}),bag=game.covers.find(c=>c.rearDefense&&c.team===1&&c.type==='sandbag');game.covers=[bag];game.units=[];
 const enemy=game.spawnUnit(0,{x:bag.x-150,z:bag.z,weapon:'AK'}),guard=game.spawnUnit(1,{x:bag.x+90,z:bag.z,weapon:'AK'});
 assert.equal(game.attachCover(guard,bag),true);guard.navPath=[{x:2400,z:500}];assert.equal(game.damageCover(bag,4500,enemy),4500);
 assert.equal(bag.hp,0);assert.ok(!game.covers.includes(bag));assert.equal(guard.covering,null);assert.deepEqual(guard.navPath,[]);
 for(let i=0;i<120;i++)game.move(enemy,1,0,1/60,true);assert.ok(enemy.x>bag.x+bag.w/2);
});
