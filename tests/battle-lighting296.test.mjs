import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LIGHT_GROUPS,LIGHT_DEFAULTS,lightGain,lightInk} from '../light-settings.js';
import {graphicsSettings} from '../field-effects.js';
import {beginBattleLights,flashLight,vehicleLight,tracerLight,fireLight,sparkLight} from '../battle-lighting.js';
import {drawZblDragonImpact,drawVehicleMuzzle,drawArmorRicochet} from '../vehicle-art.js';
import {drawA10CannonImpact} from '../aircraft-art.js';
import {Renderer} from '../renderer.js';

const all=Object.keys(LIGHT_DEFAULTS);
const point={x:240,y:180,scale:1},tip={x:226,y:149};
function sample(graphics={}){
 const noop=()=>{},ctx={save:noop,restore:noop,fillRect:noop,translate:noop,scale:noop,rotate:noop};
 const r={ctx,width:600,height:440,graphics:graphicsSettings(graphics),game:{weather:'night',time:3,units:[],covers:[]},
  snap:Math.round,rect:noop,line:noop,poly:noop,project:(x,z,h=0)=>({x,y:z-h,scale:1})};
 beginBattleLights(r);return r;
}
test('legacy options load unchanged and every light gets an independent, bounded 0–200% control',()=>{
 assert.equal(all.length,15);
 assert.ok(all.includes('wingLight'));
 assert.equal(LIGHT_GROUPS.flatMap(g=>g[1]).length,all.length);
 const old=graphicsSettings({smoke:0,adaptive:false,shake:53,meter:true,fps:90});
 for(const key of all){
  assert.equal(old[key],100);
  for(const [value,expected]of [[-8,0],[0,0],[16,16],[178,178],[800,200],[Infinity,100],['200',100],[null,100]]){
   const next=graphicsSettings({...old,[key]:value});
   assert.deepEqual(next,{...old,[key]:expected});
   assert.equal(lightGain({graphics:next},key),expected*.01);
   assert.ok(lightInk({graphics:next},key)>0&&lightInk({graphics:next},key)<=1);
  }
 }
});
test('impact at the projected armor contact and no phantom glow from unlocated damage',()=>{
 const r=sample(),draw=[];
 r.ctx.drawImage=(...args)=>draw.push(args);
 r.assets={animations:{Spark:{idle:[0]}},frames:[{x:0,y:0,w:64,h:64,px:32}]};
 const impact={type:'spark',x:-933,z:-900,h:0,duration:.15,life:.091,amount:1,armorImpact:true,
   visibleArmorContact:{x:240,z:187,h:7}};
 const run=e=>{beginBattleLights(r);Renderer.prototype.effect.call(r,e);return [r.lights.flashCount,r.lights.sparkCount]};
 assert.deepEqual(run(impact),[1,4]);
 assert.ok(Math.abs(draw[0][5]+draw[0][7]/2-point.x)<1);
 assert.ok(Math.abs(draw[0][6]+draw[0][8]/2-point.y)<1);
 assert.deepEqual(run({...impact,armorImpact:false}),[0,0]);
 r.graphics.gunSpark=0;
 assert.deepEqual(run(impact),[0,0]);
 assert.deepEqual(run({...impact,projectile:{weapon:'AbramsCannon',blastRadius:40}}),[1,0]);
 assert.deepEqual(run({...impact,projectile:{weapon:'ZBLCanister'}}),[1,0]);
 assert.equal(draw.length,5);
});
test('A-10 has nine directed embers per armor strike and no second flash at the footprint',()=>{
 const r=sample({shellSpark:0,gunSpark:0});
 const shot={x:400,z:295,h:0,armorContact:{x:240,z:187,h:7},armorApproach:{x:200,z:0,h:330},duration:2,life:1.93};
 drawA10CannonImpact(r,shot);assert.equal(r.lights.flashCount,1);assert.equal(r.lights.sparkCount,9);
 beginBattleLights(r);drawA10CannonImpact(r,{...shot,armorContact:{x:-900,z:180,h:30}});
 assert.equal(r.lights.flashCount,0);assert.equal(r.lights.sparkCount,0);
 r.graphics.a10Spark=0;beginBattleLights(r);drawA10CannonImpact(r,shot);
 assert.equal(r.lights.flashCount+r.lights.sparkCount,0);
});
test('ZBL embers for armor, walls and cover decay and respect a dedicated channel',()=>{
 const r=sample({gunSpark:0,shellSpark:0,fireLight:0});
 for(const [surface,n]of [['unit',18],['wall',28],['cover',24]]){
  const e={x:240,z:185,h:5,surface,duration:.48,life:.29,dx:1,dz:0};
  beginBattleLights(r);drawZblDragonImpact(r,e);
  assert.equal(r.lights.flashCount,1);assert.equal(r.lights.sparkCount,n);
  beginBattleLights(r);drawZblDragonImpact(r,{...e,life:0});
  assert.equal(r.lights.flashCount+r.lights.sparkCount,0);
  r.graphics.dragonSpark=0;drawZblDragonImpact(r,e);assert.equal(r.lights.flashCount+r.lights.sparkCount,0);
  r.graphics.dragonSpark=100;
 }
});
test('lamp, heat, muzzle, ricochet, flare and tracer gains cannot leak to other effects',()=>{
 const r=sample(Object.fromEntries(all.map(k=>[k,0])));
 const paint=()=>{
  beginBattleLights(r);vehicleLight(r,{hp:200,x:242,z:233,direction:1},'ZTZ100');fireLight(r,point,25,1);
  drawVehicleMuzzle(r,{type:'muzzle',x:240,z:233,life:.052});
  drawArmorRicochet(r,{x:240,z:233,h:53,dx:1,dz:0,life:.73,duration:1});
  tracerLight(r,point,tip,4);flashLight(r,'blastLight',point,90);
  return [r.lights.lampCount,r.lights.heatCount,r.lights.flashCount,r.lights.traceCount,r.lights.sparkCount];
 };
 assert.deepEqual(paint(),[0,0,0,0,0]);
 r.graphics.muzzleLight=100;r.graphics.gunTracer=35;
 assert.deepEqual(paint(),[0,0,1,1,0]);
 assert.ok(Math.abs(r.lights.traces[0].alpha-.35)<1e-6);
 r.graphics.shellSpark=200;
 const body=paint();assert.deepEqual(body.slice(0,4),[0,0,2,1]);assert.ok(body[4]>0);
});
test('light sampling respects quality, sight fade, viewport bounds and frame reset',()=>{
 const r=sample({effects:0,gunTracer:200});
 const emit=()=>{
  for(let i=0;i<9;i++)sparkLight(r,'a10Spark',point,tip,1,1,i);
  flashLight(r,'shellSpark',point,80);tracerLight(r,point,tip,2);
 };
 r.lights.opacity=0;emit();
 assert.equal(r.lights.flashCount+r.lights.sparkCount+r.lights.traceCount,0);
 r.lights.opacity=.3;emit();assert.equal(r.lights.sparkCount,3);assert.equal(r.lights.flashCount,1);
 assert.equal(r.lights.traces[0].alpha,.6);
 beginBattleLights(r);sparkLight(r,'a10Spark',{x:-100,y:155},{x:-170,y:180},1,.98);
 assert.equal(r.lights.flashCount+r.lights.sparkCount+r.lights.traceCount,0);
});

