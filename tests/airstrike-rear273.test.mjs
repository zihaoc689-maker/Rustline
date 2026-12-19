import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {A10_RULES,SU25_RULES} from '../air-support.js';
import {AIRSTRIKE_REAR_NOTICE,airstrikeRearClear,REAR_LAYOUT} from '../fortifications.js';
import {INCENDIARY_RULES,RAFALE_RULES,THERMOBARIC_RULES,incendiaryHorizontalReach} from '../incendiary-support.js';
import {MISSILE_RULES,detonateMissile} from '../missile-support.js';
import {SUPPORT_AI_RULES,updateSupportCommander,updateTacticalSupport} from '../tactical-support.js';
import {TYPHOON_RULES} from '../typhoon-cluster.js';
import {WZ10_RULES} from '../wz10-support.js';

function field(team,faction,mode='Battle'){
 const game=new Game({mode,leftFaction:team===0?faction:'US',rightFaction:team===1?faction:'US',playerFaction:faction,playerTeam:team,seed:273});
 Object.assign(game,{units:[],supports:[],vehicles:[],events:[],effects:[]});
 game.state.support.points.fill(5000);
 return game;
}

function friendlySideOfEnemyRear(game,team){
 const rear=game.rearDefenses.find(line=>line.team===1-team);
 return {edge:rear.frontX+rear.facing*(REAR_LAYOUT.layerOffsets[0]+REAR_LAYOUT.segmentWidth/2),facing:rear.facing};
}

test('all airstrike footprints reject overlaps before spending, with an exact mirrored safe boundary',()=>{
 const cases=[
  ['US','a10',A10_RULES.DEFAULT_WIDTH/2,A10_RULES],['Russia','a10',SU25_RULES.DEFAULT_WIDTH/2,SU25_RULES],
  ['Europe','a10',TYPHOON_RULES.DEFAULT_WIDTH/2,TYPHOON_RULES],['Pacific','incendiary',WZ10_RULES.DEFAULT_WIDTH/2,WZ10_RULES],
  ['US','missile',MISSILE_RULES.BLAST_RADIUS],['Europe','incendiary',RAFALE_RULES.SEARCH_RADIUS],
  ['US','incendiary',incendiaryHorizontalReach(),null,true],['Russia','incendiary',THERMOBARIC_RULES.RADIUS,null,true]
 ];
 for(const [faction,kind,reach,rules,three] of cases)for(const team of [0,1])for(const mode of ['Battle','ArmorConflict']){
  const game=field(team,faction,mode),{edge,facing}=friendlySideOfEnemyRear(game,team),z=game.depth/2;
  const safeX=edge+facing*reach,unsafeX=safeX-facing*1;
  const target=x=>three?{areas:[{x,z},{x:safeX,z:z-160},{x:safeX,z:z+160}]}:
   {x,z,...(rules?{width:rules.DEFAULT_WIDTH,depth:rules.DEFAULT_DEPTH}:{})};
  const before=structuredClone(game.state.support);
  const reject=game.requestSupport(team,kind,target(unsafeX));
  assert.deepEqual(reject,{ok:false,reason:AIRSTRIKE_REAR_NOTICE},[faction,kind,team,mode].join('/'));
  assert.deepEqual(game.state.support,before);
  assert.ok(!game.supports.length&&!game.events.length);
  assert.ok(game.requestSupport(team,kind,target(safeX)).ok,[faction,kind,team,mode].join('/'));
 }
});

test('Rafale missiles can hit on the field side without locking or splashing into the protected rear',()=>{
 const game=field(0,'Europe'),{edge}=friendlySideOfEnemyRear(game,0),z=game.depth/2;
 const protectedUnit=game.spawnUnit(1,{kind:'tank',x:edge+30,z});
 const exposed=game.spawnUnit(1,{kind:'tank',x:edge-150,z});
 for(const unit of [protectedUnit,exposed])unit.hp=unit.maxHp=100000;
 assert.ok(game.requestSupport(0,'incendiary',{x:edge-RAFALE_RULES.SEARCH_RADIUS,z}).ok);
 for(let i=0;i<300;i++){
  game.state.time+=.035;
  updateTacticalSupport(game,.035);
 }
 const launches=game.events.filter(e=>e.type==='missileLaunch');
 assert.ok(launches.length>0&&launches.every(e=>e.targetId===exposed.id));
 assert.ok(exposed.hp<exposed.maxHp);
 assert.equal(protectedUnit.hp,protectedUnit.maxHp);
});

test('rear protection blocks new airstrike fire but preserves existing burns and land-vehicle strikes',()=>{
 const game=field(0,'US'),{edge}=friendlySideOfEnemyRear(game,0),z=game.depth/2;
 const protectedUnit=game.spawnUnit(1,{x:edge+1,z}),exposed=game.spawnUnit(1,{x:edge-5,z});
 for(const unit of [protectedUnit,exposed])unit.hp=unit.maxHp=100000;
 const x=edge-incendiaryHorizontalReach();
 assert.ok(game.requestSupport(0,'incendiary',{areas:[{x,z},{x:x-400,z:z-300},{x:x-400,z:z+300}]}).ok);
 const strike=game.supports[0],impact=strike.areas.find(area=>area.x===x+INCENDIARY_RULES.BOMB_HALF_SPACING).impactAt;
 updateTacticalSupport(game,impact+.3);
 assert.ok(exposed.burning&&exposed.hp<exposed.maxHp);
 assert.ok(!protectedUnit.burning);
 assert.equal(protectedUnit.hp,protectedUnit.maxHp);
 exposed.x=edge+30;
 const hp=exposed.hp;
 updateTacticalSupport(game,.5);
 assert.ok(exposed.burning);
 assert.ok(exposed.hp<hp);
 assert.equal(protectedUnit.hp,protectedUnit.maxHp);
 detonateMissile(game,{id:1000,kind:'bradleyMissile',team:0,x:edge+1,z},{damage:200,radius:60});
 assert.ok(protectedUnit.hp<protectedUnit.maxHp);
});

test('autonomous strikes skip rear-only enemies and reposition legal footprints toward exposed units',()=>{
 const game=field(0,'US'),{edge}=friendlySideOfEnemyRear(game,0),z=game.depth/2;
 game.spawnUnit(0,{x:1500,z});game.spawnUnit(1,{x:edge+50,z});
 game.state.support.points=[100,0];
 game.state.support.ai.nextThink=[0,Infinity];
 game.state.support.ai.nextCall=[0,Infinity];
 game.state.support.ai.plan[0]=SUPPORT_AI_RULES.PLAN.indexOf('missile');
 updateSupportCommander(game);
 assert.equal(game.supports.length,0);
 assert.equal(game.state.support.points[0],100);
 game.spawnUnit(1,{x:edge-25,z});
 game.state.support.ai.nextThink[0]=0;
 updateSupportCommander(game);
 assert.equal(game.supports.length,1);
 assert.equal(game.supports[0].x,edge-MISSILE_RULES.BLAST_RADIUS);
});

test('coalition monster spawn edges, smoke screening, and nuclear support are unchanged',()=>{
 const coalition=field(0,'US','Monster'),{width,depth}=coalition;
 assert.ok(airstrikeRearClear(coalition,0,{x:width-25},MISSILE_RULES.BLAST_RADIUS));
 assert.ok(coalition.requestSupport(0,'missile',{x:width-25,z:depth/2},'US').ok);
 const game=field(0,'Pacific'),z=game.depth/2,x=game.width-460;
 assert.ok(game.requestSupport(0,'a10',{areas:[{x,z:z-150},{x,z:z+150}]}).ok);
 game.state.support.points[0]=5000;
 assert.ok(game.requestSupport(0,'nuke').ok);
});
