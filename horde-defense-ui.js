import {HORDE_FRONT_LABELS,hordeAssaultAt} from './monster-horde.js';
import {siegeStage} from './horde-waves.js';
import {predictedTowerDamage} from './horde-siege.js';
import {drawSiegeMap,siegeCallout} from './horde-siege-art.js';
import {TOWER_DEFENSE_RULES,monsterApproachFront} from './tactics.js';

const TOWER_GARRISON_RADIUS=700;
const DEFENSE_SAMPLE_INTERVAL=.25;
const frontSamples=new WeakMap();
const mapAnchors={east:[.92,.5,-1,0],north:[.65,.13,0,1],south:[.65,.87,0,-1]};
const active=unit=>unit.hp>0&&!['death','wounded','ride'].includes(unit.state)&&!unit.destroyed;

export function hordeDefenseOverview(game){
 const tower=game.state.signalTower;
 if(!tower)return null;
 const time=game.time,pressureRadius=TOWER_DEFENSE_RULES.PRESSURE_RADIUS;
 let sample=frontSamples.get(game);
 if(!sample||sample.tower!==tower||time<sample.time||time>=sample.time+DEFENSE_SAMPLE_INTERVAL){
  const counts={east:0,north:0,south:0};
  let infantry=0,armor=0;
  for(const unit of game.units){
   if(!active(unit))continue;
   const squareDistance=(unit.x-tower.x)**2+(unit.z-tower.z)**2;
   if(unit.kind==='monster'&&unit.team!==tower.team&&squareDistance<=pressureRadius**2){
    const front=monsterApproachFront(unit,tower);
    if(front)counts[front]++;
   }else if(unit.team===tower.team&&squareDistance<=TOWER_GARRISON_RADIUS**2){
    if(unit.kind==='human')infantry++;
    if(unit.kind==='tank')armor++;
   }
  }
  for(const vehicle of game.supports??[]){
   if(game.isDeployedArmor(vehicle)&&vehicle.team===tower.team&&active(vehicle)&&
    (vehicle.x-tower.x)**2+(vehicle.z-tower.z)**2<=TOWER_GARRISON_RADIUS**2)armor++;
  }
  sample={tower,time,counts,infantry,armor};
  frontSamples.set(game,sample);
 }
 const assault=tower.hp>0&&!tower.spawnClosed&&game.state.winner===null?hordeAssaultAt(time,tower.endsAt):null;
 const siege=tower.hp>0&&game.state.winner===null?game.state.horde?.siege:null;
 return {...sample,time,assault,stage:siegeStage(time),siege};
}

function frontLevel(count){
 return count>=20?'high':count>=8?'medium':count>0?'low':'clear';
}

function mapPressure(ctx,sample,width,height){
 const {counts,assault,time}=sample;
 ctx.save();
 for(const [front,count] of Object.entries(counts)){
  const alert=assault?.front===front;
  if(!count&&!alert)continue;
  const [u,v,dx,dy]=mapAnchors[front],x=width*u,y=height*v,size=alert?6:4;
  ctx.globalAlpha=alert&&assault.phase==='warning'?.65+.35*Math.abs(Math.cos(time*5)):1;
  ctx.fillStyle=alert?'#ffd48a':frontLevel(count)==='high'?'#ee866c':'#c88b68';
  ctx.strokeStyle='#261b1b';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(x+dx*size,y+dy*size);
  ctx.lineTo(x-dx*size+dy*size,y-dy*size-dx*size);
  ctx.lineTo(x-dx*size-dy*size,y-dy*size+dx*size);
  ctx.closePath();ctx.fill();ctx.stroke();
 }
 ctx.restore();
}

export function drawHordeDefense(game,ctx,width,height,boss,panel){
 const overview=hordeDefenseOverview(game);
 panel.hidden=!overview;
 if(!overview)return;
 const {counts,infantry,armor,assault,time,tower,stage,siege}=overview;
 const alert=siege?.alert;
 for(const [front,count] of Object.entries(counts)){
  const row=panel.querySelector(`[data-horde-front="${front}"]`);
  const level=assault?.front===front||alert?.front===front||siege?.casts.some(a=>a.front===front)?'alert':frontLevel(count);
  if(row.dataset.level!==level)row.dataset.level=level;
  if(row.lastElementChild.textContent!==String(count))row.lastElementChild.textContent=count;
 }
 const guards=panel.querySelector('#horde-garrison');
 const guardText=`塔周守军 ${infantry} 步兵 · ${armor} 装甲`;
 if(guards.textContent!==guardText)guards.textContent=guardText;
 const warning=panel.querySelector('#horde-forecast');
 let text='';
 if(alert){
  const eta=Math.max(0,Math.ceil(alert.at-time-1e-7));
  text=HORDE_FRONT_LABELS[alert.front]+'主攻 · '+(eta?eta+' 秒后接战':'已接战')+'\n'+siegeCallout(alert);
 }else if(assault){
  const prefix=`${HORDE_FRONT_LABELS[assault.front]} · ${assault.label}`;
  text=assault.phase==='active'?`${prefix}正在进攻`:`${prefix} · ${Math.ceil(assault.startsAt-time)} 秒后入场`;
 }else if(boss&&tower.hp>0){
  const range=Math.round(Math.hypot(boss.x-tower.x,boss.z-tower.z));
  text=`裂城巨兽距塔 ${range} 游戏单位`;
 }
 warning.hidden=!text;
 if(warning.textContent!==text)warning.textContent=text;
 const phase=panel.querySelector('#horde-stage');
 const phaseText='三路破围  /  '+stage.name;
 if(phase.textContent!==phaseText)phase.textContent=phaseText;
 const status=panel.querySelector('#horde-interrupts');
 const casts=siege?.casts??[],stones=siege?.stones??[];
 const rows=casts.map(c=>{
  const pct=Math.min(100,Math.floor(c.loss/c.threshold*100+1e-7)),left=Math.ceil((c.endsAt-time)*10)/10;
  return (c.boss?'巨兽':HORDE_FRONT_LABELS[c.front])+' '+Math.max(0,left).toFixed(1)+'s  塔 −'+predictedTowerDamage(game,c.damage)+'  打断 '+pct+'%';
 });
 if(stones.length)rows.push('落石在途  ·  塔 −'+stones.reduce((a,b)=>a+predictedTowerDamage(game,b.damage),0));
 const detail=rows.join('\n');
 if(status.textContent!==detail)status.textContent=detail;
 status.hidden=!detail;
 mapPressure(ctx,overview,width,height);
 drawSiegeMap(game,ctx,width,height,true);
}
