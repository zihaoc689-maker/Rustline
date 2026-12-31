import {airstrikeForwardPoint,airstrikeRearClear} from './fortifications.js';
import {ultimateMode} from './ultimate-rules.js';
import {upgradeNineDroneCall} from './ultimate-air-swarm.js';
import {transportAltitude,cargoRamp} from './ultimate-air-mounts.js';
import {startGround,updateGround} from './ultimate-ground.js';
import {startAir,updateAir,commandAir} from './ultimate-air.js';
import {journal} from './battle-archive.js';
const bounded=(n,min,max,fallback)=>Math.min(max,Math.max(min,Number.isFinite(n)?n:fallback));
const airborne=k=>k==='rolling'||k==='swarm'||k==='aegis';
const owningFaction=(g,team,owner)=>g.coalition?owner??g.config.playerFaction:g.faction(team);
const live=a=>a.hp>0&&!['ride','wounded','death'].includes(a.state);
export function ultimateBlockReason(g,team,owner){
 const mode=ultimateMode(g);
 if(mode==='off')return '本局已禁用终极支援。';
 if(mode!=='faction')return '';
 const faction=owningFaction(g,team,owner);
 const active=g.state.ultimates?.find(u=>u.team===team&&u.faction===faction&&u.phase!=='finished');
 if(active)return active.kind==='leviathan'?'已有利维坦在场或正在部署。':'本阵营的终极支援尚未结束。';
 return '';
}
// Area-free calls have a single deterministic deployment for humans, AI and replays.
export function ultimateTarget(g,team,kind,target={}){
 const W=g.width,D=g.depth,dir=team?-1:1;
 if(kind==='rolling')return {x:W/2,z:D/2,dir,area:{x:W/2,z:D/2,width:W,depth:D}};
 if(kind==='swarm')return {x:W/2,z:D/2,dir,points:[.2,.5,.8].map(f=>({x:W/2,z:f*D}))};
 const point=(p,reach=0,halfZ=25)=>{
  const q={x:bounded(p?.x,reach+10,W-reach-10,W/2),z:bounded(p?.z,halfZ,D-halfZ,D/2)};
  return airstrikeForwardPoint(g,team,q,reach);
 };
 const t=point(target,kind==='aegis'?80:0);
 let points=[];
 if(kind==='aegis'){
  for(let i=0;i<3;i++){
   const prev=points.at(-1),dz=Math.min(980,D*.295);
   let q=point(target.points?.[i]??{x:t.x,z:bounded(t.z,dz+80,D-dz-80,D/2)+(i-1)*dz},80,65);
   if(prev){
    const dist=Math.hypot(q.x-prev.x,q.z-prev.z);
    if(dist>1400)q={x:prev.x+(q.x-prev.x)*1400/dist,z:prev.z+(q.z-prev.z)*1400/dist};
    if(points.some(p=>Math.hypot(p.x-q.x,p.z-q.z)<125)){
     q=[{x:prev.x,z:prev.z-365},{x:prev.x,z:prev.z+365},{x:prev.x+365,z:prev.z},{x:prev.x-365,z:prev.z}]
      .map(p=>point(p,80,65)).find(s=>points.every(p=>Math.hypot(s.x-p.x,s.z-p.z)>130))??q;
    }
   }
   points.push(q);
  }
 }
 return {...t,points,dir};
}
export function armUltimate(g,call,spec,target,auto=false){
 const faction=owningFaction(g,call.team,call.ownerFaction);
 const u={...call,...ultimateTarget(g,call.team,spec.ultimateKind,target),faction,kind:spec.ultimateKind,
  phase:'warning',age:0,armedAt:g.time,warning:spec.warning,remaining:spec.warning,automatic:auto};
 g.state.ultimates.push(u);
 if(airborne(u.kind))startAir(g,u);
 const data={supportId:u.id,team:u.team,ownerFaction:u.ownerFaction,supportFaction:u.supportFaction,
  x:u.x,z:u.z,ultimateKind:u.kind,seconds:u.warning,label:spec.label};
 g.emit('ultimateArmed',data);g.emit('supportArrived',{...data,kind:u.kind});
}
export function commandUltimate(g,u,p,group=3){
 if(!u||!g.state.ultimates?.includes(u)||g.winner!=null||u.phase!=='active'||u.team!==Number(g.config.playerTeam)||
   g.coalition&&u.faction!==g.config.playerFaction||!Number.isFinite(p?.x)||!Number.isFinite(p?.z)||![0,1,2,3].includes(group))
  return {ok:false,reason:'当前无法对该支援下令。'};
 const {x,z}=ultimateTarget(g,u.team,u.kind,p);
 if(u.kind!=='aegis')return {ok:false,reason:'此支援没有后续指令。'};
 const result=commandAir(g,u,{x,z},group);
 if(result?.ok){
  u.automatic=false;
  journal(g,'ultimate',u.id,{x,z},group);
 }
 return result;
}
// Use the same visible enemy set as the support commander. Choose a pressure centre per lane.
export function ultimateAim(g,team,kind,foes,owner){
 if(kind==='rolling'||kind==='swarm')return ultimateTarget(g,team,kind);
 const tower=g.state.signalTower,lanes=[.19,.5,.81].map(z=>({score:0,x:0,z:0,center:g.depth*z}));
 for(const f of foes){
  if(!live(f)||!airstrikeRearClear(g,team,f))continue;
  const l=lanes[bounded(Math.floor(f.z*3/g.depth),0,2,1)];
  const w=(f.kind==='tank'?5:f.kind==='armor'?3:1)*(tower?1+900/Math.max(160,Math.hypot(f.x-tower.x,f.z-tower.z)):1);
  l.score+=w;l.x+=w*f.x;l.z+=w*f.z;
 }
 const best=lanes.reduce((a,b)=>a.score>=b.score?a:b);
 const lead=best.score?{x:best.x/best.score,z:best.z/best.score}:tower??{x:g.width/2,z:g.depth/2};
 if(kind==='aegis'){
  if(tower)return {x:tower.x+120,z:tower.z};
  const line=g.units.filter(a=>a.team===team&&live(a)&&Math.abs(a.z-lead.z)<900).sort((a,b)=>Math.abs(a.x-lead.x)-Math.abs(b.x-lead.x));
  const anchor=line.find(a=>a.kind==='tank')??line[0];
  return {x:anchor?.x??lead.x,z:anchor?.z??lead.z};
 }
 return {x:lead.x,z:lead.z};
}
// Earlier local v3.20 saves used different airframe arrays. Rebuild only
// the affected call; keep the match clock, RNG and paid support accounts intact.
export function restoreAirCalls(g){
 for(const u of g.state.ultimates??[]){
  if(u.kind==='aegis'){
   // Upgrade existing fields without replaying their deployment or their rail shots.
   u.absorbed??=Number.isFinite(u.shield)?Math.max(0,36000-u.shield):0;
   u.shield=Infinity;
   for(const n of u.nodes)n.hp=Infinity;
   delete u.lostAt;
   u.pulses=u.pulses.filter(a=>a.type!=='collapse');
  }
  if(u.kind==='rolling'&&!u.formationGap){
   const seed=g.rng;
   startAir(g,u);
   g.rng=seed;
   // The portion of the carpet behind the saved clock was already resolved.
   for(const p of u.planes){
    p.heard=u.age>=p.firstShotAt;
    for(const b of p.targets){
     if(b.end>u.age)break;
     p.dropped++;u.dropped++;u.impacts++;
    }
   }
  }else if(u.kind==='swarm'&&!Array.isArray(u.rounds)){
   const old=u.drones||[];
   startAir(g,u);
   for(const group of u.groups){
    const members=old.filter(d=>d.group===group.index),alive=members.filter(d=>d.hp>0);
    const kept=Math.ceil(group.count*alive.length/Math.max(1,members.length));
    const drones=u.drones.filter(d=>d.group===group.index);
    for(const [i,d] of drones.entries()){
     if(i>=kept){d.hp=0;group.count--;u.lost++;continue;}
     const p=alive[Math.floor(i*alive.length/kept)];
     if(u.phase==='active')Object.assign(d,{arrived:true,x:p.x,z:p.z});
    }
   }
  }else if(u.kind==='swarm'&&u.drones?.length===9){
   upgradeNineDroneCall(g,u);
  }else if(u.kind==='aegis'&&u.planes?.[0]?.model==='a400m'){
   const rig={...u};
   startAir(g,rig);
   u.planes=rig.planes;
   for(const [i,n] of u.nodes.entries()){
    const {fromX,fromZ,fromH}=rig.nodes[i];
    Object.assign(n,{fromX,fromZ,fromH});
   }
  }else if(u.kind==='aegis'){
   for(const p of u.planes??[]){
    const n=u.nodes[p.index];
    p.h=transportAltitude(p.index);
    // Keep any pallet already detached on its original descent path.
    if(u.age<n.dropAt)n.fromH=cargoRamp(p).h;
   }
  }
 }
}
export function updateUltimates(g,dt){
 const list=g.state.ultimates;
 if(!list?.length||g.state.paused||g.winner!=null||!(dt>0))return;
 for(const u of list){
  u.age+=dt;
  const air=airborne(u.kind);
  if(u.phase==='warning'){
   u.remaining=Math.max(0,u.warning-u.age);
   if(u.remaining<1e-8){
    u.phase='active';u.remaining=0;
    if(!air){u.age=0;startGround(g,u);}
    g.emit('ultimateActive',{team:u.team,ultimateKind:u.kind,x:u.x,z:u.z,supportId:u.id});
   }
  }
  if(air){
   updateAir(g,u,dt);
  }else if(u.phase==='active')updateGround(g,u,dt);
 }
 for(let i=list.length-1;i>=0;i--)if(list[i].phase==='finished')list.splice(i,1);
}
