import {lightInk} from './light-settings.js';
import {fireLight} from './battle-lighting.js';
import {bulletHeightAt,HEAVY_FLAME_WAKE} from './ballistics.js';
import {drawHeavyRpgGraphic} from './heavy-rpg.js';

export const HEAVY_FLAME_MUZZLE_X=71;

// Both weapon graphics use the local held-weapon pivot, so they also work in the supply panel.
export function drawHeavyWeaponGraphic(ctx,key){
 if(key==='HeavyRPG')return drawHeavyRpgGraphic(ctx);
 if(key!=='HeavyFlamethrower')return;
 const tile=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
 const ink='#14252a',steel='#657672',light='#aeafa0',body='#8c6943';
 tile(-21,-5,23,10,ink);tile(-19,-3,17,5,'#59665b');
 tile(-7,-8,28,16,ink);tile(-5,-6,24,11,body);tile(-3,-6,21,2,'#baa073');
 tile(17,-4,18,8,ink);tile(17,-2,17,4,steel);tile(18,-2,16,1,light);
 tile(26,-5,3,10,ink);tile(27,-4,1,8,'#a8a99a');
 tile(34,-6,7,12,ink);tile(35,-4,6,8,'#62564e');tile(37,-2,4,4,'#d7834d');
 tile(39,-1,2,2,'#fbc88d');
 tile(7,-13,9,6,ink);tile(9,-11,5,3,'#ab9783');
 tile(-3,2,7,13,ink);tile(-1,3,4,10,steel);
 tile(8,7,12,9,ink);tile(10,9,8,5,'#986442');tile(11,9,6,1,'#d39b56');
 tile(-17,0,9,5,'#bbc3aa');tile(11,5,10,4,'#a8ae97');
 tile(-6,5,4,3,'#303f3d');tile(16,0,2,3,'#d4ae6c');
 // Regulator, vented heat shield and hose coupling. The nozzle remains at x=41.
 tile(8,-12,6,4,'#4c5555');tile(9,-11,4,3,'#d2c8ad');tile(11,-10,1,2,'#a44a31');
 tile(-2,-5,14,8,'#423f35');tile(-1,-4,12,6,'#91633d');
 for(const x of [0,3,6,9]){tile(x,-3,2,4,ink);tile(x,-3,1,1,'#d09b5e');}
 tile(13,-5,4,4,'#3c4540');tile(14,-4,2,2,'#f0b45c');
 tile(18,1,7,1,'#383a3b');tile(30,1,4,1,'#383a3b');
 tile(31,-3,2,6,ink);tile(31,-3,1,4,'#adb7ac');
 tile(35,-4,2,1,'#dfb58c');tile(35,3,4,1,'#a35a37');
 tile(10,12,8,2,'#6c462b');tile(12,9,2,5,'#c7a268');tile(16,9,1,5,'#493b28');
}

export function drawHeavyFlameArms(renderer,unit){
 const {p,s,facing,angle}=renderer.aimPose(unit),ctx=renderer.ctx;
 const heat=renderer.game.time-(unit.lastShotAt??-Infinity);
 ctx.save();ctx.translate(renderer.snap(p.x),renderer.snap(p.y));ctx.scale(facing*s,s);ctx.rotate(angle);
 drawHeavyWeaponGraphic(ctx,'HeavyFlamethrower');
 if(heat<.13){
  const flare=1-Math.max(0,heat-.075)/.055;
  ctx.globalAlpha*=flare;
  ctx.beginPath();ctx.moveTo(39,0);ctx.lineTo(43,-4);ctx.lineTo(51,-2);ctx.lineTo(48,3);ctx.lineTo(42,4);ctx.closePath();
  ctx.fillStyle='#ff9e4b';ctx.fill();
  ctx.fillStyle='#fff2bb';ctx.fillRect(39,-1,7,2);
 }
 ctx.restore();
}

export function drawHeavyFlameProjectile(renderer,bullet,opacity=1,contact){
 const reach=Math.min(HEAVY_FLAME_WAKE.LENGTH,bullet.distance);
 if(reach<1||opacity<=0)return;
 const {ctx}=renderer,center=renderer.project(bullet);
 const tailDistance=bullet.distance-reach;
 const projectAt=distance=>renderer.project(bullet.originX+bullet.dx*distance,bullet.originZ+bullet.dz*distance,bulletHeightAt(bullet,distance));
 const seed=(bullet.id??0)*2.39996;
 const tongueReach=reach-(contact?0:Math.min(reach*.17,10+Math.sin(seed)*9));
 const head=contact?renderer.project(contact):projectAt(tailDistance+tongueReach);
 const trail=projectAt(tailDistance),margin=72*head.scale+4;
 if(Math.max(head.x,trail.x)<-margin||Math.min(head.x,trail.x)>renderer.width+margin||
  Math.max(head.y,trail.y)<-margin||Math.min(head.y,trail.y)>renderer.height+margin)return;

 // The first section grows out of the held nozzle and then joins the swept ray.
 const origin=projectAt(0);
 const mouth=bullet.flameNozzle&&tailDistance<110?renderer.aimPose(bullet.flameNozzle).muzzle:origin;
 const cooling=1-opacity,scale=Math.max(.3,head.scale);
 const directionX=head.x-trail.x,directionY=head.y-trail.y;
 const length=Math.hypot(directionX,directionY)||1,sideX=-directionY/length,sideY=directionX/length;
 const phase=seed-(renderer.game.time??bullet.age)*15;
 const contactX=contact?head.x-center.x:0,contactY=contact?head.y-center.y:0;
 const count=Math.min(17,Math.max(4,Math.ceil(reach/12)));
 const samples=[];
 for(let index=0;index<=count;index++){
  const f=index/count,distance=tailDistance+tongueReach*f,projected=projectAt(distance);
  const blend=Math.max(0,1-distance/110)**2,expansion=Math.min(1,distance/240);
  const wave=Math.sin(phase+distance*.052),curl=Math.sin(phase*.57+distance*.091);
  const drift=(wave*4+curl*1.7)*scale*expansion;
  const lift=(7+cooling*21)*scale*expansion;
  const fadeHead=Math.min(1,(1-f)*5),fadeTail=tailDistance>0?Math.min(1,f*5):.5+Math.min(.5,f*3);
  const width=(2+16*expansion)*scale*fadeHead*fadeTail*(.82+wave*.12+curl*.14)*(1+Math.sin(seed)*.17*expansion);
  samples.push({x:projected.x+(mouth.x-origin.x)*blend+contactX*f+sideX*drift,
   y:projected.y+(mouth.y-origin.y)*blend+contactY*f+sideY*drift-lift,
   left:width*(1+curl*.23),right:width*(.87-wave*.26)});
 }

 // Overlapping shaded silhouettes leave a narrow hot core and cooler licks at the rim.
 const base=ctx.globalAlpha,fade=opacity**1.3,glow=fade*opacity;
 for(const fraction of [.25,.72]){
  const p=samples[Math.round(count*fraction)];
  fireLight(renderer,p,Math.max(8*scale,p.left+p.right),glow*.49,phase*.055+fraction);
 }
 const paint=(segment,width,color,alpha,offset=0)=>{
  if(segment.length<2||alpha<.01)return;
  const front=segment.map(p=>({x:p.x+sideX*(p.left*width+offset),y:p.y+sideY*(p.left*width+offset)}));
  for(let index=segment.length-1;index>=0;index--){
   const p=segment[index];front.push({x:p.x-sideX*(p.right*width-offset),y:p.y-sideY*(p.right*width-offset)});
  }
  ctx.globalAlpha=base*alpha;
  renderer.poly(front,color);
 };
 ctx.save();
 paint(samples,1.42,'#918077',cooling*fade*.9,-3*scale);
 paint(samples,1.13,'#bd4529',fade*.63);
 paint(samples,.84,'#f26824',glow*.72);
 paint(samples.slice(0,-1),.47,'#ffa836',glow*.80,scale*.6);
 const hot=samples.slice(1,Math.max(3,Math.floor(count*.78)));
 paint(hot,.18,'#ffe495',glow*.61,-scale*.6);
 if(bullet.ace){
  paint(samples,.34,'#ffe570',glow*.72*lightInk(renderer,'fireLight',0));
  paint(hot,.15,'#fff8d4',glow*lightInk(renderer,'fireLight',0));
  fireLight(renderer,head,34*scale,glow*.87,phase*.08);
 }
 ctx.restore();
}
