'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function lightControls(win,folder){
 const report=await require('./playtest295.cjs')(win,folder);
 const {results,captures}=await win.webContents.executeJavaScript('('+inspectLightControls.toString()+')()');
 for(const [name,png]of Object.entries(captures))
  fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
 report.lightControls=results;
 report.ok=report.ok&&results.valid;
 return report;
};

async function inspectLightControls(){
 const $=s=>document.querySelector(s),menu=$('#pause-menu');
 const {LIGHT_DEFAULTS}=await import(new URL('./light-settings.js',location.href).href);
 const {beginBattleLights,drawBattleLights}=await import(new URL('./battle-lighting.js',location.href).href);
 const {drawA10CannonImpact}=await import(new URL('./aircraft-art.js',location.href).href);
 const {drawZblDragonImpact,drawArmorRicochet}=await import(new URL('./vehicle-art.js',location.href).href);
 const r=__renderer,graphics=r.graphics,before={...graphics},captures={};
 const results={brightness:{},emission:{},independent:true,readout:true};
 // The previous playtest leaves the logistics panel open in a running match.
 if($('#support-menu').open)test290.key('Escape');
 if(!menu.open)$('#pause').click();
 $('[data-pane="graphics"]').click();$('#graphics-lights').click();
 const sliders=Array.from(document.querySelectorAll('#lights-pane input[data-light]'));
 results.open=menu.open&&!$('#lights-pane').hidden&&$('#graphics-pane').hidden&&sliders.length===Object.keys(LIGHT_DEFAULTS).length&&sliders.some(s=>s.dataset.light==='wingLight');
 results.fits=menu.scrollWidth<=menu.clientWidth+1&&sliders.every(i=>i.clientWidth>40);
 const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
 const preview=$('#light-preview'),ctx=preview.getContext('2d');
 const energy=(c,x=0,y=0,w=c.canvas.width,h=c.canvas.height)=>{
  const pixels=c.getImageData(x,y,w,h).data;
  let sum=0;for(let i=0;i<pixels.length;i+=4)sum+=pixels[i]+pixels[i+1]+pixels[i+2];return sum;
 };
 const field=(el,v,commit=false)=>{
  el.value=String(v);
  el.dispatchEvent(new Event('input',{bubbles:true}));
  if(commit)el.dispatchEvent(new Event('change',{bubbles:true}));
 };
 const sheet=document.createElement('canvas');sheet.width=preview.width*3;sheet.height=preview.height*4;
 const painter=sheet.getContext('2d');
 for(const slider of sliders){
  const key=slider.dataset.light,saved=graphics[key],values=results.brightness[key]=[];
  const row=['gunSpark','shellSpark','a10Spark','dragonSpark'].indexOf(key);
  for(const [index,level] of [0,100,200].entries()){
   const previous={...graphics};field(slider,level);
   results.independent&&=Object.keys(previous).every(k=>graphics[k]===(k===key?level:previous[k]));
   results.readout&&=slider.parentNode.querySelector('output').value===level+'%'&&slider.parentNode.classList.contains('selected');
   values.push(energy(ctx));
   if(row>=0)painter.drawImage(preview,index*preview.width,row*preview.height);
  }
  field(slider,saved);
 }
 captures['34-weapon-impacts']=sheet.toDataURL();
 const saved=async expected=>{
  for(let i=0;i<35;i++){
   const data=await desktop.readSettings();
   if(Object.entries(expected).every(([key,val])=>data.graphics?.[key]===val))return true;
   await wait(35);
  }
  return false;
 };
 const mixed={gunSpark:0,a10Spark:186,shellTracer:135,dragonSpark:127,nuclearLight:33,fixtureLight:12};
 for(const [key,val]of Object.entries(mixed))field($('#light-'+key),val,true);
 results.persist=await saved(mixed);
 $('[data-pane="sound"]').click();$('[data-pane="lights"]').click();
 results.retained=Object.entries(mixed).every(([key,val])=>$('#light-'+key).valueAsNumber===val);
 $('#lights-default').click();
 const other=Object.keys(before).filter(k=>!(k in LIGHT_DEFAULTS));
 results.reset=other.every(k=>graphics[k]===before[k])&&sliders.every(el=>el.value==='100')&&await saved(LIGHT_DEFAULTS);
 for(const el of sliders)if(before[el.dataset.light]!==100)field(el,before[el.dataset.light],true);
 $('#resume-game').click();
 // Inspect the light layer alone using real effect painters. Both contacts
 // on armor and sparks over a cover object must land on the displayed point.
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const c=canvas.getContext('2d',{willReadFrequently:true}),hit={x:222,z:180,h:35};
 const probe={ctx:c,width:512,height:256,game:{time:4,weather:'night',units:[]},assets:r.assets,
  pixelStep:1,snap:r.snap,line:r.line,rect:r.rect,poly:r.poly,project:(x,z,h=0)=>({x,y:z-h,scale:1})};
 const actions={
  gunSpark:()=>r.effect.call(probe,{x:420,z:222,h:0,visibleArmorContact:hit,type:'spark',armorImpact:true,life:.12,duration:.15}),
  a10Spark:()=>drawA10CannonImpact(probe,{x:420,z:222,h:0,armorContact:hit,armorApproach:{x:3,h:7,z:0},life:.922,duration:1}),
  shellSpark:()=>drawArmorRicochet(probe,{...hit,life:.81,duration:1,dx:-1,dz:0}),
  dragonSpark:()=>drawZblDragonImpact(probe,{...hit,surface:'wall',life:.35,duration:.48,projectileId:46,dx:1,dz:0}),
 };
 const muted=Object.fromEntries(Object.keys(LIGHT_DEFAULTS).map(k=>[k,0]));
 for(const [key,action]of Object.entries(actions)){
  const series=results.emission[key]=[];
  for(const value of [0,100,200]){
   probe.graphics={effects:2,...muted,[key]:value};beginBattleLights(probe);action();
   c.fillStyle='#000';c.fillRect(0,0,512,256);drawBattleLights(probe);
   series.push({value,energy:energy(c),contact:energy(c,216,139,12,12),ground:energy(c,410,208,20,24),
    flashes:probe.lights.flashCount,embers:probe.lights.sparkCount});
  }
 }
 results.valid=/v(?:2\.9[6789]|3\.(?:0[0123456789]|1[0123456]|2[012]))\b/.test(document.title)&&results.open&&results.fits&&results.independent&&results.readout&&
  results.persist&&results.reset&&results.retained&&Object.values(results.brightness).every(([a,b,c])=>a<b&&b<c)&&
  Object.values(results.emission).every(([a,b,c])=>a.energy===0&&b.energy>0&&c.energy>b.energy&&b.contact>0&&b.ground===0&&
   b.flashes===1&&b.embers>0)&&results.emission.a10Spark[1].embers===9&&!__errors.length;
 return {results,captures};
}
