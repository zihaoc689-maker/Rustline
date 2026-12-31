import {bomberHatch,bomberAltitude,HEAVY_AIRLIFT_HEIGHT} from './ultimate-air-mounts.js';
import {airstrikeRearClear,damageAirstrikeCover} from './fortifications.js';
import {observeSortie} from './air-recon.js';
import {armor,sq,source,flyby,burst,prunePulses} from './ultimate-air-shared.js';
import {deployAegis,advanceAegis,fireRail,interceptAegisMissile} from './ultimate-air-defense.js';
import {deploySwarm,advanceSwarm} from './ultimate-air-swarm.js';

export {interceptAegisRound,interceptAegisMissile,absorbAegis} from './ultimate-air-defense.js';
export {swarmMarked,swarmAccuracy} from './ultimate-air-swarm.js';

export const ROLLING=Object.freeze({warning:7,seconds:12,planes:3,load:192,bays:2,radius:230,
 flight:1.19*Math.sqrt(HEAVY_AIRLIFT_HEIGHT),damage:4600,armor:1.25});

export function startAir(g,u){
 u.age??=0;
 u.pulses=[];
 u.warning??=({rolling:7,aegis:6,swarm:5})[u.kind];
 if(u.kind==='rolling')deployBombers(g,u);
 if(u.kind==='aegis')deployAegis(g,u);
 if(u.kind==='swarm')deploySwarm(g,u);
}
export function updateAir(g,u,dt){
 if(u.phase==='finished'||!(dt>0)||g.winner!=null||g.state.paused)return;
 prunePulses(u);
 if(u.kind==='rolling')advanceBombers(g,u);
 if(u.kind==='aegis')advanceAegis(g,u,dt);
 if(u.kind==='swarm')advanceSwarm(g,u,dt);
}
export function commandAir(g,u,point){
 if(!u||u.phase!=='active'||g.winner!=null)return {ok:false,reason:'支援未就位。'};
 if(!Number.isFinite(point?.x)||!Number.isFinite(point?.z)||point.x<0||point.x>g.width||point.z<0||point.z>g.depth)
  return {ok:false,reason:'请在战区内选择目标。'};
 if(!airstrikeRearClear(g,u.team,point))return {ok:false,reason:'不可指定敌方后方阵地。'};
 if(u.kind==='aegis')return fireRail(g,u,point);
 if(u.kind==='swarm')return {ok:false,reason:'无人机自主搜索战场。'};
 return {ok:false,reason:'轰炸编队已进入预定航线。'};
}

// The lead aircraft and its two wingmen share one velocity throughout the run.
// Each bay sweeps its entire strip. Within each three-release cell
// randomize the transverse order and jitter both axes, avoiding empty lanes.
function deployBombers(g,u){
 const {width:w,depth:d}=g,dir=u.team?-1:1;
 const {planes,bays,load,seconds,flight,radius}=ROLLING;
 Object.assign(u,{dir,x:w/2,z:d/2,width:w,depth:d,area:{x:w/2,z:d/2,width:w,depth:d},
  planes:[],bombs:[],bombRadius:radius,dropped:0,impacts:0,interceptions:0,
  runSeconds:seconds,sweepX:dir===1?0:w,nextShake:0});
 const band=d/planes,strip=band/bays,perBay=load/bays,entry=dir===1?0:w;
 // Offset the release clocks as well as the aircraft. Every strip still covers
 // both map edges, and every falling bomb retains the aircraft's forward speed.
 u.formationGap=Math.min(1060,band*.83);
 const speed=dir*(w+u.formationGap)/seconds;
 const lag=u.formationGap/Math.abs(speed),pass=seconds-lag;
 u.exitAt=u.warning+seconds-flight;
 for(let i=0;i<planes;i++){
  const z=band*(i+.5),h=bomberAltitude(i);
  const impactStart=u.warning+(i===1?0:lag),at=impactStart-flight;
  const p={id:u.id+':B2:'+i,index:i,model:'b2',direction:dir,x:0,z,h,speed,
   visible:false,heard:false,firstShotAt:at,attackEnd:at+pass,impactStart,impactEnd:impactStart+pass,sweepX:entry,targets:[],dropped:0};
  p.startX=entry-bomberHatch(p).x-speed*flight*.86;
  p.x=p.startX-speed*at;
  for(let bay=0;bay<bays;bay++)for(let j=0;j<perBay;j+=3){
   const slots=[0,1,2];
   for(let k=0;k<3;k++){
    const n=j+k,slot=slots.splice(Math.floor(g.random()*slots.length),1)[0];
    const f=(n+.07+g.random()*.86)/perBay,t=at+pass*f;
    p.targets.push({id:p.id+':'+bay+':'+n,side:bay?1:-1,at:t,end:t+flight,
     x:entry+dir*w*f,z:band*i+strip*(bay+(slot+.14+g.random()*.72)/3)});
   }
  }
  p.targets.sort((a,b)=>a.at-b.at);
  u.planes.push(p);
 }
}
function advanceBombers(g,u){
 const t=u.age;
 for(const p of u.planes){
  const lead=t-p.firstShotAt,tail=t-u.exitAt;
  p.sweepX=(u.dir===1?0:g.width)+p.speed*Math.min(p.impactEnd-p.impactStart,Math.max(0,t-p.impactStart));
  p.x=p.startX+p.speed*lead;
  if(tail>0)p.x+=u.dir*620*tail*tail;
  p.visible=p.x>=-540&&p.x<=g.width+540;
  if(!p.heard&&p.visible)flyby(g,u,p);
  while(p.dropped<p.targets.length&&t+1e-8>=p.targets[p.dropped].at){
   const target=p.targets[p.dropped++];
   const hatch=bomberHatch({...p,x:p.startX+p.speed*(target.at-p.firstShotAt)},target.side);
   u.bombs.push({...target,fromX:hatch.x,fromZ:hatch.z,fromH:hatch.h,frame:p.index,team:u.team,kind:'rolling'});
   u.dropped++;
  }
 }
 observeSortie(g,u);
 let n=0;
 for(const b of u.bombs){
  if(t+1e-8>=b.end)impact(g,u,b);
  else u.bombs[n++]=b;
 }
 u.bombs.length=n;
 const f=Math.max(0,Math.min(1,(t-u.warning)/ROLLING.seconds));
 u.sweepX=u.planes[1].sweepX;
 if(f>=1&&u.impacts+u.interceptions===ROLLING.planes*ROLLING.load&&u.planes.every(p=>!p.visible))u.phase='finished';
}
function impact(g,u,b){
 const p={x:b.x,z:b.z,h:0},r=ROLLING.radius,damage=ROLLING.damage;
 // Only this ultimate may strike protected rear areas. Dome interception,
 // friendly fire immunity and the normal per-ultimate boss cap still apply.
 if(interceptAegisMissile(g,b,p,damage)){u.interceptions++;return;}
 u.impacts++;
 const from=source(u,p);
 burst(g,u,p,r,true);
 // Limit simultaneous impulses from the six bomb bays. The renderer applies
 // its normal per-player shake gain and caps the combined displacement.
 if(u.age>=u.nextShake){
  u.nextShake=u.age+.079;
  g.effect('cameraShake',p,{kind:'rolling',life:.29,duration:.29,strength:13,maxPixels:13,global:true,
   startedAt:g.time,sourceId:u.id+u.impacts});
 }
 for(const a of g.blastCandidates(p,r,true)){
  if(a.team===u.team||!(a.hp>0)||a.state==='ride'||a.state==='death'||a.h>100)continue;
  const distance=sq(a,p);if(distance>=r*r)continue;
  const falloff=1-.775*Math.sqrt(distance)/r;
  g.hit(a,damage*falloff*(armor(a)?ROLLING.armor:1),{kind:'blast',attacker:from,knockback:.52});
 }
 damageAirstrikeCover(g,p,r,damage,from,{protectRear:false});
 for(let i=g.covers.length-1;i>=0;i--){
  const c=g.covers[i];
  if(!(c?.structureHP>0)||c.team===u.team||Math.abs(c.x-p.x)>r+c.w/2||Math.abs(c.z-p.z)>r+c.d/2)continue;
  const distance=g.coverDistance(p,c);
  if(distance<r)g.damageCover(c,damage*1.2*(1-.75*distance/r),from,'blast',p);
 }
}
