import {clamp,distance} from './catalog.js';
import {stepVehicleRoute,VEHICLE_MOTION} from './vehicle-motion.js';
import {groundVehicleEntrance} from './terrain-navigation.js';
export const PACIFIC_SUPPORT_RULES=Object.freeze({
 TRANSPORT_CAPACITY:10,TRANSPORT_SPEED:420,TRANSPORT_RADIUS:44,
 SMOKE_COUNT:2,SMOKE_RADIUS:500,SMOKE_SECONDS:15,SMOKE_MIN_SEPARATION:240,SMOKE_FADE_SECONDS:2,SMOKE_MOVE_MULTIPLIER:1.20,
 SMOKE_FLIGHT_SECONDS:1.40,SMOKE_SHELL_GAP:.34,SMOKE_ARC_HEIGHT:570,
});

/** Transports land on the caller's half and park at a reachable point on the chosen flank. */
export function normalizePacificTransport(target,game,team){
 const {x,z}=target??{},radius=PACIFIC_SUPPORT_RULES.TRANSPORT_RADIUS;
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<0||x>game.width||z<0||z>game.depth||(!team&&x>game.width/2)||(team&&x<game.width/2))return null;
 const north=z<=game.depth/2;
 const requested={x:clamp(x,radius,game.width-radius),z:clamp(z,north?radius:game.depth*.62,north?game.depth*.38:game.depth-radius)};
 const edge={x:team?game.width+220:-220,z:requested.z};
 const vehicle={...edge,team,groundTransport:true,w:160,d:76};
 const entry=groundVehicleEntrance(game,vehicle);
 if(!entry)return null;
 const path=game.route({...vehicle,...entry},requested),endpoint=path.at(-1);
 if(!endpoint||distance(endpoint,requested)>180)return null;
 edge.z=entry.z;
 return {...endpoint,entry:edge,route:[entry,...path]};
}

export function advanceTransportLeg(vehicle,goal,dt,speed,trackDirection){
 const gap=distance(vehicle,goal);
 const motion=stepVehicleRoute(vehicle,dt,gap,speed,VEHICLE_MOTION.truck);
 if(motion.arrived){vehicle.x=goal.x;vehicle.z=goal.z;}
 else if(gap>0){
  const progress=motion.travel/gap;
  vehicle.x+=(goal.x-vehicle.x)*progress;vehicle.z+=(goal.z-vehicle.z)*progress;
 }
 vehicle.trackDistance=(vehicle.trackDistance??0)+trackDirection*motion.travel;
 return motion;
}

/** Brake before each route turn, then retrace the same road after unloading. */
export function advanceTransportPath(vehicle,dt,speed){
 const route=vehicle.flankRoute??vehicle.terrainRoute,index=vehicle.flankRoute?'flankIndex':'terrainIndex';
 const direction=vehicle.state==='leaving'?-1:1;
 let elapsed=0;
 while(elapsed<dt){
  const goal=route[vehicle[index]];
  if(!goal)break;
  const motion=advanceTransportLeg(vehicle,goal,dt-elapsed,speed,direction);
  elapsed+=motion.elapsed;
  if(!motion.arrived)break;
  vehicle[index]+=direction;
 }
 return {arrived:!route[vehicle[index]],elapsed};
}

export function normalizePacificSmoke(target,game,{partial=false}={}){
 const {SMOKE_COUNT,SMOKE_RADIUS,SMOKE_MIN_SEPARATION}=PACIFIC_SUPPORT_RULES,areas=target?.areas;
 if(!Array.isArray(areas)||areas.length<1||areas.length>SMOKE_COUNT||!partial&&areas.length!==SMOKE_COUNT)return null;
 if(areas.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.z)))return null;
 const margin=Math.min(SMOKE_RADIUS*.30,game.depth*.10);
 const points=areas.map(p=>({x:clamp(p.x,margin,game.width-margin),z:clamp(p.z,margin,game.depth-margin)}));
 if(points.length===2&&distance(points[0],points[1])<SMOKE_MIN_SEPARATION)return null;
 return {x:points.reduce((sum,p)=>sum+p.x,0)/points.length,z:points.reduce((sum,p)=>sum+p.z,0)/points.length,areas:points};
}

export function createPacificSmoke(game,team,target,id,ownerFaction){
 const rules=PACIFIC_SUPPORT_RULES;
 return {id,kind:'pacific-smoke',attackPattern:'pacific-smoke',team,ownerFaction,x:target.x,z:target.z,age:0,
  origin:{x:team?game.width-145:145,z:game.coalitionBase?.(ownerFaction)?.z??game.depth/2},
  life:rules.SMOKE_FLIGHT_SECONDS+rules.SMOKE_SHELL_GAP+.1,
  shells:target.areas.map((point,index)=>({point,launchAt:index*rules.SMOKE_SHELL_GAP,launched:false,landed:false}))};
}

export function updatePacificSmoke(game,support){
 const rules=PACIFIC_SUPPORT_RULES;
 for(const shell of support.shells){
  if(!shell.launched&&support.age>=shell.launchAt){
   shell.launched=true;
   const life=rules.SMOKE_FLIGHT_SECONDS-(support.age-shell.launchAt);
   if(life>0)game.effect('pacificSmokeShell',support.origin,{target:shell.point,life,duration:rules.SMOKE_FLIGHT_SECONDS,arcHeight:rules.SMOKE_ARC_HEIGHT});
   game.emit('pacificSmokeLaunch',{...support.origin,team:support.team,ownerFaction:support.ownerFaction});
  }
  if(shell.landed||support.age+1e-7<shell.launchAt+rules.SMOKE_FLIGHT_SECONDS)continue;
  shell.landed=true;
  const endsAt=game.time+rules.SMOKE_SECONDS;
  game.abramsSmokeZones.push({...shell.point,sourceId:support.id,kind:'pacific-smoke',team:support.team,
   ownerFaction:support.ownerFaction,radius:rules.SMOKE_RADIUS,startedAt:game.time,endsAt,visualEndsAt:endsAt+rules.SMOKE_FADE_SECONDS});
  game.emit('pacificSmokeImpact',{...shell.point,team:support.team,ownerFaction:support.ownerFaction});
 }
}

export function pacificSmokeMovementMultiplier(game,unit){
 if(unit.h>1)return 1;
 return game.abramsSmokeZones?.some(zone=>zone.kind==='pacific-smoke'&&zone.team===unit.team&&game.time<zone.endsAt&&distance(unit,zone)<=zone.radius)
  ?PACIFIC_SUPPORT_RULES.SMOKE_MOVE_MULTIPLIER:1;
}
