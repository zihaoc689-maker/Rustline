import {artSeed,quality,noise} from './scene-plan.js';
import {inView,line,stamp,pixels,INK,light,floor,face} from './scene-draw.js';
import {tankStationRepairRadius} from './tank-support.js';
const depots={
 US:['#9f895e','#c9b68d','#62543c','#8c8062','US'],
 Russia:['#626d4a','#929a74','#434c37','#978665','RU'],
 Europe:['#536d78','#91a4b2','#33424e','#8295a6','EU'],
 Pacific:['#b69e6d','#d1c69d','#6a6842','#737946','WP'],
 BrokenBanner:['#80634d','#d4aa76','#463632','#a84031','BB']
};
const owner=(g,o)=>o.ownerFaction||(o.team===0?g.config.leftFaction:g.config.rightFaction)||'US';
export function movingFlag(r,x,z,h,sign,width,height,color,id=0){
 const P=pixels(r,x,z,h),q=quality(r),t=r.graphics?.motion===false||!q?0:r.clock||0;
 const {rect:R,wire:L,poly:G}=P;
 L(0,0,0,h,INK,5);L(-1,0,-1,h,'#949c8c',2);R(-3,-4,7,7,'#d7bf88');
 const wave=u=>Math.sin(t*4.4+id-u*4.9)*u*height*.18+height*u*.1;
 const pos=(u,v)=>[sign*width*u,3+wave(u)+height*v];
 const count=q>0?6:3;
 for(let j=0;j<count;j++){
  const a=j/count,b=(j+1)/count;
  G([pos(a,0),pos(b,0),pos(b,1),pos(a,1)],color);
  G([pos(a,0),pos(b,0),pos(b,1),pos(a,1)],(j%3?'#16191714':'#e3cda837'));
  G([pos(a,.17),pos(b,.17),pos(b,.28),pos(a,.28)],'#e0dcb599');
  L(...pos(a,1),...pos(b,1),INK,1.5);
 }
}
export function defenseDetails(r,o,p){
 const scene=r.game?.scene;
 if(!scene||r.game.training||!r.graphics||!o.w)return;
 const q=quality(r),seed=artSeed(o),s=p.scale*o.w/100;
 const frac=Number.isFinite(o.hp)?o.hp/o.maxHp:o.structureMax?o.structureHP/o.structureMax:1;
 const R=(u,v,w,d,col)=>r.rect(p.x+u*s,p.y+v*s,w*s,d*s,col);
 const L=(x,z,xx,zz,c,w=1)=>r.line({x:p.x+x*s,y:p.y+z*s},{x:p.x+xx*s,y:p.y+zz*s},c,s*w);
 if(o.type==='sandbag'){
  if(q||frac<.8){
   const [c,b]=depots[owner(r.game,o)]||depots.US;
   const count=q===2?6:q?4:2;
   for(let j=0;j<count;j++){
    const x=-34+(j%3)*28+noise(seed,j)*7,y=-8-Math.floor(j/3)*13-noise(j,seed)*3;
    R(x,y-2,9+noise(seed,22)*5,3,j%2?c+'9a':b+'6e');
    if(q===2){R(x-2,y+2,2,2,'#413c2c');R(x,y+3,8,1,'#544733');}
   }
   switch(Math.floor(noise(seed,19)*5)){
    case 0:for(let i=0;i<4;i++)R(-30+i*5,-23,2,4,'#d2bf886f');break;
    case 1:L(27,-29,22,-15,'#534a37',2); L(22,-15,29,-5,'#baa26f',2);break;
    case 2:R(-11,-30,14,5,'#b5a272');R(-10,-29,12,2,'#796947');break;
    case 3:R(6,-10,14,6,'#716f45');R(8,-8,6,2,'#c9bf82');break;
    case 4:for(let i=0;i<3;i++)R(-9+i*4,-17,2,5,'#413f2d');break;
   }
  }
  if(frac<.78){
   for(let j=0;j<Math.ceil(4*(1-frac));j++){
    const x=-29+noise(seed,j+19)*59,y=-8-Math.floor(noise(j,seed)*19);
    R(x-5,y,10,5,'#2e3024');R(x-3,y+4,7,3,'#86774e');
    for(let i=0;i<4;i++)R(x+noise(i,j)*8-4,y+i*3,2,3,'#d1b87b');
   }
   if(frac<.45)for(let j=0;j<16;j++)R((noise(j,seed)-.5)*64,noise(seed,j)*7,7,2,j%2?'#b99c5f':'#927843');
  }
 }else if(o.type==='crate'){
  if(q){R(-35,-38,20,13,'#d6bf88');R(-33,-35,15,3,'#604a32');R(-33,-30,7,2,'#756040');}
  if(frac<.83){
   for(let j=0;j<(1-frac)*9;j++){
    const x=(noise(j,seed)-.5)*67,y=-noise(seed,j)*29-12;
    L(x-8,y+3,x+4,y-5,'#3a271d',5);
    L(x-7,y+6,x+1,y,'#d4af73',2);
   }
   if(frac<.4){L(-24,-42,26,-11,'#513c24',7);L(-20,-43,26,-14,'#cdab70',3);}
  }
 }
}
export function stationActive(g,o){
 const radius=tankStationRepairRadius(g);
 const near=u=>u.team===o.team&&u.repairing&&u.hp>0&&Math.abs(u.x-o.x)<radius&&Math.hypot(u.x-o.x,u.z-o.z)<=radius;
 return g.units.some(near)||g.supports.some(near);
}
export function depotArt(r,o,col){
 const g=r.game,faction=owner(g,o),[main,hi,shade,alt,code]=depots[faction]||depots.US;
 const dir=o.facing||1,{x,z}=o,active=stationActive(g,o);
 const q=quality(r),{panel:B,rect:R,wire:L,poly:G,s}=pixels(r,x,z);
 const led=active?'#8affbf':'#c4c39b';
 // Only the supply locker is a service point. Side markings and stripes are paint on the ground.
 floor(r,x,z,115,86,'#15242b76',col+'99');
 for(const side of [-1,1]){
  line(r,x+dir*63,z+side*43,x+dir*109,z+side*43,col+'80',3);
  for(let j=0;j<3;j++)line(r,x+dir*(63+j*11),z+side*39,x+dir*(68+j*11),z+side*32,col+'9c',4);
 }
 G([[-55,-12],[-46,-21],[45,-21],[56,-12],[54,1],[39,7],[-41,7],[-55,2]],INK);
 R(-46,1,89,3,main);
 B(-51,-52,102,53,shade,hi,INK,4);
 if(faction==='Russia'){
  G([[-54,-49],[-39,-75],[34,-75],[54,-49]],main,INK);
  R(-36,-74,68,4,hi);R(-55,-54,109,8,alt);
  for(let u of [-42,-29,24,37]){B(u,-37,17,37,main);R(u+2,-30,13,4,shade);R(u+2,-15,13,4,shade);}
 }else if(faction==='Europe'){
  B(-45,-78,90,32,main,hi,shade);
  for(let i=0;i<4;i++){B(-37+i*19,-74,17,19,'#233c4a',alt);R(-35+i*19,-67,11,2,hi);}
  B(-53,-50,106,11,alt,hi,shade);
  for(let j=0;j<5;j++){R(26,-36+6*j,17,4,'#29393f');R(-42,-36+j*6,17,4,'#27363a');}
 }else{
  G([[-56,-48],[-42,-70],[-3,-80],[38,-73],[56,-48]],main,INK);
  L(-40,-69,-3,-78,hi,4);L(-3,-78,38,-71,hi,4);
  L(-36,-66,-44,-48,shade,4);L(28,-66,36,-48,shade,4);
  R(-54,-55,109,10,main);
  for(const a of [-1,1])B(a*34-12,-36,25,34,alt,hi,shade);
  if(faction==='BrokenBanner'){
   R(-32,-63,63,13,alt);
   for(const x of [-9,1])L(x,-53,x+7,-60,'#ffefd9',4);
  }else if(faction==='Pacific')for(let i=0;i<20;i++){
   const u=Math.floor(noise(12,i)*11)*7-36,v=-70+(i%3)*6;
   R(u,v,7+(i%2)*6,6,i%3?alt:hi);
  }else{R(-33,-57,66,3,hi);R(-29,-52,58,2,shade);}
 }
 for(let a of [-1,1]){
  R(a*47-3,-49,7,48,INK);R(a*47-2,-46,3,44,hi);
  for(let i=0;i<3;i++)R(a*34-5,-28+7*i,10,3,hi);
 }
 B(-21,-45,42,44,main,hi,shade,3);
 B(-16,-41,32,28,'#233536','#778a77',INK,2);
 R(-4,-37,8,19,col);R(-10,-31,20,7,col); R(-14,-10,28,4,led);
 B(-10,-85,20,8,led,led,INK);
 if(active){
  light(r,x,z,82,40,'#a8fcc8',6);
  if(q&&r.graphics.motion!==false){
   for(let j=0;j<6;j++){
    const a=(r.clock*2.7+j/6)%1;
    R(dir*(55+a*17),-27+Math.cos(j*2)*18*a+18*a*a,4*(1-a),3,'#ffdb80');
   }
  }
 }
 movingFlag(r,x-dir*63,z,97,-dir,39,23,col,12*dir);
 stamp(r,x-dir*81,z,57,code,hi,15);
 if(r.cinema)return;
 const boost=o.boostUntil>g.time&&g.state.winner===null;
 const top=r.project(x,z,109),tw=boost?Math.max(118*s,95):Math.max(83*s,68);
 r.rect(top.x-tw/2,top.y-10,tw,20,'#10252ceb');r.rect(top.x-tw/2,top.y-10,3,20,col);
 const c=r.ctx;c.save();c.textAlign='center';c.textBaseline='middle';
 c.fillStyle=boost?'#89ffc2':active?led:'#f0ecd3';c.font='bold '+Math.max(10,Math.floor(13*s))+'px "Microsoft YaHei",sans-serif';
 const label=boost?'抢修 +50% · F':active?'维修中 · F':'补给 · F';
 c.fillText(r.controlsFor?.(label)??label,r.snap(top.x+2),r.snap(top.y));c.restore();
 if(boost)r.rect(top.x-tw/2,top.y+10,tw*Math.min(1,(o.boostUntil-g.time)/15),2,'#89ffc2');
}

