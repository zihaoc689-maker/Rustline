// One integer pixel plan supplies both the paint and the exact opaque spans
// used by bullet sweeps. The weapon still uses the game's articulated arms.
const cloth={
 US:['#5d5040','#a78f66','#dcc490','#f8dca3','#febd64','#56788d'],
 Russia:['#364330','#62774d','#91a475','#c1c79a','#89d0ac','#b43332'],
 Europe:['#3f4a5a','#718190','#96a9b6','#cbd4df','#75e7ff','#446db8'],
 Pacific:['#5e5e41','#af9f74','#dfce99','#fff3c9','#8cd4d3','#bd2820'],
 BrokenBanner:['#3b3338','#735246','#ac8163','#e5b88e','#ff8829','#bc4736'],
};
const cache=new Map();
function makeFrame(name,heavy,knee){
 const [shade,mid,base,light,glass,band]=cloth[name]??cloth.US;
 const ink='#13191e',rubber='#293036',steel='#747776';
 const rects=[],rows=Array.from({length:24},()=>new Set());
 function r(x,y,w,h,c){
  rects.push([x,y,w,h,c]);
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)rows[j+24].add(i);
 }
 // The rear boot and elbow lead alternating crawl beats. Draw the near
 // leg over the pack straps. The outline is part of the same contact mask.
 for(const [i,x,y,dy] of [[0,-39,-9,-knee],[1,-42,-7,knee]]){
  const cloth=i?mid:shade,trim=i?base:mid;
  r(x,y,10,6,ink);r(x,y-3,4,5,ink);r(x+1,y-2,2,5,rubber);
  r(x+1,y-1,1,3,steel);r(x+3,y+1,6,3,rubber);r(x+4,y+1,4,1,shade);
  r(x+7,y+dy,22,6,ink);r(x+8,y+dy+1,20,4,cloth);r(x+9,y+dy+4,17,1,shade);
  r(x+9,y+dy+1,5,1,trim);r(x+10,y+dy+2,2,2,shade);r(x+15,y+dy+1,1,4,shade);
  r(x+17,y+dy-2,7,6,ink);r(x+18,y+dy-1,5,4,shade);r(x+19,y+dy-1,4,2,trim);
  r(x+19,y+dy-1,2,1,light);r(x+21,y+dy+2,2,1,rubber);
 }
 r(-22,-12,23,11,ink);r(-20,-14,14,4,ink);r(-21,-10,17,7,mid);
 r(-17,-10,4,6,shade);r(-17,-5,8,3,shade);r(-10,-12,8,7,base);
 r(-13,-6,7,4,mid);r(-10,-9,2,2,shade);r(-14,-9,6,1,light);
 // Segmented carrier and the webbing under it.
 r(-24,-13,19,8,ink);r(-21,-15,13,3,ink);r(-23,-12,17,6,shade);
 r(-21,-13,13,1,mid);r(-20,-14,11,1,base);r(-19,-14,3,1,light);
 for(let i=0;i<3;i++){
  const x=-22+i*5;
  r(x,-11,4,4,mid);r(x,-11,4,1,base);r(x+1,-9,2,1,shade);
 }
 r(-26,-9,5,7,ink);r(-25,-8,3,4,shade);r(-25,-8,3,1,base);r(-24,-6,1,1,steel);
 r(-19,-5,2,3,ink);r(-15,-5,1,3,ink);r(-13,-5,2,3,steel);
 if(heavy){
  r(-23,-17,17,10,ink);r(-22,-16,15,7,rubber);r(-21,-16,11,1,steel);
  for(let i=0;i<3;i++){r(-21+4*i,-13,3,4,mid);r(-21+4*i,-13,2,1,base);}
 }
 // Set the chin just above the rifle. Leave the shoulder joint at its
 // normal pivot so a steep firing angle cannot detach the raised arm.
 r(-9,-14,13,7,ink);r(-8,-13,11,4,shade);r(-7,-12,8,2,mid);
 r(-6,-20,14,8,ink);r(-5,-22,12,4,ink);r(-3,-23,8,2,ink);
 r(-5,-20,12,5,mid);r(-4,-21,10,2,base);r(-2,-22,6,1,light);
 r(-5,-18,3,2,shade);r(4,-20,2,2,shade);r(1,-19,2,1,base);
 if(name==='BrokenBanner'){r(-1,-22,3,6,band);r(0,-21,1,2,light);}
 if(name==='Pacific'){r(-3,-21,3,2,shade);r(3,-19,3,1,base);}
 if(name==='Russia'){r(-4,-19,4,1,shade);r(2,-21,3,1,shade);}
 r(-2,-17,11,2,ink);r(-1,-17,8,1,base);r(3,-17,5,1,light);
 r(0,-15,8,6,ink);r(1,-14,6,2,glass);r(4,-14,2,1,'#fff9db');
 r(2,-12,5,2,heavy||name==='BrokenBanner'?rubber:'#c4845d');r(5,-11,2,1,heavy?steel:light);
 r(-5,-16,5,5,ink);r(-4,-15,3,3,shade);r(-3,-14,1,1,steel);
 r(-11,-10,9,9,ink);r(-10,-9,6,7,mid);r(-9,-8,4,1,base);r(-9,-7,4,2,band);
 r(-5,-5,14,5,ink);r(-4,-4,9,3,base);r(2,-3,4,2,shade);r(6,-4,2,3,rubber);
 const spans=rows.map(row=>{
  const a=[];for(const x of [...row].sort((l,r)=>l-r)){
   if(a.length&&a.at(-1)===x)a[a.length-1]++;else a.push(x,x+1);
  }return a;
 });
 return {rects,mask:{left:-42,right:9,top:-23,bottom:0,rows:spans.slice(1)}};
}
export function proneFrame(u){
 const k=u.moving?Math.round(Math.sin((u.gaitPhase??0)*Math.PI*2)):0;
 const heavy=u.supportRole==='heavy',key=u.faction+':'+Number(heavy)+':'+k;
 if(!cache.has(key))cache.set(key,makeFrame(u.faction,heavy,k));
 return cache.get(key);
}
export function paintProne(renderer,u,pose,weapon){
 const p=renderer.project(u.x,u.z,u.h||0),sx=p.scale*pose.scaleX,sy=p.scale*pose.scaleY,c=renderer.ctx;
 c.save();c.translate(Math.round(p.x),Math.round(p.y));c.scale(sx*pose.facing,sy);
 for(const [x,y,w,h,ink] of pose.prone.rects){c.fillStyle=ink;c.fillRect(x,y,w,h);}
 c.restore();renderer.arms(u,weapon,u.reloadTime>0?'reload':'idle');
 return {x:p.x-sx*(pose.facing===1?42:9),y:p.y-sy*23,w:sx*51,h:sy*23};
}
