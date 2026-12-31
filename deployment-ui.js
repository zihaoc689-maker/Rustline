import {BREAKTHROUGH_MAPS} from './battlefields.js';
import {BANNER_SKILLS} from './banner-rules.js';
import {STEEL_FLOOD_RULES} from './tactical-support.js';
import {drawBreachPoster} from './breakthrough-art.js';
import {FACTIONS} from './factions.js';
import {renderPromotionGuide} from './veterancy-ui.js';
import {AIR_RECON} from './air-recon.js';
import {showUltimateGuide} from './ultimate-ui.js';
import {sample,WEATHER,ARMOR_PHASES} from './operations.js';
import {ROLES} from './squad-roles.js';
import {drawChartBase} from './tactical-map.js';

const $=s=>document.querySelector(s);
const lines={
 scope:'M3 12H0 M24 12H21 M12 3V0 M12 24V21 M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0 M9 12h6 M12 9v6',
 settings:'M2 6h5m5 0h10M7 3h5v6H7ZM2 17h12m5 0h3m-8-3v6h5v-6Z',
 book:'M12 6Q6 3 2 5v15q5-2 10 0q5-2 10 0V5q-5-2-10 1v14M6 9h2m8 0h2',
 flag:'M5 22V3h15l-3 5 3 5H5',
 forward:'m5 5 7 7-7 7m8-14 7 7-7 7',
 tank:'M4 20a3 3 0 1 1 0-6h15a3 3 0 1 1 0 6zM4 11h13l-3-5H7ZM16 8h7M5 16v2m6-2v2m6-2v2',
 tower:'M2 21h20M7 20l5-14 5 14M9 14h6M6 3q-5 4 0 9m12-9q5 4 0 9M9 5q-2 2 0 4m6-4q2 2 0 4',
 health:'M5 4h4l3 3 3-3h4l3 4v4L12 22 2 12V8ZM6 12h3l2-2 2 5 2-3h3',
 medic:'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z',
 armor:'M12 2 22 6v6l-4 6-6 4-6-4-4-6V6ZM7 10l5-3 5 3m-10 5 5-3 5 3',
 tool:'M13 4l4-2-1 5 2 1 4-1-1 4-4 3-4-1-8 9-3-3 9-9-1-3Z',
 people:'M7 12a4 4 0 1 1 .1 0M1 21v-3l3-3h6l3 3v3M15 4a4 4 0 1 1 0 8m0 3h4l3 3v3',
 coins:'M2 6l8-4 8 4-8 4ZM2 7v8l8 4 6-3V7M2 11l8 4 6-3M20 10v8l-7 4',
 repair:'M3 10l9-7 9 7v11H3ZM12 11v7M8 14.5h8',
 link:'M10 15l-2 3a4 4 0 0 1-6-6l6-6a4 4 0 0 1 6 0M14 9l2-3a4 4 0 0 1 6 6l-6 6a4 4 0 0 1-6 0m-2-2 8-8',
 shield:'M12 2 22 6v6l-4 6-6 4-6-4-4-6V6ZM12 7v9M8 12h8',
};
export function icon(key){
 const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
 node.setAttribute('viewBox','0 0 24 24');node.setAttribute('stroke','currentColor');node.setAttribute('aria-hidden','true');
 node.setAttribute('fill','none');node.setAttribute('stroke-width','2');node.setAttribute('stroke-linejoin','round');
 const path=document.createElementNS(node.namespaceURI,'path');
 path.setAttribute('d',lines[key]||lines.flag);node.append(path);return node;
}
const vehicles={
 US:['01','M1A2  艾布拉姆斯','abrams','a10'],Russia:['02','T-90M','t90m-render','su25'],
 Europe:['03','豹 2','leopard2-detailed','typhoon'],Pacific:['04','ZTZ100','ztz100-detailed',null],
 BrokenBanner:['05','T-62  铁棺','iron',null],
};
const pics=new Map();
function sprite(url){
 if(!pics.has(url)){
  const img=new Image();img.src='./assets/'+url+'.png';pics.set(url,img);
  img.onload=()=>{if($('#settings').open)drawPoster();};
 }
 return pics.get(url);
}
const loaded=pic=>pic.complete&&pic.naturalWidth>0;
const colors={
 clear:['#576b80','#f69356','#ffcb76','#fff3bc','#bc6257','#844752','#502f42','#282333','#171925'],
 dusk:['#493963','#d45754','#ffac59','#fff6a1','#9a4660','#69334f','#412338','#261a2c','#1c1826'],
 rain:['#20364b','#507498','#abbfc6','#ddeaf0','#556f82','#37576c','#273b51','#172a3b','#141d29'],
 night:['#0f172b','#1d3259','#436084','#cee6fc','#293d66','#203051','#141f40','#101931','#0b1320'],
 fog:['#526878','#b5b9b2','#ffe5bd','#fff7d5','#8f9390','#687984','#45535c','#2a3543','#1b2232'],
 sand:['#986250','#d88439','#ffbf65','#fff3a3','#b97146','#824b35','#582d2b','#35202a','#201824'],
 clouds:['#47566b','#7c8295','#ffbf93','#ffe4c4','#836274','#564868','#3f3046','#262337','#1a1a2a'],
};
let selection='US',condition='clear',infantryMode=false,posterAssets=null;
export function loadPosterAssets(assets){posterAssets=assets;drawPoster();}
function drawPoster(){
 const cv=$('#panorama'),c=cv.getContext('2d'),W=cv.width,H=cv.height,pal=colors[condition]??colors.clear;
 const rnd=i=>sample(7,i*71245),night=condition==='night';
 const ratio=cv.clientHeight?cv.clientWidth*H/(cv.clientHeight*W):1;
 const box=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
 c.imageSmoothingEnabled=false;
 const sky=c.createLinearGradient(0,0,0,367);sky.addColorStop(0,pal[0]);sky.addColorStop(.6,pal[1]);sky.addColorStop(1,pal[2]);box(0,0,W,H,sky);
 for(let i=0;i<128;i++){
  let x=rnd(i)*W,y=rnd(i+200)*246;
  if(night){box(x,y,1,1,'#ecf8ff90');continue;}
  const size=rnd(i+300)*72;
  box(x,y,size,1+rnd(i+400)*2,pal[1]+'38');
 }
 const sun=night?24:52;
 for(let i=-sun;i<=sun;i++){
  const length=Math.round(Math.sqrt(sun*sun-i*i)/ratio);
  if(i>11&&i%7===0)continue;
  box(462-length,212+i,length*2,1,pal[3]);
 }
 for(let i=0;i<32;i++){
  const x=rnd(11+i)*710-80,y=65+rnd(38+i)*204,l=17+rnd(95+i)*120;
  for(let j=0;j<9;j++)box(x+rnd(i*93+j)*l*.55,y-j*1.1,l*(1-j/11)*.62,2,pal[4]+(night?'36':'50'));
  box(x-4,y+1,l*1.1,1,pal[2]+'42');
 }
 // Terraced ridgelines, then the refinery and power line silhouettes.
 for(let i=0;i<3;i++)for(let x=0;x<W;x+=2){
  const y=272+27*i+15*Math.sin(x*.024+2.3*i)+14*Math.sin(x*.038+1.6*i)+3*Math.cos(.14*x)+rnd(x+49*i)*3;
  box(x,y,2,390-y,pal[4+i]);
 }
 function chimney(x,y,w,color){
  for(let i=0;i<38;i++){
   const r=Math.round(4+.27*i),X=x+3-i*1.85+(rnd(i+x)-.5)*15,Y=y-5-i*1.4-rnd(i+36)*7;
   for(let j=-r;j<r;j+=2){const dx=Math.round(Math.sqrt(r*r-j*j));box(X-dx,Y+j,2*dx,2,color+(i<19?'33':'1f'));}
  }
  box(x,y,w,369-y,color);box(x-1,y,w+2,3,color);box(x,y+6,w,4,pal[2]+'64');box(x,y+16,w,4,pal[2]+'64');
  box(x+w,y+3,1,359-y,pal[2]+'b0');
 }
 for(let i=0;i<55;i++){
  const x=i*12,y=270+rnd(500+i)*57;
  box(x,y,10+rnd(i)*23,110,pal[6]);box(x+4,y-5,4,5,pal[6]);
  for(let j=0;j<6;j++)box(x+2+j%3*3,y+6+Math.floor(j/3)*5,2,2,rnd(60+i+j)>.55?pal[2]+'95':'#1617224a');
 }
 for(const [x,y,w]of [[72,189,11],[98,210,9],[121,242,7],[342,245,7],[536,228,10],[550,206,9],[575,258,7]])chimney(x,y,w,pal[6]);
 function wire(x,y,X,Y,sag,fill,w=1){
  const n=Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y)));
  for(let i=0;i<n;i++){const t=i/n;box(x+(X-x)*t,y+(Y-y)*t+sag*4*t*(1-t),w,w,fill);}
 }
 function mast(x,y,h){
  const f=pal[7];
  for(let j=0;j<6;j++){
   const Y=y+j*h/6,X=3+j*2.15,D=h/6;
   for(const d of [-1,1]){
    wire(x+d*X,Y,x+d*(X+2),Y+D,0,f,2);wire(x+d*X,Y,x-d*(X+2),Y+D,0,f);
   }
   box(x-X,Y,2*X,2,f);if(j===1||j===2)box(x-21,Y-3,43,3,f);
  }
  box(x,y-5,2,2,'#ffc26c');
 }
 mast(25,154,180);mast(226,233,110);mast(590,177,154);
 for(const [x,y,X,Y]of [[43,184,206,249],[43,215,206,266],[609,201,663,166],[609,226,663,196]]){
  wire(x,y,X,Y,23,pal[6]);wire(x,y+4,X,Y+4,24,pal[6]);
 }
 const model=vehicles[selection],plane=!infantryMode&&selection!=='BrokenBanner'&&sprite(model[3]?'reference-aircraft/'+model[3]:'pacific-wz10');
 if(plane&&loaded(plane))for(const [x,y,w]of [[345,146,92],[424,121,60],[470,140,39]]){
  c.save();c.translate(x,y);c.scale(-1,1);c.rotate(.09);
  c.globalAlpha=.9;c.filter='brightness(0.3) sepia(0.35)';c.drawImage(plane,-w/2,-w*.19*ratio,w,w*plane.naturalHeight/plane.naturalWidth*ratio);c.restore();
 }
 for(let x=0;x<W;x+=3)box(x,360+rnd(x)*3,3,12,pal[7]);
 box(0,369,W,180,pal[7]);
 for(let i=0;i<740;i++){
  const y=rnd(i+4000)*134+371;
  box(rnd(i+1000)*W,y,1+rnd(i+15)*23,1+rnd(i+700)*2,i%5===0?pal[4]+'6a':pal[8]);
 }
 for(let i=0;i<7;i++)box(i*101,407+Math.round(Math.sin(i)*2),67,3,pal[2]+'66');
 if(infantryMode)drawBreachPoster(c,posterAssets,selection,$('#player-team').value==='1',ratio,pal,rnd);
 else{
 for(let i=0;i<36;i++)box(72+i*13,388-Math.sin(Math.PI*i/36)*7,22,4+rnd(i+32)*7,'#10121bc0');
 const banner=selection==='BrokenBanner';
 const tank=sprite((banner?'banner/':'reference-vehicles/')+model[2]);
 if(loaded(tank)){
  const width=Math.min(selection==='US'?617:580,Math.round(330*tank.naturalWidth/tank.naturalHeight/ratio)),height=width*tank.naturalHeight/tank.naturalWidth*ratio;
  c.drawImage(tank,Math.round((W-width)/2)+(selection==='US'?-7:0),Math.round(392-height*(selection==='US'?.94:selection==='Pacific'?.91:banner?.935:.88)),width,Math.round(height));
 }
 }
 for(let i=0;i<150;i++){
  const x=rnd(i+64)*W,y=427+rnd(i+79)*41;
  box(x,y,2+rnd(i)*15,1+rnd(i+159)*9,pal[8]);
  if(i%6===0)box(x,y-1,6,1,pal[4]+'7d');
 }
 if(condition==='rain')for(let i=0;i<680;i++)wire(rnd(i)*W,rnd(i+600)*H,rnd(i)*W-3,rnd(i+600)*H+7,0,'#ceeeff44');
}
export function showDeployment(map,mode,faction,mud=false){
 infantryMode=mode==='Breakthrough';
 selection=vehicles[faction]?faction:'US';
 condition=$('#weather').value;
 for(const button of document.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
 const model=vehicles[selection];
 $('#unit-index').textContent=model[0];$('#unit-title').textContent=FACTIONS[selection].label+'  /  '+(infantryMode?($('#player-team').value==='1'?'防守分队':'突击分队'):model[1]);
 $('#unit-blurb').textContent=FACTIONS[selection].description;
 $('#map-index').textContent='MAP  '+String(map.id).padStart(2,'0')+'   /   '+map.label;
 $('#map-size').textContent=map.width+' × '+map.depth;
 const effect=WEATHER[condition]?.note??'开局随机选择一种天气';
 const brief={10:'争夺工业维修厂',11:'控制北桥中继点',12:'争夺采矿运输站'}[map.id]??(mode==='Monster'?'守卫中央信号塔':map.layout.title);
 $('#deployment-note').textContent=brief+'　·　'+effect;
 $('#deploy-map').title=map.layout.description;
 for(const field of [$('#left-faction'),$('#right-faction')])field.title=FACTIONS[field.value].description;
 const spectator=mode!=='Monster'&&$('#player-team').value==='-1';
 $('#weapon').disabled=spectator;
 if(spectator){$('#unit-title').textContent='自由观战';$('#unit-blurb').textContent='用 WASD 平移视野，随时点击单位接管。';}
 drawChartBase($('#deploy-map'),map,true,null,mud);
 if(mud&&map.id>6)$('#deployment-note').textContent+='　·　棕色泥地减速';
 drawPoster();
}

// A read-only planning board. Browsing a different theatre must not change
// the next deployment (or the game currently paused behind the manual).
function breachGuideMap(box){
 const panel=document.createElement('section'),caption=document.createElement('header');
 const label=document.createElement('b'),list=document.createElement('select');
 const chart=document.createElement('canvas'),route=document.createElement('p');
 panel.className='breach-guide';
 label.textContent='防线图解';
 list.setAttribute('aria-label','查看突破战地图');
 for(const map of BREAKTHROUGH_MAPS)list.add(new Option(map.name+'  ·  '+map.layout.title,map.id));
 const current=Number($('#map').value);
 list.value=String(BREAKTHROUGH_MAPS.some(m=>m.id===current)?current:1);
 chart.width=720;chart.height=166;
 chart.setAttribute('role','img');
 const show=()=>{
  const map=BREAKTHROUGH_MAPS.find(m=>m.id===Number(list.value));
  drawChartBase(chart,map,true);
  chart.setAttribute('aria-label',map.name+'，从左至右依次是 A 线双目标、B 线双目标与指挥中心 C');
  route.textContent=map.layout.description;
 };
 list.onchange=show;caption.append(label,list);panel.append(caption,chart,route);
 box.append(panel);show();
}
function bannerGuide(box){
 const section=document.createElement('section');section.className='banner-guide';
 const intro=document.createElement('p');
 intro.textContent='断旗  /  BROKEN BANNER　　普通步兵生命 −10%，站立移速 +10%。利用速度从侧翼靠近，在敌人分散时突入。';
 section.append(intro);
 const units=[
  ['rifle','补丁','普通步兵','207 生命，擅长快速换线。'],
  ['heavy','铁砧','重甲机枪手','1000 生命，正面持续压制。'],
  ['rocket','长矛','重甲火箭筒手','以 RPG 支援反装甲作战。'],
  ['flame','余烬','重甲喷火兵','近距离喷火，封锁窄路。'],
  ['pk','三号哨','固定 PK 机枪手','靠近己方机枪按 F 操作。'],
  ['convoy','篷布运输车','增援车','从后方运送补充兵员。'],
 ];
 const grid=document.createElement('section');grid.className='banner-roster';
 for(const [image,name,role,desc] of units){
  const tile=document.createElement('article'),img=document.createElement('img'),title=document.createElement('b'),line=document.createElement('p');
  img.src='./assets/banner/'+image+'.png';img.alt=role;title.textContent=name+' · '+role;line.textContent=desc;
  tile.append(img,title,line);grid.append(tile);
 }
 section.append(grid);
 const usage=document.createElement('p');usage.textContent='按 B 选择支援。装甲冲突可同时部署 4 辆铁棺、5 辆鬣狗。怪物守塔断旗一路可部署 2 辆铁棺、3 辆鬣狗，无废铁洪流。突破战双方可部署 2 辆鬣狗，攻方突破 A 线后可部署 2 辆铁棺。';
 section.append(usage);
 for(const [kind,name] of [['missile','runner'],['armor','hyena'],['tank','iron'],['a10','truck'],['incendiary','mist'],['steelFlood',null]]){
  const skill=BANNER_SKILLS[kind],row=document.createElement('article'),art=document.createElement('figure'),desc=document.createElement('div');
  const title=document.createElement('b'),body=document.createElement('p');
  if(name){
   const img=document.createElement('img');img.alt=skill.label;img.src='./assets/banner/'+name+'.png';art.append(img);
  }else{
   art.className='banner-convoy';
   for(const v of ['iron','hyena']){
    const line=document.createElement('div');
    for(let i=0;i<(v==='iron'?3:5);i++){const img=document.createElement('img');img.src='./assets/banner/'+v+'.png';img.alt='';line.append(img);}
    art.append(line);
   }
  }
  const price=skill.cost??STEEL_FLOOD_RULES.COST;
  title.textContent=skill.label+'　·　'+price+' 分';
  body.textContent=skill.description;desc.append(title,body);row.append(art,desc);section.append(row);
 }
 box.append(section);
}

export function setupGuide(controls=s=>s){
 const text={
  basics:[
   ['WASD / 方向键','平面移动，C 或 Ctrl 蹲伏。滚轮缩放，按住鼠标右键拖动视野。'],
   ['Shift / Z','移动时按住 Shift 冲刺，按住 Z 卧倒。开火会打断冲刺。负伤跛行时无法冲刺。'],
   ['受压时','近弹和爆炸会让瞄准变难。持续受压时移动变慢，友军会寻找掩体，重度受压会卧倒。避开火力可以恢复。'],
   ['鼠标 / 左键','指向目标，按下开火。点击友军切换接管，补给或训练场中可以试用不同装备。'],
   ['R / 空格 / G','换弹、近战、投掷手雷。H 使用医疗包，E 救援倒地队友。'],
   ['F 互动','依靠掩体、操作机枪、补给换装。突破战进入任务圈后按住 F 安放或拆除炸药。'],
   ['短按 Tab','交还控制权并观战。WASD 移动视野，点击己方可接管单位返回。'],
   ['Esc / P / M','Esc 或 P 打开暂停菜单，调整音量、画面与性能。M 返回部署界面。'],
  ],
  orders:[
   ['长按 Q','移向命令后松开，移回中心取消。数字 1 至 7 也能选择。冲锋、撤退、跟随立即执行。'],
   ['坚守 / 转移','松开 Q 后点击目标地点。坚守会在周围分散，转移会引导队友换到指定位置。'],
   ['集火 / 救援','集火需点击可见敌人。救援需指定伤员附近的位置，由携带医疗包的机动步兵响应。'],
   ['长按 Tab','打开实时地图。右键指定选兵中心，左键下达区域指令。点击小地图可保持展开。'],
   ['响应范围','区域命令默认选择自身周围 720 单位内的机动队友，一般持续 18 秒。选定编队后可以跨区下令。固定守军留守。'],
   ['L 战地后勤','满 5 分钟开放。可提前设置后勤预留和自主呼叫。后勤与支援共用余额，后勤预留默认 5,000 分，只限制后勤 AI。'],
   ['B 战术支援','支援预留默认 0 分，只限制支援 AI。手动呼叫两类服务都能使用预留积分。选区时右键或 Esc 取消。'],
  ],
  group:[
   ['框选','在战场按住 Ctrl 用左键拖框，或直接在战术地图上拖框。可按兵种筛选。按住 Shift 追加选择。'],
   ['编队 1 至 5','选好队友后按 Ctrl + 数字保存。按数字重新选择，连按两次定位。按 0 清空选择，恢复区域指挥。'],
   ['连续下令','打开战术地图，选择下方命令。按住 Shift 下令将任务排到队尾，最多追加 8 条。普通下令替换队列。'],
   ['压制 / 护卫','火力压制要点击目标区域。护卫要点击友军，被护卫单位移动时，队员会跟随。'],
   ['掩护撤退 / 分散','撤退时一半先撤，另一半留守约 3 秒后跟上。分散让队伍拉开距离。'],
   ['禁止开火 / 返回维修','禁止开火时保持阵地。返回维修仅限装甲单位，前往补给点维修，任务最长 55 秒。'],
   ['支援策略','在战术支援中选择自动调用偏好。自定义可调整优先级和触发条件。每个模式、阵营分别保存。'],
  ],
  armor:[
   ['识别故障','接管装甲后查看左下方车体图。遭受直击时，命中部位可能损坏。每次新故障后有 3 秒保护，同时最多两处。'],
   ['行走机构 / 发动机','行走机构受损减速 38%，严重时停驶 2 秒。发动机故障时起步加速度减半。'],
   ['炮塔 / 主武器','炮塔受损后转速降低 45%。主武器射速降低 32%，严重时 2 秒内无法射击。'],
   ['观瞄 / 主动防御','观瞄故障会缩短索敌距离并加大散布。ZTZ100 主动防御受损后继续装填，修好后恢复拦截。'],
   ['弹药舱','弹药舱受损时，载具被击毁后可能发生二次爆炸。留意被毁坦克飞出的炮塔。'],
   ['抢修部件','脱离伤害 3 秒后开始排除故障，通常需要 16 秒。附近工兵加速至 4 倍，补给点为 8 倍。'],
  ],
  records:[
   ['本地档案','正式战局每 30 秒自动保存，暂停时也会保存。指挥中心可续玩最近一场未完战局。新战局保存后覆盖旧档。'],
   ['结算报告','查看兵力、积分、单位排行和支援明细。时间线中的事件可以直接跳转至回放。'],
   ['观看回放','保留最近一场已结束的对局。空格暂停或继续，左右方向键前后跳转 10 秒，下方可调倍速或拖动进度。'],
   ['移动镜头','回放中用 WASD 自由移动，点击单位跟随。按 F8 隐藏界面，再按一次还原。Esc 退出回放。'],
   ['生涯与勋章','结算时按指挥阵营统计战绩。训练、纯观战与观看回放不计入生涯。勋章不提供战斗加成。'],
   ['规则和键位','部署时可调步兵上限、增援频率、支援费用和天气变化频率。指挥中心可改键，同一键位会自动互换。'],
  ],
  tower:[
   ['战前部署','分别选择上、中、下路阵营及亲自指挥的防线。可以跨阵营治疗和维修，接管、编队与积分按阵营区分。'],
   ['保护信号塔','挡住三路来袭的怪物，关注塔边沙袋和入口警报。优先处置威胁信号塔的投石与冲撞。'],
   ['成长','出现成长选项时，结合当前兵力和塔防压力选择。工兵、医疗兵与装甲协同可降低损耗。'],
   ['终局','坚持 15 分钟后迎击裂城巨兽。保护信号塔，消灭首领和剩余怪物才能获胜。'],
  ],
  roles:Object.values(ROLES).map(r=>[r.name+' · '+r.share+'%',r.detail]).concat([['晋升贡献','救治、修理、补弹、通信和助攻都能积累经验。只有实际完成的工作才会计入。'],['增援分配','以上为非重甲增援兵的分配概率。同类范围增益不叠加，三方联军可以互相协助。']]),
  terrain:[
   ['图例','部署图、战术地图和小地图共用相同地形。实心块为固定障碍，斜纹为深坑，浅色虚线指示道路走向。'],
   ['建筑与掩体','屋顶遮住已发现的单位时会在局部淡化，墙体仍能挡弹。沙袋破损后会漏沙，木箱默认可以被击毁。'],
   ['损毁与通行','建筑倒塌默认开启。厂房、货架、闸室等按面积计算耐久，基础值为 25,200。坍塌后通路开放，战术图同步更新。'],
   ['临时掩体','在弹坑、废墟或残骸旁蹲下或卧倒可减轻枪弹和爆炸伤害。卧倒效果更强。树木、路灯和电杆也会被摧毁。'],
   ['地表与气象','可选泥地减速、动态天气和昼夜交替。夜晚与雾、沙尘同时出现时，以更短的视距为准。室内雨水从天花板缺口滴落。'],
   ['守塔警报','各入口在下一波接近时亮起警灯。信号塔每损失四分之一耐久就熄灭一段灯带，守塔期间工业区灯光随时间变化。'],
   ['设置','在部署页点击设置，或在对局内按 Esc。环境音量、场景质量、动画与遮挡处理即时生效，互动规则从下一局生效。'],
  ],
  breakthrough:[
   ['突破战 · 蓝方进攻','默认每方开局 24 人，上限 36 人，重甲兵最多 4 人。蓝方有 150 名后备，先后攻破 A、B 两道防线，每道线的两个目标顺序自由。最后炸毁指挥中心获胜。'],
   ['安放与拆除','步兵或重甲兵进入金色任务圈，按住 F 安放 3 秒，20 秒后引爆。橙方按住 F 拆除 4 秒。离开、松键、倒地或换人都会中断。炮击无法破坏任务设施。'],
   ['推进与加时','开局 8 分钟。每攻破一道双目标防线，蓝方获得 50 名后备和 2 分钟，15 秒整备后开放新目标。橙方后备无限，每次转移获得 300 分。时间耗尽或后备耗尽且蓝方无可作战步兵时，等待已安放的炸药结算。'],
   ['步兵战术支援','B 呼叫烟幕、医疗、迫击炮、老兵、无人机、空降和重火力小组。开局满 3 分钟后双方各限 1 辆战车。蓝方攻破 A 线后另可呼叫 1 辆坦克。断旗已解锁的两类载具各多 1 个名额。人员支援占用编制和后备。'],
   ['补给与防守','每 5 秒蓝方获得 35 分，橙方获得 14 分。指挥中心会补入守军并开放守方战车支援，仍需积分和空位。'],
   ['精锐步兵','突破战的普通步兵和重甲兵晋升门槛降低 20%。倒地可等待 25 秒，救援获得 8 经验，安放获得 12 经验，拆弹获得 16 经验。'],
  ],
  battles:[
   ['装甲冲突','步兵独占设施 6 秒夺取控制权，有敌人在场时暂停收益。维修厂修复附近装甲，中继点开放北路前置卸载，运输站每 10 秒提供 20 积分。'],
   ['前线封锁','装甲冲突中，如果至少 24 人且不少于 75% 的机动步兵留在最前排沙袋以内，对方在中场和更前方的兵力又领先至少 6 人，持续 8 秒会预警，累计 18 秒后形成封锁。只统计已落地、生命值不低于 45% 的作战步兵，固定守军、乘员和倒地伤员不计。'],
   ['如何突围','被封锁一方击倒、击杀的积分减半，占住中场的一方每 5 秒获得 50 分。按住 Q 选择冲锋，带主力越过沙袋，或夺回中场优势。条件中断 3 秒即解除，已有积分、补员和维修不受影响。'],
   ['战斗阶段',ARMOR_PHASES.slice(1).map(p=>p.at/60+' 分钟 '+p.hint).join('，')+'。每阶段的临时加成独立计算。'],
   ['怪物守塔 · 三路破围','联军从三个方向守住信号塔。非首领怪每分钟增加 6% 基础生命。每 3 分钟从 3 项强化中任选 1 项。15 分钟后停止补怪，消灭裂城巨兽和全部余敌即可取胜。'],
   ['预警与缺口','地图提前 10 秒标记主攻方向。条纹重甲怪每次蓄力 1.2 秒，两击可破坏一段沙袋。疾袭者冲过缺口后抵塔首击造成 900 伤害。第 12 分钟起留意两路冲锋。'],
   ['打断投石','首轮攻城在第 90 秒抵达。泰坦举石 3 秒，集中打掉其最大生命的 30% 可保住 6,500 点塔血。裂城巨兽进射程和半血后各举石一次，在 4 秒内打掉最大生命的 5% 可挡下 12,000 伤害。击杀、击飞或失能也能打断。'],
   ['天气与视野','大雨使地面燃烧缩短 20%。沙尘、雾、夜间视距依次为 1250、950、1100。敌军离开共享视野时逐渐隐去，无法再点选。'],
   ['空中侦察','友方战机与武直飞过时，航线两侧各 '+AIR_RECON.radius+' 单位及实际打击区域会出现绿色标记。视野保留 '+AIR_RECON.hold+' 秒。按住 Tab 观察敌军动向，侦察不改变武器射程和敌后空袭限制。'],
   ['光效与痕迹','夜晚、黄昏、雾、沙尘和大雨中车辆自动亮灯。火光与曳光不增加视距。降低特效和痕迹密度可改善大规模作战时的流畅度。'],
  ],
 };
 const guide=$('#guide-menu');
 new ResizeObserver(()=>{if($('#settings').open)drawPoster();}).observe($('#panorama'));
 for(const el of document.querySelectorAll('[data-icon]'))el.replaceChildren(icon(el.dataset.icon));
 for(const btn of document.querySelectorAll('[data-guide]'))btn.onclick=()=>{
  const key=btn.dataset.guide,box=$('#guide-text');box.replaceChildren();
  for(const b of document.querySelectorAll('[data-guide]'))b.setAttribute('aria-pressed',String(b===btn));
  guide.scrollTop=0;
  if(key==='breakthrough')breachGuideMap(box);
  if(key==='ranks'){renderPromotionGuide(box);return;}
  if(key==='banner'){bannerGuide(box);return;}
  if(key==='ultimate'){showUltimateGuide(box,posterAssets,controls);return;}
  for(const [name,body]of text[key]){
   const item=document.createElement('div'),head=document.createElement('b'),line=document.createElement('p');
   const format=['basics','orders','records'].includes(key)||key==='breakthrough'&&body.includes('按住 F')?controls:s=>s;
   head.textContent=format(name);line.textContent=format(body);item.append(head,line);box.append(item);
  }
  box.scrollTop=0;
 };
 $('[data-guide="basics"]').click();guide.querySelector('[data-close]').onclick=()=>guide.close();
 $('#field-manual').onclick=$('#open-guide').onclick=()=>{
  $('[data-guide][aria-pressed="true"]')?.click();
  guide.showModal();
 };
}
