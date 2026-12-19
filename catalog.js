export const WORLD = Object.freeze({ width:2600, depth:760, gravity:880, unitRadius:18 });
export const WEAPONS = Object.freeze({
 Uboyneg:{name:'Uboyneg',label:'Uboyneg · 重型步枪',damage:[50,99],mag:6,rate:1.78,reload:2.2,range:860,spread:.035,sound:'uboyneg',automatic:false},
 DoubleBarrel:{name:'DoubleBarrel',label:'双管霰弹枪',damage:[80,129],mag:2,rate:1.3,reload:2.1,range:600,spread:.09,sound:'doublebarrel',shotgun:true,automatic:false},
 AK:{name:'AK',label:'AK · 突击步枪',damage:[22,51],mag:10,rate:4.2,reload:2.6,range:980,spread:.04,sound:'ak',automatic:true},
 Abakan:{name:'Abakan',label:'Abakan · 突击步枪',damage:[29,55],mag:10,rate:4.6,reload:2.5,range:1020,spread:.033,sound:'abakan',automatic:true},
 VAL:{name:'VAL',label:'VAL · 消音步枪',damage:[38,59],mag:10,rate:6.3,reload:2.6,range:880,spread:.026,sound:'val',automatic:true},
 Toz:{name:'Toz',label:'TOZ · 猎枪',damage:[80,129],mag:2,rate:1.15,reload:2.2,range:650,spread:.07,sound:'toz',shotgun:true,automatic:false},
 Varlet:{name:'Varlet',label:'Varlet · 冲锋枪',damage:[15,34],mag:15,rate:7.1,reload:2.4,range:760,spread:.055,sound:'varlet',automatic:true},
 M7:{name:'M7',label:'M7 · 战斗步枪',damage:[55,76],mag:10,rate:3.4,reload:2.8,range:1100,spread:.025,sound:'m7',automatic:true},
 M240:{name:'M240',label:'M240 · 通用机枪',damage:[10,12],mag:100,rate:8.89,reload:4.2,range:1100,spread:.043,sound:'m240',automatic:true},
 RiotSMG:{name:'RiotSMG',label:'枪盾 · 冲锋枪',damage:[15,34],mag:15,rate:6.2,reload:2.8,range:760,spread:.06,sound:'riot_smg',automatic:true,shield:true},
 USAS12:{name:'USAS12',label:'USAS12 · 自动霰弹枪',damage:[40,40],mag:12,rate:3.58,reload:3.0,range:680,spread:.065,sound:'usas12',shotgun:true,automatic:true,knockback:.35},
 Blade:{name:'Blade',label:'砍刀',damage:[30,54],mag:0,rate:2,reload:0,range:105,spread:0,sound:'blade',melee:true},
 PK:{name:'PK',label:'PK · 固定机枪',damage:[50,71],mag:30,rate:5.7,reload:4.0,range:1350,spread:.055,sound:'pk',automatic:true},
 MonsterBlade:{name:'MonsterBlade',label:'怪物砍刀',damage:[50,89],mag:0,rate:.9,reload:0,range:110,spread:0,sound:'blade',melee:true},
});
export const FACTIONS = Object.freeze({
 Normal:{name:'Normal',label:'普通士兵',color:'#a8b6a0',description:'均衡步兵；双管与 TOZ 换弹加快。',hp:100,move:0,medical:1.5},
 Hanza:{name:'Hanza',label:'汉萨',color:'#d0ad69',description:'40% 偏好 Varlet；倒地 8 秒后以 40 生命自起。',hp:100,move:0,medical:1.5},
 Stalker:{name:'Stalker',label:'潜行者',color:'#74915e',description:'携带 3 枚手雷，投掷更快且更主动。',hp:100,move:0,medical:1.5,grenades:3},
 Fascist:{name:'Fascist',label:'法西斯',color:'#a97a76',description:'USAS12／M240 各 25%；弹容量 ×2，装填 ×1.5，射速 ×1.1。',hp:100,move:0,medical:1.5},
 Communist:{name:'Communist',label:'共产主义者',color:'#b37157',description:'爬／走／跑 +1，快速无限医疗，伤员向己方机枪位回爬。',hp:100,move:1,medical:2.34375},
 Bandit:{name:'Bandit',label:'匪帮',color:'#9a896b',description:'300 生命，移速 +2，砍刀 ×2；近战减伤 30%，近战击飞率 20%。',hp:300,move:2,medical:1.5},
});
export const MODES = Object.freeze({
 Conflict:{name:'Conflict',label:'遭遇战',description:'全歼对手即获胜。'},
 Battle:{name:'Battle',label:'增援作战',description:'增援车持续送入后备步兵，地面全灭立即结束。'},
 Capture:{name:'Capture',label:'占领争夺',description:'占据中央控制区，率先积累 90 分。'},
 Attack:{name:'Attack',label:'阵地突击',description:'进攻方突破前沿阵地，全歼对手。'},
 Duel:{name:'Duel',label:'双人决斗',description:'双方各一名战士，击败对手。'},
 Monster:{name:'Monster',label:'怪物无限生存',description:'人类乘车增援，怪物随时间递增；任一侧全灭即结束。'},
});
const patterns = [
 ['地铁站台','station','#343e40',[[720,240,170,80],[1300,515,180,80],[1860,260,170,80]]],
 ['废弃楼梯','stairs','#3d3937',[[680,530,190,90],[1250,240,160,80],[1870,510,190,90]]],
 ['工业仓库','warehouse','#3d3d36',[[750,220,120,140],[1200,520,230,80],[1760,280,140,110]]],
 ['破碎隧道','tunnel','#363b42',[[650,300,190,75],[1300,580,210,80],[1900,230,190,75]]],
 ['检修车间','workshop','#41423a',[[770,550,180,80],[1160,250,130,120],[1570,490,120,120],[1970,250,160,80]]],
 ['地下集市','market','#443b31',[[640,250,130,120],[950,540,160,80],[1450,210,180,90],[1900,520,150,100]]],
 ['防线废墟','ruins','#403c40',[[700,220,240,60],[1100,530,160,100],[1540,280,130,100],[1980,540,160,80]]],
 ['补给枢纽','depot','#393e37',[[620,530,190,80],[1050,220,200,80],[1480,540,180,80],[1930,250,180,80]]],
];
export const MAPS = Object.freeze(patterns.map(([name,key,color,obstacles],i)=>({id:i+1,name,label:name,key,color,width:WORLD.width,depth:WORLD.depth,obstacles})));
export const CATALOGS = Object.freeze({weapons:WEAPONS,factions:FACTIONS,modes:MODES,maps:MAPS,world:WORLD});
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
