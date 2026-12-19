import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';

function crowdedBattle(){
 const game=new Game({mode:'Battle',map:1,leftFaction:'US',rightFaction:'Pacific',playerTeam:-1,seed:261});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],events:[],effects:[],bullets:[],traces:[]});
 game.random=()=>.5;
 for(let i=0;i<100;i++)game.spawnUnit(i%2,{x:2600+i%6*50,z:410+Math.floor(i/6)*50,weapon:'AK'});
 const shooter=game.spawnUnit(0,{x:1200,z:180,weapon:'AK'});
 return {game,shooter};
}

function fireVolley(game,shooter){
 for(let i=0;i<16;i++){
  shooter.cooldown=0;
  assert.ok(game.fire(shooter,{x:1900,z:180}));
 }
}

test('a crowded shot preserves combatant order for tied contacts in different grid cells',()=>{
 const {game,shooter}=crowdedBattle();
 // The first combatant is in a later depth cell than the second, but both are equally far along the shot.
 const first=game.spawnUnit(1,{kind:'monster',x:1390,z:181});
 const second=game.spawnUnit(1,{kind:'monster',x:1390,z:179});
 first.hp=first.maxHp=100000;
 fireVolley(game,shooter);
 game.updateBullets(.1);
 const ids=game.events.filter(e=>e.type==='bulletImpact').map(e=>e.targetId);
 assert.deepEqual(ids,Array(16).fill(first.id));
 assert.equal(second.hp,second.maxHp);
});

test('a crowded shot uses the new position of units crossing grid cells between flight steps',()=>{
 const {game,shooter}=crowdedBattle();
 const target=game.spawnUnit(1,{x:1540,z:460,weapon:'AK'});
 target.hp=target.maxHp=100000;
 fireVolley(game,shooter);
 game.updateBullets(.03);
 assert.equal(game.bullets.length,16);
 target.z=180;
 game.updateBullets(.13);
 assert.equal(game.bullets.length,0);
 const ids=game.events.filter(e=>e.type==='bulletImpact').map(e=>e.targetId);
 assert.deepEqual(ids,Array(16).fill(target.id));
});
