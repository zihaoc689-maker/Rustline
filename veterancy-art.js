import {flashLight,sparkLight} from './battle-lighting.js';
import {lightInk} from './light-settings.js';

// Pixel rows are baked once. The dark edging stays one source pixel wide even
// where the two gold chevrons nearly meet. No sprite allocations during combat.
const stripes=[
 ['....1....','..11111..','111222111','122...221'],
 ['....1....','..11111..','111222111','122...221','....1....','..11111..','111222111','122...221'],
 ['.....1.....','....111....','....111....','11111111111','.111112222.','..1112222..','...11222...','..1122222..','..122.222..','.12.....22.']
];
function makeBadge(rows){
 const w=rows[0].length,h=rows.length,lines=[];
 const digit=(x,y)=>+(rows[y]?.[x]??0)||0;
 for(let y=-1;y<=h;y++){
  let from=-1,previous=0;
  for(let x=-1;x<=w+1;x++){
   let color=digit(x,y);
   if(!color&&(digit(x-1,y)||digit(x+1,y)||digit(x,y-1)||digit(x,y+1)||digit(x-1,y-1)||digit(x+1,y-1)||digit(x-1,y+1)||digit(x+1,y+1)))color=3;
   if(color===previous)continue;
   if(previous)lines.push([from,y,x-from,previous]);
   previous=color;from=x;
  }
 }
 return {w,h,lines:lines.sort((a,b)=>a[3]-b[3])};
}
const badges=stripes.map(makeBadge);
const silver=['','#f2fdff','#9bbbcf','#0e2029'],gold=['','#fff1a1','#edaa35','#241f18'],ace=['','#fff6ad','#ffbd31','#271d12'];
const reduced=r=>(r.graphics?.effects??2)-(r.detailDrop??0)<1;
const circle=Math.PI*2;
export function drawVeteranBadge(r,u,bar,scale,halfBar){
 if(r.rankPass){
  r.rankPass.push({u,bar,scale,halfBar,alpha:r.lights?.opacity??1});
  return;
 }
 return paintBadge(r,u,bar,scale,halfBar,1);
}
export function drawRankPass(r){
 const pass=r.rankPass;
 r.rankPass=null;
 for(const {u,bar,scale,halfBar,alpha} of pass)paintBadge(r,u,bar,scale,halfBar,alpha);
}
function paintBadge(r,u,bar,scale,halfBar,opacity){
 const v=u.veteran;
 if(!v?.level||u.hp<=0||u.destroyed||u.state==='death')return;
 const armor=u.kind!=='human',facing=(armor?u.direction:u.facing)||(u.team===1?-1:1);
 const tier=v.level-1,mark=badges[tier],ink=tier===2?ace:tier===1?gold:silver;
 const age=(r.game.time??0)-(v.promotedAt??-10),duration=tier===2?1.05:.68;
 const t=Math.min(1,Math.max(0,age/duration)),pulse=t<1?Math.sin(t*Math.PI)*((1-t)**2):0;
 const step=r.pixelStep||1;
 const size=step*Math.max(1,Math.round(Math.min(3,(armor?2.35:1.6)*scale+1.8*pulse)/step));
 const reach=halfBar+(armor?Math.max(14,26*scale):7)+size*mark.w/2;
 const x=Math.round(bar.x-facing*reach),y=Math.round(bar.y-(armor?6*scale:6)-pulse*18);
 const c=r.ctx;
 if(x<-48||x>r.width+48||y<-50||y>r.height+50)return;
 c.save();
 const alpha=c.globalAlpha*opacity*(u.state==='wounded'?.46:1);
 if(t<1&&u.state!=='wounded'){
  const ring=(1-(1-t)**3)*(tier===2?34:21)*Math.max(.76,scale);
  c.globalAlpha=alpha*(1-t)**1.5;
  c.fillStyle=ink[1];
  const n=reduced(r)?6:tier===2?18:10;
  for(let i=0;i<n;i++){
   const a=i*circle/n+(.4+t*.45),dist=ring*(i%2?.8:1),s=Math.max(1,Math.round(size*(i%2?1:2)*(1-t)));
   c.fillRect(Math.round(x+Math.cos(a)*dist),Math.round(y+Math.sin(a)*dist-t*t*12),s,s);
  }
  if(tier===2&&!reduced(r)){
   c.strokeStyle='#ffe680';c.lineWidth=Math.max(1,size*(1-t));
   c.beginPath();c.arc(x,y,ring,0,circle);c.stroke();
  }
 }
 paintInsignia(c,v.level,x,y,size,step,alpha,r.game.time??0);
 c.restore();
 return {x,y,level:v.level};
}
export function paintInsignia(c,level,x,y,size=2,step=1,alpha=1,time=0){
 const tier=level-1,mark=badges[tier],ink=tier===2?ace:tier===1?gold:silver;
 const left=step*Math.round((x-mark.w*size/2)/step),top=step*Math.round((y-mark.h*size/2)/step);
 if(tier===2){
  c.globalAlpha=alpha*(.19+.08*Math.sin(time*3));
  c.fillStyle='#ffbf42';
  c.fillRect(left-size*2,top+2*size,(mark.w+4)*size,5*size);
  c.fillRect(left+size,top-size,(mark.w-2)*size,(mark.h+2)*size);
 }
 c.globalAlpha=alpha;
 let last=0;
 for(const [dx,dy,w,palette] of mark.lines){
  if(palette!==last){c.fillStyle=ink[palette];last=palette;}
  c.fillRect(left+dx*size,top+dy*size,w*size,size);
 }
}

// The flash and trail dress the existing projected endpoints. They never
// derive another sight line, cast a ray or modify a projectile's collision size.
export function aceFlash(r,p,angle,span,life,cold=false){
 if(life<=0)return;
 const c=r.ctx,fade=life*life,ink=lightInk(r,'muzzleLight',0);
 if(!ink)return;
 const radius=span*(1.22-.32*life);
 flashLight(r,'muzzleLight',{x:p.x+radius*.36*Math.cos(angle),y:p.y+radius*.36*Math.sin(angle)},radius*1.45,fade,cold?'cold':'amber');
 c.save();c.translate(p.x,p.y);c.rotate(angle);
 const paint=(color,w,l,opacity)=>{
  c.globalAlpha=ink*fade*opacity;c.fillStyle=color;c.beginPath();c.moveTo(0,0);
  c.lineTo(.18*l,-w*.38);c.lineTo(.11*l,-w);c.lineTo(.48*l,-.23*w);
  c.lineTo(l,0);c.lineTo(.46*l,.21*w);c.lineTo(.14*l,w);c.lineTo(.16*l,w*.32);c.closePath();c.fill();
 };
 paint(cold?'#5ad1fc':'#ff8b24',radius*.44,radius*1.18,.61);
 paint(cold?'#aeeaff':'#ffda64',radius*.32,radius,.96);
 paint('#fffde3',radius*.17,radius*.73,1);
 c.restore();
}
export function aceTrace(r,a,b,width,energy,channel='gunTracer',hue='gold'){
 const ink=energy*lightInk(r,channel,0);
 if(ink<=.01)return;
 const c=r.ctx;
 c.save();c.globalAlpha=ink*.36;
 r.line(a,b,hue==='cyan'?'#53dfff':hue==='red'?'#ff4335':'#ffa62d',width*2.7+1);
 c.globalAlpha=ink*.95;
 r.line(a,b,hue==='cyan'?'#a8f7ff':hue==='red'?'#ff7462':'#ffdf6a',width*1.38);
 c.globalAlpha=ink;
 r.line({x:b.x*.42+a.x*.58,y:b.y*.42+a.y*.58},b,'#fffef2',Math.max(1,width*.62));
 c.restore();
}
export function aceImpact(r,e,p){
 const heavy=e.type==='cannonExplosion'||e.type==='missileExplosion'||e.type==='explosion'||e.type==='penetratorImpact'||e.type==='armorRicochet';
 const color=e.type==='zblDragonImpact'?'dragonSpark':heavy?'shellSpark':'gunSpark';
 const age=(e.duration??.35)-e.life,t=Math.max(0,age/(heavy?.32:.15));
 if(t>=1)return;
 // The main blast masks short sparks. Let heavy fragments travel beyond its
 // bright core, without giving a rapid autocannon the same screen footprint.
 const mainShell=e.type==='cannonExplosion'&&e.weapon!=='BMPTAutocannon'&&(e.projectile?.weapon==='AbramsCannon'||e.radius>=150);
 const major=mainShell||e.type==='penetratorImpact'||e.type==='missileExplosion';
 const scale=Math.max(.45,p.scale??1),reach=scale*(major?174:heavy?98:38),c=r.ctx;
 if(p.x<-reach||p.x>r.width+reach||p.y<-reach||p.y>r.height+reach)return;
 const fade=(1-t)**(major?1.05:1.4),ink=lightInk(r,color,0);
 if(!ink)return;
 const cold=e.type==='penetratorImpact',red=e.projectile?.leopardCriticalShot;
 flashLight(r,color,p,heavy?146:76,fade,cold?'cold':'amber');
 const low=reduced(r),chips=major&&!low,n=low?4:heavy?14:7,seed=(e.projectile?.id??e.projectileId??e.x)*.71;
 c.save();
 for(let i=0;i<n;i++){
  const j=(i*7)%5,a=i*circle/n+seed+(major?(j-2)*.092:0);
  const length=reach*(.43+j*.14),d=length*(major?.20+1.9*t-1.05*t*t:.22+1.08*t-.32*t*t);
  const dx=Math.cos(a),dy=Math.sin(a)*.83-.27;
  const head={x:p.x+dx*d,y:p.y+dy*d+reach*t*t*.36};
  const trail=length*(major?.32:.22)*(1-t);
  const tail={x:head.x-dx*trail,y:head.y-dy*trail};
  if(chips&&!cold&&!red)sparkLight(r,color,tail,head,scale*1.35,fade*1.35,i);
  c.globalAlpha=fade*ink*.63;
  r.line(tail,head,cold?'#6ed5f2':red?'#fc5036':'#ff9424',Math.max(2,(heavy?6:4)*scale));
  c.globalAlpha=major?ink*(1-t)**.6:fade*ink;
  r.line(tail,head,i%3?(cold?'#b7faff':red?'#ffcbc1':'#ffe67f'):'#fffee8',Math.max(1,scale*(heavy?2.5:1.45)));
  if(chips){
   const gap=scale*(4+j*2)*(1+t),size=Math.max(1,Math.round(scale*(j%2+2.2)*(1-t*.65)));
   c.fillStyle=i%2?'#fffce6':cold?'#9cefff':red?'#ff8169':'#ffcc53';
   c.fillRect(Math.round(head.x+dx*gap),Math.round(head.y+dy*gap),size,size);
  }
 }
 c.restore();
}
