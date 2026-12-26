import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {SUPPORT_RULES} from '../field-support.js';
import {updateTank} from '../tank-support.js';

function scene(mode='ArmorConflict'){
 const game=new Game({mode,map:1,playerFaction:'US',leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:196});
 Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[]});
 const spawn=(team,kind,x,z=680,faction=team===0?'US':'Russia')=>game.spawnUnit(team,{kind,x,z,faction,targetX:x,targetZ:z});
 const leader=spawn(0,'tank',1320),tank=spawn(0,'tank',1100),infantry=spawn(0,'human',1300,710);
 const enemy=spawn(1,'tank',2260);
 game.control(leader);
 game.random=()=>.5;
 return {game,spawn,leader,tank,infantry,enemy};
}

test('tank commanders can issue orders in all modes and only Armor Conflict counts responding tanks',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const {game,spawn,leader,tank,infantry,enemy}=scene(mode);
  const otherFaction=mode==='Monster'?spawn(0,'human',1290,720,'Europe'):null;
  const expectedTanks=mode==='ArmorConflict'?1:0;
  assert.equal(game.issueOrder(leader,'charge'),1+expectedTanks,mode);
  assert.equal(game.fieldSupport.lastOrder.tankCount,expectedTanks,mode);
  assert.equal(infantry.order.leaderId,leader.id,mode);
  assert.equal(tank.order?.kind,expectedTanks?'charge':undefined,mode);
  assert.equal(game.events.at(-1).tankCount,expectedTanks,mode);
  assert.equal(enemy.order,undefined);
  assert.ok(!otherFaction?.order&& !leader.order);
 }
});

test('Armor Conflict tanks charge, reverse and follow while the order stays active',()=>{
 const {game,spawn,leader,tank,infantry,enemy}=scene();
 const far=spawn(0,'tank',1950,850);
 game.state.time=1;
 assert.equal(game.issueOrder(leader,'charge'),3);
 const x=tank.x;
 updateTank(game,tank,.1);
 assert.ok(tank.x>x);
 const chargePosition=tank.order.tankPath.at(-1);
 assert.ok(chargePosition.x>x&&chargePosition.x<enemy.x,'the charge stops at a tactical position');
 assert.equal(tank.cannonShots,1,'the tank fires while following orders');

 game.state.time=2;
 const front=tank.x;
 assert.equal(game.issueOrder(infantry,'retreat'),2);
 updateTank(game,tank,.45);
 assert.ok(tank.x<front);
 assert.equal(tank.direction,1);
 assert.equal(tank.movementDirection,-1);

 game.state.time=3;
 assert.equal(game.issueOrder(leader,'follow'),2);
 assert.equal(far.order.kind,'retreat','a local follow must not cancel an order on a different front');
 assert.equal(far.order.leaderId,infantry.id);
 assert.equal(far.order.until,2+SUPPORT_RULES.ORDER_DURATION);
 assert.equal(tank.order.leaderId,leader.id);
 assert.equal(tank.order.until,3+SUPPORT_RULES.ORDER_DURATION);
 leader.x+=180;
 updateTank(game,tank,.1);
 assert.equal(tank.navGoal.x,leader.x-155);
 assert.equal(tank.navGoal.z,leader.z-90);
 game.state.time=tank.order.until;
 updateTank(game,tank,.1);
 assert.equal(tank.order,null);
});

test('active orders outrank automatic repair, control overrides orders, and expired orders release withdrawal',()=>{
 const {game,leader,tank}=scene();
 game.supplyStations=[{team:tank.team,x:200,z:tank.z}];
 tank.hp=tank.maxHp*.25;
 const front=tank.x;
 game.issueOrder(leader,'charge');
 updateTank(game,tank,.1);
 assert.ok(tank.x>front);
 assert.equal(tank.repairRoute,null);
 assert.equal(tank.order.kind,'charge');
 game.state.time=tank.order.until;
 updateTank(game,tank,.1);
 assert.equal(tank.order,null);
 assert.equal(tank.repairRoute.phase,'withdraw');
 game.issueOrder(leader,'charge');
 assert.equal(tank.order.kind,'charge');
 game.takeControl(tank);
 updateTank(game,tank,.1,{moveX:1,aim:{x:1800,z:tank.z}});
 assert.equal(tank.order,null);
 assert.equal(tank.repairRoute,null);
 game.spectate();
 assert.equal(tank.order,null);
});
