// Sound and drawing use the same deterministic sections and fragment contacts.
import {noise} from './scene-plan.js';
const clamp01=x=>Math.max(0,Math.min(1,x));
export const FACADE_SECONDS=1.12;
const metal=new Set(['shelf','container','cargoStack','rollingStock','machine','engineBlock','blastFurnace','coolingBank']);

export const isMetal=o=>metal.has(o.battlefieldKind??o.kind);
export const sectionCount=o=>Math.max(4,Math.min(12,Math.ceil(o.w/67)));
export const SECTION_FALL=.47;
export function fallPhase(fall,x,age){
 const u=clamp01(x);
 const gap=Math.abs(u-fall.origin);
 const delay=fall.profile==='stack'?.04+.26*(fall.origin<.5?u:1-u):
  fall.profile==='light'?.02+.13*gap:
  fall.profile==='plant'?.11+.2*gap+.07*Math.sin(u*11):.055+.32*gap+.106*noise(fall.seed,Math.floor(u*11));
 const t=clamp01((age-delay)/(fall.profile==='light'?.31:SECTION_FALL));
 const drop=t*t;
 const settle=clamp01((age-delay-(fall.profile==='light'?.31:SECTION_FALL))/.16);
 return {delay,drop,opacity:1-settle*settle*(3-2*settle)};
}


const gravity=680;
export function contactTimes(h,v){
 const hit=(v+Math.sqrt(v*v+2*gravity*h))/gravity;
 const rebound=(gravity*hit-v)*.24;
 return {hit,rebound,end:2*rebound/gravity};
}

// A ballistic arc and a short, damped rebound, both evaluated from the game
// clock so pausing or skipping a frame does not move the landing point.
export function shardFlight(t,h,v,contacts=contactTimes(h,v)){
 const {hit,rebound,end}=contacts;
 const after=Math.max(0,t-hit);
 const height=t<hit?h+t*(v-gravity*t*.5):after*(rebound-gravity*after*.5);
 return {height:Math.max(0,height),travel:Math.min(t,hit)+.42*Math.min(end,after),
  opacity:1-clamp01((after-end-.19)/.52)};
}

const layouts=new WeakMap();
export function fragmentsFor(f){
 let pieces=layouts.get(f);
 if(pieces)return pieces;
 const o=f.building,steel=isMetal(o);
 const count=Math.min(90,Math.ceil(24+o.w*.098));
 pieces=Array.from({length:count},(_,i)=>{
  const k=f.seed*101+i,u=noise(k,9),v=noise(k,11),side=u>f.origin?1:-1;
  const start=fallPhase(f,u,0).delay+.48*noise(k,1);
  const h=o.h*(.22+.81*noise(k,17)),speed=(80+noise(k,6)*155)*(f.profile==='plant'?1.32:f.profile==='light'?.72:1);
  const contacts=contactTimes(h,speed);
  return {k,u,v,h,speed,start,contacts,size:5+noise(k,4)**2*15,
   dx:side*(39+noise(k,2)*168),dz:(v-.28)*194+30,
   material:steel&&i%3?'tin':i%3===1?'brick':'stone'};
 });
 layouts.set(f,pieces);
 return pieces;
}
