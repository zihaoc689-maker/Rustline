'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function playtest312(win,folder){
 const report=await require('./playtest311.cjs')(win,folder);
 const run=fn=>win.webContents.executeJavaScript('('+fn.toString()+')()',true);
 const capture=async name=>{
  // A hidden Electron window can return the previous compositor frame.
  // Read the paused battle canvas directly so it matches the checked state.
  const data=await run(()=>{
   __renderer.draw(0);
   return __renderer.canvas.toDataURL('image/png').split(',')[1];
  });
  const pixels=Buffer.from(data,'base64');
  if(pixels.length<1024)throw Error('Empty '+name);
  fs.writeFileSync(path.join(folder,'v312-'+name+'.png'),pixels);
 };
 const data=await run(async()=>{
  const {start,field,$}=test290;
  if(!$('#settings').open)$('#setup').click();
  field('#left-faction','BrokenBanner');field('#right-faction','BrokenBanner');
  start('ArmorConflict',10,'clear');
  const {advanceBannerAssault}=await import('./banner-support.js');
  const {infantrySpritePose}=await import('./infantry-silhouette.js');
  const g=__game,r=__renderer,x=g.width/2,z=g.depth/2;
  g.state.paused=true;g.spectate();g.units=[];g.supports=[];g.vehicles=[];g.covers=[];g.bullets=[];g.effects=[];g.events=[];
  g.state.time=0;g.sightLimit=Infinity;g.state.support.points.fill(15000);
  g.state.support.autoEnabled.forEach(a=>Object.keys(a).forEach(k=>a[k]=false));
  const call=g.requestSupport(0,'missile'),roster=[...g.units];
  // Align the opponents across eight independent lanes so no two runners
  // prefer the same diagonal target during this single update.
  const targets=roster.map((u,i)=>{
   Object.assign(u,{x:x-113,z:z+(i-3.5)*138});
   return g.spawnUnit(1,{x:u.x+226,z:u.z});
  });
  const runner=roster[0];
  g.hit(runner,10,{attacker:targets[0],kind:'blast',forceKnockback:true});
  const braced=runner.hp===1190&&!runner.velocity.h&&!runner.h;
  for(const [i,u] of roster.entries())advanceBannerAssault(g,u,.031+.024*i);
  const airborne=roster.filter(u=>u.pounce&&u.h>0&&infantrySpritePose(u,g.time).dive).length;
  Object.assign(r.camera,{x,z:z-85,zoom:.88,follow:false,followPlayer:false});r.draw(0);
  const lengths=await Promise.all(['bannerRunnerBlast','bannerTruckBlast'].map(async name=>{
   const clip=await __audio.buffer(name);return clip?.duration??0;
  }));
  return {title:document.title,count:call.supportCount,braced,airborne,lengths};
 });
 await capture('dive');
 data.blast=await run(async()=>{
  const {detonateBannerAssault}=await import('./banner-support.js');
  const {truckFragments}=await import('./truck-debris.js');
  const {updateIncendiaryFire}=await import('./incendiary-support.js');
  const g=__game,r=__renderer,x=g.width/2,z=g.depth/2;
  g.units=[];g.events=[];g.effects=[];
  const call=g.requestSupport(0,'a10'),truck=g.supports.find(u=>u.id===call.supportId);
  Object.assign(truck,{x,z});
  const ally=g.spawnUnit(0,{x:x-330,z:z+115}),enemy=g.spawnUnit(1,{x:x+310,z:z-45});
  Object.assign(enemy,{hp:50000,maxHp:50000,shield:false});
  const old=ally.hp;
  detonateBannerAssault(g,truck);
  const e=g.effects.find(e=>e.truck&&e.kind==='banner'),impact=enemy.maxHp-enemy.hp;
  g.state.time=.95;truck.wreckVisualAge=.95;enemy.h=0;g.state.paused=false;updateIncendiaryFire(g,.95);g.state.paused=true;
  for(const fx of g.effects)fx.life-=.95;
  g.effects=g.effects.filter(fx=>fx.life>0);
  Object.assign(r.camera,{x,z:z-190,zoom:.88,follow:false,followPlayer:false});r.draw(0);
  return {impact,parts:truckFragments(e).length,truckFire:g.incendiaryZones[0]?.duration,enemyBurns:!!enemy.burning,
   friendlySafe:ally.hp===old&&!ally.h&&!ally.velocity.h&&!ally.burning,reports:g.events.filter(a=>a.kind==='truckBlast').length};
 });
 await capture('fragments');
 data.mist=await run(async()=>{
  const {createBannerMist,advanceBannerMist}=await import('./banner-support.js');
  const {createArmoredSupport}=await import('./tactical-support.js');
  const {drawVehiclePassiveFeedback}=await import('./vehicle-passive-art.js');
  const {initializeIncendiaryFire}=await import('./incendiary-support.js');
  const g=__game,r=__renderer,x=g.width/2,z=g.depth/2;
  g.units=[];g.supports=[];g.effects=[];g.armorWrecks=[];initializeIncendiaryFire(g);
  const tank=g.spawnUnit(1,{kind:'tank',x:x+148,z:z+44});
  const friend=createArmoredSupport(g,0,x-270,z-40,'bb',{});
  Object.assign(friend,{x:x-270,z:z-40,phase:'free',deploymentComplete:true});g.supports.push(friend);
  const hit=()=>g.hit(tank,100,{kind:'bullet',attacker:{team:0,x:x-900,z}});
  const base=hit(),wall=createBannerMist(g,{x,z},0,'BrokenBanner');
  g.state.time+=2.5;wall.age=2.5;advanceBannerMist(g,wall);
  const ratio=hit()/base;
  wall.x-=1800;wall.field.x=wall.x;g.effects=[];
  const badge=()=>drawVehiclePassiveFeedback(r,tank).badges.includes('bannerVulnerability');
  const shown=badge();g.state.time+=4;const gone=!badge(),restored=hit()/base;
  g.state.time-=.1;Object.assign(r.camera,{x,z:z-86,zoom:1.32,follow:false,followPlayer:false});r.draw(0);
  return {shown,gone,ratio,restored,friendSafe:!friend.bannerGas,hyena:friend.cannon.damageMultiplier,errors:__errors.slice()};
 });
 await capture('vulnerability');
 const {blast:b,mist:m}=data;
 data.ok=data.title.includes('v3.15')&&data.count===8&&data.braced&&data.airborne===8&&data.lengths[0]>1&&data.lengths[1]>3&&
  b.parts===36&&b.truckFire===8&&b.reports===1&&b.impact>7000&&b.friendlySafe&&b.enemyBurns&&
  m.shown&&m.gone&&m.ratio===2&&m.restored===1&&m.friendSafe&&m.hyena===1.2&&!m.errors.length;
 report.banner312=data;report.ok=report.ok&&data.ok;return report;
};
