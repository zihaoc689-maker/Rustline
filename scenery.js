import {lightGain} from './light-settings.js';
import {fireLight} from './battle-lighting.js';
// Original code-native pixel scenery. It is decorative and never enters the
// simulation cover list, navigation graph, hit testing, or gameplay RNG.
// In authored battlefields, interior props sit on fixed terrain rather than
// introducing invisible collisions or occupying walkable alleys.
export const SCENERY_THEMES=Object.freeze({
 station:[['platformSign',760,-21],['bench',1110,-14],['timetable',1480,-20],['ticketBooth',2050,-18],['powerBox',2320,-12]],
 stairs:[['stairs',780,-20],['railing',1320,-17],['brokenWall',1740,-22],['exitSign',2120,-19],['rubble',2250,782]],
 warehouse:[['shelf',760,-21],['shelf',1220,-21],['forklift',1740,-18],['container',2210,-22],['crateStack',1080,788]],
 tunnel:[['arch',730,-22],['arch',1460,-22],['brokenPipe',2070,-19],['leak',1110,-19],['rubble',2260,785]],
 workshop:[['workbench',780,-18],['engineCrane',1230,-22],['tires',1570,-12],['toolboard',1900,-18],['generator',2250,-18]],
 market:[['awning',800,-20],['awning',1420,-20],['stall',2070,-17],['marketSign',2310,-17],['crateStack',1130,788]],
 ruins:[['brokenWall',790,-21],['rubble',1160,-12],['wreckedCar',1570,-24],['brokenWall',2090,-21],['roadSign',2310,-16]],
 depot:[['container',800,-22],['crateStack',1280,-16],['generator',1730,-20],['container',2160,-22],['fuelDrums',2310,786]],
 quarantine:[['warningBeacon',330,-19],['generator',825,-17],['brokenPipe',1200,-21],['warningBeacon',1470,-19],['container',1880,-21],['warningBeacon',2250,-19],['warningBeacon',2320,777]],
 ironworks:[['warningBeacon',390,-21],['furnaceStack',710,-33],['rollingMillSign',1185,-20],['furnaceStack',1760,-33],['warningBeacon',2180,-22],['burningBarrel',1425,778]],
 'dry-canal':[['lamp',180,-17],['canalSign',615,-20],['warningBeacon',1110,-19],['lockGantry',1300,-32],['warningBeacon',1490,-19],['canalSign',1970,-20],['lamp',2310,-18],['lockGantry',1300,781]],
 quarry:[['quarrySign',460,-20],['rubble',790,-14],['quarryCrane',1040,-39],['quarryCrane',1710,-31],['quarrySign',2140,-23],['rubble',1640,780],['quarryCrane',1990,792]],
});
const colorSet=['#53665d','#74624c','#4c646a','#756f54','#675e5b'];
const quarantineRoofSlots=['filter-n','freight-yard',null,'reactor','west-works','plant-barrier','plant-dam'];

/** Map-authored layout: rebuilding scenery is pure and independent of seed. */
export function createScenery(game){
 const requested=game.map?.key||'station',key=SCENERY_THEMES[requested]?requested:'station',depth=game.depth||760,width=game.width||3900;
 const layout=SCENERY_THEMES[key]||SCENERY_THEMES.station;
 const newArmorMap=key==='dry-canal'||key==='quarry';
 const authored=newArmorMap?layout:[['wreckedCar',450,-28],...layout,
  ...[160,960,1690,2470].map(x=>['lamp',x,-15]),
  ['burningBarrel',540,778],['burningBarrel',2020,778]];
 const edge=authored.map(([kind,x,z],index)=>Object.freeze({
  id:`scenery-${key}-${index}`,kind,x:x*width/2600,z:z*depth/760,
  theme:key,variant:(index+Object.keys(SCENERY_THEMES).indexOf(key))%5,
  phase:(index*1.618+key.length*.37)%10,decorative:true,blocksMovement:false,
 }));
 if(!game.map?.layout)return edge;
 if(key==='ironworks'||newArmorMap){
  const kinds=key==='ironworks'
   ?{blastFurnace:'furnaceStack',castingShed:'warningBeacon',coolingBank:'brokenPipe'}
   :key==='dry-canal'?{canalLockhouse:'lockRoofVent'}:{};
  return [...edge,...(game.covers||[]).filter(o=>o.terrainSolid&&kinds[o.battlefieldKind]).map((o,i)=>Object.freeze({
   id:`scenery-${o.id}`,kind:kinds[o.battlefieldKind],x:o.x,z:o.z,h:Math.min(112,o.h||65),sortZ:o.z+o.d/2+.01,
   theme:key,variant:i%5,phase:i*.81,anchorTerrainId:o.id,decorative:true,blocksMovement:false,
  }))];
 }
 const mountedKinds={station:['powerBox','timetable','bench'],stairs:['rubble','exitSign','powerBox'],warehouse:['crateStack','powerBox','tires'],tunnel:['brokenPipe','leak','powerBox'],workshop:['toolboard','tires','generator'],market:['marketSign','crateStack','fuelDrums'],ruins:['rubble','tires','roadSign'],depot:['fuelDrums','crateStack','powerBox'],quarantine:['warningBeacon','powerBox','fuelDrums','brokenPipe']};
 const solids=(game.covers||[]).filter(c=>c.terrainSolid&&!/pit|trench|ditch|crater|track|pool|water/.test(String(c.kind||c.battlefieldKind).toLowerCase())&&c.w>=250&&c.d>=125);
 const anchors=key==='quarantine'?quarantineRoofSlots.map(id=>id&&solids.find(solid=>solid.id===`terrain-quarantine-${id}`)):solids.slice(0,7);
 // Keep the authored roof slots, including the removed building's empty slot.
 const mounted=anchors.flatMap((solid,index)=>solid?[Object.freeze({
  id:`scenery-${key}-terrain-${index}`,kind:mountedKinds[key][index%mountedKinds[key].length],
  x:solid.x,z:solid.z,theme:key,variant:index%5,phase:index*.618,h:Math.min(112,solid.h||65),
  sortZ:solid.z+solid.d/2+.01,anchorTerrainId:solid.id,decorative:true,blocksMovement:false,
 })]:[]);
 return [...edge,...mounted];
}

/** Renderer only: emits hard pixel marks and uses no image assets or gradients. */
export function drawSceneryProp(r,o,time=0){
 const p=r.project(o.x,o.z,o.h||0),s=p.scale,c=r.ctx,ink='#111e22',steel='#718478',rust='#9a6a49',rim='#b8b397';
 if(p.x<-300*s||p.x>r.width+300*s||p.y<-300*s||p.y>r.height+250*s)return;
 const R=(x,y,w,h,color)=>r.rect(p.x+x*s,p.y+y*s,w*s,h*s,color);
 const L=(points,color,width=1)=>{for(let i=1;i<points.length;i++)r.line({x:p.x+points[i-1][0]*s,y:p.y+points[i-1][1]*s},{x:p.x+points[i][0]*s,y:p.y+points[i][1]*s},color,width*s);};
 const P=(points,fill,stroke)=>{
  r.poly(points.map(([x,y])=>({x:p.x+x*s,y:p.y+y*s})),fill);
  if(stroke)L([...points,points[0]],stroke,2.5);
 };
 const text=(label,x,y,size,color)=>{c.save();c.font=`bold ${Math.max(8,Math.round(size*s))}px Consolas`;c.textAlign='center';c.fillStyle=color;c.fillText(label,r.snap(p.x+x*s),r.snap(p.y+y*s));c.restore();};
 const rivets=(points,light=rim)=>{
  for(const [x,y] of points){R(x,y,4,4,ink);R(x+1,y+1,2,1,light);}
 };
 const box=(x,y,w,h,d=10,paint='#55655a')=>{
  R(x,y,w,h,paint);P([[x,y],[x+d,y-d],[x+w+d,y-d],[x+w,y]],'#87917b',ink);
  P([[x+w,y],[x+w+d,y-d],[x+w+d,y+h-d],[x+w,y+h]],'#354b48',ink);
  L([[x,y+h],[x,y],[x+w,y],[x+w,y+h],[x,y+h]],ink,3);
  L([[x+3,y+4],[x+w-4,y+4]],rim,2);L([[x+w-4,y+h-5],[x+4,y+h-5]],'#414c44',2);
  L([[x+4,y-3],[x+d+1,y-d+2],[x+w+d-4,y-d+2]],'#aeb294',2);
  if(h>29)rivets([[x+6,y+7],[x+w-12,y+7],[x+6,y+h-11],[x+w-12,y+h-11]]);
 };
 const wheel=(x,y,radius=12)=>{
  const half=Math.round(radius*.70);
  P([[x-half,y-radius],[x+half,y-radius],[x+radius,y-half],[x+radius,y+half],[x+half,y+radius],[x-half,y+radius],[x-radius,y+half],[x-radius,y-half]],'#293b3e',ink);
  R(x-4,y-4,8,8,'#64716a');R(x-1,y-3,2,6,'#a49772');
  if(radius>9)for(const dx of [-7,5]){R(x+dx,y-7,2,2,ink);R(x+dx,y+5,2,2,'#526359');}
 };
 const drum=(x,y,paint='#755343')=>{
  P([[x-16,y-46],[x+12,y-48],[x+18,y-41],[x+18,y-5],[x+13,y],[x-13,y],[x-18,y-5],[x-18,y-40]],paint,ink);
  P([[x-15,y-42],[x+13,y-43],[x+12,y-38],[x-12,y-37]],'#4f4338');
  R(x-16,y-35,32,4,'#314b4b');R(x-16,y-12,32,4,'#314b4b');
  R(x-13,y-34,22,1,'#958e6d');R(x-13,y-11,22,1,'#958e6d');
  L([[x-13,y-43],[x+12,y-44]],'#b29b6b',2);R(x-12,y-29,5,13,'#956f4a');R(x+8,y-28,4,16,'#392e2d');
  R(x-10,y-23,9,5,'#a89266');R(x-8,y-22,5,1,'#6a5b45');
 };
 const v=o.variant||0;
 switch(o.kind){
 case 'canalSign':
 case 'quarrySign':{
  const canal=o.kind==='canalSign',panel=canal?'#526d61':'#7c6545',bright=canal?'#a9c9ac':'#d9bd87';
  for(const x of [-83,83]){
   R(x-8,-7,16,8,ink);R(x-3,-98,6,93,ink);R(x,-96,3,87,steel);
  }
  R(-100,-121,200,54,ink);R(-96,-117,192,46,panel);
  R(-92,-113,184,3,bright);R(-92,-78,184,2,'#c2a979');
  text(canal?'双闸干渠':'风蚀采石场',0,-93,18,bright);
  for(const x of [-84,79])for(const y of [-108,-86])R(x,y,5,5,ink);
  break;
 }
 case 'lockRoofVent':{
  box(-34,-33,66,30,7,'#677b6d');
  for(let x=-26;x<27;x+=9)R(x,-23,4,16,ink);
  R(29,-43,8,26,ink);R(31,-42,3,22,'#a7b095');
  break;
 }
 case 'lockGantry':{
  for(const x of [-90,78]){
   R(x-8,-6,30,8,ink);R(x,-145,12,140,ink);R(x+3,-142,6,138,'#82917e');
   for(let y=-127;y<-10;y+=21)R(x+2,y,9,4,'#52645d');
  }
  box(-103,-157,207,28,10,'#57675d');
  L([[-86,-128],[-56,-73],[-26,-128],[4,-73],[34,-128],[64,-73],[92,-128]],'#758572',5);
  L([[-87,-73],[89,-73]],ink,6);
  R(-18,-144,35,37,ink);R(-15,-142,29,31,'#b79464');
  R(-10,-107,2,60,'#343d39');R(9,-107,2,60,'#343d39');
  R(-26,-49,52,13,ink);R(-22,-47,44,8,'#8a8064');
  break;
 }
 case 'quarryCrane':{
  box(-96,-39,192,32,13,'#776653');
  for(const x of [-72,63]){
   R(x,-14,20,17,ink);R(x+4,-11,13,6,'#636e5d');
  }
  L([[-43,-42],[-8,-155],[111,-132]],ink,12);
  L([[-43,-41],[-8,-155],[111,-132]],'#ac9364',7);
  L([[-42,-41],[27,-125],[110,-132]],'#706451',5);
  L([[6,-150],[27,-125],[53,-142],[67,-128],[91,-136]],'#a88c60',3);
  L([[107,-130],[107,-63],[99,-60],[95,-66]],ink,3);
  box(-83,-74,53,38,7,'#7f765b');
  R(-77,-66,34,13,'#374b46');R(-76,-65,32,3,'#869b85');
  R(-37,-48,28,6,'#d2b273');R(33,-22,52,4,'#a58c61');
  break;
 }
 case 'furnaceStack':{
  for(const [x,h] of [[-28,96],[33,128]]){
   R(x-12,-h,25,h,ink);R(x-8,-h+4,17,h-4,'#634e49');R(x-6,-h+8,5,h-11,'#8d6d59');
   R(x-16,-h-6,33,9,ink);R(x-13,-h-5,27,4,'#9d775d');
   for(let j=20;j<h-12;j+=20){R(x-10,-h+j,22,3,'#3d3537');R(x-7,-h+j,12,1,'#977661');}
   rivets([[x-6,-h+5],[x+4,-h+5],[x+4,-13]],'#bd9278');
   R(x-11,-7,23,4,'#483935');R(x-9,-7,18,1,'#9d775d');
   for(let j=0;j<5;j++){
    const age=(time*.52+o.phase+j*.229)%1,xx=x+age*67,yy=-h-age*57-7,size=8+age*13;
    R(xx-size*.42,yy,size,size*.54,age<.45?'#77645e44':'#77645e25');
    if(age<.33)R(xx,yy-1,Math.ceil(size*.61),3,'#9e7c655a');
   }
  }
  break;
 }
 case 'rollingMillSign':{
  for(const x of [-100,95]){R(x,-113,8,113,ink);R(x+2,-104,3,103,'#8a6d59');}
  R(-113,-126,228,53,ink);R(-109,-123,220,45,'#6b4e43');
  R(-103,-118,208,3,'#ac845d');text('IRONWORKS',0,-93,22,'#dfb77d');R(-101,-85,202,3,'#a2835a');
  rivets([[-105,-114],[98,-114],[-104,-93],[98,-93]],'#aa805d');
  break;
 }
 case 'warningBeacon':{
  const phase=(time*.9+o.phase)%1,blink=phase<.32,beam=phase<.13?-1:1;
  R(-19,-5,39,7,ink);R(-9,-93,18,89,ink);R(-6,-92,11,89,'#62706a');
  R(-16,-103,32,13,'#8e7954');R(-16,-116,32,13,ink);
  R(-12,-114,24,9,blink?'#dc6244':'#824d3c');R(-11,-116,23,3,blink?'#ecc286':'#a77b54');
  R(-16,-66,32,19,'#b09260');R(-13,-62,26,3,ink);R(-13,-54,26,3,ink);
  R(1,-101,3,93,'#414744');R(-5,-90,2,22,'#92977d');rivets([[-5,-80],[-4,-43],[-4,-20]]);
  if(blink){
   R(-20,-119,40,21,'#e8743f2c');
   P([[beam*11,-114],[beam*64,-122],[beam*64,-100],[beam*11,-105]],'#eb673322');
   R(-4,-113,8,5,'#fff1ae');
  }
  break;
 }
 case 'lamp':{
  const clock=time+o.phase,broken=v===1||v===3;
  const on=!broken||Math.floor(clock*9)%19!==0&&Math.floor(clock*4)%13!==1;
  R(-5,-172,9,171,ink);R(-3,-169,3,165,'#778475');R(-12,-5,25,7,'#263b3e');
  L([[0,-169],[15,-186],[65,-186],[72,-178]],'#7d8776',6);L([[0,-167],[17,-181],[64,-181]],'#263b3e',3);
  R(53,-181,29,10,ink);R(56,-178,23,5,on?'#ead691':'#5b655b');
  L([[4,-169],[17,-183],[51,-183]],'#b7b297',2);R(-4,-87,11,6,ink);R(-4,-86,9,2,'#929783');
  rivets([[-8,-5],[7,-5]],steel);
  if(on){c.save();c.globalAlpha*=Math.min(1,lightGain(r,'fixtureLight'));P([[52,-168],[83,-168],[125,4],[11,4]],'#e8ce6310');R(48,-183,38,16,'#e6cc7120');R(54,-180,26,9,'#f5dcae22');c.restore();}
  if(broken){L([[10,-134],[16,-120],[10,-105],[18,-89]],'#182a30',2);if(on&&Math.floor(clock*17)%29===1){R(16,-120,4,3,'#ebc98c');R(22,-116,3,3,'#eca66b');}}
  break;
 }
 case 'burningBarrel':{
  fireLight(r,{x:p.x,y:p.y-45*s},42*s,.97,time+o.phase);
  drum(0,0,v%2?'#72513f':'#775f42');R(-17,-48,34,5,ink);
  const step=Math.floor((time+o.phase)*18)%12;
  P([[-27,-45],[-32,-19],[-20,1],[23,1],[33,-18],[25,-45]],'#dc91341b');
  for(let j=0;j<5;j++){
   const x=-15+j*7,h=25+((step*7+j*13)%22),sway=((step+j)%5-2)*2;
   P([[x-5,-45],[x-7,-59],[x+sway,-48-h],[x+6,-61],[x+7,-45]],j%2?'#db7d38':'#b85a34');
   P([[x-3,-45],[x-2,-55],[x+sway*.5,-57-h*.35],[x+4,-48]],'#e9bf65');
  }
  for(let j=0;j<3;j++){const age=((time*1.2+o.phase+j*.9)%2.8),x=-12+j*10+Math.sin(age+j)*5;R(x,-65-age*25,8+age*4,5+age*3,'#41454466');R(x+3,-68-age*25,4,3,'#77715b33');}
  const ember=Math.floor((time+o.phase)*12)%10;R((ember*7)%28-14,-60-ember*4,2,3,'#e4ac61');
  break;
 }
 case 'wreckedCar':{
  const paint=colorSet[v];R(-100,-4,206,6,'#122a2e88');wheel(-59,-8,15);wheel(65,-8,15);
  P([[-99,-21],[-94,-43],[-54,-49],[-31,-79],[34,-78],[60,-50],[99,-42],[108,-24],[99,-10],[-91,-10]],paint,ink);
  P([[-45,-51],[-25,-73],[4,-73],[4,-50]],'#243c42',ink);P([[12,-73],[30,-72],[51,-51],[12,-51]],'#314b4e',ink);
  L([[-38,-54],[-21,-69],[-13,-68]],'#8aa098',2);L([[17,-71],[25,-62],[18,-58],[30,-51]],'#abb7a1',1);
  R(-88,-42,33,6,'#8b7c57');R(-95,-34,13,7,'#c5b97e');R(88,-32,13,5,'#874b3a');R(-5,-45,4,30,ink);
  R(14,-42,11,3,'#a69b70');L([[-76,-23],[-39,-28],[-27,-23],[-18,-25]],rust,3);L([[34,-20],[45,-26],[71,-24]],'#263b3e',3);
  R(-87,-16,29,5,ink);R(59,-16,30,6,ink);R(-108,-15,15,5,'#586b64');R(99,-16,14,5,'#586b64');
  L([[-92,-38],[-55,-45],[-35,-47]],rim,2);L([[31,-76],[44,-62],[59,-49],[94,-42]],'#918970',2);
  R(-94,-29,22,3,ink);R(-90,-29,13,1,'#b3a789');R(38,-43,10,3,ink);R(40,-42,6,1,'#9da187');
  rivets([[-89,-22],[10,-19],[87,-21]],'#ad8b65');
  if(v%2){P([[54,-49],[98,-69],[110,-62],[98,-42]],'#5c6b5a',ink);L([[62,-52],[98,-63]],'#b08a54',2);}
  R(-6,-4,61,3,'#34494a');break;
 }
 case 'platformSign':
  for(const x of [-97,97]){R(x,-142,5,139,steel);R(x-5,-5,15,5,ink);}
  R(-106,-149,215,52,ink);R(-102,-145,207,43,'#475b55');R(-98,-140,199,4,'#b1aa77');
  R(-96,-105,194,2,'#729088');rivets([[-98,-134],[97,-134],[-98,-112],[97,-112]]);
  text('PLATFORM 04',0,-120,17,'#e0d29d');text('LAST TRAIN  — —',0,-105,9,'#9db39c');break;
 case 'bench':
  for(const x of [-63,58]){R(x,-31,7,32,ink);L([[x,-31],[x+6,-45]],steel,4);}
  for(let j=0;j<3;j++){
   const y=-55+j*7;R(-79,y-1,160,6,ink);R(-78,y,158,4,j%2?'#706848':'#928157');R(-76,y,153,1,'#ba9e69');
   R(-80,-28+j*3,163,2,'#9d8a59');R(-57+j*25,y+2,16,1,'#665e48');
  }
  rivets([[-68,-52],[65,-52],[-68,-39],[65,-39]],'#ae956b');
  L([[-82,-49],[-82,-23],[-70,-16]],ink,4);L([[84,-49],[84,-23],[74,-16]],ink,4);break;
 case 'timetable':
  box(-62,-136,124,126,7,'#334c4d');R(-54,-125,106,93,'#142d33');R(-50,-120,97,15,'#ac985b');text('DEPARTURES',0,-109,11,'#223b3b');
  for(let j=0;j<5;j++){R(-46,-97+j*12,27,3,'#72a8a4');R(-7,-97+j*12,34,3,'#c2bc83');R(33,-97+j*12,10,3,j===2?'#b16b4c':'#748f7d');}break;
 case 'ticketBooth':
  box(-72,-119,145,114,14,'#52685f');R(-58,-108,116,55,ink);R(-52,-103,105,44,'#376168');R(-47,-99,93,3,'#84a89b');
  for(let j=0;j<4;j++)R(-45+j*25,-103,3,47,'#1c383e');R(-61,-49,131,10,'#96916d');R(-54,-31,56,20,'#324c48');R(16,-34,44,25,'#3a5049');text('TICKETS',0,-78,13,'#c1c69e');break;
 case 'powerBox':
  box(-35,-96,70,92,8,'#586c61');R(-29,-87,56,64,'#263f43');R(-23,-80,18,14,'#9a9b74');
  for(let j=0;j<4;j++)R(3,-79+j*11,18,4,j===1?'#ba7651':'#72887d');R(-10,-38,5,13,'#b7a16a');L([[-20,-3],[-20,5],[12,5],[12,-3]],ink,4);break;
 case 'stairs':
  P([[-130,0],[-130,-21],[63,-169],[147,-166],[147,0]],'#344c4d',ink);
  for(let j=0;j<9;j++){const x=-122+j*22,y=-j*17;R(x,y-17,88,17,j%2?'#69766a':'#788174');R(x,y-18,88,3,'#9d9e7c');R(x,y-2,88,3,'#344749');}
  for(let j=0;j<9;j++){const x=-122+j*22,y=-j*17;R(x+86,y-16,2,13,ink);R(x+13+(j*13)%44,y-10,9,2,'#59675f');}
  L([[-142,-26],[61,-192],[149,-192]],'#b5ad78',5);L([[-142,-22],[-142,-80]],steel,4);
  for(let j=0;j<5;j++)L([[-135+j*47,-22-j*39],[-135+j*47,-69-j*35]],steel,4);R(62,-195,92,6,ink);break;
 case 'railing':
  L([[-128,-67],[133,-67]],ink,8);L([[-128,-24],[133,-24]],ink,7);
  L([[-128,-67],[133,-67]],'#a4a176',5);L([[-128,-24],[133,-24]],'#405855',4);
  for(let j=0;j<8;j++){R(-128+j*36,-65,8,64,ink);R(-126+j*36,-65,4,63,steel);R(-126+j*36,-64,2,10,rim);}
  R(-135,-2,276,4,ink);break;
 case 'exitSign':
  R(-62,-166,125,38,ink);R(-57,-161,115,28,'#496b58');R(-54,-159,109,2,'#86aa7d');text('EXIT   →',0,-141,16,'#d3d9b4');
  rivets([[-55,-155],[49,-155],[-55,-140],[49,-140]],'#a4ab82');
  L([[0,-126],[0,-6]],ink,7);L([[0,-126],[0,-6]],'#6c7d6d',4);R(-21,-6,44,6,ink);break;
 case 'brokenWall':{
  P([[-121,0],[-121,-130],[-102,-136],[-102,-104],[-69,-104],[-69,-145],[-40,-145],[-40,-118],[-11,-118],[-11,-86],[27,-86],[27,-111],[62,-111],[62,-76],[92,-76],[92,-28],[120,-28],[120,0]],'#616a60',ink);
  const sections=[[-121,-102,130],[-102,-69,104],[-69,-40,145],[-40,-11,118],[-11,27,86],[27,62,111],[62,92,76],[92,120,28]];
  for(let row=0;row<5;row++)for(let col=0;col<7;col++){
   const x=-112+col*34+(row%2?12:0),y=-17-row*25;
   for(const [start,end,height] of sections){
    const from=Math.max(x,start+2),to=Math.min(x+27,end-2);
    if(to-from<3||y<=-height+3)continue;
    L([[from,y],[to,y]],'#354c4c',2);
    if(to===x+27)L([[to,y],[to,Math.max(-height+3,y-17)]],'#354c4c',2);
   }
  }
  for(const [x,y,w] of [[-117,-126,10],[-63,-141,18],[-32,-113,16],[31,-105,23],[72,-69,15],[-88,-46,17],[-106,-24,22]]){
   R(x,y,w,2,'#959884');R(x+1,y+3,w*.65,1,'#515d53');
  }
  L([[-114,-119],[-104,-103],[-77,-100],[-57,-85],[-41,-78],[-35,-44],[-13,-24]],'#1b333b',3);
  break;
 }
 case 'rubble':
  for(let j=0;j<12;j++){const x=-92+(j*37)%180,y=-(j*13)%24,w=15+(j%3)*8;P([[x,y],[x+5,y-13],[x+w,y-18],[x+w+6,y-3],[x+w-2,y+4]],j%3?'#647064':'#8b8467',ink);if(j%2)R(x+8,y-10,9,2,'#abb092');}
  L([[-34,-15],[-25,-41],[-14,-44],[-11,-14]],rust,3);break;
 case 'shelf':
  box(-100,-141,201,136,13,'#344a49');
  for(const y of [-132,-90,-47,-9])R(-99,y,207,5,'#8a8b6a');
  for(const x of [-97,-2,97])R(x,-141,6,138,'#657c72');
  for(let row=0;row<3;row++)for(let col=0;col<4;col++){const x=-87+col*49,y=-101+row*41;R(x,y-25,37,27,(row+col)%2?'#93805a':'#6d7351');R(x+15,y-25,5,26,'#b8a579');R(x+3,y-21,11,4,'#263f40');}break;
 case 'forklift':
  wheel(-51,-8,15);wheel(53,-8,15);box(-64,-62,123,42,15,'#a38c43');
  R(-54,-87,42,28,'#4e6359');R(-49,-83,33,17,ink);R(13,-55,31,31,'#495b53');R(4,-126,7,88,'#304b4c');R(52,-126,7,92,'#304b4c');R(3,-128,59,7,'#89896a');R(10,-120,42,4,'#b4a776');
  for(const x of [69,80])R(x,-139,7,137,steel);L([[78,-28],[119,-28],[129,-35]],steel,5);L([[86,-5],[143,-5]],steel,5);R(-59,-60,38,7,'#c4ad5e');break;
 case 'container':
  box(-125,-122,250,114,21,v%2?'#596e60':'#5e6055');
  for(let j=0;j<14;j++){const x=-114+j*17;R(x,-113,4,96,'#314b49');R(x+4,-112,2,95,'#819078');}
  R(-126,-19,253,9,'#293e3f');R(-125,-123,254,7,'#92957c');R(-32,-83,66,29,'#b5aa7b');text('RUST / 08',0,-65,11,'#43564d');
  for(const x of [-117,109]){R(x,-108,5,87,'#b5ad84');R(x-3,-69,12,5,ink);}break;
 case 'crateStack':
  box(-68,-47,73,43,8,'#89774e');box(4,-49,69,44,8,'#7b7452');box(-31,-89,72,42,8,'#9d8858');
  for(const [x,y] of [[-68,-47],[4,-49],[-31,-89]]){R(x+9,y+4,5,34,'#c2a875');R(x+52,y+4,5,34,'#c2a875');L([[x+15,y+5],[x+52,y+33]],'#b9a06b',4);}
  break;
 case 'arch':
  P([[-162,0],[-162,-96],[-119,-172],[-65,-201],[65,-201],[119,-171],[162,-96],[162,0],[132,0],[132,-88],[101,-147],[53,-173],[-53,-173],[-100,-147],[-132,-88],[-132,0]],'#475c5b',ink);
  L([[-145,-3],[-145,-91],[-108,-161],[-58,-187],[58,-187],[108,-161],[145,-91],[145,-3]],'#93a08b',4);
  for(const x of [-149,137])for(let j=0;j<3;j++){
   R(x,-33-j*25,11,4,'#273d43');R(x+2,-32-j*25,6,1,'#879584');
  }
  rivets([[-120,-149],[-87,-179],[-33,-194],[28,-194],[84,-179],[115,-149]],'#9da68d');break;
 case 'brokenPipe':
  L([[-125,-132],[1,-132],[1,-72],[62,-72]],ink,20);L([[-125,-135],[0,-135],[0,-75],[58,-75]],'#687c71',12);
  for(const x of [-102,-52])R(x,-148,8,29,'#a29f7a');R(47,-83,18,22,'#253f41');L([[66,-78],[73,-67],[79,-78]],'#99a28a',3);
  L([[-125,-138],[-4,-138]],'#a3a58a',2);L([[5,-78],[47,-78]],'#798e83',2);rivets([[-101,-127],[-51,-127],[53,-81]]);
  for(let j=0;j<4;j++){const age=(time*1.7+o.phase+j*.28)%1;R(66+j*3,-65+age*61,2,5,'#79a9a499');}R(50,-1,65,4,'#4e787955');break;
 case 'leak':
  R(-37,-166,75,10,ink);R(-33,-164,66,5,'#76867b');L([[2,-154],[8,-137],[0,-125]],'#182f35',3);
  R(-33,-164,64,1,'#b2b69b');rivets([[-32,-158],[28,-158]]);
  for(let j=0;j<5;j++){const t=(time*(.65+j*.04)+o.phase+j*.2)%1;R(-9+j*5,-127+t*126,2,4+j%2,'#83b1ac99');}
  P([[-51,0],[-17,-8],[27,-5],[63,3],[18,9],[-35,7]],'#4c767655');L([[-26,1],[4,-2],[33,2]],'#94b7ac55',2);break;
 case 'workbench':
  for(const x of [-83,78])R(x,-46,7,47,steel);box(-94,-58,188,17,9,'#9b8c61');
  R(-51,-99,8,42,steel);R(-69,-101,43,8,ink);R(-66,-104,36,4,'#92a18b');R(32,-78,21,21,'#3d5b55');R(37,-87,12,12,'#b6a471');L([[54,-62],[67,-72],[77,-69]],'#182e35',4);R(-25,-59,39,4,'#c2b27c');R(-64,-22,113,9,'#344d4b');break;
 case 'engineCrane':
  L([[-68,-5],[-24,-167],[82,-165],[100,-158]],ink,14);
  L([[-68,-5],[-24,-167],[82,-165],[100,-158]],'#b49a58',9);L([[-65,-5],[42,-5]],ink,9);wheel(-61,-3,6);wheel(37,-3,6);L([[64,-161],[64,-99],[57,-91],[64,-84],[71,-90]],'#263e40',3);
  L([[-64,-6],[-20,-164],[80,-162]],'#d0bc78',2);rivets([[-27,-168],[79,-167],[-46,-98]],'#b6a262');
  box(21,-80,83,51,11,'#485e59');R(30,-88,64,9,steel);for(let j=0;j<4;j++)R(35+j*15,-80,5,29,'#8d9a82');L([[-39,-82],[11,-124]],steel,6);break;
 case 'tires':
  for(let j=0;j<4;j++){
   R(-34,-14-j*12,69,12,ink);R(-30,-12-j*12,61,5,'#354847');R(-18,-14-j*12,37,3,'#667363');
   for(let k=0;k<5;k++)R(-28+k*12,-7-j*12,6,2,'#45554b');
  }
  wheel(54,-17,20);R(47,-24,14,14,'#142d33');break;
 case 'toolboard':
  box(-95,-132,189,115,6,'#5e6b5d');R(-88,-123,174,97,'#354f4d');for(let row=0;row<6;row++)for(let col=0;col<13;col++)R(-80+col*13,-115+row*15,2,2,'#81917a');
  for(let j=0;j<7;j++){const x=-73+j*24,y=-107+(j%2)*13;L([[x,y],[x+6,y+12],[x+2,y+34]],j%3?'#b2b6a0':'#a47a4d',3);R(x-3,y+32,10,6,'#899989');}break;
 case 'awning':
  for(const x of [-107,105])R(x,-122,5,121,steel);
  P([[-126,-119],[-96,-158],[99,-158],[130,-119]],'#526c60',ink);
  for(let j=0;j<8;j++){
   const x=-119+j*31,upper=x+22;
   P([[x,-120],[Math.min(upper,105),-151],[Math.min(upper+24,105),-151],[x+31,-120]],j%2?'#b59a65':'#8f6c53');
   R(x,-120,30,12,j%2?'#a58b58':'#7b5948');
  }
  L([[-124,-119],[128,-119]],ink,3);L([[-115,-109],[130,-109]],'#54463a',2);
  for(let j=0;j<7;j++){R(-116+j*31,-117,2,6,'#dfc693');R(-112+j*31,-109,11,1,'#b59a68');}
  box(-102,-51,203,42,8,'#766747');for(let j=0;j<12;j++){R(-89+j*15,-63-(j%3)*4,11,12,['#a8955d','#608763','#9b6747'][j%3]);R(-85+j*15,-67-(j%3)*4,3,5,'#697b56');}
  R(-76,-38,42,17,'#bbaa73');text('TRADE',-55,-25,9,'#4b5344');break;
 case 'stall':
  box(-98,-57,195,50,10,'#876b49');R(-108,-65,216,9,'#ab9564');
  for(let j=0;j<6;j++){R(-87+j*32,-86,24,20,j%2?'#526c57':'#a58a4e');R(-82+j*32,-83,12,5,'#d0b57b');}
  L([[-101,-68],[-101,-137],[104,-137],[104,-68]],steel,5);R(-99,-139,205,6,'#b09a6c');text('SALVAGE / FOOD',0,-117,13,'#c2b68a');break;
 case 'marketSign':
  L([[0,-2],[0,-158]],ink,10);L([[0,-2],[0,-158]],steel,7);R(-70,-154,142,61,ink);R(-65,-149,132,51,'#846b47');
  R(-62,-147,126,2,'#baa675');R(-62,-103,126,2,'#4e574b');rivets([[-62,-141],[59,-141],[-62,-110],[59,-110]]);
  text('OPEN MARKET',0,-126,13,'#d8c997');text('BARTER ONLY',0,-108,10,'#b0c0a1');break;
 case 'roadSign':
  L([[-8,-4],[0,-157]],ink,11);L([[-8,-4],[0,-157]],steel,7);P([[-42,-158],[20,-171],[56,-150],[45,-120],[-24,-110],[-50,-129]],'#8b835b',ink);
  L([[-41,-154],[20,-167],[50,-150]],'#bcad7b',2);rivets([[-39,-146],[41,-148],[-26,-118],[33,-123]],'#c7b880');
  text('DETOUR',0,-139,12,'#223a3c');L([[-27,-124],[20,-132],[12,-136]],ink,3);break;
 case 'generator':
  box(-72,-72,146,64,14,'#5e725a');R(-64,-65,57,43,ink);for(let j=0;j<6;j++)R(-60,-61+j*6,48,2,'#7c8d6c');R(10,-63,50,39,'#334e48');R(17,-55,17,13,'#b4ae7c');R(40,-55,9,9,'#875a44');R(19,-31,28,3,'#718d6e');
  L([[-52,-74],[-52,-94],[-29,-94],[-29,-75]],ink,5);R(-59,-9,19,8,ink);R(48,-9,19,8,ink);L([[77,-39],[95,-34],[96,-4],[118,1]],ink,4);break;
 case 'fuelDrums':
  drum(-29,-4,'#665e43');drum(14,0,'#6b7954');drum(54,-6,'#7f6446');R(-40,-33,14,9,'#c0ab6b');R(4,-29,16,9,'#d2bd78');break;
 }
}
