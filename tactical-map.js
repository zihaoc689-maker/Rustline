import {mistVisionStatus} from './banner-rules.js';
import {drawSiegeMap} from './horde-siege-art.js';
import {atmosphere} from './scene-state.js';
import {chartSurface} from './scene-chart.js';
import {ORDER_LABELS,POINT_ORDERS,COMMAND_RADIUS,canCommandUnit} from './field-support.js';
import {drawBreachChart} from './breakthrough-art.js';
import {drawReconMap,hasRecon} from './air-recon.js';
import {detectable,sightOpacity} from './field-art.js';
import {WEATHER,UPGRADES,ARMOR_PHASES} from './operations.js';
import {canalRelayStatus} from './canal-relay.js';
import {MISSILE_RULES} from './missile-support.js';
import {PACIFIC_SUPPORT_RULES} from './pacific-support.js';
import {RAFALE_RULES} from './incendiary-support.js';
import {factionSupportDefinition} from './faction-support.js';
import {SUPPORTS} from './tactical-support.js';

const $=s=>document.querySelector(s);
const blue='#69d4eb',red='#ffa375',gold='#ffd677';
const living=u=>u.hp>0&&!['ride','death'].includes(u.state);
export function drawChartBase(canvas,map,preview=false,game=null,mud=false){chartSurface(canvas,map,game,preview,false,mud);}
const names={us:['艾布拉姆斯','布莱德利'],ru:['T-90M','BMPT'],eu:['豹 2','CV90'],wp:['ZTZ100','ZBL']};
export function mapFront(g,o){
 if(!g.coalition)return Math.min(2,Math.max(0,Math.floor(3*o.z/g.depth)));
 const t=g.state.signalTower,dz=o.z-t.z;
 return Math.abs(dz)>Math.max(0,o.x-t.x)?(dz<0?0:2):1;
}
export function tacticalSummary(g){
 const lanes=Array.from({length:3},()=>[0,0]),armor=[],units=[],team=g.config.playerTeam;
 for(const u of g.combatants()){
  if(!living(u)||!detectable(g,u))continue;
  const vehicle=u.kind==='tank'||u.persistentArmor;
  units.push(u);
  if(u.state!=='wounded')lanes[mapFront(g,u)][u.team]++;
  if(vehicle&&(team<0||u.team===team))armor.push(u);
 }
 return {lanes,armor,units};
}
// Use the same footprints and faction names as the call-in interface.
export function activeSupports(game){
 const areas=[],labels=[],unique=new Set();
 const label=(team,name)=>{
  const key=team+'-'+name;
  if(!unique.has(key)){labels.push({team,name});unique.add(key);}
 };
 const ring=(team,p,radius)=>areas.push({team,x:p.x,z:p.z,radius});
 for(const a of game.supports){
  if(a.persistentArmor||a.vehicleKind==='bradley')continue;
  if(a.kind==='banner-mist'){
   if(a.phase!=='fading'){areas.push(a);label(a.team,'毒雾轰击');}
   continue;
  }
  if(a.kind==='pacific-smoke'){
   for(const shell of a.shells)if(!shell.landed)ring(a.team,shell.point,PACIFIC_SUPPORT_RULES.SMOKE_RADIUS);
   label(a.team,'双线烟幕');continue;
  }
  if(!Object.hasOwn(SUPPORTS,a.kind))continue;
  const def=factionSupportDefinition(game,a.team,a.kind,SUPPORTS[a.kind],a.ownerFaction);
  label(a.team,def.label);
  if(a.width>0&&a.depth>0)areas.push(a);
  else if(a.kind==='missile')ring(a.team,a,MISSILE_RULES.BLAST_RADIUS);
  else if(a.attackPattern==='rafale-guided')ring(a.team,a,RAFALE_RULES.SEARCH_RADIUS);
  else if(a.kind==='incendiary')for(const p of a.areas??[])if(!p.impacted)ring(a.team,p,p.radius);
 }
 for(const zone of game.incendiaryZones??[])if(zone.life>0){
  ring(zone.team,zone,zone.radius);label(zone.team,'地面燃烧');
 }
 for(const p of game.abramsSmokeZones)if(game.time<p.endsAt){
  ring(p.team,p,p.radius);label(p.team,p.kind==='pacific-smoke'?'双线烟幕':'撤离烟幕');
 }
 for(const truck of game.vehicles)if(truck.flankRoute&&truck.state!=='leaving'){
  ring(truck.team,truck.flankRoute.at(-1),100);label(truck.team,'侧翼投送');
 }
 for(const a of game.state.support.pending){
  ring(a.team,a,96);label(a.team,'坦克入场');
 }
 for(const u of game.combatants()){
  if(!living(u)||!detectable(game,u))continue;
  if(u.allOutAttackUntil>game.time)label(u.team,'全军强攻');
  if(u.forcefield?.hp>0)label(u.team,'力场护盾');
  if(u.steelFlood&&!u.deploymentComplete)label(u.team,u.supportFaction==='bb'?'废铁洪流':'钢铁洪流');
  if(u.bannerTruck)label(u.team,'死亡快车');
  if(u.supportRole==='runner')label(u.team,'亡命冲锋');
 }
 const n=game.state.nuclearStrike;
 if(n?.phase==='armed')label(n.team,'战术核弹 '+Math.ceil(n.remaining)+' 秒');
 return {areas,labels};
}
function describeOperation(g){
 const s=g.state,where=s.facility??s.canalRelay,levels=s.growth?.levels;
 if(where){
  const stage=ARMOR_PHASES[s.armorStage];
  return [stage.name+' · '+stage.hint,canalRelayStatus(where),where.hint??'控制后北路车队可在前方卸载'].join('\n');
 }
 if(levels)return ['信号塔 '+Math.ceil(s.signalTower.hp/s.signalTower.maxHp*100)+'% · 强化 '+levels.length+'/5',levels.length?levels.map(k=>UPGRADES[k].name).join('、'):'每 3 分钟选择一项联军强化'].join('\n');
 return '战线按上、中、下三路统计可见兵力。\n移动到己方补给点可以整备。';
}
export function tacticalMap(game,issue){
 const dialog=$('#war-map'),canvas=$('#map-board'),ctx=canvas.getContext('2d'),base=document.createElement('canvas');
 base.width=canvas.width;base.height=canvas.height;
 let chartRevision=-1,origin=null,kind=null,next=0,feedback='',lastRoster='',lastBars='',lastNote='',lastSupports=null;
 const W=canvas.width,H=canvas.height,X=x=>x*W/game.width,Z=z=>z*H/game.depth;
 const setHint=()=>{
  $('#map-hint').textContent=feedback||(!canCommandUnit(game.player)?'观战中，接管友军后可下达区域指令':(origin?'已设选兵区域':'默认选择自身周围友军')+' · 右键重新选兵，左键'+(kind==='focus'?'选择敌方目标':'指定地点'));
  for(const btn of $('#map-orders').children){
   btn.disabled=!canCommandUnit(game.player);
   btn.setAttribute('aria-pressed',String(btn.dataset.command===kind));
  }
 };
 function select(value){kind=value;feedback='';setHint();}
 for(const order of POINT_ORDERS){
  const btn=document.createElement('button');btn.dataset.command=order;btn.textContent=ORDER_LABELS[order];btn.onclick=()=>select(order);$('#map-orders').append(btn);
 }
 const reset=document.createElement('button');reset.textContent='重置选兵';reset.onclick=()=>{origin=null;select(kind);};$('#map-orders').append(reset);
 function circle(p,r,fill,stroke){
  ctx.beginPath();ctx.ellipse(X(p.x),Z(p.z),X(r),Z(r),0,0,Math.PI*2);
  ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.stroke();
 }
 function draw(stamp=0){
  if(!dialog.open||stamp&&stamp<next)return;
  next=stamp+115;
  const location=$('#strategic-location'),label=game.map.label+'  /  '+atmosphere(game);
  if(location.textContent!==label)location.textContent=label;
  const sightStatus=$('#tac-status'),sightNote=mistVisionStatus(game.player,game.time)||(hasRecon(game)?'空中侦察 · 绿色区域共享视野':Number.isFinite(game.sightLimit)?'共享视野 · 仅显示已发现的目标':'实时态势 · 战斗持续进行');
  if(sightStatus.textContent!==sightNote)sightStatus.textContent=sightNote;
  const {lanes,units,armor}=tacticalSummary(game),s=game.state;
  if(s.breakthrough||chartRevision!==game.scene?.revision){drawChartBase(base,game.map,false,game);chartRevision=game.scene?.revision;}
  ctx.drawImage(base,0,0);
  drawReconMap(ctx,game,W,H);
  ctx.lineWidth=2;
  for(let i=0;i<3;i++){
   if(!lanes[i][0]||!lanes[i][1])continue;
   const front=units.filter(a=>mapFront(game,a)===i),left=front.filter(u=>u.team===0),right=front.filter(u=>u.team===1);
   if(game.coalition){
    const tower=s.signalTower;
    const near=right.reduce((a,b)=>Math.hypot(a.x-tower.x,a.z-tower.z)<Math.hypot(b.x-tower.x,b.z-tower.z)?a:b);
    circle(near,260,'#ff90402b','#f9865066');
   }else{
    const edge=Math.max(...left.map(u=>u.x)),enemy=Math.min(...right.map(u=>u.x));
    if(enemy-edge<950)circle({x:(edge+enemy)/2,z:(i+.5)*game.depth/3},350,'#ff90402b','#f9865066');
   }
  }
  const {areas,labels}=activeSupports(game);
  ctx.setLineDash([7,4]);
  for(const a of areas){
   const col=a.team===0?blue:red;
   if(a.width){
    const x=X(a.x-a.width/2),y=Z(a.z-a.depth/2);
    ctx.fillStyle=col+'23';ctx.strokeStyle=col;ctx.fillRect(x,y,X(a.width),Z(a.depth));ctx.strokeRect(x,y,X(a.width),Z(a.depth));
   }else circle(a,a.radius,col+'26',col);
  }
  ctx.setLineDash([]);
  const summary=labels.map(item=>'<span class="op-team-'+item.team+'">'+item.name+'</span>').join('');
  if(lastSupports!==summary){
   const active=$('#support-map-live');
   active.innerHTML=lastSupports=summary;active.hidden=!summary;
  }
  for(const p of game.supplyStations){
   const x=X(p.x),y=Z(p.z);ctx.fillStyle=p.team===0?blue:red;ctx.fillRect(x-9,y-3,18,6);ctx.fillRect(x-3,y-9,6,18);
  }
  const site=s.canalRelay??s.facility??s.signalTower;
  if(site){
   circle(site,site.radius||160,gold+'28',gold);ctx.save();ctx.translate(X(site.x),Z(site.z));ctx.rotate(.7854);ctx.fillStyle=gold;ctx.fillRect(-8,-8,16,16);ctx.restore();
  }
  if(canCommandUnit(game.player)){
   ctx.setLineDash([7,5]);circle(origin||game.player,COMMAND_RADIUS,'#a3efcf13','#aae5cf');ctx.setLineDash([]);
  }
  ctx.save();
  for(const unit of game.combatants()){
   if(!living(unit))continue;
   const alpha=sightOpacity(game,unit);if(alpha<=0)continue;
   ctx.globalAlpha=alpha;
   const x=X(unit.x),y=Z(unit.z),v=unit.kind==='tank'||unit.persistentArmor;
   ctx.fillStyle=unit===game.player?gold:(unit.team===0?blue:red);ctx.strokeStyle='#14212a';
   if(v){ctx.fillRect(x-8,y-5,16,10);ctx.strokeRect(x-8,y-5,16,10);ctx.fillStyle='#79e7a8';ctx.fillRect(x-9,y-10,18*unit.hp/unit.maxHp,3);}
   else if(unit.state==='wounded'){ctx.fillRect(x-5,y-1,10,2);ctx.fillRect(x-1,y-5,2,10);}
   else{ctx.beginPath();ctx.arc(x,y,unit.id===s.horde?.bossId?11:unit===game.player?7:4,0,2*Math.PI);ctx.fill();ctx.stroke();}
  }
  ctx.restore();
  if(s.signalTower)drawSiegeMap(game,ctx,W,H);
  if(s.breakthrough)drawBreachChart(ctx,game.map,game,W,H);
  const order=game.fieldSupport.lastOrder;
  if(order?.point&&order.count&&order.time>game.time-18)circle(units.find(v=>v.id===order.point.targetId)||order.point,90,gold+'4f',gold);
  const laneLabels=['上路',game.coalition?'东侧':'中路','下路'];
  const html=lanes.map(([a,b],i)=>{
   const balance=a===b?'均势':a>b?'蓝优':game.coalition?'怪优':'橙优';
   return '<div class="lane"><span>'+laneLabels[i]+'</span><b>'+a+'</b><i><em style="width:'+(a+b?100*a/(a+b):50)+'%"></em></i><strong>'+b+'</strong><span class="balance" style="color:'+(a===b?'#b2c3ce':a>b?blue:red)+'">'+(a+b?balance:'空线')+'</span></div>';
  }).join('');
  if(html!==lastBars){$('#lane-bars').innerHTML=lastBars=html;}
  const roster=armor.map(u=>{
   const name=names[u.supportFaction]?.[u.kind==='tank'?0:1]??(u.kind==='tank'?'坦克':'战车');
   return '<div><b style="color:'+(u.team===0?blue:red)+'">'+name+'</b><span>'+(u.repairing||u.fieldRepairing||u.workshopUntil>game.time||u.mendingUntil>game.time?'维修中':u.repairRoute?.phase==='withdraw'?'撤回中':laneLabels[mapFront(game,u)])+'</span><strong>'+Math.ceil(u.hp*100/u.maxHp)+'%</strong></div>';
  }).join('')||'<small>暂无装甲单位</small>';
  if(lastRoster!==roster){$('#armor-roster').innerHTML=lastRoster=roster;$('#armor-total').textContent=armor.length;}
  const note=describeOperation(game);if(note!==lastNote)$('#objective-note').textContent=lastNote=note;
  setHint();
 }
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onpointerdown=e=>{
  if(!canCommandUnit(game.player))return;
  const rect=canvas.getBoundingClientRect(),point={x:(e.clientX-rect.left)/rect.width*game.width,z:(e.clientY-rect.top)/rect.height*game.depth};
  if(e.button===2){origin=point;feedback='已选择圈内友军 · 左键下达「'+ORDER_LABELS[kind]+'」';}
  else if(e.button===0)feedback=issue(kind,{...point,source:origin});
  draw();
 };
 function close(){if(dialog.open)dialog.close();}
 function open(){
  if(dialog.open)return;
  origin=null;select('hold');
  dialog.showModal();chartRevision=-1;draw();
 }
 $('#close-tactics').onclick=close;
 return {open,close,draw,get active(){return dialog.open;}};
}
