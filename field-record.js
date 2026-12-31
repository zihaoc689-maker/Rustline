import {experienceOwner} from './veterancy.js';
import {dutyCredit,ROLES} from './squad-roles.js';
import {mistCanSee,mistVisionProgress} from './banner-rules.js';
import {sharedSpotted} from './air-recon.js';
import {combatWeight,sectorOf} from './front-director.js';
import {SUPPORT_REPORT_LABELS} from './battle-report.js';
import {SYSTEMS,moduleSight} from './armor-systems.js';

export function newRecord(){
 return {roster:new Map(),contacts:new Map(),calls:[],callById:new Map(),samples:[],highlights:[],messages:[],
  bearings:[],nextSample:0,nextContact:0,peak:0,aces:0,intercepts:0,indirectKills:0,indirectVehicles:0};
}
const trim=(arr,n)=>{if(arr.length>n)arr.splice(0,arr.length-n);};
const armor=u=>u.kind==='tank'||u.kind==='armor'||u.vehicleKind==='bradley';
const mine=(g,a)=>a?.team===g.config.playerTeam&&(!g.coalition||!a.ownerFaction||a.ownerFaction===g.config.playerFaction);
const alive=u=>u.hp>0&&!['death','ride'].includes(u.state);
export function unitTitle(u){
 if(!u)return '未识别';
 return u.bannerTruck?'死亡快车':u.supportRole==='runner'?'亡命冲锋':u.monsterVariant?u.name||'怪物':
  armor(u)?u.veteran?.name||u.name||'装甲单位':u.supportRole==='heavy'?'重甲兵':ROLES[u.duty]?.name??'步兵';
}
function enrol(g,u){
 const l=g.front.record;
 let r=l.roster.get(u.id);
 if(!r){
  r={id:u.id,team:u.team,ownerFaction:u.ownerFaction??u.faction,model:u.supportFaction,name:unitTitle(u),
   group:armor(u)?'armor':u.monsterVariant?'monster':'foot',duty:u.duty,level:0,arrived:g.time,
   damage:0,soaked:0,kills:0,downs:0,assists:0,vehicles:0,rescues:0,healed:0,repairs:0,logistics:0};
  l.roster.set(u.id,r);
 }
 if(u.service){
  r.healed=u.service.aid??0;r.repairs=(u.service.repairs??0)+(u.service.sandbags??0);
  r.logistics=(u.service.relay??0)+(u.service.ammunition??0)*2;r.rescues=u.service.rescues??0;
 }
 r.level=u.veteran?.level??0;
 return r;
}
function feed(g,text,tone='info',life=2.6){
 const list=g.front.record.messages,prior=list.at(-1);
 if(prior?.text===text&&prior.at>g.time-.9)return;
 list.push({text,at:g.time,until:g.time+life,tone});trim(list,7);
}
function story(g,text,team,where){
 const list=g.front.record.highlights;
 list.push({at:g.time,text,team,x:where?.x,z:where?.z});trim(list,360);
}
export function recordCall(g,s,spec,kind,deployment={}){
 if(!g.front)return;
 const l=g.front.record,active=['armor','tank','steelFlood','assault','paradrop','veterans'].includes(kind)||
  ['pacific-transport','banner-truck','banner-runners'].includes(spec.effectKind);
 const entry={kind,label:spec.label,team:s.team,ownerFaction:s.ownerFaction,at:g.time,id:s.id,cost:spec.cost,
  damage:0,kills:0,downs:0,vehicles:0,points:0,affected:deployment.affectedUnits??deployment.passengers??0,active,
  damaging:active||!!s.planes||s.kind==='banner-mist'||kind==='nuke'||kind==='mortar'||s.kind==='missile',
  closeAt:g.time+(spec.ultimateKind?spec.warning+({rolling:19,swarm:50,aegis:55,tide:90,leviathan:120}[spec.ultimateKind]??60):active?6:s.kind==='banner-mist'?22:kind==='a10'?16:kind==='incendiary'?24:kind==='nuke'?11:10)};
 l.calls.push(entry);
 for(const id of [s.id,...(deployment.supportIds??[]),...(s.planes??[]).map(a=>a.id),...(s.cargo??[]).map(a=>a.id)])if(id!=null)l.callById.set(id,entry);
 if(armor(s)||kind==='steelFlood'||kind==='nuke'||spec.cost>=260||s.kind==='banner-mist')story(g,spec.label+' 入场',s.team,s);
}
export function connectCall(g,id,spawned){
 const lookup=g.front?.record.callById,call=lookup?.get(id);
 if(call)lookup.set(spawned,call);
}
function sourceOf(g,a,target){
 const l=g.front.record;
 const ground=a?.reportSupport==='truckBlast'||a?.reportSupport==='runnerBlast';
 const id=a?experienceOwner(a)??(ground?a.callId??a.id:null):target.state==='wounded'?target.downedByUnitId:null;
 const call=a?l.callById.get(a.ultimateId??a.callId??a.sourceId??a.supportVehicleId??a.id):target.state==='wounded'?target.downCall:null;
 let row=l.roster.get(id);
 if(id!=null&&!row){
  const u=g.units.find(u=>u.id===id)??g.supports.find(u=>u.id===id);
  if(u)row=enrol(g,u);
 }
 return {id,row,call};
}
// Store just a direction for HUD feedback. Neither hit indicators nor ghost
// contacts keep a live reference to a moving attacker behind the fog.
export function recordImpact(g,target,attacker,amount,kind){
 if(!g.front||!(amount>0)||target.team===attacker?.team)return;
 const l=g.front.record,r=enrol(g,target);
 r.soaked+=amount;
 if(!attacker)return;
 const {row,call,id}=sourceOf(g,attacker,target);
 if(row)row.damage+=amount;
 if(call){call.damage+=amount;call.closeAt=Math.max(call.closeAt,g.time+3);}
 if(id!=null){
  const hits=target.contributors??=new Map();
  hits.set(id,g.time);
 }
 if(target.id!==g.playerId)return;
 const dx=(attacker.x??target.x)-target.x,dz=(attacker.z??target.z)-target.z;
 const label=SUPPORT_REPORT_LABELS[attacker.reportSupport]??call?.label??row?.name??({melee:'近战',burn:'燃烧',mist:'毒雾',blast:'爆炸'}[kind]||unitTitle(attacker));
 const key=label+'/'+kind,prior=r.recent??=[];
 const item=prior.at(-1);
 if(item?.key===key&&item.at>g.time-.45){item.amount+=amount;item.at=g.time;}
 else{prior.push({key,label,amount,kind,at:g.time});trim(prior,18);}
 if(Number.isFinite(dx+dz)&&Math.abs(dx)+Math.abs(dz)>1){
  l.bearings.push({unitId:target.id,theta:Math.atan2(dz*.7,dx),at:g.time,amount});trim(l.bearings,6);
 }
 if(r.lowUntil>g.time||target.hp<=0||target.hp>target.maxHp*.25)return;
 feed(g,armor(target)?'装甲告急 · 建议返回维修':'重伤 · 寻找掩护或医疗兵','warn');
 r.lowUntil=g.time+9;
}
export function resolveCombat(g,t,a,down,points){
 if(!g.front)return;
 const victim=enrol(g,t),l=g.front.record;
 if(!down){
  victim.lost=g.time;
  if(t.kind==='monster')l.roster.delete(t.id);
 }
 if(!down&&t.id===g.playerId){
  l.loss={id:t.id,at:g.time,name:unitTitle(t),kills:victim.kills,damage:victim.damage,
   hits:(victim.recent??[]).filter(h=>g.time-h.at<=10).slice(-6)};
 }
 if(a?.team===t.team)return;
 const {id,row,call}=sourceOf(g,a,t);
 if(down)t.downCall=call;
 if(!down&&!row&&mine(g,call??a)){
  l.indirectKills++;if(armor(t))l.indirectVehicles++;
 }
 if(call){call[down?'downs':'kills']++;call.points+=points||0;if(!down&&armor(t))call.vehicles++;}
 if(row){
  row[down?'downs':'kills']++;
  if(!down&&armor(t))row.vehicles++;
  if(id===g.playerId){
   if(!down){
    row.streak=g.time-(row.lastKill??-Infinity)<=6?row.streak+1:1;
    row.lastKill=g.time;
    if(row.streak===3||row.streak%5===0)story(g,unitTitle(g.player)+' · '+row.streak+' 连杀',row.team,t);
   }
   const multi=!down&&row.streak>=2?'  ·  '+row.streak+' 连杀':'';
   feed(g,(down?'击倒  ':armor(t)?'击毁  ':'击杀  ')+unitTitle(t)+multi,'gold');
  }
 }
 if(!down&&armor(t))story(g,unitTitle(t)+' 被摧毁',t.team,t);
 if(!down&&t.contributors)for(const [helper,time] of t.contributors){
  if(helper===id||g.time-time>10)continue;
  const assist=l.roster.get(helper);
  if(!assist||assist.team===t.team)continue;
  assist.assists++;
  const u=g.veterancy?.live.get(helper);
  if(u&&alive(u))dutyCredit(g,u,'assists',1);
 }
 if(!down)delete t.contributors;
}
const reportTypes=new Set(['promotion','moduleHit','moduleRestored','armorRicochet','leopardCriticalImpact',
 'ztz100Intercept','heal','hordeBossDefeated','hordeBossEntered','hordeFinalSweep','signalTowerDestroyed',
 'supportArrived','breach','breachArmed','breachSafe','breachAdvance']);
export function observeEvent(g,type,d){
 if(!g.front)return;
 if(type==='victory'){sampleField(g,true);return;}
 if(!reportTypes.has(type))return;
 const l=g.front.record,own=g.playerId!=null&&d.unitId===g.playerId;
 const fired=g.playerId!=null&&(d.sourceId===g.playerId||typeof d.sourceId==='string'&&d.sourceId.startsWith(g.playerId+':'));
 switch(type){
  case 'supportArrived':if(d.unitId!=null)connectCall(g,d.supportId,d.unitId);break;
  case 'promotion':
   if(own)feed(g,d.level===3?'晋升王牌':'晋升 '+d.level+' 级','gold');
   if(d.level===3){story(g,'王牌诞生 · #'+d.unitId,d.team,d);if(mine(g,g.veterancy?.live.get(d.unitId)??d))l.aces++;}break;
  case 'heal':
   if(own||d.targetId===g.playerId)feed(g,d.unitId===d.targetId?'包扎完成':'救援成功','good');break;
  case 'moduleHit':if(own)feed(g,SYSTEMS[d.part]?.name+(d.severe?' 严重受损':' 受损'),'warn');break;
  case 'moduleRestored':if(own)feed(g,SYSTEMS[d.part]?.name+' 已修复','good');break;
  case 'armorRicochet':if(fired||g.playerId!=null&&d.targetId===g.playerId)feed(g,'跳弹 · 未击穿');break;
  case 'leopardCriticalImpact':if(own||fired||g.playerId!=null&&d.targetId===g.playerId)feed(g,'暴击命中','gold');break;
  case 'ztz100Intercept':if(own)feed(g,'主动防御 · 已拦截','good');if(mine(g,g.veterancy?.live.get(d.unitId)??d))l.intercepts++;break;
  case 'breach':case 'breachArmed':case 'breachSafe':case 'breachAdvance':
   if(d.text)story(g,d.text,type==='breachSafe'?1:0,d);break;
  case 'hordeBossEntered':story(g,'裂城巨兽出现',1,d);break;
  case 'hordeFinalSweep':story(g,'终局清剿',0,d);break;
  case 'signalTowerDestroyed':story(g,'信号塔陷落',1,d);break;
  case 'hordeBossDefeated':story(g,'裂城巨兽倒下',0,d);break;
 }
}
export function sector(g,u){
 if(!g.coalition||!g.state.signalTower)return sectorOf(g,u);
 const t=g.state.signalTower,dz=u.z-t.z;
 return Math.abs(dz)>Math.max(0,u.x-t.x)?(dz<0?0:2):1;
}
function observe(g,all,l){
 const team=g.config.playerTeam,player=g.player;
 if(team<0||mistVisionProgress(player,g.time)===0)return;
 const friends=all.filter(a=>a.team===team&&a.state!=='wounded');
 for(const e of all){
  if(e.team===team||!mistCanSee(g,player,e))continue;
  if(Number.isFinite(g.sightLimit)&&!sharedSpotted(g,team,e)&&!friends.some(a=>Math.abs(a.x-e.x)<=g.sightLimit&&
   Math.hypot(a.x-e.x,a.z-e.z)<=moduleSight(a,g.sightLimit)&&mistCanSee(g,a,e)))continue;
  l.contacts.set(e.id,{id:e.id,at:g.time,x:e.x,z:e.z,armor:armor(e)});
 }
 for(const [id,c] of l.contacts)if(c.at<g.time-15)l.contacts.delete(id);
}
export function sampleField(g,final=false){
 if(!g.front)return;
 const l=g.front.record;
 if(!final&&l.nextContact>g.time)return;
 l.nextContact=g.time+.25;
 const all=g.combatants().filter(alive);
 // Persistent support closes when the last member (including incoming
 // passengers) is lost. Allow time for residual burn and delayed kills.
 function extend(id,seconds){
  const c=l.callById.get(id);
  if(c&&!c.notified)c.closeAt=Math.max(c.closeAt,g.time+seconds);
 }
 if(l.calls.length){
  for(const u of g.state.ultimates??[])extend(u.id,5);
  for(const u of g.units)if(u.hp>0&&u.state!=='death'){
   extend(u.id,5);
   if(u.burning)extend(u.burning.id,4);
   if(u.state==='wounded'&&u.downCall)u.downCall.closeAt=Math.max(u.downCall.closeAt,g.time+2);
  }
  for(const a of g.supports)if(!a.destroyed)extend(a.id,4);
  for(const p of g.state.support?.pending??[])extend(p.supportCallId??p.id,5);
  for(const z of g.incendiaryZones)extend(z.sourceId,4);
 }
 for(const c of l.calls)if(!c.notified&&c.closeAt<=g.time){
  c.notified=true;
  if(mine(g,c)&&(c.damaging||c.affected))feed(g,c.label+'  ·  '+(!c.damaging&&c.affected?'覆盖 '+c.affected+' 人':
   c.kills+' 击杀  '+c.downs+' 击倒  '+c.vehicles+' 毁车  '+Math.round(c.damage)+' 伤害  +'+c.points+' 分'),'gold',5.5);
 }
 if(!final)observe(g,all,l);
 if(!final&&l.nextSample>g.time)return;
 l.nextSample=g.time+.995;
 const slots=g.state.support?.points,points=slots?(g.coalition?[slots.reduce((s,n)=>s+n,0),0]:slots.slice()):[0,0];
 const snap={at:g.time,counts:[0,0],points,lane:[[0,0],[0,0],[0,0]],edge:[null,null,null]};
 let peak=0;
 for(const u of all){
  if(!u.monsterVariant)enrol(g,u);
  if(u.state==='wounded'||!Number.isFinite(u.z)||![0,1].includes(u.team))continue;
  const n=sector(g,u),side=u.team;
  peak++;snap.counts[side]++;
  snap.lane[n][side]+=combatWeight(u,g.time);
  if(side!==g.config.playerTeam)continue;
  const progress=side?g.width-u.x:u.x;
  if(Number.isFinite(progress))snap.edge[n]=Math.max(snap.edge[n]??0,progress);
 }
 l.peak=Math.max(l.peak,peak);
 l.samples.push(snap);trim(l.samples,7201);
 if(final)for(const r of l.roster.values())delete r.recent;
}
