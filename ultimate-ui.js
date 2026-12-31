import {loadUltimateImages} from './ultimate-assets.js';
import {activeInfo,ownedUltimate,ultimateCommands,ULTIMATE_LABELS,ULTIMATE_PREP} from './ultimate-overlay.js';

const profile={
 rolling:['ROLLING THUNDER','全图轰炸','3 架 B-2 三角编队出动','每架 192 枚 · 共 576 枚','覆盖全图 · 无需选区','7 秒预警 · 持续 12 秒'],
 leviathan:['LEVIATHAN','部署战列舰','30,000 生命 · 可接管','两侧机炮与布莱德利主炮参数一致','10 秒后入场 · 同时限 1 台','补给站最多维修到 60%'],
 aegis:['AEGIS BASTION','布设护盾节点','挪威空军 C-130J「超级大力神」','3 座节点 · 半径各 750','节点不可摧毁 · 吸收量无上限','6 秒部署 · 持续 50 秒','每吸收 6000 伤害可反击一次'],
 swarm:['SKYNET SWARM','放飞蜂群','18 架四旋翼无人机','机腹机枪 · 自主索敌','分路巡猎 · 无需选区','5 秒入场 · 持续 45 秒'],
 tide:['THE BLACK TIDE','指定主攻路','120 人同时分散冲锋','主路 72 人 · 两翼各 24 人','不占常规名额','6 秒集结 · 前 15 秒冲锋速度再提高 20%'],
};
export const ultimateSummary={
 rolling:'3 架 B-2 三角编队出动，向全图投下 576 枚航弹。',
 leviathan:'可接管的重装平台，双联主炮与独立副炮协同开火。',
 aegis:'挪威空军 C-130J 空投三座护盾节点，吸收火力为电磁炮充能。',
 swarm:'18 架军用无人机自动追踪敌人，机腹机枪持续点射。',
 tide:'120 人分散冲锋，72 人主攻，两翼各 24 人牵制。'
};
const guide={
 rolling:['美军','按下全图轰炸，3 架 B-2 呈三角阵型同时出动，中路领机在前，两翼跟进。7 秒预警后，576 枚炸弹在 12 秒内扫过全图，敌方后方阵地也在覆盖范围内。友军不受伤害。可在画面设置中调节震屏强度。'],
 leviathan:['俄军','选择推进路线，点击接管双联主炮。两侧机炮自动索敌，每门均采用布莱德利主炮参数，车顶机枪独立索敌。侧后方防御较弱，遭集火时当心履带和炮塔被打坏。'],
 aegis:['欧洲联军','依次指定三处相邻位置，挪威空军 C-130J「超级大力神」空投的节点共用护盾。积攒充能后，在支援页或战术地图选择电磁反击并指定落点。50 秒内节点不会被摧毁，吸收伤害没有总量上限。敌人仍能进入盾内交战。'],
 swarm:['西太平洋阵线','一键放飞 18 架四旋翼无人机。每路 6 架分散飞入，自动搜索和追踪目标，转动机腹机枪射击。优先保护无人机免受机炮和机枪攻击，烟幕会干扰锁定。'],
 tide:['断旗','指定主攻路线。集结 6 秒后，120 名士兵拉开间距同时冲锋，主路 72 人，两翼各 24 人。全员独立于常规名额，仍需保护常规部队免遭全灭。'],
};
export function ultimateInstructions(t){
 const k=t.ultimateKind;
 const hint=t.orderId?'指定反击落点，节点射程 2600':
  k==='aegis'?'选择护盾节点 '+(t.fixedPoints.length+1)+' / 3 · 自动对齐相邻节点':
  k==='tide'?'点击主攻路线，120 人同时冲锋':'点击战列舰推进位置';
 return hint+' · 可点小地图 · 右键 / Esc 取消';
}
export function ultimatePreview(g,t,p,start,normalize){
 const type=t.ultimateKind;
 if(t.orderId){
  const {x,z}=normalize(g,t.team,type,p);
  return {...t,x,z,points:[{x,z}]};
 }
 const plan={x:p.x,z:p.z};
 if(type==='aegis'){
  // During placement all three potential nodes pass through the same snap rules as confirmation.
  const points=[...t.fixedPoints,plan];while(points.length<3)points.push(plan);
  plan.points=points;
 }
 const loc=normalize(g,t.team,type,plan);
 const out={...t,...loc};
 if(type==='aegis'){
  out.fixed=t.fixedPoints.length;
  out.points=loc.points.slice(0,out.fixed+1);
  Object.assign(out,out.points.at(-1));
 }
 return out;
}
export function confirmUltimate(g,t,view){
 if(t.ultimateKind==='aegis'&&!t.orderId){
  t.fixedPoints=view.points.map(({x,z})=>({x,z}));
  if(t.fixedPoints.length<3)return null;
 }
 const {x,z,points,area,dir}=view;
 return {x,z,...(points?{points}:{}),...(area?{area}:{}),...(dir?{dir}:{})};
}
const el=(tag,cls,text)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;if(text!==undefined)node.textContent=text;
 return node;
};
function drawHorde(c,art){
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 const flags=(x,y,h)=>{
  c.fillStyle='#201e1e';c.fillRect(x,y,5,h);
  c.fillStyle='#a63e2d';c.beginPath();c.moveTo(x+4,y+4);c.lineTo(x+87,y-4);c.lineTo(x+62,y+21);c.lineTo(x+84,y+40);c.lineTo(x+4,y+53);c.closePath();c.fill();
  c.save();c.translate(x+32,y+25);c.rotate(Math.PI/4);c.fillStyle='#fff0d8';c.fillRect(-13,-13,11,26);c.fillRect(2,-13,11,26);c.restore();
 };
 flags(76,18,132);flags(344,28,100);
 if(!art)return;
 for(let line=0;line<3;line++){
  const count=9-line*2,h=79+line*21;
  for(let i=0;i<count;i++){
   const img=[art.rifle,art.rocket,art.flame,art.heavy,art.rifle][(i+line*3)%5];
   if(!img)continue;
   const w=h*img.width/img.height,x=(i+.5)*480/count;
   c.save();c.globalAlpha=.69+line*.155;
   c.drawImage(img,x-w*.5,139-h+line*20+(i%2)*9,w,h);c.restore();
  }
 }
}
export async function paintUltimateCard(canvas,k,assets){
 if(k!=='tide')await loadUltimateImages();
 canvas.width=480;canvas.height=184;
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
 const glow=c.createRadialGradient(234,91,8,234,91,244);
 glow.addColorStop(0,'#53402b');glow.addColorStop(1,'#171d23');
 c.fillStyle=glow;c.fillRect(0,0,480,184);
 c.fillStyle='#d9b27213';
 for(let x=0;x<480;x+=24)c.fillRect(x,0,1,184);
 for(let y=0;y<184;y+=23)c.fillRect(0,y,480,1);
 c.fillStyle='#bd985c';for(let i=0;i<4;i++){
  const x=i%2?471:8,y=i>1?175:8;
  c.fillRect(x,y,i%2?-20:20,2);c.fillRect(x,y,2,i>1?-16:16);
 }
 c.save();
 if(k==='tide')drawHorde(c,assets?.bannerArt);
 else if(k==='leviathan'){
  const {drawLeviathanThumbnail}=await import('./ultimate-ground-art.js');drawLeviathanThumbnail(c,15,11,450,162);
 }else{
  const {drawUltimateAirThumbnail}=await import('./ultimate-air-art.js');drawUltimateAirThumbnail(c,k,14,9,452,166);
 }
 c.restore();
}
export function ultimateStats(g,kind,cooldown){
 return [...profile[kind].slice(2),'开局锁定 180 秒 · 冷却 '+cooldown+' 秒',g.coalition?'守塔每阵营 3 次':'装甲冲突不限次数','终极支援击杀不返还作战积分'];
}
export function updateUltimateCommands(box,g,u,selected,onSelect){
 const commands=ultimateCommands(g,u),info=activeInfo(g,u);
 const signature=[u?.id,info,selected,...commands.flatMap(c=>[c.label,c.disabled])].join('|');
 if(signature===box.dataset.binding)return;
 box.dataset.binding=signature;
 box.replaceChildren();box.hidden=!info;
 if(!info)return;
 box.append(el('strong','ultimate-info',info));
 for(const row of commands){
  const b=el('button','',row.label);
  b.type='button';b.dataset.ultimateCommand=row.group;
  b.setAttribute('aria-pressed',String(row.group===selected));
  b.disabled=row.disabled;b.onclick=()=>onSelect(u,row.group);
  box.append(b);
 }
}
export function styleUltimateCard(g,account,parts,def,blocked,onCommand){
 const {card,overview,button,status,actions,points,spent,team,owner}=parts,k=def.ultimateKind;
 const u=ownedUltimate(g,team,owner);
 card.dataset.ultimate=k;
 const head=el('div','ultimate-title','终极支援　 /　'+profile[k][0]);
 overview.prepend(head);
 const budget=el('div','ultimate-budget');
 const track=el('div','ultimate-track'),bar=el('i');
 bar.style.width=Math.min(100,100*points/Math.max(1,def.cost))+'%';
 if(g.training)budget.hidden=true;
 track.append(bar);
 budget.append(track,el('span','',Math.min(points,def.cost)+' / '+def.cost));
 overview.append(budget);
 button.textContent=spent?'本局次数已用尽':profile[k][1];
 if(blocked&&!spent){
  status.textContent=account.nukeLimit==null?blocked:'剩余 '+account.nukeRemaining+' / '+account.nukeLimit+' 次 · '+blocked;
  button.disabled=true;
 }
 if(u&&u.kind===k){
  const commands=el('div','ultimate-actions');updateUltimateCommands(commands,g,u,null,onCommand);
  actions.after(commands);
 }
}
export function showUltimateGuide(target,assets,controls){
 const list=el('section','ultimate-guide');
 list.append(el('p','',controls('装甲冲突与怪物守塔默认启用各阵营专属支援。部署时可改用经典核武或禁用。按 B 打开支援页，选择底部金色卡片。滚雷与蜂群单击即呼叫。其余支援可在小地图上指定落点，确认前按右键或 Esc 取消。')));
 for(const [kind,[faction,body]] of Object.entries(guide)){
  const item=el('article'),picture=el('canvas'),copy=el('div');
  picture.setAttribute('aria-hidden','true');paintUltimateCard(picture,kind,assets);
  copy.append(el('small','',faction+'　/　'+profile[kind][0]),el('b','',ULTIMATE_LABELS[kind]),el('p','',body));
  item.append(picture,copy);list.append(item);
 }
 target.append(list);
}
export function renderUltimateAlert(box,g,team,off){
 const calls=off?[]:(g.state.ultimates||[]).filter(u=>u.phase==='warning');
 if(!calls.length){if(!box.hidden){box.hidden=true;box.replaceChildren();}return;}
 box.hidden=false;
 const key=calls.map(u=>u.id).join('/');
 if(box.childElementCount!==calls.length||box.dataset.calls!==key||box.dataset.observer!==String(team)){
  box.dataset.calls=key;box.dataset.observer=team;
  box.replaceChildren(...calls.map(u=>{
   const ally=u.team===team,label=team===-1?(u.team?'橙队':'蓝队'):(ally?'我方':'敌方');
   const row=el('div','ultimate-alert');row.dataset.side=team<0?'all':ally?'ally':'enemy';
   row.append(el('b','',label+'  /  '+ULTIMATE_LABELS[u.kind]),el('strong'),el('i'));
   return row;
  }));
 }
 for(const [i,u] of calls.entries()){
  const row=box.children[i],span=row.querySelector('strong');
  const left=Math.max(0,u.remaining??(u.warning||ULTIMATE_PREP[u.kind]||1)-u.age);
  const secs=Math.ceil(left)+' 秒';
  if(span.textContent!==secs)span.textContent=secs;
  row.lastChild.style.transform='scaleX('+Math.min(1,left/Math.max(.1,u.warning||ULTIMATE_PREP[u.kind]||left+u.age))+')';
 }
}
