import test from 'node:test';
import assert from 'node:assert/strict';
import {drawWz10,drawWz10Rocket} from '../aircraft-art.js';
import {drawIndependentMissileSmoke,drawMissileBlast} from '../missile-art.js';
import {emitMissileSmoke,updateMissileSmoke,MISSILE_SMOKE_RULES,WZ10_HEAVY_MISSILE_SMOKE_RULES} from '../missile-smoke.js';
import {wz10CannonPose,wz10Muzzle} from '../wz10-support.js';

function rendererAt(time){
 const colors=[],rings=[],lines=[],images=[],rects=[],curves=[];
 let curveStart;
 const ctx=new Proxy({lineCap:'butt',fillRect(){colors.push(this.fillStyle);},drawImage(...args){images.push(args);},
  moveTo(x,y){curveStart={x,y,scale:1};},bezierCurveTo(a,b,c,d,x,y){
   curves.push({start:curveStart,end:{x,y,scale:1},color:this.strokeStyle,width:this.lineWidth,alpha:this.globalAlpha});
  }},
  {get:(target,key)=>target[key]??(()=>{})});
 return {game:{time},ctx,colors,rings,lines,images,rects,curves,snap:Math.round,project:(x,z,h=0)=>({x,y:z*.68-h,scale:1}),
  rect:(x,y,width,height,color)=>{colors.push(color);rects.push({x,y,width,height,color,alpha:ctx.globalAlpha});},poly(){},
  groundRing:(x,z,radius,color)=>rings.push({x,z,radius,color}),line:(start,end,color,width)=>lines.push({start,end,color,width,alpha:ctx.globalAlpha})};
}

test('the WZ10 chin cannon and its muzzle flash turn together about the same registered point',()=>{
 for(const direction of [1,-1]){
  const renderer=rendererAt(12),pose={x:1000,z:650,h:260,direction,visible:true,rotorPhase:.4};
  const shallow={...pose,cannonTarget:{x:pose.x+direction*860,z:pose.z-150},lastCannonShotAt:11.98};
  const steep={...shallow,cannonTarget:{x:pose.x+direction*460,z:pose.z+195}};
  const before=drawWz10(renderer,shallow),after=drawWz10(renderer,steep);
  assert.deepEqual(after.cannonPivot,before.cannonPivot);
  assert.ok(Math.abs(after.cannonAngle-before.cannonAngle)>.20);
  for(const [plane,art] of [[shallow,before],[steep,after]]){
   const {pivot,muzzle}=wz10CannonPose(plane),project=({x,z,h})=>renderer.project(x,z,h);
   assert.deepEqual(art.cannonPivot,project(pivot));
   assert.deepEqual(art.cannonTip,project(muzzle));
   assert.deepEqual(art.muzzle,wz10Muzzle(plane));
   assert.equal(Math.sign(art.cannonTip.x-art.cannonPivot.x),direction);
   assert.deepEqual(art.cannonFlash,{tip:art.cannonTip,angle:art.cannonAngle});
  }
  assert.equal(drawWz10(renderer,{...steep,lastCannonShotAt:11}).cannonFlash,null);
 }
});

test('the heavy exit missile has its own longer blue-white flame and rack flash',()=>{
 const renderer=rendererAt(23),plane={x:2200,z:650,h:260,direction:1,visible:true,rotorPhase:.4};
 const target={x:1700,z:650},launch={rack:'right',mountIndex:1,at:22.85,target};
 const art=drawWz10(renderer,{...plane,lastHeavyMissileLaunch:launch,lastRocketLaunch:launch});
 assert.equal(art.rocketFlash,null);
 assert.equal(art.heavyMissileFlash.rack,'right');
 assert.equal(art.heavyMissileFlash.mountIndex,1);
 const right=art.heavyMissileMounts[1];
 assert.deepEqual(art.heavyMissileFlash.tip,renderer.project(right.x,right.z,right.h));
 assert.equal(Math.sign(Math.cos(art.heavyMissileFlash.angle)),-1);
 assert.ok(renderer.colors.includes('#a4e5ff'));
 assert.equal(drawWz10(renderer,{...plane,lastHeavyMissileLaunch:{...launch,at:22.7}}).heavyMissileFlash,null);
 const flight={id:12,x:2100,z:650,h:238,prevX:2125,prevZ:650,prevH:243,targetX:target.x,targetZ:target.z,age:.11};
 const rocket=drawWz10Rocket(renderer,{...flight,kind:'rocket'});
 const missile=drawWz10Rocket(renderer,{...flight,kind:'heavyMissile'});
 assert.equal(missile.heavy,true);
 assert.ok(missile.flameLength>=106&&missile.flameLength>2*rocket.flameLength);
 assert.deepEqual(missile.screenTip,rocket.screenTip);
 assert.equal(missile.angle,rocket.angle);
 assert.ok(renderer.colors.includes('#8ae1fa'));
 const atLaunch=drawWz10Rocket(renderer,{...flight,kind:'heavyMissile',prevX:flight.x,prevH:flight.h,dx:1,dz:0,dh:.25});
 assert.ok(Math.abs(atLaunch.angle-Math.atan2(-.25,1))<1e-7);
 const turning=drawWz10Rocket(renderer,{...flight,kind:'heavyMissile',dx:-.8,dz:.6,dh:0});
 assert.ok(Math.abs(turning.angle-Math.atan2(.6*.68,-.8))<1e-7);
});

test('the side profile draws only its own two missiles and their slots clear on launch',t=>{
 const canvasClass=globalThis.OffscreenCanvas;
 t.after(()=>{if(canvasClass)globalThis.OffscreenCanvas=canvasClass;else delete globalThis.OffscreenCanvas;});
 globalThis.OffscreenCanvas=class{getContext(){return rendererAt(0).ctx;}};
 const image={naturalWidth:1959,naturalHeight:803};
 const plane={x:2200,z:650,h:260,direction:1,visible:true,rotorPhase:.4};
 const renderer=rendererAt(23);renderer.assets={pacificVehicleSources:{WZ10:image}};
 const cutouts=()=>renderer.images.filter(([input,x,y])=>input===image&&x===713&&(y===532||y===589));
 for(const direction of [-1,1])for(let fired=0;fired<=4;fired++){
  renderer.images.length=0;
  const craft={...plane,direction,heavyMissileSlotsFired:[0,1,2,3].slice(0,fired)};
  const drawing=drawWz10(renderer,craft),visible=direction>0?[1,3]:[0,2];
  const loaded=visible.filter(index=>index>=fired),mountCuts=cutouts();
  assert.ok(drawing.originalAsset&&drawing.sourceRotors);
  assert.equal(drawing.visibleMissiles,loaded.length);
  assert.deepEqual(drawing.mountedMissiles.map(slot=>slot.mountIndex),loaded);
  assert.equal(mountCuts.length,loaded.length);
  for(const [index,origin] of drawing.heavyMissileMounts.entries()){
   const counterpart=drawing.heavyMissileMounts[index^1];
   assert.equal(origin.x,counterpart.x);
   assert.equal(origin.h,counterpart.h);
   assert.equal(origin.z,visible.includes(index)?craft.z:craft.z-18);
  }
  for(const mount of drawing.mountedMissiles){
   const {x,z,h}=wz10Muzzle(craft,'heavyMissile',mount.mountIndex);
   assert.deepEqual(mount.tip,renderer.project(x,z,h));
  }
  if(!fired)continue;
  const index=fired-1,origin=wz10Muzzle(craft,'heavyMissile',index);
  const flight=drawWz10Rocket(renderer,{...origin,kind:'heavyMissile',mountIndex:index,
   prevX:origin.x-direction,prevZ:origin.z,prevH:origin.h,targetX:origin.x+direction*500,targetZ:origin.z});
  assert.ok(flight.sourceBody);
  assert.equal(flight.mountIndex,index);
  assert.deepEqual(flight.screenTip,renderer.project(origin.x,origin.z,origin.h));
  assert.equal(cutouts().length,mountCuts.length+1);
  assert.equal(cutouts().at(-1)[2],index<2?532:589);
 }
});

test('WZ10 homing smoke draws the Bradley plume along curved samples and fades after impact',()=>{
 const {STEP_SECONDS,LIFE_SECONDS}=WZ10_HEAVY_MISSILE_SMOKE_RULES;
 const game={state:{paused:false}},projectile={id:22,team:0,weapon:'WZ10_HeavyMissile',age:.38};
 const count=emitMissileSmoke(game,projectile,(_missile,t)=>({x:1000+1400*t,z:500+2200*t*t,h:200*(1-t)}),0,.38,.38,0,STEP_SECONDS);
 assert.equal(count,11);
 const start=game.missileSmoke[0],end=game.missileSmoke.at(-1);
 assert.ok(game.missileSmoke.every(p=>p.kind==='wz10HeavyMissile'&&p.duration===LIFE_SECONDS&&p.size>=10&&p.size<=13&&
  p.baseAlpha>=MISSILE_SMOKE_RULES.BASE_ALPHA_MIN&&p.baseAlpha<=MISSILE_SMOKE_RULES.BASE_ALPHA_MAX));
 updateMissileSmoke(game,.38);
 const render=rendererAt(.38),trail=drawIndependentMissileSmoke(render,game.missileSmoke);
 assert.equal(trail.segments,count-1);
 const bradley=rendererAt(.38);
 drawIndependentMissileSmoke(bradley,game.missileSmoke.map((p,i)=>({...p,kind:'bradleyMissile',sampleAge:i*MISSILE_SMOKE_RULES.STEP_SECONDS})));
 assert.deepEqual(render.rects,bradley.rects);
 assert.deepEqual(render.curves,bradley.lines);
 assert.ok(end.originZ>start.originZ+300&&end.originH<start.originH);
 updateMissileSmoke(game,1.5);
 assert.equal(game.missileSmoke.length,count);
 assert.ok(game.missileSmoke.every(p=>p.life<LIFE_SECONDS&&p.life>0));
 updateMissileSmoke(game,LIFE_SECONDS);
 assert.equal(game.missileSmoke.length,0);
});

test('WZ10 heavy impacts add three pressure rings, white flash, hot fragments and lingering smoke',()=>{
 const e={weapon:'WZ10_HeavyMissile',projectileId:317,x:1300,z:800,radius:300,duration:1.72};
 const first=rendererAt(.13),early=drawMissileBlast(first,{...e,life:e.duration-.13});
 assert.equal(early.style,'wz10HeavyMissile');
 assert.equal(early.fireballs,11);
 assert.equal(early.debris,32);
 assert.equal(early.dustPuffs,16);
 assert.equal(first.rings.length,3);
 assert.equal(first.lines.length,32);
 assert.ok(first.colors.includes('#fffdeb'));
 const smoke=rendererAt(1.36),lingering=drawMissileBlast(smoke,{...e,life:e.duration-1.36});
 assert.equal(lingering.fireballs,0);
 assert.equal(lingering.smokePuffs,22);
 assert.ok(smoke.colors.includes('#585049'));
 assert.ok(!smoke.colors.includes('#fffdeb')&&smoke.rings.length===0&&smoke.lines.length===0);
 const regular=drawMissileBlast(rendererAt(.13),{...e,weapon:undefined,life:e.duration-.13});
 assert.equal(regular.style,undefined);
 assert.equal(regular.debris,24);
 assert.equal(drawMissileBlast(rendererAt(e.duration),{...e,life:0}).expired,true);
});
