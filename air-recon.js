// Temporary team sight in ground coordinates. The camera never drives detection.
// A swept segment keeps fast passes continuous even between map refreshes.
export const AIR_RECON=Object.freeze({radius:420,hold:4,sample:.10});
// A confirmed projectile contact shares one moving unit, never a patch of
// terrain. Object identity keeps a reused ID or a new match from inheriting it.
export const HIT_SIGHT_SECONDS=3;
const newSide=()=>({tracks:new Map(),zones:new Map(),cache:new WeakMap(),revision:0,
 hits:new WeakMap(),lastHitUntil:-Infinity});
export function resetRecon(game){game.airRecon=[newSide(),newSide()];}
export function spotProjectileHit(game,team,target){
 const side=game.airRecon?.[team];
 if(!side||!target||target.team!==1-team||game.state.paused||game.winner!=null)return;
 side.lastHitUntil=game.time+HIT_SIGHT_SECONDS;
 side.hits.set(target,side.lastHitUntil);
}
export function hasSharedSight(game,team){
 return game.airRecon?.[team]?.lastHitUntil>game.time||hasRecon(game,team);
}
export function sharedSpotted(game,team,target){
 if(!target||target.team===team||game.winner!=null)return false;
 const side=game.airRecon?.[team];
 if(side?.lastHitUntil>game.time&&side.hits.get(target)>game.time)return true;
 return airSpotted(game,team,target);
}
export function hasRecon(game,team=Number(game.config?.playerTeam)){
 const side=game.airRecon?.[team];
 return !!side&&(side.tracks.size>0||side.zones.size>0)&&game.winner==null;
}
export function advanceRecon(game){
 if(!game.airRecon||game.state.paused)return;
 const cutoff=game.time-AIR_RECON.hold;
 for(const side of game.airRecon){
  for(const [key,zone] of side.zones)if(zone.until<=game.time)side.zones.delete(key);
  for(const [id,t] of side.tracks){
   if(t.time<=cutoff){side.tracks.delete(id);continue;}
   while(t.points.length>1&&t.points[1].time<=cutoff)t.points.shift();
   const a=t.points[0],b=t.points[1]??t;
   if(a.time<cutoff&&b.time>a.time){
    const k=(cutoff-a.time)/(b.time-a.time);
    a.x+=(b.x-a.x)*k;a.z+=(b.z-a.z)*k;a.time=cutoff;
   }
  }
 }
}
function observeTrack(side,p,now){
 if(!p.visible||!Number.isFinite(p.x)||!Number.isFinite(p.z))return;
 let path=side.tracks.get(p.id);
 if(!path){
  path={x:p.x,z:p.z,time:now,points:[{x:p.x,z:p.z,time:now}]};
  side.tracks.set(p.id,path);
 }
 path.x=p.x;path.z=p.z;path.time=now;
 if(now-path.points.at(-1).time>=AIR_RECON.sample-1e-8)path.points.push({x:p.x,z:p.z,time:now});
}
function mark(side,key,point,now,radius){
 const zone=side.zones.get(key);
 if(zone){zone.until=now+AIR_RECON.hold;return;}
 side.zones.set(key,{x:point.x,z:point.z,width:point.width,depth:point.depth,radius,until:now+AIR_RECON.hold});
}
export function observeSortie(game,s,searchRadius){
 const side=game.airRecon?.[s.team];
 if(!side||game.state.paused||game.winner!=null||!s.planes?.length)return;
 const now=game.time;
 // AI and both maps may ask about the same target before and after aircraft advance in a single step.
 side.revision++;
 for(const p of s.planes)observeTrack(side,p,now);
 // An order or warning alone never reveals an area. Use the exact registered
 // footprint of each weapon, including both releases of each F-4E.
 if(s.attackPattern==='rafale-guided'){
  if(s.age>=s.planes[0].releaseAt&&(s.age<=s.launches.at(-1).at||s.missiles.length))mark(side,s.id,s,now,searchRadius);
 }else if(s.areas?.length){
  for(const [i,a] of s.areas.entries())if(a.released){
   // Do not keep the zone alive just because fire remains on the ground.
   const ageAfterHit=a.impacted?Math.max(0,s.age-a.impactAt):0;
   if(ageAfterHit<AIR_RECON.hold)mark(side,s.id+':'+i,a,now-ageAfterHit,a.radius);
  }
 }else if(s.width>0&&s.depth>0){
  const firing=s.attackPattern==='wz10-cover'?s.age>=s.fireStart&&s.age<=s.fireEnd:
   s.planes.some(p=>p.clusterTargets?s.age>=p.clusterTargets[0].at&&s.age<=p.clusterTargets.at(-1).at:
    s.age>=p.firstShotAt&&s.age<=p.attackEnd);
  if(firing||s.projectiles?.length&&s.attackPattern!=='wz10-cover')mark(side,s.id,s,now);
 }
}
function inSwath(path,x,z){
 const r=AIR_RECON.radius,first=path.points[0];
 if(x<Math.min(first.x,path.x)-r||x>Math.max(first.x,path.x)+r)return false;
 let a=first;
 for(let i=1;i<=path.points.length;i++){
  const b=path.points[i]??path,dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(z-a.z)<=r+Math.abs(dz)&&Math.abs(x-a.x)<=r+Math.abs(dx)){
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
   if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<=r*r)return true;
  }
  a=b;
 }
 return false;
}
export function airSpotted(game,team,target){
 if(!target||target.team===team||!hasRecon(game,team))return false;
 const side=game.airRecon[team],{x,z}=target;
 let old=side.cache.get(target);
 if(old?.at===game.time&&old.revision===side.revision&&old.x===x&&old.z===z)return old.value;
 let found=false;
 for(const area of side.zones.values()){
  const dx=Math.abs(x-area.x),dz=Math.abs(z-area.z);
  if(area.until>game.time&&(area.radius?dx*dx+dz*dz<=area.radius**2:dx<=area.width/2&&dz<=area.depth/2)){found=true;break;}
 }
 if(!found)for(const path of side.tracks.values()){
  if(game.time-path.time<AIR_RECON.hold&&inSwath(path,x,z)){found=true;break;}
 }
 if(!old){old={};side.cache.set(target,old);}
 old.at=game.time;old.revision=side.revision;old.x=x;old.z=z;old.value=found;
 return found;
}
// Tactical map and HUD radar use the same coordinates. A thin mint sweep
// distinguishes aircraft coverage from the orange/blue danger indicators.
export function drawReconMap(ctx,game,w,h){
 if(!hasRecon(game))return;
 const side=game.airRecon[Number(game.config.playerTeam)],r=AIR_RECON.radius;
 ctx.save();
 ctx.scale(w/game.width,h/game.depth);
 ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=ctx.fillStyle='#77f5cc';
 for(const area of side.zones.values()){
  ctx.globalAlpha=.14*Math.min(1,Math.max(0,area.until-game.time));
  if(area.radius){ctx.beginPath();ctx.arc(area.x,area.z,area.radius,0,Math.PI*2);ctx.fill();}
  else ctx.fillRect(area.x-area.width/2,area.z-area.depth/2,area.width,area.depth);
 }
 for(const t of side.tracks.values()){
  const k=Math.max(0,Math.min(1,1-(game.time-t.time)/AIR_RECON.hold)),a=t.points[0];
  ctx.beginPath();ctx.moveTo(a.x,a.z);
  for(let i=1;i<t.points.length;i++)ctx.lineTo(t.points[i].x,t.points[i].z);
  ctx.lineTo(t.x,t.z);
  ctx.lineWidth=2*r;ctx.globalAlpha=.09*k;ctx.stroke();
  ctx.lineWidth=game.width/w*1.2;ctx.globalAlpha=.42*k;ctx.stroke();
  if(game.time-t.time<.08){
   const d=game.width/w*(w<500?2.3:4);
   ctx.beginPath();ctx.arc(t.x,t.z,d,0,Math.PI*2);ctx.globalAlpha=.95;ctx.fill();
  }
 }
 ctx.restore();
}
