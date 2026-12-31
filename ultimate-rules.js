// Keep the existing "nuke" support-account key, including the user's policy and hotkey.
export const ULTIMATE_COST=5000, ULTIMATE_COOLDOWN=180;
export const ULTIMATES=Object.freeze({
 US:{kind:'rolling',label:'滚雷行动',warning:7,duration:12,description:'3 架 B-2 呈三角阵型同时出动，7 秒预警后分上中下三条航带横扫全图，每架投下 192 枚航弹。无需指定区域，包含敌方后方阵地，不伤己方。'},
 Russia:{kind:'leviathan',label:'陆地战列舰·利维坦',warning:10,description:'10 秒后部署 30000 生命的多炮塔履带平台。可接管、独立炮塔、分区装甲、步兵掩护。两侧机炮与布莱德利主炮参数一致，停车射速提高 15%。低于 25% 生命时，主炮、机枪与导弹射速提高 35%，补给站最多修至 60%。同场限 1 台。'},
 Europe:{kind:'aegis',label:'天穹堡垒',warning:6,duration:50,description:'6 秒后挪威空军 C-130J「超级大力神」空投 3 座不可摧毁的发生器。护盾维持 50 秒，吸收量无上限。每吸收 6000 伤害蓄能一次，最多 3 次，可指定电磁炮反击。敌人仍可进入盾内交战。'},
 Pacific:{kind:'swarm',label:'天罗蜂群',warning:5,duration:45,description:'5 秒后 18 架四旋翼无人机兵分三路，自主搜索、追踪敌军，使用机腹机枪射击，作战 45 秒。标记目标索敌距离 +25%，散布 -30%。烟幕可干扰锁定。'},
 BrokenBanner:{kind:'tide',label:'无尽黑潮',warning:6,description:'指定主攻路，6 秒后 120 人同时分散冲锋，前 15 秒冲锋速度较原版再提高 20%。72 人主攻，其余两路各 24 人。全员不占常规名额，不能单独维持战局。'}
});
export function ultimateMode(g){
 const {mode,ultimateMode}=g.config??{};
 if(mode==='Breakthrough')return 'off';
 if(g.config?.training)return 'faction';
 if(mode!=='ArmorConflict'&&mode!=='Monster'||g.usesLegacyFactions)return 'classic';
 return ['classic','off'].includes(ultimateMode)?ultimateMode:'faction';
}
export function ultimateCard(g,faction,card){
 const mode=ultimateMode(g);
 if(mode==='off')return {...card,disabled:true,label:'终极支援已禁用',description:'本局不允许终极支援。'};
 if(mode!=='faction')return null;
 const v=ULTIMATES[faction]||ULTIMATES.US;
 return {...card,label:v.label,ultimateKind:v.kind,effectKind:v.kind,warning:v.warning,description:v.description,
  targeted:!['rolling','swarm'].includes(v.kind),shape:'ultimate',cost:ULTIMATE_COST,cooldown:ULTIMATE_COOLDOWN};
}
