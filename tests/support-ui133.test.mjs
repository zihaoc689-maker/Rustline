import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {population} from '../match-options.js';
import {STRATEGIES,reserveFor,supportPolicy} from '../support-plan.js';
import {journal} from '../battle-archive.js';
import {Game} from '../engine.js';
import {breachCatalog,breachTargetError,breachBlock,INFANTRY_SUPPORT} from '../breakthrough-support.js';
import {infantrySummary} from '../breakthrough-ui.js';
import {BANNER,bannerMist,bannerWall} from '../banner-rules.js';
import {ARMOR_CONFLICT_RULES,BREACH_RULES,allowsTacticalSupport} from '../game-modes.js';
import {ABRAMS_PENETRATOR_RULES,TANK_TARGET_DAMAGE,BULLET_SPEEDS,BURNING_ARMOR_SPREAD_MULTIPLIER} from '../ballistics.js';
import {WEAPONS} from '../arsenal.js';
import {SUPPORTS,SUPPORT_POINT_VALUES,SUPPORT_KILL_POINT_VALUES,STEEL_FLOOD_RULES,MISSILE_RULES,BRADLEY_RULES,BRADLEY_MISSILE_RULES,NUCLEAR_RULES,INCENDIARY_RULES,airstrikeTargetRearClear,normalizeIncendiaryTarget,setAutomaticSupport,supportAccount,supportCooldownSeconds,tankSupportLimit,tankSupportCount,tankSupportCallSize,armorVehiclesPerCall,armorSupportLimit,armorSupportCount,armorSupportCallSize,heavySupportLimit,heavySupportCount} from '../tactical-support.js';
import {AIRSTRIKE_REAR_NOTICE,airstrikeForwardPoint} from '../fortifications.js';
import {A10_RULES,SU25_RULES,airstrikeTargetRules,normalizeAirstrikeTarget} from '../air-support.js';
import {TYPHOON_RULES} from '../typhoon-cluster.js';
import {BANNER_VULNERABILITY_LABEL} from '../banner-rules.js';
import {PACIFIC_FIELD_REPAIR_DELAY} from '../tank-support.js';
import {PACIFIC_SUPPORT_RULES} from '../pacific-support.js';
import {WZ10_RULES,WZ10_PATTERN,normalizeWz10Target} from '../wz10-support.js';
import {RAFALE_RULES,THERMOBARIC_RULES} from '../incendiary-support.js';
import {TANK_RULES,PACIFIC_TANK_RULES,tankStationRepairRadius} from '../tank-support.js';
import {BATTLE_RULES,COALITION_ARMOR_ROUTE} from '../battle-rules.js';
import {updateNuclearStrike} from '../nuclear-support.js';
import {lightGain} from '../light-settings.js';
import {nuclearFlashAlpha} from '../nuclear-art.js';
import {SU25_PATTERN,factionSupportDefinition,supportFaction,VEHICLE_PASSIVE_RULES} from '../faction-support.js';
import {FACTIONS} from '../factions.js';
import {ultimateTarget,ultimateBlockReason,commandUltimate} from '../ultimates.js';
import {ultimateById,ULTIMATE_LABELS} from '../ultimate-overlay.js';
import {ultimatePreview,ultimateInstructions,ultimateStats,ultimateSummary,styleUltimateCard,confirmUltimate} from '../ultimate-ui.js';

const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const section=(begin,end)=>source.slice(source.indexOf(begin),source.indexOf(end,source.indexOf(begin)));
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.hidden=true;this.text='';if(tag==='details')this.open=false;}
 get textContent(){return this.text+this.children.map(child=>child.textContent).join('');}
 set textContent(value){this.text=String(value);this.children=[];}
 append(...items){this.children.push(...items);}
 prepend(...items){this.children.unshift(...items);}
 replaceChildren(...items){this.children=items;}
 setAttribute(name,value){this[name]=value;}
}
function descendant(node,selector){
 const isClass=selector.startsWith('.');
 for(const child of node.children){
  if(isClass?child.className===selector.slice(1):child.tagName===selector)return child;
  const found=descendant(child,selector);
  if(found)return found;
 }
}
function scene(points,leftFaction='US',config={}){
 const game=new Game({mode:'Battle',ultimateMode:'classic',playerTeam:0,seed:133,leftFaction,...config}),nodes=new Map(),calls=[],messages=[],events=[];
 game.state.support.points[supportAccount(game,0).slot]=points;game.state.paused=true;
 const original=game.requestSupport.bind(game);game.requestSupport=(...args)=>{calls.push(args);return original(...args);};
 const context={game,population,reserveFor,supportPolicy,refreshLogisticsReserve(){},BREACH_RULES,controlsFor:text=>text,STRATEGIES,journal,office:{remember(){}},BANNER,bannerMist,bannerWall,breachCatalog,breachTargetError,breachBlock,INFANTRY_SUPPORT,infantrySummary,lightGain,config:{...game.config},savePreferences(){context.saved=JSON.parse(JSON.stringify(context.config));},ARMOR_CONFLICT_RULES,allowsTacticalSupport,armorVehiclesPerCall,armorSupportLimit,armorSupportCount,armorSupportCallSize,SUPPORTS,SUPPORT_POINT_VALUES,SUPPORT_KILL_POINT_VALUES,STEEL_FLOOD_RULES,ABRAMS_PENETRATOR_RULES,TANK_TARGET_DAMAGE,BULLET_SPEEDS,WEAPONS,FACTIONS,MISSILE_RULES,BRADLEY_RULES,BRADLEY_MISSILE_RULES,NUCLEAR_RULES,INCENDIARY_RULES,normalizeIncendiaryTarget,A10_RULES,TYPHOON_RULES,RAFALE_RULES,THERMOBARIC_RULES,TANK_RULES,tankStationRepairRadius,nuclearFlashAlpha,heavySupportLimit,tankSupportLimit,tankSupportCount,tankSupportCallSize,supportCooldownSeconds,setAutomaticSupport,supportAccount,factionSupportDefinition,supportFaction,VEHICLE_PASSIVE_RULES,COALITION_ARMOR_ROUTE,
  BATTLE_RULES,heavySupportCount,supportTeam:()=>0,supportTarget:null,supportSelection:null,renderer:{supportTarget:null},lastSupportPoints:0,
  coalitionFaction:()=>game.coalition?game.config.playerFaction:undefined,label:item=>item?.label||item?.name||'',
  document:{createElement:tag=>new Element(tag)},$:selector=>{if(!nodes.has(selector))nodes.set(selector,new Element('div'));return nodes.get(selector);},supportIcon:()=>{},
  modalOpen:true,closeSupport(restore){context.modalOpen=false;context.closeRestore=restore;},cancelSupport(){context.modalOpen=false;context.supportTarget=null;context.renderer.supportTarget=null;game.state.paused=false;},
  handleBattleEvents(items){events.push(...items);},toast(message){messages.push(message);},hasResult:()=>game.state.winner!==null,hud(){context.hudCalls=(context.hudCalls||0)+1;},
 };
 Object.assign(context,{BANNER_VULNERABILITY_LABEL,PACIFIC_FIELD_REPAIR_DELAY,PACIFIC_SUPPORT_RULES,WZ10_RULES,ultimateTarget,ultimateBlockReason,commandUltimate,ultimateById,ULTIMATE_LABELS,
  ultimatePreview,ultimateInstructions,ultimateStats,ultimateSummary,styleUltimateCard,confirmUltimate,paintUltimateCard(){},
  normalizeAirstrikeTarget,airstrikeTargetRules,SU25_PATTERN,SU25_RULES,WZ10_PATTERN,normalizeWz10Target,
  BURNING_ARMOR_SPREAD_MULTIPLIER,PACIFIC_TANK_RULES,airstrikeTargetRearClear,AIRSTRIKE_REAR_NOTICE});
 vm.createContext(context);vm.runInContext(section('function supportCardSummary(','\nfunction openSupport(){')+'\n'+section('function refreshReserveHints(){','function bindReserve(')+'\n'+section('function chooseSupport(kind){',"\n$('#support-open').onclick")+'\n'+section('function drawNuclearUI(){','\nlet hudElapsed')+'\n'+section('function battleClock(','\nfunction hud(){'),context);
 return {game,context,nodes,calls,messages,events};
}
test('3.20 · each faction uses its own enabled call and cost, not the legacy blast or its copy',()=>{
 const original=globalThis.document;
 try{
  for(const [faction,kind] of Object.entries({US:'rolling',Russia:'leviathan',Europe:'aegis',Pacific:'swarm',BrokenBanner:'tide'})){
   const {context,game:g,nodes}=scene(4000,faction,{mode:'ArmorConflict',ultimateMode:'faction',supportPrice:.75});
   globalThis.document=context.document;
   const card=()=>{context.drawSupport();return nodes.get('#support-cards').children.find(c=>c.dataset.kind==='nuke');};
   let section=card();assert.equal(section.dataset.ultimate,kind);
   assert.equal(descendant(section,'button').disabled,true);assert.equal(descendant(section,'b').textContent,'3750 分');
   assert.equal(descendant(section,'h3').textContent,ULTIMATE_LABELS[kind]);assert.match(section.textContent,/180 秒/);
   assert.doesNotMatch(section.textContent,/战术核弹|固定爆点|启动核弹/);
   g.state.support.readyAt[0].nuke=0;section=card();
   assert.equal(descendant(section,'button').disabled,false);descendant(section,'button').onclick();
   if(kind==='rolling'||kind==='swarm'){
    assert.equal(context.renderer.supportTarget,null);
    assert.equal(g.state.ultimates.length,1);
   }else{
   assert.equal(context.renderer.supportTarget.ultimateKind,kind);
   assert.equal(g.state.support.points[0],4000);assert.equal(g.state.ultimates.length,0);
   if(kind==='aegis'){
    for(const z of [500,1300]){
     context.renderer.supportTarget=ultimatePreview(g,context.supportTarget,{x:3400,z},null,ultimateTarget);
     context.confirmSupportTarget();
     assert.equal(g.state.support.points[0],4000);assert.equal(g.state.ultimates.length,0);
    }
    context.renderer.supportTarget=ultimatePreview(g,context.supportTarget,{x:3400,z:2100},null,ultimateTarget);
   }
   context.confirmSupportTarget();
   }
   assert.equal(g.state.ultimates[0].kind,kind);assert.equal(g.state.nuclearStrike,null);
   assert.equal(g.state.support.points[0],250);
   assert.equal(g.state.support.nukeRemaining,undefined);assert.doesNotMatch(section.textContent,/每方 2 次|剩余 \d+ \/ 2 次/);assert.equal(context.renderer.supportTarget,null);
   assert.equal(descendant(card(),'button').disabled,true);
  }
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original;}
});
test('3.20 · disabled ultimates do not appear on the desk, and cannot be triggered from a stale button',()=>{
 for(const mode of ['Monster','ArmorConflict','Breakthrough']){
  const {context,nodes,calls}=scene(5600,'US',{mode,ultimateMode:'off'});
  context.drawSupport();
  assert.equal(nodes.get('#support-cards').children.some(c=>c.dataset.kind==='nuke'),false);
  context.chooseSupport('nuke');assert.equal(calls.length,0);assert.equal(context.supportTarget,null);
 }
});
test('all six cards render and the nuclear card gates the exact 5000-point countdown action',()=>{
 const s=scene(4999);s.context.drawSupport();const cards=s.nodes.get('#support-cards').children;
 assert.match(s.nodes.get('#support-feedback').textContent,/重甲兵 0 \/ 4。增援车有 20%/);
 assert.equal(cards.length,6);assert.deepEqual(cards.map(c=>c.dataset.kind),Object.keys(SUPPORTS).filter(kind=>allowsTacticalSupport('Battle',kind)));
 const armor=cards.find(c=>c.dataset.kind==='armor');
 assert.match(descendant(armor,'small').textContent,/主炮单发伤害 175–225/);
 assert.doesNotMatch(armor.textContent,/机枪/);
 let nuke=cards.find(c=>c.dataset.kind==='nuke');assert.equal(descendant(nuke,'button').disabled,true);
 assert.equal(descendant(nuke,'h3').textContent,'战术核弹');assert.equal(descendant(nuke,'b').textContent,'5000 分');
 const description=descendant(nuke,'p').textContent;
 assert.match(description,/10 秒倒计时/);
 assert.match(description,/击倒离爆点最远的一名敌兵/);
 assert.match(descendant(nuke,'small').textContent,/后续增援照常/);
 s.game.state.support.points[0]=5000;s.context.drawSupport();nuke=s.nodes.get('#support-cards').children.find(c=>c.dataset.kind==='nuke');
 const button=descendant(nuke,'button');assert.equal(button.disabled,false);assert.equal(button.textContent,'启动核弹 · 10 秒引爆');
});

test('Monster counts each faction’s nuclear charges in the card and disables exhausted calls',()=>{
 const {game,context,nodes}=scene(20000,'US',{mode:'Monster',playerFaction:'US'});
 const card=()=>nodes.get('#support-cards').children.find(item=>item.dataset.kind==='nuke');
 const status=()=>descendant(card(),'.support-status').textContent;
 context.drawSupport();
 assert.match(status(),/剩余 3 \/ 3 次/);
 assert.match(descendant(card(),'small').textContent,/信号塔受威胁时才会自主呼叫/);
 assert.equal(descendant(card(),'button').disabled,false);
 for(let remaining=2;remaining>=0;remaining--){
  assert.ok(game.requestSupport(0,'nuke').ok);
  context.drawSupport();
  assert.match(status(),new RegExp('剩余 '+remaining+' \\/ 3 次 · 核弹倒计时'));
  game.state.paused=false;
  game.state.time+=10;
  updateNuclearStrike(game,10);
  game.state.paused=true;
 }
 context.drawSupport();
 assert.match(status(),/剩余 0 \/ 3 次 · 本局次数已用尽/);
 assert.equal(descendant(card(),'button').textContent,'核弹次数已用尽');
 assert.equal(descendant(card(),'button').disabled,true);
 assert.equal(descendant(card(),'input').disabled,true);
 assert.equal(supportAccount(game,0,'Russia').nukeRemaining,3);
});

test('Armor Conflict shows the available size of the next tank purchase and counts both pending tanks',()=>{
 const {game,context,nodes}=scene(500,'US',{mode:'ArmorConflict'});
 const card=()=>nodes.get('#support-cards').children.find(item=>item.dataset.kind==='tank');
 const status=()=>descendant(card(),'.support-status').textContent;
 context.drawSupport();
 assert.match(descendant(card(),'.support-card-summary').textContent,/每次最多 2 辆/);
 assert.match(descendant(card(),'small').textContent,/补给维修半径 540/);
 assert.match(status(),/坦克 2 \/ 3 · 可呼叫 1 辆/);
 game.killUnit(game.units.find(unit=>unit.team===0&&unit.kind==='tank'));
 context.drawSupport();
 assert.match(status(),/坦克 1 \/ 3 · 可呼叫 2 辆/);
 assert.equal(game.requestSupport(0,'tank',{x:game.width/2,z:game.depth/2}).supportCount,2);
 context.drawSupport();
 assert.match(status(),/已满 3 \/ 3 · 待入场 2/);
 assert.equal(descendant(card(),'button').disabled,true);
});

test('Armor Conflict shows remaining IFV capacity and disables a purchase at four including entering vehicles',()=>{
 const {game,context,nodes}=scene(800,'US',{mode:'ArmorConflict'});
 const card=()=>nodes.get('#support-cards').children.find(item=>item.dataset.kind==='armor');
 const status=()=>descendant(card(),'.support-status').textContent;
 const point={x:game.width/2,z:game.depth/2};
 context.drawSupport();
 assert.match(status(),/战车 0 \/ 4 · 可呼叫 2 辆/);
 assert.match(descendant(card(),'small').textContent,/低于 30% 生命值时由 AI 倒车/);
 for(let i=0;i<2;i++){
  assert.equal(game.requestSupport(0,'armor',point).supportCount,2);
  game.state.time+=supportCooldownSeconds(game,'armor',0);
 }
 context.drawSupport();
 assert.match(status(),/已满 4 \/ 4/);
 assert.equal(descendant(card(),'button').disabled,true);
 Object.assign(game.supports.find(v=>v.kind==='armor'),{hp:0,destroyed:true});
 context.drawSupport();
 assert.match(status(),/战车 3 \/ 4 · 可呼叫 1 辆/);
 assert.equal(descendant(card(),'button').disabled,false);
});

test('signal tower HUD shows the game clock, integrity, sweep and destruction without leaking into other modes',()=>{
 const {context,nodes}=scene(100);
 const tower={hp:100000,maxHp:100000,endsAt:900,spawnClosed:false};
 context.drawSignalStatus(tower,.5);
 assert.equal(nodes.get('#signal-integrity').hidden,false);
 assert.equal(nodes.get('#objective').textContent,'坚守 15:00');
 assert.equal(nodes.get('#tower-hp').textContent,'100000 / 100000');
 assert.equal(nodes.get('#tower-integrity-track')['aria-valuenow'],100000);
 Object.assign(tower,{hp:20000,lastHitAt:761.5});
 context.drawSignalStatus(tower,761.6);
 assert.equal(nodes.get('#signal-integrity').dataset.level,'critical');
 assert.equal(nodes.get('#signal-integrity').dataset.hit,'true');
 assert.equal(nodes.get('#tower-integrity-fill').style.width,'20%');
 assert.equal(nodes.get('#objective').textContent,'坚守 02:19');
 tower.spawnClosed=true;
 context.drawSignalStatus(tower,900);
 assert.equal(nodes.get('#objective').textContent,'清剿剩余怪物');
 assert.equal(nodes.get('#signal-integrity').dataset.hit,'false');
 tower.hp=0;
 context.drawSignalStatus(tower,906);
 assert.equal(nodes.get('#tower-integrity-fill').style.width,'0%');
 assert.equal(nodes.get('#objective').textContent,'信号塔失守');
 context.drawSignalStatus(null,0);
 assert.equal(nodes.get('#signal-integrity').hidden,true);
});

test('Steel Flood card deploys five tanks with one click and all three normal slots occupied',()=>{
 const {cost,cooldown}=SUPPORTS.steelFlood;
 const {game,context,nodes,calls,events}=scene(500,'Europe',{mode:'ArmorConflict'});
 const point={x:game.width*.66,z:game.depth/2};
 assert.equal(game.requestSupport(0,'tank',point).ok,true);
 const card=kind=>nodes.get('#support-cards').children.find(item=>item.dataset.kind===kind);
 const button=()=>descendant(card('steelFlood'),'button');
 game.state.support.points[0]=cost;
 context.drawSupport();
 assert.equal(button().disabled,true);
 assert.equal(descendant(card('steelFlood'),'.support-status').textContent,'冷却 150 秒');
 game.state.time=STEEL_FLOOD_RULES.OPENING_COOLDOWN_SECONDS;
 game.state.support.points[0]=cost-1;
 context.drawSupport();
 assert.equal(descendant(card('tank'),'button').disabled,true);
 assert.equal(button().disabled,true);
 assert.match(descendant(card('steelFlood'),'.support-status').textContent,/还差 1 积分/);
 assert.equal(descendant(card('steelFlood'),'h3').textContent,'钢铁洪流');
 assert.match(descendant(card('steelFlood'),'.support-card-summary').textContent,/5 辆豹 2 主战坦克立即入场，分路推进至地图中央/);
 assert.equal(descendant(card('steelFlood'),'b').textContent,`${cost} 分`);
 assert.match(descendant(card('steelFlood'),'small').textContent,/无视坦克数量上限/);
 const detail=descendant(card('steelFlood'),'small').textContent;
 assert.ok(detail.includes('抵达中央后自由机动')&&detail.includes('开局冷却 150 秒')&&detail.includes('AI 在冷却结束后优先攒够 1500 积分')&&detail.includes(`冷却 ${cooldown} 秒`));
 game.state.support.points[0]=cost;
 context.drawSupport();
 assert.equal(button().disabled,false);
 assert.equal(button().textContent,'呼叫钢铁洪流');
 const toggle=descendant(card('steelFlood'),'input');
 assert.equal(toggle.checked,true);assert.equal(toggle.disabled,false);
 toggle.checked=false;toggle.onchange();assert.equal(game.state.support.autoEnabled[0].steelFlood,false);
 button().onclick();
 assert.equal(calls.length,2);
 assert.deepEqual(calls[1],[0,'steelFlood']);
 assert.equal(game.state.support.points[0],0);
 assert.equal(tankSupportCount(game,0),3);
 const deployed=game.units.filter(u=>u.team===0&&u.steelFlood);
 assert.equal(deployed.length,5);
 assert.ok(deployed.every(tank=>tank.deployTarget.x===game.width/2));
 assert.equal(game.state.support.pending.length,1,'only the earlier regular tank waits to deploy');
 assert.ok(events.some(e=>e.type==='supportCalled'&&e.kind==='steelFlood'&&e.supportCount===5));
 assert.equal(context.modalOpen,false);
 assert.equal(game.state.paused,false);
 assert.equal(context.supportTarget,null);
 assert.equal(context.renderer.supportTarget,null);
 assert.equal(nodes.has('#support-target-instructions'),false);
 context.drawSupport();
 assert.equal(button().disabled,true);
 assert.equal(descendant(card('steelFlood'),'.support-status').textContent,`冷却 ${cooldown} 秒`);
});

test('all support toggles start checked and save the exceptions without spending points',()=>{
 const s=scene(0),toggles=()=>s.nodes.get('#support-cards').children.map(card=>descendant(card,'input'));
 s.context.drawSupport();assert.deepEqual(toggles().map(toggle=>toggle.dataset.autoSupport),Object.keys(SUPPORTS).filter(kind=>allowsTacticalSupport('Battle',kind)));assert.ok(toggles().every(toggle=>toggle.type==='checkbox'&&toggle.checked));
 const missile=toggles()[0];missile.checked=false;missile.onchange();assert.equal(s.game.state.support.autoEnabled[0].missile,false);
 assert.equal(s.context.saved.automaticSupport.missile,false);
 assert.equal(s.calls.length,0);assert.equal(s.game.state.support.spent[0],0);assert.equal(s.game.state.paused,true);assert.equal(s.context.modalOpen,true);
 s.game.restart(s.context.saved);s.context.drawSupport();assert.equal(toggles()[0].checked,false);assert.ok(toggles().slice(1).every(toggle=>toggle.checked));
 const redrawn=toggles()[0];redrawn.checked=true;redrawn.onchange();assert.equal(s.game.state.support.autoEnabled[0].missile,true);
 assert.equal(s.context.saved.automaticSupport.missile,true);
});
test('a funded nuclear card pays once, closes the menu, resumes battle and displays10 without killing or flashing',()=>{
 const s=scene(5000);s.context.chooseSupport('nuke');assert.equal(s.calls.length,1);assert.deepEqual(s.calls[0],[0,'nuke']);
 assert.equal(s.game.state.support.spent[0],5000);assert.equal(s.game.state.winner,null);assert.equal(s.game.state.paused,false);assert.equal(s.context.modalOpen,false);assert.equal(s.context.supportTarget,null);assert.equal(s.context.renderer.supportTarget,null);assert.equal(s.context.hudCalls,undefined);
 assert.ok(s.events.some(e=>e.type==='nuclearArmed'));assert.ok(!s.events.some(e=>e.type==='explosion'&&e.kind==='nuke'));assert.ok(s.game.units.some(u=>u.team===1&&u.hp>0));assert.equal(s.nodes.get('#nuclear-countdown').hidden,false);assert.equal(s.nodes.get('#nuclear-countdown-seconds').textContent,'10');assert.equal(s.nodes.get('#nuclear-flash').hidden,true);
 const spent=s.game.state.support.spent[0];assert.equal(s.game.requestSupport(0,'nuke').ok,false);assert.equal(s.game.state.support.spent[0],spent);
});
test('a pending strike disables the nuclear card for both teams even with enough funds',()=>{
 const s=scene(15000);s.context.chooseSupport('nuke');s.context.drawSupport();const button=descendant(s.nodes.get('#support-cards').children.find(c=>c.dataset.kind==='nuke'),'button');assert.equal(button.disabled,true);assert.equal(button.textContent,'核弹已进入倒计时');
 s.game.state.support.points[1]=5000;assert.equal(s.game.requestSupport(1,'nuke').ok,false);assert.equal(s.game.state.support.spent[1],0);
});

test('Monster support UI draws the selected ally wallet and charges it rather than the neighboring ally',()=>{
 const {game,context,nodes,calls}=scene(300,'US',{mode:'Monster',playerFaction:'Europe'});
 game.state.support.points[0]=900;
 context.drawSupport();
 assert.equal(nodes.get('#support-title').textContent,'欧洲联军 · 战术支援');
 assert.equal(nodes.get('#support-balance').textContent,'300');
 assert.equal(nodes.get('#support-reward-note').textContent,'击杀怪物 10 分');
 context.chooseSupport('incendiary');
 assert.equal(context.supportTarget.ownerFaction,'Europe');
 assert.equal(context.supportTarget.attackPattern,'rafale-guided');
 Object.assign(context.renderer.supportTarget,{x:3900,z:1800});
 context.confirmSupportTarget();
 assert.equal(calls.length,1);
 assert.equal(calls[0][3],'Europe');
 assert.deepEqual(game.state.support.points,[900,0,0]);
 assert.equal(game.supports[0].ownerFaction,'Europe');
});

test('the support cards show the mode cooldown and count a queued tank against its faction limit',()=>{
 const modes=[
  ['Battle',25,55,90,/已满 1 \/ 1 · 待入场 1/],
  ['ArmorConflict',25,35,60,/已满 3 \/ 3 · 待入场 1/],
  ['Monster',15,45,80,/已满 1 \/ 1 · 待入场 1/],
 ];
 for(const [mode,missile,armor,tank,capacity] of modes){
  const {game,context,nodes,calls}=scene(1000,'US',{mode,playerFaction:'US'});
  assert.equal(game.requestSupport(0,'tank',{x:1700,z:650}).ok,true);
  context.drawSupport();
  const cards=nodes.get('#support-cards').children;
  const detail=kind=>descendant(cards.find(c=>c.dataset.kind===kind),'small').textContent;
  assert.ok(detail('missile').includes(`冷却 ${missile} 秒`));
  assert.ok(detail('armor').includes(`冷却 ${armor} 秒`));
  assert.ok(detail('tank').includes(`冷却 ${tank} 秒`));
  assert.match(detail('tank'),/每第 4 发为贫铀贯穿弹/);
  const roaming=mode==='ArmorConflict';
  assert.equal(detail('tank').includes('入场后自由机动'),roaming);
  const tankButton=descendant(cards.find(c=>c.dataset.kind==='tank'),'button');
  assert.equal(tankButton.textContent,roaming?'指定坦克部署点':'指定坦克集结点');
  if(mode!=='Monster')assert.match(nodes.get('#support-reward-note').textContent,/士兵 10／20 · 重甲兵 50／100/);
  if(roaming){
   assert.equal(cards.length,7);
   assert.equal(cards.at(-2).dataset.kind,'steelFlood');
   assert.equal(cards.at(-1).dataset.kind,'nuke');
   const card=cards.find(c=>c.dataset.kind==='nuke');
   assert.match(detail('nuke'),/地图中央/);
   assert.doesNotMatch(detail('nuke'),/冷却/);
   assert.ok(descendant(card,'button').disabled);
   game.state.support.points[0]=5000;
   context.drawSupport();
   const launch=descendant(nodes.get('#support-cards').children.find(c=>c.dataset.kind==='nuke'),'button');
   assert.equal(launch.disabled,false);
   launch.onclick();
   assert.deepEqual(calls.at(-1),[0,'nuke']);
   assert.equal(game.state.nuclearStrike.remaining,10);
  }else{
   assert.doesNotMatch(detail('nuke'),/冷却/);
   assert.ok(!cards.some(c=>c.dataset.kind==='steelFlood'));
  }
  const status=descendant(cards.find(c=>c.dataset.kind==='tank'),'.support-status').textContent;
  assert.match(status,capacity);
  assert.equal(tankButton.disabled,true);
  if(mode==='Monster'){
   const armorCard=cards.find(c=>c.dataset.kind==='armor');
   assert.match(detail('armor'),/每阵营上限 2 辆/);
   assert.match(descendant(armorCard,'.support-status').textContent,/战车 0 \/ 2/);
   const point={x:game.width/2,z:game.depth/2};
   assert.ok(game.requestSupport(0,'armor',point).ok);
   game.state.time+=45;
   assert.ok(game.requestSupport(0,'armor',point).ok);
   game.state.time+=45;
   context.drawSupport();
   const currentArmorCard=nodes.get('#support-cards').children.find(c=>c.dataset.kind==='armor');
   assert.match(descendant(currentArmorCard,'.support-status').textContent,/已满 2 \/ 2/);
   assert.equal(descendant(currentArmorCard,'button').disabled,true);
  }
  const priority=mode==='ArmorConflict';
  assert.equal(detail('armor').includes('每次最多 2 辆'),priority);
  for(const card of cards){
   const details=descendant(card,'details'),actions=descendant(card,'.support-card-actions');
   assert.equal(details.open,false);
   assert.equal(descendant(details,'summary').textContent,'效果与参数');
   assert.ok(descendant(details,'.support-card-description').textContent);
   assert.ok(descendant(card,'.support-card-summary').textContent);
   assert.equal(descendant(details,'button'),undefined);
   assert.ok(descendant(actions,'button'));
   if(card.dataset.kind==='tank')assert.ok(descendant(details,'ul').children.length>1);
   const toggle=descendant(actions,'input');
   const priorityCard=priority&&['tank','armor'].includes(card.dataset.kind);
   assert.equal(toggle.checked,true);
   assert.equal(toggle.disabled,priorityCard);
  }
 }
});
test('countdown uses simulation remaining for pauses and large accelerated steps, then flashes only on detonation',()=>{
 const s=scene(5000);s.context.chooseSupport('nuke');s.game.state.paused=true;updateNuclearStrike(s.game,8);s.context.drawNuclearUI();assert.equal(s.nodes.get('#nuclear-countdown-seconds').textContent,'10');assert.equal(s.nodes.get('#nuclear-flash').hidden,true);
 s.game.state.paused=false;updateNuclearStrike(s.game,6.01);s.context.drawNuclearUI();assert.equal(s.nodes.get('#nuclear-countdown-seconds').textContent,'4');assert.equal(s.game.state.winner,null);assert.equal(s.nodes.get('#nuclear-flash').hidden,true);
 updateNuclearStrike(s.game,3.99);s.context.drawNuclearUI();
 const enemies=s.game.units.filter(u=>u.team===1&&u.hp>0);
 assert.equal(enemies.length,1);assert.equal(enemies[0].state,'wounded');assert.equal(s.game.state.winner,null);
 assert.equal(s.nodes.get('#nuclear-countdown').hidden,true);assert.equal(s.nodes.get('#nuclear-flash').hidden,false);assert.equal(Number(s.nodes.get('#nuclear-flash').style.opacity),1);
 const blast=s.game.effects.find(e=>e.type==='nuclearExplosion');blast.life=blast.duration-.87;s.context.drawNuclearUI();assert.ok(Math.abs(Number(s.nodes.get('#nuclear-flash').style.opacity)-.5)<1e-9);s.game.state.paused=true;s.context.drawNuclearUI();assert.ok(Math.abs(Number(s.nodes.get('#nuclear-flash').style.opacity)-.5)<1e-9);
 blast.life=blast.duration-1.62;s.context.drawNuclearUI();assert.equal(s.nodes.get('#nuclear-flash').hidden,true);
});
test('whiteout strength is independent from the tactical warning and clamps at opacity one',()=>{
 const s=scene(5000),r=s.context.renderer;
 r.graphics={nuclearLight:0};
 s.context.chooseSupport('nuke');s.context.drawNuclearUI();
 assert.equal(s.nodes.get('#nuclear-countdown').hidden,false);
 assert.equal(s.nodes.get('#nuclear-countdown-seconds').textContent,'10');
 s.game.state.paused=false;updateNuclearStrike(s.game,10);
 for(const [gain,value] of [[0,0],[34,.34],[200,1]]){
  r.graphics.nuclearLight=gain;s.context.drawNuclearUI();
  assert.equal(s.nodes.get('#nuclear-flash').hidden,!value);
  assert.equal(Number(s.nodes.get('#nuclear-flash').style.opacity),value);
 }
});
test('enemy and unaffiliated observer countdowns are visible and ordinary victory or restart clears the alert',()=>{
 const s=scene(5000);s.game.state.support.points[1]=5000;s.game.requestSupport(1,'nuke');s.context.drawNuclearUI();assert.equal(s.nodes.get('#nuclear-countdown').hidden,false);assert.equal(s.nodes.get('#nuclear-countdown-label').textContent,'敌方战术核弹即将引爆');s.context.supportTeam=()=>-1;s.context.drawNuclearUI();assert.equal(s.nodes.get('#nuclear-countdown-label').textContent,'橙队战术核弹即将引爆');
 s.game.finish(0);s.context.drawNuclearUI();assert.equal(s.nodes.get('#nuclear-countdown').hidden,true);assert.equal(s.nodes.get('#nuclear-flash').hidden,true);s.game.restart();s.context.drawNuclearUI();assert.equal(s.nodes.get('#nuclear-countdown').hidden,true);assert.equal(s.nodes.get('#nuclear-flash').hidden,true);
});
test('a stale insufficient-points click keeps the menu paused and does not consume funds or display a result',()=>{
 const s=scene(4999);s.context.chooseSupport('nuke');assert.equal(s.game.state.support.points[0],4999);assert.equal(s.game.state.support.spent[0],0);assert.equal(s.game.state.winner,null);assert.equal(s.game.state.paused,true);assert.equal(s.context.modalOpen,true);assert.equal(s.context.hudCalls,undefined);assert.equal(s.events.length,0);assert.ok(s.messages.length);
});
test('the existing targeted missile still defers payment until a ground target is confirmed',()=>{
 const s=scene(5000);s.context.chooseSupport('missile');assert.equal(s.calls.length,0);assert.equal(s.game.state.support.spent[0],0);assert.equal(s.context.supportTarget.kind,'missile');assert.equal(s.context.supportTarget.radius,MISSILE_RULES.BLAST_RADIUS);assert.equal(s.context.modalOpen,false);assert.equal(s.context.closeRestore,false);assert.equal(s.nodes.get('#support-target-banner').hidden,false);
});
test('incendiary selection requires three distinct centers before charging',()=>{
 const {game,context,calls,nodes}=scene(1000);context.drawSupport();
 const card=nodes.get('#support-cards').children.find(c=>c.dataset.kind==='incendiary');
 assert.match(descendant(card,'small').textContent,/每架 2 枚燃烧弹.*两个相交火区.*单圈半径 297.*载具附着火焰时武器散布 ×3/);
 context.chooseSupport('incendiary');
 assert.equal(context.renderer.supportTarget.radius,297);
 assert.match(nodes.get('#support-target-instructions').textContent,/每片投放两枚燃烧弹/);
 const select=(x,z)=>{Object.assign(context.renderer.supportTarget,{x,z});context.confirmSupportTarget();};
 select(1200,650);select(1210,650);assert.equal(context.supportTarget.areas.length,1);assert.match(nodes.get('#support-target-instructions').textContent,/太接近/);
 select(1750,650);assert.equal(calls.length,0);assert.equal(game.state.support.spent[0],0);
 select(2300,650);assert.equal(calls.length,1);assert.equal(calls[0][2].areas.length,3);
 assert.equal(game.state.support.spent[0],INCENDIARY_RULES.COST);assert.equal(context.supportTarget,null);
});
test('the Russian card names the Su-34 thermobaric payload and uses all three selected areas',()=>{
 const {game,context,calls,nodes}=scene(1000,'Russia');context.drawSupport();
 const card=nodes.get('#support-cards').children.find(c=>c.dataset.kind==='incendiary');
 assert.match(descendant(card,'h3').textContent,/苏-34 温压弹/);
 assert.match(descendant(card,'small').textContent,/3 枚温压弹.*218\.5.*598.*载具伤害 ×3/);
 assert.match(descendant(card,'button').textContent,/选择三片区域/);
 assert.match(nodes.get('.support-footnote p').textContent,/取消定位不扣分/);
 context.chooseSupport('incendiary');
 assert.equal(context.renderer.supportTarget.attackPattern,'thermobaric');
 assert.equal(context.renderer.supportTarget.radius,598);
 assert.match(nodes.get('#support-target-instructions').textContent,/内圈爆燃.*外圈冲击波/);
 const safeFar=airstrikeForwardPoint(game,0,{x:game.width},THERMOBARIC_RULES.RADIUS).x;
 for(const x of [0,1750,safeFar]){Object.assign(context.renderer.supportTarget,{x,z:0});context.confirmSupportTarget();}
 assert.equal(calls.length,1);assert.equal(game.state.support.spent[0],INCENDIARY_RULES.COST);
 assert.equal(game.supports[0].attackPattern,'thermobaric');
 assert.deepEqual(game.supports[0].areas.map(({x,z,radius})=>[x,z,radius]),[[608,608,598],[1750,608,598],[safeFar,608,598]]);
});

test('a rear-overlapping preview stays open and unspent, then accepts a legal position',()=>{
 for(const kind of ['a10','missile','incendiary']){
  const {game,context,calls,messages}=scene(1000);
  context.chooseSupport(kind);
  const rectangle=kind==='a10',rear={x:game.width-300,z:game.depth/2};
  const area=rectangle?context.normalizeSupportRectangle(context.supportTarget,rear):rear;
  context.renderer.supportTarget=context.previewSupportTarget(context.supportTarget,area);
  assert.equal(context.renderer.supportTarget.rearBlocked,true);
  context.confirmSupportTarget();
  assert.deepEqual(messages,[AIRSTRIKE_REAR_NOTICE]);
  assert.equal(calls.length,0);
  assert.equal(game.state.support.spent[0],0);
  assert.equal(context.supportTarget.kind,kind);
  const field={x:game.width/2,z:game.depth/2};
  const nextArea=rectangle?context.normalizeSupportRectangle(context.supportTarget,field):field;
  context.renderer.supportTarget=context.previewSupportTarget(context.supportTarget,nextArea);
  assert.equal(context.renderer.supportTarget.rearBlocked,false);
  context.confirmSupportTarget();
  if(kind==='incendiary')assert.equal(context.supportTarget.areas.length,1);
  else assert.equal(calls.length,1);
 }
});
test('European cards display their own targeting and confirm the Rafale search center only once',()=>{
 const {game,context,calls,nodes}=scene(1000,'Europe');context.drawSupport();
 const cards=nodes.get('#support-cards').children;
 const detail=kind=>descendant(cards.find(c=>c.dataset.kind===kind),'small').textContent;
 assert.match(detail('armor'),/3240.*主炮 2\.5 发 \/ 秒/);assert.match(detail('tank'),/5000/);
 assert.doesNotMatch(cards.find(c=>c.dataset.kind==='armor').textContent,/机枪/);
 assert.match(detail('a10'),/168 枚子弹药.*435.*250.*2200 × 1150/);assert.match(detail('incendiary'),/最多 18 发.*2000.*1464.*爆心 415.*285.*载具伤害 ×2/);
 const typhoon=cards.find(c=>c.dataset.kind==='a10'),rafale=cards.find(c=>c.dataset.kind==='incendiary');
 assert.match(descendant(typhoon,'p').textContent,/平飞.*随机散落.*震屏/);
 assert.match(descendant(rafale,'p').textContent,/每架阵风携带 6 枚追踪导弹.*分散锁定.*优先瞄准坦克和装甲车.*震屏/);
 assert.match(descendant(typhoon,'button').textContent,/框选集束/);
 assert.match(descendant(rafale,'button').textContent,/导弹搜索中心/);
 context.chooseSupport('incendiary');
 assert.equal(context.renderer.supportTarget.attackPattern,'rafale-guided');
 assert.equal(context.renderer.supportTarget.radius,RAFALE_RULES.SEARCH_RADIUS);
 assert.match(nodes.get('#support-target-instructions').textContent,/优先锁定坦克和装甲车/);
 assert.equal(context.supportTarget.areas,undefined);
 assert.equal(calls.length,0);
 Object.assign(context.renderer.supportTarget,{x:1600,z:700});context.confirmSupportTarget();
 assert.equal(calls.length,1);assert.equal(game.state.support.spent[0],INCENDIARY_RULES.COST);
 const flight=game.supports[0];assert.equal(flight.attackPattern,'rafale-guided');assert.equal(flight.x,1600);assert.equal(flight.z,700);
});
test('the Russian Su-25 card and rectangle display its rocket-only loadout and larger area',()=>{
 const {game,context,nodes}=scene(1000,'Russia');
 context.drawSupport();
 const card=nodes.get('#support-cards').children.find(c=>c.dataset.kind==='a10');
 assert.match(card.textContent,/72 枚火箭弹/);
 assert.match(card.textContent,/每架扫射 1\.65 秒/);
 assert.match(card.textContent,/弹速 3000.*默认选区 1900 × 1000/);
 assert.doesNotMatch(card.textContent,/机炮/);
 context.chooseSupport('a10');
 const preview=context.renderer.supportTarget;
 assert.equal(preview.attackPattern,SU25_PATTERN);
 assert.deepEqual([preview.width,preview.depth],[1900,Math.min(1000,game.depth-20)]);
 const bounds=context.normalizeSupportRectangle(context.supportTarget,{x:game.width/2,z:game.depth/2,width:9999,depth:9999});
 assert.deepEqual([bounds.width,bounds.depth],[1900,Math.min(1000,game.depth-20)]);
});

test('the European cluster rectangle preview and dispatch share the larger limits',()=>{
 const {game,context,calls}=scene(1000,'Europe');
 context.chooseSupport('a10');
 const preview=context.renderer.supportTarget;
 assert.equal(preview.width,2200);assert.equal(preview.depth,Math.min(1150,game.depth-20));
 const bounds=context.normalizeSupportRectangle(context.supportTarget,{x:game.width/2,z:game.depth/2,width:9999,depth:9999});
 assert.equal(bounds.width,2200);assert.equal(bounds.depth,Math.min(1150,game.depth-20));
 Object.assign(preview,bounds);context.confirmSupportTarget();
 assert.equal(calls.length,1);
 const [strike]=game.supports;
 assert.equal(strike.width,bounds.width);assert.equal(strike.depth,bounds.depth);
});
test('zero-cooldown nuclear purchases never enter the cooldown-ready reminder definitions',()=>{
 let received;const context={SUPPORTS,game:{},readyNoticeSignature:'',resolveSupportNoticeTeam:()=>0,supportNotices:{update(game,team,definitions){received=definitions;return [];}},$:()=>({})};vm.createContext(context);
 const definitions=source.split('\n').find(line=>line.startsWith('const COOLDOWN_SUPPORTS='));vm.runInContext(definitions+'\n'+section('function drawSupportNotices(stamp){','\nfunction drawNuclearUI(){')+'\ndrawSupportNotices(100);',context);
 assert.deepEqual(Object.keys(received),Object.keys(SUPPORTS).filter(key=>key!=='nuke'));assert.equal(Object.hasOwn(received,'nuke'),false);
});
test('battle events sync priority voices and use the current audio listener',()=>{
 const calls=[],events=[{type:'nuclearArmed',team:1,supportId:7}],game={player:{team:0}};const context={game,SUPPORTS,speed:3,supportTeam:()=>0,coalitionFaction:()=>undefined,audio:{updateVoices(g,speed){calls.push(['voices',g,speed]);},handle(...args){calls.push(['events',...args]);}}};vm.createContext(context);vm.runInContext(section('function handleBattleEvents(events){','\nfunction drawSupportNotices(stamp){'),context);context.handleBattleEvents(events);
 assert.deepEqual(calls,[['voices',game,3],['events',events]]);
});

test('Breakthrough call, deployment and menu share the selected roster and rounded heavy limit',()=>{
 for(const [armyScale,cap,limit] of [[.75,27,3],[1,36,4],[1.25,45,5],[1.5,54,6]]){
  const {game:g,context,nodes}=scene(2000,'Europe',{mode:'Breakthrough',armyScale});
  assert.equal(population(g),cap);assert.equal(heavySupportLimit(g),limit);
  const blue=g.units.filter(u=>u.team===0&&u.hp>0);
  blue.forEach((u,i)=>{u.supportRole=i<limit-2?'heavy':undefined;});
  assert.equal(breachBlock(g,0,'assault'),'');
  blue[limit-2].supportRole='heavy';
  assert.match(breachBlock(g,0,'assault'),/2 个重甲兵空位/);
  context.drawSupport();
  assert.ok(nodes.get('#support-feedback').textContent.includes(' / '+cap+'　重甲兵 '+(limit-1)+' / '+limit+'　'));
 }
});
