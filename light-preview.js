import {LIGHT_DEFAULTS,LIGHT_GROUPS,MAX_LIGHT,lightGain,lightInk} from './light-settings.js';
import {beginBattleLights,drawBattleLights,vehicleLight,tracerLight,exhaustLight} from './battle-lighting.js';
import {drawVehicleMuzzle,drawZblDragonImpact,drawArmorRicochet,drawCannonBlast} from './vehicle-art.js';
import {drawA10CannonImpact} from './aircraft-art.js';
import {drawBurningZone} from './incendiary-art.js';
import {drawReferenceAircraft} from './reference-aircraft-art.js';
import {light} from './scene-draw.js';
import {PACIFIC_CANNON_SPRITES} from './vehicle-aim.js';

// A paused, deterministic shot. Use the battle painters with their own light
// buffer; changing preferences never advances the simulation or moves a camera.
function sampleScene(renderer,canvas){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),{width,height}=canvas,scale=.46;
 const demo={
  ctx,width,height,pixelStep:1,game:{time:4.70,weather:'night',units:[],covers:[]},
  snap:renderer.snap,rect:renderer.rect,line:renderer.line,poly:renderer.poly,groundRing:renderer.groundRing,
  project:(x,z,h=0)=>({x:x*scale,y:(z-h)*scale,scale}),effectParticleStep:()=>1,
 };
 const tank={x:242,z:177,id:1,hp:100,direction:1,team:0},layout=PACIFIC_CANNON_SPRITES.ZTZ100;
 const muzzle=demo.project(tank.x+(layout.origin[0]-layout.tip[0])*layout.scale,tank.z,(layout.origin[1]-layout.tip[1])*layout.scale);
 const hit={x:422,z:185,h:30};
 const rect=demo.rect.bind(demo);
 function backdrop(){
  const sky=ctx.createLinearGradient(0,0,0,77);
  sky.addColorStop(0,'#0d1825');sky.addColorStop(1,'#485360');
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  for(let i=0;i<19;i++){
   const x=23*i,y=36+(i*37%23);
   rect(x,y,22+(i%4)*9,80-y,'#1a2b38');
   if(i%3===0)rect(x+10,y-18,4,19,'#1a2b38');
   for(let j=0;j<4;j++)rect(x+3+j*5,y+4,3,3,(i+j)%5===0?'#777769':'#334653');
  }
  rect(0,66,width,62,'#141f2b');rect(0,75,width,53,'#303d46');
  rect(0,78,width,2,'#475158');rect(0,108,width,20,'#222f38');
  for(let x=-8;x<width;x+=38)rect(x,114,23,2,'#685f4c');
  rect(284,20,4,69,'#0e1823');rect(284,18,36,4,'#111d28');rect(308,21,16,5,'#18242d');
  rect(299,87,69,3,'#222e37');
  const image=renderer.assets?.pacificVehicleSources?.ZTZ100;
  if(!image)return;
  ctx.save();ctx.translate(tank.x*scale,tank.z*scale);ctx.fillStyle='#0c161ec9';
  ctx.beginPath();ctx.ellipse(0,17,103,7,0,0,Math.PI*2);ctx.fill();
  ctx.scale(-layout.scale*scale,layout.scale*scale);ctx.imageSmoothingEnabled=true;
  ctx.globalAlpha=.78;ctx.drawImage(image,-layout.origin[0],-layout.origin[1]);ctx.restore();
  rect(0,0,width,height,'#06142b55');
 }
 return key=>{
  demo.graphics=renderer.graphics;demo.assets=renderer.assets;
  beginBattleLights(demo);ctx.reset();ctx.save();backdrop();
  const ink=lightInk(demo,key,key==='exhaustLight'?0:.28),gain=lightGain(demo,key);
  switch(key){
   case 'headlampLight':vehicleLight(demo,tank,'ZTZ100');break;
   case 'fixtureLight':
    light(demo,316/scale,24/scale,0,130,'#ffe393',14);
    light(demo,316/scale,88/scale,0,84,'#ffcd75');break;
   case 'fireLight':drawBurningZone(demo,{id:7,x:579,z:193,radius:136,age:2,life:6});break;
   case 'weldLight':renderer.repairSparks.call(demo,tank,1.2);break;
   case 'wingLight':
    drawReferenceAircraft({...demo,graphics:{...demo.graphics,exhaustLight:0,motion:false}},
     {x:472,z:128,h:0,team:0,index:0,visible:true,direction:1},'rafale');
    break;
   case 'exhaustLight':
    exhaustLight(demo,{x:328,y:33},0,52,68);
    ctx.translate(50,-12);
    ctx.globalAlpha=ink;
    rect(181,43,52,5,'#fd752b');rect(204,41,32,9,'#ffb549');rect(216,43,23,5,'#fff8d3');
    ctx.globalAlpha=1;
    rect(235,39,55,12,'#121b24');rect(237,35,7,20,'#748189');rect(241,41,46,8,'#d9cebb');
    rect(288,43,8,4,'#e8ddc9');rect(269,41,5,8,'#c7643e');break;
   case 'blastLight':drawCannonBlast(demo,{x:570,z:183,h:6,life:.49,duration:.55,radius:148});break;
   case 'nuclearLight':ctx.globalAlpha=.45*gain;rect(0,0,width,height,'#fffbe1');break;
   case 'gunTracer':
   case 'shellTracer':{
    const shell=key==='shellTracer';
    for(let i=0;i<(shell?1:3);i++){
     const head={x:346-i*28,y:muzzle.y+(i-1)*(shell?0:23)},tail={x:head.x-(shell?102:73),y:head.y+3*i};
     ctx.globalAlpha=ink;demo.line(tail,head,'#d68748',shell?4:2);
     demo.line({x:head.x-22,y:head.y},head,'#fff2c5',shell?3:1);
     tracerLight(demo,tail,head,shell?6:2,1,'gold',true,key);
    }
    break;
   }
   case 'muzzleLight':drawVehicleMuzzle(demo,{...hit,type:'cannonMuzzle',weapon:'AbramsCannon',life:.342,duration:.38},muzzle);break;
   case 'gunSpark':
    for(const [x,h,life] of [[422,32,.12],[346,58,.086],[238,37,.065]])
     renderer.effect.call(demo,{type:'spark',armorImpact:true,x,z:180,h,life,duration:.13});
    break;
   case 'shellSpark':drawArmorRicochet(demo,{...hit,dx:1,dz:0,life:.73,duration:1});break;
   case 'a10Spark':drawA10CannonImpact(demo,{...hit,x:540,z:810,h:0,armorContact:hit,
     armorApproach:{x:180,z:0,h:380},sourceId:8,life:.896,duration:1});break;
   case 'dragonSpark':drawZblDragonImpact(demo,{...hit,dx:-1,dz:0,life:.3,duration:.48,projectileId:15,surface:'wall'});break;
  }
  ctx.restore();drawBattleLights(demo);
 };
}

export function setupLightControls(r,save){
 const find=id=>document.getElementById(id),grid=document.querySelector('.light-grid');
 const settings=r.graphics,rows=new Map(),paint=sampleScene(r,find('light-preview'));
 let current,delayedSave;
 function preview(key=current??'headlampLight'){
  if(current!==key){
   rows.get(current)?.row.classList.remove('selected');
   const {row,name,help}=rows.get(key);
   row.classList.add('selected');current=key;
   find('light-preview-name').textContent=name;find('light-help').textContent=help;
  }
  paint(key);
 }
 function display(key){
  const {slider,output}=rows.get(key),value=settings[key];
  slider.value=String(value);output.value=value+'%';
  slider.setAttribute('aria-valuetext',value+'%');slider.style.setProperty('--level',value/MAX_LIGHT*100+'%');
 }
 function commit(){clearTimeout(delayedSave);save();}
 for(const [title,items] of LIGHT_GROUPS){
  const group=document.createElement('section'),heading=document.createElement('h3');
  heading.textContent=title;group.append(heading);grid.append(group);
  for(const [key,name,help] of items){
   const row=document.createElement('label'),slider=document.createElement('input'),output=document.createElement('output');
   slider.type='range';slider.id='light-'+key;slider.dataset.light=key;
   slider.min='0';slider.max=String(MAX_LIGHT);slider.step='1';slider.setAttribute('aria-label',name);
   row.htmlFor=slider.id;output.htmlFor.add(slider.id);
   row.append(name,slider,output);group.append(row);
   rows.set(key,{name,help,row,slider,output});display(key);
   slider.onfocus=()=>preview(key);
   slider.onpointerdown=()=>{if(current!==key)preview(key);};
   slider.oninput=()=>{
    settings[key]=slider.valueAsNumber;display(key);preview(key);
    clearTimeout(delayedSave);delayedSave=setTimeout(commit,180);
   };
   slider.onchange=()=>{
    if(settings[key]!==slider.valueAsNumber)slider.oninput();
    commit();
   };
  }
 }
 find('lights-default').onclick=()=>{
  Object.assign(settings,LIGHT_DEFAULTS);
  for(const key of rows.keys())display(key);
  preview();commit();
 };
 return preview;
}
