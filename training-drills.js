// A drill is a live Battle sandbox. Target poses, projectiles and damage are the
// same objects used in a match. Only the clock, supply and target motion are local.
import {WEAPONS} from './arsenal.js';
import {MONSTER_VARIANTS} from './monster-horde.js';
import {createArmoredSupport} from './tactical-support.js';
import {supportFaction} from './faction-support.js';
import {startGround} from './ultimate-ground.js';
import {advanceInfantryGait} from './infantry-silhouette.js';
import {beginDrill} from './battle-report.js';

export const COURSE_NAMES={free:'自由射击',tracking:'移动追踪',armor:'装甲对抗',crowd:'集群压制',support:'支援演练'};
const heavy=['Gatling','HeavyRPG','HeavyFlamethrower'];
const select=(x,items,fallback)=>items.includes(x)?x:fallback;
const ordinary=key=>Object.hasOwn(WEAPONS,key)&&!WEAPONS[key].supportOnly&&!WEAPONS[key].melee&&key!=='PK';
export function drillOptions(config){
 const data=config.drill??{},course=select(data.course,Object.keys(COURSE_NAMES),'free');
 const role=select(data.role,['tank','armor','rifle','heavy',...(config.leftFaction==='Russia'?['leviathan']:[])],'tank');
 const w=data.weapon??config.weapon;
 return {course,role,leftFaction:config.leftFaction,rightFaction:config.rightFaction,
  weapon:role==='heavy'?select(w,heavy,'Gatling'):ordinary(w)?w:'AK',
  range:select(Number(data.range),[600,1000,1400,1800],['support','armor'].includes(course)?1400:1000),
  speed:select(Number(data.speed),[0,80,150,230],course==='tracking'?150:['crowd','armor'].includes(course)?80:0),
  target:select(data.target,['mixed','infantry','heavy','tank','armor','monster'],'mixed'),
  auxiliary:!(course!=='support'&&data.challenge===true)&&(data.auxiliary??(role==='leviathan')),
  diagnostics:data.diagnostics!==false,challenge:course!=='support'&&data.challenge===true};
}
export function trainingKey(o){
 return [o.course,o.leftFaction,o.rightFaction,o.role,o.weapon,o.range,o.speed,o.target].join('/');
}
function ifv(g,team,x,z){
 const a=createArmoredSupport(g,team,x,z,supportFaction(g,team),{});
 Object.assign(a,{x,z,life:Infinity,deployTarget:null,phase:'stationed',deploymentComplete:true,entryVolleyRemaining:0,
  trainingParked:true,trainingStand:team===0,movementDirection:0});
 for(const gun of [a.cannon,a.machineGun,...(a.autocannons??[])])if(gun){gun.x=x;gun.z=z;}
 g.supports.push(a);
 return a;
}
function crew(g,t,role,x,z){
 let unit;
 if(role==='leviathan'){
  const call={id:++g.id,team:0,x,z,phase:'active',kind:'leviathan',age:0,faction:'Russia'};
  startGround(g,call);
  unit=g.findControllable(call.unitId);
  Object.assign(unit,{x,z,deployTarget:{x,z},deploymentComplete:true,aimX:x+1200,aimZ:z});
  g.state.ultimates.push(call);
 }else if(role==='armor')unit=ifv(g,0,x,z);
 else if(role==='tank'){
  unit=g.spawnUnit(0,{kind:'tank',x,z});
  if(!t.options.auxiliary)unit.remote.cooldown=Infinity;
 }else{
  const armament=role==='heavy'?(t.options.role==='heavy'?t.options.weapon:'HeavyRPG'):
   (ordinary(t.options.weapon)?t.options.weapon:'AK');
  unit=g.spawnUnit(0,{x,z,weapon:armament,...(role==='heavy'?{supportRole:'heavy'}:{})});
 }
 unit.trainingRole=role;unit.trainingStand=true;unit.invulnerable=true;
 t.crew.push(unit);
 return unit;
}
function place(g,t,type,offset,row,dx=0,dz=0){
 const i=t.targets.length,x=t.origin.x+t.options.range+offset,z=t.origin.z+row;
 let a;
 if(type==='armor')a=ifv(g,1,x,z);
 else if(type==='tank')a=g.spawnUnit(1,{kind:'tank',x,z});
 else if(type==='monster'){
  const variant=['walker','runner','titan'][i%3],profile=MONSTER_VARIANTS[variant];
  a=g.spawnUnit(1,{kind:'monster',x,z});
  Object.assign(a,{monsterVariant:variant,hp:profile.hp,maxHp:profile.hp,radius:profile.radius});
 }else a=g.spawnUnit(1,{x,z,weapon:type==='heavy'?'Gatling':'AK',...(type==='heavy'?{supportRole:'heavy'}:{})});
 a.trainingDummy=true;a.trainingType=type;a.trainingNumber=i+1;
 a.trainingTrack={x,z,dx,dz,rate:t.options.speed,sign:i%2?-1:1};
 t.targets.push(a);
}
function layout(g,t){
 const {course,target,speed,range}=t.options,mixed=target==='mixed';
 if(course==='armor'){
  place(g,t,'tank',0,0,0,140);
  place(g,t,'armor',240,-425,300,0);
  place(g,t,'armor',-140,435,260,0);
 }else if(course==='crowd'||course==='support'){
  const support=course==='support',big=!support&&['armor','tank'].includes(target);
  const rows=big?4:5,cols=big?2:support?5:4;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const type=support?(col===2&&row%2===0?row===2?'tank':'armor':col===0&&row===2?'heavy':'infantry'):
    mixed?['infantry','infantry','heavy','monster','infantry'][(row+col*3)%5]:target;
   const spread=big?600:support?275:147;
   const dz=(row-(rows-1)/2)*(big?300:support?259:174);
   const offset=(col-(cols-1)/2)*spread+(row%2?28:-28);
   place(g,t,type,offset,dz+(big?0:((row*11+col*7)%3-1)*33),0,speed?(support?54:68):0);
  }
 }else if(course==='free'&&mixed&&!speed){
  // Retain the original protected target and its real wall for penetration tests.
  const {x,z}=t.origin;
  g.covers.push({id:'training-wall',type:'terrain',battlefieldKind:'building',terrainSolid:true,indestructible:true,blocksProjectiles:true,
   x:x+range+80,z:z+325,w:92,d:144,h:110});
  place(g,t,'tank',0,0);place(g,t,'infantry',-110,-236);place(g,t,'heavy',280,325);
 }else{
  const types=mixed?['infantry','heavy','armor']:[target,target,target];
  place(g,t,types[0],0,0,0,speed?195:0);
  place(g,t,types[1],210,-430,speed?270:0,0);
  place(g,t,types[2],110,446,speed?230:0,0);
 }
}
export function buildRange(g){
 const o=drillOptions(g.config),origin={x:g.width/2-720,z:g.depth/2};
 g.covers.length=0;g.rearDefenses=[];g.supplyStations=[];
 g.state.facility=null;g.sightLimit=Infinity;
 const t=g.training={options:o,origin,course:o.course,diagnostics:o.diagnostics,targets:[],crew:[],
  lastContact:null,lastDamage:null,phase:'ready',remaining:60,startedAt:null,best:0,
  stats:{shots:0,hits:0,accuracy:0,damage:0,kills:0,dps:0,score:0,elapsed:0}};
 const {x,z}=origin;
 const me=crew(g,t,o.role,x,z);
 // Each standby unit stays on its own pad. Timed rounds only field the chosen unit.
 if(!o.challenge){
  if(o.role!=='rifle')crew(g,t,'rifle',x-63,z-245);
  if(o.role!=='heavy')crew(g,t,'heavy',x-406,o.role==='leviathan'?z+228:z-65);
  if(o.role!=='tank'&&o.role!=='leviathan')crew(g,t,'tank',x-248,z+230);
  if(o.role!=='armor')crew(g,t,'armor',x-130,z+480);
 }
 layout(g,t);
 g.state.support.points[0]=99999;
 for(const kind of Object.keys(g.state.support.readyAt[0])){
  g.state.support.readyAt[0][kind]=0;g.state.support.autoEnabled[0][kind]=false;
 }
 g.control(me);return t;
}
export function trainingControl(g,a){
 const t=g.training;
 if(!t||!a.trainingRole)return;
 t.options.role=a.trainingRole;
 if(a.kind==='human')t.options.weapon=a.weapon;
}
export {beginDrill};
export function noteDamage(g,attacker,a,kind,damage,direct){
 const t=g.training;
 if(!t||!a.trainingDummy||!attacker||attacker.team===a.team||!(damage>0)||t.phase==='complete')return;
 beginDrill(g);
 const s=t.stats;
 s.damage+=damage;
 // Keep a short burst together so a pellet fan has a single readable value.
 const prev=a.trainingImpact;
 if(prev&&g.time-prev.first<.14){
  prev.hp+=damage;prev.direct||=direct;prev.at=g.time;
 }else a.trainingImpact={first:g.time,at:g.time,hp:damage,direct};
 if(!a.trainingDefeated&&(a.hp<=0||a.state==='wounded'||a.state==='death')){
  s.kills++;a.trainingDefeated=true;
 }
 s.score=Math.floor(s.damage/10)+s.kills*100;
 if(t.lastDamage?.time!==g.time||!t.lastDamage.direct||direct)t.lastDamage={kind,damage,direct,time:g.time};
}
export function refillTraining(g){
 if(!g.training||g.training.options.challenge)return false;
 const a=g.player;
 if(a){
  a.hp=a.maxHp;a.cooldown=0;a.grenadeCooldown=0;a.reloadTime=0;a.action=null;
  if(a.kind==='human'){
   g.equip(a,a.weapon);
   a.grenades=a.supportRole?0:3;a.medkits=a.supportRole?1:2;
   if(!a.mounted)g.setAnim(a,'idle');
  }
  for(const gun of [a.cannon,a.coax,...(a.autocannons??[]),...(a.levGuns??[])])if(gun){
   gun.cooldown=0;gun.shotSpread=null;gun.ammo=gun.magSize??99999;
  }
  if(a.autocannons)a.autocannonCooldown=0;
 }
 for(const k of Object.keys(g.state.support.readyAt[0]))g.state.support.readyAt[0][k]=0;
 return true;
}
function revive(g,a){
 for(const k of ['trainingRecoverAt','trainingDefeated','trainingImpact','wreckVisualAge','wreckEffectsAge','wreckLife','destroyed','deathAt','casualty',
  'toss','burning','thermobaricLaunch','disabledUntil','bannerGas','swarmMark','t90TeamFireMark','moduleHit','pressure','lastInjury'])delete a[k];
 const i=g.armorWrecks.indexOf(a);if(i>=0)g.armorWrecks.splice(i,1);
 g.incendiaryBurning.delete(a);
 Object.assign(a,{hp:a.maxHp,state:'idle',deadTime:0,downTime:0,bleedTime:0,h:0,animTime:0,velocity:{x:0,z:0,h:0}});
 if(a.kind==='armor')a.life=Infinity;
 g.setAnim(a,'idle');
}
function advanceTarget(g,a,dt){
 const track=a.trainingTrack;
 if(a.hp<=0||a.state==='death'||a.state==='wounded'){
  a.trainingRecoverAt??=g.time+2;
  if(g.time+1e-8<a.trainingRecoverAt)return;
  revive(g,a);
 }
 a.h=0;
 if(!track.rate||(!track.dx&&!track.dz)||a.disabledUntil>g.time)return;
 const travel=Math.hypot(track.dx,track.dz),phase=(g.time*track.rate/travel)%4;
 const k=track.sign*(phase<1?phase:phase<3?2-phase:phase-4);
 const x=track.x+track.dx*k,z=track.z+track.dz*k;
 const vx=x-a.x,vz=z-a.z;
 a.x=x;a.z=z;a.moving=true;a.running=true;
 if(a.cannon){
  a.movementDirection=Math.sign(vx||vz);
  a.trackDistance=(a.trackDistance??0)+Math.hypot(vx,vz);
 }else if(a.kind==='human'){
  if(vx)a.facing=Math.sign(vx);
  advanceInfantryGait(a,vx,vz);
  g.setAnim(a,'run');
 }else g.setAnim(a,'run');
}
export function advanceTraining(g,dt){
 const t=g.training;
 if(!t||t.phase==='complete')return;
 for(const a of t.targets)advanceTarget(g,a,dt);
 if(t.phase!=='running')return;
 const elapsed=g.time-t.startedAt;
 t.stats.elapsed=t.options.challenge?Math.min(60,elapsed):elapsed;
 t.stats.dps=t.stats.damage/Math.max(.25,t.stats.elapsed);
 if(!t.options.challenge)return;
 t.remaining=Math.max(0,60-elapsed);
 if(t.remaining<=1e-8){
  t.phase='complete';t.remaining=0;t.stats.elapsed=60;g.state.paused=true;
 }
}
