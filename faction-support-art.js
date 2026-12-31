import {vehicleLight,fireLight,flashLight,sparkLight,overlappingEffect,distantDetail} from './battle-lighting.js';
import {drawLeviathan} from './ultimate-ground-art.js';
import {vehicleGunPose,abramsGunPose} from './vehicle-art.js';
import {BMPT_AUTOCANNON_MOUNTS,TANK_SIZE_FACTOR,tankSizeFactor,ZBL_SIZE_FACTOR} from './vehicle-aim.js';
import {drawTankSideProfile} from './tank-side-art.js';
import {drawIfvSideProfile} from './ifv-side-art.js';
import {drawA10,drawA10Shadow,drawWz10} from './aircraft-art.js';
import {drawPacificGroundArtwork} from './pacific-ground-art.js';
import {drawRedTruck,drawReferenceGroundArtwork,referenceWeaponPose} from './reference-vehicle-art.js';
import {bannerVehicleSize} from './banner-vehicles.js';
import {aircraftMuzzle} from './air-support.js';
import {drawF4E,drawIncendiaryAirstrike,drawIncendiaryShadow} from './incendiary-art.js';
import {drawReferenceAircraft,drawReferenceAircraftShadow} from './reference-aircraft-art.js';
import {FIXED_WING_SIZE_MULTIPLIER,RAFALE_SIZE_MULTIPLIER,SU25_SIZE_MULTIPLIER,TYPHOON_SIZE_MULTIPLIER} from './reference-aircraft-layout.js';
import {ARMOR_WRECK_DURATION,ARMOR_WRECK_EFFECT_DURATION,remainsOpacity} from './engine.js';

const TEAM_MARK=['#78c5d5','#e6a273'];
const INK='#18292c';
const SILHOUETTE='#101a1b';
const GLASS='#3b696e';
const GLINT='#abd1c7';
const WRECK_FULL_FIRE_SECONDS=6;
const WRECK_FIRE_END_SECONDS=10;
const WRECK_FLASH_SECONDS=.47;
const WRECK_BLAST_SECONDS=2.8;
const ARMOR_FRAGMENT_COLORS=['#615a4b','#736953','#4d5048','#878273'];
const clamp01=n=>Math.max(0,Math.min(1,n));
const side=(points,sign,drop=0)=>points.map(([x,y])=>[x,y*sign+drop]);

function face(c,points,color,outlined=false){
 c.fillStyle=color;c.beginPath();
 for(const [index,[x,y]] of points.entries()){
  if(index)c.lineTo(Math.round(x),Math.round(y));
  else c.moveTo(Math.round(x),Math.round(y));
 }
 c.closePath();c.fill();
 if(outlined){c.strokeStyle=SILHOUETTE;c.lineWidth=2;c.lineJoin='bevel';c.stroke();}
}

function tile(c,x,y,w,h,color){
 c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
}

function deckPlate(c,x,y,w,h,light,shade,paint){
 tile(c,x,y,w,h,SILHOUETTE);
 tile(c,x+1,y+1,w-2,h-2,paint);
 tile(c,x+2,y+1,w-4,1,light);
 tile(c,x+2,y+h-2,w-4,1,shade);
 for(const dx of [2,w-3])tile(c,x+dx,y+2,1,1,SILHOUETTE);
}

const ground={
 bb:{armor:{model:'Hyena',wheels:2,vent:-46},tank:{model:'T-62',wheels:5,vent:-66}},
 us:{armor:{model:'Bradley',wheels:6,vent:-64},tank:{model:'Abrams',wheels:7,vent:-70}},
 ru:{armor:{model:'BMPT',wheels:6,vent:-68},tank:{model:'T-90M',wheels:6,vent:-68}},
 eu:{armor:{model:'CV90',wheels:7,vent:-66},tank:{model:'Leopard 2',wheels:7,vent:-71}},
 wp:{armor:{model:'ZBL',wheels:4,vent:-58},tank:{model:'ZTZ100',wheels:6,vent:-67}},
};
export {TANK_SIZE_FACTOR};
export const ARMORED_SIZE_FACTOR=.94;

function bmptGunPoses(r,v){
 return BMPT_AUTOCANNON_MOUNTS.map(({zOffset,muzzleHeight,muzzleForward},i)=>{
  const cannon=v.autocannons?.[i]??{...v.cannon,x:v.x,z:v.z+zOffset,muzzleHeight,muzzleForward};
  return vehicleGunPose(r,{...v,cannon,lastCannonShotAt:cannon.lastShotAt},'cannon');
 });
}

function drawGround(r,v,profile,tank){
 const sizeFactor=tank?tankSizeFactor(v.supportFaction):ARMORED_SIZE_FACTOR*(profile.model==='ZBL'?ZBL_SIZE_FACTOR:bannerVehicleSize(profile.model));
 const p=r.project(v.x,v.z),scale=p.scale*2.4*sizeFactor,facing=v.direction||(v.team?-1:1);
 const dead=!!v.destroyed||v.hp<=0||v.state==='death',health=v.maxHp>0?Math.max(0,Math.min(1,v.hp/v.maxHp)):1;
 const rawStep=Math.floor((v.trackDistance??0)/10)%8,upperTrackStep=(rawStep+8)%8;
 const referenceSource=(v.referenceGroundModel||v.referencePreview)&&r.assets?.referenceGroundSources?.[profile.model];
 const registered=referenceSource?(tank&&v.kind!=='tank'?{...v,kind:'tank'}:v):null;
 const pose=registered?(_r,_v,slot)=>referenceWeaponPose(r,registered,profile.model,slot==='remote'||slot==='mg'?'roof':slot,slot==='mg'?v.machineGun:v[slot]):
  tank?abramsGunPose:vehicleGunPose;
 const autocannons=profile.model==='BMPT'?(registered?v.autocannons?.map(actor=>referenceWeaponPose(r,registered,profile.model,'cannon',actor))??[pose(r,v,'cannon')]:bmptGunPoses(r,v)):null;
 const cannon=v.bannerTruck?{facing}:autocannons?.[0]??pose(r,v,'cannon');
 const roof=tank?pose(r,v,'remote'):v.machineGun?pose(r,v,'mg'):null;
 const coax=tank?pose(r,v,'coax'):null;
 const drawProfile=tank?drawTankSideProfile:drawIfvSideProfile;
 const wreckAge=dead&&Number.isFinite(v.wreckVisualAge)?Math.max(0,v.wreckVisualAge):null;
 const wreckOpacity=wreckAge===null?1:remainsOpacity(wreckAge,ARMOR_WRECK_DURATION),c=r.ctx;
 if(wreckOpacity>0&&wreckOpacity<1){c.save();c.globalAlpha=wreckOpacity;}
 const originalSource=v.supportFaction==='wp'&&r.assets?.pacificVehicleSources?.[profile.model];
 const draw=v.bannerTruck?surface=>drawRedTruck(surface,v,dead,health)
  :referenceSource?surface=>drawReferenceGroundArtwork(surface,registered,profile.model,cannon,coax,roof,dead,health)
  :originalSource?surface=>drawPacificGroundArtwork(surface,v,profile.model,cannon,coax,roof,dead)
  :surface=>drawProfile(surface,v,{model:profile.model,cannon,coax,autocannons,roof,facing,dead,health,scale,upperTrackStep});
 const appearance=wreckOpacity?(r.outlinedUnitArt?r.outlinedUnitArt(v,draw,true):draw(r)):null;
 if(wreckOpacity>0&&wreckOpacity<1)c.restore();
 const effectScale=appearance?.visualScale??sizeFactor;
 if(!dead)vehicleLight(r,v,profile.model);
 const damageEffects={wreckAge,wreckOpacity,burning:false,fireOpacity:0,smokeOpacity:0,smokePuffs:0,blast:false,flashOpacity:0,sparks:0,fragments:0,airborneFragments:0,groundedFragments:0};
 if(health<.35||dead)drawVehicleDamageEffects(r,v,profile,facing,effectScale,dead,health,tank,damageEffects);
 const meta={...appearance,...(referenceSource?{visualScale:profile.model==='Bradley'?.8836:sizeFactor}:{}),sizeFactor,model:profile.model,cannon,turret:{facing:cannon.facing,angle:0,recoil:0},roadWheels:profile.wheels,
  trackStep:(8-upperTrackStep)%8,upperTrackStep,damageState:dead?'destroyed':health<.35?'critical':health<.65?'damaged':'healthy',healthFraction:health,damageEffects};
 if(tank)return {...meta,coax,remote:roof};
 if(autocannons)return {...meta,autocannons};
 return {...meta,mg:roof};
}

function armorSmokePuff(r,p,size,tone,alpha){
 if(alpha<.6&&overlappingEffect(r,p,5,Math.max(5,Math.min(26,size*.43))))return;
 const c=r.ctx;
 c.globalAlpha=alpha;
 r.rect(p.x-size*.41,p.y-size*.38,size*.80,size*.79,'#101213');
 r.rect(p.x-size*.53,p.y-size*.17,size*.98,size*.47,'#101213');
 if(r.effectParticleStep?.()===2)return;
 r.rect(p.x-size*.28,p.y-size*.48,size*.53,size*.95,'#131416');
 c.globalAlpha=alpha*.54;
 r.rect(p.x-size*.37,p.y-size*.27,size*.56,size*.49,tone);
 r.rect(p.x-size*.44,p.y-size*.04,size*.22,size*.26,tone);
}

export function drawArmorDamageSmoke(r,e){
 const age=e.duration-e.life;
 if(age<0||e.life<=0)return;
 const seed=e.seed??0,progress=age/e.duration;
 const x=e.x+age*(15+seed%11*1.7)+age*age*4;
 const z=e.z+age*(seed%9-4)*2;
 const h=e.h+age*(59+seed%7*4);
 const p=r.project(x,z,h),size=(26+seed%13+progress*34)*p.scale;
 if(p.x<-size||p.x>r.width+size||p.y<-size||p.y>r.height+size)return;
 if(r.massBattle&&age>.38&&overlappingEffect(r,p,15,Math.max(8,size*.52)))return;
 const alpha=.79*(1-progress)**1.22;
 r.ctx.save();
 armorSmokePuff(r,p,size,seed%2?'#272629':'#222426',alpha);
 r.ctx.restore();
 return {x,z,h,size,alpha};
}

function armorBurningVent(r,x,z,time,visualScale,strength,index){
 const c=r.ctx,base=r.project(x,z,35*visualScale),s=base.scale*visualScale;
 const step=Math.floor(time*15+index*9)%4,offset=step<2?-2:2;
 if(overlappingEffect(r,base,6,14))return;
 fireLight(r,base,37*s,strength,time+index);
 c.globalAlpha=strength;
 r.rect(base.x-12*s,base.y-9*s,24*s,9*s,'#713120');
 r.rect(base.x-9*s,base.y-14*s,19*s,12*s,'#a74223');
 r.rect(base.x-5*s,base.y-(24+step*2)*s,13*s,(20+step*2)*s,'#cf5929');
 r.rect(base.x+offset*s,base.y-(20+step*2)*s,6*s,(17+step*2)*s,'#f1923b');
 r.rect(base.x-3*s,base.y-11*s,8*s,7*s,'#faca66');
 const stride=distantDetail(r,base)?3:1;
 for(let i=0;i<5;i+=stride){
  const age=(time*1.34+i*.21+index*.19)%1;
  const ember=r.project(x+(i-2)*age*18,z+((i%3)-1)*age*12,(40+age*(58+i*5))*visualScale);
  c.globalAlpha=strength*(1-age)*.9;
  r.rect(ember.x,ember.y,(i%2+1)*s,2*s,i%2?'#e78136':'#fed179');
 }
}

function armorFragmentPose(age,index){
 const speed=105+(index*53)%191,velocity=132+(index*39)%163;
 const gravity=550,startHeight=35+index%5*10;
 const landing=(velocity+Math.sqrt(velocity*velocity+2*gravity*startHeight))/gravity;
 const bounceVelocity=(gravity*landing-velocity)*(.22+(index%3)*.04);
 const settledAt=landing+2*bounceVelocity/gravity;
 const after=Math.max(0,age-landing),bounceTime=Math.min(age,settledAt)-landing;
 const firstHeight=startHeight+velocity*age-gravity*age*age*.5;
 const bounceHeight=bounceVelocity*bounceTime-gravity*bounceTime*bounceTime*.5;
 const settledTime=Math.max(0,age-settledAt);
 const slide=Math.max(0,1-Math.exp(-settledTime*7));
 return {
  height:Math.max(0,age<landing?firstHeight:bounceHeight),
  travel:speed*(Math.min(age,landing)+Math.min(after,settledAt-landing)*.46+slide*.065),
  tumble:Math.min(age,landing)+Math.min(after,settledAt-landing)*.65+slide*.10,
  settled:age>=settledAt,
 };
}

function drawArmorFragment(r,v,visualScale,age,index,angle,weight,report){
 const pose=armorFragmentPose(age,index),c=r.ctx;
 const x=v.x+Math.cos(angle)*pose.travel*weight*visualScale,z=v.z+Math.sin(angle)*pose.travel*weight*visualScale;
 const ground=r.project(x,z),pos=r.project(x,z,pose.height*visualScale),p=pos.scale*visualScale;
 const opacity=clamp01((WRECK_BLAST_SECONDS-age)/.65),w=10+index%5*3,h=6+index%3*3;
 c.globalAlpha=opacity*(pose.settled?.64:.48/(1+pose.height*.007));
 r.rect(ground.x-w*p*.46,ground.y,w*p*.92,Math.max(1,p*2),INK);
 c.save();c.translate(pos.x,pos.y);c.rotate(angle+pose.tumble*(index%2?-9:8));c.scale(p,p);
 c.globalAlpha=opacity;
 const left=-Math.floor(w/2),top=-Math.floor(h/2);
 face(c,[[left,top+2],[left+3,top],[left+w-1,top+1],[left+w,top+h-2],[left+w-4,top+h],[left+1,top+h-1]],'#262725');
 face(c,[[left+2,top+2],[left+4,top+1],[left+w-2,top+2],[left+w-2,top+h-3],[left+w-5,top+h-1],[left+2,top+h-2]],ARMOR_FRAGMENT_COLORS[index%ARMOR_FRAGMENT_COLORS.length]);
 tile(c,left+4,top+1,w-7,1,'#b0a083');tile(c,left+2,top+h-2,w-5,1,'#3f3b32');
 tile(c,left+w-5,top+3,2,2,'#302e2b');
 if(!pose.settled&&age<.9){
  c.globalAlpha=opacity*(1-age/.9);tile(c,left+2,top+3,3,2,'#ec8b44');
 }
 c.restore();
 report.fragments++;
 if(pose.settled)report.groundedFragments++;else report.airborneFragments++;
}

function drawArmorDestruction(r,v,visualScale,age,tank,report){
 const c=r.ctx,ground=r.project(v.x,v.z),s=ground.scale*visualScale;
 const particleStep=r.effectParticleStep?.()??1;
 const seed=(Number(v.id)||0)*.67,weight=tank?1.13:1;
 const flash=clamp01(1-age/WRECK_FLASH_SECONDS),radius=(61+age*164)*weight*s;
 report.flashOpacity=flash;
 if(flash>0){
  const blast=r.project(v.x,v.z,(56+age*86)*visualScale);
  flashLight(r,'blastLight',blast,172*visualScale,flash);
  for(let i=0;i<13;i++){
   const angle=i*2.399+seed,spread=radius*(.27+(i%3)*.20),size=radius*(.52+(i%2)*.16);
   const x=blast.x+Math.cos(angle)*spread,y=blast.y+Math.sin(angle)*spread*.7;
   c.globalAlpha=flash*(.78+i%3*.08);
   r.rect(x-size*.53,y-size*.32,size*1.06,size*.62,i%2?'#b73d22':'#ed6325');
   r.rect(x-size*.32,y-size*.47,size*.66,size*.91,i%2?'#f0802c':'#ffaa39');
   c.globalAlpha=flash;
   r.rect(x-size*.25,y-size*.31,size*.5,size*.59,i%2?'#ffce69':'#fff0b2');
  }
  c.globalAlpha=flash;
  r.rect(blast.x-radius*.47,blast.y-radius*.15,radius*.98,radius*.33,'#fff7d9');
  r.rect(blast.x-radius*.22,blast.y-radius*.44,radius*.45,radius*.85,'#fff7d9');
  r.rect(blast.x-radius*.28,blast.y-radius*.23,radius*.60,radius*.48,'#ffffed');
 }
 const wave=clamp01(1-age/.67);
 if(wave>0){
  for(let i=0;i<22;i+=particleStep){
   const angle=i*Math.PI*2/22,dist=(38+age*315)*weight*visualScale;
   const dust=r.project(v.x+Math.cos(angle)*dist,v.z+Math.sin(angle)*dist);
   c.globalAlpha=wave*.52;r.rect(dust.x-12*s,dust.y-2*s,(17+i%3*5)*s,6*s,i%2?'#9e7150':'#ce9564');
   c.globalAlpha=wave*.89;r.rect(dust.x-4*s,dust.y-3*s,(7+i%3*2)*s,2*s,'#ffd492');
  }
 }
 for(let i=0;i<18;i+=particleStep)drawArmorFragment(r,v,visualScale,age,i,i*2.399963+seed,weight,report);
 for(let i=0;i<36;i++){
  const ttl=.38+i%9*.085;
  if(age>=ttl)continue;
  const angle=i*2.399963+seed+.8,travel=(144+(i*39)%211)*age*weight*visualScale;
  const altitude=Math.max(0,54+age*(136+i%7*58)-age*age*153);
  const pos=r.project(v.x+Math.cos(angle)*travel,v.z+Math.sin(angle)*travel,(altitude+i%4*5)*visualScale),p=pos.scale*visualScale;
  const size=(i%3+1.6)*p;
  c.globalAlpha=clamp01((ttl-age)/.27);
  sparkLight(r,'blastLight',{x:pos.x-size*2.3*Math.cos(angle),y:pos.y-size*2.3*Math.sin(angle)},pos,p,c.globalAlpha,i);
  c.save();c.translate(pos.x,pos.y);c.rotate(angle);
  r.rect(-size*2.3,-size*.24,3.7*size,size*.66,i%2?'#ff9b42':'#f46b29');
  r.rect(0,-size*.27,1.85*size,size*.78,'#fff1bf');c.restore();
  report.sparks++;
 }
}

function drawVehicleDamageEffects(r,v,profile,facing,visualScale,dead,health,tank,report){
 const wreckAge=v.wreckEffectsAge??report.wreckAge;
 if(wreckAge!==null&&wreckAge>=ARMOR_WRECK_EFFECT_DURATION)return;
 const c=r.ctx,originX=v.x+profile.vent*facing*1.85*visualScale,time=wreckAge??r.game?.time??r.clock??0;
 const particleStep=r.effectParticleStep?.()??1;
 const vents=dead?[0,66]:health<.18?[0,55]:[0];
 const fireStrength=dead?(wreckAge===null?1:clamp01((WRECK_FIRE_END_SECONDS-wreckAge)/(WRECK_FIRE_END_SECONDS-WRECK_FULL_FIRE_SECONDS))):health<.18?.62:0;
 const smokeStrength=!dead?0:wreckAge!==null?clamp01((ARMOR_WRECK_EFFECT_DURATION-wreckAge)/(ARMOR_WRECK_EFFECT_DURATION-WRECK_FULL_FIRE_SECONDS)):1;
 const driftGrowth=1+(1-smokeStrength)*.46;
 report.fireOpacity=fireStrength;report.smokeOpacity=smokeStrength;
 report.burning=fireStrength>0;
 c.save();
 for(const [vent,offset] of vents.entries()){
  const x=originX+offset*facing;
  for(let i=0;dead&&i<10;i+=particleStep){
   const phase=(time*.43+i*.125+vent*.19)%1,drift=facing*(i%3-1)*12*phase+phase*phase*54;
   const puff=r.project(x+drift*visualScale*driftGrowth,v.z+(i%3-1)*7,(35+phase*231*driftGrowth)*visualScale);
   const size=(24+phase*53)*puff.scale*visualScale*driftGrowth;
   const alpha=(1-phase*.84)*.86*smokeStrength;
   armorSmokePuff(r,puff,size,i%2?'#262326':'#222427',alpha);
   report.smokePuffs++;
  }
  if(report.burning)armorBurningVent(r,x,v.z,time,visualScale,fireStrength,vent);
 }
 if(!v.bannerTruck&&wreckAge!==null&&wreckAge<WRECK_BLAST_SECONDS){
  report.blast=true;drawArmorDestruction(r,v,visualScale,wreckAge,tank,report);
 }
 c.restore();
}

export function drawFactionBradley(r,v){
 if(v.bannerTruck)return drawGround(r,v,{model:'RedTruck',wheels:3,vent:-24},false);
 return drawGround(r,v,(ground[v.supportFaction]??ground.us).armor,false);
}

export function drawFactionTank(r,v){
 if(v.ultimateKind==='leviathan')return drawLeviathan(r,v);
 return drawGround(r,v,(ground[v.supportFaction]??ground.us).tank,true);
}

export {drawFactionTransport} from './transport-art.js';

const air={
 ru:{
  a10:{model:'Su-25',sizeMultiplier:SU25_SIZE_MULTIPLIER,paint:['#3a4944','#64735a','#99a57d','#ccd2a7'],wing:[[16,11],[11,36],[1,63],[-8,83],[-25,83],[-26,64],[-27,37],[-25,11]],
   tail:[[-52,8],[-64,24],[-69,36],[-82,34],[-78,15],[-72,8]],
   body:[[-71,-8],[-48,-13],[9,-14],[37,-10],[59,-6],[69,-3],[71,1],[66,5],[52,7],[29,12],[-42,13],[-71,8]],
   nose:71,engine:[-58,22,48],finCount:1,canopy:'single',wingStyle:'swept',livery:'field'},
  incendiary:{model:'Su-34',paint:['#354e61','#527583','#8facae','#c5dace'],wing:[[27,11],[6,34],[-23,66],[-36,78],[-49,76],[-47,44],[-39,20],[-30,11]],
   tail:[[-57,10],[-74,31],[-86,42],[-91,40],[-84,18],[-79,9]],
   body:[[-89,-11],[-72,-17],[-24,-18],[7,-19],[36,-16],[62,-12],[79,-8],[92,-5],[96,-2],[96,3],[91,6],[77,10],[61,13],[31,17],[-24,18],[-70,17],[-88,11]],
   nose:96,engine:[-85,12,56],finCount:2,canopy:'wide',wingStyle:'swept',livery:'blue',canards:[[38,10],[20,27],[9,29],[12,20],[24,11]]},
 },
 eu:{
  a10:{model:'Typhoon',sizeMultiplier:TYPHOON_SIZE_MULTIPLIER,paint:['#45575c','#7a8687','#a8b1a7','#d9dfcb'],wing:[[22,9],[11,26],[-18,55],[-45,80],[-56,77],[-59,62],[-63,29],[-65,9]],
   tail:[],body:[[-65,-12],[-49,-15],[13,-12],[38,-8],[61,-4],[71,1],[61,5],[36,10],[-46,15],[-65,12]],
   nose:71,engine:[-61,8,36],finCount:1,canopy:'single',wingStyle:'delta',livery:'light',canards:[[43,8],[27,28],[17,28],[15,20],[25,10]]},
  incendiary:{model:'Rafale',sizeMultiplier:RAFALE_SIZE_MULTIPLIER,paint:['#3c515a','#647d86','#9eafb2','#d3dcd2'],wing:[[25,10],[11,21],[-12,45],[-36,72],[-49,71],[-56,53],[-61,24],[-60,9]],
   tail:[],body:[[-86,-11],[-67,-15],[2,-17],[30,-13],[49,-10],[69,-6],[85,-3],[92,1],[83,5],[55,10],[35,13],[4,17],[-66,15],[-86,11]],
   nose:92,engine:[-85,8,42],finCount:1,canopy:'single',wingStyle:'delta',livery:'slate',canards:[[37,10],[21,30],[9,32],[9,24],[15,16],[26,10]]},
 },
};

function airFaces(profile){
 const pieces=[profile.body];
 for(const sign of [-1,1]){
  pieces.push(side(profile.wing,sign));
  if(profile.tail.length)pieces.push(side(profile.tail,sign));
  if(profile.canards)pieces.push(side(profile.canards,sign));
 }
 return pieces;
}

function drawWing(c,profile,sign,mark){
 const [shadow,paint,light,highlight]=profile.paint,plan=profile.wing;
 const shape=side(plan,sign),tip=plan[3],root=plan.at(-1);
 const edge=([x,y],delta)=>[x,y+delta];
 face(c,side(plan,sign,6),INK);
 face(c,[...shape.slice(3),...side(plan.slice(3).reverse(),sign,5)],shadow);
 face(c,shape,sign<0?paint:light,true);
 const rim=plan.slice(0,4);
 face(c,side([...rim,...rim.slice().reverse().map(([x,y])=>[x-3,y])],sign),highlight);
 face(c,side([plan[0],plan[1],[tip[0]-9,tip[1]-12],[root[0]+8,root[1]+3]],sign),paint);
 const flapRoot=[root[0]+4,root[1]+4],flapOuter=[plan[4][0]+4,plan[4][1]-6];
 face(c,side([plan[4],plan[5],plan[6],flapRoot,flapOuter],sign),shadow);
 face(c,side([flapRoot,flapOuter,edge(flapOuter,-3),edge(flapRoot,3)],sign),paint);
 const [rootX,rootY]=root,[panelX,panelY]=plan[2];
 face(c,side([[rootX+12,rootY+3],[rootX+16,rootY+8],[panelX-8,panelY-9],
  [panelX-14,panelY-7],[rootX+9,rootY+16],[rootX+6,rootY+10]],sign),sign<0?shadow:paint);
 face(c,side([[rootX+11,rootY+14],[rootX+17,rootY+22],[panelX-9,panelY-2],
  [panelX-13,panelY+1],[rootX+11,rootY+24],[rootX+9,rootY+21]],sign),sign<0?paint:light);
 const inner=plan[1],panel=plan[2];
 face(c,side([[inner[0]-7,inner[1]+2],[panel[0]-9,panel[1]-2],[tip[0]-8,tip[1]-7],
  [tip[0]-11,tip[1]-9],[panel[0]-11,panel[1]-4],[inner[0]-8,inner[1]]],sign),paint);
 for(const [x,y] of [[inner[0]-10,inner[1]+4],[panel[0]-12,panel[1]+1],[tip[0]-10,tip[1]-5]]){
  tile(c,x,sign*y-1,3,1,shadow);tile(c,x,sign*y,2,1,highlight);
 }
 for(const f of [.23,.42,.61,.79]){
  const x=Math.round(flapRoot[0]+(flapOuter[0]-flapRoot[0])*f),y=sign*(flapRoot[1]+(flapOuter[1]-flapRoot[1])*f);
  tile(c,x,y,5,1,INK);tile(c,x+1,y+1,3,1,light);
 }
 if(profile.livery==='field'){
  face(c,side([[inner[0]-6,inner[1]+3],[panel[0]-3,panel[1]-3],[panel[0]-12,panel[1]+4],[inner[0]-12,inner[1]+2]],sign),'#767452');
  face(c,side([[panel[0]-9,panel[1]+4],[tip[0]-3,tip[1]-4],[tip[0]-8,tip[1]-3],[panel[0]-13,panel[1]+7]],sign),'#535e49');
 }else if(profile.livery==='blue'){
  face(c,side([[inner[0]-8,inner[1]+3],[panel[0]-6,panel[1]],[panel[0]-13,panel[1]+4],[inner[0]-14,inner[1]+5]],sign),'#596b78');
  face(c,side([[panel[0]-9,panel[1]+4],[tip[0]-5,tip[1]-4],[tip[0]-10,tip[1]-4],[panel[0]-13,panel[1]+2]],sign),'#6b8c96');
 }else{
  const d=profile.livery==='light'?4:8;
  face(c,side([[inner[0]-d,inner[1]+1],[panelX-6,panelY-2],[panelX-17,panelY+4],
   [inner[0]-d-8,inner[1]+5]],sign),sign<0?shadow:paint);
  face(c,side([[panelX-11,panelY-1],[panelX-7,panelY-2],[tip[0]-7,tip[1]-7],[tip[0]-12,tip[1]-8]],sign),sign<0?light:highlight);
 }
 for(const [x,y] of [[rootX+9,rootY+12],[rootX+14,rootY+17],[panelX-11,panelY-5]]){
  tile(c,x,sign*y,6,2,shadow);tile(c,x+1,sign*y,4,1,highlight);
 }
 const bayX=panelX-23,bayY=sign*(panelY-7)-2;
 deckPlate(c,bayX,bayY,11,6,highlight,shadow,paint);
 tile(c,bayX+4,bayY+3,3,1,shadow);
 for(const f of [.28,.48,.68,.85]){
  const x=flapRoot[0]+(flapOuter[0]-flapRoot[0])*f-5,y=sign*(flapRoot[1]+(flapOuter[1]-flapRoot[1])*f)-2;
  tile(c,x,y,2,1,shadow);tile(c,x+2,y,1,1,highlight);
 }
 tile(c,tip[0]-8,sign*(tip[1]-6)-1,6,2,mark);
 tile(c,tip[0]-10,sign*(tip[1]-3)-1,3,2,sign<0?'#c67e68':'#80c6a7');tile(c,tip[0]-9,sign*(tip[1]-3)-1,1,1,highlight);
}

function drawAirExhaust(c,profile,sign){
 const [shadow,paint,light,highlight]=profile.paint,[back,offset,length]=profile.engine,front=back+length,y=sign*offset;
 const high=profile.livery==='field'?9:7,low=profile.livery==='field'?9:7;
 const points=[[back-3,y-5],[back+9,y-high],[front-12,y-high+1],[front,y-2],[front-5,y+4],[back+12,y+low],[back-3,y+5]];
 face(c,points.map(([x,p])=>[x,p+3]),INK);face(c,points,paint,true);
 face(c,[[back+4,y-4],[back+11,y-high+1],[front-12,y-high+2],[front-5,y-2],[front-13,y],[back+5,y]],light);
 face(c,[[back+4,y],[front-13,y],[front-3,y-2],[front-7,y+3],[back+10,y+low-1],[back+4,y+4]],shadow);
 face(c,[[back+9,y-high+2],[back+20,y-high+1],[front-12,y-high+3],[front-17,y-high+3],[back+10,y-high+3]],highlight);
 tile(c,back-4,y-5,8,11,'#25353b');tile(c,back-3,y-3,4,7,'#141e27');
 tile(c,back-2,y-4,4,1,'#919486');tile(c,back-1,y+3,4,1,'#778179');
 for(const x of [back+5,back+8,back+12]){tile(c,x,y-high+3,1,high+2,INK);tile(c,x+1,y-high+3,1,high-1,light);}
 for(const x of [back+18,back+24,front-12]){tile(c,x,y-1,1,5,shadow);tile(c,x+1,y-2,2,1,highlight);}
 for(const [i,x] of [back+16,back+20,back+24].entries()){
  tile(c,x,y+3+i%2,2,2,SILHOUETTE);tile(c,x,y+5+i%2,2,1,light);
 }
 if(profile.livery==='field'){
  // Oval, raised intakes are a characteristic feature of the Su-25 silhouette.
  face(c,[[front-8,y-4],[front-1,y-4],[front+3,y-2],[front+2,y+3],[front-1,y+5],[front-8,y+4]],shadow);
  face(c,[[front-5,y-3],[front,y-3],[front+2,y-1],[front,y+3],[front-5,y+3]],INK);
  tile(c,front-3,y-3,3,1,highlight);tile(c,front-1,y+2,2,1,light);
 }
}

function drawAirIntake(c,profile,sign){
 const [shadow,paint,light,highlight]=profile.paint;
 if(profile.livery==='field')return;
 if(profile.livery==='light'){
  // The Typhoon's paired troughs sit under the pointed upper forebody.
  const x=13,y=sign*7;
  face(c,[[x-12,y+3],[x+15,y+4],[x+21,y+9],[x+15,y+15],[x-9,y+13]],INK);
  face(c,[[x-10,y+4],[x+14,y+5],[x+18,y+9],[x+14,y+12],[x-9,y+11]],shadow);
  face(c,[[x-9,y+4],[x+14,y+5],[x+18,y+9],[x+11,y+7],[x-8,y+6]],highlight);
  tile(c,x+10,y+8,6,3,INK);tile(c,x+7,y+7,2,4,light);
  return;
 }
 // Raised shoulders produce visible intake lips beside the nacelle roots.
 const x=profile.nose-(profile.livery==='blue'?54:58);
 const panel=[[x,11],[x-6,17],[x-21,20],[x-28,15],[x-20,9]];
 face(c,side(panel,sign,3),INK);face(c,side(panel,sign),shadow);
 face(c,side([[x,11],[x-6,17],[x-10,16],[x-5,10]],sign),light);
 face(c,side([[x-9,13],[x-11,17],[x-20,17],[x-23,14],[x-19,11]],sign),INK);
 tile(c,x-19,sign*12-1,7,2,paint);tile(c,x-13,sign*13-1,4,1,highlight);
 for(const v of [x-20,x-23,x-26])tile(c,v,sign*15-1,1,3,shadow);
}

function drawAirCanopy(c,profile){
 const [shadow,paint,light,highlight]=profile.paint,n=profile.nose;
 const wide=profile.canopy==='wide',start=n-(wide?61:55),end=n-25;
 const y=wide?-16:-13;
 face(c,[[start,-3],[start+6,y],[end-8,y],[end,-8],[end,2],[end-8,8],[start+3,6]],INK);
 face(c,[[start+3,-5],[start+8,y+2],[end-10,y+2],[end-3,-7],[end-8,-4],[start+6,-2]],GLINT);
 face(c,[[start+5,-2],[end-8,-4],[end-3,-7],[end-2,1],[end-9,5],[start+5,3]],GLASS);
 face(c,[[start+7,0],[end-7,-2],[end-4,0],[end-10,4],[start+7,3]],'#25434c');
 tile(c,start+7,y+2,Math.max(3,end-start-19),2,'#d9e8d2');
 tile(c,start+5,5,Math.max(3,end-start-12),2,shadow);tile(c,end-8,7,7,1,highlight);
 if(wide){
  tile(c,start+8,-6,end-start-11,2,light);tile(c,start+10,-8,7,2,'#d8e4cb');tile(c,start+12,-1,6,2,'#8cb4af');
 }else{
  tile(c,end-9,-10,2,11,paint);tile(c,end-8,-9,1,3,highlight);
 }
}

function drawAirFrame(r,plane,profile,attack){
 if(!plane.visible)return null;
 const p=r.project(plane.x,plane.z,plane.h),s=p.scale*2*FIXED_WING_SIZE_MULTIPLIER*(profile.sizeMultiplier??1),c=r.ctx,facing=plane.direction||1,pitch=plane.pitch||0;
 const margin=110*s;
 if(!attack&&Number.isFinite(r.width)&&(p.x<-margin||p.x>r.width+margin||p.y<-margin||p.y>r.height+margin))return null;
 const palette=profile.paint,[shadow,paint,light,highlight]=palette,mark=TEAM_MARK[plane.team]||TEAM_MARK[0];
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.transform(facing*s*Math.cos(pitch),s*Math.sin(pitch),0,s*.68,0,0);
 if(plane.bank)c.rotate(plane.bank*.45);
 for(const sign of [-1,1]){
  if(profile.tail.length){
   const tail=profile.tail;
   face(c,side(tail,sign,5),INK);face(c,side(tail,sign),paint,true);
   face(c,side([tail[0],tail[1],tail[2],[tail[2][0]-4,tail[2][1]-1],tail[5]],sign),light);
   face(c,side([tail[2],tail[3],tail[4],tail[5],[tail[1][0]-5,tail[1][1]-3]],sign),shadow);
   tile(c,tail[5][0]+2,sign*(tail[5][1]+4),6,2,highlight);
  }
  drawWing(c,profile,sign,mark);
  if(profile.canards){
   const foreplane=profile.canards,[[x,y],[tipX,tipY]]=foreplane;
   face(c,side(foreplane,sign,5),INK);face(c,side(foreplane,sign),light,true);
   face(c,side([[x,y],[tipX,tipY],[tipX-3,tipY-2],[x-5,y+3]],sign),highlight);
   face(c,side([[tipX-3,tipY-1],foreplane[2],foreplane[3],[x-9,y+4]],sign),paint);
   tile(c,x-8,sign*(y+5)-1,2,2,shadow);
  }
 }
 face(c,profile.body.map(([x,y])=>[x-1,y+4]),INK);face(c,profile.body,paint,true);
 const back=profile.body[0][0],n=profile.nose;
 face(c,[[back,-6],[back+19,-11],[n-51,-9],[n-19,-5],[n-3,0],[n-32,1],[back+18,1]],light);
 face(c,[[back,0],[back+16,1],[n-16,3],[n-27,8],[n-61,12],[back+15,11]],shadow);
 face(c,[[back+14,-8],[back+34,-10],[n-56,-8],[n-48,-5],[back+35,-6],[back+14,-5]],highlight);
 face(c,[[back+8,6],[back+27,4],[n-53,6],[n-41,8],[back+43,9],[back+22,11]],paint);
 for(const x of [back+29,back+43,back+61,n-34]){
  tile(c,x,-6,1,12,shadow);tile(c,x+1,-6,1,2,highlight);tile(c,x+1,5,2,1,light);
 }
 for(const x of [back+22,back+26,back+30]){tile(c,x,3,2,5,shadow);tile(c,x,3,1,2,light);}
 for(const sign of [-1,1]){
  drawAirExhaust(c,profile,sign);
  drawAirIntake(c,profile,sign);
 }
 for(const y of profile.finCount===2?[-14,13]:[0]){
  const tall=profile.livery==='light'?6:0;
  face(c,[[back+2,y+6],[back+11,y-26-tall],[back+21,y-32-tall],[back+37,y-8],[back+44,y+5]],INK);
  face(c,[[back+5,y+2],[back+13,y-24-tall],[back+21,y-29-tall],[back+31,y-12],[back+41,y+4]],light);
  face(c,[[back+21,y-29-tall],[back+26,y-27-tall],[back+37,y-9],[back+44,y+4],[back+41,y+4],[back+31,y-12]],shadow);
  face(c,[[back+13,y-24-tall],[back+21,y-29-tall],[back+23,y-25-tall],[back+16,y-22-tall]],highlight);
  tile(c,back+15,y-20-tall,10,3,mark);tile(c,back+17,y-16-tall,6,1,paint);
  tile(c,back+25,y-9,6,1,shadow);tile(c,back+26,y-8,4,1,highlight);
 }
 drawAirCanopy(c,profile);
 for(const [x,y,w] of [[back+48,7,14],[n-35,5,10]]){
  deckPlate(c,x,y,w,5,light,shadow,paint);tile(c,x+4,y+3,w-8,1,highlight);
 }
 if(profile.livery==='blue'){
  face(c,[[n-27,-8],[n-14,-7],[n-3,-4],[n,0],[n-3,5],[n-14,7],[n-27,8]],shadow);
  face(c,[[n-24,-7],[n-14,-6],[n-4,-3],[n-3,0],[n-17,-1],[n-24,2]],paint);
  tile(c,n-13,-3,8,1,light);tile(c,n-28,-7,2,13,light);
 }else{
  face(c,[[n-24,-5],[n-11,-4],[n,1],[n-10,4],[n-25,5],[n-22,0]],shadow);
  face(c,[[n-22,-4],[n-11,-3],[n-3,0],[n-16,0],[n-22,2]],paint);
  tile(c,n-11,-1,8,2,light);tile(c,n-27,-5,2,10,highlight);
 }
 tile(c,n-68,6,10,2,mark);tile(c,n-64,3,2,7,mark);
 if(attack){
  const now=r.game?.time??0,cannonAge=now-(plane.lastCannonShotAt??-100),rocketAge=now-(plane.lastRocketShotAt??-100);
  tile(c,69,-1,3,4,INK);
  if(cannonAge>=0&&cannonAge<.055)tile(c,72,0,16,3,'#ffe5a0');
  for(const y of [-34,34]){
   const pod=[[5,y-3],[9,y-6],[21,y-6],[25,y-2],[25,y+3],[21,y+6],[8,y+5],[5,y+2]];
   face(c,pod.map(([x,v])=>[x,v+3]),INK);face(c,pod,shadow);
   face(c,[[7,y-3],[11,y-5],[21,y-5],[24,y-2],[20,y-1],[7,y-1]],light);
   face(c,[[7,y-1],[20,y-1],[24,y-2],[24,y+3],[19,y+4],[8,y+3]],paint);
   tile(c,22,y-3,3,7,highlight);tile(c,23,y-2,2,5,INK);
   tile(c,10,y-6,2,9,shadow);tile(c,11,y-5,1,3,highlight);
   if(rocketAge>=0&&rocketAge<.1&&((plane.rocketShots??1)-1)%2===(y>0?1:0))tile(c,25,y-1,13,3,'#ffe4a1');
  }
 }
 c.restore();
 const art={model:profile.model,canopies:profile.canopy==='wide'?2:1,volumetric:true,raisedCanopy:true,engineCount:2,exhausts:2,
  tailFinCount:profile.finCount,wingStyle:profile.wingStyle,wingThickness:5,wingPylons:attack?2:0,direction:facing,team:plane.team};
 if(!attack)return art;
 return {...art,nose:aircraftMuzzle(plane),rocketMounts:[aircraftMuzzle(plane,'rocket',0),aircraftMuzzle(plane,'rocket',1)],
  bounds:{x:p.x-75*s,y:p.y-62.5*s,w:150*s,h:125*s}};
}

function drawAirShadow(r,plane,profile){
 if(!plane.visible)return null;
 const c=r.ctx,p=r.project(plane.x,plane.z,0),scale=p.scale*2*FIXED_WING_SIZE_MULTIPLIER*(profile.sizeMultiplier??1),shapes=airFaces(profile);
 c.save();c.translate(r.snap(p.x),r.snap(p.y));c.scale((plane.direction||1)*scale,scale*.68);
 if(plane.bank)c.rotate(plane.bank*.45);
 c.globalAlpha=.13;c.fillStyle='#07171d';c.beginPath();
 for(const shape of shapes){
  for(const [index,[x,y]] of shape.entries()){
   if(index)c.lineTo(x,y);else c.moveTo(x,y);
  }
  c.closePath();
 }
 c.fill();c.restore();return {opacity:.13,parts:shapes.length};
}

const attackAirModel=plane=>plane.model??(plane.supportFaction==='ru'?'su25':plane.supportFaction==='eu'?'typhoon':'a10');
const incendiaryAirModel=plane=>plane.model??(plane.supportFaction==='ru'?'su34':plane.supportFaction==='eu'?'rafale':'f4e');

export function drawFactionA10(r,plane){
 const model=attackAirModel(plane);
 if(r.assets?.referenceAircraftSources?.[model])return drawReferenceAircraft(r,plane,model);
 const profile=air[plane.supportFaction]?.a10;
 return profile?drawAirFrame(r,plane,profile,true):drawA10(r,plane);
}

export function drawFactionA10Shadow(r,plane){
 const model=attackAirModel(plane);
 if(r.assets?.referenceAircraftSources?.[model])return drawReferenceAircraftShadow(r,plane,model);
 const profile=air[plane.supportFaction]?.a10;
 return profile?drawAirShadow(r,plane,profile):drawA10Shadow(r,plane);
}

export function drawFactionIncendiaryPlane(r,plane){
 if(plane?.supportFaction==='wp')return drawWz10(r,plane);
 const model=plane&&incendiaryAirModel(plane);
 if(r.assets?.referenceAircraftSources?.[model])return drawReferenceAircraft(r,plane,model);
 const profile=air[plane?.supportFaction]?.incendiary;
 return profile?drawAirFrame(r,plane,profile,false):drawF4E(r,plane);
}

export function drawFactionIncendiaryAirstrike(r,s){
 return drawIncendiaryAirstrike(r,s,(renderer,plane)=>drawFactionIncendiaryPlane(renderer,{...plane,supportFaction:plane.supportFaction??s.supportFaction}));
}

export function drawFactionIncendiaryShadow(r,s){
 return drawIncendiaryShadow(r,s,(renderer,plane,legacy)=>{
  const model=incendiaryAirModel({...plane,supportFaction:plane.supportFaction??s.supportFaction});
  if(renderer.assets?.referenceAircraftSources?.[model])return drawReferenceAircraftShadow(renderer,plane,model);
  const profile=air[plane.supportFaction??s.supportFaction]?.incendiary;
  return profile?drawAirShadow(renderer,plane,profile):legacy(renderer,plane);
 });
}
