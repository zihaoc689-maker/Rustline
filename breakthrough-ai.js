import {breachBase,breachInfantry,rangeTo,workBreach} from './breakthrough.js';
import {BREACH_RULES as R} from './game-modes.js';
import {WEAPONS} from './arsenal.js';
import {rankOf} from './veterancy.js';
import {updateSupportAI} from './field-support.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const activeSites=b=>b.active.filter(p=>p.status!=='destroyed');

// Allocate whole fire teams, with a stable home wing and a mobile reserve. Do
// this once per second, not once per actor or frame. Contacts must be visible.
export function planBreach(g){
 const b=g.state.breakthrough;
 if(!b||g.time<b.nextPlan)return;
 b.nextPlan=g.time+1;
 const sites=activeSites(b);
 if(!sites.length)return;
 const teams=[[],[]];
 for(const u of g.units)if(breachInfantry(u)&&!u.garrisonRole)teams[u.team].push(u);
 // Avoid feeding one soldier at a time into a defended approach. Staging
 // orders apply behind the front only, never interrupt a live bomb operation.
 const staging=breachBase(g,0);
 if(b.focusAt==null||g.time>b.focusAt||!sites.some(p=>p.id===b.focus)){
  const first=sites.reduce((a,p)=>p.status==='armed'||p.z<g.depth/2&&a.status!=='armed'?p:a,sites[0]);
  b.focus=sites.find(p=>p.id!==b.focus&&p.id===first.id)?.id??sites.find(p=>p.id!==b.focus)?.id??sites[0].id;
  b.focusAt=g.time+57;
 }
 if(b.gatherAt!=null&&(teams[0].length>=26||teams[1].length<10&&teams[0].length>=13||g.time-b.gatherAt>=70||g.state.reserves[0]<=0||b.endAt-g.time<45)){
  b.gatherAt=null;b.nextGather=g.time+12;
 }
 if(b.gatherAt==null&&teams[0].length<10&&g.state.reserves[0]>0&&g.time>=(b.nextGather||0)&&b.endAt-g.time>=45)b.gatherAt=g.time;
 for(const team of [0,1]){
  const men=teams[team],other=teams[1-team];
  const priority=sites.map(p=>{
   let attackers=0;
   for(const u of other)if(rangeTo(u,p)<550&&men.some(a=>rangeTo(a,p)<860&&g.aiCanAcquire(a,u)))attackers++;
   const armed=p.status==='armed';
   return (team?Math.min(9,attackers):Math.max(0,7-attackers))+(armed?(team?16:5):0);
  });
  const share=team?clamp(.5+(priority[0]-(priority[1]??0))*.015,.31,.69):
   sites[0].id===b.focus?.83:.17;
  const free=men.filter(u=>u.id!==g.playerId&&!u.order&&!u.mounted);
  const north=Math.round(free.length*share);
  if(sites.length===2)free.sort((a,c)=>a.z-c.z+((a.breachSite===sites[0].id?-160:0)-(c.breachSite===sites[0].id?-160:0)));
  const squads=[[],[]];
  for(const [i,u] of free.entries()){
   const operator=sites.findIndex(s=>s.operator===u.id);
   const wing=operator!==-1?operator:sites.length===1||i<north?0:1;
   squads[wing].push(u);
  }
  for(const [i,p] of sites.entries()){
   const squad=squads[i];
   const priority=u=>(u.id===p.operator?-2000:0)+rangeTo(u,p)+(u.duty==='medic'?85:0)+(u.hp<u.maxHp*.3?165:0);
   squad.sort((a,c)=>priority(a)-priority(c));
   const urgent=team?p.status==='armed':p.status==='open';
   for(let j=0;j<squad.length;j++){
    const u=squad[j];
    u.breachSite=p.id;
    const reserveGuard=team&&p.status!=='armed'&&j>=(b.line===2?26:sites.length===2?9:13);
    u.breachStage=reserveGuard?{x:p.x+540+(u.id%3)*72,z:p.z+(u.id%6-2.5)*102}:team===0&&(b.unlockAt>g.time||b.gatherAt!=null&&u.x<staging.x+550)&&!u.parachute?
     {x:staging.x+50+u.id%4*49,z:clamp(p.z+(u.id%7-3)*65,95,g.depth-95)}:null;
    // Two backups approach under covering fire, but only one can operate.
    u.breachRunner=urgent&&!u.breachStage&&(j<(team?3:4)||p.operator===u.id);
    const side=(u.id%2===0?-1:1),slot=(u.id*17)%13-6;
    const assault=team===0&&p.status!=='armed';
    const push=assault&&u.supportRole!=='heavy'&&u.id%3!==0;
    const finalGuard=team&&b.line===2&&!u.breachRunner&&!reserveGuard;
    const x=finalGuard?p.x+22+(u.id%5)*72:p.x+(team?1:-1)*(push?80:assault?205+(u.id%5)*48:56+(u.id%5)*47);
    const z=p.z+(finalGuard?slot*65+side*41:push?slot*31:slot*48+side*38);
    u.breachPost={x,z:clamp(z,88,g.depth-88)};
    u.breachCover=null;
    if(!u.breachRunner&&!push&&j%3===1){
     const cover=g.covers.find(c=>(c.type==='crate'||c.type==='sandbag'&&c.team===team)&&rangeTo(c,u.breachPost)<208);
     if(cover){
      u.breachCover=cover.id;
      u.breachPost={x:cover.x+(team?1:-1)*(cover.w/2+u.radius+7),z:cover.z};
     }
    }
   }
  }
 }
}

export function imminentBreachTask(g,u){
 const b=g.state.breakthrough;
 return b?.active.some(p=>p.operator===u.id||p.id===u.breachSite&&u.breachRunner&&
  (u.team?p.status==='armed':p.status==='open')&&rangeTo(u,p)<(u.team?620:310));
}

export function updateBreachInfantry(g,u,dt,enemy){
 const b=g.state.breakthrough;
 if((u.garrisonRole||u.order&&u.order.kind!=='charge')&&updateSupportAI(g,u,dt,enemy))return;
 const sites=activeSites(b);
 const p=sites.find(p=>p.id===u.breachSite)??sites[0];
 if(!p)return;
 const interaction=u.team?p.status==='armed':p.status==='open';
 const runner=interaction&&(u.breachRunner||p.operator===u.id||u.order?.kind==='charge'||p.operator===null&&rangeTo(u,p)<R.RADIUS);
 if(runner&&workBreach(g,u))return;
 const destination=u.breachStage&&!u.order?u.breachStage:runner||!u.breachPost||u.order?.kind==='charge'?
  {x:p.x+(u.team?1:-1)*44,z:p.z+(u.id%3-1)*36}:u.breachPost;
 const relocating=b.unlockAt>g.time&&u.team&&u.x<p.x-500;
 u.tacticalState=relocating?'retreat':runner?'advance':'guard';
 u.crouched=false;
 if(rangeTo(u,destination)>32&&!(u.covering&&u.covering.coverId===u.breachCover&&!runner)){
  g.navigate(u,destination,dt,true);
 }else if(!u.covering&&u.breachCover&&!runner)g.attachCover(u,g.covers.find(c=>c.id===u.breachCover));
 if(!enemy){
  if(!u.moving)u.facing=u.team?-1:1;
  if(u.ammo<1&&!u.reloadTime)g.requestReload(u);
  return;
 }
 u.crouched=!!u.covering||!u.moving;
 if(u.reloadTime>0)return;
 const weapon=WEAPONS[u.weapon],d=rangeTo(u,enemy);
 if(!weapon.melee&&u.ammo<=0){g.requestReload(u);return;}
 const blocked=g.lineBlocked(u,enemy);
 if(!blocked&&d<100&&u.weapon!=='HeavyFlamethrower'&&enemy.kind==='human'){
  g.melee(u);return;
 }
 if(enemy.state==='wounded'||weapon.melee||relocating&&d>480)return;
 if(!runner&&u.grenades>0&&u.grenadeCooldown<=0&&d>270&&d<635&&g.random()<dt*.115){
  g.throwGrenade(u,enemy);u.grenadeCooldown=12;return;
 }
 // Attackers can suppress exposed barricades while others cut around them.
 if(!blocked||!u.team&&d<620||rankOf(u)>0&&d<390)g.fireInfantryBurst(u,enemy,d,weapon,false);
}
