import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';

function fixture(mode='ArmorConflict'){
 const game=new Game({mode,leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:216});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
 game.state.paused=false;
 game.updateAI=()=>{};
 game.updateMode=()=>{};
 const infantry=game.spawnUnit(0,{x:650,z:game.depth/2});
 const enemy=game.spawnUnit(1,{x:game.width-550,z:game.depth/2});
 const goal={x:game.width/2,z:game.depth/2};
 game.control(infantry);
 game.state.support.points[0]=160;
 assert.equal(game.requestSupport(0,'armor',goal).ok,true);
 const [vehicle,mate]=game.supports;
 return {game,infantry,enemy,vehicle,mate};
}

function step(game,seconds,input={}){
 for(let i=0;i<Math.ceil(seconds*60);i++)game.step(1/60,input);
}

function waitForEntry(game,vehicle){
 for(let i=0;i<150&&!vehicle.deploymentComplete;i++)game.step(1/60,{});
 assert.ok(vehicle.deploymentComplete);
}

test('selectable armor uses real draw bounds and the gun sight extends from its painted muzzle',()=>{
 const {game,vehicle}=fixture();
 const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
 const canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const renderer=new Renderer(canvas,game,{frames:{},atlas:{}});
 renderer.armoredVehicle(vehicle);
 assert.equal(renderer.boxes.length,0);
 waitForEntry(game,vehicle);
 const art=renderer.armoredVehicle(vehicle),{x,y,w,h}=art.visualBounds;
 assert.equal(renderer.pickUnit(x+w/2,y+h/2),vehicle);
 assert.ok(game.takeControl(vehicle.id));
 assert.equal(renderer.pickUnit(x+w/2,y+h/2,{enemiesOnly:true}),null);
 renderer.pointer={x:renderer.width/2,y:renderer.height/2};
 const sight=renderer.aimIndicator();
 assert.equal(sight.reticleStyle,'cannon');
 assert.equal(sight.lines.length,1);
 const line=sight.lines[0];
 assert.equal(line.weapon,'BradleyCannon');
 assert.deepEqual(line.screenFrom,{x:art.visibleCannonTip.x,y:art.visibleCannonTip.y});
 assert.ok(Math.abs(Math.atan2(line.screenTo.y-line.screenFrom.y,line.screenTo.x-line.screenFrom.x)-art.visibleCannonTip.angle)<1e-8);
});

test('persistent armor accepts live player input, issues orders and returns to its AI',()=>{
 const {game,vehicle,mate,enemy,infantry}=fixture();
 assert.equal(game.takeControl(vehicle.id),false);
 waitForEntry(game,vehicle);
 const health=vehicle.maxHp;
 assert.equal(game.takeControl(vehicle.id),true);
 assert.equal(game.player,vehicle);
 assert.equal(vehicle.maxHp,health);
 assert.equal(infantry.player,false);
 assert.equal(game.takeControl({...vehicle,team:1}),false);
 assert.equal(game.issueOrder(vehicle,'charge'),2);
 assert.equal(game.fieldSupport.lastOrder.armorCount,1);
 assert.equal(mate.order.leaderId,vehicle.id);
 const origin={x:vehicle.x,z:vehicle.z},shots=vehicle.cannonShots;
 step(game,.3,{moveZ:1,fire:true,aim:{x:origin.x+800,z:origin.z}});
 assert.ok(vehicle.z>origin.z);
 assert.ok(vehicle.cannonShots>shots);
 game.spectate();
 assert.equal(game.player,undefined);
 assert.equal(vehicle.player,false);
 const returnedX=vehicle.x;
 step(game,.4,{moveX:-1,aim:enemy});
 assert.ok(vehicle.x>returnedX,'handed-off armor advances again on its own');
 assert.ok(game.takeControl(infantry.id));
});

test('the winning position keeps surviving permanent armor and every mode allows takeover',()=>{
 const {game,vehicle,mate,enemy}=fixture();
 waitForEntry(game,vehicle);
 assert.ok(game.takeControl(vehicle.id));
 game.killUnit(mate,enemy);
 game.killUnit(enemy,vehicle);
 game.step(1/60,{moveX:1});
 assert.equal(game.state.winner,0);
 assert.deepEqual(game.supports,[vehicle]);
 assert.ok(game.armorWrecks.some(wreck=>wreck.id===mate.id));
 const stoppedAt=vehicle.x;
 step(game,1,{moveX:1});
 assert.equal(vehicle.x,stoppedAt);
 assert.equal(vehicle.movementDirection,0);
 for(const mode of ['Battle','Monster']){
  const battle=fixture(mode);
  waitForEntry(battle.game,battle.vehicle);
  assert.equal(battle.game.takeControl(battle.vehicle.id),true);
  const {vehicle}=battle,startZ=vehicle.z;
  step(battle.game,.4,{moveZ:1});
  assert.ok(vehicle.z>startZ);
  battle.game.spectate();
  step(battle.game,90);
  assert.ok(battle.game.supports.includes(vehicle));
  assert.equal(vehicle.life,Infinity);
 }
});
