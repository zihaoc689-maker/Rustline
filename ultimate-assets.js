// Shared, full-resolution sources for gameplay, cards and the field manual.
// Keep decoding out of the simulation and out of per-frame drawing.
const names=['leviathan','b2','drone','c130j'],images=new Map();
let ready;
export function ultimateImage(name){return images.get(name);}
export function loadUltimateImages(atlasUrl=new URL('./assets/',import.meta.url)){
 if(typeof Image==='undefined')return Promise.resolve();
 return ready??=Promise.all(names.map(async name=>{
  const image=new Image();
  await new Promise((resolve,reject)=>{
   image.onload=resolve;
   image.onerror=()=>reject(new Error('决战兵器原图加载失败：'+name));
   image.src=new URL('ultimate/'+name+'.png',atlasUrl).href;
  });
  images.set(name,image);
 })).catch(e=>{ready=undefined;throw e;});
}
