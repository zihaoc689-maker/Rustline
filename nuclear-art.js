import {plume,drawScorch} from './nuclear-plume.js';
import {lightGain} from './light-settings.js';
import {fireLight} from './battle-lighting.js';
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const noise=(seed,i)=>{const n=Math.sin((Number(seed)||0)*.719+i*17.31)*43758.5453;return n-Math.floor(n);};
export const NUCLEAR_VISUAL_STYLE=Object.freeze({
 duration:26,expansionSeconds:.35,
 fireHoldSeconds:4,fireEndSeconds:12,
 cloudHoldSeconds:10,cloudEndSeconds:26,
 dustHoldSeconds:7,dustEndSeconds:24,
 flashHoldSeconds:.12,flashFadeSeconds:1.5,flashSeconds:1.62,flashMaxAlpha:1,
 cloudMaxAlpha:.64,firePuffs:14,capPuffs:22,stemPuffs:12,dustPuffs:20,debris:32,
});
const smooth=v=>{const t=clamp(v);return t*t*(3-2*t);};
const fadeAfter=(age,hold,end)=>1-smooth((age-hold)/(end-hold));

export function nuclearVisualPhase(e){
 const a=NUCLEAR_VISUAL_STYLE,duration=e.duration??a.duration,life=e.life??duration,age=Math.max(0,duration-life),expired=life<=0||duration<=0;
 return {expired,age,t:clamp(age/duration),expansion:1-Math.pow(1-clamp(age/a.expansionSeconds),3),fire:expired?0:fadeAfter(age,a.fireHoldSeconds,a.fireEndSeconds),cloud:expired?0:fadeAfter(age,a.cloudHoldSeconds,a.cloudEndSeconds),dust:expired?0:fadeAfter(age,a.dustHoldSeconds,a.dustEndSeconds),rise:smooth((age-.13)/4.25),core:fadeAfter(age,1.1,5.3),skirt:1-(1-clamp(age/2.7))**3,drift:smooth((age-2)/22),shock:expired?0:fadeAfter(age,.8,2.8),debris:expired?0:fadeAfter(age,.7,2.6)};
}

export function nuclearFlashAlpha(e){
 if(e?.type!=='nuclearExplosion'||!(e.life>0))return 0;
 const age=Math.max(0,(e.duration??NUCLEAR_VISUAL_STYLE.duration)-e.life),a=NUCLEAR_VISUAL_STYLE;
 return age<=a.flashHoldSeconds?1:clamp(1-(age-a.flashHoldSeconds)/a.flashFadeSeconds);
}

const RIM_SEGMENTS = 32;
const CRACKS = 18;
const EJECTA = 28;
const craterCache = new WeakMap();

const GROUND = {
 scatter: ['#4c493e', '#5b5142', '#6b5a47', '#7a6750', '#8b7458'],
 outerWall: ['#3b3831', '#534737', '#64533e', '#7b6549', '#957956'],
 innerWall: ['#302b28', '#433630', '#564336', '#6c5440', '#876950'],
 strata: ['#282a26', '#38332c', '#4b4035', '#5b493a', '#755c45'],
 rubble: ['#534c3d', '#675846', '#7e6a53', '#91785b', '#a28a68'],
};

function craterGeometry(e) {
 const cached = craterCache.get(e);
 if (cached) return cached;
 const seed = e.seed ?? e.sourceId ?? e.id ?? 17;
 const radius = e.radius ?? 520;
 const depth = e.depth ?? 36;
 const at = (angle, fraction, height, zFraction = .77) => ({
  x: e.x + Math.cos(angle) * radius * fraction,
  z: e.z + Math.sin(angle) * radius * fraction * zFraction,
  h: height,
 });

 const jaggedness = Array.from({length: RIM_SEGMENTS}, (_, i) => {
  const angle = i * TAU / RIM_SEGMENTS;
  return 1 + .065 * Math.sin(angle * 3 + seed) + .043 * Math.cos(angle * 5) + .067 * (noise(seed, i) - .5);
 });
 const ring = (fraction, height, scatter = .04) => jaggedness.map((jag, i) => {
  const angle = i * TAU / RIM_SEGMENTS;
  const offset = (noise(seed, 40 + i) - .5) * scatter;
  return at(angle, fraction * jag + offset, height + (noise(seed, 90 + i) - .5) * 9);
 });

 const cracks = Array.from({length: CRACKS}, (_, i) => {
  const angle = i * TAU / CRACKS + (noise(seed, 140 + i) - .5) * .22;
  const length = .16 + noise(seed, 180 + i) * .29;
  const start = .90 + noise(seed, 220 + i) * .12;
  const bend = (noise(seed, 260 + i) - .5) * .13;
  const mid = at(angle + bend, start + length * .52, 1);
  return {
   from: at(angle, start, 1),
   bend: at(angle - bend * .6, start + length * .25, 1),
   mid,
   tip: at(angle + bend * .3, start + length, 1),
   branch: i % 3 !== 1 ? at(angle + bend + (i % 2 ? -.10 : .10), start + length * .87, 1) : null,
   thickness: 4 + noise(seed, 300 + i) * 8,
  };
 });

 const rocks = Array.from({length: EJECTA}, (_, i) => {
  const angle = i * 2.399963 + seed * .15;
  const distance = i % 4 === 0 ? .15 + noise(seed, 350 + i) * .44 : .84 + noise(seed, 350 + i) * .39;
  return {
   point: at(angle, distance, distance < .61 ? -depth : 2),
   size: 4 + noise(seed, 390 + i) * 15,
   shape: noise(seed, 430 + i),
   tone: i % GROUND.rubble.length,
  };
 });

 const grain = Array.from({length: 74}, (_, i) => {
  const angle = i * 2.399963 + seed * .34;
  const fraction = i < 38 ? .22 + noise(seed, 500 + i) * .43 : .77 + noise(seed, 500 + i) * .40;
  return {
   point: at(angle, fraction, i < 38 ? -depth : 2),
   width: 6 + noise(seed, 610 + i) * 23,
   tone: i % 4,
  };
 });

 const geometry = {
  seed, radius, depth, cracks, rocks, grain,
  ash: ring(1.32, -2, .16),
  ground: ring(1.09, 0, .09),
  ridge: ring(.97, 17, .045),
  lip: ring(.82, 7, .08),
  shelf: ring(.66, -depth * .55, .06),
  floor: ring(.51, -depth, .10),
 };
 craterCache.set(e, geometry);
 return geometry;
}

function drawWall(r, outer, inner, colors, seed, bias = 0) {
 for (let i = 0; i < RIM_SEGMENTS; i++) {
  const next = (i + 1) % RIM_SEGMENTS;
  const angle = i * TAU / RIM_SEGMENTS;
  const light = .48 + Math.cos(angle - 3.9) * .29 + (noise(seed, i) - .5) * .23 + bias;
  const tone = Math.floor(clamp(light, 0, .999) * colors.length);
  r.poly([outer[i], outer[next], inner[next], inner[i]], colors[tone]);
 }
}

function projectPoint(r, point) {
 return r.project(point.x, point.z, point.h);
}

function drawCrack(r, crack) {
 const a = projectPoint(r, crack.from);
 const b = projectPoint(r, crack.bend);
 const c = projectPoint(r, crack.mid);
 const d = projectPoint(r, crack.tip);
 const width = crack.thickness * a.scale;
 r.line(a, b, '#75604a', width + 2);
 r.line(b, c, '#594c3b', width + 1);
 r.line(a, b, '#272b26', width);
 r.line(b, c, '#30312a', width * .75);
 r.line(c, d, '#424033', width * .48);
 if (crack.branch) r.line(c, projectPoint(r, crack.branch), '#474333', width * .44);
}

function drawRock(r, rock) {
 const p = projectPoint(r, rock.point);
 const w = Math.max(1, rock.size * p.scale);
 const h = w * (.52 + rock.shape * .29);
 r.rect(p.x - w * .64, p.y + h * .08, w * 1.7, h * .5, '#242a2666');
 r.poly([
  {x: p.x - w * .76, y: p.y + h * .19}, {x: p.x - w * .47, y: p.y - h * .60},
  {x: p.x + w * .29, y: p.y - h * .74}, {x: p.x + w * .81, y: p.y - h * .16},
  {x: p.x + w * .57, y: p.y + h * .31}, {x: p.x - w * .34, y: p.y + h * .46},
 ], GROUND.rubble[rock.tone]);
 r.line({x: p.x - w * .47, y: p.y - h * .60}, {x: p.x + w * .29, y: p.y - h * .74}, '#b39c78', 1);
}

/** The persistent crater is an illustration in the ground layer. */
export function drawNuclearCrater(r, e) {
 const geometry = craterGeometry(e);
 const {seed, radius, depth} = geometry;
 const projectRing = points => points.map(point => projectPoint(r, point));
 const ground = projectRing(geometry.ground);
 const ridge = projectRing(geometry.ridge);
 const lip = projectRing(geometry.lip);
 const shelf = projectRing(geometry.shelf);
 const floor = projectRing(geometry.floor);

 const ctx = r.ctx;
 ctx.save();
 ctx.globalAlpha = .35;
 r.poly(projectRing(geometry.ash), '#2d2a26');
 ctx.globalAlpha = .78;
 r.poly(ground, '#4b4335', '#6b5b45');
 ctx.globalAlpha = 1;
 for (const crack of geometry.cracks) drawCrack(r, crack);

 r.poly(ridge, '#4b3d31');
 drawWall(r, ground, ridge, GROUND.scatter, seed + 2);
 drawWall(r, ridge, lip, GROUND.outerWall, seed + 5, .07);
 drawWall(r, lip, shelf, GROUND.innerWall, seed + 9, -.05);
 drawWall(r, shelf, floor, GROUND.strata, seed + 11, -.06);
 r.poly(floor, '#2c2826', '#43352d');
 drawScorch(r,r.project(e.x,e.z,0),radius);

 for (let i = 0; i < RIM_SEGMENTS; i++) {
  const next = (i + 1) % RIM_SEGMENTS;
  if (i % 5 !== 0) {
   r.line(ridge[i], ridge[next], i < RIM_SEGMENTS / 2 ? '#79654d' : '#ac8e65', 2);
   r.line(shelf[i], shelf[next], i % 3 ? '#695140' : '#392f29', 1.25);
  }
  if (i % 3 === 1) {
   r.line(lip[i], shelf[i], '#302a27', 2);
   r.line(shelf[i], floor[(i + 1) % RIM_SEGMENTS], '#3c332c', 1);
  }
 }

 const grit = ['#211f20', '#3f3630', '#64533f', '#76614b'];
 for (const fleck of geometry.grain) {
  const p = projectPoint(r, fleck.point);
  r.rect(p.x, p.y, fleck.width * p.scale, Math.max(1, fleck.width * p.scale * .18), grit[fleck.tone]);
 }
 for (const rock of geometry.rocks) drawRock(r, rock);

 ctx.restore();
 return {radius, depth, rimSegments: RIM_SEGMENTS, cracks: CRACKS, ejecta: EJECTA, physical: false};
}

const glows=new Map();
function glow(r,x,y,rx,ry,alpha,hot=false){
 if(alpha<=.001||rx<1||ry<1||!r.ctx.drawImage||typeof OffscreenCanvas==='undefined')return;
 let stamp=glows.get(hot);
 if(!stamp){
  stamp=new OffscreenCanvas(128,128);
  const c=stamp.getContext('2d');
  if(!c?.createRadialGradient)return;
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,hot?'#ffffda':'#ffb95e');
  g.addColorStop(.24,hot?'#ffda6ad8':'#ff922798');
  g.addColorStop(.55,hot?'#ff892656':'#eb47132e');
  g.addColorStop(1,'#d0320800');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  stamp=stamp.transferToImageBitmap?.()??stamp;
  glows.set(hot,stamp);
 }
 const c=r.ctx;
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=clamp(alpha);
 c.drawImage(stamp,x-rx,y-ry,2*rx,2*ry);c.restore();
}

// Fragments are projected at their current and slightly earlier positions so
// trails follow the descending arc all the way back to the ground.
function fragments(r,e,p,s,seed,q){
 const count=NUCLEAR_VISUAL_STYLE.debris;
 if(p.debris<=0)return 0;
 let drawn=0;
 for(let i=0;i<count;i++){
  if(q===0&&i%2)continue;
  const angle=i*2.399963+seed*.13,flight=1.2+noise(seed,615+i)*1.4;
  const travel=clamp(p.age/flight);
  if(travel>=1)continue;
  const range=(320+noise(seed,620+i)*730)*s,high=(70+noise(seed,670+i)*360)*s;
  const point=u=>{
   const dist=range*u*(1.4-.4*u);
   return r.project(e.x+Math.cos(angle)*dist,e.z+Math.sin(angle)*dist,high*4*u*(1-u));
  };
  const head=point(travel),tail=point(Math.max(0,travel-.067)),size=Math.max(1,(2+i%4)*head.scale);
  r.ctx.globalAlpha=p.debris*(1-travel**5)*.84;
  r.line(tail,head,'#fa8535',size*.66);
  r.rect(head.x-size*.5,head.y,size*1.27,size,'#fff0ac');
  drawn++;
 }
 return drawn;
}

function embers(r,e,p,s,seed,q){
 if(p.fire<=0)return;
 for(let i=0;i<(q===0?13:32);i++){
  const life=(p.age*(.47+noise(seed,740+i)*.38)+noise(seed,780+i))%1;
  const angle=i*2.399963+seed*.29+life*.44;
  const distance=(97+life*(105+noise(seed,820+i)*171))*s;
  const height=(18+life*(114+noise(seed,860+i)*305))*s;
  const a=r.project(e.x+Math.cos(angle)*distance+life*42,e.z+Math.sin(angle)*distance*.72,height);
  const size=Math.max(1,(1.7+i%4)*a.scale);
  r.ctx.globalAlpha=p.fire*(.95-life*.83);
  r.rect(a.x,a.y,size,size*2.8,'#fb6525');
  r.rect(a.x,a.y-size,size,size*1.26,'#ffd075');
 }
}

// Two curved, thinning fronts travel across the projected ground long after
// the peak of the flash. The inner one throws up the low skirt of soil.
function pressure(r,e,p,s,seed,q){
 const radius=shockFront(p.age,s);
 if(!p.shock)return radius;
 r.ctx.globalAlpha=p.shock*.55;
 r.groundRing(e.x,e.z,radius,'#fff0be','#ffbb620a');
 r.ctx.globalAlpha=p.shock*.27;
 r.groundRing(e.x,e.z,radius*.956,'#ffeecc');
 const count=q===0?16:32;
 for(let i=0;i<count;i++){
  const a=i*TAU/count,l=radius*(.96+.055*noise(seed,90+i)),w=(.33*radius+31)*32/count;
  const pt=r.project(e.x+l*Math.cos(a),e.z+l*Math.sin(a),12+24*p.age);
  plume(r,pt.x,pt.y,w*pt.scale,(61+65*noise(seed,113+i))*pt.scale,5,i,.64*p.shock);
 }
 return radius;
}
function dustSkirt(r,e,p,s,seed,front,q){
 if(p.dust<=0)return;
 const count=NUCLEAR_VISUAL_STYLE.dustPuffs;
 for(let i=0;i<count;i++){
  const angle=TAU*(i+.5)/count;
  if((Math.sin(angle)>0)!==front)continue;
  const u=noise(seed,i+156),v=noise(seed,i+89),age=p.age;
  const d=(125+p.skirt*(295+u*136)+p.drift*(171+107*v))*s;
  const x=e.x+Math.cos(angle)*d+108*p.drift,z=e.z+Math.sin(angle)*d*.74;
  const a=r.project(x,z,(15+u*33+p.drift*84+10*Math.sin(age*.79+i))*s);
  const w=(148+128*p.skirt+v*124+126*p.drift)*s*a.scale;
  const h=w*(.3+.14*u+.07*Math.sin(age*1.16+i))*(1-.45*p.drift);
  const alpha=p.dust*(.46+.21*v)*(1-.45*p.drift);
  plume(r,a.x,a.y,w,h,5,i+seed,alpha);
  if(q>0){
   plume(r,a.x+w*(u-.5)*.38,a.y+h*.18,w*.89,h*.62,5,seed+i+3,alpha*.63);
   // Smaller dust rolls trail the leading front, skimming the crater lip.
   const inner=r.project(x-.40*Math.cos(angle)*d,z-.36*Math.sin(angle)*d,17+17*v);
   plume(r,inner.x,inner.y,w*1.12,h*(.51+.38*v),5,seed+i+2,alpha*(.47+.32*u));
  }
 }
}

function groundFire(r,e,p,s,seed,center){
 if(p.fire<=0)return;
 const size=(75+174*p.expansion+76*p.skirt-78*p.rise)*s;
 const glowSize=size*center.scale;
 fireLight(r,center,glowSize*.57,p.fire,p.age);
 glow(r,center.x,center.y,glowSize*2.6,glowSize*1.62,.51*p.fire*lightGain(r,'blastLight'));
 const count=NUCLEAR_VISUAL_STYLE.firePuffs;
 for(let i=0;i<count;i++){
  const a=(i+.5)*TAU/count,j=noise(seed,300+i),k=noise(seed,321+i);
  const flicker=Math.sin((3.2+1.3*j)*p.age+i*1.83);
  const d=size*(.44+.51*k+.065*flicker);
  const pos=r.project(e.x+Math.cos(a)*d,e.z+Math.sin(a)*d*.62,(25+j*32+flicker*11)*s);
  const w=(135+127*j)*s*pos.scale*(.56+.44*p.fire);
  const h=w*(.42+.25*j+.10*flicker);
  const heat=.73+(1.34+.94*k+.32*flicker)*p.fire+.39*p.core;
  plume(r,pos.x,pos.y,w,h,heat,i+seed,(.64+.22*k)*p.fire);
 }
 glow(r,center.x,center.y-glowSize*.2,glowSize*1.15,glowSize*.72,
  p.fire*(.56+.26*p.core)*lightGain(r,'fireLight'),true);
}

function collar(r,x,y,rx,ry,age,alpha,front){
 if(alpha<.01)return;
 // The rear arcs are occluded by the stem. The nearer arcs curl around it.
 const points=35;
 for(let j=0;j<2;j++){
  const edge=[],inside=[];
  for(let i=0;i<=points;i++){
   const a=i*Math.PI/points+(front?0:Math.PI);
   const bend=1+.027*Math.sin(5*a+age)+.01*Math.sin(12*a-age*.72);
   const dx=Math.cos(a)*rx*bend,dy=Math.sin(a)*ry*bend;
   const d=rx*(.014+.005*Math.sin(7*a+age)+.012*j)*Math.sin(Math.PI*i/points);
   edge.push({x:x+dx,y:y+dy+d*.43+j*ry*.105});
   inside.push({x:x+dx*.995,y:y+dy-d+j*ry*.105});
  }
  r.ctx.globalAlpha=alpha*(j?.38:.85);
  r.poly(edge.concat(inside.reverse()),j?'#f4ab70':'#fff6dd');
 }
}

// The shock leaves the epicentre before the ball of fire rises. Because the
// camera can zoom while it expands, the ground radius is in world units.
function shockFront(age,scale){
 return (37+1560*(1-(1-clamp(age/2.8))**1.46))*scale;
}

function drawColumn(r,p,seed,base,axis,unit,height,width,q){
 const {age,rise,core,fire,cloud,drift}=p;
 const gain=lightGain(r,'blastLight');
 const flash=core*.88+fire*.12;
 const collarAlpha=smooth((age-.38)/1.5)*fadeAfter(age,2.6,6.9)*.69;
 const beltX=base.x+(axis.x-base.x)*.42,beltY=base.y-height*.47;
 const belt=front=>collar(r,beltX,beltY,unit*(90+186*rise+42*drift),
  unit*(19+27*rise),age,collarAlpha,front);
 belt(false);
 // A convecting tapered column. Fade both ends of each cycle where the
 // moving billows merge into the ground flare and the underside of the cap.
 const n=NUCLEAR_VISUAL_STYLE.stemPuffs;
 for(let i=0;i<n;i++){
  const u=(i/n+age*.218-.13*drift)%1,k=noise(seed,868+i);
  const a=u*Math.PI*2.7+age*.83+i*2.4;
  const waist=1+1.34*(2*u-1)**2;
  const span=unit*(116+24*rise+41*drift)*waist;
  const x=base.x+(axis.x-base.x)*u+Math.sin(a)*span*.165;
  const y=base.y-u*height;
  const opacity=Math.min(1,u*12,(1-u)*11)*cloud*(.74+k*.18);
  const heat=clamp((.6+1.67*(1-u)+.5*k)*fire+1.96*core,0,4);
  plume(r,x,y,span,unit*(183+54*k),heat,i+seed,opacity);
  if(q>0&&i%2===0){
   plume(r,x+Math.cos(a)*span*.37,y+unit*17,span*.55,unit*108,
    Math.max(0,heat-.87),i+seed+1,opacity*.49);
  }
 }
 glow(r,beltX,beltY,unit*136,unit*281,flash*gain*.74,true);
 belt(true);
 // The sphere keeps rising and broadening after the flash recedes.
 const x=axis.x,y=axis.y;
 const aspect=1-rise*.55;
 const under=width*aspect;
 glow(r,x,y,width*1.86,under*2.1,flash*gain);
 plume(r,x,y,width*1.92,under*1.89,clamp(3.35*fire+1.9*core,0,4),seed,cloud*.94);
 glow(r,x,y+under*.3,width*1.33,under*1.32,core*gain,true);
}

function drawCrown(r,p,seed,base,scale,q){
 const {age,rise,core,expansion,fire,drift,cloud}=p;
 const unit=Math.min(base.scale*scale,(r.height||720)*.49/590);
 const spread=smooth((age-.45)/3.3);
 const height=(40+92*expansion+245*rise+43*drift)*unit;
 const width=(65+90*expansion+160*spread+38*drift)*unit;
 const x=base.x+unit*(165*drift+13*Math.sin(age*.83)*rise);
 const y=base.y-height;
 const gain=lightGain(r,'blastLight');
 drawColumn(r,p,seed,base,{x,y},unit,height,width,q);
 const brim=smooth((age-.65)/1.72)*fadeAfter(age,2.3,5.1)*.49;
 const ring=front=>collar(r,x,y+width*.14,width*1.36,width*.16,age,brim,front);
 ring(false);
 // Three concentric rows roll at different rates. Keep the front of the
 // cap dark against its luminous underside, then allow the ash to drift.
 for(let i=0;i<NUCLEAR_VISUAL_STYLE.capPuffs;i++){
  const row=i<7?0:i<14?1:2;
  const u=(i-row*7)/(row===2?7:6)*2-1;
  const f=noise(seed,398+i),g=noise(seed,443+i),t=age*(.63+f*.47)+i*1.71;
  const arc=Math.sqrt(Math.max(0,1-u*u));
  const span=(row===0?.70:row===1?.79:.94);
  const dx=u*span+(.038*Math.sin(t)+.064*(f-.5))*(1+drift);
  const dy=row===0?-.12-.27*arc:row===1?.014-.18*arc:.09+.12*arc;
  const px=x+dx*width,py=y+width*(dy+.067*Math.cos(t)+.102*(g-.5));
  const w=width*(.48+f*.19+arc*.11+.058*Math.sin(t+.7))*(1.34-.34*rise);
  const h=w*(row===0?.92:row===1?.87:.7)*(1.27-.27*rise);
  const heat=clamp((row===0?.72:row===1?1.52:1.08)*fire+
   (f*.92+.38*Math.sin(t))*fire+core*(row===2?2.36:2.86),0,4);
  const alpha=cloud*(.82+.14*g)*(1-.27*drift);
  plume(r,px,py,w,h,heat,seed+i,alpha);
  if(q>0&&row===2){
   const hot=clamp(heat+fire*1.3,0,4);
   plume(r,px+.075*w*Math.cos(t),py+h*.28,w*.73,h*.61,hot,seed+i+3,alpha*.74);
  }
 }
 const belly=fire*(.24+.21*core)*gain;
 glow(r,x,y+width*.31,width*.92,width*.31,belly,true);
 glow(r,x,y,width*1.31,width,core*.62*gain,true);
 ring(true);
 return {x,y,width,height};
}

export function drawNuclearBlast(r,e){
 const a=NUCLEAR_VISUAL_STYLE,p=nuclearVisualPhase(e);
 if(p.expired)return {...p,flashAlpha:0,fireAlpha:0,cloudAlpha:0,firePuffs:0,capPuffs:0,stemPuffs:0,dustPuffs:0,debris:0};
 const s=clamp((e.radius??1800)/4000,.8,1.35),seed=e.sourceId??17;
 const center=r.project(e.x,e.z,0),q=Math.max(0,(r.graphics?.effects??2)-(r.detailDrop||0));
 const ctx=r.ctx;
 ctx.save();
 ctx.imageSmoothingEnabled=false;
 const shockRadius=pressure(r,e,p,s,seed,q);
 dustSkirt(r,e,p,s,seed,false,q);
 groundFire(r,e,p,s,seed,center);
 const crown=drawCrown(r,p,seed,center,s,q);
 dustSkirt(r,e,p,s,seed,true,q);
 const debris=fragments(r,e,p,s,seed,q);
 embers(r,e,p,s,seed,q);
 ctx.restore();
 return {
  ...p,flashAlpha:nuclearFlashAlpha({...e,type:'nuclearExplosion'}),shockRadius,crown,
  fireAlpha:p.fire*.92,cloudAlpha:a.cloudMaxAlpha*p.cloud,
  firePuffs:p.fire>0?a.firePuffs:0,capPuffs:a.capPuffs,stemPuffs:a.stemPuffs,
  dustPuffs:p.dust>0?a.dustPuffs:0,debris,
 };
}
