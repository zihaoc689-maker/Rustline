import {isBuilding} from '../scene-plan.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS,WORLD} from '../catalog.js';
import {LIVE_MAPS as MAPS} from '../battlefields.js';
import {createRearDefenses,baseAnchor,createSupplyStations} from '../fortifications.js';

const create=map=>new Game({map,mode:'Battle',leftFaction:'Normal',rightFaction:'Normal',playerTeam:-1,seed:8341});
const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2;
function gunFixture(team,sector=1,faction='Normal'){
 const game=new Game({map:1,mode:'Battle',leftFaction:'Normal',rightFaction:'Normal',playerTeam:-1,seed:8341},{legacyFactions:true});game.units=[];game.vehicles=[];game.covers=game.covers.filter(c=>c.rearDefense);
 const gun=game.covers.find(c=>c.type==='pk'&&c.team===team&&c.sector===sector);
 assert.ok(gun,'rear PK exists');
 const shooter=game.spawnUnit(team,{x:gun.mountX,z:gun.mountZ,weapon:'AK',faction});
 const target=game.spawnUnit(1-team,{x:gun.x+gun.facing*400,z:gun.z,weapon:'AK'});
 target.hp=target.maxHp=1000;target.cooldown=Infinity;shooter.cooldown=0;
 game.random=()=>.5;
 assert.equal(game.interact(shooter),true,'operator can mount from the rear position');
 assert.equal(shooter.mounted,gun,'nearest sector PK is selected');
 return {game,gun,shooter,target};
}

test('all eight maps deploy three evenly spaced rows of 12 staggered sandbags in front of fixed PKs',()=>{
 for(const map of MAPS){
  const game=create(map.id);
  assert.equal(game.rearDefenses.length,2);
  for(const team of [0,1]){
   const bags=game.covers.filter(c=>c.rearDefense&&c.type==='sandbag'&&c.team===team);
   const guns=game.covers.filter(c=>c.rearDefense&&c.type==='pk'&&c.team===team);
   assert.equal(bags.length,36);assert.equal(guns.length,3);assert.deepEqual(guns.map(g=>g.z),[172,380,588].map(z=>z*game.depth/WORLD.depth));assert.deepEqual(guns.map(g=>g.sector),[0,1,2]);
   assert.ok(guns.every(g=>g.ammo===240&&g.magSize===240));assert.equal(guns.find(g=>g.id===`pk${team}`).z,game.depth/2);
   const rear=baseAnchor(team,game.width,game.depth);
   const oldDepth=[1440,1600,1800,1320,1600,1680,1920,1760][map.id-1];
   for(const [layer,offset] of [230,128,26].entries()){
    const row=bags.filter(c=>c.defenseLayer===layer);
    const spacing=62*game.depth/WORLD.depth;
    assert.equal(row.length,12);
    assert.ok(row.slice(1).every((bag,index)=>Math.abs(bag.z-row[index].z-spacing)<1e-7),'the center interval matches every other interval');
    const first=(39+12*(layer-1))*game.depth/WORLD.depth;
    assert.ok(Math.abs(row[0].z-first)<1e-7,'adjacent rows are staggered');
    assert.ok(row.every(c=>c.x===rear.frontX+rear.facing*offset&&c.z-c.d/2>0&&c.z+c.d/2<game.depth));
    for(const bag of row)assert.deepEqual([bag.w,bag.d,bag.h,bag.hp,bag.maxHp],[92,48*oldDepth/760,52,4500,4500]);
   }
   assert.ok(guns.every(c=>bags.every(b=>(b.x-c.x)*c.facing>(b.w+c.w)/2)&&(c.mountX-c.x)*c.facing<0),'guns and operators stay behind every layer');
   assert.ok(guns.some(c=>c.id===`pk${team}`));assert.ok(bags.some(c=>c.id===`base${team}`));
  }
 }
});

test('rebuilding rear defenses is idempotent and preserves ordinary map cover',()=>{
 const game=create(3),mapIds=game.covers.filter(c=>!c.rearDefense).map(c=>c.id);
 createRearDefenses(game);createRearDefenses(game);
 assert.equal(game.covers.filter(c=>c.rearDefense).length,78);
 assert.equal(new Set(game.covers.map(c=>c.id)).size,game.covers.length);
 assert.deepEqual(game.covers.filter(c=>!c.rearDefense).map(c=>c.id),mapIds);
});

test('rear defenses clear fixed terrain and supply buildings on reinforcement and armored maps',()=>{
 const games=[...MAPS.map(map=>create(map.id)),new Game({mode:'ArmorConflict',playerTeam:-1,seed:8341})];
 for(const game of games){
  const structures=[...game.covers.filter(c=>!c.rearDefense),...game.supplyStations];
  const byId=new Map(game.covers.map(c=>[c.id,c]));
  for(const rear of game.rearDefenses){
   const bags=rear.segments.map(id=>byId.get(id)),guns=rear.guns.map(id=>byId.get(id));
   assert.equal(bags.length,36);
   assert.equal(guns.length,3);
   for(const bag of bags){
    const blocking=structures.find(c=>overlaps(bag,c));
    assert.equal(blocking,undefined,`${game.map.key} ${bag.id} overlaps ${blocking?.id??''}`);
    assert.ok(guns.every(g=>(bag.x-g.x)*rear.facing>(bag.w+g.w)/2));
   }
  }
 }
});

test('switching to Monster clears the prior monster-side structures and rebuilding stays idempotent',()=>{
 const game=create(1);
 game.config.mode='Monster';game.state.monsterTeam=0;game.state.humanTeam=1;
 createRearDefenses(game);createSupplyStations(game);createRearDefenses(game);createSupplyStations(game);
 assert.equal(game.covers.filter(c=>c.rearDefense).length,39);
 assert.ok(game.covers.filter(c=>c.rearDefense).every(c=>c.team===1));
 assert.deepEqual(game.supplyStations.map(c=>c.team),[1]);
 game.config.mode='Battle';createRearDefenses(game);createSupplyStations(game);
 assert.equal(game.covers.filter(c=>c.rearDefense).length,78);
 assert.deepEqual(game.supplyStations.map(c=>c.team),[0,1]);
});

test('historical Monster removes only monster-half usable sandbags while preserving authored terrain, crates and human cover',()=>{
 for(const playerTeam of [0,1])for(const map of MAPS){
  const game=new Game({map:map.id,mode:'Monster',playerTeam,seed:8341},{legacyFactions:true}),monster=game.state.monsterTeam;
  const monsterHalf=x=>monster===1?x>=game.width/2:x<=game.width/2;
  assert.ok(!game.covers.some(c=>monsterHalf(c.x)&&['sandbag','pk'].includes(c.type)),`${map.id}/${monster}: no monster-half sandbags or PK`);
  const expectedUsable=map.layout.covers.filter(c=>c.type!=='sandbag'||!monsterHalf(c.x));
  assert.equal(game.covers.filter(c=>!c.rearDefense&&!c.terrainSolid).length,expectedUsable.length,'only the requested neutral sandbags are removed');
  for(const authored of map.layout.covers){
   const cover=game.covers.find(c=>c.id===authored.id);
   if(authored.type==='sandbag'&&monsterHalf(authored.x))assert.equal(cover,undefined,'monster-half neutral sandbag removed');
   else {assert.ok(cover,`${map.key}: retained ${authored.id}`);assert.deepEqual([cover.x,cover.z,cover.w,cover.d,cover.h,cover.type],[authored.x,authored.z,authored.w,authored.d,authored.h,authored.type]);}
  }
  const terrain=game.covers.filter(c=>c.terrainSolid);assert.equal(terrain.length,map.layout.solids.length,'Monster keeps every fixed structure on both halves');
  for(const authored of map.layout.solids){
   const solid=terrain.find(c=>c.id===authored.id);assert.ok(solid,`${map.key}: fixed terrain retained ${authored.id}`);
   assert.deepEqual([solid.x,solid.z,solid.w,solid.d,solid.h],[authored.x,authored.z,authored.w,authored.d,authored.h]);
   assert.equal(solid.type,'terrain');assert.equal(solid.battlefieldKind,authored.kind);assert.equal(solid.indestructible,!isBuilding(solid));assert.equal(solid.blocksProjectiles,authored.blocksProjectiles);
  }
 }
});

test('reinforcement battle preserves authored usable cover and fixed terrain as separate physical map layers',()=>{
 for(const map of MAPS){
  const game=new Game({map:map.id,mode:'Battle',playerTeam:-1,seed:8341}),ordinary=game.covers.filter(c=>!c.rearDefense&&!c.terrainSolid),terrain=game.covers.filter(c=>c.terrainSolid);
  assert.equal(ordinary.length,map.layout.covers.length,`Battle/${map.id}: usable covers`);assert.equal(terrain.length,map.layout.solids.length,`Battle/${map.id}: fixed solids`);
  assert.equal(game.covers.filter(c=>!c.rearDefense).length,ordinary.length+terrain.length,'no map object is lost or misclassified');
  for(const authored of map.layout.covers){
   const cover=ordinary.find(c=>c.id===authored.id);assert.ok(cover);
   assert.deepEqual([cover.x,cover.z,cover.w,cover.d,cover.h,cover.type],[authored.x,authored.z,authored.w,authored.d,authored.h,authored.type]);
  }
  for(const authored of map.layout.solids){
   const solid=terrain.find(c=>c.id===authored.id);assert.ok(solid);
   assert.deepEqual([solid.x,solid.z,solid.w,solid.d,solid.h],[authored.x,authored.z,authored.w,authored.d,authored.h]);
   assert.equal(solid.type,'terrain');assert.equal(solid.battlefieldKind,authored.kind);assert.equal(solid.indestructible,!isBuilding(solid));assert.equal(solid.blocksProjectiles,authored.blocksProjectiles);
  }
 }
});

test('reinforcement convoys unload and passengers walk through their own even-depth center line',()=>{
 for(const map of MAPS)for(const team of [0,1]){
  const game=create(map.id),rear=baseAnchor(team,game.width,game.depth);
  const truck=game.dispatchVehicle(team,1),passenger=truck.cargo[0];
  for(let step=0;game.vehicles.includes(truck)&&step<1200;step++)game.updateVehicles(1/60);
  assert.ok(!game.vehicles.includes(truck)&&passenger.state==='idle',`${map.key}: convoy completes the round trip and unloads`);
  // updateVehicles runs in isolation here, so the passenger has yet to land.
  passenger.h=0;
  const destination={x:rear.frontX+rear.facing*330,z:game.depth/2};
  for(let step=0;(passenger.x-rear.frontX)*rear.facing<300&&step<480;step++)game.navigate(passenger,destination,1/60,true);
  assert.ok((passenger.x-rear.frontX)*rear.facing>=300,`${map.key}: friendly passengers advance from their side`);
 }
});

test('rear sandbags admit allies and stop enemies including across the center',()=>{
 for(const team of [0,1]){
  const game=create(1);game.units=[];game.covers=game.covers.filter(c=>c.rearDefense);
  const rear=baseAnchor(team,game.width,game.depth),back=rear.frontX-rear.facing*330,bagZ=game.covers.find(c=>c.team===team&&c.defenseSegment===13).z,u=game.spawnUnit(team,{x:back,z:bagZ,weapon:'AK'});
  for(let frame=0;frame<240;frame++)game.move(u,rear.facing,0,1/60,true);
  assert.ok((u.x-rear.frontX)*rear.facing>300,'allied infantry can cross its own sandbags');
  u.x=back;u.z=bagZ;u.team=1-team;
  for(let frame=0;frame<180;frame++)game.move(u,rear.facing,0,1/60,true);
  assert.ok((u.x-rear.frontX)*rear.facing<26,'enemy infantry is stopped by the rear sandbag row');
  u.x=back;u.z=game.depth/2;
  for(let frame=0;frame<240;frame++)game.move(u,rear.facing,0,1/60,true);
  assert.ok((u.x-rear.frontX)*rear.facing<300,'there is no wide center gap for enemy infantry');
 }
});

test('all six rear PKs fire real projectiles and damage the opposing side',()=>{
 for(const team of [0,1])for(const sector of [0,1,2]){
  const {game,gun,shooter,target}=gunFixture(team,sector),hp=target.hp,ammo=gun.ammo;
  assert.equal(game.lineBlocked(shooter,target),false,'own low chest wall does not stop mounted fire');
  assert.equal(game.fire(shooter,target),true);
  assert.equal(target.hp,hp,'damage waits for PK bullet travel');game.updateBullets(.3);
  assert.equal(gun.ammo,ammo-1);assert.ok(target.hp<hp,'real PK ray reaches the opposing target');
 }
});

test('fixed PK magazines start and reload at 240, or 480 with the Fascist passive',()=>{
 for(const faction of ['Normal','Fascist']){
  const {game,gun,shooter,target}=gunFixture(0,1,faction),capacity=faction==='Fascist'?480:240;
  assert.equal(gun.magSize,capacity);assert.equal(gun.ammo,capacity);game.control(shooter);
  shooter.invulnerable=true;shooter.cooldown=Infinity;target.action={type:'hold',targetId:target.id};target.actionTime=Infinity;
  assert.equal(game.requestReload(shooter),false,'full mounted magazine does not reload');
  gun.ammo=0;assert.equal(game.requestReload(shooter),true);
  const duration=shooter.reloadTime;for(let i=0;i<Math.ceil(duration*60)+2;i++)game.tick(1/60,{});
  assert.equal(gun.ammo,capacity);assert.equal(gun.magSize,capacity);assert.equal(shooter.reloadTime,0);
  gun.ammo=23;game.dismount(shooter);assert.equal(game.interact(shooter,gun),true);assert.equal(gun.ammo,23,'remounting a partial belt does not refill it');assert.equal(gun.magSize,capacity);
 }
});

test('changing PK operators applies the new faction capacity without refilling a partial belt',()=>{
 const {game,gun,shooter}=gunFixture(0);
 game.dismount(shooter);shooter.faction='Fascist';assert.equal(game.interact(shooter,gun),true);
 assert.equal(gun.magSize,480);assert.equal(gun.ammo,480,'full belt adapts to the operator passive');
 gun.ammo=47;game.dismount(shooter);shooter.faction='Normal';assert.equal(game.interact(shooter,gun),true);
 assert.equal(gun.magSize,240);assert.equal(gun.ammo,47);
});

test('a fixed PK keeps its doubled cadence across simulation ticks and leaves handheld fire unchanged',()=>{
 const {game,gun,shooter,target}=gunFixture(0);
 game.control(shooter);
 game.state.nextVehicle=[Infinity,Infinity];
 shooter.invulnerable=true;target.invulnerable=true;
 target.action={type:'hold',targetId:target.id};target.actionTime=Infinity;
 const rate=WEAPONS.PK.rate*2;
 for(let tick=0;tick<600;tick++)game.tick(1/60,{fire:true,aim:target});
 assert.ok(Math.abs((240-gun.ammo)-rate*10)<=1,'continuous fire averages 11.4 rounds per second');
 assert.equal(shooter.shotInterval,1/rate);

 game.dismount(shooter);
 game.equip(shooter,'PK');
 assert.equal(shooter.magSize,120);
 shooter.cooldown=0;
 assert.equal(game.fire(shooter,target),true);
 assert.equal(shooter.shotInterval,1/WEAPONS.PK.rate);
});

test('PK breastwork clearance does not bypass a separate obstacle',()=>{
 for(const team of [0,1]){
  const {game,gun,shooter,target}=gunFixture(team),hp=target.hp;
  const c={id:'separate-crate',x:gun.x+gun.facing*180,z:gun.z,w:50,d:60,h:75,type:'crate'};game.covers.push(c);
  const observer=game.spawnUnit(team,{x:c.x-c.w/2-23,z:c.z+24,weapon:'AK'});assert.equal(game.attachCover(observer,c),true,'another soldier makes the separate crate solid');
  assert.equal(game.lineBlocked(shooter,target),true);game.fire(shooter,target);
  game.updateBullets(.3);
  assert.equal(target.hp,hp,'separate crates still intercept PK fire');
 }
});

test('ordinary friendly rifle fire crosses its rear line while opposing fire hits the real sandbag',()=>{
 for(const team of [0,1]){
  const {game,shooter,target}=gunFixture(team);
  const targetHp=target.hp;game.dismount(shooter);shooter.cooldown=0;
  shooter.z=target.z=game.covers.find(c=>c.team===team&&c.defenseSegment===1).z;
  game.fire(shooter,target);game.updateBullets(.3);assert.ok(target.hp<targetHp,'ordinary friendly rounds pass their own sandbags');
  target.cooldown=0;const defenderHp=shooter.hp;
  game.fire(target,shooter);game.updateBullets(.3);assert.equal(shooter.hp,defenderHp,'the sandbag stops the opposing round');
 }
});

test('each layer independently absorbs enemy fire after the outer layer falls',()=>{
 for(const team of [0,1]){
  const game=create(1),rear=baseAnchor(team,game.width,game.depth);
  game.units=[];
  game.covers=game.covers.filter(c=>c.team===team&&c.rearDefense&&c.type==='sandbag');
  const aligned=game.covers.filter(c=>c.defenseSegment%12===1);
  const z=aligned[1].z;
  const attacker=game.spawnUnit(1-team,{x:rear.frontX+rear.facing*430,z,weapon:'AK'});
  const defender=game.spawnUnit(team,{x:rear.frontX-rear.facing*145,z,weapon:'AK'});
  defender.hp=defender.maxHp=1000;
  game.random=()=>.5;
  for(const bag of aligned){
   attacker.cooldown=0;
   assert.equal(game.fire(attacker,defender),true);
   game.updateBullets(.4);
   assert.ok(bag.hp<bag.maxHp,`opposing round hits layer ${bag.defenseLayer+1}`);
   assert.equal(defender.hp,1000);
   game.damageCover(bag,bag.hp,attacker);
  }
  attacker.cooldown=0;
  assert.equal(game.fire(attacker,defender),true);
  game.updateBullets(.4);
  assert.ok(defender.hp<1000,'line is breached only after all layers are destroyed');
 }
});
