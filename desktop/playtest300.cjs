'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest299.cjs')(win,folder);
 const {photos,combat}=await win.webContents.executeJavaScript('('+inspectCombat.toString()+')()',true);
 for(const [name,url] of Object.entries(photos)){
  fs.writeFileSync(path.join(folder,'v300-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'));
 }
 report.combat300=combat;
 report.ok=report.ok&&combat.ok;
 return report;
};
async function inspectCombat(){
 const load=name=>import(new URL('./'+name+'.js',location.href).href);
 const {Game}=await load('engine'),{Renderer}=await load('renderer');
 const {beginBattleLights,drawBattleLights,vehicleLight}=await load('battle-lighting');
 const {createArmoredSupport}=await load('tactical-support');
 const {spawnBullets,updateBullets}=await load('ballistics');
 const {drawFactionTransport,TRANSPORT_LAYOUT}=await load('transport-art');
 const {graphicsSettings}=await load('field-effects');
 const canvas=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
 const photos={},combat={traces:{},trucks:{},grenades:[],errors:[]};
 const check=(ok,key)=>{if(!ok)combat.errors.push(key);};
 const game=new Game({mode:'ArmorConflict',map:10,seed:300,playerTeam:-1,weather:'clear'});
 game.covers=[];game.state.paused=true;
 const root=new Renderer(canvas(960,540),game,window.__renderer.assets);await root.ready;
 root.graphics=graphicsSettings({adaptive:false});
 function view(w,h,k,cx,cy,x0=0,z0=0){
  const a=canvas(w,h),ctx=a.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const r=Object.assign(Object.create(root),{
   ctx,game,width:w,height:h,scale:k,pixelStep:1,lights:undefined,
   camera:{x:x0,z:z0},project(x,z,h=0){
    if(typeof x==='object')({x,z,h=0}=x);
    return{x:cx+(x-x0)*k,y:cy+(z-z0)*k*.68-h*k,scale:k};
   }
  });
  beginBattleLights(r);
  return {r,ctx,a};
 }
 const table=canvas(1344,740),board=table.getContext('2d');
 for(const [i,key] of Object.keys(TRANSPORT_LAYOUT).entries()){
  const info=combat.trucks[key]={layouts:0};
  for(const team of [0,1]){
   const {r,ctx,a}=view(670,182,.96,team?456:214,164);
   const v={x:0,z:0,state:team?'leaving':'arriving',team,trackDistance:-17,supportFaction:key,cargo:Array(team?0:10)};
   ctx.fillStyle=team?'#2d363b':'#586462';ctx.fillRect(0,0,a.width,a.height);
   r.groundVehicleShadow(v,256,43,'wheeled');
   check(drawFactionTransport(r,v),key+' not drawn');
   const first=a.toDataURL();
   const backup=canvas(a.width,a.height);backup.getContext('2d').drawImage(a,0,0);
   ctx.fillStyle=team?'#2d363b':'#586462';ctx.fillRect(0,0,a.width,a.height);
   r.groundVehicleShadow(v,256,43,'wheeled');
   drawFactionTransport(r,{...v,trackDistance:0});
   check(a.toDataURL()!==first,key+' wheel rotation');
   ctx.drawImage(backup,0,0);
   r.lights.headlights=team?1:.15;
   const lamp=vehicleLight(r,v,key);
   check(lamp?.reach>100&&ctx.getImageData(Math.floor(lamp.x),Math.floor(lamp.y),1,1).data[0]>220,key+' lamp');
   drawBattleLights(r);board.drawImage(a,team*672,i*185);
   info.layouts++;
  }
 }
 photos.convoys=table.toDataURL();
 const blast=canvas(1236,500),bctx=blast.getContext('2d');
 const ages=[.042,.127,.21,.36,.59,.94];
 for(const [i,age] of ages.entries()){
  const {r,ctx,a}=view(410,248,1.02,205,165);
  ctx.fillStyle='#515751';ctx.fillRect(0,0,410,248);
  r.effect({type:'explosion',kind:'grenade',grenadeId:260,radius:235,x:0,z:0,h:5,life:1.12-age,duration:1.12});
  drawBattleLights(r);
  combat.grenades.push({age,flash:r.lights.flashCount,sparks:r.lights.sparkCount});
  bctx.drawImage(a,(i%3)*412,Math.floor(i/3)*250);
 }
 check(combat.grenades[0].flash>0&&combat.grenades[1].sparks>0&&combat.grenades.at(-1).flash===0,'grenade phases');
 photos.grenades=blast.toDataURL();
 function launch(faction,tank,direction,special=false,angleOffset=0){
  const game=new Game({mode:'ArmorConflict',map:10,seed:430,leftFaction:'Europe',rightFaction:'Russia',playerTeam:-1});
  game.units.length=game.covers.length=game.supports.length=game.vehicles.length=0;
  const team=direction<0?1:0,x=game.width*.5,z=game.depth*.5;
  const vehicle=tank?game.spawnUnit(team,{kind:'tank',x,z,targetX:x+direction*1450,targetZ:z,supportFaction:faction}):
   createArmoredSupport(game,team,x,z,faction,{});
  Object.assign(vehicle,{x,z,direction,facing:direction});
  const gun=Object.create(vehicle.cannon);
  Object.assign(gun,{x,z,facing:direction,shotSequence:special?4:1});
  if(faction==='eu'&&tank)Object.defineProperty(gun,'consumeLeopardCriticalChance',{value:()=>special?1:0});
  const aim={x:x+direction*1300,z:z+angleOffset*1300,armorAimHeight:68};
  spawnBullets(game,gun,gun.weapon,aim,Math.atan2(aim.z-z,aim.x-x),0);
  const b=game.bullets[0];
  b.range=Math.min(b.range,1120);
  return {game,b,vehicle};
 }
 const roundTypes=[
  ['CV90','eu',false,false,360,.26,'gold'],['Leopard 2','eu',true,false,400,.34,'gold'],
  ['Leopard 2 critical','eu',true,true,405,.45,'red'],['Abrams DU','us',true,true,840,1.5,'cyan'],
  ['Abrams','us',true,false,110,.075,'gold'],['T-90M','ru',true,false,110,.075,'gold'],
  ['ZTZ100','wp',true,false,110,.075,'gold'],['BMPT','ru',false,false,105,.075,'gold'],
  ['Bradley','us',false,false,58,.045,'gold'],['ZBL','wp',false,false,125,.075,'gold'],
 ];
 const trails=canvas(1232,880),tctx=trails.getContext('2d');
 for(const [i,[name,faction,tank,special,length,life,hue]] of roundTypes.entries()){
  const {game:g,b}=launch(faction,tank,1,special,-.071);
  for(let n=0;n<360&&g.bullets.includes(b);n++)updateBullets(g,1/120);
  const impact=g.traces.find(t=>t.projectile===b);
  check(impact?.life===life,name+' missing contact');if(!impact)continue;
  if(b.weapon==='BradleyCannon'){
   const blast=g.effects.find(e=>e.type==='cannonExplosion');
   check(blast?.h===b.h&&blast?.projectile===b,name+' airburst at the projectile tip');
  }
  const frames=[];
  for(const state of [0,1]){
   const k=Math.min(1.12,542/length);
   const {r,ctx,a}=view(614,86,k,572,28+k*b.h,b.x,b.z);
   ctx.fillStyle='#48453f';ctx.fillRect(0,0,614,86);
   if(state)r.trace(impact);else r.bullet(b);
   drawBattleLights(r);
   frames.push(r.lights.traces[0]);tctx.drawImage(a,state*616,i*88);
  }
  const [flight,end]=frames;
  const lengthOf=t=>Math.hypot(t.dx,t.dy);
  combat.traces[name]={live:lengthOf(flight),hit:lengthOf(end),hue,life};
  check(flight.live&&!end.live&&flight.hue===hue&&end.hue===hue&&flight.alpha>=end.alpha
    &&Math.abs(lengthOf(flight)-lengthOf(end))<.01,name+' trace continuity');
 }
 photos.trails=trails.toDataURL();
 check(new Set(Object.keys(combat.traces)).size===10,'incomplete rounds');
 check(/v3\.(?:0[0123456789]|1[0123456]|2[012])\b/.test(document.title),'title');
 combat.ok=!!(!combat.errors.length&&!window.__errors?.length);
 return {photos,combat};
}
