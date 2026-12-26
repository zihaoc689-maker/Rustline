import {groundVehicleClearance} from './ground-vehicle-collision.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const contains=(p,c,r)=>Math.abs(p.x-c.x)<c.w/2+r&&Math.abs(p.z-c.z)<c.d/2+r;
function expandedWalls(walls,{x,z,left=x,right=x}){
 return walls.map(c=>({id:c.id,x:c.x+(left-right)/2,z:c.z,w:c.w+left+right,d:c.d+2*z}));
}
const clampToField=(game,p,{x,z,left=x,right=x})=>({x:clamp(p.x,left,game.width-right),z:clamp(p.z,z,game.depth-z)});
const insideField=(game,p,{x,z,left=x,right=x})=>p.x>=left&&p.x<=game.width-right&&p.z>=z&&p.z<=game.depth-z;
function contactFraction(x,z,dx,dz,c,padding){
 let entry=0,exit=1;
 const left=c.x-c.w/2-padding,right=c.x+c.w/2+padding;
 if(Math.abs(dx)<1e-9){
  if(x<left||x>right)return Infinity;
 }else{
  const first=(left-x)/dx,last=(right-x)/dx;
  entry=Math.max(entry,Math.min(first,last));exit=Math.min(exit,Math.max(first,last));
  if(entry>exit)return Infinity;
 }
 const top=c.z-c.d/2-padding,bottom=c.z+c.d/2+padding;
 if(Math.abs(dz)<1e-9){
  if(z<top||z>bottom)return Infinity;
 }else{
  const first=(top-z)/dz,last=(bottom-z)/dz;
  entry=Math.max(entry,Math.min(first,last));exit=Math.min(exit,Math.max(first,last));
 }
 return entry<=exit?entry:Infinity;
}
export function segmentClear(a,b,walls,padding,realPadding=padding,escape=false){
 const left=Math.min(a.x,b.x)-padding,right=Math.max(a.x,b.x)+padding;
 const top=Math.min(a.z,b.z)-padding,bottom=Math.max(a.z,b.z)+padding;
 const dx=b.x-a.x,dz=b.z-a.z;
 for(const c of walls){
  if(c.x+c.w/2<left||c.x-c.w/2>right||c.z+c.d/2<top||c.z-c.d/2>bottom)continue;
  if(contactFraction(a.x,a.z,dx,dz,c,padding)>=1-1e-8)continue;
  // A unit touching a real wall may occupy its navigation safety margin.
  // It can leave that margin, but no segment may cross the actual collider.
  if(escape&&contains(a,c,padding+.001)&&!contains(a,c,realPadding)
    &&contactFraction(a.x,a.z,dx,dz,c,Math.max(0,realPadding-.01))>=1-1e-8)continue;
  return false;
 }
 return true;
}
function firstHit(a,dx,dz,walls,radius,terrainOnly){
 let first=1;
 const left=Math.min(a.x,a.x+dx)-radius,right=Math.max(a.x,a.x+dx)+radius;
 const top=Math.min(a.z,a.z+dz)-radius,bottom=Math.max(a.z,a.z+dz)+radius;
 const insideRadius=Math.max(0,radius-.01);
 for(const c of walls){
  if(terrainOnly&&!c.terrainSolid)continue;
  if(c.x+c.w/2<left||c.x-c.w/2>right||c.z+c.d/2<top||c.z-c.d/2>bottom)continue;
  if(contains(a,c,insideRadius))continue;
  const entry=contactFraction(a.x,a.z,dx,dz,c,radius);
  if(entry>first)continue;
  if(entry<1e-8){const fraction=Math.min(1,.001/Math.max(.001,Math.hypot(dx,dz)));if(!contains({x:a.x+dx*fraction,z:a.z+dz*fraction},c,radius))continue;}
  first=entry;
 }
 return first;
}

// A committed move stops at the first wall or map edge, without sliding.
// The preview and the move use exactly the same reachable endpoint.
export function straightTravelLimit(game,u,dx,dz){
 const r=u.radius;
 const walls=game.covers.filter(c=>game.blocksCoverFor(c,u.team));
 const fx=dx?((dx>0?game.width-r:r)-u.x)/dx:1;
 const fz=dz?((dz>0?game.depth-r:r)-u.z)/dz:1;
 const f=Math.max(0,Math.min(fx,fz,firstHit(u,dx,dz,walls,r,false)));
 return {x:u.x+dx*f,z:u.z+dz*f};
}

// Keep a short movement in a padded bin, preserving map order. Live references
// allow occupancy and health to change without rebuilding the index.
const indexes=new WeakMap(),CELL=384,PAD=96,empty=[];
export function coverIndex(game){
 const list=game.covers,saved=indexes.get(game);
 if(saved?.list===list&&saved.shape.length===list.length){
  let i=0;
  for(;i<list.length;i++){
   const r=list[i],p=saved.shape[i];
   if(p.object!==r||r.x!==p.x||r.z!==p.z||r.w!==p.w||r.d!==p.d)break;
  }
  if(i===list.length)return saved;
 }
 const cells=new Map(),shape=[];
 for(const c of list){
  const {x,z,w,d}=c;
  shape.push({object:c,x,z,w,d,left:x-w/2,right:x+w/2,top:z-d/2,bottom:z+d/2});
  for(let ix=Math.floor((x-w/2-PAD)/CELL);ix<=Math.floor((x+w/2+PAD)/CELL);ix++){
   for(let iz=Math.floor((z-d/2-PAD)/CELL);iz<=Math.floor((z+d/2+PAD)/CELL);iz++){
    const key=ix+iz*1024;
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(c);
   }
  }
 }
 const result={list,shape,cells};indexes.set(game,result);return result;
}
export function localWalls(index,game,u,dx,dz){
 if(!index||index.list!==game.covers||index.shape.length!==game.covers.length||
    (u.radius||18)+Math.max(Math.abs(dx),Math.abs(dz))>PAD||
    u.x<u.radius||u.z<u.radius||u.x>game.width-u.radius||u.z>game.depth-u.radius)return game.covers;
 return index.cells.get(Math.floor(u.x/CELL)+Math.floor(u.z/CELL)*1024)??empty;
}
/** Sweep the whole movement segment, then slide the remaining motion at contact. */
export function moveWithTerrain(game,u,dx,dz,footprint=groundVehicleClearance(u),nearby=game.covers){
 const radius=footprint?0:u.radius||18,margin=footprint??{x:radius,z:radius};
 const walls=footprint?expandedWalls(game.covers.filter(c=>game.blocksCoverFor(c,u.team)),footprint):nearby;
 const start=footprint&&(u.h??0)<=90?freeGoal(game,u,u,walls,radius,margin)??clampToField(game,u,margin):{x:u.x,z:u.z};
 const destination=clampToField(game,{x:start.x+dx,z:start.z+dz},margin);
 dx=destination.x-start.x;dz=destination.z-start.z;
 if(!walls.length||u.h>90)return destination;
 const hit=firstHit(start,dx,dz,walls,radius,!footprint),fraction=hit<1?Math.max(0,hit-.001/Math.max(.001,Math.hypot(dx,dz))):1;
 const point={x:start.x+dx*fraction,z:start.z+dz*fraction};if(fraction===1)return point;
 const rx=dx*(1-fraction),rz=dz*(1-fraction),tx=firstHit(point,rx,0,walls,radius,!footprint),tz=firstHit(point,0,rz,walls,radius,!footprint);
 const sx=rx*(tx<1?Math.max(0,tx-.001/Math.max(.001,Math.abs(rx))):1),sz=rz*(tz<1?Math.max(0,tz-.001/Math.max(.001,Math.abs(rz))):1);
 // Follow one contact tangent, not two sequential axes that could carry a
 // single long diagonal command all the way around a rectangular corner.
 if(Math.abs(sx)>Math.abs(sz))point.x+=sx;else point.z+=sz;return point;
}

/** Find the nearest depth lane where the entire body can enter the map. */
export function groundVehicleEntrance(game,vehicle){
 const footprint=groundVehicleClearance(vehicle);
 if(!footprint)return null;
 const x=vehicle.team?game.width-footprint.right:footprint.left;
 const preferred=clamp(vehicle.z,footprint.z,game.depth-footprint.z);
 const walls=expandedWalls(game.covers.filter(c=>c.terrainSolid&&game.blocksCoverFor(c,vehicle.team)),footprint);
 const canEnter=z=>{
  const outside={x:vehicle.x,z},inside={x,z};
  return !walls.some(c=>contains(inside,c,0))&&segmentClear(outside,inside,walls,0);
 };
 if(canEnter(preferred))return {x,z:preferred};
 const lanes=[footprint.z,game.depth-footprint.z];
 for(const wall of walls)lanes.push(wall.z-wall.d/2-3,wall.z+wall.d/2+3);
 const z=lanes.filter(z=>z>=footprint.z&&z<=game.depth-footprint.z&&canEnter(z))
  .sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred))[0];
 return Number.isFinite(z)?{x,z}:null;
}
function freeGoal(game,u,target,walls,padding,margin){
 const requested=clampToField(game,target,margin);
 if(!walls.some(c=>contains(requested,c,padding)))return requested;
 // Only a destination overlapping a wall needs the more expensive search.
 // Skip candidates farther than the closest accessible one before testing walls.
 let best=null,min=Infinity;
 function consider(x,z){
  if(x<(margin.left??margin.x)||z<margin.z||x>game.width-(margin.right??margin.x)||z>game.depth-margin.z)return;
  const d=Math.hypot(x-requested.x,z-requested.z);
  if(d>min+1e-7||Math.abs(d-min)<=1e-7&&Math.hypot(x-u.x,z-u.z)>=distance(best,u))return;
  for(const wall of walls)if(Math.abs(x-wall.x)<wall.w/2+padding&&Math.abs(z-wall.z)<wall.d/2+padding)return;
  min=d;best={x,z};
 }
 for(const c of walls){
  const l=c.x-c.w/2-padding-3,r=c.x+c.w/2+padding+3,t=c.z-c.d/2-padding-3,b=c.z+c.d/2+padding+3;
  consider(l,requested.z);consider(r,requested.z);consider(requested.x,t);consider(requested.x,b);
  consider(l,t);consider(l,b);consider(r,t);consider(r,b);
 }
 return best;
}
// A visibility search can test thousands of edges. Keep their rectangles
// uniform and reuse the geometry label, even on mixed maps. Evaluate
// occupancy on every query, including a seat vacated earlier this tick.
const routingMaps=new WeakMap();
function routingGeometry(game,team){
 let teams=routingMaps.get(game);
 if(!teams)routingMaps.set(game,teams=[]);
 let list=teams[team],count=0,changed=!list;
 const covers=game.covers;
 for(let i=0;i<covers.length;i++){
  const c=covers[i];
  if(!game.blocksCoverFor(c,team))continue;
  const r=list?.[count];
  if(!r||c.id!==r.id||c.x!==r.x||c.z!==r.z||c.w!==r.w||c.d!==r.d){
   if(!changed)list=list.slice(0,count);
   (list??=[]).push({id:c.id,x:c.x,z:c.z,w:c.w,d:c.d});changed=true;
  }
  count++;
 }
 if(changed||list.length!==count){
  if(!changed)list=list.slice(0,count);
  teams[team]=list??[];
 }
 return teams[team];
}
const geometryLabels=new WeakMap();
function graphFor(game,walls,padding,margin){
 let label=geometryLabels.get(walls);
 if(!label){
  label=walls.map(c=>`${c.id}:${c.x},${c.z},${c.w},${c.d}`).join('|');
  geometryLabels.set(walls,label);
 }
 const signature=[padding,margin.x,margin.z,game.width,game.depth,label].join('|');
 const cache=game._navigationGraphs??(game._navigationGraphs=new Map()),stats=game.navigationStats??(game.navigationStats={queries:0,builds:0,hits:0});
 // A restored game retains the order and shared routes, not the large
 // visibility graphs. Materialize their geometry on the first query.
 const saved=cache.get(signature);
 if(saved?.nodes){stats.hits++;return saved;}
 const nodes=[],seen=new Set();
 for(const c of walls)for(const x of [c.x-c.w/2-padding-3,c.x+c.w/2+padding+3])for(const z of [c.z-c.d/2-padding-3,c.z+c.d/2+padding+3]){
  const key=x+':'+z;if(seen.has(key)||!insideField(game,{x,z},margin)||walls.some(w=>contains({x,z},w,padding)))continue;
  nodes.push({x,z});seen.add(key);
 }
 const edges=nodes.map(()=>[]);let edgeCount=0;
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)if(segmentClear(nodes[i],nodes[j],walls,padding)){
  const length=distance(nodes[i],nodes[j]);edges[i].push([j,length]);edges[j].push([i,length]);edgeCount++;
 }
 const graph={nodes,edges,goalLinks:new Map(),unreachable:new WeakMap()};stats.builds++;stats.nodes=nodes.length;stats.edges=edgeCount;
 // Occupied cover can change collision geometry during a match. Bound the
 // cache while retaining common team/radius configurations and recent seats.
 if(saved?.approaches)graph.approaches=saved.approaches;
 if(!saved&&cache.size>=16)cache.delete(cache.keys().next().value);cache.set(signature,graph);return graph;
}

/** Exact rectangle navigation with visibility edges shared by matching bodies. */
export function routeGround(game,u,target){
 if(!target||!Number.isFinite(target.x)||!Number.isFinite(target.z))return [];
 // A route remains clear if the driver reverses or faces the other way at a bend.
 const footprint=groundVehicleClearance(u),radius=footprint?0:u.radius||18;
 const margin=footprint?{x:footprint.x,z:footprint.z}:{x:radius,z:radius};
 const obstacles=routingGeometry(game,u.team);
 const walls=footprint?expandedWalls(obstacles,margin):obstacles,padding=radius+8;
 const stats=game.navigationStats??(game.navigationStats={queries:0,builds:0,hits:0});stats.queries++;
 const goal=freeGoal(game,u,target,walls,padding,margin);if(!goal)return [];
 if(segmentClear(u,goal,walls,padding,radius,true))return [goal];
 const graph=graphFor(game,walls,padding,margin),{nodes,edges,goalLinks,unreachable}=graph,n=nodes.length;
 const goalKey=goal.x+':'+goal.z;
 // A distant column can reuse the same corridor. The graph is keyed by
 // actual blockers and radius. Always validate each body's own first leg.
 const share=u.monsterVariant&&u.monsterVariant!=='overlord'&&target===game.state?.signalTower&&
  !u.siegeRole&&!u.navSolo&&distance(u,target)>1040;
 let shared,key;
 if(share){
  shared=graph.approaches??=new Map();
  key=goalKey+':'+Math.floor(u.x/208)+':'+Math.floor(u.z/208);
  const path=shared.get(key);
  if(path&&segmentClear(u,path[0],walls,padding,radius,true)){
   stats.shared=(stats.shared??0)+1;
   return path.slice();
  }
 }
 // Reuse an impossible route only for an identical start, destination and
 // obstacle graph. Even one opened passage automatically changes the graph.
 const blocked=unreachable.get(u);
 if(blocked&&blocked.x===u.x&&blocked.z===u.z&&blocked.goal===goalKey){
  stats.blockedHits=(stats.blockedHits||0)+1;return [];
 }
 let toGoal=goalLinks.get(goalKey);
 if(!toGoal){
  toGoal=new Float64Array(n);
  for(let i=0;i<n;i++)toGoal[i]=segmentClear(nodes[i],goal,walls,padding)?distance(nodes[i],goal):Infinity;
  // Troops headed for a shared goal can reuse its visibility edges. A change
  // in blocking cover yields a different graph and its own goal links.
  if(goalLinks.size>=32)goalLinks.delete(goalLinks.keys().next().value);
  goalLinks.set(goalKey,toGoal);
 }
 // Scratch arrays are query-local to this synchronous search. Results
 // contain only immutable waypoints; later searches cannot overwrite them.
 const {costs,prev,closed}=graph.scratch??={costs:new Float64Array(n),prev:new Int32Array(n),closed:new Uint8Array(n)};
 costs.fill(Infinity);prev.fill(-2);closed.fill(0);
 for(let i=0;i<n;i++){
  if(segmentClear(u,nodes[i],walls,padding,radius,true)){costs[i]=distance(u,nodes[i]);prev[i]=-1;}
 }
 let best=-1,bestCost=Infinity;
 for(let step=0;step<n;step++){
  let current=-1;for(let i=0;i<n;i++)if(!closed[i]&&(current<0||costs[i]<costs[current]))current=i;
  if(current<0||!Number.isFinite(costs[current])||costs[current]>=bestCost)break;
  if(costs[current]+toGoal[current]<bestCost){best=current;bestCost=costs[current]+toGoal[current];}
  closed[current]=1;
  for(const [next,length]of edges[current])if(!closed[next]&&costs[current]+length<costs[next]){costs[next]=costs[current]+length;prev[next]=current;}
 }
 if(best<0){unreachable.set(u,{x:u.x,z:u.z,goal:goalKey});return [];}
 const path=[goal];for(let i=best;i>=0;i=prev[i]){path.unshift(nodes[i]);if(prev[i]===-1)break;}
 if(share){
  if(shared.size>=128)shared.delete(shared.keys().next().value);
  shared.set(key,path.slice());
 }
 return path;
}
