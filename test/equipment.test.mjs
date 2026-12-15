import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DRILL_BITS, SCANNERS, VEHICLES, advanceDrillBit, cargoCount, createVehicle, defaultDrillBit,
  drillBitRemaining, installDrillBit, scanWorld, stepVehicle,
} from '../js/equipment.js';
import { createPlayer, stepPlayer } from '../js/player.js';
import { AIR, MAT, MATERIALS, TILE } from '../js/world.js';

function terrain(base) {
  const edits = new Map();
  const key = (x, y) => `${x},${y}`;
  const get = (x, y) => edits.get(key(x, y)) ?? base(x, y);
  return {
    get,
    set(x, y, id) { edits.set(key(x, y), id); return true; },
    isSolid(x, y) { return MATERIALS[get(x, y)].solid; },
    surfaceY() { return 0; },
  };
}

const frame = 1 / 60;

test('a miner and a mining rig can drive over mirrored ramps without jumps', () => {
  const world = terrain((x, y) => {
    if (y >= 0 || (y === -1 && x >= 2 && x <= 6)) return MAT.STONE_BLOCK;
    if (y === -1 && x === 1) return MAT.RAMP_RIGHT;
    if (y === -1 && x === 7) return MAT.RAMP_LEFT;
    return AIR;
  });
  const run = (body, move) => {
    let highest = 0;
    for (let i = 0; i < 220; i++) {
      const before = body.y;
      move(world, body);
      highest = Math.min(highest, body.y + body.height);
      assert.ok(Math.abs(body.y - before) < 3, 'ramp movement stays smooth');
      assertVehicleClear(body, world);
    }
    assert.ok(body.x > 8 * TILE);
    assert.equal(highest, -TILE);
    assert.equal(body.y + body.height, 0);
  };
  run(createPlayer({ x: -8, y: -34 }), (surface, body) => stepPlayer(surface, body, { x: 1, y: 0 }, frame));
  run(createVehicle('mini', -27, -VEHICLES.mini.height), (surface, body) => stepVehicle(body, { x: 1 }, frame, surface));
});

function assertVehicleClear(vehicle, world) {
  const left = Math.floor((vehicle.x + 0.05) / TILE);
  const right = Math.floor((vehicle.x + vehicle.width - 0.05) / TILE);
  const top = Math.floor((vehicle.y + 0.05) / TILE);
  const bottom = Math.floor((vehicle.y + vehicle.height - 0.05) / TILE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) assert.equal(world.isSolid(tx, ty), false);
  }
}

test('the published rig catalogue preserves legacy chassis dimensions and adds specialist rigs', () => {
  assert.deepEqual(Object.values(VEHICLES).map(({ id, name, cost, width, height, batteryTier }) =>
    [id, name, cost, width, height, batteryTier]), [
    ['mini', 'Mini Monster', 150_000, 42, 23, 1],
    ['muncher', 'Twin-Head Miner', 450_000, 52, 32, 1],
    ['heavy', 'Heavy Miner', 1_200_000, 62, 42, 2],
    ['industrial', 'Rockjaw', 3_500_000, 72, 52, 2],
    ['tunnel_borer', 'Tunnel Borer', 6_800_000, 94, 49, 2],
    ['deep', 'Industrial Excavator', 12_000_000, 84, 61, 2],
    ['leviathan', 'Leviathan', 50_000_000, 98, 69, 3],
    ['laser_miner', 'Laser Miner', 125_000_000, 90, 55, 3],
    ['earthbreaker', 'Worldeater', 250_000_000, 110, 77, 3],
  ]);
});

test('crawler progressively clears a seam while maintaining continuous collision-safe travel', () => {
  const world = terrain((x, y) => y >= 0 || (y >= -2 && x >= 2) ? MAT.SOFT_STONE : AIR);
  const vehicle = createVehicle('mini', 0, -VEHICLES.mini.height);
  const events = [];
  stepVehicle(vehicle, { x: 1, mine: true }, frame, world, {
    onWork(tx, ty, id, progress) { events.push({ tx, ty, progress }); },
  });
  assert.equal(world.get(2, -1), MAT.SOFT_STONE);
  assert.ok(events[0].progress > 0 && events[0].progress < 1);
  assert.equal(cargoCount(vehicle), 0);

  for (let i = 0; i < 180; i++) {
    const before = vehicle.x;
    stepVehicle(vehicle, { x: 1, mine: true }, frame, world);
    assert.ok(vehicle.x >= before && vehicle.x - before <= VEHICLES.mini.speed * frame + 0.05);
    assertVehicleClear(vehicle, world);
  }

  assert.ok(vehicle.x > TILE * 3);
  assert.ok(cargoCount(vehicle) > 3);
  assert.equal(vehicle.drillDirection, 'right');
  assert.equal(world.get(2, -1), AIR);
  assert.equal(world.get(2, -2), AIR);
});

test('downward boring cuts the full chassis width and controls descent', () => {
  const world = terrain((x, y) => y >= 0 ? MAT.DIRT : AIR);
  const vehicle = createVehicle('mini', 1, -VEHICLES.mini.height);

  let movingFrames = 0;
  for (let i = 0; i < 130; i++) {
    const before = vehicle.y;
    stepVehicle(vehicle, { y: 1, mine: true }, frame, world);
    if (vehicle.y > before + 0.02) movingFrames++;
    assert.ok(vehicle.y - before < 1.25);
    assertVehicleClear(vehicle, world);
  }

  assert.ok(movingFrames > 100);
  assert.ok(vehicle.y > TILE * 2);
  assert.equal(vehicle.drillDirection, 'down');
  assert.equal(world.get(0, 0), AIR);
  assert.equal(world.get(1, 0), AIR);
  assert.equal(world.get(2, 0), MAT.DIRT);
});

test('crawler respects hard ground, protected infrastructure, and a full hopper', () => {
  function drillAt(tile, setup, canCut) {
    const world = terrain((x, y) => y >= 0 ? tile : AIR);
    const vehicle = createVehicle('mini', 1, -VEHICLES.mini.height);
    setup?.(vehicle);
    const reasons = [];
    for (let i = 0; i < 70; i++) {
      stepVehicle(vehicle, { y: 1, mine: true }, frame, world, { canCut, onBlocked: reason => reasons.push(reason) });
    }
    assert.equal(world.get(0, 0), tile);
    assert.equal(vehicle.y + vehicle.height, 0);
    return reasons;
  }

  assert.deepEqual(drillAt(MAT.GRANITE), ['hardness']);
  assert.deepEqual(drillAt(MAT.DIRT, vehicle => { vehicle.cargo.dirt = VEHICLES.mini.cargo; }), ['cargo']);
  assert.deepEqual(drillAt(MAT.DIRT, null, () => false), ['protected']);
});

test('an articulated cutter works nearest front and floor cells during diagonal travel', () => {
  const world = terrain((x, y) => y >= 0 || (y >= -2 && x >= 3) ? MAT.SOFT_STONE : AIR);
  const model = VEHICLES.heavy;
  const vehicle = createVehicle(model.id, 0, -model.height);
  const diagonal = { x: 1, y: 1, mine: true };
  stepVehicle(vehicle, diagonal, frame, world);
  assert.equal(vehicle.drillDiagonal, true);
  assert.ok(vehicle.work.some(cell => cell.tx === 3 && cell.ty < 0 && cell.progress > 0));
  assert.ok(vehicle.work.some(cell => cell.ty === 0 && cell.tx < 3 && cell.progress > 0));
  assert.equal(world.get(3, -1), MAT.SOFT_STONE);

  for (let i = 0; i < 180; i++) {
    const { x, y } = vehicle;
    stepVehicle(vehicle, diagonal, frame, world);
    assert.ok(vehicle.x >= x && vehicle.y >= y);
    assert.ok(Math.hypot(vehicle.x - x, vehicle.y - y) <= model.speed * frame + 0.05);
    assertVehicleClear(vehicle, world);
  }
  assert.ok(vehicle.x > TILE * 3 && vehicle.y > TILE * 2);
  assert.equal(world.get(3, -1), AIR);
  assert.equal(world.get(1, 0), AIR);
  assert.ok(cargoCount(vehicle) > 8);
  stepVehicle(vehicle, { x: 1, y: 0, mine: true }, frame, world);
  assert.equal(vehicle.drillDiagonal, false);
});

test('battery draw distinguishes driving, cutting, combined descent, and idle', () => {
  const world = terrain((x, y) => y >= 0 ? MAT.DIRT : AIR);
  const model = VEHICLES.mini;
  const vehicle = createVehicle(model.id, 1, -model.height);
  let used = 0;
  const hooks = { useEnergy(amount) { used += amount; return true; } };
  for (const [input, rate] of [
    [{}, 0], [{ x: 1 }, model.driveEnergy], [{ mine: true }, model.cutEnergy],
    [{ x: 1, mine: true }, model.driveEnergy + model.cutEnergy],
    [{ y: 1, mine: true }, model.driveEnergy + model.cutEnergy], [{}, 0],
  ]) {
    const before = used;
    stepVehicle(vehicle, input, frame, world, hooks);
    assert.ok(Math.abs((used - before) - rate * frame) < 1e-10);
  }
});

test('battery depletion stops controls but allows gravity and ground collision', () => {
  const world = terrain((x, y) => y >= 0 ? MAT.DIRT : AIR);
  const model = VEHICLES.mini;
  const vehicle = createVehicle(model.id, 1, -model.height - TILE * 2);
  vehicle.vx = 30;
  const reasons = [];
  const hooks = { useEnergy: () => false, onBlocked: reason => reasons.push(reason) };
  for (let i = 0; i < 70; i++) {
    stepVehicle(vehicle, { x: 1, y: 1, mine: true }, frame, world, hooks);
    assertVehicleClear(vehicle, world);
  }
  assert.equal(vehicle.x, 1);
  assert.equal(vehicle.y + vehicle.height, 0);
  assert.equal(vehicle.active, false);
  assert.equal(vehicle.grounded, true);
  assert.deepEqual(reasons, ['energy']);
  assert.equal(world.get(0, 0), MAT.DIRT);
  assert.equal(cargoCount(vehicle), 0);
});

test('bit grades preserve rig capability and denser rock wears the same cutter faster', () => {
  assert.deepEqual(Object.values(DRILL_BITS).map(bit => bit.hardness), [3, 5, 7, 8, 9]);
  for (const model of Object.values(VEHICLES)) assert.ok(DRILL_BITS[defaultDrillBit(model.hardness)].hardness >= model.hardness);
  const soft = createVehicle('earthbreaker', 0, 0);
  const hard = createVehicle('earthbreaker', 0, 0);
  assert.equal(advanceDrillBit(soft, 2, 0.5), 0.5);
  assert.equal(advanceDrillBit(hard, 8, 0.5), 0.5);
  assert.ok(hard.bitWear > soft.bitWear);
  assert.equal(advanceDrillBit(hard, Infinity, 1), 0);
});

test('driving does not wear bits and a broken bit disables cutting until an actual replacement is used', () => {
  const world = terrain((x, y) => y >= 0 ? MAT.DIRT : AIR);
  const model = VEHICLES.mini;
  const vehicle = createVehicle(model.id, 0, -model.height);
  for (let i = 0; i < 10; i++) stepVehicle(vehicle, { x: 1 }, frame, world);
  assert.equal(vehicle.bitWear, 0);
  vehicle.bitWear = DRILL_BITS[vehicle.bit].durability - 0.0001;
  const reasons = [];
  for (let i = 0; i < 20; i++) stepVehicle(vehicle, { y: 1, mine: true }, frame, world,
    { onBlocked: reason => reasons.push(reason) });
  assert.equal(drillBitRemaining(vehicle), 0);
  assert.equal(cargoCount(vehicle), 0);
  assert.deepEqual(reasons, ['bit']);
  const x = vehicle.x;
  for (let i = 0; i < 10; i++) stepVehicle(vehicle, { x: 1, mine: true }, frame, world);
  assert.ok(vehicle.x > x);
  assert.equal(vehicle.active, false);

  const inventory = { bit_reinforced: 1 };
  assert.equal(installDrillBit(vehicle, 'bit_standard', inventory).ok, false);
  assert.equal(drillBitRemaining(vehicle), 0);
  assert.equal(installDrillBit(vehicle, 'bit_reinforced', inventory).ok, true);
  assert.equal(inventory.bit_reinforced, 0);
  assert.equal(drillBitRemaining(vehicle), DRILL_BITS.bit_reinforced.durability);
  for (let i = 0; i < 40; i++) stepVehicle(vehicle, { y: 1, mine: true }, frame, world);
  assert.ok(cargoCount(vehicle) > 0);
  assert.ok(vehicle.bitWear > 0);
});

test('Worldeater needs an experimental bit to excavate grade-nine minerals', () => {
  const world = terrain((x, y) => y >= 0 ? MAT.CHRONIUM : AIR);
  const vehicle = createVehicle('earthbreaker', 0, -VEHICLES.earthbreaker.height);
  assert.equal(vehicle.bit, 'bit_experimental');
  const inventory = { bit_diamond: 1, bit_experimental: 1 };
  const input = { y: 1, mine: true };
  const reasons = [];
  assert.equal(installDrillBit(vehicle, 'bit_diamond', inventory).ok, true);
  for (let i = 0; i < 60; i++) stepVehicle(vehicle, input, frame, world, { onBlocked: reason => reasons.push(reason) });
  assert.deepEqual(reasons, ['bit-hardness']);
  assert.equal(vehicle.bitWear, 0);
  assert.equal(cargoCount(vehicle), 0);
  assert.equal(installDrillBit(vehicle, 'bit_experimental', inventory).ok, true);
  for (let i = 0; i < 60; i++) stepVehicle(vehicle, input, frame, world);
  assert.ok(vehicle.cargo.chronium > 0);
  assert.ok(vehicle.bitWear > 0);
});

test('the Tunnel Borer cuts a four-tile horizontal service tunnel and leaves the floor', () => {
  const world = terrain((x, y) => y >= 0 || (x >= 4 && y >= -4) ? MAT.SOFT_STONE : AIR);
  const model = VEHICLES.tunnel_borer;
  const vehicle = createVehicle(model.id, 0, -model.height);
  const input = { x: 1, y: 1, mine: true };
  stepVehicle(vehicle, input, frame, world);
  assert.equal(vehicle.drillDirection, 'right');
  assert.equal(vehicle.drillDiagonal, false);
  assert.deepEqual(vehicle.work.map(cell => cell.ty), [-4, -3, -2, -1]);
  for (let i = 0; i < 80; i++) {
    stepVehicle(vehicle, input, frame, world);
    assertVehicleClear(vehicle, world);
    assert.ok(Math.abs(vehicle.y + vehicle.height) < 0.05);
  }
  assert.ok(vehicle.x > TILE * 2);
  assert.equal(world.get(4, -4), AIR);
  assert.equal(world.get(4, 0), MAT.SOFT_STONE);
});

test('the Laser Miner pulses at one real exposed cell and draws the high cutter load', () => {
  const world = terrain((x, y) => y >= 0 ? MAT.DIRT : x >= 5 ? MAT.CHRONIUM : AIR);
  const model = VEHICLES.laser_miner;
  const vehicle = createVehicle(model.id, 0, -model.height);
  let spent = 0;
  const hooks = { useEnergy: amount => { spent += amount; return true; } };
  const pulse = 1 / 120;
  const input = { mine: true };
  stepVehicle(vehicle, input, pulse, world, hooks);
  assert.equal(vehicle.laserOn, true);
  assert.equal(vehicle.laserTarget.tx, 5);
  assert.equal(vehicle.laserTarget.materialId, MAT.CHRONIUM);
  assert.equal(vehicle.work.length, 1);
  assert.ok(vehicle.laserTarget.progress > 0 && vehicle.laserTarget.progress < 1);
  assert.ok(Math.abs(spent - model.cutEnergy * pulse) < 1e-10);
  assert.equal(world.get(vehicle.laserTarget.tx, vehicle.laserTarget.ty), MAT.CHRONIUM);

  const wear = vehicle.bitWear;
  const previous = { ...vehicle.laserTarget };
  vehicle.laserPhase = 0.75;
  stepVehicle(vehicle, input, pulse, world, hooks);
  assert.equal(vehicle.laserOn, false);
  assert.deepEqual(vehicle.laserTarget, previous);
  assert.equal(vehicle.bitWear, wear);
  assert.ok(Math.abs(spent - model.cutEnergy * pulse * 2) < 1e-10);

  for (let i = 0; i < 180; i++) {
    stepVehicle(vehicle, { x: 1, mine: true }, frame, world, hooks);
    assert.ok(vehicle.work.length <= 1);
    assertVehicleClear(vehicle, world);
  }
  assert.ok(vehicle.cargo.chronium > 2);
  assert.ok(vehicle.x > TILE);
  stepVehicle(vehicle, input, frame, world, { useEnergy: () => false });
  assert.equal(vehicle.laserOn, false);
  assert.equal(vehicle.laserTarget, null);
});

test('scanner reports approximate signatures based on capability', () => {
  const world = terrain((x, y) => {
    if (x === 3 && y === 8) return MAT.COPPER;
    if (x === 5 && y === 8) return MAT.CRYSTAL;
    if (x === 6 && y === 8) return AIR;
    return MAT.GRANITE;
  });
  const basic = scanWorld(world, 0, 4 * TILE, 'detector');
  assert.equal(basic.length, 1);
  assert.equal(basic[0].kind, 'metal');
  assert.notEqual(basic[0].tx, 3);
  const advanced = scanWorld(world, 0, 4 * TILE, 'advanced');
  assert.deepEqual(new Set(advanced.map(marker => marker.kind)), new Set(['metal', 'crystal', 'void']));
});

test('copper and iron instruments reject other ore signatures and keep coarse signals in range', () => {
  const world = terrain((x, y) => {
    if (y !== 30) return MAT.GRANITE;
    if (x === 6 || x === 7 || x === 21) return MAT.COPPER;
    if (x === 22 || x === 24) return MAT.IRON;
    if (x === 9) return MAT.TIN;
    return MAT.GRANITE;
  });
  const copper = scanWorld(world, 0, 30 * TILE, 'copper_echo');
  const iron = scanWorld(world, 0, 30 * TILE, 'iron_trace');
  assert.deepEqual(copper.map(mark => [mark.tx, mark.ty, mark.distance]), [[7.5, 31.5, 6]]);
  assert.deepEqual(iron.map(mark => [mark.tx, mark.ty, mark.distance]), [[22, 30, 22]]);
  assert.notEqual(copper[0].color, iron[0].color);
  assert.equal(SCANNERS.detector.research, 0);
});

test('field calibration tightens specialist signals without widening the pulse or increasing the marker cap', () => {
  const world = terrain((x, y) => y === 30 && x === 7 ? MAT.COPPER : MAT.GRANITE);
  const scan = (id, calibrated) => scanWorld(world, 0, 30 * TILE, id, { calibrated });
  const [unadjusted] = scan('copper_echo', false);
  const [adjusted] = scan('copper_echo', true);
  assert.deepEqual([unadjusted.tx, unadjusted.ty], [7.5, 31.5]);
  assert.deepEqual([adjusted.tx, adjusted.ty], [7, 31]);
  assert.ok(adjusted.certainty > unadjusted.certainty);
  assert.equal(adjusted.distance, unadjusted.distance);
  assert.deepEqual(scan('detector', true), scan('detector', false));

  for (const [id, ore] of [['copper_echo', MAT.COPPER], ['iron_trace', MAT.IRON]]) {
    const coverage = terrain(() => ore);
    const markers = scanWorld(coverage, 0, 30 * TILE, id, { calibrated: true });
    assert.equal(markers.length, SCANNERS[id].maxMarkers);
    assert.ok(markers.every(mark => mark.distance <= SCANNERS[id].radius));
    const beyondRange = terrain((x, y) => x === SCANNERS[id].radius + 1 && y === 30 ? ore : MAT.GRANITE);
    assert.deepEqual(scanWorld(beyondRange, 0, 30 * TILE, id, { calibrated: true }), []);
  }
});
