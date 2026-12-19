import {supportAccount} from './tactical-support.js';
import {isReinforcementMode} from './game-modes.js';

const validTeam=value=>value===0||value==='0'?0:value===1||value==='1'?1:null;

export const resolveSupportNoticeTeam=game=>validTeam(game.player?.team)??validTeam(game.config?.playerTeam);

/** Simulation deadlines drive readiness; wall time only fades already shown notices. */
export class SupportReadyNotices{
 constructor({durationMs=5000,maxVisible=3}={}){this.durationMs=durationMs;this.maxVisible=maxVisible;this.reset();}
 reset(){this.game=null;this.gameState=null;this.team=null;this.slot=null;this.previousTime=null;this.announced=new Map();this.visible=[];this.pending=[];this.serial=0;}
 bind(game,team,time,slot=null){this.game=game;this.gameState=game.state;this.team=team;this.slot=slot;this.previousTime=time;this.announced.clear();this.visible.length=0;this.pending.length=0;}
 update(game,team,definitions,wallTime=0){
  const time=Number(game.time??game.state?.time),receiver=validTeam(team),account=supportAccount(game,receiver);
  const active=(isReinforcementMode(game.config?.mode)||game.coalition)&&game.state?.winner==null&&account&&Number.isFinite(time);
  if(!active){this.bind(game,receiver,Number.isFinite(time)?time:0);return this.visible;}
  const {readyAt:deadlines,slot}=account;
  if(this.game!==game||this.gameState!==game.state||this.team!==receiver||this.slot!==slot||this.previousTime===null||time<this.previousTime){this.bind(game,receiver,time,slot);return this.visible;}
  for(const [kind,definition]of Object.entries(definitions)){
   const deadline=Number(deadlines[kind]);
   if(!Number.isFinite(deadline)||deadline<=0||deadline<=this.previousTime||deadline>time||this.announced.get(kind)===deadline)continue;
   this.announced.set(kind,deadline);this.pending.push({id:++this.serial,kind,label:definition.label||kind,readyAt:deadline});
  }
  this.previousTime=time;this.visible=this.visible.filter(item=>item.expiresAt>wallTime);
  while(this.visible.length<this.maxVisible&&this.pending.length)this.visible.push({...this.pending.shift(),shownAt:wallTime,expiresAt:wallTime+this.durationMs});
  return this.visible;
 }
}
