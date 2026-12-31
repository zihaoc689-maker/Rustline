'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest301.cjs')(win,folder);
 report.siege302=await checkSiege(win,folder);
 report.ok=report.ok&&report.siege302.ok;
 return report;
};
module.exports.checkSiege=checkSiege;
async function checkSiege(win,folder){
 const run=(fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')',true);
 const opts={stayHidden:true,stayAwake:true};
 async function snap(name){
  win.webContents.invalidate();await win.webContents.capturePage(undefined,opts);
  await new Promise(resolve=>setTimeout(resolve,410));
  const pic=await win.webContents.capturePage(undefined,opts);
  if(pic.isEmpty())throw Error('Empty capture '+name);
  fs.writeFileSync(path.join(folder,'v302-'+name+'.png'),pic.toPNG());
 }
 const result={};
 win.setContentSize(1440,860);
 result.start=await run(async()=>{
  const $=s=>document.querySelector(s);
  const set=(s,v)=>{$(s).value=String(v);$(s).dispatchEvent(new Event('change',{bubbles:true}));};
  if(!$('#settings').open)$('#setup').click();
  $('[data-mode="Monster"]').click();
  set('#monster-faction-north','Europe');set('#monster-faction-center','US');set('#monster-faction-south','Russia');
  set('#monster-player-lane',1);set('#weather','clear');$('#config-form').requestSubmit();
  const g=__game;g.state.paused=true;
  const load=name=>import(new URL('./'+name+'.js',location.href).href);
  const {scheduleSiege}=await load('horde-waves');
  const {advanceSiege,updateStoneThrow,gateIndex}=await load('horde-siege');
  const {MONSTER_VARIANTS}=await load('monster-horde');
  const t=g.state.signalTower,s=g.state.horde.siege;
  const camera=(x,z,zoom)=>{Object.assign(__renderer.camera,{x,z,zoom,follow:false,followPlayer:false});__renderer.draw(1/60);};
  window.probe302={$,g,t,s,camera,scheduleSiege,advanceSiege,updateStoneThrow,gateIndex,MONSTER_VARIANTS};
  camera(t.x,t.z,1);
  return {title:document.title,mode:g.config.mode,map:g.map.id,allies:g.coalitionFactions,
   opening:g.monsterCount(),waves:s.waves.length,throwers:s.waves.flatMap(w=>w.groups).filter(o=>o.role==='thrower').length};
 });
 await snap('opening');
 result.wave=await run(()=>{
  const {g,t,s,camera,scheduleSiege,MONSTER_VARIANTS}=probe302;
  g.state.time=592;scheduleSiege(g,MONSTER_VARIANTS,197);
  camera(t.x,t.z,.7);
  return {at:s.alert?.at,groups:s.alert?.groups.map(o=>o.role),primary:s.alert?.front};
 });
 await snap('warning');
 result.map=await run(()=>{
  const {$,g}=probe302;
  g.state.paused=false;$('#open-tactics').click();g.state.paused=true;
  return $('#war-map').open;
 });
 await snap('map');
 result.battle=await run(()=>{
  const {$,g,t,s,camera,gateIndex,updateStoneThrow}=probe302;
  document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true,cancelable:true}));
  g.state.paused=true;
  const spawn=(role,variant,x,z,front='east')=>{
   const u=g.spawnUnit(g.state.monsterTeam,{kind:'monster',monsterVariant:variant,x:t.x+x,z:t.z+z});
   return Object.assign(u,{hordeFront:front,siegeRole:role,siegeGate:gateIndex(front),facing:-1,anim:'idle'});
  };
  Object.assign(probe302,{spawn});g.state.time=604;
  const b=spawn('breacher','brute',400,-24),r=spawn('raider','runner',543,15);
  const a=spawn('thrower','titan',829,-5),n=spawn('thrower','titan',0,-1208,'north');
  Object.assign(probe302,{a,n});
  updateStoneThrow(g,a,t);updateStoneThrow(g,n,t);
  b.breachWindup={startedAt:g.time,endsAt:g.time+1.2};
  r.rushWindup={startedAt:g.time,endsAt:g.time+.8};
  g.state.time+=.65;g.hit(a,a.siegeCast.threshold*.6,{kind:'blast'});
  camera(t.x+439,t.z-100,1.35);
  return {live:s.casts.length,ratio:a.siegeCast.loss/a.siegeCast.threshold,mapClosed:!$('#war-map').open};
 });
 await snap('defense');
 const ui=()=>{const {$}=probe302;
  const box=$('#horde-defense'),bounds=box.getBoundingClientRect(),rows=$('#horde-interrupts'),mini=$('#minimap').getBoundingClientRect();
  return {size:[innerWidth,innerHeight],stage:$('#horde-stage').getBoundingClientRect().height?$('#horde-stage').textContent:'',warning:$('#horde-forecast').textContent,
   text:rows.textContent,fit:!box.hidden&&bounds.top>=0&&bounds.right<=innerWidth+1&&bounds.bottom<=innerHeight+1&&
   rows.scrollWidth<=rows.clientWidth+1,rect:[bounds.left,bounds.top,bounds.right,bounds.bottom],map:[mini.left,mini.top,mini.right,mini.bottom]};
 };
 result.hud=await run(ui);
 win.setContentSize(1024,640);await snap('compact');result.compact=await run(ui);
 win.setContentSize(1440,860);
 result.rock=await run(()=>{
  const {g,t,s,a,n,camera,updateStoneThrow,advanceSiege}=probe302;
  g.hit(n,n.siegeCast.threshold+1,{kind:'blast'});
  g.state.time=a.siegeCast.endsAt;updateStoneThrow(g,a,t);
  g.state.time+=s.stones[0].duration*.45;g.state.paused=false;advanceSiege(g);g.state.paused=true;
  camera(t.x+407,t.z-168,1.18);
  return {cut:!n.siegeCast&&s.casts.length===0,air:s.stones.length,hp:t.hp};
 });
 await snap('rock');
 result.end=await run(()=>{
  const {g,t,s,spawn,advanceSiege,camera,updateStoneThrow}=probe302;
  g.state.time=s.stones[0].endsAt;g.state.paused=false;advanceSiege(g);g.state.paused=true;const damage=t.maxHp-t.hp;
  g.state.time=903;t.spawnClosed=true;
  const boss=spawn(undefined,'overlord',626,-30);
  updateStoneThrow(g,boss,t);g.state.time+=3.35;updateStoneThrow(g,boss,t);
  camera(t.x+343,t.z-228,1.03);
  return {damage,seconds:boss.siegeCast.duration,threshold:boss.siegeCast.threshold,
   cost:boss.siegeCast.damage,errors:window.__errors.slice(-3)};
 });
 await snap('boss');
 const {start:a,wave:w,battle:b,hud:h,compact:c,rock:r,end:e}=result;
 result.ok=/v3\.(?:0[23456789]|1[0123456]|2[012])\b/.test(a.title)&&a.mode==='Monster'&&a.opening===60&&a.waves===23&&a.throwers===58&&
  w.at===600&&w.groups.filter(x=>x==='thrower').length===3&&result.map&&b.mapClosed&&b.live===2&&Math.abs(b.ratio-.6)<.01&&
  [h,c].every(o=>o.fit&&o.stage.includes('三面合围')&&o.text.includes('6500')&&o.text.includes('打断')&&o.warning.includes('主攻'))&&
  r.cut&&r.air===1&&r.hp===100000&&e.damage===6500&&e.seconds===4&&e.threshold===13230&&e.cost===12000&&!e.errors.length;
 return result;
}
