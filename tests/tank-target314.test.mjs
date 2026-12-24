import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {TANK_RULES,updateTank} from '../tank-support.js';
import {BRADLEY_RULES} from '../tactical-support.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';
import {groundVehicleHull} from '../ground-vehicle-collision.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function scenario(faction){
 const g=new Game({mode:'ArmorConflict',map:10,leftFaction:faction,rightFaction:'Russia',playerTeam:0,seed:314});
 g.spectate();g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.events=[];g.effects=[];g.random=()=>.5;
 g.state.time=10;g.state.support.points.fill(9999);
 const z=g.depth/2,x=2750,tank=g.spawnUnit(0,{kind:'tank',x:1830,z});
 tank.deploymentComplete=true;tank.coax.cooldown=tank.remote.cooldown=Infinity;assert.ok(g.takeControl(tank));
 function target(kind,px=x,pz=z){
  let u;
  if(kind==='armor'){
   assert.ok(g.requestSupport(1,'armor',{x:px,z:pz}).ok);
   u=g.supports.at(-1);
  }else u=g.spawnUnit(1,{x:px,z:pz,kind:kind==='heavy'?'human':kind,...(kind==='heavy'?{supportRole:'heavy'}:{})});
  return Object.assign(u,{x:px,z:pz,hp:100000,maxHp:100000});
 }
 function shoot(v){
  const aim=v.kind==='human'?infantryFiringPoint(g,tank.cannon,v)??v:v;
  updateTank(g,tank,1,{fire:true,aim});
  assert.equal(g.bullets.length,1);
  const b=g.bullets[0];assert.equal(b.weapon,'AbramsCannon');
  assert.equal(b.damage,faction==='BrokenBanner'?774:860);
  g.updateBullets(1);
  const impact=g.events.find(e=>e.type==='bulletImpact'&&e.weapon===b.weapon);
  assert.equal(impact.targetId,v.id);
  return {impact,b};
 }
 return {g,target,shoot,x,z};
}

for(const faction of ['US','Russia','Europe','Pacific','BrokenBanner']){
 const armorFactor=1.5*(faction==='Russia'?1.3:1);
 test(faction+' main gun scales each direct target once and preserves existing armor, heavy protection and monster damage',()=>{
  for(const [kind,loss] of [['human',.5],['heavy',.5*.6],['monster',1],['tank',armorFactor*TANK_RULES.BLAST_MULTIPLIER],['armor',armorFactor*BRADLEY_RULES.BLAST_MULTIPLIER]]){
   const {shoot,target}=scenario(faction),victim=target(kind);
   const {b}=shoot(victim);
   near(victim.maxHp-victim.hp,b.damage*loss);
  }
 });
 test(faction+' main gun applies falloff and target modifiers independently within one blast',()=>{
  const {g,x,z,shoot,target}=scenario(faction);
  const victim=target('human'),armor=target('armor',x,z-135),soldier=target('human',x,z+110);
  const monster=target('monster',x+110,z+95),ally=g.spawnUnit(0,{x,z:z+98});
  const hp=ally.hp,hull=groundVehicleHull(armor),{impact,b}=shoot(victim);
  const d=Math.hypot(Math.max(0,hull.minX-impact.x,impact.x-hull.maxX),Math.max(0,hull.minZ-impact.z,impact.z-hull.maxZ));
  const falloff=range=>b.damage*Math.max(.2,1-range/b.blastRadius);
  const splash=u=>falloff(Math.hypot(u.x-impact.x,u.z-impact.z));
  near(victim.maxHp-victim.hp,b.damage*.5);
  near(soldier.maxHp-soldier.hp,splash(soldier)*.5);
  near(armor.maxHp-armor.hp,falloff(d)*armorFactor*BRADLEY_RULES.BLAST_MULTIPLIER);
  near(monster.maxHp-monster.hp,splash(monster));
  assert.equal(ally.hp,hp);
 });
}
