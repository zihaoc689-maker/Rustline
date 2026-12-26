import {addShelter,roadside,classifyFall} from './field-debris.js';
import {validScale} from './match-options.js';
import {easeSky,skyFrame,skySight} from './scene-weather.js';
import {WEATHER} from './operations.js';
import {SCENE_RULES as RULES,sceneOptions,themeOf,noise,soilAreas,indoorLeaks,streetFixtures,hordeStage,isBuilding} from './scene-plan.js';

const air=['clear','clouds','rain','fog','sand'];
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const weatherCycle=['clouds','rain','fog','clear','sand','clouds','clear','fog','rain','clear'];
export function initializeScene(g){
 const map=g.map,training=!!g.config.training,options=sceneOptions(g.config.scene,training);
 const scene=g.scene={
  options,theme:themeOf(map),initial:g.weather,phase:0,sun:'clear',sunset:0,darkness:0,
  clockOffset:g.weather==='night'?210:g.weather==='dusk'?166:0,
  change:0,lastWeather:g.weather,changedAt:-20,weatherIndex:Math.floor(noise(g.config.seed,711)*weatherCycle.length),
  fixtures:training?[]:streetFixtures(map),soil:training?[]:soilAreas(map),leaks:training?[]:indoorLeaks(map),
  revision:0,ruins:[],collapses:[],pieces:[],structures:[],serial:0,wornGrass:new Map()
 };
 scene.verge=roadside(g);
 scene.shootable=[...scene.verge,...scene.fixtures.filter(p=>!p.anchor)];
 // Pick the first different condition once. Skipping a time step has no effect on the sequence.
 if(weatherCycle[scene.weatherIndex]===scene.initial)scene.weatherIndex++;
 if(!training)for(const c of g.covers){
  if(isBuilding(c)||c.type==='crate'&&options.crates)scene.structures.push(c);
  if(c.type==='crate'&&options.crates)c.structureHP=c.structureMax=RULES.crateHP;
  else if(options.collapse&&isBuilding(c)){
   c.indestructible=false;
   c.structureHP=c.structureMax=Math.round(RULES.buildingHP*clamp(c.w*c.d/80000,.55,1.65));
  }
 }
 updateSceneClock(g);
 return scene;
}
export function updateSceneClock(g){
 const s=g.scene;
 if(!s||g.state.winner!=null)return;
 const t=g.time||0;
 if(g.coalition)s.phase=hordeStage(t);
 if(!s.options.dayCycle&&!s.options.variableWeather){
  s.sun=g.weather;s.darkness=g.weather==='night'?1:0;s.sunset=g.weather==='dusk'?1:0;return;
 }
 const step=s.options.variableWeather?Math.floor(t*validScale(g.config.weatherRate)/RULES.weatherSeconds):0;
 if(step!==s.change){
  const initial=s.options.dayCycle&&!air.includes(s.initial)?'clear':s.initial;
  const condition=i=>i>0?weatherCycle[(s.weatherIndex+i-1)%weatherCycle.length]:initial;
  s.lastWeather=condition(step-1);s.changedAt=step*RULES.weatherSeconds/validScale(g.config.weatherRate);s.change=step;
  g.weather=condition(step);
 }
 if(s.options.dayCycle){
  const day=(t+s.clockOffset)%RULES.daySeconds;
  s.darkness=easeSky((day-172)/32)*easeSky((349-day)/34);
  s.sunset=Math.max(easeSky((day-132)/26)*easeSky((204-day)/32),easeSky((day-315)/26)*easeSky((360-day)/17)*.66);
  s.sun=s.darkness>.5?'night':s.sunset>.23?'dusk':'clear';
  if(!air.includes(g.weather))g.weather='clear';
 }else{
  s.sun=s.initial;s.darkness=s.initial==='night'?1:0;s.sunset=s.initial==='dusk'?1:0;
 }
 g.sightLimit=skySight(skyFrame(g),WEATHER);
}
export function atmosphere(g){
 const s=g.scene,sky=WEATHER[g.weather]?.name??'晴天',frame=skyFrame(g);
 if(frame.mix<1&&s?.options?.variableWeather){
  const before=['night','dusk'].includes(frame.from)?'clear':frame.from;
  const tag=s.sun==='night'?'夜间 · ':s.sun==='dusk'?'暮光 · ':'';
  return tag+WEATHER[before].name+' → '+sky;
 }
 return (s?.sun==='night'||s?.sun==='dusk')&&s.sun!==g.weather?((s.sun==='night'?'夜间':'暮光')+(g.weather!=='clear'?' · '+sky:'')):sky;
}
export function soilSpeed(g,u){
 const s=g.scene;
 if(!s?.options.mud||!u||u.h>2)return 1;
 for(const a of s.soil){
  if(Math.abs(a.x-u.x)>a.rx||Math.abs(a.z-u.z)>a.rz)continue;
  const d=((u.x-a.x)/a.rx)**2+((u.z-a.z)/a.rz)**2;
  if(d<1)return u.kind==='tank'||u.persistentArmor?RULES.mudArmor:RULES.mudFactor;
 }
 return 1;
}
const glass=['#b5cfc0','#6c9493','#e8bd76','#44535a'];
const rock=['#c1b5a0','#807568','#524f48','#ab9a82'];
const wood=['#d0a367','#765437','#a57951','#c59867'];
function scatter(g,x,z,h,kind,total){
 const s=g.scene,t=g.time,colors=kind==='crate'||kind==='sign'||kind==='tree'?wood:kind==='lamp'?glass:rock;
 for(let i=0;i<total;i++){
  const n=++s.serial,a=noise(n,11)*Math.PI*2,v=28+noise(n,54)*141;
  if(s.pieces.length>=140)s.pieces.shift();
  s.pieces.push({x,z,h,vx:v*Math.cos(a),vz:v*Math.sin(a),vh:54+noise(n,91)*135,born:t,kind,size:2+noise(n,75)*6,color:colors[n%4],life:.76+noise(n,22)*.62});
 }
}
function sfx(g,p,kind){
 const s=g.scene;
 if(s.lastBreak?.at===g.time&&s.lastBreak.kind==='terrain')return;
 s.lastBreak={at:g.time,x:p.x,z:p.z,kind};
}
export function breakProp(g,p){
 if(p.broken)return;
 p.broken=true;p.brokenAt=g.time;
 sfx(g,p,p.kind);
 scatter(g,p.x,p.z,p.h,p.kind,p.kind==='lamp'?11:15);
}
export function ruinCover(g,o,contact){
 const s=g.scene;
 if(!s||!o)return;
 s.ruins.push({x:o.x,z:o.z,w:o.w,d:o.d,type:o.type,kind:o.kind,seed:++s.serial,born:g.time});
 if(o.terrainSolid&&isBuilding(o)){
  const origin=Number.isFinite(contact?.x)?clamp(.5+(contact.x-o.x)/o.w):.25+noise(s.serial,306)*.5;
  const profile=classifyFall(o);
  s.collapses.push({building:o,profile,seed:s.serial,born:g.time,origin});
  addShelter(g,o,'rubble');
 }
 s.revision++;
 sfx(g,o,o.type);
 scatter(g,o.x,o.z,Math.min(50,o.h??32),o.type,o.terrainSolid?25:12);
 if(o.terrainSolid)for(const a of s.fixtures)if(a.anchor===o.id)breakProp(g,a);
}
export function damageStructure(g,o,amount,contact,impact=contact){
 const s=g.scene;
 if(!s||!o||!(amount>0)||!Number.isFinite(amount))return 0;
 if(contact&&o.terrainSolid){
  for(const a of s.fixtures)if(a.anchor===o.id&&!a.broken&&Math.abs(a.x-contact.x)<36&&Math.abs((contact.h??a.h)-a.h)<56)breakProp(g,a);
 }
 if(!(o.structureHP>0)||!g.covers.includes(o))return 0;
 const loss=Math.min(o.structureHP,amount);
 if(o.terrainSolid&&Number.isFinite(impact?.x)&&!o.fracture){
  o.fracture={u:clamp((impact.x-o.x)/o.w,-.39,.39),h:clamp((impact.h??36)/(o.h||74),.19,.78)};
 }
 o.structureHP-=loss;
 o.weathering=Math.max(o.weathering||0,1-o.structureHP/o.structureMax);
 if(o.structureHP===0){
  ruinCover(g,o,impact);
  g.covers=g.covers.filter(other=>other!==o);
  for(const u of [...g.units,...g.supports.filter(a=>a.persistentArmor)]){
   if(u.covering?.coverId===o.id||u.fieldCover?.coverId===o.id){g.releaseCover(u);u.fieldCover=null;u.fieldCoverNextAt=0;}
   u.navGoal=null;u.navUntil=0;u.navPath=[];
   if(u.roamPlan){u.roamPlan.path=[];u.roamPlan.replanAt=0;}
  }
  g._navigationGraphs?.clear();
  if(g.fieldSupport)g.fieldSupport.nextAssignment=0;
  g.emit('structureFell',{coverId:o.id,x:o.x,z:o.z,kind:o.type});
 }
 return loss;
}
const splash=new Set(['explosion','missileExplosion','cannonExplosion','bossShockwave','thermobaric','typhoonBombletBlast','a10CannonImpact','rocketExplosion','burn']);
export function disturbScene(g,type,p,e={}){
 const s=g.scene;
 if(!s||g.training||g.winner!=null||!splash.has(type)||!Number.isFinite(p?.x)||!Number.isFinite(p?.z)||(p.h??0)>160)return;
 const r=clamp((e.radius??115)*.85,54,360);
 for(const a of s.fixtures){
  if(!a.broken&&Math.abs(a.x-p.x)<r&&Math.hypot(p.x-a.x,p.z-a.z)<r)breakProp(g,a);
 }
 for(const a of s.verge??[])if(!a.broken&&Math.abs(a.x-p.x)<r&&Math.hypot(a.x-p.x,a.z-p.z)<r){
  a.lean=Math.sign(a.x-p.x)||a.lean;breakProp(g,a);
 }
 const strength=clamp((e.radius??130)*4.8,180,1420);
 for(const o of s.structures){
   if(o.structureHP===0||e.coverBlast&&o.structureHP>0)continue;
   const dx=Math.max(0,Math.abs(p.x-o.x)-o.w*.5);
   if(dx>r)continue;
   const dz=Math.max(0,Math.abs(p.z-o.z)-o.d*.5);
   if(dx*dx+dz*dz>=r*r)continue;
   const amount=strength*(1-.78*Math.hypot(dx,dz)/r);
   if(o.structureHP>0)damageStructure(g,o,amount,undefined,p);
   else if(o.terrainSolid)o.weathering=Math.min(1,(o.weathering||0)+amount/RULES.buildingHP);
 }
}
export function tickScenery(g){
 const s=g.scene;
 if(!s||g.winner!=null||g.time<(s.nextSweep||0))return;
 s.nextSweep=g.time+.12;
 if(g.front?.debris?.some(o=>o.until<=g.time))g.front.debris=g.front.debris.filter(o=>o.until>g.time);
 let count=0;
 for(const q of s.pieces)if(q.born+q.life>=g.time)s.pieces[count++]=q;
 s.pieces.length=count;
 count=0;
 for(const f of s.collapses)if(g.time-f.born<3.35)s.collapses[count++]=f;
 s.collapses.length=count;
 for(const [key,end] of s.wornGrass)if(end<=g.time)s.wornGrass.delete(key);
 if(s.theme.indoor)return;
 for(const list of [g.units,g.supports,g.vehicles])for(const v of list){
  if(!(v.kind==='tank'||v.persistentArmor||v.cargo)||v.hp<=0||!v.moving&&!(v.bodyMotion?.speed>1))continue;
  const x=Math.floor(v.x/72),z=Math.floor(v.z/72);
  for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++)s.wornGrass.set(i+256*j,g.time+7);
 }
}

