'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest298.cjs')(win,folder);
 const {photos,visual}=await win.webContents.executeJavaScript('('+inspectScenery.toString()+')()',true);
 for(const [name,url] of Object.entries(photos)){
  fs.writeFileSync(path.join(folder,'v299-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'));
 }
 report.visual299=visual;
 report.ok=report.ok&&visual.ok;
 return report;
};
async function inspectScenery(){
 const load=file=>import(new URL('./'+file+'.js',location.href).href);
 const {Game}=await load('engine'),{Renderer}=await load('renderer'),{graphicsSettings}=await load('field-effects');
 const {drawArchitecture}=await load('scene-architecture'),{isPit}=await load('scene-plan');
 const {updateSceneClock}=await load('scene-state'),{skyFrame}=await load('scene-weather');
 const {beginBattleLights,drawBattleLights}=await load('battle-lighting');
 const {drawReferenceAircraft}=await load('reference-aircraft-art'),{drawClimate}=await load('field-art');
 const assets=window.__renderer.assets,photos={},graphics=graphicsSettings({adaptive:false});
 function surface(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  Object.defineProperties(el,{clientWidth:{value:w},clientHeight:{value:h}});return el;
 }
 const types=new Set(),errors=[],weather=[],jets={};
 let maps=0,checked=0,minInk=1,minPad=Infinity;
 const field=surface(1344,990),board=field.getContext('2d');
 board.imageSmoothingEnabled=false;
 const visits=['ticketBooth','marketBlock','ruinedBuilding','quarantineFilter','castingShed','canalLockhouse'];
 for(let id=1;id<=12;id++){
  const g=new Game({mode:id===9?'Monster':id>=10?'ArmorConflict':'Breakthrough',map:id,seed:291,
   leftFaction:'US',rightFaction:'Russia',playerTeam:-1,weather:'clear',scene:{variableWeather:true}});
  const screen=surface(1344,756),r=new Renderer(screen,g,assets);
  await r.ready;r.graphics={...graphics};g.state.paused=true;
  const look=(o,k)=>{
   Object.assign(r.camera,{follow:false,followPlayer:false,x:o.x,z:o.z-(o.h*.45-18/k)/.68,zoom:k/(1344/1760)});
   r.draw();
  };
  maps++;
  const local=new Set();
  for(const o of g.covers){
   if(!o.terrainSolid||isPit(o)||local.has(o.kind))continue;
   local.add(o.kind);types.add(o.kind);checked++;
   const slot=visits.indexOf(o.kind);
   if(slot>=0){
    look(o,Math.min(1.19,510/o.w,250/(o.d*.68+o.h)));
    const p=r.project(o.x,o.z,o.h*.45);
    board.drawImage(screen,Math.round(p.x)-334,Math.round(p.y)-163,668,326,(slot%2)*672,Math.floor(slot/2)*330,668,326);
   }
   const shape=drawArchitecture(r,o),data=r.facades?.get(o);
   if(!data||shape?.footprint?.length!==4){errors.push(o.kind+' missing');continue;}
   const {width:w,height:h,canvas}=data;
   // 3.02 freezes finished facades as ImageBitmaps. Read them back at 1:1
   // without touching the renderer's cache or changing the ink thresholds.
   const context=canvas.getContext?.('2d')??surface(w,h).getContext('2d');
   if(context.canvas!==canvas)context.drawImage(canvas,0,0);
   const pixels=context.getImageData(0,0,w,h).data;
   let ink=0,opaque=0,pad=Math.max(w,h);
   for(let n=0;n<pixels.length;n+=4){
    if(pixels[n+3]<128)continue;
    const x=n/4%w,y=Math.floor(n/4/w);
    pad=Math.min(pad,x,y,w-1-x,h-1-y);
    opaque++;if(pixels[n]<35&&pixels[n+1]<43&&pixels[n+2]<48)ink++;
   }
   minPad=Math.min(minPad,pad);minInk=Math.min(minInk,ink/opaque);
   if(!opaque||ink<100||ink/opaque<.02||pad===0)errors.push({id,kind:o.kind,ink,opaque,pad});
   drawArchitecture(r,o);if(data!==r.facades.get(o))errors.push(o.kind+' cache missed');
   const wear=o.weathering;o.weathering=.93;drawArchitecture(r,o);
   if(r.facades.get(o)===data||r.facades.get(o).stage!==3)errors.push(o.kind+' damage');
   o.weathering=wear;
  }
  if(id===10){
   g.scene.weatherIndex=2;
   const o=g.covers.find(c=>c.kind==='castingShed');
   for(const time of [180,189,198]){
    g.state.time=time;updateSceneClock(g);look(o,.86);
    const fog=skyFrame(g).fog;
    weather.push([time,fog,g.sightLimit===Infinity?'clear':Math.round(g.sightLimit)]);
    photos['fog-'+time]=screen.toDataURL();
   }
  }
 }
 photos.buildings=field.toDataURL();
 const flight=surface(1330,980),c=flight.getContext('2d');
 for(const [i,model] of ['a10','su25','f4e','su34','typhoon','rafale'].entries()){
  const w=662,h=324,k=.92,t=surface(w,h),ctx=t.getContext('2d'),dir=i%2?-1:1;
  const game={time:.09,weather:'night',state:{},supplyStations:[]};
  const project=(x,z,y=0)=>({x:w/2-15*dir+x*k,y:h/2-4-y*k,scale:k});
  const r={ctx,width:w,height:h,scale:k,game,project,assets,graphics:{...graphics},pixelStep:1,camera:{x:0,z:0},
   rect:Renderer.prototype.rect,line:Renderer.prototype.line,snap:Math.round};
  const plane={team:i%2,x:0,z:0,h:0,direction:dir,index:0,visible:true,pitch:i===3?.06:i===4?-.13:0,enginePower:1};
  const paint=brightness=>{
   ctx.imageSmoothingEnabled=false;ctx.fillStyle='#486469';ctx.fillRect(0,0,w,h);
   r.graphics.wingLight=r.graphics.exhaustLight=brightness;beginBattleLights(r);
   const stats=drawReferenceAircraft(r,plane,model);drawClimate(r);drawBattleLights(r);
   return {stats,pixels:ctx.getImageData(0,0,w,h).data};
  };
  const off=paint(0),on=paint(100),{blueFlames,wingLightAnchors,exhaustAnchors}=on.stats;
  function energy(pt,channel,radius){
   let total=0;
   for(let y=Math.floor(pt.y)-radius;y<pt.y+radius;y++)for(let x=Math.floor(pt.x)-radius;x<pt.x+radius;x++){
    const n=4*(y*w+x)+channel;total+=Math.max(0,on.pixels[n]-off.pixels[n]);
   }
   return total;
  }
  const lamps=wingLightAnchors.map(p=>energy(p,0,7));
  const flames=exhaustAnchors.map(p=>energy({x:p.x-29*dir,y:p.y},2,7));
  jets[model]={lamps,flames,blueFlames};
  const expected=({su34:2,f4e:2,typhoon:1,rafale:1})[model]||0;
  if(lamps.length!==2||lamps.some(v=>!(v>500))||blueFlames!==expected||flames.filter(v=>v>500).length!==expected)errors.push(model);
  c.drawImage(t,i%2*666,Math.floor(i/2)*328);
 }
 photos.aircraft=flight.toDataURL();
 const visual={maps,types:[...types],checked,minInk,minPad,weather,jets,errors:[...errors,...window.__errors]};
 visual.ok=maps===12&&types.size>=19&&visits.every(key=>types.has(key))&&!visual.errors.length&&
  JSON.stringify(weather)===JSON.stringify([[180,0,'clear'],[189,.5,1900],[198,1,950]]);
 return {visual,photos};
}
