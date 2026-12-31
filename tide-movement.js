// The black tide fans out while moving. Steer before terrain resolution
// rather than pushing stationary allies or moving through solid cover.
export function spaceTideMovement(g,u,nx,nz){
 if(!(u.tideSpacingAt>g.time)){
  let x=0,z=0;
  for(const a of g.nearbyAllies(u,142)){
   if(a===u||a.ultimateId!==u.ultimateId||a.hp<=0||a.state==='wounded'||a.h>1)continue;
   const dx=(u.x-a.x)/112,dz=(u.z-a.z)/140;
   const d2=dx*dx+dz*dz;
   if(d2>=1)continue;
   if(d2<.0001){z+=u.id<a.id?1:-1;continue;}
   const r=Math.sqrt(d2),w=(1-r)/r;
   x+=dx*w;z+=dz*w;
   if(Math.abs(dz)<.14&&Math.abs(dx)<.6)z+=(u.id<a.id?1:-1)*.2;
  }
  u.tideSpaceX=x;u.tideSpaceZ=z;
  u.tideSpacingAt=g.time+(4+u.id%4)/60;
 }
 // Resolve in the travel frame. Keep a forward component through narrow gaps.
 const side=Math.max(-.86,Math.min(.86,(nx*u.tideSpaceZ-nz*u.tideSpaceX)*1.2));
 const forward=1+Math.max(-.39,Math.min(0,(nx*u.tideSpaceX+nz*u.tideSpaceZ)*.75));
 const length=Math.max(1,Math.sqrt(forward*forward+side*side));
 return {x:(nx*forward-nz*side)/length,z:(nz*forward+nx*side)/length};
}
