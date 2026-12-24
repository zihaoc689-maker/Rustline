import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {ABRAMS_PENETRATOR_RULES,ABRAMS_PENETRATOR_TRAIL,BULLET_SPEEDS} from '../ballistics.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {BRADLEY_RULES} from '../tactical-support.js';
import {groundVehicleHitVolumes} from '../ground-vehicle-collision.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
const z=620;

function scene(mode='Battle',faction='US',legacyFactions=false){
 const game=new Game({mode,map:1,seed:187,playerTeam:-1,playerFaction:faction,leftFaction:faction,rightFaction:'Europe'},{legacyFactions});
 Object.assign(game,{units:[],covers:[],supports:[],supplyStations:[],bullets:[],events:[],effects:[],traces:[]});
 game.random=()=>.5;
 const tank=game.spawnUnit(0,{kind:'tank',x:550,z});
 tank.deploymentComplete=true;
 tank.coax.cooldown=tank.remote.cooldown=Infinity;
 return {game,tank};
}

function fireMain(game,tank,target,input=true){
 tank.cannon.cooldown=0;
 game.state.time+=3;
 updateTank(game,tank,0,input?{fire:true,aim:target}:undefined);
 return game.bullets.at(-1);
}

function soldier(game,team,x,depth=z,options={}){
 const unit=game.spawnUnit(team,{...options,x,z:depth,weapon:'AK'});
 unit.hp=unit.maxHp=20000;
 return unit;
}

test('Abrams alternates three regular rounds and one penetrator in every mode and under both control types',()=>{
 for(const [mode,manual] of [['Battle',true],['ArmorConflict',false],['Monster',true]]){
  const {game,tank}=scene(mode);
  const target=game.spawnUnit(1,{kind:mode==='Monster'?'monster':manual?'human':'tank',x:1550,z});
  if(manual)game.takeControl(tank);
  for(let i=1;i<=8;i++){
   const special=i%ABRAMS_PENETRATOR_RULES.INTERVAL===0;
   const round=fireMain(game,tank,target,manual);
   assert.equal(round.weapon,'AbramsCannon');
   assert.equal(round.penetrating,special?true:undefined);
   assert.equal(round.damage,special?1548:860);
   assert.equal(round.speed,special?5062.5:BULLET_SPEEDS.AbramsCannon);
   assert.equal(round.blastRadius,special?0:WEAPONS.AbramsCannon.explosiveRadius);
   if(special){
    assert.equal(round.range,3600);
    assert.ok(round.range>round.aimDistance);
    assert.equal(round.tracerStyle,'abramsPenetrator');
   }
   const muzzle=game.effects.findLast(effect=>effect.type==='cannonMuzzle');
   assert.equal(muzzle.penetrating,special?true:undefined);
   assert.equal(tank.cannon.shotSequence,i);
   assert.equal(tank.cannonShots,i);
   updateTank(game,tank,0,manual?{fire:true,aim:target}:undefined);
   assert.equal(tank.cannon.shotSequence,i);
   assert.equal(game.bullets.length,i);
  }
  assert.equal(game.events.filter(event=>event.type==='shot'&&event.weapon==='AbramsCannon').length,8);
 }
});

test('T-90M, Leopard 2, and historical catalogs keep firing their own shells on round four',()=>{
 for(const [faction,legacy] of [['Russia',false],['Europe',false],['Normal',true]]){
  const {game,tank}=scene('Battle',faction,legacy);
  for(let shot=1;shot<=4;shot++){
   const round=fireMain(game,tank,{x:1550,z});
   assert.equal(round.penetrating,undefined);
   assert.ok(round.blastRadius>0);
  }
 }
});

test('one penetrator hits mixed troops and armor along its full flight and counts each contact once',()=>{
 const {game,tank}=scene();
 const first=soldier(game,1,900),friend=soldier(game,0,1000);
 const armor=game.spawnUnit(1,{kind:'tank',x:1350,z});
 armor.hp=armor.maxHp=20000;
 game.state.support.points[1]=160;
 assert.equal(game.requestSupport(1,'armor',{x:1500,z}).ok,true);
 const ifv=game.supports[0];
 Object.assign(ifv,{x:1660,z,hp:20000,maxHp:20000});
 const last=soldier(game,1,3660,z,{supportRole:'heavy'});
 const offAxis=soldier(game,1,1400,z+60);
 const downed=soldier(game,1,1850);
 game.downUnit(downed,tank);
 const bleedTime=downed.bleedTime;
 tank.cannon.shotSequence=3;
 const round=fireMain(game,tank,first);
 const outside=soldier(game,1,round.originX+round.range+60);
 game.random=()=>0;
 game.updateBullets(.02);
 assert.ok(game.bullets.includes(round));
 assert.equal(game.traces.length,0);
 assert.ok(round.distance>round.aimDistance);
 near(first.maxHp-first.hp,round.damage*.5);
 game.updateBullets(.001);
 near(first.maxHp-first.hp,round.damage*.5);
 game.updateBullets(.8);
 assert.equal(game.bullets.length,0);
 near(armor.maxHp-armor.hp,round.damage*1.5*TANK_RULES.BLAST_MULTIPLIER);
 near(ifv.maxHp-ifv.hp,round.damage*1.5*BRADLEY_RULES.BLAST_MULTIPLIER);
 near(last.maxHp-last.hp,round.damage*.5*.6);
 for(const u of [friend,offAxis,outside])assert.equal(u.hp,u.maxHp);
 assert.equal(downed.bleedTime,bleedTime);
 assert.deepEqual(round.hitUnitIds,[first.id,armor.id,ifv.id,last.id]);
 assert.deepEqual(game.events.filter(e=>e.type==='bulletImpact').map(e=>e.targetId),round.hitUnitIds);
 assert.equal(game.effects.filter(e=>e.type==='penetratorImpact').length,4);
 const audioHits=game.events.filter(e=>e.type==='penetratorImpact');
 assert.deepEqual(audioHits.map(e=>e.targetId),[armor.id,ifv.id]);
 for(const hit of audioHits){
  const target=hit.targetId===armor.id?armor:ifv;
  const volumes=groundVehicleHitVolumes(target);
  const onArmor=volumes.some(volume=>volume.contour.some((a,index)=>{
   const b=volume.contour[(index+1)%volume.contour.length],dx=b.x-a.x,dh=b.h-a.h;
   const length=dx*dx+dh*dh,projection=((hit.x-a.x)*dx+(hit.h-a.h)*dh)/length;
   return projection>=-1e-7&&projection<=1+1e-7&&Math.hypot(hit.x-a.x-projection*dx,hit.h-a.h-projection*dh)<1e-7;
  }));
  assert.ok(onArmor,'the thick round puts impact sparks on the true armor edge');
  near(hit.z,target.z);
  assert.ok(hit.armored&&Number.isFinite(hit.h));
  const sparks=game.effects.find(e=>e.type==='penetratorImpact'&&e.targetId===hit.targetId);
  assert.ok(sparks?.armored&&sparks.duration===.28);
 }
 assert.ok(!game.effects.some(e=>e.type==='cannonExplosion'||e.type==='armorRicochet'));
 assert.ok(!game.events.some(e=>e.type==='explosion'));
 const trace=game.traces.at(-1);
 assert.equal(game.traces.length,1);
 assert.equal(trace.projectile,round);
 assert.equal(trace.life,1.5);
 near(Math.hypot(trace.x1-trace.x0,trace.z1-trace.z0),ABRAMS_PENETRATOR_TRAIL.LENGTH);
 game.state.winner=0;
 game.step(1.45,{});
 assert.ok(game.traces.includes(trace)&&trace.life>0);
 game.step(.06,{});
 assert.ok(!game.traces.includes(trace));
});

test('the thicker penetrator clips its launch and sweeps enemies on either side of the shot',()=>{
 const {game,tank}=scene();
 const close=soldier(game,1,tank.x+155,z+15),far=soldier(game,1,1300,z-33);
 const miss=soldier(game,1,1500,z+39),ally=soldier(game,0,1040,z-33),downed=soldier(game,1,1070,z+33);
 game.downUnit(downed,tank);
 const bleedTime=downed.bleedTime,aim={x:2050,z};
 const ordinary=fireMain(game,tank,aim);
 assert.equal(ordinary.muzzleClipped,false);
 game.bullets.length=0;
 tank.cannon.shotSequence=3;
 const round=fireMain(game,tank,aim);
 assert.equal(round.muzzleClipped,true);
 assert.ok(round.originX<close.x&&round.originX<ordinary.originX);
 near(round.dx,1);
 near(round.dz,0);
 game.updateBullets(.8);
 assert.deepEqual(round.hitUnitIds,[close.id,far.id]);
 for(const u of [close,far])near(u.maxHp-u.hp,round.damage*.5);
 for(const u of [miss,ally])assert.equal(u.hp,u.maxHp);
 assert.equal(downed.bleedTime,bleedTime);
});

test('forcefields absorb the direct hit without stopping the Abrams penetrator',()=>{
 const {game,tank}=scene();
 const front=soldier(game,1,1100),rear=soldier(game,1,1450);
 front.forcefield={hp:60,maxHp:60};
 tank.cannon.shotSequence=3;
 const round=fireMain(game,tank,front);
 game.updateBullets(.4);
 assert.equal(front.forcefield.hp,0);
 assert.equal(front.hp,front.maxHp);
 assert.equal(rear.maxHp-rear.hp,round.damage*.5);
 assert.equal(game.events.filter(e=>e.type==='forcefieldBreak').length,1);
});

test('the special round ignores occupied crates and rear sandbags without damage or a cover roll, but stops at hard terrain',()=>{
 const {game,tank}=scene();
 const first=soldier(game,1,1020),between=soldier(game,1,1295),behind=soldier(game,1,1525);
 const crate={id:'crate',type:'crate',x:610,z,w:22,d:100,hp:1500,maxHp:1500};
 const occupant=soldier(game,1,646,z+60);
 occupant.covering={coverId:crate.id,x:occupant.x,z:occupant.z};occupant.crouched=true;
 const sandbag={id:'sandbag',type:'sandbag',team:1,rearDefense:true,x:1210,z,w:22,d:110,hp:1500,maxHp:1500};
 const wall={id:'wall',type:'wall',team:null,terrainSolid:true,x:1390,z,w:12,d:130,h:100};
 game.covers=[wall,sandbag,crate];
 assert.ok(game.blocksBulletFor(crate,tank.team)&&game.blocksBulletFor(sandbag,tank.team));
 const ordinary=fireMain(game,tank,behind);
 assert.ok(ordinary.muzzleClipped&&ordinary.originX<crate.x-crate.w/2);
 game.bullets.length=0;
 tank.cannon.shotSequence=3;
 const round=fireMain(game,tank,behind);
 assert.ok(!round.muzzleClipped&&round.originX>crate.x+crate.w/2);
 let coverRolls=0;
 game.random=()=>{coverRolls++;return 0;};
 game.updateBullets(.6);
 assert.equal(coverRolls,0);
 assert.equal(crate.hp,crate.maxHp);
 assert.equal(sandbag.hp,sandbag.maxHp);
 assert.equal(occupant.hp,occupant.maxHp);
 assert.equal(first.hp,first.maxHp-round.damage*.5);
 assert.equal(between.hp,between.maxHp-round.damage*.5);
 assert.equal(behind.hp,behind.maxHp);
 assert.equal(game.bullets.length,0);
 const contacts=game.events.filter(e=>e.type==='bulletImpact');
 assert.deepEqual(contacts.map(e=>e.targetId??e.coverId),[first.id,between.id,wall.id]);
 assert.equal(round.x,wall.x-wall.w/2);
});

test('autonomous Abrams spends its special round through cover on a vehicle lacking an ordinary firing lane',()=>{
 const {game,tank}=scene();
 const vehicle=game.spawnUnit(1,{kind:'tank',x:1550,z});
 const sandbag={id:'sandbag',type:'sandbag',team:1,rearDefense:true,x:950,z,w:25,d:110,hp:1500,maxHp:1500};
 game.covers=[sandbag];
 assert.ok(game.lineBlocked(tank,vehicle));
 tank.cannon.shotSequence=3;
 const round=fireMain(game,tank,vehicle,false);
 assert.ok(round?.penetrating);
 game.updateBullets(.5);
 assert.ok(vehicle.hp<vehicle.maxHp&&sandbag.hp===sandbag.maxHp);
});
