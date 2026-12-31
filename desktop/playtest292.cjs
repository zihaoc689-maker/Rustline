'use strict';

// Exercise the shipped engine and the exact atlas instances loaded by the game.
module.exports=async function verifyLeopardAndGait(win,folder){
 const report=await require('./playtest291.cjs')(win,folder);
 const checks=await win.webContents.executeJavaScript('('+verify.toString()+')()');
 report.leopardAndGait=checks;
 report.ok=report.ok&&checks.valid;
 return report;
};

async function verify(){
 const base=location.href;
 const {Game}=await import(new URL('./engine.js',base).href);
 const {updateTank}=await import(new URL('./tank-support.js',base).href);
 const {infantrySpritePose}=await import(new URL('./infantry-silhouette.js',base).href);
 const {r}=window.test290;
 const data={title:document.title,leopards:[],loops:0,frames:0,mismatches:0};
 for(const team of [0,1]){
  const game=new Game({mode:'ArmorConflict',map:10,seed:292,playerTeam:-1,weather:'clear',
   leftFaction:team?'Russia':'Europe',rightFaction:team?'Europe':'Russia'});
  Object.assign(game,{units:[],covers:[],supports:[],vehicles:[],supplyStations:[],events:[],bullets:[],effects:[],playerId:null});
  const sign=team?-1:1,x=game.width/2-sign*1200,z=game.depth/2;
  const tank=game.spawnUnit(team,{kind:'tank',supportFaction:'eu',x,z,targetX:x+sign*1600,targetZ:z});
  const enemy=game.spawnUnit(1-team,{kind:'tank',x:x+sign*2030,z});
  for(let frame=0;frame<120;frame++){
   game.state.time+=1/60;
   if(frame%12===0)game.interruptLeopardCalibration(tank,enemy.team);
   updateTank(game,tank,1/60);
   if(tank.cannonShots)break;
  }
  data.leopards.push({team,fireTime:game.time,shots:tank.cannonShots,aligned:tank.cannon.aimAligned,
   moving:tank.moving,critical:!!game.bullets.find(b=>b.weapon==='AbramsCannon')?.leopardCriticalShot});
 }
 for(const faction of ['Europe','Russia','US','Pacific'])for(const heavy of [false,true])for(const running of [false,true]){
  const unit={faction,kind:'human',hp:100,state:'idle',moving:true,anim:'idle',running,facing:1,
   weapon:heavy?'Gatling':'AK',supportRole:heavy?'heavy':null};
  const tiles=new Set(),anim=running?'run':'walk';
  for(let i=0;i<20;i++){
   unit.gaitPhase=(i+.01)/20;
   const pose=infantrySpritePose(unit,8,faction);
   const atlas=r.spriteManifest(pose.key),tile=r.frame(pose.key,pose.anim,pose.time,pose.rate,pose.progress);
   if(!pose.silhouette||pose.anim!==anim||!tile||atlas.frames[atlas.animations[pose.key][anim][i]]!==tile)data.mismatches++;
   tiles.add(tile.x+','+tile.y);
   data.frames++;
  }
  if(tiles.size!==20)data.mismatches++;
  data.loops++;
 }
 data.valid=/v(?:2\.9[23456789]|3\.(?:0[0123456789]|1[0123456]|2[012]))\b/.test(data.title)&&data.loops===16&&data.frames===320&&data.mismatches===0&&
  data.leopards.every(item=>item.fireTime<=1&&item.shots===1&&item.moving&&item.aligned&&!item.critical);
 return data;
}
