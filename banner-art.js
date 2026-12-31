import {bannerCoated,BANNER,mistVisionProgress} from './banner-rules.js';
import {bannerVehicleSize} from './banner-vehicles.js';
import {drawTruckDebris} from './truck-debris.js';
import {cloudStamp} from './grenade-art.js';
import {flashLight,sparkLight,tracerLight} from './battle-lighting.js';
import {lightInk} from './light-settings.js';

export async function loadBannerArt(readImage,base){
 const names=['rifle','heavy','rocket','flame','pk','runner','convoy','mist'];
 return Object.fromEntries(await Promise.all(names.map(async name=>[name,await readImage(new URL('banner/'+name+'.png',base))])));
}

export function drawBannerCard(c,assets,kind){
 const art=assets.bannerArt,models=assets.referenceGroundSources;
 function stamp(image,x,y,w,flip=false){
  if(!image)return;
  const h=Math.round(w*image.height/image.width);
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  c.drawImage(image,-Math.round(w/2),-Math.round(h/2),w,h);c.restore();
 }
 // Support icons are shown at half resolution. Downsample their high-res
 // originals once per menu opening so narrow sights and straps survive.
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(kind==='missile'){
  for(let i=0;i<BANNER.runners.count;i++){
   const front=i>=4;
   c.globalAlpha=front?1:.7;
   stamp(art.runner,(front?33:17)+(i%4)*36,front?50:25,front?47:38);
  }
 }else if(kind==='a10')stamp(models.RedTruck,80,38,133,true);
 else if(kind==='incendiary'){
  for(let i=0;i<3;i++)stamp(art.mist,72+(i%2)*18,17+i*19,94,i===1);
 }
 else if(kind==='tank')stamp(models['T-62'],80,38,153,true);
 else if(kind==='armor')stamp(models.Hyena,80,38,139,true);
 else if(kind==='steelFlood'){
  for(let i=0;i<3;i++)stamp(models['T-62'],28+52*i,23,52,true);
  for(let i=0;i<5;i++)stamp(models.Hyena,18+31*i,51,30,true);
 }
 c.restore();
}

const clip01=v=>Math.max(0,Math.min(1,v));

function wallWarning(r,s,ink,fill,label,preview=false){
 const {x,z,width,depth}=s,half=width/2,c=r.ctx;
 if(r.worldBoundsVisible&&!r.worldBoundsVisible(x,z,half,depth/2,0,0))return;
 c.save();
 const p=r.project(x,z),w=half*p.scale;
 const bank=c.createLinearGradient(p.x-w,p.y,p.x+w,p.y);
 bank.addColorStop(0,'#0000');bank.addColorStop(.17,fill);
 bank.addColorStop(.83,fill);bank.addColorStop(1,'#0000');
 r.groundRect(x,z,width,depth,bank);
 // Only the person choosing the location needs precise range markers.
 if(preview)for(const side of [-1,1]){
  const edge=x+side*half;
  for(let i=75;i<depth-30;i+=156){
   const mid=r.project(edge-side*45,i);
   if(mid.y<-60||mid.y>r.height+60)continue;
   r.line(r.project(edge-side*13,i-34),mid,ink,2);
   r.line(r.project(edge-side*13,i+34),mid,ink,2);
  }
 }
 if(label){
  const front=r.project(x,0),back=r.project(x,depth);
  const top=Math.max(80,front.y+24),bottom=Math.min(r.height-50,back.y-24);
  const y=Math.min(bottom,Math.max(top,r.height*.26));
  const cx=front.x+(back.x-front.x)*(y-front.y)/Math.max(1,back.y-front.y);
  c.font='bold 14px sans-serif';c.textAlign='center';c.textBaseline='middle';
  const size=Math.ceil(c.measureText(label).width/2)+13;
  const pos=Math.max(size+12,Math.min(r.width-size-12,Math.round(cx)));
  c.fillStyle='#122325ed';c.fillRect(pos-size,y-15,size*2,30);
  c.fillStyle=ink;c.fillRect(pos-size,y-15,3,30);c.fillRect(pos+size-3,y-15,3,30);
  c.fillText(label,pos,y);
 }
 c.restore();
}

export function drawBannerTarget(r,target){
 const blocked=target.rearBlocked;
 wallWarning(r,target,blocked?'#ff907e':'#dcee86',blocked?'#ee664333':'#aebd402e',
  blocked?'禁止覆盖敌方后方阵地':'迫击炮投放  ·  毒雾纵贯全图  /  预警 2.5 秒',true);
}

export function drawMistGround(r,s){
 if(s.phase!=='warning')return;
 const remaining=Math.max(0,s.warning-s.age),friendly=s.team===Number(r.game.config?.playerTeam);
 const label=(friendly?'友方毒雾 · 安全通行':'毒雾轰击')+'  /  '+remaining.toFixed(1)+' s';
 wallWarning(r,s,friendly?'#82e3f2':'#ffad76','#d6bc3939',label);
}

// Cache one smaller texture for the repeated banks, leaving the card art intact.
const mistTiles=new WeakMap();
function mistTile(image){
 if(!image||typeof OffscreenCanvas==='undefined')return image;
 if(!mistTiles.has(image)){
  const tile=new OffscreenCanvas(384,192),c=tile.getContext('2d');
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  // Colour the reusable sprite once. Preserve its translucent fringes.
  c.filter='saturate(150%) contrast(108%) brightness(94%)';
  c.drawImage(image,0,0,384,192);mistTiles.set(image,tile);
 }
 return mistTiles.get(image);
}

// Sample the same arc for the projectile, the projected nose and the trail.
// Projection changes with depth, so screen heading is not the world heading.
export function bannerMortarPoint(shell,age){
 const t=clip01((age-shell.launchAt)/(shell.landAt-shell.launchAt));
 const {origin,point,peak}=shell;
 return {x:origin.x+(point.x-origin.x)*t,z:origin.z+(point.z-origin.z)*t,h:(1-t)*(32+4*peak*t)};
}

function drawMistSalvo(r,s){
 const c=r.ctx,alpha=c.globalAlpha,ink=lightInk(r,'shellTracer');
 const step=r.effectParticleStep?.()??1;
 for(const shell of s.shells){
  if(!shell.launched||shell.landed||s.age<shell.launchAt||s.age>=shell.landAt)continue;
  const at=age=>{
   const v=bannerMortarPoint(shell,age);
   return r.project(v.x,v.z,v.h);
  };
  const p=at(s.age),k=p.scale,prev=at(s.age-.009),next=at(s.age+.009);
  const angle=Math.atan2(next.y-prev.y,next.x-prev.x);
  const flight=s.age-shell.launchAt;
  const tail=Math.min(flight,.19,350*(shell.landAt-shell.launchAt)/Math.max(1,Math.abs(shell.point.x-shell.origin.x)));
  const back=at(s.age-tail);
  if(Math.min(p.x,back.x)>r.width+50||Math.max(p.x,back.x)<-50||Math.min(p.y,back.y)>r.height+100||Math.max(p.y,back.y)<-100)continue;
  c.save();
  let a=p;
  for(let i=step;i<=12;i+=step){
   const b=at(s.age-tail*i/12),f=1-i/13;
   c.globalAlpha=alpha*f*.46*ink;
   r.line(b,a,'#dfdfb9',Math.max(1,k*(2+5*f)));
   c.globalAlpha=alpha*f*.92*ink;
   r.line(b,a,i<5?'#fff5a6':'#e5d6a1',Math.max(1,2*k));
   a=b;
  }
  tracerLight(r,at(s.age-tail*.3),p,2.35,alpha*.74,'gold',true,'shellTracer');
  c.globalAlpha=alpha;
  c.translate(Math.round(p.x),Math.round(p.y));c.rotate(angle);
  const size=Math.max(.72,k);c.scale(size,size);
  c.fillStyle='#171d1a';c.fillRect(-14,-4,24,8);c.fillRect(-8,-6,16,12);
  c.fillRect(9,-2,5,4);c.fillRect(-16,-6,5,12);
  c.fillStyle='#626d45';c.fillRect(-8,-4,16,8);
  c.fillStyle='#d5d9a0';c.fillRect(-7,-4,12,2);c.fillRect(7,-2,5,3);
  c.fillStyle='#dfeb60';c.fillRect(2,-4,3,8);c.fillRect(-15,-4,3,8);
  c.restore();
 }
}

const vapor=['#586032','#78803e','#99a34a','#bac956','#e6ed8e'];
export function drawMistImpact(r,e){
 const t=clip01(1-e.life/e.duration),p=r.project(e.x,e.z);
 const k=p.scale,c=r.ctx,alpha=c.globalAlpha;
 if(t>=1||p.x+295*k<0||p.x-295*k>r.width||p.y+170*k<0||p.y-330*k>r.height)return;
 const step=r.effectParticleStep?.()??1,seed=e.sourceId*1.76+e.index*13.5;
 const spread=rise(t),flare=clip01(1-3.8*t);
 c.save();c.imageSmoothingEnabled=false;
 // Yellow flash, dark thrown dirt and thick green lobes at the contact point.
 for(let i=0;i<14;i+=step){
  const a=i*2.4+seed,d=(85+92*Math.abs(Math.sin(seed+17*i)))*spread;
  const x=p.x+Math.cos(a)*d*k,y=p.y+(Math.sin(a)*d*.5-t*(60+96*Math.sin(a)**2))*k;
  const w=(28+spread*(92+91*Math.sin(seed+7*i)**2))*k;
  const {tile,pixels}=cloudStamp(i%5?vapor:dust,i%5);
  c.globalAlpha=alpha*(1-t)*.82;
  if(tile)c.drawImage(tile,Math.round(x-w*.5),Math.round(y-w*.43),Math.round(w),Math.round(w*.86));
  else for(const [u,v,color] of pixels){c.fillStyle=color;c.fillRect(x+(u-10)*w/21,y+(v-10)*w/25,w/21,w/25);}
  if(t<.62){
   const f=t/.62;
   const pos=v=>({x:p.x+k*159*Math.cos(a)*v,y:p.y-k*((80+125*Math.sin(seed+i)**2)*4*v*(1-v)+26*v*Math.sin(a))});
   const tip=pos(f),last=pos(Math.max(0,f-.092));
   c.globalAlpha=alpha*(1-f);
   r.line(last,tip,'#47362a',Math.max(2,4*k));r.line(last,tip,i%3?'#f3ec9b':'#ab833c',Math.max(1,2*k));
  }
 }
 if(flare){
  const glow=alpha*flare*lightInk(r,'blastLight');
  c.globalAlpha=glow;
  const {tile}=cloudStamp(spark,e.index%5),w=k*(72+80*(1-flare));
  if(tile)c.drawImage(tile,p.x-w*.54,p.y-w*.71,w*1.08,w);
  flashLight(r,'blastLight',p,230,glow);
 }
 c.restore();
}

export function drawBannerMist(r,s){
 if(s.phase==='warning')return drawMistSalvo(r,s);
 const age=s.age-s.warning,fade=clip01((s.endsAt+BANNER.mist.fade-s.age)/BANNER.mist.fade);
 if(age<0||!fade||r.worldBoundsVisible&&!r.worldBoundsVisible(s.x,s.z,s.width*.7,s.depth/2,-72,310))return;
 const art=mistTile(r.assets.bannerArt?.mist);
 if(!art)return;
 const c=r.ctx,step=r.effectParticleStep?.()??1;
 const spread=rise(age/.91),opacity=c.globalAlpha*fade*clip01(age*2.5);
 const rows=Math.ceil(s.depth/(step>1?175:136));
 const friendly=Number(r.game.config?.playerTeam)===s.team;
 const density=(friendly?.42:.60)*(step>1?1.18:1);
 // Reduce only the banks over the player so the vehicle and steering
 // markers remain legible. Fog-of-war tests still hide every hostile unit.
 const driver=r.game.player,local=driver&&Math.abs(driver.x-s.x)<s.width*.82?r.project(driver.x,driver.z,55):null;
 c.save();c.imageSmoothingEnabled=false;
 for(let row=0;row<=rows;row++){
  const z=row*s.depth/rows;
  if(r.worldBoundsVisible&&!r.worldBoundsVisible(s.x,z,s.width*.7,85,-80,295))continue;
  const drift=.034*Math.sin(row*.64+age*.75+s.id);
  // The banks start at each landed shell and merge into a continuous wall.
  const start=s.shells[Math.min(s.shells.length-1,Math.floor(row*s.shells.length/rows))].point;
  for(let i=0;i<4;i++){
   const seed=s.id*3.43+row*11.37+i*2.7;
   const dx=(i-1.5)*.207+drift+.04*Math.sin(age*.86+seed)+.019*Math.sin(seed*11);
   const x=start.x+spread*(s.x+s.width*dx-start.x);
   const depth=start.z+spread*(z+43*Math.cos(seed)-start.z);
   const p=r.project(x,depth,6+11*Math.sin(age+seed));
   const w=s.width*p.scale*(.28+.72*spread)*(.51+.065*Math.sin(seed*.36+age*.56));
   if(p.x+w/2<0||p.x-w/2>r.width)continue;
   const h=w*(.42+.09*Math.sin(age*.71+seed));
   let veil=1;
   if(local){
    const d=Math.hypot(p.x-local.x,(p.y-h*.3-local.y)*1.38);
    veil=.28+.72*clip01((d/w-.15)/.54);
   }
   c.globalAlpha=opacity*density*veil*(.94+.16*Math.cos(age*1.6+seed));
   c.save();c.translate(Math.round(p.x),Math.round(p.y));
   if((i+row)%2)c.scale(-1,1);
   c.drawImage(art,Math.round(-w*.5),Math.round(-h*.8),Math.round(w),Math.round(h));c.restore();
  }
  for(let i=0;i<12;i+=step){
   const seed=13*row+i+5*s.id,t=(age*.47+seed*.377)%1;
   const p=r.project(start.x+spread*(s.x-start.x+s.width*.46*Math.sin(seed*31.58)+21*t),start.z+spread*(z-start.z+75*Math.sin(seed*14.1)),135*t*spread);
   const k=Math.max(1,Math.round((seed%3+2)*p.scale));
   c.fillStyle=i%3?'#d6df77':'#f8fdad';c.globalAlpha=opacity*Math.sin(t*Math.PI)*.71;
   c.fillRect(Math.round(p.x),Math.round(p.y),k,k);
  }
 }
 c.restore();
}

// A personal sight cue follows the controlled enemy only. It is never drawn
// for the team that owns the wall or for a free spectator.
export function drawMistVision(r){
 if(!(r.game.state?.mistVisionUntil>r.game.time)||r.game.winner!=null)return;
 const u=r.game.player,t=mistVisionProgress(u,r.game.time);
 if(t>=1)return;
 const c=r.ctx,p=r.project(u.x,u.z,36);
 // Keep only a local cue for steering the controlled unit out of the fog.
 // The opening expands as vision returns, including after the wall expires.
 const radius=Math.max(72,p.scale*(u.bannerGas.vehicle?245:120))+t*t*Math.min(r.width,r.height)*.63;
 const growth=clip01((r.game.time-u.bannerGas.field.until+BANNER.mist.seconds)*3);
 c.save();c.translate(p.x,p.y);c.scale(1,.68);
 const shade=c.createRadialGradient(0,0,radius*.4,0,0,radius*2.15);
 shade.addColorStop(0,'#75891a0a');shade.addColorStop(.34,'#61761659');
 shade.addColorStop(.66,'#304317ac');shade.addColorStop(1,'#101d10e2');
 c.fillStyle=shade;c.globalAlpha*=growth*(1-t);c.fillRect(-p.x,-p.y/.68,r.width,r.height/.68);c.restore();
}

// Render this inside the visibility pass so an afflicted enemy stays hidden
// when it would normally leave sight. Flecks linger after leaving the wall.
export function drawBannerCoating(r,u){
 const t=r.game.time;
 if(!bannerCoated(u,t))return;
 const vehicle=u.bannerGas.vehicle,p=r.project(u.x,u.z,u.h||0),s=p.scale*bannerVehicleSize(u.referenceGroundModel),c=r.ctx;
 const fade=clip01((u.bannerGas.until-t)*2),base=c.globalAlpha*fade;
 const width=vehicle?u.kind==='tank'?336:255:36;
 c.save();
 for(let i=0;i<(vehicle?13:4);i++){
  const drift=(t*.78+i*.386+u.id*.201)%1;
  const dx=.46*width*Math.sin(i*13.25+u.id)+Math.sin(i+t*3)*6;
  const y=(vehicle?65:30)+drift*(vehicle?72:58)+Math.cos(i*7)*12;
  const k=Math.max(1,Math.round((vehicle?5:3)*s));
  const left=Math.round(p.x+s*dx),top=Math.round(p.y-s*y);
  c.globalAlpha=base*Math.sin(drift*Math.PI);
  c.fillStyle='#66742b';c.fillRect(left-k,top,k*3,k*2);
  c.fillStyle=i%2?'#e5ff75':'#c9e55a';c.fillRect(left,top-k,k,2*k);
 }
 c.restore();
}

const dust=['#635046','#82644f','#a5805e','#c29f73','#d5b58a'];
const hot=['#c4391c','#ec6324','#ff9d2d','#ffd360','#fff5b1'];
const spark=['#f68b2a','#fbbb31','#ffe477','#fff7ad','#fffdeb'];
const soot=['#302a2a','#3e3736','#51423f','#675047','#916653'];
const flame=['#922a1c','#b43a1c','#e75119','#ec8021','#ffcb42'];
const tau=2*Math.PI;
const rise=t=>1-(1-clip01(t))**3;

const burnt=['#322723','#4c3430','#734635','#ad572e','#e88537'];
const ash=['#363333','#49413d','#61554a','#7f6c58','#a89173'];
const coreSmoke=['#532820','#8e3521','#ba4a1f','#f78b2a','#ffd963'];

// The truck's second stage is a plume only. Hot exhaust rises up the centre
// and rolls over the rim while the dust ring spreads along the ground.
function drawTruckPlume(puff,noise,age,t,step,smoke,light){
 const life=clip01((age-.12)/.48)*clip01((1-t)*1.84)**1.65;
 if(!life)return;
 const climb=rise((age-.1)/1.95),fan=rise((age-.18)/1.5);
 const height=54+climb*339+94*t;
 const width=54+fan*173+52*t,drift=66*t*t;
 const roll=age*2.56,cool=clip01((age-.46)/1.14);
 const heat=clip01(1-(age-.32)/1.31);
 const haze=life*smoke;
 const stem=30+15*climb+19*t;
 const crown=(x,y,rx,ry,i,a,hotness)=>{
  const flare=heat*hotness;
  puff(x,y,rx,ry,burnt,i,haze*a*(1-cool*.8));
  puff(x,y,rx,ry,ash,i,haze*a*cool);
  if(flare>0)puff(x,y+ry*.16,rx*.89,ry*.85,coreSmoke,i,life*flare*light);
 };
 // Low rolling dust with a raised collar at the base of the column.
 for(let i=0;i<18;i+=step){
  const a=i*tau/18,dist=(80+128*fan)*(.72+.48*noise(1190+i)),size=(39+38*noise(1140+i))*(.6+climb);
  puff(Math.cos(a)*dist,Math.sin(a)*dist*.28-27*t,size*1.22,size*.6,dust,i,haze*(1-t)*.65);
 }
 for(let i=0;i<18;i+=step){
  const f=i/18,lift=t*t*(1-f);
  const radius=stem*(.73+1.06*(2*f-1)**2+.47*noise(1024+i));
  const x=drift*f+stem*(.34*Math.sin(f*8-roll)+.38*Math.cos(15*i+roll));
  const y=-height*(f+.24*lift)-radius*(1-f)*.5-7*Math.sin(12*i-roll);
  crown(x,y,radius,radius*(.52+.67*f),i,.84*(1-lift),.77-.33*f);
  const side=i%2?1:-1;
  const billow=radius*(.26+.35*noise(i+1250));
  puff(x+side*radius*.78,y+billow*.3,billow,billow*1.12,soot,i,haze*.68*(1-lift));
 }
 // The underside is darker. Cap billows move away from the column, curl
 // down and return underneath instead of expanding as a second fireball.
 for(let i=0;i<13;i+=step){
  const f=i/6-1;
  const w=39+50*noise(i+1259);
  puff(f*fan*145,3-31*(1-f*f)-44*t*t,w,w*.65,ash,i,haze*(1-t)*.78);
 }
 const cx=drift,cy=-height;
 crown(cx,cy,width*.99,width*.53,2,1,.89);
 for(let pass=0;pass<2;pass++){
  for(let i=0;i<=12;i+=step){
   const f=i/6-1,a=roll+noise(943+i)*2.8+pass*2.4;
   const x=cx+width*(f*.89+.066*Math.sin(a));
   const y=cy+width*((pass?.062:-.314)*(1-f*f)+.092*Math.cos(a)+.18*f*f+.09*noise(i+62));
   const radius=width*(.252+.17*noise(867+13*pass+i))*(1-.16*f*f);
   crown(x,y,radius,radius*(pass?.86:1.07),i+pass,.94,pass?.99:.64);
   const small=radius*(.26+noise(i+75)*.34);
   puff(x+radius*.6*Math.sin(a),y+radius*(pass?.47:-.74),small,small*.94,pass?soot:ash,i,haze*.59);
  }
 }
 // Slivers of light below the curled edge show through as the cap cools.
 for(let i=0;i<16;i+=step){
  const f=i/7.5-1;
  puff(cx+f*width*.89,cy+width*(.2+.16*f*f+.092*Math.cos(roll+i)),
   width*(.034+.094*noise(i+1212)),width*.074,hot,i,life*heat*light*.75);
 }
}

// A single simulation blast drives all lobes, debris and pressure waves.
// The truck has two delayed visual bursts. Neither causes a second hit.
export function drawBannerBlast(r,e){
 const heavy=e.truck,age=e.duration-e.life,t=age/e.duration,R=e.radius;
 if(t<0||t>=1||r.worldBoundsVisible&&!r.worldBoundsVisible(e.x,e.z,R*1.2,R*1.2,-80,R*1.67))return;
 const p=r.project(e.x,e.z),c=r.ctx,k=p.scale,step=r.effectParticleStep?.()??1;
 const base=c.globalAlpha,smoke=clip01((r.graphics?.smoke??2)*.5);
 const light=lightInk(r,'blastLight',.43),seed=e.sourceId|0;
 const noise=i=>{
  let x=Math.imul(seed+Math.imul(i,0x9e3779b1),0x85ebca6b);
  x=Math.imul(x^(x>>>16),0xc2b2ae35);return ((x^(x>>>13))>>>0)/4294967296;
 };
 const puff=(x,y,rx,ry,palette,n,a)=>{
  if(a<.02)return;
  const {tile,pixels}=cloudStamp(palette,n%5);
  const w=Math.max(2,Math.round(rx*2*k)),h=Math.max(2,Math.round(ry*2*k));
  const px=Math.round(p.x+x*k-w*.5),py=Math.round(p.y+y*k-h*.5);
  c.globalAlpha=base*clip01(a);
  if(tile)c.drawImage(tile,px,py,w,h);
  else for(const [i,j,color] of pixels){c.fillStyle=color;c.fillRect(px+i*w/21,py+j*h/21,w/21,h/21);}
 };
 const outer=rise(t/.31);
 c.save();c.imageSmoothingEnabled=false;
 if(t<.42){
  const count=heavy?36:24;
  for(let i=0;i<count;i++){
   const a=(i+noise(i)*.25)*tau/count,b=a+tau/count*.73;
   const radius=R*outer*(.95+.05*noise(i+33));
   const start=r.project(e.x+radius*Math.cos(a),e.z+radius*Math.sin(a));
   const end=r.project(e.x+radius*Math.cos(b),e.z+radius*Math.sin(b));
   c.globalAlpha=base*clip01(1-t/.42)**2*light;
   r.line(start,end,'#ffaf5870',k*(heavy?13:8));r.line(start,end,'#ffe3a3',k*(heavy?3:2));
   if(smoke&&i%step===0){
    const d=R*outer*(.62+noise(i+75)*.34),size=R*(.04+.092*noise(i+120))*(.4+outer);
    puff(Math.cos(a)*d,Math.sin(a)*d*.64-15*age,size*1.24,size*.51,dust,i,smoke*.64*clip01(age*16)*(1-t/.42));
   }
  }
 }
 // Soot rises behind the flame as the cloud cools and breaks apart.
 if(heavy)drawTruckPlume(puff,noise,age,t,step,smoke,light);
 else if(smoke&&t>.035){
  for(let i=0;i<10;i+=step){
   const a=i*2.4+noise(200+i);
   const d=R*rise(t/.55)*(.07+.31*noise(240+i)),h=R*(.17+.63*noise(272+i));
   const size=R*(.085+.095*noise(300+i))*(.4+1.24*rise(t/.62));
   puff(Math.cos(a)*d+R*t*.16,-e.h+Math.sin(a)*d*.48-h*t,size,size*1.08,soot,i,
    smoke*clip01((t-.035)*7)*clip01((1-t)*1.65)**2*.62);
  }
 }
 const bursts=heavy?[[0,0,0,1],[-.18,-.064,.09,.61],[.17,-.047,.15,.54]]:[[0,0,0,1]];
 for(const [offset,lift,delay,power] of bursts){
  const f=(age-delay)/(heavy?.86:.54);
  if(f<0||f>=1)continue;
  const x=offset*R,y=lift*R-e.h,h=rise(f*.85)*R*power*(heavy?.38:.33);
  const glow=clip01(1-f)*light;
  const radius=R*power*(.1+.195*rise(f/.48))*(1-.35*f)*(heavy?.76:1);
  const lobes=heavy?10:7;
  for(let i=0;i<lobes;i++){
   const a=i*2.4+noise(i+475),d=radius*(.47+.72*noise(362+i));
   const rx=x+Math.cos(a)*d,ry=y+Math.sin(a)*d*.78-h*(.45+noise(i+380)*.55);
   const size=radius*(.47+.54*noise(402+i))*(1-.25*f);
   puff(rx,ry,size,size*1.1,f<.33?hot:flame,i,clip01((1-f)*1.9));
   puff(rx,ry+size*.04,size*.65,size*.72,f<.32?spark:hot,i,glow*1.23);
  }
  puff(x,y-h*.46,radius*1.14,radius*(heavy?1.6:1.05),spark,1,clip01(1-f*1.67)*light);
  flashLight(r,'blastLight',{x:p.x+x*k,y:p.y+(y-h*.58)*k,scale:k},R*power*1.32,glow*glow);
 }
 if(heavy){
  c.globalAlpha=base;
  drawTruckDebris(r,e,age,step,light);
 }
 for(let i=0;i<(heavy?74:38);i+=step){
  const life=(heavy?1.38:.92)*(.52+noise(610+i)*.48),f=age/life;
  if(f>=1)continue;
  const dir=(noise(i+530)*2-1)*R,peak=R*(.11+noise(i+720)**2*(heavy?.55:.67));
  const at=v=>({x:p.x+dir*v*k,y:p.y-(e.h*(1-v)+peak*4*v*(1-v))*k});
  const tip=at(f),tail=at(Math.max(0,f-.054)),fade=clip01((1-f)*2.3);
  c.globalAlpha=base*fade;
  if(i%4===0){
   const size=Math.max(2,k*(heavy?9:5)*(.7+noise(i+800)));
   c.save();c.translate(Math.round(tip.x),Math.round(tip.y));c.rotate((i+5)*f);
   c.fillStyle='#2a2523';c.fillRect(-size,-size*.5,size*1.7,size);
   c.fillStyle='#ac6940';c.fillRect(-size,-size*.5,size*1.5,size*.32);c.restore();
  }else{
   r.line(tail,tip,'#ff812d99',k*4);r.line(tail,tip,f<.5?'#fff6ae':'#ffae4b',k*1.8);
   sparkLight(r,'blastLight',tail,tip,k,fade*.7,i);
  }
 }
 c.restore();
}
