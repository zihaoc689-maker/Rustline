import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Renderer} from '../renderer.js';
import {WEAPONS} from '../arsenal.js';
import {TANK_CANNON_SPREAD_RULES,WEAPON_SPREAD_PROFILES,maximumShotSpread} from '../ballistics.js';
import {Game} from '../engine.js';
import {updateTank} from '../tank-support.js';
const assets=JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url)));
function scene(){
 const calls=[],ctx=new Proxy({},{get:(_,key)=>typeof key==='string'?(...args)=>calls.push([key,...args]):undefined,set:()=>true});
 const u={id:1,x:1000,z:380,h:0,facing:1,kind:'human',faction:'Normal',weapon:'AK',aimX:1500,aimZ:380};
 const game={width:2600,depth:760,player:u,units:[u]},canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const r=new Renderer(canvas,game,{...assets,atlas:{}});r.assets={...assets,atlas:{}};return {r,u,calls};
}
test('walking through the old rounded scale threshold never halves a character',()=>{
 const {r}=scene();let last;
 for(let z=0;z<=760;z++){
  const b=r.sprite('Normal/Body','idle',0,1000,z,0,2.1);
  assert.ok(b);if(last)assert.ok(Math.abs(b.w-last)<.06,`size jumped at depth ${z}: ${last}->${b.w}`);last=b.w;
 }
});
test('expanded-field edges keep the player and aim visible in short windows at high zoom',()=>{
 for(const height of [480,800])for(const zoom of [.55,1,2.15])for(const z of [18,1122]){
  const {r,u}=scene();r.game.depth=1140;r.canvas.clientHeight=height;r.resize();r.camera.zoom=zoom;u.z=z;u.hp=u.maxHp=400;u.team=0;r.camera.z=z;r.draw(.016);
  const feet=r.project(u.x,u.z),head=r.project(u.x,u.z,110),aim=r.project(u.x,u.z,65);
  assert.ok(feet.y>=0&&feet.y<=height-12,`${height}/${zoom}/${z} feet ${feet.y}`);
  assert.ok(head.y>=0&&head.y<height,`${height}/${zoom}/${z} head ${head.y}`);
  assert.ok(aim.y>=0&&aim.y<height,`${height}/${zoom}/${z} aim ${aim.y}`);
  const inverted=r.aimWorldAt(aim.x,aim.y);assert.ok(Math.abs(inverted.z-z)<.0001);
 }
});
test('the ground layer reuses a stationary view and redraws when the view or pits change',t=>{
 const {r,calls}=scene();
 const original=globalThis.OffscreenCanvas;
 globalThis.OffscreenCanvas=class{getContext(){return {setTransform(){}};}};
 t.after(()=>{if(original===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=original;});
 r.game.map={layout:{}};
 r.game.covers=[];
 let redraws=0;
 r.environment=()=>redraws++;
 for(let i=0;i<3;i++)r.drawEnvironmentLayer();
 assert.equal(redraws,2);
 assert.equal(calls.filter(([op])=>op==='drawImage').length,2);
 r.game.covers.push({terrainSolid:true,battlefieldKind:'railPit'});
 r.drawEnvironmentLayer();
 assert.equal(redraws,3);
 r.camera.x+=7;
 r.drawEnvironmentLayer();
 assert.equal(redraws,4);
 r.shakeOffset.x=1;
 r.drawEnvironmentLayer();
 assert.equal(redraws,5);
});
test('zoom produces continuous human size rather than switching between integer multiples',()=>{
 const {r}=scene();let last;
 for(let scale=.4;scale<1.5;scale+=.001){r.scale=scale;const b=r.sprite('Normal/Body','idle',0,1000,380,0,2.1);if(last)assert.ok(Math.abs(b.w-last)<.2);last=b.w;}
});
test('mouse projection is inverted at torso height with no target and at all depth rows',()=>{
 const {r}=scene();r.boxes=[];
 for(const z of [-100,0,80,380,680,760,850]){
  const p=r.project(1400,z,65),aim=r.aimWorldAt(p.x,p.y);
  assert.ok(Math.abs(aim.x-1400)<.0001);assert.ok(Math.abs(aim.z-z)<.0001,`${z}: ${aim.z}`);
 }
});
test('the separately drawn barrel points at the actual pointer on either side',()=>{
 const {r,u}=scene();
 for(const facing of [1,-1])for(const offset of [-130,0,130]){
  u.facing=facing;const pivot=r.project(u.x,u.z,48.3);r.pointer={x:pivot.x+facing*320,y:pivot.y+offset};
  const {muzzle,p}=r.aimPose(u),dx=r.pointer.x-p.x,dy=r.pointer.y-p.y,mx=muzzle.x-p.x,my=muzzle.y-p.y;
  assert.ok(Math.abs(dx*my-dy*mx)<.0001);assert.ok(dx*mx+dy*my>0);
 }
});
test('every armed faction has all body and independent weapon layers',()=>{
 for(const faction of ['Normal','Hanza','Stalker','Fascist','Communist']){
  for(const anim of ['idle','walk','run','crouch','fire','reload'])assert.ok(assets.animations[`${faction}/Body`][anim].length);
  for(const weapon of ['Uboyneg','DoubleBarrel','AK','Abakan','VAL','Toz','Varlet','M7','M240','RiotSMG','USAS12','PK']){
   for(const anim of ['idle','fire','reload'])for(const key of assets.animations[`${faction}/Arms/${weapon}`][anim]){
    assert.equal(assets.frames[key].px,30);assert.equal(assets.frames[key].py,35);
   }
  }
 }
});
test('muzzle flash uses its drawn center and stays on the rotated barrel',()=>{
 const {r,u,calls}=scene();r.pointer={x:1100,y:600};
 r.effect({type:'muzzle',unitId:u.id,x:u.x,z:u.z,h:78,life:.08});
 const call=calls.find(c=>c[0]==='drawImage'),muzzle=r.aimPose(u).muzzle;
 const size=call[8]/64;
 assert.ok(Math.abs(call[6]+32*size-muzzle.x)<=r.pixelStep);
 assert.ok(Math.abs(call[7]+32*size-muzzle.y)<=r.pixelStep);
});
test('a soldier keeps a visible walking gait while the separate arms reload',()=>{
 const {r,u}=scene();Object.assign(u,{anim:'reload',animTime:1,reloadTime:1.3,reloadDuration:2.6,moving:true,running:true,hp:100,maxHp:100,team:0});
 const poses=[],original=r.sprite.bind(r);r.sprite=(...args)=>{poses.push(args);return original(...args);};
 r.unit(u);assert.equal(poses[0][0],'Normal/Body');assert.equal(poses[0][1],'run');
 const frame=r.frame('Normal/Arms/AK','reload',99,1,.5);assert.ok(frame);
});
test('flying bullets and local impact tails never redraw a line from the shooter across the field',()=>{
 const {r}=scene(),lines=[];r.line=(a,b)=>lines.push({a,b});
 r.bullet({x:1500,z:380,h:60,prevH:60,dx:1,dz:0,speed:1950,distance:300,team:0});
 assert.ok(lines.length>=3);assert.ok(lines.every(({a,b})=>Math.hypot(a.x-b.x,a.y-b.y)<60));
 lines.length=0;r.trace({unitId:1,local:true,x0:1480,z0:380,h0:60,x1:1500,z1:380,h1:60,life:.04,team:0});
 assert.equal(lines[0].a.x,r.project(1480,380,60).x);assert.ok(Math.abs(lines[0].b.x-lines[0].a.x)<30);
});
test('team fire draws bright corner marks that track the target with the edges left open',()=>{
 const {r}=scene(),lines=[];
 const target={id:2,hp:5000,team:1},bounds={x:280,y:160,w:240,h:100};
 r.game.units=[{id:1,hp:5000,team:0,t90TeamFireMark:{targetId:target.id,until:4}}];
 r.line=(a,b)=>lines.push({a,b});
 r.game.time=.25/2.3;
 const bright=r.teamFireOutline(target,bounds);
 assert.ok(bright.opacity>.95);
 for(const x of [bright.left,bright.right])for(const y of [bright.top,bright.bottom]){
  const arms=lines.filter(({a})=>a.x===x&&a.y===y);
  assert.ok(arms.some(({b})=>b.y===y&&b.x!==x));
  assert.ok(arms.some(({b})=>b.x===x&&b.y!==y));
 }
 const midX=(bright.left+bright.right)/2,midY=(bright.top+bright.bottom)/2;
 for(const {a,b} of lines){
  if(a.y===b.y)assert.ok((a.x-midX)*(b.x-midX)>0,'horizontal edge has a clear center');
  else assert.ok((a.y-midY)*(b.y-midY)>0,'vertical edge has a clear center');
 }
 r.game.time=.75/2.3;
 const moving=r.teamFireOutline(target,{...bounds,x:bounds.x+30});
 assert.equal(moving.left,bright.left+30);
 assert.ok(moving.opacity>.65&&moving.opacity<bright.opacity);
 lines.length=0;r.game.time=4;
 assert.equal(r.teamFireOutline(target,bounds),null);
 assert.equal(lines.length,0);
});
test('active Abrams escort shows the 350-unit ground range in team colors beneath the units',()=>{
 const {r}=scene(),drawn=[];
 const tank={id:2,kind:'tank',supportFaction:'us',team:0,x:1100,z:380,maxHp:5000,hp:3001,state:'idle'};
 const opposing={...tank,id:3,team:1,x:1800};
 const leopard={...tank,id:4,supportFaction:'eu'};
 r.game.units=[tank,opposing,leopard];
 r.camera.follow=false;
 r.unit=unit=>drawn.push({unit});
 r.poly=(points,fill,edge)=>{
  if(edge==='#74cee0b5'||edge==='#e9a16ab5')drawn.push({points,edge,fill});
 };
 const draw=()=>{drawn.length=0;r.draw(.016);return drawn.filter(item=>item.points);};
 const checkBoundary=(points,{x,z})=>{
  for(const [dx,dz] of [[350,0],[-350,0],[0,350],[0,-350]]){
   const expected=r.project(x+dx,z+dz);
   assert.ok(points.some(point=>Math.hypot(point.x-expected.x,point.y-expected.y)<1e-7));
  }
 };
 const first=draw();
 assert.deepEqual(first.map(({edge,fill})=>[edge,fill]),[['#74cee0b5','#74cee010'],['#e9a16ab5','#e9a16a10']]);
 assert.ok(drawn.slice(0,2).every(item=>item.points));
 checkBoundary(first[0].points,tank);
 checkBoundary(first[1].points,opposing);
 tank.x+=100;r.camera.zoom=1.8;
 checkBoundary(draw()[0].points,tank);
 tank.hp=3000;
 opposing.destroyed=true;
 assert.deepEqual(draw(),[],'a tank at the health threshold or destroyed has no escort ring');
 tank.hp=3001;
 r.game.usesLegacyFactions=true;
 assert.deepEqual(draw(),[]);
});
test('the enlarged PK barrel moves its muzzle beyond the ordinary machine gun without scaling the body',()=>{
 const {r,u}=scene();r.pointer={x:1500,y:r.project(u.x,u.z,48.3).y};u.weapon='M240';const ordinary=r.aimPose(u);u.weapon='PK';const pk=r.aimPose(u);
 assert.ok(pk.muzzle.x-pk.p.x>(ordinary.muzzle.x-ordinary.p.x)*1.5);assert.equal(pk.s,ordinary.s);
});

test('aim indicators track standing, crouched, shotgun and mounted weapon dispersion',()=>{
 const {r,u}=scene();Object.assign(u,{team:0,hp:400,player:true});
 r.pointer=r.project(u.x+520,u.z+80,65);
 const standing=r.aimIndicator();u.crouched=true;const crouched=r.aimIndicator();
 assert.equal(standing.spread,WEAPONS.AK.spread*.55);
 assert.equal(crouched.spread,standing.spread*.58);assert.ok(crouched.gap<standing.gap);
 u.crouched=false;u.weapon='DoubleBarrel';const shotgun=r.aimIndicator();
 assert.equal(shotgun.spread,WEAPONS.DoubleBarrel.spread*.55*2.12);assert.ok(shotgun.gap>standing.gap);
 u.mounted={ammo:200};const mounted=r.aimIndicator();
 assert.equal(mounted.weapon,'PK');assert.equal(mounted.spread,WEAPONS.PK.spread*.55);
 u.mounted=null;u.weapon='Blade';const melee=r.aimIndicator();
 assert.equal(melee.spread,0);assert.deepEqual(melee.lines,[]);
});

test('the aim indicator widens with shot spread and settles at the original gap',()=>{
 const {r}=scene(),g=new Game({mode:'Battle',map:1,playerTeam:0,weapon:'M240',seed:1392});
 const u=g.player,aim={x:1500,z:400};Object.assign(u,{x:1000,z:390,cooldown:0});
 g.units=[u];g.covers=[];g.random=()=>.5;r.game=g;r.pointer=r.project(aim.x,aim.z,65);
 const initial=r.aimIndicator();
 for(let i=0;i<20;i++){assert.ok(g.fire(u,aim));g.state.time+=u.cooldown;u.cooldown=0;}
 const burst=r.aimIndicator();assert.equal(burst.spread,initial.spread*WEAPON_SPREAD_PROFILES.M240.maxMultiplier);assert.ok(burst.gap>initial.gap);
 g.state.time+=.5;assert.ok(r.aimIndicator().gap<burst.gap&&r.aimIndicator().gap>initial.gap);
 g.state.time+=.5;assert.equal(r.aimIndicator().gap,initial.gap);
});

test('a player range ray starts at the drawn muzzle and has the full world range',()=>{
 const {r,u}=scene();Object.assign(u,{team:0,hp:400,player:true});
 for(const zoom of [.4,1,2.15])for(const offset of [-260,0,260]){
  r.camera.zoom=zoom;r.resize();r.pointer=r.project(u.x+320,u.z+offset,65);
  const [{from,to,range,weapon}]=r.aimIndicator().lines;
  const muzzle=r.aimPose(u).muzzle,projected=r.project(from);
  assert.equal(weapon,'AK');assert.equal(range,WEAPONS.AK.range);
  assert.ok(Math.hypot(projected.x-muzzle.x,projected.y-muzzle.y)<1e-8);
  assert.ok(Math.abs(Math.hypot(to.x-from.x,to.z-from.z)-range)<1e-8);
 }
 r.supportTarget={kind:'missile'};assert.equal(r.aimIndicator(),null);
 r.supportTarget=null;u.state='wounded';assert.equal(r.aimIndicator(),null);
});

test('the rifle guide follows the shot axis while the reticle and shot input use the unassisted pointer',()=>{
 const {r}=scene(),g=new Game({mode:'Battle',map:1,playerTeam:0,weapon:'AK',seed:139});
 const u=g.player;
 Object.assign(u,{x:1000,z:380,cooldown:0,crouched:true});
 g.units=[u];g.covers=[];g.random=()=>.5;r.game=g;
 const enemy={id:1381,x:u.x+100,z:u.z,hp:400,team:1,state:'idle'},p=r.project(enemy.x,enemy.z,65);
 r.pointer={x:p.x,y:p.y-20};r.boxes=[{x:p.x-10,y:p.y-25,w:20,h:35,unit:enemy}];
 const pointer={...r.pointer},aim=r.aimWorldAt(pointer.x,pointer.y),indicator=r.aimIndicator(),[line]=indicator.lines;
 assert.deepEqual(aim,r.screenToWorld(pointer.x,pointer.y,65));
 assert.notEqual(aim.z,enemy.z);
 assert.equal(indicator.target,enemy);assert.equal(g.fire(u,aim),true);
 const bullet=g.bullets.at(-1),dx=(line.to.x-line.from.x)/line.range,dz=(line.to.z-line.from.z)/line.range;
 assert.ok(Math.hypot(dx-bullet.dx,dz-bullet.dz)<1e-8);
 const muzzle=r.aimPose(u).muzzle,origin=r.project(line.from);
 assert.ok(Math.hypot(muzzle.x-origin.x,muzzle.y-origin.y)<1e-8);
 const renderedGuide=[];
 r.line=(a,b,color)=>{if(color==='#f3a4a64e')renderedGuide.push([a,b]);};
 r.cursor();
 assert.equal(renderedGuide.length,4);
 assert.deepEqual({x:indicator.x,y:indicator.y},pointer);
});

test('the two player tank range rays mirror immediately and follow the current barrel elevations',()=>{
 const {r}=scene(),g=new Game({mode:'Battle',map:1,playerTeam:0,seed:138});
 const tank=g.spawnUnit(0,{kind:'tank',x:1200,z:390});g.control(tank);r.game=g;
 const aim={x:tank.x-530,z:tank.z-80};r.pointer=r.project(aim.x,aim.z,65);
 updateTank(g,tank,1/60,{aim});
 const indicator=r.aimIndicator();
 assert.deepEqual({x:indicator.x,y:indicator.y},{x:r.pointer.x,y:r.pointer.y});
 assert.equal(indicator.lines.length,2);
 for(const [i,slot] of ['cannon','coax'].entries()){
  const pose=r.abramsGunPose(tank,slot),{weapon,from,to,range}=indicator.lines[i];
  assert.ok(pose.slewing);assert.equal(range,WEAPONS[weapon].range);assert.deepEqual(from,pose.worldMuzzle);
  assert.ok(Math.abs(to.x-from.x-pose.dx*range)<1e-8);
  assert.ok(Math.abs(to.z-from.z-pose.dz*range)<1e-8);
  assert.equal(pose.facing,-1);assert.ok(pose.dx<0,'the range ray mirrors before elevation finishes moving');
 }
});

function tankSightScene(faction){
 const {r}=scene(),g=new Game({mode:'Battle',map:1,leftFaction:faction,rightFaction:'Russia',playerTeam:0,seed:200});
 const tank=g.spawnUnit(0,{kind:'tank',x:1200,z:390});
 tank.hp=tank.maxHp*.5;
 Object.assign(g,{covers:[],units:[tank],random:()=>.95});
 g.control(tank);r.game=g;
 const aim={x:tank.x+360,z:tank.z};
 r.pointer=r.project(aim.x,aim.z,65);
 const indicated=()=>{
  const sight=r.aimIndicator();
  assert.equal(sight.spread,maximumShotSpread(tank.cannon,WEAPONS.AbramsCannon,g.time),faction);
  assert.equal(sight.lines.length,2,faction);
  return sight;
 };
 const step=(seconds,moving,fire=false)=>{
  g.state.time+=seconds;
  updateTank(g,tank,seconds,{aim,moveX:moving?-1:0,fire});
  return indicated();
 };
 const cold=step(1/60,true);
 return {g,tank,aim,indicated,step,cold};
}

test('each moving tank reticle opens wider and tracks 3.5 seconds of cannon recovery',()=>{
 assert.equal(TANK_CANNON_SPREAD_RULES.BASE_MULTIPLIER,1.62);
 assert.equal(TANK_CANNON_SPREAD_RULES.RECOVERY_SECONDS,3.5);
 for(const faction of ['US','Russia','Europe']){
  const {g,tank,aim,indicated,step,cold}=tankSightScene(faction);
  assert.ok(g.fire(tank.coax,aim),faction);
  assert.equal(indicated().gap,cold.gap,faction);
  const opened=step(1/60,true,true);
  assert.equal(tank.cannonShots,1,faction);
  const shell=g.bullets.find(bullet=>bullet.weapon==='AbramsCannon');
  assert.ok(Math.abs(Math.atan2(shell.dz,shell.dx)-cold.spread*.9)<1e-8,faction);
  assert.ok(Math.abs(opened.spread/cold.spread-5)<1e-8,faction);
  assert.ok(opened.gap>cold.gap+20,faction);
  assert.deepEqual([opened.x,opened.y],[cold.x,cold.y],faction);
  const recovering=step(2.4,true);
  assert.ok(recovering.gap<opened.gap&&recovering.gap>cold.gap+4,faction);
  assert.ok(step(1,true).gap>cold.gap,faction);
  assert.ok(Math.abs(step(.1,true).gap-cold.gap)<1e-8,faction);
 }
});

test('a Leopard 2 stabilizes the sight faster while parked and keeps that progress after starting',()=>{
 const leopard=tankSightScene('Europe');
 const rollingLeopard=tankSightScene('Europe');
 const abrams=tankSightScene('US');
 for(const sample of [leopard,rollingLeopard,abrams]){
  sample.step(1/60,true,true);
  sample.step(.25,true);
 }
 const parked=leopard.step(.75,false);
 assert.ok(parked.gap+2<rollingLeopard.step(.75,true).gap);
 assert.ok(parked.gap+2<abrams.step(.75,false).gap);

 leopard.g.state.paused=true;
 leopard.g.step(.5,{aim:leopard.aim});
 assert.equal(leopard.indicated().gap,parked.gap);
 leopard.g.state.paused=false;
 const resumed=leopard.step(1/60,true);
 assert.ok(resumed.gap<parked.gap&&parked.gap-resumed.gap<1);
 assert.ok(resumed.gap+2<rollingLeopard.step(1/60,true).gap);
 leopard.step(.25-1/60,true);
 rollingLeopard.step(.25-1/60,true);
 abrams.step(.25,false);
 const settlingTime=1.17,stoppedAgain=leopard.step(settlingTime,false);
 assert.ok(stoppedAgain.gap<leopard.cold.gap+1);
 assert.ok(stoppedAgain.gap+4<rollingLeopard.step(settlingTime,true).gap);
 assert.ok(stoppedAgain.gap+4<abrams.step(settlingTime,false).gap);
});

test('the outlined reticle changes shape by weapon and uses the aim indicator center',()=>{
 const {r,u}=scene();Object.assign(u,{team:0,hp:400,player:true});
 r.pointer={x:720,y:390};
 const shapes=new Set(),aimIndicator=r.aimIndicator.bind(r);
 const examples={
  AK:'rifle',Abakan:'rifle',VAL:'rifle',Uboyneg:'marksman',M7:'marksman',Varlet:'smg',RiotSMG:'smg',
  DoubleBarrel:'shotgun',Toz:'shotgun',USAS12:'shotgun',M240:'machineGun',Gatling:'machineGun',
  PK:'emplacement',AbramsCannon:'cannon',Blade:'melee',
 };
 const strokes=[];
 r.line=(a,b,color,width)=>strokes.push({a,b,color,width});
 r.rect=()=>{};
 for(const [weapon,style] of Object.entries(examples)){
  const tank=weapon==='AbramsCannon';
  Object.assign(u,{weapon,kind:tank?'tank':'human',mounted:weapon==='PK'?{ammo:200}:null});
  if(tank)r.abramsGunPose=()=>({worldMuzzle:{x:1000,z:380,h:65},dx:1,dz:0});
  const sight=aimIndicator();
  assert.equal(sight.reticleStyle,style,weapon);
  // Hold the gap fixed so only the painted geometry can differentiate the weapons.
  r.aimIndicator=()=>({...sight,gap:23,lines:[]});
  strokes.length=0;r.cursor();
  const colored=strokes.filter(stroke=>stroke.color===sight.reticleColor);
  const outlines=strokes.filter(stroke=>stroke.color!==sight.reticleColor);
  assert.ok(colored.length>=5&&colored.every(stroke=>stroke.width>=2.5),weapon);
  assert.equal(outlines.length,colored.length,weapon);
  for(const [i,stroke] of colored.entries()){
   assert.deepEqual([outlines[i].a,outlines[i].b],[stroke.a,stroke.b],weapon);
   assert.ok(outlines[i].width>=stroke.width+2,weapon);
  }
  const geometry=JSON.stringify(colored.map(({a,b})=>[a,b]));
  assert.ok(!shapes.has(geometry),weapon);
  shapes.add(geometry);
  const points=colored.flatMap(({a,b})=>[a,b]);
  assert.ok(Math.abs((Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2-sight.x)<1e-8,weapon);
  assert.ok(Math.abs((Math.min(...points.map(p=>p.y))+Math.max(...points.map(p=>p.y)))/2-sight.y)<1e-8,weapon);
  if(!sight.lines.length)assert.deepEqual({x:sight.x,y:sight.y},r.pointer,weapon);
 }
 assert.equal(r.canvas.style.cursor,'none');
});

test('the tank reticle signals a queued penetrator without changing the normal range guide',()=>{
 const {r}=scene(),g=new Game({mode:'Battle',map:1,leftFaction:'US',rightFaction:'Russia',playerTeam:0,seed:193});
 const tank=g.spawnUnit(0,{kind:'tank',x:1200,z:390});g.control(tank);r.game=g;
 r.pointer=r.project(tank.x+200,tank.z,65);
 const ordinary=r.aimIndicator();
 tank.cannon.shotSequence=3;
 const penetrator=r.aimIndicator();
 assert.equal(ordinary.reticleStyle,'cannon');
 assert.equal(penetrator.reticleStyle,'penetrator');
 assert.notEqual(ordinary.reticleColor,penetrator.reticleColor);
 assert.deepEqual(penetrator.lines[1],ordinary.lines[1]);
 assert.equal(ordinary.lines[0].range,1800);
 assert.equal(penetrator.lines[0].range,3600);
 tank.cannon.shotSequence=4;
 assert.equal(r.aimIndicator().reticleStyle,'cannon');
});
