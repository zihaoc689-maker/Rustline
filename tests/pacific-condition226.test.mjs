import test from 'node:test';
import assert from 'node:assert/strict';
import {drawPacificGroundArtwork} from '../pacific-ground-art.js';

function context(){
 const copies=[],stamps=[];
 return {copies,stamps,save(){},restore(){},beginPath(){},rect(){},arc(){},moveTo(){},lineTo(){},
  closePath(){},clip(){},fill(){},clearRect(){},rotate(){},translate(){},scale(){},
  drawImage(source){copies.push(source);},fillRect(){stamps.push(this.fillStyle);}};
}

test('Pacific artwork reports progressively stronger condition details on both hulls and facings',t=>{
 const previous=globalThis.OffscreenCanvas;
 globalThis.OffscreenCanvas=class{
  constructor(width,height){Object.assign(this,{width,height,ctx:context()});}
  getContext(){return this.ctx;}
 };
 t.after(()=>{if(previous)globalThis.OffscreenCanvas=previous;else delete globalThis.OffscreenCanvas;});
 for(const model of ['ZTZ100','ZBL'])for(const direction of [-1,1]){
  const source={naturalWidth:1774,naturalHeight:887};
  const ctx=context(),origin={x:620,y:310,scale:1},pivot={x:600,y:240,scale:1};
  const muzzle={x:600+direction*200,y:215,scale:1};
  const gun={muzzle,boreScreenOrigin:pivot,angle:-.125,facing:direction};
  const vehicle={x:0,z:0,maxHp:1000,direction,trackDistance:24};
  const r={ctx,project:()=>origin,snap:Math.round,assets:{pacificVehicleSources:{[model]:source}}};
  for(const [hp,stage] of [[650,'healthy'],[649,'damaged'],[349,'critical'],[0,'destroyed']]){
   ctx.copies.length=0;ctx.stamps.length=0;
   const wreck=stage==='destroyed';
   const result=drawPacificGroundArtwork(r,{...vehicle,hp},model,gun,gun,gun,wreck);
   const visual=result.damageVisual;
   assert.equal(visual.stage,stage);
   assert.equal(result.movingArtwork,!wreck);
   assert.equal(result.animatedBarrel,!wreck);
   assert.equal(result.cannonTip.x,muzzle.x);
   if(stage==='healthy'){assert.equal(ctx.stamps.length,0);assert.equal(visual.scuffs,0);}
   else assert.ok(visual.scuffs>=5&&ctx.stamps.length>0);
   assert.equal(visual.breaches>0,stage==='critical'||wreck);
   assert.equal(visual.missingWheels,wreck?1:0);
   assert.equal(visual.detachedPlates,wreck?3:0);
   assert.equal(visual.brokenGuns,wreck?(model==='ZTZ100'?3:1):0);
  }
 }
});