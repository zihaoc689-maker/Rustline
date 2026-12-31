import {FACTIONS} from './factions.js';
import {WEAPONS,HEAVY_WEAPONS} from './arsenal.js';

const courses={
 free:['自由射击','基础瞄准','选择装备和靶型，观察命中位置、跳弹与实际伤害。',1000,0],
 tracking:['移动追踪','提前量练习','跟随横向移动的目标，调整提前量。距离越远，越要提早开火。',1000,150],
 armor:['装甲对抗','装甲识别','对准车体和炮塔，比较不同弹药的命中反馈与装甲承伤。',1400,80],
 crowd:['集群压制','范围火力','选择密集目标，比较连射、爆炸与持续燃烧的清场效率。',1000,80],
 support:['支援演练','火力协同','按 B 呼叫支援 · 训练不限积分，补给可清冷却。切换我方阵营可体验不同终极支援。',1400,0],
};
const models={US:['艾布拉姆斯','布莱德利'],Russia:['T-90M','BMPT'],Europe:['豹 2','CV90'],Pacific:['ZTZ100','ZBL'],BrokenBanner:['铁棺','鬣狗']};
const roles={tank:'主战坦克',armor:'战车',rifle:'普通步兵',heavy:'重甲兵',leviathan:'利维坦'};
const targets={mixed:'混合靶',infantry:'步兵',heavy:'重甲兵',tank:'坦克',armor:'战车',monster:'怪物'};
const rifle=Object.keys(WEAPONS).filter(k=>!WEAPONS[k].supportOnly&&!['PK','MonsterBlade','Blade'].includes(k));
const symbols={
 sliders:'M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 4h4v4h-4zM15 10h4v4h-4zM6 16h4v4H6z',
 fold:'M5 15l7-7 7 7',
 free:'M12 3v5m0 8v5M3 12h5m8 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 11v2',
 tracking:'M3 7h5m-6 5h4m-3 5h5M21 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 12h6m-3-3v6',
 armor:'M3 14h18v3l-2 2H5l-2-2zM5 14l2-4h9l3 4M8 10V6h5l2 4M14 7h8M7 16.5h.2m4.5 0h.2m4.5 0h.2',
 crowd:'M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 19v-2a5 5 0 0 1 10 0v2zM5 8a2 2 0 1 0 0 4M5 14a3 3 0 0 0-3 3v1h2M19 8a2 2 0 1 1 0 4M19 14a3 3 0 0 1 3 3v1h-2',
 support:'M12 2l2 3v4l8 5v2l-8-2v4l2 2v1l-4-1-4 1v-1l2-2v-4l-8 2v-2l8-5V5z',
 award:'M5 3h14v8l-7 5-7-5zM8 13v9l4-3 4 3v-9M9 7l3 2 3-2',
};
const $=id=>document.getElementById(id);
const write=(id,value)=>{const el=$(id),next=String(value);if(el.textContent!==next)el.textContent=next;};
function icon(key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 path.setAttribute('d',symbols[key]);svg.append(path);return svg;
}
function fill(select,items,choice){
 const node=$(select);
 node.replaceChildren(...items.map(([key,name])=>new Option(name,key)));
 if(items.some(([key])=>String(key)===String(choice)))node.value=String(choice);
}
const round=n=>Math.round(n||0);
const percent=s=>s.shots?Math.min(100,Math.max(0,s.accuracy||0)).toFixed(1).replace(/\.0$/,'')+'%':'—';
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const model=(side,role)=>role==='leviathan'?'陆地战列舰 · 利维坦':models[side]?.[role==='tank'?0:1]??roles[role];
const valueOf=(list,key,fallback)=>list.includes(key)?key:fallback;

// Options remain a draft while the simulation is paused. Only submit and
// explicit retry actions restart a session; Escape discards every draft edit.
export function trainingUI(game,{restart,refill,clear,pause,resume,exit,support,weaponInfo}){
 const panel=$('training-range-panel'),settings=$('range-settings'),report=$('range-result');
 const left=$('range-left'),right=$('range-right'),role=$('range-role'),weapon=$('range-weapon');
 const target=$('range-target'),timed=$('range-timed'),aim=$('range-aim');
 const dist=$('range-distance'),speed=$('range-speed'),aux=$('range-auxiliary');
 let auxiliaryChoice=false;
 let current='free',returnToReport=false,primary='AK',special='Gatling',lastTarget='mixed';
 const visible=()=>settings.open||report.open;
 const options=()=>({...game.training?.options,diagnostics:!!game.training?.diagnostics});
 const close=()=>{
  if(settings.open)settings.close();
  if(report.open)report.close();
  returnToReport=false;
 };
 const replay=(overrides={})=>{
  const next={...options(),...overrides};
  close();restart(next);
 };
 for(const el of document.querySelectorAll('[data-range-icon]'))el.replaceChildren(icon(el.dataset.rangeIcon));
 for(const side of ['range-left','range-right'])fill(side,Object.entries(FACTIONS).map(([k,v])=>[k,v.label]));
 fill('range-distance',[600,1000,1400,1800].map(v=>[v,v+' 单位']));
 fill('range-speed',[[0,'静止'],[80,'慢速 · 80'],[150,'中速 · 150'],[230,'快速 · 230']]);
 function syncAuxiliary(){
  const vehicle=['leviathan','tank','armor'].includes(role.value);
  $('range-aux-label').hidden=!vehicle;
  aux.disabled=!vehicle||timed.checked;
  aux.checked=!aux.disabled&&auxiliaryChoice;
  write('range-aux-name',timed.checked?'自动副武器 · 挑战禁用':'自动副武器');
  $('range-aux-label').title=timed.checked?'限时挑战仅使用手动武器':'关闭后停用自动索敌，保留手动主武器和同轴齐射';
 }
 aux.onchange=()=>{auxiliaryChoice=aux.checked;};
 function refreshVehicle(){
  syncAuxiliary();
  const key=role.value;
  const guns=key==='heavy'?HEAVY_WEAPONS:key==='rifle'?rifle:null;
  weapon.disabled=!guns;
  write('range-weapon-caption',guns?'主武器':'载具型号');
  if(guns)fill('range-weapon',guns.map(k=>[k,WEAPONS[k].label]),key==='heavy'?special:primary);
  else fill('range-weapon',[['vehicle',model(left.value,key)]]);
 }
 function refreshRoles(selected){
  const list=Object.entries(roles).filter(([key])=>key!=='leviathan'||left.value==='Russia');
  fill('range-role',list,selected);
  if(selected!==role.value)auxiliaryChoice=role.value==='leviathan';
  refreshVehicle();
 }
 function refreshRules(){
  const challenge=timed.checked;syncAuxiliary();
  write('range-timed-note',timed.disabled?'支援演练不限时':'首次开火后开始计时');
  write('range-apply',challenge?'开始挑战':'开始训练');
  const hint=weaponInfo?.(role.value,weapon.value,left.value,Number(dist.value));
  write('range-rules',challenge?'每 10 点伤害得 1 分，每次毁靶加 100 分。挑战期间不能补给、清成绩或呼叫支援。':hint||'应用后重新布置靶场，并清空本轮统计。');
 }
 function refreshTarget(){
  right.disabled=target.value==='monster';
  right.parentElement.title=right.disabled?'怪物靶不区分阵营':'';
 }
 function selectCourse(key,defaults){
  current=key;
  const [name,,description,range,rate]=courses[key];
  for(const b of $('range-courses').children)b.setAttribute('aria-pressed',String(b.dataset.course===key));
  write('range-topic',name);
  write('range-objective',description.replace('按 B ','按 '+$('range-support').querySelector('kbd').textContent+' '));
  if(defaults){dist.value=String(range);speed.value=String(rate);}
  timed.disabled=key==='support';if(timed.disabled)timed.checked=false;
  target.disabled=key==='armor'||key==='support';
  fill('range-target',target.disabled?[['mixed',key==='armor'?'装甲编组':'综合靶群']]:Object.entries(targets),lastTarget);
  refreshTarget();refreshRules();
 }
 for(const [index,key] of Object.keys(courses).entries()){
  const b=document.createElement('button'),label=document.createElement('strong'),sub=document.createElement('small');
  b.type='button';b.dataset.course=key;
  label.textContent=courses[key][0];sub.textContent=courses[key][1];
  b.append(icon(key),label,sub);
  b.dataset.index=String(index+1).padStart(2,'0');
  b.onclick=()=>{if(key!==current)selectCourse(key,true);};
  $('range-courses').append(b);
 }
 left.onchange=()=>refreshRoles(role.value);
 role.onchange=()=>{auxiliaryChoice=role.value==='leviathan';refreshVehicle();};
 weapon.onchange=()=>{if(role.value==='heavy')special=weapon.value;else if(role.value==='rifle')primary=weapon.value;};
 target.onchange=()=>{lastTarget=target.value;refreshTarget();};
 timed.onchange=refreshRules;
 $('range-options').addEventListener('change',refreshRules);
 function openSettings(){
  if(!game.training||settings.open)return;
  returnToReport=report.open;
  if(returnToReport)report.close();else pause();
  const o=options(),key=o.course??game.training.course??'free';
  primary=valueOf(rifle,o.weapon,'AK');special=valueOf(HEAVY_WEAPONS,o.weapon,'Gatling');
  left.value=o.leftFaction||game.config.leftFaction;right.value=o.rightFaction||game.config.rightFaction;
  auxiliaryChoice=o.auxiliary??(o.role==='leviathan');
  refreshRoles(o.role||'tank');
  lastTarget=o.target||'mixed';aim.checked=o.diagnostics;
  timed.checked=!!o.challenge;dist.value=String(o.range??courses[key][3]);speed.value=String(o.speed??courses[key][4]);
  selectCourse(key,false);
  settings.showModal();
 }
 function cancel(){
  settings.close();
  if(returnToReport){returnToReport=false;report.showModal();}
  else resume();
 }
 $('range-options').onsubmit=e=>{
  e.preventDefault();
  replay({course:current,leftFaction:left.value,rightFaction:right.value,role:role.value,
   weapon:weapon.disabled?primary:weapon.value,target:target.value,range:+dist.value,speed:+speed.value,
   challenge:timed.checked&&!timed.disabled,diagnostics:aim.checked,auxiliary:aux.checked&&!aux.disabled});
 };
 $('range-config').onclick=openSettings;
 $('range-cancel').onclick=cancel;
 settings.oncancel=e=>{e.preventDefault();cancel();};
 $('range-refill').onclick=()=>refill();
 $('range-clear').onclick=()=>clear();
 $('range-restart').onclick=()=>replay();
 $('range-support').onclick=()=>support();
 $('range-diagnostics').onclick=()=>{
  if(!game.training)return;
  game.training.diagnostics=!game.training.diagnostics;
  $('training-state').textContent=game.training.diagnostics?'诊断开启':'诊断关闭';
  draw();
 };
 $('range-fold').onclick=()=>{
  const box=$('range-readout'),button=$('range-fold');box.hidden=!box.hidden;
  button.setAttribute('aria-expanded',String(!box.hidden));
  button.title=box.hidden?'展开统计':'收起统计';button.setAttribute('aria-label',button.title);
 };
 $('range-again').onclick=()=>replay({challenge:true});
 $('range-free').onclick=()=>replay({challenge:false});
 $('range-change').onclick=openSettings;
 $('range-exit').onclick=()=>{close();exit();};
 report.oncancel=e=>{e.preventDefault();$('range-exit').click();};
 function finish(t,s,key){
  const o=options();
  write('range-result-line',[courses[key][0],FACTIONS[o.leftFaction]?.label,roles[o.role],
   (o.role==='rifle'||o.role==='heavy')?WEAPONS[o.weapon]?.label:model(o.leftFaction,o.role),o.range+' 单位'].filter(Boolean).join('　/　'));
  write('range-result-score',round(s.score));
  write('range-best',round(Math.max(s.score||0,t.best||0)));
  const lines=[['发射',s.shots],['命中',s.hits],['命中率',percent(s)],['毁靶',s.kills],['总伤害',Math.floor(s.damage||0)],['平均秒伤',round(s.dps)]];
  $('range-results').replaceChildren(...lines.map(([title,n])=>{
   const box=document.createElement('div'),label=document.createElement('span'),v=document.createElement('strong');
   label.textContent=title;v.textContent=n??0;box.append(label,v);return box;
  }));
  write('range-breakdown','伤害得分 '+Math.floor((s.damage||0)/10)+'　＋　毁靶奖励 '+100*(s.kills||0)+'　＝　'+round(s.score)+' 分');
  report.showModal();$('range-again').focus({preventScroll:true});
 }
 function draw(){
  const t=game.training;
  panel.hidden=!t;
  if(!t){if(visible())close();return;}
  const key=t.course??t.options?.course??'free',s=t.stats??{},challenge=!!t.options?.challenge;
  const ready=t.phase==='ready',leftSec=Math.min(60,Math.max(0,Math.ceil(t.remaining??60)));
  write('range-name',courses[key][0]);
  $('range-condition').hidden=challenge;$('range-clock').hidden=!challenge;
  write('range-clock',ready?'首发计时 · 60 秒':clock(leftSec));
  panel.dataset.pace=!challenge?'free':ready?'ready':leftSec<=10?'urgent':'timed';
  panel.style.setProperty('--time',challenge?Math.round(leftSec*100/60)+'%':'0%');
  write('range-shots',s.shots||0);write('range-hits',s.hits||0);write('range-accuracy',percent(s));
  write('range-damage',Math.floor(s.damage||0));write('range-dps',round(s.dps));
  write('range-kills',s.kills||0);write('range-score',round(s.score));
  panel.dataset.count=s.shots>=10000?'large':s.shots>=1000?'wide':'normal';
  write('range-condition','靶距 '+(t.options?.range??1000)+' · '+(t.options?.speed?t.options.speed+'/秒':'静止'));
  $('range-diagnostics').setAttribute('aria-pressed',String(!!t.diagnostics));
  $('range-diagnostic-data').hidden=!t.diagnostics;
  for(const id of ['range-support','range-refill','range-clear'])$(id).disabled=challenge;
  if(t.phase==='complete'&&!visible()&&!document.querySelector('dialog[open]'))finish(t,s,key);
 }
 return {draw,close,get open(){return visible();}};
}
