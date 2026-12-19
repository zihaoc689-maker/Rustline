import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
import {Renderer} from '../renderer.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const models=[['US','us',150],['Russia','ru',120],['Europe','eu',120]];

function scenario(mode, faction){
 const g=new Game({mode,playerTeam:0,playerFaction:faction,leftFaction:faction,rightFaction:'US',seed:213});
 Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[]});
 const tank=g.spawnUnit(0,{kind:'tank',x:2100,z:910});
 g.control(tank);
 return {g,tank,step:(dt,input={})=>{g.state.time+=dt;updateTank(g,tank,dt,input);}};
}

test('all modern tank models move at 115.5 and self-repair at half their station rate in every mode',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster'])for(const [faction,supportFaction,rate] of models){
  const {g,tank,step}=scenario(mode,faction);
  assert.equal(tank.supportFaction,supportFaction);
  assert.equal(g.moveSpeed(tank),115.5);
  g.hit(tank,4000,{attacker:{team:1},kind:'blast'});
  const start=tank.hp;
  step(4.9,{moveX:1});
  near(tank.driveVelocityX,115.5);
  near(tank.x-2100,(4.9-.9/2)*115.5);
  near(tank.hp,start);
  step(.4);
  near(tank.hp,start+.3*rate);
  assert.equal(tank.fieldRepairing,true);
  step(30);
  assert.equal(tank.hp,tank.maxHp*.75);
  assert.equal(tank.fieldRepairing,false);
 }
});

test('actual HP loss stops self-repair immediately; a hit fully absorbed by a shield does not',()=>{
 const {g,tank,step}=scenario('Battle','Russia');
 g.hit(tank,4000,{attacker:{team:1},kind:'blast'});
 const low=tank.hp;
 step(5);
 near(tank.hp,low);
 step(1);
 near(tank.hp,low+120);
 tank.forcefield={hp:100,maxHp:100};
 const timestamp=tank.lastArmorDamageAt;
 g.hit(tank,100,{attacker:{team:1},kind:'blast'});
 assert.equal(tank.lastArmorDamageAt,timestamp);
 assert.equal(tank.fieldRepairing,true);
 step(1);
 near(tank.hp,low+240);
 delete tank.forcefield;
 g.hit(tank,100,{attacker:{team:1},kind:'blast'});
 assert.equal(tank.lastArmorDamageAt,g.time);
 assert.equal(tank.fieldRepairing,false);
 const damaged=tank.hp;
 step(4.99);
 near(tank.hp,damaged);
 step(.51);
 near(tank.hp,damaged+60);
});

test('nearest friendly station takes precedence, repairs past 75%, and remains separate from field repair',()=>{
 const {g,tank,step}=scenario('ArmorConflict','US');
 const ownerFaction=tank.ownerFaction;
 g.supplyStations=[
  {x:1510,z:910,team:0,ownerFaction},
  {x:1600,z:910,team:0,ownerFaction},
  {x:2000,z:910,team:1},
 ];
 tank.hp=3000;
 step(4);
 near(tank.hp,4200);
 assert.equal(tank.fieldRepairing,false);
 assert.equal(tank.repairing,true);
 g.supplyStations.splice(1,1);
 step(10);
 assert.equal(tank.hp,4200);
 assert.equal(tank.repairing,false);
});

test('field repair cannot progress while paused or after match settlement',()=>{
 const {g,tank,step}=scenario('Battle','Russia');
 g.hit(tank,4000,{attacker:{team:1},kind:'blast'});
 const hp=tank.hp;
 g.state.paused=true;
 updateTank(g,tank,30,{});
 assert.equal(tank.hp,hp);
 g.state.paused=false;
 g.state.winner=0;
 step(10);
 assert.equal(tank.hp,hp);
 assert.equal(tank.fieldRepairing,false);
});

test('small field welding clusters stop on the very frame of damage or reaching 75 percent',()=>{
 for(const [faction] of models){
  const {g,tank,step}=scenario('Battle',faction);
  const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
  const canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
  const r=new Renderer(canvas,g,{frames:{},atlas:{}});
  const sparks=()=>r.abramsTank(tank).fieldRepairSparks;
  tank.hp=4000;
  g.hit(tank,2000,{attacker:{team:1},kind:'blast'});
  step(4.99);assert.equal(sparks(),0);
  step(.08);const count=sparks();
  assert.ok(count>0&&count<=15,faction+' has field welding');
  g.hit(tank,80,{attacker:{team:1},kind:'blast'});
  assert.equal(sparks(),0,'no subsequent simulation tick is required to stop welding');
  step(5.07);assert.ok(sparks()>0);
  tank.hp=tank.maxHp*.75-2;
  step(.05);
  assert.equal(tank.hp,tank.maxHp*.75);
  assert.equal(sparks(),0);
 }
});
