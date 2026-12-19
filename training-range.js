import {groundVehicleHitVolumes} from './ground-vehicle-collision.js';
import {infantrySpritePose} from './infantry-silhouette.js';
import {createArmoredSupport} from './tactical-support.js';
import {supportFaction} from './faction-support.js';

export function initializeTrainingRange(game){
 const x=game.width/2,z=game.depth/2;
 game.covers.length=0;
 game.covers.push({id:'training-wall',type:'terrain',battlefieldKind:'building',terrainSolid:true,indestructible:true,blocksProjectiles:true,
  x:x+360,z:z+215,w:92,d:144,h:110});
 const trainee=game.spawnUnit(0,{kind:'tank',x:x-720,z});
 trainee.remote.cooldown=Infinity;
 game.spawnUnit(0,{x:x-620,z:z-205,weapon:game.config.weapon});
 const ifv=createArmoredSupport(game,0,x-640,z+235,supportFaction(game,0),{});
 Object.assign(ifv,{x:x-640,z:z+235,deploymentComplete:true,phase:'stationed',entryVolleyRemaining:0,deployTarget:null,trainingParked:true});
 game.supports.push(ifv);
 const targets=[
  game.spawnUnit(1,{kind:'tank',x:x+270,z}),
  game.spawnUnit(1,{x:x+210,z:z-190,weapon:'AK'}),
  game.spawnUnit(1,{x:x+520,z:z+215,supportRole:'heavy'}),
 ];
 for(const unit of targets)unit.trainingDummy=true;
 game.training={diagnostics:true,targets,lastContact:null,lastDamage:null};
 game.state.support.points[0]=3000;
 game.control(trainee);
}

export function updateTrainingDummy(game,unit){
 if(!unit.trainingDummy||unit.hp>15)return;
 unit.trainingRecoverAt??=game.time+2;
 if(game.time<unit.trainingRecoverAt)return;
 delete unit.trainingRecoverAt;
 delete unit.wreckVisualAge;
 delete unit.destroyed;
 delete unit.deathAt;
 const wreck=game.armorWrecks.indexOf(unit);
 if(wreck>=0)game.armorWrecks.splice(wreck,1);
 delete unit.burning;
 game.incendiaryBurning.delete(unit);
 delete unit.casualty;delete unit.toss;
 Object.assign(unit,{hp:unit.maxHp,state:'idle',bleedTime:0,downTime:0,deadTime:0,h:0,velocity:{x:0,z:0,h:0}});
 game.setAnim(unit,'idle');
}

export function recordTrainingDamage(game,attacker,target,kind,damage,direct){
 if(!game.training||!target.trainingDummy||!attacker||attacker.team===target.team||!(damage>0))return;
 const previous=game.training.lastDamage;
 if(previous?.time===game.time&&previous.direct&&!direct)return;
 game.training.lastDamage={kind,damage,direct,time:game.time};
}

function drawMask(r,unit,mask,scaleX,scaleY,facing){
 const origin=r.project(unit),sx=origin.scale*scaleX,sy=origin.scale*scaleY;
 for(const [row,spans] of mask.rows.entries()){
  for(let i=0;i<spans.length;i+=2){
   const left=facing>0?spans[i]:-spans[i+1];
   r.rect(origin.x+left*sx,origin.y+(mask.top+row)*sy,(spans[i+1]-spans[i])*sx,sy,'#7ffacb56');
  }
 }
}

export function drawTrainingVolumes(r){
 const training=r.game.training;
 if(!training?.diagnostics)return;
 for(const unit of training.targets){
  if(unit.hp<=0||unit.state==='wounded')continue;
  if(unit.kind==='tank'){
   for(const volume of groundVehicleHitVolumes(unit,r.game.depth)){
    const points=volume.contour.map(point=>r.project(point.x,unit.z,point.h));
    r.poly(points,'#8aefbf31');
    for(let i=0;i<points.length;i++)r.line(points[i],points[(i+1)%points.length],'#8aefbf',1.5);
   }
  }else{
   const pose=infantrySpritePose(unit,r.game.time,r.game.faction(unit.team),r.game.depth,false);
   if(pose?.silhouette)drawMask(r,unit,pose.silhouette,pose.scaleX,pose.scaleY,pose.facing);
  }
 }
 const contact=training.lastContact;
 if(!contact||r.game.time-contact.time>1.25)return;
 const p=r.project(contact.point),color=contact.outcome==='miss'?'#d0b477':'#9dead2';
 r.line({x:p.x-5,y:p.y},{x:p.x+5,y:p.y},color,2);
 r.line({x:p.x,y:p.y-5},{x:p.x,y:p.y+5},color,2);
}
