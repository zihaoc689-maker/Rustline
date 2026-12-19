// v2.91. Scene geometry is expressed in battlefield units, also used by the two maps.
// Decoration randomness is stateless. Art, weather and audio never sample the combat RNG.
export const SCENE_THEME=Object.freeze({
 station:{base:'tile',light:'#d1d5c4',trim:'#91bdb1',accent:'#e7b75d',wall:'#364750',indoor:1,sign:'04  /  北站',sector:'双站台'},
 stairs:{base:'stone',light:'#c7b699',trim:'#899e83',accent:'#e7c088',wall:'#4a4642',indoor:1,sign:'B2  /  转乘',sector:'折返梯厅'},
 warehouse:{base:'concrete',light:'#a3b7b5',trim:'#7e9e99',accent:'#ecb255',wall:'#364449',indoor:1,sign:'07  /  物流',sector:'装卸库'},
 tunnel:{base:'stone',light:'#9aaea9',trim:'#588b90',accent:'#e9a969',wall:'#2e3d40',indoor:1,sign:'03  /  检修',sector:'三联隧道'},
 workshop:{base:'metal',light:'#aab393',trim:'#7ba49b',accent:'#efb34f',wall:'#394740',indoor:1,sign:'05  /  机修',sector:'检修工位'},
 market:{base:'tile',light:'#d4c4a0',trim:'#b98060',accent:'#ffc16c',wall:'#59473c',indoor:1,sign:'08  /  集市',sector:'交易广场'},
 ruins:{base:'dirt',light:'#c8ae84',trim:'#849380',accent:'#c8be91',wall:'#474742',sign:'17  /  旧城',sector:'断墙街区'},
 depot:{base:'concrete',light:'#b0b7a5',trim:'#74948b',accent:'#dba44e',wall:'#374848',sign:'C3  /  货场',sector:'集装箱场'},
 quarantine:{base:'asphalt',light:'#aab2a3',trim:'#6e9993',accent:'#e8ab60',wall:'#303e3c',sign:'09  /  隔离',sector:'三向防线'},
 ironworks:{base:'slag',light:'#b39381',trim:'#837978',accent:'#f79b50',wall:'#443e42',sign:'10  /  铸造',sector:'铸造大道'},
 'dry-canal':{base:'dust',light:'#c5bca0',trim:'#829c9c',accent:'#e2b85e',wall:'#464e48',sign:'N1  /  北闸',sector:'双闸堤岸'},
 quarry:{base:'sand',light:'#dac699',trim:'#99836c',accent:'#e5be79',wall:'#614d40',sign:'12  /  矿区',sector:'开采平台'}
});
export const themeOf=map=>SCENE_THEME[map?.key]||SCENE_THEME.station;
export function noise(i,j=0){
 let n=Math.imul(i|0,0x9e3779b1)^Math.imul(j|0,0x85ebca77);
 n=Math.imul(n^(n>>>16),0x7feb352d); n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
export const quality=r=>Math.max(0,(r.graphics?.scene??2)-Math.min(2,r.detailDrop||0));
export const artSeed=o=>Math.imul(Math.round(o.x),3011)^Math.imul(Math.round(o.z),1559);
export const isPit=o=>['railPit','servicePit','crater','pit','trackbed','water','trench'].includes(o.battlefieldKind??o.kind);
export const isBuilding=o=>/^(ticketBooth|shelf|cargoStack|engineBlock|machine|marketBlock|marketStall|ruinedBuilding|container|quarantineFilter|rollingStock|castingShed|blastFurnace|coolingBank|canalLockhouse|quarryStockyard|retainingWall|brokenWall|tunnelWall)$/.test(o.battlefieldKind??o.kind);
export const isLampSite=o=>o.type==='supply'||isBuilding(o)&&!['ruinedBuilding','retainingWall','brokenWall'].includes(o.battlefieldKind??o.kind);
// Only the visual guide changes. Keep the authored solids, pathfinding, releases and lane seeds intact.
const guidePoints={
 workshop:{
  north:[[720,312],[1790,312],[2250,530],[2480,270],[3130,260],[3960,360]],
  middle:[[720,1080],[1250,1090],[1660,1140],[2340,960],[3100,750],[3660,807],[3960,840]]
 },
 ruins:{junction:[[780,877],[985,877],[1210,877],[1530,1040],[1870,1035],[2200,1035],[2440,1295],[2870,1295],[3240,1270],[3460,1495],[3800,1495],[3900,1464]]},
 quarantine:{'south-breach':[[6770,3985],[6450,3320],[6160,2920],[5990,2530],[5780,2350]]}
};
const guideCache=new WeakMap();
export function sceneRoutes(map){
 if(!map?.layout)return [];
 const revised=guidePoints[map.key];
 if(!revised||map.breakthrough)return map.layout.routes;
 if(!guideCache.has(map))guideCache.set(map,map.layout.routes.map(route=>{
  const pts=revised[route.id];return pts?{...route,points:pts.map(([x,z])=>({x,z}))}:route;
 }));
 return guideCache.get(map);
}
export function pitLayers(map,game){
 const layout=map?.layout;
 if(game?.map===map&&game?.scene)return game.covers.filter(o=>o.terrainSolid);
 return layout?.solids??[];
}
export const SCENE_OPTIONS=Object.freeze({crates:true,collapse:false,mud:false,variableWeather:false,dayCycle:false});
export const SCENE_RULES=Object.freeze({crateHP:850,mudFactor:.86,mudArmor:.9,weatherSeconds:180,daySeconds:360,buildingHP:25200});
export function sceneOptions(input={},training=false){
 return Object.fromEntries(Object.entries(SCENE_OPTIONS).map(([key,def])=>[key,!training&&(typeof input?.[key]==='boolean'?input[key]:def)]));
}
export const HORDE_STAGE_SECONDS=180;
export const hordeStage=t=>Math.min(5,Math.floor(t/HORDE_STAGE_SECONDS));
export const stageLabels=['值守中','区域警报','局部断电','工业火情','应急照明','巨兽警报'];
// The truck lanes and the permanently cleared approaches are never obstacles.
export function soilAreas(map){
 const {key,width:w,depth:d}=map;
 if(themeOf(map).indoor)return [];
 const positions={
  ruins:[[.35,.45],[.65,.55],[.49,.14],[.51,.86]],
  depot:[[.405,.3],[.595,.7]],
  'dry-canal':[[.295,.805],[.705,.805],[.245,.17],[.755,.17]],
  quarry:[[.245,.394],[.755,.394],[.325,.835],[.675,.835]],
  ironworks:[[.31,.766],[.69,.766]],
  quarantine:[[.39,.8],[.67,.78],[.73,.22]]
 };
 return (positions[key]||[]).map(([x,z],i)=>({x:x*w,z:z*d,rx:Math.min(w*.038,265),rz:Math.min(d*.048,142),id:i}));
}
// A route of cable pits, electrical fixtures and roof openings defines where indoor water falls.
export function indoorLeaks(map){
 if(!themeOf(map).indoor)return [];
 const sites=[];
 // Pick a real patch of floor for the ripple and its spatial audio, never a pit or the inside of a rack.
 for(const [i,u] of [.20,.34,.53,.68,.825].entries()){
  const x=u*map.width,z=(.18+.64*noise(i+11,map.id*97))*map.depth;
  for(let j=0;j<40;j++){
   const a=x+(j?Math.cos(j*2.39)*16*j:0),b=z+(j?Math.sin(j*2.39)*16*j:0);
   if(a<104||a>map.width-104||b<94||b>map.depth-94)continue;
   if(map.layout.solids.some(o=>Math.abs(a-o.x)<o.w/2+96&&Math.abs(b-o.z)<o.d/2+52))continue;
   if(sites.some(p=>Math.hypot(a-p.x,b-p.z)<210))continue;
   sites.push({x:a,z:b});break;
  }
 }
 return sites;
}
export function streetFixtures(map){
 const list=[];
 const add=(kind,x,z,h,side=1)=>list.push({id:'prop-'+list.length,x,z,h,kind,side,seed:artSeed({x,z})});
 const w=map.width,d=map.depth;
 const cols=map.id>8?[.132,.274,.414,.582,.723,.865]:[.204,.414,.61,.79];
 for(const [i,px] of cols.entries()){
  add(i%3===1?'sign':'lamp',Math.round(w*px),24,108);
  add(i%3===2?'sign':'lamp',Math.round(w*(1-px)),d-19,92,-1);
 }
 // Tall fittings belong on permanent walls, never in a traversable lane.
 for(const o of map.layout.solids){
  if(!isLampSite(o)||o.w<155||['ticketBooth','marketStall','marketBlock','shelf','blastFurnace','tunnelWall','quarryStockyard'].includes(o.kind))continue;
  const kind=noise(o.x,o.z)>.45?'sign':'lamp';
  if(kind==='sign'&&['retainingWall','machine','coolingBank','canalLockhouse','cargoStack'].includes(o.kind))continue;
  const x=o.x-o.w*.31,z=o.z+o.d*.5,h=Math.min(o.h||60,110);
  const prefix=({engineBlock:'机组',container:'货柜',quarantineFilter:'净化',rollingStock:'机车',castingShed:'铸造'})[o.kind]||'仓';
  const label=prefix+' '+String(list.length+1-cols.length*2).padStart(2,'0');
  list.push({kind,label,x,z,h:h+21,id:'roof-'+o.id,anchor:o.id,seed:artSeed(o),side:1});
 }
 return list;
}

