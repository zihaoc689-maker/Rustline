import {captureDrag} from './pointer-input.js';
import {SceneAudio} from './scene-audio.js';
import {BANNER,isBannerAssaultUnit,detonationProgress,BANNER_VULNERABILITY_LABEL,bannerMist,bannerWall,bannerCoated,mistVisionStatus} from './banner-rules.js';
import {drawBannerCard} from './banner-art.js';
import {prepareCollapseSounds} from './collapse-audio.js';
import {atmosphere} from './scene-state.js';
import {sceneOptions,stageLabels} from './scene-plan.js';
import {Game} from './engine.js';
import {setupGuide,showDeployment,loadPosterAssets} from './deployment-ui.js';
import {drawBreachChart} from './breakthrough-art.js';
import {paintRadar} from './scene-chart.js';
import {setupGraphics,growthDialog} from './field-ui.js';
import {tacticalMap} from './tactical-map.js';
import {drawReconMap} from './air-recon.js';
import {sightOpacity} from './field-art.js';
import {WEATHER,ARMOR_PHASES} from './operations.js';
import {FRONTLINE_RULES,frontlineStatus} from './frontline-control.js';
import {ROLES} from './squad-roles.js';
import {renderVeteranHud} from './veterancy-ui.js';
import {isAce,RANK_NAMES} from './veterancy.js';
import {renderBattleReport} from './battle-report-ui.js';
import {canalRelayStatus,drawCanalRelayMinimap} from './canal-relay.js';
import {FACTIONS,DEFAULT_FACTIONS,defaultCoalitionFactions,normalizeCoalitionLanes,normalizeFactionConfig} from './factions.js';
import {MAPS,ARMOR_BATTLEFIELDS,MONSTER_BATTLEFIELD,battlefieldForMode} from './battlefields.js';
import {population} from './match-options.js';
import {BATTLE_RULES,COALITION_INFANTRY_CAP,SIMULATION_STEP_SECONDS} from './battle-rules.js';
import {PLAYABLE_MODES as MODES,ARMOR_CONFLICT_RULES,BREACH_RULES,allowsTacticalSupport,deploymentMode as normalizeMode} from './game-modes.js';
import {breachCatalog,breachTargetError,breachBlock,INFANTRY_SUPPORT} from './breakthrough-support.js';
import {renderBreachHud,infantryIcon,infantrySummary} from './breakthrough-ui.js';
import {WEAPONS} from './arsenal.js';
import {trainingUI} from './training-ui.js';
import {trainingKey,refillTraining,COURSE_NAMES} from './training-drills.js';
import {ABRAMS_PENETRATOR_RULES,TANK_TARGET_DAMAGE,BULLET_SPEEDS,BURNING_ARMOR_SPREAD_MULTIPLIER,isNextAbramsPenetrator,weaponRange} from './ballistics.js';
import {SUPPORTS,SUPPORT_POINT_VALUES,SUPPORT_KILL_POINT_VALUES,STEEL_FLOOD_RULES,airstrikeTargetRearClear,armorVehiclesPerCall,armorSupportLimit,armorSupportCount,armorSupportCallSize,heavySupportLimit,heavySupportCount,tankSupportLimit,tankSupportCount,tankSupportCallSize,supportCooldownSeconds,MISSILE_RULES,BRADLEY_RULES,BRADLEY_MISSILE_RULES,NUCLEAR_RULES,INCENDIARY_RULES,normalizeIncendiaryTarget,setAutomaticSupport,supportAccount} from './tactical-support.js';
import {AIRSTRIKE_REAR_NOTICE} from './fortifications.js';
import {Renderer} from './renderer.js';
import {GameAudio,resultCue} from './audio.js';
import {LOGISTICS,LOGISTICS_RESERVE,logisticsAccount} from './field-logistics.js';
import {drawLogistics,logisticsHud,refreshLogisticsReserve} from './field-logistics-ui.js';
import {MusicPlayer,MUSIC_TRACKS} from './music.js';
import {canCommandUnit,resupplyAtStation,ORDER_LABELS,POINT_ORDERS} from './field-support.js';
import {A10_RULES,SU25_RULES,airstrikeTargetRules,normalizeAirstrikeTarget} from './air-support.js';
import {WZ10_PATTERN,WZ10_RULES,normalizeWz10Target} from './wz10-support.js';
import {TYPHOON_RULES} from './typhoon-cluster.js';
import {RAFALE_RULES,THERMOBARIC_RULES} from './incendiary-support.js';
import {TANK_RULES,PACIFIC_FIELD_REPAIR_DELAY,PACIFIC_TANK_RULES,tankStationRepairRadius} from './tank-support.js';
import {drawFactionBradley,drawFactionTank,drawFactionA10,drawFactionIncendiaryPlane} from './faction-support-art.js';
import {SU25_PATTERN,factionSupportDefinition,supportFaction,VEHICLE_PASSIVE_RULES} from './faction-support.js';
import {SupportReadyNotices,resolveSupportNoticeTeam} from './support-notices.js';
import {nuclearFlashAlpha,drawNuclearBlast} from './nuclear-art.js';
import {lightGain} from './light-settings.js';
import {PACIFIC_SUPPORT_RULES,normalizePacificSmoke} from './pacific-support.js';
import {HORDE_BOSS_RULES,HORDE_FRONT_LABELS} from './monster-horde.js';
import {drawHordeDefense} from './horde-defense-ui.js';
import {drawHeavyWeaponGraphic} from './heavy-weapon-art.js';
import {TEAM_TASKS} from './platoons.js';
import {journal,recordInput,restore} from './battle-archive.js';
import {fieldOffice,prepareBattle,controlText} from './field-hub.js';
import {STRATEGIES,reserveFor,reservePoints,supportPolicy} from './support-plan.js';
import {fieldOverlays} from './field-panels.js';
import {recordRoom} from './record-room.js';
import {ultimateTarget,commandUltimate,ultimateBlockReason} from './ultimates.js';
import {drawUltimateMap,ultimateById,ULTIMATE_LABELS} from './ultimate-overlay.js';
import {paintUltimateCard,renderUltimateAlert,styleUltimateCard,ultimateSummary,ultimateInstructions,ultimatePreview,ultimateStats,confirmUltimate} from './ultimate-ui.js';
const COOLDOWN_SUPPORTS=Object.freeze(Object.fromEntries(Object.entries(SUPPORTS).filter(([,definition])=>definition.cooldown>0)));
const ULTIMATE_NOTICES=Object.freeze({...COOLDOWN_SUPPORTS,nuke:SUPPORTS.nuke});
const $=selector=>document.querySelector(selector);
const canvas=$('#battle');const dialog=$('#settings');const form=$('#config-form');
const modeText={Breakthrough:'蓝方依次突破两道防线，再炸毁指挥中心。橙方拆弹防守。步兵进入目标圈后按住 F 操作。',ArmorConflict:'默认每方 32 名步兵、2 辆坦克开局，步兵上限 64 人。争夺中场，长期全军后撤会遭封锁。',Monster:'三路破围 · 守塔 15 分钟。集火打断投石，消灭裂城巨兽与余敌。'};
const label=item=>item?.label||item?.name||item?.title||'';
function options(selector,catalog){for(const [id,item]of Object.entries(catalog)){const option=document.createElement('option');option.value=item.id??id;option.textContent=label(item)||id;$(selector).append(option);}}
options('#mode',MODES);options('#left-faction',FACTIONS);options('#right-faction',FACTIONS);options('#weapon',Object.fromEntries(Object.entries(WEAPONS).filter(([id,w])=>!w.supportOnly&&!['Blade','PK','MonsterBlade'].includes(id))));options('#map',MAPS);
options('#armor-map',ARMOR_BATTLEFIELDS);options('#weather',WEATHER);
$('#weather').value='clear';
let preferences={};
setupGuide(controlsFor);
for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>{$('#mode').value=btn.dataset.mode;descriptions();};
const monsterLaneIds=['#monster-faction-north','#monster-faction-center','#monster-faction-south'];
const monsterLaneNames=['上路','中路','下路'];
for(const id of monsterLaneIds)options(id,FACTIONS);
const monsterLaneFields=monsterLaneIds.map($),monsterPlayerLane=$('#monster-player-lane');
let selectedMonsterLanes;
function setMonsterLanes(roster){
 selectedMonsterLanes=roster;
 monsterLaneFields.forEach((field,i)=>{field.value=roster[i];});
}
setMonsterLanes(defaultCoalitionFactions());
$('#mode').value='Breakthrough';$('#left-faction').value=DEFAULT_FACTIONS.leftFaction;$('#right-faction').value=DEFAULT_FACTIONS.rightFaction;$('#weapon').value='AK';$('#map').value=String(MAPS[0]?.id??0);
const reinforcementMap=id=>MAPS.find(m=>m.id===Number(id));
function controlsFor(text){return controlText(text,preferences.bindings);}
function descriptions(){
 const mode=$('#mode').value,coalition=mode==='Monster',armor=mode==='ArmorConflict';
 for(const field of form.querySelectorAll('[data-battle-setup]'))field.hidden=coalition;
 for(const field of form.querySelectorAll('[data-monster-setup]'))field.hidden=!coalition;
 for(const field of form.querySelectorAll('[data-armor-setup]'))field.hidden=!armor;
 $('#battle-map-field').hidden=mode!=='Breakthrough';$('#map').disabled=mode!=='Breakthrough';
 $('#armor-map').disabled=!armor;
 const breach=mode==='Breakthrough',roles=$('#player-team').options;
 $('#ultimate-field').hidden=breach;$('#ultimate-mode').disabled=breach;
 roles[0].textContent=breach?'进攻方 · 蓝队':'蓝队战士';
 roles[1].textContent=breach?'防守方 · 橙队':'橙队战士';
 $('#left-faction').parentElement.firstChild.nodeValue=breach?'进攻方阵营':'蓝队阵营';
 $('#right-faction').parentElement.firstChild.nodeValue=breach?'防守方阵营':'橙队阵营';
 $('#left-description').textContent=FACTIONS[$('#left-faction').value]?.description||'';
 $('#right-description').textContent=FACTIONS[$('#right-faction').value]?.description||'';
 monsterLaneFields.forEach((field,i)=>{monsterPlayerLane.options[i].textContent=monsterLaneNames[i]+' · '+label(FACTIONS[field.value]);});
 const monsterFaction=monsterLaneFields[Number(monsterPlayerLane.value)]?.value;
 $('#monster-faction-description').textContent=FACTIONS[monsterFaction]?.description||'';
 $('#mode-description').textContent=controlsFor(modeText[mode]??MODES[mode]?.description??'');
 const map=battlefieldForMode('Breakthrough',$('#map').value);
 $('#map-description').textContent=map.width+' × '+map.depth+' · '+map.layout.title+'。'+map.layout.description;
 $('#monster-map-size').textContent=MONSTER_BATTLEFIELD.width+' × '+MONSTER_BATTLEFIELD.depth+' · '+MONSTER_BATTLEFIELD.layout.title;
 const armorMap=battlefieldForMode('ArmorConflict',$('#armor-map').value);
 $('#armor-map-size').textContent=armorMap.width+' × '+armorMap.depth+' · '+armorMap.layout.description;
 showDeployment(coalition?MONSTER_BATTLEFIELD:armor?armorMap:map,mode,coalition?monsterFaction:$('#player-team').value==='1'?$('#right-faction').value:$('#left-faction').value,preferences.scene?.mud);
}
form.addEventListener('change',event=>{
 const lane=monsterLaneFields.indexOf(event.target);
 if(lane>=0){
  const roster=monsterLaneFields.map(field=>field.value);
  const other=roster.findIndex((faction,i)=>i!==lane&&faction===roster[lane]);
  if(other>=0)roster[other]=selectedMonsterLanes[lane];
  setMonsterLanes(normalizeCoalitionLanes(roster));
 }
 descriptions();
});
descriptions();
let config={supportReserve:0,logisticsReserve:LOGISTICS_RESERVE,ultimateMode:'faction',weather:'clear',map:MAPS[0]?.id??0,mode:'Breakthrough',...DEFAULT_FACTIONS,playerTeam:0,weapon:'AK',seed:Math.floor(Date.now()%1e9)};
try{
 preferences=window.desktop?await window.desktop.readSettings():JSON.parse(localStorage.getItem('rustline-preferences')||'{}');
 const saved=preferences.matchConfig,mode=normalizeMode(saved?.mode),coalition=mode==='Monster';
 if(saved&&WEAPONS[saved.weapon]&&(mode!=='Breakthrough'||reinforcementMap(saved.map))&&[0,1,-1].includes(Number(saved.playerTeam))){
  $('#map').value=String((reinforcementMap(mode==='Breakthrough'?saved.map:preferences.battleMap)??reinforcementMap(saved.map)??MAPS[0]).id);
  $('#armor-map').value=String(battlefieldForMode('ArmorConflict',mode==='ArmorConflict'?saved.map:preferences.armorMap).id);
  const playerFaction=saved.playerFaction??(coalition?(Number(saved.playerTeam)===1?saved.rightFaction:saved.leftFaction):undefined);
  config=normalizeFactionConfig({...config,...saved,mode,playerFaction,map:battlefieldForMode(mode,saved.map).id,
   ...(coalition?{playerTeam:0}:{}),seed:Math.floor(Date.now()%1e9)});
  for(const key of ['mode','leftFaction','rightFaction','weapon','playerTeam','playerLane','weather','ultimateMode']){
   const field=form.elements.namedItem(key);
   if(field&&config[key]!=null)field.value=String(config[key]);
  }
  setMonsterLanes(config.coalitionLanes??defaultCoalitionFactions(config.playerFaction));
  descriptions();
 }
}catch{preferences={};}
let preferencesWrite=Promise.resolve();
window.flushGameSettings=async()=>{savePreferences();if(room.canSave)await room.save();return (await preferencesWrite)===true};
function savePreferences(){if(!config.training)preferences.matchConfig={...config};preferences.audioEnabled=audio.enabled;preferences.audioMix={voiceVolume:audio.voiceVolume,effectsVolume:audio.effectsVolume,ambienceVolume:ambience.volume};preferences.music={trackId:music.trackId,volume:music.volume};try{const snapshot=JSON.parse(JSON.stringify(preferences));if(window.desktop)preferencesWrite=preferencesWrite.then(()=>window.desktop.saveSettings(snapshot)).catch(()=>{});else localStorage.setItem('rustline-preferences',JSON.stringify(snapshot));}catch{}}
preferences.scene=sceneOptions(preferences.scene??config.scene);
config.scene={...preferences.scene};
let game=new Game(config);let renderer=new Renderer(canvas,game);const audio=new GameAudio();
const ambience=new SceneAudio(audio,preferences.audioMix?.ambienceVolume);
window.requestIdleCallback?.(prepareCollapseSounds,{timeout:2500});
window.__ambience=ambience;
audio.setVoiceVolume(preferences.audioMix?.voiceVolume??1);audio.setEffectsVolume(preferences.audioMix?.effectsVolume??1);
audio.enabled=preferences.audioEnabled!==false;
for(const track of MUSIC_TRACKS){const option=document.createElement('option');option.value=track.id;option.textContent=track.title;$('#music-track').append(option);}
const music=new MusicPlayer({...preferences.music,muted:!audio.enabled,onChange:drawMusic});
audio.onMatchCue=(_name,duration)=>music.beginCue(duration);
window.__game=game;window.__renderer=renderer;window.__audio=audio;window.__music=music;window.__errors=[];
function drawAudioMix(){
 for(const [id,value]of [['voice',audio.voiceVolume],['effects',audio.effectsVolume],['ambience',ambience.volume]]){const volume=Math.round(value*100);$('#'+id+'-volume').value=String(volume);$('#'+id+'-volume-value').textContent=volume+'%';}
}
function drawMusic(state=music.state){
 $('#music-track').value=state.trackId;const volume=Math.round(state.volume*100);$('#music-volume').value=String(volume);$('#music-volume-value').textContent=volume+'%';
 const messages={locked:'进入战场后播放，也可点击下方按钮试听。',loading:'正在载入音乐…',playing:'正在播放 · 单曲循环',paused:'音乐已暂停，可点击播放继续。',blocked:'点击“播放音乐”以开始播放。',error:'音乐暂时无法播放，请重试或更换曲目。'};
 $('#music-status').textContent=state.muted?'全局声音已关闭；开启声音后恢复音乐。':state.volume===0?'音乐音量为 0%；提高音量即可听到。':messages[state.status]||'准备播放音乐。';
 $('#music-status').classList.toggle('music-error',state.status==='error');$('#music-play').textContent=state.status==='error'?'重新播放':'播放音乐';$('#music-play').disabled=state.playing&&!state.muted;
 $('#music-current').textContent=state.title;
}
drawAudioMix();drawMusic();
for(const [id,setVolume]of [['voice',value=>audio.setVoiceVolume(value)],['effects',value=>audio.setEffectsVolume(value)],['ambience',value=>ambience.setVolume(value)]])$('#'+id+'-volume').addEventListener('input',()=>{setVolume(Number($('#'+id+'-volume').value)/100);drawAudioMix();savePreferences();});
async function chooseMusic(action){await action();savePreferences();}
$('#music-track').addEventListener('change',()=>{void chooseMusic(()=>music.selectTrack($('#music-track').value));});
$('#music-previous').onclick=()=>{void chooseMusic(()=>music.previous());};$('#music-next').onclick=()=>{void chooseMusic(()=>music.next());};
$('#music-volume').addEventListener('input',()=>{music.setVolume(Number($('#music-volume').value)/100);savePreferences();});
$('#music-play').onclick=()=>{if(!audio.enabled){audio.enabled=true;$('#sound').textContent='声音 ON';music.setMuted(false);audio.unlock();}void music.unlock();savePreferences();};
window.addEventListener('error',event=>window.__errors.push(event.message));
window.addEventListener('unhandledrejection',event=>window.__errors.push(String(event.reason)));
const keys=new Set();const mouse={x:0,y:0,down:false,valid:false};let speed=1,started=false,previousPause=false,toastUntil=0,lastStamp=performance.now(),accumulator=0;
const wheel=$('#command-wheel'),orderLabels=ORDER_LABELS;
const orderKeys=Object.keys(orderLabels),angles=[0,-2,2,-1,1,3,-3].map(i=>-Math.PI/2+i*2*Math.PI/7);
for(const [index,kind] of orderKeys.entries()){
 const angle=angles[index],button=wheel.querySelector('[data-order="'+kind+'"]');
 button.style.left=(178+132*Math.cos(angle))+'px';button.style.top=(172+122*Math.sin(angle))+'px';
 button.querySelector('b').textContent=index+1;
}
let tabAt=null,holdMap=false,directed=null;
function locate(u,drive=false){
 if(!u)return;
 if(drive){
  if(!game.takeControl(u.id))return;
  journal(game,'take',u.id);config.playerTeam=u.team;
 }
 tactics.close();clearControls();
 renderer.camera.follow=renderer.camera.followPlayer=drive;
 renderer.camera.x=u.x;renderer.camera.z=u.z;
}
const tactics=tacticalMap(game,sendOrder,locate,commandUltimate),draft=growthDialog(game,toast);
const present=setupGraphics(renderer,preferences,savePreferences);
const guide=$('#guide-menu');
function cancelDirected(){directed=null;$('#order-hint').hidden=true;}
function openTactics(held){
 if(game.state.paused||!started||hasResult()||dialog.open||draft.active||supportTarget||tactics.active)return;
 closeCommand();cancelDirected();keys.clear();releaseAssaultInput();renderer.drag=null;holdMap=held;tactics.open();
}
$('#open-tactics').onclick=()=>openTactics(false);
const miniCanvas=$('#minimap');
let miniAiming=false;
miniCanvas.onclick=()=>{if(!miniAiming)openTactics(false);};
miniCanvas.addEventListener('pointerdown',event=>{
 miniAiming=!!(supportTarget?.ultimateKind||game.training&&supportTarget);
 if(!miniAiming)return;
 event.preventDefault();
 if(event.button===2){cancelSupport();return;}
 if(event.button!==0)return;
 moveSupportTarget(event);
 if(!supportSelection)confirmSupportTarget();
});
miniCanvas.addEventListener('pointermove',event=>{if(supportTarget?.ultimateKind||game.training&&supportTarget)moveSupportTarget(event);});
miniCanvas.addEventListener('pointercancel',()=>{supportSelection=null;miniAiming=false;});
miniCanvas.addEventListener('contextmenu',event=>{if(miniAiming)event.preventDefault();});
const command={pressedAt:0,open:false,selected:null,leaderId:null,x:0,y:0};
const supplyDialog=$('#supply-menu');let supplyPreviousPause=false;
const supportDialog=$('#support-menu');let logisticsSelection={},supportPreviousPause=false,supportTarget=null,supportSelection=null;
const battleFeed=$('#battle-feed'),battleFeedLife=3500;
let pointsNotice=null;
const supportNotices=new SupportReadyNotices();window.__supportNotices=supportNotices;let readyNoticeSignature='';
const pauseDialog=$('#pause-menu');let pauseActive=false;
let pendingDiveId=null;
function releaseAssaultInput(){
 pendingDiveId=null;mouse.down=false;
 const u=game.player;
 if(isBannerAssaultUnit(u)&&u.detonateHold){journal(game,'release');u.detonateHold=0;}
}
function clearControls(){cancelSquadDrag();releaseAssaultInput();tabAt=null;holdMap=false;cancelDirected();closeCommand();keys.clear();renderer.drag=null;}
function openPause(fromDeployment=false){
 if(room.playing||office.active)return false;
 if(draft.active||guide.open||tactics.active||!fromDeployment&&(!started||dialog.open||hasResult())||supplyDialog.open||supportDialog.open||supportTarget)return false;
 $('#pause-title').textContent=fromDeployment?'系统设置':'战局暂停';$('#pause-setup').hidden=fromDeployment;
 $('#resume-game').textContent=fromDeployment?'返回部署':'继续游戏 ▶';$('.pause-key').textContent=fromDeployment?'Esc  返回':'Esc / P  继续';
 clearControls();game.state.paused=true;if(!fromDeployment)void room.save();ambience.update(game,renderer.camera,!fromDeployment);pauseActive=true;drawAudioMix();drawMusic();if(!pauseDialog.open)pauseDialog.showModal();void music.unlock();return true;
}
function closePause(resume=true){pauseActive=false;if(pauseDialog.open)pauseDialog.close();clearControls();if(resume&&dialog.open)descriptions();if(resume&&!dialog.open&&!supplyDialog.open&&!supportDialog.open&&!supportTarget)game.state.paused=false;}
$('#deploy-settings').onclick=()=>openPause(true);
$('#resume-game').onclick=()=>closePause();$('#pause-setup').onclick=()=>openSettings();
pauseDialog.addEventListener('cancel',event=>{event.preventDefault();closePause();});
pauseDialog.addEventListener('close',()=>{if(pauseActive&&!pauseDialog.open)closePause();});
const supportTeam=()=>[0,1].includes(Number(config.playerTeam))?Number(config.playerTeam):-1;
const coalitionFaction=()=>game.coalition?game.config.playerFaction:undefined;
function closeSupport(restore=true){if(supportDialog.open)supportDialog.close();if(restore)game.state.paused=supportPreviousPause;keys.clear();mouse.down=false;}
function cancelSupport(restore=true){if(!supportDialog.open&&!supportTarget)return;closeSupport(false);supportTarget=null;supportSelection=null;renderer.supportTarget=null;renderer.drag=null;$('#support-target-banner').hidden=true;if(restore)game.state.paused=supportPreviousPause;}
function supportIcon(canvas,kind,team,ownerFaction,effectKind){
 if(Object.hasOwn(INFANTRY_SUPPORT,kind))return infantryIcon(canvas,kind);
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.fillStyle='#15231f';c.fillRect(0,0,160,76);
 const miniature=(cx,cy,scale)=>{
  const r={ctx:c,assets:renderer.assets,clock:0,game:{time:0},pixelStep:1,scale,snap:Math.round,project:(x,z,h=0)=>({x:cx+x*scale,y:cy+z*scale*.68-h*scale,scale})};
  r.rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
  r.line=(a,b,col,w=1)=>{c.strokeStyle=col;c.lineWidth=Math.max(1,w);c.beginPath();c.moveTo(Math.round(a.x),Math.round(a.y));c.lineTo(Math.round(b.x),Math.round(b.y));c.stroke();};
  r.poly=(points,fill,stroke)=>{c.beginPath();points.forEach((p,i)=>i?c.lineTo(Math.round(p.x),Math.round(p.y)):c.moveTo(Math.round(p.x),Math.round(p.y)));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}};
  r.shadow=(x,z,w,d)=>{const p=r.project(x,z);r.rect(p.x-w*scale/2,p.y,w*scale,d*scale*.35,'#07181077');};return r;
 };
 const faction=supportFaction(game,team,ownerFaction),hp=kind==='armor'?BRADLEY_RULES.HEALTH:TANK_RULES.HEALTH;
 if(faction===BANNER.KEY&&kind!=='nuke')return drawBannerCard(c,renderer.assets,kind);
 const vehicle={id:1,x:0,z:0,team,direction:1,hp,maxHp:hp,aimX:800,aimZ:0,trackDistance:0,supportFaction:faction,referencePreview:true};
 if(kind==='armor'){drawFactionBradley(miniature(67,faction==='wp'?59:64,.34),vehicle);return;}
 if(kind==='tank'){drawFactionTank(miniature(65,faction==='wp'?61:65,.3),vehicle);return;}
 if(kind==='steelFlood'){
  for(const [cx,cy,scale] of [[25,31,.105],[77,31,.105],[129,31,.105],[48,63,.12],[103,63,.12]]){
   drawFactionTank(miniature(cx,cy,scale),vehicle);
  }
  return;
 }
 if(effectKind==='pacific-transport'){
  const r=miniature(0,0,1);
  r.poly([{x:31,y:48},{x:42,y:30},{x:60,y:29},{x:65,y:22},{x:110,y:22},{x:124,y:33},{x:127,y:56},{x:31,y:56}],'#8d9070','#d0cbae');
  r.rect(44,32,17,12,'#2a4c47');r.rect(70,26,36,20,'#b5b094');
  for(const x of [54,109]){r.rect(x-9,52,18,14,'#293430');r.rect(x-4,56,8,6,'#83856d');}
  r.line({x:11,y:19},{x:31,y:19},'#a6c7a4',3);r.line({x:25,y:13},{x:31,y:19},'#a6c7a4',2);r.line({x:25,y:25},{x:31,y:19},'#a6c7a4',2);
  return;
 }
 if(effectKind==='pacific-smoke'){
  const r=miniature(0,0,1);
  for(const [x,y] of [[53,48],[108,41]]){
   r.poly([{x:x-24,y:y+12},{x:x-28,y:y},{x:x-16,y:y-7},{x:x-10,y:y-18},{x:x+5,y:y-20},{x:x+18,y:y-11},{x:x+26,y:y+5},{x:x+16,y:y+14}],'#728b86','#c5d6c9');
   r.rect(x-13,y-5,32,9,'#a6b9ae');r.line({x:x-26,y:y-26},{x:x-12,y:y-20},'#e3c391',3);
  }
  return;
 }
 if(kind==='a10'){for(const [index,cx,cy]of [[0,47,29],[1,110,48]])drawFactionA10(miniature(cx,cy,.21),{id:'icon'+index,index,x:0,z:0,h:0,team,direction:1,pitch:faction==='eu'?0:.09,visible:true,active:true,supportFaction:faction});return;}
 if(kind==='incendiary'){
  const preview={x:0,z:0,h:0,team,direction:1,pitch:0,visible:true,active:true,supportFaction:faction};
  if(faction==='wp'){
   for(const [index,x,y] of [[0,45,29],[1,112,48]])drawFactionIncendiaryPlane(miniature(x,y,.21),{...preview,id:`wz10-icon-${index}`,index});
   return;
  }
  drawFactionIncendiaryPlane(miniature(78,28,.34),{...preview,id:'incendiary-icon',index:0});
  const r=miniature(0,0,1);
  if(faction==='eu'){
   for(let i=0;i<4;i++){
    const x=38+i*23,y=52+i%2*7;
    r.line({x:x-14,y:y-7},{x,y},'#e3ab6c',2.5);
    r.poly([{x:x-3,y:y-4},{x:x+12,y:y+1},{x:x+5,y:y+4},{x:x-6,y:y-1}], '#dad7b3','#b2ba9d');
   }
   return;
  }
  for(const [x,y] of [[40,65],[81,62],[122,60]]){
   r.rect(x-15,y,30,4,'#713e32');
   r.poly([{x:x-12,y},{x:x-11,y:y-8},{x:x-5,y:y-5},{x:x+1,y:y-20},{x:x+6,y:y-8},{x:x+10,y:y-11},{x:x+14,y}], '#d45c35');
   r.poly([{x:x-6,y},{x:x+1,y:y-11},{x:x+7,y}], '#f1b66d');
  }
  return;
 }
 if(effectKind==='allOutAttack'){
  const r=miniature(0,0,1);
  r.poly([{x:10,y:60},{x:25,y:25},{x:62,y:11},{x:98,y:11},{x:135,y:25},{x:150,y:60}],'#412e28','#a4714d');
  r.poly([{x:28,y:61},{x:43,y:35},{x:57,y:42},{x:51,y:51},{x:65,y:51},{x:76,y:61}],'#ad583c','#e6955d');
  r.poly([{x:66,y:55},{x:80,y:24},{x:94,y:55},{x:86,y:51},{x:86,y:66},{x:74,y:66},{x:74,y:51}],'#ffa85b','#ffdaa2');
  r.poly([{x:87,y:61},{x:100,y:50},{x:110,y:50},{x:104,y:42},{x:117,y:35},{x:132,y:61}],'#ad583c','#e6955d');
  r.rect(77,16,6,5,'#ffe4a4');r.rect(27,58,106,3,'#e7975d');
  for(const [x,y] of [[16,44],[35,29],[124,29],[140,44]])r.rect(x,y,4,3,'#ffd18a');
  return;
 }
 if(effectKind==='forcefield'){
  const r=miniature(0,0,1);
  r.poly([{x:80,y:8},{x:117,y:20},{x:115,y:44},{x:103,y:59},{x:80,y:70},{x:57,y:59},{x:45,y:44},{x:43,y:20}],'#1c4c50','#62aeaf');
  r.poly([{x:80,y:13},{x:110,y:23},{x:108,y:41},{x:99,y:55},{x:80,y:64},{x:61,y:55},{x:52,y:41},{x:50,y:23}],'#285e61','#a5e1da');
  r.poly([{x:80,y:18},{x:103,y:26},{x:97,y:43},{x:80,y:55},{x:63,y:43},{x:57,y:26}],'#327d7e','#529c99');
  r.rect(77,27,6,21,'#d7f4e4');r.rect(70,34,20,6,'#d7f4e4');
  for(const [x,y]of [[29,39],[125,29],[32,53],[122,50]])r.rect(x,y,4,3,'#70bfc0');
  return;
 }
 if(kind==='missile'){const r=miniature(0,0,1);r.poly([{x:30,y:57},{x:91,y:24},{x:118,y:20},{x:103,y:43},{x:43,y:65}],'#9cab90','#d7ddba');r.poly([{x:91,y:24},{x:132,y:16},{x:103,y:43}],'#d8d4a8','#e7e6c8');r.poly([{x:50,y:46},{x:49,y:30},{x:76,y:32}],'#687a63','#abb88d');r.poly([{x:50,y:58},{x:64,y:70},{x:79,y:45}],'#5b6d5f','#a1b18a');r.poly([{x:30,y:53},{x:12,y:62},{x:34,y:62}],'#eec57b');r.line({x:16,y:66},{x:40,y:53},'#e39b5e',4);return;}
 if(kind==='nuke'){
  const r=miniature(80,55,.096);
  r.rect(0,0,160,76,'#271f24');
  drawNuclearBlast(r,{x:0,z:0,radius:4000,sourceId:17,duration:26,life:21.5});
  return;
 }
 const r=miniature(0,0,1);for(const [x,y]of [[36,46],[78,34],[123,49]]){r.rect(x-4,y-20,8,25,'#e6bb66');r.rect(x-15,y-8,30,7,'#af7346');r.rect(x-10,y-15,20,7,'#d99952');r.rect(x-18,y+8,36,4,'#809078');}for(let i=0;i<6;i++)r.rect(27+i*21,8+(i%2)*5,3,12,'#a3b9a1');
}
function supportCardSummary(kind,def,armorCount,armorConflict,tankName,coalition){
 if(def.summary)return def.summary;
 if(def.ultimateKind)return ultimateSummary[def.ultimateKind];
 if(def.infantryCall)return infantrySummary[kind];
 if(def.effectKind==='pacific-transport')return `从己方侧翼投送 ${PACIFIC_SUPPORT_RULES.TRANSPORT_CAPACITY} 名步兵 · 无视人数上限`;
 if(def.effectKind==='pacific-smoke')return '两发炮弹形成烟幕，掩护友军加速换位';
 if(def.effectKind==='wz10-cover')return `WZ10 双机掩护 ${WZ10_RULES.FIRE_SECONDS} 秒 · 离场沿路索敌`;
 if(def.model==='ZBL')return '轮式突击车 · 龙息霰弹炮 · 命中点燃敌军';
 if(def.model==='ZTZ100')return '轻型坦克 · 永久驻场 · 可接管';
 if(def.effectKind==='forcefield')return '立即为欧洲联军单位加护盾';
 if(def.effectKind==='allOutAttack')return '在场俄军全体获得直击伤害和移速加成';
 if(def.attackPattern===SU25_PATTERN)return '两架苏-25 以密集火箭弹覆盖选区';
 if(def.attackPattern==='typhoon-cluster')return '双机平飞投下集束弹，覆盖选区';
 if(def.attackPattern==='rafale-guided')return '导弹自动分散锁定，优先打击载具';
 if(def.attackPattern==='thermobaric')return '三架苏-34 投弹，爆燃后产生冲击波';
 if(kind==='armor')return armorCount>1?`每次最多 ${armorCount} 辆，入场后自由机动，可由玩家接管`:'自由机动 · 持续驻场 · 可接管';
 if(kind==='tank')return armorConflict?`每次最多 ${ARMOR_CONFLICT_RULES.TANK_PER_CALL} 辆，入场后自由机动`:'在集结点附近交战，可由玩家接管';
 if(kind==='steelFlood')return `${STEEL_FLOOD_RULES.COUNT} 辆${tankName}立即入场，分路推进至地图中央`;
 if(kind==='missile')return '预警后打击指定地点，对载具伤害更高';
 if(kind==='a10')return '双机用机炮和火箭扫射选区';
 if(kind==='incendiary')return '落弹爆燃，火区持续灼伤经过的敌军';
 if(armorConflict)return NUCLEAR_RULES.COUNTDOWN_SECONDS+' 秒后在地图中央引爆，友军安全';
 return coalition?`${NUCLEAR_RULES.COUNTDOWN_SECONDS} 秒后在战场右侧引爆`:`${NUCLEAR_RULES.COUNTDOWN_SECONDS} 秒后引爆，摧毁大部分敌军`;
}
function supportCardStats(kind,def,game,airFaction,armorCount,armorConflict,team,ownerFaction){
 if(def.ultimateKind)return ultimateStats(game,def.ultimateKind,supportCooldownSeconds(game,kind,team,ownerFaction));
 if(def.infantryCall)return [def.radius?'半径 '+def.radius:'补给点入场',def.duration?'持续 '+def.duration+' 秒':'占用 '+def.count+' 个名额','冷却 '+def.cooldown+' 秒'];
 const stats=[];
 if(def.effectKind==='banner-runners')stats.push(BANNER.runners.count+controlsFor(' 人 · 可接管 · 空格飞扑'),'长按左键 '+BANNER.HOLD_SECONDS+' 秒引爆','每人 '+BANNER.runners.hp+' 生命 · 跑速 '+BANNER.runners.speed,'半径 '+BANNER.runners.radius+' · 中心伤害 '+BANNER.runners.damage,'被击杀也引爆 · 燃烧 '+BANNER.runners.fireSeconds+' 秒','友军免疫 · 不占兵力名额');
 else if(def.effectKind==='banner-truck')stats.push(BANNER.truck.hp+' 生命 · 可接管','长按左键 '+BANNER.HOLD_SECONDS+' 秒引爆','半径 '+BANNER.truck.radius+' · 中心伤害 '+BANNER.truck.damage,'AI 接敌或被击毁时引爆 · 燃烧 '+BANNER.truck.fireSeconds+' 秒','对载具伤害 ×'+BANNER.truck.armor,'友军免疫 · 不占战车名额');
 else if(def.effectKind==='banner-mist')stats.push('迫击炮投放 · 墙宽 '+BANNER.mist.width+' · 纵贯全图','预警 '+BANNER.mist.warning+' 秒 · 持续 '+BANNER.mist.seconds+' 秒','敌军视野为 0 · 出雾 '+BANNER.mist.recovery+' 秒渐复 · 散布 ×'+BANNER.mist.spread,'每半秒 '+BANNER.mist.damage+' 伤害 · 减速 30%','黏附 '+BANNER.mist.adhesion+' 秒 · 载具承伤 '+BANNER_VULNERABILITY_LABEL);
 else if(def.effectKind==='banner-flood')stats.push('3 辆铁棺 · 5 辆鬣狗','不占常规装甲名额','开局冷却 '+STEEL_FLOOD_RULES.OPENING_COOLDOWN_SECONDS+' 秒');
 else if(def.model==='Hyena')stats.push(BANNER.HYENA_HP+' 装甲生命','重机枪射程 '+BANNER.HYENA_RANGE+' · 弹速 '+BULLET_SPEEDS.BradleyHMG*BANNER.HYENA_PROJECTILE_SPEED_MULTIPLIER,'单发伤害 +20%','移速 +40% · 停车射速 +20%');
 else if(def.model==='T-62')stats.push(BANNER.IRON_HP+' 装甲生命','主炮 · 同轴机枪 · 遥控机枪','主炮伤害 −10% · 爆炸半径 '+BANNER.IRON_BLAST,'可接管 · 永久驻场');
 else if(def.effectKind==='pacific-transport')stats.push(`${PACIFIC_SUPPORT_RULES.TRANSPORT_CAPACITY} 名步兵`,'无视本阵营人数上限','选择己方上路或下路');
 else if(def.effectKind==='pacific-smoke')stats.push('2 片烟幕',`每片 ${PACIFIC_SUPPORT_RULES.SMOKE_SECONDS} 秒 · 半径 ${PACIFIC_SUPPORT_RULES.SMOKE_RADIUS}`,'友军移速 +20%');
 else if(def.effectKind==='wz10-cover')stats.push(`${WZ10_RULES.AIRCRAFT_COUNT} 架 WZ10 · 覆盖 ${WZ10_RULES.FIRE_SECONDS} 秒`,
  `机炮开火 ${WZ10_RULES.CANNON_BURST_SECONDS} 秒 · 停火 ${WZ10_RULES.CANNON_BURST_PAUSE_SECONDS} 秒`,
  `火箭弹开火 ${WZ10_RULES.BURST_SECONDS.toFixed(2)} 秒 · 停火 ${WZ10_RULES.BURST_PAUSE_SECONDS.toFixed(2)} 秒`,
  `每架机炮最多 ${WZ10_RULES.CANNON_ROUNDS} 发 · 直射火箭弹最多 ${WZ10_RULES.ROCKETS} 枚`,
  `每架携带 ${WZ10_RULES.HEAVY_MISSILES} 枚跟踪导弹 · 离场优先锁定载具`,`默认选区 ${WZ10_RULES.MAX_WIDTH} × ${WZ10_RULES.MAX_DEPTH}`);
 else if(def.model==='ZBL'){
  const canister=WEAPONS.ZBLCanister,pelletDamage=canister.damage.map(damage=>damage/canister.pelletCount).join('–');
  stats.push('2754 装甲生命',`母弹飞行 ${canister.burstDistance} 单位后分裂 · ${canister.pelletCount} 枚随机散布弹丸`,`每枚弹丸基础伤害 ${pelletDamage}`,
   `命中附着火焰 · 步兵 ${INCENDIARY_RULES.INFANTRY_STICK_SECONDS} 秒 · 载具 ${INCENDIARY_RULES.VEHICLE_STICK_SECONDS} 秒`,
   `弹速 ${BULLET_SPEEDS.ZBLCanister} · 射程 ${canister.range}`,`未掉血 ${PACIFIC_FIELD_REPAIR_DELAY} 秒后开始自修`,'应急脱离 · 烟幕整备');
 }
 else if(def.model==='ZTZ100')stats.push('4250 装甲生命',`移速 +${Math.round((PACIFIC_TANK_RULES.SPEED_MULTIPLIER-1)*100)}%`,'主炮 · 同轴机枪 · 遥控机枪','可接管 · 永久驻场',
  `未掉血 ${PACIFIC_FIELD_REPAIR_DELAY} 秒后自修至 90%`);
 else if(def.effectKind==='forcefield')stats.push(`各单位最大生命值的 ${Math.round(def.forcefieldFraction*100)}%`,'即时施放');
 else if(def.effectKind==='allOutAttack')stats.push(`直击伤害 +${Math.round((def.damageMultiplier-1)*100)}%`,`移速 +${Math.round((def.movementMultiplier-1)*100)}%`,`持续 ${def.duration} 秒`,'即时施放 · 本阵营');
 else if(def.attackPattern===SU25_PATTERN){
  const rules=SU25_RULES;
  stats.push(`${rules.PLANES*rules.ROCKETS_PER_PLANE} 枚火箭弹 · 每架扫射 ${rules.RUN_SECONDS} 秒`,`弹速 ${rules.ROCKET_SPEED} / 秒`,
   `爆炸半径 ${rules.ROCKET_RADIUS}`,`默认选区 ${rules.MAX_WIDTH} × ${rules.MAX_DEPTH}`);
 }
 else if(def.attackPattern==='typhoon-cluster'){
  const bombs=A10_RULES.PLANES*TYPHOON_RULES.BOMBS_PER_PLANE;
  stats.push(`${bombs} 枚母弹`,`${bombs*TYPHOON_RULES.BOMBLETS_PER_BOMB} 枚子弹药`,
   `子弹药爆心伤害 ${TYPHOON_RULES.BOMBLET_DAMAGE} · 爆炸半径 ${TYPHOON_RULES.BOMBLET_RADIUS}`,
   `载具伤害 ×${TYPHOON_RULES.BOMBLET_ARMORED_DAMAGE_MULTIPLIER}`,
   `默认选区 ${TYPHOON_RULES.MAX_WIDTH} × ${TYPHOON_RULES.MAX_DEPTH}`);
 }else if(def.attackPattern==='rafale-guided'){
  stats.push(`最多 ${RAFALE_RULES.PLANES*RAFALE_RULES.MISSILES_PER_PLANE} 发`,`搜索半径 ${RAFALE_RULES.SEARCH_RADIUS}`,`首发距中心 ${RAFALE_RULES.FIRST_LAUNCH_LEAD}`,`弹速 ${RAFALE_RULES.MISSILE_SPEED} / 秒`,
   `爆心 ${RAFALE_RULES.DAMAGE}`,`爆炸半径 ${RAFALE_RULES.IMPACT_RADIUS}`,`载具伤害 ×${RAFALE_RULES.VEHICLE_MULTIPLIER}`);
 }else if(def.attackPattern==='thermobaric'){
  stats.push(`${INCENDIARY_RULES.AREAS} 枚温压弹`,`爆燃半径 ${THERMOBARIC_RULES.BURST_RADIUS}`,`冲击半径 ${THERMOBARIC_RULES.RADIUS}`,
   `载具伤害 ×${THERMOBARIC_RULES.VEHICLE_DAMAGE_MULTIPLIER}`,`失能 ${THERMOBARIC_RULES.VEHICLE_DISABLE_SECONDS} 秒`);
 }else if(kind==='armor'){
  if(armorCount>1)stats.push(`每次最多 ${armorCount} 辆`);
  stats.push(`${BRADLEY_RULES.HEALTH} 装甲生命`,`承受 ${Math.round(100*BRADLEY_RULES.BULLET_MULTIPLIER)}% 枪弹伤害`,
   `未掉血 ${TANK_RULES.FIELD_REPAIR_DELAY} 秒后自修至 ${Math.round(100*TANK_RULES.FIELD_REPAIR_CAP)}%`);
  if(airFaction==='us'){
   const damage=WEAPONS.BradleyCannon.damage.map(value=>value*VEHICLE_PASSIVE_RULES.bradleyCannonDamageMultiplier).join('–');
   stats.push(`主炮单发伤害 ${damage}`,`每辆入场发射 ${BRADLEY_MISSILE_RULES.COUNT} 枚导弹`);
  }
  if(airFaction==='eu')stats.push(`主炮 ${WEAPONS.BradleyCannon.rate*VEHICLE_PASSIVE_RULES.cv90CannonRateMultiplier} 发 / 秒`);
  if(airFaction==='ru'){
   const cannon=WEAPONS.BMPTAutocannon,damage=cannon.damage.map(value=>value*cannon.damageMultiplier).join('–');
   stats.push(`机炮伤害 ${damage}`,`爆炸半径 ${cannon.explosiveRadius}`,`机炮弹速 ${BULLET_SPEEDS.BMPTAutocannon}`,`射程 ${cannon.range}`);
  }
 }else if(kind==='tank'){
  stats.push(`${TANK_RULES.HEALTH} 装甲生命`,'主炮 · 同轴机枪 · 遥控机枪');
  stats.push(`补给维修半径 ${tankStationRepairRadius(game)}`,`未掉血 ${TANK_RULES.FIELD_REPAIR_DELAY} 秒后自修至 75%`);
  if(armorConflict)stats.push(`每次最多 ${ARMOR_CONFLICT_RULES.TANK_PER_CALL} 辆（按空余坦克名额）`,'入场后自由机动');
  if(airFaction==='us')stats.push(`每第 ${ABRAMS_PENETRATOR_RULES.INTERVAL} 发为贫铀贯穿弹`,`贯穿弹射程 ${WEAPONS.AbramsCannon.range*ABRAMS_PENETRATOR_RULES.RANGE_MULTIPLIER}，穿透沙袋与木箱`);
 }else if(kind==='steelFlood'){
  stats.push('无视坦克数量上限','抵达中央后自由机动',`开局冷却 ${STEEL_FLOOD_RULES.OPENING_COOLDOWN_SECONDS} 秒`,'AI 在冷却结束后优先攒够 1500 积分');
 }else if(kind==='missile'){
  stats.push('1 枚导弹',`爆炸半径 ${MISSILE_RULES.BLAST_RADIUS}`,`爆心 ${MISSILE_RULES.DAMAGE}`,`载具伤害 ×${MISSILE_RULES.VEHICLE_DAMAGE_MULTIPLIER}`);
 }else if(kind==='a10'){
  const rules=A10_RULES;
  stats.push(`每机 ${rules.CANNON_ROUNDS_PER_PLANE} 发机炮 · ${rules.RUN_SECONDS} 秒`,
   `机炮单发伤害 ${rules.CANNON_DAMAGE} · 弹速 ${rules.CANNON_SPEED} / 秒`,
   `机炮直击载具伤害 ×${rules.CANNON_ARMORED_DAMAGE_MULTIPLIER} · 溅射半径 ${rules.CANNON_SPLASH_RADIUS}`,
   `${rules.PLANES*rules.ROCKETS_PER_PLANE} 枚火箭弹 · 爆心伤害 ${rules.ROCKET_DAMAGE}`,
   `默认选区 ${rules.MAX_WIDTH} × ${rules.MAX_DEPTH}`);
 }else if(kind==='incendiary'){
  stats.push(`${INCENDIARY_RULES.AREAS} 架 F-4E · 每架 ${INCENDIARY_RULES.BOMBS_PER_PLANE} 枚燃烧弹`,
   `每片选区含两个相交火区 · 单圈半径 ${INCENDIARY_RULES.RADIUS}`,`火区 ${INCENDIARY_RULES.GROUND_SECONDS} 秒`,
   `载具附着火焰时武器散布 ×${BURNING_ARMOR_SPREAD_MULTIPLIER}`);
 }else if(game.coalition)stats.push('固定爆点 · 地图横向 75% 处','无需指定地点','对裂城巨兽造成其最大生命值 25% 的伤害','信号塔受威胁时才会自主呼叫');
 else stats.push('固定爆点 · 地图中央','无需指定地点','后续增援照常');
 if(kind==='armor')stats.push('自由机动 · 持续驻场','点击友军战车接管',`每${game.coalition?'阵营':'方'}上限 ${armorSupportLimit(game,team,ownerFaction)} 辆`,
  `补给维修半径 ${tankStationRepairRadius(game)}`,'低于 30% 生命值时由 AI 倒车回己方补给站，修满后返回前线');
 const cooldown=supportCooldownSeconds(game,kind,team,ownerFaction);
 if(cooldown>0)stats.push(`冷却 ${cooldown} 秒`);
 if(kind==='tank')stats.push(`主炮对载具 ×${TANK_TARGET_DAMAGE.vehicle} · 对步兵 ×${TANK_TARGET_DAMAGE.infantry}`);
 return stats;
}
function drawSupport(logistics=false){
 const team=supportTeam(),ownerFaction=coalitionFaction(),account=supportAccount(game,team,ownerFaction),points=account?.points||0;
 const name=ownerFaction?label(FACTIONS[ownerFaction]):'本方';
 $('#support-plan').hidden=!game.front||logistics;
 $('#support-plan').textContent='自动策略 · '+(STRATEGIES[game.config.supportPlan?.style]?.[0]??'均衡调度');
 $('#support-title').textContent=game.state.breakthrough?(team?'防守方':'进攻方')+' · 步兵战术支援':ownerFaction?name+' · 战术支援':'战术支援';
 const {infantry,heavy,bradley,tank}=SUPPORT_POINT_VALUES;
 const line=game.state.frontline,besieged=line?.active&&line.team===team;
 const rate=besieged?FRONTLINE_RULES.COMBAT_RATE:1;
 $('#support-reward-note').textContent=game.state.breakthrough?
  `每 ${BREACH_RULES.INCOME_INTERVAL} 秒 +${BREACH_RULES.INCOME[team]} 分 · 击倒 / 击杀另计`+(team?' · 转移防线 +'+BREACH_RULES.DEFENSE_BUDGET:''):
  game.coalition?`击杀怪物 ${infantry*rate} 分`:
  `击倒／击杀 · 士兵 ${infantry*rate}／${SUPPORT_KILL_POINT_VALUES.infantry*rate} · 重甲兵 ${heavy*rate}／${SUPPORT_KILL_POINT_VALUES.heavy*rate} · 战车 ${bradley*rate} · 坦克 ${tank*rate}`;
 const note=$('#support-bank-note');
 note.dataset.frontline=besieged?'risk':line?.active?'hold':'';
 note.textContent=besieged?'遭封锁 · 战果积分减半':line?.active?
  (line.relief?'封锁奖励暂停':'封锁中 · 每 '+FRONTLINE_RULES.INTERVAL+' 秒 +'+FRONTLINE_RULES.INCOME+' 分'):
  ownerFaction?'各阵营独立结算':'本方全员共享';
 $('#support-balance').textContent=game.training?'∞':points;$('#support-earned').textContent=account?.earned||0;$('#support-spent').textContent=account?.spent||0;
 refreshReserveHints();
 if(logistics){$('#support-title').textContent=ownerFaction?name+' · 战地后勤':'战地后勤';return;}
 const airFaction=supportFaction(game,team,ownerFaction),armorCount=armorVehiclesPerCall(game),armorConflict=game.config.mode==='ArmorConflict';
 $('.support-footnote p').textContent='指定地点的支援在确认后扣分，取消定位不扣分。开启自主呼叫后，AI 会自动选择时机和地点，沿用卡片上的费用和冷却时间。';
 const list=$('#support-cards');list.replaceChildren();
 const entries=Object.entries(breachCatalog(game,team,SUPPORTS));
 // Keep the ultimate in the original nuke slot so preferences and saved orders stay compatible.
 if(armorConflict||game.training)entries.sort(([a],[b])=>Number(a==='nuke')-Number(b==='nuke'));
 for(const [kind,base]of entries){
  if(!allowsTacticalSupport(game.config.mode,kind,game.config.training)||(kind==='nuke'&&game.config.ultimateMode==='off'))continue;
  const def=factionSupportDefinition(game,team,kind,base,ownerFaction);
  const tank=kind==='tank',limitedArmor=kind==='armor',limited=tank||limitedArmor;
  const limit=tank?tankSupportLimit(game,team,ownerFaction):limitedArmor?armorSupportLimit(game,team,ownerFaction):Infinity;
  const count=tank?tankSupportCount(game,team,ownerFaction):limitedArmor?armorSupportCount(game,team,ownerFaction):0;
  const pending=tank?(account?.pending?.filter(p=>p.kind===kind).length||0):0,cooldown=Math.max(0,Math.ceil((account?.readyAt?.[kind]||0)-game.time));
  const card=document.createElement('article');card.className='support-card';card.dataset.kind=kind;
  const heading=document.createElement('div');heading.className='support-card-heading';
  const art=document.createElement('canvas');art.width=160;art.height=76;art.setAttribute('aria-hidden','true');
  if(def.ultimateKind)paintUltimateCard(art,def.ultimateKind,renderer.assets);
  else supportIcon(art,kind,team,ownerFaction,def.effectKind);
  const overview=document.createElement('div');overview.className='support-card-overview';
  const title=document.createElement('div');title.className='support-card-title';
  const name=document.createElement('h3');name.textContent=def.label;
  const price=document.createElement('b');price.textContent=def.cost+' 分';
  const tankName=kind==='steelFlood'?factionSupportDefinition(game,team,'tank',SUPPORTS.tank,ownerFaction).label:'';
  const summary=document.createElement('span');summary.className='support-card-summary';summary.textContent=supportCardSummary(kind,def,armorCount,armorConflict,tankName,game.coalition);
  title.append(name,price);overview.append(title,summary);heading.append(art,overview);card.append(heading);
  const actions=document.createElement('div');actions.className='support-card-actions';
  const armed=kind==='nuke'&&game.state.nuclearStrike?.phase==='armed';
  const limitedNuke=kind==='nuke'&&Number.isFinite(account?.nukeRemaining),nukeSpent=limitedNuke&&account.nukeRemaining===0;
  const status=document.createElement('span');status.className='support-status';
  const available=tank&&armorConflict?tankSupportCallSize(game,team,ownerFaction):limitedArmor?armorSupportCallSize(game,team,ownerFaction):0;
  const readyState=available?`可呼叫 ${available} 辆`:'支援就绪';
  const block=breachBlock(game,team,kind);
  const readyText=block?block:armed?'核弹倒计时 '+Math.ceil(game.state.nuclearStrike.remaining)+' 秒':cooldown?'冷却 '+cooldown+' 秒':points<def.cost?'还差 '+(def.cost-points)+' 积分':readyState;
  status.textContent=limited?`${count>=limit?'已满':tank?'坦克':'战车'} ${count} / ${limit}${pending?' · 待入场 '+pending:''}${count<limit?' · '+readyText:''}`:
   limitedNuke?`剩余 ${account.nukeRemaining} / ${account.nukeLimit} 次 · ${nukeSpent&&!armed?'本局次数已用尽':readyText}`:readyText;
  const button=document.createElement('button');button.type='button';button.dataset.support=kind;
  button.textContent=kind==='nuke'?(armed?'核弹已进入倒计时':nukeSpent?'核弹次数已用尽':`启动核弹 · ${NUCLEAR_RULES.COUNTDOWN_SECONDS} 秒引爆`):def.effectKind==='pacific-transport'?'指定侧翼卸载点':def.effectKind==='pacific-smoke'?'选择两处烟幕落点':def.effectKind==='wz10-cover'?'框选火力覆盖区':def.effectKind==='forcefield'?'部署力场护盾':def.effectKind==='allOutAttack'?'发动全军强攻':
   kind==='steelFlood'?'呼叫钢铁洪流':
   kind==='tank'?(armorConflict?'指定坦克部署点':'指定坦克集结点'):def.attackPattern==='typhoon-cluster'?'框选集束轰炸区':
   def.attackPattern==='rafale-guided'?'指定导弹搜索中心':kind==='a10'?'框选扫射区域':kind==='incendiary'?'选择三片区域':
   kind==='armor'?'指定战车部署点':'指定导弹落点';
  if(def.action)button.textContent=def.action;
  if(def.infantryCall)button.textContent=def.targeted?'指定支援位置':'立即呼叫';
  button.disabled=!!block||armed||nukeSpent||points<def.cost||cooldown>0||(limited&&count>=limit);button.onclick=()=>chooseSupport(kind);
  const label=document.createElement('label');label.className='support-auto';
  const priority=armorConflict&&!game.config.supportPlan&&(kind==='tank'||kind==='armor'),autoLabel=priority?'AI 优先呼叫':'自主呼叫';
  const toggle=document.createElement('input');toggle.type='checkbox';toggle.dataset.autoSupport=kind;
  toggle.checked=priority||!nukeSpent&&account?.autoEnabled?.[kind]===true;toggle.disabled=priority||nukeSpent;
  toggle.setAttribute('aria-label',autoLabel+' '+def.label);
  toggle.onchange=()=>{
   if(!setAutomaticSupport(game,team,kind,toggle.checked,ownerFaction)){
    toggle.checked=account?.autoEnabled?.[kind]===true;
    return;
   }
   journal(game,'automatic',team,kind,toggle.checked,ownerFaction);
   config.automaticSupport=game.config.automaticSupport;
   office.remember(config);
   savePreferences();
  };
  const text=document.createElement('span');text.textContent=autoLabel;label.append(toggle,text);
  if(game.training){label.hidden=true;toggle.disabled=true;price.textContent='免费';}
  actions.append(status,button,label);card.append(actions);
  if(def.ultimateKind)styleUltimateCard(game,account,{card,overview,button,status,actions,points,spent:nukeSpent,team,owner:ownerFaction},
   def,ultimateBlockReason(game,team,ownerFaction),chooseUltimateOrder);

  const details=document.createElement('details');details.className='support-card-details';
  const detailsLabel=document.createElement('summary');detailsLabel.textContent='效果与参数';
  const detailsBody=document.createElement('div');detailsBody.className='support-card-details-body';
  const description=document.createElement('p');description.className='support-card-description';description.textContent=def.effectKind==='banner-runners'?controlsFor(def.description):def.description;
  const facts=document.createElement('small');facts.className='support-card-facts';
  for(const value of supportCardStats(kind,def,game,airFaction,armorCount,armorConflict,team,ownerFaction)){
   const fact=document.createElement('span');fact.textContent=value+' ';facts.append(fact);
  }
  detailsBody.append(description,facts);
  if(def.vehiclePassive?.groups){
   const passive=document.createElement('section');passive.className='support-passive support-tank-passives';
   for(const {condition,skills} of def.vehiclePassive.groups){
    const group=document.createElement('div');group.className='support-passive-group';
    const heading=document.createElement('strong');heading.className='support-passive-condition';heading.textContent=condition;
    const effects=document.createElement('ul');effects.className='support-passive-skills';
    for(const {name,effect} of skills){
     const row=document.createElement('li');
     const label=document.createElement('b');label.className='support-passive-skill';label.textContent=name+'：';
     const description=document.createElement('span');description.textContent=effect;
     row.append(label,description);effects.append(row);
    }
    group.append(heading,effects);passive.append(group);
   }
   detailsBody.append(passive);
  }else if(def.vehiclePassive){
   const passive=document.createElement('section');passive.className='support-passive';
   const passiveTitle=document.createElement('strong');passiveTitle.textContent='被动 · '+def.vehiclePassive.label;
   const effects=document.createElement('ul');
   for(const sentence of def.vehiclePassive.description.split('。').filter(Boolean)){
    const effect=document.createElement('li');effect.textContent=sentence+'。';effects.append(effect);
   }
   passive.append(passiveTitle,effects);detailsBody.append(passive);
  }
  details.append(detailsLabel,detailsBody);card.append(details);list.append(card);
 }
 if(game.state.breakthrough){
  $('#support-feedback').textContent='步兵 '+game.armorConflictInfantryCount(team)+' / '+population(game)+'　重甲兵 '+heavySupportCount(game,team)+' / '+heavySupportLimit(game)+'　'+(team?'防守方后备无限 · 无坦克支援':'后备 '+game.state.reserves[0]+' · 人员支援也消耗后备名额');
  return;
 }
 if(game.training){
  $('#support-reward-note').textContent='演练支援不消耗积分';
  note.textContent='训练专用';
  $('.support-footnote p').textContent='按 B 呼叫支援，点击训练补给清除冷却。训练场不进行自动呼叫。';
  $('#support-feedback').textContent='训练中可免费试用支援。已入场的常驻载具会占用支援名额，重置靶场可清除。';return;
 }
 $('#support-feedback').textContent=`战局已暂停。重甲兵 ${heavySupportCount(game,team,ownerFaction)} / ${heavySupportLimit(game)}。增援车有 ${Math.round(BATTLE_RULES.HEAVY_VEHICLE_CHANCE*100)}% 概率携带重甲兵，抵达己方补给站可更换武器。`;
}
function showDesk(logistics=false,message=''){
 const team=supportTeam(),owner=coalitionFaction(),available=!!logisticsAccount(game,team,owner);
 logistics=available&&logistics;
 supportDialog.dataset.desk=logistics?'logistics':'support';
 $('#support-reserve-control').hidden=logistics||!!game.training;
 $('#logistics-reserve-control').hidden=!logistics;
 $('#reserve').value=String(reservePoints(game.config.supportReserve));
 $('#logistics-reserve').value=String(reservePoints(game.config.logisticsReserve,LOGISTICS_RESERVE));
 $('#desk-tabs').hidden=!available;
 $('#tab-support').setAttribute('aria-pressed',String(!logistics));
 $('#tab-logistics').setAttribute('aria-pressed',String(logistics));
 $('#support-cards').hidden=$('#support-feedback').hidden=$('.support-footnote').hidden=logistics;
 $('#logistics-panel').hidden=!logistics;
 drawSupport(logistics);
 if(logistics){
  $('#lg-feedback').textContent=message||'战局已暂停。确认调用后扣分，返回战场后计时。';
  drawLogistics(game,team,owner,{
   selection:logisticsSelection,
   save(){config.automaticLogistics=game.config.automaticLogistics;office.remember(config);savePreferences();},
   place(key,target){
    const result=game.requestLogistics(team,key,target,owner);
    if(result.ok)journal(game,'logistics',team,key,target,owner);
    if(result.ok)handleBattleEvents(game.events.splice(0));
    const top=supportDialog.scrollTop;
    showDesk(true,result.ok?LOGISTICS[key].label+' · '+result.detail+'　−'+result.cost+' 分':result.reason);
    supportDialog.scrollTop=top;hud();
   },
  });
 }
 supportDialog.scrollTop=0;
}
function openSupport(){return openDesk(false);}
function openLogistics(){return openDesk(true);}
function openDesk(logistics){
 if(game.training?.options.challenge){toast('限时挑战中无法呼叫支援。');return false;}
 if(!started||dialog.open||pauseDialog.open||draft.active||tactics.active||hasResult())return false;if(supportTeam()<0){toast('选择并控制一方后可兑换该方的战术支援。');return false;}
 if(logistics&&!logisticsAccount(game,supportTeam(),coalitionFaction()))return false;
 cancelSupport();closeSupply();clearControls();supportPreviousPause=game.state.paused;
 logisticsSelection={};
 showDesk(logistics);supportDialog.showModal();game.state.paused=true;keys.clear();mouse.down=false;return true;
}
function refreshReserveHints(){
 const team=supportTeam(),owner=coalitionFaction(),points=supportAccount(game,team,owner)?.points||0;
 const floor=reserveFor(game,supportPolicy(game,true,owner),true);
 $('#reserve-hint').textContent='AI 可用 '+Math.max(0,points-floor).toLocaleString('zh-CN')+' 分';
 refreshLogisticsReserve(game,team,owner);
}
function bindReserve(field,key,event,fallback){
 field.oninput=()=>{
  const n=reservePoints(field.value,fallback);
  game.config[key]=config[key]=n;
  journal(game,event,n);office.remember(config);savePreferences();
  refreshReserveHints();
 };
 field.onchange=()=>{field.value=String(reservePoints(game.config[key],fallback));};
}
bindReserve($('#reserve'),'supportReserve','reserve',0);
bindReserve($('#logistics-reserve'),'logisticsReserve','logisticsReserve',LOGISTICS_RESERVE);
function chooseSupport(kind){
 const team=supportTeam(),ownerFaction=coalitionFaction();const catalog=breachCatalog(game,team,SUPPORTS);
 if(!Object.hasOwn(catalog,kind)||!allowsTacticalSupport(game.config.mode,kind,game.config.training)||team<0||(kind==='nuke'&&game.config.ultimateMode==='off'))return;
 const def=factionSupportDefinition(game,team,kind,catalog[kind],ownerFaction);
 if(def.targeted){
  closeSupport(false);supportSelection=null;
  const airRadius=def.attackPattern==='thermobaric'?THERMOBARIC_RULES.RADIUS:def.attackPattern==='rafale-guided'?RAFALE_RULES.SEARCH_RADIUS:INCENDIARY_RULES.RADIUS;
  const radius=bannerMist(def)?0:def.infantryCall?def.radius:def.effectKind==='pacific-smoke'?PACIFIC_SUPPORT_RULES.SMOKE_RADIUS:def.effectKind==='pacific-transport'?100:kind==='tank'||kind==='armor'?75:kind==='missile'?MISSILE_RULES.BLAST_RADIUS:kind==='incendiary'?airRadius:170;
  supportTarget={kind,team,radius,shape:def.shape,effectKind:def.effectKind,attackPattern:def.attackPattern,...(ownerFaction?{ownerFaction}:{})};
  const point={x:game.player?.x??game.width/2,z:game.player?.z??game.depth/2};
  let preview=point;
  if(def.ultimateKind){
   supportTarget.ultimateKind=def.ultimateKind;supportTarget.fixedPoints=[];
   point.x=game.width/2;point.z=game.depth/2;
  }
  if(def.shape==='rectangle')preview=normalizeSupportRectangle(supportTarget,point);
  if(def.shape==='three-circles'||def.shape==='two-circles'){
   supportTarget.areas=[];
   preview=normalizeSupportAreas([point],supportTarget)?.areas[0]??point;
  }
  renderer.supportTarget=def.ultimateKind?ultimatePreview(game,supportTarget,preview,null,ultimateTarget):previewSupportTarget(supportTarget,preview);
  $('#support-target-banner small').textContent='选择期间暂停战斗，确认后才扣除积分';
  $('#support-target-label').textContent=def.label+' · '+def.cost+' 积分';
  const freeArmor=kind==='armor'||kind==='tank'&&game.config.mode==='ArmorConflict';
  $('#support-target-instructions').textContent=def.shape==='rectangle'?'单击使用最大选区 · 左键拖拽调整范围，松开确认 · 右键 / Esc 取消':supportTarget.areas?supportAreaInstructions(1,def.attackPattern):def.effectKind==='pacific-transport'?'在己方半场选择上路或下路卸载点 · 右键 / Esc 取消':def.attackPattern==='rafale-guided'?'左键指定搜索中心 · 导弹优先锁定坦克和装甲车 · 右键 / Esc 取消':freeArmor?'左键指定部署点 · 入场后自由机动 · 右键 / Esc 取消':'左键确认地点 · 右键 / Esc 取消';
  if(def.ultimateKind)$('#support-target-instructions').textContent=ultimateInstructions(supportTarget);
  if(bannerMist(def))$('#support-target-instructions').textContent='左右移动选择位置 · 左键呼叫迫击炮投放毒雾 · 右键 / Esc 取消';
  if(game.state.breakthrough)$('#support-target-instructions').textContent='左键选择当前防区内的位置 · 右键 / Esc 取消';
  $('#support-target-banner').hidden=false;return;
 }
 const result=ownerFaction?game.requestSupport(team,kind,undefined,ownerFaction):game.requestSupport(team,kind);
 if(result.ok){
  journal(game,'support',team,kind,undefined,ownerFaction);
  cancelSupport();handleBattleEvents(game.events.splice(0));
  if(def.effectKind==='forcefield')toast('已为 '+result.affectedUnits+' 个单位部署力场护盾。');
  if(def.effectKind==='allOutAttack')toast('全军强攻 · '+result.affectedUnits+' 个单位获得伤害加成，持续 '+def.duration+' 秒。');
  drawNuclearUI();if(hasResult())hud();
 }else{drawSupport();$('#support-feedback').textContent=result.reason||'暂时无法调用支援。';toast(result.reason||'暂时无法调用支援。');}
}
function chooseUltimateOrder(u,group){
 closeSupport(false);supportSelection=null;
 supportTarget={kind:'nuke',shape:'ultimate',ultimateKind:u.kind,team:u.team,ownerFaction:u.ownerFaction,orderId:u.id,group};
 const point=u.groups?.[group]??u;
 renderer.supportTarget=ultimatePreview(game,supportTarget,point,null,ultimateTarget);
 $('#support-target-label').textContent=ULTIMATE_LABELS[u.kind]+' · 战场指令';
 $('#support-target-instructions').textContent=ultimateInstructions(supportTarget);
 $('#support-target-banner small').textContent='选择期间暂停战斗，本次操作不扣积分';
 $('#support-target-banner').hidden=false;
}
function normalizeSupportRectangle(target,point){
 if(target.attackPattern===WZ10_PATTERN)return normalizeWz10Target(point,game.bounds);
 return normalizeAirstrikeTarget(point,game.bounds,airstrikeTargetRules(target.attackPattern));
}
function supportAreaInstructions(index,attackPattern){
 if(attackPattern==='pacific-smoke')return `左键选择第 ${index} / ${PACIFIC_SUPPORT_RULES.SMOKE_COUNT} 个烟幕落点 · 右键 / Esc 取消`;
 const rings=attackPattern==='thermobaric'?' · 内圈爆燃 / 外圈冲击波':' · 每片投放两枚燃烧弹';
 return `左键选择第 ${index} / ${INCENDIARY_RULES.AREAS} 片区域${rings} · 右键 / Esc 取消`;
}
function normalizeSupportAreas(areas,target){
 return target.attackPattern==='pacific-smoke'?normalizePacificSmoke({areas},game,{partial:true}):
  normalizeIncendiaryTarget({areas},game,{partial:true,attackPattern:target.attackPattern});
}
function previewSupportTarget(target,point){
 if(bannerMist(target))point=bannerWall(game,point.x);
 const error=breachTargetError(game,target.team,target.kind,point);
 if(error)return {...target,...point,error,valid:false};
 const rearBlocked=!airstrikeTargetRearClear(game,target.team,target.kind,target,point);
 return {...target,...point,rearBlocked,...(rearBlocked?{valid:false}:{})};
}
function confirmSupportTarget(){
 if(!supportTarget||!renderer.supportTarget)return;
 if(renderer.supportTarget.error){toast(renderer.supportTarget.error);return;}
 if(renderer.supportTarget.rearBlocked){toast(AIRSTRIKE_REAR_NOTICE);return;}
 const {kind,team,ownerFaction}=supportTarget,{x,z,width,depth}=renderer.supportTarget;
 let target={x,z,width,depth};
 if(supportTarget.ultimateKind){
  target=confirmUltimate(game,supportTarget,renderer.supportTarget);
  if(!target){
   $('#support-target-instructions').textContent=ultimateInstructions(supportTarget);
   renderer.supportTarget.fixed=supportTarget.fixedPoints.length;
   return;
  }
  if(supportTarget.orderId){
   const current=ultimateById(game,supportTarget.orderId);
   const result=current?commandUltimate(game,current,target,supportTarget.group):{ok:false,reason:'本轮支援已结束'};
   if(result.ok){cancelSupport();handleBattleEvents(game.events.splice(0));toast('已下达'+ULTIMATE_LABELS[current.kind]+'指令');}
   else toast(result.reason||'无法下达指令');
   return;
  }
 }
 if(supportTarget.areas){
  const selection=normalizeSupportAreas([...supportTarget.areas,{x,z}],supportTarget);
  if(!selection){$('#support-target-instructions').textContent='区域太接近，请移动瞄准点 · 右键 / Esc 取消';return;}
  if(!airstrikeTargetRearClear(game,team,kind,supportTarget,selection)){toast(AIRSTRIKE_REAR_NOTICE);return;}
  supportTarget.areas=selection.areas;
  const count=supportTarget.attackPattern==='pacific-smoke'?PACIFIC_SUPPORT_RULES.SMOKE_COUNT:INCENDIARY_RULES.AREAS;
  if(selection.areas.length<count){
   renderer.supportTarget={...renderer.supportTarget,areas:selection.areas,valid:false};
   $('#support-target-instructions').textContent=supportAreaInstructions(selection.areas.length+1,supportTarget.attackPattern);
   return;
  }
  target=selection;
 }
 const result=ownerFaction?game.requestSupport(team,kind,target,ownerFaction):game.requestSupport(team,kind,target);
 if(result.ok)journal(game,'support',team,kind,target,ownerFaction);
 if(!result.ok&&(supportTarget.ultimateKind||supportTarget.effectKind==='pacific-transport'||result.reason===AIRSTRIKE_REAR_NOTICE)){toast(result.reason||'暂时无法请求支援。');return;}
 cancelSupport();
 if(result.ok)handleBattleEvents(game.events.splice(0));else toast(result.reason||'暂时无法请求支援。');
}
$('#support-open').onclick=openSupport;
$('#logistics-open').onclick=openLogistics;
$('#tab-support').onclick=()=>showDesk(false);
$('#tab-logistics').onclick=()=>showDesk(true);
$('#close-support').onclick=()=>cancelSupport();supportDialog.addEventListener('cancel',event=>{event.preventDefault();cancelSupport();});

function closeSupply(){if(!supplyDialog.open)return;supplyDialog.close();game.state.paused=supplyPreviousPause;keys.clear();mouse.down=false;}
function drawSupply(){
 const u=game.player;if(!u)return;const list=$('#supply-weapons');list.replaceChildren();
 $('#supply-summary').textContent=`${label(FACTIONS[u.faction])} · 当前装备 ${label(WEAPONS[u.weapon])} · ${(u.supplyReadyAt||0)>game.time?'物资补给冷却 '+Math.ceil(u.supplyReadyAt-game.time)+' 秒':'物资补给就绪'}`;
 for(const key of game.supplyWeapons(u)){
  const w=WEAPONS[key],button=document.createElement('button');button.type='button';button.dataset.weapon=key;button.className='weapon-option';button.disabled=key===u.weapon;
  const art=document.createElement('canvas');art.width=96;art.height=64;art.setAttribute('aria-hidden','true');const ctx=art.getContext('2d'),spriteKey=`${u.faction}/Arms/${key}`,f=renderer.frame(spriteKey,'idle',0);ctx.imageSmoothingEnabled=false;
  if(w.heavyOnly){ctx.save();ctx.translate(40,32);drawHeavyWeaponGraphic(ctx,key);ctx.restore();}
  else if(f){const src=renderer.spriteTexture(spriteKey,f);ctx.drawImage(src.image,src.x+20,src.y+20,f.w-20,34,0,0,96,64);}button.append(art);
  const title=document.createElement('b');title.textContent=label(w);button.append(title);const detail=document.createElement('small');
  detail.textContent=key===u.weapon?'已装备':key==='HeavyFlamethrower'?'近距离喷焰 · 命中后持续燃烧':key==='HeavyRPG'?'单发装填 · 装甲直击伤害更高':w.melee?'近战装备':`${game.magazineCapacity(u,key)} 发弹匣${w.shotgun?' · 每发 5 弹丸':''}`;button.append(detail);
  button.onclick=()=>{if(game.changeWeaponAtSupply(u,key)){journal(game,'weapon',key);closeSupply();toast('已换装 '+label(w));}else toast('暂时无法换装，请稍后再试。');};list.append(button);
 }
}
function openSupply(){cancelDirected();cancelSupport();const u=game.player;if(!u||!game.supplyWeapons(u).length)return false;closeCommand();if(resupplyAtStation(game,u))journal(game,'reload');handleBattleEvents(game.events.splice(0));supplyPreviousPause=game.state.paused;game.state.paused=true;keys.clear();mouse.down=false;drawSupply();supplyDialog.showModal();return true;}
$('#close-supply').onclick=closeSupply;$('#resupply-now').onclick=()=>{if(resupplyAtStation(game,game.player)){journal(game,'reload');toast('物资已补充');}else toast('物资已满或补给正在冷却');handleBattleEvents(game.events.splice(0));drawSupply();};supplyDialog.addEventListener('cancel',event=>{event.preventDefault();closeSupply();});
function selectOrder(kind){command.selected=kind;for(const button of wheel.querySelectorAll('[data-order]'))button.classList.toggle('selected',button.dataset.order===kind);}
function sendOrder(kind,point){
 const payload={...point,queue:!!point?.queue};
 if(game.front?.selecting||game.front?.selection.length)payload.ids=game.front.selection.slice();
 const count=game.issueOrder(game.player,kind,payload),last=game.fieldSupport.lastOrder;
 if(count)journal(game,'order',kind,payload);
 const vehicles=count?(last?.tankCount||0)+(last?.armorCount||0):0;
 const detail=count?count+' 个单位响应'+(vehicles?'，含 '+vehicles+' 辆装甲':''):payload.ids&&!payload.ids.length?'当前编队为空，按 0 取消选择':kind==='focus'?'请选择可见敌人，并确保选区内有机动友军':kind==='rescue'?'选兵范围内没有携带医疗包的机动步兵':'选区内暂无可响应的机动队友';
 const message=(payload.queue?'追加 · ':'')+(orderLabels[kind]??TEAM_TASKS[kind])+' · '+detail;
 toast(message);return message;
}
function closeCommand(send=false,queue=false){
 const kind=command.selected,leaderId=command.leaderId;
 command.pressedAt=0;command.open=false;command.leaderId=null;wheel.hidden=true;selectOrder(null);
 if(!send||!kind||game.player?.id!==leaderId)return;
 if(!POINT_ORDERS.includes(kind)){sendOrder(kind,{queue});return;}
 directed={kind,leaderId,queue};mouse.down=false;
 const note=$('#order-hint');note.hidden=false;
 note.textContent=orderLabels[kind]+'　·　左键'+(kind==='focus'?'选择可见敌人':'指定地点')+'　/　右键或 Esc 取消';
}
function openCommand(){
 const leader=game.player;
 if(!canCommandUnit(leader)||dialog.open||pauseDialog.open||supplyDialog.open||supportDialog.open||supportTarget||game.state.paused||hasResult())return;
 const rect=canvas.getBoundingClientRect(),p=renderer.project(leader.x,leader.z,leader.kind==='tank'||leader.persistentArmor?115:65);
 command.x=Math.max(186,Math.min(window.innerWidth-186,rect.left+p.x));command.y=Math.max(172,Math.min(window.innerHeight-172,rect.top+p.y));
 command.leaderId=leader.id;command.open=true;wheel.style.left=command.x+'px';wheel.style.top=command.y+'px';wheel.hidden=false;mouse.down=false;selectOrder(null);
}
window.addEventListener('pointermove',event=>{if(!command.open)return;const dx=event.clientX-command.x,dy=event.clientY-command.y;if(Math.hypot(dx,dy)<38){selectOrder(null);return;}const angle=Math.atan2(dy,dx),candidates=orderKeys.map((key,i)=>[key,angles[i]]);candidates.sort((a,b)=>Math.abs(Math.atan2(Math.sin(angle-a[1]),Math.cos(angle-a[1])))-Math.abs(Math.atan2(Math.sin(angle-b[1]),Math.cos(angle-b[1]))));selectOrder(candidates[0][0]);});
for(const button of wheel.querySelectorAll('[data-order]'))button.addEventListener('click',event=>{selectOrder(button.dataset.order);closeCommand(true,event.shiftKey);keys.delete('KeyQ');});
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');toastUntil=performance.now()+3500;}
function isKey(...codes){return codes.some(code=>keys.has(code));}
function input(){
 const u=game.player,grenade=!isBannerAssaultUnit(u)&&isKey('KeyG');
 const dive=pendingDiveId!=null&&pendingDiveId===u?.id;
 pendingDiveId=null;
 const aim=mouse.valid?(!grenade&&renderer.aimWorldAt?renderer.aimWorldAt(mouse.x,mouse.y):renderer.screenToWorld(mouse.x,mouse.y)):
  {x:(u?.x??0)+(u?.facing??1)*500,z:u?.z??game.depth/2};
 if(mouse.valid&&!grenade)aim.viewX=renderer.camera.x;
 if(command.open||directed||tactics.active||supportTarget||supportDialog.open)return {keys:new Set(),aim};
 return {keys,up:isKey('KeyW','ArrowUp'),down:isKey('KeyS','ArrowDown'),left:isKey('KeyA','ArrowLeft'),right:isKey('KeyD','ArrowRight'),crouch:isKey('KeyC','ControlLeft','ControlRight'),fire:mouse.down,melee:dive||isKey('Space'),reload:isKey('KeyR'),heal:isKey('KeyH'),rescue:isKey('KeyE'),interact:isKey('KeyF'),grenade,aim};
}
function hasResult(){return game.state.winner!==null&&game.state.winner!==undefined&&game.state.winner!=='';}
function openSettings(){if(room.playing||office.active)return;if(started)void room.save();if(draft.active||guide.open)return;if(pauseDialog.open)closePause();if(dialog.open)return;ambience.stop();tactics.close();cancelSupport();closeSupply();clearControls();$('#close-settings').hidden=!started;descriptions();previousPause=game.state.paused;game.state.paused=true;keys.clear();mouse.down=false;if(!dialog.open)dialog.showModal();}
function closeSettings(){dialog.close();game.state.paused=previousPause;}
$('#setup').onclick=openSettings;$('#close-settings').onclick=()=>{if(started)closeSettings();else toast('先选择阵营与模式，点击部署开始。');};
dialog.addEventListener('cancel',event=>{if(!started)event.preventDefault();else game.state.paused=previousPause;});
form.addEventListener('submit',event=>{
 event.preventDefault();
 const {mode:inputMode,map,armorMap,leftFaction,rightFaction,weapon=$('#weapon').value,playerTeam,playerLane,weather}=Object.fromEntries(new FormData(form));
 const mode=normalizeMode(inputMode),coalition=mode==='Monster';
 preferences.battleMap=Number($('#map').value);
 preferences.armorMap=Number($('#armor-map').value);
 config=normalizeFactionConfig({mode,weather,ultimateMode:$('#ultimate-mode').value||'faction',supportReserve:config.supportReserve??0,map:battlefieldForMode(mode,mode==='ArmorConflict'?armorMap:map).id,leftFaction,rightFaction,weapon,playerLane:Number(playerLane),automaticSupport:config.automaticSupport,automaticLogistics:config.automaticLogistics,
  coalitionLanes:monsterLaneFields.map(field=>field.value),playerTeam:coalition?0:Number(playerTeam),seed:Math.floor(Date.now()%1e9)});
 setMonsterLanes(config.coalitionLanes);
 descriptions();start();
});
let rangePaused=false;
function loadRange(opts){
 config=normalizeFactionConfig({mode:'Battle',map:1,training:true,ultimateMode:'faction',playerTeam:0,drill:opts,
  leftFaction:opts.leftFaction,rightFaction:opts.rightFaction,weapon:opts.weapon||'AK',weather:'clear',supportReserve:0,seed:290});
 start();
}
const rangeUI=trainingUI(game,{
 restart:loadRange,
 weaponInfo(role,weapon,faction,range){
  if(role==='leviathan'||role==='armor'&&faction==='US'){
   const w=WEAPONS.BradleyCannon,rate=Number((w.rate*VEHICLE_PASSIVE_RULES.bradleyHoldingRateMultiplier).toFixed(2));
   const prefix=role==='leviathan'?'每门侧炮':'布莱德利主炮';
   return prefix+' · 移动 '+w.rate+' / 停稳 '+rate+' 发/秒 · 弹速 '+BULLET_SPEEDS.BradleyCannon+' · 射程 '+w.range;
  }
  if(!['rifle','heavy'].includes(role)||!WEAPONS[weapon])return '';
  const w=WEAPONS[weapon];
  return '弹匣 '+game.magazineCapacity({faction},weapon)+' 发 · 射程 '+w.range+' · '+(w.range<range?'靶位较远，请向前移动再开火':'重新布靶会清空本轮统计');
 },
 refill(){if(refillTraining(game)){hud();toast('弹药和消耗品已补满，支援冷却已清除。');}},
 clear(){
  if(!game.training||game.training.options.challenge)return;
  loadRange({...game.training.options,diagnostics:game.training.diagnostics});
  toast('靶位、支援和训练数据已重置。');
 },
 pause(){rangePaused=game.state.paused;clearControls();game.state.paused=true;},
 resume(){clearControls();game.state.paused=rangePaused;},
 exit:openSettings,support:openSupport
});
$('#open-training').onclick=()=>loadRange({leftFaction:$('#left-faction').value,rightFaction:$('#right-faction').value,weapon:$('#weapon').value});
function rangeBest(t){
 if(!t.options.challenge)return;
 const key=trainingKey(t.options),scores=preferences.rangeBest??={};
 t.best=Number(scores[key])||0;
 if(t.phase==='complete'&&!t.settled){
  t.settled=true;
  if(t.stats.score>t.best){
   t.best=scores[key]=t.stats.score;
   const names=Object.keys(scores);
   if(names.length>200)delete scores[names[0]];
   savePreferences();
  }
 }
}
function start(loaded=null){
 rangeUI.close();const wasRange=!!game.training;
 if(!loaded){config.scene={...preferences.scene};prepareBattle(config,preferences);}
 else config=structuredClone(loaded.data.game.config);
 tactics.squads.reset();room.cinema(false);draft.close();tactics.close();closePause(false);accumulator=0;renderer.detailDrop=0;cancelSupport();supportNotices.reset();readyNoticeSignature='';$('#support-ready-notices').replaceChildren();$('#support-ready-notices').hidden=true;battleFeed.replaceChildren();pointsNotice=null;closeSupply();closeCommand();const previousMap=game.map;
 game.config={};game.restart(config);
 if(loaded)restore(game,loaded.data);
 room.begin(loaded?.tape);renderer.syncNuclearZoom();if(previousMap!==game.map&&(ARMOR_BATTLEFIELDS.includes(previousMap)||ARMOR_BATTLEFIELDS.includes(game.map)||previousMap===MONSTER_BATTLEFIELD&&!game.coalition))renderer.camera.zoom=1;audio.updateVoices(game,speed);drawNuclearUI();game.state.paused=false;started=true;keys.clear();mouse.down=false;mouse.valid=false;renderer.pointer={x:-100,y:-100};renderer.camera.follow=renderer.camera.followPlayer=true;renderer.camera.x=game.player?.x??(game.state.breakthrough?game.map.breakthrough.lines[0]-400:game.width/2);renderer.camera.z=game.player?.z??game.depth/2;dialog.close();$('#result').hidden=true;audio.unlock();handleBattleEvents(game.events.splice(0));ambience.update(game,renderer.camera,!document.hidden);void music.unlock();savePreferences();
 const interactActions=game.coalition?'依靠掩体 / 补给换枪':'依靠掩体 / 操作 PK / 补给换枪';
 $('#interact-hint').textContent=game.state.breakthrough?'爆破 / 拆弹 / 补给':game.coalition?'掩体 / 补给':'掩体 / 机枪 / 补给';
 $('#battle-report').open=false;
 if(game.training){
  const {options,origin}=game.training;
  const zoom=Math.min(.77,1570/(options.range+965),1.45*renderer.height/Math.max(renderer.width,1));
  renderer.camera.zoom=Math.max(.4,zoom);
  const lead=Math.min(options.range*.51,1760*.262/renderer.camera.zoom);
  renderer.camera.x=origin.x+lead;renderer.camera.z=origin.z;
  rangeBest(game.training);
 }else if(wasRange)renderer.camera.zoom=1;
 $('#arena').classList.toggle('practice-active',!!game.training);
 $('#training-range-panel').hidden=!game.training;hud();
 if(loaded){
  if(game.state.growth?.offer)draft.open();
  toast('进度已载入 · '+battleClock(Math.floor(game.time)));return;
 }
 toast(controlsFor(game.state.breakthrough?(supportTeam()===-1?'自由观战 · WASD 平移 · 单击步兵接管':supportTeam()?'守住两个目标 · 进入任务圈按住 F 拆弹 4 秒':'两个目标顺序自由 · 进入任务圈按住 F 安放 3 秒'):game.training?(game.training.options.challenge?'首次开火开始计时，60 秒后结算。':'点击训练设置更换课目和装备，V 切换诊断，M 返回部署。'):('F '+interactActions+'。长按 Q 下令，长按 Tab 查看战术地图。')));
}
$('#again').onclick=()=>{config.seed=(config.seed+1)%1e9;start();};$('#result-setup').onclick=openSettings;
$('#pause').onclick=()=>{if(pauseDialog.open)closePause();else openPause();};
$('#speed').onclick=()=>{speed=speed===1?2:speed===2?3:1;$('#speed').textContent=speed+'×';};
$('#sound').textContent=audio.enabled?'声音 ON':'声音 OFF';$('#sound').onclick=()=>{audio.enabled=!audio.enabled;music.setMuted(!audio.enabled);audio.unlock();ambience.update(game,renderer.camera,started&&!dialog.open&&!document.hidden);if(audio.enabled)void music.unlock();savePreferences();$('#sound').textContent=audio.enabled?'声音 ON':'声音 OFF';};
const room=recordRoom(game,renderer,preferences,{
 audio,ambience,savePreferences,refreshSlot:()=>office.refreshSlot(),warn:toast,present,clear:clearControls,
 load:slot=>{$('#field-hub').close();start(slot);}
});
const office=fieldOffice(game,renderer,preferences,{
 room,save:savePreferences,config:()=>config,refresh:()=>drawSupport(),
 options(){
  const team=supportTeam(),owner=coalitionFaction(),account=supportAccount(game,team,owner),entries=[];
  for(const [key,base] of Object.entries(breachCatalog(game,team,SUPPORTS))){
   if(!allowsTacticalSupport(game.config.mode,key)||!(key in account.autoEnabled)||(key==='nuke'&&game.config.ultimateMode==='off'))continue;
   entries.push([key,{label:factionSupportDefinition(game,team,key,base,owner).label,enabled:account.autoEnabled[key]}]);
  }
  return Object.fromEntries(entries);
 }
});
window.addEventListener('keydown',event=>{
 if(rangeUI.open)return;
 if(office.capture(event))return;
 const code=office.command(event.code);
 if(room.playing){room.key(code,event,true);return;}
 if(guide.open)return;
 if(!dialog.open&&started&&!hasResult()&&!pauseDialog.open&&!draft.active&&!supportDialog.open&&!supplyDialog.open&&!supportTarget){
  if((code==='F8'||renderer.cinema&&code==='Escape')&&!event.repeat){event.preventDefault();room.cinema(!renderer.cinema);return;}
  if(!command.open&&!directed&&game.front&&/^Digit[0-5]$/.test(code)){
   event.preventDefault();
   if(!event.repeat)toast(tactics.squads.recall(Number(code.at(-1)),event.ctrlKey));
   return;
  }
 }
 if(draft.active){if(!event.repeat)draft.key(code);if(code==='Escape')event.preventDefault();return;}
 if(tactics.active){
  if(code==='Tab'||code==='Escape'){
   event.preventDefault();if(code==='Escape'||!holdMap&&!event.repeat){tabAt=null;holdMap=false;tactics.close();}
  }
  return;
 }
 if(directed&&['KeyQ','Escape'].includes(code)){event.preventDefault();if(!event.repeat)cancelDirected();return;}
 if(pauseDialog.open){if(!event.repeat&&['Escape','KeyP'].includes(code)){event.preventDefault();closePause();}else if(!event.repeat&&code==='KeyM'){event.preventDefault();openSettings();}return;}
 if(supportDialog.open){
  if(['Escape','KeyB','KeyL'].includes(code)){
   event.preventDefault();
   if(!event.repeat){
    const logistics=code==='KeyL';
    if(code==='Escape'||logistics===(supportDialog.dataset.desk==='logistics'))cancelSupport();
    else if(!logistics||!$('#desk-tabs').hidden)showDesk(logistics);
   }
  }
  return;
 }
 if(supportTarget){event.preventDefault();if(!event.repeat&&['Escape','KeyB'].includes(code))cancelSupport();return;}
 if(!event.repeat&&['KeyB','KeyL'].includes(code)&&started&&!dialog.open){event.preventDefault();openDesk(code==='KeyL');return;}
 if(supplyDialog.open){if(['Escape','KeyF'].includes(code)){event.preventDefault();if(!event.repeat)closeSupply();}return;}
 if(dialog.open){if(code==='KeyM'&&started&&!event.repeat&&event.target.tagName!=='SELECT')closeSettings();return;}
 if(!event.repeat&&code==='KeyV'&&game.training&&!dialog.open){
  game.training.diagnostics=!game.training.diagnostics;event.preventDefault();return;
 }
 if(!event.repeat&&code==='KeyF'&&started&&!dialog.open&&!game.player?.covering&&!game.player?.mounted&&openSupply()){event.preventDefault();return;}
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(code))event.preventDefault();
 if(code==='KeyQ'){event.preventDefault();if(!event.repeat&&started&&!dialog.open)command.pressedAt=performance.now();}
 if(command.open&&/^Digit[1-7]$/.test(code)){selectOrder(orderKeys[Number(code.slice(-1))-1]);return;}
 if(!event.repeat&&code==='KeyM'){if(dialog.open&&started)closeSettings();else openSettings();return;}
 if(!event.repeat&&code==='Escape'&&!dialog.open){event.preventDefault();openPause();return;}
 if(!event.repeat&&code==='KeyP')$('#pause').click();
 if(code==='Tab'&&!dialog.open){
  if(!event.repeat&&!game.state.paused&&!hasResult()&&started)tabAt=performance.now();
  return;
 }
 // Keep a short Space tap even when it starts and ends between simulation steps.
 if(code==='Space'&&!event.repeat&&!game.state.paused&&!tactics.active&&!command.open&&game.player?.supportRole==='runner'){
  pendingDiveId=game.player.id;
 }
 keys.add(code);audio.unlock();if(started)void music.unlock();
});
function shortTab(){
  const previous=game.player;releaseAssaultInput();game.spectate?.();journal(game,'free');
  const hint=game.coalition?'点击'+label(FACTIONS[coalitionFaction()])+'单位接管。':'点击友军可以接管。';
  const handoff=game.config.mode==='ArmorConflict'?'坦克已交还 AI 自由机动。':'已将坦克当前位置设为集结点。';
  toast((isBannerAssaultUnit(previous)?'已恢复自动追击。':previous?.persistentArmor?'战车已交还 AI 自由机动。':previous?.kind==='tank'?handoff:'已进入观战。')+hint);
}
window.addEventListener('keyup',event=>{
 const code=office.command(event.code);
 if(room.playing){room.key(code,event,false);return;}
 keys.delete(code);
 if(code==='Tab'&&tabAt!==null){
  const short=performance.now()-tabAt<210;tabAt=null;
  if(tactics.active&&holdMap)tactics.close();
  else if(short&&!tactics.active&&!game.state.paused&&!hasResult())shortTab();
  holdMap=false;
 }
 if(code==='KeyQ')closeCommand(command.open,event.shiftKey);
});
function pauseOnBlur(){
 if(room.playing){room.blur();return;}
 if(office.active)return;
 clearControls();tactics.close();supportSelection=null;
 if(started&&!hasResult()&&!game.state.paused&&!draft.active&&!dialog.open)openPause();
}
window.addEventListener('blur',pauseOnBlur);
document.addEventListener('visibilitychange',()=>{if(document.hidden){ambience.stop();pauseOnBlur();}});
let squadDrag;
function cancelSquadDrag(){squadDrag=null;$('#drag-squad').hidden=true;}
function drawSquadDrag(e){
 if(!squadDrag)return;
 const box=$('#drag-squad'),r=canvas.getBoundingClientRect();
 const {x,y}=squadDrag,dx=e.clientX-x,dy=e.clientY-y;
 Object.assign(box.style,{left:Math.min(x-r.left,e.clientX-r.left)+'px',top:Math.min(y-r.top,e.clientY-r.top)+'px',
   width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'});
 box.hidden=false;
}
function supportPointer(event){
 if(event.target===miniCanvas){
  const b=miniCanvas.getBoundingClientRect();
  return {x:Math.min(1,Math.max(0,(event.clientX-b.left)/b.width))*game.width,z:Math.min(1,Math.max(0,(event.clientY-b.top)/b.height))*game.depth};
 }
 const r=canvas.getBoundingClientRect();mouse.x=event.clientX-r.left;mouse.y=event.clientY-r.top;mouse.valid=true;const point=renderer.screenToWorld(mouse.x,mouse.y);return {x:Math.max(0,Math.min(game.width,point.x)),z:Math.max(0,Math.min(game.depth,point.z))};}
function moveSupportTarget(event){
 if(!supportTarget)return;const p=supportPointer(event);let area=p;
 if(supportTarget.ultimateKind){
  const a=supportSelection,drag=a&&Math.hypot(event.clientX-a.clientX,event.clientY-a.clientY)>8;
  renderer.supportTarget=ultimatePreview(game,supportTarget,p,drag?a:null,ultimateTarget);return;
 }
 if(supportTarget.effectKind==='pacific-transport')area={...p,z:p.z<=game.depth/2?Math.min(p.z,game.depth*.38):Math.max(p.z,game.depth*.62)};
 if(supportTarget.shape==='rectangle'){
  const a=supportSelection,dragged=a&&Math.hypot(event.clientX-a.clientX,event.clientY-a.clientY)>8;
  area=normalizeSupportRectangle(supportTarget,dragged?{x:(a.x+p.x)/2,z:(a.z+p.z)/2,
   width:Math.max(1,Math.abs(p.x-a.x)),depth:Math.max(1,Math.abs(p.z-a.z))}:p);
 }
 if(supportTarget.areas){
  area=normalizeSupportAreas([p],supportTarget)?.areas[0]??p;
  const valid=!!normalizeSupportAreas([...supportTarget.areas,area],supportTarget);
  renderer.supportTarget=previewSupportTarget(supportTarget,{...area,valid});return;
 }
 renderer.supportTarget=previewSupportTarget(supportTarget,area);
}
canvas.addEventListener('pointermove',event=>{if(room.playing)return;supportPointer(event);drawSquadDrag(event);if(supportTarget)moveSupportTarget(event);});
canvas.addEventListener('pointerdown',event=>{
 if(room.playing){
  if(event.button===0){const box=canvas.getBoundingClientRect();room.point(event.clientX-box.left,event.clientY-box.top);}
  event.stopImmediatePropagation();return;
 }
 if(game.front&&event.ctrlKey&&event.button===0&&!directed&&!supportTarget&&!command.open&&!game.state.paused&&!hasResult()){
  event.stopImmediatePropagation();event.preventDefault();
  squadDrag={x:event.clientX,y:event.clientY,start:supportPointer(event),add:event.shiftKey};
  mouse.down=false;captureDrag(canvas,event);return;
 }
 if(!directed)return;
 event.stopImmediatePropagation();event.preventDefault();renderer.drag=null;mouse.down=false;
 if(event.button===0&&directed.leaderId===game.player?.id){
  const p=supportPointer(event),unit=directed.kind==='focus'?renderer.pickUnit(mouse.x,mouse.y,{enemiesOnly:true}):null;
  sendOrder(directed.kind,{...(unit?{x:unit.x,z:unit.z,targetId:unit.id}:p),queue:event.shiftKey||directed.queue});
 }
 cancelDirected();
},true);
canvas.addEventListener('pointerdown',event=>{
 if(supportTarget){event.preventDefault();if(event.button===2){cancelSupport();return;}if(event.button===0){if(supportTarget.shape==='rectangle'){supportSelection={...supportPointer(event),clientX:event.clientX,clientY:event.clientY};captureDrag(canvas,event);moveSupportTarget(event);}else{moveSupportTarget(event);confirmSupportTarget();}}return;}
 if(dialog.open||pauseDialog.open||supplyDialog.open||supportDialog.open||!started||command.open)return;audio.unlock();void music.unlock();if(event.button!==0)return;
 const rect=canvas.getBoundingClientRect();mouse.x=event.clientX-rect.left;mouse.y=event.clientY-rect.top;mouse.valid=true;renderer.pointer={x:mouse.x,y:mouse.y};
 const candidate=renderer.pickUnit(mouse.x,mouse.y),u=game.player;
 if(candidate&&candidate!==u&&game.takeControl(candidate.id)){
  journal(game,'take',candidate.id);
  config.playerTeam=candidate.team;renderer.camera.follow=renderer.camera.followPlayer=true;mouse.down=false;
  pendingDiveId=null;
  if(candidate.trainingStand){toast('已接管训练单位');hud();return;}
  const hint=isBannerAssaultUnit(candidate)
   ?(candidate.bannerTruck?'已接管死亡快车。':'已接管亡命冲锋。空格飞扑引爆，')+'长按左键 '+BANNER.HOLD_SECONDS+' 秒引爆。'
   :candidate.persistentArmor?'已接管战车。左键开火，长按 Q 下令。':candidate.kind==='tank'?'已接管坦克。左键主炮＋同轴，长按 Q 下令。':'已接管士兵 '+candidate.id;
  const handoff=game.config.mode==='ArmorConflict'?'上一辆坦克已交还 AI 自由机动。':'已将上一辆坦克的当前位置设为集结点。';
  toast(controlsFor(u?.persistentArmor?'上一辆战车已交还 AI 自由机动。'+hint:u?.kind==='tank'?handoff+hint:hint));return;
 }
 mouse.down=true;
});
window.addEventListener('pointerup',event=>{
 if(room.playing)return;
 if(squadDrag&&event.button===0){
  const a=squadDrag.start,b=supportPointer(event);
  tactics.squads.pick({minX:Math.min(a.x,b.x)-15,maxX:Math.max(a.x,b.x)+15,minZ:Math.min(a.z,b.z)-30,maxZ:Math.max(a.z,b.z)+55},squadDrag.add);
  toast(controlsFor('已选 '+game.front.selection.length+' 个单位 · Ctrl + 数字编队，长按 Q 下令'));cancelSquadDrag();
 }
 if(event.button===0){mouse.down=false;const u=game.player;if(isBannerAssaultUnit(u)&&u.detonateHold){journal(game,'release');u.detonateHold=0;}}if(event.button===0&&supportTarget&&supportSelection){moveSupportTarget(event);supportSelection=null;confirmSupportTarget();}});canvas.addEventListener('pointercancel',()=>{cancelSquadDrag();supportSelection=null;releaseAssaultInput();});canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('wheel',event=>{event.preventDefault();renderer.zoom?.(event.deltaY);},{passive:false});
window.addEventListener('resize',()=>renderer.resize());renderer.resize();
function names(){return game.coalition?['三方联军','怪物群']:[label(FACTIONS[config.leftFaction])||config.leftFaction,label(FACTIONS[config.rightFaction])||config.rightFaction];}
const stateNames={idle:'待命',walk:'移动',run:'移动',drive:'驾驶',fire:'射击',reload:'装填',melee:'近战',wounded:'重伤 · 等待救援',death:'阵亡',heal:'医疗',victory:'胜利欢呼',ride:'运输中',riding:'运输中',mounted:'操控机枪',crouch:'蹲伏'};
function battleClock(seconds){
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function drawSignalStatus(tower,time){
 const status=$('#signal-integrity');
 status.hidden=!tower;
 if(!tower)return;
 const hp=Math.ceil(Math.max(0,tower.hp)),fraction=Math.min(1,hp/tower.maxHp);
 const progress=$('#tower-integrity-track');
 progress.setAttribute('aria-valuemax',tower.maxHp);
 progress.setAttribute('aria-valuenow',hp);
 $('#tower-hp').textContent=`${hp} / ${tower.maxHp}`;
 $('#tower-integrity-fill').style.width=`${fraction*100}%`;
 status.dataset.level=hp===0?'lost':fraction<=.25?'critical':fraction<=.55?'damaged':'ready';
 status.dataset.hit=String(hp>0&&time-(tower.lastHitAt??-Infinity)<.2);
 const remaining=Math.max(0,Math.ceil(tower.endsAt-time));
 $('#objective').textContent=hp===0?'信号塔失守':tower.spawnClosed?'清剿剩余怪物':`坚守 ${battleClock(remaining)}`;
}
function drawBossStatus(boss){
 const status=$('#boss-status');
 status.hidden=!boss;
 if(!boss)return;
 const hp=Math.ceil(boss.hp),track=$('#boss-track'),action=$('#boss-action');
 status.dataset.phase=String(boss.bossPhase);
 $('#boss-name').textContent=HORDE_BOSS_RULES.LABEL;
 $('#boss-phase').textContent=boss.bossPhase===2?'狂暴':'进攻';
 action.hidden=!boss.bossStrike;
 action.textContent=boss.bossStrike?.label??'';
 $('#boss-hp').textContent=`${hp} / ${boss.maxHp}`;
 track.setAttribute('aria-valuemax',boss.maxHp);
 track.setAttribute('aria-valuenow',hp);
 $('#boss-fill').style.width=`${100*hp/boss.maxHp}%`;
}
function drawTrainingPanel(){
 const training=game.training;
 if(!training)return;
 const outcomes={direct:'直击',ricochet:'跳弹',intercept:'主动防御拦截',cover:'掩体拦截',airburst:'在飞行终点引爆',miss:'未命中'};
 const contact=training.lastContact,damage=training.lastDamage;
 $('#training-state').textContent=training.diagnostics?'诊断开启':'诊断关闭';
 $('#training-contact').hidden=$('#training-damage').hidden=!training.diagnostics;
 const names={AbramsCannon:'坦克主炮',AbramsCoax:'同轴机枪',AbramsRemote:'遥控机枪',
  BradleyHMG:'车载重机枪',BradleyCannon:game.player?.ultimateKind==='leviathan'?'利维坦侧炮':game.player?.supportFaction==='eu'?'CV90 主炮':'布莱德利主炮'};
 $('#training-contact').textContent=contact?`${names[contact.weapon]||label(WEAPONS[contact.weapon])||contact.weapon} · ${outcomes[contact.outcome]}`:'等待开火';
 const source=damage?.kind==='blast'?(damage.direct?'直击爆炸':'爆炸波及'):damage?.kind==='burn'?'燃烧':damage?.kind==='melee'?'近战':'弹体命中';
 $('#training-damage').textContent=damage?`最近一次伤害 ${damage.damage.toFixed(1)} HP · ${source}`:'等待命中目标';
}
function drawFrontlineStatus(team){
 const bar=$('#frontline-status'),view=!hasResult()&&frontlineStatus(game.state.frontline,team);
 if(!view){if(!bar.hidden)bar.hidden=true;return;}
 const label=$('#frontline-label'),hint=$('#frontline-hint');
 bar.hidden=false;
 if(label.textContent!==view.label)label.textContent=view.label;
 if(hint.textContent!==view.hint)hint.textContent=view.hint;
 bar.dataset.tone=view.tone;
 bar.style.setProperty('--progress',Math.round(view.progress*100)+'%');
}
function assaultHud(u){
 const pct=Math.floor(detonationProgress(u)*100);
 $('#unit-faction').title='';
 const truck=u.bannerTruck,disabled=game.time<(u.disabledUntil??0);
 const remaining=Math.max(0,u.expires-game.time);
 $('#dive-control').hidden=!!truck;
 $('#unit-name').textContent=truck?'死亡快车':'亡命冲锋';
 $('#unit-faction').textContent='断旗 · '+(truck?'突击卡车':'突击手');
 $('#unit-tag').textContent=truck?'TRK':String(u.id).slice(-3);
 if(!bannerCoated(u,game.time))
  $('#unit-state').textContent=disabled?'失能中':u.pounce?'飞扑中 · 落地引爆':pct?'松开左键取消':'手动控制 · 接敌不引爆';
 $('#weapon-label').textContent=u.pounce?'落地引爆':pct?'引爆进度':!truck&&window.innerWidth<=825?controlsFor('长按左键 · 空格飞扑'):'长按左键引爆';
 $('#ammo-text').textContent=u.pounce?'飞扑中':pct?pct+'%':BANNER.HOLD_SECONDS+' s';
 $('#ammo-detail').textContent='剩余行动时间 '+remaining.toFixed(1)+' 秒';
 $('#movement-hint').textContent=truck?'行驶中也可引爆 · 爆炸半径 '+BANNER.truck.radius:'虚线指向落点 · 最远 '+BANNER.runners.diveRange;
}
function standardUnitHud(u,ownerFaction){
 const tank=u?.kind==='tank',ifv=u?.persistentArmor,armored=tank||ifv,bmpt=ifv&&u.supportFaction==='ru';
 const vehicleKind=tank?'tank':'armor';
 $('#unit-name').textContent=u?(armored?factionSupportDefinition(game,u.team,vehicleKind,SUPPORTS[vehicleKind],u.ownerFaction).label:u.name||'士兵 '+u.id):'自由观战';
 $('#unit-faction').textContent=u?(armored?label(FACTIONS[u.ownerFaction??game.faction(u.team)])+(tank?' · 三武器系统':' · 装甲战车'):label(FACTIONS[u.faction])||u.faction):ownerFaction?'仅可接管'+label(FACTIONS[ownerFaction])+'单位':'点击友军接管 / WASD 移动视野';
 $('#unit-tag').textContent=tank?'MBT':ifv?'IFV':u?String(u.id).padStart(2,'0'):'··';
 $('#weapon-label').textContent=tank?'主炮 ＋ 同轴机枪':ifv?(u.supportFaction==='bb'?'车载重机枪':u.cannon?.weapon==='ZBLCanister'?'龙息霰弹炮':bmpt?'双联机炮':'主炮'):u?(label(WEAPONS[u.mounted?'PK':u.weapon])||u.weapon):'观战中';$('#ammo-text').textContent=armored?'∞':u?(u.weapon==='Blade'||u.kind==='monster'?'近战':(u.mounted?u.mounted.ammo:u.ammo)+' / '+(u.mounted?u.mounted.magSize:u.magSize??u.ammoMax??0)):'—';
 $('#ammo-detail').textContent=controlsFor(u?.state==='reload'?'装填中…':u?'纵深 '+Math.round(u.z)+' · '+(u.covering?'依靠掩体 · F 脱离':u.crouched?'蹲伏':'地面机动'):'');
 const role=u?.kind==='human'&&!u.supportRole?ROLES[u.duty??'rifle']:null;
 if(role)$('#unit-faction').textContent+=' · '+role.name;
 $('#unit-faction').title=role?.detail??'';
 if(u?.fieldCarePulse>game.time)$('#unit-state').textContent+=' · 战地医疗';
 if(u?.treatedUntil>game.time)$('#unit-state').textContent+=' · 医疗兵治疗';
 if(u?.workshopUntil>game.time)$('#unit-state').textContent='维修厂整备中';
 if(u?.state==='wounded')$('#unit-state').textContent=controlsFor(`倒地挣扎 · ${Math.ceil(u.bleedTime)} 秒 · 等待 E 救援`);
 if(armored&&u.hp>0&&!hasResult()){
  if(u.repairing)$('#unit-state').textContent='补给区维修中';
  else if(u.fieldRepairing)$('#unit-state').textContent=`自动维修中 · 上限 ${isAce(u)?(tank?100:90):u.zblSmokeRepairing||tank&&u.supportFaction==='wp'?90:Math.round(100*TANK_RULES.FIELD_REPAIR_CAP)}%`;
 }
 if(u?.allOutAttackUntil>game.time&&!hasResult())$('#unit-state').textContent+=` · 强攻 ${Math.ceil(u.allOutAttackUntil-game.time)} 秒`;
 const nearby=u&&game.supplyStations?.find(s=>s.team===u.team&&(!game.coalition||s.ownerFaction===u.ownerFaction)&&Math.hypot(s.x-u.x,s.z-u.z)<110);
 if(nearby)$('#ammo-detail').textContent=controlsFor('F 补给 / 更换武器'+((u.supplyReadyAt||0)>game.time?' · 物资冷却 '+Math.ceil(u.supplyReadyAt-game.time)+' 秒':''));
 if(tank){
  const nextPenetrator=isNextAbramsPenetrator(u.cannon);
  $('#ammo-detail').textContent='主炮 '+Math.max(0,u.cannon?.cooldown||0).toFixed(1)+' 秒'+(nextPenetrator?` · 下一发贫铀贯穿弹 · 射程 ${weaponRange(u.cannon,WEAPONS.AbramsCannon)}`:' · 己方补给区自动维修');
 }
 if(ifv)$('#ammo-detail').textContent=controlsFor((bmpt?'机炮 ':'主炮 ')+Math.max(0,bmpt?u.autocannonCooldown??0:u.cannon?.cooldown??0).toFixed(1)+' 秒 · Tab 交还 AI');
 $('#movement-hint').textContent=controlsFor(tank?'左键主炮＋同轴 · 顶部机枪自动 · 长按 Q 下令':ifv?(u.supportFaction==='bb'?'左键车载重机枪':u.cannon?.weapon==='ZBLCanister'?'左键龙息霰弹炮':bmpt?'左键双联机炮交替射击':'左键主炮')+' · 长按 Q 下令':'长按 Q 下令 · R 换弹 · 空格近战');
 if(u?.ultimateKind==='leviathan'){
  $('#unit-name').textContent='利维坦';
  $('#unit-faction').textContent='俄军 · 陆地战列舰';
  $('#unit-tag').textContent='LEV';$('#weapon-label').textContent='双联重炮';
  $('#movement-hint').textContent=controlsFor('左键重炮 · 副炮自动 · Tab 交还 AI');
 }else if(u?.ultimateKind==='tide')$('#unit-faction').textContent='断旗 · 无尽黑潮';
 $('#med-count').textContent=u&&!ifv?(u.medkits===Infinity?'∞':u.medkits??0):'—';$('#grenade-count').textContent=u&&!ifv?u.grenades??0:'—';
}
function hud(){
 if(game.training)rangeBest(game.training);
 rangeUI.draw();
 fieldOverlays(game);
 const team=supportTeam(),ownerFaction=coalitionFaction(),supportPoints=supportAccount(game,team,ownerFaction)?.points||0;
 $('#support-open').disabled=!started||dialog.open||hasResult()||team<0||!!game.training?.options.challenge;$('#support-points').textContent=game.training?'∞':supportPoints;
 logisticsHud(game,team,ownerFaction,$('#support-open').disabled);
 const [left,right]=names();const alive=team=>game.units.filter(u=>u.team===team&&u.hp>0&&u.state!=='ride').length+
  game.supports.filter(u=>u.team===team&&game.isDeployedArmor(u)&&u.hp>0&&!u.destroyed).length;
 const headcount=team=>game.state.breakthrough?game.armorConflictInfantryCount(team)+'/'+population(game):game.config.mode==='ArmorConflict'?`${game.armorConflictInfantryCount(team)}/${population(game)}`:alive(team);
 $('#left-name').textContent=left;$('#right-name').textContent=right;$('#left-count').textContent=headcount(0);$('#right-count').textContent=headcount(1);
 const time=game.state.time??0,tower=game.state.signalTower;$('#clock').textContent=battleClock(Math.floor(time));
 $('#match-label').textContent=game.training?'射击训练场 / '+COURSE_NAMES[game.training.course]:(label(game.map)||'纵深战场')+' / '+(label(MODES[config.mode])||config.mode);
 const relay=game.state.canalRelay??game.state.facility;
 const phase=ARMOR_PHASES[game.state.armorStage],weather=WEATHER[game.weather];
 $('#weather-label').textContent=atmosphere(game)+(phase?' · '+phase.name:game.coalition?' · 联军强化 '+game.state.growth.levels.length+'/5':'');
 $('#weather-label').title=weather.note+(game.coalition?' · '+stageLabels[game.scene.phase]:'')+(game.scene.options.dayCycle?' · 昼夜交替':'')+(game.scene.options.variableWeather?' · 动态天气':'')+(phase?' · '+phase.hint:'');
 if(!game.state.breakthrough)$('#map-caption').textContent=tower?'菱形为信号塔 · 亮箭头为主攻方向':relay?relay.hint||'方形标记 · 北桥中继点与前进卸载区':game.config.mode==='ArmorConflict'?game.map.layout.title:'空掩体可穿行 · 依靠后生效';
 $('#pause').textContent=pauseDialog.open?'继续':game.state.paused?'暂停设置':'暂停';
 const retreating=game.units.filter(u=>u.hp>0&&u.tacticalState==='retreat').length;
 drawSignalStatus(tower,time);
 const boss=tower&&game.units.find(unit=>unit.id===game.state.horde?.bossId&&unit.hp>0);
 drawBossStatus(boss);
 if(boss&&tower.spawnClosed&&tower.hp>0)$('#objective').textContent='迎击裂城巨兽';
 if(!tower&&!game.state.breakthrough)$('#objective').textContent=game.coalition?`第 ${game.state.waves+1} 波 · 下波 ${Math.max(0,Math.ceil(game.state.nextMonster-time))} 秒`:`后备 ∞ / ∞ · 三枪防线　${retreating?'后撤 '+retreating+' 人':'向前推进'}`;
 if(relay)$('#objective').textContent=canalRelayStatus(relay);
 drawFrontlineStatus(team);
 $('#coalition-status').hidden=!game.coalition;
 if(game.coalition)for(const [index,faction] of game.coalitionFactions.entries()){
  const row=$('#coalition-status').children[index];
  if(row.dataset.coalitionFaction!==faction){row.dataset.coalitionFaction=faction;row.querySelector('b').textContent=FACTIONS[faction].label;}
  row.classList.toggle('selected',faction===ownerFaction);
  row.querySelector('strong').textContent=game.coalitionCount(faction)+'/'+population(game);
  row.querySelector('small').textContent=(supportAccount(game,0,faction)?.points??0)+' 分';
 }
 const u=game.player,assault=isBannerAssaultUnit(u);
 $('#standard-controls').hidden=assault;$('#assault-controls').hidden=!assault;
 renderVeteranHud(assault?null:u);
 const forcefield=u?.forcefield?.hp>0?` · 护盾 ${Math.ceil(u.forcefield.hp)}`:'';
 $('#health-text').textContent=u?Math.ceil(u.hp)+' / '+u.maxHp+forcefield:'—';$('#health-fill').style.width=u?Math.max(0,u.hp/u.maxHp*100)+'%':'0';$('#unit-state').textContent=u?mistVisionStatus(u,game.time)||(bannerCoated(u,game.time)?u.bannerGas.vehicle?'毒雾黏附 · 承伤 '+BANNER_VULNERABILITY_LABEL:'毒雾黏附 · 移速 −30%':stateNames[u.state]||u.state):'观察双方战术部署';
 if(assault)assaultHud(u);else standardUnitHud(u,ownerFaction);
 renderBreachHud(game,started&&!hasResult()&&!dialog.open&&!supportTarget,controlsFor);
 if(hasResult()&&started&&!dialog.open){
  if($('#result').hidden)renderBattleReport($('#battle-report-content'),game);
  $('#result').hidden=false;
  const winner=game.state.winner,won=winner===0||winner==='LEFT';
  const cue=resultCue(winner,game.config.playerTeam);
  $('#result').dataset.outcome=cue;
  $('#result-type').textContent=cue==='victory'?'VICTORY':cue==='defeat'?'DEFEAT':'CEASEFIRE';
  if(game.state.breakthrough){
   $('#result-title').textContent=won?'突破成功':'防守成功';
   $('#result-detail').textContent=game.state.message+' · 用时 '+battleClock(Math.floor(time))+' · 摧毁 '+game.state.breakthrough.cleared+' / 5';
  }else if(tower){
   $('#result-title').textContent=won?'守塔成功':'守塔失败';
   $('#result-detail').textContent=won?`信号塔仍在运作，全部怪物已清除 · 用时 ${battleClock(Math.floor(time))}`:`${game.state.message||'信号塔已被摧毁'} · 坚守 ${battleClock(Math.floor(time))}`;
  }else{
   const draw=winner==='draw'||winner==='DRAW'||winner===-1,sides=game.coalition?[left,right]:['蓝队','橙队'];
   $('#result-title').textContent=draw?'双方全灭':sides[won?0:1]+'获胜';
   $('#result-detail').textContent=`作战时间 ${Math.floor(time)} 秒 · 存活 ${alive(0)} : ${alive(1)}`;
  }
 }
 if(game.training){
  $('#objective').textContent=COURSE_NAMES[game.training.course];
  $('#map-caption').textContent='滚轮缩放 · 右键拖动 · M 返回部署';
  drawTrainingPanel();
  if(u?.cannon){
   $('#ammo-detail').textContent='主武器 '+Math.max(0,u.autocannonCooldown??u.cannon.cooldown??0).toFixed(1)+' 秒 · '+(game.training.options.auxiliary?'自动副武器已开启':'自动副武器已关闭');
   $('#movement-hint').textContent='左键开火 · 滚轮调整视野';
  }
  $('#interact-hint').textContent='训练设置可切换装备';
 }
 const mini=$('#minimap'),ctx=mini.getContext('2d'),w=mini.width,h=mini.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#1e3036';ctx.fillRect(0,0,w,h);
 const worldW=game.width,worldD=game.depth;
 paintRadar(mini,game);
 drawReconMap(ctx,game,w,h);
 for(const s of game.supplyStations){
  const x=Math.round(s.x/worldW*w),y=Math.round(s.z/worldD*h);
  ctx.fillStyle='#17272b';ctx.fillRect(x-4,y-4,9,9);
  ctx.fillStyle=s.ownerFaction?FACTIONS[s.ownerFaction].color:s.team===0?'#97deed':'#ffc598';ctx.fillRect(x-3,y-1,7,3);ctx.fillRect(x-1,y-3,3,7);
 }
 ctx.save();
 for(const unit of game.units){
  if(unit===boss||unit.hp<=0||unit.state==='ride')continue;
  const alpha=sightOpacity(game,unit);if(alpha<=0)continue;
  ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(unit.x/worldW*w,unit.z/worldD*h,unit===u?3:1.7,0,Math.PI*2);ctx.fillStyle=unit===u?'#f8e6ac':unit.ownerFaction?FACTIONS[unit.ownerFaction].color:unit.team===0?'#68c5e3':'#e59a75';ctx.fill();}
 for(const v of game.supports){
  if(!game.isDeployedArmor(v)||v.hp<=0)continue;
  const alpha=sightOpacity(game,v);if(alpha<=0)continue;
  ctx.globalAlpha=alpha;
  const x=Math.round(v.x/worldW*w),y=Math.round(v.z/worldD*h);
  ctx.fillStyle=v===u?'#f8e6ac':v.ownerFaction?FACTIONS[v.ownerFaction].color:v.team===0?'#68c5e3':'#e59a75';ctx.fillRect(x-2,y-1,5,3);
 }
 ctx.restore();
 if(game.state.breakthrough)drawBreachChart(ctx,game.map,game,w,h,true);
 if(relay)drawCanalRelayMinimap(ctx,relay,worldW,worldD,w,h);
 if(tower){
  const x=Math.round(tower.x/worldW*w),y=Math.round(tower.z/worldD*h);
  ctx.beginPath();ctx.moveTo(x,y-6);ctx.lineTo(x+6,y);ctx.lineTo(x,y+6);ctx.lineTo(x-6,y);ctx.closePath();
  ctx.fillStyle='#14272b';ctx.fill();ctx.strokeStyle=tower.hp>0?'#e8ca77':'#eb855d';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(x-1,y-1,2,2);
 }
 const bossOpacity=boss?sightOpacity(game,boss):0;
 if(bossOpacity>0){
  ctx.save();ctx.globalAlpha=bossOpacity;
  const x=Math.round(boss.x/worldW*w),y=Math.round(boss.z/worldD*h);
  ctx.fillStyle='#321b1e';ctx.fillRect(x-5,y-5,11,11);
  ctx.strokeStyle='#f69568';ctx.lineWidth=2;ctx.strokeRect(x-4,y-4,8,8);
  ctx.fillStyle='#ffdc96';ctx.fillRect(x-1,y-1,3,3);ctx.restore();
 }
 drawHordeDefense(game,ctx,w,h,boss,$('#horde-defense'));
 drawUltimateMap(ctx,game,w,h,renderer.supportTarget);
 renderUltimateAlert($('#ultimate-alerts'),game,team,hasResult()||!!supportTarget||dialog.open);
}
function pushBattleNotice(message,kind){
 const notice=document.createElement('p');notice.dataset.kind=kind;notice.dataset.expires=String(performance.now()+battleFeedLife);notice.textContent=message;
 battleFeed.prepend(notice);while(battleFeed.children.length>4)battleFeed.lastElementChild.remove();
 return notice;
}
function handleBattleEvents(events){
 const team=supportTeam(),ownerFaction=coalitionFaction();
 const belongs=e=>e.team===team&&(!ownerFaction||e.ownerFaction===ownerFaction);
 const amount=events.reduce((sum,e)=>sum+(e.type==='supportPoints'&&e.reason!=='command'&&belongs(e)?e.amount:0),0);
 if(amount>0){
  if(!pointsNotice||!battleFeed.contains(pointsNotice)||Number(pointsNotice.dataset.expires)<=performance.now())pointsNotice=pushBattleNotice('','points');
  const total=(Number(pointsNotice.dataset.total)||0)+amount;
  pointsNotice.dataset.total=String(total);pointsNotice.dataset.expires=String(performance.now()+battleFeedLife);
  pointsNotice.textContent='本方作战积分 +'+total;
 }
 for(const e of events){
  if(e.type==='promotion'){
   if(e.unitId===game.playerId)pushBattleNotice('晋升'+RANK_NAMES[e.level]+' · '+e.xp+' EXP','promotion');
   continue;
  }
  if(e.type==='logisticsUnlocked'){if(team>=0)toast(controlsFor('战地后勤已开放 · 按 L 调度'));continue;}
  if(e.type==='logisticsCalled'){
   if(belongs(e)||e.kind==='tower'&&game.coalition){
    const who=belongs(e)?(e.automatic?'自主后勤':'本方后勤'):label(FACTIONS[e.ownerFaction]);
    pushBattleNotice(who+' · '+LOGISTICS[e.kind].label+' · '+e.detail,'logistics');
   }
   continue;
  }
  if(e.type==='frontlineLocked'){
   pushBattleNotice((e.team?'橙队':'蓝队')+'遭封锁 · '+(e.team?'蓝队':'橙队')+'每 '+FRONTLINE_RULES.INTERVAL+' 秒 +'+FRONTLINE_RULES.INCOME+' 分',e.team===team?'enemy':'friendly');continue;
  }
  if(e.type==='frontlineLifted'&&e.active){pushBattleNotice('封锁解除 · 战果积分恢复正常','friendly');continue;}
  if(e.type==='armorStage'){const stage=ARMOR_PHASES[e.phase];toast(stage.name+' · '+stage.hint);continue;}
  if(e.type==='facilityCaptured'||e.type==='facilityNeutralized'){
   pushBattleNotice(game.state.facility.name+' · '+(e.type==='facilityNeutralized'?'恢复中立':e.team===0?'蓝队控制':'橙队控制'),e.team===team?'friendly':'enemy');continue;
  }
  if(e.type==='siegeWarning'){
   const main=HORDE_FRONT_LABELS[e.front];
   pushBattleNotice(e.name+' · '+main+'主攻，10 秒后接战','enemy');continue;
  }
  if(e.type==='siegeWindup'){
   pushBattleNotice((e.boss?'裂城巨兽':HORDE_FRONT_LABELS[e.front]+'泰坦')+'举石 · '+e.duration+' 秒内集火打断','enemy');continue;
  }
  if(e.type==='siegeInterrupted'){pushBattleNotice((e.boss?'巨兽':HORDE_FRONT_LABELS[e.front]+'泰坦')+'投石已打断','friendly');continue;}
  if(e.type==='siegeImpact'){pushBattleNotice('落石命中信号塔  −'+Math.round(e.damage),'enemy');continue;}
  if(e.type==='siegeBreach'&&e.opened){pushBattleNotice(HORDE_FRONT_LABELS[e.front]+'沙袋失守 · 封锁缺口','enemy');continue;}
  if(e.type==='hordeAssaultWarning'){pushBattleNotice(`${HORDE_FRONT_LABELS[e.front]}预警 · ${e.label}`,'enemy');continue;}
  if(e.type==='hordeWave'&&!game.state.horde?.siege){pushBattleNotice(`怪物增援 · 第 ${e.wave+1} 波增加 ${e.count} 只`,'enemy');continue;}
  if(e.type==='hordeBossEntered'){pushBattleNotice('裂城巨兽从东侧破口入场','enemy');continue;}
  if(e.type==='hordeBossEnraged'){pushBattleNotice('裂城巨兽进入狂暴','enemy');continue;}
  if(e.type==='hordeBossDefeated'){pushBattleNotice('裂城巨兽已被击败','friendly');continue;}
  if(e.type==='hordeFinalSweep'){pushBattleNotice('普通怪物停止增援 · 守住信号塔','friendly');continue;}
  if(e.type==='signalTowerDestroyed'){pushBattleNotice('信号塔已被摧毁','enemy');continue;}
  if(e.type==='canalRelayCaptured'){
   pushBattleNotice(`${e.team===0?'蓝队':'橙队'}取得北桥中继点 · 开放前进卸载`,e.team===team?'friendly':'enemy');continue;
  }
  if(e.type==='canalRelayNeutralized'){pushBattleNotice('北桥中继点回到中立','enemy');continue;}
  if(e.type==='canalRelayConvoyFallback'){
   if(team<0||team===e.team)pushBattleNotice('前进卸载受阻 · 北路增援返回后方','friendly');
   continue;
  }
  if(e.type.startsWith('breach')&&e.text){pushBattleNotice(e.text,e.type==='breachArmed'?'enemy':'friendly');continue;}
  if(e.type!=='supportCalled'||!Object.hasOwn(breachCatalog(game,e.team,SUPPORTS),e.kind))continue;
  const own=belongs(e),automatic=own&&events.some(v=>v.type==='supportAutoCall'&&belongs(v)&&v.kind===e.kind);
  const source=e.ownerFaction?label(FACTIONS[e.ownerFaction])+(automatic?'自主':''):automatic?'本方自主':own?'本方':team<0?e.team===0?'蓝队':'橙队':'敌军';
  const quantity=e.supportCount>1?` ×${e.supportCount}`:'';
  pushBattleNotice(source+'呼叫'+factionSupportDefinition(game,e.team,e.kind,INFANTRY_SUPPORT[e.kind]??SUPPORTS[e.kind],e.ownerFaction).label+quantity,e.team===team?'friendly':'enemy');
 }
 audio.updateVoices(game,speed);audio.handle(events);
}
function drawSupportNotices(stamp){
 const team=resolveSupportNoticeTeam(game),definitions=game.state?.breakthrough?breachCatalog(game,team,COOLDOWN_SUPPORTS):
  game.config?.ultimateMode==='faction'&&supportAccount(game,team)?.nukeRemaining!==0?ULTIMATE_NOTICES:COOLDOWN_SUPPORTS;
 const notices=supportNotices.update(game,team,definitions,stamp),list=$('#support-ready-notices'),signature=notices.map(n=>n.id+':'+n.kind).join('|');
 if(signature!==readyNoticeSignature){readyNoticeSignature=signature;list.replaceChildren();for(const notice of notices){const card=document.createElement('article');card.className='support-ready-notice';card.dataset.support=notice.kind;card.dataset.readyAt=String(notice.readyAt);const title=document.createElement('b');title.textContent=factionSupportDefinition(game,notice.team??resolveSupportNoticeTeam(game),notice.kind,INFANTRY_SUPPORT[notice.kind]??SUPPORTS[notice.kind]).label+' · 冷却完成';const hint=document.createElement('span');hint.textContent='按 B 查看战术支援';card.append(title,hint);list.append(card);}}
 list.hidden=!notices.length||dialog.open||pauseDialog.open||supplyDialog.open||supportDialog.open||!!supportTarget||hasResult();
}
function drawNuclearUI(){
 const strike=game.state.nuclearStrike,alert=$('#nuclear-countdown'),active=strike?.phase==='armed'&&game.state.winner==null&&Number.isFinite(strike.remaining);
 alert.hidden=!active;if(active){const team=supportTeam(),side=strike.ownerFaction?label(FACTIONS[strike.ownerFaction]):team<0?(strike.team===0?'蓝队':'橙队'):strike.team===team?'本方':'敌方';$('#nuclear-countdown-label').textContent=side+'战术核弹即将引爆';$('#nuclear-countdown-seconds').textContent=String(Math.max(0,Math.ceil(strike.remaining)));$('#nuclear-countdown-progress').style.transform='scaleX('+Math.max(0,Math.min(1,strike.remaining/Math.max(1,strike.deadline-strike.armedAt)))+')';alert.dataset.team=String(strike.team);}
 const peak=Math.max(0,...game.effects.filter(e=>e.type==='nuclearExplosion').map(nuclearFlashAlpha));
 const alpha=Math.min(1,peak*lightGain(renderer,'nuclearLight')),flash=$('#nuclear-flash');
 flash.style.opacity=String(alpha);flash.hidden=alpha<=0;
}
let hudElapsed=0;
function frame(stamp){audio.massBattle=renderer.massBattle;music.updateCue(stamp);if(!room.playing&&hasResult()&&(supportTarget||supportDialog.open))cancelSupport();const elapsed=Math.min(.1,(stamp-lastStamp)/1000);lastStamp=stamp;
 if(room.playing){room.frame(stamp,elapsed);requestAnimationFrame(frame);return;}
 if(tabAt!==null&&!tactics.active&&stamp-tabAt>=210)openTactics(true);
 if(directed&&(game.player?.id!==directed.leaderId||hasResult()||!canCommandUnit(game.player)))cancelDirected();
 if(command.pressedAt&&!command.open&&stamp-command.pressedAt>=180)openCommand();
 if(command.open&&(!canCommandUnit(game.player)||game.player.id!==command.leaderId||hasResult()))closeCommand();
 if(started&&!dialog.open&&!game.state.paused&&!game.player){renderer.camera.follow=renderer.camera.followPlayer=false;renderer.camera.x+=((isKey('KeyD','ArrowRight')?1:0)-(isKey('KeyA','ArrowLeft')?1:0))*360*elapsed;renderer.camera.z+=((isKey('KeyS','ArrowDown')?1:0)-(isKey('KeyW','ArrowUp')?1:0))*280*elapsed;}
 if(started&&!dialog.open&&!game.state.paused){accumulator+=elapsed*speed;let steps=0;while(accumulator>=SIMULATION_STEP_SECONDS&&steps++<18){const before=game.player;const packet=input();recordInput(game,packet);game.tick(SIMULATION_STEP_SECONDS,packet);
  if(isBannerAssaultUnit(before)&&before!==game.player){releaseAssaultInput();keys.delete('Space');}
  handleBattleEvents(game.events.splice(0));accumulator-=SIMULATION_STEP_SECONDS;
  if(game.training?.phase==='complete'){clearControls();accumulator=0;hud();break;}
  if(game.state.growth?.offer&&!hasResult()){clearControls();tactics.close();draft.open();accumulator=0;break;}
 }}else accumulator=0;
 if(started)room.update();
 if(hasResult()&&renderer.cinema)room.cinema(false);
 if(hasResult()&&tactics.active){tactics.close();tabAt=null;holdMap=false;}
 if(tactics.active)tactics.draw(stamp);
 renderer.aimControlsBlocked=rangeUI.open||!started||dialog.open||pauseDialog.open||supplyDialog.open||supportDialog.open||command.open||directed||tactics.active||draft.active||(!isBannerAssaultUnit(game.player)&&isKey('KeyG'));
 for(const notice of [...battleFeed.children])if(stamp>=Number(notice.dataset.expires))notice.remove();
 if(started&&!dialog.open){drawSupportNotices(stamp);present(stamp,game.state.paused);drawNuclearUI();}
 const hero=game.player;
 if(started&&!dialog.open){audio.updateListener(hero||renderer.camera,{spectating:!hero});
 audio.updateVoices(game,speed);audio.updateVehicles(game);audio.updateReloads(game);}
 ambience.update(game,renderer.camera,started&&!dialog.open&&!document.hidden);
 hudElapsed+=elapsed;if(started&&!dialog.open&&hudElapsed>.09){hud();hudElapsed=0;}if(stamp>toastUntil)$('#toast').classList.remove('show');requestAnimationFrame(frame);
}
Promise.resolve(renderer.ready).then(()=>{loadPosterAssets(renderer.assets);$('#loading').hidden=true;openSettings();window.desktop?.updates?.('ready');}).catch(error=>{window.desktop?.updates?.('failed');$('#loading').textContent='素材加载失败：'+error.message;});
requestAnimationFrame(frame);
