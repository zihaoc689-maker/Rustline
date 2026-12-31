'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function playtest310(win,folder){
 const report=await require('./playtest309.cjs')(win,folder);
 const run=fn=>win.webContents.executeJavaScript('('+fn.toString()+')()',true);
 const snap=async name=>{
  const options={stayHidden:true,stayAwake:true};
  win.webContents.invalidate();
  await win.webContents.capturePage(undefined,options);
  await new Promise(resolve=>setTimeout(resolve,265));
  const image=await win.webContents.capturePage(undefined,options);
  if(image.isEmpty())throw Error('Empty '+name);
  fs.writeFileSync(path.join(folder,'v310-'+name+'.png'),image.toPNG());
 };
 const banner=await run(async()=>{
  const {start,field,$}=test290;
  if(!$('#settings').open)$('#setup').click();
  field('#left-faction','BrokenBanner');field('#right-faction','BrokenBanner');
  start('ArmorConflict',10,'clear');
  const g=__game,r=__renderer;
  g.state.paused=true;g.spectate();g.units=[];g.supports=[];g.vehicles=[];g.covers=[];g.bullets=[];g.effects=[];
  const {advanceBannerMist}=await import('./banner-support.js');
  const {bannerInMist,mistSight}=await import('./banner-rules.js');
  const {armorSupportLimit,tankSupportLimit,createArmoredSupport,updateTacticalSupport}=await import('./tactical-support.js');
  const {referenceWeaponPose}=await import('./reference-vehicle-art.js');
  const {weaponSpread}=await import('./ballistics.js');
  const {WEAPONS}=await import('./arsenal.js');
  const {detectable}=await import('./field-art.js');
  const x=g.width/2,z=g.depth/2,s=g.state.support;
  s.points.fill(15000);s.autoEnabled.forEach(a=>Object.keys(a).forEach(k=>a[k]=false));
  g.state.time=0;
  const group=g.requestSupport(0,'missile'),truck=g.requestSupport(0,'a10');
  const counts=[group.supportCount,truck.supportCount],hp=g.combatants().filter(v=>[group.supportId,truck.supportId].includes(v.id)).map(v=>v.hp);
  g.units=[];g.supports=[];
  const car=createArmoredSupport(g,0,x,z,'bb',{});
  Object.assign(car,{deploymentComplete:true,x,z,facing:1,direction:1,phase:'free'});
  g.supports=[car];g.takeControl(car);
  // Step the real weapon update synchronously. Paused games skip all firing.
  g.state.paused=false;
  let maxError=0,shots=0;
  for(const [dx,dz] of [[700,-440],[720,132],[-800,0],[-680,-420]]){
   g.bullets=[];car.cannon.cooldown=0;
   for(let i=0;i<59&&!g.bullets.length;i++){
    g.state.time+=1/60;
    updateTacticalSupport(g,1/60,{aim:{x:x+dx,z:z+dz},fire:i>45});
   }
   const p=g.bullets[0]?.tankBore?.origin,art=referenceWeaponPose(r,car,'Hyena','cannon',car.cannon);
   if(p){shots++;maxError=Math.max(maxError,Math.hypot(p.x-art.worldMuzzle.x,p.z-art.worldMuzzle.z,p.h-art.worldMuzzle.h));}
  }
  g.state.paused=true;
  g.effects=[];g.bullets=[];
  const follow=createArmoredSupport(g,0,x,z,'bb',{});
  Object.assign(follow,{deploymentComplete:true,x:x-400,z:z+295,direction:1,facing:1,phase:'free'});
  Object.assign(follow.cannon,{aimHeading:-.27,facing:1});g.supports.push(follow);
  const ally=g.spawnUnit(0,{x:x-120,z:z-130}),target=g.spawnUnit(1,{x:x+160,z:z+15,kind:'tank'});
  const far=g.spawnUnit(1,{x:x+670,z:z-175});
  const raw=weaponSpread(car.cannon,WEAPONS.BradleyHMG,g.time+4);
  const call=g.requestSupport(1,'incendiary',{x});
  const wall=g.supports.find(t=>t.id===call.supportId);
  const startTime=g.time;
  for(let i=1;i<=240;i++){wall.age=i/60;g.state.time=startTime+wall.age;advanceBannerMist(g,wall);}
  const result={title:document.title,counts,hp,shots,maxError,limits:[tankSupportLimit(g,0),armorSupportLimit(g,0)],
   depth:wall.depth===g.depth,width:wall.width,blind:!detectable(g,far)&&!detectable(g,target)&&detectable(g,ally),
   sight:mistSight(g,car),spreadRatio:weaponSpread(car.cannon,WEAPONS.BradleyHMG,g.time)/raw,
   onlyEnemy:!target.bannerGas&&!far.bannerGas&&bannerInMist(ally,g.time)&&bannerInMist(car,g.time)};
  g.effects=[];Object.assign(r.camera,{x,z,zoom:1.16,follow:false,followPlayer:false});r.draw(0);
  return result;
 });
 await snap('mist');
 const exit=await run(async()=>{
  const g=__game,r=__renderer,u=g.player;
  const {bannerCoated,bannerInMist}=await import('./banner-rules.js');
  const {weaponSpread}=await import('./ballistics.js'),{WEAPONS}=await import('./arsenal.js');
  const before=weaponSpread(u.cannon,WEAPONS.BradleyHMG,g.time);
  u.x-=650;g.state.time+=.45;
  const observed=bannerCoated(u,g.time)&&!bannerInMist(u,g.time);
  const spread=before/weaponSpread(u.cannon,WEAPONS.BradleyHMG,g.time);
  g.supports=g.supports.filter(a=>a.vehicleKind);g.units=[];g.effects=[];g.state.time+=6;
  u.x=g.width*.5-300;u.z=g.depth*.5+180;const other=g.supports.find(a=>a!==u);
  Object.assign(other,{x:u.x+610,z:u.z-60});
  g.spectate();
  Object.assign(r.camera,{x:u.x+272,z:u.z-110,zoom:1.51,follow:false,followPlayer:false});
  r.draw(0);return {observed,spread,expired:!bannerCoated(u,g.time),errors:__errors.slice()};
 });
 await snap('hyena');
 banner.exit=exit;
 banner.ok=/v3\.(?:1[0123456]|2[012])\b/.test(banner.title)&&banner.counts.join()==='8,1'&&banner.hp.join()==='1200,4000'&&
  banner.shots===4&&banner.maxError<1e-6&&banner.limits.join()==='4,5'&&banner.depth&&banner.width===1200&&
  banner.blind&&banner.sight===0&&Math.abs(banner.spreadRatio-3.5)<1e-6&&banner.onlyEnemy&&
  exit.observed&&Math.abs(exit.spread-3.5)<1e-6&&exit.expired&&!exit.errors.length;
 report.banner310=banner;report.ok=report.ok&&banner.ok;return report;
};
