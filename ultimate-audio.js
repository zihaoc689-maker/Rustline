const ids=new Set(['rolling','leviathan','aegis','swarm','tide']);
export function ultimateSample(name){
 if(!name.startsWith('ultimate/'))return null;
 return './assets/'+name+'.wav';
}
// Non-positional warnings must remain audible with the camera on a different lane.
// Radio, in contrast, is queued only for the owning receiver via SupportRadio.
export function ultimateSound(audio,e,listener,voices){
 if(e.type==='ultimateArmed'&&ids.has(e.ultimateKind)){
  voices.push(audio.play('ultimate/'+e.ultimateKind+'-alert',undefined,undefined,undefined,false,{gain:1.12}));
 }else if(e.type==='ultimateRail'){
  voices.push(audio.play('forcefieldBreak',e.x,e.z,listener,false,{gain:1.75,rate:.73,audibleRange:3200}));
  voices.push(audio.play('AbramsCannon',e.x,e.z,listener,false,{gain:1.16,rate:.84,audibleRange:3150,delay:.045}));
 }else if(e.type==='tideCharge'){
  voices.push(audio.play('ultimate/tide-final',undefined,undefined,undefined,false,{gain:1.34}));
 }else if(e.type==='shot'&&e.weapon==='droneMG'){
  // A synchronized flight can produce many rounds per frame. A nearby report
  // represents the burst, instead of stacking nine identical peaks.
  const last=audio.droneReportAt;
  if(last==null||e.time<last||e.time-last>=.055){
   audio.droneReportAt=e.time;
   voices.push(audio.play('M240',e.x,e.z,listener,true,{gain:.63,rate:1.15,audibleRange:1800,backgroundReport:true}));
  }
 }else if(e.type==='ultimateActive'&&e.ultimateKind==='leviathan'){
  voices.push(audio.play('tracks_Abrams',e.x,e.z,listener,false,{gain:1.45,rate:.62,audibleRange:3750}));
 }else return false;
 return true;
}
