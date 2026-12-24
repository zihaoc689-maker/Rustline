import {aircraftPose} from './air-support.js';
import {REFERENCE_AIRCRAFT,referenceAircraftPoint} from './reference-aircraft-layout.js';
import {WZ10_PATTERN} from './wz10-support.js';

export const AIRCRAFT_TRAIL_SECONDS=1.05;
const SAMPLE_SECONDS=.065;
const colors=['#4e636a','#b0c0bc','#e0e5d9'];

function trailPose(s,plane,age){
 if(s.kind==='a10')return aircraftPose(s,plane.index,age);
 const progress=(age-plane.entryAt)/(plane.exitAt-plane.entryAt);
 return {...plane,x:plane.entryX+(plane.exitX-plane.entryX)*progress};
}

function samples(s,plane,age,first,last){
 const model=plane.model??(s.kind==='a10'?'a10':'f4e');
 const wingtips=REFERENCE_AIRCRAFT[model]?.wingtips??[],rows=wingtips.map(()=>[]);
 const steps=Math.ceil((last-first)/SAMPLE_SECONDS);
 for(let i=0;i<=steps;i++){
  const t=i===steps?last:first+i*(last-first)/steps;
  const pose=trailPose(s,plane,t),fade=Math.max(0,(age-t)/AIRCRAFT_TRAIL_SECONDS);
  for(const [index,wingtip] of wingtips.entries()){
   const point=referenceAircraftPoint(pose,model,wingtip);
   const ripple=Math.sin(t*45+plane.index*2+index*1.7)*fade*2.4;
   rows[index].push({...point,z:point.z+(index===0?-1:1)*fade*5,h:point.h+fade*fade*12+ripple,fade});
  }
 }
 return rows;
}

function trailBand(r,a,b,offsetX,offsetY,wa,wb,alpha,color){
 r.ctx.globalAlpha=alpha;
 r.poly([
  {x:a.x+offsetX*wa,y:a.y+offsetY*wa},
  {x:b.x+offsetX*wb,y:b.y+offsetY*wb},
  {x:b.x-offsetX*wb,y:b.y-offsetY*wb},
  {x:a.x-offsetX*wa,y:a.y-offsetY*wa},
 ],color);
}

function drawRibbon(r,row,power){
 const projected=row.map(point=>r.project(point.x,point.z,point.h));
 let drawn=0;
 for(let i=1;i<projected.length;i++){
  const a=projected[i-1],b=projected[i],f0=row[i-1].fade,f1=row[i].fade;
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  const wa=(3+8*f0)*a.scale,wb=(3+8*f1)*b.scale,margin=Math.max(wa,wb)+2;
  if(length<.01||Math.max(a.x,b.x)+margin<0||Math.min(a.x,b.x)-margin>r.width||
    Math.max(a.y,b.y)+margin<0||Math.min(a.y,b.y)-margin>r.height)continue;
  const x=-dy/length,y=dx/length,alpha=power*(1-(f0+f1)*.5)**1.65;
  trailBand(r,a,b,x,y,wa,wb,alpha*.32,colors[0]);
  trailBand(r,a,b,x,y,wa*.76,wb*.76,alpha*.62,colors[1]);
  trailBand(r,a,b,x,y,wa*.36,wb*.36,alpha*.72,colors[2]);
  drawn++;
 }
 return drawn;
}

/** A short render-only history keeps the last air wake alive after its aircraft leaves. */
export function drawAircraftTrails(r,history,visibleTeam){
 const game=r.game,time=game.time??game.state?.time??0;
 if(history.game!==game||history.state!==game.state||time<history.time||game.state?.winner!=null)history.calls.clear();
 Object.assign(history,{game,state:game.state,time});
 const summary={trails:0,segments:0,drawnSegments:0,paths:[]};
 if(game.state?.winner!=null)return summary;
 for(const s of game.supports??[]){
  if(s.attackPattern===WZ10_PATTERN)continue;
  if((s.kind!=='a10'&&s.kind!=='incendiary')||!s.planes?.length||!Number.isFinite(s.age))continue;
  if(s.kind==='a10'&&!Number.isFinite(s.worldWidth))continue;
  history.calls.set(s,time-s.age);
 }
 r.ctx.save();
 for(const [s,start] of history.calls){
  const age=time-start,lastExit=Math.max(...s.planes.map(plane=>plane.exitAt));
  if(age-Math.min(s.age,lastExit)>=AIRCRAFT_TRAIL_SECONDS){history.calls.delete(s);continue;}
  if(visibleTeam!==undefined&&s.team!==visibleTeam)continue;
  for(const plane of s.planes){
   const first=Math.max(plane.entryAt,age-AIRCRAFT_TRAIL_SECONDS),last=Math.min(plane.exitAt,age,s.age);
   if(!(last-first>1e-8))continue;
   const attached=plane.visible&&age-s.age<1e-8;
   const power=(plane.enginePower??1)*.85;
   for(const [index,row] of samples(s,plane,age,first,last).entries()){
    const head=row.at(-1),tail=row[0],segments=row.length-1;
    const drawnSegments=drawRibbon(r,row,power);
    summary.paths.push({kind:s.kind,planeId:plane.id,wingtip:index,attached,head,tail,segments,drawnSegments,opacity:power*(1-head.fade)**1.65});
    summary.segments+=segments;summary.drawnSegments+=drawnSegments;
   }
  }
 }
 r.ctx.restore();
 summary.trails=summary.paths.length;
 return summary;
}
