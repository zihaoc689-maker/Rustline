import {quality} from './scene-plan.js';
import {defenseDetails} from './scene-bases.js';
import {sightOpacity} from './field-art.js';
import {infantrySpritePose,INFANTRY_SPRITE_SCALE} from './infantry-silhouette.js';
import {monsterSpriteFrame,MONSTER_SPRITE_SCALE} from './monster-silhouette.js';
import {monsterProfile} from './monster-horde.js';

// Blit small, immutable source frames. Sampling the 7808 x 8000 atlas for every
// sleeve/body can repeatedly evict decoded image tiles on software renderers.
const frames=new WeakMap(),decodedSheets=new WeakMap();
// Pin the large sheet as decoded pixels once at load. A lazy <img> may evict
// the sheet under pressure and spend a whole frame decoding a new small crop.
export async function prepareBattleSheet(image){
 if(!canBake()||typeof createImageBitmap!=='function'||!image?.src||image.naturalWidth<4096)return;
 try{
  const response=await fetch(image.src);
  if(response.ok)decodedSheets.set(image,await createImageBitmap(await response.blob()));
 }catch{/* The already-loaded atlas remains valid on file-only hosts. */}
}
const canBake=()=>typeof OffscreenCanvas==='function'&&typeof OffscreenCanvas.prototype.transferToImageBitmap==='function';
export function frameTexture(image,f){
 let sheet=frames.get(image);
 if(!sheet){
  if(!canBake()||!image?.width)return {image,x:f.x,y:f.y};
  sheet={width:image.naturalWidth||image.width,frames:new Map()};
  frames.set(image,sheet);
 }
 const bank=sheet.frames,key=f.x+f.y*sheet.width;
 const hit=bank.get(key);
 if(hit)return hit;
 const layer=new OffscreenCanvas(f.w,f.h),ctx=layer.getContext('2d');
 ctx.drawImage(decodedSheets.get(image)??image,f.x,f.y,f.w,f.h,0,0,f.w,f.h);
 const cell={image:layer.transferToImageBitmap(),x:0,y:0};
 if(bank.size>=1024){
  const first=bank.keys().next().value;
  bank.get(first).image.close();bank.delete(first);
 }
 bank.set(key,cell);return cell;
}

// One replaceable stamp per prop. Keep health bars, wear, flags, shadow, and
// lighting live. Scrolling the camera shifts the stamp, zoom rebuilds its pixels.
const covers=new WeakMap();
export function drawCoverBody(r,o,p,f,s){
 const image=r.assets.atlas,step=r.pixelStep||1;
 if(!canBake()||!image?.width||!r.graphics||!r.game.scene||r.game.training||!o.w){
  r.ctx.drawImage(image,f.x,f.y,f.w,f.h,r.snap(p.x-f.px*s),r.snap(p.y-f.py*s),f.w*s,f.h*s);
  defenseDetails(r,o,p);return;
 }
 const frac=Number.isFinite(o.hp)?o.hp/o.maxHp:o.structureMax?o.structureHP/o.structureMax:1;
 const level=o.type==='sandbag'?(frac<.8?1:0)+(frac<.78?2+Math.ceil(4*(1-frac)):0)+(frac<.45?8:0):
  (frac<.83?Math.ceil((1-frac)*9):0)+(frac<.4?10:0);
 const q=quality(r);
 let cell=covers.get(o);
 if(!cell||cell.image!==image||cell.scale!==s||cell.step!==step||cell.level!==level||cell.q!==q){
  const px=Math.ceil((f.px*s+6)/step),py=Math.ceil((f.py*s+6)/step);
  const w=px+Math.ceil(((f.w-f.px)*s+6)/step),h=py+Math.ceil(((f.h-f.py)*s+12)/step);
  const surface=new OffscreenCanvas(w,h),c=surface.getContext('2d');
  c.imageSmoothingEnabled=false;c.setTransform(1/step,0,0,1/step,px,py);
  const tex=frameTexture(image,f);
  c.drawImage(tex.image,tex.x,tex.y,f.w,f.h,r.snap(-f.px*s),r.snap(-f.py*s),f.w*s,f.h*s);
  const painter=Object.create(r);painter.ctx=c;
  defenseDetails(painter,o,{x:0,y:0,scale:p.scale});
  cell?.stamp.close();
  cell={image,stamp:surface.transferToImageBitmap(),px:px*step,py:py*step,step,w:w*step,h:h*step,scale:s,q,level};
  covers.set(o,cell);
 }
 r.ctx.drawImage(cell.stamp,r.snap(p.x)-cell.px,r.snap(p.y)-cell.py,cell.w,cell.h);
}

const TILE=512;
function tileIndex(r){
 const game=r.game;
 let bank=r.remainsBank;
 if(bank?.list===game.remains&&bank.revision===game.remainsRevision)return bank.tiles;
 const tiles=new Map();
 // Keep per-body depth, so a passing soldier or building can split the tile.
 for(const u of game.remains){
  const x=Math.floor(u.x/TILE),z=Math.floor(u.z/TILE),k=z*1024+x;
  let tile=tiles.get(k);
  if(!tile)tiles.set(k,tile={x:(x+.5)*TILE,z:(z+.5)*TILE,layers:[]});
  tile.layers.push({kind:2,item:u,z:u.z,settled:true});
 }
 for(const tile of tiles.values())tile.layers.sort((a,b)=>a.z-b.z);
 r.remainsBank={list:game.remains,revision:game.remainsRevision,tiles};return tiles;
}
export function collectRemains(r,objects){
 if(!r.game.remains?.length){r.remainsBank=null;return;}
 for(const tile of tileIndex(r).values()){
  if(!r.worldBoundsVisible(tile.x,tile.z,TILE/2+206,TILE/2+35,-110,215))continue;
  for(const layer of tile.layers){
   const u=layer.item;
   if(!r.worldBoundsVisible(u.x,u.z,200,30,-110,205+(u.h||0)))continue;
   layer.opacity=sightOpacity(r.game,u);
   if(layer.opacity>0)objects.push(layer);
  }
 }
}
const bodies=new WeakMap();
function settledPose(r,u){
 if(u.kind==='monster'){
  const frame=monsterSpriteFrame(u.monsterVariant,'death',u.animTime);
  if(!frame||!r.assets?.monsterAtlas)return;
  return {frame,atlas:r.assets.monsterAtlas,sx:MONSTER_SPRITE_SCALE,sy:MONSTER_SPRITE_SCALE,
   facing:u.facing<0?-1:1,ground:monsterProfile(u).widthScale};
 }
 const pose=infantrySpritePose(u,r.game.time,r.game.faction?.(u.team),r.game.depth,false);
 if(!pose)return;
 const f=r.frame(pose.key,pose.anim,pose.time,pose.rate,pose.progress);
 if(!f)return;
 return {frame:f,atlas:pose.key.startsWith('BrokenBanner/')?r.assets.bannerAtlas:pose.key.startsWith('Pacific/')?r.assets.pacificAtlas:r.assets.atlas,
  sx:pose.scaleX,sy:pose.scaleY,facing:pose.facing,ground:u.supportRole==='heavy'?pose.scaleX/INFANTRY_SPRITE_SCALE:1};
}
export function drawRemains(r,u,opacity){
 if(opacity<=0)return;
 let pose=bodies.get(u);
 if(!pose){
  pose=settledPose(r,u);
  if(!pose)return r.unit(u);
  bodies.set(u,pose);
 }
 const {frame:f,sx,sy,facing,ground,atlas}=pose,p=r.project(u.x,u.z,u.h||0),c=r.ctx;
 const tex=frameTexture(atlas,f);
 c.save();
 c.globalAlpha*=opacity;r.shadow(u.x,u.z,65*ground,8*ground);
 c.globalAlpha*=.75;
 c.translate(r.snap(p.x),r.snap(p.y));c.scale(facing*Math.max(.25,sx*p.scale),Math.max(.25,sy*p.scale));
 c.drawImage(tex.image,tex.x,tex.y,f.w,f.h,-f.px,-f.py,f.w,f.h);
 c.restore();
}
