// Static edge panoramas are drawn at 2 world units per pixel. There are no
// decorative obstructions in the live firing area between the two curbs.
import {flashLight} from './battle-lighting.js';
import {lightGain} from './light-settings.js';

export const ink='#20282b',black='#141c1f',shade='#303e43',slate='#515f62',steel='#889396',edge='#cfcdc0';
export const amber='#edbd56',rust='#c97743',cyan='#7bc5ce',paint='#e2deb9';
export function box(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
export function seed(value){
 let n=value|0;
 return ()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;
}
export function stroke(c,x,y,x1,y1,col,w=1){
 c.fillStyle=col;
 const d=Math.ceil(Math.max(Math.abs(x1-x),Math.abs(y1-y)))||1;
 for(let i=0;i<=d;i++)c.fillRect(Math.round(x+(x1-x)*i/d),Math.round(y+(y1-y)*i/d),w,w);
}
export function plate(c,x,y,w,h,fill,hi=steel,lo=shade,border=black){
 box(c,x,y,w,h,border);box(c,x+1,y+1,w-2,h-2,fill);
 box(c,x+1,y+1,w-2,1,hi);box(c,x+1,y+2,1,h-3,hi);box(c,x+2,y+h-2,w-3,1,lo);box(c,x+w-2,y+2,1,h-3,lo);
}
// Worn industrial stencil characters stay crisp at non-integer camera zoom.
const glyph={
 0:[14,17,17,17,17,17,14],1:[4,12,4,4,4,4,14],2:[30,1,1,14,16,16,31],
 3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
 6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
 9:[14,17,17,15,1,1,14],A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],
 C:[15,16,16,16,16,16,15],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],
 K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],N:[17,25,25,21,19,19,17],
 O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],Y:[17,17,10,4,4,4,4],
 '-':[0,0,0,31,0,0,0]
};
export function stencil(c,s,x,y,sx,sy,col,bold=0){
 s=String(s);const step=sx*6+bold;
 const left=x-(s.length*step-sx)*.5;
 for(let i=0;i<s.length;i++){
  const rows=glyph[s[i]];if(!rows)continue;
  for(let j=0;j<7;j++)for(let k=0;k<5;k++)if(rows[j]&(16>>k))box(c,left+i*step+k*sx,y+j*sy,sx+bold,sy,col);
 }
}
function danger(c,x,y,w){
 box(c,x,y,w,5,ink);
 for(let i=x+2;i<=x+w-7;i+=9)for(let j=0;j<5;j++)box(c,i+4-j,y+j,4,1,amber);
}
function stepRoof(c,x,y,w,h,overhang=3){
 box(c,x-overhang,y,w+overhang*2,h,black);
 box(c,x-overhang+1,y+1,w+overhang*2-2,h-2,slate);
 box(c,x-overhang+1,y+1,w+overhang*2-2,1,edge);
 box(c,x-overhang+1,y+h-2,w+overhang*2-2,1,shade);
 for(let i=x+3;i<x+w-7;i+=13)box(c,i,y+2,1,2,ink);
}
function beacon(c,x,y){
 box(c,x-4,y-3,9,4,black);box(c,x-3,y-8,7,6,black);
 box(c,x-2,y-7,5,4,'#ec5030');box(c,x-1,y-7,3,2,'#ffcf7c');
 box(c,x-3,y-2,7,1,steel);
}
function pane(c,x,y,w,h){
 plate(c,x,y,w,h,'#243942',steel,shade);
 box(c,x+2,y+2,w-4,3,'#192c34');box(c,x+2,y+5,w-4,h-8,'#335866');
 for(let i=0;i<h-9;i++){
  const z=x+w-5-i;
  if(z>x+4)box(c,z-2,y+5+i,3,1,'#507584');
  if(z>x+7)box(c,z-6,y+5+i,1,1,'#608390');
 }
 box(c,x+2,y+h-5,w-4,2,'#214354');box(c,x+2,y+h-3,w-4,1,'#111f2a');
}
function shutters(c,x,y,w,h){
 plate(c,x,y,w,h,'#45545a');
 box(c,x+2,y+2,w-4,5,ink);
 for(let j=y+6;j<y+h-4;j+=3){
  box(c,x+3,j,w-6,1,'#606f6f');box(c,x+3,j+2,w-6,1,shade);
 }
 box(c,x+2,y+h-3,w-4,2,ink);
 box(c,x+2,y+4,3,h-7,'#181d253f');
}
function antenna(c,x,y,h){
 box(c,x-2,y-6,5,6,black);box(c,x-1,y-h,3,h,ink);box(c,x,y-h+1,1,h-3,steel);
 for(let j=y-h+3;j<y-6;j+=6){box(c,x-5,j,12,2,ink);box(c,x-4,j,10,1,steel);}
}
function fence(c,x,y,w,h=10){
 box(c,x,y,w,2,black);box(c,x,y,w,1,steel);
 box(c,x,y+5,w,1,shade);
 for(let j=x;j<x+w;j+=12){box(c,j,y,2,h,ink);box(c,j,y,1,h,steel);}
 box(c,x+w-2,y,2,h,ink);
}
function tires(c,x,y,count){
 for(let i=0;i<count;i++){
  const X=x+((i*31)%5)-2,Y=y-6*(i+1);
  box(c,X+1,Y,23,7,black);box(c,X,Y+1,25,4,black);
  box(c,X+2,Y+1,21,3,'#414644');box(c,X+2,Y+4,21,1,'#282e2d');
  for(let k=X+3;k<X+23;k+=4)box(c,k,Y+1,1,3,ink);
  box(c,X+6,Y,13,2,black);box(c,X+6,Y+2,14,1,slate);
 }
}
function cases(c,x,y){
 for(let i=0;i<3;i++){
  const X=x+i*16,Y=y-10;
  plate(c,X,Y,16,11,i===2?'#84704b':'#66694d','#b6ac7b','#3d493b');
  box(c,X+2,Y+3,12,1,ink);box(c,X+6,Y+4,4,2,amber);
  box(c,X+3,Y+1,1,8,shade);box(c,X+12,Y+1,1,8,shade);
 }
}
function tower(c,x){
 c.save();c.translate(x,0);
 // Broad concrete foot, service wing, steel balcony, observation gallery.
 box(c,-58,-36,120,36,black);plate(c,-56,-35,115,33,'#706d5f','#9f9f8e',shade);
 shutters(c,-51,-26,22,24);shutters(c,32,-28,22,26);
 for(let i=0;i<4;i++)box(c,-51+i*7,-32,4,2,amber);
 box(c,-31,-70,63,69,black);
 plate(c,-29,-68,59,64,'#798080','#c4c5b3','#404a4c');
 for(const dir of [-1,1]){
  c.save();c.scale(dir,1);
  plate(c,21,-56,7,54,'#495558','#8b9797',shade);
  box(c,24,-53,1,38,'#2f383c');
  for(let i=0;i<4;i++)box(c,21,-48+i*12,7,2,ink);
  c.restore();
 }
 box(c,-22,-55,43,6,'#434e51');plate(c,-18,-42,36,16,'#21404c','#8da1a0');
 stencil(c,'R-01',0,-37,1,1,'#f6db8f');
 shutters(c,-11,-22,22,20);box(c,-10,-24,20,1,amber);
 stepRoof(c,-43,-54,86,7);fence(c,-42,-62,85,9);
 plate(c,-36,-82,72,27,'#50646b','#c4cec5');
 for(let i=0;i<4;i++){
  pane(c,-34+i*17,-78,17,17);
  box(c,-32+i*17,-63,13,1,'#e0ad5e');
 }
 stepRoof(c,-39,-87,78,7,2);box(c,-34,-88,68,1,'#b0b5a6');
 plate(c,-19,-92,34,6,slate);plate(c,6,-95,13,8,BODY);
 antenna(c,-24,-86,29);antenna(c,14,-92,22);beacon(c,34,-86);
 for(let i=0;i<6;i++)box(c,-26+i*8,-83,5,1,shade);
 // Service ladder and two stanchions under the catwalk.
 for(let j=-49;j<-4;j+=4)box(c,35,j,10,1,steel);
 for(const X of [34,44]){box(c,X,-52,2,51,black);box(c,X,-52,1,51,BODY);}
 for(const d of [-1,1]){
  c.save();c.scale(d,1);
  stroke(c,29,-36,42,-48,black,3);stroke(c,30,-36,42,-48,BODY);
  c.restore();
 }
 danger(c,-56,-7,23);danger(c,29,-7,29);
 box(c,-59,-2,120,2,ink);
 c.restore();
}
const BODY='#737e80';
function shed(c,x,id){
 c.save();c.translate(x,0);
 box(c,-98,-46,196,45,black);plate(c,-96,-44,192,41,'#595e55','#b4b19e',shade);
 for(let j=-93;j<96;j+=5){
  box(c,j,-41,1,37,'#344043');box(c,j+1,-39,1,36,'#737a70');
 }
 for(const off of [-80,-21,38]){
  plate(c,off,-38,50,37,MID,steel);shutters(c,off+3,-34,44,34);
  danger(c,off+3,-39,44);box(c,off+11,-29,28,5,black);
  for(let i=0;i<4;i++)box(c,off+12+i*7,-28,5,2,'#a5c2c2');
  box(c,off+11,-17,25,2,'#394b52');
  box(c,off-3,-15,1,14,amber);
 }
 for(let j=0;j<12;j++)box(c,-97+j,-47-j,196-j*2,2,black);
 for(let j=0;j<10;j++)box(c,-95+j,-47-j,192-j*2,2,j%2?'#445256':'#526166');
 for(let i=-88;i<86;i+=8)stroke(c,i,-47,Math.round(i*.89),-56,'#333d40');
 stepRoof(c,-97,-48,194,5);box(c,-84,-58,167,1,steel);
 plate(c,-35,-68,69,20,MID,'#aba58c');stencil(c,'BAY '+id,0,-64,1,2,'#dacba2');
 beacon(c,-90,-47);beacon(c,90,-47);
 for(let k=0;k<3;k++)plate(c,-72+k*11,-62,8,6,MID,steel);
 c.restore();
}
const MID='#38494f';
function parapet(c,width,rnd){
 for(let x=-80;x<width+80;x+=68){
  const color=['#726e61','#777465','#6c6b62'][Math.floor(rnd()*3)];
  plate(c,x,-32,69,32,color,'#a6a492','#4e4d47');
  box(c,x+2,-24,65,1,'#635f53');box(c,x+2,-13,65,2,'#55544f');
  for(let j=0;j<8;j++){
   const p=x+Math.floor(5+rnd()*50);
   box(c,p,-25,1+Math.floor(rnd()*4),Math.round(1+rnd()*14),'#37383535');
   box(c,p+5,-Math.floor(rnd()*12+6),1+Math.floor(rnd()*7),1,'#d0b17845');
  }
  plate(c,x-4,-33,10,33,'#555952','#929388','#393d3a');
  for(const y of [-29,-19,-10])box(c,x,y,2,1,black);
  if((x+80)%204===0)fence(c,x,-43,68,12);
  else{
   for(let j=0;j<2;j++)stroke(c,x+j*34,-40,x+j*34+32,-34,'#343e40');
   box(c,x,-41,68,1,ink);box(c,x+33,-41,2,9,ink);
   box(c,x,-41,2,8,ink);
  }
 }
 box(c,0,-35,width,3,ink);box(c,0,-35,width,1,'#96998b');
 box(c,0,-5,width,5,shade);box(c,0,-5,width,1,'#b4ae92');
 for(let i=12;i<width-48;i+=67)box(c,i,-2,44,1,'#222e31');
}
function mast(c,x){
 c.save();c.translate(x,0);
 plate(c,-5,-7,11,7,slate,BODY);
 box(c,-2,-67,5,60,ink);box(c,-1,-66,2,59,steel);
 plate(c,-9,-69,19,8,LOW,steel);beacon(c,0,-69);
 for(let j=0;j<3;j++)box(c,-7+j*5,-67,4,4,'#dbceaa');
 box(c,-3,-18,7,11,GOLD);box(c,-3,-12,7,2,ink);
 c.restore();
}
const LOW='#343d3e',GOLD='#b8904f';
export const edgeLayout={tower:920,sheds:[-785,-160,1800,2490],lamps:[-1000,-558,84,596,1089,1522,2040,2720],flags:[-388,740,1310]};
export function north(c,width,origin){
 const rnd=seed(4227);
 c.save();c.translate(0,139);
 parapet(c,width,rnd);
 c.translate(origin,0);
 for(const x of edgeLayout.flags){box(c,x/2-1,-75,3,74,ink);box(c,x/2,-74,1,72,steel);box(c,x/2-3,-7,7,6,black);}
 for(const x of [-1352,-420,513,1240,2210]){
  plate(c,x/2-24,-28,49,23,ink,steel);
  for(let j=0;j<4;j++)stroke(c,x/2-17+j*10,-10,x/2-10+j*10,-23,j%2?amber:rust,4);
 }
 for(const [i,x] of edgeLayout.sheds.entries())shed(c,x/2,i+1);
 tower(c,edgeLayout.tower/2);
 for(const x of edgeLayout.lamps)mast(c,x/2);
 for(const x of [-1164,-481,139,666,1167,1570,2120,2830]){
  tires(c,x/2,-2,3);tires(c,x/2+27,-2,2);
 }
 for(const x of [-1102,-380,300,1380,2041])cases(c,x/2,-2);
 c.restore();
}
export function south(c,width,origin){
 const rnd=seed(6341);c.save();c.translate(0,19);
 box(c,0,0,width,155,'#62594a');
 for(let i=0;i<3600;i++)box(c,rnd()*width,rnd()*110,rnd()*6+1,1,rnd()<.5?'#474238':'#897254');
 box(c,0,6,width,5,'#3f4847');box(c,0,7,width,1,'#a7a498');
 for(let x=0;x<width;x+=68){
  fence(c,x,-12,68,19);plate(c,x-3,-13,7,21,'#4a5555');
  if(x%204===0)danger(c,x+8,0,46);
 }
 c.translate(origin,0);
 for(let i=0;i<12;i++)tires(c,-670+i*24,6,3+i%2);
 for(const x of [-280,630,885,1290,1880])cases(c,x/2,8);
 c.restore();
}
export function beacons(r,origin,northZ){
 const p=r.project(origin,northZ),c=r.ctx,k=2*p.scale;
 if(p.y<0||p.y-132*k>r.height)return;
 const t=r.graphics?.motion===false?0:r.game.time;
 const led=lightGain(r,'fixtureLight');
 c.save();c.translate(p.x,p.y);c.scale(k,k);
 for(const [j,x] of edgeLayout.flags.entries()){
  const base=x/2;
  for(let i=0;i<32;i+=2){
   const top=-74+Math.round(Math.sin(t*5+i*.2+j)*1.9);
   box(c,base+1+i,top,2,14,'#492e28');box(c,base+1+i,top+1,2,11,j===2?'#e49536':'#bc4c36');
   if(i<8)box(c,base+1+i,top+1,2,10,'#e1aa57');
   box(c,base+1+i,top+1,2,1,'#f3ac75');
  }
 }
 c.restore();
 const navigation=(x,y,phase)=>{
  const q={x:p.x+x*k*.5,y:p.y-y*k,scale:p.scale};
  if(q.x<0||q.x>r.width||q.y<0||q.y>r.height)return;
  const on=((t*1.46+phase)%1)<.45;
  if(on&&led)flashLight(r,'fixtureLight',q,74,.84,'beacon');
  if(on&&led)box(c,q.x-1,q.y-1,3,2,'#fff0c8');
 };
 navigation(edgeLayout.tower+68,91,0);
 for(const x of edgeLayout.sheds)for(const side of [-180,180])navigation(x+side,52,x===1800?.4:0);
 for(const [i,x] of edgeLayout.lamps.entries()){
  navigation(x,74,i*.21);
  const q={x:p.x+x*p.scale,y:p.y-65*k,scale:p.scale};
  if(r.lights?.darkness>.1&&q.x>=-165&&q.x<=r.width+165)flashLight(r,'fixtureLight',q,220,.65,'cold');
 }
}

// Parallax beyond the wall is not a shooting surface. The softened silhouettes
// stay behind the dense edge structures at every camera position.
export function skyline(c,w,h){
 const rng=seed(1289);
 const sky=['#6b8791','#788e91','#899994','#9ea59a','#b5b29d','#c7ba9d','#ccba98'];
 box(c,0,0,w,h,sky[0]);
 for(let i=1;i<sky.length;i++)box(c,0,h-340+37*i,w,41+(i===6?130:0),sky[i]);
 for(let i=0;i<130;i++){
  const x=rng()*w,y=h-270+rng()*135;
  for(let j=0;j<6;j++)box(c,x+rng()*115,y+rng()*11,rng()*42+11,rng()*3+1,'#fff6d230');
 }
 for(let k=0;k<3;k++){
  const col=['#979480','#818271','#696e5f'][k],lit=['#aba48c','#918e77','#757967'][k];
  let n=47,dy=0;
  for(let j=0;j<w;j+=2){
   if(j%12===0)dy=(rng()-.5)*1.6;
   n+=dy;n=Math.max(25,Math.min(65,n));
   const p=Math.round(87-k*24+n*.77+21*Math.sin(j*.018+k*2)+13*Math.sin(j*.032+k)+2*Math.sin(j*.23+k*3));
   box(c,j,h-p,2,p,col);
   if(dy<-.17)box(c,j,h-p+1,2,Math.round(Math.abs(dy)*9),lit);
  }
 }
 const dark='#545e56';
 for(let j=48;j<w-90;j+=349){
  const y=h-99+Math.round(rng()*19);
  for(const sign of [-1,1]){
   stroke(c,j+sign*3,y+4,j+sign*12,h,dark,2);
   for(let t=0;t<5;t++){
    stroke(c,j-sign*(3+t),y+t*14+13,j+sign*(4+t),y+(t+1)*14+13,dark);
    if(t<3)box(c,j-12,y+t*12+6,25,2,dark);
   }
  }
  for(let i=0;i<349;i+=3)box(c,j+i,y+9+Math.floor(17*Math.sin(Math.PI*i/349)),3,1,'#5c665c');
 }
}
