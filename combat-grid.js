// An ordered, tick-local broad phase. Slots are original roster indices,
// preserving equal-distance target ties. Units can cross cells within the tick.
const CELL=512;
const key=(x,z)=>Math.floor(z/CELL)*1024+Math.floor(x/CELL);
export class ContactGrid {
 constructor(list){
  this.list=list;this.cells=new Map();this.slots=new Map();this.ids=[];this.near=[];
  for(let i=0;i<list.length;i++){
   const u=list[i],k=key(u.x,u.z);
   let row=this.cells.get(k);
   if(!row)this.cells.set(k,row=[]);
   row.push(i);this.slots.set(u,i);
  }
 }
 relocate(u,x,z){
  const prev=key(x,z),next=key(u.x,u.z);
  if(next===prev)return;
  const i=this.slots.get(u);
  if(i==null)return;
  const old=this.cells.get(prev);
  if(old){const at=old.indexOf(i);if(at>=0)old.splice(at,1);}
  let row=this.cells.get(next);
  if(!row)this.cells.set(next,row=[]);
  row.push(i);
 }
 query(u,radius){
  const {ids,near,cells,list}=this;
  if(!(radius>=0&&radius<=1500)||cells.size<3)return list;
  const left=Math.floor((u.x-radius)/CELL),right=Math.floor((u.x+radius)/CELL);
  const top=Math.floor((u.z-radius)/CELL),bottom=Math.floor((u.z+radius)/CELL);
  ids.length=0;
  for(let iz=top;iz<=bottom;iz++)for(let ix=left;ix<=right;ix++){
   const row=cells.get(iz*1024+ix);
   if(!row)continue;
   if(ids.length+row.length>list.length*.62)return list;
   for(const index of row)ids.push(index);
  }
  ids.sort((a,b)=>a-b);
  near.length=ids.length;
  for(let i=0;i<ids.length;i++)near[i]=list[ids[i]];
  return near;
 }
}
