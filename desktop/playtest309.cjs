'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function verify(win,folder){
 const report=await require('./playtest308.cjs')(win,folder);
 const banner=await exercise(win,folder);
 report.banner309=banner;report.ok=report.ok&&banner.ok;
 return report;
};
module.exports.exercise=exercise;

async function exercise(win,folder){
 const run=fn=>win.webContents.executeJavaScript('('+fn.toString()+')()',true);
 async function capture(name){
  const options={stayHidden:true,stayAwake:true};
  win.webContents.invalidate();
  await win.webContents.capturePage(undefined,options);
  await new Promise(resolve=>setTimeout(resolve,260));
  const image=await win.webContents.capturePage(undefined,options);
  if(image.isEmpty())throw Error(name+' empty');
  fs.writeFileSync(path.join(folder,'v309-'+name+'.png'),image.toPNG());
 }
 win.setContentSize(1366,768);
 const guide=await run(async()=>{
  const {$,click,field}=test290;
  if(!$('#settings').open)click('#setup');
  click('[data-mode="ArmorConflict"]');
  field('#player-team','0');field('#ultimate-mode','classic');field('#left-faction','BrokenBanner');field('#right-faction','US');
  click('#field-manual');click('[data-guide="banner"]');
  const images=Array.from(document.querySelectorAll('.banner-guide img'));
  await Promise.all(images.map(im=>im.decode()));
  const box=$('#guide-text');
  return {open:$('#guide-menu').open,art:new Set(images.map(im=>im.src)).size,fits:box.scrollWidth<=box.clientWidth+1};
 });
 await capture('guide');
 const menu=await run(()=>{
  const {$,key,start}=test290;
  $('#guide-menu').close();
  start('ArmorConflict',10,'clear');
  const g=__game;g.state.support.points[0]=10000;
  key('KeyB');key('KeyB',true);
  const el=$('#support-menu'),assets=__renderer.assets;
  return {faction:g.config.leftFaction,open:el.open,fits:el.scrollWidth<=el.clientWidth+1,
   labels:Array.from(el.querySelectorAll('.support-card h3'),e=>e.textContent),
   groups:el.querySelectorAll('[data-kind="tank"] .support-passive-group').length,
   art:!!(assets.bannerAtlas&&assets.bannerManifest.animations['BrokenBanner/FlameBody']&&assets.bannerManifest.animations['BrokenBanner/Runner'])};
 });
 await capture('support');
 const field=await run(()=>{
  const {key}=test290;
  key('Escape');key('Escape',true);
  const g=__game,r=__renderer,at={x:g.width/2,z:g.depth/2};
  g.state.paused=false;g.events.length=0;
  g.state.support.points[0]=10000;
  for(const enabled of g.state.support.autoEnabled)for(const k of Object.keys(enabled))enabled[k]=false;
  const requests=['missile','a10','armor','tank','steelFlood','incendiary'].map(kind=>{
   g.state.support.readyAt[0][kind]=0;
   return g.requestSupport(0,kind,at);
  });
  const reports=[];
  for(let i=0;i<223;i++){
   g.step(1/60,{});
   for(const e of g.events.splice(0))if(e.type==='supportArrived'&&!e.team)reports.push(e.supportKind??e.kind);
  }
  g.state.paused=true;
  Object.assign(r.camera,{x:1240,z:at.z,zoom:1.2,follow:false,followPlayer:false});
  r.draw(0);
  return {calls:requests.filter(c=>c.ok).length,reports,scrap:g.combatants().filter(v=>v.steelFlood).length,
   runners:g.units.filter(v=>v.supportRole==='runner').length,truck:g.supports.some(v=>v.bannerTruck),
   mist:g.supports.some(v=>v.kind==='banner-mist'&&v.phase==='active'),errors:__errors.slice()};
 });
 await capture('column');
 const labels=['亡命冲锋','鬣狗','铁棺','死亡快车','毒雾轰击','废铁洪流','战术核弹'];
 const ok=guide.open&&guide.art===11&&guide.fits&&menu.faction==='BrokenBanner'&&menu.open&&menu.fits&&menu.art&&
  menu.groups===3&&menu.labels.join()===labels.join()&&field.calls===6&&field.reports.length===7&&
  new Set(field.reports).size===6&&field.scrap===8&&field.runners===8&&field.truck&&field.mist&&!field.errors.length;
 return {guide,menu,field,ok};
}
