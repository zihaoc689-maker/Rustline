// The four corners of each plinth are the same coordinates used by pathfinding.
// Every building is built from world-space faces. No replacement unit textures.
import {looseFooting} from './scene-foundations.js';
import {maskBattleLights} from './battle-lighting.js';
import {fallingFacade} from './collapse-art.js';
import {noise,artSeed,isPit} from './scene-plan.js';
import {face,line,stamp,pixels,cable} from './scene-draw.js';
import {drawTerrainObstacle} from './battlefield-art.js';

const edge='#12171b',sh='#283738',rust='#95573f',yellow='#d4ac60',slate='#556967',light='#c6c6a4';
const palettes=[
 ['#92594b','#b3775b','#653f38','#dc9d79'],['#526f76','#779494','#364b51','#9fbbae'],
 ['#727a59','#929768','#484f3d','#b8b58a'],['#a4814b','#b79c67','#705334','#e1c687'],
 ['#65747b','#819194','#485057','#acbdb9'],['#78644e','#a68865','#503d32','#d5b589']
];
const wall=['#526561','#819083','#384348','#b2bc9e'];
const roof=(r,x,z,w,d,h,color,stroke)=>face(r,[[x-w/2,z-d/2,h],[x+w/2,z-d/2,h],[x+w/2,z+d/2,h],[x-w/2,z+d/2,h]],color,stroke);
function kit(r,o,q){
 const {x,z,w,d}=o,h=o.h||74,l=x-w/2,a=x+w/2,t=z-d/2,b=z+d/2;
 const id=artSeed(o),n=r.game.map.layout.solids.findIndex(u=>u.id===o.id);
 const R=(u,v,m,p,c,stroke,hh=h+1)=>roof(r,u,v,m,p,hh,c,stroke);
 const L=(u,v,xx,zz,c,lw=2,hh=h+2)=>line(r,u,v,xx,zz,c,lw,hh);
 const F=pixels(r,x,b);
 const W=(u,v,a,hh,c)=>F.rect(u,-v-hh,a,hh,c);
 const ring=(u,v,d,col)=>{F.rect(u-d/2,-v-d/2,d,d,edge);F.rect(u-d*.29,-v-d*.29,d*.58,d*.58,col);};
 const name=(u,v,str,size=15,c=light)=>r.labels.push([x+u,b,v,str,c,size]);
 return {o,x,z,w,d,h,l,a,t,b,r,q,id,n,F,L,W,R,name,ring};
}
// Assemble the visible storeys above the original ground footprint. The slab,
// loading lips and braces stay at the collision edge. The superstructure can
// step back, change pitch or split into several independently lit volumes.
function deck(k,x,z,w,d,base,h,p,cut=8,trim=true){
 const {r}=k,l=x-w/2,a=x+w/2,t=z-d/2,b=z+d/2,g=Math.min(cut,w*.26,d*.33);
 const shape=[[l+g,t],[a-g,t],[a,t+g],[a,b-g],[a-g,b],[l+g,b],[l,b-g],[l,t+g]];
 for(let i=0;i<8;i++){
  const A=shape[i],B=shape[(i+1)%8];
  face(r,[[...A,base],[...B,base],[...B,h],[...A,h]],i===4?p[0]:i===5?p[1]:p[2],edge);
 }
 face(r,shape.map(u=>[...u,h]),p[1],edge);
 if(trim){
  line(r,l+g,t+2,a-g,t+2,p[3],2,h);
  line(r,l+1,t+g,l+1,b-g,p[3]+'a4',2,h);
  line(r,l+g,b,a-g,b,p[3]+'ad',2,h-4);
  line(r,l+g,b,a-g,b,'#172224bd',3,base+1);
 }
}
const slab=['#50564f','#777a6c','#333d3b','#adad92'];
function footing(k,p=slab,rise=11){
 const {w,d,x,z,F,r,W,q,id}=k;
 deck(k,x,z,w,d,0,rise,p,6);
 const n=Math.max(2,Math.ceil(w/76));
 for(let j=0;j<n;j++){
  const u=-w*.5+9+j*(w-18)/n;
  W(u,1,2,rise-2,'#2530348f');
  if(q)W(u+3,3+noise(id,j)*3,Math.max(4,noise(j,id)*20),2,'#131c1c48');
 }
}
function fasteners(k,u,v,w){
 for(const i of [-1,1]){
  k.W(u+i*w*.5-2,v-2,5,5,edge);k.W(u+i*w*.5-1,v,2,2,light);
 }
}
// A longitudinal arched or pitched roof, with an actual gable on the facade.
// Heights and eave positions are shared by the ribs, fascia and skylights.
function spanRoof(k,x,z,w,d,eave,rise,p,style='arch',ribs=6){
 const {r,q}=k,l=x-w/2,a=x+w/2,t=z-d/2,b=z+d/2;
 const profile=style==='gable'?[0,1,0]:style==='shed'?[.14,1,0]:[0,.43,.74,.92,1,.92,.74,.43,0];
 const samples=profile.map((v,i)=>[l+i*w/(profile.length-1),eave+rise*v]);
 const top=u=>{
  const n=profile.length-1,f=Math.max(0,Math.min(n,(u-l)*n/w)),i=Math.min(n-1,Math.floor(f));
  return eave+rise*(profile[i]+(profile[i+1]-profile[i])*(f-i));
 };
 face(r,[[l,b,eave-6],...samples.map(([u,h])=>[u,b,h]),[a,b,eave-6]],p[0],edge);
 for(let i=1;i<samples.length;i++){
  const [u,h]=samples[i-1],[v,y]=samples[i];
  const left=i<=samples.length/2;
  const color=left?p[1]:p[2];
  face(r,[[u,t,h],[v,t,y],[v,b,y],[u,b,h]],color,edge);
  if(profile.length>3)face(r,[[u,t,h],[v,t,y],[v,b,y],[u,b,h]],['','#101f2940','#10212118','#fff3cc13','#ffebbb32','#ffe6af2f','#ffffff10','#121e2522','#121e254c'][i]);
  line(r,u,t+1,v,t+1,p[3],2,h,y);
  if(q)for(let j=1;j<5;j++){
   const zz=t+d*(.14+j*.15);
   line(r,u,zz,v,zz,'#131c2330',2,h,y);
  }
  line(r,u,b-1,v,b-1,edge,8,h,y);
  line(r,u,b-2,v,b-2,p[3],3,h+1,y+1);
 }
 for(let n=0;n<=ribs;n++){
  const u=l+2+(w-4)*n/ribs,h=top(u);
  const rim=n===0||n===ribs;
  line(r,u,t+1,u,b-4,rim?edge:'#16282799',rim?5:3,h);
  line(r,u+(n===ribs?-3:3),t+2,u+(n===ribs?-3:3),b-5,p[3]+'9f',1.6,h+1);
 }
 if(style==='gable'){
  // A single capped ridge reads as structural steel even at tactical zoom.
  line(r,x,t+1,x,b-3,edge,7,eave+rise+1);
  line(r,x-1,t+2,x-1,b-4,p[3],2.5,eave+rise+1);
 }
 return top;
}
// Faceted metal shells with an elliptical lip instead of a rectangular fan decal.
function drum(k,x,z,rx,rz,low,high,p,taper=1,open=false){
 const {r}=k,n=16;
 const pt=(i,h=high,ratio=1)=>[x+Math.cos(i*Math.PI*2/n)*rx*ratio,z+Math.sin(i*Math.PI*2/n)*rz*ratio,h];
 const ring=(scale,h=high)=>Array.from({length:n},(_,i)=>pt(i,h,scale));
 face(r,ring(taper,low),p[2],edge);
 for(let i=0;i<n/2;i++){
  const parts=[pt(i,low,taper),pt(i+1,low,taper),pt(i+1),pt(i)];
  face(r,parts,[p[2],p[2],p[0],p[0],p[1],p[1],p[0],p[2]][i]);
  if(i===5)face(r,parts,p[3]+'48');
 }
 for(const i of [0,8])line(r,...pt(i,low,taper).slice(0,2),...pt(i).slice(0,2),edge,2.5,low,high);
 face(r,ring(1),p[1],edge);
 face(r,ring(.91,high+1),open?'#243436':p[0],p[3]);
 if(open)face(r,ring(.76,high+1),'#152127',p[2]);
 else face(r,ring(.67,high+1),p[1]);
}
// Sill of a structural steel window. A soft drop shade is cast down the wall.
function sill(k,u,v,w,p=slab){
 k.W(u-w*.5-3,v-6,w+10,5,'#0e19196d');
 k.W(u-w*.5-4,v-2,w+8,6,p[2]);
 k.W(u-w*.5-3,v+1,w+6,3,p[3]);
}
function footDoor(k,u,w,h,color,windows=2){
 const base=10,{W,F}=k;
 F.panel(u-w/2,-h,w,h-base,color,'#a6ac96','#1a2b2c',3);
 W(u-w*.5+4,base+3,w-8,7,'#23363688');
 if(windows)windowRow(k,u,h-28,w-9,21,windows,'#26434b');
 W(u-1,base,3,h-base,edge);
 W(u+4,base+12,5,12,light);
 W(u-w*.5-3,base-4,w+6,4,edge);
}
function weatherFace(k){
 const {W,w,h,q,id,o}=k;
 if(!q||looseFooting(o))return;
 for(let j=0;j<Math.ceil(w/14);j++){
  const u=(w-34)*(noise(j,id)-.5);
  const size=3+noise(j*3,id+15)*10;
  W(u,4,size,3+noise(id,j)*6,'#1d20202a');
  if(j%4===1)W(u,10,2,8+noise(id,j+8)*10,'#271e1429');
  if(j%5===0)W(u,h*.26,6,2,'#dac79d38');
 }
}
function vent(k,u,v,w,d,col=slate){
 const {R,L}=k;
 R(u+6,v+8,w+6,d+7,'#17282b67');
 R(u,v,w,d,col,edge);
 const step=k.q>0?11:18;
 for(let z=v-d/2+8;z<v+d/2-4;z+=step){
  L(u-w/2+5,z,u+w/2-5,z,sh,6);L(u-w/2+5,z-3,u+w/2-5,z-3,'#ccd2b897');
 }
 L(u-w/2,v-d/2,u+w/2,v-d/2,light,3);
}
function pipe(k,path,width=10,palette=['#3a4948','#8b8f80','#c7cabc']){
 const {L,R}=k;
 for(let j=1;j<path.length;j++){
  const [a,b]=path[j-1],[u,v]=path[j];
  L(a+4,b+6,u+4,v+6,'#1a27295e',width+4);
  L(a,b,u,v,palette[0],width+3); L(a,b,u,v,palette[1],width-2);
  L(a-1,b-2,u-1,v-2,palette[2]);
  for(const f of [.17,.84]){
   const x=a+(u-a)*f,z=b+(v-b)*f;
   R(x,z,a===u?width+6:6,b===v?width+5:6,palette[0],edge);
   R(x-1,z-2,a===u?width+4:3,b===v?width+4:3,palette[2]);
  }
 }
}
function shutter(k,u,v,w,h,p=slate){
 const {F}=k;
 F.panel(u-w/2,-v-h,w,h,p,'#a79f87','#263134',4);
 for(let i=10;i<h-3;i+=k.q?8:14){
  F.rect(u-w/2+5,-v-h+i,w-10,2,'#223638ac');
  if(k.q>0)F.rect(u-w/2+5,-v-h+i+2,w-10,1,'#ceb98754');
 }
 F.rect(u-10,-v-12,20,6,edge);F.rect(u-7,-v-11,14,2,light);
}
function windowRow(k,u,v,w,h,num,col='#344d52',warm=false){
 const {F,id,q}=k;
 F.rect(u-w/2,-v-h,w,h,edge);
 const d=(w-5)/num;
 for(let i=0;i<num;i++){
  const a=u-w/2+5+d*i,c=warm&&noise(id,i)>.6?'#c49d63':col;
  F.rect(a,-v-h+4,d-5,h-8,c);
  F.rect(a,-v-h+4,d-5,4,'#0817195c');
  if(q)F.poly([[a,-v-5],[a+d*.46,-v-h+7],[a+d*.73,-v-h+7],[a+d*.26,-v-5]],'#e4e2c825');
 }
 F.rect(u-w/2-4,-v,w+8,4,'#9c9f8b');F.rect(u-w/2,-v+4,w,3,sh);
}
function booth(k){
 const {x,z,w,h,d,b,l,a,t,r,F,W,R,name,n,q}=k;
 const sold=n%2===0;
 const tile=['#52726f','#7f9d91','#34494c','#bdd0b7'];
 const enamel=['#315b60','#669090','#2e464b','#bbd3c1'];
 footing(k);
 deck(k,x,z-3,w-10,d-10,10,h-23,tile,25);
 // Curved wrap-around glazing follows the chamfered ends of the kiosk.
 for(const sign of [-1,1]){
  const u=x+sign*(w/2-31),v=x+sign*(w/2-6);
  face(r,[[u,b-7,30],[v,b-32,30],[v,b-32,h-30],[u,b-7,h-30]],'#25484e',edge);
  line(r,u,b-7,v,b-32,'#8cafa4',4,h-36);
  line(r,u,b-7,v,b-32,'#c0af80',4,29);
  W(sign*(w*.5-26)-3,16,6,h-36,edge);
  W(sign*(w*.5-26)-2,18,3,h-40,'#93b7aa');
 }
 deck(k,x,z,w,d,72,81,enamel,16);
 spanRoof(k,x,z,w-10,d-7,h-19,25,enamel,'arch',8);
 if(sold){
  windowRow(k,0,34,w-57,41,3,'#2a4c54',true);
  for(const j of [-1,0,1]){
   const u=j*(w-62)/3;
   W(u-12,34,24,6,edge);W(u-7,38,14,2,'#ebcd91');
  }
  W(-w/2+26,13,w-52,18,'#48645e');
  for(let j=34;j<w-30;j+=21)W(-w/2+j,14,2,17,'#799989');
  sill(k,0,32,w-45,['','','#604b39','#d4aa71']);
 }else{
  footDoor(k,-w*.14,w*.42,72,'#395655');
  shutter(k,w*.216,14,w*.21,57,'#8a9481');
  W(w*.22-10,31,19,15,'#243738');W(w*.22-7,40,13,4,'#d2bb7a');
 }
 const width=Math.min(125,w*.66);
 F.panel(-width*.5,-h+4,width,25,'#20494d','#b2cdb5','#152e35',3);
 name(0,h-17,sold?'售票  /  01':'出站  ↗',14,'#ffdb92');
 // Clock and mast are bolted onto the roof crown.
 const u=x+(sold?1:-1)*w*.31,v=t+d*.34;
 if(q){
  const P=pixels(r,u,v,h+22);
  P.rect(-3,6,7,23,edge);P.rect(-2,7,3,19,'#b2bca9');
  P.poly([[-17,-6],[-7,-16],[7,-16],[17,-6],[17,7],[7,17],[-7,17],[-17,7]],'#e2ddbd',edge);
  for(let i=0;i<12;i++){const f=Math.sin(i*Math.PI/6),g=Math.cos(i*Math.PI/6);P.wire(f*11,g*11,f*14,g*14,sh,2);}
  P.wire(0,0,-6,-4,edge,3);P.wire(0,0,2,-10,edge,2);P.rect(-2,-2,4,4,rust);
 }
}
function stairs(k){
 const {w,d,x,z,h,l,a,t,b,r,q,W,F,id,name,n}=k;
 const stone=['#606960','#8b9180','#46534c','#c3bfa4'];
 footing(k);
 deck(k,x,z,w-8,d-8,10,h*.48,stone,17);
 const dir=n%2===0?1:-1;
 const start=x-dir*(w*.5-13),end=x+dir*(w*.5-13);
 const count=Math.round((w-26)/29),step=(end-start)/count;
 const from=h*.44,to=h+5;
 // A flight of steps between a pair of sloped concrete parapets.
 for(const v of [t+9,b-9]){
  face(r,[[start,v,11],[end,v,11],[end,v,to],[start,v,from]],stone[0],edge);
  line(r,start,v,end,v,stone[3],5,from,to);
 }
 for(let i=0;i<count;i++){
  const u=start+step*i,y=from+i*(to-from)/count;
  roof(r,u+step*.5,z,Math.abs(step)+1,d-25,y,noise(i,id)>.58?'#898c79':'#96977f',sh);
  line(r,u,t+14,u,b-14,edge,5,y);
  line(r,u+3*dir,t+14,u+3*dir,b-14,'#d0c7a1',3,y);
  if(q)for(const sign of [-1,1])roof(r,u+step*.34,z+sign*(d/2-26),5,16,y+1,'#d6ba73');
 }
 face(r,[[start,b,11],[end,b,11],[end,b,to],[start,b,from]],'#626c64',edge);
 const at=f=>start+(end-start)*f,height=f=>from+(to-from)*f;
 for(let j=0;j<7;j++){
  const f=(.22+j)/7;
  line(r,at(f),b,at(f),b,'#394644',3,12,height(f)-3);
  if(j%2===1)line(r,at(f)+4,b,at(f)+4,b,'#99a18b',2,13,height(f)-5);
 }
 for(const v of [t+12,b-8]){
  for(let j=0;j<6;j++){
   const f=j/5;
   line(r,at(f),v,at(f),v,edge,7,height(f),height(f)+24);
   line(r,at(f)-1,v,at(f)-1,v,'#ceb989',2,height(f)+2,height(f)+23);
  }
  line(r,start,v,end,v,edge,9,from+24,to+24);
  line(r,start,v+1,end,v+1,'#c9b18b',3,from+25,to+25);
 }
 line(r,start,b,end,b,'#313f3e',8,from,to);
 line(r,start,b,end,b,stone[3],3,from+2,to+2);
 const u=w*.23*dir;F.panel(u-47,-62,94,32,'#294144');name(u,46,dir>0?'B2  ↗':'↖  B1',18,'#ecc88b');
 for(const sign of [-1,1]){
  const v=dir===sign?to:from;
  W(sign*(w/2-13)-7,11,14,v-10,'#46534c');W(sign*(w/2-13)-5,12,5,v-12,'#848e79');
 }
}
function embankment(k){
 const {x,z,w,d,b,h,r,t,l,a,W,n,q}=k;
 const p=['#5a6961','#819389','#364745','#b7b9a1'];
 footing(k);
 if(d>240){
  // Broad abutments have a raised lookout on one side, not acres of flat roof.
  deck(k,x,z,w-6,d-6,10,h*.47,p,29);
  const step=(d-20)/5;
  for(let j=0;j<5;j++){
   const v=t+13+step*(j+.5);
   deck(k,x,v,w-42,step-2,h*.47,h*.48+j*4,p,5);
  }
  for(const side of [-1,1]){
   const u=x+side*(w/2-22);
   deck(k,u,z,42,d-10,10,h,p,10);
   for(let j=0;j<4;j++)deck(k,u,t+36+j*(d-72)/3,34,31,h,h+14,slab,4);
  }
  const v=t+d*.32;
  drum(k,x,v,w*.24,d*.16,h*.6,h+3,p,1.05,true);
  drum(k,x,v,w*.141,d*.095,h,h+14,slab);
  for(let j=0;j<10;j++){
   const ang=j*Math.PI*.2;
   line(r,x+Math.cos(ang)*w*.12,v+Math.sin(ang)*d*.08,x+Math.cos(ang)*w*.235,v+Math.sin(ang)*d*.15,edge,5,h+10,h+7);
  }
 }else{
  deck(k,x,z-5,w-15,d-14,10,h-12,p,18);
  for(let u=l+24;u<a-18;u+=76)deck(k,u,b-29,27,57,10,h,p,5);
  for(let j=0;j<4;j++){
   const u=l+14+(j+.5)*(w-28)/4;
   const span=(w-28)/4;
   deck(k,u,z-4,span-3,d-19,h-13,h,p,5);
   for(let i of [-1,1])for(let v of [t+21,b-29])roof(r,u+i*(span*.5-11),v,6,7,h+1,sh);
   for(let i=0;i<4;i++)line(r,u-span*.29,z-23+i*10,u+span*.29,z-23+i*10,'#1d2c305c',3,h+1);
   if(j===1||j===2){
    const start=u-(span-9)*.5;
    for(let i=0;i<span-11;i+=20){
     const a=start+i;
     face(r,[[a,b-28,h+2],[a+9,b-28,h+2],[a+16,b-17,h+2],[a+7,b-17,h+2]],'#d6b265');
    }
   }
  }
 }
}
function cargo(k){
 const {x,z,w,d,h,q,l,t,b,a,r,F,W,R,n,id,name,o}=k;
 const stack=o.kind==='cargoStack';
 const bays=stack?Math.max(2,Math.round(w/110)):Math.max(1,Math.round(w/252));
 const stride=(w-4)/bays;
 footing(k,slab,8);
 const rows=d>=252?2:1,depth=(d-4)/rows;
 for(let j=0;j<rows;j++)for(let i=0;i<bays;i++){
  const index=i+j*7,seed=id+index*129,U=l+2+stride*(i+.5),b0=t+2+(j+1)*depth;
  const off=stack?Math.round(noise(seed,42)*18):noise(seed,17)*5;
  const width=stride-3,z0=b0-(depth+off)*.5,front=b0-off;
  const level=stack?h*(.69+.21*noise(seed,128)):h-17*noise(seed,17);
  const p=palettes[(n*5+Math.floor(noise(seed,66)*4)+index)%6];
  const A=pixels(r,U,front),q0=width*.5;
  const slat=(a,v,size,ht,col)=>A.rect(a,-v-ht,size,ht,col);
  deck(k,U,z0,width,depth-off-4,8,level,p,6);
  if(stack){
   const pal=width>120?4:3;
   for(let k=0;k<pal;k++)slat(-q0+5,10+k*(level-15)/pal,width-10,(level-17)/pal,p[k%2?0:1]);
   for(const s of [-1,1]){
    slat(s*width*.32-3,8,7,level-8,'#342f2a');slat(s*width*.32-2,9,3,level-8,'#ded0a2');
    roof(r,U+s*width*.32,z0,7,depth-off-6,level+1,'#4b4436');
    roof(r,U+s*width*.32,z0,3,depth-off-6,level+2,'#d8c39a');
   }
   slat(-12,level*.47,24,13,'#dcc8a2');slat(-8,level*.47+5,12,2,'#543b2e');
   const top=noise(seed,50)>.33,offset=depth*.15*(noise(seed,39)-.5);
   if(top){
    const v=z0+offset,ss=Math.min(width*.78,depth*.71);
    deck(k,U,v,ss,ss*.88,level,level+22,palettes[(n+i+3)%6],4);
    for(const s of [-1,1]){
     line(r,U-ss*.41,v+s*ss*.35,U+ss*.41,v-s*ss*.35,'#c8b483',6,level+23);
     roof(r,U+s*ss*.33,v,5,ss*.83,level+24,'#2d3235');
    }
   }else if(width>=80)drum(k,U,z0,25,26,level,level+24,palettes[1]);
   continue;
  }
  for(let u=U-q0+13;u<U+q0-6;u+=14){
   line(r,u,z0-(depth-off)*.5+6,u,front-8,'#1a25285e',5,level+1);
   line(r,u+3,z0-(depth-off)*.5+6,u+3,front-8,p[3]+'bb',2,level+1);
  }
  const locked=i===(n+j)%bays;
  for(let u=-q0+11;u<q0-8;u+=14){
   slat(u,17,6,level-26,'#12262b66');slat(u+5,16,2,level-24,p[3]+'c9');
  }
  if(locked){
   slat(-2,9,4,level-10,edge);
   for(let s of [-1,1])for(let f of [.12,.39]){
    const u=s*width*f;slat(u-5,14,10,level-22,edge);slat(u-3,15,5,level-23,'#aaa78d');
    for(let yy of [23,level-17]){slat(u-7,yy,14,6,sh);slat(u-6,yy+3,12,2,p[3]);}
    slat(u-4,38,16,3,'#dbcd99');
   }
  }
  const u=-q0+width*.24;
  slat(u-20,level-41,41,26,'#ebddbb');slat(u-18,level-22,31,3,sh);
  r.labels.push([U+u,front,level-31,String((n+1)*10+i+1),edge,13]);
  for(const side of [-1,1])for(const v of [10,level-12]){
   slat(side*(q0-10)-6,v,12,10,p[2]);slat(side*(q0-10)-3,v+3,6,4,edge);
  }
  if(q)for(let j=0;j<9;j++)slat((width-17)*(noise(seed,j)-.5),11,4,3+noise(j,seed)*15,'#7e483aa6');
  roof(r,U,z0,76,32,level+2,p[2]+'da');
  r.labels.push([U,z0,level+4,'C '+String((n+1)*10+i+1),p[3],18]);
 }
 if(stack&&w>500){F.panel(-79,-h+22,158,28,'#374744');name(0,h-36,'A  /  01   中转库',15,'#e2d5b1');}
}
function rack(k){
 const {x,z,w,d,h,q,l,t,b,a,r,F,W,n,id,name}=k;
 const count=Math.max(3,Math.round(d/86)),step=(d-12)/count;
 const p=['#435453','#586961','#273739','#a0aca1'];
 footing(k);
 deck(k,x,z,w-5,d-7,9,h-26,p,8);
 for(let i=0;i<count;i++){
  const v=t+6+step*(i+.5),style=Math.floor(noise(id,i)*4);
  const columns=style===2?2:3,width=(w-26)/columns;
  roof(r,x,v,w-16,step-6,h-25,'#1c2a29',edge);
  for(let j=0;j<columns;j++){
   const u=x+width*(j-(columns-1)/2),level=h-15+noise(i*33+j,id)*32;
   const col=palettes[(n+i+j+3)%6],length=(step-14)*(.72+noise(id+55,i-j)*.27);
   if(style===2)drum(k,u,v,width*.41,Math.min(width*.42,step*.36),h-26,level,col);
   else{
    deck(k,u,v,width-3,length,h-26,level,col,3);
    roof(r,u-width*.17,v,5,length-1,level+1,'#cfb882');
    if(q)roof(r,u+width*.17,v+6,width*.3,10,level+1,'#ead5ab');
    if(style===0)roof(r,u,v-5,width-3,6,level+2,'#bba882');
   }
  }
  for(let side of [-1,1])deck(k,x+side*(w*.5-7),v,10,step-4,h-27,h+4,p,2);
  roof(r,x,v+step/2-3,w-4,6,h+4,'#c08d52',edge);
 }
 W(-w/2+5,12,w-10,h-11,'#23312f');
 for(let j=0;j<2;j++){
  const y=17+j*42,cells=j===0?4:3,size=(w-28)/cells;
  for(let i=0;i<cells;i++){
   const u=-w/2+15+i*size,col=palettes[(i+n*2+j)%6];
   W(u,y+2,size-2,30,col[0]);W(u,y+25,size-3,5,col[3]);W(u+size*.52,y+4,5,25,col[2]);W(u+4,y+14,9,7,'#cfbd92');
  }
  W(-w/2+8,y-3,w-16,6,'#bb793f');W(-w/2+6,y,w-12,2,'#edc077');
 }
 for(const s of [-1,1]){W(s*(w/2-9)-4,9,9,h-6,'#789287');W(s*(w/2-9)-4,8,4,h-6,sh);}
 F.panel(-30,-h+1,60,24,'#273a37');name(0,h-13,'ABC'[n%3]+' 0'+(1+Math.floor(n/3)),14);
}
function tunnel(k){
 const {x,z,w,d,h,l,a,t,b,r,n,F,L,W,R,id,name}=k;
 const p=['#465a58','#597067','#243639','#799282'];
 const bays=Math.max(3,Math.round(w/137)),bay=(w-38)/bays;
 footing(k);
 deck(k,x,z-6,w-10,d-15,10,h-6,p,16);
 for(let i=0;i<bays;i++){
  const u=(i+.5-bays*.5)*bay,hw=bay*.5-10;
  const arch=(s,color)=>{
   const points=[[u-hw+s,-12],[u-hw+s,-54],[u-hw+16+s,-76+s],[u-hw+31,-87+s],
    [u+hw-31,-87+s],[u+hw-16-s,-76+s],[u+hw-s,-54],[u+hw-s,-12]];
   F.poly(points,color,edge);
  };
  arch(0,'#819081');arch(7,'#2b4041');
  if((i+n)%3===0)shutter(k,u,14,hw*1.34,49,'#4e6262');
  else{
   windowRow(k,u,30,hw*1.31,29,3,'#1d3031');
   W(u-hw*.6,18,hw*1.2,5,'#627771');
  }
  W(u-18,68,36,5,'#c7c285');W(u-12,69,24,3,'#fff2b8');
  if(i===0||i===bays-1){
   const v=l+18+i*(w-36)/(bays-1);
   deck(k,v,z,26,d,11,h+9,p,7);
  }
 }
 for(const [i,col] of [['#4a342e','#8b584b','#ca8970'],['#1c3540','#48777e','#86b5b6'],['#2b332b','#8e8d78','#cbc9a6']].entries()){
  const v=t+17+i*(d-44)/3;
  pipe(k,[[l+23,v],[x-57,v],[x-57,v+11],[a-23,v+11]],i===1?15:11,col);
 }
 for(let j=1;j<bays;j++){
  const u=l+19+j*bay;
  R(u,z,15,d-6,'#43534f',edge);R(u-2,z,5,d-9,'#8b9a8a');
  W(u-x-8,12,16,h-12,'#213236');W(u-x-4,13,7,h-14,'#73837c');
 }
 const pos=(Math.floor(bays/2)+.5-bays*.5)*bay;
 F.panel(pos-39,-h+9,78,27,'#203c42');name(pos,h-23,n%2?'T 02':'T 01',16,'#e8d597');
 cable(r,l+20,b+1,x-w*.18,b+1,h-8,h-24,19,'#1a2626',3);
 const u=(bays*.5-1.5)*bay;
 if(bays>3){
  F.panel(u-25,-63,50,46,'#435151');
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,b=a+Math.PI/4;
   F.wire(u+Math.cos(a)*15,-40+Math.sin(a)*15,u+Math.cos(b)*15,-40+Math.sin(b)*15,'#c57d55',4);
   if(j%2===0)F.wire(u,-40,u+Math.cos(a)*13,-40+Math.sin(a)*13,rust,3);
  }
  k.ring(u,40,8,light);
 }
}
function machines(k){
 const {x,z,w,d,h,l,a,t,b,F,W,R,r,n,id,name,ring}=k;
 const casing=['#405b55','#798e7f','#273d3c','#b1c3a2'];
 const engine=k.o.kind==='engineBlock';
 footing(k);
 deck(k,x,z,w-6,d-9,10,54,casing,16);
 if(engine){
  deck(k,x,z-5,w-14,d-20,54,h-8,casing,21);
  const size=Math.min(w*.192,d*.235,43);
  for(const s of [-1,1]){
   const u=x+s*w*.225,v=z-24;
   drum(k,u,v,size,size,h-8,h+1,wall,1.12,true);
   rotor(k,u,v,size*.76,h+2);
  }
  pipe(k,[[l+15,z+5],[l+15,b-27],[a-15,b-27],[a-15,z+5]],10);
  for(let i=0;i<3;i++)R(x+(i-1)*w*.17,b-25,10,17,'#9d7647',edge);
  const count=Math.floor((w*.54-14)/13);
  F.panel(-w*.5+12,-h+21,w*.54,h-33,slate);
  for(let i=0;i<count;i++){
   const u=-w*.5+19+(w*.54-14)*i/count;
   W(u,21,8,h-51,edge);W(u+5,23,2,h-56,'#879894');
  }
 }else{
  // A motor, flywheel guard and narrower service cabinet on a shared skid.
  deck(k,x+w*.28,z,w*.37,d-22,52,h-10,casing,12);
  deck(k,x-w*.17,z-7,w*.54,d-18,49,h*.78,casing,10);
  spanRoof(k,x-w*.17,z-8,w*.54,d-14,h*.74,h*.55,casing,'arch',6);
  const u=-w*.17;
  F.panel(u-w*.24,-h*.86,w*.48,h*.66,'#384e4b');
  const count=Math.floor((w*.45-12)/14);
  for(let i=0;i<count;i++){
   const xx=u-w*.21+9+14*i;
   W(xx-4,28,8,40,'#172929');W(xx-1,29,3,32,'#b78b52');W(xx-4,31+noise(id,i)*27,9,5,'#e1cd8d');
  }
  pipe(k,[[x+w*.31,t+22],[x+w*.31,z],[x+w*.19,z],[x+w*.19,b-32]],12,['#534332','#aa714c','#dfa779']);
  drum(k,x+w*.27,t+43,21,22,h-9,h+28,palettes[2]);
 }
 const u=w*.288,width=Math.min(64,w*.287);
 F.panel(u-width*.5,-h+17,width,h-31,'#334949');
 W(u-width*.38,h-39,width*.76,15,'#142728');W(u-width*.28,h-35,width*.39,6,'#d2b974');
 for(let i=0;i<3;i++)ring(u+width*(i-1)*.24,30,8,['#6bada1','#b9b583','#d27a54'][i]);
}
function rotor(k,x,z,radius,h){
 for(let j=0;j<8;j++){
  const a=j*Math.PI/4;
  const at=(ang,w)=>[x+Math.cos(ang)*radius*w,z+Math.sin(ang)*radius*w,h];
  face(k.r,[at(a,.16),at(a+.17,.95),at(a+.55,.89),at(a+.68,.56)],'#687e77','#233736');
 }
 roof(k.r,x,z,radius*.32,radius*.32,h+1,'#bebda1',edge);
}
function market(k){
 const {x,z,w,d,h,l,a,t,b,r,F,W,L,R,id,n,q,name}=k;
 const big=k.o.kind==='marketBlock',col=['#a55441','#397967','#ae7946','#68668b','#894e38','#417c7a'][n%6];
 const names=['米 行','茶 铺','修 理','布 行','果 蔬','杂 货'];
 const clay=['#835e43','#b08358','#634936','#d9b589'];
 const tile=['#77493c','#aa6650','#6f453b','#e6b48a'];
 footing(k,clay,9);
 const back=big?b-d*.29:t+6;
 if(big){
  // A tile-roofed street shop, with a raised ridge and a lower side wing.
  const step=w*.29,left=l+5,right=a-step,center=(left+right)/2,depth=back-t;
  deck(k,x,z-5,w-12,d-14,9,h-35,clay,17);
  deck(k,center,t+depth*.5+6,right-left-6,depth-4,h-36,h+4,clay,6);
  const shed=spanRoof(k,center,t+depth*.5+4,right-left,depth-6,h,h*.36,tile,'gable',Math.ceil(w/39));
  for(const u of [left+9,center,right-9]){
   line(r,u,t+4,u,back,'#452f29',10,shed(u)+4);
   line(r,u,t+4,u,back,'#daa078',4,shed(u)+6);
  }
  // Break up the long roof slopes into overlapping courses of clay tiles.
  if(q)for(let j=1;j<9;j++){
   const v=t+depth*(j/9);
   line(r,left,v,center,v,'#442f2980',2,h,h+h*.36);
   line(r,center,v,right,v,'#39291f83',2,h+h*.36,h);
  }
  deck(k,a-step*.5-3,t+depth*.54,step-12,depth*.86,h-36,h-7,clay,7);
  vent(k,a-step*.48,t+depth*.38,step*.59,depth*.35,'#695947');
  const porch=back+3;
  line(r,right+12,t+35,right+12,porch,'#593e2c',9,h-2);
  line(r,right+11,t+35,right+11,porch,'#c2a375',3,h+1);
  for(let j=0;j<3;j++){
   const u=left+29+(right-left-58)*j*.5;
   const P=pixels(r,u,back,h+4);
   P.rect(-1,-3,3,36,'#382824');
   P.poly([[-8,12],[8,12],[12,19],[10,29],[6,34],[-6,34],[-11,27],[-11,19]],'#bc5435',edge);
   P.rect(-4,15,6,14,'#f2b55f');P.rect(-2,34,4,7,'#f7c873');
  }
  windowRow(k,0,27,w*.34,46,4,'#624b33',true);
  for(const s of [-1,1]){
   if(s<0)shutter(k,s*w*.33,12,w*.205,62,'#756958');
   else footDoor(k,w*.33,w*.19,76,'#563a2d');
   W(s*w*.208-6,9,12,69,'#4e372e');W(s*w*.208-4,12,4,65,'#ba8860');
  }
  sill(k,0,26,w*.35,clay);
 }else{
  deck(k,x,z,w-7,d-9,8,36,clay,7);
  for(const s of [-1,1])for(const v of [t+14,b-10])deck(k,x+s*(w/2-13),v,11,12,30,h+1,clay,2);
  W(-w*.42,27,w*.84,26,'#332a24');
  const bins=Math.max(3,Math.floor((w-24)/31)),size=(w-22)/bins;
  for(let j=0;j<bins;j++){
   const u=-w*.5+11+j*size;
   W(u,12,size-2,19,'#9c6c46');W(u,16,size-2,3,'#6c452f');W(u,27,size-2,4,'#c99b62');
   for(let i=0;i<3;i++){
    const v=u+2+i*(size-4)/3,y=30+noise(id,j+i)*5;
    W(v,y,(size-7)/3,9,['#a84f35','#c9953e','#719048'][(j+n)%3]);
    W(v+1,y+6,4,3,'#f4cf80');
   }
  }
 }
 const count=Math.ceil((w-8)/(big?25:21)),sw=(w-8)/count,drop=big?h-29:h-19;
 const canopy=(i,u,v)=>[l+4+(i+u)*sw,back+(b-back)*v,h+(big?1:9)-(big?30:28)*v-7*Math.sin(v*Math.PI)-2*Math.sin((i+u)*.75)];
 for(let j=0;j<count;j++){
  const u=l+4+sw*j-x,paint=j%2===0?col:'#d6b88b';
  for(let f=0;f<3;f++){
   const pts=[canopy(j,0,f/3),canopy(j,1,f/3),canopy(j,1,(f+1)/3),canopy(j,0,(f+1)/3)];
   face(r,pts,paint);face(r,pts,['#1e142538','#3b231918','#fff6cb14'][f]);
   line(r,...pts[0].slice(0,2),...pts[3].slice(0,2),'#36272082',1.6,pts[0][2],pts[3][2]);
  }
  const v=-drop+2*Math.sin(j*.75),right=-drop+2*Math.sin((j+1)*.75);
  F.poly([[u,v],[u+sw,right],[u+sw,right+9],[u+sw*.78,right+14],[u+sw*.2,v+14],[u,v+9]],paint,'#322427');
  W(u+2,-v-5,sw-3,3,'#ffdda864');
 }
 const left=canopy(0,0,0),end=canopy(count-1,1,0);
 line(r,left[0],back,end[0],back,'#291e1e',5,left[2],end[2]);
 for(const side of [0,count])for(let i=0;i<3;i++){
  const p=canopy(side,0,i/3),e=canopy(side,0,(i+1)/3);
  line(r,p[0],p[1],e[0],e[1],'#422f28',3,p[2],e[2]);
 }
 const sign=big?h+17:h+25,width=big?112:92;
 F.panel(-width/2,-sign,width,32,col,'#edd2a2','#432e26',4);
 name(0,sign-16,names[n%6],18,'#fcdfae');
 for(const side of [-1,1]){
  const u=side*(w/2-14);
  W(u-4,10,8,drop-21,'#402c25');W(u-2,12,3,drop-25,'#cd9361');
  W(u-8,drop-36,16,18,'#b45933');W(u-4,drop-35,7,16,'#ffcf69');
 }
}
function filter(k){
 const {x,z,w,d,h,l,t,b,a,r,F,W,n,id,name}=k;
 const steel=['#3e5652','#6a887d','#2b3d40','#b0c5ab'];
 footing(k);
 deck(k,x,z,w-12,d-13,9,h*.58,steel,20);
 const count=w>=580?4:3,gap=(w-32)/count;
 const radius=Math.min(64,gap*.43,d*.26);
 for(let j=0;j<count;j++){
  const u=x+(j-(count-1)/2)*gap;
  drum(k,u,z,radius,radius,h*.57,h-9,steel,1.15);
  drum(k,u,z,radius+4,radius+4,h-10,h+4,wall,1,true);
  rotor(k,u,z,radius*.79,h+5);
  for(const s of [-1,1])line(r,u-radius*.42,z+s*radius*.7,u+radius*.42,z+s*radius*.7,'#9db1a5aa',2,h+5);
  const panel=gap*.79;
  deck(k,u,b-34,panel+14,67,9,h*.68,steel,8);
  shutter(k,u-x,14,panel,h*.68-20,'#596d64');
  W(u-x-panel*.38,17,12,5,'#c7b678');
 }
 for(const s of [-1,1]){
  const v=z+s*(d/2-35),hh=h*.68+9;
  line(r,l+18,v,a-18,v,'#253b39',16,hh);
  line(r,l+18,v,a-18,v,'#759187',11,hh);
  line(r,l+18,v,a-18,v,'#c3c9b5',3,hh+3);
  for(let j=0;j<=count;j++)roof(r,l+19+j*(w-38)/count,v,7,20,hh+3,'#394d45',edge);
 }
 F.panel(-63,-h+9,126,25,'#18373a');
 name(0,h-21,'FILTER  /  '+String(n+1).padStart(2,'0'),14,'#c6dabb');
}

function rubbleBank(k,clinker=false){
 const {r,x,z,t,l,w,d,id,h,q,base=4}=k;
 const ore=k.o.kind==='rollingStock',stone=k.o.kind==='quarryRockPile';
 const colors=clinker?['#523e37','#463937','#78574a','#363031','#694a41','#5a4743']:stone?['#8d6d51','#977756','#a18a6e','#756044','#826751']:['#78614f','#6d6356','#93816b','#654b43','#675c52','#54473f'];
 const rim=clinker?'#be7950':stone?'#dec59a':'#c3ac8e',shade=clinker?'#2e2221':'#463a31';
 const n=Math.max(10,Math.ceil(w*d/(ore?685:1850))),pieces=[];
 const rnd=(i,j)=>noise(id+47*j,197*i+j*83+11);
 // Random lengths, skew and tilt avoid a grid, even when two adjacent ore
 // bins share the same dimensions. Depth-sort a dense bed and smaller chips.
 for(let i=0;i<n*2;i++){
  const chip=i>=n;
  const scale=(ore?.61:1)*(.57+.87*rnd(i,1))*(chip?.44:1);
  const wide=scale*(18+25*rnd(i,2)),deep=scale*(12+19*rnd(i,3));
  const u=l+wide*.72+(w-wide*1.44)*rnd(i,4),v=t+deep*.8+(d-deep*1.6)*rnd(i,5);
  const slope=Math.max(.12,1-((u-x)/w)**2*1.77-((v-z)/d)**2*1.84);
  const depth=base+(chip?.7:.49)*h*slope;
  const top=depth+(chip?.24:.45)*rnd(i,6)*h*slope+scale*6;
  pieces.push({u,v,wide,deep,top,scale,i,chip});
 }
 pieces.sort((a,b)=>a.v-b.v);
 for(const {u,v,wide,deep,top,scale,i,chip}of pieces){
  const count=4+Math.floor(rnd(i,11)*4),rot=rnd(i,12)*2;
  const lean=(rnd(i,13)-.5)*.7,fall=(rnd(i,9)-.5)*.61;
  const A=[],B=[];
  let front=-Infinity,frontIndex=0;
  for(let j=0;j<count;j++){
   const a=rot+j*2*Math.PI/count,rx=Math.cos(a),rz=Math.sin(a);
   const stretch=.74+rnd(i,j+21)*.4;
   const px=u+wide*(rx*stretch+rz*lean*.52),pz=v+deep*(rz*stretch+rx*.22);
   const y=Math.max(base+3,top-wide*(.11+rx*lean*.4+rz*fall*.65+.17*rnd(i,31+j)));
   A.push([px,pz,y]);B.push([px+wide*(rx*.13+lean),pz+deep*.18,base]);
   if(pz>front){front=pz;frontIndex=j;}
  }
  face(r,B,shade);
  const color=colors[Math.floor(rnd(i,41)*colors.length)];
  for(let j=0;j<count;j++){
   const m=(j+1)%count;
   if(A[m][0]>A[j][0])continue;
   face(r,[A[j],A[m],B[m],B[j]],j===frontIndex?color:shade,'#29231e8c');
   if(j===frontIndex)face(r,[A[j],A[m],B[m],B[j]],'#120e1846');
  }
  face(r,A,color,'#29201d9e');
  const pt=j=>A[(j+frontIndex)%count],glint=pt(2);
  face(r,[pt(0),pt(1),glint],i%2?'#ffe3b432':'#13101533');
  line(r,glint[0],glint[1],pt(1)[0],pt(1)[1],rim,chip?1.6:2.4,glint[2],pt(1)[2]);
  if(q&&!chip&&i%3===0)line(r,pt(0)[0],pt(0)[1],u,v,'#332925b3',2,pt(0)[2],top-2);
 }
}
function spill(k,clinker=false){
 const {r,x,b,w,id}=k;
 const colors=clinker?['#71493e','#874d37','#64453c','#59372b']:['#9a7957','#8d6d55','#74604f','#af8a5b'];
 const n=Math.floor(w*.13);
 for(let j=0;j<n;j++){
  const u=x+(noise(id,7*j)-.5)*(w-2),size=4+noise(j,id+43)**2*18;
  const v=b-11+noise(id,j*33)*22;
  const high=size*(.45+noise(j*77,id)*.75);
  const p=[u-size,v-3,1],a=[u-size*.45,v-6,high],c=[u+size,v,2];
  face(r,[p,a,[u+size*.43,v-5,high*.76],c,[u+size*.18,v+5,1]],colors[j%4],'#29241d8a');
  face(r,[p,a,[u-size*.1,v,high*.19]],'#eebb815a');
  line(r,u-size*.39,v-6,u+size*.36,v-5,clinker?'#bc805c':'#d6b884',1.8,high,high*.76);
 }
}
function ruin(k){
 const {x,z,w,d,h,l,a,t,b,r,F,W,q,id,n,o}=k;
 const loose=o.kind==='rubble'||o.kind==='slagRampart',broken=o.kind==='brokenWall';
 const brick=['#71584a','#97806b','#493e38','#bda184'];
 if(loose){
  const clinker=o.kind==='slagRampart';
  deck(k,x,z,w-9,d-5,0,7,clinker?['#3d3432','#4b3831','#423630','#816453']:brick,23,false);
  rubbleBank(k,clinker);spill(k,clinker);return;
 }
 deck(k,x,z,w-3,d-2,0,13,brick,16);
 const count=Math.max(4,Math.round(w/(broken?55:80))),step=(w-8)/count;
 const gap=Math.floor(count*(noise(id,37)*.44+.28));
 // Surviving wall returns and partial floors leave a readable roofless plan.
 for(let j=0;j<count;j++){
  const u=l+4+step*j,crack=Math.min(1,Math.abs(gap-j)*.63);
  const rise=h*(.18+.77*crack)+noise(id,j)*24;
  const v=t+14+(j%2)*4;
  deck(k,u+step*.5,v,step+1,23,13,rise,brick,2);
  const P=pixels(r,u,v+12,0);
  const notch=rise*.22;
  P.poly([[0,-rise+2],[step*.07,-rise-6],[step*.35,-rise-3],[step*.38,-rise+notch],[step*.53,-rise+notch],[step*.77,-rise-3],[step,-rise+1],[step,-rise+notch+7],[0,-rise+notch+12]],'#9f917b');
  if(rise>67&&!broken)P.panel(step*.23,-rise+26,step*.52,33,'#292627','#4a3931','#b09473',4);
  if(q&&j%3!==0)for(let i=0;i<2;i++){
   const xx=step*(.25+i*.13);
   P.wire(xx,-rise+11,xx-5,-rise-12,'#392f2d',3);
   P.wire(xx-5,-rise-12,xx-13,-rise-17,'#7a4434',3);
  }
 }
 for(const side of [-1,1]){
  const u=x+side*(w*.5-12);
  for(let j=0;j<4;j++){
   const v=t+15+d*(j+.5)*.21;
   deck(k,u,v,22,d*.224,11,Math.max(20,h*(.93-j*.17+noise(id+j,side)*.24)),brick,3);
  }
 }
 rubbleBank({...k,w:w-33,d:d-25,l:l+17,t:t+12,h:h*.54});
 if(!broken){
  for(let i=0;i<3;i++){
   const u=x+w*(noise(id,i+22)-.5)*.55,v=z+d*(noise(i+5,id)-.5)*.4;
   const span=Math.min(115,w*.24)*(.5+noise(id,i)*.6),s=i===0?-1:1;
   const y=45+noise(id+7,i)*21;
   line(r,u-span*.5,v-17*s,u+span*.5,v+18*s,edge,10,y,28);
   line(r,u-span*.5,v-17*s,u+span*.5,v+18*s,'#896044',5,y+2,30);
  }
 }
 W(-w*.5+5,1,w-10,14,'#544439');
 for(let j=0;j<count;j++){
  const u=-w*.5+4+step*j,high=Math.abs(j-(count-1-gap))>1;
  const ht=broken?h*.66:h*(high?.9:.4);
  const left=ht*(.67+.42*noise(id,49+j)),right=ht*(.68+.49*noise(id,j*45));
  const z1=left+5,z2=right-7;
  F.poly([[u,-7],[u,-z1],[u+step*.28,-z1],[u+step*.38,-left+6],[u+step*.6,-right+5],[u+step*.64,-z2-6],[u+step,-right],[u+step,-6]],j%2?'#735d4f':'#70594b','#483b33');
  F.wire(u,-z1,u+step*.28,-z1,'#c0a584',4);
  F.wire(u+step*.65,-z2-5,u+step,-right,'#ab9275',3);
  for(let v=16;v<Math.min(left,right)-7;v+=12){
   W(u,v,step,2,'#433932bd');
   for(let i=(v%24===16?9:21);i<step;i+=29)W(u+i,v-10,2,10,'#46372ead');
  }
  if(high&&!broken&&Math.min(left,right)>54){
   const offset=u+step*.46;
   W(offset-step*.24,17,step*.48,35,edge);
   W(offset-step*.24+5,20,step*.42-5,23,'#211f1d');
   F.wire(offset-step*.18,-17,offset+step*.15,-40,'#684e3e',6);
   sill(k,offset,18,step*.54,brick);
  }
  if(j%2===1){
   F.wire(u+step*.67,-right+4,u+step*.52,-right+14,'#3c312b',3);
   F.wire(u+step*.52,-right+14,u+step*.58,-right+21,'#392e2a',2);
  }
 }
}
function quarry(k){
 const {w,d,h,x,z,l,t,b,a,r,q,id,W,F,R}=k;
 const base=['#72604f','#a88b6c','#584837','#ccad80'];
 if(k.o.kind==='quarryStockyard')return mill(k,true);
 const wide=k.o.kind==='quarryRockPile';
 deck(k,x,z,w,d,0,21,base,16);
 const cols=Math.max(3,Math.round(w/74)),width=(w-6)/cols;
 for(let i=0;i<cols;i++){
  const joggle=n=>n&&n!==cols?(noise(n+29,id)-.5)*width*.46:0;
  const u=l+4+i*width+joggle(i),v=l+4+(i+1)*width+joggle(i+1),cw=v-u;
  const p=t+noise(id,i)*d*.13,top=h*(.63+.37*noise(i,id)),sz=noise(i+6,id)*21;
  const f=wide?d*(.21+noise(id,i+9)*.19):d*.16;
  const ridge=noise(i+18,id),gap=noise(id,i+27);
  face(r,[[u,b,18],[u,p,top-12],[v,p,top],[v,b,24]],'#81654b');
  face(r,[[u,p+4,top-4],[u+cw*(.2+ridge*.53),p-4,top+2],[v,p+gap*19,top-6],[v-3,p+f,top-16],[u+cw*(.13+.54*gap),p+f-4,top-7-9*ridge],[u,p+f-9,top-12]],['#ad916f','#bc9b72','#a48969','#c2a781'][Math.floor(noise(i+91,id)*4)],'#4f4033');
  line(r,u+3,p+4,u+cw*(.2+ridge*.53),p-4,'#dec195',4,top-6,top);
  if(q>0)for(let j=0;j<4;j++){
   const ax=u+cw*(.12+noise(i*64+j,id)*.55),az=p+f*(.2+.58*noise(id,i*31+j));
   line(r,ax,az,ax+cw*(.06+.19*noise(j+39,id+i)),az+2,j%2?'#72533599':'#e1bd8eb3',3,top-10,top-10);
  }
  const sections=wide?2+Math.floor(noise(i,id-39)*3):3;
  if(wide){
   const seam=u+cw*(.21+ridge*.49),split=p+f*.65;
   face(r,[[u+3,p+6,top-7],[seam,p+9,top-4],[u+cw*.43,split,top-10],[u+5,p+f-13,top-12]],'#f1cc8f45');
   if(gap>.35){
    line(r,seam,p+6,u+cw*.43,split,'#574330',3,top-6,top-11);
    line(r,u+cw*.43,split,u+cw*(.34+gap*.28),p+f-2,'#725338',3,top-11,top-14);
   }
  }
  for(let j=0;j<sections;j++){
   const from=j/sections,to=(j+1)/sections,zz=p+f+(b-p-f)*from,end=p+f+(b-p-f)*to;
   const a=(top-16)*(1-from)+13*from,hh=(top-16)*(1-to)+13*to;
   const col=['#8b7058','#93775d','#806b55','#735c47','#957b5d'][Math.floor(noise(i+j*55,id)*5)];
   face(r,[[u,zz,a],[v,zz,a-5],[v-2,end,hh+3],[u+sz,end+8,hh],[u,end,hh+3]],col);
   face(r,[[u,zz,a],[u+sz,zz+9,a-8],[u+sz+7,end,hh+6],[u,end,hh+3]],'#4c3e365e');
   line(r,u,zz,v,zz,'#41382faa',3,a,a-5);
   line(r,u+6,zz+4,v-8,zz+4,'#f3d7a077',2,a-4,a-8);
   if(wide){
    const cut=unit=>u+unit*cw;
    const g=noise(i*41+j,id+24);
    face(r,[[cut(.26),zz+1,a-3],[cut(.46+g*.2),zz+2,a-3],[cut(.86),end-5,hh+6],[cut(.4),end-15,hh+8]],g>.5?'#362c232c':'#ffe2a722');
    if(g>.55)line(r,cut(.65),zz+6,cut(.43+g*.26),end,'#49392bb9',2,a-5,hh+3);
   }
   if(!wide||i%4===0)line(r,u+cw*.61,zz+6,u+cw*.61,end,'#4d413987',4,a-5,hh+2);
   if(q>0){
    const cut=zz+(end-zz)*.36,ht=a*.64+hh*.36;
    line(r,u+cw*.12,cut,u+cw*(.44+.44*gap),cut-1,'#b8976e90',3,ht-3,ht-5);
    line(r,u+cw*(.2+.26*ridge),cut+7,v-3,cut+6,'#493b3280',2,ht-7,ht-11);
   }
  }
 }
 spill(k);
}
function frontPanel(k,front){
 const F=pixels(k.r,k.x,front);
 return {...k,F,W:(u,v,w,d,col)=>F.rect(u,-v-d,w,d,col)};
}
function mill(k,ore=false){
 const {r,x,z,t,w,d,h,l,b,a,F,W,q,n,name}=k;
 const steel=ore?['#846a50','#ab8f6b','#5f5144','#d8b98c']:['#7b5040','#a3634c','#503838','#df9673'];
 const roofPaint=ore?['#967750','#b6a178','#776043','#efd39c']:['#725c50','#9a7865','#654d49','#e7ac80'];
 const bays=ore?2:3,step=(w-12)/bays,front=b-6;
 footing(k);
 for(let i=0;i<bays;i++){
  const u=l+6+(i+.5)*step,high=i===(ore?0:1);
  const rise=high?48:ore?37:32,eave=h-(high?4:23);
  const frontEdge=high?front:front-(ore?16:6);
  const depth=d-(high?13:37),v=frontEdge-depth*.5;
  deck(k,u,v,step-1,depth,9,eave,steel,6,false);
  // High central crane hall and lower side bays. Narrow bands of north
  // light interrupt the slates at the same pitch as each section of roof.
  const height=spanRoof(k,u,v,step-2,depth+4,eave,rise,roofPaint,ore&&high?'arch':'gable',Math.round(step/22));
  for(let side of [-1,1]){
   const ridge=u+side*step*.19,edgeX=u+side*step*.36;
   for(const section of [-1,1]){
    const from=v+depth*(section<0?-.38:.05),to=from+depth*.24;
    const x0=height(ridge)+1,x1=height(edgeX)+1;
    face(r,[[ridge,from,x0],[edgeX,from,x1],[edgeX,to,x1],[ridge,to,x0]],side===1?'#334145':'#556d70',edge);
    line(r,ridge,from,ridge,to,'#c3cac1',3,x0);
    for(let j=0;j<3;j++)line(r,ridge,from+(to-from)*j/3,edgeX,from+(to-from)*j/3,sh,3,x0,x1);
   }
  }
  const local=frontPanel(k,frontEdge);
  if(high){
   shutter(local,u-x,11,step*.68,eave-24,'#514f48');
   local.W(u-x-step*.36,14,step*.72,6,'#322723');
   for(let j=0;j<6;j++)local.W(u-x-step*.31+step*j*.11,15,step*.054,4,'#c7a565');
  }else{
   windowRow(local,u-x,23,step*.72,eave-37,5,ore?'#424948':'#473f37',!ore);
   sill(local,u-x,21,step*.75,steel);
  }
  windowRow(local,u-x,eave-3,step*.39,20,3,'#334347',!ore);
  for(const side of [-1,1]){
   local.W(u-x+side*(step*.5-9)-5,9,11,eave-10,steel[2]);
   local.W(u-x+side*(step*.5-9)-3,9,3,eave-13,steel[3]);
  }
 }
 const u=ore?-w*.25:0;
 F.panel(u-42,-h+3,84,18,'#453e35','#dbaa70','#302b28',2);
 name(u,h-12,(ore?'Q  /  ':'铸  ')+String(n+1).padStart(2,'0'),12,'#efcf8f');
}
function furnace(k){
 const {r,x,z,w,d,h,b,t,l,a,W,F,q}=k;
 const brick=['#764434','#94513a','#4d302b','#d38a63'],iron=['#50443e','#846655','#352c2a','#b3906e'];
 footing(k);
 deck(k,x,z,w-13,d-12,10,h*.46,brick,19);
 const high=h*.46;
 for(const s of [-1,1]){
  const u=x+w*.29*s,v=z-20;
  drum(k,u,v,61,70,high-4,h-14,brick,1.12);
  drum(k,u,v,67,74,h-18,h-8,iron);
  drum(k,u,v,43,50,h-10,h+48,brick,1.53);
  drum(k,u,v,48,55,h+43,h+53,iron,1,true);
  for(let j=-2;j<=2;j++){
   const ang=Math.PI*.5+j*.53;
   line(r,u+Math.cos(ang)*64,v+Math.sin(ang)*73,u+Math.cos(ang)*43,v+Math.sin(ang)*49,'#432f2b',6,h-8,h+43);
   line(r,u+Math.cos(ang)*64-1,v+Math.sin(ang)*73,u+Math.cos(ang)*43-1,v+Math.sin(ang)*49,'#ca7b54',2,h-8,h+43);
  }
  line(r,u,v+7,x,v+7,'#321e20',22,h+14,h+14);
  line(r,u,v+7,x,v+7,'#aa664c',15,h+16,h+16);
  line(r,u,v+7,x,v+7,'#ce9368',3,h+21,h+21);
 }
 deck(k,x,z,111,d*.6,high,h,iron,12);
 for(let i=-1;i<=1;i++){
  const u=i*w*.275;
  deck(k,x+u,b-34,114,63,9,73,brick,11);
  F.poly([[u-43,-11],[u-43,-46],[u-29,-66],[u+28,-66],[u+43,-46],[u+43,-11]],'#423031',edge);
  W(u-32,11,64,31,'#6d2f20');W(u-30,13,60,17,'#bb4526');
  for(let j=0;j<7;j++){
   const left=u-29+j*8.7;
   W(left,14,6,13+noise(k.id+i,j)*12,'#fc8a3d');W(left+1,15,4,10,'#ffd063');
   W(left-2,12,2,36,'#281d2097');
  }
  W(u-36,46,72,6,'#161b20');W(u-22,54,44,4,'#bb7147');
  fasteners(k,u,47,59);
 }
 pipe(k,[[l+20,b-38],[a-20,b-38]],17,['#362c29','#8e5440','#c57b54']);
 for(const s of [-1,1]){
  const u=x+s*(w/2-32);
  deck(k,u,z,33,d-10,9,h+4,iron,6);
  for(let j=0;j<10;j++)roof(r,u,t+22+j*(d-44)/9,24,8,h+6,j%2?'#ab8057':'#3b332f');
 }
}
function cooler(k){
 const {x,z,w,d,h,r,l,t,b,a,W,F}=k;
 const teal=['#375658','#668280','#263d40','#adbb9f'];
 footing(k);
 deck(k,x,z,w-10,d-10,10,h*.52,teal,14);
 for(let i=-1;i<=1;i++){
  const u=x+i*w*.312,level=h-(i===0?0:10);
  drum(k,u,z,46,50,h*.49,level-15,teal,1.24);
  drum(k,u,z,54,57,level-16,level+4,teal,.84,true);
  rotor(k,u,z,41,level+5);
  F.panel(u-x-46,-43,92,31,'#2c4544','#779589',edge);
  for(let j=-3;j<=3;j++)W(u-x+11*j,16,5,23,'#647672');
 }
 {
  const v=b-15;
  line(r,l+14,v,a-14,v,edge,14,h-31);
  line(r,l+14,v,a-14,v,'#738e83',9,h-30);
  line(r,l+14,v,a-14,v,'#acbaa4',2,h-26);
 }
}
function lockhouse(k){
 const {r,x,z,w,d,h,l,t,b,a,W,F,name}=k;
 const sea=['#4e6865','#839587','#354d4d','#b9c6a8'],cream=['#a79979','#c0b698','#706952','#f1e2b3'];
 const u=-w*.13,m=x+u,span=w*.58,top=h+11;
 footing(k);
 // Machinery shed, projecting control cabin and maintenance gallery.
 deck(k,x,z,w-12,d-15,10,h-24,sea,18);
 deck(k,m,z-10,span-29,d-47,h-25,h,cream,22);
 deck(k,m,z-9,span+5,d-36,h-10,h+1,sea,25);
 deck(k,m,z-8,span-4,d-43,h,top+25,sea,24,false);
 const faceZ=b-29.5;
 for(let side of [-1,1]){
  const u0=m+side*(span*.5-26),u1=u0+side*24;
  face(r,[[u0,faceZ,h+3],[u1,faceZ-24,h+3],[u1,faceZ-24,top+22],[u0,faceZ,top+22]],side>0?'#263d41':'#739798',edge);
  line(r,u0,faceZ,u1,faceZ-24,cream[3],3,h+6);
 }
 const cabin=frontPanel(k,faceZ);
 windowRow(cabin,u,h+3,span-52,top+20-h,Math.floor(span/34),'#4d757c');
 deck(k,m,z-9,span+6,d-34,top+24,top+32,sea,25);
 deck(k,m,z-10,span-8,d-47,top+32,top+38,cream,24);
 const skylight=span*.54;
 roof(r,m,z-12,skylight,d*.33,top+40,'#486669',edge);
 for(let j=-2;j<=2;j++)line(r,m+j*skylight*.22,z-12-d*.16,m+j*skylight*.22,z-12+d*.16,cream[3],3,top+42);
 const house=x+w*.305;
 deck(k,house,z+8,w*.29,d-34,10,h-6,cream,9);
 for(let i=-1;i<=1;i++){
  const v=z+8+d*.2*i;
  roof(r,house,v,w*.2,20,h-4,sea[2],edge);
  for(let j=-1;j<=1;j++)line(r,house-w*.09,v+j*6,house+w*.09,v+j*6,sea[1],2,h-3);
 }
 footDoor(k,house-x,w*.15,h-13,'#365359',2);
 shutter(k,u,11,span*.49,h-34,'#4c5a52');
 for(let i of [-1,1])windowRow(k,u+i*span*.37,22,span*.16,h-56,2);
 for(let i=0;i<=6;i++){
  const v=i*(w-28)/6-w/2+14;
  W(v,h-19,4,19,edge);W(v+1,h-18,1,18,'#d7b568');
 }
 W(13-w/2,h-3,w-26,3,'#e8b55c');
 W(13-w/2,h-13,w-26,3,'#745537');
 F.panel(u-40,-h+1,80,21,'#365155','#e5d7a5','#253b3c');
 name(u,h-10,(z<1700?'N':'S')+'   '+(x<3600?'01':'02'),14,'#fff2b7');
 // Red and white water gauge, with a small side ladder on the stepped annex.
 W(-w*.5+19,6,15,h-7,edge);
 for(let i=0;i<8;i++)W(-w*.5+21,8+(h-12)*i/8,11,(h-11)/8,i%2?'#eabe87':'#a54c33');
 for(const v of [a-16,a-31])line(r,v,b-8,v,b-8,edge,5,12,h+5);
 for(let i=0;i<8;i++)line(r,a-30,b-8,a-17,b-8,'#c59b68',3,15+i*(h-13)/7);
}
function rail(k){
 const {r,x,z,w,d,h,b,t,l,a,F,W,q,id}=k;
 const p=['#864e39','#9b6046','#56382e','#d59c65'];
 for(let s of [-1,1]){
  for(let j=-1;j<=1;j+=2){
   const u=(w*.33+j*20)*s;
   for(const [size,c]of [[15,edge],[11,'#615c51'],[7,'#323134'],[4,'#ada184']]){
    const pts=[];
    for(let i=0;i<10;i++)pts.push([u+size*Math.cos(i*.62832),-17+size*Math.sin(i*.62832)]);
    F.poly(pts,c);
   }
  }
  W(s*w*.33-36,18,72,7,'#131b1e');W(s*w*.33-30,20,60,3,'#79644f');
  W(s*(w*.5-11)-13,27,26,9,edge);
 }
 deck(k,x,z,w-29,d-17,23,37,['#383c39','#61533f','#272422','#ac865d'],5);
 // Tapered hoppers, recessed lips and uneven loads of ore between dividers.
 const count=3,span=(w-36)/count;
 for(let i=0;i<count;i++){
  const u=l+18+(i+.5)*span,off=u-x,w2=span*.5-2;
  F.poly([[off-w2, -h],[off+w2,-h],[off+w2-17,-32],[off-w2+17,-32]],p[0],edge);
  for(let m=-1;m<=1;m++){
   const u0=off+m*(w2-9);
   F.wire(u0,-h+4,u0-m*13,-33,p[2],8);
   F.wire(u0-1,-h+6,u0-m*13-1,-34,p[3],2);
  }
  roof(r,u,z,span,d-6,h,p[1],edge);
  roof(r,u,z,span-15,d-26,h+1,'#2f2927',edge);
  rubbleBank({...k,l:u-w2+6,t:t+15,x:u,w:span-18,d:d-29,h:29,id:id+5*i,base:h-9},true);
  for(const s of [-1,1])line(r,u+w2*s,t+8,u+w2*s,b-4,p[3],4,h+9);
 }
 W(-w/2+16,h-7,w-32,10,p[2]);W(-w/2+17,h+1,w-34,4,p[3]);
 W(-w/2+25,26,w-50,5,p[3]);
 F.panel(-45,-62,90,25,'#48382e','#a68161',edge);
 k.name(0,49,'R  '+String(k.n+1).padStart(3,'0'),15,'#edd6a3');
}
function damage(k,level){
 if(!level)return;
 const {x,z,w,d,h,r,id,F,W,R,L}=k;
 // Anchor the first fault to the struck sector. Subsequent stages expose
 // the interior, a broken sill, rebar and alternating spalled edges.
 if(k.o.fracture){
  const u=Math.round(k.o.fracture.u*w),v=Math.round(k.o.fracture.h*h),s=level*3+4;
  const fissure=(side,dir)=>{
   let a=u,b=-v;
   for(let i=0;i<3+level;i++){
    const xx=Math.min(w*.48,Math.max(-w*.48,a+(i%2?5:10)*side));
    const yy=Math.max(-h+5,Math.min(-3,b+dir*(5+Math.floor(noise(i+13,id)*10))));
    F.wire(a+1,b+2,xx+1,yy+2,'#c7b08a98',3);F.wire(a,b,xx,yy,'#202222',3);
    if(i===2)F.wire(a,b,a-4*side,b+dir*7,edge,2);
    a=xx;b=yy;
   }
  };
  fissure(-1,1);fissure(1,-1);
  if(level>=2){
   const base=Math.max(3,v-s);
   W(u-2*s,base,s*4,Math.min(2*s,h-base),'#211f1b');
   W(u-2*s+4,base+4,s*4-7,s,'#111b20');
   W(u-2*s-2,base,s*2,4,'#9c8b76');W(u+s,base+2,s,4,'#796953');
   F.wire(u-3,-base-2,u-7,-base-s-5,'#69635b',3);
   F.wire(u+9,-base-6,u+14,-base-2*s,'#5a4c44',3);
   W(u-2*s+5,base+s,6,3,'#8aafb1');
  }
 }
 const count=Math.max(1,Math.floor(w/138))*level;
 for(let i=0;i<count;i++){
  const u=w*.82*(noise(i,id)-.5),v=24+noise(id,i)*(h-39),xx=x+u;
  const sz=8+level*5+noise(i,17)*7;
  const p=[[u-sz,-v+3],[u-sz*.5,-v-10],[u-4,-v-14],[u+sz*.7,-v-4],[u+sz*.55,-v+3],[u+4,-v+11],[u-2,-v+10]];
  F.poly(p,'#211f1ec5','#645446');
  W(u-6,v-7,12,11,'#161b1a');
  F.wire(u+3,-v,u-6,-v-17,'#241f1a',3);
  F.wire(u-6,-v-16,u-12,-Math.min(h-4,v+23),edge,3);
  if(level>1){
   const zz=z+d*.45*(noise(id,i)-.5);
   R(xx,zz,sz*2.3,sz*1.65,'#29272572');
   L(xx-22,zz-10,xx+5,zz+15,'#342e29',4);
   L(xx+5,zz+15,xx+6,zz+26,'#342e29',4);
  }
 }
 if(level===3){
  F.rect(-w/2+3,-h+5,w-6,h-9,'#251f1b52');
  for(let j=0;j<4;j++){
   const u=x+(noise(id,j)-.5)*w*.6,v=z+(noise(j,id)-.5)*d*.42;
   R(u,v,38,27,'#171f1e',sh);
   R(u-11,v+3,28,7,'#3f342b');
   L(u+16,v-11,u+8,v+11,'#46382e',5);
  }
 }
}
const painters={ticketBooth:booth,retainingWall:stairs,shelf:rack,cargoStack:cargo,container:cargo,tunnelWall:tunnel,machine:machines,engineBlock:machines,
 marketStall:market,marketBlock:market,quarantineFilter:filter,ruinedBuilding:ruin,brokenWall:ruin,rubble:ruin,quarryRockPile:quarry,quarryStoneWall:quarry,quarryStockyard:quarry,
 blastFurnace:furnace,castingShed:mill,coolingBank:cooler,canalLockhouse:lockhouse,rollingStock:rail,slagRampart:ruin};
function build(r,o,q,stage){
 const k=kit(r,o,q);
 const fn=painters[o.kind];
 if(o.kind==='retainingWall'&&r.game.map.key!=='stairs')embankment(k);
 else if(fn)fn(k);
 else drawTerrainObstacle(r,o);
 accents(k);
 r.ctx.save();r.ctx.globalCompositeOperation='source-atop';
 weatherFace(k);damage(k,stage);
 r.ctx.restore();
}

// This pass consumes only the already culled, already sight-tested render list.
// Never query hidden enemy locations to decide where an aperture appears.
export function prepareOcclusion(r,objects){
 if(!r.game?.scene||r.game.training||!r.graphics||typeof OffscreenCanvas==='undefined')return;
 const groups=r.cutaways??=new WeakMap(),time=r.clock,dt=Math.max(0,Math.min(.1,time-(r.cutawayTime??time)));
 r.cutawayTime=time;
 const contact=[];
 if(r.graphics.occlusion!==false)for(const e of objects){
  if(e.kind!==2&&e.kind!==5&&e.kind!==1)continue;
  const u=e.item;
  if(u.hp<=0||u.state==='death'||u.h>150||u.wreckVisualAge!=null)continue;
  const isArmor=e.kind!==2||u.kind==='tank',boss=u.monsterVariant==='overlord';
  const p=r.project(u.x,u.z,u.h||0),height=isArmor?144:boss?255:u.state==='wounded'?35:u.supportRole==='heavy'?89:80;
  contact.push({u,p,height,width:isArmor?149:boss?128:37,z:u.z});
 }
 for(const e of objects){
  const o=e.item;
  if(e.kind!==0||!o.terrainSolid||isPit(o)||!r.worldBoundsVisible(o.x,o.z,o.w/2+33,o.d/2+19,-28,(o.h||65)+76))continue;
  let group=groups.get(o);
  if(!group){group=new Map();groups.set(o,group);}
  for(const a of group.values())a.live=false;
  const top=o.z-o.d/2,near=o.z+o.d/2;
  const rear=r.project(o.x,top,(o.h||65)+55),left=r.project(o.x-o.w/2,near),right=r.project(o.x+o.w/2,near);
  if(r.graphics.occlusion!==false)for(const a of contact){
   if(a.z>=near)continue;
   const {u,p,width,height}=a;
   if(p.y<rear.y-6||p.y-height*p.scale>left.y)continue;
   const factor=Math.min(1,Math.max(0,(p.y-rear.y)/(left.y-rear.y)));
   const cx=rear.x*(1-factor)+(left.x+right.x)*.5*factor;
   if(Math.abs(p.x-cx)>o.w*.5*Math.max(left.scale,rear.scale)+width*p.scale)continue;
   const slot=group.get(u)??{alpha:0};
   slot.live=true;slot.x=u.x;slot.z=u.z;slot.h=u.h||0;slot.width=width;slot.height=height;
   slot.alpha=Math.min(1,slot.alpha+dt/.15);group.set(u,slot);
  }
  for(const [u,a] of group)if(!a.live){
   a.alpha-=dt/.3;if(a.alpha<=0||r.graphics.occlusion===false)group.delete(u);
  }
 }
}
// Keep a strong ink contour at the same pixel pitch as the unit sprites.
// Reuse the stencil across buildings, and only rebuild it on an art-cache miss.
const OUTLINE_INK='#10161b';
const INK_GRID=2;
let stencil;
function inkFacade(canvas,ctx,width,height){
 const w=Math.ceil(width/INK_GRID),h=Math.ceil(height/INK_GRID);
 if(!stencil||stencil.width<w||stencil.height<h){
  stencil=new OffscreenCanvas(Math.max(w,stencil?.width||0),Math.max(h,stencil?.height||0));
 }
 const m=stencil.getContext('2d');
 m.imageSmoothingEnabled=false;
 m.clearRect(0,0,w,h);
 m.drawImage(canvas,0,0,w,h);
 m.globalCompositeOperation='source-in';
 m.fillStyle=OUTLINE_INK;
 m.fillRect(0,0,w,h);
 m.globalCompositeOperation='source-over';
 ctx.save();
 ctx.globalCompositeOperation='destination-over';
 for(const [x,y] of [[-2,0],[2,0],[0,-2],[0,2],[-1,-1],[1,-1],[-1,1],[1,1]]){
  ctx.drawImage(stencil,0,0,w,h,x,y,width,height);
 }
 ctx.restore();
}
function facadeInk(color){
 if(!color)return 0;
 if(color===edge||color==='#162329'||color==='#111c23')return 4;
 if(color.length===9)return 2;
 return 3;
}
function cachedArchitecture(r,o,q,stage){
 const store=r.facades??=new WeakMap();
 let data=store.get(o);
 if(data&&data.q===q&&data.stage===stage)return data;
 const front=o.z+o.d/2,h=o.h||74;
 const cx=Math.ceil((o.w+64)*.55),cy=Math.ceil(.68*o.d+96);
 const width=2*cx,height=2*Math.ceil((cy+h*1.12+22)/2);
 const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d');
 if(!ctx)return;
 ctx.imageSmoothingEnabled=false;
 ctx.lineJoin='bevel';ctx.lineCap='butt';
 const view=Object.create(r),snap=r.perspective(front)*h;
 // Render at native pixel pitch once per material state, not once per pan/zoom.
 Object.assign(view,{width,height,ctx,pixelStep:1,scale:1,labels:[],camera:{x:o.x,z:front},shakeOffset:{x:0,y:0},
  poly(points,fill,stroke){
   r.poly.call(this,points,fill,stroke,facadeInk(stroke));
  },
  line(start,end,color,width){
   r.line.call(this,start,end,color,Math.max(width||0,facadeInk(color)*.88));
  },
  project(x,z,y=0){
   if(typeof x==='object'){y=x.h||0;z=x.z;x=x.x;}
   const scale=r.perspective(z);
   return {x:cx+(x-o.x)*scale,y:cy+(z-front)*.68+snap-y*scale,scale};
  }
 });
 build(view,o,q,stage);
 inkFacade(canvas,ctx,width,height);
 for(const label of view.labels)stamp(view,...label);
 data={canvas:canvas.transferToImageBitmap?.()??canvas,cx,cy,width,height,front,q,stage,h};store.set(o,data);
 return data;
}
function cutSurface(r,o,data,p,shear){
 const list=r.cutaways?.get(o);
 if(!list?.size)return data.canvas;
 const {width:w,height:h,cy,cx}=data;
 let slot=r.cutawaySurface;
 if(!slot||slot.width<w||slot.height<h){
  slot=r.cutawaySurface=new OffscreenCanvas(Math.max(w,slot?.width||0),Math.max(h,slot?.height||0));
 }
 const c=slot.getContext('2d');
 c.clearRect(0,0,w,h);c.drawImage(data.canvas,0,0);
 c.save();c.globalCompositeOperation='destination-out';
 c.beginPath();c.rect(0,0,w,cy+data.h*p.scale/r.scale-7);c.clip();
 // A small alpha mask is reused even when an entire platoon walks behind the same roof.
 const boxes=[];
 for(const a of list.values()){
  if(a.alpha<=0)continue;
  const q=r.project(a.x,a.z,a.h),s=q.scale/r.scale;
  const y=(q.y-p.y)/r.scale+cy-a.height*s*.52;
  const x=(q.x-p.x)/r.scale+cx-Math.min(0,y-cy)*shear;
  const rx=(a.width+12)*s,ry=(a.height*.56+15)*s;
  boxes.push({x,y,rx,ry,alpha:a.alpha});
 }
 // Paint a union of holes, so overlapping soldiers never erase the foundation.
 for(const [scale,opacity] of [[1.25,.12],[1.13,.21],[1,.42]]){
  for(let step=1;step<=4;step++){
   c.beginPath();let path=false;
   for(const {x,y,rx,ry,alpha} of boxes){
    if(Math.ceil(alpha*4)!==step)continue;
    c.moveTo(x+rx*scale,y);c.ellipse(x,y,rx*scale,ry*scale,0,0,Math.PI*2);path=true;
   }
   if(path){c.globalAlpha=opacity*step/4;c.fill();}
  }
 }
 c.restore();return slot;
}
export function drawArchitecture(r,o,fall=null){
 if(!r.game?.scene||r.game.training||typeof OffscreenCanvas==='undefined'||!r.ctx.transform||isPit(o))return drawTerrainObstacle(r,o);
 const q=r.graphics?.scene??2,wear=o.weathering||0,stage=wear>.72?3:wear>.38?2:wear>.1?1:0;
 const data=cachedArchitecture(r,o,q,stage);
 if(!data)return drawTerrainObstacle(r,o);
 const {front,h,cx,cy,width:w,height:ht}=data,p=r.project(o.x,front,h),s=r.scale;
 // Roof and vertical front use different transforms. This keeps both front corners
 // attached to the ground as the perspective camera crosses the building.
 const shear=(o.x-r.camera.x)*.24/(r.game.depth*.68-h*.24),c=r.ctx;
 const img=cutSurface(r,o,data,p,shear);
 function facade(ctx){
  ctx.translate(r.snap(p.x),r.snap(p.y));ctx.scale(s,s);
  if(fall)return fallingFacade(ctx,img,data,fall,r.game.time-fall.born,shear,h*p.scale/s);
  ctx.drawImage(img,0,cy,w,ht-cy,-cx,0,w,ht-cy);
  ctx.transform(1,0,shear,1,0,0);
  ctx.drawImage(img,0,0,w,cy,-cx,-cy,w,cy);
 }
 c.save();facade(c);c.restore();
 // Match even the partially transparent cutaway around a visible unit.
 maskBattleLights(r,facade);
 if(!fall&&r.cutaways?.get(o)?.size){
  line(r,o.x-o.w*.5,front,o.x+o.w*.5,front,'#162325e0',4);
  line(r,o.x-o.w*.5,front,o.x+o.w*.5,front,'#cbc099a1',2,4);
 }
 return {kind:o.kind,pit:false,height:h,footprint:[[o.x-o.w/2,o.z-o.d/2],[o.x+o.w/2,o.z-o.d/2],[o.x+o.w/2,front],[o.x-o.w/2,front]].map(([x,z])=>r.project(x,z))};
}


function accents(k){
 const {o,x,z,w,d,h,l,a,b,t,r,q,L,W,F,R,name,n,ring,id}=k;
 if(o.kind==='ruinedBuilding'&&n%3===0){
  const u=w*.33;F.wire(u,0,u-7,-87,edge,7);F.wire(u-2,0,u-9,-87,'#837869',2);
  F.panel(u-53,-88,91,29,'#3e5552');name(u-8,74,'旧街  →',14,'#c9c4a6');
 }else if(o.kind==='quarryStoneWall'){
  for(let u=-w/2+28;u<w/2-4;u+=31){
   W(u,18,4,29+noise(id,u)*41,'#58433494');ring(u,17,8,'#211e1c');
  }
 }
}

