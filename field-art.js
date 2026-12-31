import {mistCanSee,mistVisionProgress} from './banner-rules.js';
import {bannerVehicleSize} from './banner-vehicles.js';
import {skyFrame,easeSky} from './scene-weather.js';
import {HORDE_STAGE_SECONDS} from './scene-plan.js';
import {sharedSpotted} from './air-recon.js';
import {sample} from './operations.js';
import {sparkLight,overlappingEffect} from './battle-lighting.js';
import {lightGain} from './light-settings.js';
import {ROLES} from './squad-roles.js';
import {clamp} from './catalog.js';

const visible=(r,p,pad=40)=>p.x>-pad&&p.y>-pad&&p.x<r.width+pad&&p.y<r.height+pad;
const budget=r=>Math.max(0,(r.graphics?.effects??2)-(r.detailDrop??0));
const amount=r=>r.graphics?.marks??2;
const phasePalette=['','#b77b2a09','#04192324','#a1482018','#4b181714','#9e422719'];
const groundPalette={rain:'#84aeca18',fog:'#c0d0c936',night:'#08172b88',clouds:'#243b521f',sand:'#dfb67b28',dusk:'#ff975a24'};

// One cached patch spans the viewport and a border. Pan exactly with the
// perspective shear of the ground plane. Vertical objects stay on the live pass.
export function cachedGround(r){
 if(!r.graphics||typeof OffscreenCanvas==='undefined'||!r.game.map?.layout||!r.ctx.transform)return false;
 const {width:w,height:h,scale:k,pixelStep:step,game,camera}=r;
 const dx=Math.ceil(.29*w/step)*step,dz=Math.ceil(.32*h/step)*step;
 const ix=Math.round(camera.x*k/dx),iz=Math.round(camera.z*k*.68/dz);
 const key=[ix,iz,w,h,k,step,r.graphics.scene].join('|');
 const pits=game.covers.filter(o=>o.terrainSolid&&!o.blocksProjectiles);
 if(r.groundCache?.state!==game.state||r.groundCache.pits.length!==pits.length||pits.some((p,i)=>r.groundCache.pits[i]!==p)){
  r.groundCache={state:game.state,pits,patches:new Map(),built:0,hits:0};
 }
 const cache=r.groundCache,{patches}=cache;
 let patch=patches.get(key);
 if(!patch){
  const width=Math.ceil((w+dx*1.45+50)/step)*step,height=Math.ceil((h+dz*1.35+50)/step)*step;
  const surface=new OffscreenCanvas(width/step,height/step),ctx=surface.getContext('2d',{alpha:false});
  if(!ctx)return false;
  ctx.imageSmoothingEnabled=false;ctx.setTransform(1/step,0,0,1/step,0,0);
  const view=Object.create(r);
  Object.assign(view,{ctx,width,height,camera:{x:ix*dx/k,z:iz*dz/(k*.68)},shakeOffset:{x:0,y:0}});
  view.environment();
  patch={surface,width,height,x:view.camera.x,z:view.camera.z};
  patches.set(key,patch);cache.built++;
  const capacity=Math.max(1,Math.min(4,Math.floor(12000000/(surface.width*surface.height))));
  while(patches.size>capacity)patches.delete(patches.keys().next().value);
 }else{cache.hits++;patches.delete(key);patches.set(key,patch);}
 const shift=(patch.x-camera.x)*k,sy=(patch.z-camera.z)*k*.68;
 const shear=shift*.24/(game.depth*k*.68);
 const tx=(w-patch.width)*.5+r.shakeOffset.x+shift*(.83+patch.z*.24/game.depth)-shear*patch.height*.57;
 const ty=(h-patch.height)*.57+r.shakeOffset.y+sy;
 const c=r.ctx;c.save();c.transform(1,0,shear,1,tx,ty);
 c.drawImage(patch.surface,0,0,patch.width,patch.height);c.restore();return true;
}

function blot(r,p,size,tint){
 r.rect(p.x-size,p.y-size*.2,size*2,size*.4,tint);
 r.rect(p.x-size*.8,p.y-size*.34,size*1.6,size*.14,tint);
 r.rect(p.x-size*.8,p.y+size*.2,size*1.6,size*.14,tint);
}
// Dust and vehicles move every tick. Their footprints stay put. Bake one
// camera-independent palette stamp per pooled mark and fade it on the live
// pass. At most six new tiles per draw even during a cluster strike.
const groundInk=new WeakMap();
function drawMark(r,m,densityFade=1){
 const p=r.project(m.x,m.z),s=p.scale,c=r.ctx;
 if(!visible(r,p,m.size*s+55))return;
 const alpha=clamp((m.life-r.game.time+m.born)/Math.min(9,m.life*.24),0,1);
 if(alpha*densityFade<=0)return;
 c.globalAlpha=alpha*densityFade;
 if(r.markBakeLimit==null)return paintMark(r,m,p);
 const track=m.kind==='turn'||m.kind==='skid'||m.kind==='tire'||m.kind==='track';
 let tile=groundInk.get(m);
 if(!tile||tile.id!==m.id){
  if(r.markBakeLimit===0)return paintMark(r,m,p);
  r.markBakeLimit--;
  // A stamp uses the native world resolution. A track retains its angle in
  // the pitched ground plane, including shear as the viewer moves laterally.
  const k=track?r.perspective(m.z):1;
  const bend=m.kind==='turn'||m.kind==='skid';
  const pad=track?(bend?m.size*1.48+49:m.size*.55+30):m.size*1.72+12;
  const x=Math.ceil(pad*k+3),y=Math.ceil(pad*(track?.69:.48)+4);
  const surface=new OffscreenCanvas(2*x,2*y);
  const local=Object.create(r);
  Object.assign(local,{ctx:surface.getContext('2d'),pixelStep:1,scale:1,
   project(px,pz){return {x:x+(px-m.x)*r.perspective(pz),y:y+(pz-m.z)*.68};}});
  paintMark(local,m,{x,y,scale:k});
  tile?.image.close();
  tile={id:m.id,image:surface.transferToImageBitmap(),x,y};
  groundInk.set(m,tile);
 }
 const {image,x,y}=tile;
 if(track){
  const k=r.scale,skew=(m.x-r.camera.x)*.24/(r.game.depth*.68);
  c.save();c.transform(k,0,skew*k,k,p.x,p.y);c.drawImage(image,-x,-y);c.restore();
 }else c.drawImage(image,Math.round(p.x-x*s),Math.round(p.y-y*s),2*x*s,2*y*s);
}
function paintMark(r,m,p){
 const s=p.scale,d=m.size*s,id=m.id;
 if(m.kind==='turn'||m.kind==='skid'){
  const brake=m.kind==='skid',co=Math.cos(m.angle),si=Math.sin(m.angle);
  for(const side of [-1,1]){
   let from;
   for(let j=0;j<=6;j++){
    const u=j/6,x=(u-1)*m.size*1.47,z=side*21+(brake?0:(1-u)*(1-u)*16*(id%2?1:-1));
    const to=r.project(m.x+x*co-z*si,m.z+x*si+z*co);
    if(j)r.line(from,to,brake?'#201e1b68':'#211f1c46',s*(4+u*4));
    from=to;
   }
  }
  return;
 }
 if(m.kind==='tire'||m.kind==='track'){
  const tire=m.kind==='tire',w=tire?6:10;
  const cos=Math.cos(m.angle),sin=Math.sin(m.angle);
  for(const side of [-1,1]){
   const x=m.x-side*sin*22,z=m.z+side*cos*22;
   const len=m.size*.55;
   r.line(r.project(x-cos*len,z-sin*len),r.project(x+cos*len,z+sin*len),'#201e1845',s*w);
   if(!tire&&s>.44)r.line(r.project(x-sin*6,z+cos*6),r.project(x+sin*6,z-cos*6),'#1c1e1c50',s*4);
  }
  return;
 }
 if(m.kind!=='sand'){
  blot(r,p,d*1.25,'#211b1848');blot(r,p,d*.94,'#17191e66');
  if(m.kind==='crater'){
   blot(r,{x:p.x,y:p.y-d*.055},d*.7,'#13191b80');
   r.rect(p.x-d*.56,p.y+d*.28,d*1.03,2*s,'#d9bc883d');
   r.rect(p.x-d*.32,p.y-d*.32,d*.64,2*s,'#13171774');
  }
 }
 const pieces=m.kind==='sand'?14:m.kind==='burn'?16:9;
 for(let i=0;i<pieces;i++){
  const a=i*2.4+id,len=d*(.5+sample(id,i)*.82);
  const x=p.x+Math.cos(a)*len,y=p.y+Math.sin(a)*len*.45;
  if(m.kind==='sand'){
   r.rect(x-4*s,y,12*s,5*s,'#443c2d');r.rect(x-3*s,y-2*s,9*s,4*s,i%3?'#9b875c':'#c2aa6b');
  }else if(m.kind==='burn')blot(r,{x,y},d*.35,'#241d1b40');
  else r.rect(x,y,(3+i%6)*s,(2+i%3)*s,i%3?'#20202167':'#dfbf903a');
 }
}
// Fixed world coordinates keep reflected sky, broken edges and ripples
// on the same patch of ground as the camera pans or zooms.
function puddles(r,detail){
 const g=r.game,step=detail===2?290:410;
 const seed=(g.config.seed|0)+g.map.id*137;
 const wet=g.time*1.45;
 for(let row=0;row<g.depth/step;row++)for(let col=0;col<g.width/step;col++){
  const id=row*8191+col*131+seed;
  const x=(col+.18+sample(id,15)*.64)*step,z=(row+.1+sample(id,6)*.78)*step;
  if(x>g.width||z>g.depth)continue;
  const p=r.project(x,z),s=p.scale,d=s*(38+sample(id,97)*56);
  if(!visible(r,p,d))continue;
  if(g.covers.some(o=>o.terrainSolid&&Math.abs(x-o.x)<o.w*.5+34&&Math.abs(z-o.z)<o.d*.5+12))continue;
  const k=2+sample(id,9)*3;
  for(let j=-3;j<=3;j++){
   const len=(1-Math.abs(j)*.19)*d*(.68+.32*sample(id,j+91));
   const left=p.x-len+d*.28*Math.sin(id+j*.75);
   r.rect(left,p.y+j*k*s,len*2,Math.ceil(k*s),j===-3?'#1a37484d':'#7ea6bc58');
   if(j===2||j===-1)r.rect(left+len*.28,p.y+j*k*s,len*(j>0?.43:1.1),s*1.5,'#c1dbea66');
  }
  if(detail===2){
   const a=(sample(id,154)+wet)%1,px=p.x+Math.sin(id)*d*.3;
   r.rect(px-14*a*s,p.y-5*a*s,28*a*s,1.2*s,'#d8f3ffa3');
   r.rect(px-11*a*s,p.y+4*a*s,22*a*s,1.2*s,'#c0e5f787');
  }
 }
}
export function drawFieldGround(r){
 const sky=skyFrame(r.game);
 if(!r.game.scene?.theme?.indoor&&sky.wet&&r.graphics?.weather){
  r.ctx.save();r.ctx.globalAlpha=sky.wet;puddles(r,r.graphics.weather);r.ctx.restore();
 }
 const fx=r.game.fieldFX,q=amount(r);
 if(!fx||!q)return;
 const c=r.ctx;c.save();
 r.markBakeLimit=typeof OffscreenCanvas==='function'&&OffscreenCanvas.prototype.transferToImageBitmap&&
  c.transform&&c.drawImage&&r.perspective&&r.camera&&r.game.depth>0?6:null;
 for(const list of [fx.tracks,fx.marks]){
  const cap=list===fx.tracks?[0,105,285,560][q]:[0,64,170,340][q];
  const start=Math.max(0,list.length-cap),fadeSlots=Math.max(1,Math.round(cap*.1));
  for(let i=start;i<list.length;i++)drawMark(r,list[i],Math.min(1,(cap-list.length+i+1)/fadeSlots));
 }
 c.restore();
}
export function drawImpactWear(r,o){
 if(!amount(r))return;
 const t=r.game.time;
 if(o.holes){
  const terrain=o.terrainSolid,z=o.z+o.d*(terrain?.5:.22);
  for(const hit of o.holes){
   if(t-hit.born>100)continue;
   const point=r.project(o.x+hit.dx,z,terrain?Math.min((o.h??65)*.86,hit.h):Math.min(34,hit.h)),s=point.scale;
   const x=point.x,y=point.y;
   if(!visible(r,point))continue;
   r.rect(x-4*s,y-3*s,8*s,7*s,'#2c231e65');r.rect(x-2*s,y-2*s,4*s,4*s,'#14191ddd');
   r.rect(x-2*s,y+2*s,4*s,s,'#ddc9a3a3');
   if(terrain&&o.weathering>.26&&hit.id%3===0){
    const length=Math.min(18,hit.h)*s;
    r.line(point,{x:x-6*s,y:y+length*.45},'#20252ace',1.6*s);
    r.line({x:x-6*s,y:y+length*.45},{x:x-3*s,y:y+length},'#20252ace',1.6*s);
    r.line({x:x-6*s,y:y+length*.45},{x:x-11*s,y:y+length*.63},'#2a242494',1.3*s);
    if(o.weathering>.65)blot(r,point,12*s,'#27232155');
   }
  }
 }
 if(o.mendingUntil>t){
  const p=r.project(o.x,o.z,45);
  r.rect(p.x-5,p.y-2,10,4,'#a9ffcc');r.rect(p.x-2,p.y-5,4,10,'#a9ffcc');
 }
}
const bits={
 medic:['00100','00100','11111','00100','00100'],
 engineer:['01001','01111','00110','01100','11000'],
 ammo:['01010','11011','11011','11011','00000'],
 radio:['10001','10101','01010','00100','00100'],
};
export function drawSpecialist(r,u,box){
 if(u.kind!=='human'||u.hp<=0)return;
 const p=r.project(u.x,u.z,u.h),s=p.scale,col=ROLES[u.duty]?.color,t=r.game.time;
 if(!r.cinema&&u.startledUntil>t&&u.state!=='wounded'){
  for(let i=-1;i<=1;i++)r.line({x:p.x+i*6*s,y:box.y-12*s},{x:p.x+i*11*s,y:box.y-19*s},'#ffe0a7',2*s);
 }
 if(!r.cinema&&u.fieldCarePulse>t&&u.state!=='wounded'){
  const rise=((t*1.5+u.id*.37)%1),x=p.x+16*s,y=box.y-(2+rise*13)*s;
  r.rect(x-1,y+2,11,5,'#0e2c2e');r.rect(x+2,y-1,5,11,'#0e2c2e');
  r.rect(x,y+3,9,3,'#98ffbd');r.rect(x+3,y,3,9,'#98ffbd');
 }else if(!r.cinema&&u.treatedUntil>t){
  r.rect(p.x+17*s,box.y+3,9,3,'#7ae9ad');r.rect(p.x+20*s,box.y,3,9,'#7ae9ad');
 }
 if(!bits[u.duty]||u.state==='wounded'||u.mounted||u.prone)return;
 const facing=u.facing||1;
 if(s>.43){
  const h=u.crouched&&!u.moving?31:46,back=p.x-facing*15*s,side=back-6*s;
  r.rect(side,p.y-h*s,13*s,24*s,'#132023');
  r.rect(side+2*s,p.y-(h-2)*s,9*s,19*s,'#41483b');
  r.rect(side+2*s,p.y-(h-4)*s,9*s,4*s,col);
  if(u.duty==='radio')r.rect(back-facing*4*s,p.y-(h+23)*s,2*s,26*s,'#222729');
  r.rect(p.x+facing*3*s,p.y-(h-4)*s,7*s,4*s,col);
  r.rect(p.x-7*s,box.y+6*s,10*s,3*s,col);
 }
 if(r.cinema||s<.46&&u!==r.game.player)return;
 const n=s<.85?1:2,x=p.x-26*s,y=box.y-11;
 r.rect(x-3,y-3,5*n+6,5*n+6,'#0f1a20ec');
 bits[u.duty].forEach((row,i)=>{for(let j=0;j<5;j++)if(row[j]==='1')r.rect(x+j*n,y+i*n,n,n,col);});
}

export function drawVehicleDetails(r,v){
 const t=r.game.time,live=v.hp>0&&!v.destroyed,facing=v.direction||1;
 if(amount(r))for(const h of v.hitScars||[]){
  const p=r.project(v.x+h.x*facing,v.z,h.h),d=p.scale*h.size;
  blot(r,p,d*1.35,'#221c16b5');r.rect(p.x-d*.4,p.y-d*.3,d,d*.85,'#171a1b');
  r.rect(p.x-d*.4,p.y+d*.42,d,p.scale,'#b4986c');
 }
 if(!live)return;
 const size=bannerVehicleSize(v.referenceGroundModel);
 if(budget(r)>1&&v.moving&&skyFrame(r.game).night<1){
  const k=(t+v.id*.71)%4;
  if(k<.75){
   const p=r.project(v.x+(k/.75-.5)*155*facing*size,v.z,63*size),a=Math.sin(k/.75*Math.PI);
   r.ctx.save();r.ctx.globalAlpha=a*.52*(1-skyFrame(r.game).night);r.rect(p.x-10*p.scale,p.y,20*p.scale,p.scale*1.6,'#fff2cb');r.ctx.restore();
  }
 }
 if(v.mendingUntil>t||v.workshopUntil>t||v.repairing){
  const p=r.project(v.x+facing*74*size,v.z,78*size),s=p.scale*size;
  const a=Math.sin(t*7)*.4;
  r.line(p,{x:p.x+Math.sin(a)*13*s,y:p.y-13*s},'#142225',5*s);
  r.line(p,{x:p.x+Math.sin(a)*13*s,y:p.y-13*s},'#91f5ce',2*s);
  r.rect(p.x-3*s+Math.sin(a)*13*s,p.y-15*s,6*s,5*s,'#dbffed');
  for(let i=0;i<5;i++){
   const age=(t*4+i*.2)%1;
   r.rect(p.x+Math.sin(i*6.7+t)*16*s*age,p.y+(18*age*age-6*age)*s,2*s,3*s,i%2?'#ffc472':'#fdf7ce');
  }
 }
}
export function drawLooseParticles(r){
 const fx=r.game.fieldFX;if(!fx)return;
 const quality=budget(r),c=r.ctx,t=r.game.time;
 const smoke=Math.max(0,(r.graphics?.smoke??2)-(r.detailDrop??0));
 c.save();
 for(const m of fx.puffs){
  const age=t-m.born,k=age/m.life,cloud=['grit','dust','exhaust'].includes(m.kind);
  if(m.id%(cloud?[4,2,1][smoke]:[4,3,2,1][quality])!==0)continue;
  const point=r.project(m.x+m.vx*age,m.z+m.vz*age,Math.max(0,m.h+m.vh*age-(cloud?0:260*age*age)));
  if(!visible(r,point,65))continue;
  const {x,y,scale:s}=point,d=m.size*s;
  c.globalAlpha=(1-k)*.9;
  if(cloud){
   const w=d*(.55+1.4*k);
   if(k>.15&&overlappingEffect(r,point,m.kind==='exhaust'?4:3,Math.min(16,Math.max(5,w*.56))))continue;
   const tint=m.kind==='exhaust'?'#212c33a5':m.kind==='grit'?'#d7b890ac':'#c8baa380';
   blot(r,point,w,tint);blot(r,{x:x+w*.44,y:y-w*.22},w*.72,tint);
  }else if(m.kind==='spark'){
   const tail={x:x-m.vx*.045*s,y:y+(m.vh-520*age)*.045*s};
   sparkLight(r,'blastLight',tail,point,s,1-k,m.id);
   r.line(point,tail,'#ffbb56',2*s);r.rect(x,y,2*s,2*s,'#ffefba');
  }else r.rect(x,y,d,d*.72,m.kind==='splash'?'#bfdfed':m.kind==='sand'?'#d0ae70':'#322b27');
 }
 c.restore();
}

// Shared sight is a presentation filter, separate from per-unit AI acquisition.
import {moduleSight} from './armor-systems.js';
const scans=new WeakMap(),mistViewers=new WeakMap();
// Cache only the observer, never the sight radius. Moving across an edge or
// switching units while paused must update targeting on the very same frame.
function mistViewer(game){
 if(!(game.state?.mistVisionUntil>game.time))return;
 let current=mistViewers.get(game);
 if(!current||current.at!==game.time||current.state!==game.state||current.id!==game.playerId){
  current={state:game.state,at:game.time,id:game.playerId,unit:game.player};
  mistViewers.set(game,current);
 }
 return current.unit;
}
export function playerMistBlind(game){
 return game.winner==null&&mistVisionProgress(mistViewer(game),game.time)===0;
}
export function detectable(game,u){
 const team=Number(game.config?.playerTeam);
 if(!(team>=0)||u.team===team||game.winner!=null)return true;
 // A controlled unit inside hostile gas cannot use shared reconnaissance
 // or hit reports to see through the wall, even at point-blank range.
 if(!mistCanSee(game,mistViewer(game),u))return false;
 if(!Number.isFinite(game.sightLimit))return true;
 if(sharedSpotted(game,team,u))return true;
 let scan=scans.get(game);
 const activeMist=game.state?.mistVisionUntil>game.time;
 if(!scan||scan.state!==game.state||scan.next<=game.time||scan.at>game.time||scan.team!==team||
   scan.activeMist!==activeMist||activeMist&&scan.at!==game.time){
  const observers=game.combatants().filter(a=>a.team===team&&a.hp>0&&!['death','ride','wounded'].includes(a.state));
  scan={state:game.state,team,observers,activeMist,at:game.time,next:game.time+.16,visible:new Map()};scans.set(game,scan);
 }
 if(!scan.visible.has(u)){
  const limit=game.sightLimit;
  scan.visible.set(u,scan.observers.some(a=>Math.abs(a.x-u.x)<limit&&Math.abs(a.z-u.z)<limit&&(a.x-u.x)**2+(a.z-u.z)**2<=moduleSight(a,limit)**2&&mistCanSee(game,a,u)));
 }
 return scan.visible.get(u);
}
// One simulation-time curve per enemy, shared by the battlefield and both maps.
// Keep the binary sight test for orders, picking and the tactical counts.
export const SIGHT_FADE=Object.freeze({enter:.30,leave:.42});
const sightHistory=new WeakMap();
export function sightOpacity(game,u){
 const team=Number(game.config?.playerTeam);
 if(!(team>=0)||u.team===team||game.winner!=null)return 1;
 const now=game.time??0;
 let view=sightHistory.get(game);
 if(!view||view.state!==game.state||view.team!==team||now<view.time){
  view={state:game.state,team,time:now,started:now,tracks:new WeakMap()};
  sightHistory.set(game,view);
 }
 view.time=now;
 // Do not let the normal weather fade reveal enemy silhouettes for 0.42 s.
 const viewer=mistViewer(game);
 if(!mistCanSee(game,viewer,u)){view.tracks.delete(u);return 0;}
 let track=view.tracks.get(u);
 const seen=detectable(game,u);
 if(!track){
  // Already deployed at scene load, or newly revealed e.g. on dismount.
  const fadeIn=now>view.started&&(Number.isFinite(game.sightLimit)||mistVisionProgress(viewer,now)<1);
  track={seen,level:seen&&!fadeIn?1:0,at:now};
  view.tracks.set(u,track);
 }
 if(track.at!==now){
  const rate=track.seen?1/SIGHT_FADE.enter:-1/SIGHT_FADE.leave;
  track.level=clamp(track.level+(now-track.at)*rate,0,1);
  track.at=now;
 }
 // Reverse from the current opacity when crossing the boundary repeatedly.
 track.seen=seen;
 const t=track.level;
 return t*t*(3-2*t);
}
// Reuse one pixelated noise bank per climate rather than building a new
// gradient for every cloud every frame.
const banks=new Map();
function cloudBank(r,x,y,s,w){
 if(typeof OffscreenCanvas==='undefined'||!r.ctx.drawImage){
  blot(r,{x,y},s,'#f1f9f30d');return;
 }
 if(!banks.has(w)){
  const canvas=new OffscreenCanvas(120,44),c=canvas.getContext('2d');
  const rgb=w==='fog'?'#f3ffff':w==='clouds'?'#172738':'#ffd790';
  for(let i=0;i<14;i++){
   const cx=15+sample(i,36)*90,cy=18+sample(i,9)*9,size=Math.min(cx,120-cx,cy,44-cy,10+sample(i,33)*11);
   const g=c.createRadialGradient(cx,cy,0,cx,cy,size);
   g.addColorStop(0,rgb+(w==='fog'?'11':'1c'));g.addColorStop(1,rgb+'00');
   c.fillStyle=g;c.fillRect(0,0,120,44);
  }
  banks.set(w,canvas);
 }
 r.ctx.drawImage(banks.get(w),x-s,y-s*.37,s*2,s*.74);
}
function light(r,p,size,color){
 const gain=lightGain(r,'fixtureLight');
 if(!gain||!visible(r,p,size)||!r.ctx.createRadialGradient)return;
 const gradient=r.ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,size);
 gradient.addColorStop(0,color+'a8');gradient.addColorStop(.32,color+'45');gradient.addColorStop(1,color+'00');
 const c=r.ctx,alpha=c.globalAlpha;
 c.globalAlpha=alpha*Math.min(1,gain);c.fillStyle=gradient;c.fillRect(p.x-size,p.y-size,size*2,size*2);
 if(gain>1){c.globalAlpha=alpha*(gain-1);c.fillRect(p.x-size,p.y-size,size*2,size*2);}
 c.globalAlpha=alpha;
}
export function drawClimate(r){
 const g=r.game,w=g.weather,s=g.scene,c=r.ctx,t=r.graphics?.motion===false?0:g.time,wide=r.width,h=r.height;
 const sky=skyFrame(g),{night,dusk}=sky,indoor=s?.theme?.indoor;
 const q=Math.max(0,(r.graphics?.weather??2)-Math.min(1,r.detailDrop||0)),phase=s?.phase||0;
 if(!groundPalette[w]&&!night&&!dusk&&!phase&&sky.mix===1)return;
 c.save();
 const tint=(key,strength)=>{
  if(!groundPalette[key]||strength<=0)return;
  c.globalAlpha=strength;r.rect(0,0,wide,h,groundPalette[key]);c.globalAlpha=1;
 };
 for(const key of ['clouds','rain','sand','fog'])tint(key,sky[key]*(indoor?.64:1));
 tint('dusk',dusk*(indoor?.5:1));tint('night',night*(indoor?.65:1));
 // Horde alerts coincide with the weather clock. Their colour grade must
 // also cross-fade or a sudden colour step would survive the sky transition.
 const phaseFade=phase?easeSky(((g.time||0)-phase*HORDE_STAGE_SECONDS)/7):1;
 if(phase){
  if(phase>1&&phaseFade<1){
   c.globalAlpha=1-phaseFade;r.rect(0,0,wide,h,phasePalette[phase-1]);
  }
  c.globalAlpha=phaseFade;r.rect(0,0,wide,h,phasePalette[phase]);c.globalAlpha=1;
 }
 if(!q){c.restore();return;}
 const bright=Math.max(night,dusk*.67,phase>2?.65:phase===2?.65*phaseFade:0);
 if(bright>0){
  c.globalAlpha=bright;
  // Cast light from surviving lamps only. No fixtures or glows on rocks and pits.
  for(const o of g.supplyStations||[]){
   const p=r.project(o.x,o.z,70);
   light(r,p,Math.max(14,134*p.scale),'#ffe294');
  }
  for(const a of s?.fixtures||[]){
   if(a.broken||a.kind!=='lamp'||a.anchor&&s.structures.some(o=>o.id===a.anchor&&r.cutaways?.get(o)?.size)||phase===2&&a.seed%3!==1||phase===3)continue;
   const p=r.project(a.x+a.side*(a.anchor?14:25),a.z,a.h+2);
   light(r,p,Math.max(17,114*p.scale),phase>=4?'#ff8751':indoor?'#badfc7':'#ffcb70');
  }
  if(g.state.signalTower?.hp>0){
   const p=r.project(g.state.signalTower.x,g.state.signalTower.z,164);
   light(r,p,94*p.scale,phase>=4?'#ffbd76':'#a6ebc5');
  }
  // Flashes now come from the projected muzzle and hit artwork. A second
  // climate glow here would ignore the selected channel and contact height.
  c.globalAlpha=1;
 }
 // Both particle fields live through a transition. Coordinates use absolute
 // game time so banks and falling drops never teleport when the label changes.
 const count=Math.floor(wide*h/8000)*q;
 if(!indoor&&sky.rain>0){
  for(let i=0;i<count;i++){
   const amp=clamp(sky.rain*1.8-sample(i,363)*.8,0,1);
   if(!amp)continue;
   c.globalAlpha=amp;
   const y=(sample(i,1245)*h+t*(465+sample(i,432)*290))%(h+30);
   const x=(sample(i,778)*wide+wide*2-y*.28-r.camera.x*.11)%(wide+30);
   r.line({x,y},{x:x-4,y:y+13},i%3?'#c7e6ef54':'#c4d9e642',1);
   if(i%6===0){
    const a=(t*2+sample(i,49))%1;
    const wx=sample(i,83)*wide,wy=sample(i,923)*h;
    r.rect(wx-6*a,wy,12*a,1,'#b5dfec65');
    r.rect(wx-3*a,wy+2,6*a,1,'#b5dfec49');
   }
  }
 }
 for(const key of ['clouds','fog','sand']){
  if(!sky[key]||indoor&&key==='clouds')continue;
  c.globalAlpha=sky[key]*(indoor?.34:1);
  for(let i=0;i<q*(indoor?3:key==='fog'?13:7);i++){
   const size=wide*(indoor?.2:.09+sample(i,195)*.27);
   const wind=indoor?8:key==='sand'?100:16;
   const x=((sample(i,912)*wide+t*wind*(i%3+1)-r.camera.x*.11+wide*6)%(wide+2*size))-size;
   const y=sample(i,indoor?45:273)*h+Math.sin(t*.4+i)*22;
   cloudBank(r,x,y,size,key);
  }
  if(!indoor&&key==='sand')for(let i=0;i<count*.53;i++){
   const x=(sample(i,246)*wide+t*250+Math.sin(i)*t*40+wide*5)%(wide+12);
   const y=sample(i,543)*h+Math.sin(t*1.5+i)*10;
   r.rect(x,y,3+i%10,1+i%2,'#f7d39976');
  }
 }
 c.restore();
}
export function drawStandingOrder(r){
 const game=r.game,order=game.fieldSupport?.lastOrder;
 if(!order?.point||!order.count||game.time>=order.time+18||game.winner!=null)return;
 const {point,kind}=order;
 const target=kind==='focus'?game.combatants().find(a=>a.id===point.targetId&&a.hp>0&&a.state!=='wounded'&&detectable(game,a)):null;
 if(kind==='focus'&&!target)return;
 const {x,z}=target||point,col=target?'#ff936c':kind==='rescue'?'#92f4be':'#ffda81';
 const p=r.project(x,z);
 if(!visible(r,p,300))return;
 r.groundRing(x,z,target?Math.max(52,target.radius*1.6):135,col,col+'16');
 r.line(p,{x:p.x,y:p.y-46},col,2);
 r.poly([{x:p.x,y:p.y-46},{x:p.x+22,y:p.y-40},{x:p.x,y:p.y-33}],col);
}
