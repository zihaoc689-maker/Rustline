import {isAce,rankOf} from './veterancy.js';
import {distance,clamp} from './catalog.js';
import {WEAPONS} from './arsenal.js';
import {armoredFiringPoint} from './ballistics.js';
import {infantryTacticsEnabled,infantrySafeDestination} from './tactics.js';

export const FIELD_COVER_RULES=Object.freeze({SEARCH_RADIUS:320,MIN_ENEMY_DISTANCE:145,APPROACH_LIMIT:3.5,HOLD_MIN:1.5,HOLD_MAX:3,BLOCKED_LIMIT:1.4,RETRY_DELAY:3,MAX_BACKTRACK:55,SAME_COVER_DELAY:6});
const ready=u=>!!u&&u.hp>0&&!['death','wounded','ride'].includes(u.state);
const usable=c=>!!c&&!c.terrainSolid&&!c.rearDefense&&c.team==null&&!['pk','supply'].includes(c.type)&&!c.destroyed&&(c.hp==null||c.hp>0);
const eligible=u=>ready(u)&&(!u.supportRole||u.supportRole==='heavy'&&isAce(u))&&u.kind==='human'&&u.faction!=='Bandit'&&!u.player&&!u.mounted&&!u.garrisonRole&&!WEAPONS[u.weapon]?.melee;
const time=game=>game.state.time;

function release(game,u,delay=FIELD_COVER_RULES.RETRY_DELAY){
 if(u.fieldCover){u.fieldCoverLastId=u.fieldCover.coverId;u.fieldCoverAvoidUntil=time(game)+FIELD_COVER_RULES.SAME_COVER_DELAY;}
 if(u.fieldCover&&u.covering?.coverId===u.fieldCover.coverId)game.releaseCover(u);
 u.fieldCover=null;u.fieldCoverNextAt=time(game)+delay;u.navUntil=0;u.navPath=[];
}
function seats(game,u,c){
 const used=new Set();
 for(const a of game.units){
  if(a===u||!ready(a))continue;
  if(a.covering?.coverId===c.id)used.add(a.covering.slot);
  else if(eligible(a)&&a.fieldCover?.coverId===c.id&&a.fieldCover.approachUntil>time(game))used.add(a.fieldCover.slot);
 }
 return [0,1].filter(slot=>!used.has(slot));
}
function slotPoint(game,u,c,enemy,slot){
 const side=enemy.x>=c.x?-1:1;
 return {x:clamp(c.x+side*(c.w/2+u.radius+22),u.radius,game.width-u.radius),z:clamp(c.z+(slot===0?-1:1)*Math.min(24,Math.max(19,c.d*.3)),u.radius,game.depth-u.radius),side};
}
function select(game,u,enemy,advance=false){
 const rank=rankOf(u),radius=FIELD_COVER_RULES.SEARCH_RADIUS+rank*36;
 const candidates=[],currentDistance=distance(u,enemy),offensive=u.hp/u.maxHp>.35+rank*.025&&u.ammo>0&&!u.reloadTime;
 for(const c of game.covers){
  if(!usable(c)||game.coverDistance(u,c)>radius||distance(c,enemy)<FIELD_COVER_RULES.MIN_ENEMY_DISTANCE)continue;
  if(c.id===u.fieldCoverLastId&&time(game)<(u.fieldCoverAvoidUntil||0))continue;
  for(const slot of seats(game,u,c)){
   const point=slotPoint(game,u,c,enemy,slot);
   const targetDistance=distance(point,enemy);
   if(advance&&targetDistance>currentDistance-35||infantrySafeDestination(game,u,point)!==point)continue;
   if(targetDistance>WEAPONS[u.weapon].range*.98||offensive&&targetDistance>currentDistance+FIELD_COVER_RULES.MAX_BACKTRACK)continue;
   const exposed=(u.x-c.x)*point.side<0;
   const probe={...u,...point,covering:{coverId:c.id,slot,...point}};
   const blocked=game.lineBlocked(probe,enemy);
   if(blocked&&offensive)continue;
   candidates.push({c,slot,point,score:distance(u,point)+(exposed?145:0)+(blocked?190:0)+Math.max(0,targetDistance-currentDistance)*2.5+Math.abs(point.z-(u.laneZ??u.z))*.22});
  }
 }
 candidates.sort((a,b)=>a.score-b.score||String(a.c.id).localeCompare(String(b.c.id))||a.slot-b.slot);
 return candidates[0];
}
function shoot(game,u,enemy){
 const armorAim=armoredFiringPoint(enemy),point=armorAim??enemy;
 u.aimX=point.x;u.aimZ=point.z;u.targetId=enemy.id;if(Math.abs(point.x-u.x)>3)u.facing=point.x<u.x?-1:1;
 if(u.ammo<=0)game.requestReload(u);
 if(!u.reloadTime&&u.ammo>0&&distance(u,enemy)<WEAPONS[u.weapon].range){
  const error=12+distance(u,enemy)*.04;
  game.fire(u,armorAim??{x:enemy.x+game.rand(-error*.35,error*.35),z:enemy.z+game.rand(-error,error)});
 }
}

function matchingOrder(game,a,b){
 const active=u=>u.order?.until>time(game)?u.order.kind:null;
 return active(a)===active(b);
}

function canCoverAlly(game,u,enemy){
 return infantryTacticsEnabled(game,u)&&!u.action&&u.h<=1&&u.ammo>0&&!u.reloadTime&&
  u.hp>u.maxHp*.35&&distance(u,enemy)<WEAPONS[u.weapon].range&&!game.lineBlocked(u,enemy);
}

function startLeapfrog(game,mover,enemy,choice){
 if(!infantryTacticsEnabled(game,mover)||mover.infantryLeapfrog||mover.hp<=mover.maxHp*.35||mover.ammo<=0||mover.reloadTime||
    distance(choice.point,enemy)>distance(mover,enemy)-35)return;
 let partner,nearest=330;
 const forward=Math.sign(enemy.x-mover.x);
 for(const ally of game.units){
  if(ally===mover||ally.team!==mover.team||ally.infantryLeapfrog||!matchingOrder(game,mover,ally)||
     ally.fieldCover&&!ally.covering||!ally.covering&&(mover.x-ally.x)*forward<25)continue;
  const separation=distance(ally,mover);
  if(separation<92||separation>=nearest||!canCoverAlly(game,ally,enemy))continue;
  partner=ally;nearest=separation;
 }
 if(partner)partner.infantryLeapfrog=mover.infantryLeapfrog={moverId:mover.id,guardId:partner.id,
  coverId:choice.c.id,until:time(game)+FIELD_COVER_RULES.APPROACH_LIMIT};
}

function coverAllyAdvance(game,u,enemy){
 const step=u.infantryLeapfrog;if(!step)return false;
 const mover=game.findControllable(step.moverId),guard=game.findControllable(step.guardId);
 const finished=mover?.covering?.coverId===step.coverId;
 if(finished||mover?.infantryLeapfrog!==step||guard?.infantryLeapfrog!==step||mover.fieldCover?.coverId!==step.coverId||!eligible(mover)||
    !matchingOrder(game,mover,guard)||!canCoverAlly(game,guard,enemy)||!(time(game)<step.until)){
  if(mover?.infantryLeapfrog===step)mover.infantryLeapfrog=null;
  if(guard?.infantryLeapfrog===step)guard.infantryLeapfrog=null;
  // Once the mover is in cover, the previous guard can take the next bound.
  if(finished&&guard){
   if(guard.fieldCover)guard.fieldCover.until=time(game);
   else{guard.fieldCoverLastId=step.coverId;guard.fieldCoverAvoidUntil=time(game)+FIELD_COVER_RULES.SAME_COVER_DELAY;}
  }
  return false;
 }
 if(u!==guard)return false;
 u.tacticalState='covering-advance';u.crouched=true;u.moving=false;
 shoot(game,u,enemy);return true;
}

/** Use solid cover when enemy armor commands the lane. */
export function updateInfantryArmorShelter(game,u,dt,enemy){
 if(!infantryTacticsEnabled(game,u)||!(enemy?.kind==='tank'||enemy?.vehicleKind==='bradley')||distance(u,enemy)>735||
    u.order?.kind==='retreat'||u.order?.kind==='follow'||u.hp<u.maxHp*.22)return false;
 let shelter=u.armorShelter;
 if(!shelter||shelter.threatId!==enemy.id||time(game)>=shelter.until){
  const candidates=[];
  for(const cover of game.covers){
   if(!cover.terrainSolid||cover.blocksProjectiles===false||game.coverDistance(u,cover)>265)continue;
   const {x,z,w,d}=cover,padding=u.radius+20;
   const points=[{x:x+(Math.sign(x-enemy.x)||1)*(w/2+padding),z:clamp(u.z,z-d/2,z+d/2)},
    {x:clamp(u.x,x-w/2,x+w/2),z:z+(Math.sign(z-enemy.z)||1)*(d/2+padding)}];
   for(const point of points){
    if(point.x<u.radius||point.x>game.width-u.radius||point.z<u.radius||point.z>game.depth-u.radius||
       infantrySafeDestination(game,u,point)!==point||!game.lineBlocked(enemy,point))continue;
    if(distance(u,point)<=280)candidates.push(point);
   }
  }
  candidates.sort((a,b)=>distance(u,a)-distance(u,b));
  u.armorShelter=shelter={threatId:enemy.id,point:candidates[0],until:time(game)+1.25};
 }
 if(!shelter.point)return false;
 u.tacticalState='armor-shelter';u.rushTime=0;
 if(distance(u,shelter.point)>20){
  u.fieldCover=null;u.crouched=false;game.navigate(u,shelter.point,dt,true);
 }else{
  u.crouched=true;if(u.ammo<u.magSize*.5)game.requestReload(u);
 }
 return true;
}

/** A bounded cover stop: emergency actions and orders always take priority. */
export function updateFieldCoverAI(game,u,dt,enemy,{advance=false}={}){
 const t=time(game);
 if(!eligible(u)||u.action||u.h>1||!ready(enemy)||u.order&&u.order.until>t&&!advance||u.rushTime>0){if(u.fieldCover)release(game,u,.8);return false;}
 const d=distance(u,enemy);
 if(d<FIELD_COVER_RULES.MIN_ENEMY_DISTANCE||d>WEAPONS[u.weapon].range*1.1||game.grenades.some(g=>distance(g,u)<240&&g.ttl<1.5)){if(u.fieldCover)release(game,u,1.2);return false;}
 if(coverAllyAdvance(game,u,enemy))return true;
 let state=u.fieldCover,cover=state&&game.covers.find(c=>c.id===state.coverId);
 if(state&&(!usable(cover)||u.covering&&u.covering.coverId!==state.coverId)){release(game,u,.6);state=null;}
 if(!state){
  if(t<(u.fieldCoverNextAt||0))return false;
  u.fieldCoverNextAt=t+.8-rankOf(u)*.11;
  const choice=select(game,u,enemy,advance);if(!choice)return false;
  state=u.fieldCover={coverId:choice.c.id,slot:choice.slot,side:choice.point.side,x:choice.point.x,z:choice.point.z,approachUntil:t+FIELD_COVER_RULES.APPROACH_LIMIT,enteredAt:null,until:Infinity,blockedSince:null};cover=choice.c;
  startLeapfrog(game,u,enemy,choice);
 }
 if(u.covering?.coverId===cover.id){
  if(state.enteredAt===null){state.enteredAt=t;state.until=t+FIELD_COVER_RULES.HOLD_MIN+(u.id%6)*.3;state.slot=u.covering.slot;}
  const blocked=game.lineBlocked(u,enemy);
  if(blocked){state.blockedSince??=t;}else state.blockedSince=null;
  if(t>=state.until||state.blockedSince!==null&&t-state.blockedSince>=FIELD_COVER_RULES.BLOCKED_LIMIT){release(game,u);return false;}
  u.tacticalState='cover';u.moving=false;u.crouched=true;
  if(infantryTacticsEnabled(game,u)&&amountSafeToReload(u,d,advance))game.requestReload(u);
  shoot(game,u,enemy);
  if(u.reloadTime>0)state.until=Math.max(state.until,Math.min(state.enteredAt+FIELD_COVER_RULES.HOLD_MAX,t+u.reloadTime+.15));
  return true;
 }
 if(t>=state.approachUntil||!seats(game,u,cover).includes(state.slot)){release(game,u,1.2);return false;}
 const behind=(u.x-cover.x)*state.side>cover.w/2-4;
 if(behind&&game.coverDistance(u,cover)<65&&distance(u,state)<80&&game.attachCover(u,cover)){
  state.slot=u.covering.slot;state.enteredAt=t;state.until=t+FIELD_COVER_RULES.HOLD_MIN+(u.id%6)*.3;
  u.tacticalState='cover';shoot(game,u,enemy);return true;
 }
 u.tacticalState='seek-cover';game.navigate(u,state,dt,true);
 if(u.infantryLeapfrog?.moverId!==u.id)shoot(game,u,enemy);
 return true;
}

const amountSafeToReload=(u,d,advance)=>!advance&&u.ammo>0&&u.ammo<=u.magSize*.25&&d>285;
