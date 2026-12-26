import {monsterProfile} from './monster-horde.js';
import {MONSTER_BOSS_ART_BOUNDS,MONSTER_BOSS_MAX_HORIZONTAL_REACH,monsterBossSpritePose} from './monster-boss-art.js';
import {LEGACY_MONSTER_ANIMATION_FPS,LEGACY_MONSTER_MASKS,MONSTER_MASKS,MONSTER_VARIANT_MASKS} from './monster-silhouette-data.js';

const MONSTER_ATLAS_VARIANTS=['walker','runner','brute','titan'];
const MONSTER_ATLAS_ANIMATIONS={
 idle:[0,4,6],walk:[4,12,24],run:[16,12,30],melee:[28,10,24],
 wounded:[38,6,12],death:[44,12,24],victory:[56,8,18],
};
export const MONSTER_SPRITE_SCALE=1.94;
const LEGACY_MONSTER_SCALE=2.65;
// Conservative extents for a cheap rejection before posing any limbs.
// Generated from every atlas frame, with both directions included.
const extents=(masks,scale)=>({
 side:Math.max(...masks.map(m=>Math.max(-m.left,m.right)))*scale,
 top:Math.max(...masks.map(m=>-m.top))*scale,bottom:Math.max(...masks.map(m=>m.bottom))*scale
});
const variantBounds=extents(MONSTER_VARIANT_MASKS.map(i=>MONSTER_MASKS[i]),MONSTER_SPRITE_SCALE);
const originalBounds=extents(MONSTER_MASKS,LEGACY_MONSTER_SCALE);
export function monsterFrameBounds(u){
 if(u.monsterVariant==='overlord')return MONSTER_BOSS_ART_BOUNDS;
 return MONSTER_ATLAS_VARIANTS.includes(u.monsterVariant)?variantBounds:originalBounds;
}
const clamp01=value=>Math.max(0,Math.min(1,value));
const frameIndex=(anim,time,gait,progress,count,fps)=>{
 if(Number.isFinite(progress))return Math.min(count-1,Math.floor(clamp01(progress)*count));
 const elapsed=Math.floor(Math.max(0,time)*fps*gait);
 return anim==='death'?Math.min(count-1,elapsed):elapsed%count;
};

export function monsterSpriteFrame(variant,anim='idle',time=0,{gait=1,progress}={}){
 const row=MONSTER_ATLAS_VARIANTS.indexOf(variant);
 if(row<0)return null;
 const [start,count,fps]=Object.hasOwn(MONSTER_ATLAS_ANIMATIONS,anim)?MONSTER_ATLAS_ANIMATIONS[anim]:MONSTER_ATLAS_ANIMATIONS.idle;
 const index=frameIndex(anim,time,gait,progress,count,fps),slot=row*64+start+index;
 return {x:(slot%8)*160,y:Math.floor(slot/8)*120,w:160,h:120,px:52,py:106,slot,index};
}

/** Frame selection uses the same simulation clock as the visible monster. */
export function monsterSpritePose(unit,gameTime=0){
 if(unit?.kind!=='monster')return null;
 const profile=monsterProfile(unit);
 if(profile?.boss)return monsterBossSpritePose(unit,gameTime);
 const dead=unit.hp<=0||unit.state==='death';
 const state=dead?'death':unit.crouched&&!unit.moving?'crouch':unit.anim||unit.state||'idle';
 const anim=state==='mounted'?'idle':state;
 const gait=profile&&unit.moving?profile.gaitRate:1;
 const time=dead&&profile?unit.animTime??unit.deadTime??0:
  (unit.moving?gameTime:unit.animTime??gameTime)+(profile&&unit.moving?((unit.id??0)%11)*.031:0);
 const progress=unit.siegeCast&&!dead?Math.min(.35,.06+.9*clamp01((gameTime-unit.siegeCast.startedAt)/unit.siegeCast.duration)):
  anim==='reload'&&unit.reloadTime>0?1-unit.reloadTime/(unit.reloadDuration||unit.reloadTime):
  anim==='heal'&&unit.action?1-unit.actionTime/(unit.actionDuration||unit.actionTime):
  (anim==='melee'||anim==='grenade')&&unit.actionAnimDuration?
   clamp01((gameTime-unit.actionAnimStarted)/unit.actionAnimDuration):undefined;
 const frame=monsterSpriteFrame(unit.monsterVariant,anim,time,{gait,progress});
 const scale=frame?MONSTER_SPRITE_SCALE:LEGACY_MONSTER_SCALE;
 const sequence=LEGACY_MONSTER_MASKS[anim]??LEGACY_MONSTER_MASKS.idle;
 const index=frame?MONSTER_VARIANT_MASKS[frame.slot]:
  sequence[frameIndex(anim,time,gait,progress,sequence.length,LEGACY_MONSTER_ANIMATION_FPS[anim]||12)];
 return {anim,time,gait,progress,scaleX:scale,scaleY:scale*monsterStanceHeight(unit,gameTime),facing:unit.facing<0?-1:1,silhouette:MONSTER_MASKS[index]};
}

// The wind-up lowers both the rendered silhouette and the projectile mask.
export function monsterStanceHeight(u,time){
 if(!u.rushWindup||u.hp<=0)return 1;
 return 1-.27*clamp01((time-u.rushWindup.startedAt)/.38);
}

// Conservative sprite extent for clipping the muzzle against a close monster.
export const MONSTER_MAX_HORIZONTAL_REACH=Math.max(MONSTER_BOSS_MAX_HORIZONTAL_REACH,
 ...MONSTER_MASKS.map(mask=>Math.max(Math.abs(mask.left),Math.abs(mask.right))*LEGACY_MONSTER_SCALE));
