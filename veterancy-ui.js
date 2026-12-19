import {RANK_NAMES,THRESHOLDS,ROLES,EXPERIENCE,rankBonuses,veteranReport} from './veterancy.js';
import {FACTIONS} from './factions.js';
import {paintInsignia} from './veterancy-art.js';

const signature={
 infantry:'战地生存 · 连续 4 秒未损失生命后每秒恢复 3% 生命，最多回满。',
 heavy:'重装稳固 · 击飞距离缩短 60%，失能时间缩短 30%。',
 armor:'快速整备 · 自动维修提前 2 秒，速度提高 30%，上限提高至 90%。',
 tank:'王牌车组 · 自动维修提速 30%，可修满。准星收拢加快 25%，失能缩短 25%。',
};
const node=(tag,text,cls)=>{
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
};
const total=u=>u.infantry+u.heavy+u.monster+u.tank+u.armor;
const pct=v=>Math.round(v*100)+'%';
function attributes(role,level){
 const b=rankBonuses(role,level),lines=[];
 const add=(label,value)=>{if(Math.abs(value)>.0001)lines.push([label,(value>0?'+':'−')+pct(Math.abs(value))]);};
 add(role==='tank'?'主炮伤害':'武器伤害',b.damage-1);
 if(role==='tank')add('机枪伤害',rankBonuses('tankMG',level).damage-1);
 add('受到伤害',b.protection-1);add(role==='tank'?'主炮射速':'射速',b.rate);
 add(role==='tank'?'主炮散布':'散布',b.spread-1);add('换弹速度',b.reload-1);add('移速',b.speed-1);add('炮塔转速',b.traverse-1);
 return lines;
}
function details(u){
 const {role,level,xp}=u.veteran,lines=attributes(role,level);
 const content=node('div',null,'veteran-breakdown');
 for(const line of lines)content.append(node('span',line.join(' ')));
 const title=node('strong',ROLES[role]+'   /   '+RANK_NAMES[level]+'   ·   '+xp+' EXP');
 const thresholds=node('div',null,'veteran-tiers');
 for(let i=1;i<=3;i++)thresholds.append(node('span',RANK_NAMES[i]+' '+(u.veteran.thresholds??THRESHOLDS[role])[i],level>=i?'reached':''));
 const hint=node('p',level===3?signature[role]:'三级解锁　'+signature[role]);
 return [title,thresholds,lines.length?content:node('p','消灭敌人积累经验。经验留在当前单位，阵亡后不继承。'),hint];
}
let last=null;
export function renderVeteranHud(u){
 const panel=document.getElementById('unit-rank'),v=u?.veteran;
 if(!v){panel.hidden=true;last=null;return;}
 if(last?.record===v&&last.xp===v.xp)return;
 last={record:v,xp:v.xp};
 const {level,role,xp}=v,next=(v.thresholds??THRESHOLDS[role])[level+1];
 panel.hidden=false;panel.dataset.rank=level;
 document.getElementById('rank-label').textContent=level===3?'★ 王牌':'Lv.'+level+' '+RANK_NAMES[level];
 document.getElementById('rank-xp').textContent=level===3?'MAX · '+xp:xp+' / '+next;
 document.getElementById('rank-bar').style.width=next?pct(xp/next):'100%';
 panel.setAttribute('aria-label',RANK_NAMES[level]+'，经验 '+xp+(next?'，下一级 '+next:'，已满级'));
 document.getElementById('rank-details').replaceChildren(...details(u));
}
export function renderVeteranReport(game,team,faction){
 const {counts,best}=veteranReport(game,team,faction),card=node('section',null,'veteran-report');
 const header=node('div',null,'veteran-header');
 header.append(node('strong','战地晋升'),node('span','老兵 '+counts[1]+'　精锐 '+counts[2]+'　王牌 '+counts[3]));
 card.append(header);
 if(!best){card.append(node('p','本方尚无单位获得战斗经验。'));return card;}
 const label=FACTIONS[best.faction]?.label??best.faction;
 const heading=node('div',null,'veteran-best');
 heading.append(node('b',(best.level===3?'★ 战场王牌':'最高战绩')+'　'+best.name),node('strong',best.xp+' EXP'));
 const time=Math.floor(best.seconds/60)+':'+String(best.seconds%60).padStart(2,'0');
 card.append(heading,node('p',label+'　'+RANK_NAMES[best.level]+'　存活 '+time+(best.ended!=null?' · 已阵亡':'')));
 const grid=node('div',null,'veteran-record');
 const rows=game.coalition?[['消灭怪物',best.monster],['总击杀',total(best)]]:
  [['步兵',best.infantry],['重甲兵',best.heavy],['战车',best.armor],['坦克',best.tank]];
 for(const [name,n] of rows){const el=node('span',name);el.append(node('b',n));grid.append(el);}
 card.append(grid);
 return card;
}


// Build both the live readout and field guide from the same tier data.
export function renderPromotionGuide(box){
 const page=node('section',null,'promotion-guide'),tabs=node('nav'),sheet=node('div');
 tabs.setAttribute('aria-label','选择单位种类');
 const roles=Object.keys(ROLES);
 const show=role=>{
  for(const btn of tabs.children)btn.setAttribute('aria-pressed',String(btn.dataset.role===role));
  const table=node('table'),header=node('tr');
  table.setAttribute('aria-label',ROLES[role]+'晋升属性');
  header.append(node('th','累计经验与加成'));
  const tiers=[1,2,3],cols=tiers.map(level=>attributes(role,level));
  for(const level of tiers){
   const th=node('th'),canvas=node('canvas');
   canvas.width=30;canvas.height=26;canvas.setAttribute('aria-hidden','true');
   paintInsignia(canvas.getContext('2d'),level,15,13);
   th.append(canvas,RANK_NAMES[level]);header.append(th);
  }
  table.append(header);
  const add=(name,values)=>{
   const row=node('tr');row.append(node('th',name));
   for(const value of values)row.append(node('td',value));
   table.append(row);
  };
  add('晋升所需 EXP',THRESHOLDS[role].slice(1));
  if(role==='infantry'||role==='heavy')add('突破战 EXP',THRESHOLDS[role].slice(1).map(n=>n*.8));
  for(let i=0;i<cols[0].length;i++)add(cols[0][i][0],cols.map(col=>col[i][1]));
  sheet.replaceChildren(table,node('p','★ '+signature[role],'promotion-signature'));
 };
 for(const role of roles){
  const btn=node('button',ROLES[role]);btn.type='button';btn.dataset.role=role;
  btn.onclick=()=>show(role);tabs.append(btn);
 }
 const xp=EXPERIENCE;
 page.append(node('p','普通新兵从 0 级开始，可跨级晋升。表内为各级总加成。'),tabs,sheet,
  node('p','步兵 '+xp.infantry+'　重甲兵 '+xp.heavy+'　战车 '+xp.armor+'　坦克 '+xp.tank+'　　单位为 EXP','promotion-values'),
  node('p','疾袭者 '+xp.runner+'　游荡者 '+xp.walker+'　重甲怪 '+xp.brute+'　泰坦 '+xp.titan+'　裂城巨兽 '+xp.overlord,'promotion-values'),
  node('p','突破战中，步兵和重甲兵的晋升门槛降低 20%。救起队友、安放炸药和拆弹分别获得 8、12、16 EXP。'),
  node('p','倒地后获救、补给维修和切换接管都保留等级。单位阵亡后，新兵从 0 级开始。独立空袭不计入单位经验。'),
  node('p','悬停左下角经验条查看当前属性。单位后上方的徽标表示等级，王牌开火、曳光和命中时有专属特效。'));
 box.replaceChildren(page);show('infantry');
}
