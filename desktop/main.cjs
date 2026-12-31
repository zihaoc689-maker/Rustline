const {app,BrowserWindow,Menu,protocol,ipcMain,dialog}=require('electron');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');

protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
app.setName('铁锈前线');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const policy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self' blob:; font-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'self'";
let window;
const smoke=process.argv.includes('--smoke-test');
const bossSmoke=smoke&&process.argv.includes('--smoke-test-boss');
const heavySmoke=smoke&&process.argv.includes('--smoke-test-heavy');
const armorBalanceSmoke=smoke&&process.argv.includes('--smoke-test-armor-balance');
const airTuningSmoke=smoke&&process.argv.includes('--smoke-test-air-tuning');
const combat288Smoke=smoke&&process.argv.includes('--smoke-test-combat-288');
const playtest322Smoke=smoke&&process.argv.includes('--smoke-test-v322');
const playtest321Smoke=playtest322Smoke||smoke&&process.argv.includes('--smoke-test-v321');
const playtest320Smoke=playtest321Smoke||smoke&&process.argv.includes('--smoke-test-v320');
const playtest316Smoke=playtest320Smoke||smoke&&process.argv.includes('--smoke-test-v316');
const playtest315Smoke=playtest316Smoke||smoke&&process.argv.includes('--smoke-test-v315');
const playtest314Smoke=playtest315Smoke||smoke&&process.argv.includes('--smoke-test-v314');
const playtest313Smoke=playtest314Smoke||smoke&&process.argv.includes('--smoke-test-v313');
const playtest312Smoke=playtest313Smoke||smoke&&process.argv.includes('--smoke-test-v312');
const playtest311Smoke=playtest312Smoke||smoke&&process.argv.includes('--smoke-test-v311');
const playtest310Smoke=playtest311Smoke||smoke&&process.argv.includes('--smoke-test-v310');
const playtest309Smoke=playtest310Smoke||smoke&&process.argv.includes('--smoke-test-v309');
const playtest308Smoke=playtest309Smoke||smoke&&process.argv.includes('--smoke-test-v308');
const playtest307Smoke=playtest308Smoke||smoke&&process.argv.includes('--smoke-test-v307');
const playtest306Smoke=playtest307Smoke||smoke&&process.argv.includes('--smoke-test-v306');
const playtest305Smoke=playtest306Smoke||smoke&&process.argv.includes('--smoke-test-v305');
const playtest304Smoke=playtest305Smoke||smoke&&process.argv.includes('--smoke-test-v304');
const playtest303Smoke=playtest304Smoke||smoke&&process.argv.includes('--smoke-test-v303');
const playtest302Smoke=playtest303Smoke||smoke&&process.argv.includes('--smoke-test-v302');
const playtest301Smoke=playtest302Smoke||smoke&&process.argv.includes('--smoke-test-v301');
const playtest300Smoke=playtest301Smoke||smoke&&process.argv.includes('--smoke-test-v300');
const playtest299Smoke=playtest300Smoke||smoke&&process.argv.includes('--smoke-test-v299');
const playtest298Smoke=playtest299Smoke||smoke&&process.argv.includes('--smoke-test-v298');
const playtest297Smoke=playtest298Smoke||smoke&&process.argv.includes('--smoke-test-v297');
const playtest296Smoke=playtest297Smoke||smoke&&process.argv.includes('--smoke-test-v296');
const playtest295Smoke=playtest296Smoke||smoke&&process.argv.includes('--smoke-test-v295');
const playtest294Smoke=playtest295Smoke||smoke&&process.argv.includes('--smoke-test-v294');
const playtest293Smoke=playtest294Smoke||smoke&&process.argv.includes('--smoke-test-v293');
const playtest292Smoke=playtest293Smoke||smoke&&process.argv.includes('--smoke-test-v292');
const playtest291Smoke=playtest292Smoke||smoke&&process.argv.includes('--smoke-test-v291');
const playtest290Smoke=playtest291Smoke||smoke&&process.argv.includes('--smoke-test-v290');
const playtest289Smoke=smoke&&process.argv.includes('--smoke-test-v289');
const outputArgument=process.argv.find(a=>a.startsWith('--test-output='));
const testOutput=outputArgument?path.resolve(outputArgument.slice('--test-output='.length)):path.join(app.getPath('userData'),'smoke-test');
app.setPath('userData',smoke?path.join(testOutput,'profile'):path.join(app.getPath('appData'),'RustlinePixel'));
const smokeErrors=[];
const stateFile=()=>path.join(app.getPath('userData'),'settings.json');
function readSettings(){try{return JSON.parse(fs.readFileSync(stateFile(),'utf8'));}catch{return {};}}
function saveSettings(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const text=JSON.stringify(value);if(text.length>65536)return false;
 fs.mkdirSync(app.getPath('userData'),{recursive:true});
 fs.writeFileSync(stateFile()+'.tmp',text,'utf8');fs.renameSync(stateFile()+'.tmp',stateFile());return true;
}
function menu(){
 Menu.setApplicationMenu(Menu.buildFromTemplate([
  {label:'游戏',submenu:[
   {label:'新战局 / 设置',accelerator:'Ctrl+,',click:()=>window?.webContents.executeJavaScript("document.querySelector('#setup')?.click()")},
   {label:'暂停 / 继续',accelerator:'CommandOrControl+P',click:()=>window?.webContents.executeJavaScript("document.querySelector('#pause')?.click()")},
   {type:'separator'},{label:'退出游戏',role:'quit'}
  ]},
  {label:'显示',submenu:[
   {label:'全屏',accelerator:'F11',click:()=>window?.setFullScreen(!window.isFullScreen())},
   {label:'重置界面缩放',role:'resetZoom'},
   {label:'放大界面',role:'zoomIn'},{label:'缩小界面',role:'zoomOut'}
  ]},
  {label:'帮助',submenu:[
   {label:'操作说明',click:()=>dialog.showMessageBox(window,{type:'info',title:'铁锈前线 · 操作',message:'WASD / 方向键：地面移动\n默认快速移动　C / Ctrl：蹲伏\n鼠标：瞄准　左键：射击　空格：近战\nR：换弹　H：自疗　E：救援\nF：掩体 / PK / 补给换枪，移动可脱离掩体\n长按 Q：指令转盘，移向指令后松开\nB：本方战术支援　L：战地后勤　G：手雷　Tab：短按观战，长按战术地图　M：战局设置　Esc：暂停 / 音乐\n滚轮：镜头缩放　右键：拖动镜头',detail:'每处掩体最多两人；补给站冷却8秒。冲锋、撤退、附近跟随持续18秒，三名后方机枪手留守。坚守、转移、集火、救援需点选目标。本游戏离线运行，设置保存在 AppData\\Roaming\\RustlinePixel。'})},
   {label:'关于铁锈前线',click:()=>dialog.showMessageBox(window,{type:'info',title:'铁锈前线',message:'铁锈前线 · 像素版 3.22',detail:'在部署界面点击「检查更新」，即可获取 GitHub 正式版。离线时仍能正常游戏。'})}
  ]}
 ]));
}
async function runHordeBossSmoke(){
 const result=await window.webContents.executeJavaScript(`(async()=>{
  const $=selector=>document.querySelector(selector),form=$('#config-form');
  const {HORDE_BOSS_RULES}=await import('./monster-horde.js');
  const {drawMonsterBossWarning}=await import('./monster-boss-art.js');
  if(!$('#settings').open)$('#setup').click();
  form.elements.mode.value='Monster';form.elements.playerLane.value='0';
  form.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));form.requestSubmit();
  const g=__game,r=__renderer,tower=g.state.signalTower;
  const status=$('#boss-status'),phase=$('#boss-phase'),hp=$('#boss-hp'),action=$('#boss-action');
  const waitFor=async predicate=>{
   for(let frame=0;frame<30&&!predicate();frame++)await new Promise(requestAnimationFrame);
   return predicate();
  };
  const updateAt=time=>{
   g.state.time=time;g.state.paused=false;g.updateMode(1/60);g.state.paused=true;
  };
  const enterAt=HORDE_BOSS_RULES.ENTRY_SECONDS;
  g.units=g.units.filter(unit=>unit.kind!=='monster');
  g.state.nextMonster=enterAt;
  updateAt(enterAt-.02);
  const hiddenBefore=await waitFor(()=>status.hidden&&g.state.horde.bossId===null);
  g.state.time=enterAt-1/60;g.state.paused=false;g.step(1/60,{});g.state.paused=true;
  const boss=g.units.find(unit=>unit.id===g.state.horde.bossId);
  if(!boss)return {hiddenBefore,entryAt:enterAt,ok:false};
  const cutoff=enterAt===900&&Math.abs(g.time-enterAt)<1e-7&&tower.spawnClosed&&g.state.nextMonster===null&&g.monsterCount()===1;
  const stayedInBattle=g.winner===null;
  const maxHp=HORDE_BOSS_RULES.HEALTH;
  const opening=await waitFor(()=>!status.hidden&&hp.textContent===maxHp+' / '+maxHp&&phase.textContent==='进攻');
  const east=boss.x===9300&&boss.z===tower.z;
  const mini=$('#minimap'),radarCtx=mini.getContext('2d');
  const ix=Math.round(boss.x/g.width*mini.width),iy=Math.round(boss.z/g.depth*mini.height);
  const [red,green,blue]=radarCtx.getImageData(ix,iy,1,1).data;
  const radar=red>=245&&green>=200&&blue>=140;
  g.covers=[];
  Object.assign(boss,{x:tower.x+240,z:tower.z,facing:-1});
  Object.assign(r.camera,{x:tower.x-135,z:tower.z-110,zoom:.96,follow:false,followPlayer:false});
  const sampleSprite=()=>{
   r.draw(.016);
   const box=r.boxes.find(box=>box.unit===boss);
   if(!box)return null;
   const step=r.pixelStep;
   const pixels=r.ctx.getImageData(Math.floor(box.x/step),Math.floor(box.y/step),Math.floor(box.w/step),Math.floor(box.h*.7/step)).data;
   let warm=0,red=0;
   for(let i=0;i<pixels.length;i+=4){
    const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]];
    if(r>=180&&r-g>=24&&g-b>=18)warm++;
    if(r>=175&&r-g>=62&&g>=b)red++;
   }
   const projection=r.project(boss.x,boss.z,boss.h||0);
   return {width:box.w,height:box.h,worldWidth:box.w/projection.scale,worldHeight:box.h/projection.scale,warm,red};
  };
  const warningCanvas=document.createElement('canvas');
  warningCanvas.width=r.canvas.width;warningCanvas.height=r.canvas.height;
  const warn=Object.create(r),warningCtx=warningCanvas.getContext('2d');warn.ctx=warningCtx;
  const sampleWarning=points=>{
   const sampling=r.pixelStep;
   warningCtx.setTransform(1/sampling,0,0,1/sampling,0,0);
   warningCtx.clearRect(0,0,r.width,r.height);
   drawMonsterBossWarning(warn,boss);
   return points.every(({x,z})=>{
    const view=r.project(x,z),left=Math.floor(view.x/sampling)-2,top=Math.floor(view.y/sampling)-2;
    const pixels=warningCtx.getImageData(left,top,5,5).data;
    return pixels.some((channel,i)=>i%4===3&&channel>24);
   });
  };
  const standing=sampleSprite();
  const enragedHp=Math.floor(maxHp*HORDE_BOSS_RULES.ENRAGE_FRACTION*.85);
  Object.assign(boss,{hp:enragedHp,cooldown:0});
  g.updateHordeAI(boss,1/60);
  const enraged=await waitFor(()=>!status.hidden&&hp.textContent===enragedHp+' / '+maxHp&&phase.textContent==='狂暴');
  const charge=sampleSprite();
  const drawn=!!standing&&!!charge;
  const enlarged=boss.radius===104&&standing?.worldWidth>=270&&standing.worldHeight>=370;
  const art={standing,charge,enlarged,ok:drawn&&enlarged&&standing.warm>0&&charge.red>standing.red};
  const strikes=[];
  for(const [kind,radius,label] of [['slam',375,'震地重击'],['fissure',105,'地裂冲击'],['barrage',190,'飞岩连袭']]){
   const strike=boss.bossStrike;
   if(strike?.kind!==kind){strikes.push({kind,observed:strike?.kind,ok:false});break;}
   g.state.time=strike.startedAt+strike.windup*.57;g.updateHordeAI(boss,1/60);
   let points=[strike],shape=true;
   if(kind==='fissure'){
    shape=Number.isFinite(strike.originX)&&Number.isFinite(strike.originZ)&&Math.hypot(strike.x-strike.originX,strike.z-strike.originZ)>=770;
    points=[{x:(strike.x+strike.originX)/2,z:(strike.z+strike.originZ)/2}];
   }else if(kind==='barrage'){
    points=strike.zones??[];
    shape=points.length===3&&new Set(points.map(point=>point.x+':'+point.z)).size===3;
   }
   const painted=shape&&sampleWarning(points);
   const named=await waitFor(()=>action&&!action.hidden&&action.textContent===label);
   strikes.push({kind,radius:strike.radius,painted,named,ok:strike.radius===radius&&painted&&named});
   if(kind==='barrage')break;
   g.state.time=strike.impactAt;g.updateHordeAI(boss,1/60);
   g.state.time+=boss.cooldown;boss.cooldown=0;g.effects=[];
   g.updateHordeAI(boss,1/60);
  }
  r.draw(.016);
  const warning=strikes.length===3&&strikes.every(strike=>strike.ok);
  return {hiddenBefore,opening,maxHp,entryAt:enterAt,cutoff,stayedInBattle,east,radar,enraged,warning,strikes,drawn,art,
   ok:hiddenBefore&&opening&&cutoff&&stayedInBattle&&east&&radar&&enraged&&warning&&art.ok};
 })().catch(error=>({ok:false,error:error.stack}))`,true);
 if(result.ok){
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'horde-boss.png'),(await window.webContents.capturePage()).toPNG());
 }
 return result;
}
async function runPacificTurretSmoke(){
 return await window.webContents.executeJavaScript(`(async()=>{
  const {Game}=await import('./engine.js');
  const {groundVehicleHitVolumes}=await import('./ground-vehicle-collision.js');
  const {PACIFIC_CANNON_SPRITES}=await import('./vehicle-aim.js');
  const {referenceTurretOffset}=await import('./reference-vehicle-layout.js');
  const at={x:2100,z:800},rows=[];
  const section=(contour,h)=>contour.flatMap((a,index)=>{
   const b=contour[(index+1)%contour.length];
   return (a.h>h)===(b.h>h)?[]:[a.x+(b.x-a.x)*(h-a.h)/(b.h-a.h)];
  }).sort((a,b)=>a-b);
  // Original v2.56 contour bounds in each part's local orientation.
  for(const [kind,model,originalTurret,originalHull] of [
   ['tank','ZTZ100',[-109.9709,94.25,50.46,136.0709],[-188.5609,230.1788,-4.9909,52.2609,-70.85625,70.85625]],
   ['armor','ZBL',[-158.550453,29.883978,59.6646,115.328853],[-162.543753,167.006853,-8.684253,66.704553,-60.224009,60.224009]],
  ])for(const facing of [-1,1]){
   const game=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'Europe',playerTeam:0,seed:259});
   Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[]});
   game.state.time=10;game.state.paused=false;game.state.support.points[0]=1500;
   if(kind==='armor'&&!game.requestSupport(0,'armor',at).ok)throw new Error('ZBL deployment failed');
   const vehicle=kind==='tank'?game.spawnUnit(0,{...at,kind,targetX:at.x,targetZ:at.z}):game.supports[0];
   Object.assign(vehicle,at,{direction:-facing,deploymentComplete:true,...(kind==='armor'?{phase:'roaming'}:{})});
   vehicle.cannon.facing=facing;
   const sprite=PACIFIC_CANNON_SPRITES[model],offset=sprite.turretRing?referenceTurretOffset(sprite,vehicle.direction,facing):0;
   const [body,turret]=groundVehicleHitVolumes(vehicle,game.depth);
   const local=turret.contour.map(p=>(p.x-at.x-offset)*facing);
   const edges=[Math.min(...local)-originalTurret[0],originalTurret[1]-Math.max(...local),originalTurret[3]-turret.maxH];
   const seam=Math.abs(turret.minH-originalTurret[2])<.002&&turret.minH<=body.maxH;
   const hullX=body.contour.map(p=>(p.x-at.x)*vehicle.direction);
   const hullBounds=[Math.min(...hullX),Math.max(...hullX),body.minH,body.maxH,body.minZ-at.z,body.maxZ-at.z];
   const hull=hullBounds.every((value,index)=>Math.abs(value-originalHull[index])<.002);
   const fire=(x,h,z=at.z-300,dx=0,dz=1)=>{
    if(!Number.isFinite(x))return undefined;
    const id=++game.id;
    game.bullets=[{id,shotId:id,unitId:'turret-check',team:1,weapon:'AK',dx,dz,x,z,h,startH:h,targetH:h,
     aimDistance:700,prevX:x,prevZ:z,prevH:h,originX:x,originZ:z,distance:0,age:0,range:1000,speed:4000,
     blastRadius:0,damage:40,knockback:0,ignoreCoverIds:[],passedCoverIds:[],trail:[{x,z,h}]}];
    game.events=[];game.updateBullets(.15);
    return game.events.find(e=>e.type==='bulletImpact'&&e.targetId===vehicle.id);
   };
   const turretHeight=turret.maxH-1,turretSpan=section(turret.contour,turretHeight);
   const turretX=(turretSpan[0]+turretSpan[1])/2,turretHit=fire(turretX,turretHeight);
   const outsideRoof=!fire(turret.minX-170,turret.maxH+6,at.z,1,0);
   const insideTurret=!!turretHit&&turretHeight>body.maxH&&Math.abs(turretHit.h-turretHeight)<.01;
   const hullHeight=(body.minH+turret.minH)/2,hullSpan=section(body.contour,hullHeight);
   const hullHit=fire((hullSpan[0]+hullSpan[1])/2,hullHeight);
   const insideHull=!!hullHit&&Math.abs(hullHit.h-hullHeight)<.01;
   rows.push({model,facing,edges,seam,hull,shots:{outsideRoof,insideTurret,insideHull},
    ok:seam&&hull&&outsideRoof&&insideTurret&&insideHull&&edges.every(value=>Math.abs(value)<.002)});
  }
  return {rows,ok:rows.length===4&&rows.every(row=>row.ok)};
 })().catch(error=>({ok:false,error:error.stack}))`);
}
async function runHeavyWeaponsSmoke(){
 return window.webContents.executeJavaScript(`(async()=>{
  const {armoredFiringPoint}=await import('./ballistics.js');
  const {A10_RULES,updateAirstrike}=await import('./air-support.js');
  const {INCENDIARY_RULES,RAFALE_RULES,THERMOBARIC_RULES}=await import('./incendiary-support.js');
  const {BATTLE_RULES}=await import('./battle-rules.js');
  const {heavySupportLimit,updateTacticalSupport}=await import('./tactical-support.js');
  const {MISSILE_RULES}=await import('./missile-support.js');
  const $=selector=>document.querySelector(selector),g=__game,r=__renderer,form=$('#config-form');
  const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const press=code=>{
   document.body.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
   document.body.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));
  };
  await settle();
  const maps=[];
  const select=$('#armor-map');
  const choices=[...select.options].map(option=>option.textContent);
  for(const [id,width,depth] of [[11,7200,3400],[12,7600,3500]]){
   if(!$('#settings').open)$('#setup').click();
   form.elements.mode.value='ArmorConflict';form.elements.playerTeam.value='0';
   form.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));
   select.value=String(id);select.dispatchEvent(new Event('change',{bubbles:true}));
   form.requestSubmit();g.state.paused=true;
   Object.assign(r.camera,{x:g.width/2,z:g.depth/2,follow:false,followPlayer:false});
   r.adjustZoom(100000);r.draw(0);
   const corners=[[0,0],[0,g.depth],[g.width,0],[g.width,g.depth]].map(([x,z])=>r.project(x,z));
   maps.push({id:g.map.id,key:g.map.key,width:g.width,depth:g.depth,description:$('#armor-map-size').textContent,
    stations:g.supplyStations.length,overviewFits:corners.every(p=>p.x>=0&&p.x<=r.width&&p.y>=0&&p.y<=r.height),
    ok:g.map.id===id&&g.config.map===id&&g.width===width&&g.depth===depth&&g.supplyStations.length===6&&!$('#settings').open});
  }
  const Game=g.constructor;
  const caps=['Battle','ArmorConflict','Monster'].map(mode=>heavySupportLimit(new Game({mode,seed:283,playerTeam:0})));
  const legacyCap=heavySupportLimit(new Game({mode:'Monster',seed:283,playerTeam:0},{legacyFactions:true}));
  const arrivals=[.1,.199,.2].map(roll=>{
   const convoyGame=new Game({mode:'Battle',seed:285});convoyGame.random=()=>roll;
   return convoyGame.dispatchVehicle(0,3).cargo.filter(unit=>unit.supportRole==='heavy').length;
  });
  const convoy={chance:BATTLE_RULES.HEAVY_VEHICLE_CHANCE,arrivals,ok:BATTLE_RULES.HEAVY_VEHICLE_CHANCE===.2&&arrivals.join(',')==='1,1,0'};
  const station=g.supplyStations.find(item=>item.team===0&&item.z===g.depth/2);
  g.units=[];g.vehicles=[];g.supports=[];g.covers=[];g.bullets=[];g.effects=[];g.events=[];
  const soldier=g.spawnUnit(0,{x:station.x,z:station.z,weapon:'AK'});
  const heavy=g.spawnUnit(0,{x:station.x,z:station.z,supportRole:'heavy',weapon:'Gatling'});
  const exclusive=!g.supplyWeapons(soldier).some(key=>key.startsWith('Heavy'));
  const controlled=g.takeControl(heavy);
  const equip=key=>{
   heavy.x=station.x;heavy.z=station.z;
   g.state.time=Math.max(g.time,heavy.weaponChangeReadyAt??0);
   press('KeyF');
   const available=[...document.querySelectorAll('#supply-weapons [data-weapon]')].map(node=>node.dataset.weapon);
   const open=$('#supply-menu').open;
   $('#supply-weapons [data-weapon='+key+']')?.click();
   return {available,ok:open&&available.length===3&&available.includes('Gatling')&&available.includes('HeavyRPG')
    &&available.includes('HeavyFlamethrower')&&heavy.weapon===key&&!$('#supply-menu').open};
  };
  const fireAt=target=>{
   const ammo=heavy.ammo;
   heavy.cooldown=0;g.state.paused=false;g.bullets.length=0;g.effects.length=0;g.events.length=0;
   const fired=g.fire(heavy,target);
   const rounds=g.bullets.filter(bullet=>bullet.weapon===heavy.weapon);
   const headings=rounds.map(bullet=>Math.atan2(bullet.dz,bullet.dx));
   const launch={count:rounds.length,speed:rounds[0]?.speed,range:rounds[0]?.range,
    spread:headings.length?Math.max(...headings)-Math.min(...headings):0};
   for(let i=0;i<120&&g.bullets.length;i++){g.state.time+=1/60;g.updateBullets(1/60);}
   g.state.paused=true;
   return {...launch,ok:fired&&rounds.length>0&&heavy.ammo===ammo-1};
  };
  g.random=()=>.5;
  const flameMenu=equip('HeavyFlamethrower');
  const x=g.width/2-450,z=g.depth/2;
  heavy.x=x;heavy.z=z;
  const target=g.spawnUnit(1,{x:x+425,z,weapon:'AK'});
  const flameBefore=target.hp,flameFired=fireAt(target),flameLoss=flameBefore-target.hp;
  const flame={menu:flameMenu,damage:flameLoss,burning:!!target.burning,launch:flameFired,
   ok:flameMenu.ok&&flameFired.ok&&flameLoss>0&&!!target.burning&&flameFired.range===400&&flameFired.count===5&&flameFired.spread>.28};
  const checkFlameFade=()=>{
   const scene=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'US',rightFaction:'Russia',seed:285});
   const sx=scene.width/2-170,sz=scene.depth/2,aim={x:sx+600,z:sz};
   scene.units=[];scene.covers=[];scene.vehicles=[];scene.random=()=>.5;scene.updateAI=()=>{};
   const operator=scene.spawnUnit(0,{x:sx,z:sz,supportRole:'heavy',weapon:'HeavyFlamethrower'});
   scene.spawnUnit(1,{x:scene.width-300,z:sz,weapon:'AK'});
   scene.takeControl(operator);operator.cooldown=0;
   const {game:oldGame,aimControlsBlocked:oldAimBlock}=r,oldCamera={...r.camera};
   r.game=scene;r.aimControlsBlocked=true;
   Object.assign(r.camera,{x:sx+220,z:sz,zoom:1.1,follow:false,followPlayer:false});
   try{
    r.draw(0);
    const left=r.project(sx+100,sz-110,140),right=r.project(sx+520,sz+100,0),p=r.pixelStep;
    const bounds=[Math.floor(left.x/p),Math.floor(left.y/p),Math.ceil((right.x-left.x)/p),Math.ceil((right.y-left.y)/p)];
    const baseline=r.ctx.getImageData(...bounds).data;
    const advance=(frames,fire)=>{
     for(let frame=0;frame<frames;frame++)scene.step(1/60,{aim,fire});
     r.draw(frames/60);
     const pixels=r.ctx.getImageData(...bounds).data;
     let warm=0;
     for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]>baseline[i]+14&&pixels[i]>pixels[i+1]*1.08&&pixels[i]>pixels[i+2]+28)warm++;
     }
     return warm;
    };
    const sustained=advance(44,true),residual=advance(42,false),cleared=advance(35,false);
    return {sustained,residual,cleared,ok:sustained>200&&residual>0&&residual<sustained&&cleared===0};
   }finally{r.game=oldGame;r.aimControlsBlocked=oldAimBlock;Object.assign(r.camera,oldCamera);}
  };
  flame.fade=checkFlameFade();flame.ok=flame.ok&&flame.fade.ok;
  const rpgMenu=equip('HeavyRPG');
  heavy.x=x;heavy.z=z;g.units=g.units.filter(unit=>unit!==target);
  const tank=g.spawnUnit(1,{x:x+1270,z,kind:'tank'});
  const rpgBefore=tank.hp,rpgFired=fireAt(armoredFiringPoint(tank)),armorLoss=rpgBefore-tank.hp;
  const explosion=g.events.some(event=>event.type==='explosion'&&event.weapon==='HeavyRPG');
  heavy.ammo=1;
  const maximumRange=fireAt({x:x+1650,z}).range;
  const rpg={menu:rpgMenu,damage:armorLoss,explosion,launch:rpgFired,maximumRange,
   ok:rpgMenu.ok&&rpgFired.ok&&rpgFired.count===1&&rpgFired.speed===1612&&rpgFired.range>1050&&maximumRange===1350&&Math.abs(armorLoss-629.37)<.000001&&explosion};
  const checkA10=kind=>{
   const airGame=new Game({mode:'Battle',playerTeam:-1,leftFaction:'US',rightFaction:'US',seed:284});
   airGame.units=[];airGame.covers=[];airGame.supports=[];airGame.vehicles=[];airGame.random=()=>.5;
   airGame.state.support.points[0]=220;
   const called=airGame.requestSupport(0,'a10',{x:1950,z:570});
   if(!called.ok)return {kind,error:called.reason,ok:false};
   const strike=airGame.supports[0];updateTacticalSupport(airGame,A10_RULES.WARNING_SECONDS);
   const round=strike.projectiles.find(p=>p.kind==='cannon');
   strike.projectiles=[round];
   for(const plane of strike.planes){plane.cannonShots=A10_RULES.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A10_RULES.ROCKETS_PER_PLANE;}
   const point={x:round.targetX,z:round.targetZ};
   let target;
   if(kind==='tank')target=airGame.spawnUnit(1,{kind:'tank',...point});
   else{
    airGame.state.support.points[1]=160;airGame.requestSupport(1,'armor',point);
    target=airGame.supports.find(v=>v.vehicleKind==='bradley');Object.assign(target,point);
   }
   const before=target.hp,tick=round.flightSeconds+.001;
   strike.age+=tick;updateAirstrike(airGame,strike,tick);
   const damage=before-target.hp,impact=airGame.effects.find(e=>e.type==='a10CannonImpact'&&e.armorContact);
   const originalGame=r.game,originalLine=r.line,originalCamera={...r.camera},ends=new Set();
   try{
    r.game=airGame;Object.assign(r.camera,{x:point.x,z:point.z,zoom:1,follow:false,followPlayer:false});
    r.line=function(from,to,...style){ends.add(to.x+','+to.y);return originalLine.call(this,from,to,...style);};
    if(impact)r.effect({...impact,life:impact.duration-.06});
   }finally{r.game=originalGame;r.line=originalLine;Object.assign(r.camera,originalCamera);}
   // The full-health Abrams also has its modern reactive armor reduction.
   const expected=kind==='tank'?80.64:144,sparks=ends.size;
   return {kind,damage,sparks,ok:!!impact&&Math.abs(damage-expected)<.000001&&sparks===9};
  };
  const a10={multiplier:A10_RULES.CANNON_ARMORED_DAMAGE_MULTIPLIER,armor:['tank','bradley'].map(checkA10)};
  a10.ok=a10.multiplier===1&&a10.armor.every(result=>result.ok);
  const deployedAir={
   US:[['a10',2090,700],['incendiary',INCENDIARY_RULES.RADIUS],['missile',MISSILE_RULES.BLAST_RADIUS]],
   Russia:[['a10',1900,1000],['incendiary',THERMOBARIC_RULES.RADIUS]],
   Europe:[['a10',2200,1150],['incendiary',RAFALE_RULES.SEARCH_RADIUS]],
   Pacific:[['incendiary',2025,1237.5]],
  };
  const airDefaults=[];
  for(const [faction,supports] of Object.entries(deployedAir)){
   $('#setup').click();form.elements.leftFaction.value=faction;form.requestSubmit();g.state.paused=true;
   g.player.x=g.width/2;g.player.z=g.depth/2;g.state.support.points[0]=5000;
   for(const [kind,widthOrRadius,depth] of supports){
    press('KeyB');
    const button=$('#support-menu button[data-support='+kind+']');
    button?.click();
    const preview=r.supportTarget,cost=5000-g.state.support.points[0];
    airDefaults.push({faction,kind,width:preview?.width,depth:preview?.depth,radius:preview?.radius,cost,
     ok:!!preview&&!preview.rearBlocked&&cost===0&&(depth===undefined?preview.radius===widthOrRadius:preview.width===widthOrRadius&&preview.depth===depth)});
    press('Escape');
   }
  }
  return {maps,choices,caps,legacyCap,exclusive,controlled,flame,rpg,a10,convoy,airDefaults,errors:__errors,
   ok:choices.join(',')==='赤铁铸造场,双闸干渠,风蚀采石场'&&maps.every(map=>map.ok&&map.overviewFits)
    &&caps.join(',')==='4,7,3'&&legacyCap===5&&exclusive&&controlled&&flame.ok&&rpg.ok&&a10.ok&&convoy.ok
    &&airDefaults.length===8&&airDefaults.every(row=>row.ok)&&!__errors.length};
 })().catch(error=>({ok:false,error:error.stack}))`);
}
async function inspectWz10Tuning(){
 const {WZ10_RULES,createWz10Support,normalizeWz10Target,updateWz10Support}=await import('./wz10-support.js');
 const Game=__game.constructor;
 const game=new Game({mode:'ArmorConflict',map:10,playerTeam:-1,leftFaction:'Pacific',rightFaction:'Russia',seed:287});
 game.units=[];game.covers=[];game.supplyStations=[];
 const point={x:game.width/2,z:game.depth/2};
 const target=game.spawnUnit(1,{...point,kind:'tank'});target.hp=target.maxHp=1e8;
 const support=createWz10Support(game,0,point,++game.id);
 const width=support.width,depth=support.depth;
 const oversized=normalizeWz10Target({...point,width:5000,depth:5000},game);
 const manual=normalizeWz10Target({...point,width:800,depth:380},game);
 const previewOk=width===2025&&depth===1237.5&&oversized.width===width&&oversized.depth===depth&&manual.width===800&&manual.depth===380;
 const shots=[],emit=game.emit.bind(game);
 game.emit=(type,data)=>{if(type==='shot'&&data.kind==='wz10-cover')shots.push(data);emit(type,data);};
 support.age=support.fireEnd;game.state.time=support.age;
 updateWz10Support(game,support,WZ10_RULES.FIRE_SECONDS);
 const check=(weapon,burst,pause,perAircraft)=>{
  const rounds=shots.filter(event=>event.weapon===weapon),period=burst+pause;
  const counts=[0,1].map(index=>rounds.filter(event=>event.planeIndex===index).length);
  const noPauseShots=rounds.every(event=>{
   const time=event.firedAt-support.fireStart;
   const phase=time-Math.floor((time+1e-7)/period)*period;
   return time>=-1e-7&&time<WZ10_RULES.FIRE_SECONDS&&phase<burst-1e-7;
  });
  return {burst,pause,counts,noPauseShots,ok:counts.every(count=>count===perAircraft)&&noPauseShots};
 };
 const cannon=check('WZ10_Cannon',1.8,.6,93),rockets=check('WZ10_Rocket',4/3,2/3,40);
 const independent=shots.some(({weapon,firedAt})=>weapon==='WZ10_Cannon'&&firedAt-support.fireStart>4/3&&firedAt-support.fireStart<1.8);
 return {width,depth,previewOk,cannon,rockets,independent,ok:previewOk&&cannon.ok&&rockets.ok&&independent};
}
async function inspectSu25Tuning(){
 const {SU25_RULES,createAirstrike,updateAirstrike}=await import('./air-support.js');
 const {GameAudio,SU25_ROCKET_EXPLOSION_GAIN}=await import('./audio.js');
 const Game=__game.constructor;
 const game=new Game({mode:'ArmorConflict',map:10,playerTeam:-1,leftFaction:'Russia',rightFaction:'US',seed:287});
 game.units=[];game.covers=[];
 const support=createAirstrike(game,0,{x:game.width/2,z:game.depth/2},++game.id,'ru');
 const launched=[],impacts=[],emit=game.emit.bind(game),near=(a,b)=>Math.abs(a-b)<1e-7;
 game.emit=(type,data)=>{
  if(type==='shot'&&data.weapon==='Su25_Rocket'){
   const shot=support.projectiles.at(-1);
   launched.push({planeId:shot.planeId,bornAt:shot.bornAt,speed:shot.speed});
  }
  if(type==='explosion'&&data.weapon==='Su25_Rocket')impacts.push({type,...data});
  emit(type,data);
 };
 support.age=support.planes.at(-1).attackEnd;
 game.state.time=support.age;
 updateAirstrike(game,support,support.age);
 const passes=support.planes.map(plane=>{
  const shots=launched.filter(round=>round.planeId===plane.id),duration=plane.attackEnd-plane.attackStart;
  const actualCadence=shots.every((round,index)=>near(round.bornAt-plane.attackStart,.033+index*1.65/36)&&round.speed===3000&&round.bornAt<plane.attackEnd);
  return {duration,shots:shots.length,actualCadence,ok:near(duration,1.65)&&shots.length===36&&actualCadence};
 });
 const voices=[],audio=new GameAudio();
 audio.play=async (sample,x,z,listener,shot,options)=>{voices.push({sample,gain:options.gain});};
 await audio.handle(impacts.slice(0,1),{x:game.width/2,z:game.depth/2});
 const impactAudio=voices[0],gainOk=near(impactAudio?.gain,6.75*1.3)&&near(SU25_ROCKET_EXPLOSION_GAIN,impactAudio?.gain)&&impactAudio?.sample==='Su25_RocketImpact';
 return {passes,impactAudio,gainOk,ok:passes.length===2&&passes.every(row=>row.ok)&&SU25_RULES.RUN_SECONDS===1.65&&gainOk};
}
async function runAirTuningSmoke(){
 return window.webContents.executeJavaScript(`(async()=>{
  const wz10=await (${inspectWz10Tuning.toString()})();
  const su25=await (${inspectSu25Tuning.toString()})();
  return {wz10,su25,ok:wz10.ok&&su25.ok};
 })().catch(error=>({ok:false,error:error.stack}))`);
}
async function runCombat288Smoke(){
 return window.webContents.executeJavaScript(`(async()=>{
  const {createAirstrike,updateAirstrike,SU25_RULES}=await import('./air-support.js');
  const {INCENDIARY_RULES:R}=await import('./incendiary-support.js');
  const {TYPHOON_RULES}=await import('./typhoon-cluster.js');
  const {WEAPONS}=await import('./arsenal.js');
  const {updateTacticalSupport}=await import('./tactical-support.js');
  const Game=__game.constructor,near=(a,b)=>Math.abs(a-b)<1e-7;
  const game=new Game({mode:'ArmorConflict',map:10,leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:288});
  game.units=[];game.covers=[];game.supports=[];game.supplyStations=[];
  const center={x:game.width/2,z:game.depth/2};
  const a10=createAirstrike(game,0,center,++game.id,'us');
  a10.age=a10.life;game.state.time=a10.age;updateAirstrike(game,a10,a10.life);
  const strafing={width:a10.width,depth:a10.depth,rounds:a10.planes.map(plane=>plane.cannonShots),impacts:a10.impacts};
  strafing.ok=strafing.width===2090&&strafing.depth===700&&strafing.rounds.join() === '229,229'&&strafing.impacts===482;
  const su25=createAirstrike(game,1,center,++game.id,'ru');
  su25.age=su25.life;game.state.time=su25.age;updateAirstrike(game,su25,su25.life);
  const sovietRockets={lead:(su25.flightPlan.first-center.x)-su25.width/2,passSeconds:SU25_RULES.RUN_SECONDS,rounds:su25.rocketShots};
  sovietRockets.ok=sovietRockets.lead===1650&&sovietRockets.passSeconds===1.65&&sovietRockets.rounds===72;
  game.state.support.points[0]=1500;
  const accepted=game.requestSupport(0,'incendiary',{areas:[-960,0,960].map(dx=>({x:center.x+dx,z:center.z}))});
  const strike=game.supports.find(support=>support.kind==='incendiary');
  if(!accepted.ok||!strike)throw Error('F-4E support rejected: '+JSON.stringify(accepted));
  const pairs=strike.planes.map(plane=>{
   const [a,b]=strike.areas.filter(area=>area.planeId===plane.id);
   return {gap:b.releaseAt-a.releaseAt,separation:Math.abs(a.x-b.x),radius:a.radius};
  });
  game.state.time+=strike.life;updateTacticalSupport(game,strike.life);
  const napalm={pairs,impacts:strike.impacts};
  napalm.ok=pairs.length===3&&pairs.every(pair=>near(pair.gap,.16)&&pair.separation===287.5&&pair.radius===R.RADIUS&&pair.separation<2*pair.radius)&&napalm.impacts===6;
  const t90=game.spawnUnit(1,{kind:'tank',x:center.x,z:center.z});
  const target=game.spawnUnit(0,{x:center.x-420,z:center.z});
  game.downUnit(target,t90);const onDown=t90.t90ConfirmedKills;
  game.killUnit(target,t90);const afterFinish=t90.t90ConfirmedKills;
  const veteran={onDown,afterFinish,ok:onDown===1&&afterFinish===1};
  const armorMultiplier=TYPHOON_RULES.BOMBLET_ARMORED_DAMAGE_MULTIPLIER;
  const baseSpreads=['AbramsCannon','BradleyCannon','BMPTAutocannon','ZBLCanister'].map(weapon=>WEAPONS[weapon].spread);
  return {strafing,sovietRockets,napalm,veteran,armorMultiplier,baseSpreads,ok:strafing.ok&&sovietRockets.ok&&napalm.ok&&veteran.ok&&armorMultiplier===1.5&&baseSpreads.join()==='0.01458,0.0216,0.0264,0.0168'};
 })().catch(error=>({ok:false,error:error.stack}))`);
}
async function runArmorBalanceSmoke(){
 return window.webContents.executeJavaScript(`(async()=>{
  const {ARMOR_CONFLICT_RULES}=await import('./game-modes.js');
  const {groundVehicleHull}=await import('./ground-vehicle-collision.js');
  const {ZTZ100_PASSIVES}=await import('./ztz100-passives.js');
  const Game=__game.constructor;
  const make=(options={})=>new Game({mode:'ArmorConflict',playerTeam:-1,leftFaction:'Pacific',rightFaction:'Russia',seed:286,...options});
  const convoy=[];
  for(const map of [10,11,12]){
   const game=make({map});game.random=()=>.5;game.state.time=8;game.updateMode(0);
   const loads=[0,1].map(team=>game.vehicles.filter(truck=>truck.team===team));
   const routes=loads.map(trucks=>trucks.map(truck=>truck.rearStationId));
   const lanes=loads.map((trucks,team)=>trucks.map(truck=>game.supplyStations.find(station=>station.team===team&&station.id===truck.rearStationId)?.z));
   const passengers=loads.map(trucks=>trucks.map(truck=>truck.cargo.length));
   const arrivals=game.vehicles.length===4&&loads.every((trucks,team)=>new Set(routes[team]).size===2&&
     trucks.every((truck,i)=>truck.z===lanes[team][i]&&truck.targetX===(team?game.width-340:340)&&truck.cargo.length===11));
   const riders=game.vehicles.flatMap(truck=>truck.cargo);
   for(let i=0;i<320&&game.vehicles.length;i++)game.updateVehicles(.1);
   const unloaded=!game.vehicles.length&&riders.length===44&&riders.every(unit=>unit.state!=='ride'&&!unit.invulnerable);
   for(const team of [0,1])while(game.armorConflictInfantryCount(team)<61+team*2)game.spawnUnit(team);
   game.state.time=16;game.updateMode(0);
   const partial=[0,1].map(team=>game.vehicles.filter(truck=>truck.team===team).map(truck=>truck.cargo.length));
   const counts=[0,1].map(team=>game.armorConflictInfantryCount(team));
   convoy.push({map:game.map.id,routes,lanes,passengers,unloaded,partial,counts,ok:arrivals&&unloaded&&counts.join(',')==='64,64'
    &&partial[0].length===2&&partial[0].reduce((a,b)=>a+b,0)===3&&partial[1].join(',')==='1'});
  }
  const wz10=await (${inspectWz10Tuning.toString()})();
  const aps=[];
  for(const weapon of ['AbramsCannon','BradleyCannon'])for(const close of [true,false]){
   const game=make();game.units=[];game.covers=[];game.supports=[];game.supplyStations=[];
   const tank=game.spawnUnit(0,{kind:'tank',x:game.width/2,z:game.depth/2});
   const {minX}=groundVehicleHull(tank),x=close?minX-25:minX-400,z=tank.z,h=60,charges=tank.ztz100Defense.charges;
   const id=++game.id;
   game.bullets.push({id,shotId:id,unitId:'native-cannon',team:1,weapon,x,z,h,dx:1,dz:0,
    prevX:x,prevZ:z,prevH:h,originX:x,originZ:z,startH:h,targetH:h,aimDistance:tank.x-x,
    blastRadius:150,speed:2600,distance:0,range:1400,age:0,damage:400,knockback:0,
    ignoreCoverIds:[],passedCoverIds:[],trail:[{x,z,h}]});
   game.updateBullets(.3);
   const hit=tank.maxHp-tank.hp,spent=charges-tank.ztz100Defense.charges;
   const intercepted=game.events.some(event=>event.type==='ztz100Intercept'&&event.projectileId===id);
   aps.push({weapon,close,hit,spent,intercepted,ok:close?hit>0&&spent===0&&!intercepted:hit===0&&spent===1&&intercepted});
  }
  const minShellDistance=ZTZ100_PASSIVES.SHELL_MIN_LAUNCH_DISTANCE;
  return {convoy,wz10,aps,minShellDistance,ok:ARMOR_CONFLICT_RULES.VEHICLES_PER_WAVE===2&&convoy.every(row=>row.ok)
   &&wz10.ok&&minShellDistance===120&&aps.every(row=>row.ok)};
 })().catch(error=>({ok:false,error:error.stack}))`);
}
async function runPlaytest289Smoke(){
 return window.webContents.executeJavaScript(`(async()=>{
  const $=selector=>document.querySelector(selector),g=__game,r=__renderer;
  const form=$('#config-form'),settle=()=>new Promise(resolve=>setTimeout(resolve,220));
  const {spawnBullets}=await import('./ballistics.js');
  const {updateCanalRelay}=await import('./canal-relay.js');
  if(!$('#settings').open)$('#setup').click();
  $('#open-training').click();await settle();
  const trainee=g.player,range=g.training;
  if(!range||trainee?.kind!=='tank')throw Error('Training range failed to open');
  const ifv=g.supports.find(unit=>g.isDeployedArmor(unit));
  const target=range.targets.find(unit=>unit.kind==='human'&&!unit.supportRole);
  const shooter=g.units.find(unit=>unit.team===0&&unit.kind==='human');
  if(!g.takeControl(shooter))throw Error('Could not select training infantry');
  shooter.x=target.x-410;shooter.z=target.z;
  spawnBullets(g,shooter,'AK',target,0,0);g.updateBullets(.25);await settle();
  const contact=$('#training-contact').textContent,shot=range.lastContact?.outcome;
  document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',bubbles:true}));
  await settle();
  const training={targets:range.targets.length,contact,shot,ifv:ifv?.cannon?.weapon,
   diagnosticsToggled:!range.diagnostics,visible:!$('#training-range-panel').hidden};
  training.ok=training.targets===3&&training.shot==='direct'&&contact.includes('直击')&&training.diagnosticsToggled&&training.visible&&!!training.ifv;
  const deploy=(mode,map)=>{
   $('#setup').click();form.elements.mode.value=mode;
   form.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));
   if(map!=null)form.elements.armorMap.value=String(map);
   form.elements.playerTeam.value='0';form.requestSubmit();
  };
  deploy('ArmorConflict',11);
  const relay=g.state.canalRelay,infantry=g.units.find(unit=>unit.team===0&&unit.kind==='human');
  if(!relay)throw Error('Double-Lock Canal relay missing');
  Object.assign(infantry,{x:relay.x,z:relay.z,h:0});updateCanalRelay(g,6);
  await settle();
  const canal={map:g.map.key,owner:relay.owner,captures:g.roundStats.sides[0].captures,caption:$('#map-caption').textContent};
  canal.ok=canal.map==='dry-canal'&&canal.owner===0&&canal.captures===1&&canal.caption.includes('北桥中继点');
  g.finish(0);await settle();
  const results=$('#battle-report');results.open=true;
  const recap={shown:!$('#result').hidden,text:$('#battle-report-content').textContent};
  recap.ok=recap.shown&&recap.text.includes('中继点夺取 1 次')&&recap.text.includes('武器直击率')&&recap.text.includes('支援实际伤害');
  deploy('Monster');g.state.time=717;await settle();
  const frontText=$('#horde-forecast').textContent;
  g.state.time=880;await settle();
  const bossText=$('#horde-forecast').textContent,defense=$('#horde-garrison').textContent;
  const horde={frontText,bossText,defense,visible:!$('#horde-defense').hidden};
  horde.ok=horde.visible&&frontText.includes('重甲群')&&bossText.includes('裂城巨兽')&&defense.includes('塔周守军');
  return {training,canal,recap,horde,ok:training.ok&&canal.ok&&recap.ok&&horde.ok};
 })().catch(error=>({ok:false,error:error.stack}))`);
}
async function createWindow(){
 const settings=readSettings();
 window=new BrowserWindow({width:1440,height:960,minWidth:960,minHeight:640,title:'铁锈前线 · 像素版',backgroundColor:'#10151a',show:false,icon:fs.existsSync(path.join(root,'assets/icon.ico'))?path.join(root,'assets/icon.ico'):undefined,webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,spellcheck:false,backgroundThrottling:!smoke}});
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 window.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('app://game/'))event.preventDefault();});
 window.webContents.session.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
 window.once('ready-to-show',()=>{if(playtest290Smoke)return;if(smoke)window.showInactive();else{if(settings.maximized)window.maximize();window.show();}});
 window.on('close',()=>{const before=readSettings();saveSettings({...before,maximized:window.isMaximized()});});
 window.webContents.on('render-process-gone',(_event,details)=>{
  fs.mkdirSync(app.getPath('userData'),{recursive:true});fs.appendFileSync(path.join(app.getPath('userData'),'crash.log'),new Date().toISOString()+' '+JSON.stringify(details)+'\n');
 });
 window.webContents.on('console-message',event=>{if(event.level==='error'||event.level===3)smokeErrors.push(event.message);});
 window.webContents.on('did-fail-load',(_event,code,message,url)=>{smokeErrors.push({code,message,url});});
 if(playtest293Smoke)window.webContents.setAudioMuted(true);
 menu();await window.loadURL('app://game/index.html');
 if(smoke){
  const deadline=Date.now()+45000;
  let state;
  while(Date.now()<deadline){
   state=await window.webContents.executeJavaScript("({game:!!window.__game,renderer:!!window.__renderer,ready:!!window.__renderer?.assets,units:window.__game?.units?.length,frames:Object.keys(window.__renderer?.assets?.frames||{}).length,errors:window.__errors||[],title:document.title,settingsOpen:!!document.querySelector('#settings[open]')})");
   if(state.game&&state.renderer&&state.ready)break;
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  fs.mkdirSync(testOutput,{recursive:true});fs.writeFileSync(path.join(testOutput,'loading-state.json'),JSON.stringify(state,null,2));
  if(playtest290Smoke){
   let playtest;
   try{
    if(!state?.ready)throw Error('Game resources did not finish loading');
    playtest=await require(playtest320Smoke?'./playtest320.cjs':playtest316Smoke?'./playtest316.cjs':playtest315Smoke?'./playtest315.cjs':playtest314Smoke?'./playtest314.cjs':playtest313Smoke?'./playtest313.cjs':playtest312Smoke?'./playtest312.cjs':playtest311Smoke?'./playtest311.cjs':playtest310Smoke?'./playtest310.cjs':playtest309Smoke?'./playtest309.cjs':playtest308Smoke?'./playtest308.cjs':playtest307Smoke?'./playtest307.cjs':playtest306Smoke?'./playtest306.cjs':playtest304Smoke?'./playtest304.cjs':playtest303Smoke?'./playtest303.cjs':playtest302Smoke?'./playtest302.cjs':playtest301Smoke?'./playtest301.cjs':playtest300Smoke?'./playtest300.cjs':playtest299Smoke?'./playtest299.cjs':playtest298Smoke?'./playtest298.cjs':playtest297Smoke?'./playtest297.cjs':playtest296Smoke?'./playtest296.cjs':playtest295Smoke?'./playtest295.cjs':playtest294Smoke?'./playtest294.cjs':playtest293Smoke?'./playtest293.cjs':playtest292Smoke?'./playtest292.cjs':playtest291Smoke?'./playtest291.cjs':'./playtest290.cjs')(window,testOutput);
   }catch(error){playtest={ok:false,error:String(error),stack:error.stack};}
   const report={mode:playtest322Smoke?'playtest-322':playtest321Smoke?'playtest-321':playtest320Smoke?'playtest-320':playtest316Smoke?'playtest-316':playtest315Smoke?'playtest-315':playtest314Smoke?'playtest-314':playtest313Smoke?'playtest-313':playtest312Smoke?'playtest-312':playtest311Smoke?'playtest-311':playtest310Smoke?'playtest-310':playtest309Smoke?'playtest-309':playtest308Smoke?'playtest-308':playtest307Smoke?'playtest-307':playtest306Smoke?'playtest-306':playtest305Smoke?'playtest-305':playtest304Smoke?'playtest-304':playtest303Smoke?'playtest-303':playtest302Smoke?'playtest-302':playtest301Smoke?'playtest-301':playtest300Smoke?'playtest-300':playtest299Smoke?'playtest-299':playtest298Smoke?'playtest-298':playtest297Smoke?'playtest-297':playtest296Smoke?'playtest-296':playtest295Smoke?'playtest-295':playtest294Smoke?'playtest-294':playtest293Smoke?'playtest-293':playtest292Smoke?'playtest-292':playtest291Smoke?'playtest-291':'playtest-290',checkedAt:new Date().toISOString(),runtime:process.versions.electron,version:app.getVersion(),...state,
    playtest,consoleErrors:smokeErrors,ok:playtest.ok&&app.getVersion()==='3.2.2'&&!state?.errors?.length&&!smokeErrors.length};
   fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
  }
  if(playtest289Smoke){
   const playtest=state?.ready?await runPlaytest289Smoke():{ok:false,error:'Game resources did not finish loading'};
   const report={mode:'playtest-289',checkedAt:new Date().toISOString(),runtime:process.versions.electron,version:app.getVersion(),...state,
    playtest,consoleErrors:smokeErrors,ok:playtest.ok&&app.getVersion()==='2.0.89'&&!state?.errors?.length&&!smokeErrors.length};
   fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
  }
  if(combat288Smoke){
   const combat=state?.ready?await runCombat288Smoke():{ok:false,error:'Game resources did not finish loading'};
   const report={mode:'combat-288',checkedAt:new Date().toISOString(),runtime:process.versions.electron,version:app.getVersion(),...state,
    combat,consoleErrors:smokeErrors,ok:combat.ok&&app.getVersion()==='2.0.88'&&!state?.errors?.length&&!smokeErrors.length};
   fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
  }
  if(airTuningSmoke){
   window.showInactive();
   const airTuning=state?.ready?await runAirTuningSmoke():{ok:false,error:'Game resources did not finish loading'};
   const report={mode:'air-tuning',checkedAt:new Date().toISOString(),runtime:process.versions.electron,version:app.getVersion(),...state,
    airTuning,consoleErrors:smokeErrors,ok:airTuning.ok&&!state?.errors?.length&&!smokeErrors.length};
   fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
  }
  if(armorBalanceSmoke){
   window.showInactive();
   const armorBalance=state?.ready?await runArmorBalanceSmoke():{ok:false,error:'Game resources did not finish loading'};
   const report={mode:'armor-balance',checkedAt:new Date().toISOString(),runtime:process.versions.electron,version:app.getVersion(),...state,
    armorBalance,consoleErrors:smokeErrors,ok:armorBalance.ok&&!state?.errors?.length&&!smokeErrors.length};
   fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
  }
  if(heavySmoke){
   window.showInactive();
   const heavyWeapons=state?.ready?await runHeavyWeaponsSmoke():{ok:false,error:'Game resources did not finish loading'};
   const report={mode:'heavy',checkedAt:new Date().toISOString(),runtime:process.versions.electron,version:app.getVersion(),...state,
    heavyWeapons,consoleErrors:smokeErrors,ok:heavyWeapons.ok&&!smokeErrors.length};
   fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
  }
  if(bossSmoke){
   window.showInactive();
   const hordeBoss=state?.ready?await runHordeBossSmoke():{ok:false,error:'Game resources did not finish loading'};
   const pacificTurret=state?.ready?await runPacificTurretSmoke():{ok:false,error:'Game resources did not finish loading'};
   const artSHA256=createHash('sha256').update(fs.readFileSync(path.join(root,'monster-boss-art.js'))).digest('hex');
   const contourSHA256=createHash('sha256').update(fs.readFileSync(path.join(root,'ground-vehicle-contours.js'))).digest('hex');
   const report={mode:'boss',checkedAt:new Date().toISOString(),runtime:process.versions.electron,protocol:window.webContents.getURL(),
    version:app.getVersion(),...state,hordeBoss,pacificTurret,artSHA256,contourSHA256,consoleErrors:smokeErrors,
    ok:!!(state?.game&&state.renderer&&state.ready&&state.units>0&&state.frames>6757&&state.errors.length===0&&hordeBoss.ok&&pacificTurret.ok&&smokeErrors.length===0)};
   fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
  }
  const modes114=await window.webContents.executeJavaScript(`(async()=>{
   const {PLAYABLE_MODES,normalizeMatchConfig}=await import('./game-modes.js'),options=[...document.querySelector('#mode').options].map(o=>o.value),old={mode:'Capture',map:4,leftFaction:'Hanza',rightFaction:'Stalker',weapon:'VAL',playerTeam:1},migrated=normalizeMatchConfig(old),removed=['Attack','Capture','Conflict','Duel'].every(mode=>new __game.constructor({mode}).config.mode==='Battle');
   const migratedFactions=__game.config.leftFaction==='US'&&__game.config.rightFaction==='Russia';
   return {options,startMode:__game.config.mode,startWeapon:__game.config.weapon,migrated,migratedFactions,ok:options.join(',')==='Battle,ArmorConflict,Monster'&&Object.keys(PLAYABLE_MODES).length===3&&__game.config.mode==='Battle'&&__game.config.weapon==='VAL'&&removed&&migratedFactions&&migrated.mode==='Battle'&&migrated.map===4&&migrated.weapon==='VAL'&&migrated.playerTeam===1};
  })()`);
  window.showInactive();
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  const snapshot=await window.webContents.capturePage();
  fs.writeFileSync(path.join(testOutput,'desktop.png'),snapshot.toPNG());
  await window.webContents.executeJavaScript("document.querySelector('#left-faction').value='US';document.querySelector('#right-faction').value='US';document.querySelector('#weapon').value='M240';document.querySelector('#config-form').requestSubmit();true",true);
  const deployment=await window.webContents.executeJavaScript("({counts:[0,1].map(t=>__game.units.filter(u=>u.team===t).length),playerHealth:__game.player.maxHp,infantryHealth:__game.units.filter(u=>!u.player).every(u=>u.maxHp===(u.team===0?230:276)),garrison:__game.fieldSupport.garrisonCounts.slice(),guns:[0,1].map(t=>__game.covers.filter(c=>c.team===t&&c.type==='pk').length)})");
  const musicUI124=await window.webContents.executeJavaScript(`(async()=>{
   const {MUSIC_TRACKS}=await import('./music.js'),m=window.__music,el=m.element,$=s=>document.querySelector(s),wait=async(fn,ms=6000)=>{const end=performance.now()+ms;while(performance.now()<end){if(fn())return true;await new Promise(r=>setTimeout(r,25));}return false;};
   $('#pause').click();const opened=$('#pause-menu').open&&__game.state.paused,clock=__game.time,position={x:__game.player.x,z:__game.player.z};
   const started=await m.unlock(),at=el.currentTime,advanced=await wait(()=>!el.paused&&el.currentTime>at+.05);const playback={started,advanced,before:at,after:el.currentTime,readyState:el.readyState,paused:el.paused};const playsWhilePaused=started&&advanced&&__game.time===clock;
   const media=[];for(const t of MUSIC_TRACKS){
    $('#music-track').value=t.id;$('#music-track').dispatchEvent(new Event('change',{bubbles:true}));
    const loaded=await wait(()=>m.state.trackId===t.id&&el.readyState>=1&&Number.isFinite(el.duration)&&el.duration>0&&!el.error&&!el.paused);
    const ratio=el.volume/m.volume,leveled=Math.abs(ratio-t.normalizationGain)<1e-7;
    media.push({id:t.id,duration:el.duration,loaded,loop:el.loop,local:el.currentSrc.startsWith('app://game/assets/music/'),leveled,
     normalizedLufs:t.integratedLufs+20*Math.log10(ratio)});
   }
   const levels=media.map(t=>t.normalizedLufs),loudnessSpread=Math.max(...levels)-Math.min(...levels);
   $('#music-next').click();await wait(()=>m.state.trackId===MUSIC_TRACKS[0].id&&!el.paused);const nextWrap=m.state.trackId===MUSIC_TRACKS[0].id;$('#music-previous').click();await wait(()=>m.state.trackId===MUSIC_TRACKS.at(-1).id&&!el.paused);const previousWrap=m.state.trackId===MUSIC_TRACKS.at(-1).id;
   $('#music-volume').value='42';$('#music-volume').dispatchEvent(new Event('input',{bubbles:true}));const volume=Math.abs(el.volume-.42*m.track.normalizationGain)<1e-7&&Math.abs(m.state.volume-.42)<1e-7;
   $('#sound').click();const muted=el.muted&&Math.abs(m.state.volume-.42)<1e-7&&!__audio.enabled;$('#sound').click();const unmuted=!el.muted&&__audio.enabled;
   const loopTrack=m.state.trackId,loopReady=await wait(()=>el.readyState>=2&&Number.isFinite(el.duration)&&el.seekable.length>0&&!el.paused);const loopDuration=el.duration;if(Number.isFinite(loopDuration))el.currentTime=loopDuration-.12;const looped=Number.isFinite(loopDuration)&&await wait(()=>el.currentTime<1&&!el.paused&&m.state.trackId===loopTrack,6000);
   $('#music-track').value=MUSIC_TRACKS[1].id;$('#music-track').dispatchEvent(new Event('change',{bubbles:true}));const selected=await wait(()=>m.state.trackId===MUSIC_TRACKS[1].id&&!el.paused&&el.readyState>=1);const range=await fetch(MUSIC_TRACKS[0].file,{headers:{Range:'bytes=0-3'}}),rangeBytes=await range.text(),invalid=await fetch(MUSIC_TRACKS[0].file,{headers:{Range:'bytes=999999999-'}}),partialContent={status:range.status,range:range.headers.get('Content-Range'),signature:rangeBytes,invalidStatus:invalid.status,ok:range.status===206&&rangeBytes==='OggS'&&range.headers.get('Content-Length')==='4'&&invalid.status===416};
   let saved;for(let i=0;i<50;i++){saved=await desktop.readSettings();if(saved.music?.trackId===MUSIC_TRACKS[1].id&&Math.abs(saved.music?.volume-.42)<1e-7)break;await new Promise(r=>setTimeout(r,20));}
   const persisted=saved.music?.trackId===MUSIC_TRACKS[1].id&&Math.abs(saved.music?.volume-.42)<1e-7,controls=[...$('#music-track').options].length===7&&$('#music-volume-value').textContent.includes('42'),frozen=__game.time===clock&&__game.player.x===position.x&&__game.player.z===position.z;
   return {opened,playsWhilePaused,playback,media,loudnessSpread,nextWrap,previousWrap,volume,muted,unmuted,loopReady,looped,loopDuration,partialContent,selected,persisted,controls,frozen,trackId:m.state.trackId,savedMusic:saved.music,ok:opened&&playsWhilePaused&&media.length===7&&media.every(t=>t.loaded&&t.loop&&t.local&&t.leveled)&&loudnessSpread<.15&&nextWrap&&previousWrap&&volume&&muted&&unmuted&&loopReady&&looped&&partialContent.ok&&selected&&persisted&&controls&&frozen};
  })()`,true);
  const volumeUI126=await window.webContents.executeJavaScript(`(async()=>{
   const $=s=>document.querySelector(s),a=__audio,m=__music,near=(x,y)=>Math.abs(x-y)<1e-6,set=(id,v)=>{$('#'+id+'-volume').value=String(v);$('#'+id+'-volume').dispatchEvent(new Event('input',{bubbles:true}));},clock=__game.time;
   const mix=(voice,effects,music)=>near(a.voiceOutput.gain.value,voice)&&near(a.effectsOutput.gain.value,effects)&&near(m.element.volume,music*m.track.normalizationGain)&&near(m.volume,music);
   const settled=async predicate=>{
    for(let frame=0;frame<12;frame++){if(predicate())return true;await new Promise(requestAnimationFrame);}
    return predicate();
   };
   const defaults=near(a.voiceVolume,1)&&near(a.effectsVolume,1);set('voice',37);set('effects',58);set('music',42);const live=await settled(()=>mix(.37,.58,.42));
   set('voice',0);const voiceZero=await settled(()=>mix(0,.58,.42));set('voice',37);set('effects',0);const effectsZero=await settled(()=>mix(.37,0,.42));set('effects',58);set('music',0);const musicZero=await settled(()=>mix(.37,.58,0));set('music',42);
   $('#sound').click();const muted=await settled(()=>a.output.gain.value===0&&m.element.muted);$('#sound').click();const restored=await settled(()=>near(a.output.gain.value,.30)&&!m.element.muted&&near(a.voiceVolume,.37)&&near(a.effectsVolume,.58)&&near(m.volume,.42));
   let saved;for(let i=0;i<50;i++){saved=await desktop.readSettings();if(near(saved.audioMix?.voiceVolume,.37)&&near(saved.audioMix?.effectsVolume,.58))break;await new Promise(r=>setTimeout(r,20));}
   const persisted=near(saved.audioMix?.voiceVolume,.37)&&near(saved.audioMix?.effectsVolume,.58)&&near(saved.music?.volume,.42),labels=$('#voice-volume-value').textContent==='37%'&&$('#effects-volume-value').textContent==='58%'&&$('#music-volume-value').textContent==='42%',frozen=$('#pause-menu').open&&__game.state.paused&&__game.time===clock;
   return {defaults,live,voiceZero,effectsZero,musicZero,muted,restored,persisted,labels,frozen,ok:defaults&&live&&voiceZero&&effectsZero&&musicZero&&muted&&restored&&persisted&&labels&&frozen};
  })()`,true);
  fs.writeFileSync(path.join(testOutput,'pause-music.png'),(await window.webContents.capturePage()).toPNG());
  const pauseBounds126=window.getBounds();window.setBounds({width:960,height:640});await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const compactAudio126=await window.webContents.executeJavaScript(`(()=>{const dialog=document.querySelector('#pause-menu'),body=dialog.querySelector('.pause-body'),footer=dialog.querySelector('.pause-actions').getBoundingClientRect(),header=dialog.querySelector('.pause-heading').getBoundingClientRect(),controls=['voice','effects','music'].map(id=>{const input=document.querySelector('#'+id+'-volume');input.scrollIntoView({block:'nearest'});const r=input.getBoundingClientRect(),b=body.getBoundingClientRect();return {id,visible:r.top>=b.top-1&&r.bottom<=b.bottom+1};});body.scrollTop=0;return {width:innerWidth,height:innerHeight,headerVisible:header.top>=0,footerVisible:footer.bottom<=innerHeight,scrollable:body.scrollHeight>body.clientHeight,controls,ok:header.top>=0&&footer.bottom<=innerHeight&&controls.every(c=>c.visible)};})()`);
  fs.writeFileSync(path.join(testOutput,'pause-audio-compact.png'),(await window.webContents.capturePage()).toPNG());window.setBounds(pauseBounds126);await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  await window.webContents.executeJavaScript(`(async()=>{for(const id of ['voice','effects']){const input=document.querySelector('#'+id+'-volume');input.value='0';input.dispatchEvent(new Event('input',{bubbles:true}));}for(let i=0;i<50;i++){const s=await desktop.readSettings();if(s.audioMix?.voiceVolume===0&&s.audioMix?.effectsVolume===0)return true;await new Promise(r=>setTimeout(r,20));}return false;})()`);
  await window.webContents.executeJavaScript("document.querySelector('#resume-game').click();true");
  window.focus();window.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});
  const musicKeys124=await window.webContents.executeJavaScript(`new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{if(document.querySelector('#pause-menu').open||Date.now()>end){clearInterval(t);resolve({opened:document.querySelector('#pause-menu').open,paused:__game.state.paused,x:__game.player.x,z:__game.player.z});}},20);})`);
  window.webContents.sendInputEvent({type:'keyDown',keyCode:'W'});
  await new Promise(resolve=>setTimeout(resolve,150));window.webContents.sendInputEvent({type:'keyUp',keyCode:'W'});
  const musicKeysFrozen124=await window.webContents.executeJavaScript(`__game.player.x===${musicKeys124.x}&&__game.player.z===${musicKeys124.z}`);
  window.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});
  const musicResumed124=await window.webContents.executeJavaScript(`new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{if(!document.querySelector('#pause-menu').open||Date.now()>end){clearInterval(t);resolve(!document.querySelector('#pause-menu').open&&!__game.state.paused);}},20);})`);
  const before=await window.webContents.executeJavaScript('({x:__game.player.x,z:__game.player.z,h:__game.player.h})');
  window.focus();window.webContents.sendInputEvent({type:'keyDown',keyCode:'W'});
  const movement=await window.webContents.executeJavaScript(`new Promise(resolve=>{const deadline=Date.now()+5000;const old=${JSON.stringify(before)};const timer=setInterval(()=>{const p=__game.player;if(p.z<old.z-10||Date.now()>deadline){clearInterval(timer);resolve({before:old,after:{x:p.x,z:p.z,h:p.h},ok:p.z<old.z-10&&p.h===0});}},30);})`);
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'W'});
  window.webContents.sendInputEvent({type:'keyDown',keyCode:'Q'});
  const commandOpened=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2500;const timer=setInterval(()=>{const open=!document.querySelector('#command-wheel').hidden;if(open||Date.now()>end){clearInterval(timer);resolve(open);}},30);})");
  window.webContents.sendInputEvent({type:'keyDown',keyCode:'1'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'1'});
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'command-wheel.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript("document.querySelector('#command-wheel [data-order=charge]').click();true");
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'Q'});
  const commandResult=await window.webContents.executeJavaScript("new Promise(resolve=>setTimeout(()=>resolve({opened:"+JSON.stringify(commandOpened)+",closed:document.querySelector('#command-wheel').hidden,order:__game.fieldSupport.lastOrder}),60))");
  await window.webContents.executeJavaScript("(()=>{const p=__game.player,s=__game.supplyStations.find(s=>s.team===p.team);p.x=s.x;p.z=s.z;p.ammo=0;p.grenades=0;p.medkits=0;p.cooldown=0;return true;})()");
  window.webContents.sendInputEvent({type:'keyDown',keyCode:'F'});
  const resupply=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2500;const timer=setInterval(()=>{const p=__game.player;if(p.ammo===p.magSize||Date.now()>end){clearInterval(timer);resolve({ammo:p.ammo,capacity:p.magSize,grenades:p.grenades,medical:p.medkits===Infinity?'infinite':p.medkits,ok:p.ammo===p.magSize&&p.grenades>0});}},30);})");
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'F'});
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'supply-armory.png'),(await window.webContents.capturePage()).toPNG());
  const supplyExchange=await window.webContents.executeJavaScript("(()=>{const open=document.querySelector('#supply-menu').open,count=document.querySelectorAll('#supply-weapons [data-weapon]').length;const option=document.querySelector('#supply-weapons [data-weapon=Toz]');option?.click();const p=__game.player;return {opened:open,choices:count,weapon:p.weapon,capacity:p.magSize,closed:!document.querySelector('#supply-menu').open,ok:open&&count===11&&p.weapon==='Toz'&&p.magSize===4&&p.ammo===4&&!document.querySelector('#supply-menu').open};})()");
  await window.webContents.executeJavaScript("__game.equip(__game.player,'M240');true");
  const aimPoint=await window.webContents.executeJavaScript("(()=>{const p=__game.player;p.x=760;p.z=380;p.ammo=p.magSize;p.cooldown=0;p.invulnerable=true;__renderer.draw(.016);const a=__renderer.project(1250,600,65),r=document.querySelector('#battle').getBoundingClientRect();return {x:Math.round(r.left+a.x),y:Math.round(r.top+a.y),before:p.x};})()");
  window.webContents.sendInputEvent({type:'mouseMove',x:aimPoint.x,y:aimPoint.y});
  window.webContents.sendInputEvent({type:'mouseDown',x:aimPoint.x,y:aimPoint.y,button:'left',clickCount:1});
  window.webContents.sendInputEvent({type:'keyDown',keyCode:'A'});
  const backwardsShot=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2500;const timer=setInterval(()=>{const p=__game.player;if(p.x<755&&p.ammo<p.magSize||Date.now()>end){clearInterval(timer);resolve({x:p.x,facing:p.facing,ammo:p.ammo,aimX:p.aimX,aimZ:p.aimZ,ok:p.x<755&&p.facing===1&&p.ammo<p.magSize&&p.aimX>p.x});}},30);})");
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'A'});
  window.webContents.sendInputEvent({type:'mouseUp',x:aimPoint.x,y:aimPoint.y,button:'left',clickCount:1});
  await window.webContents.executeJavaScript('__game.state.paused=true;new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'backwards-fire.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__game.player.ammo=0;__game.player.cooldown=0;__game.state.paused=false;true');
  window.webContents.sendInputEvent({type:'keyDown',keyCode:'R'});
  await window.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,100))');
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'R'});
  const reloadAnimation=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2500;const timer=setInterval(()=>{const p=__game.player;__game.state.paused=false;const nativeReloadStarted=p.reloadTime>0;if(nativeReloadStarted||Date.now()>end){clearInterval(timer);if(nativeReloadStarted){for(let i=0;i<600&&1-p.reloadTime/p.reloadDuration<.45;i++)__game.tick(1/60,{});}const progress=1-p.reloadTime/p.reloadDuration;__game.state.paused=true;resolve({nativeReloadStarted,duration:p.reloadDuration,remaining:p.reloadTime,progress,ammo:p.ammo,ok:nativeReloadStarted&&progress>=.45&&progress<.9&&p.ammo===0});}},30);})");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'reload-belt.png'),(await window.webContents.capturePage()).toPNG());
  const detail=await window.webContents.executeJavaScript(`(async()=>{__game.state.paused=true;const m=await fetch('./assets/audio/manifest.json').then(r=>r.json());const ctx=new AudioContext();let decoded=0;for(const name of m.files){const bytes=await fetch('./assets/audio/'+name).then(r=>r.arrayBuffer());const b=await ctx.decodeAudioData(bytes);if(b.duration>0)decoded++;}await ctx.close();const medicalSilent=(await __audio.handle([{type:'heal'},{type:'revive'}],__game.player)).length===0;__game.state.paused=false;for(let i=0;i<480;i++)__game.tick(1/60,{});__game.state.paused=true;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.x=1200;__renderer.camera.z=380;__renderer.draw(.016);return {audioFiles:decoded,audioFilesExpected:m.files.length,medicalSilent,finite:__game.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.z)&&Number.isFinite(u.hp)),canvas:{width:__renderer.width,height:__renderer.height,pixelStep:__renderer.pixelStep},errors:window.__errors};})()`,true);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'battle.png'),(await window.webContents.capturePage()).toPNG());
  const support=await window.webContents.executeJavaScript("({sandbags:[0,1].map(t=>__game.covers.filter(c=>c.rearDefense&&c.team===t&&c.type==='sandbag').length),guns:[0,1].map(t=>__game.covers.filter(c=>c.team===t&&c.type==='pk').length),stations:__game.supplyStations.length,garrison:__game.fieldSupport.garrisonCounts,operators:__game.units.filter(u=>u.garrisonRole==='pk'&&u.mounted).length})");
  await window.webContents.executeJavaScript('__renderer.camera.x=650;__renderer.draw(.016);true');
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'rear-blue.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__renderer.camera.x=1950;__renderer.draw(.016);true');
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'rear-orange.png'),(await window.webContents.capturePage()).toPNG());
  const checkSpectatorAudio177=`(async()=>{
   const {MELEE_GAIN}=await import('./audio.js'),a=__audio,g=__game,r=__renderer,mode=g.config.mode;
   const hero=g.player,original={...r.camera},paused=g.state.paused,effects=a.effectsVolume;
   if(!hero||!a.context||!a.spatialVoices)return {mode,ok:false};
   const raf=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const x=g.width/2,z=g.depth/2,sources=[];
   const track=async play=>{
    const before=new Set(a.spatialVoices.keys());
    const played=await play(),pair=[...a.spatialVoices].find(([source])=>!before.has(source));
    if(pair)sources.push(pair[0]);
    return {played,source:pair?.[0],entry:pair?.[1]};
   };
   const view=async (x,zoom)=>{Object.assign(r.camera,{x,z,zoom,follow:false,followPlayer:false});await raf();};
   try{
    g.state.paused=true;a.setEffectsVolume(0);
    for(const type of ['keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(type,{code:'Tab',bubbles:true,cancelable:true}));
    await view(x,1);
    const entered=!g.player&&g.spectating&&a.listener?.spectating&&a.listener.x===r.camera.x&&a.listener.z===r.camera.z;
    const {played,source,entry}=await track(()=>a.play('explosion',x+350,z,undefined,false,{rate:.25}));
    if(!entry)return {mode,entered,played,ok:false};
    const first={volume:entry.volume,pan:entry.panValue};
    await view(x-550,1);
    const away={volume:entry.volume,pan:entry.panValue};
    await view(x-550,.6);
    const wide={volume:entry.volume,pan:entry.panValue,zoom:a.listener?.zoom};
    await view(x+700,1);
    const movedAcross=entry.panValue<0&&a.spatialVoices.get(source)===entry;
    const effect=await track(()=>a.handle([{type:'melee',x:a.listener.x,z:a.listener.z}]));
    const melee=effect.entry?.volume;
    const tookControl=g.takeControl(hero);await raf();
    const returned=tookControl&&a.listener?.spectating===false&&a.listener.x===hero.x&&a.listener.z===hero.z&&a.listener.zoom===1;
    return {mode,entered,first,away,wide,movedAcross,melee,returned,
     ok:entered&&played&&away.volume<first.volume&&away.pan>first.pan&&wide.volume>away.volume&&wide.pan<away.pan&&wide.zoom===.6
      &&movedAcross&&effect.played[0]&&Math.abs(melee-MELEE_GAIN)<1e-6&&MELEE_GAIN===.6&&returned};
   }finally{
    for(const source of sources)try{source.stop();}catch{}
    if(g.player!==hero)g.takeControl(hero);
    Object.assign(r.camera,original);g.state.paused=paused;a.setEffectsVolume(effects);
   }
  })()`;
  const spectatorBattle177=await window.webContents.executeJavaScript(checkSpectatorAudio177,true);
  const newCombat=await window.webContents.executeJavaScript(`(()=>{
   const Game=__game.constructor,g=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',weapon:'Toz',seed:534},{legacyFactions:true});
   g.covers=[];g.vehicles=[];const p=g.player,e=g.units.find(u=>u.team!==p.team);g.units=[p,e];p.x=800;p.z=380;p.cooldown=0;p.invulnerable=true;e.x=1400;e.z=380;e.hp=e.maxHp=10000;e.action={type:'hold',targetId:e.id};e.actionTime=Infinity;g.random=()=>.5;
   const hp=e.hp,ammo=p.ammo;g.fire(p,e);const pellets=g.bullets.length,immediate=e.hp;g.updateBullets(.2);const moving=g.bullets.every(b=>b.distance>0&&b.speed>1000);g.state.paused=true;
   window.__combatShowcase=g;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=1.25;__renderer.camera.x=1100;__renderer.camera.z=380;__renderer.pointer={x:-100,y:-100};__renderer.draw(.016);
   const d=new Game({mode:'Battle',map:1,playerTeam:-1,seed:535}),bag=d.covers.find(c=>c.rearDefense&&c.team===1&&c.type==='sandbag');d.covers=[bag];d.units=[];const a=d.spawnUnit(0,{x:bag.x-300,z:bag.z,weapon:'AK'}),v=d.spawnUnit(1,{x:bag.x+150,z:bag.z,weapon:'AK'});a.cooldown=0;v.hp=v.maxHp=1000;d.random=()=>.5;d.fire(a,v);d.updateBullets(.4);const damaged=bag.hp<bag.maxHp&&bag.hp>0,blocked=v.hp===1000,passes=!d.blocksCoverFor(bag,1),opposes=d.blocksCoverFor(bag,0);d.damageCover(bag,bag.maxHp,a);const destroyed=!d.covers.includes(bag);
   const victim=d.spawnUnit(1,{x:1800,z:400});d.random=()=>.25;d.hit(victim,10000,{attacker:a});const direct=victim.state;const wounded=d.spawnUnit(1,{x:1800,z:440});d.random=()=>.75;d.hit(wounded,10000,{attacker:a});
   const ai=new Game({mode:'Battle',playerTeam:-1,seed:536}),u=ai.units.find(u=>u.team===0),enemy=ai.units.find(u=>u.team===1);ai.units=[u,enemy];ai.state.nextVehicle=[Infinity,Infinity];ai.covers=[{id:'middle',type:'crate',x:1000,z:380,w:120,d:90,h:75}];ai.vehicles=[];Object.assign(u,{x:800,z:380,grenades:0,medkits:0,cooldown:0,rushCooldown:Infinity,garrisonRole:null,invulnerable:true});ai.equip(u,'AK');Object.assign(enemy,{x:1400,z:380,hp:10000,maxHp:10000,grenades:0,medkits:0,action:{type:'hold',targetId:enemy.id},actionTime:Infinity});let utilized=false;for(let i=0;i<300;i++){ai.tick(1/60,{});utilized ||= !!u.covering;if(utilized&&enemy.hp<10000)break;}
   return {pellets,oneShell:p.ammo===ammo-1,noInstantDamage:immediate===hp,moving,damagedRearCover:damaged,enemyBlocked:blocked,friendlyPasses:passes,enemyCollides:opposes,destroyed,directDeath:direct==='death',woundedAlternative:wounded.state==='wounded',centralCoverAI:utilized&&enemy.hp<10000,ok:pellets===5&&immediate===hp&&moving&&damaged&&blocked&&passes&&opposes&&destroyed&&direct==='death'&&wounded.state==='wounded'&&utilized&&enemy.hp<10000};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'shotgun-flight.png'),(await window.webContents.capturePage()).toPNG());
  const flightImpact=await window.webContents.executeJavaScript("(()=>{const g=__combatShowcase,p=g.units.find(u=>u.team===1),old=p.hp;g.state.paused=false;g.updateBullets(1);g.state.paused=true;const ok=p.hp<old;__renderer.game=__game;delete window.__combatShowcase;return ok;})()");
  const scenery=[];
  for(let map=1;map<=8;map++){
   const value=await window.webContents.executeJavaScript(`(()=>{document.querySelector('#map').value='${map}';document.querySelector('#mode').value='Battle';document.querySelector('#player-team').value='-1';document.querySelector('#config-form').requestSubmit();__game.state.paused=true;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.35;__renderer.camera.x=__game.width/2;__renderer.camera.z=__game.depth/2;__renderer.draw(.016);return {map:__game.map.key,id:__game.map.id,width:__game.width,depth:__game.depth,title:__game.map.layout.title,solids:__game.covers.filter(c=>c.terrainSolid).length,routes:__game.map.layout.routes.length,props:__renderer.scenery.length,kinds:[...new Set(__renderer.scenery.map(p=>p.kind))]};})()`);
   scenery.push(value);await window.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,120))');
   fs.writeFileSync(path.join(testOutput,'map-'+map+'.png'),(await window.webContents.capturePage()).toPNG());
  }
  const coalitionDeployment174=await window.webContents.executeJavaScript(`(()=>{
   const $=s=>document.querySelector(s),g=__game,r=__renderer,cases=[];
   for(const faction of ['US','Europe','Russia']){
    $('#setup').click();$('#mode').value='Monster';$('#mode').dispatchEvent(new Event('change',{bubbles:true}));
    $('#monster-player-lane').value=String(['US','Russia','Europe'].indexOf(faction));$('#monster-player-lane').dispatchEvent(new Event('change',{bubbles:true}));
    const fields=[...document.querySelectorAll('[data-monster-setup]')].every(e=>!e.hidden)&&[...document.querySelectorAll('[data-battle-setup]')].every(e=>e.hidden);
    $('#config-form').requestSubmit();g.state.paused=true;
    const counts=['US','Russia','Europe'].map(key=>g.coalitionCount(key)),enemies=g.units.filter(u=>u.kind==='monster');
    const allied=g.units.filter(u=>u.kind==='human');
    const correctSide=allied.every(u=>u.team===0)&&enemies.every(u=>u.team===1);
    const chosen=g.player?.ownerFaction===faction&&g.config.playerFaction===faction;
    const controlBlocked=!g.takeControl(allied.find(u=>u.ownerFaction!==faction)?.id);
    const guns=g.covers.filter(c=>c.type==='pk'&&c.rearDefense),stations=g.supplyStations.map(s=>s.ownerFaction);
    const layout=g.map.id===9&&g.width===9600&&g.depth===4200&&g.map.hordeEntries.length===7;
    cases.push({faction,fields,counts,monsters:enemies.length,chosen,controlBlocked,correctSide,layout,stations,guns:guns.length,
     ok:fields&&counts.every(n=>n===24)&&enemies.length===60&&chosen&&controlBlocked&&correctSide&&layout&&new Set(stations).size===3&&guns.length===0});
   }
   Object.assign(r.camera,{x:g.width/2,z:g.depth/2,zoom:1,follow:false,followPlayer:false});
   r.adjustZoom(10000);r.draw(.016);
   return {cases,zoom:r.camera.zoom,ok:cases.every(c=>c.ok)&&r.camera.zoom<.25};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  fs.writeFileSync(path.join(testOutput,'coalition-overview.png'),(await window.webContents.capturePage()).toPNG());
  const coalitionCards174=await window.webContents.executeJavaScript(`(async()=>{
   const g=__game,$=s=>document.querySelector(s);
   g.state.support.points.splice(0,3,150,380,540);
   await new Promise(resolve=>setTimeout(resolve,150));
   if($('#pause-menu').open)$('#pause').onclick();
   g.state.paused=true;
   if(!$('#support-open').onclick())return {settingsOpen:$('#settings').open,pauseOpen:$('#pause-menu').open,ok:false};
   const selected=$('#support-title').textContent,points=$('#support-balance').textContent;
   const cards=[...document.querySelectorAll('#support-cards article h3')].map(n=>n.textContent);
   const route=$('#support-cards [data-kind="armor"] small')?.textContent;
   const armorStatus=$('#support-cards [data-kind="armor"] .support-status')?.textContent;
   const tankStatus=$('#support-cards [data-kind="tank"] .support-status')?.textContent;
   const hud=[...document.querySelectorAll('[data-coalition-faction]')].map(n=>n.querySelector('small').textContent);
   return {selected,points,cards,route,armorStatus,tankStatus,hud,ok:selected.includes('俄军')&&points==='380'&&cards.includes('BMPT 坦克支援车')&&cards.includes('苏-34 温压弹空袭')&&hud.join(',')==='150 分,380 分,540 分'};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  fs.writeFileSync(path.join(testOutput,'coalition-support.png'),(await window.webContents.capturePage()).toPNG());
  const coalitionHorde174=await window.webContents.executeJavaScript(`(async()=>{
   const {supportAccount}=await import('./tactical-support.js'),g=__game,r=__renderer;
   const cameraX=r.camera.x,expected={x:g.player?.x??g.width/2,z:g.player?.z??g.depth/2};
   document.querySelector('#support-cards [data-support="armor"]')?.click();
   const marker=r.supportTarget,marked=marker?.kind==='armor'&&marker.x===expected.x&&marker.z===expected.z&&r.camera.x===cameraX;
   const hint=document.querySelector('#support-target-instructions').textContent;
   document.querySelector('#close-support').onclick();
   const routePreview=marked&&r.camera.x===cameraX&&!r.supportTarget&&hint.includes('指定部署点')&&hint.includes('自由机动');
   const factions=['US','Russia','Europe'],opening=g.state.horde.interval;
   const dead=g.units.filter(u=>u.team===1).slice(0,3),accountsBefore=factions.map(key=>supportAccount(g,0,key).points);
   for(const [i,key] of factions.entries()){
    const attacker=g.units.find(u=>u.ownerFaction===key);g.killUnit(dead[i],attacker);
    g.units.filter(u=>u.ownerFaction===key&&u!==g.player).slice(0,i+1).forEach(u=>g.killUnit(u));
   }
   const accounted=factions.every((key,i)=>supportAccount(g,0,key).points===accountsBefore[i]+10);
   g.state.paused=false;g.state.time=8;
   const firstWaveAt=g.state.nextMonster;
   g.state.nextMonster=Infinity;g.updateMode(1/60);g.state.nextMonster=firstWaveAt;
   const transports=g.vehicles.map(v=>({faction:v.ownerFaction,cargo:v.cargo.length,z:v.z}));
   const capacity=factions.every(key=>g.coalitionCount(key)===24)&&transports.map(v=>v.cargo).join(',')==='1,2,3'&&new Set(transports.map(v=>v.z)).size===3;
   g.state.support.points[1]=400;
   const otherBefore=supportAccount(g,0,'Europe').points;
   const call=g.requestSupport(0,'armor',{x:g.width/2,z:2100},'Russia');
   const funded=call.ok&&supportAccount(g,0,'Russia').points===240&&supportAccount(g,0,'Russia').readyAt.armor>g.time
    &&!supportAccount(g,0,'Europe').readyAt.armor&&supportAccount(g,0,'Europe').points===otherBefore
    &&g.supports.some(s=>s.supportFaction==='ru'&&s.ownerFaction==='Russia');
   const waveSamples=[];
   for(let i=0;i<3;i++){
    if(i===2)for(const u of g.units.filter(u=>u.kind==='monster'&&u.hp>0).slice(0,22))g.killUnit(u);
    g.state.time=Math.max(g.time,g.state.nextMonster);g.updateMode(1/60);
    waveSamples.push([g.state.waves,g.state.horde.nextWaveSize,g.state.horde.interval]);
   }
   const variants=[...new Set(g.units.filter(u=>u.hp>0&&u.kind==='monster').map(u=>u.monsterVariant))].sort();
   const limits=waveSamples.every((a,i)=>a[0]===i+1&&a[2]<opening&&(i===0||a[1]>waveSamples[i-1][1]&&a[2]<waveSamples[i-1][2]));
   const titan=g.units.find(u=>u.hp>0&&u.monsterVariant==='titan');
   g.state.paused=true;
   Object.assign(r.camera,{x:9200,z:titan?.z??2100,zoom:1.1,follow:false,followPlayer:false});
   r.draw(.016);
   return {accounted,capacity,transports,funded,variants,waveSamples,routePreview,ok:accounted&&capacity&&funded&&limits&&variants.join(',')==='brute,runner,titan,walker'};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  fs.writeFileSync(path.join(testOutput,'coalition-horde.png'),(await window.webContents.capturePage()).toPNG());
  const coalitionMonster174={deployment:coalitionDeployment174,cards:coalitionCards174,horde:coalitionHorde174,
   ok:coalitionDeployment174.ok&&coalitionCards174.ok&&coalitionHorde174.ok};
  const monsterArmor175=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{COALITION_ARMOR_ROUTE}=await import('./battle-rules.js');
   const {supportAccount,updateTacticalSupport}=await import('./tactical-support.js');
   const g=new Game({mode:'Monster',playerFaction:'Russia',seed:17506});
   g.units=[];
   const sectors=['US','Russia','Europe'],requestedX=g.width*COALITION_ARMOR_ROUTE.forwardFraction;
   const vehicles=sectors.map(faction=>{
    const z=g.coalitionBase(faction).z,account=supportAccount(g,0,faction);
    const target=g.spawnUnit(1,{kind:'monster',x:requestedX+530,z});
    target.maxHp=target.hp=100000;
    g.state.support.points[account.slot]=160;
    const funded=g.requestSupport(0,'armor',{x:2500,z},faction);
    const v=g.supports.find(a=>a.kind==='armor'&&a.ownerFaction===faction);
    if(v)Object.assign(v,{persistentArmor:false,phase:'advancing'});
    return {faction,z,funded:funded.ok,initialStop:v?.stopRemaining,requested:v?.centerX,v};
   });
   if(vehicles.some(row=>!row.v))return {ok:false};
   const dt=.05,arrivals=new Map(),departures=new Map(),missiles=[];
   for(let i=0;i<1800&&vehicles.some(({v})=>v.phase!=='finished');i++){
    g.state.time+=dt;updateTacticalSupport(g,dt);
    for(const {v} of vehicles){
     if(v.phase==='holding'&&!arrivals.has(v.id))arrivals.set(v.id,{x:v.x,z:v.z,at:g.time-(COALITION_ARMOR_ROUTE.stopSeconds-v.stopRemaining)});
     if(v.phase==='reversing'&&!departures.has(v.id))departures.set(v.id,g.time-v.retreatTime);
    }
    for(const e of g.events.splice(0))if(e.type==='missileLaunch'&&e.kind==='bradleyMissile'&&e.volley==='retreat')missiles.push(e);
   }
   const routes=vehicles.map(({faction,z,funded,initialStop,requested,v})=>{
    const arrival=arrivals.get(v.id),departure=departures.get(v.id),hold=departure-arrival?.at;
    const shots=missiles.filter(m=>m.supportId===v.id).map(m=>m.launchedAt);
    return {faction,z,funded,initialStop,requested,arrival,hold,shots,finished:v.phase==='finished',
     ok:funded&&initialStop===10&&requested===6720&&Math.abs(arrival?.x-requested)<.01&&Math.abs(arrival?.z-z)<.01
      &&Math.abs(hold-10)<1e-6&&shots.length===2&&Math.abs(shots[0]-departure)<1e-6&&Math.abs(shots[1]-shots[0]-.65)<1e-6&&v.phase==='finished'};
   });
   const battle=new Game({mode:'Battle',playerTeam:0,seed:17507});
   battle.state.support.points[0]=160;battle.requestSupport(0,'armor',{x:1200,z:550});
   const check=battle.supports[0],original=check?.centerX===battle.width/2&&check?.stopRemaining===6;
   return {routes,original,ok:routes.every(route=>route.ok)&&original};
  })()`);
  const monsterRadio175=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{supportAccount}=await import('./tactical-support.js');
   await __audio.ready;
   await __audio.radio.preload();
   const context=__audio.context,probe=new __audio.constructor();
   probe.context=context;probe.output=context.createGain();probe.output.gain.value=0;probe.output.connect(context.destination);
   probe.buffers=__audio.buffers;probe.radio.buffers=new Map(__audio.radio.buffers);
   const make=()=>new Game({mode:'Monster',playerFaction:'US',seed:17551});
   const call=(g,faction,kind,cost)=>{
    g.events=[];g.state.support.points[supportAccount(g,0,faction).slot]=cost;
    return g.requestSupport(0,kind,{x:5600,z:2100},faction).ok;
   };
   const g=make();
   const first=call(g,'Russia','armor',160),russian=g.events.find(e=>e.type==='supportArrived');
   const second=call(g,'Europe','missile',80),european=g.events.find(e=>e.type==='supportArrived');
   const own=call(g,'US','missile',80),american=g.events.find(e=>e.type==='supportArrived');
   await probe.updateVoices(g);
   const reports=await probe.handle([russian,european,american].filter(Boolean),g.player);
   await probe.radio.current?.promise;
   const spoken=probe.radio.played.map(e=>e.supportId),voiceScope=first&&second&&own&&!european
    &&reports.join(',')==='false,true'&&spoken.join(',')===String(american?.supportId);
   probe.radio.reset();
   const alliedWarnings=[];
   for(const faction of ['Russia','Europe']){
    const alliedNuke=make(),alliedArmed=call(alliedNuke,faction,'nuke',5000);
    const event=alliedNuke.events.find(e=>e.type==='nuclearArmed');
    await probe.updateVoices(alliedNuke);
    const playback=probe.warning.current?.source,played=probe.warning.playedCount;
    const bufferMatches=playback?.buffer===probe.radio.buffers.get('nuclearWarning');
    const duplicate=event?await probe.handle([event]):[];
    const once=duplicate[0]===true&&probe.warning.current?.source===playback&&probe.warning.playedCount===played;
    const priority=probe.radio.priorityBlocked;
    alliedNuke.state.paused=true;
    await probe.updateVoices(alliedNuke);
    const paused=!probe.warning.state.playing&&probe.warning.state.paused;
    alliedNuke.state.paused=false;
    await probe.updateVoices(alliedNuke);
    const resumed=probe.warning.state.playing;
    alliedWarnings.push({faction,countdown:alliedNuke.state.nuclearStrike?.remaining,bufferMatches,once,priority,paused,resumed,
     ok:alliedArmed&&!!playback&&bufferMatches&&alliedNuke.state.nuclearStrike?.remaining===10&&once&&priority&&paused&&resumed});
   }
   const alliedCountdown=alliedWarnings.every(row=>row.ok);
   const ownNuke=make(),ownArmed=call(ownNuke,'US','nuke',5000);
   await probe.updateVoices(ownNuke);
   const ownCountdown=ownArmed&&probe.warning.state.playing;
   const impact=(await probe.handle([{type:'explosion',kind:'missile',team:0,ownerFaction:'Russia',x:g.player.x,z:g.player.z}],g.player))[0];
   probe.warning.reset();probe.radio.reset();probe.output.disconnect();
   return {reports,spoken,voiceScope,alliedCountdown,alliedWarnings,ownCountdown,impact,ok:voiceScope&&alliedCountdown&&ownCountdown&&impact};
  })()`,true);
  const monsterArtCapture175=await window.webContents.executeJavaScript(`(async()=>{
   const {monsterSpriteFrame}=await import('./renderer.js');
   const atlas=__renderer.assets?.monsterAtlas;
   if(!atlas)return {ok:false};
   const examples=[
    ['walker','游荡者','瘦削轮廓 · 破旧衣物'],
    ['runner','疾袭者','低伏身形 · 长腿与利爪'],
    ['brute','重甲怪','宽厚体型 · 分节甲壳'],
    ['titan','泰坦','高耸双角 · 厚重甲片'],
   ];
   const canvas=document.createElement('canvas');canvas.width=1392;canvas.height=623;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.fillStyle='#142724';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle='#f4e5c3';ctx.font='bold 30px sans-serif';ctx.fillText('隔离工业区 · 怪物图鉴',30,45);
   ctx.fillStyle='#a5b6a7';ctx.font='16px sans-serif';ctx.fillText('站姿按同一比例 · 下方展示攻击动作',31,75);
   const tile=document.createElement('canvas');tile.width=160;tile.height=120;
   const pixels=tile.getContext('2d');
   const draw=(frame,x,y,scale)=>{
    ctx.drawImage(atlas,frame.x,frame.y,frame.w,frame.h,x-frame.px*scale,y-frame.py*scale,frame.w*scale,frame.h*scale);
   };
   const measurements=examples.map(([kind,title,detail],i)=>{
    const x=28+i*336,center=x+153,idle=monsterSpriteFrame(kind,'idle',.1);
    const attack=monsterSpriteFrame(kind,'melee',0,{progress:.54});
    ctx.fillStyle='#233a35';ctx.fillRect(x,102,328,492);
    ctx.fillStyle='#31483e';ctx.fillRect(x+1,368,326,1);
    ctx.fillRect(x+1,542,326,1);
    ctx.fillStyle='#f2d496';ctx.font='bold 22px sans-serif';ctx.fillText(title,x+15,138);
    ctx.fillStyle='#b5c5b3';ctx.font='14px sans-serif';ctx.fillText(detail,x+16,164);
    draw(idle,center,367,1.97);
    draw(attack,center,540,1.35);
    ctx.fillStyle='#a4b0a3';ctx.fillText('攻击姿势',x+16,576);
    pixels.clearRect(0,0,tile.width,tile.height);
    pixels.drawImage(atlas,idle.x,idle.y,idle.w,idle.h,0,0,idle.w,idle.h);
    const data=pixels.getImageData(0,0,tile.width,tile.height).data,colors=new Set();
    let left=tile.width,right=-1,top=tile.height,bottom=-1,ink=0,outline=0;
    for(let p=0;p<data.length/4;p++){
     if(data[p*4+3]<128)continue;
     const x=p%tile.width,y=Math.floor(p/tile.width);
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);ink++;
     const [red,green,blue,alpha]=data.subarray(p*4,p*4+4);
     if(alpha===255)colors.add(red*65536+green*256+blue);
     if(alpha===153&&Math.abs(red-16)<=1&&Math.abs(green-22)<=1&&Math.abs(blue-27)<=1)outline++;
    }
    const firstWalk=monsterSpriteFrame(kind,'walk',.01),nextWalk=monsterSpriteFrame(kind,'walk',.32);
    return {kind,width:right-left+1,height:bottom-top+1,colors:colors.size,ink,outline,
     walked:firstWalk.x!==nextWalk.x||firstWalk.y!==nextWalk.y,attacks:idle.x!==attack.x||idle.y!==attack.y};
   });
   const [walker,runner,brute,titan]=measurements;
   const ok=measurements.every(row=>row.ink>800&&row.colors>=12&&row.walked&&row.attacks)
    &&runner.height<walker.height&&brute.width>walker.width&&titan.height>brute.height;
   return {measurements,atlasSize:[atlas.naturalWidth,atlas.naturalHeight],image:canvas.toDataURL('image/png'),ok};
  })()`);
  const {image:monsterArtImage175,...monsterArt175}=monsterArtCapture175;
  if(monsterArtImage175)fs.writeFileSync(path.join(testOutput,'monster-variants.png'),Buffer.from(monsterArtImage175.slice(monsterArtImage175.indexOf(',')+1),'base64'));
  const monsterPolish175={art:monsterArt175,armor:monsterArmor175,radio:monsterRadio175,
   preview:coalitionHorde174.routePreview,ok:monsterArt175.ok&&monsterArmor175.ok&&monsterRadio175.ok&&coalitionHorde174.routePreview
    &&coalitionCards174.route?.includes('自由机动')&&coalitionCards174.route.includes('持续驻场')&&coalitionCards174.route.includes('补给维修半径 420')};
  const rallyMovement176=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTank,TANK_RALLY_RULES:R}=await import('./tank-support.js');
   return ['Battle','Monster'].map(mode=>{
    const g=new Game({mode,playerFaction:'US',leftFaction:'US',rightFaction:'Europe',seed:17600});
    g.units=[];g.covers=[];g.vehicles=[];
    const x=Math.round(g.width*.53),z=Math.round(g.depth*.43),anchor={x,z};
    const tank=g.spawnUnit(0,{kind:'tank',x:x-90,z,targetX:x,targetZ:z});
    const enemy=g.spawnUnit(1,{kind:mode==='Monster'?'monster':'human',x:x+(mode==='Monster'?410:230),z});
    let largest=0;
    const tick=(seconds,input)=>{
     for(let i=0;i<Math.round(seconds*60);i++){
      g.state.time+=1/60;updateTank(g,tank,1/60,input);
      if(tank.deploymentComplete&&!input)largest=Math.max(largest,Math.hypot(tank.x-x,tank.z-z));
     }
    };
    if(mode==='Monster'){
     // Let the tank reach its rally before testing its response to an approaching monster.
     tick(4);enemy.x=x+240;
    }
    tick(6);
    const fallBack=tank.x-x,retreated=tank.deploymentComplete&&fallBack<-70;
    enemy.x=x+1300;tick(8);
    const closeIn=tank.x-x,advanced=closeIn>70;
    enemy.hp=0;enemy.state='death';tick(5);
    const regrouped=Math.hypot(tank.x-x,tank.z-z)<30;
    const beforeManual=tank.x;tick(1.25,{moveX:1});
    const manual=tank.x>beforeManual+70,anchorFixed=tank.deployTarget.x===anchor.x&&tank.deployTarget.z===anchor.z;
    const bounded=largest<=R.RADIUS+1;
    return {mode,fallBack,closeIn,largest,retreated,advanced,regrouped,manual,anchorFixed,bounded,
     ok:retreated&&advanced&&regrouped&&manual&&anchorFixed&&bounded};
   });
  })()`);
  const coalitionBalance176=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {SUPPORTS,supportAccount,tankSupportCount,deployPendingSupport}=await import('./tactical-support.js');
   const skills=['missile','armor','tank','a10','incendiary','nuke'],expected=[15,45,80,40,55,0];
   const factions=['US','Russia','Europe'];
   const cases=factions.map(faction=>{
    const g=new Game({mode:'Monster',playerFaction:faction,seed:17602});
    const {slot}=supportAccount(g,0,faction),points=g.state.support.points;
    const start=20,point={x:5000,z:2100,width:1400,depth:750,areas:[{x:4700,z:1500},{x:5300,z:2100},{x:5600,z:2800}]};
    g.state.time=start;points[slot]=10000;
    const bought=skills.map(kind=>g.requestSupport(0,kind,point,faction).ok);
    const seconds=skills.map(kind=>supportAccount(g,0,faction).readyAt[kind]-start);
    const independent=factions.filter(other=>other!==faction).every(other=>Object.values(supportAccount(g,0,other).readyAt).every(value=>value===0));
    const countdown=g.state.nuclearStrike?.remaining;
    const reservations=tankSupportCount(g,0,faction)===1&&supportAccount(g,0,faction).pending.length===1;
    g.state.time=start+3;deployPendingSupport(g);
    g.state.time=start+79.9;const tooEarly=g.requestSupport(0,'tank',point,faction);
    g.state.time=start+80;const overflow=g.requestSupport(0,'tank',point,faction);
    const tanks=g.units.filter(u=>u.kind==='tank'&&u.ownerFaction===faction).length;
    return {faction,bought,seconds,countdown,independent,reservations,tanks,overflow:overflow.reason,
     ok:bought.every(Boolean)&&seconds.every((value,i)=>value===(i===0&&faction==='Russia'?25:expected[i]))&&independent&&countdown===10
      &&!tooEarly.ok&&tooEarly.reason.includes('冷却')&&reservations&&tanks===1&&!overflow.ok&&overflow.reason.includes('1')};
   });
   const g=new Game({mode:'Battle',playerTeam:0,seed:17603}),now=20;
   g.state.time=now;g.state.support.points[0]=2000;
   const pos={x:g.width/2,z:g.depth/2};
   const base=g.requestSupport(0,'tank',pos),baseSeconds=g.state.support.readyAt[0].tank-now;
   g.state.time=now+SUPPORTS.tank.cooldown;
   const baseLimit=!g.requestSupport(0,'tank',pos).ok&&tankSupportCount(g,0)===1;
   return {cases,baseSeconds,baseLimit,ok:base.ok&&baseSeconds===90&&baseLimit&&cases.every(row=>row.ok)};
  })()`);
  const pixelArt176=monsterArt175.ok&&monsterArt175.measurements.every(row=>row.colors<=36&&row.outline>0);
  const rallyAndHorde176={movement:rallyMovement176,balance:coalitionBalance176,tankStatus:coalitionCards174.tankStatus,pixelArt:pixelArt176,
   ok:rallyMovement176.every(row=>row.ok)&&coalitionBalance176.ok&&pixelArt176&&/0\s*\/\s*1/.test(coalitionCards174.tankStatus??'')};
  const spectatorMonster177=await window.webContents.executeJavaScript(checkSpectatorAudio177,true);
  const spectatorAudio177={battle:spectatorBattle177,monster:spectatorMonster177,warnings:monsterRadio175.alliedWarnings,
   ok:spectatorBattle177.ok&&spectatorBattle177.mode==='Battle'&&spectatorMonster177.ok&&spectatorMonster177.mode==='Monster'&&monsterRadio175.ok};
  const viewportShake178=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),r=__renderer,original={...r.camera},previous=r.game;
   try{
    return ['Battle','Monster'].map(mode=>{
     const g=new Game({mode,playerTeam:0,playerFaction:'US',seed:17812});
     r.game=g;
     const x=g.width*.70,z=g.depth*.5,elsewhere=g.width*.15;
     g.state.time=4.12;
     g.effects=[{type:'cameraShake',x,z,h:0,life:.5,duration:.55,strength:6,startedAt:4,sourceId:17812}];
     const impulse=g.effects[0];
     const sample=(cameraX,zoom)=>{
      Object.assign(r.camera,{x:cameraX,z,zoom,follow:false,followPlayer:false});r.draw(.016);
      const projected=r.project(x,z,65),world=r.screenToWorld(projected.x,projected.y,65);
      return {length:Math.hypot(r.shakeOffset.x,r.shakeOffset.y),aimError:Math.hypot(world.x-x,world.z-z),x:r.camera.x};
     };
     const near=sample(x,1.35),wide=sample(x,.7),offCenter=sample(x-580,1.35),far=sample(elsewhere,1.35);
     const detached=!!g.player&&Math.abs(g.player.x-x)>800&&near.length>0;
     impulse.global=true;
     const globalNear=sample(x,1.35),globalFar=sample(elsewhere,1.35),globalWide=sample(elsewhere,.7);
     g.state.paused=true;const paused=sample(x,1.35).length===0;
     g.state.paused=false;g.state.time=5;impulse.life=0;const expired=sample(x,1.35).length===0;
     const coordinates=[near,wide,offCenter,far,globalNear,globalFar,globalWide].every(point=>point.aimError<1e-6);
     return {mode,near,wide,offCenter,far,detached,globalNear,globalFar,globalWide,paused,expired,coordinates,
      ok:detached&&near.length>wide.length&&wide.length>0&&offCenter.length<near.length&&far.length===0
       &&globalNear.length===globalFar.length&&globalFar.length>globalWide.length&&globalWide.length>0&&paused&&expired&&coordinates};
    });
   }finally{r.game=previous;Object.assign(r.camera,original);r.draw(.016);}
  })()`);
  const adaptiveArmor178=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {BRADLEY_ADVANCE_RULES:R,BRADLEY_RULES,supportAccount,updateTacticalSupport}=await import('./tactical-support.js');
   return ['Battle','Monster'].flatMap(mode=>['US','Russia','Europe'].map((faction,index)=>{
    const team=mode==='Battle'&&faction==='Russia'?1:0,sign=team?-1:1;
    const g=new Game({mode,playerFaction:faction,leftFaction:faction,rightFaction:faction,seed:17825+index});
    g.units=[];g.covers=[];g.vehicles=[];
    const z=g.depth*.5,toward=x=>team?g.width-x:x;
    if(faction==='Europe')g.covers.push({id:'adapt-distant-wall',type:'terrain',terrainSolid:true,x:toward(g.width*.4),z:z+420,w:220,d:180,h:240});
    const {slot}=supportAccount(g,team,faction);g.state.support.points[slot]=160;
    const call=g.requestSupport(team,'armor',{x:g.width/2,z},faction),car=g.supports.find(v=>v.kind==='armor');
    if(!call.ok||!car)return {mode,faction,ok:false};
    Object.assign(car,{persistentArmor:false,phase:'advancing'});
    const nominalX=car.centerX,nominalSeconds=car.stopRemaining,dt=.05,missiles=[];
    const hostile=(x,dz=0)=>{
     const u=g.spawnUnit(1-team,{x,z:z+dz,kind:mode==='Monster'?'monster':'human'});u.hp=u.maxHp=100000;return u;
    };
    const crowd=Array.from({length:4},(_,i)=>hostile(toward(g.width*.28)+sign*i*15,15*i));
    const tick=()=>{
     g.state.time+=dt;updateTacticalSupport(g,dt);
     missiles.push(...g.events.splice(0).filter(e=>e.type==='missileLaunch'&&e.kind==='bradleyMissile'&&e.volley==='retreat'&&e.supportId===car.id));
    };
    const until=(condition)=>{for(let i=0;i<1000&&!condition();i++)tick();return condition();};
    const foundPause=until(()=>car.advancePauseUsed||car.phase!=='advancing')&&car.advancePauseUsed===true;
    const pausedAt=car.x,pausedTracks=car.trackDistance,shotCount=car.cannonShots+car.mgShots;
    let pausedTicks=foundPause?1:0;
    while(foundPause&&car.advancePauseRemaining>1e-8&&pausedTicks<80){tick();if(car.movementDirection===0&&car.x===pausedAt&&car.trackDistance===pausedTracks)pausedTicks++;else break;}
    const firedWhileStopped=car.cannonShots+car.mgShots>shotCount;
    for(const u of crowd){u.hp=0;u.state='death';}
    hostile(nominalX+sign*1080);
    for(const advance of [145,265,360])g.spawnUnit(team,{x:nominalX+sign*advance,z,faction});
    const reachedNominal=until(()=>car.phase!=='advancing')&&car.phase==='holding'&&Math.abs(car.x-nominalX)<1e-5;
    const nominalStart=g.time-(nominalSeconds-car.stopRemaining);
    const deepened=until(()=>car.deepAdvance||car.phase!=='holding')&&car.deepAdvance===true;
    const deepEntered=g.time;
    const reachedDeep=until(()=>car.phase!=='advancing')&&car.phase==='holding'&&Math.abs(car.x-car.deepGoalX)<1e-5;
    const extra=(car.x-nominalX)*sign,deepStart=g.time-(R.DEEP_STOP_SECONDS-car.stopRemaining);
    const reversed=until(()=>car.phase==='reversing'||car.phase==='finished')&&car.phase==='reversing'&&car.movementDirection===-sign;
    const departTime=g.time-car.retreatTime;
    const finished=until(()=>car.phase==='finished')&&!g.supports.includes(car)&&Math.abs(car.x-car.entryX)<1e-5;
    const launches=missiles.map(e=>e.launchedAt-departTime);
    return {mode,faction,team,pausedSeconds:pausedTicks*dt,firedWhileStopped,nominalSeconds,extra,extraHold:departTime-deepStart,launches,finished,
     ok:foundPause&&Math.abs(pausedTicks*dt-R.PAUSE_SECONDS)<1e-6&&firedWhileStopped&&reachedNominal
      &&nominalSeconds===(mode==='Monster'?10:BRADLEY_RULES.STOP_SECONDS)&&deepened&&Math.abs(deepEntered-nominalStart-nominalSeconds)<dt+1e-6
      &&reachedDeep&&Math.abs(extra-R.DEEP_DISTANCE)<1e-5&&reversed&&Math.abs(departTime-deepStart-R.DEEP_STOP_SECONDS)<1e-5
      &&finished&&launches.length===2&&Math.abs(launches[0])<1e-5&&Math.abs(launches[1]-.65)<1e-5};
   }));
  })()`);
  const cameraAndArmor178={view:viewportShake178,vehicles:adaptiveArmor178,
   ok:viewportShake178.every(row=>row.ok)&&adaptiveArmor178.every(row=>row.ok)};
  const rallyHandoff179=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTank,TANK_RALLY_RULES}=await import('./tank-support.js');
   return ['Battle','Monster'].map(mode=>{
    const faction=mode==='Monster'?'Russia':'US',g=new Game({mode,playerFaction:faction,playerTeam:0,leftFaction:faction,seed:17901});
    g.units=[];g.covers=[];
    const station=g.supplyStations.find(s=>s.team===0&&(mode==='Battle'||s.ownerFaction===faction));
    const initial={x:station.x+925,z:station.z},requested={x:initial.x+500,z:initial.z};
    const tank=g.spawnUnit(0,{kind:'tank',...initial,targetX:requested.x,targetZ:requested.z,ownerFaction:faction});
    const infantry=g.spawnUnit(0,{x:initial.x,z:initial.z+90,faction});
    const point=()=>({x:tank.x,z:tank.z}),at=(a,b)=>a?.x===b.x&&a?.z===b.z,dt=1/60;
    const step=input=>{g.state.time+=dt;updateTank(g,tank,dt,input);};
    const drive=(input,steps=100)=>{for(let i=0;i<steps;i++)step(input);};
    const firstControl=g.takeControl(tank.id);drive({moveX:1,moveZ:1});
    const first=point();
    const drove=first.x>initial.x+90&&first.z>initial.z+90&&at(tank.deployTarget,requested);
    g.spectate();
    const released=!g.player&&g.spectating&&!tank.player&&at(tank.deployTarget,first)&&at(tank.rally?.anchor,first);
    const secondControl=g.takeControl(tank.id);drive({moveX:-1,moveZ:.3},150);
    const second=point(),changed=second.x<first.x-45&&Math.hypot(first.x-second.x,first.z-second.z)>120;
    const reselect=g.takeControl(tank.id)&&at(tank.deployTarget,first);
    Object.assign(tank,{navGoal:requested,navPath:[requested],repairRoute:{phase:'return',front:requested}});
    g.state.paused=true;
    const switched=g.takeControl(infantry.id)&&g.player===infantry&&!tank.player&&at(tank.deployTarget,second)&&at(tank.rally?.anchor,second);
    const cleared=tank.navGoal===null&&tank.navPath?.length===0&&tank.repairRoute===null&&tank.rally?.path.length===0;
    g.state.paused=false;tank.hp=.24*tank.maxHp;step();
    const withdrawal=tank.repairRoute?.phase==='withdraw'&&at(tank.repairRoute?.front,second);
    for(let i=0;i<4200&&tank.repairRoute;i++)step();
    const finalPosition=point(),returned=tank.hp===tank.maxHp&&tank.repairRoute===null&&at(tank.rally?.anchor,second)
     &&Math.hypot(second.x-finalPosition.x,second.z-finalPosition.z)<=TANK_RALLY_RULES.ARRIVAL_DISTANCE;
    return {mode,requested,first,second,finalPosition,drove,released,reselect,switched,cleared,withdrawal,returned,
     ok:firstControl&&secondControl&&drove&&released&&changed&&reselect&&switched&&cleared&&withdrawal&&returned};
   });
  })()`);
  const forcefieldRules180=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{supportAccount}=await import('./tactical-support.js');
   return ['Battle','Monster'].map(mode=>{
    const g=new Game({mode,leftFaction:'Europe',rightFaction:'US',playerFaction:'Europe',playerTeam:0,seed:18001});
    g.units=[];g.covers=[];
    const owner=mode==='Monster'?'Europe':undefined,x=g.width*.4,z=g.depth*.5;
    const infantry=g.spawnUnit(0,{x,z,faction:'Europe'}),heavy=g.spawnUnit(0,{x:x+50,z,faction:'Europe',supportRole:'heavy'});
    const wounded=g.spawnUnit(0,{x:x+100,z,faction:'Europe'}),riding=g.spawnUnit(0,{x:x+150,z,faction:'Europe'});
    wounded.state='wounded';riding.state='ride';
    const corpse=g.spawnUnit(0,{x:x+200,z,faction:'Europe'});g.killUnit(corpse);
    const tank=g.spawnUnit(0,{x:x+300,z,kind:'tank',faction:'Europe',ownerFaction:owner});
    const ally=mode==='Monster'?g.spawnUnit(0,{x:x-100,z,faction:'Russia'}):null;
    const enemy=g.spawnUnit(1,{x:x+510,z,kind:mode==='Monster'?'monster':'human'});
    const {slot}=supportAccount(g,0,owner);g.state.support.points[slot]=240;
    const armor=g.requestSupport(0,'armor',{x,z},owner),ifv=g.supports.find(s=>s.kind==='armor');
    if(!armor.ok||!ifv)return {mode,ok:false};
    g.events.length=0;
    const call=g.requestSupport(0,'missile',undefined,owner),wait=supportAccount(g,0,owner).readyAt.missile-g.time;
    const members=[infantry,heavy,wounded,riding,tank,ifv],capacity=members.map(u=>u.forcefield?.hp),startHp=infantry.hp,startShield=infantry.forcefield?.hp;
    const correct=members.every((u,i)=>capacity[i]===u.maxHp*.1&&u.forcefield.maxHp===capacity[i]);
    const exclusive=[corpse,enemy,ally].filter(Boolean).every(u=>!u.forcefield),noMissile=g.supports.every(s=>s.kind!=='missile')&&!g.events.some(e=>e.type==='supportArrived');
    const pulses=g.effects.filter(e=>e.type==='forcefieldGranted').length;
    const filtered=g.hit(infantry,startShield/2,{attacker:enemy}),firstHit=filtered===0&&infantry.hp===startHp&&infantry.forcefield?.hp===startShield/2;
    const overflow=g.hit(infantry,startShield/2+12,{attacker:enemy});
    const broken=overflow===0&&infantry.forcefield?.hp===0&&infantry.hp===startHp&&g.effects.some(e=>e.type==='forcefieldHit'&&e.broken);
    const nextHit=g.hit(infantry,12,{attacker:enemy});
    const afterBreak=nextHit===12&&infantry.hp===startHp-12&&g.events.filter(e=>e.type==='forcefieldBreak'&&e.unitId===infantry.id).length===1;
    const heavyHp=heavy.hp;
    const exact=g.hit(heavy,heavy.forcefield?.hp/.6,{attacker:enemy});
    const equality=exact===0&&heavy.hp===heavyHp&&heavy.forcefield?.hp===0&&g.events.filter(e=>e.type==='forcefieldBreak'&&e.unitId===heavy.id).length===1;
    const tankHp=tank.hp,woundedHp=wounded.hp;
    const blast=g.hit(tank,tank.forcefield?.hp*2+24,{attacker:enemy,kind:'blast'});
    const burn=g.hit(wounded,wounded.forcefield?.hp+12,{attacker:enemy,kind:'burn'});
    const splashBlocked=blast===0&&tank.hp===tankHp&&tank.forcefield?.hp===0;
    const burnBlocked=burn===0&&wounded.hp===woundedHp&&wounded.forcefield?.hp===0;
    const early=!g.requestSupport(0,'missile',undefined,owner).ok;
    g.state.time+=wait;g.state.support.points[slot]=80;
    const refresh=g.requestSupport(0,'missile',undefined,owner).ok&&members.every((u,i)=>u.forcefield?.hp===capacity[i]);
    return {mode,capacity,pulses,wait,correct,exclusive,noMissile,firstHit,broken,afterBreak,equality,splashBlocked,burnBlocked,early,refresh,
     ok:call.ok&&call.affectedUnits===6&&call.effectKind==='forcefield'&&correct&&pulses===6&&exclusive&&noMissile&&wait===(mode==='Monster'?15:25)
      &&firstHit&&broken&&afterBreak&&equality&&splashBlocked&&burnBlocked&&early&&refresh};
   });
  })()`);
  const leopardRally180=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTank,TANK_RALLY_RULES:R}=await import('./tank-support.js');
   return ['Battle','Monster'].map(mode=>{
    const firstMove=faction=>{
     const g=new Game({mode,leftFaction:faction,playerFaction:faction,playerTeam:0,seed:18006});
     g.units=[];g.covers=[];
     const x=g.width*.6,z=g.depth/2;
     const tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z,ownerFaction:faction});
     const enemy=g.spawnUnit(1,{x:x+(mode==='Monster'?1300:240),z,kind:mode==='Monster'?'monster':'human'});
     const step=()=>{g.state.time+=1/60;updateTank(g,tank,1/60);};
     if(mode==='Monster'){
      for(let i=0;i<540&&!tank.moving;i++)step();
      if(!tank.moving)return null;
      for(let i=0;i<300&&tank.moving;i++)step();
      if(tank.moving)return null;
      const stoppedX=tank.x,stoppedAt=g.time;
      // Outside emergency evasion distance, the regular Leopard rally cadence still applies.
      enemy.x=stoppedX+410;
      for(let i=0;i<540;i++){
       step();
       if(stoppedX-tank.x>.01)return g.time-stoppedAt;
      }
      return null;
     }
     for(let i=0;i<540;i++){
      step();
      if(Math.hypot(tank.x-x,tank.z-z)>.01)return g.time;
     }
     return null;
    };
    const leopard=firstMove('Europe'),abrams=firstMove('US'),threshold=R.LEOPARD_STILL_SECONDS;
    return {mode,leopard,abrams,threshold,ok:threshold===6&&leopard>=threshold&&leopard<threshold+R.REPLAN_SECONDS+2/60&&abrams>0&&abrams<2&&leopard-abrams>=4};
   });
  })()`);
  const largeBattle=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Monster',playerTeam:-1,map:1,leftFaction:'Normal',seed:1400},{legacyFactions:true});
   const h=g.state.humanTeam,m=g.state.monsterTeam;while(g.units.filter(u=>u.team===h).length<48)g.spawnUnit(h);while(g.units.filter(u=>u.team===m).length<96)g.spawnUnit(m,{kind:'monster'});
   for(const u of g.units){u.invulnerable=true;u.grenades=0;u.medkits=Infinity;}
   const start=performance.now();for(let i=0;i<120;i++){g.tick(1/60,{});g.events.length=0;}const simulationMilliseconds=performance.now()-start;
   const old=__renderer.game;__renderer.game=g;const renderStart=performance.now();for(let i=0;i<12;i++)__renderer.draw(.016);const averageRenderMilliseconds=(performance.now()-renderStart)/12;__renderer.game=old;
   const counts=[h,m].map(t=>g.units.filter(u=>u.team===t).length),health=g.units.every(u=>u.maxHp===(u.kind==='monster'?1000:200)),finite=g.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.z)&&Number.isFinite(u.hp));
   return {counts,health,finite,simulationMilliseconds,averageRenderMilliseconds,ok:counts[0]===48&&counts[1]===96&&health&&finite};
  })()`);
  const combat15=await window.webContents.executeJavaScript(`(()=>{
   const Game=__game.constructor,magazines=[];
   for(const faction of ['Normal','Fascist']){
    const g=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:faction,rightFaction:'Normal',seed:1500},{legacyFactions:true}),p=g.player,gun=g.covers.find(c=>c.type==='pk'&&c.team===0),enemy=g.units.find(u=>u.team===1),expected=faction==='Fascist'?480:240;
    g.units=[p,enemy];g.state.nextVehicle=[Infinity,Infinity];g.covers=[gun];Object.assign(enemy,{action:{type:'hold',targetId:enemy.id},actionTime:Infinity});p.x=gun.mountX;p.z=gun.mountZ;g.interact(p,gun);
    const initial=gun.ammo,capacity=gun.magSize;gun.ammo=0;const reload=g.requestReload(p);for(let i=0;i<360;i++)g.tick(1/60,{});const loaded=gun.ammo;
    gun.ammo=expected-7;g.dismount(p);g.interact(p,gun);magazines.push({faction,initial,capacity,loaded,remount:gun.ammo,ok:initial===expected&&capacity===expected&&reload&&loaded===expected&&gun.ammo===expected-7});
   }
   const transports=[];
   for(const mode of ['Battle','Monster'])for(const roll of [0,.5,.999999]){
    const g=new Game({mode,map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1501},{legacyFactions:true});g.random=()=>roll;g.state.time=8;g.updateMode(1/60);const car=g.vehicles.find(v=>v.team===0),expected=6+Math.floor(roll*3);transports.push({mode,count:car?.cargo.length,expected,ok:car?.cargo.length===expected});
   }
   const clipped=new Game({mode:'Battle',playerTeam:-1,seed:1502});while(clipped.units.filter(u=>u.team===0&&u.hp>0).length<34)clipped.spawnUnit(0);clipped.random=()=>.999999;clipped.state.time=8;clipped.updateMode(1/60);const remainder=clipped.vehicles.find(v=>v.team===0)?.cargo.length===2&&clipped.state.reserves[0]===Infinity;
   const g=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',weapon:'AK',seed:1503},{legacyFactions:true}),p=g.player,healthy=g.units.find(u=>u.team===1);g.units=[p,healthy];g.state.nextVehicle=[Infinity,Infinity];g.covers=[];g.vehicles=[];p.x=500;p.z=380;p.cooldown=0;p.invulnerable=true;Object.assign(healthy,{x:1100,z:380,hp:10000,maxHp:10000,action:{type:'hold',targetId:healthy.id},actionTime:Infinity});const downed=g.spawnUnit(1,{x:750,z:380,faction:'Bandit'});g.downUnit(downed,p);const bleed=downed.bleedTime,hp=downed.hp;g.random=()=>.5;g.fire(p,healthy);g.updateBullets(.12);
   const passedForeground=g.bullets.length===1&&g.bullets[0].x>downed.x+downed.radius,untouched=downed.hp===hp&&downed.bleedTime===bleed;g.state.paused=true;window.__downedShowcase=g;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=1.2;__renderer.camera.x=900;__renderer.camera.z=380;__renderer.draw(.016);
   return {magazines,transports,remainder,passedForeground,untouched,ok:magazines.every(m=>m.ok)&&transports.every(t=>t.ok)&&remainder&&passedForeground&&untouched};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'downed-bullet-passage.png'),(await window.webContents.capturePage()).toPNG());
  const execution=await window.webContents.executeJavaScript("(()=>{const g=__downedShowcase,p=g.player,downed=g.units.find(u=>u.state==='wounded'),healthy=g.units.find(u=>u.team===1&&u!==downed),hp=healthy.hp;g.state.paused=false;g.updateBullets(.4);const hitBehind=healthy.hp<hp;Object.assign(p,{x:downed.x-65,z:downed.z,aimX:downed.x,aimZ:downed.z,cooldown:0});g.melee(p);const executed=downed.state==='death'&&downed.hp===0&&g.state.kills[p.team]===1;__renderer.game=__game;delete window.__downedShowcase;return {hitBehind,executed,ok:hitBehind&&executed};})()");
  const reinforcements16=await window.webContents.executeJavaScript(`(()=>{
   const Game=__game.constructor,g=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Fascist',map:1,seed:1600},{legacyFactions:true});
   for(const u of g.units)Object.assign(u,{cooldown:Infinity,grenades:1,grenadeCooldown:Infinity,medkits:Infinity,invulnerable:true});
   for(let i=0;i<900;i++){g.tick(1/60,{});g.events.length=0;}
   const mounted=[0,1].map(t=>g.units.filter(u=>u.team===t&&u.garrisonRole==='pk'&&u.mounted).length),assigned=g.units.filter(u=>u.garrisonRole==='pk'),unique=new Set(assigned.map(u=>u.garrisonGunId)).size===6;
   const operator=assigned.find(u=>u.team===0),gun=operator.mounted;g.control(operator);for(let i=0;i<30;i++)g.tick(1/60,{});const afterPlayer=g.fieldSupport.garrisonCounts[0];
   g.dismount(operator);for(let i=0;i<900;i++){g.tick(1/60,{});g.events.length=0;}const afterLeaving=g.units.filter(u=>u.team===0&&u.garrisonRole==='pk'&&u.mounted).length;
   const b=new Game({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1601},{legacyFactions:true}),delivered=[0,0];
   for(let wave=0;wave<12;wave++){
    for(const team of [0,1])for(const u of b.units.filter(u=>u.team===team&&u.hp>0).slice(8)){u.hp=0;u.state='death';}
    b.state.time=8+wave*9;b.updateMode(1/60);
    for(const car of b.vehicles){delivered[car.team]+=car.cargo.length;car.x=car.targetX;car.state='unloading';}
    for(let i=0;i<10;i++)b.updateVehicles(.6);b.vehicles=[];
   }
   const unlimited=b.state.reserves.every(n=>n===Infinity)&&delivered.every(n=>n>48),population=[0,1].map(t=>b.units.filter(u=>u.team===t&&u.hp>0).length),legacyModesMigrated=['Attack','Capture','Conflict','Duel'].every(mode=>new Game({mode,playerTeam:-1,seed:1602}).config.mode==='Battle');
   window.__rearShowcase=g;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.8;__renderer.camera.x=650;__renderer.camera.z=380;__renderer.draw(.016);
   return {mounted,unique,afterPlayer,afterLeaving,unlimited,delivered,population,legacyModesMigrated,ok:mounted.every(n=>n===3)&&unique&&afterPlayer===2&&afterLeaving===3&&unlimited&&population.every(n=>n<=36)&&legacyModesMigrated};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'three-pk-rear.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__renderer.game=__game;delete window.__rearShowcase;true');
  await window.webContents.executeJavaScript("(()=>{document.querySelector('#mode').value='Battle';document.querySelector('#map').value='1';document.querySelector('#player-team').value='0';document.querySelector('#left-faction').value='Normal';document.querySelector('#right-faction').value='US';document.querySelector('#config-form').requestSubmit();__game.state.paused=true;for(const u of __game.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:1,grenadeCooldown:Infinity,medkits:Infinity});__game.state.support.points[0]=400;__game.state.support.earned[0]=400;return true;})()");
  window.focus();window.webContents.sendInputEvent({type:'keyDown',keyCode:'B'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'B'});
  const supportPanel=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{const opened=document.querySelector('#support-menu').open;if(opened||Date.now()>end){clearInterval(t);resolve({opened,choices:document.querySelectorAll('#support-cards [data-support]').length,balance:document.querySelector('#support-balance').textContent,paused:__game.state.paused,layout:document.querySelectorAll('.support-card').length===6&&document.querySelector('#support-menu').scrollWidth<=document.querySelector('#support-menu').clientWidth+1});}},30);})");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  const tankCard131=await window.webContents.executeJavaScript(`(()=>{const card=document.querySelector('.support-card[data-kind=tank]'),title=card?.querySelector('h3')?.textContent;return {title,ok:title==='艾布拉姆斯主战坦克'&&!card.textContent.includes('终极增援')};})()`);
  const supportCards132=await window.webContents.executeJavaScript(`(()=>{
   const armor=document.querySelector('.support-card[data-kind=armor]').textContent;
   const missile=document.querySelector('.support-card[data-kind=missile]').textContent;
   const warningText=missile.includes('2 秒预警');
   return {armor,missile,warningText,ok:armor.includes('持续驻场')&&armor.includes('可接管')&&armor.includes('导弹')&&warningText&&missile.includes('360')&&missile.includes('1500')&&missile.includes('×2')};
  })()`);
  fs.writeFileSync(path.join(testOutput,'support-menu.png'),(await window.webContents.capturePage()).toPNG());
  const heavyPurchase=await window.webContents.executeJavaScript("(()=>{const absent=!document.querySelector('[data-support=heavy]');document.querySelector('#close-support').click();const points=__game.state.support.points[0],rng=__game.random;__game.random=()=>0;const car=__game.dispatchVehicle(0,6);__game.random=rng;const heavyInCargo=car.cargo.filter(u=>u.supportRole==='heavy').length;car.x=car.targetX;car.state='unloading';for(let i=0;i<8;i++)__game.updateVehicles(.6);const h=__game.units.find(u=>u.supportRole==='heavy'),enemy=__game.units.find(u=>u.team===1);for(const u of __game.units)u.invulnerable=true;if(h)Object.assign(h,{x:1000,z:450,h:0,cooldown:0});Object.assign(enemy,{x:1500,z:450,action:{type:'hold',targetId:enemy.id},actionTime:Infinity});__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.8;__renderer.camera.x=1300;__renderer.camera.z=380;return {menuRemoved:absent,heavyInCargo,arrived:!!h,hp:h?.maxHp,weapon:h?.weapon,pointsUnchanged:__game.state.support.points[0]===points,ok:absent&&heavyInCargo===1&&h?.state!=='ride'&&h?.maxHp===1200&&h?.weapon==='Gatling'&&__game.state.support.points[0]===points};})()");
  await window.webContents.executeJavaScript("document.querySelector('#support-open').click();document.querySelector('[data-support=missile]').click();true");
  window.focus();window.webContents.sendInputEvent({type:'keyDown',keyCode:'ESCAPE'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'ESCAPE'});
  const freeCancel=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{const done=__game.state.support.points[0]===400&&!__renderer.supportTarget&&document.querySelector('#support-target-banner').hidden;if(done||Date.now()>end){clearInterval(t);resolve(done);}},20);})");
  async function confirmSupport(kind,x,z){
   const point=await window.webContents.executeJavaScript(`(()=>{document.querySelector('#support-open').click();document.querySelector('[data-support=${kind}]').click();__renderer.draw(.016);const p=__renderer.project(${x},${z},0),r=document.querySelector('#battle').getBoundingClientRect();return {x:Math.round(r.left+p.x),y:Math.round(r.top+p.y),targeting:!!__renderer.supportTarget};})()`);
   window.webContents.sendInputEvent({type:'mouseMove',x:point.x,y:point.y});
   await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
   fs.writeFileSync(path.join(testOutput,'support-target-'+kind+'.png'),(await window.webContents.capturePage()).toPNG());
   window.webContents.sendInputEvent({type:'mouseDown',x:point.x,y:point.y,button:'left',clickCount:1});window.webContents.sendInputEvent({type:'mouseUp',x:point.x,y:point.y,button:'left',clickCount:1});
   return window.webContents.executeJavaScript(`new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{const confirmed=__game.supports.some(s=>s.kind==='${kind}')||__game.state.support.pending.some(s=>s.kind==='${kind}')||('${kind}'==='tank'&&__game.units.some(u=>u.kind==='tank')),targetClosed=!__renderer.supportTarget;if(confirmed&&targetClosed||Date.now()>end){clearInterval(t);resolve({targetingWasOpen:${point.targeting},confirmed,targetClosed,points:__game.state.support.points[0]});}},20);})`);
  }
  const artilleryPurchase=await confirmSupport('missile',1400,480),armorPurchase=await confirmSupport('armor',1300,450);
  const tactical17=await window.webContents.executeJavaScript(`(()=>{__game.state.paused=false;for(let i=0;i<150;i++)__game.tick(1/60,{});__game.state.paused=true;__renderer.draw(.016);const h=__game.units.find(u=>u.supportRole==='heavy'),a=__game.supports.find(s=>s.kind==='armor'),fire=__game.events.some(e=>e.type==='shot'&&e.weapon==='Gatling');return {panel:${JSON.stringify(supportPanel)},heavy:${JSON.stringify(heavyPurchase)},freeCancel:${JSON.stringify(freeCancel)},artillery:${JSON.stringify(artilleryPurchase)},armor:${JSON.stringify(armorPurchase)},remainingPoints:__game.state.support.points[0],heavyAmmo:h?.ammo,vehicleX:a?.x,realGatlingFire:fire,ok:${supportPanel.opened&&supportPanel.choices===6&&supportPanel.paused&&supportPanel.layout&&heavyPurchase.ok&&freeCancel&&artilleryPurchase.confirmed&&artilleryPurchase.targetClosed&&armorPurchase.confirmed&&armorPurchase.targetClosed}&&__game.state.support.points[0]===160&&h?.magSize===600&&h.ammo<h.magSize&&!!a&&fire};})()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'tactical-support-action.png'),(await window.webContents.capturePage()).toPNG());
  const bradley18=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1800},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.random=()=>.5;
   const hero=g.spawnUnit(0,{x:550,z:600}),ally=g.spawnUnit(0,{x:1570,z:420}),near=g.spawnUnit(1,{x:1195,z:515}),a=g.spawnUnit(1,{x:1600,z:380}),b=g.spawnUnit(1,{x:1630,z:435});
   for(const u of g.units)Object.assign(u,{cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity,hp:100000,maxHp:100000});g.control(hero);g.state.support.points[0]=1000;g.requestSupport(0,'armor',{x:1500,z:430});const car=g.supports[0];car.x=1000;
   for(let i=0;i<8;i++)g.tick(1/60,{});
   __renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=1.1;__renderer.camera.x=1200;__renderer.camera.z=430;__renderer.draw(.016);
   const shake={...__renderer.shakeOffset},camera={x:__renderer.camera.x,z:__renderer.camera.z},p=__renderer.project(1400,500),world=__renderer.screenToWorld(p.x,p.y),aimError=Math.hypot(world.x-1400,world.z-500),shape=__renderer.armoredVehicle(car),cannonFlight=g.bullets.some(b=>b.visual==='cannon'&&b.blastRadius===125),hmgFlight=g.events.some(e=>e.type==='shot'&&e.weapon==='BradleyHMG');
   window.__bradleyShowcase={g,car,a,b,ally,camera};
   return {cannonShots:car.cannonShots,mgShots:car.mgShots,independentTargets:car.cannonTargetId!==car.mgTargetId,cannonFlight,hmgFlight,roadWheels:shape.roadWheels,shake,aimError,ok:car.cannonShots>0&&car.mgShots>0&&car.cannonTargetId!==car.mgTargetId&&cannonFlight&&hmgFlight&&shape.roadWheels===6&&Math.hypot(shake.x,shake.y)>0&&Math.hypot(shake.x,shake.y)<=8&&aimError<.00001};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'bradley-dual-fire.png'),(await window.webContents.capturePage()).toPNG());
  const bradleyImpact=await window.webContents.executeJavaScript("(()=>{const {g,a,b,ally,camera}=__bradleyShowcase,oldA=a.hp,oldB=b.hp,oldAlly=ally.hp;g.updateBullets(.5);const splash=a.hp<oldA&&b.hp<oldB,allySafe=ally.hp===oldAlly,blast=g.effects.some(e=>e.type==='cannonExplosion');for(const e of g.effects)if(e.type==='cannonExplosion')e.life=.31;g.state.paused=true;__renderer.draw(.016);const pausedShake=Math.hypot(__renderer.shakeOffset.x,__renderer.shakeOffset.y)===0,cameraStable=__renderer.camera.x===camera.x&&__renderer.camera.z===camera.z;return {splash,allySafe,blast,pausedShake,cameraStable,ok:splash&&allySafe&&blast&&pausedShake&&cameraStable};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'bradley-shell-impact.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__renderer.game=__game;delete window.__bradleyShowcase;true');
  const heavyConvoys113=await window.webContents.executeJavaScript("(()=>{__game.state.nextVehicle=[Infinity,Infinity];__game.state.time=50;__game.state.support.points[0]=400;__game.state.support.earned[0]=__game.state.support.spent[0]+400;const hero=__game.player,h=__game.units.find(u=>u.team===0&&u.supportRole==='heavy'),friends=__game.units.filter(u=>u.team===0&&u.kind==='human'&&u!==hero&&!u.supportRole).slice(0,2),enemies=__game.units.filter(u=>u.team===1).slice(0,4);__game.units=[hero,h,...friends,...enemies];__game.vehicles=[];__game.supports=[];const rng=__game.random,cargo=[];for(let trip=0;trip<3;trip++){__game.vehicles=[];__game.random=()=>0;const car=__game.dispatchVehicle(0,6);cargo.push({passengers:car.cargo.length,heavies:car.cargo.filter(u=>u.supportRole==='heavy').length});car.x=car.targetX;car.state='unloading';for(let i=0;i<8;i++)__game.updateVehicles(.6);}__game.random=rng;const heavies=__game.units.filter(u=>u.team===0&&u.supportRole==='heavy');for(const u of __game.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});heavies.forEach((u,i)=>Object.assign(u,{x:900+i*90,z:260+i*300,h:0,cooldown:0,action:null}));__game.state.paused=true;const points=__game.state.support.points[0],rejected=!__game.requestSupport(0,'heavy').ok&&__game.state.support.points[0]===points;document.querySelector('#support-open').click();const removed=!document.querySelector('[data-support=heavy]'),status=document.querySelector('#support-feedback').textContent;return {cargo,count:heavies.length,rejected,removed,status,points,ok:heavies.length===3&&cargo.every(c=>c.passengers===6)&&cargo.map(c=>c.heavies).join(',')==='1,1,0'&&rejected&&removed&&points===400};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'support-three-options.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript("document.querySelector('#close-support').click();const s=__game.state.support;window.__ownChoices19=s.autoEnabled[0];s.autoEnabled[0]=Object.fromEntries(Object.keys(s.autoEnabled[0]).map(kind=>[kind,false]));s.points[1]=80;s.earned[1]=80;s.ai.nextThink[1]=__game.time;s.ai.nextCall[1]=__game.time;s.ai.plan[1]=0;__game.state.paused=false;true");
  const enemyNotice=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2500,t=setInterval(()=>{const text=document.querySelector('#battle-feed').textContent;__game.state.paused=false;if(text.includes('敌军呼叫')||Date.now()>end){clearInterval(t);__game.state.paused=true;const called=__game.supports.some(s=>s.team===1&&s.kind==='missile');resolve({text,enemyPoints:__game.state.support.points[1],ownPoints:__game.state.support.points[0],called,ok:text.includes('敌军呼叫空对地导弹')&&__game.state.support.points[1]===0&&__game.state.support.points[0]===400&&called});}},20);})");
  await window.webContents.executeJavaScript('__game.state.support.autoEnabled[0]=window.__ownChoices19;delete window.__ownChoices19;true');
  await window.webContents.executeJavaScript('__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.8;__renderer.camera.x=1300;__renderer.camera.z=420;__renderer.draw(.016);new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'three-heavy-convoy.png'),(await window.webContents.capturePage()).toPNG());
  const enemySupport=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',map:1,playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1901},{legacyFactions:true});g.state.nextVehicle=[Infinity,Infinity];
   for(const u of g.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});
   const attacker=g.units.find(u=>u.team===1);for(const victim of g.units.filter(u=>u.team===0).slice(0,5))g.killUnit(victim,attacker);
   const earned=g.state.support.earned[1];g.state.time=8;g.tick(1/60,{});const paidArtillery=g.state.support.points[1]===20&&g.state.support.spent[1]===80;g.state.support.points[1]+=640;g.state.support.earned[1]+=640;
   g.state.time=16.2;g.tick(1/60,{});g.state.time=24.3;g.tick(1/60,{});g.state.time=27.4;g.tick(1/60,{});const deployed=g.units.some(u=>u.team===1&&u.kind==='tank'),calls=g.events.filter(e=>e.type==='supportAI');
   return {earnedFromFiveKills:earned,paidArtillery,deployed,kinds:calls.map(e=>e.kind),teams:calls.map(e=>e.team),ownPoints:g.state.support.points[0],enemyPoints:g.state.support.points[1],spent:g.state.support.spent[1],ok:earned===100&&paidArtillery&&deployed&&calls.map(e=>e.kind).join(',')==='missile,armor,tank'&&calls.every(e=>e.team===1)&&g.state.support.points[0]===0&&g.state.support.points[1]===0&&g.state.support.spent[1]===740};
  })()`);
  const support19={heavyConvoys:heavyConvoys113,enemyNotice,enemySupport,ok:heavyConvoys113.ok&&enemyNotice.ok&&enemySupport.ok};
  window.setSize(1024,768);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  const compactSupport=await window.webContents.executeJavaScript(`(()=>{document.querySelector('#support-open').click();const d=document.querySelector('#support-menu'),cards=[...document.querySelectorAll('.support-card')],cols=getComputedStyle(document.querySelector('#support-cards')).gridTemplateColumns.split(' ').length;let cardsFit=true;for(const card of cards){const button=card.querySelector('button');button.scrollIntoView({block:'nearest'});const r=card.getBoundingClientRect(),b=button.getBoundingClientRect(),box=d.getBoundingClientRect();cardsFit&&=r.left>=0&&r.right<=innerWidth&&b.top>=box.top&&b.bottom<=Math.min(innerHeight,box.bottom);}d.scrollTop=0;return {width:innerWidth,horizontalFit:d.scrollWidth<=d.clientWidth+1,columns:cols,columnsOK:cols>=1&&cols<=6&&cards.length===6,cardsFit};})()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'support-menu-compact.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript("document.querySelector('#close-support').click();true");window.setSize(1440,960);
  await window.webContents.executeJavaScript('__renderer.resize();new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  tactical17.compact=compactSupport;tactical17.ok=tactical17.ok&&compactSupport.horizontalFit&&compactSupport.columnsOK&&compactSupport.cardsFit;
  // Isolate the balance for the manual tank purchase until the next match setup.
  await window.webContents.executeJavaScript('__game.state.support.ai.nextThink[0]=Infinity;__game.state.support.points[0]=1000;__game.state.support.earned[0]+=600;__game.state.support.readyAt[0].tank=0;true');
  const tankPurchase=await confirmSupport('tank',1050,570);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'tank-purchase '+JSON.stringify(tankPurchase)+'\n');
  if(!tankPurchase.confirmed||!tankPurchase.targetClosed)throw new Error('Tank purchase did not complete: '+JSON.stringify(tankPurchase));
  const tankDeploy=await window.webContents.executeJavaScript("(()=>{__game.state.paused=false;for(let i=0;i<200;i++)__game.tick(1/60,{});__game.state.paused=true;const tank=__game.units.find(u=>u.team===0&&u.kind==='tank');for(const u of __game.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:u.kind==='tank'?null:{type:'hold',targetId:u.id},actionTime:Infinity});tank.x=950;tank.z=570;tank.hp=tank.maxHp;const enemies=__game.units.filter(u=>u.team===1);Object.assign(enemies[0],{x:1650,z:570});Object.assign(enemies[1],{x:1170,z:750});tank.cannonShots=tank.coaxShots=tank.remoteShots=0;for(const a of [tank.cannon,tank.coax,tank.remote])a.cooldown=0;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.8;__renderer.camera.x=1300;__renderer.camera.z=570;__renderer.draw(.016);return {id:tank.id,hp:tank.hp,points:__game.state.support.points[0],pending:__game.state.support.pending.filter(p=>p.team===0&&p.kind==='tank').length,ok:tank.hp===5000&&__game.state.support.points[0]===500};})()");
  async function clickUnit(id){
   window.focus();
   const point=await window.webContents.executeJavaScript(`(()=>{__renderer.resize();__renderer.draw(.016);const b=__renderer.boxes.find(b=>b.unit.id===${id}),r=document.querySelector('#battle').getBoundingClientRect();if(!b)throw new Error('Unit has no visible hull: ${id}');for(const [fx,fy]of [[.5,.65],[.35,.75],[.65,.75],[.5,.4],[.25,.5],[.75,.5]]){const x=b.x+b.w*fx,y=b.y+b.h*fy;if(x>0&&x<r.width&&y>0&&y<r.height&&__renderer.pickUnit(x,y)?.id===${id})return {x:Math.round(r.left+x),y:Math.round(r.top+y)};}throw new Error('Unit cannot be selected at visible hull: ${id}');})()`);
   window.webContents.sendInputEvent({type:'mouseMove',...point});window.webContents.sendInputEvent({type:'mouseDown',...point,button:'left',clickCount:1});window.webContents.sendInputEvent({type:'mouseUp',...point,button:'left',clickCount:1});
   return window.webContents.executeJavaScript(`new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{if(__game.player?.id===${id}||Date.now()>end){clearInterval(t);resolve(__game.player?.id===${id});}},20);})`);
  }
  const tankControlled=await clickUnit(tankDeploy.id);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'tank-control '+JSON.stringify({tankDeploy,tankControlled})+'\n');
  if(!tankControlled)throw new Error('Native tank selection failed');
  const tankAim=await window.webContents.executeJavaScript("(()=>{const u=__game.player;u.cooldown=0;const p=__renderer.project(1650,570,65),r=document.querySelector('#battle').getBoundingClientRect();__game.state.paused=false;return {x:Math.round(r.left+p.x),y:Math.round(r.top+p.y),start:u.x};})()");
  window.focus();window.webContents.sendInputEvent({type:'mouseMove',x:tankAim.x,y:tankAim.y});window.webContents.sendInputEvent({type:'mouseDown',x:tankAim.x,y:tankAim.y,button:'left',clickCount:1});window.webContents.sendInputEvent({type:'keyDown',keyCode:'A'});
  const tankFire=await window.webContents.executeJavaScript(`new Promise(resolve=>{const end=Date.now()+3000,t=setInterval(()=>{__game.state.paused=false;const u=__game.player;if(u.x<${tankAim.start}-15&&u.cannonShots>0&&u.coaxShots>=3&&u.remoteShots>0||Date.now()>end){clearInterval(t);__game.state.paused=true;resolve({x:u.x,start:${tankAim.start},cannon:u.cannonShots,coax:u.coaxShots,remote:u.remoteShots,mainAim:{x:u.cannon.aimX,z:u.cannon.aimZ},coaxAim:{x:u.coax.aimX,z:u.coax.aimZ},remoteAim:{x:u.remote.aimX,z:u.remote.aimZ},ok:u.kind==='tank'&&u.x<${tankAim.start}-15&&u.cannonShots>0&&u.coaxShots>=3&&u.remoteShots>0&&Math.abs(u.cannon.aimHeading-u.coax.aimHeading)<1e-8&&u.cannon.facing===u.coax.facing&&Math.hypot(u.remote.aimX-u.cannon.aimX,u.remote.aimZ-u.cannon.aimZ)>50});}},20);})`);
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'A'});window.webContents.sendInputEvent({type:'mouseUp',x:tankAim.x,y:tankAim.y,button:'left',clickCount:1});
  await window.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,150))');
  const mouseLimits119=[];
  for(const [side,elevation]of [[1,20],[-1,-10]]){
   const point=await window.webContents.executeJavaScript(`(()=>{
    const u=__game.player,r=__renderer,box=r.canvas.getBoundingClientRect(),side=${side},up=${elevation}>0;
    window.__cooldowns119??={cannon:u.cannon.cooldown,coax:u.coax.cooldown,remote:u.remote.cooldown};
    for(const a of [u.cannon,u.coax,u.remote])a.cooldown=Infinity;
    window.__shots119=u.cannonShots+u.coaxShots;r.draw(.016);
    window.__tankAimCursor119=()=>{
     for(const dz of [400,350,300,250,200,150])for(const dx of [80,100,120,155]){
      const p=r.project(u.x+side*dx,u.z+(up?-dz:dz),65),x=Math.round(p.x),y=Math.round(p.y);
      if(x<5||y<5||x>box.width-5||y>box.height-5)continue;
      const aim=r.aimWorldAt(x,y),angle=-Math.atan2((aim.z-u.z)*.68,Math.abs(aim.x-u.x))*180/Math.PI;
      if(aim.target||Math.sign(aim.x-u.x)!==side||Math.sign(angle)!==Math.sign(${elevation}))continue;
      if(Math.abs(angle)>Math.abs(${elevation})+2)return {x:Math.round(box.left+x),y:Math.round(box.top+y)};
     }
     return null;
    };
    const point=__tankAimCursor119();
    if(!point)throw new Error('No visible cursor target for tank elevation test');
    return point;
   })()`);
   window.webContents.sendInputEvent({type:'mouseMove',...point});
   const pose=await window.webContents.executeJavaScript(`(async()=>{
    const u=__game.player,a=u.cannon,coax=u.coax,angle=()=>-a.aimAngle*180/Math.PI;
    const reached=()=>a.facing===${side}&&Math.abs(angle()-(${elevation}))<1e-7;
    __game.state.paused=false;
    const end=performance.now()+4800;while(!reached()&&performance.now()<end){
     const cursor=__tankAimCursor119();
     if(cursor)__renderer.canvas.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:cursor.x,clientY:cursor.y}));
     await new Promise(requestAnimationFrame);
    }
    __game.state.paused=true;
    const {drawAbrams}=await import('./vehicle-art.js'),shape=drawAbrams(__renderer,u);
    const cross=a.aimHeading-coax.aimHeading,noShot=u.cannonShots+u.coaxShots===__shots119;
    __renderer.draw(.016);return {requestedSide:${side},elevation:angle(),turret:shape.turret,barrelFacing:shape.cannon.facing,noShot,coaxParallel:Math.abs(cross)<.001,ok:reached()&&shape.cannon.facing===${side}&&shape.turret.angle===0&&shape.turret.facing===${side}&&shape.turret.recoil===0&&noShot&&Math.abs(cross)<.001};
   })()`);
   mouseLimits119.push(pose);await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
   fs.writeFileSync(path.join(testOutput,elevation>0?'tank-aim-up-limit.png':'tank-aim-down-reversed.png'),(await window.webContents.capturePage()).toPNG());
  }
  await window.webContents.executeJavaScript('(()=>{for(const slot of ["cannon","coax","remote"])__game.player[slot].cooldown=__cooldowns119[slot];delete window.__cooldowns119;delete window.__shots119;delete window.__tankAimCursor119;return true;})()');
  const tankHud=await window.webContents.executeJavaScript("(()=>{__renderer.draw(.016);const u=__game.player,shape=__renderer.abramsTank(u);return {name:document.querySelector('#unit-name').textContent,ammo:document.querySelector('#ammo-text').textContent,hint:document.querySelector('#movement-hint').textContent,roadWheels:shape.roadWheels,ok:document.querySelector('#unit-name').textContent.includes('坦克')&&document.querySelector('#ammo-text').textContent==='∞'&&document.querySelector('#movement-hint').textContent.includes('顶部机枪自动')&&shape.roadWheels===7};})()");
  fs.writeFileSync(path.join(testOutput,'abrams-player-fire.png'),(await window.webContents.capturePage()).toPNG());
  const tankCap=await window.webContents.executeJavaScript("(()=>{__game.state.support.readyAt[0].tank=0;document.querySelector('#support-open').click();const b=document.querySelector('[data-support=tank]'),status=b.parentElement.querySelector('.support-status').textContent;return {disabled:b.disabled,status,ok:b.disabled&&/1\\s*\\/\\s*1/.test(status)};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'support-ultimate-tank.png'),(await window.webContents.capturePage()).toPNG());
  const returnUnit=await window.webContents.executeJavaScript("(()=>{document.querySelector('#close-support').click();const u=__game.units.find(u=>u.team===0&&u.kind==='human'&&!u.supportRole);__game.dismount(u);u.x=650;u.z=600;__renderer.draw(.016);return u.id;})()");
  const returnedToInfantry=await clickUnit(returnUnit);
  const tankPersistence=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1111},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];
   const tank=g.spawnUnit(0,{kind:'tank',x:1000,z:570,targetX:1200,targetZ:570});for(const team of [0,1])for(let i=0;i<(team?4:3);i++)g.spawnUnit(team,{x:team?1800+i*80:500-i*70,z:260+i*180});
   for(const u of g.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:u.kind==='tank'?null:{type:'hold',targetId:u.id},actionTime:Infinity});g.state.support.points[1]=500;g.state.support.earned[1]=500;g.state.support.ai.plan[1]=2;
   for(let i=0;i<7200;i++){for(const u of g.units)u.invulnerable=true;g.tick(1/60,{});}const enemy=g.units.find(u=>u.team===1&&u.kind==='tank'),alive=g.units.includes(tank)&&tank.hp===5000,spent=g.state.support.spent[1],enemyCalled=!!enemy&&spent===500;
   return {elapsed:g.time,alive,enemyCalled,enemyPoints:g.state.support.points[1],enemySpent:spent,shots:{main:tank.cannonShots,coax:tank.coaxShots,remote:tank.remoteShots},ok:g.time>=119&&alive&&enemyCalled&&g.state.support.points[1]===0&&tank.cannonShots>0&&tank.coaxShots>0&&tank.remoteShots>0};
  })()`);
  const tank111={purchase:tankPurchase,deploy:tankDeploy,controlled:tankControlled,fire:tankFire,hud:tankHud,cap:tankCap,returnedToInfantry,persistence:tankPersistence,ok:tankPurchase.confirmed&&tankPurchase.targetClosed&&tankPurchase.points===500&&tankDeploy.ok&&tankControlled&&tankFire.ok&&tankHud.ok&&tankCap.ok&&returnedToInfantry&&tankPersistence.ok};
  await window.webContents.executeJavaScript("(()=>{document.querySelector('#map').value='1';document.querySelector('#mode').value='Battle';document.querySelector('#player-team').value='0';document.querySelector('#left-faction').value='Normal';document.querySelector('#right-faction').value='Normal';document.querySelector('#config-form').requestSubmit();__game.state.paused=true;__game.state.nextVehicle=[Infinity,Infinity];for(const u of __game.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});__game.dismount(__game.player);__game.player.action=null;__game.covers=[];__game.vehicles=[];return true;})()");
  async function measureMovement(shift){
   // Wait for a new movement tick before sampling either physical key press.
   await window.webContents.executeJavaScript('__game.state.paused=true;__game.previousInput=__game.inputState({});__game.player.x=700;__game.player.z=570;__game.player.reloadTime=0;true');
   if(shift)window.webContents.sendInputEvent({type:'keyDown',keyCode:'Shift'});
   window.webContents.sendInputEvent({type:'keyDown',keyCode:'D'});
   const value=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+3500;let start=null;const t=setInterval(()=>{__game.state.paused=false;const p=__game.player;if(!start&&__game.previousInput.x===1)start={x:p.x,time:__game.time};if(start&&__game.time-start.time>=.35||Date.now()>end){clearInterval(t);__game.state.paused=true;const elapsed=start?__game.time-start.time:0;resolve({elapsed,speed:elapsed?(p.x-start.x)/elapsed:0,run:__game.previousInput.run,animation:p.anim,ok:elapsed>=.35&&__game.previousInput.run===false});}},20);})");
   window.webContents.sendInputEvent({type:'keyUp',keyCode:'D'});if(shift)window.webContents.sendInputEvent({type:'keyUp',keyCode:'Shift'});return value;
  }
  const ordinaryMove=await measureMovement(false),shiftMove=await measureMovement(true);
  const middleStop=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1101},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;
   const hero=g.spawnUnit(0,{x:700,z:570}),enemy=g.spawnUnit(1,{x:1600,z:570});g.control(hero);for(const u of g.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});g.state.support.points[0]=160;g.requestSupport(0,'armor',{x:1300,z:570});const car=g.supports[0];
   for(let i=0;i<1500&&car.phase==='advancing';i++)g.tick(1/60,{});const arrival={x:car.x,phase:car.phase,stopRemaining:car.stopRemaining,cannon:car.cannonShots,mg:car.mgShots,tracks:car.trackDistance};for(let i=0;i<150;i++)g.tick(1/60,{});
   const held={x:car.x,phase:car.phase,stopRemaining:car.stopRemaining,cannon:car.cannonShots,mg:car.mgShots,tracks:car.trackDistance};__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.9;__renderer.camera.x=g.width/2;__renderer.camera.z=570;__renderer.draw(.016);window.__route110={g,car};
   return {arrival,held,ok:Math.abs(arrival.x-g.width/2)<.00001&&arrival.phase==='holding'&&arrival.stopRemaining>6-1/60-.00001&&arrival.stopRemaining<=6&&held.x===arrival.x&&held.phase==='holding'&&held.stopRemaining>3.5-1/60-.00001&&held.stopRemaining<=3.5+.00001&&held.tracks===arrival.tracks&&held.cannon>arrival.cannon&&held.mg>arrival.mg};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'bradley-central-stop.png'),(await window.webContents.capturePage()).toPNG());
  const reverseRoute=await window.webContents.executeJavaScript("(()=>{const {g,car}=__route110;for(let i=0;i<300&&car.phase==='holding';i++)g.tick(1/60,{});const turn={x:car.x,phase:car.phase,direction:car.direction},before={cannon:car.cannonShots,mg:car.mgShots,tracks:car.trackDistance};for(let i=0;i<60;i++)g.tick(1/60,{});__renderer.draw(.016);return {turn,x:car.x,direction:car.direction,movementDirection:car.movementDirection,phase:car.phase,ok:Math.abs(turn.x-g.width/2)<=car.travelSpeed/60+.00001&&turn.phase==='reversing'&&car.phase==='reversing'&&car.x<turn.x&&car.direction===1&&car.movementDirection===-1&&car.trackDistance<before.tracks&&car.cannonShots>before.cannon&&car.mgShots>before.mg};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'bradley-reversing.png'),(await window.webContents.capturePage()).toPNG());
  const returned=await window.webContents.executeJavaScript("(()=>{const {g,car}=__route110;for(let i=0;i<1500&&g.supports.includes(car);i++)g.tick(1/60,{});return {time:g.time,phase:car.phase,x:car.x,entryX:car.entryX,ok:!g.supports.includes(car)&&car.phase==='finished'&&car.x===car.entryX};})()");
  const field110=await window.webContents.executeJavaScript("(async()=>{const {WEAPON_AUDIO}=await import('./audio.js');__renderer.game=__game;delete window.__route110;__game.state.paused=true;const {createBattlefieldCovers}=await import('./battlefields.js');__game.covers=createBattlefieldCovers(__game.map);const {createRearDefenses}=await import('./fortifications.js');createRearDefenses(__game);__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.4;__renderer.camera.x=__game.width/2;__renderer.camera.z=__game.depth/2;__renderer.draw(.016);const upper=__renderer.project(1300,0),lower=__renderer.project(1300,__game.depth),a=__renderer.screenToWorld(upper.x,upper.y),b=__renderer.screenToWorld(lower.x,lower.y),depth=__game.depth,gains={cannon:WEAPON_AUDIO.BradleyCannon.gain,mg:WEAPON_AUDIO.BradleyHMG.gain};return {width:__game.width,depth,objectiveZ:__game.objective.z,gains,noSprintHint:!document.body.textContent.includes('Shift 奔跑'),upperAim:a.z,lowerAim:b.z,ok:__game.width===4680&&depth===__game.map.depth&&depth>=1584&&__game.objective.x===__game.width/2&&__game.objective.z===depth/2&&gains.cannon===4.8608625&&gains.mg===.994914375&&!document.body.textContent.includes('Shift 奔跑')&&Math.abs(a.z)<.00001&&Math.abs(b.z-depth)<.00001};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'expanded-battlefield.png'),(await window.webContents.capturePage()).toPNG());
  const edgeView110=await window.webContents.executeJavaScript("(()=>{const p=__game.player,checks=[];__renderer.camera.zoom=2.15;p.x=1300;for(const z of [p.radius,__game.depth-p.radius]){p.z=z;__renderer.camera.z=z;__renderer.draw(.016);const head=__renderer.project(p.x,p.z,110),feet=__renderer.project(p.x,p.z),aim=__renderer.project(p.x,p.z,65),inverted=__renderer.aimWorldAt(aim.x,aim.y);checks.push({z,cameraZ:__renderer.camera.z,headY:head.y,feetY:feet.y,height:__renderer.height,ok:head.y>=0&&feet.y<=__renderer.height-12&&Math.abs(inverted.z-z)<.00001});}return {checks,ok:checks.every(c=>c.ok)};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'expanded-field-edge-zoom.png'),(await window.webContents.capturePage()).toPNG());
  const movementField110={ordinaryMove,shiftMove,middleStop,reverseRoute,returned,field:field110,edgeView:edgeView110,ok:ordinaryMove.ok&&shiftMove.ok&&Math.abs(ordinaryMove.speed-225)<.001&&Math.abs(ordinaryMove.speed-shiftMove.speed)<.001&&middleStop.ok&&reverseRoute.ok&&returned.ok&&field110.ok&&edgeView110.ok};
  const tracks112=await window.webContents.executeJavaScript(`(async()=>{
   const a=new __audio.constructor();await a.unlock();await a.ready;
   const car={id:11201,kind:'armor',x:1000,z:570,hp:2200,movementDirection:1,phase:'advancing'},tank={id:11202,kind:'tank',x:1500,z:700,hp:4000,moving:true},g={state:{paused:false,winner:null},supports:[car],units:[tank]};
   await a.updateVehicles(g,{x:1200,z:570});const moving=a.tracksVoices.size,loops=[...a.tracksVoices.values()].every(e=>e.source.loop&&e.started),durations=[...a.tracksVoices.values()].map(e=>e.source.buffer.duration);
   car.movementDirection=0;car.phase='holding';tank.moving=false;await a.updateVehicles(g,{x:1200,z:570});const parked=a.tracksVoices.size===0;
   car.movementDirection=-1;car.phase='reversing';await a.updateVehicles(g,{x:1200,z:570});const reversing=a.tracksVoices.size===1;
   car.hp=0;car.destroyed=true;await a.updateVehicles(g,{x:1200,z:570});const destroyed=a.tracksVoices.size===0;tank.moving=true;await a.updateVehicles(g,{x:1200,z:570});g.state.paused=true;await a.updateVehicles(g,{x:1200,z:570});const paused=a.tracksVoices.size===0;
   g.state.paused=false;await a.updateVehicles(g,{x:1200,z:570});a.enabled=false;await a.updateVehicles(g,{x:1200,z:570});const muted=a.tracksVoices.size===0;a.stopVehicleLoops();const cleaned=a.active===0;await a.context.close();
   const {WEAPON_AUDIO}=await import('./audio.js');const levels={infantry:WEAPON_AUDIO.AK.gain,bradley:WEAPON_AUDIO.BradleyCannon.gain,abrams:WEAPON_AUDIO.AbramsCannon.gain};return {moving,loops,durations,parked,reversing,destroyed,paused,muted,cleaned,levels,ok:moving===2&&loops&&durations.every(d=>Math.abs(d-1.6)<.001)&&parked&&reversing&&destroyed&&paused&&muted&&cleaned&&levels.infantry===.42&&levels.bradley===4.8608625&&levels.abrams===3.8025};
  })()`);
  const vehicleHealth112=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1122},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.random=()=>.5;g.state.nextVehicle=[Infinity,Infinity];
   const hero=g.spawnUnit(0,{x:750,z:850}),enemy=g.spawnUnit(1,{x:2150,z:570,weapon:'AK'});g.control(hero);for(const u of g.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});g.state.support.points[0]=160;g.requestSupport(0,'armor',{x:1950,z:570});const car=g.supports[0];car.x=1500;car.cannon.x=car.x;car.cannon.z=car.z;car.machineGun.x=car.x-15;car.machineGun.z=car.z;car.cannon.cooldown=car.machineGun.cooldown=Infinity;
   const selected=g.nearestEnemy(enemy)===car,hp=car.hp;enemy.cooldown=0;enemy.action=null;const fired=g.fire(enemy,car);const noInstant=car.hp===hp;g.updateBullets(.6);const realDamage=car.hp<hp;car.hp=600;g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=1.2;__renderer.camera.x=1500;__renderer.camera.z=570;__renderer.draw(.016);const shape=__renderer.armoredVehicle(car);window.__vehicle112={g,car,enemy};
   return {hp,selected,fired,noInstant,realDamage,healthBar:shape.healthBar,damageState:shape.damageState,ok:hp===3240&&selected&&fired&&noInstant&&realDamage&&shape.healthBar};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'bradley-detailed-damage.png'),(await window.webContents.capturePage()).toPNG());
  const wreck112=await window.webContents.executeJavaScript("(async()=>{const {g,car,enemy}=__vehicle112,{updateTacticalSupport}=await import('./tactical-support.js');g.state.paused=false;g.hit(car,100000,{attacker:enemy,kind:'blast'});const hp=car.hp,position=car.x,shots=car.cannonShots+car.mgShots;g.hit(car,100000,{attacker:enemy});g.killUnit(car,enemy);updateTacticalSupport(g,.5);const stopped=car.x===position&&car.cannonShots+car.mgShots===shots&&car.movementDirection===0,credit=g.state.support.points[1];g.state.paused=true;__renderer.draw(.016);const shape=__renderer.armoredVehicle(car);return {hp,stopped,credit,damageState:shape.damageState,ok:hp===0&&stopped&&credit===100&&car.destroyed};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'bradley-detailed-wreck.png'),(await window.webContents.capturePage()).toPNG());
  const wreckCleared112=await window.webContents.executeJavaScript("(async()=>{const {g,car}=__vehicle112,{BRADLEY_RULES,updateTacticalSupport}=await import('./tactical-support.js');g.state.paused=false;updateTacticalSupport(g,BRADLEY_RULES.WRECK_SECONDS);const ok=!g.supports.includes(car);__renderer.game=__game;delete window.__vehicle112;return ok;})()");
  const coverBefore112=await window.webContents.executeJavaScript("(()=>{const p=__game.player;__game.state.paused=true;__game.covers=[{id:'native-middle',type:'crate',x:1000,z:570,w:100,d:100,h:75}];p.x=900;p.z=570;p.action=null;p.reloadTime=0;p.cooldown=0;__game.releaseCover(p);__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=1;__renderer.camera.x=1000;__renderer.camera.z=570;__renderer.draw(.016);const empty=!__game.blocksCoverFor(__game.covers[0],0)&&!__game.blocksCoverFor(__game.covers[0],1);__game.state.paused=false;return empty;})()");
  window.focus();window.webContents.sendInputEvent({type:'keyDown',keyCode:'F'});
  const coverUsed112=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2500,t=setInterval(()=>{__game.state.paused=false;const p=__game.player;if(p.covering||Date.now()>end){clearInterval(t);__game.state.paused=true;resolve(!!p.covering&&__game.blocksCoverFor(__game.covers[0],0)&&__game.blocksCoverFor(__game.covers[0],1));}},20);})");
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'F'});
  await window.webContents.executeJavaScript('__renderer.draw(.016);new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'occupied-middle-cover.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__game.state.paused=false;true');window.webContents.sendInputEvent({type:'keyDown',keyCode:'A'});
  const coverReleased112=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2500,t=setInterval(()=>{__game.state.paused=false;if(!__game.player.covering||Date.now()>end){clearInterval(t);__game.state.paused=true;resolve(!__game.player.covering&&!__game.blocksCoverFor(__game.covers[0],0)&&!__game.blocksCoverFor(__game.covers[0],1));}},20);})");
  window.webContents.sendInputEvent({type:'keyUp',keyCode:'A'});
  const score112=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1123},{legacyFactions:true});g.state.nextVehicle=[Infinity,Infinity];for(const u of g.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});const victim=g.units.find(u=>u.team===0),enemy=g.units.find(u=>u.team===1);
   for(let i=0;i<50;i++){victim.hp=victim.maxHp;victim.state='idle';g.downUnit(victim,enemy);}const downPoints=g.state.support.points[1];g.downUnit(victim,enemy);g.hit(victim,1,{attacker:enemy});const noRepeat=g.state.support.points[1]===downPoints;
   g.state.support.ai.plan[1]=2;g.state.time=8;g.tick(1/60,{});const paid=g.state.support.spent[1]===500&&g.state.support.points[1]===0;g.state.time=11.1;g.tick(1/60,{});const enemyTank=g.units.some(u=>u.team===1&&u.kind==='tank');g.killUnit(victim,enemy);const killPoints=g.state.support.points[1];return {downPoints,noRepeat,paid,enemyTank,killPoints,ok:downPoints===500&&noRepeat&&paid&&enemyTank&&killPoints===20};
  })()`);
  const vehicle112={tracks:tracks112,health:vehicleHealth112,wreck:wreck112,wreckCleared:wreckCleared112,cover:{empty:coverBefore112,used:coverUsed112,released:coverReleased112},score:score112,ok:tracks112.ok&&vehicleHealth112.ok&&wreck112.ok&&wreckCleared112&&coverBefore112&&coverUsed112&&coverReleased112&&score112.ok};
  const missileWarning136=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport,MISSILE_RULES,SUPPORTS}=await import('./tactical-support.js');
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1131},{legacyFactions:true});
   g.units=[];g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;
   const friend=g.spawnUnit(0,{x:1950,z:585});
   const center=g.spawnUnit(1,{x:1950,z:570});
   g.spawnUnit(1,{x:2200,z:570});
   g.spawnUnit(1,{x:2311,z:570});
   for(const u of g.units){
    Object.assign(u,{hp:10000,maxHp:10000,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});
   }
   g.state.support.points[0]=80;
   const removed=!Object.hasOwn(SUPPORTS,'artillery')&&!g.requestSupport(0,'artillery',{x:1950,z:570}).ok;
   const request=g.requestSupport(0,'missile',{x:1950,z:570});
   const call=g.supports[0];
   updateTacticalSupport(g,.25);
   const warning=call.pose.phase==='warning'&&!call.pose.visible&&center.hp===10000&&friend.hp===10000;
   window.__missile130={g,call,center,removed};
   __renderer.game=g;
   __renderer.camera.follow=__renderer.camera.followPlayer=false;
   __renderer.camera.zoom=.7;
   __renderer.camera.x=1950;
   __renderer.camera.z=570;
   g.state.paused=true;
   __renderer.draw(.016);
   return {warning,seconds:MISSILE_RULES.WARNING_SECONDS,flight:MISSILE_RULES.FLIGHT_SECONDS,
    ok:request.ok&&warning&&MISSILE_RULES.WARNING_SECONDS===2&&MISSILE_RULES.FLIGHT_SECONDS===.7};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'missile-warning-2s.png'),(await window.webContents.capturePage()).toPNG());
  const missile113=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport,MISSILE_RULES}=await import('./tactical-support.js');
   const {g,call,center,removed}=__missile130;
   g.state.paused=false;
   updateTacticalSupport(g,1.749);
   const beforeLaunch=Math.abs(call.age-1.999)<1e-8&&call.pose.phase==='warning'&&!call.launched&&!g.events.some(e=>e.type==='missileLaunch');
   updateTacticalSupport(g,.001);
   const launchedAtTwo=Math.abs(call.age-2)<1e-8&&call.launched&&call.pose.visible&&g.events.filter(e=>e.type==='missileLaunch').length===1;
   updateTacticalSupport(g,MISSILE_RULES.FLIGHT_SECONDS/2);
   const warning=center.hp===10000&&!g.events.some(e=>e.type==='explosion'&&e.kind==='missile');
   const pose={...call.pose};
   g.state.paused=true;
   __renderer.draw(.016);
   return {removed,warning,beforeLaunch,launchedAtTwo,pose,radius:call.radius,remainingPoints:g.state.support.points[0],
    ok:removed&&warning&&beforeLaunch&&launchedAtTwo&&pose.visible&&pose.h>0&&call.radius===360&&g.state.support.points[0]===0};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'missile-flight.png'),(await window.webContents.capturePage()).toPNG());
  const missileImpact130=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport,MISSILE_RULES:M}=await import('./tactical-support.js'),{g,call,center}=__missile130;
   g.state.paused=false;updateTacticalSupport(g,M.FLIGHT_SECONDS/2-.001);
   const beforeImpact=call.pose.visible&&!call.impacted&&center.hp===10000;
   g.state.time=M.WARNING_SECONDS+M.FLIGHT_SECONDS;updateTacticalSupport(g,.001);
   g.state.paused=true;__renderer.draw(.016);
   const age=call.age,explosions=g.events.filter(e=>e.type==='explosion'&&e.kind==='missile'),damage=10000-center.hp;
   const edge=10000-g.units.find(u=>u.team===1&&u.x===2200).hp,friend=g.units.find(u=>u.team===0).hp===10000,outside=g.units.find(u=>u.team===1&&u.x===2311).hp===10000;
   const effect=g.effects.some(e=>e.type==='missileExplosion');
   return {age,beforeImpact,impacts:call.impacts,explosions:explosions.length,damage,edge,friend,outside,effect,ok:beforeImpact&&Math.abs(age-2.7)<1e-8&&call.impacts===1&&explosions.length===1&&damage===1500&&edge>0&&friend&&outside&&effect};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'missile-impact.png'),(await window.webContents.capturePage()).toPNG());
  const missileLate130=await window.webContents.executeJavaScript(`(async()=>{const {updateTacticalSupport}=await import('./tactical-support.js'),{g,call}=__missile130;for(const e of g.effects)if(e.type==='missileExplosion')e.life=.55;__renderer.draw(.016);g.state.paused=false;updateTacticalSupport(g,5);g.state.paused=true;return {impacts:call.impacts,departed:!g.supports.includes(call),ok:call.impacts===1&&!g.supports.includes(call)};})()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'missile-smoke.png'),(await window.webContents.capturePage()).toPNG());
  const artillery113={...missile113,impact:missileImpact130,late:missileLate130,ok:missile113.ok&&missileImpact130.ok&&missileLate130.ok};
  const dispersion113=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1132},{legacyFactions:true});g.state.nextVehicle=[Infinity,Infinity];let shots=0;
   for(const u of g.units)Object.assign(u,{invulnerable:true,grenades:1,grenadeCooldown:Infinity,medkits:Infinity});
   for(let i=0;i<1500;i++){g.tick(1/60,{});shots+=g.events.filter(e=>e.type==='shot').length;g.events.length=0;}
   const teams=[0,1].map(team=>{const army=g.units.filter(u=>u.team===team&&u.kind==='human'&&!u.garrisonRole&&u.hp>0),bins=[0,0,0];for(const u of army)bins[Math.min(2,Math.floor(u.z/(g.depth/3)))]++;return {team,count:army.length,bins,laneCount:new Set(army.map(u=>u.laneIndex)).size,meanX:army.reduce((s,u)=>s+u.x,0)/army.length,finite:army.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.z)&&u.z>=u.radius&&u.z<=g.depth-u.radius)};});g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.5;__renderer.camera.x=1950;__renderer.camera.z=570;__renderer.draw(.016);
   return {shots,teams,ok:shots>100&&teams.every(t=>t.bins[0]>=2&&t.bins[2]>=2&&t.laneCount>=5&&t.finite&&(t.team===0?t.meanX>850:t.meanX<g.width-850))};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'dispersed-lanes.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__renderer.game=__game;true');
  const tactics113={heavyConvoys:heavyConvoys113,artillery:artillery113,dispersion:dispersion113,ok:heavyConvoys113.ok&&artillery113.ok&&dispersion113.ok};
  const reload114=await window.webContents.executeJavaScript(`(async()=>{
   const {RELOAD_AUDIO,reloadSequence}=await import('./audio.js');await __audio.ready;
   const probe=new __audio.constructor();probe.context=__audio.context;probe.output=__audio.output;probe.buffers=__audio.buffers;
   const g=new __game.constructor({mode:'Battle',playerTeam:0,leftFaction:'Normal',weapon:'AK',seed:1141},{legacyFactions:true}),u=g.player;g.units=[u];u.ammo=0;u.cooldown=0;g.requestReload(u);const event=g.events.find(e=>e.type==='reload');await probe.handle([event],u);
   const initial=probe.reloadActions.get(u.id)?.next===0;u.reloadTime=event.duration*.5;const middleVoices=await probe.updateReloads(g,u),middle=probe.reloadActions.get(u.id)?.next;
   g.state.paused=true;await probe.updateReloads(g,u);const paused=!probe.reloadVoices.has(u.id)&&probe.reloadActions.get(u.id)?.next===middle;
   g.state.paused=false;u.reloadTime=event.duration*.2;const lastVoices=await probe.updateReloads(g,u),last=probe.reloadActions.get(u.id)?.next;g.equip(u,'VAL');await probe.updateReloads(g,u);const cancelled=!probe.reloadActions.has(u.id)&&!probe.reloadVoices.has(u.id);
   const missingThree=reloadSequence({weapon:'Uboyneg',ammo:3,capacity:6}).length,legacySamples=new Set(Object.values(RELOAD_AUDIO).flatMap(p=>[...p.sequence,...p.coverSequence||[]].map(c=>c.sample)));
   return {initial,middle,last,middleVoices,lastVoices,paused,cancelled,missingThree,samples:legacySamples.size,loaded:[...legacySamples].every(name=>probe.buffers.has(name)),ammo:event.ammo,capacity:event.capacity,ok:initial&&middle===2&&last===3&&middleVoices.length===2&&middleVoices.every(Boolean)&&lastVoices.length===1&&lastVoices.every(Boolean)&&paused&&cancelled&&missingThree===3&&legacySamples.size===17&&[...legacySamples].every(name=>probe.buffers.has(name))&&event.ammo===0&&event.capacity===20};
  })()`);
  await window.webContents.executeJavaScript(`(()=>{
   document.querySelector('#mode').value='Battle';document.querySelector('#map').value='1';document.querySelector('#player-team').value='0';document.querySelector('#left-faction').value='Normal';document.querySelector('#right-faction').value='Normal';document.querySelector('#config-form').requestSubmit();__game.state.paused=true;__game.state.nextVehicle=[Infinity,Infinity];__game.covers=[];__game.vehicles=[];for(const u of __game.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,grenades:1,grenadeCooldown:Infinity,medkits:Infinity,action:{type:'hold',targetId:u.id},actionTime:Infinity});__game.state.support.points[0]=500;__game.state.support.earned[0]=500;__renderer.game=__game;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.8;__renderer.camera.x=1950;__renderer.camera.z=570;__renderer.draw(.016);document.querySelector('#support-open').click();document.querySelector('[data-support=a10]').click();return true;
  })()`);
  window.focus();window.webContents.sendInputEvent({type:'keyDown',keyCode:'ESCAPE'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'ESCAPE'});
  const a10Cancel=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{const done=__game.state.support.points[0]===500&&!__renderer.supportTarget&&__game.supports.length===0;if(done||Date.now()>end){clearInterval(t);resolve(done);}},20);})");
  const a10Points=await window.webContents.executeJavaScript(`(()=>{
   document.querySelector('#support-open').click();document.querySelector('[data-support=a10]').click();__renderer.draw(.016);const r=document.querySelector('#battle').getBoundingClientRect(),point=(x,z)=>{const p=__renderer.project(x,z);return {x:Math.round(r.left+p.x),y:Math.round(r.top+p.y)}};return {a:point(1450,350),b:point(2450,790)};
  })()`);
  window.focus();window.webContents.sendInputEvent({type:'mouseMove',...a10Points.a});window.webContents.sendInputEvent({type:'mouseDown',...a10Points.a,button:'left',clickCount:1});window.webContents.sendInputEvent({type:'mouseMove',...a10Points.b,button:'left'});
  const a10Preview=await window.webContents.executeJavaScript("new Promise(resolve=>requestAnimationFrame(()=>{__renderer.draw(.016);resolve({target:__renderer.supportTarget,points:__game.state.support.points[0],pending:__game.supports.length,paused:__game.state.paused})}))");
  fs.writeFileSync(path.join(testOutput,'a10-target-rectangle.png'),(await window.webContents.capturePage()).toPNG());
  window.webContents.sendInputEvent({type:'mouseUp',...a10Points.b,button:'left',clickCount:1});
  const a10Purchase=await window.webContents.executeJavaScript("new Promise(resolve=>{const end=Date.now()+2000,t=setInterval(()=>{const support=__game.supports.find(s=>s.kind==='a10');if(support||Date.now()>end){clearInterval(t);resolve({points:__game.state.support.points[0],closed:!__renderer.supportTarget,width:support?.width,depth:support?.depth,team:support?.team,planes:support?.planes.length});}},20);})");
  const a10Flight=await window.webContents.executeJavaScript(`(async()=>{
   const g=__game,s=g.supports.find(s=>s.kind==='a10');if(!s)return {ok:false};window.__a10Native=s;g.state.paused=false;
   const ready=s.planes[0].firstShotAt+2/60,firstSteps=Math.ceil((ready-s.age)*60)+2;for(let i=0;i<firstSteps&&s.age<ready;i++)g.tick(1/60,{});const pending=s.projectiles[0],victim=g.units.find(u=>u.team===1);if(!pending)return {ok:false};Object.assign(victim,{x:pending.targetX,z:pending.targetZ,h:0,hp:2000,maxHp:2000,invulnerable:false});window.__a10Victim=victim;
   const ally=g.player;Object.assign(ally,{x:victim.x,z:victim.z,hp:ally.maxHp,invulnerable:false});const outside=g.units.find(u=>u.team===1&&u!==victim);Object.assign(outside,{x:s.x+s.width/2+1,z:s.z,hp:2000,maxHp:2000,invulnerable:false});window.__a10Outside=outside;const before=victim.hp;
   const firing=s.planes[1].firstShotAt+.55,fireSteps=Math.ceil((firing-s.age)*60);for(let i=0;i<fireSteps;i++)g.tick(1/60,{});const probe=new __audio.constructor();probe.context=__audio.context;probe.output=__audio.output;probe.buffers=__audio.buffers;const voices=await probe.handle([{type:'shot',weapon:'A10_GAU8',x:s.x,z:s.z},{type:'shot',weapon:'A10_Rocket',x:s.x,z:s.z}],ally);await probe.updateVehicles(g,ally);const engineLoops=probe.tracksVoices.size,looping=[...probe.tracksVoices.values()].every(v=>v.source?.loop);probe.stopVehicleLoops();
   const geometry=__renderer.airstrike(s),visible=s.planes.filter(p=>p.visible).length;g.state.paused=true;__renderer.draw(.016);return {visible,projectiles:s.projectiles.length,cannon:s.cannonShots,rockets:s.rocketShots,noInstant:before===2000,realDamage:victim.hp<before,friendlySafe:ally.hp===ally.maxHp,outsideSafe:outside.hp===2000,voices,engineLoops,looping,geometry:geometry.map(p=>({engines:p.engineCount,originalAsset:p.originalAsset,blueFlames:p.blueFlames,rocketMounts:p.rocketMounts.length})),ok:visible===2&&s.projectiles.length>0&&victim.hp<before&&ally.hp===ally.maxHp&&outside.hp===2000&&voices.every(Boolean)&&engineLoops===2&&looping&&geometry.every(p=>p.engineCount===2&&p.originalAsset&&p.blueFlames===0&&p.rocketMounts.length>=2)};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'a10-twin-strafe.png'),(await window.webContents.capturePage()).toPNG());
  const a10Resolved=await window.webContents.executeJavaScript(`(()=>{
   const g=__game,s=window.__a10Native;g.state.paused=false;const steps=Math.ceil((s.life+.1)*60);for(let i=0;i<steps;i++)g.tick(1/60,{});g.state.paused=true;
   const e=new g.constructor({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1142});e.state.support.points[1]=220;e.state.support.earned[1]=220;e.state.support.ai.plan[1]=3;e.state.time=8;e.state.nextVehicle=[Infinity,Infinity];for(const u of e.units)Object.assign(u,{invulnerable:true,cooldown:Infinity,action:{type:'hold',targetId:u.id},actionTime:Infinity});e.tick(1/60,{});const enemy=e.events.some(v=>v.type==='supportAI'&&v.kind==='a10'&&v.team===1)&&e.state.support.spent[1]===220;
   return {cannon:s.cannonShots,rockets:s.rocketShots,impacts:s.impacts,projectiles:s.projectiles.length,departed:!g.supports.includes(s),enemyCalled:enemy,ok:s.cannonShots===458&&s.rocketShots===24&&s.impacts===482&&s.projectiles.length===0&&!g.supports.includes(s)&&enemy};
  })()`);
  const airstrike114={cancelFree:a10Cancel,preview:a10Preview,purchase:a10Purchase,flight:a10Flight,resolved:a10Resolved,ok:a10Cancel&&a10Preview.points===500&&a10Preview.pending===0&&a10Preview.paused&&a10Preview.target?.kind==='a10'&&a10Purchase.points===280&&a10Purchase.closed&&a10Purchase.planes===2&&a10Purchase.width>950&&a10Purchase.width<1050&&a10Purchase.depth>400&&a10Purchase.depth<480&&a10Flight.ok&&a10Resolved.ok};
  const features114={modes:modes114,reload:reload114,airstrike:airstrike114,ok:modes114.ok&&reload114.ok&&airstrike114.ok};
  const earlyFire115=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js'),{A10_RULES:A,aircraftPose,aircraftMuzzle}=await import('./air-support.js');
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1150},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];g.spawnUnit(0,{x:100,z:100});g.spawnUnit(1,{x:3800,z:100});g.state.support.points[0]=1000;g.requestSupport(0,'a10',{x:1950,z:570});const call=g.supports[0];window.__flight115={game:g,call};
   window.__advanceFlight115=to=>{g.state.paused=false;while(g.supports.includes(call)&&call.age<to-1e-9){const dt=Math.min(1/60,to-call.age);g.state.time+=dt;updateTacticalSupport(g,dt);for(const e of g.effects)e.life-=dt;g.effects=g.effects.filter(e=>e.life>0);}g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.6;__renderer.camera.x=1250;__renderer.camera.z=570;__renderer.draw(.016);};
   const expectedFire=call.planes[0].firstShotAt;__advanceFlight115(expectedFire-.001);const noEarly=call.cannonShots===0;__advanceFlight115(expectedFire);const first=call.projectiles[0],pose=aircraftPose(call,0,expectedFire),muzzle=aircraftMuzzle(pose),near=call.x-call.width/2;window.__firstFire115=first.bornAt;
   return {noEarly,firstAt:first.bornAt,bodyX:pose.x,areaNearX:near,offset:near-pose.x,noseBeforeArea:muzzle.x<near,bodyHeight:pose.h,noseHeight:muzzle.h,pitch:pose.pitch,shots:call.planes.map(p=>p.cannonShots),ok:noEarly&&Math.abs(first.bornAt-expectedFire)<1e-8&&Math.abs(near-pose.x-1400)<1e-8&&muzzle.x<near&&muzzle.h<pose.h&&call.planes[0].cannonShots===1&&call.planes[1].cannonShots===0&&A.PLANE_STAGGER===1};
  })()`);
  const diving115=await window.webContents.executeJavaScript("(()=>{const s=__flight115.call;__advanceFlight115(s.planes[0].attackStart+.3);const p=s.planes[0];return {height:p.h,pitch:p.pitch,phase:p.phase,visible:s.planes.filter(p=>p.visible).length,shots:p.cannonShots,ok:p.h<260&&p.h>140&&p.pitch>0&&p.cannonShots>0&&p.phase==='strafing'};})()");
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'a10-diving-strafe.png'),(await window.webContents.capturePage()).toPNG());
  const interval115=await window.webContents.executeJavaScript("(()=>{const s=__flight115.call,expected=s.planes[1].firstShotAt;__advanceFlight115(expected-.001);const before=s.planes[1].cannonShots===0;__advanceFlight115(expected);const second=s.projectiles.find(p=>p.planeId===s.planes[1].id);return {before,firstAt:__firstFire115,secondAt:second?.bornAt,interval:second?.bornAt-__firstFire115,ok:before&&s.planes[1].cannonShots===1&&Math.abs(second.bornAt-expected)<1e-8&&Math.abs(second.bornAt-__firstFire115-1)<1e-8};})()");
  const climbing115=await window.webContents.executeJavaScript(`(async()=>{
   const {game,call:s}=__flight115;__advanceFlight115(s.planes[0].attackEnd+.25);const p=s.planes[0];__renderer.camera.x=1950;__renderer.draw(.016);const {aircraftPose,aircraftMuzzle,createAirstrike}=await import('./air-support.js'),mirrored=[0,1].map(team=>{const c=createAirstrike(game,team,s,s.id,'us'),plane=c.planes[0],dive=aircraftPose(c,0,plane.attackStart+.3),climb=aircraftPose(c,0,plane.attackEnd+.25),nose=aircraftMuzzle(climb);return {team,divePitch:dive.pitch,climbPitch:climb.pitch,forward:(nose.x-climb.x)*climb.direction,noseAbove:nose.h>climb.h};});
   return {height:p.h,pitch:p.pitch,phase:p.phase,visible:p.visible,mirrored,ok:p.h>140&&p.pitch<0&&p.phase==='egress'&&p.visible&&mirrored.every(p=>p.divePitch>0&&p.climbPitch<0&&p.forward>0&&p.noseAbove)};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'a10-climbing-exit.png'),(await window.webContents.capturePage()).toPNG());
  const completion115=await window.webContents.executeJavaScript("(()=>{const {game:g,call:s}=__flight115;__advanceFlight115(s.age+Math.max(0,s.life)+.01);const end={cannon:s.cannonShots,rockets:s.rocketShots,impacts:s.impacts,left:g.supports.includes(s),ok:s.cannonShots===458&&s.rocketShots===24&&s.impacts===482&&!g.supports.includes(s)};__renderer.game=__game;delete window.__flight115;delete window.__advanceFlight115;delete window.__firstFire115;return end;})()");
  const flight115={earlyFire:earlyFire115,diving:diving115,interval:interval115,climbing:climbing115,completion:completion115,ok:earlyFire115.ok&&diving115.ok&&interval115.ok&&climbing115.ok&&completion115.ok};
  const outputMix116=await window.webContents.executeJavaScript(`(async()=>{
   await __audio.ready;const context=new AudioContext();await context.resume();const probe=new __audio.constructor();probe.context=context;probe.buffers=__audio.buffers;probe.output=context.createGain();probe.output.gain.value=.04;probe.output.connect(context.destination);const nodes=[],createGain=context.createGain.bind(context);context.createGain=()=>{const node=createGain();nodes.push(node);return node;};
   const listener={x:900,z:570},shots=await probe.handle([{type:'shot',weapon:'A10_GAU8',...listener},{type:'shot',weapon:'A10_Rocket',...listener}],listener),u={id:116,hp:200,state:'reload',weapon:'AK',reloadTime:2.2,...listener};await probe.handle([{type:'reload',weapon:'AK',unitId:u.id,duration:2.6,ammo:0,capacity:10}],listener);const reload=await probe.updateReloads({units:[u],state:{paused:false,winner:null}},listener),gains=nodes.map(n=>n.gain.value),running=context.state==='running';probe.cancelReload(u.id);await context.close();
   return {shots,reload,gains,running,ok:running&&shots.every(Boolean)&&reload.length===1&&reload[0]&&gains.length===3&&gains.every((v,i)=>Math.abs(v-[2.1375,3.6,.425][i])<1e-6)};
  })()`);
  const volumeArt116=await window.webContents.executeJavaScript(`(async()=>{
   const {drawBradley,drawAbrams}=await import('./vehicle-art.js'),{drawA10}=await import('./aircraft-art.js'),{aircraftPose}=await import('./air-support.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1166},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.state.paused=true;g.state.time=3;g.state.nextVehicle=[Infinity,Infinity];g.state.support.points[0]=1000;g.requestSupport(0,'armor',{x:2200,z:750});const car=g.supports[0];Object.assign(car,{x:1500,z:750,phase:'holding',movementDirection:0,trackDistance:37});for(const a of [car.cannon,car.machineGun])Object.assign(a,{x:car.x,z:car.z,aimX:car.x+1000,aimZ:car.z});
   const tank=g.spawnUnit(0,{kind:'tank',x:2350,z:750});tank.aimX=3200;tank.aimZ=750;for(const key of ['cannon','coax','remote'])if(tank[key])Object.assign(tank[key],{x:tank.x,z:tank.z,aimX:3200,aimZ:750});
   const air={id:11666,kind:'a10',team:0,x:1900,z:400,width:650,depth:240,worldWidth:g.width,age:3,delay:0,projectiles:[]},plane={...aircraftPose(air,0,3),x:1900,z:400,h:130,pitch:.08,visible:true,active:true};air.planes=[plane];g.supports.push(air);__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=1;__renderer.camera.x=1950;__renderer.camera.z=570;
   const b=drawBradley(__renderer,car),t=drawAbrams(__renderer,tank),p=drawA10(__renderer,plane);__renderer.draw(.016);window.__volumeScene116=g;
   const vehicle=a=>({appearanceVersion:'1.15',wheels:a.roadWheels,trackStep:a.trackStep,damageState:a.damageState,cannon:a.cannon.worldMuzzle});return {bradley:vehicle(b),abrams:vehicle(t),aircraft:{model:p.model,originalAsset:p.originalAsset,engines:p.engineCount,blueFlames:p.blueFlames},ok:b.roadWheels===6&&t.roadWheels===7&&b.damageState==='healthy'&&t.damageState==='healthy'&&p.model==='A-10'&&p.originalAsset&&p.engineCount===2&&p.blueFlames===0};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'volume-vehicles-aircraft.png'),(await window.webContents.capturePage()).toPNG());
  const firepower116=await window.webContents.executeJavaScript(`(async()=>{
   const {A10_RULES:A}=await import('./air-support.js'),{updateTacticalSupport}=await import('./tactical-support.js'),g=new __game.constructor({mode:'Battle',playerTeam:0,seed:1160});g.units=[];g.covers=[];g.vehicles=[];g.random=()=>.5;g.state.support.points[0]=220;g.requestSupport(0,'a10',{x:1950,z:570});const s=g.supports[0];updateTacticalSupport(g,s.warningSeconds);const c=s.projectiles[0],enemy=g.spawnUnit(1,{x:c.targetX,z:c.targetZ});enemy.hp=enemy.maxHp=10000;s.projectiles=[c];for(const plane of s.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=12;}updateTacticalSupport(g,c.flightSeconds+.00001);const cannonDamage=10000-enemy.hp;
   const h=new g.constructor({mode:'Battle',playerTeam:0,seed:1161});h.units=[];h.covers=[];h.vehicles=[];h.random=()=>.5;h.state.support.points[0]=220;h.requestSupport(0,'a10',{x:1950,z:570});const r=h.supports[0];updateTacticalSupport(h,r.planes[0].attackStart+A.RUN_SECONDS*A.ROCKET_START_FRACTION+.04);const rocket=r.projectiles.find(p=>p.kind==='rocket'),victim=h.spawnUnit(1,{x:rocket.targetX,z:rocket.targetZ}),friend=h.spawnUnit(0,{x:rocket.targetX,z:rocket.targetZ});victim.hp=victim.maxHp=friend.hp=friend.maxHp=10000;r.projectiles=[rocket];for(const plane of r.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=12;}updateTacticalSupport(h,rocket.flightSeconds+.00001);const rocketDamage=10000-victim.hp;
   __renderer.game=__game;delete window.__volumeScene116;return {cannonDamage,rocketDamage,rocketsPerPlane:A.ROCKETS_PER_PLANE,blastRadius:A.ROCKET_RADIUS,friendlySafe:friend.hp===10000,ok:cannonDamage===360&&rocketDamage===900&&A.ROCKETS_PER_PLANE===12&&A.ROCKET_RADIUS===180&&friend.hp===10000};
  })()`);
  const volumeFirepower116={art:volumeArt116,audio:outputMix116,firepower:firepower116,ok:volumeArt116.ok&&outputMix116.ok&&firepower116.ok};
  const vehicleAim119=await window.webContents.executeJavaScript(`(async()=>{
   const {drawBradley,drawAbrams}=await import('./vehicle-art.js'),{slewVehicleAim,VEHICLE_AIM_RULES:V}=await import('./vehicle-aim.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1191},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];g.state.paused=true;g.state.time=3;g.state.nextVehicle=[Infinity,Infinity];const samples=[];
   for(const [kind,z,up,down]of [['bradley',370,45,25],['tank',870,20,10]])for(const [index,side,vertical]of [[0,1,-1],[1,1,1],[2,-1,-1]]){
    const x=1200+index*750,raw={x:x+side*80,z:z+vertical*450};let v;
    if(kind==='bradley'){g.state.support.points[0]=1000;g.state.support.readyAt[0].armor=0;g.requestSupport(0,'armor',{x,z});v=g.supports.at(-1);Object.assign(v,{x,z,phase:'holding',movementDirection:0,trackDistance:27});}else v=g.spawnUnit(0,{kind:'tank',x,z});
    let mainAxis;
    for(const slot of kind==='bradley'?['cannon','machineGun']:['cannon','coax','remote']){const a=v[slot];a.x=x-(slot==='machineGun'?15:slot==='remote'?18:0);a.z=z;const aim=slewVehicleAim(a,raw,4,slot==='coax'?mainAxis:undefined);if(slot==='cannon')mainAxis=aim;}
    v.aimX=v.cannon.aimX;v.aimZ=v.cannon.aimZ;v.direction=1;const shape=(kind==='bradley'?drawBradley:drawAbrams)(__renderer,v),a=v.cannon,elevation=-a.aimAngle*180/Math.PI,expected=vertical<0?up:-down;samples.push({kind,side,elevation,expected,turret:shape.turret,ok:Math.abs(elevation-expected)<1e-7&&shape.cannon.facing===side&&shape.turret.facing===side&&shape.turret.angle===0&&shape.turret.recoil===0});
   }
   __renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.65;__renderer.camera.x=1950;__renderer.camera.z=620;__renderer.draw(.016);return {samples,limits:V,ok:samples.every(s=>s.ok)};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');fs.writeFileSync(path.join(testOutput,'vehicle-aim-limits.png'),(await window.webContents.capturePage()).toPNG());
  const density119=await window.webContents.executeJavaScript(`(async()=>{const {updateTacticalSupport}=await import('./tactical-support.js'),{A10_RULES:A}=await import('./air-support.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,seed:1192});g.units=[];g.covers=[];g.vehicles=[];g.state.support.points[0]=220;g.requestSupport(0,'a10',{x:1950,z:570});const call=g.supports[0];updateTacticalSupport(g,call.warningSeconds+.09);const rounds=call.projectiles.filter(p=>p.kind==='cannon'),times=rounds.map(p=>p.bornAt),gaps=times.slice(1).map((t,i)=>t-times[i]);__renderer.game=__game;return {times,gaps,damage:rounds[0]?.damage,speed:rounds[0]?.speed,cannonPerAircraft:A.CANNON_ROUNDS_PER_PLANE,totalCannon:A.PLANES*A.CANNON_ROUNDS_PER_PLANE,totalRounds:A.PLANES*(A.CANNON_ROUNDS_PER_PLANE+A.ROCKETS_PER_PLANE),ok:times.length===16&&gaps.every(t=>Math.abs(t-1.35/229)<1e-8)&&rounds[0].damage===360&&rounds[0].speed===4000&&A.CANNON_ROUNDS_PER_PLANE===229&&A.CANNON_SPLASH_RADIUS===64&&A.PLANES*(A.CANNON_ROUNDS_PER_PLANE+A.ROCKETS_PER_PLANE)===482};})()`);
  const aircraftArt119=await window.webContents.executeJavaScript(`(async()=>{
   const {drawA10}=await import('./aircraft-art.js'),{aircraftMuzzle}=await import('./air-support.js');
   const canvas=document.createElement('canvas');canvas.width=320;canvas.height=280;
   const ctx=canvas.getContext('2d'),drawImage=ctx.drawImage.bind(ctx),assets=__renderer.assets;
   let sprites=0;
   ctx.drawImage=(image,...args)=>{if(image===assets.referenceAircraftSources.a10)sprites++;drawImage(image,...args);};
   const photo={ctx,assets,snap:Math.round,project:()=>({x:160,y:140,scale:1})};
   const cases=[-1,1].map(direction=>{
    const before=sprites,plane={x:1200,z:680,h:215,pitch:.2,visible:true,direction,team:0,aircraft:'A-10'};
    const art=drawA10(photo,plane),same=(a,b)=>a.x===b.x&&a.z===b.z&&a.h===b.h;
    const mounted=same(art.nose,aircraftMuzzle(plane))&&art.rocketMounts.every((point,i)=>same(point,aircraftMuzzle(plane,'rocket',i)));
    return {direction,mounted,originalAsset:art.originalAsset,ok:sprites===before+1&&mounted&&art.originalAsset&&art.engineCount===2&&art.blueFlames===0};
   });
   return {cases,ok:cases.every(sample=>sample.ok)};
  })()`);
  const vehicleAimAirPower119={vehicle:vehicleAim119,mouse:mouseLimits119,density:density119,aircraft:aircraftArt119,offset:flight115.earlyFire.offset,
   ok:vehicleAim119.ok&&mouseLimits119.every(s=>s.ok)&&density119.ok&&aircraftArt119.ok&&flight115.earlyFire.offset===1400};
  const tankFireAirArmor120=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPONS:W}=await import('./arsenal.js'),{updateTank}=await import('./tank-support.js'),{updateTacticalSupport}=await import('./tactical-support.js'),{A10_RULES:A,updateAirstrike}=await import('./air-support.js');
   const make=()=>{const g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1200},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.bullets=[];g.effects=[];g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;return g;},near=(a,b)=>Math.abs(a-b)<1e-7;
   const shot=slot=>{const g=make(),t=g.spawnUnit(0,{kind:'tank',x:600,z:570}),enemy=g.spawnUnit(1,{x:1300,z:570}),splash=g.spawnUnit(1,{x:1300,z:790}),outside=g.spawnUnit(1,{x:1300,z:880}),friend=g.spawnUnit(0,{x:1300,z:790});for(const u of [enemy,splash,outside,friend])u.hp=u.maxHp=10000;updateTank(g,t,0,{fire:true,aim:enemy});const b=g.bullets.find(b=>b.weapon===t[slot].weapon),before=enemy.hp;g.bullets=[b];g.updateBullets(1);const result={damage:before-enemy.hp,noInstant:before===10000,splash:10000-splash.hp,friendlySafe:friend.hp===10000,outsideSafe:outside.hp===10000,speed:b.speed,radius:b.blastRadius,explosions:g.effects.filter(e=>e.type==='cannonExplosion').length};g.updateBullets(1);result.noRepeat=enemy.hp===before-result.damage;return result;};
   const main=shot('cannon'),coax=shot('coax'),g=make(),t=g.spawnUnit(0,{kind:'tank',x:600,z:570}),enemy=g.spawnUnit(1,{x:1300,z:570});enemy.invulnerable=true;updateTank(g,t,0,{fire:true,aim:enemy});const start=t.cannonShots,firstCooldown=t.cannon.cooldown;g.state.time=2.999;updateTank(g,t,2.999,{fire:true,aim:enemy});const held=t.cannonShots===start;g.state.time=3.000001;updateTank(g,t,.001001,{fire:true,aim:enemy});const resumed=t.cannonShots===start+1;const tank={main,coax,firstCooldown,held,resumed,mainDamage:W.AbramsCannon.damage,mainRadius:W.AbramsCannon.explosiveRadius,mainRate:W.AbramsCannon.rate,coaxDamage:W.AbramsCoax.damage,coaxRate:W.AbramsCoax.rate,ok:main.damage===860&&main.noInstant&&main.splash>0&&main.friendlySafe&&main.outsideSafe&&main.noRepeat&&main.speed===3375&&main.radius===260&&main.explosions===1&&coax.damage===38&&coax.splash===0&&coax.friendlySafe&&coax.noRepeat&&held&&resumed&&firstCooldown===3&&W.AbramsCannon.rate===1/3&&W.AbramsCoax.rate===8};
   const damage=(kind,payload)=>{const g=make();g.state.support.points[0]=220;g.requestSupport(0,'a10',{x:1950,z:570});const s=g.supports[0];updateTacticalSupport(g,payload==='cannon'?1.2:1.38);const p=s.projectiles.find(p=>p.kind===payload);s.projectiles=[p];for(const plane of s.planes){plane.cannonShots=A.CANNON_ROUNDS_PER_PLANE;plane.rocketShots=A.ROCKETS_PER_PLANE;}let target;if(kind==='bradley'){g.state.support.points[1]=160;g.requestSupport(1,'armor',{x:p.targetX,z:p.targetZ});target=g.supports.find(v=>v.vehicleKind==='bradley');Object.assign(target,{x:p.targetX,z:p.targetZ});}else target=g.spawnUnit(1,{kind:kind==='tank'?'tank':'human',...(kind==='heavy'?{supportRole:'heavy'}:{}),x:p.targetX,z:p.targetZ});target.hp=target.maxHp=10000;const before=target.hp;s.age+=p.flightSeconds+.00001;updateAirstrike(g,s,p.flightSeconds+.00001);return {kind,payload,noInstant:before===10000,damage:before-target.hp};};
   const matrix=['human','heavy','tank','bradley'].flatMap(kind=>['cannon','rocket'].map(payload=>damage(kind,payload))),expected=[360,900,216,540,100.8,900,144,1170],air={runSeconds:A.RUN_SECONDS,armoredMultiplier:A.ARMORED_DAMAGE_MULTIPLIER,matrix,ok:A.RUN_SECONDS===1.35&&A.ARMORED_DAMAGE_MULTIPLIER===2&&A.CANNON_ARMORED_DAMAGE_MULTIPLIER===1&&matrix.every((s,i)=>s.noInstant&&near(s.damage,expected[i]))};return {tank,air,ok:tank.ok&&air.ok};
  })()`);
  const battlefieldRebuild121=await window.webContents.executeJavaScript(`(async()=>{
   const {MAPS,createBattlefieldCovers}=await import('./battlefields.js'),{rayBox}=await import('./engine.js'),expected=[1728,1920,2160,1584,1920,2016,2304,2112],maps=[];const now=performance.now();
   for(const map of MAPS){const g=new __game.constructor({mode:'Battle',map:map.id,playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1210+map.id},{legacyFactions:true}),solids=g.covers.filter(c=>c.terrainSolid),samples=[];
    const approach=Math.max(...g.covers.filter(c=>c.rearDefense&&c.team===0&&c.type==='sandbag').map(c=>c.x+c.w/2))+100;
    g.state.paused=true;for(const team of [0,1])for(const radius of [18,62])for(const fraction of [.03,.16,.5,.84,.97]){const u={x:team?g.width-approach:approach,z:Math.max(radius+16,Math.min(g.depth-radius-16,g.depth*fraction)),radius,team,h:0,kind:radius===62?'tank':'human'},goal={x:team?approach:g.width-approach,z:u.z},path=g.route(u,goal),last=path.at(-1);let previous=u,clear=true;for(const p of path){const dx=p.x-previous.x,dz=p.z-previous.z,length=Math.hypot(dx,dz);if(length>1e-6&&solids.some(c=>rayBox(previous.x,previous.z,dx/length,dz/length,c,radius-.01)<length-.001))clear=false;previous=p;}samples.push({team,radius,fraction,points:path.length,reachable:!!last&&Math.hypot(last.x-goal.x,last.z-goal.z)<1e-5,clear});}maps.push({id:map.id,key:map.key,width:g.width,depth:g.depth,title:map.layout.title,solids:solids.length,routes:map.layout.routes.length,samples,ok:g.width===4680&&g.depth===expected[map.id-1]&&solids.length>=5&&map.layout.routes.length>=2&&samples.every(s=>s.reachable&&s.clear)});}
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,seed:1219});g.units=[];g.vehicles=[];g.random=()=>.99;const wall=g.covers.find(c=>c.terrainSolid&&c.blocksProjectiles!==false),pit=g.covers.find(c=>c.terrainSolid&&c.blocksProjectiles===false),left=wall.x-wall.w/2,u=g.spawnUnit(0,{x:left-250,z:wall.z,weapon:'AK'}),v=g.spawnUnit(1,{x:wall.x+wall.w/2+220,z:wall.z,weapon:'AK'});v.hp=v.maxHp=10000;u.cooldown=0;const blocksBoth=g.blocksCoverFor(wall,0)&&g.blocksCoverFor(wall,1),fired=g.fire(u,v);g.updateBullets(1);const blocked=v.hp===10000&&g.events.some(e=>e.type==='bulletImpact'&&e.coverId===wall.id);u.x=left-u.radius-1;g.move(u,1,0,.3);const movementBlocked=u.x<=left-u.radius+.001,unchanged=g.damageCover(wall,100000,v)===0;const pitRules=!!pit&&g.blocksCoverFor(pit,0)&&!g.blocksBulletFor(pit,0)&&!g.blocksBulletFor(pit,1);const fixed={blocksBoth,fired,blocked,movementBlocked,indestructible:unchanged,pitRules,ok:blocksBoth&&fired&&blocked&&movementBlocked&&unchanged&&pitRules};
   const controls={options:[...document.querySelector('#map').options].map(o=>Number(o.value)),mapInfoElement:!!document.querySelector('#map-description'),minimap:!!document.querySelector('#minimap')},signature=map=>JSON.stringify([map.depth,map.layout.solids.map(s=>[s.kind,s.x,s.z,s.w,s.d]),map.layout.regions.map(r=>r.kind)]),distinct=new Set(MAPS.map(signature)).size;return {maps,fixed,controls,distinct,routeChecks:maps.reduce((n,m)=>n+m.samples.length,0),milliseconds:performance.now()-now,ok:maps.every(m=>m.ok)&&fixed.ok&&controls.options.join(',')==='1,2,3,4,5,6,7,8'&&controls.mapInfoElement&&controls.minimap&&distinct===8};
  })()`);
  const fieldExpansionRoof122=await window.webContents.executeJavaScript(`(async()=>{
   const {MAPS}=await import('./battlefields.js'),{BATTLE_RULES:B}=await import('./battle-rules.js'),{WEAPONS:W}=await import('./arsenal.js'),{updateTank}=await import('./tank-support.js'),{updateTacticalSupport,deployPendingSupport}=await import('./tactical-support.js'),oldDepths=[1440,1600,1800,1320,1600,1680,1920,1760],oldHashes=["e1f594b3507571ba33b7e188f84775808517f061135ca1b67f390afc24f033d9","80032fa6a4885802f704d36b66255f459dfa51105f60519b041f0098b78e6059","803c3361d6b0ce305173d2a8d70ee52f691c9ade6facadaa86f4e0ba64873e41","d70b704ecf8e4d5ad321e150a7365886318defb8306fd8ee3b1808161d797d2c","a4aaec997d32198cb40317321ca1811a468dd515d25bf2821e62f08615f039b5","361f05147d92340582a2876b79c9e66d7d1e07995f96d9d5912495d484c84aa1","698162ebd23e4829ab1ea0b4f6f4e59b6caecc728ce1fdd4d6b4d5e43da715d8","43cd4018409dc9c96a995346c27788645567e21ce3478375d3c3389fc45f0a96"];
   const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v,sha=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable(v)))))].map(n=>n.toString(16).padStart(2,'0')).join(''),preserved=[];
   const fixedKinds=new Set(['ticketBooth','retainingWall','shelf','cargoStack','tunnelWall','engineBlock','machine','marketBlock','marketStall','ruinedBuilding','brokenWall','container','railPit','servicePit','crater']),round=v=>Math.round(v*1e8)/1e8;
   for(const map of MAPS){const point=r=>({...r,x:round(r.x/1.2),z:round(r.z/1.2)}),scaledRect=r=>({...point(r),w:round(r.w/1.2),d:round(r.d/1.2)}),layout={title:map.layout.title,description:map.layout.description,regions:map.layout.regions.map(scaledRect),solids:map.layout.solids.map(r=>fixedKinds.has(r.kind)?point(r):scaledRect(r)),covers:map.layout.covers.map(scaledRect),routes:map.layout.routes.map(r=>({...r,width:round(r.width/1.2),points:r.points.map(point)}))},hash=await sha(layout);preserved.push({id:map.id,width:map.width,depth:map.depth,sceneScale:1.2,buildings:map.layout.solids.filter(r=>fixedKinds.has(r.kind)&&!['railPit','servicePit','crater'].includes(r.kind)).length,pits:map.layout.solids.filter(r=>['railPit','servicePit','crater'].includes(r.kind)).length,normalizedLayoutSHA256:hash,sourceMatches:hash===oldHashes[map.id-1],ok:map.width===4680&&map.depth===oldDepths[map.id-1]*1.2&&hash===oldHashes[map.id-1]});}
   const make=()=>{const g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1220},{legacyFactions:true});g.covers=[];g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];g.random=()=>.5;return g;},g=make();g.state.nextVehicle=[8,8];g.random=()=>.999;for(const team of [0,1]){g.spawnUnit(team,{supportRole:'heavy'});g.spawnUnit(team,{kind:'tank'});while(g.units.filter(u=>u.team===team&&u.hp>0).length<28)g.spawnUnit(team);}g.state.time=8;g.updateMode(1/60);const cargo=g.vehicles.map(v=>v.cargo.length),during=[0,1].map(team=>g.units.filter(u=>u.team===team&&u.hp>0).length),riding=g.units.filter(u=>u.state==='ride').length;for(const v of g.vehicles){v.x=v.targetX;v.state='unloading';}for(let i=0;i<100;i++)g.updateVehicles(.25);g.state.time=100;g.updateMode(1/60);const after=[0,1].map(team=>g.units.filter(u=>u.team===team&&u.hp>0).length),noExtra=g.vehicles.length===0;
   const p=make();while(p.units.filter(u=>u.team===0&&u.hp>0).length<36)p.spawnUnit(0);p.state.support.points[0]=500;p.requestSupport(0,'tank',{x:p.width/2,z:p.depth/2});p.state.time=3;deployPendingSupport(p);const fullWait=!p.units.some(u=>u.kind==='tank')&&p.state.support.pending.length===1;p.killUnit(p.units.find(u=>u.team===0),{team:1});deployPendingSupport(p);const filled=p.units.some(u=>u.kind==='tank')&&p.units.filter(u=>u.team===0&&u.hp>0).length===36&&p.state.support.pending.length===0,population={cap:B.BATTLE_CAP,cargo,during,riding,after,noExtra,fullWait,filled,monsterCaps:[B.HUMAN_CAP,B.MONSTER_CAP],ok:B.BATTLE_CAP===36&&cargo.join(',')==='8,8'&&during.every(n=>n===36)&&riding===16&&after.every(n=>n===36)&&noExtra&&fullWait&&filled&&B.HUMAN_CAP===48&&B.MONSTER_CAP===96};
   const t=make();t.units=[];const tank=t.spawnUnit(0,{kind:'tank',x:800,z:600}),far=t.spawnUnit(1,{x:1600,z:600}),close=t.spawnUnit(1,{x:1040,z:800});
   tank.remote.cooldown=Infinity;updateTank(t,tank,.5,{aim:far,fire:false});tank.remote.cooldown=0;t.events=[];
   for(let i=0;i<120;i++){t.state.time+=1/60;updateTank(t,tank,1/60,{aim:far,fire:false});}
   const tankShots=t.events.filter(e=>e.type==='shot'&&e.weapon==='AbramsRemote'),tankGaps=tankShots.slice(1).map((s,i)=>s.time-tankShots[i].time);
   const b=make();b.units=[];b.spawnUnit(1,{x:1040,z:800});for(let i=0;i<3;i++)b.spawnUnit(1,{x:1600+i*15,z:600+i*10});b.state.support.points[0]=160;b.requestSupport(0,'armor',{x:2340,z:600});const car=b.supports[0];Object.assign(car,{x:800,z:600,phase:'holding',stopRemaining:10});
   car.cannon.cooldown=car.machineGun.cooldown=Infinity;updateTacticalSupport(b,.5);car.machineGun.cooldown=0;b.events=[];
   for(let i=0;i<120;i++){b.state.time+=1/60;updateTacticalSupport(b,1/60);}
   const bradleyShots=b.events.filter(e=>e.type==='shot'&&e.weapon==='BradleyHMG'),bradleyGaps=bradleyShots.slice(1).map((s,i)=>s.time-bradleyShots[i].time),same=(a,v)=>Math.abs(a-v)<1e-8;
   const independent=same(tank.cannon.aimX,far.x)&&same(tank.remote.aimX,close.x)&&same(car.machineGun.aimX,1040)&&car.cannonAimX>=1600-1e-8;
   const roof={tankRate:W.AbramsRemote.rate,bradleyRate:W.BradleyHMG.rate,tankShots:tankShots.length,bradleyShots:bradleyShots.length,tankInterval:tankGaps[0],bradleyInterval:bradleyGaps[0],independent,ok:W.AbramsRemote.rate===12&&W.BradleyHMG.rate===15&&tankShots.length===24&&bradleyShots.length===30&&tankGaps.every(d=>same(d,1/12))&&bradleyGaps.every(d=>same(d,1/15))&&independent&&W.AbramsCannon.damage[0]===760&&W.AbramsCoax.rate===8};
   return {preserved,population,roof,ok:preserved.every(m=>m.ok)&&population.ok&&roof.ok};
  })()`);
  const proportionalScene123={sourceVersion:'1.21.0',sceneScale:1.2,buildingsAndPitsFixedSize:true,maps:fieldExpansionRoof122.preserved,militaryRulesRetained:fieldExpansionRoof122.population.ok&&fieldExpansionRoof122.roof.ok,ok:fieldExpansionRoof122.ok};
  const presentation=await window.webContents.executeJavaScript('({animationFPS:__renderer.assets.animationFPS,reloadStyles:__renderer.assets.reloadStyles,frames:Object.keys(__renderer.assets.frames).length,errors:window.__errors})');
  const deathSilent=await window.webContents.executeJavaScript("__audio.handle([{type:'death',unitId:-999}],__game.player).then(voices=>voices.length===0)");
  await new Promise(resolve=>{window.webContents.once('did-finish-load',resolve);window.webContents.reload();});
  for(let i=0;i<150;i++){if(await window.webContents.executeJavaScript('!!window.__music&&!!window.__renderer?.assets'))break;await new Promise(resolve=>setTimeout(resolve,30));}
  const musicReload124=await window.webContents.executeJavaScript(`(async()=>{const m=window.__music,before=m.state,restored=before.trackId===${JSON.stringify(musicUI124.trackId)}&&Math.abs(before.volume-.42)<1e-7;document.querySelector('#config-form').requestSubmit();await m.unlock();await new Promise(r=>setTimeout(r,150));const playing=!m.element.paused&&!m.element.muted,at=m.element.currentTime;document.querySelector('#again').click();await new Promise(r=>setTimeout(r,100));const restartContinuous=m.element.currentTime>=at&&!m.element.paused;return {restored,playing,restartContinuous,ok:restored&&playing&&restartContinuous};})()`,true);
  const musicAir124={music:musicUI124,keyboard:{...musicKeys124,frozen:musicKeysFrozen124,resumed:musicResumed124,ok:musicKeys124.opened&&musicKeys124.paused&&musicKeysFrozen124&&musicResumed124},reload:musicReload124,air:{runSeconds:tankFireAirArmor120.air.runSeconds,cannonInterval:density119.gaps[0],rocketInterval:.15,cannonPerPlane:density119.cannonPerAircraft,rocketsPerPlane:12,planeStagger:1,ok:tankFireAirArmor120.air.runSeconds===1.8&&density119.ok&&flight115.ok},ok:musicUI124.ok&&musicKeys124.opened&&musicKeys124.paused&&musicKeysFrozen124&&musicResumed124&&musicReload124.ok&&tankFireAirArmor120.air.ok&&density119.ok&&flight115.ok};
  const volumeReload126=await window.webContents.executeJavaScript(`(async()=>{const a=__audio,$=s=>document.querySelector(s),zeroRestored=a.voiceVolume===0&&a.effectsVolume===0&&a.voiceOutput.gain.value===0&&a.effectsOutput.gain.value===0&&$('#voice-volume').value==='0'&&$('#effects-volume').value==='0';$('#pause').click();for(const [id,value]of [['voice',37],['effects',58]]){const input=$('#'+id+'-volume');input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));}let saved;for(let i=0;i<50;i++){saved=await desktop.readSettings();if(saved.audioMix?.voiceVolume===.37&&saved.audioMix?.effectsVolume===.58)break;await new Promise(r=>setTimeout(r,20));}$('#resume-game').click();return {zeroRestored,restoredValues:saved.audioMix,ok:zeroRestored&&saved.audioMix?.voiceVolume===.37&&saved.audioMix?.effectsVolume===.58};})()`,true);
  const weaponSamples126=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPON_AUDIO:W}=await import('./audio.js'),manifest=await fetch('./assets/weapon-audio/manifest.json').then(r=>r.json());await __audio.ready;const expected={AbramsCoax:{file:'coax.mp3',gain:1.816875,normalization:1},AbramsRemote:{file:'remote.mp3',gain:.62475,normalization:1.65},BradleyHMG:{file:'remote.mp3',gain:.994914375,normalization:1.55}},clips=[];
   for(const [weapon,expect]of Object.entries(expected)){const profile=W[weapon],bytes=await fetch(profile.file).then(r=>r.arrayBuffer()),reference=await __audio.context.decodeAudioData(bytes.slice(0)),cached=__audio.buffers.get(profile.sample),x=cached?.getChannelData(0),y=reference.getChannelData(0);let same=x?.length===y.length;for(let i=0;same&&i<y.length;i+=97)same=Math.abs(x[i]-y[i])<1e-7;clips.push({weapon,file:profile.file,duration:cached?.duration,gain:profile.gain,normalization:profile.normalizationGain??1,cachedMatchesProvided:same,ok:profile.file.endsWith('/'+expect.file)&&Math.abs(profile.gain-expect.gain)<1e-8&&Math.abs((profile.normalizationGain??1)-expect.normalization)<1e-8&&same});}
   const ctx=new AudioContext();await ctx.resume();const a=new __audio.constructor();a.context=ctx;a.buffers=__audio.buffers;a.output=ctx.createGain();a.output.gain.value=.04;a.output.connect(ctx.destination);const nodes=[],createGain=ctx.createGain.bind(ctx);ctx.createGain=()=>{const n=createGain();nodes.push(n);return n;};const listener={x:900,z:570},voices=await a.handle(Object.keys(expected).map(weapon=>({type:'shot',weapon,...listener})),listener),actualGains=nodes.map(n=>n.gain.value);await ctx.close();const gainsOK=actualGains.length===3&&actualGains.every((v,i)=>Math.abs(v-[1.816875,1.0308375,1.54211728125][i])<1e-5);return {clips,voices,actualGains,gainsOK,ok:clips.every(c=>c.ok)&&voices.every(Boolean)&&gainsOK};
  })()`,true);
  const supportRadio125=await window.webContents.executeJavaScript(`(async()=>{
   const {RADIO_AUDIO,RADIO_GAIN}=await import('./radio.js'),{deployPendingSupport}=await import('./tactical-support.js'),wait=async(fn,ms=5000)=>{const end=performance.now()+ms;while(performance.now()<end){if(fn())return true;await new Promise(r=>setTimeout(r,25));}return false;};
   __game.state.paused=true;__audio.radio.reset();const a=new __audio.constructor();a.context=__audio.context;a.output=__audio.output;await a.radio.preload();
   const decoded=Object.keys(RADIO_AUDIO).map(kind=>{const b=a.radio.buffers.get(kind),data=b?.getChannelData(0);let peak=0,energy=0,n=0;for(let i=0;i<(data?.length||0);i+=17){peak=Math.max(peak,Math.abs(data[i]));energy+=data[i]*data[i];n++;}return {kind,duration:b?.duration,channels:b?.numberOfChannels,peak,rms:n?Math.sqrt(energy/n):0};});
   const g=new __game.constructor({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:125},{legacyFactions:true}),events=()=>g.events.filter(e=>e.type==='supportArrived');g.events=[];g.state.paused=true;g.state.nextVehicle=[Infinity,Infinity];g.state.support.points=[2000,2000];
   for(const team of [0,1])for(const kind of ['armor','a10','missile','tank'])g.requestSupport(team,kind,{x:g.width/2,z:g.depth/2});const immediate=events().map(e=>({team:e.team,kind:e.kind,supportId:e.supportId}));g.state.time=2.99;deployPendingSupport(g);const noEarlyTank=events().every(e=>e.kind!=='tank');g.state.time=3;deployPendingSupport(g);const entries=events().map(e=>({...e}));deployPendingSupport(g);const once=events().length===8&&[0,1].every(team=>['armor','a10','missile','tank'].every(kind=>events().filter(e=>e.team===team&&e.kind===kind).length===1));
   a.radio.sync(g);const enemyRejected=await a.handle(entries.filter(e=>e.team===1)),enemySilent=enemyRejected.every(v=>v===false)&&a.radio.current===null&&a.radio.queue.length===0;const friendly=entries.filter(e=>e.team===0),accepted=await a.handle(friendly,{x:-100000,z:-100000}),duplicates=await a.handle(friendly);await a.radio.current?.promise;const current=a.radio.current,radioGain=current?.gain?.gain.value,centered=Math.abs(radioGain-RADIO_GAIN*RADIO_AUDIO[current.kind].normalizationGain)<1e-6&&current?.source?.loop===false&&RADIO_GAIN===6.3,queueBefore=a.radio.queue.length,firstAt=a.context.currentTime;
   await a.updateVehicles(g);const continuesPaused=!!a.radio.current?.started&&g.state.paused;const totalDuration=decoded.reduce((sum,v)=>sum+(v.duration||0),0);const completed=await wait(()=>a.radio.playedCount===4&&!a.radio.current&&!a.radio.queue.length,totalDuration*1000+5000),played=a.radio.played.map(e=>({...e})),sequential=played.length===4&&played.every((e,i)=>!i||e.at+1e-5>=played[i-1].at+played[i-1].duration-.05);
   const muteEntries=friendly.slice(0,2).map((e,i)=>({...e,supportId:'mute-'+i}));await a.handle([muteEntries[0]]);await a.radio.current?.promise;a.enabled=false;const stoppedOnMute=!a.radio.current&&!a.radio.queue.length,muted=await a.handle([muteEntries[1]]);a.enabled=true;const consumed=await a.handle([muteEntries[1]]),noBacklog=!a.radio.current&&!a.radio.queue.length&&muted[0]===false&&consumed[0]===false;
   const oldState=g.state;g.restart();g.state.paused=true;a.radio.sync(g);const restarted=oldState!==g.state&&a.radio.seen.size===0;g.events=[];g.state.support.points[0]=160;g.requestSupport(0,'armor',{x:g.width/2,z:g.depth/2});const replay=await a.handle(events());await a.radio.current?.promise;g.state.winner=0;a.radio.sync(g);const victoryClears=!a.radio.current&&!a.radio.queue.length;
   const full=new __game.constructor({mode:'Battle',playerTeam:-1,seed:1251});while(full.units.filter(u=>u.team===0&&u.hp>0).length<36)full.spawnUnit(0,{x:200,z:200});full.events=[];full.state.support.points[0]=500;full.requestSupport(0,'tank',{x:2340,z:700});full.state.time=4;deployPendingSupport(full);const waited=!full.events.some(e=>e.type==='supportArrived');const removed=full.units.find(u=>u.team===0);removed.hp=0;removed.state='death';deployPendingSupport(full);const vacancy=full.events.filter(e=>e.type==='supportArrived'&&e.kind==='tank').length===1;
   a.radio.reset({detach:true});return {decoded,immediate,entries:entries.map(e=>({kind:e.kind,team:e.team,supportId:e.supportId})),noEarlyTank,once,enemyRejected,enemySilent,accepted,duplicates,radioGain,centered,queueBefore,continuesPaused,completed,sequential,played,stoppedOnMute,noBacklog,restarted,replay:replay[0],victoryClears,waited,vacancy,ok:decoded.length===6&&decoded.every(d=>d.duration>0&&d.channels>0&&d.rms>.001)&&immediate.length===6&&noEarlyTank&&once&&enemySilent&&accepted.every(Boolean)&&duplicates.every(v=>v===false)&&centered&&queueBefore===3&&continuesPaused&&completed&&sequential&&played.map(e=>e.kind).join(',')==='armor,a10,missile,tank'&&stoppedOnMute&&noBacklog&&restarted&&replay[0]&&victoryClears&&waited&&vacancy};
  })()`,true);
  const friendlyAudio127=await window.webContents.executeJavaScript(`(async()=>{
   const {RADIO_GAIN,RADIO_AUDIO}=await import('./radio.js'),{WEAPON_AUDIO:W}=await import('./audio.js'),a=new __audio.constructor();a.context=__audio.context;a.output=__audio.output;await a.radio.preload();const events=${JSON.stringify(supportRadio125.entries)}.map(e=>({...e,type:'supportArrived'})),cases=[];
   for(const team of [0,1]){const g={config:{playerTeam:team},player:null,state:{paused:true,winner:null},supports:[],units:[]};a.radio.sync(g);const accepted=await a.handle(events);await a.radio.current?.promise;const onlyOwn=accepted.every((v,i)=>v===(events[i].team===team))&&a.radio.current?.team===team&&a.radio.queue.length===3&&a.radio.queue.every(e=>e.team===team),gain=a.radio.current?.gain?.gain.value;cases.push({team,accepted,onlyOwn,gain,ok:onlyOwn&&Math.abs(gain-RADIO_GAIN*RADIO_AUDIO[a.radio.current.kind].normalizationGain)<1e-6});a.radio.reset({detach:true});}
   const free={config:{playerTeam:-1},player:null,state:{paused:true,winner:null},supports:[],units:[]};a.radio.sync(free);const silent=await a.handle(events),spectatorSilent=silent.every(v=>v===false)&&!a.radio.current&&!a.radio.queue.length;free.config.playerTeam=1;free.player={team:1,hp:200};a.radio.sync(free);const controlled=await a.handle(events);await a.radio.current?.promise;const takeover=controlled.every((v,i)=>v===(events[i].team===1));const previous=a.radio.current;free.player=null;a.radio.sync(free);const tabKeepsTeam=a.radio.current===previous;free.player={team:1,hp:0,state:'death'};a.radio.sync(free);const deathKeepsTeam=a.radio.current===previous;const oldSource=a.radio.current?.source;free.player={team:0,hp:200};free.config.playerTeam=0;a.radio.sync(free);const switchedClears=a.radio.current===null&&a.radio.queue.length===0&&a.radio.seen.size===0;
   const newSide=await a.handle(events);await a.radio.current?.promise;const newSideOnly=newSide.every((v,i)=>v===(events[i].team===0))&&a.radio.current?.team===0;a.radio.reset({detach:true});const levels={coax:W.AbramsCoax.gain,remote:W.AbramsRemote.gain,bradley:W.BradleyHMG.gain,radio:RADIO_GAIN},levelsOK=levels.coax===1.816875&&levels.remote===.62475&&levels.bradley===.994914375&&levels.radio===6.3;
   return {cases,spectatorSilent,takeover,tabKeepsTeam,deathKeepsTeam,switchedClears,newSideOnly,levels,levelsOK,ok:cases.every(c=>c.ok)&&spectatorSilent&&takeover&&tabKeepsTeam&&deathKeepsTeam&&switchedClears&&newSideOnly&&levelsOK};
  })()`,true);
  const cannonRemote128=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPON_AUDIO:W}=await import('./audio.js');await __audio.ready;const manifest=await fetch('./assets/audio/manifest.json').then(r=>r.json()),record=manifest.assets.AbramsCannon,bytes=await fetch('./assets/audio/AbramsCannon.wav').then(r=>r.arrayBuffer()),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join(''),decoded=await __audio.context.decodeAudioData(bytes.slice(0)),cached=__audio.buffers.get('AbramsCannon'),x=cached.getChannelData(0),y=decoded.getChannelData(0);let same=x.length===y.length,energy=0,peak=0,tailEnergy=0,tailCount=0;for(let i=0;i<x.length;i++){energy+=x[i]*x[i];peak=Math.max(peak,Math.abs(x[i]));if(i>cached.sampleRate*.55){tailEnergy+=x[i]*x[i];tailCount++;}if(i%97===0&&Math.abs(x[i]-y[i])>1e-7)same=false;}const rms=Math.sqrt(energy/x.length),tailRMS=Math.sqrt(tailEnergy/tailCount),voices=await __audio.handle([{type:'shot',weapon:'AbramsCannon',x:900,z:570}],{x:900,z:570}),levels={tankRemote:W.AbramsRemote.gain,bradleyRemote:W.BradleyHMG.gain,tankEffective:W.AbramsRemote.gain*W.AbramsRemote.normalizationGain,bradleyEffective:W.BradleyHMG.gain*W.BradleyHMG.normalizationGain,cannon:W.AbramsCannon.gain,coax:W.AbramsCoax.gain};return {sha256:sha,duration:cached.duration,peak,rms,tailRMS,cachedMatchesNewWAV:same,source:record.source,voices,levels,ok:sha===record.sha256&&sha!=='216caa09d48fa29d267e8e13b823fe9f423293e18cafc7a53572bc8acfa83d47'&&same&&Math.abs(cached.duration-1.35)<.001&&peak>.7&&peak<.95&&rms>.01&&tailRMS>.001&&record.source.generator==='tools/remake-abrams-cannon-v128.py'&&voices[0]&&levels.tankRemote===.62475&&levels.bradleyRemote===.994914375&&levels.cannon===3.8025&&levels.coax===1.816875};
  })()`,true);
  const rangeMix129=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPONS:W}=await import('./arsenal.js'),{WEAPON_AUDIO:A}=await import('./audio.js'),{updateTank}=await import('./tank-support.js'),{updateTacticalSupport}=await import('./tactical-support.js'),cases=[];
   for(const team of [0,1])for(const kind of ['tank','bradley']){const g=new __game.constructor({mode:'Battle',playerTeam:-1,map:1,leftFaction:'US',rightFaction:'US',seed:1290+team},{legacyFactions:kind==='bradley'});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.playerId=null;g.state.nextVehicle=[Infinity,Infinity];const key=kind==='tank'?'AbramsRemote':'BradleyHMG',range=W[key].range,dir=team===0?1:-1,x=2000,z=600;let v;
    if(kind==='tank'){v=g.spawnUnit(team,{kind:'tank',x,z});v.deploymentComplete=true;}else{g.state.support.points[team]=160;g.requestSupport(team,'armor',{x:2340,z});v=g.supports.find(s=>s.kind==='armor');Object.assign(v,{x,z,phase:'holding',stopRemaining:100,centerX:x});}
    const enemy=g.spawnUnit(1-team,{x:x+dir*(range+80),z});enemy.invulnerable=true;for(const mount of [v.cannon,v.coax,v.remote,v.machineGun])if(mount)mount.cooldown=0;const update=()=>kind==='tank'?updateTank(g,v,.01):updateTacticalSupport(g,.01),count=()=>g.events.filter(e=>e.type==='shot'&&e.weapon===key).length;g.events=[];update();const noFarShot=count()===0,mainStillFires=g.events.some(e=>e.type==='shot'&&e.weapon===(kind==='tank'?'AbramsCannon':'BradleyCannon')),coaxStillFires=kind!=='tank'||g.events.some(e=>e.type==='shot'&&e.weapon==='AbramsCoax');enemy.x=x+dir*(range-180);const mount=kind==='tank'?v.remote:v.machineGun;mount.cooldown=0;update();const nearShot=count()===1,p=g.bullets.find(b=>b.weapon===key),projectileRange=p?.range;g.bullets=p?[p]:[];g.units=[];g.supports=[];if(p)g.updateBullets((range+10)/p.speed);const expired=g.bullets.length===0,travelled=p?Math.hypot(p.x-p.originX,p.z-p.originZ):null;cases.push({team,kind,range,noFarShot,mainStillFires,coaxStillFires,nearShot,projectileRange,travelled,expired,ok:noFarShot&&mainStillFires&&coaxStillFires&&nearShot&&projectileRange===range&&expired&&Math.abs(travelled-range)<1e-5});
   }
   const gains={tankRemote:A.AbramsRemote.gain,bradleyRemote:A.BradleyHMG.gain,tankCannon:A.AbramsCannon.gain,bradleyCannon:A.BradleyCannon.gain,coax:A.AbramsCoax.gain},ranges={tankRemote:W.AbramsRemote.range,bradleyRemote:W.BradleyHMG.range,tankCannon:W.AbramsCannon.range,bradleyCannon:W.BradleyCannon.range,coax:W.AbramsCoax.range},timing={tankMain:W.AbramsCannon.rate,bradleyMain:W.BradleyCannon.rate,tankRemote:W.AbramsRemote.rate,bradleyRemote:W.BradleyHMG.rate};const valuesOK=gains.tankRemote===.62475&&gains.bradleyRemote===.994914375&&gains.tankCannon===3.8025&&gains.bradleyCannon===4.8608625&&gains.coax===1.816875&&ranges.tankRemote===1120&&ranges.bradleyRemote===1000&&ranges.tankCannon===1800&&ranges.bradleyCannon===1500&&ranges.coax===1350&&timing.tankMain===1/3&&timing.bradleyMain===2&&timing.tankRemote===12&&timing.bradleyRemote===15;return {cases,gains,ranges,timing,valuesOK,ok:valuesOK&&cases.every(c=>c.ok)};
  })()`,true);
  const coax130=await window.webContents.executeJavaScript(`(async()=>{const {drawProjectile}=await import('./vehicle-art.js'),{WEAPONS:W}=await import('./arsenal.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,seed:1300});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.events=[];g.random=()=>.5;const tank=g.spawnUnit(0,{kind:'tank',x:1100,z:650}),enemy=g.spawnUnit(1,{x:2400,z:650});enemy.hp=enemy.maxHp=10000;g.fire(tank.coax,enemy);const p=g.bullets[0];for(let i=0;i<18;i++)g.updateBullets(1/60);g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.9;__renderer.camera.x=1700;__renderer.camera.z=650;__renderer.draw(.016);const c={save(){},restore(){}},r={ctx:c,project:__renderer.project.bind(__renderer),line(){},rect(){}},shape=drawProjectile(r,p),originSafe=shape.trailWorld.every(v=>Math.hypot(v.x-p.originX,v.z-p.originZ)<=p.distance+1e-6);return {shape,history:p.trail.length,damage:p.damage,range:p.range,speed:p.speed,originSafe,ok:shape.kind==='coax'&&shape.length===110&&shape.glowWidth===5&&shape.bodyWidth===2&&shape.trailLength===220&&shape.trailSegments>0&&p.trail.length===14&&p.damage===38&&p.range===1350&&p.speed===3000&&originSafe&&W.AbramsCoax.damage.join(',')==='30,45'};})()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'coax-long-trail.png'),(await window.webContents.capturePage()).toPNG());await window.webContents.executeJavaScript('__renderer.game=__game;true');
  const readyNotices130=await window.webContents.executeJavaScript(`(async()=>{const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),g=__game,tracker=__supportNotices,team=g.player?.team??Number(g.config.playerTeam),keys=['missile','armor','tank','a10'];g.state.paused=true;g.state.winner=null;tracker.reset();for(const key of keys){g.state.support.readyAt[team][key]=0;g.state.support.readyAt[1-team][key]=g.time+.1;}await frames();const initial=document.querySelectorAll('#support-ready-notices article').length===0;g.state.time+=.2;await frames();const enemySilent=document.querySelectorAll('#support-ready-notices article').length===0,base=g.time;for(let i=0;i<keys.length;i++)g.state.support.readyAt[team][keys[i]]=base+.25+i*.01;await frames();const waiting=document.querySelectorAll('#support-ready-notices article').length===0;g.state.time=base+.5;await frames();const visible=tracker.visible.map(v=>v.kind),pending=tracker.pending.map(v=>v.kind),list=document.querySelector('#support-ready-notices'),rect=list.getBoundingClientRect(),onlyOwn=tracker.team===team,allFour=[...visible,...pending].sort().join(',')===keys.slice().sort().join(','),popup=!list.hidden&&visible.length===3&&pending.length===1&&list.textContent.includes('冷却完成'),upperLeft=rect.left>=0&&rect.left<innerWidth*.4&&rect.top>=0&&rect.top<innerHeight*.4,serial=tracker.serial;await frames();const once=tracker.serial===serial;return {initial,enemySilent,waiting,visible,pending,onlyOwn,allFour,popup,upperLeft,once,serial,ok:initial&&enemySilent&&waiting&&onlyOwn&&allFour&&popup&&upperLeft&&once};})()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),220))');
  fs.writeFileSync(path.join(testOutput,'support-cooldown-ready.png'),(await window.webContents.capturePage()).toPNG());
  const noticesReset130=await window.webContents.executeJavaScript(`(async()=>{document.querySelector('#again').click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const cleared=__supportNotices.visible.length===0&&__supportNotices.pending.length===0&&document.querySelector('#support-ready-notices').hidden;return {cleared,ok:cleared};})()`,true);
  const missileCoax130={missile:{...missile113,impact:missileImpact130,late:missileLate130,ok:artillery113.ok},coax:coax130,notices:readyNotices130,reset:noticesReset130,ok:artillery113.ok&&coax130.ok&&readyNotices130.ok&&noticesReset130.ok};
  const volumeWeapons126={ui:volumeUI126,compact:compactAudio126,reload:volumeReload126,weapons:weaponSamples126,ok:volumeUI126.ok&&compactAudio126.ok&&volumeReload126.ok&&weaponSamples126.ok};
  const impactMix131=await window.webContents.executeJavaScript(`(async()=>{
   await __audio.ready;const context=new AudioContext();await context.resume();const probe=new __audio.constructor();probe.context=context;probe.buffers=__audio.buffers;probe.output=context.createGain();probe.output.gain.value=.04;probe.output.connect(context.destination);const nodes=[],createGain=context.createGain.bind(context);context.createGain=()=>{const node=createGain();nodes.push(node);return node;};
   const listener={x:900,z:570},events=[{type:'explosion',weapon:'AbramsCannon'},{type:'explosion',weapon:'BradleyCannon'},{type:'explosion',kind:'missile'},{type:'explosion',kind:'missile',weapon:'BradleyMissile'},{type:'explosion',kind:'nuke'},{type:'explosion',kind:'a10',weapon:'A10_Rocket'},{type:'explosion',kind:'grenade'},{type:'shot',weapon:'AbramsCannon'},{type:'shot',weapon:'BradleyCannon'},{type:'shot',weapon:'A10_GAU8'},{type:'shot',weapon:'A10_Rocket'},{type:'explosion',kind:'incendiary'}],played=[];
   for(const event of events)played.push(...await probe.handle([{...event,...listener}],listener));const gains=nodes.map(n=>n.gain.value),expected=[3.5,3.5,28,7,7,1,1,3.8025,4.8608625,2.1375,3.6,4],running=context.state==='running';await context.close();return {events,played,gains,expected,running,ok:running&&played.length===expected.length&&played.every(Boolean)&&gains.length===expected.length&&gains.every((v,i)=>Math.abs(v-expected[i])<1e-6)};
  })()`);
  const tracerImpact131={coax:coax130,tankCard:tankCard131,audio:impactMix131,ok:coax130.ok&&tankCard131.ok&&impactMix131.ok};
  const cannon132=await window.webContents.executeJavaScript(`(async()=>{
   const {drawProjectile}=await import('./vehicle-art.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,seed:1320});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;const tank=g.spawnUnit(0,{kind:'tank',x:1100,z:650}),enemy=g.spawnUnit(1,{x:2600,z:650});enemy.hp=enemy.maxHp=10000;g.fire(tank.cannon,enemy);const p=g.bullets[0];for(let i=0;i<18;i++)g.updateBullets(1/60);g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.9;__renderer.camera.x=1800;__renderer.camera.z=650;__renderer.draw(.016);const r={ctx:{save(){},restore(){}},project:__renderer.project.bind(__renderer),line(){},rect(){}},shape=drawProjectile(r,p),originSafe=shape.trailWorld.every(v=>Math.hypot(v.x-p.originX,v.z-p.originZ)<=p.distance+1e-6);return {shape,history:p.trail.length,speed:p.speed,damage:p.damage,radius:p.blastRadius,originSafe,ok:shape.kind==='abramsCannon'&&shape.length===110&&shape.glowWidth===12&&shape.bodyWidth===6&&shape.coreWidth===4&&shape.trailLength===260&&shape.trailSegments>0&&p.trail.length===14&&p.speed===3375&&p.damage===860&&p.blastRadius===260&&originSafe};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'tank-fast-shell-trail.png'),(await window.webContents.capturePage()).toPNG());
  const retreat132=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js');window.__retreat132=[];const cases=[];
   for(const team of [0,1]){const dir=team===0?1:-1,g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1321+team},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.state.nextVehicle=[Infinity,Infinity];const hero=g.spawnUnit(team,{x:team?4180:500,z:700,weapon:'AK'}),enemy=g.spawnUnit(1-team,{x:2340+dir*1000,z:700,weapon:'AK'});for(const u of g.units)Object.assign(u,{hp:100000,maxHp:100000,shield:false,cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});g.state.support.points[team]=160;g.requestSupport(team,'armor',{x:2340,z:700});const car=g.supports[0];car.cannon.cooldown=car.machineGun.cooldown=Infinity;const step=()=>{g.state.time+=1/60;updateTacticalSupport(g,1/60);};for(let i=0;i<2000&&car.phase==='advancing';i++)step();const arrival={x:car.x,phase:car.phase,remaining:car.stopRemaining};for(let i=0;i<180;i++)step();const stillHolding=car.phase==='holding'&&(car.missileShots??0)===0;for(let i=0;i<400&&car.phase==='holding';i++)step();const turnX=car.x;for(let i=0;i<50;i++)step();const flights=g.supportMissiles.map(p=>({id:p.id,team:p.team,age:p.age,flightSeconds:p.flightSeconds,originX:p.originX,originH:p.originH,targetX:p.targetX,visible:p.visible,damage:p.damage,radius:p.radius,speed:p.speed})),launches=g.events.filter(e=>e.type==='missileLaunch'&&e.kind==='bradleyMissile'),gap=launches[1]?.launchedAt-launches[0]?.launchedAt,salvo=car.missileShots===2&&flights.length===2&&launches.length===2&&Math.abs(gap-.65)<1e-6&&flights.every(p=>p.visible&&(p.targetX-p.originX)*dir>0&&p.damage===600&&p.radius===150&&p.speed===900)&&Math.abs(flights[1].originX-flights[0].originX)>80,moving=car.phase==='reversing'&&car.movementDirection===-dir&&(car.x-turnX)*-dir>0;g.state.paused=true;window.__retreat132.push({g,car,enemy,hero});cases.push({team,arrival,stillHolding,flights,launches,gap,salvo,moving,ok:arrival.phase==='holding'&&arrival.remaining>6-1/60-.00001&&arrival.remaining<=6&&stillHolding&&salvo&&moving});}return {cases,ok:cases.every(c=>c.ok)};
  })()`,true);
  for(const team of [0,1]){
   await window.webContents.executeJavaScript(`(()=>{const {g}=__retreat132[${team}];__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.95;__renderer.camera.x=2340;__renderer.camera.z=700;__renderer.draw(.016);return true;})()`);
   await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   fs.writeFileSync(path.join(testOutput,'bradley-retreat-double-'+team+'.png'),(await window.webContents.capturePage()).toPNG());
  }
  const retreatImpact132=await window.webContents.executeJavaScript(`(async()=>{const {updateTacticalSupport}=await import('./tactical-support.js'),cases=[];for(const [team,{g,car,enemy,hero}]of __retreat132.entries()){const before=enemy.hp,friendHP=hero.hp;g.supports=[];g.state.paused=false;for(let i=0;i<300&&g.supportMissiles.length;i++){g.state.time+=1/60;updateTacticalSupport(g,1/60);}const impacts=g.events.filter(e=>e.type==='explosion'&&e.kind==='missile'&&e.projectileId),damage=before-enemy.hp;cases.push({team,impacts:impacts.length,damage,friendSafe:hero.hp===friendHP,cleared:g.supportMissiles.length===0,ok:impacts.length===2&&damage===1200&&hero.hp===friendHP&&g.supportMissiles.length===0});}return {cases,ok:cases.every(c=>c.ok)};})()`,true);
  const missileArmor132=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport,MISSILE_RULES:M}=await import('./tactical-support.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1324},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;const point={x:1950,z:650},human=g.spawnUnit(1,{...point,weapon:'AK'}),tank=g.spawnUnit(1,{...point,kind:'tank'}),friend=g.spawnUnit(0,{x:1950,z:680}),outside=g.spawnUnit(1,{x:2311,z:650});g.state.support.points[1]=160;g.requestSupport(1,'armor',point);const car=g.supports[0];Object.assign(car,{...point,phase:'holding',stopRemaining:100});car.cannon.cooldown=car.machineGun.cooldown=Infinity;for(const u of [...g.units,car]){u.hp=u.maxHp=100000;u.shield=false;u.cooldown=Infinity;u.grenades=0;u.medkits=0;}g.state.support.points[0]=80;g.requestSupport(0,'missile',point);updateTacticalSupport(g,M.WARNING_SECONDS+M.FLIGHT_SECONDS);const damage={human:100000-human.hp,tank:100000-tank.hp,bradley:100000-car.hp},friendSafe=friend.hp===100000,outsideSafe=outside.hp===100000,effect=g.effects.find(e=>e.type==='missileExplosion');if(effect)effect.life=1.2;g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.85;__renderer.camera.x=1950;__renderer.camera.z=650;__renderer.draw(.016);return {damage,friendSafe,outsideSafe,radius:M.BLAST_RADIUS,baseDamage:M.DAMAGE,vehicleMultiplier:M.VEHICLE_DAMAGE_MULTIPLIER,ok:damage.human===1500&&damage.tank===1500&&damage.bradley===1950&&friendSafe&&outsideSafe&&M.BLAST_RADIUS===360&&M.DAMAGE===1500&&M.VEHICLE_DAMAGE_MULTIPLIER===2};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'missile-armored-impact.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__renderer.game=__game;true');
  const cannonRetreat132={cannon:cannon132,retreat:retreat132,retreatImpact:retreatImpact132,missileArmor:missileArmor132,supportCards:supportCards132,audio:impactMix131,ok:cannon132.ok&&retreat132.ok&&retreatImpact132.ok&&missileArmor132.ok&&supportCards132.ok&&impactMix131.ok};
  const missileExhaust133=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js'),{updateMissileSmoke,missileSmokeAlpha}=await import('./missile-smoke.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1330},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;g.spawnUnit(0,{x:1000,z:700,weapon:'AK'});const enemy=g.spawnUnit(1,{x:3000,z:700,weapon:'AK'});enemy.hp=100000;g.state.support.points[0]=80;g.requestSupport(0,'missile',{x:2400,z:700});g.state.time=2.55;updateTacticalSupport(g,2.55);updateMissileSmoke(g,2.55);g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.65;__renderer.camera.x=2100;__renderer.camera.z=600;__renderer.draw(.016);const shape=__renderer.missile(g.supports[0]),trail=g.missileSmoke,alphas=trail.map(missileSmokeAlpha),air={bodyScale:shape.bodyScale,puffs:trail.length,managed:shape.smokeManaged,span:Math.max(...trail.map(p=>p.sampleAge))-Math.min(...trail.map(p=>p.sampleAge)),minAlpha:Math.min(...alphas),maxAlpha:Math.max(...alphas),originSafe:trail.every(p=>p.sampleAge>=2),ok:shape.bodyScale===1.65&&shape.smokeManaged===true&&trail.length>=40&&trail.every(p=>p.sampleAge>=2&&p.baseAlpha>=.168&&p.baseAlpha<=.462)&&Math.max(...alphas)<=.462};window.__denseAir133={g,call:g.supports[0]};return {air,ok:air.ok};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'air-missile-dense-exhaust.png'),(await window.webContents.capturePage()).toPNG());
  const bradleyExhaust133=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js'),{updateMissileSmoke,missileSmokeAlpha}=await import('./missile-smoke.js'),g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1331},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.spawnUnit(0,{x:500,z:700,weapon:'AK'});const enemy=g.spawnUnit(1,{x:3340,z:700,weapon:'AK'});enemy.hp=100000;g.state.support.points[0]=160;g.requestSupport(0,'armor',{x:2340,z:700});const car=g.supports[0];Object.assign(car,{x:2340,z:700,phase:'holding',stopRemaining:0});car.cannon.cooldown=car.machineGun.cooldown=Infinity;g.state.time=.9;updateTacticalSupport(g,.9);updateMissileSmoke(g,.9);g.state.paused=true;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.85;__renderer.camera.x=2540;__renderer.camera.z=700;__renderer.draw(.016);const p=g.supportMissiles[0],shape=__renderer.bradleyMissile(p),trail=g.missileSmoke;window.__denseBradley134={g,car};return {bodyScale:shape.bodyScale,puffs:trail.length,managed:shape.smokeManaged,missiles:g.supportMissiles.length,originSafe:trail.every(p=>p.sampleAge>=0),ok:shape.bodyScale===.8&&shape.smokeManaged===true&&trail.length>=40&&g.supportMissiles.length===2&&trail.every(p=>p.sampleAge>=0&&p.baseAlpha>=.168&&p.baseAlpha<=.462)&&trail.every(p=>missileSmokeAlpha(p)<=.462)};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'bradley-missile-dense-exhaust.png'),(await window.webContents.capturePage()).toPNG());
  const missileShake133=await window.webContents.executeJavaScript(`(async()=>{const {updateTacticalSupport}=await import('./tactical-support.js'),{updateMissileSmoke}=await import('./missile-smoke.js'),{g}=__denseAir133;g.state.paused=false;g.state.time=2.7;updateTacticalSupport(g,.15);updateMissileSmoke(g,.15);const e=g.effects.find(e=>e.type==='cameraShake'),offsets=[];__renderer.game=g;__renderer.camera.x=2400;__renderer.camera.z=700;for(const age of [0,.04,.1,.3,.55]){g.state.time=2.7+age;e.life=Math.max(0,.55-age);__renderer.draw(.016);const p=__renderer.project(2100,650),world=__renderer.screenToWorld(p.x,p.y);offsets.push({age,length:Math.hypot(__renderer.shakeOffset.x,__renderer.shakeOffset.y),aimError:Math.hypot(world.x-2100,world.z-650)});}g.state.paused=true;e.life=.5;__renderer.draw(.016);const paused=Math.hypot(__renderer.shakeOffset.x,__renderer.shakeOffset.y)===0;g.state.paused=false;g.state.time=2.75;e.life=.5;__renderer.draw(.016);return {duration:e.duration,strength:e.strength,maxPixels:e.maxPixels,offsets,paused,ok:e.duration===.55&&e.strength===16&&e.maxPixels===14&&offsets.some(p=>p.length>0)&&offsets.every(p=>p.length<=14+1e-6&&p.aimError<1e-6)&&offsets.at(-1).length===0&&paused};})()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'missile-impact-shake.png'),(await window.webContents.capturePage()).toPNG());
  const smokeResidual134=await window.webContents.executeJavaScript(`(async()=>{const {updateMissileSmoke,missileSmokeAlpha}=await import('./missile-smoke.js'),{updateTacticalSupport}=await import('./tactical-support.js'),cases=[];for(const [kind,scene]of [['air',__denseAir133],['bradley',__denseBradley134]]){const {g}=scene;g.state.paused=false;if(kind==='bradley'){g.supports=[];g.state.time+=1.5;updateTacticalSupport(g,1.5);updateMissileSmoke(g,1.5);}g.supports=[];g.supportMissiles=[];const before=g.missileSmoke.length,p=g.missileSmoke.at(-1),alpha=missileSmokeAlpha(p),life=p.life;updateMissileSmoke(g,.2);const persists=g.missileSmoke.length>0,fade=missileSmokeAlpha(p)<alpha&&p.life<life;g.state.paused=true;const pausedLife=p.life;updateMissileSmoke(g,.3);const pauseFrozen=p.life===pausedLife;g.state.paused=false;g.state.winner=0;const winLife=p.life;updateMissileSmoke(g,.1);const fadesAfterVictory=p.life<winLife;g.state.paused=true;cases.push({kind,before,remaining:g.missileSmoke.length,persists,fade,pauseFrozen,fadesAfterVictory,ok:before>0&&persists&&fade&&pauseFrozen&&fadesAfterVictory});}const g=__denseBradley134.g;__renderer.game=g;__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.85;__renderer.camera.x=2540;__renderer.camera.z=700;__renderer.draw(.016);return {cases,ok:cases.every(c=>c.ok)};})()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'missile-smoke-after-impact.png'),(await window.webContents.capturePage()).toPNG());
  const smokeCleanup134=await window.webContents.executeJavaScript(`(async()=>{const {updateMissileSmoke}=await import('./missile-smoke.js'),cases=[];for(const {g}of [__denseAir133,__denseBradley134]){g.state.paused=false;updateMissileSmoke(g,2);const expired=g.missileSmoke.length===0;g.restart();cases.push({expired,restarted:g.missileSmoke.length===0,ok:expired&&g.missileSmoke.length===0});}return {cases,ok:cases.every(c=>c.ok)};})()`,true);
  const nuclearCore133=await window.webContents.executeJavaScript(`(async()=>{
   const {updateNuclearStrike}=await import('./nuclear-support.js');window.__nuclear133=[];const cases=[];
   for(const team of [0,1]){
    const enemy=1-team,g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'Normal',rightFaction:'Normal',seed:1332+team},{legacyFactions:true});
    g.state.nextVehicle=[Infinity,Infinity];g.state.support.points=[10000,10000];
    g.spawnUnit(team,{kind:'tank',x:team?3500:1100,z:800});g.spawnUnit(enemy,{kind:'tank',x:team?1300:3300,z:800});
    g.requestSupport(team,'armor',{x:2340,z:600});g.requestSupport(enemy,'armor',{x:2340,z:600});g.requestSupport(enemy,'tank',{x:2340,z:900});g.requestSupport(enemy,'a10',{x:2340,z:600});
    const convoy=g.dispatchVehicle(enemy,6),wounded=g.units.find(u=>u.team===enemy&&u.kind==='human'&&u.state!=='ride');
    g.downUnit(wounded,g.units.find(u=>u.team===team));wounded.invulnerable=true;
    const friends=g.units.filter(u=>u.team===team).map(u=>({id:u.id,hp:u.hp})),ownArmor=g.supports.find(u=>u.team===team&&u.kind==='armor'),armorHP=ownArmor.hp;
    const terrain=g.covers.filter(c=>c.terrainSolid).map(c=>[c.id,c.w,c.d,c.h,c.hp]),victims=g.units.filter(u=>u.team===enemy&&u.hp>0);
    g.state.support.points[team]=5000;
    const spent=g.state.support.spent[team],result=g.requestSupport(team,'nuke'),strike=g.state.nuclearStrike,armed=strike?.phase==='armed'&&g.state.winner===null;
    const dist=u=>Math.hypot(u.x-strike.x,u.z-strike.z),farthest=victims.filter(u=>u.kind!=='tank').sort((a,b)=>dist(b)-dist(a)||a.id-b.id)[0];
    const reserves=g.state.reserves[enemy];g.state.time+=10;updateNuclearStrike(g,10);
    const alive=g.units.filter(u=>u.team===enemy&&u.hp>0),survivor=alive[0],event=g.events.find(e=>e.type==='nuclearDetonation');
    const farthestDowned=alive.length===1&&survivor===farthest&&survivor.state==='wounded'&&event?.survivorId===survivor.id;
    const othersKilled=victims.every(u=>u===survivor||u.state==='death'),reinforcementsContinue=g.state.reserves[enemy]===reserves&&g.state.nextVehicle[enemy]===Infinity;
    const friendSafe=friends.every(p=>g.units.find(u=>u.id===p.id)?.hp===p.hp)&&ownArmor.hp===armorHP;
    const cleared=!g.vehicles.some(v=>v.team===enemy)&&!g.supports.some(v=>v.team===enemy)&&!g.state.support.pending.some(v=>v.team===enemy);
    const terrainSafe=JSON.stringify(terrain)===JSON.stringify(g.covers.filter(c=>c.terrainSolid).map(c=>[c.id,c.w,c.d,c.h,c.hp]));
    const effect=g.effects.find(e=>e.type==='nuclearExplosion'),shake=g.effects.find(e=>e.type==='cameraShake'&&e.global);
    if(effect)effect.life=effect.duration-.7;if(shake)shake.life=.85;
    const paid=g.state.support.spent[team]-spent;
    g.state.paused=false;window.__nuclear133.push({g,effect,shake,survivor});
    cases.push({team,victims:victims.length,convoy:!!convoy,enemyAlive:alive.length,survivorId:survivor?.id,farthestDowned,othersKilled,friendSafe,cleared,terrainSafe,reinforcementsContinue,winner:g.state.winner,paid,effect:!!effect,ok:result.ok&&armed&&farthestDowned&&othersKilled&&friendSafe&&cleared&&terrainSafe&&reinforcementsContinue&&g.state.winner===null&&paid===5000&&!!effect});
   }
   return {cases,ok:cases.every(c=>c.ok)};
  })()`,true);
  for(const team of [0,1]){
   await window.webContents.executeJavaScript(`(()=>{const {g}=__nuclear133[${team}];__renderer.game=g;__renderer.syncNuclearZoom();__renderer.camera.follow=__renderer.camera.followPlayer=false;__renderer.camera.zoom=.6;__renderer.camera.x=g.width/2;__renderer.camera.z=g.depth/2;__renderer.draw(.016);return true;})()`);
   await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   fs.writeFileSync(path.join(testOutput,'nuclear-cloud-'+team+'.png'),(await window.webContents.capturePage()).toPNG());
  }
  const nuclearEffects133=await window.webContents.executeJavaScript(`(()=>{
   const {g,shake,survivor}=__nuclear133[0];__renderer.game=g;g.state.paused=false;const offsets=[];
   g.effects=g.effects.filter(e=>e.type!=='cameraShake'||e===shake);
   for(const life of [1.1,.85,.5,.1,0]){shake.life=life;__renderer.draw(.016);offsets.push({life,length:Math.hypot(__renderer.shakeOffset.x,__renderer.shakeOffset.y)});}
   g.state.paused=true;shake.life=.85;__renderer.draw(.016);const paused=Math.hypot(__renderer.shakeOffset.x,__renderer.shakeOffset.y)===0;
   g.state.paused=false;const before=g.time;g.tick(1/60,{});const continued=g.time>before&&g.state.winner===null;
   g.killUnit(survivor);g.checkVictory();const normalVictory=g.state.winner===0,time=g.time;
   for(let i=0;i<1620;i++)g.tick(1/60,{});
   const clockFrozen=g.time===time,expired=!g.effects.some(e=>e.type==='nuclearExplosion');
   return {offsets,paused,continued,normalVictory,clockFrozen,expired,ok:offsets.some(p=>p.length>0)&&offsets.every(p=>p.length<=14+1e-6)&&offsets.at(-1).length===0&&paused&&continued&&normalVictory&&clockFrozen&&expired};
  })()`,true);
  await window.webContents.executeJavaScript(`(async()=>{__renderer.game=__game;document.querySelector('#mode').value='Battle';document.querySelector('#player-team').value='0';document.querySelector('#left-faction').value='Normal';document.querySelector('#right-faction').value='Normal';document.querySelector('#config-form').requestSubmit();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));for(const u of __game.units){u.invulnerable=true;u.grenades=0;u.medkits=0;}__game.state.nextVehicle=[Infinity,Infinity];__game.state.support.points[0]=4999;document.querySelector('#support-open').click();const b=document.querySelector('[data-support=nuke]');window.__nukePoor133={disabled:b.disabled,title:b.closest('article').querySelector('h3').textContent};b.click();__nukePoor133.safe=__game.state.winner===null&&__game.state.support.spent[0]===0;document.querySelector('#close-support').click();__game.state.support.points[0]=5000;__game.state.support.earned[0]=5000;document.querySelector('#support-open').click();return true;})()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'nuclear-support-card.png'),(await window.webContents.capturePage()).toPNG());
  const nuclearArmUI134=await window.webContents.executeJavaScript(`(async()=>{const g=__game,friends=g.units.filter(u=>u.team===0).map(u=>({id:u.id,hp:u.hp})),button=document.querySelector('[data-support=nuke]'),available=!button.disabled;button.click();g.state.paused=true;window.__nuclearLive134={friends,armedAt:g.time,zoom:__renderer.camera.zoom};await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const box=document.querySelector('#nuclear-countdown'),b=box.getBoundingClientRect(),visible=!box.hidden,seconds=document.querySelector('#nuclear-countdown-seconds').textContent,centered=Math.abs(b.x+b.width/2-innerWidth/2)<2&&Math.abs(b.y+b.height/2-innerHeight/2)<2,poor=__nukePoor133;return {poor,available,visible,seconds,centered,paid:g.state.support.spent[0],closed:!document.querySelector('#support-menu').open,noTarget:!__renderer.supportTarget&&document.querySelector('#support-target-banner').hidden,noEarlyBlast:g.state.winner===null&&!g.effects.some(e=>e.type==='nuclearExplosion'),ok:poor.disabled&&poor.safe&&available&&visible&&seconds==='10'&&centered&&g.state.support.spent[0]===5000&&g.state.winner===null&&!g.effects.some(e=>e.type==='nuclearExplosion')&&!document.querySelector('#support-menu').open&&!__renderer.supportTarget};})()`,true);
  fs.writeFileSync(path.join(testOutput,'nuclear-countdown-10.png'),(await window.webContents.capturePage()).toPNG());
  const countdown5UI134=await window.webContents.executeJavaScript(`(async()=>{const g=__game;g.state.paused=false;for(let i=0;i<301;i++)g.tick(1/60,{});g.state.paused=true;const before=g.state.nuclearStrike.remaining;g.step(1,{});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const seconds=document.querySelector('#nuclear-countdown-seconds').textContent;return {seconds,remaining:before,pauseFrozen:g.state.nuclearStrike.remaining===before,alive:g.units.filter(u=>u.team===1&&u.hp>0).length,ok:seconds==='5'&&g.state.nuclearStrike.remaining===before&&g.state.winner===null&&g.units.some(u=>u.team===1&&u.hp>0)};})()`,true);
  fs.writeFileSync(path.join(testOutput,'nuclear-countdown-5.png'),(await window.webContents.capturePage()).toPNG());
  const countdown1UI134=await window.webContents.executeJavaScript(`(async()=>{const g=__game;g.state.paused=false;for(let i=0;i<240;i++)g.tick(1/60,{});g.state.paused=true;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const seconds=document.querySelector('#nuclear-countdown-seconds').textContent,noEarlyBlast=g.state.winner===null&&!g.effects.some(e=>e.type==='nuclearExplosion'),zoomUnchanged=__renderer.camera.zoom===__nuclearLive134.zoom;return {seconds,remaining:g.state.nuclearStrike.remaining,noEarlyBlast,zoomUnchanged,ok:seconds==='1'&&noEarlyBlast&&zoomUnchanged};})()`,true);
  fs.writeFileSync(path.join(testOutput,'nuclear-countdown-1.png'),(await window.webContents.capturePage()).toPNG());
  const nuclearUI133=await window.webContents.executeJavaScript(`(async()=>{
   const g=__game;g.state.paused=false;for(let i=0;i<60;i++)g.tick(1/60,{});g.state.paused=true;
   await new Promise(r=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),130));
   const s=g.state.nuclearStrike,{friends,zoom:preZoom}=__nuclearLive134,flash=document.querySelector('#nuclear-flash'),alpha=Number(getComputedStyle(flash).opacity);
   const countHidden=document.querySelector('#nuclear-countdown').hidden,friendSafe=friends.every(u=>g.units.find(v=>v.id===u.id)?.hp===u.hp),paid=g.state.support.spent[0];
   const alive=g.units.filter(u=>u.team===1&&u.hp>0),oneDowned=alive.length===1&&alive[0].state==='wounded',resultHidden=document.querySelector('#result').hidden;
   const zoom=__renderer.camera.zoom,zoomCorrect=Math.abs(zoom-Math.max(.4,preZoom*Math.exp(-.24)))<1e-9,following=__renderer.camera.followPlayer;
   return {phase:s.phase,elapsed:g.time-s.armedAt,winner:g.state.winner,friendSafe,paid,oneDowned,resultHidden,flashAlpha:alpha,countHidden,preZoom,zoom,zoomCorrect,following,ok:s.phase==='detonated'&&Math.abs(g.time-s.armedAt-10)<.02&&g.state.winner===null&&friendSafe&&paid===5000&&oneDowned&&resultHidden&&!flash.hidden&&alpha>.99&&countHidden&&zoomCorrect&&following};
  })()`,true);
  fs.writeFileSync(path.join(testOutput,'nuclear-flash-white.png'),(await window.webContents.capturePage()).toPNG());
  const fadeUI134=await window.webContents.executeJavaScript(`(async()=>{const g=__game;g.state.paused=false;for(let i=0;i<30;i++)g.tick(1/60,{});g.state.paused=true;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const alpha=Number(getComputedStyle(document.querySelector('#nuclear-flash')).opacity);return {alpha,ok:alpha>0&&alpha<.99};})()`,true);
  fs.writeFileSync(path.join(testOutput,'nuclear-flash-recovering.png'),(await window.webContents.capturePage()).toPNG());
  const restoredUI134=await window.webContents.executeJavaScript(`(async()=>{
   const g=__game;g.state.paused=false;for(let i=0;i<90;i++)g.tick(1/60,{});g.state.paused=true;
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const flash=document.querySelector('#nuclear-flash'),alpha=Number(getComputedStyle(flash).opacity),zoom=__renderer.camera.zoom;
   const zoomCorrect=Math.abs(zoom-Math.max(.4,__nuclearLive134.zoom*Math.exp(-.24)))<1e-9,continued=g.time-g.state.nuclearStrike.detonatedAt>=1.99&&g.state.winner===null;
   return {flashHidden:flash.hidden,alpha,zoom,zoomCorrect,continued,ok:flash.hidden&&alpha===0&&zoomCorrect&&continued};
  })()`,true);
  fs.writeFileSync(path.join(testOutput,'nuclear-two-step-zoom.png'),(await window.webContents.capturePage()).toPNG());
  const restartUI134=await window.webContents.executeJavaScript(`(async()=>{document.querySelector('#again').click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const g=__game,cleared=g.state.nuclearStrike===null&&g.missileSmoke.length===0,countHidden=document.querySelector('#nuclear-countdown').hidden,flashHidden=document.querySelector('#nuclear-flash').hidden,zoom=__renderer.camera.zoom,reset=zoom===__nuclearLive134.zoom&&__renderer.nuclearZoomSource===null;return {cleared,countHidden,flashHidden,zoom,reset,ok:cleared&&countHidden&&flashHidden&&reset};})()`,true);
  const nuclearCountdown134={countdown10:nuclearArmUI134,countdown5:countdown5UI134,countdown1:countdown1UI134,detonation:nuclearUI133,fade:fadeUI134,restored:restoredUI134,smokeResidual:smokeResidual134,smokeCleanup:smokeCleanup134,restart:restartUI134,ok:nuclearArmUI134.ok&&countdown5UI134.ok&&countdown1UI134.ok&&nuclearUI133.ok&&fadeUI134.ok&&restoredUI134.ok&&smokeResidual134.ok&&smokeCleanup134.ok&&restartUI134.ok};
  const missileNuke133={airExhaust:missileExhaust133,bradleyExhaust:bradleyExhaust133,shake:missileShake133,nuclearCore:nuclearCore133,nuclearEffects:nuclearEffects133,nuclearUI:nuclearUI133,audio:impactMix131,ok:missileExhaust133.ok&&bradleyExhaust133.ok&&missileShake133.ok&&nuclearCore133.ok&&nuclearEffects133.ok&&nuclearUI133.ok&&impactMix131.ok};
  const voiceLevels135=await window.webContents.executeJavaScript(`(async()=>{
   const {RADIO_AUDIO,RADIO_GAIN}=await import('./radio.js'),ctx=new AudioContext();await ctx.resume();const a=new __audio.constructor();a.context=ctx;a.output=ctx.createGain();a.output.gain.value=.02;a.output.connect(ctx.destination);a.voiceOutput=ctx.createGain();a.voiceOutput.gain.value=.37;a.voiceOutput.connect(a.output);await a.radio.preload();const target=.09141894374264277,clips=[];
   for(const [kind,profile]of Object.entries(RADIO_AUDIO)){const b=a.radio.buffers.get(kind),channels=b.numberOfChannels,frames=Math.round(b.sampleRate*.05),length=Math.min(b.length,kind==='nuclearWarning'?Math.round(b.sampleRate*10):b.length),levels=[];let peak=0;for(let start=0;start<length;start+=frames){let energy=0,n=0;for(let c=0;c<channels;c++){const data=b.getChannelData(c);for(let i=start;i<Math.min(length,start+frames);i++){energy+=data[i]*data[i];peak=Math.max(peak,Math.abs(data[i]));n++;}}levels.push({rms:Math.sqrt(energy/n),energy,n});}const gate=Math.max(...levels.map(v=>v.rms))*Math.pow(10,-30/20),active=levels.filter(v=>v.rms>=gate),rms=Math.sqrt(active.reduce((n,v)=>n+v.energy,0)/active.reduce((n,v)=>n+v.n,0)),normalized=rms*profile.normalizationGain;clips.push({kind,duration:b.duration,rms,normalized,peak,normalizedPeak:peak*profile.normalizationGain,normalization:profile.normalizationGain,effectiveGain:profile.gain*profile.normalizationGain,ok:Number.isFinite(normalized)&&Math.abs(normalized-target)/target<.03&&peak*profile.normalizationGain<=.9&&profile.gain===RADIO_GAIN});}
   const g={config:{playerTeam:0},player:null,state:{paused:false,winner:null,nuclearStrike:null},supports:[],units:[]},nodes=[];for(const kind of ['armor','tank','a10','missile','incendiary']){a.radio.reset({detach:true});a.radio.sync(g);const accepted=await a.handle([{type:'supportArrived',kind,team:0,supportId:'level-'+kind}]);await a.radio.current?.promise;const gain=a.radio.current?.gain?.gain.value,expected=RADIO_GAIN*RADIO_AUDIO[kind].normalizationGain;nodes.push({kind,accepted:accepted[0],gain,expected,ok:accepted[0]===true&&Math.abs(gain-expected)<1e-5});}a.radio.reset({detach:true});a.warning.reset({detach:true});await ctx.close();return {clips,nodes,target,ok:clips.length===6&&clips.every(c=>c.ok)&&nodes.every(c=>c.ok)};
  })()`,true);
  const nuclearWarning135=await window.webContents.executeJavaScript(`(async()=>{
   const {RADIO_AUDIO}=await import('./radio.js'),ctx=new AudioContext();await ctx.resume();const a=new __audio.constructor();a.context=ctx;a.output=ctx.createGain();a.output.gain.value=.02;a.output.connect(ctx.destination);a.voiceOutput=ctx.createGain();a.voiceOutput.gain.value=.37;a.voiceOutput.connect(a.output);await a.radio.preload();const g={config:{playerTeam:0},player:null,state:{paused:false,winner:null,nuclearStrike:null},supports:[],units:[]};await a.updateVoices(g,1);await a.handle([{type:'supportArrived',kind:'armor',team:0,supportId:'before-warning'}]);await a.radio.current?.promise;const ordinaryPlaying=!!a.radio.current?.started;g.state.nuclearStrike={id:1355,team:1,phase:'armed',remaining:10,armedAt:0,deadline:10};await a.updateVoices(g,1);await a.warning.current?.promise;const start={...a.warning.state},gain=a.warning.current?.gain?.gain.value,expected=RADIO_AUDIO.nuclearWarning.gain*RADIO_AUDIO.nuclearWarning.normalizationGain,priority=ordinaryPlaying&&!a.radio.current&&start.playing&&Math.abs(gain-expected)<1e-5,source=a.warning.current?.source,correctBuffer=source?.buffer===a.radio.buffers.get('nuclearWarning');g.state.nuclearStrike.remaining=6;await a.updateVoices(g,1);const sought=a.warning.played.at(-1).offset===4;g.state.paused=true;await a.updateVoices(g,1);const paused=!a.warning.state.playing&&a.warning.state.paused;g.state.paused=false;await a.updateVoices(g,2);const resumed=a.warning.state.playing&&a.warning.played.at(-1).offset===4&&a.warning.state.rate===2;a.setVoiceVolume(0);const zeroStops=!a.warning.state.playing&&a.voiceOutput.gain.value===0;a.setVoiceVolume(.37);await a.updateVoices(g,1);const volumeRestored=a.warning.state.playing&&Math.abs(a.voiceOutput.gain.value-.37)<1e-6;a.enabled=false;const muteStops=!a.warning.state.playing;a.enabled=true;await a.updateVoices(g,1);g.state.nuclearStrike.remaining=0;g.state.nuclearStrike.phase='detonated';g.state.winner=0;await a.updateVoices(g,1);const endsAtBlast=!a.warning.state.playing&&a.warning.current===null;const next={config:{playerTeam:0},player:null,state:{paused:false,winner:null,nuclearStrike:{id:1356,team:0,phase:'armed',remaining:9,armedAt:0,deadline:10}},supports:[],units:[]};await a.updateVoices(next,1);next.state.nuclearStrike.phase='cancelled';await a.updateVoices(next,1);const cancelled=a.warning.current===null;a.warning.reset({detach:true});a.radio.reset({detach:true});await ctx.close();return {start,gain,expected,correctBuffer,priority,sought,paused,resumed,zeroStops,volumeRestored,muteStops,endsAtBlast,cancelled,ok:start.playing&&correctBuffer&&priority&&sought&&paused&&resumed&&zeroStops&&volumeRestored&&muteStops&&endsAtBlast&&cancelled};
  })()`,true);
  const nuclearLongSetup135=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',playerTeam:0,leftFaction:'Normal',rightFaction:'Normal',seed:1350},{legacyFactions:true});
   g.state.nextVehicle=[Infinity,Infinity];for(const u of g.units){u.invulnerable=true;u.cooldown=Infinity;u.grenades=0;u.medkits=0;}
   __renderer.game=g;__renderer.syncNuclearZoom();
   Object.assign(__renderer.camera,{zoom:.74,x:g.width/2,z:g.depth/2,follow:false,followPlayer:false});
   g.state.support.points[0]=5000;const terrain=JSON.stringify(g.covers.map(c=>[c.id,c.x,c.z,c.w,c.d,c.h,c.hp]));
   g.requestSupport(0,'nuke');for(let i=0;i<600;i++)g.tick(1/60,{});
   const effect=g.effects.find(e=>e.type==='nuclearExplosion');window.__longNuclear135={g,effect,terrain};g.state.paused=true;__renderer.draw(.016);
   return {duration:effect?.duration,craters:g.nuclearCraters.length,winner:g.state.winner,ok:effect?.duration===26&&g.nuclearCraters.length===1&&g.state.winner===null};
  })()`,true);
  const nuclearStages135=[];
  for(const [age,steps]of [[2,120],[10,480],[18,480],[27,540]]){
   const phase=await window.webContents.executeJavaScript(`(async()=>{const {nuclearVisualPhase}=await import('./nuclear-art.js'),{g,effect,terrain}=__longNuclear135;g.state.paused=false;for(let i=0;i<${steps};i++)g.tick(1/60,{});g.state.paused=true;__renderer.game=g;__renderer.draw(.016);const phase=nuclearVisualPhase(effect),present=g.effects.includes(effect),crater=__renderer.nuclearCraters()[0],fixed=JSON.stringify(g.covers.map(c=>[c.id,c.x,c.z,c.w,c.d,c.h,c.hp]))===terrain;return {age:${age},present,phase,craters:g.nuclearCraters.length,crater,fixed,ok:(${age}===2?present&&phase.fire>.99&&phase.cloud>.99:${age}===10?present&&phase.fire>0&&phase.cloud>.99:${age}===18?present&&phase.fire===0&&phase.cloud>.4&&phase.cloud<.6&&phase.dust>0:!present)&&g.nuclearCraters.length===1&&crater.physical===false&&fixed};})()`,true);
   nuclearStages135.push(phase);await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   fs.writeFileSync(path.join(testOutput,'nuclear-afterglow-'+age+'s.png'),(await window.webContents.capturePage()).toPNG());
  }
  const craterReset135=await window.webContents.executeJavaScript(`(()=>{const {g}=__longNuclear135;g.state.paused=false;g.tick(1/60,{});const retained=g.nuclearCraters.length===1;g.restart();const cleared=g.nuclearCraters.length===0;__renderer.game=__game;__renderer.draw(.016);return {retained,cleared,ok:retained&&cleared};})()`);
  const nuclearAudioCrater135={voices:voiceLevels135,warning:nuclearWarning135,setup:nuclearLongSetup135,stages:nuclearStages135,craterReset:craterReset135,ok:voiceLevels135.ok&&nuclearWarning135.ok&&nuclearLongSetup135.ok&&nuclearStages135.every(s=>s.ok)&&craterReset135.ok};
  const nuclearArtwork136={
   warning:missileWarning136,
   launch:{before:missile113.beforeLaunch,atTwo:missile113.launchedAtTwo},
   impact:missileImpact130,
   artStages:nuclearStages135,
   ok:missileWarning136.ok&&supportCards132.warningText&&missile113.ok&&missileImpact130.ok&&nuclearStages135.every(stage=>stage.ok)
  };
  const nuclearAftermath137={
   survivor:nuclearCore133,continued:nuclearEffects133,zoom:nuclearUI133,afterFlash:restoredUI134,reset:restartUI134,visuals:nuclearStages135,
   ok:nuclearCore133.ok&&nuclearEffects133.ok&&nuclearUI133.ok&&restoredUI134.ok&&restartUI134.ok&&nuclearLongSetup135.ok&&nuclearStages135.every(stage=>stage.ok)
  };
  const vehicleAim138=await window.webContents.executeJavaScript(`(async()=>{
   const {drawBradley,drawAbrams}=await import('./vehicle-art.js'),{VEHICLE_TRAVERSE_SPEEDS,slewVehicleAim}=await import('./vehicle-aim.js');
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,leftFaction:'US',rightFaction:'US',seed:1380});g.state.paused=true;__renderer.game=g;
   const tank=g.spawnUnit(0,{kind:'tank',x:1400,z:620});g.state.support.points[1]=160;g.requestSupport(1,'armor',{x:2400,z:650});
   const car=g.supports.at(-1);car.x=2400;car.z=650;
   Object.assign(car.cannon,{x:car.x,z:car.z});
   const phases=[];
   for(const [v,draw]of [[tank,drawAbrams],[car,drawBradley]]){
    const measures=[];
    for(const distance of [20,30,20]){v.trackDistance=distance;const shape=draw(__renderer,v);measures.push([shape.trackStep,shape.upperTrackStep]);}
    const mod=n=>(n+8)%8,first=measures[0],next=measures[1],reverse=measures[2];
    phases.push({kind:v.kind,measures,ok:mod(next[0]-first[0])===7&&mod(next[1]-first[1])===1&&reverse.every((n,i)=>n===first[i])});
   }
   const slew=[],mirrors=[];
   for(const actor of [tank.cannon,tank.coax,tank.remote,car.cannon]){
    const start=actor.aimHeading,dt=1/60,side=actor.facing;
    const aim=slewVehicleAim(actor,{x:actor.x+side*750,z:actor.z+215},dt);
    const degrees=Math.abs(Math.atan2(Math.sin(aim.heading-start),Math.cos(aim.heading-start)))*180/Math.PI;
    const limit=VEHICLE_TRAVERSE_SPEEDS[actor.weapon]*dt;
    slew.push({weapon:actor.weapon,degrees,limit,ok:!aim.aligned&&degrees>0&&Math.abs(degrees-limit)<1e-7});
    const opposite=slewVehicleAim(actor,{x:actor.x-side*750,z:actor.z+215},0);
    const mirrored=opposite.facing===-side&&Math.abs(opposite.dx+aim.dx)<1e-9&&Math.abs(opposite.dz-aim.dz)<1e-9;
    mirrors.push({weapon:actor.weapon,from:side,to:opposite.facing,elevation:opposite.elevationDegrees,mirrored,ok:mirrored&&opposite.fireable});
   }
   __renderer.game=__game;
   return {phases,slew,mirrors,ok:phases.every(p=>p.ok)&&slew.every(p=>p.ok)&&mirrors.every(p=>p.ok)};
  })()`,true);
  const reticle138=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPONS}=await import('./arsenal.js'),r=__renderer,g=new __game.constructor({mode:'Battle',playerTeam:0,seed:1382});
   g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.state.paused=true;
   const p=g.spawnUnit(0,{x:1320,z:680,weapon:'AK'});g.control(p);
   const target={x:2170,z:745};Object.assign(p,{aimX:target.x,aimZ:target.z,facing:1,crouched:false,moving:false});
   r.game=g;r.syncNuclearZoom();Object.assign(r.camera,{x:1650,z:680,zoom:.93,follow:false,followPlayer:false});
   r.aimControlsBlocked=false;r.pointer=r.project(target.x,target.z,65);r.draw(.016);
   const standing=r.aimIndicator();p.crouched=true;r.draw(.016);const crouch=r.aimIndicator();
   p.crouched=false;p.moving=false;r.draw(.016);
   const line=standing?.lines[0],length=line&&Math.hypot(line.to.x-line.from.x,line.to.z-line.from.z);
   return {standingGap:standing?.gap,crouchGap:crouch?.gap,line,range:length,ok:standing?.weapon==='AK'&&standing.gap>crouch.gap&&standing.lines.length===1&&Math.abs(length-WEAPONS.AK.range)<1e-7};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'dynamic-reticle-range-guide.png'),(await window.webContents.capturePage()).toPNG());
  const tankGuide138=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPONS}=await import('./arsenal.js'),{updateTank}=await import('./tank-support.js'),{abramsGunPose}=await import('./vehicle-art.js'),r=__renderer,g=r.game;
   const t=g.spawnUnit(0,{kind:'tank',x:1330,z:770});g.control(t);
   const target={x:2300,z:1110};g.state.paused=false;updateTank(g,t,1/60,{aim:target,fire:false});g.state.paused=true;
   r.pointer=r.project(target.x,target.z,65);r.aimControlsBlocked=false;r.draw(.016);
   const guide=r.aimIndicator(),lines=guide?.lines??[],checks=lines.map(line=>{
    const slot=line.weapon==='AbramsCannon'?'cannon':'coax',pose=abramsGunPose(r,t,slot);
    const dx=line.to.x-line.from.x,dz=line.to.z-line.from.z,range=Math.hypot(dx,dz);
    const muzzle=Math.hypot(line.from.x-pose.worldMuzzle.x,line.from.z-pose.worldMuzzle.z)<1e-7;
    const bore=Math.hypot(dx/range-pose.dx,dz/range-pose.dz)<1e-7;
    return {weapon:line.weapon,muzzle,bore,range,slewing:pose.slewing,ok:muzzle&&bore&&pose.slewing&&Math.abs(range-WEAPONS[line.weapon].range)<1e-7};
   });
   const pointerIndependent=guide?.x===r.pointer.x&&guide?.y===r.pointer.y;
   const {x,y}=r.pointer,emptyAim=r.aimWorldAt(x,y),en=Object.assign(g.spawnUnit(1,{x:target.x+90,z:target.z+90}),{hp:400});
   r.boxes.push({x:x-8,y:y-8,w:16,h:16,unit:en});
   const pointerAim=r.aimWorldAt(x,y),hover=r.aimIndicator();
   const noUnitSnap=hover.target===en&&pointerAim.x===emptyAim.x&&pointerAim.z===emptyAim.z&&pointerAim.x!==en.x;
   return {checks,pointerIndependent,noUnitSnap,ok:pointerIndependent&&noUnitSnap&&checks.length===2&&checks.every(c=>c.ok)};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'tank-barrel-range-guide.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__renderer.game=__game;true');
  const aimFeedback138={tracksAndTraverse:vehicleAim138,reticle:reticle138,tankGuide:tankGuide138,missile:{warning:missileWarning136,launch:missile113.launchedAtTwo,impact:missileImpact130,exhaust:missileExhaust133},ok:vehicleAim138.ok&&reticle138.ok&&tankGuide138.ok&&missileWarning136.ok&&missile113.launchedAtTwo&&missileImpact130.ok&&missileExhaust133.ok};
  const fireBloom139=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPON_SPREAD_PROFILES}=await import('./ballistics.js'),g=new __game.constructor({mode:'Battle',playerTeam:0,seed:1391}),r=__renderer;
   g.units=[];g.covers=[];g.vehicles=[];g.state.paused=true;g.random=()=>.999;
   const p=g.spawnUnit(0,{x:1330,z:710,weapon:'M240'});g.control(p);
   const target={x:2210,z:710};Object.assign(p,{aimX:target.x,aimZ:target.z,facing:1,crouched:false,cooldown:0});
   r.game=g;r.syncNuclearZoom();Object.assign(r.camera,{x:1650,z:700,zoom:.96,follow:false,followPlayer:false});
   r.aimControlsBlocked=false;r.draw(.016);r.pointer=r.project(target.x,target.z,65);r.draw(.016);
   const initial=r.aimIndicator(),shots=[];
   for(let i=0;i<30;i++){
    if(i){g.state.time+=p.shotInterval;p.cooldown=0;}
    const before=r.aimIndicator(),fired=g.fire(p,target),bullet=g.bullets.at(-1);
    shots.push({fired,spread:before.spread,angle:Math.abs(Math.atan2(bullet.dz,bullet.dx)),gap:before.gap});
    g.bullets=[];g.effects=[];
   }
   const multiplier=WEAPON_SPREAD_PROFILES.M240.maxMultiplier;
   window.__fireBloom139={g,r,p,pointer:{...r.pointer},multiplier};r.draw(.016);
   const epsilon=1e-7,first=shots[0],mid=shots[5],last=shots.at(-1);
   const monotonic=shots.every((s,i)=>i===0||s.spread+epsilon>=shots[i-1].spread),capped=Math.abs(last.spread/first.spread-multiplier)<epsilon&&Math.abs(last.spread-shots.at(-2).spread)<epsilon;
   const matching=shots.every(s=>s.fired&&Math.abs(s.angle-s.spread*.998)<epsilon);
   return {initial:{gap:initial.gap,spread:initial.spread},first,mid,last,monotonic,capped,matching,ok:mid.spread>first.spread&&last.gap>mid.gap&&mid.gap>first.gap&&monotonic&&capped&&matching};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'sustained-fire-reticle.png'),(await window.webContents.capturePage()).toPNG());
  const recovery139=await window.webContents.executeJavaScript(`(()=>{
   const {g,r,p,pointer,multiplier}=window.__fireBloom139;
   r.game=g;r.pointer=pointer;r.aimControlsBlocked=false;
   const before=g.time,hot=r.aimIndicator();g.step(1,{});
   const pauseFrozen=g.time===before&&r.aimIndicator().spread===hot.spread;
   g.state.time+=p.shotInterval+.38;const partial=r.aimIndicator();
   g.state.time+=2;const cooled=r.aimIndicator();r.draw(.016);
   return {pauseFrozen,hot:hot.spread,partial:partial.spread,cooled:cooled.spread,gap:cooled.gap,ok:pauseFrozen&&hot.gap>partial.gap&&partial.gap>cooled.gap&&Math.abs(cooled.spread-hot.spread/multiplier)<1e-7};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'recovered-fire-reticle.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('__renderer.game=__game;delete window.__fireBloom139;true');
  const sustainedFire139={spread:fireBloom139,recovery:recovery139,mirrors:vehicleAim138.mirrors,sameSideSlew:vehicleAim138.slew,ok:fireBloom139.ok&&recovery139.ok&&vehicleAim138.ok};
  const weaponBalance140=await window.webContents.executeJavaScript(`(async()=>{
   const {WEAPON_SPREAD_PROFILES,weaponSpread}=await import('./ballistics.js'),{WEAPONS}=await import('./arsenal.js'),Game=__game.constructor;
   const g=new Game({mode:'Battle',playerTeam:-1,seed:1400},{legacyFactions:true});g.units=[];g.covers=[];g.vehicles=[];g.random=()=>.999;
   const normal=g.spawnUnit(0,{x:1500,z:700,weapon:'M240'}),fascist=g.spawnUnit(1,{x:2800,z:870,weapon:'M240',faction:'Fascist'});
   const heavy=g.spawnUnit(0,{x:1500,z:870,supportRole:'heavy'}),tank=g.spawnUnit(0,{kind:'tank',x:1400,z:530});
   const infantry=Object.values(WEAPONS).filter(w=>!w.supportOnly&&!w.melee&&w.name!=='PK');
   const magazines=infantry.map(w=>{
    g.equip(normal,w.name);g.equip(fascist,w.name);
    return {weapon:w.name,normal:normal.magSize,fascist:fascist.magSize,ok:normal.ammo===w.mag*2&&normal.magSize===normal.ammo&&fascist.ammo===w.mag*4&&fascist.magSize===fascist.ammo};
   });
   const samples=[];g.equip(normal,'M240');const rifle=g.spawnUnit(0,{x:1500,z:630,weapon:'Uboyneg'});
   for(const [actor,count]of [[normal,25],[rifle,18],[tank.cannon,15]]){
    const profile=WEAPON_SPREAD_PROFILES[actor.weapon],w=WEAPONS[actor.weapon],start=weaponSpread(actor,w,g.time),steps=[];
    for(let i=0;i<count;i++){
     actor.cooldown=0;actor.ammo=Math.max(actor.ammo,1);
     const fired=g.fire(actor,{x:actor.x+700,z:actor.z});if(!fired)break;
     // Compare the sustained fire cap separately from the brief cannon recoil.
     const sample=actor===tank.cannon?{...actor,shotSpread:{...actor.shotSpread,recoilSpread:0}}:actor;
     steps.push(weaponSpread(sample,w,g.time)/start);g.state.time+=actor.shotInterval;g.effects=[];g.bullets=[];
    }
    const growth=steps[0]-1,max=steps.at(-1),ok=steps.length===count&&Math.abs(max-profile.maxMultiplier)<1e-8;
    samples.push({weapon:actor.weapon,max,growth,buildSeconds:profile.buildSeconds,ok});
   }
   const [mg,rifleStats,cannon]=samples;
   const varied=Math.abs(mg.max-2.6)<1e-8&&rifleStats.max<1.5&&cannon.max<rifleStats.max&&mg.buildSeconds<rifleStats.buildSeconds&&rifleStats.buildSeconds<cannon.buildSeconds;
   const heavyMag=heavy.magSize,vehicleMag=tank.cannon.magSize;
   return {magazines,samples,varied,heavyMag,vehicleMag,ok:magazines.every(m=>m.ok)&&samples.every(s=>s.ok)&&varied&&heavyMag===600&&vehicleMag===99999};
  })()`,true);
  const autoSupportMenu140=await window.webContents.executeJavaScript(`(()=>{
   const g=__game;document.querySelector('#again').click();g.state.paused=true;g.state.support.points[0]=5000;
   document.querySelector('#support-open').click();
   const options=[...document.querySelectorAll('.support-card input[data-auto-support]')],kinds=options.map(o=>o.dataset.autoSupport);
   const defaults=options.length===6&&options.every(o=>o.checked);
   const enabled=g.state.support.autoEnabled?.[0]?.missile===true,unspent=g.state.support.spent[0]===0;
   return {kinds,defaults,enabled,unspent,ok:document.querySelector('#support-menu').open&&defaults&&enabled&&unspent&&g.state.paused};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'support-auto-call-menu.png'),(await window.webContents.capturePage()).toPNG());
  const autoSupportCall140=await window.webContents.executeJavaScript(`(async()=>{
   const {updateSupportCommander}=await import('./tactical-support.js'),g=__game;
   for(const option of document.querySelectorAll('.support-card input[data-auto-support]'))if(option.dataset.autoSupport!=='missile'&&option.checked)option.click();
   const onlyMissile=[...document.querySelectorAll('.support-card input[data-auto-support]:checked')].map(o=>o.dataset.autoSupport).join(',')==='missile';
   if(!g.state.support.autoEnabled?.[0]?.missile)return {ok:false};
   g.state.time=8;updateSupportCommander(g);const paused=g.state.support.spent[0]===0;
   document.querySelector('#close-support').click();g.state.paused=false;
   updateSupportCommander(g);const call=g.events.find(e=>e.type==='supportAutoCall'&&e.team===0),paid=g.state.support.spent[0]===80;
   const landed=g.supports.find(s=>s.team===0&&s.kind==='missile'),active=!!landed&&Number.isFinite(landed.x)&&Number.isFinite(landed.z);
   updateSupportCommander(g);const once=g.events.filter(e=>e.type==='supportAutoCall'&&e.team===0).length===1&&g.state.support.spent[0]===80;
   document.querySelector('#support-open').click();document.querySelector('input[data-auto-support=missile]')?.click();
   const off=g.state.support.autoEnabled[0].missile!==true;
   let stored=false;
   const settingsDeadline=performance.now()+850;
   while(!stored&&performance.now()<settingsDeadline){
    stored=(await window.desktop.readSettings()).matchConfig?.automaticSupport?.missile===false;
    if(!stored)await new Promise(resolve=>setTimeout(resolve,20));
   }
   document.querySelector('#close-support').click();g.state.paused=false;g.state.time=60;updateSupportCommander(g);
   const staysOff=g.state.support.spent[0]===80;g.state.paused=true;g.state.support.points[0]=0;
   document.querySelector('#support-open').click();
   for(const option of document.querySelectorAll('input[data-auto-support]'))if(!option.disabled&&!option.checked)option.click();
   document.querySelector('#close-support').click();
   return {paused,paid,active,call,once,off,stored,staysOff,onlyMissile,ok:paused&&paid&&active&&call?.kind==='missile'&&once&&off&&stored&&staysOff&&onlyMissile};
  })()`,true);
  const weaponBalanceSupport140={weapons:weaponBalance140,autoMenu:autoSupportMenu140,autoCall:autoSupportCall140,ok:weaponBalance140.ok&&autoSupportMenu140.ok&&autoSupportCall140.ok&&combat15.ok&&sustainedFire139.ok};
  const fireSelection141=await window.webContents.executeJavaScript(`(async()=>{
   const {INCENDIARY_RULES:R,incendiaryBombCenters}=await import('./incendiary-support.js'),g=__game,r=__renderer;
   document.querySelector('#again').click();g.state.paused=true;g.state.support.points[0]=1000;g.state.nextVehicle=[Infinity,Infinity];
   g.covers=[];g.vehicles=[];g.units=[g.player];g.events=[];
   const hero=g.player;Object.assign(hero,{x:1640,z:800,invulnerable:false,cooldown:Infinity,grenades:0,medkits:0});
   const targets=[{x:1630,z:650},{x:2210,z:960},{x:2790,z:945}];
   const drops=targets.flatMap(target=>incendiaryBombCenters(target));
   const infantry=g.spawnUnit(1,{...drops[0],faction:'Normal',weapon:'AK'}),tank=g.spawnUnit(1,{...drops[2],kind:'tank'});
   const heavy=g.spawnUnit(1,{...drops[4],supportRole:'heavy'});
   for(const u of [infantry,heavy])Object.assign(u,{cooldown:Infinity,grenades:0,medkits:0,action:{type:'hold',targetId:u.id},actionTime:Infinity});
   infantry.hp=infantry.maxHp=2000;
   tank.deploymentComplete=true;tank.cannon.cooldown=tank.coax.cooldown=tank.remote.cooldown=Infinity;
   Object.assign(r.camera,{x:2200,z:885,zoom:.72,follow:false,followPlayer:false});r.draw(.016);
   const open=()=>{document.querySelector('#support-open').click();document.querySelector('#support-cards button[data-support=incendiary]')?.click();};
   const click=(x,z,button=0)=>{const p=r.project(x,z),box=r.canvas.getBoundingClientRect();r.canvas.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button,clientX:box.left+p.x,clientY:box.top+p.y}));};
   open();const firstOpen=r.supportTarget?.kind==='incendiary';click(targets[0].x,targets[0].z);click(targets[0].x+10,targets[0].z);
   const rejected=r.supportTarget?.areas.length===1,free= g.state.support.spent[0]===0&&!g.supports.length;
   click(targets[0].x,targets[0].z,2);const cancelled=!r.supportTarget&&g.state.support.points[0]===1000;
   open();click(targets[0].x,targets[0].z);click(targets[1].x,targets[1].z);
   const third=r.project(targets[2].x,targets[2].z),box=r.canvas.getBoundingClientRect();
   r.canvas.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:box.left+third.x,clientY:box.top+third.y}));
   const two=r.supportTarget?.areas.length===2&&g.state.paused&&g.state.support.spent[0]===0;
   window.__fire141={g,r,R,hero,infantry,tank,heavy,targets,drops,click,initial:[infantry.hp,tank.hp,heavy.hp,hero.hp]};
   return {firstOpen,rejected,free,cancelled,two,ok:firstOpen&&rejected&&free&&cancelled&&two};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'incendiary-three-zones.png'),(await window.webContents.capturePage()).toPNG());
  const fireFlight141=await window.webContents.executeJavaScript(`(()=>{
   const {g,r,R,targets,drops,click}=__fire141;click(targets[2].x,targets[2].z);
   const support=g.supports.find(s=>s.kind==='incendiary');
   const paid=g.state.support.spent[0]===R.COST&&g.state.support.points[0]===1000-R.COST;
   const placed=support?.areas.length===drops.length&&support.areas.every((a,i)=>Math.hypot(a.x-drops[i].x,a.z-drops[i].z)<3);
   const closed=!r.supportTarget&&document.querySelector('#support-target-banner').hidden;
   if(!support)return {paid,placed,closed,ok:false};
   const start=g.time,advanceTo=seconds=>{
    g.state.paused=false;
    for(let remaining=seconds-(g.time-start);remaining>1e-8;remaining-=1/60)g.tick(Math.min(1/60,remaining),{});
    g.state.paused=true;
   };
   advanceTo(support.areas[0].releaseAt+.15);
   const bombs=support.bombs.length,planes=support.planes,visible=planes.some(plane=>plane.visible),unlit=g.incendiaryZones.length===0;
   const flightIds=planes.map(plane=>plane.id),firstRelease=g.events.filter(e=>e.type==='incendiaryRelease');
   const distinct=new Set(flightIds).size===3&&firstRelease.length===1&&firstRelease[0].planeId===flightIds[0]&&support.bombs[0]?.planeId===flightIds[0];
   Object.assign(__fire141,{support,advanceTo,start});r.draw(.016);
   return {paid,placed,closed,age:support.age,bombs,visible,unlit,flightIds,distinct,ok:paid&&placed&&closed&&bombs===1&&visible&&unlit&&distinct};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'incendiary-airdrop.png'),(await window.webContents.capturePage()).toPNG());
  const ignition142=await window.webContents.executeJavaScript(`(async()=>{
   const {g,r,support,hero,infantry,initial,advanceTo}=__fire141,{drawBurningZone}=await import('./incendiary-art.js');
   const impactAt=support.areas[0].impactAt;advanceTo(impactAt-.017);
   const before=support.impacts===0&&infantry.hp===initial[0]&&!g.incendiaryZones.length;
   advanceTo(impactAt+.035);r.draw(.016);
   const zone=g.incendiaryZones[0],burst=zone&&drawBurningZone(r,zone),damage=initial[0]-infantry.hp;
   const age=zone?.age,instant=age>0&&age<.1&&Math.abs(damage-120)<1e-6;
   const friendly=hero.hp===initial[3],single=support.impacts===1&&g.incendiaryZones.length===1;
   const flash=burst?.igniting===true;r.draw(.016);
   const initialWave=burst?.waveRadius,patches=burst?.wavePatches,embers=burst?.impactEmbers;
   const shakes=g.effects.filter(e=>e.type==='cameraShake'&&e.sourceId===zone?.id);
   g.state.paused=false;const {x,y}=r.updateShake(),offset=Math.hypot(x,y);g.state.paused=true;
   const stopped=r.updateShake(),pauseSteady=Math.hypot(stopped.x,stopped.y)===0;
   const shake=shakes.length===1&&shakes[0].duration===.42&&shakes[0].maxPixels===10&&offset>0&&offset<=10&&pauseSteady;
   return {before,age,damage,instant,friendly,single,flash,initialWave,patches,embers,offset,shake,ok:before&&instant&&friendly&&single&&flash&&shake};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'incendiary-ignition-burst.png'),(await window.webContents.capturePage()).toPNG());
  const expandingWave147=await window.webContents.executeJavaScript(`(async()=>{
   const {g,r,support,advanceTo}=__fire141,{drawBurningZone}=await import('./incendiary-art.js');
   const impact=support.areas[0].impactAt,zone=g.incendiaryZones[0];
   advanceTo(impact+.20);r.draw(.016);const expanded=drawBurningZone(r,zone);r.draw(.016);
   return {radius:zone.radius,waveRadius:expanded?.waveRadius,patches:expanded?.wavePatches,embers:expanded?.impactEmbers,ok:zone.radius===297&&expanded?.igniting===true};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'incendiary-expanding-fire-wave.png'),(await window.webContents.capturePage()).toPNG());
  const settledWave147=await window.webContents.executeJavaScript(`(async()=>{
   const {g,r,support,advanceTo}=__fire141,{drawBurningZone}=await import('./incendiary-art.js');
   const impact=support.areas[0].impactAt,zone=g.incendiaryZones[0];advanceTo(impact+.55);r.draw(.016);
   const grounded=drawBurningZone(r,zone),stillBurning=g.incendiaryZones.includes(zone)&&zone.life>15;
   return {stillBurning,waveRadius:grounded?.waveRadius,ok:stillBurning&&grounded?.waveRadius===0&&!grounded.igniting};
  })()`);
  const formation142=await window.webContents.executeJavaScript(`(async()=>{
   const {r,R,support,advanceTo}=__fire141,{drawIncendiaryAirstrike}=await import('./incendiary-art.js');
   advanceTo(Math.max(R.ENTRY_GAP_SECONDS*3,support.areas[0].impactAt+.12));Object.assign(r.camera,{x:support.planes[1].x,z:740,zoom:.48});r.draw(.016);
   const planes=support.planes.filter(p=>p.visible),model=drawIncendiaryAirstrike(r,support);
   const entry=planes.map(p=>p.entryAt),release=planes.map(p=>p.releaseAt),rendered=model.planes;
   const level=planes.every((p,i)=>p.pitch===0&&p.bank===0&&p.h===R.LEVEL_ALTITUDE+i*R.ALTITUDE_STEP);
   const shapes=model.aircraft.every(p=>p.model==='F-4E'&&p.canopies===2&&p.exhausts===2&&p.tailFinCount===1);
   r.draw(.016);
   return {entry,release,rendered,shapes,level,visible:planes.length,ok:planes.length===3&&rendered===3&&shapes&&level&&entry.every((t,i)=>Math.abs(t-i*.8)<1e-8)&&release.every((t,i)=>i===0||t-release[i-1]>=.8-1e-8)};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'phantom-three-aircraft.png'),(await window.webContents.capturePage()).toPNG());
  const fireBurn141=await window.webContents.executeJavaScript(`(()=>{
   const {g,r,R,support,hero,infantry,tank,heavy,initial,advanceTo}=__fire141;
   advanceTo(support.planes.at(-1).exitAt+.02);Object.assign(r.camera,{x:2200,z:885,zoom:.72});
   const zones=g.incendiaryZones.length,departed=!g.supports.includes(support);
   const ground=[infantry,tank,heavy].every((u,i)=>u.hp<initial[i]&&u.burning?.remaining>0),friendly=hero.hp===initial[3]&&!hero.burning;
   const releases=g.events.filter(e=>e.type==='incendiaryRelease'),impacts=g.events.filter(e=>e.type==='explosion'&&e.kind==='incendiary');
   const releaseIds=releases.map(e=>e.planeId),impactIds=impacts.map(e=>e.planeId),ids=support.planes.flatMap(p=>[p.id,p.id]);
   const twoPerPlane=releaseIds.join(',')===ids.join(',')&&impactIds.join(',')===ids.join(',')&&
    releases.every((release,i)=>i%2===0||Math.abs(release.releaseAt-releases[i-1].releaseAt-R.DROP_GAP_SECONDS)<1e-7);
   const hold=g.time,hp=tank.hp;g.tick(.25,{});const frozen=g.time===hold&&tank.hp===hp;
   infantry.z=1320;tank.z=1335;
   g.state.paused=false;g.tick(1/60,{});g.state.paused=true;r.draw(.016);
   return {zones,impacts:support.impacts,departed,ground,friendly,frozen,releaseIds,impactIds,twoPerPlane,ok:zones===ids.length&&support.impacts===ids.length&&departed&&ground&&friendly&&frozen&&twoPerPlane};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'incendiary-ground-and-attached.png'),(await window.webContents.capturePage()).toPNG());
  const fireCarry141=await window.webContents.executeJavaScript(`(()=>{
   const {g,R,support,infantry,tank,drops,advanceTo,start}=__fire141,hp=[infantry.hp,tank.hp];
   g.state.paused=false;for(let i=0;i<60;i++)g.tick(1/60,{});g.state.paused=true;
   const soldier=infantry.hp<hp[0]&&infantry.burning?.remaining>0,armor=tank.hp<hp[1]&&tank.burning?.remaining>0;
   g.state.paused=false;for(let i=0;i<320;i++)g.tick(1/60,{});g.state.paused=true;
   const expired=!infantry.burning&&!tank.burning;
   const first=support.areas[0],last=support.areas.at(-1),oldDuration=11;
   const reentry=Math.max(g.time-start,first.impactAt+oldDuration+.1);advanceTo(reentry);
   const extended=g.incendiaryZones.some(zone=>zone.planeId===first.planeId&&zone.duration===R.GROUND_SECONDS&&zone.age>oldDuration);
   Object.assign(infantry,drops[0]);Object.assign(tank,drops[2]);
   const inZoneHP=[infantry.hp,tank.hp];advanceTo(reentry+1.01);
   const groundDamage=[inZoneHP[0]-infantry.hp,inZoneHP[1]-tank.hp];
   const increased=Math.abs(groundDamage[0]-57)<1e-6&&Math.abs(groundDamage[1]-45)<1e-6;
   advanceTo(last.impactAt+R.GROUND_SECONDS+.02);
   const cleared=g.incendiaryZones.length===0&&R.GROUND_SECONDS===16;
   document.querySelector('#again').click();const reset=g.incendiaryZones.length===0&&g.incendiaryBurning.size===0;
   g.state.paused=true;return {soldier,armor,expired,reset,extended,groundDamage,increased,cleared,ok:soldier&&armor&&expired&&reset&&extended&&increased&&cleared};
  })()`);
  const scoreFeed141=await window.webContents.executeJavaScript(`(async()=>{
   const g=__game,hero=g.player;g.events=[];g.state.support.points[0]=160;
   const {factionSupportDefinition}=await import('./faction-support.js'),{SUPPORTS}=await import('./tactical-support.js');
   const h=g.spawnUnit(1,{supportRole:'heavy',x:2220,z:900}),t=g.spawnUnit(1,{kind:'tank',x:2700,z:800});
   const ownCall=g.requestSupport(0,'missile',{x:2550,z:750}).ok;g.state.support.points[1]=160;
   const enemyCall=g.requestSupport(1,'armor',{x:2100,z:950}).ok,car=g.supports.find(s=>s.kind==='armor'&&s.team===1);
   g.downUnit(h,hero);g.killUnit(h,hero);g.killUnit(car,hero);g.killUnit(t,hero);
   const amounts=g.events.filter(e=>e.type==='supportPoints'&&e.team===0).map(e=>e.amount),total=g.state.support.earned[0];
   g.state.paused=false;
   for(let frame=0;g.events.length&&frame<30;frame++)await new Promise(requestAnimationFrame);
   g.state.paused=true;
   const feed=document.querySelector('#battle-feed'),rect=feed.getBoundingClientRect(),arena=document.querySelector('#arena').getBoundingClientRect();
   const right=rect.right<=arena.right&&arena.right-rect.right<30&&rect.top-arena.top<100;
   const enemyName=factionSupportDefinition(g,1,'armor',SUPPORTS.armor).label;
   const entries=[...feed.children].map(p=>p.textContent),both=entries.includes('本方呼叫空对地导弹')&&entries.includes('敌军呼叫'+enemyName);
   const scoring=entries.some(t=>t.includes('+450'))&&amounts.join(',')==='50,100,100,200'&&total===450;
   return {amounts,total,right,entries,both,scoring,ok:ownCall&&enemyCall&&right&&both&&scoring};
  })()`,true);
  fs.writeFileSync(path.join(testOutput,'battle-feed-top-right.png'),(await window.webContents.capturePage()).toPNG());
  const incendiarySupport141={selection:fireSelection141,flight:fireFlight141,burn:fireBurn141,carry:fireCarry141,feed:scoreFeed141,ok:fireSelection141.ok&&fireFlight141.ok&&fireBurn141.ok&&fireCarry141.ok&&scoreFeed141.ok};
  const phantomIncendiary142={formation:formation142,ignition:ignition142,twoBombsPerPlane:fireBurn141.twoPerPlane,ok:incendiarySupport141.ok&&formation142.ok&&ignition142.ok};
  const routes143=await window.webContents.executeJavaScript(`(async()=>{
   const {A10_RULES:A,aircraftPose,createAirstrike}=await import('./air-support.js');
   const {INCENDIARY_RULES:R,createIncendiarySupport,updateIncendiarySupport}=await import('./incendiary-support.js');
   const world={width:__game.width,depth:__game.depth};
   const routes=[0,1].map(team=>{
    const direction=team===0?1:-1,entryEdge=team===0?0:world.width,exitEdge=world.width-entryEdge;
    const x=team===0?550:world.width-550,z=world.depth/2,a10=createAirstrike(world,team,{x,z},1430+team);
    const f4=createIncendiarySupport(team,{x,z,areas:[{x:x-200,z},{x,z:z+240},{x:x+200,z}]},1432+team,world);
    const mock={id:0,units:[],incendiaryZones:[],emit(){},effect(){}};
    const spans=(pose,entry,exit,margin)=>{
     const samples=Array.from({length:41},(_,i)=>pose(entry+(exit-entry)*i/40));
     const first=pose(entry),last=pose(exit),delta=.00001;
     const entered=(entryEdge-first.x)*direction>=margin-1e-7,exited=(last.x-exitEdge)*direction>=margin-1e-7;
     const hidden=!pose(entry-delta).visible&&!pose(exit+delta).visible;
     const crossed=samples.some(p=>p.visible&&p.x>0&&p.x<world.width)&&samples.slice(1).every((p,i)=>(p.x-samples[i].x)*direction>0);
     return {start:first.x,end:last.x,level:samples.every(p=>p.h===first.h&&p.pitch===0&&p.bank===0),ok:entered&&exited&&hidden&&crossed};
    };
    const strafing=a10.planes.map(p=>spans(t=>aircraftPose(a10,p.index,t),p.entryAt,p.exitAt,A.BOUNDARY_MARGIN));
    const incendiary=f4.planes.map((p,i)=>{
     const pose=t=>{f4.age=t;updateIncendiarySupport(mock,f4,0);return {...f4.planes[i]};};
     return spans(pose,p.entryAt,p.exitAt,R.EDGE_CLEARANCE);
    });
    return {team,strafing,incendiary,ok:strafing.every(p=>p.ok)&&incendiary.every(p=>p.ok&&p.level)};
   });
   return {world,routes,ok:routes.every(route=>route.ok)};
  })()`);
  const continuousAirSupport143={routes:routes143,groundSeconds:16,groundDamage:fireCarry141.groundDamage,ok:routes143.ok&&phantomIncendiary142.ok&&fireCarry141.increased&&fireCarry141.extended&&fireCarry141.cleared};
  const burnEffects144=await window.webContents.executeJavaScript(`(async()=>{
   const {INCENDIARY_RULES:R,updateIncendiaryFire}=await import('./incendiary-support.js');
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,map:1,seed:1440});
   g.units=[];g.covers=[];g.supports=[];g.state.paused=false;
   const x=1300,z=850,casualty=g.spawnUnit(1,{x,z,weapon:'AK'}),tank=g.spawnUnit(1,{x:x+80,z,kind:'tank'});
   g.downUnit(casualty,{team:0});g.events=[];
   g.incendiaryZones=[{x,z,team:0,sourceId:1440,radius:R.RADIUS,age:0,life:R.GROUND_SECONDS}];
   const before=tank.hp,normal=g.moveSpeed(tank),downHP=casualty.hp;
   updateIncendiaryFire(g,.24);
   const noEarly=tank.hp===before&&casualty.hp===downHP;
   updateIncendiaryFire(g,.01);
   const firstTick=[downHP-casualty.hp,before-tank.hp],stillDown=casualty.state==='wounded';
   updateIncendiaryFire(g,.25);
   const killed=casualty.hp===0&&casualty.state==='death'&&g.events.filter(e=>e.type==='death'&&e.unitId===casualty.id).length===1;
   const credited=g.events.some(e=>e.type==='supportPoints'&&e.team===0&&e.reason==='kill'&&e.amount===20);
   const slowed=g.moveSpeed(tank),start=tank.x;g.move(tank,1,0,.1);const travelled=tank.x-start;
   tank.x=x+450;updateIncendiaryFire(g,.25);const attached=g.moveSpeed(tank)===slowed;
   updateIncendiaryFire(g,R.VEHICLE_STICK_SECONDS);const recovered=g.moveSpeed(tank)===normal&&!tank.burning;
   return {noEarly,firstTick,stillDown,killed,credited,normal,slowed,travelled,attached,recovered,ignitionArmor:R.IGNITION_VEHICLE_DAMAGE,ok:noEarly&&stillDown&&killed&&credited&&Math.abs(firstTick[0]-14.25)<1e-6&&firstTick[1]===11.25&&slowed===normal*.75&&Math.abs(travelled-slowed*.1)<1e-7&&attached&&recovered&&R.IGNITION_VEHICLE_DAMAGE===126};
  })()`);
  const incendiaryRadio144=await window.webContents.executeJavaScript(`(async()=>{
   const {RADIO_AUDIO,RADIO_GAIN}=await import('./radio.js'),profile=RADIO_AUDIO.incendiary,src=__audio;
   const a=new src.constructor();a.context=src.context;a.output=src.output;a.voiceOutput=src.voiceOutput;
   const bytes=await fetch(profile.file).then(r=>r.arrayBuffer());
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join('');
   const buffer=await a.radio.buffer('incendiary'),duration=buffer?.duration,channels=buffer?.numberOfChannels;
   const teams=[];
   for(const team of [0,1]){
    const g=new __game.constructor({mode:'Battle',playerTeam:team,map:1,leftFaction:'US',rightFaction:'US',seed:1441+team});g.state.paused=true;g.events=[];g.state.support.points=[1000,1000];
    const target={areas:[{x:1400,z:620},{x:2200,z:780},{x:2700,z:980}]};
    const requests=[0,1].every(t=>g.requestSupport(t,'incendiary',target).ok);
    const calls=g.events.filter(e=>e.type==='supportArrived'&&e.kind==='incendiary');
    a.radio.sync(g);const rejected=await a.handle(calls.filter(e=>e.team!==team)),enemySilent=rejected.length===1&&rejected[0]===false&&!a.radio.current;
    const own=calls.filter(e=>e.team===team),accepted=await a.handle(own);await a.radio.current?.promise;
    const current=a.radio.current,playing=accepted.length===1&&accepted[0]&&current?.started&&current.kind==='incendiary'&&current.team===team;
    const gain=current?.gain?.gain.value,balanced=Math.abs(gain-RADIO_GAIN*profile.normalizationGain)<1e-6;
    const duplicates=await a.handle(own),once=calls.length===2&&new Set(calls.map(e=>e.supportId)).size===2&&duplicates.every(v=>!v);
    teams.push({team,enemySilent,playing,balanced,gain,once,ok:requests&&enemySilent&&playing&&balanced&&once});a.radio.reset({detach:true});
   }
   return {hash,duration,channels,teams,ok:hash==='f79aa6c7ae1d3c7194cb3d0ceb93369ae0c27ac1b380eefe3539485a9f4c7b5b'&&duration>3&&channels===2&&teams.every(t=>t.ok)};
  })()`,true);
  const aircraftEngines144=await window.webContents.executeJavaScript(`(async()=>{
   const {createAirstrike,aircraftPose}=await import('./air-support.js');
   const {createIncendiarySupport,INCENDIARY_RULES:R}=await import('./incendiary-support.js');
   const src=__audio,ctx=new AudioContext();await ctx.resume();
   const a=new src.constructor();a.context=ctx;a.buffers=src.buffers;a.output=ctx.createGain();a.output.gain.value=0;a.output.connect(ctx.destination);
   const gainTargets=new Map(),makeGain=ctx.createGain.bind(ctx);
   ctx.createGain=()=>{
    const node=makeGain(),target=node.gain.setTargetAtTime.bind(node.gain);
    node.gain.setTargetAtTime=(value,at,ramp)=>{gainTargets.set(node,{value,ramp});target(value,at,ramp);};return node;
   };
   const {width,depth}=__game,x=width/2,z=depth/2,g={width,depth,id:0,state:{paused:false,winner:null},supports:[],units:[],incendiaryZones:[],emit(){}};
   const a10=createAirstrike(g,0,{x,z},1443),f4=createIncendiarySupport(0,{x,z,areas:[{x:x-400,z},{x,z},{x:x+400,z}]},1444,g);
   const probes=[];
   for(const s of [a10,f4]){
    g.supports=[s];const plane=s.planes[0],start=plane.entryAt,end=plane.exitAt;s.planes=[plane];
    const sample=async age=>{
     s.age=age;Object.assign(plane,s.kind==='a10'?aircraftPose(s,0):{active:age>=start&&age<end,visible:age>=start&&age<end});
     await a.updateVehicles(g,{x:plane.x,z:plane.z});
     const entry=[...a.tracksVoices.values()].find(e=>e.vehicle===plane);
     const gain=gainTargets.get(entry?.gain),value=gain?.value;
     return {value,ramp:gain?.ramp,loop:entry?.source?.loop,rate:entry?.source?.playbackRate.value,power:plane.enginePower,active:a.tracksVoices.size};
    };
    const entry=await sample(start),rise=await sample(start+.4),body=await sample((start+end)/2),fade=await sample(end-.4),tail=await sample(end-.02);
    const looping=[entry,rise,body,fade,tail].every(p=>p.loop&&p.ramp===.045);
    const shaped=entry.value===0&&rise.value>0&&rise.value<body.value&&fade.value>tail.value&&fade.value<body.value&&tail.value<.005;
    const rate=s.kind==='a10'?1:1.16,distinct=Math.abs(body.rate-rate)<1e-6;
    const doubled=Math.abs(body.value-2.08*body.power)<1e-6;
    await sample(end+.001);
    const deadline=performance.now()+1000;
    while((a.tracksVoices.size||a.active)&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,20));
    const exited=a.tracksVoices.size===0&&a.active===0;
    await sample(start+.6);g.state.paused=true;await a.updateVehicles(g);const paused=a.tracksVoices.size===0&&a.active===0;g.state.paused=false;
    probes.push({kind:s.kind,entry,rise,body,fade,tail,looping,shaped,distinct,doubled,exited,paused,ok:looping&&shaped&&distinct&&doubled&&exited&&paused});
   }
   a.stopVehicleLoops();await ctx.close();return {probes,altitudes:f4.areas.map(area=>area.releaseHeight),speed:R.PASS_SPEED,ok:probes.every(p=>p.ok)&&R.LEVEL_ALTITUDE===425&&R.PASS_SPEED===1796.875};
  })()`,true);
  const incendiaryAudio144={burn:burnEffects144,radio:incendiaryRadio144,engines:aircraftEngines144,ok:burnEffects144.ok&&incendiaryRadio144.ok&&aircraftEngines144.ok};
  const wz10Rotor247=await window.webContents.executeJavaScript(`(async()=>{
   const {TRACKS_AUDIO}=await import('./audio.js'),{createWz10Support,wz10Pose}=await import('./wz10-support.js');
   const ctx=new AudioContext();await ctx.resume();
   const a=new __audio.constructor();a.context=ctx;a.output=ctx.createGain();a.output.gain.value=0;a.output.connect(ctx.destination);
   const targets=new Map(),createGain=ctx.createGain.bind(ctx);
   ctx.createGain=()=>{
    const node=createGain(),set=node.gain.setTargetAtTime.bind(node.gain);
    node.gain.setTargetAtTime=(value,at,ramp)=>{targets.set(node,value);set(value,at,ramp);};return node;
   };
   const g=new __game.constructor({mode:'Battle',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:247});
   g.state.paused=false;g.state.winner=null;
   const mission=createWz10Support(g,0,{x:g.width/2,z:g.depth/2},2471,'Pacific');
   g.supports=[mission];g.units=[];
   try{
    const settings=TRACKS_AUDIO.WZ10,rotor=await a.buffer(settings.sample);
    const decoded=rotor?.duration>2&&rotor?.numberOfChannels===1&&settings.sample!=='A10_Engine';
    const at=async(age,offset=0)=>{
     mission.age=age;
     for(const [i,plane] of mission.planes.entries())Object.assign(plane,wz10Pose(mission,age,i));
     const lead=mission.planes[0];
     await a.updateVehicles(g,{x:lead.x+offset,z:lead.z});
     return mission.planes.map(plane=>{
      const voice=a.tracksVoices.get('WZ10:'+plane.id);
      return {gain:targets.get(voice?.gain),loop:voice?.source.loop===true,rotor:voice?.source.buffer===rotor};
     });
    };
    const entry=await at(0),rise=await at(.6),body=await at(mission.fireStart+2),distant=await at(mission.fireStart+2,5000);
    const fade=await at(mission.exitAt-.7),tail=await at(mission.exitAt-.02);
    const shaped=mission.planes.length===2&&body.every((voice,i)=>entry[i].gain===0&&rise[i].gain>0&&
     body[i].gain>rise[i].gain&&body[i].gain>.65&&distant[i].gain<body[i].gain*.2&&fade[i].gain>tail[i].gain&&tail[i].gain<.015);
    const distinct=[entry,rise,body,fade,tail].every(row=>row.every(v=>v.loop&&v.rotor));
    await at(mission.exitAt+.001);
    const deadline=performance.now()+1200;
    while(a.tracksVoices.size&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,20));
    const ended=a.tracksVoices.size===0&&a.active===0;
    await at(mission.fireStart+2);g.state.paused=true;await a.updateVehicles(g);
    const paused=a.tracksVoices.size===0&&a.active===0;
    return {decoded,entry,rise,body,distant,fade,tail,shaped,distinct,ended,paused,profileGain:settings.gain,ok:decoded&&shaped&&distinct&&ended&&paused};
   }finally{a.stopVehicleLoops();await ctx.close();}
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  const radioMix145=await window.webContents.executeJavaScript(`(async()=>{
   const {RADIO_GAIN,RADIO_AUDIO}=await import('./radio.js'),before=3.15,manifest=await fetch('./assets/radio/manifest.json').then(r=>r.json());
   const ordinary=Object.entries(RADIO_AUDIO).map(([kind,profile])=>{
    const asset=manifest.files.find(f=>f.id===profile.id),ratio=profile.gain*profile.normalizationGain/(before*profile.normalizationGain);
    return {kind,ratio,matched:Math.abs(asset?.effectiveGain-profile.gain*profile.normalizationGain)<1e-8};
   });
   return {before,after:RADIO_GAIN,ordinary,ok:RADIO_GAIN===2*before&&ordinary.length===6&&ordinary.every(p=>p.ratio===2&&p.matched)};
  })()`);
  const trails145=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const {A10_RULES:A}=await import('./air-support.js');
   const r=__renderer,original=r.game,camera={...r.camera},cases=[];
   for(const kind of ['a10','incendiary']){
    const g=new __game.constructor({mode:'Battle',playerTeam:-1,map:1,seed:1451});
    g.covers=[];g.units=[];g.supports=[];g.vehicles=[];g.supplyStations=[];g.state.paused=false;g.state.support.points=[1000,1000];
    const z=800,x=2320,areas=[{x:1500,z:z-130},{x:2150,z:z+80},{x:2830,z:z+140}];
    const requested=g.requestSupport(0,kind,kind==='a10'?{x,z}:{areas}).ok,s=g.supports[0];
    const advance=to=>{
     while(g.time<to-1e-8){const dt=Math.min(1/60,to-g.time);g.state.time+=dt;updateTacticalSupport(g,dt);}
    };
    r.game=g;Object.assign(r.camera,{x:2050,z:840,zoom:.47,follow:false,followPlayer:false});
    advance(kind==='a10'?3.65:3.3);r.draw(.016);
    const paths=r.aircraftTrails().paths.filter(p=>p.kind===kind);
    const attached=paths.filter(p=>p.attached&&p.segments>0),expected=(kind==='a10'?A.PLANES:3)*2;
    const behind=attached.every(p=>p.tail.x<p.head.x&&p.opacity>0);
    const matching=attached.every(p=>s.planes.some(plane=>plane.id===p.planeId));
    const shaped=kind==='a10'?attached.some(p=>Math.abs(p.head.h-p.tail.h)>25):attached.every(p=>Math.abs(p.head.h-p.tail.h)<16);
    const drawn=attached.filter(p=>p.drawnSegments>0).length;
    const repeat=JSON.stringify(paths)===JSON.stringify(r.aircraftTrails().paths.filter(p=>p.kind===kind));
    const exit=Math.max(...s.planes.map(p=>p.exitAt));advance(exit-.04);r.aircraftTrails();
    advance(exit+.12);
    const detached=r.aircraftTrails().paths.filter(p=>p.kind===kind&&!p.attached&&p.segments>0);
    advance(exit+1.5);const faded=r.aircraftTrails().paths.length===0;
    cases.push({kind,requested,flightPaths:paths.length,attached:attached.length,drawn,behind,matching,shaped,repeat,detached:detached.length,faded,ok:requested&&attached.length===expected&&drawn>0&&behind&&matching&&shaped&&repeat&&detached.length>0&&faded});
   }
   r.game=original;Object.assign(r.camera,camera);r.draw(.016);
   const cleared=r.aircraftTrails().paths.length===0;
   return {cases,cleared,ok:cleared&&cases.every(c=>c.ok)};
  })()`);
  const aircraftTrailsMix145={radio:radioMix145,engines:aircraftEngines144.probes.map(({kind,doubled,body})=>({kind,doubled,gain:body.value})),incendiaryExplosionGain:impactMix131.gains.at(-1),trails:trails145,ok:radioMix145.ok&&aircraftEngines144.ok&&impactMix131.ok&&trails145.ok};
  const fireBalance146=await window.webContents.executeJavaScript(`(async()=>{
   const {INCENDIARY_RULES:R,updateIncendiaryFire}=await import('./incendiary-support.js');
   const {TRACKS_AUDIO:T,INCENDIARY_EXPLOSION_GAIN,BRADLEY_MISSILE_EXPLOSION_GAIN,MISSILE_EXPLOSION_GAIN}=await import('./audio.js');
   const {RADIO_GAIN}=await import('./radio.js');
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,map:1,seed:1460});
   g.units=[];g.covers=[];g.supports=[];g.state.paused=false;
   const x=1500,z=900,soldier=g.spawnUnit(1,{x,z,faction:'Normal',weapon:'AK'}),tank=g.spawnUnit(1,{x,z,kind:'tank'});
   g.incendiaryZones=[{x,z,team:0,sourceId:1460,radius:R.RADIUS,age:0,life:R.GROUND_SECONDS}];
   const sample=dt=>{const before=[soldier.hp,tank.hp];updateIncendiaryFire(g,dt);return [before[0]-soldier.hp,before[1]-tank.hp];};
   const ground=sample(1);soldier.z=tank.z=z+500;
   const attached=sample(1),gains=[T.A10.gain,INCENDIARY_EXPLOSION_GAIN,MISSILE_EXPLOSION_GAIN,BRADLEY_MISSILE_EXPLOSION_GAIN,RADIO_GAIN];
   const ignition=[R.IGNITION_INFANTRY_DAMAGE,R.IGNITION_VEHICLE_DAMAGE];
   const near=(actual,expected)=>actual.every((v,i)=>Math.abs(v-expected[i])<1e-6);
   return {entryGap:R.ENTRY_GAP_SECONDS,ignition,ground,attached,gains,ok:R.ENTRY_GAP_SECONDS===.8&&near(ignition,[120,126])&&near(ground,[57,45])&&near(attached,[21,16.2])&&near(gains,[2.08,4,28,7,6.3])};
  })()`);
  const incendiaryBalance146={...fireBalance146,formation:formation142.entry,audioVerified:impactMix131.ok&&aircraftEngines144.ok,ok:fireBalance146.ok&&formation142.ok&&ignition142.ok&&impactMix131.ok&&aircraftEngines144.ok};
  const repairAndSpeed147=await window.webContents.executeJavaScript(`(async()=>{
   const {TANK_RULES:T,updateTank}=await import('./tank-support.js');
   const {BULLET_SPEEDS:B,BULLET_SPEED_MULTIPLIER}=await import('./ballistics.js');
   const {A10_RULES:A}=await import('./air-support.js');
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,map:1,seed:1470});
   g.units=[];g.covers=[];g.supports=[];g.state.paused=false;
   const own=g.supplyStations.find(s=>s.team===0),opposing=g.supplyStations.find(s=>s.team===1);
   const t=g.spawnUnit(0,{...own,kind:'tank'});t.deploymentComplete=true;t.hp=2000;
   const sample=(position,dt,input=null)=>{Object.assign(t,position);updateTank(g,t,dt,input);return t.hp;};
   const opponent=sample({x:opposing.x,z:opposing.z},1),outside=sample({x:own.x+421,z:own.z},1);
   const ai=sample({x:own.x+420,z:own.z},1),repairing=t.repairing;
   g.takeControl(t.id);const player=sample({x:own.x,z:own.z},1,{});
   g.state.paused=true;const paused=sample({x:own.x,z:own.z},1,{});g.state.paused=false;
   t.hp=t.maxHp-10;const full=sample({x:own.x,z:own.z},1,{}),stopped=!t.repairing;
   g.killUnit(t,{team:1});const wreck=sample({x:own.x,z:own.z},1,{});
   const repair={opponent,outside,ai,repairing,player,paused,full,stopped,wreck,radius:T.REPAIR_RADIUS,rate:T.REPAIR_HP_PER_SECOND,
    ok:opponent===2000&&outside===2000&&ai===2300&&repairing&&player===2600&&paused===2600&&full===5000&&stopped&&wreck===0&&T.REPAIR_RADIUS===420&&T.REPAIR_HP_PER_SECOND===240};
   const bullet={multiplier:BULLET_SPEED_MULTIPLIER,regular:B.AK,pellets:B.DoubleBarrel,pk:B.PK,coax:B.AbramsCoax,tank:B.AbramsCannon,bradley:B.BradleyCannon,a10:A.CANNON_SPEED,a10Rocket:A.ROCKET_SPEED,
    ok:BULLET_SPEED_MULTIPLIER===1.25&&B.AK===2437.5&&B.DoubleBarrel===1812.5&&B.PK===2687.5&&B.AbramsCoax===3000&&B.AbramsCannon===3375&&B.BradleyCannon===2125&&A.CANNON_SPEED===3600&&A.ROCKET_SPEED===950};
   return {repair,bullet,ok:repair.ok&&bullet.ok};
  })()`);
  const fireWave147={atImpact:ignition142,expansion:expandingWave147,settled:settledWave147,ok:ignition142.ok&&expandingWave147.ok&&settledWave147.ok&&expandingWave147.waveRadius>ignition142.initialWave&&expandingWave147.patches===24&&expandingWave147.embers===30};
  const fireRepairBallistics147={...repairAndSpeed147,fireWave:fireWave147,missileGain:fireBalance146.gains[2],ok:repairAndSpeed147.ok&&fireWave147.ok&&incendiaryBalance146.ok};
  const repairingTank148=await window.webContents.executeJavaScript(`(async()=>{
   const {TANK_RULES}=await import('./tank-support.js');
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,map:1,seed:1480}),r=__renderer;
   g.units=[];g.covers=[];g.supports=[];g.vehicles=[];g.state.paused=false;g.state.nextVehicle=[Infinity,Infinity];
   const station=g.supplyStations[0],front={x:station.x+730,z:station.z};
   const t=g.spawnUnit(0,{...front,kind:'tank',targetX:front.x,targetZ:front.z});t.deploymentComplete=true;
   const enemy=g.spawnUnit(1,{x:front.x+820,z:front.z,weapon:'AK'});
   Object.assign(enemy,{invulnerable:true,cooldown:Infinity,action:{type:'hold',targetId:enemy.id},actionTime:Infinity});
   t.hp=t.maxHp*.30;g.step(1/60,{});const threshold=t.x===front.x&&!t.repairRoute;
   const hull=t.direction,tracks=t.trackDistance;
   const beforeWithdraw=[t.cannonShots,t.coaxShots];t.cannon.cooldown=t.coax.cooldown=0;
   t.hp=t.maxHp*.30-1;g.step(1/60,{});const withdrew=t.x<front.x&&t.repairRoute?.phase==='withdraw';
   const reversing=t.direction===hull&&t.movementDirection===-hull&&t.trackDistance<tracks;
   for(let i=0;i<900&&!t.repairing;i++)g.step(1/60,{});
   const arrived=t.repairing&&Math.hypot(t.x-station.x,t.z-station.z)<=TANK_RULES.REPAIR_RADIUS;
   const towardEnemy=t.cannon.aimX>t.x&&t.coax.aimX>t.x;
   const withdrawingFire=[t.cannonShots-beforeWithdraw[0],t.coaxShots-beforeWithdraw[1]];
   for(let i=0;i<90&&t.moving;i++)g.step(1/60,{});
   const firingHp=t.maxHp*.30;
   t.hp=firingHp-48;
   const beforePark=[t.cannonShots,t.coaxShots];
   for(let i=0;i<4;i++)g.step(1/60,{});
   const parked=t.movementDirection===0&&t.hp<firingHp&&t.cannonShots===beforePark[0]&&t.coaxShots===beforePark[1];
   for(let i=0;i<240&&t.hp<firingHp;i++){
    t.cannon.cooldown=t.coax.cooldown=0;
    g.step(1/60,{});
   }
   const parkedFiring=t.repairing&&!t.moving&&t.repairRoute?.phase==='withdraw'&&t.hp>=firingHp&&t.hp<firingHp+5
    &&t.cannonShots===beforePark[0]+1&&t.coaxShots===beforePark[1]+1;
   g.state.paused=true;window.__repair148={g,t,r,front,camera:{...r.camera}};
   r.game=g;Object.assign(r.camera,{x:t.x+170,z:t.z,zoom:1.32,follow:false,followPlayer:false});r.draw(.016);
   const {repairIcon:icon,repairSparks:sparks}=r.abramsTank(t);r.draw(.016);
   return {threshold,withdrew,arrived,hp:t.hp,icon,reversing,towardEnemy,withdrawingFire,parked,parkedFiring,sparks,ok:threshold&&withdrew&&arrived&&parkedFiring&&icon&&t.hp<t.maxHp};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'tank-repair-wrench.png'),(await window.webContents.capturePage()).toPNG());
  fs.copyFileSync(path.join(testOutput,'tank-repair-wrench.png'),path.join(testOutput,'tank-welding-sparks.png'));
  const resumedTank148=await window.webContents.executeJavaScript(`(()=>{
   const {g,t,r,front,camera}=__repair148;g.state.paused=false;
   let fullBeforeReturn=false,heldUntilFull=true,forwardGear=false;
   let returningCannon=0,returningCoax=0,sparksStopped=true;
   const shots=t.cannonShots;
   for(let i=0;i<2500&&t.repairRoute;i++){
    const before={x:t.x,track:t.trackDistance,cannon:t.cannonShots,coax:t.coaxShots};
    g.step(1/60,{});
    if(t.repairRoute?.phase==='return'){
     fullBeforeReturn||=t.hp===5000;heldUntilFull&&=t.hp===5000;
     forwardGear||=t.x>before.x&&t.direction===1&&t.movementDirection===1&&t.trackDistance>before.track;
     returningCannon+=t.cannonShots-before.cannon;returningCoax+=t.coaxShots-before.coax;
     sparksStopped&&=!t.repairing;
    }
   }
   const returned=!t.repairRoute&&Math.hypot(t.x-front.x,t.z-front.z)<=25;
   for(let i=0;i<240;i++)g.step(1/60,{});
   const fired=t.cannonShots>shots;
   g.state.paused=true;const result=r.abramsTank(t),hidden=!result.repairIcon,noSparks=result.repairSparks===0;
   r.game=__game;Object.assign(r.camera,camera);r.draw(.016);delete window.__repair148;
   return {fullBeforeReturn,heldUntilFull,returned,fired,hidden,forwardGear,returningCannon,returningCoax,sparksStopped,noSparks,ok:fullBeforeReturn&&heldUntilFull&&returned&&fired&&hidden};
  })()`);
  const frozenReinforcements148=await window.webContents.executeJavaScript(`(()=>{
   const g=new __game.constructor({mode:'Battle',playerTeam:-1,map:1,seed:1481});
   g.state.paused=false;g.vehicles=[];g.state.nextVehicle=[Infinity,Infinity];
   const alive=g.units.find(u=>u.team===0);g.units=[alive];
   const a=g.dispatchVehicle(0,6),b=g.dispatchVehicle(1,6);
   Object.assign(b,{state:'unloading',unloadTime:0,x:b.targetX});
   g.vehicles.push({...a,id:++g.id,state:'leaving',x:-260,cargo:[]});
   const snapshot=(includeAnimation=false)=>JSON.stringify(g.vehicles.map(v=>({x:v.x,z:v.z,state:v.state,unloadTime:v.unloadTime,cargo:v.cargo.map(u=>({id:u.id,x:u.x,z:u.z,h:u.h,state:u.state,animTime:includeAnimation?u.animTime:undefined,invulnerable:u.invulnerable}))})));
   const before=snapshot();g.step(1/60,{});const immediate=g.state.winner===0&&snapshot()===before,settled=snapshot(true);
   for(let i=0;i<90;i++)g.step(1/60,{});g.updateVehicles(1);
   const frozen=snapshot(true)===settled&&g.vehicles.length===3,allAboard=a.cargo.length===6&&b.cargo.length===6;
   return {winner:g.state.winner,immediate,frozen,allAboard,ok:immediate&&frozen&&allAboard};
  })()`);
  const tankRetreatVictory148={retreat:repairingTank148,returned:resumedTank148,transport:frozenReinforcements148,infantry:[120,57,21],ok:repairingTank148.ok&&resumedTank148.ok&&frozenReinforcements148.ok&&fireBalance146.ok};
  const tankReverseWelding149={withdrawal:repairingTank148,return:resumedTank148,ok:tankRetreatVictory148.ok&&repairingTank148.reversing&&repairingTank148.towardEnemy&&repairingTank148.withdrawingFire.every(n=>n>0)&&repairingTank148.parked&&repairingTank148.sparks>0&&resumedTank148.forwardGear&&resumedTank148.returningCannon>0&&resumedTank148.returningCoax>0&&resumedTank148.sparksStopped&&resumedTank148.noSparks};
  const factionScene150=await window.webContents.executeJavaScript(`(async()=>{
   const {FACTIONS}=await import('./factions.js'),{deployPendingSupport}=await import('./tactical-support.js');
   const art=await import('./faction-support-art.js');
   const r=__renderer,Game=__game.constructor,teams=[['US','us'],['Russia','ru'],['Europe','eu']];
   const display=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'US',rightFaction:'Europe',seed:15001});
   display.units=[];display.covers=[];display.supplyStations=[];display.vehicles=[];display.supports=[];display.state.paused=true;
   const old={game:r.game,camera:{...r.camera}},cases=[];
   for(const [index,[faction,skin]] of teams.entries()){
    const g=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:faction,rightFaction:faction,seed:15000+index});
    g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.state.support.points=[2000,2000];
    const x=850+index*1350,z=900,areas=[{x:x-300,z},{x,z:z+210},{x:x+400,z}];
    const paid=['tank','armor','a10','incendiary'].every(k=>g.requestSupport(0,k,k==='incendiary'&&skin!=='eu'?{areas}:{x,z}).ok);
    const armor=g.supports.find(s=>s.kind==='armor'),a10=g.supports.find(s=>s.kind==='a10').planes[0],strike=g.supports.find(s=>s.kind==='incendiary').planes[0];
    g.state.time=3;deployPendingSupport(g);const tank=g.units.find(v=>v.kind==='tank');
    Object.assign(armor,{x:x-290,z:z+220});Object.assign(tank,{x:x+295,z:z+220});
    Object.assign(a10,{x:x-230,z:z-230,h:240,pitch:.12,visible:true});Object.assign(strike,{x:x+230,z:z-230,h:240,pitch:0,visible:true});
    for(const mount of armor.autocannons??[armor.cannon]){mount.x=armor.x;mount.z=armor.z+(mount.zOffset??0);}
    if(armor.machineGun){armor.machineGun.x=armor.x;armor.machineGun.z=armor.z;}
    for(const mount of [tank.cannon,tank.coax,tank.remote]){mount.x=tank.x;mount.z=tank.z;mount.aimX=tank.x+700;mount.aimZ=tank.z;}
    const infantry=g.spawnUnit(0,{x:x-115,z,weapon:FACTIONS[faction].preferences[0]}),heavy=g.spawnUnit(0,{x:x+120,z,supportRole:'heavy'});
    const armed=infantry.ammo;infantry.ammo=0;g.requestReload(infantry);const reload=infantry.reloadDuration;infantry.ammo=armed;
    display.units.push(tank,infantry,heavy);display.supports.push(armor,{kind:'a10',planes:[a10]},{kind:'incendiary',planes:[strike]});
    const visual=[armor,tank,a10,strike].every(v=>v.supportFaction===skin),frames=['idle','run','reload','wounded','victory'].every(anim=>!!r.frame(faction+'/Body',anim,0));
    cases.push({faction,skin,paid,visual,frames,reload,hp:infantry.maxHp,tankName:tank.name,infantryFaction:infantry.faction,heavyFaction:heavy.faction});
   }
   r.game=display;Object.assign(r.camera,{x:2250,z:930,zoom:.42,follow:false,followPlayer:false});r.draw(.016);
   for(let i=0;i<teams.length;i++){
    const armor=display.supports[3*i],tank=display.units[3*i],ground=[r.armoredVehicle(armor).model,r.abramsTank(tank).model];
    const planes=[art.drawFactionA10(r,display.supports[3*i+1].planes[0])?.model,art.drawFactionIncendiaryPlane(r,display.supports[3*i+2].planes[0])?.model];
    cases[i].models=[...ground,...planes];
   }
   window.__factions150={old,display};r.draw(.016);
   const expected={Russia:['BMPT','T-90M','Su-25','Su-34'],Europe:['CV90','Leopard 2','Typhoon','Rafale']};
   const ok=cases.every(c=>c.paid&&c.visual&&c.frames&&c.infantryFaction===c.faction&&c.heavyFaction===c.faction&&c.hp===(c.faction==='Russia'?276:230)&&(!expected[c.faction]||JSON.stringify(c.models)===JSON.stringify(expected[c.faction])));
   return {cases,ok};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'modern-factions-support.png'),(await window.webContents.capturePage()).toPNG());
  const supportArtCapture151=await window.webContents.executeJavaScript(`(async()=>{
   const art=await import('./faction-support-art.js'),r=__renderer,{display}=__factions150;
   const photos={};
   const sheet=(airborne,labels)=>{
    const canvas=document.createElement('canvas');canvas.width=1860;canvas.height=airborne?700:660;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#14272d';ctx.fillRect(0,0,canvas.width,canvas.height);
    const photo=Object.create(r);Object.assign(photo,{ctx,width:canvas.width,height:canvas.height,pixelStep:1});
    const columns=['美军','俄军','欧洲联军'],samples=[];
    for(let col=0;col<3;col++){
     const center=310+col*620;
     ctx.fillStyle=col%2?'#24363a':'#223338';ctx.fillRect(center-298,10,596,canvas.height-20);
     ctx.fillStyle='#dce3d4';ctx.textAlign='center';ctx.font='bold 25px sans-serif';ctx.fillText(columns[col],center,49);
     for(let row=0;row<2;row++){
      const vehicle=row===0?display.supports[3*col]:display.units[3*col];
      const plane=display.supports[3*col+row+1].planes[0],subject=airborne?plane:vehicle;
      const scale=airborne?1.00:1.13,y=airborne?181+row*310:207+row*291;
      photo.project=(x,z,h=0)=>({x:center-35+(x-subject.x)*scale,y:y+(z-subject.z)*scale*.68-(h-(airborne?subject.h:0))*scale,scale});
      const result=airborne?(row?art.drawFactionIncendiaryPlane(photo,plane):art.drawFactionA10(photo,plane)):(row?art.drawFactionTank(photo,vehicle):art.drawFactionBradley(photo,vehicle));
      const model=labels[col][row],expected=col===0?true:result.model===model;
      const mount=airborne?result.engineCount===2||result.exhausts===2:!!result.cannon&&Number.isFinite(result.cannon.worldMuzzle?.x);
      ctx.fillStyle='#c7d1bf';ctx.textAlign='center';ctx.font='bold 21px sans-serif';ctx.fillText(model,center,airborne?335+row*310:297+row*291);
      samples.push({model,visible:!!result,expected,mount});
     }
    }
    return {samples,image:canvas.toDataURL('image/png')};
   };
   photos.ground=sheet(false,[['Bradley','Abrams'],['BMPT','T-90M'],['CV90','Leopard 2']]);
   photos.air=sheet(true,[['A-10','F-4E'],['Su-25','Su-34'],['Typhoon','Rafale']]);
   return photos;
  })()`);
  for(const [kind,{image}] of Object.entries(supportArtCapture151))fs.writeFileSync(path.join(testOutput,'support-'+kind+'-comparison.png'),Buffer.from(image.slice(image.indexOf(',')+1),'base64'));
  const supportArtPolish151={ground:supportArtCapture151.ground.samples,air:supportArtCapture151.air.samples,ok:Object.values(supportArtCapture151).every(({samples})=>samples.length===6&&samples.every(s=>s.visible&&s.expected&&s.mount))};
  const profileCapture154=await window.webContents.executeJavaScript(`(async()=>{
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const r=__renderer,{display}=__factions150;
   const canvas=document.createElement('canvas');canvas.width=1720;canvas.height=865;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.imageSmoothingEnabled=false;ctx.fillStyle='#14272d';ctx.fillRect(0,0,canvas.width,canvas.height);
   const photo=Object.create(r);
   Object.assign(photo,{ctx,width:canvas.width,height:canvas.height,pixelStep:1,game:{time:12}});
   const cases=[
    ['Leopard 2','豹 2',display.units[6],true,7],['T-90M','T-90M',display.units[3],true,6],
    ['CV90','CV90',display.supports[6],false,7],['BMPT','BMPT',display.supports[3],false,6],
   ];
   const samples=[];
   for(const [i,[model,label,v,tank,wheels]] of cases.entries()){
    const left=20+(i%2)*850,top=20+Math.floor(i/2)*425,px=left+470,py=top+334,scale=1.6;
    ctx.fillStyle='#26383a';ctx.fillRect(left,top,830,405);
    ctx.fillStyle='#dfdfcf';ctx.font='bold 28px sans-serif';ctx.textAlign='left';ctx.fillText(label,left+28,top+49);
    photo.project=(x,z,h=0)=>({x:px+(x-v.x)*scale,y:py+((z-v.z)*.68-h)*scale,scale});
    const draw=subject=>tank?drawFactionTank(photo,subject):drawFactionBradley(photo,subject);
    const place=facing=>{
     const target=v.x+600*facing;
     const a=gun=>gun&&{...gun,aimX:target,aimZ:gun.z,aimHeading:facing===1?0:Math.PI,facing};
     return {...v,direction:facing,facing,cannonAimX:target,mgAimX:target,
      cannon:a(v.cannon),coax:a(v.coax),remote:a(v.remote),machineGun:a(v.machineGun),autocannons:v.autocannons?.map(a)};
    };
    const leftward=draw(place(-1));
    const image=ctx.getImageData(left+24,top+58,782,327).data;
    let coverage=0;
    for(let index=0;index<image.length;index+=4)if(image[index]!==38||image[index+1]!==56||image[index+2]!==58)coverage++;
    const hidden=document.createElement('canvas');
    hidden.width=canvas.width;hidden.height=canvas.height;
    photo.ctx=hidden.getContext('2d');
    const rightward=draw(place(1));
    photo.ctx=ctx;
    const mirrors=leftward.cannon.facing===-1&&rightward.cannon.facing===1;
    const muzzle=leftward.cannon.worldMuzzle,right=rightward.cannon.worldMuzzle;
    const two=model!=='BMPT'||leftward.autocannons?.length===2&&leftward.autocannons.every(p=>p.worldMuzzle.x<v.x)&&rightward.autocannons.every(p=>p.worldMuzzle.x>v.x);
    samples.push({model,coverage,mirrors,two,ok:coverage>15000&&mirrors&&two&&leftward.roadWheels===wheels&&muzzle.x<v.x&&right.x>v.x});
   }
   return {image:canvas.toDataURL('image/png'),samples,ok:samples.every(sample=>sample.ok)};
  })()`);
  const {image:profileImage154,...referenceProfiles154}=profileCapture154;
  fs.writeFileSync(path.join(testOutput,'reference-side-profiles.png'),Buffer.from(profileImage154.slice(profileImage154.indexOf(',')+1),'base64'));
  const infantryCapture152=await window.webContents.executeJavaScript(`(()=>{
   const r=__renderer,Game=__game.constructor;
   const armies=[['US','美军'],['Russia','俄军'],['Europe','欧洲联军']];
   const phases=[['idle','站立'],['run','奔跑'],['crouch','蹲伏'],['reload','换弹'],['wounded','倒地']];
   const matches=armies.map(([faction],index)=>new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:faction,rightFaction:faction,seed:15200+index}));
   const units=matches.map((g,index)=>Array.from({length:2},(_,heavy)=>g.spawnUnit(0,{
    x:2200+index*180,z:940,weapon:'AK',...(heavy?{supportRole:'heavy'}:{})
   })));
   const images={},samples=[];
   for(const [heavy,label] of [[0,'standard'],[1,'heavy']]){
    const rowHeight=heavy?303:248;
    const canvas=document.createElement('canvas');canvas.width=1660;canvas.height=76+armies.length*rowHeight;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingEnabled=false;ctx.fillStyle='#15272d';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#dce3d4';ctx.font='bold 25px sans-serif';ctx.fillText(heavy?'重甲兵':'普通步兵',32,44);
    const photo=Object.create(r);
    Object.assign(photo,{ctx,width:canvas.width,height:canvas.height,pixelStep:1,game:matches[0],pointer:{x:-100,y:-100}});
    const stamps=new Set();
    for(const [index,[faction,factionLabel]] of armies.entries()){
     const top=68+index*rowHeight,y=top+rowHeight-68;
     ctx.fillStyle=index%2?'#26383b':'#223438';ctx.fillRect(20,top,1620,rowHeight-16);
     ctx.fillStyle='#dce3d4';ctx.font='bold 22px sans-serif';ctx.textAlign='left';ctx.fillText(factionLabel,32,top+32);
     const key=faction+'/'+(heavy?'HeavyBody':'Body');
     photo.project=()=>({x:210,y,scale:1.62});
     r.sprite.call(photo,key,'idle',0,0,0,0,2.1);
     ctx.fillStyle='#bdccbd';ctx.font='19px sans-serif';ctx.textAlign='center';ctx.fillText('装备',210,y+39);
     for(const [phase,[anim,caption]] of phases.entries()){
      const x=456+phase*246,scale=1.45,facing=1;
      const u={...units[index][heavy],facing,anim,state:anim==='wounded'?'wounded':'idle',h:0,
       moving:anim==='run',running:anim==='run',crouched:anim==='crouch',animTime:.14,
       reloadTime:anim==='reload'?1:0,reloadDuration:2};
      u.aimX=u.x+facing*550;u.aimZ=u.z+50;
      photo.boxes=[];photo.clock=.14;photo.game=matches[index];
      photo.project=(px,pz,h=0)=>({x:x+(px-u.x)*scale,y:y+(pz-u.z)*scale*.68-h*scale,scale});
      const calls=[],region=[x-78,top,156,y-top-2];
      let gatling=false,box;
      photo.sprite=function(...args){calls.push(args);box=r.sprite.apply(this,args);return box;};
      photo.gatling=function(subject){gatling=true;return r.gatling.call(this,subject);};
      const before=ctx.getImageData(...region).data;
      photo.unit(u);
      const ordinaryKey=anim==='wounded'?faction+'/AK':key;
      const sampleFrame=photo.frame(key,anim,.14),[call]=calls;
      const expectedKey=heavy?key:ordinaryKey;
      const pixels=ctx.getImageData(...region).data;
      const visible=pixels.reduce((n,value,offset)=>n+(value!==before[offset]),0)>250;
      const pose=call?.[0]===expectedKey&&call?.[1]===anim;
      const pivot=sampleFrame?.w===64&&sampleFrame.h===64&&sampleFrame.px===32&&sampleFrame.py===58;
      const body=photo.frame(faction+'/Body',anim,.14);
      const custom=!heavy||sampleFrame?.x!==body?.x||sampleFrame?.y!==body?.y;
      const weaponLayer=gatling===(!!heavy&&anim!=='wounded');
      const expectedHeight=64*scale*2.1*(heavy?1.4:1),expectedWidth=64*scale*2.1*(heavy?1.3:1);
      const sized=Math.abs(box?.h-expectedHeight)<1e-6&&Math.abs(box.w-expectedWidth)<1e-6&&Math.abs(box.y+58/64*box.h-y)<=.5;
      samples.push({faction,heavy:!!heavy,anim,visible,pose,pivot,custom,weaponLayer,sized});
      if(anim==='idle'&&sampleFrame)stamps.add(sampleFrame.x+':'+sampleFrame.y);
      ctx.fillStyle='#bdccbd';ctx.font='19px sans-serif';ctx.textAlign='center';ctx.fillText(caption,x,y+39);
     }
    }
    images[label]=canvas.toDataURL('image/png');
    if(stamps.size!==armies.length)samples.push({fault:'shared idle tiles'});
   }
   const battle=matches[0],old={game:r.game,camera:{...r.camera},clock:r.clock};
   battle.units=[];battle.covers=[];battle.vehicles=[];battle.supports=[];battle.supplyStations=[];battle.state.paused=true;
   for(const [i,pair] of units.entries())for(const [heavy,u] of pair.entries()){
    const team=i%2,facing=team?-1:1,x=2230+(i-1)*255+heavy*92,z=820+heavy*205+(i%2)*75;
    Object.assign(u,{x,z,h:0,team,facing,aimX:x+facing*520,aimZ:z+45,anim:heavy?'idle':'run',moving:!heavy,running:!heavy});
    battle.units.push(u);
   }
   r.game=battle;Object.assign(r.camera,{x:2250,z:930,zoom:1,follow:false,followPlayer:false});r.draw(.016);
   const mixed=r.boxes.filter(box=>battle.units.includes(box.unit)).length;
   const {canvas}=r;images.battle=canvas.toDataURL('image/png');
   r.game=old.game;Object.assign(r.camera,old.camera);r.clock=old.clock;r.draw(.016);
   const atlas=r.assets.atlas;
   const frameCount=key=>Object.values(r.assets.animations[key]||{}).reduce((n,frames)=>n+frames.length,0);
   const strips=armies.map(([faction])=>[frameCount(faction+'/Body'),frameCount(faction+'/HeavyBody')]);
   const atlasValid=atlas.naturalWidth<=8192&&atlas.naturalHeight<=8192&&strips.every(([regular,heavy])=>regular===188&&heavy===regular);
   const g=matches[1],heavy=units[1][1];
   g.covers=[];g.units=[heavy];g.random=()=>.5;
   Object.assign(heavy,{x:1800,z:930,facing:1,aimX:2350,aimZ:930,cooldown:0,moving:false,crouched:false});
   const fired=g.fire(heavy,{x:2350,z:930}),round=g.bullets.at(-1),raised=fired&&Math.abs(round.h-67.62)<1e-6&&round.originX-heavy.x===115.5;
   return {images,samples,mixed,strips,atlasValid,raised,ok:atlasValid&&raised&&samples.length===30&&samples.every(s=>s.visible&&s.pose&&s.pivot&&s.custom&&s.weaponLayer&&s.sized)&&mixed===6};
  })()`);
  const {images:infantryImages152,...infantryArt152}=infantryCapture152;
  for(const [name,image] of Object.entries(infantryImages152)){
   const file=name==='battle'?'infantry-mixed-battle.png':'infantry-'+name+'-comparison.png';
   fs.writeFileSync(path.join(testOutput,file),Buffer.from(image.slice(image.indexOf(',')+1),'base64'));
  }
  const bmptCapture153=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const {WEAPON_AUDIO}=await import('./audio.js');
   const {WEAPONS}=await import('./arsenal.js');
   const cases=[],r=__renderer,old={game:r.game,camera:{...r.camera},clock:r.clock};
   for(const team of [0,1]){
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:'Russia',rightFaction:'Russia',seed:15310+team});
    g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];g.random=()=>.5;
    g.state.support.points[team]=200;g.state.support.earned[team]=200;
    const x=g.width/2,z=g.depth/2,dir=team?-1:1,paid=g.requestSupport(team,'armor',{x,z}).ok;
    const v=g.supports.find(s=>s.kind==='armor');
    if(!paid||!v?.autocannons)return {cases,ok:false};
    Object.assign(v,{x,z,persistentArmor:false,phase:'holding',stopRemaining:6,movementDirection:0,aimX:x+dir*850,aimZ:z});
    const enemy=g.spawnUnit(1-team,{x:x+dir*850,z,weapon:'AK'});enemy.invulnerable=true;
    for(const gun of v.autocannons)Object.assign(gun,{aimX:enemy.x,aimZ:z,cooldown:0});
    Object.assign(enemy,{x:x+dir*160,z:z+80});
    for(let i=0;i<18;i++){g.state.time+=1/60;updateTacticalSupport(g,1/60);}
    const outOfArcRejected=v.cannonShots===0;
    Object.assign(enemy,{x:x+dir*850,z});
    g.events=[];g.effects=[];
    const shotTicks=[];
    for(let i=0;i<120;i++){
     const previous=v.cannonShots;
     g.state.time+=1/60;updateTacticalSupport(g,1/60);
     if(v.cannonShots>previous)shotTicks.push(i);
    }
    const intervalTicks=shotTicks.slice(1).map((t,i)=>t-shotTicks[i]);
    const onCadence=WEAPONS.BMPTAutocannon.rate===12&&intervalTicks.every(t=>t===5);
    const shotEvents=g.events.filter(e=>e.type==='shot'&&e.weapon==='BMPTAutocannon');
    const bolts=g.bullets.filter(b=>b.weapon==='BMPTAutocannon');
    const flashes=g.effects.filter(e=>e.type==='cannonMuzzle'&&e.weapon==='BMPTAutocannon');
    const heights=[...new Set(bolts.map(b=>b.startH))],alternates=shotEvents.every((s,i)=>s.unitId===v.autocannons[i%2].id);
    r.game=g;Object.assign(r.camera,{x:x+dir*205,z,zoom:1.35,follow:false,followPlayer:false});
    g.state.paused=true;g.bullets=bolts.slice(-2);g.effects=flashes.slice(-2).map(e=>({...e,life:.05}));
    r.draw(.016);
    const art=r.armoredVehicle(v),muzzles=art.autocannons?.map(p=>p.worldMuzzle)||[];
    r.draw(.016);
    const worldAligned=muzzles.length===2&&muzzles.every(m=>Math.abs(m.h-heights[0])<1e-8&&Math.abs(m.z-v.z)<1e-8)&&bolts.every(b=>b.tankBore?.referenceVehicle==='BMPT'&&b.startH===b.tankBore.muzzle.h);
    const noRemote=!v.machineGun&&!art.roofBarrel&&!art.visibleMachineGunTip&&v.mgShots===0&&!g.events.some(e=>e.type==='shot'&&e.weapon==='BradleyHMG');
    const speeds=[...new Set(bolts.map(p=>p.speed))],range=WEAPONS.BMPTAutocannon.range;
    const damage=bolts[0]?.damage;
    const buffed=damage===54&&bolts.every(p=>Math.abs(p.damage-damage)<1e-6&&p.blastRadius===60);
    const barrelDrawn=Number.isFinite(art.visibleCannonRoot?.y)&&Number.isFinite(art.visibleCannonTip?.y);
    cases.push({team,model:art.model,rounds:bolts.length,intervalTicks,outOfArcRejected,onCadence,noRemote,speeds,range,damage,buffed,barrelDrawn,heights,alternates,worldAligned,flashes:flashes.length,
     ok:art.model==='BMPT'&&art.roadWheels===6&&bolts.length===24&&onCadence&&outOfArcRejected&&noRemote&&speeds.length===1&&speeds[0]===3906.25&&range===1595&&buffed
      &&barrelDrawn&&heights.length===1&&alternates&&worldAligned&&flashes.length===bolts.length});
    if(team===0)window.__bmpt153Image=r.canvas.toDataURL('image/png');
   }
   const image=window.__bmpt153Image;delete window.__bmpt153Image;
   r.game=old.game;Object.assign(r.camera,old.camera);r.clock=old.clock;r.draw(.016);
   return {image,cases,ok:cases.length===2&&cases.every(s=>s.ok)&&WEAPON_AUDIO.BMPTAutocannon.duration===.19};
  })()`);
  const {image:bmptImage153,...bmptOverhaul153}=bmptCapture153;
  if(bmptImage153)fs.writeFileSync(path.join(testOutput,'bmpt-twin-autocannon.png'),Buffer.from(bmptImage153.slice(bmptImage153.indexOf(',')+1),'base64'));
  const vehicleCapture155=await window.webContents.executeJavaScript(`(async()=>{
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const r=__renderer,{display}=__factions150,images={};
   const makeSheet=(width,height)=>{
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#14272d';ctx.fillRect(0,0,width,height);
    const photo=Object.create(r);
    Object.assign(photo,{ctx,width,height,pixelStep:1,game:{time:22},clock:22,armorMuzzles:new Map()});
    return {canvas,ctx,photo};
   };
   const subject=(raw,direction,degrees=0)=>{
    const heading=(direction===-1?Math.PI:0)+direction*degrees*Math.PI/180,target=raw.x+direction*600;
    const mount=a=>a&&{...a,aimHeading:heading,aimX:target,aimZ:a.z,facing:direction};
    return {...raw,direction,facing:direction,cannon:mount(raw.cannon),coax:mount(raw.coax),remote:mount(raw.remote),
     machineGun:mount(raw.machineGun),autocannons:raw.autocannons?.map(mount)};
   };
   const panel=(sheet,label,v,left,top,width,height)=>{
    const {ctx,photo}=sheet,x=left+width*.54,y=top+height-52,scale=1.46;
    ctx.fillStyle='#26383a';ctx.fillRect(left,top,width,height);
    ctx.fillStyle='#dfdfcf';ctx.font='bold 23px sans-serif';ctx.fillText(label,left+24,top+41);
    photo.project=(wx,wz,h=0)=>({x:x+(wx-v.x)*scale,y:y+((wz-v.z)*.68-h)*scale,scale});
   };
   const us=makeSheet(1600,408),shell=subject(display.units[0],-1),ifv=subject(display.supports[0],-1);
   panel(us,'艾布拉姆斯 · 侧裙内负重轮',shell,15,13,775,380);const abrams=drawFactionTank(us.photo,shell);
   panel(us,'布莱德利 · 主炮',ifv,810,13,775,380);const bradley=us.photo.armoredVehicle(ifv);
   const roof={removed:!ifv.machineGun&&!bradley.visibleMachineGunMount&&!bradley.visibleMachineGunTip,scale:bradley.visualScale};
   images.us=us.canvas.toDataURL('image/png');
   const axisSheet=makeSheet(1600,408),axisProfiles=[display.units[0],display.units[3],display.units[6]];
   const axis=[];
   for(const [index,raw] of axisProfiles.entries()){
    const direction=index===1?1:-1,v=subject(raw,direction,index===1?-20:0);
    panel(axisSheet,['艾布拉姆斯','T-90M','豹 2'][index],v,15+index*530,13,510,380);
    // Increase the margin between the three silhouettes at this sheet size.
    const {photo}=axisSheet,project=photo.project,center=project(v.x,v.z);
    photo.project=(wx,wz,h=0)=>{const point=project(wx,wz,h);return {x:center.x+(point.x-center.x)*.70,y:center.y+(point.y-center.y)*.70,scale:point.scale*.70};};
    const art=drawFactionTank(photo,v),main=art.mainBarrel,coax=art.coaxialBarrel;
    const dx=main.muzzle.x-main.root.x,dy=main.muzzle.y-main.root.y;
    const along=p=>Math.abs((p.x-main.root.x)*dy-(p.y-main.root.y)*dx)<1e-5;
    const aligned=coax.visible&&along(coax.root)&&along(coax.muzzle);
    const rendered=photo.abramsTank(v);
    const visualShot=photo.armorMuzzles.get(v.id)?.AbramsCoax;
    axis.push({model:art.model,aligned,physical:coax.physicalMuzzle.x===art.coax.muzzle.x&&coax.physicalMuzzle.y===art.coax.muzzle.y,
     flash:visualShot?.x===rendered.coaxialBarrel.muzzle.x&&visualShot?.y===rendered.coaxialBarrel.muzzle.y});
   }
   images.alignment=axisSheet.canvas.toDataURL('image/png');
   const mounts=makeSheet(1600,814),leopard=display.units[6],bmpt=display.supports[3];
   const aim=[];
   for(const [i,direction] of [-1,1].entries()){
    const v=subject(leopard,direction,-20);
    panel(mounts,'豹 2 · 最大仰角',v,15+i*795,13,775,380);
    const art=drawFactionTank(mounts.photo,v);
    aim.push({direction,elevation:art.cannon.elevationDegrees,coaxRecoil:art.coax.recoil,model:art.model,
     connected:art.mainBarrelConnected===true,coaxVisible:art.visibleCoaxialBarrel===true});
   }
   const recoil=[];
   for(const index of [0,1]){
    const v=subject(bmpt,index?-1:1);
    v.autocannons[index].lastShotAt=21.965;v.autocannons[1-index].lastShotAt=21.9;v.lastCannonShotAt=21.965;
    v.cannonShots=1;v.nextAutocannon=1-index;
    panel(mounts,index?'BMPT · 第二门机炮后坐':'BMPT · 第一门机炮后坐',v,15+index*795,411,775,380);
    const art=mounts.photo.armoredVehicle(v),tip=art.visibleCannonTip;
    if(tip){
     const {x,z,h}=art.autocannons[index].worldMuzzle;
     mounts.photo.effect({type:'cannonMuzzle',weapon:'BMPTAutocannon',x,z,h,sourceId:v.id,life:.052,dx:v.direction,dz:0});
    }
    recoil.push({index,barrel:art.visibleCannonBarrels,actor:art.visibleCannonActor,recoil:art.visibleCannonRecoil,
     tip:!!tip&&[tip.x,tip.y].every(Number.isFinite),physicalMounts:art.autocannons.length});
   }
   images.mounts=mounts.canvas.toDataURL('image/png');
   const profiles=[abrams,bradley].map(v=>({model:v.model,wheels:v.roadWheels,visible:!!v.cannon?.worldMuzzle}));
   const coveredWheels=abrams.originalAsset&&abrams.roadWheels===7&&abrams.visualBounds.w>0;
   const fit={axis,roof,coveredWheels,
    ok:axis.every(row=>row.aligned&&row.physical&&row.flash)&&Math.abs(roof.scale-.8836)<1e-8&&roof.removed&&coveredWheels};
   return {images,profiles,aim,recoil,fit,ok:profiles[0].model==='Abrams'&&profiles[0].wheels===7&&profiles[1].model==='Bradley'&&profiles[1].wheels===6
    &&profiles.every(v=>v.visible)&&aim.every(v=>v.connected&&v.coaxVisible&&Math.abs(v.elevation-20)<1e-6)
    &&recoil.every(v=>v.barrel===1&&v.actor===v.index&&v.recoil>0&&v.tip&&v.physicalMounts===2)};
  })()`);
  const {images:vehicleImages155,fit:vehicleFit156,...vehicleArt155}=vehicleCapture155;
  for(const [name,filename] of [['us','us-vehicle-side-profiles.png'],['mounts','vehicle-weapon-mounts.png'],['alignment','vehicle-alignment.png']]){
   const image=vehicleImages155[name];
   fs.writeFileSync(path.join(testOutput,filename),Buffer.from(image.slice(image.indexOf(',')+1),'base64'));
  }
  const vehicleCapture157=await window.webContents.executeJavaScript(`(async()=>{
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const r=__renderer,{display}=__factions150;
   const labels=['完好','中度受损','重度受损','击毁'],health=[1,.52,.24,0],states=['healthy','damaged','critical','destroyed'];
   const classes=[
    {name:'tanks',draw:drawFactionTank,rows:[['艾布拉姆斯',display.units[0]],['T-90M',display.units[3]],['豹 2',display.units[6]]]},
    {name:'ifvs',draw:drawFactionBradley,rows:[['布莱德利',display.supports[0]],['BMPT',display.supports[3]],['CV90',display.supports[6]]]},
   ];
   const synth=(w,h)=>{
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#14272d';ctx.fillRect(0,0,w,h);
    const photo=Object.create(r);
    Object.assign(photo,{ctx,width:w,height:h,pixelStep:1,game:{time:13.72},clock:13.72});
    return {canvas,ctx,photo};
   };
   const images={},samples=[];
   for(const {name,draw,rows} of classes){
    const {canvas,ctx,photo}=synth(2048,891);
    for(const [row,[label,v]] of rows.entries()){
     const y=260+row*285,s=.82;
     for(const [col,caption] of labels.entries()){
      const left=16+col*508,x=left+222,top=20+row*285;
      ctx.fillStyle=col%2?'#293c3e':'#253739';ctx.fillRect(left,top,496,263);
      ctx.fillStyle='#e1ddcc';ctx.font='bold 23px sans-serif';ctx.textAlign='left';ctx.fillText(row===0?caption:label,left+18,top+35);
      if(row===0){ctx.fillStyle='#b9c6be';ctx.font='17px sans-serif';ctx.fillText(label,left+18,top+65);}
      photo.project=(px,pz,h=0)=>({x:x+(px-v.x)*s,y:y+((pz-v.z)*.68-h)*s,scale:s});
      const hp=v.maxHp*health[col],art=draw(photo,{...v,hp,destroyed:col===3,state:col===3?'death':'idle'});
      const {damageVisual:d,model,visualScale}=art,smaller=name==='ifvs';
      const details=d?.stage===states[col]&&(col===0?d.scuffs===0:d.scuffs>0)
       &&(col<2?d.breaches===0:d.breaches>0)&&(col===3?d.detachedPlates>0&&d.brokenGuns>0:d.detachedPlates===0);
      const geometry=Math.abs(visualScale-(smaller?(model==='Bradley'?.8836:.94):1.1571))<1e-8;
      samples.push({model,stage:art.damageState,visualScale,originalAsset:art.originalAsset,details:d,
       ok:art.damageState===states[col]&&details&&geometry&&art.originalAsset===true});
     }
    }
    images[name]=canvas.toDataURL('image/png');
   }
   const {canvas,ctx,photo}=synth(1720,415),pairs=[['美军',display.units[0],display.supports[0]],['俄军',display.units[3],display.supports[3]],['欧洲联军',display.units[6],display.supports[6]]];
   for(const [col,[label,tank,ifv]] of pairs.entries()){
    const left=12+col*572,s=.86;
    ctx.fillStyle='#26383a';ctx.fillRect(left,14,556,387);
    ctx.fillStyle='#e1ddcc';ctx.font='bold 23px sans-serif';ctx.fillText(label,left+17,48);
    photo.project=(x,z,h=0)=>({x:left+210+(x-tank.x)*s,y:193+((z-tank.z)*.68-h)*s,scale:s});
    drawFactionTank(photo,tank);
    photo.project=(x,z,h=0)=>({x:left+317+(x-ifv.x)*s,y:362+((z-ifv.z)*.68-h)*s,scale:s});
    drawFactionBradley(photo,ifv);
   }
   images.scale=canvas.toDataURL('image/png');
   return {images,samples,ok:samples.length===24&&samples.every(s=>s.ok)};
  })()`);
  const {images:vehicleImages157,...vehicleCondition157}=vehicleCapture157;
  for(const [key,name] of [['tanks','vehicle-condition-tanks.png'],['ifvs','vehicle-condition-ifvs.png'],['scale','vehicle-scale-comparison.png']]){
   const image=vehicleImages157[key];
   fs.writeFileSync(path.join(testOutput,name),Buffer.from(image.slice(image.indexOf(',')+1),'base64'));
  }
  const vehicleCapture158=await window.webContents.executeJavaScript(`(async()=>{
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const {bulletHeightAt}=await import('./ballistics.js');
   const {projectileProjection}=await import('./vehicle-art.js');
   const r=__renderer,{display}=__factions150;
   const subjects=[...display.units.filter((v,i)=>i%3===0).slice(0,3).map(v=>[v,drawFactionTank]),...display.supports.map((v,i)=>[v,i%3]).filter(([,side])=>side===0).slice(0,3).map(([v])=>[v,drawFactionBradley])];
   const photo=(width,height)=>{
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#15292e';ctx.fillRect(0,0,width,height);
    const view=Object.create(r);Object.assign(view,{ctx,width,height,pixelStep:1,game:{time:1.38},clock:1.38});
    return {canvas,ctx,view};
   };
   const label=(ctx,value,x,y)=>{ctx.fillStyle='#dedacc';ctx.font='bold 20px sans-serif';ctx.fillText(value,x,y);};
   const anchor=(view,v,x,y,s)=>{view.project=(wx,wz,h=0)=>({x:x+(wx-v.x)*s,y:y+((wz-v.z)*.68-h)*s,scale:s});};
   const blast=photo(1880,708),wheel=photo(1350,1008),tracer=photo(1500,660),effects=[],wheels=[];
   const stages=[['爆炸 · 0.12 秒',.12],['碎片飞散 · 0.52 秒',.52],['碎片落地 · 1.3 秒',1.3],['燃烧 · 4 秒',4],['余火 · 8 秒',8],['残骸 · 31 秒',31]];
   for(const [i,[v,draw]] of subjects.entries()){
    const frame=age=>({...v,hp:age===null?v.maxHp*.22:0,state:age===null?'idle':'death',destroyed:age!==null,wreckVisualAge:age??undefined});
    const [critical,flash,debris,settled,fire,fade,smokeless,ash,expired]=[null,.12,.52,1.3,6,8,16,31,32].map(age=>{
     const scratch=photo(420,245);anchor(scratch.view,v,195,195,.68);
     return draw(scratch.view,frame(age)).damageEffects;
    });
    effects.push({model:v.supportFaction,kind:draw===drawFactionTank?'tank':'armor',critical,flash,debris,settled,fire,fade,smokeless,ash,expired,
     ok:critical.smokePuffs===0&&flash.blast&&flash.flashOpacity>.5&&flash.sparks>21&&flash.fragments>11&&debris.airborneFragments>0&&settled.groundedFragments>0
      &&fire.burning&&!fire.blast&&fire.fireOpacity===1&&fade.fireOpacity>0&&fade.fireOpacity<1&&ash.wreckOpacity===.25&&ash.smokeOpacity<fade.smokeOpacity
      &&!ash.burning&&smokeless.wreckOpacity===1&&smokeless.smokePuffs===0&&expired.wreckOpacity===0&&expired.smokePuffs===0});
    if(i===0||i===3){
     const row=i===0?0:1;
     for(const [col,[title,age]] of stages.entries()){
      const x=10+col*311,y=10+row*349;blast.ctx.fillStyle='#294448';blast.ctx.fillRect(x,y,302,337);
      anchor(blast.view,v,x+138,y+286,.56);draw(blast.view,frame(age));label(blast.ctx,title,x+12,y+26);
     }
    }
    const versions=[0,24,-24],angles=[];
    for(const [col,distance] of versions.entries()){
     const x=10+col*447,y=10+i*166;wheel.ctx.fillStyle='#263e42';wheel.ctx.fillRect(x,y,434,156);
     anchor(wheel.view,v,x+190,y+128,.68);
     const result=draw(wheel.view,{...v,trackDistance:distance});angles.push(result.roadWheelAngle);
     label(wheel.ctx,result.model+' · '+['静止','前进','倒车'][col],x+11,y+24);
    }
    wheels.push({angles,ok:angles[0]===0&&angles[1]<0&&angles[1]===-angles[2]});
   }
   const guns=['AbramsCoax','AbramsRemote','BradleyHMG'],tracers=[];
   for(const [i,weapon] of guns.entries())for(const [col,side] of [-1,1].entries()){
    const game=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,seed:1581+i});
    game.units=[];game.covers=[];game.vehicles=[];game.supports=[];game.random=()=>.5;
    const v=game.spawnUnit(0,{kind:'tank',x:1600,z:500}),actor={...(weapon==='AbramsCoax'?v.coax:v.remote),weapon};
    const target=game.spawnUnit(1,{x:v.x+side*570,z:390});target.hp=target.maxHp=10000;
    game.fire(actor,target);const b=game.bullets[0];
    const ctx=tracer.ctx,x=10+col*745,y=10+i*215;
    ctx.fillStyle='#273d42';ctx.fillRect(x,y,733,203);
    const view=tracer.view;
    view.project=(wx,wz,h=0)=>{const s=.9+wz*.00017;return {x:x+360+(wx-(v.x+side*300))*s,y:y+167+(wz-v.z)*.64-(h-80)*s,scale:s};};
    const sample=d=>({x:b.originX+b.dx*d,z:b.originZ+b.dz*d,h:bulletHeightAt(b,d)});
    const muzzle={...sample(0),z:b.originZ+20};
    const project=projectileProjection(view,b,muzzle),points=(b.tankBore?[0,9,17,25,34,90,175,270,350,430]:[0,90,175,190,205,270,350,430]).map(d=>project(sample(d)));
    for(let j=1;j<points.length;j++)view.line(points[j-1],points[j],j%2?'#ffda83':'#ffe8b0',3);
    for(const p of points)view.rect(p.x-2,p.y-2,4,4,'#fff1c0');
    label(ctx,weapon+' · '+(side===1?'向右':'向左'),x+13,y+28);
    const [a]=points,measured=b.tankBore?points.slice(0,5):points,end=measured.at(-1);
    const maxError=Math.max(...measured.map(p=>Math.abs((end.x-a.x)*(p.y-a.y)-(end.y-a.y)*(p.x-a.x))));
    game.updateBullets(.6);
    tracers.push({weapon,side,maxError,impact:target.hp<target.maxHp,ok:maxError<1e-6&&game.traces.at(-1)?.projectile===b&&target.hp<target.maxHp});
   }
   const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,seed:1583});
   const wreck=g.spawnUnit(0,{kind:'tank',x:1200,z:460}),x=wreck.x,z=wreck.z;
   g.killUnit(wreck);g.killUnit(wreck);
   const initial=g.armorWrecks.length===1&&wreck.wreckVisualAge===0&&g.effects.filter(e=>e.type==='cameraShake'&&e.sourceId===wreck.id).length===1;
   g.state.paused=true;g.step(1,{});
   const pause=wreck.wreckVisualAge===0;
   g.state.paused=false;g.state.time+=31;g.updateRemains(31);
   const stationary=g.armorWrecks[0]===wreck&&wreck.x===x&&wreck.z===z&&wreck.wreckVisualAge===31;
   g.state.time+=1;g.updateRemains(1);const cleared=!g.armorWrecks.length&&!g.units.includes(wreck);
   const lifecycle={initial,pause,stationary,cleared,ok:initial&&pause&&stationary&&cleared};
   return {images:[blast,wheel,tracer].map(sheet=>sheet.canvas.toDataURL('image/png')),effects,wheels,tracers,lifecycle,
    ok:effects.length===6&&wheels.length===6&&tracers.length===6&&[...effects,...wheels,...tracers].every(v=>v.ok)&&lifecycle.ok};
  })()`);
  const {images:vehicleImages158,...vehicleEffects158}=vehicleCapture158;
  for(const [index,name] of ['vehicle-destruction-sequence.png','vehicle-wheel-motion.png','vehicle-straight-tracers.png'].entries()){
   const image=vehicleImages158[index];
   fs.writeFileSync(path.join(testOutput,name),Buffer.from(image.slice(image.indexOf(',')+1),'base64'));
  }
  fs.copyFileSync(path.join(testOutput,'vehicle-destruction-sequence.png'),path.join(testOutput,'vehicle-wreck-32s.png'));
  const factionMenu150=await window.webContents.executeJavaScript(`(async()=>{
   const {old}=__factions150,{normalizeFactionConfig}=await import('./factions.js'),r=__renderer,g=__game;
   r.game=old.game;Object.assign(r.camera,old.camera);r.draw(.016);delete window.__factions150;
   document.querySelector('#setup').click();const form=document.querySelector('#config-form');
   const select=form.elements.leftFaction,options=[...select.options].map(o=>[o.value,o.textContent]),cards={},armorDescriptions={},strikeCards={},passives=[];
   for(const faction of ['US','Russia','Europe']){
    if(!form.closest('dialog').open)document.querySelector('#setup').click();
    select.value=faction;form.elements.rightFaction.value='US';form.elements.playerTeam.value='0';form.requestSubmit();
    document.querySelector('#support-open').click();
    cards[faction]=Object.fromEntries([...document.querySelectorAll('#support-cards .support-card')].map(c=>[c.dataset.kind,c.querySelector('h3').textContent]));
    armorDescriptions[faction]=document.querySelector('.support-card[data-kind="armor"] p')?.textContent??'';
    const strike=document.querySelector('.support-card[data-kind="incendiary"]');
    strikeCards[faction]={detail:strike.querySelector('small').textContent,description:strike.querySelector('p').textContent};
    for(const kind of ['tank','armor']){
     const card=document.querySelector('.support-card[data-kind="'+kind+'"]'),passive=card.querySelector('.support-passive');
     const details=card.querySelector('details');
     if(details)details.open=true;
     const value=passive?.textContent??'',target={US:{tank:'25%',armor:'15%'},Russia:{tank:'25%',armor:'15%'},Europe:{tank:'20%',armor:'25%'}}[faction][kind];
     const heading=kind==='tank'?'常驻被动技能：':'被动';
     passives.push({faction,kind,value,ok:value.startsWith(heading)&&value.includes(target)&&passive.getBoundingClientRect().height>0});
    }
    document.querySelector('#close-support').click();
   }
   document.querySelector('#setup').click();const description=document.querySelector('#left-description').textContent;
   const migration=normalizeFactionConfig({leftFaction:'Fascist',rightFaction:'Communist'});
   const validCards=cards.US.tank.includes('艾布拉姆斯')&&cards.US.armor.includes('布莱德利')&&cards.Russia.tank.includes('T-90M')&&cards.Russia.armor.includes('BMPT')&&cards.Russia.a10.includes('苏-25')&&cards.Europe.armor.includes('CV90')&&cards.Europe.incendiary.includes('阵风');
   return {options,cards,armorDescriptions,strikeCards,passives,description,migration,validCards,ok:options.map(o=>o.join(':')).join(',')==='US:美军,Russia:俄军,Europe:欧洲联军,Pacific:西太平洋阵线'&&description.includes('25%')&&migration.leftFaction==='Europe'&&migration.rightFaction==='Russia'&&validCards};
  })()`);
  await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  fs.writeFileSync(path.join(testOutput,'modern-factions-deployment.png'),(await window.webContents.capturePage()).toPNG());
  const modernFactions150={scene:factionScene150,menu:factionMenu150,ok:factionScene150.ok&&factionMenu150.ok&&modes114.migratedFactions};
  const passiveScreenshot159=await window.webContents.executeJavaScript(`(async()=>{
   const form=document.querySelector('#config-form');form.elements.mode.value='Battle';form.elements.leftFaction.value='Russia';
   form.elements.rightFaction.value='US';form.elements.playerTeam.value='0';form.requestSubmit();
   const dialog=document.querySelector('#support-menu'),button=document.querySelector('#support-open');
   button.onclick();
   if(!dialog.open)return false;
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   return (dialog.querySelector('[data-kind="tank"] .support-passive')?.textContent||'').includes('履带震损');
  })()`,true);
  if(passiveScreenshot159){
   await window.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   fs.writeFileSync(path.join(testOutput,'support-passives.png'),(await window.webContents.capturePage()).toPNG());
   await window.webContents.executeJavaScript("document.querySelector('#close-support').click();document.querySelector('#setup').click();");
  }
  const passiveCombat159=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank,TANK_RULES}=await import('./tank-support.js');
   const {updateTacticalSupport,BRADLEY_RULES}=await import('./tactical-support.js');
   const {weaponSpread,recordWeaponShot,weaponRange}=await import('./ballistics.js');
   const {groundVehicleHitVolumes}=await import('./ground-vehicle-collision.js');
   const {WEAPONS:W}=await import('./arsenal.js');
   const {abramsReactiveArmorActive}=await import('./faction-support.js');
   const fresh=(faction,team=0)=>{
    const g=new __game.constructor({mode:'Battle',map:1,leftFaction:team?'US':faction,rightFaction:team?faction:'US',playerTeam:-1,seed:15900});
    g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.random=()=>.5;
    return g;
   };
   const armored=(g,z,team=0)=>{
    g.state.support.points[team]=160;g.requestSupport(team,'armor',{x:g.width/2,z});
    const v=g.supports[0];Object.assign(v,{x:v.centerX,z,persistentArmor:false,phase:'holding',movementDirection:0,stopRemaining:6});
    return v;
   };
   const enemy=(g,x,z)=>{const t=g.spawnUnit(1,{kind:'tank',x,z});t.hp=t.maxHp=100000;return t;};
   const close=(a,b)=>Math.abs(a-b)<1e-6;
   const cases=[];
   {
    const g=fresh('US'),base=g.supplyStations[0],tank=g.spawnUnit(0,{kind:'tank',x:base.x,z:base.z});
    tank.hp=1600;tank.deploymentComplete=true;updateTank(g,tank,1,{});
    const repairPerSecond=tank.hp-1600,attacker={id:'era-test',team:1,x:tank.x+400,z:tank.z};
    const hit=kind=>g.hit(tank,100,{attacker,kind});
    tank.hp=tank.maxHp;const atFull=hit('bullet');
    tank.hp=tank.maxHp*.60;const atThreshold=hit('blast'),afterThreshold=hit('blast');
    tank.hp=tank.maxHp*.60-1;updateTank(g,tank,.01,{});
    const reactivated=abramsReactiveArmorActive(tank),afterRepair=hit('burn');
    cases.push({vehicle:'Abrams',repairPerSecond,atFull,atThreshold,afterThreshold,reactivated,afterRepair,
     ok:close(repairPerSecond,300)&&close(atFull,100*TANK_RULES.BULLET_MULTIPLIER*.8)&&close(atThreshold,100*TANK_RULES.BLAST_MULTIPLIER*.8)&&close(afterThreshold,100*TANK_RULES.BLAST_MULTIPLIER)&&reactivated&&close(afterRepair,atThreshold)});
   }
   {
    const g=fresh('US'),v=armored(g,570);enemy(g,v.x+405,v.z);
    const mounts=[v.cannon],bases=mounts.map(m=>1/W[m.weapon].rate);
    const step=()=>{g.state.time+=1/60;updateTacticalSupport(g,1/60);};
    for(const mount of mounts)mount.cooldown=0;
    step();const hold=mounts.map(m=>m.shotInterval),rates=mounts.map(m=>m.fireRateMultiplier);
    const shotTimes=[g.time];
    for(let i=0;i<130;i++){
     const before=v.cannonShots;step();if(v.cannonShots>before)shotTimes.push(g.time);
    }
    const gaps=shotTimes.slice(1).map((t,i)=>t-shotTimes[i]);
    const avg=(shotTimes.at(-1)-shotTimes[0])/gaps.length;
    v.phase='reversing';v.stopRemaining=0;
    for(const mount of mounts)mount.cooldown=0;
    step();const reverse=mounts.map(m=>m.shotInterval),released=mounts.map(m=>m.fireRateMultiplier);
    const spreads=mounts.map(mount=>{
     const w=W[mount.weapon],sample=actor=>{
      actor.shotSpread=null;
      recordWeaponShot(actor,w,0,.1);const initial=actor.shotSpread.charge;
      for(let i=1;i<200;i++)recordWeaponShot(actor,w,i/10,.1);
      return {initial,peak:weaponSpread(actor,w,19.9)};
     };
     const base=sample({...mount,spreadCapMultiplier:1}),live=sample({...mount});
     return {weapon:mount.weapon,base:base.peak,peak:live.peak,ratio:live.peak/base.peak,initialMatches:close(base.initial,live.initial)};
    });
    cases.push({vehicle:'Bradley',hold,reverse,rates,released,shots:v.cannonShots,roofShots:v.mgShots,gaps,avg,spreads,
     ok:!v.machineGun&&v.mgShots===0&&rates.every(n=>close(n,1.15))&&released.every(n=>close(n,1))&&hold.every((n,i)=>close(n,bases[i]/1.15))&&reverse.every((n,i)=>close(n,bases[i]))&&gaps.length>=4&&Math.abs(avg-bases[0]/1.15)<=1/60&&spreads.every(p=>close(p.ratio,1.25)&&p.initialMatches)});
   }
   {
    const g=fresh('Russia'),tank=g.spawnUnit(0,{kind:'tank',x:1200,z:570}),target=enemy(g,1870,570);
    const normal=g.moveSpeed(target);tank.remote.cooldown=tank.coax.cooldown=Infinity;
    const shoot=()=>{tank.cannon.cooldown=0;updateTank(g,tank,1/60,{fire:true,aim:target});g.updateBullets(.5);};
    const before=target.hp;
    g.state.time=1;shoot();const slow=g.moveSpeed(target)/normal,first=target.tractionSlowUntil,armorDamage=before-target.hp;
    g.state.time=3.25;const extendsPrevious=g.moveSpeed(target)/normal;shoot();const renewed=target.tractionSlowUntil;
    g.state.time=6.249;const justBefore=g.moveSpeed(target)/normal;
    g.state.time=6.25;const recovered=g.moveSpeed(target)/normal;
    const foot=g.spawnUnit(1,{x:tank.x+240,z:tank.z+22});tank.deploymentComplete=true;
    tank.cannon.cooldown=tank.remote.cooldown=Infinity;
    updateTank(g,tank,1);
    const [targetHull]=groundVehicleHitVolumes(target),centerX=(targetHull.minX+targetHull.maxX)/2;
    const priority=close(tank.cannonAimX,centerX)&&close(tank.remoteAimX,centerX);
    target.x=tank.x+2000;updateTank(g,tank,1);
    const fallback=close(tank.cannonAimX,foot.x)&&close(tank.remoteAimX,foot.x);
    target.x=tank.x+670;updateTank(g,tank,1,{aim:foot});const manual=close(tank.cannonAimX,foot.x);
    cases.push({vehicle:'T-90M',slow,first,extendsPrevious,renewed,justBefore,recovered,armorDamage,priority,fallback,manual,
     ok:close(slow,.75)&&close(first,4)&&close(extendsPrevious,.75)&&close(renewed,6.25)&&close(justBefore,.75)&&recovered===1&&close(armorDamage,447.2)&&priority&&fallback&&manual});
   }
   {
    const g=fresh('Russia'),v=armored(g,570),target=enemy(g,v.x+400,v.z),damage=[];
    for(const time of [1,1.22,1.44,1.66,1.88,2.10,2.32,3.81,5.32]){
     g.state.time=time;v.autocannonCooldown=0;for(const mount of v.autocannons)mount.cooldown=0;
     const hp=target.hp;updateTacticalSupport(g,1/60);g.updateBullets(.25);damage.push(hp-target.hp);
    }
    const ratios=damage.map(amount=>amount/damage[0]),expected=[1,1,1,1.15,1.17,1.19,1.21,1.23,1];
    const shots=v.cannonShots,foot=g.spawnUnit(1,{x:v.x+240,z:v.z+25});
    v.autocannonCooldown=Infinity;updateTacticalSupport(g,1/60);
    const priority=v.cannonTargetId===target.id&&v.mgTargetId==null;
    target.x=v.x+1800;updateTacticalSupport(g,1/60);
    const fallback=v.cannonTargetId===foot.id&&v.mgTargetId==null;
    cases.push({vehicle:'BMPT',damage,ratios,shots,priority,fallback,
     ok:shots===expected.length&&close(damage[0],17.28)&&expected.every((value,i)=>close(ratios[i],value))&&priority&&fallback});
   }
   {
    const g=fresh('Europe'),v=g.spawnUnit(0,{kind:'tank',x:1200,z:570});v.deploymentComplete=true;
    const saturated=(actor,w)=>{actor.shotSpread={weapon:w.name,time:g.time,charge:1,interval:1/w.rate};return weaponSpread(actor,w,g.time);};
    const before=[saturated(v.cannon,W.AbramsCannon),saturated(v.coax,W.AbramsCoax)];
    const step=(dt,input={})=>{g.state.time+=dt;updateTank(g,v,dt,input);};
    const rates=()=>[v.cannon,v.coax,v.remote].map(mount=>mount.fireRateMultiplier??1);
    step(.99);const early=rates();
    step(.01);const stationary=rates();
    const stopped=[saturated(v.cannon,W.AbramsCannon),saturated(v.coax,W.AbramsCoax)].map((p,i)=>p/before[i]);
    const cadence=moveX=>{
     const shots=[];
     for(let i=0;i<390&&shots.length<2;i++){
      const before=v.cannonShots;step(1/60,{moveX,fire:true,aim:{x:v.x+950,z:v.z}});
      if(v.cannonShots>before)shots.push(v.lastCannonShotAt);
     }
     return shots.length===2?shots[1]-shots[0]:null;
    };
    const stationaryGap=cadence(0),stationaryInterval=v.cannon.shotInterval;
    step(1/60,{moveX:1});const resumed=rates();
    const reset=[saturated(v.cannon,W.AbramsCannon),saturated(v.coax,W.AbramsCoax)].map((p,i)=>p/before[i]);
    const movingGap=cadence(1),movingInterval=v.cannon.shotInterval;
    cases.push({vehicle:'Leopard 2',stopped,reset,early,stationary,resumed,stationaryGap,movingGap,stationaryInterval,movingInterval,
     ok:stopped.every(p=>close(p,.8))&&reset.every(p=>close(p,1))&&early.join(',')==='1,1,1'&&stationary.join(',')==='1.2,1,1'&&resumed.join(',')==='1,1,1'&&close(stationaryInterval,2.5)&&close(movingInterval,3)&&close(stationaryGap,2.5)&&Math.abs(movingGap-3)<=1/60+1e-6});
   }
   {
    const g=fresh('Europe'),v=armored(g,570);v.cannon.cooldown=Infinity;
    const sample=()=>[v.cannon].map(actor=>{
     const w=W[actor.weapon];actor.shotSpread=null;recordWeaponShot(actor,w,g.time,.1);
     const growth=actor.shotSpread.charge;
     actor.shotSpread={weapon:w.name,time:g.time,charge:1,interval:.1};
     return {growth,cap:weaponSpread(actor,w,g.time)};
    });
    const step=()=>{g.state.time+=1/60;updateTacticalSupport(g,1/60);};
    const ratio=(values,base)=>values.map(({growth,cap},i)=>({growth:growth/base[i].growth,cap:cap/base[i].cap}));
    step();const parked=sample();
    Object.assign(v,{phase:'advancing',x:v.centerX-80});step();const forward=ratio(sample(),parked);
    v.x=v.centerX-BRADLEY_RULES.SPEED/120;step();const arrived=ratio(sample(),parked),holding=v.phase==='holding';
    v.phase='reversing';v.stopRemaining=0;step();const reverse=ratio(sample(),parked);
    const matches=(values,expected)=>values.every(p=>close(p.growth,expected)&&close(p.cap,expected));
    cases.push({vehicle:'CV90',parked,forward,arrived,reverse,holding,ok:!v.machineGun&&v.cannon.fireRateMultiplier===1.25&&holding&&matches(forward,.75)&&matches(reverse,.75)&&matches(arrived,1)});
   }
   const projectileCases=[];
   for(const faction of ['US','Europe'])for(const team of [0,1]){
    const g=fresh(faction,team),v=armored(g,570,team),mount=v.cannon;
    const weapon=W[mount.weapon],boosted=faction==='Europe',baseRange=weapon.range;
    const center=v.x,direction=team?-1:1;
    const target=g.spawnUnit(1-team,{x:center+direction*200,z:v.z});target.hp=target.maxHp=100000;target.shield=false;
    const tryShotAt=distance=>{
     target.x=center+direction*distance;mount.cooldown=0;
     g.state.time+=1/60;updateTacticalSupport(g,1/60);
     return g.bullets.find(b=>b.weapon===mount.weapon);
    };
    const range=weaponRange(mount,weapon),beyondCap=!!tryShotAt(range+20),extended=tryShotAt(baseRange*1.1);
    const projectile=extended??tryShotAt(baseRange*.85);
    if(!projectile){projectileCases.push({faction,team,range,ok:false});continue;}
    const hp=target.hp;
    g.updateBullets(.05);const travelled=projectile.distance;
    g.updateBullets(1);
    const hit=target.hp<hp&&g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id&&e.weapon===mount.weapon);
    const expectedSpeed=2125*(boosted?2.1:1);
    const actualRange=projectile.range;
    projectileCases.push({faction,team,range,actualRange,speed:projectile.speed,damage:projectile.damage,travelled,hit,beyondCap,extended:!!extended,
     ok:!beyondCap&&!!extended===boosted&&hit&&close(range,baseRange*(boosted?1.25:1))&&close(projectile.speed,expectedSpeed)&&
      close(travelled,expectedSpeed*.05)&&close(actualRange,projectile.aimDistance)&&projectile.damage===(boosted?160:200)});
   }
   return {cases,projectileCases,ok:cases.every(c=>c.ok)};
  })()`);
  const vehiclePassives159={...passiveCombat159,cards:factionMenu150.passives,visual:vehicleEffects158.ok,
   ok:passiveCombat159.ok&&vehicleEffects158.ok&&passiveScreenshot159&&factionMenu150.passives.length===6&&factionMenu150.passives.every(c=>c.ok)};
  const capture160=await window.webContents.executeJavaScript(`(async()=>{
   const {Game,remainsOpacity,INFANTRY_CORPSE_DURATION,ARMOR_WRECK_DURATION}=await import('./engine.js'),{updateTacticalSupport,BRADLEY_RULES}=await import('./tactical-support.js');
   const {TANK_RULES,updateTank}=await import('./tank-support.js');
   const {ABRAMS_PERK_RULES}=await import('./faction-support.js');
   const {drawFactionIncendiaryAirstrike}=await import('./faction-support-art.js');
   const {TYPHOON_RULES}=await import('./typhoon-cluster.js'),{RAFALE_RULES,THERMOBARIC_RULES,normalizeIncendiaryTarget,vehicleThermobaricDisabled}=await import('./incendiary-support.js');
   const {updateMissileSmoke}=await import('./missile-smoke.js');
   const {drawProjectile}=await import('./vehicle-art.js');
   const {aircraftPose}=await import('./air-support.js');
   const r=__renderer,images={},audioEvents=[],x=2340,z=800;
   const scene=(faction='Europe',rightFaction='US')=>{
    const g=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:faction,rightFaction,seed:16009});
    g.units=[];g.covers=[];g.supports=[];g.vehicles=[];g.state.support.points=[1000,1000];
    const time=dt=>{g.state.time+=dt;updateTacticalSupport(g,dt);updateMissileSmoke(g,dt);};
    const until=end=>{while(g.time+1e-7<end)time(Math.min(1/60,end-g.time));};
    const enemy=(px,pz,team=1)=>{const u=g.spawnUnit(team,{x:px,z:pz});Object.assign(u,{hp:150000,maxHp:150000,shield:false});return u;};
    return {g,time,until,enemy};
   };
   const sheet=(w,h)=>{
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#233b3d';ctx.fillRect(0,0,w,h);
    const photo=Object.create(r);Object.assign(photo,{ctx,width:w,height:h,pixelStep:1,game:{time:6,state:{winner:null}},armorMuzzles:new Map(),boxes:[]});
    return {canvas,ctx,photo};
   };
   const badgeSheet=sheet(1450,670),b=badgeSheet.photo,badges=[],health=[];
   const variants=[['us','tank','repair','艾布拉姆斯 · 快速维修 / 爆反装甲'],['us','armor','suppression','布莱德利 · 驻位压制'],['ru','tank','traction','T-90M · 履带震损'],['ru','armor','focus','BMPT · 集中火力'],['eu','tank','stabilization','豹 2 · 稳固射击'],['eu','armor','movement','CV90 · 行进稳定']];
   for(const [i,[faction,kind,key,title]] of variants.entries()){
    const px=221+i%3*474,py=244+Math.floor(i/3)*330,scale=.83;
    const {g}=scene({us:'US',ru:'Russia',eu:'Europe'}[faction]);
    let v;
    if(kind==='tank')v=g.spawnUnit(0,{kind:'tank',x,z});
    else{
     g.requestSupport(0,'armor',{x,z});v=g.supports[0];Object.assign(v,{x,z});
     for(const mount of [...(v.autocannons??[v.cannon]),v.machineGun].filter(Boolean))Object.assign(mount,{x,z:z+(mount.zOffset??0),aimX:x+650,aimZ:z});
    }
    const expected=kind==='tank'?5000:3240;health.push({faction,kind,hp:v.hp,maxHp:v.maxHp,ok:v.hp===expected&&v.maxHp===expected});
    if(key==='repair'){v.hp=3000;v.repairing=true;}
    if(key==='suppression')v.cannon.fireRateMultiplier=1.15;
    if(key==='traction'||key==='stabilization')v.hp=v.maxHp*.60;
    if(key==='traction')v.tractionHitFeedbackUntil=6.9;
    if(key==='focus'){v.lastCannonShotAt=5.9;v.focusBurst={hits:4};v.tractionSlowUntil=7.6;}
    if(key==='stabilization')v.cannon.spreadCapMultiplier=.8;
    if(key==='movement')v.cannon.spreadGrowthMultiplier=.75;
    b.project=(wx,wz,h=0)=>({x:px+(wx-x)*scale,y:py+((wz-z)*.68-h)*scale,scale});
    const draw=()=>kind==='tank'?b.abramsTank(v):b.armoredVehicle(v);
    const active=draw().passiveFeedback;
    badgeSheet.ctx.fillStyle='#f0e7ca';badgeSheet.ctx.font='bold 22px sans-serif';badgeSheet.ctx.fillText(title,px-206,py-201);
    const calls=[];const checked=Object.create(b);checked.poly=(points,fill)=>calls.push({points,fill});
    const shadow=checked.groundVehicleShadow(v,325,54,kind==='tank'?'tracked':'wheeled');
    if(key==='repair'){v.repairing=false;v.hp=2999;}
    if(key==='suppression')v.cannon.fireRateMultiplier=1;
    if(v.cannon){v.cannon.spreadCapMultiplier=1;v.cannon.spreadGrowthMultiplier=1;}
    const invisible=sheet(120,90).photo;Object.assign(invisible,{project:b.project,game:{time:8,state:{winner:null}}});
    const ended=(kind==='tank'?invisible.abramsTank(v):invisible.armoredVehicle(v)).passiveFeedback;
    const shadowOk=shadow.layers===5&&calls.length===5&&calls.every(c=>c.points.length===8&&c.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
    badges.push({key,active,ended,shadowOk,ok:active.badge===key&&ended.badge===null&&ended.tractionSparks===0&&shadowOk&&(key!=='focus'||active.focusHits===4&&active.tractionSparks>0)});
   }
   images.badges=badgeSheet.canvas.toDataURL('image/png');
   const battle160=(g,name,age,draw,centerX=x,centerZ=z)=>{
    const {canvas,ctx,photo}=sheet(1120,650),scale=.94;
    photo.game=g;
    photo.project=(wx,wz,h=0)=>({x:542+(wx-centerX)*scale,y:486+((wz-centerZ)*.68-h)*scale,scale});
    photo.groundRect(x,z,1020,380,'#32464a','#556c68');
    draw(photo);
    ctx.textAlign='left';ctx.fillStyle='#f5e8c7';ctx.font='bold 26px sans-serif';ctx.fillText(name,27,41);
    ctx.font='17px sans-serif';ctx.fillText(age,27,71);
    return canvas.toDataURL('image/png');
   };
   const shakeEvidence=(g,projectiles,cap)=>{
    const ids=new Set(projectiles),effects=g.effects.filter(e=>e.type==='cameraShake'&&ids.has(e.sourceId));
    const allPaired=new Set(effects.map(e=>e.sourceId)).size===ids.size&&effects.length===projectiles.length;
    const view=Object.create(r);
    const amplitude=(active,time,center)=>{
     view.camera={...r.camera,x:center.x,z:center.z,zoom:1};
     view.game={time,effects:active,state:{paused:false,winner:null}};
     const offset=view.updateShake();return Math.hypot(offset.x,offset.y);
    };
    const motion=effects.map(effect=>Math.max(...[.001,.012,.025,.04].map(age=>amplitude([{...effect,life:effect.duration-age}],effect.startedAt+age,effect))));
    const overlapping=effects.map(({startedAt})=>{
     const time=startedAt+.002;
     const active=effects.filter(e=>e.startedAt<=time&&time-e.startedAt<e.duration).map(e=>({...e,life:e.duration-(time-e.startedAt)}));
     return amplitude(active,time,{x,z});
    });
    const peak=Math.max(0,...motion),overlapPeak=Math.max(0,...overlapping);
    return {count:effects.length,allPaired,peak,overlapPeak,cap,strength:effects[0]?.strength,duration:effects[0]?.duration,
     ok:allPaired&&motion.length>0&&motion.every(n=>n>0&&n<=cap+1e-7)&&overlapPeak<=cap+1e-7};
   };
   const typhoon=(()=>{
    const {g,time,until,enemy}=scene(),foe=enemy(x-225,z-105),ally=enemy(x-225,z-105,0),outside=enemy(x+900,z);
    const paid=g.requestSupport(0,'a10',{x,z,width:900,depth:420}).ok,s=g.supports[0],a=s.planes[0].clusterTargets[0].at;
    time(a+.57);
    const samples=s.planes.flatMap(plane=>[0,.25,.5,.75,1].map(t=>aircraftPose(s,plane.index,plane.entryAt+(plane.exitAt-plane.entryAt)*t)));
    const level=samples.every(p=>p.pitch===0&&p.bank===0&&p.h===412.5+p.index*50);
    images.typhoon=battle160(g,'台风 · 平飞集束轰炸','母弹分离音效 · 减弱子弹药连爆震屏',p=>{p.airstrikeGround(s);p.airstrike(s);for(const e of g.effects)p.effect(e);});
    until(s.age+s.life+.01);
    audioEvents.push(...g.events.filter(e=>e.type==='typhoonClusterBurst'));
    const drops=s.planes.map(p=>p.clusterDrops),impacts=g.effects.filter(e=>e.type==='typhoonBombletBlast'),bursts=impacts.length;
    const coverage={width:Math.max(...impacts.map(e=>Math.abs(e.x-x)))/s.width,depth:Math.max(...impacts.map(e=>Math.abs(e.z-z)))/s.depth};
    const quadrants=[-1,1].flatMap(dx=>[-1,1].map(dz=>impacts.filter(e=>(e.x-x)*dx>0&&(e.z-z)*dz>0).length));
    const distinctAxes=['x','z'].map(axis=>new Set(impacts.map(e=>Math.round(e[axis]*1e5))).size);
    const shake=shakeEvidence(g,impacts.map(e=>e.sourceId),5.5);
    const friendly=ally.hp===ally.maxHp&&outside.hp===outside.maxHp;
    const radius=TYPHOON_RULES.BOMBLET_RADIUS,perBomb=TYPHOON_RULES.BOMBLETS_PER_BOMB;
    const area=[TYPHOON_RULES.DEFAULT_WIDTH,TYPHOON_RULES.DEFAULT_DEPTH,TYPHOON_RULES.MAX_WIDTH,TYPHOON_RULES.MAX_DEPTH];
    const spread=coverage.width>.45&&coverage.width<=.49+1e-7&&coverage.depth>.43&&coverage.depth<=.49+1e-7&&quadrants.every(n=>n===42)&&distinctAxes.every(n=>n>=160);
    return {drops,bursts,radius,perBomb,area,level,coverage,quadrants,distinctAxes,shake,friendly,damage:foe.maxHp-foe.hp,
     ok:paid&&drops.join(',')==='2,2'&&bursts===168&&radius===250&&TYPHOON_RULES.BOMBLET_DAMAGE===435&&area.join()==='2200,1150,2200,1150'&&
      perBomb===42&&level&&spread&&shake.ok&&shake.strength===2.6&&friendly&&foe.hp<foe.maxHp};
   })();
   const rafale=(()=>{
    const {g,time,until,enemy}=scene(),foe=enemy(x+55,z+100),ally=enemy(x-40,z,0),outside=enemy(x+1030,z);
    const tank=g.spawnUnit(1,{kind:'tank',x:x-360,z});
    const deployed=g.requestSupport(1,'armor',{x:x+390,z}).ok,armor=g.supports[0];
    Object.assign(tank,{hp:150000,maxHp:150000});
    Object.assign(armor,{hp:150000,maxHp:150000,x:x+390,z,phase:'roaming',deploymentComplete:true,travelSpeed:0,entryVolleyRemaining:0});
    armor.cannon.cooldown=Infinity;
    const paid=g.requestSupport(0,'incendiary',{x,z}).ok,s=g.supports.at(-1);
    time(s.planes[0].releaseAt+.29);
    const flying=s.missiles.length,speed=s.missiles.map(p=>Math.hypot(p.vx,p.vz,p.vh)),first=s.missiles[0];
    time(.96);
    const path=g.missileSmoke.filter(p=>p.kind==='rafaleMissile'&&p.sourceId===first.id);
    const smoke={samples:path.length,duration:path[0]?.duration,span:(path.at(-1)?.sampleAge??0)-(path[0]?.sampleAge??0)};
    images.rafale=battle160(g,'阵风 · 追踪导弹空袭','加亮尾焰 · 加长喷流烟迹',p=>{smoke.connected=p.missileSmoke().segments;drawFactionIncendiaryAirstrike(p,s);},x-1230);
    smoke.ok=smoke.duration===2.25&&smoke.samples>=24&&smoke.span>1.15&&smoke.connected>=23;
    until(s.age+s.life+.01);
    const shots=s.planes.map(p=>p.missileShots),locks=g.events.filter(e=>e.type==='missileLaunch'&&e.kind==='rafaleMissile');
    audioEvents.push(...locks);
    const radius=RAFALE_RULES.IMPACT_RADIUS,damage=RAFALE_RULES.DAMAGE,multiplier=RAFALE_RULES.VEHICLE_MULTIPLIER;
    const leads=locks.filter(e=>e.slot===0).map(e=>x-e.x),order=locks.map(e=>e.targetId);
    const targetLoads=[tank,armor,foe].map(u=>order.filter(id=>id===u.id).length);
    const armorFirst=order[0]===tank.id&&order[1]===armor.id;
    const shake=shakeEvidence(g,g.events.filter(e=>e.type==='explosion'&&e.kind==='rafaleMissile').map(e=>e.projectileId),18);
    const losses=[tank,armor,foe].map(u=>u.maxHp-u.hp);
    const damageCorrect=[TANK_RULES.BLAST_MULTIPLIER*2*.8,BRADLEY_RULES.BLAST_MULTIPLIER*2,1].every((factor,i)=>Math.abs(losses[i]-targetLoads[i]*damage*factor)<1e-6);
    const friendly=ally.hp===ally.maxHp&&outside.hp===outside.maxHp;
    return {shots,impacts:s.impacts,locks:locks.length,flying,radius,damage,multiplier,leads,speed,targetLoads,armorFirst,losses,shake,smoke,friendly,ok:deployed&&paid&&flying===2&&shots.join(',')==='6,6,6'&&s.impacts===18&&locks.length===18&&armorFirst&&targetLoads.every(n=>n===6)&&shake.ok&&shake.peak>8&&shake.strength===9&&shake.duration===.35&&friendly&&!g.incendiaryZones.length&&radius===285&&damage===415&&multiplier===2&&leads.length===3&&leads.every(lead=>Math.abs(lead-2000)<1e-6)&&speed.every(v=>Math.abs(v-1464)<1e-6)&&damageCorrect};
   })();
   const bmpt=(()=>{
    const {g,time,enemy}=scene('Russia'),foot=enemy(x+1140,z),splash=enemy(x+1140,z+29);
    const paid=g.requestSupport(0,'armor',{x,z}).ok,v=g.supports[0];
    Object.assign(v,{x,z,phase:'holding',stopRemaining:6,autocannonCooldown:0});
    for(const mount of v.autocannons)mount.cooldown=0;
    g.random=()=>.5;
    for(let i=0;i<60&&!v.cannonShots;i++)time(1/60);
    const bullet=g.bullets.find(b=>b.weapon==='BMPTAutocannon');
    if(!bullet)return {ok:false};
    for(let i=0;i<20;i++)g.updateBullets(1/120);
    let shape;
    images.bmpt=battle160(g,'BMPT · 双联机炮弹道','105 游戏单位弹道 · 235 游戏单位渐隐尾迹',p=>{p.armoredVehicle(v);shape=drawProjectile(p,bullet);},x+255);
    const history=bullet.trail.length,tail=shape.trailWorld[0],trailDistance=Math.hypot(tail.x-bullet.x,tail.z-bullet.z);
    g.random=()=>0;g.updateBullets(.5);
    const trace=g.traces.find(t=>t.weapon==='BMPTAutocannon');
    const direct=g.events.some(e=>e.type==='bulletImpact'&&e.weapon==='BMPTAutocannon'&&e.targetId===foot.id);
    const infantry=[foot,splash].map(u=>({damage:u.maxHp-u.hp,h:u.h,lift:u.velocity?.h??0}));
    return {direct,infantry,length:shape.length,trailDistance,trailSegments:shape.trailSegments,history,impactTrace:trace?.life,
     ok:paid&&direct&&infantry.every(u=>u.damage>0&&u.h===0&&u.lift===0)&&shape.length===105&&Math.abs(trailDistance-235)<1e-6&&shape.trailSegments>1&&history===14&&trace?.projectile===bullet&&trace.life===.075};
   })();
   const cv90=(()=>{
    const {g,time,enemy}=scene(),foe=enemy(x+1050,z);
    const paid=g.requestSupport(0,'armor',{x,z}).ok,v=g.supports[0];
    Object.assign(v,{x,z,phase:'holding',stopRemaining:6});
    v.cannon.cooldown=0;g.random=()=>.5;time(1/60);
    const b=g.bullets.find(b=>b.weapon==='BradleyCannon');if(!b)return {ok:false};
    for(let i=0;i<20;i++)g.updateBullets(1/120);
    let shape;
    images.cv90=battle160(g,'CV90 · 主炮尾迹','炮弹身后保留 360 游戏单位的渐隐尾迹',p=>{p.armoredVehicle(v);shape=drawProjectile(p,b);},x+355);
    const tail=shape?.trailWorld?.[0],trailDistance=tail?Math.hypot(tail.x-b.x,tail.z-b.z):0;
    const history=b.trail.length;
    g.updateBullets(1);
    const trace=g.traces.find(t=>t.projectile===b),hit=foe.hp<foe.maxHp;
    return {kind:shape?.kind,bodyLength:shape?.length,trailDistance,segments:shape?.trailSegments,history,fade:trace?.life,hit,
     ok:paid&&b.tracerStyle==='cv90Cannon'&&shape?.kind==='cv90Cannon'&&shape.length===58&&Math.abs(trailDistance-360)<1e-6&&shape.trailSegments>1&&history===14&&trace?.life===.26&&hit};
   })();
   const leopard=(()=>{
    const {g,enemy}=scene(),v=g.spawnUnit(0,{kind:'tank',x,z});
    v.hp=v.maxHp*.60;
    const aim={x:x+2600,z};g.random=()=>.5;
    const ranges=[v.cannon,v.coax,v.remote].map(a=>a.weaponRangeMultiplier);
    const target=enemy(x+1200,z);
    v.deploymentComplete=true;v.stationaryTime=1;updateTank(g,v,1/60);
    const b=g.bullets.find(b=>b.weapon==='AbramsCannon');
    if(!b)return {ok:false};
    const bullets=g.bullets.map(b=>b.weapon);
    for(let i=0;i<20;i++)g.updateBullets(1/120);
    let shape,turret;
    images.leopard=battle160(g,'豹 2 · 主炮尾迹','炮弹身后保留 400 游戏单位的渐隐尾迹',p=>{
     turret=p.abramsTank(v);shape=drawProjectile(p,b);
    },x+340);
    const tail=shape?.trailWorld?.[0],tailLength=tail?Math.hypot(tail.x-b.x,tail.z-b.z):0;
    const roof=turret?.roofBarrel?.root,previous=target.hp;
    g.updateBullets(.8);
    const impact=g.traces.find(t=>t.projectile===b)?.life===.34&&target.hp<previous;
    g.units=[v];v.cannon.cooldown=0;g.fire(v.cannon,aim);
    const centerShot=Math.abs(g.bullets.at(-1).range-1980)<1e-6;
    return {ranges,bullets,tailLength,roof,impact,centerShot,
     ok:ranges.every(n=>n===1.1)&&bullets.includes('AbramsRemote')&&bullets.includes('AbramsCoax')&&shape.kind==='leopardCannon'&&Math.abs(tailLength-400)<1e-6&&Number.isFinite(roof?.y)&&impact&&centerShot};
   })();
   const ricochet=(()=>{
    const sample=(weapon,roll,faction='US',aimOffset=0)=>{
     const {g,enemy}=scene(faction,weapon==='BMPTAutocannon'?'Russia':'US'),tank=g.spawnUnit(0,{kind:'tank',x,z});
     tank.hp=2000;
     const splash=enemy(x,z+105,0),shooter=g.spawnUnit(1,{kind:'tank',x:x+650,z});
     let mount=shooter.cannon;
     if(weapon!=='AbramsCannon'){
      g.requestSupport(1,'armor',{x,z});
      const car=g.supports[0];
      Object.assign(car,{x:shooter.x,z:shooter.z});
      mount=car.cannon;
      Object.assign(mount,{x:car.x,z:car.z+(mount.zOffset??0)});
     }
     if(mount.weapon!==weapon)throw new Error('Ricochet test weapon mismatch: '+weapon);
     g.random=()=>.5;mount.cooldown=0;
     const shot=g.fire(mount,{x:tank.x,z:tank.z+aimOffset});
     g.random=()=>roll;
     g.updateBullets(1);
     const e=g.effects.find(v=>v.type==='armorRicochet'),impact=g.events.find(v=>v.type==='bulletImpact');
     const blast=g.effects.some(v=>v.type==='cannonExplosion');
     const summary={weapon,roll,faction,shot,ricochet:impact?.ricochet===true,blast,damage:2000-tank.hp,splash:splash.maxHp-splash.hp};
     return {g,tank,e,summary};
    };
    const {g,e,summary:main}=sample('AbramsCannon',.1499);
    const {summary:ifv}=sample('BradleyCannon',.1499);
    const {summary:ordinary}=sample('AbramsCannon',.15);
    const otherTanks=['Russia','Europe'].map(faction=>{
     const low=sample('AbramsCannon',.0499,faction),high=sample('AbramsCannon',.05,faction);
     const bmpt=sample('BMPTAutocannon',.0499,faction);
     const view=sheet(160,100).photo;view.game=low.g;
     const badge=view.abramsTank(low.tank).passiveFeedback.badges.includes('ricochet');
     return {faction,deflect:low.summary,threshold:high.summary,bmpt:bmpt.summary,badge,
      ok:low.summary.ricochet&&low.summary.damage===0&&!low.summary.blast&&low.summary.splash===0
       &&!high.summary.ricochet&&high.summary.blast&&high.summary.damage>0&&high.summary.splash>0
       &&bmpt.summary.ricochet&&bmpt.summary.damage===0&&!bmpt.summary.blast&&badge};
    });
    const demo=sample('AbramsCannon',.1499,'US',-38);
    if(!e||!demo.e)return {main,ifv,ordinary,otherTanks,ok:false};
    const cues=g.events.filter(v=>['armorRicochet','bulletImpact'].includes(v.type));
    const measure=(view,progress)=>{
     const stroke=view.line.bind(view),tail=[],sparks=[];
     let visibleSegments=0;
     view.line=(a,b,color,width)=>{
      const segment={a,b,width,length:Math.hypot(a.x-b.x,a.y-b.y)};
      if(segment.length>1)visibleSegments++;
      if(color==='#ea783a')tail.push(segment);
      if(color==='#ffb15d'||color==='#fff0c2')sparks.push(segment);
      stroke(a,b,color,width);
     };
     view.effect({...demo.e,life:demo.e.duration*(1-progress)});
     const point=tail[0]?.a,end=tail.at(-1)?.b;
     return {visibleSegments,tailSegments:tail.length,sparkSegments:sparks.length,tailWidth:Math.max(0,...tail.map(s=>s.width)),
      tailLength:point&&end?Math.hypot(end.x-point.x,end.y-point.y):0,tailRise:point&&end?point.y-end.y:0};
    };
    let onBadge,offBadge,early,late;
    images.ricochet=battle160(demo.g,'艾布拉姆斯 · 跳弹','金属撞击声 · 明亮火花 · 渐淡的偏转尾迹',p=>{
     onBadge=p.abramsTank(demo.tank).passiveFeedback.badges.includes('ricochet');
     early=measure(p,.38);
     const later=sheet(100,100).photo;
     later.game={time:demo.tank.ricochetFeedbackUntil,state:{winner:null}};later.project=p.project;
     offBadge=!later.abramsTank(demo.tank).passiveFeedback.badges.includes('ricochet');
     late=measure(later,.67);
    },x+70,z+40);
    const deflected=[main,ifv].every(a=>a.shot&&a.ricochet&&!a.blast&&a.damage===0&&a.splash===0);
    const retained=ordinary.shot&&!ordinary.ricochet&&ordinary.blast&&ordinary.damage>0&&ordinary.splash>0;
    const reflected=Math.abs(e.dx+e.incomingX)<1e-6&&Math.hypot(e.dx,e.dz)>.999;
    const visual={duration:demo.e.duration,early,late,ok:demo.e.duration===.40&&early.sparkSegments>=16&&early.tailSegments===7&&early.tailWidth>=9&&early.tailLength>=65&&late.tailLength>early.tailLength&&late.tailRise>=60};
    return {main,ifv,ordinary,otherTanks,onBadge,offBadge,visibleSegments:early.visibleSegments,reflected,visual,cues,
     ok:deflected&&retained&&otherTanks.every(row=>row.ok)&&reflected&&onBadge&&offBadge&&early.visibleSegments>=8};
   })();
   const remains=(()=>{
    const {g,enemy}=scene();
    const body=enemy(x+60,z),wreck=g.spawnUnit(1,{kind:'tank',x:x-140,z});
    g.killUnit(body);g.killUnit(wreck);
    g.state.time=31;g.updateRemains(31);body.deadTime=33;
    const before=[remainsOpacity(body.deadTime,INFANTRY_CORPSE_DURATION),remainsOpacity(wreck.wreckVisualAge,ARMOR_WRECK_DURATION)];
    g.state.winner=0;g.step(6,{});
    const after=[remainsOpacity(body.deadTime,INFANTRY_CORPSE_DURATION),remainsOpacity(wreck.wreckVisualAge,ARMOR_WRECK_DURATION)];
    const kept=g.units.includes(body)&&g.armorWrecks.includes(wreck),effectsGone=wreck.wreckEffectsAge===16;
    return {before,after,kept,effectsGone,ok:before.join(',')==='0.75,0.25'&&after.join(',')===before.join(',')&&kept&&effectsGone};
   })();
   const thermobaric=(()=>{
    const {g,until,enemy}=scene('Russia'),rules=THERMOBARIC_RULES;
    const areas=[{x:x-720,z:z-110},{x,z:z+200},{x:x+720,z:z-90}],point=areas[0];
    const outerDistance=450;
    const hit=enemy(point.x,point.z),outer=enemy(point.x-outerDistance,point.z),outside=enemy(point.x-rules.RADIUS-15,point.z),ally=enemy(point.x,point.z+15,0);
    const tank=g.spawnUnit(1,{x:point.x,z:point.z,kind:'tank'});tank.hp=tank.maxHp=150000;
    const paid=g.requestSupport(0,'incendiary',{areas}).ok,s=g.supports[0],first=s.areas[0];
    const voiceEvent=g.events.find(e=>e.type==='supportArrived');
    const at=first.impactAt;
    until(first.releaseAt+.15);
    const visibleBomb=s.bombs.some(b=>b.kind==='thermobaric'&&b.h>0&&b.planeId===first.planeId);
    until(at+.09);
    const burstDamage=hit.maxHp-hit.hp,armoredBurst=tank.maxHp-tank.hp,quietBeforeWave=outer.hp===outer.maxHp&&s.impacts===1&&!first.waveStarted;
    const burstLaunch=hit.velocity.h>0&&hit.h>0,burstDisableEnd=tank.disabledUntil;
    let flash;
    images.thermobaricFireball=battle160(g,'苏-34 · 温压弹爆燃','高亮火球 · 爆燃半径 218.5',p=>{flash=drawFactionIncendiaryAirstrike(p,s).bursts.find(b=>b.id===first.burstId);},point.x,point.z+130);
    until(at+.45);
    let effects;
    images.thermobaric=battle160(g,'苏-34 · 温压弹冲击波','冲击前沿推开烟尘 · 最大半径 598',p=>{effects=drawFactionIncendiaryAirstrike(p,s);},point.x,point.z+130);
    const wave=effects.bursts.find(b=>b.id===first.burstId),waveAdvancing=wave?.waveRadius>rules.BURST_RADIUS&&wave.waveRadius<outerDistance&&outer.hp===outer.maxHp;
    until(at+.68);
    const afterWave=[hit,outer,tank].map(u=>u.maxHp-u.hp),waveDamage=rules.WAVE_INFANTRY_DAMAGE*(1-(1-rules.EDGE_DAMAGE_MULTIPLIER)*outerDistance/rules.RADIUS);
    const armorFactor=TANK_RULES.BLAST_MULTIPLIER*.8*rules.VEHICLE_DAMAGE_MULTIPLIER;
    const escort=ABRAMS_PERK_RULES.ESCORT_DAMAGE_MULTIPLIER;
    const firstComplete=first.waveComplete&&Math.abs(afterWave[0]-(rules.BURST_INFANTRY_DAMAGE+rules.WAVE_INFANTRY_DAMAGE)*escort)<1e-6&&Math.abs(afterWave[1]-waveDamage)<1e-6&&Math.abs(afterWave[2]-(rules.BURST_INFANTRY_DAMAGE+rules.WAVE_INFANTRY_DAMAGE)*armorFactor)<1e-6;
    const waveLaunch=outer.velocity.h>0&&outer.h>0;
    const deadline=tank.disabledUntil,disabledAtImpact=Math.abs(burstDisableEnd-at-4)<1e-6&&Math.abs(deadline-at-rules.WAVE_DELAY_SECONDS-4)<1e-6;
    const beforeDrive=tank.x,drive={x:1,fire:true,aim:{x:tank.x+780,z:tank.z}};
    updateTank(g,tank,1/60,drive);
    const held=tank.x===beforeDrive&&!tank.moving&&tank.cannonShots===0&&tank.coaxShots===0&&tank.remoteShots===0;
    const expires=vehicleThermobaricDisabled(tank,deadline-.001)&&!vehicleThermobaricDisabled(tank,deadline);
    until(s.age+s.life+.02);
    const cueEvents=g.events.filter(e=>e.type==='explosion'&&['thermobaric','thermobaricWave'].includes(e.kind));
    const waves=cueEvents.filter(e=>e.kind==='thermobaricWave').length,bursts=cueEvents.filter(e=>e.kind==='thermobaric').length;
    const releases=g.events.filter(e=>e.type==='thermobaricRelease').length;
    const impulses=g.effects.filter(e=>e.type==='cameraShake'&&['thermobaric','thermobaricWave'].includes(e.kind));
    const firstPair=impulses.filter(e=>e.sourceId===first.burstId),view=Object.create(r);
    view.camera={...r.camera,...point,zoom:1};
    let shakePeak=0;
    for(let i=0;i<72;i++){
     const time=at+i/120;
     view.game={time,state:{paused:false,winner:null},effects:firstPair.filter(e=>time>=e.startedAt&&time<e.startedAt+e.duration).map(e=>({...e,life:e.startedAt+e.duration-time}))};
     const shake=view.updateShake();shakePeak=Math.max(shakePeak,Math.hypot(shake.x,shake.y));
    }
    const shakeSettings=firstPair.map(e=>[e.strength,e.duration,e.maxPixels]);
    const shakeOk=impulses.length===6&&JSON.stringify(shakeSettings)==='[[16,0.62,14],[11,0.42,14]]'&&shakePeak>12&&shakePeak<=14+1e-6;
    const clean=g.incendiaryZones.length===0&&g.incendiaryBurning.size===0&&ally.hp===ally.maxHp&&outside.hp===outside.maxHp&&[hit,outer,tank].every((u,i)=>u.maxHp-u.hp===afterWave[i]);
    const edge=scene('Russia').g,raw={areas:[{x:0,z:0},{x:edge.width/2,z:0},{x:edge.width,z:edge.depth}]};
    const pick=normalizeIncendiaryTarget({areas:[raw.areas[0]]},edge,{partial:true,attackPattern:'thermobaric'}).areas[0];
    const edgePaid=edge.requestSupport(0,'incendiary',raw).ok,edgeStrike=edge.supports[0];
    const rings=[];
    images.thermobaricTargeting=battle160(edge,'苏-34 · 温压弹覆盖预览','内圈爆燃 218.5 · 外圈冲击波 598',p=>{
     p.groundRect(pick.x,pick.z,1060,1060,'#32464a','#556c68');
     p.supportTarget={...pick,kind:'incendiary',attackPattern:'thermobaric',radius:rules.RADIUS,areas:[],valid:true};
     const drawRing=p.groundRing.bind(p);p.groundRing=(px,pz,radius,...style)=>{rings.push(radius);drawRing(px,pz,radius,...style);};
     p.targeting();
    },pick.x,pick.z+180);
    const edgeOk=edgePaid&&pick.x===608&&pick.z===608&&edgeStrike.areas[0].x===pick.x&&edgeStrike.areas[0].z===pick.z&&edgeStrike.areas.every(a=>a.radius===598)&&rings.join(',')==='598,218.5';
    const visual={fireball:flash?.fireballRadius,waveRadius:wave?.waveRadius,wavePatches:wave?.wavePatches,plumes:wave?.plumes};
    const visualOk=flash?.flash&&visual.fireball>rules.BURST_RADIUS&&visual.wavePatches>0&&waveAdvancing;
    const coverage={burst:rules.BURST_RADIUS,wave:rules.RADIUS,delay:rules.WAVE_DELAY_SECONDS,expansion:rules.WAVE_SECONDS};
    return {pattern:s.attackPattern,formation:s.planes.map(p=>p.aircraft),visibleBomb,coverage,burstDamage,armoredBurst,visual,afterWave,waves,bursts,releases,shakes:impulses.length,shakeSettings,shakePeak,clean,edge:{point:pick,rings,ok:edgeOk},voiceEvent,cueEvents,burstLaunch,waveLaunch,disabledAtImpact,held,expires,
     ok:paid&&g.state.support.spent[0]===300&&g.state.support.readyAt[0].incendiary===65&&s.attackPattern==='thermobaric'&&s.planes.length===3&&s.planes.every(p=>p.aircraft==='Su-34')&&visibleBomb&&Math.abs(burstDamage-rules.BURST_INFANTRY_DAMAGE*escort)<1e-6&&Math.abs(armoredBurst-rules.BURST_INFANTRY_DAMAGE*armorFactor)<1e-6&&quietBeforeWave&&firstComplete&&waves===3&&bursts===3&&releases===3&&shakeOk&&clean&&edgeOk&&visualOk};
   })();
   return {images,badges,health,typhoon,rafale,bmpt,cv90,leopard,ricochet,remains,thermobaric,audioEvents,ok:badges.every(v=>v.ok)&&typhoon.ok&&rafale.ok};
  })()`);
  const {images:images160,audioEvents:europeAirEvents164,...battlefieldFeedback160}=capture160;
  for(const [key,name] of [['badges','vehicle-passive-badges.png'],['typhoon','typhoon-cluster-strike.png'],['rafale','rafale-guided-strike.png'],['bmpt','bmpt-autocannon-trail.png'],['cv90','cv90-cannon-trail.png'],['leopard','leopard-cannon-trail.png'],['ricochet','abrams-ricochet.png'],['thermobaric','su34-thermobaric-strike.png'],['thermobaricFireball','su34-thermobaric-fireball.png'],['thermobaricTargeting','su34-thermobaric-targeting.png']]){
   const image=images160[key];if(image)fs.writeFileSync(path.join(testOutput,name),Buffer.from(image.slice(image.indexOf(',')+1),'base64'));
  }
  const cards161=await window.webContents.executeJavaScript(`(async()=>{
   const form=document.querySelector('#config-form');form.elements.mode.value='Battle';form.elements.leftFaction.value='Europe';form.elements.rightFaction.value='US';form.elements.playerTeam.value='0';form.requestSubmit();
   document.querySelector('#support-open').onclick();
   const dialog=document.querySelector('#support-menu');
   if(!dialog.open)return {ok:false};
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const stats=Object.fromEntries(['a10','incendiary','armor','tank'].map(k=>[k,dialog.querySelector('.support-card[data-kind="'+k+'"] small')?.textContent??'']));
   const detail=key=>dialog.querySelector('.support-card[data-kind="'+key+'"] p')?.textContent??'';
   const targeting=stats.incendiary.includes('2000')&&stats.incendiary.includes('载具伤害 ×2')&&detail('incendiary').includes('分散锁定')&&detail('incendiary').includes('坦克和装甲车');
   const scatter=detail('a10').includes('随机散落'),shake=['a10','incendiary'].every(key=>detail(key).includes('震屏'));
   return {stats,targeting,scatter,shake,ok:stats.a10.includes('168 枚子弹药')&&stats.a10.includes('250')&&stats.a10.includes('435')&&stats.a10.includes('2200 × 1150')&&stats.incendiary.includes('1464')&&stats.incendiary.includes('415')&&stats.incendiary.includes('285')&&stats.armor.includes('3240')&&stats.tank.includes('5000')&&targeting&&scatter&&shake};
  })()`,true);
  if(cards161.ok)fs.writeFileSync(path.join(testOutput,'europe-air-support-cards.png'),(await window.webContents.capturePage()).toPNG());
  const forcefieldUI180=await window.webContents.executeJavaScript(`(async()=>{
   const g=__game,r=__renderer,menu=document.querySelector('#support-menu'),card=menu.querySelector('[data-kind="missile"]');
   if(!menu.open||!card||!g.player)return {ok:false};
   g.state.support.points[0]=80;
   document.querySelector('#close-support').click();
   if(!document.querySelector('#support-open').onclick())return {ok:false};
   const current=menu.querySelector('[data-kind="missile"]'),button=current.querySelector('button[data-support]');
   const label=current.querySelector('h3').textContent,detail=current.querySelector('small').textContent;
   const description=current.querySelector('p').textContent,overflowCopy=description.includes('超过剩余护盾值')&&description.includes('挡下整次伤害');
   const action=button.textContent,enabled=!button.disabled;
   button.click();g.state.paused=true;
   const player=g.player,immediate=!menu.open&&!r.supportTarget&&g.state.support.spent[0]===80&&player.forcefield?.hp===player.maxHp*.1;
   const health=document.querySelector('#health-text'),expected='护盾 '+Math.ceil(player.maxHp*.1);
   for(let i=0;i<16&&!health.textContent.includes(expected);i++)await new Promise(requestAnimationFrame);
   const display=health.textContent.includes(expected),notice=document.querySelector('#battle-feed').textContent.includes('本方呼叫力场护盾');
   return {label,detail,action,enabled,immediate,display,notice,overflowCopy,hp:player.forcefield?.hp,
    ok:label==='力场护盾'&&detail.includes('10%')&&detail.includes('25 秒')&&action==='部署力场护盾'&&enabled&&immediate&&display&&notice&&overflowCopy};
  })()`,true);
  if(forcefieldUI180.ok)fs.writeFileSync(path.join(testOutput,'forcefield-hud.png'),(await window.webContents.capturePage()).toPNG());
  const roofStations180=await window.webContents.executeJavaScript(`(async()=>{
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js'),r=__renderer;
   const canvas=document.createElement('canvas');canvas.width=420;canvas.height=250;
   const photo=Object.create(r),x=950,z=610;
   Object.assign(photo,{ctx:canvas.getContext('2d'),width:420,height:250,pixelStep:1,project:(wx,wz,h=0)=>({x:211+(wx-x)*.8,y:199+((wz-z)*.68-h)*.8,scale:.8})});
   const sample=(draw,slot,supportFaction)=>{
    const hull={x,z,team:0,id:48,direction:1,hp:2500,maxHp:2500,trackDistance:0,supportFaction};
    const poses=[-1,1].flatMap(turret=>[-1,1].map(barrel=>{
     const cannon={x,z,aimX:x+turret*700,aimZ:z-220},weapon={x:x-18,z,aimX:x+barrel*300,aimZ:z+barrel*350};
     const art=draw(photo,{...hull,cannon,[slot]:weapon}),mount=art.roofBarrel;
     const seated=mount.seatOverlap>=24&&mount.root.x===mount.seat.x&&mount.root.y<mount.seat.y;
     const orientation=art.turret.facing===turret&&Math.sign(mount.muzzle.x-mount.root.x)===barrel&&Math.sign(mount.muzzle.y-mount.root.y)===barrel;
     const physical=art.remote??art.mg;
     return {model:art.model,turret,barrel,seat:mount.seat,root:mount.root,overlap:mount.seatOverlap,seated,orientation,
      sameMuzzle:physical.muzzle.x===mount.physicalMuzzle.x&&physical.muzzle.y===mount.physicalMuzzle.y};
    }));
    const fixed=[0,2].every(i=>poses[i].root.x===poses[i+1].root.x&&poses[i].root.y===poses[i+1].root.y);
    return {model:poses[0].model,poses,fixed,ok:fixed&&poses.every(p=>p.seated&&p.orientation&&p.sameMuzzle)};
   };
   return [sample(drawFactionTank,'remote','us'),sample(drawFactionBradley,'machineGun','us'),sample(drawFactionTank,'remote','ru'),
    sample(drawFactionTank,'remote','eu'),sample(drawFactionBradley,'machineGun','eu')];
  })()`);
  const forcefieldAndTurrets180={forcefield:forcefieldRules180,ui:forcefieldUI180,leopard:leopardRally180,roof:roofStations180,
   ok:forcefieldRules180.every(row=>row.ok)&&forcefieldUI180.ok&&leopardRally180.every(row=>row.ok)&&roofStations180.length===5&&roofStations180.every(row=>row.ok)};
  const shieldCapture181=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{FORCEFIELD_BREAK_AUDIO:sound}=await import('./audio.js');
   const g=new Game({mode:'Battle',leftFaction:'Europe',rightFaction:'US',playerTeam:0,seed:18121});
   g.units=[];g.covers=[];g.events=[];g.state.time=4;
   const worldX=1400,z=620,unit=g.spawnUnit(0,{x:worldX,z,faction:'Europe'}),attacker=g.spawnUnit(1,{x:worldX+260,z});
   g.state.support.points[0]=80;
   const called=g.requestSupport(0,'missile');
   if(!called.ok||!(unit.forcefield?.hp>0))return {ok:false};
   const canvas=document.createElement('canvas');canvas.width=1020;canvas.height=425;
   const ctx=canvas.getContext('2d'),view=Object.create(__renderer),shapes=[];
   const paint=__renderer.poly;
   Object.assign(view,{ctx,game:g,width:canvas.width,height:canvas.height,pixelStep:1,clock:0,boxes:[],
    poly(points,fill,stroke){shapes.push({points,fill,stroke});return paint.call(this,points,fill,stroke);}});
   ctx.imageSmoothingEnabled=false;ctx.fillStyle='#152527';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.font='bold 28px sans-serif';ctx.fillStyle='#dce7dc';ctx.fillText('欧洲联军 · 力场护盾',20,40);
   const panel=(i,title,detail)=>{
    const left=20+i*333;
    ctx.fillStyle='#24383a';ctx.fillRect(left,64,314,342);
    ctx.fillStyle='#bde6dc';ctx.font='bold 21px sans-serif';ctx.fillText(title,left+19,98);
    ctx.fillStyle='#8eb2a9';ctx.font='14px sans-serif';ctx.fillText(detail,left+20,123);
    view.project=(x,depth,h=0)=>({x:left+157+(x-worldX)*1.75,y:337+((depth-z)*.68-h)*1.75,scale:1.75});
    const y=348;ctx.fillStyle='#425858';ctx.fillRect(left+15,y,284,1);
    view.unit(unit);
   };
   panel(0,'护盾待命','护盾值来自自身最大生命值');
   const noFlash=shapes.every(s=>s.stroke!=='#e4fff6');
   const startingHp=unit.hp;
   g.events=[];g.effects=[];g.state.time=4.1;
   const first=g.hit(unit,unit.forcefield.hp/2,{attacker});
   const nonlethal=first===0&&unit.hp===startingHp&&unit.forcefield.hitAt===g.time&&unit.forcefield.hp>0&&g.events.length===0;
   panel(1,'受击闪光','外缘瞬间转为白青色');
   const flashed=shapes.some(s=>s.stroke==='#e4fff6');
   g.state.time=4.25;shapes.length=0;
   view.forcefield(unit,{x:720,y:170,w:40,h:60});
   const flashExpired=shapes.every(s=>s.stroke!=='#e4fff6');
   const stopped=g.hit(unit,unit.forcefield.hp+12,{attacker,kind:'blast'});
   const broke=g.effects.filter(e=>e.type==='forcefieldBreak'),events=g.events.filter(e=>e.type==='forcefieldBreak');
   const guarded=stopped===0&&unit.hp===startingHp&&unit.forcefield?.hp===0&&broke.length===1&&events.length===1&&events[0].lethal===false;
   panel(2,'破碎','护盾耗尽，挡下这一击');
   const before=shapes.length;
   if(broke.length)view.effect({...broke[0],life:broke[0].duration-.10});
   const shards=shapes.slice(before).filter(s=>s.fill&&s.points.length===3).length;
   g.random=()=>0;const next=g.hit(unit,startingHp+1,{attacker});
   const once=next===startingHp&&unit.hp===0&&g.events.filter(e=>e.type==='forcefieldBreak').length===1;
   const context=new AudioContext(),probe=new __audio.constructor();await context.resume();
   probe.context=context;probe.output=context.createGain();probe.output.gain.value=0;probe.output.connect(context.destination);
   const gains=[],createGain=context.createGain.bind(context);context.createGain=()=>{const gain=createGain();gains.push(gain);return gain;};
   const near=await probe.handle(events,{x:worldX,z}),far=await probe.handle(events,{x:worldX-sound.audibleRange/2,z});
   const buffer=probe.buffers.get('forcefieldBreak');let peak=0;
   for(const value of buffer?.getChannelData(0)??[])peak=Math.max(peak,Math.abs(value));
   const spatial=gains.length===2&&Math.abs(gains[0].gain.value-sound.gain)<1e-6&&Math.abs(gains[1].gain.value-sound.gain*.5)<1e-6;
   const audible=near.length===1&&near[0]&&far[0]&&Math.abs(buffer?.duration-sound.duration)<.001&&peak>.15&&peak<1&&spatial;
   await context.close();
   return {nonlethal,noFlash,flashed,flashExpired,guarded,once,shards,audible,spatial,peak,image:canvas.toDataURL('image/png'),
    ok:nonlethal&&noFlash&&flashed&&flashExpired&&guarded&&once&&shards>=14&&audible};
  })()`,true);
  const {image:shieldImage181,...shieldEffects181}=shieldCapture181;
  if(shieldImage181)fs.writeFileSync(path.join(testOutput,'forcefield-shatter.png'),Buffer.from(shieldImage181.slice(shieldImage181.indexOf(',')+1),'base64'));
  const forcefieldShatterAndBmpt181={shield:shieldEffects181,bmpt:bmptOverhaul153.cases,
   ok:shieldEffects181.ok&&bmptOverhaul153.ok};
  const forcefieldOverflow182={cases:forcefieldRules180,card:forcefieldUI180.overflowCopy,feedback:shieldEffects181,
   ok:forcefieldRules180.every(row=>row.ok)&&forcefieldUI180.overflowCopy&&shieldEffects181.ok};
  const mountCapture183=await window.webContents.executeJavaScript(`(async()=>{
   const {BMPT_AUTOCANNON_MOUNTS,constrainedVehicleAim}=await import('./vehicle-aim.js');
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const canvas=document.createElement('canvas');canvas.width=1380;canvas.height=754;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#1b2b2d';ctx.fillRect(0,0,1380,754);
   const probe=document.createElement('canvas').getContext('2d');
   const photo=Object.create(__renderer),time=22,x=900,z=610,scale=1;
   Object.assign(photo,{ctx:probe,width:1380,height:754,pixelStep:1,game:{time,state:{winner:null}},clock:time,armorMuzzles:new Map()});
   const label=(title,x,y)=>{ctx.textAlign='center';ctx.fillStyle='#e3ddc8';ctx.font='bold 23px sans-serif';ctx.fillText(title,x,y);};
   const project=(px,py)=>{photo.project=(wx,wz,h=0)=>({x:px+(wx-x)*scale,y:py+((wz-z)*.68-h)*scale,scale});};
   const barrel=(facing,pitch,wz=z)=>({x,z:wz,aimHeading:(facing<0?Math.PI:0)+facing*pitch,aimX:x+facing*600,aimZ:wz+pitch*600,facing});
   const hull=(id,facing,supportFaction)=>({id,x,z,team:facing===1?0:1,direction:facing,hp:2500,maxHp:2500,trackDistance:0,supportFaction});
   const near=(a,b)=>Math.abs(a-b)<1e-6;
   const same=(a,b)=>!!a&&!!b&&near(a.x,b.x)&&near(a.y,b.y);
   const bmptUnit=(id,facing,targetPitch,fired)=>({...hull(id,facing,'ru'),autocannons:BMPT_AUTOCANNON_MOUNTS.map((mount,i)=>{
    const actor={...mount,weapon:'BMPTAutocannon',x,z:z+mount.zOffset,facing};
    const aim=constrainedVehicleAim(actor,{x:x+facing*600,z:actor.z+targetPitch*600});
    return {...actor,aimX:aim.x,aimZ:aim.z,aimHeading:(facing<0?Math.PI:0)+facing*aim.angle,lastShotAt:fired===i?time:undefined};
   })});
   const bmptPose=(id,facing,pitch,fired)=>photo.armoredVehicle(bmptUnit(id,facing,pitch,fired));
   const bmpt=[1,-1].map((facing,row)=>{
    const py=164+row*213;
    photo.ctx=probe;project(234,py);
    const poses=[-2,0,2].map(p=>bmptPose(70+row,facing,p));
    const fired=[0,1].map(id=>bmptPose(70+row,facing,0,id));
    const {visibleCannonRoot:root}=poses[1],artScale=scale*2.4*poses[1].visualScale;
    const inset=14-(root.x-photo.snap(234))/(facing*artScale);
    const extension=art=>Math.hypot(art.visibleCannonTip.x-root.x,art.visibleCannonTip.y-root.y);
    const stable=[...poses,...fired].every(art=>same(art.visibleCannonRoot,root));
    const pitch=poses.map(art=>{const dy=art.visibleCannonTip.y-root.y;return near(dy,0)?0:Math.sign(dy);});
    const elevations=poses.map(art=>-Math.atan2(art.visibleCannonTip.y-root.y,Math.abs(art.visibleCannonTip.x-root.x))*180/Math.PI);
    const limits=elevations.every((value,i)=>near(value,[30,0,-15][i]));
    const recoil=fired.every((art,i)=>art.visibleCannonActor===i&&art.visibleCannonBarrels===1&&extension(art)<extension(poses[1]));
    const registered=same(photo.armorMuzzles.get(70+row).BMPTAutocannon,fired[1].visibleCannonTip);
    photo.ctx=ctx;
    for(const [col,p] of [-2,0,2].entries()){
     const px=234+col*456;project(px,py);
     drawFactionBradley(photo,bmptUnit(70+row,facing,p));
     label(['BMPT · 仰角 30°','BMPT · 水平','BMPT · 俯角 15°'][col],px,py+65);
    }
    return {facing,inset,stable,pitch,elevations,limits,recoil,registered,ok:near(inset,17)&&stable&&limits&&pitch.join()=== '-1,0,1'&&recoil&&registered};
   });
   const roof=[['us',396,4],['eu',1006,11]].map(([faction,px,expected],i)=>{
    photo.ctx=probe;project(px,636);
    const poses=[-1,1].map(facing=>{
     const v=hull(80+i,facing,faction),art=photo.abramsTank({...v,cannon:barrel(facing,0),remote:barrel(facing,0)});
     const {root,seat,muzzle,seatOverlap,physicalMuzzle}=art.roofBarrel;
     const rise=(seat.y-root.y)/(scale*2.4*art.visualScale);
     const registered=same(photo.armorMuzzles.get(v.id).AbramsRemote,muzzle);
     return {model:art.model,facing,rise,seatOverlap,registered,ok:near(rise,expected)&&seatOverlap>=24&&registered&&same(art.remote.muzzle,physicalMuzzle)};
    });
    const v=hull(80+i,1,faction);
    photo.ctx=ctx;
    drawFactionTank(photo,{...v,cannon:barrel(1,0),remote:barrel(1,0)});
    label(i===0?'艾布拉姆斯 · 遥控机枪':'豹 2 · 遥控机枪',px,728);
    return {model:poses[0].model,poses,ok:poses.every(row=>row.ok)};
   });
   return {bmpt,roof,image:canvas.toDataURL('image/png'),ok:bmpt.every(row=>row.ok)&&roof.every(row=>row.ok)};
  })()`);
  const {image:mountImage183,...weaponMounts183}=mountCapture183;
  if(mountImage183)fs.writeFileSync(path.join(testOutput,'weapon-mounts.png'),Buffer.from(mountImage183.slice(mountImage183.indexOf(',')+1),'base64'));
  const bmptAndAbrams184={mounts:weaponMounts183,cadence:bmptOverhaul153.cases,
   ok:weaponMounts183.ok&&bmptOverhaul153.ok};
  const armorAndAirstrike161={health:capture160.health,typhoon:capture160.typhoon,rafale:capture160.rafale,cards:cards161,
   ok:capture160.health.length===6&&capture160.health.every(v=>v.ok)&&capture160.typhoon.ok&&capture160.rafale.ok&&cards161.ok};
  const europeAirRelease162={typhoon:capture160.typhoon,rafale:capture160.rafale,cards:cards161,ok:armorAndAirstrike161.ok};
  const europeAirTargeting163={typhoon:capture160.typhoon,rafale:capture160.rafale,cards:cards161,ok:europeAirRelease162.ok};
  const cues164=await window.webContents.executeJavaScript(`(async()=>{
   const context=new AudioContext();await context.resume();
   const probe=new __audio.constructor(),events=${JSON.stringify(europeAirEvents164)},listener={x:2340,z:800};
   probe.context=context;probe.output=context.createGain();probe.output.gain.value=0;probe.output.connect(context.destination);
   probe.effectsOutput=context.createGain();probe.effectsOutput.connect(probe.output);probe.setEffectsVolume(.35);
   const gains=[],createGain=context.createGain.bind(context);context.createGain=()=>{const gain=createGain();gains.push(gain);return gain;};
   const voices=await probe.handle(events,listener),names=['typhoonClusterSeparation','rafaleMissileLaunch'];
   const samples=names.map(name=>{
    const buffer=probe.buffers.get(name),data=buffer?.getChannelData(0);
    let peak=0;for(const value of data??[])peak=Math.max(peak,Math.abs(value));
    return {name,duration:buffer?.duration??0,peak};
   });
   const cueGains=gains.map(node=>node.gain.value),gainsAtLaunch=cueGains.slice(4),mixed=Math.abs(probe.effectsOutput.gain.value-.35)<1e-6;
   probe.enabled=false;const muted=(await probe.handle(events.slice(0,1),listener)).every(voice=>!voice);
   await context.close();
   const separations=events.filter(e=>e.type==='typhoonClusterBurst').length,launches=events.filter(e=>e.type==='missileLaunch'&&e.kind==='rafaleMissile').length;
   const sounding=samples.every(s=>s.peak>.08&&s.peak<=1)&&Math.abs(samples[0].duration-.205)<.002&&Math.abs(samples[1].duration-.22)<.002;
   const launchAudible=gainsAtLaunch.length===18&&gainsAtLaunch.every(g=>g>.5&&g<1.2);
   const gainsIncreased=events.every((e,i)=>{
    const separation=e.type==='typhoonClusterBurst',range=separation?2950:3900,gain=separation?1.95:1.56;
    return Math.abs(cueGains[i]-gain*Math.max(.055,1-Math.hypot(e.x-listener.x,e.z-listener.z)/range))<1e-6;
   });
   return {separations,launches,samples,gainsAtLaunch,gainsAtSeparation:cueGains.slice(0,4),gainsIncreased,mixed,muted,ok:separations===4&&launches===18&&voices.length===22&&voices.every(Boolean)&&sounding&&launchAudible&&gainsIncreased&&mixed&&muted};
  })()`,true);
  const europeAirAudio164={typhoon:capture160.typhoon,rafale:capture160.rafale,cards:cards161,audio:cues164,ok:europeAirTargeting163.ok&&cues164.ok};
  const bmptFocus=passiveCombat159.cases.find(c=>c.vehicle==='BMPT');
  const airAndBmpt165={audio:cues164,rafaleSmoke:capture160.rafale.smoke,bmpt:capture160.bmpt,bmptFocus,ok:europeAirAudio164.ok&&capture160.rafale.smoke.ok&&capture160.bmpt.ok&&bmptFocus?.ok};
  const leopard166=passiveCombat159.cases.find(c=>c.vehicle==='Leopard 2'),cv90166=passiveCombat159.cases.find(c=>c.vehicle==='CV90');
  const europeCards166=Object.fromEntries(factionMenu150.passives.filter(c=>c.faction==='Europe').map(c=>[c.kind,c.value]));
  const europeArmor166={leopard:leopard166,cv90:cv90166,cards:europeCards166,ok:leopard166?.ok&&cv90166?.ok&&europeCards166.tank?.includes('主炮射速提高 20%')&&europeCards166.armor?.includes('主炮的散布增长速度及散布上限均降低 25%')};
  const abrams167=passiveCombat159.cases.find(c=>c.vehicle==='Abrams'),bradley167=passiveCombat159.cases.find(c=>c.vehicle==='Bradley');
  const usCards167=Object.fromEntries(factionMenu150.passives.filter(c=>c.faction==='US').map(c=>[c.kind,c.value]));
  const eraBadge167=capture160.badges.find(b=>b.key==='repair');
  const usArmor167={abrams:abrams167,bradley:bradley167,cards:usCards167,badge:eraBadge167,
   ok:abrams167?.ok&&bradley167?.ok&&usCards167.tank?.includes('爆反装甲')&&usCards167.tank?.includes('生命值达到 60% 即生效，受到的伤害降低 20%')&&usCards167.armor?.includes('主炮射速提高 15%')&&eraBadge167?.ok&&eraBadge167.active.badges.join(',')==='repair,reactiveArmor'&&eraBadge167.ended.badges.length===0};
  const t90168=passiveCombat159.cases.find(c=>c.vehicle==='T-90M'),bmpt168=passiveCombat159.cases.find(c=>c.vehicle==='BMPT');
  const russianCards168=Object.fromEntries(factionMenu150.passives.filter(c=>c.faction==='Russia').map(c=>[c.kind,c.value]));
  const cv90Card168=factionMenu150.armorDescriptions.Europe,projectiles168=passiveCombat159.projectileCases;
  const vehicleBalance168={t90:t90168,bmpt:bmpt168,bradley:bradley167.spreads,projectileCases:projectiles168,
   cards:{russian:russianCards168,bradley:usCards167.armor,cv90:cv90Card168},
   ok:t90168.ok&&bmpt168.ok&&bradley167.ok&&projectiles168.length===4&&projectiles168.every(p=>p.ok)&&russianCards168.tank.includes('移速降低 25%，持续 3 秒')&&russianCards168.armor.includes('停火超过 1.5 秒后重置')&&usCards167.armor.includes('散布上限全程提高 25%')&&cv90Card168.includes('主炮弹速为战车基础值的 2.1 倍，射程延长 25%，射速提高 25%')};
  const {voiceEvent:su34Voice169,cueEvents:su34Cues169,...thermobaric169}=capture160.thermobaric;
  const thermobaricAudio169=await window.webContents.executeJavaScript(`(async()=>{
   await __audio.ready;
   const context=new AudioContext();await context.resume();
   const probe=new __audio.constructor(),events=${JSON.stringify(su34Cues169.slice(0,2))},arrival=${JSON.stringify(su34Voice169)};
   probe.context=context;probe.buffers=__audio.buffers;probe.output=context.createGain();probe.output.gain.value=0;probe.output.connect(context.destination);
   probe.radio.setReceiverTeam(0);const oldClipSkipped=(await probe.handle([arrival]))[0]===false;
   const gains=[],sources=[],createGain=context.createGain.bind(context),createSource=context.createBufferSource.bind(context);
   context.createGain=()=>{const node=createGain();gains.push(node);return node;};
   context.createBufferSource=()=>{const node=createSource();sources.push(node);return node;};
   const listener={x:events[0].x,z:events[0].z};
   events.push({...events[1],x:listener.x+2000,z:listener.z});
   const played=await probe.handle(events,listener);
   const levels=gains.map(n=>n.gain.value),rates=sources.map(n=>n.playbackRate.value);
   await context.close();
   const expectedLevels=[9,5.2,5.2*(1-2000/2300)],expectedRates=[.92,.68,.68];
   return {oldClipSkipped,played,levels,rates,ok:oldClipSkipped&&played.length===3&&played.every(Boolean)&&levels.every((n,i)=>Math.abs(n-expectedLevels[i])<1e-6)&&rates.every((n,i)=>Math.abs(n-expectedRates[i])<1e-6)};
  })()`,true);
  const russianStrike169=factionMenu150.strikeCards.Russia;
  const updatedCards169=factionMenu150.cards.Russia.incendiary.includes('苏-34 温压弹空袭')&&['爆燃半径 218.5','冲击半径 598'].every(fact=>russianStrike169.detail.includes(fact))&&russianStrike169.description.includes('冲击波')&&factionMenu150.strikeCards.US.detail.includes('火区 16 秒')&&russianCards168.tank.includes('主炮爆炸半径 200，对载具伤害提高 30%')&&factionMenu150.armorDescriptions.Russia.includes('优先攻击敌方载具');
  const armorAndThermobaric169={t90:t90168,bmpt:bmpt168,cv90:capture160.cv90,thermobaric:thermobaric169,audio:thermobaricAudio169,cards:russianStrike169,
   ok:t90168.ok&&bmpt168.ok&&capture160.cv90.ok&&thermobaric169.ok&&thermobaricAudio169.ok&&updatedCards169};
  const thermobaricPolish170={strike:thermobaric169,audio:thermobaricAudio169,cards:russianStrike169,
   ok:thermobaric169.ok&&thermobaricAudio169.ok&&updatedCards169};
  const armorEffects171={thermobaric:thermobaric169,leopard:capture160.leopard,remains:capture160.remains,
   ok:thermobaricPolish170.ok&&thermobaric169.coverage.wave===598&&thermobaric169.burstDamage===272&&thermobaric169.afterWave[0]===935&&thermobaric169.afterWave[2]===1320&&thermobaric169.burstLaunch&&thermobaric169.waveLaunch&&thermobaric169.disabledAtImpact&&thermobaric169.held&&thermobaric169.expires&&['载具伤害 ×3','失能 4 秒'].every(fact=>russianStrike169.detail.includes(fact))&&capture160.leopard.ok&&capture160.remains.ok};
  const tankDefense172={repair:repairingTank148,ricochet:capture160.ricochet,
   ok:tankReverseWelding149.ok&&repairingTank148.parkedFiring&&capture160.ricochet.ok&&usCards167.tank.includes('15% 概率弹开炮弹')};
  const tankDefenseCards179={us:usCards167.tank,ru:russianCards168.tank,eu:europeCards166.tank};
  const tankHandoffRicochet179={handoffs:rallyHandoff179,ricochet:capture160.ricochet,cards:tankDefenseCards179,
   ok:rallyHandoff179.every(row=>row.ok)&&capture160.ricochet.ok&&tankDefenseCards179.us.includes('有 15% 概率弹开炮弹')
    &&tankDefenseCards179.ru.includes('有 5% 概率弹开炮弹')&&tankDefenseCards179.eu.includes('有 5% 概率弹开炮弹')};
  const ricochetAudio173=await window.webContents.executeJavaScript(`(async()=>{
   const events=${JSON.stringify(capture160.ricochet.cues??[])};
   const event=events.find(e=>e.type==='armorRicochet');
   if(!event)return {ok:false};
   const {RICOCHET_AUDIO:rules}=await import('./audio.js'),context=new AudioContext(),probe=new __audio.constructor();
   await context.resume();
   probe.context=context;
   probe.output=context.createGain();
   probe.output.gain.value=0;
   probe.output.connect(context.destination);
   probe.effectsOutput=context.createGain();
   probe.setEffectsVolume(.32);
   probe.effectsOutput.connect(probe.output);
   const gains=[],sources=[];
   const createGain=context.createGain.bind(context),createSource=context.createBufferSource.bind(context);
   context.createGain=()=>{const node=createGain();gains.push(node);return node;};
   context.createBufferSource=()=>{const node=createSource();sources.push(node);return node;};
   const near=await probe.handle(events,event),buffer=probe.buffers.get('armorRicochet');
   const far=await probe.handle(events,{x:event.x-rules.audibleRange/2,z:event.z});
   const data=buffer?.getChannelData(0)??[],duration=buffer?.duration??0,rate=buffer?.sampleRate??context.sampleRate;
   const peak=(start,end)=>{
    let magnitude=0;
    for(let i=Math.floor(start*rate);i<Math.min(data.length,Math.floor(end*rate));i++)magnitude=Math.max(magnitude,Math.abs(data[i]));
    return magnitude;
   };
   const hit=peak(0,.032),ring=peak(.032,.15),end=peak(.19,.23);
   const levels=gains.map(n=>n.gain.value),cached=!!buffer&&sources.length===2&&sources.every(s=>s.buffer===buffer);
   const mixed=Math.abs(probe.effectsOutput.gain.value-.32)<1e-6;
   probe.enabled=false;
   const muted=await probe.handle(events,event);
   await context.close();
   return {near,far,muted,duration,hit,ring,end,levels,cached,mixed,
    ok:events.length===2&&near.join(',')==='true'&&far.join(',')==='true'&&muted.join(',')==='false'&&cached&&mixed
     &&Math.abs(duration-.23)<.001&&hit>.18&&hit<=1&&ring>.02&&end<ring*.4
     &&Math.abs(levels[0]-rules.gain)<1e-6&&Math.abs(levels[1]-rules.gain/2)<1e-6};
  })()`,true);
  const ricochetFeedback173={visual:capture160.ricochet.visual,audio:ricochetAudio173,
   ok:tankDefense172.ok&&capture160.ricochet.visual?.ok&&ricochetAudio173.ok};
  const armorMode185=await window.webContents.executeJavaScript(`(async()=>{
   const {tankSupportCount}=await import('./tactical-support.js');
   const $=selector=>document.querySelector(selector),mode=$('#mode'),form=$('#config-form');
   $('#setup').click();
   mode.value='ArmorConflict';
   mode.dispatchEvent(new Event('change',{bubbles:true}));
   const description=$('#mode-description').textContent;
   const mapPickerRestores=()=>{$('#map').value='4';mode.value='Battle';mode.dispatchEvent(new Event('change',{bubbles:true}));const available=!$('#map').disabled&&!$('#battle-map-field').hidden&&$('#map').value==='4'&&$('[data-armor-setup]').hidden;mode.value='ArmorConflict';mode.dispatchEvent(new Event('change',{bubbles:true}));return available&&$('#map').value==='4';};
   const separateMapUI=mapPickerRestores()&&$('#map').disabled&&$('#battle-map-field').hidden&&!$('[data-armor-setup]').hidden&&!$('#armor-map').disabled&&$('#armor-map').selectedOptions[0]?.textContent==='赤铁铸造场'&&[...$('#armor-map').options].map(option=>option.textContent).join()==='赤铁铸造场,双闸干渠,风蚀采石场'&&$('#armor-map-size').textContent.includes('7100 × 3280');
   const setup=mode.selectedOptions[0]?.textContent==='装甲冲突'&&separateMapUI
    &&[...form.querySelectorAll('[data-battle-setup]:not(#battle-map-field)')].every(field=>!field.hidden)
    &&[...form.querySelectorAll('[data-monster-setup]')].every(field=>field.hidden);
   $('#map').value='1';$('#player-team').value='0';$('#left-faction').value='Russia';$('#right-faction').value='US';$('#weapon').value='AK';
   form.requestSubmit();
   const g=__game,hero=g.player,point={x:g.width/2,z:g.depth/2},teams=[0,1];
   g.state.paused=true;
   const infantry=teams.map(team=>g.units.filter(u=>u.kind==='human'&&u.team===team).length);
   const inherited=g.state.mode==='ArmorConflict'&&!g.coalition&&g.map.id===10&&infantry.join()==='32,32'&&g.state.reserves.every(n=>n===Infinity);
   const startingTanks=teams.map(team=>g.units.filter(u=>u.kind==='tank'&&u.team===team));
   const free=startingTanks.every(models=>models.length===2&&models.every(v=>!v.player)&&models[0].z!==models[1].z)
    &&g.state.support.points.every(n=>n===0)&&g.state.support.spent.every(n=>n===0)&&g.state.support.pending.length===0;
   const ordinary=g.units.find(u=>u.team===1&&u.kind==='human'),heavy=g.spawnUnit(1,{supportRole:'heavy',...point});
   for(const u of [ordinary,heavy]){g.downUnit(u,hero);g.killUnit(u,hero);}
   const points=g.events.filter(e=>e.type==='supportPoints').map(e=>[e.reason,e.amount]);
   const rewards=points.flat().join()==='down,10,kill,20,down,50,kill,100'&&g.state.support.earned.join()==='180,0';
   g.state.support.points=[4000,4000];
   const armor=teams.map(team=>{
    const call=g.requestSupport(team,'armor',point),cars=g.supports.filter(v=>v.kind==='armor'&&v.team===team);
    const notifications=g.events.filter(e=>e.type==='supportArrived'&&e.kind==='armor'&&e.team===team);
    return call.ok&&call.supportCount===2&&call.supportIds.join()===cars.map(v=>v.id).join()&&cars.length===2
     &&cars[0].z!==cars[1].z&&cars[0].cannon.id!==cars[1].cannon.id&&notifications.length===1&&g.state.support.readyAt[team].armor===35;
   });
   const tankCalls=teams.map(team=>g.requestSupport(team,'tank',point).ok&&g.state.support.readyAt[team].tank===60);
   g.state.time=60;
   const counts=teams.map(team=>tankSupportCount(g,team));
   const capped=teams.map(team=>!g.requestSupport(team,'tank',point).ok);
   $('#support-open').click();
   const tank=$('.support-card[data-kind="tank"]'),vehicle=$('.support-card[data-kind="armor"]');
   const status=tank?.querySelector('.support-status')?.textContent??'';
   const tankDetail=tank?.querySelector('small')?.textContent??'',armorDetail=vehicle?.querySelector('small')?.textContent??'';
   const rewardNote=$('#support-reward-note').textContent;
   const priorityUI=[tank,vehicle].every(card=>{
    const input=card?.querySelector('input[data-auto-support]');
    return input?.checked&&input.disabled&&input.parentElement.textContent.includes('AI 优先呼叫');
   });
   const nuclearCard=$('.support-card[data-kind="nuke"] button[data-support="nuke"]')?.textContent.includes('10 秒引爆')&&!g.state.nuclearStrike;
   const cards=$('#support-menu').open&&tank?.querySelector('button[data-support="tank"]')?.disabled&&nuclearCard
    &&status.includes('3 / 3')&&status.includes('待入场 1')&&tankDetail.includes('冷却 60 秒')&&armorDetail.includes('冷却 35 秒')&&armorDetail.includes('机炮弹速 3906.25')
    &&rewardNote.includes('士兵 10／20 · 重甲兵 50／100')&&armorDetail.includes('每次最多 2 辆')&&tankDetail.includes('每次最多 2 辆')&&priorityUI
    &&tank?.querySelector('button[data-support="tank"]')?.textContent==='指定坦克部署点'&&tankDetail.includes('入场后自由机动')
    &&vehicle?.querySelector('button[data-support="armor"]')?.textContent==='指定战车部署点'&&armorDetail.includes('持续驻场')&&armorDetail.includes('每方上限 4 辆');
   return {description,separateMapUI,mode:g.state.mode,infantry,inherited,free,points,rewards,armor,tankCalls,counts,capped,status,tankDetail,armorDetail,rewardNote,priorityUI,cards,nuclearCard,
    ok:setup&&description.includes('普通坦克每方上限 3 辆')&&description.includes('装甲车每方上限 4 辆')&&inherited&&free&&rewards&&armor.every(Boolean)&&tankCalls.every(Boolean)&&counts.join()==='3,3'&&capped.every(Boolean)&&cards};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  fs.writeFileSync(path.join(testOutput,'armor-conflict-support.png'),(await window.webContents.capturePage()).toPNG());
  const armorConflict185={mode:armorMode185,bmpt:bmptOverhaul153.cases.map(({team,speeds})=>({team,speeds})),
   ok:armorMode185.ok&&bmptOverhaul153.ok};
  const armorCommanders186=await window.webContents.executeJavaScript(`(async()=>{
   const {updateSupportCommander,tankSupportCount}=await import('./tactical-support.js');
   const config={mode:'ArmorConflict',map:1,playerTeam:0,leftFaction:'Russia',rightFaction:'Europe',seed:186};
   const g=new __game.constructor(config),s=g.state.support;
   s.points=[660,660];
   s.readyAt[1].steelFlood=120;
   const start=1/60;
   g.state.time=start;updateSupportCommander(g);
   g.state.time=start+1/60;updateSupportCommander(g);
   const teams=[0,1].map(team=>{
    const events=g.events.filter(e=>e.team===team&&e.type===(team===0?'supportAutoCall':'supportAI'));
    const calls=events.map(e=>e.kind),times=events.map(e=>e.time);
    const cars=g.supports.filter(v=>v.team===team&&v.kind==='armor');
    const idle=s.points[team]===0&&s.spent[team]===660&&s.autoEnabled[team].tank===true&&s.autoEnabled[team].armor===true;
    const tanks=tankSupportCount(g,team);
    return {team,calls,times,cars:cars.length,tanks,idle,ok:calls.join()==='tank,armor'&&times[0]===start&&times[1]===start+1/60
     &&events.every(e=>e.reason==='armorPriority')&&cars.length===2&&tanks===3&&idle};
   });
   const cooldowns=s.readyAt.map(slot=>({tank:slot.tank,armor:slot.armor}));
   g.state.paused=true;g.state.time=100;s.points=[160,160];updateSupportCommander(g);
   const stayedPaused=s.spent.every(n=>n===660);
   return {teams,cooldowns,stayedPaused,ok:teams.every(team=>team.ok)&&stayedPaused};
  })()`);
  const armorConflict186={openingTanks:armorMode185.free,manualPairs:armorMode185.armor,priorityUI:armorMode185.priorityUI,ai:armorCommanders186,
   ok:armorMode185.ok&&armorCommanders186.ok};
  const penetratorCapture187=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js'),{drawProjectile}=await import('./vehicle-art.js');
   const {ABRAMS_PENETRATOR_TRAIL}=await import('./ballistics.js');
   const {drawVehiclePassiveFeedback}=await import('./vehicle-passive-art.js'),states=[];
   let audioEvents=[];
   const badgeView=g=>({game:g,rect(){}});
   const shotBadge=(g,tank)=>drawVehiclePassiveFeedback(badgeView(g),tank,{top:{x:100,y:100,scale:1}}).badges.includes('penetrator');
   const capture=(g,shooter,targets,round,results)=>{
    const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=430;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#18292d';ctx.fillRect(0,0,1600,430);
    const photo=Object.create(__renderer),scale=.80;
    Object.assign(photo,{ctx,width:1600,height:430,pixelStep:1,game:g,clock:g.time,boxes:[],armorMuzzles:new Map(),shotMuzzles:new WeakMap(),
     project:(x,z,h=0)=>({x:225+(x-shooter.x)*scale,y:313+((z-shooter.z)*.68-h)*scale,scale})});
    ctx.fillStyle='#283d3f';ctx.fillRect(0,311,1600,94);
    ctx.fillStyle='#daf4ed';ctx.font='bold 25px sans-serif';ctx.fillText('艾布拉姆斯 · 第 4 发贫铀贯穿弹',36,47);
    ctx.fillStyle='#a6c7be';ctx.font='18px sans-serif';ctx.fillText('同一发炮弹依次命中坦克、步兵和装甲车',36,76);
    photo.abramsTank(shooter);photo.abramsTank(targets[0]);photo.unit(targets[1]);photo.armoredVehicle(targets[2]);
    const tracer=drawProjectile(photo,round,photo.shotMuzzle(round));
    const nativeLine=photo.line,sparkStreaks=[];
    let streaks=0;
    photo.line=function(a,b,color,width){if(color==='#ff993f'&&width>=2.5)streaks++;nativeLine.call(this,a,b,color,width);};
    for(const e of g.effects.filter(e=>e.type==='penetratorImpact')){
     streaks=0;photo.effect({...e,life:e.armored?.18:.09});
     if(e.armored)sparkStreaks.push(streaks);
    }
    ctx.textAlign='center';
    for(const [i,target] of targets.entries()){
     const pos=photo.project(target.x,target.z,0);
     ctx.fillStyle='#d0ece4';ctx.font='20px sans-serif';ctx.fillText(['敌方坦克','敌方步兵','敌方装甲车'][i],pos.x,365);
     ctx.fillStyle='#92d7d1';ctx.font='17px sans-serif';ctx.fillText('伤害 '+Number(results[i].toFixed(2)),pos.x,389);
    }
    return {image:canvas.toDataURL('image/png'),tracer,sparkStreaks};
   };
   let image,tracer,sparkStreaks;
   for(const team of [0,1]){
    const sign=team?-1:1,x=team?3300:1000,z=650;
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:team,leftFaction:team?'Europe':'US',rightFaction:team?'US':'Europe',seed:187+team});
    g.units=[];g.vehicles=[];g.covers=[];g.supplyStations=[];g.supports=[];g.events=[];g.random=()=>.5;
    const shooter=g.spawnUnit(team,{x,z,kind:'tank',targetX:x,targetZ:z});
    shooter.player=true;shooter.coax.cooldown=shooter.remote.cooldown=Infinity;
    const enemy=1-team;
    const tank=g.spawnUnit(enemy,{x:x+sign*445,z,kind:'tank'}),foot=g.spawnUnit(enemy,{x:x+sign*735,z,weapon:'AK'});
    const ally=g.spawnUnit(team,{x:x+sign*610,z,weapon:'AK'}),side=g.spawnUnit(enemy,{x:foot.x,z:z+125,weapon:'AK'});
    foot.hp=foot.maxHp=3000;
    g.state.support.points[enemy]=160;g.requestSupport(enemy,'armor',{x:x+sign*1080,z});
    const armor=g.supports.find(v=>v.kind==='armor');
    if(!armor)return {states,ok:false};
    Object.assign(armor,{x:x+sign*1080,z});
    const targets=[tank,foot,armor];
    const hp=targets.map(v=>v.hp),allyHp=ally.hp,sideHp=side.hp;
    const sequence=[],initialBadge=shotBadge(g,shooter);
    let heldBadge=false;
    for(let i=0;i<4;i++){
     g.bullets=[];g.state.time=i*3;
     if(i===3){
      g.state.time+=60;shooter.cannon.cooldown=1;
      updateTank(g,shooter,1/60,{fire:true,aim:tank});
      heldBadge=shotBadge(g,shooter)&&shooter.cannonShots===3&&g.bullets.length===0;
     }
     shooter.cannon.cooldown=0;updateTank(g,shooter,1/60,{fire:true,aim:tank});
     const b=g.bullets.find(p=>p.weapon==='AbramsCannon');
     if(!b)return {states,ok:false};
     sequence.push({special:!!b.penetrating,speed:b.speed,damage:b.damage,radius:b.blastRadius,badge:shotBadge(g,shooter)});
    }
    const round=g.bullets[0],muzzle=g.effects.filter(e=>e.type==='cannonMuzzle').map(e=>!!e.penetrating);
    const reports=g.events.filter(e=>e.type==='shot'&&e.weapon==='AbramsCannon');
    g.events=[];g.updateBullets(.22);
    const hits=g.events.filter(e=>e.type==='bulletImpact'&&e.penetrating).map(e=>e.targetId);
    const damage=targets.map((v,i)=>hp[i]-v.hp);
    const continued=g.bullets.includes(round)&&round.distance>round.aimDistance;
    const visuals=g.effects.filter(e=>e.type==='penetratorImpact').length===3&&round.tracerStyle==='abramsPenetrator';
    const shielded=ally.hp===allyHp&&side.hp===sideHp&&!g.effects.some(e=>e.type==='cannonExplosion');
    const pierced=hits.join()===targets.map(u=>u.id).join()&&damage.every((v,i)=>Math.abs(v-[774,1548,1006.2][i])<1e-6);
    const armoredEffects=g.effects.filter(e=>e.type==='penetratorImpact'&&e.armored);
    const contacts=g.events.filter(e=>e.type==='penetratorImpact'&&e.armored);
    const pairedContacts=contacts.map(e=>e.targetId).join()===[tank.id,armor.id].join()
     &&armoredEffects.every(e=>e.duration===.28)&&armoredEffects.length===2;
    if(team===0){({image,tracer,sparkStreaks}=capture(g,shooter,targets,round,damage));audioEvents=[reports[0],reports[3],...contacts];}
    g.updateBullets(1);
    const trace=g.traces.find(t=>t.projectile===round);
    const lingered=!g.bullets.includes(round)&&trace?.life===ABRAMS_PENETRATOR_TRAIL.FADE_SECONDS
     &&Math.abs(Math.hypot(trace.x1-trace.x0,trace.z1-trace.z0)-ABRAMS_PENETRATOR_TRAIL.LENGTH)<1e-7;
    const badges=!initialBadge&&heldBadge&&sequence.map(p=>p.badge).join()==='false,false,true,false'&&!shotBadge(g,shooter);
    const reported=reports.length===4&&reports.map(e=>!!e.penetrating).join()==='false,false,false,true';
    const alternate=sequence.slice(0,3).every(p=>!p.special&&p.speed===3375&&p.damage===860&&p.radius===260)
     &&sequence[3].special&&sequence[3].speed===5062.5&&sequence[3].damage===1548&&sequence[3].radius===0;
    states.push({team,sequence,damage,continued,visuals,shielded,muzzle,pierced,pairedContacts,lingered,badges,heldBadge,reported,
     ok:alternate&&pierced&&continued&&visuals&&shielded&&muzzle.join()==='false,false,false,true'});
   }
   return {image,states,tracer,sparkStreaks,audioEvents,ok:states.length===2&&states.every(row=>row.ok)};
  })()`);
  const {image:penetratorImage187,...penetrator187}=penetratorCapture187;
  if(penetratorImage187)fs.writeFileSync(path.join(testOutput,'abrams-penetrator.png'),Buffer.from(penetratorImage187.slice(penetratorImage187.indexOf(',')+1),'base64'));
  const cannonRounds187={bmpt:bmptOverhaul153.cases,t90:t90168,abrams:penetrator187,
   ok:bmptOverhaul153.ok&&t90168.ok&&penetrator187.ok};
  const repairCapture188=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js'),{drawVehiclePassiveFeedback}=await import('./vehicle-passive-art.js');
   const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=355;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#18292d';ctx.fillRect(0,0,1440,355);
   const photo=Object.create(__renderer),scale=.80;
   Object.assign(photo,{ctx,width:1440,height:355,pixelStep:1,clock:6,boxes:[],armorMuzzles:new Map()});
   ctx.fillStyle='#d9f1e4';ctx.font='bold 25px sans-serif';ctx.fillText('补给站维修 · 载具状态徽标',36,45);
   const tanks=[['US','艾布拉姆斯'],['Russia','T-90M'],['Europe','豹 2']].map(([faction,name],i)=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:faction,seed:18801+i});
    const station=g.supplyStations.find(s=>s.team===0),{x,z}=station,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
    tank.hp=3800;g.state.time=6;updateTank(g,tank,1/60,{});
    const px=245+i*474;
    photo.game=g;photo.project=(wx,wz,h=0)=>({x:px+(wx-x)*scale,y:257+((wz-z)*.68-h)*scale,scale});
    const model=photo.abramsTank(tank),badges=model.passiveFeedback.badges;
    ctx.textAlign='center';ctx.fillStyle='#bfe3d8';ctx.font='bold 21px sans-serif';ctx.fillText(name,px,324);
    tank.hp=tank.maxHp;updateTank(g,tank,1/60,{});
    const cleared=!drawVehiclePassiveFeedback({game:g,rect(){}},tank,{top:{x:100,y:100,scale:1}}).badges.includes('repair');
    return {faction,badges,welding:model.repairSparks,cleared,ok:badges.includes('repair')&&model.repairIcon&&model.repairSparks>0&&cleared};
   });
   return {image:canvas.toDataURL('image/png'),tanks,ok:tanks.every(t=>t.ok)};
  })()`);
  const {image:repairImage188,...repairBadges188}=repairCapture188;
  if(repairImage188)fs.writeFileSync(path.join(testOutput,'tank-status-badges.png'),Buffer.from(repairImage188.slice(repairImage188.indexOf(',')+1),'base64'));
  const penetratorAudio188=await window.webContents.executeJavaScript(`(async()=>{
   const {ABRAMS_PENETRATOR_FIRE_AUDIO:shot,ABRAMS_PENETRATOR_IMPACT_AUDIO:impact}=await import('./audio.js');
   const events=${JSON.stringify(penetrator187.audioEvents)},context=new AudioContext(),probe=new __audio.constructor();
   await context.resume();
   probe.context=context;probe.output=context.createGain();probe.output.gain.value=0;probe.output.connect(context.destination);
   probe.effectsOutput=context.createGain();probe.effectsOutput.connect(probe.output);probe.setEffectsVolume(.4);
   await __audio.ready;probe.buffers.set('AbramsCannon',__audio.buffers.get('AbramsCannon'));
   const sources=[],gains=[],createSource=context.createBufferSource.bind(context),createGain=context.createGain.bind(context);
   context.createBufferSource=()=>{const source=createSource();sources.push(source);return source;};
   context.createGain=()=>{const gain=createGain();gains.push(gain);return gain;};
   const listener={x:events[2].x,z:events[2].z};
   const voices=await probe.handle(events,listener);
   const report=probe.buffers.get(shot.sample),metal=probe.buffers.get(impact.sample),regular=probe.buffers.get('AbramsCannon');
   const patchDurations=[report?.duration,metal?.duration];
   const individual=sources.length===4&&sources.map(source=>source.buffer).every((buffer,i)=>buffer===[regular,report,metal,metal][i])
    &&sources[2]!==sources[3]&&report!==regular;
   const audible=gains[2]?.gain.value>gains[3]?.gain.value&&gains[3]?.gain.value>0&&Math.abs(probe.effectsOutput.gain.value-.4)<1e-6;
   await context.close();
   return {voices,patchDurations,individual,audible,ok:individual&&audible&&voices.length===4&&voices.every(Boolean)
    &&Math.abs(patchDurations[0]-shot.duration)<.001&&Math.abs(patchDurations[1]-impact.duration)<.001};
  })()`,true);
  const armorRoam188=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank,TANK_RALLY_RULES}=await import('./tank-support.js'),{deployPendingSupport}=await import('./tactical-support.js');
   const g=new __game.constructor({mode:'ArmorConflict',map:1,playerTeam:-1,leftFaction:'US',rightFaction:'Europe',seed:188});
   g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];
   g.state.support.points[0]=500;const waypoint={x:950,z:650},paid=g.requestSupport(0,'tank',waypoint).ok;
   g.state.time=3;deployPendingSupport(g);
   const tank=g.units.find(u=>u.team===0&&u.kind==='tank');
   if(!tank)return {ok:false};
   const lane={...tank.deployTarget};
   const start=tank.x;g.spawnUnit(1,{x:3100,z:lane.z,weapon:'AK'});
   for(let i=0;i<1080&&tank.x<=waypoint.x+TANK_RALLY_RULES.RADIUS;i++){
    g.state.time+=1/60;updateTank(g,tank,1/60);
   }
   const distance=Math.hypot(tank.x-lane.x,tank.z-lane.z),entered=tank.deploymentComplete&&tank.rally===null;
   g.control(tank);g.spectate();
   const handedOff=!tank.player&&!tank.rally&&tank.deployTarget.x===lane.x&&tank.deployTarget.z===lane.z;
   return {start,distance,entered,handedOff,ok:paid&&start===250&&entered&&handedOff&&distance>TANK_RALLY_RULES.RADIUS};
  })()`);
  const penetratorAndArmor188={penetrator:penetrator187.states,audio:penetratorAudio188,repair:repairBadges188,leopard:leopardRally180,roam:armorRoam188,
   ok:penetrator187.ok&&penetrator187.states.every(p=>p.pairedContacts&&p.lingered&&p.badges&&p.reported)
    &&penetrator187.tracer?.bodyWidth===19&&penetrator187.tracer?.trailLength===840&&penetratorAudio188.ok&&repairBadges188.ok
    &&leopardRally180.every(v=>v.ok)&&armorRoam188.ok};
  const lowHealth189=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank,TANK_RULES}=await import('./tank-support.js'),{PLAYABLE_MODES}=await import('./game-modes.js');
   const {VEHICLE_MOTION}=await import('./vehicle-motion.js');
   const near=(a,b)=>Math.abs(a-b)<1e-8;
   const cases=[];
   const create=(mode,faction)=>{
    const g=new __game.constructor({mode,map:1,playerTeam:0,playerFaction:faction,leftFaction:faction,rightFaction:'Europe',seed:189});
    g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];g.random=()=>.5;
    const tank=g.spawnUnit(0,{kind:'tank',faction,x:900,z:680,targetX:1700,targetZ:680});
    return {g,tank};
   };
   for(const mode of Object.keys(PLAYABLE_MODES))for(const manual of [true,false]){
    const distances=[.3,.2998,.31].map(fraction=>{
     const {g,tank}=create(mode,'US');tank.player=manual;tank.hp=tank.maxHp*fraction;
     const x=tank.x;g.state.time=.2;updateTank(g,tank,.2,manual?{moveX:1}:null);
     return tank.x-x;
    });
    const {g,tank}=create(mode,'Russia');tank.player=manual;
    const target=g.spawnUnit(1,{x:1600,z:680,...(mode==='Monster'?{kind:'monster'}:{})}),dt=1/60;
    const fire=()=>{g.state.time+=dt;updateTank(g,tank,dt,manual?{fire:true,aim:target}:null);};
    tank.hp=tank.maxHp*.3;fire();
    const ordinary=tank.cannon.shotInterval;
    tank.hp=tank.maxHp*.2998;
    for(let i=0;i<143;i++)fire();
    const early=tank.cannonShots;
    fire();const critical=tank.cannon.shotInterval,accelerated=tank.cannonShots===2;
    tank.hp=tank.maxHp*.3;
    for(let i=0;i<180;i++)fire();
    const restored=tank.cannon.shotInterval;
    const startDistance=TANK_RULES.SPEED*.2*.2/(2*VEHICLE_MOTION.tank.accelerationSeconds);
    cases.push({mode,manual,distances,ordinary,critical,restored,early,accelerated,shots:tank.cannonShots,
     ok:near(distances[0],startDistance)&&near(distances[1],startDistance*1.25)&&near(distances[2],startDistance)
      &&early===1&&accelerated&&tank.cannonShots===3&&near(ordinary,3)&&near(critical,2.4)&&near(restored,3)});
   }
   return {cases,ok:cases.length===6&&cases.every(row=>row.ok)};
  })()`);
  const armorThresholds189={upcoming:penetrator187.states.map(({team,badges,heldBadge})=>({team,badges,heldBadge})),
   sparkStreaks:penetrator187.sparkStreaks,lowHealth:lowHealth189,
   ok:penetrator187.states.every(row=>row.badges)&&penetrator187.sparkStreaks?.join()==='30,30'&&lowHealth189.ok};
  const criticalCapture190=await window.webContents.executeJavaScript(`(async()=>{
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=605;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#18292d';ctx.fillRect(0,0,1200,605);
   ctx.fillStyle='#2a4040';ctx.fillRect(28,76,1144,230);ctx.fillRect(28,344,1144,230);
   ctx.fillStyle='#dbf2e6';ctx.font='bold 24px sans-serif';ctx.fillText('坦克低血量被动',36,46);
   const photo=Object.create(__renderer),scale=1;
   Object.assign(photo,{ctx,width:1200,height:605,pixelStep:1,clock:6,boxes:[],armorMuzzles:new Map()});
   const rows=[['US','艾布拉姆斯','criticalMoveSpeed','移速 +25%'],['Russia','T-90M','criticalMainCannonRate','主炮射速 +25%']].map(([faction,name,badge,benefit],i)=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:faction,seed:190+i});
    g.state.time=6;
    const x=1400,z=680,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z}),baseY=253+i*268;
    photo.game=g;ctx.fillStyle='#dbf2e6';ctx.textAlign='left';ctx.font='bold 20px sans-serif';ctx.fillText(name,52,111+i*268);
    const samples=[.29,.30].map((fraction,j)=>{
     const center=357+j*484;
     tank.hp=tank.maxHp*fraction;
     photo.project=(wx,wz,h=0)=>({x:center+(wx-x)*scale,y:baseY+((wz-z)*.68-h)*scale,scale});
     const badges=photo.abramsTank(tank).passiveFeedback.badges;
     ctx.fillStyle='#cce5db';ctx.textAlign='center';ctx.font='17px sans-serif';
     ctx.fillText(j===0?'29% 生命值 · '+benefit:'恢复至 30% 生命值',center,baseY+30);
     return badges;
    });
    return {faction,badge,samples,ok:samples[0].includes(badge)&&samples[1].length===0};
   });
   return {image:canvas.toDataURL('image/png'),rows,ok:rows.every(row=>row.ok)};
  })()`);
  const {image:criticalImage190,...criticalBadges190}=criticalCapture190;
  if(criticalImage190)fs.writeFileSync(path.join(testOutput,'critical-tank-badges.png'),Buffer.from(criticalImage190.slice(criticalImage190.indexOf(',')+1),'base64'));
  const range190=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js'),{PLAYABLE_MODES}=await import('./game-modes.js');
   const cases=Object.keys(PLAYABLE_MODES).map(mode=>{
    const g=new __game.constructor({mode,map:1,playerTeam:0,playerFaction:'US',leftFaction:'US',rightFaction:'Europe',seed:190});
    g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];g.events=[];g.random=()=>.5;
    const x=500,z=680;
    const tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
    tank.coax.cooldown=tank.remote.cooldown=Infinity;
    const target=g.spawnUnit(1,{x:3500,z,...(mode==='Monster'?{kind:'monster'}:{})});
    const beyond=g.spawnUnit(1,{x:4500,z,...(mode==='Monster'?{kind:'monster'}:{})});
    target.hp=target.maxHp=beyond.hp=beyond.maxHp=10000;
    const view=Object.create(__renderer);
    Object.assign(view,{game:g,pointer:{x:660,y:235},aimControlsBlocked:false,supportTarget:null,drag:null,aimWorldAt:()=>target});
    const guide=()=>view.aimIndicator()?.lines.find(line=>line.weapon==='AbramsCannon')?.range;
    g.state.time=1;
    updateTank(g,tank,0);const ordinaryDenied=tank.cannonShots===0;
    g.control(tank);const baseGuide=guide();
    updateTank(g,tank,0,{fire:true,aim:target});
    const normal=g.bullets.at(-1);
    g.updateBullets(1);const outsideNormal=target.hp===target.maxHp;
    g.spectate();
    tank.cannon.shotSequence=3;tank.cannon.cooldown=0;
    g.control(tank);const specialGuide=guide();g.spectate();
    g.state.time=4;updateTank(g,tank,0);
    g.state.time=6.1;updateTank(g,tank,0);
    const special=g.bullets.at(-1);
    if(!special||!normal)return {mode,ordinaryDenied,baseGuide,specialGuide,ok:false};
    g.updateBullets(1);
    const trace=g.traces.find(t=>t.projectile===special),length=trace?Math.hypot(trace.x1-trace.x0,trace.z1-trace.z0):0;
    const damage=target.maxHp-target.hp,maxRange=normal.range===1800&&special.range===3600&&Math.abs(special.distance-3600)<1e-8;
    const life=trace?.life;
    g.state.winner=0;g.step(1.4,{});
    const persists=g.traces.includes(trace);
    g.step(.11,{});
    const faded=!g.traces.includes(trace);
    return {mode,baseGuide,specialGuide,ordinaryDenied,outsideNormal,maxRange,damage,beyond:beyond.hp===beyond.maxHp,life,length,persists,faded,
     ok:baseGuide===1800&&specialGuide===3600&&ordinaryDenied&&outsideNormal&&maxRange&&damage>0&&beyond.hp===beyond.maxHp
      &&!!special.penetrating&&tank.cannonShots===2&&life===1.5&&Math.abs(length-840)<1e-7&&persists&&faded};
   });
   return {cases,ok:cases.length===3&&cases.every(row=>row.ok)};
  })()`);
  const tankFeedback190={badges:criticalBadges190,range:range190,ok:criticalBadges190.ok&&range190.ok};
  const shieldCapture191=await window.webContents.executeJavaScript(`(async()=>{
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=830;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#18292d';ctx.fillRect(0,0,1200,830);
   ctx.fillStyle='#dbf2e6';ctx.font='bold 25px sans-serif';ctx.fillText('豹 2 与 T-90M · 血量被动',38,43);
   const photo=Object.create(__renderer),scale=.77;
   Object.assign(photo,{ctx,width:1200,height:830,pixelStep:1,clock:6,boxes:[],armorMuzzles:new Map()});
   const examples=[
    {faction:'Europe',label:'豹 2 · 低血量装甲',badge:'leopardCriticalArmor',active:.29,threshold:.30,detail:'29% 生命值 · 受到伤害 −15%'},
    {faction:'Europe',label:'豹 2 · 高血量射程',badge:'leopardHighHealthRange',active:.61,threshold:.60,detail:'61% 生命值 · 射程再提高 10%'},
    {faction:'Russia',label:'T-90M · 灵活跟瞄',badge:'t90FlexibleTracking',active:.61,threshold:.60,detail:'61% 生命值 · 主炮和遥控机枪转向 +35%'},
   ];
   const rows=examples.map(({faction,label,badge,active,threshold,detail},i)=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:faction,seed:191+i});
    g.state.time=6;
    const x=1400,z=680,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z}),top=64+i*251,baseY=top+170;
    ctx.fillStyle='#2a4040';ctx.fillRect(28,top,1144,235);
    photo.game=g;ctx.fillStyle='#dbf2e6';ctx.textAlign='left';ctx.font='bold 20px sans-serif';ctx.fillText(label,50,top+32);
    const samples=[active,threshold].map((fraction,j)=>{
     const center=355+j*484;
     tank.hp=tank.maxHp*fraction;
     photo.project=(wx,wz,h=0)=>({x:center+(wx-x)*scale,y:baseY+((wz-z)*.68-h)*scale,scale});
     const badges=photo.abramsTank(tank).passiveFeedback.badges;
     ctx.fillStyle='#cce5db';ctx.textAlign='center';ctx.font='17px sans-serif';
     ctx.fillText(j===0?detail:Math.round(fraction*100)+'% 生命值 · 加成已解除',center,top+220);
     return badges;
    });
    return {faction,badge,samples,ok:samples[0].includes(badge)&&samples[1].length===0};
   });
   return {image:canvas.toDataURL('image/png'),rows,ok:rows.every(row=>row.ok)};
  })()`);
  const {image:shieldImage191,...shieldBadges191}=shieldCapture191;
  if(shieldImage191)fs.writeFileSync(path.join(testOutput,'tank-health-passives.png'),Buffer.from(shieldImage191.slice(shieldImage191.indexOf(',')+1),'base64'));
  const healthCombat191=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js'),{PLAYABLE_MODES}=await import('./game-modes.js');
   const {weaponRange,weaponSpread}=await import('./ballistics.js'),{WEAPONS}=await import('./arsenal.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const create=(mode,faction,fraction)=>{
    const g=new __game.constructor({mode,map:1,playerTeam:0,playerFaction:faction,leftFaction:faction,rightFaction:'US',seed:191});
    g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];g.state.time=1;
    const x=900,z=680,tank=g.spawnUnit(0,{kind:'tank',faction,x,z,targetX:x,targetZ:z});
    const target=g.spawnUnit(1,{x:1850,z,...(mode==='Monster'?{kind:'monster'}:{})});
    tank.hp=tank.maxHp*fraction;
    return {g,tank,target};
   };
   const cases=Object.keys(PLAYABLE_MODES).map(mode=>{
    const losses=[.2998,.30,.3002].map(fraction=>{
     const {g,tank,target}=create(mode,'Europe',fraction);
     return g.hit(tank,100,{attacker:target,kind:'blast'});
    });
    const ranges=[.60,.6002,.60].map(fraction=>{
     const {tank}=create(mode,'Europe',fraction);
     return [tank.cannon,tank.coax,tank.remote].map(a=>weaponRange(a,WEAPONS[a.weapon]));
    });
    const fire=(fraction,roll,manual)=>{
     const {g,tank,target}=create(mode,'Russia',fraction);
     g.random=()=>roll;
     if(manual)g.control(tank);
     updateTank(g,tank,0,manual?{fire:true,aim:target}:null);
     return [tank.cannon,tank.coax,tank.remote].map(a=>{
      const b=g.bullets.find(p=>p.weapon===a.weapon);
      return {spread:weaponSpread(a,WEAPONS[a.weapon],g.time),speed:b?.speed,dx:b?.dx,dz:b?.dz};
     });
    };
    const slew=(fraction,manual)=>{
     const {g,tank,target}=create(mode,'Russia',fraction);
     target.x=tank.x+500;target.z=tank.z-220;
     if(manual)g.control(tank);
     updateTank(g,tank,1/60,manual?{fire:false,aim:target}:null);
     return [tank.cannon,tank.coax,tank.remote].map(a=>Math.abs(a.aimAngle));
    };
    const tracking=[false,true].map(manual=>{
     const normal=fire(.60,.12,manual),high=fire(.6002,.12,manual),highOtherRoll=fire(.6002,.88,manual);
     const shells=high.every((shot,i)=>{
      const base=normal[i],other=highOtherRoll[i];
      return shot.spread>0&&near(shot.spread,base.spread)&&near(shot.speed,base.speed)
       &&Math.abs(shot.dz-other.dz)>1e-5;
     });
     const baseAngles=slew(.60,manual),highAngles=slew(.6002,manual);
     const remote=baseAngles[2]>0&&near(highAngles[2],baseAngles[2]*1.35);
     const otherMounts=baseAngles.slice(0,2).every((angle,i)=>angle>0&&near(highAngles[i],angle*1.35));
     return {manual,shells,baseAngles,highAngles,remote,otherMounts,ok:shells&&remote&&otherMounts};
    });
    const expectedRanges=[[1980,1485,1232],[2178,1633.5,1355.2],[1980,1485,1232]];
    return {mode,losses,ranges,tracking,ok:losses.every((n,i)=>near(n,[42.5,50,50][i]))
     &&ranges.every((row,i)=>row.every((n,j)=>near(n,expectedRanges[i][j])))&&tracking.every(p=>p.ok)};
   });
   return {cases,ok:cases.length===3&&cases.every(row=>row.ok)};
  })()`);
  const tankShields191={badges:shieldBadges191,combat:healthCombat191,ok:shieldBadges191.ok&&healthCombat191.ok};
  const progressCapture192=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js'),{PLAYABLE_MODES}=await import('./game-modes.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const create=(mode,faction)=>{
    const g=new __game.constructor({mode,map:1,playerTeam:0,playerFaction:faction,leftFaction:faction,rightFaction:'US',seed:192});
    g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];g.events=[];g.state.time=6;
    const x=900,z=680,tank=g.spawnUnit(0,{kind:'tank',faction,x,z,targetX:x,targetZ:z});
    g.control(tank);
    return {g,tank};
   };
   const canvas=document.createElement('canvas');canvas.width=1180;canvas.height=325;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#18292d';ctx.fillRect(0,0,1180,325);
   ctx.fillStyle='#2a4040';ctx.fillRect(28,64,1124,234);
   ctx.fillStyle='#dbf2e6';ctx.font='bold 25px sans-serif';ctx.fillText('紧急维修与愈战愈勇',38,44);
   const photo=Object.create(__renderer),scale=.82;
   Object.assign(photo,{ctx,width:1180,height:325,pixelStep:1,clock:6,boxes:[],armorMuzzles:new Map()});
   const preview=(g,tank,center,label)=>{
    photo.game=g;
    photo.project=(x,z,h=0)=>({x:center+(x-tank.x)*scale,y:228+((z-tank.z)*.68-h)*scale,scale});
    photo.clock=g.time;
    const art=photo.abramsTank(tank);
    ctx.fillStyle='#d0e9da';ctx.textAlign='center';ctx.font='17px sans-serif';ctx.fillText(label,center,280);
    return art;
   };
   const repairs=[],veterans=[];
   for(const mode of Object.keys(PLAYABLE_MODES)){
    const {g,tank}=create(mode,'Europe');
    const attacker=g.spawnUnit(1,{x:1700,z:680});
    tank.hp=542.5;
    const dealt=g.hit(tank,100,{attacker,kind:'blast'});
    const threshold=tank.hp===500&&tank.leopardEmergencyRepairAt===undefined;
    const second=g.hit(tank,100,{attacker,kind:'blast'});
    const started=tank.hp===457.5&&!!tank.leopardEmergencyRepair
     &&tank.leopardEmergencyRepairAt===6&&tank.leopardEmergencyRepairReadyAt===81;
    g.state.time=6.4;updateTank(g,tank,.4,{});
    const halfway=near(tank.hp,957.5)&&!!tank.leopardEmergencyRepair;
    const art=mode==='Battle'?preview(g,tank,340,'豹 2 · 正在紧急维修，0.8 秒内逐步回血'):null;
    const badge=!art||art.passiveFeedback.badges.includes('leopardEmergencyRepair');
    const welding=art?.emergencyRepairSparks??null;
    g.state.time=6.8;updateTank(g,tank,.4,{});
    const repaired=near(tank.hp,1457.5)&&!tank.leopardEmergencyRepair;
    tank.hp=420;g.state.time=80.99;updateTank(g,tank,0,{});
    const waiting=tank.hp===420&&!tank.leopardEmergencyRepair;
    g.state.time=81;updateTank(g,tank,0,{});
    const restarted=tank.hp===420&&tank.leopardEmergencyRepairReadyAt===156&&!!tank.leopardEmergencyRepair;
    g.state.time=81.8;updateTank(g,tank,.8,{});
    const repeated=near(tank.hp,1420)&&!tank.leopardEmergencyRepair
     &&g.events.filter(e=>e.type==='emergencyRepair'&&near(e.restored,1000)).length===2;
    g.hit(tank,10000,{attacker,kind:'blast'});
    repairs.push({mode,threshold,started,halfway,repaired,waiting,restarted,repeated,badge,welding,
     ok:dealt===42.5&&second===42.5&&threshold&&started&&halfway&&repaired&&waiting&&restarted&&repeated&&badge&&tank.hp===0});
   }
   for(const mode of Object.keys(PLAYABLE_MODES)){
    const {g,tank}=create(mode,'Russia');
    const sampleRate=()=>{updateTank(g,tank,0,{});return tank.cannon.fireRateMultiplier;};
    const samples=[],shots=[];
    for(let i=1;i<=8;i++){
     const kind=mode==='Monster'&&i>1?'monster':'human';
     const target=g.spawnUnit(1,{x:1550,z:680,kind,weapon:'AK'});
     target.hp=1;
     const slot=['remote','cannon','coax'][(i-1)%3];
     g.random=()=>.5;
     tank[slot].cooldown=0;
     const fired=g.fire(tank[slot],target);
     g.random=()=>i===1?.95:.19;
     g.updateBullets(1);
     const downCredit=i===1&&target.state==='wounded'&&tank.t90ConfirmedKills===1;
     if(i===1)g.hit(target,999,{kind:'bleed'});
     const confirmed=target.state==='death'&&tank.t90ConfirmedKills===i;
     if(i===4)g.killUnit(target,tank);
     if(i===3||i===4||i===8)samples.push(sampleRate());
     shots.push(fired&&confirmed&&(i!==1||downCredit));
    }
    tank.hp=2200;
    const badge=mode==='Battle'?preview(g,tank,830,'T-90M · 2 层愈战愈勇，主炮 +6% · 同轴 +2%').passiveFeedback.badges.includes('t90Veteran'):true;
    tank.hp=1400;const critical=sampleRate();
    veterans.push({mode,samples,critical,kills:tank.t90ConfirmedKills,badge,
     ok:shots.every(Boolean)&&samples.every((n,i)=>near(n,[1,1.03,1.06][i]))&&near(critical,1.325)&&tank.t90ConfirmedKills===8&&badge});
   }
   return {image:canvas.toDataURL('image/png'),repairs,veterans,ok:repairs.every(row=>row.ok)&&veterans.every(row=>row.ok)};
  })()`);
  const {image:progressImage192,...progress192}=progressCapture192;
  if(progressImage192)fs.writeFileSync(path.join(testOutput,'tank-new-passives.png'),Buffer.from(progressImage192.slice(progressImage192.indexOf(',')+1),'base64'));
  const tankProgress192={...progress192,redrawn:shieldBadges191,ok:progress192.ok&&shieldBadges191.ok};
  const reticleCapture193=await window.webContents.executeJavaScript(`(async()=>{
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=705;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#18292d';ctx.fillRect(0,0,1200,705);
   ctx.fillStyle='#d0e9da';ctx.font='bold 25px sans-serif';ctx.fillText('不同武器的实机准星',35,44);
   const g=new __game.constructor({mode:'Battle',map:1,leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:193});
   g.units=[];g.covers=[];g.supports=[];
   const soldier=g.spawnUnit(0,{x:1100,z:700,weapon:'AK'}),tank=g.spawnUnit(0,{kind:'tank',x:1100,z:700});
   const view=Object.create(__renderer);
   Object.assign(view,{game:g,canvas,ctx,pixelStep:1,width:1200,height:705,aimControlsBlocked:false,supportTarget:null,drag:null,armorMuzzles:new Map()});
   const variants=[
    ['AK','rifle','AK · 步枪'],['VAL','rifle','VAL · 步枪'],['M7','marksman','M7 · 远射'],['Varlet','smg','Varlet · 冲锋枪'],
    ['RiotSMG','smg','Riot SMG · 冲锋枪'],['DoubleBarrel','shotgun','双管霰弹枪'],['USAS12','shotgun','USAS-12 · 霰弹枪'],['M240','machineGun','M240 · 机枪'],
    ['PK','emplacement','PK · 架设机枪'],['AbramsCannon','cannon','坦克主炮'],['AbramsCannon','penetrator','贫铀贯穿弹'],['Blade','melee','近战刀具'],
   ];
   const samples=variants.map(([weapon,style,label],i)=>{
    const x0=32+(i%4)*286,y0=66+Math.floor(i/4)*207,cx=x0+135,cy=y0+90;
    const tankShot=weapon==='AbramsCannon';
    if(tankShot){
     g.control(tank);tank.cannon.shotSequence=style==='penetrator'?3:0;
    }else{
     soldier.mounted=null;g.equip(soldier,weapon);g.control(soldier);
    }
    const scale=.9,aim={x:1750,z:700};
    view.pointer={x:cx,y:cy};
    view.aimWorldAt=()=>aim;
    view.project=(x,z,h=0)=>{
     if(typeof x==='object')({x,z,h=0}=x);
     return {x:cx+(x-aim.x)*scale,y:cy+((z-aim.z)*.68-h+65)*scale,scale};
    };
    view.screenToWorld=(x,y,h=0)=>({x:aim.x+(x-cx)/scale,z:aim.z+((y-cy)/scale+h-65)/.68});
    const indicators=view.aimIndicator();
    ctx.fillStyle='#354d50';ctx.fillRect(x0,y0,268,187);
    ctx.save();ctx.beginPath();ctx.rect(x0,y0,268,187);ctx.clip();view.cursor();ctx.restore();
    ctx.font='17px sans-serif';ctx.fillStyle='#d9e9df';ctx.textAlign='center';ctx.fillText(label,cx,y0+165);
    return {weapon,style,actual:indicators?.reticleStyle,gap:indicators?.gap,color:indicators?.reticleColor,ok:indicators?.reticleStyle===style};
   });
   return {image:canvas.toDataURL('image/png'),samples,ok:samples.every(row=>row.ok)};
  })()`);
  const {image:reticleImage193,...reticles193}=reticleCapture193;
  if(reticleImage193)fs.writeFileSync(path.join(testOutput,'weapon-reticles.png'),Buffer.from(reticleImage193.slice(reticleImage193.indexOf(',')+1),'base64'));
  const cap193=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js'),{t90VeteranStacks}=await import('./faction-support.js');
   const g=new __game.constructor({mode:'Battle',map:1,leftFaction:'Russia',rightFaction:'US',playerTeam:0,seed:193});
   g.units=[];g.covers=[];g.supports=[];g.supplyStations=[];
   const tank=g.spawnUnit(0,{kind:'tank',x:750,z:650,targetX:750,targetZ:650});
   g.control(tank);tank.t90ConfirmedKills=199;
   const record=()=>{updateTank(g,tank,0,{});return [t90VeteranStacks(tank),tank.cannon.fireRateMultiplier];};
   const before=record();
   for(let i=0;i<6;i++)g.killUnit(g.spawnUnit(1,{x:1400,z:650}),tank);
   const capped=record();
   tank.hp=1400;const critical=record();
   return {before,capped,critical,kills:tank.t90ConfirmedKills,ok:before[0]===49&&Math.abs(before[1]-2.47)<1e-7
    &&capped.join()==='50,2.5'&&critical.join()==='50,3.125'&&tank.t90ConfirmedKills===205};
  })()`);
  const tankReticles193={reticles:reticles193,cap:cap193,repair:progress192.repairs,fade:range190.cases.map(row=>row.life),
   ok:reticles193.ok&&cap193.ok&&progress192.repairs.every(row=>row.ok)
    &&progress192.repairs[0]?.welding>20&&range190.cases.every(row=>row.life===1.5&&row.ok)};
  const entryCapture194=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport,supportAccount,BRADLEY_MISSILE_RULES}=await import('./tactical-support.js');
   const {VEHICLE_MOTION}=await import('./vehicle-motion.js');
   const near=(a,b)=>Math.abs(a-b)<1e-6;
   const cases=[];let image;
   for(const [mode,team,faction,count] of [['Battle',0,'US',1],['Battle',1,'US',1],['ArmorConflict',0,'US',2],['Monster',0,'US',1],['Battle',0,'Europe',1]]){
    const g=new __game.constructor({mode,map:1,playerTeam:team,playerFaction:faction,leftFaction:faction,rightFaction:faction,seed:194});
    g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.events=[];g.random=()=>.5;
    const direction=team?-1:1,edge=team?g.width:0,z=g.depth/2;
    const anchor=g.spawnUnit(1-team,{x:edge+direction*1850,z,kind:mode==='Monster'?'monster':'human'});
    anchor.hp=anchor.maxHp=100000;
    const {slot}=supportAccount(g,team,faction);
    g.state.support.points[slot]=160;
    const paid=g.requestSupport(team,'armor',{x:g.width/2,z},faction).ok,vehicles=g.supports.filter(v=>v.kind==='armor');
    if(!paid||vehicles.length!==count){cases.push({mode,team,faction,ok:false});continue;}
    for(const vehicle of vehicles)vehicle.cannon.cooldown=Infinity;
    const events=[],dt=.05,persistent=vehicles.every(v=>v.persistentArmor);
    const crossing=Math.abs(edge-vehicles[0].entryX)/vehicles[0].travelSpeed+(persistent?VEHICLE_MOTION.ifv.accelerationSeconds/2:0);
    const snapshotFrame=Math.ceil((crossing+BRADLEY_MISSILE_RULES.INTERVAL+.08)/dt)-1;
    let beforeBoundary=0,entryFlights=0;
    for(let i=0;i<(persistent?1200:1700)&&vehicles.some(v=>v.phase!=='finished');i++){
     g.state.time+=dt;updateTacticalSupport(g,dt);
     for(const e of g.events.splice(0)){
      if(e.type!=='missileLaunch'||e.kind!=='bradleyMissile')continue;
      events.push(e);
      if(e.volley==='entry'&&e.launchedAt+1e-6<crossing)beforeBoundary++;
     }
     if(i===snapshotFrame){
      const flights=g.supportMissiles.filter(p=>p.volley==='entry'&&p.visible);
      entryFlights=flights.length;
      if(!image&&mode==='Battle'&&faction==='US'){
       const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=374;
       const ctx=canvas.getContext('2d');ctx.fillStyle='#1c3036';ctx.fillRect(0,0,1280,374);
       ctx.fillStyle='#33494b';ctx.fillRect(200,260,1080,83);
       ctx.strokeStyle='#879ba0';ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(200,105);ctx.lineTo(200,343);ctx.stroke();ctx.setLineDash([]);
       ctx.fillStyle='#e2f5ea';ctx.font='bold 24px sans-serif';ctx.fillText('布莱德利 · 进场导弹',34,42);
       ctx.fillStyle='#b8cec8';ctx.font='17px sans-serif';ctx.fillText('越过战场边界后，两枚导弹间隔 0.65 秒发射',34,70);
       ctx.fillText('战场边界',164,364);
       const photo=Object.create(__renderer),scale=.90;
       Object.assign(photo,{ctx,game:g,width:1280,height:374,pixelStep:1,clock:g.time,boxes:[],armorMuzzles:new Map(),
        project:(x,wz,h=0)=>({x:200+x*scale,y:287+((wz-z)*.68-h)*scale,scale})});
       photo.armoredVehicle(vehicles[0]);photo.missileSmoke();
       for(const missile of flights)photo.bradleyMissile(missile);
       image=canvas.toDataURL('image/png');
      }
     }
    }
    const expected=faction==='US'?2:0;
    const volleys=vehicles.map(v=>{
     const launches=events.filter(m=>m.supportId===v.id);
     const entry=launches.filter(m=>m.volley==='entry'),retreat=launches.filter(m=>m.volley==='retreat');
     const lifecycle=persistent?retreat.length===0&&v.missileShots===0&&v.phase==='roaming'&&g.supports.includes(v):
      retreat.length===2&&v.missileShots===2&&near(retreat[1].launchedAt-retreat[0].launchedAt,.65);
     return {entries:entry.map(m=>m.launchedAt),retreats:retreat.map(m=>m.launchedAt),lifecycle,ok:lifecycle&&entry.length===expected&&v.entryMissileShots===expected
      &&(!expected||near(entry[0].launchedAt,crossing)&&near(entry[1].launchedAt-entry[0].launchedAt,.65)
       &&(persistent||entry[1].launchedAt<retreat[0].launchedAt)&&entry.every(m=>m.targetId===anchor.id))};
    });
    cases.push({mode,team,faction,volleys,entryFlights,beforeBoundary,ok:beforeBoundary===0&&entryFlights===expected*count&&volleys.every(v=>v.ok)});
   }
   return {image,cases,ok:!!image&&cases.every(row=>row.ok)};
  })()`);
  const {image:entryImage194,...entry194}=entryCapture194;
  if(entryImage194)fs.writeFileSync(path.join(testOutput,'bradley-entry-double.png'),Buffer.from(entryImage194.slice(entryImage194.indexOf(',')+1),'base64'));
  const widePenetrator194=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js');
   const g=new __game.constructor({mode:'Battle',map:1,playerTeam:0,leftFaction:'US',rightFaction:'Russia',seed:194});
   g.units=[];g.covers=[];g.supports=[];g.supplyStations=[];g.random=()=>.5;
   const x=650,z=680,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
   g.control(tank);tank.cannon.shotSequence=3;tank.coax.cooldown=tank.remote.cooldown=Infinity;
   const spawn=(team,dx,dz)=>{
    const unit=g.spawnUnit(team,{x:x+dx,z:z+dz});
    unit.hp=unit.maxHp=3000;return unit;
   };
   const first=spawn(1,850,33),second=spawn(1,1250,-33),outside=spawn(1,1460,39),ally=spawn(0,1650,0);
   const down=spawn(1,1800,0);g.downUnit(down);
   updateTank(g,tank,0,{fire:true,aim:{x:x+2800,z}});
   const b=g.bullets.find(r=>r.penetrating);
   if(!b)return {ok:false};
   g.updateBullets(.55);
   const hits=g.events.filter(e=>e.type==='bulletImpact'&&e.penetrating).map(e=>e.targetId);
   const grazed=[first.maxHp-first.hp,second.maxHp-second.hp],safe=outside.hp===outside.maxHp&&ally.hp===ally.maxHp&&down.state==='wounded';
   return {damage:b.damage,grazed,safe,ok:b.damage===1548&&grazed.every(n=>n===1548)&&hits.join()===[first.id,second.id].join()&&safe&&Math.abs(b.dz)<1e-8};
  })()`);
  const cannonAndEntry194={entry:entry194,widePenetrator:widePenetrator194,fade:range190.cases.map(row=>row.life),tracer:penetrator187.tracer,
   ok:entry194.ok&&widePenetrator194.ok&&range190.cases.every(row=>row.life===1.5&&row.ok)
    &&penetrator187.tracer?.bodyWidth===19&&penetrator187.tracer?.trailWidth===9};
  const perksCapture195=await window.webContents.executeJavaScript(`(async()=>{
   const {TANK_RULES,updateTank}=await import('./tank-support.js');
   const {drawVehiclePassiveFeedback}=await import('./vehicle-passive-art.js');
   const {WEAPONS}=await import('./arsenal.js'),{weaponSpread}=await import('./ballistics.js');
   const {ABRAMS_PERK_RULES,t90AlliedFireTargets}=await import('./faction-support.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const create=faction=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:0,leftFaction:faction,rightFaction:'US',seed:195});
    g.units=[];g.covers=[];g.vehicles=[];g.supplyStations=[];g.supports=[];g.events=[];g.random=()=>.5;g.state.time=6;
    const x=1120,z=680,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
    g.control(tank);return {g,tank,x,z};
   };
   const canvas=document.createElement('canvas');canvas.width=1520;canvas.height=630;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#1a2f34';ctx.fillRect(0,0,1520,630);
   ctx.fillStyle='#dcf1e6';ctx.font='bold 27px sans-serif';ctx.fillText('坦克被动 · 护航、校准与集火',32,42);
   const photo=Object.create(__renderer),scale=.70;
   Object.assign(photo,{ctx,width:1520,height:630,pixelStep:1,boxes:[],armorMuzzles:new Map()});
   const capture=(column,row,g,tank,name,detail,key,smoke=null)=>{
    const left=22+column*495,top=67+row*280,center=left+242,ground=top+210;
    ctx.fillStyle='#354a4c';ctx.fillRect(left,top,484,268);
    ctx.save();ctx.beginPath();ctx.rect(left,top,484,268);ctx.clip();
    photo.game=g;photo.clock=g.time;
    photo.project=(x,z,h=0)=>({x:center+(x-tank.x)*scale,y:ground+((z-tank.z)*.68-h)*scale,scale});
    const badges=photo.abramsTank(tank).passiveFeedback.badges;
    const puffs=smoke?photo.abramsSmoke(smoke):0;
    ctx.fillStyle='#dcefe5';ctx.textAlign='left';ctx.font='bold 20px sans-serif';ctx.fillText(name,left+20,top+34);
    ctx.font='16px sans-serif';ctx.fillText(detail,left+20,top+254);
    ctx.restore();
    return {badges,puffs,ok:badges.includes(key)};
   };
   const feedback=(g,tank)=>drawVehiclePassiveFeedback({game:g,rect(){}},tank,{top:{x:100,y:100,scale:1}}).badges;
   const abrams=(()=>{
    const {g,tank,x,z}=create('US');
    const ally=g.spawnUnit(0,{x:x+200,z}),enemy=g.spawnUnit(1,{x:x+850,z,weapon:'AK'});
    g.spawnUnit(0,{kind:'tank',x:x+100,z:z+100});
    ally.hp=ally.maxHp=1000;
    const protectedDamage=['bullet','blast','melee','burn'].map(kind=>g.hit(ally,100,{kind,attacker:enemy}));
    const escort=capture(0,0,g,tank,'艾布拉姆斯 · 装甲护航','350 单位内友军步兵减免 15% 伤害','abramsEscort');
    tank.hp=1550;
    g.hit(tank,200,{attacker:enemy,kind:'blast'});
    const smoke=g.abramsSmokeZones[0];
    g.state.time=7;
    const concealed=!g.aiCanAcquire(enemy,tank,1200);
    const effect=smoke&&capture(0,1,g,tank,'艾布拉姆斯 · 烟幕撤离','敌方 AI 对幕内友军的索敌距离 −40%','abramsSmoke',smoke);
    g.state.time=11;
    const expired=g.aiCanAcquire(enemy,tank,1200)&&!feedback(g,tank).includes('abramsSmoke');
    const footprint=smoke?.startedAt===6&&smoke.endsAt===11&&smoke.radius===ABRAMS_PERK_RULES.SMOKE_RADIUS
     &&smoke.x===x&&smoke.z===z&&tank.abramsSmokeReadyAt===56;
    return {protectedDamage,escort,effect,concealed,expired,footprint,
     ok:protectedDamage.every(amount=>near(amount,85))&&escort.ok&&effect?.ok&&effect.puffs>0&&concealed&&expired&&footprint};
   })();
   const leopard=(()=>{
    const {g,tank,x,z}=create('Europe');
    const gun=WEAPONS.AbramsCannon;
    tank.coax.cooldown=tank.remote.cooldown=Infinity;
    updateTank(g,tank,1.99,{});
    const spread=weaponSpread(tank.cannon,gun,g.time);
    updateTank(g,tank,.01,{});
    const ready=capture(1,0,g,tank,'豹 2 · 远距校准','持续降低主炮散布 40%，弹速 +20%','leopardCalibration');
    const ratio=weaponSpread(tank.cannon,gun,g.time)/spread;
    updateTank(g,tank,0,{fire:true,aim:{x:x+1100,z}});
    const shell=g.bullets[0],readyAfterShot=feedback(g,tank).includes('leopardCalibration');
    tank.cannon.cooldown=0;g.bullets=[];
    updateTank(g,tank,0,{fire:true,aim:{x:x+1100,z}});
    const next=g.bullets[0],readyAfterSecond=feedback(g,tank).includes('leopardCalibration');
    g.bullets=[];tank.hp=1450;
    const chassisHiddenBeforeSlow=!feedback(g,tank).includes('leopardChassis');
    const opponent=g.spawnUnit(1,{kind:'tank',supportFaction:'ru',x:x+800,z});
    opponent.cannon.armorTractionDebuff=true;
    g.fire(opponent.cannon,tank);g.updateBullets(1);
    const controlled=tank.tractionSlowUntil-g.time;
    const traction=g.moveSpeed(tank)/TANK_RULES.SPEED;
    tank.burning={remaining:1};
    const stacked=g.moveSpeed(tank)/TANK_RULES.SPEED;
    const chassis=capture(1,1,g,tank,'豹 2 · 韧性底盘','减速幅度 −40% · 履带减速和失能时长 −40%','leopardChassis');
    tank.hp=tank.maxHp*.30;
    const atThreshold=g.moveSpeed(tank)/TANK_RULES.SPEED;
    tank.hp=1450;g.state.time=tank.tractionSlowUntil;tank.burning.remaining=0;
    const chassisHiddenAfterSlow=!feedback(g,tank).includes('leopardChassis');
    return {ready,ratio,speed:shell?.speed,nextSpeed:next?.speed,readyAfterShot,readyAfterSecond,chassis,controlled,traction,stacked,atThreshold,
     chassisHiddenBeforeSlow,chassisHiddenAfterSlow,
     ok:ready.ok&&near(ratio,.60)&&near(shell?.speed,5670)&&near(next?.speed,5670)&&readyAfterShot&&readyAfterSecond&&chassis.ok
      &&chassisHiddenBeforeSlow&&chassisHiddenAfterSlow&&near(controlled,1.8)
      &&near(traction,.85)&&near(stacked,.85**2)&&near(atThreshold,.75**2)};
   })();
   const t90=(()=>{
    const {g,tank,x,z}=create('Russia');
    const target=g.spawnUnit(1,{kind:'tank',x:x+720,z}),friend=g.spawnUnit(0,{kind:'tank',x:x+150,z:z+120});
    for(let i=0;i<3;i++){
     g.state.time=6+i*.3;
     tank.remote.cooldown=0;g.fire(tank.remote,target);g.updateBullets(.5);
    }
    const mark=tank.t90TeamFireMark;
    const teamed=capture(2,0,g,tank,'T-90M · 接力集火','标记目标受伤 +20%，持续 4 秒','t90TeamFire');
    const priority=t90AlliedFireTargets(g,friend).has(target.id);
    const markedDamage=g.hit(target,100,{attacker:friend,kind:'blast'});
    if(mark)g.state.time=mark.until;
    const expired=!feedback(g,tank).includes('t90TeamFire')&&!t90AlliedFireTargets(g,friend).has(target.id);
    const unmarkedDamage=g.hit(target,100,{attacker:friend,kind:'blast'});
    target.x=x+2000;
    tank.hp=1400;tank.cannon.cooldown=tank.coax.cooldown=Infinity;tank.remote.cooldown=0;
    const threat=g.spawnUnit(1,{x:x+325,z});threat.hp=threat.maxHp=1000;
    updateTank(g,tank,0,null);
    g.updateBullets(.35);
    const closeDamage=threat.maxHp-threat.hp;
    const close=capture(2,1,g,tank,'T-90M · 近距警戒','近距步兵优先 · 遥控机枪伤害 +20% · 两挺机枪射速 +25%','t90CloseDefense');
    const markedDamageRatio=markedDamage/unmarkedDamage;
    return {mark,teamed,priority,expired,close,closeDamage,markedDamageRatio,
     ok:mark?.targetId===target.id&&near(mark?.until,10.6)&&teamed.ok&&priority&&expired&&near(markedDamageRatio,1.20)&&close.ok&&near(closeDamage,36)};
   })();
   const spread=WEAPONS.AbramsCannon.spread;
   return {image:canvas.toDataURL('image/png'),abrams,leopard,t90,spread,ok:abrams.ok&&leopard.ok&&t90.ok&&near(spread/.009,1.35)};
  })()`);
  const {image:perksImage195,...tankPerks195}=perksCapture195;
  if(perksImage195)fs.writeFileSync(path.join(testOutput,'tank-perks-195.png'),Buffer.from(perksImage195.slice(perksImage195.indexOf(',')+1),'base64'));
  const feedbackCapture196=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport,supportAccount}=await import('./tactical-support.js');
   const {ABRAMS_PERK_RULES}=await import('./faction-support.js');
   const canvas=document.createElement('canvas');canvas.width=1330;canvas.height=638;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#1b3035';ctx.fillRect(0,0,1330,638);
   ctx.fillStyle='#e5f5ee';ctx.font='bold 26px sans-serif';ctx.fillText('v1.96 · 接力集火与撤离烟幕',36,42);
   const photo=Object.create(__renderer),scale=.76;
   Object.assign(photo,{ctx,width:1330,height:638,pixelStep:1,boxes:[],armorMuzzles:new Map()});
   const create=(faction,right='US')=>{
    const g=new __game.constructor({mode:'Battle',map:1,leftFaction:faction,rightFaction:right,playerTeam:0,seed:196});
    g.units=[];g.covers=[];g.vehicles=[];g.supports=[];g.supplyStations=[];g.events=[];
    g.random=()=>.5;g.state.time=6;
    return g;
   };
   const panel=(g,v,x,y,label,draw)=>{
    const cx=x+319,cy=y+183,anchor={x:v.x,z:v.z};
    ctx.fillStyle='#354b4d';ctx.fillRect(x,y,629,258);
    ctx.save();ctx.beginPath();ctx.rect(x,y,629,258);ctx.clip();
    photo.game=g;photo.clock=g.time;
    photo.project=(wx,wz,h=0)=>({x:cx+(wx-anchor.x)*scale,y:cy+((wz-anchor.z)*.68-h)*scale,scale});
    const result=draw(photo);
    ctx.fillStyle='#ddeee5';ctx.textAlign='left';ctx.font='bold 19px sans-serif';ctx.fillText(label,x+20,y+32);
    ctx.restore();
    return result;
   };
   const outlines=['tank','armor'].map((kind,i)=>{
    const g=create('Russia'),source=g.spawnUnit(0,{kind:'tank',x:930,z:680});
    let victim;
    if(kind==='tank')victim=g.spawnUnit(1,{kind:'tank',x:1640,z:680});
    else{
     g.state.support.points[supportAccount(g,1).slot]=160;
     g.requestSupport(1,'armor',{x:1640,z:680});
     victim=g.supports.find(s=>s.vehicleKind==='bradley');
     Object.assign(victim,{x:1640,z:680});
     Object.assign(victim.cannon,{x:1640,z:680,aimX:1100,aimZ:680});
    }
    for(let shot=0;shot<3;shot++){
     g.state.time=6+shot*.3;source.remote.cooldown=0;
     g.fire(source.remote,victim);g.updateBullets(.4);
    }
    const mark=source.t90TeamFireMark;
    const draw=r=>kind==='tank'?r.abramsTank(victim):r.armoredVehicle(victim);
    const original=panel(g,victim,27+i*649,60,kind==='tank'?'接力集火 · 坦克目标':'接力集火 · 装甲车目标',draw).teamFireOutline;
    if(!mark||!original)return {kind,ok:false};
    const probe=Object.create(photo);
    probe.ctx=document.createElement('canvas').getContext('2d');
    g.state.time+=.09;victim.x+=42;
    for(const mount of [victim.cannon,victim.machineGun,victim.coax,victim.remote].filter(Boolean)){mount.x+=42;mount.aimX+=42;}
    const changed=draw(probe).teamFireOutline;
    if(!changed)return {kind,ok:false};
    // IFV artwork snaps its center to a screen pixel before computing bounds.
    const displacement=changed.left-original.left;
    const moving=Math.abs(displacement-42*scale)<=1;
    const pulse=Math.abs(changed.opacity-original.opacity)>.015&&changed.opacity>=.71&&changed.opacity<=.99;
    const remains=mark.until-g.time;
    g.state.time=mark.until-.001;const live=!!draw(probe).teamFireOutline;
    g.state.time=mark.until;const gone=draw(probe).teamFireOutline===null;
    const corners=original.cornerLength;
    return {kind,displacement,moving,pulse,live,gone,corners,brightness:original.opacity,atMark:remains+.09,
     ok:moving&&pulse&&live&&gone&&corners>0&&corners<=22&&original.opacity>.95&&Math.abs(remains+.09-4)<1e-7};
   });
   const g=create('US','Russia'),tank=g.spawnUnit(0,{kind:'tank',x:1200,z:680});
   const enemy=g.spawnUnit(1,{x:2050,z:680,weapon:'AK'});
   tank.hp=1550;g.hit(tank,200,{attacker:enemy,kind:'blast'});
   const zone=g.abramsSmokeZones[0];
   if(!zone)return {image:canvas.toDataURL('image/png'),outlines,ok:false};
   const compose=(x,label)=>{
    return panel(g,tank,x,345,label,r=>{
     r.abramsTank(tank);
     const count=r.abramsSmoke(zone);
     return count;
    });
   };
   g.state.time=zone.startedAt+1;
   const hidden=!g.aiCanAcquire(enemy,tank,1200),active=compose(27,'撤离烟幕 · 半径 300，遮蔽生效');
   g.state.time=zone.endsAt+1;
   const visible=g.aiCanAcquire(enemy,tank,1200),fading=compose(676,'遮蔽结束 · 余烟缓慢淡出');
   g.state.time=zone.visualEndsAt;
   const cleared=photo.abramsSmoke(zone)===0;
   const smoke={active,fading,hidden,visible,cleared,radius:zone.radius,fade:zone.visualEndsAt-zone.endsAt,
    ok:active===24&&fading===24&&hidden&&visible&&cleared&&zone.radius===300&&ABRAMS_PERK_RULES.SMOKE_RADIUS===300&&zone.visualEndsAt-zone.endsAt===2};
   return {image:canvas.toDataURL('image/png'),outlines,smoke,ok:outlines.every(row=>row.ok)&&smoke.ok};
  })()`);
  const {image:armorFeedbackImage196,...feedback196}=feedbackCapture196;
  if(armorFeedbackImage196)fs.writeFileSync(path.join(testOutput,'armor-mark-and-smoke.png'),Buffer.from(armorFeedbackImage196.slice(armorFeedbackImage196.indexOf(',')+1),'base64'));
  const tankCommandUI196=[];
  for(const mode of ['Battle','ArmorConflict','Monster']){
   const control=await window.webContents.executeJavaScript(`(()=>{
    const $=s=>document.querySelector(s);
    for(const id of ['support-menu','pause-menu'])if($('#'+id)?.open)$('#'+id).close();
    if(!$('#config-form').closest('dialog').open)$('#setup').click();
    $('#mode').value=${JSON.stringify(mode)};
    $('#mode').dispatchEvent(new Event('change',{bubbles:true}));
    $('#player-team').value='0';
    $('#config-form').requestSubmit();
    const g=__game;
    if(g.config.mode!==${JSON.stringify(mode)})return {ok:false,mode:g.config.mode};
    const x=900,z=g.depth/2;
    const commander=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z,ownerFaction:g.config.playerFaction});
    const recipient=g.spawnUnit(0,{kind:'tank',x:x-175,z:z+50,targetX:x-175,targetZ:z+50,ownerFaction:g.config.playerFaction});
    window.__orderTanks196={commander,recipient};
    const took=g.control(commander);
    return {ok:took&&g.player===commander,leaderId:commander.id,recipientId:recipient.id};
   })()`,true);
   if(!control.ok){tankCommandUI196.push({mode,control,ok:false});continue;}
   window.focus();
   window.webContents.sendInputEvent({type:'keyDown',keyCode:'Q'});
   const open=await window.webContents.executeJavaScript(`new Promise(resolve=>{const end=Date.now()+1700,t=setInterval(()=>{
    const open=!document.querySelector('#command-wheel').hidden;if(open||Date.now()>end){clearInterval(t);resolve(open);}
   },20);})`);
   if(open&&mode==='ArmorConflict'){
    await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
    fs.writeFileSync(path.join(testOutput,'tank-command-wheel.png'),(await window.webContents.capturePage()).toPNG());
   }
   if(open)await window.webContents.executeJavaScript("document.querySelector('#command-wheel [data-order=charge]').click();true");
   window.webContents.sendInputEvent({type:'keyUp',keyCode:'Q'});
   const result=await window.webContents.executeJavaScript(`(()=>{
    const g=__game,order=g.fieldSupport.lastOrder,recipient=window.__orderTanks196.recipient;
    return {order,recipient:recipient.order?.kind??null,closed:document.querySelector('#command-wheel').hidden};
   })()`);
   const tankOrders=mode==='ArmorConflict'?result.recipient==='charge'&&result.order?.tankCount>0:result.recipient===null&&result.order?.tankCount===0;
   tankCommandUI196.push({mode,...result,open,ok:open&&result.closed&&result.order?.kind==='charge'&&result.order.leaderId===control.leaderId&&result.order.count>0&&tankOrders});
  }
  const armorOrders196={feedback:feedback196,commands:tankCommandUI196,mode:armorMode185.nuclearCard,
   ok:feedback196.ok&&tankCommandUI196.length===3&&tankCommandUI196.every(row=>row.ok)&&armorMode185.nuclearCard};
  const supportCards197=await window.webContents.executeJavaScript(`(async()=>{
   const $=s=>document.querySelector(s),form=$('#config-form');
   if($('#support-menu').open)$('#close-support').click();
   if(!form.closest('dialog').open)$('#setup').click();
   form.elements.mode.value='Battle';form.elements.leftFaction.value='Russia';form.elements.rightFaction.value='US';form.elements.playerTeam.value='0';
   form.requestSubmit();
   const g=__game;
   g.state.support.points[0]=645;g.state.support.earned[0]=945;g.state.support.spent[0]=300;
   g.state.support.readyAt[0].a10=g.time+12;
   $('#support-open').click();
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const menu=$('#support-menu'),grid=$('#support-cards'),cards=[...grid.querySelectorAll('.support-card')];
   const layout=cards.map(card=>{
    const bounds=card.getBoundingClientRect(),details=card.querySelector('details');
    const action=card.querySelector('button[data-support]'),summary=card.querySelector('.support-card-summary')?.textContent.trim()??'';
    return {kind:card.dataset.kind,summary,hasDetails:!!details&&!details.open,mainAction:!!action&&action.getBoundingClientRect().height>0,
     hasStatus:!!card.querySelector('.support-status')?.textContent.trim(),
     hiddenBody:details?.querySelector('p')?.checkVisibility()===false,
     fits:bounds.left>=0&&bounds.right<=innerWidth+1};
   });
   const tank=$('.support-card[data-kind="tank"]'),air=$('.support-card[data-kind="a10"]');
   const ready=tank&&!tank.querySelector('button[data-support]').disabled;
   const cooling=air&&air.querySelector('button[data-support]').disabled&&air.querySelector('.support-status').textContent.includes('12');
   const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
   const points=$('#support-balance').textContent;
   return {layout,ready,cooling,columns,points,
    ok:menu.open&&g.state.paused&&layout.length===6&&columns>=2&&columns<=3&&points==='645'&&ready&&cooling
     &&menu.scrollWidth<=menu.clientWidth+1&&layout.every(row=>row.summary.length>0&&row.summary.length<=65&&row.hasDetails&&row.mainAction&&row.hasStatus&&row.hiddenBody&&row.fits)};
  })()`,true);
  if(supportCards197.ok)fs.writeFileSync(path.join(testOutput,'support-redesign.png'),(await window.webContents.capturePage()).toPNG());
  const supportDetails197=await window.webContents.executeJavaScript(`(async()=>{
   const menu=document.querySelector('#support-menu'),card=menu.querySelector('.support-card[data-kind="tank"]');
   const details=card?.querySelector('details'),summary=details?.querySelector('summary'),action=card?.querySelector('button[data-support]');
   if(!summary||!action)return {ok:false};
   summary.click();
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const passive=details.querySelector('.support-passive'),description=details.querySelector('p');
   const shown=details.open&&passive?.checkVisibility()===true&&description?.checkVisibility()===true;
   const stats=details.querySelector('small')?.textContent??'',stayedAvailable=!action.disabled;
   details.scrollIntoView({block:'nearest'});
   await new Promise(resolve=>requestAnimationFrame(resolve));
   return {shown,stats,stayedAvailable,ok:shown&&stayedAvailable&&stats.includes('5000')&&stats.includes('90')};
  })()`,true);
  if(supportDetails197.ok)fs.writeFileSync(path.join(testOutput,'support-redesign-details.png'),(await window.webContents.capturePage()).toPNG());
  const supportPage197={overview:supportCards197,details:supportDetails197,corners:feedback196.outlines,
   ok:supportCards197.ok&&supportDetails197.ok&&feedback196.outlines.every(row=>row.ok)};
  const tankTactics198=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank,resetTankRally}=await import('./tank-support.js');
   const {ABRAMS_PERK_RULES}=await import('./faction-support.js');
   const compare=charge=>['US','Europe','Russia'].map(faction=>{
    const g=new __game.constructor({mode:'ArmorConflict',map:1,leftFaction:faction,rightFaction:'US',playerTeam:0,seed:19834});
    Object.assign(g,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],bullets:[],effects:[],playerId:null});
    g.random=()=>.5;
    const x=g.width/2-1100,z=800;
    const spawn=(team,kind,x,z)=>g.spawnUnit(team,{kind,x,z,targetX:x,targetZ:z});
    const tank=spawn(0,'tank',x,z),enemy=spawn(1,'tank',x+1900,z);
    const escort=spawn(0,'human',x+430,z+200),partner=spawn(0,'tank',x+330,z-420);
    const leader=spawn(0,'human',x-210,z);
    escort.tacticalState='advance';resetTankRally(g,tank);
    if(charge){g.control(leader);g.issueOrder(leader,'charge');}
    let legs=0,shotsWhileMoving=0,highestFiringStop=0,flankDepth=0;
    const step=()=>{
     const moving=tank.moving,shots=tank.cannonShots;
     g.state.time+=1/60;updateTank(g,tank,1/60);
     flankDepth=Math.min(flankDepth,tank.z-z);
     if(tank.moving&&!moving)legs++;
     if(tank.cannonShots>shots){
      shotsWhileMoving+=Number(tank.moving);
      highestFiringStop=Math.max(highestFiringStop,tank.stationaryTime);
     }
    };
    const snapshotTick=faction==='Europe'?720:525;
    for(let i=0;i<snapshotTick;i++)step();
    const snapshot={faction,advance:tank.x-x,lane:tank.z-z,flankDepth,range:Math.hypot(tank.x-enemy.x,tank.z-enemy.z),
     idleSeconds:tank.stationaryTime,shots:tank.cannonShots,
     escortGap:Math.hypot(tank.x-escort.x,tank.z-escort.z),partnerGap:Math.hypot(tank.x-partner.x,tank.z-partner.z),
     order:tank.order?.kind??null};
    if(faction==='Europe'){
     for(let i=snapshotTick;i<1380;i++)step();
     snapshot.stages={legs,shotsWhileMoving,highestFiringStop,totalAdvance:tank.x-x};
    }
    return snapshot;
   });
   const reports=[false,true].map(charge=>{
    const rows=compare(charge),[abrams,leopard,t90]=rows;
    const styles=abrams.lane>65&&abrams.escortGap<=ABRAMS_PERK_RULES.ESCORT_RADIUS&&leopard.range>t90.range+150&&leopard.idleSeconds>=1
     &&t90.flankDepth< -55&&rows.every(row=>row.shots>0);
    const orders=rows.every(row=>charge?row.order==='charge'&&row.advance>25:row.order===null);
    const {legs,shotsWhileMoving,highestFiringStop,totalAdvance}=leopard.stages;
    const staged=legs>=2&&shotsWhileMoving===0&&highestFiringStop>=1&&totalAdvance>leopard.advance+100;
    return {charge,rows,staged,ok:styles&&orders&&staged};
   });
   return {reports,ok:reports.every(report=>report.ok)};
  })()`);
  const tankPairs199=await window.webContents.executeJavaScript(`(async()=>{
   const {deployPendingSupport,tankSupportCount,tankSupportCallSize,updateSupportCommander}=await import('./tactical-support.js');
   const config={mode:'ArmorConflict',map:1,leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:199};
   const setup=()=>{
    const g=new __game.constructor(config);
    g.units=g.units.filter(u=>u.kind!=='tank');
    g.state.support.points=[1600,0];
    g.state.time=2;
    return g;
   };
   const g=setup(),target={x:g.width/2,z:25};
   const openSlots=tankSupportCallSize(g,0),pair=g.requestSupport(0,'tank',target),queue=g.state.support.pending.slice();
   const reserved=tankSupportCount(g,0),oneSlot=tankSupportCallSize(g,0);
   const purchase=g.events.filter(e=>e.type==='supportCalled'&&e.kind==='tank');
   const balance=g.state.support.points[0],cooldown=g.state.support.readyAt[0].tank;
   g.state.time=4.999;deployPendingSupport(g);
   const held=!g.units.some(u=>u.kind==='tank')&&g.state.support.pending.length===2;
   g.state.time=5;deployPendingSupport(g);
   const entry=g.units.filter(u=>u.kind==='tank');
   const arrivals=g.events.filter(e=>e.type==='supportArrived'&&e.kind==='tank');
   const distinct=entry.length===2&&entry[0].id!==entry[1].id&&entry[0].z!==entry[1].z
    &&entry[0].deployTarget.z!==entry[1].deployTarget.z;
   g.state.time=62;
   const last=g.requestSupport(0,'tank',target);
   const capped=tankSupportCallSize(g,0)===0&&tankSupportCount(g,0)===3;
   g.state.time=65;deployPendingSupport(g);
   const filled=g.units.filter(u=>u.kind==='tank').length===3&&g.state.support.pending.length===0;
   const ai=setup();ai.state.support.points=[500,500];ai.state.support.readyAt[1].steelFlood=120;
   updateSupportCommander(ai);
   const aiPair=[0,1].every(team=>ai.state.support.pending.filter(call=>call.team===team&&call.kind==='tank').length===2
    &&ai.state.support.points[team]===0&&tankSupportCount(ai,team)===2);
   return {pair,openSlots,oneSlot,queue:queue.map(({id,z,readyAt})=>({id,z,readyAt})),reserved,balance,cooldown,
    calls:purchase.length,held,distinct,arrivals:arrivals.length,last,filled,capped,aiPair,
    ok:openSlots===2&&pair.ok&&pair.supportCount===2&&pair.supportIds.length===2&&queue.length===2&&queue.every(call=>call.readyAt===5)
     &&reserved===2&&oneSlot===1&&purchase.length===1&&balance===1100&&cooldown===62&&held&&distinct&&arrivals.length===2
     &&last.ok&&capped&&filled&&aiPair};
  })()`);
  const tankBalance199={trackingAndRanges:healthCombat191,badges:shieldBadges191,positions:tankTactics198,pairDeployments:tankPairs199,
   ok:healthCombat191.ok&&shieldBadges191.ok&&tankTactics198.ok&&tankPairs199.ok};
  const tankCannonCapture200=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js');
   const {WEAPONS}=await import('./arsenal.js');
   const {TANK_CANNON_SPREAD_RULES:R,weaponSpread}=await import('./ballistics.js');
   const gun=WEAPONS.AbramsCannon,near=(a,b)=>Math.abs(a-b)<1e-7;
   const canvas=document.createElement('canvas');canvas.width=1150;canvas.height=620;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#18292d';ctx.fillRect(0,0,1150,620);
   ctx.fillStyle='#dcefe5';ctx.font='bold 28px sans-serif';ctx.fillText('v2.03 · 坦克主炮准星',35,43);
   const columns=['开炮前','开炮瞬间','准星回落后'];
   const centers=[340,636,932];
   ctx.font='18px sans-serif';ctx.textAlign='center';
   columns.forEach((label,i)=>ctx.fillText(label,centers[i],86));
   const rows=[['US','艾布拉姆斯'],['Europe','豹 2'],['Russia','T-90M']].map(([faction,label],row)=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:0,leftFaction:faction,rightFaction:'Europe',seed:200});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[]});
    g.state.time=6;g.random=()=>.999;
    const x=1000,z=680,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
    tank.coax.cooldown=tank.remote.cooldown=Infinity;
    g.control(tank);
    const aim={x:x+950,z},view=Object.create(__renderer);
    Object.assign(view,{game:g,canvas,ctx,width:1150,height:620,pixelStep:1,pointer:{x:636,y:170},
     aimControlsBlocked:false,supportTarget:null,drag:null,armorMuzzles:new Map(),aimWorldAt:()=>aim,
     project:(px,pz,h=0)=>({x:px-x,y:pz-z-h,scale:1})});
    const read=()=>view.aimIndicator();
    updateTank(g,tank,0,{aim});
    const cold=read(),expectedCold=gun.spread*.55*1.62;
    updateTank(g,tank,0,{fire:true,aim});
    const shot=g.bullets.find(b=>b.weapon===gun.name),hot=read(),matchesHot=near(hot.spread,weaponSpread(tank.cannon,gun,g.time));
    const t=g.time;
    g.state.time=t+R.RECOVERY_SECONDS/2;const mid=read();
    g.state.time=t+R.RECOVERY_SECONDS-.01;const preEnd=read();
    g.state.time=t+R.RECOVERY_SECONDS;const end=read();
    g.state.time=t+5;const settled=read();
    const firesInsideCone=shot&&near(Math.abs(Math.atan2(shot.dz,shot.dx)),cold.spread*.998);
    const measured=[cold,hot,mid,preEnd,end,settled].map(indicator=>({spread:indicator.spread,gap:indicator.gap}));
    const y=180+row*168;
    ctx.fillStyle='#2d4345';centers.forEach(center=>ctx.fillRect(center-136,y-72,272,144));
    ctx.font='bold 19px sans-serif';ctx.fillStyle='#dcefe5';ctx.textAlign='left';ctx.fillText(label,34,y+7);
    for(const [i,indicator] of [cold,hot,settled].entries()){
     view.aimIndicator=()=>({...indicator,x:centers[i],y,lines:[]});
     view.cursor();
    }
    const flares=hot.gap>=cold.gap+20&&hot.gap>mid.gap&&mid.gap>settled.gap;
    return {faction,measured,firesInsideCone,matchesHot,
     ok:R.BASE_MULTIPLIER===1.62&&R.BLOOM_MULTIPLIER===5&&R.RECOVERY_SECONDS===3.5&&tank.cannonShots===1
      &&near(cold.spread,expectedCold)&&near(hot.spread,cold.spread*5)&&preEnd.spread>end.spread
      &&near(end.spread,cold.spread)&&near(settled.spread,cold.spread)&&flares
      &&firesInsideCone&&matchesHot&&cold.lines.length===2&&hot.lines.length===2};
   });
   return {rows,image:canvas.toDataURL('image/png'),ok:rows.every(row=>row.ok)};
  })()`);
  const {image:tankCannonImage200,...cannonDispersal200}=tankCannonCapture200;
  if(tankCannonImage200)fs.writeFileSync(path.join(testOutput,'tank-cannon-recoil.png'),Buffer.from(tankCannonImage200.slice(tankCannonImage200.indexOf(',')+1),'base64'));
  const tankCannon200={cannonDispersal:cannonDispersal200,chassis:tankPerks195.leopard,
   ok:cannonDispersal200.ok&&tankPerks195.leopard.ok};
  const leopardRecoilCapture201=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js');
   const {WEAPONS}=await import('./arsenal.js');
   const {TANK_CANNON_SPREAD_RULES,weaponSpread}=await import('./ballistics.js');
   const canvas=document.createElement('canvas');canvas.width=1120;canvas.height=320;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#18292d';ctx.fillRect(0,0,1120,320);
   ctx.fillStyle='#dcefe5';ctx.font='bold 27px sans-serif';ctx.fillText('豹 2 · 开炮 2 秒后',30,40);
   const labels=['保持移动','停车后再起步','持续停车'];
   const runs=labels.map((label,col)=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:0,leftFaction:'Europe',rightFaction:'US',seed:201});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[]});
    g.state.time=12;g.random=()=>.5;
    const x=1000,z=680,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
    tank.hp=tank.maxHp*.60;tank.coax.cooldown=tank.remote.cooldown=Infinity;g.control(tank);
    const aim=()=>({x:tank.x+950,z:tank.z});
    const view=Object.create(__renderer);
    Object.assign(view,{game:g,canvas,ctx,width:1120,height:320,pixelStep:1,pointer:{x:200,y:170},
     aimControlsBlocked:false,supportTarget:null,drag:null,armorMuzzles:new Map(),aimWorldAt:aim,
     project:(wx,wz,h=0)=>({x:wx-tank.x,y:wz-tank.z-h,scale:1})});
    updateTank(g,tank,0,{aim:aim()});
    const cold=view.aimIndicator();
    updateTank(g,tank,0,{fire:true,aim:aim()});
    const peak=view.aimIndicator();
    let last=peak,monotonic=true,matched=true,pauseFrozen=false;
    for(let step=0;step<120;step++){
     const dt=1/60,moving=col===0||col===1&&step>=72;
     if(step===36){
      g.state.paused=true;
      const t=g.time;
      g.step(1,{aim:aim()});
      pauseFrozen=g.time===t&&view.aimIndicator().spread===last.spread;
      g.state.paused=false;
     }
     g.state.time+=dt;updateTank(g,tank,dt,{moveX:moving?1:0,aim:aim()});
     const sample=view.aimIndicator();
     monotonic=monotonic&&sample.spread<=last.spread+1e-7;
     matched=matched&&Math.abs(sample.spread-weaponSpread(tank.cannon,WEAPONS.AbramsCannon,g.time))<1e-7;
     last=sample;
    }
    const center=193+col*367;
    ctx.fillStyle='#2d4345';ctx.fillRect(center-167,64,334,215);
    ctx.font='19px sans-serif';ctx.textAlign='center';ctx.fillStyle='#dcefe5';ctx.fillText(label,center,104);
    view.aimIndicator=()=>({...last,x:center,y:183,lines:[]});
    view.cursor();
    return {label,cold:cold.spread,peak:peak.spread,spread:last.spread,gap:last.gap,
     monotonic,matched,pauseFrozen,ok:tank.cannonShots===1&&monotonic&&matched&&pauseFrozen};
   });
   const [moving,mixed,parked]=runs;
   const different=moving.spread>mixed.spread&&mixed.spread>parked.spread&&
    moving.gap>mixed.gap&&mixed.gap>parked.gap&&parked.spread<=parked.cold*1.055;
   return {runs,different,image:canvas.toDataURL('image/png'),
    ok:TANK_CANNON_SPREAD_RULES.LEOPARD_PARKED_RECOVERY_MULTIPLIER===1.75&&different&&runs.every(run=>run.ok)};
  })()`);
  const {image:leopardRecoveryImage201,...leopardRecovery201}=leopardRecoilCapture201;
  if(leopardRecoveryImage201)fs.writeFileSync(path.join(testOutput,'leopard-cannon-recovery.png'),Buffer.from(leopardRecoveryImage201.slice(leopardRecoveryImage201.indexOf(',')+1),'base64'));
  const tankRecoil201={cannon:cannonDispersal200,leopard:leopardRecovery201,ok:cannonDispersal200.ok&&leopardRecovery201.ok};
  const escortCapture202=await window.webContents.executeJavaScript(`(async()=>{
   const {ABRAMS_PERK_RULES:R}=await import('./faction-support.js');
   const canvas=document.createElement('canvas');canvas.width=1540;canvas.height=420;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#18292d';ctx.fillRect(0,0,1540,420);
   ctx.fillStyle='#dcefe5';ctx.font='bold 27px sans-serif';ctx.fillText('v2.03 · 艾布拉姆斯装甲护航',32,43);
   const view=Object.create(__renderer),scale=.60;
   Object.assign(view,{ctx,width:1540,height:420,pixelStep:1,boxes:[],armorMuzzles:new Map()});
   const panels=[[0,.61,'蓝方护航圈'],[1,.61,'橙方护航圈'],[0,.60,'生命值为 60%']].map(([team,fraction,label],index)=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:'US',rightFaction:'Europe',seed:202+index});
    Object.assign(g,{units:[],covers:[],vehicles:[],supplyStations:[],supports:[],events:[]});g.state.time=6;
    const x=1500,z=720,tank=g.spawnUnit(team,{kind:'tank',supportFaction:'us',x,z,targetX:x,targetZ:z});
    tank.hp=tank.maxHp*fraction;
    const left=22+index*505,center=left+243,ground=232;
    ctx.fillStyle='#34494b';ctx.fillRect(left,70,485,320);
    view.game=g;view.clock=g.time;
    view.project=(wx,wz,h=0)=>({x:center+(wx-x)*scale,y:ground+((wz-z)*.68-h)*scale,scale});
    const rings=[];
    view.groundRing=function(...args){rings.push(args);return Object.getPrototypeOf(view).groundRing.apply(this,args);};
    const radius=view.abramsEscortRadius(tank);
    const badge=view.abramsTank(tank).passiveFeedback.badges.includes('abramsEscort');
    ctx.fillStyle='#dcefe5';ctx.font='bold 20px sans-serif';ctx.textAlign='left';ctx.fillText(label,left+18,105);
    ctx.font='17px sans-serif';ctx.fillText(radius===350?'半径 350 游戏单位 · 友军步兵伤害 −15%':'护航效果已解除',left+18,385);
    const colors=['#74cee0','#e9a16a'],ring=rings[0];
    const bounds=fraction>.60?radius===350&&rings.length===1&&ring[0]===x&&ring[1]===z&&ring[2]===350&&ring[3]===colors[team]+'b5'&&ring[4]===colors[team]+'10'
     :radius===null&&rings.length===0;
    return {team,fraction,radius,ring:ring??null,badge,ok:bounds&&badge===(fraction>.60)};
   });
   const g=new __game.constructor({mode:'Battle',map:1,playerTeam:-1,leftFaction:'US',rightFaction:'Europe',seed:2020});
   Object.assign(g,{units:[],covers:[],vehicles:[],supplyStations:[],supports:[],events:[]});g.state.time=6;
   const x=1600,z=680;
   const tank=g.spawnUnit(0,{kind:'tank',x,z});
   const second=g.spawnUnit(0,{kind:'tank',x:x+50,z:z+40});
   const attacker=g.spawnUnit(1,{x:x+650,z,weapon:'AK'});
   const target=g.spawnUnit(0,{x:x+280,z:z+210,weapon:'AK'});
   const damage=(kind,state)=>{target.x=state.x;target.z=state.z;target.hp=target.maxHp=1000;return g.hit(target,100,{attacker,kind});};
   const near=(a,b)=>Math.abs(a-b)<1e-7,edge={x:x+280,z:z+210};
   const overlap=damage('blast',edge);
   second.hp=tank.maxHp*.60;
   const edgeAmounts=['bullet','blast','burn','melee'].map(kind=>damage(kind,edge));
   const outside=damage('blast',{x:x+280,z:z+210.01});
   tank.hp=tank.maxHp*.60;
   const inactive=damage('blast',edge);
   return {image:canvas.toDataURL('image/png'),panels,overlap,edgeAmounts,outside,inactive,
    ok:R.ESCORT_RADIUS===350&&R.ESCORT_DAMAGE_MULTIPLIER===.85&&panels.every(panel=>panel.ok)&&near(overlap,85)
     &&edgeAmounts.every(value=>near(value,85))&&near(outside,100)&&near(inactive,100)};
  })()`);
  const {image:escortImage202,...escortRange202}=escortCapture202;
  if(escortImage202)fs.writeFileSync(path.join(testOutput,'abrams-escort-range.png'),Buffer.from(escortImage202.slice(escortImage202.indexOf(',')+1),'base64'));
  const tankPassives202={escort:escortRange202,calibration:tankPerks195.leopard,ok:escortRange202.ok&&tankPerks195.leopard.ok};
  const calibrationHit203=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js');
   const {leopardCalibrationReady}=await import('./faction-support.js');
   const {drawVehiclePassiveFeedback}=await import('./vehicle-passive-art.js');
   const cases=['bullet','shield','ricochet'].map((impact,i)=>{
    const g=new __game.constructor({mode:'Battle',map:1,playerTeam:0,leftFaction:'Europe',rightFaction:'US',seed:203+i});
    Object.assign(g,{units:[],covers:[],vehicles:[],supplyStations:[],supports:[],events:[]});
    g.state.time=6;g.random=()=>.5;
    const x=1400,z=680,tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
    const opponent=g.spawnUnit(1,{kind:'tank',x:x+850,z,targetX:x+850,targetZ:z});
    g.control(tank);tank.coax.cooldown=tank.remote.cooldown=Infinity;
    const aim={x:x+850,z},check=()=>leopardCalibrationReady(tank);
    const badge=()=>drawVehiclePassiveFeedback({game:g,rect(){}},tank,{top:{x:100,y:100,scale:1}}).badges.includes('leopardCalibration');
    const step=seconds=>{g.state.time+=seconds;updateTank(g,tank,seconds,{aim});};
    step(2);const ready=check()&&badge();
    updateTank(g,tank,0,{aim,fire:true});
    const first=g.bullets.find(p=>p.sourceVehicleId===tank.id),heldAfterShot=check()&&badge();
    g.bullets=[];tank.cannon.cooldown=0;updateTank(g,tank,0,{aim,fire:true});
    const second=g.bullets.find(p=>p.sourceVehicleId===tank.id);
    g.bullets=[];
    const originalHp=tank.hp;
    if(impact==='ricochet'){
     g.fire(opponent.cannon,tank);
     g.random=()=>0;
     g.updateBullets(1);
    }else{
     if(impact==='shield')tank.forcefield={hp:200,maxHp:200};
     g.hit(tank,100,{attacker:opponent,kind:'bullet'});
    }
    const verifiedImpact=impact==='ricochet'?g.events.some(e=>e.type==='armorRicochet'&&e.targetId===tank.id)&&tank.hp===originalHp
     :impact==='shield'?tank.hp===originalHp&&tank.forcefield.hp<200:tank.hp<originalHp;
    const interrupted=!check()&&!badge();
    step(1);
    const charging=!check();
    g.hit(tank,100,{attacker:opponent,kind:'blast'});
    step(1.99);const lastHitRestarts=!check()&&!badge();
    step(.01);const recovered=check()&&badge();
    g.bullets=[];g.random=()=>.85;tank.cannon.cooldown=0;updateTank(g,tank,0,{aim,fire:true});
    const fresh=g.bullets.find(p=>p.sourceVehicleId===tank.id);
    const firstCritical=first?.leopardCriticalShot===true,rearmed=fresh?.leopardCriticalShot===true,secondOrdinary=!!second&&!second.leopardCriticalShot;
    return {impact,ready,heldAfterShot,verifiedImpact,interrupted,charging,lastHitRestarts,recovered,projectileSpeed:first?.speed,firstCritical,rearmed,secondOrdinary,
     ok:ready&&heldAfterShot&&verifiedImpact&&interrupted&&charging&&lastHitRestarts&&recovered&&first?.speed===5670&&firstCritical&&rearmed&&secondOrdinary};
   });
   return {cases,ok:cases.every(row=>row.ok)};
  })()`);
  const tankAccuracy203={calibration:calibrationHit203,escort:escortRange202,cannon:cannonDispersal200,
   ok:calibrationHit203.ok&&escortRange202.ok&&cannonDispersal200.ok};
  const steelCard204=await window.webContents.executeJavaScript(`(async()=>{
   const $=s=>document.querySelector(s),f=$('#config-form');
   if($('#support-menu').open)$('#close-support').click();
   if(!f.closest('dialog').open)$('#setup').click();
   f.elements.mode.value='ArmorConflict';
   f.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));
   f.elements.leftFaction.value='Europe';f.elements.rightFaction.value='Russia';f.elements.playerTeam.value='0';
   f.requestSubmit();
   const g=__game;
   const own=g.units.filter(u=>u.team===0&&u.kind==='tank');
   const z=g.depth/2;
   if(own.length===2)g.spawnUnit(0,{kind:'tank',x:350,z,targetX:1100,targetZ:z});
   g.state.support.points=[1500,0];
   $('#support-open').click();
   const openingCard=$('#support-menu [data-kind=steelFlood]');
   const openingBlocked=openingCard?.querySelector('button[data-support]')?.disabled&&
    openingCard.querySelector('.support-status').textContent.includes('150')&&g.state.support.readyAt.every(slot=>slot.steelFlood===150);
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   window.__steelOpening207=openingBlocked;
   return {openingBlocked,ok:openingBlocked};
  })()`,true);
  if(steelCard204.ok)fs.writeFileSync(path.join(testOutput,'steel-flood-opening.png'),(await window.webContents.capturePage()).toPNG());
  const steelReady207=await window.webContents.executeJavaScript(`(()=>{
   const $=s=>document.querySelector(s),g=__game;
   $('#close-support').click();g.state.time=150;$('#support-open').click();
   const panel=$('#support-menu'),card=panel.querySelector('[data-kind=steelFlood]'),tank=panel.querySelector('[data-support=tank]');
   const button=card?.querySelector('button[data-support]'),details=card?.querySelector('small')?.textContent;
   const title=card?.querySelector('h3')?.textContent,summary=card?.querySelector('.support-card-summary')?.textContent;
   return {title,summary,details,ordinaryBlocked:tank?.disabled,available:!button?.disabled,openingBlocked:window.__steelOpening207,
    ok:window.__steelOpening207&&panel.open&&title==='钢铁洪流'&&summary.includes('5 辆豹 2')&&details.includes('冷却 120 秒')&&details.includes('开局冷却 150 秒')&&tank?.disabled&&button&&!button.disabled};
  })()`,true);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  if(steelReady207.ok)fs.writeFileSync(path.join(testOutput,'steel-flood-support.png'),(await window.webContents.capturePage()).toPNG());
  const steelDeployment205=await window.webContents.executeJavaScript(`(async()=>{
   const {tankSupportCount,updateSupportCommander}=await import('./tactical-support.js');
   const {updateTank}=await import('./tank-support.js');
   const g=__game,r=__renderer,pointsBefore=g.state.support.points[0],now=g.time;
   const button=document.querySelector('#support-menu button[data-support=steelFlood]');
   const caption=button?.textContent;
   if(!button||button.disabled)return {caption,ok:false};
   button.click();
   g.state.paused=true;
   const units=g.units.filter(u=>u.steelFlood&&u.team===0);
   const lanes=units.map(u=>u.deployTarget.z),points=g.state.support.points[0],cooldown=g.state.support.readyAt[0].steelFlood-now;
   const normal=tankSupportCount(g,0),pending=g.state.support.pending.filter(call=>call.kind==='steelFlood').length;
   const spawned=units.length===5&&units.every(u=>u.supportFaction==='eu'&&u.hp===5000&&u.deployTarget.x===g.width/2);
   const noTarget=!r.supportTarget&&document.querySelector('#support-target-banner').hidden;
   const closed=!document.querySelector('#support-menu').open;
   const starts=units.map(u=>u.x);
   // Follow each approach through the normal movement updater, holding the
   // opposition still to isolate the approach from combat damage.
   g.state.paused=false;
   for(let i=0;i<Math.ceil(g.width/2/90*60)&&units.some(u=>!u.deploymentComplete);i++){
    g.state.time+=1/60;
    for(const unit of units)if(!unit.deploymentComplete)updateTank(g,unit,1/60);
   }
   const reached=units.map((u,i)=>({advance:u.x-starts[i],distance:Math.abs(u.x-g.width/2),free:!!u.roam&&!u.rally&&u.deploymentComplete}));
   g.state.paused=true;
   const h=new g.constructor({mode:'ArmorConflict',map:1,leftFaction:'Europe',rightFaction:'Russia',playerTeam:0,seed:205});
   h.state.support.points[1]=1500;
   h.state.time=150;
   updateSupportCommander(h);
   const first=h.events.find(e=>e.type==='supportAI'&&e.team===1);
   const priority=first?.kind==='steelFlood'&&first.supportCount===5&&h.units.filter(u=>u.team===1&&u.steelFlood).length===5
    &&h.state.support.pending.length===0;
   return {caption,unitCount:units.length,lanes,points,cooldown,normal,pending,spawned,noTarget,closed,reached,priority,
    ok:caption==='呼叫钢铁洪流'&&spawned&&new Set(lanes).size===5&&pointsBefore===1500&&points===0&&Math.abs(cooldown-120)<1e-7
     &&normal===3&&pending===0&&noTarget&&closed&&reached.every(row=>row.free&&row.advance>500&&row.distance<=110)&&priority};
  })()`,true);
  const steelFlood205={card:steelReady207,deployment:steelDeployment205,ok:steelReady207.ok&&steelDeployment205.ok};
  const steelFlood204={card:steelReady207,deployment:steelDeployment205,ok:steelFlood205.ok};
  const armorMap210=await window.webContents.executeJavaScript(`(async()=>{
   const {ARMOR_BATTLEFIELD,MAPS,MONSTER_BATTLEFIELD}=await import('./battlefields.js');
   const g=__game,r=__renderer,field=g.map,game=new g.constructor({mode:'Battle',map:ARMOR_BATTLEFIELD.id});
   const ordinaryIsolation=MAPS.includes(game.map)&&!MAPS.includes(ARMOR_BATTLEFIELD);
   game.restart({mode:'Monster',map:ARMOR_BATTLEFIELD.id});
   const monsterIsolation=game.map===MONSTER_BATTLEFIELD;
   game.restart({mode:'ArmorConflict',map:4});
   const forcedMap=field===ARMOR_BATTLEFIELD&&game.map===ARMOR_BATTLEFIELD&&game.config.map===ARMOR_BATTLEFIELD.id;
   const rows=[0,1].map(team=>game.supplyStations.filter(s=>s.team===team).sort((a,b)=>a.z-b.z));
   const stations=game.supplyStations.length===6&&rows[0].every((s,i)=>rows[1][i].x+s.x===game.width&&rows[1][i].z===s.z)
    &&rows[0][1].z*2===rows[0][0].z+rows[0][2].z;
   const openingTanks=[0,1].every(team=>game.units.filter(u=>u.kind==='tank'&&u.team===team).map(u=>u.z).join()===ARMOR_BATTLEFIELD.openingTankLanes.join());
   const routes=field.layout.routes.map(route=>route.id);
   g.state.paused=true;
   Object.assign(r.camera,{follow:false,followPlayer:false,x:g.width/2,z:g.depth/2});
   r.adjustZoom(100000);r.draw(0);
   const a=r.project(0,0),b=r.project(g.width,g.depth);
   const fit=r.camera.zoom<.4&&a.x>=0&&a.y>=0&&b.x<=r.width&&b.y<=r.height;
   return {key:field.key,width:field.width,depth:field.depth,ordinaryIsolation,monsterIsolation,forcedMap,stations,openingTanks,routes,fit,
    ok:forcedMap&&ordinaryIsolation&&monsterIsolation&&stations&&openingTanks&&fit&&field.width===7100&&field.depth===3280&&routes.join()==='freight,casting,slag,west-link,east-link'};
  })()`);
  await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  if(armorMap210.ok){
   const overview=(await window.webContents.capturePage()).toPNG();
   for(const name of ['armor-conflict-map.png','armor-logistics-213.png'])fs.writeFileSync(path.join(testOutput,name),overview);
  }
  const leopardCritical207=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js');
   const {drawProjectile}=await import('./vehicle-art.js');
   const {LEOPARD_CRITICAL_IMPACT_AUDIO:cue}=await import('./audio.js');
   const canvas=document.createElement('canvas');canvas.width=960;canvas.height=302;
   const impactCanvas=document.createElement('canvas');impactCanvas.width=960;impactCanvas.height=336;
   let impactEvent;
   const c=canvas.getContext('2d');
   c.fillStyle='#182527';c.fillRect(0,0,canvas.width,canvas.height);
   c.fillStyle='#dce3d4';c.font='bold 24px sans-serif';c.fillText('豹 2 · 远距校准',32,44);
   const rows=[['普通炮弹',.35],['首发暴击 · 双倍伤害',.90]].map(([title,roll],i)=>{
    const g=new __game.constructor({mode:'ArmorConflict',map:1,playerTeam:0,leftFaction:'Europe',rightFaction:'Russia',seed:207});
    Object.assign(g,{units:[],vehicles:[],supports:[],covers:[],supplyStations:[],events:[],bullets:[],traces:[]});
    const tank=g.spawnUnit(0,{kind:'tank',x:1200,z:680,targetX:1200,targetZ:680});
    const target=g.spawnUnit(1,{kind:'tank',x:2490,z:680});
    tank.remote.cooldown=Infinity;g.state.time=2;updateTank(g,tank,2,{});
    if(i===0){g.random=()=>.5;g.fire(tank.cannon,target);g.bullets.pop();tank.cannon.cooldown=0;}
    const rolls=[.5,.5,roll];g.random=()=>rolls.shift()??.9;
    if(!g.fire(tank.cannon,target))return {title,error:'cannon did not fire'};
    const shell=g.bullets.at(-1);
    g.updateBullets(600/shell.speed);
    const y=i===0?124:236,x=shell.x,z=shell.z,h=shell.h;
    c.fillStyle=i===0?'#223031':'#2b2c2b';c.fillRect(32,y-55,896,94);
    c.fillStyle=i===0?'#d5ddd2':'#ffa69a';c.font='18px sans-serif';c.fillText(title,52,y+7);
    const view=Object.create(__renderer);
    Object.assign(view,{canvas,ctx:c,project:(px,pz,height)=>({x:813+(px-x)*1.05,y:y+(pz-z)*.3-(height-h)*.65,scale:1.05})});
    const shape=drawProjectile(view,shell);
    const before=target.hp;
    g.updateBullets(1);
    const hit=g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id);
    const trace=g.traces.find(t=>t.projectile===shell);
    const impact=g.effects.find(e=>e.type==='leopardCriticalImpact');
    const event=g.events.find(e=>e.type==='leopardCriticalImpact');
    if(impact&&trace&&event){
     impactEvent=event;
     const ctx=impactCanvas.getContext('2d');
     ctx.fillStyle='#182527';ctx.fillRect(0,0,960,336);
     ctx.fillStyle='#223031';ctx.fillRect(32,68,896,235);
     ctx.fillStyle='#ffb6a4';ctx.font='bold 24px sans-serif';ctx.fillText('豹 2 · 暴击命中',32,44);
     const impactView=Object.create(__renderer);
     Object.assign(impactView,{game:g,canvas:impactCanvas,ctx,armorMuzzles:new Map(),
      project:(px,pz,height)=>({x:689+(px-impact.x)*1.15,y:208+(pz-impact.z)*.65-(height-impact.h)*.85,scale:1.15})});
     impactView.trace({...trace,life:trace.life-.095});
     impactView.effect({...impact,life:impact.life-.095});
    }
    return {title,roll,kind:shape.kind,trailLength:shape.trailLength,segments:shape.trailSegments,
     damage:shell.damage,dealt:before-target.hp,flag:shell.leopardCriticalShot===true,hit,fade:trace?.life,
     impactDuration:impact?.duration??0,impactCue:event?.targetId===target.id};
   });
   let audio={ok:false};
   if(impactEvent){
    const context=new AudioContext(),probe=new __audio.constructor();
    await context.resume();
    probe.context=context;probe.output=context.createGain();probe.output.gain.value=0;probe.output.connect(context.destination);
    const voices=await probe.handle([impactEvent],impactEvent);
    const sample=probe.buffers.get(cue.sample),duration=sample?.duration;
    const data=sample?.getChannelData(0),nonSilent=data?.some(value=>Math.abs(value)>.03);
    audio={played:voices.length===1&&voices[0],duration,nonSilent,gain:cue.gain,ok:voices.length===1&&!!voices[0]&&nonSilent&&Math.abs(duration-.38)<.001};
    await context.close();
   }
   const [normal,critical]=rows;
   return {rows,audio,image:canvas.toDataURL('image/png'),impactImage:impactCanvas.toDataURL('image/png'),
    ok:normal.hit&&critical.hit&&normal.kind==='leopardCannon'&&!normal.flag&&!normal.impactCue&&normal.impactDuration===0
    &&critical.kind==='leopardCriticalCannon'&&critical.flag&&critical.segments>0&&critical.trailLength===405
    &&critical.damage===2*normal.damage&&normal.dealt>0&&critical.dealt===2*normal.dealt&&critical.fade===.45
    &&critical.impactCue&&critical.impactDuration===.42&&audio.ok};
  })()`,true);
  const {image:leopardCriticalImage,impactImage:leopardImpactImage,...leopardCriticalReport}=leopardCritical207;
  if(leopardCriticalReport.ok)fs.writeFileSync(path.join(testOutput,'leopard-critical-cannon.png'),Buffer.from(leopardCriticalImage.split(',')[1],'base64'));
  if(leopardCriticalReport.ok)fs.writeFileSync(path.join(testOutput,'leopard-critical-impact.png'),Buffer.from(leopardImpactImage.split(',')[1],'base64'));
  const calibrationCrit207={opening:steelCard204,ready:steelReady207,leopard:leopardCriticalReport,
   ok:steelCard204.ok&&steelReady207.ok&&leopardCriticalReport.ok};
  const tankPriority208=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js');
   const {groundVehicleHitVolumes}=await import('./ground-vehicle-collision.js');
   const rows=['US','Europe','Russia'].map(leftFaction=>{
    const g=new __game.constructor({mode:'ArmorConflict',map:1,playerTeam:-1,leftFaction,rightFaction:'Normal',seed:208});
    Object.assign(g,{units:[],vehicles:[],supports:[],covers:[],supplyStations:[],events:[],bullets:[]});
    const tank=g.spawnUnit(0,{kind:'tank',x:1200,z:700,targetX:1200,targetZ:700});
    const foot=g.spawnUnit(1,{x:1580,z:700});
    const armor=g.spawnUnit(1,{kind:'tank',x:1920,z:720});
    tank.cannon.cooldown=tank.coax.cooldown=tank.remote.cooldown=Infinity;
    updateTank(g,tank,.3);
    const [armorHull]=groundVehicleHitVolumes(armor),center=(armorHull.minX+armorHull.maxX)/2;
    const prioritized=[tank.cannonAimX,tank.remoteAimX].every(x=>Math.abs(x-center)<1e-7);
    armor.hp=0;
    updateTank(g,tank,.3);
    const fallback=tank.cannonAimX===foot.x&&tank.remoteAimX===foot.x;
    return {faction:leftFaction,prioritized,fallback,ok:prioritized&&fallback};
   });
   return {rows,ok:rows.every(row=>row.ok)};
  })()`);
  const armorImpact208={priorities:tankPriority208,impact:leopardCriticalReport,chassis:tankPerks195.leopard.chassis,
   markedDamageRatio:tankPerks195.t90.markedDamageRatio,ok:tankPriority208.ok&&leopardCriticalReport.ok&&tankPerks195.leopard.ok&&tankPerks195.t90.ok};
  const leopardTuning209={repair:tankProgress192.repairs,tactics:tankTactics198.reports,criticalAudio:leopardCriticalReport.audio,
   ok:tankProgress192.ok&&tankTactics198.ok&&leopardCriticalReport.ok&&leopardCriticalReport.audio.gain===2.625};
  const armorCalibration210={map:armorMap210,mapPicker:armorMode185.separateMapUI,calibration:calibrationHit203.cases,
   firstShotGuaranteed:calibrationHit203.cases.every(row=>row.firstCritical&&row.rearmed&&row.secondOrdinary),steelRoutes:steelDeployment205.reached,
   ok:armorMap210.ok&&armorMode185.separateMapUI&&calibrationHit203.ok&&leopardCriticalReport.ok&&steelDeployment205.ok};
  const tankChanges211=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTank}=await import('./tank-support.js');
   const {VEHICLE_PASSIVE_RULES:R}=await import('./faction-support.js');
   const {ABRAMS_PENETRATOR_RULES:P}=await import('./ballistics.js');
   const {ARMOR_BATTLEFIELD:field}=await import('./battlefields.js');
   const {createScenery}=await import('./scenery.js');
   const old=__renderer,Game=__game.constructor;
   const clean=faction=>{
    const g=new Game({mode:'Battle',map:1,playerTeam:0,leftFaction:faction,rightFaction:'US',seed:211});
    Object.assign(g,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],bullets:[]});
    g.random=()=>.5;
    return g;
   };
   const coverShot=(kind,du)=>{
    const g=clean('US'),x=850,z=800;
    const tank=g.spawnUnit(0,{kind:'tank',x,z,targetX:x,targetZ:z});
    const target=g.spawnUnit(1,{x:x+650,z});
    target.hp=target.maxHp=2400;
    const c={id:'probe-cover',type:kind==='wall'?'terrain':kind==='crate'?'crate':'sandbag',x:x+80,z,w:32,d:76,h:100,hp:9999,maxHp:9999};
    if(kind==='crate'){
     const sitter=g.spawnUnit(1,{x:x+118,z:z+47});
     sitter.covering={coverId:c.id,x:sitter.x,z:sitter.z,side:1};
    }else if(kind==='rear'){c.team=1;c.rearDefense=true;}
    else {c.terrainSolid=true;c.indestructible=true;}
    g.covers=[c];tank.cannon.shotSequence=du?3:0;
    const wouldBlock=g.blocksBulletFor(c,0);
    const fired=g.fire(tank.cannon,{x:x+2200,z}),round=g.bullets.at(-1);
    g.random=()=>0;
    g.updateBullets(.6);
    const reached=g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id);
    const coverImpact=g.events.some(e=>e.type==='bulletImpact'&&e.coverId===c.id);
    const pass=du&&kind!=='wall';
    return {kind,du,reached,coverImpact,clipped:round?.muzzleClipped,
     ok:!!(fired&&round&&wouldBlock&&!!round.penetrating===du&&(pass?reached&&!coverImpact&&!round.muzzleClipped&&target.hp<target.maxHp&&c.hp===9999:!reached&&coverImpact&&round.muzzleClipped&&target.hp===target.maxHp))};
   };
   const cover=[coverShot('crate',false),coverShot('crate',true),coverShot('rear',true),coverShot('wall',true)];
   const rate=fraction=>{
    const g=clean('Russia'),tank=g.spawnUnit(0,{kind:'tank',x:1600,z:700});
    tank.hp=tank.maxHp*fraction;
    for(const slot of ['coax','remote'])g.fire(tank[slot],{x:2000,z:700});
    return [tank.coax.cooldown,tank.remote.cooldown];
   };
   const ordinary=rate(.3),close=rate(.299),fireRate=ordinary.map((n,i)=>n/close[i]);
   const peek=new Game({mode:'ArmorConflict',seed:211});
   const terrain=peek.covers.filter(c=>c.terrainSolid),props=createScenery(peek);
   const removed=['terrain-ironworks-west-furnace','terrain-ironworks-east-slag-rampart'];
   const kept=['terrain-ironworks-east-furnace','terrain-ironworks-west-slag-rampart'];
   const plots=peek.map===field&&removed.every(id=>!terrain.some(c=>c.id===id)&&!props.some(p=>p.anchorTerrainId===id))&&kept.every(id=>terrain.some(c=>c.id===id));
   const alignment=[];
   for(const faction of ['US','Europe','Russia'])for(const facing of [1,-1])for(const pitch of [1,-1]){
    const g=clean(faction),tank=g.spawnUnit(0,{kind:'tank',x:1600,z:820});
    g.control(tank);
    const aim={x:tank.x+facing*400,z:tank.z+pitch*690};
    updateTank(g,tank,1,{aim});
    const canvas=document.createElement('canvas');canvas.width=900;canvas.height=570;
    const view=Object.create(old);
    Object.assign(view,{game:g,canvas,ctx:canvas.getContext('2d'),width:900,height:570,scale:1.23,pixelStep:1,boxes:[],armorMuzzles:new Map(),
     camera:{x:tank.x,z:tank.z},shakeOffset:{x:0,y:0},pointer:{x:450,y:285},aimControlsBlocked:false,supportTarget:null,drag:null,aimWorldAt:()=>aim});
    const {mainBarrel}=view.abramsTank(tank), {lines}=view.aimIndicator();
    const {root,muzzle}=mainBarrel,dx=muzzle.x-root.x,dy=muzzle.y-root.y,len=Math.hypot(dx,dy);
    const offset=point=>point?Math.abs(dx*(point.y-root.y)-dy*(point.x-root.x))/len:Infinity;
    const errors=lines.map(l=>Math.max(offset(l.screenFrom),offset(l.screenTo)));
    alignment.push({faction,facing,pitch,errors,ok:lines.length===2&&len>1&&Math.abs(dy)>3&&Math.sign(dx)===facing&&errors.every(error=>error<1e-6)});
   }
   const criticalChance=R.leopardCalibrationCriticalChance;
   return {cover,fireRate,plots,alignment,criticalChance,collisionPadding:P.COLLISION_PADDING,
    ok:plots&&criticalChance===.35&&P.COLLISION_PADDING===18&&cover.every(row=>row.ok)&&fireRate.every(n=>Math.abs(n-1.25)<1e-8)&&alignment.every(row=>row.ok)};
  })()`);
  const tankRefinement211={...tankChanges211,ok:tankChanges211.ok&&armorCalibration210.ok&&armorThresholds189.ok&&cannonAndEntry194.ok};
  const blastCapture212=await window.webContents.executeJavaScript(`(async()=>{
   const {drawCannonBlast}=await import('./vehicle-art.js'),canvas=document.createElement('canvas');
   canvas.width=1490;canvas.height=329;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#18292c';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.font='bold 22px sans-serif';ctx.fillStyle='#f2dcaa';ctx.fillText('载具主炮 · 爆炸演示',22,31);
   const stages=[
    ['主炮 · 火球',.15,'AbramsCannon',250,.55],
    ['主炮 · 冲击波',.41,'AbramsCannon',250,.55],
    ['主炮 · 烟尘散去',.78,'AbramsCannon',250,.55],
    ['BMPT · 机炮对照',.28,'BMPTAutocannon',110,.34],
   ];
   const rows=stages.map(([label,t,weapon,radius,duration],i)=>{
    const x=12+i*369,y=49,center=x+176,ground=y+200,scale=.72;
    ctx.fillStyle='#354345';ctx.fillRect(x,y,356,263);
    ctx.fillStyle='#424744';ctx.fillRect(x,ground-34,356,97);
    ctx.save();ctx.beginPath();ctx.rect(x+1,y+1,354,261);ctx.clip();
    const view=Object.create(__renderer);
    Object.assign(view,{ctx,width:canvas.width,height:canvas.height,pixelStep:1,
     project:(px,pz,h=0)=>({x:center+(px-1400)*scale,y:ground+((pz-810)*.68-h)*scale,scale})});
    const result=drawCannonBlast(view,{x:1400,z:810,h:0,team:0,weapon,radius,duration,life:duration*(1-t)});
    ctx.restore();
    ctx.fillStyle='#ebdabb';ctx.font='16px sans-serif';ctx.fillText(label,x+12,y+25);
    return {t,...result};
   });
   const [early,middle,late,light]=rows;
   return {image:canvas.toDataURL('image/png'),rows,ok:early.kind==='cannon'&&early.flame>0&&early.sparks>0&&early.debris>0&&
    middle.shockRadius>early.shockRadius&&middle.dust>0&&late.smoke>0&&light.kind==='autocannon'&&light.debris===0&&light.sparks<early.sparks};
  })()`);
  const {image:blastImage212,...cannonBlast212}=blastCapture212;
  if(cannonBlast212.ok)fs.writeFileSync(path.join(testOutput,'vehicle-cannon-blast-212.png'),Buffer.from(blastImage212.split(',')[1],'base64'));
  const fieldSize212=await window.webContents.executeJavaScript(`(async()=>{
   const {ARMOR_CONFLICT_RULES,PLAYABLE_MODES}=await import('./game-modes.js');
   const {INFANTRY_CORPSE_DURATION,ARMOR_WRECK_DURATION,remainsOpacity,Game}=await import('./engine.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const stage=mode=>new Game({mode,map:1,leftFaction:'US',rightFaction:'Europe',playerTeam:-1,seed:212});
   const g=stage('ArmorConflict'), infantry=team=>g.units.filter(u=>u.kind==='human'&&u.hp>0&&u.team===team);
   const cap=ARMOR_CONFLICT_RULES.INFANTRY_CAP;
   const opening=[0,1].map(team=>infantry(team).length);
   for(const team of [0,1])while(infantry(team).length<62)g.spawnUnit(team);
   g.downUnit(infantry(0)[0]);g.state.time=8;
   g.updateMode(0);
   const cargo=g.vehicles.map(v=>v.cargo.length),whileRiding=[0,1].map(team=>infantry(team).length);
   for(let i=0;i<30&&g.vehicles.length;i++)g.updateVehicles(1);
   const onFoot=[0,1].map(team=>infantry(team).filter(u=>u.state!=='ride').length);
   const tanks=[0,1].map(team=>g.units.filter(u=>u.team===team&&u.kind==='tank').length);
   g.state.time=50;g.updateMode(0);
   const stable=g.vehicles.length===0&&g.dispatchVehicle(0,8)===null;
   const life=stage('Battle'),body=life.units.find(u=>u.kind==='human'&&u.team===1),tank=life.spawnUnit(1,{kind:'tank',x:2050,z:770});
   life.state.support.points[1]=4000;life.requestSupport(1,'armor',{x:2100,z:870});
   const ifv=life.supports.find(s=>s.kind==='armor');
   life.killUnit(body);life.killUnit(tank);life.killUnit(ifv);
   const advance=dt=>{life.state.time+=dt;updateTacticalSupport(life,dt);life.updateRemains(dt);};
   advance(29);
   const before=life.units.includes(body)&&life.armorWrecks.includes(tank)&&life.armorWrecks.includes(ifv);
   const opacity=[remainsOpacity(body.deadTime,INFANTRY_CORPSE_DURATION),remainsOpacity(tank.wreckVisualAge,ARMOR_WRECK_DURATION)];
   advance(3);
   const wreckExpired=!life.armorWrecks.includes(tank)&&!life.armorWrecks.includes(ifv)&&!life.supports.includes(ifv)&&life.units.includes(body);
   advance(4);
   const bodyExpired=!life.units.includes(body);
   return {cap,opening,cargo,whileRiding,onFoot,tanks,stable,before,opacity,wreckExpired,bodyExpired,infantryTime:INFANTRY_CORPSE_DURATION,wreckTime:ARMOR_WRECK_DURATION,
    ok:cap===64&&PLAYABLE_MODES.ArmorConflict.description.includes('64')&&opening.join()==='32,32'&&cargo.join()==='1,1,1,1'&&whileRiding.join()==='64,64'&&
     onFoot.join()==='64,64'&&tanks.join()==='2,2'&&stable&&before&&opacity.join()==='1,0.75'&&wreckExpired&&bodyExpired&&INFANTRY_CORPSE_DURATION===36&&ARMOR_WRECK_DURATION===32};
  })()`);
  const boreAxis212=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {updateTank}=await import('./tank-support.js');
   const {projectileProjection}=await import('./vehicle-art.js');
   const {bulletHeightAt}=await import('./ballistics.js');
   const sample=(faction,facing,pitch,roll)=>{
    const g=new Game({mode:'ArmorConflict',leftFaction:faction,rightFaction:'US',playerTeam:0,seed:212});
    Object.assign(g,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],bullets:[]});
    g.random=()=>roll;
    const tank=g.spawnUnit(0,{kind:'tank',x:3500,z:1640});
    g.control(tank);tank.remote.cooldown=Infinity;
    const aim={x:tank.x+facing*650,z:tank.z+pitch};
    updateTank(g,tank,1,{aim});
    const canvas=document.createElement('canvas');canvas.width=940;canvas.height=540;
    const r=Object.create(__renderer);
    Object.assign(r,{game:g,canvas,ctx:canvas.getContext('2d'),width:940,height:540,scale:1.12,pixelStep:1,boxes:[],armorMuzzles:new Map(),
     camera:{x:tank.x+130,z:tank.z-125},shakeOffset:{x:0,y:0}});
    const shape=r.abramsTank(tank);
    updateTank(g,tank,0,{fire:true,aim});
    const rows=['AbramsCannon','AbramsCoax'].map((weapon,i)=>{
     const b=g.bullets.find(p=>p.weapon===weapon),axis=b?.tankBore?.axis,barrel=i?shape.coaxialBarrel:shape.mainBarrel;
     if(!axis||!barrel?.muzzle)return {weapon,ok:false};
     const project=projectileProjection(r,b),point=d=>({x:b.originX+b.dx*d,z:b.originZ+b.dz*d,h:bulletHeightAt(b,d)});
     const muzzle=project(point(0)),near=project(point(20)),far=project(point(400)),expected=r.project(point(400));
     const launchError=Math.hypot(muzzle.x-barrel.muzzle.x,muzzle.y-barrel.muzzle.y),farError=Math.hypot(far.x-expected.x,far.y-expected.y);
     const dx=Math.cos(barrel.angle),dy=Math.sin(barrel.angle);
     const nearError=Math.abs(dx*(near.y-muzzle.y)-dy*(near.x-muzzle.x));
     const offset=axis.dx*b.dz-axis.dz*b.dx;
     return {weapon,launchError,farError,nearError,offset,ok:launchError<.01&&farError<.01&&
      (roll===.5?nearError<.01&&Math.abs(offset)<1e-7:Math.abs(offset)>1e-5)};
    });
    return {faction,facing,pitch,roll,rows,ok:rows.every(r=>r.ok)};
   };
   const angles=[];
   for(const faction of ['US','Europe','Russia'])for(const side of [-1,1])for(const pitch of [-800,800])angles.push(sample(faction,side,pitch,.5));
   const spread=[sample('US',1,80,.12),sample('US',1,80,.88)],opposite=spread[0].rows.every((row,i)=>row.offset*spread[1].rows[i].offset<0);
   return {angles,spread,ok:angles.every(r=>r.ok)&&spread.every(r=>r.ok)&&opposite};
  })()`);
  const armorCombat212={field:fieldSize212,visual:cannonBlast212,bore:boreAxis212,
   ok:fieldSize212.ok&&cannonBlast212.ok&&boreAxis212.ok};
  const supportRepair206=await window.webContents.executeJavaScript(`(async()=>{
   const {updateSupportCommander,setAutomaticSupport}=await import('./tactical-support.js');
   const {TANK_RULES,updateTank,tankStationRepairRadius}=await import('./tank-support.js');
   const g=new __game.constructor({mode:'ArmorConflict',map:1,playerTeam:0,leftFaction:'Europe',rightFaction:'Russia',seed:206});
   const bank=g.state.support;
   setAutomaticSupport(g,0,'steelFlood',true);
   bank.points=[1499,1499];
   const called=()=>g.events.filter(e=>e.type==='supportCalled').map(e=>e.kind);
   g.state.time=150;updateSupportCommander(g);
   const parked=called().length===0&&bank.points.every(n=>n===1499);
   bank.points=[1500,1500];updateSupportCommander(g);
   const paid=called().join()==='steelFlood,steelFlood'&&bank.points.every(n=>n===0);
   const deadline=bank.readyAt[1].steelFlood;
   bank.points=[1499,1499];g.state.time=deadline-.5;
   updateSupportCommander(g);
   const during=called().slice(2).join()==='tank,tank'&&bank.points.every(n=>n===999);
   bank.points=[1499,1499];g.state.time=deadline;
   const before=called().length;
   updateSupportCommander(g);
   const resumed=called().length===before&&bank.points.every(n=>n===1499);
   bank.points=[1500,1500];updateSupportCommander(g);
   const repeated=called().slice(before).join()==='steelFlood,steelFlood'&&bank.points.every(n=>n===0);
   const repairs=['Battle','ArmorConflict','Monster'].map(mode=>{
    const game=new g.constructor({mode,map:1,playerTeam:0,playerFaction:'Europe',leftFaction:'Europe',rightFaction:'Russia',seed:206});
    Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[]});
    const x=700,z=game.depth/2,m={},radius=tankStationRepairRadius(game);
    for(const [label,supportFaction,faction,rate] of [['leopard','eu','Europe',240],['abrams','us','US',300]]){
     game.supplyStations=[{team:0,x,z,ownerFaction:faction}];
     const tank=game.spawnUnit(0,{kind:'tank',supportFaction,faction,ownerFaction:faction,x:x+radius+1,z});
     tank.hp=2500;
     updateTank(game,tank,1,{});
     const outside=tank.hp;
     tank.x=x+radius;
     updateTank(game,tank,1,{});
     m[label]={outside,gain:tank.hp-outside,repairing:tank.repairing,ok:outside===2500&&tank.hp-outside===rate&&tank.repairing};
    }
    return {mode,...m,ok:m.leopard.ok&&m.abrams.ok};
   });
   return {parked,paid,during,resumed,repeated,repairs,ok:parked&&paid&&during&&resumed&&repeated
    &&TANK_RULES.REPAIR_RADIUS===420&&TANK_RULES.REPAIR_HP_PER_SECOND===240&&repairs.every(row=>row.ok)};
  })()`);
  const logistics213=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {ARMOR_CONFLICT_RULES:A}=await import('./game-modes.js');
   const {TANK_RULES:T,updateTank,tankStationRepairRadius}=await import('./tank-support.js');
   const {t90VeteranStacks}=await import('./faction-support.js');
   const {BRADLEY_RULES}=await import('./tactical-support.js');
   const near=(value,expected)=>Math.abs(value-expected)<1e-7;
   const g=new Game({mode:'ArmorConflict',playerTeam:-1,leftFaction:'Russia',rightFaction:'US',seed:213});
   const slots=()=>[g.armorConflictInfantryCount(0),g.armorConflictInfantryCount(1)];
   const opening=slots(),waves=[];
   for(let i=0;i<4;i++){
    const prior=slots();
    g.state.time=8+16*i;g.updateMode(0);
    const bookings=[0,1].map(team=>g.vehicles.find(v=>v.team===team)?.cargo.length??0);
    if(bookings.some(Boolean))waves.push({prior,bookings,ok:bookings.every((size,team)=>prior[team]===64?size===0:
     size>=Math.min(64-prior[team],10)&&size<=Math.min(64-prior[team],12))});
    for(let tick=0;tick<18&&g.vehicles.length;tick++)g.updateVehicles(1);
   }
   const filled=slots(),supply=[0,1].map(team=>g.supplyStations.filter(s=>s.team===team).map(s=>s.z).sort((a,b)=>a-b));
   const stations=supply.every(row=>row.length===3&&near(row[1]-row[0],row[2]-row[1]))&&supply[0].join()===supply[1].join();
   const modes=['Battle','ArmorConflict','Monster'],rows=[];
   for(const mode of modes){
    const h=new Game({mode,playerTeam:0,playerFaction:'Russia',leftFaction:'Russia',rightFaction:'US',seed:213});
    Object.assign(h,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[]});
    const x=1800,z=820,start=8;
    const tank=h.spawnUnit(0,{kind:'tank',faction:'Russia',ownerFaction:'Russia',x,z});
    const enemy=h.spawnUnit(1,{x:x+900,z});
    h.control(tank);tank.remote.cooldown=Infinity;
    const speed=h.moveSpeed(tank),stationRadius=tankStationRepairRadius(h);
    h.state.time=start;tank.hp=2800;h.hit(tank,400,{attacker:enemy,kind:'blast'});const damaged=tank.hp;
    h.state.time=start+4.99;updateTank(h,tank,4.99,{});const early=tank.hp;
    h.state.time=start+6;updateTank(h,tank,1.01,{});const gain=tank.hp-early,active=tank.fieldRepairing&&!tank.repairing;
    h.state.time=start+25;updateTank(h,tank,19,{});const cap=tank.hp;
    h.supplyStations=[{team:0,ownerFaction:'Russia',x:x-stationRadius,z}];
    h.state.time+=1;updateTank(h,tank,1,{});const onStation=tank.hp-cap,stationOnly=tank.repairing&&!tank.fieldRepairing;
    const counts=[];
    for(let i=0;i<4;i++){
     const foot=h.spawnUnit(1,{x:x+700+i*40,z});
     h.killUnit(foot,tank);h.killUnit(foot,tank);
     counts.push(t90VeteranStacks(tank));
    }
    const target=h.spawnUnit(1,{kind:'tank',x:x+1180,z});
    h.killUnit(target,tank);h.killUnit(target,tank);
    const withArmor=t90VeteranStacks(tank);
    rows.push({mode,speed,stationRadius,damaged,early,gain,cap,active,onStation,stationOnly,counts,withArmor,
     ok:near(speed,115.5)&&stationRadius===(mode==='ArmorConflict'?540:420)&&near(early,damaged)&&near(gain,120)&&active&&
      near(cap,3750)&&near(onStation,240)&&stationOnly&&counts.join()==='0,0,0,1'&&withArmor===2});
   }
   return {opening,waves,filled,supply,stations,rows,infantry:A.INITIAL_INFANTRY,ifvHealth:BRADLEY_RULES.HEALTH,
    ok:A.INITIAL_INFANTRY===32&&opening.join()==='32,32'&&filled.join()==='64,64'&&waves.length>=3&&waves.length<=4&&waves.every(w=>w.ok)
     &&stations&&near(T.SPEED,115.5)&&BRADLEY_RULES.HEALTH===3240&&rows.every(r=>r.ok)};
  })()`);
  const armorLogistics213={...logistics213,ok:logistics213.ok&&armorMode185.ok&&supportRepair206.ok&&armorMap210.ok};
  const fieldWeldingCapture214=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{TANK_RULES,updateTank}=await import('./tank-support.js');
   const g=new Game({mode:'Battle',leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:214});
   Object.assign(g,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[]});
   const tank=g.spawnUnit(0,{kind:'tank',x:1500,z:700}),enemy=g.spawnUnit(1,{x:1950,z:720});
   g.control(tank);tank.remote.cooldown=Infinity;tank.hp=3000;
   const damage=()=>g.hit(tank,100,{attacker:enemy,kind:'blast'});
   damage();const starting=tank.hp;
   const canvas=document.createElement('canvas');canvas.width=1338;canvas.height=344;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#1b2b2b';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle='#e8ddb6';ctx.font='bold 21px sans-serif';ctx.fillText('坦克自动维修 · 焊接火花',24,32);
   const shot=(panel,label)=>{
    const x=12+panel*444,center=x+216,scale=.78;
    ctx.fillStyle='#334443';ctx.fillRect(x,53,427,276);
    ctx.fillStyle='#43514a';ctx.fillRect(x,251,427,78);
    ctx.fillStyle='#e8ddb6';ctx.font='16px sans-serif';ctx.fillText(label,x+16,79);
    const r=Object.create(__renderer);
    Object.assign(r,{game:g,canvas,ctx,width:canvas.width,height:canvas.height,clock:g.time,scale,pixelStep:1,boxes:[],armorMuzzles:new Map(),
     project:(x,z,h=0)=>({x:center+(x-tank.x)*scale,y:265+((z-tank.z)*.68-h)*scale,scale})});
    return r.abramsTank(tank).fieldRepairSparks;
   };
   g.state.time=4.99;updateTank(g,tank,4.99,{});
   const waited=tank.hp===starting&&!tank.fieldRepairing;
   let beforeHit=0;
   for(const time of [5.02,5.05,5.09,5.13]){
    const dt=time-g.time;g.state.time=time;updateTank(g,tank,dt,{});
    beforeHit=shot(0,'自动维修中');if(beforeHit>0)break;
   }
   const enabled=tank.fieldRepairing&&tank.hp>starting;
   const hit=damage(),stopped=shot(1,'受到伤害 · 火花消失'),damaged=!tank.fieldRepairing&&hit>0;
   g.state.time+=20;updateTank(g,tank,20,{});
   const limited=!tank.fieldRepairing&&tank.hp===tank.maxHp*.75,atCap=shot(2,'修复到 75% · 火花消失');
   return {image:canvas.toDataURL('image/png'),beforeHit,stopped,atCap,waited,enabled,damaged,limited,
    ok:TANK_RULES.FIELD_REPAIR_DELAY===5&&waited&&enabled&&damaged&&limited&&beforeHit>0&&stopped===0&&atCap===0};
  })()`);
  const {image:weldingImage214,...fieldWelding214}=fieldWeldingCapture214;
  if(fieldWelding214.ok)fs.writeFileSync(path.join(testOutput,'tank-field-welding.png'),Buffer.from(weldingImage214.split(',')[1],'base64'));
  const offenseCard214=await window.webContents.executeJavaScript(`(async()=>{
   const {supportAccount}=await import('./tactical-support.js');
   const $=s=>document.querySelector(s),setup=$('#config-form');
   if($('#support-menu').open)$('#close-support').click();
   if(!$('#settings').open)$('#setup').click();
   setup.elements.mode.value='Battle';setup.elements.leftFaction.value='Russia';setup.elements.rightFaction.value='US';setup.elements.playerTeam.value='0';
   setup.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));setup.requestSubmit();
   const g=__game;g.state.paused=true;g.state.support.points[0]=100;
   $('#support-open').click();
   const card=$('#support-menu [data-kind=missile]'),button=card?.querySelector('button[data-support]');
   if(!card||!button)return {ok:false};
   card.querySelector('details').open=true;
   const title=card.querySelector('h3').textContent,buttonLabel=button.textContent,info=card.querySelector('small').textContent;
   const points=card.querySelector('b').textContent,ready=!button.disabled,extractable=$('#support-menu').open;
   window.__offenseButton214=button;
   return {title,buttonLabel,info,points,ready,ok:extractable&&title==='全军强攻'&&buttonLabel==='发动全军强攻'&&points==='100 分'&&
    info.includes('+15%')&&info.includes('移速 +10%')&&info.includes('10 秒')&&info.includes('冷却 35 秒')&&ready&&supportAccount(g,0).points===100};
  })()`,true);
  if(offenseCard214.ok){
   await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
   fs.writeFileSync(path.join(testOutput,'russia-all-out-attack.png'),(await window.webContents.capturePage()).toPNG());
  }
  const offenseClick214=await window.webContents.executeJavaScript(`(()=>{
   const button=window.__offenseButton214;delete window.__offenseButton214;
   if(!button||button.disabled)return {ok:false};
   const g=__game,start=g.time;
   button.click();
   const affected=g.units.filter(u=>u.team===0&&u.allOutAttackUntil===start+10).length;
   const readyAt=g.state.support.readyAt[0].missile;
   const targeted=!!__renderer.supportTarget||!document.querySelector('#support-target-banner').hidden;
   const toast=document.querySelector('#toast').textContent;
   const result={affected,readyAt,cost:g.state.support.spent[0],targeted,closed:!document.querySelector('#support-menu').open,toast};
   return {...result,ok:affected>0&&readyAt===start+35&&result.cost===100&&!targeted&&result.closed&&toast.includes('全军强攻')};
  })()`,true);
  const offenseRules214=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {SUPPORTS,supportAccount,supportCooldownSeconds}=await import('./tactical-support.js');
   const {t90VeteranStacks,factionSupportDefinition}=await import('./faction-support.js');
   const {updateTank}=await import('./tank-support.js');
   const near=(x,y)=>Math.abs(x-y)<1e-7;
   const create=mode=>{
    const g=new Game({mode,playerTeam:0,playerFaction:'Russia',leftFaction:'Russia',rightFaction:'US',seed:214});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[],bullets:[]});
    g.state.time=5;g.random=()=>.5;
    return g;
   };
   const rifle=(g,unit,aim)=>{
    unit.cooldown=0;g.bullets=[];
    const before=aim.hp;if(!g.fire(unit,aim))return NaN;
    g.updateBullets(1);return before-aim.hp;
   };
   const rows=['Battle','ArmorConflict','Monster'].map(mode=>{
    const g=create(mode),x=1000,z=700,owner=g.coalition?'Russia':undefined;
    const foot=g.spawnUnit(0,{x,z,weapon:'AK',faction:'Russia',ownerFaction:owner});
    const tank=g.spawnUnit(0,{kind:'tank',x:x-350,z,faction:'Russia',ownerFaction:owner});
    const enemy=g.spawnUnit(1,{x:x+610,z});
    enemy.hp=enemy.maxHp=30000;
    const base=rifle(g,foot,enemy);
    const slot=supportAccount(g,0,owner).slot;g.state.support.points[slot]=100;
    const ally=g.coalition?g.spawnUnit(0,{x,z:z+300,faction:'US',ownerFaction:'US'}):null;
    const call=g.requestSupport(0,'missile',undefined,owner);
    const until=foot.allOutAttackUntil,active=rifle(g,foot,enemy),tankBoost=tank.cannon.allOutAttackUntil===until;
    const outside=!ally||!ally.allOutAttackUntil;
    const expectedCooldown=mode==='Monster'?25:35;
    const cooldown=g.state.support.readyAt[slot].missile-g.time;
    const noMissile=!g.supports.some(v=>v.kind==='missile')&&!g.events.some(e=>e.type==='supportArrived'&&e.kind==='missile');
    g.state.time=15;
    const expired=rifle(g,foot,enemy);
    return {mode,base,active,expired,until,tankBoost,outside,cooldown,noMissile,ok:call.ok&&call.effectKind==='allOutAttack'&&call.affectedUnits===2&&
     until===15&&near(active,base*1.15)&&near(expired,base)&&tankBoost&&outside&&noMissile&&cooldown===expectedCooldown&&
     supportCooldownSeconds(g,'missile',0,owner)===expectedCooldown};
   });
   const g=create('Battle'),tank=g.spawnUnit(0,{kind:'tank',x:2000,z:700});
   tank.t90ConfirmedKills=40;updateTank(g,tank,0,{});
   const stacks=t90VeteranStacks(tank),rates=[tank.cannon,tank.coax,tank.remote].map(a=>a.fireRateMultiplier??1);
   const shield=factionSupportDefinition(new Game({mode:'Battle',leftFaction:'Europe'}),0,'missile',SUPPORTS.missile);
   const missile=factionSupportDefinition(new Game({mode:'Battle',leftFaction:'US'}),0,'missile',SUPPORTS.missile);
   return {rows,stacks,rates,untouched:shield.effectKind==='forcefield'&&missile.targeted&&missile.label==='空对地导弹',
    ok:rows.every(r=>r.ok)&&stacks===10&&near(rates[0],1.30)&&near(rates[1],1.10)&&rates[2]===1&&
     shield.effectKind==='forcefield'&&missile.targeted&&missile.label==='空对地导弹'};
  })()`);
  const allOutAttack214={card:offenseCard214,click:offenseClick214,rules:offenseRules214,welding:fieldWelding214,
   ok:offenseCard214.ok&&offenseClick214.ok&&offenseRules214.ok&&fieldWelding214.ok&&tankProgress192.ok&&tankPerks195.ok};
  const offenseOutlineCapture215=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {allOutAttackOutlineOpacity}=await import('./renderer.js');
   const g=new Game({mode:'Battle',leftFaction:'Russia',rightFaction:'US',playerTeam:-1,seed:215});
   Object.assign(g,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[]});
   const x=1800,z=800,start=5;
   const foot=g.spawnUnit(0,{x,z,weapon:'AK'});
   const heavy=g.spawnUnit(0,{x,z,supportRole:'heavy'});
   const tank=g.spawnUnit(0,{x,z,kind:'tank'});
   g.state.support.points[0]=1000;
   g.requestSupport(0,'armor',{x,z});
   const ifv=g.supports.find(s=>s.kind==='armor');Object.assign(ifv,{x,z,phase:'holding'});
   const enemy=g.spawnUnit(1,{x,z,weapon:'AK'});enemy.facing=1;
   g.state.time=start;
   const activation=g.requestSupport(0,'missile');
   const subjects=[
    ['步兵',foot,'unit'],
    ['重甲兵',heavy,'unit'],
    ['T-90M',tank,'abramsTank'],
    ['BMPT',ifv,'armoredVehicle'],
   ];
   const tileWidth=360,tileHeight=206,tile=document.createElement('canvas');
   tile.width=tileWidth;tile.height=tileHeight;
   const ctx=tile.getContext('2d',{willReadFrequently:true});
   ctx.imageSmoothingEnabled=false;
   const view=Object.create(__renderer);
   Object.assign(view,{game:g,canvas:tile,ctx,width:tileWidth,height:tileHeight,pixelStep:1,scale:.65,
    clock:0,camera:{x:x+30,z,zoom:1},shakeOffset:{x:0,y:0},boxes:[],armorMuzzles:new Map()});
   view.project=(wx,wz,h=0)=>{
    if(typeof wx==='object')({x:wx,z:wz,h=0}=wx);
    return {x:153+(wx-x)*.65,y:169+((wz-z)*.68-h)*.65,scale:.65};
   };
   const render=(u,method,time)=>{
    g.state.time=time;ctx.clearRect(0,0,tileWidth,tileHeight);view.boxes.length=0;view.armorMuzzles.clear();
    view[method](u);
    return ctx.getImageData(0,0,tileWidth,tileHeight).data;
   };
   const image=document.createElement('canvas');image.width=1488;image.height=510;
   const sheet=image.getContext('2d');sheet.fillStyle='#172a2c';sheet.fillRect(0,0,image.width,image.height);
   sheet.fillStyle='#efdaba';sheet.font='bold 22px sans-serif';sheet.fillText('全军强攻 · 微闪红色轮廓',22,34);
   const frame=(i,row,label)=>{
    const x=12+i*369,y=50+row*230;
    sheet.fillStyle='#344544';sheet.fillRect(x,y,360,tileHeight);
    sheet.drawImage(tile,x,y);sheet.fillStyle='#f0dcb9';sheet.font='16px sans-serif';sheet.fillText(label,x+14,y+23);
   };
   const coloredPixels=(art,plain)=>{
    let count=0;
    for(let i=0;i<art.length;i+=4){
     if((art[i+3]>plain[i+3]+9||art[i]>plain[i]+12)&&art[i]>art[i+1]+45&&art[i]>art[i+2]+36&&art[i+3]>28)count++;
    }
    return count;
   };
   const rows=subjects.map(([label,u,method],i)=>{
    const sample=Array.from({length:40},(_,i)=>start+i*.04);
    const opacity=time=>allOutAttackOutlineOpacity(u,time,null);
    const low=sample.reduce((a,b)=>opacity(a)<opacity(b)?a:b);
    const high=sample.reduce((a,b)=>opacity(a)>opacity(b)?a:b);
    const idle=render(u,method,start+10);frame(i,1,label+' · 10 秒结束');
    const active=render(u,method,high);frame(i,0,label+' · 强攻生效');
    const beforeExpiry=render(u,method,start+9.999);
    const outside=render(u,method,start+10.001);
    const amount=coloredPixels(active,idle),last=coloredPixels(beforeExpiry,idle),after=coloredPixels(outside,idle),pulse=opacity(high)-opacity(low);
    return {label,amount,last,after,pulse,ok:amount>20&&last>20&&after===0&&pulse>.015&&opacity(start+10)===0};
   });
   const unbuffed=coloredPixels(render(enemy,'unit',start+1),render(enemy,'unit',start+10))===0;
   return {image:image.toDataURL('image/png'),rows,unbuffed,ok:activation.ok&&activation.affectedUnits===4&&unbuffed&&rows.every(r=>r.ok)};
  })()`);
  const {image:outlineImage215,...outlineArt215}=offenseOutlineCapture215;
  if(outlineArt215.ok)fs.writeFileSync(path.join(testOutput,'all-out-attack-outline.png'),Buffer.from(outlineImage215.split(',')[1],'base64'));
  const offenseOutline215={...outlineArt215,ok:outlineArt215.ok&&allOutAttack214.ok};
  const ifvSetup216=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const $=s=>document.querySelector(s),form=$('#config-form');
   if($('#support-menu').open)$('#close-support').click();
   if(!$('#settings').open)$('#setup').click();
   form.elements.mode.value='ArmorConflict';form.elements.leftFaction.value='Russia';form.elements.rightFaction.value='US';form.elements.playerTeam.value='0';
   form.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));form.requestSubmit();
   const g=__game,r=__renderer,hero=g.player,x=1840,z=1640;
   const opponent=g.units.find(u=>u.team===1&&u.kind==='human');
   if(!hero||!opponent)return {ok:false,mode:g.config.mode,hero:!!hero,opponent:!!opponent};
   Object.assign(g,{units:[hero,opponent],covers:[],supplyStations:[],vehicles:[],events:[]});
   Object.assign(hero,{x:620,z:1640,invulnerable:true,cooldown:Infinity,grenadeCooldown:Infinity});
   Object.assign(opponent,{x:x+700,z,invulnerable:true,cooldown:Infinity,grenadeCooldown:Infinity});
   g.state.nextVehicle=[Infinity,Infinity];g.state.support.points=[160,0];g.state.paused=false;
   const bought=g.requestSupport(0,'armor',{x:x+500,z}),ifvs=g.supports.filter(v=>v.kind==='armor');
   const first=ifvs[0],entering=!!first&&!g.canControl(first);
   for(let i=0;i<180&&ifvs.some(v=>!v.deploymentComplete);i++){g.state.time+=1/60;updateTacticalSupport(g,1/60);}
   if(ifvs.length!==2)return {ok:false,bought,count:ifvs.length};
   const deployed=ifvs.every(v=>v.deploymentComplete&&v.persistentArmor&&g.canControl(v));
   Object.assign(first,{x,z});
   Object.assign(ifvs[1],{x:x-520,z:z-450});
   for(const a of first.autocannons??[first.cannon])a.cooldown=0;
   first.cannonShots=0;first.autocannonCooldown=0;g.bullets=[];g.state.paused=true;
   Object.assign(r.camera,{x:x+130,z,zoom:.92,follow:false,followPlayer:false});r.draw(.016);
   window.__ifv216={ifv:first,opponent};
   return {id:first.id,bought:bought.ok,count:ifvs.length,entering,deployed,phase:first.phase,
    ok:bought.ok&&bought.supportCount===2&&entering&&deployed&&first.phase==='roaming'};
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.16-setup '+JSON.stringify(ifvSetup216)+'\n');
  let ifvControlled216=false;
  if(ifvSetup216.ok){
   try{ifvControlled216=await clickUnit(ifvSetup216.id);}
   catch(error){fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.16-click '+error.message+'\n');}
  }
  const ifvDrive216=await window.webContents.executeJavaScript(`(async()=>{
   const g=__game,r=__renderer,{ifv,opponent}=window.__ifv216??{};
   if(!ifv||g.player!==ifv)return {ok:false};
   const start=ifv.z;
   g.state.paused=false;
   for(let i=0;i<42;i++)g.step(1/60,{moveZ:1,fire:true,aim:{x:opponent.x,z:ifv.z}});
   g.state.paused=true;
   Object.assign(r.camera,{x:ifv.x+95,z:ifv.z,follow:false,followPlayer:false});r.draw(.016);
   const hudDeadline=performance.now()+750;
   while(document.querySelector('#unit-tag').textContent!=='IFV'&&performance.now()<hudDeadline){
    await new Promise(resolve=>requestAnimationFrame(resolve));
   }
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const model=document.querySelector('#unit-name').textContent,hint=document.querySelector('#movement-hint').textContent;
   const shots=ifv.cannonShots,delta=ifv.z-start,selected=g.player===ifv,ammo=document.querySelector('#ammo-text').textContent;
   return {model,hint,ammo,delta,shots,selected,ok:selected&&delta>45&&shots>1&&model.includes('BMPT')&&ammo==='∞'&&hint.includes('双联机炮')};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.16-drive '+JSON.stringify(ifvDrive216)+'\n');
  if(ifvDrive216.ok){
   await window.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,120))');
   fs.writeFileSync(path.join(testOutput,'armor-conflict-ifv-control.png'),(await window.webContents.capturePage()).toPNG());
  }
  if(ifvControlled216){
   window.focus();window.webContents.sendInputEvent({type:'keyDown',keyCode:'TAB'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'TAB'});
   await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  }
  const ifvRelease216=await window.webContents.executeJavaScript(`(async()=>{
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const g=__game,{ifv,opponent}=window.__ifv216??{};delete window.__ifv216;
   if(!ifv)return {ok:false};
   const relinquished=g.player!==ifv&&!ifv.player,start=g.time;
   Object.assign(opponent,{x:g.width-450,z:g.depth/2});
   g.state.paused=false;
   for(let i=0;i<2400;i++){g.state.time+=1/60;updateTacticalSupport(g,1/60);}
   const persistent=g.supports.includes(ifv)&&ifv.hp>0&&ifv.phase==='roaming'&&g.time-start>39;
   g.state.paused=true;
   return {relinquished,persistent,ok:relinquished&&persistent};
  })()`);
  const balance216=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{TANK_RULES}=await import('./tank-support.js');
   const {VEHICLE_PASSIVE_RULES:R,ALL_OUT_ATTACK_RULES}=await import('./faction-support.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const rows=['Battle','ArmorConflict','Monster'].map(mode=>{
    const g=new Game({mode,leftFaction:'Russia',rightFaction:'Europe',playerFaction:'Russia',seed:216});
    Object.assign(g,{units:[],supports:[],covers:[],vehicles:[],supplyStations:[],events:[]});g.state.time=10;
    const soldier=g.spawnUnit(0,{x:1080,z:700,faction:'Russia',ownerFaction:'Russia'});
    const tank=g.spawnUnit(0,{kind:'tank',x:1420,z:700,faction:'Russia',ownerFaction:'Russia'});
    const enemy=g.spawnUnit(1,{x:2000,z:700});
    const old=[g.moveSpeed(soldier),g.moveSpeed(tank)],owner=g.coalition?'Russia':undefined;
    g.state.support.points[g.coalition?1:0]=100;
    const cast=g.requestSupport(0,'missile',undefined,owner);
    const ratio=[g.moveSpeed(soldier)/old[0],g.moveSpeed(tank)/old[1]];
    g.state.time=20;
    const expired=[g.moveSpeed(soldier)/old[0],g.moveSpeed(tank)/old[1]];
    const bullet=g.hit(tank,100,{attacker:enemy,kind:'bullet'}),blast=g.hit(tank,100,{attacker:enemy,kind:'blast'});
    return {mode,ratio,expired,bullet,blast,ok:cast.ok&&ratio.every(n=>near(n,1.10))&&expired.every(n=>near(n,1))&&near(bullet,28)&&near(blast,50)};
   });
   return {rows,tankBullet:TANK_RULES.BULLET_MULTIPLIER,leopard:[R.leopardEmergencyRepairFraction,R.leopardEmergencyRepairCooldown,R.leopardCriticalArmorDamageMultiplier],
    boost:ALL_OUT_ATTACK_RULES.MOVEMENT_MULTIPLIER,ok:rows.every(r=>r.ok)&&near(TANK_RULES.BULLET_MULTIPLIER,.28)&&
     R.leopardEmergencyRepairFraction===.2&&R.leopardEmergencyRepairCooldown===75&&R.leopardCriticalArmorDamageMultiplier===.85};
  })()`);
  const armoredControl216={ifv:ifvSetup216,controlled:ifvControlled216,drive:ifvDrive216,release:ifvRelease216,balance:balance216,
   ok:ifvSetup216.ok&&ifvControlled216&&ifvDrive216.ok&&ifvRelease216.ok&&balance216.ok};
  const armorService217=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {armorSupportLimit,armorSupportCount,updateTacticalSupport}=await import('./tactical-support.js');
   const g=new Game({mode:'ArmorConflict',leftFaction:'US',rightFaction:'Europe',playerTeam:0,seed:217});
   const station=g.supplyStations.filter(s=>s.team===0).sort((a,b)=>a.z-b.z)[1];
   g.units=[];g.covers=[];g.state.paused=false;g.state.support.points=[1200,1200];
   const buy=team=>{g.state.support.readyAt[team].armor=0;return g.requestSupport(team,'armor',{x:g.width/2,z:station.z});};
   const first=buy(0),second=buy(0),balance=g.state.support.points[0],blocked=buy(0),other=buy(1);
   const cars=g.supports.filter(v=>v.kind==='armor'&&v.team===0),cooldown=g.state.support.readyAt[0].armor;
   const capped=armorSupportLimit(g)===4&&first.supportCount===2&&second.supportCount===2&&!blocked.ok&&cooldown===0&&g.state.support.points[0]===balance&&other.supportCount===2&&armorSupportCount(g,0)===4&&armorSupportCount(g,1)===2;
   g.killUnit(cars[3]);
   const partial=buy(0),single=partial.ok&&partial.supportCount===1&&armorSupportCount(g,0)===4;
   const car=cars[0];g.supports=[car];
   const startX=station.x+950,front=g.spawnUnit(1,{x:startX+1200,z:station.z});front.invulnerable=true;
   Object.assign(car,{x:startX,z:station.z,direction:1,hp:car.maxHp*.29,phase:'roaming',deploymentComplete:true});
   const tick=()=>{g.state.time+=1/60;updateTacticalSupport(g,1/60);};
   tick();
   const reversed=car.repairRoute?.phase==='withdraw'&&car.x<startX&&car.direction===1&&car.movementDirection===-1;
   let serviced=false;for(let i=0;i<1500&&car.hp<car.maxHp;i++){
    const hp=car.hp;tick();if(car.repairing&&car.hp>hp&&Math.hypot(car.x-station.x,car.z-station.z)<=540)serviced=true;
   }
   const full=car.hp===car.maxHp,rewindStart=car.x;tick();
   for(let i=0;i<180&&car.x<rewindStart+50;i++)tick();
   const returned=car.x>rewindStart+50&&car.movementDirection===car.direction;
   Object.assign(car,{x:station.x,z:station.z,hp:car.maxHp-240});
   const controlled=g.takeControl(car.id);tick();const manualRepair=controlled&&car.repairing&&car.hp>car.maxHp-240;
   return {capped,single,reversed,serviced,full,returned,manualRepair,ok:capped&&single&&reversed&&serviced&&full&&returned&&manualRepair};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const towerRules217=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateNuclearStrike}=await import('./nuclear-support.js');
   const make=()=>new Game({mode:'Monster',playerFaction:'US',playerTeam:0,seed:217});
   const g=make(),tower=g.state.signalTower;
   const centered=tower.x===g.width/2&&tower.z===g.depth/2&&tower.endsAt===900;
   const opening=g.units.filter(u=>u.kind==='monster').length;
   const live=game=>game.units.filter(u=>u.kind==='monster'&&u.hp>0&&u.state!=='death');
   for(const u of live(g))g.killUnit(u);
   g.checkVictory();const earlyWipe=g.winner===null;
   g.state.time=tower.endsAt-.1;g.state.nextMonster=g.time;g.updateMode(1/60);
   const beforeEnd=live(g).length;
   g.state.time=tower.endsAt;g.state.nextMonster=g.time;g.updateMode(1/60);
   const boss=live(g).find(u=>u.monsterVariant==='overlord');
   const stopped=tower.spawnClosed&&g.state.nextMonster===null&&live(g).length===beforeEnd+1&&!!boss&&g.winner===null;
   for(const u of live(g))if(u!==boss)g.killUnit(u);
   g.checkVictory();const heldForBoss=g.winner===null;
   if(boss)g.killUnit(boss);
   g.checkVictory();const won=g.winner===0;
   const breachGame=make(),breach=breachGame.state.signalTower;
   const attacker=breachGame.spawnUnit(1,{kind:'monster',monsterVariant:'runner',x:breach.x+145,z:breach.z});
   breachGame.units=[attacker];breach.hp=1;attacker.cooldown=0;
   breachGame.updateHordeAI(attacker,1/60);breachGame.checkVictory();
   const lost=breach.hp===0&&breachGame.winner===1;
   const strikeGame=make();strikeGame.state.support.points[0]=5000;
   const called=strikeGame.requestSupport(0,'nuke',undefined,'US');
   strikeGame.state.time=10;updateNuclearStrike(strikeGame,10);
   const {x,z}=strikeGame.state.nuclearStrike,crater=strikeGame.nuclearCraters[0];
   const offset=called.ok&&x===strikeGame.width*.75&&z===strikeGame.depth/2&&crater?.x===x&&crater?.z===z;
   const towerSafe=strikeGame.state.signalTower.hp===strikeGame.state.signalTower.maxHp&&strikeGame.winner===null;
   return {centered,opening,earlyWipe,beforeEnd,stopped,heldForBoss,won,lost,offset,towerSafe,nuclearX:x,ok:centered&&opening===60&&earlyWipe&&beforeEnd>0&&stopped&&heldForBoss&&won&&lost&&offset&&towerSafe};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const towerHud217=await window.webContents.executeJavaScript(`(async()=>{
   const $=s=>document.querySelector(s),form=$('#config-form');
   if(!$('#settings').open)$('#setup').click();
   form.elements.mode.value='Monster';form.elements.playerLane.value='0';
   form.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));form.requestSubmit();
   const g=__game,r=__renderer,tower=g.state.signalTower;
   g.state.paused=true;g.state.time=0;
   Object.assign(r.camera,{x:tower.x,z:tower.z-85,zoom:.94,follow:false,followPlayer:false});r.draw(.016);
   for(let frame=0;frame<30&&$('#signal-integrity').hidden;frame++)await new Promise(requestAnimationFrame);
   const visible=!$('#signal-integrity').hidden,objective=$('#objective').textContent,hp=$('#tower-hp').textContent;
   const interactionHint=$('#interact-hint').textContent,toast=$('#toast').textContent;
   return {visible,objective,hp,interactionHint,ok:visible&&objective.includes('15:00')&&
    hp.replaceAll(',','').includes(String(tower.maxHp))&&interactionHint==='掩体 / 补给'&&!toast.includes('PK')};
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  if(towerHud217.ok)fs.writeFileSync(path.join(testOutput,'signal-tower-defense.png'),(await window.webContents.capturePage()).toPNG());
  const towerAndArmor217={armor:armorService217,monster:towerRules217,hud:towerHud217,ok:armorService217.ok&&towerRules217.ok&&towerHud217.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.17 '+JSON.stringify(towerAndArmor217)+'\n');
  const multiFront218=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{hordePressure}=await import('./monster-horde.js');
   const {towerDefensePost}=await import('./tactics.js');
   const g=new Game({mode:'Monster',playerFaction:'US',playerTeam:0,seed:218});
   const tower=g.state.signalTower;
   const frontOf=u=>u.x>g.width-650?'east':u.z<650?'north':u.z>g.depth-650?'south':'other';
   const fronts=()=>[...new Set(g.units.filter(u=>u.kind==='monster').map(frontOf))].sort().join(',');
   const clear=()=>{g.units=g.units.filter(u=>u.kind!=='monster');};
   const opening=fronts();
   const rotate=[];
   for(let i=0;i<3;i++){
    clear();g.state.time=g.state.nextMonster;g.updateMode(1/60);rotate.push(fronts());
   }
   const sample=t=>{
    clear();g.state.time=t;g.state.waves=60;g.state.nextMonster=t;g.updateMode(1/60);
    const {lastWaveSize,activeCap,interval}=g.state.horde;
    return {fronts:fronts(),lastWaveSize,activeCap,interval};
   };
   const middle=sample(400),late=sample(899);
   const stronger=late.lastWaveSize>middle.lastWaveSize&&late.activeCap>middle.activeCap&&late.interval<middle.interval;
   const spread=opening==='east,north,south'&&rotate.join()==='east,north,south'&&middle.fronts.split(',').length===2&&late.fronts==='east,north,south';
   const noPit=!g.map.layout.solids.some(s=>s.id==='terrain-quarantine-basin')&&!g.covers.some(c=>c.id==='terrain-quarantine-basin');
   const route=g.route({x:tower.x-950,z:tower.z,kind:'human',radius:23,team:0},tower);
   const access=route.length===1&&route[0].x===tower.x&&route[0].z===tower.z;
   clear();g.state.time=3;
   const rows=['US','Russia','Europe'].map(faction=>g.units.filter(u=>u.ownerFaction===faction).map(u=>[u,towerDefensePost(g,u)]).filter(([,post])=>post));
   const posts=rows.flatMap(row=>row.map(([,p])=>p));
   const sectors=row=>new Set(row.map(([,p])=>Math.abs(p.x-tower.x)>Math.abs(p.z-tower.z)?p.x>tower.x?'east':'west':p.z>tower.z?'south':'north'));
   const perimeter=rows.every(row=>row.length>=18&&sectors(row).size===4)&&new Set(posts.map(p=>p.x+':'+p.z)).size===posts.length&&posts.every(p=>Math.hypot(p.x-tower.x,p.z-tower.z)<650);
   const advances=rows.map(row=>{
    const [u,post]=row.find(([,p])=>p.x<tower.x&&Math.abs(p.z-tower.z)<170);
    Object.assign(u,{x:post.x-105,z:post.z,cooldown:Infinity});
    for(let i=0;i<50;i++){g.state.time+=1/60;g.updateAI(u,1/60);}
    return Math.hypot(post.x-u.x,post.z-u.z)<60;
   });
   return {opening,rotate,middle,late,stronger,spread,noPit,access,defenders:rows.map(r=>r.length),perimeter,advances,earlyInterval:hordePressure(0,0).interval,
    ok:spread&&stronger&&noPit&&access&&perimeter&&advances.every(Boolean)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const ifvFieldRepair218=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTacticalSupport}=await import('./tactical-support.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const cases=['Battle','ArmorConflict','Monster'].map((mode,index)=>{
    const faction=['US','Europe','Russia'][index];
    const g=new Game({mode,leftFaction:faction,rightFaction:'US',playerFaction:faction,playerTeam:0,seed:218});
    Object.assign(g,{units:[],covers:[],supplyStations:[]});g.state.paused=false;
    const slot=g.coalition?1:0;g.state.support.points[slot]=160;
    const call=g.requestSupport(0,'armor',{x:2100,z:910},g.coalition?faction:undefined);
    const car=g.supports.find(u=>u.vehicleKind==='bradley');
    if(!call.ok||!car)return {mode,error:call.reason,ok:false};
    g.supports=[car];Object.assign(car,{x:2100,z:910,travelSpeed:1,terrainRoute:null,phase:car.persistentArmor?'roaming':'advancing',deploymentComplete:true});
    const enemy={id:999999,team:1},cap=car.maxHp*.75;
    car.hp=cap-600;
    const t=(time,dt=1)=>{g.state.time=time;updateTacticalSupport(g,dt);};
    g.hit(car,100,{attacker:enemy,kind:'bullet'});
    const low=car.hp;t(4.99);const waited=car.hp===low&&!car.fieldRepairing;
    t(6);const gain=car.hp-low,rate=near(gain,120)&&car.fieldRepairing;
    g.hit(car,100,{attacker:enemy,kind:'bullet'});const hurt=car.hp,interrupted=!car.fieldRepairing&&car.lastArmorDamageAt===6;
    t(10.99);const reset=car.hp===hurt&&!car.fieldRepairing;
    car.hp=cap-30;t(12);const capped=near(car.hp,cap)&&!car.fieldRepairing;
    return {mode,waited,gain,rate,interrupted,reset,capped,ok:waited&&rate&&interrupted&&reset&&capped};
   });
   return {cases,ok:cases.every(c=>c.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const perimeterAndRepair218={horde:multiFront218,repair:ifvFieldRepair218,ok:multiFront218.ok&&ifvFieldRepair218.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.18 '+JSON.stringify(perimeterAndRepair218)+'\n');
  const dynamicDefense219=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{towerDefensePost,towerFrontPressure}=await import('./tactics.js');
   const g=new Game({mode:'Monster',playerFaction:'US',playerTeam:0,seed:219}),tower=g.state.signalTower;
   g.units=g.units.filter(u=>u.kind==='human');
   const defenders=g.units.filter(u=>towerDefensePost(g,u)),guards=defenders.filter(u=>u.towerDefenseSlot<16);
   const guardPositions=guards.map(u=>towerDefensePost(g,u));
   for(const u of defenders)Object.assign(u,towerDefensePost(g,u));
   const spawn=(n,dz)=>Array.from({length:n},(_,i)=>g.spawnUnit(1,{kind:'monster',monsterVariant:'runner',x:tower.x-230+i*19,z:tower.z+dz}));
   spawn(21,-910);spawn(5,960);
   for(let i=0;i<36;i++)g.spawnUnit(1,{kind:'monster',monsterVariant:'runner',hordeFront:'east',x:g.width-350,z:tower.z-315+i*18});
   g.state.time=2;
   const north=towerFrontPressure(g);
   const northReserves=[...north.reservePosts.values()].every(p=>p.z<tower.z-500);
   spawn(30,920);g.state.time=4;
   const south=towerFrontPressure(g);
   const southReserves=[...south.reservePosts.values()].every(p=>p.z>tower.z+500);
   const fixed=guards.length>36&&guards.every((u,i)=>towerDefensePost(g,u)===guardPositions[i]);
   const groupCount=(pressure,faction)=>defenders.filter(u=>u.ownerFaction===faction&&pressure.reservePosts.has(u.id)).length;
   const perFaction=['US','Russia','Europe'].map(owner=>[groupCount(north,owner),groupCount(south,owner)]);
   const reservesValid=perFaction.flat().every(n=>n>0&&n<=5);
   const shifted=north.leadingFront==='north'&&north.counts.north===21&&north.counts.east===0&&south.leadingFront==='south'&&south.counts.south===35&&northReserves&&southReserves;
   return {north:north.counts,south:south.counts,perFaction,guards:guards.length,fixed,shifted,ok:reservesValid&&fixed&&shifted};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const hordeBalance219=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{MONSTER_VARIANTS,hordePressure}=await import('./monster-horde.js');
   const g=new Game({mode:'Monster',playerFaction:'US',playerTeam:0,seed:219});
   const opening=g.units.filter(u=>u.kind==='monster').length;
   const first=hordePressure(0,0),last=hordePressure(900,100);
   const composition=time=>{
    g.units=g.units.filter(u=>u.kind!=='monster');g.state.time=time;
    g.state.waves=100;g.state.nextMonster=time;g.updateMode(1/60);
    const wave=g.units.filter(u=>u.kind==='monster');
    const brutes=wave.filter(u=>u.monsterVariant==='brute').length,titans=wave.filter(u=>u.monsterVariant==='titan').length;
    return {time,count:wave.length,brutes,titans,eliteFraction:(brutes+titans)/wave.length};
   };
   const rows=[650,745,890].map(composition);
   const normalVariants=Object.values(MONSTER_VARIANTS).filter(variant=>!variant.boss);
   const health=normalVariants.map(v=>v.hp),damage=normalVariants.map(v=>[v.damageMin,v.damageMax]);
   const ok=opening===60&&first.nextWaveSize===31&&first.activeCap===184&&last.nextWaveSize===126&&last.activeCap===375&&
    health.join()==='828,460,1725,2760'&&damage.flat().join()==='55,94,30,59,86,138,138,201'&&
    rows[0].eliteFraction<.45&&rows[1].eliteFraction>=.57&&rows[2].eliteFraction>=.67&&rows[2].titans>rows[0].titans;
   return {opening,first,last,rows,health,damage,ok};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const nukeRules219=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {SUPPORTS,supportAccount,updateSupportCommander}=await import('./tactical-support.js');
   const {cancelNuclearStrike,isSignalTowerThreatened}=await import('./nuclear-support.js');
   const make=()=>new Game({mode:'Monster',playerFaction:'US',playerTeam:0,seed:219});
   const a=make(),factions=['US','Russia','Europe'];
   const remaining=(game,owner)=>supportAccount(game,0,owner).nukeRemaining;
   a.state.support.points=[20000,5000,5000];
   const armed=a.requestSupport(0,'nuke',undefined,'US').ok;
   const lock=!a.requestSupport(0,'nuke',undefined,'Russia').ok&&remaining(a,'Russia')===3;
   cancelNuclearStrike(a,'smoke');
   for(let i=0;i<2;i++){
    if(!a.requestSupport(0,'nuke',undefined,'US').ok)return {ok:false,phase:'allocation',i};
    cancelNuclearStrike(a,'smoke');
   }
   const capped=!a.requestSupport(0,'nuke',undefined,'US').ok&&a.state.support.points[0]===5000&&remaining(a,'US')===0;
   const separate=factions.slice(1).every(owner=>remaining(a,owner)===3);
   a.restart();const reset=factions.every(owner=>remaining(a,owner)===3);
   const auto=make(),tower=auto.state.signalTower;
   for(const ready of auto.state.support.readyAt)for(const kind of Object.keys(SUPPORTS))if(kind!=='nuke')ready[kind]=Infinity;
   auto.state.time=30;auto.state.support.points=[0,5000,0];
   const calm=!isSignalTowerThreatened(auto);updateSupportCommander(auto);
   const withheld=!auto.state.nuclearStrike&&remaining(auto,'Russia')===3;
   for(let i=0;i<18;i++)auto.spawnUnit(1,{kind:'monster',monsterVariant:'runner',x:tower.x+225,z:tower.z-140+i*16});
   const imminent=isSignalTowerThreatened(auto);auto.state.time=40;updateSupportCommander(auto);
   const called=auto.state.nuclearStrike?.ownerFaction==='Russia'&&remaining(auto,'Russia')===2&&remaining(auto,'US')===3;
   const battle=new Game({mode:'Battle',leftFaction:'US',rightFaction:'Europe',playerTeam:0,seed:219});
   const unlimited=supportAccount(battle,0).nukeLimit==null;
   return {armed,lock,capped,separate,reset,calm,withheld,imminent,called,unlimited,ok:armed&&lock&&capped&&separate&&reset&&calm&&withheld&&imminent&&called&&unlimited};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const nukeHud219=await window.webContents.executeJavaScript(`(async()=>{
   const {cancelNuclearStrike}=await import('./nuclear-support.js'),g=__game;
   const $=s=>document.querySelector(s),card=()=>$('.support-card[data-kind="nuke"]');
   g.state.paused=true;g.state.support.points[0]=15000;
   $('#support-open').click();
   const initial=card()?.querySelector('.support-status')?.textContent??'';
   $('#close-support').click();
   for(let i=0;i<3;i++){
    if(!g.requestSupport(0,'nuke',undefined,'US').ok)return {ok:false,i,initial};
    cancelNuclearStrike(g,'smoke');
   }
   g.state.support.points[0]=5000;$('#support-open').click();
   const exhausted=card()?.querySelector('.support-status')?.textContent??'';
   const disabled=card()?.querySelector('[data-support="nuke"]')?.disabled===true;
   return {initial,exhausted,disabled,ok:initial.includes('剩余 3 / 3 次')&&exhausted.includes('剩余 0 / 3 次')&&disabled};
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  const defenseAndNukes219={defense:dynamicDefense219,horde:hordeBalance219,rules:nukeRules219,hud:nukeHud219,
   ok:dynamicDefense219.ok&&hordeBalance219.ok&&nukeRules219.ok&&nukeHud219.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.19 '+JSON.stringify(defenseAndNukes219)+'\n');
  const monsterGrowth220=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{monsterHealthMultiplier}=await import('./monster-horde.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const g=new Game({mode:'Monster',playerFaction:'US',playerTeam:0,seed:220});
   const monsters=g.units.filter(u=>u.kind==='monster'),opening=monsters.length;
   const existing=monsters.find(u=>u.monsterVariant==='walker'),base=existing.maxHp;
   existing.hp=base*.4;
   const eliminated=monsters.find(u=>u!==existing);g.killUnit(eliminated);const deadMax=eliminated.maxHp;
   g.state.nextMonster=Infinity;
   const rows=[[59.99,1],[60,1.06],[120,1.12],[900,1.9],[960,1.96]].map(([time,expected])=>{
    g.state.time=time;g.updateMode(1/60);
    const multiplier=existing.maxHp/base,ratio=existing.hp/existing.maxHp;
    const fresh=g.spawnUnit(1,{kind:'monster',monsterVariant:'walker'}),newMultiplier=fresh.maxHp/base;
    const newFull=fresh.hp===fresh.maxHp;
    return {time,multiplier,ratio,newMultiplier,newFull,spawnClosed:g.state.signalTower.spawnClosed,
     ok:near(monsterHealthMultiplier(time),expected)&&near(multiplier,expected)&&near(ratio,.4)&&near(newMultiplier,expected)&&newFull};
   });
   const noRevive=eliminated.hp===0&&eliminated.maxHp===deadMax,stopped=g.state.signalTower.spawnClosed&&g.state.nextMonster==null;
   g.restart();const reset=g.monsterCount()===60&&g.units.find(u=>u.kind==='monster'&&u.monsterVariant==='walker').maxHp===base;
   return {opening,rows,noRevive,stopped,reset,ok:opening===60&&rows.every(row=>row.ok)&&noRevive&&stopped&&reset};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const ifvBalance220=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{BRADLEY_RULES,updateTacticalSupport,supportAccount}=await import('./tactical-support.js');
   const {VEHICLE_MOTION}=await import('./vehicle-motion.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const rows=['Battle','ArmorConflict','Monster'].flatMap(mode=>['US','Russia','Europe'].map(faction=>{
    const g=new Game({mode,leftFaction:faction,rightFaction:'US',playerFaction:faction,playerTeam:0,seed:220});
    Object.assign(g,{units:[],covers:[],supplyStations:[]});g.state.paused=false;
    const owner=g.coalition?faction:undefined,slot=supportAccount(g,0,owner).slot;
    g.state.support.points[slot]=160;
    const order=g.requestSupport(0,'armor',{x:1400,z:850},owner),car=g.supports.find(u=>u.vehicleKind==='bradley');
    if(!order.ok||!car)return {mode,faction,ok:false};
    g.supports=[car];
    const enemy={id:999999,team:1},bullet=g.hit(car,100,{attacker:enemy,kind:'bullet'}),blast=g.hit(car,100,{attacker:enemy,kind:'blast'});
    const effective=near(bullet,40)&&near(blast,65);
    if(faction!=='US')return {mode,faction,bullet,blast,ok:effective};
    Object.assign(car,{x:1400,z:850,terrainRoute:null,phase:'roaming',deploymentComplete:true});
    const awayFromCenter=Math.abs(car.x-g.width/2)>200;
    const selected=car.persistentArmor&&g.takeControl(car.id);
    const rates=()=>[car.cannon.fireRateMultiplier];
    const tick=(input={})=>{g.state.time+=1/60;updateTacticalSupport(g,1/60,input);};
    tick();const parked=rates(),track=car.trackDistance;
    tick({moveZ:1});const moving=rates(),actuallyMoved=car.trackDistance!==track;
    const rollingTrack=car.trackDistance;
    tick();const coasting=rates(),actuallyCoasted=car.trackDistance!==rollingTrack;
    for(let i=0;i<Math.ceil(VEHICLE_MOTION.ifv.brakingSeconds*60);i++)tick();
    const stoppedAgain=rates();
    const ok=effective&&awayFromCenter&&selected&&actuallyMoved&&actuallyCoasted&&parked.every(n=>near(n,1.15))&&moving.every(n=>near(n,1))&&
     coasting.every(n=>near(n,1))&&stoppedAgain.every(n=>near(n,1.15));
    return {mode,faction,bullet,blast,parked,moving,coasting,stoppedAgain,awayFromCenter,selected,actuallyMoved,actuallyCoasted,ok};
   }));
   return {rows,ok:near(BRADLEY_RULES.BULLET_MULTIPLIER,.4)&&rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const growthAndArmor220={monster:monsterGrowth220,ifv:ifvBalance220,ok:monsterGrowth220.ok&&ifvBalance220.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.20 '+JSON.stringify(growthAndArmor220)+'\n');
  const pacificRuntime221=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {SUPPORTS,supportAccount,updateTacticalSupport,deployPendingSupport}=await import('./tactical-support.js');
   const {factionSupportDefinition,supportFaction}=await import('./faction-support.js');
   const {pacificSmokeMovementMultiplier,PACIFIC_SUPPORT_RULES}=await import('./pacific-support.js');
   const {WZ10_RULES}=await import('./wz10-support.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const g=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:221});
   const W=g.width,D=g.depth,station={x:W*.45,z:D*.25},smokePoint={x:W*.47,z:D*.23};
   const blue=g.player,orange=g.units.find(u=>u.team===1);
   g.state.support.points[0]=2000;g.state.paused=false;
   const invalid=!g.requestSupport(0,'missile',{x:W*.75,z:D*.3}).ok&&g.state.support.points[0]===2000;
   const landing={x:W*.28,z:D*.26},drop=g.requestSupport(0,'missile',landing),transport=g.vehicles.find(v=>v.flankRoute);
   const passengers=[...transport.cargo];
   const armor=g.requestSupport(0,'armor',station),tankCall=g.requestSupport(0,'tank',{x:W*.34,z:D*.72});
   const badFog=!g.requestSupport(0,'a10',{areas:[smokePoint,smokePoint]}).ok;
   const fog=g.requestSupport(0,'a10',{areas:[smokePoint,{x:W*.49,z:D*.78}]}),sweep=g.requestSupport(0,'incendiary',{x:W*.57,z:D*.53,width:1000,depth:430});
   const helicopter=g.supports.find(s=>s.attackPattern==='wz10-cover'),zbl=g.supports.find(s=>s.supportFaction==='wp'&&s.kind==='armor');
   const airTarget=g.spawnUnit(1,{x:W*.57,z:D*.53});airTarget.invulnerable=true;
   const noInstantFog=g.abramsSmokeZones.length===0;
   let unloaded=false,boost=false,endFog=false;
    const frames=Math.max(1200,Math.ceil(((helicopter?.life??0)+.1)*60));
    for(let i=0;i<frames;i++){
    g.state.time+=1/60;g.updateVehicles(1/60);updateTacticalSupport(g,1/60);deployPendingSupport(g);
    if(!unloaded&&passengers.every(u=>u.state!=='ride'))unloaded=passengers.every(u=>Math.abs(u.z-transport.z)<65&&u.faction==='Pacific');
    if(i===150){
     const zones=g.abramsSmokeZones.filter(z=>z.kind==='pacific-smoke');
     const spot=zones[0];
     boost=zones.length===2&&zones.every(z=>near(z.endsAt-z.startedAt,PACIFIC_SUPPORT_RULES.SMOKE_SECONDS)&&z.radius===PACIFIC_SUPPORT_RULES.SMOKE_RADIUS)&&pacificSmokeMovementMultiplier(g,{...blue,x:spot.x,z:spot.z,h:0})===1.2&&pacificSmokeMovementMultiplier(g,{...orange,x:spot.x,z:spot.z,h:0})===1;
    }
    if(i===1140)endFog=pacificSmokeMovementMultiplier(g,{...blue,...smokePoint,h:0})===1;
   }
   const ztz=g.units.find(u=>u.supportFaction==='wp'&&u.kind==='tank');
   const vehicleStats=zbl?.maxHp===2754&&near(zbl.travelSpeed,2960/12*1.25)&&ztz?.maxHp===4250&&near(g.moveSpeed(ztz),115.5*1.38)&&g.canControl(ztz);
    const formation=helicopter?.planes.map(p=>({cannon:p.cannonShots,rocket:p.rocketShots}))??[];
    const departed=!g.supports.includes(helicopter);
    const aerial=formation.length===2&&near(helicopter.fireEnd-helicopter.fireStart,WZ10_RULES.FIRE_SECONDS)&&
     formation.every(p=>p.cannon===WZ10_RULES.CANNON_ROUNDS&&p.rocket===WZ10_RULES.ROCKETS)&&
     helicopter.cannonShots===WZ10_RULES.AIRCRAFT_COUNT*WZ10_RULES.CANNON_ROUNDS&&
     helicopter.rocketShots===WZ10_RULES.AIRCRAFT_COUNT*WZ10_RULES.ROCKETS&&departed;
   const coalition=new Game({mode:'Monster',playerFaction:'Pacific',playerTeam:0,seed:221});
   const roster=coalition.coalitionFactions.join(',')==='Pacific,Russia,Europe'&&coalition.player.faction==='Pacific'&&coalition.coalitionCount('Pacific')===24&&supportAccount(coalition,0,'Pacific')?.slot===0;
   const costs=[drop,armor,tankCall,fog,sweep].map(s=>s.cost);
   const balance=costs.join()==='100,150,450,180,300'&&g.state.support.spent[0]===1180;
   const route=drop.passengers===10&&passengers.length===10&&unloaded&&!g.vehicles.includes(transport);
    return {costs,balance,route,invalid,badFog,noInstantFog,boost,endFog,vehicleStats,aerial,formation,departed,roster,model:supportFaction(g,0),
    ok:balance&&route&&invalid&&badFog&&noInstantFog&&boost&&endFog&&vehicleStats&&aerial&&roster};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const pacificUi221=await window.webContents.executeJavaScript(`(async()=>{
   const $=s=>document.querySelector(s),form=$('#config-form');
   if($('#support-menu').open)$('#close-support').click();
   if(!$('#settings').open)$('#setup').click();
   form.elements.mode.value='Battle';form.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));
   const available=[form.elements.leftFaction,form.elements.rightFaction,form.elements.coalitionNorth,form.elements.coalitionCenter,form.elements.coalitionSouth].every(s=>[...s.options].some(o=>o.value==='Pacific'));
   form.elements.leftFaction.value='Pacific';form.elements.rightFaction.value='US';form.elements.playerTeam.value='0';form.elements.map.value='1';form.requestSubmit();
   const g=__game,r=__renderer;
   g.state.support.points[0]=1800;g.state.paused=true;
   $('#support-open').click();
   const cards=[...document.querySelectorAll('.support-card')];
   const labels=cards.map(c=>c.querySelector('h3').textContent),descriptions=cards.map(c=>c.querySelector('.support-card-description').textContent);
   await new Promise(resolve=>setTimeout(resolve,160));
    return {available,labels,descriptions,ok:available&&g.player?.faction==='Pacific'&&labels.slice(0,5).join()==='侧翼投送,游骑突击车,飞驰轻坦,双线烟幕,火力掩护'&&descriptions[1].includes('龙息霰弹炮')&&descriptions[2].includes('ZTZ100')&&descriptions[4].includes('两架 WZ10')&&descriptions[4].includes('离场途中')};
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  let pacificDrag221={ok:false};
  if(pacificUi221.ok){
   fs.writeFileSync(path.join(testOutput,'pacific-front-support.png'),(await window.webContents.capturePage()).toPNG());
   const drag=await window.webContents.executeJavaScript(`(()=>{
    document.querySelector('[data-support=incendiary]').click();
    const g=__game,r=__renderer,canvas=document.querySelector('#battle').getBoundingClientRect();
    Object.assign(r.camera,{x:g.width/2,z:g.depth/2,zoom:.62,follow:false,followPlayer:false});r.draw(.016);
    const point=(x,y)=>({x:Math.round(canvas.x+canvas.width*x),y:Math.round(canvas.y+canvas.height*y)});
    return {a:point(.18,.30),b:point(.76,.71),armed:r.supportTarget?.shape==='rectangle'&&r.supportTarget.attackPattern==='wz10-cover',before:r.supportTarget?.width};
   })()`);
   if(drag.armed){
    window.focus();window.webContents.sendInputEvent({type:'mouseMove',...drag.a});window.webContents.sendInputEvent({type:'mouseDown',...drag.a,button:'left',clickCount:1});window.webContents.sendInputEvent({type:'mouseMove',...drag.b,button:'left'});
    const box=await window.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({width:__renderer.supportTarget?.width,depth:__renderer.supportTarget?.depth}))))');
    window.webContents.sendInputEvent({type:'mouseUp',...drag.b,button:'left',clickCount:1});
    pacificDrag221=await window.webContents.executeJavaScript(`new Promise(resolve=>{
     const end=Date.now()+1600,t=setInterval(()=>{
      const g=__game,s=g.supports.find(a=>a.attackPattern==='wz10-cover');
      if(s||Date.now()>end){clearInterval(t);resolve({closed:!__renderer.supportTarget,width:s?.width,depth:s?.depth,points:g.state.support.points[0],ok:!!s&&!__renderer.supportTarget&&g.state.support.points[0]===1500&&s.width===${box.width??-1}&&s.depth===${box.depth??-1}&&s.width!==${drag.before??-1}});}
     },20);
    })`);
   }
  }
  const pacificFront221={runtime:pacificRuntime221,ui:pacificUi221,drag:pacificDrag221,ok:pacificRuntime221.ok&&pacificUi221.ok&&pacificDrag221.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.21 '+JSON.stringify(pacificFront221)+'\n');
  const pacificCapture222=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {deployPendingSupport}=await import('./tactical-support.js');
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const {drawWz10,drawWz10Shadow}=await import('./aircraft-art.js');
   const {wz10Pose,wz10Muzzle}=await import('./wz10-support.js');
   const {currentVehicleAim}=await import('./vehicle-aim.js');
   const {projectileProjection}=await import('./vehicle-art.js');
   const r=__renderer,g=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:222});
   const x=g.width*.45,z=g.depth*.6;
   g.state.support.points[0]=2000;
   const calls=[g.requestSupport(0,'armor',{x,z}),g.requestSupport(0,'tank',{x,z}),
    g.requestSupport(0,'incendiary',{x,z,width:1000,depth:430})];
   g.state.time=Math.max(g.time,...g.state.support.pending.map(call=>call.readyAt));
   deployPendingSupport(g);
   const tank=g.units.find(u=>u.kind==='tank'&&u.supportFaction==='wp');
   const ifv=g.supports.find(v=>v.kind==='armor'&&v.supportFaction==='wp');
   const mission=g.supports.find(v=>v.attackPattern==='wz10-cover');
   if(!calls.every(call=>call.ok)||!tank||!ifv||!mission)return {ok:false,reason:'deployment'};
   const canvas=document.createElement('canvas');canvas.width=1500;canvas.height=780;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.fillStyle='#15262c';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#e2e8db';ctx.font='bold 32px sans-serif';ctx.fillText('西太平洋阵线 · 作战载具',29,52);
   const photo=Object.create(r);
   Object.assign(photo,{ctx,width:canvas.width,height:canvas.height,pixelStep:1,game:g,clock:0,pointer:{x:-100,y:-100}});
   ctx.imageSmoothingEnabled=false;
   function pane(left,top,w,h,title){
    ctx.fillStyle='#25373b';ctx.fillRect(left,top,w,h);
    ctx.fillStyle='#d9dfcf';ctx.font='bold 21px sans-serif';ctx.fillText(title,left+18,top+32);
   }
   function project(unit,center,base,scale,height=0){
    photo.project=(px,pz,h=0)=>({x:center+(px-unit.x)*scale,y:base+((pz-unit.z)*.68-h+height)*scale,scale});
   }
   const offscreen=document.createElement('canvas');
   offscreen.width=canvas.width;offscreen.height=canvas.height;
   const off=offscreen.getContext('2d',{willReadFrequently:true});off.imageSmoothingEnabled=false;
   const preview=Object.assign(Object.create(photo),{ctx:off});
   function stamp(painter,left,top,w,h){
    off.clearRect(0,0,offscreen.width,offscreen.height);
    photo.ctx=off;
    try{painter();return off.getImageData(left,top,w,h).data;}
    finally{photo.ctx=ctx;}
   }
   const pixelCount=p=>p.reduce((n,v,i)=>n+(i%4===3&&v>0),0);
   const differs=(a,b)=>a.some((value,index)=>value!==b[index]);
   const infantry=[];
   for(const [index,heavy] of [false,true].entries()){
    const left=24+index*252,center=left+(heavy?67:108),key=heavy?'Pacific/HeavyBody':'Pacific/Body';
    pane(left,78,238,324,heavy?'重甲兵':'步兵');
    const u=g.spawnUnit(0,{x,z,weapon:'AK',...(heavy?{supportRole:'heavy'}:{})});
    Object.assign(u,{h:0,anim:'idle',state:'idle',moving:false,facing:1,aimX:x+400,aimZ:z});
    photo.boxes=[];project(u,center,354,1.43);
    const frame=photo.frame(key,'idle',0);
    const dedicated=!!frame&&photo.spriteTexture(key,frame).image===r.assets.pacificAtlas;
    const run=photo.frame(key,'run',.23),reload=photo.frame(key,'reload',.35),down=photo.frame(key,'wounded',.2);
    const poseFrames=!!run&&!!reload&&!!down&&run!==frame&&reload!==frame&&down!==frame;
    const before=stamp(()=>photo.unit(u),left,119,238,266);
    const motion={...u,anim:'run',moving:true,running:true,animTime:.23};
    const after=stamp(()=>photo.unit(motion),left,119,238,266);
    const ink=pixelCount(before);
    photo.unit(u);
    infantry.push({key,dedicated,poseFrames,pixels:ink,animated:differs(before,after),ok:dedicated&&poseFrames&&ink>250&&differs(before,after)});
   }
   pane(528,78,948,324,'WZ10 · 火力掩护');
   const plane={...mission.planes[0],...wz10Pose(mission,mission.fireStart+1.32),direction:-1};
   project(plane,1026,246,1.72,plane.h);
   drawWz10Shadow(photo,plane);
   const rotor=drawWz10(photo,plane);
   const airborne=stamp(()=>drawWz10(photo,plane),528,118,948,280);
   const moved=stamp(()=>drawWz10(photo,{...plane,rotorPhase:plane.rotorPhase+.39}),528,118,948,280);
   const opposite=drawWz10(preview,{...plane,direction:1});
   const muzzle=wz10Muzzle(plane),airPixels=pixelCount(airborne);
   const helicopter={windows:rotor?.windows,wheels:rotor?.landingWheels,missiles:rotor?.visibleMissiles,pixels:airPixels,
    mirrored:rotor?.muzzle.x<plane.x&&opposite?.muzzle.x>plane.x,rotating:differs(airborne,moved)&&rotor?.sourceRotors===true,originalAsset:rotor?.originalAsset===true};
   helicopter.ok=helicopter.originalAsset&&helicopter.windows===2&&helicopter.missiles===2
    &&helicopter.mirrored&&helicopter.rotating&&rotor.muzzle.x===muzzle.x&&airPixels>1600;
    const vehicles=[],muzzleChecks=[],shadows=[];
   g.covers=[];g.units=[];g.random=()=>.5;
   const close=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-6;
   for(const [i,[unit,name,title,wheels,draw]] of [[tank,'ZTZ100','ZTZ100 · 飞驰轻坦',6,drawFactionTank],[ifv,'ZBL','ZBL · 游骑突击车',4,drawFactionBradley]].entries()){
    const left=24+732*i;
    pane(left,416,720,340,title);
    project(unit,left+408,678,1.35);
    const drive=(facing,distance,angle=0)=>{
     const target=unit.x+650*facing,heading=Math.atan2(Math.sin(angle),facing*Math.cos(angle));
     const a=gun=>gun&&{...gun,x:unit.x,z:unit.z,aimX:target,aimZ:unit.z+Math.sin(angle)*750,aimHeading:heading,facing,hullFacing:facing};
     return {...unit,trackDistance:distance,direction:facing,facing,cannonAimX:target,mgAimX:target,
      cannon:a(unit.cannon),coax:a(unit.coax),remote:a(unit.remote),machineGun:a(unit.machineGun)};
    };
    const subject=drive(-1,0),side=draw(preview,subject);
    const opposite=draw(preview,drive(1,36));
     for(const facing of [-1,1]){
      const probe=Object.assign(Object.create(preview),{groundVehicleShadow(v,width,depth,style,footing){
       const drop=name==='ZTZ100'?38.28:41.1075,center=name==='ZTZ100'?21.025:2.23155;
       const hullWidth=name==='ZTZ100'?427.75:338.0211;
       shadows.push({model:name,facing,depth,style,footing,ok:v.direction===facing&&depth===46&&
        style===(name==='ZTZ100'?'tracked':'wheeled')&&Math.abs((footing?.y??0)-drop)<1e-6&&
        Math.abs((footing?.x??0)-center)<1e-6&&Math.abs(width-hullWidth)<1e-6});
      }});
      draw(probe,drive(facing,0));
     }
    const still=stamp(()=>draw(photo,subject),left,458,720,280);
    const rolling=stamp(()=>draw(photo,drive(-1,36)),left,458,720,280);
    const ink=pixelCount(still),rotating=differs(still,rolling)&&opposite.movingArtwork,originalAsset=side.originalAsset===true;
    const mirrored=side.cannon.worldMuzzle.x<unit.x&&opposite.cannon.worldMuzzle.x>unit.x;
    const elevations=name==='ZTZ100'?[-19,9]:[-29,14];
    for(const facing of [-1,1])for(const elevation of elevations){
     const specimen=drive(facing,36,elevation*Math.PI/180),drawn=draw(preview,specimen),actor=specimen.cannon;
     const muzzle=drawn.mainBarrel?.muzzle??drawn.visibleCannonTip;
     const aim={x:actor.aimX,z:actor.aimZ};
     Object.assign(aim,currentVehicleAim(actor,aim),{heading:actor.aimHeading});
     actor.cooldown=0;g.bullets=[];
     const fired=g.fire(actor,aim),count=1;
     const aligned=fired&&g.bullets.length===count&&g.bullets.every(b=>b.tankBore?.sharedPacific&&close(projectileProjection(photo,b)(b.tankBore.origin),muzzle));
     muzzleChecks.push({model:name,facing,elevation,count:g.bullets.length,aligned,ok:aligned&&drawn.animatedBarrel&&muzzle.sharedBore===true});
    }
    draw(photo,drive(-1,36,name==='ZTZ100'?-.21:-.29));
    vehicles.push({model:side.model,wheels:side.roadWheels,pixels:ink,mirrored,rotating,originalAsset,
     ok:side.model===name&&side.roadWheels===wheels&&ink>3500&&mirrored&&rotating&&originalAsset});
   }
    return {image:canvas.toDataURL('image/png'),infantry,vehicles,helicopter,muzzleChecks,shadows,
     ok:infantry.every(p=>p.ok)&&vehicles.every(p=>p.ok)&&helicopter.ok&&shadows.length===4&&shadows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const {image:pacificImage222,...pacificArt222}=pacificCapture222;
  if(pacificImage222){
   const lineup=Buffer.from(pacificImage222.split(',')[1],'base64');
   for(const name of ['pacific-art-lineup.png','pacific-moving-lineup.png','pacific-firepower.png'])fs.writeFileSync(path.join(testOutput,name),lineup);
  }
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.22 '+JSON.stringify(pacificArt222)+'\n');
  const pacificCombat223=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {deployPendingSupport,updateTacticalSupport}=await import('./tactical-support.js');
   const {updateTank}=await import('./tank-support.js');
   const {advanceZtz100Defense}=await import('./ztz100-passives.js');
   const {WEAPONS}=await import('./arsenal.js');
   const {BULLET_SPEEDS,armoredFiringPoint}=await import('./ballistics.js');
   const g=new Game({mode:'ArmorConflict',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:223});
   Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
   g.state.paused=false;g.state.time=5;g.state.support.points[0]=2000;
   const x=1350,z=g.depth/2;
   const armor=g.requestSupport(0,'armor',{x,z}),call=g.requestSupport(0,'tank',{x,z});
   g.state.time=Math.max(g.time,...g.state.support.pending.map(row=>row.readyAt));
   deployPendingSupport(g);
   const car=g.supports.find(v=>v.supportFaction==='wp'),tank=g.units.find(u=>u.kind==='tank'&&u.supportFaction==='wp');
   if(!armor.ok||!call.ok||!car||!tank)return {ok:false,reason:'deployment'};
   Object.assign(car,{x,z,phase:'roaming',deploymentComplete:true});
   Object.assign(tank,{x:2100,z:z-500});
   const control=g.takeControl(car.id);
   g.state.time+=.15;g.random=()=>.5;
   updateTacticalSupport(g,.15,{fire:true,aim:{x:x+520,z}});
   const [mother]=g.bullets.filter(b=>b.weapon==='ZBLCanister');
   g.updateBullets(WEAPONS.ZBLCanister.burstDistance/BULLET_SPEEDS.ZBLCanister*1.06);
   const pellets=g.bullets.filter(b=>b.weapon==='ZBLCanister'&&b.pellet);
   const shot=control&&!!mother?.canisterShell&&pellets.length===32&&pellets.every(b=>b.shotId===mother.shotId)&&new Set(pellets.map(b=>b.originX+','+b.originZ)).size===1;
   const sole=car.cannon.weapon==='ZBLCanister'&&!car.machineGun&&!car.autocannons&&!g.supportMissiles.length;
   car.hp=car.maxHp*.34;g.state.time+=.1;updateTacticalSupport(g,.1,{moveX:1});
   const escape=car.zblEscapeUntil===g.time+4&&car.zblEscapeReadyAt===g.time+25;
   car.hp=car.maxHp*.77;car.lastArmorDamageAt=g.time-6;
   g.abramsSmokeZones=[{kind:'pacific-smoke',team:0,x:car.x,z:car.z,radius:300,endsAt:g.time+10}];
   const beforeRepair=car.hp;
   g.state.time+=.5;updateTacticalSupport(g,.5,{});
   const smoke=car.zblSmokeRepairing&&Math.abs(car.hp-beforeRepair-90)<1e-7;
   g.bullets=[];
   g.takeControl(tank.id);
   g.state.time+=.2;updateTank(g,tank,.2,{moveX:1,aim:{x:tank.x+550,z:tank.z}});
   const timing=tank.cannon.fireRateMultiplier===1.2;
   const enemy=g.spawnUnit(1,{kind:'tank',supportRole:'tank',x:tank.x+440,z:tank.z});
   enemy.cannon.cooldown=0;
   const enemyShot=g.fire(enemy.cannon,{...armoredFiringPoint(tank),heading:Math.PI,dx:-1,dz:0,facing:-1});
   const beforeDefense=tank.hp,charges=tank.ztz100Defense.charges;
   g.updateBullets(.5);
   const intercepted=enemyShot&&tank.hp===beforeDefense&&tank.ztz100Defense.charges===charges-1&&g.effects.some(effect=>effect.type==='ztz100Intercept');
   tank.hp=tank.maxHp*.2;
   advanceZtz100Defense(tank,10/1.4);
   const recharged=tank.ztz100Defense.charges===charges;
   const bypasses=[['eu','leopardCriticalShot'],['us','penetrating']].map(([faction,flag])=>{
    const match=new Game({mode:'Battle',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:247});
    Object.assign(match,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[],effects:[],bullets:[]});
    match.random=()=>.5;
    const defended=match.spawnUnit(0,{kind:'tank',x:2000,z:900});
    const attacker=match.spawnUnit(1,{kind:'tank',supportFaction:faction,x:2660,z:900});
    if(faction==='eu')Object.assign(attacker,{leopardCalibrationTime:2,leopardOpeningCriticalPending:true});
    else attacker.cannon.shotSequence=3;
    attacker.cannon.cooldown=0;
    const fired=match.fire(attacker.cannon,{...armoredFiringPoint(defended),heading:Math.PI,dx:-1,dz:0,facing:-1});
    const special=match.bullets[0]?.[flag]===true;
    match.updateBullets(.5);
    const hit=defended.hp<defended.maxHp,keptCharges=defended.ztz100Defense.charges===2;
    return {faction,special,hit,keptCharges,ok:fired&&special&&hit&&keptCharges&&!match.effects.some(e=>e.type==='ztz100Intercept')};
   });
   return {sole,shot,escape,smoke,timing,intercepted,recharged,bypasses,
    ok:sole&&shot&&escape&&smoke&&timing&&intercepted&&recharged&&bypasses.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const pacificSetup223=await window.webContents.executeJavaScript(`(async()=>{
   const $=s=>document.querySelector(s),form=$('#config-form'),dialog=$('#support-menu');
   const pressB=()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'b',code:'KeyB',bubbles:true}));
   const close=()=>{if(dialog.open)$('#close-support').click();};
   const start=mode=>{
    close();if(!$('#settings').open)$('#setup').click();
    form.elements.mode.value=mode;
    form.elements.mode.dispatchEvent(new Event('change',{bubbles:true}));
   };
   const sides=[];
   for(const mode of ['Battle','ArmorConflict'])for(const side of [0,1]){
    start(mode);
    form.elements.leftFaction.value=side?'US':'Pacific';
    form.elements.rightFaction.value=side?'Pacific':'US';
    form.elements.playerTeam.value=String(side);
    form.requestSubmit();pressB();
    sides.push({mode,side,ok:dialog.open&&__game.player?.faction==='Pacific'&&[...document.querySelectorAll('.support-card h3')].some(h=>h.textContent==='游骑突击车')});
   }
   start('Monster');
   form.elements.coalitionNorth.value='Europe';form.elements.coalitionCenter.value='Pacific';form.elements.coalitionSouth.value='US';
   form.elements.playerLane.value='1';form.requestSubmit();
   const g=__game;
   pressB();
   const roster=[...g.coalitionFactions],player=g.player?.ownerFaction;
   const positions=roster.map(faction=>g.coalitionBase(faction)?.z);
   const ordered=positions.every(Number.isFinite)&&positions[0]<positions[1]&&positions[1]<positions[2];
   const support=dialog.open&&[...document.querySelectorAll('.support-card h3')].some(h=>h.textContent==='飞驰轻坦');
   await new Promise(resolve=>setTimeout(resolve,120));
   return {sides,roster,player,ordered,support,ok:sides.every(side=>side.ok)&&roster.join()==='Europe,Pacific,US'&&player==='Pacific'&&ordered&&support};
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  if(pacificSetup223.ok)fs.writeFileSync(path.join(testOutput,'pacific-v223-support.png'),(await window.webContents.capturePage()).toPNG());
  const pacificUpgrade223={art:pacificArt222,combat:pacificCombat223,setup:pacificSetup223,
   ok:pacificArt222.ok&&pacificCombat223.ok&&pacificSetup223.ok};
  const muzzles224={cases:pacificArt222.muzzleChecks,ok:pacificArt222.muzzleChecks?.length===8&&pacificArt222.muzzleChecks.every(row=>row.ok)};
  const moving224={ground:pacificArt222.vehicles,air:pacificArt222.helicopter,
   ok:!!(pacificArt222.vehicles?.every(row=>row.rotating)&&pacificArt222.helicopter?.rotating)};
  const pacificAnimation224={art:pacificArt222,muzzles:muzzles224,moving:moving224,ok:pacificArt222.ok&&muzzles224.ok&&moving224.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.24 '+JSON.stringify(pacificAnimation224)+'\n');
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.23 '+JSON.stringify(pacificUpgrade223)+'\n');
  const pacificFirepower225=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {WEAPONS}=await import('./arsenal.js');
   const {BULLET_SPEEDS,bulletHeightAt}=await import('./ballistics.js');
   const {INCENDIARY_RULES,updateIncendiaryFire}=await import('./incendiary-support.js');
   const {constrainedVehicleAim}=await import('./vehicle-aim.js');
   const {drawZblDragonImpact,projectileProjection}=await import('./vehicle-art.js');
   const {drawFactionTank}=await import('./faction-support-art.js');
   const {updateTank}=await import('./tank-support.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const {WZ10_RULES:R,createWz10Support,updateWz10Support,wz10Pose,wz10Muzzle}=await import('./wz10-support.js');
   function scene(){
    const game=new Game({mode:'ArmorConflict',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:225});
    Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
    game.state.time=6;game.state.paused=false;game.state.support.points[0]=2000;game.random=()=>.5;
    return game;
   }
   const tank=(()=> {
    const game=scene(),x=1450,z=game.depth*.45;
    const vehicle=game.spawnUnit(0,{kind:'tank',supportRole:'tank',supportFaction:'wp',x,z});
    vehicle.deploymentComplete=true;
    const enemy=game.spawnUnit(1,{x:x-425,z:z+44,weapon:'AK'});
    vehicle.cannon.cooldown=vehicle.coax.cooldown=vehicle.remote.cooldown=0;
    game.takeControl(vehicle.id);
    updateTank(game,vehicle,.5,{fire:true,aim:{x:x+680,z:z-265}});
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=520;
    const r=Object.assign(Object.create(__renderer),{game,ctx:canvas.getContext('2d'),width:960,height:520});
    r.project=(x1,z1,h=0)=>({x:420+(x1-x)*1.14,y:354+((z1-z)*.68-h)*1.14,scale:1.14});
    const seen=drawFactionTank(r,vehicle),main=seen.mainBarrel?.muzzle,coax=seen.coaxialBarrel?.muzzle,roof=seen.roofBarrel?.muzzle;
    const root=seen.cannon.boreScreenOrigin;
    if(!main||!coax||!roof||!root)return {ok:false,reason:'missing weapon mount'};
    const sharedLine=Math.abs((main.x-root.x)*(coax.y-root.y)-(main.y-root.y)*(coax.x-root.x))<1e-6;
    const following=vehicle.cannon.facing===vehicle.coax.facing&&vehicle.cannon.aimHeading===vehicle.coax.aimHeading;
    const separate=vehicle.remote.facing!==vehicle.cannon.facing&&Math.hypot(vehicle.remote.aimX-enemy.x,vehicle.remote.aimZ-enemy.z)<1e-6;
    const mounts=[[vehicle.cannon,main],[vehicle.coax,coax],[vehicle.remote,roof]].map(([actor,muzzle])=>{
     const bullet=game.bullets.find(b=>b.unitId===actor.id);
     const origin=bullet&&{x:bullet.originX,z:bullet.originZ,h:bullet.startH};
     const project=bullet&&projectileProjection(r,bullet),start=origin&&project(origin);
     let lineError=null;
     if(start&&actor===vehicle.remote){
      const point=d=>({x:origin.x+d*bullet.dx,z:origin.z+d*bullet.dz,h:bulletHeightAt(bullet,d)});
      const aimPoint=point(bullet.aimDistance),end=r.project(aimPoint.x,aimPoint.z,aimPoint.h);
      lineError=Math.max(...[18,38,85,120,165,280,bullet.aimDistance*1.25].map(d=>{
       const sample=project(point(d)),fraction=d/bullet.aimDistance;
       return Math.hypot(sample.x-start.x-(end.x-start.x)*fraction,sample.y-start.y-(end.y-start.y)*fraction);
      }));
     }
     return {weapon:actor.weapon,actualOrigin:!!start&&Math.hypot(start.x-muzzle.x,start.y-muzzle.y)<1e-6,lineError};
    });
    return {sharedLine,following,separate,mounts,ok:sharedLine&&following&&separate&&mounts.every(v=>v.actualOrigin)};
   })();
   const canister=(()=> {
    const game=scene(),x=1600,z=game.depth/2;
    game.requestSupport(0,'armor',{x,z});
    const car=game.supports[0],w=WEAPONS.ZBLCanister,gameSpeed=BULLET_SPEEDS.ZBLCanister;
    Object.assign(car,{x,z,phase:'roaming',deploymentComplete:true});
    game.takeControl(car.id);
    updateTacticalSupport(game,.16,{fire:true,aim:{x:x+800,z}});
    const [parent]=game.bullets,launch=game.bullets.length===1&&!!parent?.canisterShell&&!parent.pellet;
    if(!launch)return {ok:false,reason:'carrier launch'};
    game.updateBullets(w.burstDistance/gameSpeed*.5);
    const delayed=game.bullets.length===1&&game.bullets[0]===parent&&!game.effects.some(e=>e.type==='zblCanisterBurst');
    game.random=Game.prototype.random.bind(game);
    game.updateBullets(w.burstDistance/gameSpeed*.52);
    const fan=game.bullets.filter(b=>b.pellet&&b.canisterFragment&&b.shotId===parent.shotId);
    const burst=game.effects.find(e=>e.type==='zblCanisterBurst');
    const distance=burst&&Math.hypot(burst.x-parent.originX,burst.z-parent.originZ);
    const center=Math.atan2(parent.dz,parent.dx);
    const offsets=fan.map(b=>Math.atan2(Math.sin(Math.atan2(b.dz,b.dx)-center),Math.cos(Math.atan2(b.dz,b.dx)-center)));
    const headings=[...offsets].sort((a,b)=>a-b);
    const fanRadians=headings.at(-1)-headings[0];
    const gaps=headings.slice(1).map((angle,i)=>angle-headings[i]);
    const irregular=gaps.length===31&&Math.max(...gaps)>Math.min(...gaps)*2;
    const sparksMatch=burst?.pelletOffsets?.length===32&&offsets.every((angle,i)=>Math.abs(angle-burst.pelletOffsets[i])<1e-7);
    const separations=fan.length===32&&new Set(fan.map(b=>b.originX+','+b.originZ)).size===1&&new Set(fan.map(b=>b.dz)).size>24;
    const narrow=w.burstDistance===280&&w.coneHalfAngle===.25&&headings.every(angle=>Math.abs(angle)<=w.coneHalfAngle+1e-7)&&burst?.halfAngle===w.coneHalfAngle;
    const moreReach=w.range===1250&&gameSpeed===3900&&fan.every(b=>b.speed===gameSpeed);
    const up=constrainedVehicleAim(car.cannon,{x:x+120,z:z-900}).elevationDegrees;
    const down=constrainedVehicleAim(car.cannon,{x:x+120,z:z+900}).elevationDegrees;
    const limits=Math.abs(up-30)<1e-7&&Math.abs(down+15)<1e-7;
    const pellet=fan[0];
    if(!pellet)return {ok:false,reason:'missing fragment'};
    game.bullets=[pellet];
    const place=(team,at)=>game.spawnUnit(team,{x:pellet.x+pellet.dx*at,z:pellet.z+pellet.dz*at});
    const friend=place(0,48),enemy=place(1,100);
    game.updateBullets(.04);
    const fire=enemy.burning,directHp=enemy.hp,burnOnly=!friend.burning&&game.incendiaryZones.length===0;
    updateIncendiaryFire(game,INCENDIARY_RULES.TICK_SECONDS);
    const damageTick=directHp-enemy.hp;
    const burning=fire?.duration===INCENDIARY_RULES.INFANTRY_STICK_SECONDS&&
     Math.abs(damageTick-INCENDIARY_RULES.INFANTRY_STICK_DPS*INCENDIARY_RULES.TICK_SECONDS)<1e-6&&burnOnly;
    const unitSpark=game.effects.find(e=>e.type==='zblDragonImpact'&&e.surface==='unit'&&e.targetId===enemy.id);
    const sparkLayer={ctx:document.createElement('canvas').getContext('2d'),project:(x,z,h)=>({x,y:z-h,scale:1}),line(){},rect(){}};
    const surfaces=['cover','wall'].map(surface=>{
     const arena=scene();arena.requestSupport(0,'armor',{x,z});
     const vehicle=arena.supports[0];Object.assign(vehicle,{x,z,phase:'roaming',deploymentComplete:true});
     arena.takeControl(vehicle.id);updateTacticalSupport(arena,.16,{fire:true,aim:{x:x+800,z}});
     const shell=arena.bullets[0];
     if(!shell)return {surface,ok:false,reason:'carrier launch'};
     const at=shell.originX+(surface==='wall'?180:420),structure={id:9001,x:at,z,w:24,d:260,h:300,team:1};
     Object.assign(structure,surface==='wall'?{type:'wall',terrainSolid:true}:{type:'sandbag',rearDefense:true,hp:5000,maxHp:5000});
     arena.covers.push(structure);arena.updateBullets(.15);
     const spark=arena.effects.find(e=>e.type==='zblDragonImpact'&&e.surface===surface&&e.coverId===structure.id);
     const drawn=spark&&drawZblDragonImpact(sparkLayer,spark);
     return {surface,sparks:drawn?.sparks,ok:drawn?.sparks===(surface==='wall'?28:24)&&Math.abs(spark.x-(at-12))<3&&arena.incendiaryZones.length===0};
    });
    const unitSparks=unitSpark&&drawZblDragonImpact(sparkLayer,unitSpark)?.sparks;
    const dragonBreath={burning,damageTick,unitSpark:Boolean(unitSpark),unitSparks,surfaces,ok:burning&&unitSparks===18&&surfaces.every(result=>result.ok)};
    return {launch,delayed,burstDistance:distance,pellets:fan.length,fanRadians,range:w.range,speed:gameSpeed,up,down,narrow,irregular,sparksMatch,dragonBreath,
     ok:launch&&delayed&&separations&&narrow&&irregular&&sparksMatch&&moreReach&&limits&&dragonBreath.ok&&Math.abs(distance-w.burstDistance)<1e-6};
   })();
   const directions=[0,1].map(team=>{
    const game=scene(),target={x:game.width*.53,z:game.depth*.5,width:9999,depth:9999};
    const support=createWz10Support(game,team,target,++game.id,'Pacific');
    if(!support)return {team,ok:false,reason:'deployment'};
    const facing=team?-1:1,near=support.x-facing*support.width/2;
    const hostile=game.spawnUnit(1-team,{x:support.x+facing*support.width*.26,z:support.z});
    hostile.invulnerable=true;
    game.spawnUnit(1-team,{x:support.x,z:support.z+support.depth/2+95});
    const positions=[0,R.FIRE_SECONDS/2,R.FIRE_SECONDS-.01].map(delta=>{
     const pose=wz10Pose(support,support.fireStart+delta);
     return facing*(near-wz10Muzzle(pose).x);
    });
    const fired=[],emit=game.emit.bind(game);
    game.emit=(type,info)=>{
     if(type==='shot'&&info.supportId===support.id&&['WZ10_Cannon','WZ10_Rocket'].includes(info.weapon))fired.push(info);
     emit(type,info);
    };
    for(let i=0;i<Math.ceil((support.life+.1)*60);i++){
     game.state.time+=1/60;
     support.age+=1/60;
     updateWz10Support(game,support,1/60);
    }
    const allShots=support.cannonShots===186&&support.rocketShots===80;
    const area=support.width===2025&&support.depth===Math.min(1237.5,game.depth-20);
    const standoff=positions.every(distance=>distance>0);
    const fireTime=Math.abs(support.fireEnd-support.fireStart-10)<1e-7;
    const aiming=fired.length===266&&fired.every(e=>e.targetId===hostile.id&&e.aimX===hostile.x&&e.aimZ===hostile.z);
    const cannonOffsets=fired.filter(e=>e.weapon==='WZ10_Cannon').map(e=>Math.hypot(e.targetX-e.aimX,e.targetZ-e.aimZ));
    const cannonScatter={max:Math.max(...cannonOffsets),outsideOldCap:cannonOffsets.filter(offset=>offset>92).length};
    const rockets=fired.filter(e=>e.weapon==='WZ10_Rocket');
    const scatterDistances=rockets.map(e=>Math.hypot(e.targetX-hostile.x,e.targetZ-hostile.z));
    const scattered=rockets.every(e=>Math.abs(e.targetX-support.x)<=support.width/2&&Math.abs(e.targetZ-support.z)<=support.depth/2)&&
     scatterDistances.every(distance=>distance<=R.ROCKET_SPREAD_RADIUS+1e-7)&&
     scatterDistances.filter(distance=>distance>R.ROCKET_SPREAD_RADIUS*.44).length>=47;
    const plume=game.missileSmoke.some(puff=>puff.kind==='wz10Rocket'&&puff.life>2);
    return {team,width:support.width,depth:support.depth,positions,cannon:support.cannonShots,rockets:support.rocketShots,aiming,scattered,plume,cannonScatter,
     ok:allShots&&area&&standoff&&fireTime&&aiming&&scattered&&plume};
   });
   const air={rows:directions,cannonDamage:R.CANNON_DAMAGE,rocketDamage:R.ROCKET_DAMAGE,
    ok:Math.abs(R.VISUAL_SCALE-1.584)<1e-8&&R.CANNON_SPEED===3500&&R.CANNON_DAMAGE===160&&R.ROCKET_DAMAGE===504&&directions.every(row=>row.ok)};
   return {tank,canister,air,ok:tank.ok&&canister.ok&&air.ok};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.25 '+JSON.stringify(pacificFirepower225)+'\n');
  const pacificVisuals226=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {GameAudio}=await import('./audio.js');
   const {deployPendingSupport}=await import('./tactical-support.js');
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const {interceptZtz100Threat,interceptZtz100Missile}=await import('./ztz100-passives.js');
   const {drawZtz100Intercept}=await import('./vehicle-passive-art.js');
   const g=new Game({mode:'ArmorConflict',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:226});
   Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
   g.state.paused=false;g.state.time=6;g.state.support.points[0]=1800;
   const x=1650,z=g.depth*.52;
   g.requestSupport(0,'armor',{x,z});g.requestSupport(0,'tank',{x,z});
   g.state.time=Math.max(g.time,...g.state.support.pending.map(call=>call.readyAt));deployPendingSupport(g);
   const tank=g.units.find(v=>v.kind==='tank'&&v.supportFaction==='wp'),zbl=g.supports.find(v=>v.kind==='armor'&&v.supportFaction==='wp');
   if(!tank||!zbl)return {ok:false,reason:'deployment'};
   const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=615;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.imageSmoothingEnabled=false;
   const r=Object.assign(Object.create(__renderer),{ctx,game:g,width:canvas.width,height:canvas.height});
   function heading(c,title){
    c.fillStyle='#dce5d8';c.font='bold 24px sans-serif';c.fillText(title,23,34);
   }
   function panel(c,x,y,w,h,label){
    c.fillStyle='#233438';c.fillRect(x,y,w,h);
    c.fillStyle='#dae6d6';c.font='bold 17px sans-serif';c.fillText(label,x+12,y+24);
   }
   ctx.fillStyle='#14262a';ctx.fillRect(0,0,canvas.width,canvas.height);heading(ctx,'西太平洋阵线 · 载具战损');
   const marks=[],stages=[['healthy','完好',1],['damaged','受损',.52],['critical','重伤',.24],['destroyed','残骸',0]];
   for(const [row,[v,draw,name]] of [[tank,drawFactionTank,'ZTZ100'],[zbl,drawFactionBradley,'ZBL']].entries()){
    for(const [col,[stage,label,hp]] of stages.entries()){
     const left=14+col*395,top=53+row*275,pivot=left+216;
     panel(ctx,left,top,382,261,name+' · '+label);
     r.project=(px,pz,h=0)=>({x:pivot+(px-v.x)*.71,y:top+210+((pz-v.z)*.68-h)*.71,scale:.71});
     const sample={...v,hp:v.maxHp*hp,direction:1,trackDistance:20,...(!hp?{destroyed:true,state:'death',wreckVisualAge:2}:null)};
     const art=draw(r,sample),m=art.damageVisual;
     const range=ctx.getImageData(left,top+28,382,215).data;
     let checksum=2166136261;
     for(const byte of range)checksum=Math.imul(checksum^byte,16777619);
     const details=stage==='healthy'?m?.scuffs===0:stage==='damaged'?m?.scuffs>0&&m.breaches===0:stage==='critical'?m?.breaches>0:
      m?.detachedPlates>0&&m.missingWheels>0&&m.brokenGuns>0&&art.damageEffects.wreckOpacity>0;
     marks.push({name,stage,checksum,ok:art.originalAsset===true&&m?.stage===stage&&details});
    }
   }
   const unique=['ZTZ100','ZBL'].every(name=>new Set(marks.filter(m=>m.name===name).map(m=>m.checksum)).size===4);
   const armor={marks,unique,ok:marks.length===8&&marks.every(m=>m.ok)&&unique};
   const armorImage=canvas.toDataURL('image/png');
   const incomingShell={id:92261,team:1,weapon:'AbramsCannon',x:tank.x-73,z:tank.z,h:73,dx:1,dz:0};
   const incomingMissile={id:92262,team:1,kind:'missile',origin:{x:tank.x+510,z:tank.z-145,h:370}};
   const ground={x:tank.x,z:tank.z,h:0};
   const hitShell=interceptZtz100Threat(g,tank,incomingShell);
   const hitMissile=interceptZtz100Missile(g,incomingMissile,ground,200);
   const effects=g.effects.filter(e=>e.type==='ztz100Intercept');
   const board=document.createElement('canvas');board.width=1300;board.height=388;
   const c=board.getContext('2d');c.imageSmoothingEnabled=false;
   c.fillStyle='#14262a';c.fillRect(0,0,board.width,board.height);heading(c,'ZTZ100 · 主动防御');
   const stageArt=[];
   r.ctx=c;r.width=board.width;r.height=board.height;
   for(const [i,e] of effects.entries()){
    const left=17+i*640,top=50;
    panel(c,left,top,626,317,e.threat==='missile'?'拦截来袭导弹':'拦截来袭炮弹');
    r.project=(px,pz,h=0)=>({x:left+322+(px-tank.x)*1.02,y:top+255+((pz-tank.z)*.68-h)*1.02,scale:1.02});
    drawFactionTank(r,tank);
    const marks=drawZtz100Intercept(r,{...e,life:.79*e.duration});
    stageArt.push({threat:e.threat,launchStreak:marks.launcherTrail,rings:marks.shockwave,debris:marks.fragments,sparks:marks.sparks,smoke:marks.smoke});
   }
   const audio=new GameAudio();audio.context=new OfflineAudioContext(1,24000,48000);
   const cue=await audio.buffer('ztz100Intercept'),ricochet=await audio.buffer('armorRicochet');
   const wave=cue.getChannelData(0),peak=wave.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
   const sound=cue!==ricochet&&cue.duration>.4&&cue.duration>ricochet.duration&&peak>.45;
   const destroyed=hitShell&&hitMissile&&tank.ztz100Defense.charges===0&&effects[1]?.h>30
    &&stageArt.every(m=>m.launchStreak&&m.rings===2&&m.debris>=6&&m.sparks>=8&&m.smoke>=4);
   const intercept={stageArt,sound,peak,breachHeight:effects[1]?.h,ok:!!(sound&&destroyed)};
   return {armor,intercept,armorImage,interceptImage:board.toDataURL('image/png')};
  })().catch(error=>({armor:{ok:false},intercept:{ok:false},error:error.stack}))`);
  for(const [name,image] of [['pacific-armor-condition.png',pacificVisuals226.armorImage],['ztz100-interception.png',pacificVisuals226.interceptImage]]){
   if(image)fs.writeFileSync(path.join(testOutput,name),Buffer.from(image.split(',')[1],'base64'));
  }
  const pacificFeedback226={armor:pacificVisuals226.armor,intercept:pacificVisuals226.intercept,
   canister:pacificFirepower225.canister,air:pacificFirepower225.air,error:pacificVisuals226.error,
   ok:pacificVisuals226.armor.ok&&pacificVisuals226.intercept.ok&&pacificFirepower225.canister?.ok&&pacificFirepower225.air?.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.26 '+JSON.stringify(pacificFeedback226)+'\n');
  const pacificTests227=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {WEAPONS}=await import('./arsenal.js');
   const {BULLET_SPEEDS,armoredFiringPoint}=await import('./ballistics.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const {createMissileSupport,updateMissileSupport,MISSILE_RULES}=await import('./missile-support.js');
   const {PACIFIC_SUPPORT_RULES:S,pacificSmokeMovementMultiplier}=await import('./pacific-support.js');
   const {ZTZ100_PASSIVES}=await import('./ztz100-passives.js');
   const {drawFactionTank}=await import('./faction-support-art.js');
   const {drawZtz100Intercept}=await import('./vehicle-passive-art.js');
   function scene(){
    const game=new Game({mode:'ArmorConflict',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:227});
    Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
    game.state.time=6;game.state.paused=false;game.state.support.points[0]=2000;game.random=()=>.5;
    return game;
   }
   const g=scene(),x=1850,z=g.depth/2;
   const tank=g.spawnUnit(0,{x,z,kind:'tank',supportRole:'tank',supportFaction:'wp'});
   const initial=tank.ztz100Defense.charges,rows=[],effects=[];
   for(const side of [-1,1]){
    const hostile=g.spawnUnit(1,{x:x+side*900,z,kind:'tank',supportRole:'tank'});
    const before=tank.hp,charges=tank.ztz100Defense.charges,heading=side===1?Math.PI:0;
    hostile.cannon.cooldown=0;
    const launched=g.fire(hostile.cannon,{...armoredFiringPoint(tank),heading,dx:-side,dz:0,facing:-side});
    const [projectile]=g.bullets;
    g.units=g.units.filter(u=>u!==hostile);
    g.updateBullets(.2);
    const shot=g.effects.find(e=>e.type==='ztz100Intercept'&&e.projectileId===projectile?.id);
    const distance=shot&&Math.hypot(x-shot.x,z-shot.z);
    const outside=distance>tank.radius+50;
    const emitter=shot?.emitter&&shot.emitter.h>80&&Math.abs(shot.emitter.x-tank.x)>10;
    const ok=launched&&!g.bullets.includes(projectile)&&tank.hp===before&&tank.ztz100Defense.charges===charges-1&&outside&&emitter;
    if(shot)effects.push(shot);
    rows.push({side,launcher:shot?.launcher,distance,emitter:shot?.emitter,ok});
   }
   const twoSides=rows[0].launcher&&rows[1].launcher&&rows[0].launcher!==rows[1].launcher;
   const mg=scene(),guard=mg.spawnUnit(0,{x,z,kind:'tank',supportRole:'tank',supportFaction:'wp'});
   const missile=createMissileSupport(mg,1,{x,z},++mg.id);
   const fullFlight=MISSILE_RULES.WARNING_SECONDS+MISSILE_RULES.FLIGHT_SECONDS;
   for(let i=0;i<Math.ceil(fullFlight*120)&&!missile.intercepted;i++){
    missile.age+=1/120;mg.state.time+=1/120;updateMissileSupport(mg,missile,1/120);
   }
   const hit=mg.effects.find(e=>e.type==='ztz100Intercept'&&e.projectileId===missile.id);
   const missileDistance=hit&&Math.hypot(guard.x-hit.x,guard.z-hit.z,hit.h??0);
   const missileEarly=!!missile.intercepted&&missile.age<fullFlight&&guard.hp===guard.maxHp&&missileDistance>guard.radius+50;
   const board=document.createElement('canvas');board.width=1440;board.height=680;
   const ctx=board.getContext('2d');
   ctx.fillStyle='#15262a';ctx.fillRect(0,0,board.width,board.height);
   ctx.fillStyle='#e5ecdd';ctx.font='bold 27px sans-serif';ctx.fillText('ZTZ100 · 车身外主动防御',25,39);
   const photo=Object.assign(Object.create(__renderer),{ctx,game:g,width:board.width,height:board.height,pixelStep:1});
   const stages=[];
   const trailStages=[];
   for(const [row,e] of effects.entries()){
    for(const [column,age] of [.054,.22].entries()){
     const left=20+column*710,top=55+row*302;
     ctx.fillStyle='#24373b';ctx.fillRect(left,top,695,290);
     ctx.fillStyle='#dbe7d5';ctx.font='bold 18px sans-serif';
     const side=e.launcher==='front'?'前侧':'后侧';
     ctx.fillText('炮塔'+side+(column?' · 拦截命中':' · 拦截弹出膛'),left+12,top+25);
     photo.project=(px,pz,h=0)=>({x:left+335+(px-x)*.83,y:top+218+((pz-z)*.68-h)*.83,scale:.83});
     drawFactionTank(photo,tank);
     const marks=drawZtz100Intercept(photo,{...e,life:e.duration-age});
     stages.push(column?marks.fragments>=12&&marks.sparks>=16:marks.interceptorVisible&&marks.launcherTrail);
     trailStages.push(marks.trailPuffs);
    }
   }
   const animated=stages.length===4&&stages.every(Boolean);
   const interceptImage=board.toDataURL('image/png');
   const trail=trailStages.length===4&&trailStages.every(count=>count>=8);
   const intercept={initial,capacity:ZTZ100_PASSIVES.DEFENSE_CAPACITY,rows,twoSides,missileEarly,missileDistance,animated,trail,trailStages,
    ok:initial===2&&ZTZ100_PASSIVES.DEFENSE_CAPACITY===4&&twoSides&&rows.every(v=>v.ok)&&missileEarly&&animated};
   const canister=(()=>{
    const game=scene(),at={x:1700,z:game.depth/2};
    const call=game.requestSupport(0,'armor',at),car=game.supports[0];
    if(!call.ok||!car)return {ok:false,reason:'deployment'};
    Object.assign(car,{...at,phase:'roaming',deploymentComplete:true});
    game.takeControl(car.id);
    updateTacticalSupport(game,.16,{fire:true,aim:{x:at.x+850,z:at.z}});
    const parent=game.bullets.find(b=>b.canisterShell),weapon=WEAPONS.ZBLCanister;
    if(!parent)return {ok:false,reason:'canister not fired'};
    game.updateBullets(weapon.burstDistance/BULLET_SPEEDS.ZBLCanister*1.01);
    const pellets=game.bullets.filter(b=>b.canisterFragment);
    const sample=pellets.find(b=>b.pelletIndex===16);
    if(!sample)return {ok:false,reason:'sample pellet'};
    game.bullets=[sample];
    const originX=sample.x,originZ=sample.z;
    const place=(team,distance,options={})=>game.spawnUnit(team,{x:originX+sample.dx*distance,z:originZ+sample.dz*distance,...options});
    const front=place(1,160),back=place(1,305,{supportRole:'heavy'}),friend=place(0,111),monster=place(1,77,{kind:'monster'});
    for(const unit of [front,back,friend,monster])unit.hp=unit.maxHp=6000;
    game.updateBullets(.026);
    const continued=game.bullets.includes(sample)&&sample.hitUnitIds?.join(',')===String(monster.id)&&front.hp===6000;
    game.updateBullets(.08);
    const damage=[front,back,friend,monster].map(unit=>6000-unit.hp);
    const hitOrder=sample.hitUnitIds??[],crossed=hitOrder.join(',')===[monster.id,front.id].join(',');
    const monsterPierced=damage[3]>0&&hitOrder[0]===monster.id;
    const terminated=!game.bullets.includes(sample)&&damage[1]===0;
    return {damage,crossed,monsterPierced,pellets:pellets.length,continued,hitCount:hitOrder.length,terminated,
     ok:damage[0]>0&&damage[2]===0&&crossed&&pellets.length===32&&continued&&terminated};
   })();
   const smokeGame=scene(),point={x:smokeGame.width*.49,z:smokeGame.depth*.5};
   const call=smokeGame.requestSupport(0,'a10',{areas:[{x:point.x-335,z:point.z},{x:point.x+335,z:point.z}]});
   for(let i=0;i<150;i++){
    smokeGame.state.time+=1/60;updateTacticalSupport(smokeGame,1/60);
   }
   const zones=smokeGame.abramsSmokeZones.filter(zone=>zone.kind==='pacific-smoke');
   if(!call.ok||zones.length!==2)return {intercept,canister,smoke:{ok:false,reason:'smoke deployment'}};
   const canvas=document.createElement('canvas');canvas.width=1320;canvas.height=530;
   const c=canvas.getContext('2d');c.fillStyle='#162629';c.fillRect(0,0,1320,530);
   c.fillStyle='#dce7d6';c.font='bold 29px sans-serif';c.fillText('双线烟幕 · 每片半径 500 · 持续 15 秒',22,44);
   const r=Object.assign(Object.create(__renderer),{ctx:c,game:smokeGame,width:1320,height:530,pixelStep:1});
   r.project=(px,pz,h=0)=>({x:660+(px-point.x)*.71,y:318+((pz-point.z)*.68-h)*.71,scale:.71});
   for(const zone of zones)r.abramsSmoke(zone);
   const image=canvas.toDataURL('image/png');
   const spot={x:zones[0].x-451,z:zones[0].z,h:0,team:0};
   const boost=pacificSmokeMovementMultiplier(smokeGame,spot)===S.SMOKE_MOVE_MULTIPLIER;
   const outer=pacificSmokeMovementMultiplier(smokeGame,{...spot,x:zones[0].x-501})===1;
   const overlap=pacificSmokeMovementMultiplier(smokeGame,{...spot,x:point.x})===S.SMOKE_MOVE_MULTIPLIER;
   const details=zones.map(zone=>({radius:zone.radius,seconds:zone.endsAt-zone.startedAt}));
   smokeGame.state.time=zones[0].endsAt;
   const ends=pacificSmokeMovementMultiplier(smokeGame,spot)===1;
   const smoke={details,boost,outer,overlap,ends,ok:details.every(v=>v.radius===500&&Math.abs(v.seconds-15)<1e-6)&&boost&&outer&&overlap&&ends};
   return {intercept,canister,smoke,image,interceptImage};
  })().catch(error=>({intercept:{ok:false},canister:{ok:false},smoke:{ok:false},error:error.stack}))`);
  if(pacificTests227.interceptImage)fs.writeFileSync(path.join(testOutput,'ztz100-active-launch.png'),Buffer.from(pacificTests227.interceptImage.split(',')[1],'base64'));
  if(pacificTests227.image)fs.writeFileSync(path.join(testOutput,'pacific-smoke-227.png'),Buffer.from(pacificTests227.image.split(',')[1],'base64'));
  const pacificSupport227={intercept:pacificTests227.intercept,canister:pacificTests227.canister,smoke:pacificTests227.smoke,air:pacificFirepower225.air,error:pacificTests227.error,
   ok:pacificTests227.intercept.ok&&pacificTests227.canister.ok&&pacificTests227.smoke.ok&&pacificFirepower225.air?.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.27 '+JSON.stringify(pacificSupport227)+'\n');
  const tests228=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {drawWz10}=await import('./aircraft-art.js');
   const {createWz10Support,updateWz10Support,wz10Muzzle,wz10Pose,WZ10_RULES}=await import('./wz10-support.js');
   const {armorSupportLimit,updateTacticalSupport}=await import('./tactical-support.js');
   const board=document.createElement('canvas');board.width=1400;board.height=470;
   const ctx=board.getContext('2d');
   ctx.fillStyle='#15262a';ctx.fillRect(0,0,board.width,board.height);
   ctx.fillStyle='#e5ecdd';ctx.font='bold 28px sans-serif';ctx.fillText('WZ10 · 左右挂架交替发射',23,42);
   const racks=['left','right'];
   const airRows=[0,1].map(team=>{
    const game=new Game({mode:'Battle',leftFaction:'Pacific',rightFaction:'Pacific',seed:228+team});
    Object.assign(game,{units:[],supports:[],covers:[],vehicles:[],events:[]});game.state.paused=false;
    const rockets=[],emit=game.emit.bind(game);
    game.emit=(type,data)=>{if(type==='shot'&&data.weapon==='WZ10_Rocket')rockets.push(data);emit(type,data);};
    const target={x:game.width/2,z:game.depth/2,width:1400,depth:1000};
    const hostile=game.spawnUnit(1-team,{x:target.x,z:target.z});hostile.invulnerable=true;
    const support=createWz10Support(game,team,target,++game.id,'Pacific');
    const plane=support.planes[0],points=[];
    for(let i=0;i<2;i++){
     const age=support.fireStart+(i+.38)*WZ10_RULES.BURST_SECONDS/WZ10_RULES.ROCKETS_PER_BURST;
     support.age=age+.014;game.state.time=support.age;
     updateWz10Support(game,support,.04);
     const offset=11+i*695;
     if(team===0){
      ctx.fillStyle='#24373b';ctx.fillRect(offset,57,683,398);
      ctx.fillStyle='#dfe8da';ctx.font='bold 20px sans-serif';ctx.fillText(i?'右挂架':'左挂架',offset+18,89);
     }
     const surface=team===0?ctx:document.createElement('canvas').getContext('2d');
     const r=Object.assign(Object.create(__renderer),{ctx:surface,game,pixelStep:1});
     r.project=(x,z,h=0)=>({x:offset+336+(x-plane.x)*.79,y:241+((z-plane.z)*.68-(h-plane.h))*.79,scale:.79});
     const flash=drawWz10(r,plane)?.rocketFlash;
     const world=wz10Muzzle(plane,'rocket',i),expected=r.project(world.x,world.z,world.h);
     points.push({rack:flash?.rack,x:flash?.tip.x,y:flash?.tip.y,
      ok:flash?.rack===racks[i]&&Math.hypot(flash.tip.x-expected.x,flash.tip.y-expected.y)<3});
    }
    const gap=.5;support.age=support.fireEnd+gap;game.state.time=support.age;updateWz10Support(game,support,gap);
     const alternating=rockets.length===80&&support.planes.every(craft=>{
      const shots=rockets.filter(shot=>shot.planeIndex===craft.index);
      return shots.length===40&&shots.every((shot,i)=>{
       const mouth=wz10Muzzle(wz10Pose(support,shot.firedAt,craft.index),'rocket',i%2);
       return shot.rack===racks[i%2]&&Math.hypot(shot.x-mouth.x,shot.z-mouth.z,shot.h-mouth.h)<1e-6;
      });
     });
    return {team,rockets:rockets.length,each:racks.map(rack=>rockets.filter(v=>v.rack===rack).length),points,alternating,
     ok:alternating&&points.every(p=>p.ok)&&points[0].y!==points[1].y};
   });
   function checkIfvs(mode){
    const game=new Game({mode,leftFaction:'US',rightFaction:'Europe',playerFaction:'US',playerTeam:0,seed:228});
    const owner=game.coalition?'US':undefined,slot=game.coalition?game.coalitionFactions.indexOf(owner):0;
    const station=game.supplyStations.filter(s=>s.team===0&&(!owner||s.ownerFaction===owner)).sort((a,b)=>a.z-b.z)[0];
    if(!station||slot<0)return {mode,ok:false,reason:'station'};
    Object.assign(game,{units:[],supports:[],covers:[],vehicles:[],events:[]});game.state.paused=false;game.state.time=8;
    const expected=mode==='ArmorConflict'?2:1;
    const target={x:Math.min(game.width-200,station.x+870),z:Math.max(190,Math.min(game.depth-160,station.z))};
    const hostile=game.spawnUnit(1,{x:Math.min(game.width-140,target.x+1020),z:target.z});
    Object.assign(hostile,{invulnerable:true,hp:100000,maxHp:100000});
    game.state.support.points[slot]=800;
    const bought=game.requestSupport(0,'armor',target,owner);
    const ifvs=game.supports.filter(v=>v.kind==='armor'),car=ifvs[0];
    if(!bought.ok||ifvs.length!==expected)return {mode,bought,count:ifvs.length,ok:false};
    const tick=(input)=>{game.state.time+=1/60;updateTacticalSupport(game,1/60,input);};
    const entering=!game.canControl(car);
    for(let i=0;i<1100&&ifvs.some(v=>!v.deploymentComplete);i++)tick();
    const arrived=ifvs.every(v=>v.deploymentComplete&&v.phase==='roaming'&&v.persistentArmor&&v.life===Infinity);
    const control=game.takeControl(car.id)&&game.player===car;
    const oldZ=car.z;
    for(let i=0;i<45;i++)tick({moveZ:oldZ>game.depth/2?-1:1,aim:{x:hostile.x,z:oldZ}});
    const moved=Math.abs(car.z-oldZ)>60;
    Object.assign(car,{x:station.x,z:station.z,hp:car.maxHp-240,lastArmorDamageAt:game.time});
    tick();const repaired=car.repairing&&car.hp>car.maxHp-240;
    game.spectate();
    const retreatFrom=station.x+795;
    Object.assign(car,{x:retreatFrom,z:station.z,direction:1,hp:car.maxHp*.29,lastArmorDamageAt:game.time});
    tick();
    const withdrawReady=car.repairRoute?.phase==='withdraw';
    for(let i=0;i<90&&(car.x>=retreatFrom||car.movementDirection!==-1);i++)tick();
    const backed=car.repairRoute?.phase==='withdraw'&&car.direction===1&&car.x<retreatFrom&&car.movementDirection===-1;
    for(let i=0;i<2600&&car.hp<car.maxHp;i++)tick();
    const full=car.hp===car.maxHp,repairX=car.x;
    for(let i=0;i<2400;i++)tick();
    const stayed=game.supports.includes(car)&&car.phase==='roaming'&&car.x>repairX+45;
    const limit=armorSupportLimit(game);
    return {mode,count:ifvs.length,limit,entering,arrived,control,moved,repaired,withdrawReady,backed,full,stayed,
     ok:limit===(mode==='Monster'?2:4)&&entering&&arrived&&control&&moved&&repaired&&withdrawReady&&backed&&full&&stayed};
   }
   const rows=['Battle','ArmorConflict','Monster'].map(checkIfvs);
   return {air:{rows:airRows,ok:airRows.every(row=>row.ok)},ifvs:{rows,ok:rows.every(row=>row.ok)},image:board.toDataURL('image/png')};
  })().catch(error=>({air:{ok:false},ifvs:{ok:false},error:error.stack}))`);
  if(tests228.image)fs.writeFileSync(path.join(testOutput,'vehicle-support-228.png'),Buffer.from(tests228.image.split(',')[1],'base64'));
  const trail228=pacificTests227.intercept,damage228=pacificTests227.canister;
  const intercept228={...trail228,ok:trail228.ok&&trail228.trail};
  const canister228={...damage228,ok:damage228.ok&&damage228.monsterPierced&&damage228.damage[0]===121.5&&damage228.damage[3]===121.5};
  const vehicleSupport228={intercept:intercept228,canister:canister228,air:tests228.air,ifvs:tests228.ifvs,error:tests228.error,
   ok:intercept228.ok&&canister228.ok&&tests228.air.ok&&tests228.ifvs.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.28 '+JSON.stringify(vehicleSupport228)+'\n');
  const control229=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {WEAPONS}=await import('./arsenal.js');
   const {WZ10_RULES:R,createWz10Support,updateWz10Support,wz10Pose,wz10CannonPose}=await import('./wz10-support.js');
   const {drawWz10,drawWz10Rocket}=await import('./aircraft-art.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const {drawFactionBradley}=await import('./faction-support-art.js');
   const {projectileProjection}=await import('./vehicle-art.js');
   const canvas=document.createElement('canvas');canvas.width=1500;canvas.height=830;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#17282c';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle='#e2e8dd';ctx.font='bold 29px sans-serif';ctx.fillText('西太平洋阵线 · WZ10 与 ZBL',22,42);
   function panel(game,index,top,title,unit,scale,baseline,center=238){
    const left=16+496*index;
    ctx.fillStyle='#26393d';ctx.fillRect(left,top,476,352);
    ctx.fillStyle='#e3ecdf';ctx.font='bold 19px sans-serif';ctx.fillText(title,left+17,top+30);
    const r=Object.assign(Object.create(__renderer),{ctx,game,pixelStep:1,width:canvas.width,height:canvas.height});
    r.project=(x,z,h=0)=>({x:left+center+(x-unit.x)*scale,y:top+baseline+((z-unit.z)*.68-(h-(unit.h??0)))*scale,scale});
    return r;
   }
   const worldClose=(a,b)=>!!(a&&b)&&Math.hypot(a.x-b.x,a.z-b.z,a.h-b.h)<1e-6;
   const screenClose=(a,b)=>!!(a&&b)&&Math.hypot(a.x-b.x,a.y-b.y)<1.6;
   function fresh(){
    const g=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:229});
    Object.assign(g,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[]});
    g.state.paused=false;g.state.support.points[0]=1200;g.random=()=>.5;
    return g;
   }
   const air=(()=>{
    const game=fresh(),x=game.width*.5,z=game.depth*.52;
    const s=createWz10Support(game,0,{x,z,width:1360,depth:980},++game.id,'Pacific');
    const plane=s.planes[0],shots=[],impacts=[];
    const emit=game.emit.bind(game);
    game.emit=(type,data)=>{
     if(type==='shot'&&data?.supportId===s.id)shots.push(data);
     if(type==='explosion'&&data?.weapon==='WZ10_HeavyMissile')impacts.push(data);
     emit(type,data);
    };
    game.spawnUnit(0,{x,z});
    const outsider=game.spawnUnit(1,{x:x+790,z});outsider.invulnerable=true;
    const enemy=game.spawnUnit(1,{x:x-195,z:z-285});enemy.invulnerable=true;enemy.state='death';enemy.hp=0;
    const stepTo=age=>{while(s.age+1e-8<age){const dt=Math.min(1/120,age-s.age);s.age+=dt;game.state.time=s.age;updateWz10Support(game,s,dt);}};
    stepTo(s.fireStart+.72);
    const empty=shots.length===0&&plane.cannonTarget==null;
    Object.assign(enemy,{state:'idle',hp:enemy.maxHp});
    stepTo(s.fireStart+.84);
    const afterAcquire=shots.filter(e=>e.weapon==='WZ10_Cannon').length;
    const poses=[];
    for(const [i,point] of [{x:x-195,z:z-285},{x:x+125,z:z+300}].entries()){
     Object.assign(enemy,point);stepTo(s.age+.09);
     const r=panel(game,i,64,i?'机炮索敌 · 远侧':'机炮索敌 · 近侧',plane,.70,166);
     const drawn=drawWz10(r,plane),geometry=wz10CannonPose(plane);
     const aim=plane.cannonTarget;
      const last=shots.filter(e=>e.weapon==='WZ10_Cannon'&&e.planeIndex===0).at(-1);
     const bore=wz10CannonPose(wz10Pose(s,last?.firedAt),{x:last?.aimX,z:last?.aimZ,h:0});
     const shotFromBarrel=!!last&&worldClose(last,bore.muzzle);
     const atMuzzle=screenClose(drawn?.cannonTip,r.project(geometry.muzzle.x,geometry.muzzle.z,geometry.muzzle.h));
     const matches=aim?.targetId===enemy.id&&Math.hypot(aim.x-point.x,aim.z-point.z)<1e-6;
     poses.push({angle:drawn?.cannonAngle,shotFromBarrel,atMuzzle,matches,
      ok:shotFromBarrel&&atMuzzle&&matches&&Number.isFinite(drawn?.cannonAngle)&&!!drawn.cannonPivot&&!!drawn.cannonFlash});
    }
    const beforeExit=shots.length;
    enemy.x=x+820;stepTo(s.fireEnd-.06);
    const noTargetAfterLoss=shots.length===beforeExit&&plane.cannonTarget==null;
     Object.assign(enemy,{x:s.route.lastFireX+850,z});
     Object.assign(outsider,{x:s.route.lastFireX-450,z});
     stepTo(s.departureAt+.075);
     const missile=s.projectiles.find(p=>p.kind==='heavyMissile'&&p.planeIndex===0);
     const right=panel(game,2,64,'离场途中 · 重型导弹',plane,.61,175);
    const leaving=drawWz10(right,plane);
    if(missile)drawWz10Rocket(right,missile);
    const launchVisible=!!missile&&!!leaving?.heavyMissileFlash;
    stepTo(s.life+.10);
    const heavy=shots.filter(e=>e.weapon==='WZ10_HeavyMissile');
     const pair=heavy.length===8&&s.heavyMissileShots===8&&s.planes.every(craft=>craft.heavyMissileShots===4&&craft.heavyMissileSlotsFired.length===4)&&heavy.every(e=>
      e.targetId===enemy.id&&e.firedAt>s.fireEnd&&e.firedAt<s.exitAt&&wz10Pose(s,e.firedAt,e.planeIndex).phase==='egress');
     const heavyImpacts=impacts.length===8&&impacts.every(e=>e.radius===300&&e.kind==='missile');
    const quiet=createWz10Support(game,0,{x,z,width:1360,depth:980},++game.id,'Pacific');
     enemy.state='death';enemy.hp=0;quiet.age=quiet.life+.1;game.state.time+=quiet.age;updateWz10Support(game,quiet,quiet.age);
    const quietExit=quiet.heavyMissileShots===0&&quiet.cannonShots===0&&quiet.rocketShots===0;
    const tracked=poses.every(p=>p.ok)&&Math.abs(poses[1].angle-poses[0].angle)>.18;
    const cadence=afterAcquire>0&&afterAcquire<=4;
     return {empty,noTargetAfterLoss,quietExit,tracked,poses,cadence,pair,heavyImpacts,launchVisible,missileAges:heavy.map(e=>e.firedAt),cannonSpeed:R.CANNON_SPEED,
     ok:empty&&noTargetAfterLoss&&quietExit&&tracked&&cadence&&pair&&heavyImpacts&&launchVisible&&R.CANNON_SPEED===3500};
   })();
   const zbl=(()=>{
    const g=fresh(),x=g.width*.48,z=g.depth*.5;
    const call=g.requestSupport(0,'armor',{x,z}),car=g.supports[0];
    if(!call.ok||!car)return {ok:false,reason:'deployment'};
    Object.assign(car,{x,z,phase:'roaming',deploymentComplete:true});
    g.takeControl(car.id);
    const pairs=[1,-1].map((facing,index)=>{
     car.direction=facing;
     const seat=[],barrelSides=[],shots=[],bounds=[];
     for(const [i,turret] of [facing,-facing].entries()){
      const aim={x:x+turret*800,z:z-105};
      g.state.time+=.4;updateTacticalSupport(g,.4,{aim});
      g.bullets=[];car.cannon.cooldown=0;
      g.state.time+=.4;updateTacticalSupport(g,.4,{aim,fire:true});
      const shell=g.bullets.find(p=>p.canisterShell);
      const r=index===0?panel(g,i,448,i?'ZBL · 后向瞄准':'ZBL · 前向瞄准',car,.86,276,i?305:238):panel(g,2,448,'ZBL · 反向车体',car,.86,276,171);
      const drawn=drawFactionBradley(r,car);
      const box=drawn.visualBounds,projectionScale=r.project(x,z).scale;
      bounds.push({w:box?.w/projectionScale,h:box?.h/projectionScale});
      const hub=drawn.turretRing,root=drawn.cannon?.boreScreenOrigin,tip=drawn.visibleCannonTip;
      if(hub){
       const cx=r.project(x,z,0).x,cy=r.project(x,z,0).y;
       seat.push({x:hub.x-cx,y:hub.y-cy});
       if(index===0||i===1){ctx.strokeStyle='#90decf';ctx.lineWidth=2;ctx.strokeRect(hub.x-6,hub.y-6,12,12);}
      }
      barrelSides.push(Math.sign(tip?.x-root?.x));
      shots.push(!!shell&&screenClose(projectileProjection(r,shell)(shell.tankBore.origin),tip));
     }
     const stable=seat.length===2&&screenClose(seat[0],seat[1]);
     return {facing,seat,barrelSides,shots,bounds,ok:stable&&barrelSides[0]===facing&&barrelSides[1]===-facing&&shots.every(Boolean)};
    });
    const w=WEAPONS.ZBLCanister,perPellet=w.damage.map(n=>n/w.pelletCount);
    const mirroredSeat=pairs.every(p=>p.seat.length===2)&&Math.abs(pairs[0].seat[0].x+pairs[1].seat[0].x)<1.6;
    return {pairs,perPellet,mirroredSeat,ok:mirroredSeat&&pairs.every(p=>p.ok)&&perPellet.join(',')==='108,135'};
   })();
   return {air,zbl,image:canvas.toDataURL('image/png'),ok:air.ok&&zbl.ok};
  })().catch(error=>({air:{ok:false},zbl:{ok:false},ok:false,error:error.stack}))`);
  const {image:controlImage229,...pacificFireControl229}=control229;
  if(controlImage229)fs.writeFileSync(path.join(testOutput,'pacific-fire-control-229.png'),Buffer.from(controlImage229.split(',')[1],'base64'));
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.29 '+JSON.stringify(pacificFireControl229)+'\n');
  const evidence230=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {wz10Pose,createWz10Support,updateWz10Support}=await import('./wz10-support.js');
   const {drawWz10,drawWz10Rocket}=await import('./aircraft-art.js');
   const {drawMissileBlast,drawIndependentMissileSmoke}=await import('./missile-art.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const {updateTank,PACIFIC_FIELD_REPAIR_DELAY,TANK_RULES}=await import('./tank-support.js');
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const canvas=document.createElement('canvas');canvas.width=1500;canvas.height=800;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.fillStyle='#17282d';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle='#edf1dc';ctx.font='bold 28px sans-serif';ctx.fillText('西太平洋阵线 · 重型跟踪导弹与统一迷彩',23,41);
   function panel(game,left,top,width,height,title){
    ctx.fillStyle='#28393c';ctx.fillRect(left,top,width,height);
    ctx.fillStyle='#e4e9d5';ctx.font='bold 18px sans-serif';ctx.fillText(title,left+15,top+28);
    return Object.assign(Object.create(__renderer),{game,ctx,width:1500,height:800,pixelStep:1,boxes:[],pointer:{x:-200,y:-200}});
   }
   const focus=(r,at,x,y,scale)=>{r.project=(wx,wz,h=0)=>({x:x+(wx-at.x)*scale,y:y+((wz-at.z)*.68-h+(at.h??0))*scale,scale});};
   const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
   function fresh(team){
    const game=new Game({mode:'Battle',map:1,leftFaction:team===0?'Pacific':'Europe',rightFaction:team===1?'Pacific':'Europe',playerTeam:team,seed:230});
    Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[],effects:[]});
    game.state.paused=false;game.state.support.points=[1200,1200];game.random=()=>.5;
    return game;
   }
   const sorties=[0,1].map(team=>{
    const game=fresh(team),sign=team?-1:1,x=game.width/2,z=game.depth/2,enemyTeam=1-team;
    const mission=createWz10Support(game,team,{x,z,width:1360,depth:960},++game.id,'Pacific');
     const laneStart=mission.route.lastFireX;
     const enemyTank=game.spawnUnit(enemyTeam,{kind:'tank',x:laneStart+sign*850,z:z-64});
     const deployment=game.requestSupport(enemyTeam,'armor',{x:laneStart+sign*1000,z:z+75});
    const enemyIfv=game.supports.find(a=>a.kind==='armor');
    if(!deployment.ok||!enemyIfv)return {team,ok:false,reason:'target deployment'};
     Object.assign(enemyIfv,{x:laneStart+sign*1000,z:z+75,deploymentComplete:true,phase:'roaming'});
     const infantry=game.spawnUnit(enemyTeam,{x:laneStart+sign*1100,z});
     const outside=game.spawnUnit(enemyTeam,{kind:'tank',x:laneStart+sign*800,z:z+620});
     const wounded=game.spawnUnit(enemyTeam,{x:laneStart+sign*600,z});
     game.downUnit(wounded);
     for(const unit of [enemyTank,enemyIfv,infantry,outside,wounded])unit.invulnerable=true;
    const ordnance=[],impacts=[],emit=game.emit.bind(game);
    game.emit=(type,data)=>{
     if(data?.weapon==='WZ10_HeavyMissile'){
      if(type==='shot')ordnance.push(data);
      if(type==='explosion')impacts.push(data);
     }
     emit(type,data);
    };
    const plane=mission.planes[0];
    function to(time){
     while(mission.age+1e-8<time){
      const dt=Math.min(1/120,time-mission.age);
      mission.age+=dt;game.state.time=mission.age;updateWz10Support(game,mission,dt);
     }
    }
     to(mission.departureAt+.05);
     const first=mission.projectiles.find(p=>p.kind==='heavyMissile'&&p.planeIndex===0);
    if(!first)return {team,ok:false,reason:'initial missile'};
    const initial={x:first.targetX,z:first.targetZ,dx:first.dx,dz:first.dz};
    let launchVisible=true;
    if(team===0){
      const photo=panel(game,16,60,468,346,'离场航线沿途发射');
     focus(photo,plane,216,222,.69);
     drawIndependentMissileSmoke(photo,game.missileSmoke.filter(smoke=>smoke.sourceId===first.id));
     launchVisible=!!drawWz10(photo,plane)?.heavyMissileFlash;
     drawWz10Rocket(photo,first);
    }
    const tracked=first.targetId===enemyTank.id?enemyTank:enemyIfv;
     tracked.x+=sign*85;tracked.z+=(tracked.z<z?125:-125);
     to(mission.departureAt+.32);
     const follows=first.targetX===tracked.x&&first.targetZ===tracked.z&&distance(initial,tracked)>135&&Math.abs(initial.dz-first.dz)>.05;
    const armorIds=new Set([enemyTank.id,enemyIfv.id]),targets=[enemyTank,enemyIfv,infantry];
    const expected=new Set(targets.map(u=>u.id));
    let flame=0;
    if(team===0){
     const photo=panel(game,516,60,468,346,'飞行中持续跟踪');
     focus(photo,first,762,237,.77);
     drawIndependentMissileSmoke(photo,game.missileSmoke.filter(smoke=>smoke.sourceId===first.id));
     flame=drawWz10Rocket(photo,first)?.flameLength??0;
    }
     to(mission.departureAt+1.1);
     const different=ordnance.length===8&&new Set(ordnance.slice(0,2).map(e=>e.targetId)).size===2&&
     ordnance.slice(0,2).every(e=>armorIds.has(e.targetId))&&ordnance.every(e=>expected.has(e.targetId));
     const alongExit=ordnance.every(e=>wz10Pose(mission,e.firedAt,e.planeIndex).phase==='egress'&&sign*(e.targetX-e.x)>0);
     const afterLaunch=ordnance.length===8&&ordnance.every(e=>e.firedAt>mission.departureAt&&e.firedAt<mission.exitAt)&&plane.phase==='egress';
     const excludesWounded=ordnance.length>0&&ordnance.every(e=>e.targetId!==wounded.id);
    to(mission.life);
    const hitPositions=impacts.map(hit=>({targetId:hit.targetId,miss:distance(hit,targets.find(u=>hit.targetId===u.id)??outside)}));
     const followedThrough=hitPositions.length===8&&hitPositions.every(hit=>expected.has(hit.targetId)&&hit.miss<2);
    const effect=game.effects.find(e=>e.type==='missileExplosion'&&e.weapon==='WZ10_HeavyMissile');
    let blast;
    if(team===0&&effect){
     const photo=panel(game,1016,60,468,346,'重型导弹命中');
     focus(photo,effect,1250,294,.59);
     blast=drawMissileBlast(photo,{...effect,life:effect.duration-.35});
    }
    const visuals=team===1||launchVisible&&flame>=106&&blast?.style==='wz10HeavyMissile'&&blast.fireballs>=11&&blast.debris>=32;
     return {team,locks:ordnance.map(e=>e.targetId),hitPositions,different,alongExit,afterLaunch,excludesWounded,follows,followedThrough,visuals,flame,blast,
      ok:different&&alongExit&&afterLaunch&&excludesWounded&&follows&&followedThrough&&visuals};
   });
   const repairRows=['ZTZ100','ZBL'].map(model=>{
    const game=fresh(0),x=1600,z=game.depth/2;
    const tank=model==='ZTZ100';
    let vehicle;
    if(tank)vehicle=game.spawnUnit(0,{kind:'tank',supportRole:'tank',x,z});
    else{game.requestSupport(0,'armor',{x,z});vehicle=game.supports[0];Object.assign(vehicle,{x,z,phase:'roaming'});}
    vehicle.deploymentComplete=true;
    const controlled=game.takeControl(vehicle.id);
    const advance=dt=>{game.state.time+=dt;if(tank)updateTank(game,vehicle,dt,{});else updateTacticalSupport(game,dt,{});};
    const attacker={id:'repair-check',team:1,x:x+1000,z};
    vehicle.hp=vehicle.maxHp*.62;
    game.hit(vehicle,100,{attacker,kind:'bullet'});
    const hp=vehicle.hp;
    advance(2.99);const waited=vehicle.hp===hp&&!vehicle.fieldRepairing;
    advance(.02);const repaired=vehicle.hp>hp&&vehicle.fieldRepairing;
    game.hit(vehicle,100,{attacker,kind:'bullet'});
    const hurt=vehicle.hp;
    advance(2.99);const reset=vehicle.hp===hurt&&!vehicle.fieldRepairing;
    advance(.04);const restarted=vehicle.hp>hurt&&vehicle.fieldRepairing;
    return {model,waited,repaired,reset,restarted,ok:controlled&&waited&&repaired&&reset&&restarted};
   });
   const camo=(()=>{
    const game=fresh(0),x=1700,z=game.depth/2;
    const palette=[0xe0d0a9,0xb0a586,0x434c2d,0xa89b7a];
    const sample=document.createElement('canvas'),ink=sample.getContext('2d',{willReadFrequently:true});
    const photo=panel(game,16,429,1468,350,'步兵、重甲兵与地面载具 · 沙色 / 卡其色 / 橄榄绿');
    const rows=[false,true].map((heavy,i)=>{
     const soldier=game.spawnUnit(0,{x,z,...(heavy?{supportRole:'heavy'}:{})});soldier.anim='walk';soldier.animTime=.4;
     const key=heavy?'Pacific/HeavyBody':'Pacific/Body';
     const frame=photo.frame(key,'walk',.4),src=photo.spriteTexture(key,frame);
     sample.width=frame.w;sample.height=frame.h;ink.drawImage(src.image,src.x,src.y,frame.w,frame.h,0,0,frame.w,frame.h);
     const data=ink.getImageData(0,0,frame.w,frame.h).data,counts=palette.map(()=>0);
     for(let p=0;p<data.length;p+=4){
      if(data[p+3]!==255)continue;
      const color=(data[p]<<16)|(data[p+1]<<8)|data[p+2],index=palette.indexOf(color);
      if(index>=0)counts[index]++;
     }
     focus(photo,soldier,174+236*i,720,1.72);photo.unit(soldier);
     ctx.fillStyle='#e4e9d5';ctx.font='bold 16px sans-serif';ctx.fillText(heavy?'重甲兵':'步兵',153+236*i,751);
     return {heavy,counts,dedicated:src.image===__renderer.assets.pacificAtlas,ok:src.image===__renderer.assets.pacificAtlas&&counts.filter(n=>n>2).length>=2&&counts.reduce((a,b)=>a+b,0)>25};
    });
    const tank=game.spawnUnit(0,{x,z,kind:'tank',supportRole:'tank'});
    game.requestSupport(0,'armor',{x,z});const ifv=game.supports.find(v=>v.kind==='armor');
    Object.assign(ifv,{x,z,deploymentComplete:true,phase:'roaming'});
    focus(photo,tank,782,712,.67);drawFactionTank(photo,tank);
    focus(photo,ifv,1231,712,.75);drawFactionBradley(photo,ifv);
    ctx.fillStyle='#e4e9d5';ctx.font='bold 16px sans-serif';ctx.fillText('ZTZ100',750,751);ctx.fillText('ZBL',1220,751);
    return {rows,ok:rows.every(p=>p.ok)};
   })();
   const air={sorties,ok:sorties.every(p=>p.ok)};
   const repair={delay:PACIFIC_FIELD_REPAIR_DELAY,otherDelay:TANK_RULES.FIELD_REPAIR_DELAY,rows:repairRows,
    ok:PACIFIC_FIELD_REPAIR_DELAY===3&&TANK_RULES.FIELD_REPAIR_DELAY===5&&repairRows.every(p=>p.ok)};
   return {air,repair,camo,image:canvas.toDataURL('image/png'),ok:air.ok&&repair.ok&&camo.ok};
  })().catch(error=>({air:{ok:false},repair:{ok:false},camo:{ok:false},ok:false,error:error.stack}))`);
  const {image:effectImage230,...pacificSupport230}=evidence230;
  if(effectImage230)fs.writeFileSync(path.join(testOutput,'pacific-guided-230.png'),Buffer.from(effectImage230.split(',')[1],'base64'));
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.30 '+JSON.stringify(pacificSupport230)+'\n');
  const tuning231=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {createWz10Support,updateWz10Support,WZ10_RULES}=await import('./wz10-support.js');
   const {drawWz10Rocket}=await import('./aircraft-art.js');
   const {drawIndependentMissileSmoke}=await import('./missile-art.js');
   const {updateMissileSmoke,MISSILE_SMOKE_RULES,WZ10_ROCKET_SMOKE_RULES}=await import('./missile-smoke.js');
   const {PACIFIC_CANNON_SPRITES}=await import('./vehicle-aim.js');
   const {drawFactionBradley}=await import('./faction-support-art.js');
   const canvas=document.createElement('canvas');canvas.width=1320;canvas.height=470;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.fillStyle='#17282d';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle='#eaecd9';ctx.font='bold 26px sans-serif';ctx.fillText('西太平洋阵线 · ZBL 比例与 WZ10 火箭弹',24,42);
   const frame=(game,left,width,label)=>{
    ctx.fillStyle='#2b3d40';ctx.fillRect(left,60,width,389);
    ctx.fillStyle='#e9ebd7';ctx.font='bold 18px sans-serif';ctx.fillText(label,left+17,92);
    return Object.assign(Object.create(__renderer),{game,ctx,pixelStep:1,boxes:[],width:canvas.width,height:canvas.height});
   };
   function scene(team){
    const g=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'Pacific',playerTeam:team,seed:231});
    Object.assign(g,{units:[],supports:[],covers:[],effects:[],events:[],vehicles:[]});g.state.paused=false;g.random=()=>.5;
    g.state.support.points=[1200,1200];return g;
   }
   const shots=[0,1].map(team=>{
    const game=scene(team),sign=team?-1:1,x=game.width/2,z=game.depth/2;
    const support=createWz10Support(game,team,{x,z,width:1350,depth:900},++game.id,'Pacific');
    const enemy=game.spawnUnit(1-team,{x:x+sign*412,z:z+90});enemy.invulnerable=true;
    const advance=until=>{
     while(support.age+1e-8<until){
      const dt=Math.min(1/120,until-support.age);support.age+=dt;game.state.time=support.age;
      updateWz10Support(game,support,dt);updateMissileSmoke(game,dt);
     }
    };
    const launch=support.fireStart+.38*WZ10_RULES.BURST_SECONDS/WZ10_RULES.ROCKETS_PER_BURST;
    advance(launch+.09);
    const rocket=support.projectiles.find(p=>p.kind==='rocket');
    if(!rocket)return {team,ok:false,reason:'first launch'};
    const then={x:rocket.x,z:rocket.z,h:rocket.h,age:rocket.age,targetX:rocket.targetX,targetZ:rocket.targetZ};
    advance(launch+.20);
    const speed=Math.hypot(rocket.x-then.x,rocket.z-then.z,rocket.h-then.h)/(rocket.age-then.age);
    const smoke=game.missileSmoke.filter(p=>p.kind==='wz10Rocket'&&p.sourceId===rocket.id);
    const gap=smoke[1]?.sampleAge-smoke[0]?.sampleAge;
    const width=smoke.map(p=>p.size),opacity=smoke.map(p=>p.baseAlpha);
    const {PUFF_SIZE_MULTIPLIER:scale,OPACITY_MULTIPLIER:alpha}=WZ10_ROCKET_SMOKE_RULES;
    const fine=width.length>=5&&scale<1&&alpha<1&&width.every(n=>n>=10*scale-1e-8&&n<=13*scale+1e-8)&&
     opacity.every(n=>n>=MISSILE_SMOKE_RULES.BASE_ALPHA_MIN*alpha-1e-8&&n<=MISSILE_SMOKE_RULES.BASE_ALPHA_MAX*alpha+1e-8);
    let trail;
    if(team===0){
     const r=frame(game,565,735,'直射火箭弹 · 3600 游戏单位/秒');
     const scale=.78;
     r.project=(px,pz,h=0)=>({x:1130+(px-rocket.x)*scale,y:268+((pz-rocket.z)*.68-(h-rocket.h))*scale,scale});
     trail=drawIndependentMissileSmoke(r,smoke);
     drawWz10Rocket(r,rocket);
    }
    const straight=rocket.aimX===enemy.x&&rocket.aimZ===enemy.z&&rocket.targetX===then.targetX&&rocket.targetZ===then.targetZ;
    return {team,speed,gap,width,opacity,straight,trail,
     ok:Math.abs(speed-3600)<1e-6&&fine&&Math.abs(gap-WZ10_ROCKET_SMOKE_RULES.STEP_SECONDS)<1e-7&&straight&&(team===1||trail.segments>=4)};
   });
   const game=scene(0),x=1800,z=game.depth/2;
   game.requestSupport(0,'armor',{x,z});const ifv=game.supports.find(v=>v.kind==='armor');
   Object.assign(ifv,{x,z,deploymentComplete:true,phase:'roaming'});
   Object.assign(ifv.cannon,{x,z});
   const photo=frame(game,20,525,'ZBL · 模型比例 90%'),scale=1.06;
   photo.project=(px,pz,h=0)=>({x:270+(px-x)*scale,y:334+((pz-z)*.68-h)*scale,scale});
   const rendered=drawFactionBradley(photo,ifv);
   const registration=PACIFIC_CANNON_SPRITES.ZBL.scale;
   const box=rendered.visualBounds;
   const zbl={registration,original:rendered.originalAsset===true,w:box?.w/scale,h:box?.h/scale};
   zbl.ok=zbl.original&&Math.abs(registration-.2349)<1e-9&&Math.abs(zbl.w-1439*.2349)<1e-5&&Math.abs(zbl.h-801*.2349)<1e-5;
   const air={shots,speed:WZ10_RULES.ROCKET_SPEED,sampling:WZ10_ROCKET_SMOKE_RULES.STEP_SECONDS,
    ok:shots.every(row=>row.ok)&&WZ10_RULES.ROCKET_SPEED===3600&&WZ10_RULES.HEAVY_MISSILE_SPEED===2100};
   return {air,zbl,image:canvas.toDataURL('image/png'),ok:air.ok&&zbl.ok};
  })().catch(error=>({air:{ok:false},zbl:{ok:false},ok:false,error:error.stack}))`);
  const {image:tuningImage231,...tuningReport231}=tuning231;
  if(tuningImage231)fs.writeFileSync(path.join(testOutput,'pacific-size-trails-231.png'),Buffer.from(tuningImage231.split(',')[1],'base64'));
  const oldPairs231=pacificFireControl229.zbl.pairs??[];
  const measuredZbl231=oldPairs231.length===2&&oldPairs231.every(row=>row.ok&&row.bounds?.length===2&&
   row.bounds.every(box=>Math.abs(box.w-1439*.2349)<1e-5&&Math.abs(box.h-801*.2349)<1e-5));
  const pacificTuning231={...tuningReport231,zbl:{...tuningReport231.zbl,aimed:measuredZbl231,ok:tuningReport231.zbl.ok&&measuredZbl231},
   ok:tuningReport231.ok&&measuredZbl231};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.31 '+JSON.stringify(pacificTuning231)+'\n');
  const evidence232=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {WZ10_RULES,createWz10Support,updateWz10Support,wz10Muzzle,wz10Pose}=await import('./wz10-support.js');
   const {drawWz10,drawWz10Rocket}=await import('./aircraft-art.js');
   const {drawIndependentMissileSmoke}=await import('./missile-art.js');
   const {updateMissileSmoke,WZ10_HEAVY_MISSILE_SMOKE_RULES}=await import('./missile-smoke.js');
   const {supportAccount}=await import('./tactical-support.js');
   const {BATTLE_RULES,COALITION_INFANTRY_CAP}=await import('./battle-rules.js');
   const {ARMOR_CONFLICT_RULES}=await import('./game-modes.js');
   const {PACIFIC_SUPPORT_RULES}=await import('./pacific-support.js');
   const diagram=document.createElement('canvas');diagram.width=1500;diagram.height=758;
   const ctx=diagram.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.fillStyle='#17282d';ctx.fillRect(0,0,diagram.width,diagram.height);
   ctx.fillStyle='#e9ecda';ctx.font='bold 27px sans-serif';ctx.fillText('西太平洋阵线 · WZ10 原图挂架与火箭弹散布',22,41);
   const panel=(game,left,top,width,height,title)=>{
    ctx.fillStyle='#25383c';ctx.fillRect(left,top,width,height);
    ctx.fillStyle='#e6ebd5';ctx.font='bold 17px sans-serif';ctx.fillText(title,left+14,top+27);
    return Object.assign(Object.create(__renderer),{game,ctx,width:diagram.width,height:diagram.height,pixelStep:1,boxes:[]});
   };
   const project=(r,at,left,top,zoom)=>{r.project=(x,z,h=0)=>({x:left+(x-at.x)*zoom,y:top+((z-at.z)*.68-h+(at.h??0))*zoom,scale:zoom});};
   function gameFor(mode,team){
    const game=new Game({mode,map:1,playerFaction:'Pacific',leftFaction:team===0?'Pacific':'Europe',rightFaction:team===1?'Pacific':'Europe',playerTeam:team,seed:232});
    Object.assign(game,{units:[],supports:[],vehicles:[],events:[],effects:[]});
    game.state.paused=false;game.random=()=>.5;
    return game;
   }
   const sorties=[0,1].map(team=>{
    const game=gameFor('Battle',team);game.covers=[];
    const sign=team?-1:1,x=game.width/2,z=game.depth/2;
    const mission=createWz10Support(game,team,{x,z,width:2100,depth:1000},++game.id,'Pacific');
    const enemy=game.spawnUnit(1-team,{x:x+sign*333,z});enemy.invulnerable=true;
    const plane=mission.planes[0],rockets=[],launches=[],emit=game.emit.bind(game);
    game.emit=(type,data)=>{
     if(type==='shot'&&data?.supportId===mission.id){
      if(data.weapon==='WZ10_Rocket')rockets.push(data);
      if(data.weapon==='WZ10_HeavyMissile'&&data.planeIndex===0)launches.push(data);
     }
     emit(type,data);
    };
    function advance(time){
     while(mission.age+1e-8<time){
      const dt=Math.min(time-mission.age,1/120);
      mission.age+=dt;game.state.time=mission.age;updateWz10Support(game,mission,dt);updateMissileSmoke(game,dt);
     }
    }
    const scratch=document.createElement('canvas'),scrap=scratch.getContext('2d');
    const remaining=[],fires=[],sideSlots=team===0?[1,3]:[0,2];
    let body,smoke;
     advance(mission.fireEnd-.01);
     const target=game.spawnUnit(1-team,{kind:'tank',x:mission.route.lastFireX+sign*950,z:plane.route.lane});
     target.invulnerable=true;
    for(let fired=0;fired<=WZ10_RULES.HEAVY_MISSILES;fired++){
      if(fired){
       const limit=mission.age+.45;
       while(launches.length<fired&&mission.age<limit)advance(mission.age+1/120);
       if(launches.length<fired)return {team,reason:'missing mount launch',fired,ok:false};
       advance(mission.age+.045);
      }
     const section=fired===4?3:fired;
     const left=16+section*371,visible=team===0&&fired!==3;
     const onThisSide=sideSlots.filter(index=>index>=fired).length;
     const tool=visible?panel(game,left,59,354,272,'侧面可见 '+onThisSide+' 枚'):
      Object.assign(Object.create(__renderer),{ctx:scrap,game,pixelStep:1});
     project(tool,plane,left+175,192,.55);
     const drawn=drawWz10(tool,plane);
     const mounted=drawn?.mountedMissiles??[];
     remaining.push(mounted.map(m=>m.mountIndex).sort((a,b)=>a-b));
     if(fired)fires.push(drawn?.heavyMissileFlash?.mountIndex===launches.at(-1)?.mountIndex);
     if(fired===2){
       const first=mission.projectiles.find(p=>p.kind==='heavyMissile'&&p.mountIndex===0&&p.planeIndex===0);
      if(first){
       const particles=game.missileSmoke.filter(p=>p.sourceId===first.id&&p.kind==='wz10HeavyMissile');
       smoke={sizes:particles.map(p=>p.size),steps:particles.length};
       const missilePhoto=team===0?panel(game,806,354,678,382,'重型跟踪导弹 · 挂架原图弹体'):
        Object.assign(Object.create(__renderer),{ctx:scrap,game,pixelStep:1});
       project(missilePhoto,first,1300,528,.86);
       drawIndependentMissileSmoke(missilePhoto,particles);
       body=drawWz10Rocket(missilePhoto,first);
      }
     }
    }
    const mounted=remaining.length===5&&remaining.every((list,n)=>list.join(',')===sideSlots.filter(index=>index>=n).join(','));
    const mounts=launches.length===4&&launches.every((e,i)=>{
     const origin=wz10Muzzle(wz10Pose(mission,e.firedAt),'heavyMissile',i);
     return e.mountIndex===i&&e.rack===(i%2===0?'left':'right')&&Math.hypot(e.x-origin.x,e.z-origin.z,e.h-origin.h)<1e-7&&
       (!i||Math.abs(e.firedAt-launches[i-1].firedAt-16/60)<1e-7);
    });
    const deviations=rockets.map(shot=>Math.hypot(shot.targetX-enemy.x,shot.targetZ-enemy.z));
    const distinct=new Set(rockets.map(shot=>Math.round(shot.targetX)+','+Math.round(shot.targetZ))).size;
    const wide=rockets.length===80&&distinct>=78&&deviations.filter(d=>d>106).length>=44&&Math.max(...deviations)<=200+1e-6&&
     rockets.every(shot=>Math.abs(shot.targetX-mission.x)<=mission.width/2&&Math.abs(shot.targetZ-mission.z)<=mission.depth/2);
    if(team===0){
     panel(game,16,354,769,382,'80 枚直射火箭弹 · 落点分布');
     const sizeX=690,sizeZ=256,left=53,top=429;
     ctx.fillStyle='#1b2b2f';ctx.fillRect(left,top,sizeX,sizeZ);
     ctx.strokeStyle='#c0c6a6';ctx.strokeRect(left,top,sizeX,sizeZ);
     const map=(x,z)=>({x:left+(x-mission.x+mission.width/2)*sizeX/mission.width,y:top+(z-mission.z+mission.depth/2)*sizeZ/mission.depth});
     for(const shot of rockets){const point=map(shot.targetX,shot.targetZ);ctx.fillStyle='#e8ab6a';ctx.fillRect(point.x-2,point.y-2,4,4);}
     const middle=map(enemy.x,enemy.z);ctx.strokeStyle='#9be1dc';ctx.strokeRect(middle.x-7,middle.y-7,14,14);
    }
     const puff=WZ10_HEAVY_MISSILE_SMOKE_RULES.PUFF_SIZE_MULTIPLIER;
     const thin=puff<1.5&&smoke?.steps>=4&&smoke.sizes.every(n=>n>=10*puff&&n<=13*puff+1e-8);
    return {team,mounted,remaining,mounts,fires,wide,rockets:rockets.length,distinct,maximum:Math.max(...deviations),thin,smoke,sourceBody:body?.sourceBody,
     ok:mounted&&mounts&&fires.length===4&&fires.every(Boolean)&&wide&&thin&&body?.sourceBody===true};
   });
   const results=['Battle','ArmorConflict','Monster'].map(mode=>{
    const game=gameFor(mode,0),owner=game.coalition?'Pacific':undefined;
    const cap=game.coalition?COALITION_INFANTRY_CAP:mode==='ArmorConflict'?ARMOR_CONFLICT_RULES.INFANTRY_CAP:BATTLE_RULES.BATTLE_CAP;
    const count=()=>game.coalition?game.coalitionCount(owner):mode==='ArmorConflict'?game.armorConflictInfantryCount(0):
     game.units.filter(u=>u.team===0&&u.kind==='human'&&u.hp>0).length;
    for(let i=0;i<cap;i++)game.spawnUnit(0,{ownerFaction:owner,x:game.width*.23,z:game.depth*.53});
    const initial=count(),account=supportAccount(game,0,owner);
    game.state.support.points[account.slot]=900;
    const request=game.requestSupport(0,'missile',{x:game.width*.18,z:game.depth*.25},owner);
    const transport=game.vehicles.find(v=>v.flankRoute),passengers=[...transport?.cargo??[]];
    if(!transport)return {mode,cap,initial,ok:false,reason:request.reason};
    const riding=passengers.every(u=>u.state==='ride'&&u.faction==='Pacific'&&(!owner||u.ownerFaction===owner));
    for(let i=0;i<1500&&game.vehicles.includes(transport);i++){game.state.time+=1/60;game.updateVehicles(1/60);}
    const complete=passengers.every(u=>u.state==='idle'&&u.hp>0&&!u.invulnerable),final=count();
    return {mode,cap,initial,final,passengers:passengers.length,riding,complete,left:!game.vehicles.includes(transport),
     ok:request.ok&&initial===cap&&request.passengers===10&&passengers.length===10&&riding&&complete&&final===cap+10&&!game.vehicles.includes(transport)};
   });
   const air={sorties,speed:WZ10_RULES.ROCKET_SPEED,ok:WZ10_RULES.ROCKET_SPEED===3600&&sorties.every(s=>s.ok)};
   const transport={rows:results,capacity:PACIFIC_SUPPORT_RULES.TRANSPORT_CAPACITY,ok:PACIFIC_SUPPORT_RULES.TRANSPORT_CAPACITY===10&&results.every(s=>s.ok)};
   return {air,transport,image:diagram.toDataURL('image/png'),ok:air.ok&&transport.ok};
  })().catch(error=>({air:{ok:false},transport:{ok:false},ok:false,error:error.stack}))`);
  const {image:effectImage232,...pacificSupport232}=evidence232;
  if(effectImage232)fs.writeFileSync(path.join(testOutput,'pacific-ordnance-232.png'),Buffer.from(effectImage232.split(',')[1],'base64'));
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.32 '+JSON.stringify(pacificSupport232)+'\n');
  const evidence233=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {SUPPORTS,setAutomaticSupport,supportAccount,updateSupportCommander,updateTacticalSupport}=await import('./tactical-support.js');
   const {allowsTacticalSupport}=await import('./game-modes.js');
   const {WZ10_RULES}=await import('./wz10-support.js');
   const {drawFactionTank}=await import('./faction-support-art.js');
   const canvas=document.createElement('canvas');canvas.width=1380;canvas.height=500;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.fillStyle='#18292e';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle='#e9ecda';ctx.font='bold 26px sans-serif';ctx.fillText('西太平洋阵线 · 双线烟幕掩护撤退',23,42);
   const base={mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'Europe',playerFaction:'Pacific',playerTeam:0,seed:233};
   const rows=['vehicle','infantry','idle'].map((choice,index)=>{
    const selected=choice==='idle'?Object.fromEntries(Object.keys(SUPPORTS).filter(k=>k!=='a10').map(k=>[k,false])):undefined;
    const game=new Game({...base,automaticSupport:selected});
    Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],events:[]});
    const x=game.width*.55,vehicleLane=game.depth*.22,humanLane=game.depth*.75,rear=game.width*.13;
    const infantry=game.spawnUnit(0,{x,z:humanLane}),vehicle=game.spawnUnit(0,{kind:'tank',x,z:vehicleLane});
    const station={x:rear,z:vehicleLane,team:0};
    if(choice!=='idle')Object.assign(infantry,{tacticalState:'retreat',navGoal:{x:rear,z:humanLane},navPath:[{x:rear,z:humanLane}]});
    if(choice==='vehicle')Object.assign(vehicle,{deploymentComplete:true,hp:vehicle.maxHp*.26,repairRoute:{phase:'withdraw',station},navPath:[station]});
    game.spawnUnit(1,{x:x+700,z:game.depth*.48});
    game.state.time=10;game.state.paused=false;game.state.support.points=[500,0];
    updateSupportCommander(game);
    const call=game.events.find(e=>e.type==='supportAutoCall'&&e.team===0),support=game.supports.find(s=>s.kind==='pacific-smoke');
    if(choice==='idle')return {choice,ok:!support&&game.state.support.spent[0]===0};
    const lane=choice==='vehicle'?vehicleLane:humanLane;
    const inRoute=!!support&&support.shells.length===2&&support.shells.every(s=>Math.abs(s.point.z-lane)<1&&s.point.x<x&&s.point.x>rear);
    const ahead=call?.kind==='a10'&&call.reason===(choice==='vehicle'?'retreatArmor':'retreatInfantry');
    if(!support)return {choice,ok:false,reason:call?.reason};
    for(let i=0;i<112;i++){game.state.time+=1/60;updateTacticalSupport(game,1/60);}
    const zones=game.abramsSmokeZones.filter(zone=>zone.sourceId===support.id);
    const left=20+index*681;
    ctx.fillStyle='#293b3f';ctx.fillRect(left,65,655,413);
    ctx.fillStyle='#e8ebd8';ctx.font='bold 19px sans-serif';ctx.fillText(index?'步兵撤退路线':'载具撤退路线优先',left+16,98);
    const photo=Object.assign(Object.create(__renderer),{ctx,game,pixelStep:1,width:canvas.width,height:canvas.height,boxes:[]});
    photo.project=(px,pz,h=0)=>({x:left+456+(px-x)*.43,y:291+((pz-lane)*.68-h)*.43,scale:.43});
    for(const zone of zones)photo.abramsSmoke(zone);
    if(choice==='vehicle')drawFactionTank(photo,vehicle);else photo.unit(infantry);
    ctx.strokeStyle='#b0d9c8';ctx.setLineDash([7,6]);ctx.beginPath();ctx.moveTo(left+467,282);ctx.lineTo(left+125,282);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#b0d9c8';ctx.beginPath();ctx.moveTo(left+124,282);ctx.lineTo(left+138,273);ctx.lineTo(left+138,291);ctx.fill();
    return {choice,cause:call?.reason,inRoute,ahead,centers:zones.map(({x,z})=>({x,z})),ok:inRoute&&ahead&&zones.length===2};
   });
   const automationRows=['Battle','ArmorConflict','Monster'].map(mode=>{
    const game=new Game({...base,mode}),owner=game.coalition?'Pacific':undefined;
    const kinds=Object.keys(SUPPORTS).filter(kind=>allowsTacticalSupport(mode,kind));
    const account=()=>supportAccount(game,0,owner).autoEnabled;
    const defaults=kinds.every(kind=>account()[kind]===true);
    const changed=setAutomaticSupport(game,0,'a10',false,owner),manual=account().a10===false;
    game.restart();
    const persisted=account().a10===false&&kinds.filter(kind=>kind!=='a10').every(kind=>account()[kind]===true);
    return {mode,kinds,defaults,manual,persisted,ok:defaults&&changed&&manual&&persisted};
   });
   const smoke={rows,ok:rows.every(row=>row.ok)};
   const automation={rows:automationRows,ok:automationRows.every(row=>row.ok)};
   return {smoke,automation,spread:WZ10_RULES.ROCKET_SPREAD_RADIUS,image:canvas.toDataURL('image/png'),ok:smoke.ok&&automation.ok};
  })().catch(error=>({smoke:{ok:false},automation:{ok:false},ok:false,error:error.stack}))`);
  const {image:evidenceImage233,...report233}=evidence233;
  if(evidenceImage233)fs.writeFileSync(path.join(testOutput,'pacific-support-233.png'),Buffer.from(evidenceImage233.split(',')[1],'base64'));
  const automation233={...report233.automation,guiDefaults:autoSupportMenu140.defaults,savedInDesktop:autoSupportCall140.stored,
   ok:report233.automation.ok&&autoSupportMenu140.defaults&&autoSupportCall140.stored};
  const air233={...pacificSupport232.air,spread:report233.spread,ok:pacificSupport232.air.ok&&report233.spread===200};
  const pacificSupport233={air:air233,smoke:report233.smoke,automation:automation233,error:report233.error,ok:air233.ok&&report233.smoke.ok&&automation233.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.33 '+JSON.stringify(pacificSupport233)+'\n');
  const pacificFirepower234=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {WZ10_RULES,createWz10Support,updateWz10Support}=await import('./wz10-support.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const freshGame=()=>{
    const game=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'Europe',playerTeam:-1,seed:234});
    Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],events:[]});
    game.state.time=5;game.state.paused=false;game.state.support.points=[900,900];game.random=()=>.5;
    return game;
   };
   const game=freshGame(),x=game.width*.5,z=game.depth*.5;
   const mission=createWz10Support(game,0,{x,z,width:1800,depth:900},++game.id,'Pacific');
   const infantry=game.spawnUnit(1,{x,z});
   infantry.hp=infantry.maxHp=1000;
    for(const plane of mission.planes)plane.cannonSlot=WZ10_RULES.CANNON_ROUNDS;
    mission.planes[1].rocketSlot=WZ10_RULES.ROCKETS;
    mission.age=game.state.time=mission.fireStart+.08;
   updateWz10Support(game,mission,.01);
   const rocket=mission.projectiles.find(projectile=>projectile.kind==='rocket');
   if(!rocket)throw new Error('WZ10 did not launch the straight rocket');
    mission.planes[0].rocketSlot=WZ10_RULES.ROCKETS;
   const impactTestLocation={x:rocket.targetX+WZ10_RULES.ROCKET_RADIUS/2,z:rocket.targetZ};
   Object.assign(infantry,impactTestLocation);
   const tank=game.spawnUnit(1,{kind:'tank',...impactTestLocation});
   const order=game.requestSupport(1,'armor',impactTestLocation);
   if(!order.ok)throw new Error('Could not deploy the rocket armor target');
   const armor=game.supports.find(s=>s.vehicleKind==='bradley');
   Object.assign(armor,impactTestLocation,{deploymentComplete:true,phase:'roaming'});
   const health=[infantry,tank,armor].map(unit=>unit.hp);
   mission.age=game.state.time=rocket.bornAt+rocket.flightSeconds+.02;
   updateWz10Support(game,mission,.02);
   const damage=[infantry,tank,armor].map((unit,i)=>health[i]-unit.hp);
   const rockets={spread:WZ10_RULES.ROCKET_SPREAD_RADIUS,damage,ok:mission.impacts===1&&WZ10_RULES.ROCKET_SPREAD_RADIUS===200&&
    damage.every((value,i)=>Math.abs(value-[252,378,491.4][i])<1e-7)};
   const duel=freshGame(),at={x:1300,z:duel.depth*.5};
   if(!duel.requestSupport(0,'armor',at).ok)throw new Error('Could not deploy the ZBL');
   const zbl=duel.supports.find(s=>s.vehicleKind==='bradley');
   Object.assign(zbl,at,{deploymentComplete:true,phase:'roaming',roamPlan:{order:zbl.order,path:[],replanAt:Infinity}});
   const nearArmor=duel.spawnUnit(1,{kind:'tank',x:at.x+620,z:at.z});
   const farInfantry=duel.spawnUnit(1,{x:at.x+930,z:at.z});
   function tick(dt){
    duel.state.time+=dt;
    updateTacticalSupport(duel,dt);
   }
   for(let i=0;i<12;i++)tick(1/60);
   const infantryFirst=zbl.cannonTargetId===farInfantry.id&&zbl.cannonShots===1;
   const interval=zbl.cannon.shotInterval;
   farInfantry.state='wounded';
   tick(1/60);
   const armorFallback=zbl.cannonTargetId===nearArmor.id;
   const zblResult={interval,infantryFirst,armorFallback,ok:infantryFirst&&armorFallback&&Math.abs(interval-1/1.125)<1e-8};
   return {rockets,zbl:zblResult,ok:rockets.ok&&zblResult.ok};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.34 '+JSON.stringify(pacificFirepower234)+'\n');
  const balance235=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {createAirstrike,aircraftPose}=await import('./air-support.js');
   const {createIncendiarySupport,createRafaleSupport}=await import('./incendiary-support.js');
   const {WZ10_RULES,createWz10Support}=await import('./wz10-support.js');
   const {armorSupportCount,armorSupportLimit,deployPendingSupport,supportAccount,tankSupportCount,tankSupportLimit}=await import('./tactical-support.js');
   const world=new Game({mode:'Battle',leftFaction:'US',rightFaction:'Russia',seed:235});
   const x=world.width/2,z=world.depth/2,point={x,z};
   const approx=(a,b)=>Math.abs(a-b)<1e-7;
   const strikePoint={...point,areas:[{x:x-670,z:z-200},point,{x:x+650,z:z+230}]};
   const levelFlight=[
    createIncendiarySupport(0,strikePoint,2351,world),
    createIncendiarySupport(1,strikePoint,2352,world),
    createRafaleSupport(0,point,2353,world),
   ].map(strike=>({name:strike.planes[0].aircraft,altitudes:strike.planes.map(p=>p.h),speeds:strike.planes.map(p=>Math.abs(p.exitX-p.entryX)/(p.exitAt-p.entryAt))}));
   const typhoon=createAirstrike(world,0,point,2354,'eu');
   const crossing=typhoon.planes.map(plane=>aircraftPose(typhoon,plane.index).exitAt-plane.entryAt);
   const helicopter=[0,1].flatMap(team=>[.15,.65].map(fraction=>{
    const mission=createWz10Support(world,team,{x:world.width*fraction,z,width:1300,depth:900},2355,'Pacific');
    const {route,fireStart,fireEnd,departureAt,exitAt}=mission;
     const approachTimeRatio=fireStart/Math.max(1.953125,Math.abs(route.firstFireX-route.entryX)/1184);
     const exitTimeRatio=(exitAt-departureAt)/Math.max(2.1875,Math.abs(route.exitX-route.lastFireX)/1184);
    return {team,fraction,approachTimeRatio,exitTimeRatio,ok:approx(approachTimeRatio,1.25)&&approx(exitTimeRatio,1.25)&&approx(fireEnd-fireStart,10)};
   }));
   const flight={levelFlight,crossing,helicopter,approachSpeed:WZ10_RULES.APPROACH_SPEED,ok:levelFlight.map(row=>row.name).join(',')==='F-4E,Su-34,Rafale'&&
    levelFlight.every(row=>row.speeds.every(speed=>approx(speed,1796.875))&&row.altitudes.every((altitude,i)=>altitude===425+i*24))&&
    crossing.every(seconds=>approx(seconds,3.52))&&helicopter.every(row=>row.ok)};
   const survival=new Game({mode:'Monster',playerTeam:0,playerFaction:'Russia',coalitionLanes:['US','Russia','Europe'],seed:2351});
   survival.state.time=10;
   const capsPoint={x:2000,z:survival.depth/2};
   const call=(faction,kind)=>{
    const account=supportAccount(survival,0,faction);
    survival.state.support.points[account.slot]=9000;
    account.readyAt[kind]=0;
    return survival.requestSupport(0,kind,capsPoint,faction);
   };
   const capsRows=survival.coalitionFactions.map(faction=>{
    const tank=call(faction,'tank').ok;
    const tankPending=!call(faction,'tank').ok&&tankSupportCount(survival,0,faction)===1&&supportAccount(survival,0,faction).pending.length===1;
    const armor=call(faction,'armor').ok&&call(faction,'armor').ok;
    const armorFull=!call(faction,'armor').ok&&armorSupportCount(survival,0,faction)===2;
    return {faction,tank,tankPending,armor,armorFull,ok:tank&&tankPending&&armor&&armorFull};
   });
   survival.state.time=20;deployPendingSupport(survival);
   const full=capsRows.every(({faction})=>!call(faction,'tank').ok);
   const tank=survival.units.find(u=>u.kind==='tank'&&u.ownerFaction==='Russia');
   const armor=survival.supports.find(s=>s.kind==='armor'&&s.ownerFaction==='Russia');
   survival.killUnit(tank,{team:1});survival.killUnit(armor,{team:1});
   const freed=call('Russia','tank').ok&&call('Russia','armor').ok;
   const limits=[tankSupportLimit(survival),armorSupportLimit(survival)];
   return {flight,caps:{rows:capsRows,full,freed,limits,ok:capsRows.length===3&&capsRows.every(row=>row.ok)&&full&&freed&&limits.join(',')==='1,2'}};
  })().catch(error=>({flight:{ok:false},caps:{ok:false},error:error.stack}))`);
  const payload235={rocket:pacificFirepower234.rockets,thermobaric:thermobaric169.afterWave[2],rafaleRadius:battlefieldFeedback160.rafale.radius,
   ok:pacificFirepower234.rockets.ok&&thermobaric169.ok&&thermobaric169.afterWave[2]===1320&&battlefieldFeedback160.rafale.ok&&battlefieldFeedback160.rafale.radius===285};
  const capCards235=/0\s*\/\s*1/.test(coalitionCards174.tankStatus??'')&&/0\s*\/\s*2/.test(coalitionCards174.armorStatus??'');
  const airAndMonster235={flight:balance235.flight,payload:payload235,caps:{...balance235.caps,cards:capCards235,ok:balance235.caps.ok&&capCards235},
   error:balance235.error,ok:balance235.flight.ok&&payload235.ok&&balance235.caps.ok&&capCards235};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.35 '+JSON.stringify(airAndMonster235)+'\n');
  const flight236={rows:balance235.flight.helicopter,speed:balance235.flight.approachSpeed,
   ok:Math.abs(balance235.flight.approachSpeed-947.2)<1e-7&&balance235.flight.helicopter?.length===4&&balance235.flight.helicopter.every(row=>row.ok)};
  const canister236={...canister228,ok:canister228.ok&&canister228.hitCount===2&&canister228.terminated};
  const pacificBalance236={flight:flight236,canister:canister236,ok:flight236.ok&&canister236.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.36 '+JSON.stringify(pacificBalance236)+'\n');
  const measuredMotion237=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {updateTank}=await import('./tank-support.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const {tankSizeFactor,PACIFIC_CANNON_SPRITES}=await import('./vehicle-aim.js');
   const {VEHICLE_MOTION}=await import('./vehicle-motion.js');
   const dt=1/60;
   function scene(){
    const game=new Game({mode:'Battle',map:1,leftFaction:'US',rightFaction:'Europe',playerTeam:0,seed:237});
    Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[]});
    game.state.time=10;game.state.paused=false;game.state.support.points[0]=1500;
    return game;
   }
   const armorRows=['tank','ifv'].map(kind=>{
    const game=scene(),at={x:game.width*.32,z:game.depth*.32};
    const tank=kind==='tank';
    if(!tank&&!game.requestSupport(0,'armor',at).ok)throw new Error('IFV deployment failed');
    const unit=tank?game.spawnUnit(0,{kind:'tank',...at,targetX:at.x,targetZ:at.z}):game.supports[0];
    Object.assign(unit,at,{deploymentComplete:true,...(tank?{}:{phase:'roaming'})});
    if(!game.takeControl(unit.id))throw new Error('Vehicle control failed');
    function step(input){
     const x=unit.x,z=unit.z;
     game.state.time+=dt;
     if(tank)updateTank(game,unit,dt,input);
     else updateTacticalSupport(game,dt,input);
     return {x:unit.x-x,z:unit.z-z};
    }
    const starts=[step({moveX:1}).x,step({moveX:1}).x,step({moveX:1}).x];
    for(let i=0;i<70;i++)step({moveX:1});
    const cruising=step({moveX:1}).x,turn=step({moveZ:1});
    let turnFrames=null,stopFrames=null,reverseFrames=null;
    for(let i=0;i<110;i++){
     const delta=step({moveZ:1});
     if(turnFrames===null&&Math.abs(delta.x)<1e-7)turnFrames=i+2;
    }
    const straight=step({moveZ:1}),braking=step({});
    for(let i=0;i<90;i++){
     step({});
     if(stopFrames===null&&Math.abs(unit.driveVelocityZ??0)<1e-7)stopFrames=i+2;
    }
    const stopped=step({}),atRest=!unit.moving;
    for(let i=0;i<70;i++)step({moveX:1});
    const firstReverse=step({moveX:-1}).x;
    for(let i=0;i<110;i++){
     step({moveX:-1});
     if(unit.driveVelocityX<0){reverseFrames=i+2;break;}
    }
    return {kind,starts,cruising,turn,straight,braking,stopped,turnFrames,stopFrames,reverseFrames,firstReverse,
     fraction:starts[0]/cruising,ok:starts[0]>0&&starts[2]>starts[1]&&starts[1]>starts[0]&&cruising>starts[2]&&
      turn.x>0&&turn.z>0&&Math.abs(straight.x)<1e-6&&straight.z>0&&braking.z>0&&braking.z<straight.z&&
      Math.hypot(stopped.x,stopped.z)<1e-7&&atRest};
   });
   const convoy=scene(),truck=convoy.dispatchVehicle(0,1),origin=truck.x;
   convoy.updateVehicles(dt);
   const first=truck.x-origin;
   for(let i=0;i<700&&truck.state==='arriving';i++)convoy.updateVehicles(dt);
   const parked=truck.state==='unloading'&&truck.x===truck.targetX&&truck.routeSpeed===0;
   for(let i=0;i<700&&convoy.vehicles.includes(truck);i++)convoy.updateVehicles(dt);
   const truckResult={first,parked,returned:!convoy.vehicles.includes(truck),brakingSeconds:VEHICLE_MOTION.truck.brakingSeconds,
    ok:first>0&&first<220*dt&&parked&&!convoy.vehicles.includes(truck)};
   const motion={armorRows,truck:truckResult,ok:armorRows.every(row=>row.ok)&&armorRows[0].fraction<armorRows[1].fraction&&truckResult.ok};
   return {motion,size:{pacificBoreScale:PACIFIC_CANNON_SPRITES.ZTZ100.scale,pacificArtScale:tankSizeFactor('wp')}};
  })().catch(error=>({motion:{ok:false},size:{},error:error.stack}))`);
  const tankSizes237=vehicleCondition157.samples.filter(row=>['Abrams','T-90M','Leopard 2'].includes(row.model)&&row.stage==='healthy');
  const size237={...measuredMotion237.size,tanks:tankSizes237.map(({model,visualScale})=>({model,visualScale})),
   ok:tankSizes237.length===3&&tankSizes237.every(row=>Math.abs(row.visualScale-1.1571)<1e-8)&&
    measuredMotion237.size.pacificBoreScale===.29&&measuredMotion237.size.pacificArtScale===1.102};
  const roof237=pacificFirepower225.tank?.mounts?.find(mount=>mount.weapon==='AbramsRemote');
  const straightRoof237={...roof237,ok:roof237?.actualOrigin&&roof237.lineError!==null&&roof237.lineError<1e-6};
  const vehicleMotion237={motion:measuredMotion237.motion,size:size237,roof:straightRoof237,error:measuredMotion237.error,
   ok:measuredMotion237.motion.ok&&size237.ok&&straightRoof237.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.37 '+JSON.stringify(vehicleMotion237)+'\n');
  const [tank238,ifv238]=measuredMotion237.motion.armorRows??[];
  const oldBrakes238=[.78,.48],oldTurns238=[1.04,.66];
  const motion238={rows:[tank238,ifv238],truckBrakeSeconds:measuredMotion237.motion.truck?.brakingSeconds,
   ok:measuredMotion237.motion.ok&&[tank238,ifv238].every((row,i)=>row?.turnFrames>0&&row.turnFrames<Math.SQRT2*oldTurns238[i]*60*.95&&
    row.stopFrames>0&&row.stopFrames<oldBrakes238[i]*60*.95&&row.reverseFrames>0&&row.reverseFrames<oldTurns238[i]*60*.8&&
    row.firstReverse>0&&row.firstReverse<row.cruising)&&['turnFrames','stopFrames','reverseFrames'].every(key=>tank238[key]>ifv238[key])&&
    measuredMotion237.motion.truck.brakingSeconds<.58};
  const horde238={opening:monsterGrowth220.opening,firstWave:hordeBalance219.first?.nextWaveSize,peakCap:hordeBalance219.last?.activeCap,
   restarted:monsterGrowth220.reset,ok:monsterGrowth220.ok&&hordeBalance219.ok&&monsterGrowth220.opening===60};
  const handlingAndHorde238={motion:motion238,horde:horde238,ok:motion238.ok&&horde238.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.38 '+JSON.stringify(handlingAndHorde238)+'\n');
  const wzPayload239=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {WZ10_RULES,createWz10Support,updateWz10Support}=await import('./wz10-support.js');
   const rules=WZ10_RULES;
   const hits=[['human',240],['monster',240],['tank',160]].map(([kind,expected])=>{
    const game=new Game({mode:'Battle',map:1,leftFaction:'Pacific',rightFaction:'Europe',seed:239});
    Object.assign(game,{units:[],supports:[],covers:[],vehicles:[],events:[]});
    game.state.paused=false;
    const x=game.width/2,z=game.depth/2;
    const target=game.spawnUnit(1,{kind,x,z});
    target.hp=target.maxHp=10000;
    const mission=createWz10Support(game,0,{x,z,width:1700,depth:900},++game.id,'Pacific');
     for(const plane of mission.planes)plane.rocketSlot=rules.ROCKETS;
     mission.planes[1].cannonSlot=rules.CANNON_ROUNDS;
    mission.age=game.state.time=mission.fireStart+.005;
    updateWz10Support(game,mission,.005);
    const projectile=mission.projectiles.find(shot=>shot.kind==='cannon');
    if(!projectile)return {kind,ok:false};
     mission.planes[0].cannonSlot=rules.CANNON_ROUNDS;
    Object.assign(target,{x:projectile.targetX,z:projectile.targetZ});
    const amounts=[],hit=game.hit.bind(game);
    game.hit=(unit,amount,details)=>{
     if(unit===target)amounts.push(amount);
     return hit(unit,amount,details);
    };
    mission.age=game.state.time=projectile.bornAt+projectile.flightSeconds+.005;
    updateWz10Support(game,mission,.02);
    return {kind,amounts,loss:10000-target.hp,ok:mission.impacts===1&&amounts.length===1&&amounts[0]===expected&&target.hp<10000};
   });
   return {hits,spread:rules.CANNON_SPREAD_RADIANS,maxOffset:rules.CANNON_SPREAD_CAP,
    ok:hits.every(row=>row.ok)&&rules.CANNON_SPREAD_RADIANS===.0611&&rules.CANNON_SPREAD_CAP===119.6};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const dispersions239=pacificFirepower225.air?.rows?.map(row=>row.cannonScatter)??[];
  const wzCannon239={...wzPayload239,dispersions:dispersions239,ok:wzPayload239.ok&&dispersions239.length===2&&
   dispersions239.every(row=>row?.outsideOldCap>0&&row.max<=119.6+1e-7)};
  const bmptDamage239=bmptOverhaul153.cases?.map(row=>row.damage)??[];
  const cannons239={wz:wzCannon239,bmpt:bmptDamage239,ok:wzCannon239.ok&&bmptOverhaul153.ok&&bmptDamage239.join(',')==='54,54'};
  const motion239={tankFrames:tank238?.reverseFrames,ifvFrames:ifv238?.reverseFrames,
   ok:motion238.ok&&tank238.reverseFrames===25&&ifv238.reverseFrames===16};
  const reversalAndCannons239={motion:motion239,cannons:cannons239,ok:motion239.ok&&cannons239.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.39 '+JSON.stringify(reversalAndCannons239)+'\n');
  const quarantineEvidence240=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {Renderer}=await import('./renderer.js');
   const {segmentClear}=await import('./terrain-navigation.js');
   const game=new Game({mode:'Monster',playerTeam:0,seed:240});
   const walls=game.covers.filter(cover=>cover.terrainSolid);
   const sites=[
    {side:'north',id:'terrain-quarantine-north-building',camera:{x:4000,z:500},z:455,from:3150,to:4020,gate:{x:4420,z:215}},
    {side:'south',id:'terrain-quarantine-scrap-stacks',camera:{x:3430,z:3750},z:3760,from:2690,to:3340,gate:{x:3860,z:3985}},
   ];
   game.units=[];game.vehicles=[];game.effects=[];game.state.paused=true;
   const canvas=document.createElement('canvas'),preview=document.createElement('canvas');
   const view=new Renderer(canvas,game,__renderer.assets);
   await view.ready;
   Object.assign(view,{width:700,height:510,pixelStep:1});
   Object.assign(view.camera,{zoom:1.16,follow:false,followPlayer:false});
   canvas.width=view.width;canvas.height=view.height;
   preview.width=1428;preview.height=560;
   const ctx=preview.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#15272b';ctx.fillRect(0,0,1428,560);
   ctx.fillStyle='#e9ecda';ctx.font='bold 22px sans-serif';
   const rows=sites.map((site,i)=>{
    Object.assign(view.camera,site.camera);
    view.draw(0);
    const left=9+i*710;
    ctx.fillText(i?'南侧出怪口':'北侧出怪口',left+8,30);
    ctx.drawImage(canvas,left,41);
    const absent=!walls.some(wall=>wall.id===site.id)&&!view.scenery.some(prop=>prop.anchorTerrainId===site.id);
    const clear=segmentClear({x:site.from,z:site.z},{x:site.to,z:site.z},walls,62);
    const gate=game.map.hordeEntries.some(g=>g.side===site.side&&g.x===site.gate.x&&g.z===site.gate.z);
    return {side:site.side,removed:site.id,absent,clear,gate,ok:absent&&clear&&gate};
   });
   const gates=game.map.hordeEntries.length;
   return {rows,gates,ok:rows.every(row=>row.ok)&&gates===7,image:preview.toDataURL('image/png')};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const {image:quarantineImage240,...quarantineOpenings240}=quarantineEvidence240;
  if(quarantineImage240)fs.writeFileSync(path.join(testOutput,'quarantine-open-approaches.png'),Buffer.from(quarantineImage240.split(',')[1],'base64'));
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.40 '+JSON.stringify(quarantineOpenings240)+'\n');
  const tankSupportCards241=await window.webContents.executeJavaScript(`(async()=>{
   const $=selector=>document.querySelector(selector);
   const form=$('#config-form'),settings=form.closest('dialog'),menu=$('#support-menu');
   const headings=['常驻被动技能：','生命值＞60%时：','生命值＜30%时：'];
   const models={US:'艾布拉姆斯',Russia:'T-90M',Europe:'豹 2',Pacific:'飞驰轻坦'};
   const rows=[];
   for(const [faction,model] of Object.entries(models)){
    if(menu.open)$('#close-support').click();
    if($('#pause-menu').open)$('#pause').onclick();
    if(!settings.open)$('#setup').click();
    form.elements.mode.value='Battle';
    form.elements.leftFaction.value=faction;
    form.elements.rightFaction.value=faction==='US'?'Europe':'US';
    form.elements.playerTeam.value='0';
    form.requestSubmit();
    if(!$('#support-open').onclick()||!menu.open)throw new Error('Could not open the support menu for '+faction);
    const tank=menu.querySelector('.support-card[data-kind="tank"]');
    const armor=menu.querySelector('.support-card[data-kind="armor"]');
    const details=tank.querySelector('.support-card-details'),closedByDefault=!details.open;
    details.open=true;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const groups=[...tank.querySelectorAll('.support-tank-passives > .support-passive-group')].map(group=>{
     const heading=group.querySelector('.support-passive-condition')?.textContent.trim();
     const skills=[...group.querySelectorAll('.support-passive-skills > li')].map(row=>{
      const label=row.querySelector('.support-passive-skill')?.textContent.trim()??'';
      const effect=row.textContent.trim().slice(label.length).trim();
      return {label,effect,ok:label.length>1&&label.endsWith('：')&&effect.length>0};
     });
     return {heading,skills,shown:group.checkVisibility(),fits:group.scrollWidth<=group.clientWidth+1};
    });
    const skillNames=groups.flatMap(group=>group.skills.map(skill=>skill.label));
    const headingsMatch=groups.map(group=>group.heading).join('|')===headings.join('|');
    const armorUngrouped=!!armor.querySelector('.support-passive')&&!armor.querySelector('.support-tank-passives');
    const facts=tank.querySelector('.support-card-facts')?.textContent??'';
    const title=tank.querySelector('h3').textContent;
    const ok=title.includes(model)&&closedByDefault&&headingsMatch&&armorUngrouped&&facts.includes(faction==='Pacific'?'4250':'5000')&&
     groups.every(group=>group.shown&&group.fits&&group.skills.length>0&&group.skills.every(skill=>skill.ok))&&
     new Set(skillNames).size===skillNames.length;
    rows.push({faction,title,groups,closedByDefault,armorUngrouped,ok});
   }
   const snapshot=menu.querySelector('.support-tank-passives');
   snapshot?.scrollIntoView({block:'center'});
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   return {rows,ok:rows.length===4&&rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  if(tankSupportCards241.ok)fs.writeFileSync(path.join(testOutput,'tank-support-card-241.png'),(await window.webContents.capturePage()).toPNG());
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.41 '+JSON.stringify(tankSupportCards241)+'\n');
  const groundCapture242=await window.webContents.executeJavaScript(`(async()=>{
   const {drawFactionTank,drawFactionBradley}=await import('./faction-support-art.js');
   const {slewVehicleAim}=await import('./vehicle-aim.js');
   const {projectileProjection}=await import('./vehicle-art.js');
   const canvas=document.createElement('canvas');canvas.width=1460;canvas.height=880;
   const ctx=canvas.getContext('2d'),r=__renderer,{referenceGroundSources}=r.assets;
   const photo=Object.assign(Object.create(r),{ctx,outlinedUnitArt:null,groundVehicleShadow:null});
   ctx.fillStyle='#263b3f';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.font='bold 20px sans-serif';ctx.textAlign='center';
   const scenarios=[['Russia','T-90M',true],['Russia','BMPT',false],['US','Abrams',true],['US','Bradley',false],['Europe','Leopard 2',true],['Europe','CV90',false]];
   const rows=scenarios.map(([faction,model,tank],index)=>{
    const game=new __game.constructor({mode:'Battle',leftFaction:faction,rightFaction:'US',playerTeam:-1,seed:24200+index});
    Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[]});game.random=()=>.5;
    const x=game.width/2,z=game.depth/2;
    game.state.support.points[0]=1000;
    if(!tank&&!game.requestSupport(0,'armor',{x,z}).ok)return {model,ok:false,reason:'support'};
    const v=tank?game.spawnUnit(0,{kind:'tank',x,z}):game.supports[0];
    Object.assign(v,{x,z,trackDistance:0});
    const portraits=[],animator=tank?drawFactionTank:drawFactionBradley;
    for(const [facing,pitch] of [[1,-1],[-1,1]]){
     const target={x:x+facing*550,z:z+pitch*1400};
     v.direction=facing;v.facing=facing;v.aimX=target.x;v.aimZ=target.z;
     const mount=v.cannon;
     Object.assign(mount,{x,z,cooldown:0,zeroSpread:true});
     const axis=slewVehicleAim(mount,target,1);
     if(tank){
      Object.assign(v.coax,{x,z});slewVehicleAim(v.coax,target,1,axis);
     }
     const px=(index%2)*730+(facing===1?187:550),py=240+Math.floor(index/2)*290,scale=.66;
     photo.game=game;photo.project=(wx,wz,h=0)=>({x:px+(wx-x)*scale,y:py+((wz-z)*.68-h)*scale,scale});
     const art=animator(photo,v);
     const fired=game.fire(mount,axis),b=game.bullets.at(-1);
     if(!fired||!b?.tankBore){portraits.push({facing,ok:false});continue;}
     const muzzle=art.visibleCannonTip,from={x:b.originX,z:b.originZ,h:b.startH};
     const project=projectileProjection(photo,b),start=project(from);
     const edge=project({...from,x:from.x+b.dx*30,z:from.z+b.dz*30});
     const error=Math.hypot(start.x-muzzle.x,start.y-muzzle.y);
     const off=Math.abs((edge.y-start.y)*Math.cos(muzzle.angle)-(edge.x-start.x)*Math.sin(muzzle.angle));
     portraits.push({facing,pitch:art.cannon.elevationDegrees,error,off,
      ok:art.originalAsset&&art.referenceModel===model&&art.cannon.facing===facing&&b.tankBore.referenceVehicle===model&&error<1e-6&&off<1e-6});
     ctx.fillStyle='#cfdbd8';ctx.fillText(model,px,py+32);
    }
    const image=referenceGroundSources[model];
    return {model,portraits,source:[image?.naturalWidth,image?.naturalHeight],ok:!!image?.naturalWidth&&portraits.length===2&&portraits.every(p=>p.ok)};
   });
   return {rows,sourceCount:Object.keys(referenceGroundSources).length,image:canvas.toDataURL('image/png'),ok:rows.length===6&&rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`,true);
  const {image:spriteImage242,...groundSprites242}=groundCapture242;
  if(spriteImage242)fs.writeFileSync(path.join(testOutput,'ground-sprites-242.png'),Buffer.from(spriteImage242.split(',')[1],'base64'));
  const woundedRetreat246=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const factions=['US','Russia','Europe','Pacific'];
   const cases=factions.flatMap(faction=>[0,1].map(team=>({mode:'Battle',team,faction})))
    .concat(['US','Russia','Pacific'].map(faction=>({mode:'Monster',team:0,faction})));
   const rows=cases.map(({mode,team,faction})=>{
    const game=new Game({mode,map:1,leftFaction:faction,rightFaction:faction,playerTeam:0,playerFaction:'US',coalitionLanes:['US','Russia','Pacific'],seed:246});
    game.units=[];game.covers=game.covers.filter(cover=>cover.type==='pk');
    const z=game.depth/2,x=game.width/2,unit=game.spawnUnit(team,{x,z,faction,ownerFaction:faction});
    const wentDown=game.downUnit(unit);
    game.updateAI(unit,.2);
    const traveled=unit.x-x,towardRear=team===0?traveled<0:traveled>0;
    const rescuer=game.spawnUnit(team,{x:unit.x,z:unit.z,faction,ownerFaction:faction});
    const began=game.beginHeal(rescuer,unit),at={x:unit.x,z:unit.z};
    game.updateAI(unit,.2);
    const waitsForRescue=began&&unit.x===at.x&&unit.z===at.z;
    rescuer.action=null;unit.x=team===0?100:game.width-100;
    const rear={x:unit.x,z:unit.z};game.updateAI(unit,.2);
    const staysRear=unit.x===rear.x&&unit.z===rear.z;
    return {mode,team,faction,traveled,waitsForRescue,staysRear,
     ok:wentDown&&unit.state==='wounded'&&towardRear&&waitsForRescue&&staysRear};
   });
   return {rows,ok:rows.length===11&&rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.46 '+JSON.stringify(woundedRetreat246)+'\n');
  const deployedSpacing247=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {resetTankRally,updateTank}=await import('./tank-support.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const rows=['US','Russia','Europe','Pacific'].map(faction=>{
    const game=new Game({mode:'ArmorConflict',leftFaction:faction,rightFaction:'US',playerTeam:0,seed:247});
    Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[]});
    game.state.paused=false;game.state.time=8;game.state.support.points[0]=1000;
    const at={x:game.width*.32,z:game.depth*.5};
    const tanks=Array.from({length:2},()=>game.spawnUnit(0,{kind:'tank',...at}));
    for(const tank of tanks)resetTankRally(game,tank);
    if(!game.requestSupport(0,'armor',at).ok)return {faction,ok:false,reason:'support'};
    const vehicles=game.supports.filter(unit=>unit.kind==='armor');
    for(const unit of vehicles)Object.assign(unit,at,{deploymentComplete:true,phase:'roaming',entryVolleyRemaining:0});
    game.spawnUnit(1,{kind:'tank',x:at.x+2000,z:at.z});
    const dt=1/60;
    for(let i=0;i<600;i++){
     game.state.time+=dt;
     for(const tank of tanks)updateTank(game,tank,dt);
     updateTacticalSupport(game,dt);game.bullets=[];
    }
    const all=[...tanks,...vehicles],depths=all.map(unit=>unit.z);
    const span=Math.max(...depths)-Math.min(...depths);
    const minimum=Math.min(...all.flatMap((unit,i)=>all.slice(i+1).map(other=>Math.hypot(unit.x-other.x,unit.z-other.z))));
    return {faction,span,minimum,ok:all.length===4&&span>350&&minimum>95};
   });
   return {rows,ok:rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'vehicle-spacing '+JSON.stringify(deployedSpacing247)+'\n');
  const aimTrajectory248=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTank}=await import('./tank-support.js');
   const {updateTacticalSupport}=await import('./tactical-support.js'),{slewVehicleAim}=await import('./vehicle-aim.js');
   const {bulletHeightAt}=await import('./ballistics.js'),{projectileProjection}=await import('./vehicle-art.js');
   const field=faction=>{
    const g=new Game({mode:'Battle',leftFaction:faction,rightFaction:'US',playerTeam:0,seed:2480});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],bullets:[],effects:[],events:[]});
    g.state.paused=false;g.state.time=10;g.random=()=>.5;g.state.support.points[0]=2000;
    const r=new __renderer.constructor(document.createElement('canvas'),g,__renderer.assets);
    Object.assign(r,{width:1280,height:720,scale:.81,assets:__renderer.assets});
    Object.assign(r.camera,{x:1880,z:700,zoom:1,follow:false,followPlayer:false});
    return {g,r,at:{x:1730,z:730}};
   };
   const spawn=(g,at,armor)=>{
    if(!armor)return g.spawnUnit(0,{kind:'tank',...at,deploymentComplete:true});
    if(!g.requestSupport(0,'armor',at).ok)throw new Error('No BMPT from support');
    const v=g.supports.find(u=>u.kind==='armor');
    Object.assign(v,at,{phase:'roaming',deploymentComplete:true,entryVolleyRemaining:0});
    for(const actor of v.autocannons)Object.assign(actor,{x:v.x,z:v.z+(actor.zOffset??0)});
    return v;
   };
   const signedDistance=(p,a,b)=>{
    const x=b.x-a.x,y=b.y-a.y;
    return (x*(p.y-a.y)-y*(p.x-a.x))/Math.hypot(x,y);
   };
   const segment=(p,a,b)=>{
    const x=b.x-a.x,y=b.y-a.y;
    return ((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y);
   };
   const paint=(r,v,armor)=>{
    if(r.assets?.frames){if(armor)r.armoredVehicle(v);else r.abramsTank(v);}
   };
   const guides=[],traces=[];
   for(const [label,faction,armor] of [['Abrams','US',false],['Leopard 2','Europe',false],['T-90M','Russia',false],['ZTZ100','Pacific',false],['BMPT','Russia',true]]){
    for(const facing of [-1,1]){
     const {g,r,at}=field(faction),v=spawn(g,at,armor);
     v.deploymentComplete=true;g.control(v);
     const advance=aim=>armor?updateTacticalSupport(g,1/60,{aim}):updateTank(g,v,1/60,{aim});
     const guideAt=point=>{
      r.pointer=point;
      for(let i=0;i<42;i++)advance(r.aimWorldAt(point.x,point.y));
      paint(r,v,armor);
      const result=r.aimIndicator(),lines=result?.lines??[];
      const measured=lines.map(({screenFrom:a,screenTo:b})=>a&&b?{error:Math.abs(signedDistance(point,a,b)),along:segment(point,a,b)}:{error:Infinity,along:Infinity});
      return {pointerFree:result?.x===point.x&&result?.y===point.y,limited:v.cannon.aimLimited,aligned:v.cannon.aimAligned,measured};
     };
     const height=(armor?r.vehicleGunPose(v):r.abramsGunPose(v)).worldMuzzle.h;
     const reachable=[{x:at.x+facing*390,z:at.z-35},{x:at.x+facing*600,z:at.z+63}]
      .map(p=>guideAt(r.project(p.x,p.z,height)));
     const constrained=guideAt(r.project(at.x+facing*165,at.z-420,height));
     guides.push({label,facing,reachable,constrained,ok:reachable.every(row=>row.pointerFree&&row.aligned&&!row.limited&&
      row.measured.length===(armor?1:2)&&row.measured.every(({error,along})=>error<1&&along>0&&along<1))&&
      constrained.pointerFree&&constrained.limited&&constrained.measured.some(({error})=>error>5)});

     for(const distance of [armor?305:155,armor?425:250,armor?850:720]){
      const {g,r,at}=field(faction),v=spawn(g,at,armor);
      const target=g.spawnUnit(1,{x:at.x+facing*distance,z:at.z-45});
      target.hp=target.maxHp=10000;
      const actor=armor?v.cannon:v.remote,aim=slewVehicleAim(actor,target,1);
      const pose=armor?r.vehicleGunPose(v):r.abramsGunPose(v,'remote');
      paint(r,v,armor);
      const fired=g.fire(actor,aim),bullet=g.bullets[0];
      if(!fired||!bullet){traces.push({label,facing,distance,fired,ok:false});continue;}
      const project=projectileProjection(r,bullet),world=span=>({x:bullet.originX+bullet.dx*span,z:bullet.originZ+bullet.dz*span,h:bulletHeightAt(bullet,span)});
      const launch=project(world(0));
      const paintedMuzzle=r.armorMuzzles.get(v.id)?.[actor.weapon]??pose.muzzle;
      const muzzleError=Math.hypot(launch.x-paintedMuzzle.x,launch.y-paintedMuzzle.y);
      const boreRoot=pose.boreScreenOrigin??pose.pivot;
      const axisError=Math.max(...[5,16,40,83,130,200].map(d=>Math.abs(signedDistance(project(world(d)),boreRoot,pose.muzzle))));
      g.updateBullets(.6);
      const trace=g.traces.find(t=>t.projectile===bullet),actual=trace?project({x:trace.x1,z:trace.z1,h:trace.h1}):null;
      const impactError=actual?Math.abs(signedDistance(actual,boreRoot,pose.muzzle)):Infinity;
      const hit=target.hp<target.maxHp&&g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id);
      traces.push({label,facing,distance,muzzleError,axisError,impactError,hit,ok:muzzleError<1&&axisError<1&&impactError<1&&hit});
     }
    }
   }
   return {guides,traces,ok:guides.length===10&&traces.length===30&&[...guides,...traces].every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'aim-trajectory '+JSON.stringify(aimTrajectory248)+'\n');
  const directionalIntercept249=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {findZtz100Intercept,ZTZ100_PASSIVES:P}=await import('./ztz100-passives.js');
   const g=new Game({mode:'Battle',leftFaction:'Pacific',rightFaction:'US',playerTeam:0,seed:249});
   g.units=[];g.covers=[];g.state.paused=false;
   const tank=g.spawnUnit(0,{kind:'tank',x:1700,z:g.depth/2});
   const names=[['front',1,0,0],['rear',-1,0,0],['down',0,1,0],['up',0,-1,0],['overhead',0,0,1]];
   const rows=[];
   for(const [weapon,base] of [['AbramsCannon',P.SHELL_INTERCEPT_RADIUS],['missile',P.MISSILE_INTERCEPT_RADIUS]]){
    for(const [name,dx,dz,dh] of names){
     const center={x:tank.x,z:tank.z,h:72},origin={x:center.x+dx*560,z:center.z+dz*560,h:center.h+dh*560};
     const found=findZtz100Intercept(g,{weapon,team:1},origin,center,()=>base,()=>true);
     const radius=found?Math.hypot(found.point.x-center.x,found.point.z-center.z,found.point.h-center.h):0;
     const expected=base*(['front','rear','down'].includes(name)?1.25:1);
     rows.push({weapon,name,radius,expected,ok:Math.abs(radius-expected)<1e-7});
    }
   }
   return {rows,ok:rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const appliedHulls249=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {GROUND_HIT_INSET,groundVehicleHull,groundVehicleHitVolumes}=await import('./ground-vehicle-collision.js');
   const {GROUND_ARMOR_CONTOURS}=await import('./ground-vehicle-contours.js');
   const {REFERENCE_GROUND_SPRITES,referenceTurretOffset}=await import('./reference-vehicle-layout.js');
   const {PACIFIC_CANNON_SPRITES}=await import('./vehicle-aim.js');
   const frame=(faction,kind,facing)=>{
    const g=new Game({mode:'Battle',leftFaction:faction,rightFaction:'US',playerTeam:0,seed:2491});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],bullets:[],effects:[],events:[]});
    g.state.time=8;g.state.paused=false;g.state.support.points[0]=1500;g.random=()=>.5;
    const at={x:1800,z:g.depth/2};
    let vehicle;
    if(kind==='tank')vehicle=g.spawnUnit(0,{...at,kind});
    else {
     if(!g.requestSupport(0,'armor',at).ok)throw new Error('Armor support failed');
     vehicle=g.supports.find(s=>s.kind==='armor');
     Object.assign(vehicle,at,{deploymentComplete:true,phase:'roaming',entryVolleyRemaining:0});
    }
    vehicle.direction=facing;
    if(vehicle.ztz100Defense)vehicle.ztz100Defense.charges=0;
    return {g,vehicle,at};
   };
   const near=(a,b,margin=1e-6)=>Math.abs(a-b)<=margin;
   const fireAtHeight=(g,x,z,h,dx,dz,range=980)=>{
    const id=++g.id;
    g.bullets.push({id,shotId:id,unitId:'silhouette-probe',team:1,weapon:'AK',x,z,h,startH:h,targetH:h,aimDistance:720,
     prevX:x,prevZ:z,prevH:h,originX:x,originZ:z,dx,dz,speed:2200,range,distance:0,age:0,damage:40,
     knockback:0,blastRadius:0,ignoreCoverIds:[],passedCoverIds:[],trail:[{x,z,h}]});
    g.updateBullets(.45);
   };
   const interiorXs=({contour},h)=>{
    const crossings=[];
    for(let i=0,j=contour.length-1;i<contour.length;j=i++){
     const a=contour[j],b=contour[i];
     if((a.h>h)!==(b.h>h))crossings.push(a.x+(h-a.h)*(b.x-a.x)/(b.h-a.h));
    }
    crossings.sort((a,b)=>a-b);
    let low=0,span=0;
    for(let i=0;i+1<crossings.length;i+=2)if(crossings[i+1]-crossings[i]>span){low=crossings[i];span=crossings[i+1]-low;}
    return [low+span*.21,low+span*.79];
   };
   const rows=[];
   for(const faction of ['US','Russia','Europe','Pacific'])for(const kind of ['tank','armor'])for(const facing of [1,-1]){
    const walls=[];
    for(const axis of ['x','z']){
     const {g,vehicle,at}=frame(faction,kind,facing),width=96,depth=88;
     const wall={id:'hull-check-wall',x:at.x+(axis==='x'?facing*325:0),z:at.z+(axis==='z'?facing*250:0),
      w:width,d:depth,h:260,terrainSolid:true,blocksProjectiles:true};
     g.covers=[wall];
     const distance=axis==='x'?415:400;
     g.resolveCover(vehicle,axis==='x'?distance*facing:0,axis==='z'?distance*facing:0);
     const body=groundVehicleHull(vehicle);
     const edge=axis==='x'?(facing>0?body.maxX:body.minX):(facing>0?body.maxZ:body.minZ);
     const clearance=(wall[axis]-edge)*facing-(axis==='x'?width:depth)/2;
     const moved=(vehicle[axis]-at[axis])*facing;
     walls.push({axis,clearance,moved,ok:clearance>=-1e-6&&clearance<110&&moved>35});
    }
    const hits=[];
    for(const index of [0,1]){
     const {g,vehicle,at}=frame(faction,kind,facing),[body]=groundVehicleHitVolumes(vehicle,g.depth);
     const h=body.minH+(body.maxH-body.minH)*.48,x=interiorXs(body,h)[index],hp=vehicle.hp;
     fireAtHeight(g,x,at.z-290,h,0,1);
     const impact=g.events.find(e=>e.type==='bulletImpact'&&e.targetId===vehicle.id);
     const spark=g.effects.find(e=>e.type==='spark'&&e.armorImpact&&e.targetId===vehicle.id);
     const match=!!impact&&!!spark&&near(spark.x,impact.x)&&near(spark.z,impact.z)&&near(spark.h,impact.h);
     hits.push({x,impact:impact&&[impact.x,impact.z,impact.h],spark:spark&&[spark.x,spark.z,spark.h],
      ok:vehicle.hp<hp&&match&&near(impact.x,x)&&near(impact.z,body.minZ)&&near(impact.h,h)});
    }
    const distinct=!!hits[0].spark&&!!hits[1].spark&&Math.abs(hits[0].spark[0]-hits[1].spark[0])>70;
    const {g,vehicle}=frame(faction,kind,facing),footprint=groundVehicleHull(vehicle);
    const [body,turret]=groundVehicleHitVolumes(vehicle,g.depth);
    const contours=[body,turret].every(part=>part.contour.length>4);
    const model=vehicle.referenceGroundModel??(kind==='tank'?'ZTZ100':'ZBL');
    const sprite=REFERENCE_GROUND_SPRITES[model]??PACIFIC_CANNON_SPRITES[model],raw=GROUND_ARMOR_CONTOURS[model];
    const [ox,oy]=sprite.origin,scale=sprite.scale;
    const rawMinH=(oy-Math.max(...raw.hull.raw.map(point=>point[1])))*scale;
    const actualInset=body.minH-rawMinH,inset=GROUND_HIT_INSET===4&&near(actualInset,4,.02);
    const followsHull=raw.hull.inset.length===body.contour.length&&raw.hull.inset.every(([x,y])=>body.contour.some(point=>
     near(point.x,vehicle.x+(ox-x)*scale*facing)&&near(point.h,(oy-y)*scale)));
    const gearHeight=(footprint.minH+body.minH)/2;
    const hitArmor=()=>g.events.some(e=>e.type==='bulletImpact'&&e.targetId===vehicle.id);
    fireAtHeight(g,footprint.minX-170,vehicle.z,gearHeight,1,0);
    const excludedGear=gearHeight<body.minH&&!hitArmor();
    fireAtHeight(g,footprint.minX-170,vehicle.z,rawMinH+2,1,0);
    const excludedRim=!hitArmor();
    const turretFacing=vehicle.cannon.facing??vehicle.facing??facing;
    const shift=sprite.turretRing?referenceTurretOffset(sprite,facing,turretFacing):0;
    const barrelX=vehicle.x+shift+(ox-sprite.tip[0])*scale*turretFacing,barrelH=(oy-sprite.tip[1])*scale;
    fireAtHeight(g,barrelX-3,vehicle.z,barrelH,1,0,8);
    const excludedBarrel=!hitArmor();
    rows.push({faction,model,kind,facing,walls,hits,distinct,contours,actualInset,inset,followsHull,excludedGear,excludedRim,excludedBarrel,
     ok:distinct&&contours&&inset&&followsHull&&excludedGear&&excludedRim&&excludedBarrel&&[...walls,...hits].every(row=>row.ok)});
   }
   return {rows,ok:rows.length===16&&rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const rotorVolume249=wz10Rotor247.ok&&wz10Rotor247.profileGain>=2.55*1.3-1e-8
   &&wz10Rotor247.body.every(voice=>voice.gain>2);
  const hullCollision249={hulls:appliedHulls249,intercepts:directionalIntercept249,rotorGain:wz10Rotor247.profileGain,
   ok:appliedHulls249.ok&&directionalIntercept249.ok&&rotorVolume249};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'vehicle-hulls '+JSON.stringify(hullCollision249)+'\n');
  const pacificHullAndSpeed250=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js');
   const {groundVehicleHitVolumes}=await import('./ground-vehicle-collision.js');
   const make=faction=>{
    const g=new Game({mode:'Battle',leftFaction:faction,rightFaction:'Pacific',playerTeam:-1,seed:250});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],bullets:[],effects:[],events:[]});
    g.state.paused=false;g.state.time=9;g.random=()=>.5;
    return g;
   };
   const support=(g,team,at)=>{
    g.state.support.points[team]=1500;
    if(!g.requestSupport(team,'armor',at).ok)throw new Error('Armored support unavailable');
    const v=g.supports.find(s=>s.kind==='armor'&&s.team===team);
    return Object.assign(v,at,{deploymentComplete:true,phase:'roaming'});
   };
   const at={x:1880,z:820},rows=[];
   for(const kind of ['tank','armor'])for(const side of [1,-1])for(const scenario of ['standing-rifle','main-cannon-base','main-cannon-over']){
    const g=make('Pacific'),v=kind==='tank'?g.spawnUnit(1,{...at,kind}):support(g,1,at);
    v.direction=side;
    if(v.ztz100Defense)v.ztz100Defense.charges=0;
    const [body,turret]=groundVehicleHitVolumes(v,g.depth),hp=v.hp,x=(body.minX+body.maxX)/2;
    const targetH=body.minH+(body.maxH-body.minH)*.47;
    let actor,aim;
    if(scenario==='standing-rifle'){
     actor=g.spawnUnit(0,{x,z:at.z-335,weapon:'AK'});
     aim={x,z:at.z,armorAimHeight:targetH};
    }else{
     const z=at.z;
     const firing=g.spawnUnit(0,{kind:'tank',x:at.x-side*710,z});
     actor=firing.cannon;
     aim={x,z,armorAimHeight:scenario==='main-cannon-over'?turret.maxH+190:targetH};
    }
    actor.cooldown=0;
    const fired=g.fire(actor,aim),shot=g.bullets[0];
    g.updateBullets(.6);
    const hit=g.events.find(e=>e.type==='bulletImpact'&&e.targetId===v.id);
    const spark=g.effects.find(e=>e.type==='spark'&&e.armorImpact&&e.targetId===v.id);
    const atContact=!!hit&&!!spark&&Math.hypot(spark.x-hit.x,spark.z-hit.z,spark.h-hit.h)<1e-7;
    const expected=scenario!=='main-cannon-over';
    rows.push({kind,side,scenario,fired,standing:scenario==='standing-rifle'&&!actor.crouched,
     startH:shot?.startH,targetH:shot?.targetH,deckH:body.maxH,hit:hit&&[hit.x,hit.z,hit.h],atContact,
     ok:fired&&(expected?hit&&atContact&&v.hp<hp:!hit&&!spark)});
   }
   const g=make('Europe'),tank=g.spawnUnit(0,{kind:'tank',x:1100,z:620}),car=support(g,0,{x:900,z:910});
   Object.assign(car.cannon,{x:car.x,z:car.z});
   const fire=(actor,expected)=>{
    actor.cooldown=0;
    const fired=g.fire(actor,{x:actor.x+850,z:actor.z});
    const shell=fired?g.bullets.at(-1):null;
    return {weapon:actor.weapon,speed:shell?.speed,expected,ok:!!shell&&Math.abs(shell.speed-expected)<1e-7};
   };
   const speed=[fire(car.cannon,4462.5),fire(tank.cannon,4725)];
   tank.leopardCalibrationTime=2;
   speed.push(fire(tank.cannon,5670));
   return {rows,speed,ok:rows.length===12&&[...rows,...speed].every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'pacific-hull-cannon-speed '+JSON.stringify(pacificHullAndSpeed250)+'\n');
  const cannonWakes251=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{drawProjectile}=await import('./vehicle-art.js');
   const rows=[];
   for(const [kind,length,seconds] of [['cv90Cannon',360,.26],['leopardCannon',400,.34],['leopardCriticalCannon',405,.45]]){
    const g=new Game({mode:'Battle',leftFaction:'Europe',rightFaction:'US',playerTeam:-1,seed:251});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],bullets:[],traces:[],effects:[],events:[]});
    g.state.paused=false;g.state.time=10;g.state.support.points[0]=900;g.random=()=>.5;
    const at={x:1220,z:740},target=g.spawnUnit(1,{x:2520,z:740});
    target.hp=target.maxHp=10000;
    let unit;
    if(kind==='cv90Cannon'){
     if(!g.requestSupport(0,'armor',at).ok)throw new Error('Cannot spawn CV90');
     unit=g.supports.find(s=>s.kind==='armor');
     Object.assign(unit,at,{deploymentComplete:true,phase:'roaming'});
     Object.assign(unit.cannon,at);
    }else{
     unit=g.spawnUnit(0,{...at,kind:'tank'});
     if(kind==='leopardCriticalCannon')Object.assign(unit,{leopardCalibrationTime:2,leopardOpeningCriticalPending:true});
    }
    unit.cannon.cooldown=0;
    if(!g.fire(unit.cannon,target))throw new Error('Cannon failed to fire');
    const b=g.bullets[0],project=(x,z,h)=>({x:(x-900)*.82,y:415+(z-740)*.56-h*.82,scale:.82});
    const collect=draw=>{
     const ctx={globalAlpha:1,save(){},restore(){}};
     const strokes=[];
     let rects=0;
     const r=Object.assign(Object.create(__renderer),{ctx,game:g,project,
      rect(){rects++;},line(a,p,color,width){strokes.push({a,p,color,width,alpha:ctx.globalAlpha});}});
     const shape=draw(r);
     const points=strokes.flatMap(stroke=>[stroke.a.x,stroke.p.x]);
     return {shape,strokes:strokes.length,visible:strokes.filter(s=>s.alpha>.25).length,rects,
      maxAlpha:Math.max(0,...strokes.map(s=>s.alpha)),span:points.length?Math.max(...points)-Math.min(...points):0,
      colors:[...new Set(strokes.map(s=>s.color))]};
    };
    g.updateBullets(500/b.speed);
    const flying=g.bullets.includes(b),head={x:b.x,z:b.z,h:b.h},live=collect(r=>drawProjectile(r,b));
    g.updateBullets(.65);
    const trace=g.traces.find(t=>t.projectile===b);
    const faded=ratio=>{
     const {shape,...paint}=collect(r=>trace&&r.trace({...trace,life:seconds*ratio}));
     return paint;
    };
    const early=faded(.9),late=faded(.2);
    const hit=target.hp<target.maxHp&&g.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id);
    const trail=live.shape?.trailWorld,anchored=trail?.at(-1),flightLength=live.shape?.trailLength;
    const axis=anchored&&Math.hypot(anchored.x-head.x,anchored.z-head.z,anchored.h-head.h)<1e-7&&
     trail.every(p=>Math.abs((p.x-b.originX)*b.dz-(p.z-b.originZ)*b.dx)<1e-7);
    rows.push({kind,speed:b.speed,flightLength,seconds:trace?.duration,hit,axis,
     live:{span:live.span,strokes:live.strokes,colors:live.colors},early,late,
     ok:flying&&hit&&axis&&live.shape?.kind===kind&&flightLength===length&&live.span>=length*.8&&live.rects>0&&
      trace?.life===seconds&&trace.duration===seconds&&early.span>=length*.8&&early.visible>=3&&early.rects===0&&
      late.maxAlpha>0&&late.maxAlpha<early.maxAlpha*.6&&late.rects===0});
   }
   const stylesDistinct=new Set(rows.flatMap(row=>row.early.colors.slice(0,1))).size===3;
   return {rows,stylesDistinct,ok:stylesDistinct&&rows.length===3&&rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'europe-cannon-wakes '+JSON.stringify(cannonWakes251)+'\n');
  const armorAimClusterCapture252=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTank}=await import('./tank-support.js');
   const {groundVehicleHitVolumes}=await import('./ground-vehicle-collision.js');
   const {GROUND_ARMOR_CONTOURS}=await import('./ground-vehicle-contours.js');
   const {PACIFIC_CANNON_SPRITES}=await import('./vehicle-aim.js');
   const {referenceTurretOffset}=await import('./reference-vehicle-layout.js');
   const {updateTacticalSupport}=await import('./tactical-support.js'),{TYPHOON_RULES}=await import('./typhoon-cluster.js');
   const make=(leftFaction,rightFaction)=>{
    const g=new Game({mode:'Battle',leftFaction,rightFaction,playerTeam:-1,seed:252});
    Object.assign(g,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],bullets:[],effects:[],events:[]});
    g.state.time=10;g.state.paused=false;g.state.support.points[0]=1500;g.random=()=>.5;
    return g;
   };
   const near=(a,b)=>Math.abs(a-b)<1e-7,at={x:2080,z:800};
   const turretRows=[];
   for(const model of ['ZTZ100','ZBL']){
    for(const facing of [-1,1]){
     const g=make('Pacific','US'),sprite=PACIFIC_CANNON_SPRITES[model];
     let vehicle;
     if(model==='ZTZ100')vehicle=g.spawnUnit(0,{...at,kind:'tank'});
     else{
      if(!g.requestSupport(0,'armor',at).ok)throw new Error('ZBL request failed');
      vehicle=g.supports.find(s=>s.kind==='armor');
      Object.assign(vehicle,at,{deploymentComplete:true,phase:'roaming'});
     }
     vehicle.direction=-facing;vehicle.cannon.facing=facing;
     const [hull,turret]=groundVehicleHitVolumes(vehicle,g.depth),[ox,oy]=sprite.origin;
     const shift=sprite.turretRing?referenceTurretOffset(sprite,vehicle.direction,facing):0;
     const source=GROUND_ARMOR_CONTOURS[model].turret.inset;
     const mounted=source.length===turret.contour.length&&source.every(([x,y])=>turret.contour.some(point=>
      near(point.x,vehicle.x+shift+(ox-x)*sprite.scale*facing)&&near(point.h,(oy-y)*sprite.scale)));
     const seam=turret.minH<=hull.maxH+1;
     turretRows.push({model,facing,mounted,seam,points:source.length,ok:seam&&mounted});
    }
   }
   const aimRows=[];
   for(const direction of [-1,1]){
    const g=make('Russia','Pacific');
    const defender=g.spawnUnit(1,{...at,kind:'tank'});
    defender.ztz100Defense.charges=0;
    const attacker=g.spawnUnit(0,{x:at.x-740*direction,z:at.z,kind:'tank'});
    attacker.deploymentComplete=true;
    const [body]=groundVehicleHitVolumes(defender,g.depth),x=(body.minX+body.maxX)/2,z=(body.minZ+body.maxZ)/2;
    for(let i=0;i<32&&!g.bullets.some(b=>b.weapon==='AbramsCannon');i++){
     g.state.time+=1/60;updateTank(g,attacker,1/60);
    }
    const shots=g.bullets.filter(b=>b.sourceVehicleId===attacker.id);
    const centered=[attacker.cannon,attacker.remote].every(mount=>near(mount.aimX,x)&&near(mount.aimZ,z));
    const height=shots.find(b=>b.weapon==='AbramsCannon')?.targetH;
    const inside=shots.length>0&&shots.every(shot=>shot.targetH>body.minH&&shot.targetH<body.maxH&&near(shot.targetH,height));
    aimRows.push({direction,target:{x,z},anchor:at.x,aim:[attacker.cannon.aimX,attacker.cannon.aimZ],
     height,bodyHeight:[body.minH,body.maxH],centered,inside,ok:centered&&inside});
   }
   const g=make('Europe','US');
   if(!g.requestSupport(0,'a10',{...at,width:1400,depth:670}).ok)throw new Error('Typhoon request failed');
   const strike=g.supports[0],dt=1/60;
   for(let i=0;i<840&&g.supports.includes(strike);i++){
    g.state.time+=dt;updateTacticalSupport(g,dt);
   }
   const aerial=g.effects.find(e=>e.type==='typhoonClusterBurst'),ground=g.effects.find(e=>e.type==='typhoonBombletBlast');
   if(!ground||!aerial)throw new Error('Cluster strike did not produce both visual events');
   const canvas=document.createElement('canvas');canvas.width=1320;canvas.height=736;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   ctx.fillStyle='#182c30';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.font='bold 24px sans-serif';ctx.fillStyle='#eff2d8';ctx.fillText('台风集束轰炸',24,35);
   const stills=[['起爆',ground,.12],['火球和冲击波扩散',ground,.40],['余烟和扬尘',ground,.82],['母弹分离',aerial,.16]];
   const frames=stills.map(([title,event,progress],i)=>{
    const x=20+i%2*650,y=53+Math.floor(i/2)*334;
    ctx.fillStyle='#284247';ctx.fillRect(x,y,630,314);
    ctx.fillStyle='#304b4c';ctx.fillRect(x,y+156,630,158);
    ctx.font='bold 18px sans-serif';ctx.fillStyle='#ebdcaf';ctx.fillText(title,x+14,y+26);
    const r=Object.assign(Object.create(__renderer),{ctx,game:g,width:canvas.width,height:canvas.height,pixelStep:1,
     project:(wx,wz,h=0)=>({x:x+315+(wx-event.x)*1.05,y:y+192+(wz-event.z)*.68-(h-event.h)*1.05,scale:1.05})});
    ctx.save();ctx.beginPath();ctx.rect(x,y,630,314);ctx.clip();
    const frame=r.effect({...event,life:event.duration*(1-progress)});
    ctx.restore();
    return frame;
   });
   const [initial,middle,settling,separation]=frames;
   const staged=initial?.flashCells>0&&initial.fireLobes>=5&&initial.shockSegments>=10&&initial.fragments>0&&
    middle?.dustPuffs>0&&middle.smokePuffs>0&&middle.embers>0&&
    settling?.flashCells===0&&settling.smokePuffs>0&&settling.shockSegments===0&&
    separation?.aerial&&separation.fragments>0&&separation.shockSegments===0&&separation.dustPuffs===0;
   const expected=TYPHOON_RULES.BOMBS_PER_PLANE*2*TYPHOON_RULES.BOMBLETS_PER_BOMB;
   const deployment=strike.clusterDrops===4&&strike.bombletImpacts===expected&&
    ground.radius===TYPHOON_RULES.BOMBLET_RADIUS&&ground.duration===.38&&aerial.duration===.42;
   return {turretRows,aimRows,frames,deployment,staged,image:canvas.toDataURL('image/png'),
    ok:turretRows.every(row=>row.ok)&&aimRows.every(row=>row.ok)&&staged&&deployment};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const {image:clusterArtImage252,...armorAimCluster252}=armorAimClusterCapture252;
  if(clusterArtImage252)fs.writeFileSync(path.join(testOutput,'typhoon-cluster-explosion-252.png'),Buffer.from(clusterArtImage252.split(',')[1],'base64'));
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'armor-aim-cluster '+JSON.stringify(armorAimCluster252)+'\n');
  const infantryAndFortifications253=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{WEAPONS}=await import('./arsenal.js');
   const near=(a,b)=>Math.abs(a-b)<1e-7;
   const game=new Game({mode:'Battle',map:1,playerTeam:-1,leftFaction:'US',rightFaction:'Russia',seed:253});
   const rear=[0,1].map(team=>{
    const bags=game.covers.filter(c=>c.team===team&&c.rearDefense&&c.type==='sandbag');
    const counts=Object.values(Object.groupBy(bags,c=>c.x)).map(row=>row.length);
    const fullHealth=bags.every(c=>c.hp===4500&&c.maxHp===4500);
    const alliedPassage=bags.every(c=>!game.blocksCoverFor(c,team)&&game.blocksCoverFor(c,1-team));
    return {team,counts,fullHealth,alliedPassage,
     ok:counts.length===3&&counts.every(n=>n>=6)&&fullHealth&&alliedPassage};
   });
   const cases=[{team:0,weapon:'AK',expected:WEAPONS.AK.reload*.8/1.5},
    {team:1,weapon:'AK',expected:WEAPONS.AK.reload/1.5},
    {team:0,weapon:'Gatling',supportRole:'heavy',expected:WEAPONS.Gatling.reload/1.5}];
   const reload=cases.map(({team,weapon,supportRole,expected})=>{
    const unit=game.spawnUnit(team,{x:1400,z:740,weapon,supportRole});
    unit.ammo=0;
    const started=game.requestReload(unit),event=game.events.findLast(e=>e.type==='reload'&&e.unitId===unit.id);
    const duration=unit.reloadDuration;
    return {team,weapon,duration,expected,ok:started&&unit.weapon===weapon&&near(duration,expected)&&near(event?.duration,expected)};
   });
   return {rear,reload,ok:rear.every(r=>r.ok)&&reload.every(r=>r.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const armor253=appliedHulls249.rows?.length===16&&appliedHulls249.rows.every(row=>
   row.contours&&row.excludedGear&&row.walls.every(wall=>wall.ok))&&armorAimCluster252.turretRows?.every(row=>row.ok);
  const rotor253=wz10Rotor247.ok&&Math.abs(wz10Rotor247.profileGain/3.315-1.4)<1e-8;
  const defensiveLines253={armor:armor253,rotor:rotor253,rotorGain:wz10Rotor247.profileGain,
   nativeReload:reloadAnimation.ok,...infantryAndFortifications253,
   ok:armor253&&rotor253&&reloadAnimation.ok&&infantryAndFortifications253.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'defensive-lines '+JSON.stringify(defensiveLines253)+'\n');
  const staggeredDefense254=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{groundVehicleHull}=await import('./ground-vehicle-collision.js');
   const options={map:1,playerTeam:-1,leftFaction:'US',rightFaction:'Russia',seed:254};
   const modes=['Battle','ArmorConflict'];
   const layouts=modes.flatMap(mode=>{
    const game=new Game({...options,mode});
    return game.rearDefenses.map(rear=>{
     const group=game.covers.filter(c=>c.coverGroup===rear.coverGroup),guns=group.filter(c=>c.type==='pk');
     const rows=Object.values(Object.groupBy(group.filter(c=>c.type==='sandbag'),c=>c.x))
      .sort((a,b)=>(a[0].x-b[0].x)*rear.facing);
     const counts=rows.map(row=>row.length),bags=rows.flat();
     const clearance=Math.min(...bags.flatMap(bag=>guns.map(gun=>(bag.x-gun.x)*rear.facing-(bag.w+gun.w)/2)));
     const staggered=rows.slice(1).every((row,i)=>row.every(bag=>rows[i].every(previous=>Math.abs(previous.z-bag.z)>1)));
     const durable=bags.every(bag=>bag.hp===4500&&bag.maxHp===4500);
     const ready=guns.length===3&&guns.every(gun=>gun.ammo===240&&gun.magSize===240);
     const openingTanks=game.units.filter(u=>u.kind==='tank'&&u.team===rear.team);
     const tanksClear=mode!=='ArmorConflict'||openingTanks.length===2&&openingTanks.every(tank=>{
      const hull=groundVehicleHull(tank),rearEdge=rear.facing>0?hull.minX:-hull.maxX;
      return bags.every(bag=>rearEdge>bag.x*rear.facing+bag.w/2);
     });
     return {mode,team:rear.team,ownerFaction:rear.ownerFaction,counts,clearance,staggered,durable,ready,tanksClear,
      ok:counts.length===3&&counts.every(count=>count===12)&&clearance>0&&staggered&&durable&&ready&&tanksClear};
    });
   });
   const fire=[0,1].map(team=>{
    const game=new Game({...options,mode:'Battle'}),dir=team===0?1:-1;
    const gun=game.covers.find(c=>c.type==='pk'&&c.team===team&&c.sector===0);
    const group=game.covers.filter(c=>c.coverGroup===gun.coverGroup);
    const front=Math.max(...group.filter(c=>c.type==='sandbag').map(c=>c.x*dir+c.w/2));
    game.covers=group;game.units=[];game.random=()=>.5;game.state.paused=false;
    const shooter=game.spawnUnit(team,{x:gun.mountX,z:gun.mountZ,weapon:'AK'});
    const target=game.spawnUnit(1-team,{x:(front+165)*dir,z:gun.mountZ,weapon:'AK'});
    const mounted=game.interact(shooter,gun);shooter.cooldown=0;
    const wasClear=!game.lineBlocked(shooter,target);
    const fired=game.fire(shooter,target),interval=shooter.shotInterval,debited=gun.ammo===239;
    const cleared=new Set(game.bullets[0]?.ignoreCoverIds);
    const bypassedLines=group.filter(c=>c.type==='sandbag').every(bag=>cleared.has(bag.id));
    const premature=game.fire(shooter,target);
    game.updateBullets(.6);
    const hit=game.events.some(e=>e.type==='bulletImpact'&&e.targetId===target.id&&e.weapon==='PK');
    return {team,mounted,wasClear,fired,interval,debited,bypassedLines,premature,hit,
     ok:mounted&&wasClear&&fired&&debited&&bypassedLines&&!premature&&hit&&Math.abs(1/interval-11.4)<1e-7};
   });
   return {layouts,fire,ok:layouts.length===4&&layouts.every(row=>row.ok)&&fire.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'staggered-defense '+JSON.stringify(staggeredDefense254)+'\n');
  const uniformTowerDefense255=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{MAPS}=await import('./battlefields.js');
   const options={playerTeam:-1,leftFaction:'US',rightFaction:'Russia',seed:255};
   const setups=MAPS.map(map=>({mode:'Battle',map:map.id})).concat({mode:'ArmorConflict'});
   const layouts=setups.flatMap(setup=>{
    const game=new Game({...options,...setup});
    return game.rearDefenses.map(rear=>{
     const bags=game.covers.filter(c=>c.type==='sandbag'&&c.coverGroup===rear.coverGroup);
     const rows=Object.values(Object.groupBy(bags,c=>c.x));
     const spacing=rows.map(row=>{
      const centers=row.map(bag=>bag.z).sort((a,b)=>a-b);
      const gaps=centers.slice(1).map((z,i)=>z-centers[i]);
      return {count:centers.length,min:Math.min(...gaps),max:Math.max(...gaps)};
     });
     return {mode:setup.mode,map:game.map.id,team:rear.team,spacing,
      ok:spacing.length===3&&spacing.every(row=>row.count===12&&row.min>0&&row.max-row.min<1e-6)};
    });
   });
   const game=new Game({...options,mode:'Monster',playerFaction:'Pacific'}),tower=game.state.signalTower;
   const bags=game.covers.filter(c=>c.type==='sandbag'),guns=game.covers.filter(c=>c.type==='pk');
   const distances=bags.map(bag=>Math.hypot(bag.x-tower.x,bag.z-tower.z));
   const angles=bags.map(bag=>Math.atan2(bag.z-tower.z,bag.x-tower.x)).sort((a,b)=>a-b);
   const maxArc=Math.max(...angles.map((a,i)=>i+1<angles.length?angles[i+1]-a:angles[0]+2*Math.PI-a));
   const depots=game.supplyStations.map(s=>s.ownerFaction);
   const owners=game.units.filter(u=>u.garrisonRole==='pk'||u.mounted).length;
   const ring=bags.length===12&&distances.every(r=>Math.abs(r-380)<1e-7)&&Math.abs(maxArc-Math.PI/6)<1e-7&&
    bags.every(c=>c.hp===4500&&c.team===tower.team);
   const monster={sandbags:bags.length,guns:guns.length,owners,depots,maxArc,ring,
    radialRange:[Math.min(...distances),Math.max(...distances)],rear:game.rearDefenses.length,
    ok:ring&&guns.length===0&&owners===0&&game.rearDefenses.length===0&&new Set(depots).size===3};
   const bag=bags[0],dx=(bag.x-tower.x)/380,dz=(bag.z-tower.z)/380;
   game.units=[];game.random=()=>.5;
   const attacker=game.spawnUnit(1,{kind:'monster',monsterVariant:'runner',x:bag.x+dx*100,z:bag.z+dz*100});
   attacker.cooldown=0;
   game.updateHordeAI(attacker,1/60);
   const damage=bag.maxHp-bag.hp,towerProtected=tower.hp===tower.maxHp;
   bag.hp=1;attacker.cooldown=0;
   game.updateHordeAI(attacker,1/60);
   const breached=!game.covers.includes(bag)&&game.events.some(e=>e.type==='coverDestroyed'&&e.coverId===bag.id);
   Object.assign(attacker,{x:tower.x+dx*145,z:tower.z+dz*145,cooldown:0,hordeTargetUntil:0});
   game.updateHordeAI(attacker,1/60);
   const towerDamage=tower.maxHp-tower.hp;
   const combat={damage,towerProtected,breached,towerDamage,ok:damage>0&&towerProtected&&breached&&towerDamage>0};
   return {layouts,monster,combat,ok:layouts.length===18&&layouts.every(row=>row.ok)&&monster.ok&&combat.ok};
  })().catch(error=>({ok:false,error:error.stack}))`);
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'uniform-tower-defense '+JSON.stringify(uniformTowerDefense255)+'\n');
  const coverZoom256=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{Renderer}=await import('./renderer.js');
   const game=new Game({mode:'Battle',map:1,playerTeam:-1,seed:256});
   const bag=game.covers.find(c=>c.type==='sandbag'&&c.rearDefense&&c.defenseSegment===0);
   const crate=game.covers.find(c=>c.type==='crate');
   Object.assign(bag,{x:2180,z:700,hp:2700});Object.assign(crate,{x:2470,z:700});
   Object.assign(game,{covers:[bag,crate],units:[],vehicles:[],supports:[],supplyStations:[],effects:[]});
   const before=JSON.stringify(game.covers),r=new Renderer(document.createElement('canvas'),game,__renderer.assets);
   await r.ready;
   Object.assign(r.camera,{x:2340,z:700,zoom:.4,follow:false,followPlayer:false});
   r.scenery=[];r.sceneryKey=game.map.key;
   const ctx=r.ctx,trace=[],draw=ctx.drawImage.bind(ctx);
   ctx.drawImage=(...args)=>{if(args[0]===r.assets.atlas&&args.length===9)trace.push(args.slice(1));draw(...args);};
   const measure=()=>{
    trace.length=0;r.draw(.016);
    return [['Sandbag',bag],['Crate',crate]].map(([key,c])=>{
     const frame=r.frame(key),hit=trace.find(a=>a[0]===frame.x&&a[1]===frame.y);
     const point=r.project(c.x,c.z+c.d*.22),s=c.w*point.scale/54;
     const anchoring=Math.hypot(hit[4]+32*s-point.x,hit[5]+58*s-point.y);
     return {key,w:hit[6],h:hit[7],anchoring,ok:anchoring<=Math.SQRT2*r.pixelStep/2+1e-7};
    });
   };
   const far=measure();r.adjustZoom(-Math.log(.65/.4)*1000);const near=measure();
   const ratio=near.map((v,index)=>[v.w/far[index].w,v.h/far[index].h]);
   const scales=far.every(v=>v.w<64&&v.h<64)&&ratio.every(pair=>pair.every(n=>Math.abs(n-1.625)<1e-7));
   const anchored=[...far,...near].every(v=>v.ok),worldUnchanged=JSON.stringify(game.covers)===before;
   return {far,near,ratio,scales,anchored,worldUnchanged,ok:scales&&anchored&&worldUnchanged&&!ctx.imageSmoothingEnabled};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const contourRows=appliedHulls249.rows??[];
  const armorSilhouette256={models:[...new Set(contourRows.map(row=>row.model))],checks:contourRows.length,
   ok:contourRows.length===16&&contourRows.every(row=>row.ok)&&armorAimCluster252.turretRows?.every(row=>row.ok)};
  const silhouetteAndCover256={armor:armorSilhouette256,coverZoom:coverZoom256,ok:armorSilhouette256.ok&&coverZoom256.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'silhouette-cover '+JSON.stringify(silhouetteAndCover256)+'\n');
  const pacificTurret=await runPacificTurretSmoke();
  const pacificMotion257=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTank}=await import('./tank-support.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const dt=1/60,at={x:2100,z:800};
   const make=(faction,kind)=>{
    const game=new Game({mode:'Battle',map:1,leftFaction:faction,rightFaction:'Europe',playerTeam:0,seed:257});
    Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[]});
    game.state.time=10;game.state.paused=false;game.state.support.points[0]=1500;
    if(kind==='armor'&&!game.requestSupport(0,'armor',at).ok)throw new Error('IFV deployment failed');
    const vehicle=kind==='tank'?game.spawnUnit(0,{...at,kind,targetX:at.x,targetZ:at.z}):game.supports[0];
    Object.assign(vehicle,at,{deploymentComplete:true,...(kind==='armor'?{phase:'roaming'}:{})});
    return {game,vehicle};
   };
   const response=(faction,kind)=>{
    const {game,vehicle}=make(faction,kind);
    if(!game.takeControl(vehicle.id))throw new Error('Vehicle control failed');
    const step=input=>{
     game.state.time+=dt;
     if(kind==='tank')updateTank(game,vehicle,dt,input);else updateTacticalSupport(game,dt,input);
     return [vehicle.driveVelocityX??0,vehicle.driveVelocityZ??0];
    };
    const run=input=>{for(let i=0;i<66;i++)step(input);};
    const count=(input,done)=>{for(let i=1;i<=80;i++)if(done(...step(input)))return i;return null;};
    const initial=step({moveX:1})[0];run({moveX:1});const max=step({moveX:1})[0];
    const turn=count({moveZ:1},x=>Math.abs(x)<1e-7);run({moveZ:1});
    const brake=count({},(x,z)=>Math.hypot(x,z)<1e-7);run({moveX:1});
    const reverse=count({moveX:-1},x=>x<0);
    return {turn,brake,reverse,acceleration:initial/max};
   };
   const motion=['tank','armor'].map(kind=>{
    const normal=response('US',kind),pacific=response('Pacific',kind);
    return {kind,normal,pacific,ok:['turn','brake','reverse'].every(key=>pacific[key]>0&&pacific[key]<normal[key])&&
     pacific.acceleration>normal.acceleration&&pacific.acceleration<1};
   });
   return {motion,ok:motion.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const pacificResponse257={...pacificMotion257,outlines:pacificTurret.rows??[],ok:pacificTurret.ok&&pacificMotion257.ok};
  const airCover257=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTacticalSupport}=await import('./tactical-support.js');
   const point={x:2050,z:750},areas=[point,{x:2500,z:440},{x:2700,z:1000}];
   const cases=['US','Russia'].map(leftFaction=>{
    const game=new Game({mode:'Battle',leftFaction,rightFaction:'Russia',playerTeam:-1,seed:257});
    game.units=[];game.vehicles=[];game.supports=[];game.covers=[];game.supplyStations=[];
    game.state.paused=false;game.state.support.points[0]=2500;
    const bag=(id,team)=>({id,team,...point,w:92,d:60,h:52,type:'sandbag',rearDefense:true,hp:4500,maxHp:4500});
    const enemy=bag('target-bag',1),friendly=bag('ally-bag',0),distant={...bag('distant-bag',1),x:4200,z:1400};
    game.covers=[enemy,friendly,distant];
    const requested=game.requestSupport(0,'incendiary',{areas}).ok;
    for(let i=0;i<1080;i++){game.state.time+=1/60;updateTacticalSupport(game,1/60);}
    const damage=4500-enemy.hp,coverHit=game.events.some(e=>e.type==='coverHit'&&e.coverId===enemy.id);
    return {leftFaction,requested,damage,coverHit,friendlyHP:friendly.hp,distantHP:distant.hp,
     ok:requested&&damage>0&&coverHit&&friendly.hp===4500&&distant.hp===4500};
   });
   return {cases,ok:cases.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const monsterArmor257=await window.webContents.executeJavaScript(`(async()=>{
   const {Game}=await import('./engine.js'),{updateTank}=await import('./tank-support.js');
   const {updateTacticalSupport}=await import('./tactical-support.js');
   const rows=['tank','armor'].map(kind=>{
    const game=new Game({mode:'Monster',playerFaction:'US',playerTeam:0,seed:257});
    const tower=game.state.signalTower,start={x:tower.x-620,z:tower.z};
    Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],effects:[],bullets:[]});
    game.playerId=null;game.state.paused=false;game.state.time=9;
    game.state.support.points[0]=3000;
    const target={x:tower.x+310,z:tower.z};
    if(kind==='armor'&&!game.requestSupport(0,'armor',target,'US').ok)throw new Error('Monster IFV deployment failed');
    const vehicle=kind==='tank'?game.spawnUnit(0,{...start,kind,ownerFaction:'US',targetX:target.x,targetZ:target.z}):game.supports[0];
    Object.assign(vehicle,start,kind==='armor'?{phase:'roaming',entryVolleyRemaining:0,deploymentComplete:true}:{});
    const lone=game.spawnUnit(1,{kind:'monster',x:tower.x-260,z:tower.z});
    const cluster=[{x:tower.x+50,z:tower.z},{x:tower.x+82,z:tower.z-45},{x:tower.x+110,z:tower.z+47},
     {x:tower.x+130,z:tower.z+8}].map(p=>game.spawnUnit(1,{...p,kind:'monster'}));
    const step=()=>{
     game.state.time+=1/60;
     if(kind==='tank')updateTank(game,vehicle,1/60);else updateTacticalSupport(game,1/60);
    };
    step();
    const focused=kind==='tank'?cluster.some(u=>Math.abs(u.x-vehicle.cannonAimX)<1e-7):cluster.some(u=>u.id===vehicle.cannonTargetId);
    const separation=()=>Math.min(...[lone,...cluster].map(u=>Math.hypot(u.x-vehicle.x,u.z-vehicle.z)));
    let closest=separation();
    for(let i=0;i<120;i++){step();closest=Math.min(closest,separation());}
    return {kind,focused,closest,resultX:vehicle.x,resultZ:vehicle.z,ok:focused&&closest>=299.99};
   });
   return {rows,ok:rows.every(row=>row.ok)};
  })().catch(error=>({ok:false,error:error.stack}))`);
  const pacificHordeAndAir257={pacific:pacificResponse257,air:airCover257,horde:monsterArmor257,
   ok:pacificResponse257.ok&&airCover257.ok&&monsterArmor257.ok};
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'pacific-horde-air '+JSON.stringify(pacificHordeAndAir257)+'\n');
  const hordeBoss=await runHordeBossSmoke();
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'horde-boss '+JSON.stringify(hordeBoss)+'\n');
  fs.appendFileSync(path.join(testOutput,'smoke-steps.log'),'v2.42 '+JSON.stringify(groundSprites242)+'\n');
  const report={checkedAt:new Date().toISOString(),runtime:process.versions.electron,protocol:window.webContents.getURL(),...state,deployment,largeBattle,combat15,execution,reinforcements16,tactical17,bradley18,bradleyImpact,support19,movementField110,tank111,vehicle112,tactics113,features114,flight115,volumeFirepower116,vehicleAimAirPower119,tankFireAirArmor120,battlefieldRebuild121,fieldExpansionRoof122,proportionalScene123,musicAir124,supportRadio125,volumeWeapons126,friendlyAudio127,cannonRemote128,rangeMix129,missileCoax130,tracerImpact131,cannonRetreat132,missileNuke133,nuclearCountdown134,nuclearAudioCrater135,nuclearArtwork136,nuclearAftermath137,aimFeedback138,sustainedFire139,weaponBalanceSupport140,incendiarySupport141,phantomIncendiary142,continuousAirSupport143,incendiaryAudio144,aircraftTrailsMix145,incendiaryBalance146,fireRepairBallistics147,tankRetreatVictory148,tankReverseWelding149,modernFactions150,supportArtPolish151,infantryArt152,bmptOverhaul153,referenceProfiles154,vehicleArt155,vehicleFit156,vehicleCondition157,vehicleEffects158,vehiclePassives159,battlefieldFeedback160,armorAndAirstrike161,europeAirRelease162,europeAirTargeting163,europeAirAudio164,airAndBmpt165,europeArmor166,usArmor167,vehicleBalance168,armorAndThermobaric169,thermobaricPolish170,armorEffects171,tankDefense172,ricochetFeedback173,movement,commandResult,resupply,supplyExchange,backwardsShot,reloadAnimation,support,...detail,newCombat,flightImpact,deathSilent,scenery,coalitionMonster174,monsterPolish175,rallyAndHorde176,spectatorAudio177,cameraAndArmor178,tankHandoffRicochet179,forcefieldAndTurrets180,forcefieldShatterAndBmpt181,forcefieldOverflow182,weaponMounts183,bmptAndAbrams184,armorConflict185,armorConflict186,cannonRounds187,penetratorAndArmor188,armorThresholds189,tankFeedback190,tankShields191,tankProgress192,tankReticles193,cannonAndEntry194,tankPerks195,armorOrders196,supportPage197,tankTactics198,tankBalance199,tankCannon200,tankRecoil201,tankPassives202,tankAccuracy203,steelFlood204,steelFlood205,supportRepair206,calibrationCrit207,armorImpact208,leopardTuning209,armorCalibration210,tankRefinement211,armorCombat212,armorLogistics213,allOutAttack214,offenseOutline215,armoredControl216,towerAndArmor217,perimeterAndRepair218,defenseAndNukes219,growthAndArmor220,pacificFront221,pacificArt222,pacificUpgrade223,pacificAnimation224,pacificFirepower225,pacificFeedback226,pacificSupport227,vehicleSupport228,pacificFireControl229,pacificSupport230,pacificTuning231,pacificSupport232,pacificSupport233,pacificFirepower234,airAndMonster235,pacificBalance236,vehicleMotion237,handlingAndHorde238,reversalAndCannons239,quarantineOpenings240,tankSupportCards241,groundSprites242,woundedRetreat246,deployedSpacing247,wz10Rotor247,aimTrajectory248,hullCollision249,pacificHullAndSpeed250,cannonWakes251,armorAimCluster252,defensiveLines253,staggeredDefense254,uniformTowerDefense255,silhouetteAndCover256,pacificHordeAndAir257,hordeBoss,presentation,consoleErrors:smokeErrors,ok:!!(state?.game&&state?.renderer&&state?.ready&&state.units>0&&presentation.frames>6757&&presentation.animationFPS?.walk>=24&&presentation.animationFPS?.run>=30&&movement.ok&&commandResult.opened&&commandResult.closed&&commandResult.order?.kind==='charge'&&resupply.ok&&supplyExchange.ok&&backwardsShot.ok&&reloadAnimation.ok&&support.stations===2&&support.sandbags.every(n=>n>=0&&n<=36)&&support.guns.every(n=>n===3)&&support.garrison.every(n=>n<=3)&&deployment.counts.every(n=>n===16)&&deployment.playerHealth===430&&deployment.infantryHealth&&deployment.garrison.every(n=>n===3)&&deployment.guns.every(n=>n===3)&&largeBattle.ok&&combat15.ok&&execution.ok&&reinforcements16.ok&&tactical17.ok&&bradley18.ok&&bradleyImpact.ok&&support19.ok&&movementField110.ok&&tank111.ok&&vehicle112.ok&&tactics113.ok&&features114.ok&&flight115.ok&&volumeFirepower116.ok&&vehicleAimAirPower119.ok&&tankFireAirArmor120.ok&&battlefieldRebuild121.ok&&fieldExpansionRoof122.ok&&proportionalScene123.ok&&musicAir124.ok&&supportRadio125.ok&&volumeWeapons126.ok&&friendlyAudio127.ok&&cannonRemote128.ok&&rangeMix129.ok&&missileCoax130.ok&&tracerImpact131.ok&&cannonRetreat132.ok&&missileNuke133.ok&&nuclearCountdown134.ok&&nuclearAudioCrater135.ok&&nuclearArtwork136.ok&&nuclearAftermath137.ok&&aimFeedback138.ok&&sustainedFire139.ok&&weaponBalanceSupport140.ok&&incendiarySupport141.ok&&phantomIncendiary142.ok&&continuousAirSupport143.ok&&incendiaryAudio144.ok&&aircraftTrailsMix145.ok&&incendiaryBalance146.ok&&fireRepairBallistics147.ok&&tankRetreatVictory148.ok&&tankReverseWelding149.ok&&modernFactions150.ok&&supportArtPolish151.ok&&infantryArt152.ok&&bmptOverhaul153.ok&&referenceProfiles154.ok&&vehicleArt155.ok&&vehicleFit156.ok&&vehicleCondition157.ok&&vehicleEffects158.ok&&vehiclePassives159.ok&&battlefieldFeedback160.ok&&armorAndAirstrike161.ok&&europeAirRelease162.ok&&europeAirTargeting163.ok&&europeAirAudio164.ok&&airAndBmpt165.ok&&europeArmor166.ok&&usArmor167.ok&&vehicleBalance168.ok&&armorAndThermobaric169.ok&&thermobaricPolish170.ok&&armorEffects171.ok&&tankDefense172.ok&&ricochetFeedback173.ok&&detail.finite&&detail.audioFiles===detail.audioFilesExpected&&detail.audioFiles>=12&&detail.medicalSilent&&deathSilent&&newCombat.ok&&flightImpact&&detail.errors.length===0&&presentation.errors.length===0&&scenery.every(s=>s.props>=10)&&coalitionMonster174.ok&&monsterPolish175.ok&&rallyAndHorde176.ok&&spectatorAudio177.ok&&cameraAndArmor178.ok&&tankHandoffRicochet179.ok&&forcefieldAndTurrets180.ok&&forcefieldShatterAndBmpt181.ok&&forcefieldOverflow182.ok&&weaponMounts183.ok&&bmptAndAbrams184.ok&&armorConflict185.ok&&armorConflict186.ok&&cannonRounds187.ok&&penetratorAndArmor188.ok&&armorThresholds189.ok&&tankFeedback190.ok&&tankShields191.ok&&tankProgress192.ok&&tankReticles193.ok&&cannonAndEntry194.ok&&tankPerks195.ok&&armorOrders196.ok&&supportPage197.ok&&tankTactics198.ok&&tankBalance199.ok&&tankCannon200.ok&&tankRecoil201.ok&&tankPassives202.ok&&tankAccuracy203.ok&&steelFlood205.ok&&supportRepair206.ok&&calibrationCrit207.ok&&armorImpact208.ok&&leopardTuning209.ok&&armorCalibration210.ok&&tankRefinement211.ok&&armorCombat212.ok&&armorLogistics213.ok&&allOutAttack214.ok&&offenseOutline215.ok&&armoredControl216.ok&&towerAndArmor217.ok&&perimeterAndRepair218.ok&&defenseAndNukes219.ok&&growthAndArmor220.ok&&pacificFront221.ok&&pacificArt222.ok&&pacificUpgrade223.ok&&pacificAnimation224.ok&&pacificFirepower225.ok&&pacificFeedback226.ok&&pacificSupport227.ok&&vehicleSupport228.ok&&pacificFireControl229.ok&&pacificSupport230.ok&&pacificTuning231.ok&&pacificSupport232.ok&&pacificSupport233.ok&&pacificFirepower234.ok&&airAndMonster235.ok&&pacificBalance236.ok&&vehicleMotion237.ok&&handlingAndHorde238.ok&&reversalAndCannons239.ok&&quarantineOpenings240.ok&&tankSupportCards241.ok&&groundSprites242.ok&&woundedRetreat246.ok&&deployedSpacing247.ok&&wz10Rotor247.ok&&aimTrajectory248.ok&&hullCollision249.ok&&pacificHullAndSpeed250.ok&&cannonWakes251.ok&&armorAimCluster252.ok&&defensiveLines253.ok&&staggeredDefense254.ok&&uniformTowerDefense255.ok&&silhouetteAndCover256.ok&&pacificHordeAndAir257.ok&&hordeBoss.ok&&smokeErrors.length===0)};
  fs.writeFileSync(path.join(testOutput,'desktop-smoke.json'),JSON.stringify(report,null,2));app.exit(report.ok?0:1);return;
 }
 if(process.env.RUSTLINE_DEV==='1')window.webContents.openDevTools({mode:'detach'});
}
app.whenReady().then(async()=>{
 protocol.handle('app',async request=>{
  let file;try{const url=new URL(request.url);if(url.hostname!=='game')return new Response('Not found',{status:404});file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));}catch{return new Response('Bad request',{status:400});}
  if(!file.startsWith(root+path.sep))return new Response('Forbidden',{status:403});
  try{
   const data=await fs.promises.readFile(file),size=data.length,headers={'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Content-Security-Policy':policy,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Length':String(size)},range=request.headers.get('Range');
   if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);let start=0,end=size-1;
    if(!match||!match[1]&&!match[2])return new Response(null,{status:416,headers:{...headers,'Content-Length':'0','Content-Range':'bytes */'+size}});
    if(!match[1])start=Math.max(0,size-Number(match[2]));else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{...headers,'Content-Length':'0','Content-Range':'bytes */'+size}});
    headers['Content-Range']=`bytes ${start}-${end}/${size}`;headers['Content-Length']=String(end-start+1);
    return new Response(request.method==='HEAD'?null:data.subarray(start,end+1),{status:206,headers});
   }
   return new Response(request.method==='HEAD'?null:data,{headers});
  }catch{return new Response('Not found',{status:404});}
 });
 require('./updater.cjs').register(()=>window,smoke);
 ipcMain.handle('settings:read',()=>readSettings());
 ipcMain.handle('settings:write',(_event,value)=>saveSettings(value));
 ipcMain.handle('app:info',()=>({name:app.getName(),version:app.getVersion(),platform:process.platform,offline:true}));
 await createWindow();
 app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
}).catch(error=>{if(smoke){fs.mkdirSync(testOutput,{recursive:true});fs.writeFileSync(path.join(testOutput,'smoke-error.txt'),error.stack||String(error));fs.writeFileSync(path.join(testOutput,'smoke-console-errors.json'),JSON.stringify(smokeErrors,null,2));}else dialog.showErrorBox('铁锈前线启动失败',error.stack||String(error));app.exit(1);});
app.on('window-all-closed',()=>app.quit());

