import {BANNER,bannerWall,mistSight} from './banner-rules.js';
import {igniteAssaultGround} from './incendiary-support.js';
import {segmentClear,straightTravelLimit} from './terrain-navigation.js';
import {clamp,distance} from './catalog.js';
import {airstrikeForwardPoint,airstrikeRearClear} from './fortifications.js';

const live=u=>u.hp>0&&!(u.h>100)&&!u.invulnerable&&!u.destroyed&&u.state!=='death'&&u.state!=='wounded'&&u.state!=='ride';
const vehicle=u=>u.kind==='tank'||u.vehicleKind==='bradley';
const gas=BANNER.mist;

// Only X matters for a full-depth wall. Slide one weighted window across the
// front and keep its centre clear of the enemy rear, including the half-width.
export function chooseBannerPoint(game,team,enemies){
 const rank=u=>vehicle(u)?3:u.supportRole==='heavy'?2:1;
 const width=Math.min(game.width,gas.width),half=width/2;
 const sorted=enemies.filter(e=>e.team!==team&&live(e)&&airstrikeRearClear(game,team,e)).sort((a,b)=>a.x-b.x);
 let best=null,score=0,left=0;
 for(let right=0;right<sorted.length;right++){
  score+=rank(sorted[right]);
  while(sorted[right].x-sorted[left].x>width)score-=rank(sorted[left++]);
  const count=right-left+1;
  if(best&&(score<best.score||score===best.score&&count<=best.count))continue;
  const middle=(sorted[right].x+sorted[left].x)/2;
  const aim=airstrikeForwardPoint(game,team,bannerWall(game,middle),half);
  if(!aim||aim.x<half||aim.x>game.width-half)continue;
  best={...aim,count,score};
 }
 return best;
}

export function deployBannerAssault(game,team,owner,truck){
 const r=truck?BANNER.truck:BANNER.runners;
 const forward=team?-1:1,base=game.coalitionBase(owner);
 const x=base?.x??(team?game.width-245:245);
 const z=base?.z??game.depth/2;
 const common={team,ownerFaction:owner,supportFaction:BANNER.KEY,expires:game.time+r.life,
  startedAt:game.time,stall:0,hp:r.hp,maxHp:r.hp};
 const group=[];
 if(truck){
  const car={...common,id:++game.id,kind:'armor',name:'死亡快车',vehicleKind:'bradley',bannerTruck:true,
   referenceGroundModel:'RedTruck',groundTransport:true,w:355,d:124,age:0,life:r.life,trackDistance:0,
   x,z,h:0,direction:forward,facing:forward,movementDirection:0,state:'idle',phase:'charging',
   radius:62,aimX:x+forward*300,aimZ:z,missiles:[]};
  game.resolveCover(car,0,0);
  game.supports.push(car);group.push(car);
  game.emit('vehicle',{team,support:true,x:car.x,z:car.z});
 }else{
  const spacing=Math.min(base?96:320,(game.depth-100)/(r.count-1));
  for(let i=0;i<r.count;i++){
   const lane=clamp(z+(i-(r.count-1)/2)*spacing,40,game.depth-40);
   const u=game.spawnUnit(team,{x,z:lane,ownerFaction:owner,weapon:'Blade',supportRole:'runner'});
   Object.assign(u,common,{supportRole:'runner',medkits:0,grenades:0,cooldown:0,chargeGroup:group[0]?.id??u.id});
   group.push(u);
  }
 }
 for(const u of group){
  // No mouse destination. Between waves the group advances toward the front
  // and waits for a live target, without detonating on an empty rally point.
  u.chargePoint={x:game.state.signalTower?.x??game.width/2,z:u.z};
  if(!acquireChargeTarget(game,u))u.seekAt=game.time;
 }
 return group;
}

function acquireChargeTarget(game,u){
 const assigned=new Map();
 if(!u.bannerTruck)for(const ally of game.units){
  if(ally!==u&&ally.chargeGroup===u.chargeGroup&&ally.targetId!=null&&live(ally))
   assigned.set(ally.targetId,(assigned.get(ally.targetId)??0)+1);
 }
 const reach=mistSight(game,u);
 let best=null,score=Infinity;
 for(const e of game.opponentsOf(u)){
  if(e.team===u.team||!live(e))continue;
  const d=distance(u,e);
  if(!reach||d>reach)continue;
  // For runners, contact wins over a distant priority. Spread them across
  // live opponents, preferring their own lane and a stable pursuit.
  const rank=u.bannerTruck?Number(!vehicle(e)):d<=contactRange(u,e)?-1:(assigned.get(e.id)??0);
  const cost=rank*(game.width+game.depth+400)+d+.22*Math.abs(u.z-e.z)-(e.id===u.targetId?135:0);
  if(cost<score){best=e;score=cost;}
 }
 if(u.targetId!==best?.id)u.pathGoal=null;
 u.targetId=best?.id??null;
 u.seekAt=game.time+.24+(u.id%5)*.022;
 const goal=best??u.chargePoint;
 u.aimX=goal.x;u.aimZ=goal.z;
 return best;
}

function contactRange(u,e){
 return (u.bannerTruck?BANNER.truck:BANNER.runners).trigger+(vehicle(e)?50:0);
}

function expend(game,u){
 delete u.pounce;
 u.detonateHold=0;u.player=false;
 u.hp=0;u.state='death';u.destroyed=true;u.spentCharge=true;u.moving=false;
 u.deathAt=game.time;u.deadTime=0;u.life=0;
 if(!u.bannerTruck)game.setAnim(u,'death');
}

// Entry from killUnit is after death credit. Contact bypasses kill credit.
// Mark both paths before any hit can trigger another charge in the same tick.
export function detonateBannerAssault(game,u){
 if(u.spentCharge)return;
 const {team,x,z,id,ownerFaction,bannerTruck:truck}=u;
 const r=truck?BANNER.truck:BANNER.runners,intercepted=u.state==='death';
 if(intercepted){u.spentCharge=true;u.moving=false;u.detonateHold=0;u.player=false;}
 else{
  expend(game,u);
  // Intercepted vehicles already entered the wreck list in killUnit.
  if(truck){u.wreckVisualAge=0;game.armorWrecks.push(u);}
 }
 const point={x,z,h:truck?43:Math.max(24,(u.h||0)+24)};
 delete u.pounce;
 const attacker={team,x,z,ownerFaction,callId:id,hostileOnly:true,reportSupport:truck?'truckBlast':'runnerBlast'};
 const duration=truck?3.1:1.4;
 game.effect('explosion',point,{kind:'banner',truck:!!truck,sourceId:id,facing:u.direction||u.facing,team,radius:r.radius,duration,life:duration});
 game.effect('cameraShake',point,{duration:.42,life:.42,strength:truck?14:7,maxPixels:truck?14:7,sourceId:id,startedAt:game.time});
 game.emit('explosion',{team,x,z,support:true,unitId:id,kind:attacker.reportSupport});
 igniteAssaultGround(game,u,r);
 game.emit('bannerDetonation',{team,x,z,truck:!!truck,unitId:id,intercepted});
 for(const e of game.combatants()){
  if(e.team===team||!live(e))continue;
  const d=distance(u,e);
  if(d>r.radius)continue;
  const attenuation=game.lineBlocked(u,e)?.35:1;
  const amount=r.damage*(1-.8*d/r.radius)*(vehicle(e)?r.armor:1)*attenuation;
  game.hit(e,amount,{attacker,kind:'blast',knockback:truck?.85:.45});
 }
 for(const c of [...game.covers]){
  if(c.team===team||c.type==='pk')continue;
  const d=game.coverDistance(u,c);
  if(d<r.radius)game.damageCover(c,r.damage*(1-d/r.radius),attacker,'blast',point);
 }
}

// Commit to the locked ground point. A dying target cannot pull the runner
// toward another lane in midair. The body remains a normal hittable unit.
function startPounce(game,u,enemy,dist){
 const rules=BANNER.runners;
 if(dist>rules.diveRange||game.lineBlocked(u,enemy))return false;
 const walls=game.covers.filter(c=>game.blocksCoverFor(c,u.team));
 if(!segmentClear(u,enemy,walls,u.radius,u.radius,true))return false;
 return beginPounce(game,u,enemy,dist);
}

function beginPounce(game,u,enemy,dist){
 const rules=BANNER.runners;
 u.detonateHold=0;
 const dx=enemy.x-u.x,dz=enemy.z-u.z;
 const facing=Math.abs(dx)>2?Math.sign(dx):u.facing||1;
 u.facing=u.gaitFacing=facing;
 u.aimX=enemy.x;u.aimZ=enemy.z;
 u.pounce={targetId:enemy.id,x:u.x,z:u.z,dx,dz,elapsed:0,progress:0,
  duration:Math.max(.155,dist/rules.diveSpeed),height:Math.min(rules.diveHeight,dist*.42)};
 game.emit('bannerPounce',{unitId:u.id,targetId:enemy.id,team:u.team,x:u.x,z:u.z});
 return true;
}

function stepPounce(game,u,dt){
 const jump=u.pounce;
 jump.elapsed+=dt;
 const f=jump.progress=Math.min(1,jump.elapsed/jump.duration);
 const x=jump.x+jump.dx*f,z=jump.z+jump.dz*f;
 u.h=jump.height*4*f*(1-f);
 u.moving=true;
 game.resolveCover(u,x-u.x,z-u.z);
 // Resolve an obstruction that has appeared since takeoff on the near side.
 if(f>=1-1e-8||Math.hypot(u.x-x,u.z-z)>2)detonateBannerAssault(game,u);
}

export function resetAssaultControl(u){
 // Changing hands must not carry over a fuse, a stale target or an old route.
 // A jump already in progress is committed to its landing point.
 u.detonateHold=0;u.targetId=null;u.seekAt=0;u.pathGoal=null;u.stall=0;
}

export function manualDivePoint(game,u,aim){
 const max=BANNER.runners.diveRange;
 const dx=aim?.x-u.x,dz=aim?.z-u.z,len=Math.hypot(dx,dz);
 if(!Number.isFinite(len))return straightTravelLimit(game,u,(u.facing||1)*max,0);
 if(!len)return {x:u.x,z:u.z};
 const scale=Math.min(1,max/len);
 return straightTravelLimit(game,u,dx*scale,dz*scale);
}

function moveTruck(game,u,dx,dz){
 const px=u.x,pz=u.z;
 game.resolveCover(u,dx,dz);
 const moved=Math.hypot(u.x-px,u.z-pz);
 if(Math.abs(u.x-px)>.02)u.direction=Math.sign(u.x-px);
 u.moving=moved>.01;u.facing=u.direction;u.movementDirection=u.moving?u.direction:0;
 u.trackDistance+=moved;
}

function driveAssault(game,u,dt,input){
 const i=game.inputState(input),dive=!u.bannerTruck&&i.melee&&!game.previousInput.melee;
 game.previousInput=i;
 if(game.time<(u.disabledUntil??0)){u.detonateHold=0;return;}
 if(dive){
  const goal=manualDivePoint(game,u,input.aim);
  beginPounce(game,u,goal,distance(u,goal));
  stepPounce(game,u,dt);
  return;
 }
 if(u.bannerTruck){
  const step=BANNER.truck.speed*dt/Math.max(1,Math.hypot(i.x,i.z));
  moveTruck(game,u,i.x*step,i.z*step);
 }else{
  u.aimX=i.aim.x;u.aimZ=i.aim.z;
  game.move(u,i.x,i.z,dt,true);
  if(!u.moving){
   if(Math.abs(i.aim.x-u.x)>3)u.facing=Math.sign(i.aim.x-u.x);
   game.setAnim(u,'idle');
  }
 }
 u.detonateHold=i.fire?(u.detonateHold||0)+dt:0;
 if(u.detonateHold+1e-9>=BANNER.HOLD_SECONDS)detonateBannerAssault(game,u);
}

// Route in the same terrain graph as controllable ground units. Stale locks
// are replaced immediately, while normal target searches are staggered.
export function advanceBannerAssault(game,u,dt,input={}){
 if(!live(u))return;
 const truck=!!u.bannerTruck,r=truck?BANNER.truck:BANNER.runners;
 u.moving=false;
 if(u.pounce){stepPounce(game,u,dt);return;}
 if(game.time>=u.expires){expend(game,u);return;}
 if(u.id===game.playerId){driveAssault(game,u,dt,input);return;}
 if(game.time<(u.disabledUntil??0))return;
 let enemy;
 if(!mistSight(game,u)){
  if(u.targetId!=null)u.pathGoal=null;
  u.targetId=null;u.seekAt=game.time;
 }else{
  enemy=u.targetId!=null&&game.opponentsOf(u).find(e=>e.id===u.targetId&&e.team!==u.team&&live(e));
  if(game.time>=u.seekAt||!enemy&&u.targetId!=null||enemy&&u.bannerGas&&distance(u,enemy)>mistSight(game,u))enemy=acquireChargeTarget(game,u);
 }
 const goal=enemy||u.chargePoint,dist=distance(u,goal);
 if(enemy&&dist<=contactRange(u,enemy)){detonateBannerAssault(game,u);return;}
 if(!truck&&enemy&&startPounce(game,u,enemy,dist)){stepPounce(game,u,dt);return;}
 if(!enemy&&dist<12){if(!truck)game.setAnim(u,'idle');return;}
 u.aimX=goal.x;u.aimZ=goal.z;
 if(!u.pathGoal||distance(goal,u.pathGoal)>90||u.pathUntil<game.time||u.stall>.6){
  u.pathGoal={x:goal.x,z:goal.z};u.pathUntil=game.time+.85;
  u.chargePath=game.route(u,goal);u.stall=0;
 }
 while(u.chargePath.length&&distance(u,u.chargePath[0])<10)u.chargePath.shift();
 const next=u.chargePath[0]??goal,px=u.x,pz=u.z;
 if(truck){
  const len=Math.max(.01,distance(u,next)),step=Math.min(1,r.speed*dt/len);
  moveTruck(game,u,(next.x-u.x)*step,(next.z-u.z)*step);
 }else game.move(u,next.x-u.x,next.z-u.z,dt,true);
 u.stall=Math.hypot(u.x-px,u.z-pz)<dt*3?u.stall+dt:0;
}

// Stagger the launches, then land the entire salvo on the warning beat.
// This keeps the advertised safe interval and the full duration in every lane.
function mortarSalvo(game,s){
 const count=Math.max(3,Math.ceil(s.depth/340)),pitch=s.depth/count;
 const rear=game.coalitionBase?.(s.ownerFaction);
 const originX=rear?.x??(s.team?game.width-100:100),originZ=rear?.z??s.z;
 return Array.from({length:count},(_,i)=>{
  const seed=s.id*2.71+i*3.8,offset=(i+.5)/count-.5;
  const point={x:s.x+s.width*.136*Math.sin(seed),z:pitch*(i+.5+.11*Math.sin(seed*2))};
  const origin={x:originX,z:clamp(originZ+offset*Math.min(720,s.depth*.45),32,s.depth-32)};
  const launchAt=.86*i/(count-1);
  return {origin,point,launchAt,landAt:s.warning,
   peak:clamp(340+distance(origin,point)*.104-100*launchAt,315,845),
   launched:false,landed:false};
 });
}

export function createBannerMist(game,point,team,owner){
 const endsAt=gas.warning+gas.seconds;
 const s={team,ownerFaction:owner,id:++game.id,kind:'banner-mist',age:0,...bannerWall(game,point.x),
  warning:gas.warning,endsAt,life:endsAt+Math.max(gas.adhesion,gas.fade),phase:'warning'};
 s.shells=mortarSalvo(game,s);
 s.field={x:s.x,halfWidth:s.width/2,depth:s.depth,until:game.time+endsAt};
 game.supports.push(s);
 return s;
}

export function advanceBannerMist(game,s){
 if(s.phase==='warning'){
  for(const [index,shell] of s.shells.entries()){
   if(shell.launched||s.age+1e-8<shell.launchAt)continue;
   shell.launched=true;
   if(s.age<shell.landAt)game.emit('bannerMortarLaunch',{...shell.origin,team:s.team,sourceId:s.id,index});
  }
  if(s.age+1e-8<s.warning)return;
  s.phase='active';
  s.field.until=game.time+s.endsAt-s.age;
  game.state.mistVisionUntil=Math.max(game.state.mistVisionUntil??0,s.field.until+gas.recovery);
  for(const [index,shell] of s.shells.entries()){
   shell.landed=true;
   const duration=.88,life=duration-(s.age-shell.landAt);
   if(life<=0)continue;
   game.effect('explosion',shell.point,{kind:'bannerMist',team:s.team,sourceId:s.id,index,life,duration,radius:106});
   game.emit('bannerMortarImpact',{...shell.point,team:s.team,sourceId:s.id,index});
  }
 }
 const now=game.time,ends=now+s.endsAt-s.age;
 if(s.age+1e-8>=s.endsAt)s.phase='fading';
 for(const u of game.combatants()){
  if(u.team===s.team)continue;
  let coat=u.bannerGas;
  if(!live(u)){
   if(coat?.source===s.id)delete u.bannerGas;
   continue;
  }
  const inside=Math.abs(s.x-u.x)<=s.width/2&&u.z>=0&&u.z<=s.depth;
  if(inside&&(s.phase==='active'||s.age<=s.endsAt+1e-8&&coat?.source===s.id)){
   // The clock belongs to the unit. Crossing overlapping walls transfers
   // ownership of the next pulse, never doubles the damage or multiplier.
   if(!coat||coat.until<=now&&coat.source!==s.id)coat=u.bannerGas={nextPulse:now,vehicle:vehicle(u)};
   coat.source=s.id;coat.team=s.team;coat.field=s.field;
   coat.lastExposure=Math.min(now,ends);
   coat.until=coat.lastExposure+gas.adhesion;
  }
  if(coat?.source!==s.id)continue;
  if(!coat.vehicle&&coat.nextPulse<=now+1e-8){
   let ticks=0;
   while(coat.nextPulse<=now+1e-8&&coat.nextPulse<coat.until-1e-8){ticks++;coat.nextPulse+=gas.step;}
   if(ticks){
    const attacker={team:s.team,x:s.x,z:s.z,ownerFaction:s.ownerFaction,callId:s.id,reportSupport:'bannerMist'};
    game.hit(u,gas.damage*ticks,{attacker,kind:'mist'});
   }
  }
  if(now+1e-8>=coat.until||!live(u))delete u.bannerGas;
 }
}
