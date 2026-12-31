import {
 LOGISTICS,LOGISTICS_OPEN_AT,logisticsAccount,logisticsKinds,logisticsStatus,logisticsReserve,setAutomaticLogistics,
} from './field-logistics.js';

const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{
 const item=document.createElement(tag);
 if(cls)item.className=cls;
 if(text!==undefined)item.textContent=text;
 return item;
};
const two=n=>String(n).padStart(2,'0');
const timecode=n=>two(Math.floor(n/60))+':'+two(n%60);
const score=n=>n.toLocaleString('zh-CN');
const left=g=>Math.max(0,Math.ceil(LOGISTICS_OPEN_AT-g.time-1e-7));

// Draw the diagrams on a 32 x 24 pixel grid, at the same scale as unit badges.
function emblem(key){
 const canvas=el('canvas','lg-icon');canvas.width=32;canvas.height=24;canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d');
 const ink='#081319',dark='#344956',metal='#718c99',light='#c7d8d5',gold='#ffbe63',sand='#b38b54',mint='#81e0be',white='#fff4d5';
 function box(x,y,w,h,tone){c.fillStyle=tone;c.fillRect(x,y,w,h);}
 function panel(x,y,w,h,color,hi=light){
  box(x,y,w,h,ink);box(x+1,y+1,w-2,h-2,color);box(x+1,y+1,w-2,1,hi);
 }
 function line(x,y,x2,y2,width,tone){
  const n=Math.max(Math.abs(x-x2),Math.abs(y-y2),1);
  for(let i=0;i<=n;i++)box(Math.round(x+(x2-x)*i/n),Math.round(y+(y2-y)*i/n),width,width,tone);
 }
 function cross(x,y,col){
  box(x-4,y-2,9,5,ink);box(x-2,y-4,5,9,ink);
  box(x-3,y-1,7,3,col);box(x-1,y-3,3,7,col);
 }
 function bag(x,y){
  box(x+1,y,7,5,ink);box(x,y+1,9,3,ink);box(x+1,y+1,7,3,'#846a46');
  box(x+2,y+1,5,2,'#d3ad73');box(x+2,y+1,3,1,white);box(x+6,y+3,1,1,ink);
 }
 box(4,20,24,2,'#0b1923');
 if(key==='rush'){
  panel(13,2,7,4,metal);box(15,5,3,3,light);
  line(22,5,24,7,2,gold);
  for(const [r,color] of [[8.7,ink],[7.4,metal],[6.3,dark]]){
   for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++)if(i*i+j*j<r*r)box(16+i,13+j,1,1,color);
  }
  for(const [x,y] of [[16,7],[21,13],[16,18],[11,13]])box(x,y,1,2,light);
  box(16,9,1,5,white);line(16,13,20,11,1,gold);box(15,12,3,3,gold);
  for(const x of [2,6]){line(x,10,x+3,13,2,ink);line(x+3,13,x,16,2,ink);line(x,10,x+3,13,1,gold);line(x+3,13,x,16,1,gold);}
 }else if(key==='repair'){
  panel(4,11,24,10,dark);panel(6,13,20,5,metal);
  for(let x=7;x<25;x+=5)panel(x,16,4,4,metal);
  line(8,17,20,5,5,ink);line(9,18,20,7,3,light);line(10,18,21,7,1,metal);
  box(18,5,9,6,ink);box(20,3,6,8,ink);box(19,5,4,5,gold);box(21,8,5,2,gold);box(20,4,2,3,white);box(25,6,2,3,white);
  cross(8,7,mint);
 }else if(key==='rebuild'){
  for(let j=0;j<3;j++)for(let i=0;i<(j===1?2:3);i++)bag(3+i*9+(j===1?4:0),16-4*j);
  line(19,2,18,14,1,light);box(20,3,7,4,gold);box(22,6,5,1,sand);
 }else if(key==='convoy'){
  panel(2,7,17,11,'#516858','#b6c398');box(4,10,13,5,'#748970');
  for(const x of [5,10,15])box(x,9,1,7,dark);
  panel(18,8,8,10,sand,gold);panel(19,9,6,5,metal,white);panel(24,13,5,5,sand,gold);
  box(3,16,26,2,ink);box(27,14,2,2,white);
  for(const x of [5,12,21]){panel(x,16,5,6,dark,metal);box(x+2,18,2,2,light);}
  box(4,4,12,1,gold);box(2,2,9,1,sand);
 }else if(key==='care'){
  panel(11,4,10,6,dark);box(13,6,6,3,ink);
  panel(5,7,22,14,'#456960','#9de4c2');box(6,13,20,1,ink);box(7,17,18,2,'#305347');
  for(const x of [8,22]){box(x,8,2,11,dark);box(x,12,2,3,gold);}
  cross(16,13,white);
 }else{
  panel(9,17,15,5,metal);box(14,3,4,15,ink);
  for(const side of [-1,1]){
   line(15,6,15+side*5,17,2,light);
   for(const r of [6,10]){box(15+side*r,4,2,5,gold);box(15+side*(r-1),2,2,2,sand);box(15+side*(r-1),9,2,2,sand);}
  }
  line(12,13,18,13,2,metal);box(14,3,4,5,white);box(15,4,2,3,gold);cross(24,16,mint);
 }
 return canvas;
}

function targetSelect(spec,kind,status,change){
 const select=el('select','lg-choice');
 select.setAttribute('aria-label',spec.label+(kind==='rush'?'支援项目':'防区'));
 for(const opt of status.choices){
  const node=el('option',null,opt.label+' · '+opt.info);
  node.value=opt.key;node.disabled=!opt.available;select.append(node);
 }
 select.disabled=!status.choice;
 if(status.choice)select.value=status.choice.key;
 else{
  const empty=el('option',null,status.blocked);empty.value='';select.prepend(empty);select.value='';
 }
 select.onchange=()=>change(select.value);
 return select;
}

import {journal} from './battle-archive.js';
export function drawLogistics(g,team,owner,{save,place,selection}){
 const a=logisticsAccount(g,team,owner),list=$('lg-list');
 if(!a)return;
 const delay=left(g);
 $('lg-state').textContent=delay?'再过 '+timecode(delay)+' 开放':'调度已开放';
 $('lg-status').dataset.locked=String(delay>0);
 $('lg-progress').value=Math.min(1,g.time/LOGISTICS_OPEN_AT);
 $('lg-rule').textContent=delay?'开局 5 分钟后可用，现在可设置自主呼叫。':'各项独立冷却，手动呼叫可使用预留积分。';
 $('lg-total').textContent=score(a.spent)+' 分';
 list.replaceChildren();
 for(const key of logisticsKinds(g)){
  const spec=LOGISTICS[key];
  let view=logisticsStatus(g,team,key,selection[key],owner);
  if(selection[key]&&!view.choice?.available){
   delete selection[key];
   view=logisticsStatus(g,team,key,undefined,owner);
  }
  const row=el('article','lg-order');row.dataset.order=key;
  const text=el('div','lg-about'),title=el('h3',null,spec.label);
  text.append(title,el('p',null,spec.hint));
  const price=el('div','lg-price');price.append(el('b',null,score(spec.cost)+' 分'),el('small',null,'冷却 '+spec.cooldown+' 秒'));
  const mid=el('div','lg-target'),meta=el('small','lg-status');
  const auto=el('label','lg-auto'),toggle=el('input');
  toggle.type='checkbox';toggle.dataset.autoLogistics=key;toggle.checked=a.auto[key];
  toggle.setAttribute('aria-label',spec.label+'自主呼叫');
  toggle.onchange=()=>{
   if(setAutomaticLogistics(g,team,key,toggle.checked,owner)){
    journal(g,'supplyAuto',team,key,toggle.checked,owner);save();
   }
   toggle.checked=a.auto[key];
  };
  auto.append(toggle,el('span',null,'自主呼叫'));
  const button=el('button','lg-call');button.type='button';button.dataset.logistics=key;
  const update=state=>{
   row.dataset.ready=String(state.ok);
   row.dataset.active=String(state.active>0);
   button.disabled=!state.ok;
   const finished=key==='tower'&&!g.state.logistics.towerRemaining;
   button.textContent=delay?'尚未开放':finished?'次数用尽':state.active?'生效 '+state.active+' 秒':
    state.cooldown?'冷却 '+state.cooldown+' 秒':state.short&&!state.blocked?'积分不足':spec.verb;
   button.title=state.reason||spec.hint;
   const info=state.blocked||state.info;
   meta.textContent=state.short&&!delay&&!state.cooldown&&!state.blocked?'还差 '+score(state.short)+' 分':
    state.blocked&&state.choices.length?'无可选目标':info;
   if(key==='tower'&&!finished&&state.blocked)meta.textContent=state.blocked+' · 剩 '+g.state.logistics.towerRemaining+' 次';
   button.onclick=()=>place(key,state.choice?.key);
  };
  if(view.choices.length){
   mid.append(targetSelect(spec,key,view,target=>{
    selection[key]=target;
    update(logisticsStatus(g,team,key,target,owner));
   }));
  }else mid.classList.add('lg-info');
  mid.append(meta);
  update(view);
  row.append(emblem(key),text,price,mid,auto,button);
  list.append(row);
 }
}

export function refreshLogisticsReserve(g,team,owner){
 const a=logisticsAccount(g,team,owner);
 if(!a)return;
 const reserve=logisticsReserve(g,a);
 $('lg-safety').textContent=reserve?'后勤 AI 至少保留 '+score(reserve)+' 分':'后勤 AI 不预留积分';
 $('logistics-reserve-hint').textContent='AI 可用 '+score(Math.max(0,g.state.support.points[a.slot]-reserve))+' 分';
}

export function logisticsHud(g,team,owner,disabled){
 const button=$('logistics-open'),a=logisticsAccount(g,team,owner);
 button.hidden=!a;
 if(!a)return;
 const wait=left(g),repair=remaining(a.repairUntil),care=remaining(a.careUntil);
 function remaining(end){return Math.max(0,Math.ceil((end||0)-g.time-1e-7));}
 button.disabled=disabled;
 button.dataset.online=String(!wait);
 button.dataset.active=String(!!(care||repair));
 button.title=wait?'战地后勤 · '+timecode(wait)+' 后开放，可提前设置自主呼叫':'战地后勤 · L';
 const text=[repair?'抢修 '+repair+'s':'',care?'医疗 '+care+'s':''].filter(Boolean).join(' · ');
 const effect=$('logistics-buffs');
 effect.hidden=!text||disabled;
 if(effect.textContent!==text)effect.textContent=text;
}
