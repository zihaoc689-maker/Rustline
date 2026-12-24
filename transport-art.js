// Native 148 × 72 side elevations. The bottom of every tyre is the world
// contact line. All cab lamps use the same registration as the lighting pass.
export const TRANSPORT_SCALE=2;
export const TRANSPORT_WIDTH=148,TRANSPORT_HEIGHT=72;
export const TRANSPORT_LAYOUT={
 us:{wheels:[24,53,119],radius:12,lamp:[138,42],tail:[6,46],roof:6,rim:['#735b46','#bc9769','#edd19a']},
 ru:{wheels:[23,51,96,123],radius:12,lamp:[137,40],tail:[9,42],roof:5,rim:['#454839','#89875f','#c7c68b']},
 eu:{wheels:[25,54,118],radius:12,lamp:[138,43],tail:[7,43],roof:5,rim:['#454853','#838b99','#c9d0dc']},
 wp:{wheels:[24,52,95,123],radius:12,lamp:[138,39],tail:[7,43],roof:1,rim:['#766949','#bdab71','#f2e1ad']},
};
const K='#101a1b',I='#101014',S='#2d2c30',F='#fff6cf';
const bodyTiles=new Map(),wheelTiles=new Map();
const TAU=2*Math.PI;

// Integer rows keep the sloped glazing, sheet metal and camouflage crisp at
// tactical zoom. Silhouettes and the wheel phases are rasterised once on demand.
function pixelBrush(ctx){
 function box(x,y,w,h,ink){ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);}
 function line(x,y,u,v,ink,w=1){
  const n=Math.max(Math.abs(u-x),Math.abs(v-y),1);ctx.fillStyle=ink;
  for(let j=0;j<=n;j++)ctx.fillRect(Math.round(x+(u-x)*j/n),Math.round(y+(v-y)*j/n),w,w);
 }
 function panel(points,color){
  const n=points.length;let lo=999,hi=-999;
  for(let i=1;i<n;i+=2){lo=Math.min(lo,points[i]);hi=Math.max(hi,points[i]);}
  ctx.fillStyle=color;
  for(let y=lo;y<hi;y++){
   const xs=[];
   for(let i=0,j=n-2;i<n;j=i,i+=2){
    const a=points[i+1],b=points[j+1];
    if((a>y)!==(b>y))xs.push(Math.round(points[i]+(y-a)*(points[j]-points[i])/(b-a)));
   }
   xs.sort((a,b)=>a-b);
   for(let i=1;i<xs.length;i+=2)ctx.fillRect(xs[i-1],y,xs[i]-xs[i-1]+1,1);
  }
  for(let i=0,j=n-2;i<n;j=i,i+=2)line(points[j],points[j+1],points[i],points[i+1],color);
 }
 function plate(x,y,w,h,face,top,edge){
  box(x,y,w,h,I);box(x+1,y+1,w-2,h-2,face);
  box(x+1,y+1,w-2,1,top);box(x+1,y+h-2,w-2,1,edge);box(x+w-2,y+2,1,h-3,edge);
 }
 function handle(x,y,w=6){
  box(x,y,w,3,I);box(x+1,y+1,w-2,1,'#d3c7a8');
 }
 function bolts(x,y,dist,ink=I){box(x,y,1,2,ink);box(x+dist,y,1,2,ink);}
 function grille(x,y,w,lines,lo,hi){
  for(let i=0;i<lines;i++){box(x,y+i*3,w,2,lo);box(x,y+2+i*3,w,1,hi);}
 }
 function star(x,y,ink,rim){
  const path=[0,-5,1,-2,5,-2,2,0,3,4,0,2,-3,4,-2,0,-5,-2,-1,-2];
  if(rim)for(const [dx,dy] of [[-1,0],[0,1],[1,0],[0,-1]])panel(path.map((v,i)=>v+(i%2?y+dy:x+dx)),rim);
  panel(path.map((v,i)=>v+(i%2?y:x)),ink);
 }
 return {box,line,panel,plate,handle,bolts,grille,star};
}

function wheel(b,profile,phase){
 const {box}=b,[dark,steel,lit]=profile.rim;
 const disc=(size,x,y,color)=>{
  for(let i=-size;i<=size;i++){
   const d=Math.floor(Math.sqrt((size+.34)**2-i*i));
   box(12+x-d,12+y+i,2*d+1,1,color);
  }
 };
 disc(12,0,0,I);disc(10,0,0,'#252428');disc(9,0,-1,'#48464a');disc(9,0,0,'#38363a');
 for(let j=0;j<16;j++){
  const a=phase+j*TAU/16,x=Math.cos(a),y=Math.sin(a);
  box(11+Math.round(x*10.4),11+Math.round(y*10.4),2,2,y<-.28?'#625f61':'#19191f');
 }
 disc(7,0,0,I);disc(6,0,0,dark);disc(5,0,-1,lit);disc(5,0,0,steel);
 for(let j=0;j<4;j++){
  const a=phase+j*TAU/4,x=12+Math.round(Math.cos(a)*4.6),y=12+Math.round(Math.sin(a)*4.6);
  box(x,y,1,1,I);box(x,y-1,1,1,lit);
 }
 box(10,10,5,5,I);box(11,11,3,3,dark);box(11,11,3,2,steel);box(11,11,2,1,lit);
}

function truckChassis(b,x0,x1,cab){
 const {box,panel,plate,line,grille}=b;
 panel([x0,41,x1,41,x1,51,132,53,120,56,64,56,52,59,16,59,x0,53],I);
 box(x0+3,45,x1-x0-6,5,'#464245');box(x0+4,50,x1-x0-10,2,'#232126');
 box(x0+8,53,55,4,'#363338');box(8,49,6,15,I);box(9,51,3,10,'#353639');
 box(65,51,5,12,I);box(66,52,2,8,'#353639');
 plate(70,45,21,13,'#686769','#a8a5a0','#39393b');
 for(const x of [73,86]){box(x,46,3,11,I);box(x+1,47,1,9,'#908b84');box(x+1,54,1,2,'#d0c1a9');}
 box(77,48,7,2,'#858386');box(77,52,7,1,'#484547');box(78,53,6,1,'#8e8d86');plate(92,45,12,13,S,'#8b8b85','#444349');grille(94,48,8,3,I,'#67676a');
 panel([101,50,109,44,129,44,137,52,137,58,131,58,126,51,111,51,106,59,101,59],I);
 line(105,50,110,46,cab,2);box(111,46,17,2,cab);line(128,46,134,52,cab,2);
}
function wheelDeck(b,face,top,low){
 const {box,panel,line,bolts}=b;
 panel([6,48,14,43,62,43,70,49,70,53,63,53,59,50,17,50,12,54,6,54],I);
 panel([8,48,15,45,61,45,67,50,63,50,60,48,15,48,10,52,8,52],face);
 line(10,48,15,45,top);box(15,45,46,1,top);box(18,48,43,1,low);bolts(16,46,43);
}
function radio(b,x,y,body){
 const {box}=b;box(x-2,y-2,5,5,I);box(x-1,y-2,3,3,body);
 box(x-1,Math.max(1,y-18),2,16,I);box(x-1,Math.max(1,y-18),1,3,'#929492');
}

// US cargo truck with a tensioned canvas tilt, external spare and high cab.
function desertTruck(b){
 const {box,line,panel,plate,handle,bolts,grille,star}=b;
 const paint='#dcb77c',top='#ffe5ac',light='#f2d299',shadow='#966d49',fold='#74563f';
 truckChassis(b,5,142,paint);
 // Spare wheel behind the cab, stowed mast and raised exhaust stack.
 box(85,9,6,32,I);box(86,11,3,27,'#6c6260');box(86,11,1,27,'#b5ac9f');
 box(84,8,7,4,I);box(85,9,5,1,'#aaa295');
 plate(84,20,9,18,'#87745e',light,fold);
 for(let i=0;i<4;i++)bolts(86,22+3*i,4);
 panel([74,19,80,16,84,19,85,38,82,43,74,43],I);
 for(let i=0;i<7;i++)box(78,20+3*i,5,2,'#4b4746');
 plate(79,38,11,6,'#7f745e',light,fold);box(82,41,6,1,I);
 // The canvas sits tighter at the straps than between the hoops.
 panel([5,36,5,16,9,9,15,6,69,6,76,10,79,17,79,37],I);
 panel([7,34,7,16,11,10,16,8,69,8,74,11,77,17,77,34],'#977449');
 panel([8,29,8,16,12,11,16,9,69,9,74,13,76,18,74,28,55,30,33,28,17,30],'#c7a16a');
 line(8,16,12,11,top);line(12,11,16,9,top);box(16,8,53,2,top);
 box(14,12,57,2,'#dcb577');line(74,14,76,20,'#e5bd83');
 for(const x of [12,28,44,60]){
  panel([x+1,15,x+13,15,x+12,18,x+7,21,x+4,28,x+2,24],light);
  panel([x+1,19,x+4,25,x+11,28,x+12,24,x+13,30,x,30],shadow);
  line(x+2,26,x+9,29,'#b78a58');line(x+12,17,x+8,21,'#d5ae71');
  line(x+8,10,x+12,11,'#c79962');box(x+5,14,6,1,'#f2d699');
  box(x,11,2,22,fold);box(x+2,12,1,17,'#e8c68d');
  plate(x-1,25,4,6,'#ae8c5b','#efd59c',fold);
 }
 box(6,30,72,3,I);box(7,30,70,1,top);box(7,31,70,1,shadow);
 plate(5,33,74,13,paint,top,shadow);box(7,39,70,1,shadow);box(7,42,69,1,'#bc935e');
 for(const x of [7,22,39,55,73]){
  plate(x,32,4,13,paint,top,shadow);box(x+1,40,2,2,fold);
 }
 for(const x of [13,30,46,63]){
  bolts(x,41,6,fold);box(x,38,7,1,light);box(x+1,35,4,1,'#fae0a4');
 }
 wheelDeck(b,paint,top,shadow);
 box(4,43,6,6,I);box(5,44,4,1,'#ffb740');
 // Raised shackles, windshield frame, steps and protruding mirror.
 panel([90,42,90,15,93,11,114,11,120,13,128,28,137,29,140,32,140,38,144,41,144,50,135,50,129,45,108,45,101,52,91,52],I);
 panel([93,43,93,16,96,13,114,13,118,15,126,30,136,31,138,33,138,41,141,42,141,47,136,47,130,43,107,43,101,49,93,49],paint);
 panel([92,11,96,8,111,8,114,11],I);box(96,9,15,2,light);
 box(91,12,28,3,I);box(93,12,24,1,top);box(94,15,23,1,top);
 panel([95,16,117,16,124,29,95,29],I);
 panel([97,18,107,18,107,27,97,27],'#363942');
 panel([110,18,116,18,121,27,110,27],'#293039');
 panel([97,18,107,18,102,24,97,24],'#71858b');
 panel([110,18,115,18,118,22,110,24],'#7b8b90');
 box(97,18,10,1,'#e6eddb');box(110,18,6,1,'#e6eddb');line(115,19,112,22,'#a8c5ce');line(102,19,98,23,'#c5dad5',2);
 box(94,30,30,1,top);box(95,31,1,12,shadow);box(114,30,1,13,fold);handle(97,32,6);
 panel([115,33,123,29,136,31,138,34,136,37,118,37],light);
 box(123,30,13,1,top);grille(122,33,11,3,fold,light);
 panel([91,43,105,43,102,46,92,46],shadow);plate(91,46,12,6,fold,top,shadow);box(92,49,10,1,I);
 star(107,37,'#fff9dd');bolts(116,40,15);box(94,14,5,1,'#ffbe58');box(109,14,5,1,'#ffbe58');
 box(118,24,10,2,I);box(125,17,5,10,I);box(126,18,3,6,'#697c80');box(126,18,2,2,'#d2e6de');
 panel([104,46,109,42,128,42,135,48,134,50,128,45,110,45,105,49],I);
 box(109,42,20,1,top);line(129,43,134,47,top);
 plate(134,38,8,8,shadow,top,fold);box(142,44,3,6,I);box(143,45,1,3,light);
 box(136,47,6,2,shadow);box(139,47,2,2,top);
}

// Low four-axle amphibious carrier with an armoured prow, an offset escape
// hatch, paired roof periscopes and a screened engine compartment aft.
function steppeCarrier(b){
 const {box,line,panel,plate,handle,bolts,grille,star}=b;
 const olive='#8d8964',shade='#5f614a',light='#c8c28b',cream='#e6c891',deep='#373440';
 radio(b,57,23,light);
 panel([5,38,32,35,116,31,143,41,133,54,122,59,103,61,50,61,18,57,8,48],I);
 panel([9,41,138,42,132,51,111,48,104,53,60,56,30,51,11,48],'#504d46');
 panel([58,46,86,46,89,55,78,60,61,57],shade);
 // Deck hatches, stowed tarpaulin, splash guards and covered observation ports.
 plate(11,21,37,8,shade,light,'#4d4e42');box(15,19,27,3,I);box(17,20,23,2,olive);
 for(const x of [16,28,39])box(x,21,3,5,deep);
 panel([52,24,55,19,73,18,80,23],I);box(56,20,17,3,light);box(57,22,18,1,shade);
 panel([82,24,84,18,89,16,106,16,112,20,111,25],I);
 box(86,19,22,5,olive);box(89,18,17,2,cream);box(92,14,10,4,I);box(94,15,6,2,light);
 for(const x of [87,96,104]){box(x,20,6,3,I);box(x+1,20,4,1,'#9eb3b0');}
 panel([4,27,15,24,51,23,57,21,108,21,117,25,127,32,144,38,144,42,139,48,116,48,111,50,96,49,82,56,63,56,53,50,12,49,4,43],I);
 panel([6,29,15,26,51,25,57,23,108,23,116,27,125,34,142,39,142,41,137,46,115,46,110,48,95,47,81,54,64,54,54,48,14,47,6,42],olive);
 panel([6,38,53,39,79,39,103,37,141,40,137,46,111,46,103,45,92,47,79,53,64,53,54,47,13,46,6,42],shade);
 // Three large, hard-edged shapes match the vehicle detachment camouflage.
 panel([17,26,38,26,28,32,23,39,15,45,8,42,8,36],cream);
 panel([35,46,40,40,50,36,60,25,73,24,64,32,61,44,54,47],deep);
 panel([64,50,74,37,80,24,96,24,96,31,90,40,82,50,76,53,65,53],cream);
 panel([101,45,110,34,112,27,117,29,124,35,122,39,116,45],deep);
 panel([126,35,142,39,137,45,126,45,130,41],cream);
 line(7,28,16,26,light);box(16,25,36,1,light);line(52,25,58,23,light);box(58,23,51,1,'#f6e5b6');
 line(108,23,124,34,light);line(124,34,141,39,'#f6e5b6');line(8,38,123,38,I);
 box(9,39,111,1,'#c4b785');
 // Rear vents, exhaust, troop compartment and two-piece side door.
 plate(7,27,25,11,shade,light,'#4c4b41');grille(9,29,20,3,I,'#988969');
 box(10,25,22,3,I);box(12,25,18,1,cream);
 for(const x of [35,48,82]){plate(x,26,10,5,shade,light,deep);box(x+2,28,6,2,I);box(x+3,28,3,1,'#b7d1cf');}
 panel([61,27,78,26,81,29,81,48,76,54,63,54,58,48,58,33],I);
 panel([62,28,77,28,79,30,79,47,75,52,64,52,60,47,60,33],olive);
 panel([64,50,72,39,76,38,79,38,79,47,75,52,64,52],light);
 line(61,38,78,38,I);box(62,28,15,1,light);plate(65,30,10,6,shade,cream,deep);box(67,32,6,2,I);
 handle(65,44,9);for(const y of [31,40,46])plate(78,y,4,4,olive,light,shade);
 plate(59,54,24,4,shade,light,deep);line(61,31,61,43,shade);bolts(62,31,14);box(64,50,12,1,shade);
 for(const x of [42,86]){plate(x,39,6,4,shade,light,S);box(x+2,40,2,2,deep);}
 star(98,34,'#cc4635','#f8df9e');box(105,26,10,6,I);
 panel([107,27,112,27,116,30,108,30],'#5a7072');box(108,27,4,1,'#dceae0');
 box(43,33,11,2,I);box(44,33,9,1,cream);grille(26,33,11,2,deep,olive);
 line(118,31,126,36,I,2);line(123,33,134,36,I);line(132,36,138,35,light);
 plate(127,40,11,4,olive,light,shade);box(140,42,4,3,I);
 for(const x of [14,33,46,85,100,119]){bolts(x,42,6);box(x,45,8,1,light);}
 for(const x of [9,38,81,108]){
  panel([x,48,x+6,45,x+20,45,x+26,48,x+23,50,x+4,50],I);
  box(x+6,46,14,1,light);
 }
 box(5,39,7,8,I);box(6,40,4,1,light);
}

// A sealed demountable personnel module and an armoured cab-over tractor.
function alpineTruck(b){
 const {box,line,panel,plate,handle,bolts,grille}=b;
 const slate='#6d727f',pale='#b9bec9',low='#43454e',top='#eceef3',mid='#89919d';
 truckChassis(b,5,143,mid);
 // Twist locks and roof ventilation packs.
 plate(16,7,25,6,mid,pale,low);plate(57,5,24,9,low,pale,S);grille(60,7,18,2,I,mid);
 box(20,5,14,3,I);box(21,6,12,1,top);
 panel([6,12,10,8,87,8,90,11,90,42,86,46,8,46,6,44],I);
 panel([8,13,11,10,86,10,88,12,88,42,85,44,8,44],slate);
 panel([9,13,12,10,32,10,25,18,20,29,8,37],pale);
 panel([20,43,29,33,37,33,50,16,55,16,58,11,69,11,62,21,56,23,47,36,39,36,33,43],low);
 panel([51,42,57,34,63,34,73,22,76,22,84,12,87,12,87,24,76,36,70,36,66,43],pale);
 box(11,10,75,2,top);box(9,13,79,1,low);box(9,26,77,1,low);
 box(9,27,77,1,pale);box(10,42,76,2,low);
 for(const x of [9,27,46,65,83]){
  box(x,11,3,32,I);box(x+1,11,2,31,mid);box(x+1,12,1,28,pale);
  plate(x-1,13,5,4,slate,pale,low);plate(x-1,38,5,5,slate,top,low);
  box(x+1,14,1,2,I);box(x+1,40,1,1,I);
 }
 for(const x of [14,33,52]){
  plate(x,16,12,9,low,pale,S);box(x+1,18,10,6,I);box(x+2,19,8,4,'#384255');
  box(x+2,19,8,1,'#b2ccdc');line(x+6,20,x+4,22,'#889cab');bolts(x+1,30,8);
  handle(x+2,32,7);
 }
 plate(69,15,13,25,slate,pale,S);grille(71,17,9,3,I,mid);
 box(74,27,3,11,top);box(70,31,11,3,top);box(74,28,3,9,I);box(71,31,9,3,I);
 box(75,28,1,9,top);box(71,32,9,1,top);
 for(const x of [32,51]){plate(x,36,13,6,slate,pale,S);bolts(x+2,38,7);}
 plate(4,38,7,11,mid,top,low);
 wheelDeck(b,mid,pale,low);
 // Articulated cab, protected radiator, side step and roof light cluster.
 box(90,18,6,29,I);box(91,19,3,25,'#65646a');grille(91,21,3,5,S,pale);
 plate(100,9,24,5,pale,top,slate);plate(117,8,13,4,mid,pale,low);
 panel([94,14,98,11,127,11,134,16,141,31,141,40,144,43,144,54,135,54,129,48,109,48,103,54,94,54],I);
 panel([96,15,99,13,127,13,132,17,139,31,139,43,142,44,142,52,136,52,129,46,108,46,102,52,96,52],mid);
 panel([96,29,108,29,118,15,127,15,132,20,128,36,118,46,105,46,99,51,96,51],low);
 panel([112,45,121,35,126,35,134,22,139,32,139,39,130,45],pale);
 box(98,13,30,2,top);line(129,15,132,18,pale);
 panel([98,16,128,16,135,30,98,30],I);
 panel([100,18,109,18,109,28,100,28],'#35404c');
 panel([112,18,119,18,122,28,112,28],'#405265');
 panel([121,18,127,18,132,28,124,28],'#293641');
 panel([100,18,109,18,103,24,100,24],'#88a0b0');box(100,18,8,1,'#d9f2ff');line(106,19,103,22,'#c1d8df');
 panel([112,18,119,18,116,22,112,22],'#8198a5');box(112,18,6,1,'#c9d8e3');line(126,19,129,25,'#698492',2);
 box(98,31,39,1,top);box(97,32,1,12,I);box(121,31,1,14,I);
 handle(99,33);plate(99,39,9,5,mid,pale,low);grille(125,33,12,3,I,mid);
 // White cross with flared tips.
 box(111,32,5,13,low);box(107,36,13,5,low);
 box(112,33,3,11,top);box(108,37,11,3,top);
 for(const y of [33,43])box(111,y,5,1,top);
 for(const x of [108,118])box(x,36,1,5,top);
 box(130,25,9,2,I);plate(135,18,5,10,'#324151','#cddfe4','#4b6070');
 plate(94,45,10,12,low,pale,S);grille(95,47,8,3,I,mid);
 box(108,45,21,1,top);line(130,46,135,51,top);box(135,48,8,3,low);box(140,49,2,2,pale);
 plate(134,39,9,8,low,top,S);box(94,28,2,12,I);
 line(102,12,105,7,I);box(97,7,12,3,I);box(99,8,8,1,top);
 box(128,42,3,2,'#e2ae5b');box(93,14,3,3,I);box(94,15,2,1,'#efb346');
}

// Tall digital-camouflage hull with a faceted bow and a glazed command cupola.
function coastalCarrier(b){
 const {box,line,panel,plate,handle,bolts,grille,star}=b;
 const sand='#dfcf9e',sun='#fff0c3',shade='#ab9b72',green='#59633e',olive='#84835c';
 radio(b,40,19,sand);plate(12,15,24,8,olive,sand,shade);grille(16,17,16,2,I,sand);
 plate(51,14,21,8,shade,sun,olive);plate(55,12,12,5,sand,sun,shade);
 panel([78,23,83,12,87,10,102,10,109,16,111,23],I);
 panel([81,22,85,14,88,12,101,12,107,17,108,22],sand);
 plate(88,8,12,4,sand,sun,shade);box(83,15,22,6,I);
 for(const x of [85,92,99]){
  box(x,16,5,3,'#405259');box(x,16,5,1,'#b4cbc6');box(x+1,17,2,1,'#96a9a6');
 }
 plate(109,20,12,6,sand,sun,shade);
 // Recessed suspension. The centre pair is deliberately spaced apart.
 panel([4,36,133,37,143,42,128,55,108,61,72,59,22,60,10,54],I);
 panel([9,39,139,41,124,53,84,56,77,53,33,56,14,51],'#3f3d40');
 for(const x of [38,108]){
  panel([x-10,39,x+9,39,x+2,53,x-2,53],I);
  panel([x-8,40,x+7,40,x+1,50,x-1,50],'#6c6863');
 }
 plate(65,44,17,14,olive,shade,'#393a35');grille(67,47,13,3,I,'#928f77');
 panel([4,23,8,18,73,18,80,20,109,20,122,25,145,38,143,44,135,49,116,48,110,46,83,46,78,49,67,49,63,46,37,46,31,48,6,48],I);
 panel([6,24,9,20,74,20,81,22,108,22,121,27,143,39,141,43,134,47,116,46,111,44,82,44,77,47,68,47,63,44,36,44,31,46,8,46],sand);
 panel([7,37,111,36,130,38,140,42,134,46,116,46,111,44,82,44,77,47,68,47,63,44,36,44,31,46,8,46],shade);
 // Square pigment patches follow the plate breaks rather than crossing glass.
 for(const [x,y,w,h] of [[7,26,11,7],[15,20,9,8],[22,25,6,6],[32,34,9,7],[37,37,10,7],[44,40,7,4],[54,24,9,7],[62,21,6,5],[72,38,8,6],[79,34,10,5],[86,30,7,7],[99,23,9,5],[103,28,11,5],[111,30,6,7],[118,41,10,4]])box(x,y,w,h,green);
 for(const [x,y,w,h] of [[12,36,6,6],[18,40,9,5],[29,22,7,5],[35,25,10,7],[48,30,6,6],[61,30,8,8],[66,35,7,4],[80,24,6,5],[92,37,12,5],[109,37,6,4],[124,36,10,6]])box(x,y,w,h,olive);
 box(9,20,66,1,sun);box(76,22,31,1,sun);line(109,22,120,27,sun);line(120,27,140,38,sun);
 box(7,36,101,1,'#484337');box(7,37,103,1,'#e2d7ad');
 // Recessed engine vent, lashing bar, upper hatches and external equipment box.
 plate(6,22,20,12,shade,sun,olive);grille(9,24,14,3,I,shade);box(7,38,3,8,I);
 for(const x of [27,46,64,83]){
  box(x,22,1,14,I);plate(x+3,22,12,6,sand,sun,olive);
  box(x+5,24,8,3,I);box(x+6,24,6,1,'#91a8ad');
  bolts(x+2,33,13);box(x+2,38,1,6,I);handle(x+6,40,6);
 }
 box(11,35,10,1,sun);box(23,39,4,3,green);box(35,33,5,2,shade);
 box(60,40,4,2,sand);box(70,34,4,2,olive);box(107,41,6,2,green);box(128,40,4,4,sand);
 star(56,34,'#d13420','#ffc91f');box(55,33,3,2,'#ffcf22');
 line(97,22,115,35,I,2);line(99,22,117,34,sun);line(114,35,131,34,shade);
 panel([104,24,111,24,122,31,115,31],I);line(108,25,115,29,'#7b9897',2);
 plate(96,32,12,10,sand,sun,shade);handle(99,36,6);bolts(97,34,9);
 box(122,35,11,2,I);line(122,34,117,28,I,2);box(116,26,4,5,I);box(117,27,2,2,'#abbdb7');
 line(130,35,142,39,sun);box(134,37,8,6,I);box(136,43,5,1,sun);
 for(const x of [11,36,83,111]){box(x,44,22,1,sun);box(x,45,22,2,I);bolts(x+1,40,18);}
 box(4,39,5,8,I);box(5,40,3,1,'#f4df8e');
}
const bodyArt={us:desertTruck,ru:steppeCarrier,eu:alpineTruck,wp:coastalCarrier};

// The cache has four body tiles and at most 24 small wheel poses per faction.
// Render directly for contexts without an offscreen canvas (including tests).
function layer(c,cache,key,w,h,x,y,paint){
 if(typeof OffscreenCanvas!=='function'){
  c.save();c.translate(x,y);paint(pixelBrush(c));c.restore();return;
 }
 let tile=cache.get(key);
 if(!tile){
  tile=new OffscreenCanvas(w,h);paint(pixelBrush(tile.getContext('2d')));cache.set(key,tile);
 }
 c.drawImage(tile,x,y);
}

import {drawBannerConvoy} from './reference-vehicle-art.js';
export function drawFactionTransport(r,v){
 if(v.supportFaction==='bb')return drawBannerConvoy(r,v);
 const faction=v.supportFaction;
 const profile=TRANSPORT_LAYOUT[faction];
 if(!profile?.wheels)return false;
 const p=r.project(v.x,v.z),s=p.scale*TRANSPORT_SCALE;
 if(p.x+TRANSPORT_WIDTH*s/2<0||p.x-TRANSPORT_WIDTH*s/2>r.width||p.y<0||p.y-(TRANSPORT_HEIGHT+12)*s>r.height)return true;
 const c=r.ctx,facing=v.team?-1:1,[lx,ly]=profile.lamp,[tx,ty]=profile.tail;
 const {box}=pixelBrush(c);
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.scale(facing*s,s);c.translate(-TRANSPORT_WIDTH/2,-TRANSPORT_HEIGHT);
 c.imageSmoothingEnabled=false;
 layer(c,bodyTiles,faction,TRANSPORT_WIDTH,TRANSPORT_HEIGHT,0,0,bodyArt[faction]);
 const radius=profile.radius,side=radius*2+1;
 const phase=Math.round((v.trackDistance||0)/(radius*TRANSPORT_SCALE)*48/TAU);
 const frame=(phase%24+24)%24;
 for(const x of profile.wheels)layer(c,wheelTiles,faction+frame,side,side,x-radius,TRANSPORT_HEIGHT-side,
  b=>wheel(b,profile,frame*TAU/48));
 const unloading=v.state==='unloading',backing=v.state==='leaving';
 const blink=unloading&&Math.floor((r.game?.time??0)*4)%2===0;
 box(lx-3,ly-2,6,5,I);box(lx-2,ly-1,4,3,'#c39853');box(lx-2,ly-1,3,2,F);box(lx,ly-1,2,1,'#ffffff');
 box(tx-2,ty-1,5,5,I);box(tx-1,ty,3,2,blink?'#ffcf59':backing?'#fff9d6':'#d45337');
 // Team identification on the rear body panel. Keep the seat count above
 // the roof so it never obscures the intake, windows or stowage straps.
 const color=v.team?'#ffa574':'#77d8ec',count=v.cargo?.length??0;
 const marker=faction==='us'?[11,35]:faction==='eu'?[12,38]:[12,40];
 box(marker[0],marker[1],9,4,K);box(marker[0]+1,marker[1]+1,7,2,color);
 if(count){
  const x=(TRANSPORT_WIDTH-count*4)/2,y=profile.roof-10;
  box(x-1,y-1,count*4+1,5,K);
  for(let i=0;i<count;i++)box(x+4*i,y,3,3,color);
 }
 c.restore();return true;
}
