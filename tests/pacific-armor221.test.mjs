import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {drawFactionBradley,drawFactionTank} from '../faction-support-art.js';
import {BRADLEY_RULES,deployPendingSupport,supportAccount,updateTacticalSupport} from '../tactical-support.js';
import {TANK_RULES,updateTank} from '../tank-support.js';

function scene(mode){
 const game=new Game({mode,leftFaction:'Pacific',rightFaction:'US',playerFaction:'Pacific',playerTeam:0,seed:221});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
 game.state.paused=false;
 const account=supportAccount(game,0,'Pacific');
 game.state.support.points[account.slot]=1200;
 const aim={x:game.width/2,z:game.depth/2};
 assert.ok(game.requestSupport(0,'armor',aim,'Pacific').ok);
 const car=game.supports[0];
 assert.ok(game.requestSupport(0,'tank',aim,'Pacific').ok);
 return {game,car,aim};
}

function advance(game,seconds,input){
 for(let i=0;i<Math.ceil(seconds*60);i++){
  game.state.time+=1/60;
  deployPendingSupport(game);
  updateTacticalSupport(game,1/60,input);
 }
}

test('ZBL and ZTZ100 keep their intended game stats and player controls in all three modes',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const {game,car,aim}=scene(mode);
  assert.equal(car.supportFaction,'wp');
  assert.equal(car.maxHp,BRADLEY_RULES.HEALTH*.85);
  assert.equal(car.travelSpeed,BRADLEY_RULES.SPEED*1.25);
  assert.equal(game.takeControl(car.id),false);
  advance(game,3.2);
  assert.ok(game.takeControl(car.id));
  const start=car.z,shots=car.cannonShots;
  advance(game,.5,{moveZ:1,fire:true,aim:{x:aim.x+500,z:car.z}});
  assert.ok(car.z>start+40);
  assert.ok(car.cannonShots>shots);
  const tank=game.units.find(u=>u.kind==='tank'&&u.supportFaction==='wp');
  assert.equal(tank.maxHp,TANK_RULES.HEALTH*.85);
  assert.equal(game.moveSpeed(tank),TANK_RULES.SPEED*1.38);
  assert.ok(game.takeControl(tank.id));
  const before=tank.x;
  for(let i=0;i<42;i++){
   game.state.time+=1/60;
   updateTank(game,tank,1/60,{moveX:1});
  }
  assert.ok(tank.x>before+25);
 }
});

test('a deployed ZBL remains in the field under player and AI control indefinitely',()=>{
 const {game,car}=scene('Battle');
 for(let i=0;i<180&&!car.deploymentComplete;i++)advance(game,1/60);
 assert.ok(game.takeControl(car.id));
 const old=car.x;
 game.state.time+=120;
 advance(game,.65,{moveX:1});
 assert.ok(car.x>old+110);
 game.spectate();
 advance(game,20);
 assert.ok(game.supports.includes(car));
 assert.equal(car.life,Infinity);
 assert.equal(car.phase,'roaming');
});

test('a ZBL fires from an initial position before shifting to a nearby lane',()=>{
 const {game,car}=scene('ArmorConflict');
 game.supports=[car];
 advance(game,1.1);
 Object.assign(car,{x:1600,z:game.depth/2,roamPlan:null});
 const start=car.z;
 const enemy=game.spawnUnit(1,{x:car.x+650,z:start});enemy.invulnerable=true;
 advance(game,.95);
 assert.equal(car.z,start);
 assert.ok(car.cannonShots>0);
 advance(game,2.4);
 assert.ok(Math.abs(car.z-start)>160);
});

test('an AI ZTZ100 shifts its rally line as the signal tower siege changes front',()=>{
 const {game}=scene('Monster');advance(game,3.2);
 const tower=game.state.signalTower,tank=game.units.find(u=>u.kind==='tank'&&u.supportFaction==='wp');
 Object.assign(tank,{x:tower.x-180,z:tower.z});
 assert.ok(game.takeControl(tank.id));
 game.spectate();
 const monsters=offset=>Array.from({length:18},(_,i)=>game.spawnUnit(1,{kind:'monster',x:tower.x-150+i*20,z:tower.z+offset}));
 const north=monsters(-920);
 game.state.time+=2;updateTank(game,tank,.1);
 assert.equal(tank.rally.pacificFront,'north');
 assert.ok(tank.rally.anchor.z<tower.z-600);
 for(const u of north)game.killUnit(u,tank);
 monsters(920);
 game.state.time+=2;updateTank(game,tank,.1);
 assert.equal(tank.rally.pacificFront,'south');
 assert.ok(tank.rally.anchor.z>tower.z+600);
});

test('Pacific side art seats each weapon and paints animated tracked and wheeled profiles',()=>{
 const {game,car}=scene('Battle');advance(game,3.2);
 const tank=game.units.find(u=>u.kind==='tank'&&u.supportFaction==='wp');
 for(const [actor,draw,model,wheels] of [[car,drawFactionBradley,'ZBL',4],[tank,drawFactionTank,'ZTZ100',6]])for(const facing of [-1,1]){
  const fills=[];
  const ctx=new Proxy({fillRect(x,y,w,h){assert.ok([x,y,w,h].every(Number.isFinite));fills.push([this.fillStyle,x,y,w,h]);}},{get:(obj,key)=>key in obj?obj[key]:()=>{}});
  const renderer={ctx,game,project:(x,z,h=0)=>({x,y:z*.68-h,scale:.8}),snap:Math.round,shadow(){},line(){},rect(){}};
  actor.direction=facing;actor.cannon.facing=facing;actor.cannon.aimHeading=facing===1?0:Math.PI;
  actor.trackDistance=0;
  const art=draw(renderer,actor),pixels=fills.splice(0);
  assert.equal(art.model,model);assert.equal(art.roadWheels,wheels);
  assert.ok(art.visualBounds.w>250&&art.visualBounds.h>100);
  if(actor===tank){
   assert.ok(art.roofBarrel.seatOverlap>10);
   const {muzzle,physicalMuzzle}=art.roofBarrel;
   assert.ok(Math.hypot(muzzle.x-physicalMuzzle.x,muzzle.y-physicalMuzzle.y)<1e-6);
  }else assert.equal(art.roofBarrel,undefined);
  const cannonTip=art.visibleCannonTip??art.mainBarrel.muzzle;
  assert.ok(Math.hypot(cannonTip.x-art.cannon.muzzle.x,cannonTip.y-art.cannon.muzzle.y)<1e-6);
  assert.ok(pixels.some(([tone])=>tone==='#525d42'));
  actor.trackDistance=30;
  assert.equal(draw(renderer,actor).roadWheelAngle,Math.PI/2);
  assert.notDeepEqual(fills,pixels);
 }
});
