import {BATTLE_RULES,COALITION_FACTIONS} from './battle-rules.js';
import {ARMOR_CONFLICT_RULES,isReinforcementMode} from './game-modes.js';

// Keep even depth spacing through the center while staggering adjacent rows.
export const REAR_LAYOUT=Object.freeze({
  inset:420,
  layerOffsets:Object.freeze([230,128,26]),
  layerDepthOffsets:Object.freeze([-12,0,12]),
  segmentDepths:Object.freeze(Array.from({length:12},(_,index)=>39+index*62)),
  gunDepths:Object.freeze([172,380,588]),
  segmentWidth:92,segmentDepth:48,segmentHeight:52,
  segmentHp:4500,
});

export const TOWER_FORTIFICATION=Object.freeze({radius:380,segments:12,width:92,depth:60,height:52,hp:4500});

export const AIRSTRIKE_REAR_NOTICE='空袭范围不得覆盖敌方后方阵地。';
const rearAirstrikeDepth=Math.max(...REAR_LAYOUT.layerOffsets)+REAR_LAYOUT.segmentWidth/2;
const hostileRear=(game,team)=>game.rearDefenses?.find(rear=>rear.team!==team);
export const rearAirstrikeEdge=rear=>rear.frontX+rear.facing*rearAirstrikeDepth;

/** Protection extends from the map edge to the field side of the foremost sandbags. */
export function airstrikeRearClear(game,team,point,reach=0){
  const rear=hostileRear(game,team);
  return !rear||(point.x-rearAirstrikeEdge(rear))*rear.facing>=reach-1e-8;
}

export function airstrikeForwardPoint(game,team,point,reach){
  const rear=hostileRear(game,team);
  if(!rear||(point.x-rearAirstrikeEdge(rear))*rear.facing>=reach)return point;
  return {...point,x:rearAirstrikeEdge(rear)+rear.facing*reach};
}

export function isHostileSandbag(cover,team){
  return cover.team!==team&&cover.type==='sandbag'&&cover.rearDefense&&!cover.terrainSolid&&!cover.indestructible&&
    Number.isFinite(cover.hp)&&cover.hp>0;
}

export function airCannonCover(game,point,target,team){
  const coverId=target?.covering?.coverId;
  const occupied=coverId==null?null:game.covers?.find(cover=>cover.id===coverId&&game.blocksCoverFor(cover,team)&&airstrikeRearClear(game,team,cover));
  return occupied??game.covers?.find(cover=>isHostileSandbag(cover,team)&&airstrikeRearClear(game,team,cover)&&game.coverDistance(point,cover)===0);
}

// Damage falls off from the first point on the barricade reached by the blast.
export function damageAirstrikeCover(game,point,radius,damage,attacker,{reach=radius,edgeScale=0,within,hitIds,protectRear=true}={}){
  for(const cover of game.covers??[]){
    if(!isHostileSandbag(cover,attacker.team)||hitIds?.has(cover.id)||within&&!within(cover)||protectRear&&!airstrikeRearClear(game,attacker.team,cover))continue;
    const distance=game.coverDistance(point,cover);
    if(distance>reach+1e-8)continue;
    const scale=1-(1-edgeScale)*Math.min(distance/radius,1);
    if(game.damageCover(cover,damage*scale,attacker,'blast')>0)hitIds?.add(cover.id);
  }
}

export function createTowerBarricade(game){
  const tower=game.state.signalTower,{radius,segments,width,depth,height,hp}=TOWER_FORTIFICATION;
  // Offset the ring by half a segment so its four principal approaches share the largest openings.
  for(let index=0;index<segments;index++){
    const angle=(index+.5)*Math.PI*2/segments;
    game.covers.push({id:`tower-bag-${index}`,type:'sandbag',team:tower.team,coverGroup:'signal-tower',
      towerBarricade:true,rearDefense:true,x:tower.x+Math.cos(angle)*radius,z:tower.z+Math.sin(angle)*radius,
      w:width,d:depth,h:height,hp,maxHp:hp});
  }
}

export function baseAnchor(team,width=BATTLE_RULES.FIELD_WIDTH,depth=BATTLE_RULES.FIELD_DEPTH){
  const facing=team===1?-1:1;
  const frontX=team===1?width-REAR_LAYOUT.inset:REAR_LAYOUT.inset;
  return {x:frontX-facing*140,z:depth/2,frontX,facing,team};
}

import {breachBase,createBreachDefenses} from './breakthrough.js';
export function unitBaseAnchor(game,unit){
  if(game.state?.breakthrough)return breachBase(game,unit.team);
  const rear=game.coalitionBase?.(unit.ownerFaction);
  return rear?{...rear,frontX:rear.x+180,facing:1,team:0,ownerFaction:unit.ownerFaction}:baseAnchor(unit.team,game.width,game.depth);
}

export function approachEnemyRearDefense(game,unit,enemy){
  if(unit.kind!=='human'||unit.order||!isReinforcementMode(game.config.mode))return null;
  const rear=game.rearDefenses.find(line=>line.team===enemy.team);
  if(!rear)return null;
  const {facing}=rear,target=enemy.x*facing;
  const outerEdge=rear.frontX*facing+REAR_LAYOUT.layerOffsets[0]+REAR_LAYOUT.segmentWidth/2;
  if(target>=outerEdge)return null;
  const edge=game.covers.reduce((front,c)=>c.coverGroup===rear.coverGroup&&c.type==='sandbag'&&c.hp>0
    ?Math.max(front,c.x*facing+c.w/2):front,-Infinity);
  // An enemy inside intact cover may be unreachable. Approach on the field side
  // while keeping the assigned firing lane and the original combat target.
  if(target>=edge||unit.x*facing<=edge)return null;
  return {x:(edge+unit.radius+20)*facing,z:unit.laneZ??unit.z};
}

function defenseAnchors(game){
  if(game.state?.breakthrough)return [0,1].map(team=>breachBase(game,team));
  if(game.coalition)return (game.coalitionFactions??COALITION_FACTIONS).map(ownerFaction=>unitBaseAnchor(game,{team:0,ownerFaction}));
  return defendedTeams(game).map(team=>baseAnchor(team,game.width,game.depth));
}

// Monsters have no crew-served weapons, barricades or human supply stations.
export function defendedTeams(game){
  if(game.config?.mode!=='Monster')return [0,1];
  const monsterTeam=game.state?.monsterTeam??(Number(game.config?.playerTeam)===1?0:1);
  return [0,1].filter(team=>team!==monsterTeam);
}

// Supply props do not block the vehicle unloading lane or infantry navigation.
export function createSupplyStations(game){
  game.supplyStations=defenseAnchors(game).flatMap(rear=>{
    const {team,ownerFaction}=rear;
    const main={id:`supply${ownerFaction??team}`,type:'supply',team,x:ownerFaction?rear.x:rear.x-rear.facing*95,z:rear.z,w:82,d:58,h:46,facing:rear.facing,...(ownerFaction?{ownerFaction}:{})};
    if(game.config?.mode!=='ArmorConflict')return [main];
    const spacing=game.depth*.3;
    return Array.from({length:ARMOR_CONFLICT_RULES.SUPPLY_STATIONS_PER_SIDE},(_,i)=>{
      const side=i-1;
      return side===0?main:{...main,id:`${main.id}-${side<0?'north':'south'}`,z:main.z+side*spacing};
    });
  });
  return game.supplyStations;
}

export const STATION_BOOST=Object.freeze({seconds:15,bonus:.5});
// Integrate only the time spent under the boost, even on its last partial tick.
export function stationRepairTime(game,station,dt){
 const end=station?.boostUntil;
 if(!end)return dt;
 const boosted=Math.max(0,Math.min(game.time,end)-Math.max(game.time-dt,end-STATION_BOOST.seconds));
 return dt+boosted*STATION_BOOST.bonus;
}

/** Use the closest friendly point, keeping coalition faction stores separate. */
export function nearestSupplyStation(game,unit){
  let nearest,best=Infinity;
  for(const station of game.supplyStations??[]){
    if(station.team!==unit.team||game.coalition&&station.ownerFaction!==unit.ownerFaction)continue;
    const distance=(unit.x-station.x)**2+(unit.z-station.z)**2;
    if(distance<best){nearest=station;best=distance;}
  }
  return nearest;
}

export function createRearDefenses(game){
  if(game.state?.breakthrough)return createBreachDefenses(game);
  const depth=game.depth||BATTLE_RULES.FIELD_DEPTH,width=game.width||BATTLE_RULES.FIELD_WIDTH,coverDepth=game.map?.sourceDepth||depth;
  game.rearDefenses=[];
  if(game.coalition){
    game.covers=game.covers.filter(c=>c.towerBarricade||c.type!=='sandbag'&&c.type!=='pk');
    return game.rearDefenses;
  }
  // Idempotence is useful when the map is rebuilt without retaining owners.
  game.covers=game.covers.filter(c=>!c.rearDefense&&!/^base[01](?:-|$)/.test(c.id)&&!/^pk[01](?:-|$)/.test(c.id));
  // The Monster half is open terrain, including neutral sandbags authored in
  // the map itself. Crates and the human half retain their original geometry.
  if(game.config?.mode==='Monster'){
    const monsterTeam=game.state?.monsterTeam??(Number(game.config?.playerTeam)===1?0:1);
    game.covers=game.covers.filter(c=>!(['sandbag','pk'].includes(c.type)&&(monsterTeam===1?c.x>=width/2:c.x<=width/2)));
  }
  for(const anchor of defenseAnchors(game)){
    const {team,ownerFaction}=anchor,suffix=ownerFaction??team,coverGroup=`rear-${suffix}`;
    const ownership=ownerFaction?{ownerFaction}:{};
    const positionZ=z=>ownerFaction?anchor.z+z-380:z*depth/760;
    const segments=REAR_LAYOUT.layerOffsets.flatMap((offset,layer)=>REAR_LAYOUT.segmentDepths.map((z,index)=>({
      ...ownership,id:layer===0?(index===2?`base${suffix}`:`base${suffix}-${index}`):`base${suffix}-layer${layer+1}-${index}`,
      x:anchor.frontX+anchor.facing*offset,z:positionZ(z+REAR_LAYOUT.layerDepthOffsets[layer]),w:REAR_LAYOUT.segmentWidth,d:ownerFaction?REAR_LAYOUT.segmentDepth:REAR_LAYOUT.segmentDepth*coverDepth/760,h:REAR_LAYOUT.segmentHeight,
      type:'sandbag',team,rearDefense:true,defenseLayer:layer,defenseSegment:layer*REAR_LAYOUT.segmentDepths.length+index,
      coverGroup,facing:anchor.facing,hp:REAR_LAYOUT.segmentHp,maxHp:REAR_LAYOUT.segmentHp,
    })));
    const guns=REAR_LAYOUT.gunDepths.map((z,index)=>({
      ...ownership,id:index===1?`pk${suffix}`:`pk${suffix}-${index===0?'upper':'lower'}`,
      x:anchor.frontX-anchor.facing*55,z:positionZ(z),w:48,d:42,h:75,
      type:'pk',team,owner:null,reservation:null,ammo:BATTLE_RULES.FIXED_PK_MAGAZINE,magSize:BATTLE_RULES.FIXED_PK_MAGAZINE,reloadTime:0,
      rearDefense:true,coverGroup,sector:index,facing:anchor.facing,fireClearance:true,
      mountX:anchor.frontX-anchor.facing*90,mountZ:positionZ(z),
    }));
    game.covers.push(...segments,...guns);
    game.rearDefenses.push({...anchor,coverGroup,segments:segments.map(s=>s.id),guns:guns.map(g=>g.id)});
  }
  return game.rearDefenses;
}
