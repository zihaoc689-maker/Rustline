// All outdoor and indoor effects sample simulation time. Freezing or seeking a
// match never starts a second, wall-clock animation for the same weather front.
export const SKY_FADE_SECONDS=18;
export function easeSky(t){
 t=Math.max(0,Math.min(1,t));
 return t*t*(3-2*t);
}
const frames=new WeakMap();
export function skyFrame(g){
 const s=g?.scene,to=g?.weather||'clear',from=s?.lastWeather??to,now=g?.time??0;
 const night=s?.darkness??(to==='night'?1:0),dusk=s?.sunset??(to==='dusk'?1:0);
 const start=s?.changedAt??-Infinity,span=s?.options?.variableWeather?SKY_FADE_SECONDS:6;
 const last=g&&frames.get(g);
 if(last&&last.now===now&&last.to===to&&last.from===from&&last.start===start&&
    last.night===night&&last.dusk===dusk&&last.span===span)return last;
 const t=from===to?1:Math.min(1,Math.max(0,(now-start)/span));
 const mix=easeSky(t),prev=1-mix;
 const rain=(from==='rain'?prev:0)+(to==='rain'?mix:0);
 const fog=(from==='fog'?prev:0)+(to==='fog'?mix:0);
 const sand=(from==='sand'?prev:0)+(to==='sand'?mix:0);
 const clouds=(from==='clouds'?prev:0)+(to==='clouds'?mix:0);
 // The first drops hit a dry floor. Pools outlast the heaviest rain.
 const wet=from===to?rain:to==='rain'?easeSky((t-.13)/.87):from==='rain'?1-easeSky((t-.18)/.82):0;
 const frame={now,start,span,from,to,mix,rain,fog,sand,clouds,wet,night,dusk,soft:clouds+fog};
 if(g)frames.set(g,frame);
 return frame;
}
// Interpolate extinction (inverse viewing distance). At the clear endpoint
// there is exactly zero extinction, including on maps wider than 9000 units.
export function skySight(frame,weather){
 const range=key=>weather[key]?.sight??Infinity;
 const {from,to,mix,night}=frame;
 const a=range(from),b=range(to);
 const sight=mix===1||a===b?b:mix===0?a:1/((1-mix)/a+mix/b);
 return night>0?Math.min(sight,weather.night.sight/night):sight;
}
export function shadeAlpha(color,soft){
 if(!soft)return color;
 const a=parseInt(color.slice(7),16);
 return color.slice(0,7)+Math.round(a+(48-a)*soft).toString(16).padStart(2,'0');
}
