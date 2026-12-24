// The runner plants a foot, pushes off and reaches with both arms. Frames
// share one pixel grid with the projectile mask, including the raised boots.
const ink='#17151a',shadow='#292528',cloth='#4a3e3c',leather='#83634e',sand='#c79973';
const red='#aa3e2b',orange='#ef7542',strap='#572a27';
const frames=[],lastFrame=17;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{const a=Math.min(1,Math.max(0,t));return a*a*(3-2*a);};
const end=(p,a,d)=>[p[0]+Math.cos(a)*d,p[1]+Math.sin(a)*d];

function makeFrame(t){
 const rows=new Map();
 function dot(x,y,color){
  x=Math.round(x);y=Math.round(y);
  if(!rows.has(y))rows.set(y,new Map());
  rows.get(y).set(x,color);
 }
 function box(x,y,w,h,color){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,color);
 }
 function segment(a,b,color,w){
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*1.25)),r=(w-1)/2;
  for(let i=0;i<=n;i++){
   const x=mix(a[0],b[0],i/n),y=mix(a[1],b[1],i/n);
   for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++)if(j*j+k*k<=r*r+r*.55)dot(x+k,y+j,color);
  }
 }
 const extend=smooth(t/.62),land=smooth((t-.62)/.38),reach=smooth((t-.04)/.44);
 const pitch=.42+extend*.98+land*.39;
 const up=[Math.sin(pitch),-Math.cos(pitch)],side=[-up[1],up[0]];
 const pivotY=-22+8*extend+3*land;
 const local=(x,y)=>[side[0]*x+up[0]*y,pivotY+side[1]*x+up[1]*y];
 function limb(a,b,far){
  segment(a,b,ink,7);segment(a,b,far?shadow:cloth,5);
  segment([a[0],a[1]-1],[b[0],b[1]-1],far?cloth:leather,2);
 }
 function leg(far){
  const hip=local(far?2:-2,-7);
  const knee=end(hip,mix(far?.78:1.9,far?2.83:3.24,extend)+land*.22,8);
  const ankle=end(knee,mix(far?2.16:2.64,far?3.44:3.86,extend)+land*.31,8);
  limb(hip,knee,far);limb(knee,ankle,far);
  const toe=end(ankle,mix(.18,1.23,extend),5);
  segment(ankle,toe,ink,6);segment(ankle,toe,far?shadow:cloth,4);
  box(knee[0]-2,knee[1]-2,4,4,ink);box(knee[0]-1,knee[1]-1,3,2,far?cloth:leather);
  box(ankle[0]-1,ankle[1]-1,3,1,leather);
 }
 function arm(far){
  const shoulder=local(far?2:-2,6);
  const elbow=end(shoulder,mix(far?.78:2.14,far?-.27:.39,reach)+land*.32,10);
  const hand=end(elbow,mix(far?-1.05:.36,far?-.15:.12,reach)+land*.43,9);
  limb(shoulder,elbow,far);limb(elbow,hand,far);
  box(hand[0]-2,hand[1]-2,6,5,ink);box(hand[0]-1,hand[1]-1,4,3,far?cloth:'#725345');
  box(hand[0],hand[1]-1,3,1,far?leather:sand);
  if(!far){
   box(shoulder[0]-3,shoulder[1]-3,7,6,ink);box(shoulder[0]-2,shoulder[1]-2,5,4,red);
   for(let j=0;j<3;j++)box(shoulder[0]-1+j,shoulder[1]-1+j,2,1,'#ffddbd');
  }
 }
 leg(true);arm(true);leg(false);
 segment(local(0,-6),local(0,7),ink,15);
 segment(local(0,-6),local(0,7),red,13);
 segment(local(-5,-6),local(-5,7),orange,2);
 segment(local(5,-6),local(5,7),strap,3);
 segment(local(-4,8),local(3,0),ink,2);
 for(const x of [-5,0,5]){
  segment(local(x,-6),local(x,-2),ink,5);
  segment(local(x,-6),local(x,-2),strap,3);
  segment(local(x-1,-3),local(x+1,-3),orange,1);
 }
 // Visor stays pointed forward during the dive.
 const [hx,hy]=local(1,16);
 const head=['....#####.....','..##lbbrr##...','.#lbdddrrrr#..','#lbddddddrrr#.','#bdddsssssrr#.','#dddds#######.','#ds###vooovo##','#ss#bb######s#','#sssdssssss##.','.#sslbdddds#..','..#dsbbsss#...','...#######....'];
 const colors={'#':ink,l:'#efc69c',b:'#b08a70',r:'#c44830',d:'#454044',s:shadow,v:'#fff5a9',o:'#ffab28'};
 for(let y=0;y<head.length;y++)for(let x=0;x<head[y].length;x++){
  const col=colors[head[y][x]];
  if(col)dot(hx+x-6,hy+y-6+Math.round((x-6)*(.22*land-.11)),col);
 }
 arm(false);
 const top=Math.min(...rows.keys()),bottom=Math.max(...rows.keys())+1;
 const mask={top,bottom,left:Infinity,right:-Infinity,rows:[]},runs=[];
 for(let y=top;y<bottom;y++){
  const pixels=rows.get(y),spans=[];mask.rows.push(spans);
  if(!pixels)continue;
  const a=Math.min(...pixels.keys()),b=Math.max(...pixels.keys())+1;
  mask.left=Math.min(mask.left,a);mask.right=Math.max(mask.right,b);
  for(let x=a;x<b;){
   const color=pixels.get(x);
   if(!color){x++;continue;}
   if(!pixels.has(x-1))spans.push(x);
   const start=x;
   while(pixels.get(x)===color)x++;
   runs.push([start,y,x-start,color]);
   if(!pixels.has(x))spans.push(x);
  }
 }
 return {mask,runs};
}
export function runnerDiveFrame(progress){
 const index=Math.round(Math.min(1,Math.max(0,progress))*lastFrame);
 return frames[index]??=makeFrame(index/lastFrame);
}

export function drawRunnerDive(r,u,pose){
 const {mask,runs}=pose.dive,c=r.ctx,p=r.project(u.x,u.z,u.h);
 const k=pose.scaleX*p.scale,x=r.snap(p.x),y=r.snap(p.y);
 const w=mask.right-mask.left,h=mask.bottom-mask.top;
 const left=pose.facing>0?mask.left:-mask.right;
 c.save();
 c.translate(x,y);c.scale(pose.facing*k,k);
 if(!pose.dive.tile&&typeof OffscreenCanvas!=='undefined'){
  const canvas=new OffscreenCanvas(w,h),pen=canvas.getContext('2d');
  for(const [i,j,width,color] of runs){pen.fillStyle=color;pen.fillRect(i-mask.left,j-mask.top,width,1);}
  pose.dive.tile=canvas;
 }
 if(pose.dive.tile)c.drawImage(pose.dive.tile,mask.left,mask.top);
 else for(const [i,j,width,color] of runs){c.fillStyle=color;c.fillRect(i,j,width,1);}
 c.restore();
 return {x:x+left*k,y:y+mask.top*k,w:w*k,h:h*k};
}
