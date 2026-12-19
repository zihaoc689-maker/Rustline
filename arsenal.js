import {WEAPONS as BASE_WEAPONS} from './catalog.js';
import {HEAVY_RPG} from './heavy-rpg.js';

// New support equipment extends the live arsenal without rewriting v36 data.
export const WEAPONS=Object.freeze({...BASE_WEAPONS,
 Gatling:Object.freeze({name:'Gatling',label:'加特林 · 六管机枪',damage:[12,16],mag:300,rate:20,reload:4.8,range:1100,spread:.045,sound:'gatling',automatic:true,supportOnly:true}),
 HeavyFlamethrower:Object.freeze({name:'HeavyFlamethrower',label:'喷火器',damage:[18,24],mag:65,rate:10,reload:3.6,range:400,spread:.14,
  sound:'heavy_flame',automatic:true,supportOnly:true,heavyOnly:true,pelletCount:5,coneHalfAngle:.14}),
 HeavyRPG:HEAVY_RPG,
 ZBLCanister:Object.freeze({name:'ZBLCanister',label:'ZBL · 龙息霰弹炮',damage:[3456,4320],mag:99999,rate:1.125,reload:0,range:1250,spread:.0168,
  sound:'zbl_canister',automatic:true,supportOnly:true,pelletCount:32,pelletTargetLimit:2,coneHalfAngle:.25,burstDistance:280,armoredDamageMultiplier:.2}),
 BradleyCannon:Object.freeze({name:'BradleyCannon',label:'布莱德利 · 主炮',damage:[140,180],mag:99999,rate:2,reload:0,range:1500,spread:.0216,sound:'bradley_cannon',automatic:true,supportOnly:true,explosiveRadius:125}),
 BradleyHMG:Object.freeze({name:'BradleyHMG',label:'布莱德利 · 重机枪',damage:[24,36],mag:99999,rate:15,reload:0,range:1000,spread:.04,sound:'bradley_hmg',automatic:true,supportOnly:true}),
 BMPTAutocannon:Object.freeze({name:'BMPTAutocannon',label:'BMPT · 双联机炮',damage:[30,42],damageMultiplier:1.50,mag:99999,rate:12,reload:0,range:1595,spread:.0264,sound:'bmpt_autocannon',automatic:true,supportOnly:true,explosiveRadius:60,armoredDamageMultiplier:.8}),
 AbramsCannon:Object.freeze({name:'AbramsCannon',label:'艾布拉姆斯 · 主炮',damage:[760,960],mag:99999,rate:1/3,reload:0,range:1800,spread:.01458,sound:'abrams_cannon',automatic:true,supportOnly:true,explosiveRadius:260}),
 AbramsCoax:Object.freeze({name:'AbramsCoax',label:'艾布拉姆斯 · 同轴机枪',damage:[30,45],mag:99999,rate:8,reload:0,range:1350,spread:.025,sound:'abrams_coax',automatic:true,supportOnly:true}),
 AbramsRemote:Object.freeze({name:'AbramsRemote',label:'艾布拉姆斯 · 遥控机枪',damage:[24,36],mag:99999,rate:12,reload:0,range:1120,spread:.03,sound:'abrams_remote',automatic:true,supportOnly:true}),
});

export const HEAVY_WEAPONS=Object.freeze(['Gatling','HeavyFlamethrower','HeavyRPG']);
