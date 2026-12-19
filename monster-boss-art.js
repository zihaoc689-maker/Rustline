import {HORDE_BOSS_RULES,MONSTER_VARIANTS} from './monster-horde.js';

const INK='#17191d',SHADOW='#292a31',SLATE='#3c4147',STONE='#535859',RIDGE='#77756a';
const SEAM='#292c32',BASALT='#464b50',WORN='#8e8a77',QUARTZ='#a7a08b';
export const MONSTER_BOSS_ART_SCALE=HORDE_BOSS_RULES.BODY_SCALE;
const RUST='#70433a',SCALE=1.94*MONSTER_BOSS_ART_SCALE,WIDTH=270,HEIGHT=176,ANCHOR_X=121,ANCHOR_Y=143;
const TAU=Math.PI*2,OUTLINE_WIDTH=2.25;
const GAUNTLET_OUTLINE=[[-12,-12],[4,-18],[19,-12],[22,7],[17,17],[24,27],[20,42],[5,49],[-13,44],[-23,31],[-19,21],[-10,15]];
const DORSAL_OUTLINE=[[-46,-77],[-56,-96],[-46,-103],[-50,-126],[-27,-111],[-15,-113],[-15,-133],[8,-116],[16,-106],[15,-76]];
const TORSO_OUTLINE=[[-38,-101],[-17,-110],[16,-105],[35,-91],[35,-72],[23,-57],[19,-40],[-8,-36],[-26,-45],[-32,-57],[-48,-69]];
const HEAD_OUTLINE=[[6,-105],[9,-119],[21,-125],[31,-121],[42,-107],[54,-103],[56,-94],[51,-87],[39,-86],[33,-91],[22,-90],[11,-98]];
const SHOULDER_OUTLINE=[[-48,-85],[-40,-106],[-24,-117],[-13,-112],[-11,-99],[-5,-90],[-17,-73],[-39,-70],[-50,-77]];

export const MONSTER_BOSS_ART_BOUNDS=Object.freeze({
 side:284*MONSTER_BOSS_ART_SCALE,top:280*MONSTER_BOSS_ART_SCALE,bottom:64*MONSTER_BOSS_ART_SCALE,
});
export const MONSTER_BOSS_MAX_HORIZONTAL_REACH=MONSTER_BOSS_ART_BOUNDS.side;
let art;

function spriteSurface(){
 if(art)return art;
 if(typeof OffscreenCanvas==='function')art=new OffscreenCanvas(WIDTH,HEIGHT);
 else if(typeof document!=='undefined'){
  art=document.createElement('canvas');art.width=WIDTH;art.height=HEIGHT;
 }
 return art;
}

function plate(c,points,fill,outline=INK){
 c.beginPath();
 points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.closePath();c.fillStyle=fill;c.fill();
 if(outline){c.strokeStyle=outline;c.stroke();}
}

function patch(c,color,x,y,w,h){
 c.fillStyle=color;c.fillRect(x,y,w,h);
}

function chips(c,color,marks){
 c.fillStyle=color;
 for(const [x,y,w,h] of marks)c.fillRect(x,y,w,h);
}

const legOutline=(step,lift)=>[[-15,-49],[10,-49],[13,-34],[7+step,-23],[15+step,-9-lift],[24+step,-7-lift],
 [29+step,1-lift],[-17+step,1-lift],[-22+step,-5-lift],[-13+step,-20],[-16,-35]];

function leg(c,x,step,lift,near){
 c.save();c.translate(x,0);
 plate(c,legOutline(step,lift),near?SLATE:SHADOW);
 plate(c,[[-11,-42],[5,-43],[7,-34],[1+step,-25],[-11+step,-24],[-13,-34]],near?STONE:SLATE,null);
 plate(c,[[-11,-41],[-5,-42],[2,-36],[-2+step,-30],[-10+step,-28],[-12,-34]],near?BASALT:SHADOW,null);
 plate(c,[[0,-40],[5,-41],[6,-35],[1+step,-30],[-3+step,-33]],near?RIDGE:STONE,null);
 plate(c,[[-12+step,-25],[-3+step,-30],[6+step,-28],[10+step,-22],[4+step,-18],[-10+step,-19]],near?BASALT:SHADOW);
 patch(c,near?RIDGE:STONE,-9+step,-25,7,2);
 c.translate(step,-lift);
 plate(c,[[-11,-21+lift],[4,-21+lift],[12,-12],[22,-7],[23,-3],[-16,-3],[-17,-7]],near?RIDGE:STONE,null);
 plate(c,[[-10,-19+lift],[-5,-18+lift],[-6,-12],[1,-10],[10,-10],[13,-6],[-14,-6]],near?BASALT:SLATE,null);
 chips(c,near?WORN:BASALT,[[0,-17+lift,4,2],[7,-11,5,2],[14,-8,6,2]]);
 chips(c,INK,[[-15,-4,11,3],[-2,-4,8,3],[8,-4,9,3],[19,-4,7,3],[17,-7,2,5]]);
 patch(c,near?STONE:SHADOW,1,-4,3,1);
 c.restore();
}

function gauntlet(c,x,y,angle,near,crack,glow,heated){
 c.save();c.translate(x,y);c.rotate(angle);
 plate(c,GAUNTLET_OUTLINE,near?SLATE:SHADOW);
 plate(c,[[-11,-12],[6,-14],[15,-8],[17,7],[10,15],[-6,12]],near?STONE:SLATE,null);
 plate(c,[[-9,-12],[5,-14],[13,-9],[7,-7],[-3,-8],[-9,-3]],near?RIDGE:STONE,null);
 plate(c,[[9,-6],[16,-4],[16,7],[10,13],[5,11],[10,4]],near?BASALT:SHADOW,null);
 chips(c,SEAM,[[-3,0,4,2],[0,2,2,5],[2,7,4,2]]);
 plate(c,[[-10,11],[9,13],[17,10],[16,16],[10,20],[-13,19]],near?BASALT:SHADOW,SEAM);
 patch(c,near?RIDGE:STONE,-8,15,8,2);
 plate(c,[[-15,22],[10,19],[20,27],[17,38],[5,44],[-8,41],[-19,31]],near?STONE:SLATE);
 plate(c,[[-15,23],[7,21],[14,25],[8,30],[-16,29]],near?RIDGE:STONE,null);
 plate(c,[[-18,31],[-8,33],[6,32],[13,39],[5,43],[-7,40]],near?BASALT:SHADOW,null);
 plate(c,[[11,22],[19,27],[16,36],[11,35],[13,28],[8,25]],near?BASALT:SHADOW,null);
 chips(c,near?WORN:BASALT,[[-13,24,6,2],[-15,27,4,2],[-5,22,4,1],[9,29,3,2]]);
 if(near){
  plate(c,[[4,20],[1,27],[7,29],[1,33],[-2,38],[-5,37],[-5,34],[-11,35],[-10,31],[-4,28],[-6,25],[-3,22]],SHADOW,null);
  plate(c,[[3,21],[-1,28],[3,29],[-3,33],[-2,37],[-6,33],[-10,34],[-7,31],[-3,28],[-4,24]],crack,null);
  if(heated)plate(c,[[-1,26],[-1,28],[2,29],[-3,32],[-7,32],[-3,30]],glow,null);
  chips(c,INK,[[14,29,4,2],[12,34,5,2],[8,38,4,2],[-10,38,3,1]]);
 }
 c.restore();
}

function torso(c,crack,glow,heated,corePulse){
 // Asymmetric slabs and dorsal spines identify the boss at a distance.
 plate(c,DORSAL_OUTLINE,SHADOW);
 plate(c,[[-47,-122],[-33,-111],[-37,-103],[-45,-107]],RIDGE,null);
 plate(c,[[-13,-129],[2,-117],[5,-109],[-7,-114]],STONE,null);
 plate(c,[[-47,-121],[-40,-116],[-42,-114],[-44,-116]],WORN,null);
 plate(c,[[-12,-126],[-2,-119],[1,-115],[-8,-120]],RIDGE,null);
 patch(c,BASALT,-50,-96,6,3);
 plate(c,TORSO_OUTLINE,SLATE);
 plate(c,[[-29,-96],[-12,-105],[9,-102],[23,-91],[10,-83],[-15,-81],[-32,-87]],RIDGE,null);
 plate(c,[[-13,-103],[7,-101],[15,-95],[9,-92],[-4,-96],[-14,-95]],WORN,null);
 plate(c,[[-15,-94],[-4,-95],[10,-89],[3,-85],[-14,-83],[-24,-87]],STONE,null);
 plate(c,[[-31,-81],[-12,-75],[-4,-57],[-14,-46],[-27,-53],[-31,-65],[-39,-72]],SHADOW,null);
 plate(c,[[-30,-73],[-17,-71],[-10,-59],[-13,-54],[-24,-58],[-27,-66]],BASALT,null);
 plate(c,[[-27,-66],[-20,-64],[-17,-58],[-24,-60]],RIDGE,null);
 plate(c,[[-15,-58],[7,-54],[25,-61],[19,-48],[7,-42],[-12,-44]],STONE);
 plate(c,[[-12,-52],[-2,-50],[9,-52],[19,-55],[12,-47],[4,-44],[-10,-47]],BASALT,null);
 plate(c,[[3,-94],[24,-91],[34,-81],[30,-68],[17,-57],[4,-63],[-3,-74]],INK);
 plate(c,[[0,-77],[6,-86],[15,-89],[26,-86],[31,-80],[26,-82],[16,-85],[7,-82],[4,-73]],SHADOW,null);
 plate(c,[[14,-60],[26,-69],[30,-76],[31,-71],[26,-66],[17,-58]],RUST,null);
 plate(c,[[4,-79],[14,-85],[26,-82],[27,-73],[17,-63],[7,-67]],RUST,null);
 plate(c,[[7,-79],[15,-83],[24,-80],[25,-75],[20,-68],[17,-65],[8,-68],[5,-73]],crack,null);
 plate(c,[[9,-79],[16,-81],[21,-78],[18,-75],[16,-69],[10,-70],[8,-74]],glow,null);
 if(corePulse){
  c.save();c.globalAlpha=corePulse;
  chips(c,'#ffedb8',[[12,-78,6,2],[12,-76,4,3],[13,-73,2,2]]);
  c.restore();
 }
 chips(c,SHADOW,[[-14,-51,7,3],[-6,-46,7,3],[15,-49,6,3],[-27,-70,5,3]]);
 chips(c,heated?crack:RUST,[[-13,-51,4,1],[-5,-46,4,1],[16,-49,3,1],[-26,-70,3,1]]);
 chips(c,heated?glow:STONE,[[2,-87,2,1],[27,-83,2,1],[25,-69,2,1],[6,-66,2,1]]);
}

function head(c,crack,glow,heated){
 plate(c,HEAD_OUTLINE,STONE);
 plate(c,[[12,-118],[21,-122],[29,-119],[38,-109],[29,-111],[18,-107],[10,-109]],RIDGE,null);
 plate(c,[[12,-115],[20,-121],[27,-120],[30,-116],[22,-117],[15,-112]],WORN,null);
 plate(c,[[9,-108],[17,-107],[24,-103],[29,-98],[31,-92],[21,-92],[13,-98]],BASALT,null);
 plate(c,[[12,-105],[21,-101],[23,-97],[18,-98],[13,-101]],SLATE,null);
 chips(c,BASALT,[[22,-116,5,2],[25,-114,5,2],[29,-112,2,2]]);
 patch(c,QUARTZ,19,-119,4,1);
 plate(c,[[29,-108],[42,-105],[50,-100],[44,-96],[31,-98],[24,-104]],INK,null);
 patch(c,heated?RUST:SLATE,31,-104,12,2);
 patch(c,crack,33,-102,12,3);patch(c,glow,39,-102,5,2);
 plate(c,[[44,-104],[52,-102],[54,-99],[49,-100]],RIDGE,null);
 plate(c,[[36,-94],[51,-94],[51,-89],[40,-89]],SHADOW,null);
 chips(c,RIDGE,[[39,-93,3,2],[44,-93,4,2],[50,-96,2,2]]);
 chips(c,INK,[[30,-113,3,2],[34,-111,2,2],[47,-90,2,2],[28,-97,2,1]]);
}

function shoulder(c,crack,glow,heated){
 plate(c,SHOULDER_OUTLINE,SLATE);
 plate(c,[[-45,-88],[-38,-103],[-25,-113],[-17,-110],[-19,-101],[-30,-93]],RIDGE,null);
 plate(c,[[-47,-81],[-31,-88],[-13,-95],[-9,-90],[-19,-77],[-38,-73]],STONE,null);
 plate(c,[[-38,-102],[-25,-112],[-20,-110],[-27,-105],[-35,-100],[-39,-95],[-42,-95]],WORN,null);
 plate(c,[[-42,-84],[-34,-89],[-18,-89],[-14,-85],[-21,-78],[-37,-75]],BASALT,null);
 plate(c,[[-15,-111],[-13,-103],[-17,-99],[-21,-101]],BASALT,null);
 plate(c,[[-35,-105],[-33,-101],[-35,-96],[-30,-96],[-23,-93],[-30,-86],[-29,-82],[-37,-88],[-40,-86],[-39,-90],[-36,-94],[-41,-97]],SHADOW,null);
 plate(c,[[-35,-102],[-34,-98],[-36,-95],[-30,-95],[-25,-92],[-32,-87],[-30,-83],[-36,-88],[-39,-87],[-35,-94],[-39,-97]],heated?crack:RUST,null);
 if(heated)plate(c,[[-35,-98],[-35,-95],[-30,-94],[-28,-92],[-34,-88],[-33,-92]],glow,null);
 chips(c,INK,[[-39,-80,5,2],[-29,-83,3,3],[-23,-84,4,2],[-20,-86,2,2],[-15,-108,2,2]]);
 chips(c,QUARTZ,[[-26,-110,3,1],[-30,-107,2,1]]);
}

export function monsterBossAnimation(unit,gameTime){
 const dead=unit.hp<=0||unit.state==='death';
 const state=dead?'death':unit.crouched&&!unit.moving?'crouch':unit.anim||unit.state||'idle';
 return {anim:state==='mounted'?'idle':state,
  time:unit.moving?gameTime+((unit.id??0)%11)*.031:unit.animTime??gameTime,
  gait:unit.moving?MONSTER_VARIANTS.overlord.gaitRate:1};
}

function bossBodyPose(unit,{anim,time,gait}){
 const dead=anim==='death';
 const windup=dead?0:Math.max(0,Math.min(1,unit.bossAttackWindup??0));
 const fissure=unit.bossStrike?.kind==='fissure',barrage=unit.bossStrike?.kind==='barrage';
 const lean=windup*(fissure?8:barrage?-3:4);
 const walking=!dead&&!windup&&(anim==='walk'||anim==='run'||unit.moving);
 const stride=walking?Math.sin(time*TAU*1.65*gait):0;
 const bob=walking?Math.round(Math.abs(stride)*5):Math.round(Math.sin(time*TAU*.74)*2);
 const fall=dead?Math.min(1,(unit.animTime??unit.deadTime??0)/.76):0;
 return {dead,windup,fall,torsoX:Math.round(lean),torsoY:bob+Math.round(windup*(barrage?-1:5)),
  farLeg:[-12,Math.round(stride*12),Math.round(Math.max(0,-stride)*7)],
  nearLeg:[17,-Math.round(stride*12),Math.round(Math.max(0,stride)*7)],
  farArm:[25,-83,-.4-windup*(fissure?.24:barrage?2.05:1.4)+stride*.33],
  nearArm:[-25+Math.round(windup*(fissure?24:barrage?7:22)),-78-Math.round(windup*(barrage?18:9)),
   -.24-windup*(fissure?1.82:barrage?2.37:1.32)-stride*.28]};
}

function placePolygon(points,x,y,angle=0){
 const cos=Math.cos(angle),sin=Math.sin(angle);
 return points.map(([px,py])=>[x+px*cos-py*sin,y+px*sin+py*cos]);
}

function rasterizePolygon(rows,points){
 const minY=Math.max(-ANCHOR_Y,Math.ceil(Math.min(...points.map(([,y])=>y))-.5));
 const maxY=Math.min(HEIGHT-ANCHOR_Y,Math.ceil(Math.max(...points.map(([,y])=>y))-.5));
 for(let row=minY;row<maxY;row++){
  const y=row+.5,edges=[];
  for(let i=0,j=points.length-1;i<points.length;j=i++){
   const [ax,ay]=points[j],[bx,by]=points[i];
   if((ay>y)!==(by>y))edges.push(ax+(bx-ax)*(y-ay)/(by-ay));
  }
  edges.sort((a,b)=>a-b);
  for(let i=0;i<edges.length;i+=2){
   const left=Math.max(-ANCHOR_X,Math.ceil(edges[i]-.5));
   const right=Math.min(WIDTH-ANCHOR_X,Math.ceil(edges[i+1]-.5));
   if(left<right)rows[row+ANCHOR_Y].push([left,right]);
  }
 }
}

function rasterizeOutlinedPlate(rows,points){
 rasterizePolygon(rows,points);
 const normals=points.map(([x,y],i)=>{
  const [nx,ny]=points[(i+1)%points.length],length=Math.hypot(nx-x,ny-y);
  return [(ny-y)*OUTLINE_WIDTH/(2*length),(x-nx)*OUTLINE_WIDTH/(2*length)];
 });
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],n=normals[i],p=normals[(i+points.length-1)%points.length];
  const offset=([x,y],[dx,dy],sign)=>[x+dx*sign,y+dy*sign];
  rasterizePolygon(rows,[offset(a,n,1),offset(b,n,1),offset(b,n,-1),offset(a,n,-1)]);
  for(const sign of [-1,1])rasterizePolygon(rows,[a,offset(a,p,sign),offset(a,n,sign)]);
 }
}

// The carapace and legs only have a small set of integer poses. Reuse
// their exact scan lines while keeping continuously rotating arms precise.
const bossMasks=new WeakMap(),plateRows=new Map();
function addPlateRows(rows,key,paint){
 let lines=plateRows.get(key);
 if(!lines){
  lines=Array.from({length:HEIGHT},()=>[]);
  paint(lines);
  if(plateRows.size>=96)plateRows.delete(plateRows.keys().next().value);
  plateRows.set(key,lines);
 }
 for(let i=0;i<lines.length;i++)if(lines[i].length)rows[i].push(...lines[i]);
}
export function monsterBossSpritePose(unit,gameTime=0){
 const animation=monsterBossAnimation(unit,gameTime),facing=unit.facing<0?-1:1;
 const {torsoX,torsoY,farLeg,nearLeg,farArm,nearArm}=bossBodyPose(unit,animation);
 const key=[torsoX,torsoY,...farLeg,...nearLeg,...farArm,...nearArm].join(':');
 let poses=bossMasks.get(unit);
 if(!poses)bossMasks.set(unit,poses=new Map());
 const saved=poses.get(key);
 if(saved)return {silhouette:saved,scaleX:SCALE,scaleY:SCALE,facing};
 const rows=Array.from({length:HEIGHT},()=>[]);
 for(const [x,step,lift] of [farLeg,nearLeg])addPlateRows(rows,'leg:'+x+':'+step+':'+lift,
  lines=>rasterizeOutlinedPlate(lines,placePolygon(legOutline(step,lift),x,0)));
 addPlateRows(rows,'torso:'+torsoX+':'+torsoY,lines=>{
  for(const points of [DORSAL_OUTLINE,TORSO_OUTLINE,HEAD_OUTLINE,SHOULDER_OUTLINE])
   rasterizeOutlinedPlate(lines,placePolygon(points,torsoX,torsoY));
 });
 for(const [x,y,angle] of [farArm,nearArm])
  rasterizeOutlinedPlate(rows,placePolygon(GAUNTLET_OUTLINE,x+torsoX,y+torsoY,angle));
 let left=Infinity,right=-Infinity,top=HEIGHT,bottom=0;
 const silhouetteRows=rows.map((row,i)=>{
  const spans=[];
  row.sort((a,b)=>a[0]-b[0]);
  for(const [start,end] of row){
   if(spans.length&&start<=spans.at(-1))spans[spans.length-1]=Math.max(spans.at(-1),end);
   else spans.push(start,end);
  }
  if(spans.length){
   left=Math.min(left,spans[0]);right=Math.max(right,spans.at(-1));
   top=Math.min(top,i);bottom=i+1;
  }
  return spans;
 });
 const silhouette={left,right,top:top-ANCHOR_Y,bottom:bottom-ANCHOR_Y,rows:silhouetteRows.slice(top,bottom)};
 if(poses.size>=24)poses.delete(poses.keys().next().value);
 poses.set(key,silhouette);
 return {silhouette,scaleX:SCALE,scaleY:SCALE,facing};
}

export function drawMonsterBoss(renderer,unit,origin,{anim,time,gait,alpha}){
 const canvas=spriteSurface(),c=canvas?.getContext('2d');
 if(!c)return null;
 const {dead,windup,fall,torsoX,torsoY,farLeg,nearLeg,farArm,nearArm}=bossBodyPose(unit,{anim,time,gait});
 const phase2=!dead&&(unit.bossPhase===2||unit.bossEnraged);
 const crack=dead?'#73514c':phase2?'#ff664b':windup?'#ffc16b':'#ca764e';
 const glow=dead?'#87665a':phase2?'#ffc476':windup?'#ffe2a3':'#ffbf78';
 const heated=phase2||windup>0;
 const corePulse=dead?0:Math.min(1,(heated ? .57 : .28)+.13*Math.round(Math.sin(time*TAU*(heated?2.08:.85)))+windup*.3);
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,WIDTH,HEIGHT);
 c.save();c.translate(ANCHOR_X-Math.round(fall*55),ANCHOR_Y-Math.round(fall*31));
 c.rotate(fall*1.48);c.lineWidth=OUTLINE_WIDTH;c.lineJoin='bevel';
 leg(c,...farLeg,false);
 leg(c,...nearLeg,true);
 c.translate(torsoX,torsoY);
 gauntlet(c,...farArm,false,crack,glow,heated);
 torso(c,crack,glow,heated,corePulse);
 head(c,crack,glow,heated);
 gauntlet(c,...nearArm,true,crack,glow,heated);
 shoulder(c,crack,glow,heated);
 c.restore();

 const scale=Math.max(.25,origin.scale*SCALE),facing=unit.facing<0?-1:1;
 const target=renderer.ctx;
 target.save();target.globalAlpha=alpha;target.imageSmoothingEnabled=false;
 target.translate(renderer.snap(origin.x),renderer.snap(origin.y));target.scale(facing*scale,scale);
 target.drawImage(canvas,-ANCHOR_X,-ANCHOR_Y);
 target.restore();
 const [left,top,right,bottom]=dead?[-63,-136,119,28]:[-60,-139,windup?85:61,6];
 return {x:origin.x+(facing<0?-right:left)*scale,y:origin.y+top*scale,w:(right-left)*scale,h:(bottom-top)*scale};
}

function ringOnScreen(renderer,{x,z,radius}){
 const center=renderer.project(x,z);
 const left=renderer.project(x-radius,z),right=renderer.project(x+radius,z);
 const far=renderer.project(x,z-radius),near=renderer.project(x,z+radius);
 const extra=radius*.04*center.scale+8;
 return right.x>=-extra&&left.x<=renderer.width+extra&&near.y>=-extra&&far.y<=renderer.height+extra;
}

function fissureFootprint(renderer,strike,radius,reach=1){
 const {originX,originZ,x,z}=strike,heading=Math.atan2(z-originZ,x-originX);
 const endX=originX+(x-originX)*reach,endZ=originZ+(z-originZ)*reach;
 const points=[];
 for(let i=0;i<=14;i++){
  const angle=heading+Math.PI/2+Math.PI*i/14;
  points.push(renderer.project(originX+Math.cos(angle)*radius,originZ+Math.sin(angle)*radius));
 }
 for(let i=0;i<=14;i++){
  const angle=heading-Math.PI/2+Math.PI*i/14;
  points.push(renderer.project(endX+Math.cos(angle)*radius,endZ+Math.sin(angle)*radius));
 }
 return points;
}

function footprintOnScreen(renderer,points){
 const margin=16;
 return points.some(p=>p.x>=-margin)&&points.some(p=>p.x<=renderer.width+margin)&&
  points.some(p=>p.y>=-margin)&&points.some(p=>p.y<=renderer.height+margin);
}

function drawFissureWarning(renderer,strike,progress){
 const {radius}=strike,footprint=fissureFootprint(renderer,strike,radius);
 if(!footprintOnScreen(renderer,footprint))return;
 renderer.poly(footprint,'#862e514a','#ff8eb0');
 if(progress>0)renderer.poly(fissureFootprint(renderer,strike,radius*.48,progress),'#bc486256','#ffc4ce');
 const {originX,originZ,x,z}=strike,heading=Math.atan2(z-originZ,x-originX);
 for(let i=1;i<5;i++){
  const fraction=i/5,dx=originX+(x-originX)*fraction,dz=originZ+(z-originZ)*fraction;
  const tip=renderer.project(dx+Math.cos(heading)*20,dz+Math.sin(heading)*20);
  for(const sign of [-1,1]){
   const tail=renderer.project(dx+Math.cos(heading+sign*2.18)*21,dz+Math.sin(heading+sign*2.18)*21);
   renderer.line(tail,tip,progress>=fraction?'#ffd8dd':'#ee91b3',2);
  }
 }
}

function drawBarrageWarning(renderer,strike,progress){
 const {radius,zones}=strike;
 for(const [index,zone] of zones.entries()){
  if(!ringOnScreen(renderer,{...zone,radius}))continue;
  renderer.groundRing(zone.x,zone.z,radius,'#ffe48a','#946a284b');
  if(progress>0)renderer.groundRing(zone.x,zone.z,radius*(1-.67*progress),'#fff2baa6',null);
  const center=renderer.project(zone.x,zone.z),s=Math.max(1,center.scale),fall=(1-progress)*16*s;
  for(const y of [-8,3]){
   const tip={x:center.x,y:center.y+(y+6)*s-fall};
   renderer.line({x:center.x-7*s,y:center.y+y*s-fall},tip,'#fff0b2',2);
   renderer.line({x:center.x+7*s,y:center.y+y*s-fall},tip,'#fff0b2',2);
  }
  if(progress>.5){
   const drop=1-progress,side=index%2===0?1:-1;
   const rock=renderer.project(zone.x+drop*26*side,zone.z,drop*250+12);
   drawBarrageRock(renderer,rock,Math.max(6,Math.min(19,radius*.15)*rock.scale),side);
  }
 }
}

function drawBarrageRock(renderer,center,size,facing){
 const points=vertices=>vertices.map(([x,y])=>({x:center.x+x*size*facing,y:center.y+y*size}));
 renderer.poly(points([[-1,-.1],[-.6,-.67],[.18,-.76],[.87,-.44],[1,.18],[.43,.67],[-.32,.75],[-.9,.47]]),'#605650','#2e2929');
 renderer.poly(points([[-.9,-.12],[-.57,-.61],[.12,-.69],[.57,-.4],[.13,-.21],[-.39,-.27]]),'#a29a7a');
 renderer.poly(points([[.13,-.21],[.57,-.4],[.84,-.35],[.92,.19],[.42,.61],[.12,.22]]),'#403733');
 renderer.poly(points([[-.39,-.27],[.13,-.21],[.04,.03],[-.45,.11],[-.73,-.08]]),'#b4a17c');
}

export function drawMonsterBossWarning(renderer,unit){
 const strike=unit.bossStrike;
 if(!strike||unit.hp<=0||unit.state==='death')return;
 const progress=Math.min(1,Math.max(0,unit.bossAttackWindup??0)),{x,z,radius}=strike;
 if(strike.kind==='fissure')return drawFissureWarning(renderer,strike,progress);
 if(strike.kind==='barrage')return drawBarrageWarning(renderer,strike,progress);
 if(!ringOnScreen(renderer,strike))return;
 const phase2=unit.bossPhase===2;
 renderer.groundRing(x,z,radius,phase2?'#ffa27c':'#ffcc81',phase2?'#a532354d':'#a6423243');
 if(progress>0)renderer.groundRing(x,z,radius*progress,'#ffb778a6','#d35e372c');
 const center=renderer.project(x,z),s=Math.max(1,center.scale);
 renderer.rect(center.x-6*s,center.y-s,12*s,2*s,'#ffd28f');
 renderer.rect(center.x-s,center.y-6*s,2*s,12*s,'#ffd28f');
}

function drawSlamImpact(renderer,{x,z,radius},progress){
 if(!ringOnScreen(renderer,{x,z,radius}))return;
 const radiusAt=radius*(.24+.76*Math.sqrt(progress));
 renderer.groundRing(x,z,radiusAt,'#ffbe82','#b34d3038');
 renderer.groundRing(x,z,radiusAt*.86,'#f27852a6',null);
 for(let i=0;i<15;i++){
  const angle=(i+(i%4)*.09)*TAU/15,h=(25+i%4*12)*Math.sin(Math.PI*progress);
  const p=renderer.project(x+Math.cos(angle)*radiusAt,z+Math.sin(angle)*radiusAt,h);
  const s=Math.max(p.scale,1),color=i%3===0?'#ffe5a2':'#e48458';
  renderer.rect(p.x,p.y,4*s,2*s,color);
 }
}

function drawFissureImpact(renderer,strike,progress){
 const {originX,originZ,x,z,radius}=strike,footprint=fissureFootprint(renderer,strike,radius);
 if(!footprintOnScreen(renderer,footprint))return;
 renderer.poly(footprint,'#5e24364d','#ec779462');
 const heading=Math.atan2(z-originZ,x-originX),nx=-Math.sin(heading),nz=Math.cos(heading);
 let previous=renderer.project(originX,originZ);
 for(let i=1;i<=16;i++){
  const fraction=i/16,sway=i===16?0:radius*.32*Math.sin(i*2.9);
  const px=originX+(x-originX)*fraction+nx*sway,pz=originZ+(z-originZ)*fraction+nz*sway;
  const point=renderer.project(px,pz),scale=point.scale;
  renderer.line(previous,point,'#a43452',Math.max(4,11*scale));
  renderer.line(previous,point,i%3===0?'#ffe0b4':'#f793b0',Math.max(2,3*scale));
  if(i%2===0){
   const scatter=radius*(.28+.55*progress)*(i%4===0?1:-1);
   const chip=renderer.project(px+nx*scatter,pz+nz*scatter,(42+i%3*18)*Math.sin(Math.PI*progress));
   renderer.line(point,renderer.project(px+nx*scatter*.63,pz+nz*scatter*.63),'#f17997',2);
   renderer.rect(chip.x,chip.y,Math.max(3,7*scale),Math.max(2,4*scale),i%4===0?'#e4a396':'#803e4c');
  }
  previous=point;
 }
}

function drawBarrageImpact(renderer,strike,progress){
 const {radius,zones}=strike;
 for(const [index,zone] of zones.entries()){
  if(!ringOnScreen(renderer,{...zone,radius}))continue;
  const radiusAt=radius*(.26+.74*Math.sqrt(progress));
  renderer.groundRing(zone.x,zone.z,radiusAt,'#ffdb91','#b66c363b');
  renderer.groundRing(zone.x,zone.z,radiusAt*.66,'#f7ae78b4',null);
  for(let i=0;i<8;i++){
   const angle=(i/8+index*.13)*TAU,h=(28+i%3*16)*Math.sin(Math.PI*progress);
   const p=renderer.project(zone.x+Math.cos(angle)*radiusAt,zone.z+Math.sin(angle)*radiusAt,h);
   const s=Math.max(1,p.scale);
   renderer.rect(p.x,p.y,5*s,3*s,i%3===0?'#fff4bd':'#b16d46');
  }
 }
}

export function drawMonsterBossShockwave(renderer,effect){
 const {life,duration=.7}=effect,progress=Math.min(1,Math.max(0,1-life/duration));
 const c=renderer.ctx;c.save();c.globalAlpha*=1-progress;
 if(effect.kind==='fissure')drawFissureImpact(renderer,effect,progress);
 else if(effect.kind==='barrage')drawBarrageImpact(renderer,effect,progress);
 else drawSlamImpact(renderer,effect,progress);
 c.restore();
}
