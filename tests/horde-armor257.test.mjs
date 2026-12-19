import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../engine.js';
import {HORDE_ARMOR_RULES} from '../tank-ai-position.js';
import {updateTank} from '../tank-support.js';
import {updateTacticalSupport} from '../tactical-support.js';

const dt=1/60;
const kinds=['tank','armor'];
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function fixture(kind){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:257});
 Object.assign(game,{units:[],covers:[],supports:[],supplyStations:[],effects:[],events:[],bullets:[]});
 const tower=game.state.signalTower,at={x:tower.x-505,z:tower.z};
 let armor;
 if(kind==='tank'){
  armor=game.spawnUnit(0,{...at,kind,targetX:tower.x+80,targetZ:tower.z,ownerFaction:'US'});
 }else{
  game.state.support.points[0]=400;
  assert.ok(game.requestSupport(0,'armor',{x:tower.x+30,z:tower.z},'US').ok);
  armor=game.supports.find(s=>s.kind==='armor');
  Object.assign(armor,at,{deploymentComplete:true,phase:'roaming'});
 }
 const spawn=(dx,dz=0,monsterVariant='walker')=>game.spawnUnit(1,{kind:'monster',monsterVariant,x:tower.x+dx,z:tower.z+dz});
 const advance=(input=null)=>{
  game.state.time+=dt;
  if(kind==='tank')updateTank(game,armor,dt,input);
  else updateTacticalSupport(game,dt,input);
 };
 return {game,tower,armor,at,spawn,advance};
}

test('Monster tanks and IFVs prioritize exposed packs and tower-near targets within their arcs',()=>{
 for(const kind of kinds){
  const crowded=fixture(kind);
  const isolated=crowded.spawn(-178);
  const pack=[50,90,125].map((dx,i)=>crowded.spawn(dx,(i-1)*34));
  crowded.advance();
  assert.ok(pack.some(u=>Math.abs(crowded.armor.cannonAimX-u.x)<4),kind);
  assert.ok(gap(crowded.at,isolated)<gap(crowded.at,pack[0]),'pack defeats the closer isolated target');

  const scattered=fixture(kind);
  const nearVehicle=scattered.spawn(-790),nearTower=scattered.spawn(45);
  scattered.advance();
  assert.ok(gap(scattered.at,nearVehicle)<gap(scattered.at,nearTower));
  assert.ok(Math.abs(scattered.armor.cannonAimX-nearTower.x)<4,'prefer the threat nearer the tower');
 }
});

test('AI deployment and momentum do not carry vehicles inside the horde standoff boundary',()=>{
 for(const kind of kinds){
  const {armor,at,spawn,advance}=fixture(kind);
  const front=spawn(-178,0,'titan');
  const pack=[front,spawn(-148,-28),spawn(-148,28),spawn(-121,8)];
  armor.driveVelocityX=160;
  let closest=Infinity;
  for(let i=0;i<400;i++){
   advance();
   closest=Math.min(closest,...pack.map(u=>gap(u,armor)));
  }
  assert.ok(closest>=HORDE_ARMOR_RULES.CLEARANCE-1e-7,kind+' minimum gap '+closest);
  assert.ok(armor.cannonShots>0,'armor fights without contact');
  assert.ok(gap(armor,at)>10,'armor can reposition');
 }
});

test('manual control can cross the AI standoff and repair withdrawals still reverse to safety',()=>{
 for(const kind of kinds){
  const manual=fixture(kind);
  const opponent=manual.spawn(-178);
  assert.ok(manual.game.takeControl(manual.armor.id));
  for(let i=0;i<90;i++)manual.advance({moveX:1});
  assert.ok(gap(manual.armor,opponent)<HORDE_ARMOR_RULES.CLEARANCE,'player can drive closer');

  const repairing=fixture(kind),at=repairing.at;
  const depot={x:at.x-720,z:at.z,team:0,ownerFaction:'US'};
  repairing.game.supplyStations.push(depot);
  repairing.spawn(-315,0,'titan');
  const {armor}=repairing;
  Object.assign(armor,{hp:armor.maxHp*.2,deploymentComplete:true});
  for(let i=0;i<130;i++)repairing.advance();
  assert.equal(armor.repairRoute?.phase,'withdraw');
  assert.equal(armor.direction,1,'withdraw facing the enemies');
  assert.ok(armor.x<at.x-160&&gap(armor,depot)<gap(at,depot),'withdraw towards the repair depot');
 }
});
