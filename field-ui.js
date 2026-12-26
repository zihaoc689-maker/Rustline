import {sceneOptions,SCENE_OPTIONS} from './scene-plan.js';
import {icon} from './deployment-ui.js';
import {UPGRADES,chooseGrowth,RARITIES} from './operations.js';
import {graphicsSettings} from './field-effects.js';
import {setupLightControls} from './light-preview.js';
const $=s=>document.querySelector(s);
const labels={
 scene:['场景质量','低','中','高'],
 effects:['特效质量','低','中','高','极高'],
 smoke:['烟雾密度','低','中','高'],
 marks:['战场痕迹','关闭','少量','正常','丰富'],
 weather:['天气特效','关闭','简化','完整'],
 fps:['帧率上限','30','60','90','120','不限制'],
};
import {journal} from './battle-archive.js';
export function setupGraphics(r,preferences,save){
 const state=r.graphics=graphicsSettings(preferences.graphics);
 const saveChanges=()=>{preferences.graphics={...state};r.detailDrop=0;$('#fps-meter').hidden=!state.meter;save();};
 for(const [key,[title,...names]]of Object.entries(labels)){
  const label=document.createElement('label'),select=document.createElement('select');select.id='quality-'+key;
  for(const [i,n]of names.entries())select.add(new Option(n,String(key==='fps'?Number(n)||0:i)));
  select.value=String(state[key]);select.onchange=()=>{state[key]=Number(select.value);saveChanges();};
  label.append(title,select);$('.quality-grid').append(label);
 }
 for(const [key,name] of Object.entries({shadows:'动态阴影',occlusion:'遮挡淡化',motion:'环境动画',adaptive:'自动调节特效',meter:'性能计数器'})){
  const label=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';box.id='quality-'+key;box.checked=state[key];box.onchange=()=>{state[key]=box.checked;saveChanges();};
  label.append(box,name);$('.switches').append(label);
 }
 const boxes=Object.keys(SCENE_OPTIONS).map(key=>[key,$('#scene-'+key)]);
 function worldState(options){
  preferences.scene=sceneOptions(options);
  for(const [key,el]of boxes)el.checked=preferences.scene[key];
  const count=boxes.filter(([,el])=>el.checked).length;
  $('#world-count').textContent=count+' / '+boxes.length+' 项开启';
 }
 worldState(preferences.scene);
 for(const [key,el]of boxes)el.onchange=()=>{worldState({...preferences.scene,[key]:el.checked});save();};
 $('#world-all').onclick=()=>{worldState(Object.fromEntries(boxes.map(([k])=>[k,true])));save();};
 $('#world-default').onclick=()=>{worldState(SCENE_OPTIONS);save();};
 const shake=$('#shake-quality');shake.value=String(state.shake);$('#shake-value').value=state.shake+'%';
 shake.oninput=()=>{state.shake=Number(shake.value);$('#shake-value').value=state.shake+'%';};
 shake.onchange=saveChanges;
 const preview=setupLightControls(r,()=>{preferences.graphics={...state};save();});
 $('#graphics-lights').onclick=()=>$('[data-pane="lights"]').click();
 for(const btn of document.querySelectorAll('[data-pane]'))btn.onclick=()=>{
  for(const b of document.querySelectorAll('[data-pane]')){
   b.setAttribute('aria-pressed',String(b===btn));$('#'+b.dataset.pane+'-pane').hidden=b!==btn;
  }
  if(btn.dataset.pane==='lights')preview();
 };
 $('[data-pane="sound"]').click();
 let frames=0,next=0,last=0,measure=0,headroom=0,behind=0;
 return function present(stamp,paused=false){
  const interval=state.fps?1000/state.fps:0,game=r.game;
  if(stamp<next-1.1&&next-stamp<=interval)return;
  next=next>stamp-interval&&next<=stamp+interval?next+interval:stamp+interval;
  if(!last||stamp-last>500){measure=stamp;frames=0;last=stamp;}
  const dt=Math.min(.1,(stamp-last)/1000);last=stamp;
  r.draw(dt);frames++;
  if(stamp-measure<950)return;
  const fps=Math.round(frames*1000/(stamp-measure));measure=stamp;frames=0;
  if(state.adaptive&&!paused){
   const target=Math.min(60,state.fps||60);
   behind=fps<target*.76?behind+1:0;headroom=fps>target*.92?headroom+1:0;
   if(behind>=2){r.detailDrop=Math.min(2,(r.detailDrop||0)+1);behind=0;}
   if(headroom>=5){r.detailDrop=Math.max(0,(r.detailDrop||0)-1);headroom=0;}
  }
  const meter=$('#fps-meter');
  meter.hidden=!state.meter;
  if(state.meter){
   const count=game.combatants().filter(u=>u.hp>0&&u.state!=='ride').length;
   meter.textContent=fps+' FPS　'+count+' 单位　'+(game.effects.length+game.fieldFX.puffs.length+game.missileSmoke.length)+' 粒子'+(r.detailDrop?'　自动 −'+r.detailDrop:'');
  }
 };
}
export function growthDialog(game,toast){
 const dialog=$('#growth-menu');
 dialog.addEventListener('cancel',e=>e.preventDefault());
 function take(key){
  if(!dialog.open||!chooseGrowth(game,key))return;
  journal(game,'growth',key);
  dialog.close();game.state.paused=false;toast('联军强化 · '+UPGRADES[key].name+' 已生效');
 }
 function open(){
  const state=game.state.growth;
  if(!state?.offer||dialog.open||game.winner!=null)return;
  game.state.paused=true;
  $('#level-number').textContent='COALITION  /  0'+(state.levels.length+1)+'  —  05';
  $('#owned-growth').textContent=state.levels.length?'已获强化　'+state.levels.map(k=>UPGRADES[k].name).join('  /  '):'每 3 分钟可选一次，共 5 次';
  const choices=$('#growth-choices');choices.replaceChildren();
  state.offer.forEach((key,i)=>{
   const u=UPGRADES[key],btn=document.createElement('button');btn.dataset.upgrade=key;btn.dataset.rarity=u.tier;
   const tier=document.createElement('small'),name=document.createElement('b'),note=document.createElement('span'),number=document.createElement('kbd');
   number.textContent=i+1;tier.textContent=RARITIES[u.tier];name.textContent=u.name;note.textContent=u.text;
   btn.append(tier,icon(u.icon),name,note,number);btn.onclick=()=>take(key);choices.append(btn);
  });
  dialog.showModal();
 }
 return {open,close(){if(dialog.open)dialog.close();},get active(){return dialog.open;},key(code){
  if(/^Digit[123]$/.test(code))take(game.state.growth.offer[+code.slice(-1)-1]);
 }};
}
