import {skyFrame,shadeAlpha} from './scene-weather.js';
// A wide feathered cast shadow and two short contact patches follow the hull.
export function drawGroundVehicleShadow(r,v,width,depth,style='tracked',footing){
 if(r.graphics?.shadows===false)return {layers:0,width,depth};
 const {dusk,soft}=skyFrame(r.game);
 width*=1+.14*dusk;depth*=1+.35*dusk;
 const facing=v.direction||(v.team?-1:1);
 const layers=[
  {x:-width*.047,z:depth*.28,w:width*1.1,d:depth*1.35,color:'#0a131526'},
  {x:-width*.036,z:depth*.19,w:width*1.035,d:depth*1.07,color:'#0b151744'},
  {x:-width*.02,z:depth*.08,w:width*.96,d:depth*.8,color:'#070f116e'},
 ];
 if(style==='tracked'){
  layers.push({x:0,z:-depth*.09,w:width*.85,d:depth*.22,color:'#080f11a6'},
   {x:0,z:depth*.30,w:width*.85,d:depth*.22,color:'#0a1012a0'});
 }else{
  for(const side of [-1,1])layers.push({x:side*width*.29,z:depth*.19,w:width*.23,d:depth*.45,color:'#080f11a0'});
 }
 const outline=[[-.5,-.18],[-.39,-.5],[.38,-.5],[.5,-.18],[.47,.28],[.32,.5],[-.39,.5],[-.5,.23]];
 const shadowZ=v.z-depth*.18;
 const center=footing?.x??0;
 // The sprite foot is a pixel offset from its registration point, not a change in map depth.
 const drop=footing?footing.y*r.project(v.x,v.z).scale:0;
 for(const layer of layers){
  const points=outline.map(([x,z])=>{
   const p=r.project(v.x+(center+layer.x+x*layer.w)*facing,shadowZ+layer.z+z*layer.d);
   return {x:p.x,y:p.y+drop};
  });
  r.poly(points,shadeAlpha(layer.color,soft));
 }
 return {layers:layers.length,width,depth};
}
