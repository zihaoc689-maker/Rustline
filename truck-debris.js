// Debris is visual only. Flight, bounce, and coast are sampled from the age of
// one explosion, so pausing or culling a truck never changes the game state.
const parts={
 wheel:[
  '.....#####.....','...##ttstt##...','..#sttt#ttts#..','.#tt#######tt#.',
  '.#t#sshhhss#t#.','#tt#sh#b#hs#tt#','#tt#h#####h#tt#',
  '#st#hb#s#bh#ts#','#tt#h#####h#tt#','#tt#sh#b#hs#tt#','.#t#sshhhss#t#.',
  '.#tt#######tt#.','..#tttt#tttt#..','...##ttstt##...','.....#####.....',
 ],
 door:[
  '..###########..','..#hhoooooor##.','..#r#cccccrdr#.','..#r#clccc#dr#.',
  '.#or#lcc#c#dr#.','.#rr#cc#..#dr#.','.#rr#######dr#.',
  '#hoorrrroooor#.','#r###rrrddrrr#.','#rhhhrrrddrdr#.','#rrrdrrrdrbrr#.',
  '#drrrbbrrrrdd#.','.#rddrrrrrd##..','.#dddddd###....','..######.......',
 ],
 plate:[
  '.....###########.','..###hhhhoooorr#.','.#orrrr#rrrdrrb#.',
  '#horrrooyrrrrrd#.','#rdrrry#yrrrdr#..','#rrroyy#yyrrrd#..',
  '.#rryy###yyrrd#..','.#odrrrrrrr###...','..#dddrd###......','...##.##.........',
 ],
 grille:[
  '.###############','#shhhhhhhhhhbbs#','#b#ssssssssss#t#','#b############t#',
  '#b#hhhhsssss##t#','#t###########td#','.##shhhhsssttt#.','...###########..',
 ],
 axle:['.###........###.','#shh########hhs#','#tttssssssssttt#','#tt##########tt#','.##..........##.'],
 shard:['..#######.','.#hhooor#.','#orrrbdr#.','#rrbdd##..','.##td#....','...##.....'],
 steel:['..####.','##shhs#','#tsss#.','.#td#..','..##...'],
};
const paint={'#':'#140f13',t:'#393135',d:'#422022',r:'#a4382c',o:'#ee7046',h:'#e3c69f',
 b:'#765345',s:'#756968',y:'#ffbe39',c:'#4e777f',l:'#d4f6ee'};
// The cab faces right. Keep a torn window pillar, a split bed rail and
// exposed hubs on the ground after the doors and tyres have flown clear.
function charredFrame(){
 const grid=Array.from({length:23},()=>Array(80).fill('.'));
 const box=(x,y,w,h,k)=>{for(let j=y;j<y+h;j++)grid[j].fill(k,x,x+w);};
 const stamp=(x,y,rows)=>rows.forEach((row,j)=>[...row].forEach((v,i)=>{
  if(v!=='.')grid[y+j][x+i]=v;
 }));
 box(4,19,68,3,'#');box(14,21,44,2,'#');
 box(3,15,74,5,'#');box(6,16,65,2,'t');box(10,19,52,1,'d');
 stamp(0,7,['.###.........##','.#sb##.......#t#','..#ttb###..##bt#',
  '..#drrd####dttd#####','...#ddrrrrddttdtttsb##','...#tdddddtt#dd#ttttt###',
  '...#####tttttttttt####tt#','...#bbbb######dd#tttttttt##','..##ttttttt#tttttttttttttt#########']);
 for(const [x,y] of [[33,8],[24,10],[40,7],[46,6],[67,9]]){
  for(let i=0;i<16-y;i++){const dx=x+(i>>1);box(dx,y+i,4,1,'#');box(dx+1,y+i,1,1,i%4===0?'b':'t');}
 }
 stamp(47,0,['..####','..#sb##..........##','...#tt#.........#s#','...#dt#........#st#',
  '...#dt##.......#t##','...#trd#......##t#','...##td#..#...#td#','....#dt###t###ttd##',
  '....#brddbdtttddrt###','....#drdtttt##ttttss##','..###tt##tttttttddttbb###',
  '..#sbbtttdrdtt#ttttddttt###','..#ttttt#dddtttttt#####tttd##','..#tddddttttt##ttt#ttt###ddt#',
  '.##t#dd##ttttddt#tttdddt#######','.#ttttttttttdd#ttt##tttttttbbt#','..####################tttttttt#']);
 box(5,15,68,1,'#');box(15,16,33,1,'b');box(28,16,7,1,'t');
 for(const x of [11,32,54])stamp(x,15,['.######.','#ttbbtt#','#t####t#','#t#sb#t#','#t#bt#t#','#tt##tt#','.######.']);
 for(const [x,y] of [[14,12],[34,12],[43,14],[19,18],[57,10],[62,13],[72,16]]){
  box(x,y,3,1,'d');box(x+1,y,1,1,'r');
 }
 return grid.map(a=>a.join(''));
}
const tiles=new Map(),trajectories=new WeakMap();
function tile(kind){
 if(tiles.has(kind))return tiles.get(kind);
 const rows=kind==='chassis'?charredFrame():parts[kind],w=rows[0].length,h=rows.length;
 const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null;
 const pen=canvas?.getContext('2d'),pixels=[];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const color=paint[rows[j][i]];if(!color)continue;
  pixels.push([i,j,color]);
  if(pen){pen.fillStyle=color;pen.fillRect(i,j,1,1);}
 }
 const t={canvas,pixels,w,h};tiles.set(kind,t);return t;
}
function paintTile(c,t){
 if(t.canvas)c.drawImage(t.canvas,0,0);
 else for(const [dx,dy,color] of t.pixels){c.fillStyle=color;c.fillRect(dx,dy,1,1);}
}
export function drawTruckChassis(c,p,facing){
 const t=tile('chassis'),s=p.scale*4;
 c.save();c.imageSmoothingEnabled=false;
 c.translate(Math.round(p.x),Math.round(p.y));c.scale(facing*s,s);
 c.translate(-t.w*.5,-t.h);paintTile(c,t);c.restore();
 return {x:p.x-t.w*s*.5,y:p.y-t.h*s,w:t.w*s,h:t.h*s};
}
const major=['wheel','door','plate','grille','axle','wheel','door','plate','wheel','plate','grille','axle'];
const gravity=1470;
const clamp=t=>Math.max(0,Math.min(1,t));

// Pair the big pieces across the truck. A wheel keeps rolling after its
// second contact, sheet metal skids to a stop almost immediately.
function makeParts(e){
 let seed=Math.imul((e.sourceId|0)+273,0x9e3779b1);
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 return Array.from({length:36},(_,i)=>{
  const kind=major[i]??(i%3?'steel':'shard'),big=i<major.length,wheel=kind==='wheel';
  const side=(i%2?1:-1)*(e.facing||1),angle=i*2.4+.4*rnd();
  const x=side*(42+93*rnd()),z=22*Math.cos(angle);
  const size=big?(wheel?4.26:3.6+rnd()*.96):1.8+2.1*rnd();
  const flight=(big?1.04:.55)+.43*rnd(),height=wheel?42:64+82*rnd();
  const vx=side*(big?285+134*rnd():180+465*rnd()),vz=Math.sin(angle)*(big?240:357)*(.72+rnd()*.38);
  const spin=side*(wheel?12:6+11*rnd()),start=.01+.12*rnd();
  const bounce=flight*(wheel?.36:.22);
  return {kind,x,z,vx,vz,spin,start,size,flight,height,bounce,big,wheel,angle};
 });
}
export function truckFragments(e){
 if(!trajectories.has(e))trajectories.set(e,makeParts(e));
 return trajectories.get(e);
}

export function fragmentPose(a,age){
 const t=age-a.start;
 if(t<0)return null;
 const b=t-a.flight,d=a.bounce,second=d*.42;
 const inAir=Math.min(t,a.flight),roll=a.wheel?.67:.27;
 let lift=0;
 if(b<0)lift=(1-t/a.flight)*a.height+gravity*t*(a.flight-t)*.5;
 else if(b<d)lift=gravity*b*(d-b)*.5;
 else if(b<d+second)lift=gravity*(b-d)*(d+second-b)*.5;
 const coast=clamp(b/(d+second+roll));
 const travel=inAir+(a.wheel?.61:.39)*(d+second+roll)*coast*(1-.5*coast);
 const x=a.x+travel*a.vx,z=a.z+travel*a.vz,angle=a.angle+a.spin*travel;
 const flip=a.wheel?1:(.24+.76*Math.abs(Math.cos(angle*.67)))*(1-.55*coast);
 return {x,z,angle,flip,lift,groundTime:b,coast};
}

export function drawTruckDebris(r,e,age,step,light){
 const c=r.ctx,base=c.globalAlpha,fade=clamp((e.duration-age)/.57);
 if(fade<=0)return;
 c.save();c.imageSmoothingEnabled=false;
 for(const [i,a] of truckFragments(e).entries()){
  if(!a.big&&i%step)continue;
  const q=fragmentPose(a,age);if(!q)continue;
  const {x,z,angle,flip,lift,groundTime}=q,t=tile(a.kind);
  const px=e.x+x,pz=e.z+z,rest=a.wheel?29:5;
  const p=r.project(px,pz,lift+rest),s=p.scale*a.size,w=s*t.w;
  if(p.x<-w||p.x>r.width+w||p.y<-w||p.y>r.height+w)continue;
  const alpha=base*fade*(a.big?1:clamp(1.86-age));
  if(alpha<=0)continue;
  if(a.big&&r.graphics?.shadows!==false){
   const g=r.project(px,pz);
   c.globalAlpha=alpha*.55/(1+lift*.008);
   r.rect(g.x-w*.48,g.y-3*s,w*.96,3.5*s,'#241c1c');
  }
  if(groundTime<0&&a.big){
   const prev=fragmentPose(a,age-.045);
   if(prev){
    const tail=r.project(e.x+prev.x,e.z+prev.z,prev.lift+rest);
    c.globalAlpha=alpha*clamp(1-age*.85)*light;
    r.line(tail,p,'#fa602d90',s*2.5);r.line(tail,p,'#ffb352',s*.81);
   }
  }
  if(a.big&&groundTime>=0&&groundTime<.24){
   const f=groundTime/.24;
   c.globalAlpha=alpha*(1-f)*light;
   for(let j=0;j<5;j++){
    const g=r.project(px+(j-2)*24*f,pz,5+(22+21*Math.sin(j*8)**2)*4*f*(1-f));
    r.rect(g.x,g.y,1.6*s,.81*s,j%2?'#ffd985':'#ffa44d');
   }
  }
  c.save();c.globalAlpha=alpha;
  c.translate(Math.round(p.x),Math.round(p.y));c.rotate(angle);c.scale(s,s*flip);
  c.translate(-t.w*.5,-t.h*.5);
  paintTile(c,t);
  c.restore();
 }
 c.restore();
}
