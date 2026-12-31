import {heldStone,predictedTowerDamage} from './horde-siege.js';
import {HORDE_FRONT_LABELS} from './monster-horde.js';

const TAU=Math.PI*2,clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const fraction=(p,now)=>clamp((now-p.startedAt)/p.duration,0,1);
const ink='#161e21',amber='#ffce73',alarm='#ff8860',foam='#8ff1dc';
function polygon(c,fill,points){
 c.fillStyle=fill;c.beginPath();c.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 c.closePath();c.fill();
}
function curve(c,x,y,radius,end,color,width,start=-Math.PI/2){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,radius,start,start+end*TAU);c.stroke();
}
// Keep the same chipped silhouette in the raised hand and along the arc.
// Dull facets and an incandescent seam remain visible against both asphalt
// and the night fog. Bake the 27x25 sprite once for every zoom and angle.
const basalt=[
 '          #######',
 '       ###78w8777####',
 '      #75877ww8655577#',
 '     #8876abww76667767##',
 '    #8765aa7aw8545544567#',
 '   #77555655aw8544356656#',
 '  #6853567665ba6333555652#',
 '  #7533556545ba53446344542#',
 ' #66344554455ba33456443442#',
 ' #55445543445b433553345331#',
 '#55454543235aa225543342321#',
 '#4554322345bw4245444334321#',
 '#344333224ab43234543334332#',
 '#34224442ba233333234344321#',
 '#2323333baaa23442234322331#',
 ' #32332a442aba443322333221#',
 ' #2233a34112aba4243322221#',
 '  #32341211232ba323222111#',
 '  #232112212212ba3a21121#',
 '   #121113322122aaa11111#',
 '    #1121222111112a1211#',
 '     #112211122111211##',
 '      #111111111112##',
 '       ###111111###',
 '          ######',
];
const minerals={'#':ink,1:'#302d32',2:'#484044',3:'#614f4b',4:'#776157',5:'#917666',
 6:'#aa8f73',7:'#c6ab84',8:'#edd299',a:'#e78b40',b:'#ffb346',w:'#fff1a4'};
let rockTile;
function stonePixels(c){
 for(const [y,row] of basalt.entries())for(let x=0;x<row.length;){
  const v=row[x];let end=x+1;
  while(row[end]===v)end++;
  if(v!==' '){c.fillStyle=minerals[v];c.fillRect(x,y,end-x,1);}
  x=end;
 }
}
function rock(c,p,size,rotation){
 if(!rockTile&&typeof OffscreenCanvas!=='undefined'){
  rockTile=new OffscreenCanvas(27,25);
  stonePixels(rockTile.getContext('2d'));
 }
 c.save();c.translate(Math.round(p.x),Math.round(p.y));c.rotate(rotation);
 c.scale(size*.77,size*.77);c.translate(-13,-12);
 if(rockTile&&c.drawImage){c.imageSmoothingEnabled=false;c.drawImage(rockTile,0,0);}
 else stonePixels(c);
 c.restore();
}
// Draw on the actor's own depth plane. An ordinary monster keeps its atlas art.
export function drawSiegeUnit(r,u,p){
 const c=r.ctx,now=r.game.time,dir=u.facing===-1?-1:1;
 c.save();c.translate(Math.round(p.x),Math.round(p.y));c.scale(p.scale*dir,p.scale);
 if(u.siegeRole==='breacher'){
  const t=u.breachWindup?clamp((now-u.breachWindup.startedAt)/(u.breachWindup.endsAt-u.breachWindup.startedAt),0,1):0;
  const pulse=t>0&&Math.cos(t*TAU*5)>0;
  c.translate(u.breachWindup?1:0,u.moving?Math.round(Math.cos(now*11)*2):0);
  polygon(c,'#191d20',[-9,-115,4,-131,25,-128,35,-114,29,-99,7,-98,-8,-106]);
  polygon(c,pulse?'#ffeead':'#60646a',[-5,-115,6,-127,23,-124,31,-113,26,-103,8,-102,-4,-108]);
  polygon(c,'#2d3339',[-3,-112,7,-123,23,-120,28,-111,23,-105,9,-106]);
  for(const x of [6,18])polygon(c,pulse?'#fff8c9':'#ffb54c',[x-6,-112,x+2,-123,x+9,-122,x+1,-108,x-4,-109]);
  c.fillStyle='#d6dcd3';c.fillRect(4,-127,12,3);c.fillRect(22,-106,4,3);
  if(t){
   c.fillStyle=ink;c.fillRect(-29,-25,58,9);
   c.fillStyle=pulse?'#ffedb2':alarm;c.fillRect(-27,-23,54*t,5);
   c.fillStyle='#ffde94';c.fillRect(39,-121,5,16);c.fillRect(39,-101,5,6);
  }
 }else if(u.siegeRole==='raider'&&!u.rushHit){
  const crouch=u.rushWindup?clamp((now-u.rushWindup.startedAt)/.38,0,1):0;
  const charging=(u.rushUntil??0)>now;
  if(charging||crouch)for(let i=0;i<3;i++){
   const x=-18-i*7-(charging?32:10)*(1+Math.cos(now*13+i*2));c.fillStyle=i===1?amber:'#e4714e';
   c.fillRect(x-22,-18-i*9,16+i*5,3);
  }
  c.translate(0,24*crouch);
  for(const x of [-22,-10]){
   polygon(c,ink,[x-5,-93,x+4,-93,x+15,-84,x+2,-74,x-7,-74,x+2,-84]);
   polygon(c,charging?'#fff0a3':'#ff8045',[x,-91,x+3,-91,x+11,-84,x+1,-77,x-3,-77,x+4,-84]);
  }
 }else if(u.siegeRole==='thrower'&&!u.siegeCast&&!u.siegeAttempts){
  // Three embers above the shoulder distinguish marked titans before they lift.
  for(let i=0;i<3;i++){
   c.fillStyle=ink;c.fillRect(-52+13*i,-131-5*i,13,20);
   c.fillStyle=i===1?'#fff3c1':alarm;c.fillRect(-49+13*i,-128-5*i,7,13);
  }
 }
 c.restore();
 if(u.siegeCast){
  const q=r.project(heldStone(u.siegeCast,fraction(u.siegeCast,now)));
  rock(c,q,(u.siegeCast.boss?6.3:3.3)*q.scale,0);
 }
}
export function drawSiegeImpact(r,e){
 const progress=clamp(1-e.life/e.duration,0,1),breakup=e.type==='siegeBreak';
 const p=r.project(e.x,e.z,e.h||0),c=r.ctx;
 const radius=(e.boss?178:e.breach?68:119)*p.scale;
 if(p.x<-radius||p.x>r.width+radius||p.y<-radius||p.y>r.height+radius)return;
 c.save();c.globalAlpha*=Math.min(1,2*(1-progress));c.translate(p.x,p.y);
 const tint=breakup?foam:amber;
 c.save();c.scale(1,breakup?.8:.48);
 curve(c,0,0,Math.max(1,radius*(.13+.87*Math.sqrt(progress))),1,tint,Math.max(1,(1-progress)*6*p.scale));c.restore();
 for(let i=0;i<(e.boss?23:15);i++){
  const a=i*2.4,d=radius*(.18+.82*progress)*(.64+.33*Math.sin(i*7));
  const x=Math.cos(a)*d,y=Math.sin(a)*d*.48-Math.sin(progress*Math.PI)*radius*(.31+.22*(i%4));
  if(i%4===0)rock(c,{x,y},radius*(1.3-progress)/153,a+progress*4);
  else{c.fillStyle=i%3?tint:'#fff5b7';c.fillRect(Math.round(x),Math.round(y),Math.max(2,p.scale*6),Math.max(2,p.scale*5));}
 }
 if(breakup){
  c.globalAlpha=Math.min(1,(1-progress)*2);c.font='bold 15px "Microsoft YaHei",sans-serif';c.textAlign='center';
  c.fillStyle=ink;c.fillRect(-37,-43-progress*38,74,25);c.fillStyle=foam;c.fillText('已打断',0,-25-progress*38);
 }
 c.restore();
}

// Separate from climate, particle and quality passes. A defensive cue must
// survive reduced effects, night, and camera zoom just like the objective.
function castLabel(r,cast,placed){
 const {ctx:c,game}=r,now=game.time,t=fraction(cast,now),broken=clamp(cast.loss/cast.threshold,0,1);
 const p=r.project(cast.x,cast.z,0);
 if(p.x<-20||p.x>r.width+20||p.y<-12||p.y>r.height+(cast.boss?445:205)*p.scale)return;
 const yTop=p.y-(cast.boss?444:204)*p.scale;
 const w=184,h=48,x=clamp(Math.round(p.x),w*.5+6,r.width-w*.5-6);
 let y=yTop-h-10;
 if(y<78)y=p.y+21;
 y=clamp(Math.round(y),82,r.height-h-39);
 for(const q of placed)if(Math.abs(x-q.x)<w+4&&Math.abs(y-q.y)<h+4)y=q.y>r.height*.5?q.y-h-5:q.y+h+5;
 placed.push({x,y});
 const color=cast.boss||t>.75?alarm:amber;
 c.save();c.translate(x,y);c.fillStyle='#101b20f5';c.fillRect(-92,0,w,h);
 c.fillStyle=color;c.fillRect(-92,0,3,h);c.fillRect(-89,0,10,2);
 curve(c,-67,24,15,1,'#445357',3);curve(c,-67,24,15,t,color,3);
 c.textAlign='center';c.fillStyle='#fff4d9';c.font='bold 12px Consolas,monospace';
 c.fillText((Math.ceil((1-t)*cast.duration*10)/10).toFixed(1),-67,28);
 c.font='bold 12px "Microsoft YaHei",sans-serif';c.textAlign='left';
 c.fillStyle=color;c.fillText((cast.boss?'巨兽':HORDE_FRONT_LABELS[cast.front])+'投石',-44,17);
 c.fillStyle='#ffdfb6';c.textAlign='right';c.fillText('塔 −'+predictedTowerDamage(game,cast.damage),84,17);
 c.textAlign='left';c.fillStyle='#c2d9d6';c.font='11px "Microsoft YaHei",sans-serif';
 c.fillText('打断 '+Math.floor(broken*100+1e-7)+'%',-44,35);
 c.fillStyle='#415354';c.fillRect(18,28,66,6);c.fillStyle=foam;c.fillRect(18,28,Math.round(66*broken),6);
 c.restore();
 const radius=Math.max(16,(cast.boss?184:78)*p.scale);
 c.save();c.translate(p.x,p.y);c.scale(1,.47);
 curve(c,0,0,radius,1,ink,5);curve(c,0,0,radius,t,color,3);c.restore();
}
function stonePosition(r,stone,tower,t){
 const x=stone.x+(tower.x-stone.x)*t,z=stone.z+(tower.z-stone.z)*t;
 const h=stone.h+(32-stone.h)*t+4*t*(1-t)*(stone.boss?420:318);
 return r.project(x,z,h);
}
export function drawSiegeOverlay(r){
 const g=r.game,s=g.state.horde.siege,tower=g.state.signalTower,c=r.ctx;
 if(!tower||tower.hp<=0||g.state.winner!=null||!s.stones.length&&!s.casts.length)return;
 c.save();
 if(s.stones.length){
  const p=r.project(tower.x,tower.z);
  c.save();c.translate(p.x,p.y);c.scale(1,.57);
  const rad=Math.max(20,112*p.scale);
  curve(c,0,0,rad,1,'#311916',5);curve(c,0,0,rad,1,alarm,3);
  curve(c,0,0,rad*(.65+.22*Math.sin(g.time*15)),1,amber,2);c.restore();
  for(const stone of s.stones){
   const t=fraction(stone,g.time),q=stonePosition(r,stone,tower,t);
   for(let i=5;i>0;i--){
    const pt=stonePosition(r,stone,tower,Math.max(0,t-.018*i)),size=Math.max(2,pt.scale*(24-3*i));
    c.fillStyle=i===1?'#ffcc76':'#ffb06899';c.fillRect(pt.x-size*.5,pt.y-size*.5,size,size);
   }
   rock(c,q,q.scale*(stone.boss?6.3:3.3),t*TAU);
  }
 }
 const placed=[];
 for(const cast of s.casts)castLabel(r,cast,placed);
 c.restore();
}

const roleLabel={breacher:'破障',raider:'疾袭',thrower:'投石'};
export function siegeCallout(alert){
 const counts={};
 for(const g of alert.groups)counts[g.role]=(counts[g.role]||0)+g.count;
 return Object.entries(counts).map(([key,num])=>roleLabel[key]+'×'+num).join('  ');
}
export function drawSiegeMap(g,c,w,h,compact=false){
 const s=g.state.horde?.siege,tower=g.state.signalTower;
 if(!s||!tower||tower.hp<=0||g.state.winner!=null||!s.alert&&!s.casts.length&&!s.stones.length)return;
 const X=x=>w*x/g.width,Y=z=>h*z/g.depth,center=[X(tower.x),Y(tower.z)];
 c.save();
 if(s.alert){
  const alert=s.alert,focus=alert.front;
  const lanes=new Map();
  for(const group of alert.groups){
   if(!lanes.has(group.front))lanes.set(group.front,{x:group.x,z:group.z,groups:[]});
   lanes.get(group.front).groups.push(group);
  }
  for(const [lane,{x,z,groups}] of lanes){
   const hot=lane===focus,color=hot?'#ffe093':'#fa9e71';
   const path=groups[0].approach;
   let px=X(x),py=Y(z),theta=0;
   c.save();
   c.lineWidth=hot?(compact?2:4):(compact?1:2);c.strokeStyle=color;
   c.setLineDash(compact?[4,2]:[10,6]);c.lineDashOffset=-g.time*(compact?9:27);
   c.beginPath();c.moveTo(px,py);
   if(path?.length){
    for(const p of path){
     const tx=X(p.x),ty=Y(p.z);
     theta=Math.atan2(ty-py,tx-px);px=tx;py=ty;c.lineTo(px,py);
    }
   }else{
    const dx=center[0]-px,dy=center[1]-py;
    theta=Math.atan2(dy,dx);px+=dx*.39;py+=dy*.39;c.lineTo(px,py);
   }
   c.stroke();c.translate(px,py);c.rotate(theta);
   c.scale(compact?1:1.9,compact?1:1.9);
   polygon(c,ink,[-5,-5,5,0,-5,5,-3,0]);polygon(c,color,[-3,-3,3,0,-3,3,-1,0]);c.restore();
   if(compact)continue;
   const title=(hot?'主攻 · ':'')+HORDE_FRONT_LABELS[lane]+'  '+siegeCallout({groups});
   c.font='bold 14px "Microsoft YaHei",sans-serif';c.textAlign='center';
   const width=Math.ceil(c.measureText(title).width)+22;
   const left=clamp(Math.round(X(x)),width/2+5,w-width/2-5),top=clamp(Y(z),19,h-19);
   c.fillStyle='#121b1ef2';c.fillRect(left-width/2,top-15,width,30);
   c.fillStyle=color;c.fillRect(left-width/2,top-15,4,30);c.fillText(title,left,top+5);
  }
  // First surviving member of each announced group, at its current position.
  const marked=new Set();
  for(const u of g.units){
   if(u.siegeWave!==alert.id||!u.siegeRole||u.hp<=0||u.siegeCast||u.siegeAttempts||u.rushHit)continue;
   const key=u.hordeFront+u.siegeRole;
   if(marked.has(key))continue;
   marked.add(key);const x=X(u.x),y=Y(u.z),size=compact?3:6;
   c.fillStyle=ink;c.fillRect(x-size-1,y-size-1,size*2+2,size*2+2);
   c.fillStyle=u.siegeRole==='thrower'?amber:u.siegeRole==='breacher'?'#f79968':'#fff2b3';c.fillRect(x-size,y-size,size*2,size*2);
  }
 }
 for(const cast of s.casts){
  const x=X(cast.x),z=Y(cast.z),radius=compact?5:14;
  curve(c,x,z,radius,1,ink,compact?4:7);curve(c,x,z,radius,1,alarm,compact?2:4);
  curve(c,x,z,radius,fraction(cast,g.time),amber,compact?2:4);
  c.fillStyle='#fff3bb';c.fillRect(x-1,z-1,3,3);
  if(!compact){
   const left=clamp(x,95,w-95),top=clamp(z+(z<h/2?35:-35),16,h-16);
   c.fillStyle=ink;c.fillRect(left-89,top-13,178,26);c.fillStyle=amber;
   c.font='bold 13px "Microsoft YaHei",sans-serif';c.textAlign='center';
   c.fillText('塔 −'+predictedTowerDamage(g,cast.damage)+'   打断 '+Math.floor(cast.loss/cast.threshold*100+1e-7)+'%   '+Math.max(0,cast.endsAt-g.time).toFixed(1)+'s',left,top+5);
  }
 }
 for(const p of s.stones){
  const f=fraction(p,g.time),d=compact?4:9;
  c.fillStyle=amber;c.fillRect(X(p.x)*(1-f)+center[0]*f-d/2,Y(p.z)*(1-f)+center[1]*f-d/2,d,d);
  curve(c,center[0],center[1],d*1.9,1,alarm,2);
 }
 c.restore();
}
