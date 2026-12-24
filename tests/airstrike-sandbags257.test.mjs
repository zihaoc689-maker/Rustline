import assert from 'node:assert/strict';
import test from 'node:test';
import {A10_RULES} from '../air-support.js';
import {Game} from '../engine.js';
import {INCENDIARY_RULES,THERMOBARIC_RULES} from '../incendiary-support.js';
import {createMissileSupport,MISSILE_RULES} from '../missile-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {WZ10_RULES} from '../wz10-support.js';

const center={x:2050,z:750};
// Keep each drop in front of the rear defense even with the wider thermobaric wave.
const strikeAreas={areas:[center,{x:2900,z:560},{x:3200,z:1040}]};
const bag=(id,team,point=center)=>({id,team,...point,type:'sandbag',rearDefense:true,w:92,d:48,h:52,hp:4500,maxHp:4500});
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`${actual} != ${expected}`);

function field(faction){
 const game=new Game({mode:'Battle',playerTeam:-1,leftFaction:faction,rightFaction:'US',seed:257});
 Object.assign(game,{units:[],covers:[],events:[]});
 game.state.support.points[0]=3000;game.random=()=>.5;
 return game;
}

function call(game,kind,target){
 assert.ok(game.requestSupport(0,kind,target).ok);
 return game.supports.at(-1);
}

function advance(game,elapsed,step=elapsed){
 for(let time=0;time+1e-8<elapsed;){
  const dt=Math.min(step,elapsed-time);game.state.time+=dt;updateTacticalSupport(game,dt);time+=dt;
 }
}

test('a real A-10 cannon round damages an unoccupied enemy sandbag at its impact point',()=>{
 const game=field('US'),strike=call(game,'a10',center);
 advance(game,A10_RULES.WARNING_SECONDS);
 const shot=strike.projectiles[0],point={x:shot.targetX,z:shot.targetZ};
 const enemy=bag('enemy',1,point),friendly=bag('friendly',0,point);
 Object.assign(game,{covers:[enemy,friendly]});
 for(const plane of strike.planes){plane.cannonShots=A10_RULES.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A10_RULES.ROCKETS_PER_PLANE;}
 advance(game,shot.flightSeconds+.01);
 close(enemy.hp,4500-A10_RULES.CANNON_DAMAGE);
 close(friendly.hp,4500);
 assert.ok(game.events.some(event=>event.type==='bulletImpact'&&event.weapon==='A10_GAU8'&&event.coverId===enemy.id));
});

test('F-4E ignition and lingering fire both damage exposed enemy sandbags and spare allied cover',()=>{
 const game=field('US'),enemy=bag('enemy',1),friendly=bag('friendly',0);
 const building={...bag('stone',1),terrainSolid:true,indestructible:true};
 const outside=bag('outside',1,{x:center.x,z:center.z+INCENDIARY_RULES.RADIUS+25});
 game.covers=[enemy,friendly,building,outside];
 const firstPair={...center,x:center.x+INCENDIARY_RULES.BOMB_HALF_SPACING};
 const strike=call(game,'incendiary',{areas:[firstPair,...strikeAreas.areas.slice(1)]});
 advance(game,strike.areas[0].impactAt);
 close(enemy.hp,4500-INCENDIARY_RULES.IGNITION_INFANTRY_DAMAGE);
 advance(game,1,1/60);
 close(enemy.hp,4500-INCENDIARY_RULES.IGNITION_INFANTRY_DAMAGE-INCENDIARY_RULES.INFANTRY_GROUND_DPS);
 for(const cover of [friendly,building,outside])close(cover.hp,4500);
});

test('a Su-34 pressure wave reaches the edge of a sandbag and damages it once after the flash',()=>{
 const game=field('Russia'),rules=THERMOBARIC_RULES;
 const enemy=bag('enemy',1),friendly=bag('friendly',0),edge=bag('edge',1,{x:center.x+rules.RADIUS+20,z:center.z});
 game.covers=[enemy,friendly,edge];
 const strike=call(game,'incendiary',strikeAreas);
 advance(game,strike.areas[0].impactAt);
 close(enemy.hp,4500-rules.BURST_INFANTRY_DAMAGE);close(edge.hp,4500);
 advance(game,rules.WAVE_DELAY_SECONDS+rules.WAVE_SECONDS,1/60);
 close(enemy.hp,4500-rules.BURST_INFANTRY_DAMAGE-rules.WAVE_INFANTRY_DAMAGE);
 const edgeFalloff=1-(1-rules.EDGE_DAMAGE_MULTIPLIER)*(rules.RADIUS+20-edge.w/2)/rules.RADIUS;
 close(edge.hp,4500-rules.WAVE_INFANTRY_DAMAGE*edgeFalloff);
 close(friendly.hp,4500);
 assert.equal(game.events.filter(event=>event.type==='coverHit'&&event.coverId===edge.id).length,1);
});

test('Rafale and each WZ10 weapon damage enemy bags through actual launched payloads',()=>{
 for(const pattern of ['rafale','cannon','rocket','heavyMissile']){
  const european=pattern==='rafale',game=field(european?'Europe':'Pacific');
  const defender=game.spawnUnit(1,center);defender.hp=defender.maxHp=1e6;
  const options=european?center:{...center,width:1200,depth:650};
  const strike=call(game,'incendiary',options);
  let point=center;
  if(!european){
   for(const plane of strike.planes){
    if(pattern!=='cannon')plane.cannonSlot=WZ10_RULES.CANNON_ROUNDS;
    if(pattern!=='rocket')plane.rocketSlot=WZ10_RULES.ROCKETS;
    if(pattern!=='heavyMissile')plane.heavyMissileShots=WZ10_RULES.HEAVY_MISSILES;
   }
   const firstLaunch=pattern==='heavyMissile'?strike.departureAt:pattern==='rocket'?
    strike.fireStart+.38*WZ10_RULES.BURST_SECONDS/WZ10_RULES.ROCKETS_PER_BURST:strike.fireStart;
   advance(game,firstLaunch+.04,1/60);
   const shot=strike.projectiles.find(projectile=>projectile.kind===pattern);
   assert.ok(shot,`${pattern} was launched`);
   point={x:shot.targetX,z:shot.targetZ};
  }
  const enemy=bag('enemy',1,point),friendly=bag('friendly',0,point);
  game.covers=[enemy,friendly];
  advance(game,european?strike.life:1.6,1/60);
  assert.ok(enemy.hp<4500,`${pattern} damages the enemy sandbag`);
  close(friendly.hp,4500);
 }
});

test('a signal-tower sandbag is destructible by hostile air payloads and safe from allied air payloads',()=>{
 const game=new Game({mode:'Monster',playerFaction:'US',seed:257});
 game.units=[];
 const wall=game.covers.find(cover=>cover.towerBarricade);
 const point={x:wall.x,z:wall.z};
 game.state.support.points[0]=3000;call(game,'missile',point);
 advance(game,MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS);
 close(wall.hp,4500);
 wall.hp=100;
 game.supports.push(createMissileSupport(game,1,point,++game.id));
 advance(game,MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS);
 assert.equal(wall.hp,0);
 assert.equal(game.covers.includes(wall),false);
 assert.ok(game.events.some(event=>event.type==='coverDestroyed'&&event.coverId===wall.id));
});
