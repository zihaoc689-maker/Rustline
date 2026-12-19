import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {A10_RULES as A,SU25_RULES} from '../air-support.js';
import {updateTacticalSupport,SUPPORTS} from '../tactical-support.js';
import {GameAudio,WEAPON_AUDIO,TRACKS_AUDIO,RELOAD_GAIN} from '../audio.js';
import {groundVehicleHitVolumes} from '../ground-vehicle-collision.js';

function strike(target={x:1950,z:570}){
 const g=new Game({mode:'Battle',playerTeam:0,seed:1160});g.units=[];g.covers=[];g.vehicles=[];g.random=()=>.5;g.state.support.points[0]=220;g.requestSupport(0,'a10',target);return {g,s:g.supports[0]};
}
function isolate(s,p){s.projectiles=[p];for(const plane of s.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A.ROCKETS_PER_PLANE;}}

test('A-10 cannon rounds deliver 360 damage after physical flight',()=>{
 const {g,s}=strike();updateTacticalSupport(g,1.2);const p=s.projectiles[0],enemy=g.spawnUnit(1,{x:p.targetX,z:p.targetZ});enemy.hp=enemy.maxHp=10000;isolate(s,p);
 assert.equal(enemy.hp,10000);updateTacticalSupport(g,p.flightSeconds+.00001);assert.equal(enemy.hp,10000-360);assert.equal(A.CANNON_DAMAGE,360);
 assert.equal(SUPPORTS.a10.cost,220);assert.equal(SUPPORTS.a10.cooldown,50);assert.equal(A.PLANE_STAGGER,1);assert.equal(A.WARNING_SECONDS,1.2);
});

test('a 900-damage rocket really hits infantry and armor, with a wider blast and unchanged friendly/rectangle safety',()=>{
 const {g,s}=strike();updateTacticalSupport(g,1.38);const p=s.projectiles.find(p=>p.kind==='rocket');isolate(s,p);
 const enemy=g.spawnUnit(1,{x:p.targetX,z:p.targetZ}),ally=g.spawnUnit(0,{x:p.targetX,z:p.targetZ}),outside=g.spawnUnit(1,{x:s.x-s.width/2-.01,z:p.targetZ}),tank=g.spawnUnit(1,{kind:'tank',x:p.targetX,z:p.targetZ});
 for(const u of [enemy,ally,outside])u.hp=u.maxHp=10000;
 const tankHP=tank.hp;updateTacticalSupport(g,p.flightSeconds+.00001);assert.equal(enemy.hp,9100);assert.equal(tank.hp,tankHP-900);assert.equal(ally.hp,10000);assert.equal(outside.hp,10000);
 assert.equal(A.ROCKET_DAMAGE/600,1.5);assert.equal(p.radius,180);
});

test('two planes finish exactly 458 cannon rounds and 24 rockets',()=>{
 const {g,s}=strike();updateTacticalSupport(g,9);assert.deepEqual(s.planes.map(p=>p.cannonShots),[229,229]);assert.deepEqual(s.planes.map(p=>p.rocketShots),[12,12]);assert.equal(s.impacts,482);assert.equal(s.projectiles.length,0);assert.equal(g.supports.length,0);
});

test('actual output gains preserve the latest A-10 mix and original reload cue reduction',async()=>{
 const nodes=[],node=()=>({connect(){},disconnect(){},gain:{value:0},pan:{value:0}}),a=new GameAudio();a.output={};a.context={state:'running',currentTime:0,createGain(){const n=node();nodes.push(n);return n;},createStereoPanner:node,createBufferSource:()=>({...node(),start(){},stop(){}})};
 for(const name of ['A10_GAU8','A10_Rocket','legacy_reload_ak_out'])a.buffers.set(name,{name});
 const listener={x:900,z:570};assert.deepEqual(await a.handle([{type:'shot',weapon:'A10_GAU8',...listener},{type:'shot',weapon:'A10_Rocket',...listener}],listener),[true,true]);
 const unit={id:9,hp:200,state:'reload',weapon:'AK',reloadTime:2.2,...listener},g={units:[unit],state:{paused:false,winner:null}};await a.handle([{type:'reload',weapon:'AK',unitId:9,duration:2.6,ammo:0,capacity:10}],listener);assert.deepEqual(await a.updateReloads(g,listener),[true]);
 assert.deepEqual(nodes.map(n=>n.gain.value),[2.1375,3.6,.425]);assert.equal(RELOAD_GAIN,.425);assert.ok(Math.abs(WEAPON_AUDIO.A10_GAU8.gain/1.425-1.5)<1e-8);assert.ok(Math.abs(WEAPON_AUDIO.A10_Rocket.gain/2.4-1.5)<1e-8);assert.equal(RELOAD_GAIN/.85,.5);
 assert.equal(WEAPON_AUDIO.AK.gain,.42);assert.equal(TRACKS_AUDIO.A10.gain,2.08);assert.equal(WEAPON_AUDIO.BradleyCannon.gain,4.8608625);assert.equal(WEAPON_AUDIO.AbramsCannon.gain,3.8025);
});


const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
function armor(g,p,kind,team=1){
 if(kind==='tank')return g.spawnUnit(team,{kind:'tank',x:p.targetX,z:p.targetZ});
 g.state.support.points[team]+=160;g.state.support.readyAt[team].armor=0;assert.equal(g.requestSupport(team,'armor',{x:p.targetX,z:p.targetZ}).ok,true);
 const car=g.supports.at(-1);Object.assign(car,{x:p.targetX,z:p.targetZ,phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0,roamPlan:{path:[],replanAt:Infinity}});return car;
}
function singleRound(kind,target){
 const {g,s}=strike(target);updateTacticalSupport(g,kind==='cannon'?1.2:1.38);const p=s.projectiles.find(p=>p.kind===kind);assert.ok(p);isolate(s,p);return {g,s,p};
}

test('GAU-8 applies base direct damage before armor and sends each shot approach to the spark effect',()=>{
 assert.equal(A.CANNON_ARMORED_DAMAGE_MULTIPLIER,1);
 for(const [kind,damageAfterArmor]of [['tank',100.8],['bradley',144]]){
  const {g,p}=singleRound('cannon'),target=armor(g,p,kind),before=target.hp;
  assert.equal(target.hp,before);updateTacticalSupport(g,p.flightSeconds+.00001);close(before-target.hp,damageAfterArmor);assert.equal(p.damage,360);
  const {armorContact:contact,armorApproach}=g.effects.find(e=>e.type==='a10CannonImpact');
  assert.ok(contact.h>30&&Math.abs(contact.x-target.x)<80);
  assert.deepEqual(armorApproach,{x:p.originX-p.targetX,z:p.originZ-p.targetZ,h:p.originH});
  const hit=g.events.find(e=>e.type==='bulletImpact'&&e.targetId===target.id);
  assert.deepEqual([hit.x,hit.z,hit.h],[contact.x,contact.z,contact.h]);
  const damage=before-target.hp;updateTacticalSupport(g,.01);close(before-target.hp,damage);
 }
});

test('each GAU-8 armor hit retains its own sparks through crowded battle effects',()=>{
 const {g,s,p}=singleRound('cannon'),target=armor(g,p,'tank');
 target.hp=target.maxHp=20000;
 const rounds=Array.from({length:9},()=>({...p,id:++g.id}));
 s.projectiles=rounds.slice();
 updateTacticalSupport(g,p.flightSeconds+.001);
 const shotIds=rounds.map(round=>round.id);
 const findSparks=()=>g.effects.filter(e=>e.type==='a10CannonImpact'&&e.armorContact).map(e=>e.sourceId);
 assert.deepEqual(findSparks(),shotIds);
 for(let i=0;i<220;i++)g.effect('spark',{x:1100,z:600});
 g.step(1/60,{});
 assert.deepEqual(findSparks(),shotIds);
 assert.ok(g.effects.length<=180);
});

test('a full GAU-8 pass hits the armored footprint from nose to tail, once per shell',()=>{
 const g=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'US',rightFaction:'Russia',seed:4});
 g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
 const point={x:g.width/2,z:g.depth/2};
 const tank=g.spawnUnit(1,{kind:'tank',...point});
 tank.hp=tank.maxHp=100000;
 const hits=[],emit=g.emit.bind(g);
 g.emit=(type,data)=>{
  if(type==='bulletImpact'&&data.weapon==='A10_GAU8'&&data.targetId===tank.id)hits.push(data);
  return emit(type,data);
 };
 g.state.support.points[0]=220;
 assert.ok(g.requestSupport(0,'a10',point).ok);
 const strike=g.supports[0];
 const armor=groundVehicleHitVolumes(tank);
 updateTacticalSupport(g,9);
 assert.equal(strike.cannonShots,458);
 const effects=g.effects.filter(effect=>effect.type==='a10CannonImpact');
 const inside=effects.filter(e=>armor.some(v=>e.x>=v.minX&&e.x<=v.maxX&&e.z>=v.minZ&&e.z<=v.maxZ));
 const sparks=effects.filter(e=>e.armorContact);
 assert.equal(inside.length,sparks.length);
 assert.equal(hits.length,sparks.length);
 assert.equal(new Set(sparks.map(e=>e.sourceId)).size,sparks.length);
 assert.ok(sparks.some(e=>e.x<tank.x-A.CANNON_SPLASH_RADIUS));
 assert.ok(sparks.some(e=>e.x>tank.x+A.CANNON_SPLASH_RADIUS));
 assert.deepEqual(hits.map(({x,z,h})=>({x,z,h})),sparks.map(e=>e.armorContact));
});

test('A-10 rockets double each armored vehicle actual blast damage while retaining distance falloff',()=>{
 for(const [kind,oldDamage]of [['tank',450],['bradley',585]])for(const distance of [0,90]){
  const {g,p}=singleRound('rocket'),target=armor(g,p,kind);target.z+=distance;const before=target.hp;
  updateTacticalSupport(g,p.flightSeconds+.00001);close(before-target.hp,oldDamage*2*(1-distance/180));assert.equal(p.damage,900);
 }
});

test('new anti-armor damage preserves invulnerability and protects friendly and rectangle-exterior vehicles',()=>{
 for(const kind of ['cannon','rocket'])for(const vehicle of ['tank','bradley'])for(const protection of ['friend','outside','invulnerable']){
  const {g,s,p}=singleRound(kind,{x:1950,z:570,width:240,depth:160}),target=armor(g,p,vehicle,protection==='friend'?0:1);
  if(protection==='outside'){target.x=s.x-s.width/2-.01;assert.ok(Math.hypot(target.x-p.targetX,target.z-p.targetZ)<p.radius,'exterior vehicle is physically in the would-hit radius');}
  if(protection==='invulnerable')target.invulnerable=true;
  const before=target.hp;updateTacticalSupport(g,p.flightSeconds+.00001);assert.equal(target.hp,before,`${kind} ${vehicle} ${protection}`);
 }
});

test('A-10 damage applies the armor bonus to vehicles and applies heavy infantry armor to infantry hits',()=>{
 for(const kind of ['cannon','rocket'])for(const heavy of [false,true]){
  const {g,p}=singleRound(kind),target=g.spawnUnit(1,{x:p.targetX,z:p.targetZ,weapon:'AK',...(heavy?{supportRole:'heavy'}:{})});target.hp=target.maxHp=10000;
  updateTacticalSupport(g,p.flightSeconds+.00001);close(10000-target.hp,(kind==='cannon'?360:900)*(heavy?.6:1));
 }
 const {g,p}=singleRound('rocket'),cover={id:'armor-cover',type:'sandbag',rearDefense:true,team:1,vehicleKind:'bradley',x:p.targetX,z:p.targetZ,w:40,d:40,h:52,hp:3000,maxHp:3000};g.covers=[cover];
 updateTacticalSupport(g,p.flightSeconds+.00001);assert.equal(cover.hp,2100,'cover damage remains the base 900 rather than the vehicle payload');
});


test('a Su-25 rocket reaches its blast point at 3000 and applies 720 base damage',()=>{
 const g=new Game({mode:'Battle',playerTeam:0,leftFaction:'Russia',seed:2701});
 g.units=[];g.covers=[];g.vehicles=[];g.state.support.points[0]=220;
 assert.ok(g.requestSupport(0,'a10',{x:g.width/2,z:g.depth/2}).ok);
 const [call]=g.supports;
 updateTacticalSupport(g,call.warningSeconds);
 const [rocket]=call.projectiles;
 assert.equal(rocket.weapon,'Su25_Rocket');
 assert.equal(rocket.speed,3000);
 assert.equal(rocket.damage,720);
 for(const plane of call.planes)plane.rocketShots=SU25_RULES.ROCKETS_PER_PLANE;
 const enemy=g.spawnUnit(1,{x:rocket.targetX,z:rocket.targetZ});
 enemy.hp=enemy.maxHp=10000;
 updateTacticalSupport(g,rocket.flightSeconds/2);
 assert.equal(enemy.hp,10000);
 updateTacticalSupport(g,rocket.flightSeconds/2+.00001);
 assert.equal(enemy.hp,9280);
});
