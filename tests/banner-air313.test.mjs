import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {BANNER,BANNER_SKILLS} from '../banner-rules.js';
import {drawBurningZone,drawIncendiaryAirstrike} from '../incendiary-art.js';
import {THERMOBARIC_RULES as T} from '../incendiary-support.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {updateTank} from '../tank-support.js';
import {drawVehiclePassiveFeedback} from '../vehicle-passive-art.js';

function battle(){
 const g=new Game({mode:'ArmorConflict',map:10,playerTeam:0,leftFaction:'BrokenBanner',rightFaction:'Russia',seed:313,weather:'clear'});
 g.spectate();g.units=[];g.vehicles=[];g.covers=[];g.supports=[];g.events=[];
 g.state.support.points.fill(5000);
 for(const a of g.state.support.autoEnabled)for(const kind in a)a[kind]=false;
 return g;
}
function view(game){
 const noop=()=>{};
 return {game,ctx:{save:noop,restore:noop},width:2200,height:1800,
  project:(x,z,h=0)=>({x,y:z-h,scale:1}),rect:noop,poly:noop,groundRing:noop,line:noop};
}
const center=g=>({x:g.width/2,z:g.depth/2});
const icons=(g,v)=>drawVehiclePassiveFeedback(view(g),v).badges;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

test('断旗两项即时支援按新费用判定，差一分不扣费，恰好足额可以呼叫',()=>{
 for(const [name,cost,delay] of [['missile',135,35],['a10',300,60]]){
  const g=battle(),state=g.state.support;
  assert.equal(BANNER_SKILLS[name].cost,cost);
  state.points[0]=cost-1;
  assert.equal(g.requestSupport(0,name).ok,false);
  assert.equal(state.spent[0],0);assert.equal(state.points[0],cost-1);
  state.points[0]++;
  assert.equal(g.requestSupport(0,name).ok,true);
  assert.equal(state.points[0],0);assert.equal(state.spent[0],cost);
  assert.equal(state.readyAt[0][name],delay);
 }
});

test('铁棺稳架射击的徽标与散布加成同步，移动、临界血量与其他车型不会误亮',()=>{
 const g=battle(),tank=g.spawnUnit(0,{kind:'tank',...center(g)});
 assert.equal(tank.name,'铁棺');
 for(const [fraction,moving,enabled] of [[1,false,true],[1,true,false],[.6,false,false],[.601,false,true],[.3,false,false]]){
  Object.assign(tank,{hp:tank.maxHp*fraction,moving});
  assert.equal(tank.cannon.shotSpreadMultiplier,enabled?.8:1);
  assert.equal(icons(g,tank).includes('ironSteadyShot'),enabled);
 }
 tank.hp=tank.maxHp;tank.bannerGas={team:1,vehicle:true,until:30};
 assert.deepEqual(icons(g,tank),['bannerVulnerability','ironSteadyShot']);
 assert.ok(!icons(g,g.spawnUnit(1,{kind:'tank',...center(g)})).includes('ironSteadyShot'));
 assert.ok(!icons(g,{...tank,kind:'armor'}).includes('ironSteadyShot'));
 tank.destroyed=true;
 assert.deepEqual(icons(g,tank),[]);
});

test('铁棺拆件抢修在实际加速维修时才亮，受击、补给站维修或达到 30% 时熄灭',()=>{
 const g=battle(),t=g.spawnUnit(0,{kind:'tank',...center(g)});
 const tick=time=>{g.state.time=time;updateTank(g,t,.1,{x:0,z:0,fire:false,aim:center(g)});};
 t.hp=700;t.lastArmorDamageAt=0;
 tick(5);assert.equal(t.hp,700);assert.deepEqual(icons(g,t),[]);
 tick(5.1);near(t.hp,718);assert.deepEqual(icons(g,t),['ironSalvage']);
 g.hit(t,60,{attacker:{id:99,team:1},kind:'bullet'});
 assert.ok(t.hp<718&&!t.fieldRepairing);assert.deepEqual(icons(g,t),[]);
 tick(10.2);assert.ok(icons(g,t).includes('ironSalvage'));
 t.repairing=true;assert.deepEqual(icons(g,t),['repair']);
 t.hp=t.maxHp*.30-2;
 tick(10.3);near(t.hp,t.maxHp*.30);assert.deepEqual(icons(g,t),[]);
 tick(10.4);near(t.hp,t.maxHp*.30+12);assert.ok(t.fieldRepairing);assert.deepEqual(icons(g,t),[]);
});

test('减稀两种余火时保留覆盖半径和寿命，美军燃烧弹不受影响',()=>{
 const r=view(battle());
 for(const [reportSupport,spec,n] of [['runnerBlast',BANNER.runners,21],['truckBlast',BANNER.truck,44],['incendiary',{fireSeconds:16,radius:345},22]]){
  const zone={id:22,age:1.7,x:1050,z:830,groundAssault:reportSupport!=='incendiary',reportSupport,radius:spec.radius,life:spec.fireSeconds-1.7};
  const before={...zone},drawn=drawBurningZone(r,zone);
  assert.equal(drawn.flames,n);assert.equal(drawn.radius,spec.radius);assert.deepEqual(zone,before);
 }
});

test('苏-34 在内圈与外圈分别按扩大后的真实边缘命中，失能从各自命中时刻计算',()=>{
 const g=battle(),c=center(g);
 assert.ok(g.requestSupport(1,'incendiary',{areas:[c,{...c,x:c.x-1050},{...c,x:c.x-1540}]}).ok);
 const s=g.supports[0],a=s.areas[0];
 assert.equal(a.x,c.x);assert.equal(a.radius,598);assert.equal(T.BURST_RADIUS,218.5);
 const targets=[218.5,218.51,598,598.01].map(d=>Object.assign(g.spawnUnit(0,{kind:'tank',x:c.x+d,z:c.z}),{hp:3800,maxHp:3800}));
 const step=dt=>{g.state.time+=dt;updateTacticalSupport(g,dt);};
 step(a.impactAt+.01);
 assert.deepEqual(targets.map(t=>t.hp<3800),[true,false,false,false]);
 near(targets[0].disabledUntil,a.impactAt+4);
 step(T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS);
 assert.deepEqual(targets.map(t=>t.hp<3800),[true,true,true,false]);
 near(targets[2].disabledUntil,a.impactAt+T.WAVE_DELAY_SECONDS+T.WAVE_SECONDS+4);
 assert.equal(g.incendiaryZones.length,0);
});

test('低画质下温压弹只减少次要粒子，波前和寿命不变，同一帧重复绘制稳定',()=>{
 const r=view(battle()),area={x:1100,z:860,impactAt:0,impacted:true,radius:598,burstId:313};
 const sample=(age,step)=>{
  r.effectParticleStep=()=>step;
  return drawIncendiaryAirstrike(r,{attackPattern:'thermobaric',age,areas:[area]}).bursts[0];
 };
 const a=sample(.41,1),b=sample(.41,3);
 near(a.waveRadius,299);near(a.waveRadius,b.waveRadius);
 assert.ok(a.embers>b.embers&&b.embers>0);
 assert.deepEqual(a,sample(.41,1));assert.equal(sample(T.VISUAL_SECONDS,1),undefined);
});
