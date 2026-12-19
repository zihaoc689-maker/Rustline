import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../engine.js';
import {groundVehicleHitVolumes} from '../ground-vehicle-collision.js';
import {Renderer} from '../renderer.js';
import {projectileContactScreen} from '../vehicle-art.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);

function scene(faction='Pacific'){
 const game=new Game({mode:'Battle',map:1,leftFaction:'US',rightFaction:faction,playerTeam:-1,seed:259});
 Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],effects:[],bullets:[],traces:[]});
 game.state.time=10;game.random=()=>.5;
 const tank=game.spawnUnit(1,{kind:'tank',x:1800,z:700});
 tank.direction=1;tank.cannon.facing=1;
 const canvas={style:{},clientWidth:1280,clientHeight:720,getContext:()=>({}),addEventListener(){}};
 const renderer=new Renderer(canvas,game,{});
 Object.assign(renderer.camera,{x:tank.x,z:tank.z,follow:false});
 return {game,tank,renderer};
}

test('a standing rifle that hits the far edge of the ZTZ100 hull paints its impact on the armor',()=>{
 const {game,tank,renderer}=scene();
 const shooter=game.spawnUnit(0,{x:2380,z:642,weapon:'AK'});
 shooter.cooldown=0;
 const hp=tank.hp,charges=tank.ztz100Defense.charges;
 assert.ok(game.fire(shooter,{x:0,z:shooter.z}));
 game.updateBullets(.25);

 const hit=game.events.find(e=>e.type==='bulletImpact'&&e.targetId===tank.id);
 const effect=game.effects.find(e=>e.armorImpact&&e.targetId===tank.id);
 const [body,turret]=groundVehicleHitVolumes(tank,game.depth);
 assert.ok(hit&&effect);
 assert.ok(hit.x>turret.maxX&&hit.h<body.maxH&&hit.z>body.minZ);
 assert.equal(hit.z,shooter.z);
 near(hp-tank.hp,10.36*1.10);
 assert.equal(tank.ztz100Defense.charges,charges);

 const physical=renderer.project(hit.x,hit.z,hit.h),surface=renderer.project(hit.x,tank.z,hit.h);
 assert.ok(physical.y<surface.y-20);
 assert.deepEqual(effect.visibleArmorContact,{x:hit.x,z:tank.z,h:hit.h});
 assert.deepEqual(projectileContactScreen(renderer,effect),surface);

 const trace=game.traces.at(-1),worldStart=renderer.project(trace.x0,trace.z0,trace.h0);
 assert.deepEqual(trace.visibleArmorContact,effect.visibleArmorContact);
 const rendered=[];
 renderer.ctx={save(){},restore(){}};
 renderer.line=(start,end)=>rendered.push({start,end});
 renderer.trace(trace);
 assert.equal(rendered.length,1);
 const [{start,end}]=rendered;
 assert.deepEqual(end,surface);
 near(end.x-start.x,physical.x-worldStart.x);
 near(end.y-start.y,physical.y-worldStart.y);
});

