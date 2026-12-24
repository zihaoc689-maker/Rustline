import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {WEAPONS} from '../arsenal.js';
import {weaponSpread} from '../ballistics.js';
import {detectable} from '../field-art.js';
import {resolveOrderPoint} from '../field-support.js';
import {bannerCoated,bannerInMist,bannerGasSpeed,mistSight,mistAim,BANNER} from '../banner-rules.js';
import {advanceBannerMist,createBannerMist,advanceBannerAssault} from '../banner-support.js';
import {BANNER_VEHICLES} from '../banner-vehicles.js';
import {referenceWeaponPose} from '../reference-vehicle-art.js';
import {hyenaPose} from '../hyena-mount.js';
import {createArmoredSupport,armorSupportLimit,tankSupportLimit,armorSupportCount,tankSupportCount,updateTacticalSupport} from '../tactical-support.js';

function make(extra={}){
 const g=new Game({mode:'ArmorConflict',map:10,playerTeam:0,leftFaction:'BrokenBanner',rightFaction:'BrokenBanner',seed:310,...extra});
 g.state.support.points.fill(9999);g.events=[];return g;
}
function range(extra={}){
 const g=make(extra);g.units=[];g.supports=[];g.covers=[];g.sightLimit=Infinity;g.spectate();return g;
}
const center=g=>({x:g.width/2,z:g.depth/2});
function car(g,team,at,model='bb'){
 const v=createArmoredSupport(g,team,at.x,at.z,model,{});
 Object.assign(v,at,{deploymentComplete:true,phase:'free',direction:team?-1:1,facing:team?-1:1});
 g.supports.push(v);return v;
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const age=(g,wall,t)=>{g.state.time=t;wall.age=t;advanceBannerMist(g,wall);};

test('Only the 断旗 owner gains one regular slot. Pending tanks and partial vehicle calls fill the last slot without overcharging',()=>{
 for(const team of [0,1]){
  const g=make({leftFaction:team?'US':'BrokenBanner',rightFaction:team?'BrokenBanner':'Russia',playerTeam:team});
  const s=g.state.support;
  assert.deepEqual([0,1].map(t=>[tankSupportLimit(g,t),armorSupportLimit(g,t)]),team?[[3,4],[4,5]]:[[4,5],[3,4]]);
  assert.equal(tankSupportCount(g,team),2);
  assert.equal(g.requestSupport(team,'tank',center(g)).supportCount,2);
  assert.equal(tankSupportCount(g,team),4);
  assert.deepEqual([0,1,2].map(()=>{s.readyAt[team].armor=0;return g.requestSupport(team,'armor',center(g)).supportCount;}),[2,2,1]);
  assert.equal(armorSupportCount(g,team),5);
  const balance=s.points[team];
  for(const k of ['armor','tank']){
   s.readyAt[team][k]=0;
   assert.equal(g.requestSupport(team,k,center(g)).ok,false);
   assert.equal(s.points[team],balance);
   assert.equal(s.readyAt[team][k],0);
  }
  assert.equal(g.requestSupport(team,'a10').ok,true);
  assert.equal(armorSupportCount(g,team),5);
 }
});
test('Coalition allies keep their limits and breakthrough defenders cannot bypass the lock',()=>{
 const g=make({mode:'Monster',map:0,coalitionLanes:['US','BrokenBanner','Russia'],playerLane:1,playerFaction:'BrokenBanner'});
 for(const [i,faction] of g.coalitionFactions.entries()){
  const pair=faction==='BrokenBanner'?[2,3]:[1,2];
  assert.deepEqual([tankSupportLimit(g,0,faction),armorSupportLimit(g,0,faction)],pair);
  for(const [j,k] of ['tank','armor'].entries()){
   for(let n=0;n<=pair[j];n++){
    g.state.support.readyAt[i][k]=0;
    const cost=g.state.support.points[i];
    assert.equal(g.requestSupport(0,k,center(g),faction).ok,n<pair[j]);
    if(n===pair[j])assert.equal(g.state.support.points[i],cost);
   }
  }
 }
 const b=make({mode:'Breakthrough',map:0}),point={x:3200,z:800};
 assert.equal(b.requestSupport(0,'tank',point).ok,false);
 b.state.breakthrough.line=1;
 for(const t of [0,1]){
  assert.equal(armorSupportLimit(b,t),2);assert.equal(tankSupportLimit(b,t),t?0:2);
  for(let n=0;n<=2;n++)for(const k of ['armor','tank']){
   b.state.support.readyAt[t][k]=0;
   assert.equal(b.requestSupport(t,k,point).ok,n<2&&(k==='armor'||t===0));
  }
 }
});

test('Both charge skills work with no cursor. Eight runners spread targets, the truck prioritizes armor and drops stale locks',()=>{
 for(const team of [0,1]){
  const g=range({playerTeam:team}),p=center(g),foes=[];
  for(let i=0;i<8;i++)foes.push(g.spawnUnit(1-team,{x:p.x,z:p.z+(i-3.5)*220}));
  const tank=g.spawnUnit(1-team,{kind:'tank',x:p.x+(team?-1:1)*450,z:p.z});
  assert.equal(g.requestSupport(team,'missile').supportCount,8);
  assert.equal(g.requestSupport(team,'a10').supportCount,1);
  const runners=g.units.filter(u=>u.supportRole==='runner'),truck=g.supports.find(u=>u.bannerTruck);
  assert.equal(new Set(runners.map(u=>u.targetId)).size,8);
  assert.ok(runners.every(u=>u.hp===1200&&foes.some(e=>e.id===u.targetId)));
  assert.equal(truck.hp,4000);assert.equal(truck.targetId,tank.id);
  tank.hp=0;advanceBannerAssault(g,truck,1/60);
  assert.notEqual(truck.targetId,tank.id);assert.ok(foes.some(e=>e.id===truck.targetId));
  for(const u of foes)u.state='wounded';
  for(const u of [...runners,truck]){
   Object.assign(u,u.chargePoint);
   advanceBannerAssault(g,u,.01);
   assert.equal(u.targetId,null);assert.ok(u.hp>0);
   g.state.time=u.expires;advanceBannerAssault(g,u,.02);g.state.time=0;
   assert.equal(u.hp,0);
  }
  assert.ok(!g.events.some(e=>e.type==='bannerDetonation'));
 }
});

test('Contact damage, upgraded radii, outer falloff, friendly immunity and one effect per attacker',()=>{
 for(const [kind,radius,damage] of [['missile',420,4320],['a10',800,10800]]){
  const g=range(),at=center(g),id=g.requestSupport(0,kind).supportId;
  const unit=g.combatants().find(e=>e.id===id);Object.assign(unit,at);
  const [ally,enemy,edge,far]=[0,0,radius,radius+1].map((x,i)=>g.spawnUnit(i?1:0,{x:at.x+x,z:at.z}));
  const hits=new Map();g.hit=(e,amount)=>hits.set(e,(hits.get(e)??0)+amount);
  advanceBannerAssault(g,unit,1/60);advanceBannerAssault(g,unit,1/60);
  near(hits.get(enemy),damage);near(hits.get(edge),damage*.2);
  assert.ok(!hits.has(far)&&!hits.has(ally));
  assert.deepEqual(g.effects.filter(e=>e.kind==='banner').map(e=>[e.radius,e.truck]),[[radius,kind==='a10']]);
 }
});

test('Enemies alone are blinded while in the wall, even on a mirror match. Exiting restores accuracy immediately, sight over two seconds',()=>{
 for(const team of [0,1]){
  const g=range({playerTeam:1-team}),at=center(g),fire=1-team;
  const friend=g.spawnUnit(team,{...at,weapon:'AK'}),soldier=g.spawnUnit(fire,{...at,weapon:'AK'});
  const hostile=g.spawnUnit(team,{...at,x:at.x+690}),scout=g.spawnUnit(fire,{...at,x:at.x+640});
  assert.ok(g.takeControl(soldier));
  const before=[friend,soldier].map(u=>weaponSpread(u,WEAPONS.AK,0));
  const call=g.requestSupport(team,'incendiary',{x:at.x});
  assert.ok(call.ok);const zone=g.supports.find(s=>s.id===call.supportId);
  assert.deepEqual([zone.width,zone.depth,zone.z],[1200,g.depth,g.depth/2]);
  age(g,zone,2.48);assert.ok(detectable(g,hostile));
  age(g,zone,2.5);
  assert.ok(bannerInMist(soldier,g.time));assert.equal(mistSight(g,soldier),0);
  assert.equal(friend.bannerGas,undefined);assert.equal(scout.bannerGas,undefined);
  near(weaponSpread(friend,WEAPONS.AK,g.time),before[0]);near(weaponSpread(soldier,WEAPONS.AK,g.time),before[1]*3.5);
  assert.equal(mistAim(g,friend,scout),scout);
  assert.ok(g.aiCanAcquire(friend,scout));assert.ok(!g.aiCanAcquire(soldier,hostile));
  assert.ok(!detectable(g,hostile));assert.ok(detectable(g,scout)&&!detectable(g,friend));
  assert.equal(resolveOrderPoint(g,soldier,'focus',hostile),null);
  g.sightLimit=950;near(mistSight(g,soldier),0);g.sightLimit=Infinity;
  friend.x-=600;assert.equal(g.nearestEnemy(soldier),null);
  assert.ok(g.takeControl(scout));assert.ok(detectable(g,hostile));
  assert.ok(g.takeControl(soldier));assert.ok(!detectable(g,hostile));
  soldier.x=at.x-600;assert.ok(bannerInMist(soldier,g.time));
  soldier.x-=.01;
  assert.ok(!bannerInMist(soldier,g.time));assert.ok(!detectable(g,hostile));
  assert.ok(!g.aiCanAcquire(soldier,hostile));near(weaponSpread(soldier,WEAPONS.AK,g.time),before[1]);
  age(g,zone,4.5);assert.ok(detectable(g,hostile)&&g.aiCanAcquire(soldier,hostile));
  assert.equal(bannerGasSpeed(soldier,g.time),.7);
  age(g,zone,6.5);assert.ok(!bannerCoated(soldier,g.time));
 }
});

test('Overlap refreshes one timer. All vehicle weapons share the carrier fog penalty, and only hostile armor takes exactly 100% extra',()=>{
 for(const kind of ['blast','bullet','burn']){
  const g=range(),at=center(g);
  const enemy=g.spawnUnit(1,{...at,kind:'tank'}),friendly=g.spawnUnit(0,{...at,kind:'tank'});
  const truck=car(g,1,at),ally=car(g,0,at);
  const attacker={team:0},hit=v=>g.hit(v,100,{attacker:{...attacker,team:1-v.team},kind});
  const units=[enemy,friendly,truck,ally],baseline=units.map(hit);
  const actors=[enemy.cannon,enemy.coax,enemy.remote,truck.cannon,ally.cannon];
  const spread=actors.map(a=>weaponSpread(a,WEAPONS[a.weapon],0));
  const a=createBannerMist(g,at,0),b=createBannerMist(g,at,0);
  age(g,a,2.5);age(g,b,2.5);
  for(const [i,v] of units.entries()){
   const scale=v.team?2:1;
   near(hit(v),baseline[i]*scale);assert.equal(bannerGasSpeed(v,g.time),1);
  }
  for(const [i,actor] of actors.entries())near(weaponSpread(actor,WEAPONS[actor.weapon],g.time),spread[i]*(actor.weaponVehicle.team?3.5:1));
  for(const v of units)v.x+=650;
  age(g,a,6.499);age(g,b,6.499);
  near(hit(truck),baseline[2]*2);near(weaponSpread(truck.cannon,WEAPONS.BradleyHMG,g.time),spread[3]);
  age(g,a,6.5);age(g,b,6.5);near(hit(truck),baseline[2]);
  enemy.x=at.x;age(g,a,9.5);age(g,b,9.5);
  assert.ok(bannerInMist(enemy,g.time));
  age(g,a,17.5);age(g,b,17.5);assert.ok(!bannerInMist(enemy,g.time));assert.ok(bannerCoated(enemy,g.time));
 }
});

test('Monster guard allies are immune in all three lanes, even when sharing a different faction from the caster',()=>{
 const g=range({mode:'Monster',map:0,coalitionLanes:['US','BrokenBanner','Europe'],playerLane:1,playerFaction:'BrokenBanner'}),at=center(g);
 const squad=g.coalitionFactions.map((ownerFaction,i)=>g.spawnUnit(0,{...at,z:[1,at.z,g.depth-1][i],ownerFaction}));
 const enemies=squad.map(u=>g.spawnUnit(1,{x:u.x,z:u.z,kind:'monster'}));
 const call=g.requestSupport(0,'incendiary',at,'BrokenBanner');
 assert.ok(call.ok);
 const wall=g.supports.find(s=>s.id===call.supportId);
 age(g,wall,BANNER.mist.warning);
 for(const u of squad){assert.equal(u.hp,u.maxHp);assert.equal(u.bannerGas,undefined);assert.equal(mistSight(g,u),Infinity);}
 for(const u of enemies){assert.ok(bannerInMist(u,g.time));assert.equal(mistSight(g,u),0);assert.equal(bannerGasSpeed(u,g.time),.7);}
});

test('Hyena keeps the complete gun rigid, grips anchored and rendered tip on each live bullet origin across both teams and either side of the truck',()=>{
 const sprite=BANNER_VEHICLES.Hyena,mount={px:sprite.rightFacingWidth-sprite.pivot[0],py:sprite.pivot[1]};
 for(const team of [0,1])for(const facing of [-1,1])for(const slope of [-1.5,-.5,0,.35,1.35]){
  const g=range({playerTeam:team}),v=car(g,team,center(g));assert.ok(g.takeControl(v));
  const aim={x:v.x+facing*652,z:v.z+slope*550};
  for(let i=0;i<85&&!g.bullets.length;i++)updateTacticalSupport(g,1/60,{aim,fire:i>60});
  const bullet=g.bullets[0];assert.ok(bullet?.tankBore);
  const view={game:g,project:(x,z,h=0)=>({x:(x-v.x+350)*1.22,y:(z*.68-h)*1.22,scale:1.22})};
  const pose=referenceWeaponPose(view,v,'Hyena','cannon',v.cannon);
  for(const k of ['x','z','h'])near(pose.worldMuzzle[k],bullet.tankBore.origin[k]);
  assert.equal(pose.facing,facing);
  const zoom=1.22*sprite.scale,rig=hyenaPose(mount,pose,zoom);
  const muzzle=rig.at(1143,239),receiver=rig.at(455,239);
  near(pose.boreScreenOrigin.x+facing*(muzzle[0]-mount.px)*zoom,pose.muzzle.x);
  near(pose.boreScreenOrigin.y+(muzzle[1]-mount.py)*zoom,pose.muzzle.y);
  near((muzzle[0]-mount.px)*(receiver[1]-mount.py)-(muzzle[1]-mount.py)*(receiver[0]-mount.px),0);
  near(Math.hypot(rig.wrist[0]-rig.grip[0],rig.wrist[1]-rig.grip[1]),Math.hypot(89,102));
 }
});
