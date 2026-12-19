import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../engine.js';
import {HIT_SIGHT_SECONDS,hasSharedSight,sharedSpotted,hasRecon,spotProjectileHit} from '../air-recon.js';
import {detectable,sightOpacity} from '../field-art.js';
import {infantrySpritePose as pose,THROW_POSE,displayedGrenade,CASUALTY_POSE} from '../infantry-silhouette.js';
import {INFANTRY_MASK_ANIMATIONS as masks} from '../infantry-silhouette-data.js';

const armies=['US','Russia','Europe','Pacific'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function scene(side=0,faction='US',mode='Battle'){
 const g=new Game({mode,map:mode==='Monster'?9:1,playerFaction:faction,playerTeam:side,leftFaction:faction,rightFaction:'Russia',seed:301});
 Object.assign(g,{units:[],vehicles:[],covers:[],events:[],supports:[],effects:[],bullets:[],grenades:[],supplyStations:[],sightLimit:210});
 g.state.time=1;g.random=()=>.5;
 return g;
}
function shot(g,friend,weapon='AK',z=friend.z,h=65){
 const id=++g.id,pen=weapon==='AbramsCannon',dx=friend.team===0?1:-1;
 const bullet={id,shotId:id,unitId:friend.id,team:friend.team,weapon,x:friend.x,z,h,originX:friend.x,originZ:z,dx,dz:0,
   startH:h,targetH:h,aimDistance:1100,distance:0,range:1100,speed:3600,age:0,damage:24,knockback:0,blastRadius:weapon==='BradleyCannon'?125:0,
   ignoreCoverIds:[],passedCoverIds:[],trail:[],...(pen?{penetrating:true,hitUnitIds:[]}:{})};
 g.bullets.push(bullet);g.updateBullets(1100/bullet.speed);
 return bullet;
}

test('301 • either side sees the specific unit actually hit by allied gunfire, with normal visibility fades and refresh',()=>{
 for(const side of [0,1]){
  const g=scene(side),z=570,x=2000,dx=side?-1:1;
  const player=g.spawnUnit(side,{player:true,x:x-dx*775,z});
  const ally=g.spawnUnit(side,{x:x-dx*710,z}),enemy=g.spawnUnit(1-side,{x,z});
  const other=g.spawnUnit(1-side,{x:x+dx*45,z:z+62});
  assert.equal(detectable(g,enemy),false);near(sightOpacity(g,enemy),0);
  assert.equal(g.nearestEnemy(player,1000),null);
  g.state.time+=.2;
  shot(g,ally);
  assert.ok(enemy.hp<enemy.maxHp);
  assert.ok(detectable(g,enemy)&&sharedSpotted(g,side,enemy));
  assert.ok(!detectable(g,other)&&!hasRecon(g,side)&&!hasSharedSight(g,1-side));
  assert.equal(g.nearestEnemy(player,1000)?.id,enemy.id);
  assert.equal(g.nearestEnemy(player,500),null);
  assert.ok(!g.aiCanAcquire(player,enemy,510));
  near(sightOpacity(g,enemy),0);g.state.time+=.35;near(sightOpacity(g,enemy),1);
  enemy.x+=dx*25;assert.ok(detectable(g,enemy));
  g.abramsSmokeZones.push({team:1-side,x:enemy.x,z,radius:120,endsAt:g.time+1});
  assert.ok(!g.aiCanAcquire(player,enemy,1000));
  g.state.time+=2;shot(g,ally);g.state.time+=2;
  assert.ok(detectable(g,enemy));near(sightOpacity(g,enemy),1);
  assert.equal(sharedSpotted(g,side,{...enemy}),false);
  g.state.time+=HIT_SIGHT_SECONDS-2+.01;
  assert.ok(!detectable(g,enemy));near(sightOpacity(g,enemy),1);
  g.state.time+=.46;near(sightOpacity(g,enemy),0);
  assert.equal(hasSharedSight(g,side),false);
 }
});

test('301 • a shell shares a direct contact only, not splash, blast, a miss, or a blocked shot',()=>{
 const g=scene(),a=g.spawnUnit(0,{x:1030,z:470}),t=g.spawnUnit(1,{x:1740,z:470});
 const neighbor=g.spawnUnit(1,{x:1760,z:535});
 g.hit(t,8,{attacker:a,kind:'blast'});
 assert.equal(detectable(g,t),false);
 shot(g,a,'AK',a.z,180);
 assert.equal(detectable(g,t),false);
 g.covers=[{id:80001,type:'sandbag',team:1,rearDefense:true,x:1380,z:a.z,w:90,d:130,h:120,hp:4000,maxHp:4000}];
 shot(g,a,'BradleyCannon');
 assert.ok(g.covers[0].hp<4000);assert.equal(detectable(g,t),false);
 g.covers=[];shot(g,a,'BradleyCannon');
 assert.ok(neighbor.hp<neighbor.maxHp);
 assert.ok(detectable(g,t)&&!detectable(g,neighbor));
});

test('301 • piercing shells reveal each contacted unit, shields still count, and marks cannot leak across teams or resets',()=>{
 const g=scene(),a=g.spawnUnit(0,{x:950,z:516}),targets=[1490,1730].map(x=>g.spawnUnit(1,{x,z:a.z}));
 const round=shot(g,a,'AbramsCannon');
 assert.deepEqual(round.hitUnitIds,targets.map(u=>u.id));
 assert.ok(targets.every(t=>detectable(g,t)));
 const tank=g.spawnUnit(1,{kind:'tank',x:1850,z:910});
 tank.forcefield={hp:500,maxHp:500};
 g.hit(tank,45,{attacker:a,kind:'bullet'});
 assert.equal(tank.hp,tank.maxHp);assert.ok(detectable(g,tank));
 g.state.paused=true;g.step(10,{});assert.ok(sharedSpotted(g,0,tank));
 spotProjectileHit(g,1,a);assert.ok(!sharedSpotted(g,1,a));
 g.state.paused=false;g.state.winner=1;
 assert.ok(!sharedSpotted(g,0,tank));g.restart();
 assert.ok(!hasSharedSight(g,0)&&!sharedSpotted(g,0,tank));
});

test('301 • coalition scouting works for a different allied army, including monster targets',()=>{
 const g=scene(0,'US','Monster'),x=g.width/2,z=g.depth/2;
 const a=g.spawnUnit(0,{x:x-700,z,ownerFaction:'Pacific'}),enemy=g.spawnUnit(1,{x,z,kind:'monster',monsterVariant:'brute'});
 g.sightLimit=170;
 assert.equal(detectable(g,enemy),false);
 shot(g,a);
 assert.ok(enemy.hp<enemy.maxHp&&detectable(g,enemy));
});

test('301 • every modern faction and body class supplies readable animation frames and matching contact strips',()=>{
 const atlas=file=>JSON.parse(readFileSync(new URL('../assets/'+file+'.json',import.meta.url)));
 const base=atlas('pixel-atlas'),pacific=atlas('pacific-infantry');
 const clips={fall:10,rise:14,wounded:12,crawl:16,death:16,proneDeath:10,bandage:32,rescue:32,toss:24,tossMove:24,
  strideRun:20,strideWalk:20,strideWalkTurn:20,strideRunTurn:20};
 for(const faction of armies)for(const body of ['Body','HeavyBody']){
  const a=faction==='Pacific'?pacific:base,k=faction+'/'+body;
  for(const [anim,count] of Object.entries(clips)){
   const track=a.animations[k][anim];
   assert.equal(track.length,count,k+'/'+anim);
   assert.equal(masks[k][anim].length,count);
   const unique=new Set(track.map(name=>a.frames[name].x+','+a.frames[name].y));
   assert.ok(unique.size>=Math.min(6,count),k+'/'+anim+' only '+unique.size+' poses');
  }
  for(const weapon of ['Gatling','HeavyRPG','HeavyFlamethrower']){
   assert.equal(masks[faction+'/Arms/'+weapon].reload.length,24);
  }
 }
});

const dt=1/60;
function step(g,frames,input={}){
 for(let f=0;f<frames;f++)g.step(dt,input);
}
function drill(faction,heavy=false){
 const g=scene(0,faction);
 const u=g.spawnUnit(0,{player:true,supportRole:heavy?'heavy':undefined,x:1950,z:550,weapon:heavy?'HeavyRPG':'AK'});
 g.playerId=u.id;u.cooldown=0;
 g.spawnUnit(1,{x:3800,z:520});
 // Leave the player's normal movement and all action timers live.
 g.updateAI=()=>{};
 return {g,u};
}

test('301 • knocked-down troops fall, wait, crawl by distance, and settle from prone without a standing death frame',()=>{
 for(const f of armies)for(const heavy of [false,true]){
  const {g,u}=drill(f,heavy);
  g.downUnit(u);
  assert.equal(pose(u,g.time).anim,'fall');
  step(g,24);
  assert.equal(pose(u,g.time).anim,'wounded');
  const input={moveX:-1,aim:{x:2600,z:550}};
  step(g,6,input);
  const crawl=pose(u,g.time);
  assert.ok(crawl.anim==='crawl'&&crawl.progress>0&&crawl.facing===-1);
  step(g,6,{aim:{x:2600,z:550}});
  assert.equal(pose(u,g.time).anim,'wounded');near(u.casualty.phase,crawl.progress);
  assert.equal(pose(u,g.time).facing,-1);
  g.hit(u,999,{kind:'bleed'});
  const settled=pose(u,g.time);
  assert.ok(settled.anim==='proneDeath'&&settled.silhouette.top>-40);
 }
});

test('301 • self-treatment follows the kit clock, freezes on pause, and falls back to normal fire after one kit',()=>{
 for(const f of armies)for(const heavy of [false,true]){
  const {g,u}=drill(f,heavy);
  u.hp-=55;const kits=u.medkits;
  assert.ok(g.beginHeal(u));
  const duration=u.actionTime;
  step(g,Math.round(duration/dt/2));
  const mid=pose(u,g.time);
  assert.ok(mid.anim==='bandage'&&!mid.layered&&Math.abs(mid.progress-.5)<.013);
  assert.ok(mid.silhouette.top>pose({...u,action:null,anim:'idle'}).silhouette.top);
  g.state.paused=true;step(g,20);near(pose(u,g.time).progress,mid.progress);g.state.paused=false;
  assert.equal(u.medkits,kits);
  step(g,Math.ceil(u.actionTime/dt)+1);
  assert.ok(!u.action&&u.hp===u.maxHp&&u.medkits===kits-1);
  assert.ok(pose(u,g.time).layered);
 }
});

test('301 • the rescuer kneels towards the casualty, the patient rises with the actual rescue clock, even for a medic',()=>{
 for(const f of armies)for(const heavy of [false,true]){
  const {g,u}=drill(f,heavy);
  if(!heavy)u.duty='medic';
  const t=g.spawnUnit(0,{x:u.x-63,z:u.z});
  g.downUnit(t);t.downTime=1;t.animTime=1;
  const kits=u.medkits;
  assert.ok(g.beginHeal(u,t));
  const input={aim:{x:u.x+500,z:u.z}};
  step(g,Math.round(u.actionTime*.48/dt),input);
  assert.equal(pose(u,g.time).anim,'rescue');assert.equal(pose(u,g.time).facing,-1);
  assert.equal(pose(t,g.time).anim,'wounded');
  step(g,Math.floor((u.actionTime-CASUALTY_POSE.stand*.55)/dt),input);
  const rising=pose(t,g.time);
  assert.equal(rising.anim,'rise');assert.ok(rising.progress>0&&rising.progress<1);
  step(g,Math.ceil(u.actionTime/dt)+1,input);
  assert.ok(!t.casualty&&t.hp===t.maxHp&&!u.action&&u.medkits===kits-1);
  assert.equal(g.events.filter(e=>e.type==='heal'&&e.targetId===t.id).length,1);
 }
});

test('301 • breaking contact stops first aid without consuming the rescuer’s kit',()=>{
 const {g,u}=drill('Pacific'),ally=g.spawnUnit(0,{x:u.x+60,z:u.z});
 g.downUnit(ally);ally.downTime=1;
 const kits=u.medkits;
 g.beginHeal(u,ally);step(g,Math.floor((u.actionTime-.14)/dt));
 assert.equal(pose(ally,g.time).anim,'rise');
 ally.x+=210;step(g,1);
 assert.equal(u.action,null);assert.equal(u.medkits,kits);
 assert.equal(pose(ally,g.time).anim,'wounded');
});

test('301 • a single grenade leaves the visible hand, even during opposite-direction travel, then follows the same fuse and ballistic arc',()=>{
 for(const f of armies)for(const direction of [-1,1])for(const walking of [false,true]){
  const {g,u}=drill(f);
  const input={aim:{x:u.x-direction*400,z:u.z},moveX:walking?-direction:0};
  assert.ok(g.throwGrenade(u,{x:u.x+direction*600,z:u.z+72}));
  const b=g.grenades[0],start=g.time;
  assert.equal(g.grenades.length,1);assert.equal(displayedGrenade(b,g.time),null);
  step(g,Math.round(THROW_POSE.releaseAt/dt)-1,input);
  const before=pose(u,g.time);
  assert.equal(before.facing,direction);assert.equal(before.anim,walking?'tossMove':'toss');
  assert.equal(displayedGrenade(b,g.time),null);
  if(walking){
   assert.ok(before.stride.anim.endsWith('Turn'));
   assert.equal(before.layers.length,1);assert.ok(before.layers[0].silhouette.bottom>=0);
  }
  step(g,1,input);
  const pos=displayedGrenade(b,g.time),motion=pose(u,g.time);
  near(g.time-start,THROW_POSE.releaseAt);
  assert.equal(Math.floor(motion.progress*THROW_POSE.frames),THROW_POSE.release);
  near(pos.x,u.x+direction*THROW_POSE.dx*motion.scaleX);near(pos.z,u.z);near(pos.h,u.h+THROW_POSE.height*motion.scaleY);
  near(b.ttl,2.6-THROW_POSE.releaseAt);
  step(g,Math.ceil(THROW_POSE.blend/dt)+1,input);
  assert.equal(displayedGrenade(b,g.time),b);assert.ok(!u.toss);
  step(g,Math.ceil(b.ttl/dt)+1,input);assert.ok(!g.grenades.length);
  assert.equal(g.events.filter(e=>e.type==='grenade').length,1);
 }
});

test('301 • interruption removes a held prop, and leaves just one live projectile',()=>{
 const {g,u}=drill('Russia');g.throwGrenade(u,{x:u.x+580,z:u.z});step(g,6);
 const b=g.grenades[0];
 assert.equal(displayedGrenade(b,g.time),null);
 g.downUnit(u);step(g,1);
 assert.equal(pose(u,g.time).anim,'fall');
 assert.ok(!u.toss&&g.grenades.length===1);assert.equal(displayedGrenade(b,g.time),b);
});
