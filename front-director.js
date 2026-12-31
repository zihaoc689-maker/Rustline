import {isBannerAssaultUnit,mistCanSee} from './banner-rules.js';

const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const fit=u=>u.hp>0&&!['ride','death','wounded'].includes(u.state)&&u.h<=100;
const free=u=>!u.player&&!u.order&&!u.garrisonRole&&!u.mounted&&!u.action&&!u.repairRoute&&!isBannerAssaultUnit(u);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const armor=u=>u.kind==='tank'||u.kind==='armor';
export const sectorOf=(g,u)=>clamp(Math.floor(u.z*3/g.depth),0,2);
const policies={
 US:{line:.98,spacing:88,respond:3,engage:575,breakOff:.46},
 Russia:{line:.75,spacing:62,respond:4,engage:465,breakOff:.30},
 Europe:{line:1.12,spacing:106,respond:2,engage:650,breakOff:.42},
 Pacific:{line:.86,spacing:122,respond:5,engage:570,breakOff:.41},
 BrokenBanner:{line:.73,spacing:168,respond:3,engage:465,breakOff:.34}
};
const sides={us:'US',ru:'Russia',eu:'Europe',wp:'Pacific',bb:'BrokenBanner'};
const sideOf=u=>u.ownerFaction??sides[u.supportFaction]??u.faction;
export function doctrine(u){return policies[sideOf(u)]??policies.US;}
export function combatWeight(u,now=0){
 if(!u||u.hp<=0||['ride','wounded','death'].includes(u.state))return 0;
 const value=u.kind==='tank'?12:u.bannerTruck?6:u.kind==='armor'?6:u.supportRole==='runner'?3:
  u.monsterVariant?(u.maxHp>10000?14:u.maxHp>700?3:1):u.heavy||u.supportRole==='heavy'?2.5:u.duty&&u.duty!=='rifle'?1.3:1;
 const readiness=.3+.7*clamp(u.hp/Math.max(1,u.maxHp),0,1);
 return value*readiness*(1+.12*(u.veteran?.level||0))*(u.disabledUntil>now||u.thermobaricUntil>now?.3:1)*
  (u.faults?.gun?.68:1)*(u.faults?.drive?.84:1)*(u.pressure>=72?.65:1);
}
function observed(g,allies,e){
 if(!Number.isFinite(g.sightLimit)&&!(g.state.mistVisionUntil>g.time))return true;
 return allies.some(a=>Math.abs(a.x-e.x)<g.sightLimit&&g.aiCanAcquire(a,e,Infinity,dist(a,e))&&mistCanSee(g,a,e));
}
function point(g,x,z,until,reason){
 return {x:clamp(x,42,g.width-42),z:clamp(z,52,g.depth-52),until:g.time+until,reason};
}
function threatened(g,a,foes,radius){
 return foes.some(e=>Math.abs(e.x-a.x)<radius&&dist(e,a)<radius&&!g.lineBlocked(e,a));
}
export function safeDuty(g,a){
 return !g.front||!a.exposedUntil||a.exposedUntil<=g.time;
}
// Keep AI decisions on simulation time. One side is analysed per pulse, away
// from weapon ticks. Only contacts actually available to the side are used.
export function directFront(g){
 const f=g.front;
 if(!f||g.time<2||g.time<(f.nextPlan??0))return;
 const team=g.coalition?0:f.planSide??0;
 f.planSide=1-team;f.nextPlan=g.time+(g.coalition?.48:.23);
 const units=g.combatants(),ours=units.filter(a=>a.team===team&&fit(a)&&!a.monsterVariant);
 if(!ours.length)return;
 const foes=units.filter(e=>e.team!==team&&fit(e)&&observed(g,ours,e));
 const lane=[0,0,0],danger=foes.filter(isBannerAssaultUnit);
 for(const a of ours)lane[sectorOf(g,a)]+=combatWeight(a,g.time);
 for(const e of foes)lane[sectorOf(g,e)]-=combatWeight(e,g.time);
 const clouds=g.supports.filter(s=>s.kind==='banner-mist'&&s.team!==team&&s.phase==='active'&&s.field.until>g.time);
 const armorColumn=ours.filter(armor),retreaters=armorColumn.filter(a=>a.repairRoute||a.order?.kind==='retreat');
 const damaged=armorColumn.filter(a=>!a.bannerTruck&&(a.faults||a.hp<a.maxHp*.79));
 const reserved=new Set(),forward=team?-1:1;
 for(const a of units){
  if(a.team!==team||a.state!=='wounded')continue;
  if(threatened(g,a,foes,295)||clouds.some(c=>Math.abs(c.x-a.x)<c.width/2))a.exposedUntil=g.time+.58;
 }
 for(const a of ours){
  if(!free(a))continue;
  const dir=doctrine(a),armored=armor(a);
  if(armored&&!a.deploymentComplete)continue;
  const cloud=clouds.find(s=>Math.abs(s.x-a.x)<s.width/2+90);
  if(cloud){
   const side=Math.sign(a.x-cloud.x)||-forward;
   a.directed=point(g,cloud.x+side*(cloud.width/2+170),a.z,1,'mist');continue;
  }
  const incoming=danger.find(e=>Math.abs(e.x-a.x)<890&&dist(e,a)<(e.bannerTruck?890:550)&&g.aiCanAcquire(a,e));
  if(incoming){
   a.directed=point(g,a.x+Math.sign(a.x-incoming.x||-forward)*275,a.z+Math.sign(a.z-incoming.z||a.id%2-.5)*210,.7,'break');continue;
  }
  const retreat=retreaters.find(r=>r!==a&&(r.x-a.x)*forward>0&&Math.abs(a.x-r.x)<390&&Math.abs(a.z-r.z)<(armored?146:85));
  if(retreat){
   a.directed=point(g,a.x-32*forward,retreat.z+Math.sign(a.z-retreat.z||a.id%2-.5)*(armored?228:150),.75,'yield');continue;
  }
  if(a.duty==='engineer'&&a.hp>a.maxHp*.46){
   let vehicle,min=Infinity;
   for(const v of damaged){
    if(reserved.has(v.id)||dist(a,v)>820||threatened(g,v,foes,dir.engage*.65))continue;
    const score=dist(a,v)-260*Number(!!v.faults)-310*(1-v.hp/v.maxHp);
    if(score<min){min=score;vehicle=v;}
   }
   if(vehicle){
    reserved.add(vehicle.id);a.directed=point(g,vehicle.x-100*forward,vehicle.z+36,.73,'service');continue;
   }
  }
  if(a.directed?.reason==='shift'&&a.directed.until>g.time)continue;
  if(!armored||g.coalition||g.state.breakthrough||g.time<10)continue;
  const far=foes.every(e=>Math.abs(a.x-e.x)>dir.engage||dist(a,e)>dir.engage);
  if(far&&a.hp/a.maxHp<dir.breakOff&&a.hp/a.maxHp>.28&&a.faults){
   a.directed=point(g,a.x-forward*246,a.z,.7,'preserve');continue;
  }
  const close=armorColumn.find(v=>v!==a&&v.id<a.id&&Math.abs(v.z-a.z)<dir.spacing&&Math.abs(v.x-a.x)<320);
  if(close&&far)a.directed=point(g,a.x+forward*44,a.z+Math.sign(a.z-close.z||a.id%2-.5)*(dir.spacing+42),.65,'space');
 }
 if(g.coalition||g.state.breakthrough||g.time<14||!foes.length)return;
 const next=f.shiftAt??=[0,0];
 if(g.time<next[team])return;
 next[team]=g.time+5.5;
 const weak=lane.indexOf(Math.min(...lane)),strong=lane.indexOf(Math.max(...lane));
 if(lane[weak]>=-1||lane[strong]-lane[weak]<6)return;
 const response=ours.filter(a=>free(a)&&sectorOf(g,a)===strong&&a.hp>a.maxHp*.57&&!(a.directed?.until>g.time)&&
  (!armor(a)||a.deploymentComplete&&sideOf(a)==='Pacific')&&!threatened(g,a,foes,520))
  .sort((a,b)=>(a.x-b.x)*forward||a.id-b.id);
 const cap=Math.min(doctrine(ours[0]).respond,Math.ceil(response.length*.4));
 for(let n=0;n<cap;n++){
  const a=response[n],z=(weak+.5)*g.depth/3+((a.id%5)-2)*46;
  a.directed=point(g,a.x+forward*210,z,6.4,'shift');
 }
}
export function directionFor(g,u){
 if(u.tideGoal?.until>g.time&&free(u)&&dist(u,u.tideGoal)>65)return u.tideGoal;
 const p=u.directed;
 return g.front&&p?.until>g.time&&free(u)&&dist(u,p)>32?p:null;
}
export function maneuver(g,u,enemy,dt){
 const p=directionFor(g,u);
 if(!p||u.prone||u.supportRole==='runner'||u.hp<u.maxHp*.25)return false;
 if((p.reason==='shift'||p.reason==='service')&&enemy&&dist(u,enemy)<doctrine(u).engage)return false;
 if(u.covering)g.releaseCover(u);
 g.navigate(u,p,dt,true);
 if(enemy&&p.reason==='break'&&dist(u,enemy)<850&&!g.lineBlocked(u,enemy))g.fire(u,enemy);
 return true;
}
// Only a shot already fired by a different vehicle can reserve a target.
// Misses, interceptions and obstructed shots release it automatically.
export function reserveShell(g,tank,target,shot){
 if(!g.front||!target?.id||!shot||shot.weapon!=='AbramsCannon')return;
 shot.reservedTarget=target.id;shot.reservedBy=tank.id;
 shot.predicted=armor(target)?890:340;
}
export function coordinateFire(g,v,list){
 if(!g.front||list.length<2||v.order?.kind==='focus'||g.coalition)return;
 const dangerous=list.find(a=>isBannerAssaultUnit(a)&&dist(v,a)<(a.bannerTruck?1260:780)&&!g.lineBlocked(v,a));
 if(dangerous){list.splice(list.indexOf(dangerous),1);list.unshift(dangerous);return;}
 const busy=new Set();
 for(const b of g.bullets){
  if(b.reservedTarget==null||b.reservedBy===v.id||b.team!==v.team)continue;
  const a=list.find(e=>e.id===b.reservedTarget);
  if(a&&a.hp<=b.predicted&&dist(a,b)<1500)busy.add(a.id);
 }
 if(busy.size&&list.some(e=>!busy.has(e.id)&&!g.lineBlocked(v,e))){
  for(let i=list.length-1;i>=0;i--)if(busy.has(list[i].id))list.splice(i,1);
 }
}
