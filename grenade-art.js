import {flashLight,sparkLight} from './battle-lighting.js';
import {lightInk} from './light-settings.js';

const TAU=Math.PI*2;
const clamp=x=>Math.min(1,Math.max(0,x));
const ramp=t=>1-(1-clamp(t))**3;
const ember=['#9b3f26','#dc5423','#ff902c','#ffd755','#fff6af'];
const core=['#eb6620','#ffae27','#ffe457','#fff79c','#fffddd'];
const ash=['#403938','#504640','#655951','#77695b','#998674'];
const coal=['#443533','#714734','#a05c38','#e47e36','#ffb64c'];
const sand=['#735741','#876d54','#a48a68','#c3a980','#e7cd99'];

// Five irregular, faceted colour bands. Cache only the tiny source stamps.
// Their motion, colour and opacity are evaluated from the actual fuse event.
const stamps=new Map();
export function cloudStamp(palette,variant){
 const key=palette[0]+variant;
 if(stamps.has(key))return stamps.get(key);
 const pixels=[];
 for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){
  const a=Math.atan2(y,x),v=variant*1.7;
  const d=Math.hypot(x,y)+1.12*Math.sin(4*a+v)+.65*Math.cos(7*a-v)+.43*Math.sin(12*a+v);
  if(d>8.83)continue;
  const n=Math.hypot(x+2,y+2)+.55*Math.sin(x*.7-y+v)+.46*Math.sin(x+y*1.25);
  const band=d>7.9?(y<0&&x<4?4:0):n>8?0:n>6?1:n>4?2:n>2.5?3:4;
  pixels.push([x+10,y+10,palette[band]]);
 }
 let tile=null;
 if(typeof OffscreenCanvas==='function'){
  tile=new OffscreenCanvas(21,21);
  const ink=tile.getContext('2d');
  for(const [x,y,color] of pixels){ink.fillStyle=color;ink.fillRect(x,y,1,1);}
 }
 const stamp={tile,pixels};
 stamps.set(key,stamp);return stamp;
}

export function drawGrenadeBlast(r,e){
 const age=Math.max(0,(e.duration??1.12)-e.life);
 if(e.life<=0)return;
 const p=r.project(e.x,e.z,e.h||0),s=p.scale,c=r.ctx;
 if(p.x+245*s<0||p.x-245*s>r.width||p.y+178*s<0||p.y-245*s>r.height)return;
 const density=clamp(((r.graphics?.effects??2)-(r.detailDrop||0))*.5);
 const smoke=clamp((r.graphics?.smoke??2)*.5);
 const brightness=lightInk(r,'blastLight',.43);
 const unit=Math.max(1,Math.round(2.35*s)),snap=x=>Math.round(x*s/unit)*unit;
 const base=c.globalAlpha,seed=(e.grenadeId??(e.x*31+e.z))|0;
 function random(i){
  let x=Math.imul(seed+Math.imul(i,0x9e3779b1),0x85ebca6b);
  x=Math.imul(x^(x>>>16),0xc2b2ae35);return ((x^(x>>>13))>>>0)/4294967296;
 }
 function puff(x,y,rx,ry,palette,id,alpha){
  if(alpha<.015)return;
  const w=Math.max(unit,snap(2*rx)),h=Math.max(unit,snap(2*ry));
  const left=snap(x-rx),top=snap(y-ry),{tile,pixels}=cloudStamp(palette,id%5);
  c.globalAlpha=base*clamp(alpha);
  if(tile){c.drawImage(tile,left,top,w,h);return;}
  for(const [u,v,color] of pixels){c.fillStyle=color;c.fillRect(left+u*w/21,top+v*h/21,w/21,h/21);}
 }
 function stroke(x,y,u,v,width,color,alpha){
  if(alpha<.015)return;
  c.globalAlpha=base*clamp(alpha);c.strokeStyle=color;c.lineWidth=Math.max(1,width*s);
  c.beginPath();c.moveTo(snap(x),snap(y));c.lineTo(snap(u),snap(v));c.stroke();
 }
 c.save();c.translate(p.x,p.y);c.imageSmoothingEnabled=false;c.lineCap='square';
 // A low, broken pressure front races over the surface, then the dust settles.
 const ground=clamp(1-(e.h||0)/60),roll=ramp(age/.41);
 if(ground&&age<.36){
  const radius=12+166*ramp(age/.38);
  for(let i=0;i<12;i++){
   const start=(i+random(i)*.58)*TAU/12,arc=.07+random(i+30)*.41;
   const d=radius*(.90+.15*random(i+60)),alpha=ground*(1-age/.36)**2*brightness;
   for(let j=0;j<4;j++){
    const a=start+j*arc*.25,b=a+arc*.25;
    const x=Math.cos(a)*d,y=Math.sin(a)*d*.63,u=Math.cos(b)*d,v=Math.sin(b)*d*.63;
    stroke(x,y,u,v,6+random(i+90)*8,'#e3b172',alpha*.27);
    stroke(x,y,u,v,1+random(i+101)*3,'#fff1be',alpha*(.68-j*.11));
   }
  }
 }
 if(ground&&smoke){
  for(let i=0;i<8+smoke*8;i++){
   const a=i*2.4+random(120+i)*.47,dist=(52+91*random(140+i))*roll;
   const x=Math.cos(a)*dist,y=Math.sin(a)*dist*.55-6*age;
   const sz=(12+19*random(160+i))*(.25+roll+age*.67);
   puff(x,y,sz*1.42,sz*.55,sand,i,ground*(.32+.32*random(180+i))*clamp(age*14)*clamp(1-age/.88)**1.4);
  }
 }
 // Each jet ejects hot metal, pulling a short soot plume out behind it.
 for(let i=0;i<6+Math.round(density*4);i++){
  const a=-.15-Math.PI*(i+random(i+208)*.69)/(6+density*4);
  const length=(44+random(i+236)*70)*ramp(age/.34);
  const x=Math.cos(a)*length,y=Math.sin(a)*length-10;
  if(smoke&&age>.022){
   for(let j=1;j<=3;j++){
    const v=j*.29,sz=(6+random(i*4+j+260)*10)*(1.4-v*.74+age*1.48);
    puff(x*v+age*10,y*v-age*32,sz,sz,ash,i+j,clamp(age*11)*clamp(1-age/.85)**1.6*(.44+smoke*.38));
   }
  }
  if(age<.2){
   stroke(x*.22,y*.22,x,y,4,'#d77332',clamp(1-age/.21)*.88*brightness);
   stroke(x*.25,y*.25,x*.89,y*.89,2,'#ffdd7b',clamp(1-age/.16)*brightness);
  }
 }
 // The column cools from the outer lobes in. No animation state is stored on
 // the grenade, so pausing, zooming and rendering an extra frame cannot move it.
 if(smoke){
  for(let i=0;i<5+smoke*5;i++){
   const a=2.4*i+random(320+i)*.7,k=random(350+i);
   const x=Math.cos(a)*(16+35*k)*ramp(age/.44)+age*(6+16*k);
   const y=-(7+Math.abs(Math.sin(a))*40)*ramp(age/.31)-age*(32+63*k);
   const size=(15+random(367+i)*19)*(.24+ramp(age/.36)+age*.8);
   const alpha=clamp(age/.093)*clamp(e.life/.86)**1.35;
   puff(x,y,size,size*.95,ash,i,alpha*(.57+smoke*.34));
   if(age<.46)puff(x,y+size*.16,size*.86,size*.77,coal,i,alpha*clamp((.46-age)*3.6)*brightness);
  }
 }
 if(age<.34){
  const burn=clamp(1-age/.34),grow=ramp((age+.028)/.20);
  for(let i=0;i<8;i++){
   const a=i*2.4+random(i+404)*.5,d=(11+random(i+433)*28)*grow;
   const x=Math.cos(a)*d,y=Math.sin(a)*d*.67-11-58*age;
   const size=(15+random(i+465)*22)*grow*(.36+burn);
   puff(x,y,size,size*1.11,ember,i,clamp(burn*2.4)*brightness);
   puff(x*.85,y*.88,size*.8,size*.78,core,4-i%5,clamp(burn*2.4-.82)*brightness);
  }
  puff(0,-8-46*age,30+12*grow,22+12*grow,core,0,clamp(1-age/.24)*brightness);
  flashLight(r,'blastLight',{x:p.x,y:p.y-(9+age*40)*s,scale:s},144+grow*70,1.23*burn**1.8);
 }
 // Gravity bends the debris arcs. Cool fragments lose their incandescent cores
 // before dropping back onto the same ground plane as the pressure front.
 for(let i=0;i<14+Math.round(20*density);i++){
  const lifetime=.34+random(500+i)*.62,t=age/lifetime;
  if(t>=1)continue;
  const a=TAU*random(i+550),travel=68+random(i+600)*142;
  const speedX=Math.cos(a)*travel,speedY=Math.sin(a)*travel*.59;
  const lift=(32+125*random(650+i))*lifetime,prev=clamp(t-.045-random(700+i)*.095);
  const x=speedX*t*(1.68-.68*t),y=speedY*t-lift*4*t*(1-t);
  const u=speedX*prev*(1.68-.68*prev),v=speedY*prev-lift*4*prev*(1-prev);
  const hot=clamp(1-t*1.5)*brightness;
  if(i%3===0){
   const turn=a+age*(17+i),dx=Math.cos(turn)*3,dy=Math.sin(turn)*3;
   stroke(x-dx,y-dy,x+dx,y+dy,3.7,'#2d2926',clamp((1-t)*6));
   stroke(x,y,x+dx,y+dy,1.7,'#b49067',clamp((1-t)*5));
  }
  if(hot>0){
   stroke(u,v,x,y,i%4===1?3.7:2.2,'#ff8a2e',hot);
   stroke(x+(u-x)*.34,y+(v-y)*.34,x,y,2,'#ffefb3',hot*1.38);
   sparkLight(r,'blastLight',{x:p.x+u*s,y:p.y+v*s},{x:p.x+x*s,y:p.y+y*s},s,hot,i);
  }
 }
 c.restore();
}
