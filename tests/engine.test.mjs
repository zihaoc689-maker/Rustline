import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../engine.js';
import { FACTIONS, MAPS, WEAPONS, WORLD } from '../catalog.js';

import {PLAYABLE_MODES as MODES} from '../game-modes.js';

const id = (catalog, name) => Object.keys(catalog).find(key => key.toLowerCase() === name.toLowerCase()) ?? name;
const faction = name => id(FACTIONS, name);
const weapon = name => id(WEAPONS, name);
const mode = name => id(MODES, name);
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const mapId = index => MAPS[index].id ?? index;

function makeGame(options = {}) {
  return new Game({ map: mapId(0), mode: mode('battle'), leftFaction: faction('Normal'), rightFaction: faction('Normal'), playerTeam: 0, weapon: weapon('AK'), seed: 12345, ...options }, {legacyFactions:true});
}

function encounter({ playerFaction = 'Normal', enemyFaction = 'Normal', enemyKind, distance = 300, depth = 0, playerWeapon = 'AK', enemyWeapon = 'AK' } = {}) {
  const game = makeGame({ leftFaction: faction(playerFaction), weapon: weapon(playerWeapon) });
  const player = game.player;
  assert.ok(player, 'configured player exists');
  game.covers = [];
  game.grenades = [];
  game.vehicles = [];
  player.x = 500; player.z = game.depth / 2; player.h = 0;
  player.aimX = player.x + 300; player.aimZ = player.z;
  player.velocity = { x: 0, z: 0, h: 0 };
  player.cooldown = 0;
  const enemy = game.spawnUnit(1, { x: player.x + distance, z: player.z + depth, faction: faction(enemyFaction), weapon: weapon(enemyWeapon), ...(enemyKind ? { kind: enemyKind } : {}) });
  enemy.cooldown = Infinity;
  game.units = [player, enemy];
  return { game, player, enemy };
}

function tick(game, count, input = {}, dt = 1 / 60) {
  for (let i = 0; i < count; i++) game.tick(dt, input);
}

function keepAlive(unit) {
  unit.hp = unit.maxHp = 100000;
  unit.grenades = 0;
}

function resetVictim(unit) {
  unit.hp = unit.maxHp;
  unit.h = 0;
  unit.state = 'idle';
  unit.downTime = 0;
  unit.velocity = { x: 0, z: 0, h: 0 };
}

function finiteUnit(unit) {
  return Number.isFinite(unit.x) && Number.isFinite(unit.z) && Number.isFinite(unit.h) && Number.isFinite(unit.hp) && Number.isFinite(unit.maxHp) && (unit.team === 0 || unit.team === 1);
}

test('eight maps and the two playable modes create a finite playable ground plane', () => {
  assert.equal(MAPS.length, 8);
  const modes = ['battle', 'monster'];
  for (let m = 0; m < MAPS.length; m++) {
    for (const selectedMode of modes) {
      const game = makeGame({ map: mapId(m), mode: mode(selectedMode) });
      game.tick(1 / 60, { keys: new Set() });
      assert.ok(game.units.length >= 2, `map ${m + 1} ${selectedMode} has combatants`);
      assert.ok(game.units.every(finiteUnit), `map ${m + 1} ${selectedMode} finite combatants`);
      assert.ok(game.units.length <= 2 || game.units.some(unit => unit.z !== game.units[0].z), `map ${m + 1} ${selectedMode} uses multiple depths`);
    }
  }
});

test('W and S move on the ground depth axis without horizontal drift', () => {
  const { game, player, enemy } = encounter({ distance: 1200 });
  keepAlive(player); keepAlive(enemy);
  const x = player.x; const initialZ = player.z;
  tick(game, 15, { keys: new Set(['KeyW']) });
  assert.ok(player.z < initialZ, 'W moves toward rear of battlefield');
  near(player.x, x);
  const z = player.z;
  tick(game, 15, { keys: new Set(['KeyS']) });
  assert.ok(player.z > z, 'S moves toward front of battlefield');
  near(player.x, x);
});

test('diagonal keyboard movement has the same speed as one-axis movement', () => {
  const a = encounter({ distance: 1200 });
  const b = encounter({ distance: 1200 });
  keepAlive(a.player); keepAlive(a.enemy); keepAlive(b.player); keepAlive(b.enemy);
  const ax = a.player.x; const az = a.player.z;
  const bx = b.player.x; const bz = b.player.z;
  tick(a.game, 12, { keys: new Set(['KeyD']), run: true });
  tick(b.game, 12, { keys: new Set(['KeyD', 'KeyW']), run: true });
  const straight = Math.hypot(a.player.x - ax, a.player.z - az);
  const diagonal = Math.hypot(b.player.x - bx, b.player.z - bz);
  assert.ok(straight > 0 && b.player.z < bz);
  near(diagonal, straight, 0.01);
});

test('cover blocks movement and can be bypassed through the expanded depth axis', () => {
  const { game, player, enemy } = encounter({ distance: 1200 });
  keepAlive(player); keepAlive(enemy);
  // Static authored walls isolate collision/pathfinding from cover occupancy.
  const cover = { id: 'test-wall', x: player.x + 100, z: player.z, w: 70, d: 100, h: 75, type: 'wall' };
  game.covers = [cover];
  tick(game, 120, { keys: new Set(['KeyD']) });
  assert.ok(player.x <= cover.x - cover.w / 2 - player.radius + 0.01, 'solid cover stops the actor');
  tick(game, 90, { keys: new Set(['KeyW']) });
  tick(game, 180, { keys: new Set(['KeyD']) });
  assert.ok(player.x > cover.x + cover.w / 2 + player.radius, 'actor reaches the other side by moving around cover');
});

test('melee AI navigates around cover and closes the real ground-plane distance', () => {
  const { game, player, enemy } = encounter({ enemyFaction: 'Bandit', distance: 300 });
  keepAlive(player); keepAlive(enemy);
  game.covers = [{ id: 'test-ai-wall', x: player.x + 150, z: player.z, w: 80, d: 150, h: 75, type: 'wall' }];
  const before = Math.hypot(enemy.x - player.x, enemy.z - player.z);
  tick(game, 8 * 60, { keys: new Set() });
  const after = Math.hypot(enemy.x - player.x, enemy.z - player.z);
  assert.ok(after < 120 && after < before / 2, `AI distance ${before} -> ${after}`);
});

test('movement reaches and respects all four ground-plane boundaries', () => {
  const { game, player, enemy } = encounter({ distance: 1200 });
  keepAlive(player); keepAlive(enemy);
  const limits = [
    ['KeyW', 'z', player.radius, player.radius + 1],
    ['KeyS', 'z', game.depth - player.radius, game.depth - player.radius - 1],
    ['KeyA', 'x', player.radius, player.radius + 1],
    ['KeyD', 'x', game.width - player.radius, game.width - player.radius - 1],
  ];
  for (const [key, axis, expected, start] of limits) {
    player.x = 500; player.z = game.depth / 2; player[axis] = start;
    enemy.x = 2000; enemy.z = 650;
    tick(game, 3, { keys: new Set([key]), run: true });
    assert.ok(finiteUnit(player));
    assert.ok(player.x >= player.radius && player.x <= game.width - player.radius, `${key}: X remains in the battlefield`);
    assert.ok(player.z >= player.radius && player.z <= game.depth - player.radius, `${key}: depth remains in the battlefield`);
    near(player[axis], expected);
  }
});

test('pause freezes movement, combat, grenade motion and elapsed game time', () => {
  const { game, player, enemy } = encounter({ distance: 500 });
  game.throwGrenade(enemy, { x: player.x, z: player.z });
  const before = JSON.stringify({ units: game.units, grenades: game.grenades, time: game.state.time });
  game.state.paused = true;
  tick(game, 20, { keys: new Set(['KeyD', 'KeyW']), fire: true, grenade: true, aim: { x: enemy.x, z: enemy.z } });
  assert.equal(JSON.stringify({ units: game.units, grenades: game.grenades, time: game.state.time }), before);
});

test('melee cannot reach a victim in a distant depth row', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Bandit', distance: 25, depth: 280 });
  const hp = enemy.hp;
  game.melee(player);
  tick(game, 45, { keys: new Set() });
  assert.equal(enemy.hp, hp);
});

test('nearby diagonal melee deals actual damage', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Bandit', distance: 35, depth: 12 });
  const hp = enemy.hp;
  game.melee(player);
  tick(game, 45, { keys: new Set() });
  assert.ok(enemy.hp < hp, 'a close melee swing hits');
});

test('Bandit receives exactly thirty percent less human and monster melee damage', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Bandit', distance: 40 });
  assert.equal(player.maxHp, 600);
  game.hit(player, 100, { attacker: enemy, kind: 'melee' });
  near(player.hp, 530);
  resetVictim(player);
  game.hit(player, 31, { attacker: enemy, kind: 'melee' });
  near(player.hp, 578.3);
  const monster = game.spawnUnit(1, { x: player.x + 40, z: player.z, kind: 'monster' });
  resetVictim(player);
  game.hit(player, 100, { attacker: monster, kind: 'melee' });
  near(player.hp, 530);
});

test('Bandit melee resistance does not reduce bullets or grenade blasts', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Bandit', distance: 40 });
  for (const kind of ['bullet', 'blast']) {
    resetVictim(player);
    game.hit(player, 100, { attacker: enemy, kind });
    near(player.hp, 500);
  }
});

test('bullets and melee protect allies while grenades retain friendly damage', () => {
  const { game, player } = encounter({ distance: 900 });
  const ally = game.spawnUnit(0, { x: player.x + 40, z: player.z, faction: faction('Normal'), weapon: weapon('AK') });
  const hp = ally.hp;
  game.hit(ally, 10, { attacker: player, kind: 'bullet' });
  game.hit(ally, 10, { attacker: player, kind: 'melee' });
  assert.equal(ally.hp, hp);
  game.hit(ally, 10, { attacker: player, kind: 'blast' });
  near(ally.hp, hp - 10);
});

test('Bandit near-melee knockback chance is twenty percent rather than ten', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Bandit', distance: 40 });
  let launched = 0;
  const samples = 5000;
  for (let i = 0; i < samples; i++) {
    resetVictim(player);
    game.hit(player, 1, { attacker: enemy, kind: 'melee', knockback: true });
    if (player.velocity.h > 0 || player.h > 0 || player.state === 'airborne') launched++;
  }
  const rate = launched / samples;
  assert.ok(rate > 0.16 && rate < 0.24, `observed knockback rate ${rate}`);
});

test('ranged attacks can aim and hit across depth rows', () => {
  const { game, player, enemy } = encounter({ playerWeapon: 'M240', distance: 300, depth: 150 });
  keepAlive(player); keepAlive(enemy);
  const hp = enemy.hp;
  tick(game, 180, { keys: new Set(), fire: true, aim: { x: enemy.x, z: enemy.z } });
  assert.ok(enemy.hp < hp, 'slanted ranged fire deals damage');
  assert.ok(game.bullets.some(bullet => Math.abs(bullet.dz) > .1)||game.traces.some(trace => Math.abs(trace.z1 - trace.z0) > 1), 'moving projectiles have a real depth component');
});

test('cover intercepts a diagonal bullet ray before a unit behind it', () => {
  const { game, player, enemy } = encounter({ playerWeapon: 'M240', distance: 300, depth: 150 });
  const cover = { id: 'test-ray-wall', x: player.x + 150, z: player.z + 75, w: 90, d: 90, h: 75, type: 'wall' };
  game.covers = [cover];
  const hp = enemy.hp;
  assert.equal(game.fire(player, { x: enemy.x, z: enemy.z }), true);
  assert.equal(enemy.hp, hp);
  assert.equal(game.traces.length,0,'no instant full-length ray is rendered');
  game.updateBullets(.3);
  const trace = game.traces.at(-1);
  assert.ok(Math.abs(trace.x1 - cover.x) <= cover.w / 2 + 0.01);
  assert.ok(Math.abs(trace.z1 - cover.z) <= cover.d / 2 + 0.01);
});

test('Stalker starts with three grenades and a thrown grenade travels in depth', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Stalker', distance: 600 });
  assert.equal(player.grenades, 3);
  game.throwGrenade(player, { x: player.x + 220, z: player.z + 170 });
  assert.equal(player.grenades, 2);
  assert.equal(game.grenades.length, 1);
  const z = game.grenades[0].z;
  keepAlive(player); keepAlive(enemy);
  tick(game, 12, { keys: new Set() });
  assert.ok(game.grenades[0].z > z, 'grenade has positive ground-depth velocity');
});

test('an actual grenade blast uses depth distance and still damages nearby allies', () => {
  const { game, player, enemy } = encounter({ distance: 1200 });
  const ally = game.spawnUnit(0, { x: player.x, z: player.z + 280, faction: faction('Normal'), weapon: weapon('AK') });
  const hp = ally.hp;
  const explode = z => {
    game.grenades.push({ id: 9999, x: player.x, z, h: 5, vx: 0, vz: 0, vh: 0, team: player.team, creator: player.id, ttl: 0.001, bounces: 0 });
    game.updateGrenades(1 / 60);
  };
  explode(player.z);
  assert.equal(ally.hp, hp, 'same X outside the depth radius is safe');
  ally.z = player.z + 100;
  explode(player.z);
  assert.ok(ally.hp < hp, 'nearby friendly infantry takes blast damage');
  assert.ok(enemy.hp > 0);
});

test('infantry firearms double magazine capacity with the Fascist passive applied afterward', () => {
  for (const [chosen, expected] of Object.entries(WEAPONS).filter(([,w])=>!w.melee).map(([key,w])=>[key,key==='PK'?120:w.mag*2])) {
    const normal = encounter({ playerWeapon: chosen });
    const fascist = encounter({ playerFaction: 'Fascist', playerWeapon: chosen });
    assert.equal(normal.player.magSize,expected,chosen);
    assert.equal(normal.player.ammo,expected,chosen);
    assert.equal(fascist.player.magSize,expected*2,chosen);
    assert.equal(fascist.player.ammo,expected*2,chosen);
  }
  const {game,player}=encounter({playerWeapon:'AK'}),tank=game.spawnUnit(0,{kind:'tank'});
  assert.equal(tank.magSize,99999);
  assert.equal(tank.cannon.magSize,99999);
  assert.equal(tank.coax.magSize,99999);
  assert.equal(tank.remote.magSize,99999);
  game.equip(player,'DoubleBarrel');assert.equal(player.magSize,4);
});

test('Fascist reload and fire cadence retain their faction multipliers', () => {
  const normal = encounter({ distance: 1200 });
  const fascist = encounter({ distance: 1200, playerFaction: 'Fascist' });
  normal.player.ammo = fascist.player.ammo = 0;
  assert.equal(normal.game.requestReload(normal.player), true);
  assert.equal(fascist.game.requestReload(fascist.player), true);
  near(fascist.player.reloadTime * 1.5, normal.player.reloadTime);
  for (const f of [normal, fascist]) {
    f.player.reloadTime = 0; f.player.ammo = f.player.magSize;
    assert.equal(f.game.fire(f.player, f.enemy), true);
  }
  near(fascist.player.cooldown * 1.1, normal.player.cooldown);
});

test('Hanza and Fascist spawn through their configured weapon preference distributions', () => {
  const game = makeGame();
  const total = 1500;
  let varlets = 0; let usas = 0; let m240 = 0;
  for (let i = 0; i < total; i++) {
    const h = game.spawnUnit(1, { faction: faction('Hanza') });
    const f = game.spawnUnit(1, { faction: faction('Fascist') });
    if (h.weapon === weapon('Varlet')) varlets++;
    if (f.weapon === weapon('USAS12')) usas++;
    if (f.weapon === weapon('M240')) m240++;
  }
  assert.ok(varlets / total > 0.34 && varlets / total < 0.46, `Hanza Varlet ${varlets}/${total}`);
  assert.ok(usas / total > 0.19 && usas / total < 0.31, `Fascist USAS12 ${usas}/${total}`);
  assert.ok(m240 / total > 0.19 && m240 / total < 0.31, `Fascist M240 ${m240}/${total}`);
});

test('Bandit always keeps its blade and cannot acquire ranged equipment', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Bandit', playerWeapon: 'M240', distance: 1200 });
  assert.equal(player.weapon, weapon('Blade'));
  assert.equal(player.magSize, 0); assert.equal(player.grenades, 0);
  game.equip(player, weapon('AK'));
  assert.equal(player.weapon, weapon('Blade'));
  player.grenades = 1;
  assert.equal(game.throwGrenade(player, enemy), false);
  const pk = { id: 'test-pk', type: 'pk', team: 0, x: player.x + 30, z: player.z, w: 40, d: 40, owner: null, ammo: 30 };
  game.covers = [pk];
  assert.equal(game.interact(player), false);
  assert.equal(player.mounted, null);
});

test('held gun shield prevents nonlethal knockback from the front and rear', () => {
  const { game, player, enemy } = encounter({ playerWeapon: 'RiotSMG', distance: 40 });
  for (const side of [-1, 1]) {
    enemy.x = player.x + side * 40;
    for (const kind of ['bullet', 'melee', 'blast']) {
      resetVictim(player);
      game.hit(player, 50, { attacker: enemy, kind, knockback: 1 });
      assert.ok(player.hp < player.maxHp && player.hp > 0);
      assert.equal(player.velocity.h, 0);
      assert.notEqual(player.state, 'wounded');
    }
  }
  game.hit(player, 10000, { attacker: enemy, kind: 'bullet', knockback: 1 });
  assert.ok(['wounded','death'].includes(player.state),'a fatal shield hit uses the same 50% mortality decision');
  if(player.state==='wounded')assert.ok(player.bleedTime >= 18,'the surviving half receives a rescue window');
});

test('Hanza automatically rises with forty HP after eight seconds down', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Hanza', distance: 1200 });
  keepAlive(enemy);
  player.state = 'wounded'; player.hp = 1; player.downTime = 0; player.bleedTime = 1000;
  tick(game, 7 * 60, { keys: new Set() });
  assert.equal(player.state, 'wounded');
  tick(game, 2 * 60, { keys: new Set() });
  assert.notEqual(player.state, 'wounded');
  assert.equal(player.hp, 40);
});

test('Communist retains unlimited medicine and can heal while under maximum health', () => {
  const { game, player, enemy } = encounter({ playerFaction: 'Communist', distance: 1200 });
  keepAlive(enemy);
  const supplies = player.medkits;
  player.hp = 20;
  game.beginHeal(player);
  tick(game, 5 * 60, { keys: new Set() });
  assert.ok(player.hp > 20);
  assert.equal(player.medkits, supplies);
});

test('Communist medical treatment completes before the ordinary treatment', () => {
  const normal = encounter({ distance: 1200 });
  const communist = encounter({ playerFaction: 'Communist', distance: 1200 });
  for (const f of [normal, communist]) {
    f.player.hp = 20;
    assert.equal(f.game.beginHeal(f.player), true);
    tick(f.game, 90, { keys: new Set() });
  }
  assert.equal(communist.player.hp, communist.player.maxHp);
  assert.equal(normal.player.hp, 20);
  assert.ok(normal.player.action);
});

test('a wounded Communist AI crawls back toward its own PK position', () => {
  const game = makeGame({ mode: mode('battle'), leftFaction: faction('Communist'), playerTeam: null });
  assert.equal(game.player, undefined, 'spectator configuration gives every infantry unit to AI');
  const unit = game.units.find(u => u.team === 0);
  const enemy = game.units.find(u => u.team === 1);
  unit.x = 1000; unit.z = 620; unit.state = 'wounded'; unit.hp = 10; unit.bleedTime = 1000; unit.downTime = 0;
  enemy.x = 2400; enemy.z = 620; enemy.cooldown = Infinity;
  game.units = [unit, enemy];
  const pk = game.covers.find(c => c.id === 'pk0');
  const before = Math.hypot(unit.x - pk.x, unit.z - pk.z);
  tick(game, 120, { keys: new Set() });
  assert.ok(Math.hypot(unit.x - pk.x, unit.z - pk.z) < before - 30);
});

test('wounded infantry from every modern faction crawl behind their own line, stopping at its PK mount', () => {
  for (const faction of ['US', 'Russia', 'Europe', 'Pacific']) for (const team of [0, 1]) {
    const game = new Game({ seed: 246, playerTeam: -1, leftFaction: faction, rightFaction: faction });
    game.units = [];
    game.covers = game.covers.filter(c => c.type === 'pk');
    const post = game.covers.find(c => c.id === `pk${team}`);
    const unit = game.spawnUnit(team, { x: post.mountX + 120 * post.facing, z: post.mountZ });
    unit.crouched = true;
    assert.ok(game.downUnit(unit));
    const start = unit.x;
    game.updateAI(unit, 1 / 60);
    assert.ok((start - unit.x) * post.facing > 0, `${faction}/${team} retreats`);
    assert.ok(unit.moving && !unit.running && !unit.crouched);
    assert.equal(unit.anim, 'wounded');
    assert.equal(unit.facing, -post.facing);
    game.updateAI(unit, 8);
    near(unit.x, post.mountX);
    near(unit.z, post.mountZ);
    game.updateAI(unit, 8);
    near(unit.x, post.mountX);
  }
});

test('coalition casualties crawl toward their own faction even when downed in another lane', () => {
  const lanes = ['Russia', 'Pacific', 'US'];
  const game = new Game({ mode: 'Monster', playerFaction: 'Pacific', coalitionLanes: lanes, seed: 246 });
  game.units = [];
  game.covers = [];
  for (const [index, faction] of lanes.entries()) {
    const otherBase = game.coalitionBase(lanes[(index + 1) % lanes.length]);
    const unit = game.spawnUnit(0, { faction, x: 880, z: otherBase.z });
    assert.ok(game.downUnit(unit));
    game.updateAI(unit, 1 / 60);
    const goal = unit.woundedRetreatGoal, ownBase = game.coalitionBase(faction);
    assert.ok(unit.x < 880);
    assert.ok((unit.z - otherBase.z) * (ownBase.z - otherBase.z) > 0);
    assert.equal(goal.x, ownBase.x);
    assert.equal(goal.z, ownBase.z);
  }
});

test('wounded infantry route around walls, pause during rescue, and remain manually controlled by the player', () => {
  const game = new Game({ seed: 246, leftFaction: 'US', rightFaction: 'Europe' });
  const player = game.player;
  game.units = [player];
  game.covers = game.covers.filter(c => c.type === 'pk');
  const post = game.covers.find(c => c.id === 'pk0');
  const wall = { id: 'crawl-wall', terrainSolid: true, x: post.mountX + 140, z: post.z, w: 60, d: 110 };
  game.covers.push(wall);
  const casualty = game.spawnUnit(0, { x: post.mountX + 250, z: post.z });
  const medic = game.spawnUnit(0, { x: casualty.x + 50, z: casualty.z });
  assert.ok(game.downUnit(casualty));
  assert.ok(game.beginHeal(medic, casualty));
  const start = casualty.x;
  game.updateAI(casualty, 1);
  near(casualty.x, start);
  medic.action = null;
  for (let i = 0; i < 18 * 60; i++) {
    game.state.time += 1 / 60;
    game.updateAI(casualty, 1 / 60);
    assert.ok(Math.abs(casualty.x - wall.x) >= (wall.w / 2 + casualty.radius) - 1e-6 ||
      Math.abs(casualty.z - wall.z) >= wall.d / 2 + casualty.radius - 1e-6);
  }
  assert.ok(Math.hypot(casualty.x - post.mountX, casualty.z - post.mountZ) < 10);
  Object.assign(player, { x: start, z: post.z + 250 });
  assert.ok(game.downUnit(player));
  game.updatePlayer(player, 1 / 60, {});
  near(player.x, start);
  game.updatePlayer(player, 1 / 60, { moveX: 1, crouch: true });
  assert.ok(player.x > start && !player.crouched);
  assert.equal(player.anim, 'wounded');
});

test('six to eight-person reinforcement vehicles actually deliver protected passengers and return', () => {
 for(const count of [6,7,8]){
  const { game, player, enemy } = encounter({ distance: 1200 });keepAlive(player);keepAlive(enemy);
  const car = game.dispatchVehicle(0, count);
  const passengers = [...car.cargo];
  assert.equal(passengers.length, count);
  assert.ok(passengers.every(u => u.state === 'ride' && u.invulnerable));
  tick(game, 12 * 60, { keys: new Set() });
  assert.ok(passengers.every(u => u.state !== 'ride' && !u.invulnerable && u.x >= u.radius && u.x <= game.width - u.radius));
  assert.ok(!game.vehicles.includes(car), 'vehicle completed its return journey');
 }
});

test('Monster mode cannot replace a ground wipe with a due wave or arriving passengers', () => {
  const game = makeGame({ mode: mode('monster'), playerTeam: null });
  const team = game.state.humanTeam;
  for (const unit of game.units) if (unit.team === team) { unit.hp = 0; unit.state = 'death'; }
  const car = game.dispatchVehicle(team, 4);
  car.state = 'unloading'; car.unloadTime = 0;
  const passengers = [...car.cargo];
  game.state.time = 9.99; game.state.nextMonster = 10; game.state.nextVehicle[team] = 10;
  const waves = game.state.waves;
  game.tick(1 / 60, { keys: new Set() });
  assert.equal(game.state.winner, 1 - team);
  assert.equal(game.state.waves, waves);
  assert.equal(game.vehicles.length, 1, 'no second wave of passengers dispatched');
  assert.deepEqual(car.cargo, passengers);
  assert.ok(passengers.every(unit => unit.state === 'ride' && unit.invulnerable));
});

test('unlimited Battle reserves cannot postpone a ground wipe with an arriving transport',()=>{
 const game=makeGame({mode:'Battle',playerTeam:-1});
 assert.deepEqual(game.state.reserves,[Infinity,Infinity]);
 for(const u of game.units)if(u.team===0){u.hp=0;u.state='death';}
 const car=game.dispatchVehicle(0,8);car.state='unloading';car.unloadTime=0;const passengers=[...car.cargo];
 game.state.time=7.99;game.state.nextVehicle=[8,8];game.tick(1/60,{});
 assert.equal(game.state.winner,1);assert.equal(game.vehicles.filter(v=>v.team===0).length,1,'no new replacement truck is called after a wipe');
 const fixed=game.state.time;tick(game,30);assert.equal(game.state.time,fixed,'infinite reserve does not restart a settled match');
 assert.equal(car.unloadTime,0);assert.deepEqual(car.cargo,passengers);assert.ok(passengers.every(u=>u.state==='ride'&&u.invulnerable));
});

test('settled battles freeze both reinforcement vehicles in all phases and restart restores dispatch',()=>{
 for(const winner of [0,1,'draw'])for(const phase of ['arriving','unloading','leaving']){
  const game=makeGame({mode:'Battle',playerTeam:-1}),vehicles=[0,1].map(team=>game.dispatchVehicle(team,2));
  for(const car of vehicles){
   const direction=car.team?-1:1;
   if(phase==='arriving')car.x=car.targetX-direction;
   else if(phase==='unloading')Object.assign(car,{state:'unloading',x:car.targetX,unloadTime:.001});
   else Object.assign(car,{state:'unloading',x:car.targetX,unloadTime:0});
  }
  if(phase==='leaving'){
   for(let i=0;i<2;i++)game.updateVehicles(.6);
   for(const car of vehicles){assert.equal(car.state,phase);car.x=car.team?game.width+259:-259;}
  }
  game.finish(winner);
  const before=structuredClone(vehicles),rng=game.rng,ids=game.units.map(u=>u.id);
  const nextVehicle=[...game.state.nextVehicle];
  assert.equal(game.dispatchVehicle(0),null);assert.equal(game.rng,rng);
  game.updateVehicles(1);game.updateMode(20);tick(game,120);
  assert.deepEqual(game.vehicles,before);assert.deepEqual(game.units.map(u=>u.id),ids);
  assert.deepEqual(game.state.nextVehicle,nextVehicle);
  game.restart();assert.equal(game.winner,null);assert.equal(game.vehicles.length,0);
  assert.ok(game.dispatchVehicle(0));
 }
});

test('human Monster victory locks time and future waves and continues celebration', () => {
  const game = makeGame({ mode: mode('monster'), playerTeam: null });
  for (const unit of game.units) if (unit.team === game.state.monsterTeam) { unit.hp = 0; unit.state = 'death'; }
  game.state.time = 9.99; game.state.nextMonster = 10;
  game.tick(1 / 60, { keys: new Set() });
  assert.equal(game.state.winner, game.state.humanTeam);
  const time = game.state.time; const waves = game.state.waves;
  tick(game, 90, { keys: new Set() });
  assert.equal(game.state.time, time);
  assert.equal(game.state.waves, waves);
  assert.ok(game.units.filter(u => u.hp > 0).every(u => u.anim === 'victory'));
});

test('wounded survivors count as living, while a simultaneous Monster wipe draws', () => {
  const game = makeGame({ mode: mode('monster'), playerTeam: null });
  const team = game.state.humanTeam;
  const survivor = game.units.find(u => u.team === team);
  for (const unit of game.units) if (unit.team === team && unit !== survivor) { unit.hp = 0; unit.state = 'death'; }
  survivor.state = 'wounded'; survivor.hp = 10; survivor.bleedTime = 1000; survivor.downTime = 0;
  game.tick(1 / 60, { keys: new Set() });
  assert.equal(game.state.winner, null);
  for (const unit of game.units) { unit.hp = 0; unit.state = 'death'; }
  game.tick(1 / 60, { keys: new Set() });
  assert.equal(game.state.winner, 'draw');
});

test('Monster waves grow with elapsed time and respect human and monster population caps', () => {
  const game = makeGame({ mode: mode('monster'), playerTeam: null });
  for (let i = 0; i < 30 * 60 + 1; i++) {
    for (const unit of game.units) { keepAlive(unit); unit.cooldown = Infinity; }
    game.tick(1 / 60, { keys: new Set() });
  }
  const humans = game.units.filter(u => u.hp > 0 && u.team === game.state.humanTeam);
  const monsters = game.units.filter(u => u.hp > 0 && u.team === game.state.monsterTeam);
  assert.equal(game.state.waves, 3);
  assert.equal(monsters.length, 36 + 8 + 8 + 12);
  assert.ok(humans.length>=42&&humans.length<=48,'three larger transport batches replenish the human army');
  assert.ok(game.events.filter(e=>e.type==='vehicle').every(e=>e.count>=6&&e.count<=8));
  assert.ok(game.vehicles.every(v => v.cargo.length <= 8));
});

test('mobile AI approaches and executes a lone downed opponent instead of firing into the body',()=>{
 for(const factionName of ['Normal','Bandit']){
  const game=makeGame({playerTeam:-1,leftFaction:factionName});game.covers=[];game.units=[];
  const u=game.spawnUnit(0,{x:500,z:380,faction:factionName,weapon:'AK'}),target=game.spawnUnit(1,{x:1000,z:380});
  game.downUnit(target,u);target.bleedTime=1000;u.cooldown=0;u.grenades=0;u.medkits=0;game.random=()=>.99;
  const ammo=u.ammo;for(let i=0;i<300&&target.state!=='death';i++)game.tick(1/60,{});
  assert.equal(target.state,'death',factionName);assert.equal(u.ammo,ammo,'downed targets do not consume ammunition');
  assert.ok(game.events.some(e=>e.type==='melee'&&e.unitId===u.id&&e.hit));assert.equal(game.state.kills[0],1);
 }
});

test('each map sustains 625 actual simulation ticks with finite bounded actors', () => {
  for (let index = 0; index < MAPS.length; index++) {
    const game = makeGame({ map: mapId(index), mode: mode('battle'), playerTeam: null, seed: 120 + index });
    for (const unit of game.units) keepAlive(unit);
    let sawDepthChange = false;
    const initial = new Map(game.units.map(unit => [unit.id, unit.z]));
    for (let frame = 0; frame < 625; frame++) {
      game.tick(1 / 30, { keys: new Set() });
      for (const unit of game.units) {
        assert.ok(finiteUnit(unit), `map ${index + 1} tick ${frame}`);
        if (unit.state !== 'ride') assert.ok(unit.z >= unit.radius && unit.z <= game.depth - unit.radius, `depth bounded on map ${index + 1}`);
        if (initial.has(unit.id) && Math.abs(unit.z - initial.get(unit.id)) > 2) sawDepthChange = true;
      }
    }
    assert.ok(sawDepthChange, `map ${index + 1} AI actually changes depth`);
  }
});

test('restart replaces prior battle state without retaining old casualties or time', () => {
  const { game, player } = encounter();
  game.tick(0.1, { keys: new Set() });
  const previous = player;
  game.restart({ map: mapId(1), mode: mode('battle'), playerTeam: 0 });
  assert.equal(game.state.time, 0);
  assert.ok(game.player && game.player !== previous);
  assert.ok(game.player.hp > 0);
  assert.ok(game.units.every(finiteUnit));
});

test('ongoing rescue completes after victory before the medic joins the celebration',()=>{
 const game=makeGame({mode:'Monster',playerTeam:-1});game.covers=[];
 const medic=game.units.find(u=>u.team===game.state.humanTeam),patient=game.units.find(u=>u.team===medic.team&&u!==medic);
 medic.x=500;medic.z=350;patient.x=530;patient.z=350;patient.state='wounded';patient.hp=10;patient.bleedTime=1000;
 assert.equal(game.beginHeal(medic,patient),true);
 for(const enemy of game.units)if(enemy.team!==medic.team){enemy.hp=0;enemy.state='death';}
 game.tick(1/60,{});assert.equal(game.state.winner,medic.team);assert.ok(medic.action);
 tick(game,180,{});assert.equal(patient.hp,patient.maxHp);assert.equal(medic.action,null);assert.equal(medic.anim,'victory');
});
