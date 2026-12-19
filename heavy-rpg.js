export const HEAVY_RPG=Object.freeze({
 name:'HeavyRPG',label:'RPG 火箭筒',damage:Object.freeze([380,460]),mag:1,rate:.55,reload:4.5,range:1350,spread:.019,
 sound:'heavy_rpg',supportOnly:true,heavyOnly:true,explosiveRadius:112,armoredDamageMultiplier:1.85,armoredDirectDamageMultiplier:1.62,
});

export const HEAVY_RPG_MUZZLE_X=79;
export const HEAVY_RPG_PROJECTILE_SPEED=1612;
export const HEAVY_RPG_TRAIL=Object.freeze({LENGTH:290,FADE_SECONDS:.36});

export function drawHeavyRpgGraphic(ctx,loaded=true){
 const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
 const ink='#151e20',shade='#4e5647',tube='#6d7e64',highlight='#a8b38a',sleeve='#a48453';
 rect(-27,-7,65,14,ink);
 rect(-24,-5,56,10,tube);
 rect(-25,-4,58,3,highlight);
 rect(-24,2,56,3,shade);
 rect(-29,-10,9,20,ink);
 rect(-27,-8,6,16,'#48554e');
 rect(-27,-8,2,13,'#83938b');
 for(const x of [-15,9,27]){
  rect(x,-7,4,14,ink);
  rect(x,-5,2,9,'#b8b8a1');
 }
 rect(-12,-6,20,12,'#56482f');
 rect(-10,-4,16,8,sleeve);
 rect(-10,-4,16,2,'#ceb280');
 rect(-10,2,16,1,'#755533');
 for(const x of [-9,-5,-1,3]){
  rect(x,-3,1,6,'#65492d');rect(x+1,-3,1,4,'#cba06a');
 }
 for(const x of [-15,9,27]){
  rect(x,-5,2,2,'#e1daba');rect(x,2,2,3,'#6b7771');
  rect(x+1,-1,1,2,'#454d48');
 }
 rect(14,0,12,2,'#3d5047');rect(14,0,9,1,'#82917c');
 rect(21,-4,4,1,'#e5d7a0');rect(-27,5,6,2,'#2b333a');
 rect(-7,5,9,8,ink);
 rect(-5,5,5,7,'#7a663f');
 rect(15,5,7,6,ink);
 rect(17,5,3,4,'#8e805d');
 rect(8,-11,11,5,ink);
 rect(11,-10,6,2,'#c1c2a0');
 rect(15,-10,2,2,'#6fadc1');rect(23,-10,2,5,ink);rect(23,-9,1,2,highlight);
 rect(34,-4,15,8,ink);
 rect(35,-3,13,2,'#63716b');
 if(loaded){
  rect(33,-6,10,12,ink);
  rect(35,-5,6,10,'#79845b');
  rect(41,-4,4,8,'#909665');
  rect(44,-2,5,4,'#b1ab74');
  rect(35,-4,7,2,'#b6b68a');
  rect(35,2,7,2,'#56623e');rect(38,-5,2,10,'#454d35');
  rect(38,-4,1,7,'#bcab68');rect(44,-2,2,2,'#e0d698');
  rect(47,-1,2,2,'#736a48');
 }
}

export function drawHeavyRpgArms(renderer,unit){
 const {p,s,facing,angle}=renderer.aimPose(unit),ctx=renderer.ctx;
 ctx.save();
 ctx.translate(renderer.snap(p.x),renderer.snap(p.y));
 ctx.scale(facing*s,s);
 ctx.rotate(angle);
 ctx.fillStyle='#1d2e2e';ctx.fillRect(-22,-1,18,8);
 ctx.fillStyle='#a2a587';ctx.fillRect(-20,0,14,5);
 drawHeavyRpgGraphic(ctx,unit.ammo>0);
 ctx.fillStyle='#c1b89b';ctx.fillRect(-8,6,7,4);ctx.fillRect(15,4,8,4);
 ctx.restore();
}
