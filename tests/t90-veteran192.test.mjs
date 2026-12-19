import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {t90VeteranStacks} from '../faction-support.js';
import {updateTank} from '../tank-support.js';
import {drawVehiclePassiveFeedback} from '../vehicle-passive-art.js';
import {infantryFiringPoint} from '../infantry-silhouette.js';

function scene(){
 const game=new Game({mode:'Battle',map:1,playerFaction:'Russia',leftFaction:'Russia',rightFaction:'US',seed:192});
 game.units=[];game.covers=[];game.vehicles=[];game.supports=[];game.supplyStations=[];
 game.random=()=>.25;
 const tank=game.spawnUnit(0,{kind:'tank',x:900,z:680,targetX:900,targetZ:680});
 const soldier=(team=1,x=1450,z=680)=>game.spawnUnit(team,{x,z,weapon:'AK'});
 const lethalRound=(slot,target)=>{
  target.hp=1;
  const mount=tank[slot];
  mount.cooldown=0;
  const aim=infantryFiringPoint(game,mount,target)??target;
  assert.ok(game.fire(mount,aim));
  game.updateBullets(.6);
  assert.equal(target.state,'death');
 };
 return {game,tank,soldier,lethalRound};
}

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

test('T-90M credits confirmed kills from all three guns to the firing tank only',()=>{
 const {game,tank,soldier,lethalRound}=scene();
 const sibling=game.spawnUnit(0,{kind:'tank',x:950,z:980});
 const first=soldier(),splash=soldier(1,1500,760);
 splash.hp=1;
 lethalRound('cannon',first);
 assert.equal(splash.state,'death');
 assert.equal(tank.t90ConfirmedKills,2);
 lethalRound('coax',soldier());
 lethalRound('remote',soldier());
 assert.equal(tank.t90ConfirmedKills,4);
 assert.equal(t90VeteranStacks(tank),1);

 game.killUnit(first,tank);
 const ally=soldier(0);
 game.killUnit(ally,tank);
 game.killUnit(soldier(),sibling);
 assert.equal(tank.t90ConfirmedKills,4);
 assert.equal(sibling.t90ConfirmedKills,1);

 const late=soldier();late.hp=1;
 tank.remote.cooldown=0;assert.ok(game.fire(tank.remote,infantryFiringPoint(game,tank.remote,late)??late));
 game.updateBullets(.01);
 assert.notEqual(late.state,'death');
 tank.x-=425;
 game.updateBullets(.6);
 assert.equal(late.state,'death');
 assert.equal(tank.t90ConfirmedKills,5);
 assert.equal(t90VeteranStacks(tank),1);
});

test('a T-90M knockdown grants immediate veteran progress and its follow-up finish grants one point total',()=>{
 const {game,tank,soldier}=scene();
 const victim=soldier(),mount=tank.coax;
 for(let i=0;i<3;i++)game.killUnit(soldier(),tank);
 victim.hp=1;game.random=()=>.75;
 assert.ok(game.fire(mount,infantryFiringPoint(game,mount,victim)??victim));game.updateBullets(.6);
 assert.equal(victim.state,'wounded');
 assert.equal(tank.t90ConfirmedKills,4);
 assert.equal(t90VeteranStacks(tank),1);
 game.hit(victim,999,{kind:'bleed'});
 assert.equal(victim.state,'death');
 assert.equal(tank.t90ConfirmedKills,4);

 const finished=soldier();
 game.downUnit(finished,tank);
 game.killUnit(finished,soldier(0));
 assert.equal(tank.t90ConfirmedKills,5);

 const direct=soldier();
 game.downUnit(direct,tank);
 game.killUnit(direct,tank);
 assert.equal(tank.t90ConfirmedKills,6);
});

test('T-90M cannon and coax veteran milestones preserve cooldown progress and combine with low health',()=>{
 const {game,tank,soldier}=scene();
 const target=soldier(1,1800);
 tank.remote.cooldown=Infinity;
 for(let i=0;i<3;i++)game.killUnit(soldier(),tank);
 updateTank(game,tank,0,{fire:true,aim:target});
 assert.equal(tank.cannon.shotInterval,3);
 tank.cannon.cooldown=1.5;
 tank.coax.cooldown=.0625;
 game.killUnit(soldier(),tank);
 updateTank(game,tank,0,{});
 near(tank.cannon.cooldown,1.5/1.03);
 near(tank.coax.cooldown,.0625/1.01);
 assert.equal(tank.cannon.fireRateMultiplier,1.03);

 for(let i=0;i<4;i++)game.killUnit(soldier(),tank);
 tank.cannon.cooldown=tank.coax.cooldown=0;
 updateTank(game,tank,0,{fire:true,aim:target});
 assert.equal(t90VeteranStacks(tank),2);
 near(tank.cannon.shotInterval,3/1.06);
 near(tank.coax.shotInterval,.125/1.02);
 assert.equal(tank.coax.fireRateMultiplier,1.02);
 assert.equal(tank.remote.fireRateMultiplier,1);
 tank.hp=1499;tank.cannon.cooldown=tank.coax.cooldown=0;
 updateTank(game,tank,0,{fire:true,aim:target});
 near(tank.cannon.shotInterval,3/(1.06+.25));
 near(tank.coax.shotInterval,.125/(1.02+.25));
 near(tank.coax.fireRateMultiplier,1.02+.25);
 assert.equal(tank.remote.fireRateMultiplier,1.25);
});

test('T-90M veteran fire rate and roof badge both stay at 50 stacks after 200 infantry kills',()=>{
 const {game,tank,soldier}=scene();
 const target=soldier(1,1800);
 tank.hp=tank.maxHp/2;
 tank.coax.cooldown=tank.remote.cooldown=Infinity;
 tank.t90ConfirmedKills=199;
 updateTank(game,tank,0,{fire:true,aim:target});
 assert.equal(t90VeteranStacks(tank),49);
 near(tank.cannon.shotInterval,3/2.47);
 near(tank.coax.fireRateMultiplier,1.49);

 game.killUnit(soldier(),tank);
 tank.cannon.cooldown=0;
 updateTank(game,tank,0,{fire:true,aim:target});
 assert.equal(t90VeteranStacks(tank),50);
 near(tank.cannon.shotInterval,1.2);
 near(tank.coax.fireRateMultiplier,1.5);

 const renderedBadge=()=>{
  const pixels=[];
  const view={game,rect(...pixel){pixels.push(pixel);}};
  const feedback=drawVehiclePassiveFeedback(view,tank,{top:{x:160,y:160,scale:1}});
  assert.deepEqual(feedback.badges,['t90Veteran']);
  assert.ok(pixels.length>0);
  return pixels;
 };
 const badgeAtCap=renderedBadge();
 tank.cannon.cooldown=.75;
 for(let i=0;i<5;i++)game.killUnit(soldier(),tank);
 updateTank(game,tank,0,{});
 assert.equal(tank.t90ConfirmedKills,205);
 assert.equal(t90VeteranStacks(tank),50);
 assert.equal(tank.cannon.fireRateMultiplier,2.5);
 assert.equal(tank.coax.fireRateMultiplier,1.5);
 near(tank.cannon.cooldown,.75);
 assert.deepEqual(renderedBadge(),badgeAtCap);

 tank.hp=1499;tank.cannon.cooldown=0;
 updateTank(game,tank,0,{fire:true,aim:target});
 near(tank.cannon.shotInterval,3/(2.5+.25));
 near(tank.coax.fireRateMultiplier,1.75);
});

test('each enemy tank or armored support kill adds one stack without consuming unfinished infantry progress',()=>{
 const {game,tank,soldier}=scene();
 for(let i=0;i<2;i++)game.killUnit(soldier(),tank);
 const enemy=game.spawnUnit(1,{kind:'tank',x:1600,z:690});
 game.killUnit(enemy,tank);
 game.killUnit(enemy,tank);
 assert.equal(tank.t90ConfirmedKills,6);
 assert.equal(t90VeteranStacks(tank),1);
 game.state.support.points[1]=1000;
 assert.equal(game.requestSupport(1,'armor',{x:1800,z:685}).ok,true);
 const ifv=game.supports.find(u=>u.vehicleKind==='bradley');
 assert.ok(ifv);
 game.hit(ifv,100000,{attacker:tank.coax,kind:'blast'});
 assert.equal(tank.t90ConfirmedKills,10);
 assert.equal(t90VeteranStacks(tank),2);
 game.killUnit(soldier(),tank);
 game.killUnit(game.spawnUnit(1,{kind:'monster',x:1400,z:700}),tank);
 assert.equal(tank.t90ConfirmedKills,12);
 assert.equal(t90VeteranStacks(tank),3);
});
