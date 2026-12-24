import {rearAirstrikeEdge} from './fortifications.js';

// Strategic control is determined by deployed infantry, not the command key.
// Both sides use the same protected strip as the airstrike placement check.
export const FRONTLINE_RULES=Object.freeze({
 MIN_FIT_HP:.45,MIN_REAR:24,REAR_SHARE:.75,MIDFIELD:.45,LEAD:6,
 WARNING:8,LOCK:18,RELIEF:3,COMBAT_RATE:.5,INTERVAL:5,INCOME:50,ROTATION:20,GROUPS:5,
});

export function initializeFrontline(game){
 if(game.config.mode!=='ArmorConflict'||game.config.training)return;
 game.state.frontline={team:null,elapsed:0,relief:0,warning:false,active:false,payout:0,
  escorted:false,fit:[0,0],rear:[0,0],forward:[0,0]};
}

const rearThreshold=count=>Math.max(FRONTLINE_RULES.MIN_REAR,Math.ceil(count*FRONTLINE_RULES.REAR_SHARE));
const fit=u=>u.kind==='human'&&u.supportRole!=='runner'&&u.hp>0&&u.hp>=u.maxHp*FRONTLINE_RULES.MIN_FIT_HP&&
 !u.garrisonRole&&!u.mounted&&!u.parachute&&!(u.h>1)&&u.state!=='wounded'&&u.state!=='ride'&&u.state!=='death';

function surroundedTeam(game,line){
 const {fit:count,rear,forward}=line,R=FRONTLINE_RULES;
 count.fill(0);rear.fill(0);forward.fill(0);
 if(!game.rearDefenses?.[0]||!game.rearDefenses[1])return null;
 const left=rearAirstrikeEdge(game.rearDefenses[0]),right=rearAirstrikeEdge(game.rearDefenses[1]);
 for(const u of game.units){
  if(!fit(u)||u.x<0||u.x>game.width)continue;
  const team=u.team;
  count[team]++;
  if(team?u.x>=right:u.x<=left)rear[team]++;
  if((team?game.width-u.x:u.x)>=game.width*R.MIDFIELD)forward[team]++;
 }
 for(let team=0;team<2;team++){
  if(rear[team]>=rearThreshold(count[team])&&forward[1-team]-forward[team]>=R.LEAD)return team;
 }
 return null;
}

export function updateFrontline(game,dt){
 const line=game.state.frontline,R=FRONTLINE_RULES;
 if(!line||game.state.paused||game.state.winner!==null||!(dt>0&&Number.isFinite(dt)))return 0;
 const team=surroundedTeam(game,line);
 if(line.team!==null&&team!==line.team){
  // Short lapses do not reset the clock. No income accrues during a lapse.
  line.relief+=dt;
  if(line.relief+1e-8<R.RELIEF&&line.fit[line.team]>=R.MIN_REAR)return 0;
  if(line.warning)game.emit('frontlineLifted',{team:line.team,active:line.active});
  Object.assign(line,{escorted:false,team:null,elapsed:0,relief:0,warning:false,active:false,payout:0});
 }
 if(team===null)return 0;
 line.team=team;
 line.relief=0;
 line.elapsed+=dt;
 if(!line.warning&&line.elapsed+1e-8>=R.WARNING){
  line.warning=true;
  if(line.elapsed+1e-8<R.LOCK)game.emit('frontlineWarning',{team});
 }
 if(!line.active&&line.elapsed+1e-8>=R.LOCK){
  line.active=true;game.emit('frontlineLocked',{team});
 }
 if(!line.active)return 0;
 // Open the line for a rotating assault element only under armor cover.
 const escort=u=>u.team!==team&&(u.kind==='tank'||u.persistentArmor)&&u.deploymentComplete&&
  u.hp>u.maxHp*.3&&(team?u.x:game.width-u.x)>=game.width*.5;
 line.escorted=game.units.some(escort)||game.supports.some(escort);
 line.payout+=Math.min(dt,Math.max(0,line.elapsed-R.LOCK));
 const ticks=Math.floor((line.payout+1e-8)/R.INTERVAL);
 line.payout=Math.max(0,line.payout-ticks*R.INTERVAL);
 return ticks*R.INCOME;
}

// Spread the screen across the existing six lanes. Direct commands, nearby
// threats, aid, retreat, and the map's own objective take precedence.
const positions=new WeakMap();
export function containmentPost(game,u,enemy){
 const line=game.state.frontline;
 if(!line?.warning||u.team===line.team||u.order||u.player||!fit(u))return;
 if(enemy&&(line.team?game.width-enemy.x:enemy.x)>game.width*.25)return;
 const R=FRONTLINE_RULES;
 const assaultGroup=Math.floor((line.elapsed+1e-8-R.LOCK)/R.ROTATION)%R.GROUPS;
 if(line.escorted&&u.id%R.GROUPS===assaultGroup)return;
 let post=positions.get(u);
 if(!post){
  const forward=.52+(u.id%11)*.011;
  const goal={x:game.width*(u.team?1-forward:forward),
   z:Math.max(65,Math.min(game.depth-65,(u.laneZ??u.z)+((u.id*7)%13-6)*29))};
  post=game.route(u,goal).at(-1);
  if(post)positions.set(u,post);
 }
 return post;
}

export function frontlineStatus(line,viewer){
 if(!line?.warning)return null;
 const R=FRONTLINE_RULES,behind=viewer===line.team,ahead=viewer===1-line.team;
 const side=behind?'我方':ahead?'敌方':line.team?'橙队':'蓝队';
 const leading=behind?'敌方':ahead?'我方':line.team?'蓝队':'橙队';
 if(line.relief>0){
  const seconds=Math.ceil(R.RELIEF-line.relief-1e-8);
  return {tone:'lift',label:line.active?'封锁松动':'战线变化',
   hint:'保持态势 '+seconds+' 秒即可解除'+(line.active?'封锁':'预警'),progress:1-line.relief/R.RELIEF};
 }
 // Only the home side gets an estimate from its own current roster.
 const exit=behind?'再派 '+(line.rear[viewer]-rearThreshold(line.fit[viewer])+1)+' 人越过沙袋线':'';
 if(!line.active){
  const seconds=Math.ceil(R.LOCK-line.elapsed-1e-8);
  return {tone:behind?'risk':'warn',label:side+'主力后撤',
   hint:behind?seconds+' 秒后战果积分减半 · '+exit:
    leading+'再控制中场 '+seconds+' 秒将形成封锁',progress:line.elapsed/R.LOCK};
 }
 const income=leading+'每 '+R.INTERVAL+' 秒 +'+R.INCOME+' 分';
 return {tone:behind?'risk':'hold',label:side+'遭封锁',
  hint:behind?'战果积分减半 · '+exit+'并保持 '+R.RELIEF+' 秒':
   income+' · '+side+'战果积分减半',progress:behind?1:line.payout/R.INTERVAL};
}
