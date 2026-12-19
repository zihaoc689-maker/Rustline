import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {VEHICLE_MOTION,stepVehicleMotion,stepVehicleRoute} from '../vehicle-motion.js';

const dt=1/60;
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`${actual}  !=  ${expected}`);

function scene(faction='US'){
 const game=new Game({mode:'Battle',leftFaction:faction,rightFaction:'Russia',playerTeam:0,seed:237});
 Object.assign(game,{units:[],supports:[],covers:[],supplyStations:[]});
 const depot={x:1600,z:game.depth/2};
 const tank=game.spawnUnit(0,{kind:'tank',...depot,targetX:depot.x,targetZ:depot.z});
 game.state.support.points[0]=900;
 assert.ok(game.requestSupport(0,'armor',depot).ok);
 const ifv=game.supports[0];
 Object.assign(ifv,{...depot,deploymentComplete:true,phase:'roaming'});
 assert.ok(game.takeControl(ifv.id));
 const step=(input={})=>{
  game.state.time+=dt;
  updateTank(game,tank,dt,input);
  updateTacticalSupport(game,dt,input);
 };
 return {game,tank,ifv,step};
}

test('ground armor accelerates, turns with momentum, and coasts to a full stop with heavier tanks',()=>{
 const {game,tank,ifv,step}=scene(),tankSpeed=game.moveSpeed(tank),ifvSpeed=ifv.travelSpeed;
 step({moveX:1});
 assert.ok(tank.driveVelocityX/tankSpeed>0&&tank.driveVelocityX/tankSpeed<ifv.driveVelocityX/ifvSpeed);
 for(let i=0;i<61;i++)step({moveX:1});
 near(tank.driveVelocityX,tankSpeed);near(ifv.driveVelocityX,ifvSpeed);
 const start=[tank.z,ifv.z];
 step({moveZ:1});
 for(const [i,vehicle] of [tank,ifv].entries()){
  assert.ok(vehicle.driveVelocityX>0&&vehicle.driveVelocityZ>0&&vehicle.z>start[i]);
 }
 const track=[tank.trackDistance,ifv.trackDistance];
 step();
 assert.ok(tank.moving&&ifv.moving&&tank.trackDistance>track[0]&&ifv.trackDistance>track[1]);
 let tankStopped,ifvStopped;
 for(let i=0;i<100;i++){
  step();if(!tank.moving&&tankStopped===undefined)tankStopped=i;
  if(!ifv.moving&&ifvStopped===undefined)ifvStopped=i;
 }
 assert.ok(tankStopped>ifvStopped);
 assert.ok(!tank.moving&&!ifv.moving&&tank.movementDirection===0&&ifv.movementDirection===0);
});

test('reversing retains the old direction while braking, then reverses without passing the speed limit',()=>{
 const {game,tank,ifv,step}=scene();
 for(let i=0;i<60;i++)step({moveX:1});
 const previous=tank.x,ifvPrevious=ifv.x;
 step({moveX:-1});
 assert.ok(tank.x>previous&&tank.movementDirection===1&&tank.driveVelocityX>0);
 assert.ok(ifv.x>ifvPrevious&&ifv.movementDirection===1&&ifv.driveVelocityX>0);
 let tankReverse,ifvReverse;
 for(let frame=2;frame<=150;frame++){
  step({moveX:-1});
  if(tankReverse===undefined&&tank.driveVelocityX<0)tankReverse=frame;
  if(ifvReverse===undefined&&ifv.driveVelocityX<0)ifvReverse=frame;
 }
 assert.equal(tankReverse,25);
 assert.equal(ifvReverse,16);
 near(tank.driveVelocityX,-game.moveSpeed(tank));
 near(ifv.driveVelocityX,-ifv.travelSpeed);
 assert.ok(tank.x<previous&&tank.movementDirection===-1&&ifv.movementDirection===-1);
});

test('ordinary turns, braking and starting keep their own rates',()=>{
 const topSpeed=120;
 for(const [kind,acceleration,brake,turn] of [['tank',.9,.56,.75],['ifv',.56,.35,.48],['truck',.68,.425,.535]]){
  const settings=VEHICLE_MOTION[kind];
  const starting={},steering={driveVelocityX:topSpeed},stopping={driveVelocityX:topSpeed};
  stepVehicleMotion(starting,1,0,dt,topSpeed,settings);
  near(starting.driveVelocityX,topSpeed*dt/acceleration);
  stepVehicleMotion(steering,0,1,dt,topSpeed,settings);
  near(steering.driveVelocityZ,topSpeed*dt/(Math.SQRT2*turn));
  const coast=stepVehicleMotion(stopping,0,0,1,topSpeed,settings);
  near(coast.x,topSpeed*brake/2);
  near(coast.elapsed,brake);
  assert.equal(stopping.driveVelocityX,0);
 }
});

test('Pacific armor retains its handling profile at each model’s top speed',()=>{
 const {game,tank,ifv,step}=scene('Pacific');
 near(game.moveSpeed(tank),159.39);
 near(ifv.travelSpeed,(2960/12)*1.25);
 const movement=[[tank,game.moveSpeed(tank),VEHICLE_MOTION.ztz100],[ifv,ifv.travelSpeed,VEHICLE_MOTION.zbl]];
 const advance=()=>{for(let i=0;i<60;i++)step({moveX:1});};
 step({moveX:1});
 for(const [vehicle,speed,profile] of movement)near(vehicle.driveVelocityX,speed*dt/profile.accelerationSeconds);
 advance();
 for(const [vehicle,speed] of movement)near(vehicle.driveVelocityX,speed);
 step({moveZ:1});
 for(const [vehicle,speed,profile] of movement)near(vehicle.driveVelocityZ,speed*dt/(Math.SQRT2*profile.turnSeconds));
 advance();
 step();
 for(const [vehicle,speed,profile] of movement)near(vehicle.driveVelocityX,speed*(1-dt/profile.brakingSeconds));
 advance();
 const reverseFrames=movement.map(()=>0);
 for(let frame=1;frame<=20;frame++){
  step({moveX:-1});
  for(const [i,[vehicle]] of movement.entries())if(!reverseFrames[i]&&vehicle.driveVelocityX<0)reverseFrames[i]=frame;
 }
 assert.deepEqual(reverseFrames,[16,10]);
});

test('a ZTZ100 uses its higher top speed withdrawing for repairs and returning to the front',()=>{
 const {game,tank}=scene('Pacific');
 game.supplyStations=[{team:tank.team,x:250,z:tank.z}];
 tank.deploymentComplete=true;
 tank.hp=tank.maxHp*.25;
 const advance=frames=>{
  for(let frame=0;frame<frames;frame++){
   game.state.time+=dt;
   updateTank(game,tank,dt);
  }
 };
 advance(60);
 assert.equal(tank.repairRoute.phase,'withdraw');
 near(tank.driveVelocityX,-159.39);
 assert.equal(tank.direction,1);

 for(let frame=0;frame<30/dt&&tank.repairRoute?.phase==='withdraw';frame++)advance(1);
 assert.equal(tank.repairRoute?.phase,'return');
 near(tank.hp,tank.maxHp);
 advance(60);
 near(tank.driveVelocityX,159.39);
});

test('explicit immobilization removes movement momentum before an armored vehicle can slide again',()=>{
 const {game,tank,ifv,step}=scene();
 for(let i=0;i<60;i++)step({moveX:1});
 for(const vehicle of [tank,ifv])vehicle.disabledUntil=game.time+3;
 const positions=[tank.x,ifv.x];
 step({moveX:1});
 assert.deepEqual([tank.x,ifv.x],positions);
 assert.deepEqual([tank.driveVelocityX,ifv.driveVelocityX],[0,0]);
 assert.ok(!tank.moving&&!ifv.moving);
});

test('route movement accelerates and brakes to the same endpoint in a coarse or fine update',()=>{
 const vehicle={},topSpeed=240,gap=800,profile=VEHICLE_MOTION.truck;
 const full=stepVehicleRoute(vehicle,8,gap,topSpeed,profile);
 assert.ok(full.arrived);
 near(full.travel,gap);
 near(full.distanceAt(full.timeAt(90)),90);
 assert.ok(full.distanceAt(.1)<topSpeed*.1);
 assert.equal(vehicle.routeSpeed,0);
 let remaining=gap,total=0;
 while(remaining>1e-7){
  const step=stepVehicleRoute(vehicle,dt,remaining,topSpeed,profile);
  remaining-=step.travel;total+=step.elapsed;
  assert.ok(total<8);
 }
 near(total,full.elapsed);
 assert.equal(vehicle.routeSpeed,0);
});
