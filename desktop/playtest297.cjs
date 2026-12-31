'use strict';
const path=require('node:path'),fs=require('node:fs');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest296.cjs')(win,folder);
 const promotion=await checkVeterancy(win,folder);
 report.fieldPromotion=promotion;
 report.ok=report.ok&&promotion.ok;
 return report;
};
module.exports.checkVeterancy=checkVeterancy;
async function checkVeterancy(win,folder){
 const run=fn=>win.webContents.executeJavaScript('('+fn.toString()+')()',true);
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const snap=async name=>{
  const opts={stayHidden:true,stayAwake:true};
  win.webContents.invalidate();await win.webContents.capturePage(undefined,opts);
  await wait(250);
  const pic=await win.webContents.capturePage(undefined,opts);
  if(pic.isEmpty())throw Error('Empty capture '+name);
  fs.writeFileSync(path.join(folder,name+'.png'),pic.toPNG());
 };
 const result={};
 result.guide=await run(()=>{
  const $=s=>document.querySelector(s);
  if(!$('#settings').open)$('#setup').click();
  $('#field-manual').click();$('[data-guide="ranks"]').click();
  const tiers=[];
  for(const btn of document.querySelectorAll('.promotion-guide nav button')){
   btn.click();tiers.push($('.promotion-guide table tr:nth-child(2) td:last-child').textContent);
  }
  const menu=$('#guide-menu');
  return {tiers,visible:menu.open,fit:menu.scrollWidth<=menu.clientWidth+1};
 });
 await snap('v297-guide');
 await run(()=>document.querySelector('#guide-menu [data-close]').click());
 result.field=await run(async()=>{
  const $=s=>document.querySelector(s);
  const set=(s,value)=>{$(s).value=value;$(s).dispatchEvent(new Event('change',{bubbles:true}));};
  if(!$('#settings').open)$('#setup').click();
  $('[data-mode="ArmorConflict"]').click();set('#player-team','0');set('#left-faction','Europe');set('#right-faction','Russia');
  set('#weather','night');set('#armor-map','10');$('#config-form').requestSubmit();
  const g=__game,r=__renderer;
  const {updateTank}=await import(new URL('./tank-support.js',location.href));
  const {createArmoredSupport}=await import(new URL('./tactical-support.js',location.href));
  const {veteranReport}=await import(new URL('./veterancy.js',location.href));
  g.state.paused=true;
  Object.assign(g,{units:[],supports:[],vehicles:[],bullets:[],effects:[],events:[],covers:[],supplyStations:[]});
  g.state.time=30;
  const x=g.width*.5,z=g.depth*.5;
  const add=(kind,team,px,pz,more={})=>g.spawnUnit(team,{kind,x:px,z:pz,...more});
  const actor=add('tank',0,x-350,z);
  const rifle=add('human',0,x-160,z+320,{weapon:'AK'});
  const heavy=add('human',0,x-410,z+302,{supportRole:'heavy',weapon:'HeavyRPG'});
  const enemy=add('tank',1,x+490,z);enemy.hp=enemy.maxHp=50000;
  const car=createArmoredSupport(g,0,x-410,z-430,'eu',{});
  Object.assign(car,{x:x-440,deploymentComplete:true});g.supports.push(car);
  g.control(actor);
  function score(who,count){
   for(let i=0;i<count;i++){
    const casualty=add('human',1-who.team,g.width-130,200);
    g.killUnit(casualty,who);g.units.pop();
   }
  }
  score(actor.cannon,35);score(rifle,1);score(heavy,5);score(car.cannon,24);
  score(enemy.cannon,10);
  const events=g.events.filter(e=>e.type==='promotion'&&e.unitId===actor.id).map(e=>e.level);
  g.events.length=0;g.state.time=32;g.random=()=>.5;
  Object.assign(r.camera,{x,z:z-80,zoom:1,follow:false,followPlayer:false});
  g.state.paused=false;
  updateTank(g,actor,.5,{fire:true,aim:enemy});
  g.state.paused=true;
  for(let i=0;i<3;i++)g.updateBullets(1/60);
  for(const e of g.effects)e.life-=.035;
  r.draw(.016);
  const tank=r.abramsTank(actor),ifv=r.armoredVehicle(car);
  r.draw(.016);
  return {team:g.config.playerTeam,map:g.config.map,mode:g.config.mode,events,controlled:actor.veteran.xp,
   rank:[rifle,heavy,car,actor].map(u=>u.veteran.level),counts:veteranReport(g,0).counts,
   badges:tank.rankBadge?.level===3&&ifv.rankBadge?.level===3&&tank.rankBadge.x<r.project(actor.x,actor.z).x,
   projectiles:g.bullets.filter(b=>b.ace).map(b=>b.weapon),muzzles:g.effects.filter(e=>e.ace&&/Muzzle$/.test(e.type)).length};
 });
 await wait(660);await snap('v297-battle');
 result.hud=await run(()=>{
  const panel=document.getElementById('unit-rank'),label=document.getElementById('rank-label');
  const {x,y,width,height}=panel.getBoundingClientRect();
  return {title:document.title,label:label.innerText,xp:document.querySelector('#rank-xp').innerText,
   fit:width>0&&height>0&&x>=0&&y>=0&&y+height<=innerHeight+1&&panel.scrollWidth<=panel.clientWidth+1,
   details:panel.textContent.includes('王牌车组')&&panel.textContent.includes('主炮伤害')};
 });
 const point=await run(()=>{const r=document.querySelector('#unit-rank').getBoundingClientRect();return {x:Math.round(r.left+r.width*.5),y:Math.round(r.top+5)};});
 win.webContents.sendInputEvent({type:'mouseMove',...point});
 await snap('v297-stats');
 result.tooltip=await run(()=>{
  const el=document.getElementById('rank-details'),r=el.getBoundingClientRect();
  return {visible:r.height>30,fit:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1};
 });
 win.webContents.sendInputEvent({type:'mouseMove',x:800,y:260});
 result.recon=await run(async()=>{
  const g=__game,r=__renderer;
  const {updateTacticalSupport}=await import(new URL('./tactical-support.js',location.href));
  const {createAirstrike}=await import(new URL('./air-support.js',location.href));
  const {detectable,sightOpacity}=await import(new URL('./field-art.js',location.href));
  const {airSpotted,drawReconMap}=await import(new URL('./air-recon.js',location.href));
  const unit=g.spawnUnit(1,{kind:'tank',x:g.width-310,z:g.depth/2});
  const strike=createAirstrike(g,0,{x:g.width/2,z:g.depth/2,width:1100,depth:660},++g.id,'eu');
  const before=detectable(g,unit);sightOpacity(g,unit);
  g.supports=[strike];g.bullets=[];g.traces=[];g.effects=[];
  g.state.paused=false;
  let seen=0;
  for(let i=0;i<600;i++){
   g.state.time+=1/60;updateTacticalSupport(g,1/60);
   sightOpacity(g,unit);
   if(airSpotted(g,0,unit))seen++;
   if(seen>=25)break;
  }
  const canvas=document.createElement('canvas');canvas.width=860;canvas.height=260;
  const c=canvas.getContext('2d');drawReconMap(c,g,860,260);
  const visible=detectable(g,unit),opacity=sightOpacity(g,unit);
  const sweep=c.getImageData(0,0,860,260).data.some(n=>n>0);
  g.state.paused=true;r.draw(.016);
  return {before,visible,opacity,sweep,tracks:g.airRecon[0].tracks.size,enemy:g.airRecon[1].tracks.size};
 });
 await snap('v297-recon');
 await run(()=>{__game.finish(0,'对方已撤离战场');});
 await wait(310);
 await snap('v297-finish');
 result.settlement=await run(()=>{
  document.querySelector('#battle-report summary').click();
  const $=s=>document.querySelector(s);
  const report=()=>$('.veteran-report')?.innerText||'';
  const select=$('#battle-report-content select'),friends=report();
  if(!select)return {friends,enemy:'',debug:[$('#result').outerHTML.slice(0,350),__game.winner,__errors,__game.state.paused]};
  select.value='1';select.dispatchEvent(new Event('change'));const enemy=report();
  select.value='0';select.dispatchEvent(new Event('change'));
  return {friends,enemy,clear:__game.airRecon.every(side=>!side.tracks.size&&!side.zones.size)};
 });
 await snap('v297-results');
 result.errors=await run(()=>__errors.slice());
 const {field:f,hud:h,recon:a,settlement:s}=result;
 result.ok=result.guide.visible&&result.guide.fit&&result.guide.tiers.join()==='120,160,480,700'&&f.mode==='ArmorConflict'&&f.team===0&&f.controlled===700&&f.events.join()==='1,2,3'&&
  f.rank.join()==='1,2,3,3'&&f.counts.join()==='0,4,3,2'&&f.badges&&f.projectiles.length>=2&&f.muzzles>=2&&
  /v(?:2\.9[789]|3\.(?:0[0123456789]|1[0123456]|2[012]))\b/.test(h.title)&&h.fit&&h.details&&result.tooltip.fit&&h.label.includes('王牌')&&h.xp.includes('700')&&
  !a.before&&a.visible&&a.opacity===1&&a.sweep&&a.tracks>0&&!a.enemy&&
  s.clear&&s.friends.includes('700 EXP')&&s.enemy.includes('200 EXP')&&!result.errors.length;
 return result;
}
