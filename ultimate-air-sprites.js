// Never resize or repaint the supplied files. Static registration, alpha
// silhouettes, rotor strips and the underslung cradle share source pixels.
import {ultimateImage} from './ultimate-assets.js';
import {AIR_MOUNTS} from './ultimate-air-mounts.js';

function surface(w,h){
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function polygon(c,p){
 c.beginPath();c.moveTo(p[0],p[1]);
 for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
 c.closePath();
}
function crop(c,image,x,y,w,h){
 c.drawImage(image,x,y,w,h,x,y,w,h);
}
const cache=new WeakMap();
function planes(image,model){
 let layers=cache.get(image);
 if(layers)return layers;
 const {width:w,height:h}=image;
 const shadow=surface(w,h);
 if(!shadow)return null;
 const c=shadow.getContext('2d');
 c.drawImage(image,0,0);c.globalCompositeOperation='source-in';
 c.fillStyle='#06101c';c.fillRect(0,0,w,h);
 layers={shadow};
 if(model==='drone')droneLayers(image,layers);
 if(model==='c130j')transportLayers(image,layers);
 cache.set(image,layers);return layers;
}

// Coordinates of the bearings and blade spans on the source. Each blade
// turns in the horizontal plane, with the rear two shafts set slightly higher.
const shafts=[[614,191,385,170,457,43],[1182,191,953,170,458,43],
 [310,269,57,247,505,46],[1475,269,1228,247,500,46]];
const skid=[691,525,741,526,689,569,655,631,631,690,639,709,663,718,1098,714,
  1120,703,1123,664,1100,600,1121,581,1188,659,1188,724,1151,772,592,774,
  565,724,565,666,587,649,620,580,650,522];
function droneLayers(img,out){
 // Small cached layers move around their physical pivots. The landing skid
 // always occludes the gun, even when its barrel is depressed past the foot.
 const hull=surface(img.width,img.height),c=hull.getContext('2d');
 c.drawImage(img,0,0);
 for(const [cx,,x,y,w,h] of shafts){
  c.clearRect(x-3,y,cx-46-x+3,h);c.clearRect(cx+46,y,x+w-cx-43,h);
 }
 c.save();c.beginPath();c.rect(395,553,570,157);c.rect(965,582,33,116);c.rect(998,597,32,84);c.clip();
 c.clearRect(390,545,644,161);c.restore();
 c.clearRect(774,548,82,19);
 // Static socket behind the gun, sampled from the pivot stem.
 c.drawImage(img,865,523,44,24,865,536,44,90);
 const guard=surface(640,260),legs=guard.getContext('2d');
 legs.translate(-559,-518);polygon(legs,skid);legs.clip();legs.drawImage(img,0,0);
 const gun=surface(630,148),g=gun.getContext('2d');g.translate(-399,-550);
 polygon(g,[399,590,697,590,698,577,781,577,794,550,963,550,967,578,999,581,1029,603,
  1029,688,862,697,666,679,667,640,399,647]);g.clip();g.drawImage(img,0,0);
 // Restore the short barrel segment hidden beneath the fixed front strut.
 g.clearRect(587,574,87,87);g.imageSmoothingEnabled=false;
 g.drawImage(img,504,591,59,56,587,591,87,56);
 Object.assign(out,{hull,guard,gun});
}

// A C-130J propeller's curved blade is sampled from the intact near engine.
// Plate gaps use only matching neighbouring rows of the original wing or
// fuselage, never a solid overpaint. The hub caps are drawn above the disk.
const props=[[613,299,.84,79],[740,348,.91,35],[758,539,1,107],[900,626,1.04,112]];
function transportLayers(img,out){
 const hull=surface(img.width,img.height),c=hull.getContext('2d');
 c.drawImage(img,0,0);c.imageSmoothingEnabled=false;
 function reveal(points,from){
  c.save();polygon(c,points);c.clip();c.clearRect(560,194,397,546);
  if(from)c.drawImage(img,...from);
  c.restore();
 }
 // Far outboard engine, against sky.
 reveal([561,207,636,207,636,269,627,282,597,289,591,301,602,315,624,316,626,380,563,380]);
 // Far inboard engine, in front of the trailing edge.
 reveal([727,331,756,264,784,264,755,333],[52,46]);
 reveal([695,284,712,286,736,309,743,328,719,341,705,331],[680,284,23,59,695,284,47,59]);
 reveal([690,377,723,347,732,358,762,359,759,382,687,382]);
 reveal([715,326,704,314,737,322,739,329,717,348,693,348]);
 c.clearRect(681,346,38,34);
 c.save();c.translate(1346,0);c.scale(-1,1);crop(c,img,628,305,32,32);c.restore();
 reveal([690,382,714,382,714,388,690,388],[672,382,18,6,690,382,24,6]);
 // Near inboard propeller, in front of unmarked fuselage.
 reveal([737,518,747,443,765,435,786,435,766,519],[731,428,9,104,730,428,60,104]);
 reveal([728,534,698,505,700,480,715,477,760,520,743,521],[697,480,6,68,695,476,65,68]);
 reveal([732,504,767,511,767,521,741,521],[730,500,11,22,730,500,38,22]);
 reveal([737,547,750,557,725,594,699,594,699,570,722,550],[695,538,7,67,696,538,65,67]);
 reveal([745,559,770,559,764,638,735,638],[727,555,10,89,733,555,42,89]);
 // Near outboard propeller, overlapping the wing and lower fuselage.
 reveal([904,577,906,529,928,515,946,516,925,571],[-50,-42]);
 reveal([887,604,902,534,925,554,911,598],[830,542,8,51,886,532,43,75]);
 reveal([876,624,845,584,837,553,868,550,896,597],[823,545,14,79,834,545,66,79]);
 reveal([907,547,923,524,938,531,923,561],[68,59]);
 reveal([885,623,888,655,913,654,914,735,828,735,828,652]);
 const blade=surface(50,86),b=blade.getContext('2d');
 b.translate(-740,-436);polygon(b,[748,521,748,493,758,453,764,440,780,440,777,453,763,508,763,521]);b.clip();
 b.drawImage(img,0,0);
 Object.assign(out,{hull,blade});
}
function driveProps(c,img,blade,age){
 for(let i=0;i<props.length;i++){
  const [x,y,size,floor]=props[i];
  c.save();c.translate(x,y);
  c.beginPath();c.rect(-72,-116,144,116+floor);c.clip();
  c.scale(size*.51,size);
  c.fillStyle='#38405024';c.beginPath();c.arc(0,0,98,0,Math.PI*2);c.fill();
  c.rotate(age*14.73+i*1.65);
  for(let j=0;j<6;j++){
   c.rotate(Math.PI/3);c.drawImage(blade,-25,-103,72,89);
  }
  c.restore();
  const w=Math.round(46*size),h=Math.round(31*size);
  crop(c,img,x-(w>>1),y-(h>>1),w,h);
 }
}
function registered(c,m,facing,p,k){
 c.translate(p.x,p.y);c.scale(-facing*k,k);c.translate(-m.cx,-m.cy);
}
export function paintAircraft(c,p,q,t,shadow=false){
 const key=p.model,m=AIR_MOUNTS[key],img=ultimateImage(key);
 if(!img||!m)return;
 const parts=planes(img,key),k=m.scale*q.scale;
 c.save();c.imageSmoothingEnabled=false;
 registered(c,m,p.direction,q,k);
 if(shadow){
  c.scale(1,.62);c.translate(0,m.cy*(1/.62-1));c.globalAlpha*=.228;
  c.drawImage(parts?.shadow??img,0,0);
 }else{
  c.drawImage(parts?.hull??img,0,0);
  if(key==='c130j'&&parts){
   // Lettering is readable on both passes, including the tail serial.
   if(p.direction===1)for(const [x,y,w,h] of [[373,452,330,27],[1580,241,94,37]]){
    c.save();c.translate(2*x+w,0);c.scale(-1,1);crop(c,img,x,y,w,h);c.restore();
   }
   driveProps(c,img,parts.blade,t);
  }
 }
 c.restore();
}
export function paintDrone(c,d,q,base,tip,t){
 const m=AIR_MOUNTS.drone,img=ultimateImage('drone');if(!img)return;
 const f=d.facing<0?-1:1,k=q.scale*m.scale,parts=planes(img,'drone');
 c.save();c.imageSmoothingEnabled=false;
 if(!parts){
  registered(c,m,f,q,k);c.drawImage(img,0,0);c.restore();return;
 }
 const dx=tip.x-base.x,dy=tip.y-base.y;
 // The projected gun length changes with depth. In this local basis the
 // left edge of the supplied muzzle (400,619) is exactly the bullet origin.
 c.save();c.translate(base.x,base.y);
 c.rotate(Math.atan2(dy*f,dx*f));c.scale(-f*Math.hypot(dx,dy)/487,k);
 c.drawImage(parts.gun,399-887,550-619);c.restore();
 registered(c,m,f,q,k);
 for(let i=0;i<shafts.length;i++){
  const [cx,cy,x,y,w,h]=shafts[i];
  const angle=t*23.4*(i%2?1:-1)+i*1.31+d.id*.71,ax=Math.cos(angle),ay=Math.sin(angle)*.166;
  c.save();c.translate(cx,cy);c.rotate(Math.atan2(ay,ax));c.scale(Math.hypot(ax,ay),1);
  c.drawImage(img,x,y,w,h,x-cx,y-cy,w,h);c.restore();
 }
 c.drawImage(parts.hull,0,0);c.drawImage(parts.guard,559,518);c.restore();
}
