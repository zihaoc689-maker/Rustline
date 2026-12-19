import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Game,ARMOR_WRECK_DURATION,ARMOR_WRECK_EFFECT_DURATION,INFANTRY_CORPSE_DURATION,corpseDuration} from '../engine.js';
import {Renderer} from '../renderer.js';

const assets={...JSON.parse(fs.readFileSync(new URL('../assets/pixel-atlas.json',import.meta.url))),atlas:{}};

function scene(){
 const game=new Game({mode:'Battle',playerTeam:-1,seed:171});
 game.units=[];
 game.covers=[];
 game.state.nextVehicle=[Infinity,Infinity];
 game.state.support.ai.nextThink=[Infinity,Infinity];
 game.updateAI=()=>{};
 const ally=game.spawnUnit(0,{x:600,z:450});
 const enemy=game.spawnUnit(1,{x:2000,z:450});
 const infantry=game.spawnUnit(1,{x:1200,z:450,weapon:'AK'});
 const tank=game.spawnUnit(1,{kind:'tank',x:1300,z:400});
 game.state.support.points[1]=1000;
 assert.ok(game.requestSupport(1,'armor',{x:game.width/2,z:500}).ok);
 const ifv=game.supports[0];
 ifv.x=1300;
 for(const casualty of [infantry,tank,ifv])game.killUnit(casualty,ally);
 const draws=[],stack=[];
 const ctx=new Proxy({globalAlpha:1,
  save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();},
  drawImage(){draws.push(['sprite',this.globalAlpha]);},
  fill(){draws.push(['fill',this.globalAlpha]);},fillRect(){draws.push(['rect',this.globalAlpha]);},
 },{get:(target,key)=>key in target?target[key]:()=>{}});
 const canvas={clientWidth:1440,clientHeight:800,style:{},getContext:()=>ctx,addEventListener(){}};
 const renderer=new Renderer(canvas,game,assets);
 renderer.assets=assets;
 renderer.camera.x=1300;
 renderer.camera.z=450;
 return {game,ally,enemy,infantry,tank,ifv,renderer,draws,ctx};
}

test('corpses and wreck silhouettes are progressively transparent during their last four seconds',()=>{
 const {game,infantry,tank,ifv,renderer,draws,ctx}=scene();
 assert.equal(INFANTRY_CORPSE_DURATION,36);
 assert.equal(ARMOR_WRECK_DURATION,32);
 assert.equal(ARMOR_WRECK_EFFECT_DURATION,16);
 game.step(16,{});
 assert.equal(renderer.abramsTank(tank).damageEffects.wreckOpacity,1);
 assert.equal(renderer.armoredVehicle(ifv).damageEffects.wreckOpacity,1);
 assert.equal(renderer.abramsTank(tank).damageEffects.smokePuffs,0);
 game.step(12,{});
 assert.equal(renderer.abramsTank(tank).damageEffects.wreckOpacity,1);
 game.step(3,{});
 draws.length=0;
 const fadingTank=renderer.abramsTank(tank).damageEffects;
 assert.equal(fadingTank.wreckOpacity,.25);
 assert.equal(renderer.armoredVehicle(ifv).damageEffects.wreckOpacity,.25);
 assert.ok(draws.some(([part,alpha])=>part==='fill'&&alpha===.25));
 assert.equal(ctx.globalAlpha,1);
 game.state.paused=true;
 game.step(5,{});
 assert.equal(tank.wreckVisualAge,31);
 assert.equal(infantry.deadTime,31);
 game.state.paused=false;
 game.step(1,{});
 assert.ok(!game.armorWrecks.length&&!game.units.includes(tank)&&!game.supports.includes(ifv));
 assert.ok(game.units.includes(infantry));
 draws.length=0;
 renderer.unit(infantry);
 assert.ok(draws.some(([part,alpha])=>part==='sprite'&&alpha===.75));
 game.step(1,{});
 draws.length=0;
 renderer.unit(infantry);
 assert.ok(draws.some(([part,alpha])=>part==='sprite'&&alpha===.5625));
 assert.ok(draws.some(([part,alpha])=>part==='rect'&&alpha===.75));
 game.step(3,{});
 assert.ok(!game.units.includes(infantry));
});

test('monster bodies keep their separate cleanup window in the horde mode',()=>{
 const g=new Game({mode:'Monster',playerFaction:'US',seed:171}),monster=g.units.find(u=>u.kind==='monster'),soldier=g.units.find(u=>u.kind==='human');
 g.killUnit(monster);g.killUnit(soldier);
 assert.equal(corpseDuration(monster),18);
 g.state.time=17.999;g.updateRemains(17.999);
 assert.ok(g.units.includes(monster)&&g.units.includes(soldier));
 g.state.time=18;g.updateRemains(.001);
 assert.ok(!g.units.includes(monster)&&g.units.includes(soldier));
 g.state.time=36;g.updateRemains(18);
 assert.ok(!g.units.includes(soldier));
});

test('a victory in the frame when wrecks would expire keeps the remains and only dissipates smoke',()=>{
 const {game,ally,enemy,infantry,tank,ifv,renderer,draws}=scene();
 game.step(31.5,{});
 assert.equal(renderer.abramsTank(tank).damageEffects.wreckOpacity,.125);
 // This casualty predates the broken vehicles and is already fading too.
 infantry.deadTime+=2;
 const expired=game.spawnUnit(1,{x:1350,z:460});
 game.killUnit(expired,ally);
 expired.deadTime=35.75;
 game.step(.25,{});
 assert.ok(!game.units.includes(expired));
 // Let this step pass both expiry thresholds after dealing the last hit.
 game.updateBullets=()=>game.killUnit(enemy,ally);
 game.step(4,{});
 assert.equal(game.winner,0);
 assert.ok(game.armorWrecks.includes(tank)&&game.armorWrecks.includes(ifv));
 assert.ok(game.units.includes(infantry)&&game.units.includes(enemy));
 const age=infantry.deadTime,wreckAge=tank.wreckVisualAge;
 game.step(40,{});
 assert.equal(infantry.deadTime,age);
 assert.equal(tank.wreckVisualAge,wreckAge);
 assert.equal(enemy.deadTime,0);
 assert.ok(!game.units.includes(expired));
 const tankArt=renderer.abramsTank(tank).damageEffects;
 assert.ok(tankArt.wreckOpacity>0&&tankArt.wreckOpacity<1);
 assert.equal(tankArt.smokeOpacity,0);
 assert.equal(tankArt.smokePuffs,0);
 assert.ok(!tankArt.burning);
 assert.equal(renderer.armoredVehicle(ifv).damageEffects.wreckOpacity,tankArt.wreckOpacity);
 draws.length=0;
 renderer.unit(infantry);
 assert.ok(draws.some(([part,alpha])=>part==='sprite'&&alpha>0&&alpha<.75));
 game.restart();
 assert.equal(game.winner,null);
 assert.equal(game.armorWrecks.length,0);
 assert.ok(game.units.every(unit=>unit.state!=='death'));
});
