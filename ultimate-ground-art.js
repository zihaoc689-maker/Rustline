import {vehicleLight} from './battle-lighting.js';
import {currentVehicleAim,tankBoreGeometry} from './vehicle-aim.js';
import {LEV_LAYOUT as L,LEV_ROOF,LEV_EJECT,LEV_FAILURES,levHeight,levHullX,levTurretX,auxRoot,levScreenBore} from './leviathan-layout.js';
import {ultimateImage} from './ultimate-assets.js';
import {burnLeviathan,scarPlate,throwPart,wreckMotion} from './leviathan-wreck.js';
import {leviathanWear,paintWear,paintVentFires} from './leviathan-damage.js';

// Only the original PNG is sampled. Make the animated layers once at source
// resolution, cutting along the dark seams without changing the source file.
const cache=new WeakMap();
const black='#08090c',ink='#121116',rust='#a89167',light='#fff2cf';
const clamp01=n=>Math.min(1,Math.max(0,n));
function tile(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
function disc(c,x,y,r,color){
 for(let i=-r;i<=r;i++){const w=Math.floor(Math.sqrt((r+.3)**2-i*i));tile(c,x-w,y+i,2*w+1,1,color);}
}
function bitmap(w,h){
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);
 const a=document.createElement('canvas');a.width=w;a.height=h;return a;
}
function cut(layer,...rects){
 const x=Math.min(...rects.map(a=>a[0])),y=Math.min(...rects.map(a=>a[1]));
 const w=Math.max(...rects.map(a=>a[2]))-x,h=Math.max(...rects.map(a=>a[3]))-y;
 const pic=bitmap(w,h),c=pic.getContext('2d'),src=layer.getContext('2d');
 for(const [a,b,r,d] of rects){
  c.drawImage(layer,a,b,r-a,d-b,a-x,b-y,r-a,d-b);src.clearRect(a,b,r-a,d-b);
 }
 return {pic,x,y};
}
function prepare(image){
 if(cache.has(image))return cache.get(image);
 const page=bitmap(L.width,L.height),c=page.getContext('2d');
 c.drawImage(image,0,0);
 const wheel=[349,451,553,654,754,854,1295,1397,1499,1601,1704,1807].map(x=>{
  const p=bitmap(80,80),q=p.getContext('2d');
  q.beginPath();q.arc(40,40,37,0,Math.PI*2);q.clip();
  q.drawImage(image,40-x,40-618);return {pic:p,x};
 });
 const tubes=[
  cut(page,[167,181,878,265]),
  cut(page,[167,265,885,321],[167,321,631,332],[715,321,885,330]),
 ];
 const scanner=cut(page,[1215,15,1370,116]);
 const topBarrel=cut(page,[923,97,1025,164]);
 const topSocket=cut(page,[1025,93,1108,164]);
 const main=cut(page,[835,47,914,348],[914,40,967,353],[967,40,1178,346],[1178,38,1501,358],[1501,38,1638,319]);
 const aux=[
  {barrel:cut(page,[397,349,580,411]),body:cut(page,[580,321,775,414])},
  {barrel:cut(page,[1742,342,1913,397]),body:cut(page,[1536,319,1638,407],[1638,301,1742,407],[1742,397,1760,404])},
  {barrel:cut(page,[181,394,275,450]),body:cut(page,[275,380,353,451])},
  {barrel:topBarrel,body:topSocket},
  {barrel:cut(page,[2082,401,2161,460]),body:cut(page,[2011,400,2082,457])},
 ];
 const layers={hull:{pic:page,x:0,y:0},main,scanner,aux,tubes,wheel};
 cache.set(image,layers);return layers;
}
function charred(layer){
 if(!layer.wreck){
  const src=layer.pic,pic=bitmap(src.width,src.height),c=pic.getContext('2d');
  c.drawImage(src,0,0);c.globalCompositeOperation='source-atop';
  scarPlate(c,pic.width,pic.height,pic.width===L.width);layer.wreck=pic;
 }
 return layer.wreck;
}
function paint(c,layer,x,y,dead=false){
 c.drawImage(dead?charred(layer):layer.pic,layer.x-x,layer.y-y);
}
function undercarriage(c,v,src,parts){
 if(!v.trackDistance)return;
 const travel=v.trackDistance/L.scale,a=-travel/43;
 for(const w of parts.wheel){
  c.save();c.translate(w.x,618);c.rotate(a);c.drawImage(w.pic,-40,-40);c.restore();
 }
 for(const [x,len,h] of [[314,601,13],[1269,597,13]]){
  const shift=(Math.floor(travel)%len+len)%len;
  if(!shift)continue;
  c.drawImage(src,x,660,len-shift,h,x+shift,660,len-shift,h);
  c.drawImage(src,x+len-shift,660,shift,h,x,660,shift,h);
 }
}
export function leviathanGunPose(r,v,index,dead=false,age=Infinity){
 const main=index<0,gun=main?v.cannon:v.levGuns[index];
 const reg=main?L.primary[-1-index]:L.aux[index];
 const axis=currentVehicleAim(gun,gun),facing=axis.facing;
 if(dead){
  const drop=clamp01(age/(main?1.08:.54)),angle=axis.angle+((main?.071:.134)-axis.angle)*drop**2;
  const dx=axis.facing*Math.cos(angle),dz=Math.sin(angle)/.68,len=Math.hypot(dx,dz);
  axis.dx=dx/len;axis.dz=dz/len;
 }
 let root,end;
 if(main){
  const tube=-1-index;
  const b=tankBoreGeometry({x:v.x,z:v.z,direction:v.direction,levTube:tube},'lev',axis);
  root=b.root;end=b.cannon;
 }else{
  root=auxRoot(v,index,axis.facing);
  const reach=root.length/Math.hypot(axis.dx,axis.dz*.68);
  end={x:root.x+axis.dx*reach,z:root.z+axis.dz*reach,h:root.h};
 }
 const aimed=!main&&!dead&&gun.levSight;
 const pivot=r.project(root.x,root.z,root.h),muzzle=aimed?levScreenBore(r,aimed,root).muzzle:r.project(end.x,end.z,end.h);
 const dx=muzzle.x-pivot.x,dy=muzzle.y-pivot.y;
 return {root,reg,axis,pivot,muzzle,worldMuzzle:end,dx:axis.dx,dz:axis.dz,angle:Math.atan2(dy,dx),
  rotation:Math.atan2(dy*facing,dx*facing),sx:Math.hypot(dx,dy)/(reg.tip-reg.pivot)*facing};
}
function barrel(c,part,b,dead,kick=0,split=false,wear=0){
 const {reg,pivot,angle,rotation,sx}=b;
 c.save();c.translate(pivot.x-kick*Math.cos(angle),pivot.y-kick*Math.sin(angle));
 c.rotate(rotation);c.scale(sx,pivot.scale*L.scale);
 if(!split){
  paint(c,part,reg.pivot,reg.y,dead);
  if(!dead&&wear>=3)paintWear(c,part,wear,'tube',reg.pivot,reg.y);
 }
 else{
  const width=151,px=part.pic.width-width;
  c.drawImage(charred(part),px,0,width,part.pic.height,part.x+px-reg.pivot,part.y-reg.y,width,part.pic.height);
  for(let j=0;j<6;j++){
   const crack=-149-(j%3)*5;
   tile(c,crack,-24+j*8,24,8,j%2?'#241c1c':'#151415');
   tile(c,crack,-24+j*8,5,8,j%2?'#8d5735':'#c4703a');
  }
 }
 c.restore();
}
function brokenTube(c,part,b,index,age){
 const {pivot,rotation,reg,sx,axis}=b,k=pivot.scale,px=part.pic.width-151;
 const arc=wreckMotion(age-LEV_EJECT,index?.94:1.15,(index?48:244)*axis.facing,
  b.root.h+(index?67:99),index?152:235,(index?2.97:-3.25)*axis.facing);
 const center=(part.x+px/2-reg.pivot)*sx;
 c.save();c.translate(pivot.x+center*Math.cos(rotation)+arc.x*k,pivot.y+center*Math.sin(rotation)+arc.y*k);
 c.rotate(rotation+arc.angle);c.scale(sx,k*L.scale);
 c.drawImage(charred(part),0,0,px,part.pic.height,-px/2,part.y-reg.y,px,part.pic.height);
 c.restore();
}
function auxiliary(r,v,parts,i,dead,age,wear=0){
 const broken=dead||(i<2&&v.levAuxDamage[i]>0),b=leviathanGunPose(r,v,i,broken,dead?age:Infinity);
 const c=r.ctx,{reg,pivot,root}=b,h=r.project(root.center,v.z,root.h);
 const recoil=clamp01(1-(r.game.time-(v.levGuns[i].lastShotAt??-100))/.094)*(i<2?5:2)*pivot.scale;
 c.save();
 if(dead&&i<2)throwPart(c,h,age,i===0?3:5,v.direction);
 barrel(c,parts.aux[i].barrel,b,broken,recoil);
 c.save();c.translate(h.x,h.y);
 c.scale(b.axis.facing*Math.sign(reg.tip-reg.pivot)*h.scale*L.scale,h.scale*L.scale);
 paint(c,parts.aux[i].body,reg.socket,reg.y,broken);
 if(i<2&&!broken&&wear>=2)paintWear(c,parts.aux[i].body,wear,'side',reg.socket,reg.y);
 c.restore();c.restore();
}
function mainTurret(r,v,parts,dead,age,upper,lower,wear){
 const t=r.game.time,dir=v.cannon.facing||v.direction,c=r.ctx;
 const ring=r.project(levHullX(v,L.ring),v.z,0),k=L.scale*ring.scale;
 const ejected=age>=LEV_EJECT,scannerLoose=age>=LEV_FAILURES[6][0];
 const broken=dead||!!v.faults?.gun;
 if(ejected){
  brokenTube(c,parts.tubes[0],upper,0,age);
  brokenTube(c,parts.tubes[1],lower,1,age);
 }
 c.save();
 if(ejected)throwPart(c,r.project(levHullX(v,L.ring),v.z,levHeight(258)),age,8,dir);
 for(const [i,b] of [upper,lower].entries()){
  const time=t-v.levTubeAt[i],kick=clamp01(time/.034)*clamp01(1-time/.32)*19*ring.scale;
  barrel(c,parts.tubes[i],b,broken,kick,ejected,wear);
 }
 c.save();c.translate(ring.x,ring.y);c.scale(-dir*k,k);
 c.translate(-L.ring,-L.originY);
 paint(c,parts.main,0,0,dead);
 paintWear(c,parts.main,wear,'main');
 if(!scannerLoose){
  // Sweep the dish around its narrow mast. The face keeps the original
  // proportions at broadside, with a reduced width when it turns edge-on.
  c.save();c.translate(1294,116);
  const scan=dead||v.faults?.optic||r.graphics?.motion===false?1:.32+.68*Math.abs(Math.cos(t*1.62));
  c.scale(scan,1);paint(c,parts.scanner,1294,116,dead||v.faults?.optic);
  c.restore();
  if(!dead){
   const hatch=Math.min(...v.levLids.map(at=>t-at));
   if(hatch>=0&&hatch<.33){
    c.globalAlpha*=clamp01(1-hatch/.33);
    tile(c,1579,157,22,53,'#ff842b');tile(c,1584,144,10,65,'#fffadf');
   }
   if(!v.faults?.optic&&r.graphics?.motion!==false&&t%1.25<.17)tile(c,1434,61,7,9,'#ff602f');
  }
 }
 c.restore();
 auxiliary(r,v,parts,LEV_ROOF,dead,age);
 c.restore();
 if(scannerLoose){
  const p=r.project(levTurretX(v,1294),v.z,levHeight(73));
  c.save();throwPart(c,p,age,6,dir);c.translate(p.x,p.y);c.scale(-dir*k,k);
  paint(c,parts.scanner,1294,73,true);c.restore();
 }
}
function smoke(c,x,y,t,index){
 for(let j=0;j<6;j++){
  const phase=((t*.57+j/6+index*.122)%1+1)%1,angle=index*1.3+phase*3.1;
  c.save();c.globalAlpha*=.52*(1-phase);
  const dx=x+phase*(Math.sin(angle)*6-9),dy=y-phase*31;
  disc(c,dx,dy,Math.floor(1+phase*8),'#514d48');
  c.restore();
 }
}
function effects(r,v,p){
 const t=r.game.time,c=r.ctx,d=v.direction||1;
 c.save();c.translate(p.x,p.y);c.scale(4*d*p.scale,4*p.scale);
 if(v.moving){
  if(r.graphics?.smoke!==0)smoke(c,-106,-37,t,v.id);
  if(r.graphics?.motion!==false)for(let i=0;i<12;i++){
   const f=(t*1.1+i/12)%1;
   c.save();c.globalAlpha*=.28*(1-f);disc(c,-115-f*29,-4-f*7,Math.round(f*6+1),'#ddba84');c.restore();
  }
 }
 c.restore();
}

export function drawLeviathan(r,v){
 const p=r.project(v.x,v.z),f=v.direction||1,t=r.game.time,s=p.scale*L.scale,c=r.ctx;
 const dead=v.hp<=0||v.destroyed,age=dead?Math.max(0,t-(v.deathAt??t),v.wreckVisualAge??0,v.wreckEffectsAge??0):0;
 const wear=leviathanWear(v);
 const upper=leviathanGunPose(r,v,-1,dead||!!v.faults?.gun,dead?age:Infinity),lower=leviathanGunPose(r,v,-2,dead||!!v.faults?.gun,dead?age:Infinity);
 const src=ultimateImage('leviathan');
 if(src){
  const parts=prepare(src);
  r.groundVehicleShadow(v,1030,105,'tracked');
  vehicleLight(r,v,'Leviathan');
  c.save();c.imageSmoothingEnabled=false;
  c.save();c.translate(p.x,p.y);c.scale(-f*s,s);c.translate(-L.originX,-L.originY);
  paint(c,parts.hull,0,0,dead);
  if(!dead)undercarriage(c,v,src,parts);
  paintWear(c,parts.hull,wear,'hull');
  c.restore();
  if(!dead)paintVentFires(r,v,wear);
  // The forward and rear emplacements remain bolted to the deck even when
  // the main turret reverses. Only the roof gun follows the turret ring.
  for(const i of [0,1,2,4])auxiliary(r,v,parts,i,dead,age,wear);
  mainTurret(r,v,parts,dead,age,upper,lower,wear);
  if(dead)burnLeviathan(r,v,p,age,charred(parts.hull));
  else effects(r,v,p);
  c.restore();
 }
 return {sizeFactor:2.28,model:'利维坦',referenceModel:'Leviathan',damageStage:wear,mainBarrel:v.cannon.levTube?lower:upper,
  visualBounds:{x:p.x-509*p.scale,y:p.y-levHeight(25)*p.scale,w:1018*p.scale,h:levHeight(25)*p.scale}};
}
export function drawLeviathanThumbnail(ctx,x,y,w,h){
 const src=ultimateImage('leviathan'),s=Math.min(w/L.width,h/L.height);
 const left=x+(w-L.width*s)/2,top=y+(h-L.height*s)/2;
 if(src){
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(src,left,top,L.width*s,L.height*s);ctx.restore();
 }
 return {visualBounds:{x:left+124*s,y:top+25*s,w:1988*s,h:657*s},
  mainBarrel:{muzzle:{x:left+L.primary[0].tip*s,y:top+L.primary[0].y*s}}};
}
export function drawTideFlag(r,a){
 if(a.hp<=0||a.state==='wounded'||a.state==='ride'||a.prone)return;
 const t=r.game.time,p=r.project(a.x,a.z,(a.h??0)+(a.supportRole==='heavy'?95:64)),side=a.facing||1;
 const c=r.ctx;c.save();c.translate(p.x,p.y);c.scale(p.scale*side*2,p.scale*2);
 const rise=Math.sin(11*t+a.id)*.75;
 c.translate(-12,-41+rise);c.rotate((a.moving?-.16:-.03)*side);
 tile(c,-1,-1,2,48,black);tile(c,-1,-1,1,47,rust);
 tile(c,-2,-2,4,2,light);
 const wind=t*7.7+a.id;
 for(let j=1;j<=29;j++){
  const y=2+Math.round(j/25*Math.sin(wind-j*.42)*2.7),h=16-(j>23?j%4:0);
  tile(c,-j,y,1,h,ink);tile(c,-j,y+1,1,h-2,j%8<4?'#be4d33':'#a73825');
  if(j>23&&j%4===2)tile(c,-j,y+3,1,2,black);
  const mid=6-Math.abs(14-j);
  if(mid>0){tile(c,-j,y+8-mid,1,mid*2,light);tile(c,-j,y+8-Math.round((j-14)*.79),1,2,ink);}
 }
 c.restore();
}
