import {box,seed,stroke,stencil,skyline,north,south,beacons,ink,black,shade,slate,steel,edge,amber,rust,paint} from './training-art-yard.js';
import {flashLight} from './battle-lighting.js';
import {bannerVehicleSize} from './banner-vehicles.js';

const LANES=[-236,0,325],northEdge=140,southGap=100;
const laneKey=g=>g.training.course==='free'&&g.training.targets.every(a=>!a.trainingTrack?.rate)&&g.covers?.some(c=>c.id==='training-wall')?'fixed':'open';
const order=['01','02','03'];
const cream='#ead7a8',oxide='#a16142',iron='#354246';
function canvas(w,h){
 let a;
 if(typeof OffscreenCanvas==='function')a=new OffscreenCanvas(w,h);
 else if(typeof document!=='undefined'){a=document.createElement('canvas');a.width=w;a.height=h;}
 return a;
}
function colorNoise(c,rnd,left,top,w,h,count,palette,span=14,size=3){
 for(let i=0;i<count;i++){
  const x=left+rnd()*w,z=top+rnd()*h;
  box(c,x,z,1+rnd()*span,1+rnd()*size,palette[Math.floor(rnd()*palette.length)]);
 }
}
function grate(c,x,y,w,h){
 box(c,x,y,w,h,iron);box(c,x+2,y+2,w-4,h-4,'#252e30');
 for(let i=x+4;i<x+w-3;i+=7){
  box(c,i,y+3,4,h-6,'#52605d');box(c,i,y+3,1,h-6,'#7a8078');
 }
 box(c,x+2,y+h-2,w-4,2,'#b5ac8e');
}
function cautionStrip(c,x,y,w,h,slant){
 box(c,x,y,w,h,ink);
 for(let i=y;i<y+h;i+=4){
  const d=((i-y)*slant)%(w*2);
  for(let j=-2*w;j<=2*w;j+=w*2){
   const l=Math.max(0,j+d),r=Math.min(w,j+w+d);
   if(r>l)box(c,x+l,i,r-l,4,amber);
  }
 }
}
function corner(c,x,y,sx,sy,d,h,col,k=5){
 box(c,x,y,sx*d,sy*k,col);box(c,x,y,sx*k,sy*h,col);
}
function chevron(c,x,y,w,h,color){
 for(let j=0;j<h;j+=2)box(c,x+Math.round(w*(1-Math.abs(j/h-.5)*2)),y+j,6,2,color);
}
function concrete(c,W,D,origin,rnd){
 box(c,-origin.x,-origin.z,W,D,'#857863');
 for(let i=-6;i<=6;i++){
  const z=i*188;
  for(let k=-9;k<=13;k++){
   const x=k*250,fill=['#8a806e','#877b67','#877e6b','#8b806c','#837865'][Math.floor(rnd()*5)];
   box(c,x,z,250,188,fill);box(c,x,z,250,2,'#695f50');box(c,x,z,2,188,'#645e52');
   box(c,x+2,z+2,246,2,'#b7a88777');box(c,x+2,z+3,2,184,'#cebfa041');
   colorNoise(c,rnd,x+5,z+7,216,170,21,['#6d625037','#e3ce9c36','#5145362a'],19);
   if(rnd()<.41){
    let px=x+Math.floor(148*rnd()+26),py=z+2;
    for(let j=0;j<6;j++){
     const tx=px+Math.floor(rnd()*32-16),ty=py+Math.floor(3+rnd()*12);
     stroke(c,px,py,tx,ty,'#574f435c',2);px=tx;py=ty;
    }
   }
   if(rnd()<.14)grate(c,x+14,z+32,78,30);
  }
 }
 // Broken, sandy apron and dry oil spots between the concrete and the perimeter.
 for(const sign of [-1,1]){
  for(let x=-origin.x;x<W-origin.x;x+=6){
   const d=540+Math.floor(44*(1.5+Math.sin(x/163)+Math.sin(x/54)*.5+rnd()*.45));
   box(c,x,sign*d,6,sign*540,'#9b825d9c');
  }
  colorNoise(c,rnd,-origin.x,sign*580,W,sign*302,4400,['#45393240','#a9916788','#ddc08e4c','#64533866'],11,6);
 }
 for(let j=0;j<43;j++){
  const x=rnd()*W-origin.x,z=rnd()*D-origin.z;
  for(let k=0;k<21;k++)box(c,x+Math.round(rnd()*51),z+Math.round(rnd()*32),6+rnd()*27,3+rnd()*5,'#42393314');
 }
 // Discontinuous tire prints, angled around the ends of the firing bays.
 for(let y of [-572,543]){
  for(let i=0;i<310;i++){
   const offset=24*Math.sin(i/63)+Math.cos(i/34)*16;
   if(rnd()<.2)continue;
   for(const t of [-28,28])box(c,-1100+i*12,y+t+offset,7+rnd()*7,18,'#39372d47');
  }
 }
}
function prep(c,x0,y0){
 // The team colour is painted on the surface, never on top of a vehicle.
 box(c,x0,y0,-x0,1288,'#23495aad');
 box(c,-638,-489,616,1017,'#365960');
 for(let y=-490;y<=520;y+=71){
  box(c,-514,y,498,2,'#2e4549');box(c,-514,y+2,498,1,'#5a7377');
 }
 for(let y of [-637,617]){
  box(c,x0,y,0-x0,7,'#63868e');
  for(let x=x0+30;x<0;x+=103)box(c,x,y+10,51,4,'#9bb2ae');
 }
 for(let i=0;i<LANES.length;i++){
  const z=LANES[i];
  for(let x=-1360;x<-200;x+=510){
   for(let a of [-1,1])for(let b of [-1,1])
    corner(c,x+a*216,z+b*83,-a,-b,48,31,'#7fa7a7',5);
  }
  c.save();c.translate(-150,0);
  box(c,-472,z-69,11,138,'#72bfc7');
  box(c,-452,z-66,108,132,'#2d4951');
  box(c,-452,z-66,108,5,'#75969a');box(c,-452,z+62,108,4,'#253c43');
  stencil(c,order[i],-399,z-35,8,10,'#9dc6c4',3);
  chevron(c,-321,z-27,18,54,'#78999a');
  chevron(c,-298,z-27,18,54,'#78999a');
  c.restore();
  box(c,-274,z-75,210,4,'#718e90');box(c,-274,z+75,210,4,'#718e90');
  for(let x=-1440;x<-664;x+=217)grate(c,x,z-60,70,32);
 }
 stencil(c,'READY',-459,-586,7,9,'#90b5b7',2);
 for(let x=-304;x<-59;x+=41)chevron(c,x,-583,24,52,'#72a6ad');
}
function firingStrip(c,z,rnd,i){
 // Riveted, cold steel slats and rubber expansion joints.
 const z0=z-92;
 box(c,0,z0,2578,184,'#344042');box(c,2,z0+3,2574,178,'#516064');
 for(let x=0;x<2500;x+=125){
  const color=['#626f6d','#606d6e','#5d6b6d','#636e6c'][Math.floor(rnd()*4)];
  box(c,x+2,z0+7,123,169,color);box(c,x+2,z0+8,2,165,'#818a7f');
  box(c,x+2,z0+8,121,3,'#8a9285');box(c,x+2,z0+172,121,3,'#3f4d52');
  for(const h of [-77,76])for(const j of [10,116]){
   box(c,x+j,z+h,5,6,iron);box(c,x+j+1,z+h,3,2,'#a6a89a');
  }
  colorNoise(c,rnd,x+3,z-77,92,140,17,['#aeb5a537','#39464539','#58676158'],28,2);
  if(x%250===0)for(let k=-70;k<=68;k+=32)box(c,x,z+k,4,17,'#d6d2b768');
 }
 for(const j of [-1,1]){
  box(c,10,z+j*63,2480,4,'#bac7b337');box(c,496,z+j*63,1989,4,'#d9925c52');
  for(let x=110;x<2485;x+=125)box(c,x,z+j*64,21,3,'#c2c9b475');
 }
 for(const x of [66,86,106])chevron(c,x,z-27,15,51,'#bdbaa062');
 for(const x of [2330,2350])chevron(c,x,z-27,-14,51,'#cf8055');
 // The guideway is flush with the ground. No raised obstacle in the shot path.
 const l=438,span=1845;
 box(c,l,z-23,span,48,'#34404544');
 for(let x=l;x<l+span;x+=54){
  box(c,x,z-22,9,45,'#455154');box(c,x,z-21,3,42,'#657170');
 }
 for(const j of [-16,16]){
  box(c,l,z+j-4,span,9,'#344247');box(c,l,z+j-2,span,4,'#858f8f');
  box(c,l,z+j-2,span,1,'#afafa2');
  for(let x=l+2;x<l+span;x+=54){
   box(c,x,z+j-6,7,13,'#444c4b');box(c,x,z+j-3,7,4,steel);
   box(c,x,z+j-6,5,3,slate);
  }
 }
 for(const x of [l-8,l+span-7]){
  box(c,x-4,z-30,22,60,iron);box(c,x,z-27,13,55,rust);
  for(let j=-19;j<=19;j+=18)box(c,x+2,z+j,9,4,paint);
 }
 for(let dir of [-1,1]){
  for(let x=550;x<2200;x+=100){
   box(c,x,z+dir*46,3,6,'#aeb0a383');
  }
 }
 // Painted identifiers at the far end remain visible while a moving target passes.
 box(c,2380,z-48,103,97,'#48474a');
 stencil(c,order[i],2431,z-26,6,8,'#e49763',3);
}
function ruler(c,z,sign){
 const top=z+Math.min(0,sign*84),base=sign<0?z-1:z;
 box(c,0,top,2520,84,'#515552');box(c,0,top+3,2518,78,'#374549');
 box(c,0,top+3,2518,3,'#899289');box(c,0,top+76,2518,3,'#283137');
 for(let x=0;x<=2500;x+=50){
  const major=x%250===0;
  const h=major?28:x%100?9:16;
  box(c,x-1,base,major?5:3,h*sign,major?amber:'#acb1a3');
  if(major)box(c,x-5,base,13,6*sign,amber);

 }
}
function pepper(c,W,D,origin,rnd){
 colorNoise(c,rnd,-origin.x,-origin.z,W,D,6100,['#3d3a3033','#baaf9073','#e9d49f22','#36444441'],10,3);
 for(let i=0;i<200;i++){
  let x=-517+rnd()*670,z=LANES[Math.floor(rnd()*3)]+rnd()*127-55;
  box(c,x,z,7,4,'#252d2d7a');box(c,x,z,5,2,'#cfa763bb');box(c,x+5,z,2,2,'#856f48');
 }
}
function makeFloor(c,W,D,origin,fixed){
 const rnd=seed(70839);c.save();c.translate(origin.x,origin.z);
 concrete(c,W,D,origin,rnd);
 prep(c,-origin.x,-655);
 const rows=fixed?LANES:[-430,0,440];
 for(const i of [0,1,2])firingStrip(c,rows[i],rnd,i);
 for(let i=0;i<3;i++)for(let x=520;x<=2270;x+=224){
  box(c,x,rows[i]+82,81,4,'#da975b');box(c,x,rows[i]-83,81,4,'#da975b');
 }
 for(let z of [-648,654]){
  box(c,0,z,2530,5,'#6e5a42');
  box(c,0,z+1,2530,2,'#e8c481');
 }
 for(const x of [250,750,1250,1750,2250]){
  for(const z of [-147,158]){
   box(c,x-43,z,84,19,'#b3986a');box(c,x-43,z,32,19,'#726753');box(c,x+11,z,30,19,'#726753');
  }
 }
 ruler(c,-548,-1);ruler(c,546,1);
 for(const i of [-1,1]){
  const y=i<0?-538:536;
  for(let x=420;x<2330;x+=40)box(c,x,y,23,4,'#cc8f5c');
 }
 box(c,-29,-632,55,1264,'#596064');
 box(c,-26,-630,49,1260,black);box(c,-23,-628,43,1256,'#e3c477');
 cautionStrip(c,-17,-626,33,1252,1);
 box(c,-3,-628,6,1256,'#f5cc65');
 for(const y of [-632,-414,-145,145,389,620]){
  box(c,-25,y,50,12,black);box(c,-18,y+3,35,6,'#f9c967');
 }
 for(let x=717;x<2000;x+=500){
  const y=-688;
  box(c,x-86,y,172,20,'#544f45');box(c,x-60,y+4,122,9,'#d38750');
 }
 pepper(c,W,D,origin,rnd);
 box(c,-origin.x,140-origin.z,W,29,'#19202446');box(c,-origin.x,140-origin.z,W,10,'#1b262874');
 for(const side of [-origin.x,W-origin.x-20])cautionStrip(c,side,-origin.z,20,D,1);
 c.restore();
}

// The field is baked once in world space. A cached camera view keeps a held
// aim or weapon recoil from regenerating the projection every frame.
const cache=new WeakMap();
function bake(g,o){
 const W=g.width,D=g.depth;
 const ground=canvas(W,D),wall=canvas(Math.ceil(W/2),146),curb=canvas(Math.ceil(W/2),159);
 if(!ground)return null;
 const mode=laneKey(g);
 makeFloor(ground.getContext('2d'),W,D,o,mode==='fixed');
 const sky=canvas(Math.ceil(W/2)+2048,510);
 skyline(sky.getContext('2d'),sky.width,sky.height);
 north(wall.getContext('2d'),wall.width,o.x/2);south(curb.getContext('2d'),curb.width,o.x/2);
 return {W,D,x:o.x,z:o.z,ground,wall,curb,mode,sky};
}
const origin=g=>g.training.origin??{x:g.width/2-720,z:g.depth/2};
function terrain(c,r,b,pad){
 const x=r.camera.x,z=r.camera.z,s=r.scale,W=b.W,D=b.D,w=r.width,h=r.height;
 const y0=h*.57-z*s*.68;
 const projectY=Z=>y0+Z*s*.68;
 const northY=projectY(northEdge),southY=projectY(D-southGap);
 const sc=r.perspective(northEdge)*s;
 box(c,-pad,-pad,w+2*pad,h+2*pad,'#564f42');
 if(northY>-pad){
  const k=sc*2;
  box(c,-pad,-pad,w+2*pad,northY+pad,'#6b8791');
  c.drawImage(b.sky,w*.5-(x+2048)*sc,northY-b.sky.height*k,b.sky.width*k,b.sky.height*k);
 }
 // Slice the surface into short bands to preserve the same depth-dependent
 // perspective used by the actor hit volumes and the range ticks.
 const step=r.pixelStep*2;
 const limit=Math.min(h+pad,southY+6);
 for(let y=Math.max(-pad,Math.floor(northY-3));y<limit;y+=step){
  const row=(y-y0)/(s*.68),dz=step/(s*.68),k=s*r.perspective(row+dz/2);
  const start=Math.max(0,x-(w/2+pad+1)/k),end=Math.min(W,x+(w/2+pad+1)/k);
  c.drawImage(b.ground,start,row,end-start,dz,w*.5+(start-x)*k,y,(end-start)*k,step);
 }
 // Stamp numbers in one pass to avoid sampling through the small stencil gaps.
 for(const [z,offset] of [[b.z-548,-48],[b.z+546,49]]){
  const height=projectY(z+offset),k=s*r.perspective(z+offset);
  if(height<-42-pad||height>h+42+pad)continue;
  const sx=Math.max(1,Math.round(k*4.25/r.pixelStep))*r.pixelStep;
  const sy=Math.max(1,Math.round(4.35*s/r.pixelStep))*r.pixelStep;
  for(let i=0;i<=2500;i+=250){
   const px=w/2+(b.x+(i===0?56:i===2500?2440:i)-x)*k;
   if(px< -124-pad||px>w+124+pad)continue;
   stencil(c,i,px,height-3.5*sy,sx,sy,i%500===0?'#ffd07b':'#d7d7bb',Math.round(sx*.38));
  }
 }
 if(northY>=-pad){
  c.drawImage(b.wall,w*.5-x*sc,northY-278*sc,b.wall.width*2*sc,b.wall.height*2*sc);
 }
 if(southY<h+pad){
  const k=s*r.perspective(D-southGap);
  c.drawImage(b.curb,w*.5-x*k,southY-4*k,b.curb.width*2*k,b.curb.height*2*k);
 }
}
export function drawTrainingGround(r){
 const g=r.game,o=origin(g),c=r.ctx;
 let b=cache.get(r);
 if(!b||b.mode!==laneKey(g)||b.W!==g.width||b.D!==g.depth||b.x!==o.x||b.z!==o.z){
  b=bake(g,o);
  if(!b){box(c,0,0,r.width,r.height,'#817966');return;}
  cache.set(r,b);
 }
 const step=r.pixelStep||1,pad=24*step;
 const w=Math.ceil(r.width/step)+48,h=Math.ceil(r.height/step)+48;
 if(!b.view||b.view.width!==w||b.view.height!==h){
  b.view=canvas(w,h);b.position=null;
 }
 const state=[r.width,r.height,r.scale,step,r.camera.x,r.camera.z];
 if(!b.position||state.some((v,i)=>b.position[i]!==v)){
  const context=b.view.getContext('2d');
  context.setTransform(1/step,0,0,1/step,24,24);context.imageSmoothingEnabled=false;
  terrain(context,r,b,pad);b.position=state;
 }
 c.drawImage(b.view,Math.round(r.shakeOffset?.x??0)-pad,Math.round(r.shakeOffset?.y??0)-pad,w*step,h*step);
}

function segment(c,a,b,color,w){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}
function rail(r,v){
 const {x,z,dx,dz}=v;
 if(!Number.isFinite(x+z+dx+dz))return;
 const span=Math.hypot(dx,dz);
 if(!(span>5))return;
 const c=r.ctx,s=r.scale,ax=dx/span,az=dz/span,foot=Math.max(.9,s);
 const point=(d,off)=>r.project(x+d*ax-off*az,z+d*az+off*ax);
 segment(c,point(-span,0),point(span,0),'#322e287c',31*s);
 for(let d=-span;d<=span;d+=48)segment(c,point(d,-17),point(d,17),'#434749',6*s);
 for(const j of [-10,10]){
  const a=point(-span,j),b=point(span,j);
  segment(c,a,b,'#222f34',7*foot);segment(c,a,b,'#938f78',3*foot);
  segment(c,point(-span,j-1.5),point(span,j-1.5),'#cdc59f',foot);
 }
 for(const sign of [-1,1]){
  const p=point(sign*span,-22),q=point(sign*span,22);
  segment(c,p,q,black,13*foot);segment(c,p,q,rust,8*foot);
  for(let j=-1;j<=1;j++)segment(c,point(sign*span,j*14-2),point(sign*span,j*14+2),cream,8*foot);
 }
}
function reticle(r,o){
 const c=r.ctx,p=r.project(o.x,o.z),s=p.scale*bannerVehicleSize(o.referenceGroundModel);
 const armored=o.kind==='tank'||o.vehicleKind==='bradley'||o.kind==='armor';
 const h=o.supportRole==='heavy'||o.kind==='monster';
 const w=(armored?192:h?70:50)*s,d=(armored?46:h?29:23)*s;
 if(p.x+w<0||p.y+d<0||p.x-w>r.width||p.y-d>r.height)return;
 const offline=o.hp<=15||o.state==='death'||o.state==='wounded';
 const light=offline?'#ffa458':'#ff8742',mark=offline?'#97624c':'#ff9f51';
 if(o.trainingTrack?.rate&&(o.trainingTrack.dx||o.trainingTrack.dz)){
  box(c,p.x-w,p.y-7*s,w*2,19*s,black);box(c,p.x-w+4*s,p.y-6*s,2*w-8*s,12*s,steel);
  for(const j of [-1,1])box(c,p.x+w*j*.8-13*s,p.y+4*s,26*s,6*s,oxide);
 }
 c.beginPath();c.ellipse(p.x,p.y,w,d,0,0,Math.PI*2);c.fillStyle='#cc572422';c.fill();
 c.lineWidth=Math.max(1,2.5*s);c.strokeStyle='#c77b4f86';c.stroke();
 for(const sign of [-1,1]){
  for(const dir of [-1,1]){
   const x=p.x+w*sign,y=p.y+d*dir;
   corner(c,x,y,-sign,-dir,w*.37,d*.54,'#57382e',Math.max(2,5*s));
   corner(c,x,y,-sign,-dir,w*.37,d*.54,mark,Math.max(1,3*s));
  }
  const x=p.x+(w+6*s)*sign;
  box(c,x-4*s,p.y-4*s,9*s,9*s,ink);
  box(c,x-2*s,p.y-3*s,5*s,6*s,light);
  if(r.lights?.darkness>.15)flashLight(r,'fixtureLight',{x,y:p.y,scale:s},33,.74,'red');
 }
 const y=p.y+d+5*s;
 box(c,p.x-15*s,y,30*s,5*s,light);
 box(c,p.x-9*s,y+5*s,18*s,4*s,light);
 box(c,p.x-4*s,y+9*s,8*s,3*s,light);
}
export function drawTrainingTargets(r){
 const g=r.game,o=origin(g),list=g.training.targets;
 beacons(r,o.x,northEdge);
 for(const a of list)if(a.trainingTrack?.rate)rail(r,a.trainingTrack);
 for(const a of list)if(a.trainingDummy)reticle(r,a);
 for(const z of [-626,-408,-139,151,395,626]){
  const p=r.project(o.x,o.z+z);
  if(p.x<0||p.x>r.width||p.y<0||p.y>r.height)continue;
  box(r.ctx,p.x-14*p.scale,p.y-4*p.scale,29*p.scale,8*p.scale,black);
  box(r.ctx,p.x-10*p.scale,p.y-2*p.scale,21*p.scale,4*p.scale,amber);
  if(r.lights?.darkness>.12)flashLight(r,'fixtureLight',p,62,.76);
 }
}

export function drawTrainingWall(r,o){
 const {x,z,w,d,h}=o,front=z+d/2,far=z-d/2;
 const p=r.project(x,front,h),s=p.scale,c=r.ctx;
 const pt=(side,Z,H)=>r.project(x+side*w/2,Z,H);
 const a=pt(-1,far,h),b=pt(1,far,h),l=pt(-1,front,h),v=pt(1,front,h);
 const baseL=pt(-1,front,0),baseR=pt(1,front,0);
 r.poly([r.project(x-w/2,far,0),r.project(x+w/2+12,far,0),r.project(x+w/2+24,front+10,0),r.project(x-w/2,front+10,0)],'#16232751');
 r.poly([a,b,v,l],'#968d76',ink,3*s);
 for(let j=0;j<6;j++){
  const dz=far+4+j*(d-8)/6;
  segment(c,pt(-.91,dz,h),pt(.91,dz,h),'#756e5f',1.6*s);
  segment(c,pt(-.91,dz+3,h),pt(.91,dz+3,h),'#b1a68b',1.8*s);
 }
 for(const dir of [-1,1])segment(c,pt(.81*dir,far+2,h),pt(.81*dir,front-2,h),'#4c5353',4*s);
 r.poly([l,v,baseR,baseL],'#6f685c',ink,3*s);
 c.save();c.translate(p.x,p.y);c.scale(s,s);
 box(c,-w/2+1,1,w-2,8,'#a99c83');box(c,-w/2+1,10,w-2,4,shade);
 for(const j of [15,41,67]){
  box(c,-w/2+3,j,w-6,2,'#91816d');box(c,-w/2+4,j+22,w-8,3,'#554e44');
 }
 for(const dir of [-1,1]){
  const bx=dir*36;
  box(c,bx-6,3,12,h-5,ink);box(c,bx-4,4,8,h-7,slate);box(c,bx-4,4,2,h-7,steel);
  for(let y=13;y<98;y+=25){box(c,bx-3,y,6,7,black);box(c,bx-2,y,4,4,edge);}
 }
 box(c,-28,28,56,18,ink);
 for(let j=-25;j<18;j+=14)stroke(c,j,39,j+6,29,amber,6);
 box(c,-w/2+1,h-16,w-2,13,shade);
 for(let j=-38;j<40;j+=23)box(c,j,h-13,14,7,black);
 c.restore();
}
