import {WEAPONS} from './arsenal.js';
import {FACTIONS} from './factions.js';
import {logisticsReport} from './field-logistics.js';
import {renderVeteranReport} from './veterancy-ui.js';
import {SUPPORT_REPORT_LABELS} from './battle-report.js';

const formatHp=value=>Math.round(value).toLocaleString('zh-CN');
const sideNames=['蓝队','橙队'];
const fronts={north:'北侧',east:'东侧',south:'南侧'};
const groundWeapons={AbramsCannon:'坦克主炮',AbramsCoax:'同轴机枪',AbramsRemote:'遥控机枪',BradleyCannon:'战车主炮'};

function element(tag,text){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 return node;
}

function table(headers,rows){
 const grid=element('table'),head=grid.createTHead().insertRow(),body=grid.createTBody();
 for(const label of headers){const col=element('th',label);col.scope='col';head.append(col);}
 for(const row of rows){const cells=body.insertRow();for(const value of row)cells.insertCell().textContent=String(value);}
 return grid;
}

export function towerDamageSummary(buckets=[]){
 const totals={north:0,east:0,south:0},minutes=[];
 for(const [minute,row] of buckets.entries()){
  if(!row)continue;
  const damage=Object.keys(fronts).reduce((sum,key)=>{
   totals[key]+=row[key]??0;
   return sum+(row[key]??0);
  },0);
  if(damage>0)minutes.push({minute,row,damage});
 }
 const peak=minutes.reduce((max,entry)=>!max||entry.damage>max.damage?entry:max,null);
 const front=Object.keys(fronts).reduce((max,key)=>totals[key]>totals[max]?key:max,'north');
 return {totals,minutes,peak,front};
}

function formatMinute(minute){return `${String(minute).padStart(2,'0')}:00–${String(minute).padStart(2,'0')}:59`;}

export function renderBattleReport(container,game){
 const {sides,factions}=game.roundStats;
 const groups=game.coalition?[['联军合计',sides[0]],...game.coalitionFactions.map(faction=>[FACTIONS[faction]?.label??faction,factions.get(faction)])]:
  sides.map((record,index)=>[`${sideNames[index]} · ${FACTIONS[game.faction(index)]?.label??game.faction(index)}`,record]);
 const select=element('select');select.setAttribute('aria-label','战报统计队伍');
 for(const [index,[name]] of groups.entries()){
  const option=element('option',name);option.value=String(index);select.append(option);
 }
 const team=game.config.playerTeam;
 select.value=String(game.coalition||team<0?0:team);
 const body=element('div');
 const drawSide=()=>{
  const index=Number(select.value),report=groups[index][1];
  const logistics=logisticsReport(game,game.coalition?(index?index-1:null):index);
  if(!report&&!logistics.length){body.replaceChildren(element('p','该阵营没有可显示的战斗记录。'));return;}
  const {rescues,captures,weapons,support}=report??{rescues:0,captures:0,weapons:[],support:[]};
  const roster=element('p',`步兵救援 ${rescues} 次${game.state.canalRelay?` · 中继点夺取 ${captures} 次`:''}`);
  if(game.state.breakthrough){
   const totals=game.state.breakthrough.byTeam[index];
   roster.textContent+=' · '+(index?'拆除':'安放')+'炸药 '+totals.actions+' 次 · 增援 '+totals.received+' 人';
  }
  const weaponRows=[...weapons].sort((a,b)=>b[1].shots-a[1].shots).map(([key,{shots,direct}])=>[
   groundWeapons[key]??WEAPONS[key]?.label??key,shots,direct,`${(100*direct/shots).toFixed(1)}%`,
  ]);
  const supportRows=[...support].sort((a,b)=>b[1]-a[1]).map(([key,hp])=>[SUPPORT_REPORT_LABELS[key]??key,formatHp(hp)]);
  const promotion=game.veterancy?[renderVeteranReport(game,game.coalition?0:index,game.coalition&&index?game.coalitionFactions[index-1]:null)]:[];
  body.replaceChildren(...promotion,roster,element('h3','武器直击率'),
   weaponRows.length?table(['武器','开火','直击','直击率'],weaponRows):element('p','暂无实弹记录。'),
   element('small','同一轮开火最多计一次直击。跳弹计入实际接触。'),
   element('h3','支援实际伤害'),supportRows.length?table(['支援','敌方生命值损失'],supportRows):element('p','暂无支援伤害。'));
  if(logistics.length){
   const total=logistics.reduce((sum,row)=>sum+row[2],0);
   body.append(element('h3','战地后勤 · 消耗 '+formatHp(total)+' 分'),table(['后勤项目','调用次数','消耗积分'],logistics));
  }
 };
 select.addEventListener('change',drawSide);drawSide();
 container.replaceChildren(select,body);
 const breach=game.state.breakthrough;
 if(breach){
  const time=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(x=>String(x).padStart(2,'0')).join(':');
  const rows=breach.sites.map(p=>[p.id+' '+p.name,p.plants,p.defuses,
   p.status==='destroyed'?time(p.blastAt)+' 摧毁':p.status==='locked'?'未开放':p.status==='armed'?'已安放':'守住']);
  container.prepend(element('h3','防线记录 · 已突破 '+breach.cleared+' / 5'),
   table(['目标','安放','拆除','结果'],rows));
 }
 if(game.state.signalTower){
  const {peak,front,minutes,totals}=towerDamageSummary(game.state.signalTower.damageByMinute);
  container.append(element('h3','信号塔受损记录'));
  if(peak){
   container.append(element('p',`${fronts[front]}累计受损最多（${formatHp(totals[front])} HP）。${formatMinute(peak.minute)} 是失血最多的一分钟。`),
    table(['战斗时间','北侧','东侧','南侧'],minutes.map(({minute,row})=>[formatMinute(minute),...Object.keys(fronts).map(key=>formatHp(row[key]??0))])));
  }else container.append(element('p','信号塔未损失生命值。'));
 }
}
