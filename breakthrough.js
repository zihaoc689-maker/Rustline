import {BREACH_RULES as R} from './game-modes.js';
import {BATTLE_RULES} from './battle-rules.js';
import {grantExperience} from './veterancy.js';

export const lineName=line=>['A 线','B 线','指挥中心'][line];
export const breachInfantry=u=>u?.kind==='human'&&u.hp>0&&!['wounded','death','ride'].includes(u.state);
import {population,pace,heavySlotsFor} from './match-options.js';
export const breachSeats=(g,team)=>Math.max(0,Math.min(population(g)-g.armorConflictInfantryCount(team),g.state.reserves[team]));
export const rangeTo=(u,p)=>Math.hypot(u.x-p.x,u.z-p.z);

export function initBreakthrough(g){
 const s=g.state;
 s.reserves=[R.RESERVES,Infinity];
 const sites=g.map.breakthrough.sites.map(p=>({...p,status:p.line?'locked':'open',work:0,operator:null,fuseAt:null,plants:0,defuses:0}));
 s.breakthrough={line:0,sites,active:sites.slice(0,2),endAt:R.TIME,unlockAt:0,cleared:0,overtime:false,
  events:[],calls:[],nextPlan:0,nextSupply:[pace(g,13),pace(g,20)],nextAI:[.9,7],planted:0,disarmed:0,
  byTeam:[{actions:0,rescues:0,received:0},{actions:0,rescues:0,received:0}]};
}

export function breachBase(g,team){
 const line=g.state.breakthrough.line,lines=g.map.breakthrough.lines;
 const x=team?lines[line]+785:line===0?365:lines[line-1]+535;
 const facing=team?-1:1;
 return {x,z:g.depth/2,frontX:x+facing*165,facing,team};
}

export function breachDeployment(g,team,i){
 const base=breachBase(g,team),p=g.state.breakthrough.active[i%2]??g.state.breakthrough.active[0];
 const column=Math.floor(i/8),row=Math.floor(i/2)%4;
 if(team)return {x:p.x+145+column*107,z:p.z+(row-1.5)*72};
 return {x:base.x+60+column*94,z:g.depth*(i%2?.695:.305)+(row-1.5)*112};
}

// Only the current sector has active emplacements. A captured building stays a
// ruin. Guns in a lost line cannot keep reserving AI operators in the rear.
export function createBreachDefenses(g){
 const b=g.state.breakthrough;
 for(const u of g.units){
  if(u.mounted?.breachPosition)g.dismount(u);
  if(u.covering&&g.covers.some(c=>c.id===u.covering.coverId&&c.breachPosition))g.releaseCover(u);
 }
 g.covers=g.covers.filter(c=>!c.breachPosition);
 g.rearDefenses=[0,1].map(team=>{
  const base=breachBase(g,team),segments=[],guns=[],coverGroup='line-'+b.line+'-'+team;
  function bag(x,z){
   const i=segments.length,id=coverGroup+'-bag'+i;
   const hp=team?1250:1500;
   segments.push(id);
   g.covers.push({type:'sandbag',x,z,id,w:94,d:56,h:52,hp,maxHp:hp,team,facing:base.facing,
    rearDefense:true,defenseLayer:0,defenseSegment:i,breachPosition:true,coverGroup});
  }
  if(team===0){
   for(const f of [.26,.74])for(const offset of [-53,53])bag(base.x+330,Math.round(g.depth*f)+offset);
  }else{
   for(let i=0;i<2;i++){
    const p=b.active[i]??b.active[0],sign=i?1:-1;
    const z=Math.round(p.z+sign*(b.line===2?279:192)),x=p.x+49;
    const id=coverGroup+'-pk'+i;
    guns.push(id);
    g.covers.push({id,type:'pk',team,x,z,w:48,d:42,h:75,mountX:x+34,mountZ:z,
     facing:-1,fireClearance:true,owner:null,reservation:null,rearDefense:true,breachPosition:true,
     ammo:BATTLE_RULES.FIXED_PK_MAGAZINE,magSize:BATTLE_RULES.FIXED_PK_MAGAZINE,reloadTime:0,sector:i,coverGroup});
    bag(x-114,z-34);bag(x-114,z+34);
    bag(p.x+101,p.z-sign*(b.line===2?150:234));
    // Staggered sandbags screen the command bunker. Leave gaps on both
    // flanks so a smoke-covered assault can still go around the front.
    if(b.line===2){
     bag(p.x-177,p.z+sign*34);
     bag(p.x-186,p.z+sign*102);
    }
   }
  }
  return {...base,coverGroup,segments,guns};
 });
 if(g.state.logistics)g.state.logistics.plans=g.covers.filter(c=>c.breachPosition&&c.type==='sandbag').map(c=>({...c}));
 for(const station of g.supplyStations??[]){
  const base=breachBase(g,station.team);
  Object.assign(station,{x:base.x-base.facing*95,z:base.z});
 }
 if(g.fieldSupport)g.fieldSupport.nextAssignment=0;
 g._navigationGraphs?.clear();
 return g.rearDefenses;
}

export function routeBreachTruck(g,car){
 const base=breachBase(g,car.team);
 // Choose an unobstructed service lane wide enough for the entire truck.
 // It reverses along the same segment, even if the front advances meanwhile.
 const offsets=[-48,82,-128,136,-185,185,-230,230,-306,306,-380,380,-452,452];
 const lanes=offsets.filter(dz=>!g.covers.some(c=>{
  const rear=(base.x-c.x)*base.facing;
  return Math.abs(c.z-base.z-dz)<(c.d+car.d)/2+5&&rear<565+(c.w+car.w)/2+6&&rear>-80-(c.w+car.w)/2-6;
 }));
 const z=base.z+((car.expedited&&lanes.find(dz=>Math.abs(dz-lanes[0])>car.d+5))||lanes[0]||0);
 const entry=base.x-base.facing*565;
 Object.assign(car,{x:entry,z,targetX:base.x+base.facing*80,terrainIndex:1});
 car.terrainRoute=[{x:entry,z},{x:car.targetX,z}];
 if(car.team===0)g.state.reserves[0]-=car.cargo.length;
 g.state.breakthrough.byTeam[car.team].received+=car.cargo.length;
}

export function reinforceBreach(g){
 const b=g.state.breakthrough;
 for(let team=0;team<2;team++){
  if(g.time<b.nextSupply[team])continue;
  const open=breachSeats(g,team);
  if(open<1)continue;
  const alive=g.units.filter(u=>u.team===team&&breachInfantry(u)).length;
  const n=Math.min(open,team?alive<12?10:5:alive<12?11:7);
  if(g.dispatchVehicle(team,n))b.nextSupply[team]=g.time+pace(g,team?(b.line?19:25):39);
 }
}

export function breachNotice(g,text,point,type='breach'){
 const b=g.state.breakthrough;
 b.events.push({text,at:g.time});
 if(b.events.length>8)b.events.shift();
 g.emit(type,{text,x:point?.x??g.width/2,z:point?.z??g.depth/2,site:point?.id});
}

export function workableSite(g,u){
 const b=g.state.breakthrough;
 if(!b||g.time<b.unlockAt||!u?.team&&(b.overtime||g.time>b.endAt+1e-8)||g.state.winner!==null||!breachInfantry(u)||u.h>1||u.mounted||u.action)return null;
 return b.active.find(p=>p.status===(u.team?'armed':'open')&&rangeTo(u,p)<=R.RADIUS)??null;
}

function clearWork(p){
 p.operator=null;p.work=0;p.volunteer=null;p.controlled=false;
}

// A single uninterrupted hold is required. Queue work during the actor step
// and validate it after projectiles, so an incapacitated operator cannot finish.
export function workBreach(g,u){
 const p=workableSite(g,u);
 if(!p)return false;
 if(p.operator!==null&&p.operator!==u.id||p.volunteer!=null&&p.volunteer!==u.id)return false;
 p.volunteer=u.id;
 if(u.covering)g.releaseCover(u);
 u.crouched=true;u.running=false;u.moving=false;
 u.facing=p.x<u.x?-1:1;u.aimX=p.x;u.aimZ=p.z;
 u.tacticalState=u.team?'defuse':'plant';
 return true;
}

function advanceWork(g,p,dt){
 const b=g.state.breakthrough;
 const u=p.volunteer==null?null:g.units.find(a=>a.id===p.volunteer);
 if(!u||workableSite(g,u)!==p){clearWork(p);return;}
 const controlled=u.id===g.playerId;
 if(p.operator!==u.id||p.controlled!==controlled)p.work=0;
 p.operator=u.id;p.volunteer=null;p.controlled=controlled;
 p.work+=dt;
 if(p.work+1e-8<(u.team?R.DEFUSE:R.PLANT))return;
 clearWork(p);
 b.byTeam[u.team].actions++;
 grantExperience(g,u,u.team?16:12);
 if(u.team){
  p.status='open';p.fuseAt=null;b.disarmed++;p.defuses++;
  breachNotice(g,p.id+' '+p.name+' · 炸药已拆除',p,'breachSafe');
 }else{
  p.status='armed';p.fuseAt=g.time+R.FUSE;p.alarmAt=g.time;b.planted++;p.plants++;
  if(b.line>0&&g.time>=(b.reliefReady??0)){
   b.nextSupply[1]=Math.min(g.time+1,b.nextSupply[1]);b.reliefReady=g.time+(b.line===2?28:48);
  }
  breachNotice(g,p.id+' '+p.name+' · 已安放炸药，20 秒后引爆',p,'breachArmed');
 }
 b.nextPlan=0;
}

function blast(g,p){
 const b=g.state.breakthrough;
 clearWork(p);p.status='destroyed';p.blastAt=g.time;p.fuseAt=null;b.cleared++;b.nextPlan=0;
 g.effect('explosion',p,{life:.65,duration:.65,radius:185});
 g.effect('cameraShake',p,{life:.36,duration:.36,strength:9,maxPixels:9});
 g.emit('explosion',{x:p.x,z:p.z,support:true});
 breachNotice(g,p.id+' '+p.name+' 已摧毁',p);
 if(b.active.some(site=>site.status!=='destroyed'))return;
 if(b.line===2){g.finish(0,'指挥中心已摧毁，进攻方突破全部防线');return;}
 b.line++;b.active=b.sites.filter(s=>s.line===b.line);
 b.endAt=Math.max(b.endAt,g.time)+R.EXTRA;
 b.overtime=false;b.unlockAt=g.time+R.REGROUP;b.gatherAt=null;
 g.state.reserves[0]+=R.BONUS;
 // A line change calls up fresh defenders at the next command post. Existing
 // survivors, riders and casualties still occupy their normal roster slots.
 const reinforcements=Math.min(b.line===2?R.CAP:29,breachSeats(g,1));
 const heavySlots=heavySlotsFor(g)-g.units.filter(u=>u.team===1&&u.hp>0&&u.supportRole==='heavy').length;
 for(let i=0;i<reinforcements;i++){
  const p=b.active[i%2]??b.active[0];
  g.spawnUnit(1,{x:p.x+(b.line===2?415:316)+Math.floor(i/8)*72,z:p.z+(Math.floor(i/2)%4-1.5)*101+(b.line===2?(i%2?255:-255):0),reinforcement:true,
   ...(i<Math.min(b.line===2?4:2,heavySlots)?{supportRole:'heavy',weapon:b.line===2&&i>=2?'HeavyFlamethrower':'HeavyRPG'}:{})});
 }
 b.byTeam[1].received+=reinforcements;
 b.nextSupply=[g.time+pace(g,10),g.time+pace(g,R.REGROUP)];b.focusAt=0;b.reliefReady=0;
 // Each new command post opens with a budget for counter-battery fire.
 const s=g.state.support;
 if(b.line===2){
  // The command depot holds one relief vehicle. It still needs points and
  // respects the shared one-vehicle cap and the player's automation settings.
  s.readyAt[1].armor=Math.min(g.time,s.readyAt[1].armor);
  s.readyAt[1].mortar=Math.min(g.time+R.REGROUP,s.readyAt[1].mortar);
  b.nextAI[1]=g.time;
 }
 s.points[1]+=R.DEFENSE_BUDGET;s.earned[1]+=R.DEFENSE_BUDGET;
 g.emit('supportPoints',{team:1,amount:R.DEFENSE_BUDGET,reason:'regroup'});
 for(const u of g.units){
  if(u.kind==='human'){
   u.order=null;u.breachSite=null;u.breachPost=null;u.woundedRetreatGoal=null;u.navPath=[];u.navUntil=0;u.fieldCover=null;
   if(u.covering)g.releaseCover(u);
  }
 }
 createBreachDefenses(g);
 breachNotice(g,'防线失守 · 向'+lineName(b.line)+'转移，15 秒后开放　+50 后备　+2 分钟',b.active[0],'breachAdvance');
}

export function advanceBreakthrough(g,dt){
 const b=g.state.breakthrough;
 if(g.state.winner!==null)return;
 if(b.unlockAt&&g.time+1e-8>=b.unlockAt){
  b.unlockAt=0;
  b.nextPlan=0;
  for(const p of b.active)p.status='open';
  // Tanks already fielded on B must accompany their infantry into C.
  for(const u of g.units)if(u.kind==='tank'&&u.hp>0&&u.id!==g.playerId&&!u.order){
   const p=b.active[0];
   u.deployTarget={x:p.x-440,z:p.z};u.deploymentComplete=false;
   u.navGoal=null;u.navPath=[];u.rally=null;
   if(u.repairRoute)u.repairRoute.front=u.deployTarget;
  }
  breachNotice(g,lineName(b.line)+' 已开放，补给站和增援点已前移',b.active[0],'breachAdvance');
 }
 for(const p of b.active){
  if(p.status==='destroyed'||p.status==='locked')continue;
  if(p.status==='armed'&&p.fuseAt<=g.time+1e-8){blast(g,p);continue;}
  if(p.status==='armed'&&p.alarmAt<=g.time){
   const left=p.fuseAt-g.time;
   g.emit('breachAlarm',{x:p.x,z:p.z,urgent:left<=5});
   p.alarmAt=g.time+(left>10?1:left>5?.55:left>2?.32:.18);
  }
  advanceWork(g,p,dt);
 }
}

export function checkBreachVictory(g){
 const s=g.state,b=s.breakthrough;
 if(s.winner!==null)return;
 const armed=b.active.some(p=>p.status==='armed');
 const out=s.reserves[0]<=0&&!g.units.some(u=>u.team===0&&u.kind==='human'&&u.hp>0&&u.state!=='death'&&u.state!=='wounded');
 if(g.time+1e-8<b.endAt&&!out)return;
 if(armed){
  if(!b.overtime)breachNotice(g,'加时 · 等待场上炸药引爆或拆除',b.active[0]);
  b.overtime=true;return;
 }
 g.finish(1,out?'进攻方后备耗尽，已无步兵可继续爆破':'防守成功，进攻时间耗尽');
}
