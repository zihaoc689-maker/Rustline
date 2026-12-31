import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {drawTrainingGround,drawTrainingTargets,drawTrainingWall} from '../training-art.js';

function context(){
 let transforms=0;
 const result={images:[],fills:0,moves:0,ellipses:[],save(){transforms++;},restore(){transforms--;},
  balance:()=>transforms,drawImage(image,...dims){assert.ok(image&&dims.every(Number.isFinite));this.images.push(image);},
  fillRect(...args){this.fills++;assert.ok(args.every(Number.isFinite));},
  moveTo(x,y){this.moves++;assert.ok(Number.isFinite(x+y));},
  ellipse(x,y,w,h){this.ellipses.push([x,y,w,h]);assert.ok(Number.isFinite(x+y+w+h));}
 };
 return new Proxy(result,{get:(a,k)=>a[k]??(()=>{})});
}
function renderer(course){
 const game=new Game({mode:'Battle',training:true,map:1,seed:320,playerTeam:0,leftFaction:'US',rightFaction:'Russia',drill:{course}});
 const r={game,ctx:context(),width:1600,height:900,pixelStep:1,scale:.71,shakeOffset:{x:0,y:0},camera:{x:game.width*.5-210,z:game.depth*.5},
  perspective(z){return .83+.24*z/game.depth;},
  project(x,z,h=0){
   const scale=this.perspective(z)*this.scale;
   return {x:this.width/2+(x-this.camera.x)*scale,y:this.height*.57+(z-this.camera.z)*.68*this.scale-h*scale,scale};
  },poly(points){assert.ok(points.every(p=>Number.isFinite(p.x+p.y)));}
 };
 return r;
}

test('training art caches the stationary projection through recoil, resizes without mutating the live range',()=>{
 const prev=globalThis.OffscreenCanvas;
 try{
  globalThis.OffscreenCanvas=class{
   constructor(width,height){this.width=width;this.height=height;this.ctx=context();}
   getContext(){return this.ctx;}
  };
  const r=renderer('free'),o=r.game.covers.find(a=>a.id==='training-wall');
  const seed=r.game.rng,wall=structuredClone(o);assert.ok(o);
  drawTrainingGround(r);drawTrainingWall(r,o);
  const layer=r.ctx.images[0];assert.ok(layer.ctx.images.length>8);
  const draws=layer.ctx.images.length;r.shakeOffset.x=14;drawTrainingGround(r);
  assert.equal(layer.ctx.images.length,draws);
  r.scale=1.36;drawTrainingGround(r);assert.ok(layer.ctx.images.length>draws);
  r.width=900;r.height=560;drawTrainingGround(r);
  assert.notEqual(r.ctx.images.at(-1),layer);
  assert.equal(r.game.rng,seed);assert.deepEqual(o,wall);assert.equal(r.ctx.balance(),0);
 }finally{if(prev)globalThis.OffscreenCanvas=prev;else delete globalThis.OffscreenCanvas;}
});
test('training markers follow real target feet and scale with depth in all five drills',()=>{
 for(const mode of ['free','armor','tracking','crowd','support']){
  const r=renderer(mode),t=r.game.training;
  for(const zoom of [.45,.77,1.28]){
   r.scale=zoom;r.ctx=context();
   const p=t.targets[0];r.camera.x=p.x;r.camera.z=p.z;
   const marks=()=>{r.ctx.ellipses=[];drawTrainingTargets(r);return r.ctx.ellipses[0];};
   const [x,y,w]=marks();
   assert.equal(x,r.width/2);assert.equal(y,r.height*.57);assert.ok(w>0);
   p.x+=127;p.z-=54;
   const next=marks(),actual=r.project(p.x,p.z);
   assert.equal(next[0],actual.x);assert.equal(next[1],actual.y);assert.ok(next[2]<w);
   assert.equal(r.ctx.balance(),0);
   if(mode==='tracking')assert.ok(r.ctx.moves>4);
  }
 }
});
