import {bannerVulnerable,hyenaSuppressionActive} from './banner-rules.js';
import {lightInk} from './light-settings.js';
import {tracerLight,sparkLight,flashLight} from './battle-lighting.js';
import {
 VEHICLE_PASSIVE_RULES,abramsReactiveArmorActive,tankCriticalHealthActive,ironSteadyShotActive,ironSalvageEligible,
 abramsEscortActive,leopardCalibrationReady,leopardCriticalArmorActive,leopardHighHealthRangeActive,
 t90CloseDefenseActive,t90FlexibleTrackingActive,t90VeteranStacks,vehicleSnareSpeedMultiplier,
} from './faction-support.js';
import {burningArmorSpeedMultiplier,vehicleThermobaricDisabled} from './incendiary-support.js';
import {isNextAbramsPenetrator} from './ballistics.js';
import {ztz100HighHealthActive,ztz100ImpactSpeedActive} from './ztz100-passives.js';

const LEOPARD_EMERGENCY_REPAIR_BADGE_SECONDS=1.6;
const INTERCEPT_TRAIL_FADE=.50;

const badges={
 hyenaSuppression:{
  color:'#ffce61',
  pixels:['.......','.#.###.','.#.####','.......','#.###..','#.####.','.......'],
 },
 ironSteadyShot:{
  color:'#ffcf67',
  pixels:['.##....','####..#','#######','#..#...','..###..','.#...#.','##...##'],
 },
 ironSalvage:{
  color:'#70ffbf',
  pixels:['....##.','...##..','...##.#','..#####','.###...','###....','##.....'],
 },
 bannerVulnerability:{
  color:'#d9fa71',
  pixels:['.#####.','#######','#..#..#','#######','.##.##.','..###..','..#.#..'],
 },
 abramsEscort:{
  color:'#a1e1e4',
  pixels:['...#...','..###..','.##.##.','##...##','.#.#.#.','...#...','..###..'],
 },
 abramsSmoke:{
  color:'#c2d4db',
  pixels:['..###..','.##.##.','#####..','...####','.###...','...###.','.###...'],
 },
 leopardCalibration:{
  color:'#f3e18e',
  pixels:['.#...#.','##...##','.......','.#.#.#.','.......','##...##','.#...#.'],
 },
 leopardChassis:{
  color:'#f2b977',
  pixels:['.......','.#####.','##...##','#.#.#.#','##...##','.#####.','.......'],
 },
 t90TeamFire:{
  color:'#ff9f87',
  pixels:['#.....#','##...##','..#.#..','...#...','..###..','..###..','...#...'],
 },
 t90CloseDefense:{
  color:'#a8e5a2',
  pixels:['.#...#.','.#...#.','..#.#..','...#...','.#####.','..###..','...#...'],
 },
 repair:{
  color:'#83d9aa',
  pixels:['....#.#','...#..#','...####','...###.','..###..','.#.#...','##.....'],
 },
 penetrator:{
  color:'#89f2dd',
  pixels:['.....##','....###','...#.#.','..#.#..','.#.#...','###....','##.....'],
 },
 reactiveArmor:{
  color:'#a5dae9',
  pixels:['.#####.','##.#.##','#.###.#','#.###.#','.##.##.','..###..','...#...'],
 },
 criticalMoveSpeed:{
  color:'#c7eb85',
  pixels:['..###..','.#...#.','#.....#','#...#.#','#..#..#','#.##..#','.#####.'],
 },
 criticalMainCannonRate:{
  color:'#ffc77c',
  pixels:['.....#.','....###','.....#.','..#####','.###...','####...','.###...'],
 },
 leopardCriticalArmor:{
  color:'#dfe994',
  pixels:['....#.#','..#.#.#','...##.#','###.#.#','...##.#','..#.#.#','....#.#'],
 },
 leopardHighHealthRange:{
  color:'#b7bcfa',
  pixels:['...#...','..#.#..','.#...#.','#######','.#...#.','..#.#..','...#...'],
 },
 t90FlexibleTracking:{
  color:'#addfd9',
  pixels:['.####..','#....#.','....###','.....#.','..####.','...#...','.#####.'],
 },
 leopardEmergencyRepair:{
  color:'#a4f0bf',
  pixels:['....#..','...###.','....#..','..##...','..###..','.#.#...','##.....'],
 },
 t90Veteran:{
  color:'#ffd082',
  pixels:['....#..','...###.','....#..','....#..','#######','#..#...','..###..'],
 },
 suppression:{
  color:'#f4cb73',
  pixels:['...##..','..##...','.#####.','...##..','..##...','.##....','.#.....'],
 },
 traction:{
  color:'#ffab73',
  pixels:['..#.#..','.#####.','##.#.##','##...##','##.#.##','.#####.','..#.#..'],
 },
 focus:{
  color:'#eba68c',
  pixels:['###.###','#.....#','#..#..#','..###..','#..#..#','#.....#','###.###'],
 },
 stabilization:{
  color:'#b9d9f0',
  pixels:['...#...','.#####.','.#.#.#.','###.###','.#.#.#.','.#####.','...#...'],
 },
 movement:{
  color:'#83dad9',
  pixels:['..#..#.','..##.##','...#..#','..##.##','..#..#.','.......','#######'],
 },
 disabled:{
  color:'#ff9a6e',
  pixels:['...#...','..###..','..###..','...#...','...#...','.......','...#...'],
 },
 ricochet:{
  color:'#f3d590',
  pixels:['....###','.....##','...#..#','..#....','.##....','#.##...','....##.'],
 },
 activeDefense:{
  color:'#99e9ea',
  pixels:['.#####.','##...##','#..#..#','#.###.#','.#.#.#.','..###..','...#...'],
 },
};

const digits=[
 ['###','#.#','#.#','#.#','###'],['.#.','##.','.#.','.#.','###'],['###','..#','###','#..','###'],
 ['###','..#','###','..#','###'],['#.#','#.#','###','..#','..#'],['###','#..','###','..#','###'],
 ['###','#..','###','#.#','###'],['###','..#','.#.','.#.','.#.'],['###','#.#','###','#.#','###'],
 ['###','#.#','###','..#','###'],
];

function passiveState(vehicle,time){
 if(vehicle.repairing&&vehicle.hp<vehicle.maxHp&&vehicle.state!=='wounded')return 'repair';
 if(vehicle.kind==='tank'){
  if(time<(vehicle.tractionHitFeedbackUntil??-Infinity))return 'traction';
  if(vehicle.cannon?.spreadCapMultiplier<1)return 'stabilization';
 }else{
  if(vehicle.focusBurst?.hits>0&&time-vehicle.lastCannonShotAt<=VEHICLE_PASSIVE_RULES.bmptFocusGapSeconds)return 'focus';
  if(vehicle.cannon?.spreadGrowthMultiplier<1)return 'movement';
 }
 return null;
}

// Badge glyphs and digits are shared. Resolve their occupied pixels once,
// retaining the renderer's snap for every scale (including fractional).
const glyphs=new WeakMap();
function paintPixels(renderer,rows,x,y,size,color){
 let xy=glyphs.get(rows);
 if(!xy){
  xy=[];
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++)if(rows[j][i]==='#')xy.push(i,j);
  glyphs.set(rows,xy);
 }
 for(let i=0;i<xy.length;i+=2)renderer.rect(x+xy[i]*size,y+xy[i+1]*size,size,size,color);
}

const badgeWidth=count=>count?16+count.length*4:13;

function drawBadge(renderer,anchor,kind,count,left){
 const {color,pixels}=badges[kind],size=Math.max(1.25,Math.min(2.8,anchor.scale*3));
 const width=badgeWidth(count)*size;
 const x=anchor.x+left*size,y=anchor.y-13*size;
 const charged=kind==='focus'&&Number(count)>=VEHICLE_PASSIVE_RULES.bmptFocusHits;
 renderer.rect(x,y,width,13*size,'#0b191e');
 renderer.rect(x+size,y+size,width-2*size,11*size,charged?'#5e382f':kind==='bannerVulnerability'?'#28381b':'#23383e');
 renderer.rect(x+3*size,y+12*size,width-6*size,size,color);
 paintPixels(renderer,pixels,x+3*size,y+3*size,size,color);
 if(count){
  renderer.rect(x+12*size,y+4*size,size,5*size,charged||kind==='t90Veteran'?color:'#73534b');
  for(let i=0;i<count.length;i++){
   paintPixels(renderer,digits[Number(count[i])],x+(15+i*4)*size,y+4*size,size,charged?'#ffe7b4':color);
  }
 }
}

// Only the controlled vehicle's status rides above the cloud layer.
// Other vehicles keep the same visibility and occlusion as their sprites.
export function drawDriverBadges(renderer){
 if(!renderer.driverBadges)return;
 for(const item of renderer.driverBadges)drawBadge(renderer,item.anchor,item.badge,item.count,item.left);
 renderer.driverBadges=null;
}

function drawTractionSparks(renderer,vehicle,time,sizeFactor,until){
 const c=renderer.ctx,age=Math.max(0,VEHICLE_PASSIVE_RULES.t90SlowSeconds-(until-time));
 const facing=vehicle.direction||(vehicle.team?-1:1),brightness=Math.min(1,(until-time)*2.6);
 let count=0;
 c.save();
 for(const [index,offset] of [-105,8,96].entries()){
  const point=renderer.project(vehicle.x+offset*facing*sizeFactor,vehicle.z+23,9*sizeFactor);
  const displayScale=Math.max(.58,point.scale*sizeFactor);
  for(let spark=0;spark<4;spark++){
   const phase=(age*(3.5+spark*.47)+index*.29+spark*.19)%1;
   if(phase>.7)continue;
   const travel=phase/.7,dx=(15+spark*6)*travel*(index===0?-1:1)*facing;
   const x=point.x+dx*displayScale,y=point.y-(22+spark*4)*Math.sin(travel*2.55)*displayScale;
   const tail={x:x-Math.sign(dx)*7*displayScale,y:y+4*displayScale};
   sparkLight(renderer,'shellSpark',tail,{x,y},displayScale,(1-travel*.8)*brightness,spark);
   c.globalAlpha=(1-travel*.8)*brightness*lightInk(renderer,'shellSpark');
   renderer.line(tail,{x,y},spark%2?'#ef974e':'#ffda92',Math.max(1,displayScale*1.8));
   renderer.rect(x-displayScale,y-displayScale,displayScale*2,displayScale*2,'#fff0b0');
   count++;
  }
 }
 c.restore();
 return count;
}

/** Draw badges above the caller's screen anchor and sparks at the affected tracks. */
export function drawVehiclePassiveFeedback(renderer,vehicle,{top,sizeFactor=1}={}){
 const result={badge:null,badges:[],focusHits:0,tractionSparks:0};
 const game=renderer.game;
 if(game?.state?.winner!=null||!(vehicle.hp>0)||vehicle.destroyed||vehicle.state==='death'||vehicle.phase==='finished')return result;
 const time=game?.time??game?.state?.time??0;
 let veteranStacks=0;
 const current=passiveState(vehicle,time);
 if(bannerVulnerable(vehicle,time))result.badges.push('bannerVulnerability');
 if(current&&(current==='repair'||!game?.usesLegacyFactions))result.badges.push(current);
 if(!game?.usesLegacyFactions){
  if(hyenaSuppressionActive(vehicle,time))result.badges.push('hyenaSuppression');
  if(ironSteadyShotActive(vehicle))result.badges.push('ironSteadyShot');
  if(ironSalvageEligible(vehicle)&&vehicle.fieldRepairing&&!vehicle.repairing)result.badges.push('ironSalvage');
  const until=vehicle.tractionSlowUntil??-Infinity;
  if(vehicle.supportFaction==='us'&&vehicle.cannon?.fireRateMultiplier>1)result.badges.push('suppression');
  if(time<until)result.tractionSparks=drawTractionSparks(renderer,vehicle,time,sizeFactor,until);
  if(abramsReactiveArmorActive(vehicle))result.badges.push('reactiveArmor');
  if(vehicleThermobaricDisabled(vehicle,time))result.badges.push('disabled');
  if(time<(vehicle.ricochetFeedbackUntil??-Infinity))result.badges.push('ricochet');
  if(isNextAbramsPenetrator(vehicle.cannon))result.badges.push('penetrator');
  if(tankCriticalHealthActive(vehicle)){
   if(vehicle.supportFaction==='us')result.badges.push('criticalMoveSpeed');
   if(vehicle.supportFaction==='ru')result.badges.push('criticalMainCannonRate');
  }
  if(leopardCriticalArmorActive(vehicle))result.badges.push('leopardCriticalArmor');
  if(leopardHighHealthRangeActive(vehicle))result.badges.push('leopardHighHealthRange');
  if(t90FlexibleTrackingActive(vehicle))result.badges.push('t90FlexibleTracking');
  const repairedAt=vehicle.leopardEmergencyRepairAt??-Infinity;
  if(vehicle.kind==='tank'&&vehicle.supportFaction==='eu'&&time>=repairedAt&&time<repairedAt+LEOPARD_EMERGENCY_REPAIR_BADGE_SECONDS){
   result.badges.push('leopardEmergencyRepair');
  }
  veteranStacks=t90VeteranStacks(vehicle);
  if(veteranStacks>0)result.badges.push('t90Veteran');
  if(abramsEscortActive(vehicle))result.badges.push('abramsEscort');
  if(time<(vehicle.abramsSmokeUntil??-Infinity))result.badges.push('abramsSmoke');
  if(leopardCalibrationReady(vehicle))result.badges.push('leopardCalibration');
  if(leopardCriticalArmorActive(vehicle)&&(vehicleSnareSpeedMultiplier(vehicle,time)<1||burningArmorSpeedMultiplier(vehicle)<1)){
   result.badges.push('leopardChassis');
  }
  if(time<(vehicle.t90TeamFireMark?.until??-Infinity))result.badges.push('t90TeamFire');
  if(t90CloseDefenseActive(vehicle))result.badges.push('t90CloseDefense');
  if(time<(vehicle.zblEscapeUntil??-Infinity))result.badges.push('criticalMoveSpeed');
  if(vehicle.zblSmokeRepairing&&!result.badges.includes('repair'))result.badges.push('repair');
  if(vehicle.ztz100Defense){
   result.badges.push('activeDefense');
   if(vehicle.moving&&ztz100HighHealthActive(vehicle))result.badges.push('criticalMainCannonRate');
   if(ztz100ImpactSpeedActive(vehicle,time))result.badges.push('criticalMoveSpeed');
   if(time<(vehicle.ztz100DamageRepairUntil??-Infinity)&&!result.badges.includes('repair'))result.badges.push('repair');
  }
 }
 result.badge=result.badges[0]??null;
 if(result.badges.length){
  result.focusHits=result.badges.includes('focus')?vehicle.focusBurst.hits:0;
  const anchor=top??renderer.project(vehicle.x,vehicle.z,172*sizeFactor);
  const counts=result.badges.map(badge=>{
   if(badge==='focus')return String(result.focusHits);
   if(badge==='t90Veteran')return String(veteranStacks);
   if(badge==='activeDefense')return String(vehicle.ztz100Defense.charges);
   return '';
  });
  const gap=3,groupWidth=counts.reduce((sum,count)=>sum+badgeWidth(count)+gap,-gap);
  let left=-groupWidth/2;
  for(const [index,badge] of result.badges.entries()){
   const count=counts[index];
   if(renderer.driverBadges&&vehicle.id===game.playerId)renderer.driverBadges.push({anchor,badge,count,left});
   else drawBadge(renderer,anchor,badge,count,left);
   left+=badgeWidth(count)+gap;
  }
 }
 return result;
}

export function drawZtz100Intercept(renderer,effect){
 const c=renderer.ctx,p=renderer.project(effect.x,effect.z,effect.h);
 const elapsed=Math.max(0,effect.duration-effect.life),flight=effect.flightSeconds??0;
 const t=Math.min(1,Math.max(0,elapsed-flight)/Math.max(.01,effect.duration-flight)),s=p.scale;
 const missile=effect.threat==='missile',size=missile?1.26:1;
 const incoming=effect.incoming??{x:1,z:0,h:0};
 const lead=renderer.project(effect.x+incoming.x*56,effect.z+incoming.z*56,effect.h+incoming.h*56);
 const axis=Math.atan2(lead.y-p.y,lead.x-p.x);
 const seed=Number(effect.projectileId)||0;
 const count={shockwave:0,fragments:0,sparks:0,smoke:0,flash:0,launcherTrail:false,trailPuffs:0,interceptorVisible:false};
 c.save();
 if(t<INTERCEPT_TRAIL_FADE&&effect.emitter){
  const emitter=renderer.project(effect.emitter.x,effect.emitter.z,effect.emitter.h);
  const progress=flight?Math.min(1,elapsed/flight):1;
  const along=(fraction,drift=0)=>({x:emitter.x+(p.x-emitter.x)*fraction,y:emitter.y+(p.y-emitter.y)*fraction-drift});
  const tip=along(progress);
  const glow=1-t/INTERCEPT_TRAIL_FADE;
  const trailLength=Math.hypot(tip.x-emitter.x,tip.y-emitter.y);
  const segments=Math.min(13,Math.ceil(trailLength/Math.max(4,9*s)));
  for(let i=0;i<segments;i++){
   const u=(i+.5)/segments;
   const drift=(t*22+Math.sin(seed+i*2.2)*(2.4+t*12))*(1-u)*s;
   const pixel=along(progress*u,drift);
   const width=(9+(1-u)*7+t*20)*s;
   const height=(5+(1-u)*7+t*14)*s;
   c.globalAlpha=glow*(.55+u*.35);
   renderer.rect(pixel.x-width*.5,pixel.y-height*.5,width,height,'#325e68');
   c.globalAlpha=glow*(.66+u*.20);
   renderer.rect(pixel.x-width*.38,pixel.y-height*.33,width*.76,height*.65,'#91d7d9');
   count.trailPuffs++;
  }
  const ink=lightInk(renderer,'shellTracer');
  c.globalAlpha=glow**2*.80*ink;
  renderer.line(along(progress*.17),tip,'#47dbe5',Math.max(2,9*s));
  c.globalAlpha=glow**3*ink;
  renderer.line(along(progress*.42),tip,'#e2fff4',Math.max(1.5,3.8*s));
  tracerLight(renderer,along(progress*.42),tip,Math.max(2,3.8*s),glow**2,'cyan',elapsed<flight,'shellTracer');
  count.launcherTrail=true;
  if(elapsed<flight){
   c.globalAlpha=1;
   renderer.line(along(progress*.81),tip,'#ffe1a2',Math.max(2,5*s));
   renderer.rect(tip.x-5*s,tip.y-2*s,10*s,4*s,'#ffffdd');
   renderer.rect(emitter.x-6*s,emitter.y-4*s,12*s,8*s,'#ffb35a');
   renderer.rect(emitter.x-3*s,emitter.y-2*s,6*s,4*s,'#fff3b8');
   if(effect.incomingStart){
    const start=renderer.project(effect.incomingStart.x,effect.incomingStart.z,effect.incomingStart.h);
    const nose={x:start.x+(p.x-start.x)*progress,y:start.y+(p.y-start.y)*progress};
    renderer.line(start,nose,'#c56838',2*s);
    renderer.rect(nose.x-4*s,nose.y-2*s,8*s,4*s,'#ffe6af');
   }
   count.interceptorVisible=true;
   c.restore();
   return count;
  }
 }
 if(t<.43){
  flashLight(renderer,'shellSpark',p,92*size,1-t/.43,'cold');
  for(let ring=0;ring<2;ring++){
   const radius=(20+t*(135+60*ring))*s*size;
   c.globalAlpha=(1-t/.43)*(ring?.47:.88);
   const vertex=i=>({x:p.x+radius*Math.cos(i*Math.PI/6),y:p.y+radius*.68*Math.sin(i*Math.PI/6)});
   for(let i=0;i<12;i++)renderer.line(vertex(i),vertex(i+1),ring?'#ffd68c':'#d4faff',Math.max(1,2.5*s));
   count.shockwave++;
  }
 }
 if(t<.29){
  const core=(1-t/.29)*36*s*size;
  c.globalAlpha=.95;
  renderer.rect(p.x-core*.75,p.y-core*.27,core*1.5,core*.54,'#f28a43');
  renderer.rect(p.x-core*.36,p.y-core*.64,core*.72,core*1.28,'#ffb46e');
  renderer.rect(p.x-core*.48,p.y-core*.28,core*.96,core*.56,'#fff2bc');
  renderer.rect(p.x-core*.24,p.y-core*.38,core*.48,core*.76,'#fffdf0');
  count.flash=4;
 }
 const air=missile?1.25:1;
 for(let i=0;i<32;i++){
  const heading=axis+i*Math.PI*2/32+Math.sin(seed*.41+i*2.7)*.25;
  const travel=(12+t*(82+(i*19%94)))*s*air,dx=Math.cos(heading),dy=Math.sin(heading);
  const x=p.x+dx*travel,y=p.y+dy*travel*.81+t*t*28*s;
  const tail=(6+(1-t)*22)*s;
  if(i%5<2){
   c.save();c.translate(x,y);c.rotate(heading+t*(i%2?5:-5));
   c.globalAlpha=(1-t)*.97;
   const chip=(4+i%4)*s;
   renderer.rect(-chip,-2.5*s,chip*2,5*s,i%2?'#333d42':'#4b4c48');
   renderer.rect(-chip,-2.5*s,chip*1.4,2*s,i%2?'#fff0bb':'#f6ab70');c.restore();
   count.fragments++;
  }else{
   const from={x:x-dx*tail,y:y-dy*tail};
   sparkLight(renderer,'shellSpark',from,{x,y},s,(1-t)**1.4,i);
   c.globalAlpha=(1-t)**1.4*lightInk(renderer,'shellSpark');
   renderer.line(from,{x,y},i%2?'#ff9f51':'#fff3c1',Math.max(1,2.4*s));
   count.sparks++;
  }
 }
 if(t>.1){
  const opacity=(1-t)*Math.min(1,(t-.1)*7);
  for(let i=0;i<7;i++){
   const spread=(i-3)*(8+t*13)*s;
   const x=p.x+Math.cos(axis)*t*33*s+spread,y=p.y-(t*51+i%2*8)*s;
   const width=(12+t*37+i%3*5)*s*size;
   c.globalAlpha=opacity*.30;
   renderer.rect(x-width*.49,y-width*.17,width*.98,width*.34,'#555955');
   renderer.rect(x-width*.30,y-width*.30,width*.60,width*.59,'#3d4749');
   count.smoke++;
  }
 }
 c.restore();
 return count;
}
