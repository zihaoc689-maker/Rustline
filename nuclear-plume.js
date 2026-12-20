// Shared pixel textures for the hot core, the rolling crown and the dust skirt.
// Every heat level uses the same silhouette, so cooling does not make it pop.
const S=88,V=6;
const saturate=x=>Math.min(1,Math.max(0,x));
const ease=x=>x*x*(3-2*x);
const smooth=x=>ease(saturate(x));
const palette=hex=>hex.split(' ').map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)));
const ramps=[
 palette('23242a 34323a 464143 554e4c 70635b 8c7e6e a4947e bcaf97 d8ceb7'),
 palette('282029 392a2b 553930 775040 99644a b88159 d6a373 e6bd8e f3dab4'),
 palette('2d2025 492528 6b3327 9b472a cc602d ec8336 f7a652 ffc975 ffe19a'),
 palette('511f24 802626 a63421 d04a1c ef681b f78a23 ffb638 ffda67 fff2b0'),
 palette('a33519 d44b14 f77217 ff9223 ffb535 ffd562 ffe890 fff4c6 fffff1'),
 palette('473d37 615347 7a6855 927c65 ac9478 c5ad8d d9c3a0 e5d1b1 f1dfbb'),
];
// A single small table of tileable value noise. Only used while baking the sheet.
function noiseTable(){
 let seed=693713;
 const a=new Float32Array(128*128);
 for(let i=0;i<a.length;i++){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  a[i]=(seed>>>0)/4294967296-.5;
 }
 return (x,y)=>{
  const ix=Math.floor(x),iy=Math.floor(y),u=ease(x-ix),v=ease(y-iy);
  const p=ix&127,q=(ix+1)&127,s=(iy&127)*128,t=((iy+1)&127)*128;
  return (a[p+s]*(1-u)+a[q+s]*u)*(1-v)+(a[p+t]*(1-u)+a[q+t]*u)*v;
 };
}
function put(data,i,colors,level,a){
 const value=Math.round(saturate(level)*18)/18*(colors.length-1);
 const k=Math.min(colors.length-2,Math.floor(value)),t=value-k;
 for(let j=0;j<3;j++)data[i+j]=colors[k][j]*(1-t)+colors[k+1][j]*t;
 data[i+3]=255*Math.round(saturate(a)*32)/32;
}
let sheet;
export function prepareNuclearArt(){
 if(sheet||typeof OffscreenCanvas==='undefined')return;
 const canvas=new OffscreenCanvas(S*V,S*ramps.length),ctx=canvas.getContext('2d');
 if(!ctx?.createImageData)return;
 const image=ctx.createImageData(canvas.width,canvas.height);
 if(!image?.data)return;
 const field=noiseTable();
 for(let k=0;k<V;k++){
  const lobes=[[0,0,.72,.13]];
  for(let j=0;j<14;j++){
   const a=j*2.4+k*.9,d=.32+.36*(.5+field(j*21,k*13));
   const rad=.82-d*.79+field(k*11,j*15)*.20;
   lobes.push([Math.cos(a)*d,Math.sin(a)*d,rad,.17+field(j*9,k)*.36]);
  }
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
   const u=(x+.5)*2/S-1,v=(y+.5)*2/S-1;
   const a=x*.075+k*12,b=y*.075-k*7;
   const f=field(a,b),g=field(a*2.1+f,b*2.1+f),h=field(a*4.5+g,b*4.5-f),j=field(a*9,b*9);
   const dx=u+.18*g+.09*h,dy=v+.22*f+.055*j;
   let edge=-2,light=0,below=0,depth=-2;
   for(let l=0;l<lobes.length;l++){
    const o=lobes[l],nx=(dx-o[0])/o[2],ny=(dy-o[1])/o[2];
    const d=1-nx*nx-ny*ny;
    edge=Math.max(edge,d*o[2]*.5);
    if(d<=0)continue;
    const z=Math.sqrt(d),p=z*o[2]+o[3];
    if(p>depth){
     depth=p;
     light=z*.52-.59*ny-.29*nx;
     below=z*.42+.63*ny-.12*nx;
    }
   }
   edge+=.116*f+.062*g+.035*h+.022*j;
   if(edge<-.12)continue;
   const opacity=smooth((edge+.095)/.18)*smooth((1-Math.max(Math.abs(u),Math.abs(v)))*9);
   const grain=.25*f+.21*g+.134*h+.062*j;
   const ash=.31+.37*light-.17*v+.14*depth+grain;
   const ember=.36+.38*below+.17*v+.1*depth+grain*1.46;
   for(let row=0;row<ramps.length;row++){
    const heat=row===5?0:Math.min(1,row*.43);
    const value=ash*(1-heat)+ember*heat;
    const density=row===5?.78+.4*f+.15*g:1;
    put(image.data,4*(x+k*S+(y+row*S)*canvas.width),ramps[row],value,opacity*density);
   }
  }
 }
 ctx.putImageData(image,0,0);
 sheet=canvas.transferToImageBitmap?.()??canvas;
 prepareScorch(field);
}

// heat 0..4 goes from cold ash to incandescent gas. 5 is windblown soil.
export function plume(r,x,y,w,h,heat,id,alpha){
 if(alpha<.0001||w<1||h<1)return;
 const c=r.ctx;
 if(!sheet)prepareNuclearArt();
 const a=Math.min(alpha,.999),row=Math.floor(heat),blend=heat-row;
 const left=x-w*.5,top=y-h*.5;
 if(sheet&&c.drawImage){
  const sx=((id%V)+V)%V*S;
  c.globalAlpha=a*(1-blend)/(1-a*blend);
  c.drawImage(sheet,sx,row*S,S,S,left,top,w,h);
  if(blend>.001){
   c.globalAlpha=a*blend;
   c.drawImage(sheet,sx,(row+1)*S,S,S,left,top,w,h);
  }
  return;
 }
 // Lightweight fallback for non-browser renderers.
 const pts=[];
 for(let i=0;i<12;i++){
  const angle=i*Math.PI/6,j=.40+.05*Math.cos(5*angle+id);
  pts.push({x:x+w*j*Math.cos(angle),y:y+h*j*Math.sin(angle)});
 }
 c.globalAlpha=a;
 r.poly(pts,'rgb('+ramps[row][4].join(',')+')');
}

// A single scorched-earth layer breaks up the straight facets of the
// existing projected crater. The displaced rim and rubble are drawn above it.
let scorch;
function prepareScorch(field){
 const w=384,h=208,c=new OffscreenCanvas(w,h),ctx=c.getContext('2d');
 const image=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x*2/w-1)*1.48,v=(y*2/h-1)*1.48;
  const angle=Math.atan2(v,u),dist=Math.hypot(u,v);
  const f=field(u*10,v*10),m=field(x*.17,y*.26),s=field(x*.7,y*.8);
  const ray=field(angle*24,dist*6+f),r=dist+.10*f+.06*m+.11*ray;
  const rim=smooth((r-.58)*4)*smooth((1.33-r)*4);
  const streak=smooth((r-.7)*3)*smooth((1.5-dist)*3);
  const chip=.43*m+.33*s+.355*ray+.29*f;
  const lit=chip+rim*.23+.12+streak*ray*.35;
  const opacity=(.52+.74*Math.abs(chip)-.19*rim)*smooth((1.46-dist)*3.4);
  put(image.data,4*(x+y*w),ramps[0],lit,opacity);
 }
 ctx.putImageData(image,0,0);
 scorch=c.transferToImageBitmap?.()??c;
}
export function drawScorch(r,center,radius){
 if(!scorch||!r.ctx.drawImage)return;
 const w=radius*center.scale*2.96,h=radius*(r.scale||center.scale)*2.96*.77*.68;
 r.ctx.drawImage(scorch,center.x-w*.5,center.y-h*.5,w,h);
}
