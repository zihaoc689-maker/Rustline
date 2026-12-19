export const MISSILE_SMOKE_RULES=Object.freeze({STEP_SECONDS:.02,REFERENCE_HISTORY_SECONDS:.8,REFERENCE_SAMPLES:40,LIFE_SECONDS:1.6,MAX_PARTICLES:600,BASE_ALPHA_MIN:.168,BASE_ALPHA_MAX:.462,GROWTH_PER_SECOND:12});
export const RAFALE_MISSILE_SMOKE_RULES=Object.freeze({STEP_SECONDS:.045,LIFE_SECONDS:2.25,CONNECTED_SECONDS:1.4,NOZZLE_OFFSET:40});
export const WZ10_ROCKET_SMOKE_RULES=Object.freeze({STEP_SECONDS:.04/1.5,LIFE_SECONDS:2.4,CONNECTED_SECONDS:1.55,NOZZLE_OFFSET:18,
 PUFF_SIZE_MULTIPLIER:.60,OPACITY_MULTIPLIER:.58,GROWTH_PER_SECOND:MISSILE_SMOKE_RULES.GROWTH_PER_SECOND*.60});
export const WZ10_HEAVY_MISSILE_SMOKE_RULES=Object.freeze({STEP_SECONDS:.038,LIFE_SECONDS:3.3,CONNECTED_SECONDS:2.1,NOZZLE_OFFSET:81,
 PUFF_SIZE_MULTIPLIER:1,OPACITY_MULTIPLIER:1});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const noise=(id,i)=>{const n=Math.sin(id*.713+i*19.371)*43758.5453;return n-Math.floor(n);};

export function initializeMissileSmoke(game){game.missileSmoke=[];game.smokePool=[];game.missileSmokeTime=0;game.missileSmokeId=0;}

/** Fixed simulation births give particles a lifetime independent of their carrier. */
export function emitMissileSmoke(game,projectile,poseAt,launchAge,flightEndAge,dt,frameOffset=0,stepSeconds=MISSILE_SMOKE_RULES.STEP_SECONDS){
 if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(stepSeconds)||stepSeconds<=0||game.state?.paused)return 0;
 const a=MISSILE_SMOKE_RULES,heavy=projectile.weapon==='WZ10_HeavyMissile',wz10=projectile.weapon==='WZ10_Rocket';
 const kind=heavy?'wz10HeavyMissile':wz10?'wz10Rocket':projectile.kind??'missile';
 const style=heavy?WZ10_HEAVY_MISSILE_SMOKE_RULES:wz10?WZ10_ROCKET_SMOKE_RULES:kind==='rafaleMissile'?RAFALE_MISSILE_SMOKE_RULES:a;
 const {LIFE_SECONDS:duration,OPACITY_MULTIPLIER:alphaMultiplier=1,PUFF_SIZE_MULTIPLIER:sizeMultiplier=1}=style;
 const list=game.missileSmoke??(game.missileSmoke=[]),now=projectile.age??0,previous=now-dt,end=Math.min(now,flightEndAge),clock=game.missileSmokeTime??0;
 let next=projectile.nextSmokeSampleAge??launchAge,count=0;
 // Large simulation steps materialize only particles that can still be alive.
 next=Math.max(next,launchAge+Math.max(0,Math.ceil((end-launchAge-duration)/stepSeconds))*stepSeconds);
 for(;next<=end+1e-8;next+=stepSeconds){
  const pose=poseAt(projectile,Math.min(next,flightEndAge)),id=game.missileSmokeId=(game.missileSmokeId??0)+1,offset=clamp(next-previous,0,dt),baseAlpha=(a.BASE_ALPHA_MIN+(a.BASE_ALPHA_MAX-a.BASE_ALPHA_MIN)*noise(id,2))*alphaMultiplier;
  list.push(Object.assign(game.smokePool?.pop()??{},{id,kind,emitterId:kind+':'+projectile.id,sourceId:projectile.id,team:projectile.team,sampleAge:next,bornAt:clock+frameOffset+offset,x:pose.x,z:pose.z,h:pose.h,originX:pose.x,originZ:pose.z,originH:pose.h,age:0,life:duration,duration,baseAlpha,driftX:(noise(id,3)-.5)*16,driftZ:(noise(id,4)-.5)*9,rise:5+noise(id,5)*8,size:(10+noise(id,6)*3)*sizeMultiplier}));count++;
 }
 projectile.nextSmokeSampleAge=next;if(list.length>a.MAX_PARTICLES)list.splice(0,list.length-a.MAX_PARTICLES);return count;
}

export function updateMissileSmoke(game,dt){
 if(!Number.isFinite(dt)||dt<=0||game.state?.paused)return;
 const clock=game.missileSmokeTime=(game.missileSmokeTime??0)+dt,list=game.missileSmoke??(game.missileSmoke=[]);
 let alive=0;for(let i=0;i<list.length;i++){const p=list[i];p.age=Math.max(0,clock-p.bornAt);p.life=Math.max(0,p.duration-p.age);if(p.life<=0){if(game.smokePool?.length<MISSILE_SMOKE_RULES.MAX_PARTICLES)game.smokePool.push(p);continue;}list[alive++]=p;p.x=p.originX+p.driftX*p.age;p.z=p.originZ+p.driftZ*p.age;p.h=p.originH+p.rise*p.age;}list.length=alive;
}

export function missileSmokeAlpha(p){return p.life>0?p.baseAlpha*Math.pow(clamp(p.life/p.duration,0,1),1.25):0;}
