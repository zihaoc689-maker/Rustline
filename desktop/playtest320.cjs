'use strict';
const path=require('node:path'),fs=require('node:fs');
module.exports=async function playtest320(win,folder){
 const report=await require('./playtest316.cjs')(win,folder);
 const result=await win.webContents.executeJavaScript('('+verify.toString()+')()',true);
 report.ultimate320=result;report.ok=report.ok&&result.ok;
 if(result.ok){
  const pic=await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
  if(pic.isEmpty())throw Error('Empty capture');
  fs.writeFileSync(path.join(folder,'v320-ultimate.png'),pic.toPNG());
 }
 report.range320=await win.webContents.executeJavaScript('('+verifyRange.toString()+')()',true);
 report.ok=report.ok&&report.range320.ok;
 if(report.range320.ok){
  const snapshot=await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
  if(snapshot.isEmpty())throw Error('Empty training range');
  fs.writeFileSync(path.join(folder,'v320-drills.png'),snapshot.toPNG());
 }
 return report;
};
async function verifyRange(){
 const {$,field}=test290,g=__game;
 const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 if($('#support-menu').open)$('#close-support').click();
 if(!$('#settings').open)$('#setup').click();
 $('#open-training').click();await frame();
 const checks={initial:g.training?.course==='free'&&g.player?.kind==='tank'&&!$('#training-range-panel').hidden};
 const choose=(name,role)=>{
  $('#range-config').click();
  $('[data-course="'+name+'"]').click();
  field('#range-left','Russia');field('#range-role',role);
 };
 choose('armor','leviathan');$('#range-apply').click();await frame();
 const lev=g.player;
 checks.lev=lev?.ultimateKind==='leviathan'&&lev.levGuns.length===5&&g.training.options.auxiliary;
 checks.battery=lev?.levGuns?.slice(0,2).every(a=>a.weapon==='BradleyCannon');
 checks.armour=g.training.targets.length===3&&g.training.targets.every(a=>a.cannon);
 choose('crowd','heavy');field('#range-weapon','HeavyRPG');field('#range-target','monster');
 $('#range-apply').click();await frame();
 checks.crowd=g.player?.weapon==='HeavyRPG'&&g.training.targets.length===20&&g.training.targets.every(a=>a.kind==='monster');
 choose('support','tank');$('#range-apply').click();await frame();
 $('#range-support').click();await frame();
 checks.support=g.training.targets.length===25&&$('#support-menu').open&&!!$('[data-ultimate="leviathan"]')&&!$('[data-support=nuke]').disabled;
 $('#close-support').click();
 choose('tracking','rifle');field('#range-weapon','M240');field('#range-target','infantry');field('#range-distance','600');
 if(!$('#range-timed').checked)$('#range-timed').click();
 $('#range-apply').click();await frame();
 checks.timed=g.training.phase==='ready'&&g.training.options.challenge&&$('#range-support').disabled;
 const target=g.training.targets[0];
 for(let i=0;i<70;i++)g.step(1/60,{fire:true,aim:{x:target.x,z:target.z,h:45}});
 checks.shot=g.training.stats.shots>0&&g.training.phase==='running';
 for(let i=0;i<3602;i++)g.step(1/60,{});
 // Hidden Electron windows can render at one frame per second. The battle
 // advances synchronously above, but the real scoreboard waits for a HUD frame.
 for(let i=0;i<6&&!$('#range-result').open;i++)await frame();
 checks.completed=g.training.phase==='complete'&&g.training.remaining===0&&$('#range-result').open;
 checks.score=Number($('#range-result-score').textContent)===g.training.stats.score;
 $('#range-again').click();await frame();
 checks.reset=g.training.phase==='ready'&&g.training.stats.shots===0;
 checks.clean=!__errors.length;
 return {checks,ok:Object.values(checks).every(Boolean)};
}
async function verify(){
 const {$,field,start}=test290;
 if($('#war-map').open)$('#war-map').close();
 if(!$('#settings').open)$('#setup').click();
 $('[data-mode="ArmorConflict"]').click();
 field('#ultimate-mode','faction');field('#player-team','0');field('#left-faction','Russia');field('#right-faction','US');
 start('ArmorConflict',10,'clear');
 const g=__game,checks={};
 checks.label=document.title.includes('v3.21')&&g.config.ultimateMode==='faction';
 checks.opener=g.state.support.readyAt[0].nuke===180;
 $('#support-open').click();
 checks.card=$('[data-ultimate="leviathan"]')?.innerText.includes('利维坦')===true;
 const {Game}=await import('./engine.js'),{ULTIMATES}=await import('./ultimate-rules.js');
 const {updateUltimates,commandUltimate}=await import('./ultimates.js');
 const {Renderer}=await import('./renderer.js');
 const {ultimateImage,loadUltimateImages}=await import('./ultimate-assets.js');
 await loadUltimateImages();
 for(const [id,width] of Object.entries({b2:1842,c130j:1842,leviathan:2163,drone:1774}))checks[id+'Image']=ultimateImage(id)?.naturalWidth===width;
 const {snapshot,restore}=await import('./battle-archive.js');
 const sound=new AudioContext();
 for(const key of [...Object.values(ULTIMATES).map(x=>x.kind),'last']){
  for(const ext of [key+'.mp3',key==='last'?'tide-final.wav':key+'-alert.wav']){
   const req=await fetch('./assets/ultimate/'+ext);
   if(!req.ok)throw Error('Missing '+ext);
   const track=await sound.decodeAudioData(await req.arrayBuffer());
   checks[ext]=track.duration>1&&track.duration<6;
  }
 }
 await sound.close();
 for(const [side,{kind,warning}] of Object.entries(ULTIMATES)){
  const b=new Game({mode:'ArmorConflict',map:10,playerTeam:0,leftFaction:side,rightFaction:side==='US'?'Russia':'US',seed:320});
  const c=document.createElement('canvas');c.width=1280;c.height=720;c.style='position:fixed;width:1280px;height:720px;top:-2000px';
  document.body.appendChild(c);
  const r=new Renderer(c,b);await r.ready;
  const x=b.width/2,z=b.depth/2;
  b.state.time=180;b.state.support.points[0]=5000;
  const paid=b.requestSupport(0,'nuke',['rolling','swarm'].includes(kind)?undefined:{x,z});
  for(let n=0;n<warning*60+80;n++){b.state.time+=1/60;updateUltimates(b,1/60)}
  const u=b.state.ultimates[0];if(!u)throw Error('Failed to activate '+kind);
  Object.assign(r.camera,{follow:false,x,z,zoom:.76});r.draw(0);
  const saved=restore(new Game(b.config),structuredClone(snapshot(b)));
  checks[kind]=paid.ok&&u.phase==='active'&&u.kind===kind&&saved.state.ultimates[0].kind===kind&&b.state.support.nukeRemaining==null&&b.state.support.points[0]===0;
  if(kind==='swarm')checks.autoPatrol=u.drones.length===18&&!commandUltimate(b,u,{x,z:z+210},0).ok;
  if(kind==='leviathan')checks.control=b.takeControl(b.findControllable(u.unitId))&&b.player?.hp===30000;
  if(kind==='aegis')checks.shield=u.nodes.length===3&&u.shield===Infinity&&u.nodes.every(n=>n.hp===Infinity)&&u.planes[0].h===442;
  if(kind==='tide')checks.troops=u.deployed===120&&u.alive===120;
  if(kind==='rolling')checks.formation=u.planes.length===3&&u.planes[1].x>u.planes[0].x+700&&u.planes[1].h>520&&u.planes.every(p=>p.model==='b2'&&p.targets.length===192)&&u.dropped>0;
  c.remove();
 }
 checks.clean=__errors.length===0;
 return {checks,ok:Object.values(checks).every(Boolean)};
}
