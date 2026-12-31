'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest297.cjs')(win,folder);
 report.breakthrough=await checkBreakthrough(win,folder);
 report.ok=report.ok&&report.breakthrough.ok;
 return report;
};
module.exports.checkBreakthrough=checkBreakthrough;
async function checkBreakthrough(win,folder){
 const run=(fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')',true);
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function snap(name){
  const opts={stayHidden:true,stayAwake:true};
  win.webContents.invalidate();await win.webContents.capturePage(undefined,opts);await wait(325);
  const pic=await win.webContents.capturePage(undefined,opts);
  if(pic.isEmpty())throw Error('Empty capture '+name);
  fs.writeFileSync(path.join(folder,'v298-'+name+'.png'),pic.toPNG());
 }
 async function until(ready){
  for(let i=0;i<35;i++){
   win.webContents.invalidate();await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
   await wait(78);
   if(await run(ready))return;
  }
 }
 const r={};
 win.setContentSize(1440,860);
 r.menu=await run(()=>{
  const $=s=>document.querySelector(s);
  const set=(s,value)=>{$(s).value=String(value);$(s).dispatchEvent(new Event('change',{bubbles:true}));};
  const key=(code,up=false)=>document.body.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code,bubbles:true,cancelable:true}));
  const setup=(team,id=1)=>{
   if(!$('#settings').open)$('#setup').click();
   $('[data-mode="Breakthrough"]').click();set('#player-team',team);set('#map',id);set('#left-faction','US');set('#right-faction','Russia');
   set('#weather','clear');set('#weapon','AK');
  };
  const deploy=()=>{
   $('#config-form').requestSubmit();
   const g=__game;g.state.paused=true;
   return g.state.breakthrough;
  };
  const camera=(p,zoom=1)=>{const a=__renderer;Object.assign(a.camera,{x:p.x,z:p.z,zoom,follow:false,followPlayer:false});a.draw(1/60);};
  window.probe298={$,set,key,setup,deploy,camera};
  setup(0);
  return {title:document.title,modes:[...document.querySelectorAll('[data-mode]')].map(e=>e.dataset.mode),
   maps:$('#map').options.length,roles:[...$('#player-team').options].map(e=>e.textContent),titleCard:$('#unit-title').textContent};
 });
 await snap('deployment');
 r.guide=await run(()=>{
  const {$}=probe298;$('#field-manual').click();$('[data-guide="breakthrough"]').click();
  const list=$('.breach-guide select'),name=$('#map').value;
  let valid=list?.options.length===8;
  const tips=new Set();
  if(valid)for(let i=1;i<=8;i++){
   probe298.set('.breach-guide select',i);
   tips.add($('.breach-guide p').textContent);
   valid=valid&&$('#map').value===name;
  }
  if(list)probe298.set('.breach-guide select',1);
  return valid&&tips.size===8&&$('#guide-menu').open&&$('#guide-text').textContent.includes('安放 3 秒');
 });
 await snap('guide');
 await run(()=>{probe298.$('#guide-menu [data-close]').click();probe298.deploy();});
 await until(()=>!document.querySelector('#breach-strip').hidden);
 r.attack=await run(()=>{
  const {$,key}=probe298,g=__game;
  const hud=!$('#breach-strip').hidden&&$('#breach-goals').textContent.includes('A1');
  const banner=$('#toast').getBoundingClientRect(),strip=$('#breach-strip').getBoundingClientRect();
  key('KeyB');key('KeyB',true);
  const list=[...document.querySelectorAll('#support-cards .support-card')];
  return {mode:g.config.mode,hud,overlap:banner.height>0&&banner.top<strip.bottom,deck:list.map(card=>card.dataset.kind),
   tankLocked:$('[data-support="tank"]')?.disabled,menu:$('#support-menu').open,points:g.state.support.points[0],
   initial:[0,1].map(team=>g.armorConflictInfantryCount(team)),reserves:g.state.reserves[0]};
 });
 await snap('support');
 r.command=await run(()=>{
  const {$,key,camera}=probe298,g=__game,b=g.state.breakthrough,p=b.active[0],u=g.player;
  $('[data-support="veterans"]').click();
  const called=g.armorConflictInfantryCount(0)===28&&g.units.slice(-4).every(a=>a.veteran.level===1);
  // Exclude combatants from the controlled interaction replay, retain terrain,
  // proximity checks, the real keyboard listener, simulation clock and HUD.
  g.units=[u];b.nextSupply=[Infinity,Infinity];b.nextAI=[Infinity,Infinity];
  Object.assign(u,{x:p.x-70,z:p.z+61});camera(p,1.25);g.state.paused=false;key('KeyF');
  return called;
 });
 await until(()=>__game.state.breakthrough.active[0].work>.65&&!document.querySelector('#breach-action').hidden);
 r.key=await run(()=>{
  const {key,$}=probe298,g=__game,p=g.state.breakthrough.active[0];
  const held=p.work>0&&p.work<3&&p.operator===g.playerId&&!$('#breach-action').hidden;
  g.state.paused=true;key('KeyF',true);return {held,work:p.work,time:g.time,id:g.playerId};
 });
 await snap('plant');
 await run(()=>{
  const {camera}=probe298,g=__game,b=g.state.breakthrough,p=b.active[0];
  g.state.paused=false;g.step(1/60,{});
  if(p.work!==0)throw Error('F release did not clear progress');
  for(let i=0;i<180;i++)g.step(1/60,{interact:true});
  g.state.paused=true;camera(p,1.25);
 });
 await until(()=>!!document.querySelector('#breach-goals .armed'));
 await snap('armed');
 r.fuse=await run(()=>{const {key,$}=probe298;
  return {armed:__game.state.breakthrough.active[0].status,label:$('#breach-goals').textContent,alarm:!!$('#breach-goals .armed')};
 });
 r.phase=await run(async()=>{
  const {camera}=probe298,g=__game,b=g.state.breakthrough;
  const {workBreach,advanceBreakthrough,checkBreachVictory}=await import(new URL('./breakthrough.js',location.href));
  const tick=dt=>{g.state.time+=dt;advanceBreakthrough(g,dt);checkBreachVictory(g);};
  const plant=p=>{
   Object.assign(g.player,{x:p.x-50,z:p.z+66,h:0});
   if(!workBreach(g,g.player))throw Error('Cannot plant at '+p.id);
   tick(3);
  };
  window.probe298.replay={tick,plant};
  plant(b.active[1]);tick(20);
  const transfer=b.unlockAt-g.time;
  tick(15);camera(b.active[0],1.06);
  return {line:b.line,transfer,reserves:g.state.reserves[0],goals:b.active.map(p=>p.id),remaining:b.endAt};
 });
 await until(()=>document.querySelector('#breach-goals').textContent.includes('B1'));
 await snap('line-b');
 r.final=await run(()=>{
  const {camera,replay:{tick,plant}}=probe298,g=__game,b=g.state.breakthrough;
  for(const p of b.active)plant(p);
  tick(20);tick(15);plant(b.active[0]);camera(b.active[0],1.03);
  return {line:b.line,targets:b.active.length,defenses:g.covers.filter(c=>c.type==='pk').length};
 });
 await until(()=>document.querySelector('#breach-goals').textContent.includes('指挥中心'));
 await snap('command');
 await run(()=>{probe298.replay.tick(20);});
 await until(()=>!!document.querySelector('#battle-report-content').textContent.includes('防线记录'));
 r.report=await run(()=>{
  const {$}=probe298;$('#battle-report summary').click();
  const b=$('#battle-report-content');
  return {winner:__game.state.winner,report:b.textContent.includes('防线记录')&&b.textContent.includes('指挥中心'),
   title:$('#result-title').textContent,goals:__game.state.breakthrough.cleared};
 });
 await snap('debrief');
 r.defense=await run(()=>{
  const {key,setup,deploy,$,camera}=probe298;setup(1,4);
  const b=deploy(),g=__game,p=b.active[1],u=g.player;
  key('KeyB');key('KeyB',true);
  const deck=[...document.querySelectorAll('#support-cards .support-card')].map(c=>c.dataset.kind);
  key('Escape');key('Escape',true);
  g.units=[u];Object.assign(u,{x:p.x+24,z:p.z+60});
  b.nextAI=[Infinity,Infinity];b.nextSupply=[Infinity,Infinity];
  p.status='armed';p.alarmAt=0;p.fuseAt=g.time+20;
  g.state.paused=false;
  for(let i=0;i<240;i++)g.step(1/60,{interact:true});
  g.state.paused=true;camera(p,1.1);
  return {team:u.team,deck,state:p.status,defuses:b.disarmed,xp:u.veteran.xp,level:u.veteran.level};
 });
 await snap('defuse');
 win.setContentSize(1024,640);
 await run(()=>{const {setup,deploy,camera}=probe298;setup(-1,8);const b=deploy();camera(b.active[0],.86);});
 await until(()=>document.querySelector('#objective').textContent.includes('观战'));
 r.observer=await run(()=>{
  const {$}=probe298,g=__game,s=$('#breach-strip').getBoundingClientRect();
  return {team:g.config.playerTeam,disabled:$('#support-open').disabled,fit:s.left>=0&&s.right<=innerWidth,
   camera:__renderer.camera.x,stamp:$('#objective').textContent,errors:__errors.slice()};
 });
 await snap('observer');
 const {menu:m,attack:a,fuse:f,phase:p,final:c,report:d,defense:e,observer:o}=r;
 r.ok=/v(?:2\.9[89]|3\.(?:0[0123456789]|1[0123456]|2[012]))\b/.test(m.title)&&m.modes.join()==='Breakthrough,ArmorConflict,Monster'&&m.maps===8&&m.roles.length===3&&
  m.titleCard.includes('突击分队')&&r.guide&&a.mode==='Breakthrough'&&a.hud&&!a.overlap&&a.menu&&a.tankLocked&&
  a.initial.join()==='24,24'&&a.reserves===150&&a.deck.join()==='screen,aid,mortar,veterans,drone,paradrop,assault,armor,tank'&&
  r.command&&r.key.held&&f.armed==='armed'&&f.alarm&&p.line===1&&Math.abs(p.transfer-15)<1e-8&&p.reserves===196&&p.remaining===600&&
  p.goals.join()==='B1,B2'&&c.line===2&&c.targets===1&&c.defenses===2&&d.winner===0&&d.report&&d.goals===5&&
  e.team===1&&e.deck.length===8&&!e.deck.includes('tank')&&e.state==='open'&&e.defuses===1&&e.xp===16&&e.level===1&&
  o.team===-1&&o.disabled&&o.fit&&o.stamp.includes('观战')&&!o.errors.length;
 return r;
}
