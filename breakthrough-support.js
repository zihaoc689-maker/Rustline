import {recordCall} from './field-record.js';
import {supportPolicy,orderedSkills,reserveFor,conditionsAt,availableTargets,markStrike} from './support-plan.js';
import {clamp} from './catalog.js';
import {heavySlotsFor} from './match-options.js';
import {BREACH_CALLS} from './game-modes.js';
import {breachInfantry,breachBase,breachSeats,rangeTo} from './breakthrough.js';
import {factionSupportDefinition} from './faction-support.js';
import {grantExperience} from './veterancy.js';

const skill=(label,cost,cooldown,radius,duration,description,count=0)=>Object.freeze({
 label,cost,cooldown,radius,duration,description,count,targeted:radius>0,infantryCall:true,
});
export const INFANTRY_SUPPORT=Object.freeze({
 screen:skill('烟幕掩护',80,24,310,13,'在指定位置铺开烟幕，遮蔽范围内的友军，削弱敌军远程索敌。'),
 aid:skill('战地医疗',120,36,345,6,'范围内作战步兵在 6 秒内恢复最多 45% 生命值。倒地士兵仍需要队友救援。'),
 mortar:skill('迫击炮支援',150,34,245,5,'预警 1.8 秒后连续落下 6 发炮弹，打击敌军和沙袋。任务设施只能用炸药摧毁。'),
 veterans:skill('精锐增援',200,45,0,0,'从当前补给点派出 4 名一级老兵。',4),
 drone:skill('无人机侦察',100,28,590,12,'持续为全队揭示目标区域视野，夜晚和恶劣天气下也能发现敌军。'),
 paradrop:skill('空降突击',300,66,146,0,'在当前防区的空地投送 6 名步兵，可从侧翼支援爆破或拆弹。',6),
 assault:skill('重火力小组',350,70,0,0,'派出 2 名重甲兵，一名携带喷火器，一名携带 RPG 火箭筒。',2)
});
export const breachKinds=team=>BREACH_CALLS.filter(key=>key!=='tank'||team===0);
export function breachCatalog(game,team,standard){
 if(!game.state?.breakthrough)return standard;
 return Object.fromEntries(breachKinds(team).map(key=>[key,INFANTRY_SUPPORT[key]??standard[key]]));
}

export function breachBlock(g,team,kind){
 if(!g.state.breakthrough)return '';
 if(!breachKinds(team).includes(kind))return '本方无法呼叫这种支援';
 if(kind==='tank'&&g.state.breakthrough.line<1)return '突破 A 线后开放';
 const count=INFANTRY_SUPPORT[kind]?.count;
 if(count&&breachSeats(g,team)<count)return g.state.reserves[team]<count?'后备兵力不足':'需要 '+count+' 个步兵空位';
 if(kind==='assault'&&g.units.filter(u=>u.team===team&&u.hp>0&&u.supportRole==='heavy').length+2>heavySlotsFor(g))return '需要 2 个重甲兵空位';
 return '';
}
export function breachTargetError(g,team,kind,target){
 if(!g.state.breakthrough)return '';
 const {x,z}=target??{};
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<0||x>g.width||z<0||z>g.depth)return '请指定战场内的位置';
 const left=breachBase(g,0).x,right=breachBase(g,1).x;
 const bound=kind==='paradrop'?285:kind==='mortar'?215:0;
 if(x<left+(team?bound:-290)||x>right+(!team?-bound:290))return '请选择当前防区内的位置';
 if(kind==='paradrop'&&g.covers.some(c=>c.terrainSolid&&Math.abs(x-c.x)<c.w/2+24&&Math.abs(z-c.z)<c.d/2+24))return '请选择可通行的空地';
 return '';
}

function landingPoint(g,point,i,count){
 // Keep every pair separated. Resolve narrow gaps around the chosen point.
 for(let attempt=0;attempt<36;attempt++){
  const a=i*2*Math.PI/count+attempt*2.4,r=attempt?68+attempt*4:93;
  const x=clamp(point.x+Math.cos(a)*r,40,g.width-40),z=clamp(point.z+Math.sin(a)*r,40,g.depth-40);
  if(!g.covers.some(c=>c.type!=='pk'&&Math.abs(x-c.x)<c.w/2+35&&Math.abs(z-c.z)<c.d/2+35))return {x,z};
 }
 return point;
}

export function requestInfantryCall(g,team,kind,target,account){
 const spec=factionSupportDefinition(g,team,kind,INFANTRY_SUPPORT[kind]),s=g.state.support,b=g.state.breakthrough;
 const reason=breachBlock(g,team,kind)||(spec.targeted&&breachTargetError(g,team,kind,target));
 if(reason)return {ok:false,reason};
 if(account.points<spec.cost)return {ok:false,reason:'积分不足'};
 if(g.time+1e-8<account.readyAt[kind])return {ok:false,reason:'此项支援正在冷却'};
 const point=spec.targeted?target:breachBase(g,team);
 const {x,z}=point,id=++g.id;
 s.points[team]-=spec.cost;s.spent[team]+=spec.cost;account.readyAt[kind]=g.time+spec.cooldown;
 markStrike(g,team,kind,spec,point);
 const call={id,kind,team,x,z,radius:spec.radius,started:g.time,until:g.time+spec.duration},supportIds=[];
 if(spec.count){
  for(let i=0;i<spec.count;i++){
   const pos=landingPoint(g,point,i,spec.count);
   const u=g.spawnUnit(team,{x:pos.x,z:pos.z,reinforcement:true,...(kind==='assault'?
    {supportRole:'heavy',weapon:i?'HeavyRPG':'HeavyFlamethrower'}:{})});
   supportIds.push(u.id);
   if(kind==='veterans')grantExperience(g,u,u.veteran.thresholds[1]);
   if(kind==='paradrop'){u.h=355+i*24;u.parachute=true;}
  }
  if(!team)g.state.reserves[0]-=spec.count;
  b.byTeam[team].received+=spec.count;
 }else if(kind==='screen'){
  g.abramsSmokeZones.push({x,z,team,sourceId:id,startedAt:g.time,endsAt:call.until,visualEndsAt:call.until+2.6,radius:spec.radius,infantry:true});
 }else{
  if(kind==='drone'){
   const side=g.airRecon[team];
   side.zones.set(id,call);side.revision++;
  }
  if(kind==='mortar'){call.rounds=0;call.next=g.time+1.8;call.impact=mortarPoint(g,call);}
  b.calls.push(call);
 }
 recordCall(g,call,spec,kind,{affectedUnits:spec.count,supportIds});
 g.emit('supportCalled',{team,kind,cost:spec.cost,x,z,passengers:spec.count});
 return {ok:true,kind,cost:spec.cost,supportId:id,passengers:spec.count};
}

function mortarPoint(g,call){
 const a=g.rand(0,Math.PI*2),r=(call.rounds?Math.sqrt(g.random()):.17)*call.radius*.78;
 return {x:clamp(call.x+Math.cos(a)*r,0,g.width),z:clamp(call.z+Math.sin(a)*r,0,g.depth)};
}

function mortarStrike(g,call){
 const point=call.impact;
 const attacker={...point,team:call.team,callId:call.id,reportSupport:'mortar'};
 g.effect('explosion',point,{radius:177,life:.55,duration:.55});
 g.emit('explosion',point);
 for(const u of g.combatants()){
  if(u.team===call.team||u.hp<=0||u.state==='ride'||u.h>90)continue;
  const d=rangeTo(u,point);
  if(d>177)continue;
  const damage=265*(1-d/218)*(g.lineBlocked(point,u)?.55:1);
  g.hit(u,damage,{attacker,kind:'blast',knockback:.26});
 }
 for(const c of [...g.covers])if(c.type==='sandbag'&&c.team!==call.team&&rangeTo(c,point)<215)g.damageCover(c,420,attacker,'blast');
 call.rounds++;call.next+=.54;
 call.impact=call.rounds<6?mortarPoint(g,call):null;
}

export function advanceBreachSupport(g,dt){
 const b=g.state.breakthrough;
 for(let i=b.calls.length-1;i>=0;i--){
  const c=b.calls[i];
  if(c.kind==='mortar')while(c.rounds<6&&g.time>=c.next)mortarStrike(g,c);
  if(c.kind==='aid'){
   const step=Math.max(0,Math.min(g.time,c.until)-Math.max(c.started,g.time-dt));
   for(const u of g.units)if(u.team===c.team&&breachInfantry(u)&&rangeTo(u,c)<c.radius&&u.hp<u.maxHp){
    u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.075*step);
    if(Math.floor((g.time-c.started)*2)!==Math.floor((g.time-c.started-dt)*2))g.effect('heal',u);
   }
  }
  if(g.time>=c.until)b.calls.splice(i,1);
 }
}

export function breachCommander(g,catalog){
 const b=g.state.breakthrough,s=g.state.support;
 for(const team of [0,1]){
  if(g.time<b.nextAI[team])continue;
  b.nextAI[team]=g.time+1.25;
  const human=team===Number(g.config.playerTeam),policy=supportPolicy(g,human,g.faction?.(team)),reserve=reserveFor(g,policy,human);
  const auto=s.autoEnabled[team];
  const sites=b.active.filter(p=>p.status!=='destroyed');
  const own=g.units.filter(u=>u.team===team&&breachInfantry(u));
  const foes=g.units.filter(u=>u.team!==team&&breachInfantry(u)&&own.some(v=>rangeTo(v,u)<1150&&g.aiCanAcquire(v,u)));
  const pressure=p=>foes.reduce((a,u)=>a+Number(rangeTo(u,p)<540),0)+(p.status==='armed'?30:0);
  const site=(!team&&sites.find(p=>p.id===b.focus))||sites.sort((a,c)=>pressure(c)-pressure(a))[0];
  if(!site)continue;
  const direction=team?-1:1;
  const front=own.filter(u=>rangeTo(u,site)<1200).sort((a,c)=>rangeTo(a,site)-rangeTo(c,site))[0];
  const wounded=own.filter(u=>u.hp<u.maxHp*.68).sort((a,c)=>a.hp/a.maxHp-c.hp/c.maxHp)[0];
  const nearest=foes.sort((a,c)=>rangeTo(a,site)-rangeTo(c,site))[0];
  const point={x:site.x-direction*340,z:site.z};
  const candidates=[];
  if(site.status==='armed')candidates.push(['screen',site],['paradrop',point]);
  if(team&&b.line>0&&nearest&&rangeTo(nearest,site)<820)candidates.unshift(['mortar',nearest]);
  if(wounded&&team)candidates.push(['aid',wounded]);
  if(!team&&front&&b.gatherAt==null&&rangeTo(front,site)>280)candidates.push(['screen',{x:site.x-385,z:site.z}]);
  if(!team&&b.line>0&&g.time>260)candidates.push(['tank',point]);
  if(nearest&&rangeTo(nearest,site)<750)candidates.push(['mortar',nearest]);
  if(!team&&front&&b.gatherAt==null)candidates.push(['mortar',{x:site.x+116,z:site.z}]);
  if(wounded&&!team)candidates.push(['aid',wounded]);
  if(team&&(b.line===2||g.time>60&&b.line>0))candidates.unshift(['armor',point]);
  else if(g.time>60)candidates.push(['armor',point]);
  if(!team&&b.gatherAt!=null&&own.length<20)candidates.unshift(['assault']);
  candidates.push(['assault'],['paradrop',{x:site.x-direction*275,z:site.z+170}],['veterans']);
  if(own.length>10&&g.sightLimit<1200)candidates.push(['drone',{x:site.x+direction*175,z:site.z}]);
  const saving=!team&&b.line>0&&g.time>260&&(!human||auto.tank)&&g.time>=s.readyAt[0].tank&&
   !s.pending.some(p=>p.team===0&&p.kind==='tank')&&!g.units.some(u=>u.team===0&&u.kind==='tank'&&u.hp>0);
  if(saving)candidates.unshift(['tank',point]);
  const passes=policy?conditionsAt(g,policy,team,own,foes):()=>true;
  if(policy){
   const order=orderedSkills(policy,breachKinds(team),true);
   if(policy.style!=='balanced')candidates.sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]));
  }
  for(const [kind,target] of candidates){
   if(!passes(kind)||kind==='mortar'&&!availableTargets(g,team,[target]).length)continue;
   if(b.unlockAt>g.time&&!team&&!['assault','armor','veterans','aid'].includes(kind))continue;
   if(human&&!auto[kind]||g.time<s.readyAt[team][kind])continue;
   if(team&&['veterans','paradrop','assault'].includes(kind)&&own.length>17)continue;
   if(!team&&b.gatherAt!=null&&['aid','paradrop','drone','mortar'].includes(kind))continue;
   if(!team&&kind==='veterans'&&(own.length>=15||b.gatherAt!=null))continue;
   const cost=INFANTRY_SUPPORT[kind]?factionSupportDefinition(g,team,kind,INFANTRY_SUPPORT[kind]).cost:(catalog?factionSupportDefinition(g,team,kind,catalog[kind]).cost:kind==='tank'?500:160);
   if((saving&&kind==='tank'||policy?.style==='custom'||policy?.style==='save')&&s.points[team]<cost+reserve)break;
   if(s.points[team]<cost+reserve)continue;
   const result=g.requestSupport(team,kind,target);
   if(!result.ok)continue;
   b.nextAI[team]=g.time+6;
   g.emit('supportAutoCall',{team,kind});
   s.ai.lastCall={kind,team,time:g.time};
   break;
  }
 }
}
