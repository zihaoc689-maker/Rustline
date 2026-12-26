import {noise} from './scene-plan.js';

// Traversable shell holes and debris are deliberately independent of solid
// walls: a ruined warehouse must never retain a full-height hit box.
export function addShelter(g,o,kind){
 if(!g.front||o.bannerTruck||!Number.isFinite(o.x+o.z))return;
 const list=g.front.debris??=[];
 const wreck=kind==='wreck';
 const zone={kind,x:o.x,z:o.z,w:wreck?o.kind==='tank'?290:212:Math.max(50,o.w*.85),d:wreck?84:Math.max(34,o.d*.75),
  at:g.time+(wreck?.2:1.07),until:g.time+(wreck?26:45),seed:o.id};
 if(list.length===36)list.shift();
 list.push(zone);
}
export function lowShelter(g,u){
 if(!g.front||u.kind!=='human'||u.h>4||u.mounted||u.bannerTruck||u.state==='ride'||u.supportRole==='runner')return;
 for(const a of g.front.debris??[]){
  if(g.time>=a.at&&g.time<a.until&&Math.abs(u.x-a.x)<=a.w/2+25&&Math.abs(u.z-a.z)<=a.d/2+28)return a.kind;
 }
 for(const c of g.fieldFX?.craters??[]){
  if(c.r>=36&&g.time<c.born+Math.min(26,c.life)&&Math.abs(c.x-u.x)<c.r&&
   (c.x-u.x)**2+(c.z-u.z)**2<=c.r*c.r)return 'crater';
 }
}
export function coverProtection(g,u,kind){
 if(!g.front||!['bullet','blast'].includes(kind)||!u.prone&&!u.crouched||u.covering)return 1;
 const shelter=lowShelter(g,u);
 const bonus=shelter==='crater'?.16:shelter==='wreck'?.28:shelter==='rubble'?.24:0;
 return 1-bonus*(u.prone?1:.72)*(kind==='blast'?.62:1);
}
export function nearestShelter(g,u,radius){
 let best=radius,result;
 const check=a=>{
  const d=Math.hypot(a.x-u.x,a.z-u.z);
  if(d<best){result={x:a.x,z:a.z};best=d;}
 };
 for(const a of g.front?.debris??[])if(g.time>=a.at&&a.until>g.time+2)check(a);
 for(const c of g.fieldFX?.craters??[])if(c.r>=36&&g.time<c.born+Math.min(26,c.life)-2)check(c);
 return result;
}
export function roadside(g){
 if(!g.front||!g.scene||g.scene.theme.indoor)return [];
 const list=[],rock=g.map.key.includes('quarry');
 for(let i=0;i<Math.floor(g.width/420);i++){
  const seed=g.map.id*1003+i*71;
  const x=Math.floor(275+i*420+noise(seed,96)*130);
  const edge=noise(seed,4)<.5;
  const z=Math.floor((.18+.64*noise(seed,18))*g.depth);
  const y=i%3===2?z:edge?78:g.depth-75;
  if(x>g.width-210||g.covers.some(c=>Math.abs(x-c.x)<c.w/2+78&&Math.abs(y-c.z)<c.d/2+80))continue;
  const tree=noise(seed,3)>(rock?.80:.40);
  list.push({id:'verge-'+seed,kind:tree?'tree':'post',x,z:y,seed,side:edge?-1:1,h:tree?96+noise(seed,7)*49:152,
   hp:tree?105:68,lean:noise(seed,73)>.5?1:-1});
 }
 return list;
}
// Narrow props chip as a round crosses them, never stopping or bending the
// path. Destruction has no effect on acquisition, cover IDs or pathfinding.
export function grazeFixture(g,b,reach,breakProp){
 if(!g.front||reach<=0||Math.min(b.prevH??b.h,b.h)>206||Math.abs(b.dx)+Math.abs(b.dz)<.01)return;
 const list=g.scene?.shootable;
 if(!list?.length)return;
 // Called after advancing. Measure from the old position so a round that
 // stopped at a wall cannot damage an object immediately behind the wall.
 const x=b.prevX??b.x-b.dx*reach,z=b.prevZ??b.z-b.dz*reach,h=b.prevH??b.h,bound=reach+18;
 for(const a of list){
  if(a.broken||Math.abs(x-a.x)>bound||Math.abs(z-a.z)>bound||a.lastRound===b.id)continue;
  const along=(a.x-x)*b.dx+(a.z-z)*b.dz;
  if(along<0||along>reach||h+(b.h-h)*along/reach>a.h+12)continue;
  if(Math.abs((a.x-x)*b.dz-(a.z-z)*b.dx)>(a.kind==='tree'?16:10))continue;
  a.lastRound=b.id;
  a.hp=(a.hp??45)-Math.max(1,b.damage??0);
  if(a.hp<=0){a.lean=Math.sign(b.dx)||1;breakProp(g,a);}
 }
}
export function classifyFall(o){
 const kind=o.battlefieldKind??o.kind;
 return ['blastFurnace','machine','engineBlock','coolingBank'].includes(kind)?'plant':
  ['shelf','cargoStack','container','rollingStock'].includes(kind)?'stack':
  ['marketStall','marketBlock','ticketBooth'].includes(kind)?'light':'wall';
}
