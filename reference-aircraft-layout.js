// Source-space points are measured on the original left-facing PNGs, with the far wingtip first.
// Nozzle centre and bore are in PNG pixels. F-4E's far jet begins under the
// tailplane, so the sprite conceals its root. Strobes sit inboard of the trails.
// Widths retain the relative sizes of the six existing aircraft in the game.
export const FIXED_WING_SIZE_MULTIPLIER=1.1;
export const A10_SIZE_MULTIPLIER=1.1;
export const SU25_SIZE_MULTIPLIER=1.1;
export const RAFALE_SIZE_MULTIPLIER=.95;
export const TYPHOON_SIZE_MULTIPLIER=1.21;
const AIRFRAME_SCALE=1.2*FIXED_WING_SIZE_MULTIPLIER;

export const REFERENCE_AIRCRAFT={
 a10:{origin:{x:887,y:550},scale:284/1627*AIRFRAME_SCALE*A10_SIZE_MULTIPLIER,
  wingtips:[{x:734,y:105},{x:1242,y:776}],
  wingLights:[{x:700,y:105},{x:1209,y:776}],
  exhausts:[{x:1265,y:309},{x:1340,y:443}],
  mounts:{cannon:{x:74,y:550},rockets:[{x:473,y:259},{x:626,y:598}]}},
 f4e:{origin:{x:870,y:470},scale:346/1530*AIRFRAME_SCALE,
  wingtips:[{x:1217,y:261},{x:1301,y:784}],
  wingLights:[{x:1193,y:262},{x:1271,y:781}],
  exhausts:[{x:1580,y:436,bore:45,extent:4.2},{x:1620,y:485,bore:50,extent:4.2}],mounts:{bombs:[{x:755,y:603}]}},
 su25:{origin:{x:919,y:480},scale:306/1584*AIRFRAME_SCALE*SU25_SIZE_MULTIPLIER,
  wingtips:[{x:968,y:170},{x:1340,y:745}],
  wingLights:[{x:934,y:168},{x:1308,y:746}],
  exhausts:[{x:1280,y:528}],
  mounts:{cannon:{x:127,y:480},rockets:[{x:746,y:326},{x:837,y:580}]}},
 su34:{origin:{x:886,y:448},scale:374/1660*AIRFRAME_SCALE,
  wingtips:[{x:1249,y:266},{x:1298,y:744}],
  wingLights:[{x:1215,y:265},{x:1266,y:745}],
  exhausts:[{x:1502,y:428,bore:46,extent:4.42},{x:1475,y:551,bore:49,extent:4.42}],mounts:{bombs:[{x:739,y:589}]}},
 typhoon:{origin:{x:920,y:420},scale:280/1691*AIRFRAME_SCALE*TYPHOON_SIZE_MULTIPLIER,
  wingtips:[{x:1284,y:218},{x:1547,y:750}],
  wingLights:[{x:1251,y:215},{x:1503,y:746}],
  exhausts:[{x:1617,y:493,bore:72,extent:3.7}],mounts:{bombs:[{x:790,y:580},{x:1156,y:741}]}},
 rafale:{origin:{x:955,y:441},scale:356/1617*AIRFRAME_SCALE*RAFALE_SIZE_MULTIPLIER,
  wingtips:[{x:1280,y:184},{x:1528,y:751}],
  wingLights:[{x:1247,y:182},{x:1485,y:752}],
  exhausts:[{x:1633,y:465,bore:78,extent:3.48}],mounts:{missiles:[{x:955,y:183},{x:1128,y:752}]}},
};

/** Resolve the same pitch shear and mirror used to paint the original sprite. */
export function referenceAircraftPoint(plane,model,source){
 const {origin,scale}=REFERENCE_AIRCRAFT[model],pitch=plane.pitch??0;
 const forward=(origin.x-source.x)*scale,down=(source.y-origin.y)*scale;
 return {x:plane.x+(plane.direction||1)*forward*Math.cos(pitch),z:plane.z,
  h:plane.h-forward*Math.sin(pitch)-down};
}
