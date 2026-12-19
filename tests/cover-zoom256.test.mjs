import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';

const frames=[{x:0,y:0,w:64,h:64,px:32,py:58},{x:64,y:0,w:64,h:64,px:32,py:58}];
const assets={atlas:{},frames,animations:{Sandbag:{idle:[0]},Crate:{idle:[1]}}};
const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);

test('normal rendering scales crate and sandbag artwork, anchors and health feedback through low zoom levels',()=>{
 for(const width of [1280,2560]){
  const game=new Game({mode:'Battle',map:1,playerTeam:-1,seed:256});
  const sandbag=game.covers.find(o=>o.rearDefense&&o.type==='sandbag'&&o.defenseSegment===0);
  const crate=game.covers.find(o=>o.type==='crate');
  game.covers=[sandbag,crate];game.units=[];game.supplyStations=[];
  sandbag.hp*=.6;
  const expectedWorld=structuredClone(game.covers),images=[],details=[];
  const ctx=new Proxy({
   drawImage(...values){images.push(values);},
   fillRect(x,y,w,h){details.push({color:this.fillStyle,x,y,w,h});},
  },{get:(target,key)=>target[key]??(()=>{})});
  const canvas={clientWidth:width,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
  const renderer=new Renderer(canvas,game,assets);
  renderer.assets=assets;renderer.scenery=[];renderer.sceneryKey=game.map.key;
  renderer.camera.zoom=.4;
  const measure=()=>{
   images.length=details.length=0;
   renderer.draw(.016);
   assert.equal(ctx.imageSmoothingEnabled,false);
   assert.equal(images.length,2);
   const sizes=[sandbag,crate].map((cover,index)=>{
    const frame=frames[index],image=images.find(call=>call[1]===frame.x);
    const p=renderer.project(cover.x,cover.z+cover.d*.22),s=cover.w*p.scale/54;
    close(image[5]+frame.px*s,p.x,renderer.pixelStep/2);
    close(image[6]+frame.py*s,p.y,renderer.pixelStep/2);
    return {w:image[7],h:image[8]};
   });
   const health=details.find(detail=>detail.color==='#10272c');
   const healthAnchor=renderer.project(sandbag.x,sandbag.z,51);
   close(health.x,renderer.snap(healthAnchor.x-23*healthAnchor.scale));
   close(health.y,renderer.snap(healthAnchor.y-4*healthAnchor.scale));
   const flagDetail=details.find(detail=>detail.color==='#e0dcb599');
   return {sizes,health,flagDetail};
  };
  const far=measure();
  renderer.adjustZoom(-Math.log(.65/.4)*1000);
  const near=measure();
  close(renderer.camera.zoom,.65);
  for(const [i,a] of far.sizes.entries()){
   const b=near.sizes[i];
   assert.ok(a.w<64&&a.h<64,'authored cover sprites can shrink below 1× atlas size');
   close(b.w/a.w,.65/.4);close(b.h/a.h,.65/.4);
  }
  assert.ok(near.health.w>far.health.w&&near.flagDetail.w>far.flagDetail.w);
  assert.deepEqual(game.covers,expectedWorld);
 }
});
