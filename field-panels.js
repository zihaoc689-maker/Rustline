import {captureDrag} from './pointer-input.js';
import {SYSTEMS} from './armor-systems.js';
import {suppression} from './infantry-pressure.js';
import {lowShelter} from './field-debris.js';
import {TEAM_TASKS,eligible} from './platoons.js';
import {ORDER_LABELS} from './field-support.js';

const $=id=>document.getElementById(id);
export const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const number=n=>Number.isFinite(n)?Math.round(n).toLocaleString('zh-CN'):'—';
export const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const labels={...ORDER_LABELS,...TEAM_TASKS};
function put(el,html){
 if(el.dataset.last===html)return;
 el.dataset.last=html;el.innerHTML=html;
}
function diagram(u,now){
 const shapes={
  drive:'M10 39h86l-7 10H18z',engine:'M7 25h22v11H7z',rack:'M32 24h25v12H32z',
  turret:'M25 20l5-10h37l5 10z',optic:'M49 3h10v5H49z',gun:'M73 14h35v5H73z',
  aps:'M33 4h11v4H33z'
 };
 const aps=u.supportFaction==='wp'&&u.kind==='tank';
 const parts=Object.entries(shapes).filter(([id])=>id!=='aps'||aps);
 const status=parts.filter(([key])=>u.faults?.[key]).map(([key])=>{
  const f=u.faults[key];
  return '<span class="failed">'+SYSTEMS[key].name+' · '+(now<f.lockUntil?'锁止':'待修 '+Math.ceil(f.left))+'</span>';
 });
 if(u.ultimateKind==='leviathan'){
  for(const [i,time] of (u.levAuxDamage||[]).entries())if(time>0)status.push('<span class="failed">'+(i?'后':'前')+'副炮 · '+Math.ceil(time)+' 秒</span>');
  if(u.faults?.optic||u.faults?.gun||u.faults?.engine)status.push('<span>返回补给站或呼叫工兵</span>');
 }
 const path=parts.map(([key,d])=>'<path class="'+(u.faults?.[key]?'red':'')+'" d="'+d+'"><title>'+SYSTEMS[key].name+'　'+SYSTEMS[key].detail+'</title></path>').join('');
 return '<svg viewBox="0 0 112 53" role="img" aria-label="车体部件示意"><path class="steel" d="M3 38V24l64-1 24 2 12 12z"/>'+path+'</svg><div>'+
 (status.length?status.join(''):'<b>系统正常</b><span>部件完好 '+parts.length+'/'+parts.length+'</span>')+'</div>';
}
export function fieldOverlays(g){
 const f=g.front,u=g.player,ledger=f?.record,dead=ledger?.loss,ended=g.winner!==null;
 const status=$('command-hud'),notice=$('field-feedback'),loss=$('loss-note');
 status.hidden=!f||ended;loss.hidden=ended||!dead||g.time>dead.at+8;
 if(!f||ended){put(notice,'');return;}
 const summary=$('team-summary'),active=f.selecting||f.selection.length;
 summary.hidden=!active;
 if(active){
  const id=f.formation?'编队 '+f.formation:'框选',members=f.selection.map(i=>g.findControllable(i)).filter(a=>eligible(g,a));
  const a=members.find(u=>u.order);
  put(summary,'<b>'+id+'</b>　'+members.length+' 个单位　'+(a?(labels[a.order.directive??a.order.kind]??'执行中')+(a.orderQueue?.length?' +'+a.orderQueue.length:''):'待命')+'　<kbd>0</kbd> 清除');
 }
 const box=$('armor-health');
 let html='';
 if(u?.cannon&&!u.bannerTruck&&u.hp>0)html=diagram(u,g.time);
 else if(u?.kind==='human'&&u.hp>0){
  const grade=suppression(u),base=lowShelter(g,u);
  const stance=u.prone?'卧倒':u.sprinting?'冲刺':u.crouched?'蹲姿':u.limping?'跛行':'';
  const cover=base?(base==='crater'?'弹坑':base==='wreck'?'残骸':'瓦砾')+(u.crouched||u.prone?'掩护':' · 蹲下利用'):'';
  if(grade||stance||cover)html='<div><b>'+[stance,cover].filter(Boolean).join(' · ')+'</b>'+
   (grade?'<span class="'+(grade>1?'failed':'')+'">受压制　'+['','轻度','中度','重度'][grade]+' '+Math.round(u.pressure)+'%</span><i><em style="width:'+Math.min(100,u.pressure)+'%"></em></i>':'')+'</div>';
 }
 box.hidden=!html;put(box,html);
 put(notice,ledger.messages.filter(a=>a.until>g.time).slice(-3).map(m=>'<span class="'+m.tone+'">'+safe(m.text)+'</span>').join(''));
 if(!loss.hidden)put(loss,'<b>'+safe(dead.name)+'　阵亡前 10 秒</b>'+dead.hits.slice(-4).map(h=>'<div><span>'+safe(h.label)+'</span><strong>−'+number(h.amount)+'</strong></div>').join('')+
  '<small>本单位　'+dead.kills+' 击杀　'+number(dead.damage)+' 伤害</small>');
}

const sides=['#74daee','#ffa272'];
export function drawChart(canvas,samples,stat,selected){
 const w=880,h=164,ctx=canvas.getContext('2d'),margin=44;
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h);
 const data=samples.map(s=>s[stat]),end=Math.max(1,samples.at(-1)?.at||0);
 let peak=0;for(const pair of data)peak=Math.max(peak,...pair);
 const step=peak>800?100:peak>140?25:peak>32?10:2;
 peak=Math.max(4,Math.ceil(peak/step)*step);
 const X=t=>margin+t/end*(w-margin-19),Y=n=>h-26-n/peak*(h-40);
 ctx.lineWidth=1;ctx.font='12px Consolas,monospace';ctx.textAlign='right';
 for(let i=0;i<=4;i++){
  const n=peak*i/4,y=Y(n);
  ctx.fillStyle='#96b1bc';ctx.fillText(number(n),margin-7,y+4);
  ctx.fillStyle='#304754';ctx.fillRect(margin,y,w-margin-15,1);
 }
 ctx.textAlign='center';ctx.fillStyle='#96b1bc';
 for(let i=0;i<=5;i++)ctx.fillText(clock(i*end/5),X(i*end/5),h-5);
 sides.forEach((color,j)=>{
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
  samples.forEach((s,i)=>ctx.lineTo(X(s.at),Y(data[i][j])));ctx.stroke();
 });
 const s=samples[selected];if(!s)return;
 const x=X(s.at);ctx.fillStyle='#ffeea9';ctx.fillRect(x,7,1,h-30);
 for(let j=0;j<2;j++){ctx.fillStyle=sides[j];ctx.fillRect(x-3,Y(s[stat][j])-3,6,6);}
}
const metrics={kills:'击杀',damage:'伤害',soaked:'承伤',healed:'治疗',repairs:'维修',rescues:'救援',assists:'助攻',vehicles:'毁车',downs:'击倒'};
const score=(r,kind)=>kind==='service'?r.repairs+r.healed+r.logistics*35+r.rescues*180+r.assists*25:
 r.kills*120+r.assists*22+r.damage+r.soaked*.24+r.vehicles*230+r.rescues*90;
export function mvpRows(rows){
 return [['armor','装甲尖兵'],['foot','步兵尖兵'],['service','后勤之星']].map(([kind,title])=>{
  const pool=rows.filter(r=>(kind==='service'||r.group===kind)&&score(r,kind)>0);
  const winner=pool.sort((a,b)=>score(b,kind)-score(a,kind))[0];
  return '<article><small>'+title+'</small><b>'+(winner?safe(winner.name)+' <em>#'+winner.id+'</em>':'暂缺')+'</b><span>'+
   (!winner?'本局暂无记录':kind==='service'?number(winner.healed)+' 治疗 · '+number(winner.repairs)+' 维修 · '+winner.rescues+' 救援 · '+winner.assists+' 助攻':
   winner.kills+' 击杀 · '+winner.assists+' 助攻 · '+number(winner.damage)+' 伤害')+'</span></article>';
 }).join('');
}
export function reportPanel(root,g,page,play){
 const log=g.front.record,team=g.config.playerTeam,show=u=>team<0||u.team===team;
 const list=[...log.roster.values()].filter(u=>show(u)&&u.group!=='monster');
 const title=team<0?'全场':g.coalition?'联军':team?'橙队':'蓝队';
 const opponents=g.coalition?'怪物':'橙队';
 if(page==='timeline'){
  const events=log.highlights;
  root.innerHTML='<div class="office-row"><h3>战局时间线</h3><button data-event="-1">从头播放</button></div><p>点击事件，跳至发生前 5 秒。使用滚轮缩放，右键拖动镜头。</p><div class="time-events">'+
   events.map((e,i)=>'<button data-event="'+i+'"><time>'+clock(e.at)+'</time><i style="color:'+sides[e.team]+'">'+(e.team?opponents:'蓝队')+'</i><b>'+safe(e.text)+'</b><span>回放 ▷</span></button>').join('')+'</div>';
  root.onclick=e=>{const item=e.target.closest('[data-event]');if(item)play(events[+item.dataset.event]);};
  return;
 }
 if(page==='strikes'){
  const records=log.calls.filter(show);
  root.innerHTML='<h3>'+title+'支援明细　'+records.length+' 次</h3><p>每次呼叫单独计入，击倒与击杀分开计算。战果分仅统计直接获得的作战积分。</p>'+
   (!records.length?'<p>本局未调用支援。</p>':'<table><thead><tr><th>时间</th><th>支援</th><th>消耗</th><th>击杀</th><th>击倒</th><th>毁车</th><th>伤害</th><th>覆盖人数</th><th>战果分</th></tr></thead><tbody>'+
    records.map(c=>'<tr><td>'+clock(c.at)+'</td><td style="color:'+sides[c.team]+'">'+safe(c.label)+'</td>'+[c.cost,c.kills,c.downs,c.vehicles,c.damage,c.affected,c.points].map(n=>'<td>'+number(n)+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
  return;
 }
 if(page==='rankings'){
  root.innerHTML='<div class="office-row"><h3>'+title+'单兵及装甲战绩</h3><select aria-label="筛选兵种"><option value="">全部单位</option><option value="armor">坦克与战车</option><option value="foot">步兵和重甲兵</option></select></div><p>点击表头排序。单位编号在本局内唯一。</p><table><thead><tr><th>单位</th>'+Object.entries(metrics).map(([k,v])=>'<th><button data-metric="'+k+'">'+v+'</button></th>').join('')+'</tr></thead><tbody></tbody></table>';
  let metric='kills';const filter=root.querySelector('select');
  const draw=()=>{
   for(const b of root.querySelectorAll('[data-metric]'))b.setAttribute('aria-pressed',metric===b.dataset.metric);
   root.querySelector('tbody').innerHTML=list.filter(r=>!filter.value||filter.value===r.group).sort((a,b)=>b[metric]-a[metric]||b.damage-a.damage||a.id-b.id)
    .map(r=>'<tr><td style="color:'+sides[r.team]+'">'+safe(r.name)+' <em>#'+r.id+'</em></td>'+Object.keys(metrics).map(k=>'<td>'+number(r[k])+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="10">没有符合筛选条件的单位</td></tr>';
  };
  filter.onchange=draw;root.onclick=e=>{const k=e.target.dataset.metric;if(k){metric=k;draw();}};draw();return;
 }
 const rows=log.samples;
 root.innerHTML='<div class="office-row"><h3>'+title+'功勋榜　｜　'+clock(g.time)+'　峰值 '+log.peak+' 个单位</h3><button id="watch-full">观看完整回放 ▷</button></div><div class="honor-line">'+mvpRows(list)+'</div>'+
  '<div class="office-row graph-tabs"><div><button data-chart="counts">在场兵力</button><button data-chart="points">可用积分</button></div><b id="chart-readout"></b></div>'+
  '<canvas width="1760" height="328" id="front-chart" aria-label="战局走势"></canvas>'+
  '<input type="range" id="chart-time" aria-label="查看三路态势" min="0" max="'+Math.max(0,rows.length-1)+'" value="'+(rows.length-1)+'">'+
  '<div class="office-row"><h3>三路战力</h3><small>拖动时间轴回看 · 按兵种、状态和等级估算</small></div><div id="lane-history"></div>';
 let stat='counts';const graph=$('front-chart'),picker=$('chart-time');
 function redraw(){
  const idx=+picker.value,s=rows[idx];if(!s)return;
  drawChart(graph,rows,stat,idx);
  $('chart-readout').innerHTML=clock(s.at)+'　<strong>蓝队 '+number(s[stat][0])+'</strong>　<em>'+opponents+' '+number(s[stat][1])+'</em>';
  $('lane-history').innerHTML=s.lane.map(([a,b],n)=>'<div><b>'+['上路',g.coalition?'东侧':'中路','下路'][n]+'</b><span>'+number(a)+'</span><i><em style="width:'+(a+b?a*100/(a+b):50)+'%"></em></i><span>'+number(b)+'</span></div>').join('');
  for(const b of root.querySelectorAll('[data-chart]'))b.setAttribute('aria-pressed',stat===b.dataset.chart);
 }
 picker.oninput=redraw;
 graph.onpointerdown=e=>{captureDrag(graph,e);scrub(e);};
 graph.onpointermove=e=>{if(graph.hasPointerCapture(e.pointerId))scrub(e);};
 function scrub(e){picker.value=Math.round((e.offsetX*880/graph.clientWidth-44)/817*(rows.length-1));redraw();}
 root.onclick=e=>{if(e.target.dataset.chart){stat=e.target.dataset.chart;redraw();}if(e.target.id==='watch-full')play();};
 redraw();
}
