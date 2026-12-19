import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {infantryRescueSafe,infantrySafeDestination,updateInfantryEvasion} from '../tactics.js';

const tick=1/60;

function battle(mode='Battle'){
 const game=new Game({mode,map:1,playerTeam:-1,leftFaction:'US',rightFaction:'Russia',seed:272});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],bullets:[],effects:[],events:[]});
 game.random=()=>.5;
 game.state.nextVehicle=[Infinity,Infinity];
 game.state.time=10;
 return game;
}

function infantry(game,team,x,z){
 const unit=game.spawnUnit(team,{x,z,weapon:'AK'});
 Object.assign(unit,{grenades:0,medkits:0,rushCooldown:Infinity,cooldown:0});
 return unit;
}

function aiTick(game,...units){
 game.state.time+=tick;
 for(const unit of units){unit.moving=false;unit.cooldown=Math.max(0,unit.cooldown-tick);game.updateAI(unit,tick);}
}

test('clustered riflemen separate as both advance on their own side of the front',()=>{
 for(const team of [0,1]){
  const game=battle('ArmorConflict'),forward=team?-1:1,x=game.width/2-forward*500;
  const low=infantry(game,team,x,520),high=infantry(game,team,x,542);
  infantry(game,1-team,x+forward*920,531);
  for(let i=0;i<56;i++)aiTick(game,low,high);
  assert.ok(high.z-low.z>82,`${team} spreads through the available depth: ${low.x},${low.z}; ${high.x},${high.z}`);
  assert.ok((low.x-x)*forward>60&&(high.x-x)*forward>60,`${team} still advances`);
 }
});

test('an enemy airstrike interrupts charge after two seconds of reaction time and preserves the order',()=>{
 const game=battle(),unit=infantry(game,0,1800,625),leader=infantry(game,0,1100,400);
 const enemy=infantry(game,1,2630,625);
 assert.ok(game.control(leader));
 assert.equal(game.issueOrder(leader,'charge'),1);
 const order=unit.order;
 game.state.support.points[1]=1000;
 assert.ok(game.requestSupport(1,'a10',{x:1800,z:480,width:1050,depth:360}).ok);
 const strike=game.supports[0];
 const exitZ=strike.z+strike.depth/2;
 for(let frame=0;frame<120;frame++){
  aiTick(game,unit);
  assert.notEqual(unit.tacticalState,'evade',`reaction frame ${frame}`);
 }
 const beforeEscape=unit.z;
 aiTick(game,unit);
 assert.equal(unit.tacticalState,'evade');
 assert.ok(unit.z>beforeEscape,'heads toward the closest marked edge');
 for(let i=0;i<48&&unit.infantryEvade;i++)aiTick(game,unit);
 assert.ok(unit.z>exitZ+unit.radius);
 assert.equal(unit.order,order,'the advance command survives the evasion');
 assert.equal(unit.infantryEvade,null);
 assert.ok(enemy.hp>0);
 game.supports.length=0;
 const x=unit.x;
 for(let i=0;i<40;i++)aiTick(game,unit);
 assert.ok(unit.x>x+60,'normal advance resumes after the hazard clears');
 assert.equal(unit.order,order);
});

test('friendly fire and manual or heavy infantry leave AI evasion out of their movement',()=>{
 const game=battle(),friend=infantry(game,0,1720,450),heavy=infantry(game,0,1780,450),player=infantry(game,0,1770,530);
 const enemy=infantry(game,1,2670,450);
 heavy.supportRole='heavy';game.control(player);
 game.state.support.points[0]=1000;
 assert.ok(game.requestSupport(0,'a10',{x:1770,z:475,width:500,depth:300}).ok);
 aiTick(game,friend);
 game.state.time+=2;
 aiTick(game,friend);
 assert.notEqual(friend.tacticalState,'evade');
 game.supports[0].team=1;
 aiTick(game,heavy);
 game.state.time+=2;
 aiTick(game,heavy);
 assert.notEqual(heavy.tacticalState,'evade');
 const initial=player.x;
 game.updatePlayer(player,tick,{moveX:1,aim:enemy});
 assert.ok(player.x>initial);
 assert.equal(player.infantryEvade,undefined);
});

test('infantry clears a WZ10 target box while area munitions are still falling',()=>{
 const game=new Game({mode:'Battle',playerTeam:-1,leftFaction:'US',rightFaction:'Pacific',seed:272});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],events:[]});
 const soldier=infantry(game,0,1810,620);
 infantry(game,1,2680,620);
 game.state.support.points[1]=1000;
 assert.ok(game.requestSupport(1,'incendiary',{x:1810,z:470,width:1050,depth:350}).ok);
 const strike=game.supports[0];
 strike.age=strike.fireEnd+.01;
 strike.projectiles.push({kind:'rocket'});
 for(let frame=0;frame<120;frame++){
  aiTick(game,soldier);
  assert.notEqual(soldier.tacticalState,'evade');
 }
 aiTick(game,soldier);
 assert.equal(soldier.tacticalState,'evade');
 strike.projectiles[0]={kind:'heavyMissile'};
 aiTick(game,soldier);
 assert.equal(soldier.infantryEvade,null);
});

test('soldiers notice a warning independently and pausing does not advance their reaction time',()=>{
 const game=battle(),first=infantry(game,0,1800,625),late=infantry(game,0,1800,610);
 game.state.support.points[1]=1000;
 assert.ok(game.requestSupport(1,'a10',{x:1800,z:480,width:580,depth:360}).ok);
 const react=(unit,time)=>{game.state.time=time;return updateInfantryEvasion(game,unit,0);};
 assert.equal(react(first,10),false);
 game.state.paused=true;
 game.step(1,{});
 assert.equal(game.time,10);
 game.state.paused=false;
 assert.equal(react(late,10.25),false);
 assert.equal(react(first,11.999),false);
 assert.equal(react(first,12),true);
 assert.equal(react(late,12),false);
 assert.equal(react(late,12.25),true);
 game.supports.length=0;
 assert.equal(react(late,12.26),false);
 assert.equal(late.infantryEvade,null);
});

test('warning reaction time also applies to route and rescue decisions, independently per strike',()=>{
 const game=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Russia',rightFaction:'US',seed:272});
 Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[]});
 const soldier=infantry(game,0,1300,570),ally=infantry(game,0,2000,570);
 game.state.time=10;game.state.support.points[1]=2000;
 assert.ok(game.requestSupport(1,'a10',{x:1770,z:570,width:420,depth:300}).ok);
 const go=()=>infantrySafeDestination(game,soldier,ally);
 assert.equal(go(),ally);
 assert.equal(infantryRescueSafe(game,soldier,ally),true);
 game.state.time=11.999;
 assert.equal(go(),ally);
 game.state.time=12;
 assert.notEqual(go(),ally);
 assert.equal(infantryRescueSafe(game,soldier,ally),false);
 game.supports[0].impacted=true;
 game.supports.shift();
 assert.ok(game.requestSupport(1,'missile',{x:1770,z:570}).ok);
 game.state.time=12.01;
 assert.equal(go(),ally,'a different warning starts its own reaction window');
 game.state.time=14.009;
 assert.equal(infantryRescueSafe(game,soldier,ally),true);
 game.state.time=14.01;
 assert.equal(infantryRescueSafe(game,soldier,ally),false);
});

test('nav detours a fire zone and the rescue AI waits when the casualty lies in that fire',()=>{
 const game=battle(),unit=infantry(game,0,1300,570),casualty=infantry(game,0,1515,570),enemy=infantry(game,1,2480,570);
 casualty.state='wounded';casualty.hp=10;unit.medkits=1;
 const zone={team:1,x:1530,z:570,radius:130,life:10};
 game.incendiaryZones=[zone];
 assert.equal(infantryRescueSafe(game,unit,casualty,enemy),false);
 for(let i=0;i<170;i++){
  game.state.time+=tick;
  game.navigate(unit,enemy,tick,true);
  assert.ok(Math.hypot(unit.x-zone.x,unit.z-zone.z)>=zone.radius+unit.radius-1);
 }
 assert.ok(unit.x>zone.x+zone.radius,`routes around the fire rather than waiting at its edge: ${unit.x},${unit.z}`);
 game.incendiaryZones=[];game.state.time+=tick;unit.x=1300;unit.z=570;
 assert.equal(infantryRescueSafe(game,unit,casualty,enemy),true);
});

test('a charge advances by bounds, leaving someone shooting while the first rifleman reaches cover',()=>{
 const game=battle(),leader=infantry(game,0,400,590),bound=infantry(game,0,790,570),guard=infantry(game,0,660,650);
 const enemy=infantry(game,1,1380,570);
 const cover={id:'near',type:'crate',x:1010,z:570,w:112,d:132,h:70};
 game.covers.push(cover);
 game.control(leader);
 assert.equal(game.issueOrder(leader,'charge'),2);
 const start=bound.x,guardStart=guard.x;
 aiTick(game,bound,guard);
 assert.equal(bound.tacticalState,'seek-cover');
 assert.equal(guard.tacticalState,'covering-advance');
 assert.equal(guard.x,guardStart);
 assert.ok(bound.x>start,`${bound.x},${bound.z} toward ${JSON.stringify(bound.navGoal)}`);
 assert.ok(game.events.some(event=>event.type==='shot'&&event.unitId===guard.id));
 assert.ok(!game.events.some(event=>event.type==='shot'&&event.unitId===bound.id));
 for(let i=0;i<130&&bound.covering?.coverId!==cover.id;i++)aiTick(game,bound,guard);
 assert.equal(bound.covering?.coverId,cover.id);
 assert.equal(guard.infantryLeapfrog,null);
 assert.equal(bound.order.kind,'charge');
 assert.ok(enemy.hp>0);
});

test('riflemen use solid cover to cut an armored enemy firing lane and reload there',()=>{
 const game=battle(),unit=infantry(game,0,1090,820);
 const tank=game.spawnUnit(1,{kind:'tank',x:1640,z:540});
 game.covers.push({id:'building',type:'terrain',terrainSolid:true,x:1300,z:540,w:105,d:145,h:160});
 unit.ammo=0;
 assert.equal(game.lineBlocked(tank,unit),false);
 for(let i=0;i<125&&!unit.reloadTime;i++)aiTick(game,unit);
 assert.equal(unit.tacticalState,'armor-shelter');
 assert.ok(unit.reloadTime>0);
 assert.equal(game.lineBlocked(tank,unit),true);
});
