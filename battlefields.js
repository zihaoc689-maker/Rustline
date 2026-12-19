import {MAPS as HISTORICAL_MAPS} from './catalog.js';
import {createArmorCanalLayout} from './armor-canal-map.js';
import {createArmorQuarryLayout} from './armor-quarry-map.js';

// Runtime battlefield geometry. The historical v36 catalog remains untouched.
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const region=(id,kind,x,z,w,d,label)=>({id,kind,x,z,w,d,...(label?{label}:{})});
const solid=(id,kind,x,z,w,d,h=92,material='concrete')=>({id,kind,material,x,z,w,d,h});
const cover=(x,z,w=110,d=60,type='crate')=>({x,z,w,d,h:75,type});
const route=(id,label,width,points)=>({id,label,width,points:points.map(([x,z])=>({x,z}))});
const layouts=[
 {depth:1440,title:'双站台与过轨口',description:'上下站台分担火力；分段轨道沟把中路切开，三处过轨口连接两翼。',
  regions:[region('north-platform','platform',1950,325,2840,390,'北站台'),region('south-platform','platform',1950,1115,2840,390,'南站台'),region('track-bed','track',1950,720,2600,270),...[[1245,720],[1950,720],[2655,720]].map(([x,z],i)=>region('crossing'+i,'crossing',x,z,230,360,'过轨口'))],
  solids:[solid('rail-0','railPit',970,720,280,220,28,'rail'),solid('rail-1','railPit',1530,720,260,220,28,'rail'),solid('rail-2','railPit',2370,720,260,220,28,'rail'),solid('rail-3','railPit',2930,720,280,220,28,'rail'),solid('booth-n','ticketBooth',1200,210,240,150,100,'brick'),solid('booth-s','ticketBooth',2700,1230,240,150,100,'brick')],
  covers:[cover(800,400),cover(1500,390,130,65,'sandbag'),cover(2380,1060),cover(3100,1060,120,60,'sandbag'),cover(1850,440),cover(2030,990)],
  routes:[route('north','北站台',230,[[580,420],[1950,420],[3320,420]]),route('south','南站台',230,[[580,1020],[1950,1020],[3320,1020]]),route('transfer','站间横移',190,[[1950,340],[1950,1120]])]},
 {depth:1600,title:'折返楼梯与中层平台',description:'错位挡墙与坍塌楼梯迫使纵深变线，中央平台可向上下两条通路分流。',
  regions:[region('landing','plaza',1950,800,700,480,'中层平台'),region('upper-flight','stairs',1100,520,650,420),region('lower-flight','stairs',2750,1100,650,430),region('switchback','ramp',1920,510,400,390),region('lower-landing','platform',1980,1330,1100,220)],
  solids:[solid('wall-nw','retainingWall',1100,310,500,170,95),solid('wall-midw','retainingWall',1420,800,260,190,85),solid('wall-s','retainingWall',1950,1240,500,170,95),solid('wall-mide','retainingWall',2680,800,260,190,85),solid('wall-ne','retainingWall',2800,340,440,160,95),solid('rubble-n','rubble',2110,260,260,160,55,'rubble'),solid('rubble-se','rubble',2960,1340,220,190,55,'rubble')],
  covers:[cover(1050,650),cover(1720,540,120,60,'sandbag'),cover(2210,1000),cover(2900,1040,130,60,'sandbag'),cover(1120,1240),cover(2220,1430)],
  routes:[route('upper','上层折返',220,[[600,560],[1150,560],[1750,650],[2350,540],[3300,600]]),route('lower','下层绕行',230,[[600,1120],[1500,1060],[2380,1050],[2850,1160],[3300,1160]])]},
 {depth:1800,title:'货架巷道与横向装卸道',description:'六组高货架形成独立纵向巷道，中段装卸道与货架端口允许横向包抄。',
  regions:[region('shed','warehouseFloor',1950,900,2800,1540),region('cross-aisle','aisle',1950,900,2800,340,'横向装卸道'),region('aisle-w','aisle',1550,900,330,1480),region('aisle-e','aisle',2350,900,330,1480)],
  solids:[...[[1150,450],[1950,450],[2750,450],[1150,1350],[1950,1350],[2750,1350]].map(([x,z],i)=>solid('shelf-'+i,'shelf',x,z,190,560,115,'steel')),solid('loading-w','cargoStack',1550,900,230,180,82,'cargo'),solid('loading-e','cargoStack',2350,900,230,180,82,'cargo')],
  covers:[cover(840,900),cover(3070,900),cover(1550,240,140,70,'sandbag'),cover(2350,1560,140,70,'sandbag'),cover(1550,1320),cover(2350,460)],
  routes:[route('cross','装卸横道',220,[[600,900],[1260,900],[1500,1110],[1950,900],[2370,690],[3300,900]]),route('north','货架北侧',220,[[600,120],[3300,120]]),route('south','货架南侧',220,[[600,1680],[3300,1680]])]},
 {depth:1320,title:'三联隧道与维修联络口',description:'上下支洞与破碎主洞平行展开，联络口切换洞线，主洞坍塌处必须绕行。',
  regions:[region('bore-n','tunnel',1950,220,2800,300,'北侧洞'),region('bore-m','tunnel',1950,660,2800,300,'主洞'),region('bore-s','tunnel',1950,1100,2800,300,'南侧洞'),region('link','crossing',1950,660,620,1160,'联络通道')],
  solids:[...[[1200,430],[2700,430],[1200,890],[2700,890]].map(([x,z],i)=>solid('divider-'+i,'tunnelWall',x,z,700,105,105,'concrete')),solid('collapse-w','rubble',1500,660,250,220,75,'rubble'),solid('collapse-e','rubble',2400,660,250,220,75,'rubble')],
  covers:[cover(970,220,120,60,'sandbag'),cover(2880,1100,120,60,'sandbag'),cover(1950,370),cover(1950,950),cover(2900,220),cover(950,1100)],
  routes:[route('north','北侧洞',220,[[600,220],[3300,220]]),route('south','南侧洞',220,[[600,1100],[3300,1100]]),route('junction','联络口',240,[[1950,160],[1950,1160]])]},
 {depth:1600,title:'错位维修坑与设备环线',description:'两座错位维修坑切断直线路径，维修车位、吊装区与环线构成近中远三种交战距离。',
  regions:[region('shop','workshopFloor',1950,800,2800,1380),region('service-n','serviceBay',1300,700,660,500),region('service-s','serviceBay',2600,900,660,500),region('hoist','plaza',1950,800,560,480,'吊装转运区')],
  solids:[solid('pit-w','servicePit',1300,700,360,300,25,'pit'),solid('pit-e','servicePit',2600,900,360,300,25,'pit'),solid('engine-w','engineBlock',1600,1190,340,230,90,'steel'),solid('engine-e','engineBlock',2300,410,340,230,90,'steel'),solid('gantry-w','machine',1010,1110,260,190,95,'steel'),solid('gantry-e','machine',2890,490,260,190,95,'steel')],
  covers:[cover(1040,420),cover(1510,950,120,60,'sandbag'),cover(2380,660,120,60,'sandbag'),cover(2920,1180),cover(1960,1250),cover(1950,300)],
  routes:[route('north','上维修环线',220,[[600,260],[1650,260],[1900,560],[2800,260],[3300,300]]),route('south','下维修环线',220,[[600,1300],[1100,1380],[2050,1320],[2450,1320],[3300,1300]]),route('middle','吊装口',220,[[600,900],[1100,1050],[1950,800],[2800,650],[3300,700]])]},
 {depth:1680,title:'街区小巷与交易广场',description:'四个市场街区夹出摊位窄巷，中央广场连接上下外街，避免所有士兵汇入一条大道。',
  regions:[region('plaza','plaza',1950,840,650,650,'交易广场'),region('north-street','marketStreet',1950,100,2800,170),region('south-street','marketStreet',1950,1570,2800,170),region('central-street','marketStreet',1950,840,2800,330)],
  solids:[solid('block-nw','marketBlock',1250,390,560,360,110,'brick'),solid('block-sw','marketBlock',1250,1210,560,440,110,'brick'),solid('block-ne','marketBlock',2650,420,560,400,110,'brick'),solid('block-se','marketBlock',2650,1250,560,360,110,'brick'),solid('stall-w','marketStall',1600,840,240,160,75,'wood'),solid('stall-e','marketStall',2300,840,240,160,75,'wood')],
  covers:[cover(840,810),cover(3060,850),cover(1940,430,120,60,'sandbag'),cover(1950,1240,120,60,'sandbag'),cover(1570,1480),cover(2330,190)],
  routes:[route('north','北外街',170,[[600,100],[3300,100]]),route('south','南外街',170,[[600,1570],[3300,1570]]),route('plaza','广场绕行',200,[[600,840],[1500,660],[1950,840],[2400,1020],[3300,840]])]},
 {depth:1920,title:'断墙街区与宽侧翼',description:'断裂房屋和弹坑形成斜向火力口，最宽纵深容纳两侧大范围迂回。',
  regions:[region('earth','earth',1950,960,2800,1700),region('street-n','brokenRoad',1950,220,2800,250),region('street-s','brokenRoad',1950,1700,2800,260),region('square','plaza',1950,960,440,500,'废墟路口')],
  solids:[solid('house-nw','ruinedBuilding',1100,520,450,220,100,'rubble'),solid('wall-w','brokenWall',900,950,160,420,90,'brick'),solid('house-sw','ruinedBuilding',1350,1310,500,220,100,'rubble'),solid('house-se','ruinedBuilding',2800,1400,450,220,100,'rubble'),solid('wall-e','brokenWall',3000,1000,160,420,90,'brick'),solid('house-ne','ruinedBuilding',2550,610,500,220,100,'rubble'),solid('crater-w','crater',1650,1050,260,260,18,'earth'),solid('crater-e','crater',2250,900,260,260,18,'earth')],
  covers:[cover(1230,850,140,65,'sandbag'),cover(2700,1080,140,65,'sandbag'),cover(1850,400),cover(2100,1500),cover(820,1610),cover(3080,290)],
  routes:[route('north','北侧大迂回',260,[[600,220],[1800,220],[2400,340],[3300,220]]),route('south','南侧大迂回',270,[[600,1700],[1600,1650],[2550,1680],[3300,1700]]),route('junction','断墙通路',190,[[650,760],[1350,850],[1950,960],[2600,1080],[3250,1220]])]},
 {depth:1760,title:'集装箱编组巷与转运场',description:'错列集装箱将道路分成装卸巷和侧翼联络道，中央转运场可从多个入口进入。',
  regions:[region('yard','depotYard',1950,880,2800,1520),region('transfer','plaza',1950,880,620,660,'中央转运场'),region('north-apron','loadingLane',1950,150,2800,190),region('south-apron','loadingLane',1950,1610,2800,190)],
  solids:[solid('container-nw','container',1150,400,600,180,110,'cargo'),solid('container-sw','container',1150,1180,600,180,110,'cargo'),solid('container-ne','container',2750,600,600,180,110,'cargo'),solid('container-se','container',2750,1380,600,180,110,'cargo'),solid('cargo-w','cargoStack',1500,780,220,280,95,'cargo'),solid('cargo-e','cargoStack',2400,990,220,280,95,'cargo')],
  covers:[cover(920,800),cover(2950,980),cover(1940,430,140,70,'sandbag'),cover(1950,1350,140,70,'sandbag'),cover(1530,1510),cover(2370,260)],
  routes:[route('north','北装卸边道',220,[[600,150],[3300,150]]),route('south','南装卸边道',220,[[600,1610],[3300,1610]]),route('transfer','转运折线',220,[[600,850],[1400,1030],[1950,880],[2500,790],[3300,1000]])]},
];

// Proportional runtime scene expansion from the original v1.21 authoring space.
// Building and pit bodies keep their dimensions; their centers, roads, ground
// areas and route widths follow the same X/Z scene ratio. Heights never scale.
const SOURCE_WIDTH=3900;
export const SCENE_SCALE=1.2;
export const BUILDING_KINDS=freeze(['ticketBooth','retainingWall','shelf','cargoStack','tunnelWall','engineBlock','machine','marketBlock','marketStall','ruinedBuilding','brokenWall','container']);
export const PIT_KINDS=freeze(['railPit','servicePit','crater']);
export const isFixedSizeTerrain=value=>{const kind=typeof value==='string'?value:value?.kind||value?.battlefieldKind;return BUILDING_KINDS.includes(kind)||PIT_KINDS.includes(kind);};
export const scaleScenePoint=entry=>({...entry,x:entry.x*SCENE_SCALE,z:entry.z*SCENE_SCALE});
export const scaleSceneFootprint=(entry,fixedSize=false)=>({...scaleScenePoint(entry),w:fixedSize?entry.w:entry.w*SCENE_SCALE,d:fixedSize?entry.d:entry.d*SCENE_SCALE});
export const MAPS=freeze(HISTORICAL_MAPS.map((map,index)=>{
 const authored=layouts[index],prefix=map.key,width=SOURCE_WIDTH*SCENE_SCALE,depth=authored.depth*SCENE_SCALE;
 const sourceBounds={x:0,z:0,width:SOURCE_WIDTH,depth:authored.depth},coreBounds={x:0,z:0,width,depth};
 const expansion={revision:'scene-1.23',mode:'proportional',sourceVersion:'1.21.0',sceneScale:SCENE_SCALE,widthFactor:SCENE_SCALE,depthFactor:SCENE_SCALE,paddingX:0,paddingZ:0,addedWidth:width-SOURCE_WIDTH,addedDepth:depth-authored.depth,positionsScaled:true,preservesGeometry:false,preservesBuildings:true,preservesPits:true};
 const layout={...authored,depth,sourceDepth:authored.depth,coreBounds,
  regions:authored.regions.map(r=>({...scaleSceneFootprint(r),id:`${prefix}-${r.id}`})),
  solids:authored.solids.map(s=>({...scaleSceneFootprint(s,isFixedSizeTerrain(s)),blocksProjectiles:!PIT_KINDS.includes(s.kind),id:`terrain-${prefix}-${s.id}`})),
  covers:authored.covers.map((c,i)=>({...scaleSceneFootprint(c),id:`cover${i}`})),
  routes:authored.routes.map(r=>({...r,width:r.width*SCENE_SCALE,points:r.points.map(scaleScenePoint)})),
 };
 return {...map,width,depth,sourceWidth:SOURCE_WIDTH,sourceDepth:authored.depth,sourceBounds,coreBounds,expansion,layoutVersion:'terrain-1.23',legacyObstacles:map.obstacles,obstacles:layout.covers.map(c=>[c.x,c.z,c.w,c.d]),layout};
}));
import {makeBreakthroughMaps} from './breakthrough-maps.js';
export const BREAKTHROUGH_MAPS=freeze(makeBreakthroughMaps(MAPS));
export const LIVE_MAPS=MAPS;

const quarantineBases=[{x:430,z:760},{x:430,z:2100},{x:430,z:3440}];
const quarantineBreaches=[
 {side:'east',x:9300,z:930}, {side:'north',x:4420,z:215}, {side:'south',x:3860,z:3985},
 {side:'east',x:9300,z:2100}, {side:'north',x:6720,z:215}, {side:'south',x:6770,z:3985},
 {side:'east',x:9300,z:3270},
];
const quarantineLayout={
 title:'中央信号塔与三面防线',
 description:'联军由西侧营地支援中央信号塔。怪物从东、北、南三侧的破口分批进攻。',
 regions:[
  ...quarantineBases.map(({z},i)=>region(`coalition-${i}`,'coalitionPad',465,z,830,580,['美军防线','俄军防线','欧洲联军防线'][i])),
  region('north-freight','track',3620,765,5060,132,'铁路货运线'),
  region('shipping','concretePlaza',2350,1930,1790,830,'工业转运场'),
  region('plant','processYard',4740,2090,1890,1380,'污水处理区'),
  region('scrap','earth',4430,3510,4730,750,'废料回收场'),
  region('transit','loadingLane',6490,2110,320,3070,'消防联络道'),
  region('east-gate','quarantineGate',8860,2100,930,3700,'东侧封锁线'),
  ...quarantineBreaches.map(({side,x,z},i)=>({...region(`breach-${side}-${i}`,'breach',x,z,side==='east'?290:340,side==='east'?340:290),side})),
 ],
 solids:[
  solid('filter-n','quarantineFilter',2160,390,460,300,108,'steel'),
  solid('freight-yard','cargoStack',2300,1120,720,250,94,'cargo'),
  solid('rail-ditch','railPit',4550,1110,790,240,26,'rail'),
  solid('reactor','quarantineFilter',5560,480,620,330,111,'steel'),
  solid('west-works','quarantineFilter',2680,2480,620,300,103,'steel'),
  solid('plant-barrier','retainingWall',3420,1690,520,275,100),
  solid('plant-dam','quarantineFilter',5550,2600,620,210,108,'steel'),
  solid('south-scrap','ruinedBuilding',2330,3130,760,235,97,'rubble'),
  solid('settling-trench','servicePit',4400,3075,610,300,27,'pit'),
  solid('workshop-s','quarantineFilter',5480,3780,560,320,103,'steel'),
  solid('checkpoint-ne','brokenWall',7580,420,770,230,94,'concrete'),
  solid('checkpoint-n','container',7950,1520,500,360,100,'cargo'),
  solid('checkpoint-s','container',7650,2490,550,300,100,'cargo'),
  solid('checkpoint-se','brokenWall',8090,3660,500,240,90,'rubble'),
 ],
 covers:[
  cover(1430,900,135,62,'sandbag'),cover(1610,1750),cover(1560,2370,130,62,'sandbag'),cover(1560,3260),
  cover(3190,790),cover(2830,2180),cover(3320,3410),cover(4050,1570,130,64,'sandbag'),
  cover(5210,1460),cover(4910,3440),cover(6010,2250),cover(6910,680),cover(6800,3090),
  cover(7410,1920),cover(8670,860),cover(8690,3130),
 ],
 routes:[
  route('north','货运线',250,[[780,760],[1830,760],[3390,790],[5560,790],[7020,760],[8400,740],[9300,520]]),
  route('center','转运场',300,[[780,2100],[2620,2100],[3680,2100],[4800,2100],[5680,2090],[7560,2100],[9300,2100]]),
  route('south','废料场',265,[[780,3440],[2560,3470],[3920,3460],[5730,3400],[7350,3340],[8700,3520],[9300,3680]]),
  route('western-link','西侧联络道',202,[[1320,750],[1320,3450]]),
  route('eastern-link','消防联络道',260,[[6470,520],[6470,3680]]),
  route('north-breach','北侧破口',187,[[6720,215],[6550,900],[6200,1240],[5680,1610]]),
  route('south-breach','南侧破口',187,[[6770,3985],[6450,3320],[6160,2920],[5680,2420]]),
 ],
};

// The expedition map is authored at its native dimensions. It is not offered in Battle.
export const MONSTER_BATTLEFIELD=freeze({
 id:9,key:'quarantine',name:'隔离工业区',label:'隔离工业区',color:'#464d41',
 width:9600,depth:4200,sourceWidth:9600,sourceDepth:4200,layoutVersion:'monster-2.40',
 coreBounds:{x:0,z:0,width:9600,depth:4200},
 coalitionBases:quarantineBases,
 hordeEntries:quarantineBreaches,
 obstacles:quarantineLayout.covers.map(c=>[c.x,c.z,c.w,c.d]),
 layout:{...quarantineLayout,depth:4200,
  solids:quarantineLayout.solids.map(s=>({...s,id:`terrain-quarantine-${s.id}`,blocksProjectiles:!PIT_KINDS.includes(s.kind)})),
  covers:quarantineLayout.covers.map((c,i)=>({...c,id:`quarantine-cover-${i}`})),
 },
});

// Built for ArmorConflict rather than enlarged from a reinforcement map. The
// northern freight road, central casting road and southern slag road each
// carry vehicles; the crossovers let a column change lanes before midfield.
const IRONWORKS_WIDTH=7100,IRONWORKS_DEPTH=3280;
const reflected=(entries)=>entries.flatMap(a=>[{...a,id:`west-${a.id}`},{...a,id:`east-${a.id}`,x:IRONWORKS_WIDTH-a.x}]);
const openedIronworksPlots=new Set(['west-furnace','east-slag-rampart']);
const ironworksLayout={
 title:'铁路高台、铸造大道与炉渣绕行道',
 description:'装甲冲突专属地图。北侧货运路适合远射，中央铸造大道直达厂区，南侧炉渣路可借掩体迂回。两条纵向联络道连接三线，东西后方各有补给和维修区。',
 regions:[
  ...reflected([region('motor-pool','armorMotorPool',470,1640,740,1290,'装甲整备区')]),
  region('freight-yard','ironworksRailYard',3550,465,5060,640,'铁路高台'),
  region('freight-track','track',3550,358,5100,126),
  region('works','ironworksCastingYard',3550,1640,4430,1490),
  region('casting-cross','ironworksCastingApron',3550,1640,940,620,'中央铸造区'),
  region('slag-field','ironworksSlagYard',3550,2665,5180,1090,'炉渣堆场'),
  ...reflected([region('cross-apron','ironworksCrossover',2000,1650,330,2120)]),
 ],
 solids:[
  ...reflected([
   solid('rail-stack','rollingStock',1220,478,430,176,77,'steel'),
   solid('machine-shop','castingShed',1570,1035,490,258,114,'steel'),
   solid('rail-cut','railPit',2400,431,590,245,23,'rail'),
   solid('furnace','blastFurnace',2730,1052,470,252,112,'steel'),
   solid('cast-store','castingShed',1220,2020,580,240,105,'brick'),
   solid('slag-rampart','slagRampart',2540,2130,490,236,93,'rubble'),
   solid('crater','crater',1530,2890,350,232,18,'earth'),
   solid('slag-basin','servicePit',2690,3000,430,296,24,'pit'),
  ]).filter(s=>!openedIronworksPlots.has(s.id)),
  solid('cooling-bank-n','coolingBank',3550,1115,390,164,96,'steel'),
  solid('cooling-bank-s','coolingBank',3550,2165,390,164,96,'steel'),
  solid('slag-mid','slagRampart',3550,3020,550,180,86,'rubble'),
 ],
 covers:[
  ...[[1110,1290,136,66,'sandbag'],[1515,620,164,60,'crate'],[1910,2370,130,68,'sandbag'],[2360,1380,148,60,'sandbag'],[2440,2520,140,60,'crate'],[2920,1930,146,66,'sandbag'],[3010,833,160,67,'crate'],[3130,2800,145,68,'sandbag']].flatMap(args=>[cover(...args),cover(IRONWORKS_WIDTH-args[0],...args.slice(1))]),
  cover(3395,1370,160,64,'crate'),cover(3705,1910,160,64,'crate'),
 ],
 routes:[
  route('freight','北侧货运路',330,[[680,1125],[1040,835],[1810,747],[2520,735],[2990,658],[4110,658],[4580,735],[5290,747],[6060,835],[6420,1125]]),
  route('casting','中央铸造大道',376,[[640,1640],[6450,1640]]),
  route('slag','南侧炉渣道',350,[[680,2230],[1070,2450],[1870,2620],[2550,2710],[3040,2630],[4060,2630],[4550,2710],[5230,2620],[6030,2450],[6420,2230]]),
  route('west-link','西厂联络道',224,[[2000,744],[2000,2638]]),
  route('east-link','东厂联络道',224,[[5100,744],[5100,2638]]),
 ],
};

function armorBattlefield({id,key,name,color,width,depth,layoutVersion},authored){
 const {openingTankLanes,steelFloodLanes,...layout}=authored;
 return freeze({id,key,name,label:name,color,width,depth,sourceWidth:width,sourceDepth:depth,layoutVersion,
  coreBounds:{x:0,z:0,width,depth},openingTankLanes,...(steelFloodLanes?{steelFloodLanes}:{}),
  obstacles:layout.covers.map(c=>[c.x,c.z,c.w,c.d]),
  layout:{...layout,depth,
   solids:layout.solids.map(s=>({...s,id:`terrain-${key}-${s.id}`,blocksProjectiles:!PIT_KINDS.includes(s.kind)})),
   covers:layout.covers.map((c,i)=>({...c,id:`${key}-cover-${i}`})),
  },
 });
}

export const ARMOR_BATTLEFIELD=armorBattlefield({id:10,key:'ironworks',name:'赤铁铸造场',color:'#59514a',
 width:IRONWORKS_WIDTH,depth:IRONWORKS_DEPTH,layoutVersion:'armor-2.11'},
 {...ironworksLayout,openingTankLanes:[658,2630]});

const armorLayoutTools={region,solid,cover,route};
export const ARMOR_BATTLEFIELDS=freeze([
 ARMOR_BATTLEFIELD,
 armorBattlefield({id:11,key:'dry-canal',name:'双闸干渠',color:'#666d62',width:7200,depth:3400,layoutVersion:'armor-canal-1'},
  createArmorCanalLayout(armorLayoutTools)),
 armorBattlefield({id:12,key:'quarry',name:'风蚀采石场',color:'#786b51',width:7600,depth:3500,layoutVersion:'armor-quarry-1'},
  createArmorQuarryLayout(armorLayoutTools)),
]);

export function battlefieldForMode(mode,id){
 if(mode==='Monster')return MONSTER_BATTLEFIELD;
 const maps=mode==='ArmorConflict'?ARMOR_BATTLEFIELDS:mode==='Breakthrough'?BREAKTHROUGH_MAPS:MAPS;
 return maps.find(map=>map.id===Number(id))??maps[0];
}

export const getBattlefield=id=>[MONSTER_BATTLEFIELD,...ARMOR_BATTLEFIELDS,...MAPS].find(m=>m.id===Number(id))??MAPS[0];
export function createBattlefieldCovers(map){
 return [...map.layout.solids.map(c=>({...c,type:'terrain',battlefieldKind:c.kind,blocksProjectiles:!PIT_KINDS.includes(c.kind),terrainSolid:true,indestructible:true})),...map.layout.covers.map(c=>({...c}))];
}
