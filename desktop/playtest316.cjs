'use strict';
const fs=require('node:fs'),path=require('node:path');

// Invoked only by --smoke-test-v316. The smoke profile has its own storage.
async function verifyFront(){
 const {start,field,$}=test290;
 if(!$('#settings').open)$('#setup').click();
 field('#left-faction','US');field('#right-faction','Russia');field('#player-team','0');
 start('ArmorConflict',10,'clear');
 const checks={};
 const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
 await frame();await frame();
 const g=__game;
 checks.title=document.title.includes('v3.16');
 checks.live=g.front?.groups.length===5&&g.config.mode==='ArmorConflict'&&g.config.supportPlan!=null;
 $('#open-tactics').click();await frame();
 checks.orders=document.querySelectorAll('[data-command]').length>=13;
 $('[data-filter="tank"]').click();
 document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit1',ctrlKey:true,bubbles:true,cancelable:true}));
 $('[data-command="spread"]').click();await frame();
 checks.group=g.front.groups[0].length>0&&g.front.groups[0].every(id=>g.findControllable(id)?.order?.directive==='spread');
 const {Game}=await import('./engine.js');
 const {startRecording,recordInput,journal,openPlayback,storeBattle,readArchive,restore,fetchFrame}=await import('./battle-archive.js');
 const {selectSquad}=await import('./platoons.js');
 const scene=new Game({mode:'ArmorConflict',map:10,leftFaction:'Pacific',rightFaction:'BrokenBanner',playerTeam:0,seed:3316,
  armyScale:1.25,supportPlan:{style:'balanced'},weather:'night'});
 const tape=startRecording(scene),ids=selectSquad(scene,null,'tank');
 const state=h=>JSON.stringify([h.time,h.rng,h.state.kills,h.units.map(u=>[u.id,u.x,u.z,u.hp,u.order?.directive])]);
 let prior;
 for(let i=0;i<120;i++){
  if(i===18){
   const args=['spread',{ids}];
   scene.issueOrder(scene.player,...args);journal(scene,'order',...args);
  }
  const input={right:i<65,prone:i>=65,aim:{x:1764.112,z:625,viewX:1200}};
  recordInput(scene,input);scene.step(1/60,input);
  if(i===59){
   prior=state(scene);
   if(!await storeBattle(scene,false,true))throw Error('Archive checkpoint failed');
  }
 }
 const entry=await readArchive('save'),saved=restore(new Game(tape.config),entry.data);
 checks.save=entry.tape.ticks===60&&state(saved)===prior;
 const vehicle=saved.findControllable(ids[0]);
 checks.links=!!vehicle&&vehicle.cannon.weaponVehicle===vehicle&&saved.veterancy.live.get(vehicle.id)===vehicle;
 const movie=new Game(tape.config),player=openPlayback(movie,tape);
 await player.jump(120,fetchFrame);
 checks.seek=state(movie)===state(scene);
 await player.jump(15,fetchFrame);
 while(player.advance()){}
 checks.replay=state(movie)===state(scene);
 checks.errors=!__errors.length;
 return {checks,ok:Object.values(checks).every(Boolean)};
}

module.exports=async function playtest316(win,folder){
 const report=await require('./playtest315.cjs')(win,folder);
 report.front316=await win.webContents.executeJavaScript('('+verifyFront.toString()+')()',true);
 const shot=await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
 if(shot.isEmpty())throw Error('Empty tactical map capture');
 fs.writeFileSync(path.join(folder,'v316-orders.png'),shot.toPNG());
 report.ok=report.ok&&report.front316.ok;
 return report;
};
