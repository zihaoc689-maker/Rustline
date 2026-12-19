import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Game} from '../engine.js';
import {Renderer} from '../renderer.js';
import {updateTacticalSupport} from '../tactical-support.js';
import {slewVehicleAim} from '../vehicle-aim.js';
import {bulletHeightAt} from '../ballistics.js';
import {projectileProjection} from '../vehicle-art.js';
import {REFERENCE_GROUND_SPRITES,referenceGroundBore} from '../reference-vehicle-layout.js';
import {VEHICLE_AIM_RULES} from '../vehicle-aim.js';
import {fineGroundVehicleImage} from '../reference-vehicle-art.js';

const originals = {
  't90m.png': 'a359b377d8c896c2ce3b5429e0aece698e1d116b520192e275ea96b5863708dd',
  'bmpt.png': 'd294f36f6e3ec2ecc0d5441c5f0dd1fdbff0e46f43abdcd59adb38eed80aa7c2',
  'abrams.png': '55b726a396fa118a1a53c9503edc7f7458a3a841ddb06554250a4d9eaf17bd3d',
  'bradley.png': 'a6a55353326d536e1476db461833ce105ff00363983d6cb7bee9f06a0ae2f350',
  'leopard2.png': 'be63c6db85f4eebc9bf740a3cf3d49c30ff491ff37148261a66c59ddbc4d30e7',
  'leopard2-detailed.png': '8038501add494ded0ccfa7129fbfb7b96f2ff24387ed08b44dc4bfd12eda77cd',
  'cv90.png': '7415aee475c90b0aedad189c43a55b17f74fc58851a8f25b5a6192ce440cf9ce',
};

test('replacement artwork preserves the supplied PNG bytes', () => {
  for (const [name, hash] of Object.entries(originals)) {
    const png = readFileSync(new URL('../assets/reference-vehicles/' + name, import.meta.url));
    assert.equal(createHash('sha256').update(png).digest('hex'), hash, name);
  }
  assert.equal(REFERENCE_GROUND_SPRITES['Leopard 2'].file, 'reference-vehicles/leopard2-detailed.png');
});

test('fine ground contours soften only exterior ink and reuse the prepared image', t => {
  const originalCanvas = globalThis.OffscreenCanvas;
  t.after(() => {
    if (originalCanvas) globalThis.OffscreenCanvas = originalCanvas;
    else delete globalThis.OffscreenCanvas;
  });
  const width = 13, height = 13;
  const pixel = (x, y) => (y * width + x) * 4;
  const source = {naturalWidth: width, naturalHeight: height, data: new Uint8ClampedArray(width * height * 4)};
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    source.data.set([15, 20, 25, 255], pixel(x, y));
  }
  source.data.set([160, 141, 92, 255], pixel(2, 1));
  globalThis.OffscreenCanvas = class {
    getContext() {
      return {
        drawImage() {},
        getImageData: () => ({data: source.data.slice()}),
        putImageData: ({data}) => { this.data = data; },
      };
    }
  };
  const fine = fineGroundVehicleImage(source, .3);
  assert.equal(fineGroundVehicleImage(source, .3), fine);
  assert.equal(source.data[pixel(1, 1) + 3], 255);
  assert.equal(fine.data[pixel(0, 0) + 3], 0);
  assert.ok(fine.data[pixel(1, 1) + 3] < fine.data[pixel(4, 4) + 3]);
  assert.equal(fine.data[pixel(6, 6) + 3], 255);
  assert.deepEqual(fine.data.slice(pixel(2, 1), pixel(2, 1) + 4), source.data.slice(pixel(2, 1), pixel(2, 1) + 4));
});

const vehicles = [
  ['Russia', 'tank', 'T-90M'],
  ['Russia', 'armor', 'BMPT'],
  ['US', 'tank', 'Abrams'],
  ['US', 'armor', 'Bradley'],
  ['Europe', 'tank', 'Leopard 2'],
  ['Europe', 'armor', 'CV90'],
];

const almost = (actual, expected, description) => {
  assert.ok(Math.abs(actual - expected) < 1e-7, `${description}: ${actual} vs ${expected}`);
};

function samePoint(actual, expected, description) {
  almost(actual.x, expected.x, description + ' x');
  almost(actual.y, expected.y, description + ' y');
}

function affineContext() {
  let matrix = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const draws = [];
  const translations = [];
  const transform = (a, b, c, d, e, f) => {
    const [m0, m1, m2, m3, m4, m5] = matrix;
    matrix = [
      m0 * a + m2 * b, m1 * a + m3 * b,
      m0 * c + m2 * d, m1 * c + m3 * d,
      m0 * e + m2 * f + m4, m1 * e + m3 * f + m5,
    ];
  };
  const context = {
    draws, translations, transform,
    save() { stack.push(matrix); },
    restore() { matrix = stack.pop(); },
    translate(x, y) {
      transform(1, 0, 0, 1, x, y);
      translations.push([x, y]);
    },
    scale(x, y) { transform(x, 0, 0, y, 0, 0); },
    rotate(angle) {
      const c = Math.cos(angle), s = Math.sin(angle);
      transform(c, s, -s, c, 0, 0);
    },
    drawImage(image, ...args) { draws.push({image, args, matrix}); },
  };
  return new Proxy(context, {
    get(target, key) {
      return Reflect.has(target, key) ? target[key] : () => {};
    },
  });
}

function fixture(faction, kind, referenceGroundSources={}, legacyFactions=false) {
  const game = new Game({mode: 'Battle', leftFaction: faction, rightFaction: 'US', playerTeam: 0, seed: 242}, {legacyFactions});
  Object.assign(game, {units: [], covers: [], vehicles: [], supports: [], supplyStations: [], effects: []});
  const x = game.width / 2, z = game.depth / 2;
  game.random = () => .5;
  game.state.paused = false;
  let vehicle;
  if (kind === 'tank') {
    vehicle = game.spawnUnit(0, {kind, x, z, targetX: x, targetZ: z});
  } else {
    game.state.support.points[0] = 2000;
    assert.equal(game.requestSupport(0, 'armor', {x, z}).ok, true);
    vehicle = game.supports.find(v => v.kind === kind);
    Object.assign(vehicle, {x, z, deploymentComplete: true});
    for (const actor of vehicle.autocannons ?? [vehicle.cannon, vehicle.machineGun]) {
      if (!actor) continue;
      actor.x = x - (actor === vehicle.machineGun ? 15 : 0);
      actor.z = z + (actor.zOffset ?? 0);
    }
  }
  vehicle.deploymentComplete = true;
  const ctx = affineContext();
  const canvas = {clientWidth: 1440, clientHeight: 900, style: {}, getContext: () => ctx, addEventListener() {}};
  const assets = {frames: {}, atlas: {}, referenceGroundSources};
  const renderer = new Renderer(canvas, game, assets);
  renderer.assets = assets;
  Object.assign(renderer.camera, {x, z, zoom: 1});
  renderer.resize();
  const paint = () => kind === 'tank' ? renderer.abramsTank(vehicle) : renderer.armoredVehicle(vehicle);
  return {game, vehicle, renderer, ctx, paint};
}

function aimActors(vehicle, facing, pitch) {
  const goal = {x: vehicle.x + facing * 620, z: vehicle.z + pitch * 1700};
  const main = slewVehicleAim(vehicle.cannon, goal, 1);
  const mounts = [[vehicle.cannon, main]];
  for (const coupled of [vehicle.coax, vehicle.autocannons?.[1]]) {
    if (coupled) mounts.push([coupled, slewVehicleAim(coupled, goal, 1, main)]);
  }
  const roof = vehicle.remote ?? vehicle.machineGun;
  if (roof) {
    const independent = {x: vehicle.x - facing * 720, z: vehicle.z - pitch * 450};
    mounts.push([roof, slewVehicleAim(roof, independent, 1)]);
  }
  return {goal, mounts};
}

function shotPoint(bullet, distance) {
  return {
    x: bullet.originX + bullet.dx * distance,
    z: bullet.originZ + bullet.dz * distance,
    h: bulletHeightAt(bullet, distance),
  };
}

function imageFor(model) {
  const {file} = REFERENCE_GROUND_SPRITES[model];
  const bytes = readFileSync(new URL('../assets/' + file, import.meta.url));
  return {naturalWidth: bytes.readUInt32BE(16), naturalHeight: bytes.readUInt32BE(20)};
}

function useOffscreenCanvas(t) {
  const previous = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.ctx = affineContext();
    }
    getContext() { return this.ctx; }
  };
  t.after(() => {
    if (previous) globalThis.OffscreenCanvas = previous;
    else delete globalThis.OffscreenCanvas;
  });
}

function transformPixel({matrix, args: [offsetX, offsetY]}, [px, py]) {
  const [a, b, c, d, x, y] = matrix;
  return {x: x + a * (offsetX + px) + c * (offsetY + py), y: y + b * (offsetX + px) + d * (offsetY + py)};
}

function drawnBarrel(draws, source, layer) {
  const [left, top, width, height] = layer;
  const draw = draws.find(({image}) => image.ctx?.draws.some(record =>
    record.image === source && record.args.slice(0, 4).join() === [left, top, width, height].join()));
  assert.ok(draw, 'the moving barrel uses the matching crop of the supplied PNG');
  return draw;
}

function drawnBoreTip(draws, source, layer, [x, y]) {
  const [left, top] = layer;
  return transformPixel(drawnBarrel(draws, source, layer), [x - left, y - top]);
}

function signedOffset(root, muzzle, point) {
  const dx = muzzle.x - root.x, dy = muzzle.y - root.y;
  return (dx * (point.y - root.y) - dy * (point.x - root.x)) / Math.hypot(dx, dy);
}

test('neutral cannon launch aligns with the six original muzzle pixel registrations', () => {
  for (const [faction, kind, model] of vehicles) {
    const {game, vehicle} = fixture(faction, kind);
    const sprite = REFERENCE_GROUND_SPRITES[model];
    for (const facing of [-1, 1]) {
      vehicle.direction = facing;
      const {mounts} = aimActors(vehicle, facing, 0);
      const [cannon, axis] = mounts[0];
      cannon.cooldown = 0;
      assert.ok(game.fire(cannon, axis), model + ' fires');
      const shot = game.bullets.at(-1);
      assert.equal(shot.tankBore.referenceVehicle, model);
      almost(shot.originX, vehicle.x + (sprite.origin[0] - sprite.tip[0]) * sprite.scale * facing, model + ' origin x');
      almost(shot.originZ, vehicle.z, model + ' origin depth');
      almost(shot.startH, (sprite.origin[1] - sprite.tip[1]) * sprite.scale, model + ' origin height');
    }
  }
});

test('the modern BMPT alternates weapons without alternating the side-view launch point', () => {
  const {game, vehicle} = fixture('Russia', 'armor');
  assert.ok(game.control(vehicle));
  const aim = {x: vehicle.x + 700, z: vehicle.z};
  const dt = 1;
  for (let index = 0; index < 2; index++) {
    game.state.time += dt;
    updateTacticalSupport(game, dt, {aim, fire: true});
  }
  const shots = game.bullets.filter(bullet => bullet.weapon === 'BMPTAutocannon');
  assert.deepEqual(shots.map(shot => shot.unitId), vehicle.autocannons.map(actor => actor.id));
  assert.deepEqual(shots.map(shot => shot.tankBore.origin), [shots[0].tankBore.origin, shots[0].tankBore.origin]);
  assert.ok(shots.every(shot => shot.tankBore.referenceVehicle === 'BMPT'));
});

test('nearby terrain still intersects the swept path to the registered muzzle', () => {
  for (const [faction, kind, model] of vehicles) {
    const {game, vehicle} = fixture(faction, kind);
    const {origin, pivot, tip, scale} = REFERENCE_GROUND_SPRITES[model];
    const spanCenter = vehicle.x + (origin[0] - (pivot[0] + tip[0]) / 2) * scale;
    const wall = {id: 13000, team: -1, terrainSolid: true, x: spanCenter, z: vehicle.z, w: 12, d: 70, h: 300};
    game.covers = [wall];
    const {mounts} = aimActors(vehicle, 1, 0);
    const [cannon, axis] = mounts[0];
    cannon.cooldown = 0;
    assert.ok(game.fire(cannon, axis));
    const shot = game.bullets.at(-1);
    assert.equal(shot.muzzleClipped, true, model);
    assert.ok(shot.originX < wall.x - wall.w / 2, model);
  }
});

test('the neutral hull keeps the whole supplied silhouette with a uniform scale and mirror', t => {
  useOffscreenCanvas(t);
  for (const [faction, kind, model] of vehicles) {
    const source = imageFor(model);
    const {vehicle, renderer, ctx, paint} = fixture(faction, kind, {[model]: source});
    const sprite = REFERENCE_GROUND_SPRITES[model];
    for (const facing of [-1, 1]) {
      vehicle.direction = facing;
      const goal = {x: vehicle.x + facing * 900, z: vehicle.z};
      slewVehicleAim(vehicle.cannon, goal, 1);
      const roof = vehicle.remote ?? vehicle.machineGun;
      if (roof) slewVehicleAim(roof, goal, 1);
      ctx.draws.length = 0;
      const art = paint();
      assert.equal(art.referenceModel, model);
      assert.equal(art.originalAsset, true);
      const [draw] = ctx.draws.filter(entry => entry.image === source);
      assert.deepEqual(draw?.args, [0, 0], model);
      const [horizontal, skewX, skewY, vertical] = draw.matrix;
      almost(horizontal, -vertical * facing, model + ' neutral mirror');
      assert.equal(skewX, 0);
      assert.equal(skewY, 0);
      samePoint(transformPixel(draw, sprite.origin), renderer.project(vehicle.x, vehicle.z), model + ' hull anchor');
      samePoint(transformPixel(draw, sprite.tip), art.mainBarrel.muzzle, model + ' neutral source tip');
    }
  }
});

test('registered sprite tips, shot launches, and guide rays agree at the elevation stops on both sides', t => {
  useOffscreenCanvas(t);
  for (const [faction, kind, model] of vehicles) {
    const source = imageFor(model), sprite = REFERENCE_GROUND_SPRITES[model];
    const {game, vehicle, renderer, ctx, paint} = fixture(faction, kind, {[model]: source});
    assert.ok(game.control(vehicle));
    for (const facing of [-1, 1]) for (const pitch of [-1, 1]) for (const zoom of [.65, 1.28]) {
      const label = `${model}, facing ${facing}, pitch ${pitch}, zoom ${zoom}`;
      vehicle.direction = -facing;
      Object.assign(renderer.camera, {x: vehicle.x + facing * 125, z: vehicle.z + pitch * 205, zoom});
      renderer.resize();
      const {goal, mounts} = aimActors(vehicle, facing, pitch);
      renderer.pointer = {x: renderer.width / 2, y: renderer.height / 2};
      renderer.aimWorldAt = () => goal;
      ctx.draws.length = 0;
      const art = paint();
      assert.equal(art.cannon.facing, facing, label);
      assert.equal(art.cannon.limited, true, label);
      samePoint(drawnBoreTip(ctx.draws, source, sprite.gunLayer, sprite.tip), art.mainBarrel.muzzle, label + ' main texture tip');
      if (vehicle.remote && sprite.roof?.layer) {
        samePoint(drawnBoreTip(ctx.draws, source, sprite.roof.layer, sprite.roof.tip), art.roofBarrel.muzzle, label + ' roof texture tip');
        assert.equal(ctx.draws.at(-1), drawnBarrel(ctx.draws, source, sprite.roof.layer), label + ' roof weapon paints on top');
      } else if (kind === 'armor') {
        assert.equal(art.roofBarrel, undefined, label + ' no mobile roof weapon');
      }
      const guides = renderer.aimIndicator().lines;
      assert.equal(guides.length, kind === 'tank' ? 2 : 1, label);
      for (const [index, guide] of guides.entries()) {
        const barrel = index === 0 ? art.mainBarrel : art.coaxialBarrel;
        samePoint(guide.screenFrom, barrel.muzzle, label + ' aim origin');
        almost(signedOffset(barrel.root, barrel.muzzle, guide.screenTo), 0, label + ' aim bearing');
      }
      for (const [actor, axis] of mounts) {
        const barrel = actor === vehicle.coax ? art.coaxialBarrel :
          actor === vehicle.remote || actor === vehicle.machineGun ? art.roofBarrel : art.mainBarrel;
        actor.cooldown = 0;
        assert.ok(game.fire(actor, axis), label);
        const shot = game.bullets.at(-1);
        assert.equal(shot.tankBore.referenceVehicle, model, label);
        assert.equal(shot.muzzleClipped, false, label);
        const project = () => projectileProjection(renderer, shot, renderer.shotMuzzle(shot));
        const priorTip = project()(shotPoint(shot, 0));
        samePoint(priorTip, barrel.muzzle, label + ' projectile origin');
        if (actor === vehicle.remote || model === 'BMPT') {
          const distantTip = project()(shotPoint(shot, 600));
          for (const distance of [5, 25, 38, 80, 165, 240, 600]) {
            almost(signedOffset(barrel.root, priorTip, project()(shotPoint(shot, distance))), 0, label + ' straight bore tracer');
          }
          renderer.shakeOffset = {x: 7, y: -5};
          samePoint(project()(shotPoint(shot, 0)), {x: priorTip.x + 7, y: priorTip.y - 5}, label + ' fixed muzzle under shake');
          samePoint(project()(shotPoint(shot, 600)), {x: distantTip.x + 7, y: distantTip.y - 5}, label + ' fixed path under shake');
          renderer.shakeOffset = {x: 0, y: 0};
        } else {
          almost(signedOffset(barrel.root, barrel.muzzle, project()(shotPoint(shot, 25))), 0, label + ' projectile bore');
          samePoint(project()(shotPoint(shot, 600)), renderer.project(shotPoint(shot, 600)), label + ' impact path');
        }
        renderer.shotMuzzles.delete(shot);
        renderer.armorMuzzles.set(vehicle.id, {[shot.weapon]: {x: -999, y: -999, originalAsset: true}});
        samePoint(project()(shotPoint(shot, 0)), priorTip, label + ' fixed launch after new frame');
        const type = actor === vehicle.cannon || vehicle.autocannons?.includes(actor) ? 'cannonMuzzle' : 'hmgMuzzle';
        ctx.translations.length = 0;
        renderer.effect({...shot, type, sourceId: vehicle.id, life: .05});
        assert.deepEqual(ctx.translations[0], [renderer.snap(priorTip.x), renderer.snap(priorTip.y)], label + ' fixed muzzle flash');
        paint();
      }
    }
  }
});

test('recoiling barrels slide on their axes while wrecks stop caching firing positions', t => {
  useOffscreenCanvas(t);
  for (const [faction, kind, model] of vehicles) {
    const source = imageFor(model);
    const {game, vehicle, renderer, ctx, paint} = fixture(faction, kind, {[model]: source});
    const sprite = REFERENCE_GROUND_SPRITES[model];
    aimActors(vehicle, 1, 0);
    const stationary = paint();
    vehicle.lastCannonShotAt = game.time;
    samePoint(paint().mainBarrel.muzzle, stationary.mainBarrel.muzzle, model + ' first shot frame');
    game.state.time += .035;
    vehicle.trackDistance = 44;
    ctx.draws.length = 0;
    const firing = paint();
    assert.ok(firing.visibleCannonRecoil > 0, model);
    assert.ok(firing.roadWheelAngle < 0, model);
    samePoint(firing.mainBarrel.root, stationary.mainBarrel.root, model + ' fixed pivot');
    assert.ok(firing.mainBarrel.muzzle.x < stationary.mainBarrel.muzzle.x, model);
    almost(firing.mainBarrel.muzzle.y, stationary.mainBarrel.muzzle.y, model + ' axial recoil');
    samePoint(drawnBoreTip(ctx.draws, source, sprite.gunLayer, sprite.tip), firing.mainBarrel.muzzle, model + ' recoiled texture tip');
    vehicle.trackDistance *= -1;
    assert.ok(paint().roadWheelAngle > 0, model);
    Object.assign(vehicle, {hp: 0, destroyed: true, state: 'death', wreckVisualAge: 3});
    renderer.armorMuzzles.clear();
    const wreck = paint();
    assert.equal(wreck.damageState, 'destroyed', model);
    assert.equal(Math.abs(wreck.roadWheelAngle), 0, model);
    assert.equal(renderer.armorMuzzles.has(vehicle.id), false, model);
  }
});

test('nearby BMPT rounds and tank roof bursts stay on the bore while retaining impacts and signed spread', t => {
  useOffscreenCanvas(t);
  const affected = vehicles.filter(([, kind, model]) => kind === 'tank' || model === 'BMPT');
  for (const [faction, kind, model] of affected) {
    const source = imageFor(model);
    const {game, vehicle, renderer, paint} = fixture(faction, kind, {[model]: source});
    const roof = kind === 'tank';
    for (const actor of roof ? [vehicle.remote] : vehicle.autocannons) {
      for (const facing of [-1, 1]) for (const depth of [-1, 1]) {
        const label = `${model}, side ${facing}, depth ${depth}, gun ${actor.id}`;
        const goal = {x: vehicle.x + facing * 450, z: vehicle.z + depth * 110};
        const driver = roof ? actor : vehicle.cannon;
        const direction = slewVehicleAim(driver, goal, 1);
        const registered = referenceGroundBore(vehicle, model, roof ? 'roof' : 'cannon', direction, game.time, VEHICLE_AIM_RULES.DEPTH_SCALE);
        const victim = game.spawnUnit(1, {
          x: registered.cannon.x + direction.dx * 52,
          z: registered.cannon.z + direction.dz * 52,
        });
        // Put the victim's upper body on the existing bore. This exercises
        // both sides of its spread away from the gun's mechanical stops.
        victim.h = Math.max(0, registered.cannon.h - 78);
        victim.hp = victim.maxHp = 10000;
        const axis = slewVehicleAim(driver, victim, 1);
        const aim = actor === driver ? axis : slewVehicleAim(actor, victim, 1, axis);
        Object.assign(renderer.camera, {x: vehicle.x + facing * 420, z: vehicle.z - depth * 250, zoom: 1.4});
        renderer.resize();
        const art = paint(), barrel = roof ? art.roofBarrel : art.mainBarrel;
        const aimShot = roll => {
          game.random = () => roll;
          actor.cooldown = 0;
          assert.ok(game.fire(actor, aim), label);
          return game.bullets.at(-1);
        };
        const shot = aimShot(.5),project = projectileProjection(renderer, shot);
        assert.ok(shot.tankBore.straight && !shot.muzzleClipped && shot.targetH === shot.startH, label);
        samePoint(project(shotPoint(shot,0)), barrel.muzzle, label + ' launch');
        for (const length of [3,18,38,85,165,350]) {
          almost(signedOffset(barrel.root, barrel.muzzle, project(shotPoint(shot,length))), 0, label + ' wholly straight');
        }
        game.random = () => .5;
        game.updateBullets(.15);
        assert.ok(victim.hp < victim.maxHp && game.traces.some(trace => trace.projectile === shot), label + ' close hit');
        const stray = [.13,.87].map(roll => {
          const round = aimShot(roll), map = projectileProjection(renderer, round);
          const start = map(shotPoint(round,0)), middle = map(shotPoint(round,20)), end = map(shotPoint(round,160));
          almost(signedOffset(start,end,middle), 0, label + ' spread follows its own straight path');
          game.bullets.length = 0;
          return signedOffset(barrel.root, barrel.muzzle, end);
        });
        assert.ok(stray[0]*stray[1]<0, label + ' branches to either side of the center');
        game.units = game.units.filter(unit => unit !== victim);
      }
    }
  }
});

test('legacy worlds keep the existing unregistered weapon origins', () => {
  const {game, vehicle, paint} = fixture('US', 'tank', {}, true);
  assert.equal(vehicle.referenceGroundModel, undefined);
  const {mounts} = aimActors(vehicle, 1, 0);
  const [cannon, axis] = mounts[0];
  assert.ok(game.fire(cannon, axis));
  const shot = game.bullets.at(-1);
  assert.equal(shot.tankBore.referenceVehicle, undefined);
  assert.equal(paint().originalAsset, undefined);
});
