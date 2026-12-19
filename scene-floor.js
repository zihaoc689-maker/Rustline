import {settleGround} from './scene-foundations.js';
import {artSeed,noise,themeOf,sceneRoutes} from './scene-plan.js';
import {floor as box,line,face,stamp,patch,fleck,inView,INK,pixels} from './scene-draw.js';
const dark='#1a292e',sand='#d2b88e',paper='#d6cbb0';
// Fixed world samples are clipped to the active camera patch. Surface IDs never depend on frame order.
function onScreen(r,x,z,reach=145){const p=r.project(x,z),d=p.scale*reach+6;return p.x>=-d&&p.y>=-d&&p.x<=r.width+d&&p.y<=r.height+d;}
function crack(r,x,z,id,len=82,c='#15232958'){
 let ox=x,oz=z;
 const a=(noise(id,32)-.5)*3;
 for(let j=1;j<=6;j++){
  const t=len/6,px=ox+t*(Math.cos(a)+noise(id,j)-.5),pz=oz+t*(Math.sin(a)+noise(j,id)-.5);
  line(r,ox,oz+2,px,pz+2,'#dfc69d35',1.4);line(r,ox,oz,px,pz,c,j<4?2:1.35);
  if(j===3)line(r,px,pz,px-t*.84,pz+t*1.5,c,1.3);
  ox=px;oz=pz;
 }
}
function drain(r,x,z,metal=false){
 box(r,x,z,58,35,'#2838386b','#e5d9bc5c');
 box(r,x,z,52,28,'#566366b8',dark+'b3');
 for(let j=-18;j<=19;j+=6)box(r,x+j,z,3,19,metal?'#192529bd':'#1a2a2d9a');
 line(r,x-24,z-10,x+24,z-10,'#c3c6ae86');
}
function chip(r,x,z,n,light){
 const a=5+noise(n,71)*10;
 face(r,[[x-a,z],[x,z-a*.6],[x+a*.7,z-a*.5],[x+a,z+a*.5],[x-2,z+a*.65]],'#2a343136');
 line(r,x-a+1,z+1,x,z-a*.51,light+'62',1.5);
}
function tileStamp(r,x,z,n,mat,t,q){
 const v=Math.floor(noise(n,181)*9),size=35+noise(n,5)*62;
 const dusty=mat==='dirt'||mat==='sand'||mat==='dust'||mat==='slag';
 const shine=t.light,metal=mat==='metal'||mat==='asphalt',darkFloor=mat==='asphalt'||mat==='slag';
 const tint=dusty?'#30291d':dark;
 if(dusty){
  patch(r,x,z,size*1.25,size*.74,v%2?shine+'12':tint+'10',n);
  if(v===0)crack(r,x,z,n,size);
  if(v===2||v===4){
   for(let j=0;j<4;j++)line(r,x+j*9,z-12+j*10,x+size+j*3,z-13+j*9,j%2?shine+'31':tint+'21',2.5);
  }
  if(v===5||v===8)for(let j=0;j<4;j++)chip(r,x+noise(n,j)*42,z+noise(j,n)*35,n+j,shine);
  if(v===6)patch(r,x-14,z+7,size*.37,8,tint+'2f',n);
 }else if(v===0||v===1){
  crack(r,x,z,n,size);
  if(v===1)chip(r,x,z,n,shine);
 }else if(v===2){
  const a=mat==='tile'?46:80,b=mat==='tile'?43:54;
  box(r,x,z,a,b,darkFloor?'#e8ddbb0d':'#272d290f','#25343134');
  line(r,x-a/2,z-b/2,x+a/2,z-b/2,shine+'48');
  for(const i of [-1,1])for(const j of [-1,1])box(r,x+i*(a/2-6),z+j*(b/2-6),3.6,4,'#25343375');
 }else if(v===3){
  patch(r,x,z,size*.65,size*.51,metal?'#13252b28':'#1b302c16',n);
  patch(r,x+19,z-9,size*.25,size*.21,metal?'#101b2531':'#21241a16',n+31);
  for(let j=0;j<4;j++)box(r,x+noise(j,n)*62,z+noise(j,8+n)*30,3+j,j+1,'#14242a4c');
 }else if(v===4){
  const a=10+noise(n,19)*13;
  face(r,[[x-a,z+6],[x-2,z-11],[x+a,z-7],[x+6,z+10]],dark+'24');
  line(r,x+6,z+10,x+a,z-7,shine+'6e',3);
 }else if(v===5&&metal&&noise(n,87)>.74)drain(r,x,z,true);
 else if(v===6&&mat==='tile'){
  for(let j=0;j<3;j++){const px=x+j*9,pz=z+noise(n,j)*15;box(r,px,pz,8,13,paper+'65');box(r,px,pz+2,5,2,dark+'54');}
 }else if(v===7||v===8){
  for(let j=0;j<3;j++)line(r,x+j*4,z+j*7,x+size*.46-j*3,z+j*6-4,j===1?shine+'29':tint+'23',1.7);
 }
 const count=q===2?7:q===1?4:2;
 for(let j=0;j<count;j++){
  const dx=x+noise(j,n+100)*115-56,dz=z+noise(n,j+349)*105-53;
  fleck(r,dx,dz,(j%2?4:7)*(noise(n,j)+.45),j%3?tint+'42':shine+'55',shine+'44',n);
 }
}
function texture(r,m,t,q){
 const step=q===0?220:q===1?174:142;
 const d=step*.89,w=m.width,h=m.depth;
 for(let i=0;i<w/step;i++)for(let j=0;j<h/d;j++){
  const n=Math.imul(i+298*m.id,71237)^(j*9239);
  const x=i*step+step*(.05+.9*noise(n,72)),z=j*d+d*(.08+.84*noise(13,n));
  if(x>w-12||z>h-14||!onScreen(r,x,z))continue;
  let mat=t.base;
  if(m.id===9)mat=z>2950?'slag':z<950?'dirt':'concrete';
  if(m.id===10&&z<2450)mat='asphalt';
  if(m.id===11)mat=Math.abs(x-w/2)<440?'dirt':z>2330?'dust':'concrete';
  if(m.id===8&&Math.abs(z-h/2)>h*.37)mat='asphalt';
  if(m.id===7&&Math.abs(z-h/2)>h*.35)mat='asphalt';
  tileStamp(r,x,z,n,mat,t,q);
 }
}
function roads(r,m,t,q){
 const guide=sceneRoutes(m),out=!t.indoor;
 if(m.id===1||m.id===2||m.id===4||m.id===6)return;
 for(const {points,width:w} of guide)for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],d=Math.hypot(b.x-a.x,b.z-a.z);
  if(!d)continue;
  const nx=(b.z-a.z)/d,nz=(a.x-b.x)/d;
  const spot=(k,s)=>[a.x-nz*k+nx*s,a.z+nx*k+nz*s];
  for(let j=0;j<d;j+=out?57:99){
   const seed=artSeed(a)+j+13*m.id,drift=Math.sin((j+43*i)*.006)*w*.017;
   const [cx,cz]=spot(j,0);
   if(!onScreen(r,cx,cz,w*.65+70))continue;
   for(const s of [-1,1]){
    const edge=s*(w/2-noise(seed,s)*13);
    const [x,z]=spot(j,edge),[xx,zz]=spot(Math.min(j+63,d),edge);
    if(out){
     line(r,x,z,xx,zz,s<0?'#1a26293f':'#e4d3aa32',2+noise(seed,2)*4);
     if(q>0)for(let k=0;k<(q===2?5:3);k++){
      const [u,v]=spot(j+noise(seed,k)*57,edge+s*(noise(seed,k+45)-.15)*37);
      fleck(r,u,v,3+noise(seed,k+11)*10,'#2e302c46',t.light+'64',k);
     }
     if(noise(seed,7)>.63)patch(r,x,z,24,14,s>0?'#24252219':t.light+'1c',seed);
    }
    if(noise(seed,s*78)>.28){
     const track=s*w*.21+drift,dist=Math.min(j+58,d);
     line(r,...spot(j,track),...spot(dist,track+.55),'#1b232522',out?9:6);
     if(q>0)line(r,...spot(j,track+9),...spot(dist,track+9.5),'#d7c8ac14',2);
    }
   }
  }
 }
}
function bands(r,x,z,w,d,col,step=24){
 box(r,x,z,w,d,'#25373790');
 for(let i=-w/2;i<w/2-d;i+=step)face(r,[[x+i,z+d/2],[x+i+step*.44,z+d/2],[x+i+d+step*.44,z-d/2],[x+i+d,z-d/2]],col);
}
function corners(r,x,z,w,d,col,l=46){
 for(const a of [-1,1])for(const b of [-1,1]){
  const u=x+a*w*.5,v=z+b*d*.5;
  line(r,u,v,u-a*l,v,col,5);line(r,u,v,u,v-b*l,col,5);
 }
}
function twin(r,x,z,xx,zz,gap=28){
 const v=Math.max(1,Math.hypot(xx-x,zz-z));
 for(const s of [1,-1]){
  const dx=(zz-z)*s*gap/v,dz=-(xx-x)*s*gap/v;
  line(r,x+dx,z+dz,xx+dx,zz+dz,'#191e2470',8);
  line(r,x+dx,z+dz-2,xx+dx,zz+dz-2,'#b8b4a477',3);
 }
}

function indoor(r,m,t,q){
 const w=m.width,d=m.depth,mid=d*.5,key=m.key;
 // Dark perimeter panels, cable runs, low kerbs and pools of overhead light.
 for(const s of [-1,1]){
  const bz=s===-1?0:d;
  for(const [j,col] of [[0,'#0c1c2680'],[1,'#14273750'],[2,'#1c29352c'],[3,'#17282a14']])box(r,w/2,bz-s*(j*30+15),w,30,col);
  for(let i=0;i<2;i++)box(r,w/2,bz-s*(24+i*9),w,4,i?'#9aa49180':'#1e2e3099');
  for(let j=150;j<w;j+=410){
   const z=bz-s*51;
   if(onScreen(r,j,z))drain(r,j,z,true);
  }
 }
 for(let i=0;i<8;i++){
  const x=415+i*550;
  for(const z of [mid*.52,mid*1.48]){
   if(!onScreen(r,x,z,300))continue;
   for(let k=1;k<=3;k++)box(r,x,z,103+k*91,44+k*81,key==='market'?'#ffc27b09':'#f4ffeb07');
  }
 }
 if(key==='station'){
  for(const [i,o] of m.layout.regions.filter(a=>a.kind==='crossing').entries()){
   for(const s of [-1,1]){
    const z=o.z+s*(o.d*.5+46);
    box(r,o.x,z,142,49,'#354b4bce','#aab098');
    box(r,o.x-51,z,30,43,['#cb9856','#73aca4','#ae7861'][i]);
    stamp(r,o.x-51,z,0,'ABC'[i],'#1b3533',24);
    stamp(r,o.x+16,z,0,'0'+(i+1)+'  '+(s>0?'↑':'↓'),'#e4ddbe',24);
    box(r,o.x,z+s*34,136,5,'#ccba87a8');
    for(let n=-3;n<=3;n++)box(r,o.x+n*30,o.z+s*(o.d/2-13),13,8,'#cabb94ee');
   }
  }
  for(const z of [170,d-170]){
   const col=z===170?'#528785ad':'#9c7154b5';
   box(r,w/2,z,w-1500,17,col);
   for(let x=858;x<w-700;x+=330){
    box(r,x,z,24,25,'#213638');box(r,x,z,13,15,'#c7caa8');
    box(r,x,z,7,8,col);
   }
  }
  for(const z of [mid-223,mid+223])for(let x=800;x<3910;x+=62)box(r,x,z,18,7,'#c9b48775');
 }
 if(key==='stairs'){
  for(const [n,a] of m.layout.regions.filter(a=>a.kind==='stairs'||a.kind==='ramp').entries()){
   const l=a.x-a.w/2,b=a.z+a.d/2;
   box(r,a.x,a.z,a.w,a.d,'#46483ec2');
   const step=a.d/11;
   for(let j=0;j<11;j++){
    const z=b-j*step;
    box(r,a.x,z-step*.57,a.w-26,step*.68,j%2?'#898471':'#827f70');
    box(r,a.x,z-step*.33,a.w-25,4,'#cdbc9a');
    box(r,a.x,z-step*.06,a.w-20,5,'#283338a0');
    const x=l+22+noise(j+n,27)*(a.w-52);
    if(q>0)chip(r,x,z-10,j*31,'#b6a985');
   }
   for(const k of [-1,1]){
    const xx=a.x+k*(a.w/2-7);
    box(r,xx,a.z,23,a.d,'#29323892');
    box(r,xx-4,a.z,5,a.d,'#b7a887');
    for(let j=1;j<11;j+=2)box(r,xx,b-j*step,16,10,'#49514d');
   }
   stamp(r,l+46,b+27,0,'B'+(n+1),'#e3d4afc2',31);
  }
  corners(r,w/2,mid,796,520,'#c7b58f97');
  // The disused lift is a sealed floor plate. It carries no pit markings.
  box(r,w/2,mid,232,191,'#434a466e','#777e6a');
  for(let i=-3;i<=3;i++)box(r,w/2+i*32,mid,28,182,'#666d5dc9');
  stamp(r,w/2,mid,0,'B2   ⇅','#d5c6a695',38);
 }
 if(key==='warehouse'||key==='depot'){
  const racks=key==='warehouse';
  for(const [n,o] of m.layout.solids.entries()){
   const l=o.x-o.w*.5,b=o.z+o.d*.5;
   corners(r,o.x,o.z,o.w+56,o.d+62,'#e7b75bba',38);
   const z=b+63<d-75?b+61:o.z-o.d/2-55;
   stamp(r,l+39,z,0,(racks?'A':'D')+'-0'+(n+1),'#e4d7b876',22);
   if(q>0){
    for(const s of [-1,1])for(let k=0;k<10;k++){
     const a=(k+1)*.118,prev=k*.118,rad=95+s*21;
     line(r,l-30-rad*Math.sin(prev),b-35+rad*Math.cos(prev),l-30-rad*Math.sin(a),b-35+rad*Math.cos(a),'#16252c2e',6);
    }
   }
  }
  if(racks)for(let x=855;x<3920;x+=308)for(const s of [-1,1]){
   const z=mid+s*156;bands(r,x,z,102,12,'#cfaa61c9',23);
  }
  else{
   for(const z of [mid-300,mid+300])twin(r,750,z,3930,z,10);
   for(let x=840;x<3920;x+=116)for(const s of [-1,1])box(r,x,mid+301*s,9,39,'#1e2c3060');
   corners(r,w/2,mid,680,470,'#dfb770b8',78);
   for(const z of [mid-163,mid+163])bands(r,w/2,z,326,15,'#dcb76f99');
  }
 }
 if(key==='tunnel'){
  for(let j=0;j<3;j++){
   const z=[264,792,1320][j];
   for(const s of [-1,1]){
    for(const [k,col] of ['#17282bb4',['#719baba8','#dfbd6f9c','#a57356bb'][j]].entries())box(r,w/2,z+s*(188+k*9),w,7,col);
    for(let x=840;x<4070;x+=373)if(Math.abs(x-w/2)>300)drain(r,x,z+s*154);
   }
   for(const x of [847,3833])stamp(r,x,z,0,'T0'+(j+1),'#ecdbb694',37);
  }
  for(const s of [-1,1]){
   const x=w/2+s*276;
   box(r,x,mid,10,d-132,'#c6a96d77');
   for(let z=145;z<d-72;z+=220)box(r,x,z,25,26,'#ceb57690');
   bands(r,w/2,mid+s*(mid-126),536,23,'#d6b463b8',46);
  }
 }
 if(key==='workshop'){
  const x=w/2;
  for(const z of [mid-305,mid+305])twin(r,x-526,z,x+526,z,11);
  for(const o of m.layout.solids){
   corners(r,o.x,o.z,o.w+45,o.d+50,'#d6ad69aa');
   patch(r,o.x+o.w*.45,o.z+o.d*.47,100,74,'#19252235',o.x);
   if(o.kind==='servicePit'){
    for(const s of [-1,1])bands(r,o.x,o.z+s*(o.d*.5+15),o.w,17,'#d9ad5fa0');
   }
  }
  // Project the shape of the overhead rail, trolley, cable and hook onto the work bay.
  box(r,x-134,mid-70,62,38,'#101d2535');
  line(r,x-134,mid-56,x-37,mid+88,'#0c1a2539',6);
  for(const [a,b,c,d] of [[-37,88,-19,100],[-19,100,-17,116],[-17,116,-39,130],[-39,130,-53,122]])line(r,x+a,mid+b,x+c,mid+d,'#16222240',11);
  box(r,x-151,mid+10,38,567,'#12232c14');
  box(r,x-145,mid+19,6,567,'#18272d2b');
  corners(r,x,mid,570,384,'#e3b36695',65);
 }
 if(key==='market'){
  const x=w/2;
  for(const s of [-1,1]){
   const px=x+s*409;
   box(r,px,mid+134,213,77,'#7f4d38ac','#c4a572aa');
   for(let j=-4;j<=4;j++)box(r,px+j*23,mid+134,5,74,'#d4ae7257');
   for(let k=0;k<10;k++)box(r,px-93+k*20,mid+174,5,13,'#c7b28a71');
   for(const j of [1,-1]){
    const z=mid+j*332;
    box(r,x,z,791,15,'#bd985880');box(r,x,z-7,791,3,'#634a36a8');
    for(let a=-6;a<7;a++)box(r,x+a*57,z,15,10,'#58463785');
   }
  }
  for(const o of m.layout.solids)for(let i=0;i<6;i++)fleck(r,o.x-o.w*.45+29*i,o.z+o.d*.5+26*noise(i,o.x),11,i%2?'#d2c1978c':'#956045aa','#d5ba9982',i);
 }
}


function outdoor(r,m,t,q){
 const w=m.width,d=m.depth,mx=w/2,mz=d/2;
 for(const side of [-1,1]){
  const z=mz+side*(mz-7);
  for(let j=0;j<6;j++)box(r,mx,z-side*(j*16),w,16,['#0d191e57','#1b232a34','#18242b28','#1a232717','#19212611','#21242709'][j]);
 }
 if(m.id===7){
  // Older residential blocks have been cleared down to different foundation courses.
  for(const o of m.layout.solids){
   if(o.kind==='crater')continue;
   const id=artSeed(o),x=o.x,z=o.z;
   if(!onScreen(r,x,z,o.w+120))continue;
   patch(r,x,z,o.w*.64,o.d*.65,'#64564656',id);
   for(const s of [-1,1])for(let i=0;i<(q?17:6);i++){
    const xx=x+o.w*(noise(i,id)-.5),zz=z+s*(o.d/2+noise(-i,id)*82+14);
    fleck(r,xx,zz,7+noise(i,id+s)*14,i%3===0?'#594f44':'#89755f','#beaa84',id+i);
    if(i%5===0)crack(r,xx,zz,id+i,48);
   }
  }
  for(const s of [-1,1]){
   for(let i=0;i<24;i++){
    const x=699+i*139,z=mz+s*887;
    if(noise(i,s)<.25||!onScreen(r,x,z))continue;
    box(r,x,z,74,7,'#c8b98589');box(r,x+74,z-2,31,6,'#b9a3795c');
    if(i%4===1)drain(r,x,z-s*111);
   }
  }
  corners(r,mx,mz,475,508,'#c3af7c73');
  for(let i=0;i<11;i++)box(r,mx-157+i*31,mz+146,15,97,'#ceb78c3b');
 }else if(m.id===8){
  for(const s of [-1,1]){
   twin(r,646,mz+s*811,w-646,mz+s*811,60);
   for(let x=790;x<w-720;x+=255){
    box(r,x,mz+s*816,72,30,'#2d363775'); box(r,x+2,mz+s*816,39,5,'#bbbc9f88');
   }
  }
  for(const [i,o] of m.layout.solids.entries()){
   const z=o.z+o.d/2+33;
   corners(r,o.x,o.z,o.w+39,o.d+41,'#d7ae69b0',32);
   if(onScreen(r,o.x,z,300))stamp(r,o.x-64,z,0,'C'+(i>3?'2':'1')+'  /  '+String(i+1).padStart(2,'0'),'#f0d9a395',21);
  }
  corners(r,mx,mz,698,755,'#e9c67699',86);
  for(const i of [1,-1]){
   bands(r,mx,mz+i*343,578,16,'#b8a464ba',35);
   for(let x=0;x<2;x++)line(r,mx+i*312+x*13,mz-252,mx+i*312+x*13,mz+252,'#e4c58a68',4);
  }
  stamp(r,mx,mz+231,0,'C  /  03','#c9ccb16e',60);
 }else if(m.id===9){
  for(const [n,a] of m.layout.regions.filter(a=>a.kind==='breach').entries()){
   const {x,z,w:aw,d:ad}=a;
   if(!onScreen(r,x,z,512))continue;
   const ex=x>9000?-1:0,ez=ex?0:z<1000?1:-1;
   corners(r,x,z,aw+21,ad+13,'#e6ac7296');
   // Embedded studs and stencilled ribs follow the lane instead of implying a wall.
   for(const s of [-1,1])for(let j=0;j<7;j++){
    const xx=x+ex*j*53+ez*s*124,zz=z+ez*j*53+ex*s*124;
    box(r,xx,zz,ex?22:11,ex?11:22,j%2?'#252c2f':'#9b6552');
   }
   for(let j=0;j<7;j++)crack(r,x+noise(n,j)*118-52+ex*187,z+noise(j,n)*150-75+ez*169,j+n,98);
   stamp(r,x+ez*86,z+ex*88,0,(ex?'E':ez>0?'N':'S')+' 0'+(Math.floor(n/3)+1),'#e7b488d0',26);
  }
  for(const [i,z] of [760,2100,3440].entries()){
   corners(r,461,z,731,510,'#bcccc488',76);
   stamp(r,317,z+200,0,['A  /  01','B  /  02','C  /  03'][i],'#bbc7b985',37);
  }
  if(onScreen(r,mx,mz,880)){
   for(let i=0;i<36;i++){
    const a=i*Math.PI/18,xx=mx+Math.cos(a)*361,zz=mz+Math.sin(a)*361;
    const j=(i%3===0?29:14);
    line(r,xx,zz,xx+Math.cos(a)*j,zz+Math.sin(a)*j,'#293735ab',7);
    line(r,xx,zz,xx+Math.cos(a)*j*.74,zz+Math.sin(a)*j*.74,'#ddc69092',4);
   }
   corners(r,mx,mz,314,320,'#efcf8199');
   for(const k of [-1,1]){
    const z=mz+64*k;
    line(r,mx,mz,mx-93,z,'#233437',7);line(r,mx-93,z,mx-265,z,'#253836',7);
    box(r,mx-269,z,41,36,'#5d6657','#354745');
    for(let i=-2;i<=2;i++)box(r,mx-269+i*6,z,3,22,'#353c37');
   }
  }
 }else if(m.id===10){
  for(let x=1100;x<w-930;x+=193){
   if(onScreen(r,x,478,330)){
    patch(r,x,531,92,48,'#25262741',x);
    for(let i=0;i<(q?16:6);i++)fleck(r,x-70+noise(x,i)*142,526+noise(i,x)*47,5+noise(i,-x)*8,'#303033','#65534c',i+x);
   }
   if(onScreen(r,x,2737,640))for(let i=0;i<5;i++){
    const z=2357+noise(i,x)*777;
    patch(r,x,z,59,25,i%3===0?'#302b2b42':'#b367402c',i+x);
    if(q>0)crack(r,x-30,z,i*x,82,'#2f262675');
   }
  }
  for(const o of m.layout.solids.filter(a=>a.kind==='blastFurnace'||a.kind==='coolingBank')){
   const dir=o.z<mz?1:-1,z=o.z+dir*(o.d*.5+51);
   for(let i=-1;i<=1;i+=2){
    const x=o.x+i*(o.w*.5-61);
    line(r,x,o.z,x,z,'#292e2eb9',21);
    line(r,x,o.z,x,z,'#927866dc',12);
    line(r,x,z,o.x,z,'#2d35348e',20);
    line(r,x,z-2,o.x,z-2,'#987760be',10);
    drain(r,x,z,true);
   }
  }
  twin(r,mx-435,mz-181,mx+435,mz-181,13);twin(r,mx-435,mz+181,mx+435,mz+181,13);
  for(const s of [-1,1]){
   twin(r,mx+s*786,358,mx+s*599,565,29);
   twin(r,mx+s*599,565,mx+s*320,565,29);
  }
  corners(r,mx,mz,866,527,'#cfac738c',72);
  for(const z of [mz-216,mz+216])bands(r,mx,z,690,9,'#ceb07885',33);
 }else if(m.id===11){
  for(let side of [-1,1]){
   const x=mx+side*291;
   for(let z=53;z<d;z+=70){
    if(!onScreen(r,x,z)||z>360&&z<960||z>1440&&z<1960||z>2680&&z<3160)continue;
    box(r,x,z,21,60,'#696d64c7');box(r,x+2,z-25,21,3,'#ced5b5');
    box(r,x+side*23,z,11,69,'#454b4254');
    box(r,x+side*46,z,12,4,'#ecdaa2ac');
    if(q&&noise(x,z)>.6)crack(r,x+side*61,z,z+x,56);
   }
  }
  for(const [i,z] of [660,1700,2920].entries()){
   if(!onScreen(r,mx,z,740))continue;
   const h=[600,520,480][i];
   for(const s of [-1,1]){
    const x=mx+s*305;
    box(r,x,z,37,h-32,'#3139345c');
    for(let j=-1;j<2;j++)box(r,x+7*j,z,3,h-52,j<0?'#bec4a891':'#2837339d');
    for(let j=-3;j<4;j++){
     box(r,x,z+j*52,13,8,'#657169');box(r,x,z+j*52-2,9,2,'#cfcbab');
    }
    const zz=z+s*(h/2-35);
    if(i!==2)bands(r,mx,zz,565,14,'#ceae7999');
    stamp(r,mx-201,zz-s*41,0,['N    01','02   闸坪','S    03'][i],'#c9c6a5c7',24);
   }
  }
 }else if(m.id===12){
  for(const [i,o] of m.layout.solids.entries()){
   if(!onScreen(r,o.x,o.z,o.w+100))continue;
   if(o.kind==='quarryStockyard'){
    corners(r,o.x,o.z,o.w+96,o.d+70,'#e8bc7d7c',66);
    stamp(r,o.x,o.z+o.d/2+60,0,'Q  /  '+(i+1),'#edcc95a6',31);
    continue;
   }
   for(const side of [-1,1]){
    let z=o.z+side*(o.d*.5+29);
    for(let j=0;j<(q?30:9);j++){
     const x=o.x+(noise(i,j)-.5)*(o.w+145),v=z+noise(j,i)*side*48;
     if(j%5===0)patch(r,x,v,57,21,'#dac99632',i+j);
     fleck(r,x,v,6+noise(i+3,j)*13,'#8f765e99','#e4d4acb2',i+j);
    }
   }
  }
  if(onScreen(r,mx,2775,600)){
   const z=2775;
   for(let j=0;j<2;j++){
    const sx=j?1:-1;
    for(let k=0;k<2;k++)line(r,mx+sx*302,z-15+k*61,mx+sx*970,z+74+k*61,'#21242339',11);
    for(let i=0;i<13;i++){
     const u=mx+sx*(302+i*52),v=z-15+i*7;
     line(r,u,v,u+sx*52,v+68,'#201f2330',7);
     if(i%4===0)line(r,u,v,u,v+61,'#201f2330',8);
    }
   }
   box(r,mx,z,563,180,'#8e7b6490','#483e35');
   for(let j=-6;j<=6;j++){
    box(r,mx+j*42,z,39,164,'#66665be0');box(r,mx+j*42,z-80,36,3,'#bcb89799');
    for(const sign of [-1,1])box(r,mx+j*42,z+sign*69,5,7,'#312d29');
   }
   for(const v of [z-113,z+113])bands(r,mx,v,534,16,'#cbae7390');
  }
 }
}
export function resurface(r,m){
 const c=r.ctx;
 if(!c?.clip||!r.game?.scene||r.game.training)return;
 const t=themeOf(m),q=r.graphics?.scene??2;
 c.save();c.beginPath();
 for(const [x,z] of [[0,0],[m.width,0],[m.width,m.depth],[0,m.depth]]){
  const p=r.project(x,z);c.lineTo(p.x,p.y);
 }
 c.closePath();c.clip();
 texture(r,m,t,q);
 roads(r,m,t,q);
 if(t.indoor)indoor(r,m,t,q);
 else outdoor(r,m,t,q);
 settleGround(r,m,t,q);
 for(const a of r.game.scene.soil){
  if(!onScreen(r,a.x,a.z,a.rx+42))continue;
  const {x,z,rx,rz,id}=a;
  patch(r,x,z,rx*1.14,rz*1.19,'#563f3136',id+53);
  patch(r,x,z,rx,rz,r.game.scene.options.mud?'#563e3395':'#4d3d302c',id+43);
  if(r.game.scene.options.mud)for(let i=0;i<9;i++){
   const xx=x+rx*(noise(i,id)-.5),zz=z+rz*(noise(id,i)-.5);
   patch(r,xx,zz,rx*.27,rz*.23,i%3?'#9e8d704f':'#b9bf985c',id+i);
   box(r,xx,zz,32,3,'#dbdcbb5e');
  }
 }
 c.restore();
}
export function pitDetails(r,o){
 if(!r.game?.scene||!onScreen(r,o.x,o.z,o.w+o.d))return;
 const {x,z,w,d}=o,l=x-w/2,t=z-d/2,b=z+d/2,k=o.battlefieldKind;
 if(k==='crater'){
  for(let j=0;j<5;j++)patch(r,x,z,w*(.46-.048*j),d*(.46-.047*j),['#544e43','#393e39','#2f3434','#1c2b2c','#122126'][j],j+12);
  for(let i=0;i<27;i++){
   const a=i*Math.PI*2/27;
   fleck(r,x+Math.cos(a)*.41*w,z+Math.sin(a)*.4*d,9+noise(i,x)*19,i%2?'#635844':'#51483b','#ad966e',x+i);
  }
 }else if(o.material==='dry-canal'){
  for(let i=0;i<16;i++){
   const xx=x+(noise(i,t)-.5)*(w-172),zz=z+(noise(x,i)-.5)*(d-132);
   crack(r,xx,zz,x+i,48,'#271d1856');
   if(i%3===1)fleck(r,xx,zz,17,'#625348','#a68668',x+i);
  }
  for(const s of [-1,1])for(let a=1;a<4;a++)box(r,x+s*(w/2-22-a*9),z,4,d-48,'#969e7b6c');
 }else if(k==='servicePit'){
  for(let i=0;i<3;i++){
   box(r,x,t+26+i*13,w-49,11,['#485853','#374d4d','#213637'][i]);
   for(let j=l+42;j<x+w/2-27;j+=98)box(r,j,t+26+i*12,9,12,'#1e2f32');
  }
  for(const xx of [l+51,l+91])box(r,xx,z,6,d-46,'#79938b');
  for(let u=t+38;u<b-31;u+=27)box(r,l+71,u,37,6,'#57726e');
  for(let zz of [b-38,b-52])box(r,x+42,zz,w-143,7,zz===b-38?'#715b43':'#5c7565');
  for(const s of [-1,1]){box(r,x+s*(w/2-21),t+23,29,26,INK);box(r,x+s*(w/2-21),t+23,14,12,'#e49a47');}
 }else if(k==='railPit'){
  for(const s of [-1,1]){
   for(let j=l+39;j<x+w/2-24;j+=65)box(r,j,z+s*d*.24,9,15,'#7b8176');
   box(r,x,z+s*d*.24,w-50,4,'#b8b8ad99');
  }
 }
}

