'use strict';
module.exports=async function checkRelease(win,folder){
 const updater=await win.webContents.executeJavaScript('(async()=>{'+
  'const btn=document.querySelector("#check-updates"),panel=document.querySelector("#release-panel");'+
  'const info=await desktop.updates("info");btn.click();'+
  'const ok=info.current==="v3.08"&&info.smoke&&!btn.hidden&&panel.open&&panel.textContent.includes(info.current);'+
  'document.querySelector("#release-close").click();return {ok:ok&&!panel.open,current:info.current}})()',true);
 const report=await require('./playtest303.cjs')(win,folder);
 report.updater304=updater;
 report.ok=report.ok&&updater.ok;
 return report;
};