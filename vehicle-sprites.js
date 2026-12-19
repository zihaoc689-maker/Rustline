const MANIFEST_URL=new URL('./assets/vehicles/manifest-v117.json',import.meta.url);
let loadedSprites=null,loading=null;

export function getLoadedVehicleSprites(){return loadedSprites;}
const imageFrom=url=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('载具参考素材加载失败：'+url));image.src=url;});

/** Body and turret are separate authored alpha regions, with measured sockets. */
export async function loadVehicleSprites(url=MANIFEST_URL,{readJSON=async u=>{const r=await fetch(u);if(!r.ok)throw new Error('载具分层清单加载失败');return r.json();},loadImage=imageFrom}={}){
 if(url===MANIFEST_URL&&loading)return loading;
 const work=(async()=>{
  const manifest=await readJSON(url),sprites={};
  await Promise.all(['bradley','abrams'].map(async key=>{
   const spec=manifest.vehicles?.[key];if(!spec)throw new Error('载具分层清单缺少 '+key);
   const image=await loadImage(new URL(spec.image,url).href),width=image.naturalWidth??image.width,height=image.naturalHeight??image.height;
   if(width!==spec.size[0]||height!==spec.size[1])throw new Error('载具素材尺寸不符：'+key);
   for(const layer of ['hull','turret']){
    const part=spec[layer],s=part?.source,a=part?.anchor;
    if(!s||s.length!==4||!s.every(Number.isFinite)||s[2]<=0||s[3]<=0||s[0]<0||s[1]<0||s[0]+s[2]>width||s[1]+s[3]>height||!a?.every(Number.isFinite)||!Number.isFinite(part.worldWidth))throw new Error('载具图层坐标无效：'+key+'/'+layer);
   }
   sprites[key]={...spec,image,variants:new Map([['healthy',image]])};
  }));
  loadedSprites=sprites;return sprites;
 })();
 if(url===MANIFEST_URL)loading=work.catch(error=>{loading=null;throw error;});
 return url===MANIFEST_URL?loading:work;
}

export function vehicleSprite(r,key){
 const sprite=(r.vehicleSprites||r.assets?.vehicleSprites||loadedSprites)?.[key];
 if(!sprite?.image)throw new Error('载具参考素材尚未载入：'+key);
 return sprite;
}

const FILTERS={damaged:'saturate(.78) brightness(.85)',critical:'saturate(.55) brightness(.68)',destroyed:'grayscale(1) sepia(.25) brightness(.38)'};
function variantAtlas(sprite,variant){
 if(sprite.variants.has(variant))return sprite.variants.get(variant);
 const [width,height]=sprite.size,canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):typeof document!=='undefined'?Object.assign(document.createElement('canvas'),{width,height}):null;
 if(!canvas)throw new Error('载具损伤素材需要 Canvas：'+variant);
 const context=canvas.getContext('2d');context.imageSmoothingEnabled=false;context.filter=FILTERS[variant];context.drawImage(sprite.image,0,0);context.filter='none';sprite.variants.set(variant,canvas);return canvas;
}

/** Preserve one physical pivot when a turret reverses; hull never follows aim. */
export function drawVehicleLayer(r,key,name,pivot,{facing=1,angle=0,variant='healthy'}={}){
 const sprite=vehicleSprite(r,key),part=sprite[name],source=part.source,[sx,sy,w,h]=source,[ax,ay]=part.anchor,scaleX=part.worldWidth/w,scaleY=(part.worldHeight??h*scaleX)/h,p=r.project(pivot.x,pivot.z,pivot.h||0),c=r.ctx;
 const left=(sx-ax)*scaleX*p.scale,top=(sy-ay)*scaleY*p.scale,width=w*scaleX*p.scale,height=h*scaleY*p.scale,image=variantAtlas(sprite,variant);
 c.save();c.imageSmoothingEnabled=false;c.translate(r.snap(p.x),r.snap(p.y));c.scale(facing,1);c.rotate(angle);c.drawImage(image,sx,sy,w,h,left,top,width,height);c.restore();
 const cos=Math.cos(angle),sin=Math.sin(angle),points=[[left,top],[left+width,top],[left+width,top+height],[left,top+height]].map(([x,y])=>({x:r.snap(p.x)+facing*(x*cos-y*sin),y:r.snap(p.y)+x*sin+y*cos}));
 const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
 return {name,image:sprite.imageName||sprite.imageFile||sprite.image?.src||key,source:[...source],anchor:[...part.anchor],worldWidth:part.worldWidth,worldHeight:part.worldHeight??h*scaleX,facing,angle,variant,pivot:{x:pivot.x,z:pivot.z,h:pivot.h||0},bounds:{x,y,w:Math.max(...points.map(p=>p.x))-x,h:Math.max(...points.map(p=>p.y))-y}};
}
