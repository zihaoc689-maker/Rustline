import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {startGround} from '../ultimate-ground.js';
import {leviathanWear,paintVentFires,paintWear} from '../leviathan-damage.js';
import {LEV_VENTS,levHeight,levHullX,levSmokePort} from '../leviathan-layout.js';
import {snapshot,restore} from '../battle-archive.js';

test('Leviathan wear follows current health in both directions, including the normal repair caps',()=>{
 const v={maxHp:30000};
 const steps=[[30000,0],[22501,0],[22500,1],[18000,1],[15000,2],[10500,2],[10499,3],
  [9000,3],[7500,3],[7499,4],[3000,4],[2999,5],[1,5],[0,0]];
 for(const [hp,stage] of steps.concat(steps.slice().reverse())){
  assert.equal(leviathanWear({...v,hp}),stage);
 }
 assert.equal(leviathanWear({...v,hp:900,destroyed:true}),0);
 assert.equal(leviathanWear({...v,hp:900,state:'death'}),0);
});
test('Per-layer wear is masked to the supplied sprite and reuses textures on repair',()=>{
 const saved=globalThis.OffscreenCanvas,draws=[],created=[];
 try{
  globalThis.OffscreenCanvas=class {
   constructor(){created.push(this);}
   getContext(){return {translate(){},fillRect(){},drawImage(pic){assert.equal(this.globalCompositeOperation,'destination-in');assert.ok(pic.width>0);}};}
  };
  const c={drawImage(...args){draws.push(args);}};
  const source={x:0,y:0,pic:{width:2163,height:727}},main={x:835,y:38,pic:{width:803,height:320}};
  paintWear(c,source,0,'hull');assert.equal(created.length,0);
  for(const n of [1,2,3,4,5,4,3,1])paintWear(c,source,n,'hull');
  assert.equal(created.length,5);
  assert.equal(draws[0][0],draws.at(-1)[0]);assert.equal(draws[3][0],draws[5][0]);
  assert.ok(draws.every(([,x,y])=>x===0&&y===346));
  paintWear(c,main,3,'main');
  assert.deepEqual(draws.at(-1).slice(1),[835,38]);
  const v=Object.freeze({id:80,hp:1900,maxHp:30000,x:1200,z:1400,direction:-1});
  const r={ctx:c,game:{time:10},massBattle:true,graphics:{motion:false},project:(x,z,h)=>({x,y:z-h,scale:1})};
  for(const [n,count] of [[1,0],[2,0],[3,0],[4,2],[5,3]]){
   draws.length=0;
   paintVentFires(r,v,n);
   assert.equal(draws.length,count);
   for(const [i,[,x,y,w,h]] of draws.entries()){
    const [px,py]=LEV_VENTS[i];
    assert.ok(Math.abs(x+w*.54-levHullX(v,px))<1e-6);
    assert.ok(Math.abs(y+h*.91-(v.z-levHeight(py)))<1e-6);
   }
  }
 }finally{if(saved===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=saved;}
});
test('World smoke starts at live vents, stays behind a moving tank, and does not multiply after restoring',()=>{
 const g=new Game({mode:'ArmorConflict',map:10,seed:321,leftFaction:'Russia',rightFaction:'US'});
 const call={kind:'leviathan',id:++g.id,x:g.width/2,z:g.depth/2,team:0};
 startGround(g,call);
 const v=g.findControllable(call.unitId);
 v.x=2700;v.hp=2700;v.lastArmorDamageAt=g.time;
 g.takeControl(v.id);g.step(1/60,{});
 const puff=g.effects.find(p=>p.type==='armorDamageSmoke'&&p.sourceId===v.id);
 assert.ok(puff);
 const pos=levSmokePort(v,true,puff.seed);
 for(const key of ['x','z','h'])assert.equal(puff[key],pos[key]);
 const saved=structuredClone(snapshot(g)),copy=restore(new Game(g.config),saved);
 assert.equal(leviathanWear(copy.findControllable(v.id)),5);
 for(let i=0;i<21;i++)for(const game of [g,copy])game.step(1/60,{moveX:1});
 assert.ok(v.x>2700);
 for(const key of ['x','z','h'])assert.equal(puff[key],pos[key]);
 const trail=game=>game.effects.filter(p=>p.type==='armorDamageSmoke'&&p.sourceId===v.id);
 assert.deepEqual(trail(copy),trail(g));
 const flipped={...v,direction:-1};
 for(const seed of [1,2,4]){
  const forward=levSmokePort({...v,direction:1},true,seed),back=levSmokePort(flipped,true,seed);
  assert.ok(Math.abs(forward.x+back.x-2*v.x)<1e-6);
  assert.equal(forward.h,back.h);
 }
});
