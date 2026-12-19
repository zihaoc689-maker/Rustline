import {noise,artSeed,isPit} from './scene-plan.js';
import {line,face,floor,patch,inView} from './scene-draw.js';

// The apron belongs to the ground cache. It is still visible under a collapsed
// structure and can never clip a passing unit or contribute to navigation.
const looseGround=new Set(['ruinedBuilding','brokenWall','rubble','slagRampart','quarryRockPile','quarryStoneWall']);
const shops=new Set(['marketBlock','marketStall','ticketBooth']);
const cargo=new Set(['shelf','cargoStack','container']);
export const looseFooting=o=>looseGround.has(o.kind);
function drain(r,x,z,w){
 floor(r,x,z,w+8,23,'#a0a18a8c','#2835318c');
 floor(r,x,z,w,17,'#1e2e30c0');
 for(let j=6;j<w-3;j+=7)line(r,x-w/2+j,z-6,x-w/2+j,z+6,'#7e8880',3);
 line(r,x-w/2,z+9,x+w/2,z+9,'#bec3aa96',2);
}
function approach(r,o,theme,q,id){
 const {x,z,w,d,kind}=o,b=z+d/2,side=noise(id,315)<.5?-1:1;
 const {trim,light,accent}=theme;
 const booth=kind==='ticketBooth',small=kind==='marketStall';
 if(shops.has(kind)){
  const k=booth?61:small?48:72,y=b+k/2-3;
  // An inset of smaller tiles and the worn area under the awning.
  const count=Math.floor(w/41),stride=(w-8)/count;
  for(let i=0;i<count;i++){
   const u=x-w/2+4+i*stride;
   floor(r,u+stride/2,y,stride-2,k-3,i%3?light+'2d':trim+'42');
   line(r,u,b,u,b+k-6,'#1d302e40',1.7);
   line(r,u+3,b+k-5,u+stride,b+k-5,light+'77',2);
  }
  if(booth){
   for(let i=-1;i<=1;i++){
    const u=x+i*w*.267;
    floor(r,u,y+9,28,6,'#e4bf76a3');
    for(let j=0;j<3;j++)floor(r,u-11+j*10,b+k+9,6,6,'#e4bf768a');
   }
  }else{
   const width=Math.min(126,w*.56),start=x+side*w*.12;
   floor(r,start,y+3,width,29,'#613d2c88');
   for(const s of [-1,1])floor(r,start,y+3+s*10,width-4,2,accent+'b4');
   for(let j=-2;j<3;j++)floor(r,start+j*width*.176,y+3,9,4,light+'66');
  }
 }else if(kind==='rollingStock'){
  for(let i=-1;i<=1;i++){
   const u=x+i*d*.5;
   if(q)patch(r,u,z+d*.43,57,44,'#2a1c1b37',id+i);
  }
  for(let j=0;j<2;j++){
   const v=z+d*(.28+j*.17);
   for(let t=-w*.5-83;t<w*.5+91;t+=35)floor(r,x+t,v,16,52,'#27201d80');
   for(const [offset,col,weight] of [[0,'#222b2bd5',11],[-1,'#968675',5],[-3,'#dcbd88',2]])
    line(r,x-w*.5-100,v+offset,x+w*.5+100,v+offset,col,weight);
  }
 }else if(cargo.has(kind)||kind==='quarryStockyard'||kind==='castingShed'){
  const base=kind==='quarryStockyard'?x-w*.28:x;
  for(const s of [-1,1]){
   const u=base+s*Math.min(41,w*.16);
   for(let j=0;j<6;j++){
    const v=b+15*j;
    line(r,u+side*j*j*.55,v,u+side*(j+1)**2*.55,v+15,'#182326'+(48-j*8).toString(16).padStart(2,'0'),9);
    if(q&&j<5)line(r,u+side*j*j*.55-4,v+3,u+side*j*j*.55+6,v+3,'#1c1e1a3e',3);
   }
  }
  if(!cargo.has(kind))drain(r,base,b+17,109);
 }else{
  // Inspection cover, cable run and catch basin lead into a real service bay.
  const anchor=x+w*side*.29,head=b+28+noise(id,21)*18,end=anchor-side*Math.min(w*.21,97);
  for(const [weight,col] of [[13,'#1c2c2ca1'],[7,trim+'93'],[2,light+'72']]){
   line(r,anchor,b-5,anchor,head,col,weight);
   line(r,anchor,head,end,head,col,weight);
  }
  drain(r,end,head,Math.min(w*.23,65));
  if(w>330&&kind!=='blastFurnace')drain(r,x-side*w*.32,b+18,54);
 }
}
function serviceAprons(r,theme){
 for(const {x,z,facing=1} of r.game.supplyStations||[]){
  if(!inView(r,x,z,210,140,60))continue;
  patch(r,x,z,101,79,'#25333146',x+z);
  const corners=[[-75,-36],[-53,-58],[68,-58],[98,-30],[98,27],[70,56],[-55,56],[-75,36]];
  face(r,corners.map(([u,v])=>[x+u*facing,z+v]),theme.trim+'46','#17212380');
  for(const side of [-1,1]){
   for(let j=0;j<5;j++){
    const u=x+facing*(68+j*17),v=z+side*27;
    line(r,u,v,u+facing*15,v,'#1825274a',8);
    line(r,u,v,u+facing*4,v+6,theme.light+'44',2);
   }
  }
  drain(r,x-facing*39,z+46,47);
 }
 const tower=r.game.state?.signalTower;
 if(!tower)return;
 const {x,z}=tower;
 if(!inView(r,x,z,250,250,70))return;
 const rim=(u,v)=>[x+Math.cos(u)*v,z+Math.sin(u)*v];
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,b=a+.505;
  face(r,[rim(a,71),rim(a,128),rim(b,128),rim(b,71)],i%2?'#918d6b6e':'#b2af9270','#3f5048a0');
  if(i%3===1)for(let j=0;j<2;j++){
   const k=a+.21+.08*j;
   line(r,...rim(k,63),...rim(k,185),'#39413dba',5);
   line(r,...rim(k,63),...rim(k,181),'#999c7db3',2);
  }
  const [u,v]=rim(a+.245,115);
  floor(r,u,v,7,8,'#333a35');floor(r,u-1,v-2,3,4,'#999d7c');
 }
}
export function settleGround(r,map,theme,q){
 serviceAprons(r,theme);
 const stone=map.id===12,smelt=map.id===10;
 for(const o of map.layout.solids){
  if(isPit(o)||!inView(r,o.x,o.z,o.w*.5+135,o.d*.5+125,100))continue;
  const {x,z,w,d}=o,id=artSeed(o),l=x-w*.5,a=x+w*.5,t=z-d*.5,b=z+d*.5;
  const loose=looseFooting(o),earth=loose||stone||smelt;
  const soil=stone?'#886441':smelt?'#593832':loose?'#614d3c':theme.wall;
  // A broken bank of road dust, concentrated near corners and water outlets.
  for(const side of [-1,1])for(const f of [-1,1]){
   const u=x+side*(w*.5-14),v=z+f*(d*.5-8),n=id+side+f*7;
   patch(r,u,v,39+noise(n,41)*55,28+noise(n,93)*51,soil+(loose?'55':'37'),n);
   patch(r,u,v,36,27,'#1e242033',n+3);
  }
  if(!loose){
   const m=shops.has(o.kind)?17:cargo.has(o.kind)?9:15,gap=Math.min(m+12,w*.09);
   const outline=[[l-m,t+gap],[l+gap,t-m],[a-gap,t-m],[a+m,t+gap],[a+m,b-gap],[a-gap,b+m],[l+gap,b+m],[l-m,b-gap]];
   face(r,outline,theme.light+'27',theme.wall+'87');
   for(const side of [-1,1]){
    const u=x+side*(w/2+m-3);
    line(r,u,t+gap,u,b-gap,side<0?theme.light+'92':'#22252377',3);
    for(let zz=t+gap+23;zz<b-gap;zz+=82)line(r,u-side*m,zz,u,zz,'#17212275',2);
   }
   approach(r,o,theme,q,id);
  }
  const count=Math.min(65,Math.ceil((w+d)/(loose?12:22)));
  for(let j=0;j<(q?count:count*.4);j++){
   const along=j%3!==1,side=j%2?1:-1;
   const offset=(loose?85:44)*noise(j,id)**2;
   const u=x+(along?(noise(id,j+12)-.5)*(w+36):side*(w/2+offset));
   const v=z+(along?side*(d/2+offset):(noise(j+33,id)-.5)*(d+20));
   const radius=(earth?4:2)+noise(id,j)*(loose?13:4);
   if(loose&&j%3===1)patch(r,u,v,radius*3,radius*1.7,soil+'50',id-j);
   const tone=earth?j%3===0?'#483e349f':theme.light+'99':j%3?'#15282958':theme.light+'75';
   if(earth){
    face(r,[[u-radius,v+3],[u-radius*.5,v-radius*.62],[u+radius*.53,v-radius*.48],[u+radius,v+3],[u+2,v+radius*.67]],tone,'#211d1c44');
    line(r,u-radius*.45,v-radius*.55,u+radius*.18,v-radius*.51,'#e3cd9f86',2);
   }else floor(r,u,v,radius*1.7,radius*.64,tone);
  }
 }
}
