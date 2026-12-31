import {defaultCareer,MEDALS,CAPTIONS,SCALES,rulesFor,headLimit} from './match-options.js';
import {FACTIONS} from './factions.js';
import {STRATEGIES,TRIGGERS,orderedSkills,reservePoints} from './support-plan.js';
import {LOGISTICS_RESERVE} from './field-logistics.js';
import {journal,readArchive,RECORD_FORMAT} from './battle-archive.js';
import {clock,number,safe,reportPanel} from './field-panels.js';

const $=id=>document.getElementById(id);
const modeNames={ArmorConflict:'装甲冲突',Breakthrough:'突破战',Monster:'怪物守塔'};
const pages={records:'本地档案',career:'生涯勋章',rules:'战局规则',bindings:'按键设置'};
const review={overview:'战局走势',rankings:'单位排行',strikes:'支援明细',timeline:'时间线'};
const actions={
 KeyW:'向上',KeyS:'向下',KeyA:'向左',KeyD:'向右',KeyC:'蹲下',KeyZ:'卧倒',ShiftLeft:'冲刺',
 Space:'近战 / 飞扑',KeyG:'投掷手雷',KeyR:'换弹',KeyF:'交互 / 补给',KeyE:'救起队友',KeyH:'自我治疗',
 KeyQ:'指挥轮盘',Tab:'观战 / 战术地图',KeyB:'战术支援',KeyL:'战地后勤',KeyP:'暂停',KeyM:'作战部署',KeyV:'训练诊断',F8:'电影视角'
};
const keyNames={ShiftLeft:'Shift',Space:'空格',BracketLeft:'[',BracketRight:']',Comma:',',Period:'.'};
const title=key=>keyNames[key]??key.replace(/^Key/,'');
const controlCodes=Object.fromEntries(Object.keys(actions).map(code=>[title(code),code]));
// Only apply this to instructions. Unit and objective names can contain
// isolated letters, so never translate arbitrary event or weapon labels.
export function controlText(text,bindings){
 if(!bindings||!Object.keys(bindings).length)return text;
 const key=s=>title(bindings[controlCodes[s]]??controlCodes[s]);
 return text.replace(/\b(?:WASD|F8|Tab|Shift|[REFHQGLPVMCZB])\b(?!-)|空格/g,
  s=>s==='WASD'?Array.from(s,key).join(' '):key(s));
}
const best=items=>Object.keys(items).sort((a,b)=>items[b]-items[a])[0];
const select=(choices,now)=>Object.entries(choices).map(([k,v])=>'<option value="'+safe(k)+'" '+(k===now?'selected':'')+'>'+safe(v)+'</option>').join('');
const factionKey=c=>c.mode==='Monster'?c.playerFaction:c.playerTeam===1?c.rightFaction:c.playerTeam===0?c.leftFaction:'viewer';
const profileKey=c=>c.mode+'/'+factionKey(c);
const reserves=c=>({
 supportReserve:reservePoints(c.supportReserve),
 logisticsReserve:reservePoints(c.logisticsReserve,LOGISTICS_RESERVE)
});
export function prepareBattle(config,prefs){
 if(config.training||!Object.hasOwn(modeNames,config.mode))return;
 const key=profileKey(config),profile=prefs.formations?.[key]??prefs.inheritedOrders??{};
 Object.assign(config,rulesFor(prefs.matchRules),{
  supportPlan:structuredClone(profile.supportPlan??{style:'balanced'}),
  automaticSupport:{...profile.automaticSupport},automaticLogistics:{...profile.automaticLogistics},
  ...reserves(profile)
 });
}
const keep=c=>({
 ...reserves(c),automaticSupport:{...c.automaticSupport},automaticLogistics:{...c.automaticLogistics},
 supportPlan:structuredClone(c.supportPlan??{style:'balanced'})
});
export function fieldOffice(g,r,prefs,{save,config,room,options,refresh}){
 const dialog=$('field-hub'),root=$('office-body'),tabs=$('office-tabs'),notice=$('office-notice');
 prefs.inheritedOrders??=keep(config());prefs.formations??={};prefs.bindings??={};
 prefs.career={...defaultCareer(),...prefs.career};
 prefs.matchRules=rulesFor(prefs.matchRules);
 let binding=null,ticket=0,active='records';
 const remember=c=>{if(!c.training&&factionKey(c)!=='viewer')prefs.formations[profileKey(c)]=keep(c);};
 const raw=code=>prefs.bindings[code]??code;
 const command=code=>Object.keys(actions).find(k=>raw(k)===code)??(Object.hasOwn(actions,code)?'Unbound':code);
 function syncKeys(){
  for(const el of document.querySelectorAll('kbd')){
   if(el.closest('[data-bind]'))continue;
   const code=el.dataset.code??Object.keys(actions).find(k=>title(k)===el.textContent.trim());
   if(code){el.dataset.code=code;el.textContent=title(raw(code));}
  }
 }
 function keys(){
  root.innerHTML='<div class="office-row"><h3>操作键位</h3><button id="normal-keys">恢复默认</button></div>'+
   '<p>点击操作后按下新键，已占用的键位会互换。Esc 取消。方向键、Ctrl 框选、Shift 追加命令和数字编队始终可用。</p>'+
   '<div class="key-matrix">'+Object.entries(actions).map(([k,name])=>'<button data-bind="'+k+'"><span>'+name+'</span><kbd>'+title(raw(k))+'</kbd></button>').join('')+'</div>';
  root.onclick=e=>{
   if(e.target.id==='normal-keys'){binding=null;prefs.bindings={};save();syncKeys();keys();notice.textContent='已恢复默认键位';return;}
   const key=e.target.closest('[data-bind]')?.dataset.bind;
   if(!key)return;
   binding=key;
   for(const b of root.querySelectorAll('[data-bind]'))b.setAttribute('aria-pressed',String(b.dataset.bind===key));
   notice.textContent='请按下「'+actions[key]+'」的新按键';
  };
 }
 function capture(e){
  if(!dialog.open)return false;
  if(!binding)return true;
  e.preventDefault();e.stopPropagation();
  if(e.repeat)return true;
  const key=e.code;
  if(key==='Escape'){binding=null;notice.textContent='已取消';keys();return true;}
  if(!/^(Key[A-Z]|Tab|Space|ShiftLeft|F[6-9]|F10|BracketLeft|BracketRight|Comma|Period)$/.test(key)||e.ctrlKey||e.altKey||e.metaKey){
   notice.textContent='请使用字母、空格、Tab、左 Shift、F6–F10、方括号、逗号或句号';return true;
  }
  const old=command(key),before=raw(binding);
  if(Object.hasOwn(actions,old)&&old!==binding)prefs.bindings[old]=before;
  prefs.bindings[binding]=key;binding=null;notice.textContent='按键已保存';save();syncKeys();keys();return true;
 }
 function rules(){
  const c=prefs.matchRules;
  root.innerHTML='<div class="office-row"><h3>下一场战局</h3><button id="reset-scale">恢复标准规则</button></div>'+
   '<p>以下设置适用于新开的正式对局，双方采用相同倍率。读档和回放沿用原战局规则。</p>'+
   '<div class="rule-list">'+Object.entries(CAPTIONS).map(([k,caption])=>{
    const hints={armyScale:'装甲冲突每方 '+headLimit({mode:'ArmorConflict',...c})+' 人；突破战每方 '+headLimit({mode:'Breakthrough',...c})+' 人；守塔各阵营 '+headLimit({mode:'Monster',...c})+' 人',
     supplyRate:'调整增援节奏，每批补员数量不变',supportPrice:'调整战术支援价格，战地后勤单独计价',weatherRate:'动态天气每 '+Math.round(180/c.weatherRate)+' 秒切换，需在设置中启用'};
    return '<section><label>'+caption+'<small>'+hints[k].replaceAll('；','　')+'</small></label><div>'+SCALES.map(x=>'<button data-rule="'+k+'" data-value="'+x+'" aria-pressed="'+(x===c[k])+'">'+Math.round(x*100)+'%</button>').join('')+'</div></section>';
   }).join('')+'</div><label class="load-shift"><input type="checkbox" id="large-front" '+(prefs.massBattle?'checked':'')+'> 大场面优化　<span>优先合并远处光效、烟尘和重复声源，保留命中判定和近景反馈。</span></label>';
  $('large-front').onchange=e=>{r.massBattle=prefs.massBattle=e.target.checked;save();notice.textContent='画面设置已应用';};
  root.onclick=e=>{
   if(e.target.id==='reset-scale')prefs.matchRules=rulesFor();
   else if(e.target.dataset.rule)c[e.target.dataset.rule]=+e.target.dataset.value;
   else return;
   save();notice.textContent='已保存 · 下局生效';markRules();rules();
  };
 }
 function markRules(){
  $('configure-battle').textContent=Object.values(prefs.matchRules).every(x=>x===1)?'自定义战局':'自定义战局 · 已调整';
 }
 function career(){
  const c=prefs.career,faction=FACTIONS[best(c.factions)]?.label??'—',vehicle=best(c.models);
  root.innerHTML='<div class="office-row"><h3>指挥履历</h3><small>正式对局结算后记录本人指挥的阵营 · 仅保存在本机</small></div>'+
   '<div class="career-numbers">'+[['完成对局',number(c.matches)],['胜率',c.matches?Math.round(c.wins/c.matches*100)+'%':'—'],['累计击杀',number(c.kills)],
    ['击毁装甲',number(c.vehicles)],['助攻',number(c.assists)],['救援',number(c.rescues)],['常用阵营',safe(faction)],['最多出场装甲',safe(vehicle??'—')]]
    .map(([k,v])=>'<section><small>'+k+'</small><b>'+v+'</b></section>').join('')+'</div>'+
   '<div class="office-row"><h3>战地勋章　'+Object.keys(c.badges).length+' / '+MEDALS.length+'</h3><small>仅作纪念，无属性加成</small></div>'+
   '<div class="medal-list">'+MEDALS.map(([k,n,desc],i)=>'<article class="'+(c.badges[k]?'unlocked':'')+'"><i>'+String(i+1).padStart(2,'0')+'</i><div><b>'+n+'</b><span>'+desc+'</span><small>'+
   (c.badges[k]?new Date(c.badges[k]).toLocaleDateString('zh-CN'):'未获得')+'</small></div></article>').join('')+'</div>';
 }
 function strategy(){
  const p=g.config.supportPlan??{style:'balanced'},style=p.style,skills=options();
  const order=orderedSkills(p,Object.keys(skills),!!g.state.breakthrough);
  root.innerHTML='<div class="office-row"><h3>'+safe(FACTIONS[g.faction(g.config.playerTeam)]?.label)+' · '+modeNames[g.config.mode]+'</h3><small>按阵营和模式自动保存 · 仅影响已勾选自主呼叫的项目</small></div>'+
   '<div class="plan-list">'+Object.entries(STRATEGIES).map(([k,[label,detail]])=>'<button data-style="'+k+'" aria-pressed="'+(style===k)+'"><b>'+label+'</b><span>'+detail+'</span></button>').join('')+'</div>'+
   '<h3>呼叫顺序</h3><div class="plan-order">'+order.map((k,i)=>'<div><i>'+String(i+1).padStart(2,'0')+'</i><b>'+safe(skills[k].label)+'</b><span>'+(skills[k].enabled?'已开启':'已关闭')+'</span>'+
    (style==='custom'?'<select aria-label="'+safe(skills[k].label)+'触发条件" data-trigger="'+k+'">'+select(TRIGGERS,p.conditions?.[k]??'ready')+'</select>'+
    '<button data-up="'+i+'" title="优先级上移" '+(i?'':'disabled')+'>↑</button><button data-down="'+i+'" title="优先级下移" '+(i===order.length-1?'disabled':'')+'>↓</button>':'')+'</div>').join('')+'</div>';
  function change(updates){
   const q={...p,...updates};
   if(q.style==='custom'&&!q.order)q.order=order;
   config().supportPlan=g.config.supportPlan=q;journal(g,'plan',q);remember(config());save();refresh();
   notice.textContent='策略已更新';strategy();
  }
  root.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.style){change({style:b.dataset.style});return;}
   const i=Number(b.dataset.up??b.dataset.down),j=i+('up' in b.dataset?-1:1);
   if(i>=0&&j>=0&&j<order.length){[order[i],order[j]]=[order[j],order[i]];change({order});}
  };
  root.onchange=e=>{const k=e.target.dataset.trigger;if(k)change({conditions:{...p.conditions,[k]:e.target.value}});};
 }
 async function records(n){
  root.innerHTML='<h3>正在读取本地档案…</h3>';
  const [a,b]=await Promise.all([readArchive('saveMeta'),readArchive('replayMeta')]);
  if(n!==ticket)return;
  function card(name,meta,copy,action){
   const ok=meta?.format===RECORD_FORMAT;
   return '<section><small>'+copy+'</small><h3>'+(ok?modeNames[meta.mode]+' · '+clock(meta.time):meta?'版本不兼容':'尚无记录')+'</h3><p>'+
    (ok?safe(FACTIONS[meta.faction]?.label)+'　'+new Date(meta.at).toLocaleString('zh-CN'):'完成一局或暂停并保存战局后即可查看')+'</p>'+
    '<button data-open="'+name+'" '+(ok?'':'disabled')+'>'+action+'</button></section>';
  }
  root.innerHTML='<div class="office-row"><h3>战局存档</h3><button id="save-now" '+(room.canSave?'':'disabled')+'>保存当前进度</button></div>'+
   '<p>每隔 30 秒及暂停时自动保存。开始新战局后，下一次保存会替换原来的进度。训练场不存档。</p><div class="archive-cards">'+
   card('save',a,'最近未完成的战局','载入进度')+card('replay',b,'上次完赛录像','观看回放')+'</div>'+
   '<p>本机保留一份进行中的进度和一份完赛录像。回放支持慢放、跳转和自由镜头。按 '+title(raw('F8'))+' 隐藏界面，Esc 返回。</p>';
  $('save-now').onclick=async()=>{
   if(await room.save()){notice.textContent='本局已保存';if(ticket===n)records(n);}
   else notice.textContent='保存失败，请检查存储空间';
  };
  root.onclick=e=>{
   const key=e.target.dataset.open;
   if(!key)return;
   if(key==='save')void room.resume();
   if(key==='replay')void room.replay();
  };
 }
 function open(tab='records'){
  active=tab;binding=null;
  const n=++ticket;
  const reviewMode=Object.hasOwn(review,tab),policy=tab==='plan';
  if(reviewMode&&!g.front)return;
  const list=reviewMode?review:policy?{plan:'自动调度',strikes:'支援战果'}:pages;
  $('office-title').textContent=reviewMode?'战后复盘':policy?'支援策略':'指挥中心';
  notice.textContent='';
  tabs.innerHTML=Object.entries(list).map(([k,v])=>'<button data-page="'+k+'" aria-pressed="'+(tab===k)+'">'+v+'</button>').join('');
  tabs.onclick=e=>{
   const k=e.target.dataset.page;if(!k)return;
   if(policy&&k==='strikes'){
    root.onclick=root.onchange=null;reportPanel(root,g,k);
    for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.page===k);
   }else open(k);
  };
  root.onclick=root.onchange=null;root.scrollTop=0;
  if(!dialog.open)dialog.showModal();
  if(reviewMode)reportPanel(root,g,tab,e=>room.replay(e,true));
  else if(policy)strategy();
  else if(tab==='bindings')keys();
  else if(tab==='rules')rules();
  else if(tab==='career')career();
  else records(n).catch(()=>{if(ticket===n)root.textContent='无法访问本地存储，仍可正常进行对局。';});
 }
 function refreshSlot(){readArchive('saveMeta').then(a=>{
  $('continue-battle').hidden=a?.format!==RECORD_FORMAT;
  if(a)$('continue-battle').textContent='继续 '+clock(a.time);
 }).catch(()=>{});}
 $('continue-battle').onclick=()=>room.resume();
 $('support-plan').onclick=()=>open('plan');
 $('enter-hq').onclick=$('pause-hq').onclick=()=>open();
 $('configure-battle').onclick=()=>open('rules');
 $('full-report').onclick=()=>open('overview');
 $('leave-hq').onclick=()=>dialog.close();
 dialog.onclose=()=>{binding=null;ticket++;};
 r.massBattle=!!prefs.massBattle;
 r.controlsFor=text=>controlText(text,prefs.bindings);
 syncKeys();markRules();refreshSlot();
 return {open,command,capture,remember,refreshSlot,get active(){return dialog.open;},get page(){return active;}};
}
