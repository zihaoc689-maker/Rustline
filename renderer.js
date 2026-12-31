import {captureDrag} from './pointer-input.js';
import {drawBreachGround,drawBreachOverlay,drawBreachStructure,drawBreachParachute} from './breakthrough-art.js';
import {bannerMist,isBannerAssaultUnit,detonationProgress} from './banner-rules.js';
import {manualDivePoint} from './banner-support.js';
import {drawRunnerDive} from './runner-dive.js';
import {loadBannerArt,drawBannerTarget,drawMistGround,drawBannerMist,drawMistVision,drawBannerCoating,drawBannerBlast,drawMistImpact} from './banner-art.js';
import {drawVeteranBadge,drawRankPass,aceTrace,aceImpact,aceFlash} from './veterancy-art.js';
import {skyFrame,shadeAlpha} from './scene-weather.js';
import {beginBattleLights,distantDetail,drawBattleLights,vehicleLight,tracerLight,flashLight,sparkLight,gunImpactGlints} from './battle-lighting.js';
import {lightInk} from './light-settings.js';
import {drawGrenadeBlast} from './grenade-art.js';
import {cachedGround,drawClimate,drawFieldGround,drawImpactWear,drawLooseParticles,drawSpecialist,drawStandingOrder,drawVehicleDetails,detectable,sightOpacity,playerMistBlind} from './field-art.js';
import {loadUltimateImages} from './ultimate-assets.js';
import {drawUltimateAir} from './ultimate-air-art.js';
import {drawTideFlag} from './ultimate-ground-art.js';
import {drawUltimateHints,drawUltimateTarget} from './ultimate-overlay.js';
import {drawFaults,drawPressure,faultBurst,drawSelection} from './front-art.js';
import {debrisBed,drawVerge} from './field-debris-art.js';
import {drawSceneGround,drawFittings,towerStage,curatedScenery,animateSite} from './scene-life.js';
import {depotArt,movingFlag} from './scene-bases.js';
import {prepareBattleSheet,frameTexture,drawCoverBody,collectRemains,drawRemains} from './battle-render-cache.js';
import {prepareNuclearArt} from './nuclear-plume.js';
import {drawSmokeScreen,prepareCloudArt} from './smoke-art.js';
import {FACADE_SECONDS,drawCollapseEffects} from './collapse-art.js';
import {drawArchitecture,prepareOcclusion} from './scene-architecture.js';
import {createScenery,drawSceneryProp} from './scenery.js';
import {drawTrainingGround,drawTrainingTargets,drawTrainingWall} from './training-art.js';
import {drawTrainingVolumes} from './training-range.js';
import {drawCanalRelay} from './canal-relay.js';
import {drawBattlefieldGround,drawTerrainObstacle,terrainIsPit} from './battlefield-art.js';
import {MISSILE_RULES,A10_RULES} from './tactical-support.js';
import {airstrikeTargetRules} from './air-support.js';
import {drawMissileGround,drawMissile,drawMissileBlast,drawBradleyMissile,drawIndependentMissileSmoke} from './missile-art.js';
import {drawNuclearBlast,drawNuclearCrater} from './nuclear-art.js';
import {drawBurningUnit,drawBurningZone} from './incendiary-art.js';
import {drawFactionBradley,drawFactionTank,drawFactionA10,drawFactionA10Shadow,drawFactionIncendiaryAirstrike,drawFactionIncendiaryShadow,drawFactionTransport,drawArmorDamageSmoke} from './faction-support-art.js';
import {trackWheelAngle} from './tank-side-art.js';
import {drawGroundVehicleShadow} from './ground-vehicle-shadow.js';
import {drawVehiclePassiveFeedback,drawDriverBadges,drawZtz100Intercept} from './vehicle-passive-art.js';
import {RAFALE_RULES,THERMOBARIC_RULES,vehicleThermobaricDisabled,incendiaryBombCenters} from './incendiary-support.js';
import {TYPHOON_RULES} from './typhoon-cluster.js';
import {TANK_RULES} from './tank-support.js';
import {ABRAMS_PERK_RULES,SU25_PATTERN,abramsEscortActive,supportFaction,factionSupportDefinition} from './faction-support.js';
import {drawAircraftTrails} from './aircraft-trail-art.js';
import {drawA10CannonImpact,drawWz10,drawWz10Shadow,drawWz10Rocket,drawTyphoonClusterBlast} from './aircraft-art.js';
import {WZ10_PATTERN,WZ10_RULES} from './wz10-support.js';
import {loadPacificVehicleSources} from './pacific-vehicle-art.js';
import {loadReferenceGroundSources} from './reference-vehicle-art.js';
import {loadReferenceAircraftSources} from './reference-aircraft-art.js';
import {referenceGroundBore} from './reference-vehicle-layout.js';
import {VEHICLE_AIM_RULES,groundPerspective,tankBoreGeometry,vehicleAimKind,zblCanisterBore} from './vehicle-aim.js';
import {WEAPONS} from './arsenal.js';
import {paintProne} from './prone-art.js';
import {AIMED_ANIMATIONS,INFANTRY_SPRITE_SCALE,infantrySpritePose,displayedGrenade} from './infantry-silhouette.js';
import {HEAVY_FLAME_MUZZLE_X,drawHeavyFlameArms,drawHeavyFlameProjectile} from './heavy-weapon-art.js';
import {HEAVY_RPG_MUZZLE_X,drawHeavyRpgArms} from './heavy-rpg.js';
import {HEAVY_INFANTRY_WIDTH_SCALE,HEAVY_INFANTRY_HEIGHT_SCALE} from './battle-rules.js';
import {monsterProfile} from './monster-horde.js';
import {MONSTER_SPRITE_SCALE,monsterSpriteFrame,monsterSpritePose,monsterStanceHeight} from './monster-silhouette.js';
import {drawSiegeUnit,drawSiegeOverlay,drawSiegeImpact} from './horde-siege-art.js';
import {MONSTER_BOSS_ART_BOUNDS,MONSTER_BOSS_ART_SCALE,drawMonsterBoss,drawMonsterBossShockwave,drawMonsterBossWarning,monsterBossAnimation} from './monster-boss-art.js';
import {corpseDuration,remainsOpacity} from './engine.js';
import {ABRAMS_PENETRATOR_TRAIL,EUROPEAN_CANNON_WAKES,LEOPARD_CRITICAL_TRAIL,isNextAbramsPenetrator,maximumShotSpread,weaponRange} from './ballistics.js';
import {vehicleGunPose,abramsGunPose,drawVehicleMuzzle,drawTankMuzzleSmoke,drawCannonBlast,drawArmorRicochet,drawPenetratorImpact,drawProjectile,drawAbramsPenetratorTrail,drawBmptProjectile,drawEuropeanCannonTrail,drawLeopardCriticalCannonTrail,drawLeopardCriticalImpact,drawZblCanisterBurst,drawZblDragonImpact,drawZblMotherProjectile,drawZblFragmentTracer,projectileProjection,projectileContactScreen,COAX_TRACER_STYLE,ABRAMS_CANNON_TRACER_STYLE} from './vehicle-art.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const viewportBaseScale=width=>clamp(width/1760,.4,1.1);
const NUCLEAR_ZOOM_DELTA=2*120;
const TEAM=['#74cee0','#e9a16a'];
const TAU=Math.PI*2;
const fadingCannonTraces={
 abramsPenetrator:[ABRAMS_PENETRATOR_TRAIL.FADE_SECONDS,drawAbramsPenetratorTrail],
 leopardCriticalCannon:[LEOPARD_CRITICAL_TRAIL.FADE_SECONDS,drawLeopardCriticalCannonTrail],
 cv90Cannon:[EUROPEAN_CANNON_WAKES.cv90Cannon.FADE_SECONDS,drawEuropeanCannonTrail],
 leopardCannon:[EUROPEAN_CANNON_WAKES.leopardCannon.FADE_SECONDS,drawEuropeanCannonTrail],
};
const outlineLayer=()=>typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1)
 :typeof document!=='undefined'?document.createElement('canvas'):null;

export function allOutAttackOutlineOpacity(unit,time,winner=null){
 if(winner!=null||!(unit.hp>0)||unit.destroyed||unit.state==='death'||unit.state==='ride'
  ||!(unit.allOutAttackUntil>time))return 0;
 return .66+.13*Math.sin(TAU*(time*2.15+(Number(unit.id)||0)*.043));
}
// A brighter interior and solid outline keep the sight readable over both light and dark terrain.
const RETICLE_INK='#10232b';
const RETICLE_ON_TARGET='#ffa682';
const TANK_RETICLE_REFERENCE_PIXELS=820;
const TANK_RETICLE_MAX_DISPERSION=108;
const RETICLE_PROFILES={
 AK:['rifle','#c6f3ff',0],Abakan:['rifle','#d5f3c2',1],VAL:['rifle','#aaf3d6',2],
 Uboyneg:['marksman','#f7e7ab',0],M7:['marksman','#ffe3ae',1],
 Varlet:['smg','#c7f5a4',0],RiotSMG:['smg','#b7eeff',1],
 DoubleBarrel:['shotgun','#ffdd8f',0],Toz:['shotgun','#ffe6ac',1],USAS12:['shotgun','#ffc49c',2],
 M240:['machineGun','#c2dcff',0],Gatling:['machineGun','#dad2ff',1],PK:['emplacement','#bde5ff',0],
 HeavyFlamethrower:['shotgun','#ffc17e',3],HeavyRPG:['cannon','#f2e5a1',3],
 AbramsCoax:['machineGun','#c5e2ff',2],AbramsRemote:['machineGun','#b4def2',3],BradleyHMG:['machineGun','#c4d0ff',4],
 AbramsCannon:['cannon','#fff0ad',0],ZBLCanister:['shotgun','#f6d995',4],BradleyCannon:['cannon','#f6ddaa',1],BMPTAutocannon:['cannon','#f8cb9e',2],
 Blade:['melee','#ffc8b8',0],MonsterBlade:['melee','#ffbbac',1],
};

function aimGuidePoints(renderer,{from,to,screenFrom,screenTo}){
 if(screenFrom)return [screenFrom,screenTo];
 // Sample the projected guide over depth so the drawn line stays on the shot axis.
 return Array.from({length:5},(_,i)=>{
  const t=i/4;
  return renderer.project(from.x+(to.x-from.x)*t,from.z+(to.z-from.z)*t,from.h);
 });
}

export function aimMarkerOnGuide(start,end,pointer){
 const dx=end.x-start.x,dy=end.y-start.y;
 const lengthSquared=dx*dx+dy*dy;
 if(lengthSquared<1)return null;
 const t=clamp(Math.abs(dx)>1e-6?(pointer.x-start.x)/dx:
  ((pointer.x-start.x)*dx+(pointer.y-start.y)*dy)/lengthSquared,0,1);
 return {x:start.x+dx*t,y:start.y+dy*t,angle:Math.atan2(dy,dx),distance:Math.sqrt(lengthSquared)*t};
}

const MONSTER_ART_BOUNDS={
 walker:[-25,-76,20,4],runner:[-25,-61,46,4],brute:[-38,-85,34,4],titan:[-44,-100,43,4],
};
const heavyWeaponMuzzles={Gatling:85,HeavyFlamethrower:HEAVY_FLAME_MUZZLE_X,HeavyRPG:HEAVY_RPG_MUZZLE_X};
const weaponHeightScale=unit=>unit.supportRole==='heavy'&&!unit.mounted?HEAVY_INFANTRY_HEIGHT_SCALE:1;
const FLOOR=['#34494c','#414640','#40454b','#3a4648','#464343','#3c4641','#424448','#3f483f'];
const SKY=['#17282e','#232c2d','#202b32','#192b31','#2a292e','#242d2c','#292b31','#202b2b'];

export {monsterSpriteFrame};


async function loadAtlasImage(url){
 const image=new Image();
 await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('像素图集图像加载失败'));image.src=url;});
 return image;
}

export async function loadAssets(url=new URL('./assets/pixel-atlas.json',import.meta.url)){
 const [response,pacificResponse,bannerResponse]=await Promise.all([fetch(url),fetch(new URL('pacific-infantry.json',url)),fetch(new URL('banner-infantry.json',url))]);
 if(!response.ok)throw new Error('像素图集清单加载失败');
 if(!pacificResponse.ok)throw new Error('西太平洋阵线步兵图集清单加载失败');
 if(!bannerResponse.ok)throw new Error('断旗步兵图集清单加载失败');
 const [data,pacific,bannerManifest]=await Promise.all([response.json(),pacificResponse.json(),bannerResponse.json()]);
 const [image,monsterAtlas,pacificAtlas,pacificVehicleSources,referenceGroundSources,referenceAircraftSources,bannerArt,bannerAtlas]=await Promise.all([
  loadAtlasImage(new URL(data.image,url)),loadAtlasImage(new URL('monster-v175.png',url)),loadAtlasImage(new URL(pacific.image,url)),
  loadPacificVehicleSources(loadAtlasImage,url),loadReferenceGroundSources(loadAtlasImage,url),loadReferenceAircraftSources(loadAtlasImage,url),loadBannerArt(loadAtlasImage,url),loadAtlasImage(new URL(bannerManifest.image,url)),loadUltimateImages(url),
 ]);
 await prepareBattleSheet(image);
 return {...data,atlas:image,monsterAtlas,pacificAtlas,pacificManifest:pacific,pacificVehicleSources,referenceGroundSources,referenceAircraftSources,bannerArt,bannerAtlas,bannerManifest};
}

function drawAimReticle(renderer,{x,y,gap,reticleStyle,reticleColor,reticleVariant}){
 const segments=[];
 const line=(ax,ay,bx,by)=>segments.push([{x:x+ax,y:y+ay},{x:x+bx,y:y+by}]);
 const path=(...points)=>{
  for(let i=1;i<points.length;i++)line(...points[i-1],...points[i]);
 };
 const variant=reticleVariant;
 let centerDot=true;
 switch(reticleStyle){
  case 'shotgun': {
   // The four corner segments open outward with the pellet cone.
   const r=gap+8,cut=4+variant*2;
   for(const i of [-1,1])for(const j of [-1,1]){
    path([i*(r-cut-3),j*r],[i*(r-cut),j*r],[i*r,j*(r-cut)],[i*r,j*(r-cut-3)]);
   }
   break;
  }
  case 'smg':
   for(const side of [-1,1]){
    const extent=7+variant*3;
    path([side*(gap+extent),-5],[side*gap,-5],[side*gap,5],[side*(gap+extent),5]);
    line(0,side*(gap+3),0,side*(gap+8));
   }
   break;
  case 'machineGun':
  case 'emplacement': {
   const fixed=reticleStyle==='emplacement',wing=fixed?20:14+variant*2,tick=fixed?7:4;
   for(const side of [-1,1]){
    line(side*gap,0,side*(gap+wing),0);
    line(side*(gap+wing),-tick,side*(gap+wing),tick);
    line(side*(gap+5),-3,side*(gap+5),3);
    line(0,side*(gap+2),0,side*(gap+(fixed?15:9)));
   }
   break;
  }
  case 'cannon':
  case 'penetrator': {
   const longRound=reticleStyle==='penetrator',edge=gap+11,arm=8+variant;
   for(const i of [-1,1])for(const j of [-1,1]){
    if(longRound)path([i*(edge-arm),j*(edge+3)],[i*edge,j*(edge-arm+3)],[i*(edge+arm),j*(edge-arm+3)]);
    else path([i*(edge-arm),j*edge],[i*edge,j*edge],[i*edge,j*(edge-arm)]);
   }
   path([0,-5],[5,0],[0,5],[-5,0],[0,-5]);
   for(const side of [-1,1])line(side*(gap+1),0,side*(gap+5),0);
   centerDot=false;
   break;
  }
  case 'melee':
   for(const side of [-1,1]){
    const outer=gap+8+variant*3;
    path([side*outer,-7],[side*gap,0],[side*outer,7]);
   }
   line(-3,5,3,-5);
   centerDot=false;
   break;
  case 'marksman':
   for(const side of [-1,1]){
    line(side*gap,0,side*(gap+15+variant*3),0);
    line(side*(gap+6),-3,side*(gap+6),3);
    if(variant>0)line(side*(gap+13),-2,side*(gap+13),2);
    line(0,side*gap,0,side*(gap+13));
   }
   break;
  default:
   for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const end=gap+10+2*variant,tick=2+variant;
    line(dx*gap,dy*gap,dx*end,dy*end);
    line(dx*end-dy*tick,dy*end-dx*tick,dx*end+dy*tick,dy*end+dx*tick);
   }
 }
 const c=renderer.ctx,step=renderer.pixelStep??1;
 c.save();c.lineCap='square';
 for(const [a,b] of segments)renderer.line(a,b,RETICLE_INK,Math.max(6,step*3));
 for(const [a,b] of segments)renderer.line(a,b,reticleColor,Math.max(2.5,step));
 if(centerDot){
  const size=Math.max(3,step*2),outline=Math.max(1,step);
  renderer.rect(x-size/2-outline,y-size/2-outline,size+2*outline,size+2*outline,RETICLE_INK);
  renderer.rect(x-size/2,y-size/2,size,size,reticleColor);
 }
 c.restore();
}

/** Native pixel rendering. Simulation x/z is ground position; h is height. */
export class Renderer{
 constructor(canvas,game,assets){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');this.game=game;
  this.camera={x:game.player?.x??(game.width??2600)/2,z:game.player?.z??(game.depth??1140)/2,zoom:1,follow:true,followPlayer:true};
  this.pointer={x:-100,y:-100};this.clock=0;this.boxes=[];this.assets=null;this.drag=null;this.shakeOffset={x:0,y:0};
  this.nuclearZoomSource=null;this.nuclearZoomState=game.state;this.preNuclearZoom=null;
  this.aircraftTrailHistory={calls:new Map()};
  this.armorMuzzles=new Map();
  this.shotMuzzles=new WeakMap();
  this.ready=(assets?Promise.resolve(assets):loadAssets()).then(data=>{this.assets=data;prepareCloudArt();prepareNuclearArt();return this;});
  this.resize();
  canvas.addEventListener('pointermove',event=>{const r=canvas.getBoundingClientRect();this.pointer={x:event.clientX-r.left,y:event.clientY-r.top};if(this.drag){this.camera.x-=(event.clientX-this.drag.x)/this.scale;this.camera.z-=(event.clientY-this.drag.y)/(this.scale*.68);this.drag={x:event.clientX,y:event.clientY};}});
  canvas.addEventListener('pointerleave',()=>{this.pointer={x:-100,y:-100};});
  canvas.addEventListener('pointerdown',event=>{if(event.button===1||event.button===2){event.preventDefault();this.camera.follow=this.camera.followPlayer=false;this.drag={x:event.clientX,y:event.clientY};captureDrag(canvas,event);}});
  canvas.addEventListener('pointerup',()=>{this.drag=null;});canvas.addEventListener('pointercancel',()=>{this.drag=null;});canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',event=>{event.preventDefault();this.adjustZoom(event.deltaY);},{passive:false});
 }
 resize(){
  this.width=Math.max(320,this.canvas.clientWidth||globalThis.innerWidth||1280);this.height=Math.max(240,this.canvas.clientHeight||650);
  this.pixelStep=Math.max(1,Math.floor(this.width/1280));
  this.canvas.width=Math.ceil(this.width/this.pixelStep);this.canvas.height=Math.ceil(this.height/this.pixelStep);
  if(this.canvas.style)this.canvas.style.imageRendering='pixelated';
  this.ctx.imageSmoothingEnabled=false;this.scale=viewportBaseScale(this.width)*this.camera.zoom;
 }
 worldSize(){return {width:this.game.width??2600,depth:this.game.depth??1140};}
 adjustZoom(delta){
  const baseScale=viewportBaseScale(this.width);
  const armor=this.game.config?.mode==='ArmorConflict',largeField=this.game.coalition||armor;
  // The ground center projects at 57% of viewport height.
  const fieldHeight=armor?this.height*.86-48:this.height-62;
  const minZoom=largeField?Math.min(.4,(this.width-36)/(this.game.width*1.07*baseScale),fieldHeight/(this.game.depth*.68*baseScale)):.4;
  this.camera.zoom=clamp(this.camera.zoom*Math.exp(-delta*.001),minZoom,2.15);
 }
 syncNuclearZoom(){
  if(this.nuclearZoomState!==this.game.state){
   if(this.preNuclearZoom!==null)this.camera.zoom=this.preNuclearZoom;
   this.nuclearZoomState=this.game.state;
   this.nuclearZoomSource=null;
   this.preNuclearZoom=null;
  }
  const blast=this.game.effects?.findLast(e=>e.type==='nuclearExplosion'&&e.life>0);
  if(!blast||this.nuclearZoomSource===(blast.sourceId??blast))return;
  this.nuclearZoomSource=blast.sourceId??blast;
  this.preNuclearZoom??=this.camera.zoom;
  this.adjustZoom(NUCLEAR_ZOOM_DELTA);
 }
 perspective(z){return groundPerspective(z,this.worldSize().depth);}
 updateShake(){
  let x=0,y=0,clusterX=0,clusterY=0,maxPixels=8;const state=this.game.state,time=this.game.time??state?.time??0;
  const {x:cameraX,z:cameraZ,zoom}=this.camera,scale=viewportBaseScale(this.width)*zoom,zoomGain=Math.sqrt(zoom);
  if(!state?.paused)for(const e of this.game.effects||[]){
   if(e.type!=='cameraShake'||state?.winner!=null&&!e.allowAfterVictory)continue;const duration=e.duration||.22,age=e.allowAfterVictory?duration-(e.life??duration):time-(e.startedAt??time);if(age<0||age>=duration||e.life<=0)continue;
   let attenuation=zoomGain;
   if(!e.global){
    // Project the impact without the current shake so motion never feeds back into its own strength.
    const sourceZ=e.z??cameraZ,sourceScale=scale*this.perspective(sourceZ);
    const screenX=((e.x??cameraX)-cameraX)*sourceScale,screenY=(sourceZ-cameraZ)*scale*.68-(e.h??0)*sourceScale;
    const distance=Math.hypot(screenX/(this.width*.5),screenY/(this.height*(screenY<0?.57:.43)));
    attenuation*=Math.max(0,1-distance*.55);
   }
   if(attenuation<=0)continue;
   const limit=clamp(e.maxPixels??8,8,14);maxPixels=Math.max(maxPixels,8+(limit-8)*Math.min(1,attenuation));
   const envelope=(1-age/duration)**2,amplitude=Math.min(limit,e.strength||6)*envelope*attenuation,seed=(Number(e.sourceId)||0)*.71;
   const dx=Math.sin(age*117+seed+1.1)*amplitude,dy=Math.cos(age*139+seed+.3)*amplitude*.72;
   if(e.kind==='typhoonBomblet'){clusterX+=dx;clusterY+=dy;}
   else{x+=dx;y+=dy;}
  }
  // Bound the whole bomblet barrage before combining it with heavier impacts.
  const clusterScale=Math.max(1,Math.hypot(clusterX,clusterY)/TYPHOON_RULES.BOMBLET_SHAKE_CAP);
  x+=clusterX/clusterScale;y+=clusterY/clusterScale;
  const length=Math.hypot(x,y);if(length>maxPixels){x*=maxPixels/length;y*=maxPixels/length;}const gain=(this.graphics?.shake??100)/100;this.shakeOffset={x:x*gain,y:y*gain};return this.shakeOffset;
 }
 project(x,z,h=0){if(typeof x==='object'){h=x.h||0;z=x.z||0;x=x.x||0;}const scale=this.scale*this.perspective(z);return {x:this.width*.5+(x-this.camera.x)*scale+(this.shakeOffset?.x||0),y:this.height*.57+(z-this.camera.z)*this.scale*.68-h*scale+(this.shakeOffset?.y||0),scale};}
 worldToScreen(x,z,h=0){return this.project(x,z,h);}
 screenToWorld(x,y,h=0){
  x-=this.shakeOffset?.x||0;y-=this.shakeOffset?.y||0;
  const depth=this.worldSize().depth,k=this.scale;
  let z=(y-this.height*.57+this.camera.z*k*.68+h*k*.83)/(k*(.68-h*.24/depth));
  if(z<0||z>depth)z=(y-this.height*.57+h*k*this.perspective(z))/(k*.68)+this.camera.z;
  return {x:(x-this.width*.5)/(k*this.perspective(z))+this.camera.x,z};
 }
 pickUnit(x,y,{enemiesOnly=false,playerTeam=this.game.player?.team}={}){for(let i=this.boxes.length-1;i>=0;i--){const b=this.boxes[i],u=b.unit;if(u.hp<=0||u.state==='death'||u.state==='ride'||enemiesOnly&&u.team===playerTeam||!this.replayView&&!detectable(this.game,u))continue;if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return u;}return null;}
 aimWorldAt(x,y){
  const player=this.game.player;
  if(isBannerAssaultUnit(player))return this.screenToWorld(x,y);
  if(player?.cannon&&(player.kind==='tank'||this.game.isDeployedArmor?.(player))){
   return this.vehicleAimAt(player,x,y);
  }
  return this.screenToWorld(x,y,65);
 }
 vehicleAimAt(vehicle,x,y){
  const actor=vehicle.cannon,kind=vehicleAimKind(actor.weapon),arc=VEHICLE_AIM_RULES[kind];
  if(!arc)return this.screenToWorld(x,y,65);
  const {DEPTH_SCALE}=VEHICLE_AIM_RULES;
  const bore=(facing,angle=0)=>{
   const dx=facing*Math.cos(angle),dz=Math.sin(angle)/DEPTH_SCALE,length=Math.hypot(dx,dz);
   const axis={facing,dx:dx/length,dz:dz/length};
   if(vehicle.referenceGroundModel){
    return referenceGroundBore(vehicle,vehicle.referenceGroundModel,'cannon',axis,this.game.time??0,DEPTH_SCALE);
   }
   if(kind==='tank')return tankBoreGeometry(vehicle,vehicle.supportFaction,axis);
   if(kind==='zbl')return zblCanisterBore({...vehicle,hullFacing:vehicle.direction},axis);
   const root={x:actor.x,z:actor.z,h:actor.muzzleHeight},reach=actor.muzzleForward;
   return {root,cannon:{x:root.x+axis.dx*reach,z:root.z+axis.dz*reach,h:root.h}};
  };
  const right=bore(1).root,left=bore(-1).root,raw=this.screenToWorld(x,y,right.h);
  const centerX=kind==='zbl'?(right.x+left.x)/2:vehicle.x;
  const facing=Math.sign(raw.x-centerX)||actor.facing||1,root=facing===1?right:left;
  const origin=this.project(root),forward=(x-origin.x)*facing;
  if(forward<=0||(raw.x-root.x)*facing<=0)return raw;

  // The screen bore is a chord through the projected pivot and muzzle.
  // Invert that chord instead of projecting a ground or infantry-height target.
  const screenPitch=angle=>{
   const tip=this.project(bore(facing,angle).cannon);
   return Math.atan2(tip.y-origin.y,(tip.x-origin.x)*facing);
  };
  const requested=Math.atan2(y-origin.y,forward),radians=Math.PI/180;
  let low=-arc.UP*radians,high=arc.DOWN*radians;
  const min=screenPitch(low),max=screenPitch(high);
  let angle;
  if(requested<min||requested>max){
   // Leave out-of-arc input beyond the stop so the simulation owns clamping.
   const stop=requested<min?low:high;
   angle=stop+requested-(requested<min?min:max);
  }else{
   for(let i=0;i<24;i++){
    const mid=(low+high)/2;
    if(screenPitch(mid)<requested)low=mid;else high=mid;
   }
   angle=(low+high)/2;
  }
  const slope=Math.tan(clamp(angle,-Math.PI/2+1e-5,Math.PI/2-1e-5))/DEPTH_SCALE;
  if((kind==='tank'||kind==='bradley'||kind==='bmpt')&&requested>=min&&requested<=max){
   // The side-view bore is a screen chord. Solve for its world endpoint at
   // the cursor's X, then preserve the height needed to meet the chord.
   const relativeX=x-this.width*.5-(this.shakeOffset?.x||0);
   const worldForward=depth=>((relativeX/(this.scale*this.perspective(depth)))+this.camera.x-root.x)*facing;
   const worldPoint=distance=>({x:root.x+facing*distance,z:root.z+slope*distance});
   let near=0,far=Math.max(worldForward(0),worldForward(this.worldSize().depth));
   for(let i=0;i<27;i++){
    const midpoint=(near+far)/2;
    if((this.project(worldPoint(midpoint)).x-x)*facing<0)near=midpoint;else far=midpoint;
   }
   const point=worldPoint((near+far)/2),ground=this.project(point);
   return {...point,cannonReticleHeight:(ground.y-y)/ground.scale};
  }
  return {x:raw.x,z:root.z+(raw.x-root.x)*facing*slope};
 }
 snap(v){const step=this.pixelStep;return step===1?Math.round(v):Math.round(v/step)*step;}
 rect(x,y,w,h,color){
  const c=this.ctx,d=this.pixelStep;c.fillStyle=color;
  if(d===1)c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
  else c.fillRect(Math.round(x/d)*d,Math.round(y/d)*d,Math.max(1,Math.round(w/d))*d,Math.max(1,Math.round(h/d))*d);
 }
 line(a,b,color,width=1){
  const c=this.ctx,d=this.pixelStep;c.strokeStyle=color;c.lineWidth=Math.max(d,width);c.beginPath();
  c.moveTo(Math.round(a.x/d)*d,Math.round(a.y/d)*d);c.lineTo(Math.round(b.x/d)*d,Math.round(b.y/d)*d);c.stroke();
 }
 poly(points,fill,stroke,weight=this.pixelStep){const c=this.ctx,d=this.pixelStep;c.beginPath();
  for(let i=0;i<points.length;i++){
   const p=points[i],x=Math.round(p.x/d)*d,y=Math.round(p.y/d)*d;
   if(i)c.lineTo(x,y);else c.moveTo(x,y);
  }
  c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=Math.max(weight,this.pixelStep);c.stroke();}}
 groundRect(x,z,w,d,fill,stroke){this.poly([this.project(x-w/2,z-d/2),this.project(x+w/2,z-d/2),this.project(x+w/2,z+d/2),this.project(x-w/2,z+d/2)],fill,stroke);}
 spriteManifest(key){return key.startsWith('BrokenBanner/')?this.assets?.bannerManifest:key.startsWith('Pacific/')?this.assets?.pacificManifest:this.assets;}
 frame(key,anim='idle',time=0,rate=1,progress){
  const data=this.spriteManifest(key),actions=data?.animations?.[key],sequence=actions?.[anim]||actions?.idle;if(!sequence?.length)return null;
  const fps=this.assets?.animationFPS?.[anim]||({idle:8,walk:24,run:30,fire:32,reload:24,melee:24,wounded:12,death:24,heal:16,victory:18,ride:8,grenade:24,crouch:8})[anim]||12;
  let index=Number.isFinite(progress)?Math.min(sequence.length-1,Math.floor(clamp(progress,0,1)*sequence.length)):Math.floor(Math.max(0,time)*fps*rate);
  if(!Number.isFinite(progress))index=anim==='death'?Math.min(sequence.length-1,index):index%sequence.length;return data.frames[sequence[index]];
 }
 spriteTexture(key,frame){
  return frameTexture(key.startsWith('BrokenBanner/')?this.assets.bannerAtlas:key.startsWith('Pacific/')?this.assets.pacificAtlas:this.assets.atlas,frame);
 }
 sprite(key,anim,time,x,z,h=0,size=2,facing=1,alpha=1,rate=1,progress,heightSize=size){
  const frame=this.frame(key,anim,time,rate,progress);if(!frame)return null;
  const p=this.project(x,z,h),sx=Math.max(.25,size*p.scale),sy=Math.max(.25,heightSize*p.scale),c=this.ctx;
  const left=this.snap(p.x-(facing<0?frame.w-frame.px:frame.px)*sx),top=this.snap(p.y-frame.py*sy);
  if(left+frame.w*sx<0||left>this.width||top+frame.h*sy<0||top>this.height)return null;
  const src=this.spriteTexture(key,frame);
  c.save();c.globalAlpha=alpha;c.translate(this.snap(p.x),this.snap(p.y));c.scale(facing<0?-sx:sx,sy);c.drawImage(src.image,src.x,src.y,frame.w,frame.h,-frame.px,-frame.py,frame.w,frame.h);c.restore();
  return {x:left,y:top,w:frame.w*sx,h:frame.h*sy};
 }
 monsterSprite(u,anim,time,origin,alpha,gait,progress){
  const frame=monsterSpriteFrame(u.monsterVariant,anim,time,{gait,progress}),c=this.ctx;
  const scale=Math.max(.25,MONSTER_SPRITE_SCALE*origin.scale),facing=u.facing<0?-1:1;
  c.save();c.globalAlpha=alpha;c.translate(this.snap(origin.x),this.snap(origin.y));const height=scale*monsterStanceHeight(u,this.game.time);
  c.scale(scale*facing,height);
  const tex=frameTexture(this.assets.monsterAtlas,frame);
  c.drawImage(tex.image,tex.x,tex.y,frame.w,frame.h,-frame.px,-frame.py,frame.w,frame.h);
  c.restore();
  const [left,top,right,bottom]=MONSTER_ART_BOUNDS[u.monsterVariant];
  return {x:origin.x+(facing<0?-right:left)*scale,y:origin.y+top*height,w:(right-left)*scale,h:(bottom-top)*height};
 }
 shadow(x,z,w=42,d=13){
  if(this.graphics?.shadows===false)return;
  const {dusk,soft}=skyFrame(this.game);
  x+=w*.32*dusk;w*=1+.66*dusk;d*=1+.22*dusk;
  const p=this.project(x,z);
  this.rect(p.x-w*p.scale/2,p.y-2*p.scale,w*p.scale,d*p.scale,shadeAlpha('#142b31aa',soft));
  this.rect(p.x-w*p.scale*.35,p.y,w*p.scale*.7,d*p.scale*.7,shadeAlpha('#11262c88',soft));
 }
 groundVehicleShadow(v,w,d,style,footing){return drawGroundVehicleShadow(this,v,w,d,style,footing);}
 worldBoundsVisible(x,z,halfWidth,halfDepth,low,high,offsetX=0,offsetY=0){
  const a=this.project(x-halfWidth,z-halfDepth,high),b=this.project(x+halfWidth,z-halfDepth,high);
  const c=this.project(x-halfWidth,z+halfDepth,low),d=this.project(x+halfWidth,z+halfDepth,low);
  const pad=this.pixelStep+2;
  return Math.max(b.x,d.x)+offsetX>=-pad&&Math.min(a.x,c.x)+offsetX<=this.width+pad
   &&c.y+offsetY>=-pad&&a.y+offsetY<=this.height+pad;
 }
 effectParticleStep(){
  const settings=this.graphics;
  if(!settings)return this.camera?.zoom<.72?2:1;
  const q=Math.max(0,settings.effects-(this.detailDrop||0));
  return q===0?3:q===1||q===2&&this.camera?.zoom<.72?2:1;
 }
 drawEnvironmentLayer(){
  if(this.game.training)return drawTrainingGround(this);
  if(cachedGround(this))return;
  if(!this.game.map?.layout){this.environment();return;}
  const {x,z}=this.camera,{x:shakeX,y:shakeY}=this.shakeOffset;
  const {width,depth}=this.worldSize();
  const view=[this.game.map,this.game.state,this.game.rearDefenses,width,depth,this.width,this.height,this.pixelStep,this.scale,x,z,shakeX,shakeY,this.graphics?.scene];
  // Rebuild only when a view persists. A following or shaken camera continues to render directly.
  if(!this.environmentView?.every((value,index)=>value===view[index])){
   this.environmentView=view;
   this.environmentLayerValid=false;
   this.environment();
   return;
  }
  const pits=(this.game.covers||[]).filter(cover=>cover.terrainSolid&&terrainIsPit(cover));
  if(pits.length!==this.environmentPits?.length||pits.some((pit,index)=>pit!==this.environmentPits[index]))this.environmentLayerValid=false;
  const layer=this.environmentLayer??=outlineLayer();
  const ctx=layer?.getContext('2d');
  if(!ctx){this.environment();return;}
  if(!this.environmentLayerValid){
   layer.width=this.canvas.width;
   layer.height=this.canvas.height;
   const main=this.ctx;
   ctx.setTransform(1/this.pixelStep,0,0,1/this.pixelStep,0,0);
   ctx.imageSmoothingEnabled=false;
   try{this.ctx=ctx;this.environment();}finally{this.ctx=main;}
   this.environmentPits=pits;
   this.environmentLayerValid=true;
  }
  this.ctx.drawImage(layer,0,0,layer.width*this.pixelStep,layer.height*this.pixelStep);
 }
 environment(){
  if(drawBattlefieldGround(this,this.game.map,this.game))return;
  const c=this.ctx,{width,depth}=this.worldSize(),mi=((this.game.map?.id??1)-1)%8;
  this.rect(0,0,this.width,this.height,SKY[mi]);
  const far=this.project(0,0),near=this.project(width,depth);
  this.groundRect(width/2,depth/2,width,depth,FLOOR[mi],'#718177');
  // Deterministic hand-laid tile joints, chips and dither marks. These are new
  // canvas-native pixel tiles and never sample the old game's backdrop.
  for(let z=0;z<=depth;z+=80)this.line(this.project(0,z),this.project(width,z),'#263b40');
  for(let x=0;x<=width;x+=120)this.line(this.project(x,0),this.project(x,depth),'#293e42');
  for(let x=40;x<width;x+=117)for(let z=36;z<depth;z+=91){const p=this.project(x+(z%3)*4,z),shade=(x+z)%4?'#78827833':'#142d363d';this.rect(p.x,p.y,8*p.scale,2*p.scale,shade);if((x+z)%7<2)this.rect(p.x+10,p.y+4,3,2,'#9a967344');}
  // Brick-and-steel back wall: six-pixel highlights, ducts and inset lamps.
  for(let x=0;x<width;x+=128){
   const a=this.project(x,-25),b=this.project(x+128,-25),ta=this.project(x,-25,172),tb=this.project(x+128,-25,172);
   this.poly([a,b,tb,ta],mi%3===0?'#34484c':mi%3===1?'#494a43':'#3b454c','#132c34');
   for(let h=25;h<170;h+=24)this.line(this.project(x,-25,h),this.project(x+128,-25,h),'#22383e');
   for(let h=10;h<170;h+=48)this.line(this.project(x+64,-25,h),this.project(x+64,-25,h+24),'#21383e');
   this.line(this.project(x+2,-25),this.project(x+2,-25,172),'#6b7970',3);
   const pipe=this.project(x+12,-26,151);this.rect(pipe.x,pipe.y,(b.x-a.x)-17,5*pipe.scale,'#172f38');this.rect(pipe.x,pipe.y, (b.x-a.x)-17,2*pipe.scale,'#6a7870');
   if((x/128+mi)%3===0){const light=this.project(x+86,-23,134);this.rect(light.x-9,light.y-5,18,11,'#142a32');this.rect(light.x-6,light.y-2,12,4,'#c4a56b');this.rect(light.x-3,light.y+3,6,12,'#8c855229');}
   if(mi%2===1){const p=this.project(x+90,-24,60);this.rect(p.x-9,p.y-14,18,28,'#1a3038');this.rect(p.x-5,p.y-11,10,2,'#806f4e');}
  }
  // Rails and individually drawn sleepers reinforce the two ground axes.
  for(const z of [depth*.22,depth*.78]){
   this.line(this.project(0,z-11),this.project(width,z-11),'#8b8e7e',2);this.line(this.project(0,z+10),this.project(width,z+10),'#182e36',4);
   for(let x=25;x<width;x+=65){this.line(this.project(x,z-19),this.project(x,z+19),'#182e36',5);this.line(this.project(x+3,z-18),this.project(x+3,z+19),'#5b6254',2);}
  }
  if(this.game.rearDefenses?.length){
   for(const rear of this.game.rearDefenses){const baseWidth=rear.team===0?rear.frontX:width-rear.frontX;this.groundRect(rear.team===0?baseWidth/2:width-baseWidth/2,depth/2,baseWidth,depth,rear.team===0?'#37778320':'#c38d4920');
    for(let z=35;z<depth;z+=44){const p=this.project(rear.frontX,z);this.rect(p.x-2,p.y,4,7,TEAM[rear.team]+'66');}
   }
  }else{this.groundRect(115,depth/2,230,depth,'#37778316');this.groundRect(width-115,depth/2,230,depth,'#c38d4916');}
  for(let x=25;x<width;x+=80)for(const z of [12,depth-12])this.groundRect(x,z,32,4,'#b9a367');
  this.line(this.project(0,0),this.project(width,0),'#7f8980',2);this.line(this.project(0,depth),this.project(width,depth),'#8f9988',3);
 }
 cover(o){
  if(o.terrainSolid){
   // Allow for roof details, painted outlines and front-facing signs.
   if(this.worldBoundsVisible(o.x,o.z,o.w/2+24,o.d/2+24,-25,Math.max(152,(o.h||65)+76)))return drawArchitecture(this,o);
   return;
  }
  if(o.type==='pk'){
   const marker=this.project(o.mountX??o.x,o.mountZ??o.z),s=marker.scale;
   this.rect(marker.x-13*s,marker.y+4*s,26*s,2*s,TEAM[o.team]+'77');
   this.rect(marker.x-15*s,marker.y,2*s,6*s,TEAM[o.team]+'77');this.rect(marker.x+13*s,marker.y,2*s,6*s,TEAM[o.team]+'77');
   if(!o.owner){this.shadow(o.x,o.z,55,16);this.sprite('PK','idle',this.clock,o.x,o.z,0,2.4,o.team===1?-1:1);}
   else {
    const hinge=this.project(o.x,o.z,44);
    for(const offset of [-29,0,29]){
     const foot=this.project(o.x+offset,o.z+10),s=foot.scale;
     this.line(hinge,foot,'#121b20',5*s);
     this.line(hinge,foot,offset===0?'#879488':'#506064',3*s);
     this.rect(foot.x-7*s,foot.y-2*s,14*s,5*s,'#141e21');
     this.rect(foot.x-5.5*s,foot.y-2*s,11*s,3*s,'#748075');
    }
    this.rect(hinge.x-5*hinge.scale,hinge.y-3*hinge.scale,10*hinge.scale,6*hinge.scale,'#1a252a');
    this.rect(hinge.x-3.5*hinge.scale,hinge.y-2*hinge.scale,7*hinge.scale,3*hinge.scale,'#93a091');
   }
   return;
  }
  const width=o.w||100,depth=o.d||70;
  this.shadow(o.x,o.z,width*1.05,depth*.34);
  const key=o.type==='sandbag'?'Sandbag':'Crate',f=this.frame(key);if(!f)return;
  const p=this.project(o.x,o.z+depth*.22),s=width*p.scale/54;
  drawCoverBody(this,o,p,f,s);
  if(o.team!=null&&!this.cinema){const edge=this.project(o.x,o.z+depth/2),scale=edge.scale;this.rect(edge.x-16*scale,edge.y+3*scale,32*scale,2*scale,TEAM[o.team]);}
  if(o.rearDefense&&o.type==='sandbag'&&Number.isFinite(o.hp)){
   const ratio=clamp(o.hp/(o.maxHp||1500),0,1),bar=this.project(o.x,o.z,51),scale=bar.scale;
   if(!this.cinema){this.rect(bar.x-23*scale,bar.y-4*scale,46*scale,5*scale,'#10272c');
   this.rect(bar.x-21*scale,bar.y-3*scale,42*ratio*scale,3*scale,ratio>.35?TEAM[o.team]:'#e1a65e');}
   if(ratio<.8){for(let i=0;i<Math.ceil((1-ratio)*7);i++)this.rect(p.x+((i*17)%43-21)*p.scale,p.y-(10+(i*7)%19)*p.scale,4*p.scale,2*p.scale,'#3c3e32');}
   const player=this.game.player;if(!this.cinema&&player&&Math.hypot(player.x-o.x,player.z-o.z)<170&&ratio<1){this.ctx.font=`${Math.max(8,Math.round(10*scale))}px Consolas`;this.ctx.textAlign='center';this.ctx.fillStyle='#d2cbaa';this.ctx.fillText(Math.ceil(o.hp)+' / '+(o.maxHp||1500),this.snap(bar.x),this.snap(bar.y-9*scale));}
  }
  if(o.rearDefense&&o.defenseSegment===0)this.defenseFlag(o);
 }
 defenseFlag(o){
  const facing=o.team===1?-1:1,x=o.x-facing*103,z=o.z;
  if(this.game?.scene&&this.graphics&&!this.game.training)return movingFlag(this,x,z,84,facing,37,21,TEAM[o.team],z);
  const foot=this.project(x,z),top=this.project(x,z,84),s=top.scale,color=TEAM[o.team];
  this.line(foot,top,'#1a2930',5*s);this.line({x:foot.x+2*s,y:foot.y},{x:top.x+2*s,y:top.y},'#a5a98c',2*s);
  const outward=facing>0?1:-1,w=32*s,h=19*s,left=outward>0?top.x:top.x-w;
  this.rect(left,top.y+3*s,w,h,color);
  this.rect(left+3*s,top.y+6*s,w-6*s,3*s,'#e0dcb599');
  this.rect(outward>0?top.x+w-7*s:left,top.y+h-s,7*s,5*s,'#20343b');
  for(const inset of [5,11,17,23]){
   const seamX=top.x+outward*inset*s;
   this.rect(seamX,top.y+h*.73,2*s,2*s,'#142829a8');
  }
 }
 supply(o){
  if(this.game?.scene&&this.graphics&&!this.game.training)return depotArt(this,o,TEAM[o.team]);
  const p=this.project(o.x,o.z),s=p.scale,col=TEAM[o.team];
  const tile=(x,y,w,h,color)=>this.rect(p.x+x*s,p.y+y*s,w*s,h*s,color);
  this.groundRect(o.x,o.z,100,72,'#152d3299',col+'77');
  const lid=[[-34,-32],[-26,-41],[25,-41],[34,-32],[31,-26],[-31,-26]];
  this.poly(lid.map(([x,y])=>({x:p.x+x*s,y:p.y+y*s})),'#8e9a84','#10191d');
  tile(-32,-32,64,31,'#121b20');
  tile(-29,-30,58,25,'#586553');
  tile(-27,-29,54,3,'#a0aa89');
  tile(-27,-8,54,3,'#303b36');
  tile(-19,-39,38,2,'#c2c6a5');
  tile(-12,-37,24,3,'#566451');
  for(const x of [-25,22]){
   tile(x,-27,4,18,'#242c28');
   tile(x+1,-26,2,14,'#aeb38e');
  }
  for(const x of [-17,14])for(const y of [-23,-18,-13])tile(x,y,5,2,'#303d39');
  tile(-9,-25,18,16,'#172629');
  tile(-7,-24,14,1,'#909b84');
  tile(-2,-22,4,10,col);tile(-5,-19,10,4,col);
  for(const x of [-28,23]){
   tile(x,-5,6,5,'#111d20');tile(x+1,-5,4,1,'#7e8871');
  }
  if(this.cinema)return;
  const text=this.project(o.x,o.z,58);this.ctx.font=`${Math.max(10,Math.round(12*s))}px Consolas`;
  this.ctx.textAlign='center';this.ctx.fillStyle=col;this.ctx.fillText(this.controlsFor?.('补给 · F')??'补给 · F',this.snap(text.x),this.snap(text.y));
 }
 aimPose(u){
  const size=INFANTRY_SPRITE_SCALE,h=(u.h||0)+(u.prone?9:23-(u.crouched&&!u.moving?7:0))*size*weaponHeightScale(u),p=this.project(u.x,u.z,h),s=Math.max(.25,size*p.scale),facing=u.facing||1;
  const target=this.pointer?.x>=0&&this.pointer.y>=0&&u===this.game.player?this.pointer:this.project(u.aimX??u.x+facing*400,u.aimZ??u.z,65);
  const weapon=u.mounted?'PK':u.weapon,heavyMuzzle=heavyWeaponMuzzles[weapon];
  const wm=heavyMuzzle?{x:heavyMuzzle,y:35}:this.assets?.weaponMuzzles?.[weapon]||{x:62,y:35},mx=wm.x-30,my=wm.y-35;
  const angle=Math.atan2(target.y-p.y,(target.x-p.x)*facing)-Math.atan2(my,mx);
  return {p,s,h,facing,angle,muzzle:{x:p.x+(Math.cos(angle)*mx-Math.sin(angle)*my)*s*facing,y:p.y+(Math.sin(angle)*mx+Math.cos(angle)*my)*s}};
 }
 arms(u,weapon,anim){
  // The support hand and near sleeve are above the independently aimed gun.
  if(weapon==='Gatling')this.gatling(u);
  else if(weapon==='HeavyFlamethrower')drawHeavyFlameArms(this,u);
  else if(weapon==='HeavyRPG')drawHeavyRpgArms(this,u);
  let armAnim='idle',progress;
  if(u.reloadTime>0){armAnim='reload';progress=1-u.reloadTime/(u.reloadDuration||u.reloadTime);}
  else if(Number.isFinite(u.lastShotAt)){const age=Math.max(0,(this.game.time??0)-u.lastShotAt),duration=Math.min(.18,(u.shotInterval||.2)*.9);if(age<duration){armAnim='fire';progress=age/duration;}}
  const key=`${u.faction}/Arms/${weapon}`,f=this.frame(key,armAnim,u.animTime||0,1,progress);if(!f)return;
  const {p,s,facing,angle}=this.aimPose(u),c=this.ctx,src=this.spriteTexture(key,f);c.save();c.translate(this.snap(p.x),this.snap(p.y));c.scale(facing*s,s);c.rotate(angle);c.drawImage(src.image,src.x,src.y,f.w,f.h,-f.px,-f.py,f.w,f.h);c.restore();
  if(u.shield&&u.prone){
   const q=this.project(u.x+facing*31,u.z),k=q.scale;
   this.rect(q.x-15*k,q.y-19*k,30*k,19*k,'#18252e');this.rect(q.x-12*k,q.y-16*k,24*k,12*k,'#38555e');
   this.rect(q.x-10*k,q.y-14*k,20*k,3*k,'#82b3b1');
  }else if(u.shield){const q=this.project(u.x+facing*18,u.z,12),w=20*p.scale,h=49*p.scale;this.rect(q.x-w/2,q.y-h,w,h,'#263e49');this.rect(q.x-w/2+3,q.y-h+5,w-6,11*p.scale,'#82b3b1');}
 }
 heavyArmor(u,dead=false){
  const p=this.project(u.x,u.z,u.h||0),s=p.scale*INFANTRY_SPRITE_SCALE,c=this.ctx;c.save();c.translate(this.snap(p.x),this.snap(p.y));c.scale((u.facing||1)*s*HEAVY_INFANTRY_WIDTH_SCALE,s*HEAVY_INFANTRY_HEIGHT_SCALE);
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);};
  if(dead||u.state==='wounded'){r(-10,11,22,9,'#182b30');r(-8,12,17,5,'#849184');r(-7,12,12,2,'#b2b9a0');r(-12,16,3,5,TEAM[u.team]);c.restore();return;}
  const bob=u.moving?Math.sin(this.clock*(u.running?13:9))*.6:0,crouch=u.crouched&&!u.moving?7:0;c.translate(0,bob+crouch);
  // Broad ceramic shoulders, full visor and overlapping thigh plates.
  r(-15,-9,9,12,'#14252c');r(-14,-8,8,7,'#8b9b88');r(5,-9,9,12,'#14252c');r(6,-8,7,7,'#8b9b88');r(-10,-8,19,19,'#263b3b');r(-8,-7,15,12,'#7b8d7d');r(-7,-6,13,3,'#bdc5a6');r(-6,-1,11,2,'#344f49');r(-2,2,4,2,TEAM[u.team]);r(-8,7,16,4,'#a3a68a');
  r(-13,-26,24,16,'#15262b');r(-10,-28,18,4,'#94a48e');r(-12,-24,22,7,'#647e76');r(-10,-21,18,5,'#172e35');r(-9,-20,16,2,'#e2c77f');r(-11,-15,20,5,'#b3b59b');r(-8,-13,14,3,'#304b4b');for(const x of [-5,-1,3])r(x,-13,2,3,'#81958a');
  r(-17,-5,7,18,'#233a39');r(-16,-4,5,2,'#d1bb72');r(-15,1,3,10,'#a89052');
  const stride=u.moving?Math.sin(this.clock*(u.running?13:9))*3:0;for(const [x,y]of [[-9-stride,15],[1+stride,14]]){r(x-2,y-1,9,10,'#1b3033');r(x-1,y,7,7,'#9ca78f');r(x,y+1,5,2,'#c5c9a9');}
  c.restore();
 }
 gatling(u){
  const {p,s,facing,angle}=this.aimPose(u),c=this.ctx;c.save();c.translate(this.snap(p.x),this.snap(p.y));c.scale(facing*s,s);c.rotate(angle);
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);},firing=(this.game.time??0)-(u.lastShotAt??-100)<.12,reload=u.reloadTime>0?1-u.reloadTime/(u.reloadDuration||u.reloadTime):0;
  r(-21,-2,14,7,'#14282e');r(-19,-1,11,4,'#c3c5a7');r(-9,-7,23,15,'#10262d');r(-7,-5,19,11,'#576f6d');r(-6,-5,16,2,'#a8b5a0');r(8,-3,5,8,'#b0baa3');
  r(12,-7,43,14,'#14282e');for(let i=0;i<6;i++){const y=-5+i*2,spin=Math.sin((firing?this.clock*90:0)+i*TAU/6);r(13,y,41,1,spin>.2?'#bfccb3':spin<-.3?'#364f53':'#7a9290');}for(const x of [18,36,51]){r(x,-7,3,14,'#1a3037');r(x,-5,1,10,'#9bada0');}r(54,-6,2,12,'#8f9f92');
  r(-13,9,16,14,'#182b2d');r(-11,10,12,11,'#806a41');r(-11,10,12,3,'#a89059');
  r(-10,11,10,1,'#e4c482');r(-11,13,12,1,'#433b2f');r(-11,14,2,6,'#b49b63');
  for(const y of [15,18]){r(-8,y,8,2,'#544932');r(-8,y,7,1,'#ac9357');}
  for(const x of [-10,-2]){r(x,12,2,4,'#343737');r(x,12,1,2,'#d7d9bf');}
  for(let i=0;i<5;i++){r(-8+i*2,6-i*.7,2,5,'#8f7249');r(-8+i*2,6-i*.7,1,4,'#dfb565');r(-8+i*2,6-i*.7,1,2,'#f0d797');}
  r(-5,-13,12,4,'#182e32');r(-5,-12,3,7,'#7f958b');r(4,-12,3,7,'#7f958b');r(-13,-2,7,5,'#d5d2b3');r(3,6,8,4,'#cfccb0');
  r(-6,-3,9,1,'#c1c3aa');r(-6,1,7,1,'#314549');
  for(const x of [0,6,11]){r(x,-3,2,2,'#27353a');r(x,-3,1,1,'#abb6a0');}
  for(const x of [18,36,51])r(x+1,-5,1,3,'#cad0b7');
  if(reload){r(-8,-8,18,3,'#d3c8a0');r(-11+Math.sin(reload*Math.PI)*8,-14,7,5,'#ddd7b9');r(-10,16,13,5,'#b69c60');}
  c.restore();
 }
 forcefield(u,box){
  const ratio=clamp(u.forcefield.hp/u.forcefield.maxHp,0,1);
  const pad=Math.max(3,Math.min(12,box.w*.07)),left=box.x-pad,right=box.x+box.w+pad,top=box.y-pad,bottom=box.y+box.h+pad;
  if(right<0||left>this.width||bottom<0||top>this.height)return;
  const bevelX=(right-left)*.18,bevelY=(bottom-top)*.18;
  const points=[{x:left+bevelX,y:top},{x:right-bevelX,y:top},{x:right,y:top+bevelY},{x:right,y:bottom-bevelY},
   {x:right-bevelX,y:bottom},{x:left+bevelX,y:bottom},{x:left,y:bottom-bevelY},{x:left,y:top+bevelY}];
  this.poly(points,'#59d4c80f','#82dddd77');
  const edge=Math.max(1,this.pixelStep);
  const impactAge=this.game.time-(u.forcefield.hitAt??-Infinity);
  if(impactAge>=0&&impactAge<.14){
   const c=this.ctx;
   c.save();c.globalAlpha=(1-impactAge/.14)**2;
   this.poly(points,'#89e7e84d','#e4fff6');
   c.restore();
  }
  this.line(points[6],points[7],'#7adbc880',edge);
  this.line(points[1],points[2],'#b6faf0',edge);
  const width=Math.min(48,box.w*.78),x=box.x+(box.w-width)/2,y=bottom+edge;
  this.rect(x-edge,y-edge,width+edge*2,edge*3,'#142c35');
  this.rect(x,y,width*ratio,edge,'#7bd9d4');
 }
 outlinedUnitArt(unit,draw,armor=false){
  const opacity=allOutAttackOutlineOpacity(unit,this.game.time??0,this.game.state?.winner);
  if(!opacity)return draw(this);
  const p=this.project(unit.x,unit.z,unit.h||0),step=this.pixelStep||1,margin=step*4;
  const side=(armor?420:190)*p.scale,high=(armor?245:192)*p.scale,low=(armor?86:100)*p.scale;
  const left=Math.floor(Math.max(p.x-side-margin,-margin)/step)*step;
  const top=Math.floor(Math.max(p.y-high-margin,-margin)/step)*step;
  const right=Math.ceil(Math.min(p.x+side+margin,this.width+margin)/step)*step;
  const bottom=Math.ceil(Math.min(p.y+low+margin,this.height+margin)/step)*step;
  const w=(right-left)/step,h=(bottom-top)/step;
  if(w<=0||h<=0)return draw(this);
  let layers=this.allOutAttackLayers;
  if(!layers){
   const art=outlineLayer(),mask=outlineLayer();
   const artCtx=art?.getContext('2d'),maskCtx=mask?.getContext('2d');
   if(!artCtx||!maskCtx)return draw(this);
   this.allOutAttackLayers=layers={art,mask,artCtx,maskCtx};
  }
  const {art,mask,artCtx,maskCtx}=layers,main=this.ctx;
  for(const layer of [art,mask]){
   if(w>layer.width)layer.width=Math.ceil(w/64)*64;
   if(h>layer.height)layer.height=Math.ceil(h/64)*64;
  }
  artCtx.setTransform(1,0,0,1,0,0);artCtx.clearRect(0,0,w,h);artCtx.imageSmoothingEnabled=false;
  artCtx.setTransform(1/step,0,0,1/step,-left/step,-top/step);
  // Capture only the subject's art, with its current weapon pose. Shadows are
  // still painted on the main surface underneath it; bars and effects follow.
  const surface=Object.create(this);surface.ctx=artCtx;
  surface.groundVehicleShadow=(...args)=>this.groundVehicleShadow(...args);
  const result=draw(surface);
  maskCtx.clearRect(0,0,w,h);maskCtx.imageSmoothingEnabled=false;
  const edge=Math.min(2,Math.max(1,Math.round(p.scale*1.25/step)));
  for(const [dx,dy] of [[edge,0],[-edge,0],[0,edge],[0,-edge]])
   maskCtx.drawImage(art,0,0,w,h,dx,dy,w,h);
  maskCtx.globalCompositeOperation='source-in';
  maskCtx.fillStyle='#ff4249';maskCtx.fillRect(0,0,w,h);
  maskCtx.globalCompositeOperation='destination-out';
  maskCtx.drawImage(art,0,0,w,h,0,0,w,h);
  maskCtx.globalCompositeOperation='source-over';
  main.save();main.globalAlpha*=opacity;main.drawImage(mask,0,0,w,h,left,top,w*step,h*step);main.restore();
  main.drawImage(art,0,0,w,h,left,top,w*step,h*step);
  return result;
 }
 unit(u){
  if(u.state==='ride')return;
  if(u.kind==='tank'){this.abramsTank(u);return;}
  const dead=u.hp<=0||u.state==='death',monster=u.kind==='monster';
  const variant=monster?monsterProfile(u):undefined;
  const opacity=dead?remainsOpacity(u.deadTime??0,corpseDuration(u)):1;
  if(opacity<=0)return;
  let anim=dead?'death':u.crouched&&!u.moving?'crouch':u.anim||u.state||'idle';if(anim==='mounted')anim='idle';
  const heavy=u.supportRole==='heavy',faction=u.faction||'Normal',weapon=u.mounted?'PK':u.weapon;
  const pose=u.kind==='human'?infantrySpritePose(u,this.game.time??0,heavy?this.game.faction?.(u.team):undefined,this.game.depth,false):null;
  const bodyPose=pose&&this.spriteManifest(pose.key)?.animations?.[pose.key]?pose:null;
  const layered=bodyPose?.layered??(!dead&&!monster&&u.faction!=='Bandit'&&weapon!=='Blade'&&AIMED_ANIMATIONS.includes(anim));
  let heavyKey=bodyPose?.heavyKey??null;
  if(heavy&&!bodyPose){
   const own=`${faction}/HeavyBody`;
   if(this.spriteManifest(own)?.animations?.[own])heavyKey=own;
   else{
    const team=`${this.game.faction?.(u.team)}/HeavyBody`;
    if(this.spriteManifest(team)?.animations?.[team])heavyKey=team;
   }
  }
  const key=bodyPose?.key??(heavy?heavyKey||'Normal/Body':monster?'Monster':layered?`${faction}/Body`:`${faction}/${u.faction==='Bandit'?'Blade':weapon}`);
  const groundScale=variant?.widthScale??(heavy?HEAVY_INFANTRY_WIDTH_SCALE:1),c=this.ctx;
  const bodyWidth=bodyPose?.scaleX??(monster?2.65*groundScale:INFANTRY_SPRITE_SCALE*groundScale);
  const bodyHeight=bodyPose?.scaleY??(variant?2.65*variant.heightScale:heavy?INFANTRY_SPRITE_SCALE*HEAVY_INFANTRY_HEIGHT_SCALE:bodyWidth);
  const origin=variant?this.project(u.x,u.z,u.h||0):null,boss=u.monsterVariant==='overlord'&&origin;
  const drawnVariant=origin&&this.assets?.monsterAtlas;
  const monsterPose=monster&&!boss?monsterSpritePose(u,this.game.time??0):null;
  if(origin){
   const side=origin.scale*(boss?MONSTER_BOSS_ART_BOUNDS.side:drawnVariant?200:bodyWidth*40);
   const top=origin.scale*(boss?MONSTER_BOSS_ART_BOUNDS.top:drawnVariant?208:bodyHeight*67);
   const bottom=boss?MONSTER_BOSS_ART_BOUNDS.bottom*origin.scale:40;
   if(origin.x+side<0||origin.x-side>this.width||origin.y+bottom<0||origin.y-top>this.height)return;
  }
  if(opacity<1){c.save();c.globalAlpha=opacity;}
  if(bodyPose?.prone)this.shadow(u.x-15*bodyWidth*bodyPose.facing,u.z,51*bodyWidth,9*groundScale);
  else this.shadow(u.x,u.z,(dead?65:monster?55:38)*groundScale,(dead?8:13)*groundScale);
  const speed=monsterPose?.gait??bodyPose?.rate??(u.faction==='Bandit'&&anim==='melee'?2:1);
  const poseTime=monsterPose?.time??bodyPose?.time??(u.moving?this.clock:u.animTime??this.clock);
  // Limit only remote locomotion frames. Aim, actions, projection and contact masks run independently.
  const simpleWalk=this.massBattle&&u.moving&&!u.action&&!u.muzzleFlash&&!boss&&
   distantDetail(this,origin??this.project(u.x,u.z));
  const animationTime=simpleWalk?Math.floor(poseTime*12)/12:poseTime;
  const bodyAnim=monsterPose?.anim??bodyPose?.anim??(layered&&u.moving?(u.running?'run':'walk'):anim);
  const progress=monsterPose?monsterPose.progress:bodyPose?bodyPose.progress:
   bodyAnim==='reload'&&u.reloadTime>0?1-u.reloadTime/(u.reloadDuration||u.reloadTime):bodyAnim==='heal'&&u.action?1-u.actionTime/(u.actionDuration||u.actionTime):['melee','grenade'].includes(bodyAnim)&&u.actionAnimDuration?clamp(((this.game.time??0)-u.actionAnimStarted)/u.actionAnimDuration,0,1):undefined;
  const alpha=dead?.75*opacity:1;
  const box=this.outlinedUnitArt(u,surface=>{
   if(boss)return drawMonsterBoss(surface,u,origin,{...monsterBossAnimation(u,this.game.time??0),alpha});
   if(bodyPose?.prone)return paintProne(surface,u,bodyPose,weapon);
   if(bodyPose?.dive)return drawRunnerDive(surface,u,bodyPose);
   if(bodyPose?.stride){
    const {anim,progress}=bodyPose.stride;
    surface.sprite(key,anim,animationTime,u.x,u.z,u.h||0,bodyWidth,bodyPose.facing,alpha,1,progress,bodyHeight);
   }
   const body=drawnVariant?surface.monsterSprite(u,bodyAnim,animationTime,origin,alpha,speed,progress)
    :surface.sprite(key,bodyAnim,animationTime,u.x,u.z,u.h||0,bodyWidth,bodyPose?.facing||u.facing||1,alpha,speed,progress,bodyHeight);
   if(body&&heavy&&!heavyKey)surface.heavyArmor(u,dead);
   if(body&&layered)surface.arms(u,weapon,anim);
   return body;
  });
  if(opacity<1)c.restore();
  if(!box)return;
  const narrow={x:box.x+box.w*.14,y:box.y+box.h*.12,w:box.w*.73,h:box.h*.83,unit:u};
  if(bodyPose?.silhouette&&(bodyPose.prone||bodyPose.dive||u.state==='wounded'||bodyAnim==='rescue'||bodyAnim==='bandage')){
   const p=this.project(u.x,u.z,u.h||0),mask=bodyPose.silhouette;
   narrow.x=p.x+(bodyPose.facing===1?mask.left:-mask.right)*bodyWidth*p.scale;
   narrow.w=(mask.right-mask.left)*bodyWidth*p.scale;
   narrow.y=p.y+mask.top*bodyHeight*p.scale;
   narrow.h=(mask.bottom-mask.top)*bodyHeight*p.scale;
  }
  this.boxes.push(narrow);
  if(dead)return;
  const p=this.project(u.x,u.z,u.h||0),color=TEAM[u.team];
  if(u.siegeRole||u.siegeCast)drawSiegeUnit(this,u,p);
  drawSpecialist(this,u,narrow);
  if(!this.cinema&&u.veteran?.level)drawVeteranBadge(this,u,{x:p.x,y:narrow.y},groundScale,22);
  if(u.forcefield?.hp>0)this.forcefield(u,narrow);
  if(this.cinema)return;
  this.rect(p.x-12*groundScale,p.y+5,24*groundScale,2,color);this.rect(p.x-16*groundScale,p.y+3,3,4,color);this.rect(p.x+14*groundScale,p.y+3,3,4,color);
  if(u.covering){this.rect(p.x-10,p.y+10,20,3,'#c6b777');this.rect(p.x-10,p.y+7,3,5,'#c6b777');this.rect(p.x+7,p.y+7,3,5,'#c6b777');}
  if(u.garrisonRole){this.rect(p.x-3,p.y+15,6,4,color);}
  if(boss||u===this.game.player||u.hp<u.maxHp||u.state==='wounded'){
   const top=(boss?box.y:narrow.y)-8,width=boss?Math.max(44,67*origin.scale*MONSTER_BOSS_ART_SCALE):40;
   const fill=boss?(u.bossPhase===2?'#ff8065':'#f2ab65'):u.state==='wounded'?'#d6b46d':color;
   this.rect(p.x-width/2-2,top-1,width+4,5,'#10252d');this.rect(p.x-width/2,top,width*clamp(u.hp/u.maxHp,0,1),3,fill);
   if(u===this.game.player){this.rect(p.x-4,top-12,8,3,'#e6ddb6');this.rect(p.x-2,top-9,4,4,'#e6ddb6');}
  }
 }
 vehicle(v){
  const faction=supportFaction(this.game,v.team,v.ownerFaction);
  this.groundVehicleShadow(v,faction==='bb'?290:256,43,'wheeled');
  vehicleLight(this,v,faction);
  const transport=drawFactionTransport(this,{...v,supportFaction:faction});
  if(!transport){
   const facing=v.team===1?-1:1,box=this.sprite('Trolley','idle',v.trackDistance/220||0,v.x,v.z,0,3.2,facing);
   if(box){
    const p=this.project(v.x,v.z),s=p.scale*3.2,angle=trackWheelAngle(v.trackDistance);
    for(const center of [-18.5,18.5])for(const spoke of [0,2.1,4.19]){
     const turn=angle+spoke;
     this.rect(this.snap(p.x)+(center+Math.cos(turn)*2.6)*s*facing,this.snap(p.y)+(-3.1+Math.sin(turn)*2.6)*s,s*.8,s*.8,'#b8b7a0');
    }
   }
  }
  if(!transport&&v.cargo?.length){for(let i=0;i<v.cargo.length;i++){const row=Math.floor(i/4),columns=Math.min(4,v.cargo.length-row*4),p=this.project(v.x+((i%4)-(columns-1)/2)*30,v.z+(row-(Math.ceil(v.cargo.length/4)-1)/2)*28,55);this.rect(p.x-4,p.y-6,8,8,TEAM[v.team]);}}
 }
 groundRing(x,z,radius,color,fill,project=this.project){
  const points=[];for(let i=0;i<40;i++){const a=i/40*TAU;points.push(project.call(this,x+Math.cos(a)*radius,z+Math.sin(a)*radius));}this.poly(points,fill,color);
 }
 signalTower(tower){
  const {x,z,hp,maxHp,radius}=tower,foot=this.project(x,z),scale=foot.scale;
  if(foot.x+180*scale<0||foot.x-180*scale>this.width||foot.y+100*scale<0||foot.y-290*scale>this.height)return null;
  const fraction=clamp(hp/maxHp,0,1),destroyed=hp<=0;
  const hit=!destroyed&&(this.game.time??0)-(tower.lastHitAt??-Infinity)<.2;
  const beacon=destroyed?'#d4795d':hit||fraction<=.25?'#ffae74':fraction<=.55?'#edd089':'#bddcb3';
  const at=(dx,dz,h)=>this.project(x+dx,z+dz,h);
  const facet=(positions,fill,stroke='#101a1e')=>this.poly(positions.map(vertex=>at(...vertex)),fill,stroke,3.2*scale);
  const beam=(a,b,color,width)=>this.line(at(...a),at(...b),color,width*scale);
  const plate=(dx,dz,h,w,t,color)=>{
   const p=at(dx,dz,h);
   this.rect(p.x-w*scale/2,p.y-t*scale/2,w*scale,t*scale,color);
  };
  this.groundRing(x,z,radius+16,destroyed?'#c0795959':'#d0bc7e91',destroyed?'#33262455':'#bbab6727');
  facet([[-79,-35,11],[-55,-57,11],[61,-57,11],[80,-34,11],[80,34,11],[54,55,11],[-52,55,11],[-79,34,11]],'#5e6353');
  facet([[-79,34,11],[-52,55,11],[54,55,11],[80,34,11],[80,34,1],[54,55,1],[-52,55,1],[-79,34,1]],'#313f3c');
  beam([-76,34,11],[-51,52,11],'#92947b',2);
  beam([-50,54,10],[52,54,10],'#92947b',2);
  beam([54,53,10],[77,34,11],'#616d5e',2);
  for(const dx of [-64,-48,-32,32,48,64])plate(dx,42,12,9,4,destroyed?'#72624c':'#c0a76c');

  facet([[-51,-24,41],[50,-24,41],[60,20,41],[-55,20,41]],destroyed?'#4c473b':'#8d9273');
  facet([[-55,20,41],[60,20,41],[60,20,10],[-55,20,10]],destroyed?'#3d4239':'#56634f');
  facet([[50,-24,41],[60,20,41],[60,20,10],[50,-24,10]],'#39473f');
  beam([-53,20,40],[58,20,40],'#b5b69a',2);
  for(const dx of [-51,-22,7,49])for(const h of [14,37])plate(dx,21,h,4,3,'#263332');
  for(const dx of [-40,25]){
   plate(dx,21,26,17,23,'#283c3b');
   for(const height of [20,25,30,35])plate(dx,21,height,12,2,'#778469');
  }
  plate(-10,21,29,27,13,'#1b3232');
  for(let i=0;i<3;i++)plate(-18+i*8,21,29,3,4,destroyed?'#613d36':i===0?beacon:'#798066');
  if(fraction<.75){
   const marks=Math.ceil((1-fraction)*9);
   for(let i=0;i<marks;i++)plate((31*i)%91-43,24,15+(i*13)%23,5+i%4,2+i%3,'#282f2b');
  }

  if(destroyed){
   for(const [i,[dx,dz,h]] of [[-56,45,14],[-37,53,24],[11,35,20],[58,34,28],[104,38,15],[-75,-23,9],[93,-22,11]].entries()){
    facet([[dx-9,dz,h-4],[dx+4,dz-7,h],[dx+10,dz+6,h-5],[dx-2,dz+11,h-7]],i%2?'#4d4b3c':'#2c3936');
   }
   beam([-25,5,41],[-17,9,93],'#1c2c2d',9);
   beam([21,5,41],[30,9,67],'#565748',6);
   const wreck=[[24,5,76],[62,9,56],[99,11,37],[127,14,25]];
   for(let i=0;i<wreck.length-1;i++){
    const a=wreck[i],b=wreck[i+1];
    beam(a,b,'#18282c',10);beam([a[0],a[1]+8,a[2]-16],[b[0],b[1]+8,b[2]-16],'#4d5549',7);
    beam(a,[b[0],b[1]+8,b[2]-16],'#788069',3);
   }
  }else{
   const levels=[[44,29,20],[102,24,16],[161,19,12],[207,14,8]];
   const lattice=(level,face,side)=>[level[1]*side,level[2]*face,level[0]];
   for(const face of [-1,1]){
    const ink=face<0?'#253d3e':'#263c3e',steel=hit?'#bf9d70':face<0?'#607669':'#a3a48a';
    for(let i=0;i<levels.length-1;i++){
     const base=levels[i],top=levels[i+1];
     for(const side of [-1,1]){
      beam(lattice(base,face,side),lattice(top,face,side),ink,10);
      beam(lattice(base,face,side),lattice(top,face,side),steel,5);
      beam(lattice(base,face,side),lattice(top,face,-side),steel,3);
     if(face===1){
      const [dx,dz,h]=lattice(base,face,side);
      plate(dx,dz+1,h+2,10,6,'#283130');
      plate(dx,dz+2,h+4,5,2,hit?'#d5b38b':'#cbd1a9');
     }
     }
     beam(lattice(base,face,-1),lattice(base,face,1),ink,7);
     beam(lattice(base,face,-1),lattice(base,face,1),steel,3);
    }
   }
   for(const [h,w] of [[105,26],[162,22],[207,19]]){
    beam([w,-10,h],[w,13,h],'#253a3b',8);
    beam([-w,13,h],[w,13,h],'#cad0a6',4);
   }
   beam([0,1,196],[0,1,242],'#1c3135',9);
   beam([0,1,201],[0,1,242],'#9b9c7f',4);
   for(const [height,half] of [[213,23],[225,33],[234,19]]){
    beam([-half,2,height],[half,2,height],'#193337',7);
    beam([-half,2,height],[half,2,height],'#a5b19a',3);
    for(const side of [-1,1])plate(half*side,2,height,5,7,'#667c71');
   }
   facet([[19,7,173],[34,12,180],[46,14,202],[39,12,213],[23,8,197]],'#a2a389');
   beam([21,8,177],[42,13,205],'#455c54',4);
   const blink=(this.clock%1.4)<.38;
   plate(0,2,243,blink?15:9,blink?9:6,blink?beacon:'#637e70');
   if(blink){
    plate(-13,2,243,4,2,beacon);plate(13,2,243,4,2,beacon);plate(0,2,253,2,4,beacon);
   }
  }
  towerStage(this,tower);
  const tag=at(0,0,destroyed?115:277),half=Math.max(33,51*scale),meterY=tag.y+7;
  this.rect(tag.x-half,tag.y-14,half*2,30,'#112a2de8');
  this.rect(tag.x-half,tag.y-14,3,30,beacon);
  this.rect(tag.x-half+7,meterY,half*2-14,4,'#384e48');
  if(fraction>0)this.rect(tag.x-half+7,meterY,(half*2-14)*fraction,4,beacon);
  const c=this.ctx;
  c.save();c.font=`${Math.max(10,Math.round(13*scale))}px "Microsoft YaHei", sans-serif`;
  c.textAlign='center';c.fillStyle=beacon;c.fillText(destroyed?'信号塔失守':'联军信号塔',this.snap(tag.x),this.snap(tag.y+1));c.restore();
  return {destroyed,hit,fraction};
 }
 teamFireOutline(vehicle,bounds){
  if(this.game.state?.winner!=null||!(vehicle.hp>0)||vehicle.destroyed||vehicle.state==='death')return null;
  const time=this.game.time??0;
  const marked=(this.liveSpotters??this.game.units)?.some(source=>source.hp>0&&source.state!=='death'&&source.team!==vehicle.team
   &&source.t90TeamFireMark?.targetId===vehicle.id&&source.t90TeamFireMark.until>time);
  if(!marked||!bounds)return null;
  const inset=7,opacity=.85+.14*Math.sin(time*TAU*2.3);
  const left=bounds.x-inset,top=bounds.y-inset,right=bounds.x+bounds.w+inset,bottom=bounds.y+bounds.h+inset;
  if(right<0||bottom<0||left>this.width||top>this.height)return null;
  const shortSide=Math.min(right-left,bottom-top);
  const cornerLength=Math.min(clamp(shortSide*.2,10,22),shortSide*.4);
  const corners=[
   {x:left,y:top,dx:1,dy:1},{x:right,y:top,dx:-1,dy:1},
   {x:right,y:bottom,dx:-1,dy:-1},{x:left,y:bottom,dx:1,dy:-1},
  ];
  const c=this.ctx;
  c.save();
  for(const [color,width,alpha] of [['#3b191b',5,opacity*.9],['#ff525d',3,opacity],['#ff9a9d',1,opacity]]){
   c.globalAlpha=alpha;
   for(const corner of corners){
    this.line(corner,{x:corner.x+corner.dx*cornerLength,y:corner.y},color,width);
    this.line(corner,{x:corner.x,y:corner.y+corner.dy*cornerLength},color,width);
   }
  }
  c.restore();
  return {left,top,right,bottom,opacity,cornerLength};
 }
 armoredVehicle(v){
  const result=drawFactionBradley(this,v.supportFaction?v:{...v,supportFaction:supportFaction(this.game,v.team)});drawVehicleDetails(this,v);result.healthBar=false;result.repairSparks=0;result.fieldRepairSparks=0;
  if(!Number.isFinite(v.hp)||!Number.isFinite(v.maxHp)||v.maxHp<=0||v.hp<=0||v.destroyed||v.state==='death')return result;
  if(v.id!=null)this.armorMuzzles.set(v.id,{
   [v.cannon?.weapon??(result.model==='BMPT'?'BMPTAutocannon':'BradleyCannon')]:result.visibleCannonTip,
   ...(result.visibleMachineGunTip?{BradleyHMG:result.visibleMachineGunTip}:{}),
  });
  const p=this.project(v.x,v.z,155*result.sizeFactor),s=p.scale,color=TEAM[v.team]||TEAM[0],fraction=clamp(v.hp/v.maxHp,0,1);
  if(result.referenceModel)p.y=Math.min(p.y,result.visualBounds.y-5*s);
  const selectable=v.bannerTruck||this.game.isDeployedArmor?.(v),selected=selectable&&v===this.game.player;
  if(selectable&&result.visualBounds)this.boxes.push({...result.visualBounds,unit:v});
  if(v.forcefield?.hp>0){
   const foot=this.project(v.x,v.z),size=foot.scale*result.sizeFactor;
   this.forcefield(v,{x:foot.x-157*size,y:foot.y-147*size,w:314*size,h:154*size});
  }
  if(this.game.state?.winner==null){
   if(v.repairing&&v.hp<v.maxHp)result.repairSparks=this.repairSparks(v,result.sizeFactor);
   else if(v.fieldRepairing){
    result.fieldRepairSparks=this.fieldRepairWelding(v,result.sizeFactor);
    result.repairSparks=result.fieldRepairSparks;
   }
  }
  if(this.cinema)return result;
  this.rect(p.x-47*s,p.y-6*s,94*s,7*s,'#112a29');this.rect(p.x-45*s,p.y-4*s,90*s*fraction,3*s,fraction<.35?'#d99c64':color);
  if(selected){
   this.rect(p.x-6*s,p.y-17*s,12*s,4*s,'#f1dc99');this.rect(p.x-3*s,p.y-13*s,6*s,5*s,'#f1dc99');
   if(result.visualBounds){
    const {x,y,w,h}=result.visualBounds;
    for(const edge of [x,x+w-3*s])this.rect(edge,y+h-12*s,3*s,12*s,'#f1dc99');
    this.rect(x,y+h-3*s,12*s,3*s,'#f1dc99');this.rect(x+w-12*s,y+h-3*s,12*s,3*s,'#f1dc99');
   }
  }
  result.passiveFeedback=drawVehiclePassiveFeedback(this,v,{top:{...p,y:p.y-(selected?21:9)*s},sizeFactor:result.sizeFactor});
  result.teamFireOutline=this.teamFireOutline(v,result.visualBounds);
  if(v.veteran?.level)result.rankBadge=drawVeteranBadge(this,v,p,s,47*s);
  result.healthBar=true;return result;
 }
 vehicleGunPose(v,slot='cannon'){return vehicleGunPose(this,v,slot);}
 abramsGunPose(v,slot='cannon'){return abramsGunPose(this,v,slot);}
 repairSparks(tank,sizeFactor=1){
  const time=this.game.time??this.game.state?.time??0,facing=tank.direction||(tank.team?-1:1),seed=tank.id??0;
  const c=this.ctx,spots=[[-152,49],[-72,14],[109,43],[156,15]];
  let count=0;
  c.save();
  for(const [spot,[offset,height]] of spots.entries()){
   const origin=this.project(tank.x+offset*facing*sizeFactor,tank.z,height*sizeFactor),scale=origin.scale;
   const phase=(time*3.8+spot*.33+seed*.119)%1;
   if(phase>.80)continue;
   flashLight(this,'weldLight',origin,43,(1-phase)**1.4,'cold');
   c.globalAlpha=(1-phase)**2*.46;
   this.rect(origin.x-11*scale,origin.y-4*scale,22*scale,8*scale,'#f39a3c');
   c.globalAlpha=1-phase;
   this.rect(origin.x-4*scale,origin.y-3*scale,8*scale,6*scale,'#ffc975');
   this.rect(origin.x-2*scale,origin.y-scale,4*scale,2*scale,'#fff8d7');
   for(let i=0;i<8;i++){
    const age=phase-i*.051;if(age<0||age>.64)continue;
    const travel=age/.64,angle=(-.96+i*.29+Math.sin(spot*2.34+i*3.91)*.24)*Math.PI;
    const reach=(22+(i*19+spot*11)%39)*scale,dx=Math.cos(angle)*reach*facing,dy=Math.sin(angle)*reach;
    const tip={x:origin.x+dx*travel,y:origin.y+dy*travel+travel*travel*20*scale};
    const previous=Math.max(0,travel-.22),tail={x:origin.x+dx*previous,y:origin.y+dy*previous+previous*previous*20*scale};
    sparkLight(this,'weldLight',tail,tip,scale,1-travel,i);
    c.globalAlpha=(1-travel)*.82;
    this.line(tail,tip,i%3?'#efa241':'#ffcf7a',Math.max(1,2*scale));
    this.rect(tip.x-scale,tip.y-scale,(i%3?3:4)*scale,2*scale,i%3?'#ffda82':'#fff7ca');
    count++;
   }
  }
  c.restore();
  return count;
 }
 fieldRepairWelding(vehicle,sizeFactor=1){
  const time=this.game.time??this.game.state?.time??0,facing=vehicle.direction||(vehicle.team?-1:1);
  const c=this.ctx,spots=[[-119,-8,38],[-37,13,57],[112,5,23]],seed=vehicle.id??0;
  let count=0;
  c.save();
  for(const [spot,[offset,depth,height]] of spots.entries()){
   const phase=(time*2.75+spot*.37+seed*.107)%1;
   if(phase>=.72)continue;
   const origin=this.project(vehicle.x+offset*facing*sizeFactor,vehicle.z+depth*sizeFactor,height*sizeFactor),s=origin.scale;
   const fade=1-phase/.72;
   flashLight(this,'weldLight',origin,30,fade,'cold');
   c.globalAlpha=fade*.34;
   this.rect(origin.x-6*s,origin.y-3*s,12*s,6*s,'#ef9a48');
   c.globalAlpha=fade*.87;
   this.rect(origin.x-2*s,origin.y-s,4*s,2*s,'#fff5bd');
   for(let i=0;i<5;i++){
    const age=(phase-i*.055)/.5;
    if(age<0||age>=1)continue;
    const direction=(spot===2?1:-1)*facing;
    const vx=direction*(9+i*4+(spot+i)%3*5)*s,vy=-(10+(i*11+spot*5)%23)*s;
    const head={x:origin.x+vx*age,y:origin.y+vy*age+13*s*age**2};
    const back=Math.max(0,age-.25);
    const tail={x:origin.x+vx*back,y:origin.y+vy*back+13*s*back**2};
    sparkLight(this,'weldLight',tail,head,s,(1-age)*fade,i);
    c.globalAlpha=(1-age)*fade*.86;
    this.line(tail,head,i%3===0?'#fff0b3':'#ffc46b',Math.max(1,1.4*s));
    if(i%2===0)this.rect(head.x-s,head.y-s,2*s,2*s,'#fff7d0');
    count++;
   }
  }
  c.restore();
  return count;
 }
 emergencyWelding(tank){
  const time=this.game.time??this.game.state?.time??0;
  const age=Math.max(0,time-tank.leopardEmergencyRepairAt);
  const facing=tank.direction||(tank.team?-1:1),c=this.ctx;
  const seams=[[-142,45],[-94,22],[-36,76],[43,63],[111,42],[151,16]];
  let count=0;
  c.save();
  for(const [spot,[offset,height]] of seams.entries()){
   const origin=this.project(tank.x+offset*facing,tank.z,height),scale=origin.scale;
   const pulse=.72+.28*Math.sin(age*100+spot*2.2)**2;
   flashLight(this,'weldLight',origin,48,pulse,'cold');
   c.globalAlpha=.34*pulse;
   this.rect(origin.x-13*scale,origin.y-6*scale,26*scale,12*scale,'#ffd06a');
   c.globalAlpha=.95*pulse;
   this.rect(origin.x-6*scale,origin.y-3*scale,12*scale,6*scale,'#ffd886');
   this.rect(origin.x-2*scale,origin.y-5*scale,4*scale,10*scale,'#efffff');
   for(let i=0;i<10;i++){
    const travel=(age*(3.5+(i%4)*.35)+spot*.173+(i+1)*.137)%1;
    const angle=(-.97+i*.105+Math.sin(i*2.76+spot*3.33)*.08)*Math.PI;
    const reach=(42+(i*23+spot*17)%62)*scale;
    const dx=Math.cos(angle)*reach*facing,dy=Math.sin(angle)*reach;
    const previous=Math.max(0,travel-.31);
    const tail={x:origin.x+dx*previous,y:origin.y+dy*previous+previous*previous*30*scale};
    const tip={x:origin.x+dx*travel,y:origin.y+dy*travel+travel*travel*30*scale};
    sparkLight(this,'weldLight',tail,tip,scale,1-travel,i);
    c.globalAlpha=.75*(1-travel);
    this.line(tail,tip,'#ffa542',Math.max(2,4*scale));
    c.globalAlpha=.20+.80*(1-travel);
    this.line(tail,tip,i%3?'#ffdc8f':'#fff9d8',Math.max(1,2*scale));
    count++;
   }
  }
  c.restore();
  return count;
 }
 abramsTank(v){
  const result=drawFactionTank(this,v.supportFaction?v:{...v,supportFaction:supportFaction(this.game,v.team)}),p=this.project(v.x,v.z),scale=p.scale*result.sizeFactor;
  const box={...(result.visualBounds??{x:p.x-176*scale,y:p.y-127*scale,w:352*scale,h:148*scale}),unit:v};
  drawVehicleDetails(this,v);
  result.bounds=box;result.repairIcon=false;result.repairSparks=0;result.fieldRepairSparks=0;result.emergencyRepairSparks=0;
  if(v.hp<=0||v.destroyed||v.state==='death')return result;
  if(v.id!=null){
   const point=barrel=>barrel?.muzzle?{...barrel.muzzle,angle:barrel.angle}:undefined;
   this.armorMuzzles.set(v.id,{AbramsCannon:point(result.mainBarrel),AbramsCoax:point(result.coaxialBarrel),AbramsRemote:point(result.roofBarrel)});
  }
  if(v.hp<v.maxHp&&v.state!=='wounded'&&this.game.state?.winner==null){
   if(v.repairing)result.repairSparks=this.repairSparks(v);
   else if(v.fieldRepairing&&!v.leopardEmergencyRepair){
    result.fieldRepairSparks=this.fieldRepairWelding(v);
    result.repairSparks+=result.fieldRepairSparks;
   }
   if(v.leopardEmergencyRepair){
    result.emergencyRepairSparks=this.emergencyWelding(v);
    result.repairSparks+=result.emergencyRepairSparks;
   }
  }
  this.boxes.push(box);const bar=this.project(v.x,v.z,144*result.sizeFactor),color=TEAM[v.team]||TEAM[0],selected=v===this.game.player;
  if(result.referenceModel)bar.y=Math.min(bar.y,box.y-5*scale);
  if(v.forcefield?.hp>0)this.forcefield(v,{x:p.x-168*scale,y:p.y-159*scale,w:336*scale,h:167*scale});
  if(this.cinema)return result;
  this.rect(bar.x-55*scale,bar.y-10*scale,110*scale,8*scale,'#122c2d');this.rect(bar.x-53*scale,bar.y-8*scale,106*scale*clamp(v.hp/(v.maxHp||TANK_RULES.HEALTH),0,1),4*scale,color);
  this.rect(p.x-29*scale,p.y+20*scale,58*scale,3*scale,color);
  if(selected){
   for(const side of [-1,1]){this.rect(p.x+side*165*scale-(side>0?12*scale:0),p.y+22*scale,12*scale,3*scale,'#f1dc99');this.rect(p.x+side*165*scale,p.y+10*scale,3*scale,15*scale,'#f1dc99');}
   this.rect(bar.x-6*scale,bar.y-22*scale,12*scale,4*scale,'#f1dc99');this.rect(bar.x-3*scale,bar.y-18*scale,6*scale,6*scale,'#f1dc99');
  }
  result.passiveFeedback=drawVehiclePassiveFeedback(this,v,{top:{...bar,y:bar.y-(selected?27:14)*scale},sizeFactor:result.sizeFactor});
  if(v.veteran?.level)result.rankBadge=drawVeteranBadge(this,v,bar,scale,55*scale);
  result.repairIcon=result.passiveFeedback.badges.includes('repair');
  result.teamFireOutline=this.teamFireOutline(v,box);
  return result;
 }
 missileGround(v,selecting=false){return drawMissileGround(this,v,selecting);}
 missile(v){return drawMissile(this,v);}
 bradleyMissile(v){return drawBradleyMissile(this,v);}
 missileSmoke(){
  const q=Math.max(0,(this.graphics?.smoke??2)-(this.detailDrop??0));
  return drawIndependentMissileSmoke(this,q===2?this.game.missileSmoke:this.game.missileSmoke?.filter(p=>p.age<(q===1?1.25:.66)));
 }
 abramsEscortRadius(tank){
  if(this.cinema||this.game.usesLegacyFactions||!abramsEscortActive(tank))return null;
  const radius=ABRAMS_PERK_RULES.ESCORT_RADIUS,color=TEAM[tank.team]||TEAM[0];
  this.groundRing(tank.x,tank.z,radius,`${color}b5`,`${color}10`);
  return radius;
 }
 abramsSmoke(zone){return drawSmokeScreen(this,zone);}
 aircraftTrails(visibleTeam){return drawAircraftTrails(this,this.aircraftTrailHistory,visibleTeam);}
 nuclearCraters(){return (this.game.nuclearCraters||[]).map(crater=>drawNuclearCrater(this,crater));}
 wz10Ground(v,selecting=false){
  for(const plane of v.planes??[])drawWz10Shadow(this,plane);
  if(this.cinema||!selecting&&v.age>=v.fireEnd)return;
  const color=selecting?'#ead18b':TEAM[v.team]||'#e9b66a';
  const width=v.width??WZ10_RULES.DEFAULT_WIDTH,depth=v.depth??WZ10_RULES.DEFAULT_DEPTH;
  this.groundRect(v.x,v.z,width,depth,selecting?'#bd8b3c1c':'#d9b65e22',color);
  const x=width*.42,z=depth*.38;
  for(const dx of [-x,x])for(const dz of [-z,z]){
   const a=this.project(v.x+dx,v.z+dz),b=this.project(v.x+dx*.78,v.z+dz),c=this.project(v.x+dx,v.z+dz*.74);
   this.line(a,b,color,2);this.line(a,c,color,2);
  }
  const p=this.project(v.x,v.z-depth/2,15),c=this.ctx;
  c.fillStyle=color;c.font='bold 11px Consolas';c.textAlign='center';
  const detail=selecting?`${Math.round(width)} × ${Math.round(depth)}`:
   v.delay>0?`进场 ${v.delay.toFixed(1)} 秒`:`机炮与火箭弹 · ${(v.fireEnd-v.age).toFixed(1)} 秒`;
  c.fillText(`WZ10 双机火力掩护 · ${detail}`,this.snap(p.x),this.snap(p.y-8));
 }
 airstrikeGround(v,selecting=false){
  for(const plane of v.planes||[])drawFactionA10Shadow(this,plane);
  if(this.cinema)return;
  const cluster=v.attackPattern==='typhoon-cluster';
  const rules=airstrikeTargetRules(v.attackPattern);
  const width=v.width??rules.DEFAULT_WIDTH,depth=v.depth??rules.DEFAULT_DEPTH,warning=(v.delay??0)>0,col=selecting?'#ead18b':TEAM[v.team]||'#e9b66a';
  this.groundRect(v.x,v.z,width,depth,warning?'#bd8b3c1c':'#d9b65e12',col);
  const direction=v.team===1?-1:1;
  if(cluster){
   for(const x of [-.25,.25])for(const z of [-.25,.25]){
    this.groundRect(v.x+x*width,v.z+z*depth,2*width*TYPHOON_RULES.QUADRANT_HALF_WIDTH,2*depth*TYPHOON_RULES.QUADRANT_HALF_DEPTH,'#e7b96916',col);
   }
  }else for(const lane of [-.23,.23])for(let i=-.38;i<.45;i+=.2){const x=v.x+i*width,z=v.z+lane*depth,a=this.project(x-direction*18,z),b=this.project(x+direction*18,z);this.line(a,b,col,2);this.line(this.project(x+direction*7,z-12),b,col,2);this.line(this.project(x+direction*7,z+12),b,col,2);}
  const name=factionSupportDefinition(this.game,v.team,'a10',{label:'A-10 双机扫射',description:''}).label;
  const attackLabel=cluster?'平飞投弹':v.attackPattern===SU25_PATTERN?'火箭弹覆盖':'机炮 / 火箭覆盖';
  const warningLabel=cluster?`进场 ${Math.ceil(v.delay)}s`:`距开火 ${(Math.ceil(v.delay*10)/10).toFixed(1)}s`;
  const p=this.project(v.x,v.z-depth/2,15),c=this.ctx;c.fillStyle=col;c.font='bold 11px Consolas';c.textAlign='center';c.fillText(selecting?`${name} · ${Math.round(width)} × ${Math.round(depth)}`:warning?`${name} · ${warningLabel}`:`${name} · ${attackLabel}`,this.snap(p.x),this.snap(p.y-8));
 }
 drawClusterRound(b){
  const c=this.ctx,p=this.project(b.x,b.z,b.h),previous=this.project(b.prevX,b.prevZ,b.prevH);
  const shell=b.kind==='cluster',s=Math.max(.65,p.scale)*(shell?1.65:.66);
  const angle=Math.atan2(p.y-previous.y,p.x-previous.x);
  const tail=b.trail?.[0];
  c.save();
  if(tail){c.globalAlpha=shell?.32:.53;this.line(this.project(tail.x,tail.z,tail.h),p,shell?'#b5b4a0':'#ffb86e',shell?3:1);}
  c.globalAlpha=1;c.translate(this.snap(p.x),this.snap(p.y));c.rotate(angle);c.scale(s,s);
  const part=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
  part(-13,-4,24,8,'#182829');part(-12,-3,21,6,shell?'#7d8b72':'#a87042');part(-10,-2,18,2,'#dbc081');
  part(8,-2,4,4,'#ede1ab');part(-7,-4,2,8,'#b35e3f');
  if(shell){part(-14,-6,4,12,'#9b9c82');part(1,-3,2,6,'#2c4036');}
  c.restore();
 }
 drawClusterBurst(e){
  return drawTyphoonClusterBlast(this,e);
 }
 airstrike(v){
  for(const projectile of v.projectiles||[]){
   if(projectile.kind==='cluster'||projectile.kind==='bomblet'){this.drawClusterRound(projectile);continue;}
   if(v.attackPattern===WZ10_PATTERN){
    if(projectile.kind==='cannon')drawBmptProjectile(this,projectile);
    else drawWz10Rocket(this,projectile);
    continue;
   }
   const rocket=projectile.kind==='rocket',trail=projectile.trail||[],tip=this.project(projectile.x,projectile.z,projectile.h),c=this.ctx;
   const ink=lightInk(this,rocket?'exhaustLight':'shellTracer');
   c.save();for(let i=1;i<trail.length;i++){const a=trail[i-1],b=trail[i];c.globalAlpha=(i/trail.length)*(rocket?.6:.9*ink);this.line(this.project(a.x,a.z,a.h),this.project(b.x,b.z,b.h),rocket?'#a8ac9b':'#f1bb69',rocket?4:2);}
   const tail=this.project(projectile.prevX,projectile.prevZ,projectile.prevH);
   if(!rocket)tracerLight(this,tail,tip,2.1,.79,'gold',true,'shellTracer');
   else flashLight(this,'exhaustLight',tail,22,.74);
   c.globalAlpha=ink;this.line(tail,tip,rocket?'#ffe5a1':'#fff1ba',rocket?3:1.5);this.rect(tip.x-2,tip.y-2,rocket?6:3,rocket?4:2,'#fff3cb');c.restore();
  }
  const draw=v.attackPattern===WZ10_PATTERN?drawWz10:drawFactionA10;
  return (v.planes||[]).filter(plane=>plane.visible).map(plane=>draw(this,plane));
 }
 targeting(){
  const target=this.supportTarget;if(!target)return;if(target.ultimateKind)return drawUltimateTarget(this,target);const {x,z}=target;
  if(bannerMist(target))return drawBannerTarget(this,target);
  if(target.rearBlocked&&!target.areas){
   if(target.shape==='rectangle')this.groundRect(x,z,target.width,target.depth,'#d2504825','#ef756a');
   else this.groundRing(x,z,target.attackPattern==='rafale-guided'?RAFALE_RULES.SEARCH_RADIUS:target.radius,'#ef756a','#d2504825');
   return;
  }
  if(target.attackPattern===WZ10_PATTERN){this.wz10Ground(target,true);return;}
  if(target.attackPattern==='rafale-guided'){
   this.groundRing(x,z,RAFALE_RULES.SEARCH_RADIUS,'#dec082','#d0aa5517');
   this.groundRing(x,z,45,'#ffe8ad','#eaca6d30');
   const p=this.project(x,z,12),c=this.ctx;c.fillStyle='#ffe8ad';c.font='bold 13px Consolas';c.textAlign='center';c.fillText('自动锁定搜索中心',this.snap(p.x),this.snap(p.y-15));return;
  }
  if(target.kind==='incendiary'||target.attackPattern==='pacific-smoke'){
   const thermobaric=target.attackPattern==='thermobaric';
   for(const [i,zone] of [...target.areas,{x,z}].entries()){
    const selected=i<target.areas.length,color=selected?'#f0ad72':target.valid===false?'#eb6b60':'#f7d59a';
    const centers=target.attackPattern==='pacific-smoke'?[zone]:incendiaryBombCenters(zone,target.attackPattern);
    for(const center of centers)this.groundRing(center.x,center.z,target.radius,color,selected?'#b44d363b':'#f3ab5918');
    if(thermobaric)this.groundRing(zone.x,zone.z,THERMOBARIC_RULES.BURST_RADIUS,color,'#f985523a');
    const p=this.project(zone.x,zone.z),c=this.ctx;
    this.rect(p.x-11,p.y-11,22,22,'#312a24');
    c.fillStyle=color;c.font='bold 14px Consolas';c.textAlign='center';c.fillText(String(i+1),p.x,p.y+5);
   }
   return;
  }
  if(target.kind==='a10'){this.airstrikeGround({...target,delay:A10_RULES.WARNING_SECONDS},true);}
  else if(target.effectKind==='pacific-transport'){
   const half=this.game.width/2,allowed=target.team?x>=half:x<=half;
   const shade=allowed?'#a8c4a6':'#df7770';
   this.groundRing(x,z,target.radius,shade,'#759b8b25');
   const start=this.project(target.team?this.game.width:0,z),end=this.project(x,z);
   this.line(start,end,shade,2);
  }
  else if(this.game.state?.breakthrough&&!['tank','armor'].includes(target.kind)){
   this.groundRing(x,z,target.radius,target.valid===false?'#ff7668':'#ffd58c',target.valid===false?'#ee504936':'#e3bd6829');
  }
  else if(target.kind==='missile'){this.missileGround({...target,age:0,radius:target.radius||MISSILE_RULES.BLAST_RADIUS},true);}
  else if(target.kind==='tank'||target.kind==='armor'){this.groundRing(x,z,target.radius||75,'#e7ce83','#dbc1781a');this.groundRect(x,z,150,95,'#cbb57415','#e7ce83');const destination=this.project(x,z,26);this.rect(destination.x-18,destination.y-8,36,16,'#b6ab7a77');this.rect(destination.x-4,destination.y-15,18,8,'#d4c38e99');this.line({x:destination.x+12,y:destination.y-10},{x:destination.x+42,y:destination.y-10},'#efe1af',3);}
  else{this.groundRect(this.worldSize().width/2,z,this.worldSize().width,135,'#b8c78c15','#cbcd8b99');for(let i=100;i<this.worldSize().width;i+=200){const a=this.project(i,z),b=this.project(i+(target.team===1?-26:26),z),up={x:b.x-(target.team===1?-7:7),y:b.y-5},down={x:up.x,y:b.y+5};this.line(a,b,'#d3d79b',2);this.line(up,b,'#d3d79b',2);this.line(down,b,'#d3d79b',2);}}
  const p=this.project(x,z);this.line({x:p.x-14,y:p.y},{x:p.x+14,y:p.y},'#fff1ae',2);this.line({x:p.x,y:p.y-14},{x:p.x,y:p.y+14},'#fff1ae',2);this.rect(p.x-3,p.y-3,6,6,'#fff1b6');
 }
 grenade(g){
  const now=this.game.time,point=displayedGrenade(g,now);
  if(!point)return;
  this.shadow(point.x,point.z,13,5);
  const p=this.project(point.x,point.z,point.h||0);
  if(g.toss){
   // The original prop cell has its pivot below the painted grenade.
   // Pivot around the body instead and let the spin settle on each bounce.
   const frame=this.frame('Grenade','idle',0);
   if(frame){
    const c=this.ctx,s=p.scale*.9,age=Math.max(0,now-g.toss.at);
    c.save();c.translate(this.snap(p.x),this.snap(p.y));
    c.rotate(g.toss.facing*(g.bounces?Math.PI*.47:age*10));c.scale(s,s);
    const tex=frameTexture(this.assets.atlas,frame);
    c.drawImage(tex.image,tex.x+24,tex.y+27,18,26,-8,-13,18,26);c.restore();
   }
  }else this.sprite('Grenade','idle',this.clock,point.x,point.z,point.h||0,.9,1);
  if(g.ttl<.65)this.rect(p.x+3,p.y-8,3,3,Math.floor(this.clock*12)%2?'#e3aa5d':'#a35845');
 }
 shotMuzzle(b){
  if(b.sourceVehicleId==null||b.muzzleClipped||b.canisterFragment||b.tankBore?.sharedPacific||b.tankBore?.referenceVehicle)return null;
  if(!this.shotMuzzles.has(b)){
   const muzzle=b.age<.075?this.armorMuzzles.get(b.sourceVehicleId)?.[b.weapon]:null;
   const valid=muzzle&&(!b.tankBore||muzzle.originalAsset);
   this.shotMuzzles.set(b,valid?{...this.screenToWorld(muzzle.x,muzzle.y,b.startH),h:b.startH,
    ...(muzzle.originalAsset?{originalAsset:true}:{})}:null);
  }
  return this.shotMuzzles.get(b);
 }
 trace(t){
  if(t.weapon==='HeavyFlamethrower'&&t.projectile)return drawHeavyFlameProjectile(this,t.projectile,clamp(t.life/t.duration,0,1),t.visibleArmorContact);
  if(t.weapon==='HeavyRPG'&&t.projectile)return drawProjectile(this,t.projectile,null,clamp(t.life/t.duration,0,1),t.visibleArmorContact,false);
  if(t.weapon==='AbramsRemote'&&t.visibleArmorContact){
   const opacity=clamp(t.life/t.duration,0,1);
   return drawProjectile(this,t.projectile,this.shotMuzzle(t.projectile),opacity,t.visibleArmorContact);
  }
  const style=t.projectile?.tracerStyle;
  const fading=fadingCannonTraces[style];
  if(fading){
   const [duration,drawTrail]=fading;
   const fade=clamp(t.life/(t.duration??duration),0,1)**.8;
   return drawTrail(this,t.projectile,this.shotMuzzle(t.projectile),fade,t.visibleArmorContact);
  }
  if(t.projectile?.canisterFragment){
   const fade=clamp(t.life/t.duration,0,1);
   return drawZblFragmentTracer(this,t.projectile,fade,false,t.visibleArmorContact);
  }
  const paint=t.projectile?.canisterShell?drawZblMotherProjectile:t.weapon==='BMPTAutocannon'?drawBmptProjectile:null;
  if(t.projectile&&paint){
   paint(this,t.projectile,this.shotMuzzle(t.projectile),clamp(t.life/.075,0,1)*.8,t.visibleArmorContact,false);
   return;
  }
  if(t.projectile&&(t.weapon==='BradleyCannon'||style==='hyenaHMG')){
   // Fade the same travelled length and light channel used in flight.
   const fade=clamp(t.life/(t.duration??.045),0,1);
   return drawProjectile(this,t.projectile,this.shotMuzzle(t.projectile),fade*.65,t.visibleArmorContact,false);
  }
  const project=t.projectile?projectileProjection(this,t.projectile,this.shotMuzzle(t.projectile)):p=>this.project(p.x,p.z,p.h);
  const coax=t.weapon==='AbramsCoax',cannon=t.weapon==='AbramsCannon',height=cannon||coax?66:48;
  let a=project({x:t.x0,z:t.z0,h:t.h0??height}),b=project({x:t.x1,z:t.z1,h:t.h1??height});
  const c=this.ctx,contact=t.visibleArmorContact;
  if(contact){
   const surface=this.project(contact.x,contact.z,contact.h);
   // Translate the short impact streak as a whole to keep its direction.
   a={x:a.x+surface.x-b.x,y:a.y+surface.y-b.y};b=surface;
  }
  c.save();
  if(cannon||coax){
   const style=cannon?ABRAMS_CANNON_TRACER_STYLE:COAX_TRACER_STYLE,fade=clamp((t.life??.075)/.075,0,1);
   const channel=cannon?'shellTracer':'gunTracer',ink=lightInk(this,channel);
   tracerLight(this,a,b,style.bodyWidth,fade*.65,'gold',false,channel);
   c.globalAlpha=fade*ink*(cannon?.25:.2);this.line(a,b,cannon?'#cb8141':'#d59545',style.glowWidth);
   c.globalAlpha=fade*ink*(cannon?.85:.8);this.line(a,b,cannon?'#ffc779':'#f0c779',style.bodyWidth);
  }else{
   const fade=clamp((t.life??.045)/.045,0,1);
   tracerLight(this,a,b,t.pellet?1:2,fade*.65,'gold',false);
   c.globalAlpha=clamp(fade,.1,.8)*lightInk(this,'gunTracer');this.line(a,b,t.team===0?'#ffe8a9':'#ffd1a2',t.pellet?1:2);
  }
  c.restore();
  if(t.ace)aceTrace(this,a,b,cannon?4:t.pellet?1.2:2,clamp(t.life/(t.duration??.075),0,1)*.8,cannon?'shellTracer':'gunTracer');
 }
 bullet(b){
  if(b.weapon==='HeavyFlamethrower')return drawHeavyFlameProjectile(this,b);
  drawProjectile(this,b,this.shotMuzzle(b));
 }
 forcefieldPulse(e){
  const granted=e.type==='forcefieldGranted',duration=e.duration??(granted?.55:.35);
  const progress=clamp(1-e.life/duration,0,1),p=this.project(e.x,e.z,e.h??0),c=this.ctx;
  const radius=((granted?18:11)+progress*(granted?48:29))*p.scale;
  c.save();c.globalAlpha=(1-progress)*(granted?.75:.94);
  const points=Array.from({length:6},(_,i)=>({x:p.x+radius*Math.cos(i*TAU/6),y:p.y-22*p.scale+radius*.65*Math.sin(i*TAU/6)}));
  this.poly(points,null,e.broken?'#acd2f1':'#b0fff1');
  if(!granted)for(const i of [0,2,4])this.rect(points[i].x-1,points[i].y-1,2*this.pixelStep,2*this.pixelStep,'#e1faf3');
  c.restore();
 }
 forcefieldShatter(e){
  const progress=clamp(1-e.life/(e.duration??.52),0,1);
  if(progress>=1)return;
  const p=this.project(e.x,e.z,e.h??0),c=this.ctx;
  const armor=e.kind==='tank'||e.vehicleKind==='bradley',heavy=e.supportRole==='heavy';
  const rx=(armor?150:heavy?39:29)*p.scale,ry=(armor?76:heavy?57:33)*p.scale,centerY=p.y-ry;
  const expansion=progress*(.65+progress*.2),fade=1-progress;
  const rim=i=>({x:p.x+rx*Math.cos(i*TAU/8),y:centerY+ry*Math.sin(i*TAU/8)});
  c.save();
  if(progress<.25){
   c.globalAlpha=(1-4*progress)*.76;
   this.poly(Array.from({length:8},(_,i)=>rim(i)),e.lethal?'#badbfe2e':'#72f1e42e','#e0fff9');
  }
  c.globalAlpha=fade**1.4;
  const count=armor?20:14;
  for(let i=0;i<count;i++){
   const angle=(i+.26*Math.sin(i*3.7))*TAU/count,dx=Math.cos(angle),dy=Math.sin(angle);
   const drift=expansion*(.66+(i%5)*.16),x=p.x+rx*dx*(1+drift),y=centerY+ry*(dy*(1+drift)+progress*progress*.52);
   const size=Math.max(1,p.scale*(armor?8:4))*(i%3===0?1:.64),turn=angle+progress*(i%2?3:-3);
   const corners=[{x:x-Math.cos(turn)*size,y:y-Math.sin(turn)*size},
    {x:x+Math.cos(turn)*size,y:y+Math.sin(turn)*size},
    {x:x-Math.sin(turn)*size*.7,y:y+Math.cos(turn)*size*.7}];
   this.poly(corners,i%3===0?'#d9fff9':i%3===1?'#73dccf':'#85bbe8');
  }
  c.restore();
 }
 effect(e){
  if(e.type==='faultSpark')return faultBurst(this,e);
  if(e.type==='siegeBreak'||e.type==='siegeImpact')return drawSiegeImpact(this,e);
  if(e.type==='pacificSmokeShell'){
   const t=clamp(1-e.life/e.duration,0,1),point=u=>this.project(e.x+(e.target.x-e.x)*u,e.z+(e.target.z-e.z)*u,e.arcHeight*Math.sin(Math.PI*u));
   const p=point(t),back=point(Math.max(0,t-.055));
   this.line(point(Math.max(0,t-.15)),back,'#81968e',3);
   this.ctx.save();this.ctx.globalAlpha=lightInk(this,'shellTracer');
   this.line(back,p,'#d9bc91',3);this.rect(p.x-2,p.y-2,5,4,'#f4e2bf');this.ctx.restore();
   tracerLight(this,back,p,3,.74,'gold',true,'shellTracer');
   return;
  }
  if(e.type==='cameraShake')return;
  if(e.type==='explosion'&&e.kind==='banner')return drawBannerBlast(this,e);
  if(e.type==='explosion'&&e.kind==='bannerMist')return drawMistImpact(this,e);
  if(e.type==='explosion'&&e.kind==='grenade')return drawGrenadeBlast(this,e);
  if(e.type==='armorDamageSmoke')return drawArmorDamageSmoke(this,e);
  if(e.type==='bossShockwave')return drawMonsterBossShockwave(this,e);
  if(e.type==='forcefieldBreak')return this.forcefieldShatter(e);
  if(e.type==='forcefieldGranted'||e.type==='forcefieldHit')return this.forcefieldPulse(e);
  if(e.type==='typhoonClusterBurst'||e.type==='typhoonBombletBlast')return this.drawClusterBurst(e);
  if(e.type==='a10CannonImpact')return drawA10CannonImpact(this,e);
  if(e.type==='cannonMuzzle'||e.type==='hmgMuzzle'){
   const visualMuzzle=this.armorMuzzles?.get(e.sourceId)?.[e.weapon];
   drawVehicleMuzzle(this,e,visualMuzzle);return;
  }
  if(e.type==='tankMuzzleSmoke')return drawTankMuzzleSmoke(this,e);
  if(e.type==='zblCanisterBurst')return drawZblCanisterBurst(this,e);
  if(e.type==='zblDragonImpact')return drawZblDragonImpact(this,e);
  if(e.type==='cannonExplosion'){
   const reach=(e.radius||125)*1.06+100,high=e.h??0;
   // Check the ground footprint first, then the projected contact if needed.
   if(this.worldBoundsVisible(e.x,e.z,reach,reach,-45,190)){drawCannonBlast(this,e);return;}
   const world=this.project(e.x,e.z,high),surface=projectileContactScreen(this,e);
   if(this.worldBoundsVisible(e.x,e.z,reach,reach,high-60,high+225,surface.x-world.x,surface.y-world.y))drawCannonBlast(this,e);
   return;
  }
  if(e.type==='armorRicochet'){drawArmorRicochet(this,e);return;}
  if(e.type==='ztz100Intercept'){drawZtz100Intercept(this,e);return;}
  if(e.type==='penetratorImpact'){drawPenetratorImpact(this,e);return;}
  if(e.type==='leopardCriticalImpact'){drawLeopardCriticalImpact(this,e);return;}
  if(e.type==='missileExplosion'){return drawMissileBlast(this,e);}
  if(e.type==='nuclearExplosion'){return drawNuclearBlast(this,e);}
  const type=e.type,keys={explosion:'Explosion',blood:'Blood',heal:'Heal',muzzle:'Muzzle',spark:'Spark'};
  const key=keys[type]||'Spark',sequence=this.assets?.animations[key]?.idle;if(!sequence)return;
  const duration=e.duration??(type==='explosion'?.7:type==='muzzle'?.08:.35),progress=clamp(1-(e.life??duration)/duration,0,.999);const f=this.assets.frames[sequence[Math.floor(progress*sequence.length)]];if(!f)return;
  const shooter=type==='muzzle'&&this.game.units.find(u=>u.id===e.unitId),p=shooter?{...this.aimPose(shooter).muzzle,scale:this.project(shooter.x,shooter.z).scale}:projectileContactScreen(this,e),blastScale=3.4,s=Math.max(.5,p.scale*(type==='explosion'?blastScale:type==='muzzle'?1:1.6)),c=this.ctx;
  const left=this.snap(p.x-f.px*s),top=this.snap(p.y-(['muzzle','spark'].includes(type)?32:f.py)*s),width=f.w*s,height=f.h*s;
  if(left+width<0||left>this.width||top+height<0||top>this.height)return;
  let ink=type==='blood'?clamp((e.life??.2)*4,0,.9):1;
  if(type==='spark'){
   // Unlocated armour damage (including splash and burning) uses a legacy
   // feedback sprite at the vehicle origin. Do not light the ground there.
   const b=e.projectile;
   if(e.armorImpact||e.amount==null){
    const channel=b?.weapon==='ZBLCanister'?'dragonSpark':
     b?.visual==='cannon'||b?.blastRadius>0||b?.weapon==='BMPTAutocannon'?'shellSpark':'gunSpark';
    const life=clamp((e.life??.13)/(e.duration??.13),0,1);
    flashLight(this,channel,p,e.armorImpact?57:44,life**1.35);
    if(channel==='gunSpark')gunImpactGlints(this,e,p,life);
    ink=lightInk(this,channel,.43);
   }
  }else if(type==='muzzle'){
   flashLight(this,'muzzleLight',p,50,(1-progress)**1.4);
   ink=lightInk(this,'muzzleLight');
  }else if(type==='explosion')flashLight(this,'blastLight',p,Math.min(e.radius||132,208),(1-progress)**2);
  const tex=frameTexture(this.assets.atlas,f);
  c.save();c.globalAlpha=ink;c.drawImage(tex.image,tex.x,tex.y,f.w,f.h,left,top,width,height);c.restore();
  if(type==='muzzle'&&e.ace){
   const base=shooter&&this.aimPose(shooter).p,angle=base?Math.atan2(p.y-base.y,p.x-base.x):e.facing<0?Math.PI:0;
   aceFlash(this,p,angle,(e.weapon==='HeavyRPG'?68:e.weapon==='HeavyFlamethrower'?26:47)*p.scale,1-progress);
  }
 }
 aimIndicator(){
  const {x,y}=this.pointer;
  if(this.aimControlsBlocked||this.supportTarget||this.drag||x<0||y<0||x>this.width||y>this.height||this.game.state?.winner!=null)return null;
  const unit=this.game.player;
  if(!unit||unit.hp<=0||['wounded','death','ride'].includes(unit.state))return null;
  if(isBannerAssaultUnit(unit)){
   const jump=unit.pounce,disabled=this.game.time<(unit.disabledUntil??0);
   const landing=unit.bannerTruck||disabled?null:jump?{x:jump.x+jump.dx,z:jump.z+jump.dz}
    :manualDivePoint(this.game,unit,this.aimWorldAt(x,y));
   return {x,y,lines:[],reticleStyle:'assault',hold:detonationProgress(unit),disabled,landing,unit};
  }
  const tankAim=unit.kind==='tank',armorAim=this.game.isDeployedArmor?.(unit)&&!!unit.cannon;
  const aim=this.aimWorldAt(x,y),weapon=armorAim?unit.cannon.weapon:unit.mounted?'PK':unit.weapon,w=WEAPONS[weapon];
  const lines=[];
  let spread=0,dispersion=0;
  const showGuide=!unit.action&&!unit.reloadTime&&!(unit.h>1)&&!vehicleThermobaricDisabled(unit,this.game.time);
  const addWeapon=(key,actor,from,dx,dz,pose)=>{
   const profile=WEAPONS[key],range=weaponRange(actor,profile);
   if(!tankAim||key==='AbramsCannon'){
    spread=maximumShotSpread(actor,profile,this.game.time);
    const distance=Math.min(range,Math.hypot(aim.x-from.x,aim.z-from.z));
    const projectedDistance=distance*this.project(aim.x,aim.z).scale;
    // Keep the cannon's recovery visible even when the pointer is close to the muzzle.
    dispersion=Math.tan(spread)*(tankAim?Math.max(TANK_RETICLE_REFERENCE_PIXELS,projectedDistance):projectedDistance);
   }
   if(!showGuide)return;
   const to={x:from.x+dx*range,z:from.z+dz*range,h:from.h};
   const line={weapon:key,range,from,to};
   const painted=pose&&this.armorMuzzles.get(unit.id)?.[key];
   const muzzle=painted??pose?.muzzle,root=pose?.boreScreenOrigin??pose?.pivot;
   const angle=painted?.angle??(muzzle&&root?Math.atan2(muzzle.y-root.y,muzzle.x-root.x):NaN);
   if(muzzle&&Number.isFinite(angle)){
    // Preserve the projected range, but extend the actual painted barrel.
    // The side profile's mantlet and depth perspective give it a different
    // axis than a chord from the decorative muzzle to the world ray's end.
    const start=this.project(from),end=this.project(to);
    const reach=Math.hypot(end.x-start.x,end.y-start.y);
    line.screenFrom={x:muzzle.x,y:muzzle.y};
    line.screenTo={x:muzzle.x+Math.cos(angle)*reach,y:muzzle.y+Math.sin(angle)*reach};
   }
   lines.push(line);
  };
  if(tankAim){
   for(const [slot,key] of [['cannon','AbramsCannon'],['coax','AbramsCoax']]){
    if(slot==='coax'&&unit.ultimateKind==='leviathan')continue;
    const pose=this.abramsGunPose(unit,slot);
    addWeapon(key,unit[slot]||unit,pose.worldMuzzle,pose.dx,pose.dz,pose);
   }
  }else if(armorAim){
   const pose=this.vehicleGunPose(unit);
   addWeapon(weapon,unit.cannon,pose.worldMuzzle,pose.dx,pose.dz,pose);
  }else if(w&&!w.melee&&unit.kind!=='monster'){
   const {h,muzzle}=this.aimPose(unit),origin=this.screenToWorld(muzzle.x,muzzle.y,h);
   const vx=aim.x-unit.x,vz=aim.z-unit.z,length=Math.hypot(vx,vz);
   const state=unit.crouched&&!unit.moving?'crouch':unit.anim||'idle';
   const mountedForward=!unit.mounted||vx*(unit.team===0?1:-1)>=length*.1;
   if(length>1e-8){
    addWeapon(weapon,unit,{...origin,h},vx/length,vz/length);
    if(!mountedForward||!AIMED_ANIMATIONS.includes(state))lines.length=0;
   }
  }
  const [reticleStyle,color,reticleVariant]=tankAim&&isNextAbramsPenetrator(unit.cannon)
   ?['penetrator','#a8fff0',0]:RETICLE_PROFILES[weapon]??RETICLE_PROFILES.AK;
  const target=this.pickUnit(x,y,{enemiesOnly:true});
  const gap=tankAim?5+dispersion/(1+dispersion/TANK_RETICLE_MAX_DISPERSION):clamp(5+dispersion,5,54);
  return {x,y,weapon,spread,gap,lines,target,reticleStyle,reticleColor:target?RETICLE_ON_TARGET:color,reticleVariant};
 }
 assaultCursor({x,y,unit,hold,disabled,landing}){
  const ink='#0c151bea',gold='#ffe19a',tint=disabled?'#9daeb4':hold?'#ff8752':gold;
  const marker=(x,y,r,color)=>{
   const points=[{x,y:y-r},{x:x+r,y},{x,y:y+r},{x:x-r,y}];
   this.poly(points,'#191e2685',ink,4);this.poly(points,'#00000000',color,1.5);
  };
  if(landing&&!hold){
   const a=this.project(unit.x,unit.z),b=this.project(landing.x,landing.z);
   const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
   for(let d=12;d<len-9;d+=13){
    const p={x:a.x+dx*d/len,y:a.y+dy*d/len},q={x:a.x+dx*(d+6)/len,y:a.y+dy*(d+6)/len};
    this.line(p,q,'#17202aa8',3);this.line(p,q,'#ffe3a4db',1.5);
   }
   if(Math.hypot(b.x-x,b.y-y)>12)marker(b.x,b.y,7,gold);
  }
  marker(x,y,5,tint);
  // The progress ring fills clockwise. Keep the landing point legible at low zoom.
  const steps=24;
  for(let j=0;j<steps;j++){
   if(!hold&&j%6)continue;
   const a=(j/steps-.25)*Math.PI*2,l=hold?16:15;
   const p={x:x+10*Math.cos(a),y:y+10*Math.sin(a)},q={x:x+l*Math.cos(a),y:y+l*Math.sin(a)};
   this.line(p,q,ink,4);
   this.line(p,q,!hold?tint:j<hold*steps?(hold>.75?'#ff7e49':'#ffce69'):'#a5b3b765',2);
  }
 }
 cursor(){
  const indicator=this.aimIndicator();
  if(this.canvas.style){const cursor=indicator?'none':'';if(this.canvas.style.cursor!==cursor)this.canvas.style.cursor=cursor;}
  if(!indicator)return;
  if(indicator.reticleStyle==='assault'){this.assaultCursor(indicator);return;}
  const {lines}=indicator,training=this.game.training?.diagnostics;
  for(const line of lines){
   const points=aimGuidePoints(this,line);
   for(let i=1;i<points.length;i++)this.line(points[i-1],points[i],'#f3a4a64e',1);
   if(line.weapon!==indicator.weapon||!line.screenFrom&&!training)continue;
   const start=points[0],marker=aimMarkerOnGuide(start,points.at(-1),indicator);
   if(!marker)continue;
   if(training){
    const offset=Math.tan(indicator.spread)*marker.distance;
    const dx=-Math.sin(marker.angle)*offset,dy=Math.cos(marker.angle)*offset;
    this.poly([start,{x:marker.x+dx,y:marker.y+dy},{x:marker.x-dx,y:marker.y-dy}],'#f7ca6921','#f7ca697e');
   }
   if(training||Math.hypot(marker.x-indicator.x,marker.y-indicator.y)>7){
    const {x,y}=marker;
    this.poly([{x:x-5,y},{x,y:y-5},{x:x+5,y},{x,y:y+5}],'#132a2e','#85e7ca');
   }
  }
  drawAimReticle(this,indicator);
 }
 drawCombatant(o){
  if(this.lights)this.lights.opacity=o.opacity??1;
  if(o.kind===1)this.vehicle(o.item);
  else if(o.kind===5)this.armoredVehicle(o.item);
  else if(o.settled)drawRemains(this,o.item,remainsOpacity(o.item.deadTime,corpseDuration(o.item)));
  else this.unit(o.item);
  if(o.item.faults)drawFaults(this,o.item);
  if(o.item.kind==='human')drawPressure(this,o.item);
  if(o.item.tideFlag)drawTideFlag(this,o.item);
  if(o.item.bannerGas)drawBannerCoating(this,o.item);
  if(o.item.burning)drawBurningUnit(this,o.item);
  if(this.lights)this.lights.opacity=1;
 }
 drawSightTransition(objects,first,end){
  // Blend whole sprites once so the arms, hull plates and indicators stay
  // opaque to one another. Keep the same depth order, batching only neighbors
  // with exactly the same fade (large groups in changing weather).
  const step=this.pixelStep||1,opacity=objects[first].opacity;
  let left=this.width,top=this.height,right=0,bottom=0;
  for(let i=first;i<end;i++){
   const o=objects[i],u=o.item,p=this.project(u.x,u.z,u.h||0);
   const armor=u.kind==='tank'||o.kind===1||o.kind===5,boss=u.monsterVariant==='overlord';
   const monster=u.kind==='monster';
   const side=(boss?MONSTER_BOSS_ART_BOUNDS.side:armor?(this.lights?.headlights?700:460):monster?220:150)*p.scale+26;
   const above=(boss?MONSTER_BOSS_ART_BOUNDS.top:armor?395:monster?260:180)*p.scale+42;
   const below=(boss?MONSTER_BOSS_ART_BOUNDS.bottom:armor?210:120)*p.scale+Math.max(0,u.h||0)*p.scale+20;
   left=Math.min(left,p.x-side);right=Math.max(right,p.x+side);
   top=Math.min(top,p.y-above);bottom=Math.max(bottom,p.y+below);
  }
  const x=Math.max(0,Math.floor(left/step)),y=Math.max(0,Math.floor(top/step));
  const w=Math.ceil(Math.min(this.width,right)/step)-x,h=Math.ceil(Math.min(this.height,bottom)/step)-y;
  if(w<=0||h<=0)return;
  const main=this.ctx,layer=this.sightLayer??=outlineLayer();
  if(!layer){
   main.save();main.globalAlpha=opacity;
   for(let i=first;i<end;i++)this.drawCombatant(objects[i]);
   main.restore();return;
  }
  if(w>layer.width)layer.width=Math.ceil(w/64)*64;
  if(h>layer.height)layer.height=Math.ceil(h/64)*64;
  const ctx=layer.getContext('2d');
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=false;
  ctx.setTransform(1/step,0,0,1/step,-x,-y);
  this.ctx=ctx;
  try{for(let i=first;i<end;i++)this.drawCombatant(objects[i]);}finally{this.ctx=main;}
  main.save();main.globalAlpha=opacity;
  main.drawImage(layer,0,0,w,h,x*step,y*step,w*step,h*step);main.restore();
 }
 draw(dt=1/60){
  if(this.canvas.clientWidth>0&&this.canvas.clientHeight>0&&(this.width!==this.canvas.clientWidth||this.height!==this.canvas.clientHeight))this.resize();
  this.syncNuclearZoom();
  this.clock+=Math.min(.1,dt||0);this.scale=viewportBaseScale(this.width)*this.camera.zoom;
  const hero=this.game.player,{width,depth}=this.worldSize();
  if(hero&&this.camera.follow!==false&&this.camera.followPlayer!==false){const k=1-Math.exp(-Math.min(.1,dt||.016)*(this.cinema?3.9:7));const lead=this.game.training?Math.min(this.game.training.options.range*.51,this.width*.262/this.scale):0;
   this.camera.x+=(hero.x+lead-this.camera.x)*k;this.camera.z+=(hero.z-this.camera.z)*k;}
  const half=this.width/(this.scale*2);this.camera.x=half>width/2?width/2:clamp(this.camera.x,half,width-half);
  // Leave room to follow the soldier near the field edges in a short viewport.
  const headRoom=hero?.supportRole==='heavy'?150+78*(HEAVY_INFANTRY_HEIGHT_SCALE-1):150;
  const groundScale=this.scale*.68,topInset=Math.min(depth*.24,Math.max(0,(this.height*.57-headRoom*this.scale-24)/groundScale)),bottomInset=Math.min(depth*.24,Math.max(0,(this.height*.43-24)/groundScale));
  this.camera.z=clamp(this.camera.z,topInset,depth-bottomInset);
  this.updateShake();
  const c=this.ctx;c.setTransform(1/this.pixelStep,0,0,1/this.pixelStep,0,0);c.imageSmoothingEnabled=false;c.clearRect(0,0,this.width,this.height);this.drawEnvironmentLayer();this.boxes=[];this.armorMuzzles.clear();
  if(!this.assets)return;
  beginBattleLights(this,this.replayView?null:hero);
  if(this.game.training)drawTrainingTargets(this);
  else{drawSceneGround(this);drawFittings(this,false);}
  drawFieldGround(this);debrisBed(this);
  drawBreachGround(this);
  const site=this.game.state?.canalRelay??this.game.state?.facility;
  if(site)drawCanalRelay(this,site);
  if(!this.cinema)drawStandingOrder(this);
  this.nuclearCraters();
  if(this.sceneryKey!==this.game.state||this.sceneryRevision!==this.game.scene?.revision){
   this.sceneryKey=this.game.state;this.sceneryRevision=this.game.scene?.revision;
   this.scenery=this.game.training?[]:curatedScenery(this.game,createScenery(this.game));
  }
  for(const support of this.game.supports||[]){
   if(support.kind==='banner-mist')drawMistGround(this,support);
   else if(support.kind==='missile'&&!this.cinema)this.missileGround(support);
   else if(support.kind==='a10')this.airstrikeGround(support);
   else if(support.attackPattern===WZ10_PATTERN)this.wz10Ground(support);
   else if(support.kind==='incendiary')drawFactionIncendiaryShadow(this,support);
  }
  for(const zone of this.game.incendiaryZones||[])drawBurningZone(this,zone);
  const objects=[];for(const o of this.scenery||[])objects.push({z:o.sortZ??o.z,kind:4,item:o});for(const o of this.game.covers||[]){if(o.terrainSolid&&terrainIsPit(o)&&this.game.map?.layout)continue;
   if(this.graphics&&!o.terrainSolid&&!this.worldBoundsVisible(o.x,o.z,205,90,-90,162))continue;
   objects.push({z:o.terrainSolid?o.z+o.d/2:o.z,kind:0,item:o});}for(const o of this.game.supplyStations||[])if(!this.graphics||this.worldBoundsVisible(o.x,o.z,625,600,-140,252))objects.push({z:o.z,kind:3,item:o});
  if(this.graphics?.motion!==false)for(const fall of this.game.scene?.collapses||[]){
   const o=fall.building,age=this.game.time-fall.born;
   if(age>=0&&age<FACADE_SECONDS&&this.worldBoundsVisible(o.x,o.z,o.w/2+80,o.d/2+68,-55,o.h+105)){
    objects.push({z:o.z+o.d/2,kind:0,item:o,fall});
   }
  }
  collectRemains(this,objects);
  for(const v of this.game.vehicles||[]){
   if(this.graphics&&!this.worldBoundsVisible(v.x,v.z,700,100,-140,280))continue;
   const opacity=this.replayView?1:sightOpacity(this.game,v);
   if(opacity>0)objects.push({z:v.z,kind:1,item:v,opacity});
  }
  const tower=this.game.state?.signalTower;
  if(tower)objects.push({z:tower.z+26,kind:6,item:tower});
  if(this.game.state?.breakthrough)for(const p of this.game.state.breakthrough.sites)objects.push({z:p.z-75,kind:7,item:p});
  // Collect designators once, before fog and viewport culling. An off-screen
  // spotter can mark an on-screen target just as a visible one can.
  this.liveSpotters=[];
  for(const u of this.game.units||[]){
   if(u.t90TeamFireMark)this.liveSpotters.push(u);
   if(u.state==='ride'||Number.isFinite(u.wreckVisualAge))continue;
   const opacity=this.replayView?1:sightOpacity(this.game,u);
   if(opacity<=0)continue;
   const side=u.kind==='tank'?(this.lights.headlights?700:440):165;
   if(this.graphics&&u.monsterVariant!=='overlord'&&!this.worldBoundsVisible(u.x,u.z,side,90,-115,(u.h??0)+300))continue;
   if(u.kind==='tank'||u.monsterVariant==='overlord'){
    if(opacity<1){c.save();c.globalAlpha=opacity;}
    if(u.kind==='tank')this.abramsEscortRadius(u);
    else if(!this.cinema)drawMonsterBossWarning(this,u);
    if(opacity<1)c.restore();
   }
   objects.push({z:u.z,kind:2,item:u,opacity});
  }
  for(const support of this.game.supports||[])if(support.kind==='armor'&&!Number.isFinite(support.wreckVisualAge)){
   if(this.graphics&&!this.worldBoundsVisible(support.x,support.z,this.lights.headlights?700:440,95,-140,280))continue;
   const opacity=this.replayView?1:sightOpacity(this.game,support);
   if(opacity>0)objects.push({z:support.z,kind:5,item:support,opacity});
  }
  for(const wreck of this.game.armorWrecks||[]){
   if(this.graphics&&!this.worldBoundsVisible(wreck.x,wreck.z,440,165,-195,620))continue;
   const opacity=this.replayView?1:sightOpacity(this.game,wreck);
   if(opacity>0)objects.push({z:wreck.z,kind:wreck.kind==='tank'?2:5,item:wreck,opacity});
  }
  for(const a of this.game.scene?.verge??[])if(this.worldBoundsVisible(a.x,a.z,185,90,-40,210))objects.push({z:a.z,kind:8,item:a});
  objects.sort((a,b)=>a.z-b.z||a.kind-b.kind||String(a.item.id).localeCompare(String(b.item.id)));
  prepareOcclusion(this,objects);
  this.rankPass=[];
  this.driverBadges=this.game.state?.mistVisionUntil>this.game.time&&this.game.playerId!=null?[]:null;
  for(let i=0;i<objects.length;i++){
   const o=objects[i];
   if(o.opacity<1){
    const first=i;
    while(objects[i+1]?.opacity===o.opacity)i++;
    this.drawSightTransition(objects,first,i+1);
    continue;
   }
   if(o.kind===1||o.kind===2||o.kind===5){this.drawCombatant(o);if(o.item.parachute)drawBreachParachute(this,o.item);continue;}
   if(o.fall){drawArchitecture(this,o.item,o.fall);continue;}
   if(o.kind===0){if(this.game.training&&o.item.id==='training-wall')drawTrainingWall(this,o.item);else this.cover(o.item);drawImpactWear(this,o.item);animateSite(this,o.item);}
   else if(o.kind===3)this.supply(o.item);
   else if(o.kind===4)drawSceneryProp(this,o.item,this.graphics?.motion===false?0:this.clock);
   else if(o.kind===6)this.signalTower(o.item);
   else if(o.kind===7)drawBreachStructure(this,o.item);
   else if(o.kind===8)drawVerge(this,o.item);
   if(o.item.burning)drawBurningUnit(this,o.item);
  }
  this.liveSpotters=null;
  drawFittings(this,true);
  drawCollapseEffects(this);
  for(const zone of this.game.abramsSmokeZones||[])this.abramsSmoke(zone);
  for(const zone of this.game.supports||[])if(zone.kind==='banner-mist')drawBannerMist(this,zone);
  drawLooseParticles(this);
  this.missileSmoke();
  for(const g of this.game.grenades||[])this.grenade(g);for(const b of this.game.bullets||[])this.bullet(b);for(const t of this.game.traces||[])this.trace(t);for(const e of this.game.effects||[]){
   this.effect(e);
   if(e.aceImpact)aceImpact(this,e,projectileContactScreen(this,e));
  }
  const visibleTeam=!this.replayView&&playerMistBlind(this.game)?Number(this.game.config.playerTeam):undefined;
  this.aircraftTrails(visibleTeam);
  for(const support of this.game.supports||[]){
   if(visibleTeam!==undefined&&support.team!==visibleTeam)continue;
   if(support.kind==='a10'||support.attackPattern===WZ10_PATTERN)this.airstrike(support);
   else if(support.kind==='missile')this.missile(support);
   else if(support.kind==='incendiary')drawFactionIncendiaryAirstrike(this,support);
  }
  for(const u of this.game.state?.ultimates??[])if(['rolling','aegis','swarm'].includes(u.kind))drawUltimateAir(this,u);
  for(const missile of this.game.supportMissiles||[])this.bradleyMissile(missile);
  // Banded pixel vignette instead of antialiased blur or photographic overlays.
  this.rect(0,0,this.width,10,'#0c202944');this.rect(0,10,this.width,9,'#0c202922');this.rect(0,this.height-12,this.width,12,'#0c202933');
  drawClimate(this);
  drawBattleLights(this);
  drawMistVision(this);
  if(this.cinema||this.replayView)return;
  drawSelection(this);
  drawDriverBadges(this);
  // Rank insignia remain legible at night but keep the sprite's exact fog fade.
  drawRankPass(this);
  drawBreachOverlay(this);
  if(this.game.state?.horde?.siege)drawSiegeOverlay(this);
  if(this.game.training?.diagnostics)drawTrainingVolumes(this);
  if(!this.cinema)drawUltimateHints(this);
  this.targeting();this.cursor();
 }
}
export default Renderer;
