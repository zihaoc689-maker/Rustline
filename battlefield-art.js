// Original code-native terrain. Ground footprints come from the same authored
// rectangles as collision; raised walls and sunken pits never invent walkways.
import {FACTIONS} from './factions.js';

const PALETTES=Object.freeze({
 station:{sky:'#132a32',floor:'#46545a',joint:'#39484d',path:'#647275',edge:'#d0b77b',wall:'#526069',light:'#82908a'},
 stairs:{sky:'#272b30',floor:'#5b5852',joint:'#474b48',path:'#777369',edge:'#c6ad77',wall:'#716b60',light:'#a49b83'},
 warehouse:{sky:'#1e2930',floor:'#424e51',joint:'#333f44',path:'#596561',edge:'#c3a35d',wall:'#4d625e',light:'#8b9a7b'},
 tunnel:{sky:'#0e222b',floor:'#303f43',joint:'#25383b',path:'#48534f',edge:'#a9a77d',wall:'#445b5b',light:'#76897c'},
 workshop:{sky:'#222c2d',floor:'#4b5450',joint:'#374642',path:'#616d60',edge:'#cfb56b',wall:'#617262',light:'#a1aa87'},
 market:{sky:'#2a2a27',floor:'#655947',joint:'#514d40',path:'#887558',edge:'#c3b785',wall:'#7e6b4f',light:'#bea478'},
 ruins:{sky:'#292b32',floor:'#58544e',joint:'#424745',path:'#756753',edge:'#ad9b72',wall:'#77705e',light:'#ac9d80'},
 depot:{sky:'#1b2b2b',floor:'#45514c',joint:'#334641',path:'#5b6860',edge:'#bfaf6d',wall:'#5e705d',light:'#9baf8d'},
 quarantine:{sky:'#182527',floor:'#3b4540',joint:'#253737',path:'#697467',edge:'#d6ae65',wall:'#485a51',light:'#adb088'},
 ironworks:{sky:'#231f25',floor:'#4b4543',joint:'#342f31',path:'#635a51',edge:'#d1a06c',wall:'#664c42',light:'#a98972'},
 'dry-canal':{sky:'#1c3034',floor:'#60635a',joint:'#454e49',path:'#74776c',edge:'#e5bf75',wall:'#54635e',light:'#b2b7a0'},
 quarry:{sky:'#362c2b',floor:'#786853',joint:'#534c40',path:'#8c7b60',edge:'#dbc38e',wall:'#746650',light:'#bba888'},
});
const finite=v=>Number.isFinite(v);
import {skyline} from './scene-rim.js';
import {resurface,pitDetails} from './scene-floor.js';
import {sceneRoutes} from './scene-plan.js';
const kindOf=o=>String(o.battlefieldKind||o.kind||o.material||'wall').toLowerCase();
export const terrainIsPit=o=>/pit|trench|ditch|crater|trackbed|track[-_ ]?pit|pool|water/.test(kindOf(o));
const labelAt=(r,text,x,z,h=0,size=13,color='#d1cba9')=>{
 const p=r.project(x,z,h),c=r.ctx;c.save();c.font=`bold ${Math.max(8,Math.round(size*p.scale))}px Consolas`;c.textAlign='center';c.fillStyle=color;c.fillText(text,r.snap(p.x),r.snap(p.y));c.restore();
};
const ground=(r,x,z,w,d,color,stroke)=>r.groundRect(x,z,w,d,color,stroke);
const worldLine=(r,x,z,xx,zz,color,width=1,h=0,h2=h)=>r.line(r.project(x,z,h),r.project(xx,zz,h2),color,width*(r.project(x,z).scale||1));
const TERRAIN_OUTLINE='#142123';
const TERRAIN_SHADOW='#233233';
const EDGE_LIGHT='#ddd1aa70';
function floorTiles(r,area,key,palette){
 const {x,z,w,d}=area,l=x-w/2,t=z-d/2,stone=key==='market'||key==='stairs',tileW=stone?92:key==='station'?148:210,tileD=stone?70:key==='station'?110:150;
 ground(r,x,z,w,d,palette.floor);
 if(key==='ruins'){
  for(let xx=l+70;xx<l+w;xx+=157)for(let zz=t+50;zz<t+d;zz+=137){
   const n=(Math.floor(xx/157)+Math.floor(zz/137))%5;
   ground(r,xx,zz,48+n*10,25+n*3,n%2?'#6e604d55':'#303f4055');
   worldLine(r,xx-26,zz-7,xx-7,zz+2,'#a3987a44',2);
  }
 }else{
  for(let zz=t+tileD;zz<t+d;zz+=tileD)worldLine(r,l,zz,l+w,zz,palette.joint,1);
  for(let row=0,zz=t;zz<t+d;zz+=tileD,row++)for(let xx=l+tileW+(stone&&row%2?tileW/2:0);xx<l+w;xx+=tileW)worldLine(r,xx,zz,xx,Math.min(zz+tileD,t+d),palette.joint,1);
 }
 for(let xx=l+51;xx<l+w;xx+=181)for(let zz=t+41;zz<t+d;zz+=193){
  const shade=(Math.floor(xx/181)+Math.floor(zz/193))%3;
  ground(r,xx,zz,12+shade*4,3,shade?'#b4b09a22':'#142a2c33');
 }
}
function visibleGround(r,width,depth,margin=70){
 const corners=typeof r.screenToWorld==='function'&&[
  r.screenToWorld(-margin,-margin),r.screenToWorld(r.width+margin,-margin),
  r.screenToWorld(-margin,r.height+margin),r.screenToWorld(r.width+margin,r.height+margin),
 ];
 return corners?{xMin:Math.min(...corners.map(p=>p.x)),xMax:Math.max(...corners.map(p=>p.x)),zMin:Math.min(...corners.map(p=>p.z)),zMax:Math.max(...corners.map(p=>p.z))}:{xMin:0,xMax:width,zMin:0,zMax:depth};
}
function quarantineFloor(r,width,depth,palette){
 ground(r,width/2,depth/2,width,depth,palette.floor);
 const tileW=306,tileD=214,{xMin,xMax,zMin,zMax}=visibleGround(r,width,depth);
 for(let z=Math.max(0,Math.floor(zMin/tileD)*tileD);z<Math.min(depth,zMax);z+=tileD){
  const row=Math.floor(z/tileD),d=Math.min(tileD,depth-z);
  for(let x=Math.max(0,Math.floor(xMin/tileW)*tileW);x<Math.min(width,xMax);x+=tileW){
   const w=Math.min(tileW,width-x),mark=(row*7+Math.floor(x/tileW)*11)%9;
   ground(r,x+w/2,z+d/2,w-3,d-3,mark<4?'#44504a':mark<7?'#414b45':'#384440');
   worldLine(r,x+3,z+3,x+w-3,z+3,'#78816b45',2);
   worldLine(r,x+w-2,z+7,x+w-2,z+d-5,palette.joint+'bb',2);
   if(mark>=6){
    ground(r,x+w*.43,z+d*.63,w*.36,d*.13,'#283a3a99');
    ground(r,x+w*.65,z+d*.67,w*.27,d*.085,'#72857545');
   }
  }
 }
}
function ironworksFloor(r,width,depth,p){
 // Dark, decorative aprons behind both fences anchor the lamps and furnace stacks.
 // They stop at the authored boundary and do not add playable ground.
 ground(r,width/2,-78,width,156,'#323033','#3b3638');
 ground(r,width/2,depth+52,width,104,'#343033','#393438');
 for(let x=90;x<width-50;x+=230){
  ground(r,x,-82,102,11,'#52474880');
  worldLine(r,x-46,-134,x+46,-134,'#52484a',2);
  ground(r,x,depth+50,104,7,'#4e433e70');
 }
 ground(r,width/2,depth/2,width,depth,p.floor);
 const cellW=262,cellD=196,{xMin,xMax,zMin,zMax}=visibleGround(r,width,depth);
 const colors=['#514646','#514a44','#514747','#494144','#4b4543','#484342'];
 for(let z=Math.max(0,Math.floor(zMin/cellD)*cellD);z<Math.min(depth,zMax);z+=cellD)
  for(let x=Math.max(0,Math.floor(xMin/cellW)*cellW);x<Math.min(width,xMax);x+=cellW){
   const w=Math.min(cellW,width-x),d=Math.min(cellD,depth-z),mark=(Math.floor(x/cellW)*17+Math.floor(z/cellD)*11)%13;
   ground(r,x+w/2,z+d/2,w,d,colors[mark%colors.length]);
   for(let i=0;i<3;i++){
    const xx=x+w*(.14+((mark*7+i*3)%9)*.075),zz=z+d*(.2+i*.27);
    ground(r,xx,zz,24+mark*2,10+i*3,i%2?'#9e744750':'#2a292c43');
    ground(r,xx+6,zz-4,12,4,'#8d705149');
   }
   if(mark%4===0){worldLine(r,x+w*.12,z+d*.41,x+w*.55,z+d*.56,'#2d2c3050',3);worldLine(r,x+w*.55,z+d*.56,x+w*.89,z+d*.47,'#2d2c3050',3);}
  }
}
function armorMapFloor(r,width,depth,p,canal,view){
 ground(r,width/2,depth/2,width,depth,p.floor);
 const cellW=246,cellD=176;
 const colors=canal?['#64675d','#62665d','#65695d','#5f655c','#62645b']:['#74644f','#7a6953','#806e54','#75624e','#76654f'];
 for(let z=Math.max(0,Math.floor(view.zMin/cellD)*cellD);z<Math.min(depth,view.zMax);z+=cellD)
  for(let x=Math.max(0,Math.floor(view.xMin/cellW)*cellW);x<Math.min(width,view.xMax);x+=cellW){
   const w=Math.min(width-x,cellW),d=Math.min(depth-z,cellD),mark=(Math.floor(x/cellW)*23+Math.floor(z/cellD)*13)%11;
   ground(r,x+w/2,z+d/2,w,d,colors[mark%colors.length]);
   for(let i=0;i<3;i++){
    const xx=x+w*(.18+((mark*7+i*3)%9)*.075),zz=z+d*(.23+i*.26);
    const dark=canal?'#36433f40':'#43392c50',light=canal?'#aaa38445':'#c3a87855';
    ground(r,xx,zz,20+mark*2,7+i*3,i===1?light:dark);
    if(mark%3===0)ground(r,xx+13,zz-8,12,4,light);
   }
  }
}
function ribbon(r,points,width,color,outline){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);if(!n)continue;
  const ox=-dz/n*width/2,oz=dx/n*width/2;
  r.poly([[a.x+ox,a.z+oz],[b.x+ox,b.z+oz],[b.x-ox,b.z-oz],[a.x-ox,a.z-oz]].map(([x,z])=>r.project(x,z)),color,outline);
 }
}
function stripes(r,a,color,step=50,orientation='x'){
 const l=a.x-a.w/2,t=a.z-a.d/2;
 if(orientation==='x')for(let x=l+12;x<l+a.w-8;x+=step)ground(r,x,a.z,Math.min(14,step/3),Math.max(2,a.d-10),color);
 else for(let z=t+10;z<t+a.d-8;z+=step)ground(r,a.x,z,Math.max(2,a.w-10),Math.min(9,step/3),color);
}
function rails(r,a){
 const l=a.x-a.w/2,rr=a.x+a.w/2,span=Math.min(a.d*.26,51);
 ground(r,a.x,a.z,a.w,a.d,'#283b3e');
 for(let x=l+17;x<rr;x+=58){
  worldLine(r,x,a.z-span-19,x,a.z+span+19,'#17292c',13);
  worldLine(r,x,a.z-span-19,x,a.z+span+19,'#75684d',8);
  worldLine(r,x+4,a.z-span-19,x+4,a.z+span+19,'#a28e69',2);
  for(const z of [a.z-span,a.z+span])ground(r,x,z,16,17,'#504a3f');
 }
 for(const z of [a.z-span,a.z+span]){worldLine(r,l,z,rr,z,'#182d33',7);worldLine(r,l,z-1,rr,z-1,'#b0b4a1',2);}
}
function ironworksRegion(r,a,k,p){
 const l=a.x-a.w/2,rr=a.x+a.w/2,t=a.z-a.d/2,b=a.z+a.d/2;
 if(k==='armormotorpool'){
  ground(r,a.x,a.z,a.w,a.d,'#474a49','#7e7e6fa0');
  ground(r,a.x,a.z,a.w-52,a.d-58,'#5d6057','#313936');
  for(const x of [l+31,rr-31])for(let z=t+50;z<b-30;z+=76)ground(r,x,z,7,34,'#aab19e99');
  for(const z of [a.z-360,a.z+360]){
   ground(r,a.x,z,214,166,'#4a5350','#859385');
   ground(r,a.x,z,88,14,'#9eb19a75');ground(r,a.x,z,14,66,'#9eb19a75');
  }
 }else if(k==='ironworksrailyard'){
  ground(r,a.x,a.z,a.w,a.d,'#464c4e','#777a6f');
  for(let x=l+34;x<rr-22;x+=154){
   ground(r,x,t+24,70,8,'#7d807461');ground(r,x,b-20,51,7,'#aa9b7360');
   worldLine(r,x,t+39,x,t+167,'#313a3db0',2);
  }
  worldLine(r,l+24,b-35,rr-24,b-35,'#313a3dbb',4);
 }else if(k==='ironworkscastingyard'||k==='ironworkscastingapron'){
  const core=k==='ironworkscastingapron';
  ground(r,a.x,a.z,a.w,a.d,core?'#776858':'#5a4d44',core?'#a2845f':'#6d594c');
  const step=core?143:247;
  for(let x=l+step;x<rr-8;x+=step)worldLine(r,x,t,x,b,'#37343466',2);
  for(let z=t+97;z<b-8;z+=core?117:161)worldLine(r,l,z,rr,z,'#39333366',2);
  if(core){
   for(const z of [t+25,b-25])for(let x=l+32;x<rr-21;x+=48)worldLine(r,x-13,z+10,x+13,z-10,'#c5a26b8c',5);
   for(const x of [l+22,rr-22])for(let z=t+50;z<b-20;z+=58)ground(r,x,z,5,25,'#bc935c85');
  }
 }else if(k==='ironworksslagyard'){
  ground(r,a.x,a.z,a.w,a.d,'#5c4840','#6d5245');
  const {xMin,xMax,zMin,zMax}=visibleGround(r,rr,b),step=174;
  for(let x=l+58+Math.max(0,Math.floor((xMin-l-58)/step))*step;x<Math.min(rr-28,xMax);x+=step)
   for(let z=t+44+Math.max(0,Math.floor((zMin-t-44)/135))*135;z<Math.min(b-25,zMax);z+=135){
    const n=Math.floor(x/174)*7+Math.floor(z/135)*3;
    ground(r,x,z,36+n%5*8,25,n%3===0?'#80554780':'#3c343480');
    worldLine(r,x-22,z+10,x+11,z+18,'#a06e4268',2);
   }
 }else if(k==='ironworkscrossover'){
  ground(r,a.x,a.z,a.w,a.d,'#675b4e','#8d7864');
  for(const x of [l+15,rr-15])worldLine(r,x,t+9,x,b-9,'#292d30b0',4);
  for(let z=t+31;z<b-20;z+=83)ground(r,a.x,z,6,44,'#b9a48791');
 }else return false;
 if(a.label)labelAt(r,a.label,a.x,k==='ironworkscastingapron'?t+62:a.z,0,17,p.edge+'d8');
 return true;
}
function drawIronworksRoute(r,route){
 const width=route.width,points=route.points;
 if(route.id.endsWith('-link'))return; // The two link lanes already exist as painted aprons.
 const colors={freight:['#232e35','#49595d','#b3b58b99'],casting:['#393133','#665d53','#d1ae7caa'],slag:['#392f32','#694f41','#ad855f99']};
 const [edge,surface,line]=colors[route.id];
 const normals=points.slice(1).map((b,i)=>{
  const a=points[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  return {x:-dz/length,z:dx/length};
 });
 const joinedRibbon=(halfWidth,fill)=>{
  const positive=[],negative=[];
  for(let i=0;i<points.length;i++){
   const p=points[i],a=normals[Math.max(0,i-1)],b=normals[Math.min(normals.length-1,i)];
   const miter=halfWidth/Math.max(1,1+a.x*b.x+a.z*b.z),ox=(a.x+b.x)*miter,oz=(a.z+b.z)*miter;
   positive.push(r.project(p.x+ox,p.z+oz));negative.push(r.project(p.x-ox,p.z-oz));
  }
  r.poly(positive.concat(negative.reverse()),fill);
 };
 joinedRibbon(width/2+7,edge);
 joinedRibbon(width/2,surface);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  for(let p=32;p<length-26;p+=103){
   const q=Math.min(p+52,length-14);
   worldLine(r,a.x+dx*p/length,a.z+dz*p/length,a.x+dx*q/length,a.z+dz*q/length,line,4);
  }
  for(let p=54;p<length-41;p+=235){
   const direction=Math.floor(p/235)%2===0?1:-1,{x:nx,z:nz}=normals[i-1],offset=direction*width*.39;
   const x=a.x+dx*p/length+nx*offset,z=a.z+dz*p/length+nz*offset;
   ground(r,x,z,18,5,line);
   worldLine(r,x-21,z+direction*34,x+36,z+direction*38,edge+'48',5);
  }
 }
}
const ARMOR_ROADS={
 'north-bridge':['#344348','#85918a','#ece0ac'],
 'central-lock':['#354745','#747d6d','#e5bd75'],
 'south-levee':['#494739','#8d805c','#c7ac72'],
 'west-bank':['#49534b','#626d5e','#a6ae8a'],
 'east-bank':['#49534b','#626d5e','#a6ae8a'],
 'north-ramp':['#5b5140','#9b8866','#d5bd87'],
 'extraction-road':['#6f6048','#a18c68','#c8b283'],
 'south-ramp':['#5b5140','#9b8866','#d5bd87'],
};
function drawArmorRoad(r,route,quarry,view){
 const {points,width}=route;
 if(!points||points.length<2)return;
 const [edge,surface,paint]=ARMOR_ROADS[route.id]||(quarry?['#645741','#877458','#b29e74']:['#46524d','#697266','#c5ca9d']);
 const normals=points.slice(1).map((b,i)=>{
  const a=points[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  return {x:-dz/length,z:dx/length,length};
 });
 for(const [halfWidth,color] of [[width/2+6,edge],[width/2,surface]]){
  const left=[],right=[];
  for(let i=0;i<points.length;i++){
   const p=points[i],a=normals[Math.max(0,i-1)],b=normals[Math.min(normals.length-1,i)];
   const miter=halfWidth/Math.max(1.3,1+a.x*b.x+a.z*b.z);
   const ox=(a.x+b.x)*miter,oz=(a.z+b.z)*miter;
   left.push(r.project(p.x+ox,p.z+oz));
   right.push(r.project(p.x-ox,p.z-oz));
  }
  r.poly(left.concat(right.reverse()),color);
 }
 for(let i=0;i<normals.length;i++){
  const a=points[i],{x:nx,z:nz,length}=normals[i],ux=nz,uz=-nx;
  const offsets=quarry?[-width*.35,width*.35]:[0,-width*.41,width*.41];
  for(let distance=22;distance<length-40;distance+=quarry?104:120){
   const x=a.x+ux*distance,z=a.z+uz*distance;
   if(x<view.xMin-width||x>view.xMax+width||z<view.zMin-width||z>view.zMax+width)continue;
   for(const offset of offsets){
    const xx=x+nx*offset,zz=z+nz*offset,tail=offset===0?51:35;
    worldLine(r,xx,zz,xx+ux*tail,zz+uz*tail,paint+(offset===0?'a5':'63'),offset===0?4:3);
   }
  }
 }
}

const ARMOR_REGIONS={
 canalbank:['#56655a','#8b9a7e','#394d48','#a8a989'],
 canalbed:['#3b4b49','#627266','#314441','#919c84'],
 canalbridge:['#838d80','#7f9a8c','#4c5f5a','#e4c68c'],
 canallockapron:['#657568','#8b9b7e','#40544c','#c1ad79'],
 canallevee:['#82785d','#9b8e64','#584f3f','#bbae82'],
 quarrypad:['#988365','#ae9a70','#786651','#c2a877'],
 quarrybench:['#665a48','#a48c67','#544837','#aa9068'],
 quarryyard:['#837251','#a99665','#625841','#cabc8c'],
 armormotorpool:['#4e5e55','#94a18a','#394d45','#a2b297'],
};
function drawArmorRegion(r,a,view){
 const k=String(a.kind).toLowerCase(),colors=ARMOR_REGIONS[k];
 if(!colors)return;
 const l=a.x-a.w/2,rr=a.x+a.w/2,t=a.z-a.d/2,b=a.z+a.d/2;
 if(l>view.xMax||rr<view.xMin||t>view.zMax||b<view.zMin)return;
 const [surface,trim,joint,accent]=colors;
 ground(r,a.x,a.z,a.w,a.d,surface,trim+'9c');
 if(k==='canalbed')return;
 const slab=k==='canalbridge'||k==='canallockapron'||k==='armormotorpool';
 const stepX=slab?156:224,stepZ=slab?120:165;
 for(let z=t+stepZ;slab&&z<b;z+=stepZ)if(z>=view.zMin&&z<=view.zMax)
  worldLine(r,Math.max(l,view.xMin),z,Math.min(rr,view.xMax),z,joint+'8c',2);
 for(let x=l+41;x<rr-18;x+=stepX){
  if(x<view.xMin-40||x>view.xMax+40)continue;
  if(slab){
   worldLine(r,x,t+4,x,b-4,joint+'88',3);
   for(const z of [t+15,b-15])ground(r,x,z,23,7,accent+'db');
  }else for(let z=t+36;z<b-25;z+=stepZ){
   if(z<view.zMin-20||z>view.zMax+20)continue;
   const mark=(Math.floor(x/stepX)*7+Math.floor(z/stepZ)*11)%7;
   ground(r,x,z,32+mark*6,12+mark,joint+'52');
   ground(r,x+mark*3,z-7,18+mark*5,3,accent+'68');
   if(k==='quarrybench'&&mark%2===0)worldLine(r,x-27,z+8,x+47,z+13,accent+'88',4);
  }
 }
 for(const z of [t+7,b-8])worldLine(r,l+9,z,rr-9,z,trim+'b0',slab?4:2);
 if(k==='armormotorpool'){
  for(const x of [l+28,rr-28])for(let z=t+36;z<b-18;z+=58)ground(r,x,z,5,26,accent+'b5');
  for(const z of [a.z-a.d*.32,a.z,a.z+a.d*.32]){
   ground(r,a.x,z,166,116,joint,trim);
   ground(r,a.x,z,58,9,accent+'96');
   ground(r,a.x,z,9,58,accent+'96');
  }
 }
}

function drawArmorMap(r,map,width,depth,p){
 const view=visibleGround(r,width,depth,95),canal=map.key==='dry-canal';
 armorMapFloor(r,width,depth,p,canal,view);
 for(const area of map.layout.regions)drawArmorRegion(r,area,view);
 for(const route of map.layout.routes)drawArmorRoad(r,route,!canal,view);
 for(const {label,x,z,d,kind} of map.layout.regions){
  if(!label||x<view.xMin||x>view.xMax||z<view.zMin-d/2||z>view.zMax+d/2)continue;
  const labelZ=kind==='armorMotorPool'?z+d*.21:z-d*.34;
  labelAt(r,label,x,labelZ,0,19,p.edge+'d8');
 }
}

function drawRegion(r,a,key,p){
 if(![a.x,a.z,a.w,a.d].every(finite)||a.w<=0||a.d<=0)return;
 const k=String(a.kind||'floor').toLowerCase(),l=a.x-a.w/2,t=a.z-a.d/2;
 if(key==='ironworks'&&ironworksRegion(r,a,k,p))return;
 if(k==='coalitionpad'){
  ground(r,a.x,a.z,a.w,a.d,'#485e57','#8caa946d');
  ground(r,a.x,a.z,a.w-68,a.d-66,'#384f49','#83968069');
  for(const z of [t+22,t+a.d-22])for(let x=l+15;x<l+a.w-15;x+=39)ground(r,x,z,21,10,'#dfb17190');
  ground(r,a.x,a.z-93,97,16,'#6f9986');
  ground(r,a.x,a.z-93,17,72,'#6f9986');
  const lane=/^coalition-([0-2])$/.exec(a.id)?.[1];
  const faction=FACTIONS[r.game?.coalitionFactions?.[lane]];
  const label=faction?faction.label+'防线':a.label;
  labelAt(r,label,a.x,a.z+100,0,17,'#c2d5b4');
  return;
 }
 if(k==='quarantinegate'){
  ground(r,a.x,a.z,a.w,a.d,'#353e3b','#923f2f77');
  for(const x of [l+31,l+a.w-28]){
   worldLine(r,x,t,x,t+a.d,'#bc724b99',4);
   for(let z=t+26;z<t+a.d-10;z+=91)ground(r,x,z,26,33,'#ad634575');
  }
  labelAt(r,a.label,a.x,a.z-325,0,15,'#de9e71');
  return;
 }
 if(k==='breach'){
  ground(r,a.x,a.z,a.w,a.d,'#543f3a','#b379557a');
  if(a.side==='north'||a.side==='south'){
   const tip=a.z+(a.side==='north'?24:-24);
   for(let x=l+35;x<l+a.w-34;x+=76){
    worldLine(r,x-25,a.z,x,tip,'#d78a5aa3',7);
    worldLine(r,x,tip,x+25,a.z,'#d78a5aa3',7);
   }
  }else{
   for(let x=l+35;x<l+a.w-15;x+=60){
    worldLine(r,x,a.z-46,x-24,a.z,'#d78a5aa3',7);
    worldLine(r,x-24,a.z,x,a.z+46,'#d78a5aa3',7);
   }
  }
  return;
 }
 let color=a.color||p.path;
 if(/track|rail/.test(k)){rails(r,a);return;}
 if(/plaza|courtyard|platform|landing|concrete|pav/.test(k))color=a.color||(key==='market'?'#8b7858':key==='station'?'#727d79':'#73786b');
 if(/earth|rubble|dirt|gravel/.test(k))color=a.color||(key==='tunnel'?'#4a5149':'#79684e');
 if(/road|asphalt|vehicle/.test(k))color=a.color||'#38494a';
 if(/water/.test(k))color=a.color||'#23464b';
 ground(r,a.x,a.z,a.w,a.d,color,/platform|plaza|landing/.test(k)?p.edge+'88':undefined);
 if(/floor|yard|tunnel|street/.test(k)){
  for(let x=l+150;x<l+a.w;x+=150)worldLine(r,x,t,x,t+a.d,p.joint+'77');
  for(let z=t+125;z<t+a.d;z+=125)worldLine(r,l,z,l+a.w,z,p.joint+'66');
 }
 if(/earth|rubble|dirt|gravel|broken/.test(k))for(let x=l+43;x<l+a.w-10;x+=139)for(let z=t+31;z<t+a.d-10;z+=117)ground(r,x,z,29,11,Math.floor(x/139)%2?'#a3936a25':'#253a3d33');
 if(/tunnel/.test(k))for(const z of [t+10,t+a.d-10])worldLine(r,l,z,l+a.w,z,'#a9ad7f77',3);
 if(/stair|ramp/.test(k)){
  stripes(r,a,'#b6b09a77',36,a.w>a.d?'x':'z');
  if(a.w>a.d){worldLine(r,l,t,l+a.w,t,'#d0bf8b',4);worldLine(r,l,t+a.d,l+a.w,t+a.d,'#293d3b',5);}
  else{worldLine(r,l,t,l,t+a.d,'#d0bf8b',4);worldLine(r,l+a.w,t,l+a.w,t+a.d,'#293d3b',5);}
 }else if(/cross|bridge/.test(k)){
  if(key!=='tunnel'||!r.game?.scene)stripes(r,a,key==='station'?'#b4a68a':'#d0bd7a',27,a.w>a.d?'x':'z');
  ground(r,a.x,t+7,a.w,7,'#263a3d');ground(r,a.x,t+a.d-7,a.w,7,'#263a3d');
 }else if(/aisle|service|road|vehicle|lane/.test(k)&&['warehouse','workshop','depot'].includes(key)){
  for(const zz of [t+8,t+a.d-8])for(let x=l+8;x<l+a.w-20;x+=108)ground(r,x+35,zz,70,3,p.edge+'99');
 }else if(/plaza|courtyard|platform|landing/.test(k)){
  for(let x=l+120;x<l+a.w;x+=120)worldLine(r,x,t,x,t+a.d,'#374b4844');
  for(let z=t+100;z<t+a.d;z+=100)worldLine(r,l,z,l+a.w,z,'#374b4844');
 }
 if(/platform/.test(k)){
  for(const zz of [t+12,t+a.d-12]){ground(r,a.x,zz,a.w-16,9,'#d1b778');for(let x=l+10;x<l+a.w-10;x+=31)ground(r,x,zz,5,5,'#665f4c');}
 }
 if(a.label&&a.w>250&&a.d>110&&(!r.game?.scene||!['station','quarantine','stairs','tunnel','warehouse','market','workshop','depot'].includes(key)))labelAt(r,a.label,a.x,a.z,0,13,p.edge+'b0');
}
function boundary(r,map,width,depth,p){
 const key=map.key;
 if(['station','tunnel','warehouse','workshop'].includes(key)){
  const h=key==='tunnel'?98:85;
  for(let x=0;x<width;x+=260){
   const end=Math.min(x+260,width),b=r.project(x,-18),q=r.project(end,-18),a=r.project(x,-18,h),d=r.project(end,-18,h);
   r.poly([b,q,d,a],p.wall,TERRAIN_OUTLINE);
   r.line(a,d,TERRAIN_OUTLINE,5*a.scale);
   worldLine(r,x+8,-18,end-4,-18,EDGE_LIGHT,3,h-5);
   worldLine(r,x+1,-18,end-2,-18,TERRAIN_SHADOW,6,7);
   for(let hh=22;hh<h;hh+=24)worldLine(r,x,-18,end,-18,'#263b3c',2,hh);
   worldLine(r,x+7,-18,x+7,-18,p.light,4,0,h);
   if(key==='tunnel'){worldLine(r,x+18,-17,end-17,-17,'#8f9a7c',5,48);worldLine(r,x+18,-17,end-17,-17,'#324c4b',2,52);}
  }
 }else{
  for(let x=50;x<width;x+=210){worldLine(r,x,-14,x,-14,'#192f32',5,0,65);worldLine(r,x,-14,x+150,-14,'#647267',2,65);}
 }
 for(const z of [6,depth-6]){worldLine(r,0,z,width,z,p.edge+'99',2);for(let x=32;x<width;x+=132)ground(r,x,z,48,4,p.edge+'55');}
}

/** Returns false for legacy renderer fixtures without an authored layout. */
export function drawBattlefieldGround(r,map,game=r.game){
 if(!map?.layout)return false;
 const width=game?.width||map.width,depth=game?.depth||map.depth,p=PALETTES[map.key]||PALETTES.station;
 r.rect(0,0,r.width,r.height,p.sky);
 if(map.key==='ironworks'){
  ironworksFloor(r,width,depth,p);
  for(const a of map.layout.regions||[])drawRegion(r,a,map.key,p);
  for(const route of map.layout.routes||[])drawIronworksRoute(r,route);
 }else if(map.key==='dry-canal'||map.key==='quarry'){
  drawArmorMap(r,map,width,depth,p);
 }else{
  if(map.key==='quarantine')quarantineFloor(r,width,depth,p);
  else floorTiles(r,{x:width/2,z:depth/2,w:width,d:depth},map.key,p);
  for(const route of (game?.scene?sceneRoutes(map):map.layout.routes||[]))if(route.points?.length>1)ribbon(r,route.points,route.width||160,p.path+'99');
  for(const a of map.layout.regions||[])drawRegion(r,a,map.key,p);
 }
 resurface(r,map);
 boundary(r,map,width,depth,p);
 skyline(r,map);
 for(const rear of game?.rearDefenses||[]){
  const w=rear.team===0?rear.frontX:width-rear.frontX;
  ground(r,rear.team===0?w/2:width-w/2,rear.ownerFaction?rear.z:depth/2,w,rear.ownerFaction?660:depth,rear.team===0?'#37778317':'#c38d4917');
 }
 // Holes are ground geometry; soldiers and their weapons always draw over them.
 for(const c of game?.covers||[])if(c.terrainSolid&&terrainIsPit(c)){drawTerrainObstacle(r,c);pitDetails(r,c);}
 return true;
}

function footprint(r,o,h=0){const l=o.x-o.w/2,rr=o.x+o.w/2,t=o.z-o.d/2,b=o.z+o.d/2;return [[l,t],[rr,t],[rr,b],[l,b]].map(([x,z])=>r.project(x,z,h));}
function hatchEdge(r,o,color){
 const l=o.x-o.w/2,t=o.z-o.d/2,rr=l+o.w,b=t+o.d;
 for(let x=l+10;x<rr-5;x+=38){ground(r,x,t+7,20,8,color);ground(r,x,b-7,20,8,color);}
 for(let z=t+18;z<b-9;z+=48){ground(r,l+7,z,8,24,color);ground(r,rr-7,z,8,24,color);}
}

function terrainFace(r,points,color,width){
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];
  r.line(a,b,color,width*(a.scale||1));
 }
}

function paintPitRim(r,o,k,base,l,rr,t,b){
 terrainFace(r,base,TERRAIN_OUTLINE,5);
 const bevel=Math.min(12,o.w*.08,o.d*.08);
 // Beveled rim read as paired light and dark edges around the ground inset.
 worldLine(r,l+bevel,t+bevel,rr-bevel,t+bevel,TERRAIN_SHADOW,4);
 worldLine(r,l+bevel,b-bevel,rr-bevel,b-bevel,EDGE_LIGHT,3);
 worldLine(r,l+bevel,t+bevel,l+bevel,b-bevel,TERRAIN_SHADOW,4);
 worldLine(r,rr-bevel,t+bevel,rr-bevel,b-bevel,EDGE_LIGHT,3);
 const steel=/rail|track|service/.test(k);
 for(let x=l+23;x<rr-23;x+=61){
  if(steel){
   for(const z of [t+9,b-9]){
    ground(r,x,z,9,8,TERRAIN_SHADOW);
    ground(r,x-1,z-1,4,4,'#d0b88f');
   }
  }else{
   const z=t+19+(Math.floor(x/61)%3)*8;
   ground(r,x,z,13,6,'#6d6250');
   ground(r,x+5,z+5,6,5,'#3b4038');
  }
 }
}

function fixedTerrainTrim(r,base,top,l,rr,t,b,h){
 // Heavy lower and right edges give the light roof a silhouette at small zooms.
 terrainFace(r,top,TERRAIN_OUTLINE,5);
 for(const i of [2,3])r.line(top[i],base[i],TERRAIN_OUTLINE,4*(top[i].scale||1));
 r.line(base[3],base[2],TERRAIN_OUTLINE,5*(base[3].scale||1));
 worldLine(r,l+5,t+5,rr-5,t+5,EDGE_LIGHT,3,h);
 worldLine(r,l+5,t+5,l+5,b-5,EDGE_LIGHT,3,h);
 worldLine(r,l+4,b,rr-4,b,'#202d2c',4,h*.11);
}

function fixedTerrainDetails(r,o,k,h,material){
 const l=o.x-o.w/2,rr=o.x+o.w/2,t=o.z-o.d/2,b=o.z+o.d/2;
 const roofShape=(points,fill,stroke)=>r.poly(points.map(([x,z])=>r.project(x,z,h+.7)),fill,stroke);
 const roof=(x,z,w,d,fill,stroke)=>roofShape([[x,z],[x+w,z],[x+w,z+d],[x,z+d]],fill,stroke);
 const wall=(x,y,w,high,fill,stroke)=>r.poly([[x,y],[x+w,y],[x+w,y+high],[x,y+high]].map(([a,q])=>r.project(a,b,q)),fill,stroke);
 const wallEdge=(x,y,xx,yy,fill,width)=>worldLine(r,x,b,xx,b,fill,width,y,yy);
 const masonry=material==='brick'||k==='marketblock',fabric=k==='marketstall',fractured=/ruin|rubble|broken|slagrampart/.test(k);
 const fittings=/engine|machine|quarantinefilter|coolingbank|blastfurnace/.test(k);
 if(fractured){
  for(let x=l+21,i=0;x<rr-33;x+=64,i++){
   const z=t+o.d*(.22+(i*2%5)*.11),end=Math.min(x+47,rr-8);
   roofShape([[x,z],[x+17,z],[x+19,z+9],[end,z+11],[end-8,z+21],[x+12,z+25],[x+12,z+19],[x,z+18]],i%2?'#675d4a':'#746751','#4f483e');
   roof(x+3,z+2,12,5,'#beb18c70');
   roof(x+19,z+16,10,4,'#b5a18770');
   worldLine(r,x+6,z+10,x+17,z+22,'#3c3a34',3,h+1);
   worldLine(r,x+17,z+22,end,z+17,'#3c3a34',3,h+1);
   const y=h*(i%3===0?.59:.41),w=19+(i%2)*9;
   wall(x+9,y,w,h*.15,'#4b423a',TERRAIN_SHADOW);
   wallEdge(x+10,y+1,x+w+7,y+1,'#a08c668e',2);
  }
  return;
 }
 if(o.w>=70&&o.d>=55){
  const rim=Math.min(13,o.d*.13);
  roof(l+7,b-rim-3,o.w-14,rim,'#24353437');
  worldLine(r,l+8,b-rim-4,rr-8,b-rim-4,EDGE_LIGHT,2,h+1);
 }
 if(k==='ticketbooth'){
  const a=l+o.w*.17,bb=rr-o.w*.17,low=h*.34,high=h*.83,frame='#202b2c';
  wallEdge(a-5,low-4,bb+5,low-4,frame,6);
  wallEdge(a-4,low-2,bb+4,low-2,'#a69e81',2);
  for(const [x,y] of [[a+8,high-13],[bb-21,high-22]]){
   wall(x,y,16,5,'#b4c6a977');
   wall(x+3,y-4,6,4,'#b4c6a944');
  }
 }
 const step=fabric?52:material==='cargo'?96:masonry?106:124;
 for(let x=l+17,i=0;x<rr-33;x+=step,i++){
  const span=Math.min(step-14,rr-10-x);
  if(fabric){
   worldLine(r,x,t+6,x,b-7,'#413a324d',3,h+1);
   worldLine(r,x+4,t+6,x+4,b-7,'#e1cca377',2,h+2);
   wall(x,h*.79,span,h*.12,i%2?'#665445':'#75634b');
   wallEdge(x,h*.78,x+span,h*.78,'#312a24',2);
  }else if(masonry){
   roof(x,t+o.d*.25,span,o.d*.48,i%2?'#5e5a4c35':'#dac1982b','#544f435c');
   worldLine(r,x+3,t+o.d*.27,x+span-4,t+o.d*.27,'#decca26e',2,h+2);
   if(k==='marketblock'){
    const width=span*.58,y=h*.32;
    wall(x+8,y,width,h*.32,'#253537',TERRAIN_OUTLINE);
    wall(x+12,y+3,width-8,h*.22,'#7181795f');
    wallEdge(x+8,y-3,x+width+12,y-3,'#d0b48b',3);
    wallEdge(x+8+width/2,y+4,x+8+width/2,y+h*.3,'#32484b',3);
   }
  }else if(fittings){
   const z=t+o.d*.18,d=Math.min(20,o.d*.22);
   roof(x,z,span,d,'#40524b','#273c3b');
   worldLine(r,x+5,z+4,x+span-4,z+4,'#aeb399',2,h+1);
   for(let slot=12;slot<span-4;slot+=12)worldLine(r,x+slot,z+5,x+slot,z+d-4,'#657b70',2,h+2);
   wall(x,h*.13,Math.min(span,17),h*.09,'#b79962',TERRAIN_SHADOW);
  }else{
   worldLine(r,x,t+9,x,b-11,'#253e3a5c',3,h+1);
   worldLine(r,x+3,t+11,x+3,b-12,'#ddd3aa75',2,h+1);
   const plate=Math.min(span,33),y=h*.2;
   wall(x+5,y,plate,h*.135,'#46574f',TERRAIN_SHADOW);
   wallEdge(x+8,y+h*.1,x+plate+1,y+h*.1,'#bebe9d91',2);
  }
  if(!fabric)for(const d of [0,span-9]){
   const xx=x+4+d,hh=h*.88;
   wall(xx,hh,4,4,TERRAIN_SHADOW);
   wall(xx+1,hh+2,2,2,'#d8cbae');
  }
 }
}
const ironworksObstacles=new Set(['castingshed','blastfurnace','coolingbank','slagrampart','rollingstock']);
function ironworksObstacle(r,o,k,l,rr,t,b,h,ink){
 const panel=(x,z,w,d,e,fill)=>r.poly([[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([a,b])=>r.project(a,b,e)),fill,ink);
 const front=(x,w,bottom,height,color)=>r.poly([[x,bottom],[x+w,bottom],[x+w,height],[x,height]].map(([a,c])=>r.project(a,b+.3,c)),color,ink);
 const paint={castingshed:['#735647','#aa886c'],blastfurnace:['#775648','#9e7158'],coolingbank:['#435c5c','#769087'],slagrampart:['#594746','#705552'],rollingstock:['#615851','#92765f']}[k];
 panel(l,t,o.w,o.d,h+1,paint[1]);
 front(l,o.w,0,h,paint[0]);
 worldLine(r,l+7,b+1,rr-7,b+1,'#201d22',5,5);
 worldLine(r,l+7,b+1,rr-7,b+1,'#241e22',3,h-12);
 if(k==='blastfurnace'){
  for(let x=l+33;x<rr-70;x+=110){
   panel(x,t+32,64,o.d-83,h+2,'#4f4647');
   for(let z=t+44;z<b-56;z+=22)worldLine(r,x+8,z,x+54,z,'#a18465',4,h+3);
   front(x-3,70,19,h-24,'#482f30');
   front(x+8,48,28,h-36,'#272329');
   front(x+14,36,40,48,'#d07b4d');
   worldLine(r,x+16,b+2,x+46,b+2,'#ecae6d',3,45);
  }
  worldLine(r,l+9,t+12,rr-11,t+12,'#64453c',9,h+4);
  worldLine(r,l+9,t+9,rr-11,t+9,'#d1a06e',2,h+6);
 }else if(k==='coolingbank'){
  for(const z of [t+23,b-27]){
   worldLine(r,l+12,z,rr-11,z,'#313c40',12,h+3);
   worldLine(r,l+12,z-2,rr-11,z-2,'#a2a68a',3,h+4);
  }
  for(let x=l+19;x<rr-50;x+=69){
   panel(x,t+47,49,o.d-92,h+1,'#3e5256');
   for(let z=t+48;z<b-53;z+=14)worldLine(r,x+3,z,x+45,z,'#8b9c8b',2,h+3);
   front(x,49,26,h-30,'#283d41');
   worldLine(r,x+4,b+2,x+44,b+2,'#4e6967',3,32);
  }
 }else if(k==='castingshed'){
  for(let x=l+21;x<rr-20;x+=59){
   worldLine(r,x,t+5,x,b-6,'#67493e',4,h+2);
   worldLine(r,x+4,t+5,x+4,b-6,'#bc9b78',2,h+3);
   worldLine(r,x,b+2,x,b+2,'#483638',4,7,h-13);
  }
  for(let x=l+40;x<rr-92;x+=170){
   front(x,76,19,69,'#3e3438');
   front(x+6,64,21,64,'#534542');
   for(let hh=29;hh<64;hh+=8)worldLine(r,x+8,b+1,x+66,b+1,'#a57f62',2,hh);
  }
  worldLine(r,l+6,t+o.d*.54,rr-6,t+o.d*.54,'#67493f',9,h+4);
 }else if(k==='rollingstock'){
  panel(l+8,t+11,o.w-16,o.d-22,h+1,'#4e4544');
  for(let x=l+18;x<rr-18;x+=36){
   worldLine(r,x,t+11,x,b-11,'#90755e',3,h+2);
   worldLine(r,x,b+2,x,b+2,'#9e8065',2,10,h-16);
  }
  worldLine(r,l+6,b+1,rr-6,b+1,'#b8916b',3,22);
  front(l+o.w*.61,46,31,53,'#444344');
  labelAt(r,'12',l+o.w*.61+23,b+2,35,12,'#e4c491');
 }else{
  for(let x=l+21;x<rr-18;x+=34){
   const offset=(Math.floor(x/34)*13)%7,dx=9+offset*3,z=t+36+offset*13;
   panel(x,z,dx,Math.min(19+offset*7,b-z-8),h+2,offset%2?'#846654':'#43363c');
   worldLine(r,x,b+2,x+12,b+2,offset%2?'#342b32':'#856451',3,14+offset*5);
  }
  worldLine(r,l+6,b-18,rr-6,b-18,'#9b7155',4,h+3);
 }
}

function drawDryCanalPit(r,o,base,l,rr,t,b){
 r.poly(base,'#5b6960','#263933');
 ground(r,o.x,o.z,o.w-96,o.d-18,'#454d44');
 ground(r,o.x,o.z,o.w-151,o.d-39,'#39463e');
 ground(r,o.x-22,o.z,o.w-261,o.d-51,'#3c473d');
 for(const [side,x] of [[1,l],[-1,rr]]){
  const inner=x+side*51;
  worldLine(r,x+side*10,t+6,x+side*10,b-6,'#b3aa80',7);
  worldLine(r,x+side*26,t+5,x+side*26,b-5,'#7f8970',4);
  worldLine(r,inner,t+12,inner,b-12,'#202f2d',5);
  worldLine(r,inner+side*27,t+15,inner+side*27,b-15,'#667765',3);
  for(let z=t+42;z<b-31;z+=80){
   ground(r,x+side*10,z,8,31,'#786c4c');
   worldLine(r,x+side*18,z-7,inner,z+5,'#354640',3);
   ground(r,inner-side*13,z+13,12,22,'#35423c');
   ground(r,inner-side*13,z+11,6,9,'#b1ac80');
  }
 }
 for(let z=t+54;z<b-39;z+=63){
  const offset=Math.floor(z/63)%5,silt=o.x-38+offset*17;
  ground(r,silt,z,116+offset*13,14,'#5c5943');
  ground(r,silt-26,z-5,43+offset*11,7,'#717054');
  worldLine(r,l+112,z-20,rr-92,z+13,'#242f2c81',2);
  ground(r,silt+75,z+14,17+offset*3,7,'#313b35');
 }
 for(const z of [t+7,b-7]){
  ground(r,o.x,z,o.w-16,11,'#273b37');
  for(let x=l+21;x<rr-15;x+=42)ground(r,x,z,19,5,'#bbaa75');
 }
 terrainFace(r,base,'#263933',4);
}

const CUSTOM_OBSTACLE_PAINT={
 quarrystonewall:['#9e8d6e','#645648','#786a52','#a69a7d'],
 quarryrockpile:['#847564','#524739','#69574a','#b3a182'],
 quarrystockyard:['#b6a282','#6b5e4f','#8e7b60','#d1be98'],
 canallockhouse:['#8b9b90','#465a55','#68796a','#b3bd9f'],
 retainingwall:['#8a9782','#52625a','#6b7969','#a8ad8d'],
};
function quarryRockPile(r,o,l,rr,t,b,h,base){
 const ink='#38312c',stone='#796553',shadow='#51453b',light='#ab9373';
 const heights=[.31,.54,.47,.88,.76,1,.85,.69,.78,.41,.27];
 const north=[],south=[];
 for(let i=0;i<heights.length;i++){
  const x=l+o.w*i/(heights.length-1),height=heights[i]*h;
  north.push(r.project(x,t+((i*23)%31),height*.79));
  south.push(r.project(x,b,height));
 }
 r.poly(base,'#4e4236',ink);
 r.poly([base[0],base[3],south[0],north[0]],shadow,ink);
 r.poly([base[1],base[2],south.at(-1),north.at(-1)],stone,ink);
 for(let i=1;i<heights.length;i++){
  const [a,n]=[north[i-1],north[i]],c=south[i],d=south[i-1];
  r.poly([a,n,c,d],i%3===0?'#9b8569':i%3===1?'#826f5c':'#6f6252');
  r.line(a,n,ink,3*(a.scale||1));
  r.line(d,c,light,2*(d.scale||1));
  const x0=l+o.w*(i-1)/(heights.length-1),x1=l+o.w*i/(heights.length-1);
  const lower=[r.project(x0,b),r.project(x1,b)];
  r.poly([lower[0],lower[1],c,d],i%2?stone:'#6c594b');
  for(const fraction of [.29,.53,.74]){
   const y0=heights[i-1]*h*fraction,y1=heights[i]*h*(fraction+(i%3-1)*.04);
   worldLine(r,x0,b,x1,b,fraction===.53?light+'a0':shadow,fraction===.53?2:3,y0,y1);
  }
  if(i%2)worldLine(r,x0+o.w*.035,b,x0+o.w*.058,b,shadow,3,h*heights[i-1]*.59,4);
 }
 r.line(south[0],base[3],ink,4*(base[3].scale||1));
 r.line(south.at(-1),base[2],ink,4*(base[2].scale||1));
 r.line(base[3],base[2],ink,5*(base[3].scale||1));
}
function armorObstacle(r,o,k,l,rr,t,b,h,base,top){
 if(k==='quarryrockpile'){
  quarryRockPile(r,o,l,rr,t,b,h,base);
  return;
 }
 const [roofColor,sideColor,frontColor,light]=CUSTOM_OBSTACLE_PAINT[k],ink='#252d2a';
 const roof=(x,z,w,d,fill)=>r.poly([[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([xx,zz])=>r.project(xx,zz,h)),fill);
 const front=(x,y,w,high,fill)=>r.poly([[x,y],[x+w,y],[x+w,y+high],[x,y+high]].map(([xx,yy])=>r.project(xx,b,yy)),fill);
 r.poly(base,sideColor,ink);
 r.poly([base[0],base[3],top[3],top[0]],sideColor,ink);
 r.poly([base[1],base[2],top[2],top[1]],sideColor,ink);
 r.poly([base[3],base[2],top[2],top[3]],frontColor,ink);
 r.poly(top,roofColor,ink);
 if(k==='canallockhouse'){
  for(const z of [t+26,b-36]){
   roof(l+12,z,o.w-24,12,'#4f6560');
   worldLine(r,l+17,z+2,rr-17,z+2,light,2,h+1);
  }
  for(let x=l+27;x<rr-38;x+=68){
   const d=Math.min(45,o.d-65),z=o.z-d/2;
   roof(x,z,40,d,'#4c5e56');
   for(let i=7;i<d;i+=8)worldLine(r,x+4,z+i,x+35,z+i,'#a9b19a',2,h+1);
   front(x,15,39,h*.52,'#3c4e49');
   front(x+4,21,31,h*.28,'#738c80');
   worldLine(r,x+7,b,x+32,b,light,2,h*.41);
  }
  worldLine(r,l+6,b,rr-6,b,'#b2a171',6,h*.78);
 }else{
  const quarried=k!=='retainingwall';
  for(let row=1;row<=3;row++){
   const y=h*row/4,step=63;
   worldLine(r,l+3,b,rr-3,b,sideColor,3,y);
   for(let x=l+12+row*10;x<rr-13;x+=step){
    worldLine(r,x,b,x,b,ink,2,y,y+h/4-3);
    worldLine(r,x+4,b,Math.min(rr-3,x+step/2),b,light+'9c',2,y+5);
   }
  }
  for(let z=t+14;z<b-13;z+=29){
   for(let x=l+12+(Math.floor(z/29)%3)*12;x<rr-11;x+=66){
    const w=Math.min(56,rr-x-5),d=Math.min(18,b-z-4);
    roof(x,z,w,d,quarried?light+'99':sideColor+'7c');
    worldLine(r,x,z+d,x+w,z+d,sideColor,2,h);
   }
  }
  if(k==='quarrystockyard')for(const x of [l+o.w*.27,rr-o.w*.27]){
   worldLine(r,x,t+4,x,b-4,ink,5,h+1);
   worldLine(r,x,b,x,b,ink,5,3,h);
  }
 }
 terrainFace(r,top,ink,4);
 worldLine(r,l+4,t+5,rr-4,t+5,light,3,h);
 worldLine(r,l+4,b,rr-4,b,ink,5,3);
}

/** Fixed obstacle art uses exactly the collider's ground rectangle. */
export function drawTerrainObstacle(r,o){
 if(![o.x,o.z,o.w,o.d].every(finite)||o.w<=0||o.d<=0)return null;
 const k=kindOf(o),l=o.x-o.w/2,rr=o.x+o.w/2,t=o.z-o.d/2,b=o.z+o.d/2,ink='#152b30';
 const h=CUSTOM_OBSTACLE_PAINT[k]?o.h||65:Math.max(24,Math.min(112,o.h||65)),base=footprint(r,o),top=footprint(r,o,h),c=r.ctx;
 if(terrainIsPit(o)){
  if(o.material==='dry-canal'){
   drawDryCanalPit(r,o,base,l,rr,t,b);
   return {footprint:base,kind:k,pit:true,height:0};
  }
  r.poly(base,'#1b3034','#708073');ground(r,o.x,o.z,Math.max(1,o.w-18),Math.max(1,o.d-18),/water|pool/.test(k)?'#25454b':'#12272e');
  ground(r,o.x,t+16,Math.max(1,o.w-25),13,'#0d2229');ground(r,l+16,o.z,13,Math.max(1,o.d-26),'#0c2229');
  hatchEdge(r,o,/crater/.test(k)?'#a18b62':'#c2a66a');
  if(/track|rail/.test(k))rails(r,{...o,w:Math.max(1,o.w-35),d:Math.max(1,o.d-40)});
  else if(/crater/.test(k)){for(let x=l+35;x<rr-18;x+=71)ground(r,x,t+21+(Math.floor(x/71)%3)*Math.min(35,o.d*.2),20,12,'#5a5848');}
  else for(let x=l+25;x<rr-15;x+=86){worldLine(r,x,t+27,x,Math.min(b-19,t+58),'#486263',3);ground(r,x,b-25,15,4,'#60736b');}
  paintPitRim(r,o,k,base,l,rr,t,b);
  return {footprint:base,kind:k,pit:true,height:0};
 }
 if(CUSTOM_OBSTACLE_PAINT[k]){
  armorObstacle(r,o,k,l,rr,t,b,h,base,top);
  return {footprint:base,top,kind:k,pit:false,height:h};
 }
 const rack=/shelf|rack/.test(k),container=/container|cargo/.test(k),stall=/stall/.test(k),ruin=/ruin|rubble|broken|rock/.test(k),pipe=/tunnel|divider|bulkhead/.test(k),machine=/engine|machine/.test(k),booth=/booth/.test(k),filter=k==='quarantinefilter';
 const material=String(o.material||'').toLowerCase();
 const paint=container?'#6c7a61':rack?'#50665d':stall?'#8c7353':ruin?'#77715f':material==='brick'?'#806753':'#66746c';
 const light=container?'#98a986':rack?'#99ab8d':stall?'#c0a174':ruin?'#a99a7d':
  material==='brick'?'#ae9a80':material==='steel'?'#8a9a91':'#a4ad9e';
 // The ground stain defines the physical footprint even where the top is high.
 r.poly(base,'#203635',ink);r.poly([base[0],base[3],top[3],top[0]],'#344f4b',ink);r.poly([base[1],base[2],top[2],top[1]],'#3e5650',ink);r.poly([base[3],base[2],top[2],top[3]],paint,ink);r.poly(top,light,ink);
 worldLine(r,l,t,rr,t,'#d2cdae',2,h);worldLine(r,l,b,rr,b,'#1e3638',3);
 if(ironworksObstacles.has(k)){
  ironworksObstacle(r,o,k,l,rr,t,b,h,ink);
 }else if(filter){
  const roofPoints=(x,z,w,d,hh)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([a,b])=>r.project(a,b,hh));
  for(const z of [t+22,b-34])worldLine(r,l+17,z,rr-17,z,'#536c61',10,h+2);
  for(let x=l+26;x<rr-75;x+=84){
   const ventDepth=Math.max(20,o.d-108);
   r.poly(roofPoints(x,t+50,51,ventDepth,h+3),'#47564b',ink);
   for(let z=t+57;z<t+43+ventDepth;z+=23)worldLine(r,x+4,z,x+47,z,'#ad9c7b',3,h+5);
   r.poly([r.project(x,b,h*.27),r.project(x+52,b,h*.27),r.project(x+52,b,h*.68),r.project(x,b,h*.68)],'#40584e',ink);
  }
  worldLine(r,l+18,b+1,rr-18,b+1,'#c59f61',7,h*.74);
  worldLine(r,l+6,b,rr-6,b,'#2b423f',8,h*.18);
  labelAt(r,'FILTER',o.x,b+2,h*.52,12,'#dac59c');
 }else if(rack){
  r.poly(top,'#3c5651',ink);
  for(let z=t+32;z<b-12;z+=76){
   const hh=h+2,left=l+15,right=rr-15;
   r.poly([r.project(left,z-22,hh),r.project(right,z-22,hh),r.project(right,z+20,hh),r.project(left,z+20,hh)],Math.floor(z/76)%2?'#87916b':'#aa9266',ink);
   worldLine(r,o.x,z-20,o.x,z+19,'#d0bd8b',3,hh+1);
  }
  for(const x of [l+9,o.x,rr-9]){worldLine(r,x,b,x,b,'#213b3c',7,0,h);worldLine(r,x+3,b,x+3,b,'#b1b894',2,0,h);}
  for(const hh of [h*.22,h*.64]){
   worldLine(r,l+10,b,rr-10,b,'#223c3c',7,hh);
   for(let x=l+25;x<rr-18;x+=50){const hh2=Math.min(h-8,hh+12);r.poly([r.project(x,b,hh),r.project(Math.min(x+34,rr-12),b,hh),r.project(Math.min(x+34,rr-12),b,hh2),r.project(x,b,hh2)],Math.floor(x/50)%2?'#99845a':'#5f7b67',ink);}
  }
  for(let z=t+20;z<b-10;z+=56)worldLine(r,l+8,z,rr-8,z,'#526d60',3,h);
 }else if(container){
  for(let x=l+14;x<rr-7;x+=30){worldLine(r,x,b,x,b,'#334e46',3,7,h-7);worldLine(r,x+4,b,x+4,b,light,1,7,h-7);}
  for(let z=t+9;z<b-5;z+=28)worldLine(r,l+7,z,rr-7,z,'#778d71',2,h);
  for(const x of [l+6,rr-6])for(const hh of [6,h-6]){const p=r.project(x,b,hh);r.rect(p.x-3,p.y-2,6,4,'#d0c796');}
  labelAt(r,'CARGO',o.x,b,h*.42,Math.min(13,o.w/20),'#d0d0ac');
 }else if(stall){
  const colors=['#9b7356','#bda16c','#667c63'];
  for(let x=l+6,i=0;x<rr-3;x+=52,i++)r.poly([r.project(x,t,h+1),r.project(Math.min(x+48,rr-2),t,h+1),r.project(Math.min(x+48,rr-2),b,h+1),r.project(x,b,h+1)],colors[i%3]);
  for(const x of [l+9,rr-9])worldLine(r,x,b,x,b,'#293e3b',7,0,h);
  worldLine(r,l+9,b,rr-9,b,'#c0a16d',8,h*.34);
 }else{
  for(let hh=18;hh<h-6;hh+=22){worldLine(r,l+4,b,rr-4,b,'#3e5550',2,hh);for(let x=l+34+(Math.floor(hh/22)%2)*30;x<rr-8;x+=91)worldLine(r,x,b,x,b,'#3a514c',2,hh,Math.min(h,hh+19));}
  if(pipe){worldLine(r,l+8,b+1,rr-8,b+1,'#253f40',7,h*.47);worldLine(r,l+9,b+1,rr-9,b+1,'#a5ad88',2,h*.47);}
  if(machine){
   r.poly([r.project(l+16,b,h*.23),r.project(rr-16,b,h*.23),r.project(rr-16,b,h*.82),r.project(l+16,b,h*.82)],'#253f3e',ink);
   for(let x=l+26;x<rr-26;x+=24)worldLine(r,x,b,x,b,'#91a184',3,h*.32,h*.73);
   const gauge=r.project(o.x,b,h*.6);r.rect(gauge.x-9,gauge.y-8,18,14,'#bbbc91');r.rect(gauge.x-5,gauge.y-5,10,7,'#345c5c');
   for(const z of [t+o.d*.25,t+o.d*.65])worldLine(r,l+20,z,rr-20,z,'#445e55',7,h+4);
  }else if(booth){
   const a=l+o.w*.17,bb=rr-o.w*.17,low=h*.34,high=h*.83;
   r.poly([r.project(a,b,low),r.project(bb,b,low),r.project(bb,b,high),r.project(a,b,high)],'#294d53',ink);worldLine(r,o.x,b,o.x,b,'#a4b8a2',4,low,high);worldLine(r,a,b,bb,b,'#8fb5ad',2,high-4);
   labelAt(r,'TICKETS',o.x,b,h*.15,11,'#d4cfad');
  }else if(ruin){for(let x=l+14;x<rr-9;x+=65){const z=t+(Math.floor(x/65)%3)*o.d/4;ground(r,x,z,23,13,'#74725d');worldLine(r,x,b,x+10,b,'#2c4542',3,h*.68);const a=r.project(x,b,h*.25);r.rect(a.x,a.y-12,13,12,'#233a3a');}}
  else for(const x of [l+15,rr-15]){const p=r.project(x,b,h*.62);r.rect(p.x-2,p.y-2,4,4,'#d0c89d');}
 }
 fixedTerrainDetails(r,o,k,h,material);
 fixedTerrainTrim(r,base,top,l,rr,t,b,h);
 return {footprint:base,top,kind:k,pit:false,height:h};
}
