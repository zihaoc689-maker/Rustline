import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {supportAccount,updateTacticalSupport} from '../tactical-support.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);

function scenario(mode,owner='US'){
 const g=new Game({mode,leftFaction:owner,rightFaction:'US',playerFaction:owner,playerTeam:0,seed:218});
 Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[]});
 const slot=supportAccount(g,0,owner).slot;
 g.state.support.points[slot]=1000;
 assert.ok(g.requestSupport(0,'armor',{x:2100,z:910},owner).ok);
 const [vehicle]=g.supports;
 g.supports=[vehicle];
 Object.assign(vehicle,{x:2100,z:910,centerX:2100,stopRemaining:60,phase:vehicle.persistentArmor?'roaming':'holding',deploymentComplete:true});
 if(vehicle.persistentArmor)assert.ok(g.takeControl(vehicle.id));
 const step=(dt,input)=>{g.state.time+=dt;updateTacticalSupport(g,dt,input);};
 const hit=amount=>g.hit(vehicle,amount,{attacker:{team:1},kind:'blast'});
 return {g,vehicle,step,hit};
}

test('all three IFV models repair in every mode after five damage-free seconds at 120 HP/s up to 75%',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster'])for(const owner of ['US','Russia','Europe']){
  const {vehicle,step,hit}=scenario(mode,owner);
  hit(2700);
  const hp=vehicle.hp;
  step(4.9);
  near(vehicle.hp,hp);
  assert.equal(vehicle.fieldRepairing,false);
  step(.1);
  near(vehicle.hp,hp);
  step(.25);
  near(vehicle.hp,hp+30);
  assert.equal(vehicle.fieldRepairing,true);
  step(8);
  assert.equal(vehicle.hp,vehicle.maxHp*.75);
  assert.equal(vehicle.fieldRepairing,false);
 }
});

test('a hit draining the IFV shield keeps the timer, actual HP loss immediately stops field welding',()=>{
 const {g,vehicle,step,hit}=scenario('Monster','Europe');
 const canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>new Proxy({},{get:()=>()=>{},set:()=>true}),addEventListener(){}};
 const view=new Renderer(canvas,g,{frames:{},atlas:{}});
 const sparks=()=>view.armoredVehicle(vehicle).fieldRepairSparks;
 hit(2700);
 step(4.99);
 assert.equal(sparks(),0);
 step(.4);
 assert.ok(sparks()>0);
 vehicle.forcefield={hp:100,maxHp:100};
 assert.equal(hit(200),0);
 assert.equal(vehicle.lastArmorDamageAt,0);
 assert.equal(vehicle.fieldRepairing,true);
 assert.ok(hit(400)>0);
 assert.equal(vehicle.lastArmorDamageAt,g.time);
 assert.equal(vehicle.fieldRepairing,false);
 assert.equal(sparks(),0);
 const hp=vehicle.hp;
 step(5);
 near(vehicle.hp,hp);
 step(.5);
 near(vehicle.hp,hp+60);
});

test('an armored-conflict station repairs to full at full speed without stacking the field rate',()=>{
 const {g,vehicle,step,hit}=scenario('ArmorConflict','Russia');
 hit(2700);
 step(5.5);
 assert.equal(vehicle.fieldRepairing,true);
 const hp=vehicle.hp;
 g.supplyStations=[{team:1,x:vehicle.x,z:vehicle.z}];
 step(.5);
 near(vehicle.hp,hp+60);
 g.supplyStations.push({team:0,x:vehicle.x,z:vehicle.z});
 step(1);
 near(vehicle.hp,hp+60+240);
 assert.equal(vehicle.repairing,true);
 assert.equal(vehicle.fieldRepairing,false);
 step(10);
 assert.equal(vehicle.hp,vehicle.maxHp);
 assert.equal(vehicle.repairing,false);
});

test('field repairs freeze when paused or settled and do not repair an off-field deployment',()=>{
 const {g,vehicle,step,hit}=scenario('Battle');
 hit(2700);
 const hp=vehicle.hp;
 g.state.paused=true;
 updateTacticalSupport(g,10);
 near(vehicle.hp,hp);
 g.state.paused=false;
 vehicle.x=-180;
 step(6);
 near(vehicle.hp,hp);
 vehicle.x=2100;
 step(1);
 near(vehicle.hp,hp+120);
 g.state.winner=0;
 step(2);
 near(vehicle.hp,hp+120);
});
