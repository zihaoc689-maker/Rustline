'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function gameplay(window,folder){
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 const run=(fn,...args)=>window.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
 const snap=async(file,wait=310)=>{
  const options={stayHidden:true,stayAwake:true};
  window.webContents.invalidate();
  await window.webContents.capturePage(undefined,options);
  await delay(wait);
  await run(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  await window.webContents.capturePage(undefined,options);
  await delay(110);
  const pic=await window.webContents.capturePage(undefined,options);
  if(pic.isEmpty())throw Error('Empty screenshot '+file);
  fs.writeFileSync(path.join(folder,file+'.png'),pic.toPNG());
  fs.writeFileSync(path.join(folder,file+'-view.png'),pic.resize({width:Math.min(1140,window.getContentSize()[0])}).toPNG());
 };
 await run(()=>{
  const $=s=>document.querySelector(s);
  window.test290={
   $,g:__game,r:__renderer,key:(code,up=false)=>document.body.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code,bubbles:true,cancelable:true})),
   click:s=>$(s).click(),
   field:(s,value)=>{const el=$(s);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));},
   check:()=>Array.from(document.querySelectorAll('dialog[open]')).map(d=>[d.id,d.clientHeight,d.scrollHeight,d.clientWidth,d.scrollWidth]),
   start:(mode,map,weather)=>{
    if(!$('#settings').open)$('#setup').click();
    $('[data-mode="'+mode+'"]').click();
    if(mode!=='Monster')$('#'+(mode==='ArmorConflict'?'armor-map':'map')).value=map;
    if(weather)test290.field('#weather',weather);
    $('#config-form').requestSubmit();
   },
  };
 });
 const report={};
 await snap('01-deploy',520);
 report.deploy=await run(()=>test290.check());
 window.setContentSize(960,580);
 await run(()=>{test290.click('[data-mode="Monster"]');test290.field('#weather','night');});
 await snap('02-compact');
 report.compact=await run(()=>test290.check());
 window.setContentSize(1280,720);
 await run(()=>{test290.click('[data-mode="ArmorConflict"]');test290.field('#left-faction','Europe');test290.field('#weather','dusk');});
 await snap('03-armor-setup');
 await run(()=>test290.click('#deploy-now'));
 await snap('04-armor',640);
 report.armor=await run(()=>{const {g,r,key}=test290;key('KeyQ');return {weather:g.weather,facility:g.state.facility?.name,cache:r.groundCache?.hits};});
 await snap('05-wheel',380);
 await run(()=>{
  const {g}=test290;
  const p={x:g.width*.5,z:g.depth*.55};
  g.state.support.points[0]=950;
  g.requestSupport(0,'a10',p);
 });
 report.wheel=await run(()=>{
  const {g,key,$}=test290;
  const open=!$('#command-wheel').hidden;
  key('Digit4');key('KeyQ',true);
  const pending=!$('#order-hint').hidden;
  const el=$('#battle'),rect=el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent('pointerdown',{clientX:rect.width/2,clientY:rect.top+rect.height/2,button:0,bubbles:true}));
  key('Tab');
  return {open,pending,count:g.fieldSupport.lastOrder?.count,kind:g.fieldSupport.lastOrder?.kind};
 });
 await snap('06-tactical',470);
 report.tactical=await run(()=>{
  const {g,$,key,click}=test290,open=$('#war-map').open;
  const map=$('#map-board'),r=map.getBoundingClientRect(),leader=g.player;
  click('[data-command="move"]');
  for(const button of [2,0]){
   const at={button,clientX:r.left+r.width*(leader.x+(button?0:450))/g.width,clientY:r.top+r.height*leader.z/g.depth,bubbles:true};
   map.dispatchEvent(new PointerEvent('pointerdown',{...at,buttons:button===2?2:1}));
   map.dispatchEvent(new PointerEvent('pointerup',at));
  }
  const result={open,count:g.fieldSupport.lastOrder?.count,kind:g.fieldSupport.lastOrder?.kind,cover:$('#support-map-live').textContent};
  key('Tab',true);result.released=!$('#war-map').open&&!!g.player;
  key('KeyB');const reserve=$('#reserve');reserve.value='500';reserve.dispatchEvent(new Event('input'));
  return result;
 });
 await snap('07-support');
 report.support=await run(()=>{
  const {$,key,g,click}=test290;
  const result={open:$('#support-menu').open,reserve:g.config.supportReserve,cards:$('#support-cards').children.length};
  key('KeyB');key('Escape');click('[data-pane="graphics"]');return result;
 });
 await snap('08-graphics');
 report.graphics=await run(()=>{
  const {$,key,r,field,click}=test290;
  field('#quality-fps','30');click('#quality-meter');click('[data-pane="sound"]');
  return {fps:r.graphics.fps,meter:r.graphics.meter,open:$('#pause-menu').open};
 });
 await snap('09-pause');
 await run(()=>{test290.click('#open-guide');test290.click('[data-guide="roles"]');});
 await snap('10-guide');
 await run(()=>{test290.click('#guide-menu [data-close]');test290.click('#resume-game');test290.key('Tab');test290.key('Tab',true);});
 report.spectate=await run(()=>!test290.g.player);
 await run(()=>{test290.start('Monster',9,'rain');});
 await snap('11-monster',600);
 await run(()=>{test290.g.state.growth.nextAt=0;});
 await snap('12-draft');
 report.growth=await run(()=>{
  const {$,g,key}=test290;
  const r={paused:g.state.paused,open:$('#growth-menu').open,choices:g.state.growth.offer?.length};
  key('Digit2');r.taken=g.state.growth.levels[0];r.resumed=!g.state.paused;return r;
 });
 report.render=await run(()=>{
  const {g,r}=test290,tower=g.state.signalTower;
  // Count CPU time submitting native Canvas frames, not monitor FPS.
  g.state.paused=true;
  r.camera.follow=r.camera.followPlayer=false;r.camera.x=tower.x;r.camera.z=tower.z;
  const crowd=g.units.filter(u=>u.hp>0&&u.state!=='ride');
  for(const [i,u] of crowd.entries()){
   u.x=tower.x+(i%16-7.5)*66;
   u.z=tower.z+(Math.floor(i/16)-4)*84;
  }
  const elapsed=[],time=g.time;
  for(let i=0;i<36;i++){
   const start=performance.now();r.draw(1/60);
   if(i>=6)elapsed.push(performance.now()-start);
  }
  elapsed.sort((a,b)=>a-b);
  return {actors:crowd.length,boxes:r.boxes.length,samples:elapsed.length,cacheHits:r.groundCache?.hits,engineTimeUnchanged:g.time===time,
   p50Ms:Number(elapsed[14].toFixed(2)),p95Ms:Number(elapsed[28].toFixed(2))};
 });
 await snap('15-rain-crowd',120);
 await run(()=>test290.start('Breakthrough',1,'clear'));
 await snap('13-breakthrough',650);
 report.battle=await run(()=>{
  const {g,r}=test290;
  return {mode:g.config.mode,weather:g.weather,cache:r.groundCache?.hits,errors:__errors.slice()};
 });
 report.supply=await run(()=>{
  const {g,key,$}=test290;
  const station=g.supplyStations.find(s=>s.team===g.player.team);
  Object.assign(g.player,{x:station.x,z:station.z});key('KeyF');
  return {open:$('#supply-menu').open,cards:$('#supply-weapons').children.length};
 });
 await snap('16-supply');
 await run(()=>{test290.key('KeyF');test290.g.finish(0,'对方已撤离战场');});
 await snap('17-result');
 await run(()=>{test290.click('#battle-report summary');});
 await snap('18-report');
 report.result=await run(()=>!test290.$('#result').hidden&&test290.$('#battle-report').open);
 await run(()=>{test290.click('#result-setup');test290.click('#open-training');});
 await snap('14-range');
 report.training=await run(()=>Boolean(__game.training&&__game.player?.kind==='tank'));
 report.preferences=await run(async()=>{
  const p=await window.desktop.readSettings();
  return {fps:p.graphics?.fps,meter:p.graphics?.meter,reserve:p.formations?.['ArmorConflict/Europe']?.supportReserve};
 });
 report.errors=await run(()=>__errors.slice());
 report.ok=report.deploy.length===1&&report.armor.weather==='dusk'&&!!report.armor.facility&&report.wheel.open&&report.wheel.pending&&report.wheel.kind==='hold'&&report.wheel.count>0
  &&report.tactical.open&&report.tactical.kind==='move'&&report.tactical.released&&report.support.open&&report.support.reserve===500
  &&report.graphics.fps===30&&report.graphics.meter&&report.growth.paused&&report.growth.choices===3&&report.growth.resumed&&!!report.growth.taken
  &&report.spectate&&report.training&&report.battle.cache>0&&report.result&&report.supply.open&&report.supply.cards>0&&!!report.tactical.cover
  &&report.preferences.fps===30&&report.preferences.meter&&report.preferences.reserve===500
  &&report.render.engineTimeUnchanged&&report.render.boxes>=80&&!report.errors.length;
 return report;
};
