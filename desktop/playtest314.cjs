'use strict';
const fs=require('node:fs'),path=require('node:path');

async function capture314(){
 const {start,field,$}=test290;
 if(!$('#settings').open)$('#setup').click();
 field('#left-faction','BrokenBanner');field('#right-faction','Russia');field('#player-team','0');
 start('ArmorConflict',10,'clear');
 const g=__game,r=__renderer,x=g.width/2+680,z=g.depth/2;
 g.state.paused=true;
 const {Game}=await import('./engine.js');
 const {updateTank}=await import('./tank-support.js');
 const {infantryFiringPoint}=await import('./infantry-silhouette.js');
 const {manualDivePoint}=await import('./banner-support.js');
 g.spectate();g.units=[];g.vehicles=[];g.covers=[];g.supports=[];g.effects=[];g.events=[];g.bullets=[];g.traces=[];g.sightLimit=Infinity;
 g.state.time=10;g.state.support.points.fill(9999);
 for(const a of g.state.support.autoEnabled)for(const k in a)a[k]=false;
 const group=g.requestSupport(0,'missile'),van=g.requestSupport(0,'a10');
 const cooldowns=['missile','a10'].map(k=>g.state.support.readyAt[0][k]-g.time);
 const runner=g.units.find(v=>v.id===group.supportId),truck=g.supports.find(v=>v.id===van.supportId);
 g.units=[runner];
 Object.assign(runner,{x:x+180,z:z+125,targetId:null,seekAt:100,chargePoint:{x:x+180,z:z+125}});
 Object.assign(truck,{x:x-380,z:z-90,targetId:null,seekAt:100,chargePoint:{x:x-380,z:z-90}});
 g.spawnUnit(0,{x:x-1100,z});g.spawnUnit(1,{x:x+1550,z});
 const step=(n,input)=>{
  g.state.paused=false;
  for(let i=0;i<n;i++)g.tick(1/60,input);
  g.state.paused=true;
 };
 const shots={};
 function view(u,zoom,dx,dz){
  Object.assign(r.camera,{x:u.x+dx,z:u.z+dz,zoom,follow:false,followPlayer:false});
  r.clock=g.time;r.aimControlsBlocked=false;r.drag=null;r.draw(0);
 }
 function snapshot(name){
  r.draw(0);shots[name]=r.canvas.toDataURL('image/png').split(',')[1];
 }
 function select(u){
  const b=r.boxes.find(v=>v.unit===u);
  return b&&r.pickUnit(b.x+b.w*.5,b.y+b.h*.5)===u&&g.takeControl(u.id);
 }
 view(truck,1.38,90,0);
 const driving=select(truck);
 step(22,{moveX:1,fire:true});
 const progress=truck.detonateHold;
 r.pointer=r.project(truck.x+295,truck.z+72);
 snapshot('drive');
 const held=r.aimIndicator()?.hold;
 step(1,{});const released=truck.detonateHold===0&&truck.hp>0;
 view(runner,1.68,120,-10);
 const selected=select(runner),origin={x:runner.x,z:runner.z};
 r.pointer=r.project(runner.x+328,runner.z-90);
 const aim=r.aimWorldAt(r.pointer.x,r.pointer.y),dest=manualDivePoint(g,runner,aim);
 snapshot('aim');
 const marker=r.aimIndicator()?.landing;
 step(8,{aim,melee:true});const airborne=!!runner.pounce&&runner.h>38;
 snapshot('dive');
 step(12,{aim});const landError=Math.hypot(dest.x-runner.x,dest.z-runner.z);
 const reacquired=g.takeControl(truck.id);
 step(36,{fire:true});
 const detonations=[runner,truck].map(u=>g.events.filter(e=>e.type==='bannerDetonation'&&e.unitId===u.id).length);
 const damage={};
 for(const faction of ['US','Russia','Europe','Pacific','BrokenBanner']){
  const results=[];
  for(const kind of ['tank','human','monster']){
   const scene=new Game({mode:'ArmorConflict',map:10,leftFaction:faction,rightFaction:'Russia',playerTeam:0,seed:314});
   scene.spectate();scene.units=[];scene.vehicles=[];scene.covers=[];scene.supports=[];scene.random=()=>.5;scene.state.time=10;
   const gun=scene.spawnUnit(0,{kind:'tank',x:1830,z}),victim=scene.spawnUnit(1,{kind,x:2750,z});
   gun.deploymentComplete=true;gun.coax.cooldown=gun.remote.cooldown=Infinity;scene.takeControl(gun);
   victim.hp=victim.maxHp=1e5;
   updateTank(scene,gun,1,{fire:true,aim:kind==='human'?infantryFiringPoint(scene,gun.cannon,victim)??victim:victim});
   const b=scene.bullets[0];scene.updateBullets(1);
   const loss=victim.maxHp-victim.hp;
   const want=b.damage*(kind==='human'?.5:kind==='tank'?.75*(faction==='Russia'?1.3:1):1);
   results.push(Math.abs(loss-want)<1e-6?loss:null);
  }
  damage[faction]=results;
 }
 const errors=__errors.slice();
 const ok=document.title.includes('v3.16')&&cooldowns.join()==='35,60'&&driving&&selected&&released&&reacquired&&
  progress>.35&&held>.60&&held<.62&&truck.x>x-315&&airborne&&landError<.01&&
  Math.abs(Math.hypot(marker.x-origin.x,marker.z-origin.z)-240)<.01&&detonations.join()==='1,1'&&
  Object.values(damage).flat().every(n=>n>0)&&!errors.length;
 return {ok,cooldowns,driving,selected,held,released,reacquired,airborne,landError,detonations,damage,errors,shots};
}

module.exports=async function playtest314(win,folder){
 const report=await require('./playtest313.cjs')(win,folder);
 const {shots,...data}=await win.webContents.executeJavaScript('('+capture314.toString()+')()',true);
 for(const [name,src] of Object.entries(shots)){
  const bytes=Buffer.from(src,'base64');
  if(bytes.length<1024)throw Error('Empty '+name);
  fs.writeFileSync(path.join(folder,'v314-'+name+'.png'),bytes);
 }
 report.banner314=data;report.ok=report.ok&&data.ok;
 return report;
};
