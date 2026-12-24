import {BREACH_RULES as R} from './game-modes.js';

const ink='#111c23',bone='#efd9a1',gold='#ffcb70',red='#ff795f',mint='#88e8d0',blue='#80dcea';
const pulse=t=>Math.sin(t*7)>0;
const color=(p,t)=>p.status==='destroyed'?'#7b8e90':p.status==='locked'?'#a0b1b8':p.status==='armed'?pulse(t)?'#fff1bb':red:gold;
const sitePalettes={
 A1:['#485a50','#738474','#aebe92'],A2:['#384e5b','#557587','#9cb6bb'],
 B1:['#6f4a39','#98654b','#d6a476'],B2:['#35534e','#508178','#8bc2aa'],C:['#544e48','#827263','#cfb089']
};

export function drawBreachChart(c,map,g,width,height,mini=false){
 const b=g?.state.breakthrough,sites=b?.sites??map.breakthrough.sites;
 const sx=width/map.width,sz=height/map.depth,t=g?.time??0;
 c.save();
 c.textAlign='center';c.textBaseline='middle';
 for(const [line,x] of map.breakthrough.lines.entries()){
  const px=Math.round(x*sx);
  c.fillStyle=(b&&line!==b.line?'#aed3d6':'#ffd085')+'5c';
  for(let y=3;y<height;y+=mini?5:10)c.fillRect(px,y,mini?1:2,mini?2:6);
 }
 for(const p of sites){
  const active=!b||b.line===p.line,armed=p.status==='armed',col=color(p,t),x=Math.round(p.x*sx),y=Math.round(p.z*sz);
  const size=mini?active?5:3:!b?16:12;
  c.fillStyle=ink;c.strokeStyle=col;c.lineWidth=mini?1.5:2.5;
  if(!active&&b)c.globalAlpha=.62;
  c.save();c.translate(x,y);c.rotate(Math.PI/4);
  c.fillRect(-size,-size,size*2,size*2);c.strokeRect(-size,-size,size*2,size*2);
  if(mini&&active){c.fillStyle=col;c.fillRect(-2,-2,4,4);}
  c.restore();
  if(!mini){
   c.fillStyle=col;c.font='bold '+(b?14:18)+'px Consolas, monospace';
   c.fillText(p.status==='destroyed'?'×':p.id,x,y+1);
   if(g&&active){
    const label=armed?p.name+' '+Math.ceil(p.fuseAt-t)+'s':p.name;
    const sign=p.z>map.depth/2?-1:1,cy=y+sign*34;
    c.font='bold 13px "Microsoft YaHei",sans-serif';
    const w=c.measureText(label).width+16;
    c.fillStyle=ink;c.fillRect(x-w/2,cy-11,w,22);c.fillStyle=col;c.fillText(label,x,cy);
   }
  }
  if(armed){
   c.beginPath();c.arc(x,y,size*(pulse(t)?2.2:1.86),0,2*Math.PI);c.strokeStyle=red;c.stroke();
  }
  c.globalAlpha=1;
 }
 c.restore();
}

const inView=(r,p,pad=250)=>p.x>-pad&&p.x<r.width+pad&&p.y>-pad&&p.y<r.height+pad;
// An irregular, low-contrast apron keeps the amber interaction ring legible.
// The service hatch, cable and scorch marks are paint, never new obstacles.
function siteApron(r,p){
 const {x,z}=p,destroyed=p.status==='destroyed',w=p.id==='C'?105:81;
 const point=(i,j)=>r.project(x+i,z+j-56);
 const path=(pts,c,stroke)=>r.poly(pts.map(a=>point(...a)),c,stroke);
 const wire=(x,z,a,b,col,width)=>r.line(point(x,z),point(a,b),col,width*point(0,0).scale);
 path([[-w-18,-21],[-w+8,-48],[w-23,-49],[w+20,-25],[w+21,22],[w-8,47],[25,45],[16,65],[-23,66],[-29,46],[-w+2,42],[-w-21,15]],'#26262639');
 path([[-w-12,-9],[-w+14,-37],[w-11,-37],[w+11,-14],[w+9,23],[w-5,37],[-w+9,37],[-w-12,16]],destroyed?'#241e1c91':'#8a887561','#14202a91');
 for(const [a,b]of [[-1,w-18],[1,w-10]]){
  wire(a*b,24,a*34,24,'#1f302e8c',4);
  wire(a*34,24,a*21,46,'#213232a3',4);
  wire(a*21,46,a*21,68,'#2031318a',4);
  for(let i=0;i<3;i++)wire(a*38,34+i*6,a*26,34+i*6,'#dfcea97c',2);
 }
 for(let i=0;i<16;i++){
  const u=(i%2?1:-1)*(w-18+(29*i)%41),v=((i*37)%79)-28;
  wire(u,v,u+7+(i%4)*2,v-3,i%3?'#33292342':'#dfd09a57',3);
 }
}
export function drawBreachGround(r){
 const g=r.game,b=g.state?.breakthrough;
 if(!b)return;
 for(const p of b.sites){
  const at=r.project(p.x,p.z);
  if(!inView(r,at,at.scale*340))continue;
  siteApron(r,p);
  if(p.status==='destroyed')continue;
  const c=color(p,g.time);
  r.groundRing(p.x,p.z,R.RADIUS,c,p.status==='armed'?'#fc654b28':'#ffdc8d15');
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12;
   const pos=t=>r.project(p.x+Math.cos(t)*R.RADIUS,p.z+Math.sin(t)*R.RADIUS);
   r.line(pos(a),pos(a+.105),c,Math.max(1,3*at.scale));
  }
 }
 for(const call of b.calls){
  if(call.team!==g.config.playerTeam&&g.config.playerTeam!==-1&&call.kind!=='mortar')continue;
  const {x,z,radius,kind}=call,t=g.time-call.started;
  const col=kind==='mortar'?red:kind==='drone'?blue:mint;
  r.groundRing(x,z,radius,col+'a0',col+'12');
  if(kind==='mortar'){
   r.groundRing(x,z,Math.max(12,radius*(1-t/1.8)),col+'bc','#00000000');
   if(call.impact&&call.next-g.time<.36){
    const h=Math.max(0,(call.next-g.time)*1800);
    const {x:tx,z:tz}=call.impact,dx=call.team===0?1:-1;
    const px=tx-dx*h*.28;
    r.line(r.project(px-dx*15,tz,h+55),r.project(px,tz,h),bone,4);
   }
  }else if(kind==='drone'){
   r.line(r.project(x,z),r.project(x+Math.cos(t*3)*radius,z+Math.sin(t*3)*radius),blue+'93',2);
  }else{
   for(let i=0;i<8;i++){
    const a=i*2.4,d=radius*(.3+((i*7)%5)*.13),pt=r.project(x+Math.cos(a)*d,z+Math.sin(a)*d,8+((t*32+i*7)%49));
    r.rect(pt.x-6*pt.scale,pt.y-2*pt.scale,12*pt.scale,4*pt.scale,mint);
    r.rect(pt.x-2*pt.scale,pt.y-6*pt.scale,4*pt.scale,12*pt.scale,mint);
   }
  }
 }
}

// A low plinth is set behind the interaction ring. The bomb is at the ring
// centre, so no collision with the illustration can block an operator.
export function drawBreachStructure(r,p){
 const a=r.project(p.x,p.z-56),s=a.scale,t=r.game.time;
 if(!inView(r,a,s*280))return;
 const x=a.x,y=a.y,col=color(p,t),[dark,body,light]=sitePalettes[p.id];
 const box=(dx,dy,w,h,c)=>r.rect(x+dx*s,y+dy*s,w*s,h*s,c);
 const edge=(x1,y1,x2,y2,c,w=3)=>r.line({x:x+x1*s,y:y+y1*s},{x:x+x2*s,y:y+y2*s},c,Math.max(1,w*s));
 const poly=(pts,c,outline=ink)=>r.poly(pts.map(([i,j])=>({x:x+i*s,y:y+j*s})),c,outline,3.6*s);
 const plate=(dx,dy,w,h,c)=>{
  box(dx-3,dy-3,w+6,h+6,ink);box(dx,dy,w,h,c);
  box(dx,dy,w,3,light);box(dx+w-4,dy+3,4,h-3,dark);
 };
 const pad=p.id==='C'?99:76;
 poly([[-pad-5,-15],[pad-9,-16],[pad+21,-2],[pad+20,16],[pad-2,28],[-pad+12,28],[-pad-6,10]],'#12232967',null);
 edge(-pad+14,22,pad-9,22,'#111b2445',5);
 if(p.status==='destroyed'){
  poly([[-77,-8],[-39,-20],[20,-26],[79,-12],[70,11],[37,21],[-41,19],[-68,11]],'#362f2b','#181d20');
  for(let j=0;j<8;j++){
   const u=-64+(j*63)%135,v=j%3*7;
   poly([[u-10,v+2],[u-7,v-10],[u+5,v-21],[u+13,v-9],[u+6,v+6]],j%2?body:dark,'#261e1b');
   edge(u-6,v-11,u+3,v-17,light,2);
  }
  for(let i=0;i<17;i++){
   const w=7+i%5*4,z=(i*13)%36-20;
   box(-72+i*8,z-10,w,12,ink);box(-70+i*8,z-9,w-4,6,i%2?dark:'#67635a');
  }
  edge(-58,4,18,-26,ink,7);edge(-57,2,16,-28,'#797364',3);
  for(let i=0;i<4;i++)box(i*27-46,-4-i%2*14,5,4,pulse(t+i)?'#da773f':'#8e5037');
  return;
 }
 const command=p.id==='C',w=command?95:72;
 // Octagonal plinth with two shallow entry steps. The unit interaction
 // point is still on the ground just in front of the equipment console.
 poly([[-w-7,-19],[-w+8,-39],[w-8,-39],[w+7,-17],[w+6,9],[w-10,20],[-w+9,20],[-w-7,5]],dark);
 poly([[-w-6,-19],[-w+8,-39],[w-8,-39],[w+6,-17],[w-7,11],[-w+6,11]],body);
 for(let j=0;j<2;j++){
  box(-26-j*4,10+j*5,52+j*8,7,ink);
  box(-24-j*4,10+j*5,48+j*8,3,j?body:light);
 }
 if(command){
  // Battered bunker walls, firing slots and a bevelled overhanging cap.
  poly([[-94,8],[-79,-39],[-55,-64],[54,-64],[78,-39],[95,8],[70,14],[-68,14]],dark);
  poly([[-80,-42],[77,-42],[64,11],[-66,11]],body);
  for(const sign of [-1,1]){
   poly([[sign*79,-39],[sign*94,8],[sign*71,14],[sign*60,-37]],dark);
   edge(sign*76,-34,sign*83,7,light,3);
   edge(sign*26,-21,sign*60,-21,ink,9);
   edge(sign*27,-19,sign*57,-19,'#423a36',2);
   box(sign*47-12,-10,24,7,dark);
  }
  poly([[-88,-42],[-63,-72],[65,-72],[86,-41],[66,-30],[-67,-30]],body);
  edge(-66,-32,65,-32,light,4);
 }else if(p.id==='B1'){
  // Corrugated ammunition magazine with a sunken, vaulted entrance.
  const arch=(u,v,k,c)=>{
   const pts=[[u-63*k,v+6]];
   for(let i=0;i<=10;i++){
    const a=i*Math.PI*.1;
    pts.push([u-63*k*Math.cos(a),v-12-56*k*Math.sin(a)]);
   }
   pts.push([u+63*k,v+6]);poly(pts,c);
  };
  arch(0,-26,.96,body);
  for(let i=0;i<4;i++)arch(0,-20+i*8,1,i%2?body:dark);
  arch(0,2,.83,dark);
  box(-46,-31,92,40,ink);
  for(const side of [-1,1]){
   box(side*33-10,-28,21,33,body);
   for(let j=-1;j<=1;j++)box(side*33+j*6,-25,2,28,dark);
   plate(side*58-12,-13,24,20,dark);
   box(side*58-7,-9,14,4,light);
  }
  plate(-22,-52,44,13,body);
  for(let i=-2;i<=2;i++)edge(i*7-3,-42,i*7+1,-49,gold,3);
 }else{
  const cabin=p.id==='A1',span=cabin?58:65;
  poly([[-span-8,-34],[-span+5,-49],[span-7,-49],[span+7,-33],[span+7,1],[span-5,11],[-span+6,11],[-span-8,-2]],dark);
  box(-span+8,-37,2*span-16,46,body);
  for(let side of [-1,1]){
   box(side*(span-9)-3,-34,5,41,dark);
   box(side*(span-9)-3,-33,2,36,light);
  }
  poly([[-span-11,-38],[-span+2,-64],[span-3,-64],[span+10,-38],[span-6,-32],[-span+4,-32]],body);
  edge(-span+1,-62,span-5,-62,light,4);
  edge(-span+3,-35,span-6,-35,light,4);
  for(let j=-2;j<=2;j++)edge(21*j-3,-60,21*j-6,-38,dark,2);
 }
 if(p.id==='A1'||command){
  for(const side of [-1,1]){
   edge(side*44,-63,side*57,-42,ink,6);edge(side*44,-61,side*56,-43,light,2);
  }
  poly([[-47,-58],[-43,-93],[38,-93],[49,-62],[34,-45],[-38,-45]],body);
  poly([[-48,-90],[46,-90],[39,-67],[-42,-67]],ink);
  for(let i=0;i<5;i++){
   const u=-42+i*17;
   box(u,-85,14,13,'#496373');box(u,-85,14,4,'#aec9c7');
   edge(u,-73,u+8,-81,'#90aeb0',2);
  }
  poly([[-56,-91],[-41,-107],[39,-107],[54,-91],[42,-87],[-42,-87]],dark);
  edge(-42,-104,39,-104,light,3);
  edge(-40,-104,-40,-148,ink,4);edge(-40,-105,-40,-125,light,1.6);
  edge(-34,-56,34,-56,dark,4);edge(-31,-54,16,-54,light,2);
  for(let j=0;j<5;j++)box(j*14-30,-63,4,4,ink);
  const lift=r.graphics?.motion===false?0:Math.sin(t*4.7)*3;
  poly([[-38,-147],[-15,-144],[2,-147+lift],[-3,-136],[2,-124+lift],[-18,-121],[-38,-125]],p.status==='locked'?dark:'#d4884e');
  box(-34,-142,9,9,bone);
  if(command){plate(54,-66,14,36,body);box(59,-61,4,28,light);edge(61,-65,61,-128,ink,5);box(58,-132,8,7,col);}
  else for(let j=0;j<4;j++)edge(-61,-47+j*11,-46,-47+j*11,light,3);
 }else if(p.id==='A2'){
  plate(-10,-92,20,35,dark);plate(-25,-68,50,16,body);
  const span=30+Math.abs(Math.sin((r.graphics?.motion===false?1:t)*1.23))*22;
  poly([[-span,-122],[-span*.57,-116],[span*.59,-116],[span,-122],[span-10,-102],[17,-86],[-17,-86],[-span+10,-102]],body);
  poly([[-span,-122],[-span*.63,-127],[span*.64,-127],[span,-122],[span*.55,-115],[-span*.54,-115]],dark);
  edge(-span,-121,0,-115,light,4);edge(0,-115,span,-121,light,4);
  for(const dx of [-1,0,1])edge(dx*span*.64,-114,dx*14,-90,dark,3);
  edge(-span*.69,-108,0,-102,light,2);edge(0,-102,span*.69,-108,light,2);
  edge(-19,-121,2,-141,ink,3);edge(19,-121,2,-141,ink,3);box(-3,-145,9,9,col);
 }else if(p.id==='B2'){
  for(const k of [-1,1]){
   const xx=k*28;
   edge(xx,-121,k*64,-42,ink,2);
   edge(xx-6,-57,xx,-132,ink,5);edge(xx+6,-57,xx,-132,ink,4);
   edge(xx,-55,xx,-128,light,3);
   for(let j=0;j<3;j++){
    box(xx-11,-120+j*14,22,6,ink);box(xx-8,-119+j*14,16,2,light);
   }
   box(xx-3,-136,7,7,pulse(t)?col:dark);
   edge(xx,-97,0,-78,dark,4);
  }
  plate(-12,-89,24,28,dark);box(-6,-80,11,8,mint);
  for(const side of [-1,1]){
   edge(0,-87,side*21,-79,ink,2);
   edge(side*21,-79,side*32,-104,ink,2);
   box(side*28-11,-57,22,9,ink);box(side*28-7,-56,15,6,light);
  }
 }
 // Bolt heads, panel seams and a trimmed header read at normal play zoom.
 for(const side of [-1,1]){
  const u=side*(command?59:p.id==='B1'?45:51);
  edge(side*22,6,u,6,dark,3);
  box(u-2,-28,5,5,ink);box(u-1,-28,3,2,light);
  box(u-2,-2,5,5,ink);box(u-1,-2,3,2,light);
 }
 plate(-18,-31,36,41,dark);box(-14,-27,28,33,ink);box(-11,-24,22,8,col);
 for(let i=0;i<3;i++)box(-11,-11+i*5,22,2,body);
 box(-11,-24,22,2,bone);
 for(const side of [-1,1])box(18*side-2,-13,4,8,light);
 if(!command&&p.id!=='B1')for(const k of [-1,1]){
  const xx=k*(w-35);
  box(xx-11,-26,22,21,ink);
  for(let j=0;j<3;j++){
   box(xx-8,-23+j*6,16,4,dark);box(xx-8,-23+j*6,16,1.5,body);
  }
  box(xx-12,-6,24,3,light);
 }
 for(const side of [-1,1])for(let i=0;i<3;i++)box(side*(35+i*11)-3,13,7,4,gold);
 if(p.status==='armed'){
  plate(-17,21,34,22,dark);box(-12,24,16,14,'#c35338');box(7,26,6,6,col);edge(-8,23,-16,13,red,2);
 }
}

export function drawBreachOverlay(r){
 const g=r.game,b=g.state?.breakthrough;
 if(!b)return;
 const c=r.ctx;
 c.save();
 c.textBaseline='middle';c.textAlign='center';
 for(const p of b.sites){
  if(p.status==='destroyed')continue;
  const a=r.project(p.x,p.z-56,182),s=a.scale,current=b.active.includes(p);
  if(!current&&!inView(r,a,45))continue;
  const col=color(p,g.time),armed=p.status==='armed',inFrame=a.x>58&&a.x<r.width-58&&a.y>95&&a.y<r.height-28;
  if(!current&&!inFrame)continue;
  const angle= Math.atan2(a.y-r.height/2,a.x-r.width/2);
  let x=Math.min(r.width-59,Math.max(59,a.x)),y=Math.max(102,Math.min(r.height-29,a.y));
  if(!inFrame&&p.id.endsWith('2')&&b.active.length===2&&Math.abs(y-102)<2)y+=32;
  if(!inFrame&&p.id.endsWith('1')&&b.active.length===2&&Math.abs(y-r.height+29)<2)y-=32;
  const label=p.id+' '+(armed?Math.max(0,Math.ceil(p.fuseAt-g.time))+'s':p.name);
  c.font='bold '+(inFrame?14:12)+'px "Microsoft YaHei",sans-serif';
  const w=Math.ceil(c.measureText(label).width/2)+11;
  r.rect(x-w-1,y-13,w*2+2,27,ink);r.rect(x-w,y-12,w*2,24,armed?'#64281e':'#14232bf5');
  r.rect(x-w,y-12,3,24,col);c.fillStyle=col;c.fillText(label,x+1,y+1);
  if(!inFrame){
   const dx=Math.cos(angle),dy=Math.sin(angle),tip=Math.min((w+6)/(Math.abs(dx)||.01),18/(Math.abs(dy)||.01));
   const end={x:x+dx*tip,y:y+dy*tip};
   r.poly([{x:end.x+7*dx,y:end.y+7*dy},{x:end.x+5*dy,y:end.y-5*dx},{x:end.x-5*dy,y:end.y+5*dx}],col,ink);
  }else if(s>.45)r.line({x,y:y+14},{x,y:y+Math.max(18,25*s)},col,2);
  if(p.work>0){
   r.rect(x-w,y+13,w*2,5,ink);r.rect(x-w+1,y+14,(2*w-2)*p.work/(armed?R.DEFUSE:R.PLANT),3,armed?mint:blue);
  }
 }
 c.restore();
}

export function drawBreachParachute(r,u){
 const p=r.project(u.x,u.z,u.h+100),s=p.scale,main=u.team?'#db9566':'#65b6c6';
 if(!inView(r,p,150))return;
 const at=(x,y)=>({x:p.x+x*s,y:p.y+y*s});
 for(let j=-2;j<=2;j++){
  const x=j*30,y=-60+Math.abs(j)*11;
  r.line(at(x,y),at(0,10),bone,1.5);
  r.poly([at(x-15,-30),at(x-15,y+5),at(x-8,y-6),at(x+9,y-6),at(x+15,y+5),at(x+15,-30)],j%2?main:'#ccd3b9',ink);
 }
}

// The deployment poster reuses the very same armed character frames as the
// battlefield. Compose them in a fixed artwork space, independent of HUD zoom.
export function drawBreachPoster(c,assets,faction,defending,ratio,pal,rnd){
 if(!assets)return;
 c.save();
 if(defending){c.translate(640,0);c.scale(-1,1);}
 const silhouette=pal[7],shade=pal[8],sun=pal[2];
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
 const line=(x,y,a,b,color)=>{
  const count=Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b)));
  for(let k=0;k<=count;k++)box(x+(a-x)*k/count,y+(b-y)*k/count,1,1,color);
 };
 function drop(x,y,r){
  c.save();c.translate(x,y);c.rotate(-.12);
  const h=Math.round(r*.68);
  for(let i=-h;i<=0;i++){
   const span=Math.floor(r*Math.sqrt(1-i*i/h/h));
   box(-span,i,2*span,1,silhouette);
   if(i<0)box(-span,i,2,1,pal[5]);
  }
  for(let i=-2;i<=2;i++)line(i*r/2,0,i*.8,r*1.44,silhouette);
  const z=Math.round(r*1.4);
  box(-2,z,5,9,shade);box(-3,z+6,3,7,shade);box(3,z+5,2,8,shade);box(-1,z-3,4,3,shade);
  box(-6,z,3,4,shade);box(3,z+1,4,3,shade);
  c.restore();
 }
 drop(362,142,17);drop(422,177,23);drop(555,125,13);drop(507,146,9);
 function tile(key,action,frame,x,y,k,dim=0){
  if(key.startsWith('BrokenBanner/')&&assets.bannerArt){
   const name=key.endsWith('/M240')?'rocket':key.endsWith('/M7')?'rifle':k>4?'heavy':'rifle';
   const image=assets.bannerArt[name],height=Math.round(k*(name==='rifle'?44:49)*ratio),width=Math.round(height*image.width/image.height/ratio);
   c.save();if(dim)c.filter='brightness('+dim+') sepia(0.15)';
   c.drawImage(image,Math.round(x-width*.47),y-height,width,height);
   c.restore();return;
  }
  const pacific=key.startsWith('Pacific/');
  const data=pacific?assets.pacificManifest:assets;
  const seq=data.animations[key]?.[action]??data.animations[key]?.idle;
  if(!seq)return;
  const f=data.frames[seq[frame%seq.length]],atlas=pacific?assets.pacificAtlas:assets.atlas;
  c.save();
  if(dim)c.filter='brightness('+dim+') sepia(0.15)';
  c.drawImage(atlas,f.x,f.y,f.w,f.h,Math.round(x-k*f.px),Math.round(y-k*f.py*ratio),Math.round(k*f.w),Math.round(k*f.h*ratio));
  c.restore();
 }
 // Rim-lit rubble and a line of soldiers behind the lead squad.
 for(let i=0;i<96;i++){
  const x=rnd(i+1001)*640,w=3+rnd(i+1550)*23,y=369-rnd(i+122)*14;
  box(x,y,w,378-y,shade);if(i%4===0)box(x,y,w,1,pal[5]);
 }
 for(const [x,n] of [[45,3],[182,14],[390,6],[425,13],[588,1]]){
  tile(faction+'/AK','run',n,x,362,1.45,.31);
 }
 for(const x of [122,280,482])for(let i=0;i<12;i++)box(x-55+rnd(i+x)*34,382+rnd(i+x+67)*14,68+rnd(i)*50,5,'#0c1018bd');
 const k=Math.min(1,1.04/ratio);
 tile('Crate','idle',0,55,392,2.6,.72);
 tile(faction+'/M240','run',13,108,384,3.93*k,.75);
 tile(faction+'/M7','crouch',1,502,401,3.91*k,.93);
 tile(faction+'/AK','run',3,256,392,6.03*k);
 tile('Sandbag','idle',0,568,421,2.64,.8);
 tile('Sandbag','idle',0,11,421,2.94,.62);
 for(let i=0;i<93;i++){
  const x=rnd(i+284)*640,y=389-rnd(i+128)*86;
  if(x<185||x>435)box(x,y,i%4?1:4,i%5?2:1,sun+'a0');
 }
 c.restore();
}