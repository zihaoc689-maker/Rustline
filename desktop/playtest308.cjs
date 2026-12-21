'use strict';
const fs=require('node:fs'),path=require('node:path');

module.exports=async function verify(win,folder){
 const report=await require('./playtest307.cjs')(win,folder);
 const {ok}=await exercise(win,folder,report);
 report.ok=report.ok&&ok;
 return report;
};
module.exports.exercise=exercise;

async function exercise(win,folder,report={}){
 const run=(fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')',true);
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const snap=async name=>{
  const options={stayHidden:true,stayAwake:true};
  win.webContents.invalidate();
  await win.webContents.capturePage(undefined,options);
  await pause(230);
  const frame=await win.webContents.capturePage(undefined,options);
  fs.writeFileSync(path.join(folder,'v308-'+name+'.png'),frame.toPNG());
 };
 win.setContentSize(1280,800);
 await run(async()=>{
  const {$,click,field,start}=test290;
  if(!$('#settings').open)click('#setup');
  click('[data-mode="ArmorConflict"]');
  field('#player-team','0');field('#left-faction','Russia');field('#right-faction','Europe');
  start('ArmorConflict',10,'clear');
  const g=window.__game;
  g.state.paused=true;
  const {updateArmorBattle}=await import('./operations.js');
  for(const u of g.units)if(u.team===1&&u.kind==='human'&&!u.garrisonRole)u.x=g.width*.5;
  window.test308Advance=dt=>{
   g.state.paused=false;
   updateArmorBattle(g,dt);
   g.state.paused=true;
  };
  window.test308Advance(9);
 });
 const hud=()=>run(()=>{
  const {$}=test290,bar=$('#frontline-status'),score=bar.parentElement,box=score.getBoundingClientRect();
  return {active:__game.state.frontline?.active,text:bar.textContent,shown:!bar.hidden,tone:bar.dataset.tone,objective:$('#objective').textContent,
   fits:box.left>=0&&box.right<=innerWidth&&bar.scrollWidth<=bar.clientWidth+1&&box.bottom<$('#toast').getBoundingClientRect().top+2};
 });
 await snap('warning');
 const warning=await hud();
 await run(()=>test308Advance(14));
 await snap('lock');
 const locked=await hud();
 win.setContentSize(960,580);
 await snap('compact');
 const compact=await hud();
 const support=await run(()=>{
  const {$,key}=test290;
  __game.state.paused=false;
  key('KeyB');key('KeyB',true);
  const menu=$('#support-menu');
  return {open:menu.open,noteVisible:$('#support-bank-note').offsetWidth>0,info:$('#support-bank-note').textContent,rates:$('#support-reward-note').textContent,
   fits:menu.scrollWidth<=menu.clientWidth+1,bonus:__game.state.support.earned[1]};
 });
 await snap('support');
 await run(()=>{
  const {key}=test290;
  key('Escape');key('Escape',true);
  for(const u of __game.units)if(!u.team&&u.kind==='human'&&!u.garrisonRole)u.x=1300;
  test308Advance(1);
 });
 await snap('lifting');
 const lifting=await hud();
 await run(()=>{test308Advance(2);delete window.test308Advance;});
 await snap('cleared');
 const cleared=await hud();
 const ok=warning.shown&&warning.text.includes('9 秒')&&warning.fits&&locked.shown&&locked.tone==='risk'&&
  locked.text.includes('积分减半')&&locked.text.includes('再派 6 人')&&locked.objective.includes('维修厂')&&locked.fits&&compact.fits&&compact.shown&&
  support.open&&support.noteVisible&&support.fits&&support.info.includes('封锁')&&support.rates.includes('5／10')&&support.bonus===50&&
  lifting.tone==='lift'&&lifting.text.includes('2 秒')&&!cleared.shown;
 return report.frontline308={warning,locked,compact,support,lifting,cleared,ok};
}
