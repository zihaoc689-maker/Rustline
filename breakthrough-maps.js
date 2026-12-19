// Each theatre has three independent approaches. Coordinates are relative to the
// current defence line so changing the sector length also moves its strongpoints.
// Obstacles: material index, longitudinal offset, depth fraction, width, depth.
const theatres={
 station:{
  depth:1940,lines:[1840,3820,5860],shift:[-65,90],lanes:[.245,.755,.27,.73],
  title:'站台争夺',description:'沿两座站台突入，借横跨轨道的联络口换线。终点站的指挥所位于双轨之间。',
  ground:['platform','track','crossing'],roads:['上行站台','过轨通道','下行站台'],
  A:[[0,-705,.5,420,170],[1,-510,.125,208,137],[1,105,.51,200,135]],
  B:[[0,-735,.365,448,150],[0,-430,.616,320,138],[1,341,.105,210,120],[1,-810,.88,185,108]],
  C:[[0,-620,.32,580,138],[0,-620,.68,580,138],[1,-90,.13,208,118],[1,-90,.87,208,118]]
 },
 stairs:{
  depth:2100,lines:[1870,4010,6060],shift:[130,-135],lanes:[.29,.735,.23,.68],
  title:'错层攻坚',description:'挡墙错开两翼入口，先夺近端台阶，再经中段坡道绕向第二目标。指挥所前有一条折返路。',
  ground:['plaza','stairs','ramp'],roads:['北台阶','坡道','南平台'],
  A:[[0,-700,.17,490,138],[0,-350,.56,472,126],[1,155,.89,182,122]],
  B:[[0,-600,.365,474,150],[0,-790,.81,490,160],[1,110,.48,245,145]],
  C:[[0,-710,.43,395,156],[0,-355,.66,352,120],[1,-490,.18,250,142],[1,90,.845,235,157]]
 },
 warehouse:{
  depth:1960,lines:[1800,3840,5800],shift:[0,-80],lanes:[.21,.79,.27,.73],
  title:'库区清剿',description:'货架将库区切成短巷，沿外墙可以绕过中路火力。穿过装卸场，两条巷道在指挥所前汇合。',
  ground:['warehouseFloor','aisle','aisle'],roads:['北货道','装卸道','南货道'],
  A:[[0,-710,.31,158,410],[0,-330,.69,158,382],[1,168,.49,234,180]],
  B:[[0,-430,.15,164,336],[0,-825,.85,164,336],[0,-480,.53,158,450],[1,-235,.895,205,125]],
  C:[[0,-686,.23,175,475],[0,-686,.77,175,475],[1,-360,.5,184,218],[1,130,.19,272,148],[1,130,.81,272,148]]
 },
 tunnel:{
  depth:1840,lines:[1820,3980,6070],shift:[70,-70],lanes:[.21,.79,.225,.775],
  title:'支洞穿插',description:'支洞与主洞平行，借断墙缺口迂回。防守方可沿中路调兵，最后一段需从两翼包围指挥所。',
  ground:['tunnel','tunnel','crossing'],roads:['上支洞','主洞','下支洞'],
  A:[[0,-674,.36,546,115],[0,-478,.64,674,115],[1,170,.55,211,160]],
  B:[[0,-755,.64,610,116],[0,-370,.36,554,116],[1,-922,.15,174,133],[1,-236,.87,180,128]],
  C:[[0,-613,.31,720,110],[0,-613,.69,720,110],[1,-624,.5,210,180]]
 },
 workshop:{
  depth:2150,lines:[1890,3950,6020],shift:[-120,135],lanes:[.24,.72,.325,.74],
  title:'吊装区突破',description:'维修坑可越坑射击，吊装机座能遮蔽火力。沿检修环道换线，穿过最后两座机座抢占中庭。',
  ground:['workshopFloor','serviceBay','serviceBay'],roads:['吊装线','检修环道','装配线'],
  A:[[0,-710,.345,332,248],[1,-530,.78,270,174],[2,120,.49,205,225]],
  B:[[2,-680,.185,267,211],[0,-532,.6,435,239],[1,112,.89,215,133],[1,-90,.11,160,125]],
  C:[[1,-420,.33,312,174],[1,-420,.67,312,174],[0,-912,.72,275,213],[2,110,.855,181,210]]
 },
 market:{
  depth:2080,lines:[1840,3810,5830],shift:[110,125],lanes:[.275,.745,.23,.68],
  title:'街巷争夺',description:'摊位遮蔽外街，市场街区挡住直射火力。分两队从广场上下绕行，留意穿巷拆弹的守军。',
  ground:['marketStreet','plaza','marketStreet'],roads:['上街','集市广场','下街'],
  A:[[0,-652,.465,435,384],[1,-340,.147,170,120],[1,-794,.88,198,118],[1,160,.61,170,120]],
  B:[[0,-533,.36,442,340],[0,-732,.775,320,286],[1,104,.52,198,127],[1,-80,.865,170,125]],
  C:[[0,-625,.223,411,302],[0,-625,.777,411,302],[1,-331,.49,156,160],[1,216,.313,143,130]]
 },
 ruins:{
  depth:2350,lines:[1970,4190,6380],shift:[-155,150],lanes:[.195,.68,.31,.82],
  title:'残垣纵深',description:'断墙间保留斜向射界，弹坑切断直路。外沿有足够纵深迂回，指挥所在最后一排残垣之后。',
  ground:['earth','brokenRoad','earth'],roads:['北侧废墟','破碎公路','南侧弹坑'],
  A:[[0,-743,.34,438,225],[2,-570,.758,312,201],[1,-170,.48,210,116],[1,226,.865,220,130]],
  B:[[0,-619,.65,426,221],[1,-290,.135,290,132],[2,-838,.287,295,221],[1,102,.5,210,124]],
  C:[[2,-751,.505,314,246],[1,-408,.29,287,142],[0,-359,.746,405,214],[1,148,.163,270,134]]
 },
 depot:{
  depth:2180,lines:[1910,4050,6260],shift:[70,-135],lanes:[.295,.765,.235,.725],
  title:'转运场突袭',description:'错列集装箱分隔三条货运道，仓垛末端都有联络口。利用空旷转运场调动小队，再从两侧切入。',
  ground:['depotYard','transfer','loadingLane'],roads:['北装卸道','转运场','南装卸道'],
  A:[[0,-555,.16,583,152],[0,-672,.65,488,166],[1,140,.475,240,194]],
  B:[[0,-771,.357,541,155],[0,-434,.82,512,148],[1,-334,.54,211,193],[1,140,.124,243,144]],
  C:[[0,-635,.328,570,151],[0,-635,.672,570,151],[1,110,.79,254,154],[1,110,.21,254,154]]
 }
};

const names=['哨站','雷达站','军械库','通讯站','指挥中心'];
const keys=['A1','A2','B1','B2','C'];
function layoutFor(map){
 const t=theatres[map.key],depth=t.depth,width=t.lines[2]+1370,prefix='breach-'+map.key;
 const coreBounds={x:0,z:0,width,depth};
 const specs=Array.from(new Map(map.layout.solids.map(s=>[s.kind,s])).values());
 const sites=keys.map((id,i)=>{
  const line=Math.floor(i/2);
  return {id,name:names[i],line,x:t.lines[line]+(i===4?0:(i%2?-1:1)*t.shift[line]),z:i===4?depth/2:Math.round(t.lanes[i]*depth)};
 });
 const regions=[],solids=[],covers=[];
 const region=(kind,x,z,w,d,label)=>regions.push({id:prefix+'-r'+regions.length,kind,x,z,w,d,label});
 const crate=(x,z)=>{
  if(solids.some(s=>Math.abs(s.x-x)<s.w/2+115&&Math.abs(s.z-z)<s.d/2+90))return;
  covers.push({id:prefix+'-box'+covers.length,type:'crate',w:106,d:65,h:75,x,z});
 };
 const routes=['north','middle','south'].map((id,i)=>{
  const z=Math.round(depth*(i===0?.22:i===1?.5:.78));
  region(i===1?t.ground[1]:t.ground[0],width/2,z,width-310,depth*(i===1?.15:.22),t.roads[i]);
  return {id,label:t.roads[i],width:i===1?235:182,points:[{x:245,z}]};
 });
 for(const [i,x] of t.lines.entries()){
  const letter='ABC'[i];
  region(t.ground[2],x,depth/2,550,depth-168,letter+' 区');
  for(const [type,offset,fraction,w,d] of t[letter]){
   const ref=specs[type]??specs[0];
   solids.push({...ref,id:prefix+'-s'+solids.length,x:x+offset,z:Math.round(fraction*depth),w,d});
  }
  for(const [j,r] of routes.entries()){
   const site=sites[i*2+(j===2?1:0)]??sites[4];
   const z=j===1?depth/2:i===2?Math.round(depth*(j===0?.26:.74)):site.z;
   // Bend each lane around its local blockers. The actual pathfinder also
   // accounts for changing barricades, vehicle widths and holes in the line.
   for(const s of solids.filter(s=>s.x>x-1240&&s.x<x+450).sort((a,b)=>a.x-b.x)){
    if(Math.abs(z-s.z)>=s.d/2+60)continue;
    const dz=s.d/2+100,side=s.z-dz<64?1:s.z+dz>depth-64?-1:z<s.z?-1:1;
    r.points.push({x:s.x-s.w/2-76,z:s.z+dz*side},{x:s.x+s.w/2+76,z:s.z+dz*side});
   }
   r.points.push({x:x+370,z});
  }
  for(const f of [.195,.805])crate(x-1050,Math.round(f*depth));
  crate(x-880,Math.round(depth*(i%2?.565:.435)));
  for(const site of sites.filter(s=>s.line===i)){
   const side=site.z>depth/2?-1:1;
   crate(site.x-350,site.z+side*77);
   crate(site.x+228,site.z-side*167);
   if(i===2){crate(x-292,site.z-155);crate(x+333,site.z+199);}
  }
 }
 for(const r of routes)r.points.push({x:width-215,z:r.points[0].z});
 const layout={title:t.title,description:t.description,depth,sourceDepth:depth,coreBounds,regions,solids,covers,routes};
 return {...map,width,depth,sourceWidth:width,sourceDepth:depth,coreBounds,sourceBounds:coreBounds,layoutVersion:'breakthrough-2.98',
  expansion:{revision:'breakthrough-2.98',mode:'sectors',sceneScale:1},breakthrough:{sites,lines:t.lines},obstacles:covers.map(c=>[c.x,c.z,c.w,c.d]),layout};
}
export const makeBreakthroughMaps=originals=>originals.map(layoutFor);
