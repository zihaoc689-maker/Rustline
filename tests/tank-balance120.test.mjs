import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {updateTank} from '../tank-support.js';
import {BULLET_SPEEDS} from '../ballistics.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function scene(){
 const g=new Game({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1201});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.events=[];g.effects=[];g.bullets=[];g.playerId=null;g.random=()=>.5;g.state.nextVehicle=[Infinity,Infinity];
 const tank=g.spawnUnit(0,{kind:'tank',x:500,z:570});g.control(tank);return {g,tank};
}
function target(g,x,z){const u=g.spawnUnit(1,{x,z});Object.assign(u,{hp:10000,maxHp:10000,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});return u;}
const fireAtInfantry=(g,gun,unit)=>g.fire(gun,infantryFiringPoint(g,gun,unit)??unit);

test('the tank main shell flies before delivering one stronger payload and reaches the enlarged blast edge',()=>{
 const calibration=scene(),calibrationTarget=target(calibration.g,1300,570);
 assert.ok(fireAtInfantry(calibration.g,calibration.tank.cannon,calibrationTarget));calibration.g.updateBullets(1);
 const contact=calibration.g.events.find(e=>e.type==='bulletImpact'&&e.targetId===calibrationTarget.id);
 assert.ok(contact,'a center-aimed shot hits the infantry silhouette');
 const {g,tank}=scene(),victim=target(g,1300,570),{x:burstX,z:burstZ}=contact;
 const splash=target(g,burstX,burstZ+200),edge=target(g,burstX,burstZ+260),outside=target(g,burstX,burstZ+261),ally=g.spawnUnit(0,{x:burstX,z:burstZ+180}),immune=target(g,burstX,burstZ+190);immune.invulnerable=true;
 const allyHp=ally.hp,hitCounts=new Map(),hit=g.hit.bind(g);g.hit=(u,...args)=>{hitCounts.set(u.id,(hitCounts.get(u.id)||0)+1);return hit(u,...args);};
 assert.equal(fireAtInfantry(g,tank.cannon,victim),true);const shell=g.bullets[0];assert.equal(shell.damage,860);assert.equal(shell.blastRadius,260);assert.equal(shell.speed,3375);assert.equal(shell.speed,BULLET_SPEEDS.AbramsCannon);assert.equal(victim.hp,10000);
 g.updateBullets(.1);assert.equal(victim.hp,10000);assert.ok(shell.distance>0);
 g.updateBullets(1);assert.equal(victim.hp,9140);near(splash.hp,10000-860*(1-200/260));near(edge.hp,10000-860*.2);assert.equal(outside.hp,10000);assert.equal(ally.hp,allyHp);assert.equal(immune.hp,10000);
 assert.ok(g.events.some(e=>e.type==='bulletImpact'&&e.targetId===victim.id));
 assert.equal(hitCounts.get(victim.id),1);assert.equal(hitCounts.get(splash.id),1);assert.equal(hitCounts.get(edge.id),1);assert.ok(splash.hp>victim.hp,'blast falloff remains active');
 assert.equal(g.effects.filter(e=>e.type==='cannonExplosion').length,1);assert.equal(g.effects.find(e=>e.type==='cannonExplosion').radius,260);assert.equal(g.bullets.length,0);
 g.updateBullets(2);assert.equal(victim.hp,9140);assert.equal(hitCounts.get(victim.id),1,'an expired shell cannot apply the enlarged damage twice');
});

test('the stronger coaxial round still hits only one enemy after real flight',()=>{
 const {g,tank}=scene(),victim=target(g,1300,582),nearby=target(g,1300,640);
 assert.equal(fireAtInfantry(g,tank.coax,victim),true);const round=g.bullets[0];assert.equal(round.damage,38);assert.equal(round.blastRadius,0);assert.equal(round.speed,3000);assert.equal(victim.hp,10000);
 g.updateBullets(.1);assert.equal(victim.hp,10000);g.updateBullets(.5);assert.equal(victim.hp,9962);assert.equal(nearby.hp,10000);assert.equal(g.effects.some(e=>e.type==='cannonExplosion'),false);
});

test('the main cannon cannot fire again before its three-second boundary',()=>{
 const {g,tank}=scene(),aim={x:1300,z:570};tank.coax.cooldown=Infinity;tank.remote.cooldown=Infinity;
 updateTank(g,tank,0,{fire:true,aim});assert.equal(tank.cannonShots,1);assert.equal(tank.cannon.cooldown,3);
 updateTank(g,tank,2.999,{fire:true,aim});assert.equal(tank.cannonShots,1);assert.equal(g.bullets.filter(b=>b.weapon==='AbramsCannon').length,1);
 updateTank(g,tank,.001001,{fire:true,aim});assert.equal(tank.cannonShots,2);assert.equal(tank.cannon.cooldown,3);
});

test('coaxial cooldown is one eighth of a second while the independent remote gun retains its damage with the faster roof cadence',()=>{
 const {g,tank}=scene(),aim={x:1300,z:570};tank.cannon.cooldown=Infinity;tank.remote.cooldown=Infinity;
 updateTank(g,tank,0,{fire:true,aim});assert.equal(tank.coaxShots,1);assert.equal(tank.coax.cooldown,.125);
 updateTank(g,tank,.124999,{fire:true,aim});assert.equal(tank.coaxShots,1);
 updateTank(g,tank,.000002,{fire:true,aim});assert.equal(tank.coaxShots,2);assert.equal(tank.coax.cooldown,.125);
 assert.deepEqual(WEAPONS.AbramsRemote.damage,[24,36]);assert.equal(WEAPONS.AbramsRemote.rate,12);assert.equal(WEAPONS.BradleyCannon.explosiveRadius,125);assert.equal(WEAPONS.BradleyCannon.rate,2);
});

test('fixed game ticks retain paired player triggers but each tank gun respects its slower independent cadence',()=>{
 const {g,tank}=scene(),victim=target(g,1600,570);victim.invulnerable=true;tank.remote.cooldown=Infinity;
 const fire={fire:true,aim:{x:victim.x,z:victim.z}};
 g.tick(1/60,fire);assert.equal(tank.cannonShots,1);assert.equal(tank.coaxShots,1);
 for(let i=0;i<179;i++)g.tick(1/60,fire);assert.equal(tank.cannonShots,1,'holding left fire cannot bypass the slower main cycle');assert.ok(tank.coaxShots>=22&&tank.coaxShots<=24);
 for(let i=0;i<3;i++)g.tick(1/60,fire);assert.equal(tank.cannonShots,2,'the nominal three-second cycle resolves within one fixed frame');
 const counts=[tank.cannonShots,tank.coaxShots];for(let i=0;i<30;i++)g.tick(1/60,{aim:fire.aim});assert.deepEqual([tank.cannonShots,tank.coaxShots],counts);
 near(tank.cannon.aimZ-tank.cannon.z,0);near(tank.coax.aimZ-tank.coax.z,0);
 assert.equal(WEAPONS.AbramsCannon.range,1800);assert.equal(WEAPONS.AbramsCoax.range,1350);assert.equal(WEAPONS.AbramsCannon.spread,.01458);assert.equal(WEAPONS.AbramsCoax.spread,.025);
});
