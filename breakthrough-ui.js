import {workableSite,lineName,breachSeats} from './breakthrough.js';
import {BREACH_RULES as R} from './game-modes.js';

export const infantrySummary={
 screen:'遮蔽友军，掩护接近目标 · 13 秒',aid:'6 秒内恢复至多 45% 生命值',mortar:'小范围连续 6 发 · 预警 1.8 秒',
 veterans:'4 名一级老兵 · 从补给点入场',drone:'持续 12 秒 · 全队共享视野',paradrop:'6 名步兵 · 指定空地空降',assault:'2 名重甲兵 · 喷火器与 RPG'
};

export function infantryIcon(canvas,kind){
 const c=canvas.getContext('2d');
 const gold='#f8d188',white='#dbe8db',mint='#7fd4c5',dark='#0b1620',steel='#718b96',red='#ee886a';
 function r(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
 function line(x,y,x2,y2,width,color){
  const steps=Math.max(Math.abs(x-x2),Math.abs(y-y2));
  for(let i=0;i<=steps;i++)r(Math.round(x+(x2-x)*i/steps),Math.round(y+(y2-y)*i/steps),width,width,color);
 }
 c.scale(2,2);r(0,0,80,38,'#0e202b');
 for(let i=0;i<80;i+=8)r(i,0,1,38,'#152b36');
 for(let i=0;i<38;i+=8)r(0,i,80,1,'#152b36');
 const helmet=(x,y,color)=>{
  r(x-6,y+3,13,8,dark);r(x-4,y+2,9,9,steel);r(x-5,y+10,11,2,dark);r(x-8,y+13,17,5,dark);
  r(x-5,y-3,11,8,color);r(x-7,y,15,5,color);r(x-3,y-5,7,3,color);r(x-8,y+4,17,2,dark);
  r(x-4,y-1,6,2,white);r(x+1,y+6,4,2,gold);r(x-6,y+12,13,4,color);r(x-3,y+13,7,2,dark);
 };
 if(kind==='screen'){
  for(const [x,y,s] of [[18,21,6],[27,18,7],[57,15,9],[41,12,8],[34,24,7],[49,23,6]]){
   r(x-s,y-4,s*2,10,steel);r(x-s+4,y-7,s*2-7,15,steel);r(x-s+3,y-5,s*2-5,7,white);r(x-s+5,y-7,s,3,white);
  }
  r(15,23,8,10,dark);r(16,24,6,7,gold);r(16,26,6,3,'#aa7b56');
 }else if(kind==='aid'){
  r(20,11,40,22,dark);r(32,5,16,7,steel);r(35,7,10,5,dark);r(22,12,36,19,'#54867b');r(22,12,36,3,mint);
  r(25,16,3,15,steel);r(52,16,3,15,steel);r(37,14,6,15,white);r(32,19,16,5,white);
 }else if(kind==='drone'){
  for(const x of [22,57])for(const y of [8,26]){
   line(39,17,x,y,3,steel);r(x-7,y-2,16,4,dark);r(x-6,y-3,14,2,white);r(x-2,y,6,3,mint);
  }
  r(31,12,19,12,dark);r(32,11,17,7,white);r(35,19,10,7,steel);r(37,19,6,6,dark);r(38,20,3,3,mint);
 }else if(kind==='mortar'){
  line(27,29,48,7,7,dark);line(29,28,48,8,4,steel);line(47,5,54,12,3,gold);line(40,21,50,31,2,white);
  r(19,30,23,3,steel);r(23,28,13,2,white);r(57,5,4,3,red);r(62,3,5,2,gold);
 }else if(kind==='paradrop'){
  for(let i=-2;i<=2;i++){
   const x=40+i*9,y=4+Math.abs(i)*3;
   line(x,14,39,25,1,white);r(x-5,y,10,17-y,i%2?steel:mint);r(x-3,y-2,6,2,white);
  }
  r(32,21,16,13,dark);r(34,23,12,9,gold);r(39,23,2,9,'#966a45');r(34,27,12,2,'#966a45');
 }else if(kind==='veterans'){
  helmet(20,14,steel);helmet(59,14,steel);helmet(40,12,mint);
  line(33,27,40,31,3,gold);line(40,31,47,27,3,gold);
 }else{
  helmet(26,14,'#c7bd8e');helmet(53,14,steel);r(41,23,25,4,dark);r(43,23,22,2,mint);r(60,21,8,6,gold);
  r(17,20,13,8,red);r(11,22,20,3,gold);r(6,21,6,2,red);
 }
}

const $=id=>document.getElementById(id);
const countdown=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
export function renderBreachHud(g,visible,controls=s=>s){
 const b=g.state.breakthrough,strip=$('breach-strip'),action=$('breach-action');
 strip.hidden=!(b&&visible);action.hidden=true;
 if(!b)return;
 const team=Number(g.config.playerTeam),u=g.player,remaining=Math.max(0,Math.ceil(b.endAt-g.time));
 const role=team===1?'防守':team===0?'进攻':'观战';
 $('objective').textContent=b.overtime?'加时 · 等待引爆或拆除':role+'  /  '+lineName(b.line)+'　'+countdown(remaining);
 let caption='红色闪烁为已安放炸药的目标';
 if(team>=0&&visible&&!b.overtime){
  const incoming=g.vehicles.reduce((n,v)=>n+(v.team===team?v.cargo.length:0),0);
  const wait=Math.max(0,Math.ceil(b.nextSupply[team]-g.time));
  if(incoming)caption='增援车在途 · '+incoming+' 人';
  else if(!g.state.reserves[team])caption='后备耗尽 · 优先救援队友';
  else if(!breachSeats(g,team))caption='步兵编制已满 · 有空位再补员';
  else caption=wait?'下一次增援调度 · '+wait+' 秒':'等待增援车出发';
 }
 $('map-caption').textContent=caption;
 if(!visible)return;
 const goals=$('breach-goals'),regroup=Math.ceil(b.unlockAt-g.time);
 $('breach-status').textContent=regroup>0?'整备 '+regroup+' 秒':team===1?'拆弹 4 秒':team===0?'安放 3 秒':'爆破任务';
 $('breach-reserve').textContent='蓝方后备 '+g.state.reserves[0];
 const signature=b.active.map(p=>p.id+p.status+Math.ceil((p.fuseAt??0)-(p.fuseAt?g.time:0))).join('|');
 if(goals.dataset.phase!==signature){
  goals.dataset.phase=signature;
  goals.replaceChildren(...b.active.map(p=>{
   const chip=document.createElement('b');
   chip.className=p.status;chip.textContent=p.id+' '+(p.status==='destroyed'?'已摧毁':p.status==='armed'?Math.max(0,Math.ceil(p.fuseAt-g.time))+' 秒':p.name);
   return chip;
  }));
 }
 if(!u||u.kind!=='human'||u.hp<=0||u.state==='wounded'||u.mounted||u.parachute)return;
 const p=workableSite(g,u);
 if(!b.active.some(p=>p.status!=='destroyed'))return;
 $('movement-hint').textContent=controls('靠近目标按住 F '+(u.team?'拆弹':'安放炸药')+' · 长按 Q 下令');
 if(!p)return;
 action.hidden=false;
 const teammate=p.operator!=null&&p.operator!==u.id;
 const label=u.team?'拆除炸药':'安放炸药',total=u.team?R.DEFUSE:R.PLANT;
 action.firstElementChild.textContent=p.id+'  '+p.name;
 action.children[1].textContent=teammate?'掩护队友'+label:controls(p.operator===u.id?'保持按住 F':'按住 F')+'  '+label+'  '+Math.max(0,total-p.work).toFixed(1)+' 秒';
 action.style.setProperty('--work',Math.min(100,p.work/total*100)+'%');
}
