import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {BULLET_SPEEDS,ZBL_FRAGMENT_TRAIL} from '../ballistics.js';
import {Renderer} from '../renderer.js';
import {constrainedVehicleAim,PACIFIC_CANNON_SPRITES,VEHICLE_AIM_RULES} from '../vehicle-aim.js';
import {vehicleGunPose} from '../vehicle-art.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {burningArmorSpeedMultiplier,INCENDIARY_RULES,updateIncendiaryFire} from '../incendiary-support.js';
import {TANK_RULES} from '../tank-support.js';
import {VEHICLE_MOTION} from '../vehicle-motion.js';
import {groundVehicleHull} from '../ground-vehicle-collision.js';

function scene(seed=223){
 const game=new Game({mode:'ArmorConflict',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supportMissiles:[],supplyStations:[]});
 game.state.time=5;
 game.state.paused=false;
 game.state.support.points[0]=900;
 const position={x:1300,z:game.depth/2};
 assert.ok(game.requestSupport(0,'armor',position).ok);
 const vehicle=game.supports[0];
 Object.assign(vehicle,{...position,deploymentComplete:true,phase:'roaming'});
 assert.ok(game.takeControl(vehicle.id));
 return {game,vehicle};
}

function tick(game,dt,input){
 game.state.time+=dt;
 updateTacticalSupport(game,dt,input);
}

function splitCanister(game,vehicle){
 game.random=()=>.5;
 tick(game,.13,{fire:true,aim:{x:vehicle.x+1200,z:vehicle.z}});
 game.updateBullets(WEAPONS.ZBLCanister.burstDistance/BULLET_SPEEDS.ZBLCanister);
 return game.bullets[Math.floor(game.bullets.length/2)];
}

function unitOnPath(game,pellet,distance,team,options={}){
 const x=pellet.originX+pellet.dx*distance,z=pellet.originZ+pellet.dz*distance;
 const unit=game.spawnUnit(team,{x,z,...options});
 unit.hp=unit.maxHp=4000;
 return unit;
}

test('ZBL canister fires 25 percent faster over consecutive simulation ticks',()=>{
 const {game,vehicle}=scene(),aim={x:vehicle.x+900,z:vehicle.z},dt=1/60;
 const rate=WEAPONS.ZBLCanister.rate,interval=1/rate;
 assert.equal(rate,.9*1.25);
 for(let i=0;i<600;i++)tick(game,dt,{fire:true,aim});
 const shots=game.events.filter(event=>event.type==='shot'&&event.unitId===vehicle.cannon.id);
 assert.equal(shots.length,vehicle.cannonShots);
 assert.ok(shots.length>=11);
 assert.equal(vehicle.cannon.shotInterval,interval);
 assert.ok(Math.abs(shots.at(-1).time-shots[0].time-(shots.length-1)*interval)<=dt);
});

test('ZBL AI prefers reachable infantry to a closer marked tank and can fall back to armor or monsters',()=>{
 const {game,vehicle}=scene(),{x,z}=vehicle;
 game.spectate();
 vehicle.roamPlan={order:vehicle.order,path:[],replanAt:Infinity};
 const tank=game.spawnUnit(1,{kind:'tank',x:x+620,z});
 const infantry=game.spawnUnit(1,{x:x+930,z:z+125,supportRole:'heavy'});
 const observer=game.spawnUnit(0,{kind:'tank',x:x-200,z});
 observer.t90TeamFireMark={targetId:tank.id,until:game.time+8};
 tick(game,.13,{});
 assert.equal(vehicle.cannonTargetId,infantry.id);
 assert.equal(vehicle.cannonShots,1);

 game.covers=[{id:1,type:'wall',terrainSolid:true,x:x+750,z:z+100,w:100,d:110}];
 tick(game,.13,{});
 assert.equal(vehicle.cannonTargetId,tank.id);
 game.covers=[];
 infantry.x=x+1800;
 tick(game,.13,{});
 assert.equal(vehicle.cannonTargetId,tank.id);
 infantry.x=x+930;
 infantry.state='wounded';
 tick(game,.13,{});
 assert.equal(vehicle.cannonTargetId,tank.id);

 tank.state='death';
 const monster=game.spawnUnit(1,{kind:'monster',x:x+900,z});
 tick(game,.13,{});
 assert.equal(vehicle.cannonTargetId,monster.id);
});

test('ZBL launches one faster carrier and releases its 32-pellet fan after the flight segment',()=>{
 const {game,vehicle}=scene();
 assert.equal(vehicle.cannon.weapon,'ZBLCanister');
 assert.equal(vehicle.machineGun,undefined);
 assert.equal(vehicle.autocannons,undefined);
 const z=vehicle.z,aim={x:vehicle.x+1500,z};
 game.random=()=>.5;
 tick(game,.13,{fire:true,aim});
 delete game.random;
 assert.equal(vehicle.cannonShots,1);
 const [shell]=game.bullets,spec=WEAPONS.ZBLCanister;
 assert.equal(game.bullets.length,1);
 assert.ok(shell.canisterShell&&!shell.pellet);
 assert.equal(shell.canisterShell.burstDistance,spec.burstDistance);
 assert.equal(shell.speed,3900);
 assert.equal(spec.range,1250);
 assert.equal(spec.burstDistance,280);
 assert.equal(spec.coneHalfAngle,.25);
 const flight=spec.burstDistance/BULLET_SPEEDS.ZBLCanister;
 game.updateBullets(flight/2);
 assert.equal(game.bullets.length,1);
 assert.equal(game.bullets[0],shell);
 assert.ok(Math.abs(shell.distance-spec.burstDistance/2)<1e-8);
 game.updateBullets(flight/2);
 const pellets=[...game.bullets];
 assert.equal(pellets.length,spec.pelletCount);
 assert.ok(pellets.every(b=>b.pellet&&!b.canisterShell&&b.canisterFragment&&b.range===spec.range-spec.burstDistance&&b.speed===shell.speed&&b.blastRadius===0));
 assert.equal(new Set(pellets.map(b=>b.shotId)).size,1);
 assert.equal(new Set(pellets.map(b=>b.originX+','+b.originZ)).size,1);
 assert.ok(Math.abs(pellets[0].originX-shell.originX-spec.burstDistance)<1e-8);
 const [burst]=game.effects.filter(e=>e.type==='zblCanisterBurst');
 assert.equal(burst.halfAngle,spec.coneHalfAngle);
 assert.equal(burst.pelletOffsets.length,spec.pelletCount);
 assert.deepEqual(game.events.find(e=>e.type==='zblCanisterBurst').pelletOffsets,burst.pelletOffsets);
 const center=Math.atan2(shell.dz,shell.dx);
 for(const [index,pellet] of pellets.entries()){
  assert.ok(Math.abs(burst.pelletOffsets[index])<=spec.coneHalfAngle);
  assert.ok(Math.abs(Math.atan2(pellet.dz,pellet.dx)-center-burst.pelletOffsets[index])<1e-8);
 }
 const target=game.spawnUnit(1,{x:shell.originX+1080,z});
 target.hp=target.maxHp=4000;
 game.updateBullets(1);
 assert.ok(target.hp<4000);
 assert.equal(game.bullets.length,0);
 tick(game,2,{moveX:1});
 assert.equal(vehicle.mgShots,0);
 assert.equal(vehicle.missileShots+vehicle.entryMissileShots+game.supportMissiles.length,0);
});

test('ZBL pellet gaps are irregular and reproducible with the same match seed',()=>{
 const getPattern=seed=>{
  const {game,vehicle}=scene(seed),spec=WEAPONS.ZBLCanister;
  tick(game,.13,{fire:true,aim:{x:vehicle.x+1200,z:vehicle.z}});
  game.updateBullets(spec.burstDistance/BULLET_SPEEDS.ZBLCanister);
  return game.effects.find(e=>e.type==='zblCanisterBurst').pelletOffsets;
 };
 const offsets=getPattern(223),ordered=[...offsets].sort((a,b)=>a-b);
 const gaps=ordered.slice(1).map((angle,index)=>angle-ordered[index]);
 assert.equal(offsets.length,32);
 assert.ok(ordered[0]<-.18&&ordered.at(-1)>.18);
 assert.ok(Math.min(...gaps)<.005&&Math.max(...gaps)>.025);
 assert.deepEqual(offsets,getPattern(223));
 assert.notDeepEqual(offsets,getPattern(224));
});

test('ZBL shows a large split flash and long pellet trails that fade on impact',()=>{
 const {game,vehicle}=scene(),{burstDistance}=WEAPONS.ZBLCanister;
 game.random=()=>.5;
 tick(game,.13,{fire:true,aim:{x:vehicle.x+950,z:vehicle.z}});
 game.updateBullets(burstDistance/BULLET_SPEEDS.ZBLCanister+.06);
 const burst=game.effects.find(e=>e.type==='zblCanisterBurst');
 const pellet=game.bullets.find(b=>b.canisterFragment);
 assert.ok(burst&&pellet);
 const calls=[],ctx={globalAlpha:1,save(){},restore(){}};
 const renderer=Object.assign(Object.create(Renderer.prototype),{
  ctx,project:(x,z,h)=>({x,y:z*.68-h,scale:1}),
  line:(a,b,color,width)=>calls.push({kind:'line',a,b,color,width,opacity:ctx.globalAlpha}),
  rect:(x,y,w,h,color)=>calls.push({kind:'rect',w,h,color,opacity:ctx.globalAlpha}),
 });
 renderer.effect(burst);
 assert.ok(calls.some(call=>call.kind==='rect'&&call.w*call.h>=100&&call.opacity===1));
 assert.ok(calls.some(call=>call.kind==='line'&&call.width>=5));
 calls.length=0;
 renderer.bullet(pellet);
 const halo=calls.find(call=>call.kind==='line'&&call.width>=5);
 assert.ok(halo&&Math.abs(halo.b.x-halo.a.x-pellet.dx*ZBL_FRAGMENT_TRAIL.LENGTH)<1e-8);
 assert.ok(halo.a.x>=pellet.originX);
 game.updateBullets(1);
 const trace=game.traces.find(t=>t.projectile===pellet);
 assert.equal(trace.duration,ZBL_FRAGMENT_TRAIL.FADE_SECONDS);
 calls.length=0;
 renderer.trace({...trace,life:trace.duration/2});
 assert.ok(calls.some(call=>call.kind==='line'&&call.opacity===.5));
 assert.ok(calls.every(call=>call.kind!=='rect'));
});

test('ZBL opens early near directly reached enemies and solid cover without crossing it',()=>{
 for(const barrier of ['soldier','wall']){
  const {game,vehicle}=scene(),z=vehicle.z;
  game.random=()=>.5;
  const spec=WEAPONS.ZBLCanister,unit=game.spawnUnit(1,{x:vehicle.x+(barrier==='soldier'?360:440),z});
  unit.hp=unit.maxHp=4000;
  if(barrier==='wall')game.covers=[{id:9870,type:'wall',terrainSolid:true,team:-1,x:vehicle.x+330,z,w:15,d:275,h:22}];
  tick(game,.13,{fire:true,aim:{x:unit.x,z}});
  const [shell]=game.bullets;
  assert.ok(shell.canisterShell);
  game.updateBullets(.15);
  const bursts=game.effects.filter(e=>e.type==='zblCanisterBurst');
  assert.equal(bursts.length,1);
  assert.ok(bursts[0].x<shell.originX+spec.burstDistance);
  if(barrier==='wall'){
   assert.ok(bursts[0].x<game.covers[0].x-game.covers[0].w/2);
   assert.equal(unit.hp,4000);
   assert.equal(unit.burning,undefined);
   const sparks=game.effects.find(e=>e.type==='zblDragonImpact'&&e.surface==='wall'&&e.projectileId===shell.id);
   assert.ok(sparks&&sparks.x<game.covers[0].x&&shell.h>game.covers[0].h);
   assert.equal(sparks.h,game.covers[0].h);
  }else{
   assert.ok(unit.hp<3700);
   assert.ok(unit.burning);
  }
 }
});

test('a ZBL pellet stops at its second distinct infantry hit across updates',()=>{
 const {game,vehicle}=scene(),pellet=splitCanister(game,vehicle);
 game.bullets=[pellet];
 // Spawn them out of encounter order so sorting is exercised on a shared sweep.
 const farther=unitOnPath(game,pellet,215,1);
 const heavy=unitOnPath(game,pellet,147,1,{supportRole:'heavy'});
 const first=unitOnPath(game,pellet,82,1);
 const friendly=unitOnPath(game,pellet,35,0);
 const wounded=unitOnPath(game,pellet,55,1);
 wounded.state='wounded';
 game.updateBullets(80/pellet.speed);
 assert.ok(first.hp<4000);
 assert.equal(game.bullets[0],pellet);
 assert.equal(heavy.hp,4000);
 const firstHP=first.hp;
 game.updateBullets(180/pellet.speed);
 assert.equal(first.hp,firstHP);
 assert.equal(friendly.hp,4000);
 assert.equal(wounded.hp,4000);
 assert.ok(heavy.hp<4000);
 assert.equal(farther.hp,4000);
 assert.ok(first.burning&&heavy.burning);
 assert.ok([friendly,wounded,farther].every(unit=>unit.burning===undefined));
 assert.equal(game.bullets.length,0);
 assert.deepEqual(pellet.hitUnitIds,[first.id,heavy.id]);
 const landed=game.events.filter(e=>e.type==='bulletImpact');
 assert.deepEqual(landed.map(e=>e.targetId),[first.id,heavy.id]);
 const stopped=game.traces.find(trace=>trace.projectile===pellet);
 assert.ok(stopped.x1<heavy.x&&stopped.x1>first.x);
});

test('a ZBL pellet still stops on armor, solid terrain and blocking field cover',()=>{
 for(const obstacle of ['tank','wall','sandbag']){
  const {game,vehicle}=scene(),pellet=splitCanister(game,vehicle);
  game.bullets=[pellet];
  const first=unitOnPath(game,pellet,70,1);
  const farther=unitOnPath(game,pellet,330,1,{kind:'monster'});
  let armoredTarget;
  if(obstacle==='tank'){
   armoredTarget=unitOnPath(game,pellet,195,1,{kind:'tank'});
   // Put the outer hull at the blocker location and keep the first victim ahead of it.
   armoredTarget.x+=armoredTarget.x-groundVehicleHull(armoredTarget).minX;
  }
  else game.covers=[{id:817,type:obstacle,terrainSolid:obstacle==='wall',rearDefense:obstacle==='sandbag',team:1,
   x:pellet.originX+pellet.dx*195,z:pellet.originZ+pellet.dz*195,w:20,d:90,h:obstacle==='sandbag'?22:300,hp:4000,maxHp:4000}];
  game.updateBullets(.1);
  assert.ok(first.hp<4000,obstacle);
  assert.equal(farther.hp,4000,obstacle);
  assert.equal(game.bullets.length,0,obstacle);
  if(armoredTarget)assert.ok(armoredTarget.hp<4000);
  else{
   const surface=obstacle==='wall'?'wall':'cover';
   const sparks=game.effects.filter(e=>e.type==='zblDragonImpact'&&e.surface===surface);
   assert.equal(sparks.length,1);
   assert.equal(sparks[0].coverId,game.covers[0].id);
   assert.equal(sparks[0].shotId,pellet.shotId);
   assert.ok(sparks[0].life>0&&sparks[0].x>first.x&&sparks[0].x<farther.x);
   assert.equal(sparks[0].h,obstacle==='sandbag'?game.covers[0].h:pellet.h);
  }
 }
});

test('Dragon’s Breath refreshes one attached burn without stacking or resetting its damage tick',()=>{
 const {game,vehicle}=scene(),pellet=splitCanister(game,vehicle),rules=INCENDIARY_RULES;
 const target=unitOnPath(game,pellet,105,1),[first,second,followUp]=game.bullets;
 game.bullets=[first,second];
 game.updateBullets(.05);
 const burn=target.burning,firstHP=target.hp;
 assert.equal(game.incendiaryBurning.size,1);
 assert.equal(burn.duration,rules.INFANTRY_STICK_SECONDS);
 assert.equal(burn.supportVehicleId,vehicle.id);
 assert.equal(burn.team,0);
 assert.ok(firstHP<4000);
 const impact=game.effects.filter(e=>e.type==='zblDragonImpact'&&e.targetId===target.id);
 assert.equal(impact.length,1);
 assert.equal(impact[0].sourceId,vehicle.id);
 assert.equal(impact[0].shotId,first.shotId);
 updateIncendiaryFire(game,rules.TICK_SECONDS/2);
 assert.equal(target.hp,firstHP);

 game.bullets=[followUp];
 game.updateBullets(.05);
 assert.equal(target.burning,burn);
 assert.equal(burn.remaining,rules.INFANTRY_STICK_SECONDS);
 const refreshedHP=target.hp;
 updateIncendiaryFire(game,rules.TICK_SECONDS/2);
 assert.equal(refreshedHP-target.hp,rules.INFANTRY_STICK_DPS*rules.TICK_SECONDS);
 assert.equal(game.incendiaryZones.length,0);
 assert.ok(game.downUnit(target,{team:0}));
 target.hp=3;
 updateIncendiaryFire(game,rules.TICK_SECONDS);
 assert.equal(target.state,'death');
 assert.equal(target.burning,undefined);
 assert.ok(game.events.some(e=>e.type==='supportPoints'&&e.team===0&&e.targetId===target.id&&e.reason==='kill'));
});

test('blocked Dragon’s Breath only sparks, and penetrating armor damage applies the shared burn and slow',()=>{
 const {game,vehicle}=scene(),pellet=splitCanister(game,vehicle),rules=INCENDIARY_RULES;
 const target=unitOnPath(game,pellet,105,1,{kind:'tank'}),[first,second]=game.bullets;
 target.forcefield={hp:1};
 game.bullets=[first];
 game.updateBullets(.05);
 assert.equal(target.hp,4000);
 assert.equal(target.forcefield.hp,0);
 assert.equal(target.burning,undefined);
 assert.ok(game.effects.some(e=>e.type==='zblDragonImpact'&&e.targetId===target.id));
 game.bullets=[second];
 game.updateBullets(.05);
 assert.equal(target.burning.duration,rules.VEHICLE_STICK_SECONDS);
 assert.equal(burningArmorSpeedMultiplier(target),rules.VEHICLE_SPEED_MULTIPLIER);
 const remainingHP=target.hp;
 updateIncendiaryFire(game,rules.VEHICLE_STICK_SECONDS);
 const armorScale=TANK_RULES.BLAST_MULTIPLIER*.8;
 assert.ok(Math.abs(remainingHP-target.hp-rules.VEHICLE_STICK_DPS*rules.VEHICLE_STICK_SECONDS*armorScale)<1e-8);
 assert.equal(target.burning,undefined);
 assert.equal(burningArmorSpeedMultiplier(target),1);
});

test('one ZBL pellet counts monsters and infantry together and stops after two hits in one sweep',()=>{
 const {game,vehicle}=scene(),pellet=splitCanister(game,vehicle);
 const spec=WEAPONS.ZBLCanister;
 assert.deepEqual(spec.damage,[2304,2880].map(damage=>damage*1.5));
 assert.equal(spec.pelletTargetLimit,2);
 assert.equal(pellet.damage,Math.floor((spec.damage[0]+spec.damage[1]+1)/2)/spec.pelletCount);
 game.bullets=[pellet];
 const last=unitOnPath(game,pellet,240,1,{kind:'monster'});
 const middle=unitOnPath(game,pellet,157,1);
 const first=unitOnPath(game,pellet,72,1,{kind:'monster'});
 game.updateBullets(250/pellet.speed);
 assert.equal(first.hp,4000-pellet.damage);
 assert.equal(middle.hp,4000-pellet.damage);
 assert.equal(last.hp,4000);
 assert.equal(game.bullets.length,0);
 assert.deepEqual(pellet.hitUnitIds,[first.id,middle.id]);
});

test('a ZBL pellet applies the limit to overlapping contacts without hitting later cover',()=>{
 const {game,vehicle}=scene(),pellet=splitCanister(game,vehicle);
 game.bullets=[pellet];
 const targets=Array.from({length:3},()=>unitOnPath(game,pellet,150,1));
 const cover={id:817,type:'sandbag',rearDefense:true,team:1,
  x:pellet.originX+pellet.dx*220,z:pellet.originZ+pellet.dz*220,w:15,d:150,h:300,hp:4000,maxHp:4000};
 game.covers=[cover];
 game.updateBullets(.09);
 assert.deepEqual(targets.map(unit=>unit.hp),[4000-pellet.damage,4000-pellet.damage,4000]);
 assert.equal(cover.hp,4000);
 assert.deepEqual(pellet.hitUnitIds,targets.slice(0,2).map(unit=>unit.id));
 assert.equal(game.bullets.length,0);
});

test('one penetrating ZBL fan groups damage and awards kill credit once per victim',()=>{
 const {game,vehicle}=scene(),pellet=splitCanister(game,vehicle);
 const victims=[unitOnPath(game,pellet,85,1),unitOnPath(game,pellet,145,1)];
 for(const victim of victims)victim.hp=victim.maxHp=60;
 game.random=()=>.4;
 const hit=game.hit.bind(game),groups=[];
 game.hit=(unit,...args)=>{groups.push(unit.id);return hit(unit,...args);};
 const before=game.state.support.points[0];
 game.updateBullets(1);
 const awards=game.events.filter(e=>e.type==='supportPoints'&&victims.some(v=>v.id===e.targetId));
 assert.deepEqual(groups,victims.map(v=>v.id));
 assert.ok(victims.every(v=>v.state==='death'));
 assert.deepEqual(awards.map(e=>[e.targetId,e.reason]),victims.map(v=>[v.id,'kill']));
 assert.equal(game.state.support.points[0]-before,awards.reduce((sum,e)=>sum+e.amount,0));
});

test('ZBL tighter pitch is applied while mirroring either side',()=>{
 const {vehicle}=scene(),z=vehicle.z;
 Object.assign(vehicle.cannon,{x:vehicle.x,z});
 assert.deepEqual(VEHICLE_AIM_RULES.zbl,{UP:30,DOWN:15});
 assert.deepEqual(VEHICLE_AIM_RULES.bradley,{UP:45,DOWN:25});
 for(const facing of [-1,1]){
  const x=vehicle.x+500*facing;
  const high=constrainedVehicleAim(vehicle.cannon,{x,z:z-3000});
  const low=constrainedVehicleAim(vehicle.cannon,{x,z:z+3000});
  assert.ok(high.limited&&low.limited);
  assert.equal(high.facing,facing);
  assert.equal(low.facing,facing);
  assert.ok(Math.abs(high.elevationDegrees-30)<1e-8);
  assert.ok(Math.abs(low.elevationDegrees+15)<1e-8);
 }
});

test('ZBL moving in either direction fires backward from the fixed hull seat',()=>{
 const {origin,pivot,tip,turretRing,scale}=PACIFIC_CANNON_SPRITES.ZBL;
 for(const hullFacing of [-1,1]){
  const {game,vehicle}=scene();
  const turretFacing=-hullFacing,aim={x:vehicle.x+turretFacing*950,z:vehicle.z};
  tick(game,.13,{moveX:hullFacing,fire:true,aim});
  const [shell]=game.bullets;
  assert.equal(vehicle.direction,hullFacing);
  assert.equal(vehicle.cannon.hullFacing,hullFacing);
  assert.equal(vehicle.cannon.facing,turretFacing);
  assert.ok(shell?.canisterShell&&!shell.muzzleClipped);
  const ringX=vehicle.x+(origin[0]-turretRing[0])*scale*hullFacing;
  assert.ok(Math.abs(shell.tankBore.root.x-(ringX+(turretRing[0]-pivot[0])*scale*turretFacing))<1e-8);
  assert.ok(Math.abs(shell.originX-(ringX+(turretRing[0]-tip[0])*scale*turretFacing))<1e-8);
  const renderer={game,project:(x,z,h)=>({x,y:z*.68-h,scale:1})};
  assert.equal(vehicleGunPose(renderer,vehicle).worldMuzzle.x,shell.originX);
 }
});

test('ZBL expires cleanly if the carrier flies out of bounds before opening',()=>{
 const {game,vehicle}=scene(),z=vehicle.z;
 Object.assign(vehicle,{x:game.width-330,z});
 tick(game,.13,{fire:true,aim:{x:game.width+500,z}});
 assert.ok(game.bullets[0]?.canisterShell);
 game.updateBullets(.3);
 assert.equal(game.bullets.length,0);
 assert.equal(game.effects.filter(e=>e.type==='zblCanisterBurst').length,0);
});

test('ZBL emergency escape activates on a health crossing, lasts four seconds, and observes cooldown',()=>{
 const {game,vehicle}=scene();
 const step=()=>{const before=vehicle.x;tick(game,.1,{moveX:1});return vehicle.x-before;};
 const cruise=()=>{
  tick(game,VEHICLE_MOTION.ifv.accelerationSeconds,{moveX:1});
  return step();
 };
 const baseline=cruise();
 vehicle.hp=vehicle.maxHp*.349;
 step();
 const activation=game.time,boosted=cruise();
 assert.ok(Math.abs(boosted/baseline-1.15)<1e-8);
 assert.ok(Math.abs(vehicle.zblEscapeUntil-activation-4)<1e-8);
 assert.ok(Math.abs(vehicle.zblEscapeReadyAt-activation-25)<1e-8);
 game.state.time=activation+4;
 const plain=cruise();
 assert.ok(Math.abs(plain/baseline-1)<1e-8);
 vehicle.hp=vehicle.maxHp*.4;step();
 vehicle.hp=vehicle.maxHp*.34;
 assert.ok(Math.abs(step()/baseline-1)<1e-8);
 game.state.time=activation+25;
 vehicle.hp=vehicle.maxHp*.4;step();
 vehicle.hp=vehicle.maxHp*.34;
 assert.ok(Math.abs(cruise()/baseline-1.15)<1e-8);
});

test('ZBL waits for field repair and repairs faster with the higher cap only inside friendly smoke',()=>{
 const {game,vehicle}=scene();
 const reset=()=>{vehicle.hp=vehicle.maxHp*.8;vehicle.lastArmorDamageAt=game.time;};
 const smoke={x:vehicle.x,z:vehicle.z,radius:300,endsAt:200,kind:'pacific-smoke',team:0};
 reset();
 game.abramsSmokeZones=[smoke];
 tick(game,2.99,{});
 assert.ok(Math.abs(vehicle.hp-vehicle.maxHp*.8)<1e-8);
 tick(game,.51,{});
 assert.ok(Math.abs(vehicle.hp-vehicle.maxHp*.8-90)<1e-8);
 assert.ok(vehicle.zblSmokeRepairing);
 tick(game,4,{});
 assert.equal(vehicle.hp,vehicle.maxHp*.9);
 assert.equal(vehicle.zblSmokeRepairing,false);
 vehicle.hp=vehicle.maxHp*.82;
 Object.assign(smoke,{team:1});
 tick(game,.75,{});
 assert.equal(vehicle.hp,vehicle.maxHp*.82);
 assert.equal(vehicle.fieldRepairing,false);
});

test('ZBL begins field repair after three seconds without damage outside smoke',()=>{
 const {game,vehicle}=scene();
 const enemy={id:'repair-test-enemy',team:1,x:2100,z:vehicle.z};
 vehicle.hp=vehicle.maxHp*.60;
 game.hit(vehicle,100,{attacker:enemy,kind:'bullet'});
 const damaged=vehicle.hp;
 tick(game,2.99,{});
 assert.equal(vehicle.hp,damaged);
 tick(game,.02,{});
 assert.ok(vehicle.fieldRepairing&&Math.abs(vehicle.hp-damaged-1.2)<1e-8);
 game.hit(vehicle,100,{attacker:enemy,kind:'bullet'});
 const interrupted=vehicle.hp;
 assert.equal(vehicle.fieldRepairing,false);
 tick(game,2.99,{});
 assert.equal(vehicle.hp,interrupted);
 tick(game,.26,{});
 assert.ok(Math.abs(vehicle.hp-interrupted-30)<1e-8);
});
