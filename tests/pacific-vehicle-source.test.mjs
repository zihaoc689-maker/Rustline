import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {drawPacificVehicleSource,pacificSourceBarrel} from '../pacific-vehicle-art.js';
import {drawPacificGroundArtwork} from '../pacific-ground-art.js';
import {drawGroundVehicleShadow} from '../ground-vehicle-shadow.js';
import {projectileProjection} from '../vehicle-art.js';
import {Renderer} from '../renderer.js';

const originals={
 'pacific-ztz100.png':'3daf7277f52c6bd7766d8741b66973e276b5ce64eaa80a9927df8d39b9daaae1',
 'pacific-zbl.png':'2df45961176e734760d280735c2d91a60c7ae2d3dd718a0c6cd2a103fa38a05c',
 'pacific-wz10.png':'336593b551a3b685847b1bf7a3794c503a68c341edaab70f9a5ccf0e9928f392',
 'reference-vehicles/ztz100-detailed.png':'550d6f97e0e9b91d47c4fa538bb6be82627930adf48c4cac0e537729d0735bcc',
 'reference-vehicles/zbl-detailed.png':'7e7a81e86b9cea017e6525b28031a42866bd7812d66baa522dd687c9ed366d3c',
};

test('the active and archived Pacific artwork files match the supplied PNG bytes',()=>{
 for(const [file,hash] of Object.entries(originals)){
  const bytes=readFileSync(new URL('../assets/'+file,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,file);
 }
});

test('Pacific vehicles render each original image as a whole with mirrored muzzle registration',()=>{
 const pose={x:700,y:400,scale:1.3};
 const textures={ZTZ100:{},ZBL:{},WZ10:{}};
 for(const [model,image] of Object.entries(textures)){
  const draws=[],scales=[];
  const ctx={save(){},restore(){},translate(){},scale:(x,y)=>scales.push([x,y]),drawImage:(...parts)=>draws.push(parts)};
  const renderer={ctx,snap:Math.round,assets:{pacificVehicleSources:textures}};
  const left=drawPacificVehicleSource(renderer,model,pose,-1),right=drawPacificVehicleSource(renderer,model,pose,1);
  assert.ok(left.originalAsset&&right.originalAsset);
  assert.ok(draws.every(draw=>draw.length===3&&draw[0]===image));
  assert.equal(scales[0][0],scales[0][1]);assert.equal(scales[1][0],-scales[1][1]);
  assert.equal(left.cannonTip.y,right.cannonTip.y);
  assert.ok(left.cannonTip.x<pose.x&&right.cannonTip.x>pose.x);
  assert.ok(Math.abs(left.cannonTip.x+right.cannonTip.x-2*pose.x)<1e-6);
  assert.equal(ctx.imageSmoothingEnabled,false);
  if(model==='ZBL')assert.equal(left.remoteTip,undefined);
  if(model==='WZ10')assert.equal(left.rocketTips.length,2);
  assert.equal(pacificSourceBarrel(left.cannonTip,{facing:-1,angle:0}).angle,Math.PI);
 }
});

test('an original-sprite tank shot starts at the visible muzzle and ends on the physical path',()=>{
 const r={project:(x,z,h)=>({x,y:z*.68-h,scale:1})};
 const origin={x:200,z:100,h:70},root={x:0,z:100,h:70},axis={dx:1,dz:0};
 const shot={dx:1,dz:0,tankBore:{root,axis,origin,cannon:origin}};
 const display={x:217,z:110,h:70,originalAsset:true};
 const project=projectileProjection(r,shot,display);
 assert.deepEqual(project(origin),r.project(display.x,display.z,display.h));
 assert.deepEqual(project({x:600,z:120,h:70}),r.project(600,120,70));
});

test('both Pacific ground sprites place the common contact shadow at the visible running gear',()=>{
 for(const [model,style,width,drop,center] of [['ZTZ100','tracked',427.75,38.28,21.025],['ZBL','wheeled',338.0211,41.1075,2.23155]]){
  for(const z of [130,975])for(const direction of [-1,1]){
   const v={x:900,z,direction,hp:800,maxHp:800};
   const perspective=depth=>.83+depth/2000*.24;
   const project=(x,depth)=>({x:x*perspective(depth),y:depth*.68,scale:perspective(depth)});
   const ctx={save(){},restore(){},translate(){},scale(){},drawImage(){}};
   const shadow=[],baseline=[];
   const renderer={ctx,project,snap:Math.round,assets:{pacificVehicleSources:{[model]:{}}},
    poly:(points,color)=>shadow.push({points,color}),groundVehicleShadow:Renderer.prototype.groundVehicleShadow};
   const art=drawPacificGroundArtwork(renderer,v,model,{angle:0,facing:direction,muzzle:{x:900,y:100}},null,null,false);
   drawGroundVehicleShadow({project,poly:(points,color)=>baseline.push({points,color})},v,width,46,style);
   assert.equal(shadow.length,5);
   const pose=project(v.x,v.z);
   assert.ok(Math.abs(art.visualBounds.y+art.visualBounds.h-Math.round(pose.y)-drop*pose.scale)<1e-8);
   for(const [layer,{points,color}] of shadow.entries()){
    assert.equal(color,baseline[layer].color);
    for(const [index,p] of points.entries()){
     const base=baseline[layer].points[index];
     assert.ok(Math.abs(p.x-base.x-direction*center*perspective(base.y/.68))<1e-8);
     assert.ok(Math.abs(p.y-base.y-drop*pose.scale)<1e-8);
    }
   }
  }
 }
});
