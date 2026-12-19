import {clamp,distance} from './catalog.js';
import {groundVehicleEntrance} from './terrain-navigation.js';

export const CANAL_RELAY_RULES=Object.freeze({CAPTURE_SECONDS:6,UNLOAD_DANGER_RADIUS:420,DANGER_RECHECK_SECONDS:.35});
const READY_COLOR=['#82d5e5','#f1ad83'];
const neutralColor='#dec589';
const contestedColor='#ffdf9b';
const ready=unit=>unit.hp>0&&(unit.h??0)<=1&&!['death','ride','wounded'].includes(unit.state);
const infantry=unit=>unit.kind==='human'&&ready(unit);

export function initializeCanalRelay(game){
 const definition=game.config.mode==='ArmorConflict'&&!game.config.training?game.map.layout?.infantryRelay:null;
 if(definition)game.state.canalRelay={...definition,owner:null,contested:false,progress:0,presence:[0,0]};
}

export function updateCanalRelay(game,dt,relay=game.state.canalRelay){
 if(!relay||game.state.winner!==null||game.state.paused)return;
 const presence=relay.presence;
 presence[0]=presence[1]=0;
 for(const unit of game.units){
  if(infantry(unit)&&distance(unit,relay)<=relay.radius)presence[unit.team]++;
 }
 relay.contested=presence[0]>0&&presence[1]>0;
 if(relay.contested||!presence[0]&&!presence[1]||!Number.isFinite(dt)||dt<=0)return;
 const team=presence[0]?0:1,direction=team===0?-1:1;
 relay.progress=clamp(relay.progress+direction*dt/CANAL_RELAY_RULES.CAPTURE_SECONDS,-1,1);
 if(Math.abs(relay.progress-direction)<1e-9)relay.progress=direction;
 if(relay.owner===1-team&&relay.progress*direction>=-1e-9){
  relay.owner=null;
  game.emit(relay===game.state.facility?'facilityNeutralized':'canalRelayNeutralized',{team,x:relay.x,z:relay.z});
 }
 if(relay.progress===direction&&relay.owner!==team){
  relay.owner=team;
  game.roundStats?.recordCapture(team,game.faction(team));
  game.emit(relay===game.state.facility?'facilityCaptured':'canalRelayCaptured',{team,x:relay.x,z:relay.z});
 }
}

export function canalRelayGoal(game,unit){
 const relay=game.state.canalRelay;
 if(!relay||relay.owner===unit.team||unit.laneIndex!==0||unit.order||unit.mounted||unit.garrisonRole||unit.hp<unit.maxHp*.45||!infantry(unit))return null;
 const spread=(unit.id%5-2)*25;
 return {x:relay.x+(unit.team?45:-45),z:relay.z+spread};
}

export function canalRelayStop(game,team){
 const relay=game.state.canalRelay;
 if(!relay||relay.owner!==team||relay.contested)return null;
 const stop=relay.forwardStops[team];
 for(const opponents of [game.units,game.supports]){
  if(opponents.some(unit=>unit.team!==team&&ready(unit)&&distance(unit,stop)<=CANAL_RELAY_RULES.UNLOAD_DANGER_RADIUS))return null;
 }
 return stop;
}

/** Route through the normal unloading point so the truck can fall back along a clear road. */
export function planCanalConvoy(game,truck,stop){
 const entry=groundVehicleEntrance(game,truck);
 if(!entry)return false;
 const rear={x:truck.targetX,z:truck.z},path=game.route({...truck,...entry},rear);
 const onward=game.route({...truck,...rear},stop);
 const reached=(route,point)=>route.length>0&&distance(route.at(-1),point)<.001;
 if(!reached(path,rear)||!reached(onward,stop))return false;
 truck.z=entry.z;
 truck.canalRearIndex=path.length+1;
 truck.canalCheckIn=CANAL_RELAY_RULES.DANGER_RECHECK_SECONDS;
 truck.terrainRoute=[{x:truck.team?game.width+260:-260,z:entry.z},entry,...path,...onward];
 truck.terrainIndex=1;
 truck.targetX=stop.x;
 return true;
}

export function fallBackCanalConvoy(game,truck){
 const rearIndex=truck.canalRearIndex;
 const route=truck.terrainRoute;
 const rearRoute=route.slice(0,rearIndex+1);
 const pastRear=truck.terrainIndex>rearIndex;
 truck.terrainRoute=pastRear?route.slice(rearIndex,truck.terrainIndex).reverse():rearRoute;
 if(pastRear){
  truck.terrainIndex=0;
  truck.canalExitRoute=rearRoute;
  truck.routeSpeed=0;
 }
 truck.targetX=rearRoute.at(-1).x;
 truck.state='arriving';
 delete truck.canalRearIndex;
 delete truck.canalCheckIn;
 game.emit('canalRelayConvoyFallback',{team:truck.team,x:truck.x,z:truck.z});
}

export function recheckCanalConvoy(game,truck,dt){
 const relay=game.state.canalRelay;
 if(relay?.owner!==truck.team||relay.contested){fallBackCanalConvoy(game,truck);return;}
 truck.canalCheckIn-=dt;
 if(truck.canalCheckIn>0)return;
 truck.canalCheckIn=CANAL_RELAY_RULES.DANGER_RECHECK_SECONDS;
 if(!canalRelayStop(game,truck.team))fallBackCanalConvoy(game,truck);
}

export function canalRelayStatus(relay){
 const name=team=>team===0?'蓝队':'橙队';
 if(relay.name){
  const state=relay.contested?'争夺中':relay.owner!=null?name(relay.owner)+'控制':relay.progress?name(relay.progress<0?0:1)+'占领 '+Math.round(100*Math.abs(relay.progress))+'%':'待占领';
  return relay.name+' · '+state;
 }
 if(relay.contested)return '北桥中继点 · 争夺中';
 if(relay.owner!==null)return `北桥中继点 · ${name(relay.owner)}控制`;
 if(!relay.progress)return '北桥中继点 · 派步兵进入标记区';
 return `北桥中继点 · ${name(relay.progress<0?0:1)}占领 ${Math.round(100*Math.abs(relay.progress))}%`;
}

function relayColor(relay){
 return relay.contested?contestedColor:READY_COLOR[relay.owner]??READY_COLOR[relay.progress?Number(relay.progress>0):-1]??neutralColor;
}

export function drawCanalRelay(renderer,relay){
 const {x,z,radius}=relay,p=renderer.project(x,z),margin=(radius+20)*p.scale;
 if(p.x+margin<0||p.x-margin>renderer.width||p.y+margin<0||p.y-margin-55>renderer.height)return;
 const tint=relayColor(relay);
 renderer.groundRing(x,z,radius,`${tint}dc`,`${tint}16`);
 const center=renderer.project(x,z,40),w=138,h=34,top=center.y-h;
 renderer.rect(center.x-w/2,top,w,h,'#17272bee');
 renderer.rect(center.x-w/2,top,3,h,tint);
 const fill=Math.round((w-20)*Math.abs(relay.progress));
 renderer.rect(center.x-w/2+10,top+25,w-20,4,'#425158');
 if(fill>0)renderer.rect(center.x-w/2+10,top+25,fill,4,tint);
 const ctx=renderer.ctx;
 ctx.save();ctx.fillStyle=tint;ctx.font='bold 13px sans-serif';ctx.textAlign='center';
 ctx.fillText((relay.name??'北桥中继点')+(relay.contested?' · 争夺中':''),center.x,top+18);
 ctx.restore();
}

export function drawCanalRelayMinimap(ctx,relay,worldW,worldD,w,h){
 const pin=(point,radius,tint)=>{
  const x=Math.round(point.x/worldW*w),y=Math.round(point.z/worldD*h);
  ctx.fillStyle='#14272b';ctx.fillRect(x-radius,y-radius,radius*2+1,radius*2+1);
  ctx.strokeStyle=tint;ctx.lineWidth=2;ctx.strokeRect(x-radius,y-radius,radius*2,radius*2);
 };
 pin(relay,5,relayColor(relay));
 if(relay.forwardStops&&relay.owner!==null&&!relay.contested)pin(relay.forwardStops[relay.owner],3,READY_COLOR[relay.owner]);
}
