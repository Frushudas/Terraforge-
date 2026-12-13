import assert from 'node:assert/strict';
import test from 'node:test';
import { Infrastructure } from '../js/infrastructure.js';
import { BATTERIES, CABLES, CHARGERS, LIFTS, PowerNetwork } from '../js/power.js';
import { TILE, WORLD_DEPTH, WORLD_HALF_WIDTH, World } from '../js/world.js';

const basic = 'copper_cable';
const reinforced = 'reinforced_cable';
const highFlow = 'highflow_cable';
const world = new World('TF-0248');
const point = (x, y = 0) => ({ x, y });
const key = (x, y) => `${x},${y}`;

function installation(...machines) {
  const cells = new Map();
  for (const machine of machines) {
    for (let dy = 0; dy < (machine.h ?? 1); dy++) {
      for (let dx = 0; dx < (machine.w ?? 1); dx++) {
        cells.set(key(machine.x + dx, machine.y + dy), machine);
      }
    }
  }
  return { at: (x, y) => cells.get(key(x, y)) };
}

function connect(network, id, first, second, factory, terrain = world) {
  const result = network.connect(id, first, second, factory, terrain);
  assert.equal(result.ok, true, result.reason);
  return result.link;
}

test('power equipment tiers retain battery prices and support the deepest chamber and largest rig', () => {
  assert.deepEqual(Object.values(BATTERIES).map(({ cost }) => cost), [150, 400, 1000, 2500, 6000]);
  assert.deepEqual(Object.values(BATTERIES).map(({ tier }) => tier), [1, 2, 1, 2, 3]);
  assert.deepEqual(Object.values(CABLES).map(({ rank }) => rank), [1, 2, 3, 4, 5]);
  assert.deepEqual(Object.values(CHARGERS).map(({ rank }) => rank), [1, 2, 3, 4, 5]);
  assert.deepEqual(Object.values(LIFTS).map(({ id, w, capacity, rank }) => [id, w, capacity, rank]), [
    ['lift_personnel', 1, 0, 1], ['lift_cargo', 2, 42, 2], ['lift_industrial', 3, 66, 3],
    ['lift_high_speed', 4, 88, 4], ['lift_atlas', 6, 132, 5],
  ]);
  assert.equal(CABLES.titan_cable.maxDepth, WORLD_DEPTH);
  assert.ok(LIFTS.lift_atlas.capacity >= 120);
  assert.ok(LIFTS.lift_atlas.capacity <= LIFTS.lift_atlas.w * TILE);
});

function elevatorFixture(saved = { shafts: [] }) {
  const stops = [-2, 2, 7].map(y => ({ x: 8, y, id: 'lift_cargo', powered: true }));
  const inventory = { lift_rail: 12 };
  const player = { x: 148, y: -70, width: 15, height: 34 };
  const tiles = new Set();
  const game = {
    inventory, player, vehicles: [], rig: null, mounted: null,
    factory: { objects: stops, at: (x, y) => stops.find(station => station.x === x && station.y === y) },
    world: { isSolid: (x, y) => tiles.has(key(x, y)) },
    canReach: () => true,
    announce() {},
    parkRecoveredRig(rig) { rig.x = 2; rig.y = -rig.height; },
    resetPosition() { player.x = 100; player.y = -player.height; },
  };
  const lift = new Infrastructure(saved);
  lift.restoreLifts(game);
  return { game, stops, lift, tiles };
}

test('rail extension is atomic, bounded, and adds matching intermediate stops', () => {
  const { game, stops, lift, tiles } = elevatorFixture();
  const [origin, intermediate, end] = stops;
  assert.deepEqual(lift.liftStations(game, origin), []);
  tiles.add(key(origin.x + 1, 4));
  assert.match(lift.extendLift(game, origin, end.y).reason, /clear shaft/);
  assert.equal(game.inventory.lift_rail, 12);
  assert.equal(lift.shaft(game, origin).bottomY, origin.y);
  assert.match(lift.extendLift(game, origin, -65).reason, /world/);
  tiles.clear();
  assert.equal(lift.extendLift(game, origin, end.y).count, 9);
  assert.equal(game.inventory.lift_rail, 3);
  assert.deepEqual(lift.liftStations(game, origin), [intermediate, end]);
  assert.match(lift.extendLift(game, origin, end.y).reason, /already/);
  assert.equal(lift.liftFloor(game, origin.x * TILE, (origin.x + 1) * TILE, -27, -20), -24);
  assert.equal(lift.liftFloor(game, origin.x * TILE, (origin.x + 1) * TILE, 71, 73), null);
});

test('an empty remote call keeps player control and carries a parked rig from the occupied deck', () => {
  const { game, stops, lift } = elevatorFixture();
  const [origin, intermediate] = stops;
  const shaft = lift.shaft(game, origin);
  assert.equal(lift.extendLift(game, origin, intermediate.y).ok, true);
  const parked = { x: origin.x * TILE + 2, y: shaft.floor - 23, width: 42, height: 23, cargo: { copper: 4 } };
  game.vehicles.push(parked);
  const before = { ...game.player };
  assert.equal(lift.callLift(game, intermediate).ok, true);
  assert.deepEqual(lift.transit.riders, [0]);
  assert.equal(lift.needsPower(origin), false);
  assert.equal(lift.needsPower(intermediate), true);
  for (let i = 0; i < 80; i++) assert.equal(lift.advanceLift(game, 1 / 120), false);
  assert.deepEqual(game.player, before);
  assert.equal(lift.transit, null);
  assert.equal(shaft.floor, 3 * TILE);
  assert.equal(parked.y + parked.height, shaft.floor);
  assert.deepEqual(parked.cargo, { copper: 4 });
  assert.equal(lift.liftDeckAt(game, origin.x, 3), true);
  assert.equal(lift.liftDeckAt(game, origin.x, -1), false);
});

test('power loss and paused snapshots hold a fractional deck and resume occupied travel', () => {
  const { game, stops, lift, tiles } = elevatorFixture();
  const [origin, intermediate] = stops;
  const shaft = lift.shaft(game, origin);
  game.player.x = origin.x * TILE + 4;
  game.player.y = shaft.floor - game.player.height;
  assert.equal(lift.extendLift(game, origin, intermediate.y).ok, true);
  assert.equal(lift.startLift(game, origin, intermediate.y).ok, true);
  lift.advanceLift(game, 1 / 120);
  const partial = shaft.floor;
  assert.ok(partial > -TILE && partial < 0);
  origin.powered = false;
  assert.equal(lift.advanceLift(game, 1 / 120), true);
  assert.equal(shaft.floor, partial);
  assert.equal(lift.stopLift().ok, true);
  const restored = new Infrastructure(lift.snapshot());
  restored.restoreLifts(game);
  assert.equal(restored.advanceLift(game, 1 / 120), false);
  assert.equal(restored.needsPower(origin), false);
  assert.equal(restored.liftFloor(game, game.player.x, game.player.x + game.player.width, partial, partial + 1), partial);
  origin.powered = true;
  assert.equal(restored.resumeLift(game).ok, true);
  tiles.add(key(origin.x, -1));
  restored.advanceLift(game, 1 / 120);
  assert.equal(restored.transit.paused, true);
  assert.equal(restored.shaft(game, origin).floor, partial);
  tiles.clear();
  assert.equal(restored.resumeLift(game).ok, true);
  for (let i = 0; i < 80; i++) restored.advanceLift(game, 1 / 120);
  assert.equal(restored.transit, null);
  assert.equal(game.player.y + game.player.height, 3 * TILE);
});

test('legacy trips restore their deck position and an orphaned shaft recovers parked rigs', () => {
  const old = { transit: { x: 8, fromY: -2, toY: 7 } };
  const { game, stops, lift } = elevatorFixture(old);
  const [origin] = stops;
  const shaft = lift.shaft(game, origin);
  assert.deepEqual([shaft.topY, shaft.bottomY], [-2, 7]);
  assert.deepEqual(lift.transit.riders, []);
  assert.equal(lift.transit.passenger, true);
  assert.equal(lift.transit.align, true);
  assert.equal(shaft.floor, -TILE);
  const rig = { x: 8 * TILE + 2, y: shaft.floor - 23, width: 42, height: 23 };
  game.vehicles.push(rig);
  stops.length = 0;
  const recovery = {};
  assert.equal(lift.pruneJobs(game, recovery), true);
  assert.deepEqual(recovery, { lift_rail: 9 });
  assert.equal(rig.x, 2);
  assert.deepEqual(lift.shafts, []);
  assert.equal(lift.transit, null);
});

test('cable placement snaps to installed machine anchors and snapshots detach from the network', () => {
  const source = { x: 2, y: -3, w: 2, h: 2 };
  const target = { x: 10, y: 1, h: 2 };
  const network = new PowerNetwork();
  const factory = installation(source, target);
  const link = connect(network, basic, point(3, -2), point(10, 2), factory);
  assert.deepEqual(link, { id: basic, from: point(2, -3), to: point(10, 1) });
  assert.deepEqual(network.linksFor(source), [link]);
  assert.deepEqual(network.linksFor(target), [link]);
  assert.deepEqual(network.linksFor(point(3, -2)), []);
  const snapshot = network.snapshot();
  const restored = new PowerNetwork(JSON.parse(JSON.stringify(snapshot)));
  assert.deepEqual(restored.snapshot(), snapshot);
  snapshot[0].from.x = -100;
  assert.equal(network.snapshot()[0].from.x, source.x);
  assert.equal(restored.tryPower(source, target, 2), true);
  assert.equal(restored.disconnect({ ...link, id: reinforced }), false);
  assert.equal(restored.disconnect({ ...link, from: link.to, to: link.from }), true);
  assert.equal(restored.tryPower(source, target, 2), false);
  assert.deepEqual(restored.linksFor(source), []);
});

test('invalid types, bounds, footprints, depth, cable span and duplicate runs are rejected', () => {
  const from = point(0, 95);
  const adjacent = point(1, 95);
  const tooFar = point(CABLES[basic].maxLength + 1, 95);
  const beneath = point(2, 96);
  const factory = installation(from, adjacent, tooFar, beneath);
  const network = new PowerNetwork();
  assert.match(network.connect('__proto__', from, adjacent, factory, world).reason, /type/);
  assert.match(network.connect(basic, from, point(WORLD_HALF_WIDTH), factory, world).reason, /within/);
  assert.match(network.connect(basic, from, point(0, WORLD_DEPTH), factory, world).reason, /within/);
  assert.match(network.connect(basic, from, point(0.5), factory, world).reason, /within/);
  assert.match(network.connect(basic, from, point(7, 95), factory, world).reason, /installed/);
  assert.match(network.connect(basic, from, from, factory, world).reason, /different/);
  assert.match(network.connect(basic, from, tooFar, factory, world).reason, /span/);
  assert.match(network.connect(basic, from, beneath, factory, world).reason, /rated/);
  const link = connect(network, basic, from, adjacent, factory);
  assert.match(network.connect(reinforced, adjacent, from, factory, world).reason, /already/);
  assert.throws(() => new PowerNetwork([{ ...link, id: '__proto__' }]), /cable link/);
  assert.throws(() => new PowerNetwork([{ ...link, to: point(-WORLD_HALF_WIDTH - 1) }]), /cable link/);
  assert.throws(() => new PowerNetwork([{ ...link, to: tooFar }]), /cable run/);
  assert.throws(() => new PowerNetwork([link, { ...link, from: link.to, to: link.from }]), /cable run/);

  const sideA = point(0, 89);
  const sideB = point(8, 89);
  const uneven = { depthAt: (x, y) => y + (x === 4 ? 8 : 0) };
  assert.match(network.connect(basic, sideA, sideB, installation(sideA, sideB), uneven).reason, /rated/);
  const deepA = point(300, WORLD_DEPTH - 3);
  const deepB = point(303, WORLD_DEPTH - 3);
  connect(network, 'titan_cable', deepA, deepB, installation(deepA, deepB), { depthAt: (_, y) => y + 8 });
});

test('branches share trunk capacity bidirectionally and reset per simulation tick', () => {
  const source = point(0);
  const junction = point(5);
  const left = point(8, -3);
  const right = point(8, 3);
  const isolated = point(12, 4);
  const factory = installation(source, junction, left, right, isolated);
  const network = new PowerNetwork();
  connect(network, basic, source, junction, factory);
  connect(network, basic, junction, left, factory);
  connect(network, highFlow, junction, right, factory);

  assert.equal(network.tryPower(source, left, 4), true);
  assert.equal(network.tryPower(source, right, 3), false);
  assert.equal(network.tryPower(right, junction, 22), true);
  assert.equal(network.tryPower(source, right, 2), true);
  assert.equal(network.tryPower(left, source, 1), false);
  assert.equal(network.tryPower(source, isolated, 1), false);
  assert.equal(network.tryPower(source, source, 1), false);
  network.beginTick();
  assert.equal(network.tryPower(left, source, 6), true);
  assert.equal(network.tryPower(source, right, 1), false);
});

test('routing chooses a path whose every cable meets rank and capacity constraints', () => {
  const source = point(0);
  const near = point(3, 0);
  const far1 = point(3, 4);
  const far2 = point(6, 4);
  const target = point(8);
  const factory = installation(source, near, far1, far2, target);
  const network = new PowerNetwork();
  connect(network, basic, source, near, factory);
  connect(network, reinforced, near, target, factory);
  connect(network, reinforced, source, far1, factory);
  connect(network, reinforced, far1, far2, factory);
  connect(network, reinforced, far2, target, factory);

  assert.equal(network.tryPower(source, target, 8, 2), true);
  assert.equal(network.tryPower(source, target, 5, 2), false);
  assert.equal(network.tryPower(source, target, 4, 2), true);
  assert.equal(network.tryPower(source, target, 6), true);
  assert.equal(network.tryPower(source, target, 1), false);
  assert.equal(network.tryPower(source, target, Infinity), false);
  assert.equal(network.tryPower(source, target, 1, -1), false);
  network.beginTick();
  assert.equal(network.tryPower(source, target, 7), true);
});

test('fractional draws fill a cable without losing power to rounding', () => {
  const source = point(0);
  const target = point(3);
  const network = new PowerNetwork();
  connect(network, basic, source, target, installation(source, target));
  for (let draw = 0; draw < 60; draw++) assert.equal(network.tryPower(source, target, 0.1), true);
  assert.equal(network.tryPower(source, target, 0.001), false);
});
