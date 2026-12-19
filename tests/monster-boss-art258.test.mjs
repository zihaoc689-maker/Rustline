import test from 'node:test';
import assert from 'node:assert/strict';
import {Renderer} from '../renderer.js';
import {drawMonsterBossWarning,monsterBossSpritePose} from '../monster-boss-art.js';

function sceneWithProjectedGround(){
 const rings=[],particles=[],capsules=[],lines=[],alphas=[];
 const ctx={globalAlpha:1,save(){alphas.push(this.globalAlpha);},restore(){this.globalAlpha=alphas.pop();}};
 const surface={ctx,width:800,height:500,
  project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),
  groundRing:(x,z,radius)=>rings.push({x,z,radius,alpha:ctx.globalAlpha}),
  poly:points=>capsules.push(points),line:(from,to)=>lines.push({from,to}),
  rect:(x,y)=>particles.push({x,y})};
 return {surface,rings,particles,capsules,lines};
}

test('the boss hit silhouette carries its raised armor plates, mirrored facing and empty leg gap',()=>{
 const boss={id:3,kind:'monster',monsterVariant:'overlord',hp:189000,anim:'idle',animTime:0,facing:1};
 const sample=(pose,x,y)=>{
  const {silhouette,facing}=pose,xLocal=x*facing;
  const row=silhouette.rows[y-silhouette.top]??[];
  return row.some((start,i)=>i%2===0&&xLocal>=start&&xLocal<row[i+1]);
 };
 const idle=monsterBossSpritePose(boss);
 assert.ok(idle.scaleX>3&&idle.scaleX===idle.scaleY);
 assert.ok(sample(idle,12,-20)&&!sample(idle,0,-20));
 assert.ok(sample(idle,58,-62)&&!sample(idle,70,-84));
 const slam=monsterBossSpritePose({...boss,bossAttackWindup:1,bossStrike:{kind:'slam'}});
 assert.ok(!sample(slam,58,-62)&&sample(slam,70,-84));
 const mirrored=monsterBossSpritePose({...boss,facing:-1,bossAttackWindup:1,bossStrike:{kind:'slam'}});
 assert.ok(!sample(mirrored,70,-84)&&sample(mirrored,-70,-84));
 const barrage=monsterBossSpritePose({...boss,bossAttackWindup:1,bossStrike:{kind:'barrage'}});
 assert.ok(!sample(idle,-12,-140)&&sample(barrage,-12,-140));
 const walker={...boss,moving:true,anim:'walk'};
 assert.notDeepEqual(monsterBossSpritePose(walker,0).silhouette.rows,monsterBossSpritePose(walker,.45).silhouette.rows);
});

test('boss charge marks the actual impact center and expands inside the full damage radius',()=>{
 const {surface,rings,particles}=sceneWithProjectedGround();
 const boss={hp:20000,x:380,z:350,bossAttackWindup:.6,bossStrike:{x:510,z:400,radius:220}};
 drawMonsterBossWarning(surface,boss);
 assert.deepEqual(rings,[
  {x:510,z:400,radius:220,alpha:1},
  {x:510,z:400,radius:132,alpha:1},
 ]);
 assert.deepEqual(particles,[{x:504,y:271},{x:509,y:266}]);
});

test('boss attack warning is hidden as soon as the boss dies and culled when the affected area is offscreen',()=>{
 const {surface,rings,particles}=sceneWithProjectedGround();
 const boss={hp:20000,bossAttackWindup:.9,bossStrike:{x:310,z:260,radius:180}};
 drawMonsterBossWarning(surface,{...boss,hp:0});
 drawMonsterBossWarning(surface,{...boss,bossStrike:{x:1300,z:550,radius:180}});
 assert.equal(rings.length,0);
 assert.equal(particles.length,0);
});

test('boss shockwave follows the strike radius, scatters debris and restores canvas opacity',()=>{
 const {surface,rings,particles}=sceneWithProjectedGround();
 const effect={type:'bossShockwave',x:350,z:240,radius:180,life:.35};
 Renderer.prototype.effect.call(surface,effect);
 assert.equal(rings.length,2);
 assert.deepEqual(rings[0],{x:350,z:240,radius:180*(.24+.76*Math.sqrt(.5)),alpha:.5});
 assert.equal(particles.length,15);
 assert.equal(surface.ctx.globalAlpha,1);
});

test('fissure telegraph traces the full capsule and grows from the start of the attack',()=>{
 const {surface,rings,capsules,lines}=sceneWithProjectedGround();
 const strike={kind:'fissure',originX:-120,originZ:200,x:920,z:200,radius:80};
 drawMonsterBossWarning(surface,{hp:1,bossAttackWindup:.5,bossStrike:strike});
 assert.equal(rings.length,0,'the attack has no circular hit area around the selected endpoint');
 assert.equal(capsules.length,2,'the center of an attack crossing both sides of the viewport is still visible');
 const extents=points=>[Math.min(...points.map(p=>p.x)),Math.max(...points.map(p=>p.x)),
  Math.min(...points.map(p=>p.y)),Math.max(...points.map(p=>p.y))];
 assert.deepEqual(extents(capsules[0]),[-200,1000,120*.68,280*.68]);
 assert.deepEqual(extents(capsules[1]),[-158.4,438.4,161.6*.68,238.4*.68]);
 assert.equal(lines.length,8);
 Renderer.prototype.effect.call(surface,{type:'bossShockwave',...strike,life:.35});
 assert.deepEqual(extents(capsules.at(-1)),extents(capsules[0]));
 assert.ok(lines.length>30);
 assert.equal(surface.ctx.globalAlpha,1);
});

test('barrage telegraphs and impacts use every visible circle and cull distant zones separately',()=>{
 const {surface,rings,particles,lines}=sceneWithProjectedGround();
 const strike={kind:'barrage',x:1300,z:410,radius:70,
  zones:[{x:1300,z:410},{x:310,z:410},{x:515,z:430}]};
 drawMonsterBossWarning(surface,{hp:1,bossAttackWindup:.5,bossStrike:strike});
 assert.deepEqual(rings.filter(ring=>ring.radius===70).map(({x,z})=>[x,z]),[[310,410],[515,430]]);
 assert.equal(rings.length,4);
 assert.equal(lines.length,8);
 Renderer.prototype.effect.call(surface,{type:'bossShockwave',...strike,life:.35});
 assert.deepEqual(rings.slice(4).map(({x,alpha})=>[x,alpha]),[[310,.5],[310,.5],[515,.5],[515,.5]]);
 assert.equal(particles.length,16);
 assert.equal(surface.ctx.globalAlpha,1);
});
