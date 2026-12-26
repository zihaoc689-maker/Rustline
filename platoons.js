import {distance,clamp} from './catalog.js';
import {nearestSupplyStation} from './fortifications.js';
import {WEAPONS} from './arsenal.js';
import {sample} from './operations.js';

export const TEAM_TASKS=Object.freeze({
 suppress:'火力压制',coverExit:'掩护撤退',spread:'分散',escort:'护卫',silent:'禁止开火',repair:'返回维修'
});
export const TASK_POINTS=['suppress','escort'];
export const TEAM_FILTER={all:'全部',human:'步兵',tank:'坦克',armor:'战车'};
export const eligible=(g,u)=>!!u&&u.hp>0&&u.id!==g.playerId&&!u.player&&!u.garrisonRole&&!u.bannerTruck&&u.supportRole!=='runner'
 &&!['ride','death','wounded'].includes(u.state)&&(u.kind==='human'||u.kind==='tank'||u.persistentArmor&&u.deploymentComplete)
 &&u.team===g.config.playerTeam&&(!g.coalition||u.ownerFaction===g.config.playerFaction);

export function selectSquad(g,rect,filter='all',append=false){
 if(!g.front)return [];
 const ids=new Set(append?g.front.selection:[]);
 for(const u of g.combatants()){
  if(!eligible(g,u)||filter!=='all'&&filter!==u.kind)continue;
  if(!rect||u.x>=rect.minX&&u.x<=rect.maxX&&u.z>=rect.minZ&&u.z<=rect.maxZ)ids.add(u.id);
 }
 g.front.selection=[...ids];g.front.formation=0;g.front.selecting=true;
 return g.front.selection;
}
export function useSquad(g,n,store=false){
 const s=g.front;if(!s||!(n>=1&&n<=5))return [];
 const active=new Set(g.combatants().filter(u=>eligible(g,u)).map(u=>u.id));
 if(store)s.groups[n-1]=s.selection.filter(id=>active.has(id));
 s.formation=n;s.selecting=true;
 return s.selection=s.groups[n-1].filter(id=>active.has(id));
}
const copyPoint=u=>({x:u.x,z:u.z});
export function escortTarget(g,p){
 if(!Number.isFinite(p?.x)||!Number.isFinite(p.z))return;
 let best=null,cost=200;
 for(const a of g.combatants()){
  if(a.team!==g.config.playerTeam||a.hp<=0||a.state==='wounded'||a.state==='ride'||a.bannerTruck||a.supportRole==='runner')continue;
  const d=distance(a,p);
  if(d<=cost||p.targetId===a.id){best=a;cost=d;if(a.id===p.targetId)break;}
 }
 return best&&{...copyPoint(best),targetId:best.id};
}
function clampPoint(g,x,z,edge=50){return {x:clamp(x,edge,g.width-edge),z:clamp(z,edge,g.depth-edge)};}
export function activateOrder(g,u,node){
 const {task,leaderId,slot,point,unitIndex=slot,selected=false}=node;
 const extended=Object.hasOwn(TEAM_TASKS,task);
 const kind=extended?'hold':task;
 const order={kind,leaderId,slot,unitIndex,selected,until:g.time+(task==='repair'?55:18)};
 if(point)order.point={...point};
 if(extended){
  order.directive=task;
  order.fixed=true;
  order.point=copyPoint(u);
  if(task==='suppress')order.zone={...point};
  if(task==='escort')order.guardId=point.targetId;
  if(task==='repair'){
   const depot=nearestSupplyStation(g,u);
   if(!depot){u.order=null;return;}
   order.point=copyPoint(depot);
  }
  if(task==='spread'){
   const angle=(unitIndex+u.id%3*.17)*2.4,dist=u.kind==='human'?175:345;
   order.point=clampPoint(g,u.x+Math.cos(angle)*dist,u.z+Math.sin(angle)*dist,u.kind==='human'?38:155);
  }
  if(task==='coverExit'){
   order.kind=unitIndex%2?'hold':'retreat';
   order.swapAt=g.time+3.2;
   if(order.kind==='retreat')delete order.point;
  }
 }
 if(u.mounted)g.dismount(u);
 g.releaseCover?.(u);u.fieldCover=null;u.infantryLeapfrog=null;
 u.order=order;u.tacticalState=order.kind==='retreat'?'retreat':'advance';
 u.navGoal=null;u.navUntil=0;u.navPath=[];
 if(u.persistentArmor)u.roamPlan=null;
}
export function queueSquadOrder(g,u,node,append){
 if(append&&(u.order||u.orderQueue?.length)){
  const q=u.orderQueue??=[];
  if(q.length>=8)return false;
  q.push(node);return true;
 }
 delete u.orderQueue;
 activateOrder(g,u,node);
 return !!u.order;
}
export function updateSquadOrders(g,roster){
 for(const u of roster){
  if(!u.order&&!u.orderQueue?.length)continue;
  if(u.hp<=0||u.state==='wounded'||u.player||u.garrisonRole){delete u.orderQueue;u.order=null;continue;}
  const o=u.order;
  if(o){
   if(o.until<=g.time)u.order=null;
   else if(o.directive==='coverExit'&&g.time>=o.swapAt&&o.kind!=='retreat'){
    o.kind='retreat';delete o.point;u.tacticalState='retreat';u.roamPlan=null;
   }else if(o.directive==='escort'){
    const guard=g.findControllable(o.guardId);
    if(!guard||guard.hp<=0||guard.state==='wounded')u.order=null;
    else{
     const gap=u.kind==='human'?110:275,angle=o.slot*2.4+(u.team?0:Math.PI);
     const p=clampPoint(g,guard.x+gap*Math.cos(angle),guard.z+gap*Math.sin(angle));
     if(distance(o.point,p)>32){o.point=p;u.roamPlan=null;}
    }
   }else if(o.directive==='repair'&&u.hp>=u.maxHp&&!u.faults)u.order=null;
   else if(o.directive==='suppress'){
    const zone=o.zone;
    if(distance(u,zone)>(WEAPONS[u.cannon?.weapon??u.weapon]?.range??800)*.88)o.point=zone;
    else if(o.point===zone)o.point=copyPoint(u);
   }
  }
  if(!u.order&&u.orderQueue?.length){
   const node=u.orderQueue.shift();
   if(g.findControllable(node.leaderId)?.hp>0)activateOrder(g,u,node);else delete u.orderQueue;
  }
 }
}
export function suppressionAim(g,u){
 if(u.order?.directive!=='suppress'||u.player)return null;
 const {zone}=u.order;
 const k=Math.floor(g.time*4)+u.id*72;
 return clampPoint(g,zone.x+(sample(g.config.seed,k)-.5)*200,zone.z+(sample(g.config.seed,k+923)-.5)*155);
}
export function orderedFire(g,u,dt){
 const task=u.order?.directive;
 if(task==='silent'){u.crouched=true;return true;}
 if(task!=='suppress')return false;
 const aim=suppressionAim(g,u),weapon=WEAPONS[u.weapon];
 if(!aim||!weapon||weapon.melee)return false;
 u.aimX=aim.x;u.aimZ=aim.z;u.facing=aim.x>=u.x?1:-1;
 if(distance(u,aim)>weapon.range*.92){g.navigate(u,aim,dt,true);return true;}
 u.crouched=true;
 if(u.ammo<=0)g.requestReload(u);
 else if(!u.reloadTime&&g.time%1.2<.82)g.fire(u,aim);
 return true;
}
