import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {infantrySpritePose} from '../infantry-silhouette.js';
import {monsterSpritePose} from '../monster-silhouette.js';
import {groundPerspective,VEHICLE_AIM_RULES} from '../vehicle-aim.js';

function scene(){
 const game=new Game({mode:'Battle',map:8,leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:267});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],bullets:[],effects:[],events:[]});
 game.state.time=1.43;
 const target=game.spawnUnit(1,{x:game.width/2,z:game.depth/2,weapon:'AK'});
 const player=game.spawnUnit(0,{x:target.x+400,z:target.z,weapon:'AK',player:true});
 game.rand=(min,max)=>(min+max)/2;
 return {game,target,player};
}

function worldAim(game,target,localX,localY,shotHeight,viewX){
 const {scaleX,scaleY,facing}=target.kind==='monster'?monsterSpritePose(target,game.time):infantrySpritePose(target,game.time);
 const sideScale=groundPerspective(target.z,game.depth);
 const height=target.h-localY*scaleY;
 const z=target.z+(shotHeight-height)*sideScale/
  (VEHICLE_AIM_RULES.DEPTH_SCALE-shotHeight*(groundPerspective(1,1)-groundPerspective(0,1))/game.depth);
 const x=viewX+(target.x+localX*scaleX*facing-viewX)*sideScale/groundPerspective(z,game.depth);
 return {x,z,viewX};
}

function horizontalShot(game,player,point,height,{shell=false,penetrating=false,length=500}={}){
 const id=++game.id,weapon=penetrating?'AbramsCannon':shell?'BradleyCannon':'AK';
 const b={id,shotId:id,unitId:player.id,team:player.team,weapon,...point,h:height,
  originX:point.x,originZ:point.z,dx:-1,dz:0,startH:height,targetH:height,aimDistance:length,
  distance:0,range:length,speed:3600,age:0,damage:27,knockback:0,blastRadius:shell?8:0,
  ignoreCoverIds:[],passedCoverIds:[],trail:[],...(penetrating?{penetrating:true,hitUnitIds:[]}:{})};
 game.bullets.push(b);
 game.updateBullets(length/b.speed);
 return game.events.find(e=>e.type==='bulletImpact'&&e.weapon===weapon);
}

test('a fast shot follows the helmet silhouette at its painted depth',()=>{
 for(const shell of [false,true])for(const outside of [false,true]){
  const {game,target,player}=scene();
  if(shell)target.h=110;
  const {silhouette}=infantrySpritePose(target,game.time);
  const localY=silhouette.top+(outside?-.7:.6),viewX=target.x-240;
  const aim=worldAim(game,target,0,localY,65,viewX);
  const hp=target.hp,impact=horizontalShot(game,player,{...aim,x:aim.x+250},65,{shell});
  if(outside){
   assert.equal(impact?.targetId,undefined);
   assert.equal(target.hp,hp);
  }else{
   assert.equal(impact.targetId,target.id);
   assert.ok(target.hp<hp,'both a bullet and an explosive shell apply their direct damage');
   const blood=game.effects.find(e=>e.type==='blood');
   assert.equal(blood.z,target.z);
   assert.ok(Math.abs(blood.h-(target.h-localY*infantrySpritePose(target,game.time).scaleY))<1e-6);
  }
 }
});

test('a leg gap is transparent and a neighboring painted pixel stops the round',()=>{
 for(const gap of [false,true]){
  const {game,target,player}=scene();
  Object.assign(target,{anim:'run',running:true,moving:true});
  const {silhouette}=infantrySpritePose(target,game.time);
  const row=silhouette.rows.findIndex(spans=>spans.length>=4);
  assert.ok(row>=0);
  const [left,right,second]=silhouette.rows[row];
  const localX=gap?(right+second)/2:(left+right)/2;
  const localY=silhouette.top+row+.5;
  const aim=worldAim(game,target,localX,localY,65,target.x);
  const hit=horizontalShot(game,player,aim,65,{length:.25});
  assert.equal(hit?.targetId,gap?undefined:target.id);
 }
});

test('a manual rifle shot can land on the lower leg inside the usual muzzle offset',()=>{
 const {game,target,player}=scene();
 const {silhouette}=infantrySpritePose(target,game.time);
 const row=Math.floor(silhouette.rows.length*.87),runs=silhouette.rows[row];
 const aim=worldAim(game,target,(runs[0]+runs[1])/2,silhouette.top+row+.5,65,target.x+260);
 Object.assign(player,{x:aim.x+40,z:aim.z,cooldown:0});
 assert.ok(game.fire(player,aim));
 assert.ok(game.bullets[0].x>aim.x,'the shot stays ahead of the muzzle and behind the aimed point');
 for(let i=0;i<10&&game.bullets.length;i++)game.updateBullets(1/240);
 assert.ok(game.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id));
});

function monsterScene(variant,facing){
 const game=new Game({mode:variant?'Monster':'Battle',map:8,leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:282});
 Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],bullets:[],effects:[],events:[]});
 game.state.time=2.3;
 const target=game.spawnUnit(1,{kind:'monster',monsterVariant:variant,x:game.width/2,z:game.depth/2});
 const player=game.spawnUnit(0,{x:target.x+400,z:target.z,weapon:'AK'});
 assert.equal(target.monsterVariant??null,variant);
 target.facing=facing;
 return {game,target,player};
}

test('monster silhouettes stop rounds on the animated outline and leave transparent pixels open',()=>{
 for(const variant of [null,'walker','runner','brute','titan','overlord']){
  for(const facing of [1,-1])for(const outside of [false,true]){
   const {game,target,player}=monsterScene(variant,facing);
   Object.assign(target,{anim:'run',moving:true,h:110});
   const {silhouette,scaleY}=monsterSpritePose(target,game.time);
   const [left,right]=silhouette.rows.find(row=>row.length);
   const y=silhouette.top+(outside?-.75:.5);
   const aim=worldAim(game,target,(left+right)/2,y,65,target.x-240);
   const hp=target.hp,hit=horizontalShot(game,player,aim,65,{shell:true,length:.2});
   assert.equal(hit?.targetId,outside?undefined:target.id,String(variant));
   assert.equal(target.hp,hp-(outside?0:27),String(variant));
   if(!outside){
    const blood=game.effects.find(e=>e.type==='blood');
    assert.equal(blood.z,target.z);
    assert.ok(Math.abs(blood.h-(target.h-y*scaleY))<1e-6);
   }
  }
 }
});

test('the indexed projectile check keeps a protruding boss plate within rifle and penetrator reach',()=>{
 for(const penetrating of [false,true]){
  const {game,target,player}=monsterScene('overlord',1);
  const {silhouette,scaleX}=monsterSpritePose(target,game.time);
  const row=silhouette.rows.findIndex(spans=>spans[0]*scaleX<-target.radius-20);
  assert.ok(row>=0);
  const [left,right]=silhouette.rows[row];
  const aim=worldAim(game,target,Math.min(left+.75,(left+right)/2),silhouette.top+row+.5,65,target.x);
  // Reach the indexed path used by crowded games, with unrelated targets and shots in other cells.
  for(let i=0;i<104;i++)game.spawnUnit(1,{kind:'monster',x:300+i*6,z:180});
  for(let i=0;i<15;i++)game.bullets.push({
   x:150,z:150,team:0,weapon:'AK',dx:1,dz:0,h:65,startH:65,targetH:65,aimDistance:100,
   distance:0,speed:3600,range:100,age:0,trail:[],ignoreCoverIds:[],passedCoverIds:[],
  });
  const hit=horizontalShot(game,player,aim,65,{penetrating,length:.2});
  assert.equal(hit?.targetId,target.id);
 }
});
