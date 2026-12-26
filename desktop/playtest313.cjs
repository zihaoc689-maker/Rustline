'use strict';
const fs=require('node:fs'),path=require('node:path');

async function capture313(){
 const {start,field,$}=test290;
 if(!$('#settings').open)$('#setup').click();
 field('#left-faction','BrokenBanner');field('#right-faction','Russia');field('#player-team','0');
 start('ArmorConflict',10,'clear');
 const {detonateBannerAssault}=await import('./banner-support.js');
 const {drawVehiclePassiveFeedback}=await import('./vehicle-passive-art.js');
 const {updateTank}=await import('./tank-support.js');
 const {updateTacticalSupport}=await import('./tactical-support.js');
 const {updateIncendiaryFire,THERMOBARIC_RULES:T}=await import('./incendiary-support.js');
 const {drawBurningZone}=await import('./incendiary-art.js');
 const g=__game,r=__renderer,x=g.width/2+750,z=g.depth/2;
 g.state.paused=true;g.spectate();g.units=[];g.vehicles=[];g.covers=[];g.supports=[];g.effects=[];g.events=[];g.bullets=[];g.traces=[];g.sightLimit=Infinity;
 g.state.time=15;g.state.support.points.fill(10000);
 for(const a of g.state.support.autoEnabled)for(const k in a)a[k]=false;
 const shots={};
 const snap=(name,zoom,dz)=>{
  Object.assign(r.camera,{x,z:z+dz,zoom,follow:false,followPlayer:false});
  r.clock=g.time;r.draw(0);
  shots[name]=r.canvas.toDataURL('image/png').split(',')[1];
 };
 const called=g.requestSupport(0,'missile').ok,paid=g.state.support.spent[0];
 const runner=g.units.find(u=>u.supportRole==='runner');
 const truckPaid=g.requestSupport(0,'a10').ok,truck=g.supports.find(v=>v.bannerTruck);
 const costs=[paid,g.state.support.spent[0]-paid];
 detonateBannerAssault(g,Object.assign(runner,{x:x-670,z}));
 detonateBannerAssault(g,Object.assign(truck,{x:x+520,z}));
 g.units=[];g.supports=[];g.effects=[];truck.wreckVisualAge=3.7;
 g.state.paused=false;g.state.time+=3.7;updateIncendiaryFire(g,3.7);g.state.paused=true;
 snap('fire',.57,-70);
 const fire=g.incendiaryZones.map(u=>[u.duration,drawBurningZone(r,u).flames]);
 g.incendiaryZones=[];g.armorWrecks=[];
 const a=g.spawnUnit(0,{kind:'tank',x:x-298,z}),b=g.spawnUnit(0,{kind:'tank',x:x+274,z});
 const icons=u=>drawVehiclePassiveFeedback(r,u).badges;
 b.hp=789;b.lastArmorDamageAt=g.time-7;
 const waiting=!icons(b).includes('ironSalvage');
 g.state.paused=false;updateTank(g,b,.1,{x:0,z:0,fire:false,aim:{x:x+840,z}});g.state.paused=true;
 const active=[icons(a).includes('ironSteadyShot'),icons(b).includes('ironSalvage')];
 const rate=Math.round(b.hp-789);
 snap('iron',1.27,-119);
 a.moving=true;g.hit(b,90,{attacker:{id:971,team:1},kind:'bullet'});
 const stopped=!icons(a).includes('ironSteadyShot')&&!icons(b).includes('ironSalvage');
 g.units=[];g.events=[];g.effects=[];
 const okStrike=g.requestSupport(1,'incendiary',{areas:[{x,z},{x:x-1300,z},{x:x-2530,z}]}).ok;
 const s=g.supports.at(-1),area=s.areas[0];
 const victim=g.spawnUnit(0,{kind:'tank',x:x+218,z});
 const tick=dt=>{
  g.state.paused=false;g.state.time+=dt;updateTacticalSupport(g,dt);g.state.paused=true;
 };
 tick(area.impactAt+.02);
 const seconds=Math.round((victim.disabledUntil-g.time+.02)*1000)/1000;
 tick(.53);
 snap('wave',.86,-13);
 const thermobaric={inner:T.BURST_RADIUS,outer:area.radius,seconds,front:area.waveRadius};
 const errors=__errors.slice();
 const ok=document.title.includes('v3.16')&&called&&truckPaid&&costs.join()==='135,300'&&fire.flat().join()==='6,21,8,44'&&
  active.every(Boolean)&&waiting&&stopped&&rate===18&&okStrike&&seconds===4&&area.radius===598&&
  T.BURST_RADIUS===218.5&&Math.abs(area.waveRadius-598*.37/.46)<1e-6&&!errors.length;
 return {ok,costs,fire,waiting,active,stopped,rate,thermobaric,errors,shots};
}

module.exports=async function playtest313(win,folder){
 const report=await require('./playtest312.cjs')(win,folder);
 const {shots,...data}=await win.webContents.executeJavaScript('('+capture313.toString()+')()',true);
 for(const [name,src] of Object.entries(shots)){
  const bytes=Buffer.from(src,'base64');
  if(bytes.length<1024)throw Error('Empty '+name);
  fs.writeFileSync(path.join(folder,'v313-'+name+'.png'),bytes);
 }
 report.banner313=data;report.ok=report.ok&&data.ok;
 return report;
};
