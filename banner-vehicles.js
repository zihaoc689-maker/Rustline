// Source PNGs are right-facing. Runtime registration uses the same left-facing
// coordinate system as the other vehicles. Keep the originals byte-for-byte.
export const HYENA_SIZE_FACTOR=.9;
export const bannerVehicleSize=model=>model==='Hyena'?HYENA_SIZE_FACTOR:1;
export const BANNER_VEHICLES={
 'T-62':{
  file:'banner/iron.png',rightFacingWidth:2172,
  origin:[1377,677],scale:.28,bounds:[612,41,2143,677],turretRing:[1320,333],
  turret:[[0,0],[1709,0],[1709,302],[1643,302],[1643,335],[1000,335],[998,320],[935,308],[0,308]],
  gunLayer:[14,232,986,78],gunMask:[[0,234],[946,234],[974,244],[974,305],[955,310],[0,310]],
  pivot:[1020,273],tip:[20,273],
  roof:{pivot:[1264,99],tip:[1001,99],layer:[996,37,330,127],
    mask:[[997,73],[1268,73],[1268,37],[1318,37],[1318,89],[1326,89],[1326,134],[1280,134],[1252,153],[1225,149],[1213,132],[1164,132],[1164,118],[996,118]]},
  wheels:{centers:[[893,566],[1114,566],[1333,566],[1553,566],[1773,566]],radius:88,core:76},
  tread:{left:870,right:1806,top:651,bottom:675,sourceX:901,pitch:35},
  damage:{hull:[[883,417],[1251,452],[1696,398]],turret:[[1135,249],[1292,280],[1563,248]]},
 },
 Hyena:{
  file:'banner/hyena.png',rightFacingWidth:1774,
  origin:[886,884],scale:.21*HYENA_SIZE_FACTOR,bounds:[94,22,1678,884],turretRing:[1307,475],
  // The operator and tripod swivel over the open bed. The cab remains fixed.
  turret:[[0,0],[1774,0],[1774,476],[1012,476],[1012,280],[946,280],[946,270],[768,270],[768,280],[0,280]],
  gunLayer:[622,171,490,109],gunMask:[[622,171],[1090,171],[1090,280],[946,280],[946,270],[768,270],[768,280],[622,280]],
  // The pintle passes through the receiver. The short mask above belongs to
  // damage geometry only. The live mount uses the complete gun.
  pivot:[1239,239],tip:[631,239],articulatedGun:true,
  wheels:{centers:[[404,744],[1321,744]],radius:139,core:115},
  damage:{hull:[[380,499],[906,631],[1212,555]],turret:[[1140,316],[1490,262]]},
 },
 RedTruck:{
  file:'banner/truck.png',rightFacingWidth:1774,
  origin:[884,877],scale:.21,bounds:[34,16,1726,877],turretRing:[884,402],
  // Both halves are fixed to the same chassis. There is no firing mount.
  turret:[[0,0],[1774,0],[1774,402],[0,402]],gunMask:[[0,0],[1,0],[1,1],[0,1]],tip:[0,0],
  wheels:{centers:[[568,708],[1004,708],[1463,708]],radius:169,core:137},
  damage:{hull:[[280,510],[880,427],[1514,462]],turret:[[1096,238],[1468,322]]},
 },
};
