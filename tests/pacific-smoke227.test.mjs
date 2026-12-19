import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {PACIFIC_SUPPORT_RULES,pacificSmokeMovementMultiplier} from '../pacific-support.js';

test('Pacific smoke deploys two 500-unit clouds for 15 seconds and keeps nearby placements and single boost',()=>{
 const game=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:227});
 game.state.paused=false;
 game.state.support.points[0]=400;
 const x=game.width*.47,z=game.depth*.51;
 assert.ok(game.requestSupport(0,'a10',{areas:[{x,z},{x:x+265,z}]}).ok);
 for(let i=0;i<130;i++){
  game.state.time+=1/60;
  updateTacticalSupport(game,1/60);
 }
 const zones=game.abramsSmokeZones;
 assert.equal(zones.length,2);
 for(const zone of zones){
  assert.equal(zone.radius,500);
  assert.ok(Math.abs(zone.endsAt-zone.startedAt-15)<1e-9);
 }
 const point={x:x-451,z,h:0,team:0};
 const boost=PACIFIC_SUPPORT_RULES.SMOKE_MOVE_MULTIPLIER;
 assert.equal(pacificSmokeMovementMultiplier(game,point),boost);
 assert.equal(pacificSmokeMovementMultiplier(game,{...point,x:x-500.01}),1);
 assert.equal(pacificSmokeMovementMultiplier(game,{...point,team:1}),1);
 assert.equal(pacificSmokeMovementMultiplier(game,{...point,x:x+130}),boost);
 game.state.time=zones[0].endsAt-1/60;
 assert.equal(pacificSmokeMovementMultiplier(game,point),boost);
 game.state.time=zones[0].endsAt;
 assert.equal(pacificSmokeMovementMultiplier(game,point),1);
});
