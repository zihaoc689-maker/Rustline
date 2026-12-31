'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function battleLighting(win,folder){
 const report=await require('./playtest294.cjs')(win,folder);
 const {results,captures}=await win.webContents.executeJavaScript('('+inspectLights.toString()+')()');
 for(const [name,png] of Object.entries(captures)){
  fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
 }
 report.battleLighting=results;
 report.ok=report.ok&&results.valid;
 return report;
};

async function inspectLights(){
 const from=name=>import(new URL('./'+name+'.js',location.href).href);
 const {Game}=await from('engine'),{Renderer}=await from('renderer'),{graphicsSettings}=await from('field-effects');
 const {createArmoredSupport}=await from('tactical-support'),{sightOpacity}=await from('field-art');
 const {beginBattleLights,drawBattleLights,tracerLight,fireLight,maskBattleLights}=await from('battle-lighting');
 const captures={},results={weather:{},sight:[],composites:[]};
 const g=new Game({mode:'ArmorConflict',map:10,seed:295,playerTeam:-1,weather:'night',leftFaction:'Pacific',rightFaction:'Europe'});
 Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],playerId:null,effects:[],supplyStations:[]});g.state.time=16;
 const c=document.createElement('canvas'),r=new Renderer(c,g,__renderer.assets);await r.ready;
 const x=g.width*.5,z=g.depth*.5;
 r.width=c.width=1440;r.height=c.height=850;r.pixelStep=1;r.ctx.imageSmoothingEnabled=false;
 r.camera={x,z,zoom:1,follow:false};r.graphics=graphicsSettings({scene:2,effects:2,weather:2});
 const sky=w=>{g.weather=w;Object.assign(g.scene,{darkness:w==='night'?1:0,sunset:w==='dusk'?1:0,sun:w,lastWeather:w,changedAt:-30});};
 for(const [i,f] of ['us','ru','eu','wp'].entries()){
  const lane=z-525+i*354;
  const a=g.spawnUnit(0,{kind:'tank',x:x-568,z:lane,supportFaction:f,targetX:x,targetZ:lane});
  const b=createArmoredSupport(g,1,x+544,lane,f);
  Object.assign(b,{x:x+544,z:lane,direction:-1,facing:-1});g.supports.push(b);
  for(const v of [a,b])for(const gun of [v.cannon,v.remote,v.coax,...(v.autocannons||[])])if(gun){
   Object.assign(gun,{x:v.x,z:v.z,facing:v.direction,aimX:x,aimZ:lane});
  }
 }
 for(const key of ['night','fog','sand','rain','dusk','clouds','clear']){
  sky(key);r.draw(0);
  results.weather[key]=r.lights.lampCount;
  if(key==='night')captures['32-night-convoy']=c.toDataURL();
 }
 sky('night');
 const enemy=g.units.find(u=>u.kind==='tank');
 Object.assign(enemy,{team:1,direction:-1,x:x+80,z,burning:{remaining:2}});
 Object.assign(g,{units:[enemy],supports:[],vehicles:[],sightLimit:485});g.config.playerTeam=0;
 const ally=g.spawnUnit(0,{x:x-950,z,weapon:'AK'});
 for(const [time,offset,expect] of [[0,-950,0],[.2,-324,0],[.35,-324,.5],[.5,-324,1],[.71,-950,1],[.92,-950,.5],[1.14,-950,0]]){
  g.state.time=time;ally.x=x+offset;r.draw(0);
  results.sight.push({time,expect,opacity:sightOpacity(g,enemy),lamps:r.lights.lampCount,heat:r.lights.heatCount});
 }
 g.config.playerTeam=-1;
 g.incendiaryZones=[{id:411,x:x-250,z:z+280,radius:180,age:2.4,life:5}];
 g.vehicles=[{id:236,x:x-604,z:z-238,state:'arriving',team:0,trackDistance:30,cargo:[]}];
 for(let j=0;j<8;j++){
  const xx=x-350+j*81,zz=z-229+j*26;
  g.bullets.push({x:xx,z:zz,h:52,dx:1,dz:.03,weapon:j%4?'AK':'AbramsCannon',originX:xx-330,originZ:zz-9.9,
   startH:52,distance:330,aimDistance:520,visual:j%4?'bullet':'cannon',trail:[]});
 }
 r.draw(1/60);
 results.contact={lamps:r.lights.lampCount,heat:r.lights.heatCount,traces:r.lights.traceCount};
 captures['33-night-contact']=c.toDataURL();
 // Inspect actual emitted light on a black background, separate from the base artwork.
 const panel=document.createElement('canvas'),ctx=panel.getContext('2d',{willReadFrequently:true});
 const probe={ctx,width:panel.width=384,height:panel.height=180,game:g,graphics:{effects:2,motion:false}};
 const intensity=(x,y,w,h)=>{
  const data=ctx.getImageData(x,y,w,h).data;let sum=0;
  for(let i=0;i<data.length;i+=4)sum+=data[i]+data[i+1]+data[i+2];
  return sum;
 };
 function sample(weather,quality,mask,empty=false){
  sky(weather);probe.graphics.effects=quality;beginBattleLights(probe);
  ctx.fillStyle='black';ctx.fillRect(0,0,panel.width,panel.height);ctx.imageSmoothingEnabled=false;
  if(!empty){
   fireLight(probe,{x:88,y:90},25,1);
   if(mask)maskBattleLights(probe,c=>c.fillRect(0,0,110,180));
   tracerLight(probe,{x:220,y:128},{x:330,y:46},3,1);
  }
  drawBattleLights(probe);
  const res={weather,quality,mask,fire:intensity(0,0,105,180),tracer:intensity(195,0,180,180),
   restored:ctx.globalCompositeOperation==='source-over'&&ctx.globalAlpha===1&&!ctx.imageSmoothingEnabled};
  results.composites.push(res);return res;
 }
 const day=sample('clear',2,false),night=sample('night',2,false),mask=sample('night',2,true),low=sample('night',0,false),empty=sample('night',2,false,true);
 results.valid=/v(?:2\.9[56789]|3\.(?:0[0123456789]|1[0123456]|2[012]))\b/.test(document.title)&&!__errors.length&&
  Object.entries(results.weather).every(([w,n])=>n===(['clouds','clear'].includes(w)?0:8))&&
  results.sight.every(p=>Math.abs(p.expect-p.opacity)<1e-5&&p.lamps===Number(p.expect>0)&&(p.heat>0)===(p.expect>0))&&
  results.contact.lamps===2&&results.contact.heat>10&&results.contact.traces===8&&
  night.fire>day.fire*1.5&&night.tracer>day.tracer*1.5&&day.fire>0&&day.tracer>0&&mask.fire===0&&
  low.fire>0&&low.tracer>0&&empty.fire===0&&empty.tracer===0&&results.composites.every(v=>v.restored);
 return {results,captures};
}
