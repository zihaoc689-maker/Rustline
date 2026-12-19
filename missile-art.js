// The missile and its warning share the simulation's actual time-based pose.
import {aceTrace,aceFlash} from './veterancy-art.js';
import {MISSILE_RULES,missilePose} from './missile-support.js';
import {flashLight,exhaustLight,sparkLight} from './battle-lighting.js';
import {lightInk} from './light-settings.js';
import {bradleyMissilePose} from './bradley-missiles.js';
import {missileSmokeAlpha,MISSILE_SMOKE_RULES,RAFALE_MISSILE_SMOKE_RULES,WZ10_ROCKET_SMOKE_RULES,WZ10_HEAVY_MISSILE_SMOKE_RULES} from './missile-smoke.js';
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const jitter=(seed,index)=>{const v=Math.sin((Number(seed)||0)*.711+index*19.371)*43758.5453;return v-Math.floor(v);};
const pixel=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,w),Math.max(1,h));};
export const MISSILE_VISUAL_STYLE=Object.freeze({airBodyScale:1.65,bradleyBodyScale:.8,smokeSamples:40,smokeStepSeconds:.02,smokeSeconds:.8,smokeMinAlpha:.168,smokeMaxAlpha:.462});

function connectedSmoke(previous,next,life,gap){
 return !!previous&&!!next&&previous.age<=life&&next.age<=life
  &&previous.emitterId===next.emitterId&&next.sampleAge-previous.sampleAge<gap;
}

function drawGuidedSmokeLink(r,before,from,to,after,color,width){
 const c=r.ctx,previousCap=c.lineCap;
 // Neighboring links share the same tangent at each particle. Fit a curve
 // through the samples so a plume can bend without visible segment corners.
 c.lineCap='round';c.lineWidth=Math.max(r.pixelStep??1,width);c.strokeStyle=color;
 c.beginPath();c.moveTo(from.x,from.y);
 c.bezierCurveTo(from.x+(to.x-before.x)/6,from.y+(to.y-before.y)/6,
  to.x-(after.x-from.x)/6,to.y-(after.y-from.y)/6,to.x,to.y);
 c.stroke();c.lineCap=previousCap;
}

export function drawIndependentMissileSmoke(r,particles=[]){
 const c=r.ctx,live=particles.filter(p=>p.life>0).sort((a,b)=>String(a.emitterId).localeCompare(String(b.emitterId))||a.sampleAge-b.sampleAge),sources=new Set();let previous=null,before=null,segments=0,minAlpha=1,maxAlpha=0;
 c.save();for(let i=0;i<live.length;i++){const particle=live[i],p=r.project(particle.x,particle.z,particle.h),alpha=missileSmokeAlpha(particle);sources.add(particle.emitterId);minAlpha=Math.min(minAlpha,alpha);maxAlpha=Math.max(maxAlpha,alpha);
  const guided=particle.kind==='rafaleMissile',wz10=particle.kind==='wz10Rocket',heavy=particle.kind==='wz10HeavyMissile';
  const custom=heavy?WZ10_HEAVY_MISSILE_SMOKE_RULES:guided?RAFALE_MISSILE_SMOKE_RULES:wz10?WZ10_ROCKET_SMOKE_RULES:null;
  const spread=(particle.size+particle.age*(custom?.GROWTH_PER_SECOND??MISSILE_SMOKE_RULES.GROWTH_PER_SECOND))*p.scale;
  const trailSeconds=custom?.CONNECTED_SECONDS??MISSILE_VISUAL_STYLE.smokeSeconds;
  const largestGap=custom?custom.STEP_SECONDS+.005:.031;
  const connected=connectedSmoke(previous?.particle,particle,trailSeconds,largestGap);
  if(connected){
   const color=guided?'#a7aaa1':'#82917c';
   c.globalAlpha=Math.min(alpha,previous.alpha)*.55;
   if((guided||heavy)&&typeof c.bezierCurveTo==='function'){
    const next=live[i+1];
    const after=connectedSmoke(particle,next,trailSeconds,largestGap)?r.project(next.x,next.z,next.h):p;
    drawGuidedSmokeLink(r,before??previous.p,previous.p,p,after,color,spread);
   }else r.line(previous.p,p,color,spread);
   segments++;
  }
  const outer=particle.id%2?'#9ba38f':'#778771';
  const core=particle.id%2?'#c4c7ae':'#adb89e';
  c.globalAlpha=alpha;r.rect(p.x-spread,p.y-spread*.62,spread*2,spread*1.24,outer);
  c.globalAlpha=alpha*.65;r.rect(p.x-spread*.62,p.y-spread*.42,spread*1.25,spread*.84,core);
  before=connected?previous.p:null;
  previous={particle,p,alpha};
 }c.restore();return {particles:live.length,segments,sources:sources.size,minAlpha:live.length?minAlpha:0,maxAlpha};
}

export function drawMissileGround(r,s,selecting=false){
 const c=r.ctx,radius=s.radius??MISSILE_RULES.BLAST_RADIUS,age=s.age??0,warning=missilePose(s,age).phase==='warning',color=selecting?'#ead18b':s.team===1?'#e9a16a':'#74cee0',pulse=.55+.25*Math.sin((r.clock??age)*9);
 c.save();r.groundRing(s.x,s.z,radius,color,warning||selecting?`rgba(214,158,70,${pulse*.1})`:'#a77e3b0b');r.groundRing(s.x,s.z,radius*.82,color+'77');
 for(const side of [-1,1]){r.line(r.project(s.x+side*30,s.z),r.project(s.x+side*12,s.z),color,2);r.line(r.project(s.x,s.z+side*30),r.project(s.x,s.z+side*12),color,2);}
 const p=r.project(s.x,s.z-radius,12);c.fillStyle=color;c.font='bold 11px Consolas';c.textAlign='center';c.fillText(selecting?'空对地导弹 · 单发':warning?'导弹锁定 '+Math.max(1,Math.ceil(MISSILE_RULES.WARNING_SECONDS-age))+'s':s.impacted?'导弹命中':'导弹俯冲',r.snap(p.x),r.snap(p.y-8));c.restore();
 return {radius,warning,selecting};
}

export function drawMissile(r,s){
 const pose=missilePose(s);if(!pose.visible)return null;
 const c=r.ctx,tip=r.project(pose.x,pose.z,pose.h),target=r.project(s.x,s.z,0),angle=Math.atan2(target.y-tip.y,target.x-tip.x),scale=tip.scale*MISSILE_VISUAL_STYLE.airBodyScale;
 c.save();
 c.globalAlpha=1;c.translate(r.snap(tip.x),r.snap(tip.y));c.rotate(angle);c.scale(scale,scale);
 const q=(...args)=>pixel(c,...args),flicker=(((s.age??0)*45)|0)%2;
 // Tail flame, distinct cruciform fins, layered olive casing and pointed nose.
 exhaustLight(r,tip,angle,29*scale,38*scale);
 c.globalAlpha=lightInk(r,'exhaustLight',0);
 q(-48-flicker*7,-3,27+flicker*7,6,'#c96a34');q(-40-flicker*4,-2,24+flicker*4,4,'#f3b85a');q(-32,-1,18,2,'#fff0b3');
 c.globalAlpha=1;
 q(-23,-5,31,10,'#182b2d');q(-21,-4,27,8,'#66775c');q(-20,-4,25,2,'#d4d3a4');q(-20,2,25,2,'#3c5248');
 q(-19,-11,7,6,'#3a5147');q(-17,-10,4,6,'#9aab83');q(-19,5,7,6,'#344c42');q(-17,5,4,4,'#7a8e6f');
 q(-11,-5,3,10,'#d0bc7f');q(-4,-4,8,8,'#bdc8a6');q(4,-3,5,6,'#dce1b9');q(9,-2,4,4,'#f0e8bd');q(13,-1,3,2,'#e5c990');q(-21,-2,3,4,'#eff1c8');
 c.restore();return {...pose,screenTip:tip,angle,smokeManaged:true,bodyScale:MISSILE_VISUAL_STYLE.airBodyScale};
}

/** Vehicle missiles use their own live world trajectory, independently of the parent vehicle. */
export function drawBradleyMissile(r,s){
 const pose=bradleyMissilePose(s);if(!pose.visible)return null;
 const c=r.ctx,tip=r.project(pose.x,pose.z,pose.h),ahead=r.project(pose.x+pose.vx*.02,pose.z+pose.vz*.02,pose.h+pose.vh*.02),angle=Math.atan2(ahead.y-tip.y,ahead.x-tip.x),scale=tip.scale*MISSILE_VISUAL_STYLE.bradleyBodyScale;
 if(s.ace){
  const back=d=>({x:tip.x-d*scale*Math.cos(angle),y:tip.y-d*scale*Math.sin(angle)});
  aceTrace(r,back(67),back(18),4*scale,1,'exhaustLight');
  if(s.age<.16)aceFlash(r,r.project(s.originX,s.originZ,s.originH),angle,55*scale,1-s.age/.16);
 }
 c.save();
 c.globalAlpha=1;c.translate(r.snap(tip.x),r.snap(tip.y));c.rotate(angle);c.scale(scale,scale);
 const q=(...args)=>pixel(c,...args),flicker=(((s.age??0)*50)|0)%2;
 exhaustLight(r,tip,angle,27*scale,35*scale);
 c.globalAlpha=lightInk(r,'exhaustLight',0);
 q(-43-flicker*6,-3,25+flicker*6,6,'#b96432');q(-36-flicker*3,-2,23+flicker*3,4,'#f3b85a');q(-28,-1,15,2,'#fff0b3');
 c.globalAlpha=1;
 q(-23,-4,30,8,'#192d2d');q(-21,-3,27,6,'#7c8668');q(-20,-3,25,2,'#d8d5ab');q(-20,2,25,1,'#455b4a');
 q(-20,-9,7,5,'#3f5748');q(-18,-8,4,4,'#b5be96');q(-20,4,7,5,'#3a5143');q(-18,4,4,4,'#8c9f79');
 q(-10,-4,3,8,'#d1c080');q(-3,-3,8,6,'#c8ceaa');q(5,-2,6,4,'#e5e5bc');q(11,-1,4,2,'#ece3b0');c.restore();
 return {...pose,screenTip:tip,angle,smokeManaged:true,bodyScale:MISSILE_VISUAL_STYLE.bradleyBodyScale,kind:'bradleyMissile'};
}

function puff(r,x,z,h,size,colors,heightScale=1){
 const p=r.project(x,z,h),u=p.scale,sizeX=size*u,sizeY=sizeX*.74*heightScale,c=r.ctx;
 // Stepped rows retain the established pixel silhouette rather than blurred circles.
 for(const [ix,iy,w,d,color]of [[-.30,-.52,.62,.22,colors[0]],[-.46,-.31,.94,.27,colors[0]],[-.54,-.06,1.08,.32,colors[1]],[-.40,.24,.82,.25,colors[2]],[-.23,.46,.49,.15,colors[2]]]){
  c.fillStyle=color;r.rect(p.x+ix*sizeX,p.y+iy*sizeY,w*sizeX,d*sizeY,color);
 }
}

function impactRing(r,e,altitude){
 const project=altitude>0?(x,z)=>r.project(x,z,altitude):undefined;
 return (radius,stroke,fill)=>r.groundRing(e.x,e.z,radius,stroke,fill,project);
}

function drawWz10HeavyMissileBlast(r,e,t,radius){
 const c=r.ctx,extent=radius/300,seed=e.projectileId??e.sourceId??17,expansion=1-(1-t)**3.8;
 const point=(angle,d,h=0)=>({x:e.x+Math.cos(angle)*d,z:e.z+Math.sin(angle)*d,h});
 const altitude=e.h??0,ring=impactRing(r,e,altitude);
 const cloud=(angle,d,h,size,colors)=>{const p=point(angle,d,h);puff(r,p.x,p.z,altitude+p.h,size,colors);};
 const shockRadius=radius*(.12+expansion*1.09);
 c.save();
 if(altitude<=0){
  c.globalAlpha=(1-t)*.67;
  const scar=Array.from({length:16},(_,i)=>{
   const {x,z}=point(i*TAU/16,radius*(.24+jitter(seed,i)*.10));return r.project(x,z,0);
  });
  r.poly(scar,'#292923','#766044');
 }
 if(t<.57){
  const wave=1-t/.57;
  c.globalAlpha=wave*.98;ring(shockRadius,'#ffe6ad','#e98b3e1a');
  c.globalAlpha=wave*.64;ring(shockRadius*.91,'#f8ad66');
  c.globalAlpha=wave*.56;ring(shockRadius*1.04,'#c5ccc0');
 }
 for(let i=0;i<16;i++){
  const angle=(i+.22*jitter(seed,44+i))*TAU/16,d=radius*(.12+expansion*(.48+jitter(seed,69+i)*.32));
  c.globalAlpha=clamp(t*8)*(1-t)*.7;
  cloud(angle,d,(10+t*25)*extent,(39+jitter(seed,90+i)*22+t*43)*extent,['#c8a37c','#8b7761','#5a5546']);
 }
 let fireballs=0,smokePuffs=0;
 if(t<.62){
  for(let i=0;i<11;i++){
   const angle=i*TAU/11,d=radius*(.06+expansion*(.12+jitter(seed,123+i)*.25)),h=(33+Math.sin(t*4.6)*(47+i%4*15))*extent;
   const size=(70+jitter(seed,141+i)*34+Math.sin(t*5)*63)*extent;
   c.globalAlpha=clamp((.62-t)*3.5)*.92;cloud(angle,d,h,size,['#7e3828','#c1532c','#9d3e28']);
   c.globalAlpha=clamp((.54-t)*3.4)*.96;cloud(angle,d*.74,h+9*extent,size*.79,['#ec8a37','#ffb04f','#d9692b']);
   c.globalAlpha=clamp((.36-t)*4.1)*.94;cloud(angle,d*.47,h+20*extent,size*.54,['#fff4c1','#ffde80','#ffaa47']);
   fireballs++;
  }
 }
 if(t<.17){
  const p=r.project(e.x,e.z,altitude>0?altitude:76*extent),s=p.scale*extent,flare=1-t/.17;
  c.globalAlpha=flare*.84;r.rect(p.x-98*s,p.y-8*s,196*s,16*s,'#ffd48b');r.rect(p.x-11*s,p.y-78*s,22*s,156*s,'#ffd48b');
  r.rect(p.x-49*s,p.y-30*s,98*s,60*s,'#fff7ce');
  c.globalAlpha=flare;r.rect(p.x-29*s,p.y-23*s,58*s,46*s,'#fffdeb');
 }
 if(t>.10){
  for(let i=0;i<22;i++){
   const rise=clamp((t-.1)/.9),angle=i*2.399963+seed*.1,d=radius*(.08+rise*.26)*(jitter(seed,174+i)*.73+.39);
   const h=(68+rise*(90+i%5*30))*extent,size=radius*(.14+rise*.19)*(.72+jitter(seed,199+i)*.46);
   c.globalAlpha=clamp(rise*4)*(1-t)*(.72+i%3*.08);
   cloud(angle,d,h,size,i%2?['#585049','#3c413a','#2b3432']:['#77644e','#554c3f','#3c3931']);
   smokePuffs++;
  }
 }
 for(let i=0;i<32;i++){
  const angle=i*2.399963+seed*.14,d=radius*expansion*(.39+jitter(seed,233+i)*.68),h=Math.sin(t*Math.PI)*(83+jitter(seed,277+i)*140)*extent;
  const {x,z}=point(angle,d),p=r.project(x,z,altitude+h),size=(2+i%4)*p.scale*extent;
  if(t<.49){
   const stem=point(angle,Math.max(0,d-(18+jitter(seed,318+i)*37)*extent));
   const tail=r.project(stem.x,stem.z,altitude+h*.88);
   sparkLight(r,'blastLight',tail,p,p.scale,1-t/.49,i);
   c.globalAlpha=(1-t/.49)*.97;r.line(tail,p,i%2?'#ffe39a':'#f78d46',Math.max(1,size*.68));
  }
  c.globalAlpha=(1-t)*.87;r.rect(p.x,p.y,size*1.76,size,i%4?'#675045':'#e3ab65');
 }
 c.restore();return {expired:false,style:'wz10HeavyMissile',t,shockRadius,fireballs,smokePuffs,debris:32,dustPuffs:16};
}

/** A staged flash, pressure front, billowing fire and smoke replace the old barrage sprite. */
export function drawMissileBlast(r,e){
 const duration=e.duration??MISSILE_RULES.EFFECT_SECONDS,life=e.life??duration;if(life<=0)return {expired:true,fireballs:0,smokePuffs:0,debris:0};
 const t=clamp(1-life/duration),radius=e.radius??MISSILE_RULES.BLAST_RADIUS;
 flashLight(r,'blastLight',r.project(e.x,e.z,e.h||radius*.15),Math.min(255,radius*.82),Math.max(0,1-t/.46)**1.6);
 if(e.weapon==='WZ10_HeavyMissile')return drawWz10HeavyMissileBlast(r,e,t,radius);
 const extent=radius/300,c=r.ctx,seed=e.sourceId??e.id??17,expansion=1-Math.pow(1-t,3),shockRadius=radius*(.12+expansion*1.02);
 const altitude=e.h??0,ring=impactRing(r,e,altitude);
 c.save();
 // Only contact with the ground paints a surface mark.
 if(altitude<=0){
  c.globalAlpha=(1-t)*.58;const scar=[];
  for(let i=0;i<12;i++){const a=i*TAU/12,d=radius*(.22+jitter(seed,i)*.07);scar.push(r.project(e.x+Math.cos(a)*d,e.z+Math.sin(a)*d,0));}
  r.poly(scar,'#1d2925','#5a513b');
 }
 c.globalAlpha=Math.pow(1-t,1.55)*.84;ring(shockRadius,'#e2cd97','#a68a4b13');ring(shockRadius*.88,'#8d805f99');
 // The low cloud rolls out around the pressure front.
 for(let i=0;i<12;i++){const angle=i*TAU/12,d=radius*(.08+expansion*(.42+jitter(seed,30+i)*.32));c.globalAlpha=Math.sin(Math.PI*Math.min(1,t*1.15))*(1-t)*.57;puff(r,e.x+Math.cos(angle)*d,e.z+Math.sin(angle)*d,altitude+(9+Math.sin(t*Math.PI)*24)*extent,(42+t*52)*extent,['#b3a37b','#8c8267','#6c725c']);}
 let fireballs=0,smokePuffs=0;
 if(t<.62){
  const rise=Math.sin(Math.min(1,t*1.55)*Math.PI),bodyHeight=e.airToGround?1.35:1;
  const size=radius*(.24+.15*Math.sin(Math.min(1,t*2.7)*Math.PI));
  for(let i=0;i<9;i++){
   const angle=i*TAU/9,d=radius*(.025+.19*expansion)*(.6+jitter(seed,50+i)*.4);
   const tier=i%3,lift=e.airToGround?1.32+tier*.28:1;
   const h=(20+(rise*72+tier*14)*lift)*extent;
   c.globalAlpha=clamp((.62-t)/.34)*.94;
   puff(r,e.x+Math.cos(angle)*d,e.z+Math.sin(angle)*d,altitude+h,size,['#ab582d','#e18a3e','#9d4f2b'],bodyHeight);
   c.globalAlpha=clamp((.45-t)/.32)*.95;
   puff(r,e.x+Math.cos(angle)*d*.5,e.z+Math.sin(angle)*d*.5,altitude+h+13*extent*bodyHeight,size*.63,['#ffe1a0','#ffc469','#ef9a40'],bodyHeight);
   fireballs++;
  }
 }
 // An early overpressure flash clears quickly, leaving the darker rolling body.
 if(t<.16){const p=r.project(e.x,e.z,altitude>0?altitude:55*extent),s=p.scale*extent,a=(1-t/.16)*.85;c.globalAlpha=a;r.rect(p.x-70*s,p.y-7*s,140*s,14*s,'#fff0ba');r.rect(p.x-9*s,p.y-58*s,18*s,116*s,'#fff0ba');r.rect(p.x-30*s,p.y-26*s,60*s,52*s,'#fff7ce');}
 if(t>.09){
  const rise=clamp((t-.09)/.91);
  for(let i=0;i<18;i++){const angle=i*2.399963+seed*.1,d=radius*(.055+rise*.23)*(jitter(seed,100+i)*.8+.25),h=(45+rise*(90+(i%4)*30))*extent,size=radius*(.17+rise*.17)*( .7+jitter(seed,130+i)*.45);c.globalAlpha=Math.min(1,rise*5)*(1-t)*(.72+(i%2)*.12);
   puff(r,e.x+Math.cos(angle)*d+rise*25*extent,e.z+Math.sin(angle)*d,altitude+h,size,i%2?['#566255','#35483e','#293d35']:['#79745a','#4d5545','#34483b']);smokePuffs++;
  }
 }
 // Fixed-count fragments arc outward and fall without random state or persistent allocations.
 for(let i=0;i<24;i++){const angle=i*2.399963+seed*.13,speed=.35+jitter(seed,200+i)*.65,d=radius*expansion*speed,h=Math.sin(t*Math.PI)*(60+jitter(seed,230+i)*135)*extent,p=r.project(e.x+Math.cos(angle)*d,e.z+Math.sin(angle)*d,altitude+h),size=(2+(i%3))*p.scale*extent;c.globalAlpha=(1-t)*.88;r.rect(p.x,p.y,size*1.8,size,i%4?'#7a7354':'#e6b16a');}
 c.restore();return {expired:false,t,shockRadius,fireballs,smokePuffs,debris:24,dustPuffs:12};
}
