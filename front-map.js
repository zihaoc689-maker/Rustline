import {TEAM_FILTER,useSquad,selectSquad,eligible} from './platoons.js';
import {combatWeight} from './front-director.js';
import {sector} from './field-record.js';
import {playerMistBlind} from './field-art.js';
import {journal} from './battle-archive.js';
import {pace} from './match-options.js';
import {PACIFIC_SUPPORT_RULES} from './pacific-support.js';

export function visibleBalance(g,units){
 const rows=[[0,0],[0,0],[0,0]];
 for(const u of units)rows[sector(g,u)][u.team]+=combatWeight(u,g.time);
 return rows.map(([a,b])=>[Math.round(a),Math.round(b)]);
}
export function trend(g,i){
 const hist=g.front?.record.samples,prev=hist?.findLast(a=>a.at<=g.time-29.8),edge=hist?.at(-1)?.edge[i];
 if(edge==null||prev?.edge[i]==null||g.coalition)return '';
 const d=Math.round((edge-prev.edge[i])/10)*10;
 return Math.abs(d)<50?'持平':(d>0?'↑':'↓')+Math.abs(d);
}
export function convoyEta(g,truck){
 if(truck.state==='unloading')return 0;
 let d=0,prev=truck;
 const route=truck.flankRoute??truck.terrainRoute,index=truck.flankIndex??truck.terrainIndex??0;
 if(route?.length){
  for(const node of route.slice(index)){d+=Math.hypot(node.x-prev.x,node.z-prev.z);prev=node;}
 }else d=Math.abs(truck.x-truck.targetX);
 return Math.ceil(d/(truck.flankRoute?PACIFIC_SUPPORT_RULES.TRANSPORT_SPEED:220)*
  (truck.flankRoute||truck.expedited?1:pace(g,1))*(g.state.armorStage===2&&!truck.flankRoute?.85:1));
}
export function supplyLine(g){
 const team=g.config.playerTeam;
 if(team<0)return '观战视角';
 const list=g.vehicles.filter(a=>a.team===team&&a.cargo.length>0&&(!g.coalition||a.ownerFaction===g.config.playerFaction));
 if(list.length)return list.map(a=>'增援 '+a.cargo.length+' 人 · '+(a.state==='unloading'?'卸载中':'约 '+convoyEta(g,a)+' 秒')).join('　');
 const t=g.coalition?g.state.coalitionVehicleAt[g.config.playerFaction]:
  (g.state.breakthrough?.nextSupply??g.state.nextVehicle)[team];
 return t>g.time?'下轮发车最早 '+Math.ceil(t-g.time)+' 秒后':'增援待命 · 等待空位或车辆';
}
const $=id=>document.getElementById(id);
export function squadControls(g,aim,refresh){
 const host=$('squad-panel');
 let last=0,group=0,filter='all';
 function changed(){
  const f=g.front;
  if(f)journal(g,'group',f.selection,f.groups,f.formation,f.selecting);
  refresh();
 }
 function pick(box,add=false){
  if(!g.front)return;
  selectSquad(g,box,filter,add);changed();
 }
 function recall(n,store){
  if(!g.front)return '';
  const t=performance.now();
  if(!n){filter='all';last=group=0;g.front.selecting=false;g.front.selection=[];g.front.formation=0;changed();return '已取消编队选择';}
  const ids=useSquad(g,n,store);
  if(!store&&last+410>t&&group===n&&ids.length){
   const list=ids.map(id=>g.findControllable(id)).filter(Boolean);
   if(list.length)aim({x:list.reduce((s,u)=>s+u.x,0)/list.length,z:list.reduce((s,u)=>s+u.z,0)/list.length});
  }
  last=store?0:t;group=n;changed();
  return (store?'已保存 ':'编队 ')+n+'  ·  '+ids.length+' 个单位';
 }
 for(const [key,title] of Object.entries(TEAM_FILTER)){
  const b=document.createElement('button');b.type='button';b.textContent=title;b.dataset.filter=key;
  b.title='选择全场可指挥的'+(key==='all'?'单位':title)+'，框选时继续筛选这一类';
  b.onclick=()=>{filter=key;pick(null);};host.append(b);
 }
 for(let n=1;n<6;n++){
  const b=document.createElement('button');b.type='button';b.dataset.group=n;
  b.title='Ctrl + 点击保存编队，单击选中，双击定位';b.onclick=e=>recall(n,e.ctrlKey);host.append(b);
 }
 function sync(){
  const f=g.front;host.hidden=!f;if(!f)return;
  const active=new Set(g.combatants().filter(u=>eligible(g,u)).map(a=>a.id));
  const count='已选 '+f.selection.filter(id=>active.has(id)).length;
  if($('squad-n').textContent!==count)$('squad-n').textContent=count;
  for(const btn of host.children){
   const n=Number(btn.dataset.group);
   if(n){const s=n+' · '+f.groups[n-1].filter(id=>active.has(id)).length;if(btn.textContent!==s)btn.textContent=s;}
   if(n||btn.dataset.filter)btn.setAttribute('aria-pressed',n?n===f.formation:btn.dataset.filter===filter);
  }
 }
 function clear(){filter='all';return recall(0);}
 return {pick,recall,clear,sync,reset(){filter='all';group=0;}};
}
export function drawOrders(g,ctx,units,X,Z,drag){
 const f=g.front;if(!f)return;
 const visible=new Set(units.map(v=>v.id)),selected=new Set(f.selection);
 ctx.save();
 ctx.font='bold 14px Consolas, monospace';ctx.lineWidth=2;
 if(!playerMistBlind(g))for(const e of f.record.contacts.values()){
  const age=g.time-e.at;
  if(age<.35||age>15||visible.has(e.id))continue;
  const x=X(e.x),y=Z(e.z),w=e.armor?15:8;
  ctx.globalAlpha=(1-age/16)*.88;ctx.setLineDash([3,2]);
  ctx.strokeStyle=ctx.fillStyle='#ffd595';ctx.strokeRect(x-w/2,y-5,w,10);
  if(e.armor||age<6)ctx.fillText(Math.ceil(age)+'s',x+9,y+6);
 }
 ctx.globalAlpha=1;
 for(const a of units){
  if(a.team!==g.config.playerTeam||a.state==='wounded')continue;
  const chosen=selected.has(a.id);
  const x=X(a.x),y=Z(a.z);
  if(chosen){
   ctx.strokeStyle='#c0ffce';ctx.setLineDash([]);ctx.strokeRect(x-11,y-10,22,20);
  }
  if(!chosen&&!a.cannon)continue;
  ctx.strokeStyle=chosen?'#bdffd9b8':'#70d8ec60';ctx.setLineDash([6,4]);
  ctx.beginPath();ctx.moveTo(x,y);
  const points=[...(a.roamPlan?.path??a.roam?.path??a.navPath??[])];
  const ends=[a.order,...(a.orderQueue??[])];
  for(const o of ends)if(o?.zone||o?.point)points.push(o.zone??o.point);
  for(const p of points)if(Number.isFinite(p.x+p.z))ctx.lineTo(X(p.x),Z(p.z));
  ctx.stroke();
  const dest=points.at(-1);
  if(dest&&chosen){ctx.fillStyle='#baffd5';ctx.fillRect(X(dest.x)-3,Z(dest.z)-3,6,6);}
 }
 for(const v of g.vehicles){
  if(v.team!==g.config.playerTeam||!v.cargo.length)continue;
  ctx.fillStyle='#e8d283';ctx.fillRect(X(v.x)-7,Z(v.z)-4,14,8);
  ctx.fillText(convoyEta(g,v)+'s',X(v.x)+9,Z(v.z)+6);
 }
 if(drag){
  const {a,b}=drag;
  ctx.setLineDash([]);ctx.fillStyle='#73efc826';ctx.strokeStyle='#87f2c9';
  const rect=[X(a.x),Z(a.z),X(b.x-a.x),Z(b.z-a.z)];
  ctx.fillRect(...rect);ctx.strokeRect(...rect);
 }
 ctx.restore();
}
