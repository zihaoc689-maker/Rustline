import {SupportRadio} from './radio.js';
import {ultimateSound,ultimateSample} from './ultimate-audio.js';
import {NuclearWarning} from './nuclear-warning.js';
const FLAME_SAMPLE='heavy_flame',FLAME_SOUND_SECONDS=.16;
// Each firearm has a distinct, documented legacy report; each shot owns a voice.
export const WEAPON_AUDIO=Object.freeze({
 AK:{sample:'AK',gain:.42},Abakan:{sample:'Abakan',gain:.4116},VAL:{sample:'VAL',gain:.3024},
 M7:{sample:'M7',gain:.4536},M240:{sample:'M240',gain:.4704},Uboyneg:{sample:'Uboyneg',gain:.4704},
 DoubleBarrel:{sample:'DoubleBarrel',gain:.4704},Toz:{sample:'Toz',gain:.4452},
 Varlet:{sample:'Varlet',gain:.3696},RiotSMG:{sample:'RiotSMG',gain:.3864},
 USAS12:{sample:'USAS12',gain:.4536},PK:{sample:'PK',gain:.4788},Gatling:{sample:'Gatling',gain:.3864},BradleyCannon:{sample:'BradleyCannon',gain:4.8608625},BradleyHMG:{sample:'BradleyHMG',file:'./assets/weapon-audio/remote.mp3',gain:.994914375,normalizationGain:1.55},
 AbramsCannon:{sample:'AbramsCannon',gain:3.8025},AbramsCoax:{sample:'AbramsCoax',file:'./assets/weapon-audio/coax.mp3',gain:1.816875},AbramsRemote:{sample:'AbramsRemote',file:'./assets/weapon-audio/remote.mp3',gain:.62475,normalizationGain:1.65},
 ZBLCanister:{sample:'BradleyCannon',gain:2.9,duration:.27},
 BMPTAutocannon:{sample:'BradleyCannon',gain:1.3,duration:.19},
 HeavyFlamethrower:{sample:FLAME_SAMPLE,gain:1.05,duration:FLAME_SOUND_SECONDS},
 HeavyRPG:{sample:'A10_Rocket',gain:1.12,duration:.31},
 A10_GAU8:{sample:'A10_GAU8',gain:2.1375},A10_Rocket:{sample:'A10_Rocket',gain:3.6},
 Su25_Rocket:{sample:'Su25_Rocket',gain:1.35},
});
export const TRACKS_AUDIO=Object.freeze({
 Bradley:Object.freeze({sample:'tracks_Bradley',gain:.36}),Abrams:Object.freeze({sample:'tracks_Abrams',gain:.46}),
 A10:Object.freeze({sample:'A10_Engine',gain:2.08}),
 WZ10:Object.freeze({sample:'WZ10_Rotor',gain:4.641,audibleRange:2600,fadeIn:1.2,fadeOut:1.4,tailSeconds:.18}),
});
const AIRCRAFT_FADE_IN=.8,AIRCRAFT_FADE_OUT=1,AIRCRAFT_TAIL_SECONDS=.12;
export const JET_FLYBY_AUDIO=Object.freeze({sample:'jetFlyby',duration:1.30,gain:2.52,audibleRange:2350,peakAt:.32});
const smoothstep=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
function aircraftEnvelope(support,plane,{fadeIn=AIRCRAFT_FADE_IN,fadeOut=AIRCRAFT_FADE_OUT}){
 const {age}=support,{entryAt,exitAt}=plane;
 if(!Number.isFinite(age)||!Number.isFinite(entryAt)||!Number.isFinite(exitAt)||exitAt<=entryAt)return 1;
 const halfFlight=(exitAt-entryAt)/2;
 return smoothstep((age-entryAt)/Math.min(fadeIn,halfFlight))*smoothstep((exitAt-age)/Math.min(fadeOut,halfFlight));
}
export const RELOAD_GAIN=.425;
const reloadTimeline=(start,end,entries)=>entries.map(([frame,cue])=>Object.freeze({sample:'legacy_reload_'+cue,cue,frame,phase:(frame-start)/(end-start+1)}));
const ak=reloadTimeline(64,109,[[69,'ak_out'],[86,'ak_put'],[98,'ak_slide']]),akCover=reloadTimeline(353,406,[[362,'ak_out'],[379,'ak_put'],[391,'ak_slide']]);
const val=reloadTimeline(64,109,[[69,'val_out'],[86,'val_put'],[98,'val_slide']]),valCover=reloadTimeline(353,406,[[362,'val_out'],[379,'val_put'],[391,'val_slide']]);
const smg=reloadTimeline(64,101,[[69,'open'],[83,'input'],[88,'click'],[95,'ak_slide']]),smgCover=reloadTimeline(353,390,[[357,'open'],[373,'input'],[377,'click'],[383,'ak_slide']]);
const shotgun=reloadTimeline(66,135,[[72,'toz_reload1'],[94,'toz_reload2'],[114,'toz_reload2'],[128,'toz_reload3']]),shotgunCover=reloadTimeline(353,420,[[354,'toz_reload1'],[375,'toz_reload2'],[400,'toz_reload2'],[413,'toz_reload3']]);
const belt=reloadTimeline(698,806,[[718,'open'],[750,'input'],[757,'w1300_open'],[764,'shell'],[779,'w1300_close'],[788,'empty']]);
const heavyChange=reloadTimeline(0,24,[[4,'open'],[14,'input'],[20,'click']]);
export const RELOAD_AUDIO=Object.freeze({
 AK:{sequence:ak,coverSequence:akCover},Abakan:{sequence:ak,coverSequence:akCover},USAS12:{sequence:ak,coverSequence:akCover},
 VAL:{sequence:val,coverSequence:valCover},M7:{sequence:val,coverSequence:valCover},Varlet:{sequence:smg,coverSequence:smgCover},RiotSMG:{sequence:smg,coverSequence:smgCover},
 DoubleBarrel:{sequence:shotgun,coverSequence:shotgunCover},Toz:{sequence:shotgun,coverSequence:shotgunCover},
 Uboyneg:{perRound:true,sequence:reloadTimeline(66,143,[[84,'w1300'],[106,'w1300'],[129,'w1300']])},
 M240:{sequence:belt},PK:{sequence:belt},Gatling:{sequence:belt},
 HeavyFlamethrower:{sequence:heavyChange},HeavyRPG:{sequence:heavyChange},
});
/** Follow original reload1/reload2-loop/reload3 frame counts for missing rounds. */
export function reloadSequence(event){
 const profile=RELOAD_AUDIO[event.weapon];if(!profile)return [];
 if(!profile.perRound)return event.covering&&profile.coverSequence||profile.sequence;
 const missing=Math.max(1,Math.min(120,Math.ceil((event.capacity??6)-(event.ammo??0))));
 const stages=event.covering?[[26,14],[20,8],[27,8]]:[[31,18],[23,9],[24,9]],parts=missing===1?[stages[2]]:[stages[0],...Array.from({length:missing-2},()=>stages[1]),stages[2]];
 const frames=parts.reduce((total,[length])=>total+length,0);let offset=0;
 return parts.map(([length,cueFrame])=>{const phase=(offset+cueFrame)/frames;offset+=length;return {sample:'legacy_reload_w1300',cue:'w1300',phase};});
}
// Death, healing and Hanza self-revival intentionally have no audio cue.
export const BANNER_BLAST_AUDIO=Object.freeze({
 runnerBlast:Object.freeze({sample:'bannerRunnerBlast',gain:2.38,audibleRange:2350}),
 truckBlast:Object.freeze({sample:'bannerTruckBlast',gain:5.65,audibleRange:3300}),
});
const blastStagger=[0,.011,.027,.004,.019,.053,.034,.008];
const EFFECT_AUDIO=Object.freeze({explosion:'explosion',melee:'melee',grenade:'grenade',vehicle:'vehicle',down:'hit'});
export const MATCH_CUES=Object.freeze(['menu','victory','defeat','ceasefire']);
// Keep the player's allegiance through spectating, death and camera changes.
export function resultCue(winner,playerTeam){
 const side=winner==='LEFT'?0:winner==='RIGHT'?1:winner;
 if(![0,1].includes(side)||![0,1,'0','1'].includes(playerTeam))return 'ceasefire';
 return side===Number(playerTeam)?'victory':'defeat';
}
const SU25_ROCKET_IMPACT='Su25_RocketImpact';
export const MELEE_GAIN=.6;
const AIR_CUES=Object.freeze({
 typhoonClusterSeparation:{duration:.205,gain:1.95,audibleRange:2950},
 typhoonBombletBlast:{duration:.33,gain:7.425,audibleRange:2750,blastTone:'light'},
 rafaleMissileLaunch:{duration:.22,gain:1.56,audibleRange:3900},
});
export const RICOCHET_AUDIO=Object.freeze({duration:.23,gain:1.55,audibleRange:2250});
export const ZTZ100_INTERCEPT_AUDIO=Object.freeze({sample:'ztz100Intercept',duration:.52,gain:3.35,audibleRange:3250});
export const FORCEFIELD_BREAK_AUDIO=Object.freeze({duration:.36,gain:1.15,audibleRange:1900});
export const ABRAMS_PENETRATOR_FIRE_AUDIO=Object.freeze({sample:'abramsPenetratorFire',duration:.64,gain:3.65,audibleRange:1900});
export const ABRAMS_PENETRATOR_IMPACT_AUDIO=Object.freeze({sample:'penetratorImpact',duration:.28,gain:1.85,audibleRange:2250});
export const LEOPARD_CRITICAL_IMPACT_AUDIO=Object.freeze({sample:'leopardCriticalImpact',duration:.38,gain:2.625,audibleRange:2400});

function buildFlameCue(context){
 const {sampleRate}=context,buffer=context.createBuffer(1,Math.ceil(sampleRate*FLAME_SOUND_SECONDS),sampleRate);
 const samples=buffer.getChannelData(0),tau=2*Math.PI;
 const [lowStep,bodyStep]=[285,1900].map(hz=>1-Math.exp(-tau*hz/sampleRate));
 let seed=673195,low=0,body=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  low+=lowStep*(noise-low);body+=bodyStep*(noise-body);
  const gust=(low*3.8+(body-low)*1.5+(noise-body)*.25)*(.82+.18*Math.sin(tau*(31*t+3*t*t)));
  const envelope=smoothstep(t/.017)*smoothstep((FLAME_SOUND_SECONDS-t)/.055);
  samples[i]=Math.tanh(gust)*envelope*.72;
 }
 return buffer;
}

function buildAirCue(context,name){
 const {duration}=AIR_CUES[name],{sampleRate}=context;
 const buffer=context.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate),samples=buffer.getChannelData(0);
 const separation=name==='typhoonClusterSeparation',impact=name==='typhoonBombletBlast',tau=2*Math.PI;
 const [bassFilter,bodyFilter,edgeFilter]=[290,1800,5600].map(hz=>1-Math.exp(-tau*hz/sampleRate));
 const envelope=(t,attack,decay)=>t>0?(1-Math.exp(-t/attack))*Math.exp(-t/decay):0;
 let seed=separation?9199:impact?743911:564613,bass=0,body=0,edge=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  bass+=bassFilter*(noise-bass);body+=bodyFilter*(noise-body);edge+=edgeFilter*(noise-edge);
  const mid=body-bass,high=edge-body;
  let signal;
  if(separation){
   // A metallic snap opens the canister before the payload rattles free.
   const snap=envelope(t,.0007,.019),fragments=envelope(t-.012,.003,.044);
   const catches=envelope(t-.027,.0006,.008)+.58*envelope(t-.052,.001,.012);
   const ring=Math.sin(tau*(1140*t-2850*t*t))*.38+Math.sin(tau*227*t)*.24;
   signal=(high*1.6+mid*1.05+ring)*snap+(high*.93+mid*.52)*fragments+(mid+high*.8)*catches;
  }else if(impact){
   // A brief pressure crack over falling low frequencies reads as a ground hit.
   const crack=envelope(t,.0009,.021),thump=envelope(t,.002,.066),smoke=envelope(t-.018,.01,.077);
   const pressure=Math.sin(tau*(72*t+3.2*(1-Math.exp(-t/.035))));
   const soil=Math.sin(tau*157*t)*.25;
   signal=(mid*1.45+high*.42)*crack+(bass*1.12+pressure*.74+soil)*thump+(bass*.86+mid*.22)*smoke;
  }else{
   const ignition=envelope(t,.002,.023),exhaust=envelope(t-.008,.012,.054);
   const motor=Math.sin(tau*(105*t+520*t*t))*.22+Math.sin(tau*(243*t+820*t*t))*.09;
   signal=(mid*1.2+bass*.62+high*.43)*ignition+(mid*1.25+bass*.68+high*.43+motor)*exhaust;
  }
  samples[i]=Math.tanh(signal)*Math.min(1,(duration-t)/.025);
 }
 return buffer;
}

function buildJetFlybyCue(context){
 const {duration,peakAt}=JET_FLYBY_AUDIO,{sampleRate}=context,tau=2*Math.PI;
 const buffer=context.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate),samples=buffer.getChannelData(0);
 const [bassStep,bodyStep,edgeStep]=[220,1250,5300].map(hz=>1-Math.exp(-tau*hz/sampleRate));
 let seed=273926,bass=0,body=0,edge=0,phase=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate,pass=t-peakAt;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  bass+=bassStep*(noise-bass);body+=bodyStep*(noise-body);edge+=edgeStep*(noise-edge);
  // Turbine overtones drop at the pass, while the turbulent wake falls away more slowly.
  phase+=tau*(340-102*Math.tanh(pass/.065))/sampleRate;
  const rush=Math.exp(-(pass*pass)/(pass<0?.027:.056));
  const after=Math.max(0,pass),wake=(1-Math.exp(-after/.06))*Math.exp(-after/.28);
  const overtones=.27*Math.sin(phase)+.14*Math.sin(3*phase+.24*Math.sin(tau*36*t));
  const wind=2.65*bass+2.55*(body-bass)+1.7*(edge-body)+overtones;
  const fade=smoothstep(t/.035)*smoothstep((duration-t)/.12);
  samples[i]=.88*fade*Math.tanh(wind*rush+(3.15*bass+.92*(body-bass))*wake);
 }
 return buffer;
}

function buildRicochetCue(context){
 const {duration}=RICOCHET_AUDIO,{sampleRate}=context,tau=2*Math.PI;
 const buffer=context.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate),samples=buffer.getChannelData(0);
 const edgeFilter=1-Math.exp(-tau*4200/sampleRate);
 let seed=839457,filtered=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  filtered+=edgeFilter*(noise-filtered);
  const contact=(noise-filtered)*.9*Math.exp(-t/.004);
  // Inharmonic resonances ring at different rates after the short contact transient.
  const metal=.36*Math.sin(tau*482*t)*Math.exp(-t/.037)
   +.32*Math.sin(tau*1149*t)*Math.exp(-t/.052)
   +.26*Math.sin(tau*1931*t)*Math.exp(-t/.052)
   +.16*Math.sin(tau*2817*t)*Math.exp(-t/.039)
   +.09*Math.sin(tau*4211*t)*Math.exp(-t/.023);
  const tail=Math.max(0,t-.006),ping=.14*Math.sin(tau*(2420*tail-3980*tail*tail))*Math.exp(-tail/.038);
  const attack=1-Math.exp(-t/.00045),fade=Math.min(1,(duration-t)/.022);
  samples[i]=.86*Math.tanh((contact+metal+ping)*attack)*fade;
 }
 return buffer;
}

function buildZtz100InterceptCue(context){
 const {duration}=ZTZ100_INTERCEPT_AUDIO,{sampleRate}=context,tau=2*Math.PI;
 const buffer=context.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate),samples=buffer.getChannelData(0);
 const lowStep=1-Math.exp(-tau*260/sampleRate),bodyStep=1-Math.exp(-tau*2100/sampleRate);
 let seed=426109,low=0,body=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  low+=lowStep*(noise-low);body+=bodyStep*(noise-body);
  const attack=1-Math.exp(-t/.00048);
  const crack=(2.25*(noise-body)+1.05*(body-low))*Math.exp(-t/.022);
  const pressure=(.9*Math.sin(tau*(114*t-82*t*t))+low*2.8)*Math.exp(-t/.12);
  const shatterAge=Math.max(0,t-.016);
  const shatter=(1-Math.exp(-shatterAge/.001))*Math.exp(-shatterAge/.063)*
   (.61*Math.sin(tau*1179*shatterAge)+.45*Math.sin(tau*1997*shatterAge)+(body-low)*.65);
  const fade=Math.min(1,(duration-t)/.032);
  samples[i]=.87*Math.tanh(attack*(crack+pressure+shatter))*fade;
 }
 return buffer;
}

function buildForcefieldBreakCue(context){
 const {duration}=FORCEFIELD_BREAK_AUDIO,{sampleRate}=context,tau=2*Math.PI;
 const buffer=context.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate),samples=buffer.getChannelData(0);
 const coefficient=1-Math.exp(-tau*2800/sampleRate),fragments=[[.012,2410],[.026,1820],[.047,3220],[.071,1330]];
 let seed=285671,filtered=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  filtered+=coefficient*(noise-filtered);
  const crack=(noise-filtered)*Math.exp(-t/.012);
  const drop=.42*Math.sin(tau*(540*t-930*t*t))*Math.exp(-t/.035);
  let chips=0;
  for(const [delay,hz] of fragments){
   const age=t-delay;
   if(age>0)chips+=.22*Math.sin(tau*(hz*age-900*age*age))*(1-Math.exp(-age/.001))*Math.exp(-age/.041);
  }
  const attack=1-Math.exp(-t/.0004),tail=Math.min(1,(duration-t)/.022);
  samples[i]=.8*Math.tanh((crack+drop+chips)*attack)*tail;
 }
 return buffer;
}

function buildPenetratorCue(context,report){
 const {duration}=report?ABRAMS_PENETRATOR_FIRE_AUDIO:ABRAMS_PENETRATOR_IMPACT_AUDIO,{sampleRate}=context,tau=2*Math.PI;
 const buffer=context.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate),samples=buffer.getChannelData(0);
 const coefficient=frequency=>1-Math.exp(-tau*frequency/sampleRate);
 const lowFilter=coefficient(190),midFilter=coefficient(2200);
 let seed=report?408179:681147,low=0,mid=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  low+=lowFilter*(noise-low);mid+=midFilter*(noise-mid);
  const edge=noise-mid,body=mid-low;
  let signal;
  if(report){
   // A sharp double crack over a compact, lower-pitched report.
   const snap=(edge*1.46+body)*Math.exp(-t/.010);
   const punch=(low*1.2+.62*Math.sin(tau*(115*t-83*t*t))+.29*Math.sin(tau*176*t))*Math.exp(-t/.084);
   const tail=Math.max(0,t-.027),shock=(1-Math.exp(-tail/.001))*Math.exp(-tail/.036);
   signal=snap+punch+(edge*.62+body*.47+.35*Math.sin(tau*418*tail))*shock+body*.25*Math.exp(-t/.125);
  }else{
   // A damped plate strike with a low knock and two brighter resonances.
   const contact=(edge*1.26+body*.91)*Math.exp(-t/.007);
   const plate=.69*Math.sin(tau*364*t)*Math.exp(-t/.043)
    +.57*Math.sin(tau*963*t)*Math.exp(-t/.067)
    +.36*Math.sin(tau*1877*t)*Math.exp(-t/.045)
    +.16*Math.sin(tau*3123*t)*Math.exp(-t/.031);
   const chips=Math.max(0,t-.014);
   signal=contact+plate+body*.33*Math.exp(-chips/.037)*(1-Math.exp(-chips/.0015));
  }
  samples[i]=.9*Math.tanh(signal*(1-Math.exp(-t/.0005)))*Math.min(1,(duration-t)/.024);
 }
 return buffer;
}

// Steel tear on damage and a short double latch on recovery. No combat RNG.
function moduleCue(context,restored){
 const rate=context.sampleRate,length=restored?.34:.49,tau=Math.PI*2;
 const out=context.createBuffer(1,Math.ceil(rate*length),rate),wave=out.getChannelData(0);
 let noiseState=1826353,low=0;
 for(let i=0;i<wave.length;i++){
  const time=i/rate;
  noiseState=Math.imul(1664525,noiseState)+1013904223|0;
  const noise=noiseState/2147483648;
  low+=.17*(noise-low);
  let v=0;
  for(let k=0;k<(restored?2:3);k++){
   const t=time-(restored?.114*k:[0,.044,.136][k]);if(t<0)continue;
   const hz=restored?606+276*k:278-74*k;
   const thud=Math.sin(tau*hz*t)+.45*Math.sin(tau*hz*2.84*t);
   const clank=(noise-low)*.45+low*2.4;
   const hit=thud*.55*Math.exp(-t/(restored?.036:.071))+clank*Math.exp(-t/(restored?.009:.024));
   v+=hit*(1-Math.exp(-t/.00045))*(restored?.84:.96-.23*k);
  }
  wave[i]=.96*Math.tanh(v)*Math.min(1,(length-time)/.02);
 }
 return out;
}

function buildLeopardCriticalImpactCue(context){
 const {duration}=LEOPARD_CRITICAL_IMPACT_AUDIO,{sampleRate}=context,tau=2*Math.PI;
 const buffer=context.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate),samples=buffer.getChannelData(0);
 const edgeFilter=1-Math.exp(-tau*3400/sampleRate);
 let seed=68273,filtered=0;
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const noise=(seed>>>0)/2147483648-1;
  filtered+=edgeFilter*(noise-filtered);
  const crack=(noise-filtered)*1.4*Math.exp(-t/.008);
  const punch=.62*Math.sin(tau*(166*t-106*t*t))*Math.exp(-t/.047);
  const ring=(.52*Math.sin(tau*716*t)+.29*Math.sin(tau*1517*t))*Math.exp(-t/.066);
  const age=Math.max(0,t-.034),spark=(1-Math.exp(-age/.003))*Math.exp(-age/.061);
  const shimmer=(.34*Math.sin(tau*(2400*age-3550*age*age))+.16*Math.sin(tau*3329*age))*spark;
  const attack=1-Math.exp(-t/.0005),fade=Math.min(1,(duration-t)/.025);
  samples[i]=.9*Math.tanh((crack+punch+ring+shimmer)*attack)*fade;
 }
 return buffer;
}

export const IMPACT_EXPLOSION_GAIN=3.5;
export const MISSILE_EXPLOSION_GAIN=28;
export const BRADLEY_MISSILE_EXPLOSION_GAIN=7;
export const SU25_ROCKET_EXPLOSION_GAIN=8.775;
export const NUCLEAR_EXPLOSION_GAIN=7;
export const INCENDIARY_EXPLOSION_GAIN=4;
export const THERMOBARIC_EXPLOSION_GAIN=9;
export const THERMOBARIC_WAVE_GAIN=5.2;
// Boost only arrival blasts; muzzle reports and other explosions keep their own mix.
const impactKinds=Object.freeze({nuke:NUCLEAR_EXPLOSION_GAIN,incendiary:INCENDIARY_EXPLOSION_GAIN,
 thermobaric:THERMOBARIC_EXPLOSION_GAIN,thermobaricWave:THERMOBARIC_WAVE_GAIN,'wz10-cover':3.2});
const EXPLOSION_TONES=Object.freeze({
 light:{cutoff:1520,body:190,boost:1.6},
 standard:{cutoff:1120,body:165,boost:2},
 heavy:{cutoff:880,body:145,boost:2.3},
 rumble:{cutoff:660,body:125,boost:2.5},
});
const blastTones=Object.freeze({a10:'light',typhoon:'light',missile:'heavy',rafaleMissile:'heavy',
 incendiary:'heavy',thermobaric:'heavy',thermobaricWave:'rumble',nuke:'rumble',hordeBoss:'rumble'});
function explosionTone(event){
 if(Object.hasOwn(blastTones,event.kind))return blastTones[event.kind];
 return event.weapon==='BMPTAutocannon'||event.weapon==='WZ10_Cannon'?'light':'standard';
}
const WZ10_REPORTS=Object.freeze({
 WZ10_Cannon:WEAPON_AUDIO.BMPTAutocannon,WZ10_Rocket:{sample:'A10_Rocket',gain:.85,rate:.91},
 WZ10_HeavyMissile:{sample:'A10_Rocket',gain:1.50,rate:.72},
});
function impactExplosionGain(event){
 if(event.type!=='explosion')return 1;
 if(event.weapon==='Su25_Rocket')return SU25_ROCKET_EXPLOSION_GAIN;
 if(event.kind==='missile')return event.weapon==='BradleyMissile'?BRADLEY_MISSILE_EXPLOSION_GAIN:MISSILE_EXPLOSION_GAIN;
 if(Object.hasOwn(impactKinds,event.kind))return impactKinds[event.kind];
 return event.weapon==='AbramsCannon'||event.weapon==='BradleyCannon'?IMPACT_EXPLOSION_GAIN:1;
}
export const DEFAULT_EFFECTS_VOLUME=1;
export const DEFAULT_VOICE_VOLUME=1;
const distantReportSpacing=.12;
const repeatedGunReports=new Set(['AK','Abakan','VAL','M7','M240','Uboyneg','DoubleBarrel','Toz','Varlet','RiotSMG','USAS12',
 'PK','Gatling','AbramsCoax','AbramsRemote','BradleyHMG','BMPTAutocannon','A10_GAU8']);
const volumeValue=value=>{const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):1;};
// Two short metallophone calls and a longer brass cadence for an ace.
// In-memory buffers keep the promotion sounds available offline.
export function buildBreachCue(context,name){
 const tones={
  siegeWarning:[[0,349,.14],[.17,523,.19],[.37,698,.26]],
  siegeWindup:[[0,698,.11],[.13,698,.11],[.26,932,.24],[.26,466,.27]],
  siegeInterrupted:[[0,784,.095],[.085,523,.16]],
  breachArmed:[[0,520,.12],[.16,834,.17],[.38,1050,.24]],
  breachAlarm:[[0,920,.11]],breachUrgent:[[0,1270,.081]],
  breachSafe:[[0,820,.12],[.12,590,.13],[.27,440,.35]],
  breachAdvance:[[0,330,.22],[.2,494,.28],[.47,659,.4],[.47,494,.41]]
 }[name];
 const rate=context.sampleRate??44100;
 const buffer=context.createBuffer(1,Math.ceil(rate*Math.max(...tones.map(([start,hz,t])=>start+t))),rate);
 const out=buffer.getChannelData(0);
 for(const [start,hz,duration] of tones){
  for(let i=0;i<Math.floor(duration*rate);i++){
   const t=i/rate,phase=2*Math.PI*hz*t;
   const env=Math.min(1,t/.006,(duration-t)/.032)*Math.exp(-3.2*t);
   out[Math.round(start*rate)+i]+=env*(.4*Math.sin(phase)+.09*Math.sin(phase*2));
  }
 }
 return buffer;
}

export function buildPromotionCue(context,level){
 const horn=level===3;
 const notes=horn?[[0,392,.15],[.13,523.25,.13],[.24,659.26,.14],[.36,783.99,.48],[.36,523.25,.47,.44]]:
  level===2?[[0,587.33,.21],[.09,739.99,.2],[.18,880,.29]]:[[0,523.25,.14],[.08,659.26,.21]];
 const rate=context.sampleRate??44100,duration=horn?.96:level===2?.53:.33;
 const buffer=context.createBuffer(1,Math.ceil(duration*rate),rate),out=buffer.getChannelData(0);
 for(const [delay,hz,length,gain=1] of notes){
  const offset=Math.round(delay*rate);
  for(let i=0;i<length*rate;i++){
   const t=i/rate,phase=2*Math.PI*hz*t+(horn?.045*Math.sin(t*33):0);
   const env=Math.min(1,t/(horn?.022:.004))*Math.min(1,(length-t)/.065);
   const tone=horn?Math.tanh(.94*Math.sin(phase)+.48*Math.sin(2*phase)+.22*Math.sin(3*phase)+.12*Math.sin(4*phase))*(.84+.16*Math.exp(-14*t)):
    Math.exp(-9*t)*(Math.sin(phase)+.34*Math.sin(phase*2.01)+.18*Math.sin(phase*3.96));
   out[offset+i]+=gain*env*tone*.52;
  }
 }
 for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]);
 return buffer;
}
function spatialMix(x,z,listener,range,floor,defaultZ=380){
 const lx=listener?.x??1300,lz=listener?.z??defaultZ,dx=(x??lx)-lx,dz=(z??lz)-lz;
 const zoom=listener?.spectating?(listener.zoom??1):1;
 return {attenuation:Math.max(listener?.spectating?0:floor,1-Math.hypot(dx,dz)*Math.sqrt(zoom)/range),
  pan:Math.max(-.8,Math.min(.8,dx*zoom/1000))};
}
function setAudioPosition(param,value,at,smoothing){
 if(smoothing&&param.setTargetAtTime)param.setTargetAtTime(value,at,smoothing);else param.value=value;
}
export class GameAudio{
 distantReportAt=new Map();
 constructor(){this.matchEpoch=0;this.matchCue=null;this._enabled=true;this._effectsVolume=DEFAULT_EFFECTS_VOLUME;this._voiceVolume=DEFAULT_VOICE_VOLUME;this.context=null;this.buffers=new Map();this.pending=new Map();this.active=0;this.playedShots=0;this.listener=null;this.spatialVoices=new Map();this.explosionBuses=new Map();this.reloadVoices=new Map();this.reloadEpoch=new Map();this.reloadActions=new Map();this.reloadGame=null;this.tracksVoices=new Map();this.tracksGame=null;this.tracksState=null;this.jetFlybys=new Map();this.voiceSpeed=1;this.radio=new SupportRadio({context:()=>this.context,output:()=>this.voiceOutput||this.output,enabled:()=>this.enabled});this.warning=new NuclearWarning({context:()=>this.context,output:()=>this.voiceOutput||this.output,enabled:()=>this.enabled&&this.voiceVolume>0,buffer:()=>this.radio.buffer('nuclearWarning'),priority:value=>this.radio.setPriorityBlocked(value)});}
 get enabled(){return this._enabled;}
 set enabled(value){this._enabled=!!value;if(this.output?.gain)this.output.gain.value=this.enabled ? .30 : 0;if(!this._enabled){this.stopMatchCue();this.warning?.silence();this.radio?.reset({forgetSeen:false});}}
 get effectsVolume(){return this._effectsVolume;}
 get voiceVolume(){return this._voiceVolume;}
 setEffectsVolume(value){this._effectsVolume=volumeValue(value);if(!this.effectsVolume)this.stopMatchCue();if(this.effectsOutput)this.effectsOutput.gain.value=this.effectsVolume;return this.effectsVolume;}
 setVoiceVolume(value){this._voiceVolume=volumeValue(value);if(this.voiceOutput)this.voiceOutput.gain.value=this.voiceVolume;if(!this.voiceVolume)this.warning?.silence();return this.voiceVolume;}
 async unlock(){try{
  if(!this.context){
   this.context=new(window.AudioContext||window.webkitAudioContext)();
   this.output=this.context.createGain();this.output.gain.value=this.enabled ? .30 : 0;
   // Category buses act on live voices; music has its own media-element volume.
   this.effectsOutput=this.context.createGain();this.effectsOutput.gain.value=this.effectsVolume;this.effectsOutput.connect(this.output);
   this.voiceOutput=this.context.createGain();this.voiceOutput.gain.value=this.voiceVolume;this.voiceOutput.connect(this.output);
   const limit=this.context.createDynamicsCompressor();limit.threshold.value=-15;limit.knee.value=10;limit.ratio.value=10;limit.attack.value=.002;limit.release.value=.12;
   // A bounded final soft limiter also catches the first milliseconds of a
   // mass volley, before the compressor's attack has reached full reduction.
   const safety=this.context.createWaveShaper(),curve=new Float32Array(4097);
   for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.96*Math.tanh(1.1*x)/Math.tanh(1.1);}
   safety.curve=curve;safety.oversample='2x';
   this.output.connect(limit);limit.connect(safety);safety.connect(this.context.destination);
   this.ready=Promise.all([...new Set([...MATCH_CUES,...Object.values(WEAPON_AUDIO).map(p=>p.sample),...Object.values(EFFECT_AUDIO),...Object.values(BANNER_BLAST_AUDIO).map(c=>c.sample),SU25_ROCKET_IMPACT,JET_FLYBY_AUDIO.sample,...Object.values(RELOAD_AUDIO).flatMap(p=>[...p.sequence,...p.coverSequence||[]].map(c=>c.sample)),...Object.values(TRACKS_AUDIO).map(p=>p.sample)])].map(name=>this.buffer(name)));
   this.radioReady=this.radio.preload(true);
  }
  this.resuming=this.context.resume();
  await this.resuming;
 }catch{this.enabled=false;}}
 async buffer(name){
  if(this.buffers.has(name))return this.buffers.get(name);
  if(/^(?:breach(Alarm|Armed|Urgent|Safe|Advance)|siege(Warning|Windup|Interrupted))$/.test(name)){
   const cue=buildBreachCue(this.context,name);this.buffers.set(name,cue);return cue;
  }
  if(/^promotion[123]$/.test(name)){
   const cue=buildPromotionCue(this.context,Number(name.at(-1)));this.buffers.set(name,cue);return cue;
  }
  if(name===FLAME_SAMPLE){
   const generated=buildFlameCue(this.context);this.buffers.set(name,generated);return generated;
  }
  if(name===JET_FLYBY_AUDIO.sample){
   const generated=buildJetFlybyCue(this.context);this.buffers.set(name,generated);return generated;
  }
  if(name==='moduleHit'||name==='moduleRestored'){
   const cue=moduleCue(this.context,name==='moduleRestored');this.buffers.set(name,cue);return cue;
  }
  if(name==='armorRicochet'){
   const generated=buildRicochetCue(this.context);this.buffers.set(name,generated);return generated;
  }
  if(name===ZTZ100_INTERCEPT_AUDIO.sample){
   const generated=buildZtz100InterceptCue(this.context);this.buffers.set(name,generated);return generated;
  }
  if(name==='forcefieldBreak'){
   const generated=buildForcefieldBreakCue(this.context);this.buffers.set(name,generated);return generated;
  }
  if(name===ABRAMS_PENETRATOR_FIRE_AUDIO.sample||name===ABRAMS_PENETRATOR_IMPACT_AUDIO.sample){
   const generated=buildPenetratorCue(this.context,name===ABRAMS_PENETRATOR_FIRE_AUDIO.sample);this.buffers.set(name,generated);return generated;
  }
  if(name===LEOPARD_CRITICAL_IMPACT_AUDIO.sample){
   const generated=buildLeopardCriticalImpactCue(this.context);this.buffers.set(name,generated);return generated;
  }
  if(Object.hasOwn(AIR_CUES,name)){
   const generated=buildAirCue(this.context,name);this.buffers.set(name,generated);return generated;
  }
  if(!this.pending.has(name)){
   const file=ultimateSample(name)||WEAPON_AUDIO[name]?.file||'./assets/audio/'+name+'.wav';
   const request=fetch(file).then(r=>r.ok?r.arrayBuffer():null)
    .then(bytes=>bytes?this.context.decodeAudioData(bytes):null)
    .then(buffer=>{if(buffer)this.buffers.set(name,buffer);this.pending.delete(name);return buffer;})
    .catch(()=>{this.pending.delete(name);return null;});
   this.pending.set(name,request);
  }
  return this.pending.get(name);
 }
 /** Use the rendered camera for spectating and the controlled unit for play. */
 updateListener(position,{spectating=false}={}){
  const previous=this.listener;
  const zoom=spectating&&Number.isFinite(position?.zoom)?Math.min(2.15,Math.max(.1,position.zoom)):1;
  const x=position?.x??1300,z=position?.z??380;
  if(previous?.x===x&&previous.z===z&&previous.zoom===zoom&&previous.spectating===spectating)return;
  this.listener={x,z,zoom,spectating};
  if(spectating||previous?.spectating)for(const entry of this.spatialVoices.values())this.positionEffect(entry,this.listener,.035);
 }
 positionEffect(entry,listener,smoothing=0){
  const mix=spatialMix(entry.x,entry.z,listener,entry.audibleRange,.055),at=this.context.currentTime||0;
  const volume=mix.attenuation*entry.baseGain;
  if(volume!==entry.volume){entry.volume=volume;setAudioPosition(entry.gain.gain,volume,at,smoothing);}
  if(mix.pan!==entry.panValue){entry.panValue=mix.pan;setAudioPosition(entry.pan.pan,mix.pan,at,smoothing);}
 }
 explosionOutput(tone){
  const output=this.effectsOutput||this.output;
  if(!tone||!this.context.createBiquadFilter)return output;
  if(!this.explosionBuses.has(tone)){
   // Share the filters across simultaneous blasts while keeping each voice's
   // spatial gain and panner independent. A small body boost leaves the sub-bass intact.
   const {cutoff,body,boost}=EXPLOSION_TONES[tone];
   const lowpass=this.context.createBiquadFilter(),lowMid=this.context.createBiquadFilter();
   lowpass.type='lowpass';lowpass.frequency.value=cutoff;lowpass.Q.value=-3;
   lowMid.type='peaking';lowMid.frequency.value=body;lowMid.Q.value=.76;lowMid.gain.value=boost;
   lowpass.connect(lowMid);lowMid.connect(output);
   this.explosionBuses.set(tone,lowpass);
  }
  return this.explosionBuses.get(tone);
 }
 stopMatchCue(){
  // A result may still be decoding when the next match starts.
  this.matchEpoch++;
  const old=this.matchCue;
  this.matchCue=null;
  if(!old)return;
  const now=this.context.currentTime||0,level=old.gain.gain;
  level.cancelScheduledValues?.(now);
  level.setValueAtTime?.(level.value,now);
  level.linearRampToValueAtTime?.(0,now+.04);
  try{old.source.stop?.(now+.045);}catch{}
  this.onMatchCue?.(null,0);
 }
 async play(name,x,z,listener,shot=false,options={}){
  const match=options.matchEpoch!=null;
  if(match&&this.enabled&&this.resuming&&this.context?.state==='suspended'){
   try{await this.resuming;}catch{return false;}
  }
  if(!this.enabled||!this.context||this.context.state!=='running')return false;
  if(match&&(options.matchEpoch!==this.matchEpoch||!this.effectsVolume))return false;
  if(this.massBattle&&(options.backgroundReport||shot&&repeatedGunReports.has(name))){
   const at=listener??this.listener;
   if(at&&Math.hypot(at.x-x,at.z-z)>540){
    const kind=shot?(name==='BMPTAutocannon'||name==='A10_GAU8'?'cannon':'small'):name;
    const key='rear:'+kind+(x<at.x?':L':':R'),now=this.context.currentTime||0;
    if(now<(this.distantReportAt.get(key)??-Infinity)+(this.active>42?.092:.064))return false;
    this.distantReportAt.set(key,now);
   }
  }
  if(this.active>=70&&(shot||options.backgroundReport)&&Number.isFinite(x)){
   const at=listener??this.listener;
   if(at&&Math.hypot(at.x-x,at.z-z)>450){
    const key='crowd:'+name+(x<at.x?':L':':R'),now=this.context.currentTime||0;
    if(now<(this.distantReportAt.get(key)??-Infinity)+.055)return false;
    this.distantReportAt.set(key,now);
   }
  }
  if(options.backgroundReport){
   const position=listener??this.listener;
   if(position&&Number.isFinite(x)&&Number.isFinite(z)){
    const {attenuation}=spatialMix(x,z,position,options.audibleRange??1900,0);
    if(attenuation<.085){
     // Keep a distant burst audible on either side without starting every tail.
     const key=name+(x<position.x?':left':':right'),now=this.context.currentTime||0;
     if(now<(this.distantReportAt.get(key)??-Infinity)+distantReportSpacing)return false;
     this.distantReportAt.set(key,now);
    }
   }
  }
  const profile=shot?WEAPON_AUDIO[name]:null;
  const buffer=await this.buffer(profile?.sample||name);
  if(!buffer||!this.enabled||this.context.state!=='running')return false;
  if(match&&options.matchEpoch!==this.matchEpoch)return false;
  if(options.reloadUnit!=null&&this.reloadEpoch.get(options.reloadUnit)!==options.epoch)return false;
  const source=this.context.createBufferSource();source.buffer=buffer;
  if(options.rate&&source.playbackRate)source.playbackRate.value=options.rate;
  const gain=this.context.createGain(),pan=this.context.createStereoPanner();
  const entry={x,z,gain,pan,baseGain:(profile?.gain||1)*(profile?.normalizationGain||1)*(options.gain||1),audibleRange:options.audibleRange??1900};
  this.positionEffect(entry,listener??this.listener);
  if(listener==null&&this.listener&&(Number.isFinite(x)||Number.isFinite(z)))this.spatialVoices.set(source,entry);
  const blastTone=options.blastTone??(name==='explosion'?'standard':null);
  source.connect(gain);gain.connect(pan);pan.connect(this.explosionOutput(blastTone));
  this.active++;if(shot)this.playedShots++;
  if(options.reloadUnit!=null){if(!this.reloadVoices.has(options.reloadUnit))this.reloadVoices.set(options.reloadUnit,new Set());this.reloadVoices.get(options.reloadUnit).add(source);}
  source.onended=()=>{if(this.matchCue?.source===source)this.matchCue=null;this.spatialVoices.delete(source);this.active=Math.max(0,this.active-1);source.disconnect();gain.disconnect();pan.disconnect();if(options.reloadUnit!=null){const voices=this.reloadVoices.get(options.reloadUnit);voices?.delete(source);if(!voices?.size)this.reloadVoices.delete(options.reloadUnit);}};
  // Every audible close shot retains its own tail, including during dense fire.
  const duration=options.duration??profile?.duration;
  if(duration)source.start((this.context.currentTime||0)+(options.delay||0),options.offset||0,duration);else source.start((this.context.currentTime||0)+(options.delay||0),options.offset||0);
  if(match){
   this.matchCue={source,gain,name};
   this.onMatchCue?.(name,buffer.duration);
  }
  return true;
 }
 stopReloadVoices(unitId){this.reloadEpoch.set(unitId,(this.reloadEpoch.get(unitId)||0)+1);for(const source of this.reloadVoices.get(unitId)||[])try{source.stop?.();}catch{}this.reloadVoices.delete(unitId);}
 cancelReload(unitId){this.stopReloadVoices(unitId);this.reloadActions.delete(unitId);}
 /** Original cue positions follow simulation progress, so pause and speed changes
  * cannot leave scheduled wall-clock clicks after the animation has stopped. */
 updateReloads(game,listener){
  if(this.reloadGame&&this.reloadGame!==game){for(const unitId of this.reloadActions.keys())this.cancelReload(unitId);}
  this.reloadGame=game;const jobs=[];
  for(const [unitId,action]of this.reloadActions){
   const unit=game.units?.find(u=>u.id===unitId),weapon=unit?.mounted?'PK':unit?.weapon;
   if(!this.enabled||game.state?.winner!=null||!unit||unit.hp<=0||['death','wounded','ride'].includes(unit.state)||weapon!==action.weapon){this.cancelReload(unitId);continue;}
   if(game.state?.paused){if(!action.paused){this.stopReloadVoices(unitId);action.paused=true;}continue;}
   action.paused=false;
   const remaining=Math.max(0,unit.reloadTime||0);
   if(remaining>action.lastRemaining+1e-6){this.cancelReload(unitId);continue;}
   const progress=Math.max(0,Math.min(1,1-remaining/action.duration));action.lastRemaining=remaining;
   while(action.next<action.sequence.length&&action.sequence[action.next].phase<=progress+1e-8){
    const cue=action.sequence[action.next++];action.pending++;
    jobs.push(this.play(cue.sample,unit.x,unit.z,listener,false,{reloadUnit:unitId,epoch:this.reloadEpoch.get(unitId),gain:RELOAD_GAIN}).finally(()=>action.pending--));
   }
   if(remaining===0&&action.next===action.sequence.length&&action.pending===0&&!this.reloadVoices.has(unitId))this.reloadActions.delete(unitId);
  }
  return Promise.all(jobs);
 }
 vehicleLoopsAllowed(game){return this.enabled&&this.context?.state==='running'&&!game.state?.paused&&game.state?.winner==null;}
 tracksEligible(game,vehicle,kind){
  if(!this.vehicleLoopsAllowed(game)||vehicle.destroyed||vehicle.state==='death'||vehicle.state==='destroyed'||vehicle.phase==='destroyed'||(vehicle.hp??1)<=0)return false;
  if(kind==='A10'||kind==='WZ10')return (game.supports||[]).some(s=>(s.kind==='a10'||s.kind==='incendiary')&&s.planes?.includes(vehicle))&&!!vehicle.active&&!!vehicle.visible;
  return kind==='Bradley'?(game.supports||[]).includes(vehicle)&&!!vehicle.movementDirection:(game.units||[]).includes(vehicle)&&!!vehicle.moving;
 }
 positionVehicleLoop(entry,listener){
  if(!entry.gain||!entry.pan)return;
  const vehicle=entry.vehicle,profile=TRACKS_AUDIO[entry.kind];
  const mix=spatialMix(vehicle.x??1300,vehicle.z??570,listener,profile.audibleRange??1900,.025,570);
  const envelope=entry.support?aircraftEnvelope(entry.support,vehicle,profile)*(vehicle.enginePower??1):1;
  const volume=mix.attenuation*profile.gain*envelope;
  const at=this.context.currentTime||0;
  setAudioPosition(entry.gain.gain,volume,at,.045);
  setAudioPosition(entry.pan.pan,mix.pan,at,.045);
 }
 releaseVehicleLoop(entry,stop=false){
  if(entry.closed)return;entry.closed=true;entry.cancelled=true;
  if(this.tracksVoices.get(entry.key)===entry)this.tracksVoices.delete(entry.key);
  if(stop&&entry.source)try{entry.source.stop();}catch{}
  if(entry.started){this.active=Math.max(0,this.active-1);entry.started=false;}
  for(const node of [entry.source,entry.gain,entry.pan])try{node?.disconnect();}catch{}
 }
 fadeAircraftDeparture(entry){
  if(entry.fading)return;
  entry.fading=true;
  const at=this.context.currentTime||0,param=entry.gain.gain;
  try{
   if(param.setTargetAtTime)param.setTargetAtTime(0,at,.02);else param.value=0;
   entry.source.stop(at+(TRACKS_AUDIO[entry.kind].tailSeconds??AIRCRAFT_TAIL_SECONDS));
  }catch{this.releaseVehicleLoop(entry,true);}
 }
 stopJetFlyby(pass){
  const voice=pass.voice;if(!voice)return;
  pass.voice=null;
  voice.source.onended=null;
  try{voice.source.stop();}catch{}
  for(const node of [voice.source,voice.gain,voice.pan])node.disconnect();
  this.active=Math.max(0,this.active-1);
 }
 startJetFlyby(pass,offset,volume,panValue){
  const buffer=this.buffers.get(JET_FLYBY_AUDIO.sample);if(!buffer)return;
  const audio=this.context,source=audio.createBufferSource(),gain=audio.createGain(),pan=audio.createStereoPanner();
  source.buffer=buffer;source.playbackRate.value=this.voiceSpeed;
  gain.gain.value=volume;pan.pan.value=panValue;
  source.connect(gain);gain.connect(pan);pan.connect(this.effectsOutput||this.output);
  pass.voice={source,gain,pan};this.active++;
  source.onended=()=>{pass.finished=true;this.stopJetFlyby(pass);};
  try{source.start(audio.currentTime||0,offset);}catch{pass.finished=true;this.stopJetFlyby(pass);}
 }
 updateJetFlyby(game,support,plane,listener){
  const profile=JET_FLYBY_AUDIO,{age}=support,{x,z,direction}=plane;
  if(![x,z,age,listener?.x,listener?.z].every(Number.isFinite)||!direction)return;
  const lead=(listener.x-x)*direction;
  let pass=this.jetFlybys.get(plane);
  const first=!pass;
  if(first){pass={x,age,lead};this.jetFlybys.set(plane,pass);}
  const advance=(x-pass.x)*direction,forward=age>pass.age&&advance>0;
  if(pass.startedAt===undefined&&plane.active&&plane.visible&&(first||forward)){
   const crossingSpeed=Math.abs(plane.exitX-plane.entryX)/(plane.exitAt-plane.entryAt);
   const flightSpeed=forward?advance/(age-pass.age):plane.speed||(Number.isFinite(crossingSpeed)?crossingSpeed:1437.5);
   const cueLead=Math.min(960,Math.max(260,flightSpeed*profile.peakAt));
   const crossTrack=spatialMix(listener.x,z,listener,profile.audibleRange,0).attenuation;
   if(first&&lead>0&&lead<=cueLead&&crossTrack>.05){
    pass.startedAt=age-profile.peakAt*(1-lead/cueLead);
   }else if(pass.lead>cueLead&&lead<=cueLead&&lead>=-advance&&crossTrack>.05){
    // Interpolate the crossing across frames to keep the cue near the actual pass.
    pass.startedAt=pass.age+(age-pass.age)*(pass.lead-cueLead)/(pass.lead-lead);
   }
  }
  Object.assign(pass,{x,age,lead});
  if(pass.startedAt===undefined||pass.finished)return;
  const offset=age-pass.startedAt;
  if(!this.vehicleLoopsAllowed(game)||offset>=profile.duration){
   this.stopJetFlyby(pass);return;
  }
  const mix=spatialMix(x,z,listener,profile.audibleRange,0),volume=profile.gain*mix.attenuation;
  if(!pass.voice){this.startJetFlyby(pass,offset,volume,mix.pan);return;}
  const at=this.context.currentTime||0;
  setAudioPosition(pass.voice.gain.gain,volume,at,.025);
  setAudioPosition(pass.voice.pan.pan,mix.pan,at,.025);
  setAudioPosition(pass.voice.source.playbackRate,this.voiceSpeed,at,.025);
 }
 stopVehicleLoops(){
  for(const entry of [...this.tracksVoices.values()])this.releaseVehicleLoop(entry,true);
  for(const pass of this.jetFlybys.values())this.stopJetFlyby(pass);
  this.jetFlybys.clear();
 }
 updateVoices(game,speed=this.voiceSpeed){this.playerId=game.player?.id;this.playerTeam=game.config?.playerTeam;this.voiceSpeed=Number.isFinite(speed)&&speed>0?speed:1;const pending=this.warning.sync(game,this.voiceSpeed);this.radio.sync(game);return pending;}
 /** Called every rendered frame, including paused and muted frames. */
 updateVehicles(game,listener=this.listener){
  this.updateVoices(game);
  if(this.tracksGame!==game||this.tracksState!==game.state){this.stopVehicleLoops();this.tracksGame=game;this.tracksState=game.state;}
  const desired=new Map(),flybyPlanes=new Set();
  for(const vehicle of game.supports||[])if(vehicle.kind==='armor'&&this.tracksEligible(game,vehicle,'Bradley'))desired.set('Bradley:'+vehicle.id,{vehicle,kind:'Bradley'});
  for(const support of game.supports||[])if(support.kind==='a10'||support.kind==='incendiary')for(const vehicle of support.planes||[]){
   const kind=vehicle.model==='wz10'?'WZ10':'A10';
   if(this.tracksEligible(game,vehicle,kind))desired.set(kind+':'+vehicle.id,{vehicle,kind,support});
   if(kind==='A10'&&(vehicle.active&&vehicle.visible||this.jetFlybys.has(vehicle))){
    flybyPlanes.add(vehicle);this.updateJetFlyby(game,support,vehicle,listener);
   }
  }
  for(const [plane,pass]of this.jetFlybys)if(!flybyPlanes.has(plane)){this.stopJetFlyby(pass);this.jetFlybys.delete(plane);}
  for(const vehicle of game.units||[])if(vehicle.kind==='tank'&&this.tracksEligible(game,vehicle,'Abrams'))desired.set('Abrams:'+vehicle.id,{vehicle,kind:'Abrams'});
  for(const [key,entry]of this.tracksVoices){
   const next=desired.get(key);
   if(next?.vehicle===entry.vehicle&&next.support===entry.support&&!entry.fading)continue;
   if(!next&&entry.started&&entry.support?.age>=entry.vehicle.exitAt&&this.vehicleLoopsAllowed(game))this.fadeAircraftDeparture(entry);
   else this.releaseVehicleLoop(entry,true);
  }
  const jobs=[];
  for(const [key,{vehicle,kind,support}]of desired){
   let entry=this.tracksVoices.get(key);
   if(entry){entry.listener=listener;this.positionVehicleLoop(entry,listener);jobs.push(entry.promise);continue;}
   entry={key,vehicle,kind,support,listener,source:null,gain:null,pan:null,started:false,cancelled:false,closed:false,fading:false};this.tracksVoices.set(key,entry);
   entry.promise=this.buffer(TRACKS_AUDIO[kind].sample).then(buffer=>{
    if(!buffer||entry.cancelled||this.tracksVoices.get(key)!==entry||this.tracksGame!==game||this.tracksState!==game.state||!this.tracksEligible(game,vehicle,kind)){this.releaseVehicleLoop(entry);return false;}
    try{
     const source=this.context.createBufferSource(),gain=this.context.createGain(),pan=this.context.createStereoPanner();entry.source=source;entry.gain=gain;entry.pan=pan;source.buffer=buffer;source.loop=true;
     if(support){
      gain.gain.value=0;
      if(source.playbackRate)source.playbackRate.value=kind==='WZ10'?1+(vehicle.index??0)*.018:support.kind==='incendiary'?1.16:1;
     }
     source.connect(gain);gain.connect(pan);pan.connect(this.effectsOutput||this.output);this.positionVehicleLoop(entry,entry.listener);
     source.onended=()=>this.releaseVehicleLoop(entry);entry.started=true;this.active++;
     if(kind==='WZ10')source.start(0,(vehicle.index??0)*.183);else source.start();
     return true;
    }catch{this.releaseVehicleLoop(entry,true);return false;}
   });jobs.push(entry.promise);
  }
  return Promise.all(jobs);
 }
 handle(events,listener){
  const voices=[];
  for(const e of events){
   if(e.type==='start'){this.runnerVolley=null;this.warning.reset();this.radio.reset();this.stopVehicleLoops();this.distantReportAt.clear();for(const unitId of this.reloadEpoch.keys())this.cancelReload(unitId);}
   if(e.type==='start'||e.type==='victory'){
    this.stopMatchCue();
    const cue=e.type==='start'?'menu':resultCue(e.winner,e.playerTeam??this.playerTeam);
    voices.push(this.play(cue,undefined,undefined,undefined,false,{matchEpoch:this.matchEpoch}));
    continue;
   }
   if(e.type==='siegeWarning'||e.type==='siegeWindup'||e.type==='siegeInterrupted'){
    // Strategic alerts are audible from every camera. Simultaneous warnings
    // share one cue, while the HUD tracks each stone independently.
    const key='alert-'+e.type,prior=this.distantReportAt.get(key)??-Infinity;
    if(e.time>=prior+.44){
     this.distantReportAt.set(key,e.time);
     voices.push(this.play(e.type,undefined,undefined,undefined,false,{gain:e.type==='siegeInterrupted'?.54:e.boss?.95:.74}));
    }
    continue;
   }
   if(e.type==='siegeImpact'||e.type==='siegeBreach'){
    const heavy=e.type==='siegeImpact';
    voices.push(this.play('explosion',e.x,e.z,listener,false,{gain:heavy?.83:.34,rate:e.boss?.64:.81,blastTone:heavy?'heavy':'light',audibleRange:heavy?2800:1300}));
    continue;
   }
   if(e.type==='breachAlarm'){
    voices.push(this.play(e.urgent?'breachUrgent':'breachAlarm',e.x,e.z,listener,false,{gain:e.urgent?.78:.63,audibleRange:1900}));
    continue;
   }
   if(e.type==='breachArmed'||e.type==='breachSafe'||e.type==='breachAdvance'){
    voices.push(this.play(e.type,undefined,undefined,undefined,false,{gain:.86}));
    continue;
   }
   if(e.type==='promotion'){
    const own=e.controlled,position=listener??this.listener,range=e.level===3?1450:900;
    if(!own){
     if((this.playerTeam===0||this.playerTeam===1)&&e.team!==this.playerTeam)continue;
     if(position&&Math.hypot(e.x-position.x,e.z-position.z)>range)continue;
     const previous=this.distantReportAt.get('promotion'+e.level)??-Infinity;
     if(e.time<previous+(e.level===3?.65:.38))continue;
     this.distantReportAt.set('promotion'+e.level,e.time);
    }
    voices.push(this.play('promotion'+e.level,e.x,e.z,listener,false,{gain:own?1.28:e.level===3?.76:.44,audibleRange:range}));
    continue;
   }
   if(ultimateSound(this,e,listener,voices))continue;
   if(e.type==='nuclearArmed'){voices.push(this.warning.sync(this.radio.game,this.voiceSpeed));continue;}
   if(e.type==='nuclearDetonation'||e.type==='nuclearCancelled')this.warning.reset();
   // Instant team skills never spawn a unit. Announce only successful grants.
   if(e.type==='supportArrived'||(e.type==='supportCalled'&&(e.effectKind==='allOutAttack'||e.effectKind==='forcefield'))){
    voices.push(this.radio.enqueue(e));continue;
   }
   if(['death','down','weaponChange','resupply'].includes(e.type))this.cancelReload(e.unitId);
   if(e.type==='reload'){
    const sequence=reloadSequence(e);if(!sequence.length)continue;this.cancelReload(e.unitId);
    const duration=e.duration||2.6;this.reloadActions.set(e.unitId,{weapon:e.weapon,sequence,duration,lastRemaining:duration,next:0,pending:0,paused:false});
    continue;
   }
   const clusterImpact=e.type==='explosion'&&e.weapon==='TyphoonBomblet';
   const airCue=e.type==='typhoonClusterBurst'?'typhoonClusterSeparation':clusterImpact?'typhoonBombletBlast':
    e.type==='missileLaunch'&&e.kind==='rafaleMissile'?'rafaleMissileLaunch':null;
   if(airCue){
    const pitch=clusterImpact&&Number.isInteger(e.bombletIndex)?1+(((e.payloadId??0)+e.bombletIndex)%7-3)*.025:1;
    voices.push(this.play(airCue,e.x,e.z,listener,false,{...AIR_CUES[airCue],rate:Math.min(2,this.voiceSpeed*pitch),backgroundReport:clusterImpact}));
    continue;
   }
   if(e.type==='moduleHit'||e.type==='moduleRestored'){
    if(this.playerId!=null&&e.unitId===this.playerId)voices.push(this.play(e.type,undefined,undefined,undefined,false,{gain:e.type==='moduleHit'?.76:.54}));
    continue;
   }
   if(e.type==='armorRicochet'){voices.push(this.play(e.type,e.x,e.z,listener,false,RICOCHET_AUDIO));continue;}
   if(e.type===ZTZ100_INTERCEPT_AUDIO.sample){
    const rate=e.threat==='missile'?.87:1.12;
    voices.push(this.play(e.type,e.x,e.z,listener,false,{...ZTZ100_INTERCEPT_AUDIO,blastTone:'light',rate,delay:e.flightSeconds??0}));
    continue;
   }
   if(e.type==='forcefieldBreak'){voices.push(this.play(e.type,e.x,e.z,listener,false,FORCEFIELD_BREAK_AUDIO));continue;}
   if(e.type===LEOPARD_CRITICAL_IMPACT_AUDIO.sample){voices.push(this.play(e.type,e.x,e.z,listener,false,LEOPARD_CRITICAL_IMPACT_AUDIO));continue;}
   if(e.type==='explosion'&&Object.hasOwn(BANNER_BLAST_AUDIO,e.kind)){
    const {sample,gain,audibleRange}=BANNER_BLAST_AUDIO[e.kind];
    const mix={gain,audibleRange};
    if(e.kind==='runnerBlast'){
     // One spatial source per runner. Avoid eight phase-locked transients
     // on the same tick and leave room for the truck's separate bass tail.
     const now=e.time??this.context?.currentTime??0;
     if(!this.runnerVolley||now<this.runnerVolley.at||now-this.runnerVolley.at>.22)
      this.runnerVolley={at:now,count:0};
     const n=this.runnerVolley.count++;
     mix.gain=gain/Math.sqrt(1+n*1.42);
     mix.rate=.96+(((e.unitId??n)*5)%9)*.01;
     mix.delay=blastStagger[n%blastStagger.length];
    }
    voices.push(this.play(sample,e.x,e.z,listener,false,mix));
    continue;
   }
   if(e.type==='bannerMortarLaunch'||e.type==='bannerMortarImpact'){
    const launch=e.type==='bannerMortarLaunch';
    // Group nearby tubes so a deep map doesn't stack a dozen identical voices.
    if(e.index%(launch?2:3)===0)voices.push(this.play('explosion',e.x,e.z,listener,false,{
     gain:launch?.36:.46,rate:(launch?.8:1.09)+(e.index%5)*.027,delay:launch?0:e.index*.009,blastTone:launch?false:'light'
    }));
    continue;
   }
   if(e.type==='pacificSmokeLaunch'||e.type==='pacificSmokeImpact'){
    const launch=e.type==='pacificSmokeLaunch';
    voices.push(this.play('explosion',e.x,e.z,listener,false,{gain:launch?.64:.35,rate:launch?.84:1.18,blastTone:launch?false:'light'}));continue;
   }
   const shot=e.type==='shot';
   const wz10Report=shot&&e.kind==='wz10-cover'?WZ10_REPORTS[e.weapon]:null;
   if(wz10Report){voices.push(this.play(wz10Report.sample,e.x,e.z,listener,true,{...wz10Report,backgroundReport:e.weapon==='WZ10_Cannon'}));continue;}
   const penetrator=shot&&e.weapon==='AbramsCannon'&&e.penetrating?ABRAMS_PENETRATOR_FIRE_AUDIO:
    e.type==='penetratorImpact'&&e.armored?ABRAMS_PENETRATOR_IMPACT_AUDIO:null;
   if(penetrator){voices.push(this.play(penetrator.sample,e.x,e.z,listener,shot,penetrator));continue;}
   const su25Impact=e.type==='explosion'&&e.weapon==='Su25_Rocket';
   const name=shot?(WEAPON_AUDIO[e.weapon]?e.weapon:'AK'):su25Impact?SU25_ROCKET_IMPACT:EFFECT_AUDIO[e.type];
   if(name){
    const options={gain:e.type==='melee'?MELEE_GAIN:impactExplosionGain(e),backgroundReport:shot&&repeatedGunReports.has(name)};
    if(e.type==='explosion')options.blastTone=explosionTone(e);
    if(e.type==='explosion'&&(e.kind==='thermobaric'||e.kind==='thermobaricWave')){
     options.rate=e.kind==='thermobaric'?.92:.68;
     options.audibleRange=2300;
    }
    voices.push(this.play(name,e.x,e.z,listener,shot,options));
   }
  }
  return Promise.all(voices);
 }
}
