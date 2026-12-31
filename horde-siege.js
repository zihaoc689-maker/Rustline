import {mistCanSee} from './banner-rules.js';
import {TOWER_FORTIFICATION} from './fortifications.js';

export const SIEGE_RULES=Object.freeze({
 RANGE:1600,ALERT:10,MAX_CASTS:2,THIRD_DELAY:4,
 TITAN_TIME:3,TITAN_DAMAGE:6500,TITAN_BREAK:.30,
 BOSS_TIME:4,BOSS_DAMAGE:12000,BOSS_BREAK:.05,BOSS_GAP:8,
 BREACH_TIME:1.2,BREACH_FRACTION:.5,COUNTER_RANGE:120,
 RUSH_TIME:.8,RUSH_DURATION:2,RUSH_SPEED:1.35,RUSH_DAMAGE:900,PACK_LIMIT:5,
});
const EPS=1e-7;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sides=['east','north','south'];
export const siegeActive=u=>!!u?.siegeCast;
export const siegeInterrupted=(u,now)=>u.hp<=0||u.state==='death'||u.h>0||u.velocity?.h>0||(u.disabledUntil??0)>now+EPS;
const boss=u=>u.monsterVariant==='overlord';

// Use the exact lane of the bag, even after it was removed from game.covers.
// Members of one pack share the gap, including when the barrier falls early.
export function gateAt(tower,index,radius=TOWER_FORTIFICATION.radius){
 const angle=(index+.5)*Math.PI*2/TOWER_FORTIFICATION.segments;
 return {x:tower.x+Math.cos(angle)*radius,z:tower.z+Math.sin(angle)*radius};
}
export function gateIndex(front,alternate=false){
 const first=front==='north'?8:front==='south'?2:11;
 return (first+(alternate?1:0))%TOWER_FORTIFICATION.segments;
}
export function bagAt(game,index){
 const id='tower-bag-'+index;
 return game.covers.find(c=>c.id===id&&c.towerBarricade&&c.hp>0);
}
export function predictedTowerDamage(game,base){
 const tower=game.state.signalTower;
 return base*(tower.hp<tower.maxHp*.30&&game.state.growth?.levels?.includes('lastStand')?.8:1);
}
function face(u,target){
 u.targetId=target.id??null;u.aimX=target.x;u.aimZ=target.z;
 if(Math.abs(u.x-target.x)>3)u.facing=Math.sign(target.x-u.x);
}
function pose(game,u,until,duration){
 u.moving=false;u.running=false;
 u.fireTime=Math.max(.04,until-game.time);
 u.actionAnimDuration=duration;u.actionAnimStarted=until-duration;
 game.setAnim(u,'melee');
}
function releaseSlot(game,u){
 const cast=u.siegeCast;
 if(!cast)return;
 const list=game.state.horde.siege.casts;
 const slot=list.indexOf(cast);
 if(slot>=0)list.splice(slot,1);
 delete u.siegeCast;
 if(boss(u))u.bossAttackWindup=0;
 u.fireTime=0;
}
export function interruptSiege(game,u,cause){
 if(u.breachWindup){delete u.breachWindup;u.fireTime=0;}
 if(u.rushWindup){delete u.rushWindup;u.fireTime=0;}
 if(!u.siegeCast)return false;
 const {front,loss,threshold}=u.siegeCast;
 releaseSlot(game,u);
 const event={unitId:u.id,x:u.x,z:u.z,h:boss(u)?220:105,front,boss:boss(u),cause,loss,threshold};
 game.emit('siegeInterrupted',event);
 game.effect('siegeBreak',event,{life:.8,duration:.8,boss:event.boss,front});
 return true;
}
export function recordSiegeDamage(game,u,loss){
 const cast=u.siegeCast;
 if(!cast&&!u.breachWindup&&!u.rushWindup)return;
 if(siegeInterrupted(u,game.time))return interruptSiege(game,u,u.hp<=0?'killed':u.h>0?'launched':'disabled');
 if(!cast||!(loss>0))return;
 cast.loss+=loss;
 if(cast.loss+EPS>=cast.threshold)interruptSiege(game,u,'damage');
}
function beginThrow(game,u,tower){
 const s=game.state.horde.siege,now=game.time,chief=boss(u),front=u.hordeFront??'east';
 const attempts=u.siegeAttempts??0;
 if(attempts>=(chief&&u.hp<=u.maxHp*.5?2:1)||u.bossStrike||u.h>0||
    (chief&&now+EPS<(u.lastSiegeAt??-Infinity)+SIEGE_RULES.BOSS_GAP)||!mistCanSee(game,u,tower)||dist(u,tower)>SIEGE_RULES.RANGE)return false;
 // An occupied lane waits just inside range. It never starts a third timer or
 // loses its throw to a brief simultaneous entry from the opposite direction.
 if(s.casts.length>=SIEGE_RULES.MAX_CASTS||s.casts.some(c=>c.front===front)||now+EPS<(s.notBefore[front]??0)){
  face(u,tower);u.moving=false;return true;
 }
 const time=chief?SIEGE_RULES.BOSS_TIME:SIEGE_RULES.TITAN_TIME;
 const damage=chief?SIEGE_RULES.BOSS_DAMAGE:SIEGE_RULES.TITAN_DAMAGE;
 const threshold=(chief?SIEGE_RULES.BOSS_BREAK:SIEGE_RULES.TITAN_BREAK)*u.maxHp;
 const cast={unitId:u.id,front,boss:chief,startedAt:now,endsAt:now+time,duration:time,threshold,loss:0,damage,x:u.x,z:u.z,facing:u.facing};
 u.siegeAttempts=attempts+1;u.lastSiegeAt=now;u.siegeCast=cast;
 s.casts.push(cast);
 // Opening two lanes starts a four-second gate for the remaining lane, even
 // if a defender immediately interrupts one of the throws.
 const recent=s.lastCast;
 if(recent&&recent.front!==front&&now-recent.at<SIEGE_RULES.THIRD_DELAY){
  for(const lane of sides)if(lane!==front&&lane!==recent.front)s.notBefore[lane]=now+SIEGE_RULES.THIRD_DELAY;
 }
 s.lastCast={front,at:now};
 face(u,tower);cast.facing=u.facing;pose(game,u,cast.endsAt,time);
 game.emit('siegeWindup',{...cast});
 return true;
}
// Keep the last held pose and the first ballistic frame on the same point.
export function heldStone(cast,progress){
 const lift=Math.min(1,Math.max(0,progress*(cast.boss?1.08:2.6)));
 const ease=lift*(2-lift),dir=cast.facing===-1?-1:1;
 return {x:cast.x+dir*(cast.boss?85+111*ease:60+33*ease),z:cast.z,
  h:cast.boss?64+254*ease:69+94*ease};
}
function throwStone(game,u,tower,cast){
 const chief=cast.boss,now=game.time,duration=.55+dist(u,tower)/1700;
 const rock={unitId:u.id,front:cast.front,boss:chief,team:u.team,...heldStone(cast,1),
  startedAt:now,endsAt:now+duration,duration,damage:cast.damage};
 game.state.horde.siege.stones.push(rock);
 releaseSlot(game,u);
 u.fireTime=.27;u.actionAnimStarted=now;u.actionAnimDuration=.27;
 game.emit('siegeRelease',{...rock});
}
export function updateStoneThrow(game,u,tower){
 if(!tower||!game.state.horde?.siege||(!boss(u)&&u.siegeRole!=='thrower'))return false;
 if(siegeInterrupted(u,game.time)){interruptSiege(game,u,'disabled');return false;}
 const cast=u.siegeCast;
 if(!cast)return beginThrow(game,u,tower);
 cast.x=u.x;cast.z=u.z;
 if(game.time+EPS>=cast.endsAt){throwStone(game,u,tower,cast);return true;}
 if(boss(u))u.bossAttackWindup=Math.min(1,(game.time-cast.startedAt)/cast.duration);
 pose(game,u,cast.endsAt,cast.duration);
 return true;
}
export function advanceSiege(game){
 const horde=game.state.horde,s=horde?.siege,tower=game.state.signalTower;
 if(!s||!tower||tower.hp<=0||game.state.winner!==null||game.state.paused)return;
 for(let i=s.casts.length-1;i>=0;i--){
  const cast=s.casts[i],u=game.units.find(a=>a.id===cast.unitId);
  if(!u||u.siegeCast!==cast){s.casts.splice(i,1);continue;}
  if(siegeInterrupted(u,game.time))interruptSiege(game,u,u.hp<=0?'killed':u.h>0?'launched':'disabled');
 }
 for(let i=s.stones.length-1;i>=0;i--){
  const p=s.stones[i];
  if(game.time+EPS<p.endsAt)continue;
  s.stones.splice(i,1);
  if(tower.hp<=0)continue;
  const attacker={kind:'monster',id:p.unitId,team:p.team,x:p.x,z:p.z,hordeFront:p.front};
  const damage=game.hit(tower,p.damage,{attacker,kind:'siege'});
  const event={unitId:p.unitId,x:tower.x,z:tower.z,h:32,boss:p.boss,front:p.front,damage};
  game.effect('siegeImpact',event,{life:.65,duration:.65,boss:p.boss});
  game.effect('cameraShake',event,{life:.34,duration:.34,strength:p.boss?9:5,maxPixels:9});
  game.emit('siegeImpact',event);
 }
}

function prepareBreach(game,u,profile,bag,dt){
 const d=game.coverDistance(u,bag);
 if(d>profile.meleeRange){
  delete u.breachWindup;
  const threat=game.nearestEnemy(u,SIEGE_RULES.COUNTER_RANGE);
  if(threat&&threat.state!=='wounded'&&!game.lineBlocked(u,threat)){
   face(u,threat);u.hordeTarget=threat;game.melee(u);return;
  }
  face(u,bag);
  // Approach a point on the outer face, not the center of a solid obstacle.
  u.breachGoal??=gateAt(game.state.signalTower,u.siegeGate,TOWER_FORTIFICATION.radius+107);
  game.navigate(u,u.breachGoal,dt,true);
  return;
 }
 face(u,bag);
 if(!u.breachWindup){
  if(u.cooldown>0)return;
  u.breachWindup={startedAt:game.time,endsAt:game.time+SIEGE_RULES.BREACH_TIME,bagId:bag.id};
  game.emit('breachWindup',{unitId:u.id,x:bag.x,z:bag.z,front:u.hordeFront,bagId:bag.id});
 }
 const wind=u.breachWindup;
 pose(game,u,wind.endsAt,SIEGE_RULES.BREACH_TIME);
 if(game.time+EPS<wind.endsAt)return;
 delete u.breachWindup;
 const loss=game.damageCover(bag,bag.maxHp*SIEGE_RULES.BREACH_FRACTION,u,'melee');
 u.fireTime=.2;u.actionAnimStarted=game.time;u.actionAnimDuration=.2;
 game.effect('siegeImpact',bag,{life:.38,duration:.38,breach:true});
 game.emit('melee',{unitId:u.id,x:u.x,z:u.z,hit:loss>0});
 game.emit('siegeBreach',{unitId:u.id,x:bag.x,z:bag.z,front:u.hordeFront,bagId:bag.id,damage:loss,opened:bag.hp===0});
}
function prepareRaid(game,u,profile,tower,dt){
 const inner=dist(u,tower);
 if(u.rushStarted==null){
  // A pack stages just outside the wall and follows a real opening. If its
  // own section holds, redirect the entire pack to the same closest breach.
  const pack=u.siegePack??={gate:u.siegeGate};
  if(bagAt(game,pack.gate)&&inner<910){
   const from=gateAt(tower,pack.gate);
   let best=Infinity;
   for(let i=0;i<TOWER_FORTIFICATION.segments;i++)if(!bagAt(game,i)){
    const gap=dist(from,gateAt(tower,i));
    if(gap<best){best=gap;pack.gate=i;}
   }
  }
  if(u.siegeGate!==pack.gate){u.siegeGate=pack.gate;delete u.stagingGoal;delete u.rushWindup;u.navPath=[];}
  const goal=u.stagingGoal??=gateAt(tower,u.siegeGate,585);
  face(u,goal);
  if(dist(u,goal)>62){game.navigate(u,goal,dt,true);return;}
  const sealed=bagAt(game,u.siegeGate);
  if(sealed){
   // Do not keep an invulnerable stalemate after all breachers have died.
   if(game.time>=(u.waitUntil??=game.time+6)||tower.spawnClosed){
    face(u,sealed);u.hordeTarget=sealed;
    if(game.coverDistance(u,sealed)<=profile.meleeRange)game.melee(u,sealed);
    else game.navigate(u,gateAt(tower,u.siegeGate,TOWER_FORTIFICATION.radius+88),dt);
    u.stagingGoal=gateAt(tower,u.siegeGate,TOWER_FORTIFICATION.radius+88);
   }
   return;
  }
  face(u,tower);
  const wind=u.rushWindup??={startedAt:game.time,endsAt:game.time+SIEGE_RULES.RUSH_TIME};
  pose(game,u,wind.endsAt,SIEGE_RULES.RUSH_TIME);
  if(game.time+EPS<wind.endsAt)return;
  delete u.rushWindup;u.rushStarted=game.time;u.rushUntil=game.time+SIEGE_RULES.RUSH_DURATION;
  u.fireTime=0;u.navPath=[];
  game.emit('siegeRush',{unitId:u.id,x:u.x,z:u.z,front:u.hordeFront});
 }
 face(u,tower);u.hordeTarget=tower;
 if(inner<=profile.meleeRange+tower.radius&&mistCanSee(game,u,tower,inner)&&!game.lineBlocked(u,tower)){
  game.melee(u);return;
 }
 // Navigate normally, keeping both swept terrain contact and unit separation.
 const marker=u.gapGoal??=gateAt(tower,u.siegeGate);
 if(inner<350||dist(u,marker)<34)u.crossedGate=true;
 game.navigate(u,u.crossedGate?tower:marker,dt,true);
}
export function updateSiegeRole(game,u,profile,dt){
 const tower=game.state.signalTower;
 if(!u.siegeRole||!tower||tower.hp<=0)return false;
 if(u.siegeRole==='thrower')return updateStoneThrow(game,u,tower);
 if(u.siegeRole==='breacher'){
  const bag=bagAt(game,u.siegeGate);
  if(!bag){
   delete u.breachWindup;delete u.siegeRole;u.hordeTarget=null;u.hordeTargetUntil=0;u.navPath=[];
   return false;
  }
  prepareBreach(game,u,profile,bag,dt);return true;
 }
 if(u.siegeRole==='raider'&&!u.rushHit){prepareRaid(game,u,profile,tower,dt);return true;}
 return false;
}
