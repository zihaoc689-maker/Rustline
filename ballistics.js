import {BANNER,bannerInMist} from './banner-rules.js';
import {bonuses,isAce} from './veterancy.js';
import {WEAPONS} from './arsenal.js';
import {trainingShot,reportProjectileContact} from './battle-report.js';
import {spotProjectileHit} from './air-recon.js';
import {clamp} from './catalog.js';
import {constrainedVehicleAim,constrainedVehicleFiringAngle,groundPerspective,tankBoreGeometry,tankBoreRoot,tankBoreSlot,zblCanisterBore,ztz100RoofBore,VEHICLE_AIM_RULES,VEHICLE_TRAVERSE_SPEEDS} from './vehicle-aim.js';
import {referenceGroundBore,referenceGroundRoot,referenceGunSlot} from './reference-vehicle-layout.js';
import {bulletHeightAt,quadraticRoots,rayBox,structureContact} from './structure-occlusion.js';
export {bulletHeightAt};
import {BATTLE_RULES,HEAVY_INFANTRY_HEIGHT_SCALE,SIMULATION_STEP_SECONDS} from './battle-rules.js';
import {directWeaponDamageMultiplier,t90CloseDefenseTarget,t90TeamFireActive,leopardControlDurationMultiplier,VEHICLE_PASSIVE_RULES} from './faction-support.js';
import {ZTZ100_PASSIVES,findZtz100Intercept,interceptZtz100Threat,isZtz100DefenseShell,repairZtz100FromShell,triggerZtz100ImpactSpeed} from './ztz100-passives.js';
import {attachIncendiaryBurn} from './incendiary-support.js';
import {groundVehicleHitVolumes,groundVehicleHull} from './ground-vehicle-collision.js';
import {grazeFixture} from './field-debris.js';
import {breakProp} from './scene-state.js';
import {handlingMultiplier,pressureCells,passingFire} from './infantry-pressure.js';
import {INFANTRY_MAX_HORIZONTAL_REACH,INFANTRY_SPRITE_SCALE,infantrySpritePose} from './infantry-silhouette.js';
import {MONSTER_MAX_HORIZONTAL_REACH,monsterFrameBounds,monsterSpritePose} from './monster-silhouette.js';
import {HEAVY_RPG_MUZZLE_X,HEAVY_RPG_PROJECTILE_SPEED,HEAVY_RPG_TRAIL} from './heavy-rpg.js';

// World units per second. Apply the same v1.47 speed increase to all gun rounds.
export const BULLET_SPEED_MULTIPLIER=1.25;
const baseBulletSpeeds={Uboyneg:1950,DoubleBarrel:1450,AK:1950,Abakan:2100,VAL:1650,Toz:1500,Varlet:1600,M7:2200,M240:2050,RiotSMG:1600,USAS12:1550,PK:2150,Gatling:2200,BradleyCannon:1700,ZBLCanister:3120,BradleyHMG:2500,BMPTAutocannon:3125,AbramsCannon:2700,AbramsCoax:2400,AbramsRemote:2500};
export const BULLET_SPEEDS=Object.freeze({
 ...Object.fromEntries(Object.entries(baseBulletSpeeds).map(([weapon,speed])=>[weapon,speed*BULLET_SPEED_MULTIPLIER])),
 HeavyRPG:HEAVY_RPG_PROJECTILE_SPEED,HeavyFlamethrower:720,
});
const defaultBulletSpeed=1900*BULLET_SPEED_MULTIPLIER;
export const isVehicleGun=weapon=>Object.hasOwn(VEHICLE_TRAVERSE_SPEEDS,weapon);
const isArmoredVehicle=unit=>unit.kind==='tank'||unit.vehicleKind==='bradley';
// All five tank guns use the same shell. Apply the target modifier once, at
// contact or splash resolution, so cover and monster damage stay unchanged.
export const TANK_TARGET_DAMAGE=Object.freeze({vehicle:1.5,infantry:.5});
function shellTargetScale(b,u){
 if(b.weapon!=='AbramsCannon')return 1;
 return isArmoredVehicle(u)?TANK_TARGET_DAMAGE.vehicle:u.kind==='human'?TANK_TARGET_DAMAGE.infantry:1;
}
export const armoredVehiclePriority=(a,b)=>Number(isArmoredVehicle(b))-Number(isArmoredVehicle(a));
const armorVolumesByPose=new WeakMap();

function collisionVolumes(unit,fieldDepth){
 const {x,z,h,referenceGroundModel,supportFaction,kind,vehicleKind}=unit;
 const facing=unit.direction||(unit.team===1?-1:1);
 const turret=unit.cannon?.facing??unit.facing??facing;
 const old=armorVolumesByPose.get(unit);
 // Aim and both collision phases share contours while the hull and turret stay in the same pose.
 if(old&&old.x===x&&old.z===z&&old.h===h&&old.facing===facing&&old.turret===turret
  &&old.referenceGroundModel===referenceGroundModel&&old.supportFaction===supportFaction
  &&old.kind===kind&&old.vehicleKind===vehicleKind&&(!fieldDepth||old.fieldDepth===fieldDepth))return old.volumes;
 const volumes=groundVehicleHitVolumes(unit,fieldDepth);
 armorVolumesByPose.set(unit,{x,z,h,facing,turret,referenceGroundModel,supportFaction,kind,vehicleKind,fieldDepth,volumes});
 return volumes;
}

/** Retain the selected unit while shifting ground AI fire to its armored center. */
export function armoredFiringPoint(target){
 if(!target||!isArmoredVehicle(target))return null;
 const [hull,turret]=collisionVolumes(target);
 if(!hull)return null;
 const x=(hull.minX+hull.maxX)/2;
 const top=Math.max(hull.maxH,turret?.maxH??hull.maxH);
 const preferred=clamp((hull.minH+top)/2,Math.max(0,hull.minH),hull.maxH);
 const armorAimHeight=hull.contour?contourAimHeight(hull.contour,x)??preferred:preferred;
 return {target,id:target.id,x,z:(hull.minZ+hull.maxZ)/2,armorAimHeight};
}

export const COVER_BLOCK_CHANCE=.75;
const TRACTION_HIT_FEEDBACK_SECONDS=.9;
const RICOCHET_EFFECT_SECONDS=.40;
const RICOCHET_FEEDBACK_SECONDS=.9;
const MAIN_CANNONS=new Set(['AbramsCannon','BradleyCannon','BMPTAutocannon']);
const MUZZLE_PIXELS={Uboyneg:61,DoubleBarrel:58,AK:62,Abakan:62,VAL:62,Toz:58,Varlet:57,M7:61,M240:62,RiotSMG:55,USAS12:61,PK:85,Gatling:85,HeavyRPG:HEAVY_RPG_MUZZLE_X,HeavyFlamethrower:71};
export const HEAVY_FLAME_WAKE=Object.freeze({LENGTH:200,FADE_SECONDS:.42});
const IMPACT_TRACER_LENGTH={AbramsCoax:110,AbramsCannon:110,BMPTAutocannon:105,HeavyRPG:HEAVY_RPG_TRAIL.LENGTH,HeavyFlamethrower:HEAVY_FLAME_WAKE.LENGTH};
export const HYENA_TRACER=Object.freeze({LENGTH:110,FADE_SECONDS:.075});
export const ROOF_MG_TRACER=Object.freeze({LENGTH:45,FADE_SECONDS:.09});
export const ZBL_FRAGMENT_TRAIL=Object.freeze({LENGTH:180,FADE_SECONDS:.12});
export const ABRAMS_PENETRATOR_RULES=Object.freeze({INTERVAL:4,DAMAGE_MULTIPLIER:1.80,SPEED_MULTIPLIER:1.5,RANGE_MULTIPLIER:2,COLLISION_PADDING:18});
function isAbramsPenetratorRound(actor,sequence){
 return !!actor?.abramsPenetrator&&sequence>0&&sequence%ABRAMS_PENETRATOR_RULES.INTERVAL===0;
}
export const isNextAbramsPenetrator=actor=>isAbramsPenetratorRound(actor,(actor?.shotSequence??0)+1);
// Targeting previews the next round. Projectile creation passes the round that was just fired.
export function weaponRange(unit,weapon,penetrating=weapon.name==='AbramsCannon'&&isNextAbramsPenetrator(unit)){
 const roundMultiplier=penetrating?ABRAMS_PENETRATOR_RULES.RANGE_MULTIPLIER:1;
 return weapon.range*(unit.weaponRangeMultiplier??1)*roundMultiplier;
}
export const ABRAMS_PENETRATOR_TRAIL=Object.freeze({LENGTH:840,FADE_SECONDS:1.5});
export const LEOPARD_CRITICAL_TRAIL=Object.freeze({LENGTH:405,FADE_SECONDS:.45});
export const EUROPEAN_CANNON_WAKES=Object.freeze({
 cv90Cannon:Object.freeze({LENGTH:360,FADE_SECONDS:.26}),
 leopardCannon:Object.freeze({LENGTH:400,FADE_SECONDS:.34}),
});
const LEOPARD_CRITICAL_IMPACT_SECONDS=.42;
const PELLET_JITTER=.12;
export const SHOT_SPREAD_RULES=Object.freeze({
 BUILD_TIME_MULTIPLIER:1.35,MAX_STEP:1/3,RECOVERY_GRACE_SECONDS:.08,RECOVERY_SECONDS:.85,
});
export const TANK_CANNON_SPREAD_RULES=Object.freeze({
 BASE_MULTIPLIER:1.62,BLOOM_MULTIPLIER:5,RECOVERY_SECONDS:3.5,LEOPARD_PARKED_RECOVERY_MULTIPLIER:1.75,
});
export const BURNING_ARMOR_SPREAD_MULTIPLIER=3;
const spreadProfile=(maxMultiplier,baseBuildSeconds)=>Object.freeze({maxMultiplier,buildSeconds:baseBuildSeconds*SHOT_SPREAD_RULES.BUILD_TIME_MULTIPLIER});
export const WEAPON_SPREAD_PROFILES=Object.freeze({
 Uboyneg:spreadProfile(1.45,2.4),
 DoubleBarrel:spreadProfile(1.9,2.3),
 AK:spreadProfile(2.15,1.15),
 Abakan:spreadProfile(2.05,1.2),
 VAL:spreadProfile(2.1,1.05),
 Toz:spreadProfile(1.8,3.25),
 Varlet:spreadProfile(2.35,1),
 M7:spreadProfile(1.8,1.6),
 M240:spreadProfile(2.6,.9),
 RiotSMG:spreadProfile(2.25,1.1),
 USAS12:spreadProfile(2.1,1.35),
 PK:spreadProfile(2.5,.95),
 Gatling:spreadProfile(2.75,.85),
 HeavyRPG:spreadProfile(1.18,3),
 HeavyFlamethrower:spreadProfile(1.35,1.1),
 ZBLCanister:spreadProfile(1.45,3.4),
 BradleyCannon:spreadProfile(1.6,2.55),
 BradleyHMG:spreadProfile(2.55,1),
 BMPTAutocannon:spreadProfile(2,1.8),
 AbramsCannon:spreadProfile(1.3,13.5),
 AbramsCoax:spreadProfile(2.3,1.05),
 AbramsRemote:spreadProfile(2.5,.95),
});
// A downed unit remains alive for rescue and melee, but is not a bullet collider.
const bulletCollider=u=>u.hp>0&&u.state!=='death'&&u.state!=='ride'&&u.state!=='wounded';
const bulletTargetRadius=(target,padding=0)=>target.radius*(target.crouched?.85:1)+padding;
const aboveBulletReach=(unit,shape)=>unit.h>100&&!shape?.infantry;

function spreadCharge(unit,weapon,time){
 const shot=(unit.mounted??unit).shotSpread;
 if(!shot||shot.weapon!==weapon.name||!Number.isFinite(time))return 0;
 const idle=Math.max(0,time-shot.time-shot.interval-SHOT_SPREAD_RULES.RECOVERY_GRACE_SECONDS);
 const recovery=weapon.name==='AbramsCannon'&&isAce(unit)?1.25:1;
 return Math.max(0,shot.charge-idle*recovery/SHOT_SPREAD_RULES.RECOVERY_SECONDS);
}

function sustainedSpreadMultiplier(unit,weapon,time){
 const maxMultiplier=WEAPON_SPREAD_PROFILES[weapon.name]?.maxMultiplier??1;
 const cap=Math.max(1,maxMultiplier*(unit.spreadCapMultiplier??1));
 return Math.min(cap,1+(maxMultiplier-1)*spreadCharge(unit,weapon,time));
}

/** Credit only the simulated portion of this update spent parked. */
export function advanceLeopardCannonRecovery(unit,time,dt,parked){
 const shot=unit.shotSpread;
 if(!shot?.recoilSpread||time<=shot.recoilSampledAt)return;
 const elapsed=Math.min(dt,time-shot.recoilSampledAt);
 if(parked&&elapsed>0){
  shot.parkedRecoveryCredit+=elapsed*(TANK_CANNON_SPREAD_RULES.LEOPARD_PARKED_RECOVERY_MULTIPLIER-1);
 }
 shot.recoilSampledAt=time;
}

export function weaponSpread(unit,weapon,time){
 if(unit.zeroSpread)return 0;
 const multiplier=sustainedSpreadMultiplier(unit,weapon,time);
 const spread=weapon.spread*(unit.player?.55:1.35)*(unit.crouched?.58:1);
 const burnSpread=unit.weaponVehicle?.burning?.remaining>0?BURNING_ARMOR_SPREAD_MULTIPLIER:1;
 const mistSpread=bannerInMist(unit.weaponVehicle??unit,time)?BANNER.mist.spread:1;
 const shotMultiplier=(unit.shotSpreadMultiplier??1)*burnSpread*mistSpread*bonuses(unit).spread*handlingMultiplier(unit);
 if(weapon.name!=='AbramsCannon')return spread*multiplier*shotMultiplier;

 // Use the same next-shot cone for the cannon projectile and its reticle.
 const {BASE_MULTIPLIER,RECOVERY_SECONDS}=TANK_CANNON_SPREAD_RULES;
 const shot=(unit.mounted??unit).shotSpread;
 const recoil=shot?.recoilSpread&&Number.isFinite(time)
  ?clamp(1-(time-shot.time+shot.parkedRecoveryCredit)*(isAce(unit)?1.25:1)/RECOVERY_SECONDS,0,1):0;
 const bloom=recoil*(shot?.recoilSpread??0);
 return spread*BASE_MULTIPLIER*(multiplier+bloom)*shotMultiplier;
}

export function recordWeaponShot(unit,weapon,time,interval){
 const profile=WEAPON_SPREAD_PROFILES[weapon.name];if(!profile)return;
 const step=Math.min(SHOT_SPREAD_RULES.MAX_STEP,interval/profile.buildSeconds)*(unit.spreadGrowthMultiplier??1);
 // An increased cap permits more sustained buildup at the same growth rate.
 const capMultiplier=unit.spreadCapMultiplier??1;
 const chargeLimit=capMultiplier>1?(profile.maxMultiplier*capMultiplier-1)/(profile.maxMultiplier-1):1;
 const charge=Math.min(chargeLimit,spreadCharge(unit,weapon,time)+step),source=unit.mounted??unit;
 source.shotSpread={weapon:weapon.name,time,interval,charge};
 if(weapon.name==='AbramsCannon'){
  // Stabilization modifies recoil at discharge. Starting or stopping afterward changes its recovery rate.
  const recoilSpread=Math.max(0,TANK_CANNON_SPREAD_RULES.BLOOM_MULTIPLIER*capMultiplier-sustainedSpreadMultiplier(unit,weapon,time));
  Object.assign(source.shotSpread,{recoilSpread,recoilSampledAt:time,parkedRecoveryCredit:0});
 }
}

export function maximumShotSpread(unit,weapon,time){
 return weaponSpread(unit,weapon,time)*(weapon.shotgun?2+PELLET_JITTER:1)+(weapon.coneHalfAngle??0);
}
function rayCircle(x,z,dx,dz,u,r){
 const px=u.x-x,pz=u.z-z,along=px*dx+pz*dz,dd=px*px+pz*pz-along*along;
 // Starting inside a unit is a hit, even if its center is just behind us.
 if(px*px+pz*pz<=r*r)return 0;
 if(along<0||dd>r*r)return Infinity;
 return Math.max(0,along-Math.sqrt(Math.max(0,r*r-dd)));
}

function rayFootprintInterval(b,box,padding,minZ=box.minZ,maxZ=box.maxZ){
 let lo=0,hi=Infinity;
 for(const [position,direction,min,max] of [[b.x,b.dx,box.minX,box.maxX],[b.z,b.dz,minZ,maxZ]]){
  if(Math.abs(direction)<1e-8){if(position<min-padding||position>max+padding)return null;continue;}
  const a=(min-padding-position)/direction,c=(max+padding-position)/direction;
  lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
  if(lo>hi)return null;
 }
 return [lo,hi];
}

function rayHitVolume(b,box,padding){
 const interval=rayFootprintInterval(b,box,padding);
 if(!interval)return Infinity;
 const [lo,hi]=interval;
 const distance=b.distance??0,low=box.minH-padding,high=box.maxH+padding;
 const enterH=bulletHeightAt(b,distance+lo);
 if(enterH>=low&&enterH<=high)return lo;
 const exitH=bulletHeightAt(b,distance+hi);
 if(enterH<low&&exitH<low||enterH>high&&exitH>high)return Infinity;
 // The height changes linearly until the aimed distance, then holds there.
 const slope=(b.targetH-b.startH)/b.aimDistance;
 if(!Number.isFinite(slope)||Math.abs(slope)<1e-10)return Infinity;
 const crossing=((enterH<low?low:high)-b.startH)/slope-distance;
 return clamp(crossing,lo,hi);
}

const CONTOUR_EPSILON=1e-8;
const MIN_PERSPECTIVE=groundPerspective(0,1),MAX_PERSPECTIVE=groundPerspective(1,1);
const hitsSpan=(v,start,end)=>v>=Math.min(start,end)-CONTOUR_EPSILON&&v<=Math.max(start,end)+CONTOUR_EPSILON;

function pointInContour(contour,x,h){
 let inside=false;
 for(let i=0,j=contour.length-1;i<contour.length;j=i++){
  const a=contour[j],b=contour[i],dx=b.x-a.x,dh=b.h-a.h;
  if(hitsSpan(x,a.x,b.x)&&hitsSpan(h,a.h,b.h)&&Math.abs(dx*(h-a.h)-dh*(x-a.x))<CONTOUR_EPSILON)return true;
  if((a.h>h)!==(b.h>h)&&x<a.x+(h-a.h)*dx/dh)inside=!inside;
 }
 return inside;
}

function contourAimHeight(contour,x){
 const heights=[];
 for(let i=0,j=contour.length-1;i<contour.length;j=i++){
  const a=contour[j],b=contour[i];
  if((a.x>x)!==(b.x>x))heights.push(a.h+(x-a.x)*(b.h-a.h)/(b.x-a.x));
 }
 heights.sort((a,b)=>a-b);
 let result,width=0;
 for(let i=0;i+1<heights.length;i+=2){
  const low=heights[i],high=heights[i+1];
  if(high-low>width){result=(low+high)/2;width=high-low;}
 }
 return result;
}

function sweepContourPiece(contour,x,dx,h,linear,quadratic){
 if(pointInContour(contour,x,h))return 0;
 let first=Infinity;
 for(let i=0,j=contour.length-1;i<contour.length;j=i++){
  const a=contour[j],b=contour[i];
  if(Math.max(x,x+dx)<Math.min(a.x,b.x)-CONTOUR_EPSILON||Math.min(x,x+dx)>Math.max(a.x,b.x)+CONTOUR_EPSILON)continue;
  const ex=b.x-a.x,eh=b.h-a.h,ca=ex*quadratic,cb=ex*linear-eh*dx,cc=ex*(h-a.h)-eh*(x-a.x);
  let roots=quadraticRoots(ca,cb,cc);
  if(Math.abs(ca)+Math.abs(cb)+Math.abs(cc)<CONTOUR_EPSILON){
   // A shot along a straight edge can enter through either endpoint.
   const along=eh*quadratic,rate=eh*linear+ex*dx,initial=eh*(h-a.h)+ex*(x-a.x);
   roots=[...quadraticRoots(along,rate,initial),...quadraticRoots(along,rate,initial-ex*ex-eh*eh)];
  }
  for(const t of roots){
   if(t<-CONTOUR_EPSILON||t>1+CONTOUR_EPSILON||t>=first)continue;
   if(hitsSpan(x+dx*t,a.x,b.x)&&hitsSpan(h+(linear+quadratic*t)*t,a.h,b.h))first=Math.max(0,t);
  }
 }
 return first;
}

function armorSideHeight(h,z,anchorZ,depth,sideScale=groundPerspective(anchorZ,depth)){
 return (h*groundPerspective(z,depth)-(z-anchorZ)*VEHICLE_AIM_RULES.DEPTH_SCALE)/sideScale;
}

function rayHitContour(b,box,padding,limit,projected=false){
 const contour=padding===ABRAMS_PENETRATOR_RULES.COLLISION_PADDING?box.penetratorContour??box.contour:box.contour;
 const depth=box.projectedSide?.fieldDepth;
 const anchorZ=box.projectedSide?.anchorZ,sideScale=projected?groundPerspective(anchorZ,depth):1;
 const maxHeight=Math.max(b.h,b.startH??b.h,b.targetH??b.h);
 if(!projected&&(maxHeight<box.minH-padding||Math.min(b.h,b.startH??b.h,b.targetH??b.h)>box.maxH+padding))return Infinity;
 // A foreground shot can have the same screen height as armor centered farther back.
 // Bound that extension using the lowest point of this silhouette.
 const {DEPTH_SCALE}=VEHICLE_AIM_RULES;
 const farZ=projected?Math.min(depth,anchorZ+(maxHeight*groundPerspective(depth,depth)-(box.minH-padding)*sideScale)/DEPTH_SCALE):box.maxZ;
 if(farZ<box.minZ-padding)return Infinity;
 const interval=rayFootprintInterval(b,box,padding,box.minZ,farZ);
 if(!interval)return Infinity;
 const [lo,extent]=interval,hi=Math.min(extent,limit);
 if(hi<lo||!Number.isFinite(hi))return Infinity;
 const distance=b.distance??0;
 const heightAt=projected?t=>{
  const z=b.z+b.dz*t;
  return armorSideHeight(bulletHeightAt(b,distance+t),z,anchorZ,depth,sideScale);
 }:t=>bulletHeightAt(b,distance+t);
 // Flight height is piecewise linear, making projected height at most quadratic
 // wherever the perspective factor is unclamped.
 const breaks=[lo,hi];
 const aim=b.aimDistance-distance;
 if(aim>lo&&aim<hi)breaks.push(aim);
 if(projected&&b.dz!==0)for(const z of [0,depth]){
  const t=(z-b.z)/b.dz;
  if(t>lo&&t<hi)breaks.push(t);
 }
 breaks.sort((a,b)=>a-b);
 for(let i=1;i<breaks.length;i++){
  const start=breaks[i-1],end=breaks[i],h=heightAt(start),finish=heightAt(end);
  const quadratic=projected?2*(finish+h-2*heightAt((start+end)/2)):0,linear=finish-h-quadratic;
  const contact=sweepContourPiece(contour,b.x+b.dx*start,b.dx*(end-start),h,linear,quadratic);
  if(Number.isFinite(contact))return Math.min(end,start+(end-start)*contact);
 }
 return Infinity;
}

function rayTarget(b,u,padding=0,volumes,limit=Infinity,previewStepDistance=0){
 if(volumes?.infantry)return rayInfantry(b,volumes,padding,limit);
 if(!volumes?.length)return rayCircle(b.x,b.z,b.dx,b.dz,u,bulletTargetRadius(u,padding));
 const endX=b.x+b.dx*limit,nearX=Math.min(b.x,endX),farX=Math.max(b.x,endX);
 // Both the physical hull and the side projection share these lateral limits.
 const offRay=box=>box.maxX+padding<nearX||box.minX-padding>farX;
 let contact=Infinity;
 for(const box of volumes)if(!offRay(box))contact=Math.min(contact,box.contour?rayHitContour(b,box,padding,Math.min(limit,contact)):rayHitVolume(b,box,padding));
 if(Number.isFinite(contact)){
  if(previewStepDistance<=0)return contact;
  // Actual sweeps prefer a physical hit within each tick. Only an earlier
  // tick can produce a projected hit before this physical contact.
  const earlierSteps=Math.ceil(contact/previewStepDistance)-1;
  if(earlierSteps<=0)return contact;
  limit=Math.min(limit,earlierSteps*previewStepDistance);
 }
 for(const box of volumes)if(box.contour&&box.projectedSide&&!offRay(box))contact=Math.min(contact,rayHitContour(b,box,padding,Math.min(limit,contact),true));
 return contact;
}

// Resolve a pixel mask once, only when a shot enters its projected
// envelope. Never substitute a rectangle or a ground circle for the mask.
const infantryBounds={side:INFANTRY_MAX_HORIZONTAL_REACH,
 top:INFANTRY_MAX_HORIZONTAL_REACH+23*INFANTRY_SPRITE_SCALE*HEAVY_INFANTRY_HEIGHT_SCALE,bottom:INFANTRY_MAX_HORIZONTAL_REACH};
function bodyEnvelope(game,u){
 const {side,top,bottom}=u.kind==='monster'?monsterFrameBounds(u):infantryBounds;
 return {infantry:true,pending:u,game,x:u.x,z:u.z,h:u.h??0,depth:game.depth,layerScale:groundPerspective(u.z,game.depth),
  left:-side,right:side,top:-top,bottom};
}
function silhouetteHitShape(game,unit){
 const pose=unit.kind==='monster'?monsterSpritePose(unit,game.time):
  unit.kind==='human'?infantrySpritePose(unit,game.time,game.faction?.(unit.team),game.depth):null;
 if(!pose?.silhouette)return null;
 if(!pose.layers?.length){
  const {silhouette:m,scaleX,scaleY,facing}=pose,depth=game.depth;
  return {infantry:true,x:unit.x,z:unit.z,h:unit.h??0,facing,depth,layerScale:groundPerspective(unit.z,depth),
   left:(facing<0?-m.right:m.left)*scaleX,right:(facing<0?-m.left:m.right)*scaleX,
   top:m.top*scaleY,bottom:m.bottom*scaleY,layers:[{silhouette:m,scaleX,scaleY,cos:1,sin:0,offsetY:0}]};
 }
 const layers=[pose,...(pose.layers??[])].map(({silhouette,scaleX,scaleY,rotation=0,offsetY=0})=>
  ({silhouette,scaleX,scaleY,cos:Math.cos(rotation),sin:Math.sin(rotation),offsetY}));
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const {silhouette,scaleX,scaleY,cos,sin,offsetY} of layers){
  for(const x of [silhouette.left*scaleX,silhouette.right*scaleX]){
   for(const y of [silhouette.top*scaleY,silhouette.bottom*scaleY]){
    const sx=(x*cos-y*sin)*pose.facing,sy=x*sin+y*cos+offsetY;
    left=Math.min(left,sx);right=Math.max(right,sx);top=Math.min(top,sy);bottom=Math.max(bottom,sy);
   }
  }
 }
 const depth=game.depth;
 return {infantry:true,x:unit.x,z:unit.z,h:unit.h??0,facing:pose.facing,depth,layerScale:groundPerspective(unit.z,depth),
  left,right,top,bottom,layers};
}

// A shot's height and depth determine which sprite pixels line up with it.
// Manual shots retain their launch camera so a spectator pan cannot move a hit.
function infantryProjection(shot,body,x,z,h){
 const perspective=groundPerspective(z,body.depth)/body.layerScale;
 const view=shot.viewX??body.x;
 return {
  x:(x-view)*perspective+view-body.x,
  y:body.h-h*perspective+(z-body.z)*VEHICLE_AIM_RULES.DEPTH_SCALE/body.layerScale,
 };
}

function infantryContact(shot,body,point){
 if(!body?.infantry)return undefined;
 const local=infantryProjection(shot,body,point.x,point.z,point.h);
 return {x:body.x+local.x,z:body.z,h:body.h-local.y};
}

function curveValues(a,b,c){
 const curve={start:a,quadratic:2*(c+a-2*b)};
 curve.linear=c-a-curve.quadratic;
 const vertex=-curve.linear/(2*curve.quadratic);
 const swept=vertex>0&&vertex<1?valueAt(curve,vertex):a;
 return {...curve,min:Math.min(a,c,swept),max:Math.max(a,c,swept)};
}

const valueAt=(curve,t)=>curve.start+(curve.linear+curve.quadratic*t)*t;

function rowContact(x,y,low,high,silhouetteRow,padX){
 let contact=Infinity;
 const yEdges=[...quadraticRoots(y.quadratic,y.linear,y.start-low),...quadraticRoots(y.quadratic,y.linear,y.start-high)]
  .filter(t=>t>=-CONTOUR_EPSILON&&t<=1+CONTOUR_EPSILON);
 for(let i=0;i<silhouetteRow.length;i+=2){
  const left=silhouetteRow[i]-padX,right=silhouetteRow[i+1]+padX;
  if(x.max<left||x.min>right)continue;
  if(hitsSpan(x.start,left,right)&&hitsSpan(y.start,low,high))return 0;
  for(const t of yEdges)if(t<contact&&hitsSpan(valueAt(x,t),left,right))contact=t;
  for(const edge of [left,right]){
   for(const t of quadraticRoots(x.quadratic,x.linear,x.start-edge)){
    if(t>=-CONTOUR_EPSILON&&t<=1+CONTOUR_EPSILON&&t<contact&&hitsSpan(valueAt(y,t),low,high))contact=t;
   }
  }
 }
 return Math.max(0,contact);
}

function maskContact(body,layer,samples,padding){
 const {silhouette,scaleX,scaleY,cos,sin,offsetY}=layer;
 const points=samples.map(p=>{
  const x=p.x*body.facing,y=p.y-offsetY;
  return [(x*cos+y*sin)/scaleX,(y*cos-x*sin)/scaleY];
 });
 const x=curveValues(points[0][0],points[1][0],points[2][0]);
 const y=curveValues(points[0][1],points[1][1],points[2][1]);
 const padX=padding/scaleX,padY=padding/scaleY;
 if(x.max<silhouette.left-padX||x.min>silhouette.right+padX)return Infinity;
 const firstRow=Math.max(silhouette.top,Math.ceil(y.min-padY-1));
 const lastRow=Math.min(silhouette.bottom-1,Math.floor(y.max+padY));
 let contact=Infinity;
 for(let row=firstRow;row<=lastRow;row++){
  const spans=silhouette.rows[row-silhouette.top];
  if(spans?.length)contact=Math.min(contact,rowContact(x,y,row-padY,row+1+padY,spans,padX));
  if(contact===0)break;
 }
 return contact;
}

function projectedHeightBounds(low,high){
 return [low*(low<0?MAX_PERSPECTIVE:MIN_PERSPECTIVE),high*(high<0?MIN_PERSPECTIVE:MAX_PERSPECTIVE)];
}

function rayInfantry(b,body,padding,limit){
 const distance=b.distance??0,endHeight=bulletHeightAt(b,distance+limit),startHeight=bulletHeightAt(b,distance);
 const [low,high]=projectedHeightBounds(Math.min(startHeight,endHeight),Math.max(startHeight,endHeight));
 const {x,z,h,depth,layerScale}=body,{DEPTH_SCALE}=VEHICLE_AIM_RULES;
 const minZ=z+(low-(h-body.top+padding)*layerScale)/DEPTH_SCALE;
 const maxZ=z+(high-(h-body.bottom-padding)*layerScale)/DEPTH_SCALE;
 const view=b.viewX??x;
 const firstScale=layerScale/groundPerspective(minZ,depth),lastScale=layerScale/groundPerspective(maxZ,depth);
 const left=x-view+body.left-padding,right=x-view+body.right+padding;
 const minX=view+Math.min(left*firstScale,left*lastScale),maxX=view+Math.max(right*firstScale,right*lastScale);
 if(Math.min(b.x,b.x+b.dx*limit)>maxX||Math.max(b.x,b.x+b.dx*limit)<minX||
    Math.min(b.z,b.z+b.dz*limit)>maxZ||Math.max(b.z,b.z+b.dz*limit)<minZ)return Infinity;
 const footprint=rayFootprintInterval(b,{minX,maxX,minZ,maxZ},0);
 if(!footprint||footprint[0]>limit)return Infinity;
 if(body.pending){
  const pose=silhouetteHitShape(body.game,body.pending);
  if(!pose)return rayCircle(b.x,b.z,b.dx,b.dz,body.pending,bulletTargetRadius(body.pending,padding));
  Object.assign(body,pose,{pending:null});
  return rayInfantry(b,body,padding,limit);
 }
 const [first,last]=footprint,finish=Math.min(last,limit),breaks=[first,finish];
 // Height and perspective are both piecewise linear, so three samples
 // describe the exact projected curve between these boundaries.
 const aim=b.aimDistance-distance;
 if(aim>first&&aim<finish)breaks.push(aim);
 if(b.dz!==0)for(const boundary of [0,depth]){
  const t=(boundary-b.z)/b.dz;
  if(t>first&&t<finish)breaks.push(t);
 }
 breaks.sort((a,b)=>a-b);
 const at=t=>infantryProjection(b,body,b.x+b.dx*t,b.z+b.dz*t,bulletHeightAt(b,distance+t));
 for(let i=1;i<breaks.length;i++){
  const a=breaks[i-1],c=breaks[i],samples=[at(a),at((a+c)/2),at(c)];
  let contact=Infinity;
  for(const layer of body.layers)contact=Math.min(contact,maskContact(body,layer,samples,padding));
  if(Number.isFinite(contact))return Math.min(c,a+(c-a)*contact);
 }
 return Infinity;
}

function armorSurface(point,volumes){
 let nearest=point,dist=Infinity;
 for(const {minX,maxX,minZ,maxZ,minH,maxH,contour} of volumes){
  const z=clamp(point.z,minZ,maxZ);
  const consider=(x,h)=>{
   const d=(point.x-x)**2+(point.z-z)**2+(point.h-h)**2;
   if(d<dist){nearest={x,z,h};dist=d;}
  };
  if(!contour)consider(clamp(point.x,minX,maxX),clamp(point.h,minH,maxH));
  else if(pointInContour(contour,point.x,point.h))consider(point.x,point.h);
  else for(let i=0,j=contour.length-1;i<contour.length;j=i++){
   const a=contour[j],b=contour[i],dx=b.x-a.x,dh=b.h-a.h;
   const t=clamp(((point.x-a.x)*dx+(point.h-a.h)*dh)/(dx*dx+dh*dh),0,1);
   consider(a.x+t*dx,a.h+t*dh);
  }
 }
 return nearest;
}

export function armoredImpactFromAbove(target,point,fallbackRadius){
 const volumes=collisionVolumes(target);
 const {x,z}=point;
 if(!volumes.length){
  if(Math.hypot(x-target.x,z-target.z)>fallbackRadius)return null;
  return {x,z:target.z,h:(target.h??0)+60};
 }
 let height=-Infinity;
 for(const volume of volumes){
  if(!hitsSpan(x,volume.minX,volume.maxX)||!hitsSpan(z,volume.minZ,volume.maxZ))continue;
  const {contour}=volume;
  for(let i=0,j=contour.length-1;i<contour.length;j=i++){
   const a=contour[j],b=contour[i];
   if(!hitsSpan(x,a.x,b.x))continue;
   const h=a.x===b.x?Math.max(a.h,b.h):a.h+(b.h-a.h)*clamp((x-a.x)/(b.x-a.x),0,1);
   height=Math.max(height,h);
  }
 }
 // The depth checks use the real footprint. The spark sits on the side sprite.
 return Number.isFinite(height)?{x,z:target.z,h:height}:null;
}

function visibleArmorBulletContact(game,target,point,volumes,padding=0){
 if(!volumes?.length)return undefined;
 // Physical hits retain their height on the side sprite. The projection fallback
 // has already matched the sprite in screen space, so convert it to side height.
 const physical=volumes.find(v=>hitsSpan(point.z,v.minZ-padding,v.maxZ+padding)
  &&pointInContour(padding?v.penetratorContour??v.contour:v.contour,point.x,point.h));
 if(physical)return armorSurface({x:point.x,z:target.z,h:point.h},[physical]);
 const h=armorSideHeight(point.h,point.z,target.z,game.depth);
 return armorSurface({x:point.x,z:target.z,h},volumes);
}

function blocksProjectile(game,cover,team,penetrating){
 // The special round ignores field cover while keeping solid map geometry.
 return (!penetrating||cover.terrainSolid)
  &&(game.blocksBulletFor?.(cover,team)??game.blocksCoverFor(cover,team));
}

function weaponHeight(u){
 if(Number.isFinite(u.muzzleHeight))return u.muzzleHeight;
 const scale=u.supportRole==='heavy'&&!u.mounted?HEAVY_INFANTRY_HEIGHT_SCALE:1;
 return (u.prone?18.9:u.crouched&&!u.moving?33.6:48.3)*scale;
}

function weaponReach(u,key){
 return Number.isFinite(u.muzzleForward)?Math.max(0,u.muzzleForward):((MUZZLE_PIXELS[key]||62)-30)*2.1;
}

// Both AI sight queries use the same ground broad phase and vertical sweep
// as a real shot. Leave non-weapon queries (e.g. blast shielding) in ground space.
export function shotBlockedBy(game,from,to,dx,dz,length,c){
 const limit=length-22,entry=rayBox(from.x,from.z,dx,dz,c);
 if(entry>=limit)return false;
 const actor=from.cannon??from;
 if(!c.terrainSolid||!(c.h>0)||!actor.weapon)return true;
 const vehicle=actor.referenceVehicle,model=vehicle?.referenceGroundModel;
 const key=actor.mounted?'PK':actor.weapon,facing=dx<0?-1:1;
 const root=model?referenceGroundRoot(vehicle,model,referenceGunSlot(key,vehicle),facing):
  key==='ZBLCanister'?zblCanisterBore(actor,{dx,dz,facing}).root:
  actor.tankBoreFaction!=null&&tankBoreSlot(key)?tankBoreRoot(actor,actor.tankBoreFaction,facing):null;
 const startH=(actor.h??0)+(root?.h??weaponHeight(actor));
 const steady=vehicle?.kind==='tank'||model==='BMPT'||model==='Hyena'||actor.tankBoreFaction!=null;
 const targetH=to.armorAimHeight??armoredFiringPoint(to)?.armorAimHeight??
  (steady?startH:to.state==='wounded'||to.target?.state==='wounded'?18:65);
 const reach=Math.min(length,weaponReach(actor,key));
 const ray={x:from.x,z:from.z,dx,dz,h:startH};
 if(entry<reach&&structureContact(ray,c,game.depth,entry,Math.min(limit,reach))<limit)return true;
 if(reach>=limit)return false;
 Object.assign(ray,{startH,targetH,aimDistance:length-reach,distance:-reach});
 return structureContact(ray,c,game.depth,Math.max(entry,reach),limit)<limit;
}

export function terrainLineBlocked(game,from,to,allowDemolition=false){
 const dx=to.x-from.x,dz=to.z-from.z,length=Math.hypot(dx,dz);
 if(length<=22)return false;
 return game.covers.some(c=>!(allowDemolition&&c.structureHP>0)&&blocksProjectile(game,c,from.team,true)
  &&shotBlockedBy(game,from,to,dx/length,dz/length,length,c));
}
export const penetratorLineBlocked=terrainLineBlocked;

/** Build each round from the same swept muzzle pose as its weapon. */
import {interceptAegisRound} from './ultimate-air.js';
export function spawnBullets(game,u,key,aim,angle,spread){
 const w=WEAPONS[key],flame=key==='HeavyFlamethrower',count=flame?w.pelletCount:w.shotgun?5:1;
 const reportShot=game.roundStats?.recordShot(u.team,u.ownerFaction??game.faction?.(u.team),key);
 if(game.training)trainingShot(game,u,reportShot);
 const penetrator=ABRAMS_PENETRATOR_RULES;
 const penetrating=key==='AbramsCannon'&&isAbramsPenetratorRound(u,u.shotSequence);
 const infantryFirearm=!game.usesLegacyFactions&&u.kind==='human'&&!u.supportRole&&!u.mounted&&!w.supportOnly&&!w.melee;
 const infantryDamageMultiplier=infantryFirearm?BATTLE_RULES.INFANTRY_FIREARM_DAMAGE_MULTIPLIER:1;
 const rolledDamage=Math.floor(game.rand(w.damage[0],w.damage[1]+1))*(w.damageMultiplier??1)*(u.damageMultiplier??1)*infantryDamageMultiplier*bonuses(u).damage;
 // Consume the calibrated opening bonus only on a spawned main cannon shell.
 const criticalChance=key==='AbramsCannon'&&!penetrating?(u.consumeLeopardCriticalChance?.()??0):0;
 const leopardCriticalShot=criticalChance>=1||criticalChance>0&&game.random()<criticalChance;
 const criticalMultiplier=leopardCriticalShot?VEHICLE_PASSIVE_RULES.leopardCalibrationCriticalDamageMultiplier:1;
 const damage=penetrating?Math.round(rolledDamage*penetrator.DAMAGE_MULTIPLIER):rolledDamage*criticalMultiplier;
 const range=weaponRange(u,w,penetrating),speed=(BULLET_SPEEDS[key]??defaultBulletSpeed)*(u.projectileSpeedMultiplier??1)*(penetrating?penetrator.SPEED_MULTIPLIER:1);
 const tracerStyle=penetrating?'abramsPenetrator':leopardCriticalShot?'leopardCriticalCannon':u.tracerStyle;
 const collisionPadding=penetrating?penetrator.COLLISION_PADDING:0;
 const directDamageMultiplier=directWeaponDamageMultiplier(u,game.time);
 const closeDefenseOrigin=key==='AbramsRemote'?u.t90CloseDefenseOrigin:null;
 const ignoreCoverIds=game.covers.filter(c=>game.canFireOver(u,c,aim)).map(c=>c.id),shotId=++game.id;
 const muzzleHeight=weaponHeight(u);
 const canister=key==='ZBLCanister';
 const pacificRoof=key==='AbramsRemote'&&u.tankBoreFaction==='wp';
 const reference=u.referenceVehicle,registered=reference&&reference.referenceGroundModel;
 const referenceSlot=registered?referenceGunSlot(key,reference):null;
 const lev=u.levSight;
 const boreSlot=lev?'cannon':registered?(referenceSlot==='coax'?'coax':'cannon'):
  canister||pacificRoof?'cannon':u.tankBoreFaction!=null?tankBoreSlot(key):null;
 const axis=boreSlot?(Number.isFinite(aim.heading)?aim:constrainedVehicleAim(u,aim)):null;
 const tankOrigin=u;
 const bore=lev?lev:registered?referenceGroundBore(reference,registered,referenceSlot,axis,game.time,VEHICLE_AIM_RULES.DEPTH_SCALE):
  axis?(canister?zblCanisterBore(u,axis):pacificRoof?ztz100RoofBore(u,axis):tankBoreGeometry(tankOrigin,u.tankBoreFaction,axis)):null;
 const muzzle=bore?.[boreSlot],centerAngle=axis?Math.atan2(axis.dz,axis.dx):0;
 const muzzleH=(u.h||0)+(muzzle?.h??muzzleHeight);
 const manualCannon=!!(reference?.player??u.player)&&MAIN_CANNONS.has(key);
 const straightBore=!!bore&&(key==='AbramsRemote'&&(registered||pacificRoof)||key==='BMPTAutocannon'&&registered==='BMPT'||key==='BradleyHMG'&&registered==='Hyena');
 const steadyHeight=manualCannon||straightBore||(registered?reference.kind==='tank'&&referenceSlot!=='roof':bore&&!canister&&!pacificRoof);
 const victim=aim.target??aim;
 // Deliberately selected armor has a target height inside its armor plate.
 const selectedArmor=aim.armorAimHeight==null&&steadyHeight?armoredFiringPoint(victim):null;
 const reticleHeight=manualCannon&&aim.aligned&&!aim.limited&&Number.isFinite(aim.cannonReticleHeight)?aim.cannonReticleHeight:undefined;
 const targetH=lev?.levTarget.h??aim.armorAimHeight??selectedArmor?.armorAimHeight??reticleHeight??(steadyHeight?muzzleH:
  aim.state==='wounded'||aim.target?.state==='wounded'?18:65);
 const spreadAngle=axis?angle-Math.atan2(aim.z-u.z,aim.x-u.x):0;
 const fanHalfAngle=spread+(flame?w.coneHalfAngle:0);
 const flameNozzle=flame?{x:u.x,z:u.z,h:u.h,facing:u.facing,weapon:key,supportRole:u.supportRole,
  crouched:u.crouched,moving:u.moving,aimX:aim.x,aimZ:aim.z}:null;
 for(let i=0;i<count;i++){
  const fanOffset=count===1?0:(2*i/(count-1)-1)*fanHalfAngle+game.rand(-spread*PELLET_JITTER,spread*PELLET_JITTER);
  const pelletAngle=constrainedVehicleFiringAngle(u,(axis?centerAngle+spreadAngle:angle)+fanOffset);
  const dx=Math.cos(pelletAngle),dz=Math.sin(pelletAngle);
  const boreLength=bore?(boreSlot==='coax'?bore.coaxLength:bore.cannonLength):0;
  const muzzleForward=lev?boreLength:registered?Math.max(boreLength,(muzzle.x-reference.x)*axis.dx+(muzzle.z-reference.z)*axis.dz):
   pacificRoof?bore.cannonLength:bore?Math.abs((muzzle.x-tankOrigin.x)/axis.dx):weaponReach(u,key);
  // A nearby manual infantry aim may lie in front of the physical muzzle.
  // Keep at least a unit of real flight before the round reaches that aim.
  const manualDistance=u.player&&!u.mounted&&!bore&&u.kind==='human'?Math.hypot(aim.x-u.x,aim.z-u.z):Infinity;
  const idealForward=Math.min(muzzleForward,Math.max(0,manualDistance-1));
  // End the clearance segment at the actual muzzle; angular spread begins here.
  const travelX=axis?.dx??dx,travelZ=axis?.dz??dz;
  const sourceX=registered?muzzle.x-travelX*idealForward:bore?tankOrigin.x:u.x;
  const sourceZ=bore?muzzle.z-travelZ*idealForward:u.z;
  const viewX=Number.isFinite(aim.viewX)?aim.viewX:undefined;
  const clearance={x:sourceX,z:sourceZ,h:muzzleH,dx:travelX,dz:travelZ,viewX};
  if(lev)Object.assign(clearance,{h:lev.root.h,startH:lev.root.h,targetH:muzzleH,aimDistance:idealForward,distance:0});
  const clearanceEndX=sourceX+travelX*(idealForward+1),clearanceLeft=Math.min(sourceX,clearanceEndX),clearanceRight=Math.max(sourceX,clearanceEndX);
  const relativeX=viewX===undefined?0:Math.max(Math.abs(clearanceLeft-viewX),Math.abs(clearanceRight-viewX));
  const perspectiveRatio=MAX_PERSPECTIVE/MIN_PERSPECTIVE;
  const projectedClearanceReach=(INFANTRY_MAX_HORIZONTAL_REACH+collisionPadding)*perspectiveRatio+relativeX*(perspectiveRatio-1);
  const monsterClearanceReach=(MONSTER_MAX_HORIZONTAL_REACH+collisionPadding)*perspectiveRatio+relativeX*(perspectiveRatio-1);
  let forward=idealForward;
  let roofTargetVolumes;
  const closeDefenseTargets=closeDefenseOrigin?[]:null;
  // Long barrels must never spawn a projectile beyond a nearby wall or victim.
  for(const c of game.covers){
   if(Math.abs(c.x-sourceX)>forward+1+c.w/2||Math.abs(c.z-sourceZ)>forward+1+c.d/2)continue;
   if(blocksProjectile(game,c,u.team,penetrating)&&!ignoreCoverIds.includes(c.id)){
    const entry=rayBox(sourceX,sourceZ,travelX,travelZ,c);
    forward=Math.min(forward,Math.max(0,structureContact(clearance,c,game.depth,entry,forward+1)-1));
   }
  }
  for(const e of game.combatants?.()||game.units){
   if(e===u||e.team===u.team||!bulletCollider(e))continue;
   if(e.h>100&&e.kind!=='human'&&e.kind!=='monster')continue;
   if(closeDefenseTargets&&t90CloseDefenseTarget(e,closeDefenseOrigin))closeDefenseTargets.push(e.id);
   if(e.kind==='human'&&e.radius<=INFANTRY_MAX_HORIZONTAL_REACH&&
     (e.x<clearanceLeft-projectedClearanceReach||e.x>clearanceRight+projectedClearanceReach))continue;
   if(e.kind==='monster'&&(e.x<clearanceLeft-monsterClearanceReach||e.x>clearanceRight+monsterClearanceReach))continue;
   const volumes=isArmoredVehicle(e)?collisionVolumes(e,game.depth):silhouetteHitShape(game,e);
   if(aboveBulletReach(e,volumes))continue;
   if((lev||straightBore&&key==='AbramsRemote')&&e===victim)roofTargetVolumes=volumes;
   const reach=forward+1+e.radius+collisionPadding;
   if(!volumes?.length&&!volumes?.infantry&&(Math.abs(e.x-sourceX)>reach||Math.abs(e.z-sourceZ)>reach))continue;
   forward=Math.min(forward,Math.max(0,rayTarget(clearance,e,collisionPadding,volumes,forward+1)-1));
  }
  const clipped=forward<idealForward;
  const h=lev&&clipped?bulletHeightAt(clearance,forward):muzzleH;
  const x=bore&&!clipped?muzzle.x:sourceX+travelX*forward,z=bore&&!clipped?muzzle.z:sourceZ+travelZ*forward;
  const distanceFromAimOrigin=bore?Math.hypot(aim.x-bore.root.x,aim.z-bore.root.z)+idealForward-boreLength:Math.hypot(aim.x-u.x,aim.z-u.z);
  const aimDistance=Math.max(1,distanceFromAimOrigin-forward);
  const knockback=w.knockback?1-Math.pow(1-w.knockback,1/count):0;
  const radius=u.explosiveRadius??w.explosiveRadius;
  const blastRadius=!penetrating&&Number.isFinite(radius)?Math.max(0,radius):0;
  const tankBore=bore?{root:bore.root,cannon:bore.cannon,axis:{dx:axis.dx,dz:axis.dz},muzzle,origin:{x,z,h},clipped,
   ...(lev?{referenceVehicle:'Leviathan',levTarget:lev.levTarget,levFraction:lev.levFraction,cannonLength:lev.cannonLength}:{}),
   sharedPacific:canister||u.tankBoreFaction==='wp',...(straightBore?{straight:true}:{}),...(registered?{referenceVehicle:registered,recoil:bore.slide}:{})}:null;
  const bullet={id:++game.id,shotId,unitId:u.id,...(u.ultimateId?{ultimateId:u.ultimateId,ultimateKind:u.ultimateKind}:{}),team:u.team,ownerFaction:u.ownerFaction,weapon:key,x,z,h,startH:h,targetH,aimDistance,prevX:x,prevZ:z,prevH:h,originX:x,originZ:z,dx,dz,speed,distance:0,range:blastRadius?Math.min(range,aimDistance):range,damage:damage/count,pellet:count>1,pelletIndex:i,knockback,blastRadius,visual:canister||blastRadius||penetrating?'cannon':['BradleyHMG','AbramsCoax','AbramsRemote'].includes(key)?'hmg':undefined,ignoreCoverIds,passedCoverIds:[],trail:[{x,z,h}],age:0,...(isVehicleGun(key)?{muzzleClipped:clipped,sourceVehicleId:u.supportVehicleId}:{}),...(tankBore?{tankBore}:{}),...(tracerStyle?{tracerStyle}:{}),...(penetrating?{penetrating:true,hitUnitIds:[]}:{}),...(u.armorTractionDebuff?{armorTractionDebuff:true}:{}),...(w.armoredDamageMultiplier?{armoredDamageMultiplier:w.armoredDamageMultiplier}:{}),...(u.t90TeamFire?{t90TeamFire:true}:{}),
   ...(isAce(u)?{ace:true}:{}),...(manualCannon?{manualCannon:true}:{}),...(viewX!==undefined?{viewX}:{}),
   ...(canister?{canisterShell:{count:w.pelletCount,halfAngle:w.coneHalfAngle,burstDistance:Math.min(w.burstDistance,range)}}:{}),
   ...(w.armoredDirectDamageMultiplier?{armoredDirectDamageMultiplier:w.armoredDirectDamageMultiplier}:{}),
   ...(flameNozzle&&!clipped&&idealForward>=muzzleForward-.01?{flameNozzle}:{}),
   ...(leopardCriticalShot?{leopardCriticalShot:true}:{}),...(directDamageMultiplier!==1?{directDamageMultiplier}:{}),
   ...(closeDefenseTargets?.length?{closeDefenseTargets}:{})};
  if(roofTargetVolumes?.length){
   // Aim the sprite tracer at the plate on the target's current pose. The
   // swept collision still uses the target's actual position each update.
   const distance=rayTarget(bullet,victim,0,roofTargetVolumes,bullet.range,bullet.speed*SIMULATION_STEP_SECONDS);
   if(distance>1e-6&&distance<=bullet.range){
    const point={x:x+dx*distance,z:z+dz*distance,h:bulletHeightAt(bullet,distance)};
    if(lev)bullet.levArmor=levArmorSnapshot(victim,roofTargetVolumes,distance);
    else bullet.roofArmorContact={...visibleArmorBulletContact(game,victim,point,roofTargetVolumes),distance};
   }
  }
  if(reportShot)bullet.reportShot=reportShot;
  game.bullets.push(bullet);
 }
 return count;
}

function tryCannonRicochet(game,b,target,visibleArmorContact){
 if(game.usesLegacyFactions||target.invulnerable||target.kind!=='tank'||!MAIN_CANNONS.has(b.weapon))return false;
 const chance=target.supportFaction==='us'?VEHICLE_PASSIVE_RULES.abramsMainShellRicochetChance:VEHICLE_PASSIVE_RULES.tankMainShellRicochetChance;
 if(game.random()>=chance)return false;

 game.interruptLeopardCalibration?.(target,b.team);
 const normalX=b.x-target.x,normalZ=b.z-target.z,length=Math.hypot(normalX,normalZ);
 const nx=length>1e-8?normalX/length:-b.dx,nz=length>1e-8?normalZ/length:-b.dz;
 const incidence=b.dx*nx+b.dz*nz;
 const {x,z,h,weapon}=b,duration=RICOCHET_EFFECT_SECONDS;
 const feedback={x,z,h,weapon,team:target.team,targetId:target.id,sourceId:b.unitId,
  incomingX:b.dx,incomingZ:b.dz,dx:b.dx-2*incidence*nx,dz:b.dz-2*incidence*nz,life:duration,duration};
 target.ricochetFeedbackUntil=game.time+RICOCHET_FEEDBACK_SECONDS;
 game.effect('armorRicochet',b,{...feedback,projectile:b,visibleArmorContact,...(b.ace?{aceImpact:true}:{})});
 game.emit('armorRicochet',feedback);
 return true;
}

/** The shell's impact is a single blast, including its direct victim. */
function detonateCannon(game,b,attacker,directHit,visibleArmorContact,infantryImpact){
 const x=clamp(b.x,0,game.width),z=clamp(b.z,0,game.depth),radius=b.blastRadius;
 const bmpt=b.weapon==='BMPTAutocannon',duration=bmpt?.34:.55;
 // The physical blast below already applies distance-scaled cover damage.
 const effect={radius,life:duration,duration,team:b.team,sourceId:b.unitId,coverBlast:true};
 if(bmpt)effect.weapon=b.weapon;
 if(b.ace)effect.aceImpact=true;
 const armorContact=directHit&&isArmoredVehicle(directHit);
 const impactPoint=bmpt||b.weapon==='HeavyRPG'?{x,z,h:b.h,projectile:b,visibleArmorContact}:
  // AI autocannon rounds also end at the projected shell height on cover and airbursts.
  infantryImpact??(armorContact||MAIN_CANNONS.has(b.weapon)?{x,z,h:b.h,projectile:b,visibleArmorContact}:undefined);
 if(impactPoint?.projectile)Object.assign(effect,{projectile:b,visibleArmorContact});
 game.effect('cannonExplosion',impactPoint??{x,z,h:0},effect);
 game.emit('explosion',{x,z,team:b.team,weapon:b.weapon,unitId:b.unitId,support:true,radius});
 const focus=b.focusBurst===undefined?null:game.supports?.find(s=>s.id===b.sourceVehicleId)?.focusBurst;
 let damageDealt=0;
 for(const u of (game.blastCandidates?.({x,z},radius)||game.combatants?.()||game.units)){
  const direct=u===directHit;
  if(u.team===b.team||u.hp<=0||['death','ride'].includes(u.state)||u.h>100&&!direct)continue;
  // Blast falloff uses the vehicle's ground footprint, independent of where
  // an incoming round can directly strike the armored side.
  const armored=isArmoredVehicle(u),hull=armored?groundVehicleHull(u):null;
  const d=hull?Math.hypot(clamp(x,hull.minX,hull.maxX)-x,clamp(z,hull.minZ,hull.maxZ)-z):Math.hypot(u.x-x,u.z-z);
  if(!direct&&d>radius)continue;
  const scale=direct?1:Math.max(.2,1-d/radius);
  const trackFocus=direct&&focus!=null&&focus.sequence===b.focusBurst;
  const hits=trackFocus&&armored?(focus.hitTargetId===u.id?focus.hits+1:1):0;
  const additionalHits=hits-VEHICLE_PASSIVE_RULES.bmptFocusHits;
  const bonus=additionalHits<0?1:VEHICLE_PASSIVE_RULES.bmptFocusDamageMultiplier+additionalHits*VEHICLE_PASSIVE_RULES.bmptFocusDamageStep;
  const antiArmor=armored?(b.armoredDamageMultiplier??1)*(b.armorTractionDebuff?VEHICLE_PASSIVE_RULES.t90VehicleDamageMultiplier:1):1;
  const priorShield=u.forcefield?.hp??0;
  const directBonus=direct?(b.directDamageMultiplier??1)*(armored?b.armoredDirectDamageMultiplier??1:1):1;
  const dealt=game.hit(u,b.damage*scale*bonus*antiArmor*directBonus*shellTargetScale(b,u),{attacker,kind:'blast',knockback:bmpt?0:.5,impactPoint:direct?impactPoint:undefined});
  damageDealt+=dealt;
  if(direct&&dealt>0&&MAIN_CANNONS.has(b.weapon))triggerZtz100ImpactSpeed(game,u,b);
  const confirmed=dealt>0||(u.forcefield?.hp??0)<priorShield;
  if(!confirmed)continue;
  if(trackFocus){focus.hitTargetId=u.id;focus.hits=hits;}
  if(direct&&armored&&b.armorTractionDebuff){
   const source=game.units.find(tank=>tank.id===b.sourceVehicleId&&tank.kind==='tank');
   if(source)source.tractionHitFeedbackUntil=game.time+TRACTION_HIT_FEEDBACK_SECONDS;
   if(u.hp>0){
    const until=game.time+VEHICLE_PASSIVE_RULES.t90SlowSeconds*leopardControlDurationMultiplier(game,u);
    u.tractionSlowUntil=Math.max(u.tractionSlowUntil??-Infinity,until);
    if(source){
     source.t90SlowTargetId=u.id;
     source.t90SlowTargetUntil=until;
    }
   }
  }
 }
 repairZtz100FromShell(game,b,damageDealt);
 for(const c of [...game.covers]){
  if(c.team===b.team)continue;const d=game.coverDistance({x,z},c);if(d>radius)continue;
  game.damageCover(c,b.damage*Math.max(.2,1-d/radius),attacker,'blast');
 }
}

function projectileCoverContacts(game,b,length){
 const passed=b.passedCoverIds??(b.passedCoverIds=[]),contacts=[];
 for(const c of game.projectileObstacles?.(b,length)??game.covers){
  if(Math.abs(c.x-b.x)>length+c.w/2||Math.abs(c.z-b.z)>length+c.d/2)continue;
  if(!blocksProjectile(game,c,b.team,b.penetrating)||b.ignoreCoverIds.includes(c.id)||passed.includes(c.id))continue;
  const entry=rayBox(b.x,b.z,b.dx,b.dz,c);
  const d=structureContact(b,c,game.depth,entry,length);
  if(d<=length)contacts.push({c,d});
 }
 return contacts;
}

function compareProjectileContacts(a,b){
 return a.d-b.d||Number(!!b.c)-Number(!!a.c)||String((a.c??a.u).id).localeCompare(String((b.c??b.u).id));
}

function advanceProjectile(game,b,distance,traceLength){
 b.x+=b.dx*distance;b.z+=b.dz*distance;b.distance+=distance;b.h=bulletHeightAt(b,b.distance);
 b.trail.push({x:b.x,z:b.z,h:b.h});
 if(b.trail.length>(traceLength?14:5))b.trail.shift();
 return b.distance>=b.range-.001||b.x<0||b.x>game.width||b.z<0||b.z>game.depth;
}

function burstCanister(game,shell,cover){
 const range=shell.range-shell.distance;
 const {count,halfAngle}=shell.canisterShell,{x,z,h,dx,dz}=shell;
 const point={x,z,h},duration=.34;
 const pelletOffsets=range<=.001?[]:Array.from({length:count},()=>halfAngle*(game.random()*2-1));
 const feedback={...point,dx,dz,halfAngle,life:duration,duration,team:shell.team,weapon:shell.weapon,sourceId:shell.sourceVehicleId,pelletCount:count,pelletOffsets};
 game.effect('zblCanisterBurst',point,feedback);
 game.emit('zblCanisterBurst',feedback);
 const center=Math.atan2(dz,dx);
 const {canisterShell:_,tankBore:__,...fragment}=shell;
 return pelletOffsets.map((offset,index)=>{
  const angle=center+offset;
  return {...fragment,id:++game.id,originX:x,originZ:z,startH:h,prevX:x,prevZ:z,prevH:h,
   dx:Math.cos(angle),dz:Math.sin(angle),aimDistance:Math.max(1,shell.aimDistance-shell.distance),distance:0,age:0,
   damage:shell.damage/count,range,pellet:true,pelletIndex:index,canisterFragment:true,visual:'hmg',trail:[point],
   passedCoverIds:[...shell.passedCoverIds],...(cover?{canisterBlocker:cover.id}:{})};
 });
}

// Contours are immutable for this pose. Keep the shallow coordinate snapshot
// only, never a live target reference on a fading trace or lingering blast.
function levArmorSnapshot(target,volumes,distance){
 return {z:target.z,distance,contours:volumes.map(v=>v.contour)};
}
function projectileAttacker(game,b){
 return game.units.find(u=>u.id===b.unitId)??game.remains?.find(u=>u.id===b.unitId)??{id:b.unitId,...(b.ultimateId?{ultimateId:b.ultimateId,ultimateKind:b.ultimateKind}:{}),supportVehicleId:b.sourceVehicleId,team:b.team,ownerFaction:b.ownerFaction,x:b.originX,z:b.originZ};
}

function addImpactTrace(game,b,traceLength,travel,visibleArmorContact){
 // Save the actual path after the projectile has been removed.
 const mgTrace=b.tracerStyle==='hyenaHMG'?HYENA_TRACER:b.weapon==='AbramsRemote'&&visibleArmorContact?ROOF_MG_TRACER:null;
 if(mgTrace)traceLength=mgTrace.LENGTH;
 const back=traceLength?Math.min(traceLength,b.distance):Math.min(35,travel),tailH=traceLength||isVehicleGun(b.weapon)?bulletHeightAt(b,b.distance-back):b.h;
 const fadeSeconds=mgTrace?mgTrace.FADE_SECONDS:b.canisterFragment?ZBL_FRAGMENT_TRAIL.FADE_SECONDS:
  b.penetrating?ABRAMS_PENETRATOR_TRAIL.FADE_SECONDS:b.leopardCriticalShot?LEOPARD_CRITICAL_TRAIL.FADE_SECONDS:
  b.weapon==='HeavyRPG'?HEAVY_RPG_TRAIL.FADE_SECONDS:b.weapon==='HeavyFlamethrower'?HEAVY_FLAME_WAKE.FADE_SECONDS:EUROPEAN_CANNON_WAKES[b.tracerStyle]?.FADE_SECONDS??0;
 const life=fadeSeconds||(traceLength?.075:.045);
 game.traces.push({unitId:b.unitId,team:b.team,...(b.ace?{ace:true}:{}),x0:b.x-b.dx*back,z0:b.z-b.dz*back,h0:tailH,x1:b.x,z1:b.z,h1:b.h,life,...(fadeSeconds?{duration:fadeSeconds}:{}),local:true,pellet:b.pellet,visual:b.visual,
  ...(visibleArmorContact?{visibleArmorContact}:{}),...(isVehicleGun(b.weapon)||b.weapon==='HeavyRPG'||b.weapon==='HeavyFlamethrower'?{weapon:b.weapon,projectile:b}:{})});
}

function shellIntercept(game,b,combatants,volumes,length,knownCoverDistance=Infinity){
 if(!isZtz100DefenseShell(b)||!(length>0))return null;
 const from={x:b.x,z:b.z,h:b.h},end={x:b.x+b.dx*length,z:b.z+b.dz*length,h:bulletHeightAt(b,b.distance+length)};
 const remaining=b.range-b.distance,orthogonalContact=u=>rayTarget(b,u,0,volumes.get(u),remaining);
 const threatens=tank=>{
  const contact=orthogonalContact(tank);
  if(contact>remaining||contact>=knownCoverDistance||b.hitUnitIds?.includes(tank.id))return false;
  // Use the distance from the actual muzzle to the hit along the swept ray.
  if(b.distance+contact<ZTZ100_PASSIVES.SHELL_MIN_LAUNCH_DISTANCE-1e-8)return false;
  // Terrain later on the ray still protects the tank and must not trigger a charge.
  if(projectileCoverContacts(game,b,contact).some(({c,d})=>c.terrainSolid&&d<=contact))return false;
  return !combatants.some(u=>u!==tank&&u.id!==b.unitId&&u.team!==b.team&&bulletCollider(u)&&
   !aboveBulletReach(u,volumes.get(u))&&orthogonalContact(u)<contact);
 };
 const hit=findZtz100Intercept(game,b,from,end,()=>ZTZ100_PASSIVES.SHELL_INTERCEPT_RADIUS,threatens);
 return hit?{...hit,from,end,d:hit.fraction*length}:null;
}

function sweepPenetrator(game,b,combatants,volumes,length,traceLength){
 const contacts=projectileCoverContacts(game,b,length);
 for(const u of combatants){
  if(u.id===b.unitId||u.team===b.team||!bulletCollider(u)||b.hitUnitIds.includes(u.id))continue;
  const radius=bulletTargetRadius(u,ABRAMS_PENETRATOR_RULES.COLLISION_PADDING);
  const boxes=volumes.get(u);
  if(aboveBulletReach(u,boxes))continue;
  if(!boxes?.length&&!boxes?.infantry&&(Math.abs(u.x-b.x)>length+radius||Math.abs(u.z-b.z)>length+radius))continue;
  const d=rayTarget(b,u,ABRAMS_PENETRATOR_RULES.COLLISION_PADDING,boxes,length);
  if(d<=length)contacts.push({u,d});
 }
 contacts.sort(compareProjectileContacts);
 let stop=length,blocked=false;
 const attacker=contacts.length?projectileAttacker(game,b):null;
 for(const {c,u,d} of contacts){
  const armored=!!u&&isArmoredVehicle(u),sweepPoint={x:b.x+b.dx*d,z:b.z+b.dz*d,h:bulletHeightAt(b,b.distance+d)};
  const boxes=volumes.get(u);
  // The thick round first touches at its outer edge, not at its centerline.
  const point=armored?armorSurface(sweepPoint,boxes??[]):infantryContact(b,boxes,sweepPoint)??sweepPoint;
  const visibleArmorContact=visibleArmorBulletContact(game,u,sweepPoint,boxes,ABRAMS_PENETRATOR_RULES.COLLISION_PADDING);
  if(c){
   stop=d;blocked=true;
  }else{
   b.hitUnitIds.push(u.id);
    spotProjectileHit(game,b.team,u);
   // Apply the heavy-shell mitigation to this one target, without a blast radius.
   const dealt=game.hit(u,b.damage*(b.directDamageMultiplier??1)*shellTargetScale(b,u),{attacker,kind:'blast',impactPoint:armored?{...point,visibleArmorContact}:boxes?.infantry?point:undefined});
   if(dealt>0&&b.weapon==='AbramsCannon')triggerZtz100ImpactSpeed(game,u,b);
  }
  const duration=armored?.28:.16;
  const impact={dx:b.dx,dz:b.dz,team:b.team,sourceId:b.sourceVehicleId,weapon:b.weapon,...(armored?{armored:true,targetId:u.id}:{})};
  game.effect('penetratorImpact',point,{...impact,life:duration,duration,visibleArmorContact,...(b.ace?{aceImpact:true}:{})});
  if(armored)game.emit('penetratorImpact',{...point,...impact});
  reportProjectileContact(game,b,c?'cover':'direct',point);
  game.emit('bulletImpact',{...point,unitId:b.unitId,weapon:b.weapon,penetrating:true,...(c?{coverId:c.id}:{targetId:u.id})});
  if(blocked)break;
 }
 const expired=advanceProjectile(game,b,stop,traceLength);
 if(expired&&!blocked&&!b.reportShot?.hit&&game.training)reportProjectileContact(game,b,'miss');
 if(blocked||expired)addImpactTrace(game,b,traceLength,stop);
 return blocked||expired;
}

function markDragonImpact(game,marked,b,point,surface,contactId,visibleArmorContact){
 const hitZone=surface==='unit'?'':`:${Math.floor(point.x/48)}:${Math.floor(point.z/48)}`;
 const key=`${b.shotId}:${surface}:${contactId}${hitZone}`;
 if(marked.has(key))return;
 marked.add(key);
 const duration=surface==='unit'?.4:.48;
 game.effect('zblDragonImpact',point,{...(b.ace?{aceImpact:true}:{}),surface,dx:b.dx,dz:b.dz,shotId:b.shotId,projectileId:b.id,sourceId:b.sourceVehicleId??b.unitId,
  team:b.team,life:duration,duration,visibleArmorContact,...(surface==='unit'?{targetId:contactId}:{coverId:contactId})});
}

function markDragonCoverImpact(game,marked,b,cover){
 const {x,z,h}=b,surface=cover.terrainSolid||cover.type==='wall'?'wall':'cover';
 // Cover stops the pellet at its footprint, so put the sparks on the visible surface.
 markDragonImpact(game,marked,b,{x,z,h:Math.min(h,cover.h??h)},surface,cover.id);
}

function queueBulletHit(game,impacts,dragonImpacts,b,target,attacker,x,z,distance,travel,shape){
 const closeBonus=b.closeDefenseTargets?.includes(target.id)?VEHICLE_PASSIVE_RULES.t90CloseDefenseDamageMultiplier:1;
 const damage=b.damage*(b.directDamageMultiplier??1)*closeBonus*(b.pellet?1-.55*clamp((distance-180)/500,0,1):1)*(isArmoredVehicle(target)?b.armoredDamageMultiplier??1:1);
 // Group pellets from one shell by victim before the wounded and fatal-hit checks.
 const point={x,z,h:bulletHeightAt(b,distance)};
 const visibleArmorContact=visibleArmorBulletContact(game,target,point,shape);
 const infantryImpact=infantryContact(b,shape,point);
 const group=b.shotId+':'+target.id,prior=impacts.get(group);
 if(prior){prior.damage+=damage;prior.knockback=1-(1-prior.knockback)*(1-b.knockback);}
 else impacts.set(group,{target,attacker,damage,knockback:b.knockback,canister:b.weapon==='ZBLCanister',burning:b.weapon==='HeavyFlamethrower'||b.weapon==='ZBLCanister',
  impactPoint:b.ace&&!b.canisterFragment?{...(isArmoredVehicle(target)?{...point,projectile:b,visibleArmorContact}:infantryImpact??point),ace:true}:
   isArmoredVehicle(target)?{...point,projectile:b,visibleArmorContact}:infantryImpact,
  ...(b.t90TeamFire?{markHit:{target,sourceId:b.sourceVehicleId,travelTime:travel/b.speed,shotId:b.shotId}}:{})});
 if(b.canisterFragment)markDragonImpact(game,dragonImpacts,b,infantryImpact??point,'unit',target.id,visibleArmorContact);
 reportProjectileContact(game,b,'direct',infantryImpact??visibleArmorContact??point);
 game.emit('bulletImpact',{unitId:b.unitId,targetId:target.id,weapon:b.weapon,...point});
 return visibleArmorContact;
}

function recordT90TeamFireHit(game,{target,sourceId}){
 const source=game.units.find(unit=>unit.id===sourceId);
 if(!source)return;
 if(!t90TeamFireActive(source)||!isArmoredVehicle(target)){
  source.t90TeamFireStreak=null;
  return;
 }
 const now=game.time,rules=VEHICLE_PASSIVE_RULES,previous=source.t90TeamFireStreak;
 const times=previous?.targetId===target.id?previous.times.filter(t=>now-t<=rules.t90TeamFireWindow+1e-9):[];
 times.push(now);
 if(times.length<rules.t90TeamFireHits){
  source.t90TeamFireStreak={targetId:target.id,times};
  return;
 }
 source.t90TeamFireStreak=null;
 if(target.hp<=0||target.state==='death')return;
 const until=now+rules.t90TeamFireDuration;
 source.t90TeamFireMark={targetId:target.id,until};
 game.emit('t90TeamFireMark',{sourceId,targetId:target.id,team:source.team,x:target.x,z:target.z,until});
}

const COLLISION_CELL_SIZE=180;
const collisionCell=position=>Math.floor(position/COLLISION_CELL_SIZE);

function indexBulletTargets(combatants,volumes,bulletCount){
 if(combatants.length<96||bulletCount<16)return null;
 const rows=new Map(),always=[],indices=[],candidates=[];
 let radius=0,infantryLow=Infinity,infantryHigh=-Infinity;
 for(let i=0;i<combatants.length;i++){
  const unit=combatants[i];
  // Armored side projections can extend outside the ground footprint in Z.
  if(volumes.get(unit)?.length||!Number.isFinite(unit.x)||!Number.isFinite(unit.z)||!Number.isFinite(unit.radius)){
   always.push(i);
   continue;
  }
  const shape=volumes.get(unit);
  if(shape?.infantry){
   radius=Math.max(radius,Math.abs(shape.left),Math.abs(shape.right));
   infantryLow=Math.min(infantryLow,(shape.h-shape.bottom)*shape.layerScale);
   infantryHigh=Math.max(infantryHigh,(shape.h-shape.top)*shape.layerScale);
  }else radius=Math.max(radius,unit.radius);
  const z=collisionCell(unit.z),x=collisionCell(unit.x);
  let row=rows.get(z);
  if(!row)rows.set(z,row=new Map());
  let cell=row.get(x);
  if(!cell)row.set(x,cell=[]);
  cell.push(i);
 }
 return {rows,always,indices,candidates,radius,infantryLow,infantryHigh};
}

function bulletTargets(index,combatants,bullet,length,padding=0){
 if(!index||!(Number.isFinite(length)&&length>=0))return combatants;
 const {rows,always,indices,candidates,radius,infantryLow,infantryHigh}=index,gap=radius+padding+CONTOUR_EPSILON;
 const endX=bullet.x+bullet.dx*length,endZ=bullet.z+bullet.dz*length;
 if(!Number.isFinite(endX)||!Number.isFinite(endZ))return combatants;
 let xGap=gap,backGap=gap,frontGap=gap;
 if(infantryLow!==Infinity){
  const perspectiveGap=MAX_PERSPECTIVE/MIN_PERSPECTIVE-1;
  const relativeX=Number.isFinite(bullet.viewX)?Math.max(Math.abs(bullet.viewX-bullet.x),Math.abs(bullet.viewX-endX)):0;
  xGap+=perspectiveGap*(gap+relativeX);
  const [startH,endH]=[bulletHeightAt(bullet,bullet.distance??0),bulletHeightAt(bullet,(bullet.distance??0)+length)];
  const [low,high]=projectedHeightBounds(Math.min(startH,endH),Math.max(startH,endH));
  const pad=padding*MAX_PERSPECTIVE,depthScale=VEHICLE_AIM_RULES.DEPTH_SCALE;
  backGap=Math.max(gap,(high-infantryLow+pad)/depthScale);
  frontGap=Math.max(gap,(infantryHigh-low+pad)/depthScale);
 }
 const left=collisionCell(Math.min(bullet.x,endX)-xGap),right=collisionCell(Math.max(bullet.x,endX)+xGap);
 const top=collisionCell(Math.min(bullet.z,endZ)-backGap),bottom=collisionCell(Math.max(bullet.z,endZ)+frontGap);
 if((right-left+1)*(bottom-top+1)>40)return combatants;
 indices.length=0;
 for(const i of always)indices.push(i);
 for(let z=top;z<=bottom;z++){
  const row=rows.get(z);
  if(!row)continue;
  for(let x=left;x<=right;x++){
   const cell=row.get(x);
   if(cell)for(const i of cell)indices.push(i);
  }
 }
 if(indices.length>=combatants.length*.75)return combatants;
 // Keep the existing tie rule for overlapping targets.
 indices.sort((a,b)=>a-b);
 candidates.length=0;
 for(const i of indices)candidates.push(combatants[i]);
 return candidates;
}

/** Sweeps every traveled segment, preventing tunneling through thin cover. */
export function updateBullets(game,dt){
 if(!Number.isFinite(dt)||dt<=0||game.state.paused||game.state.winner!==null)return;
 if(!game.bullets.length)return;
 const impacts=new Map(),dragonImpacts=new Set();
 const combatants=game.combatants?.()||game.units;
 const volumes=new Map();
 for(const u of combatants)if(bulletCollider(u)){
  const shape=isArmoredVehicle(u)?collisionVolumes(u,game.depth):
   u.kind==='monster'||u.kind==='human'&&!u.covering&&u.supportRole!=='runner'&&combatants.length>=70
    ?bodyEnvelope(game,u):silhouetteHitShape(game,u);
  if(shape)volumes.set(u,shape);
 }
 const targetIndex=indexBulletTargets(combatants,volumes,game.bullets.length);
 const cells=pressureCells(game,combatants);
 let fragmentSteps;
 for(let i=game.bullets.length-1;i>=0;i--){
  const b=game.bullets[i],elapsed=fragmentSteps?.get(b)??dt;
  const splitAt=b.canisterShell?.burstDistance??Infinity;
  const length=Math.min(b.speed*elapsed,Math.max(0,Math.min(b.range,splitAt)-b.distance));
  if(game.state?.ultimates?.length&&interceptAegisRound(game,b,length)){game.bullets.splice(i,1);continue;}
  const traceLength=b.canisterShell?125:b.canisterFragment?ZBL_FRAGMENT_TRAIL.LENGTH:
   b.penetrating?ABRAMS_PENETRATOR_TRAIL.LENGTH:b.leopardCriticalShot?LEOPARD_CRITICAL_TRAIL.LENGTH:
   EUROPEAN_CANNON_WAKES[b.tracerStyle]?.LENGTH??IMPACT_TRACER_LENGTH[b.weapon];
  b.prevX=b.x;b.prevZ=b.z;b.prevH=b.h;b.age+=elapsed;
  if(b.penetrating){
   const candidates=bulletTargets(targetIndex,combatants,b,length,ABRAMS_PENETRATOR_RULES.COLLISION_PADDING);
   if(sweepPenetrator(game,b,candidates,volumes,length,traceLength))game.bullets.splice(i,1);
   continue;
  }
  let nearest=length,hit=null,cover=null,penetratedHits;
  const unitStandoff=b.canisterShell?18:0,coverStandoff=b.canisterShell?.75:0;
  for(const u of bulletTargets(targetIndex,combatants,b,length+unitStandoff)){
   if(u.id===b.unitId||u.team===b.team||!bulletCollider(u))continue;
   const through=b.canisterFragment&&(u.kind==='human'||u.kind==='monster')&&!isArmoredVehicle(u);
   if(through&&b.hitUnitIds?.includes(u.id))continue;
   const reach=nearest+u.radius+unitStandoff;
   const boxes=volumes.get(u);
   if(aboveBulletReach(u,boxes))continue;
   if(!boxes?.length&&!boxes?.infantry&&(Math.abs(u.x-b.x)>reach||Math.abs(u.z-b.z)>reach))continue;
   const d=Math.max(0,rayTarget(b,u,0,boxes,nearest+unitStandoff)-unitStandoff);
   if(through){
    if(d<nearest)(penetratedHits??=[]).push({u,d});
    continue;
   }
   if(d<nearest||d===nearest&&!hit){nearest=d;hit=u;cover=null;}
  }
  let lastSoftTarget;
  if(penetratedHits){
   penetratedHits.sort(compareProjectileContacts);
   const remaining=WEAPONS.ZBLCanister.pelletTargetLimit-(b.hitUnitIds?.length??0);
   const terminal=penetratedHits[remaining-1];
   if(terminal&&terminal.d<nearest){
    lastSoftTarget=hit=terminal.u;
    nearest=terminal.d;
    penetratedHits.length=remaining-1;
   }
  }
  // Only physically reached cover can consume a roll. Resolve contacts in
  // travel order and remember passes for the projectile's entire lifetime,
  // even when several updates are needed to cross a thick obstacle.
  const contacts=projectileCoverContacts(game,b,nearest+coverStandoff).sort(compareProjectileContacts);
  for(const {c,d} of contacts){
   if(c.terrainSolid||b.canisterBlocker!=null&&c.id===b.canisterBlocker||game.random()<COVER_BLOCK_CHANCE){nearest=Math.max(0,d-coverStandoff);cover=c;hit=null;break;}
   b.passedCoverIds.push(c.id);
  }
  const intercept=shellIntercept(game,b,combatants,volumes,nearest,cover?nearest:Infinity);
  if(intercept&&interceptZtz100Threat(game,intercept.tank,b,intercept.point,intercept.from,intercept.end)){
   advanceProjectile(game,b,intercept.d,traceLength);
   passingFire(game,cells,b,intercept.d);
   grazeFixture(game,b,intercept.d,breakProp);
   addImpactTrace(game,b,traceLength,intercept.d);
   if(game.training)reportProjectileContact(game,b,'intercept');
   game.emit('bulletImpact',{unitId:b.unitId,targetId:intercept.tank.id,weapon:b.weapon,x:b.x,z:b.z,explosive:false,intercepted:true});
   game.bullets.splice(i,1);
   continue;
  }
  const expired=advanceProjectile(game,b,nearest,traceLength);
  passingFire(game,cells,b,nearest);
  grazeFixture(game,b,nearest,breakProp);
  if(b.canisterShell){
   if(!hit&&!cover&&!expired&&b.distance<splitAt-1e-7)continue;
   addImpactTrace(game,b,traceLength,nearest);
   if(cover)markDragonCoverImpact(game,dragonImpacts,b,cover);
   const onMap=b.x>=0&&b.x<=game.width&&b.z>=0&&b.z<=game.depth;
   const children=onMap?burstCanister(game,b,cover):[];
   game.bullets.splice(i,1,...children);
   const remainder=elapsed-nearest/b.speed;
   if(remainder>1e-8&&children.length){
    fragmentSteps??=new Map();
    for(const child of children)fragmentSteps.set(child,remainder);
    i+=children.length;
   }
   continue;
  }
  let attacker;
  const stoppedAtSoftTarget=hit!==null&&hit===lastSoftTarget;
  if(penetratedHits){
   for(const {u,d} of penetratedHits){
    if(d>nearest||d===nearest&&!stoppedAtSoftTarget)break;
    (b.hitUnitIds??=[]).push(u.id);
    attacker??=projectileAttacker(game,b);
    queueBulletHit(game,impacts,dragonImpacts,b,u,attacker,b.prevX+b.dx*d,b.prevZ+b.dz*d,b.distance-nearest+d,d);
   }
  }
  if(!hit&&!cover&&!expired)continue;
  attacker??=projectileAttacker(game,b);
  let visibleArmorContact;
  if(b.tankBore?.levTarget){
   const armor=volumes.get(hit);
   if(armor?.length)b.levArmor=levArmorSnapshot(hit,armor,b.distance);
   else delete b.levArmor;
  }
  if(b.blastRadius&&(hit||cover||expired)){
   // The BMPT's tracer and blast share the swept endpoint, including airbursts.
   if(b.weapon!=='BMPTAutocannon')visibleArmorContact=visibleArmorBulletContact(game,hit,b,volumes.get(hit));
   // Only the swept contact counts, including a ricochet. Intercepts return
   // earlier, and neither the shell's splash nor a hit on cover grants sight.
   if(hit)spotProjectileHit(game,b.team,hit);
   const ricochet=hit!==null&&tryCannonRicochet(game,b,hit,visibleArmorContact);
   if(!ricochet){
    detonateCannon(game,b,attacker,hit,visibleArmorContact,infantryContact(b,volumes.get(hit),b));
    if(b.leopardCriticalShot&&(hit||cover)){
     const {x,z,h,dx,dz,weapon,team}=b,duration=LEOPARD_CRITICAL_IMPACT_SECONDS;
     const impact={dx,dz,weapon,team,sourceId:b.unitId,...(hit?{targetId:hit.id}:{coverId:cover.id})};
     game.effect('leopardCriticalImpact',b,{...impact,life:duration,duration,projectile:b,visibleArmorContact});
     game.emit('leopardCriticalImpact',{x,z,h,...impact});
    }
   }
   reportProjectileContact(game,b,ricochet?'ricochet':hit?'direct':cover?'cover':'airburst',visibleArmorContact??b);
   game.emit('bulletImpact',{unitId:b.unitId,...(hit?{targetId:hit.id}:cover?{coverId:cover.id}:{}),weapon:b.weapon,x:b.x,z:b.z,h:b.h,explosive:!ricochet,...(ricochet?{ricochet:true}:{})});
  }else if(hit){
   if(stoppedAtSoftTarget)(b.hitUnitIds??=[]).push(hit.id);
   visibleArmorContact=queueBulletHit(game,impacts,dragonImpacts,b,hit,attacker,b.x,b.z,b.distance,nearest,volumes.get(hit));
  }else if(cover){
   game.damageCover(cover,b.damage,attacker,'bullet',b);
   if(b.canisterFragment)markDragonCoverImpact(game,dragonImpacts,b,cover);
   else game.effect('spark',{x:b.x,z:b.z,h:b.h},{life:.13,team:b.team,...(b.ace?{aceImpact:true,duration:.13}:{})});
   game.emit('bulletImpact',{unitId:b.unitId,coverId:cover.id,weapon:b.weapon,x:b.x,z:b.z});
   if(game.training)reportProjectileContact(game,b,'cover');
  }else if(game.training&&!b.reportShot?.hit)reportProjectileContact(game,b,'miss');
  if(hit||cover||expired){
   addImpactTrace(game,b,traceLength,nearest,visibleArmorContact);
   game.bullets.splice(i,1);
  }
 }
 const markHits=[];
 for(const impact of impacts.values()){
  const shield=impact.target.forcefield?.hp??0;
  const dealt=game.hit(impact.target,impact.damage,{attacker:impact.attacker,kind:'bullet',knockback:impact.knockback,impactPoint:impact.impactPoint});
  if(impact.canister&&dealt>0)triggerZtz100ImpactSpeed(game,impact.target,impact.attacker);
  if(impact.burning&&dealt>0)attachIncendiaryBurn(game,impact.target,impact.attacker);
  if(impact.markHit&&(dealt>0||(impact.target.forcefield?.hp??0)<shield))markHits.push(impact.markHit);
 }
 markHits.sort((a,b)=>a.travelTime-b.travelTime||a.shotId-b.shotId);
 for(const hit of markHits)recordT90TeamFireHit(game,hit);
}
