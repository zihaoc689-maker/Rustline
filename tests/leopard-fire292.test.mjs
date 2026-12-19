import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank,resetTankRally} from '../tank-support.js';
import {leopardCalibrationReady} from '../faction-support.js';
import {vehicleAimWithinArc} from '../vehicle-aim.js';
import {armoredFiringPoint} from '../ballistics.js';
import {leopardAimWithinArc} from '../tank-ai-position.js';

function scenario(side=0,deployed=true,mode='ArmorConflict'){
 const game=new Game({mode,map:mode==='ArmorConflict'?10:mode==='Monster'?9:1,seed:292,
  leftFaction:side?'US':'Europe',rightFaction:side?'Europe':'Russia',playerTeam:-1,weather:'clear'});
 Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],bullets:[],effects:[],playerId:null});
 const dt=1/60,sign=side?-1:1,x=game.width/2-sign*1200,z=game.depth/2;
 const tank=game.spawnUnit(side,{kind:'tank',supportFaction:'eu',x,z,targetX:x+sign*1600,targetZ:z});
 if(deployed)resetTankRally(game,tank);
 const enemy=(offset,dz=0,kind='tank')=>game.spawnUnit(1-side,{kind,x:x+sign*offset,z:z+dz});
 const tick=input=>{game.state.time+=dt;updateTank(game,tank,dt,input);};
 const advance=(n,step=()=>{})=>{for(let i=0;i<n;i++){step(i);tick();}};
 const shells=()=>game.bullets.filter(b=>b.weapon==='AbramsCannon');
 return {game,tank,enemy,advance,tick,shells,sign};
}

test('a deploying Leopard shoots on a long approach, from either side, without a free reload or a critical buff',()=>{
 for(const side of [0,1]){
  const {game,tank,enemy,advance,shells}=scenario(side,false);
  enemy(2030);
  advance(60);
  assert.ok(tank.moving&&!tank.deploymentComplete);
  assert.equal(tank.cannonShots,1);
  assert.equal(tank.cannon.aimAligned,true);
  assert.ok(!shells()[0].leopardCriticalShot);
  const first=tank.lastCannonShotAt;
  advance(150);
  assert.ok(game.time-first<3);
  assert.equal(tank.cannonShots,1);
  advance(75);
  assert.equal(tank.cannonShots,2);
  assert.ok(tank.lastCannonShotAt-first>=3-1e-8);
 }
});

test('repeated incoming fire interrupts calibration but cannot postpone return fire',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster']){
  const {game,tank,enemy,advance,shells}=scenario(0,true,mode);
  const contact=enemy(1690);
  advance(80,i=>{if(i%12===0)game.interruptLeopardCalibration(tank,contact.team);});
  assert.ok(!leopardCalibrationReady(tank),mode);
  assert.equal(tank.cannonShots,1,mode);
  assert.ok(!shells()[0].leopardCriticalShot,mode);
  advance(135);
  assert.ok(leopardCalibrationReady(tank));
  advance(30);
  assert.ok(shells()[1]?.leopardCriticalShot,'still gets the first calibrated critical round');
 }
});

test('changes of priority across the sight line cannot stall a loaded Leopard between elevations',()=>{
 for(const side of [0,1]){
  const {tank,enemy,advance,sign,shells}=scenario(side);
  const up=enemy(1660,-310),down=enemy(1660,310);
  advance(155,i=>{
   up.x=tank.x+sign*(1660+(i%2));
   down.x=tank.x+sign*(1661-(i%2));
  });
  assert.equal(tank.cannonShots,1);
  assert.ok(shells()[0].leopardCriticalShot);
  assert.ok(Math.abs(shells()[0].dz)>.12,'slewed all the way to one target');
 }
});

test('a closer off-axis enemy cannot make the Leopard hold on an impossible angle',()=>{
 const {game,tank,enemy,advance}=scenario();
 const steep=enemy(380,330),reachable=enemy(600,0);
 assert.ok(!leopardAimWithinArc(game,tank,tank,steep));
 assert.ok(vehicleAimWithinArc(tank.cannon,armoredFiringPoint(reachable)));
 advance(8);
 assert.equal(tank.cannonShots,1);
 assert.ok(Math.abs(tank.cannon.aimAngle)<1e-8);
});

test('loss of target, a solid building, a disabled gun or a live cooldown never creates a timeout shot',()=>{
 const {game,tank,enemy,advance,tick}=scenario();
 tank.roam.replanAt=Infinity;
 const target=enemy(1730);
 advance(40);
 target.z=tank.z+1190;
 advance(170);
 assert.equal(tank.cannonShots,0);
 target.z=tank.z;
 game.covers=[{type:'building',terrainSolid:true,x:tank.x+820,z:tank.z,w:125,d:240}];
 advance(135);
 assert.equal(tank.cannonShots,0);
 game.covers=[];
 tank.disabledUntil=game.time+2;
 advance(90);
 assert.equal(tank.cannonShots,0);
 tank.cannon.cooldown=1;
 advance(45);
 assert.equal(tank.cannonShots,0);
 advance(20);
 assert.equal(tank.cannonShots,1);
 tick({fire:true,aim:target});
 assert.equal(tank.cannonShots,1);
});

test('manual control can take a shot immediately during the preparation period and clears the AI hold',()=>{
 const {tank,advance,tick,enemy}=scenario();
 const target=enemy(1700);
 advance(15);
 assert.equal(tank.cannonShots,0);
 assert.ok(tank.aiLeopardWait);
 tank.player=true;
 tick({fire:true,aim:target});
 assert.equal(tank.cannonShots,1);
 assert.ok(!tank.aiLeopardWait);
});

