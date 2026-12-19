import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {MISSILE_RULES as M,SUPPORTS,SUPPORT_AI_RULES,missilePose,updateTacticalSupport,updateSupportCommander} from '../tactical-support.js';

// This file retains its historical name while testing the replacement support.
function scene(team=0){
 const game=new Game({mode:'Battle',playerTeam:team,leftFaction:'Normal',rightFaction:'Normal',seed:1301});game.units=[];game.covers=[];game.vehicles=[];game.state.nextVehicle=[Infinity,Infinity];game.random=()=>.5;
 const ally=game.spawnUnit(team,{x:1950,z:570}),enemy=game.spawnUnit(1-team,{x:1950,z:570});enemy.hp=enemy.maxHp=100000;
 game.events=[];game.state.support.points[team]=1000;assert.equal(game.requestSupport(team,'missile',{x:1950,z:570}).ok,true);return {game,ally,enemy,call:game.supports[0]};
}
const blasts=g=>g.events.filter(e=>e.type==='explosion'&&e.kind==='missile');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
const arrival=M.WARNING_SECONDS+M.FLIGHT_SECONDS;

test('one missile replaces the artillery purchase and AI slot without preserving a hidden barrage',()=>{
 const {game,call}=scene();assert.deepEqual(Object.keys(game.state.support.readyAt[0]),['missile','armor','tank','a10','incendiary','nuke']);assert.deepEqual(SUPPORT_AI_RULES.PLAN,['missile','armor','tank','a10','incendiary']);
 assert.equal(SUPPORTS.artillery,undefined);assert.equal(game.state.support.readyAt[0].artillery,undefined);const bank=game.state.support.points[0];assert.equal(game.requestSupport(0,'artillery',{x:1950,z:570}).ok,false);assert.equal(game.state.support.points[0],bank);
 assert.equal(SUPPORTS.missile.cost,80);assert.equal(SUPPORTS.missile.cooldown,25);assert.equal(bank,920);assert.equal(game.state.support.readyAt[0].missile,25);
 assert.equal(call.kind,'missile');assert.equal(call.radius,360);assert.equal(call.damage,1500);assert.equal(M.VEHICLE_DAMAGE_MULTIPLIER,2);assert.equal(call.warningSeconds,2);assert.equal(call.flightSeconds,.7);assert.equal(call.shellsRemaining,undefined);assert.equal(call.impacts,0);close(call.life,4.2);
 assert.match(SUPPORTS.missile.description,/2 秒预警/);assert.match(SUPPORTS.missile.description,/飞行 0\.7 秒命中/);
});

test('the single visible flight must reach its ground point before the only explosion deals damage',()=>{
 const {game,enemy,call}=scene(),hp=enemy.hp;
 const frames=count=>{for(let i=0;i<count;i++)updateTacticalSupport(game,1/60);};
 frames(119);assert.equal(enemy.hp,hp);assert.equal(call.launched,false);assert.equal(call.pose.visible,false);assert.ok(call.delay>0);
 frames(1);close(call.age,2);assert.equal(call.launched,true);assert.equal(call.pose.phase,'flight');assert.equal(call.delay,0);close(call.pose.h,M.START_HEIGHT);assert.equal(game.events.filter(e=>e.type==='missileLaunch').length,1);
 frames(21);assert.equal(enemy.hp,hp);close(call.pose.progress,.5);close(call.pose.h,M.START_HEIGHT/2);assert.equal(blasts(game).length,0);
 frames(20);assert.equal(enemy.hp,hp);assert.equal(call.pose.phase,'flight');assert.equal(blasts(game).length,0);
 frames(1);close(call.age,2.7);assert.equal(enemy.hp,hp-1500);assert.equal(call.impacted,true);assert.equal(call.impacts,1);assert.equal(call.pose.visible,false);assert.equal(blasts(game).length,1);assert.equal(blasts(game)[0].supportId,call.id);
 const effect=game.effects.find(e=>e.type==='missileExplosion');assert.ok(effect);assert.equal(effect.radius,360);assert.equal(effect.duration,1.5);assert.equal(game.effects.filter(e=>e.type==='cameraShake'&&e.sourceId===call.id).length,1);
 const after=enemy.hp;updateTacticalSupport(game,10);assert.equal(enemy.hp,after);assert.equal(blasts(game).length,1);assert.equal(game.supports.includes(call),false);
});

test('opposite sides share a finite mirrored trajectory with exact impact coordinates',()=>{
 for(const team of [0,1]){
  const {call}=scene(team),direction=team?-1:1;
  const midFlight=M.WARNING_SECONDS+M.FLIGHT_SECONDS/2;
  for(const age of [-1,0,M.WARNING_SECONDS,midFlight,arrival,9]){const p=missilePose(call,age);assert.ok([p.x,p.z,p.h,p.progress,p.vx,p.vz,p.vh].every(Number.isFinite));assert.ok(p.progress>=0&&p.progress<=1);}
  const first=missilePose(call,M.WARNING_SECONDS),middle=missilePose(call,midFlight),last=missilePose(call,arrival);close(first.x,call.x-direction*650);close(middle.x,call.x-direction*325);close(first.z,call.z-120);close(middle.h,380);
  assert.deepEqual({x:last.x,z:last.z,h:last.h},{x:1950,z:570,h:0});assert.equal(last.phase,'impact');assert.equal(last.visible,false);
 }
});

test('one radial blast uses linear enemy falloff and cannot reach beyond the marked circle',()=>{
 for(const team of [0,1]){
  const {game,enemy}=scene(team),half=game.spawnUnit(1-team,{x:2130,z:570}),inside=game.spawnUnit(1-team,{x:2309,z:570}),edge=game.spawnUnit(1-team,{x:2310,z:570}),outside=game.spawnUnit(1-team,{x:2311,z:570});
  for(const u of [half,inside,edge,outside])u.hp=u.maxHp=100000;
  updateTacticalSupport(game,arrival);assert.equal(enemy.hp,98500);assert.equal(half.hp,99250);close(inside.hp,100000-1500/360);assert.equal(edge.hp,100000);assert.equal(outside.hp,100000);
 }
});

test('friendlies and fixed structures stay safe while an enemy sandbag takes only one impact',()=>{
 const {game,ally}=scene(),hp=ally.hp,friendly={id:'friendly',type:'sandbag',rearDefense:true,team:0,x:1950,z:570,w:92,d:48,h:52,hp:1500,maxHp:1500},enemy={...friendly,id:'enemy',team:1},outside={...enemy,id:'outside',x:2357},fixed={...enemy,id:'fixed',indestructible:true,terrainSolid:true};game.covers=[friendly,enemy,outside,fixed];
 const invulnerable=game.spawnUnit(1,{x:1950,z:570});invulnerable.invulnerable=true;const invulnerableHP=invulnerable.hp;
 updateTacticalSupport(game,arrival);assert.equal(ally.hp,hp);assert.equal(ally.h,0);assert.equal(friendly.hp,1500);assert.equal(enemy.hp,0);assert.equal(outside.hp,1500);assert.equal(fixed.hp,1500);assert.equal(invulnerable.hp,invulnerableHP);
 updateTacticalSupport(game,.5);assert.equal(enemy.hp,0);assert.equal(blasts(game).length,1);
});

test('missile blast reaches actual enemy vehicles through their existing armor multipliers',()=>{
 const {game}=scene(),tank=game.spawnUnit(1,{kind:'tank',x:1950,z:570});game.state.support.points[1]=160;game.requestSupport(1,'armor',{x:1950,z:570});const bradley=game.supports.find(s=>s.kind==='armor');Object.assign(bradley,{x:1950,z:570,phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0,roamPlan:{path:[],replanAt:Infinity}});bradley.cannon.cooldown=Infinity;
 updateTacticalSupport(game,arrival);assert.equal(tank.maxHp-tank.hp,1200);assert.equal(bradley.maxHp-bradley.hp,1950);assert.equal(bradley.destroyed,undefined);
});

test('pause freezes a warning and an in-flight projectile, and victory prevents pending damage',()=>{
 const {game,enemy,call}=scene();game.state.paused=true;updateTacticalSupport(game,5);assert.equal(call.age,0);assert.equal(call.launched,false);assert.equal(enemy.hp,100000);
 game.state.paused=false;updateTacticalSupport(game,M.WARNING_SECONDS+.4);assert.equal(call.pose.phase,'flight');const pose={...call.pose},age=call.age;game.state.paused=true;updateTacticalSupport(game,2);assert.equal(call.age,age);assert.deepEqual(call.pose,pose);
 game.state.paused=false;game.state.winner=0;updateTacticalSupport(game,10);assert.equal(call.age,age);assert.equal(enemy.hp,100000);assert.equal(call.impacts,0);
 game.restart();assert.equal(game.supports.length,0);assert.equal(game.state.support.readyAt[0].missile,0);
});

test('30/60/144 Hz and a whole elapsed step all launch once, impact once and remove the completed call',()=>{
 for(const hz of [30,60,144,0]){const {game,enemy,call}=scene();if(hz)for(let i=0;i<hz*6;i++)updateTacticalSupport(game,1/hz);else updateTacticalSupport(game,6);
  assert.equal(game.events.filter(e=>e.type==='missileLaunch').length,1);assert.equal(blasts(game).length,1);assert.equal(call.impacts,1);assert.equal(enemy.hp,98500);assert.equal(game.supports.includes(call),false);
 }
});

test('edge targets remain on the battlefield and reject invalid coordinates before spending',()=>{
 const {game}=scene();game.supports=[];game.state.support.readyAt[0].missile=0;const before=structuredClone(game.state.support);
 for(const point of [{x:NaN,z:570},{x:1000,z:Infinity},{}])assert.equal(game.requestSupport(0,'missile',point).ok,false);assert.deepEqual(game.state.support,before);
 assert.equal(game.requestSupport(0,'missile',{x:-999,z:99999}).ok,true);const s=game.supports[0];assert.equal(s.x,25);assert.equal(s.z,game.depth-25);updateTacticalSupport(game,arrival);assert.deepEqual(blasts(game).map(e=>({x:e.x,z:e.z})),[{x:25,z:game.depth-25}]);
});

test('the AI missile uses its own points and aims at the densest live group',()=>{
 const {game}=scene();game.units=[];game.supports=[];game.state.support.points=[0,80];game.state.support.ai.plan[1]=SUPPORT_AI_RULES.PLAN.indexOf('missile');
 for(let n=0;n<4;n++)game.spawnUnit(1,{x:3000,z:250+n*160});game.spawnUnit(0,{x:1200,z:570});game.spawnUnit(0,{x:1420,z:570});game.state.time=8;updateSupportCommander(game);
 const call=game.events.find(e=>e.type==='supportAI');assert.ok(call);assert.equal(call.kind,'missile');assert.equal(call.targetCount,2);assert.equal(call.x,1310);assert.equal(call.z,570);assert.equal(game.state.support.points[1],0);assert.equal(game.state.support.readyAt[1].missile,33);
});
