export const VEHICLE_MOTION=Object.freeze({
 tank:Object.freeze({accelerationSeconds:.9,brakingSeconds:.56,turnSeconds:.75,reverseSeconds:.40}),
 ifv:Object.freeze({accelerationSeconds:.56,brakingSeconds:.35,turnSeconds:.48,reverseSeconds:.26}),
 ztz100:Object.freeze({accelerationSeconds:.60,brakingSeconds:.37,turnSeconds:.48,reverseSeconds:.25}),
 zbl:Object.freeze({accelerationSeconds:.36,brakingSeconds:.22,turnSeconds:.30,reverseSeconds:.15}),
 truck:Object.freeze({accelerationSeconds:.68,brakingSeconds:.425,turnSeconds:.535,reverseSeconds:.30}),
});

const epsilon=1e-7;

export function stopVehicleMotion(vehicle){
 vehicle.driveVelocityX=0;
 vehicle.driveVelocityZ=0;
 vehicle.routeSpeed=0;
}

/** Accelerate towards a steering input in world space, including lateral turns and coasting. */
export function stepVehicleMotion(vehicle,dx,dz,dt,speed,profile,arrival=Infinity){
 if(vehicle.faults?.drive&&speed===0){stopVehicleMotion(vehicle);return {x:0,z:0,elapsed:0};}
 const px=vehicle.driveVelocityX??0,pz=vehicle.driveVelocityZ??0;
 if(dt<=0||speed<=0)return {x:0,z:0,elapsed:0};
 const input=Math.hypot(dx,dz),current=Math.hypot(px,pz);
 const brake=speed/profile.brakingSeconds;
 const desired=input>epsilon?Math.min(speed,Math.sqrt(2*brake*arrival)):0;
 const ux=input>epsilon?dx/input:0,uz=input>epsilon?dz/input:0;
 const vx=ux*desired,vz=uz*desired,change=Math.hypot(vx-px,vz-pz);
 if(change<=epsilon)return {x:vx*dt,z:vz*dt,elapsed:current>epsilon?dt:0};
 const alignment=current>epsilon?(px*ux+pz*uz)/current:1;
 // Increase the steering rate progressively when the input opposes current travel.
 const steerSeconds=profile.turnSeconds+Math.max(0,-alignment)*(profile.reverseSeconds-profile.turnSeconds);
 const rate=desired<=epsilon?brake:alignment<.985?speed/steerSeconds:
  desired<current?brake:speed/profile.accelerationSeconds*(vehicle.faults?.engine?.5:1);
 const ramp=Math.min(dt,change/rate),fraction=ramp*rate/change;
 let nextX=px+(vx-px)*fraction,nextZ=pz+(vz-pz)*fraction;
 let x=(px+nextX)*ramp/2+nextX*(dt-ramp),z=(pz+nextZ)*ramp/2+nextZ*(dt-ramp);
 if(input>epsilon&&ux*x+uz*z>=arrival){
  x=ux*arrival;z=uz*arrival;nextX=nextZ=0;
 }
 vehicle.driveVelocityX=Math.abs(nextX)>epsilon?nextX:0;
 vehicle.driveVelocityZ=Math.abs(nextZ)>epsilon?nextZ:0;
 return {x,z,elapsed:desired>epsilon||ramp===dt?dt:ramp};
}

/**
 * Follow a measured route with a speed limit and a full stop at its endpoint.
 * Store this frame's acceleration phases so support effects can use their actual timestamps.
 */
export function stepVehicleRoute(vehicle,dt,gap,speed,profile){
 let remaining=Math.max(0,gap),v=vehicle.routeSpeed??0,elapsed=0,travel=0;
 const phases=[];
 const acceleration=speed/profile.accelerationSeconds,brake=speed/profile.brakingSeconds;
 while(elapsed<dt-epsilon&&remaining>epsilon&&speed>epsilon){
  const stopping=v*v/(2*brake);
  let a,duration;
  if(v>speed+epsilon||remaining<=stopping+epsilon){
   a=-brake;
   duration=remaining<=stopping+epsilon?(v-Math.sqrt(Math.max(0,v*v-2*brake*remaining)))/brake:(v-speed)/brake;
  }else if(v<speed-epsilon){
   a=acceleration;
   const peak=Math.min(speed,Math.sqrt((2*acceleration*brake*remaining+brake*v*v)/(acceleration+brake)));
   duration=(peak-v)/acceleration;
  }else{
   a=0;
   duration=(remaining-stopping)/v;
  }
  const time=Math.min(dt-elapsed,Math.max(0,duration));
  if(time<=epsilon)break;
  phases.push({time,start:elapsed,distance:travel,v,a});
  const step=Math.min(remaining,(v+a*time/2)*time);
  v=Math.max(0,v+a*time);elapsed+=time;travel+=step;remaining-=step;
 }
 const arrived=remaining<=epsilon;
 if(arrived){v=0;travel=Math.max(0,gap);}
 vehicle.routeSpeed=v;
 const distanceAt=time=>{
  if(time>=elapsed)return travel;
  for(const phase of phases){
   const t=time-phase.start;
   if(t<phase.time)return phase.distance+(phase.v+phase.a*t/2)*Math.max(0,t);
  }
  return travel;
 };
 const timeAt=distance=>{
  if(distance<=0)return 0;
  if(distance>=travel)return elapsed;
  let low=0,high=elapsed;
  for(let i=0;i<37;i++){
   const middle=(low+high)/2;
   if(distanceAt(middle)<distance)low=middle;
   else high=middle;
  }
  return (low+high)/2;
 };
 const speedAt=time=>{
  if(time>=elapsed)return v;
  for(const phase of phases){
   const t=time-phase.start;
   if(t<phase.time)return phase.v+phase.a*Math.max(0,t);
  }
  return v;
 };
 return {travel,elapsed,arrived,distanceAt,timeAt,speedAt};
}
