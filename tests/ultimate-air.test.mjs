import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {snapshot,restore} from '../battle-archive.js';
import {airstrikeRearClear} from '../fortifications.js';
import {updateUltimates,commandUltimate} from '../ultimates.js';
import {ROLLING,absorbAegis,swarmAccuracy,swarmMarked,interceptAegisRound,interceptAegisMissile} from '../ultimate-air.js';
import {drawUltimateAir,drawUltimateAirThumbnail} from '../ultimate-air-art.js';
import {RAFALE_RULES,createRafaleSupport,updateIncendiarySupport} from '../incendiary-support.js';
import {WZ10_RULES,createWz10Support,normalizeWz10Target,updateWz10Support} from '../wz10-support.js';
import {MISSILE_RULES,createMissileSupport,updateMissileSupport} from '../missile-support.js';
import {updateInfantryEvasion} from '../tactics.js';
import {selectTankAiFire} from '../tank-ai-fire.js';
import {SWARM} from '../ultimate-air-swarm.js';
import {bomberHatch,cargoRamp,cargoPose,droneMuzzle,droneGunBase} from '../ultimate-air-mounts.js';
import {Renderer} from '../renderer.js';

function call(faction,target={},seed=123){
 const g=new Game({mode:'ArmorConflict',leftFaction:faction,rightFaction:'Russia',map:10,seed,playerTeam:0,ultimateMode:'faction'});
 g.state.time=200;g.state.support.points[0]=5000;
 const p={x:g.width/2,z:g.depth/2,...target};
 const ok=g.requestSupport(0,'nuke',p);
 assert.equal(ok.ok,true,ok.reason);
 const u=g.state.ultimates[0];
 assert.equal(g.state.support.points[0],0);
 return {g,u,p};
}
function ticks(g,n){
 for(let j=0;j<n;j++){g.state.time+=1/60;updateUltimates(g,1/60);}
}
test('three B-2s cross the entire map together in one timed 12-second run with 192 rounds each',()=>{
 const {g,u,p}=call('US');
 assert.deepEqual(u.planes.map(a=>a.targets.length),[192,192,192]);
 assert.deepEqual(u.planes,call('US').u.planes);
 assert.notDeepEqual(u.planes[0].targets,call('US',{},533).u.planes[0].targets);
 assert.ok(u.planes.every(a=>a.model==='b2'&&a.speed===u.planes[1].speed));
 assert.equal(u.planes[0].firstShotAt,u.planes[2].firstShotAt);
 assert.ok(u.planes[1].firstShotAt<u.planes[0].firstShotAt);
 assert.ok(Math.abs(u.planes[0].attackEnd-u.planes[1].firstShotAt-12)<1e-8);
 const ally=g.spawnUnit(0,{...p,kind:'tank'}),hp=ally.hp;
 ticks(g,419);
 assert.equal(u.phase,'warning');assert.equal(u.impacts,0);assert.ok(u.dropped>0&&u.bombs.length);
 ticks(g,181);assert.equal(u.phase,'active');assert.equal(u.impacts,u.planes.reduce((n,p)=>n+p.targets.filter(t=>t.end<=u.age+1e-8).length,0));
 assert.ok(u.planes.every(p=>p.visible&&p.dropped>0));
 assert.ok(u.planes[1].dropped>u.planes[0].dropped);
 for(const b of u.bombs){
  const a=u.planes[b.frame],release=bomberHatch({...a,x:a.startX+a.speed*(b.at-a.firstShotAt)},b.side);
  assert.deepEqual(release,{x:b.fromX,z:b.fromZ,h:b.fromH});
  assert.ok(b.x>b.fromX);assert.ok(b.end>=7&&b.end<=19);
 }
 const log=g.events.splice(0);
 for(let i=0;i<6;i++){ticks(g,120);log.push(...g.events.splice(0));}
 assert.equal(u.phase,'finished');assert.equal(u.bombs.length,0);
 assert.equal(u.dropped,576);assert.equal(u.impacts,576);
 assert.equal(log.filter(a=>a.type==='a10Flyby'&&a.kind==='rolling').length,3);
 assert.equal(log.filter(a=>a.type==='explosion'&&a.kind==='rolling').length,576);
 assert.equal(ally.hp,hp);assert.equal(g.state.support.points[0],0);
});
test('rolling footprints ignore requested coordinates; every lane, rear and cell receives a randomized impact in either direction',()=>{
 for(const team of [0,1])for(const map of [10,11,12]){
  const g=new Game({mode:'ArmorConflict',map,seed:442,playerTeam:team,leftFaction:'US',rightFaction:'US',ultimateMode:'faction'});
  g.state.time=181;g.state.support.points[team]=5000;
  assert.ok(g.requestSupport(team,'nuke',{dir:team?1:-1,width:1,depth:1,x:256,z:3}).ok);
  const u=g.state.ultimates[0];
  assert.equal(u.area.width,g.width);assert.equal(u.area.depth,g.depth);
  const grid=new Set(),ids=new Set();
  for(const plane of u.planes){
   assert.equal(plane.direction,team?-1:1);
   assert.equal(plane.targets.filter(b=>b.side===-1).length,96);
   for(const [i,b] of plane.targets.entries()){
    assert.ok(b.x>0&&b.x<g.width&&b.z>0&&b.z<g.depth);
    assert.equal(Math.floor(b.z/g.depth*3),plane.index);
    assert.ok(!i||(b.x-plane.targets[i-1].x)*plane.direction>0);
    grid.add(Math.floor(b.x/g.width*32)+'/'+Math.floor(b.z/g.depth*18));ids.add(b.id);
   }
  }
  assert.equal(grid.size,32*18);assert.equal(ids.size,576);
  const b=u.planes[1].targets.at(-3);assert.equal(airstrikeRearClear(g,team,b),false);
  const wall={id:'test',x:b.x,z:b.z,type:'brick',w:140,d:150,h:90,terrainSolid:true,structureHP:100000,structureMax:100000};
  g.covers=[wall];g.units=[];
  const hostile=g.spawnUnit(1-team,{x:b.x,z:b.z,kind:'tank'}),friendly=g.spawnUnit(team,{x:b.x,z:b.z,kind:'tank'});
  const armored={...wall,structureHP:undefined,type:'sandbag',team:1-team,hp:4500,terrainSolid:false,rearDefense:true,id:'hostile'};
  const own={...armored,team,id:'protected'};g.covers.push(armored,own);
  ticks(g,1220);
  assert.ok(wall.structureHP<100000);assert.ok(armored.hp<4500);assert.equal(own.hp,4500);
  assert.ok(hostile.hp<hostile.maxHp);assert.equal(friendly.hp,friendly.maxHp);
 }
});
test('rolling barrage uses adjustable, bounded shake rather than stacking six unrestricted impulses',()=>{
 const {g,u}=call('US');
 const r=Object.assign(Object.create(Renderer.prototype),{game:g,camera:{zoom:1,x:g.width/2,z:g.depth/2},width:1920,height:1080,graphics:{shake:100}});
 let high=0;
 for(let i=0;i<19*60;i++){
  ticks(g,1);
  const amount=r.updateShake();high=Math.max(high,Math.hypot(amount.x,amount.y));
  assert.ok(high<=13.0001);
 }
 assert.equal(u.dropped,ROLLING.planes*ROLLING.load);assert.ok(high>8);
 r.graphics.shake=0;
 const muted=r.updateShake();assert.equal(Math.abs(muted.x)+Math.abs(muted.y),0);
});
test('C-130J pallets begin at the aircraft rear ramp and reach the actual node',()=>{
 const {g,u}=call('Europe');
 for(const n of u.nodes){
  const p=u.planes[n.index];
  g.state.time+=n.dropAt-u.age;updateUltimates(g,n.dropAt-u.age);
  assert.equal(p.model,'c130j');
  const {x,z,h,f}=cargoPose(u,n);
  assert.equal(f,0);assert.deepEqual(cargoRamp(p),{x,z,h});
  assert.ok(x<p.x);
  assert.deepEqual(cargoPose({...u,age:u.warning},n),{x:n.x,z:n.z,h:0,f:1});
 }
});
test('aegis has no effect before 6 seconds, intercepts an outside crossing, admits inside and outgoing shots',()=>{
 const {g,u,p}=call('Europe');
 const incoming={team:1,x:p.x+800,z:p.z,h:56,dx:-1,dz:0,damage:6000};
 ticks(g,359);
 assert.equal(interceptAegisRound(g,incoming,75),false);
 ticks(g,1);
 assert.equal(u.nodes.length,3);assert.equal(u.shield,Infinity);assert.equal(u.absorbed,0);
 assert.equal(interceptAegisRound(g,{...incoming,team:0},120),false);
 assert.equal(interceptAegisRound(g,{...incoming,x:p.x+580},50),false);
 assert.equal(interceptAegisRound(g,incoming,49),false);
 assert.equal(interceptAegisRound(g,incoming,74),true);
 assert.equal(u.shield,Infinity);assert.equal(u.absorbed,6000);assert.equal(u.charges,1);
 assert.equal(interceptAegisMissile(g,{team:0},p,6000),false);
 assert.equal(interceptAegisMissile(g,{team:1},p,12500),true);
 assert.equal(u.charges,3);assert.equal(u.shield,Infinity);assert.equal(u.absorbed,18500);
 assert.equal(absorbAegis(g,{...p,team:0},1000,{...p,team:1},'bullet'),1000);
 assert.equal(absorbAegis(g,{...p,team:0},1000,{...p,team:1,reportSupport:'a10'},'blast'),150);
 assert.equal(u.shield,Infinity);assert.equal(u.absorbed,19350);
});
test('Aegis nodes survive internal fire and absorb oversized shells until time expires',()=>{
 const {g,u,p}=call('Europe');ticks(g,360);
 const shot={team:1,x:p.x+77,z:p.z,h:48,dx:-1,dz:0,damage:4500};
 assert.equal(interceptAegisRound(g,shot,45),true);
 assert.deepEqual(u.nodes.map(a=>a.hp),[Infinity,Infinity,Infinity]);
 assert.equal(interceptAegisMissile(g,{team:1},p,100),true);
 assert.equal(interceptAegisMissile(g,{team:1},u.nodes[2],500),true);
 const pierce={...shot,x:p.x+802,z:u.nodes[2].z,damage:37300};
 assert.equal(interceptAegisRound(g,pierce,78),true);
 assert.equal(pierce.damage,0);assert.equal(u.shield,Infinity);assert.equal(u.absorbed,37900);
 ticks(g,50*60);assert.equal(u.phase,'finished');
});
test('a manually aimed rail shot is charged once, penetrates two tanks and excludes allied units',()=>{
 const {g,u,p}=call('Europe');ticks(g,360);
 const target=g.spawnUnit(1,{...p,x:p.x+900,kind:'tank'});
 const rear=g.spawnUnit(1,{...p,x:p.x+1250,kind:'tank'});
 const ally=g.spawnUnit(0,{...p,x:p.x+650,kind:'tank'}),hp=ally.hp;
 assert.equal(commandUltimate(g,u,target).ok,false);
 interceptAegisMissile(g,{team:1},p,6000);
 assert.equal(commandUltimate(g,u,target).ok,true);
 assert.equal(u.charges,0);assert.equal(ally.hp,hp);
 assert.ok(target.hp<target.maxHp&&rear.hp<rear.maxHp);
 assert.equal(g.events.filter(e=>e.type==='ultimateRail').length,1);
 interceptAegisMissile(g,{team:1},p,6000);
 ticks(g,8*60+2);
 assert.equal(u.charges,0);assert.equal(g.events.filter(e=>e.type==='ultimateRail').length,2);
});
test('eighteen identical gunships patrol three lanes and autonomously retask without command targeting',()=>{
 const {g,u,p}=call('Pacific',{x:213,z:313});
 g.units=[];g.covers=[];
 assert.equal(u.drones.length,18);assert.ok(u.drones.every(d=>d.type==='quad'));
 assert.deepEqual(u.groups.map(q=>q.count),[6,6,6]);
 const targets=[-920,0,920].map(dz=>g.spawnUnit(1,{kind:'human',x:g.width/2+270,z:g.depth/2+dz}));
 for(const a of targets)a.hp=a.maxHp=50000;
 ticks(g,299);
 assert.equal(u.shots,0);assert.equal(u.phase,'warning');
 ticks(g,20);assert.equal(commandUltimate(g,u,p,1).ok,false);
 assert.equal(new Set(u.drones.map(d=>d.targetId)).size,3);
 const top=u.drones[0],prev=top.z;
 targets[0].state='wounded';targets[1].state='death';
 ticks(g,15);
 assert.ok(u.drones.every(d=>d.targetId===targets[2].id));
 assert.ok(top.z>prev&&top.z-prev<SWARM.speed*.3);
 ticks(g,60);
 assert.ok(top.z>prev+250);
 assert.ok(u.shots>0&&u.contacts>0);
 ticks(g,46*60);assert.equal(u.phase,'finished');assert.equal(u.rounds.length,0);
});
test('each lane has two staggered, nonoverlapping flights with unchanged per-aircraft statistics',()=>{
 const {g,u}=call('Pacific');
 assert.deepEqual([SWARM.hp,SWARM.damage,SWARM.armorDamage,SWARM.interval,SWARM.range,SWARM.bulletSpeed,SWARM.duration],[460,34,81,.079,917,2630,45]);
 g.units=[];g.covers=[];
 for(const q of u.groups){
  const wing=u.drones.filter(a=>a.group===q.index);
  assert.deepEqual(wing.map(a=>a.rank),[0,0,0,1,1,1]);
  assert.equal(wing.length,q.count);
  for(let i=0;i<3;i++)assert.ok(wing[i].arrivalX-wing[i+3].arrivalX>225);
 }
 for(let i=0;i<18;i++){
  const a=g.spawnUnit(1,{kind:'human',x:g.width*.53+i%6*60,z:g.depth*(.19+.31*Math.floor(i/6))+(i%6-3)*75});
  a.hp=50000;
 }
 ticks(g,301);
 assert.equal(new Set(u.drones.map(d=>d.targetId)).size,18);
 for(const d of u.drones){
  assert.equal(u.drones[d.id],d);
  for(const other of u.drones)if(other.id!==d.id)
   assert.ok(Math.abs(d.x-other.x)>145||Math.abs((d.z-other.z)*.68-d.h+other.h)>60);
 }
 ticks(g,250);
 assert.ok(u.drones.every(d=>d.fired>5&&d.hp===460));
});
test('legacy nine-drone checkpoints add one wing per lane, preserving losses, billing, projectiles and elapsed time',()=>{
 const {g,u,p}=call('Pacific');
 g.covers=[];g.units=[];
 const defender=g.spawnUnit(1,{...p,kind:'human'});defender.hp=50000;
 ticks(g,340);
 u.drones=u.drones.slice(0,9);u.drones.forEach(d=>delete d.rank);
 u.groups.forEach(q=>q.count=3);
 u.drones[1].hp=0;u.drones[2].hp=104;u.groups[0].count--;u.lost=1;
 u.rounds=u.rounds.filter(b=>b.droneId<9);
 const before=structuredClone(u.rounds);
 const copy=restore(new Game({...g.config}),structuredClone(snapshot(g)));
 const migrated=copy.state.ultimates[0];
 assert.equal(migrated.age,u.age);assert.equal(migrated.drones.length,18);assert.equal(migrated.lost,2);
 assert.equal(migrated.drones[10].hp,0);assert.equal(migrated.drones[11].hp,104);
 assert.deepEqual(migrated.groups.map(q=>q.count),[4,6,6]);assert.deepEqual(migrated.rounds,before);
 assert.equal(copy.rng,g.rng);assert.deepEqual(copy.state.support.spent,g.state.support.spent);
 assert.deepEqual(copy.state.support.nukeRemaining,g.state.support.nukeRemaining);
 ticks(copy,60);assert.ok(migrated.shots>u.shots);assert.ok(migrated.drones.every(a=>Number.isFinite(a.x+a.z)));
});
test('drone tracer is born on the muzzle, travels ballistically, leaves a finite time to move and never hits a friendly',()=>{
 const {g,u,p}=call('Pacific');g.covers=[];g.units=[];
 const a=g.spawnUnit(1,{...p,x:p.x+258,kind:'human'}),friend=g.spawnUnit(0,{...p,x:p.x+258,kind:'human'});
 a.hp=50000;
 ticks(g,300);let wait=60;
 while(!u.shots&&wait-->0)ticks(g,1);
 assert.equal(a.hp,50000);assert.ok(u.rounds.length>0);
 const shot=u.rounds[0],m=u.drones[shot.droneId],tip=droneMuzzle(m),root=droneGunBase(m);
 assert.ok(root.h<m.h&&tip.h<root.h);
 assert.deepEqual(tip,{x:shot.x,z:shot.z,h:shot.h});
 assert.equal(shot.distance,0);assert.equal(shot.age,0);
 const launch=g.events.find(e=>e.type==='shot'&&e.projectileId===shot.id);
 assert.equal(launch.weapon,'droneMG');assert.equal(launch.h,tip.h);
 ticks(g,1);
 assert.ok(Math.abs(shot.distance-SWARM.bulletSpeed/60)<1e-7);
 assert.ok(Math.abs(shot.x-tip.x-shot.dx*shot.distance)<1e-7);
 assert.equal(a.hp,50000);
 ticks(g,40);assert.ok(a.hp<50000);assert.equal(friend.hp,friend.maxHp);
 const impact=g.events.find(e=>e.type==='bulletImpact'&&e.projectileId===shot.id);
 assert.equal(impact.targetId,a.id);
 assert.ok(Math.hypot(impact.x-a.x,impact.z-a.z)<42);
 assert.ok(u.shots>15&&u.contacts>1);
 const fired=u.shots,health=a.hp;
 a.state='wounded';ticks(g,90);assert.equal(u.shots,fired);assert.equal(a.hp,health);
});
test('drones ignore the protected rear, suppress targeting in smoke and stop tagging after the hold',()=>{
 const {g,u,p}=call('Pacific');g.units=[];g.covers=[];
 const a=g.spawnUnit(1,{...p,kind:'human'});a.hp=50000;
 const b=g.spawnUnit(1,{...p,x:g.width-180,kind:'human'});
 const ally=g.spawnUnit(0,{...p,x:p.x-1200,kind:'human'});
 g.abramsSmokeZones.push({...p,team:1,endsAt:g.time+6,radius:300});
 ticks(g,348);assert.equal(swarmMarked(g,0,a),false);assert.equal(a.hp,50000);
 ticks(g,140);
 assert.equal(swarmMarked(g,0,a),true);assert.equal(swarmMarked(g,1,a),false);
 assert.equal(g.aiCanAcquire(ally,a,1000,1200),true);
 assert.equal(swarmAccuracy(g,ally,a),.70);assert.ok(a.hp<50000);
 a.x=g.width-110;ticks(g,188);
 assert.equal(swarmMarked(g,0,a),false);assert.equal(swarmAccuracy(g,ally,a),1);
 assert.equal(b.hp,b.maxHp);assert.ok(u.drones.every(d=>d.targetId==null));
});
test('every drone can be brought down by anti-air fire with the existing two-point reward',()=>{
 const {g,u,p}=call('Pacific');g.units=[];g.covers=[];
 for(let i=0;i<6;i++){
  const tank=g.spawnUnit(1,{...p,x:p.x+i*21,kind:'tank'});tank.hp=1e6;
 }
 ticks(g,14*60);
 assert.ok(u.lost>0);assert.equal(g.state.support.points[1],u.lost*2);
 assert.equal(u.groups.reduce((n,q)=>n+q.count,0),18-u.lost);
 assert.equal(u.drones.filter(d=>d.hp===0).length,u.lost);
});
test('active strike state and seeded event stream survive saving and restoration',()=>{
 for(const name of ['US','Pacific','Europe']){
  const {g}=call(name);
  ticks(g,499);
  const restored=restore(new Game({...g.config}),structuredClone(snapshot(g)));
  g.events=[];ticks(g,60);ticks(restored,60);
  assert.deepEqual(g.state.ultimates,restored.state.ultimates);
  assert.deepEqual(g.events,restored.events);
 }
});
test('air thumbnails, drops, field, swoop and impacts render at finite coordinates without changing simulation',()=>{
 for(const name of ['US','Pacific','Europe']){
  const {g,u}=call(name);
  const calls=[],c=new Proxy({globalAlpha:1},{get(a,key){return a[key]??((...args)=>{
   assert.ok(args.every(n=>typeof n!=='number'||Number.isFinite(n)),key);
   calls.push(key);
  });}});
  const r={ctx:c,width:1440,height:900,scale:.5,game:g,project(x,z,h=0){
    if(typeof x==='object')return this.project(x.x,x.z,x.h??0);
    return {x:720+(x-g.width*.5)*.5,y:450+(z-g.depth*.5)*.34-h*.5,scale:.5};
  }};
  drawUltimateAirThumbnail(c,u.kind,12,9,400,145);
  for(const n of [240,250,60]){
   ticks(g,n);const before=structuredClone(u);drawUltimateAir(r,u);assert.deepEqual(u,before);
  }
  assert.ok(calls.length>0);
 }
});
test('aegis intercepts in-flight threats, suppresses normal detonation and does not spend twice',()=>{
 const {g,u,p}=call('Europe');ticks(g,360);g.events=[];
 const missile=createMissileSupport(g,1,p,++g.id);
 for(let i=0;i<70;i++){
  missile.age+=.05;g.state.time+=.05;updateMissileSupport(g,missile,.05);
 }
 assert.equal(missile.intercepted,true);assert.equal(missile.impacts,0);
 assert.equal(u.absorbed,MISSILE_RULES.DAMAGE);assert.equal(g.events.some(e=>e.type==='explosion'),false);
 const interceptions=g.events.filter(e=>e.type==='aegisIntercept');
 assert.equal(interceptions.length,1);assert.ok(interceptions[0].h>0);
});
for(const type of ['rafale','wz10'])test(type+' salvo resolves each projectile independently on opposite sides of a shield',()=>{
 const {g,u,p}=call('Europe');ticks(g,360);g.units=[];g.events=[];
 const safe=g.spawnUnit(0,{...p,kind:'tank'}),open=g.spawnUnit(0,{...p,x:p.x+850,kind:'tank'});
 safe.hp=safe.maxHp=open.hp=open.maxHp=100000;
 const raf=type==='rafale';
 const strike=raf?createRafaleSupport(1,p,914,g):
  createWz10Support(g,1,normalizeWz10Target({...p,x:p.x-190,width:1500,depth:560},g),914);
 if(!raf){
  // Isolate its heavy departure volley, independent of the previous cannon pass.
  for(const plane of strike.planes){plane.cannonSlot=WZ10_RULES.CANNON_ROUNDS;plane.rocketSlot=WZ10_RULES.ROCKETS;}
  strike.age=strike.departureAt;
 }
 for(let i=0;i<720;i++){
  strike.age+=1/60;g.state.time+=1/60;
  if(raf)updateIncendiarySupport(g,strike,1/60);else updateWz10Support(g,strike,1/60);
 }
 const stopped=g.events.filter(e=>e.type==='aegisIntercept'),hit=g.events.filter(e=>e.type==='explosion');
 const count=raf?strike.missileShots:strike.heavyMissileShots;
 assert.equal(count,raf?18:8);
 assert.ok(stopped.length&&hit.length);assert.equal(stopped.length+hit.length,count);
 assert.equal(new Set([...stopped,...hit].map(e=>e.projectileId)).size,count);
 assert.equal(strike.impacts,hit.length);
 assert.equal(u.absorbed,stopped.length*(raf?RAFALE_RULES.DAMAGE:WZ10_RULES.HEAVY_MISSILE_DAMAGE));
 assert.ok(stopped.every(e=>e.h>0));assert.equal(safe.hp,safe.maxHp);assert.ok(open.hp<open.maxHp);
});
test('rolling sweep is intercepted inside the dome while bombs outside still hit',()=>{
 const {g,u,p}=call('Europe',{width:1000});g.state.time+=6;updateUltimates(g,6);
 g.state.support.points[1]=5000;g.config.rightFaction='US';
 const selected=g.requestSupport(1,'nuke',{...p,width:680,depth:420});
 assert.equal(selected.ok,true,selected.reason);
 const rolling=g.state.ultimates[1];assert.equal(rolling.kind,'rolling');
 ticks(g,1380);
 assert.equal(rolling.impacts+rolling.interceptions,576);
 const inside=rolling.planes.flatMap(p=>p.targets).filter(t=>u.nodes.some(n=>Math.hypot(t.x-n.x,t.z-n.z)<=750)).length;
 assert.ok(inside>8&&inside<576);assert.equal(rolling.interceptions,inside);assert.equal(u.shield,Infinity);
 assert.equal(u.absorbed,inside*ROLLING.damage);
});
test('the moving front in either direction leaves the far lanes free and reopens the ground behind',()=>{
 for(const team of [0,1]){
  const g=new Game({mode:'ArmorConflict',leftFaction:'US',rightFaction:'US',map:10,seed:311,playerTeam:team,ultimateMode:'faction'});
  g.state.time=200;g.state.support.points[team]=5000;g.units=[];g.covers=[];
  assert.ok(g.requestSupport(team,'nuke').ok);
  const u=g.state.ultimates[0],dir=team?-1:1;
  const units=[.1,.89,.12].map((d,i)=>g.spawnUnit(i===2?team:1-team,{x:g.width*(team?1-d:d),z:g.depth/2,weapon:'AK'}));
  for(const a of units)a.invulnerable=true;
  const reaction=t=>{
   const dt=t-u.age;
   if(dt>0){g.state.time+=dt;updateUltimates(g,dt);}
   return units.map(a=>updateInfantryEvasion(g,a,1/60));
  };
  assert.equal(u.dir,dir);
  assert.deepEqual(reaction(0),[false,false,false]);
  assert.deepEqual(reaction(1.99),[false,false,false]);
  assert.deepEqual(reaction(2.01),[true,false,false]);
  assert.deepEqual(reaction(10.5),[false,false,false]);
  assert.deepEqual(reaction(16.4),[false,true,false]);
  assert.deepEqual(reaction(17.85),[false,false,false]);
  assert.deepEqual(reaction(19.3),[false,false,false]);
 }
});
test('tank data link pre-aims marked contacts but does not fire beyond actual gun range',()=>{
 const {g}=call('Pacific');g.covers=[];
 const tank=g.spawnUnit(0,{kind:'tank',x:1800,z:1800});
 const enemy=g.spawnUnit(1,{x:3915,z:1800,weapon:'AK'});
 const choose=()=>selectTankAiFire(g,tank,[enemy],{faction:'wp',canFireMain:true,repairRouteActive:false,targetOrder:()=>0,dt:1/60});
 assert.ok(!choose().aim);
 enemy.swarmMark={team:0,until:g.time+3};
 assert.equal(choose().aim,enemy);assert.equal(choose().cannonTrigger,false);
 enemy.x-=400;
 assert.equal(choose().cannonTrigger,true);assert.equal(choose().coaxTrigger,false);
});
test('thermobaric disable prevents an air defence attack until it clears',()=>{
 const {g,u,p}=call('Pacific');
 const tank=g.spawnUnit(1,{...p,kind:'tank'});tank.hp=tank.maxHp=30000;tank.disabledUntil=g.time+8;
 ticks(g,460);
 assert.equal(u.lost,0);assert.ok(!tank.antiDroneReady);
 ticks(g,100);assert.ok(tank.antiDroneReady>0&&u.drones.some(d=>d.hp<SWARM.hp));
});
