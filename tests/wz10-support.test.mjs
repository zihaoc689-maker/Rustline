import test from 'node:test';
import assert from 'node:assert/strict';
import {insideAirstrike} from '../air-support.js';
import {Game} from '../engine.js';
import {drawWz10,drawWz10Rocket} from '../aircraft-art.js';
import {drawIndependentMissileSmoke} from '../missile-art.js';
import {arcadeMissileArc,arcadeMissilePace} from '../missile-support.js';
import {missileSmokeAlpha,updateMissileSmoke,MISSILE_SMOKE_RULES,WZ10_ROCKET_SMOKE_RULES,WZ10_HEAVY_MISSILE_SMOKE_RULES} from '../missile-smoke.js';
import {Renderer} from '../renderer.js';
import {WZ10_PATTERN,WZ10_RULES,normalizeWz10Target,createWz10Support,updateWz10Support,wz10CannonPose,wz10Muzzle,wz10Pose} from '../wz10-support.js';

function fixture(units=[]){
 const events=[],effects=[],hits=[];
 const game={id:0,width:3800,depth:1500,time:0,units,covers:[],state:{paused:false,winner:null},random:()=>.5,
  emit:(type,data)=>events.push({type,...data}),effect:(type,point,data)=>effects.push({type,...point,...data}),
  hit:(unit,amount,attack)=>{unit.hp-=amount;hits.push({unit,amount,attack});}};
 return {game,events,effects,hits};
}

function advance(game,s,ending,step){
 const clock=game instanceof Game?game.state:game;
 while(s.age<ending-1e-8){const dt=Math.min(step,ending-s.age);clock.time+=dt;s.age+=dt;updateWz10Support(game,s,dt);}
}

const enemy=(x,z,team=1)=>({id:201,x,z,team,h:0,hp:1000000,state:'idle'});
const flightStep=1/60;
const skipCannon=s=>s.planes.forEach(p=>p.cannonSlot=WZ10_RULES.CANNON_ROUNDS);
const skipRockets=s=>s.planes.forEach(p=>p.rocketSlot=WZ10_RULES.ROCKETS);
const skipHeavy=s=>s.planes.forEach(p=>p.heavyMissileShots=WZ10_RULES.HEAVY_MISSILES);

test('two gunships enter and exit beyond opposite boundaries around ten seconds of coverage',()=>{
 for(const team of [0,1]){
  const {game,events}=fixture([enemy(1700,650,1-team)]);
  const s=createWz10Support(game,team,{x:1700,z:650,width:840,depth:420},1,'Pacific');
  assert.equal(s.planes.length,2);
  assert.equal(s.ownerFaction,'Pacific');
  assert.equal(s.attackPattern,WZ10_PATTERN);
  assert.equal(s.fireEnd-s.fireStart,10);
  assert.equal(s.departureAt,s.fireEnd);
  assert.equal(new Set(s.planes.map(({x})=>x)).size,2);
  assert.equal(new Set(s.planes.map(({z})=>z)).size,2);
  for(const {index} of s.planes){
   const first=wz10Pose(s,0,index);
   assert.ok(team===0?first.x<0:first.x>game.width);
   assert.equal(first.phase,'ingress');
   assert.equal(wz10Pose(s,s.fireStart,index).phase,'covering');
   assert.equal(wz10Pose(s,s.departureAt+.001,index).phase,'egress');
   const end=wz10Pose(s,s.exitAt,index);
   assert.equal(end.visible,false);
   assert.ok(team===0?end.x>=game.width+WZ10_RULES.FIELD_MARGIN:end.x<=-WZ10_RULES.FIELD_MARGIN);
  }
  advance(game,s,s.fireStart-.001,.16);
  assert.equal(events.length,0);
  advance(game,s,s.life,.27);
  assert.equal(s.cannonShots,186);
  assert.equal(s.rocketShots,80);
  assert.equal(s.heavyMissileShots,8);
  assert.equal(s.impacts,274);
  assert.equal(s.projectiles.length,0);
  const shots=events.filter(e=>e.type==='shot'&&e.weapon!=='WZ10_HeavyMissile');
  assert.ok(shots.every(e=>e.firedAt>=s.fireStart-1e-8&&e.firedAt<s.fireEnd&&e.unitId===s.planes[e.planeIndex].id));
  for(const {id} of s.planes){
   assert.equal(shots.filter(e=>e.weapon==='WZ10_Cannon'&&e.unitId===id).length,WZ10_RULES.CANNON_ROUNDS);
   assert.equal(shots.filter(e=>e.weapon==='WZ10_Rocket'&&e.unitId===id).length,WZ10_RULES.ROCKETS);
  }
  assert.ok(events.filter(e=>e.type!=='shot').every(e=>insideAirstrike(s,e)));
 }
});

test('the firing line stays ahead of the selected rectangle even at either map edge',()=>{
 for(const team of [0,1]){
  for(const x of [0,1900,3800]){
   const {game,events}=fixture();
   const s=createWz10Support(game,team,{x,z:750,width:99999,depth:99999},1);
   game.units.push(enemy(s.x,s.z,1-team));
   const direction=team===0?1:-1,nearEdge=s.x-direction*s.width/2;
   for(const {index} of s.planes){
    let last=wz10Pose(s,0,index).x;
    for(let age=.1;age<s.exitAt;age+=.1){
     const pose=wz10Pose(s,age,index);
     assert.ok(direction*(pose.x-last)>=-1e-7);
     if(pose.phase==='covering')assert.ok(direction*(nearEdge-pose.x)>=WZ10_RULES.FIRE_END_STANDOFF-1e-7);
     last=pose.x;
    }
   }
   advance(game,s,s.life,.13);
   const shots=events.filter(event=>event.type==='shot'&&event.weapon!=='WZ10_HeavyMissile');
   assert.equal(shots.length,266);
   assert.ok(shots.every(event=>direction*(nearEdge-event.x)>100));
   assert.equal(s.projectiles.length,0);
  }
 }
});

test('WZ10 takes another 25 percent longer to enter and leave, including short transits',()=>{
 const {game}=fixture();
 assert.equal(WZ10_RULES.APPROACH_SPEED,1184*.8);
 const short=new Set();
 for(const team of [0,1]){
  for(const x of [140,game.width/2,game.width-140]){
   const mission=createWz10Support(game,team,{x,z:750,width:240,depth:420},1);
   const {entryX,firstFireX,lastFireX,exitX}=mission.route;
   const approachDistance=Math.abs(firstFireX-entryX),exitDistance=Math.abs(exitX-lastFireX);
   const oldApproach=Math.max(1.953125,approachDistance/1184),oldExit=Math.max(2.1875,exitDistance/1184);
   if(oldApproach===1.953125)short.add('ingress');
   if(oldExit===2.1875)short.add('egress');
   assert.ok(Math.abs(mission.fireStart-oldApproach*1.25)<1e-8);
   assert.ok(Math.abs((mission.exitAt-mission.departureAt)-oldExit*1.25)<1e-8);
   assert.ok(Math.abs((mission.fireEnd-mission.fireStart)-10)<1e-8);
   assert.equal(wz10Pose(mission,oldApproach).phase,'ingress');
   assert.equal(wz10Pose(mission,mission.departureAt+oldExit).phase,'egress');
  }
 }
 assert.deepEqual(short,new Set(['ingress','egress']));
});

test('WZ10 starts at its maximum selection and dispatches those bounds',()=>{
 const game=new Game({mode:'Battle',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:225});
 const target={x:game.width/2,z:game.depth/2,width:99999,depth:99999};
 const expected=normalizeWz10Target(target,game);
 const defaultTarget=normalizeWz10Target({x:target.x,z:target.z},game);
 assert.deepEqual(defaultTarget,expected);
 assert.equal(expected.width,2025);
 assert.equal(expected.depth,Math.min(game.depth-20,1237.5));
 game.state.support.points[0]=300;
 assert.ok(game.requestSupport(0,'incendiary',{x:target.x,z:target.z}).ok);
 const s=game.supports.find(s=>s.attackPattern===WZ10_PATTERN);
 assert.ok(s);
 assert.deepEqual({x:s.x,z:s.z,width:s.width,depth:s.depth},expected);
});

test('the rectangle stays on-map and confines cannon and rocket damage to hostiles inside it',()=>{
 const outside={id:1,team:1,x:910.1,z:500,hp:30000},friendly={id:2,team:0,x:830,z:510,hp:30000};
 const enemy={id:3,team:1,x:830,z:510,hp:30000},tall={id:4,team:1,x:830,z:510,h:150,hp:30000};
 const {game,hits}=fixture([outside,friendly,enemy,tall]);
 const s=createWz10Support(game,0,{x:510,z:500,width:800,depth:500},1);
 skipHeavy(s);
 advance(game,s,s.life,.04);
 assert.ok(hits.length>0);
 assert.ok(hits.every(h=>h.unit===enemy));
 assert.ok(hits.some(h=>h.attack.kind==='blast')&&hits.some(h=>h.attack.kind==='bullet'));
 const edge=createWz10Support(game,1,{x:-50,z:0,width:960,depth:500},2);
 assert.ok(edge.x-edge.width/2>=0&&edge.z-edge.depth/2>=0);
 assert.equal(createWz10Support(game,0,{x:500,z:500,width:-2},3),null);
});

test('WZ10 sights live hostiles anywhere in the box and fires fixed, straight rockets',()=>{
 const friendly={id:1,team:0,x:900,z:350,hp:20000},outside={id:2,team:1,x:500,z:500,hp:20000};
 const enemy={id:3,team:1,x:2600,z:1020,hp:20000};
 const {game,events,effects}=fixture([friendly,outside,enemy]);
 const s=createWz10Support(game,0,{x:1800,z:700,width:1900,depth:1150},1);
 advance(game,s,s.fireStart+.22,.02);
 const shots=events.filter(e=>e.type==='shot');
 assert.ok(shots.length>4&&shots.every(shot=>shot.targetId===enemy.id&&shot.aimX===enemy.x&&shot.aimZ===enemy.z));
 const cannon=shots.filter(shot=>shot.weapon==='WZ10_Cannon');
 assert.ok(cannon.every(shot=>insideAirstrike(s,{x:shot.targetX,z:shot.targetZ})));
 const deviations=cannon.map(shot=>Math.hypot(shot.targetX-shot.aimX,shot.targetZ-shot.aimZ));
 assert.ok(Math.max(...deviations)>40&&deviations.every(distance=>distance<=WZ10_RULES.CANNON_SPREAD_CAP));
 const rocket=s.projectiles.find(p=>p.weapon==='WZ10_Rocket'),launchX=rocket.targetX,launchZ=rocket.targetZ;
 const offset=Math.hypot(launchX-enemy.x,launchZ-enemy.z);
 assert.ok(offset>0&&offset<=WZ10_RULES.ROCKET_SPREAD_RADIUS);
 enemy.x=2300;enemy.z=950;
 advance(game,s,s.fireStart+.40,.03);
 assert.equal(rocket.targetX,launchX);assert.equal(rocket.targetZ,launchZ);
 assert.ok(s.projectiles.some(p=>p!==rocket&&p.kind==='rocket'&&p.aimX===enemy.x&&p.aimZ===enemy.z));
 const t=(s.age-rocket.bornAt)/rocket.flightSeconds;
 for(const [actual,expected] of [[rocket.x,rocket.origin.x+(launchX-rocket.origin.x)*t],
  [rocket.z,rocket.origin.z+(launchZ-rocket.origin.z)*t],[rocket.h,rocket.origin.h*(1-t)]]){
  assert.ok(Math.abs(actual-expected)<1e-7);
 }
 advance(game,s,s.fireStart+3,.04);
 assert.ok(effects.some(e=>e.type==='cannonExplosion'&&e.weapon==='BMPTAutocannon'&&e.duration===.34));
 assert.ok(events.some(e=>e.type==='explosion'&&e.weapon==='WZ10_Cannon'&&e.radius===WZ10_RULES.CANNON_RADIUS));
});

test('only WZ10 cannon rounds use the BMPT cannon tracer inside an airstrike',()=>{
 const {game}=fixture([enemy(1750,660)]);
 const s=createWz10Support(game,0,{x:1750,z:660},1);
 advance(game,s,s.fireStart+.15,.015);
 const cannon=s.projectiles.find(p=>p.kind==='cannon'),rocket=s.projectiles.find(p=>p.kind==='rocket');
 const colors=[];
 const ctx={save(){},restore(){},translate(){},rotate(){},scale(){},fillRect(){colors.push(this.fillStyle);}};
 const renderer={ctx,snap:Math.round,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),
  line:(a,b,color)=>{assert.ok(Number.isFinite(a.y)&&Number.isFinite(b.y));colors.push(color);},rect(){}};
 Renderer.prototype.airstrike.call(renderer,{attackPattern:WZ10_PATTERN,projectiles:[cannon,rocket]});
 assert.ok(colors.includes('#db834c')&&colors.includes('#f57d36')&&colors.includes('#fff2ab'));
 const painted=drawWz10Rocket(renderer,rocket);
 assert.ok(painted.flameLength>=37&&Number.isFinite(painted.angle));
 assert.deepEqual(painted.screenTip,renderer.project(rocket.x,rocket.z,rocket.h));
});

test('each WZ10 fires 93 cannon rounds and 40 rockets at the original firing rates',()=>{
 const {game,events}=fixture([enemy(2340,638)]);
 const support=createWz10Support(game,0,{x:2340,z:638,width:1900,depth:1200},3);
 advance(game,support,support.fireStart+.32,.01);
 const cannon=support.projectiles.find(p=>p.kind==='cannon');
 assert.ok(Math.abs(Math.hypot(cannon.aimDistance,cannon.origin.h)/cannon.flightSeconds-3500)<1e-6);
 advance(game,support,support.life,.07);
 for(const [weapon,total,rate,roundsPerBurst,cycle] of [['WZ10_Cannon',186,24,22,2.4],['WZ10_Rocket',80,12,8,2]]){
  const launches=events.filter(e=>e.type==='shot'&&e.weapon===weapon);
  assert.equal(launches.length,total);
  assert.ok(Math.abs(launches[1].firedAt-launches[0].firedAt-1/rate)<1e-7);
  assert.ok(launches.at(-1).firedAt<support.fireEnd);
  for(const plane of support.planes){
   const own=launches.filter(e=>e.planeIndex===plane.index);
   assert.equal(own.length,total/2);
   assert.ok(own.slice(1).every((shot,index)=>{
    const interval=2/rate;
    const gap=(index+1)%roundsPerBurst===0?cycle-(roundsPerBurst-1)*interval:interval;
    return Math.abs(shot.firedAt-own[index].firedAt-gap)<1e-7;
   }));
  }
 }
 const rockets=events.filter(e=>e.type==='shot'&&e.weapon==='WZ10_Rocket');
 const deviations=rockets.map(shot=>Math.hypot(shot.targetX-shot.aimX,shot.targetZ-shot.aimZ));
 assert.ok(rockets.every(shot=>insideAirstrike(support,{x:shot.targetX,z:shot.targetZ})));
 assert.equal(WZ10_RULES.ROCKET_SPREAD_RADIUS,200);
 assert.ok(deviations.every(distance=>distance<=WZ10_RULES.ROCKET_SPREAD_RADIUS));
 assert.ok(deviations.filter(distance=>distance>112).length>=50);
 assert.ok(Math.max(...deviations)>190);
 const sectors=Array.from({length:6},()=>[]);
 for(const [i,shot]of rockets.entries()){
  const angle=Math.atan2(shot.targetZ-shot.aimZ,shot.targetX-shot.aimX);
  const sector=Math.floor((angle+Math.PI)*3/Math.PI)%sectors.length;
  sectors[sector].push(deviations[i]);
 }
 assert.ok(sectors.every(distances=>Math.min(...distances)<106&&Math.max(...distances)>160));
 assert.equal(support.fireEnd-support.fireStart,10);
});

test('cannon and rockets obey independent pauses even when an update spans several bursts',()=>{
 const run=step=>{
  const {game,events}=fixture([enemy(2000,750)]);
  const s=createWz10Support(game,0,{x:2000,z:750},4);
  skipHeavy(s);
  advance(game,s,s.life,step);
  return events.filter(event=>event.type==='shot').map(({weapon,planeIndex,firedAt})=>
   ({weapon,planeIndex,offset:Math.round((firedAt-s.fireStart)*1e8)/1e8}));
 };
 const shots=run(flightStep);
 assert.deepEqual(run(3.1),shots);
 assert.equal(shots.length,266);
 const cannon=shots.filter(shot=>shot.weapon==='WZ10_Cannon'),rockets=shots.filter(shot=>shot.weapon==='WZ10_Rocket');
 for(const [launches,period,duration,counts] of [[cannon,2.4,1.8,[22,22,22,22,5]],[rockets,2,4/3,[8,8,8,8,8]]]){
  for(const [cycle,count] of counts.entries()){
   const start=cycle*period,end=start+duration;
   assert.ok(!launches.some(({offset})=>offset>=end-1e-8&&offset<start+period-1e-8));
   for(const index of [0,1])assert.equal(launches.filter(({planeIndex,offset})=>
    planeIndex===index&&offset>=start-1e-8&&offset<end-1e-8).length,count);
  }
 }
 assert.ok(cannon.some(({offset})=>offset>4/3&&offset<1.8));
 assert.ok(rockets.some(({offset})=>offset>4.2&&offset<4.8));
});

test('WZ10 cannon scatters farther while a full burst still hits a distant target',()=>{
 const infantry={...enemy(2820,750),kind:'human'};
 const {game,events,hits}=fixture([infantry]);
 const support=createWz10Support(game,0,{x:1900,z:750,width:2025,depth:1100},3);
 skipRockets(support);
 advance(game,support,support.fireEnd-.001,.02);
 skipHeavy(support);
 advance(game,support,support.fireEnd+1,.02);
 const rounds=events.filter(event=>event.type==='shot'&&event.weapon==='WZ10_Cannon');
 const spread=rounds.map(round=>Math.hypot(round.targetX-round.aimX,round.targetZ-round.aimZ));
 assert.equal(rounds.length,186);
 assert.ok(Math.max(...spread)>110);
 assert.ok(spread.every(radius=>radius<=119.6&&Number.isFinite(radius)));
 assert.ok(rounds.every(round=>insideAirstrike(support,{x:round.targetX,z:round.targetZ})));
 assert.ok(hits.length>=13&&hits.length<54);
 assert.ok(hits.every(hit=>hit.unit===infantry&&hit.amount===240));
});

test('WZ10 cannon boosts only direct infantry and monster damage',()=>{
 const cases=[
  {kind:'human',damage:240},
  {kind:'human',supportRole:'heavy',damage:240},
  {kind:'monster',damage:240},
  {kind:'tank',damage:160},
  {kind:'armor',vehicleKind:'bradley',damage:160},
  {kind:'human',covering:{coverId:42},damage:0,coverDamage:160},
 ];
 for(const {damage,coverDamage=0,...traits} of cases){
  const unit={...enemy(1900,750),...traits};
  const {game,hits}=fixture([unit]);
  const cover={id:42,hp:1000};
  game.covers=[cover];
  game.blocksCoverFor=()=>true;
  game.damageCover=(target,amount)=>target.hp-=amount;
  const support=createWz10Support(game,0,{x:1900,z:750,width:1600,depth:900},4);
  skipRockets(support);
  advance(game,support,support.fireStart+.005,.01);
  const [round]=support.projectiles;
  assert.equal(round.weapon,'WZ10_Cannon');
  skipCannon(support);
  Object.assign(unit,{x:round.targetX,z:round.targetZ});
  const hp=unit.hp;
  advance(game,support,round.bornAt+round.flightSeconds+.01,.01);
  assert.equal(hp-unit.hp,damage,JSON.stringify(traits));
  assert.equal(1000-cover.hp,coverDamage,JSON.stringify(traits));
  assert.equal(hits.every(hit=>hit.attack.kind==='bullet'),true);
  assert.equal(support.impacts,1);
 }
});

test('WZ10 straight rocket damage falls 20 percent against infantry, tanks and armored cars',()=>{
 const infantry=enemy(1900,750);
 const {game,events,hits}=fixture([infantry]);
 const support=createWz10Support(game,0,{x:1900,z:750,width:1600,depth:900},3);
 skipCannon(support);
 advance(game,support,support.fireStart+.075,.01);
 const rocket=support.projectiles.find(p=>p.kind==='rocket');
 assert.ok(rocket);
 skipRockets(support);
 const x=rocket.targetX+WZ10_RULES.ROCKET_RADIUS/2,z=rocket.targetZ;
 Object.assign(infantry,{x,z});
 const tank={...enemy(x,z),id:202,kind:'tank'};
 const armor={...enemy(x,z),id:203,kind:'armor',vehicleKind:'bradley'};
 game.units.push(tank,armor);
 advance(game,support,rocket.bornAt+rocket.flightSeconds+.02,.01);
 assert.equal(events.filter(event=>event.type==='explosion'&&event.weapon==='WZ10_Rocket').length,1);
 assert.deepEqual(hits.map(({unit,amount})=>[unit.id,amount]),[[201,252],[202,756],[203,756]]);
});

test('WZ10 straight rockets keep 3600 game units per second on near and far shots in either direction',()=>{
 assert.equal(WZ10_RULES.ROCKET_SPEED,3600);
 for(const team of [0,1])for(const width of [240,2025]){
  const direction=team?-1:1,x=1900,z=750;
  const target=enemy(x+direction*(width===240?-1:1)*(width/2-5),z,1-team);
  const {game}=fixture([target]),support=createWz10Support(game,team,{x,z,width,depth:300},3);
  skipCannon(support);
  skipRockets(support);
  const plane=support.planes[0];
  plane.rocketSlot--;
  const launchAt=support.fireEnd-WZ10_RULES.BURST_PAUSE_SECONDS-.62*WZ10_RULES.BURST_SECONDS/WZ10_RULES.ROCKETS_PER_BURST;
  advance(game,support,launchAt+.02,.08);
  const rocket=support.projectiles.find(p=>p.kind==='rocket');
  assert.ok(rocket);
  const {x:beforeX,z:beforeZ,h:beforeH,age:beforeAge}=rocket;
  advance(game,support,support.age+.04,.01);
  const stepLength=Math.hypot(rocket.x-beforeX,rocket.z-beforeZ,rocket.h-beforeH);
  assert.ok(Math.abs(stepLength/(rocket.age-beforeAge)-3600)<1e-6);
  const pathLength=Math.hypot(rocket.targetX-rocket.origin.x,rocket.targetZ-rocket.origin.z,rocket.origin.h);
  assert.ok(Math.abs(rocket.flightSeconds-pathLength/3600)<1e-8);
 }
});

test('WZ10 fires from the two rack mouths in strict left-right sequence on either heading',()=>{
 for(const team of [0,1]){
  const {game,events}=fixture([enemy(1750,660,1-team)]);
  const s=createWz10Support(game,team,{x:1750,z:660},3);
  advance(game,s,s.fireStart+.27,.016);
  const first=s.projectiles.filter(p=>p.kind==='rocket'&&p.planeIndex===0);
  assert.deepEqual(first.map(p=>p.rack),['left','right']);
  assert.notEqual(first[0].origin.h,first[1].origin.h);
  assert.equal(s.planes[0].lastRocketLaunch.rack,'right');
  advance(game,s,s.fireEnd,.066);
  const launches=events.filter(e=>e.weapon==='WZ10_Rocket'&&e.type==='shot');
  assert.equal(launches.length,80);
  for(const {index} of s.planes){
   for(const [i,{rack,firedAt,x,z,h}] of launches.filter(e=>e.planeIndex===index).entries()){
    assert.equal(rack,i%2?'right':'left');
    const mouth=wz10Muzzle(wz10Pose(s,firedAt,index),'rocket',i%2);
    assert.ok(Math.hypot(x-mouth.x,z-mouth.z,h-mouth.h)<1e-7);
   }
  }
 }
});

test('WZ10 rockets leave a thinner, more transparent trail that lingers after impact',()=>{
 const {game}=fixture([enemy(2280,650)]);
 const s=createWz10Support(game,0,{x:2280,z:650},4);
 const tick=dt=>{s.age+=dt;game.time+=dt;updateWz10Support(game,s,dt);updateMissileSmoke(game,dt);};
 while(!s.projectiles.some(p=>p.kind==='rocket'))tick(1/60);
 const rocket=s.projectiles.find(p=>p.kind==='rocket');
 while(s.projectiles.includes(rocket))tick(1/60);
 const residual=()=>game.missileSmoke.filter(p=>p.sourceId===rocket.id&&p.kind==='wz10Rocket');
 assert.ok(residual().length>=3);
 assert.ok(residual().every(p=>p.duration===WZ10_ROCKET_SMOKE_RULES.LIFE_SECONDS&&p.originH>=0&&
  p.size>=6&&p.size<=7.8&&p.baseAlpha>=MISSILE_SMOKE_RULES.BASE_ALPHA_MIN*.58&&p.baseAlpha<=MISSILE_SMOKE_RULES.BASE_ALPHA_MAX*.58));
 const [,second,third]=residual();
 assert.ok(Math.abs(Math.hypot(third.originX-second.originX,third.originZ-second.originZ,third.originH-second.originH)-96)<1e-6);
 const rects=[],ctx={save(){},restore(){}};
 const renderer={ctx,project:(x,z,h)=>({x,y:z*.68-h,scale:1}),
  rect:(_x,_y,width,_h,color)=>rects.push({width,color,alpha:ctx.globalAlpha})};
 const {PUFF_SIZE_MULTIPLIER,OPACITY_MULTIPLIER}=WZ10_ROCKET_SMOKE_RULES;
 const bradley={...second,kind:'bradleyMissile',emitterId:'x-bradley',size:second.size/PUFF_SIZE_MULTIPLIER,baseAlpha:second.baseAlpha/OPACITY_MULTIPLIER};
 drawIndependentMissileSmoke(renderer,[second,bradley]);
 assert.equal(rects[0].color,rects[2].color);
 assert.ok(Math.abs(rects[0].width/rects[2].width-.60)<1e-8);
 assert.ok(Math.abs(rects[0].alpha/rects[2].alpha-.58)<1e-8);
 assert.equal(rects[0].alpha,missileSmokeAlpha(second));
 const before=residual().length;
 updateMissileSmoke(game,.3);
 assert.ok(residual().length>0&&residual().length<=before);
 updateMissileSmoke(game,WZ10_ROCKET_SMOKE_RULES.LIFE_SECONDS);
 assert.equal(residual().length,0);
});

test('empty coverage stays quiet and reacquisition does not replay missed shots or reset rack sequence',()=>{
 const hostile=enemy(2250,740);
 const ally={...enemy(1400,700,0),id:202},dead={...enemy(1420,720),id:203,state:'death'};
 const {game,events}=fixture([hostile,ally,dead]);
 const s=createWz10Support(game,0,{x:1440,z:730,width:900,depth:660},4);
 const plane=s.planes[0],shots=()=>events.filter(event=>event.type==='shot');
 advance(game,s,s.fireStart+4,.05);
 assert.equal(shots().length,0);
 assert.equal(plane.cannonTarget,null);
 hostile.x=1510;
 advance(game,s,s.fireStart+4.28,.014);
 const first=shots();
 assert.ok(first.length>=6&&first.length<=11&&first.every(event=>event.targetId===hostile.id&&event.firedAt>=s.fireStart+4));
 const feet=first.at(-1).firedAt;
 hostile.x=2200;
 advance(game,s,s.fireStart+7.93,.05);
 assert.equal(shots().length,first.length);
 assert.equal(plane.cannonTarget,null);
 hostile.x=1620;
 advance(game,s,s.fireStart+7.99,.014);
 const duringRocketPause=shots().slice(first.length);
 assert.ok(duringRocketPause.length>0&&duringRocketPause.every(event=>event.weapon==='WZ10_Cannon'),
  'reacquisition resumes the cannon without skipping the rocket pause');
 advance(game,s,s.fireStart+8.25,.014);
 assert.ok(shots().slice(first.length).every(event=>event.firedAt>feet+3.6&&event.aimX===hostile.x));
 for(const {index} of s.planes){
  const rockets=shots().filter(event=>event.weapon==='WZ10_Rocket'&&event.planeIndex===index);
  assert.ok(rockets.length>=2&&rockets.every((event,i)=>event.rack===(i%2?'right':'left')));
 }
 hostile.state='death';
 advance(game,s,s.life,.05);
 assert.equal(s.heavyMissileShots,0);
});

test('downed enemies cannot draw rocket or cannon fire until they recover',()=>{
 const wounded={...enemy(1400,720),kind:'human',state:'wounded'};
 const {game,events}=fixture([wounded]);
 const s=createWz10Support(game,0,{x:1440,z:730,width:900,depth:660},4);
 advance(game,s,s.fireStart+.42,.02);
 assert.equal(s.rocketShots,0);
 assert.equal(s.cannonShots,0);
 assert.equal(s.planes[0].cannonTarget,null);
 wounded.state='idle';
 advance(game,s,s.fireStart+.59,.02);
 const shots=events.filter(event=>event.type==='shot');
 assert.ok(shots.some(event=>event.weapon==='WZ10_Rocket'));
 assert.ok(shots.every(event=>event.targetId===wounded.id&&event.firedAt>s.fireStart+.42));
 const standing={...enemy(1570,780),id:202,kind:'human'};
 wounded.state='wounded';
 game.units.push(standing);
 advance(game,s,s.fireStart+.8,.02);
 const newRockets=events.filter(event=>event.type==='shot'&&event.weapon==='WZ10_Rocket'&&event.firedAt>s.fireStart+.59);
 assert.ok(newRockets.length>0&&newRockets.every(event=>event.targetId===standing.id));
});

test('straight rocket splash spares soldiers downed before impact and still damages standing enemies',()=>{
 const target={...enemy(1900,750),kind:'human'};
 const {game,events,hits}=fixture([target]);
 const s=createWz10Support(game,0,{x:1900,z:750,width:1600,depth:900},3);
 skipCannon(s);
 advance(game,s,s.fireStart+.075,.01);
 const rocket=s.projectiles.find(p=>p.kind==='rocket');
 assert.ok(rocket&&rocket.targetId===target.id);
 skipRockets(s);
 const {targetX:x,targetZ:z}=rocket;
 const alreadyDown={...enemy(x,z),id:202,kind:'human',state:'wounded'};
 const standing={...enemy(x,z),id:203,kind:'human'};
 Object.assign(target,{x,z,state:'wounded'});
 game.units.push(alreadyDown,standing);
 advance(game,s,rocket.bornAt+rocket.flightSeconds+.02,.01);
 assert.equal(events.filter(event=>event.type==='explosion'&&event.weapon==='WZ10_Rocket').length,1);
 assert.deepEqual(hits.map(({unit,amount})=>[unit.id,amount]),[[standing.id,WZ10_RULES.ROCKET_DAMAGE]]);
});

test('the chin barrel tracks the enemy position from its fixed mounting pivot and each shot starts at its tip',()=>{
 for(const team of [0,1]){
  const hostile=enemy(1660,750,1-team),{game,events}=fixture([hostile]);
  const s=createWz10Support(game,team,{x:1800,z:760,width:1300,depth:900},3);
  const plane=s.planes[0],direction=team===0?1:-1;
  advance(game,s,s.fireStart-.38,.015);
  const first=wz10CannonPose(plane),relative=({pivot,muzzle})=>[muzzle.x-pivot.x,muzzle.z-pivot.z,muzzle.h-pivot.h];
  assert.equal(plane.cannonTarget.targetId,hostile.id);
  assert.equal(Math.sign(relative(first)[0]),direction);
  assert.ok(relative(first)[2]<0);
  hostile.x+=direction*310;hostile.z=1005;
  advance(game,s,s.fireStart+.1,.015);
  const second=wz10CannonPose(plane);
  assert.notDeepEqual(relative(second),relative(first));
  for(const shot of events.filter(event=>event.weapon==='WZ10_Cannon'&&event.type==='shot')){
   const pose=wz10Pose(s,shot.firedAt,shot.planeIndex),muzzle=wz10CannonPose(pose,{x:shot.aimX,z:shot.aimZ,h:0}).muzzle;
   assert.ok(Math.hypot(shot.x-muzzle.x,shot.z-muzzle.z,shot.h-muzzle.h)<1e-7);
  }
 }
});

test('both WZ10s use four individual mounts on egress and prefer distinct armored targets outside the coverage box',()=>{
 for(const team of [0,1]){
  const {game,events,effects,hits}=fixture();
  const s=createWz10Support(game,team,{x:1900,z:780,width:480,depth:220},4);
  const {direction,lastFireX}=s.route,at=distance=>lastFireX+distance*direction;
  const tank={...enemy(at(1030),780,1-team),kind:'tank'};
  const rival={...enemy(at(1120),780,1-team),id:202,kind:'armor',vehicleKind:'bradley'};
  const ally={...enemy(at(1030),790,team),id:203};
  const outside={...enemy(at(1020),130,1-team),id:204,kind:'tank'};
  const infantry={...enemy(at(1200),780,1-team),id:205};
  const reserve={...enemy(at(1270),800,1-team),id:206};
  const behind={...enemy(at(-220),780,1-team),id:207,kind:'tank'};
  game.units.push(tank,rival,ally,outside,infantry,reserve,behind);
  advance(game,s,s.departureAt,.05);
  assert.equal(s.heavyMissileShots,0);
  assert.equal(events.length,0);
  advance(game,s,s.departureAt+.90,.022);
  const launch=events.filter(event=>event.type==='shot'&&event.weapon==='WZ10_HeavyMissile');
  const ordnance=s.projectiles.filter(p=>p.kind==='heavyMissile');
  assert.deepEqual(launch.slice(0,2).map(e=>e.targetId).sort(),[201,202]);
  assert.deepEqual(launch.slice(2,4).map(e=>e.targetId).sort(),[205,206]);
  for(const plane of s.planes){
   const own=launch.filter(e=>e.planeIndex===plane.index);
   assert.deepEqual(own.map(e=>e.rack),['left','right','left','right']);
   assert.deepEqual(own.map(e=>e.mountIndex),[0,1,2,3]);
   assert.deepEqual(plane.heavyMissileSlotsFired,[0,1,2,3]);
   assert.equal(plane.phase,'egress');
   assert.ok(Math.abs(own[0].firedAt-s.departureAt-flightStep)<1e-7);
   for(const [index,shot] of own.entries()){
    const pose=wz10Pose(s,shot.firedAt,plane.index),muzzle=wz10Muzzle(pose,'heavyMissile',index);
    assert.equal(pose.phase,'egress');
    assert.ok(direction*(pose.x-plane.route.lastFireX)>0&&shot.projectileId>0);
    assert.ok(Math.hypot(muzzle.x-shot.x,muzzle.z-shot.z,muzzle.h-shot.h)<1e-7);
    if(index)assert.ok(shot.firedAt-own[index-1].firedAt>=WZ10_RULES.HEAVY_MISSILE_INTERVAL);
   }
  }
  assert.equal(launch.length,8);
  assert.ok(launch.every(e=>!insideAirstrike(s,{x:e.aimX,z:e.aimZ})));
  assert.equal(new Set(launch.map(shot=>[shot.x,shot.z,shot.h].join(','))).size,8);
  assert.ok(ordnance.length>0);
  assert.ok(ordnance.every(p=>Math.abs(Math.hypot(p.aimDistance,p.origin.h)/p.flightSeconds-WZ10_RULES.HEAVY_MISSILE_SPEED)<1e-7));
  advance(game,s,s.exitAt+.005,.033);
  assert.ok(s.planes.every(p=>!p.visible));
  advance(game,s,s.life,.033);
  const impacts=events.filter(e=>e.type==='explosion'&&e.weapon==='WZ10_HeavyMissile');
  assert.equal(impacts.length,8);
  assert.ok(impacts.every(e=>e.kind==='missile'&&e.radius===300&&!insideAirstrike(s,e)));
  assert.equal(effects.filter(e=>e.type==='missileExplosion'&&e.weapon==='WZ10_HeavyMissile'&&e.radius===300&&e.duration===1.72).length,8);
  assert.ok(hits.some(h=>h.unit===tank&&h.amount===2250));
  assert.ok(hits.every(h=>![ally,outside,behind].includes(h.unit)));
  assert.equal(s.projectiles.length,0);
 }
});

test('egress keeps scanning for threats near its route as they come into reach',()=>{
 for(const team of [0,1]){
  const target={...enemy(team===0?3550:250,740,1-team),kind:'tank'};
  const {game,events}=fixture([target]);
  const s=createWz10Support(game,team,{x:1900,z:750,width:480,depth:260},4);
  advance(game,s,s.departureAt+.8,.015);
  assert.equal(s.heavyMissileShots,0);
  advance(game,s,s.life,.025);
  const launches=events.filter(e=>e.type==='shot');
  assert.equal(launches.length,8);
  for(const shot of launches){
   const {direction}=s.route;
   const forward=(target.x-shot.x)*direction;
   assert.ok(forward>=0&&forward<=WZ10_RULES.HEAVY_MISSILE_FORWARD_RANGE);
   assert.ok(shot.firedAt>=s.departureAt+.8&&shot.firedAt<s.exitAt&&shot.targetId===target.id);
  }
 }
});

test('the WZ10 formation balances repeat locks across armored targets after covering distinct enemies',()=>{
 const tanks=[{...enemy(1860,750),kind:'tank'},{...enemy(2030,750),id:202,kind:'armor',vehicleKind:'bradley'}];
 const {game,events}=fixture(tanks);
 const s=createWz10Support(game,0,{x:1850,z:750,width:960,depth:700},4);
 skipCannon(s);skipRockets(s);
 advance(game,s,s.departureAt+1.1,.016);
 const launches=events.filter(e=>e.type==='shot'&&e.weapon==='WZ10_HeavyMissile');
 assert.deepEqual(launches.slice(0,2).map(shot=>shot.targetId).sort(),[201,202]);
 assert.deepEqual(tanks.map(tank=>launches.filter(shot=>shot.targetId===tank.id).length),[4,4]);
});

test('heavy missiles track a moving locked target through heading changes and strike its new position',()=>{
 const tank={...enemy(1900,670),kind:'tank'},infantry={...enemy(1780,785),id:202};
 const {game,events}=fixture([tank,infantry]);
 const s=createWz10Support(game,0,{x:1900,z:730,width:780,depth:460},4);
 advance(game,s,s.departureAt+.11,.02);
 const p=s.projectiles.find(p=>p.kind==='heavyMissile'&&p.planeIndex===0);
 assert.equal(p.targetId,tank.id);
 const oldZ=p.dz,oldTargetX=p.targetX;
 tank.x+=240;tank.z+=150;
 advance(game,s,s.departureAt+.22,.02);
 assert.equal(p.targetId,tank.id);
 assert.notEqual(p.targetX,oldTargetX);
 assert.ok(p.dz>oldZ+.18&&p.trail.some(point=>point.z!==p.origin.z));
 assert.equal(s.projectiles.find(m=>m!==p&&m.kind==='heavyMissile').targetId,infantry.id);
 advance(game,s,s.life,.033);
 const hits=events.filter(e=>e.weapon==='WZ10_HeavyMissile'&&e.type==='explosion');
 const last=hits.find(e=>e.projectileId===p.id);
 assert.deepEqual([last.targetId,last.x,last.z],[tank.id,tank.x,tank.z]);
 assert.notEqual(last.x,oldTargetX);
});

test('turning heavy missiles retain their lock and paint a continuous nozzle path',()=>{
 const tank={...enemy(1670,605),kind:'tank'};
 const {game,events}=fixture([tank]);
 const s=createWz10Support(game,0,{x:1900,z:730,width:780,depth:460},4);
 skipCannon(s);skipRockets(s);
 s.planes[1].heavyMissileShots=WZ10_RULES.HEAVY_MISSILES;
 advance(game,s,s.departureAt+.15,flightStep);
 const missile=s.projectiles.find(p=>p.kind==='heavyMissile');
 assert.ok(missile);
 tank.x+=180;tank.z+=515;
 const cap=WZ10_RULES.HEAVY_MISSILE_TURN_RADIANS*flightStep;
 const {NOZZLE_OFFSET:offset}=WZ10_HEAVY_MISSILE_SMOKE_RULES;
 const heading=p=>[p.dx,p.dz,p.dh];
 let limitedSteps=0,turnSamples=0,curvedSamples=0;
 while(s.projectiles.includes(missile)&&s.age<s.life){
  const before=heading(missile),origin={x:missile.x,z:missile.z,h:missile.h},age=missile.age;
  const dx=tank.x-origin.x,dz=tank.z-origin.z,dh=-origin.h,range=Math.hypot(dx,dz,dh);
  const initial={dx:before[0],dz:before[1],dh:before[2]},desired={dx:dx/range,dz:dz/range,dh:dh/range};
  const cruise=WZ10_RULES.HEAVY_MISSILE_SPEED,previousSpeed=missile.flightSpeed??cruise,turnRate=WZ10_RULES.HEAVY_MISSILE_TURN_RADIANS;
  const endSpeed=arcadeMissilePace(initial,desired,range,cruise,turnRate,previousSpeed,flightStep);
  const arc=arcadeMissileArc(origin,initial,desired,previousSpeed,turnRate,endSpeed,flightStep);
  advance(game,s,s.age+flightStep,flightStep);
  const after=heading(missile);
  const angle=Math.acos(Math.max(-1,Math.min(1,before.reduce((dot,value,i)=>dot+value*after[i],0))));
  assert.ok(angle<=cap+1e-8);
  if(angle>=cap-1e-8)limitedSteps++;
  for(const puff of game.missileSmoke.filter(p=>p.sourceId===missile.id&&p.sampleAge>age+1e-8&&p.sampleAge<=missile.age+1e-8)){
   const elapsed=puff.sampleAge-age,pose=arc.poseAt(elapsed);
   const hx=pose.x-offset*pose.dx,hz=pose.z-offset*pose.dz,hh=Math.max(0,pose.h-offset*pose.dh);
   assert.ok(Math.hypot(puff.originX-hx,puff.originZ-hz,puff.originH-hh)<1e-7);
   const fraction=elapsed/(missile.age-age);
   const chordX=origin.x-offset*before[0]+(missile.x-offset*after[0]-(origin.x-offset*before[0]))*fraction;
   const chordZ=origin.z-offset*before[1]+(missile.z-offset*after[1]-(origin.z-offset*before[1]))*fraction;
   if(Math.hypot(hx-chordX,hz-chordZ)>.005)curvedSamples++;
   if(angle>1e-5)turnSamples++;
  }
 }
 assert.ok(limitedSteps>=2&&turnSamples>=1&&curvedSamples>=1);
 const hit=events.find(e=>e.type==='explosion'&&e.projectileId===missile.id);
 assert.ok(hit);
 assert.deepEqual([hit.targetId,hit.x,hit.z],[tank.id,tank.x,tank.z]);
});

test('heavy missiles reacquire only eligible exit-route targets at the same speed and detonate when the route is clear',()=>{
 const tank={...enemy(2130,750),kind:'tank'},spare={...enemy(2350,940),id:202,kind:'armor',vehicleKind:'bradley'};
 const outside={...enemy(1700,1300),id:203,kind:'tank'},friendly={...enemy(1550,715,0),kind:'tank',id:204};
 const {game,events,effects}=fixture([tank,spare,outside,friendly]);
 const s=createWz10Support(game,0,{x:1900,z:700,width:880,depth:800},4);
 s.planes[1].heavyMissileShots=WZ10_RULES.HEAVY_MISSILES;
 advance(game,s,s.departureAt+.04,.013);
 const p=s.projectiles.find(p=>p.kind==='heavyMissile');
 assert.equal(p.targetId,tank.id);
 const speed=p.flightSpeed;
 const initialDistance=p.distance,initialAge=p.age;
 tank.z=1300;
 advance(game,s,s.departureAt+.12,.02);
 assert.equal(p.targetId,spare.id);
 assert.equal(p.flightSpeed,speed);
 assert.ok(Math.abs((p.distance-initialDistance)/(p.age-initialAge)-speed)<1e-7);
 const {x,z,h}=p;
 spare.state='death';
 advance(game,s,s.life,.033);
 assert.equal(s.heavyMissileShots,1);
 assert.equal(s.projectiles.length,0);
 const blasts=events.filter(e=>e.type==='explosion'&&e.weapon==='WZ10_HeavyMissile');
 assert.equal(blasts.length,1);
 assert.deepEqual([blasts[0].x,blasts[0].z,blasts[0].h,blasts[0].targetId],[x,z,h,undefined]);
 assert.equal(blasts[0].projectileId,p.id);
 assert.ok(effects.some(e=>e.type==='missileExplosion'&&e.h===h&&e.projectileId===p.id));
});

test('a heavy seeker unlocks an infantry target as soon as it is wounded and retargets any eligible armor',()=>{
 const infantry={...enemy(1810,710),kind:'human'};
 const {game,events}=fixture([infantry]);
 const s=createWz10Support(game,0,{x:1900,z:700,width:880,depth:800},4);
 skipCannon(s);skipRockets(s);
 s.planes[1].heavyMissileShots=WZ10_RULES.HEAVY_MISSILES;
 advance(game,s,s.departureAt+.04,.013);
 const missile=s.projectiles.find(p=>p.kind==='heavyMissile');
 assert.equal(missile.targetId,infantry.id);
 const tank={...enemy(2110,750),kind:'tank',id:202};
 const standing={...enemy(1840,715),kind:'human',id:203};
 infantry.state='wounded';
 game.units.push(standing,tank);
 advance(game,s,s.departureAt+.12,.02);
 assert.equal(missile.targetId,tank.id);
 const {x,z,h}=missile;
 standing.state='wounded';tank.state='death';
 advance(game,s,s.life,.033);
 assert.equal(s.heavyMissileShots,1);
 assert.equal(s.projectiles.length,0);
 const blasts=events.filter(e=>e.type==='explosion'&&e.weapon==='WZ10_HeavyMissile');
 assert.equal(blasts.length,1);
 assert.deepEqual([blasts[0].x,blasts[0].z,blasts[0].h,blasts[0].targetId],[x,z,h,undefined]);
});

test('wounded infantry alone cannot draw heavy missiles even on a clear egress route',()=>{
 const wounded={...enemy(1700,700),kind:'human',state:'wounded'};
 const {game,events}=fixture([wounded]);
 const s=createWz10Support(game,0,{x:1900,z:700},4);
 advance(game,s,s.departureAt+.06,.016);
 assert.ok(s.planes.every(p=>p.heavyMissileSlotsFired.length===0));
 const hostile={...enemy(s.route.lastFireX+1150,700),id:202};
 game.units.push(hostile);
 advance(game,s,s.departureAt+.11,.016);
 const launches=events.filter(e=>e.type==='shot'&&e.weapon==='WZ10_HeavyMissile');
 assert.equal(launches.length,2);
 for(const shot of launches){
  assert.ok(shot.firedAt>s.departureAt+.06&&shot.firedAt<=s.departureAt+.11);
  assert.deepEqual(s.planes[shot.planeIndex].heavyMissileSlotsFired,[0]);
  assert.equal(shot.mountIndex,0);
  assert.equal(shot.rack,'left');
  assert.equal(shot.targetId,hostile.id);
 }
});

test('ZTZ100 active defense still sweeps toward incoming homing missiles before any blast',()=>{
 const game=new Game({mode:'Battle',leftFaction:'Pacific',rightFaction:'Pacific',playerTeam:0,seed:230});
 Object.assign(game,{units:[],supports:[],covers:[],events:[],effects:[]});
 game.state.paused=false;
 const point={x:game.width*.51,z:game.depth*.5};
 const tank=game.spawnUnit(0,{...point,kind:'tank',supportRole:'tank',supportFaction:'wp'}),hp=tank.hp;
 const s=createWz10Support(game,1,{...point,width:1350,depth:960},++game.id,'Pacific');
 skipCannon(s);skipRockets(s);
 s.planes[1].heavyMissileShots=WZ10_RULES.HEAVY_MISSILES;
 advance(game,s,s.departureAt+.06,1/120);
 const missiles=s.projectiles.filter(p=>p.kind==='heavyMissile');
 assert.ok(missiles.length>0);
 tank.z+=140;
 advance(game,s,s.life,1/120);
 assert.ok(tank.hp<hp);
 assert.equal(tank.ztz100Defense.charges,0);
 assert.equal(s.heavyMissileShots,4);
 assert.equal(s.impacts,2);
 const stops=game.effects.filter(e=>e.type==='ztz100Intercept'&&e.weapon==='WZ10_HeavyMissile');
 assert.equal(stops.length,2);
 assert.ok(stops.every(e=>e.h>0));
});

test('the WZ10 pixel side profile mirrors with animated rotors and aligned cannon and missile mounts',()=>{
 const {game}=fixture();
 const s=createWz10Support(game,0,{x:1000,z:600},1);
 const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>{})});
 const renderer={ctx,game,snap:Math.round,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1})};
 const plane={...s.planes[0],...wz10Pose(s,s.fireStart)};
 const before=drawWz10(renderer,plane),next=drawWz10(renderer,{...plane,...wz10Pose(s,s.fireStart+.13)});
 assert.equal(before.pixelProfile,true);assert.equal(before.windows,2);assert.equal(before.pylons,2);
 assert.equal(before.landingWheels,2);assert.equal(before.visibleMissiles,2);
 assert.notEqual(before.mainRotorAngle,next.mainRotorAngle);assert.notEqual(before.tailRotorAngle,next.tailRotorAngle);
 assert.deepEqual(before.muzzle,wz10Muzzle(plane));
 assert.ok(Math.abs(WZ10_RULES.VISUAL_SCALE/1.32-1.2)<1e-9);
 assert.notEqual(before.muzzle.x,before.missileMounts[0].x);
 assert.notEqual(before.missileMounts[0].h,before.missileMounts[1].h);
 for(const direction of [1,-1]){
  const mirrored={...plane,direction},art=drawWz10(renderer,mirrored),muzzle=wz10Muzzle(mirrored);
  assert.deepEqual(art.cannonTip,renderer.project(muzzle.x,muzzle.z,muzzle.h));
  assert.ok(Math.abs(art.cannonTip.x-plane.x-136.08*WZ10_RULES.VISUAL_SCALE*direction)<1e-7);
  assert.deepEqual(art.missileMounts,[wz10Muzzle(mirrored,'rocket',0),wz10Muzzle(mirrored,'rocket',1)]);
 }
 assert.equal(drawWz10(renderer,{...plane,visible:false}),null);
});


test('the supplied WZ10 image is layered once and both source rotors follow flight phase',t=>{
 const previous=globalThis.OffscreenCanvas;
 t.after(()=>{
  if(previous)globalThis.OffscreenCanvas=previous;
  else delete globalThis.OffscreenCanvas;
 });
 let layers=0;
 function capture(commands=[]){
  return new Proxy({globalAlpha:1},{get(target,key){return target[key]??((...args)=>commands.push([key,...args]));}});
 }
 globalThis.OffscreenCanvas=class{
  constructor(){layers++;}
  getContext(){return capture();}
 };
 const image={naturalWidth:1959,naturalHeight:803};
 const plane={id:1,x:700,z:500,h:250,direction:-1,visible:true,rotorPhase:.35};
 const assets={pacificVehicleSources:{WZ10:image}};
 const commands=[];
 const renderer={ctx:capture(commands),assets,game:{time:7},snap:Math.round,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1})};
 const art=drawWz10(renderer,plane);
 assert.ok(art.sourceRotors&&art.originalAsset);
 assert.deepEqual(art.muzzle,wz10Muzzle(plane));
 assert.equal(art.visibleMissiles,2);
 for(const [tip,anchor] of [[art.cannonTip,art.muzzle],...art.rocketTips.map((tip,index)=>[tip,art.missileMounts[index]])]){
  const point=renderer.project(anchor.x,anchor.z,anchor.h);
  assert.ok(Math.hypot(tip.x-point.x,tip.y-point.y)<=.5);
 }
 const rotorCommands=prefix=>commands.filter(command=>command[0]===prefix).slice(0,2).map(command=>command.slice(1));
 const firstMain=rotorCommands('transform'),firstTail=rotorCommands('rotate');
 assert.equal(firstMain.length,2);
 assert.equal(firstTail.length,2);
 assert.ok(commands.some(([op,source])=>op==='drawImage'&&source instanceof globalThis.OffscreenCanvas));
 assert.ok(commands.every(([op,source,...args])=>op!=='drawImage'||source!==image||args.length===8),'the baked blades are never painted as one whole source image');
 commands.length=0;
 const next=drawWz10(renderer,{...plane,rotorPhase:1.13,direction:1});
 assert.ok(next.sourceRotors);
 assert.equal(layers,1);
 assert.equal(art.cannonTip.x+next.cannonTip.x,2*plane.x);
 assert.equal(art.cannonTip.y,next.cannonTip.y);
 assert.notDeepEqual(firstMain,rotorCommands('transform'));
 assert.notDeepEqual(firstTail,rotorCommands('rotate'));
 for(const direction of [-1,1])for(const [i,rack] of ['left','right'].entries()){
  const active={...plane,direction,lastRocketLaunch:{rack,at:6.98,target:{x:plane.x+direction*500,z:plane.z+100}}};
  commands.length=0;
  const {rocketTips,rocketFlash}=drawWz10(renderer,active);
  assert.equal(rocketFlash.rack,rack);
  assert.deepEqual(rocketFlash.tip,rocketTips[i]);
  assert.equal(Math.sign(Math.cos(rocketFlash.angle)),direction);
  assert.ok(commands.filter(([op])=>op==='fillRect').length>=14);
  assert.equal(drawWz10(renderer,{...active,lastRocketLaunch:{...active.lastRocketLaunch,at:6.8}}).rocketFlash,null);
 }
});
