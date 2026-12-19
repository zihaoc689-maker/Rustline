export function createArmorCanalLayout({region, solid, cover, route}){
 const width=7200,depth=3400,mid=width/2,bankWidth=540;
 const north={top:360,bottom:960,z:660};
 const lock={top:1440,bottom:1960,z:1700};
 const south={top:2680,bottom:3160,z:2920};
 const paired=entries=>entries.flatMap(entry=>[
  {...entry,id:`west-${entry.id}`},
  {...entry,id:`east-${entry.id}`,x:width-entry.x},
 ]);
 const bothBanks=west=>[...west,...west.slice().reverse().map(([x,z])=>[width-x,z])];
 // The bed reaches both map edges. Only the three deck spans are traversable.
 const bedSections=[
  ['bed-north',0,north.top],
  ['bed-gate-north',north.bottom,lock.top],
  ['bed-gate-south',lock.bottom,south.top],
  ['bed-south',south.bottom,depth],
 ];

 return {
  title:'北桥、双闸与南堤',
  description:'南北贯通的干渠将战场分为东西两岸。步兵可争夺北桥中继点，打开己方北岸前进卸载区。中央闸室有两侧检修房遮掩，南侧堤道在防洪挡墙间折返。',
  infantryRelay:{x:mid,z:north.z,radius:180,forwardStops:[{x:2310,z:north.z},{x:width-2310,z:north.z}]},
  regions:[
   ...paired([
    region('motor-pool','armorMotorPool',465,depth/2,720,1220,'装甲整备区'),
    region('bank-apron','canalBank',mid-bankWidth/2-96,depth/2,192,depth),
   ]),
   region('bed','canalBed',mid,depth/2,bankWidth,depth),
   region('north-deck','canalBridge',mid,north.z,920,north.bottom-north.top,'北桥'),
   region('lock-deck','canalLockApron',mid,lock.z,960,lock.bottom-lock.top,'中央双闸'),
   region('south-deck','canalLevee',mid,south.z,980,south.bottom-south.top,'南侧堤道'),
  ],
  solids:[
   ...bedSections.map(([id,top,bottom])=>solid(id,'servicePit',mid,(top+bottom)/2,bankWidth,bottom-top,32,'dry-canal')),
   ...paired([
    solid('upper-lockhouse','canalLockhouse',3030,1290,308,230,96,'steel'),
    solid('lower-lockhouse','canalLockhouse',3040,2105,306,218,96,'steel'),
    solid('north-rockfall','rubble',1690,295,374,186,55,'rubble'),
    solid('north-bank-wall','retainingWall',2550,1112,356,130,74),
    solid('pump-stores','canalLockhouse',1530,1220,412,184,80,'steel'),
    solid('levee-inner-wall','retainingWall',1390,2520,300,460,78),
    solid('levee-outer-wall','retainingWall',2400,3160,440,480,86),
   ]),
  ],
  covers:[
   ...[[1160,925,140,65,'sandbag'],[2440,422,168,70,'sandbag'],
    [2630,1400,172,65,'crate'],[2740,2010,166,64,'sandbag'],
    [1580,2000,162,62,'crate'],[1640,3180,160,62,'sandbag'],
   ].flatMap(([x,z,w,d,type])=>[cover(x,z,w,d,type),cover(width-x,z,w,d,type)]),
  ],
  routes:[
   route('north-bridge','北侧双车道桥',520,bothBanks([[630,760],[1160,702],[1850,670],[2440,660],[3120,north.z]])),
   route('central-lock','中央闸堤通道',366,[[640,lock.z],[6560,lock.z]]),
   route('south-levee','南侧防洪堤绕行道',310,bothBanks([[630,2350],[950,2420],[970,2900],[1840,2920],[1990,2700],[2730,2700],[2980,2780],[3120,south.z]])),
   route('west-bank','西岸联络道',236,[[2070,north.z],[2070,2700]]),
   route('east-bank','东岸联络道',236,[[5130,north.z],[5130,2700]]),
  ],
  openingTankLanes:[north.z,south.z],
  // Two independent tank lanes in each outer span, one through the lock.
  steelFloodLanes:[555,765,lock.z,2820,3020],
 };
}
