import {proneFrame} from './prone-art.js';
import {runnerDiveFrame} from './runner-dive.js';
import {HEAVY_INFANTRY_HEIGHT_SCALE,HEAVY_INFANTRY_WIDTH_SCALE} from './battle-rules.js';
import {INFANTRY_ANIMATION_FPS,INFANTRY_GAIT_TRAVEL,INFANTRY_MASK_ANIMATIONS,INFANTRY_MASKS,INFANTRY_THROW} from './infantry-silhouette-data.js';
import {groundPerspective,tankBoreRoot,tankBoreSlot,VEHICLE_AIM_RULES} from './vehicle-aim.js';
import {referenceGroundRoot,referenceGunSlot} from './reference-vehicle-layout.js';

export const INFANTRY_SPRITE_SCALE=2.1;
export const CASUALTY_POSE=Object.freeze({fall:10/28,stand:.35,travel:16});
export const THROW_POSE=Object.freeze({...INFANTRY_THROW,
 releaseAt:INFANTRY_THROW.release/INFANTRY_ANIMATION_FPS.toss,
 duration:INFANTRY_THROW.frames/INFANTRY_ANIMATION_FPS.toss,blend:.58});
export const AIMED_ANIMATIONS=Object.freeze(['idle','walk','run','fire','reload','crouch']);
// Conservative broad phase for any body scale, facing, or hand rotation.
export const INFANTRY_MAX_HORIZONTAL_REACH=INFANTRY_MASKS.reduce((reach,mask)=>Math.max(reach,
 Math.hypot(Math.max(Math.abs(mask.left),Math.abs(mask.right)),Math.max(Math.abs(mask.top),Math.abs(mask.bottom)))),0)*
 INFANTRY_SPRITE_SCALE*Math.max(HEAVY_INFANTRY_HEIGHT_SCALE,HEAVY_INFANTRY_WIDTH_SCALE);

const clamp01=value=>Math.max(0,Math.min(1,value));
const reloadProgress=u=>1-u.reloadTime/(u.reloadDuration||u.reloadTime);

// The crawl follows displacement after cover resolution. Turning the cursor
// cannot flip a prone soldier or make a blocked soldier paddle on the spot.
export function advanceCrawlPose(u,dx,dz){
 const pose=u.casualty;
 if(!pose)return;
 const travel=Math.hypot(dx,dz*VEHICLE_AIM_RULES.DEPTH_SCALE);
 if(travel<.001)return;
 if(Math.abs(dx)>travel*.12)pose.facing=Math.sign(dx);
 const stride=CASUALTY_POSE.travel*INFANTRY_SPRITE_SCALE*(u.supportRole==='heavy'?HEAVY_INFANTRY_WIDTH_SCALE:1);
 pose.phase=(pose.phase+travel/stride)%1;
}

function casualtyPose(u,key,gameTime,scaleX,scaleY,dead){
 const motion=u.casualty;
 const age=u.downTime??0,fall=CASUALTY_POSE.fall;
 let anim='wounded',progress;
 const time=u.animTime??0;
 if(dead){
  // A fatal follow-up hit cannot snap a prone body back to a standing frame.
  if(age>=fall)anim='proneDeath',progress=clamp01(time*24/10);
  else anim='death',progress=clamp01((age*28+time*24)/16);
 }else if(age<fall){
  anim='fall';progress=age/fall;
 }else if(motion.aidAt===gameTime&&motion.aidRemaining<CASUALTY_POSE.stand){
  anim='rise';progress=clamp01(1-motion.aidRemaining/CASUALTY_POSE.stand);
 }else if(u.moving){
  anim='crawl';progress=motion.phase;
 }
 const facing=motion.facing;
 return {key,anim,bodyAnim:anim,time,rate:1,progress,layered:false,heavyKey:u.supportRole==='heavy'?key:null,
  scaleX,scaleY,facing,footFacing:facing,silhouette:maskFrame(key,anim,time,1,progress)};
}

// Keep the fuse and terrain simulation untouched. While drawing the pin and
// winding up, the ONLY visible grenade is the one in the sprite's palm.
export function attachGrenadePose(u,g,now,dx){
 if(!INFANTRY_MASK_ANIMATIONS[u.faction+'/Body']?.toss)return;
 const facing=Math.abs(dx)>1?Math.sign(dx):u.facing||1;
 u.toss={started:now,facing};
 g.toss={at:now+THROW_POSE.releaseAt,facing};
}

export function captureGrenadeRelease(game,g){
 const motion=g.toss;
 if(!motion||motion.offset)return;
 const u=game.units.find(unit=>unit.id===g.creator);
 if(!u||u.hp<=0||u.state==='wounded'||u.action||u.reloadTime>0){
  // The command already spent a grenade. If an interruption hides the
  // throwing hand, show the live projectile immediately.
   if(u)delete u.toss;
   delete g.toss;return;
 }
 if(game.time+1e-8<motion.at)return;
 const heavy=u.supportRole==='heavy',s=INFANTRY_SPRITE_SCALE;
 motion.offset={
  x:u.x+motion.facing*s*THROW_POSE.dx*(heavy?HEAVY_INFANTRY_WIDTH_SCALE:1)-g.x,
  z:u.z-g.z,
  h:(u.h??0)+s*THROW_POSE.height*(heavy?HEAVY_INFANTRY_HEIGHT_SCALE:1)-g.h,
 };
}

export function displayedGrenade(g,now){
 if(!g.toss)return g;
 const {at,offset}=g.toss;
 if(!offset||now+1e-8<at)return null;
 const t=clamp01((now-at)/THROW_POSE.blend);
 if(t>=1||g.bounces)return g;
 // Hermite easing rejoins the simulated ballistic arc with no velocity step.
 const lift=(1-t)**2,drift=lift*(1+2*t);
 return {x:g.x+offset.x*drift,z:g.z+offset.z*drift,h:g.h+offset.h*lift};
}

/** Driven by travel after terrain resolution, never by the wall clock. */
export function advanceInfantryGait(u,dx,dz){
 const travel=Math.hypot(dx,dz*VEHICLE_AIM_RULES.DEPTH_SCALE);
 if(travel<1e-6)return;
 const stride=INFANTRY_GAIT_TRAVEL[u.running?'run':'walk']*INFANTRY_SPRITE_SCALE*
  (u.supportRole==='heavy'?HEAVY_INFANTRY_WIDTH_SCALE:1);
 // Feet follow the resolved path. Ignore tiny steering corrections on depth-only routes.
 if(Math.abs(dx)>travel*.12)u.gaitFacing=Math.sign(dx);
 else u.gaitFacing??=u.facing||1;
 const phase=u.gaitPhase??((u.id&1)*.5+(u.variation??0)/40);
 const step=u.limping&&u.hp>0?1+.35*Math.cos(phase*2*Math.PI):u.sprinting?1.17:1;
 const next=phase+travel*step/stride;
 u.gaitPhase=next-Math.floor(next);
}

function maskFrame(key,anim,time,rate,progress){
 const actions=INFANTRY_MASK_ANIMATIONS[key],sequence=actions?.[anim]??actions?.idle;
 if(!sequence)return undefined;
 const fps=INFANTRY_ANIMATION_FPS[anim]||12;
 const elapsed=Math.floor(Math.max(0,time)*fps*rate);
 const index=Number.isFinite(progress)?Math.min(sequence.length-1,Math.floor(clamp01(progress)*sequence.length)):
  anim==='death'?Math.min(sequence.length-1,elapsed):elapsed%sequence.length;
 return INFANTRY_MASKS[sequence[index]];
}

function animatedHands(u,faction,weapon,gameTime,mapDepth,facing){
 const age=Math.max(0,gameTime-(u.lastShotAt??-Infinity)),fireDuration=Math.min(.18,(u.shotInterval||.2)*.9);
 const hasReload=u.reloadTime>0,hasFire=age<fireDuration;
 const anim=hasReload?'reload':hasFire?'fire':'idle';
 const progress=hasReload?reloadProgress(u):hasFire?age/fireDuration:undefined;
 const silhouette=maskFrame(`${faction}/Arms/${weapon}`,anim,u.animTime||0,1,progress);
 if(!silhouette)return undefined;

 // Express the aim angle in the soldier's local presentation plane. Camera
 // movement does not change collision; rendering uses the same body frame.
 const x=u.x??0,z=u.z??0,h=u.h??0,aimZ=u.aimZ??z;
 const pivotHeight=(u.prone?9:23-(u.crouched&&!u.moving?7:0))*INFANTRY_SPRITE_SCALE*
  (u.supportRole==='heavy'&&!u.mounted?HEAVY_INFANTRY_HEIGHT_SCALE:1);
 const basePerspective=groundPerspective(z,mapDepth),targetPerspective=groundPerspective(aimZ,mapDepth);
 const vertical=(aimZ-z)*.68+(h+pivotHeight)*basePerspective-65*targetPerspective;
 const horizontal=((u.aimX??x+facing*400)-x)*facing*targetPerspective;
 const rotation=Math.atan2(vertical,horizontal);
 return [{silhouette,scaleX:INFANTRY_SPRITE_SCALE,scaleY:INFANTRY_SPRITE_SCALE,rotation,offsetY:-pivotHeight}];
}

/** Use the frame at simulation time for both collision and the living sprite. */
export function infantrySpritePose(u,gameTime=0,teamFaction,mapDepth=1140,includeHands=true){
 if(!u||u.kind&&u.kind!=='human')return undefined;
 const factionName=u.faction||'Normal',faction=INFANTRY_MASK_ANIMATIONS[`${factionName}/Action`]?factionName:'Normal';
 const weapon=u.mounted?'PK':u.weapon||'AK',heavy=u.supportRole==='heavy',dead=u.hp<=0||u.state==='death';
 if(u.supportRole==='runner'&&faction==='BrokenBanner'){
  const key='BrokenBanner/Runner',anim=dead?'death':u.moving?'run':'idle';
  const time=dead?u.animTime??u.deadTime??0:gameTime,progress=anim==='run'?u.gaitPhase:undefined;
  const facing=u.moving&&u.gaitFacing||u.facing||1;
  const dive=!dead&&u.pounce?runnerDiveFrame(u.pounce.progress):null;
  return {key,anim,bodyAnim:anim,time,rate:1,progress,layered:false,scaleX:INFANTRY_SPRITE_SCALE,
   scaleY:INFANTRY_SPRITE_SCALE,facing,footFacing:facing,dive,silhouette:dive?.mask??maskFrame(key,anim,time,1,progress)};
 }
 const state=dead?'death':u.crouched&&!u.moving?'crouch':u.anim||u.state||'idle';
 const bodyAnim=state==='mounted'?'idle':state;
 const layered=!dead&&faction!=='Bandit'&&weapon!=='Blade'&&AIMED_ANIMATIONS.includes(bodyAnim);
 const action=layered&&u.moving?(u.running?'run':'walk'):bodyAnim;
 const stepping=u.moving&&(action==='walk'||action==='run');
 const aimFacing=u.facing<0?-1:1,footFacing=stepping&&u.gaitFacing||aimFacing;
 // Riflemen can aim over a shoulder. Single-piece blade poses turn as a whole.
 const facing=layered?aimFacing:footFacing;
 const anim=layered&&stepping&&footFacing!==facing?action+'Turn':action;
 const ownHeavy=faction==='BrokenBanner'&&u.weapon==='HeavyFlamethrower'?'BrokenBanner/FlameBody':`${faction}/HeavyBody`,teamHeavy=`${teamFaction}/HeavyBody`;
 const heavyKey=heavy?(INFANTRY_MASK_ANIMATIONS[ownHeavy]?ownHeavy:INFANTRY_MASK_ANIMATIONS[teamHeavy]?teamHeavy:null):null;
 const key=heavy?heavyKey||'Normal/Body':layered?`${faction}/Body`:`${faction}/${faction==='Bandit'?'Blade':weapon}`;
 const maskKey=heavy||layered?key:`${faction}/Action`;
 const time=dead?u.animTime??u.deadTime??0:u.moving?gameTime:u.animTime??gameTime,rate=faction==='Bandit'&&bodyAnim==='melee'?2:1;
 const progress=stepping?u.gaitPhase:
  anim==='reload'&&u.reloadTime>0?reloadProgress(u):anim==='heal'&&u.action?
  1-u.actionTime/(u.actionDuration||u.actionTime):['melee','grenade'].includes(anim)&&u.actionAnimDuration?
  clamp01((gameTime-u.actionAnimStarted)/u.actionAnimDuration):undefined;
 const scaleX=INFANTRY_SPRITE_SCALE*(heavy?HEAVY_INFANTRY_WIDTH_SCALE:1);
 // The flinch belongs to the shared pose so its visible shape and collision
 // mask recover together. Mounted and downed figures stay at their anchors.
 const flinch=!dead&&!u.mounted&&u.state!=='wounded'&&u.startledUntil>gameTime?
  Math.sin(Math.min(1,(u.startledUntil-gameTime)/.28)*Math.PI)*.074:0;
 const limp=u.limping&&!dead&&stepping&&!u.prone?.065*Math.max(0,Math.sin((u.gaitPhase??0)*Math.PI*2)):0;
 const scaleY=INFANTRY_SPRITE_SCALE*(heavy?HEAVY_INFANTRY_HEIGHT_SCALE:1)*(1-flinch-limp);
 const bodyKey=heavyKey||`${faction}/Body`;
 if(u.casualty&&(dead||u.state==='wounded')){
  if(INFANTRY_MASK_ANIMATIONS[bodyKey]?.fall)return casualtyPose(u,bodyKey,gameTime,scaleX,scaleY,dead);
 }
 if(!dead&&u.state!=='wounded'&&INFANTRY_MASK_ANIMATIONS[bodyKey]?.toss){
  const treating=u.action?.type==='heal'||u.action?.type==='rescue';
  const age=gameTime-(u.toss?.started??-Infinity);
  if(treating||age>=0&&age<THROW_POSE.duration&&!(u.reloadTime>0)&&!u.action){
   const walking=!treating&&u.moving;
   const pose=treating?(u.action.type==='rescue'?'rescue':'bandage'):walking?'tossMove':'toss';
   const amount=treating?clamp01(1-u.actionTime/(u.actionDuration||u.actionTime||1)):clamp01((age+1e-8)/THROW_POSE.duration);
   const look=treating?u.action.facing||aimFacing:u.toss.facing;
   const feet=walking?u.gaitFacing||look:look;
   const height=INFANTRY_SPRITE_SCALE*(heavy?HEAVY_INFANTRY_HEIGHT_SCALE:1);
   // The throw is timed, the feet remain bound to actual travel, including
   // a throw over the shoulder. Projectiles use both visible layers.
   const stride=walking?{anim:(u.running?'strideRun':'strideWalk')+(feet===look?'':'Turn'),progress:u.gaitPhase??0}:null;
   const layers=includeHands&&stride?[{silhouette:maskFrame(bodyKey,stride.anim,time,1,stride.progress),scaleX,scaleY:height}]:undefined;
   return {key:bodyKey,anim:pose,bodyAnim:pose,time,rate:1,progress:amount,layered:false,heavyKey,stride,layers,
     scaleX,scaleY:height,facing:look,footFacing:feet,
    silhouette:maskFrame(bodyKey,pose,time,1,amount)};
  }
 }
 if(u.prone&&!dead&&u.state!=='wounded'&&!u.mounted){
  const prone=proneFrame(u);
  return {key,anim:'prone',bodyAnim:'prone',time,rate,layered:true,heavyKey,scaleX,scaleY,facing:aimFacing,footFacing,prone,silhouette:prone.mask,
   layers:includeHands?animatedHands(u,faction,weapon,gameTime,mapDepth,aimFacing):undefined};
 }
 const silhouette=maskFrame(maskKey,anim,time,rate,progress);
 return {key,anim,bodyAnim,time,rate,progress,layered,heavyKey,scaleX,scaleY,facing,footFacing,silhouette,
  layers:includeHands&&layered?animatedHands(u,faction,weapon,gameTime,mapDepth,facing):undefined};
}

function aimPlaneHeight(actor){
 const vehicle=actor.referenceVehicle,model=vehicle?.referenceGroundModel;
 if(model&&(vehicle.kind==='tank'||model==='BMPT'||model==='Hyena')){
  const mount=referenceGroundRoot(vehicle,model,referenceGunSlot(actor.weapon,vehicle),actor.facing||1);
  return (actor.h??0)+mount.h;
 }
 if(actor.weapon==='AbramsRemote'&&actor.tankBoreFaction==='wp')return (actor.h??0)+actor.muzzleHeight;
 if(actor.tankBoreFaction!=null&&tankBoreSlot(actor.weapon)){
  return (actor.h??0)+tankBoreRoot(actor,actor.tankBoreFaction,actor.facing||1).h;
 }
 return 65;
}

/** Aim at an occupied body pixel on the weapon's ordinary flight plane. */
export function infantryFiringPoint(game,actor,target){
 if(target?.kind!=='human'||target.state==='wounded')return null;
 const pose=infantrySpritePose(target,game.time,target.supportRole==='heavy'?game.faction?.(target.team):undefined,game.depth,false);
 const mask=pose?.silhouette,plane=aimPlaneHeight(actor),base=target.h??0;
 if(!mask||!Number.isFinite(plane))return null;
 const centerRow=Math.floor((base-plane)/pose.scaleY);
 if(mask.rows[centerRow-mask.top]?.some((edge,i,spans)=>i%2===0&&edge<=0&&spans[i+1]>0))return null;

 // Prefer the nearest opaque row a few pixels inside the upper or lower edge.
 const inset=Math.min(4,Math.floor((mask.bottom-mask.top-1)/2));
 const row=Math.max(mask.top+inset,Math.min(mask.bottom-1-inset,centerRow));
 const spans=mask.rows[row-mask.top];
 if(!spans?.length)return null;
 let middle=0,width=-1;
 for(let i=0;i<spans.length;i+=2){
  if(spans[i]<=0&&spans[i+1]>0){middle=0;break;}
  const span=spans[i+1]-spans[i];
  if(span>width){middle=(spans[i+1]+spans[i])/2;width=span;}
 }
 const depth=game.depth,scale=groundPerspective(target.z,depth),height=base-(row+.5)*pose.scaleY;
 const {DEPTH_SCALE}=VEHICLE_AIM_RULES;
 const groundY=target.z*DEPTH_SCALE-height*scale;
 const nearScale=groundPerspective(0,depth),farScale=groundPerspective(depth,depth);
 let z=(groundY+plane*nearScale)/(DEPTH_SCALE-plane*(farScale-nearScale)/depth);
 if(z<0||z>depth)z=(groundY+plane*(z<0?nearScale:farScale))/DEPTH_SCALE;
 const x=target.x+middle*pose.scaleX*pose.facing*scale/groundPerspective(z,depth);
 return {target,id:target.id,x,z};
}
