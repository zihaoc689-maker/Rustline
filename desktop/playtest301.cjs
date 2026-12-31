'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function checkRelease(win,folder){
 const report=await require('./playtest300.cjs')(win,folder);
 const {captures,field}=await win.webContents.executeJavaScript('('+inspectTroops.toString()+')()',true);
 for(const [name,url] of Object.entries(captures)){
  fs.writeFileSync(path.join(folder,'v301-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'));
 }
 report.field301=field;
 report.ok=report.ok&&field.ok;
 return report;
};
async function inspectTroops(){
 const load=name=>import(new URL('./'+name+'.js',location.href).href);
 const {Game}=await load('engine'),{Renderer}=await load('renderer');
 const {beginBattleLights}=await load('battle-lighting');
 const {infantrySpritePose:pose,THROW_POSE,displayedGrenade}=await load('infantry-silhouette');
 const {detectable}=await load('field-art');
 const {HIT_SIGHT_SECONDS}=await load('air-recon');
 const captures={},field={title:document.title,uniforms:[],errors:[],release:THROW_POSE.releaseAt};
 const check=(ok,key)=>{if(!ok)field.errors.push(key);};
 const canvas=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
 const scene=(faction='US')=>{
  const g=new Game({mode:'Battle',map:1,leftFaction:faction,rightFaction:'Russia',playerTeam:0,seed:301});
  Object.assign(g,{units:[],vehicles:[],covers:[],events:[],supports:[],effects:[],bullets:[],grenades:[],supplyStations:[]});
  g.state.time=1;g.random=()=>.5;g.updateAI=()=>{};
  const enemy=g.spawnUnit(1,{x:2550,z:550,weapon:'AK'}),u=g.spawnUnit(0,{player:true,x:1850,z:550,weapon:'AK'});
  g.playerId=u.id;u.cooldown=0;
  return {g,u,enemy};
 };
 const {g}=scene();
 const assets=window.__renderer.assets,r=new Renderer(canvas(960,540),g,assets);await r.ready;
 const a=canvas(1200,820),ctx=a.getContext('2d');
 ctx.imageSmoothingEnabled=false;
 Object.assign(r,{ctx,width:a.width,height:a.height,pixelStep:1,scale:1.08,clock:1});
 function view(game,x,y){
  ctx.fillStyle=y%2?'#686d65':'#636962';ctx.fillRect(x*200,y*205,199,204);
  r.game=game;r.clock=game.time;
  r.project=(x0,z0,h=0)=>({x:200*x+77+(x0-1850)*1.08,y:205*y+173+((z0-550)*.68-h)*1.08,scale:1.08});
  beginBattleLights(r);
 }
 const step=(game,seconds,controls={})=>{for(let i=0;i<Math.round(seconds*60);i++)game.step(1/60,controls);};
 for(const [j,faction] of ['US','Russia','Europe','Pacific'].entries()){
  const {g,u}=scene(faction);
  const h=g.spawnUnit(0,{x:1850,z:550,supportRole:'heavy',weapon:['Gatling','HeavyRPG','HeavyFlamethrower','Gatling'][j]});
  for(const [i,unit] of [u,h].entries()){
   const p=pose(unit,g.time),seq=r.spriteManifest(p.key).animations[p.key];
   const frames={};for(const name of ['bandage','rescue','toss','tossMove','fall','crawl','wounded','rise','proneDeath']){
    frames[name]=seq[name]?.length;check(frames[name]>=10,p.key+'/'+name);
   }
   field.uniforms.push({key:p.key,frames});
   view(g,i,j);r.unit(unit);
  }
  u.hp-=60;step(g,1/60,{heal:true});step(g,u.actionDuration*.4);
  check(pose(u,g.time).anim==='bandage',faction+'/heal');view(g,2,j);r.unit(u);
  step(g,u.actionTime+.1);check(!u.action&&u.hp===u.maxHp,faction+'/treated');
  const t=g.spawnUnit(0,{x:1911,z:550});t.facing=-1;g.downUnit(t);step(g,.55);
  check(pose(t,g.time).anim==='wounded',faction+'/fall');
  u.medkits=1;step(g,1/60,{rescue:true});step(g,u.actionDuration*.56);
  check(pose(u,g.time).anim==='rescue',faction+'/rescue');view(g,3,j);r.unit(t);r.unit(u);
  step(g,u.actionTime-.14);check(pose(t,g.time).anim==='rise',faction+'/rise');
  step(g,.2);check(!t.casualty&&t.hp===t.maxHp,faction+'/rescued');
  step(g,1/60,{grenade:true,aim:{x:2470,z:550}});step(g,.25);
  const b=g.grenades[0];
  check(b&&displayedGrenade(b,g.time)===null&&pose(u,g.time).anim==='toss',faction+'/wind-up');
  view(g,4,j);r.unit(u);r.grenade(b);
  step(g,.14,{moveX:-1});view(g,5,j);r.unit(u);r.grenade(b);
  check(!!displayedGrenade(b,g.time)&&pose(u,g.time).anim==='tossMove',faction+'/release');
 }
 captures.troops=a.toDataURL('image/png');
 const s=scene(),ally=s.g.spawnUnit(0,{x:1920,z:550,weapon:'AK'}),other=s.g.spawnUnit(1,{x:2550,z:675});
 s.g.sightLimit=180;
 const seen=[detectable(s.g,s.enemy)];
 ally.cooldown=0;s.g.fire(ally,s.enemy);s.g.updateBullets(1);
 seen.push(detectable(s.g,s.enemy),detectable(s.g,other));
 s.g.state.time+=HIT_SIGHT_SECONDS+.05;
 seen.push(detectable(s.g,s.enemy));field.contact=seen;
 check(seen.join()==='false,true,false,false','outside normal sight');
 check(/v3\.(?:0[123456789]|1[0123456]|2[012])\b/.test(field.title),'title');
 // Read the actual decoded sheets, including both axes of motion and both armour classes.
 {
  const {INFANTRY_MASK_ANIMATIONS:seq,INFANTRY_MASKS:data}=await import('./infantry-silhouette-data.js');
  const tile=canvas(96,64),ctx=tile.getContext('2d',{willReadFrequently:true}),audit={frames:0,pixels:0,clipped:{},different:{},ghosts:{},examples:[]};
  for(const [k,v] of Object.entries(seq)){
   const f=k.split('/')[0];if(!['US','Russia','Europe','Pacific'].includes(f)||k.endsWith('/Action'))continue;
   const heavy=k.endsWith('/HeavyBody'),arms=k.includes('/Arms/');
   const atlas=f==='Pacific'?assets.pacificAtlas:assets.atlas,meta=f==='Pacific'?assets.pacificManifest:assets;
   for(const [name,frames] of Object.entries(v)){
    const compare=!arms&&!['rescue','bandage','toss','tossMove'].includes(name);
    for(let i=0;i<frames.length;i++){
      const m=data[frames[i]],img=meta.frames[meta.animations[k][name][i]],{x,y,w,h,px,py}=img;
      ctx.clearRect(0,0,w,h);ctx.drawImage(atlas,x,y,w,h,0,0,w,h);
      const rgb=ctx.getImageData(0,0,w,h).data;
      let miss=0,ghost=0,border=0;
      for(let l=0;l<h;l++){
       let hit=false,row=m.rows[l-py-m.top]||[],edge=0;
       for(let j=0;j<w;j++){
        const filled=rgb[(l*w+j)*4+3]>0;
        if(edge<row.length&&j-px===row[edge]){hit=!hit;edge++}
        if(filled&&(l===0||l===h-1||j===0||j===w-1))border++;
        if(filled&&!hit)miss++;if(hit&&!filled)ghost++;
       }
      }
      audit.frames++;audit.pixels+=w*h;const t=(heavy?'H':arms?'A':'N')+'/'+name;
      if(border&&!arms)audit.clipped[t]=(audit.clipped[t]||0)+1;
      if(miss&&compare)audit.different[t]=(audit.different[t]||0)+miss;
      if(ghost){audit.ghosts[t]=(audit.ghosts[t]||0)+ghost;if(audit.examples.length<3)audit.examples.push([k,name,i,ghost]);}
    }
   }
  }
  field.contactMasks=audit;
  check(audit.frames>=6000&&!Object.keys(audit.ghosts).length&&!Object.keys(audit.clipped).length&&!Object.keys(audit.different).length,'pixel alignment');
 }
 field.ok=field.errors.length===0;
 return {captures,field};
}
