// Original v1.15 pixel geometry, with fixed two-facing turrets and aiming barrels.
import {currentVehicleAim,tankBoreGeometry,tankBoreScreen,zblCanisterBore,ztz100RoofBore,ztz100RoofRoot,VEHICLE_AIM_RULES,ZBL_SIZE_FACTOR} from './vehicle-aim.js';
import {aceTrace,aceFlash} from './veterancy-art.js';
import {tracerLight,flashLight,sparkLight} from './battle-lighting.js';
import {lightInk} from './light-settings.js';
import {ABRAMS_PENETRATOR_TRAIL,EUROPEAN_CANNON_WAKES,LEOPARD_CRITICAL_TRAIL,HYENA_TRACER,ROOF_MG_TRACER,ZBL_FRAGMENT_TRAIL,bulletHeightAt,isVehicleGun} from './ballistics.js';
import {referenceWeaponPose} from './reference-vehicle-art.js';
import {HEAVY_RPG_TRAIL} from './heavy-rpg.js';
const TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const TEAM=['#74cee0','#e9a16a'];
const pixel=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);};
// The ground-contact links travel backwards in the hull frame. The top return runs forwards.
const trackPhase=distance=>((Math.floor(distance/10)%8)+8)%8;
const burntPaint=new Map();
function vehiclePaint(color,dead){
 if(!dead||!/^#[0-9a-f]{6}$/i.test(color))return color;
 if(!burntPaint.has(color)){
  const value=parseInt(color.slice(1),16),r=value>>16,g=value>>8&255,b=value&255,luma=(r*.3+g*.55+b*.15)*.52;
  burntPaint.set(color,'#'+[luma*.94,luma,luma*.91].map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''));
 }
 return burntPaint.get(color);
}
function vehicleWreckSmoke(r,v,{offset=-55,height=42}={}){
 const c=r.ctx,facing=v.direction||(v.team?-1:1);
 for(let i=0;i<5;i++){
  const phase=((r.clock||0)*.47+i*.23)%1,p=r.project(v.x+offset*facing+(i%2)*16,v.z+(i%3-1)*7,height+phase*145),size=(9+phase*26)*p.scale;
  c.save();c.globalAlpha=(1-phase)*.58;r.rect(p.x-size/2,p.y-size/2,size,size,i%2?'#424b46':'#62675b');c.restore();
 }
 const p=r.project(v.x+(offset+15)*facing,v.z,height-7),s=p.scale,flicker=Math.floor((r.clock||0)*12)%3;
 r.rect(p.x-10*s,p.y-(17+flicker*3)*s,19*s,(20+flicker*3)*s,'#9e6035');r.rect(p.x-5*s,p.y-(13+flicker*2)*s,9*s,(16+flicker*2)*s,'#e5ad5d');
}

export function vehicleGunPose(r,v,slot='cannon'){
 if(v.referenceGroundModel)return referenceWeaponPose(r,v,v.referenceGroundModel,slot==='mg'?'roof':'cannon',slot==='mg'?v.machineGun:v.cannon);
 const mg=slot==='mg',a=(mg?v.machineGun:v.cannon)||{},x=a.x??v.x-(mg?15:0),z=a.z??v.z;
 const tx=a.aimX??(mg?v.mgAimX:v.cannonAimX)??v.aimX??x+(v.direction||1)*600,tz=a.aimZ??(mg?v.mgAimZ:v.cannonAimZ)??v.aimZ??z;
 const weapon=mg?'BradleyHMG':(a.weapon??(v.supportFaction==='ru'?'BMPTAutocannon':v.supportFaction==='wp'?'ZBLCanister':'BradleyCannon'));
 const hullFacing=v.direction||(v.team?-1:1);
 const aim=currentVehicleAim({...a,weapon,x,z,hullFacing,facing:a.facing||v.facing||v.direction||1},{x:tx,z:tz}),{dx,dz}=aim;
 if(weapon==='ZBLCanister'){
  const geometry=zblCanisterBore({x,z,hullFacing},aim),screen=tankBoreScreen(r,geometry,aim),worldMuzzle=geometry.cannon;
  const pivot=screen.origin,muzzle=screen.at(worldMuzzle),scale=pivot.scale*2.4*ZBL_SIZE_FACTOR,facing=aim.facing;
  return {pivot,muzzle,facing,scale,angle:Math.atan2(muzzle.y-pivot.y,(muzzle.x-pivot.x)*facing),
   aimAngle:aim.angle,elevationDegrees:aim.elevationDegrees,limited:aim.limited,slewing:!!aim.slewing,fireable:aim.fireable!==false,
   length:Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)/scale,recoil:0,dx,dz,h:worldMuzzle.h,worldMuzzle,boreScreenOrigin:pivot,boreGeometry:geometry};
 }
 const forward=a.muzzleForward??(mg?80:144),h=a.muzzleHeight??(mg?100:74),pivot=r.project(x,z,h),muzzle=r.project(x+dx*forward,z+dz*forward,h),facing=dx<0?-1:1,scale=pivot.scale*2.4;
 const age=(r.game.time??0)-((mg?v.lastMGShotAt:v.lastCannonShotAt)??-100),recoil=age>=0&&age<.2?(1-age/.2)*(mg?.7:2.8):0;
 return {pivot,muzzle,facing,scale,angle:Math.atan2(muzzle.y-pivot.y,(muzzle.x-pivot.x)*facing),aimAngle:aim.angle,elevationDegrees:aim.elevationDegrees,limited:aim.limited,slewing:!!aim.slewing,fireable:aim.fireable!==false,length:Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)/scale,recoil,dx,dz,h,worldMuzzle:{x:x+dx*forward,z:z+dz*forward,h}};
}

export function drawBradley(r,v){
 const c=r.ctx,p=r.project(v.x,v.z),s=p.scale*2.4,facing=v.direction||(v.team?-1:1),dead=!!v.destroyed||v.hp<=0||v.state==='death',health=Number.isFinite(v.hp)&&v.maxHp>0?clamp(v.hp/v.maxHp,0,1):1,ink='#182526',sand='#b8a377',light='#e4d2a5',shade='#796c50';
 r.shadow(v.x,v.z,316,46);c.save();c.translate(r.snap(p.x),r.snap(p.y));c.scale(facing*s,s);
 const q=(x,y,w,h,col)=>pixel(c,x,y,w,h,vehiclePaint(col,dead));
 // Track silhouette, drive sprocket and six distinct large road wheels.
 q(-66,-5,131,19,ink);q(-63,-8,123,5,'#5c5948');q(-62,12,122,3,'#c1b08a');q(59,-2,6,12,'#383f35');q(-67,-2,5,12,'#5e604d');
 for(let i=0;i<6;i++){const x=-53+i*19;q(x,-1,16,12,'#655e49');q(x+2,0,12,10,'#c9b68a');q(x+4,2,8,6,'#80765b');q(x+6,3,4,4,'#2a3935');q(x+5,2,2,2,'#e0d1aa');q(x+3,7,10,1,'#b59f75');for(const [bx,by]of [[3,3],[11,3],[4,7],[10,7]])q(x+bx,by,1,1,'#ded0a3');q(x+6,-4,3,3,'#202f2d');}
 const upperStep=trackPhase(v.trackDistance??0),step=(8-upperStep)%8;
 for(let x=-64+step;x<61;x+=8)q(x,11,5,2,'#999179');
 for(let x=-64+upperStep;x<61;x+=8)q(x,-6,4,2,'#b2a27c');
 for(const x of [-66,57]){q(x,-2,5,9,'#8f8a68');q(x+1,0,3,5,'#253b35');q(x+1,9,4,2,'#d0ba86');}
 // High rear troop compartment and stepped, sharply sloped glacis.
 q(-66,-30,91,31,ink);q(-63,-28,86,25,sand);q(-60,-30,74,3,light);q(-63,-6,93,7,shade);q(22,-27,14,27,sand);q(33,-23,10,23,sand);q(42,-18,9,18,sand);q(50,-12,9,13,sand);q(57,-7,11,9,shade);q(25,-27,12,3,light);q(36,-23,9,3,light);q(45,-18,8,3,'#d1c196');q(53,-12,8,3,'#d1c196');q(61,-4,9,5,ink);
 // Side armor skirts, seams, bolts, suspension shadow and towing points.
 for(let i=0;i<6;i++){const x=-61+i*17;q(x,-21,16,15,'#8a7d5f');q(x+1,-20,14,12,'#c2ac7e');q(x+2,-19,12,2,'#e5d0a0');q(x+12,-17,2,2,'#776c53');q(x+2,-9,2,2,'#776c53');}
 for(let i=0;i<6;i++){const x=-61+i*17;q(x+3,-17,6,1,'#d6c194');q(x+3,-16,1,3,'#6f6c53');q(x+9,-9,4,1,'#786a50');q(x+10,-7,4,1,'#decb9a');q(x+6,-6,4,2,'#5a5d49');}
 q(-62,-25,91,3,'#e0cba0');q(-65,-4,121,3,'#5d5b47');q(-65,-1,6,6,'#c6b88d');q(57,0,6,5,'#b7a67d');q(52,-9,9,4,'#e0d5b0');q(59,-8,3,3,'#f0dda8');
 // Rear ramp hinges, roof hatches, driver periscopes and cargo fittings.
 q(-67,-26,4,21,'#6d6750');for(const y of [-24,-13,-5])q(-69,y,4,3,'#d6c49a');q(-50,-35,27,5,ink);q(-48,-35,23,3,'#d4c199');q(-45,-38,18,3,'#7b775b');q(-41,-37,10,2,'#cabb94');q(20,-31,20,5,'#857c5b');q(22,-31,14,2,light);for(const x of [23,28,33])q(x,-34,4,4,'#273e3d');q(-59,-33,7,3,'#d5c29a');
 q(-55,-17,12,8,TEAM[v.team]);q(-51,-16,4,6,'#f2e1b6');for(const x of [-40,-20,0,20])q(x,-26,4,2,'#766f55');
 // Rear cargo cage, vent slats, roof handles and driver's layered optics.
 q(-63,-34,25,4,ink);q(-61,-33,21,2,'#b8af81');for(const x of [-62,-54,-46,-39])q(x,-37,1,7,'#9caa91');q(-61,-38,23,2,'#586e5e');q(-59,-36,8,3,'#797d5d');q(-48,-37,7,4,'#aaa174');
 for(let i=0;i<5;i++){q(-64+i*4,-28,2,11,'#3e5045');q(-63+i*4,-28,1,10,'#a99d72');}q(-39,-32,17,2,'#c6b58a');q(-37,-35,2,4,'#3b5146');q(-26,-35,2,4,'#3b5146');q(-37,-35,13,1,'#d5c49a');
 for(const x of [23,28,33]){q(x,-34,4,1,'#7faeaa');q(x+1,-33,2,2,'#173d42');q(x+1,-34,1,1,'#d1ece1');}q(46,-16,8,6,ink);q(47,-16,6,2,'#d5c8a4');q(48,-14,4,2,'#d9dbbc');q(49,-14,2,1,'#faf0cb');q(56,-14,4,3,'#995e37');
 // Tools and restrained wear follow the side plates instead of random noise.
 q(-26,-27,33,2,'#4a5948');q(-24,-28,3,4,'#a5aa83');q(-1,-28,3,4,'#a5aa83');q(8,-27,11,2,'#c8b084');q(16,-29,4,6,'#374d42');q(-18,-23,13,1,'#e1c795');q(32,-8,9,1,'#dfc58f');q(-48,-5,32,1,'#8f805f');
 if(health<.65){q(-12,-21,17,10,'#544e3f');q(-10,-22,10,12,'#3e4138');q(-6,-17,4,3,'#222f2b');q(30,-8,12,3,'#625b46');}
 // Tall aerial and vehicle stowage, drawn with pixel steps.
 q(-52,-58,1,24,'#172e31');q(-51,-57,1,9,'#b3b49a');q(-53,-35,3,4,'#6e7159');q(-61,-29,10,5,'#69705c');c.restore();
 const cannon=vehicleGunPose(r,v,'cannon'),mg=vehicleGunPose(r,v,'mg');
 c.save();c.translate(r.snap(cannon.pivot.x),r.snap(cannon.pivot.y));c.scale(cannon.facing*cannon.scale,cannon.scale);
 const a=(x,y,w,h,col)=>q(x,y,w,h,col),L=cannon.length;
 // Bradley angular turret, side launcher housing, optics and smoke tubes.
 a(-25,-7,43,18,ink);a(-21,-13,32,6,shade);a(-18,-15,24,3,'#b9aa80');a(-23,-6,38,13,sand);a(-20,-5,32,3,light);a(-24,5,38,4,'#84785a');a(-26,-18,13,15,ink);a(-25,-17,11,11,'#958d6b');a(-24,-16,9,2,'#ded1a7');a(-25,-3,10,4,'#5e6958');a(-9,-20,15,5,ink);a(-7,-19,11,3,'#9aaf9d');a(4,-18,7,6,'#344a45');for(let i=0;i<3;i++){a(-23+i*4,10,3,5,'#334a44');a(-23+i*4,10,3,1,'#b5b993');}
 a(-29,-18,3,18,'#607361');for(const y of [-15,-9]){a(-26,y,11,4,'#2e453c');a(-25,y,9,1,'#c6bb94');a(-17,y+1,2,2,'#6c8a77');}a(-9,-23,16,2,ink);a(-7,-24,12,2,'#d3c59b');a(-5,-26,2,3,'#455f50');a(2,-26,2,3,'#455f50');a(-5,-26,9,1,'#b8c3a0');
 a(6,-17,4,4,'#72a9ad');a(7,-17,2,1,'#d7e6d3');a(-19,0,3,3,'#6d6c52');a(-8,1,8,1,'#cfba8b');a(3,5,6,1,'#635e47');a(-23,8,30,1,'#d1bd8f');
 if(dead){a(-15,-11,17,14,'#1d2c28');a(-12,-9,10,10,'#3a4137');a(-6,-15,9,5,'#172925');a(11,2,12,5,'#354135');a(-24,9,9,5,'#182b26');}
 c.restore();
 // Only the cannon barrel pivots. Turret armor, optics and antenna stay level.
 c.save();c.translate(r.snap(cannon.pivot.x),r.snap(cannon.pivot.y));c.scale(cannon.facing*cannon.scale,cannon.scale);c.rotate(cannon.angle);
 // Long narrow autocannon, gas mechanism and rectangular muzzle brake.
 a(9,-4,13,8,'#6f755d');q(19-cannon.recoil,-2,L-19+cannon.recoil,4,ink);q(22-cannon.recoil,-2,L-25+cannon.recoil,1,'#c1c3a0');q(22-cannon.recoil,1,L-25+cannon.recoil,1,'#697c70');q(19,-5,14,3,'#8a9681');q(L-6,-4,6,8,'#8d9a87');q(L-2,-3,2,6,'#d1d1ac');q(L-5,-2,2,4,'#233c3b');c.restore();
 // Requested independently rotating roof HMG and its separate ammo box.
 const stem=r.project(v.x-15,v.z,77);r.line(stem,mg.pivot,'#8e9c7e',3);c.save();c.translate(r.snap(mg.pivot.x),r.snap(mg.pivot.y));c.scale(mg.facing*mg.scale,mg.scale);c.rotate(mg.angle);
 q(-10,-4,19,8,ink);q(-8,-3,15,5,'#716f55');q(-7,-3,12,1,'#ddd0a1');q(7,-1,mg.length-7,2,'#1a3235');q(10,-1,mg.length-12,1,'#b6c1a0');q(mg.length-3,-2,3,4,'#788b7a');q(-10,5,10,9,'#6c755b');q(-9,6,8,2,'#c7bd8b');q(-13,-6,4,8,'#3c5044');q(-13,-7,9,2,'#d4cba6');q(0,4,3,7,'#233c38');q(-12,-5,2,2,'#88b7a3');for(let i=0;i<4;i++)q(-8+i*2,9,1,3,'#d4b06b');q(-11,13,14,1,'#354d40');c.restore();
 if(dead)vehicleWreckSmoke(r,v,{offset:-42,height:48});
 return {cannon,mg,turret:{facing:cannon.facing,angle:0,recoil:0},roadWheels:6,trackStep:step,upperTrackStep:upperStep,damageState:dead?'destroyed':health<.35?'critical':health<.65?'damaged':'healthy',healthFraction:health};
}

/** The three physical mounts share the simulation's origins, never the hull art. */
export function abramsGunPose(r,v,slot='cannon'){
 if(v.referenceGroundModel)return referenceWeaponPose(r,v,v.referenceGroundModel,slot==='remote'?'roof':slot,v[slot]);
 const cannon=slot==='cannon',coax=slot==='coax',a=v[slot]||{};
 const turretFacing=v.cannon?.facing||v.facing||v.direction||1;
 const roofRoot=slot==='remote'&&v.supportFaction==='wp'?ztz100RoofRoot(v,turretFacing):null;
 const x=roofRoot?.x??a.x??v.x,z=roofRoot?.z??a.z??v.z;
 const tx=a.aimX??v[slot+'AimX']??v.aimX??x+(v.direction||1)*600,tz=a.aimZ??v[slot+'AimZ']??v.aimZ??z;
 const aim=currentVehicleAim({...a,x,z,facing:a.facing||v.facing||v.direction||1},{x:tx,z:tz},slot==='remote'?null:'tank'),{dx,dz}=aim;
 if(slot!=='remote'){
  const main=v.cannon??{},ax=main.x??v.x,az=main.z??v.z;
  const axis=coax?currentVehicleAim({...main,x:ax,z:az,facing:main.facing||v.facing||v.direction||1},{x:main.aimX??v.cannonAimX??v.aimX??tx,z:main.aimZ??v.cannonAimZ??v.aimZ??tz},'tank'):aim;
  const geometry=tankBoreGeometry(v,v.supportFaction,axis),screen=tankBoreScreen(r,geometry,axis),worldMuzzle=geometry[slot];
  const pivot=r.project(v.x,v.z,66),muzzle=screen.at(worldMuzzle),scale=pivot.scale*2.4,facing=axis.facing,h=worldMuzzle.h;
  const age=(r.game.time??0)-(v[cannon?'lastCannonShotAt':'lastCoaxShotAt']??-100),duration=cannon?.3:.14,recoil=age>=0&&age<duration?(1-age/duration)*(cannon?4.8:.65):0;
  const angle=Math.atan2(muzzle.y-screen.origin.y,(muzzle.x-screen.origin.x)*facing);
  return {pivot,muzzle,facing,scale,angle,aimAngle:axis.angle,elevationDegrees:axis.elevationDegrees,limited:axis.limited,slewing:!!axis.slewing,fireable:axis.fireable!==false,
   length:Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)/scale,recoil,dx:axis.dx,dz:axis.dz,h,worldMuzzle,boreScreenOrigin:screen.origin,boreGeometry:geometry,
   ...(coax?{coaxScreenRoot:screen.at(geometry.coaxRoot)}:{})};
 }
 if(roofRoot){
  const geometry=ztz100RoofBore({x,z,muzzleHeight:roofRoot.h},aim),screen=tankBoreScreen(r,geometry,aim);
  const pivot=screen.origin,muzzle=screen.at(geometry.cannon),scale=pivot.scale*2.4;
  return {pivot,muzzle,facing:aim.facing,scale,angle:Math.atan2(muzzle.y-pivot.y,(muzzle.x-pivot.x)*aim.facing),
   aimAngle:aim.angle,elevationDegrees:aim.elevationDegrees,limited:aim.limited,slewing:!!aim.slewing,fireable:aim.fireable!==false,
   length:Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)/scale,recoil:0,dx,dz,h:roofRoot.h,worldMuzzle:geometry.cannon,boreScreenOrigin:pivot,boreGeometry:geometry};
 }
 const forward=a.muzzleForward??(cannon?260:coax?150:95),h=a.muzzleHeight??(slot==='remote'?108:66),pivot=r.project(x,z,h),muzzle=r.project(x+dx*forward,z+dz*forward,h),facing=dx<0?-1:1,scale=pivot.scale*2.4;
 const clock=cannon?'lastCannonShotAt':coax?'lastCoaxShotAt':'lastRemoteShotAt',age=(r.game.time??0)-(v[clock]??-100),duration=cannon?.3:.14,recoil=age>=0&&age<duration?(1-age/duration)*(cannon?4.8:.65):0;
 return {pivot,muzzle,facing,scale,angle:Math.atan2(muzzle.y-pivot.y,(muzzle.x-pivot.x)*facing),aimAngle:aim.angle,elevationDegrees:aim.elevationDegrees,limited:aim.limited,slewing:!!aim.slewing,fireable:aim.fireable!==false,length:Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)/scale,recoil,dx,dz,h,worldMuzzle:{x:x+dx*forward,z:z+dz*forward,h}};
}

/** Original pixel geometry: low Abrams hull, seven wheels and broad wedge turret. */
export function drawAbrams(r,v){
 const c=r.ctx,p=r.project(v.x,v.z),s=p.scale*2.4,facing=v.direction||(v.team?-1:1),dead=!!v.destroyed||v.hp<=0||v.state==='death',health=Number.isFinite(v.hp)&&v.maxHp>0?clamp(v.hp/v.maxHp,0,1):1,ink='#182526',sand='#bbaa7d',light='#e5d4a3',shade='#7c7657';
 r.shadow(v.x,v.z,356,58);c.save();c.globalAlpha=dead?.78:1;c.translate(r.snap(p.x),r.snap(p.y));c.scale(facing*s,s);
 const q=(x,y,w,h,col)=>pixel(c,x,y,w,h,vehiclePaint(col,dead));
 // Lower, longer running gear than the Bradley; seven visible road wheels.
 q(-76,-5,147,21,ink);q(-73,-8,140,6,'#5b5d49');q(-73,14,139,3,'#ad9b70');q(67,-1,8,13,'#4b5143');q(-79,-1,8,13,'#4b5143');
 for(let i=0;i<7;i++){const x=-69+i*20;q(x,-1,17,14,'#615e49');q(x+2,0,13,12,shade);q(x+3,1,11,10,sand);q(x+5,3,7,6,'#706c51');q(x+7,4,3,4,ink);q(x+4,2,3,2,light);for(const [bx,by]of [[4,4],[11,4],[5,9],[10,9]])q(x+bx,by,1,1,'#d8c895');q(x+3,10,10,1,'#a7956f');q(x+6,-5,4,4,'#253b32');}
 const upperStep=trackPhase(v.trackDistance??0),step=(8-upperStep)%8;
 for(let x=-74+step;x<69;x+=8)q(x,14,5,2,'#a89d79');
 for(let x=-74+upperStep;x<69;x+=8)q(x,-6,5,2,'#b8aa80');
 for(const x of [-77,65]){q(x,-3,6,14,'#727357');q(x+1,-1,4,8,'#1d342d');q(x+2,0,2,5,'#c3ad7e');q(x,12,6,2,'#d2bc88');}
 // Flat engine deck and stepped glacis leave a distinctly low hull silhouette.
 q(-74,-24,112,24,ink);q(-72,-22,109,17,sand);q(-69,-24,103,3,light);q(36,-22,12,19,sand);q(47,-18,11,16,sand);q(57,-12,10,12,shade);q(65,-6,8,8,ink);
 q(35,-22,11,3,light);q(47,-18,10,3,light);q(58,-12,8,3,'#d2c090');q(-73,-5,139,6,shade);q(-70,-1,135,3,ink);
 // Armored side skirts, panel hinges, rear grille and towing fixtures.
 for(let i=0;i<7;i++){const x=-71+i*19;q(x,-18,18,17,'#79765b');q(x+1,-17,16,14,sand);q(x+2,-16,14,2,light);q(x+2,-5,2,2,'#746e52');q(x+14,-14,2,2,'#746e52');}
 for(let i=0;i<7;i++){const x=-71+i*19;q(x+3,-14,9,1,'#bca77a');q(x+3,-12,1,5,'#736b50');q(x+5,-4,5,1,'#e4ca93');q(x+11,-5,3,1,'#8a7755');q(x+5,-1,6,2,'#504f3c');}
 q(-77,-22,5,20,ink);q(-76,-20,3,16,'#77765b');for(let i=0;i<5;i++){q(-72+i*5,-25,3,2,ink);q(-73+i*5,-20,3,14,'#615e47');q(-72+i*5,-20,1,13,'#b3a779');}
 q(-74,-2,7,6,'#aca27a');q(62,-2,7,6,'#bcb08a');q(54,-12,6,4,'#e7d39b');q(63,-10,4,3,'#d6d5a7');q(55,-5,5,2,ink);
 q(-47,-28,24,4,shade);q(-45,-29,20,2,light);for(const x of [38,44,50])q(x,-26,5,4,'#253e3e');q(35,-25,20,3,'#b6aa7b');
 q(-59,-16,14,9,TEAM[v.team]||TEAM[0]);q(-54,-15,4,7,'#f1dfad');q(-67,-28,11,4,'#72775a');q(-65,-29,7,2,'#aaa681');
 // Distinct engine grille, tow cable, pioneer tools and low driver's station.
 q(-73,-24,28,18,'#454e3e');for(let i=0;i<6;i++){q(-71+i*4,-23,2,15,'#9c956d');q(-70+i*4,-23,1,15,'#293e32');}q(-73,-24,29,2,'#c6b78a');q(-72,-8,27,2,'#85795a');
 q(-42,-25,61,2,'#59654d');q(-40,-26,2,4,'#b0af83');q(-11,-26,2,4,'#b0af83');q(18,-27,4,7,'#374c3f');q(-39,-24,25,1,'#d8c18d');q(-5,-24,23,1,'#d8c18d');q(27,-23,23,1,'#e3cd9a');
 q(35,-28,22,3,'#394f44');for(const x of [38,44,50]){q(x,-28,4,2,'#76a69f');q(x+1,-28,2,1,'#d6e2c3');}q(56,-15,10,6,ink);q(57,-15,7,2,'#efe0b5');q(59,-13,5,2,'#c0d1b3');q(68,-12,4,3,'#a65d36');
 q(-46,-5,39,1,'#e0c894');q(8,-6,14,1,'#947e59');q(35,-4,15,1,'#e0c894');q(-29,-12,12,1,'#6b6c50');q(-27,-11,8,1,'#d6bb85');
 if(health<.65){q(-20,-17,21,12,'#6c6147');q(-17,-16,15,11,'#474d3c');q(-11,-15,8,6,'#25362d');q(38,-10,13,4,'#66593e');}
 c.restore();
 const cannon=abramsGunPose(r,v,'cannon'),coax=abramsGunPose(r,v,'coax'),remote=abramsGunPose(r,v,'remote');
 // Broad composite turret cheeks and bustle basket only mirror front/back.
 c.save();c.globalAlpha=dead?.78:1;c.translate(r.snap(cannon.pivot.x),r.snap(cannon.pivot.y));c.scale(cannon.facing*cannon.scale,cannon.scale);
 const a=(x,y,w,h,col)=>q(x,y,w,h,col),L=cannon.length;
 a(-43,-10,69,24,ink);a(-41,-8,64,19,shade);a(-37,-12,51,4,sand);a(-32,-15,39,4,light);a(-41,-7,50,13,sand);a(-36,-6,43,3,light);
 // Stepped, pointed front cheeks surround the thick main-gun mantlet.
 a(5,-10,20,22,sand);a(24,-7,10,16,sand);a(33,-3,8,9,shade);a(4,-10,20,3,light);a(24,-7,8,3,'#d6c596');a(9,9,24,4,'#918462');a(-39,9,47,5,'#837a59');
 a(-44,-6,5,20,'#6d6f54');for(let i=0;i<6;i++){a(-44+i*6,11,2,8,ink);a(-42+i*6,13,4,2,'#c0ad7d');}a(-45,17,41,3,ink);
 a(-23,-20,20,5,ink);a(-21,-21,16,3,'#9a9d78');a(-20,-20,13,1,light);a(1,-18,10,7,ink);a(3,-17,6,3,'#7baba3');a(-8,-17,7,4,'#d0bd8d');
 for(let i=0;i<4;i++){a(4+i*5,12,4,5,'#273d37');a(4+i*5,12,4,1,'#b6b68a');}
 // Framed thermal sight, CITV-style optic, hatch hinges and bustle cargo.
 a(-14,-18,9,8,'#213a35');a(-13,-18,7,2,'#c5d3b0');a(-12,-16,5,4,'#528e8d');a(-11,-16,2,1,'#bfdfce');a(4,-21,7,6,'#5a7161');a(5,-21,5,2,'#a7c8b2');
 a(-29,-21,10,2,'#495f4d');a(-28,-23,2,3,'#cdbd8a');a(-21,-23,2,3,'#cdbd8a');a(-28,-23,9,1,'#dacc9e');a(-38,-9,3,3,'#5d634a');a(-27,-8,3,2,'#5d634a');
 a(-48,5,4,14,'#a69b72');a(-44,17,44,2,'#9da17a');for(const x of [-42,-32,-22,-12,-3])a(x,8,1,10,'#697b62');a(-41,9,10,7,'#868969');a(-29,9,12,7,'#a6a17a');a(-14,10,10,6,'#7c8564');
 a(-41,12,39,1,'#3f5944');a(-34,-5,18,1,'#e9d19b');a(-29,3,9,1,'#a28d63');a(13,3,13,1,'#e4cd9a');a(23,7,7,1,'#756847');
 if(dead){a(-23,-13,16,18,'#1e3029');a(-20,-11,10,15,'#4b4c39');a(-13,-17,11,5,'#1b3028');a(10,6,13,7,'#283e30');}
 // Antennas and stowage stay upright with the level turret.
 a(-38,-39,1,28,'#182e30');a(-37,-38,1,10,'#bac4a1');a(-40,-14,5,4,'#808969');a(-34,-14,9,4,'#ada77b');c.restore();
 // Only the smoothbore, thermal sleeve and muzzle pivot with the limited aim.
 c.save();c.globalAlpha=dead?.78:1;c.translate(r.snap(cannon.pivot.x),r.snap(cannon.pivot.y));c.scale(cannon.facing*cannon.scale,cannon.scale);c.rotate(cannon.angle);
 // A long smoothbore with thermal sleeve, bore evacuator and recessed muzzle.
 a(20,-5,18,10,'#686d55');q(34-cannon.recoil,-3,Math.max(1,L-34+cannon.recoil),6,ink);q(37-cannon.recoil,-3,Math.max(1,L-41+cannon.recoil),2,'#d0c39b');q(38-cannon.recoil,1,Math.max(1,L-41+cannon.recoil),2,'#8c9478');
 a(49,-5,13,10,'#8b9275');a(50,-5,11,2,'#ded4ad');a(73,-3,3,6,'#697e71');q(L-6,-4,6,8,'#858e76');q(L-3,-3,3,6,'#c1c4a2');q(L-2,-2,2,4,'#1c3334');
 c.restore();
 // Small coaxial barrel uses its own physical origin while following main aim.
 c.save();c.globalAlpha=dead?.78:1;c.translate(r.snap(coax.pivot.x),r.snap(coax.pivot.y));c.scale(coax.facing*coax.scale,coax.scale);c.rotate(coax.angle);
 q(21-coax.recoil,-1,Math.max(1,coax.length-21+coax.recoil),3,ink);q(24-coax.recoil,-1,Math.max(1,coax.length-24+coax.recoil),1,'#b4c1a0');q(coax.length-2,-2,3,5,'#617a6b');c.restore();
 // Tall, independently trained CROWS-style station, optic and ammunition box.
 const stem=r.project(v.remote?.x??v.x,v.remote?.z??v.z,84);r.line(stem,remote.pivot,'#89967b',4);
 c.save();c.globalAlpha=dead?.78:1;c.translate(r.snap(remote.pivot.x),r.snap(remote.pivot.y));c.scale(remote.facing*remote.scale,remote.scale);c.rotate(remote.angle);
 q(-12,-5,23,11,ink);q(-10,-4,19,8,'#7c8165');q(-8,-4,15,2,'#c8cda5');q(8-remote.recoil,-1,Math.max(1,remote.length-8+remote.recoil),3,ink);q(11-remote.recoil,-1,Math.max(1,remote.length-13+remote.recoil),1,'#c5ccaa');q(remote.length-3,-2,4,5,'#869b83');q(-15,5,12,12,'#6e785b');q(-14,6,10,2,'#d3c494');q(-16,-8,7,8,ink);q(-15,-7,5,3,'#79b6ad');q(-2,7,5,9,'#233e39');q(-15,-7,2,1,'#c5e2cd');for(let i=0;i<5;i++)q(-12+i*2,10,1,4,'#d6b875');q(-15,15,13,2,'#344f3b');q(-2,9,2,3,'#7c997d');c.restore();
 if(dead)vehicleWreckSmoke(r,v,{offset:-75,height:45});
 return {cannon,coax,remote,turret:{facing:cannon.facing,angle:0,recoil:0},roadWheels:7,trackStep:step,upperTrackStep:upperStep,damageState:dead?'destroyed':health<.35?'critical':health<.65?'damaged':'healthy',healthFraction:health};
}

// [left, right, top, height] in barrel-local pixels, from outer flame to hot core.
const TANK_FLASH_LAYERS=[
 [[25,33,-21,4],[15,39,-17,5],[10,44,-12,5],[5,48,-7,4],[0,58,-3,7],[4,49,4,5],[12,43,9,5],[19,36,14,6],[23,28,20,3]],
 [[24,29,-16,4],[16,33,-12,4],[9,40,-8,5],[0,51,-3,7],[8,38,4,5],[15,33,9,5],[21,27,14,4]],
 [[24,27,-11,4],[17,31,-7,4],[4,42,-3,6],[14,34,3,4],[21,24,7,5]],
 [[13,24,-5,3],[0,33,-2,4],[9,23,2,3]],
];
const TANK_FLASH_COLORS=['#d96131','#ff913e','#ffcb6a','#fff4c5'];
const PENETRATOR_FLASH_COLORS=['#3b8b9b','#65c2c8','#a3f0e6','#f0fff5'];

function drawTankCannonMuzzle(c,e,age,ink){
 const seed=e.x*.017+e.z*.049;
 const ring=clamp((age-.018)/.362,0,1);
 if(age>.018&&ring<1){
  const expand=1-(1-ring)**2,center=12+34*expand,radius=8+24*expand;
  const opacity=Math.min(1,ring*12)*(1-ring)**1.15;
  for(let i=0;i<24;i++){
   const a=TAU*i/24,n=blastNoise(seed,i),wave=radius+(n-.5)*5;
   const x=center+Math.cos(a)*wave*.48,y=Math.sin(a)*wave;
   const size=3+2*expand+2*n;
   c.globalAlpha=opacity*(.5+.36*n);
   pixel(c,x-size*.65,y-size*.5,size*1.3,size,'#89928b');
   pixel(c,x-size*.46,y-size*.57,size*.92,size*.77,i<12?'#d0d6ca':'#ece9d6');
   if(i%3===0)pixel(c,x+Math.cos(a)*5,y+Math.sin(a)*6,2,2,'#c2c8bd');
  }
 }
 const colors=e.penetrating?PENETRATOR_FLASH_COLORS:TANK_FLASH_COLORS;
 const flash=clamp(age/.13,0,1);
 if(flash<1){
  const length=.85+.45*Math.sin(flash*Math.PI),width=1+.15*flash;
  for(const [layer,bands] of TANK_FLASH_LAYERS.entries()){
   c.globalAlpha=(1-flash)**(1.22+layer*.39)*ink;
   for(const [left,right,top,height] of bands)pixel(c,left*length,top*width,(right-left)*length,height*width,colors[layer]);
  }
 }
 const sparks=age/.24;
 if(sparks<1){
  for(let i=0;i<12;i++){
   const n=blastNoise(seed,i+24),fan=(i-5.5)*.16,travel=8+sparks*(26+48*n);
   const x=5+travel*Math.cos(fan),y=travel*Math.sin(fan)+7*sparks*sparks;
   c.globalAlpha=(1-sparks)**1.22*(.52+.44*n)*ink;
   pixel(c,x-3-3*n,y,4+3*n,1.5,colors[1]);
   pixel(c,x,y,2+n,1.5,colors[3]);
  }
 }
}

import {levScreenBore} from './leviathan-layout.js';
export function drawVehicleMuzzle(r,e,screenMuzzle){
 if(e.tankBore?.levTarget){
  const bore=levScreenBore(r,e.tankBore);
  screenMuzzle={...bore.muzzle,angle:bore.angle};
 }else if(e.tankBore&&(e.tankBore.referenceVehicle||e.tankBore.sharedPacific||!screenMuzzle?.originalAsset)){
  const bore=tankBoreScreen(r,e.tankBore,e.tankBore.axis);
  screenMuzzle={...bore.at(e.tankBore.muzzle),angle:bore.angle};
 }
 const cannon=e.type==='cannonMuzzle',tank=cannon&&e.weapon==='AbramsCannon',rapid=e.weapon==='BMPTAutocannon';
 const c=r.ctx,p=r.project(e.x,e.z,e.h||0),tip=r.project(e.x+(e.dx??1)*30,e.z+(e.dz??0)*30,e.h||0);
 const angle=screenMuzzle?.angle??Math.atan2(tip.y-p.y,tip.x-p.x),duration=e.duration||(tank?.38:rapid?.065:cannon?.11:.065);
 const age=clamp(duration-(e.life??duration),0,duration),s=p.scale*(tank?2.7:rapid?1.15:cannon?1.8:1.2);
 if(age>=duration)return;
 const origin=screenMuzzle??p;
 const offset=(tank?24:cannon?12:6)*s;
 if(e.ace)aceFlash(r,origin,angle,(tank?64:cannon?51:36)*s,Math.max(0,1-age/(tank?.18:duration)),e.penetrating);
 flashLight(r,'muzzleLight',{x:origin.x+offset*Math.cos(angle),y:origin.y+offset*Math.sin(angle)},
  (tank?61:cannon?43:29)*s,(1-age/duration)**(tank?3:1.25),e.penetrating?'cold':'amber');
 c.save();c.translate(r.snap(origin.x),r.snap(origin.y));c.rotate(angle);c.scale(s,s);
 if(tank){drawTankCannonMuzzle(c,e,age,lightInk(r,'muzzleLight'));c.restore();return;}
 const [outer,glow,body,core,ember]=e.penetrating?['#347889','#5ab4c3','#97ebe1','#f0fff5','#79c9cf']:['#bd692f','#c9873f','#f2bd64','#fff2b7','#d7a052'];
 c.globalAlpha=(1-age/duration)*lightInk(r,'muzzleLight');
 for(const [x,y,w,h,col]of cannon?[[0,-5,20,10,outer],[3,-8,10,16,glow],[0,-3,27,6,body],[1,-1,34,2,core],[8,-12,4,5,ember],[8,7,4,6,ember]]:[[0,-3,12,6,'#e5a34d'],[2,-1,21,2,'#fff1b1'],[5,-6,3,3,'#e3bf73'],[5,3,3,3,'#e3bf73']])pixel(c,x,y,w,h,col);
 c.restore();
}

// Stepped, overlapping shapes retain hard pixel edges at any camera scale.
const BLAST_SOOT=['#282b2b','#3f3b37','#625449'];
const BLAST_DUST=['#665342','#92806a','#b59b7b'];
const BLAST_FIRE=['#803d2d','#c65e34','#fa9848'];
const BLAST_HOT=['#ca6838','#ffb65a','#ffe3a0'];
const blastNoise=(seed,i)=>{const n=Math.sin(seed+i*27.611)*43758.5453;return n-Math.floor(n);};
const blastStamps=new Map();
function blastStamp(colors,variant){
 const key=colors[1]+variant;
 if(blastStamps.has(key))return blastStamps.get(key);
 const stamp=typeof OffscreenCanvas==='function'?new OffscreenCanvas(27,23):
  typeof document!=='undefined'?Object.assign(document.createElement('canvas'),{width:27,height:23}):null;
 if(!stamp)return null;
 const ctx=stamp.getContext('2d'),seed=variant*8.19+1.4,slant=variant%2?1:-1;
 if(!ctx)return null;
 // Work on a tiny fixed palette sprite, cached across all cannon impacts.
 for(let y=0;y<23;y++)for(let x=0;x<27;x++){
  const u=(x-13)/12,v=(y-11)/10;
  const a=Math.atan2(v,u),d=Math.hypot(u,v);
  const edge=.91+.10*Math.sin(a*4+seed)+.08*Math.cos(a*7-seed);
  if(d>edge)continue;
  const rim=edge-d,grain=blastNoise(seed,x+27*y);
  const light=.47-v*.34+u*.13*slant+.12*Math.cos(u*8+v*7+seed);
  const shade=rim<.15+grain*.09?0:light+grain*.09>.69?2:light>.31?1:0;
  ctx.fillStyle=colors[shade];ctx.fillRect(x,y,1,1);
 }
 blastStamps.set(key,stamp);
 return stamp;
}
function blastCell(r,p,w,h,colors,variant=0){
 const {x,y,scale:s}=p,rx=w*s/2,ry=h*s/2;
 const sprite=typeof r.ctx.drawImage==='function'&&blastStamp(colors,variant);
 if(sprite){
  const snap=n=>r.snap?r.snap(n):Math.round(n);
  r.ctx.drawImage(sprite,snap(x-rx),snap(y-ry),Math.max(1,snap(rx*2)),Math.max(1,snap(ry*2)));
  return;
 }
 const flip=variant%2?1:-1;
 r.rect(x-rx,y-ry*.58,rx*2,ry*1.24,colors[0]);
 r.rect(x-rx*.78,y-ry,rx*1.5,ry*2,colors[0]);
 r.rect(x-rx*.72+flip*rx*.08,y-ry*.72,rx*1.36,ry*1.22,colors[1]);
 r.rect(x-rx*.42-flip*rx*.15,y-ry*.85,rx*.81,ry*.52,colors[2]);
}

const MUZZLE_SMOKE_PALETTE=['#8a9c9f','#c9d7d6','#f0f5ef'];

export function drawTankMuzzleSmoke(r,e){
 const age=e.duration-e.life,t=clamp(age/e.duration,0,1);
 if(t>=1||r.worldBoundsVisible&&!r.worldBoundsVisible(e.x,e.z,130,130,e.h-20,e.h+125))return;
 const c=r.ctx,i=e.puffIndex??0,seed=(e.sourceId??0)*1.31+i*2.3;
 if(i%(r.effectParticleStep?.()??1))return;
 const push=age/(age+.23),travel=(82-i*10)*push,drift=Math.sin(seed)*(9+14*t)*push;
 const p=r.project(e.x+e.dx*travel-e.dz*drift,e.z+e.dz*travel+e.dx*drift,e.h+(16+i*7)*push+22*t);
 const width=(22+i*3)*(1+1.22*t);
 c.save();
 c.globalAlpha=(.72-i*.055)*(1-t)**1.55;
 blastCell(r,p,width,width*.68,MUZZLE_SMOKE_PALETTE,i);
 c.restore();
}
export function projectileContactScreen(r,contact){
 const armor=contact.visibleArmorContact;
 if(armor&&contact.projectile?.levArmor){
  const b=contact.projectile;
  return projectileProjection(r,b,null,armor)(b);
 }
 if(armor)return r.project(armor.x,armor.z,armor.h);
 const world=r.project(contact.x,contact.z,contact.h??0);
 if(!contact.projectile)return world;
 const point=projectileProjection(r,contact.projectile,r.shotMuzzle?.(contact.projectile))(contact);
 return {...world,x:point.x,y:point.y};
}
function impactProjector(r,e){
 const world=r.project(e.x,e.z,e.h??0),surface=projectileContactScreen(r,e);
 return (x,z,h)=>{
  const point=r.project(x,z,h);
  return {...point,x:point.x+surface.x-world.x,y:point.y+surface.y-world.y};
 };
}

function impactTraceProjection(r,project,head,contact){
 if(!contact)return project;
 const end=project(head),surface=r.project(contact.x,contact.z,contact.h);
 return point=>{
  const p=project(point);
  return {...p,x:p.x+surface.x-end.x,y:p.y+surface.y-end.y};
 };
}

export function drawCannonBlast(r,e){
 const rapid=e.weapon==='BMPTAutocannon',duration=e.duration||(rapid?.34:.55);
 const t=clamp(1-(e.life??duration)/duration,0,1),radius=e.radius||125,c=r.ctx;
 const stats={kind:rapid?'autocannon':'cannon',shockRadius:0,dust:0,smoke:0,flame:0,sparks:0,debris:0};
 if(t>=1)return stats;
 const seed=e.x*.017+e.z*.078,rise=1-(1-t)**2;
 const body=rapid?clamp(radius*.32,15,31):clamp(radius*.31,39,91);
 const particleStep=r.effectParticleStep?.()??1;
 const flash=clamp(1-t/(rapid?.40:.49),0,1);
 const angle=i=>i*2.399963+seed+blastNoise(seed,i)*.35;
 const projectImpact=impactProjector(r,e),baseH=e.h??0;
 const point=(a,range,h)=>projectImpact(e.x+Math.cos(a)*range,e.z+Math.sin(a)*range,baseH+h);
 const impactPlane=(x,z)=>projectImpact(x,z,baseH);
 flashLight(r,'blastLight',projectImpact(e.x,e.z,baseH),body*2.55,flash);
 c.save();c.imageSmoothingEnabled=false;
 // First an expanding bright pressure edge, then a darker, slower dust skirt.
 const waveRadius=radius*(.15+rise*.88);
 const waveFade=clamp(1-t/(rapid?.55:.72),0,1);
 if(waveFade>0){
  stats.shockRadius=waveRadius;c.globalAlpha=waveFade**.85*(rapid?.52:.87);
  r.groundRing(e.x,e.z,waveRadius,rapid?'#e6a56d':'#ffe0a1','#c68d4c17',impactPlane);
  if(!rapid){c.globalAlpha=waveFade*.50;r.groundRing(e.x,e.z,waveRadius*.875,'#a47b58','#77524436',impactPlane);}
 }
 c.globalAlpha=(1-t)**.9*(rapid?.35:.59);
 r.groundRing(e.x,e.z,radius*(.08+.16*rise),null,'#342a2866',impactPlane);
 // Back half of the dust skirt is painted behind the central fireball.
 const dustCount=rapid?5:14;
 const dust=(front)=>{
  for(let i=0;i<dustCount;i+=particleStep){
   const a=angle(i);if((Math.sin(a)>0)!==front)continue;
   const n=blastNoise(seed,i+44),grow=.5+rise*.65;
   c.globalAlpha=(.22+.48*t)*(1-t)**.75*(.69+n*.31);
   const p=point(a,radius*(.13+rise*(.45+n*.33)),body*(.05+Math.sin(t*Math.PI)*(.10+n*.2)));
   blastCell(r,p,body*(.62+n*.59)*grow,body*(.29+n*.25)*grow,BLAST_DUST,i%6);
   stats.dust++;
  }
 };
 dust(false);
 const smokeFade=Math.min(1,t*3.8)*(1-t)**.73;
 for(let i=0;i<(rapid?3:8);i+=particleStep){
  const a=angle(i+7),n=blastNoise(seed,i+87),p=point(a,body*(.12+t*(.35+n*.78)),body*(.19+rise*(.38+n*.99)));
  const grow=(.39+rise*.63)*(1+n*.45);
  c.globalAlpha=smokeFade*(rapid?.54:.85)*(.64+n*.36);
  blastCell(r,p,body*grow,body*grow*.78,BLAST_SOOT,i%6);
  stats.smoke++;
 }
 if(flash>0){
  const expand=.52+(1-flash)*1.15,heat=flash**.46;
  const p=point(0,0,body*(.30+rise*.6)),w=body*(rapid?1.04:1.29)*expand;
  c.globalAlpha=heat*.60;blastCell(r,p,w*1.63,w*.90,BLAST_FIRE);
  for(let i=0;i<(rapid?3:7);i++){
   const a=angle(i+24),n=blastNoise(seed,i+71);
   const q=point(a,body*expand*(.19+n*.5),body*(.20+rise*.73+n*.31));
   c.globalAlpha=heat*(.53+n*.28);
   blastCell(r,q,w*(.38+n*.5),w*(.36+n*.57),i%3?BLAST_FIRE:BLAST_HOT,i%6);
  }
  c.globalAlpha=heat*.92;blastCell(r,p,w,w*.84,BLAST_HOT);
  c.globalAlpha=flash**.75;
  const s=p.scale,core=w*s*(.21+.24*flash);
  r.rect(p.x-core,p.y-core*.25,core*2,core*.60,'#fff1bd');
  r.rect(p.x-core*.28,p.y-core*.83,core*.55,core*1.57,'#fff9db');
  r.rect(p.x-core*.34,p.y-core*.28,core*.68,core*.68,'#fffbea');
  stats.flame=rapid?6:10;
 }
 dust(true);
 for(let i=0;i<(rapid?9:25);i++){
  const a=angle(i+37),n=blastNoise(seed,i+102);
  const travel=radius*(.28+n*.72),air=body*(.28+n*.99);
  const age=clamp(t*(.88+n*.5),0,1),tailAge=Math.max(0,age-(rapid?.16:.22)*(1-n*.33));
  const at=u=>point(a,travel*(1-(1-u)**2),Math.max(1,air*u*(3.2-3.1*u)));
  const p=at(age),q=at(tailAge),s=p.scale;
  const glow=Math.max(0,1-age)**1.16;
  if(glow===0)continue;
   sparkLight(r,'shellSpark',q,p,s,glow,i);
  c.globalAlpha=glow*.35;
  r.line(q,p,'#c8733f',Math.max(1,(rapid?2:3.65)*s));
  c.globalAlpha=glow*(.57+n*.4);
  r.line(q,p,i%3===0?'#fff2bc':'#ffc276',Math.max(1,(1.1+n*1.3)*s));
  r.rect(p.x-1.15*s,p.y-.9*s,(2+i%3)*s,2*s,i%3===0?'#fffbea':'#e68e4e');
  stats.sparks++;
  if(!rapid&&i%(3*particleStep)===0){
   const chip=s*(2.3+n*4),flip=i%2?-1:1;
   c.globalAlpha=Math.max(0,1-t)**.68;
   r.poly([{x:p.x-chip,y:p.y+chip*.45},{x:p.x+chip*.4,y:p.y-chip*flip},{x:p.x+chip,y:p.y+chip*.3}], '#4e423c');
   r.line({x:p.x-chip,y:p.y+chip*.45},{x:p.x+chip*.4,y:p.y-chip*flip},'#ac8565',Math.max(1,s));
   stats.debris++;
  }
 }
 c.restore();
 return stats;
}

export function drawArmorRicochet(r,e){
 const c=r.ctx,t=clamp(1-e.life/e.duration,0,1);
 if(t===1)return;
 const projectImpact=impactProjector(r,e),origin=projectImpact(e.x,e.z,e.h),s=origin.scale,fade=(1-t)**.72;
 flashLight(r,'shellSpark',origin,84,fade*fade);
 const shellPoint=progress=>{
  const travel=285*progress, lift=progress*(160-38*progress);
  return projectImpact(e.x+e.dx*travel,e.z+e.dz*travel,e.h+lift);
 };
 c.save();
 if(t<.46){
  const flash=1-t/.46,x=origin.x,y=origin.y,radius=(12+(1-flash)*6)*s;
  c.globalAlpha=flash*.64;
  r.rect(x-radius,y-4*s,2*radius,8*s,'#e77c3a');
  r.rect(x-4*s,y-radius,8*s,2*radius,'#e77c3a');
  c.globalAlpha=flash**.65;
  r.rect(x-8*s,y-3*s,16*s,6*s,'#ffce72');
  r.rect(x-3*s,y-8*s,6*s,16*s,'#fff5ce');
  r.rect(x-3*s,y-3*s,6*s,6*s,'#fffbe3');
 }
 const start=Math.max(0,t-.62),tip=shellPoint(t);
 let last=shellPoint(start);
 for(let i=1;i<=7;i++){
  const progress=i/7,next=shellPoint(start+(t-start)*progress);
  c.globalAlpha=fade*(.15+.47*progress);
  r.line(last,next,'#ea783a',Math.max(3,(4+8*progress)*s));
  c.globalAlpha=fade*(.36+.64*progress);
  r.line(last,next,i>=6?'#fff1c5':'#ffd083',Math.max(2,(2+4*progress)*s));
  if(i>=5)tracerLight(r,last,next,Math.max(2,4*s),fade*progress,'gold',i===7,'shellTracer');
  last=next;
 }
 c.globalAlpha=fade;
 r.rect(tip.x-4*s,tip.y-2*s,8*s,4*s,'#ffbd6a');
 r.rect(tip.x-2*s,tip.y-s,4*s,2*s,'#fffbe4');
 const heading=Math.atan2(e.dz,e.dx),spreadAge=Math.min(1,t*1.24),spreadTravel=1-(1-spreadAge)**1.45;
 for(let i=0;i<16;i++){
  const angle=heading+((i%8)-3.5)*.26+(i<8?-.08:.1),dx=Math.cos(angle),dz=Math.sin(angle);
  const reach=(46+i%5*17)*spreadTravel;
  const lift=e.h+(30+i%4*19)*t*(2.4-1.75*t);
  const back=Math.max(0,reach-(9+i%4*4)*(1-.42*t));
  const head=projectImpact(e.x+dx*reach,e.z+dz*reach,lift);
  const tail=projectImpact(e.x+dx*back,e.z+dz*back,lift-8*t);
  sparkLight(r,'shellSpark',tail,head,s,fade,i);
  c.globalAlpha=fade*(.66+(i%3)*.15);
  r.line(tail,head,i%2?'#ffb15d':'#fff0c2',Math.max(1,(1.5+i%3*.75)*s));
  const chip=(i%3===0?4:2)*s;
  r.rect(head.x-chip/2,head.y-chip/2,chip,chip,i%2?'#ffcc7f':'#fffbe0');
 }
 c.restore();
}

export const COAX_TRACER_STYLE=Object.freeze({length:110,glowWidth:5,bodyWidth:2,coreWidth:2,trailLength:220,historyPoints:14});
export const ABRAMS_CANNON_TRACER_STYLE=Object.freeze({length:110,glowWidth:12,bodyWidth:6,coreWidth:4,trailLength:260,historyPoints:14});
export const LEOPARD_CANNON_TRACER_STYLE=Object.freeze({...ABRAMS_CANNON_TRACER_STYLE,trailLength:EUROPEAN_CANNON_WAKES.leopardCannon.LENGTH,trailWidth:6,trailGlowWidth:14,tipWidth:9,tipHeight:5});
export const ABRAMS_PENETRATOR_TRACER_STYLE=Object.freeze({length:190,glowWidth:30,bodyWidth:19,coreWidth:10,trailLength:ABRAMS_PENETRATOR_TRAIL.LENGTH,trailWidth:9,trailGlowWidth:17,historyPoints:14,tipWidth:22,tipHeight:12});
const LEOPARD_CRITICAL_TRACER_STYLE=Object.freeze({...LEOPARD_CANNON_TRACER_STYLE,trailLength:LEOPARD_CRITICAL_TRAIL.LENGTH,trailWidth:5,trailGlowWidth:11,tipWidth:9,tipHeight:5});
export const BMPT_TRACER_STYLE=Object.freeze({length:105,glowWidth:6,bodyWidth:2,coreWidth:2,trailLength:235,historyPoints:14});
export const CV90_TRACER_STYLE=Object.freeze({length:58,glowWidth:9,bodyWidth:4,coreWidth:3,trailLength:EUROPEAN_CANNON_WAKES.cv90Cannon.LENGTH,trailWidth:4,trailGlowWidth:9,historyPoints:14,tipWidth:7,tipHeight:4});
const ZBL_MOTHER_TRACER_STYLE=Object.freeze({length:125,glowWidth:16,bodyWidth:8,coreWidth:5,trailLength:170,historyPoints:5,tipWidth:13,tipHeight:8});
const COAX_TRACER_COLORS=['#c99b58','#d59545','#f0c779','#fff1b3','#fff7d2'];
const ABRAMS_PENETRATOR_COLORS=['#6eb7b9','#499eb3','#86e0dc','#c9fff0','#f0fff5'];
const LEOPARD_CRITICAL_COLORS=['#e43c45','#b91b33','#fa423e','#ff968a','#ffd0c7'];
const BMPT_TRACER_COLORS=['#bb8d61','#db834c','#ffc16d','#ffedaf','#fff3c9'];
const CV90_TRACER_COLORS=['#efb268','#c9884c','#f0ad60','#fff3c1','#fff8d1'];
const LEOPARD_CANNON_COLORS=['#d5ddce','#b69d72','#ffc779','#fff1b8','#fff7d2'];
const ZBL_MOTHER_TRACER_COLORS=['#b26944','#d65b2e','#ffac51','#ffe3a1','#fff8ce'];
function coaxPoint(b,back){
 const distance=Math.max(0,(b.distance??0)-back);
 return {x:b.x-b.dx*back,z:b.z-b.dz*back,h:bulletHeightAt(b,distance)};
}
// Project a hit on the visible plating along the actual round's line. Pinning
// the raw X/H coordinates to the target's centre depth translates the entire
// final streak (by as much as a vehicle's half-depth on an oblique shot).
function levPlating(r,armor,x,y,end){
 const dx=end.x-x,dy=end.y-y;
 let first=Infinity;
 for(const contour of armor.contours){
  let a=contour.at(-1);
  let p=r.project(a.x,armor.z,a.h);
  for(const b of contour){
   const q=r.project(b.x,armor.z,b.h);
   const sx=q.x-p.x,sy=q.y-p.y,den=dx*sy-dy*sx;
   if(Math.abs(den)>1e-8){
    const step=((p.x-x)*sy-(p.y-y)*sx)/den;
    const along=((p.x-x)*dy-(p.y-y)*dx)/den;
    if(step>=0&&step<first&&along>=0&&along<=1)first=step;
   }
   p=q;
  }
 }
 return first===Infinity?null:{x:x+first*dx,y:y+first*dy};
}
export function projectileProjection(r,b,muzzleOrigin,contact=null){
 const world=({x,z,h})=>r.project(x,z,h);
 if(b.canisterFragment)return world;
 if(b.tankBore?.levTarget){
  const pose=b.tankBore,{origin}=pose,{pivot,muzzle}=levScreenBore(r,pose);
  const fraction=pose.clipped?Math.hypot(origin.x-pose.root.x,origin.z-pose.root.z)/Math.max(.0001,pose.cannonLength):1;
  const x=pivot.x+(muzzle.x-pivot.x)*fraction,y=pivot.y+(muzzle.y-pivot.y)*fraction;
  const direction=world({x:origin.x+b.dx*b.aimDistance,z:origin.z+b.dz*b.aimDistance,h:b.targetH});
  const edge=b.levArmor&&levPlating(r,b.levArmor,x,y,direction);
  const range=Math.max(.001,edge?b.levArmor.distance:contact?b.distance:b.aimDistance);
  const endpoint=edge??(contact?world(contact):direction);
  return point=>{
   const t=Math.max(0,((point.x-origin.x)*b.dx+(point.z-origin.z)*b.dz)/range);
   return {x:x+(endpoint.x-x)*t,y:y+(endpoint.y-y)*t,scale:muzzle.scale};
  };
 }
 // A BMPT round aimed at an armor plate can descend during flight.
 // Render that height continuously through to its swept impact.
 if(b.weapon==='BMPTAutocannon'&&Number.isFinite(b.targetH)&&b.targetH!==b.startH)return world;
 if(b.tankBore?.straight){
  const {root,muzzle,axis,origin,clipped}=b.tankBore;
  const pivot=world(root),tip=world(muzzle),vx=tip.x-pivot.x,vy=tip.y-pivot.y;
  const depth=VEHICLE_AIM_RULES.DEPTH_SCALE;
  const direction=Math.atan2(vy,vx)+Math.atan2(b.dz*depth,b.dx)-Math.atan2(axis.dz*depth,axis.dx);
  const dx=Math.cos(direction),dy=Math.sin(direction),physical=world(origin);
  const length=Math.hypot(muzzle.x-root.x,muzzle.z-root.z);
  const launch=clipped?((origin.x-root.x)*axis.dx+(origin.z-root.z)*axis.dz)/length:1;
  const x=pivot.x+vx*launch,y=pivot.y+vy*launch;
  const armorContact=b.roofArmorContact;
  if(b.weapon==='AbramsRemote'&&(armorContact||b.aimDistance>0&&Number.isFinite(b.targetH)&&b.targetH!==b.startH)){
   const range=armorContact?.distance??b.aimDistance;
   const end=world(armorContact??{x:origin.x+b.dx*range,z:origin.z+b.dz*range,h:b.targetH});
   // A roof gun can change height more than the depth projection changes along
   // its barrel. Advance by physical range so steep shots cannot stall at launch.
   return point=>{
    const progress=Math.max(0,((point.x-origin.x)*b.dx+(point.z-origin.z)*b.dz)/range);
    return {x:x+(end.x-x)*progress,y:y+(end.y-y)*progress};
   };
  }
  // Use the fixed barrel pose for the whole shot, including the impact trace.
  // Project true flight progress onto that line to retain depth perspective.
  return point=>{
   const actual=world(point),distance=Math.max(0,(actual.x-physical.x)*dx+(actual.y-physical.y)*dy);
   return {x:x+dx*distance,y:y+dy*distance};
  };
 }
 if(b.tankBore?.clipped)return world;
 if(b.tankBore){
  const {origin,axis}=b.tankBore;
  const bore=tankBoreScreen(r,b.tankBore,axis),launch=bore.at(origin),heading={dx:b.dx,dz:b.dz};
  const sourceArt=muzzleOrigin?.originalAsset?world(muzzleOrigin):launch;
  return point=>{
   const actual=world(point),distance=(point.x-origin.x)*b.dx+(point.z-origin.z)*b.dz;
   // The tank's dimensions are rendered as a straight sprite. Lock the
   // first span to that bore, then smoothly hand off to the actual world
   // projection. Beyond the muzzle transition, impact coordinates are exact.
   if(distance>=165)return actual;
   const local=bore.at(point,launch,heading);
   const t=clamp((distance-38)/(165-38),0,1),blend=t*t*(3-2*t);
   return {x:actual.x+(sourceArt.x-launch.x)*(1-blend),
    y:actual.y+(local.y-actual.y+sourceArt.y-launch.y)*(1-blend),scale:actual.scale};
  };
 }
 if(!isVehicleGun(b.weapon)||![b.originX,b.originZ,b.startH,b.range,b.dx,b.dz].every(Number.isFinite)||b.range<=0)return world;
 const from={x:b.originX,z:b.originZ,h:b.startH};
 const reference=Math.min(b.range,b.aimDistance||b.range);
 const target={x:from.x+b.dx*reference,z:from.z+b.dz*reference,h:bulletHeightAt(b,reference)};
 const physical=world(from),end=world(target),muzzle=muzzleOrigin&&!b.muzzleClipped?world(muzzleOrigin):physical;
 const dx=end.x-physical.x,dy=end.y-physical.y,length=dx*dx+dy*dy;
 if(length<1e-6)return world;
 // If the visual barrel reaches beyond a very close target, use the swept
 // origin so the tracer still travels towards the point of impact.
 const start=(end.x-muzzle.x)*dx+(end.y-muzzle.y)*dy>0?muzzle:physical;
 // Fix the line at the shot's muzzle. Camera projection can otherwise bend a
 // depth ray, and following the live barrel moves old rounds as it traverses.
 return point=>{
  const actual=world(point),progress=Math.max(0,((actual.x-physical.x)*dx+(actual.y-physical.y)*dy)/length);
  return {x:start.x+(end.x-start.x)*progress,y:start.y+(end.y-start.y)*progress};
 };
}
function drawLightVehicleTracer(r,b,muzzleOrigin,style,kind,colors,opacity,contact,live=true){
 const channel=kind==='coax'?'gunTracer':'shellTracer',energy=opacity;
 opacity*=lightInk(r,channel);
 const [trailColor,glowColor,bodyColor,coreColor,tipColor]=colors;
 const travel=Math.min(style.length,Math.max(0,b.distance??0)),headWorld={x:b.x,z:b.z,h:b.h??48},tailWorld=coaxPoint(b,travel),c=r.ctx,limit=Math.min(style.trailLength,Math.max(0,b.distance??0));
 const project=impactTraceProjection(r,projectileProjection(r,b,muzzleOrigin),headWorld,contact);
 const history=(b.trail||[]).map(p=>({...p,back:Math.hypot(b.x-p.x,b.z-p.z)})).filter(p=>p.back<=limit+1e-7);
 if(limit>0&&(!history.length||history[0].back<limit-1e-7))history.unshift({...coaxPoint(b,limit),back:limit});
 if(!history.length||history.at(-1).back>1e-7)history.push({...headWorld,back:0});
 c.save();let trailSegments=0;
 for(let i=1;i<history.length;i++){const a=history[i-1],p=history[i];c.globalAlpha=opacity*(.08+.28*(1-a.back/Math.max(1,limit)));r.line(project(a),project(p),trailColor,2);trailSegments++;}
 const visualHead=project(headWorld),visualTail=project(tailWorld);
 tracerLight(r,visualTail,visualHead,style.bodyWidth,energy,'gold',live,channel);
 c.globalAlpha=.32*opacity;r.line(visualTail,visualHead,glowColor,style.glowWidth);c.globalAlpha=.92*opacity;r.line(visualTail,visualHead,bodyColor,style.bodyWidth);c.globalAlpha=opacity;
 const core=coaxPoint(b,travel*.3),tipWidth=style.tipWidth??3,tipHeight=style.tipHeight??2;
 r.line(project(core),visualHead,coreColor,style.coreWidth);if(live)r.rect(visualHead.x-Math.floor(tipWidth/2),visualHead.y-tipHeight/2,tipWidth,tipHeight,tipColor);c.restore();
 if(b.ace)aceTrace(r,visualTail,visualHead,style.bodyWidth,energy,channel);
 return {kind,length:travel,glowWidth:style.glowWidth,bodyWidth:style.bodyWidth,trailLength:style.trailLength,historyPoints:style.historyPoints,trailSegments,tailWorld,trailWorld:history.map(({x,z,h})=>({x,z,h}))};
}
export function drawCoaxProjectile(r,b,muzzleOrigin){
 return drawLightVehicleTracer(r,b,muzzleOrigin,COAX_TRACER_STYLE,'coax',COAX_TRACER_COLORS,1);
}
export function drawBmptProjectile(r,b,muzzleOrigin,opacity=1,contact,live=true){
 return drawLightVehicleTracer(r,b,muzzleOrigin,BMPT_TRACER_STYLE,'bmptAutocannon',BMPT_TRACER_COLORS,opacity,contact,live);
}
export function drawCv90Projectile(r,b,muzzleOrigin,opacity=1){
 return drawFadingCannonTrace(r,b,muzzleOrigin,europeanCannonTracers.cv90Cannon,opacity,true);
}
function drawTankCannonProjectile(r,b,muzzleOrigin,style,kind,trailColor,opacity){
 const energy=opacity;
 opacity*=lightInk(r,'shellTracer');
 const travel=Math.min(style.length,Math.max(0,b.distance??0)),headWorld={x:b.x,z:b.z,h:b.h??66},tailWorld=coaxPoint(b,travel),c=r.ctx,limit=Math.min(style.trailLength,Math.max(0,b.distance??0));
 const project=projectileProjection(r,b,muzzleOrigin);
 const history=(b.trail||[]).map(p=>({...p,back:Math.hypot(b.x-p.x,b.z-p.z)})).filter(p=>p.back<=limit+1e-7);
 if(limit>0&&(!history.length||history[0].back<limit-1e-7))history.unshift({...coaxPoint(b,limit),back:limit});
 if(!history.length||history.at(-1).back>1e-7)history.push({...headWorld,back:0});
 c.save();let trailSegments=0;
 for(let i=1;i<history.length;i++){const a=history[i-1],p=history[i];c.globalAlpha=opacity*(.1+.3*(1-a.back/Math.max(1,limit)));r.line(project(a),project(p),trailColor,5);trailSegments++;}
 const visualHead=project(headWorld),visualTail=project(tailWorld);
 tracerLight(r,visualTail,visualHead,style.bodyWidth,energy,'gold',true,'shellTracer');
 c.globalAlpha=.36*opacity;r.line(visualTail,visualHead,'#cb8141',style.glowWidth);c.globalAlpha=.94*opacity;r.line(visualTail,visualHead,'#ffc779',style.bodyWidth);c.globalAlpha=opacity;
 const core=coaxPoint(b,travel*.38);r.line(project(core),visualHead,'#fff1b8',style.coreWidth);r.rect(visualHead.x-4,visualHead.y-2,9,5,'#fff7d2');c.restore();
 if(b.ace)aceTrace(r,visualTail,visualHead,style.bodyWidth,energy,'shellTracer');
 return {kind,length:travel,glowWidth:style.glowWidth,bodyWidth:style.bodyWidth,coreWidth:style.coreWidth,trailLength:style.trailLength,historyPoints:style.historyPoints,trailSegments,tailWorld,trailWorld:history.map(({x,z,h})=>({x,z,h}))};
}
export function drawAbramsCannonProjectile(r,b,muzzleOrigin){
 return drawTankCannonProjectile(r,b,muzzleOrigin,ABRAMS_CANNON_TRACER_STYLE,'abramsCannon','#ae8e65',1);
}
export function drawLeopardCannonProjectile(r,b,muzzleOrigin,opacity=1){
 return drawFadingCannonTrace(r,b,muzzleOrigin,europeanCannonTracers.leopardCannon,opacity,true);
}
function drawFadingCannonTrace(r,b,muzzleOrigin,{style,kind,colors},opacity,live,contact){
 const energy=opacity;
 opacity*=lightInk(r,'shellTracer');
 const c=r.ctx;
 const [trail,glow,body,core,tip]=colors;
 const distance=Math.max(0,b.distance??0),limit=Math.min(style.trailLength,distance),travel=Math.min(style.length,distance);
 const tailWorld=coaxPoint(b,travel),headWorld=coaxPoint(b,0);
 const project=impactTraceProjection(r,projectileProjection(r,b,muzzleOrigin),headWorld,contact);
 // Sample the straight shot path so a long simulation step still gives a smooth fade.
 const trailWorld=limit>0?Array.from({length:style.historyPoints},(_,i)=>coaxPoint(b,limit*(1-i/(style.historyPoints-1)))):[headWorld];
 c.save();
 for(let i=1;i<trailWorld.length;i++){
  const strength=i/(trailWorld.length-1),a=project(trailWorld[i-1]),p=project(trailWorld[i]);
  c.globalAlpha=opacity*strength*.18;r.line(a,p,glow,style.trailGlowWidth);
  c.globalAlpha=opacity*strength*.52;r.line(a,p,trail,style.trailWidth);
 }
 const hue=kind==='abramsPenetrator'?'cyan':kind==='leopardCriticalCannon'?'red':'gold';
 // Both phases illuminate the same travelled span. The hot core is short,
 // but the wake must already be visible before the round hits the target.
 const head=project(headWorld),wake=project(trailWorld[0]);
 tracerLight(r,wake,head,style.trailWidth,energy*(live?1:.59),hue,live,'shellTracer');
 if(live){
  const tail=project(tailWorld);
  c.globalAlpha=.37*opacity;r.line(tail,head,glow,style.glowWidth);
  c.globalAlpha=.94*opacity;r.line(tail,head,body,style.bodyWidth);
  c.globalAlpha=opacity;r.line(project(coaxPoint(b,travel*.38)),head,core,style.coreWidth);
  r.rect(head.x-style.tipWidth/2,head.y-style.tipHeight/2,style.tipWidth,style.tipHeight,tip);
 }
 c.restore();
 if(b.ace){
  aceTrace(r,wake,head,style.trailWidth,energy*.43,'shellTracer',hue);
  if(live)aceTrace(r,project(tailWorld),head,style.bodyWidth,energy,'shellTracer',hue);
 }
 return {...style,kind,length:live?travel:0,trailSegments:trailWorld.length-1,tailWorld,trailWorld};
}
const abramsPenetrator={style:ABRAMS_PENETRATOR_TRACER_STYLE,kind:'abramsPenetrator',colors:ABRAMS_PENETRATOR_COLORS};
const leopardCriticalCannon={style:LEOPARD_CRITICAL_TRACER_STYLE,kind:'leopardCriticalCannon',colors:LEOPARD_CRITICAL_COLORS};
const europeanCannonTracers={
 cv90Cannon:{style:CV90_TRACER_STYLE,kind:'cv90Cannon',colors:CV90_TRACER_COLORS},
 leopardCannon:{style:LEOPARD_CANNON_TRACER_STYLE,kind:'leopardCannon',colors:LEOPARD_CANNON_COLORS},
};
export function drawEuropeanCannonTrail(r,b,muzzleOrigin,opacity,contact){
 return drawFadingCannonTrace(r,b,muzzleOrigin,europeanCannonTracers[b.tracerStyle],opacity,false,contact);
}
export function drawAbramsPenetratorProjectile(r,b,muzzleOrigin){
 return drawFadingCannonTrace(r,b,muzzleOrigin,abramsPenetrator,1,true);
}
export function drawAbramsPenetratorTrail(r,b,muzzleOrigin,opacity){
 return drawFadingCannonTrace(r,b,muzzleOrigin,abramsPenetrator,opacity,false);
}
export function drawLeopardCriticalCannonTrail(r,b,muzzleOrigin,opacity,contact){
 return drawFadingCannonTrace(r,b,muzzleOrigin,leopardCriticalCannon,opacity,false,contact);
}
export function drawLeopardCriticalImpact(r,e){
 const age=clamp(1-e.life/e.duration,0,1);
 if(age>=1)return;
 const c=r.ctx,projectImpact=impactProjector(r,e),origin=projectImpact(e.x,e.z,e.h),s=origin.scale;
 const heading=Math.atan2(e.dz,e.dx),reach=(1-(1-age)**2)*1.25,fade=(1-age)**.85;
 flashLight(r,'shellSpark',origin,118,fade**2,'red');
 c.save();
 for(let i=0;i<36;i++){
  const fan=i<24;
  const angle=heading+(fan?Math.PI+(i*7%24-11.5)*.12:(i-24)*TAU/12);
  const dx=Math.cos(angle),dz=Math.sin(angle);
  const distance=reach*(fan?95+i%8*24:40+i%5*16);
  const lift=(48+i%7*33)*age*(2.2-1.7*age);
  const tail=Math.max(0,distance-(18+i%6*7)*(1-age*.55));
  const head=projectImpact(e.x+dx*distance,e.z+dz*distance,e.h+lift);
  const end=projectImpact(e.x+dx*tail,e.z+dz*tail,e.h+lift*.8);
  sparkLight(r,'shellSpark',end,head,s*1.3,fade,i);
  c.globalAlpha=fade*.52;r.line(end,head,'#f34a2e',Math.max(2,(4+i%4)*s));
  c.globalAlpha=fade;r.line(end,head,i%3?'#ffd37b':'#fff7d6',Math.max(1.5,(2+i%3)*s));
  if(i%3===0){
   const size=Math.max(2,(3+i%4)*s);
   r.rect(head.x-size/2,head.y-size/2,size,size,'#fff3b2');
  }
 }
 const flash=Math.max(0,1-age/.33),span=(30+age*34)*s;
 if(flash>0){
  c.globalAlpha=flash*.65;
  r.rect(origin.x-span,origin.y-5*s,2*span,10*s,'#ed4131');
  r.rect(origin.x-5*s,origin.y-span,10*s,2*span,'#ed4131');
  c.globalAlpha=flash**.64;
  r.rect(origin.x-23*s,origin.y-3*s,46*s,6*s,'#ffae51');
  r.rect(origin.x-3*s,origin.y-21*s,6*s,42*s,'#ffae51');
  r.rect(origin.x-8*s,origin.y-6*s,16*s,12*s,'#fffae6');
 }
 c.restore();
}
function drawArmorPenetrationSparks(r,e,progress){
 const c=r.ctx,projectImpact=impactProjector(r,e),point=projectImpact(e.x,e.z,e.h);
 const s=point.scale,heading=Math.atan2(e.dz,e.dx),fade=(1-progress)**.62;
 const spreadAge=1-(1-progress)**1.65;
 flashLight(r,'shellSpark',point,104,fade**2);
 c.save();
 for(let i=0;i<30;i++){
  const angle=heading+(i*11%30-14.5)*.074,dx=Math.cos(angle),dz=Math.sin(angle);
  const distance=(48+i%8*18)*spreadAge,behind=Math.max(0,distance-(20+i%5*6)*(1-progress*.43));
  const rise=((i%7)-2)*27*progress-25*progress*progress;
  const head=projectImpact(e.x+dx*distance,e.z+dz*distance,e.h+rise);
  const tail=projectImpact(e.x+dx*behind,e.z+dz*behind,e.h+rise*.65);
  sparkLight(r,'shellSpark',tail,head,s*1.13,fade,i);
  c.globalAlpha=fade*.78;r.line(tail,head,'#ff993f',Math.max(2.5,s*(4+i%4)));
  c.globalAlpha=fade;r.line(tail,head,i%3?'#ffd981':'#fff6d2',Math.max(1.5,s*(2+i%2)));
  if(i%3===0){
   const chip=Math.max(1.5,s*(4+i%2));
   r.rect(head.x-chip/2,head.y-chip/2,chip,chip,'#fff6d2');
  }
 }
 const flash=1-progress;
 c.globalAlpha=flash**1.5*.9;
 r.rect(point.x-21*s,point.y-5*s,42*s,10*s,'#ff9d4c');
 r.rect(point.x-5*s,point.y-17*s,10*s,34*s,'#ff9d4c');
 c.globalAlpha=flash**1.5;
 r.rect(point.x-12*s,point.y-2*s,24*s,4*s,'#ffd981');
 r.rect(point.x-2*s,point.y-10*s,4*s,20*s,'#ffd981');
 r.rect(point.x-5*s,point.y-4*s,10*s,8*s,'#fff6d2');
 c.restore();
}
export function drawPenetratorImpact(r,e){
 const progress=clamp(1-e.life/(e.duration??.16),0,1);
 if(progress>=1)return;
 if(e.armored){drawArmorPenetrationSparks(r,e,progress);return;}
 const c=r.ctx,point=r.project(e.x,e.z,e.h),s=point.scale,rotation=Math.atan2(e.dz,e.dx);
 flashLight(r,'shellSpark',point,59,1-progress,'cold');
 c.save();c.globalAlpha=(1-progress)**.8;
 for(let i=0;i<9;i++){
  const angle=rotation+(i-4)*.22,dx=Math.cos(angle),dz=Math.sin(angle);
  const distance=(15+i%3*12)*progress;
  const tip=r.project(e.x+dx*distance,e.z+dz*distance,e.h+(i%3-1)*progress*24);
  const tail=r.project(e.x+dx*Math.max(0,distance-9),e.z+dz*Math.max(0,distance-9),e.h+(i%3-1)*progress*17);
  sparkLight(r,'shellSpark',tail,tip,s,1-progress,i);
  r.line(tail,tip,ABRAMS_PENETRATOR_COLORS[2+i%3],Math.max(1,s*2));
 }
 r.rect(point.x-2*s,point.y-2*s,4*s,4*s,ABRAMS_PENETRATOR_COLORS[4]);c.restore();
}
export function drawZblCanisterBurst(r,e){
 const p=r.project(e.x,e.z,e.h),c=r.ctx;
 const t=clamp(1-e.life/e.duration,0,1),s=p.scale;
 const rotation=Math.atan2(e.dz,e.dx),offsets=e.pelletOffsets??[],heat=(1-t)**3;
 flashLight(r,'dragonSpark',p,92,heat);
 c.save();
 const flare=(24+30*t)*s,rim=(11+16*t)*s;
 c.globalAlpha=heat*.38;
 r.rect(p.x-flare,p.y-rim,2*flare,2*rim,'#e47a3d');
 r.rect(p.x-rim,p.y-flare*.6,2*rim,1.2*flare,'#e47a3d');
 c.globalAlpha=heat*.94;
 r.rect(p.x-flare*.85,p.y-3*s,1.7*flare,6*s,'#ffba6d');
 r.rect(p.x-4*s,p.y-flare*.5,8*s,flare,'#ffba6d');
 r.rect(p.x-12*s,p.y-7*s,24*s,14*s,'#ffedaf');
 c.globalAlpha=heat;
 r.rect(p.x-7*s,p.y-5*s,14*s,10*s,'#fffbe0');
 // The bright shell break stays at the split point while sparks follow the pellet cone.
 for(let i=0;i<Math.ceil(offsets.length/2);i++){
  const angle=rotation+offsets[i*2],reach=(28+i%4*14)*(1+2.2*t);
  const dx=Math.cos(angle),dz=Math.sin(angle),rise=(i%4-1.5)*reach*.065;
  const head=r.project(e.x+dx*reach,e.z+dz*reach,e.h+rise);
  const tail=r.project(e.x+dx*reach*.28,e.z+dz*reach*.28,e.h+rise*.28);
  sparkLight(r,'dragonSpark',tail,head,s,1-t,i);
  c.globalAlpha=(1-t)*.46;
  r.line(tail,head,'#ff8f4b',Math.max(2,5*s));
  c.globalAlpha=(1-t)*(.55+i%3*.12);
  r.line(tail,head,i%3===0?'#fff2be':'#ffbe70',Math.max(1,2.4*s));
 }
 c.restore();
}

export function drawZblDragonImpact(r,e){
 const t=clamp(1-e.life/e.duration,0,1);
 if(t>=1)return null;
 const {x,z,h=0,surface}=e,projectImpact=impactProjector(r,e),p=projectImpact(x,z,h),c=r.ctx,s=p.scale;
 const hard=surface!=='unit',rotation=Math.atan2(e.dz,e.dx)+(hard?Math.PI:0);
 const count=surface==='wall'?28:hard?24:18,seed=(e.projectileId??e.shotId??0)%131;
 const fade=1-t,flash=fade**3,flare=(hard?19:15)*s;
 const ink=lightInk(r,'dragonSpark',.4);
 flashLight(r,'dragonSpark',p,hard?94:72,fade**2,'red');
 c.save();
 c.globalAlpha=flash*.72*ink;
 r.rect(p.x-flare,p.y-4*s,2*flare,8*s,'#ef7139');
 r.rect(p.x-3*s,p.y-flare,6*s,2*flare,'#ef7139');
 c.globalAlpha=flash*ink;
 r.rect(p.x-8*s,p.y-5*s,16*s,10*s,'#ffe3a3');
 r.rect(p.x-4*s,p.y-3*s,8*s,6*s,'#fffbe0');
 for(let i=0;i<count;i++){
  const noise=Math.sin((seed+i*17.1)*3.93)*.5+.5;
  const angle=rotation+(i%4===0&&!hard?Math.PI:0)+(2*noise-1)*(hard?1.34:1.02);
  const dx=Math.cos(angle),dz=Math.sin(angle);
  const reach=(12+t*(hard?126:99))*(.46+(i%5)*.12+noise*.2);
  const height=h+(17+i%4*20)*t*(2.4-1.45*t);
  const back=Math.max(0,reach-(11+i%4*6)*(.7+fade*.3));
  const head=projectImpact(x+dx*reach,z+dz*reach,height);
  const tail=projectImpact(x+dx*back,z+dz*back,height-(4+i%3*3)*fade);
  sparkLight(r,'dragonSpark',tail,head,s*1.17,fade,i);
  c.globalAlpha=fade*.56*ink;
  r.line(tail,head,'#e04d26',Math.max(2,(5+i%3)*s));
  c.globalAlpha=fade*(.75+i%3*.11)*ink;
  r.line(tail,head,i%3?'#ffc96f':'#fff3bf',Math.max(1,(1.8+i%3*.55)*s));
  const chip=(i%4===0?5:3)*s;
  r.rect(head.x-chip/2,head.y-chip/2,chip,chip,i%3?'#ffd16f':'#fffbe0');
 }
 c.restore();
 return {surface,sparks:count,flash};
}

export function drawZblMotherProjectile(r,b,muzzleOrigin,opacity=1,contact,live=true){
 return drawLightVehicleTracer(r,b,muzzleOrigin,ZBL_MOTHER_TRACER_STYLE,'zblMotherShell',ZBL_MOTHER_TRACER_COLORS,opacity,contact,live);
}

export function drawZblFragmentTracer(r,b,opacity=1,live=true,contact){
 const length=Math.min(ZBL_FRAGMENT_TRAIL.LENGTH,b.distance??0);
 if(length<=0||opacity<=0)return;
 const project=impactTraceProjection(r,({x,z,h})=>r.project(x,z,h),coaxPoint(b,0),contact);
 const at=back=>project(coaxPoint(b,back));
 const head=at(0),middle=at(length*.53),tail=at(length),s=head.scale,c=r.ctx;
 tracerLight(r,tail,head,Math.max(1,2.4*s),opacity*.75,'gold',live,'shellTracer');
 opacity*=lightInk(r,'shellTracer');
 c.save();
 c.globalAlpha=.24*opacity;
 r.line(tail,head,'#ef9550',Math.max(2,5.5*s));
 c.globalAlpha=.48*opacity;
 r.line(tail,middle,'#db7f4e',Math.max(1,1.6*s));
 c.globalAlpha=.85*opacity;
 r.line(middle,head,'#ffc477',Math.max(1.4,2.4*s));
 c.globalAlpha=opacity;
 r.line(at(length*.22),head,'#ffe9aa',Math.max(1,1.6*s));
 if(live)r.rect(head.x-1.5*s,head.y-s,3*s,2*s,'#fff8d5');
 if(b.ace)aceTrace(r,tail,head,Math.max(1.5,2.45*s),opacity*.74,'shellTracer');
 c.restore();
}

function drawHeavyRpgFlight(r,b,opacity,contact,live){
 const headWorld={x:b.x,z:b.z,h:b.h},c=r.ctx;
 const project=impactTraceProjection(r,point=>r.project(point.x,point.z,point.h),headWorld,contact),head=project(headWorld);
 const limit=Math.min(HEAVY_RPG_TRAIL.LENGTH,b.distance);
 c.save();
 for(let back=limit;back>=15;back-=16){
  const phase=back/HEAVY_RPG_TRAIL.LENGTH,puff=coaxPoint(b,back);
  puff.h+=phase*28+Math.sin(back*.24+b.shotId)*3;
  const p=project(puff),size=(5+phase*16)*head.scale;
  c.globalAlpha=opacity*(.49-.34*phase);
  r.rect(p.x-size*.5,p.y-size*.32,size,size*.64,'#aeb2a2');
  r.rect(p.x-size*.31,p.y-size*.49,size*.61,size*.23,'#c8c7b3');
  c.globalAlpha=opacity*(.26-.17*phase);
  r.rect(p.x-size*.29,p.y+size*.26,size*.65,size*.27,'#626b64');
 }
 if(live){
  const aimDistance=Math.min(34,Math.max(1,b.distance)),bodyRear=project(coaxPoint(b,aimDistance*.60));
  const flameRear=project(coaxPoint(b,aimDistance));
  tracerLight(r,flameRear,bodyRear,Math.max(2,4*head.scale),opacity,'gold',true,'exhaustLight');
  c.globalAlpha=.8*opacity*lightInk(r,'exhaustLight',0);
  r.line(flameRear,bodyRear,'#d47b3c',Math.max(2,7*head.scale));
  r.line(flameRear,bodyRear,'#ffe2a2',Math.max(1,3*head.scale));
  c.globalAlpha=opacity;
  if(b.ace)aceTrace(r,project(coaxPoint(b,Math.min(64,b.distance))),bodyRear,Math.max(2,5*head.scale),opacity,'exhaustLight');
  r.line(bodyRear,head,'#263433',Math.max(2,7*head.scale));
  r.line(bodyRear,head,'#aba373',Math.max(1,4*head.scale));
  r.rect(head.x-2*head.scale,head.y-2*head.scale,4*head.scale,4*head.scale,'#eecea0');
 }
 c.restore();
}

export function drawProjectile(r,b,muzzleOrigin,opacity=1,contact,live=true){
 if(b.weapon==='HeavyRPG')return drawHeavyRpgFlight(r,b,opacity,contact,live);
 if(b.tracerStyle==='abramsPenetrator')return drawAbramsPenetratorProjectile(r,b,muzzleOrigin);
 if(b.tracerStyle==='leopardCriticalCannon')return drawFadingCannonTrace(r,b,muzzleOrigin,leopardCriticalCannon,1,true);
 if(b.tracerStyle==='leopardCannon')return drawLeopardCannonProjectile(r,b,muzzleOrigin);
 if(b.weapon==='AbramsCannon')return drawAbramsCannonProjectile(r,b,muzzleOrigin);
 if(b.weapon==='AbramsCoax')return drawCoaxProjectile(r,b,muzzleOrigin);
 if(b.weapon==='BMPTAutocannon')return drawBmptProjectile(r,b,muzzleOrigin);
 if(b.tracerStyle==='cv90Cannon')return drawCv90Projectile(r,b,muzzleOrigin);
 if(b.canisterShell)return drawZblMotherProjectile(r,b,muzzleOrigin);
 if(b.canisterFragment)return drawZblFragmentTracer(r,b);
 const headWorld={x:b.x,z:b.z,h:b.h??48};
 const project=b.tankBore?.levTarget?projectileProjection(r,b,null,contact):impactTraceProjection(r,projectileProjection(r,b,muzzleOrigin),headWorld,contact);
 const cannon=b.visual==='cannon'||b.blastRadius>0,hmg=b.visual==='hmg';
 const length=b.pellet?24:cannon?58:b.tracerStyle==='hyenaHMG'?HYENA_TRACER.LENGTH:hmg?ROOF_MG_TRACER.LENGTH:34;
 const travel=Math.min(length,Math.max(1,b.distance||0)),head=project(headWorld),c=r.ctx;
 const tailWorld=isVehicleGun(b.weapon)?coaxPoint(b,Math.min(travel,Math.max(0,b.distance??0))):{x:b.x-b.dx*travel,z:b.z-b.dz*travel,h:b.h??48};
 const tail=project(tailWorld);
 const channel=cannon?'shellTracer':'gunTracer';
 tracerLight(r,tail,head,cannon?4:hmg?2.5:b.pellet?1.2:1.95,opacity*(b.pellet?.72:1),'gold',live,channel);
 opacity*=lightInk(r,channel);
 c.save();c.globalAlpha=opacity*(cannon?.3:.2);r.line(tail,head,cannon?'#c9884c':'#d7b16a',cannon?9:hmg?5:4);c.globalAlpha=.85*opacity;r.line(tail,head,cannon?'#f0ad60':'#e8c580',cannon?4:hmg?2:1);c.globalAlpha=opacity;
 const core={x:head.x+(tail.x-head.x)*.25,y:head.y+(tail.y-head.y)*.25};r.line(core,head,'#fff3c1',cannon?3:2);if(live)r.rect(head.x-(cannon?3:1),head.y-(cannon?2:1),cannon?7:b.pellet?2:3,cannon?4:2,'#fff8d1');
 if(b.ace)aceTrace(r,tail,head,cannon?4:hmg?2.5:b.pellet?1.2:1.95,opacity,channel);
 if(cannon&&live){
  for(let i=1;i<=3;i++){
   const d=travel+i*14;
   if(d>b.distance)break;
   const point=isVehicleGun(b.weapon)?coaxPoint(b,d):{x:b.x-b.dx*d,z:b.z-b.dz*d,h:b.h??48};
   const p=project(point);c.globalAlpha=.25/i;r.rect(p.x-2-i,p.y-2-i,4+i*2,3+i,'#afa18b');
  }
 }
 c.restore();
}
