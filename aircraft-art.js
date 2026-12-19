import {aircraftMuzzle,GAU8_ARMOR_SPARK_SECONDS} from './air-support.js';
import {flashLight,sparkLight,exhaustLight} from './battle-lighting.js';
import {lightInk} from './light-settings.js';
import {TYPHOON_RULES} from './typhoon-cluster.js';
import {drawReferenceAircraft,drawReferenceAircraftShadow} from './reference-aircraft-art.js';
import {A10_SIZE_MULTIPLIER,FIXED_WING_SIZE_MULTIPLIER} from './reference-aircraft-layout.js';

const TEAM=['#73cedb','#e7a371'];
const px=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};

export function drawWz10Shadow(r,plane){
 if(!plane.visible)return null;
 const p=r.project(plane.x,plane.z),c=r.ctx,s=p.scale*2*WZ10_RULES.VISUAL_SCALE;
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.scale((plane.direction||1)*s,s*.58);
 c.globalAlpha=.14;c.fillStyle='#07181c';c.beginPath();
 for(const box of [[-33,-9,78,18],[45,-6,14,12],[-87,-4,54,8],[-9,-17,31,34],[-71,-2,146,4]])c.rect(...box);
 c.fill();c.restore();return {opacity:.14,parts:5};
}

const gau8Dust=[
 [-15,12,24],[-5,28,23],[8,20,26],[18,8,20],
];
const GAU8_DUST_HEIGHT_SCALE=1.5;
const gau8DustColors=['#b7a18a','#cbb597','#c4ad90','#ab9582'];

function drawA10ArmorSparks(r,contact,approach,age,seed){
 const {x,y,scale}=r.project(contact.x,contact.z,contact.h),margin=220*scale;
 if(x<-margin||x>r.width+margin||y<-margin||y>r.height+margin)return;
 const c=r.ctx,t=age/GAU8_ARMOR_SPARK_SECONDS,fade=(1-t)**.7;
 const ink=lightInk(r,'a10Spark',.38);
 flashLight(r,'a10Spark',{x,y,scale},82,Math.max(0,1-age/.17)**1.45);
 let lean=0;
 if(approach){
  // Project a short step toward the round's origin from the displayed contact.
  const step=32/(Math.hypot(approach.x,approach.z,approach.h)||1);
  const incoming=r.project(contact.x+approach.x*step,contact.z+approach.z*step,contact.h+approach.h*step);
  const side=incoming.x-x;
  lean=Math.atan2(side,Math.max(Math.abs(side)*1.9,y-incoming.y));
 }
 const point=(vx,vy,p)=>{
  const travel=p*(2-p);
  return {x:x+vx*scale*travel,y:y+scale*(vy*travel+54*p*p)};
 };
 c.save();
 for(let i=0;i<9;i++){
  const angle=lean+.20*Math.sin(seed+i*2.39996),reach=124+i%5*21;
  const vx=Math.sin(angle)*reach,vy=-Math.cos(angle)*reach;
  const tip=point(vx,vy,t),tail=point(vx,vy,Math.max(0,t-.29));
  sparkLight(r,'a10Spark',tail,tip,scale,fade,i);
  c.globalAlpha=fade*.73*ink;
  r.line(tail,tip,'#fa842d',4*scale);
  c.globalAlpha=fade*ink;
  r.line(tail,tip,i%3?'#ffcf74':'#fff5ce',2*scale);
  if(i%4===0)r.rect(tip.x-scale,tip.y-scale,2*scale,2*scale,'#fff8dc');
 }
 if(age<.08){
  c.globalAlpha=(1-age/.08)*ink;
  r.rect(x-11*scale,y-3*scale,22*scale,6*scale,'#ff9b40');
  r.rect(x-3*scale,y-18*scale,6*scale,29*scale,'#ffe4a1');
  r.rect(x-4*scale,y-4*scale,8*scale,8*scale,'#fff6d5');
 }
 c.restore();
}

/** A dust column rises behind fast-moving grit at each GAU-8 impact. */
export function drawA10CannonImpact(r,e){
 const age=e.duration-e.life,t=age/e.duration;
 if(t>=1||t<0)return;
 const seed=(e.sourceId??0)*2.39996;
 if(e.armorContact&&age<GAU8_ARMOR_SPARK_SECONDS)drawA10ArmorSparks(r,e.armorContact,e.armorApproach,age,seed);
 const {x,y,scale:s}=r.project(e.x,e.z,e.h),margin=128*s;
 if(x < -margin||x > r.width+margin||y < -margin||y > r.height+176*s)return;
 const c=r.ctx;
 const drift=Math.sin(seed),rise=1-(1-Math.min(1,age/.54))**2.6,fade=(1-t)**1.65;
 const plumeHeight=(1.25+drift*.27)*2.208;
 const particleStep=r.effectParticleStep?.()??1;
 const pixel=(dx,dy,w,h,color)=>r.rect(x+dx*s,y+dy*s,w*s,h*s,color);
 c.save();

 // A broad, low skirt stays near the ground while the brighter lobes lift.
 c.globalAlpha=.23*fade;
 pixel(-11-15*rise,-2-3*rise,22+32*rise,5+6*rise,'#382f2b');
 for(let i=0;i<gau8Dust.length;i+=particleStep){
  const [offset,height,width]=gau8Dust[i];
  const sway=drift*(3+i*2)*rise,dx=offset*(.27+rise)+sway,dy=(-2-height*rise*plumeHeight)*GAU8_DUST_HEIGHT_SCALE;
  const w=width*(.38+.76*rise),h=w*(i===1?.81:.64)*GAU8_DUST_HEIGHT_SCALE;
  c.globalAlpha=(.31+.22*rise)*fade;
  pixel(dx-w*.50,dy-h*.40,w,h*.77,'#53483e');
  pixel(dx-w*.32,dy-h*.61,w*.58,h*.48,'#53483e');
  c.globalAlpha=(.44+.26*rise)*fade;
  pixel(dx-w*.43,dy-h*.39,w*.76,h*.64,gau8DustColors[i]);
  pixel(dx-w*.32,dy-h*.61,w*.48,h*.42,gau8DustColors[i]);
  c.globalAlpha=.30*fade;
  pixel(dx-w*.23,dy-h*.53,w*.32,h*.16,'#ebd1a9');
 }

 // Pinpoint flashes cool into individual dirt chips well before the dust settles.
 if(age<.26){
  const travel=age/.26;
  if(!e.armorContact)flashLight(r,'a10Spark',{x,y,scale:s},e.blocked?46:31,Math.max(0,1-age/.115)*.78);
  for(let i=0;i<5;i+=particleStep){
   const angle=seed+i*2.39996;
   const dx=Math.cos(angle)*(13+i*6)*travel;
   const dy=Math.sin(angle)*(11+i*2)*travel-(9+i*3)*4*travel*(1-travel);
   c.globalAlpha=(1-travel)**.68;
   const hot=age<.10;
   if(hot&&!e.armorContact)c.globalAlpha*=lightInk(r,'a10Spark');
   pixel(dx,dy,i%2?2.7:3.5,hot?2:2.8,hot?(e.blocked?'#ffe4a0':'#ffd394'):'#826656');
  }
  if(age<.075){
   c.globalAlpha=(1-age/.075)*lightInk(r,'a10Spark');
   pixel(-5,-2,10,4,'#e6a15e');
   pixel(-2,-4,4,7,'#fff0ba');
  }
 }
 c.restore();
}

import {drawPacificVehicleSource} from './pacific-vehicle-art.js';
import {drawVehicleMuzzle} from './vehicle-art.js';
import {WZ10_HEAVY_MISSILE_SMOKE_RULES} from './missile-smoke.js';
import {WZ10_HEAVY_MISSILE_MOUNTS,WZ10_ROCKET_RACKS,WZ10_RULES,wz10CannonPose,wz10Muzzle,wz10VisibleRackIndex} from './wz10-support.js';

// Coordinates use the original transparent WZ10 PNG.
const wz10SourceMainHub=[794,255],wz10SourceTailHub=[1814,255];
const wz10SourceGun=[82,654,115,27];
const wz10SourceMainBlades=[[70,239,603,42],[920,239,713,42]];
const wz10SourceTailBlades=[
 [[1714,143],[1758,143],[1779,177],[1807,210],[1812,238],[1790,250],[1767,242],[1750,220],[1732,197],[1714,177]],
 [[1815,240],[1827,207],[1868,143],[1909,143],[1909,178],[1881,200],[1864,227],[1840,250]],
];
const wz10SourceTailHubMask=[[1800,232],[1828,232],[1828,241],[1839,241],[1839,269],[1828,269],[1828,281],
 [1800,281],[1800,270],[1790,270],[1790,241],[1800,241]];
const wz10SourceTailCuts=[
 [[1708,141],[1925,141],[1925,252],[1708,252]],
 [[1773,232],[1856,232],[1856,284],[1835,306],[1798,307],[1773,281]],
 [[1783,261],[1816,265],[1828,283],[1816,307],[1795,330],[1779,351],[1761,377],[1730,381],[1715,368],
  [1714,340],[1727,322],[1748,303],[1759,279]],
 [[1817,258],[1854,262],[1876,281],[1886,308],[1911,324],[1923,348],[1923,364],[1870,370],[1825,309]],
 [[1882,248],[1945,248],[1945,385],[1827,385],[1843,347],[1857,326],[1873,303],[1882,279]],
];
const wz10SourceRounds=[
 {nose:[723,566],crop:[713,532,303,62],outline:[[713,560],[723,560],[723,550],[741,550],[741,542],
  [809,542],[809,555],[821,555],[821,560],[945,560],[945,552],[953,552],[953,543],[959,543],[959,533],
  [1011,533],[1015,542],[1015,552],[1008,556],[1008,579],[1015,581],[1015,593],[954,593],[949,586],
  [739,586],[739,582],[725,582],[725,578],[713,578]]},
 {nose:[723,622],crop:[713,589,303,58],outline:[[713,613],[723,613],[723,605],[739,605],[739,598],
  [809,598],[809,609],[821,609],[821,614],[945,614],[945,607],[951,607],[951,600],[957,600],[957,590],
  [1011,590],[1015,600],[1015,609],[1008,613],[1008,631],[1015,635],[1015,646],[953,646],[949,639],
  [739,639],[739,634],[725,634],[725,628],[713,628]]},
];
const wz10SourceBodies=new WeakMap();

function wz10SourcePath(c,points){
 c.moveTo(...points[0]);
 for(const p of points.slice(1))c.lineTo(...p);
 c.closePath();
}

function wz10TailUnderpaint(c){
 // Restore only the footprint previously hidden by the blades.
 const plates=[
  ['#141818',[[1643,395],[1686,333],[1702,314],[1720,294],[1730,266],[1742,253],[1882,253],[1882,278],
   [1876,296],[1865,311],[1853,331],[1840,349],[1825,392]]],
  ['#363e34',[[1654,395],[1698,335],[1715,313],[1731,297],[1742,268],[1751,264],[1870,264],[1870,285],
   [1863,302],[1852,318],[1840,337],[1827,358],[1813,392]]],
  ['#4d5546',[[1678,358],[1702,329],[1723,307],[1735,293],[1744,274],[1755,264],[1783,264],
   [1761,287],[1741,314],[1715,341],[1695,359]]],
  ['#202921',[[1745,392],[1755,370],[1772,349],[1786,329],[1802,309],[1815,289],[1823,265],[1833,265],
   [1823,294],[1810,313],[1797,332],[1782,353],[1765,374],[1756,392]]],
 ];
 for(const [color,points] of plates){
  c.beginPath();wz10SourcePath(c,points);c.fillStyle=color;c.fill();
 }
}

function wz10RackUnderpaint(c){
 for(const {outline,crop:[x,y,w,h]} of wz10SourceRounds){
  c.save();c.beginPath();wz10SourcePath(c,outline);c.clip();c.clearRect(x,y,w,h);
  c.fillStyle='#30372f';c.fillRect(x,534,w,88);
  c.fillStyle='#2c332a';c.fillRect(x,622,w,10);
  c.fillStyle='#141718';c.fillRect(x,632,w,7);
  c.restore();
 }
}

function paintWz10Round(c,image,index,x,y){
 const source=wz10SourceRounds[Math.floor(index/2)],{nose,crop,outline}=source;
 c.save();c.translate(x-nose[0],y-nose[1]);
 if(image){
  c.beginPath();wz10SourcePath(c,outline);c.clip();
  c.drawImage(image,...crop,...crop);
 }else{
  c.fillStyle='#14191a';c.beginPath();wz10SourcePath(c,outline);c.fill();
  const [tx,ty]=nose;
  px(c,tx+2,ty-3,16,7,'#eee7ce');px(c,tx+13,ty-9,24,17,'#f2e9d6');
  px(c,tx+29,ty-13,253,27,'#cfc5ab');px(c,tx+42,ty-13,240,14,'#ece3ce');
  px(c,tx+29,ty-13,5,27,'#655d53');px(c,tx+227,ty-18,48,12,'#ded3b8');
  px(c,tx+242,ty-25,44,12,'#ede4cd');px(c,tx+242,ty+12,44,10,'#dcd1b7');
 }
 c.restore();
}

function wz10MountRail(c,x,y){
 for(const post of [115,194]){
  px(c,x+post,y-38,20,28,'#192020');px(c,x+post+4,y-33,11,18,'#797e77');
 }
 px(c,x+100,y-22,125,16,'#182020');px(c,x+104,y-19,116,9,'#737872');
}

function wz10SourceBody(image){
 if(wz10SourceBodies.has(image))return wz10SourceBodies.get(image);
 const width=image.naturalWidth,height=image.naturalHeight;
 const body=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):
  typeof document!=='undefined'?Object.assign(document.createElement('canvas'),{width,height}):null;
 if(!body)return null;
 const c=body.getContext('2d');
 if(!c)return null;
 c.drawImage(image,0,0);
 for(const bounds of wz10SourceMainBlades)c.clearRect(...bounds);
 c.clearRect(78,652,119,32);
 wz10RackUnderpaint(c);
 c.save();c.beginPath();
 for(const cut of wz10SourceTailCuts)wz10SourcePath(c,cut);
 c.clip();c.clearRect(1708,141,237,244);wz10TailUnderpaint(c);c.restore();
 wz10SourceBodies.set(image,body);
 return body;
}

function paintWz10Source(c,image,x,y,spin,mounted){
 const body=wz10SourceBody(image);
 if(!body){c.drawImage(image,x,y);return false;}
 c.save();c.translate(x,y);
 const [mx,my]=wz10SourceMainHub;
 for(let i=0;i<2;i++){
  const angle=spin+i*Math.PI/2,depth=Math.sin(angle);
  c.save();c.translate(mx,my);c.transform(Math.cos(angle),depth*.027,0,1,0,0);
  c.globalAlpha*=i===0?1:.70;
  for(const [bx,by,bw,bh] of wz10SourceMainBlades)c.drawImage(image,bx,by,bw,bh,bx-mx,by-my,bw,bh);
  c.restore();
 }
 c.drawImage(body,0,0);
 for(const {mountIndex} of mounted)paintWz10Round(c,image,mountIndex,...WZ10_HEAVY_MISSILE_MOUNTS[mountIndex]);
 const [tx,ty]=wz10SourceTailHub;
 for(let i=0;i<2;i++){
  c.save();c.translate(tx,ty);c.rotate(spin*1.55+i*Math.PI);c.translate(-tx,-ty);
  c.beginPath();
  for(const blade of wz10SourceTailBlades)wz10SourcePath(c,blade);
  c.clip();c.drawImage(image,1714,143,196,109,1714,143,196,109);c.restore();
 }
 c.save();c.beginPath();wz10SourcePath(c,wz10SourceTailHubMask);c.clip();
 c.drawImage(image,1788,231,54,52,1788,231,54,52);c.restore();c.restore();
 return true;
}

// Raster spans keep the fallback outline and flat color blocks crisp at every zoom.
const wz10Pixels=[];
const wz10Face=(color,points)=>{
 const top=Math.min(...points.map(p=>p[1])),bottom=Math.max(...points.map(p=>p[1]));
 for(let y=top;y<bottom;y++){
  const scan=y+.5,cuts=[];
  for(let j=points.length-1,i=0;i<points.length;j=i++){
   const [ax,ay]=points[j],[bx,by]=points[i];
   if((ay>scan)!==(by>scan))cuts.push(ax+(bx-ax)*(scan-ay)/(by-ay));
  }
  cuts.sort((a,b)=>a-b);
  for(let i=0;i<cuts.length;i+=2){
   const x=Math.round(cuts[i]),width=Math.round(cuts[i+1])-x;
   if(width>0)wz10Pixels.push([x,y,width,1,color]);
  }
 }
};
const wz10Block=(color,x,y,w,h)=>wz10Pixels.push([x,y,w,h,color]);
const WZ10_INK='#151e20',WZ10_LOW='#30392f',WZ10_SKIN='#465043',WZ10_LIGHT='#586353',WZ10_RIM='#707a66';

// Raised tail fin, tapered boom and flat lateral stabilizer.
wz10Face(WZ10_INK,[[-89,-16],[-84,-19],[-79,-18],[-72,-12],[-66,-4],[-32,-3],[-21,0],[-25,13],[-63,11],[-75,12],[-82,10],[-87,6],[-89,2],[-87,-3],[-90,-13]]);
wz10Face(WZ10_SKIN,[[-88,-16],[-83,-17],[-75,-13],[-68,-5],[-68,2],[-85,3],[-84,-4]]);
wz10Face(WZ10_LIGHT,[[-86,-15],[-82,-16],[-72,-7],[-67,-3],[-72,-3],[-81,-11]]);
wz10Face(WZ10_LOW,[[-86,1],[-66,-2],[-34,-2],[-23,1],[-27,11],[-66,9],[-75,10],[-82,8]]);
wz10Face(WZ10_SKIN,[[-87,1],[-66,-1],[-37,-1],[-25,1],[-27,6],[-67,6],[-80,4]]);
wz10Face(WZ10_LIGHT,[[-84,1],[-55,-1],[-35,-1],[-25,1],[-33,2],[-65,2]]);
wz10Face(WZ10_INK,[[-89,2],[-72,2],[-70,4],[-78,6],[-89,5]]);
wz10Face(WZ10_RIM,[[-87,3],[-72,3],[-75,4],[-86,4]]);
wz10Block(WZ10_INK,-58,-5,3,5);wz10Block(WZ10_LIGHT,-57,-5,1,4);
wz10Block('#6e4338',-79,6,5,1);wz10Block('#a05c42',-76,6,2,1);
wz10Block(WZ10_INK,-61,4,4,2);wz10Block(WZ10_LIGHT,-60,4,2,1);

// The two small wheels sit on angled struts beneath the nose and tail.
for(const [ax,ay,x,y] of [[28,12,22,23],[-68,8,-76,21]]){
 const radius=x>0?4:3;
 wz10Face(WZ10_INK,[[ax-2,ay],[ax+1,ay],[x+2,y-3],[x+2,y],[x-2,y],[x-2,y-4]]);
 wz10Face(WZ10_RIM,[[ax,ay+1],[ax+1,ay+1],[x+1,y-3],[x-1,y-3]]);
 wz10Face(WZ10_INK,[[x-2,y-radius],[x+2,y-radius],[x+radius,y-2],[x+radius,y+2],
  [x+2,y+radius],[x-2,y+radius],[x-radius,y+2],[x-radius,y-2]]);
 wz10Block('#50594d',x-2,y-radius+1,4,2);wz10Block('#444a41',x-2,y-1,4,3);
 wz10Block('#a3a491',x-1,y-1,2,2);wz10Block('#383e36',x,y,1,1);
}

// The angular belly and its stepped tandem cockpit follow the supplied side view.
wz10Face(WZ10_INK,[[-35,-2],[-28,-5],[-22,-7],[-12,-8],[-5,-10],[-5,-13],[12,-13],[14,-11],[25,-10],[33,-5],[40,-4],[46,1],[52,5],[58,6],[58,14],[52,17],[15,17],[-12,17],[-33,12]]);
wz10Face(WZ10_SKIN,[[-33,0],[-26,-4],[-12,-7],[-4,-9],[13,-11],[24,-9],[33,-4],[40,-3],[45,2],[52,6],[57,7],[57,13],[51,15],[-11,16],[-32,11]]);
wz10Face(WZ10_LIGHT,[[-24,-4],[-10,-7],[12,-11],[23,-9],[31,-5],[39,-3],[43,0],[39,1],[28,-3],[10,-6],[-10,-4]]);
wz10Face(WZ10_LOW,[[-32,7],[-16,8],[11,8],[27,9],[43,9],[53,7],[57,8],[57,13],[51,15],[-13,16],[-32,11]]);
wz10Face('#3b4639',[[-32,4],[-9,5],[11,5],[29,6],[42,7],[54,7],[49,9],[37,10],[11,8],[-11,8],[-31,7]]);
wz10Block(WZ10_INK,-6,-14,18,4);wz10Block(WZ10_LIGHT,-5,-13,16,2);wz10Block(WZ10_RIM,-4,-13,13,1);
wz10Face(WZ10_INK,[[10,-9],[17,-11],[24,-9],[30,-6],[29,-3],[21,1],[16,2],[13,0]]);
wz10Face('#8db4a1',[[12,-8],[17,-10],[23,-8],[28,-6],[28,-4],[20,0],[16,0]]);
wz10Face('#aacea7',[[13,-8],[17,-9],[23,-7],[20,-6],[14,-7]]);
wz10Face('#507769',[[15,-1],[21,-1],[27,-4],[26,-3],[20,0],[16,1]]);
wz10Face(WZ10_INK,[[27,-3],[33,-5],[40,-3],[45,2],[44,5],[35,9],[30,7]]);
wz10Face('#88ae9a',[[29,-2],[33,-4],[39,-2],[44,2],[43,4],[35,7],[31,6]]);
wz10Face('#a6c7ad',[[30,-2],[33,-3],[39,-1],[41,1],[37,0],[32,-1]]);
wz10Face('#4d7769',[[32,6],[35,6],[42,3],[42,4],[36,8],[33,7]]);
wz10Block(WZ10_RIM,33,-5,1,1);wz10Block(WZ10_RIM,20,-10,1,1);
wz10Face(WZ10_INK,[[32,-4],[35,-8],[35,-6],[34,-4]]);
wz10Face(WZ10_INK,[[24,-8],[27,-12],[27,-11],[26,-8]]);

// A dark upper engine pod has a capped exhaust, side access panel and lighter crown.
wz10Face(WZ10_INK,[[-31,-1],[-25,-5],[-14,-8],[-5,-8],[8,-6],[15,-3],[14,0],[9,2],[-6,4],[-21,3],[-29,2]]);
wz10Face('#424c40',[[-29,-1],[-23,-5],[-14,-7],[-5,-7],[8,-5],[13,-3],[13,0],[8,1],[-7,3],[-21,3],[-28,1]]);
wz10Face(WZ10_LIGHT,[[-27,-3],[-14,-7],[-5,-7],[7,-5],[10,-4],[-5,-5],[-19,-3]]);
wz10Face(WZ10_LOW,[[-28,0],[-19,1],[-7,2],[11,0],[7,2],[-8,4],[-22,3]]);
wz10Block(WZ10_INK,-31,-4,5,6);wz10Block('#666953',-30,-4,3,5);wz10Block('#787a62',-29,-4,1,4);
wz10Block(WZ10_INK,-9,-4,5,5);wz10Block(WZ10_SKIN,-8,-3,4,3);wz10Block(WZ10_LIGHT,-8,-3,3,1);
wz10Block('#2a342d',-24,-4,1,5);wz10Block(WZ10_RIM,-22,-3,1,1);
wz10Block(WZ10_INK,-18,-1,3,2);wz10Block(WZ10_LIGHT,-17,-1,1,1);
for(const [x,y] of [[-24,6],[-15,8],[-2,6],[19,7],[27,9],[39,11],[48,10]]){
 wz10Block(WZ10_INK,x,y,2,2);wz10Block(WZ10_LIGHT,x,y,1,1);
}
for(const [x,y] of [[-24,10],[-15,12],[14,12],[36,13]]){
 wz10Block(WZ10_INK,x,y,4,2);wz10Block(WZ10_SKIN,x+1,y,2,1);
}
// Reference fuselage markings are small, muted color blocks at game scale.
wz10Block('#92513d',-31,5,8,2);wz10Block('#bfa35e',-29,5,3,1);wz10Block('#bf8151',-28,4,1,3);
wz10Block('#40483b',-53,3,8,1);wz10Block('#747a65',-52,3,2,1);wz10Block('#747a65',-49,3,2,1);wz10Block('#747a65',-46,3,1,1);

// Side stub wing and pylons, forward optic ball and underslung chin cannon.
wz10Face(WZ10_INK,[[-10,5],[-6,3],[9,3],[16,5],[17,7],[12,9],[-6,9],[-12,8]]);
wz10Face(WZ10_LIGHT,[[-8,5],[-5,4],[8,4],[15,6],[12,7],[-7,7]]);
wz10Block(WZ10_LOW,-6,7,18,1);wz10Block(WZ10_INK,-6,8,3,9);wz10Block(WZ10_INK,6,8,3,9);
wz10Block(WZ10_RIM,-5,8,1,4);wz10Block(WZ10_RIM,7,8,1,4);
wz10Block(WZ10_INK,51,9,8,6);wz10Block(WZ10_INK,53,8,5,8);wz10Block(WZ10_SKIN,52,10,6,4);
wz10Block(WZ10_LIGHT,53,10,4,1);wz10Block('#1f332d',55,11,3,3);wz10Block('#6d8170',56,11,1,1);
wz10Face(WZ10_INK,[[43,15],[50,15],[53,17],[57,17],[58,20],[56,22],[44,22],[42,20]]);
wz10Face(WZ10_SKIN,[[44,16],[49,16],[52,18],[56,18],[56,20],[44,20]]);
wz10Block(WZ10_LIGHT,45,17,6,1);
for(const [x,y] of [[-47,2],[-19,11],[0,11],[24,11],[43,12]]){
 wz10Block(WZ10_INK,x,y,6,3);wz10Block(WZ10_RIM,x+1,y+1,4,1);
}
wz10Block('#bac2ac',33,-4,4,1);wz10Block('#2e3730',6,14,13,1);

// Compose once at native resolution so fractional camera zooms cannot introduce seams.
const wz10BodyX=-91,wz10BodyY=-20;
const wz10Body=typeof OffscreenCanvas==='function'?new OffscreenCanvas(160,49):null;
if(wz10Body){
 const ctx=wz10Body.getContext('2d');
 for(const [x,y,w,h,color] of wz10Pixels)px(ctx,x-wz10BodyX,y-wz10BodyY,w,h,color);
}

function wz10Blade(c,x,y,tipX,tipY,thickness,color){
 const endX=Math.round(tipX),endY=Math.round(tipY);
 const dx=endX-x,dy=endY-y,steps=Math.max(1,Math.abs(dx),Math.abs(dy));
 let firstX=x,lastX=x,row=y;
 for(let i=1;i<=steps;i++){
  const nextX=Math.round(x+dx*i/steps),nextY=Math.round(y+dy*i/steps);
  if(row!==nextY){
   px(c,Math.min(firstX,lastX),row,Math.abs(lastX-firstX)+1,thickness,color);
   firstX=nextX;row=nextY;
  }
  lastX=nextX;
 }
 px(c,Math.min(firstX,lastX),row,Math.abs(lastX-firstX)+1,thickness,color);
}

/** Left and right passes share the same pixel profile and the combat muzzle anchors. */
export function drawWz10(r,plane){
 if(!plane.visible)return null;
 const projection=r.project(plane.x,plane.z,plane.h),p={...projection,scale:projection.scale*WZ10_RULES.VISUAL_SCALE};
 const c=r.ctx,facing=plane.direction||1,s=p.scale*2;
 const spin=plane.rotorPhase??(r.clock??0)*52,tailSpin=spin*1.55;
 const x=r.snap(p.x),y=r.snap(p.y);
 const cannon=wz10CannonPose(plane),muzzle=cannon.muzzle;
 const missileMounts=[wz10Muzzle(plane,'rocket',0),wz10Muzzle(plane,'rocket',1)];
 const heavyMissileMounts=WZ10_HEAVY_MISSILE_MOUNTS.map((_,index)=>wz10Muzzle(plane,'heavyMissile',index));
 const heavyTips=heavyMissileMounts.map(({x,z,h})=>r.project(x,z,h));
 const visibleRack=wz10VisibleRackIndex(facing);
 const visibleMounts=[visibleRack,visibleRack+2].map(mountIndex=>({mountIndex,rack:WZ10_ROCKET_RACKS[visibleRack],tip:heavyTips[mountIndex]}));
 const mounted=visibleMounts.filter(({mountIndex})=>!(plane.heavyMissileSlotsFired??[]).includes(mountIndex));
 const ordnance={visibleMissiles:mounted.length,missileMounts,heavyMissileMounts,mountedMissiles:mounted};
 let sourceRotors=false;
 const source=drawPacificVehicleSource(r,'WZ10',p,facing,(ctx,image,x,y)=>{
  sourceRotors=paintWz10Source(ctx,image,x,y,spin,mounted);
 });
 if(source){
  const barrel=drawWz10Cannon(r,cannon,sourceRotors?r.assets.pacificVehicleSources.WZ10:null);
  const cues=drawWz10WeaponCues(r,plane,barrel,source.rocketTips,heavyTips);
  return {...source,...barrel,...cues,...ordnance,model:'wz10',windows:2,pylons:2,landingWheels:2,muzzle,
   sourceRotors,mainRotorAngle:spin,tailRotorAngle:tailSpin};
 }
 const projectedMounts=missileMounts.map(({x,z,h})=>r.project(x,z,h));
 const toSprite=point=>({x:Math.round((point.x-x)/(facing*s)),y:Math.round((point.y-y)/s)});
 const q=(x,y,w,h,color)=>px(c,x,y,w,h,color);

 c.save();c.translate(x,y);c.scale(facing*s,s);
 if(wz10Body){c.imageSmoothingEnabled=false;c.drawImage(wz10Body,wz10BodyX,wz10BodyY);}
 else for(const [x,y,w,h,color] of wz10Pixels)q(x,y,w,h,color);

 for(const {mountIndex,tip} of visibleMounts){
  const at=toSprite(tip);
  c.save();c.translate(at.x,at.y);c.scale(-.09,.09);
  wz10MountRail(c,0,0);
  if(mounted.some(slot=>slot.mountIndex===mountIndex))paintWz10Round(c,null,mountIndex,0,0);
  c.restore();
 }

 q(2,-17,7,5,WZ10_INK);q(3,-16,5,3,WZ10_RIM);q(4,-19,4,6,WZ10_SKIN);
 // End-on blades shorten with rotation. The faded sweep guides the eye at speed.
 c.globalAlpha=.18;q(-69,-18,145,2,'#a1af9c');c.globalAlpha=1;
 for(let i=0;i<4;i++){
  const angle=spin+i*Math.PI/2,depth=Math.sin(angle);
  wz10Blade(c,5,-18,5+Math.cos(angle)*73,-18+depth*2,1,depth<0?'#7b8979':'#283637');
 }
 q(0,-18,11,2,WZ10_RIM);q(3,-19,5,2,WZ10_INK);q(4,-19,3,1,WZ10_LIGHT);
 for(let i=0;i<4;i++){
  const angle=tailSpin+i*Math.PI/2,dx=Math.cos(angle),dy=Math.sin(angle);
  wz10Blade(c,-86,-17,-86+dx*13,-17+dy*12,2,WZ10_INK);
  wz10Blade(c,-85,-17,-85+dx*12,-17+dy*11,1,i%2?'#657364':'#515d53');
 }
 q(-88,-19,4,4,WZ10_INK);q(-87,-18,2,2,'#869083');
 c.restore();

 const barrel=drawWz10Cannon(r,cannon),cues=drawWz10WeaponCues(r,plane,barrel,projectedMounts,heavyTips);
 return {...barrel,...cues,...ordnance,model:'wz10',pixelProfile:true,mainRotorAngle:spin,tailRotorAngle:tailSpin,
  windows:2,pylons:2,landingWheels:2,muzzle};
}

function drawWz10Cannon(r,{pivot,muzzle},image){
 const c=r.ctx,cannonPivot=r.project(pivot.x,pivot.z,pivot.h),cannonTip=r.project(muzzle.x,muzzle.z,muzzle.h);
 const dx=cannonTip.x-cannonPivot.x,dy=cannonTip.y-cannonPivot.y;
 const cannonAngle=Math.atan2(dy,dx),length=Math.hypot(dx,dy),s=cannonPivot.scale;
 c.save();c.translate(cannonPivot.x,cannonPivot.y);c.rotate(cannonAngle);
 c.scale(1,dx<0?-1:1);
 const q=(...args)=>px(c,...args);
 q(-7*s,-5*s,16*s,10*s,'#181e1e');
 q(-5*s,-4*s,12*s,7*s,'#424c40');q(-4*s,-4*s,9*s,2*s,'#616c5c');
 if(image){
  const artScale=s*.18*WZ10_RULES.VISUAL_SCALE,[sx,sy,sw,sh]=wz10SourceGun;
  c.save();c.translate(length,0);c.scale(-1,1);c.imageSmoothingEnabled=false;
  c.drawImage(image,sx,sy,sw,sh,0,-12*artScale,length*sw/136,sh*artScale);c.restore();
 }else{
  q(3*s,-2*s,Math.max(s,length-3*s),4*s,'#181e1e');q(6*s,-1*s,Math.max(s,length-8*s),2*s,'#666c60');
  q(length-8*s,-4*s,8*s,8*s,'#242c2d');q(length-6*s,-2*s,5*s,4*s,'#84897c');
 }
 c.restore();
 return {cannonPivot,cannonTip,cannonAngle};
}

function drawWz10WeaponCues(r,plane,{cannonTip,cannonAngle},rocketTips,heavyTips){
 const now=r.game?.time??0,rapidFlashSeconds=.065;
 const cannonAge=now-plane.lastCannonShotAt;
 let cannonFlash=null;
 if(cannonAge>=0&&cannonAge<rapidFlashSeconds){
  cannonFlash={tip:cannonTip,angle:cannonAngle};
  drawVehicleMuzzle(r,{...wz10Muzzle(plane),type:'cannonMuzzle',weapon:'BMPTAutocannon',
   duration:rapidFlashSeconds,life:rapidFlashSeconds-cannonAge},{...cannonTip,angle:cannonAngle});
 }
 const rocketFlash=drawWz10RackFlash(r,plane.lastRocketLaunch,rocketTips,now);
 const heavyMissileFlash=drawWz10RackFlash(r,plane.lastHeavyMissileLaunch,heavyTips,now,true);
 return {cannonFlash,rocketFlash,heavyMissileFlash};
}

function drawWz10RackFlash(r,launch,tips,now,heavy=false){
 if(!launch)return null;
 const age=now-launch.at,duration=heavy?.23:.13;
 const mountIndex=heavy&&Number.isInteger(launch.mountIndex)?launch.mountIndex:WZ10_ROCKET_RACKS.indexOf(launch.rack);
 const tip=tips[mountIndex];
 if(!tip||age<0||age>=duration)return null;
 const target=r.project(launch.target.x,launch.target.z,0);
 const angle=Math.atan2(target.y-tip.y,target.x-tip.x),remaining=1-age/duration;
 flashLight(r,'muzzleLight',tip,heavy?88:67,remaining);
 const length=(26+26*remaining)*(heavy?1.2:1),scale=Math.max(.52,tip.scale)*(heavy?1.24:1),c=r.ctx;
 const q=(...args)=>px(c,...args);
 c.save();c.translate(r.snap(tip.x),r.snap(tip.y));c.rotate(angle);c.scale(scale,scale);
 // Hot core, stepped orange envelope, and drifting embers feather the edge of the flash.
 const ink=lightInk(r,'muzzleLight');
 c.globalAlpha=.4*remaining*ink;
 q(-14,-8,length*.69,16,'#f47a3f');q(-6,-13,27,26,'#e25b32');q(20,-5,length-15,10,'#f47a3f');
 c.globalAlpha=.96*Math.sqrt(remaining)*ink;
 q(-10,-4,length*.74,8,'#ff9a48');q(-4,-8,23,16,'#ffb252');q(15,-2,length-9,4,'#ffca68');
 q(-6,-2,length*.7,4,'#fff4b3');q(-1,-6,13,12,'#ffe18a');q(1,-2,18,4,'#fffcea');
 if(heavy){q(-10,-2,length*.64,4,'#a4e5ff');q(-9,-1,length*.70,2,'#f1fffc');}
 for(const [along,across,size] of [[.46,-12,3],[.57,9,2],[.78,-7,2],[.93,5,2],[1.09,-4,2]]){
  const drift=1-remaining;
  q(length*along+24*drift,across*(1+.78*drift),size*2,size,across<0?'#ffd579':'#ffa655');
 }
 c.restore();
 return {rack:launch.rack,tip,angle,...(heavy?{mountIndex}:{})};
}

export function drawWz10Rocket(r,rocket){
 const c=r.ctx,tip=r.project(rocket.x,rocket.z,rocket.h),prev=r.project(rocket.prevX,rocket.prevZ,rocket.prevH);
 const target=r.project(rocket.targetX??rocket.x,rocket.targetZ??rocket.z,0);
 const moving=Math.hypot(tip.x-prev.x,tip.y-prev.y)>1e-6;
 if(rocket.kind==='heavyMissile'){
  const guided=Number.isFinite(rocket.dh);
  const ahead=guided?r.project(rocket.x+rocket.dx*32,rocket.z+rocket.dz*32,rocket.h+rocket.dh*32):target;
  const angle=guided||!moving?Math.atan2(ahead.y-tip.y,ahead.x-tip.x):Math.atan2(tip.y-prev.y,tip.x-prev.x);
  return drawWz10HeavyMissile(r,rocket,tip,angle);
 }
 const angle=moving?Math.atan2(tip.y-prev.y,tip.x-prev.x):Math.atan2(target.y-tip.y,target.x-tip.x);
 const s=Math.max(.48,tip.scale),flicker=((Math.floor((rocket.age??0)*68)+(rocket.id??0))%3)*4,flame=37+flicker;
 const ink=lightInk(r,'exhaustLight',0);
 exhaustLight(r,tip,angle,34*s,38*s);
 c.save();c.translate(r.snap(tip.x),r.snap(tip.y));c.rotate(angle);c.scale(s,s);
 const q=(...args)=>px(c,...args);
 c.globalAlpha=.31*ink;q(-flame-17,-7,flame,14,'#fb622a');
 c.globalAlpha=.92*ink;q(-flame-16,-3,flame+2,6,'#f57d36');
 q(-flame-7,-2,flame-5,4,'#ffbc60');q(-flame*.63-11,-1,flame*.63,2,'#fff2ab');
 c.globalAlpha=1;q(-22,-4,25,8,'#263232');q(-20,-3,21,6,'#7e877b');
 q(-18,-2,17,1,'#c3c6a9');q(-19,-6,5,2,'#89938a');q(-19,4,5,2,'#76847c');
 q(-6,-3,3,6,'#c49560');q(-2,-2,5,4,'#e0dfc0');q(3,-1,3,2,'#eee9cc');
 c.restore();
 return {screenTip:tip,flameLength:flame,angle};
}

function drawWz10HeavyMissile(r,missile,tip,angle){
 const c=r.ctx,s=tip.scale,pulse=(Math.floor((missile.age??0)*56)+(missile.id??0))%4,flame=106+pulse*6;
 const rear=-WZ10_HEAVY_MISSILE_SMOKE_RULES.NOZZLE_OFFSET;
 const ink=lightInk(r,'exhaustLight',0);
 exhaustLight(r,tip,angle,(29-rear)*s,76*s);
 c.save();c.translate(r.snap(tip.x),r.snap(tip.y));c.rotate(angle);c.scale(s,s);
 const q=(...args)=>px(c,...args),plume=(ratio,width,color)=>q(rear-flame*ratio,-width/2,flame*ratio+4,width,color);
 c.globalAlpha=.28*ink;plume(.71,29,'#ef6334');plume(.94,17,'#f17935');
 c.globalAlpha=.60*ink;plume(.89,15,'#f59646');plume(1,6,'#e67142');
 c.globalAlpha=.93*ink;plume(.75,11,'#ffb653');plume(.81,5,'#ffe499');
 c.globalAlpha=ink;plume(.57,9,'#8ae1fa');plume(.63,4,'#d8f9ff');plume(.38,3,'#fbfff3');
 for(let i=0;i<5;i++){
  const along=.14+i*.13,at=rear-flame*along,spread=7+i*1.7;
  c.globalAlpha=(.80-i*.11)*ink;
  q(at-3,-spread,6,spread*2,i<2?'#a0eeff':'#ffb56a');
  q(at+3,-spread*.55,6,spread*1.1,'#fff3ba');
  q(at-pulse*3,spread+2,4,2,i%2?'#ff9e50':'#dfdfc3');
  q(at+3,-spread-4,3,2,'#ffd987');
 }
 c.globalAlpha=1;
 const image=r.assets?.pacificVehicleSources?.WZ10;
 const size=.18*WZ10_RULES.VISUAL_SCALE;
 const mountIndex=WZ10_HEAVY_MISSILE_MOUNTS[missile.mountIndex]?missile.mountIndex:0;
 c.imageSmoothingEnabled=false;c.scale(-size,size);
 paintWz10Round(c,image,mountIndex,0,0);
 c.restore();
 return {screenTip:tip,flameLength:flame,angle,heavy:true,mountIndex,sourceBody:!!image};
}

/** Draw before ground units: a faint aircraft outline, never an opaque box. */
export function drawA10Shadow(r,plane){
 if(!plane.visible)return null;
 if(r.assets?.referenceAircraftSources?.a10)return drawReferenceAircraftShadow(r,plane,'a10');
 const c=r.ctx,p=r.project(plane.x,plane.z,0),s=p.scale*2*FIXED_WING_SIZE_MULTIPLIER*A10_SIZE_MULTIPLIER;
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.scale((plane.direction||1)*s,s*.68);c.rotate(plane.bank||0);c.globalAlpha=.13;c.fillStyle='#07171d';c.beginPath();
 const parts=[[-68,-8,124,16],[56,-5,12,10],[68,-2,4,4],[-27,-47,42,94],[-20,-85,29,38],[-20,47,29,38],[-67,-30,25,60],[-51,-23,42,13],[-51,12,42,13]];
 for(const part of parts)c.rect(...part);
 // One fill keeps intersecting fuselage/wing sections at the same opacity.
 c.fill();c.restore();return {opacity:.13,parts:parts.length};
}

const dustSilhouette=[[-.52,.20],[-.58,-.06],[-.43,-.06],[-.39,-.31],[-.24,-.31],
 [-.24,-.47],[.11,-.47],[.11,-.37],[.32,-.37],[.32,-.22],[.52,-.22],[.58,.06],
 [.45,.06],[.45,.28],[.22,.28],[.22,.44],[-.30,.44],[-.30,.28],[-.52,.28]];
const dustFace=[[-.42,-.05],[-.27,-.05],[-.24,-.24],[-.10,-.24],[-.10,-.36],[.14,-.36],
 [.14,-.24],[.33,-.24],[.33,-.12],[.43,-.12],[.43,.06],[.16,.06],[.16,.20],[-.30,.20],[-.30,.12],[-.42,.12]];
const clusterDustColors=['#bd9572','#a17c65','#8c6b60'];
const clusterSmokeColors=['#3b4140','#4a4a46','#5b5350'];
const clusterFireColors=['#ffcf69','#ffae4f','#ee7441'];

function clusterLobe(r,x,y,width,height,shadow,light){
 const shape=points=>points.map(([dx,dy])=>({x:x+dx*width,y:y+dy*height}));
 r.poly(shape(dustSilhouette),shadow);
 r.poly(shape(dustFace),light);
}

/** Draw at the resolved impact point. ID-seeded shapes stay stable across frame rates. */
export function drawTyphoonClusterBlast(r,e){
 const aerial=e.type==='typhoonClusterBurst',duration=e.duration??(aerial?.42:.38);
 const progress=Math.min(1,Math.max(0,1-(e.life??duration)/duration));
 const info={aerial,progress,shockSegments:0,flashCells:0,fireLobes:0,dustPuffs:0,smokePuffs:0,embers:0,fragments:0};
 if(progress>=1)return info;
 const {x,z}=e,h=e.h??0,radius=e.radius??(aerial?84:TYPHOON_RULES.BOMBLET_RADIUS);
 const c=r.ctx,p=r.project(x,z,h),s=p.scale,phase=1-progress;
 const advance=1-phase**2.6,heat=phase**1.4,turn=(e.sourceId??0)*2.39996;
 flashLight(r,'blastLight',p,Math.min(105,radius*.84),phase**3);
 const point=(dx,dz,dy=0)=>r.project(x+dx,z+dz,h+dy);
 const pixel=(cx,cy,w,hh,color)=>r.rect(cx-w*s/2,cy-hh*s/2,w*s,hh*s,color);
 c.save();

 if(!aerial){
  // Flatten the pressure front onto the field and leave gaps behind its dust.
  const shockRadius=radius*(.12+.86*advance),shockFade=Math.max(0,1-progress/.73);
  const segments=24,ring=(i,ratio=1)=>{
   const theta=i*Math.PI*2/segments+turn,reach=shockRadius*ratio*(1+.035*Math.sin(i*1.67+turn));
   return point(Math.cos(theta)*reach,Math.sin(theta)*reach);
  };
  c.globalAlpha=phase*.27;
  r.poly(Array.from({length:12},(_,i)=>{
   const theta=i*Math.PI/6,reach=radius*(.18+.09*advance)*(.84+.16*Math.sin(i*3.8+turn));
   return point(Math.cos(theta)*reach,Math.sin(theta)*reach,1);
  }),'#211e1c');
  if(shockFade>0)for(let i=0;i<segments;i++){
   if(i%5===3)continue;
   const a=ring(i),b=ring(i+1);
   c.globalAlpha=shockFade*.66;r.line(a,b,i%3===1?'#ffce8b':'#cb9163',Math.max(1,2.4*s));
   if(i%2===0){c.globalAlpha=shockFade*.30;r.line(ring(i+.12,.88),ring(i+.82,.88),'#ac7d5d',Math.max(1,5*s));}
   info.shockSegments++;
  }
 }

 // Spread dust at ground level and build the cooler column from separate lobes.
 if(!aerial)for(let i=0;i<8;i++){
  const theta=turn+i*Math.PI/4,reach=radius*(.07+advance*(.16+(i%3)*.05)),height=(3+(i%3)*4)*advance;
  const q=point(Math.cos(theta)*reach,Math.sin(theta)*reach,height);
  const size=(19+(i%4)*6)*(1+advance*.75)*q.scale;
  c.globalAlpha=(.28+.48*advance)*phase;
  clusterLobe(r,q.x,q.y,size,size*.55,'#4e4038',clusterDustColors[i%3]);info.dustPuffs++;
 }
 for(let i=0;i<(aerial?4:6);i++){
  const delayed=Math.max(0,progress-i*.035),rise=1-(1-delayed)**2;
  const theta=turn+i*2.39996,reach=(aerial?14:24)*rise;
  const q=point(Math.cos(theta)*reach,Math.sin(theta)*reach,(aerial?20:39)*rise+(i%3)*8*advance);
  const size=(aerial?14:20)+(i%3)*6+rise*17;
  c.globalAlpha=phase**.8*(aerial?.48:.76)*Math.min(1,progress*5.2);
  clusterLobe(r,q.x,q.y,size*q.scale,size*q.scale*.87,'#272a29',clusterSmokeColors[i%3]);info.smokePuffs++;
 }

 // The hot shell of the fireball outlives its brief central white flash.
 const fireFade=Math.max(0,1-progress/(aerial?.48:.72));
 if(fireFade>0){
  const spread=aerial?21:radius*.15;
  for(let i=0;i<(aerial?4:7);i++){
   const theta=turn+i*2.39996,reach=(.22+.78*advance)*spread;
   const q=point(Math.cos(theta)*reach,Math.sin(theta)*reach*.7,(aerial?5:10)+(i%3)*10*advance);
   const size=((aerial?14:19)+(i%3)*5)*(1+advance*.67)*q.scale;
   c.globalAlpha=fireFade**.62;
   clusterLobe(r,q.x,q.y,size,size*(aerial?.84:1.10),progress<.24?'#d95431':'#a4422f',clusterFireColors[i%3]);
   info.fireLobes++;
  }
  const flash=Math.max(0,1-progress/.23);
  if(flash>0){
   c.globalAlpha=flash*.9;
   const width=(aerial?26:39)*(1+advance*.42),y=p.y-(aerial?0:12)*s;
   pixel(p.x,y,width,width*.37,'#ffd478');
   pixel(p.x,y,width*.60,width*.53,'#fff0b5');
   pixel(p.x,y-s*2,width*.38,width*.23,'#fff9e9');
   pixel(p.x-width*s*.19,y-width*s*.20,width*.21,width*.13,'#fff7d7');
   info.flashCells=4;
  }
 }

 // Hot fragments have a short streak and cool into darker falling fragments.
 for(let i=0;i<(aerial?11:15);i++){
  const theta=turn+i*2.39996,velocity=(aerial?47:radius*.41)+(i%6)*(aerial?6:10);
  const rise=aerial?16+i%4*8:29+i%5*10;
  const sample=t=>{
   const reach=5+velocity*(1-(1-t)**1.5),height=aerial?rise*t-30*t*t:3+4*rise*t*(1-t);
   return point(Math.cos(theta)*reach,Math.sin(theta)*reach*.82,height);
  };
  const head=sample(progress),tail=sample(Math.max(0,progress-(.09+i%4*.025)));
  sparkLight(r,'blastLight',tail,head,s,heat,i);
  c.globalAlpha=phase**.74;
  r.line(tail,head,heat>.55?'#ffdd8e':'#ea8e56',Math.max(1,1.4*head.scale));
  pixel(head.x,head.y,i%3?2:3,i%3?2:3,heat>.58?'#fff4b9':'#ffc07a');info.embers++;
  if(i%3===0){
   const chip=sample(progress*.82);
   c.globalAlpha=phase*.83;
   pixel(chip.x+4*s,chip.y+2*s,aerial?6:5,aerial?3:4,aerial?'#73766b':'#51423b');
   pixel(chip.x+4*s,chip.y+s,aerial?4:3,1,'#b7a087');info.fragments++;
  }
 }
 c.restore();
 return info;
}

/** Original pixel A-10 with raised cylindrical engines and a thick, faceted hull. */
export function drawA10(r,plane){
 if(!plane.visible)return null;
 if(r.assets?.referenceAircraftSources?.a10)return drawReferenceAircraft(r,plane,'a10');
 const c=r.ctx,p=r.project(plane.x,plane.z,plane.h),s=p.scale*2*FIXED_WING_SIZE_MULTIPLIER*A10_SIZE_MULTIPLIER,facing=plane.direction||1,pitch=plane.pitch||0,ink='#14272c',dark='#30494d',side='#4e696a',paint='#819997',light='#bdcfbf',trim=TEAM[plane.team]||TEAM[0];
 // Positive pitch lowers the nose in world height; mirror x without reversing
 // that descent on the opposing team's pass. Physics uses the same rotation.
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.transform(facing*s*Math.cos(pitch),s*Math.sin(pitch),0,s*.68,0,0);
 let surfaceFaces=0;
 const q=(x,y,w,h,color)=>px(c,x,y,w,h,color),face=(points,color,outlined=false)=>{
  c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));c.closePath();c.fill();surfaceFaces++;
  if(outlined){c.strokeStyle='#101a1b';c.lineWidth=2;c.lineJoin='bevel';c.stroke();}
 };
 const wingPlan=[[-32,8],[24,8],[24,24],[20,24],[20,49],[16,49],[16,73],[11,73],[11,88],[-19,88],[-19,76],[-23,76],[-23,49],[-28,49],[-28,25],[-32,25]];
 // The underside is displaced below the upper skin: front edge, side edge and
 // tip have visible thickness rather than a brighter outline on one flat face.
 for(const sign of [-1,1]){
  const wing=(x,y,w,h,col)=>q(x,sign<0?-y-h:y,w,h,col),plan=wingPlan.map(([x,y])=>[x,y*sign]);
  face(plan.map(([x,y])=>[x-1,y+5]),ink);face(plan,sign<0?'#6b8585':paint,true);
  for(const [x,y,w,h]of [[-30,8,50,16],[-26,24,43,24],[-22,49,35,24],[-18,74,26,12]]){
   wing(x+3,y+2,w-5,h-3,sign<0?'#859d98':'#a1b5a7');wing(x+w-6,y+1,4,h-1,light);wing(x,y+h-3,w,3,side);
  }
  face([[24,8*sign],[24,24*sign],[20,49*sign],[16,73*sign],[11,88*sign],[10,88*sign+5],[15,73*sign+5],[19,49*sign+5],[23,24*sign+5]],'#c5d3bf');
  face([[-19,88*sign],[11,88*sign],[10,88*sign+5],[-20,88*sign+5]],dark);
  for(const y of [27,51,71]){wing(-17,y,27,1,'#415f61');wing(-16,y+2,24,1,'#b9c9b7');for(const x of [-15,-8,-1,6])wing(x,y+4,1,1,'#526f70');}
  for(const y of [39,60,77]){
   wing(-19,y,12,6,'#294244');wing(-18,y+1,10,4,'#758d83');
   wing(-17,y+1,8,1,'#d3dec7');wing(-17,y+4,2,1,'#364f50');wing(-10,y+4,2,1,'#364f50');
  }
  wing(-17,79,22,3,trim);wing(-13,84,13,1,'#dde3c7');wing(-20,63,6,9,'#657c78');wing(-19,64,4,1,'#c9d4bd');
  // Ten raised pylons cast short shadows on the lower wing surface.
  for(const y of [22,35,48,61,73]){wing(-5,y+3,18,6,'#314c50');wing(-4,y,17,5,ink);wing(-2,y,13,2,'#c0cbbb');wing(-2,y+2,13,3,'#708986');wing(11,y+1,4,3,'#3c575b');wing(12,y+1,2,1,'#d4d9bd');}
  // Barrel-shaped pods terminate at exactly x25/y±34, the physical rocket mount.
  const podY=sign*34;
  face([[2,podY-4],[6,podY-7],[22,podY-7],[25,podY-3],[25,podY+4],[21,podY+7],[5,podY+7],[2,podY+3]],ink);
  q(5,podY-5,16,3,'#a8b8a7');q(4,podY-2,19,4,'#718b87');q(5,podY+2,17,4,'#3c575a');q(6,podY+6,15,2,'#233d43');q(6,podY-5,13,1,'#d3dbc1');
  q(22,podY-3,3,7,'#c5d1b8');for(const [dx,dy]of [[0,-2],[1,0],[0,2]])q(23+dx,podY+dy,1,1,'#172d34');q(24,podY-1,1,3,'#385354');
  // Tailplane also has a top face and an exposed dark lower edge.
  wing(-69,10,29,18,ink);wing(-67,10,25,14,'#7d9691');wing(-65,11,20,3,'#c3d0b9');wing(-68,25,26,4,'#3c5557');wing(-63,28,18,3,'#243e43');
 }
 // A deep armored belly is visible beneath a raised, rounded spine. The top is
 // inset from the dark sidewall, particularly under the canopy and broad nose.
 face([[-69,-7],[-56,-12],[29,-13],[49,-8],[64,-2],[70,2],[64,10],[45,15],[-50,15],[-67,8]],ink,true);
 face([[-65,0],[-51,-3],[32,-4],[51,1],[65,7],[57,13],[-49,13],[-64,7]],'#3c565a');
 face([[-63,-6],[-49,-10],[22,-11],[46,-6],[62,0],[69,2],[61,7],[42,10],[-48,9],[-62,4]],paint);
 face([[-61,-7],[-48,-11],[20,-12],[43,-8],[53,-4],[32,-3],[-47,-3]],'#b5c8b7');
 face([[-62,4],[-48,8],[42,9],[61,6],[57,10],[39,13],[-48,12],[-62,7]],side);
 q(-49,-6,59,3,'#d0d9bf');q(-47,-2,52,5,'#9eb3a5');q(-45,3,51,3,'#6e8985');q(-58,7,101,2,'#405d60');q(-53,10,92,2,'#273f45');
 for(const x of [-45,-25,-5,45]){q(x,-8,1,13,'#627d7a');q(x+2,-7,1,2,'#d4ddc4');q(x+2,4,1,2,'#b2c6b2');}q(-42,-3,9,2,'#38585b');q(2,-1,12,3,trim);q(6,-4,3,8,trim);
 // Nacelle roots occlude the wing: two engines read as raised cylinders, each
 // with a bright crown, curved shoulder, dark underside and visible intake end.
 let nacelleFaces=0;
 for(const y of [-24,19]){
  q(-52,y+6,42,10,'#263f45');q(-43,y+10,22,4,'#1b343b');
  face([[-56,y-2],[-52,y-8],[-22,y-8],[-11,y-3],[-8,y+3],[-12,y+10],[-48,y+10],[-55,y+5]],ink,true);
  face([[-51,y-7],[-22,y-7],[-14,y-3],[-20,y],[-50,y]],'#b7cbbd');nacelleFaces++;
  face([[-52,y],[-20,y],[-11,y-2],[-10,y+5],[-18,y+8],[-49,y+8],[-54,y+4]],'#78938f');nacelleFaces++;
  face([[-53,y+4],[-49,y+8],[-18,y+8],[-11,y+5],[-13,y+10],[-47,y+12],[-53,y+8]],'#3d5c60');nacelleFaces++;
  q(-47,y-6,24,2,'#e0e7cf');q(-47,y-3,26,2,'#a8bfb2');q(-48,y+3,27,2,'#637f7b');q(-46,y+7,26,1,'#9fb7a4');
  for(const x of [-43,-32,-22]){q(x,y-5,1,12,'#506e70');q(x+1,y-5,1,2,'#d4deca');q(x+1,y+5,1,1,'#b1c4ad');}
  for(const x of [-39,-35,-31,-27]){q(x,y+1,2,3,'#344e52');q(x,y+1,2,1,'#afbeb1');}
  // Squared pixel rings suggest a circular intake lip without antialiased blur.
  q(-17,y-5,7,2,'#d4dfc8');q(-19,y-3,3,8,'#9eb8ad');q(-12,y-3,4,8,'#adbfae');q(-17,y+5,7,3,'#4d6b6c');q(-16,y-3,5,8,'#182e36');q(-15,y-2,3,5,'#405d61');q(-14,y-1,1,3,'#b5c4ad');
  q(-58,y-2,7,8,'#203b42');q(-59,y,3,4,'#789387');q(-55,y,2,4,'#4f6c69');q(-54,y-1,3,1,'#b5c7b3');
  const pulse=Math.floor((r.clock||0)*18+(plane.index||0))%3;q(-63-pulse,y+2,5+pulse,2,'#b2c4af77');
 }
 // The two vertical fins rise above the tailplane, with visibly separate cap,
 // lit face and dark trailing face; they are no longer flat tail markings.
 let tailFaces=0;
 for(const y of [-27,29]){
  face([[-67,y+2],[-63,y-18],[-56,y-22],[-45,y-10],[-42,y+4]],ink);
  face([[-64,y],[-61,y-16],[-56,y-19],[-48,y-9],[-45,y+2]],'#8fa99c');tailFaces++;
  face([[-56,y-19],[-53,y-19],[-44,y-8],[-42,y+4],[-45,y+2],[-48,y-9]],'#3c5b60');tailFaces++;
  face([[-61,y-16],[-56,y-19],[-53,y-19],[-57,y-16]],'#d4ddc3');tailFaces++;
  q(-61,y-11,9,2,'#d2dcc1');q(-61,y-7,11,3,trim);q(-59,y-4,9,1,'#d8dfc6');q(-57,y+1,13,2,'#233d45');
 }
 // A high armored canopy has a dark sidewall and four glass facets. The wide
 // highlight belongs to its upper face; the near-side glazing stays deep blue.
 face([[16,-9],[22,-17],[34,-17],[43,-10],[46,1],[41,8],[22,8],[16,2]],ink);
 face([[21,-9],[25,-14],[33,-14],[38,-10],[36,-4],[24,-4]],'#a6cfc3');
 face([[24,-3],[36,-3],[41,-8],[43,1],[37,5],[25,5]],'#315a66');
 face([[20,-8],[24,-4],[25,5],[21,5],[18,1]],'#6e9997');
 face([[38,-10],[41,-8],[44,1],[40,5],[37,5],[38,-3]],'#163b49');
 q(25,-12,8,2,'#e0eee0');q(24,-9,2,3,'#c9e3cf');q(27,-6,6,1,'#86b5b0');q(25,3,11,1,'#527f83');q(20,7,20,3,'#445f63');q(20,10,21,2,'#263e44');
 // Small structural details follow those surfaces instead of speckling the art.
 q(8,-8,6,3,'#486568');q(9,-8,4,1,'#d8dfc8');q(-3,-12,3,3,'#3d5a5c');q(-2,-13,1,2,'#dde2c6');q(-12,7,16,2,'#1a353e');
 face([[45,-5],[53,-3],[65,1],[69,2],[62,5],[52,5]],'#b4c7b2');q(48,6,11,2,'#4d6969');q(54,8,8,2,'#233f47');
 // Aperture ends at the unchanged nose launch anchor (local 71, 1).
 q(62,0,8,4,'#1c353d');q(64,0,6,1,'#a9bda8');q(69,0,3,3,'#182f38');q(70,1,2,1,'#d2d6b6');
 for(const x of [-51,-34,-16,3,48]){q(x,-5,1,1,'#e0e3c9');q(x,7,1,1,'#b4c8b1');}
 // Independent gun and rocket flashes share the physical launch mounts.
 const now=r.game?.time??0,cannonAge=now-(plane.lastCannonShotAt??-100),rocketAge=now-(plane.lastRocketShotAt??-100);
 if(cannonAge>=0&&cannonAge<.055){q(70,-1,14,4,'#d18e48');q(72,0,17,2,'#ffe5a0');q(73,-3,5,8,'#f1c36d');}
 if(rocketAge>=0&&rocketAge<.1){const y=(Math.max(1,plane.rocketShots||1)-1)%2?34:-34;q(24,y-2,10,4,'#e9ac60');q(27,y-1,14,2,'#ffe4a1');}
 c.restore();
 return {volumetric:true,surfaceFaces,nacelleFaces,tailFaces,raisedCanopy:true,wingThickness:5,engineCount:2,tailFinCount:2,wingPylons:10,team:plane.team,direction:facing,nose:aircraftMuzzle(plane),rocketMounts:[aircraftMuzzle(plane,'rocket',0),aircraftMuzzle(plane,'rocket',1)],bounds:{x:p.x-75*s,y:p.y-62.5*s,w:150*s,h:125*s}};
}
