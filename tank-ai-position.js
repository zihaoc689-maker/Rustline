import {WEAPONS} from './arsenal.js';
import {armoredFiringPoint,weaponRange} from './ballistics.js';
import {swarmMarked} from './ultimate-air-swarm.js';
import {infantryFiringPoint} from './infantry-silhouette.js';
import {clamp,distance} from './catalog.js';
import {leopardCalibrationReady,t90AlliedFireTargets,VEHICLE_PASSIVE_RULES} from './faction-support.js';
import {unitBaseAnchor} from './fortifications.js';
import {vehicleAimWithinArc} from './vehicle-aim.js';

const armored=unit=>unit.kind==='tank'||unit.vehicleKind==='bradley';
const available=unit=>unit.hp>0&&(unit.h??0)<=100&&!['death','wounded','ride'].includes(unit.state);
const ARMOR_SPACING=Object.freeze({GAP:250,LANE_STEP:230,PENALTY:2.6,NUDGE_THRESHOLD:225});
export const HORDE_ARMOR_RULES=Object.freeze({CLEARANCE:300,ESCAPE_DISTANCE:385,CLUSTER_RADIUS:230,TOWER_RADIUS:1600});
const hordeTactics=new WeakMap();

function hordeContacts(game){
 const tower=game.state?.signalTower;
 if(!game.coalition||!tower||tower.hp<=0)return null;
 let contacts=hordeTactics.get(game);
 if(contacts?.time===game.time&&contacts.units===game.units&&contacts.count===game.units.length&&contacts.tower===tower)return contacts;
 const {CLUSTER_RADIUS}=HORDE_ARMOR_RULES;
 const monsters=game.units.filter(u=>u.kind==='monster'&&u.team!==tower.team&&available(u));
 const cells=new Map(),scores=new Map();
 for(const monster of monsters){
  const key=`${Math.floor(monster.x/CLUSTER_RADIUS)},${Math.floor(monster.z/CLUSTER_RADIUS)}`;
  const cell=cells.get(key);
  if(cell)cell.push(monster);else cells.set(key,[monster]);
 }
 contacts={time:game.time,units:game.units,count:game.units.length,tower,monsters,cells,scores};
 hordeTactics.set(game,contacts);
 return contacts;
}

/** Prefer a concentrated horde, with extra weight for direct threats to the tower. */
export function hordeArmorTargetOrder(game,vehicle,fallback){
 const contacts=hordeContacts(game);
 if(!contacts||vehicle.team!==contacts.tower.team)return fallback;
 const {tower,cells,scores}=contacts,{CLUSTER_RADIUS,TOWER_RADIUS}=HORDE_ARMOR_RULES;
 const score=unit=>{
  if(unit.kind!=='monster')return 0;
  if(scores.has(unit))return scores.get(unit);
  const x=Math.floor(unit.x/CLUSTER_RADIUS),z=Math.floor(unit.z/CLUSTER_RADIUS);
  let density=0;
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(const neighbor of cells.get(`${x+dx},${z+dz}`)??[]){
   if(neighbor!==unit&&distance(unit,neighbor)<=CLUSTER_RADIUS)density++;
  }
  const toTower=distance(unit,tower);
  const value=2.25*Math.min(8,density)+12*Math.max(0,1-toTower/TOWER_RADIUS)+6*Math.max(0,1-toTower/400);
  scores.set(unit,value);
  return value;
 };
 return (a,b)=>score(b)-score(a)||fallback(a,b);
}

// Return the reachable length of one straight leg before it crosses the horde's
// contact boundary. A vehicle already inside can move away from each threat.
function hordeLegLength(vehicle,dx,dz,monsters,radius){
 const length=Math.hypot(dx,dz),ax=dx/length,az=dz/length;
 let safe=length;
 for(const monster of monsters){
  if(!available(monster))continue;
  const x=monster.x-vehicle.x,z=monster.z-vehicle.z,along=x*ax+z*az;
  if(along<=0)continue;
  const cross=x*az-z*ax;
  if(Math.abs(cross)>=radius)continue;
  const entry=Math.max(0,along-Math.sqrt(radius*radius-cross*cross));
  safe=Math.min(safe,Math.max(0,entry-.01));
 }
 return safe;
}

export function limitHordeArmorMotion(game,vehicle,step){
 const contacts=hordeContacts(game);
 if(!contacts||vehicle.team!==contacts.tower.team)return step;
 const length=Math.hypot(step.x,step.z);
 if(length<1e-8)return step;
 const safe=hordeLegLength(vehicle,step.x,step.z,contacts.monsters,HORDE_ARMOR_RULES.CLEARANCE);
 if(safe>=length)return step;
 return {...step,x:step.x*safe/length,z:step.z*safe/length,blocked:true};
}

/** Keep a defensive buffer, and find a traversable way out when monsters close in. */
export function hordeArmorSteering(game,vehicle,goal,withdraw=false){
 const contacts=hordeContacts(game);
 if(!contacts||vehicle.team!==contacts.tower.team)return {point:goal,reverse:withdraw};
 const {CLEARANCE,ESCAPE_DISTANCE}=HORDE_ARMOR_RULES,{monsters,tower}=contacts;
 const nearby=monsters.filter(monster=>available(monster)&&distance(vehicle,monster)<=1050);
 const clearance=point=>nearby.reduce((min,monster)=>Math.min(min,distance(point,monster)),Infinity);
 const nearest=clearance(vehicle);
 const dx=goal?goal.x-vehicle.x:0,dz=goal?goal.z-vehicle.z:0,length=Math.hypot(dx,dz);
 const safe=length>0?hordeLegLength(vehicle,dx,dz,nearby,CLEARANCE+30):0;
 if(length>0&&safe>=Math.min(length,42)){
  const point=safe<length?{x:vehicle.x+dx*safe/length,z:vehicle.z+dz*safe/length}:goal;
  return {point,reverse:withdraw};
 }
 if(nearest>=ESCAPE_DISTANCE&&!withdraw)return {point:null,reverse:false};
 if(!nearby.length)return {point:goal,reverse:withdraw};
 const cached=vehicle.hordeEscape;
 if(cached?.point&&cached.until>game.time&&distance(vehicle,cached.point)>18&&
    hordeLegLength(vehicle,cached.point.x-vehicle.x,cached.point.z-vehicle.z,nearby,CLEARANCE)>=distance(vehicle,cached.point)-1){
  return {point:cached.point,reverse:(cached.point.x-vehicle.x)*vehicle.direction<0};
 }
 if(cached?.until>game.time&&!cached.point)return {point:null,reverse:withdraw};
 const bearing=goal?Math.atan2(dz,dx):Math.atan2(tower.z-vehicle.z,tower.x-vehicle.x);
 const crowding=armorCrowding(game,vehicle);
 const candidates=Array.from({length:8},(_,index)=>bearing+index*Math.PI/4).map(angle=>({
  x:clamp(vehicle.x+Math.cos(angle)*250,vehicle.radius,game.width-vehicle.radius),
  z:clamp(vehicle.z+Math.sin(angle)*250,vehicle.radius,game.depth-vehicle.radius),
 })).map(point=>({point,gap:clearance(point)})).filter(({gap})=>gap>nearest+8)
  .sort((a,b)=>(Math.min(b.gap,ESCAPE_DISTANCE+110)-crowding(b.point))-(Math.min(a.gap,ESCAPE_DISTANCE+110)-crowding(a.point))||
   (goal?distance(a.point,goal)-distance(b.point,goal):0));
 for(const {point} of candidates){
  const step=game.route(vehicle,point)[0],gap=step&&distance(vehicle,step);
  if(gap>18&&hordeLegLength(vehicle,step.x-vehicle.x,step.z-vehicle.z,nearby,CLEARANCE)>=gap-1){
   vehicle.hordeEscape={point:step,until:game.time+.65};
   return {point:step,reverse:(step.x-vehicle.x)*vehicle.direction<0};
  }
 }
 vehicle.hordeEscape={point:null,until:game.time+.35};
 return {point:null,reverse:withdraw};
}

/** Price both occupied space and destinations already chosen by other friendly hulls. */
export function armorCrowding(game,vehicle,combatants=game.combatants?.()||game.units){
 const formation=combatants.filter(unit=>unit.id!==vehicle.id&&unit.team===vehicle.team&&armored(unit)&&available(unit))
  .map(unit=>({unit,destination:unit.id===game.playerId?null:unit.roamPlan?.path?.at(-1)??unit.rally?.path?.at(-1)??
   unit.roam?.path?.at(-1)??unit.order?.tankPath?.at(-1)??unit.navPath?.at(-1)}));
 const deficit=(point,other)=>Math.max(0,ARMOR_SPACING.GAP-Math.hypot((point.x-other.x)*.74,point.z-other.z));
 return point=>formation.reduce((sum,{unit,destination})=>sum+Math.max(deficit(point,unit),
  destination?deficit(point,destination)*.85:0)*ARMOR_SPACING.PENALTY,0);
}

export const armorNeedsRoom=(vehicle,crowding)=>crowding(vehicle)>ARMOR_SPACING.NUDGE_THRESHOLD;

export function armorLanePoints(game,vehicle,goal,steps=2){
 const radius=vehicle.radius;
 return Array.from({length:1+steps*2},(_,index)=>{
  const offset=Math.ceil(index/2)*(index%2?-1:1)*ARMOR_SPACING.LANE_STEP;
  return {x:clamp(goal.x,radius,game.width-radius),z:clamp(goal.z+offset,radius,game.depth-radius)};
 });
}

// Score a stop using the same pivot and target center as the firing mount.
// A hull-centered estimate can leave the gun parked just outside its arc.
export function leopardAimWithinArc(game,tank,point,enemy){
 const actor=tank.cannon;
 const target=armoredFiringPoint(enemy)??infantryFiringPoint(game,actor,enemy)??enemy;
 if(point===tank)return vehicleAimWithinArc(actor,target);
 const {x,z}=point;
 const vehicle={x,z,referenceGroundModel:tank.referenceGroundModel,direction:Math.sign(x-tank.x)||tank.direction};
 return vehicleAimWithinArc({x,z,weapon:actor.weapon,tankBoreFaction:actor.tankBoreFaction,
  referenceVehicle:actor.referenceVehicle?vehicle:undefined},target);
}

const firingLane=(game,tank,point,enemy)=>{
 const origin={x:point.x,z:point.z,team:tank.team,weapon:tank.cannon.weapon};
 const withinArc=tank.supportFaction==='eu'?leopardAimWithinArc(game,tank,point,enemy):vehicleAimWithinArc(origin,enemy);
 return withinArc&&!game.lineBlocked(origin,enemy);
};
export const LEOPARD_ADVANCE_RULES=Object.freeze({
 LEG_DISTANCE:310,
 FIRING_STOP_SECONDS:3,
 CALIBRATED_STOP_SECONDS:7.5,
 APPROACH_STOP_SECONDS:1.5,
 CLOSE_DEFENSE_DISTANCE:650,
});

function shortenPath(start,path,limit){
 const leg=[];
 let from=start;
 for(const point of path){
  const segment=distance(from,point);
  if(segment>limit){
   const fraction=limit/segment;
   leg.push({x:from.x+(point.x-from.x)*fraction,z:from.z+(point.z-from.z)*fraction});
   break;
  }
  leg.push(point);
  limit-=segment;
  if(limit<=0)break;
  from=point;
 }
 return leg;
}

function choosePath(game,tank,points,cost,{anchor,radius,forward,charge,maxTravel,preferStop}){
 const crowding=armorCrowding(game,tank),score=point=>cost(point)+crowding(point);
 const clampPoint=point=>{
  const length=anchor?distance(anchor,point):0;
  const fraction=length>radius-18?(radius-18)/length:1;
  const x=anchor?anchor.x+(point.x-anchor.x)*fraction:point.x;
  const z=anchor?anchor.z+(point.z-anchor.z)*fraction:point.z;
  return {x:clamp(x,tank.radius,game.width-tank.radius),z:clamp(z,tank.radius,game.depth-tank.radius)};
 };
 const allowed=point=>!charge||(point.x-tank.x)*forward>=-1;
 const stay=score(tank),seen=new Set();
 const candidates=points.map(clampPoint).filter(point=>{
  const key=`${Math.round(point.x)}:${Math.round(point.z)}`;
  if(seen.has(key)||!allowed(point)||distance(tank,point)<22)return false;
  seen.add(key);
  return true;
 }).map(point=>({point,value:score(point)+distance(tank,point)*.12}))
  .filter(candidate=>candidate.value<stay-15).sort((a,b)=>a.value-b.value);
 let alternative=null;
 for(const {point} of candidates.slice(0,4)){
  const path=game.route(tank,point),end=path.at(-1);
  if(!end||distance(tank,end)<22||!allowed(end))continue;
  if(anchor&&!path.every(step=>distance(step,anchor)<=radius))continue;
  if(score(end)+distance(tank,end)*.12>=stay-15)continue;
  const leg=maxTravel?shortenPath(tank,path,maxTravel):path;
  if(!preferStop||preferStop(leg.at(-1)))return leg;
  alternative??=leg;
 }
 return alternative??[];
}

export function tankSpacingPath(game,tank,options={}){
 if(!armorNeedsRoom(tank,armorCrowding(game,tank)))return [];
 return choosePath(game,tank,armorLanePoints(game,tank,tank,1),point=>distance(tank,point)*.4,options);
}

function lanePoints(goal,tank,enemy,forward){
 const front=tank.x+forward*220;
 return [
  goal,{x:goal.x,z:enemy.z},{x:goal.x,z:tank.z},
  {x:goal.x,z:goal.z-180},{x:goal.x,z:goal.z+180},
  {x:goal.x,z:goal.z-360},{x:goal.x,z:goal.z+360},
  {x:front,z:tank.z-190},{x:front,z:tank.z+190},
 ];
}

function infantryEscort(game,tank,enemy,forward){
 const rear=unitBaseAnchor(game,tank);
 let lead=null,best=Infinity;
 for(const unit of game.units){
  if(unit.kind!=='human'||unit.team!==tank.team||!available(unit)||unit.garrisonRole||unit.mounted||unit.order?.kind==='retreat')continue;
  if(game.coalition&&unit.ownerFaction!==tank.ownerFaction)continue;
  const range=distance(tank,unit),progress=(unit.x-tank.x)*forward;
  if(range>1250||progress<-260||(unit.x-rear.x)*forward<350||distance(enemy,unit)>distance(enemy,tank)+210)continue;
  const value=distance(enemy,unit)*.6+range*.4;
  if(value<best){lead=unit;best=value;}
 }
 return lead;
}

function abramsPath(game,tank,target,options){
 const {forward,charge}=options;
 const escort=infantryEscort(game,tank,target,forward);
 if(!escort&&!charge)return null;
 const facing=Math.sign(target.x-tank.x)||forward;
 const lead=escort?escort.x*forward+(charge?125:75):0;
 const goal=escort&&facing===forward
  ?{x:Math.min(lead,target.x*forward-365)*forward,z:escort.z}
  :{x:target.x-facing*700,z:escort?.z??target.z};
 const cost=point=>distance(point,goal)+(escort?Math.max(0,distance(point,escort)-220)*.65:0)
  +Math.max(0,350-distance(point,target))*2.6+(firingLane(game,tank,point,target)?0:165);
 return choosePath(game,tank,lanePoints(goal,tank,target,forward),cost,options);
}

function leopardAdvance(game,tank,target,options){
 const {anchor,charge,forward}=options;
 const currentPath=charge?tank.order?.tankPath:anchor?tank.rally?.path:tank.roam?.path;
 // Keep following the chosen leg. Replanning mid-leg would move the stopping point forward.
 if(currentPath?.length&&tank.stationaryTime<.25)return currentPath;
 const planning={...options,maxTravel:LEOPARD_ADVANCE_RULES.LEG_DISTANCE};
 if(!target){
  const goal={x:game.width/2,z:tank.z};
  if((goal.x-tank.x)*forward<=45||tank.stationaryTime<LEOPARD_ADVANCE_RULES.APPROACH_STOP_SECONDS)return [];
  return choosePath(game,tank,lanePoints(goal,tank,goal,forward),point=>distance(point,goal),planning);
 }

 const limit=weaponRange(tank.cannon,WEAPONS.AbramsCannon);
 const separation=distance(tank,target);
 const defending=separation<LEOPARD_ADVANCE_RULES.CLOSE_DEFENSE_DISTANCE;
 const clear=firingLane(game,tank,tank,target);
 const preferred=defending?LEOPARD_ADVANCE_RULES.CLOSE_DEFENSE_DISTANCE+130:limit*(armored(target)?.60:.48);
 if(clear&&!defending&&separation<=preferred+45)return [];
 const hasShot=clear&&game.aiCanAcquire(tank,target,limit,separation);
 const hold=!hasShot?LEOPARD_ADVANCE_RULES.APPROACH_STOP_SECONDS:
  leopardCalibrationReady(tank)?LEOPARD_ADVANCE_RULES.CALIBRATED_STOP_SECONDS:LEOPARD_ADVANCE_RULES.FIRING_STOP_SECONDS;
 if(!defending&&tank.stationaryTime+1e-9<hold)return [];

 const facing=Math.sign(target.x-tank.x)||forward;
 const goal={x:target.x-facing*preferred,z:target.z};
 const cost=point=>{
  const range=distance(point,target);
  return Math.abs(range-preferred)*.85+Math.max(0,LEOPARD_ADVANCE_RULES.CLOSE_DEFENSE_DISTANCE-range)*2
   +Math.max(0,range-limit)*1.5+(firingLane(game,tank,point,target)?0:540);
 };
 const points=lanePoints(goal,tank,target,forward);
 points.push({x:tank.x,z:tank.z-280},{x:tank.x,z:tank.z+280});
 if(separation<=limit+LEOPARD_ADVANCE_RULES.LEG_DISTANCE){
  planning.preferStop=point=>distance(point,target)<=limit&&firingLane(game,tank,point,target);
 }
 return choosePath(game,tank,points,cost,planning);
}

function t90Partner(game,tank,target){
 const radius=VEHICLE_PASSIVE_RULES.t90TeamFireAllyRadius;
 let partner=null,best=Infinity;
 for(const unit of [...game.units,...game.supports]){
  if(unit===tank||unit.team!==tank.team||!armored(unit)||!available(unit)||unit.repairRoute?.phase==='withdraw'
   ||unit.order?.kind==='retreat'||['reversing','finished'].includes(unit.phase))continue;
  const gap=distance(tank,unit);
  if(gap>radius*1.4||distance(unit,target)>distance(tank,target)+360)continue;
  const value=gap+.35*distance(unit,target);
  if(value<best){partner=unit;best=value;}
 }
 return partner;
}

function t90Path(game,tank,target,options){
 const {charge,forward,slot}=options;
 const partner=t90Partner(game,tank,target);
 if(!charge&&!partner&&!armored(target))return null;
 const preferred=partner?880:760,facing=Math.sign(target.x-tank.x)||forward;
 const allyDepth=partner&&(partner.z-target.z);
 const defaultSide=Math.abs(allyDepth)>30?Math.sign(allyDepth):Math.sign(tank.z-target.z)||1;
 const side=slot==null?defaultSide:slot%2?1:-1;
 const depth=partner?clamp(partner.z+side*110,target.z-230,target.z+230):target.z;
 const goal={x:target.x-facing*preferred,z:depth};
 const cost=point=>{
  const range=distance(point,target);
  return Math.abs(range-preferred)*.77+Math.max(0,445-range)*2.4
   +Math.abs(point.z-depth)*.32+(partner?Math.max(0,distance(point,partner)-560)*.52:0)
   +(firingLane(game,tank,point,target)?0:390);
 };
 return choosePath(game,tank,lanePoints(goal,tank,target,forward),cost,options);
}

function pacificTankPath(game,tank,target,options){
 const preferred=options.charge?560:725;
 const facing=Math.sign(target.x-tank.x)||options.forward;
 const goal={x:target.x-facing*preferred,z:target.z};
 const points=lanePoints(goal,tank,target,options.forward);
 const cost=point=>{
  const range=distance(point,target),line=firingLane(game,tank,point,target);
  return Math.abs(range-preferred)*.45+Math.max(0,445-range)*1.65+(line?0:450);
 };
 return choosePath(game,tank,points,cost,options);
}

/** null delegates to the general tank behavior; an empty route holds the chosen position. */
export function tankStylePath(game,tank,enemies,{targetOrder,anchor=null,radius=280,charge=false,slot}={}){
 if(game.usesLegacyFactions)return null;
 const faction=tank.supportFaction;
 if(faction!=='ru'&&faction!=='eu'&&faction!=='us'&&faction!=='wp')return null;
 const forward=tank.team?-1:1;
 const reach=weaponRange(tank.cannon,WEAPONS.AbramsCannon);
 const contacts=enemies.filter(enemy=>(!charge||(enemy.x-tank.x)*forward>=0)
  &&(!anchor||distance(anchor,enemy)<=reach*(swarmMarked(game,tank.team,enemy)?1.25:1)+radius)&&game.aiCanAcquire(tank,enemy));
 const options={anchor,radius,forward,charge,slot};
 if(!contacts.length)return faction==='eu'&&charge?leopardAdvance(game,tank,null,options):null;
 let focused;
 if(faction==='ru'){
  const mark=tank.t90TeamFireMark,streak=tank.t90TeamFireStreak;
  const shared=t90AlliedFireTargets(game,tank);
  const slowed=tank.t90SlowTargetUntil>game.time?contacts.find(enemy=>enemy.id===tank.t90SlowTargetId):null;
  const focusIds=[
   ...shared,
   slowed&&!t90Partner(game,tank,slowed)?slowed.id:null,
   mark?.until>game.time?mark.targetId:null,
   streak?.times.some(time=>game.time-time<VEHICLE_PASSIVE_RULES.t90TeamFireWindow)?streak.targetId:null,
  ];
  focused=focusIds.map(id=>contacts.find(enemy=>enemy.id===id)).find(Boolean);
 }
 const target=focused||contacts.sort(targetOrder??((a,b)=>distance(tank,a)-distance(tank,b)))[0];
 if(faction==='us')return abramsPath(game,tank,target,options);
 if(faction==='eu')return leopardAdvance(game,tank,target,options);
 if(faction==='wp')return pacificTankPath(game,tank,target,options);
 return t90Path(game,tank,target,options);
}
