const newSide=()=>({weapons:new Map(),support:new Map(),rescues:0,captures:0});

export const SUPPORT_REPORT_LABELS=Object.freeze({
 rolling:'滚雷行动',leviathan:'陆地战列舰·利维坦',aegis:'天穹堡垒',swarm:'天罗蜂群',tide:'无尽黑潮',
 runnerBlast:'亡命冲锋',truckBlast:'死亡快车',bannerMist:'毒雾轰击',
 mortar:'迫击炮支援',a10:'A-10 扫射',su25:'苏-25 火箭弹',typhoon:'台风集束炸弹',incendiary:'F-4E 燃烧弹',thermobaric:'苏-34 温压弹',
 rafale:'阵风跟踪导弹',wz10:'WZ10 火力掩护',missile:'空对地导弹',bradleyMissile:'战车导弹',nuke:'战术核弹',
});

export class BattleReport {
 constructor(){this.sides=[newSide(),newSide()];this.factions=new Map();}

 records(team,faction){
  const side=this.sides[team];
  if(!side)return [];
  if(!faction)return [side];
  if(!this.factions.has(faction))this.factions.set(faction,newSide());
  return [side,this.factions.get(faction)];
 }

 recordShot(team,faction,weapon){
  const rows=this.records(team,faction).map(({weapons})=>{
   if(!weapons.has(weapon))weapons.set(weapon,{shots:0,direct:0});
   const row=weapons.get(weapon);row.shots++;return row;
  });
  return {rows,hit:false};
 }

 recordDirect(shot){
  if(!shot||shot.hit)return;
  shot.hit=true;
  if(shot.range){shot.range.hits++;shot.range.accuracy=100*shot.range.hits/shot.range.shots;}
  for(const row of shot.rows)row.direct++;
 }

 recordDamage(attacker,target,damage){
  const support=attacker?.reportSupport;
  if(!support||attacker.team===target.team||!(damage>0))return;
  for(const record of this.records(attacker.team,attacker.ownerFaction))record.support.set(support,(record.support.get(support)??0)+damage);
 }

 recordRescue(team,faction){for(const record of this.records(team,faction))record.rescues++;}
 recordCapture(team,faction){for(const record of this.records(team,faction))record.captures++;}
}

export function beginDrill(g){
 const t=g.training;
 if(t?.phase==='ready'){t.phase='running';t.startedAt=g.time;}
}
export function trainingShot(g,gun,shot){
 const t=g.training;
 if(!t||t.phase==='complete'||!shot||g.playerId!==(gun.supportVehicleId??gun.id))return;
 beginDrill(g);
 shot.range=t.stats;t.stats.shots++;t.stats.accuracy=100*t.stats.hits/t.stats.shots;
}
export function reportProjectileContact(game,projectile,outcome,point=projectile){
 if(outcome==='direct'||outcome==='ricochet')game.roundStats?.recordDirect(projectile.reportShot);
 if(!game.training||game.playerId!==(projectile.sourceVehicleId??projectile.unitId))return;
 const previous=game.training.lastContact;
 if(previous?.time===game.time&&previous.outcome!=='miss'&&outcome==='miss')return;
 game.training.lastContact={weapon:projectile.weapon,outcome,point:{x:point.x,z:point.z,h:point.h??0},time:game.time};
}
