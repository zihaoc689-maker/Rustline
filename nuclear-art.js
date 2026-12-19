import {fireLight} from './battle-lighting.js';
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const noise=(seed,i)=>{const n=Math.sin((Number(seed)||0)*.719+i*17.31)*43758.5453;return n-Math.floor(n);};
export const NUCLEAR_VISUAL_STYLE=Object.freeze({
 duration:26,expansionSeconds:.35,
 fireHoldSeconds:4,fireEndSeconds:12,
 cloudHoldSeconds:10,cloudEndSeconds:26,
 dustHoldSeconds:7,dustEndSeconds:24,
 flashHoldSeconds:.12,flashFadeSeconds:1.5,flashSeconds:1.62,flashMaxAlpha:1,
 cloudMaxAlpha:.64,firePuffs:14,capPuffs:22,stemPuffs:12,dustPuffs:20,debris:32,
});
const smooth=v=>{const t=clamp(v);return t*t*(3-2*t);};
const fadeAfter=(age,hold,end)=>1-smooth((age-hold)/(end-hold));

export function nuclearVisualPhase(e){
 const a=NUCLEAR_VISUAL_STYLE,duration=e.duration??a.duration,life=e.life??duration,age=Math.max(0,duration-life),expired=life<=0||duration<=0;
 return {expired,age,t:clamp(age/duration),expansion:1-Math.pow(1-clamp(age/a.expansionSeconds),3),fire:expired?0:fadeAfter(age,a.fireHoldSeconds,a.fireEndSeconds),cloud:expired?0:fadeAfter(age,a.cloudHoldSeconds,a.cloudEndSeconds),dust:expired?0:fadeAfter(age,a.dustHoldSeconds,a.dustEndSeconds),shock:expired?0:fadeAfter(age,.12,1.4),debris:expired?0:fadeAfter(age,.7,2.6)};
}

export function nuclearFlashAlpha(e){
 if(e?.type!=='nuclearExplosion'||!(e.life>0))return 0;
 const age=Math.max(0,(e.duration??NUCLEAR_VISUAL_STYLE.duration)-e.life),a=NUCLEAR_VISUAL_STYLE;
 return age<=a.flashHoldSeconds?1:clamp(1-(age-a.flashHoldSeconds)/a.flashFadeSeconds);
}

const PUFF_WIDTH = 36;
const PUFF_HEIGHT = 30;
const PUFF_VARIANTS = 5;

const PALETTES = {
 dust: ['#3e433d', '#53554b', '#676659', '#7c7865', '#968b72', '#afa28a', '#c9b99c'],
 smoke: ['#2a3137', '#3b4044', '#50524f', '#69675e', '#858072', '#a39a86', '#c5baa0'],
 warmSmoke: ['#40383a', '#58463e', '#745745', '#926f50', '#b18b61', '#ccaa79', '#eed09c'],
 underside: ['#242a30', '#35373b', '#474440', '#5c5248', '#736655', '#8a7a65', '#a99a80'],
 fire: ['#59252a', '#842729', '#aa3927', '#d74e23', '#fa7528', '#ffab45', '#ffd075'],
 hotFire: ['#742629', '#a83628', '#d84f22', '#f87523', '#ffac3e', '#ffd075', '#fff0b5'],
};

const SMOKE_LOBES = [
 // Center x/y, horizontal/vertical radius and depth within the puff.
 [-.55, .12, .38, .40, .03],
 [-.36, -.23, .38, .42, .13],
 [-.07, -.38, .42, .45, .22],
 [.32, -.24, .43, .43, .12],
 [.56, .06, .34, .42, .03],
 [-.24, .30, .49, .39, .31],
 [.25, .26, .46, .41, .28],
 [.05, -.05, .37, .38, .38],
];

const FLAME_LOBES = [
 [-.47, .46, .42, .34, .09],
 [.34, .41, .52, .35, .08],
 [-.20, .26, .46, .42, .34],
 [.28, .13, .32, .48, .31],
 [-.27, -.10, .28, .44, .20],
 [.09, -.28, .22, .49, .15],
 [.24, -.58, .13, .27, .04],
];

const sprites = new Map();

function puffSprite(paletteName, variant) {
 const key = paletteName + ':' + variant;
 if (sprites.has(key)) return sprites.get(key);

 const canvas = globalThis.document?.createElement('canvas');
 if (!canvas) return null;
 canvas.width = PUFF_WIDTH;
 canvas.height = PUFF_HEIGHT;
 const ctx = canvas.getContext('2d');
 if (!ctx) return null;

 const colors = PALETTES[paletteName];
 const fiery = paletteName === 'fire' || paletteName === 'hotFire';
 const lobes = (fiery ? FLAME_LOBES : SMOKE_LOBES).map(([x, y, width, height, depth], i) => {
  const seed = variant * 11 + i;
  return {
   x: (variant % 2 ? -x : x) + (noise(seed, 10) - .5) * .12,
   y: y + (noise(seed, 11) - .5) * .11,
   width: width * (.86 + noise(seed, 12) * .24),
   height: height * (.88 + noise(seed, 13) * .20),
   depth,
  };
 });

 for (let row = 0; row < PUFF_HEIGHT; row++) {
  for (let col = 0; col < PUFF_WIDTH; col++) {
   const x = 2 * (col + .5) / PUFF_WIDTH - 1;
   const y = 2 * (row + .5) / PUFF_HEIGHT - 1;
   let front = -Infinity;
   let lighting = 0;

   for (const lobe of lobes) {
    const nx = (x - lobe.x) / lobe.width;
    const ny = (y - lobe.y) / lobe.height;
    const rr = nx * nx + ny * ny;
    if (rr >= 1) continue;
    const nz = Math.sqrt(1 - rr);
    const surface = lobe.depth + nz * .72;
    if (surface <= front) continue;
    front = surface;
    lighting = -.40 * nx - .48 * ny + .70 * nz;
   }
   if (front === -Infinity) continue;

   // Broad lighting bands describe the billows. A small clustered variation
   // breaks up long flat faces without turning the sprite into random speckle.
   const grain = (noise(variant + 1, Math.floor(col / 3) + 19 * Math.floor(row / 3)) - .5) * .13;
   const shade = fiery
    ? .26 + .72 * lighting + .13 * (1 - Math.abs(x)) - .05 * y + grain
    : .22 + .74 * lighting - .13 * y + grain;
   const tone = Math.floor(clamp(shade, 0, .999) * colors.length);
   ctx.fillStyle = colors[tone];
   ctx.fillRect(col, row, 1, 1);
  }
 }

 sprites.set(key, canvas);
 return canvas;
}

function drawPuff(r, x, z, height, width, aspect, paletteName, variant, alpha) {
 if (alpha <= 0) return;
 const point = r.project(x, z, height);
 const w = width * point.scale;
 const h = w * aspect;
 const left = point.x - w / 2;
 const top = point.y - h / 2;
 const snap = r.snap ? value => r.snap(value) : Math.round;
 const sprite = puffSprite(paletteName, variant % PUFF_VARIANTS);
 r.ctx.globalAlpha = alpha;

 if (sprite && typeof r.ctx.drawImage === 'function') {
  r.ctx.drawImage(sprite, snap(left), snap(top), Math.max(1, snap(w)), Math.max(1, snap(h)));
  return;
 }

 // Canvas-free callers still get the main silhouette and lighting.
 const colors = PALETTES[paletteName];
 r.poly([
  {x: left, y: top + h * .52}, {x: left + w * .16, y: top + h * .18},
  {x: left + w * .58, y: top}, {x: left + w * .9, y: top + h * .22},
  {x: left + w, y: top + h * .59}, {x: left + w * .81, y: top + h * .88},
  {x: left + w * .26, y: top + h}, {x: left + w * .09, y: top + h * .82},
 ], colors[2]);
 r.rect(left + w * .22, top + h * .25, w * .55, h * .26, colors[4]);
 r.rect(left + w * .3, top + h * .17, w * .29, h * .14, colors[6]);
}

const RIM_SEGMENTS = 32;
const CRACKS = 18;
const EJECTA = 28;
const craterCache = new WeakMap();

const GROUND = {
 scatter: ['#4c493e', '#5b5142', '#6b5a47', '#7a6750', '#8b7458'],
 outerWall: ['#3b3831', '#534737', '#64533e', '#7b6549', '#957956'],
 innerWall: ['#302b28', '#433630', '#564336', '#6c5440', '#876950'],
 strata: ['#282a26', '#38332c', '#4b4035', '#5b493a', '#755c45'],
 rubble: ['#534c3d', '#675846', '#7e6a53', '#91785b', '#a28a68'],
};

function craterGeometry(e) {
 const cached = craterCache.get(e);
 if (cached) return cached;
 const seed = e.seed ?? e.sourceId ?? e.id ?? 17;
 const radius = e.radius ?? 520;
 const depth = e.depth ?? 36;
 const at = (angle, fraction, height, zFraction = .77) => ({
  x: e.x + Math.cos(angle) * radius * fraction,
  z: e.z + Math.sin(angle) * radius * fraction * zFraction,
  h: height,
 });

 const jaggedness = Array.from({length: RIM_SEGMENTS}, (_, i) => {
  const angle = i * TAU / RIM_SEGMENTS;
  return 1 + .065 * Math.sin(angle * 3 + seed) + .043 * Math.cos(angle * 5) + .067 * (noise(seed, i) - .5);
 });
 const ring = (fraction, height, scatter = .04) => jaggedness.map((jag, i) => {
  const angle = i * TAU / RIM_SEGMENTS;
  const offset = (noise(seed, 40 + i) - .5) * scatter;
  return at(angle, fraction * jag + offset, height + (noise(seed, 90 + i) - .5) * 9);
 });

 const cracks = Array.from({length: CRACKS}, (_, i) => {
  const angle = i * TAU / CRACKS + (noise(seed, 140 + i) - .5) * .22;
  const length = .16 + noise(seed, 180 + i) * .29;
  const start = .90 + noise(seed, 220 + i) * .12;
  const bend = (noise(seed, 260 + i) - .5) * .13;
  const mid = at(angle + bend, start + length * .52, 1);
  return {
   from: at(angle, start, 1),
   bend: at(angle - bend * .6, start + length * .25, 1),
   mid,
   tip: at(angle + bend * .3, start + length, 1),
   branch: i % 3 !== 1 ? at(angle + bend + (i % 2 ? -.10 : .10), start + length * .87, 1) : null,
   thickness: 4 + noise(seed, 300 + i) * 8,
  };
 });

 const rocks = Array.from({length: EJECTA}, (_, i) => {
  const angle = i * 2.399963 + seed * .15;
  const distance = i % 4 === 0 ? .15 + noise(seed, 350 + i) * .44 : .84 + noise(seed, 350 + i) * .39;
  return {
   point: at(angle, distance, distance < .61 ? -depth : 2),
   size: 4 + noise(seed, 390 + i) * 15,
   shape: noise(seed, 430 + i),
   tone: i % GROUND.rubble.length,
  };
 });

 const grain = Array.from({length: 74}, (_, i) => {
  const angle = i * 2.399963 + seed * .34;
  const fraction = i < 38 ? .22 + noise(seed, 500 + i) * .43 : .77 + noise(seed, 500 + i) * .40;
  return {
   point: at(angle, fraction, i < 38 ? -depth : 2),
   width: 6 + noise(seed, 610 + i) * 23,
   tone: i % 4,
  };
 });

 const geometry = {
  seed, radius, depth, cracks, rocks, grain,
  ash: ring(1.32, -2, .16),
  ground: ring(1.09, 0, .09),
  ridge: ring(.97, 17, .045),
  lip: ring(.82, 7, .08),
  shelf: ring(.66, -depth * .55, .06),
  floor: ring(.51, -depth, .10),
 };
 craterCache.set(e, geometry);
 return geometry;
}

function drawWall(r, outer, inner, colors, seed, bias = 0) {
 for (let i = 0; i < RIM_SEGMENTS; i++) {
  const next = (i + 1) % RIM_SEGMENTS;
  const angle = i * TAU / RIM_SEGMENTS;
  const light = .48 + Math.cos(angle - 3.9) * .29 + (noise(seed, i) - .5) * .23 + bias;
  const tone = Math.floor(clamp(light, 0, .999) * colors.length);
  r.poly([outer[i], outer[next], inner[next], inner[i]], colors[tone]);
 }
}

function projectPoint(r, point) {
 return r.project(point.x, point.z, point.h);
}

function drawCrack(r, crack) {
 const a = projectPoint(r, crack.from);
 const b = projectPoint(r, crack.bend);
 const c = projectPoint(r, crack.mid);
 const d = projectPoint(r, crack.tip);
 const width = crack.thickness * a.scale;
 r.line(a, b, '#75604a', width + 2);
 r.line(b, c, '#594c3b', width + 1);
 r.line(a, b, '#272b26', width);
 r.line(b, c, '#30312a', width * .75);
 r.line(c, d, '#424033', width * .48);
 if (crack.branch) r.line(c, projectPoint(r, crack.branch), '#474333', width * .44);
}

function drawRock(r, rock) {
 const p = projectPoint(r, rock.point);
 const w = Math.max(1, rock.size * p.scale);
 const h = w * (.52 + rock.shape * .29);
 r.rect(p.x - w * .64, p.y + h * .08, w * 1.7, h * .5, '#242a2666');
 r.poly([
  {x: p.x - w * .76, y: p.y + h * .19}, {x: p.x - w * .47, y: p.y - h * .60},
  {x: p.x + w * .29, y: p.y - h * .74}, {x: p.x + w * .81, y: p.y - h * .16},
  {x: p.x + w * .57, y: p.y + h * .31}, {x: p.x - w * .34, y: p.y + h * .46},
 ], GROUND.rubble[rock.tone]);
 r.line({x: p.x - w * .47, y: p.y - h * .60}, {x: p.x + w * .29, y: p.y - h * .74}, '#b39c78', 1);
}

/** The persistent crater is an illustration in the ground layer. */
export function drawNuclearCrater(r, e) {
 const geometry = craterGeometry(e);
 const {seed, radius, depth} = geometry;
 const projectRing = points => points.map(point => projectPoint(r, point));
 const ground = projectRing(geometry.ground);
 const ridge = projectRing(geometry.ridge);
 const lip = projectRing(geometry.lip);
 const shelf = projectRing(geometry.shelf);
 const floor = projectRing(geometry.floor);

 const ctx = r.ctx;
 ctx.save();
 ctx.globalAlpha = .35;
 r.poly(projectRing(geometry.ash), '#2d2a26');
 ctx.globalAlpha = .78;
 r.poly(ground, '#4b4335', '#6b5b45');
 ctx.globalAlpha = 1;
 for (const crack of geometry.cracks) drawCrack(r, crack);

 r.poly(ridge, '#4b3d31');
 drawWall(r, ground, ridge, GROUND.scatter, seed + 2);
 drawWall(r, ridge, lip, GROUND.outerWall, seed + 5, .07);
 drawWall(r, lip, shelf, GROUND.innerWall, seed + 9, -.05);
 drawWall(r, shelf, floor, GROUND.strata, seed + 11, -.06);
 r.poly(floor, '#2c2826', '#43352d');

 for (let i = 0; i < RIM_SEGMENTS; i++) {
  const next = (i + 1) % RIM_SEGMENTS;
  if (i % 5 !== 0) {
   r.line(ridge[i], ridge[next], i < RIM_SEGMENTS / 2 ? '#79654d' : '#ac8e65', 2);
   r.line(shelf[i], shelf[next], i % 3 ? '#695140' : '#392f29', 1.25);
  }
  if (i % 3 === 1) {
   r.line(lip[i], shelf[i], '#302a27', 2);
   r.line(shelf[i], floor[(i + 1) % RIM_SEGMENTS], '#3c332c', 1);
  }
 }

 const grit = ['#211f20', '#3f3630', '#64533f', '#76614b'];
 for (const fleck of geometry.grain) {
  const p = projectPoint(r, fleck.point);
  r.rect(p.x, p.y, fleck.width * p.scale, Math.max(1, fleck.width * p.scale * .18), grit[fleck.tone]);
 }
 for (const rock of geometry.rocks) drawRock(r, rock);

 ctx.restore();
 return {radius, depth, rimSegments: RIM_SEGMENTS, cracks: CRACKS, ejecta: EJECTA, physical: false};
}

function drawDust(r, e, phase, scale, spread, seed, foreground) {
 if (phase.dust <= 0) return;
 const count = NUCLEAR_VISUAL_STYLE.dustPuffs;
 for (let i = 0; i < count; i++) {
  const angle = i * TAU / count + (noise(seed, 30 + i) - .5) * .27;
  if ((Math.sin(angle) > 0) !== foreground) continue;
  const distance = (128 + phase.expansion * (375 + noise(seed, 60 + i) * 205) + spread * 290) * scale;
  const width = (125 + 63 * noise(seed, 85 + i) + spread * 109) * scale;
  const alpha = phase.dust * (.24 + noise(seed, 110 + i) * .20);
  drawPuff(
   r, e.x + Math.cos(angle) * distance + spread * 88, e.z + Math.sin(angle) * distance * .82,
   (17 + noise(seed, 135 + i) * 49 + spread * 58) * scale,
   width, .54, 'dust', i, alpha,
  );
 }
}

function drawFlames(r, e, phase, scale, seed) {
 if (phase.fire <= 0) return;
 const count = NUCLEAR_VISUAL_STYLE.firePuffs;
 const baseRadius = (88 + 209 * phase.expansion) * scale;
 const center=r.project(e.x,e.z,40*scale);
 fireLight(r,center,baseRadius*center.scale*.64,phase.fire,phase.age);
 r.ctx.globalAlpha = phase.fire * .36;
 r.groundRing(e.x, e.z, baseRadius * 1.08, '#d47b3e60', '#ec73302f');
 r.ctx.globalAlpha = phase.fire * .56;
 r.groundRing(e.x, e.z, baseRadius * .62, '#ffb05230', '#ffb05243');

 const puffs = Array.from({length: count}, (_, i) => {
  const angle = i * 2.399963 + seed * .1;
  const distance = baseRadius * Math.sqrt(i / count) * (.81 + noise(seed, 320 + i) * .27);
  const flicker = Math.sin(phase.age * (5 + i % 4) + i * 1.81);
  return {
   i,
   x: e.x + Math.cos(angle) * distance + flicker * 13 * scale,
   z: e.z + Math.sin(angle) * distance * .73,
   h: (31 + (1 - i / count) * 60 + flicker * 16) * scale,
   width: (121 + (1 - i / count) * 111 + noise(seed, 350 + i) * 59) * scale,
   alpha: phase.fire * (.84 + .10 * flicker),
  };
 }).sort((a, b) => a.z - b.z);
 for (const p of puffs) {
  drawPuff(r, p.x, p.z, p.h, p.width, p.i < 5 ? .89 : .73, p.i < 7 ? 'hotFire' : 'fire', p.i, p.alpha);
 }
}

function drawCloud(r, e, phase, scale, spread, seed) {
 const a = NUCLEAR_VISUAL_STYLE;
 const alpha = a.cloudMaxAlpha * phase.cloud;
 if (alpha <= 0) return;
 const center = r.project(e.x, e.z);
 const heightLimit = Math.max(140, (r.height ?? 720) * .39 / Math.max(.15, center.scale));
 const height = Math.min((122 + 486 * phase.expansion + 72 * spread) * scale, heightLimit);
 const warm = phase.fire > .58;
 const drift = spread * 124 * scale;

 // The column curls to one side and broadens toward the heated base.
 for (let i = 0; i < a.stemPuffs; i++) {
  const q = i / (a.stemPuffs - 1);
  const bend = Math.sin(q * 5.6 + seed * .1 + phase.age * .4) * (20 + 16 * q) * scale;
  const width = (201 - q * 56 + noise(seed, 410 + i) * 72) * scale * (1 + spread * .31);
  const x = e.x + bend + drift * q + (noise(seed, 440 + i) - .5) * 69 * scale;
  const z = e.z + (noise(seed, 470 + i) - .5) * 57 * scale;
  drawPuff(
   r, x, z, 56 * scale + q * height * .92, width, .91,
   warm && q < .56 ? 'warmSmoke' : 'smoke', i, alpha * (.59 + q * .25),
  );
 }

 // Overlapping underside rolls sit below the wider, lighter crown lobes.
 const brimPuffs = 12;
 for (let i = 0; i < a.capPuffs; i++) {
  const isBrim = i < brimPuffs;
  const angle = isBrim ? i * TAU / brimPuffs : i * 2.399963;
  const distance = isBrim
   ? (118 + 121 * phase.expansion + noise(seed, 490 + i) * 60 + spread * 118) * scale
   : (20 + noise(seed, 490 + i) * (137 + spread * 75)) * scale;
  const width = (159 + noise(seed, 520 + i) * 101) * scale * (1 + spread * .33);
  const lift = (isBrim ? -28 + noise(seed, 550 + i) * 62 : 47 + noise(seed, 550 + i) * 68) * scale;
  const palette = isBrim && Math.sin(angle) > -.21 ? 'underside' : warm ? 'warmSmoke' : 'smoke';
  drawPuff(
   r, e.x + Math.cos(angle) * distance + drift, e.z + Math.sin(angle) * distance * .42,
   height + lift + Math.sin(phase.age * .52 + i) * 9 * scale,
   width, isBrim ? .73 : .93, palette, i, alpha * (isBrim ? .90 : 1),
  );
 }
}

function drawFragments(r, e, phase, scale, seed) {
 const count = NUCLEAR_VISUAL_STYLE.debris;
 if (phase.debris <= 0) return;
 const travel = clamp(phase.age / 2.6);
 for (let i = 0; i < count; i++) {
  const angle = i * 2.399963 + seed * .13;
  const distance = (40 + (1 - (1 - travel) ** 2) * (175 + noise(seed, 620 + i) * 620)) * scale;
  const height = Math.sin(travel * Math.PI) * (80 + noise(seed, 670 + i) * 330) * scale;
  const p = r.project(e.x + Math.cos(angle) * distance, e.z + Math.sin(angle) * distance * .8, height);
  const size = Math.max(1, (4 + i % 5) * p.scale);
  r.ctx.globalAlpha = phase.debris * .78;
  r.line({x: p.x - Math.cos(angle) * size * 3.8, y: p.y - size * 1.8}, p, '#ed8540', size * .72);
  r.rect(p.x - size * .4, p.y, size * 1.1, size * .76, i % 3 ? '#e8b46d' : '#fff0b5');
 }
}

function drawEmbers(r, e, phase, scale, seed) {
 if (phase.fire <= 0) return;
 for (let i = 0; i < 24; i++) {
  const life = (phase.age * (.65 + noise(seed, 740 + i) * .38) + noise(seed, 780 + i)) % 1;
  const angle = i * 2.399963 + seed * .29;
  const distance = (88 + life * (115 + noise(seed, 820 + i) * 137)) * scale;
  const height = (25 + life * (171 + noise(seed, 860 + i) * 250)) * scale;
  const p = r.project(e.x + Math.cos(angle) * distance + life * 42, e.z + Math.sin(angle) * distance * .72, height);
  const size = Math.max(1, (2 + i % 4) * p.scale);
  r.ctx.globalAlpha = phase.fire * (.72 - life * .55);
  r.rect(p.x, p.y, size, size * 2.3, '#e56832');
  r.rect(p.x, p.y - size, size, size, '#ffd075');
 }
}

export function drawNuclearBlast(r, e) {
 const a = NUCLEAR_VISUAL_STYLE;
 const phase = nuclearVisualPhase(e);
 if (phase.expired) {
  return {...phase, flashAlpha: 0, fireAlpha: 0, cloudAlpha: 0, firePuffs: 0, capPuffs: 0, stemPuffs: 0, dustPuffs: 0, debris: 0};
 }
 const radius = e.radius ?? 1800;
 const scale = clamp(radius / 4000, .8, 1.35);
 const seed = e.sourceId ?? 17;
 const spread = smooth((phase.age - a.dustHoldSeconds) / (a.cloudEndSeconds - a.dustHoldSeconds));
 const shockRadius = radius * (.025 + phase.expansion * .82);
 const ctx = r.ctx;
 ctx.save();

 if (phase.shock > 0) {
  ctx.globalAlpha = phase.shock * .68;
  r.groundRing(e.x, e.z, shockRadius, '#f4d99f', '#c7a86810');
  ctx.globalAlpha = phase.shock * .34;
  r.groundRing(e.x, e.z, shockRadius * .91, '#b8a77a');
 }
 drawDust(r, e, phase, scale, spread, seed, false);
 drawFlames(r, e, phase, scale, seed);
 drawCloud(r, e, phase, scale, spread, seed);
 drawDust(r, e, phase, scale, spread, seed, true);
 drawFragments(r, e, phase, scale, seed);
 drawEmbers(r, e, phase, scale, seed);
 ctx.restore();

 return {
  ...phase,
  flashAlpha: nuclearFlashAlpha({...e, type: 'nuclearExplosion'}),
  shockRadius,
  fireAlpha: phase.fire * .92,
  cloudAlpha: a.cloudMaxAlpha * phase.cloud,
  firePuffs: phase.fire > 0 ? a.firePuffs : 0,
  capPuffs: a.capPuffs,
  stemPuffs: a.stemPuffs,
  dustPuffs: phase.dust > 0 ? a.dustPuffs : 0,
  debris: phase.debris > 0 ? a.debris : 0,
 };
}
