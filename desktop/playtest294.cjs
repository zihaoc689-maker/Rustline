'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function combatSight(win,folder){
 const report=await require('./playtest293.cjs')(win,folder);
 const {results,captures}=await win.webContents.executeJavaScript('('+inspectBattle.toString()+')()');
 for(const [name,png] of Object.entries(captures)){
  fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
 }
 report.combatSight=results;
 report.ok=report.ok&&results.valid;
 return report;
};

async function inspectBattle(){
 const from=name=>import(new URL('./'+name+'.js',location.href).href);
 const {Game}=await from('engine'),{Renderer}=await from('renderer');
 const {aircraftPose,aircraftMuzzle,createAirstrike}=await from('air-support');
 const {sightOpacity,detectable}=await from('field-art');
 const {infantrySpritePose,advanceInfantryGait}=await from('infantry-silhouette');
 const {graphicsSettings}=await from('field-effects');
 const results={title:document.title,aircraft:[],fade:[],buildings:{},turnFrames:0,mismatches:0};
 const captures={};
 const sheet=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const make=map=>new Game({mode:map>=10?'ArmorConflict':'Battle',map,seed:294,playerTeam:0,weather:'clear',
  leftFaction:'US',rightFaction:'Europe',scene:{collapse:true}});
 for(const faction of ['us','ru'])for(const team of [0,1])for(const width of [240,faction==='us'?2090:1900]){
  const s=createAirstrike({width:11500,depth:2800,config:{seed:291}},team,{x:team?1800:9700,z:1400,width,depth:680},5,faction);
  const dir=team?-1:1;
  for(const p of s.planes){
   const su=faction==='ru',first=aircraftPose(s,p.index,p.firstShotAt);
   const speed=s.flightPlan.attackSpeed/((width+1150)*.855/(su?1.8:1.35));
   const previous={...first,x:s.x-dir*(width/2+(su?1650-((width+1150)*.855/1.8)*.033:1400))};
   const kind=su?'rocket':'cannon',dx=(aircraftMuzzle(previous,kind,0).x-aircraftMuzzle(first,kind,0).x)*dir;
   results.aircraft.push({faction,team,width,plane:p.index,speed,dx,seconds:p.attackEnd-p.attackStart});
  }
 }
 for(const map of [3,10,11,12]){
  const g=make(map),items=g.scene.structures.filter(o=>o.terrainSolid&&o.structureMax);
  const valid=items.every(o=>o.structureHP===Math.round(25200*Math.max(.55,Math.min(1.65,o.w*o.d/80000))));
  const site=items[0];let survives=false,ruins=false;
  if(site){
   g.damageCover(site,site.structureMax-1);
   survives=site.structureHP===1&&g.covers.includes(site);
   g.damageCover(site,1);
   ruins=!g.covers.includes(site)&&g.scene.ruins.length===1;
  }
  results.buildings[map]={count:items.length,valid,survives,ruins};
 }
 const g=make(1),assets=window.__renderer.assets;
 Object.assign(g,{units:[],supports:[],vehicles:[],covers:[],supplyStations:[],events:[],bullets:[],effects:[],playerId:null});
 const canvas=sheet(1000,320),r=new Renderer(canvas,g,assets);await r.ready;
 const x=g.width/2,z=g.depth/2;
 const setSize=(w,h)=>{canvas.width=r.width=w;canvas.height=r.height=h;r.pixelStep=1;r.ctx.imageSmoothingEnabled=false;};
 const gaits=sheet(224*6,184*4),studio=gaits.getContext('2d');studio.imageSmoothingEnabled=false;
 setSize(224,184);r.scale=1/r.perspective(z);
 r.camera={x:x+27,z:z-(151-r.height*.57)/(.68*r.scale),zoom:1,follow:false};
 const u=g.spawnUnit(1,{x,z,weapon:'AK',kind:'human'});
 Object.assign(u,{facing:1,aimX:x+1250,aimZ:z,h:0,hp:u.maxHp});
 const inspect=sheet(64,64).getContext('2d',{willReadFrequently:true});
 let row=0;
 for(const army of ['US','Russia','Europe','Pacific'])for(const heavy of [false,true])for(const anim of ['walk','run']){
  Object.assign(u,{faction:army,weapon:heavy?'Gatling':'AK',supportRole:heavy?'heavy':null,anim,crouched:anim==='walk',moving:true,running:anim==='run'});
  advanceInfantryGait(u,-2,0);
  const drawRow=heavy===['Russia','Pacific'].includes(army)&&anim===(heavy?'walk':'run');
  const samples=[0,3,6,9,12,16];
  for(let i=0;i<20;i++){
   g.state.time=r.clock=(i+.01)/20;u.gaitPhase=(i+.01)/20;
   const pose=infantrySpritePose(u,g.time,army);
   const tile=r.frame(pose.key,pose.anim,pose.time,pose.rate,pose.progress);
   if(!tile||pose.anim!==anim+'Turn'||pose.footFacing!==-1||pose.facing!==1)throw Error('Missing turn pose '+army+' '+anim+' '+i);
   const src=r.spriteTexture(pose.key,tile),mask=pose.silhouette;
   inspect.clearRect(0,0,64,64);inspect.drawImage(src.image,src.x,src.y,64,64,0,0,64,64);
   const pixels=inspect.getImageData(0,0,64,64).data;
   for(let y=0;y<64;y++){
    const spans=mask.rows[y-tile.py-mask.top]||[];
    for(let a=0;a<64;a++){
     const solid=spans.some((start,k)=>k%2===0&&a-tile.px>=start&&a-tile.px<spans[k+1]);
     if(solid!==(pixels[(y*64+a)*4+3]>0))results.mismatches++;
    }
   }
   results.turnFrames++;
   if(drawRow&&samples.includes(i)){
    r.ctx.fillStyle=row%2?'#506260':'#62706a';r.ctx.fillRect(0,0,224,184);
    r.ctx.fillStyle='#758581';r.ctx.fillRect(0,151,224,2);r.boxes.length=0;r.unit(u);
    studio.drawImage(canvas,samples.indexOf(i)*224,row*184);
   }
  }
  if(drawRow)row++;
 }
 captures['30-return-fire']=gaits.toDataURL();
 // The probe only moves the friendly observer. The targets remain fixed.
 Object.assign(u,{x:x-182,faction:'Europe',moving:false,running:false,crouched:false,anim:'idle',
  hp:80,maxHp:140,supportRole:null,weapon:'AK',facing:-1,aimX:x-1200,aimZ:z,ownerFaction:null});
 g.state.time=0;g.sightLimit=485;
 const ally=g.spawnUnit(0,{x:x-950,z,weapon:'AK'});
 const tank=g.spawnUnit(1,{kind:'tank',supportFaction:'eu',x:x+66,z,targetX:x-475,targetZ:z});
 tank.hp*=.62;
 setSize(900,300);
 r.camera={x,z:z-63,zoom:1.95,follow:false,followPlayer:false};r.graphics=graphicsSettings();
 const plate=sheet(900,300*4),cc=plate.getContext('2d');let strip=0;
 for(const [t,ax,expected] of [[0,-950,0],[.2,-324,0],[.35,-324,.5],[.5,-324,1],[.71,-950,1],[.92,-950,.5],[1.14,-950,0]]){
  g.state.time=t;ally.x=x+ax;
  r.draw(0);
  const a=sightOpacity(g,u),b=sightOpacity(g,tank);
  const box=r.boxes.find(o=>o.unit===u);
  const selectable=!!(box&&r.pickUnit(box.x+box.w/2,box.y+box.h/2,{enemiesOnly:true,playerTeam:0}));
  const actual=detectable(g,u);
  results.fade.push({t,a,b,expected,selectable,actual});
  if([0,.35,.5,.92].includes(t))cc.drawImage(canvas,0,300*strip++);
 }
 captures['31-shared-sight']=plate.toDataURL();
 const near=(a,b)=>Math.abs(a-b)<1e-6;
 results.valid=/v(?:2\.9[456789]|3\.(?:0[0123456789]|1[0123456]|2[012]))\b/.test(results.title)&&results.turnFrames===320&&results.mismatches===0&&
 results.aircraft.every(p=>near(p.speed,p.faction==='ru'?1:.9)&&near(p.dx,p.faction==='ru'?300:0)&&near(p.seconds,p.faction==='ru'?1.65:1.35))&&
 Object.values(results.buildings).every(o=>o.count>0&&o.valid&&o.survives&&o.ruins)&&
 results.fade.every(p=>near(p.a,p.expected)&&near(p.b,p.expected)&&p.selectable===(p.actual&&p.expected>0))&&!__errors.length;
 return {results,captures};
}
