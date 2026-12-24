'use strict';
const fs=require('node:fs'),path=require('node:path');

async function capture315(){
 const {start,field,$}=test290;
 if(!$('#settings').open)$('#setup').click();
 field('#left-faction','BrokenBanner');field('#right-faction','BrokenBanner');field('#player-team','0');
 start('ArmorConflict',10,'clear');
 const {createArmoredSupport,updateTacticalSupport}=await import('./tactical-support.js');
 const {advanceBannerMist}=await import('./banner-support.js');
 const {mistVisionStatus,mistSight,bannerCoated}=await import('./banner-rules.js');
 const {sightOpacity,detectable}=await import('./field-art.js');
 const {drawVehiclePassiveFeedback}=await import('./vehicle-passive-art.js');
 const g=__game,r=__renderer,x=g.width/2,z=g.depth/2;
 g.spectate();g.units=[];g.supports=[];g.vehicles=[];g.covers=[];g.effects=[];g.bullets=[];g.traces=[];g.events=[];
 g.state.time=0;g.state.paused=false;g.sightLimit=Infinity;
 g.state.support.points.fill(10000);
 for(const a of g.state.support.autoEnabled)for(const k in a)a[k]=false;
 const car=createArmoredSupport(g,0,x,z,'bb',{});
 Object.assign(car,{x,z,phase:'free',deploymentComplete:true,facing:1,direction:1});
 g.supports.push(car);
 const selected=g.takeControl(car);
 const tick=(n,moveX,fire=false)=>{
  for(let i=0;i<n;i++){
   g.state.time+=1/60;
   updateTacticalSupport(g,1/60,{moveX,aim:{x:x+1100,z},fire});
  }
 };
 const badges=()=>drawVehiclePassiveFeedback(r,car).badges;
 tick(16,1);
 const moving=car.moving&&!badges().includes('hyenaSuppression')&&car.cannon.fireRateMultiplier===1;
 tick(37,0);tick(6,0,true);
 const stopped=!car.moving&&badges().includes('hyenaSuppression')&&car.cannon.fireRateMultiplier===1.2;
 const speed=g.bullets.find(b=>b.tracerStyle==='hyenaHMG')?.speed;
 g.state.paused=true;g.effects=[];g.bullets=[];g.traces=[];
 const shots={};
 const snapshot=(name,cx,zoom)=>{
  Object.assign(r.camera,{x:cx,z:z-90,zoom,follow:false,followPlayer:false});
  r.clock=g.time;r.draw(0);
  shots[name]=r.canvas.toDataURL('image/png').split(',')[1];
 };
 snapshot('hyena',car.x+95,1.55);
 Object.assign(car,{x,z,fireTime:0});
 const friend=g.spawnUnit(0,{x:x-245,z:z-187});
 const near=g.spawnUnit(1,{x:x+170,z:z+154,supportRole:'heavy'});
 const far=g.spawnUnit(1,{kind:'tank',x:x+1010,z:z-130});
 const call=g.requestSupport(1,'incendiary',{x});
 const wall=g.supports.find(s=>s.id===call.supportId),startTime=g.time;
 const exposure=[];
 for(let i=0;i<=1170;i++){
  wall.age=i/60;g.state.time=startTime+wall.age;
  advanceBannerMist(g,wall);
  for(const u of [near,far])sightOpacity(g,u);
  if(![149,210,1049,1050,1098,1170].includes(i))continue;
  const row={at:wall.age,range:mistSight(g,car),status:mistVisionStatus(car,g.time),near:detectable(g,near),far:detectable(g,far),
   ally:detectable(g,friend),nearAlpha:sightOpacity(g,near),farAlpha:sightOpacity(g,far),coated:bannerCoated(car,g.time)};
  exposure.push(row);g.effects=[];
  if(i===210){row.icons=badges();snapshot('blind',x+280,.91);}
  if(i===1098)snapshot('recovery',x+280,.91);
  if(i===1170)snapshot('clear',x+280,.91);
 }
 const [before,blind,last,end,half,clear]=exposure;
 const ok=document.title.includes('v3.15')&&selected&&moving&&stopped&&speed===4000&&wall.width===1200&&wall.endsAt-wall.warning===15&&
  exposure.every(e=>e.ally)&&before.near&&before.far&&blind.icons.includes('hyenaSuppression')&&blind.icons.includes('bannerVulnerability')&&
  !blind.near&&!blind.far&&blind.nearAlpha===0&&blind.farAlpha===0&&last.range===0&&end.range===0&&
  half.near&&!half.far&&half.nearAlpha>0&&half.farAlpha===0&&clear.near&&clear.far&&clear.coated&&!__errors.length;
 return {ok,selected,moving,stopped,speed,width:wall.width,seconds:wall.endsAt-wall.warning,exposure,errors:__errors.slice(),shots};
}
module.exports=async function playtest315(win,folder){
 const report=await require('./playtest314.cjs')(win,folder);
 const {shots,...data}=await win.webContents.executeJavaScript('('+capture315.toString()+')()',true);
 for(const [name,src] of Object.entries(shots)){
  const bytes=Buffer.from(src,'base64');
  if(bytes.length<1024)throw Error('Empty '+name);
  fs.writeFileSync(path.join(folder,'v315-'+name+'.png'),bytes);
 }
 report.banner315=data;report.ok=report.ok&&data.ok;
 return report;
};
