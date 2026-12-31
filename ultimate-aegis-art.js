// Native pixel layers for the Aegis field station. The same packed chassis
// leaves the C-130J, opens on impact and becomes the station's base plate.
import {AEGIS} from './ultimate-air-defense.js';
import {cargoPose} from './ultimate-air-mounts.js';
import {flashLight} from './battle-lighting.js';
import {lightGain} from './light-settings.js';

const TAU=Math.PI*2, PIX=97/59, DARK='#101921', LOW='#293344', MID='#4d5b70', BODY='#8592a8',
 BRIGHT='#bfcbd9', EDGE='#f2f0db', GOLD='#f9ac41', ICE='#69eeff', BLUE='#1da4da', WARM='#ff744a';
const sat=t=>Math.max(0,Math.min(1,t)),ease=t=>sat(t)**2*(3-2*sat(t));
const box=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
const visible=(r,p,d)=>p.x>=-d&&p.x<r.width+d&&p.y>=-d&&p.y<r.height+d;
const simple=r=>!!(r.massBattle||r.lights?.reduced||r.graphics?.effects===0||r.scale<.48);
const overlays=new Map();
function segment(c,a,b,stroke,width=1){
 c.strokeStyle=stroke;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}
function oval(c,x,y,w,h,fill,stroke,weight=1){
 c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);
 if(fill){c.fillStyle=fill;c.fill();}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=weight;c.stroke();}
}
// Cache static layers at one texel per design pixel, avoiding any readback.
function layer(c,paint,x=0,y=0){
 let tex=overlays.get(paint);
 if(!tex){
  if(typeof OffscreenCanvas==='function')tex=new OffscreenCanvas(148,112);
  else if(typeof document!=='undefined'){tex=document.createElement('canvas');tex.width=148;tex.height=112;}
  else {c.save();c.translate(x,y);paint(c);c.restore();return;}
  const brush=tex.getContext('2d');brush.translate(74,88);paint(brush);
  overlays.set(paint,tex);
 }
 c.imageSmoothingEnabled=false;c.drawImage(tex,x-74,y-88);
}
function tile(c,x,y,w,h,surface,bevel=BRIGHT){
 box(c,x,y,w,h,DARK);box(c,x+1,y+1,w-2,h-2,surface);
 box(c,x+1,y+1,w-3,1,bevel);box(c,x+1,y+2,1,h-4,bevel);
 box(c,x+2,y+h-2,w-3,1,LOW);
}
function stripes(c,x,y,n){
 for(let i=0;i<n;i++){
  box(c,x+i*4,y,2,2,GOLD);box(c,x+i*4-1,y+2,2,2,GOLD);
 }
}
function canopy(c){
 // Split gores with stepped shoulders, a sewn leading edge and dark scallops.
 for(let i=-5;i<=5;i++){
  const j=Math.abs(i),x=12*i-6,y=-31+Math.round(j*j*.71),h=29-Math.floor(j*1.75);
  const band=j===3,top=band?'#ffdb88':'#e3ede9',lit=band?'#df8f36':'#a1b8ce',shade=band?'#984820':'#63778f';
  box(c,x,y+5,13,h-2,DARK);box(c,x+1,y+2,11,h+2,DARK);box(c,x+3,y,7,h+6,DARK);
  box(c,x+1,y+6,11,h-6,shade);box(c,x+2,y+3,9,h-5,lit);box(c,x+4,y+1,5,h-7,top);
  box(c,x+4,y+9,4,h-10,lit);box(c,x+2,y+h-4,9,4,shade);
  box(c,x+3,y+h,7,2,MID);box(c,x+5,y+h+2,3,2,BRIGHT);
 }
 for(let i=-2;i<=2;i++)box(c,i*5,-14,3,1,BRIGHT);
 box(c,-3,-18,7,9,'#234678');box(c,-2,-16,4,5,'#407ac0');box(c,-1,-15,2,3,EDGE);
}
function chassis(c){
 box(c,-26,-17,52,19,DARK);tile(c,-29,-14,58,12,MID);
 box(c,-23,-13,46,3,BODY);box(c,-17,-9,34,7,DARK);
 for(const dir of [-1,1]){
  c.save();c.scale(dir,1);
  tile(c,13,-18,16,14,BODY);tile(c,24,-12,9,11,MID);
  box(c,15,-15,11,5,LOW);box(c,16,-14,9,1,MID);box(c,16,-12,9,1,DARK);
  box(c,17,-8,3,2,EDGE);box(c,21,-8,2,2,GOLD);
  box(c,28,-8,3,4,DARK);box(c,29,-7,1,2,BODY);
  tile(c,9,-4,21,5,LOW,MID);
  for(let x=12;x<29;x+=4)box(c,x,-3,2,2,BODY);
  c.restore();
 }
 tile(c,-14,-11,28,11,MID);box(c,-11,-9,22,6,DARK);stripes(c,-8,-8,5);
 box(c,-6,-3,12,1,BRIGHT);
}
function stowed(c){
 tile(c,-25,-22,50,17,MID);tile(c,-23,-25,46,7,BODY);
 box(c,-20,-23,40,2,BRIGHT);box(c,-13,-23,26,2,MID);
 for(let x=-20;x<=12;x+=32){
  tile(c,x,-20,8,15,BODY);box(c,x+3,-16,2,7,LOW);box(c,x+1,-11,6,2,BRIGHT);
 }
 tile(c,-10,-17,20,10,LOW,MID);box(c,-7,-14,14,3,BLUE);box(c,-6,-14,11,1,ICE);
}
function jack(c){
 // One hydraulic brace. Its eye is the local hinge.
 tile(c,-3,-4,34,8,LOW,BODY);tile(c,2,-3,16,6,BODY);
 box(c,17,-2,14,4,BRIGHT);box(c,19,-2,11,1,EDGE);box(c,19,1,12,1,MID);
 for(let i=0;i<3;i++)box(c,3+i*4,-2,2,4,LOW);
 box(c,-5,-4,9,8,DARK);box(c,-3,-3,5,6,MID);box(c,-2,-2,3,3,BRIGHT);
}
function capacitor(c){
 tile(c,-7,-21,14,31,MID);tile(c,-9,-15,18,21,BODY);
 box(c,3,-20,3,5,LOW);box(c,1,-18,3,3,LOW);
 box(c,-6,-13,12,16,LOW);box(c,-5,-12,10,13,DARK);
 for(let y=-11;y<=-2;y+=3){box(c,-4,y,8,2,'#367681');box(c,-4,y,6,1,'#76abb8');}
 tile(c,-8,-23,16,7,LOW);box(c,-6,-21,11,2,BRIGHT);box(c,3,-21,2,2,BODY);
 tile(c,-6,3,12,8,LOW,MID);box(c,-4,5,8,2,GOLD);box(c,-2,5,2,2,LOW);
 box(c,-3,-27,6,4,DARK);box(c,-2,-26,4,3,BODY);
 box(c,-2,-31,4,5,DARK);box(c,-1,-30,2,5,BRIGHT);
}
function mast(c){
 tile(c,-14,-56,28,44,LOW);
 tile(c,-17,-49,34,32,MID);box(c,-11,-49,22,33,DARK);
 for(const x of [-15,11]){
  tile(c,x,-49,5,31,BODY);box(c,x+2,-46,1,21,BRIGHT);
  box(c,x+1,-24,3,2,LOW);box(c,x+1,-20,3,1,GOLD);
 }
 box(c,-8,-49,16,32,'#0a3145');box(c,-5,-49,10,32,'#144d64');
 for(const y of [-50,-45,-40,-35,-30,-25,-20]){
  tile(c,-11,y,22,5,LOW,MID);
  box(c,-8,y+2,16,2,'#17617a');
 }
 tile(c,-19,-54,38,8,MID);box(c,-15,-52,29,2,BRIGHT);
 for(const x of [-17,14])box(c,x,-53,3,5,LOW);
 tile(c,-20,-20,40,9,MID);box(c,-17,-18,34,3,BRIGHT);
 for(const x of [-15,-12,11,14])box(c,x,-17,2,2,LOW);
 tile(c,-9,-19,18,8,LOW);box(c,-6,-17,12,3,'#125376');
}
function rails(c){
 tile(c,2,-6,28,12,LOW,MID);
 for(const y of [-5,1]){
  tile(c,14,y,26,5,MID,BRIGHT);
  box(c,17,y+2,19,1,'#76bdcf');box(c,37,y+1,3,3,DARK);
 }
 for(const x of [9,14,19]){
  box(c,x,-6,2,12,DARK);
  box(c,x,-4,1,9,BRIGHT);
 }
 tile(c,26,-6,5,13,MID);box(c,27,-4,3,8,LOW);
 box(c,31,-1,10,2,'#8cd6ed');
 tile(c,39,-6,7,12,MID);box(c,43,-4,2,8,DARK);box(c,44,-2,2,4,ICE);
}
function turret(c){
 box(c,-17,-6,31,12,DARK);tile(c,-14,-8,25,16,BODY);
 tile(c,-17,-5,8,10,MID);box(c,-15,-3,4,2,LOW);box(c,-15,0,4,2,LOW);
 tile(c,-9,-11,15,5,MID);box(c,-6,-9,8,1,BRIGHT);
 tile(c,-7,-6,14,12,MID);box(c,-4,-4,8,8,DARK);box(c,-3,-3,6,6,'#1a5967');
 box(c,-2,-3,4,2,ICE);box(c,-2,-3,2,1,EDGE);
 box(c,8,-5,1,2,DARK);box(c,8,3,1,2,DARK);
 box(c,-12,-15,2,10,DARK);box(c,-12,-13,1,4,BODY);
 box(c,7,-7,3,2,LOW);box(c,5,-8,3,2,MID);
 box(c,-14,3,3,1,EDGE);box(c,-14,4,2,1,MID);
}
function broken(c){
 box(c,-35,-7,70,6,DARK);box(c,-26,-12,50,9,LOW);
 for(let i=-4;i<=4;i++){
  const x=i*8,y=-7-(i*i*5+31)%9;
  box(c,x-3,y,9,7,DARK);box(c,x-2,y+1,7,2,MID);box(c,x,y+3,4,2,LOW);
 }
 box(c,-11,-22,17,11,DARK);box(c,-9,-21,13,3,MID);box(c,-9,-17,7,1,'#733420');
 for(let i=0;i<11;i++){
  const x=23+i*2,y=-8+Math.floor(i/5);box(c,x,y,2,4,DARK);box(c,x,y+1,2,1,MID);
 }
 for(let i=0;i<17;i++)box(c,Math.round(48*Math.sin(i*6.9)),Math.round(-3+Math.cos(i*2.45)*6),i%3+2,2,i%2?LOW:DARK);
}

// All poses are pure functions of simulation age. Camera changes and replay
// seeking must not advance the deployment, coil, debris or pulse phases.
function chargeLamps(c,charges,stored){
 for(let i=0;i<3;i++){
  const x=i*6-8;box(c,x,-16,6,5,DARK);
  if(charges>i){box(c,x+1,-15,4,3,GOLD);box(c,x+1,-15,4,1,EDGE);}
  else if(i===charges)box(c,x+1,-15,Math.floor(4*stored),3,BLUE);
  else box(c,x+1,-15,4,3,MID);
 }
}
function gear(c,age,active,power,team,t,life,charges,stored,heading,recoil,flash){
 const open=ease(age/.29),raise=ease((age-.11)/.42),armed=ease((age-.24)/.38);
 const flicker=.70+.30*Math.cos(t*8),heat=life<.35;
 const metal=team?WARM:BLUE,lamp=power>0?power<.25?GOLD:ICE:MID;
 if(age>0){
  for(const dir of [-1,1]){
   c.save();c.scale(dir,1);
   const x=19+25*open;
   c.save();c.translate(16,-18+4*(1-open));c.rotate(.49);c.scale(.18+.82*open,1);layer(c,jack);c.restore();
   tile(c,x-7,-6,15,7,MID);box(c,x-6,-1,13,2,DARK);
   box(c,x-2,-7,5,4,DARK);box(c,x-1,-6,3,2,BODY);
   c.save();c.translate(16+8*open,-8-15*raise);c.rotate(.48*(1-open));
   layer(c,capacitor);
   if(power&&active){
    for(let i=0;i<4;i++)box(c,-4,-11+i*3,8,1,i===Math.floor(t*6)%4?EDGE:lamp);
    box(c,-1,-31,2,3,flicker>.65?lamp:GOLD);
   }
   c.restore();c.restore();
  }
  c.save();c.beginPath();c.rect(-36,-78,72,66);c.clip();
  c.translate(0,Math.round((1-raise)*33));layer(c,mast);
  if(active&&power)for(let i=0;i<7;i++){
   const blink=(Math.floor(t*11)+i)%7;
   box(c,-7,-48+5*i,14,2,blink<2?lamp:BLUE);
   box(c,-3,-48+5*i,6,2,blink===0?EDGE:lamp);
  }
  c.restore();
  if(armed){
   c.save();c.translate(0,-16-Math.round(43*armed));
   c.save();c.rotate(heading);c.translate(-5*recoil,0);c.scale(armed,1);layer(c,rails);
   if(charges||recoil>0)box(c,4,-1,39,2,recoil>.25?EDGE:ICE);
   c.restore();layer(c,turret);
   box(c,-16,2,6,2,metal);
   chargeLamps(c,charges,stored);
   c.restore();
   if(power>0&&armed>=.95){
    // Surge between both independent side inductors and the charging rail.
    const phase=(t*2.4)%1;
    for(const dir of [-1,1]){
     c.save();c.scale(dir,1);
     box(c,19,-45,3,1,MID);box(c,21,-46,2,2,DARK);
     box(c,18,-39,12,2,LOW);box(c,20,-39,7,1,BODY);
     if(phase<.27||charges||flash){
      const k=Math.floor(Math.sin(t*25+dir)*2);
      box(c,15,-42,4,1,BLUE);box(c,17,-44+k,1,3,ICE);
      box(c,17,-44+k,5,1,ICE);box(c,21,-46,1,3+k,ICE);
     }
     c.restore();
    }
   }
  }
 }
 layer(c,chassis);
 if(open<1){
  c.save();c.globalAlpha*=1-open*open;c.translate(0,-open*5);
  layer(c,stowed);c.restore();
 }
 for(const dir of [-1,1]){
  c.save();c.scale(dir,1);
  box(c,15,-11,8,2,metal);box(c,23,-11,2,2,EDGE);
  if(!active)box(c,15,-11,6,2,flicker>.68?GOLD:MID);
  if(life<.68&&dir<0||heat){
   box(c,15,-31,7,7,DARK);box(c,17,-30,5,3,LOW);
   box(c,13,-23,7,4,LOW);box(c,19,-20,5,5,DARK);
   box(c,20,-19,3,2,'#773c28');box(c,25,-17,3,5,LOW);
   if(heat){box(c,15,-30,2,2,WARM);box(c,16,-29,2,1,flicker>.57?GOLD:LOW);}
  }
  c.restore();
 }
 if(flash){
  c.save();c.globalAlpha*=.4;
  box(c,-9,-44,18,22,'#ffb448');box(c,-13,-25,26,5,EDGE);c.restore();
 }
}
// Six fixed cache keys only. The live parts (capacitor readout, charge
// indicators, recoil and all damage states) stay synchronized with the battle.
const distantStations=[0,1].map(team=>[0,.14,1].map(power=>
 c=>gear(c,1,true,power,team,.19,1,0,0,0,0,false)));
function distant(c,team,power,t,charges,stored){
 layer(c,distantStations[team][power>0?(power<.25?1:2):0]);
 if(power)box(c,-7,-48+5*(6-Math.floor(t*10)%7),14,2,power<.25?GOLD:EDGE);
 c.save();c.translate(0,-59);chargeLamps(c,charges,stored);
 if(charges)box(c,9,-1,33,2,ICE);
 c.restore();
}
function rigging(r,u,n){
 if(u.age<n.dropAt||n.landed)return;
 const c=r.ctx,a=u.age-n.dropAt,{x,z,h,f}=cargoPose(u,n),p=r.project(x,z,h),s=p.scale*PIX;
 if(!visible(r,p,s*137))return;
 const floor=r.project(x,z,0),sway=r.graphics?.motion===false?0:Math.sin(a*4+n.index);
 const open=ease((a-.015)/.41),resist=1-ease((f-.958)/.042);
 oval(c,floor.x,floor.y,44*s,8*s,'rgba(3,10,13,'+(.10+.26*f)+')');
 c.save();c.translate(p.x,p.y);c.scale(s,s);
 // The pallet bottom is registered to cargoPose. It initially comes from
 // behind the aircraft silhouette. Ropes always terminate at the four eyes.
 if(open>0){
  const top=-23-61*open*(.58+.42*resist),wind=(sway*5-8*(1-open))*open,span=open*(.72+.28*resist);
  for(let i=-5;i<=5;i++){
   if(simple(r)&&i%2===0)continue;
   const lug=Math.sign(i)*(i===0?0:18),end={x:lug,y:-22};
   segment(c,end,{x:i*12*span+wind,y:top+(Math.round(i*i*.71)-Math.floor(Math.abs(i)*1.75))*open},
    i%2?'#a4b8cbc9':'#ece7d7da',Math.max(.46,.8/s));
  }
  c.save();c.translate(wind,top);c.rotate(sway*.032);c.scale(span,open*(.63+.37*resist));
  layer(c,canopy);c.restore();
 }
 c.rotate(sway*.034*open*(1-f));gear(c,0,false,0,u.team,u.age,1,0,0,0,0,false);c.restore();
}
// Build the protective mesh from world positions, preserving the ellipse
// on the ground and its 310-unit apex under perspective and camera motion.
function mesh(r,n,alpha,radius,ratio,t){
 const c=r.ctx,low=simple(r),weak=ratio<.25,N=low?24:42;
 const pulse=weak?.79+.21*Math.cos(t*19):1;
 const color=weak?'#ffb461':ICE;
 const points=[],count=N*2;
 for(let i=0;i<count;i++){
  const a=i*TAU/count,dx=radius*Math.cos(a),dz=radius*Math.sin(a);
  points.push(r.project(n.x+dx,n.z+dz,0));
 }
 c.save();c.globalAlpha*=alpha*pulse;
 c.beginPath();
 for(let i=0;i<count;i++){
  const p=points[i];
  if(!i)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);
 }
 c.closePath();c.fillStyle=color+'09';c.fill();
 c.strokeStyle=color+'2d';c.lineWidth=4;c.stroke();c.lineWidth=1.2;c.strokeStyle=color+'95';c.stroke();
 // Honeycomb skirt around the footprint. Vertical seams are drawn once
 // even when two facets share them, so there are no brighter joins.
 c.beginPath();
 for(let i=0;i<count;i+=2){
  const p=points[i],m=points[i+1],n=points[(i+2)%count],k=radius*p.scale/AEGIS.radius;
  c.moveTo(p.x,p.y-17*k);c.lineTo(p.x,p.y-52*k);
  c.lineTo(m.x,m.y-69*k);c.lineTo(n.x,n.y-52*k);
  c.moveTo(p.x,p.y-17*k);c.lineTo(m.x,m.y-2*k);c.lineTo(n.x,n.y-17*k);
 }
 c.lineWidth=low?.7:1;c.strokeStyle=color+'52';c.stroke();
 if(!low){
  const cap=radius*310/750;
  for(let row=1;row<=2;row++){
   const angle=row*.28,reach=radius*Math.cos(angle),alt=cap*Math.sin(angle);
   c.beginPath();
   for(let j=0;j<=N;j++){
    const a=j*TAU/N,p=r.project(n.x+Math.cos(a)*reach,n.z+Math.sin(a)*reach,alt);
    if(!j)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);
   }
   c.lineWidth=1;c.strokeStyle=color+(row===1?'32':'1b');c.stroke();
  }
 }
 // Short moving charge waves and occasional fracture lines at low power.
 for(let i=0;i<4;i++){
  const j=Math.floor((t*.12+i*.25)*count)%count;
  const p=points[j];
  c.beginPath();c.moveTo(p.x,p.y);
  for(let k=1;k<=4;k++){
   const next=points[(j+k)%count];c.lineTo(next.x,next.y);
  }
  c.strokeStyle=color+'c3';c.lineWidth=1.75;c.stroke();
  box(c,p.x-2,p.y-2,4,4,EDGE);
  if(r.lights?.darkness>.2)flashLight(r,'fixtureLight',p,101,.33*alpha,'blue');
 }
 if(weak)for(let j=0;j<count;j+=7){
  const p=points[j],k=p.scale;
  c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-7*k,p.y-27*k);c.lineTo(p.x+6*k,p.y-43*k);
  c.lineTo(p.x-6*k,p.y-65*k);c.lineWidth=1;c.strokeStyle=color+'94';c.stroke();
 }
 c.restore();
}
function links(r,a,b,t,alpha){
 const c=r.ctx,start=r.project(a.x,a.z,83),end=r.project(b.x,b.z,83);
 c.save();c.globalAlpha*=alpha;
 segment(c,start,end,'#174e7188',4);segment(c,start,end,'#85ebffc4',1);
 for(let j=0;j<4;j++){
  const f=(t*.83+j*.25)%1;
  const p={x:start.x+(end.x-start.x)*f,y:start.y+(end.y-start.y)*f};
  box(c,p.x-2,p.y-2,5,4,ICE);box(c,p.x-1,p.y-1,3,2,EDGE);
 }
 c.restore();
}
function beam(r,u,n,p,root,dir,angle,recoil){
 const c=r.ctx,end=r.project(p.tx,p.tz,p.th),f=sat((u.age-p.born)/p.duration),s=root.scale;
 const reach=(46-recoil*5)*PIX*s;
 const muzzle={x:root.x+dir*Math.cos(angle)*reach,y:root.y+dir*Math.sin(angle)*reach,scale:s};
 const dx=end.x-muzzle.x,dy=end.y-muzzle.y,mag=Math.hypot(dx,dy)||1,ax=-dy/mag,ay=dx/mag;
 const light=lightGain(r,'shellTracer'),wide=simple(r),wash=(1-f)**1.6;
 c.save();c.globalAlpha*=wash*(.32+.68*Math.min(1,light));
 // Beam edges remain registered with the rotating twin-rail emitter. The
 // charge front runs immediately to the actual piercing shot's endpoint.
 segment(c,muzzle,end,'#1364f85d',Math.max(2,21*s));
 segment(c,muzzle,end,'#36c6ffd1',Math.max(2,9*s));
 segment(c,muzzle,end,'#eefeff',Math.max(1,3.1*s));
 const count=wide?6:13;
 for(let sign of [-1,1]){
  c.beginPath();c.moveTo(muzzle.x,muzzle.y);
  for(let i=1;i<count;i++){
   const fraction=i/count,jitter=s*(6+7*Math.sin(3*i+f*23))*sign;
   c.lineTo(muzzle.x+dx*fraction+ax*jitter,muzzle.y+dy*fraction+ay*jitter);
  }
  c.lineTo(end.x,end.y);c.strokeStyle='#a8faff';c.lineWidth=1;c.stroke();
 }
 for(let k=0;k<count;k++){
  const q=(k+f)/count;
  const halo={x:muzzle.x+dx*q,y:muzzle.y+dy*q,scale:s};
  if(!visible(r,halo,135*s))continue;
  flashLight(r,'shellTracer',halo,122,wash,'blue');
 }
 c.translate(muzzle.x,muzzle.y);c.rotate(Math.atan2(dy,dx));
 for(let i=0;i<3;i++)oval(c,(f*54+9*i)*s,0,(4+f*11)*s,(15+f*34+6*i)*s,null,'#a6f4ff',1.7);
 c.restore();
 flashLight(r,'shellTracer',muzzle,190,wash,'cold');
}
function station(r,u,n,rail){
 const age=u.age-u.warning+.26,root=r.project(n.x,n.z,0),s=root.scale,k=s*PIX,c=r.ctx;
 const shown=visible(r,root,164*s);
 if(!shown&&!rail)return;
 const t=r.graphics?.motion===false?0:u.age+n.index*.84;
 const pivot=r.project(n.x,n.z,97),end=rail&&r.project(rail.tx,rail.tz,rail.th);
 const dir=end?(end.x>=pivot.x?1:-1):n.aim??(u.team?-1:1);
 const angle=end?Math.atan2((end.y-pivot.y)*dir,(end.x-pivot.x)*dir):0;
 const recoil=rail?Math.pow(1-sat((u.age-rail.born)/.32),2):0;
 const life=n.hp>0?1:0,power=u.shield>0?1:0,active=u.age>=u.warning-1e-8;
 const hit=n.flashUntil>u.age;
 if(shown){
  c.save();c.translate(root.x,root.y);c.scale(k,k);
  oval(c,0,2,51,8,'#05122165');oval(c,0,1,39,4,'#03102284');
  if(!n.hp){
   layer(c,broken);
   for(let i=0;i<5;i++){
    const f=(t*.76+i*.2)%1;
    box(c,-9+i*4,-9-4*Math.sin(i+t*3),4,3,i%2?WARM:GOLD);
    box(c,-10+i*4-9*f,-17-f*20,6+f*8,6+f*7,'#15172357');
   }
  }else{
   c.scale(dir,1);
   if(age<.24)c.translate(0,1.6*Math.sin(13*age));
   // Mirroring the turret inverts angular velocity. Undo that sign change
   // so the two rail tips stay collinear with the projected shot, both ways.
   const stored=u.stored/AEGIS.perCharge;
   if(age>=.62&&!rail&&!hit&&life>=.68&&(simple(r)||s<.84))distant(c,u.team===1?1:0,power,t,u.charges,stored);
   else gear(c,rail?Math.max(.62,age):age,active,power,u.team,t,life,u.charges,stored,angle*dir,recoil,hit);
   if(life<.35){
    for(let i=0;i<5;i++){
     const f=(t*1.16+i*.2)%1;
     box(c,-23-f*9,-31-37*f,5+8*f,7+5*f,'#14171d7b');
     box(c,-23+i,-33-22*f,1,3,i%2?WARM:GOLD);
    }
   }
  }
  c.restore();
  if(n.hp&&active){
   const w=Math.max(41,104*s),x=Math.round(root.x-w*.5),y=Math.round(root.y-83*k)-5,h=Math.max(2,2.8*s);
   // Remaining deployment time on top, filled rail cells below.
   const timeLeft=sat(1-(u.age-u.warning)/AEGIS.duration);
   box(c,x-1,y-1,w+2,h*2+3,DARK);
   box(c,x,y,w*timeLeft,h,timeLeft<.16?GOLD:ICE);
   const charge=sat((u.charges+u.stored/AEGIS.perCharge)/AEGIS.maxCharges);
   box(c,x,y+h+1,w*charge,h,u.team?'#ffa276':'#8df5c5');
   for(let j=1;j<AEGIS.maxCharges;j++)box(c,x+w*j/AEGIS.maxCharges,y+h+1,2,h,DARK);
  }
  const glow=r.project(n.x,n.z,n.hp?58:15);
  if(hit||u.shield||!n.hp)flashLight(r,'fixtureLight',glow,137,hit?.8:.30+.08*Math.cos(t*6),n.hp?'blue':'red');
 }
 if(rail)beam(r,u,n,rail,pivot,dir,angle,recoil);
}
function hex(c,x,y,k){
 for(let j=0;j<=6;j++){
  const angle=j*TAU/6,dx=Math.cos(angle)*k,dy=Math.sin(angle)*k;
  if(!j)c.moveTo(x+dx,y+dy);else c.lineTo(x+dx,y+dy);
 }
}
function impact(r,a,q,f,reduced){
 const c=r.ctx,s=q.scale;
 if(reduced){
  box(c,q.x-2,q.y-2,5,5,ICE);return;
 }
 c.beginPath();
 const burst=a.type==='burst',wf=Math.sqrt(f),size=s*(7+wf*(burst?31:21));
 hex(c,q.x,q.y,size);
 for(let i=0;i<6;i++){
  const angle=(i+.5)*TAU/6,d=1.79*size;
  hex(c,q.x+d*Math.cos(angle),q.y+d*Math.sin(angle),size*.95);
 }
 c.fillStyle='#60f3ff49';c.fill();c.lineWidth=1.7;c.strokeStyle='#9fedff';c.stroke();
 const rad=(burst?144:104)*s*wf;
 oval(c,q.x,q.y,rad,rad*.83,null,'#8ceaff',1.55);
 for(let i=0;i<(burst?14:7);i++){
  const angle=i*2.4+a.born,d=(17+i*8)*s*wf;
  const p={x:q.x+Math.cos(angle)*d,y:q.y+Math.sin(angle)*d+f*f*39*s};
  segment(c,p,{x:p.x+Math.cos(angle)*14*s,y:p.y+Math.sin(angle)*14*s},i%3?'#e2ffff':GOLD,1.5);
 }
 flashLight(r,'armorSpark',q,burst?195:128,1-f,'cold');
}
function scatter(r,u,a,q,f){
 const c=r.ctx,s=q.scale,low=simple(r),fall=a.type==='collapse';
 const brokenCore=fall&&u.nodes.some(n=>n.hp<=0&&n.x===a.x&&n.z===a.z);
 if(fall){
  const count=low?22:48;
  for(let i=0;i<count;i++){
   const angle=i*2.4+a.born,d=AEGIS.radius*(.26+(i*47%72)*.01)*(1+.23*f);
   const p=r.project(a.x+d*Math.cos(angle),a.z+d*Math.sin(angle),Math.max(0,(42+i*41%255)*(1-f*f)));
   if(!visible(r,p,34*s))continue;
   c.save();c.translate(p.x,p.y);c.rotate(angle+f*(i%3?2:-4));c.scale(s,s);
   box(c,-8,-4,17,7,'#6ce5ff8e');box(c,-8,-4,6,2,EDGE);box(c,5,1,4,3,ICE);c.restore();
  }
  oval(c,q.x,q.y,AEGIS.radius*s*(1-.8*f),AEGIS.radius*r.scale*.68*(1-.8*f),null,'#64e0ff94',2);
  if(!brokenCore)return;
 }else{
  oval(c,q.x,q.y,(51+f*136)*s,(29+f*75)*s,null,'#e8d6a6a8',2);
 }
 const count=low?8:17;
 for(let i=0;i<count;i++){
  const angle=i*2.4+(a.born%TAU),d=(31+f*(57+i*13%90))*(fall?1.38:1);
  const h=fall?59*(1-f)+(270+28*(i%12))*f*(1-f):12+32*f;
  const p=r.project(a.x+d*Math.cos(angle),a.z+d*Math.sin(angle)*.68,h);
  if(fall){
   c.save();c.translate(p.x,p.y);c.rotate(angle+(i%2?1:-1)*f*7);c.scale(s,s);
   box(c,-11,-5,22,10,DARK);box(c,-9,-4,16,5,i%3?BODY:LOW);
   box(c,-8,-4,7,2,i%3?BRIGHT:WARM);c.restore();
  }else{
   const k=(9+f*18)*s;
   box(c,p.x-k/2,p.y-k/2,k,k*.82,'#a69c838e');box(c,p.x-k*.35,p.y-k*.69,k*.68,k*.38,'#d7d0af6f');
  }
 }
}
function effects(r,u){
 const c=r.ctx;let budget=simple(r)?3:9;
 for(let i=u.pulses.length-1;i>=0;i--){
  const a=u.pulses[i],q=r.project(a);
  if(a.type==='rail')continue;
  const f=sat((u.age-a.born)/a.duration);
  if(!visible(r,q,(a.type==='collapse'?985:217)*q.scale)&&a.tx==null)continue;
  c.save();c.globalAlpha*=1-f;
  if(a.type==='burst'||a.type==='shield')impact(r,a,q,f,budget--<=0||!visible(r,q,170*q.scale));
  else if(a.type==='collapse'||a.type==='land')scatter(r,u,a,q,f);
  else if(a.tx!=null){
   const to=r.project(a.tx,a.tz,a.th);
   if(a.type==='claw')segment(c,q,to,'#ed8846',3*q.scale);
   else{
    segment(c,q,to,'#ffbc6499',2*q.scale);
    box(c,to.x-3,to.y-2,6,4,EDGE);
   }
  }
  c.restore();
 }
}
export function drawAegis(r,u){
 const show=ease((u.age-u.warning+.045)/.46)*ease((u.warning+AEGIS.duration-u.age)*1.7);
 const t=r.graphics?.motion===false?0:u.age;
 const rail=u.pulses.find(p=>p.type==='rail');
 for(const n of u.nodes){
  if(!n.landed)rigging(r,u,n);
  else if(n.hp&&show&&u.shield){
   const p=r.project(n),radius=AEGIS.radius*(1-(1-show)**3);
   if(visible(r,p,1.45*radius*p.scale))mesh(r,n,show,radius,1,t);
   const prev=u.nodes[n.index-1];
   if(prev?.hp)links(r,n,prev,t,show);
  }
 }
 for(const n of u.nodes)if(n.landed)station(r,u,n,rail&&rail.x===n.x&&rail.z===n.z?rail:null);
 effects(r,u);
}
export function aegisMiniature(c){
 c.save();c.translate(160,60);
 oval(c,0,-8,62,32,'#66d6e616','#56e7f3a0',1.5);
 oval(c,0,-14,57,32,null,'#65eaff63');
 c.scale(1.03,1.03);gear(c,1,true,1,0,0,1,3,0,-.09,0,false);c.restore();
}
