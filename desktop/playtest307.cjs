'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest306.cjs')(win,folder);
 win.setContentSize(1280,800);
 const {photos,metrics}=await win.webContents.executeJavaScript('('+inspect.toString()+')()',true);
 for(const [name,url] of Object.entries(photos)){
  fs.writeFileSync(path.join(folder,'v307-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'));
 }
 report.destruction307=metrics;
 report.ok=report.ok&&metrics.ok;
 return report;
};
module.exports.inspect=inspect;

async function inspect(){
 const {SceneAudio}=await import('./scene-audio.js');
 const {Renderer}=await import('./renderer.js');
 const {graphicsSettings}=await import('./field-effects.js');
 const {updateNuclearStrike}=await import('./nuclear-support.js');
 const {nuclearFlashAlpha}=await import('./nuclear-art.js');
 const metrics={},photos={};
 const {$,key,field,click,start}=test290;
 if(!$('#settings').open)click('#setup');
 click('#deploy-settings');click('[data-pane="world"]');click('#world-default');
 metrics.defaults=$('#scene-collapse').checked;
 click('#resume-game');click('[data-mode="ArmorConflict"]');
 field('#player-team','0');field('#ultimate-mode','classic');field('#left-faction','Pacific');field('#right-faction','Europe');
 start('ArmorConflict',10,'clear');
 const g=window.__game;
 metrics.scene=g.scene.options.collapse;
 g.state.support.points[0]=5000;
 key('KeyB');key('KeyB',true);
 const btn=$('[data-support=nuke]'),menu=$('#support-menu'),toggle=$('[data-auto-support=nuke]');
 const slots=[...$('#support-cards').children].map(c=>c.dataset.kind);
 metrics.order=slots.join();
 metrics.menu=menu.open&&menu.scrollWidth<=menu.clientWidth+1&&
  slots.length===7&&slots.at(-1)==='nuke'&&slots.at(-2)==='steelFlood'&&!btn.disabled;
 const checked=toggle.checked;
 toggle.click();
 metrics.manual=checked&&!g.state.support.autoEnabled[0].nuke;
 btn.click();
 const strike=g.state.nuclearStrike;
 metrics.armed=!menu.open&&strike?.remaining===10&&g.state.support.points[0]===0;
 g.state.paused=true;updateNuclearStrike(g,10);
 metrics.paused=strike?.phase==='armed';
 const o=g.covers.find(b=>b.kind==='castingShed');
 g.damageCover(o,1e8,null,'bullet',{x:o.x-o.w*.34,z:o.z,h:o.h*.55});
 const ctx=new AudioContext();
 const mixer={context:ctx,enabled:true,effectsVolume:1,effectsOutput:ctx.createGain(),voiceSpeed:1};
 mixer.effectsOutput.gain.value=0;mixer.effectsOutput.connect(ctx.destination);
 const sound=new SceneAudio(mixer,0);
 try{
  await ctx.resume();
  g.state.paused=false;
  sound.update(g,{x:o.x,z:o.z,zoom:1},true);
  const f=g.scene.collapses.at(-1),voice=sound.collapses.voices.get(f);
  const buf=voice.src.buffer;
  metrics.sound=buf.duration>3&&buf.getChannelData(0).some(s=>Math.abs(s)>.45);
  g.state.paused=true;sound.update(g,o,true);
  metrics.silent=sound.collapses.voices.size===0;
 }finally{
  sound.stop();await ctx.close();
 }
 g.state.paused=false;g.state.time+=10;updateNuclearStrike(g,10);
 g.state.paused=true;
 const blast=g.effects.find(e=>e.type==='nuclearExplosion');
 metrics.strike=!!blast&&strike?.phase==='detonated'&&g.nuclearCraters.length===1&&g.winner===null;
 metrics.survivor=g.units.filter(u=>u.team===1&&u.state!=='death').map(u=>u.state).join();
 const canvas=(w,h)=>{
  const el=document.createElement('canvas');el.width=w;el.height=h;
  Object.defineProperties(el,{clientWidth:{value:w},clientHeight:{value:h}});return el;
 };
 const view=canvas(1280,720),sheet=canvas(1280,1080),c=sheet.getContext('2d',{willReadFrequently:true});
 const r=new Renderer(view,g,window.__renderer.assets);
 await r.ready;r.graphics=graphicsSettings({adaptive:false});
 Object.assign(r.camera,{follow:false,followPlayer:false,x:g.width/2,z:g.depth/2,zoom:1});
 const frames=new Set();
 for(const [i,age] of [.76,1.65,3.1,6.6,12.8,19.3].entries()){
  blast.life=26-age;g.state.time=strike.detonatedAt+age;
  r.draw();
  const x=i%2*640,y=Math.floor(i/2)*360;
  c.drawImage(view,x,y,639,359);
  c.save();c.fillStyle='#fffce8';c.globalAlpha=nuclearFlashAlpha(blast);c.fillRect(x,y,639,359);c.restore();
  const data=c.getImageData(x+300,y+100,40,112).data;
  frames.add(data.reduce((sum,n)=>sum+n,0));
 }
 photos.blast=sheet.toDataURL();
 metrics.distinct=frames.size;
 metrics.ok=metrics.defaults&&metrics.scene&&metrics.menu&&metrics.manual&&metrics.armed&&metrics.paused&&
  metrics.sound&&metrics.silent&&metrics.strike&&metrics.survivor==='wounded'&&metrics.distinct===6;
 return {photos,metrics};
}
