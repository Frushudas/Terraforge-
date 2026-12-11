import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cargoCount, createVehicle, scanWorld, stepVehicle, VEHICLES } from '../js/equipment.js';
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

function assertVehicleClear(vehicle, world) {
  const left = Math.floor((vehicle.x + 0.05) / TILE);
  const right = Math.floor((vehicle.x + vehicle.width - 0.05) / TILE);
  const top = Math.floor((vehicle.y + 0.05) / TILE);
  const bottom = Math.floor((vehicle.y + vehicle.height - 0.05) / TILE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) assert.equal(world.isSolid(tx, ty), false);
  }
}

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
