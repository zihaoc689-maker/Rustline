'use strict';

const fs=require('node:fs'),path=require('node:path');
module.exports=async function verifyLogisticsAndSignals(win,folder){
 const report=await require('./playtest292.cjs')(win,folder);
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const run=(fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')',true);
 const opt={stayHidden:true,stayAwake:true};
 const paint=async()=>{
  win.webContents.invalidate();
  await win.webContents.capturePage(undefined,opt);
  await wait(140);
 };
 const snap=async name=>{
  await paint();await paint();
  const img=await win.webContents.capturePage(undefined,opt);
  if(img.isEmpty())throw Error('Empty image '+name);
  fs.writeFileSync(path.join(folder,name+'.png'),img.toPNG());
  fs.writeFileSync(path.join(folder,name+'-view.png'),img.resize({width:Math.min(1140,win.getContentSize()[0])}).toPNG());
 };
 const round=async expected=>{
  let info;
  for(let i=0;i<12;i++){
   await paint();
   info=await run(()=>{
    const cue=__audio.matchCue;
    return {playing:cue?.name,duration:cue?.source.buffer.duration,loaded:__audio.buffers.size,
     level:__music._cueGain,slider:__music.volume,outcome:test290.$('#result').hidden?null:test290.$('#result').dataset.outcome};
   });
   if(info.playing===expected&&(expected==='menu'||info.outcome===expected)&&info.level<.5)break;
  }
  return info;
 };
 const logistics=report.logistics={},signals=report.signals={};
 win.setContentSize(1280,800);
 await run(()=>{
  const {start,key,$}=test290;
  start('ArmorConflict',10,'clear');
  key('KeyL');
  test290.size=()=>{
   const menu=$('#support-menu');
   return menu.open&&menu.scrollWidth<=menu.clientWidth+1&&menu.scrollHeight<=menu.clientHeight+1&&
    Array.from(menu.querySelectorAll('.lg-call,.lg-price,.lg-about,.lg-auto')).every(node=>node.scrollWidth<=node.clientWidth+1);
  };
 });
 signals.opening=await round('menu');
 logistics.lock=await run(()=>{
  const {g,$,key,click,size}=test290;
  const all=[...document.querySelectorAll('.lg-call')];
  const locked=all.length===5&&all.every(b=>b.disabled)&&g.state.paused&&size();
  const reserve=(id,value)=>{
   const field=$(id);field.value=String(value);field.dispatchEvent(new Event('input',{bubbles:true}));
  };
  const defaultReserve=$('#logistics-reserve').value==='5000'&&$('#support-reserve-control').hidden;
  reserve('#logistics-reserve',4150);
  const toggle='[data-auto-logistics=rush]';
  click(toggle);
  const off=!$(toggle).checked&&!g.state.logistics.accounts[0].auto.rush;
  key('KeyB');
  const switched=$('#support-menu').dataset.desk==='support'&&!$('#support-cards').hidden&&g.state.paused;
  // The first deployment in playtest290 saved 500 for this commander.
  const independent=$('#logistics-reserve-control').hidden&&!$('#support-reserve-control').hidden&&$('#reserve').value==='500';
  reserve('#reserve',850);
  click('#tab-logistics');
  const retained=!$(toggle).checked&&$('#logistics-reserve').value==='4150'&&g.config.supportReserve===850;
  key('Escape');
  return {locked,defaultReserve,off,switched,independent,retained,resumed:!g.state.paused};
 });
 logistics.actions=await run(()=>{
  const {g,$,click,key}=test290;
  const a=g.state.logistics.accounts[0],s=g.state.support;
  g.state.time=307;s.points[0]=12800;s.earned[0]=17160;s.spent[0]=4360;
  Object.assign(s.readyAt[0],{a10:342,armor:332,steelFlood:465});
  for(const u of g.units.filter(u=>u.team===0&&u.kind==='human').slice(0,6))u.hp=u.maxHp*.3;
  const sites=g.covers.filter(c=>c.team===0&&c.rearDefense&&c.type==='sandbag'&&c.z<g.depth/3).slice(0,6);
  for(const c of sites)g.damageCover(c,2*c.maxHp,{team:1});
  key('KeyL');
  const opt=$('[data-order=rush] select');
  opt.value='armor';opt.dispatchEvent(new Event('change',{bubbles:true}));
  key('KeyB');key('KeyL');
  const aim=$('[data-order=rush] select').value==='armor'&&$('[data-order=rush] .lg-status').textContent.includes('10 秒');
  click('[data-logistics=rush]');
  const haste=s.readyAt[0].armor===317&&s.readyAt[0].a10===342&&s.readyAt[0].steelFlood===465;
  const paidOnce=$('[data-logistics=rush]').disabled&&a.spent===1500;
  click('[data-logistics=rebuild]');click('[data-logistics=care]');click('[data-logistics=repair]');click('[data-logistics=convoy]');
  return {aim,haste,paidOnce,restored:sites.length===6&&sites.every(c=>g.covers.some(v=>c.id===v.id)),
   paid:a.spent===6000&&s.spent[0]===10360&&s.points[0]===6800&&$('#support-balance').textContent==='6800',
   buff:a.repairUntil===322&&a.careUntil===312&&g.vehicles.some(v=>v.expedited),
   saved:g.config.automaticLogistics?.rush===false,
   paused:g.time===307&&g.state.paused};
 });
 await snap('25-orders');
 logistics.returned=await run(()=>{
  const {g,$,key}=test290;
  key('KeyB');const credit=$('#support-balance').textContent;
  key('KeyB');
  const ok=!g.state.paused&&credit==='6800'&&!$('#support-menu').open;
  g.finish(0);
  return ok;
 });
 signals.win=await round('victory');
 logistics.report=await run(()=>{
  const {click,$}=test290;
  click('#battle-report summary');
  const text=$('#battle-report-content').textContent;
  return text.includes('战地后勤')&&text.includes('6,000')&&text.includes('紧急补员');
 });
 await snap('26-logistics-review');
 await run(()=>test290.click('#again'));
 signals.restart=await round('menu');
 logistics.fresh=await run(()=>{
  const {g}=test290,a=g.state.logistics.accounts[0];
  const fresh=a.spent===0&&a.auto.rush===false&&!Object.keys(a.readyAt).length;
  g.finish(1);return fresh;
 });
 signals.loss=await round('defeat');
 await snap('27-loss');
 await run(()=>{test290.click('#again');test290.g.finish('draw');});
 signals.neutral=await round('ceasefire');
 logistics.monster=await run(()=>{
  const {g,start,key,$}=test290;
  start('Monster',9,'clear');
  const a=g.state.logistics.accounts.find(a=>a.owner===g.config.playerFaction);
  g.state.time=521;g.state.growth.nextAt=Infinity;
  g.state.support.points[a.slot]=7740;g.state.support.earned[a.slot]=7740;
  g.state.support.readyAt[a.slot].incendiary=551;
  g.state.signalTower.hp*=.68;
  for(const u of g.units.filter(u=>u.ownerFaction===a.owner).slice(0,5))u.hp=u.maxHp*.54;
  const bags=g.covers.filter(c=>c.towerBarricade&&c.z<g.state.signalTower.z).slice(0,4);
  for(const b of bags)g.damageCover(b,b.maxHp*2,{team:1});
  key('KeyL');
  return document.querySelectorAll('.lg-call').length===6&&!$('[data-logistics=tower]').disabled&&$('#support-menu').open;
 });
 await snap('28-field-logistics');
 logistics.full=await run(()=>test290.size());
 win.setContentSize(960,580);await snap('29-logistics-compact');
 logistics.small=await run(()=>{
  const {click,g,$,size}=test290;
  const ok=size();const before=g.state.signalTower.hp;
  click('[data-logistics=tower]');
  return ok&&$('[data-logistics=tower]').disabled&&g.state.logistics.towerRemaining===1&&g.state.signalTower.hp>before;
 });
 // The switch above belongs to the European commander in Armor Conflict.
 // Opening the tower defence screen must preserve it without applying it to the new mode.
 logistics.preferences=await run(async()=>{
  const prefs=await window.desktop.readSettings();
  const profile=prefs.formations?.['ArmorConflict/Europe'];
  return profile?.automaticLogistics?.rush===false&&profile.supportReserve===850&&profile.logisticsReserve===4150&&
   prefs.matchConfig?.mode==='Monster'&&prefs.matchConfig?.automaticLogistics?.rush!==false;
 });
 logistics.noErrors=await run(()=>!__errors.length&&/v(?:2\.9[3456789]|3\.(?:0[0123456789]|1[0123456]|2[012]))\b/.test(document.title));
 const matches=[['opening','menu'],['win','victory'],['restart','menu'],['loss','defeat'],['neutral','ceasefire']];
 report.ok=!!report.ok&&Object.values(logistics).every(v=>v===true||v&&typeof v==='object'&&Object.values(v).every(Boolean))&&
  matches.every(([k,name])=>signals[k].playing===name&&signals[k].duration>2&&signals[k].level<.5&&signals[k].loaded>=54&&
   (name==='menu'?!signals[k].outcome:signals[k].outcome===name));
 return report;
};
