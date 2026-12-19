import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {SUPPORTS,SUPPORT_AI_RULES,supportAccount,updateTacticalSupport,updateSupportCommander} from '../tactical-support.js';
import {A10_RULES as A,normalizeAirstrikeTarget,aircraftPose,aircraftMuzzle,insideAirstrike} from '../air-support.js';
import {drawA10,drawA10Shadow} from '../aircraft-art.js';
import {monsterSpritePose} from '../monster-silhouette.js';

function scene(team=0,target={x:1950,z:570}){
 const game=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1140});game.units=[];game.covers=[];game.vehicles=[];game.state.nextVehicle=[Infinity,Infinity];game.random=()=>.5;game.state.support.points[team]=1000;
 const emitted=[],emit=game.emit;game.emit=function(type,data={}){emitted.push({type,time:this.time,...data});return emit.call(this,type,data);};game.strikeEmissions=emitted;
 const ally=game.spawnUnit(team,{x:500,z:100}),enemy=game.spawnUnit(1-team,{x:3000,z:100});for(const u of game.units)Object.assign(u,{hp:100000,maxHp:100000,grenades:1,grenadeCooldown:Infinity,medkits:Infinity,cooldown:Infinity,action:{type:'hold',targetId:u.id},actionTime:Infinity});
 const result=game.requestSupport(team,'a10',target);return {game,ally,enemy,result,call:game.supports[0]};
}
const shots=(g,key)=>(g.strikeEmissions||g.events).filter(e=>e.type==='shot'&&e.weapon===key);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,`${x} != ${y}`);

test('A-10 selection validates an entire finite rectangle before spending, with unchanged existing prices',()=>{
 const {game,call,result}=scene();assert.equal(result.ok,true);assert.equal(SUPPORTS.a10.cost,220);assert.equal(SUPPORTS.a10.cooldown,50);assert.equal(game.state.support.points[0],780);assert.equal(game.state.support.readyAt[0].a10,50);
 assert.equal(call.width,2090);assert.equal(call.depth,700);assert.deepEqual(SUPPORT_AI_RULES.PLAN.slice(0,4),['missile','armor','tank','a10']);assert.equal(call.planes.length,2);
 assert.deepEqual([SUPPORTS.missile.cost,SUPPORTS.armor.cost,SUPPORTS.tank.cost],[80,160,500]);
 const other=scene();other.game.supports=[];other.game.state.support.readyAt[0].a10=0;const before=structuredClone(other.game.state.support);
 for(const target of [{x:Infinity,z:500},{x:1000,z:NaN},{x:1000,z:500,width:NaN},{x:1000,z:500,width:-10},{x:1000,z:500,depth:0}])assert.equal(other.game.requestSupport(0,'a10',target).ok,false);
 assert.deepEqual(other.game.state.support,before);assert.equal(other.game.requestSupport(0,'a10',{x:1000,z:500}).ok,true);assert.equal(other.game.requestSupport(0,'a10',{x:1000,z:500}).ok,false);
 const monster=scene();monster.game.config.mode='Monster';const bank=monster.game.state.support.points[0];assert.equal(monster.game.requestSupport(0,'a10',{x:1000,z:500}).ok,false);assert.equal(monster.game.state.support.points[0],bank);
});

test('large and tiny dragged rectangles clamp without extending beyond any map edge',()=>{
 for(const [x,z]of [[0,0],[3900,0],[0,1140],[3900,1140]]){
  const r=normalizeAirstrikeTarget({x,z,width:99999,depth:99999},{width:3900,depth:1140});assert.equal(r.width,2090);assert.equal(r.depth,700);assert.ok(r.x-r.width/2>=10&&r.x+r.width/2<=3890);assert.ok(r.z-r.depth/2>=10&&r.z+r.depth/2<=1130);
 }
 const r=normalizeAirstrikeTarget({x:1950,z:570,width:1,depth:1},{width:3900,depth:1140});assert.equal(r.width,240);assert.equal(r.depth,160);
});

test('earlier 1.2-second warning precedes physical gunfire and a launched round descends before damaging its target',()=>{
 const {game,call,enemy}=scene();updateTacticalSupport(game,A.WARNING_SECONDS-.001);assert.equal(call.cannonShots,0);assert.equal(call.rocketShots,0);
 updateTacticalSupport(game,.001);assert.equal(call.cannonShots,1);assert.equal(call.rocketShots,0);const p=call.projectiles[0];assert.equal(p.kind,'cannon');assert.equal(p.h,p.originH);enemy.x=p.targetX;enemy.z=p.targetZ;const hp=enemy.hp;
 updateTacticalSupport(game,p.flightSeconds*.4);assert.equal(enemy.hp,hp);assert.ok(p.h>0&&p.h<p.originH);assert.notEqual(p.x,p.originX);assert.ok(p.trail.length>1);assert.ok(!game.effects.some(e=>e.type==='a10CannonImpact'));
 updateTacticalSupport(game,p.flightSeconds*.6+.00001);assert.equal(enemy.hp,hp-A.CANNON_DAMAGE);assert.ok(game.events.some(e=>e.type==='bulletImpact'&&e.weapon==='A10_GAU8'&&e.targetId===enemy.id));
 const impact=game.effects.find(e=>e.type==='a10CannonImpact'&&e.sourceId===p.id);
 assert.ok(impact);assert.deepEqual([impact.x,impact.z,impact.h,impact.radius,impact.blocked],[p.targetX,p.targetZ,0,p.radius,false]);
 assert.equal(impact.life,1.1);assert.equal(impact.duration,impact.life);
});

test('one complete call produces exactly 229 cannon rounds and twelve rockets per plane, with offset ingress and egress',()=>{
 const {game,call}=scene();updateTacticalSupport(game,A.WARNING_SECONDS+A.PLANE_STAGGER-.001);assert.equal(call.planes[1].cannonShots,0);updateTacticalSupport(game,.001);assert.equal(call.planes[1].cannonShots,1);
 for(let i=0;i<420;i++)updateTacticalSupport(game,1/60);
 assert.deepEqual(call.planes.map(p=>p.cannonShots),[229,229]);assert.deepEqual(call.planes.map(p=>p.rocketShots),[12,12]);assert.equal(shots(game,'A10_GAU8').length,458);assert.equal(shots(game,'A10_Rocket').length,24);assert.equal(call.impacts,482);assert.equal(call.projectiles.length,0);assert.equal(game.supports.includes(call),false);
 assert.equal(aircraftPose(call,0,-.1).visible,false);assert.equal(aircraftPose(call,0,1).visible,true);assert.equal(aircraftPose(call,0,A.WARNING_SECONDS+A.RUN_SECONDS/2).phase,'strafing');assert.equal(aircraftPose(call,0,A.WARNING_SECONDS+A.RUN_SECONDS+.5).phase,'egress');assert.equal(aircraftPose(call,0,8).visible,false);
});

test('a rocket reaches the selected ground point after flight, damages enemy armor and sandbags, and protects friends and rectangle exterior',()=>{
 const {game,call,ally,enemy}=scene();updateTacticalSupport(game,A.WARNING_SECONDS+A.RUN_SECONDS*A.ROCKET_START_FRACTION);const rocket=call.projectiles.find(p=>p.kind==='rocket');assert.ok(rocket);
 ally.x=enemy.x=rocket.targetX;ally.z=enemy.z=rocket.targetZ;
 const outside=game.spawnUnit(1,{x:call.x-call.width/2-.01,z:rocket.targetZ});outside.hp=outside.maxHp=100000;
 const tank=game.spawnUnit(1,{kind:'tank',x:rocket.targetX+25,z:rocket.targetZ}),bag={id:'bag',team:1,type:'sandbag',rearDefense:true,x:rocket.targetX,z:rocket.targetZ,w:92,d:48,h:52,hp:1500,maxHp:1500},friendly={...bag,id:'friendbag',team:0},outsideBag={...bag,id:'outsidebag',x:outside.x,w:1};game.covers=[bag,friendly,outsideBag];
 const allyHp=ally.hp,enemyHp=enemy.hp,tankHp=tank.hp;call.projectiles=call.projectiles.filter(p=>p===rocket);for(const p of call.planes){p.cannonShots=A.CANNON_ROUNDS_PER_PLANE;p.rocketShots=A.ROCKETS_PER_PLANE;}
 updateTacticalSupport(game,rocket.flightSeconds+.001);assert.ok(enemy.hp<enemyHp);assert.ok(tank.hp<tankHp);assert.ok(bag.hp<1500);assert.equal(ally.hp,allyHp);assert.equal(friendly.hp,1500);assert.equal(outside.hp,100000);assert.equal(outsideBag.hp,1500);
 assert.ok(game.events.some(e=>e.type==='explosion'&&e.kind==='a10'&&e.weapon==='A10_Rocket'&&e.radius===180));
});

test('downed infantry is transparent to the GAU-8 and actually occupied cover retains its seventy-five percent interception',()=>{
 const {game,call,enemy}=scene();updateTacticalSupport(game,A.WARNING_SECONDS);const p=call.projectiles[0];enemy.x=p.targetX;enemy.z=p.targetZ;enemy.state='wounded';enemy.bleedTime=10;const healthy=game.spawnUnit(1,{x:p.targetX+3,z:p.targetZ});healthy.hp=10000;healthy.maxHp=10000;
 const bag={id:'occupied',team:1,type:'sandbag',rearDefense:true,x:p.targetX+3,z:p.targetZ,w:92,d:48,h:52,hp:1500,maxHp:1500};game.covers=[bag];healthy.covering={coverId:bag.id,x:healthy.x,z:healthy.z};game.random=()=>.74;
 call.projectiles=[p];for(const plane of call.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A.ROCKETS_PER_PLANE;}updateTacticalSupport(game,p.flightSeconds+.001);assert.equal(healthy.hp,10000);assert.equal(bag.hp,1500-A.CANNON_DAMAGE);assert.equal(enemy.bleedTime,10);
 assert.ok(game.effects.some(e=>e.type==='a10CannonImpact'&&e.sourceId===p.id&&e.blocked));
 const second=scene(),s=second.call;updateTacticalSupport(second.game,A.WARNING_SECONDS);const b=s.projectiles[0];second.enemy.x=b.targetX;second.enemy.z=b.targetZ;second.enemy.covering={coverId:'pass',x:b.targetX,z:b.targetZ};second.game.covers=[{...bag,id:'pass',x:b.targetX,z:b.targetZ,hp:1500}];second.game.random=()=>.75;s.projectiles=[b];for(const plane of s.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A.ROCKETS_PER_PLANE;}const before=second.enemy.hp;updateTacticalSupport(second.game,b.flightSeconds+.001);assert.equal(second.enemy.hp,before-A.CANNON_DAMAGE);
});

test('a GAU-8 round hits one direct target and damages other hostiles within 64 units with falloff',()=>{
 const {game,call,ally,enemy}=scene(0,{x:1950,z:570,width:1900});
 updateTacticalSupport(game,A.WARNING_SECONDS);
 const p=call.projectiles[0],hp=100000,sign=Math.sign(call.z-p.targetZ)||1;
 const place=(x,z)=>Object.assign(game.spawnUnit(1,{x,z}),{hp,maxHp:hp});
 Object.assign(enemy,{x:p.targetX,z:p.targetZ});
 Object.assign(ally,{x:p.targetX+4,z:p.targetZ});
 const nearBy=place(p.targetX,p.targetZ+12*sign),farther=place(p.targetX,p.targetZ+48*sign);
 const beyond=place(p.targetX,p.targetZ+65*sign),outside=place(call.x-call.width/2-.1,p.targetZ);
 assert.ok(Math.hypot(outside.x-p.targetX,outside.z-p.targetZ)<64);
 for(const plane of call.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A.ROCKETS_PER_PLANE;}
 updateTacticalSupport(game,p.flightSeconds+.001);
 assert.equal(enemy.hp,hp-360,'the direct hit is not counted twice');
 near(hp-nearBy.hp,108*(1-12/64));
 near(hp-farther.hp,108*(1-48/64));
 for(const safe of [ally,beyond,outside])assert.equal(safe.hp,hp);
});

function monsterCannonRound(){
 const game=new Game({mode:'Monster',playerFaction:'US',seed:282});
 Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],events:[]});
 game.random=()=>.5;
 game.state.support.points[supportAccount(game,0,'US').slot]=1000;
 assert.ok(game.requestSupport(0,'a10',{x:game.width*.56,z:game.depth/2},'US').ok);
 const [call]=game.supports;
 updateTacticalSupport(game,call.warningSeconds);
 const [round]=call.projectiles;
 assert.equal(round.weapon,'A10_GAU8');
 for(const plane of call.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A.ROCKETS_PER_PLANE;}
 return {game,round};
}

test('GAU-8 counts monster silhouette columns beyond the old center radius once per shell',()=>{
 for(const variant of ['walker','runner','brute','titan','overlord']){
  const {game,round}=monsterCannonRound();
  const target=game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant:variant,x:round.targetX,z:round.targetZ});
  const {silhouette,scaleX,scaleY,facing}=monsterSpritePose(target,game.time);
  const front=facing<0?-silhouette.right:silhouette.left;
  const offset=front*scaleX*.9;
  assert.ok(-offset>round.radius,variant);
  target.x=round.targetX-offset;
  const localX=offset*facing/scaleX;
  const row=silhouette.rows.findIndex(spans=>spans?.some((edge,i)=>i%2===0&&localX>=edge&&localX<=spans[i+1]));
  assert.ok(row>=0,variant);
  const before=target.hp;
  updateTacticalSupport(game,round.flightSeconds+.001);
  assert.equal(before-target.hp,A.CANNON_DAMAGE,variant);
  const contact=game.events.find(e=>e.type==='bulletImpact'&&e.weapon==='A10_GAU8');
  assert.equal(contact.targetId,target.id,variant);
  near(contact.h,-(silhouette.top+row+.5)*scaleY);
  assert.ok(game.effects.some(e=>e.type==='blood'&&e.x===contact.x&&e.z===contact.z&&e.h===contact.h),variant);
 }
});

test('GAU-8 uses splash falloff where a round passes outside the monster footprint',()=>{
 const {game,round}=monsterCannonRound();
 const target=game.spawnUnit(game.state.monsterTeam,{kind:'monster',monsterVariant:'runner',x:round.targetX,z:round.targetZ});
 const offset=target.radius+1,before=target.hp;
 target.z+=offset;
 assert.ok(offset<round.radius);
 updateTacticalSupport(game,round.flightSeconds+.001);
 near(before-target.hp,A.CANNON_DAMAGE*A.CANNON_SPLASH_MULTIPLIER*(1-offset/A.CANNON_SPLASH_RADIUS));
 assert.ok(!game.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id));
});

test('moving out of an airborne round landing spot avoids the hit and opposite teams fly in opposite directions',()=>{
 for(const team of [0,1]){
  const {game,call,enemy}=scene(team);updateTacticalSupport(game,A.WARNING_SECONDS);const p=call.projectiles[0];enemy.x=p.targetX;enemy.z=p.targetZ+A.CANNON_SPLASH_RADIUS+1;const hp=enemy.hp;updateTacticalSupport(game,p.flightSeconds+.001);assert.equal(enemy.hp,hp);
  const a=aircraftPose(call,0,2.1),b=aircraftPose(call,0,3.1);assert.equal(a.direction,team?-1:1);assert.ok((b.x-a.x)*a.direction>0);assert.ok(call.projectiles.every(p=>insideAirstrike(call,{x:p.targetX,z:p.targetZ})));
 }
});

test('one large step resolves all launches and impacts identically to small steps before retiring the call',()=>{
 const large=scene(),small=scene();updateTacticalSupport(large.game,9);for(let i=0;i<540;i++)updateTacticalSupport(small.game,1/60);
 for(const g of [large.game,small.game]){assert.equal(shots(g,'A10_GAU8').length,458);assert.equal(shots(g,'A10_Rocket').length,24);assert.equal(g.strikeEmissions.filter(e=>e.type==='explosion'&&e.kind==='a10').length,24);assert.equal(g.supports.length,0);}
 assert.equal(large.call.impacts,small.call.impacts);assert.deepEqual(large.call.planes.map(p=>p.cannonShots),small.call.planes.map(p=>p.cannonShots));
});

test('aircraft gun kills credit the firing team once and later rounds cannot farm an already dead victim',()=>{
 const {game,call,enemy}=scene();updateTacticalSupport(game,A.WARNING_SECONDS);const p=call.projectiles[0];enemy.x=p.targetX;enemy.z=p.targetZ;enemy.hp=40;enemy.maxHp=200;game.random=()=>.1;const points=game.state.support.points[0];
 updateTacticalSupport(game,p.flightSeconds+.001);assert.equal(enemy.state,'death');assert.equal(game.state.support.points[0],points+20);assert.equal(enemy.lastDamageTeam,0);
 updateTacticalSupport(game,7);assert.equal(game.state.support.points[0],points+20);
});

test('pause freezes aircraft and rounds, victory clears the entire active strike, and restart resets its cooldown',()=>{
 const {game,call}=scene();updateTacticalSupport(game,2.1);const age=call.age,positions=structuredClone(call.projectiles);game.state.paused=true;updateTacticalSupport(game,1);assert.equal(call.age,age);assert.deepEqual(call.projectiles,positions);
 game.state.paused=false;game.state.winner=0;game.tick(1/60,{});assert.equal(game.supports.length,0);game.restart();assert.equal(game.state.support.readyAt[0].a10,0);assert.equal(game.supports.length,0);
});

test('opponent A-10 uses its own points, bounded dense rectangle, opening delay and real cooldown',()=>{
 const {game}=scene();game.supports=[];game.state.support.points=[1000,220];game.state.support.ai.plan[1]=3;game.state.time=7.99;updateSupportCommander(game);assert.equal(game.supports.length,0);
 game.units.find(u=>u.team===0).x=950;
 game.state.support.autoEnabled[0]={};
 game.state.time=8;updateSupportCommander(game);const call=game.supports[0];assert.equal(call.kind,'a10');assert.equal(call.team,1);assert.equal(game.state.support.points[0],1000);assert.equal(game.state.support.points[1],0);assert.equal(game.state.support.readyAt[1].a10,58);assert.ok(call.x-call.width/2>=10&&call.z-call.depth/2>=10);assert.ok(game.events.some(e=>e.type==='supportAI'&&e.kind==='a10'&&e.cost===220));
});

test('pixel A-10 exposes its real gun and two rocket mounts, twin engines and fins without drawing invisible planes',()=>{
 const {call}=scene(),age=2.4,plane={...aircraftPose(call,0,age),lastCannonShotAt:age,lastRocketShotAt:age},rects=[];
 const c=new Proxy({fillRect:(...v)=>rects.push(v)}, {get:(o,k)=>k in o?o[k]:()=>{}}),r={ctx:c,clock:age,game:{time:age},project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),snap:Math.round,shadow:()=>{}};
 assert.equal(drawA10(r,{...plane,visible:false}),null);assert.equal(rects.length,0);const art=drawA10(r,plane);assert.equal(art.engineCount,2);assert.equal(art.tailFinCount,2);assert.equal(art.wingPylons,10);assert.deepEqual(art.nose,aircraftMuzzle(plane));assert.deepEqual(art.rocketMounts,[aircraftMuzzle(plane,'rocket',0),aircraftMuzzle(plane,'rocket',1)]);assert.ok(rects.length>150);assert.ok(art.nose.x-plane.x>140);
});

test('aircraft shadow is one faint aircraft-shaped fill, and the airborne art never lays a rectangular ground shadow over soldiers',()=>{
 const {call}=scene(),plane=aircraftPose(call,0,3),calls=[];
 const c=new Proxy({}, {get:(o,k)=>k in o?o[k]:(...args)=>calls.push([k,...args]),set:(o,k,v)=>(o[k]=v,true)}),r={ctx:c,clock:3,game:{time:3},project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),snap:Math.round,shadow:()=>{throw new Error('ground shadow must be rendered separately');}};
 assert.equal(drawA10Shadow(r,{...plane,visible:false}),null);assert.equal(calls.length,0);const shadow=drawA10Shadow(r,plane);assert.equal(shadow.opacity,.13);assert.ok(shadow.parts>5);assert.equal(calls.filter(a=>a[0]==='fill').length,1);assert.equal(calls.filter(a=>a[0]==='rect').length,shadow.parts);assert.equal(calls.some(a=>a[0]==='fillRect'),false);drawA10(r,plane);
});
