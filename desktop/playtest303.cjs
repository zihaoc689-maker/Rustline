'use strict';
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest302.cjs')(win,folder);
 async function checkRadio(){
  const {Game}=await import('./engine.js'),{GameAudio}=await import('./audio.js');
  const {deployPendingSupport}=await import('./tactical-support.js');
  const ctx=new AudioContext(),audio=new GameAudio();
  await ctx.resume();audio.context=ctx;
  // Exercise Web Audio scheduling and decoding without playing the test to the user.
  audio.output=ctx.createGain();audio.output.gain.value=0;audio.output.connect(ctx.destination);
  audio.voiceOutput=ctx.createGain();audio.voiceOutput.connect(audio.output);
  const clips=await audio.radio.preload(true),ready=clips.filter(b=>b?.duration>1).length;
  const played=[];
  try{
   for(const [name,code] of [['Europe','eu'],['Russia','ru'],['Pacific','wp'],['BrokenBanner','bb']]){
    const g=new Game({mode:'ArmorConflict',map:10,playerTeam:0,leftFaction:name,rightFaction:'US',seed:303});
    g.state.time=160;g.state.support.points=[15000,15000];g.events=[];
    audio.radio.sync(g);
    for(const kind of ['tank','armor','a10','incendiary','missile','steelFlood']){
     const x=g.width/2,z=g.depth/2;
     const target=code==='wp'&&kind==='missile'?{x:g.width*.18,z:g.depth*.25}:
      {x,z,areas:code==='wp'?[{x,z},{x:x+450,z}]:[{x:x-600,z},{x,z},{x:x+600,z}]};
     const result=g.requestSupport(0,kind,target);
     if(!result.ok)throw Error(name+kind+result.reason);
     if(kind==='tank'){g.state.time+=4;deployPendingSupport(g)}
     await audio.handle(g.events.splice(0).filter(e=>e.type==='supportArrived'||e.type==='supportCalled'));
     const entry=audio.radio.current,id=code+'-'+kind;
     if(!entry||!await entry.promise||entry.source.buffer!==audio.radio.buffers.get(id)||audio.radio.queue.length)throw Error('Wrong radio '+id);
     played.push({id,seconds:entry.source.buffer.duration});
     audio.radio.finish(entry,true);
    }
   }
  }finally{await ctx.close()}
  return {ready,played,ok:ready===36&&played.length===24&&/v3\.(?:0[3456789]|1[0123456]|2[012])\b/.test(document.title)};
 }
 report.radio303=await win.webContents.executeJavaScript('('+checkRadio.toString()+')()',true);
 report.ok=report.ok&&report.radio303.ok;
 return report;
};