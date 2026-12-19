import test from 'node:test';
import assert from 'node:assert/strict';
import {ContactGrid} from '../combat-grid.js';
import {Game,corpseDuration,remainsOpacity} from '../engine.js';
import {coverIndex,localWalls} from '../terrain-navigation.js';
import {collectRemains} from '../battle-render-cache.js';
import {beginBattleLights,overlappingEffect} from '../battle-lighting.js';
import {drawSiegeOverlay} from '../horde-siege-art.js';
import {updateStoneThrow} from '../horde-siege.js';
import {drawFieldGround} from '../field-art.js';

test('sector queries keep the exact nearest candidates and ties even across cell and origin crossings',()=>{
 const targets=Array.from({length:185},(_,i)=>({id:i,x:((i*853)%7311)-130,z:(i*1337)%2844}));
 const grid=new ContactGrid(targets);
 for(let i=0;i<500;i++){
  const unit=targets[i%targets.length],x=unit.x,z=unit.z;
  unit.x=(i%37)*230.8-192;unit.z=(i%17)*180.7-12;
  grid.relocate(unit,x,z);
  const near={x:((i*7)%13)*511.94,z:((i+2)%7)*512};
  const range=[0,119,360,511,947,1499,1501,Infinity][i%8];
  const inRange=o=>(near.x-o.x)**2+(near.z-o.z)**2<=range*range;
  assert.deepEqual(grid.query(near,range).filter(inRange),targets.filter(inRange));
 }
});

test('projectile broad phase includes padded obstacle edges, rebuilt and destroyed walls, and falls back for a long sweep',()=>{
 const g={width:4200,depth:2000,covers:[{x:411,z:520,w:50,d:74},{x:3087,z:512,w:190,d:140}]};
 const u={x:340,z:490,radius:18};
 const grid=coverIndex(g),a=g.covers[0];
 assert.deepEqual(localWalls(grid,g,u,68,0),[a]);
 assert.equal(localWalls(grid,g,u,190,0),g.covers);
 a.x=1900;const moved=coverIndex(g);assert.notEqual(moved,grid);
 assert.equal(localWalls(moved,g,u,8,4).length,0);
 g.covers=[g.covers[1]];assert.equal(localWalls(moved,g,u,8,4),g.covers);
});

for(const mode of ['ArmorConflict','Monster'])test(mode+' retires only settled bodies while protecting rescue and launch, fade and result freeze',()=>{
 const g=new Game({mode,playerTeam:-1,playerFaction:'US',seed:302});
 g.spectate();g.state.time=3;
 const bodies=g.units.filter(u=>u.kind===(mode==='Monster'?'monster':'human')).slice(0,6);
 for(const u of bodies)Object.assign(u,{state:'death',deadTime:1.1,animTime:1.1,hp:0,deathAt:1});
 const [settled,wounded,falling,air,fire,brief]=bodies;
 Object.assign(wounded,{state:'wounded',hp:1});
 falling.animTime=.5;air.thermobaricLaunch=true;fire.burning={end:4};brief.deadTime=.4;
 g.updateRemains(1/60);
 assert.deepEqual(g.remains,[settled]);
 assert.equal(g.units.includes(settled),false);
 for(const u of bodies.slice(1))assert.ok(g.units.includes(u));
 const r={game:g,worldBoundsVisible:()=>true},layers=[];
 collectRemains(r,layers);const tiles=r.remainsBank;
 assert.ok(layers[0].settled&&layers[0].item===settled&&layers[0].z===settled.z);
 collectRemains(r,[]);assert.equal(tiles,r.remainsBank);
 r.worldBoundsVisible=()=>false;const hidden=[];collectRemains(r,hidden);assert.equal(hidden.length,0);
 const duration=corpseDuration(settled);settled.deadTime=duration-2;
 assert.equal(remainsOpacity(settled.deadTime,duration),.5);
 g.state.winner=0;g.updateRemains(20);assert.equal(settled.deadTime,duration-2);
 g.state.winner=null;g.updateRemains(2);assert.equal(g.remains.includes(settled),false);
 collectRemains(r,[]);assert.notEqual(r.remainsBank,tiles);
 g.restart();assert.equal(g.remains.length,0);assert.equal(g.remainsRevision,0);
});

test('a matching column reuses a validated navigation leg; assigning an individual detour bypasses it',()=>{
 const g=new Game({mode:'Monster',seed:313});
 const t=g.state.signalTower,first=g.units.find(u=>u.monsterVariant==='walker'&&u.hordeFront==='north');
 const start={...first,x:4490,z:440},path=g.route(start,t);assert.ok(path.length>1);
 const count=g.navigationStats.shared??0;
 const path2=g.route({...start,x:start.x+1},t);
 assert.equal(g.navigationStats.shared,count+1);assert.notEqual(path,path2);
 const k=path2.length;path.shift();assert.equal(path2.length,k);
 g.route({...start,navSolo:true},t);assert.equal(g.navigationStats.shared,count+1);
});
test('only distant duplicate light bins merge and a fresh draw clears them',()=>{
 const game=new Game({mode:'ArmorConflict',playerTeam:-1,seed:302});
 const r={game,width:1600,height:900,scale:.5,camera:{zoom:.5},graphics:{effects:0},project:o=>o};
 const a={x:210,y:236},p={x:950,y:240};
 beginBattleLights(r,a);
 for(let i=0;i<3;i++)assert.equal(overlappingEffect(r,a,1,12),false);
 assert.equal(overlappingEffect(r,p,1,12),false);assert.equal(overlappingEffect(r,p,1,12),true);
 assert.equal(overlappingEffect(r,p,2,12),false);
 beginBattleLights(r,a);assert.equal(overlappingEffect(r,p,1,12),false);
 r.camera.zoom=1;beginBattleLights(r,a);
 for(let i=0;i<3;i++)assert.equal(overlappingEffect(r,p,1,12),false);
});
test('distant low quality still shows every throw timer, impact amount and interrupt bar',()=>{
 const game=new Game({mode:'Monster',playerTeam:-1,seed:302}),t=game.state.signalTower;
 const labels=[],ctx=new Proxy({fillText:s=>labels.push(s)},{get:(o,k)=>o[k]??(()=>{})});
 const r={game,width:1080,height:600,scale:.5,camera:{zoom:.5},ctx,graphics:{effects:0},detailDrop:2,
  project:(x,z)=>({x:490+(x-t.x)*.23,y:320+(z-t.z)*.15,scale:.45})};
 for(const front of ['north','east']){
  const u=game.spawnUnit(1,{kind:'monster',monsterVariant:'titan',x:t.x+(front==='north'?0:1050),z:t.z-(front==='north'?1100:0)});
  u.siegeRole='thrower';u.hordeFront=front;updateStoneThrow(game,u,t);u.siegeCast.loss=u.siegeCast.threshold*.6;
 }
 drawSiegeOverlay(r);
 assert.equal(labels.filter(x=>x==='塔 −5000').length,2);
 assert.equal(labels.filter(x=>x==='打断 60%').length,2);
});

test('track stamps follow the ground shear, fade live, and invalidate on pool reuse within the per-frame budget',t=>{
 const prior=Object.getOwnPropertyDescriptor(globalThis,'OffscreenCanvas');
 t.after(()=>{if(prior)Object.defineProperty(globalThis,'OffscreenCanvas',prior);else delete globalThis.OffscreenCanvas;});
 let bakes=0,closed=0,live=0;
 const calls=[],shears=[];
 globalThis.OffscreenCanvas=class {
  getContext(){return {};}
  transferToImageBitmap(){return {n:++bakes,close:()=>closed++};}
 };
 const ctx={save(){},restore(){},transform(...v){shears.push(v[2]);},drawImage(image){calls.push([image.n,this.globalAlpha]);}};
 const game=new Game({mode:'ArmorConflict',map:10,seed:302,weather:'clear'});
 const r={game,ctx,width:800,height:600,scale:1,camera:{x:100},perspective:()=>1,
  project:(x,z)=>({x,y:z*.68,scale:1}),line(){if(this.ctx===ctx)live++;}};
 const tracks=game.fieldFX.tracks;
 for(let i=0;i<8;i++)tracks.push({x:210+i*40,z:185,kind:'track',id:i+1,life:22,born:0,size:30,angle:i*.65});
 drawFieldGround(r);
 assert.equal(bakes,6);assert.equal(calls.length,6);assert.ok(live>0);
 r.camera.x=600;game.state.time=21;
 drawFieldGround(r);
 assert.equal(bakes,8);assert.equal(calls[6][0],1);
 assert.ok(calls[6][1]>0&&calls[6][1]<.3);
 assert.ok(shears[0]>0&&shears[6]<0);
 Object.assign(tracks[0],{id:81,angle:1.88,born:21,kind:'skid'});
 drawFieldGround(r);
 assert.deepEqual(calls.at(-8),[9,1]);assert.equal(closed,1);
});
