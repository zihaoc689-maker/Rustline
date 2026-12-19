import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';

function scene(){
 const game=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1247});
 game.state.nextVehicle=[Infinity,Infinity];
 game.units=[];game.covers=[];game.vehicles=[];game.playerId=null;
 const player=game.spawnUnit(0,{x:500,z:380,weapon:'M240'});game.control(player);player.cooldown=0;
 const enemy=game.spawnUnit(1,{x:2000,z:380,weapon:'AK'});enemy.cooldown=Infinity;enemy.grenades=0;enemy.medkits=0;enemy.invulnerable=true;
 return {game,player,enemy};
}
function tick(game,n,input={}){for(let i=0;i<n;i++)game.tick(1/60,input);}
const wall=()=>({id:'support-wall',x:600,z:380,w:100,d:80,h:75,type:'sandbag'});

test('F attaches to nearby cover, two seats are enforced, and moving releases the seat',()=>{
 const {game,player}=scene(),c=wall();game.covers=[c];player.x=520;
 assert.equal(game.interact(player),true);assert.equal(player.covering.coverId,c.id);
 const ally=game.spawnUnit(0,{x:525,z:400,weapon:'AK'}),third=game.spawnUnit(0,{x:525,z:350,weapon:'AK'});
 assert.equal(game.attachCover(ally,c),true);assert.equal(game.attachCover(third,c),false);
 assert.notEqual(player.covering.slot,ally.covering.slot);
 game.move(player,-1,0,1/60);assert.equal(player.covering,null);
 assert.equal(game.attachCover(third,c),true);
 game.hit(third,1000,{kind:'bullet'});assert.equal(third.covering,null,'downed occupant releases its cover seat');
});

test('a supported rifle can fire past its own cover while other obstacles still stop the ray',()=>{
 const {game,player,enemy}=scene(),c=wall();game.covers=[c];player.x=520;enemy.x=900;enemy.invulnerable=false;enemy.hp=enemy.maxHp=1000;game.random=()=>.5;
 assert.equal(game.attachCover(player,c),true);const before=enemy.hp;
 assert.equal(game.lineBlocked(player,enemy),false);assert.equal(game.fire(player,enemy),true);assert.equal(enemy.hp,before);game.updateBullets(.3);assert.ok(enemy.hp<before);
 const other={id:'other-cover',x:750,z:380,w:50,d:90,h:75,type:'crate'};game.covers.push(other);player.cooldown=0;
 const observer=game.spawnUnit(0,{x:702,z:404,weapon:'AK'});assert.equal(game.attachCover(observer,other),true);
 const hp=enemy.hp;assert.equal(game.lineBlocked(player,enemy),true);game.fire(player,enemy);game.updateBullets(.3);assert.equal(enemy.hp,hp);
 game.releaseCover(player);game.covers.pop();assert.equal(game.lineBlocked(player,enemy),false,'the last user leaving makes the original field cover transparent');
 observer.x=520;observer.z=404;game.releaseCover(observer);assert.equal(game.attachCover(observer,c),true);assert.equal(game.lineBlocked(player,enemy),true,'a different soldier reactivates the sandbag for normal rifle fire');
});

test('F selects the closest PK and releasing a cover seat does not consume another seat',()=>{
 const {game,player}=scene();player.x=500;
 const make=(id,z)=>({id,type:'pk',team:0,x:530,z,w:40,d:40,h:75,owner:null,ammo:30,magSize:30,mountX:495,mountZ:z});
 const distant=make('far-pk',455),near=make('near-pk',380);game.covers=[distant,near];
 assert.equal(game.interact(player),true);assert.equal(player.mounted,near);
 assert.equal(game.interact(player),true);assert.equal(player.mounted,null);assert.equal(near.owner,null);
});

test('walking backward preserves the body and muzzle facing and still fires at the cursor',()=>{
 const {game,player,enemy}=scene();enemy.x=850;enemy.invulnerable=false;enemy.hp=enemy.maxHp=1000;game.random=()=>.5;
 const initial=player.x,hp=enemy.hp;
 tick(game,30,{moveX:-1,fire:true,aim:{x:900,z:380}});
 assert.ok(player.x<initial-20);assert.equal(player.facing,1);assert.equal(player.aimX,900);assert.equal(player.aimZ,380);assert.ok(enemy.hp<hp);
 assert.ok(game.traces.every(t=>t.unitId===player.id));
});

test('the surviving half of normal and shield fatal impacts enters wounded, then bleeds out',()=>{
 for(const weapon of ['AK','RiotSMG']){
  const {game,player,enemy}=scene();game.equip(player,weapon);enemy.invulnerable=false;
  game.random=()=>.75;
  game.hit(player,10000,{attacker:enemy,kind:'bullet',knockback:1});
  assert.equal(player.state,'wounded');assert.equal(player.hp,1);assert.equal(player.h,0);assert.equal(player.bleedTime,18.75);assert.equal(game.state.kills[1],0);
  tick(game,18*60);assert.equal(player.state,'wounded');
  tick(game,60);assert.equal(player.state,'death');assert.equal(player.hp,0);assert.equal(game.state.kills[1],1);
 }
});

test('being hit while down cannot instantly kill, and medical rescue restores normal state',()=>{
 const {game,player,enemy}=scene();player.x=500;enemy.x=2300;
 const patient=game.spawnUnit(0,{x:535,z:380,weapon:'AK'});patient.cooldown=Infinity;
 game.random=()=>.75;
 game.hit(patient,10000,{attacker:enemy,kind:'blast',knockback:1});game.hit(patient,10000,{attacker:enemy,kind:'bullet'});
 assert.equal(patient.state,'wounded');assert.ok(patient.hp>0);assert.ok(patient.bleedTime>=3);
 assert.equal(game.beginHeal(player,patient),true);tick(game,150);
 assert.notEqual(patient.state,'wounded');assert.equal(patient.hp,patient.maxHp);assert.equal(patient.downTime,0);
});

test('monsters always die immediately and Q is reserved for orders while H heals',()=>{
 const {game,player}=scene();const monster=game.spawnUnit(1,{x:2000,z:600,kind:'monster'});
 game.hit(monster,10000,{attacker:player,kind:'bullet'});assert.equal(monster.state,'death');
 assert.equal(game.inputState({keys:new Set(['KeyQ'])}).heal,false);
 assert.equal(game.inputState({keys:new Set(['KeyH'])}).heal,true);
});


test('wide map cover can be used from its edge rather than only near its center',()=>{
 const {game,player}=scene();const c={id:'wide-wall',x:700,z:380,w:240,d:80,h:75,type:'sandbag'};game.covers=[c];player.x=557;
 assert.ok(Math.hypot(player.x-c.x,player.z-c.z)>140);assert.equal(game.interact(player),true);assert.equal(player.covering.coverId,c.id);
});


test('navigation escapes a collision edge inside the safety margin without crossing solid cover',()=>{
 for(const destination of [{x:330,z:380},{x:600,z:190}]){
  // A static wall exercises the tight navigation clearance independently.
  const {game,player}=scene();const c={id:'edge-crate',x:720,z:240,w:170,d:80,h:75,type:'wall'};game.covers=[c];
  player.x=801.373;player.z=298;
  assert.ok(game.route(player,destination).length>0,'a soldier touching the crate still has an outward route');
  const initial=Math.hypot(player.x-destination.x,player.z-destination.z);
  for(let i=0;i<240;i++){
   game.state.time+=1/60;game.navigate(player,destination,1/60,true);
   assert.ok(!(Math.abs(player.x-c.x)<c.w/2+player.radius-.01&&Math.abs(player.z-c.z)<c.d/2+player.radius-.01),'outward escape never crosses the collision box');
  }
  assert.ok(Math.hypot(player.x-destination.x,player.z-destination.z)<15,`route closes ${initial} units and reaches the goal`);
 }
});
