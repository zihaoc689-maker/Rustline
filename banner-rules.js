// 断旗 uses existing support slots, so saved automatic-call settings remain valid.
export const BANNER=Object.freeze({
 FACTION:'BrokenBanner',KEY:'bb',HOLD_SECONDS:.6,HEAVY_HP:1000,IRON_HP:3800,IRON_BLAST:300,
 HYENA_HP:1800,HYENA_SPEED:1.4,HYENA_RATE:1.2,HYENA_RANGE:1500,HYENA_DAMAGE:1.2,HYENA_PROJECTILE_SPEED_MULTIPLIER:1.28,
 runners:Object.freeze({count:8,hp:1200,speed:438,radius:420,damage:4320,armor:1.4,trigger:60,life:28,fireSeconds:6,diveRange:240,diveSpeed:940,diveHeight:64}),
 truck:Object.freeze({hp:4000,speed:395,radius:800,damage:10800,armor:1.8,trigger:116,life:32,fireSeconds:8}),
 mist:Object.freeze({width:1200,warning:2.5,seconds:15,step:.5,damage:22,slow:.7,fade:1.4,adhesion:4,vulnerability:2,recovery:2,spread:3.5}),
});
const {runners,truck,mist}=BANNER;
export const BANNER_VULNERABILITY_LABEL='+'+Math.round((mist.vulnerability-1)*100)+'%';
export const BANNER_SKILLS=Object.freeze({
 missile:{label:'亡命冲锋',effectKind:'banner-runners',targeted:false,shape:'instant',cost:135,cooldown:35,radius:runners.radius,
  summary:`${runners.count} 名突击手近身飞扑，免疫爆炸击飞`,action:`立即派出 ${runners.count} 人`,
  description:`${runners.count} 名突击手从后方分路出发，自动追击敌人。每人 ${runners.hp} 生命，跑速 ${runners.speed}，受爆炸伤害但不会被炸飞。AI 近身自动飞扑，接管后由玩家引爆。途中被击杀也会爆炸。半径 ${runners.radius}，中心伤害 ${runners.damage}，原地燃烧 ${runners.fireSeconds} 秒。爆炸和火焰均不伤及友军。不占常规名额，无法救起。点击接管后用 WASD 移动，长按左键 ${BANNER.HOLD_SECONDS} 秒引爆，或按空格朝鼠标飞扑，最远 ${runners.diveRange}，落地引爆。Tab 交还 AI。`},
 armor:{label:'鬣狗',model:'Hyena',cost:110,cooldown:45,summary:'高速武装皮卡，车载重机枪优先压制步兵',
  description:`轻型武装皮卡，移速比标准战车快 40%。车斗重机枪射程 ${BANNER.HYENA_RANGE}，弹速提高 28%，单发伤害提高 20%，优先攻击步兵。可接管、维修，持续驻场。`,
  vehiclePassive:{label:'短停压制',description:'停车时重机枪射速提高 20%，车顶亮起金色连弹徽标。起步后徽标消失。'}},
 tank:{label:'铁棺',model:'T-62',cost:350,cooldown:78,summary:'T-62 改装坦克，薄装甲、大范围榴弹',
  description:'T-62 改装坦克，3800 生命。主炮伤害比标准主炮低 10%，爆炸半径扩大至 300。点击接管，左键同时发射主炮与同轴机枪，车顶机枪独立索敌。'},
 a10:{label:'死亡快车',effectKind:'banner-truck',targeted:false,shape:'instant',cost:300,cooldown:60,radius:truck.radius,
  summary:'4000 生命的突击卡车，自动优先追击装甲',action:'立即派出快车',
  description:`AI 优先追击敌方载具，接敌时自动引爆。途中被击毁也会爆炸。半径 ${truck.radius}，中心伤害 ${truck.damage}，对载具造成 ${truck.armor} 倍伤害，原地燃烧 ${truck.fireSeconds} 秒。爆炸和火焰均不伤及友军。不占战车名额。点击接管后用 WASD 驾驶，接敌不自动引爆，长按左键 ${BANNER.HOLD_SECONDS} 秒引爆。Tab 交还 AI。`},
 incendiary:{label:'毒雾轰击',effectKind:'banner-mist',targeted:true,shape:'wall',cost:270,cooldown:64,width:mist.width,
  summary:`迫击炮弹落地扩散成雾墙，敌方载具黏附后易伤 ${BANNER_VULNERABILITY_LABEL}`,action:'选择毒雾墙位置',
  description:`左右移动鼠标并单击指定位置。迫击炮弹从后方抛射，预警 ${mist.warning} 秒后落地炸开，毒雾扩散成宽 ${mist.width}、纵贯全图的雾墙，持续 ${mist.seconds} 秒。仅影响敌方。雾内敌军完全丧失视野，无法自动索敌，武器散布增至 ${mist.spread} 倍。离开雾墙或毒雾消散后，精度立即恢复，视野在 ${mist.recovery} 秒内由近及远恢复。黏附使步兵和怪物每半秒受到 22 点伤害并减速 30%，载具承伤 ${BANNER_VULNERABILITY_LABEL}，车顶显示黄绿色骷髅徽标。黏附在出雾后持续 4 秒，重复接触只刷新时间。不能覆盖敌方后方阵地。`},
 steelFlood:{label:'废铁洪流',effectKind:'banner-flood',summary:'3 辆铁棺和 5 辆鬣狗分路推进，均可接管',action:'呼叫废铁洪流',
  description:'装甲冲突专属。3 辆铁棺与 5 辆鬣狗同时从后方出动，分路推进至地图中央，再自由机动。全部 8 辆车均可接管、维修，不占常规坦克和战车名额。'},
});
export const isBannerAssaultUnit=u=>!!u?.bannerTruck||u?.supportRole==='runner';
export const detonationProgress=u=>Math.min(1,(u?.detonateHold||0)/BANNER.HOLD_SECONDS);
export const bannerAssault=spec=>spec?.effectKind==='banner-runners'||spec?.effectKind==='banner-truck';
export const bannerMist=spec=>spec?.effectKind==='banner-mist';
// Selection preview, rear protection, AI, minimap and damage all share this strip.
export function bannerWall(game,x){
 const width=Math.min(game.width,BANNER.mist.width);
 return {x:Math.max(width/2,Math.min(game.width-width/2,x)),z:game.depth/2,width,depth:game.depth};
}

// Firing and the overhead indicator must agree on the exact stopping frame.
export function hyenaSuppressionActive(v,time){
 return v.supportFaction===BANNER.KEY&&v.vehicleKind==='bradley'&&v.cannon?.weapon==='BradleyHMG'
  &&v.hp>0&&!v.destroyed&&v.state!=='death'&&v.phase!=='finished'&&!v.moving&&!(v.disabledUntil>time);
}

export function bannerCoated(u,time){
 return !!u?.bannerGas&&u.team!==u.bannerGas.team&&time<u.bannerGas.until&&u.hp>0&&u.state!=='wounded'&&u.state!=='death'&&u.state!=='ride'&&!(u.h>100);
}
export function bannerVulnerable(u,time){
 return !!u?.bannerGas?.vehicle&&bannerCoated(u,time);
}
// Accuracy tracks the live wall. Vision clears more slowly than accuracy.
export function bannerInMist(u,time){
 const field=u?.bannerGas?.field;
 return !!field&&time<field.until&&bannerCoated(u,time)
  &&Math.abs(u.x-field.x)<=field.halfWidth&&u.z>=0&&u.z<=field.depth;
}
// The last exposure is refreshed by every live wall. Leaving one wall
// cannot clear another, and changing the controlled unit never resets time.
export function mistVisionProgress(u,time){
 if(!u?.bannerGas)return 1;
 if(bannerInMist(u,time))return 0;
 if(!bannerCoated(u,time))return 1;
 const t=(time-(u.bannerGas.lastExposure??-Infinity))/mist.recovery;
 return t>=1-1e-8?1:t<=0?0:t*t*(3-2*t);
}
export function mistVisionStatus(u,time){
 if(bannerInMist(u,time))return '毒雾 · 视野丧失';
 const progress=mistVisionProgress(u,time);
 return progress<1?'视野恢复中 '+Math.floor(progress*100)+'%':'';
}
export function mistSight(game,u){
 const t=mistVisionProgress(u,game.time);
 if(t===1)return Infinity;
 if(!t)return 0;
 // Open the near field first, taking the entire recovery even on a wide
 // map. A clear-weather infinite range must never be multiplied by zero.
 const horizon=Math.hypot(game.width,game.depth);
 const limit=Math.min(u.kind==='monster'?Infinity:game.sightLimit??Infinity,horizon||1600);
 return limit*t/(1+(1-t)*Math.max(0,limit/1600-1));
}
export function mistCanSee(game,u,target,separation){
 if(!u?.bannerGas)return true;
 const range=mistSight(game,u);
 return range===Infinity||range>0&&(separation??Math.hypot(target.x-u.x,target.z-u.z))<=range;
}
// Grenades and wire-guided volleys have no gun cone. Perturb the launch
// bearing once, never the flight path, and leave friendly RNG untouched.
export function mistAim(game,u,aim){
 if(!bannerInMist(u,game.time))return aim;
 const dx=aim.x-u.x,dz=aim.z-u.z,a=game.rand(-.24,.24),sn=Math.sin(a),cs=Math.cos(a);
 return {x:u.x+dx*cs-dz*sn,z:u.z+dx*sn+dz*cs};
}
export function bannerGasSpeed(u,time){
 return bannerCoated(u,time)&&!u.bannerGas.vehicle?BANNER.mist.slow:1;
}
