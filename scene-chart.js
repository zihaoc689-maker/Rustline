import {drawBreachChart} from './breakthrough-art.js';
import {sceneRoutes,isPit,soilAreas} from './scene-plan.js';
import {REAR_LAYOUT} from './fortifications.js';
const blue='#75d2e2',gold='#ffd278',red='#ff936a';
const cache=new WeakMap();
// One coordinate transform for mission previews, live charts and the small radar.
export function chartSurface(canvas,map,game=null,preview=false,mini=false,mud=false){
 const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,layout=map.layout;
 c.fillStyle='#152a32';c.fillRect(0,0,W,H);
 if(!layout)return;
 const sx=W/map.width,sz=H/map.depth;
 function tile(o,fill,edge,pit=false){
  const x=Math.round((o.x-o.w/2)*sx),y=Math.round((o.z-o.d/2)*sz);
  const w=Math.max(mini?1:2,Math.round(o.w*sx)),h=Math.max(mini?1:2,Math.round(o.d*sz));
  c.fillStyle=fill;c.fillRect(x,y,w,h);
  if(edge){c.strokeStyle=edge;c.strokeRect(x+.5,y+.5,w-1,h-1);}
  if(pit&&w>=5&&h>=4){
   c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.strokeStyle='#5c919bbb';c.beginPath();
   for(let j=x-h;j<x+w;j+=mini?4:7){c.moveTo(j,y+h);c.lineTo(j+h,y);}
   c.stroke();c.restore();
  }
 }
 c.save();c.lineWidth=1;
 for(const a of layout.regions)tile(a,a.kind==='breach'?'#724e42':a.kind==='coalitionPad'?'#24545b':'#233c42');
 if(map.id!==9&&!map.breakthrough&&!game?.training){
  const protectedWidth=REAR_LAYOUT.inset+Math.max(...REAR_LAYOUT.layerOffsets)+REAR_LAYOUT.segmentWidth/2;
  for(const dir of [0,1]){
   const w=REAR_LAYOUT.inset*sx,x=dir?W-w:0,col=dir?red:blue;
   c.fillStyle=col+'21';c.fillRect(x,0,w,H);c.fillStyle=col+'75';c.fillRect(dir?x:w,0,1,H);
   if(!mini){
    const px=dir?W-protectedWidth*sx:protectedWidth*sx;
    c.fillStyle=col+'0c';c.fillRect(dir?px:w,0,protectedWidth*sx-w,H);
    for(let j=2;j<H;j+=7){c.fillStyle=col+'a8';c.fillRect(px,j,1.5,4);}
   }
  }
 }
 if(!game?.training)for(const route of sceneRoutes(map)){
  c.beginPath();route.points.forEach((p,i)=>i?c.lineTo(p.x*sx,p.z*sz):c.moveTo(p.x*sx,p.z*sz));
  c.strokeStyle='#85acae35';c.lineWidth=Math.max(2,route.width*sz);c.stroke();
  c.strokeStyle='#b6d7ce79';c.lineWidth=mini?.65:1.2;c.setLineDash(mini?[3,4]:[7,8]);c.stroke();c.setLineDash([]);
 }
 c.lineWidth=1;
 if(game?.scene?.options.mud||preview&&mud){
  for(const a of game?.scene?.soil??soilAreas(map)){
   c.beginPath();c.ellipse(a.x*sx,a.z*sz,a.rx*sx,a.rz*sz,0,0,Math.PI*2);
   c.fillStyle='#986741aa';c.fill();c.strokeStyle='#dca46d';c.stroke();
  }
 }
 const solids=game?game.covers.filter(o=>o.terrainSolid):layout.solids;
 for(const o of solids){
  const pit=isPit(o);
  tile(o,pit?'#0c1e29':'#537076',pit?'#527884':mini?null:'#8da3a4',pit);
 }
 const covers=game?game.covers:layout.covers;
 for(const o of covers){
  if(o.terrainSolid||o.type==='pk'||map.id===9&&!game&&o.type==='sandbag')continue;
  tile(o,o.team===0?'#65acb6':o.team===1?'#c78c67':'#c2b381');
 }
 if(map.id===9&&!game){
  for(let i=0;i<12;i++){const a=(i+.5)*Math.PI/6;tile({x:4800+380*Math.cos(a),z:2100+380*Math.sin(a),w:92,d:60},blue);}
 }
 if(!mini){
  c.fillStyle='#b3e8e414';
  for(let x=0;x<W;x+=40)c.fillRect(x,0,1,H);
  for(let z=0;z<H;z+=40)c.fillRect(0,z,W,1);
 }
 function arrow(x,y,angle,col){
  c.save();c.translate(x*sx,y*sz);c.rotate(angle);const s=mini?3:preview?6:7;
  c.beginPath();c.moveTo(-s,-s);c.lineTo(s,0);c.lineTo(-s,s);c.lineTo(-s*.58,0);c.closePath();c.fillStyle=col;c.fill();c.restore();
 }
 if(map.id===9){
  for(const a of layout.regions)if(a.kind==='breach')arrow(a.x,a.z,a.side==='north'?Math.PI*.5:a.side==='south'?-Math.PI*.5:Math.PI,red);
  if(preview)for(const z of [760,2100,3440])arrow(400,z,0,blue);
 }else if(preview)for(const side of [0,1])for(const z of [.2,.5,.8])arrow(side?map.width-226:226,map.depth*z,side?Math.PI:0,side?red:blue);
 if(preview&&map.breakthrough)drawBreachChart(c,map,null,W,H);
 if(preview&&map.id>=9){
  const x=map.width*.5*sx,y=(layout.infantryRelay?.z??(map.id===12?2775:map.depth*.5))*sz;
  c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle='#0a2028';c.strokeStyle=gold;c.lineWidth=2;
  c.fillRect(-8,-8,16,16);c.strokeRect(-8,-8,16,16);c.fillStyle=gold;c.fillRect(-3,-3,6,6);c.restore();
 }
 c.restore();
}
export function paintRadar(canvas,game){
 let entry=cache.get(canvas);
 if(!entry||entry.state!==game.state||entry.rev!==game.scene?.revision||entry.count!==game.covers.length||entry.image.width!==canvas.width||entry.image.height!==canvas.height){
  const image=document.createElement('canvas');image.width=canvas.width;image.height=canvas.height;
  chartSurface(image,game.map,game,false,true);
  entry={state:game.state,rev:game.scene?.revision,count:game.covers.length,image};
  cache.set(canvas,entry);
 }
 canvas.getContext('2d').drawImage(entry.image,0,0);
}
