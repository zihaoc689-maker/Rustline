// Auto calls use the same account, target rules and prices as a manual request.
// No timers, user input or game state are kept in the reusable preset.
const balanced=['armor','missile','a10','tank','incendiary','steelFlood','nuke'];
const ground=['screen','aid','mortar','assault','armor','tank','drone','paradrop','veterans'];
export const STRATEGIES={
 balanced:['均衡调度','轮换使用各类支援，兼顾补员和火力。'],
 armor:['装甲优先','优先为坦克和战车预留积分，随后补充火力。'],
 air:['火力优先','优先空袭、迫击炮和阵营打击技能。'],
 defense:['稳固防线','优先应对突破中线的敌人，防线安全时侧重补给。'],
 save:['积攒积分','保留至少 500 分，优先等待大规模增援和终极支援。'],
 custom:['自定顺序','自上而下检查开启的支援，遇到符合条件的首项即为它攒分。']
};
export const TRIGGERS={ready:'条件满足',armor:'发现装甲',group:'敌军聚集',danger:'敌军压境',casualty:'友军重伤'};
const priorities={
 armor:['tank','armor','steelFlood','assault','veterans'],
 air:['incendiary','a10','mortar','missile','drone'],
 defense:['aid','screen','missile','armor','veterans','drone','tank'],
 save:['steelFlood','nuke','tank','assault','paradrop']
};
export function supportPolicy(g,player,faction){
 if(!g.front||!g.config.supportPlan)return null;
 if(player){
  const p=g.config.supportPlan;
  return Object.hasOwn(STRATEGIES,p.style)?p:{style:'balanced'};
 }
 return {style:({US:'air',Russia:'armor',Pacific:'balanced',Europe:'defense',BrokenBanner:'air'})[faction]??'balanced'};
}
export function orderedSkills(policy,kinds,breach=false){
 const leading=policy?.style==='custom'?policy.order:priorities[policy?.style];
 const order=[...new Set([...(Array.isArray(leading)?leading:[]),...(breach?ground:balanced),...kinds])];
 return order.filter(k=>kinds.includes(k));
}
// The two desks share a balance, but each automatic caller has its own floor.
export function reservePoints(value,fallback=0){
 const n=value==null||value===''?NaN:Number(value);
 return Number.isFinite(n)?Math.min(99999,Math.max(0,Math.floor(n))):fallback;
}
export const reserveFor=(g,p,player)=>Math.max(p?.style==='save'?500:0,player?reservePoints(g.config.supportReserve):0);
export function conditionsAt(g,p,team,own,foes){
 const emergency=foes.some(a=>g.coalition?g.state.signalTower&&Math.hypot(a.x-g.state.signalTower.x,a.z-g.state.signalTower.z)<1060:
    (team?g.width-a.x:a.x)<g.width*.4);
 const danger=emergency||g.state.breakthrough?.active.some(s=>s.status==='armed');
 const state={ready:true,armor:foes.some(a=>a.kind==='tank'||a.kind==='armor'),danger,
  casualty:own.some(a=>a.hp<a.maxHp*.38||a.state==='wounded'||a.faults)};
 return k=>{
  if(p.style==='defense'&&!danger&&['a10','incendiary','steelFlood','mortar','nuke'].includes(k))return false;
  const t=p.style==='custom'?p.conditions?.[k]:'ready';
  if(t==='group'&&state.group===undefined){
   state.group=foes.some(a=>{let n=0;for(const b of foes)if(Math.abs(a.x-b.x)<345&&Math.abs(a.z-b.z)<280&&++n===4)return true;return false;});
  }
  return state[t]??true;
 };
}
export function availableTargets(g,team,enemies){
 const calls=g.front?.strikes;
 if(!calls?.length)return enemies;
 g.front.strikes=calls.filter(a=>a.until>g.time);
 return enemies.filter(e=>!g.front.strikes.some(a=>a.team===team&&Math.abs(a.x-e.x)<a.w&&Math.abs(a.z-e.z)<a.d));
}
export function markStrike(g,team,kind,spec,target){
 if(!g.front||!target||!['a10','incendiary','mortar','missile'].includes(kind)||
  ['pacific-transport','pacific-smoke'].includes(spec.effectKind))return;
 const strikes=g.front.strikes??=[];
 for(const a of target.areas??[target]){
  if(!Number.isFinite(a.x+a.z))continue;
  const r=kind==='missile'||kind==='mortar'?215:350;
  strikes.push({x:a.x,z:a.z,team,until:g.time+(spec.effectKind==='wz10-cover'?11:7),
   w:Math.max(r,(a.width??0)*.44),d:Math.max(r,(a.depth??a.height??0)*.44)});
 }
 if(strikes.length>36)strikes.splice(0,strikes.length-36);
}
