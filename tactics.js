import {retreatThreshold} from './veterancy.js';
import {clamp,distance} from './catalog.js';
import {WEAPONS} from './arsenal.js';
import {COALITION_FACTIONS,COALITION_INFANTRY_CAP} from './battle-rules.js';

// Offensive tactical policy: press useful range, preserve emergency withdrawal.
export const TUNING=Object.freeze({
 MOVEMENT_MULTIPLIER:1.25,
 DECISION_INTERVAL:.3,
 MIN_DECISION_TIME:.9,
 TACTICAL_RADIUS:620,
 BURST_REST_MIN:.25,
 BURST_REST_MAX:.65,
 RETREAT_HEALTH:.22,
 RECOVER_HEALTH:.42,
 OUTNUMBERED_RATIO:2.4,
 PREFERRED_RIFLE_RANGE:360,
 PREFERRED_SHOTGUN_RANGE:205,
 HUMAN_RUSH_CHANCE:.22,
 MONSTER_RUSH_CHANCE:.6,
 RUSH_COOLDOWN_MIN:4.5,
 RUSH_COOLDOWN_MAX:6,
 RUSH_DURATION:3,
 RUSH_DISTANCE_MIN:150,
 RUSH_DISTANCE_MAX:460,
});
const ready=u=>u.hp>0&&u.state!=='death'&&u.state!=='ride'&&u.state!=='wounded';
function strength(u){return (u.kind==='monster'?1.7:u.faction==='Bandit'?1.35:u.mounted?1.3:1)*clamp(u.hp/u.maxHp,.2,1);}

export const infantryTacticsEnabled=(game,u)=>!game.usesLegacyFactions&&u.kind==='human'&&ready(u)&&!u.supportRole&&
 !u.player&&u.id!==game.playerId&&!u.mounted&&!u.garrisonRole&&!WEAPONS[u.weapon]?.melee;

const INFANTRY_INTERVAL=120;
export function spacedInfantryAdvance(game,u,goal){
 if(!infantryTacticsEnabled(game,u)||u.covering)return goal;
 let move=0;
 for(const ally of game.nearbyAllies?.(u,INFANTRY_INTERVAL)??game.units){
  if(ally===u||ally.team!==u.team||ally.kind!=='human'||!ready(ally)||ally.mounted)continue;
  if(Math.abs(u.x-ally.x)>=INFANTRY_INTERVAL||Math.abs(u.z-ally.z)>=INFANTRY_INTERVAL)continue;
  const separation=distance(u,ally);if(separation>=INFANTRY_INTERVAL)continue;
  const side=Math.sign(u.z-ally.z)||Math.sign(u.id-ally.id);
  move+=side*(INFANTRY_INTERVAL-separation)*2.5;
 }
 return move?{x:goal.x,z:clamp(goal.z+clamp(move,-INFANTRY_INTERVAL,INFANTRY_INTERVAL),u.radius+8,game.depth-u.radius-8)}:goal;
}

export const INFANTRY_AIRSTRIKE_REACTION_SECONDS=2;
const infantryThreats=new WeakMap(),infantryWarningClocks=new WeakMap();
function addWarningZone(zones,source,team){
 const {x,z,width,depth,radius}=source;
 zones.push({x,z,width,depth,radius,team,warningSource:source});
}
function infantryDangerZones(game,team){
 let frame=infantryThreats.get(game);
 if(!frame||frame.state!==game.state||frame.time!==game.time){
  const zones=(game.incendiaryZones??[]).filter(zone=>zone.life>0);
  for(const u of game.state?.ultimates??[]){
   if(u.kind!=='rolling'||u.phase==='finished')continue;
   // The middle lane passes first. Share the reaction clock, but release
   // each lane separately once the last impact in that strip has passed.
   if(u.age>=u.warning+u.runSeconds)continue;
   for(const p of u.planes){
    if(u.age>=p.impactEnd)continue;
    const lead=2*Math.abs(p.speed);
    zones.push({x:p.sweepX+u.dir*lead/2,z:p.z,width:lead+2*u.bombRadius,
     depth:game.depth/3+2*u.bombRadius,team:u.team,warningSource:u});
   }
  }
  for(const support of game.supports){
   const {kind,age,areas,planes,projectiles,impacted,fireEnd}=support;
   if(kind==='banner-mist'&&age<support.endsAt){addWarningZone(zones,support,support.team);continue;}
   if(kind==='missile'&&!impacted){addWarningZone(zones,support,support.team);continue;}
   if(kind==='a10'&&(age<(planes?.at(-1)?.attackEnd??0)||projectiles?.length||
      planes?.some(plane=>plane.clusterDrops<plane.clusterTargets?.length))||
      kind==='incendiary'&&fireEnd!=null&&(age<fireEnd||projectiles?.some(p=>p.kind==='cannon'||p.kind==='rocket'))){addWarningZone(zones,support,support.team);continue;}
   if(kind==='incendiary'&&areas)for(const area of areas){
    if(!area.impacted||support.attackPattern==='thermobaric'&&!area.waveComplete)addWarningZone(zones,area,support.team);
   }
  }
  frame={state:game.state,time:game.time,zonesByTeam:new Map(),zones};
  infantryThreats.set(game,frame);
 }
 if(!frame.zonesByTeam.has(team))frame.zonesByTeam.set(team,frame.zones.filter(zone=>zone.team!==team));
 return frame.zonesByTeam.get(team);
}

// Preserve an active warning's individual reaction window across a save.
// Keeping only live references avoids retaining every strike in a long game.
export function captureWarnings(game){
 const active=new Set([0,1].flatMap(team=>infantryDangerZones(game,team).map(z=>z.warningSource).filter(Boolean)));
 if(!active.size)return [];
 const result=[];
 for(const u of game.units){
  const clock=infantryWarningClocks.get(u);
  if(clock?.state!==game.state)continue;
  const times=[];
  for(const source of active)if(clock.noticedAt.has(source))times.push([source,clock.noticedAt.get(source)]);
  if(times.length)result.push([u,clock.lastCheckAt,times]);
 }
 return result;
}
export function restoreWarnings(game,timers){
 for(const [u,lastCheckAt,times] of timers??[])infantryWarningClocks.set(u,{state:game.state,lastCheckAt,noticedAt:new WeakMap(times)});
}

const rectangleZone=zone=>Number.isFinite(zone.width)&&Number.isFinite(zone.depth);
function dangerContains(zone,p,pad){
 return rectangleZone(zone)?Math.abs(p.x-zone.x)<zone.width/2+pad&&Math.abs(p.z-zone.z)<zone.depth/2+pad:
  Math.hypot(p.x-zone.x,p.z-zone.z)<zone.radius+pad;
}

function crossesDanger(zone,from,to,pad){
 const dx=to.x-from.x,dz=to.z-from.z;
 if(!rectangleZone(zone)){
  const squared=dx*dx+dz*dz;
  const t=squared?clamp(((zone.x-from.x)*dx+(zone.z-from.z)*dz)/squared,0,1):0;
  return dangerContains(zone,{x:from.x+dx*t,z:from.z+dz*t},pad);
 }
 let near=0,far=1;
 for(const [p,d,center,half] of [[from.x,dx,zone.x,zone.width/2+pad],[from.z,dz,zone.z,zone.depth/2+pad]]){
  if(Math.abs(d)<1e-8){if(Math.abs(p-center)>=half)return false;continue;}
  const enter=(center-half-p)/d,leave=(center+half-p)/d;
  near=Math.max(near,Math.min(enter,leave));far=Math.min(far,Math.max(enter,leave));
  if(near>=far)return false;
 }
 return true;
}

function infantryReactedDangerZones(game,u,goal){
 const zones=infantryDangerZones(game,u.team);
 if(!zones.length)return zones;
 const now=game.time,pad=u.radius+5,previous=infantryWarningClocks.get(u);
 let clock=previous?.state===game.state&&previous.lastCheckAt<=now?previous:null;
 if(clock)clock.lastCheckAt=now;
 return zones.filter(zone=>{
  const source=zone.warningSource;
  if(!source)return true; // Fire already on the ground remains an immediate hazard.
  if(source.kind==='rolling')return source.age+1e-9>=INFANTRY_AIRSTRIKE_REACTION_SECONDS;
  const noticedAt=clock?.noticedAt.get(source);
  if(noticedAt!==undefined)return now+1e-9>=noticedAt+INFANTRY_AIRSTRIKE_REACTION_SECONDS;
  if(goal?crossesDanger(zone,u,goal,pad):dangerContains(zone,u,pad)){
   // Each soldier notices each warning independently, including warnings across its path.
   if(!clock){
    clock={state:game.state,lastCheckAt:now,noticedAt:new WeakMap()};
    infantryWarningClocks.set(u,clock);
   }
   clock.noticedAt.set(source,now);
  }
  return false;
 });
}

/** Keep AI movement on the safe side of visible strikes and existing flames. */
function boundaryPoints(game,u,zone,pad){
 const extent=pad+27,points=[];
 if(rectangleZone(zone)){
  const w=zone.width/2+extent,d=zone.depth/2+extent;
  for(const sign of [-1,1]){
   points.push({x:zone.x+sign*w,z:clamp(u.z,zone.z-d,zone.z+d)}, {x:clamp(u.x,zone.x-w,zone.x+w),z:zone.z+sign*d});
   for(const vertical of [-1,1])points.push({x:zone.x+sign*w,z:zone.z+vertical*d});
  }
 }else{
  const heading=Math.atan2(u.z-zone.z,u.x-zone.x)+(distance(u,zone)<1?(u.id%8)*Math.PI/4:0);
  for(let i=0;i<8;i++){
   const angle=heading+i*Math.PI/4,radius=zone.radius+extent;
   points.push({x:zone.x+Math.cos(angle)*radius,z:zone.z+Math.sin(angle)*radius});
  }
 }
 return points.map(p=>({x:clamp(p.x,pad,game.width-pad),z:clamp(p.z,pad,game.depth-pad)}));
}

function safeBoundary(game,u,zone,goal,zones,inside){
 const pad=u.radius+5;
 const edges=inside?zones.filter(other=>dangerContains(other,u,pad)):[zone];
 const candidates=edges.flatMap(edge=>boundaryPoints(game,u,edge,pad)).filter(p=>distance(u,p)>15&&!zones.some(other=>dangerContains(other,p,pad)||
  !dangerContains(other,u,pad)&&crossesDanger(other,u,p,pad))&&
  !game.covers.some(cover=>game.blocksCoverFor(cover,u.team)&&Math.abs(p.x-cover.x)<cover.w/2+pad&&Math.abs(p.z-cover.z)<cover.d/2+pad));
 const score=point=>distance(u,point)+(inside?0:distance(point,goal)*1.05);
 candidates.sort((a,b)=>score(a)-score(b));
 if(!inside||!candidates.length)return candidates[0];
 let bestCost=Infinity,best;
 for(const candidate of candidates){
  if(distance(u,candidate)>=bestCost)break;
  const path=game.route(u,candidate);if(!path.length||zones.some(other=>dangerContains(other,path.at(-1),pad)))continue;
  let from=u,cost=0;
  for(const point of path){cost+=distance(from,point);from=point;}
  if(cost<bestCost){bestCost=cost;best=candidate;}
 }
 return best;
}

export function infantrySafeDestination(game,u,goal){
 if(!infantryTacticsEnabled(game,u))return goal;
 const zones=infantryReactedDangerZones(game,u,goal),pad=u.radius+5;
 if(zones.some(zone=>dangerContains(zone,u,pad)))return goal; // Active escape owns this move.
 const blocked=zones.find(zone=>crossesDanger(zone,u,goal,pad));
 if(!blocked)return goal;
 return safeBoundary(game,u,blocked,goal,zones,false);
}

export function infantryRescueSafe(game,u,ally,enemy){
 if(!infantryTacticsEnabled(game,u))return true;
 if(infantryReactedDangerZones(game,u,ally).some(zone=>crossesDanger(zone,u,ally,u.radius+5)))return false;
 return !enemy||distance(enemy,ally)>385||game.lineBlocked(enemy,ally)&&
  (distance(enemy,u)>360||game.lineBlocked(enemy,u));
}

export function updateInfantryEvasion(game,u,dt){
 if(!infantryTacticsEnabled(game,u))return false;
 const zones=infantryReactedDangerZones(game,u),pad=u.radius+5;
 const zone=zones.find(zone=>dangerContains(zone,u,pad));
 if(!zone){
  if(u.infantryEvade){u.infantryEvade=null;u.navPath=[];u.navUntil=0;}
  return false;
 }
 let plan=u.infantryEvade;
 if(!plan||game.time>=plan.retryAt||plan.point&&zones.some(other=>dangerContains(other,plan.point,pad))){
  const point=safeBoundary(game,u,zone,u,zones,true);
  u.infantryEvade=plan={point,retryAt:game.time+(point ? .85 : .22)};
  u.navPath=[];u.navUntil=0;
 }
 u.tacticalState='evade';u.rushTime=0;u.crouched=false;
 if(u.action){u.action=null;u.state=u.reloadTime?'reload':'idle';}
 u.fieldCover=null;u.infantryLeapfrog=null;
 if(u.covering)game.releaseCover(u);
 if(plan.point)game.navigate(u,plan.point,dt,true);
 return true;
}

export const LANE_RULES=Object.freeze({COUNT:6,MARGIN:100,TARGET_HOLD:1.1,CLOSE_THREAT:220,CROWD_RADIUS:110,MAX_CROWD_SHIFT:65});
export const TOWER_DEFENSE_RULES=Object.freeze({RADII:Object.freeze([258,495,620]),GUARD_FRACTION:.25,ARRIVAL:28,LOOKOUT:550,REASSESS_SECONDS:.32,
 PRESSURE_INTERVAL:1.25,PRESSURE_RADIUS:2800,APPROACH_RADIUS:1450,MIN_FRONT_COUNT:6,MIN_LEAD:4,LEAD_FRACTION:.16,SWITCH_FRACTION:.23,
 RESERVE_START_SLOT:15,MAX_REINFORCEMENTS_PER_FACTION:5,MAX_REDEPLOY_FRACTION:.4,
 RESERVE_STAGING_RADIUS:1100,QUIET_FRONT_FRACTION:.8,POST_CLEARANCE:48});
const defenseFronts=['east','north','south'];
const PACIFIC_DEPLOYMENT_LANES=[0,5,1,4,0,5,2,3];
const guardCount=Math.ceil(COALITION_INFANTRY_CAP*TOWER_DEFENSE_RULES.GUARD_FRACTION);
function defenseOffset(slot,faction){
 const ring=slot<guardCount?0:slot<TOWER_DEFENSE_RULES.RESERVE_START_SLOT?1:2;
 const index=slot-(ring===0?0:ring===1?guardCount:TOWER_DEFENSE_RULES.RESERVE_START_SLOT);
 // 18 dedicated guards inside the barricade. The two outer lines give each
 // contingent three distinct posts per approach, including the quiet flank.
 const angle=ring===0?(index*3+faction)*Math.PI*2/(guardCount*3):
  [0,-Math.PI/2,Math.PI/2][Math.floor(index/3)]+(index%3*3+faction-4)*(ring===1?.16:.17)+(ring===1?.035:-.035);
 const radius=TOWER_DEFENSE_RULES.RADII[ring];
 return {x:Math.round(Math.cos(angle)*radius),z:Math.round(Math.sin(angle)*radius)};
}

/** A spawn-time assignment does not depend on target positions or frame RNG. */
export function assignTacticalLane(game,u){
 if(u.kind!=='human')return;
 game.laneSerial??=[0,0];const serial=game.laneSerial[u.team]++;
 u.laneIndex=u.faction==='Pacific'?PACIFIC_DEPLOYMENT_LANES[serial%PACIFIC_DEPLOYMENT_LANES.length]:serial%LANE_RULES.COUNT;
 u.laneZ=LANE_RULES.MARGIN+u.laneIndex*(game.depth-2*LANE_RULES.MARGIN)/(LANE_RULES.COUNT-1);
 const sector=game.coalitionBase?.(u.ownerFaction);
 if(!sector)return;
 u.laneZ=sector.z+(u.laneIndex-2.5)*132;
 const held=new Set(game.units.filter(a=>a.team===u.team&&a.ownerFaction===u.ownerFaction&&a.hp>0).map(a=>a.towerDefenseSlot));
 for(let slot=0;slot<COALITION_INFANTRY_CAP;slot++)if(!held.has(slot)){u.towerDefenseSlot=slot;break;}
}

function fixedTowerPost(game,u,tower){
 const slot=u.towerDefenseSlot;
 if(u.towerDefensePoint)return u.towerDefensePoint;
 const factions=game.coalitionFactions??COALITION_FACTIONS,factionIndex=factions.indexOf(u.ownerFaction);
 if(factionIndex<0)return null;
 const {x,z}=defenseOffset(slot,factionIndex);
 // Keep positions just inside the perimeter clear of fixed buildings and pits.
 const padding=u.radius+16;
 for(const scale of [1,.92,.85,.78,.7,.6]){
  const point={x:tower.x+x*scale,z:tower.z+z*scale};
  if(!game.covers.some(c=>c.terrainSolid&&Math.abs(point.x-c.x)<c.w/2+padding&&Math.abs(point.z-c.z)<c.d/2+padding)){
   return u.towerDefensePoint=point;
  }
 }
 return null;
}

function availableTowerDefender(u){
 return u.kind==='human'&&u.supportRole!=='runner'&&u.towerDefenseSlot!=null&&!u.player&&!u.garrisonRole&&!u.mounted&&!u.order&&ready(u);
}

export function monsterApproachFront(monster,tower){
 const dx=monster.x-tower.x,dz=monster.z-tower.z;
 if(Math.hypot(dx,dz)>TOWER_DEFENSE_RULES.APPROACH_RADIUS){
  if(defenseFronts.includes(monster.hordeFront))return monster.hordeFront;
  if(dx<0&&-dx>Math.abs(dz))return null;
 }
 if(dx>=Math.abs(dz))return 'east';
 if(dx<0&&-dx>Math.abs(dz))return defenseFronts.includes(monster.hordeFront)?monster.hordeFront:'east';
 return dz<0?'north':'south';
}

function guardApproachSide(post,tower){
 const dx=post.x-tower.x,dz=post.z-tower.z;
 if(Math.abs(dx)>Math.abs(dz))return dx>0?'east':'west';
 return dz<0?'north':'south';
}

function rallyPoints(game,tower,front,guardPosts){
 const points=[];
 for(const advance of [560,650,740])for(const offset of [-315,-225,-135,-45,45,135,225,315]){
  const point=front==='east'?{x:tower.x+advance,z:tower.z+offset}:
   {x:tower.x+offset,z:tower.z+(front==='north'?-advance:advance)};
  if(guardPosts.some(post=>distance(point,post)<TOWER_DEFENSE_RULES.POST_CLEARANCE))continue;
  if(!game.covers.some(c=>c.terrainSolid&&Math.abs(c.x-point.x)<c.w/2+44&&Math.abs(c.z-point.z)<c.d/2+44))points.push(point);
 }
 return points;
}

function allocateTowerReserves(game,tower,front,counts,wanted,previous){
 const reservePosts=new Map();
 if(!front||!wanted)return reservePosts;
 const rules=TOWER_DEFENSE_RULES,selected=[];
 const lowest=Math.min(counts.east,counts.north,counts.south);
 const guards=game.units.filter(unit=>unit.team===tower.team&&availableTowerDefender(unit))
  .map(unit=>({unit,post:fixedTowerPost(game,unit,tower)})).filter(row=>row.post);
 const points=rallyPoints(game,tower,front,guards.map(row=>row.post));
 const heading=front==='east'?{x:1,z:0}:{x:0,z:front==='north'?-1:1};
 const projection=p=>p.x*heading.x+p.z*heading.z;
 for(const faction of game.coalitionFactions??COALITION_FACTIONS){
  const active=guards.filter(({unit})=>unit.ownerFaction===faction);
  const cap=Math.min(wanted+(faction==='Pacific'?2:0),Math.floor(active.length*rules.MAX_REDEPLOY_FRACTION));
  // Wait until the unit has approached the tower and never pull its own active flank outward.
  const reserves=active.filter(({unit})=>unit.towerDefenseSlot>=rules.RESERVE_START_SLOT&&distance(unit,tower)<=rules.RESERVE_STAGING_RADIUS)
   .map(row=>({...row,home:guardApproachSide(row.post,tower)}))
   .filter(({home})=>home!==front&&counts[home]===lowest&&lowest<=counts[front]*rules.QUIET_FRONT_FRACTION);
  reserves.sort((a,b)=>(counts[a.home]??0)-(counts[b.home]??0)||projection(b.post)-projection(a.post)||a.unit.id-b.unit.id);
  selected.push(...reserves.slice(0,cap));
 }
 for(const {unit} of selected){
  const prior=previous?.get(unit.id),index=prior?points.findIndex(p=>p.x===prior.x&&p.z===prior.z):-1;
  if(index>=0)reservePosts.set(unit.id,points.splice(index,1)[0]);
 }
 for(const {unit,post} of selected){
  if(reservePosts.has(unit.id)||!points.length)continue;
  points.sort((a,b)=>distance(a,post)-distance(b,post));
  reservePosts.set(unit.id,points.shift());
 }
 return reservePosts;
}

/** Shared, periodically sampled front pressure and assignments for the mobile reserve. */
export function towerFrontPressure(game){
 const tower=game.state.signalTower;
 if(!tower||tower.hp<=0||tower.spawnClosed)return null;
 const now=game.time,rules=TOWER_DEFENSE_RULES,previous=game.state.towerFrontAssessment;
 if(previous&&now>=previous.sampledAt&&now<previous.nextSampleAt)return previous;
 const counts={east:0,north:0,south:0};
 for(const u of game.units){
  if(u.kind!=='monster'||u.team===tower.team||!ready(u)||distance(u,tower)>rules.PRESSURE_RADIUS)continue;
  const front=monsterApproachFront(u,tower);
  if(front)counts[front]++;
 }
 const [first,second]=defenseFronts.slice().sort((a,b)=>counts[b]-counts[a]);
 const biggest=counts[first],advantage=biggest-counts[second];
 let leadingFront=biggest>=rules.MIN_FRONT_COUNT&&advantage>=Math.max(rules.MIN_LEAD,biggest*rules.LEAD_FRACTION)?first:null;
 const incumbent=previous?.leadingFront;
 if(incumbent&&counts[incumbent]>=rules.MIN_FRONT_COUNT&&biggest-counts[incumbent]<Math.max(rules.MIN_LEAD,biggest*rules.SWITCH_FRACTION)){
  leadingFront=incumbent;
 }
 const relativeLead=leadingFront?(counts[leadingFront]-Math.max(...defenseFronts.filter(side=>side!==leadingFront).map(side=>counts[side])))/counts[leadingFront]:0;
 const wanted=leadingFront?clamp(Math.ceil(relativeLead*rules.MAX_REINFORCEMENTS_PER_FACTION),1,rules.MAX_REINFORCEMENTS_PER_FACTION):0;
 const reservePosts=allocateTowerReserves(game,tower,leadingFront,counts,wanted,leadingFront===incumbent?previous?.reservePosts:null);
 const interval=game.config?.playerFaction==='Pacific'?1:rules.PRESSURE_INTERVAL;
 const innerPosts=new Map();
 for(const faction of game.coalitionFactions??COALITION_FACTIONS){
  const squad=game.units.filter(u=>u.ownerFaction===faction&&availableTowerDefender(u));
  const core=squad.filter(u=>u.towerDefenseSlot<guardCount),used=new Set(core.map(u=>u.towerDefenseSlot));
  const factionId=game.coalitionFactions.indexOf(faction);
  let need=Math.ceil(squad.length*rules.GUARD_FRACTION)-core.length;
  for(const unit of core)innerPosts.set(unit.id,fixedTowerPost(game,unit,tower));
  if(need>0)for(const u of squad.filter(u=>u.towerDefenseSlot>=guardCount)
   .sort((a,b)=>a.towerDefenseSlot-b.towerDefenseSlot)){
   for(let k=0;k<guardCount;k++)if(!used.has(k)){
    const point=defenseOffset(k,factionId);
    innerPosts.set(u.id,{x:tower.x+point.x,z:tower.z+point.z});
    reservePosts.delete(u.id);used.add(k);break;
   }
   if(--need===0)break;
  }
 }
 return game.state.towerFrontAssessment={counts,leadingFront,reservePosts,innerPosts,sampledAt:now,nextSampleAt:now+interval};
}

/** Inner and middle rings stay fixed while outer-ring reserves reinforce a pressured approach. */
export function towerDefensePost(game,u){
 const tower=game.state.signalTower;
 if(tower&&u.ultimateKind==='tide'&&!u.order&&!u.player&&!u.mounted&&!tower.spawnClosed)return u.towerDefensePoint;
 if(!tower||tower.hp<=0||!availableTowerDefender(u))return null;
 if(tower.spawnClosed){
  const chief=game.state.horde?.bossId;
  if(!chief||u.towerDefenseSlot>=guardCount||!game.units.some(a=>a.id===chief&&a.hp>0))return null;
  return fixedTowerPost(game,u,tower);
 }
 const defense=towerFrontPressure(game);
 return defense.innerPosts?.get(u.id)??defense.reservePosts.get(u.id)??fixedTowerPost(game,u,tower);
}

/** Defenders shoot local threats and do not get drawn away by a distant wave. */
export function selectTowerThreat(game,u,post){
 const range=Math.max(WEAPONS[u.weapon].range,TOWER_DEFENSE_RULES.LOOKOUT);
 if(game.time>=(u.towerTargetAt??-Infinity)||u.towerTarget&&u.towerTarget.hp<=0){
  const nearest=game.nearestEnemy(u,range);
  u.towerTarget=nearest;
  if(nearest&&distance(u,post)<=115&&game.lineBlocked(u,nearest)){
   let best=Infinity;
   for(const target of game.localOpponents?.(u,range)??game.units){
    if(target.team===u.team||!ready(target)||target.h>80)continue;
    const approach=distance(u,target);
    if(approach>=range||approach>=best||!game.aiCanAcquire(u,target,range,approach)||game.lineBlocked(u,target))continue;
    best=approach;u.towerTarget=target;
   }
  }
  u.towerTargetAt=game.time+TOWER_DEFENSE_RULES.REASSESS_SECONDS+(u.id%5)*.020;
 }
 return u.towerTarget;
}

function formationEnabled(game,u){
 if(u.kind!=='human'||u.player||u.mounted||u.garrisonRole||u.order||game.config.mode==='Duel')return false;
 let troops=0;
 for(const ally of game.units){
  if(ally.team===u.team&&ally.kind==='human'&&ready(ally)&&!ally.garrisonRole&&++troops===3)return true;
 }
 return false;
}

/** Local threats win; otherwise nearby troops spread their attention by depth. */
export function selectLaneEnemy(game,u,nearest=game.nearestEnemy(u)){
 if(game.state?.breakthrough&&u.weapon==='HeavyRPG'&&!u.mounted&&!u.order&&nearest&&distance(u,nearest)>105){
  // An RPG covers the approach while the rest of the squad handles infantry.
  let armor=null,range=WEAPONS.HeavyRPG.range;
  for(const e of game.opponentsOf(u)){
   if(e.team===u.team||!ready(e)||!(e.kind==='tank'||e.kind==='armor'))continue;
   const d=distance(u,e);
   if(d>range||!game.aiCanAcquire(u,e,range,d)||game.lineBlocked(u,e))continue;
   armor=e;range=d;
  }
  if(armor)return armor;
 }
 if(!nearest||nearest.state==='wounded'||distance(u,nearest)<LANE_RULES.CLOSE_THREAT||!formationEnabled(game,u))return nearest;
 const canAcquire=target=>game.aiCanAcquire?.(u,target)??true;
 const t=game.time,combatants=game.opponentsOf?.(u)??game.combatants();
 if(t<(u.laneTargetUntil||0)){
  const previous=combatants.find(a=>a.id===u.laneTargetId&&a.team!==u.team&&ready(a)&&a.h<=80&&canAcquire(a));
  if(previous)return previous;
 }
 const meleeOnly=!!WEAPONS[u.weapon].melee;
 const commitments=new Map();
 for(const ally of game.units)if(ally!==u&&ally.team===u.team&&ready(ally)&&ally.targetId!=null)commitments.set(ally.targetId,(commitments.get(ally.targetId)??0)+1);
 const laneWeight=u.faction==='Pacific'?1.4:.8;
 let target=null,bestScore=Infinity;
 for(const candidate of combatants){
  if(candidate.team===u.team||!ready(candidate)||!(candidate.h<=80)||meleeOnly&&(candidate.kind==='tank'||candidate.vehicleKind==='bradley')||!canAcquire(candidate))continue;
  const score=distance(u,candidate)+Math.abs(candidate.z-u.laneZ)*laneWeight+Math.min(4,commitments.get(candidate.id)??0)*38;
  if(!target||(score-bestScore||candidate.id-target.id)<0){target=candidate;bestScore=score;}
 }
 target??=nearest;
 u.laneTargetId=target.id;u.laneTargetUntil=t+LANE_RULES.TARGET_HOLD+(u.id%3)*.13;return target;
}

/** Keep an assigned firing lane, with a small response to very local crowding. */
export function laneAdvanceGoal(game,u,enemy,preferred){
 if(!formationEnabled(game,u)||WEAPONS[u.weapon].melee)return null;
 let shift=0;
 for(const friend of game.nearbyAllies?.(u,LANE_RULES.CROWD_RADIUS)??game.units){
  if(friend===u||friend.team!==u.team||!ready(friend)||friend.kind!=='human')continue;
  const dz=u.z-friend.z;
  if(Math.abs(dz)>LANE_RULES.CROWD_RADIUS||Math.abs(u.x-friend.x)>LANE_RULES.CROWD_RADIUS)continue;
  const separation=distance(u,friend);
  if(separation>LANE_RULES.CROWD_RADIUS)continue;
  shift+=(Math.abs(dz)<1?(u.id<friend.id?-1:1):Math.sign(dz))*(LANE_RULES.CROWD_RADIUS-separation)*.22;
 }
 const range=WEAPONS[u.weapon].range,lateral=Math.min(range*.65,game.depth*.48),z=clamp(u.laneZ+clamp(shift,-LANE_RULES.MAX_CROWD_SHIFT,LANE_RULES.MAX_CROWD_SHIFT),Math.max(45,enemy.z-lateral),Math.min(game.depth-45,enemy.z+lateral));
 const facing=enemy.x>=u.x?1:-1;
 return {x:clamp(enemy.x-facing*preferred*.8,u.radius,game.width-u.radius),z};
}

/** Pacific flank detachments shift outward before engaging a distant target. */
export function pacificFlankGoal(game,u,enemy){
 if(u.faction!=='Pacific'||game.coalition||u.laneIndex===2||u.laneIndex===3||!formationEnabled(game,u)||u.rushTime>0)return null;
 const weapon=WEAPONS[u.weapon],distanceToEnemy=distance(u,enemy);
 if(weapon.melee||distanceToEnemy<Math.max(320,weapon.range*.65)||Math.abs(u.laneZ-u.z)<90)return null;
 const advance=clamp(Math.abs(enemy.x-u.x)-weapon.range*.45,0,275)*Math.sign(enemy.x-u.x);
 return {x:clamp(u.x+advance,u.radius,game.width-u.radius),z:u.laneZ};
}

export function captureApproachGoal(game,u){
 const objective=game.objective;
 if(!formationEnabled(game,u)||Math.abs(u.x-objective.x)<460)return objective;
 return {x:objective.x+(u.team?280:-280),z:u.laneZ};
}

/** Evaluate the local engagement, rather than blindly charging every enemy. */
export function assessTacticalState(game,u,enemy){
 const d=enemy?distance(u,enemy):Infinity,w=WEAPONS[u.weapon];
 const center=enemy?{x:(u.x+enemy.x)/2,z:(u.z+enemy.z)/2}:u;
 let support=0,threat=0;
 for(const a of game.combatants?.()||game.units){if(!ready(a)||distance(a,center)>TUNING.TACTICAL_RADIUS)continue;if(a.team===u.team)support+=strength(a);else threat+=strength(a);}
 support=Math.max(support,strength(u));
 const healthRatio=u.hp/u.maxHp;
 const preferredRange=w.melee?100:w.shotgun?TUNING.PREFERRED_SHOTGUN_RANGE:Math.min(TUNING.PREFERRED_RIFLE_RANGE,w.range*.43);
 let state='attack',reason='effective-range';
 const outnumbered=threat>support*TUNING.OUTNUMBERED_RATIO;
 const weak=healthRatio<retreatThreshold(u,TUNING.RETREAT_HEALTH);
 const empty=!w.melee&&!u.mounted&&u.ammo<=0;
 if(u.kind==='monster'||w.melee){state=d>100?'advance':'attack';reason=u.kind==='monster'?'monster-pursuit':'melee-pursuit';}
 else if(enemy&&(weak&&d<820||empty&&d<600||outnumbered&&d<650||u.tacticalState==='retreat'&&outnumbered&&d<850)){
  state='retreat';reason=weak?'wounded':empty?'empty-magazine':'outnumbered';
 }else if(healthRatio<TUNING.RECOVER_HEALTH&&u.medkits>0&&d>450){state='regroup';reason='recover';}
 else if(!enemy||d>preferredRange*1.06){state='advance';reason=support>threat*1.2?'local-advantage':'close-distance';}
 else if(outnumbered&&d>preferredRange){state='regroup';reason='await-support';}
 return {state,reason,support,threat,distance:d,preferredRange,healthRatio};
}
