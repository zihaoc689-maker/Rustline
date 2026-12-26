'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function playtest311(win,folder){
 const report=await require('./playtest310.cjs')(win,folder);
 const run=fn=>win.webContents.executeJavaScript('('+fn.toString()+')()',true);
 const capture=async name=>{
  win.webContents.invalidate();
  await new Promise(resolve=>setTimeout(resolve,195));
  const shot=await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
  if(shot.isEmpty())throw Error('Empty '+name);
  fs.writeFileSync(path.join(folder,'v311-'+name+'.png'),shot.toPNG());
 };
 const field=await run(async()=>{
  const {start,field,$}=test290;
  if(!$('#settings').open)$('#setup').click();
  field('#left-faction','BrokenBanner');field('#right-faction','BrokenBanner');
  start('ArmorConflict',10,'clear');
  const g=__game,r=__renderer,x=g.width/2,z=g.depth/2;
  g.state.paused=true;g.spectate();g.units=[];g.vehicles=[];g.supports=[];g.covers=[];g.effects=[];g.bullets=[];
  g.state.time=0;g.state.support.points.fill(10000);
  g.state.support.autoEnabled.forEach(a=>Object.keys(a).forEach(k=>a[k]=false));
  const {advanceBannerMist}=await import('./banner-support.js');
  const {bannerMortarPoint}=await import('./banner-art.js');
  const call=g.requestSupport(0,'incendiary',{x});
  const zone=g.supports.find(e=>e.id===call.supportId);
  for(const team of [0,1])g.spawnUnit(team,{x:x+team*275-85,z:z+95});
  for(let i=1;i<=139;i++){zone.age=g.state.time=i/60;advanceBannerMist(g,zone);}
  Object.assign(r.camera,{x:x-200,z:z-90,zoom:.74,follow:false,followPlayer:false});
  r.draw(0);
  return {title:document.title,count:zone.shells.length,air:zone.shells.every(q=>q.launched&&!q.landed&&bannerMortarPoint(q,zone.age).h>0),
   before:g.units.every(u=>!u.bannerGas&&u.hp===u.maxHp)};
 });
 await capture('mortar');
 field.landed=await run(async()=>{
  const {advanceBannerMist}=await import('./banner-support.js');
  const g=__game,r=__renderer,s=g.supports.find(a=>a.kind==='banner-mist');
  for(let i=140;i<=161;i++){
   s.age=g.state.time=i/60;
   for(const e of g.effects)e.life-=1/60;
   advanceBannerMist(g,s);
  }
  r.draw(0);
  return {impacts:g.effects.filter(e=>e.kind==='bannerMist').length,
   onlyEnemy:!!g.units[1].bannerGas&&!g.units[0].bannerGas&&g.units[0].hp===g.units[0].maxHp};
 });
 await capture('mist-release');
 field.pickup=await run(async()=>{
  const {createArmoredSupport,updateTacticalSupport}=await import('./tactical-support.js');
  const {updateBullets}=await import('./ballistics.js');
  const {drawFactionBradley}=await import('./faction-support-art.js');
  const g=__game,r=__renderer,x=g.width/2,z=g.depth/2;
  g.units=[];g.supports=[];g.effects=[];g.events=[];g.traces=[];
  const pickup=(dx,dz)=>{
   const v=createArmoredSupport(g,0,x,z,'bb',{});
   Object.assign(v,{x:x+dx,z:z+dz,deploymentComplete:true,phase:'free',direction:1,facing:1});
   Object.assign(v.cannon,{x:v.x,z:v.z,facing:1,aimHeading:0});g.supports.push(v);
   return v;
  };
  const live=pickup(-365,115),wreck=pickup(225,-148);
  g.killUnit(wreck);wreck.wreckVisualAge=12;
  g.takeControl(live);g.state.paused=false;
  for(let i=0;i<24;i++){
   g.state.time+=1/60;
   updateTacticalSupport(g,1/60,{aim:{x:x+925,z:live.z},fire:true});
   updateBullets(g,1/60);
  }
  g.state.paused=true;g.effects=[];g.spectate();
  Object.assign(r.camera,{x,z:z-28,zoom:1.1,follow:false,followPlayer:false});
  const visible=drawFactionBradley(r,wreck).visibleCannonBarrels;
  r.draw(0);
  return {wreckGuns:visible,range:g.bullets[0]?.range,streaks:g.bullets.filter(b=>b.tracerStyle==='hyenaHMG').length};
 });
 await capture('pickup');
 field.intercept=await run(async()=>{
  const g=__game,r=__renderer,x=g.width/2,z=g.depth/2;
  g.units=[];g.supports=[];g.armorWrecks=[];g.traces=[];g.effects=[];g.bullets=[];g.events=[];
  const initial=g.state.kills[1],attacker=g.spawnUnit(1,{x:x+1240,z});
  for(const [kind,dx] of [['a10',265],['missile',-355]]){
   const call=g.requestSupport(0,kind),charge=g.combatants().find(u=>u.id===call.supportId);
   Object.assign(charge,{x:x+dx,z:z+182});
   g.hit(charge,100000,{attacker,kind:'bullet'});g.hit(charge,100000,{attacker,kind:'blast'});
   const dt=kind==='a10'?.72:.35;
   g.state.time+=dt;
   for(const e of g.effects)e.life-=dt;
  }
  g.effects=g.effects.filter(e=>e.life>0);
  Object.assign(r.camera,{x,z,zoom:.89,follow:false,followPlayer:false});
  r.draw(0);
  return {radii:g.effects.filter(e=>e.kind==='banner').map(e=>e.radius),interceptions:g.events.filter(e=>e.type==='bannerDetonation'&&e.intercepted).length,
   credits:g.state.kills[1]-initial,errors:__errors.slice()};
 });
 await capture('interception');
 field.ok=field.title.includes('v3.16')&&field.count>=3&&field.air&&field.before&&field.count===field.landed.impacts&&field.landed.onlyEnemy&&
  field.pickup.range===1500&&field.pickup.streaks>=2&&field.pickup.wreckGuns===0&&field.intercept.radii.join()==='800,420'&&
  field.intercept.interceptions===2&&field.intercept.credits===2&&!field.intercept.errors.length;
 report.banner311=field;report.ok=report.ok&&field.ok;return report;
};
