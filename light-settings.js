// Each graphics preference is an independent percentage. Missing values from
// an older profile retain the original look and zero remains a valid choice.
export const LIGHT_GROUPS=[
 ['场景照明',[
  ['headlampLight','载具车灯','夜间和低能见度下的前灯、光束与路面反光。'],
  ['fixtureLight','场景灯光','路灯、补给站、信号塔和建筑灯具的光晕。'],
  ['fireLight','燃烧火光','地面火焰、着火单位、残骸和喷火器的火光。'],
  ['weldLight','维修焊光','载具维修和抢修时的焊点与飞溅火星。'],
  ['wingLight','战机防撞灯','夜间、暮光、雨雾和沙尘中的红色翼尖灯。关闭「环境动画」后改为常亮。'],
  ['exhaustLight','喷射尾焰','战机、火箭弹和导弹的尾焰亮度。'],
  ['blastLight','爆炸闪光','炮弹、炸弹和导弹爆炸时的局部亮光。'],
  ['nuclearLight','核爆白光','只调节核爆时的全屏白光。预览在小窗内显示。'],
 ]],
 ['武器光效',[
  ['gunTracer','枪弹曳光','步枪、机枪和霰弹枪等枪弹的曳光。'],
  ['shellTracer','炮弹曳光','主炮、机炮、龙息霰弹炮和拦截弹的曳光。'],
  ['muzzleLight','枪炮口焰','开火和发射时，枪口、炮口及挂架附近的闪光。'],
  ['gunSpark','枪弹火花','普通枪弹击中装甲、掩体或墙面时的火光。'],
  ['shellSpark','炮弹火花','炮击、跳弹、贯穿和主动防御拦截的火花。'],
  ['a10Spark','A-10 火花','机炮命中时的闪光和沿来袭方向溅起的火星。'],
  ['dragonSpark','龙息火花','ZBL 母弹分裂及弹丸命中时的橙红色火花。'],
 ]],
];
export const LIGHT_DEFAULTS=Object.freeze(Object.fromEntries(
 LIGHT_GROUPS.flatMap(([,rows])=>rows.map(([key])=>[key,100]))
));
export const MAX_LIGHT=200;
export function lightGain(r,key){
 const percent=r.graphics?.[key];
 return Number.isFinite(percent)?Math.min(MAX_LIGHT,Math.max(0,percent))*.01:1;
}
// Preserve an unlit projectile core or an impact mark at minimum brightness.
export function lightInk(r,key,floor=.28){
 return floor+(1-floor)*Math.min(1,lightGain(r,key));
}
