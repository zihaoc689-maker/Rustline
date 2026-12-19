'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function scenes(win,folder){
 const report=await require('./playtest290.cjs')(win,folder);
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const run=(fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
 const snap=async name=>{
  const opts={stayHidden:true,stayAwake:true};
  win.webContents.invalidate();await win.webContents.capturePage(undefined,opts);
  await wait(210);
  const pic=await win.webContents.capturePage(undefined,opts);
  if(pic.isEmpty())throw Error('No image '+name);
  fs.writeFileSync(path.join(folder,name+'.png'),pic.toPNG());
 };
 await run(()=>{
  const {click,$}=test290;
  if(!$('#settings').open)click('#setup');
  click('#deploy-settings');click('[data-pane="world"]');click('#world-all');
 });
 await snap('19-world');
 win.setContentSize(960,580);await snap('20-small-world');
 report.world=await run(()=>{
  const {click,$,field}=test290,d=$('#pause-menu');
  const details={open:d.open,overflow:d.scrollWidth>d.clientWidth+1,selected:document.querySelectorAll('#world-pane input:checked').length};
  click('[data-pane="graphics"]');field('#quality-scene',1);
  click('[data-pane="sound"]');
  const a=$('#ambience-volume');a.value=41;a.dispatchEvent(new Event('input',{bubbles:true}));
  return {...details,volume:__ambience.volume,quality:__renderer.graphics.scene};
 });
 await snap('21-ambience');
 await run(()=>{const {click}=test290;click('#open-guide');click('[data-guide="terrain"]');});
 await snap('22-field-guide');
 await run(()=>{test290.click('#guide-menu [data-close]');test290.click('#resume-game');});
 win.setContentSize(1366,815);
 report.scenes=[];
 for(const i of [1,2,3,4,5,6,7,8,9,10,11,12]){
  await run(id=>{
   const {g,r,start}=test290;
   start(id===9?'Monster':id>9?'ArmorConflict':'Breakthrough',id,id===9?'night':id%3===2?'rain':'clear');
   const pos=[[0,0],[1504,552],[2220,890],[2030,935],[2090,670],[1870,980],[2150,810],[1950,910],[1910,793],[4800,2100],[3880,1340],[3600,889],[3800,2620]][id];
   Object.assign(r.camera,{x:pos[0],z:pos[1],zoom:1.29,follow:false,followPlayer:false});
   r.draw(1/60);r.draw(1/60);
  },i);
  await wait(140);
  report.scenes.push(await run(()=>{
   const {g,r}=test290;
   return {map:g.map.id,theme:g.map.key,hits:r.groundCache.hits,all:Object.values(g.scene.options).every(Boolean),ambience:__ambience.bed?.p.detail,synced:__ambience.bed?.state===g.state||document.hidden||!__ambience.mixer.enabled};
  }));
  if([3,6,9,10,11,12].includes(i))await snap('23-map-'+i);
 }
 report.breakage=await run(()=>{
  const {g,r}=test290,o=g.covers.find(a=>a.structureHP&&a.terrainSolid);
  const start=g.covers.length;
  g.damageCover(o,3100,null,'bullet',o);
  const hurt=o.structureHP<o.structureMax;
  r.draw(1/60);g.damageCover(o,100000,null,'blast',o);r.draw(1/60);
  return {hurt,removed:!g.covers.includes(o)&&g.covers.length===start-1,revision:g.scene.revision,debris:g.scene.pieces.length};
 });
 await snap('24-destroyed');
 report.worldSaved=await run(async()=>{
  const p=await window.desktop.readSettings();
  return p.scene?.collapse&&p.scene?.dayCycle&&p.scene?.variableWeather&&p.scene?.mud&&p.scene?.crates&&p.audioMix?.ambienceVolume===.41&&p.graphics?.scene===1;
 });
 report.errors=await run(()=>__errors.slice());
 report.ok=report.ok&&report.world.open&&report.world.selected===5&&!report.world.overflow&&report.world.volume===.41&&report.world.quality===1&&report.worldSaved&&
 report.breakage.removed&&report.breakage.hurt&&report.breakage.revision>0&&report.breakage.debris>0&&report.scenes.every((a,i)=>a.map===i+1&&a.all&&a.hits>0&&a.synced)&&!report.errors.length;
 return report;
};

