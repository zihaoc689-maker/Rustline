const WIDTH=7600,DEPTH=3500;

export function createArmorQuarryLayout({region,solid,cover,route}){
 const mirrorPlots=plots=>plots.flatMap(plot=>[
  {...plot,id:`west-${plot.id}`},
  {...plot,id:`east-${plot.id}`,x:WIDTH-plot.x},
 ]);
 const mirrorRoutes=(id,label,width,westPoints)=>[
  route(`west-${id}`,`西${label}`,width,westPoints),
  route(`east-${id}`,`东${label}`,width,westPoints.map(([x,z])=>[WIDTH-x,z])),
 ];

 return {
  title:'露天采面、北侧石脊与南侧碎石坡',
  description:'中央采面宽阔，适合装甲远距离交火。北侧可沿石脊绕行，南侧可借堆料场和碎石坡推进。两侧各有两条联络道通向中央，方便车队换线和撤回补给。',
  openingTankLanes:[695,2805],
  steelFloodLanes:[695,1375,1750,2125,2805],
  regions:[
   ...mirrorPlots([
    region('motor-pool','armorMotorPool',470,1750,740,1330,'装甲整备区'),
    region('yard','quarryYard',1450,1015,695,365,'石料分拣场'),
    region('yard-s','quarryYard',1600,2475,750,355),
   ]),
   region('extraction-pad','quarryPad',WIDTH/2,DEPTH/2,5050,1020,'露天采面'),
   region('north-bench','quarryBench',WIDTH/2,420,5200,630,'北侧石脊'),
   region('south-bench','quarryBench',WIDTH/2,3100,5350,660,'南侧碎石坡'),
  ],
  solids:mirrorPlots([
   solid('north-ledge','quarryRockPile',1960,278,730,275,143,'stone'),
   solid('north-rim','quarryRockPile',3150,311,560,220,129,'stone'),
   solid('north-sorting-bay','quarryStockyard',1450,1015,480,224,107,'stone'),
   solid('north-cut','quarryStoneWall',2545,1030,480,150,121,'stone'),
   solid('north-tooth','quarryRockPile',3510,1000,280,225,137,'stone'),
   solid('south-scree','quarryRockPile',2180,3240,715,275,135,'stone'),
   solid('south-rim','quarryRockPile',3300,3260,560,250,127,'stone'),
   solid('south-staging','quarryStockyard',1600,2475,450,219,102,'stone'),
   solid('south-cut','quarryStoneWall',2615,2460,490,160,116,'stone'),
   solid('south-tooth','quarryRockPile',3535,2485,290,190,134,'stone'),
  ]),
  covers:[
   ...[
    [1285,847,138,65,'crate'],[1660,1165,140,60,'sandbag'],
    [2400,1185,152,66,'sandbag'],[2710,849,145,68,'crate'],
    [3510,1175,137,64,'sandbag'],[1300,2650,146,62,'crate'],
    [1720,2318,146,67,'sandbag'],[2640,2293,150,62,'sandbag'],
    [2735,2670,156,64,'crate'],[3540,2320,145,62,'sandbag'],
   ].flatMap(([x,...rest])=>[cover(x,...rest),cover(WIDTH-x,...rest)]),
  ],
  routes:[
   route('north-ramp','北侧石脊道',370,[[625,695],[1320,705],[1880,640],[2320,580],[2825,600],[3350,685],[4250,685],[4775,600],[5280,580],[5720,640],[6280,705],[6975,695]]),
   route('extraction-road','中央采面',580,[[625,1750],[6975,1750]]),
   route('south-ramp','南侧碎石坡道',350,[[625,2805],[1350,2795],[1850,2860],[2450,2885],[2990,2860],[3420,2775],[4180,2775],[4610,2860],[5150,2885],[5750,2860],[6250,2795],[6975,2805]]),
   ...mirrorRoutes('outer-link','外侧联络道',237,[[2010,623],[2020,1040],[2070,1375],[2140,1750],[2120,2125],[2112,2630],[2200,2875]]),
   ...mirrorRoutes('inner-link','内侧联络道',223,[[3075,641],[3090,1020],[3145,1375],[3190,1750],[3125,2270],[3130,2630],[3120,2835]]),
  ],
 };
}
