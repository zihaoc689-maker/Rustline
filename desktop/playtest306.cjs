'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest304.cjs')(win,folder);
 const {photos,metrics}=await win.webContents.executeJavaScript('('+inspect.toString()+')()',true);
 for(const [name,url] of Object.entries(photos)){
  fs.writeFileSync(path.join(folder,'v306-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'));
 }
 report.scenery306=metrics;
 const d=report.radio303?.played?.find(p=>p.id==='eu-a10');
 report.ok=report.ok&&metrics.ok&&Math.abs(d?.seconds-2.04)<.05;
 return report;
};
module.exports.inspect=inspect;

async function inspect(){
 const {Game}=await import('./engine.js'),{Renderer}=await import('./renderer.js');
 const {graphicsSettings}=await import('./field-effects.js');
 const {tickScenery}=await import('./scene-state.js');
 const assets=window.__renderer.assets,photos={},metrics={};
 function surface(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  Object.defineProperties(el,{clientWidth:{value:w},clientHeight:{value:h}});return el;
 }
 const game=new Game({mode:'ArmorConflict',map:10,seed:306,leftFaction:'US',rightFaction:'Pacific',playerTeam:-1,weather:'clear',scene:{collapse:true}});
 const view=surface(1280,720),r=new Renderer(view,game,assets);
 await r.ready;r.graphics=graphicsSettings({adaptive:false});
 const o=game.covers.find(c=>c.kind==='castingShed');
 game.state.paused=true;
 const aim=(x,z,s)=>Object.assign(r.camera,{follow:false,followPlayer:false,x,z,zoom:s/(1280/1760)});
 const screen=surface(1248,1092),c=screen.getContext('2d');
 c.imageSmoothingEnabled=false;
 function frame(i,p,w,h){
  const x=Math.min(1280-w,Math.max(0,Math.round(p.x-w/2))),y=Math.min(720-h,Math.max(0,Math.round(p.y-h/2)));
  c.drawImage(view,x,y,w,h,i%2*624,Math.floor(i/2)*364,622,362);
 }
 aim(o.x,o.z-o.h*.68,.99);
 let i=0;
 for(const age of [-.01,.28,.53,.74,1.12,3.42]){
  game.state.time=5+age;
  if(i===1){game.state.time=5;game.damageCover(o,1e8,null,'bullet',{x:o.x-o.w*.34,z:o.z,h:o.h*.55});game.state.time=5+age;}
  tickScenery(game);r.draw();
  frame(i++,r.project(o.x,o.z,o.h*.53),622,362);
  if(i===3)metrics.falling=game.scene.collapses.length===1&&!game.covers.includes(o);
 }
 photos.collapse=screen.toDataURL();
 metrics.settled=game.scene.collapses.length===0&&game.scene.ruins.length===1;
 const x=game.width/2,z=game.depth/2;
 aim(x,z,.66);
 const zone={x,z,startedAt:10,endsAt:25,visualEndsAt:27,radius:500,team:0,kind:'pacific-smoke'};
 game.abramsSmokeZones.push(zone);
 const squad=game.units.filter(u=>u.team===0).slice(0,8);
 squad.forEach((u,j)=>Object.assign(u,{x:x-275+j*77,z:z+76*(j%3)-60}));
 i=0;
 for(const t of [10.16,10.58,12,16,26,27]){
  game.state.time=t;
  if(t===16)game.abramsSmokeZones.push({...zone,x:x+290,z:z-118});
  r.draw();frame(i++,r.project(x,z,41),836,486);
  if(t===12)metrics.plumes=r.abramsSmoke(zone);
  if(t===27)metrics.cleared=r.abramsSmoke(zone)===0;
 }
 photos.smoke=screen.toDataURL();
 metrics.ok=metrics.falling&&metrics.settled&&metrics.plumes===24&&metrics.cleared;
 return {photos,metrics};
}
