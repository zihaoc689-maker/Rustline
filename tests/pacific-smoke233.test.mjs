import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {PACIFIC_SUPPORT_RULES} from '../pacific-support.js';
import {pacificRetreatSmokeTarget,setAutomaticSupport,supportAccount,updateSupportCommander} from '../tactical-support.js';

function battlefield(mode='Battle',team=0){
 const game=new Game({mode,playerFaction:'Pacific',playerTeam:team,seed:233,
  leftFaction:team?'US':'Pacific',rightFaction:team?'Pacific':'US'});
 Object.assign(game,{units:[],supports:[],covers:[],vehicles:[],events:[]});
 game.state.paused=false;
 game.state.time=12;
 const owner=game.coalition?'Pacific':undefined,slot=supportAccount(game,team,owner).slot;
 game.state.support.points[slot]=450;
 for(const kind of ['missile','armor','tank','a10','incendiary','nuke','steelFlood'])setAutomaticSupport(game,team,kind,kind==='a10',owner);
 const at=x=>team?game.width-x:x;
 game.spawnUnit(1-team,{x:at(game.width*.78),z:game.depth/2});
 return {game,owner,slot,at};
}

test('auto smoke leads with armor withdrawal and follows the tank waypoints from either side',()=>{
 for(const team of [0,1]){
  const {game,owner,slot,at}=battlefield('Battle',team),z=game.depth*.35;
  const tank=game.spawnUnit(team,{kind:'tank',x:at(1800),z});
  tank.hp=tank.maxHp*.25;
  tank.repairRoute={phase:'withdraw',station:{x:at(300),z:z+90}};
  tank.navPath=[{x:at(1600),z:z+90},{x:at(900),z:z+90}];
  const soldier=game.spawnUnit(team,{x:at(1700),z:game.depth*.76});
  Object.assign(soldier,{tacticalState:'retreat',navGoal:{x:at(800),z:soldier.z},navPath:[{x:at(800),z:soldier.z}]});
  setAutomaticSupport(game,team,'missile',true,owner);
  updateSupportCommander(game);
  const call=game.events.find(event=>event.type==='supportAutoCall'),smoke=game.supports.find(s=>s.kind==='pacific-smoke');
  assert.equal(call?.reason,'retreatArmor');
  assert.equal(call.kind,'a10');
  assert.equal(game.vehicles.length,0,'ordinary rotating support yields to retreat cover');
  assert.equal(game.state.support.points[slot],270);
  const [a,b]=smoke.shells.map(shell=>shell.point);
  assert.ok(a.z>z&&a.z<z+90&&b.z===z+90);
  assert.ok((b.x-a.x)*(team?-1:1)<0);
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=PACIFIC_SUPPORT_RULES.SMOKE_MIN_SEPARATION);
  game.state.time+=8;
  updateSupportCommander(game);
  assert.equal(game.supports.filter(s=>s.kind==='pacific-smoke').length,1,'a withdrawal cannot bypass smoke cooldown');
 }
});

test('auto smoke covers retreating infantry while armor is returning or moving backward without a withdrawal',()=>{
 const {game,owner,at}=battlefield();
 const returning=game.spawnUnit(0,{kind:'tank',x:at(1250),z:game.depth*.27});
 Object.assign(returning,{repairRoute:{phase:'return'},movementDirection:-1});
 const adjusting=game.spawnUnit(0,{kind:'tank',x:at(1550),z:game.depth*.28});
 adjusting.movementDirection=-1;
 const soldier=game.spawnUnit(0,{x:at(1500),z:game.depth*.79});
 const goal={x:at(400),z:soldier.z};
 Object.assign(soldier,{tacticalState:'retreat',navGoal:goal,navPath:[goal]});
 const target=pacificRetreatSmokeTarget(game,0,owner);
 assert.equal(target?.reason,'retreatInfantry');
 assert.ok(target.areas.every(point=>point.z===soldier.z&&point.x<soldier.x));
 updateSupportCommander(game);
 assert.equal(game.events.find(e=>e.type==='supportAutoCall')?.reason,'retreatInfantry');
});

test('ordered IFV retreat uses its own route and idle or other factions retain their automatic smoke',()=>{
 const {game,owner,slot,at}=battlefield('Monster');
 const fellow=game.spawnUnit(0,{x:at(1700),z:game.depth*.65,ownerFaction:'Russia'});
 const friendly=game.spawnUnit(0,{x:at(1700),z:game.depth*.35,ownerFaction:owner});
 const goal={x:at(440),z:fellow.z};
 Object.assign(fellow,{tacticalState:'retreat',navGoal:goal,navPath:[goal]});
 friendly.tacticalState='advance';
 assert.equal(pacificRetreatSmokeTarget(game,0,owner),null);
 updateSupportCommander(game);
 assert.equal(game.state.support.points[slot],450);
 assert.equal(game.supports.length,0);
 assert.ok(game.requestSupport(0,'armor',{x:at(1500),z:friendly.z},owner).ok);
 const ifv=game.supports.find(s=>s.kind==='armor');
 const order={kind:'retreat',until:40};
 const rear={x:at(500),z:friendly.z+15};
 Object.assign(ifv,{x:at(1850),z:rear.z,deploymentComplete:true,order,roamPlan:{order,goal:rear,path:[rear]}});
 game.state.time+=3;
 updateSupportCommander(game);
 const call=game.events.find(e=>e.type==='supportAutoCall'),smoke=game.supports.find(s=>s.kind==='pacific-smoke');
 assert.equal(call?.reason,'retreatArmor');
 assert.equal(call.ownerFaction,owner);
 assert.ok(smoke.shells.every(s=>s.point.z===rear.z));
});
