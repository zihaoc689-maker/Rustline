import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {supportAccount} from '../tactical-support.js';
const assets=JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
function fixture(){
 const calls=[],styles=[],ctx=new Proxy({},{get:(_,key)=>(...args)=>{for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x),key);calls.push([key,...args]);},set:(_,key,value)=>{styles.push([key,value]);return true;}});
 const game={width:2600,depth:760,time:10,state:{time:10,winner:null,paused:false},units:[],effects:[]},canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,game,{...assets,atlas:{}});r.assets={...assets,atlas:{}};r.camera.x=1100;r.camera.z=380;return {r,game,calls,styles};
}
test('Bradley silhouette has six wheels and only a cannon muzzle',()=>{
 for(const direction of [1,-1])for(const z of [100,380,660]){
  const {r}=fixture(),v={id:42,x:1100,z,team:direction===1?0:1,direction,cannonAimX:1800,cannonAimZ:z+60};
  const result=r.armoredVehicle(v);assert.equal(result.roadWheels,6);
  const p=result.cannon;
  assert.ok(Math.abs(Math.hypot(p.worldMuzzle.x-v.x,p.worldMuzzle.z-z)-144)<1e-8);
  const projected=r.project(p.worldMuzzle);
  assert.ok(Math.hypot(projected.x-p.muzzle.x,projected.y-p.muzzle.y)<1e-8);
  assert.equal(p.facing,1);assert.equal(result.mg,null);assert.equal(result.visibleMachineGunTip,undefined);
 }
});
test('cannon recoil and machine-gun recoil use their own shot clocks',()=>{
 const {r}=fixture(),v={x:1000,z:380,direction:1,lastCannonShotAt:10,lastMGShotAt:0};
 assert.ok(r.vehicleGunPose(v).recoil>0);assert.equal(r.vehicleGunPose(v,'mg').recoil,0);
 v.lastCannonShotAt=0;v.lastMGShotAt=10;assert.equal(r.vehicleGunPose(v).recoil,0);assert.ok(r.vehicleGunPose(v,'mg').recoil>0);
});
test('track geometry stays still during the center stop and runs backward without flipping the hull',()=>{
 for(const direction of [1,-1]){
  const {r,calls}=fixture(),v={x:1300,z:380,direction,trackDistance:1480};r.clock=1;
  const stopped=r.armoredVehicle(v);r.clock=30;assert.equal(r.armoredVehicle(v).trackStep,stopped.trackStep);
  v.trackDistance=1490;const advancing=r.armoredVehicle(v);assert.equal(advancing.trackStep,(stopped.trackStep+7)%8);assert.equal(advancing.upperTrackStep,(stopped.upperTrackStep+1)%8);
  v.trackDistance=1470;const reversing=r.armoredVehicle(v);assert.equal(reversing.trackStep,(stopped.trackStep+1)%8);assert.equal(reversing.upperTrackStep,(stopped.upperTrackStep+7)%8);assert.equal(v.direction,direction);
  const scale=calls.find(c=>c[0]==='scale');assert.equal(Math.sign(scale[1]),direction);
 }
});
test('Bradley health is visible without granting player selection, and the bar follows real damage',()=>{
 const {r}=fixture(),v={id:42,x:1100,z:380,direction:1,team:0,hp:2200,maxHp:2200},rectangles=[];r.rect=(...args)=>rectangles.push(args);
 const full=r.armoredVehicle(v),fullBar=rectangles.at(-1);assert.equal(full.healthBar,true);assert.equal(full.healthFraction,1);assert.equal(r.boxes.length,0);
 v.hp=550;const damaged=r.armoredVehicle(v),lowBar=rectangles.at(-1);assert.equal(damaged.healthBar,true);assert.equal(damaged.damageState,'critical');assert.ok(Math.abs(lowBar[2]/fullBar[2]-.25)<1e-8);assert.equal(r.boxes.length,0);
 v.hp=0;v.destroyed=true;v.state='death';assert.equal(r.armoredVehicle(v).healthBar,false);assert.equal(r.boxes.length,0);
 const legacy={x:1100,z:380,direction:1};assert.equal(r.armoredVehicle(legacy).healthBar,false,'old render-only support stubs do not invent a health bar');
});
test('Bradley critical hulls leave smoke to the world renderer and wrecks retain their charred paint',()=>{
 const {r,styles}=fixture(),v={id:42,x:1100,z:380,direction:1,team:0,hp:2200,maxHp:2200,cannonAimX:1800,cannonAimZ:380};
 const sand='#d6bd8d',healthy=r.armoredVehicle(v);assert.ok(styles.some(([key,color])=>key==='fillStyle'&&color===sand));
 styles.length=0;v.hp=600;const critical=r.armoredVehicle(v);assert.equal(critical.damageState,'critical');assert.equal(critical.damageEffects.smokePuffs,0);
 styles.length=0;v.hp=0;v.destroyed=true;v.state='death';const wreck=r.armoredVehicle(v);assert.equal(wreck.damageState,'destroyed');assert.equal(wreck.roadWheels,6);assert.ok(!styles.some(([key,color])=>key==='fillStyle'&&color===sand),'wreck paint is charred rather than healthy sand');
 assert.deepEqual(wreck.cannon.worldMuzzle,healthy.cannon.worldMuzzle);assert.equal(wreck.mg,null);
});

test('damaged moving tanks and IFVs leave smoke at each emission point in all modes',()=>{
 for(const mode of ['Battle','ArmorConflict','Monster'])for(const kind of ['tank','armor']){
  const {r}=fixture();
  const game=new Game({mode,leftFaction:'US',rightFaction:'Russia',playerFaction:'US',playerTeam:0,seed:273});
  Object.assign(game,{units:[],covers:[],vehicles:[],supports:[],supplyStations:[],effects:[]});
  game.updateAI=()=>{};game.updateMode=()=>{};
  game.state.support.ai.nextThink.fill(Infinity);
  game.spawnUnit(1,{x:game.width-500,z:game.depth/2,...(mode==='Monster'?{kind:'monster'}:{})});
  const x=game.width/2,z=game.depth/2,goal={x,z};
  r.game=game;Object.assign(r.camera,{x,z});
  let vehicle;
  if(kind==='tank')vehicle=game.spawnUnit(0,{kind,...goal});
  else{
   game.state.support.points[supportAccount(game,0,game.config.playerFaction).slot]=160;
   assert.ok(game.requestSupport(0,'armor',goal).ok);
   vehicle=game.supports[0];Object.assign(vehicle,{...goal,deploymentComplete:true,phase:'roaming'});
  }
  assert.ok(game.control(vehicle));
  vehicle.hp=vehicle.maxHp*.25;
  const smoke=()=>game.effects.filter(e=>e.type==='armorDamageSmoke'&&e.sourceId===vehicle.id);
  game.step(1/60,{moveX:1});
  assert.equal(smoke().length,1);
  const [first]=smoke(),origin={x:first.x,z:first.z,h:first.h};
  game.step(1/60,{moveX:1});
  const start=r.effect(first),duration=first.duration;
  for(let i=0;i<82;i++)game.step(1/60,{moveX:1});
  const end=r.effect(first);
  assert.deepEqual({x:first.x,z:first.z,h:first.h},origin);
  assert.ok(end.x>start.x&&end.h>start.h&&end.alpha<start.alpha);
  assert.ok(smoke().length>=4&&smoke().at(-1).x-first.x>65);
  const life=first.life,atPause=smoke().length;
  game.state.paused=true;game.step(1,{moveX:1});
  assert.equal(first.life,life);assert.equal(smoke().length,atPause);
  game.state.paused=false;game.finish(0);
  game.step(.4,{});
  assert.equal(first.life,life-.4);
  assert.equal(smoke().length,atPause);
  game.step(duration,{});
  assert.equal(smoke().length,0);
 }
});
test('IFV repair shows a station badge and welding while its life is actively restored',()=>{
 const {r,game}=fixture(),v={id:42,kind:'armor',supportFaction:'us',x:1100,z:380,team:0,direction:1,hp:1000,maxHp:3240,repairing:true};
 const repaired=r.armoredVehicle(v);
 assert.ok(repaired.repairSparks>0);
 assert.ok(repaired.passiveFeedback.badges.includes('repair'));
 v.repairing=false;
 const stopped=r.armoredVehicle(v);
 assert.equal(stopped.repairSparks,0);
 assert.ok(!stopped.passiveFeedback.badges.includes('repair'));
 v.repairing=true;
 game.state.winner=0;
 assert.equal(r.armoredVehicle(v).repairSparks,0);
});
test('shake is bounded, ends while paused or expired, and never changes world camera position',()=>{
 const {r,game}=fixture(),before={...r.camera};game.effects=Array.from({length:8},(_,i)=>({type:'cameraShake',x:1100,z:380,life:.22,duration:.22,strength:6,startedAt:10,sourceId:i}));
 for(let i=0;i<14;i++){game.time=10+i/100;const s=r.updateShake();assert.ok(Math.hypot(s.x,s.y)<=8.000001);}
 assert.deepEqual(r.camera,before);game.state.paused=true;assert.deepEqual(r.updateShake(),{x:0,y:0});game.state.paused=false;game.time=10.23;assert.deepEqual(r.updateShake(),{x:0,y:0});
});
test('shaken ground and torso projection invert exactly at each depth',()=>{
 const {r,game}=fixture();game.effects=[{type:'cameraShake',x:1100,z:380,life:.22,duration:.22,strength:6,startedAt:10,sourceId:2}];r.updateShake();assert.ok(Math.hypot(r.shakeOffset.x,r.shakeOffset.y)>0);
 for(const z of [0,100,380,660,760]){
  let p=r.project(1400,z),world=r.screenToWorld(p.x,p.y);assert.ok(Math.abs(world.x-1400)<1e-8&&Math.abs(world.z-z)<1e-8);
  p=r.project(1400,z,65);world=r.aimWorldAt(p.x,p.y);assert.ok(Math.abs(world.x-1400)<1e-8&&Math.abs(world.z-z)<1e-8);
 }
});
test('the same shake follows camera movement and zoom without changing simulation time',()=>{
 for(const [mode,width,depth]of [['Battle',4680,1920],['Monster',9600,4200]]){
  const {r,game}=fixture(),source={x:1400,z:depth/2};
  Object.assign(game,{width,depth,config:{mode},player:{...source}});
  game.effects=[{type:'cameraShake',...source,life:.22,duration:.22,strength:6,startedAt:game.time,sourceId:17}];
  r.environment=()=>{};r.assets=null;
  const view=(x,z,zoom)=>{
   Object.assign(r.camera,{x,z,zoom,follow:false,followPlayer:false});r.draw(.016);
   assert.equal(game.time,10);assert.equal(r.camera.x,x);assert.equal(r.camera.z,z);
   const projected=r.project(source),point=r.screenToWorld(projected.x,projected.y);
   assert.ok(Math.hypot(point.x-source.x,point.z-source.z)<1e-7);
   return Math.hypot(r.shakeOffset.x,r.shakeOffset.y);
  };
  const center=view(source.x,source.z,1),zoomedIn=view(source.x,source.z,1.4),zoomedOut=view(source.x,source.z,.75);
  assert.ok(zoomedIn>center&&center>zoomedOut&&zoomedOut>0);
  assert.ok(view(source.x+500,source.z,1)<center);
  assert.ok(view(source.x,source.z+330,1)<center);
  assert.equal(view(source.x+2100,source.z,1),0,'an out-of-view impact does not shake the detached camera');
  delete game.player;
  assert.equal(view(source.x,source.z,1),center,'spectators use the same camera projection');
  game.state.paused=true;
  assert.equal(view(source.x,source.z,1),0);
 }
});
test('global nuclear shake survives a distant view and fades at wider zoom',()=>{
 const {r,game}=fixture(),source={x:1100,z:380};
 game.effects=[{type:'cameraShake',...source,life:.85,duration:1.1,strength:24,maxPixels:14,global:true,allowAfterVictory:true,sourceId:55}];
 game.state.winner=0;
 const length=()=>{const offset=r.updateShake();return Math.hypot(offset.x,offset.y);};
 const centered=length();r.camera.x+=5000;r.camera.z+=5000;
 assert.equal(length(),centered);
 r.camera.zoom=.4;const wide=length();assert.ok(wide>0&&wide<centered);
 game.effects[0].life=0;assert.equal(length(),0);
});
test('new shell, HMG, muzzle and blast effects render finite local pixel geometry',()=>{
 const {r,calls}=fixture();for(const visual of ['cannon','hmg',undefined])r.bullet({visual,blastRadius:visual==='cannon'?125:0,x:1300,z:380,h:65,dx:1,dz:0,distance:200,speed:1700,team:0});
 for(const type of ['cannonMuzzle','hmgMuzzle','cannonExplosion'])r.effect({type,x:1300,z:380,h:type==='cannonExplosion'?0:74,dx:1,dz:.2,life:type==='cannonExplosion'?.3:.05,duration:.55,radius:125});
 const before=calls.length;r.effect({type:'cameraShake',x:1300,z:380,life:.2});assert.equal(calls.length,before);assert.ok(calls.filter(c=>c[0]==='fillRect').length>30);
});

test('the ZBL mother shell draws a wider hot body before and at the split',()=>{
 const {r}=fixture(),lines=[],rectangles=[];
 r.line=(a,b,color,width)=>lines.push({a,b,color,width});
 r.rect=(x,y,w,h,color)=>rectangles.push({x,y,w,h,color});
 const shell={weapon:'ZBLCanister',x:1300,z:380,h:65,startH:65,targetH:65,dx:1,dz:0,distance:200,team:0,canisterShell:{}};
 const head=r.project(shell);
 r.bullet(shell);
 assert.ok(lines.some(line=>line.width===16&&line.b.x===head.x&&line.b.y===head.y));
 assert.ok(lines.some(line=>line.width===8));
 assert.ok(rectangles.some(({w,h})=>w===13&&h===8));
 lines.length=0;
 r.trace({weapon:'ZBLCanister',projectile:shell,life:.045});
 assert.ok(lines.some(line=>line.width===8&&line.b.x===head.x&&line.b.y===head.y));
});

test('ZBL dragon impact fans bright wall and cover sparks back from the collision',()=>{
 const {r}=fixture(),heads=[];
 r.line=(from,at,color,width)=>heads.push({from,at,color,width});
 const e={type:'zblDragonImpact',projectileId:23,x:1300,z:380,h:65,dx:1,dz:0,life:.32,duration:.48};
 for(const [surface,sparks] of [['unit',18],['cover',24],['wall',28]]){
  heads.length=0;
  const stats=r.effect({...e,surface});
  assert.equal(stats.sparks,sparks);
  assert.equal(heads.length,sparks*2);
  const hot=heads.filter(({color})=>color==='#fff3bf');
  assert.ok(hot.length>0);
  if(surface!=='unit')assert.ok(heads.every(({from,at})=>at.x<from.x));
 }
 heads.length=0;
 assert.equal(r.effect({...e,surface:'wall',life:0}),null);
 assert.deepEqual(heads,[]);
});
