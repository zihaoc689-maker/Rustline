import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {drawIncendiaryAirstrike} from '../incendiary-art.js';
import {INCENDIARY_RULES as I,THERMOBARIC_RULES as T,incendiaryHorizontalReach,normalizeIncendiaryTarget,vehicleThermobaricDisabled} from '../incendiary-support.js';
import {BRADLEY_RULES,setAutomaticSupport,updateSupportCommander,updateTacticalSupport} from '../tactical-support.js';
import {TANK_RULES} from '../tank-support.js';
import {airstrikeForwardPoint,airstrikeRearClear} from '../fortifications.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from '../reference-aircraft-layout.js';
import {WORLD} from '../catalog.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
const center={x:1500,z:620};
const midfield=[center,{x:2620,z:620},{x:3200,z:900}];
function scene(team=0,faction='Russia',enemy='Europe',map=1){
 const game=new Game({mode:'Battle',map,playerTeam:team,leftFaction:team?enemy:faction,rightFaction:team?faction:enemy,seed:16934});
 game.units=[];game.vehicles=[];game.covers=[];game.supports=[];game.events=[];
 game.state.support.points[team]=1000;
 return game;
}
function call(game,team,areas){
 assert.ok(game.requestSupport(team,'incendiary',{areas}).ok);
 return game.supports.at(-1);
}
function advance(game,support,age){
 const dt=age-support.age;
 game.state.time+=dt;updateTacticalSupport(game,dt);
}
function events(game,kind){return game.events.filter(e=>e.type==='explosion'&&e.kind===kind);}

test('Russian support drops three thermobaric bombs in either direction and independently completes the final wave',()=>{
 for(const map of [1,2,3,4,5,6,7,8])for(const team of [0,1]){
  const game=scene(team,'Russia','Europe',map);
  const outbound=airstrikeForwardPoint(game,team,{x:team?0:game.width,z:608},T.RADIUS);
  const s=call(game,team,[{x:game.width*.35,z:608},{x:game.width*.58,z:608},outbound]);
  assert.equal(s.attackPattern,'thermobaric');
  assert.equal(s.planes.length,3);
  assert.ok(s.planes.every((p,i)=>p.aircraft==='Su-34'&&p.h===425+i*24&&p.pitch===0&&p.bank===0));
  for(const plane of s.planes)near(Math.abs(plane.exitX-plane.entryX)/(plane.exitAt-plane.entryAt),1796.875);
  assert.equal(game.state.support.spent[team],I.COST);
  assert.equal(game.state.support.readyAt[team].incendiary,I.COOLDOWN);
  const first=s.areas[0],last=s.areas.at(-1),exit=s.planes.at(-1).exitAt;
  assert.equal(last.x,outbound.x);
  assert.ok(s.areas.every(a=>a.radius===598));
  advance(game,s,first.releaseAt+.02);
  assert.equal(s.bombs.length,1);assert.equal(s.bombs[0].kind,'thermobaric');
  assert.ok(s.bombs[0].h>0&&s.bombs[0].planeId===first.planeId);
  const pilot=s.planes.find(plane=>plane.id===first.planeId);
  const origin=referenceAircraftPoint({...pilot,x:pilot.x-pilot.direction*I.PASS_SPEED*.02},'su34',REFERENCE_AIRCRAFT.su34.mounts.bombs[0]);
  const release=game.events.find(e=>e.type==='thermobaricRelease');
  near(release.x,origin.x);near(release.z,origin.z);near(release.h,origin.h);
  assert.equal(events(game,'thermobaric').length,0);
  advance(game,s,exit+.001);
  assert.ok(game.supports.includes(s)&&s.planes.every(p=>!p.visible));
  const waveEndsAt=last.impactAt+T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS;
  assert.equal(Boolean(last.waveComplete),s.age>=waveEndsAt);
  if(s.age<waveEndsAt)advance(game,s,waveEndsAt+.001);
  assert.equal(s.impacts,3);
  assert.equal(game.events.filter(e=>e.type==='thermobaricRelease').length,3);
  assert.equal(events(game,'thermobaric').length,3);
  assert.equal(events(game,'thermobaricWave').length,3);
  assert.ok(s.areas.every(a=>a.waveComplete&&a.waveRadius===T.RADIUS));
  assert.equal(game.incendiaryZones.length,0);
  assert.equal(game.incendiaryBurning.size,0);
  advance(game,s,last.impactAt+T.VISUAL_SECONDS+.01);
  assert.ok(!game.supports.includes(s));
 }
});

test('both bombers drop ahead of either target with an accelerating descent and a tangent-aligned nose',()=>{
 for(const [faction,model] of [['US','f4e'],['Russia','su34']])for(const team of [0,1]){
  const game=scene(team,faction),s=call(game,team,midfield),area=s.areas[0],plane=s.planes[0],angles=[];
  const ctx={save(){},restore(){},translate(){},rotate(a){angles.push(a);},scale(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},fillRect(){}};
  const r={ctx,width:10000,height:3000,snap:Math.round,project:(x,z,h=0)=>({x:x+2200,y:1000+z-h,scale:1}),line(){}};
  const duration=area.flightSeconds,speed=(team?-1:1)*I.PASS_SPEED;
  assert.ok(duration>.9);
  assert.ok(Math.abs(area.x-area.releasePoint.x)>1600);
  near(area.releasePoint.x+speed*duration,area.x);
  near(area.releasePoint.h-WORLD.gravity*duration*duration/2,0);
  for(const fraction of [0,.25,.7,.999]){
   const elapsed=duration*fraction;
   advance(game,s,area.releaseAt+elapsed);
   const bomb=s.bombs.find(bomb=>bomb.planeId===plane.id);
   assert.ok(bomb);
   near(bomb.x,area.releasePoint.x+speed*elapsed);near(bomb.z,area.z);near(bomb.vh,-WORLD.gravity*elapsed);
   near(bomb.h,area.releasePoint.h-WORLD.gravity*elapsed*elapsed/2);
   if(fraction===0){
    const mount=referenceAircraftPoint(plane,model,REFERENCE_AIRCRAFT[model].mounts.bombs[0]);
    near(bomb.x,mount.x);near(bomb.h,mount.h);
   }
   angles.length=0;
   const visibleBombs=model==='f4e'&&elapsed>I.DROP_GAP_SECONDS?2:1;
   assert.equal(drawIncendiaryAirstrike(r,s,()=>null).bombs,visibleBombs);
   near(angles[0],Math.atan2(WORLD.gravity*elapsed,speed));
  }
  assert.equal(s.impacts,0);
  advance(game,s,area.impactAt);
  assert.equal(s.impacts,1);
  const hit=events(game,faction==='Russia'?'thermobaric':'incendiary')[0];
  near(hit.x,area.x);near(hit.z,area.z);
 }
});

test('thermobaric blast and wave deal bounded enemy damage with triple raw damage against armor',()=>{
 const game=scene(),s=call(game,0,midfield);
 const victim=(offset,team=1,kind='human')=>{
  const unit=game.spawnUnit(team,{kind,x:center.x+offset,z:center.z});
  unit.hp=unit.maxHp=5000;unit.shield=false;return unit;
 };
 const atCenter=victim(0),tank=victim(0,1,'tank'),onWave=victim(420),edge=victim(598),monster=victim(-598,1,'monster'),outside=victim(599),ally=victim(0,0),air=victim(0),invulnerable=victim(0);
 const vehicle={id:++game.id,vehicleKind:'bradley',team:1,state:'idle',x:edge.x,z:edge.z,h:0,hp:5000};
 const combatants=game.combatants.bind(game);
 game.combatants=()=>[...combatants(),vehicle];
 air.h=120;invulnerable.invulnerable=true;
 const impact=s.areas[0].impactAt;
 advance(game,s,impact-.005);
 assert.equal(atCenter.hp,5000);
 advance(game,s,impact+.01);
 near(5000-atCenter.hp,320);
 near(atCenter.disabledUntil,impact+4);
 near(5000-tank.hp,960*TANK_RULES.BLAST_MULTIPLIER);
 near(tank.disabledUntil,impact+4);
 assert.ok(vehicleThermobaricDisabled(tank,impact+3.99));
 assert.equal(vehicleThermobaricDisabled(tank,impact+4),false);
 assert.equal(vehicleThermobaricDisabled(vehicle,game.time),false);
 assert.equal(onWave.hp,5000);
 advance(game,s,impact+T.WAVE_DELAY_SECONDS+.10);
 assert.equal(onWave.hp,5000,'outer area waits until the ring reaches it');
 near(5000-atCenter.hp,1100);
 near(atCenter.disabledUntil,impact+T.WAVE_DELAY_SECONDS+4);
 near(tank.disabledUntil,impact+T.WAVE_DELAY_SECONDS+4);
 advance(game,s,impact+T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS+.001);
 near(5000-onWave.hp,780*(1-(1-T.EDGE_DAMAGE_MULTIPLIER)*420/598));
 near(5000-edge.hp,780*T.EDGE_DAMAGE_MULTIPLIER);
 near(5000-monster.hp,780*T.EDGE_DAMAGE_MULTIPLIER);
 near(monster.disabledUntil,impact+T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS+4);
 near(5000-tank.hp,3300*TANK_RULES.BLAST_MULTIPLIER);
 near(5000-vehicle.hp,2340*T.EDGE_DAMAGE_MULTIPLIER*BRADLEY_RULES.BLAST_MULTIPLIER);
 near(vehicle.disabledUntil,impact+T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS+4);
 assert.ok([outside,ally,air,invulnerable].every(unit=>unit.hp===5000&&unit.disabledUntil===undefined));
 assert.ok(game.effects.some(e=>e.kind==='thermobaric'&&e.strength===16&&e.duration===.62&&e.maxPixels===14));
 assert.ok(game.effects.some(e=>e.kind==='thermobaricWave'&&e.strength===11&&e.duration===.42&&e.maxPixels===14));
 const hp=[atCenter.hp,tank.hp,onWave.hp];outside.x=center.x;
 advance(game,s,impact+1.6);
 assert.deepEqual([atCenter.hp,tank.hp,onWave.hp],hp);
 assert.equal(outside.hp,5000);
 assert.equal(game.incendiaryZones.length,0);
 assert.equal(game.incendiaryBurning.size,0);
});

test('thermobaric knockback launches shielded, downed and fatally hit infantry',()=>{
 const game=scene(),s=call(game,0,midfield);
 const shield=game.spawnUnit(1,{x:center.x+35,z:center.z,weapon:'RiotSMG'});
 shield.hp=shield.maxHp=1000;
 const wounded=game.spawnUnit(1,{x:center.x-55,z:center.z});
 game.downUnit(wounded);
 const down=game.spawnUnit(1,{x:center.x,z:center.z+20});
 down.hp=302;
 const fatal=game.spawnUnit(1,{x:center.x,z:center.z-35,kind:'monster'});
 fatal.hp=10;
 game.random=()=>1;
 advance(game,s,s.areas[0].impactAt+.005);
 assert.equal(shield.state,'idle');assert.ok(shield.shield&&shield.velocity.x>0);
 assert.equal(wounded.state,'wounded');assert.ok(wounded.velocity.x<0);
 assert.equal(down.state,'wounded');assert.ok(down.velocity.z>0);
 assert.equal(fatal.state,'death');assert.ok(fatal.velocity.z<0);
 assert.ok([shield,wounded,down,fatal].every(unit=>unit.h>0&&unit.velocity.h>0));
 for(const unit of [shield,wounded,down,fatal])near(Math.hypot(unit.velocity.x,unit.velocity.z),217.5);
 for(const unit of [shield,wounded,down])near(unit.disabledUntil,s.areas[0].impactAt+4);
 assert.equal(fatal.disabledUntil,undefined);
});

test('Russian preview, purchase and automatic targeting use the wider payload border',()=>{
 const game=scene(),areas=[{x:0,z:0},{x:565,z:0},{x:2200,z:900}];
 const preview=normalizeIncendiaryTarget({areas:[areas[0]]},game,{partial:true,attackPattern:'thermobaric'});
 assert.deepEqual(preview.areas,[{x:608,z:608}]);
 assert.deepEqual(normalizeIncendiaryTarget({areas:[areas[0]]},game,{partial:true}).areas,[{x:incendiaryHorizontalReach()+10,z:I.RADIUS+10}]);
 assert.ok(normalizeIncendiaryTarget({areas},game));
 assert.equal(game.requestSupport(0,'incendiary',{areas}).ok,false);
 assert.equal(game.state.support.spent[0],0);
 game.spawnUnit(0,{x:1200,z:620});
 // The larger circle is clamped farther from the corner. Keep this unit just inside its arc.
 game.spawnUnit(1,{x:70,z:360});
 game.spawnUnit(1,{x:75,z:500});
 game.spawnUnit(1,airstrikeForwardPoint(game,0,{x:game.width-130,z:880},T.RADIUS));
 game.state.support.autoEnabled[0]={};
 assert.ok(setAutomaticSupport(game,0,'incendiary',true));
 game.state.time=8;updateSupportCommander(game);
 const support=game.supports.find(s=>s.attackPattern==='thermobaric');
 assert.ok(support&&support.areas.length===3);
 for(const a of support.areas){
  assert.equal(a.radius,598);
  assert.ok(a.x>=608&&a.x<=game.width-608&&a.z>=608&&a.z<=game.depth-608);
  assert.ok(airstrikeRearClear(game,0,a,a.radius));
 }
 assert.ok(game.events.some(e=>e.type==='supportAutoCall'&&e.kind==='incendiary'&&e.targetCount===3));
});

test('thermobaric artwork draws a flash followed by a growing ring and fading smoke',()=>{
 const game=scene(),s=call(game,0,midfield),marks=[];
 const ctx={save(){},restore(){},translate(){},rotate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},fillRect(){}};
 const r={ctx,width:4700,height:2100,snap:Math.round,project:(x,z,h=0)=>({x,y:z-h,scale:1}),line(){},rect(){},
  poly:(points,color)=>marks.push(color),groundRing:(x,z,radius,color)=>marks.push(color)};
 const a=s.areas[0];
 advance(game,s,a.releaseAt+.35);
 assert.equal(drawIncendiaryAirstrike(r,s,()=>null).bombs,1);
 advance(game,s,a.impactAt+.08);
 const flash=drawIncendiaryAirstrike(r,s,()=>null).bursts[0];
 assert.ok(flash.flash&&flash.plumes>0&&flash.waveRadius===0&&marks.includes('#fff6c2'));
 advance(game,s,a.impactAt+.42);
 const wave=drawIncendiaryAirstrike(r,s,()=>null).bursts[0];
 assert.ok(!wave.flash&&wave.waveRadius>flash.waveRadius&&wave.waveRadius<T.RADIUS&&marks.includes('#ffdeb0'));
 advance(game,s,a.impactAt+T.VISUAL_SECONDS+.001);
 assert.ok(!drawIncendiaryAirstrike(r,s,()=>null).bursts.some(b=>b.id===flash.id));
});

test('F-4E and Rafale keep their separate attack patterns',()=>{
 const american=scene(0,'US'),f4=call(american,0,midfield);
 assert.equal(f4.attackPattern,undefined);
 advance(american,f4,f4.areas[0].impactAt+1);
 assert.ok(american.incendiaryZones.length>0);
 assert.equal(events(american,'thermobaric').length,0);
 const european=scene(0,'Europe');
 assert.ok(european.requestSupport(0,'incendiary',center).ok);
 assert.equal(european.supports[0].attackPattern,'rafale-guided');
});
