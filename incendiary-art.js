import {fireLight,flashLight,sparkLight,exhaustLight,overlappingEffect,distantDetail} from './battle-lighting.js';
import {lightInk} from './light-settings.js';
import {HEAVY_INFANTRY_WIDTH_SCALE,HEAVY_INFANTRY_HEIGHT_SCALE} from './battle-rules.js';
import {WORLD} from './catalog.js';
import {groundVehicleHull} from './ground-vehicle-collision.js';
import {THERMOBARIC_RULES} from './incendiary-support.js';
import {drawReferenceAircraft,drawReferenceAircraftShadow} from './reference-aircraft-art.js';
import {FIXED_WING_SIZE_MULTIPLIER} from './reference-aircraft-layout.js';

const TAU=Math.PI*2;
const clamp=value=>Math.max(0,Math.min(1,value));
const fract=value=>value-Math.floor(value);
const jitter=(seed,index)=>fract(Math.sin(seed*.731+index*21.517)*17539.27);
const GROUND_FLAMES=22;
const GROUND_SMOKE=10;
const GROUND_EMBERS=23;
const SCORCHED_FUEL=
 [[-.62,-.09,1.18,.13,'#372724'],[-.75,.04,1.41,.12,'#563024'],[-.49,.15,1,.09,'#362622']];
const WAVE_PATCHES=24;
const IMPACT_EMBERS=30;
const FLAME_ROWS=[
 [-.53,-.13,1.03,.14],[-.59,-.26,1.16,.13],[-.51,-.40,1,.14],
 [-.46,-.54,.85,.14],[-.31,-.68,.71,.14],[-.25,-.82,.48,.14],[-.14,-.92,.29,.1],[-.06,-1,.12,.08],
];
const HOT_ROWS=[
 [-.43,-.14,.86,.12,'#f38a39'],[-.36,-.27,.69,.13,'#ff9e37'],[-.29,-.41,.55,.14,'#ffc052'],
 [-.13,-.54,.35,.13,'#ffdc73'],[-.17,-.21,.34,.12,'#ffe3a1'],[-.08,-.33,.17,.12,'#fff2bd'],
];
const SMOKE_ROWS=[[-.29,-.47,.62,.17],[-.47,-.31,.93,.19],[-.56,-.13,1.1,.21],[-.47,.07,.98,.18],[-.32,.24,.65,.14]];
const SMOKE_COLORS=['#4c4541','#524744','#49403d','#3b3a38','#333735'];
const BURST_ROWS=[[-.42,-.88,.83,.17],[-.68,-.71,1.42,.17],[-.88,-.54,1.79,.20],
 [-1.02,-.34,2.04,.29],[-.96,-.05,1.91,.28],[-.72,.23,1.46,.22],[-.43,.45,.94,.13]];
const OUTER_FIRE=['#8a3325','#ab3c24','#c34b24','#db5a23','#e76c27','#ec802e','#f3983c','#ffad56'];
const AIRCRAFT_MARKINGS=['#73c5d5','#e5a075'];
const PHANTOM_WING=[[18,9],[-8,30],[-25,46],[-39,57],[-50,57],[-50,44],[-44,18],[-47,9]];
const PHANTOM_TAIL=[[-55,8],[-66,20],[-77,31],[-86,30],[-83,18],[-78,7]];
const PHANTOM_BODY=[[-78,-12],[-64,-18],[8,-18],[26,-12],[47,-8],[73,-4],[87,0],[78,5],[56,9],[32,13],[8,18],[-64,18],[-78,12]];
const PHANTOM_SHADOW=[PHANTOM_BODY,...[PHANTOM_WING,PHANTOM_TAIL].flatMap(polygon=>[polygon,polygon.map(([x,y])=>[x,-y]).reverse()])];

function aircraftFace(c,points,color,outlined=false){
 c.fillStyle=color;c.beginPath();
 for(const [i,[x,y]] of points.entries()){
  if(i)c.lineTo(Math.round(x),Math.round(y));else c.moveTo(Math.round(x),Math.round(y));
 }
 c.closePath();c.fill();
 if(outlined){c.strokeStyle='#101a1b';c.lineWidth=2;c.lineJoin='bevel';c.stroke();}
}

/** F-4E silhouette and shaded pixel geometry, looking down on the aircraft. */
export function drawF4E(r,plane){
 if(!plane?.visible)return null;
 if(r.assets?.referenceAircraftSources?.f4e)return drawReferenceAircraft(r,plane,'f4e');
 const p=r.project(plane.x,plane.z,plane.h),s=p.scale*2*FIXED_WING_SIZE_MULTIPLIER,c=r.ctx,facing=plane.direction||1;
 if(Number.isFinite(r.width)&&!visible(r,p,100*s))return null;
 const pitch=plane.pitch||0,depth=.68,ink='#172725',paint='#8b8b65',shade='#4a5547',edge='#c9bb8a';
 const marking=AIRCRAFT_MARKINGS[plane.team]||AIRCRAFT_MARKINGS[0];
 const path=(points,col,outlined)=>aircraftFace(c,points,col,outlined);
 const tile=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);};
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.transform(facing*s*Math.cos(pitch),s*Math.sin(pitch),0,s*depth,0,0);c.rotate((plane.bank||0)*.45);

 // The swept planes taper at the folding tips. Offset underside faces make the
 // raised tips and the lower tailplane read as separate surfaces at game scale.
 for(const sign of [-1,1]){
  const panel=(points,col,offset=0,outlined=false)=>path(points.map(([x,y])=>[x,y*sign+offset]),col,outlined);
  panel(PHANTOM_TAIL,ink,4);panel(PHANTOM_TAIL,sign<0?'#656d55':'#a3a078',0,true);
  panel([[-57,10],[-67,22],[-77,30],[-83,29],[-69,18],[-62,10]],'#beb387');
  panel([[-71,15],[-81,28],[-85,29],[-82,19],[-77,10]],shade);
  panel(PHANTOM_WING,ink,5);panel(PHANTOM_WING,sign<0?'#70765c':paint,0,true);
  panel([[17,9],[-7,31],[-35,54],[-46,55],[-29,43],[-9,23],[3,9]],edge);
  panel([[2,12],[-9,25],[-26,34],[-36,30],[-40,14],[-30,11]],'#596d52');
  panel([[-21,37],[-34,43],[-47,42],[-44,33],[-38,28],[-28,33]],'#a6a177');
  panel([[-24,46],[-37,58],[-49,58],[-49,48],[-45,43],[-35,43]],ink);
  panel([[-24,46],[-38,56],[-48,56],[-48,48],[-44,44],[-35,44]],'#a3a879');
  panel([[-24,46],[-38,56],[-48,56],[-44,53],[-38,53],[-29,46]],'#d2c591');
  panel([[-47,17],[-44,40],[-47,45],[-48,42]],'#3c4d43');
  panel([[-40,35],[-31,37],[-29,41],[-39,39]],marking);
  panel([[-43,42],[-34,42],[-33,44],[-43,44]],'#d6d4a7');
  for(const [x,y,w] of [[-34,23,13],[-44,46,10]]){
   const py=sign*y-2;
   tile(x,py,w,5,'#283932');tile(x+1,py+1,w-2,3,'#81876a');
   tile(x+2,py+1,w-4,1,'#d1c493');tile(x+w-3,py+3,2,1,'#4b5748');
  }
  tile(-39,sign<0?-58:56,3,2,sign<0?'#e99874':'#93dcac');
 }

 // Two heat-darkened exhausts sit low in the rear fuselage. The spine, intake
 // cheeks, and the radome use offset highlight planes rather than flat outlines.
 path(PHANTOM_BODY.map(([x,y])=>[x-1,y+2]),ink,true);
 path([[-74,-6],[-64,-16],[4,-16],[28,-9],[49,-5],[68,-1],[56,4],[14,13],[-62,16],[-74,9]],shade);
 path([[-65,-14],[-33,-15],[7,-15],[29,-9],[50,-6],[65,0],[51,3],[13,11],[-57,10],[-66,6]],paint);
 path([[-60,-13],[-23,-14],[12,-13],[35,-8],[19,-5],[-43,-6],[-63,-4]],'#b5ae7e');
 path([[-56,-7],[-29,-7],[-16,-3],[-28,4],[-50,3],[-61,7],[-66,3]],'#536752');
 path([[-27,5],[-12,0],[4,0],[21,5],[13,10],[-17,11]],'#737b55');
 for(const y of [-11,3]){
  tile(-83,y,29,10,'#152421');tile(-80,y+1,23,8,'#5a5e55');tile(-78,y+1,14,2,'#b4a282');
  tile(-80,y+6,20,2,'#333e39');tile(-83,y+2,5,6,'#393b36');tile(-85,y+3,3,4,'#101a19');
  for(const x of [-75,-70,-65,-60]){tile(x,y+1,1,8,'#303d37');tile(x+1,y+2,1,5,'#92917d');}
 }
 path([[1,-17],[15,-16],[25,-10],[22,-5],[6,-7],[-18,-10],[-19,-15]],ink);
 path([[-17,-14],[1,-16],[14,-15],[22,-11],[14,-8],[-17,-11]],'#9f9c73');
 tile(17,-13,6,2,'#d6c79b');tile(17,-10,6,3,'#283a35');tile(20,-10,2,2,'#546458');
 path([[-21,10],[6,9],[23,5],[29,9],[20,16],[5,19],[-18,17]],ink);
 path([[-20,11],[6,10],[23,7],[27,9],[19,14],[5,17],[-18,15]],'#7b886a');
 tile(19,10,7,4,'#233732');tile(23,9,5,1,'#c9bc8b');tile(20,12,3,1,'#577263');
 tile(-19,12,18,2,'#a1a580');tile(-27,7,11,1,'#b4aa7c');

 // A single prominent vertical fin sits above the paired rear exhausts.
 path([[-77,3],[-70,-21],[-68,-38],[-57,-39],[-42,-14],[-28,-5],[-52,1]],ink);
 path([[-73,0],[-67,-21],[-65,-36],[-58,-37],[-44,-14],[-32,-5],[-55,-1]],'#798063');
 path([[-67,-22],[-65,-36],[-58,-37],[-55,-33],[-60,-32],[-61,-22]],'#c1b68b');
 path([[-70,-13],[-63,-13],[-58,-5],[-55,-1],[-73,0]],'#505f52');
 tile(-65,-28,12,3,marking);tile(-62,-23,7,2,'#ded0a3');
 tile(-59,-16,6,2,'#a5a785');tile(-58,-13,12,1,'#39483f');

 // Long black radome, windscreen, and distinctly separated tandem canopies.
 path([[43,-7],[58,-7],[79,-4],[88,0],[81,4],[55,8],[44,5]],ink);
 path([[46,-5],[57,-5],[77,-3],[85,0],[62,0],[48,2]],'#48504a');
 path([[48,2],[62,0],[85,0],[77,3],[56,6],[46,4]],'#2a3935');
 tile(47,-5,2,9,'#bab28a');tile(79,-1,5,1,'#72776a');tile(85,-1,5,1,'#a7a080');
 path([[-5,-6],[1,-13],[13,-14],[20,-9],[26,-14],[37,-12],[45,-7],[46,0],[38,7],[9,7],[-4,2]],ink);
 path([[-1,-6],[4,-11],[12,-12],[18,-8],[18,-2],[13,4],[2,3],[-1,1]],'#4a6a65');
 path([[21,-7],[25,-12],[33,-12],[40,-8],[42,-2],[36,4],[25,4],[21,1]],'#47716c');
 path([[2,-7],[5,-10],[11,-11],[15,-8],[12,-5],[4,-5]],'#a5c6af');
 path([[24,-7],[27,-10],[33,-10],[37,-7],[33,-4],[26,-4]],'#b7cfb4');
 tile(5,-10,6,1,'#e2e8c8');tile(27,-10,6,1,'#f0e6c5');tile(18,-8,3,11,'#ced1a8');
 tile(2,4,15,2,'#627958');tile(24,4,14,2,'#839171');tile(8,2,6,1,'#70988c');tile(28,2,7,1,'#68948a');
 tile(40,-6,3,5,'#325c59');tile(39,-7,2,2,'#a5baa0');
 for(const x of [-42,-34,-23]){
  tile(x,-8,1,4,'#bcc38f');tile(x+1,7,1,2,'#c0bc91');
 }
 for(const [x,y] of [[-45,3],[-35,8],[39,5],[53,4]]){
  tile(x,y,9,4,'#37443a');tile(x+1,y+1,7,2,'#807d67');tile(x+2,y+1,5,1,'#bdaf8d');
 }
 tile(-11,7,11,2,marking);tile(-8,5,3,6,marking);tile(-2,9,4,1,'#b9b079');
 c.restore();
 return {model:'F-4E',canopies:2,tailFinCount:1,exhausts:2,direction:facing};
}

function drawPhantomShadow(r,plane){
 if(r.assets?.referenceAircraftSources?.f4e)return drawReferenceAircraftShadow(r,plane,'f4e');
 const p=r.project(plane.x,plane.z),c=r.ctx,s=p.scale*2*FIXED_WING_SIZE_MULTIPLIER;
 if(!visible(r,p,100*s))return null;
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.scale((plane.direction||1)*s,s*.68);c.rotate((plane.bank||0)*.45);
 c.fillStyle='#09191b';c.globalAlpha=.16;c.beginPath();
 for(const polygon of PHANTOM_SHADOW){
  for(const [i,[x,y]] of polygon.entries()){
   if(i)c.lineTo(x,y);else c.moveTo(x,y);
  }
  c.closePath();
 }
 c.fill();c.restore();return true;
}

function artSeed(id){
 if(Number.isFinite(id))return id;
 let seed=0;
 for(const character of String(id??''))seed=Math.imul(seed,31)+character.charCodeAt(0)|0;
 return seed;
}

function visible(r,p,margin){
 return p.x+margin>=0&&p.x-margin<=r.width&&p.y+margin>=0&&p.y-margin<=r.height;
}

function glowingFuel(r,p,size,pulse,alpha){
 const c=r.ctx;
 c.globalAlpha=alpha*.65;
 for(const [x,y,w,h,color] of SCORCHED_FUEL)r.rect(p.x+x*size,p.y+y*size,w*size,h*size,color);
 c.globalAlpha=alpha*(.36+pulse*.52);
 r.rect(p.x-size*.47,p.y-size*.034,size*.37,size*.054,'#e66b2b');
 r.rect(p.x+size*.04,p.y+size*.04,size*.39,size*.045,'#fa9b4b');
 r.rect(p.x-size*.29,p.y+size*.13,size*.17,size*.04,'#f4c170');
}

function flame(r,p,size,phase,alpha,bend=0){
 fireLight(r,p,size,alpha,phase);
 const c=r.ctx,crest=.89+.10*Math.sin(phase*16)+.08*Math.sin(phase*23);
 const lean=bend+Math.sin(phase*13)*.22,side=Math.sin(phase*8)*.21;
 const cell=(x,y,w,h,color)=>{
  const lift=-y;
  r.rect(p.x+(x+lift*lift*lean)*size,p.y+y*size*crest,w*size,h*size*crest,color);
 };
 c.globalAlpha=alpha*.35;
 r.rect(p.x-size*.70,p.y-size*.08,size*1.48,size*.13,'#d75e2a');
 cell(-.62,-.32,1.23,.20,'#a43d24');
 c.globalAlpha=alpha;
 for(let i=0;i<FLAME_ROWS.length;i++){
  const [x,y,w,h]=FLAME_ROWS[i];
  cell(x,y,w,h,OUTER_FIRE[i]);
 }
 cell(-.50+side,-.55,.19,.27,'#e77832');
 cell(-.45+side,-.66,.09,.17,'#ffad58');
 for(const [x,y,w,h,color] of HOT_ROWS)cell(x+side*.25,y,w,h,color);
}

function floatingEmber(r,spark,headSize,alpha,trailX,trailY,hot){
 const c=r.ctx;
 c.globalAlpha=alpha*.52;
 r.line({x:spark.x-trailX,y:spark.y+trailY},spark,'#d5723c',Math.max(1,headSize*.55));
 c.globalAlpha=alpha;
 r.rect(spark.x,spark.y,headSize,headSize*.76,hot?'#ffe3a6':'#f0933f');
}

function smoke(r,p,size,alpha){
 r.ctx.globalAlpha=alpha;
 for(let i=0;i<SMOKE_ROWS.length;i++){
  const [x,y,w,h]=SMOKE_ROWS[i];
  r.rect(p.x+x*size,p.y+y*size,w*size,h*size,SMOKE_COLORS[i]);
 }
}

function drawIgnition(r,zone,seed){
 const {x,z,age,radius,ignitionRadius,flashSeconds}=zone;
 if(!(ignitionRadius>0)||!(age>=0&&age<flashSeconds))return null;
 const c=r.ctx,progress=clamp(age/flashSeconds),fade=1-progress,surge=1-fade**2;
 const waveRadius=radius*(.22+.73*surge),bandWidth=radius*(.16-.07*progress);
 const radial=(angle,d,h=0)=>r.project(x+Math.cos(angle)*d,z+Math.sin(angle)*d,h);
 const wave=[];
 for(let i=0;i<WAVE_PATCHES;i++){
  const angle=(i+.17*jitter(seed,320+i))*TAU/WAVE_PATCHES;
  const edge=waveRadius*(.94+.10*jitter(seed,350+i)),ignited=radial(angle,edge);
  wave.push({angle,edge,ignited,i});
 }

 // Layered shards sweep outward in world space, with a glowing leading edge.
 const glow=fade**.73;
 c.globalAlpha=glow*.23;r.poly(wave.map(w=>w.ignited),'#e96425');
 for(const [i,patch] of wave.entries()){
  const next=wave[(i+1)%wave.length],mid=(patch.angle+(i+1===wave.length?next.angle+TAU:next.angle))/2;
  const peak=radial(mid,(patch.edge+next.edge)/2+bandWidth*(.19+jitter(seed,374+i)*.40),8+surge*8);
  const inner=radial(patch.angle,patch.edge-bandWidth),innerNext=radial(next.angle,next.edge-bandWidth);
  c.globalAlpha=glow*.78;
  r.poly([inner,patch.ignited,peak,next.ignited,innerNext],i%3?'#ed682c':'#c74724');
  c.globalAlpha=glow*(.74+.23*jitter(seed,401+i));
  r.poly([radial(patch.angle,patch.edge-bandWidth*.35),patch.ignited,peak,next.ignited],i%4?'#ffba59':'#ffe6a0');
 }
 // Detached tongues flare above the perimeter while darker wisps lag behind it.
 wave.sort((a,b)=>a.ignited.y-b.ignited.y);
 for(const {angle,edge,i} of wave){
  const height=4+surge*(12+jitter(seed,427+i)*24),p=radial(angle,edge,height);
  const tongue=radius*p.scale*(.09+.12*jitter(seed,452+i))*(.66+.34*surge);
  flame(r,p,tongue,age+i,glow*(.80+.19*jitter(seed,478+i)));
  if(i%3===0){const wisp=radial(angle,edge-bandWidth*.68,height+progress*90);smoke(r,wisp,tongue*1.9,glow*progress*.45);}
 }

 const core=r.project(x,z,20+surge*64),width=ignitionRadius*core.scale*(.45+surge*.36);
 const height=ignitionRadius*core.scale*(.34+surge*.37);
 for(const [scale,alpha,color] of [[1.24,.68,'#ee7329'],[1,.95,'#ffb94c'],[.61,1,'#fff0b3'],[.34,1,'#fffbdc']]){
  const w=width*scale,h=height*scale;
  c.globalAlpha=alpha*fade**2.4;
  r.poly([{x:core.x-w,y:core.y+h*.24},{x:core.x-w*.61,y:core.y-h*.31},{x:core.x-w*.28,y:core.y-h*.28},
   {x:core.x-w*.04,y:core.y-h*.89},{x:core.x+w*.24,y:core.y-h*.41},{x:core.x+w*.53,y:core.y-h*.49},
   {x:core.x+w,y:core.y+h*.24},{x:core.x+w*.49,y:core.y+h*.56},{x:core.x-w*.59,y:core.y+h*.48}],color);
 }

 for(let i=0;i<IMPACT_EMBERS;i++){
  const angle=(i+jitter(seed,507+i))*TAU/IMPACT_EMBERS,range=waveRadius*(.50+jitter(seed,541+i)*.65);
  const rise=11+Math.sin(progress*Math.PI*.85)*(27+jitter(seed,575+i)*108),p=radial(angle,range,rise);
  const previous=radial(angle,range*(.79+.07*jitter(seed,609+i)),rise*.85);
  c.globalAlpha=fade**.84*(.70+.29*jitter(seed,645+i));
  r.line(previous,p,i%3?'#f4a049':'#ffe8ad',Math.max(1,2*p.scale));
  r.rect(p.x,p.y,(2+i%4)*p.scale,(2+i%2)*p.scale,i%3?'#ffbd62':'#fff4c5');
 }
 return {waveRadius,wavePatches:WAVE_PATCHES,impactEmbers:IMPACT_EMBERS};
}

/** Draw the field first, so terrain and standing units remain easy to read. */
export function drawBurningZone(r,zone){
 if(!(zone.life>0))return null;
 const {x,z,radius,age,life}=zone,c=r.ctx,seed=artSeed(zone.id),p=r.project(x,z);
 if(!visible(r,p,(radius+230)*p.scale))return null;
 const fade=clamp(life/2),warmup=clamp(age/.36),heightScale=.76+.24*warmup;
 const patches=[];
 for(let i=0;i<GROUND_FLAMES;i++){
  const angle=i*2.399963+seed*.026+.73*jitter(seed,100+i);
  const reach=Math.sqrt((i+.65)/GROUND_FLAMES)*(.84+.15*jitter(seed,129+i));
  const tip=r.project(x+Math.cos(angle)*radius*reach,z+Math.sin(angle)*radius*reach,2);
  if(!visible(r,tip,radius*.36*tip.scale))continue;
  if(age>.66&&overlappingEffect(r,tip,7,Math.max(9,radius*.105*tip.scale)))continue;
  patches.push({tip,reach,i});
 }
 patches.sort((a,b)=>a.tip.y-b.tip.y);
 c.save();
 // Individual fuel patches feather out toward the edge, leaving terrain visible between them.
 for(const {tip,reach,i} of patches){
  const size=radius*tip.scale*(.12+.11*jitter(seed,55+i)),density=clamp((1-reach)/.32);
  glowingFuel(r,tip,size*(.60+density*.40),.50+.50*Math.sin(age*8.3+i*3),fade*(.28+density*.62));
 }

 for(let i=0;i<GROUND_SMOKE;i++){
  const angle=i*2.399963+seed*.173,d=radius*(.1+.62*jitter(seed,70+i));
  const rise=fract(age*(.40+jitter(seed,93+i)*.11)+i/GROUND_SMOKE);
  const puff=r.project(x+Math.cos(angle)*d+rise*(29+i*4),z+Math.sin(angle)*d-rise*23,42+rise*142);
  const size=(33+rise*73)*puff.scale,opacity=fade*warmup*Math.sin(Math.PI*rise);
  if(!visible(r,puff,size*1.4)||overlappingEffect(r,puff,8,Math.max(7,size*.43)))continue;
  smoke(r,{x:puff.x+size*.22,y:puff.y+size*.09},size*1.18,opacity*.13);
  smoke(r,puff,size,opacity*.39);
 }

 for(const {tip,reach,i} of patches){
  const phase=age+jitter(seed,154+i),density=clamp((1-reach)/.32),pulse=.75+.25*Math.sin(phase*18+i*2);
  const size=radius*tip.scale*(.091+jitter(seed,199+i)*.13)*heightScale*(.54+density*.46);
  flame(r,tip,size,phase+i,fade*(.43+density*.47)*pulse,.17);
 }

 for(let i=0;i<GROUND_EMBERS;i++){
  const phase=fract(age*(.74+jitter(seed,234+i)*.58)+i/GROUND_EMBERS),angle=i*2.399963+seed*.31;
  const d=radius*(.14+.82*jitter(seed,263+i)),spark=r.project(x+Math.cos(angle)*d+phase*31,z+Math.sin(angle)*d,phase*(34+jitter(seed,285+i)*78)+8);
  if(age>.66&&i%2&&distantDetail(r,spark))continue;
  floatingEmber(r,spark,(1.9+i%3)*spark.scale,fade*(1-phase)*.85,phase*7*spark.scale,(3+i%3)*spark.scale,i%3===0);
 }
 const ignition=drawIgnition(r,zone,seed);
 c.restore();
 return {flames:GROUND_FLAMES,smoke:GROUND_SMOKE,embers:GROUND_EMBERS,radius,igniting:ignition!==null,
  waveRadius:ignition?.waveRadius??0,wavePatches:ignition?.wavePatches??0,impactEmbers:ignition?.impactEmbers??0};
}

export function drawBurningUnit(r,unit){
 const status=unit.burning;
 if(!(status?.remaining>0)||unit.hp<=0||unit.state==='ride'||unit.state==='death')return null;
 const armored=unit.kind==='tank'||unit.vehicleKind==='bradley',heavy=unit.supportRole==='heavy';
 const scale=heavy?HEAVY_INFANTRY_WIDTH_SCALE:1,riseScale=heavy?HEAVY_INFANTRY_HEIGHT_SCALE:1;
 const down=unit.state==='wounded',height=(unit.h||0)+(armored?74:down?13:unit.crouched?25:40)*riseScale;
 const hull=armored?groundVehicleHull(unit):null;
 const width=hull?hull.maxX-hull.minX:(armored?152:heavy?46:38)*scale;
 const center=hull?(hull.minX+hull.maxX)*.5:unit.x;
 const count=armored?6:3,seed=artSeed(unit.id);
 const p=r.project(unit.x,unit.z,height);
 if(!visible(r,p,(width*.65+145)*p.scale))return null;
 const now=r.game?.time??0,opacity=clamp(status.remaining/1.15),c=r.ctx;
 const drift=unit.moving?-(unit.movementDirection||unit.facing||1):.38;
 const anchors=[];
 for(let i=0;i<count;i++){
  const t=i/(count-1),x=center+(t-.5)*width*.85;
  const deck=hull?.maxH??height,h=armored?deck+[-12,4,25,17,2,-12][i]:height+(jitter(seed,45+i)-.5)*14*riseScale;
  const size=(armored?30:heavy?20:16)*(.72+jitter(seed,50+i)*.57)*scale;
  anchors.push({x,z:unit.z+(i%2?0:7),h,size,phase:jitter(seed,61+i)*4,i});
 }
 c.save();
 for(const {x,z,h,phase,i} of anchors){
  const rise=fract(now*(.59+i*.04)+phase),shift=drift*(armored?82:30)*rise*scale;
  const puff=r.project(x+shift,z-rise*9,h+rise*(armored?122:57)*riseScale);
  const cloud=(armored?20+rise*38:10+rise*16)*puff.scale*scale,alpha=opacity*Math.sin(rise*Math.PI);
  smoke(r,{x:puff.x+cloud*.18,y:puff.y-cloud*.1},cloud*1.25,alpha*.14);
  smoke(r,puff,cloud,alpha*.39);
 }
 for(const {x,z,h,size,phase,i} of anchors){
  const puff=r.project(x,z,h),pixelSize=size*puff.scale;
  glowingFuel(r,puff,pixelSize,.5+.5*Math.sin(now*12+phase),opacity*.73);
  flame(r,puff,pixelSize,now+phase,opacity*.91,drift*.46);
  const lift=fract(now*(1.3+i*.06)+phase),ember=r.project(x+drift*lift*30,z,h+size+lift*47);
  floatingEmber(r,ember,(2+i%2)*ember.scale,opacity*(1-lift),drift*lift*8*ember.scale,4*ember.scale,i%2===0);
 }
 c.restore();
 return {armored,flames:count,remaining:status.remaining};
}

export function drawIncendiaryShadow(r,s,drawShadow=drawPhantomShadow){
 let shadows=0;
 for(const plane of s.planes??[])if(plane.visible&&drawShadow(r,plane,drawPhantomShadow))shadows++;
 return shadows;
}

function drawBomb(r,bomb){
 const thermobaric=bomb.kind==='thermobaric';
 const c=r.ctx,p=r.project(bomb.x,bomb.z,bomb.h),scale=p.scale*(thermobaric?1.56:1.27);
 const ahead=r.project(bomb.x+bomb.vx*.025,bomb.z+bomb.vz*.025,bomb.h+bomb.vh*.025);
 const angle=Math.atan2(ahead.y-p.y,ahead.x-p.x);
 if(!visible(r,p,40*scale))return false;
 c.save();
 const trailTime=Math.min(.10,bomb.elapsed??.10);
 if(trailTime>0){
  const previous=dt=>r.project(bomb.x-bomb.vx*dt,bomb.z-bomb.vz*dt,bomb.h-bomb.vh*dt-WORLD.gravity*dt*dt/2);
  const tail=previous(trailTime),middle=previous(trailTime/2);
  c.globalAlpha=.32;r.line(tail,middle,'#9c6044',5*scale);r.line(middle,p,'#9c6044',5*scale);
  c.globalAlpha=.54;r.line(tail,middle,'#e5b771',2*scale);r.line(middle,p,'#e5b771',2*scale);
 }
 c.globalAlpha=1;c.translate(r.snap(p.x),r.snap(p.y));c.rotate(angle);c.scale(scale,scale);
 const tile=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 if(thermobaric){
  aircraftFace(c,[[-23,-8],[-12,-8],[-7,-7],[6,-7],[13,-5],[19,-2],[19,2],[13,5],[6,7],[-7,7],[-12,8],[-23,8]],'#253035');
  tile(-21,-10,7,20,'#283c42');tile(-20,-8,4,16,'#91a09b');
  tile(-14,-6,21,12,'#637b7f');tile(-13,-5,22,3,'#a0b4b0');tile(-13,4,23,2,'#485859');
  tile(-5,-7,3,14,'#cd8959');tile(-1,-6,2,12,'#f2bd73');
  tile(10,-4,5,8,'#78908d');tile(14,-2,5,4,'#abc0b7');c.restore();return true;
 }
 tile(-21,-10,8,20,'#22373b');tile(-20,-8,5,16,'#b6a887');
 tile(-19,-7,29,14,'#152a2e');tile(-16,-5,24,10,'#846d55');
 tile(-15,-5,23,3,'#d4bf90');tile(-14,3,21,2,'#52443c');
 tile(-8,-6,6,12,'#b35732');tile(-7,-5,3,10,'#f5a353');tile(-7,-5,3,2,'#ffdd89');
 tile(8,-4,6,8,'#be9a6b');tile(14,-2,4,4,'#e7c982');
 c.restore();
 return true;
}

function drawThermobaricWave(r,x,z,radius,progress,fade,seed){
 if(radius<=0||fade<=0)return 0;
 const c=r.ctx,segments=40,width=Math.min(radius*.75,28-12*progress);
 const project=(angle,d,height=0)=>r.project(x+Math.cos(angle)*d,z+Math.sin(angle)*d,height);
 const edges=Array.from({length:segments},(_,i)=>{
  const angle=i*TAU/segments,groove=width*(.75+.25*jitter(seed,140+i));
  return {front:project(angle,radius),back:project(angle,radius-groove),crest:project(angle,radius-width*.24,2)};
 });
 // A shaded pressure band and bright crest read as one wave even at distant zoom.
 for(let i=0;i<segments;i++){
  const a=edges[i],b=edges[(i+1)%segments];
  c.globalAlpha=fade*(.32+.19*jitter(seed,185+i));
  r.poly([a.back,b.back,b.front,a.front],i%3?'#c88753':'#db9d63');
  c.globalAlpha=fade*(.59+.22*jitter(seed,230+i));
  r.poly([a.crest,b.crest,b.front,a.front],i%3?'#ffcd91':'#fff1bf');
 }
 c.globalAlpha=fade*.95;r.groundRing(x,z,radius,'#ffdeb0',null);
 c.globalAlpha=fade*.46;r.groundRing(x,z,Math.max(1,radius-width*1.6),'#df9a68',null);

 for(let i=0;i<18;i++){
  const angle=(i+jitter(seed,274+i))*TAU/18;
  const puff=project(angle,Math.max(0,radius-width*(.5+jitter(seed,295+i))),8+progress*12*jitter(seed,313+i));
  const size=(11+17*jitter(seed,333+i))*puff.scale;
  c.globalAlpha=fade*(.16+.24*jitter(seed,355+i));
  r.rect(puff.x-size*.72,puff.y,size*1.44,size*.24,'#d2a277');
  r.rect(puff.x-size*.46,puff.y-size*.16,size*.98,size*.20,'#efd0a0');
 }
 return segments;
}

function thermobaricLobe(r,p,size,alpha,colors){
 r.ctx.globalAlpha=alpha;
 for(const [index,[x,y,w,h]] of BURST_ROWS.entries()){
  r.rect(p.x+x*size,p.y+y*size,w*size,h*size,colors[index<2?0:index<5?1:2]);
 }
}

function drawThermobaricFireball(r,x,z,age,seed){
 const heat=1-clamp(age/.4);
 if(heat<=0)return 0;
 const c=r.ctx,bloom=1-(1-clamp(age/.17))**3,base=THERMOBARIC_RULES.BURST_RADIUS;
 const radius=base*(.63+.52*bloom),flash=1-clamp(age/.24);
 const rim=['#ef762c','#d94a20','#92372a'],middle=['#ffb44e','#f17d2c','#b64526'],hot=['#fff4bb','#ffcd64','#ed8a35'];
 c.globalAlpha=heat*.29;r.groundRing(x,z,radius*.86,'#ffac60','#ce4929');
 c.globalAlpha=heat*.38;r.groundRing(x,z,radius*.53,'#ffe4a2','#ffc66f');
 const core=r.project(x,z,base*(.20+.32*bloom));
 flashLight(r,'blastLight',core,radius*.85,heat);
 thermobaricLobe(r,core,radius*core.scale*.90,heat**.66,rim);

 const petals=[];
 for(let i=0;i<12;i++){
  const angle=(i+jitter(seed,384+i)*.75)*TAU/12,d=radius*(.32+.38*jitter(seed,397+i));
  const height=base*(.20+.32*bloom)+Math.sin(angle)*radius*.28+jitter(seed,411+i)*bloom*46;
  const p=r.project(x+Math.cos(angle)*d,z+Math.sin(angle)*d*.58,Math.max(0,height));
  petals.push({p,size:radius*p.scale*(.27+.20*jitter(seed,425+i)),i});
 }
 petals.sort((a,b)=>a.p.y-b.p.y);
 for(const {p,size,i} of petals){
  thermobaricLobe(r,p,size,heat**.74*(.73+.18*jitter(seed,437+i)),i%3?rim:middle);
  thermobaricLobe(r,{x:p.x-size*.08,y:p.y-size*.16},size*.66,heat**.96,i%3?middle:hot);
 }
 thermobaricLobe(r,core,radius*core.scale*.62,heat**.94,middle);
 thermobaricLobe(r,{x:core.x-8*core.scale,y:core.y-17*core.scale},radius*core.scale*.39,heat**1.18,hot);
 if(flash>0){
  const w=radius*core.scale*.25,h=w*.63;
  c.globalAlpha=flash**.69;r.poly([{x:core.x-w,y:core.y-h*.08},{x:core.x-w*.62,y:core.y-h*.63},
   {x:core.x-w*.20,y:core.y-h*.59},{x:core.x+w*.14,y:core.y-h},{x:core.x+w*.55,y:core.y-h*.43},
   {x:core.x+w,y:core.y+h*.05},{x:core.x+w*.47,y:core.y+h*.45},{x:core.x-w*.61,y:core.y+h*.46}],'#fff6c2');
 }
 return radius;
}

function drawThermobaricPlumes(r,x,z,age,life,seed){
 const c=r.ctx,lift=1-(1-clamp(age/1.23))**1.75,plumes=16,puffs=[];
 for(let i=0;i<plumes;i++){
  const angle=(i+jitter(seed,451+i))*TAU/plumes;
  const distance=(34+79*jitter(seed,470+i))*(.45+.80*lift)+age*36;
  const height=21+lift*(45+jitter(seed,489+i)*137)+age*23;
  const p=r.project(x+Math.cos(angle)*distance+age*21,z+Math.sin(angle)*distance,height);
  const size=(52+lift*113+33*jitter(seed,507+i))*p.scale;
  puffs.push({p,size,i});
 }
 puffs.sort((a,b)=>a.p.y-b.p.y);
 for(const {p,size,i} of puffs){
  const opacity=life**1.23*(.42+.34*lift)*(.84+.16*jitter(seed,525+i));
  smoke(r,{x:p.x-size*.12,y:p.y+size*.09},size*1.08,opacity*.62);
  smoke(r,p,size,opacity);
  c.globalAlpha=opacity*.37;
  r.rect(p.x-size*.34,p.y-size*.20,size*.63,size*.14,i%3?'#846e61':'#a58569');
  c.globalAlpha=opacity*.18;
  r.rect(p.x-size*.39,p.y-size*.02,size*.36,size*.13,'#b59276');
 }
 return plumes;
}

function drawThermobaricEmbers(r,x,z,age,seed){
 const glow=1-clamp(age/.98);
 if(glow<=0)return 0;
 const c=r.ctx,embers=34,burst=THERMOBARIC_RULES.BURST_RADIUS,progress=clamp(age/.98);
 for(let i=0;i<embers;i++){
  const angle=(i+jitter(seed,545+i))*TAU/embers;
  const distance=burst*(.18+progress*(.36+jitter(seed,581+i)*.95));
  const height=8+Math.sin(progress*Math.PI*.9)*(20+jitter(seed,616+i)*148);
  const spark=r.project(x+Math.cos(angle)*distance,z+Math.sin(angle)*distance,height);
  const tail=r.project(x+Math.cos(angle)*distance*.85,z+Math.sin(angle)*distance*.85,height*.86);
  sparkLight(r,'blastLight',tail,spark,spark.scale,glow,i);
  c.globalAlpha=glow**.87*(.54+.44*jitter(seed,651+i));
  const color=i%4?'#ed853f':'#ffe493';
  r.line(tail,spark,color,Math.max(1,1.7*spark.scale));
  r.rect(spark.x,spark.y,(2+i%3)*spark.scale,(2+i%2)*spark.scale,i%4?'#ffab5c':'#fff1b0');
 }
 return embers;
}

function drawThermobaricBurst(r,area,age){
 const rules=THERMOBARIC_RULES,{x,z,radius}=area,c=r.ctx,p=r.project(x,z),seed=area.burstId;
 if(!visible(r,p,(radius+270)*p.scale))return null;
 const life=clamp(1-age/rules.VISUAL_SECONDS),waveAge=age-rules.WAVE_DELAY_SECONDS;
 const waveProgress=clamp(waveAge/rules.WAVE_SECONDS),waveRadius=radius*waveProgress;
 const waveFade=1-clamp((waveAge-rules.WAVE_SECONDS)/.39);
 c.save();
 const wavePatches=drawThermobaricWave(r,x,z,waveRadius,waveProgress,waveFade,seed);
 const plumes=drawThermobaricPlumes(r,x,z,age,life,seed);
 const fireballRadius=drawThermobaricFireball(r,x,z,age,seed);
 const embers=drawThermobaricEmbers(r,x,z,age,seed);
 c.restore();
 return {id:area.burstId,age,waveRadius,flash:age<.24,plumes,fireballRadius,wavePatches,embers};
}

function drawRafaleMissile(r,missile){
 const c=r.ctx,p=r.project(missile.x,missile.z,missile.h),scale=p.scale*.92;
 if(!visible(r,p,87*scale))return false;
 const lead=r.project(missile.x+missile.vx*.025,missile.z+missile.vz*.025,Math.max(0,missile.h+missile.vh*.025));
 const angle=Math.atan2(lead.y-p.y,lead.x-p.x),flame=Math.floor(missile.age*52)%3;
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.rotate(angle);c.scale(scale,scale);
 const fill=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
 const tail=-65-flame*6,ink=lightInk(r,'exhaustLight',0);
 exhaustLight(r,p,angle,35*scale,43*scale);
 c.globalAlpha=.42*ink;
 aircraftFace(c,[[tail,0],[tail+17,-4],[-35,-6],[-18,-5],[-18,5],[-39,6],[tail+13,3]],'#d66b3f');
 c.globalAlpha=.93*ink;
 aircraftFace(c,[[tail+7,0],[tail+24,-3],[-31,-4],[-18,-3],[-18,3],[-39,4],[tail+20,2]],'#ffad50');
 c.globalAlpha=ink;
 fill(-47-flame*3,-1,28+flame*3,2,'#fff6be');fill(-30,-2,12,4,'#fffde8');
 c.globalAlpha=1;
 fill(-22,-4,28,9,'#18272c');
 fill(-21,-3,25,7,'#677e80');fill(-20,-3,25,2,'#b8ccc6');fill(-20,2,24,2,'#334955');
 for(const y of [-9,4]){
  fill(-19,y,7,5,'#233a43');fill(-18,y+1,5,3,'#869fa1');
  fill(-4,y+1,3,4,'#536e74');
 }
 fill(-9,-3,2,7,'#d5a558');fill(3,-2,5,5,'#adc0bc');fill(8,-1,4,3,'#c6d6c9');fill(11,0,2,1,'#efe5ae');
 c.restore();return true;
}

export function drawIncendiaryAirstrike(r,s,drawPlane=drawF4E){
 const aircraft=[];
 for(const plane of s.planes??[]){
  const shape=drawPlane(r,plane);
  if(shape)aircraft.push(shape);
 }
 let bombs=0;
 for(const bomb of s.bombs??[])if(drawBomb(r,bomb))bombs++;
 if(s.attackPattern==='thermobaric'){
  const bursts=[];
  for(const area of s.areas??[]){
   const age=s.age-area.impactAt;
   if(area.impacted&&age>=0&&age<THERMOBARIC_RULES.VISUAL_SECONDS){
    const burst=drawThermobaricBurst(r,area,age);if(burst)bursts.push(burst);
   }
  }
  return {planes:aircraft.length,aircraft,bombs,bursts};
 }
 if(s.attackPattern==='rafale-guided'){
  let missiles=0;
  for(const missile of s.missiles??[])if(drawRafaleMissile(r,missile))missiles++;
  return {planes:aircraft.length,aircraft,bombs,missiles};
 }
 return {planes:aircraft.length,aircraft,bombs};
}
