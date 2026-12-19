import test from 'node:test';
import assert from 'node:assert/strict';
import {drawPacificGroundArtwork} from '../pacific-ground-art.js';
import {PACIFIC_CANNON_SPRITES} from '../vehicle-aim.js';

function drawingContext(){
 const calls=[];
 return {calls,save(){},restore(){},beginPath(){},rect(){},arc(){},moveTo(){},lineTo(){},closePath(){},clip(){},fill(){},clearRect(){},
  drawImage(...args){calls.push(['image',...args]);},
  rotate(angle){calls.push(['rotate',angle]);},
  translate(x,y){calls.push(['translate',x,y]);},
  scale(x,y){calls.push(['scale',x,y]);}};
}

function sample(model,angle,facing,hullFacing=facing,trackDistance=0){
 const {pivot,tip,origin,turretRing,scale}=PACIFIC_CANNON_SPRITES[model],world={x:400,z:600};
 const p={x:500,y:400,scale:1};
 const source={naturalWidth:1774,naturalHeight:887};
 const r={ctx:drawingContext(),project:()=>p,snap:Math.round,assets:{pacificVehicleSources:{[model]:source}}};
 const offset=turretRing?(origin[0]-turretRing[0])*scale*(hullFacing-facing):0;
 const boreScreenOrigin={x:p.x+(origin[0]-pivot[0])*scale*facing+offset,y:p.y+(pivot[1]-origin[1])*scale};
 const boreLength=(pivot[0]-tip[0])*scale;
 const muzzle={x:boreScreenOrigin.x+Math.cos(angle)*boreLength*facing,y:boreScreenOrigin.y+Math.sin(angle)*boreLength,scale:1};
 const gun={muzzle,boreScreenOrigin,angle,facing};
 const actor={...world,direction:hullFacing,trackDistance,team:0};
 const art=drawPacificGroundArtwork(r,actor,model,gun,gun,gun,false);
 return {art,calls:r.ctx.calls,source,gun};
}

function checkReducedZblBounds(art){
 // The detailed source registers a 1439 by 801 pixel hull footprint.
 const previousScale=.261;
 assert.ok(Math.abs(art.visualBounds.w/(1439*previousScale)-.9)<1e-8);
 assert.ok(Math.abs(art.visualBounds.h/(801*previousScale)-.9)<1e-8);
}

test('a parked Pacific vehicle at level pitch keeps one source image draw',()=>{
 for(const model of ['ZTZ100','ZBL'])for(const side of [-1,1]){
  const {art,calls,source,gun}=sample(model,0,side);
  const draws=calls.filter(([kind])=>kind==='image');
  assert.equal(draws.length,1);
  assert.equal(draws[0][1],source);
  assert.ok(art.originalAsset&&!art.movingArtwork&&!art.animatedBarrel);
  const tip=art.mainBarrel?.muzzle??art.visibleCannonTip;
  assert.equal(tip.x,gun.muzzle.x);
  assert.equal(tip.y,gun.muzzle.y);
  assert.equal(tip.sharedBore,true);
  if(model==='ZBL')checkReducedZblBounds(art);
 }
});

test('Pacific source parts use the physical barrel pivot, preserve hull facing, and roll with signed distance',t=>{
 const old=globalThis.OffscreenCanvas;
 globalThis.OffscreenCanvas=class{
  getContext(){return drawingContext();}
 };
 t.after(()=>{
  if(old)globalThis.OffscreenCanvas=old;else delete globalThis.OffscreenCanvas;
 });
 for(const [model,wheels,angle] of [['ZTZ100',6,-Math.PI/9],['ZBL',4,-Math.PI/4]]){
  const {art,calls,gun}=sample(model,angle,-1,1,-42);
  assert.ok(art.animatedBarrel&&art.movingArtwork&&art.roadWheelAngle>0);
  const firstScale=calls.find(([kind])=>kind==='scale');
  assert.deepEqual(firstScale,['scale',-PACIFIC_CANNON_SPRITES[model].scale,PACIFIC_CANNON_SPRITES[model].scale]);
  assert.deepEqual(calls.filter(([kind])=>kind==='rotate').slice(0,wheels),Array.from({length:wheels},()=>['rotate',art.roadWheelAngle]));
  const boreIndex=calls.findIndex(([kind,x,y])=>kind==='translate'&&x===gun.boreScreenOrigin.x&&y===gun.boreScreenOrigin.y);
  const boreAngle=Math.atan2(gun.muzzle.y-gun.boreScreenOrigin.y,gun.muzzle.x-gun.boreScreenOrigin.x);
  assert.deepEqual(calls[boreIndex+1],['rotate',boreAngle]);
  const tip=art.mainBarrel?.muzzle??art.visibleCannonTip;
  assert.equal(tip.x,gun.muzzle.x);
  assert.equal(tip.y,gun.muzzle.y);
  assert.ok(sample(model,angle,-1,1,42).art.roadWheelAngle<0);
 }
});

test('ZBL mirrors the turret about the same hull seat and leaves the hull transform unchanged',t=>{
 const old=globalThis.OffscreenCanvas;
 globalThis.OffscreenCanvas=class{getContext(){return drawingContext();}};
 t.after(()=>{if(old)globalThis.OffscreenCanvas=old;else delete globalThis.OffscreenCanvas;});
 const {origin,pivot,turretRing,scale}=PACIFIC_CANNON_SPRITES.ZBL;
 for(const hullFacing of [-1,1]){
  const same=sample('ZBL',-.3,hullFacing,hullFacing),back=sample('ZBL',-.3,-hullFacing,hullFacing);
  assert.deepEqual(same.art.turretRing,back.art.turretRing);
  for(const {art,calls,gun} of [same,back]){
   checkReducedZblBounds(art);
   const transforms=calls.filter(([kind])=>kind==='translate');
   const [hullX,hullY]=transforms[0].slice(1),[turretX,turretY]=transforms.at(-2).slice(1);
   assert.equal(hullX,500);assert.equal(hullY,400);
   assert.ok(Math.abs(turretX+(origin[0]-turretRing[0])*scale*gun.facing-art.turretRing.x)<1e-8);
   assert.ok(Math.abs(turretY+(turretRing[1]-origin[1])*scale-art.turretRing.y)<1e-8);
   assert.ok(Math.abs(turretX+(origin[0]-pivot[0])*scale*gun.facing-gun.boreScreenOrigin.x)<1e-8);
  }
 }
});
