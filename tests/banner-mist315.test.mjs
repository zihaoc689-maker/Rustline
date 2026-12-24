import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BULLET_SPEEDS} from '../ballistics.js';
import {BANNER,BANNER_SKILLS,bannerCoated,bannerInMist,mistSight,mistVisionProgress,mistVisionStatus} from '../banner-rules.js';
import {createBannerMist,advanceBannerMist,advanceBannerAssault} from '../banner-support.js';
import {resolveOrderPoint} from '../field-support.js';
import {detectable,sightOpacity} from '../field-art.js';
import {spotProjectileHit,sharedSpotted} from '../air-recon.js';
import {createArmoredSupport,updateTacticalSupport} from '../tactical-support.js';
import {drawVehiclePassiveFeedback} from '../vehicle-passive-art.js';

function scene(team=0){
 const g=new Game({mode:'ArmorConflict',map:10,playerTeam:team,leftFaction:'BrokenBanner',rightFaction:'BrokenBanner',seed:315,weather:'clear'});
 g.spectate();g.state.paused=false;g.units=[];g.vehicles=[];g.covers=[];g.supports=[];g.effects=[];g.bullets=[];g.sightLimit=Infinity;
 g.state.support.points.fill(20000);
 for(const a of g.state.support.autoEnabled)for(const k of Object.keys(a))a[k]=false;
 return {g,x:g.width/2,z:g.depth/2};
}
function mistAt(g,t,...walls){
 g.state.time=t;
 for(const wall of walls){wall.age=t;advanceBannerMist(g,wall);}
}
function icons(game,v){
 const noop=()=>{};
 const r={game,ctx:{save:noop,restore:noop},width:2400,height:1600,project:(x,z,h)=>({x,y:z-h,scale:1}),rect:noop,poly:noop,line:noop,groundRing:noop};
 return drawVehiclePassiveFeedback(r,v).badges;
}

test('敌方毒雾阻断贴身锁定、命中共享与集火，换人接管不会重置恢复计时',()=>{
 for(const team of [0,1]){
  const {g,x,z}=scene(team),v=g.spawnUnit(team,{kind:'tank',x,z}),scout=g.spawnUnit(team,{x:x+710,z});
  const foe=g.spawnUnit(1-team,{x,z}),distant=g.spawnUnit(1-team,{x:x-730,z});
  assert.ok(g.takeControl(v));
  const wall=createBannerMist(g,{x},1-team,'BrokenBanner');
  assert.deepEqual([wall.width,wall.field.halfWidth,wall.warning,wall.endsAt-wall.warning],[1200,600,2.5,15]);
  mistAt(g,2.49,wall);assert.equal(sightOpacity(g,foe),1);
  mistAt(g,2.5,wall);
  spotProjectileHit(g,team,foe);assert.ok(sharedSpotted(g,team,foe));
  assert.equal(sightOpacity(g,foe),0);assert.equal(sightOpacity(g,scout),1);
  assert.equal(g.nearestEnemy(v),null);assert.equal(g.aiCanAcquire(v,foe),false);
  assert.equal(resolveOrderPoint(g,v,'focus',foe),null);
  assert.ok(!detectable(g,distant)&&!detectable(g,foe));
  assert.ok(bannerInMist(v,g.time)&&!bannerInMist(foe,g.time));
  assert.equal(mistSight(g,v),0);assert.ok(mistVisionStatus(v,g.time).includes('视野丧失'));
  v.x=x+601;foe.x=v.x+115;distant.x=v.x-2350;
  assert.equal(mistSight(g,v),0);
  mistAt(g,2.6,wall);assert.ok(!detectable(g,foe));
  mistAt(g,3.5,wall);
  assert.equal(mistVisionProgress(v,g.time),.5);assert.ok(mistVisionStatus(v,g.time).includes('50%'));
  assert.ok(g.aiCanAcquire(v,foe)&&detectable(g,foe)&&resolveOrderPoint(g,v,'focus',foe));
  assert.ok(!g.aiCanAcquire(v,distant)&&!detectable(g,distant));
  assert.ok(g.takeControl(scout));assert.ok(detectable(g,distant));
  assert.ok(g.takeControl(v));assert.ok(!detectable(g,distant));
  mistAt(g,4.5,wall);assert.equal(mistSight(g,v),Infinity);assert.ok(detectable(g,distant));
  assert.ok(bannerCoated(v,g.time));assert.equal(mistVisionStatus(v,g.time),'');
  mistAt(g,6.5,wall);assert.ok(!bannerCoated(v,g.time));
 }
});

test('雾墙消散后视野仍由近及远恢复，恢复时遵守天气视距上限，黏附另计',()=>{
 const {g,x,z}=scene(),v=g.spawnUnit(0,{kind:'tank',x:x-600,z}),near=g.spawnUnit(1,{x:x-400,z}),far=g.spawnUnit(1,{x:x+250,z});
 assert.ok(g.takeControl(v));
 const wall=createBannerMist(g,{x},1,'BrokenBanner');g.sightLimit=950;
 for(const t of [2.5,11.5,17.499]){mistAt(g,t,wall);assert.ok(bannerInMist(v,t));assert.equal(mistSight(g,v),0);}
 mistAt(g,17.5,wall);assert.equal(wall.phase,'fading');assert.equal(mistSight(g,v),0);
 let prior=0;
 for(let i=1;i<120;i++){
  mistAt(g,17.5+i/60,wall);
  const radius=mistSight(g,v);
  assert.ok(radius>prior&&radius<950);prior=radius;
  for(const target of [near,far]){
   assert.equal(g.aiCanAcquire(v,target),Math.abs(target.x-v.x)<=radius);
   assert.equal(detectable(g,target),g.aiCanAcquire(v,target));
  }
  if(i===60){assert.equal(radius,475);assert.ok(detectable(g,near)&&!detectable(g,far));}
 }
 mistAt(g,19.5,wall);assert.equal(mistSight(g,v),Infinity);assert.ok(bannerCoated(v,g.time));
 far.x+=150;mistAt(g,19.8,wall);assert.ok(!detectable(g,far)&&!g.aiCanAcquire(v,far));
 mistAt(g,21.5,wall);assert.ok(!bannerCoated(v,g.time));
});

test('重叠的雾墙不会提前恢复视野，再进雾立即清空进度。雾内单位不提供共享近距视野',()=>{
 const {g,x,z}=scene(),v=g.spawnUnit(0,{kind:'tank',x,z}),foe=g.spawnUnit(1,{x,z});
 g.sightLimit=950;
 const a=createBannerMist(g,{x:x-450},1),b=createBannerMist(g,{x:x+450},1);
 mistAt(g,2.5,a,b);assert.ok(!detectable(g,foe));
 v.x=x+500;mistAt(g,3.5,a,b);assert.equal(mistSight(g,v),0);
 v.x=x+1051;mistAt(g,4.5,a,b);assert.equal(mistVisionProgress(v,g.time),.5);
 v.x=x+1000;mistAt(g,4.6,a,b);assert.equal(mistSight(g,v),0);
 v.x=x+1051;mistAt(g,5.6,a,b);assert.equal(mistVisionProgress(v,g.time),.5);
 mistAt(g,6.6,a,b);assert.equal(mistSight(g,v),Infinity);
});

test('亡命冲锋和死亡快车在毒雾内放弃已锁定的贴身目标',()=>{
 for(const skill of ['missile','a10']){
  const {g,x,z}=scene(),foe=g.spawnUnit(1,{x,z});
  const call=g.requestSupport(0,skill);
  const unit=g.combatants().find(u=>u.id===call.supportId);
  Object.assign(unit,{x,z,targetId:foe.id,seekAt:90,chargePoint:{x:x+1000,z}});
  const wall=createBannerMist(g,{x},1);
  mistAt(g,2.5,wall);advanceBannerAssault(g,unit,1/60);
  assert.equal(unit.targetId,null);assert.ok(!unit.spentCharge&&!unit.pounce&&unit.hp>0);
 }
});

test('鬣狗在双方与废铁洪流中独立使用 4000 弹速，短停压制徽标和实际射速同步',()=>{
 assert.equal(BULLET_SPEEDS.BradleyHMG,3125);
 assert.equal(BANNER_SKILLS.incendiary.cooldown,64);
 for(const team of [0,1]){
  const {g,x,z}=scene(team),dir=team?-1:1;
  const v=createArmoredSupport(g,team,x,z,'bb',{});
  Object.assign(v,{x,z,phase:'free',deploymentComplete:true,direction:dir,facing:dir});g.supports.push(v);
  const badge=()=>icons(g,v).includes('hyenaSuppression');
  assert.ok(g.takeControl(v));
  const tick=input=>{g.state.time+=1/60;updateTacticalSupport(g,1/60,input);};
  for(let n=0;n<25;n++)tick({aim:{x:x+dir*1200,z},fire:true});
  assert.ok(g.bullets.length>0&&g.bullets.every(b=>b.speed===4000&&b.range===1500));
  assert.ok(badge());assert.equal(v.cannon.fireRateMultiplier,BANNER.HYENA_RATE);
  for(let n=0;n<20;n++)tick({x:dir,moveX:dir,aim:{x:x+dir*1200,z}});
  assert.ok(v.moving&&!badge());assert.equal(v.cannon.fireRateMultiplier,1);
  for(let n=0;n<60;n++)tick({});
  assert.ok(!v.moving&&badge());assert.equal(v.cannon.fireRateMultiplier,1.2);
  v.disabledUntil=g.time+1;assert.ok(!badge());
  v.disabledUntil=g.time;v.destroyed=true;assert.ok(!badge());
  v.destroyed=false;v.hp=0;assert.ok(!badge());
  assert.ok(!icons(g,g.spawnUnit(team,{kind:'tank',x,z})).includes('hyenaSuppression'));
  g.state.time=150;assert.ok(g.requestSupport(team,'steelFlood').ok);
  const fleet=g.supports.filter(a=>a.steelFlood);
  assert.equal(fleet.length,5);
  for(const a of fleet)assert.equal(BULLET_SPEEDS[a.cannon.weapon]*a.cannon.projectileSpeedMultiplier,4000);
 }
});
