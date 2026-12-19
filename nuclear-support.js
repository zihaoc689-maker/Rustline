import {distance} from './catalog.js';
import {clearIncendiaryFire} from './incendiary-support.js';
import {HORDE_BOSS_RULES,hordeBossThreatensTower,isHordeBoss,monsterProfile} from './monster-horde.js';

export const NUCLEAR_RULES=Object.freeze({COST:5000,COUNTDOWN_SECONDS:10,EFFECT_SECONDS:26});
export const MONSTER_NUCLEAR_RULES=Object.freeze({USES_PER_FACTION:3,THREAT_RADIUS:600,THREAT_COUNT:12,RECENT_HIT_SECONDS:4});

export function isSignalTowerThreatened(game){
 const tower=game.state.signalTower;
 if(!tower||tower.hp<=0)return false;
 const {THREAT_RADIUS,THREAT_COUNT,RECENT_HIT_SECONDS}=MONSTER_NUCLEAR_RULES;
 const secondsSinceHit=game.time-(tower.lastHitAt??-Infinity);
 const recentlyHit=secondsSinceHit>=0&&secondsSinceHit<=RECENT_HIT_SECONDS;
 let nearby=0;
 for(const u of game.units){
  if(u.kind!=='monster'||u.team===tower.team||u.hp<=0||['death','wounded','ride'].includes(u.state)||u.h>1)continue;
  const separation=distance(u,tower);
  const boss=isHordeBoss(u);
  if(boss&&hordeBossThreatensTower(game,u,tower))return true;
  if(separation>THREAT_RADIUS)continue;
  if(boss)return true;
  if(++nearby>=THREAT_COUNT)return true;
  if(recentlyHit&&separation<=tower.radius+(monsterProfile(u)?.meleeRange??112)&&!game.lineBlocked(u,tower))return true;
 }
 return false;
}

export function nuclearStrikePoint(game){
 const lengthFraction=game.config.mode==='Monster'?.75:.5;
 return {x:game.width*lengthFraction,z:game.depth/2};
}

export function armNuclearStrike(game,s){
 const strike=game.state.nuclearStrike={...s,phase:'armed',armedAt:game.time,deadline:game.time+NUCLEAR_RULES.COUNTDOWN_SECONDS,remaining:NUCLEAR_RULES.COUNTDOWN_SECONDS};
 game.emit('nuclearArmed',{team:s.team,...(s.ownerFaction?{ownerFaction:s.ownerFaction}:{}),supportId:s.id,armedAt:strike.armedAt,deadline:strike.deadline,remaining:strike.remaining});
 return strike;
}

export function cancelNuclearStrike(game,reason='battle-ended'){
 const strike=game.state.nuclearStrike;if(strike?.phase!=='armed')return;
 strike.phase='cancelled';strike.remaining=0;strike.cancelledAt=game.time;strike.reason=reason;
 game.emit('nuclearCancelled',{team:strike.team,...(strike.ownerFaction?{ownerFaction:strike.ownerFaction}:{}),supportId:strike.id,reason});
}

/** Only simulation steps spend the countdown; an ordinary wipe takes precedence. */
export function updateNuclearStrike(game,dt){
 const strike=game.state.nuclearStrike;if(strike?.phase!=='armed')return;
 if(game.state.winner!==null){cancelNuclearStrike(game);return;}
 if(game.state.paused||!Number.isFinite(dt)||dt<=0)return;
 game.checkVictory();if(game.state.winner!==null){cancelNuclearStrike(game);return;}
 strike.remaining=Math.max(0,strike.remaining-dt);
 if(strike.remaining>1e-9)return;
 strike.remaining=0;strike.phase='detonated';strike.detonatedAt=game.time;detonateNuclear(game,strike);
}

/** Battle leaves a downed survivor; a coalition horde member can keep fighting. */
export function detonateNuclear(game,s){
 const enemy=1-s.team,attacker={id:s.id,team:s.team,ownerFaction:s.ownerFaction,x:s.x,z:s.z,reportSupport:'nuke'},victims=[...new Set([
  ...game.units,
  ...game.vehicles.flatMap(v=>v.cargo||[]),
  ...game.supports.filter(v=>v.vehicleKind==='bradley'),
 ])].filter(target=>target.team===enemy&&target.hp>0&&target.state!=='death');
 const farthestFirst=(a,b)=>distance(b,s)-distance(a,s)||a.id-b.id;
 const survivor=victims.filter(u=>u.kind!=='tank'&&u.vehicleKind!=='bradley'&&!isHordeBoss(u)).sort(farthestFirst)[0]
  ??victims.filter(u=>u.kind==='tank').sort(farthestFirst)[0];
 if(survivor&&!game.coalition){
  survivor.invulnerable=false;
  if(survivor.state==='ride'){
   survivor.state='idle';
   survivor.h=0;
   game.resolveCover(survivor,0,0);
  }
  const hp=survivor.hp;
  game.downUnit(survivor,attacker,false,{allowTank:true});
  game.roundStats?.recordDamage(attacker,survivor,hp-survivor.hp);
 }
 let kills=0;
 for(const target of victims){
  if(target===survivor)continue;
  if(isHordeBoss(target))game.hit(target,target.maxHp*HORDE_BOSS_RULES.NUCLEAR_DAMAGE_FRACTION,{attacker,kind:'blast'});
  else game.killUnit(target,attacker);
  if(target.state==='death')kills++;
 }
 // Riders already exist as real units; waiting calls have not created victims yet.
 game.vehicles=game.vehicles.filter(v=>v.team!==enemy);
 game.supports=game.supports.filter(v=>v.team!==enemy);
 clearIncendiaryFire(game,enemy);
 game.supportMissiles=game.supportMissiles.filter(p=>p.team!==enemy);
 game.state.support.pending=game.state.support.pending.filter(p=>p.team!==enemy);
 game.bullets=game.bullets.filter(p=>p.team!==enemy);
 game.grenades=game.grenades.filter(p=>p.team!==enemy);
 const point={x:s.x,z:s.z,h:0},radius=Math.hypot(game.width,game.depth);
 (game.nuclearCraters??(game.nuclearCraters=[])).push({id:s.id,sourceId:s.id,team:s.team,x:s.x,z:s.z,radius:Math.max(420,Math.min(680,game.depth*.3)),depth:36,seed:s.id});
 game.effect('nuclearExplosion',point,{team:s.team,sourceId:s.id,radius,life:NUCLEAR_RULES.EFFECT_SECONDS,duration:NUCLEAR_RULES.EFFECT_SECONDS});
 game.effect('cameraShake',point,{strength:24,maxPixels:14,global:true,allowAfterVictory:true,life:1.1,duration:1.1,startedAt:game.time,sourceId:s.id});
 game.emit('explosion',{...point,team:s.team,kind:'nuke',support:true,supportId:s.id,radius});
 const result={kills,survivorId:survivor?.id??null};
 game.emit('nuclearDetonation',{...point,team:s.team,...(s.ownerFaction?{ownerFaction:s.ownerFaction}:{}),supportId:s.id,...result});
 game.checkVictory();
 return result;
}
