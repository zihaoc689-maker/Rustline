// Shared, pixel-pitched cloud stamps. All variation is independent of the combat RNG.
import {distantDetail} from './battle-lighting.js';
import {noise} from './scene-plan.js';
import {clamp01} from './scene-draw.js';

const SIZE=72, VARIANTS=4;
const smooth=x=>x*x*(3-2*x);
const fade=x=>smooth(clamp01(x));
const palettes=[
 [[55,67,76],[107,124,132],[158,174,181],[204,216,216],[239,241,231]],
 [[62,49,43],[115,96,79],[163,140,113],[202,182,151],[240,222,190]]
];
let atlas;
function field(x,y,seed){
 const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
 const a=i+71*j;
 return (1-v)*((1-u)*noise(a,seed)+u*noise(a+1,seed))+
              v*((1-u)*noise(a+71,seed)+u*noise(a+72,seed))-.5;
}
// Surface of overlapping lobes lit from above. A distorted density falloff
// leaves a ragged translucent fringe instead of an opaque polygon edge.
function makeAtlas(){
 if(typeof OffscreenCanvas==='undefined')return null;
 const sheet=new OffscreenCanvas(SIZE*VARIANTS,SIZE*2),c=sheet.getContext('2d');
 if(!c?.createImageData)return null;
 const image=c.createImageData(sheet.width,sheet.height);
 if(!image?.data)return null;
 const rgba=image.data;
 for(let k=0;k<VARIANTS;k++){
  const seed=307+31*k;
  const lobes=[[0,0,.66]];
  for(let i=0;i<12;i++){
   const a=i*2.4+k,d=.31+.29*noise(i,seed);
   lobes.push([Math.cos(a)*d,Math.sin(a)*d,.79-d+.14*noise(seed,i)]);
  }
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
   const u=(x+.5)/SIZE*2-1,v=(y+.5)/SIZE*2-1;
   const f=field(x*.11,y*.11,seed),g=field(x*.24,y*.24,seed+1),h=field(x*.53,y*.53,seed+2);
   const a=u+.16*g+.06*h,b=v+.21*f+.09*h;
   let density=-2,normal=0;
   for(const [cx,cy,r] of lobes){
    const dx=a-cx,dy=b-cy,d=r-Math.sqrt(dx*dx+dy*dy);
    if(d>density){density=d;normal=-(.38*dx+.86*dy)/r;}
   }
   const edge=density+.16*f+.07*g+.036*h;
   const alpha=fade((edge+.105)*3.85)*(.77+.3*f+.15*g)*fade((1-Math.max(Math.abs(u),Math.abs(v)))*10);
   if(alpha<.01)continue;
   const value=clamp01(.48-.34*v+.20*normal+.27*f+.16*g+.09*h);
   const tone=Math.round(value*13)/13*4,lo=Math.min(3,Math.floor(tone)),t=tone-lo;
   for(let row=0;row<2;row++){
    const at=4*((y+row*SIZE)*sheet.width+k*SIZE+x),colors=palettes[row];
    for(let ch=0;ch<3;ch++)rgba[at+ch]=colors[lo][ch]*(1-t)+colors[lo+1][ch]*t;
    rgba[at+3]=Math.round(alpha*32)*255/32;
   }
  }
 }
 c.putImageData(image,0,0);
 return sheet.transferToImageBitmap?.()??sheet;
}

// Build outside the first explosion frame, alongside the other shared art.
export function prepareCloudArt(){
 if(typeof OffscreenCanvas!=='undefined')atlas??=makeAtlas();
}

export function billow(r,x,y,rx,ry,alpha,id,dust=false){
 const ctx=r.ctx;
 if(alpha<.0001||rx<.4||ry<.4)return;
 const image=atlas??=makeAtlas();
 ctx.globalAlpha=alpha;
 if(image&&ctx.drawImage){
  ctx.drawImage(image,(id&3)*SIZE,dust?SIZE:0,SIZE,SIZE,x-rx,y-ry,rx*2,ry*2);
 }else if(r.poly){
  const points=[];
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,d=.69+noise(i,id)*.25;
   points.push({x:x+rx*d*Math.cos(a),y:y+ry*d*Math.sin(a)});
  }
  r.poly(points,dust?'#b99f85':'#a7b9c1');
 }else if(ctx.ellipse){
  ctx.fillStyle=dust?'#b99f85':'#a7b9c1';
  ctx.beginPath();ctx.ellipse(x,y,rx*.83,ry*.83,0,0,Math.PI*2);ctx.fill();
 }
}

export function screenPhase(zone,now){
 const age=now-zone.startedAt;
 if(age<0||now>=zone.visualEndsAt)return null;
 const thinning=fade((now-zone.endsAt)/Math.max(.001,zone.visualEndsAt-zone.endsAt));
 return {age,thinning,opacity:fade((age+.095)/.52)*(1-thinning),spread:.28+.72*fade(age/.79)+thinning*.15};
}

// Back to front. Each plume expands locally and curls in a light crosswind.
// Keep the tactical footprint readable even with minimum smoke density.
export function drawSmokeScreen(r,zone){
 const phase=screenPhase(zone,r.game.time);
 if(!phase)return 0;
 const {x,z,radius:R}=zone;
 if(r.worldBoundsVisible&&!r.worldBoundsVisible(x,z,R*1.48,R*1.42,-.32*R,170+.46*R))return 0;
 const {age,thinning,opacity,spread}=phase;
 const c=r.ctx,alpha=c.globalAlpha*opacity;
 const far=r.massBattle&&distantDetail(r,r.project(x,z));
 const detail=far?0:Math.max(0,(r.graphics?.smoke??2)-(r.detailDrop||0));
 const clock=r.graphics?.motion===false?0:age;
 const seed=(Math.round(x)*37+Math.round(z)*59+Math.round(zone.startedAt*10))|0;
 c.save();
 c.imageSmoothingEnabled=false;
 if(!r.cinema&&r.game.time<zone.endsAt){
  c.globalAlpha=alpha*.33;
  r.groundRing(x,z,R,'#b5d0d4','#26394448');
 }
 let i=0;
 for(let band=0;band<6;band++){
  const count=3+Math.min(band,5-band);
  const row=(2*band-5)*.146;
  const span=Math.sqrt(1-row*row)*.99;
  for(let j=0;j<count;j++,i++){
   const u=noise(seed,i),v=noise(i,seed+83),w=noise(seed+397,i);
   const cycle=clock*(.83+.48*v)+u*6.28;
   const dx=((j+.5+(.36*w-.18))*2/count-1)*span;
   const dz=row+.17*(u-.5);
   const drift=.044*Math.sin(cycle)+.085*thinning;
   const lift=clamp01(age*1.48)*(22+v*62+11*Math.sin(cycle*1.49))+thinning*48;
   const p=r.project(x+R*(dx*spread+drift),z+R*(dz*spread+.038*Math.cos(cycle)),lift);
   const width=R*p.scale*(.36+.135*u)*(.54+.46*spread)*(1+.08*Math.sin(cycle*1.25));
   const height=width*(.53+.22*w);
   const shade=alpha*(.315+.068*v-.042*dz);
   if(detail>=1)billow(r,p.x+width*.12,p.y+height*.41,width*1.12,height*.79,alpha*.085,i+seed);
   billow(r,p.x,p.y,width,height,shade,i+seed+1);
   if(detail>=2){
    const t=clock*.31+w,life=t-Math.floor(t);
    const size=.29+life*.5;
    billow(r,p.x+width*(.58*life-.28),p.y-height*(.24+life*.79),
     width*size,height*size,alpha*.235*Math.sin(life*Math.PI),seed+i+2);
   }
  }
 }
 c.restore();
 return i;
}
