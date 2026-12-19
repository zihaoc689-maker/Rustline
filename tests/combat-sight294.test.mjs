import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {A10_RULES,SU25_RULES,aircraftPose,aircraftMuzzle,createAirstrike,updateAirstrike} from '../air-support.js';
import {SCENE_RULES} from '../scene-plan.js';
import {sightOpacity,detectable,SIGHT_FADE} from '../field-art.js';
import {tacticalSummary} from '../tactical-map.js';
import {advanceInfantryGait,infantrySpritePose} from '../infantry-silhouette.js';
import {INFANTRY_MASK_ANIMATIONS,INFANTRY_MASKS} from '../infantry-silhouette-data.js';

const near=(v,expected)=>assert.ok(Math.abs(v-expected)<1e-7,v+' expected '+expected);
function battle(map=1,playerTeam=0){
 return new Game({mode:map===9?'Monster':map>=10?'ArmorConflict':'Battle',map,seed:294,playerTeam,
  leftFaction:'US',rightFaction:'Russia',weather:'clear',scene:{collapse:true,crates:true}});
}
function empty(team=0){
 const g=battle(1,team);
 Object.assign(g,{units:[],vehicles:[],covers:[],supplyStations:[],supports:[],playerId:null});
 return g;
}

test('2.94 | the Su-25 lead moves both launch rails exactly 300 units, including speed-limited approaches',()=>{
 for(const team of [0,1])for(const width of [240,900,1900])for(const x of [0,3500,11500]){
  const g={width:11500,depth:1900,config:{seed:42},state:{winner:null},units:[],supports:[],id:1,time:0,emit(){}};
  const strike=createAirstrike(g,team,{x,z:950,width,depth:850},1,'ru'),sign=team?-1:1;
  const edge=strike.x-sign*strike.width/2;
  const speed=(strike.width+1150)*.855/1.8;
  const dist=Math.max((edge-sign*1650-(team?g.width+500:-500))*sign,650,speed*.6);
  const seconds=Math.max(1.2,dist/((3*Math.sqrt(3000**2-(100/1.2)**2)+speed)/4));
  near(strike.flightPlan.attackSpeed,speed);
  near(strike.flightPlan.ingressSeconds,seconds);
  for(const plane of strike.planes){
   const launch=aircraftPose(strike,plane.index,plane.firstShotAt);
   near(plane.attackEnd-plane.attackStart,1.65);
   near(plane.firstShotAt,seconds+plane.index+.033);
   const original={...launch,x:edge-sign*(1650-speed*.033)};
   for(let rack=0;rack<2;rack++){
    const first=aircraftMuzzle(launch,'rocket',rack),prior=aircraftMuzzle(original,'rocket',rack);
    near((prior.x-first.x)*sign,300);
   }
  }
  strike.age=strike.planes[0].firstShotAt;
  updateAirstrike(g,strike,1/60);
  assert.equal(strike.projectiles.length,1);
  const round=strike.projectiles[0],muzzle=aircraftMuzzle(strike.planes[0],'rocket',0);
  near(round.originX,muzzle.x);near(round.originZ,muzzle.z);near(round.originH,muzzle.h);
  assert.equal(round.speed,3000);
 }
});

test('2.94 | the A-10 flies 10% slower only during the pass and retains the full salvo',()=>{
 assert.equal(SU25_RULES.ROCKETS_PER_PLANE,36);
 for(const team of [0,1])for(const width of [240,1060,2090]){
  const s=createAirstrike({width:9600,depth:2300},team,{x:4950,z:880,width,depth:700},2,'us');
  const oldSpeed=(width+1150)*.855/1.35;
  near(s.flightPlan.attackSpeed,oldSpeed*.9);
  for(const p of s.planes){
   near(p.attackEnd-p.attackStart,1.35);
   const a=aircraftPose(s,p.index,p.attackStart),b=aircraftPose(s,p.index,p.attackEnd);
   near((b.x-a.x)*p.direction,oldSpeed*.9*1.35);
   near((s.x-a.x)*p.direction,width/2+1400);
  }
 }
 assert.deepEqual([A10_RULES.CANNON_ROUNDS_PER_PLANE,A10_RULES.ROCKETS_PER_PLANE,A10_RULES.CANNON_SPEED],[229,12,4000]);
});

test('2.94 | all destructible building types scale by footprint, wear tracks damage, and ruins occur only at zero',()=>{
 let checked=0;
 for(let map=1;map<=12;map++){
  const g=battle(map,-1);
  for(const b of g.scene.structures){
   if(b.type==='crate'){assert.equal(b.structureMax,850);continue;}
   const factor=Math.min(1.65,Math.max(.55,b.w*b.d/80000));
   assert.equal(b.structureMax,Math.round(8400*3*factor));
   assert.equal(b.structureHP,b.structureMax);
   checked++;
  }
  const b=g.scene.structures.find(c=>c.terrainSolid&&c.structureMax);
  if(!b)continue;
  const damage=Math.round(8400*Math.min(1.65,Math.max(.55,b.w*b.d/80000)));
  assert.equal(g.damageCover(b,damage,null,'bullet',{x:b.x,z:b.z,h:20}),damage);
  near(b.weathering,damage/b.structureMax);
  g.damageCover(b,b.structureHP-1);
  assert.equal(b.structureHP,1);assert.ok(g.covers.includes(b));
  g.damageCover(b,1);assert.ok(!g.covers.includes(b));
 }
 assert.ok(checked>40);
 assert.equal(SCENE_RULES.buildingHP,25200);
});

test('2.94 | visible art and both maps share one reversible clock, targeting follows actual shared sight',()=>{
 const g=empty(),mid=g.width/2,z=g.depth/2;
 const ally=g.spawnUnit(0,{x:mid-550,z}),enemy=g.spawnUnit(1,{x:mid,z});
 g.sightLimit=300;
 const at=(t,u=enemy)=>{g.state.time=t;return sightOpacity(g,u);};
 assert.equal(at(0),0);assert.equal(at(0,ally),1);
 ally.x=mid-220;
 assert.equal(at(.2),0);assert.equal(detectable(g,enemy),true);
 near(at(.35),.5);near(at(.35),.5);
 assert.equal(at(.5),1);
 ally.x=mid-550;near(at(.7),1);
 assert.equal(detectable(g,enemy),false);
 assert.ok(!tacticalSummary(g).units.includes(enemy));
 const r=Object.assign(Object.create(Renderer.prototype),{game:g,boxes:[{x:0,y:0,w:100,h:100,unit:enemy}]});
 assert.equal(r.pickUnit(50,50,{enemiesOnly:true,playerTeam:0}),null);
 near(at(.91),.5);near(at(.91),.5);near(at(1.12),0);
 ally.x=mid-220;near(at(1.4),0);near(at(1.55),.5);
 ally.x=mid-550;
 const peak=at(1.60);assert.ok(peak>.5&&peak<1);
 const dropping=at(1.69);assert.ok(dropping<peak&&dropping>0);
 ally.x=mid-225;const valley=at(1.8);
 assert.ok(valley<dropping&&valley>0);
 assert.ok(at(1.81)>valley);near(at(2.12),1);
 assert.deepEqual(SIGHT_FADE,{enter:.30,leave:.42});
});

test('2.94 | friendly, spectator, weather, hidden casualties, match end and reset do not share stale visibility',()=>{
 const g=empty(1),mid=g.width/2,z=g.depth/2;
 const friendly=g.spawnUnit(1,{x:mid,z}),enemy=g.spawnUnit(0,{x:mid+650,z});
 g.sightLimit=300;
 assert.equal(sightOpacity(g,friendly),1);assert.equal(sightOpacity(g,enemy),0);
 g.state.time=.2;enemy.hp=0;enemy.state='death';
 assert.equal(sightOpacity(g,enemy),0);
 g.sightLimit=Infinity;near(sightOpacity(g,enemy),0);
 g.state.time=.35;near(sightOpacity(g,enemy),.5);
 g.state.time=.5;near(sightOpacity(g,enemy),1);
 g.sightLimit=300;near(sightOpacity(g,enemy),1);
 g.state.time=.93;near(sightOpacity(g,enemy),0);
 g.config.playerTeam=-1;assert.equal(sightOpacity(g,enemy),1);
 g.config.playerTeam=1;g.state.winner=0;assert.equal(sightOpacity(g,enemy),1);
 g.state={...g.state,time:0,winner:null};friendly.x=enemy.x-50;
 assert.equal(sightOpacity(g,enemy),1);
});

test('2.94 | the turn-and-fire stride is forward for both sides, four factions, heavy units and weapon actions',()=>{
 const atlas=JSON.parse(readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
 const pacific=JSON.parse(readFileSync(new URL('../assets/pacific-infantry.json',import.meta.url)));
 for(const faction of ['US','Russia','Europe','Pacific'])for(const heavy of [true,false])
 for(const running of [true,false])for(const facing of [-1,1]){
  const u={kind:'human',hp:90,faction,supportRole:heavy?'heavy':null,weapon:heavy?'Gatling':'AK',
   moving:true,gaitPhase:0,anim:'idle',running,facing};
  const bank=faction==='Pacific'?pacific:atlas;
  for(const action of ['fire','reload','idle']){
   u.anim=action;
   const phase=u.gaitPhase;
   advanceInfantryGait(u,-facing,0);
   assert.ok(u.gaitPhase>phase);
   const pose=infantrySpritePose(u,14);
   const turn=running?'runTurn':'walkTurn';
   assert.equal(pose.anim,turn);
   assert.equal(pose.footFacing,-facing);assert.equal(pose.facing,facing);
   assert.equal(bank.animations[pose.key][turn].length,20);
   for(let frame=0;frame<20;frame++){
    const p=infantrySpritePose({...u,gaitPhase:(frame+.05)/20},14);
    assert.equal(p.silhouette,INFANTRY_MASKS[INFANTRY_MASK_ANIMATIONS[p.key][turn][frame]]);
   }
  }
  advanceInfantryGait(u,facing*.001,2);
  assert.equal(infantrySpritePose(u,14).footFacing,-facing);
  advanceInfantryGait(u,facing,0);
  assert.equal(infantrySpritePose(u,14).anim,running?'run':'walk');
 }
});

test('2.94 | AI travel passes its old aim point without reversing and resolved motion overrides blocked input',()=>{
 const g=empty();
 for(const team of [0,1]){
  const dir=team?-1:1;
  const u=g.spawnUnit(team,{x:g.width/2,z:g.depth/2,weapon:'AK'});
  u.aimX=u.x+dir*7;
  for(let i=0;i<95;i++){
   g.move(u,dir,0,1/60);
   assert.equal(u.facing,dir);assert.equal(u.gaitFacing,dir);
   assert.equal(infantrySpritePose(u,g.time).anim,'run');
  }
  u.targetId=9001;u.aimX=u.x-dir*3000;
  g.move(u,dir,0,1/60);assert.equal(u.facing,dir,'do not turn toward a far objective');
  u.aimX=u.x-dir*300;
  g.move(u,dir,0,1/60);assert.equal(u.facing,-dir,'the soldier can still cover a retreat');
  assert.equal(infantrySpritePose(u,g.time).anim,'runTurn');
  const saved=g.resolveCover;
  g.resolveCover=actor=>{actor.x-=dir*.8;};
  g.move(u,dir,0,1/60);assert.equal(u.gaitFacing,-dir);
  g.resolveCover=saved;
 }
});

