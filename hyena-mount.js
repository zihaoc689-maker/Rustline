// Coordinates below are in the original right-facing pickup artwork. The
// gun, sights, receiver, both grips and gloved hands share ONE transform.
function path(c,points){
 c.beginPath();c.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
 c.closePath();
}
function plate(c,fill,points){
 path(c,points);c.fillStyle=fill;c.fill();
}
const ink='#111012';
export function makeHyenaMount(image,sprite){
 const width=sprite.rightFacingWidth,px=width-sprite.pivot[0],py=sprite.pivot[1];
 // Cut each part only once, including the ink rim on transparent edges.
 function cut(x,y,w,h,mask,finish){
  const tile=new OffscreenCanvas(w,h),c=tile.getContext('2d');
  c.translate(-x,-y);c.save();path(c,mask);c.clip();
  c.translate(width,0);c.scale(-1,1);c.drawImage(image,0,0);c.restore();
  if(finish)finish(c);
  return {image:tile.transferToImageBitmap?.()??tile,x,y};
 }
 const gun=cut(339,115,831,239,[
  [346,271],[356,251],[389,247],[392,230],[443,227],[443,174],[423,173],[452,121],
  [556,121],[570,160],[692,161],[712,189],[1000,189],[1000,156],[1166,156],
  [1166,283],[1011,283],[1011,266],[828,266],[828,282],[761,282],[723,304],
  [699,304],[699,297],[636,297],[636,266],[568,266],[568,300],[546,300],[544,332],
  [505,332],[499,315],[475,315],[451,345],[390,345],[353,329]
 ]);
 const tripod=cut(405,290,356,186,[
  [405,476],[405,439],[478,353],[486,339],[501,337],[612,337],[632,294],[699,294],[707,337],[761,434],[761,476]
 ],c=>{
  // Restore the saddle occluded by the neutral receiver and ammunition belt.
  plate(c,ink,[[488,330],[495,246],[518,213],[559,214],[595,257],[644,285],[668,313],[660,336],[622,342]]);
  plate(c,'#4c493a',[[505,328],[517,249],[552,240],[631,288],[604,329]]);
  plate(c,'#726b56',[[516,276],[536,267],[545,328],[510,328]]);
  c.fillStyle=ink;c.fillRect(494,331,131,12);
  c.fillRect(639,292,61,8);c.fillRect(686,297,14,29);
  c.fillStyle='#907059';c.fillRect(502,342,117,10);
 });
 const body=cut(120,0,306,476,[
  [125,0],[425,0],[425,187],[381,204],[360,231],[345,272],[328,291],
  [338,350],[387,401],[387,476],[125,476]
 ],c=>{
  // Vest beneath the moving near sleeve.
  plate(c,ink,[[158,280],[224,234],[323,259],[353,291],[364,382],[337,401],[205,402],[174,368]]);
  plate(c,'#493329',[[169,293],[234,249],[316,271],[337,311],[348,370],[221,384],[189,357]]);
  plate(c,'#78523a',[[173,294],[191,267],[212,259],[211,330],[193,347],[176,318]]);
  c.fillStyle='#2d2423';c.fillRect(245,303,74,65);
  c.fillStyle='#93694c';c.fillRect(256,318,57,43);
  c.fillStyle='#c29470';c.fillRect(256,313,56,12);
  c.fillStyle=ink;c.fillRect(280,317,11,18);
 });
 // A separate waist prevents a leaning pose from lifting out of the bed.
 const waist=cut(133,370,262,106,[[133,476],[133,375],[315,388],[395,385],[395,476]]);
 const patch=cut(172,233,105,100,[[173,283],[190,254],[219,238],[252,245],[274,283],[260,310],[218,329],[183,304]]);
 return {px,py,gun,body,patch,tripod,waist};
}

function stamp(c,part){c.drawImage(part.image,part.x,part.y);}

// The neutral turret also contains the operator. Only the pintle and a
// snapped receiver remain on a wreck, independent of the last firing angle.
export function hyenaWreckMount({px,py,tripod,gun},width){
 const tile=new OffscreenCanvas(width,476),c=tile.getContext('2d');
 c.translate(width,0);c.scale(-1,1);
 stamp(c,tripod);
 c.translate(px,py);c.rotate(.49);c.translate(-px,-py);
 // Discard the grips (both gloved hands are baked into the live gun).
 path(c,[[458,146],[797,146],[816,231],[786,243],[804,262],[754,287],[465,296]]);
 c.clip();stamp(c,gun);
 c.fillStyle=ink;c.fillRect(455,176,15,116);
 c.fillStyle='#745541';c.fillRect(784,231,17,9);c.fillRect(771,255,20,9);
 return tile;
}

// The same projected bore drives both the game shot and the grip anchors.
export function hyenaPose(mount,pose,zoom){
 const {px,py}=mount,root=pose.boreScreenOrigin,tip=pose.muzzle;
 const dx=(tip.x-root.x)*pose.facing,dy=tip.y-root.y,angle=Math.atan2(dy,dx);
 // Perspective may change apparent length. Scale both axes equally so the
 // proportions of the receiver and sight cannot change as the barrel tips.
 const projection=Math.hypot(dx,dy)/(pose.boreGeometry.sourceReach*zoom);
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const at=(x,y)=>[px+projection*((x-px)*cs-(y-py)*sn),py+projection*((x-px)*sn+(y-py)*cs)];
 const wrist=at(361,296),grip=at(450,194);
 // Lean from the waist if the grip travels away. Keep the boots planted.
 const lean=Math.min(.29,Math.max(0,(wrist[0]-367)*.00165));
 const shoulder=[220+140*Math.sin(lean),282+140*(1-Math.cos(lean))-35*Math.sin(lean)];
 return {angle,projection,wrist,grip,lean,shoulder,at};
}

// Two articulated segments, always bending toward the underside of the gun.
function elbow(a,b,upper,lower){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.max(1,Math.hypot(dx,dy));
 const reach=Math.max(1,d/(upper+lower-9));
 const along=Math.max(.06,Math.min(.52,.5+(upper*upper-lower*lower)*reach*reach/(2*d*d)));
 const bend=Math.sqrt(Math.max(0,(upper*reach)**2-(d*along)**2))/d;
 return [a[0]+dx*along-dy*bend,a[1]+dy*along+dx*bend];
}

function sleeve(c,a,b,r,far,cuff){
 const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.max(1,Math.hypot(dx,dy));
 c.save();c.translate(...a);c.rotate(Math.atan2(dy,dx));
 plate(c,ink,[[-r,-r*.38],[-r*.76,-r*.82],[-r*.38,-r],[l-6,-r*.8],[l+15,-r*.61],[l+26,-r*.2],[l+23,r*.38],[l+10,r*.66],[l-8,r*.84],[-r*.17,r],[-r*.66,r*.79],[-r*.96,r*.38]]);
 plate(c,far?'#393539':'#4e484c',[[-r*.79,-r*.32],[-r*.6,-r*.66],[-r*.29,-r*.78],[l-5,-r*.6],[l+8,-r*.38],[l+10,r*.26],[l-3,r*.62],[-r*.22,r*.76],[-r*.53,r*.59],[-r*.76,r*.26]]);
 plate(c,far?'#585055':'#6b5f64',[[0,-r*.69],[l*.76,-r*.59],[l*.52,-r*.41],[l*.14,-r*.31],[-r*.38,-r*.06],[-r*.51,-r*.26]]);
 plate(c,'#342f35',[[l*.15,r*.7],[l*.66,0],[l*.49,r*.5],[l*.77,r*.13],[l*.73,r*.63]]);
 if(cuff){
  plate(c,far?'#29272c':'#363137',[[-r*.65,-r*.25],[-r*.31,-r*.63],[l*.43,-r*.68],[l*.3,-r*.51],[-r*.22,-r*.39]]);
  plate(c,far?'#6c605b':'#95837c',[[l*.39,-r*.65],[l*.67,-r*.63],[l*.47,-r*.46],[l*.20,-r*.4]]);
  c.fillStyle=ink;c.fillRect(l-38,-r*.72,14,r*1.46);c.fillRect(l-8,-r*.7,12,r*1.35);
  c.fillStyle=far?'#494144':'#665a5c';c.fillRect(l-25,-r*.62,17,r*1.19);
  c.fillStyle=far?'#7c6961':'#bfa48a';c.fillRect(l-24,-r*.59,16,r*.31);
 }
 c.restore();
}

function feed(c,start){
 // A short belt uncoils from the fixed box to the moving feed port.
 const dx=start[0]-565,dy=start[1]-345,l=Math.hypot(dx,dy),n=Math.max(2,Math.round(l/20));
 c.save();c.translate(565,345);c.rotate(Math.atan2(dy,dx)+Math.PI/2);
 c.fillStyle=ink;c.fillRect(-31,-l-3,62,l+4);
 for(let i=0;i<n;i++){
  const y=-Math.round((i+1)*l/n),h=Math.max(7,Math.round(l/n)-5);
  c.fillStyle='#723b23';c.fillRect(-27,y,54,h);
  c.fillStyle='#ca6816';c.fillRect(-13,y,31,h);
  c.fillStyle='#ffae16';c.fillRect(-13,y+2,31,h*.53);
  c.fillStyle='#ffedaf';c.fillRect(-13,y+1,27,3);
  c.fillStyle='#ac6539';c.fillRect(-27,y+3,10,h*.4);
 }
 c.restore();
}

export function drawHyenaMount(c,mount,pose,zoom){
 const {px,py}=mount,{angle,projection,wrist,grip,lean,shoulder,at}=hyenaPose(mount,pose,zoom);
 c.save();c.translate(pose.boreScreenOrigin.x,pose.boreScreenOrigin.y);
 c.scale(zoom*pose.facing,zoom);c.translate(-px,-py);c.imageSmoothingEnabled=false;
 stamp(c,mount.tripod);
 const back=[295+144*Math.sin(lean),269],joint=elbow(back,grip,85,109);
 sleeve(c,back,joint,43,true,false);sleeve(c,joint,grip,38,true,true);
 stamp(c,mount.waist);
 c.save();c.beginPath();c.rect(86,0,510,422);c.clip();
 c.translate(255,418);c.rotate(lean);c.translate(-255,-418);stamp(c,mount.body);c.restore();
 const jointNear=elbow(shoulder,wrist,92,130);
 sleeve(c,shoulder,jointNear,68,false,false);
 sleeve(c,jointNear,wrist,53,false,true);
 c.save();c.translate(...shoulder);c.rotate(Math.atan2(jointNear[1]-shoulder[1],jointNear[0]-shoulder[0])-1.18);
 c.translate(-222,-284);stamp(c,mount.patch);c.restore();
 // Both hands are in the rigid gun layer. The sleeves end inside the gloves.
 c.save();c.translate(px,py);c.rotate(angle);c.scale(projection,projection);c.translate(-px,-py);
 stamp(c,mount.gun);c.restore();
 feed(c,at(598,266));
 c.restore();
}
