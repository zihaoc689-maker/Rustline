import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {groundVehicleHitVolumes} from '../ground-vehicle-collision.js';
import {BRADLEY_RULES,MISSILE_RULES,supportAccount,updateTacticalSupport} from '../tactical-support.js';
import {updateTank} from '../tank-support.js';

function scene(team=1){
 const game=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1120});game.units=[];game.covers=[];game.vehicles=[];game.random=()=>.5;game.state.nextVehicle=[Infinity,Infinity];
 const shooter=game.spawnUnit(1-team,{x:500,z:570,weapon:'AK'}),rear=game.spawnUnit(team,{x:3600,z:100,weapon:'AK'});shooter.cooldown=0;shooter.grenades=0;shooter.medkits=0;rear.action={type:'hold',targetId:rear.id};rear.actionTime=Infinity;rear.cooldown=Infinity;
 game.state.support.points[team]=1000;assert.equal(game.requestSupport(team,'armor',{x:game.width/2,z:570}).ok,true);const car=game.supports[0];car.x=1100;car.cannon.cooldown=Infinity;
 return {game,shooter,rear,car};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);

test('the Bradley is a real 3240 HP target without consuming an infantry slot',()=>{
 const {game,car,shooter}=scene();assert.equal(car.hp,3240);assert.equal(car.maxHp,3240);assert.equal(car.vehicleKind,'bradley');assert.ok(!game.units.includes(car));assert.ok(game.combatants().includes(car));assert.equal(game.nearestEnemy(shooter),car);
 const units=game.units.map(u=>[u.x,u.z]);updateTacticalSupport(game,.1);assert.deepEqual(game.units.map(u=>[u.x,u.z]),units,'the vehicle does not push infantry');
});

test('all three support vehicles deploy with 20 percent more health in all modes',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster'])for(const [name,variant] of [['US','us'],['Russia','ru'],['Europe','eu']]){
  const game=new Game({mode,leftFaction:name,rightFaction:name,playerFaction:name,playerTeam:0,seed:213});
  const owner=game.coalition?name:undefined;
  const account=supportAccount(game,0,owner);
  game.state.support.points[account.slot]=200;
  const placement={x:game.width/2,z:game.depth/2};
  assert.equal(game.requestSupport(0,'armor',placement,owner).ok,true,mode+' '+name);
  const vehicles=game.supports.filter(v=>v.kind==='armor');
  assert.equal(vehicles.length,mode==='ArmorConflict'?2:1);
  for(const vehicle of vehicles){
   assert.equal(vehicle.supportFaction,variant);
   assert.equal(vehicle.maxHp,2700*1.2);
   assert.equal(vehicle.hp,vehicle.maxHp);
  }
 }
});

test('all supported IFV models take 40 percent bullet damage and 65 percent blast or burn damage',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster'])for(const faction of ['US','Russia','Europe']){
  const game=new Game({mode,leftFaction:faction,playerFaction:faction,playerTeam:0,seed:220});
  const owner=game.coalition?faction:undefined;
  game.state.support.points[supportAccount(game,0,owner).slot]=160;
  assert.ok(game.requestSupport(0,'armor',{x:game.width/2,z:game.depth/2},owner).ok);
  const vehicle=game.supports[0],attacker={team:1};
  for(const [kind,expected] of [['bullet',40],['blast',65],['burn',65]]){
   close(game.hit(vehicle,100,{attacker,kind}),expected);
  }
 }
});

test('ordinary rifle and PK projectiles need flight time and physically damage the Bradley',()=>{
 for(const weapon of ['AK','PK']){
  const {game,car,shooter}=scene();game.equip(shooter,weapon);shooter.cooldown=0;assert.equal(game.fire(shooter,car),true);const damage=game.bullets[0].damage,hp=car.hp;
  game.updateBullets(.5);close(car.hp,hp-damage*BRADLEY_RULES.BULLET_MULTIPLIER);assert.ok(game.events.some(e=>e.type==='bulletImpact'&&e.targetId===car.id));
 }
});

test('a long muzzle cannot teleport a round through a nearby armored hull',()=>{
 const {game,car,shooter}=scene();game.equip(shooter,'PK');shooter.cooldown=0;car.x=600;game.fire(shooter,car);assert.ok(game.bullets[0].x<car.x-car.radius);game.updateBullets(.02);assert.ok(car.hp<car.maxHp);
});

test('real grenade blasts damage both enemy and friendly Bradleys while bullets remain friendly-safe',()=>{
 for(const friendly of [false,true]){
  const {game,car,shooter,rear}=scene();const creator=friendly?rear:shooter;const hp=car.hp;
  game.grenades.push({id:++game.id,x:car.x,z:car.z,h:0,vx:0,vz:0,vh:0,team:creator.team,creator:creator.id,ttl:.001,bounces:0});game.updateGrenades(.01);close(car.hp,hp-85*BRADLEY_RULES.BLAST_MULTIPLIER);
  const before=car.hp;assert.equal(game.hit(car,100,{attacker:{team:car.team}}),0);assert.equal(car.hp,before);
 }
});

test('regional missile and tank shells include the vehicle in their real blast targets',()=>{
 const missile=scene();Object.assign(missile.car,{phase:'holding',stopRemaining:100});missile.game.state.support.points[0]=100;missile.game.requestSupport(0,'missile',{x:missile.car.x,z:missile.car.z});updateTacticalSupport(missile.game,MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS+.001);close(missile.car.hp,missile.car.maxHp-MISSILE_RULES.DAMAGE*2*.65);
 const {game,car}=scene(),tank=game.spawnUnit(0,{kind:'tank',x:500,z:570,targetX:500,targetZ:570});updateTank(game,tank,1/60);assert.ok(tank.cannonShots>0&&tank.remoteShots>0);const before=car.hp;game.updateBullets(.5);assert.ok(car.hp<before-200,'the large shell blast reaches armor');assert.ok(game.effects.some(e=>e.type==='cannonExplosion'));
});

test('infantry AI, tank sentries and opposing Bradleys can acquire an enemy vehicle',()=>{
 const {game,car,shooter}=scene();game.updateAI(shooter,.1);assert.equal(shooter.targetId,car.id);assert.ok(game.events.some(e=>e.type==='shot'&&e.unitId===shooter.id));
 const [hull]=groundVehicleHitVolumes(car),x=(hull.minX+hull.maxX)/2,z=(hull.minZ+hull.maxZ)/2;
 assert.equal(shooter.aimX,x);assert.equal(shooter.aimZ,z);
 const tank=game.spawnUnit(0,{kind:'tank',x:700,z:570,targetX:700,targetZ:570});updateTank(game,tank,.1);assert.equal(tank.remoteAimX,x);assert.equal(tank.remoteAimZ,z);
 game.state.support.points[0]=160;game.requestSupport(0,'armor',{x:1900,z:570});const ally=game.supports.find(s=>s.team===0&&s.kind==='armor');ally.x=650;updateTacticalSupport(game,.12);assert.equal(ally.cannonTargetId,car.id);assert.equal(ally.mgShots,0);
});

test('armor resists melee, bleed, knockback and infantry rescue without entering a wounded state',()=>{
 const {game,car,shooter}=scene();assert.equal(game.hit(car,100,{attacker:shooter,kind:'melee',knockback:1}),0);assert.equal(game.hit(car,100,{attacker:shooter,kind:'bleed'}),0);assert.equal(game.downUnit(car,shooter),false);assert.equal(game.beginHeal(shooter,car),false);
 close(game.hit(car,100,{attacker:shooter,knockback:1}),40);close(game.hit(car,100,{attacker:shooter,kind:'blast',knockback:1}),65);assert.equal(car.h,0);assert.notEqual(car.state,'wounded');
});

test('destroying a Bradley stops its cannon and movement, awards one kill, and expires only its wreck',()=>{
 const {game,car,shooter}=scene();car.hp=20;game.hit(car,100,{attacker:shooter});assert.equal(car.state,'death');assert.equal(car.hp,0);assert.equal(car.destroyed,true);assert.equal(car.movementDirection,0);assert.equal(game.state.support.points[0],100);assert.equal(game.events.filter(e=>e.type==='vehicleDestroyed').length,1);
 const position=car.x,shots=[car.cannonShots,car.mgShots];game.hit(car,99999,{attacker:shooter});game.killUnit(car,shooter);assert.equal(game.state.support.points[0],100);assert.equal(game.combatants().includes(car),false);
 updateTacticalSupport(game,BRADLEY_RULES.WRECK_SECONDS-.01);assert.equal(car.x,position);assert.deepEqual([car.cannonShots,car.mgShots],shots);assert.ok(game.supports.includes(car));updateTacticalSupport(game,.02);assert.ok(!game.supports.includes(car));
});

test('the longer field preserves forward speed, six-second stop and symmetric reverse without exit kill credit',()=>{
 for(const team of [0,1]){
  const {game,car}=scene(team);Object.assign(car,{persistentArmor:false,phase:'advancing',x:car.entryX});assert.equal(car.centerX,game.width/2);const trip=Math.abs(car.centerX-car.entryX)/BRADLEY_RULES.SPEED;close(car.travelSpeed,2960/12);car.life=trip*2+6;
  updateTacticalSupport(game,trip);close(car.x,game.width/2);assert.equal(car.phase,'holding');close(car.stopRemaining,6);const tracks=car.trackDistance;updateTacticalSupport(game,6);assert.equal(car.phase,'reversing');close(car.x,game.width/2);close(car.trackDistance,tracks);assert.equal(car.direction,team?-1:1);
  updateTacticalSupport(game,trip+.01);assert.equal(car.phase,'finished');close(car.x,car.entryX);assert.ok(!game.supports.includes(car));assert.equal(car.hp,car.maxHp);assert.equal(game.state.support.points[1-team],0);
 }
});
