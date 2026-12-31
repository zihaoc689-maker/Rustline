// All positions in the combat plane. One bounded list keeps these transient
// beams, ripples and wreck sparks deterministic when a replay is restored.
export const active=a=>a?.hp>0&&a.state!=='death'&&a.state!=='ride'&&a.state!=='wounded';
export const armor=a=>a.kind==='tank'||a.vehicleKind==='bradley';
export const boss=a=>a.monsterVariant==='overlord';
export const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
export function source(u,p){
 return {id:u.id,team:u.team,ownerFaction:u.ownerFaction??u.faction,x:p.x,z:p.z,h:p.h??0,
  reportSupport:u.kind,ultimateId:u.id,ultimateKind:u.kind,hostileOnly:true};
}
export function pulse(u,type,p,duration,to=null){
 if(u.pulses.length>=144)u.pulses.shift();
 u.pulses.push({type,x:p.x,z:p.z,h:p.h??0,born:u.age,duration,
  ...(to?{tx:to.x,tz:to.z,th:to.h??0}:{})});
}
export function prunePulses(u){
 let j=0;
 for(const a of u.pulses)if(u.age<a.born+a.duration)u.pulses[j++]=a;
 u.pulses.length=j;
}
export function flyby(g,u,plane){
 plane.heard=true;
 g.emit('a10Flyby',{team:u.team,kind:u.kind,supportId:u.id,planeId:plane.id,x:plane.x,z:plane.z,h:plane.h,direction:plane.direction});
}
export function burst(g,u,p,radius,heavy){
 const type=heavy?'missileExplosion':'explosion',duration=heavy?.91:.52;
 g.effect(type,p,{life:duration,duration,radius,sourceId:u.id,kind:u.kind,team:u.team,coverBlast:heavy});
 g.emit('explosion',{x:p.x,z:p.z,h:p.h??0,team:u.team,support:true,supportId:u.id,kind:u.kind,radius});
}
