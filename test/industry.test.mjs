import test from 'node:test';
import assert from 'node:assert/strict';
import { DRILL_BITS } from '../js/equipment.js';
import { BUILD, Factory, acceptsMaterial, constructionKitForTile, droneFlight, minerBitStatus, resourceInfo, validateFactorySnapshot } from '../js/industry.js';
import { CHARGERS, LIFTS, PowerNetwork } from '../js/power.js';
import { SHOPS, quoteSale } from '../js/town.js';
import { MAT, MATERIALS, ORE_PROFILES, World, REINFORCEMENT_LIMIT, TILE, WORLD_DEPTH, WORLD_HALF_WIDTH } from '../js/world.js';

function advance(factory, world, seconds, canExcavate, options) {
  for (let frame = 0; frame < seconds * 30; frame++) factory.step(1 / 30, world, canExcavate, options);
}

test('a powered mining line consumes its vein and makes ingots', () => {
  const world = new World('factory-line');
  const factory = new Factory();
  const bag = { miner: 1, belt: 1, crusher: 1, furnace: 1, crate: 1, generator: 1, coal: 1, bit_standard: 1 };
  const minerX = -8;
  for (let y = 0; y < BUILD.miner.reach; y++) world.set(minerX, y, y < 3 ? MAT.COPPER : MAT.AIR);
  for (const [id, offset] of [['generator', -2], ['miner', 0], ['belt', 1], ['crusher', 2], ['furnace', 3], ['crate', 4]]) {
    const x = minerX + offset;
    assert.equal(factory.place(id, x, -1, 1, world, bag).ok, true, id);
    assert.equal(bag[id], 0);
  }
  assert.equal(factory.insert(minerX - 2, -1, 'coal', 1, bag).count, 1);

  advance(factory, world, 20);

  assert.equal(world.get(minerX, 0), MAT.AIR);
  assert.equal(world.get(minerX, 2), MAT.AIR);
  assert.equal(factory.at(minerX, -1).status, 'Deposit exhausted');
  assert.equal(factory.collect(minerX + 4, -1, bag).count, 3);
  assert.equal(bag.copper_ingot, 3);
  assert.ok(resourceInfo('copper_ingot').value > resourceInfo('copper').value);
  assert.equal(factory.collect(minerX + 4, -1, bag).ok, false);
});

test('power and storage constrain production and snapshots preserve partial work', () => {
  const world = new World('bottleneck');
  const factory = new Factory();
  const bag = { crusher: 1, crate: 1, generator: 1, copper: 4, clay: 20, coal: 1 };
  assert.equal(factory.place('crusher', 0, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('crate', 1, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(0, -1, 'copper', 4, bag).count, 4);
  assert.equal(factory.insert(1, -1, 'clay', 20, bag).count, 20);

  advance(factory, world, 4);
  assert.equal(factory.at(0, -1).status, 'Needs power');
  assert.equal(factory.at(0, -1).progress, 0);
  assert.equal(factory.at(0, -1).buffer.length, 4);

  assert.equal(factory.place('generator', -2, -1, 1, world, bag).ok, true);
  advance(factory, world, 0.5);
  assert.equal(factory.at(0, -1).progress, 0);
  assert.equal(factory.insert(-2, -1, 'coal', 1, bag).count, 1);
  advance(factory, world, 0.5);
  const state = factory.snapshot();
  assert.ok(factory.at(0, -1).progress > 0);
  const restored = new Factory(state);
  assert.deepEqual(restored.snapshot(), state);

  advance(restored, world, 6);
  assert.equal(restored.at(1, -1).buffer.length, 20);
  assert.deepEqual(restored.at(0, -1).output, Array(4).fill('crushed_copper'));
  assert.equal(restored.collect(1, -1, bag).count, 20);
  advance(restored, world, 1);
  assert.equal(restored.collect(1, -1, bag).count, 4);
  assert.equal(bag.crushed_copper, 4);
  assert.equal(acceptsMaterial(restored.at(0, -1), 'crushed_copper'), false);
});

test('construction rejects blocked footprints and braces only eligible ground', () => {
  const world = new World('construction');
  const factory = new Factory();
  const bag = { block: 1, ladder: 1, warehouse: 1, reinforcement: 1, reinforcement_5: 1 };
  assert.equal(factory.place('block', 1, -1, 1, world, bag, { x: TILE, y: -TILE, w: 12, h: 20 }).ok, false);
  assert.equal(factory.place('block', 1, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('warehouse', 0, -1, 1, world, bag).ok, false);
  assert.equal(factory.remove(1, -1, bag, world).ok, true);
  assert.equal(bag.block, 1);
  assert.equal(factory.place('ladder', 1, -1, 1, world, bag).ok, true);
  assert.equal(world.get(1, -1), MAT.LADDER);

  assert.equal(factory.place('reinforcement', 0, 5, 1, world, bag).ok, true);
  assert.equal(world.isReinforced(0, 5), true);
  assert.equal(world.isReinforced(1, 6), true);
  assert.equal(factory.place('reinforcement_5', 0, REINFORCEMENT_LIMIT, 1, world, bag).ok, true);
  assert.equal(world.isReinforced(0, REINFORCEMENT_LIMIT + 1), false);
});

test('replacement swaps one construction tile, returns the old kit, and keeps its reinforcement', () => {
  const world = new World('replacement');
  const factory = new Factory();
  const bag = { platform: 1, lamp: 1 };
  assert.equal(world.set(3, 5, MAT.AIR), true);
  assert.equal(factory.place('platform', 3, 5, 1, world, bag).ok, true);
  assert.equal(world.reinforce(3, 5), true);

  const preview = factory.replacementPreview('lamp', 3, 5, world, bag);
  assert.equal(preview.ok, true);
  assert.equal(preview.build.id, 'lamp');
  assert.equal(preview.previous.id, 'platform');
  assert.equal(world.get(3, 5), MAT.PLATFORM);
  assert.deepEqual(bag, { platform: 0, lamp: 1 });

  assert.equal(factory.replaceTile('lamp', 3, 5, world, bag).ok, true);
  assert.equal(world.get(3, 5), MAT.LIGHT);
  assert.equal(world.isReinforced(3, 5), true);
  assert.deepEqual(bag, { platform: 1, lamp: 0 });
  assert.equal(factory.replaceTile('lamp', 3, 5, world, { lamp: 1 }).ok, false);

  const reloaded = new World('replacement', world.snapshot());
  assert.equal(reloaded.get(3, 5), MAT.LIGHT);
  assert.equal(reloaded.isReinforced(3, 5), true);
  assert.equal(factory.replaceTile('platform', 3, 5, reloaded, bag).ok, true);
  assert.deepEqual(bag, { platform: 0, lamp: 1 });
});

test('invalid replacement preserves terrain, machinery, and all kit counts', () => {
  const world = new World('unsafe-replacement');
  const factory = new Factory();
  const bag = { platform: 1, block: 1, crate: 1 };
  assert.equal(factory.place('platform', -8, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('crate', -7, -1, 1, world, bag).ok, true);
  const original = world.snapshot();
  const machinery = factory.snapshot();
  const stock = { ...bag };

  const machine = factory.replacementPreview('block', -7, -1, world, bag);
  assert.equal(machine.ok, false);
  assert.equal(machine.important, true);
  assert.equal(machine.object.id, 'crate');
  assert.equal(factory.replaceTile('block', -7, -1, world, bag).ok, false);
  assert.equal(factory.replaceTile('block', -6, -1, world, bag).ok, false);
  assert.equal(factory.replaceTile('block', -6, 0, world, bag).ok, false);
  assert.equal(factory.replaceTile('block', 2, -1, world, bag).ok, false);
  assert.equal(factory.remove(2, -1, bag, world).ok, false);
  assert.equal(factory.replaceTile('crate', -8, -1, world, { crate: 1 }).ok, false);
  assert.equal(factory.replaceTile('block', -8, -1, world, {}).ok, false);
  assert.equal(factory.replaceTile('block', -8, -1, world, { block: 1, platform: Number.MAX_SAFE_INTEGER }).ok, false);
  const player = { x: -8 * TILE, y: -TILE, w: 12, h: 20 };
  assert.equal(factory.replaceTile('block', -8, -1, world, bag, player).ok, false);

  const readOnlyWorld = { get: (x, y) => world.get(x, y), set: () => false };
  assert.equal(factory.replaceTile('block', -8, -1, readOnlyWorld, bag).ok, false);
  assert.deepEqual(world.snapshot(), original);
  assert.deepEqual(factory.snapshot(), machinery);
  assert.deepEqual(bag, stock);
});

test('expanded foreground kits place and dismantle without creating machinery', () => {
  const world = new World('construction-catalogue');
  const factory = new Factory();
  for (const id of ['stone_block', 'concrete_block', 'steel_block', 'glass_block', 'wood_platform', 'stone_platform',
    'steel_catwalk', 'reinforced_wall', 'industrial_floor', 'support_beam']) {
    const build = BUILD[id];
    const bag = { [id]: 1 };
    assert.equal(factory.place(id, -8, -1, 1, world, bag).ok, true, id);
    assert.equal(world.get(-8, -1), build.tile);
    assert.equal(constructionKitForTile(build.tile), build);
    assert.equal(factory.at(-8, -1), undefined);
    assert.equal(factory.remove(-8, -1, bag, world).build, build);
    assert.equal(world.get(-8, -1), MAT.AIR);
    assert.equal(bag[id], 1);
  }
});

test('ramp direction and open doors preserve static kit ownership', () => {
  const world = new World('ramp-and-door');
  const factory = new Factory();
  const bag = { vehicle_ramp: 1, door: 1, stone_block: 1 };
  assert.equal(factory.preview('vehicle_ramp', -8, -1, -1, world, bag).tile, MAT.RAMP_LEFT);
  assert.equal(factory.place('vehicle_ramp', -8, -1, -1, world, bag).ok, true);
  assert.equal(world.get(-8, -1), MAT.RAMP_LEFT);
  assert.equal(bag.vehicle_ramp, 0);
  assert.equal(factory.replaceTile('vehicle_ramp', -8, -1, world, bag, null, 1).reorienting, true);
  assert.equal(world.get(-8, -1), MAT.RAMP_RIGHT);
  assert.equal(bag.vehicle_ramp, 0);

  assert.equal(factory.replaceTile('door', -8, -1, world, bag).ok, true);
  assert.equal(bag.vehicle_ramp, 1);
  assert.equal(world.get(-8, -1), MAT.DOOR_CLOSED);
  assert.equal(world.set(-8, -1, MAT.DOOR_OPEN), true);
  assert.equal(constructionKitForTile(MAT.DOOR_OPEN), BUILD.door);
  assert.equal(factory.replaceTile('stone_block', -8, -1, world, bag).previous, BUILD.door);
  assert.equal(bag.door, 1);

  assert.ok(factory.place('door', -7, -1, 1, world, bag).ok);
  assert.ok(world.set(-7, -1, MAT.DOOR_OPEN));
  assert.equal(factory.remove(-7, -1, bag, world).build, BUILD.door);
  assert.equal(bag.door, 1);
});

test('a background wall shares a cell with foreground construction and removes by layer', () => {
  const world = new World('decorative-layer');
  const factory = new Factory();
  const bag = { background_wall: 2, steel_block: 1, crate: 1 };
  assert.equal(factory.place('steel_block', -8, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('background_wall', -8, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('background_wall', -8, -1, 1, world, bag).ok, false);
  assert.equal(world.get(-8, -1), MAT.STEEL_BLOCK);
  assert.equal(world.getBackground(-8, -1), MAT.BACKGROUND_WALL);
  assert.equal(factory.remove(-8, -1, bag, world).layer, 'foreground');
  assert.equal(world.getBackground(-8, -1), MAT.BACKGROUND_WALL);

  assert.equal(factory.place('crate', -8, -1, 1, world, bag).ok, true);
  assert.equal(factory.removalPreview(-8, -1, world, { background: true }).layer, 'background');
  assert.equal(factory.remove(-8, -1, bag, world, { background: true }).layer, 'background');
  assert.equal(factory.at(-8, -1).id, 'crate');
  assert.equal(factory.remove(-8, -1, bag, world, { background: true }).ok, false);
  assert.equal(world.getBackground(-8, -1), MAT.AIR);
  assert.equal(bag.background_wall, 2);

  assert.equal(factory.place('background_wall', -9, -1, 1, world, bag).ok, true);
  assert.equal(factory.remove(-9, -1, bag, world).layer, 'background');
  assert.throws(() => validateFactorySnapshot([{ id: 'background_wall', x: -9, y: -1, dir: 1 }]), /footprint/i);
});

test('multi-cell placement respects terrain, world boundaries and inventory', () => {
  const world = new World('construction-boundaries');
  const factory = new Factory();
  const bag = { warehouse: 1, crate: 1, block: 1 };
  assert.equal(factory.preview('warehouse', WORLD_HALF_WIDTH - 1, -1, 1, world, bag).ok, false);
  assert.equal(factory.preview('warehouse', 0, WORLD_DEPTH, 1, world, bag).ok, false);
  assert.equal(factory.preview('warehouse', 0, -2, 1, world, { warehouse: '1' }).ok, false);
  assert.equal(factory.place('warehouse', 0, -2, -1, world, bag).ok, true);
  assert.equal(factory.at(0, -2), factory.at(1, -2));
  assert.equal(factory.place('crate', 1, -2, 1, world, bag).ok, false);
  assert.equal(factory.place('block', 1, -2, 1, world, bag).ok, false);
  assert.equal(bag.crate, 1);
  assert.equal(factory.remove(1, -2, bag, world).build.id, 'warehouse');
  assert.equal(factory.at(0, -2), undefined);
  assert.equal(factory.at(1, -2), undefined);
  assert.equal(bag.warehouse, 1);
});

test('factory snapshots reject invalid footprints and oversized machine inventories', () => {
  const crate = { id: 'crate', x: 0, y: -2, dir: 1, buffer: ['basalt', 'copper_ingot'] };
  const accepted = validateFactorySnapshot([crate]);
  assert.deepEqual(accepted[0].buffer, crate.buffer);
  assert.notEqual(accepted[0].buffer, crate.buffer);
  assert.deepEqual(new Factory(accepted).snapshot(), accepted);
  assert.throws(() => validateFactorySnapshot([crate, { ...crate }]), /overlap/i);
  assert.throws(() => validateFactorySnapshot([{ ...crate, id: 'constructor' }]), /footprint/i);
  assert.throws(() => validateFactorySnapshot([{ ...crate, x: WORLD_HALF_WIDTH }]), /footprint/i);
  assert.throws(() => validateFactorySnapshot([{ ...crate, buffer: Array(21).fill('copper') }]), /state/i);
  assert.throws(() => validateFactorySnapshot([{ ...crate, buffer: ['steel_pick'] }]), /state/i);
  assert.throws(() => validateFactorySnapshot([{ ...crate, output: ['copper'] }]), /state/i);
  assert.throws(() => validateFactorySnapshot([{ ...crate, progress: Infinity }]), /state/i);
  assert.throws(() => validateFactorySnapshot([{ ...crate, id: 'belt', buffer: ['copper'], output: ['copper'] }]), /state/i);
});

test('a miner stops at protected ground without skipping to the layer below', () => {
  const world = new World('protected-extraction');
  const factory = new Factory();
  const bag = { miner: 1, generator: 1, coal: 1, bit_standard: 1 };
  for (let y = 0; y < 3; y++) world.set(-8, y, MAT.COPPER);
  const paved = (x, y) => x !== -8 || y >= 2;
  assert.equal(factory.place('miner', -8, -1, 1, world, bag, null, paved).ok, false);
  assert.equal(bag.miner, 1);
  assert.equal(factory.place('miner', -8, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('generator', -10, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(-10, -1, 'coal', 1, bag).ok, true);

  const protectSecondLayer = (x, y) => x !== -8 || y !== 1;
  advance(factory, world, 5, protectSecondLayer);
  assert.equal(world.get(-8, 0), MAT.AIR);
  assert.equal(world.get(-8, 1), MAT.COPPER);
  assert.equal(world.get(-8, 2), MAT.COPPER);
  assert.equal(factory.at(-8, -1).status, 'Protected ground');
  assert.deepEqual(factory.at(-8, -1).output, ['copper']);
});

test('automatic miners fit stocked bits and wear them only on completed extraction', () => {
  const world = new World('stationary-bit-wear');
  const factory = new Factory();
  const bag = { miner: 3, generator: 1, bit_standard: 2, coal: 1 };
  assert.ok(world.set(-8, 0, MAT.COPPER));
  assert.ok(world.set(-6, 0, MAT.GRANITE));
  const soft = factory.place('miner', -8, -1, 1, world, bag).object;
  const hard = factory.place('miner', -6, -1, 1, world, bag).object;
  const bare = factory.place('miner', -4, -1, 1, world, bag).object;
  assert.equal(soft.bit, 'bit_standard');
  assert.equal(hard.bit, 'bit_standard');
  assert.equal(bare.bit, null);
  assert.equal(bag.bit_standard, 0);
  assert.equal(minerBitStatus(bare).status, 'Needs drill bit');
  assert.ok(factory.place('generator', -10, -1, 1, world, bag).ok);
  assert.equal(factory.replaceBit(-10, -1, 'bit_standard', bag).ok, false);
  advance(factory, world, 2);
  assert.equal(soft.bitWear, 0);
  assert.equal(hard.bitWear, 0);

  assert.ok(factory.insert(-10, -1, 'coal', 1, bag).ok);
  advance(factory, world, 0.5);
  assert.ok(soft.progress > 0);
  assert.equal(soft.bitWear, 0);
  assert.equal(hard.bitWear, 0);
  advance(factory, world, 0.75);
  assert.deepEqual(soft.output, ['copper']);
  assert.deepEqual(hard.output, ['granite']);
  assert.ok(hard.bitWear > soft.bitWear);
  assert.ok(soft.bitWear > 0);
  assert.equal(bare.status, 'Needs drill bit');
  assert.deepEqual(new Factory(factory.snapshot()).snapshot(), factory.snapshot());
});

test('a worn miner stops outputting new ore, transfers its last packet, and can restart', () => {
  const world = new World('stationary-bit-replacement');
  const factory = new Factory([
    { id: 'miner', x: -8, y: -1, dir: 1, bit: 'bit_standard', bitWear: DRILL_BITS.bit_standard.durability - 0.1 },
    { id: 'generator', x: -10, y: -1, dir: 1, fuel: 10 },
    { id: 'crate', x: -7, y: -1, dir: 1 },
  ]);
  const bag = { bit_reinforced: 1 };
  assert.ok(world.set(-8, 0, MAT.COPPER));
  assert.ok(world.set(-8, 1, MAT.COPPER));
  assert.ok(world.set(-8, 2, MAT.GRANITE));
  advance(factory, world, 3);
  const miner = factory.at(-8, -1);
  assert.equal(miner.status, 'Drill bit worn out');
  assert.equal(miner.active, false);
  assert.equal(minerBitStatus(miner).remaining, 0);
  assert.equal(world.get(-8, 1), MAT.COPPER);
  assert.deepEqual(factory.at(-7, -1).buffer, ['copper']);
  assert.equal(factory.replaceBit(-8, -1, 'bit_standard', bag).ok, false);
  assert.equal(factory.replaceBit(-8, -1, 'bit_reinforced', bag).ok, true);
  assert.deepEqual(bag, { bit_reinforced: 0 });
  assert.equal(miner.bitWear, 0);
  advance(factory, world, 1.5);
  assert.deepEqual(factory.at(-7, -1).buffer, ['copper', 'copper']);
  assert.equal(factory.remove(-8, -1, bag, world).ok, true);
  assert.equal(bag.bit_reinforced, 0);
  assert.equal(factory.place('miner', -6, -1, 1, world, bag).object.bit, null);
});

test('legacy miners get rated bits and only miners accept persisted drill state', () => {
  const legacy = { id: 'miner_mk3', x: -8, y: -1, dir: 1 };
  const restored = validateFactorySnapshot([legacy])[0];
  assert.equal(restored.bit, 'bit_experimental');
  assert.equal(restored.bitWear, 0);
  assert.equal(minerBitStatus(new Factory([legacy]).at(-8, -1)).remaining, DRILL_BITS.bit_experimental.durability);
  assert.throws(() => validateFactorySnapshot([{ ...legacy, bit: 'invented', bitWear: 0 }]), /drill bit/i);
  assert.throws(() => validateFactorySnapshot([{ ...legacy, bit: null, bitWear: 1 }]), /drill bit/i);
  assert.throws(() => validateFactorySnapshot([{ ...legacy, bit: 'bit_standard', bitWear: Infinity }]), /drill bit/i);
  assert.throws(() => validateFactorySnapshot([{ ...legacy, id: 'crate', bit: 'bit_standard', bitWear: 0 }]), /drill bit/i);
  const crate = new Factory([{ ...legacy, id: 'crate' }]).snapshot()[0];
  assert.equal(Object.hasOwn(crate, 'bit'), false);
});

test('queued fuel is conserved during idle time and machine recovery is safe to retry', () => {
  const world = new World('fuel-recovery');
  const factory = new Factory();
  const bag = { generator: 1, crusher: 1, coal: 2, copper: 1 };
  assert.equal(factory.place('generator', -2, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(-2, -1, 'coal', 2, bag).count, 2);
  advance(factory, world, 8);
  assert.equal(factory.at(-2, -1).fuel, 0);
  assert.deepEqual(factory.at(-2, -1).buffer, ['coal', 'coal']);
  assert.equal(factory.remove(-2, -1, bag, world).ok, true);
  assert.equal(factory.remove(-2, -1, bag, world).ok, false);
  assert.equal(bag.coal, 2);

  assert.equal(factory.place('generator', -2, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('crusher', 0, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(-2, -1, 'coal', 2, bag).count, 2);
  assert.equal(factory.insert(0, -1, 'copper', 1, bag).count, 1);
  advance(factory, world, 0.5);
  assert.ok(factory.at(-2, -1).fuel > 0);
  assert.deepEqual(factory.at(-2, -1).buffer, ['coal']);

  const fullPack = { ...bag, coal: Number.MAX_SAFE_INTEGER };
  assert.equal(factory.remove(-2, -1, fullPack, world).ok, false);
  assert.deepEqual(factory.at(-2, -1).buffer, ['coal']);
  assert.equal(fullPack.generator, 0);
  assert.equal(factory.remove(-2, -1, bag, world).ok, true);
  assert.equal(factory.remove(-2, -1, bag, world).ok, false);
  assert.equal(bag.coal, 1);
  assert.equal(factory.place('generator', -2, -1, 1, world, bag).ok, true);
  assert.equal(factory.at(-2, -1).fuel, 0);
});

test('conveyors hold one packet at a time and unblock without dropping packets', () => {
  const world = new World('conveyor-queue');
  const factory = new Factory();
  const bag = { belt: 2, crate: 1, copper: 3, clay: 20 };
  assert.equal(factory.place('belt', -8, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('belt', -7, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('crate', -6, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(-6, -1, 'clay', 20, bag).count, 20);
  assert.equal(factory.insert(-8, -1, 'copper', 1, bag).count, 1);
  advance(factory, world, 1);
  assert.equal(factory.insert(-8, -1, 'copper', 1, bag).count, 1);
  advance(factory, world, 1);

  assert.deepEqual(factory.at(-8, -1).output, ['copper']);
  assert.deepEqual(factory.at(-7, -1).output, ['copper']);
  assert.equal(factory.insert(-8, -1, 'copper', 1, bag).ok, false);
  assert.equal(bag.copper, 1);
  assert.equal(factory.collect(-6, -1, bag).count, 20);
  advance(factory, world, 1);
  assert.equal(factory.remove(-6, -1, bag, world).ok, true);
  assert.equal(factory.remove(-6, -1, bag, world).ok, false);
  assert.equal(bag.copper, 3);
  assert.equal(bag.crate, 1);
});

test('earthquake recovery returns buried machinery and its contents exactly once', () => {
  const world = new World('TF-0248', {}, 1_800_000_000_000);
  for (const x of [3, 4, 5]) world.set(x, 5, MAT.AIR);
  assert.equal(world.reinforce(3, 5), true);
  const factory = new Factory([
    { id: 'furnace', x: 4, y: 5, dir: 1, buffer: ['crushed_copper'], output: ['copper_ingot'] },
    { id: 'generator', x: 5, y: 5, dir: 1, buffer: ['coal'], fuel: 80 },
    { id: 'crate', x: 3, y: 5, dir: 1, buffer: ['silver'] },
    { id: 'crate', x: 7, y: -1, dir: -1, buffer: ['copper', 'coal'] },
  ]);
  const before = factory.snapshot();
  const recovery = { copper_ingot: 2 };
  assert.equal(world.tickCalendar(world.nextEarthquakeAt), true);
  assert.equal(factory.onQuake(world, recovery), 2);
  assert.deepEqual(recovery, { furnace: 1, crushed_copper: 1, copper_ingot: 3, generator: 1, coal: 1 });
  assert.deepEqual(factory.snapshot(), before.slice(2));
  assert.equal(factory.at(4, 5), undefined);
  assert.equal(factory.at(5, 5), undefined);
  assert.equal(world.isSolid(4, 5), true);
  assert.equal(world.isSolid(5, 5), true);
  assert.equal(world.get(3, 5), MAT.AIR);
  assert.equal(world.get(7, -1), MAT.AIR);

  const after = { ...recovery };
  assert.equal(factory.onQuake(world, recovery), 0);
  assert.deepEqual(recovery, after);
});

test('earthquake recovery with an overflowing stack leaves the entire recovery pending', () => {
  const world = new World('TF-0248', {}, 1_800_000_000_000);
  const factory = new Factory([
    { id: 'crate', x: 4, y: 5, dir: 1, buffer: ['coal'] },
    { id: 'furnace', x: 5, y: 5, dir: 1, output: ['copper_ingot'] },
  ]);
  world.quake(world.nextEarthquakeAt);
  const before = factory.snapshot();
  const overflowing = { copper_ingot: Number.MAX_SAFE_INTEGER };
  assert.equal(factory.onQuake(world, overflowing), 0);
  assert.deepEqual(overflowing, { copper_ingot: Number.MAX_SAFE_INTEGER });
  assert.deepEqual(factory.snapshot(), before);

  const recovery = {};
  assert.equal(factory.onQuake(world, recovery), 2);
  assert.deepEqual(recovery, { crate: 1, coal: 1, furnace: 1, copper_ingot: 1 });
  assert.equal(factory.objects.length, 0);
});

test('a battery stores paid generator power, survives reload, and supplies backup', () => {
  const world = new World('battery-backup');
  const factory = new Factory();
  const bag = { generator: 1, battery: 1, crusher: 1, coal: 1, copper: 1 };
  assert.equal(factory.place('generator', -10, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('battery', -4, -1, 1, world, bag).ok, true);
  assert.equal(factory.place('crusher', 0, -1, 1, world, bag).ok, true);
  advance(factory, world, 4);
  assert.equal(factory.at(-4, -1).fuel, 0);

  assert.equal(factory.insert(-10, -1, 'coal', 1, bag).ok, true);
  advance(factory, world, 4);
  const charge = factory.at(-4, -1).fuel;
  assert.ok(Math.abs(charge - 8) < 1e-8);
  assert.ok(Math.abs(factory.at(-10, -1).fuel - 98) < 1e-8);
  assert.equal(bag.coal, 0);
  assert.throws(() => validateFactorySnapshot([{ id: 'battery', x: 0, y: -1, dir: 1, fuel: 65 }]), /state/i);

  const restored = new Factory(factory.snapshot());
  assert.equal(restored.at(-4, -1).fuel, charge);
  assert.equal(restored.remove(-10, -1, bag, world).ok, true);
  assert.equal(restored.insert(0, -1, 'copper', 1, bag).ok, true);
  advance(restored, world, 2);
  assert.deepEqual(restored.at(0, -1).output, ['crushed_copper']);
  assert.ok(restored.at(-4, -1).fuel < charge);
  assert.equal(restored.remove(-4, -1, bag, world).ok, true);
  assert.equal(restored.place('battery', -4, -1, 1, world, bag).ok, true);
  assert.equal(restored.at(-4, -1).fuel, 0);

  const nearlyEmpty = new Factory([
    { id: 'generator', x: -10, y: -1, dir: 1, fuel: 0.01 },
    { id: 'battery', x: -4, y: -1, dir: 1 },
  ]);
  nearlyEmpty.step(0.1, world);
  assert.ok(Math.abs(nearlyEmpty.at(-4, -1).fuel - 0.04) < 1e-8);
  assert.ok(nearlyEmpty.at(-10, -1).fuel < 1e-8);
});

test('the sorter keeps raw and processed output lanes separate under backpressure', () => {
  const world = new World('sorting');
  const factory = new Factory();
  const bag = { sorter: 1, crate: 2, copper: 1, copper_ingot: 1, dirt: 20 };
  assert.equal(factory.place('sorter', -8, -2, 1, world, bag).ok, true);
  assert.equal(factory.place('crate', -7, -2, 1, world, bag).ok, true);
  assert.equal(factory.place('crate', -7, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(-8, -2, 'copper', 1, bag).ok, true);
  advance(factory, world, 1);
  assert.deepEqual(factory.at(-7, -2).buffer, ['copper']);
  assert.deepEqual(factory.at(-7, -1).buffer, []);

  assert.equal(factory.insert(-7, -1, 'dirt', 20, bag).ok, true);
  assert.equal(factory.insert(-8, -2, 'copper_ingot', 1, bag).ok, true);
  advance(factory, world, 1);
  assert.deepEqual(factory.at(-8, -2).output, ['copper_ingot']);
  assert.deepEqual(factory.at(-7, -2).buffer, ['copper']);

  assert.equal(factory.collect(-7, -1, bag).count, 20);
  advance(factory, world, 1);
  assert.deepEqual(factory.at(-7, -1).buffer, ['copper_ingot']);
});

test('a cargo lift needs power and can move a packet up a two-tile shaft', () => {
  const world = new World('lift');
  const factory = new Factory();
  const bag = { cargo_lift: 1, crate: 1, generator: 1, coal: 1, iron: 1 };
  const lift = factory.place('cargo_lift', -8, -3, 1, world, bag);
  assert.equal(lift.ok, true);
  assert.equal(lift.object.dir, 2);
  assert.equal(factory.at(-8, -2), lift.object);
  assert.equal(factory.place('crate', -8, -4, 1, world, bag).ok, true);
  assert.equal(factory.insert(-8, -2, 'iron', 1, bag).ok, true);
  advance(factory, world, 1);
  assert.equal(lift.object.status, 'Needs power');
  assert.deepEqual(factory.at(-8, -4).buffer, []);

  assert.equal(factory.place('generator', -10, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(-10, -1, 'coal', 1, bag).ok, true);
  advance(factory, world, 1);
  assert.deepEqual(factory.at(-8, -4).buffer, ['iron']);
});

test('refining creates a distinctly priced product and efficient power lowers fuel use', () => {
  const world = new World('refining');
  const buildLine = () => {
    const factory = new Factory();
    const bag = { refinery: 1, generator: 1, crate: 1, coal: 1, copper_ingot: 2 };
    assert.equal(factory.place('refinery', -8, -1, 1, world, bag).ok, true);
    assert.equal(factory.place('generator', -10, -1, 1, world, bag).ok, true);
    assert.equal(factory.place('crate', -6, -1, 1, world, bag).ok, true);
    assert.equal(factory.insert(-10, -1, 'coal', 1, bag).ok, true);
    assert.equal(factory.insert(-8, -1, 'copper_ingot', 2, bag).ok, true);
    assert.equal(acceptsMaterial(factory.at(-8, -1), 'crushed_copper'), false);
    assert.equal(acceptsMaterial(factory.at(-8, -1), 'fired_dirt'), false);
    return { factory, bag };
  };
  const baseline = buildLine();
  const upgraded = buildLine();
  advance(baseline.factory, world, 4);
  advance(upgraded.factory, world, 4, undefined, { efficiency: 0.75 });
  const ordinaryFuelUsed = 100 - baseline.factory.at(-10, -1).fuel;
  const reducedFuelUsed = 100 - upgraded.factory.at(-10, -1).fuel;
  assert.ok(Math.abs(reducedFuelUsed - ordinaryFuelUsed * 0.75) < 1e-8);
  assert.equal(upgraded.factory.collect(-6, -1, upgraded.bag).count, 2);
  assert.equal(upgraded.bag.refined_copper, 2);
  assert.ok(resourceInfo('refined_copper').value > resourceInfo('copper_ingot').value);
  const exchange = SHOPS.find(shop => shop.type === 'exchange');
  const sale = quoteSale(exchange, upgraded.bag, 0, 'refined_copper');
  assert.equal(sale.credits, 2 * resourceInfo('refined_copper').value);
  assert.equal(resourceInfo('copper').value, MATERIALS[MAT.COPPER].value);
  assert.equal(resourceInfo('copper_ingot').value, 35);
  assert.ok(resourceInfo('refined_crystal').value > 80 * resourceInfo('refined_copper').value);
});

test('every expansion ore flows through all three processors and sells at the exchange', () => {
  const world = new World('expanded-ore-line');
  const exchange = SHOPS.find(shop => shop.type === 'exchange');
  const factory = new Factory();
  const bag = { generator_mk2: 1, crusher: 1, furnace: 1, refinery: 1, crate: 1, coal: 1 };
  for (const [id, x] of [['generator_mk2', -10], ['crusher', -7], ['furnace', -6], ['refinery', -5], ['crate', -3]]) {
    assert.equal(factory.place(id, x, -1, 1, world, bag).ok, true, id);
  }
  assert.equal(factory.insert(-10, -1, 'coal', 1, bag).ok, true);

  const ores = Object.values(ORE_PROFILES).filter(ore => ore.id >= MAT.TIN);
  assert.equal(ores.length, 27);
  for (const { id, group, kind } of ores) {
    const raw = MATERIALS[id];
    const crushed = resourceInfo(`crushed_${raw.key}`);
    const fired = resourceInfo(crushed.next);
    const refined = resourceInfo(fired.next);
    assert.equal(refined.key, `refined_${raw.key}`);
    assert.equal(refined.group, group);
    assert.equal(refined.kind, kind);
    const forms = [raw, crushed, fired, refined];
    for (const item of forms) {
      const sale = quoteSale(exchange, { [item.key]: 1 }, 0);
      assert.equal(sale.ok, true, item.key);
      assert.equal(sale.credits, item.value);
    }
    assert.ok(forms.every((item, index) => !index || item.value > forms[index - 1].value), raw.key);

    bag[raw.key] = 1;
    assert.equal(factory.insert(-7, -1, raw.key, 1, bag).ok, true);
    advance(factory, world, 5);
    assert.deepEqual(factory.at(-3, -1).buffer, [refined.key], raw.key);
    assert.equal(factory.collect(-3, -1, bag).count, 1);
    assert.equal(bag[refined.key], 1);
  }
  assert.equal(resourceInfo('copper_ingot').value, 35);
  assert.equal(resourceInfo('refined_copper').value, 4200);
  assert.equal(resourceInfo('refined_exotic').value, 625000);
});

test('nine miner tiers progress to full depth while preserving legacy positions', () => {
  const ids = ['miner', 'miner_mk2', 'burrow', 'badger', 'rockjaw_miner', 'stonebreaker', 'leviathan_miner', 'abyss', 'miner_mk3'];
  const tiers = Object.values(BUILD).filter(build => build.kind === 'miner' && !build.selective);
  assert.deepEqual(tiers.map(miner => miner.id), ids);
  for (let index = 1; index < tiers.length; index++) {
    assert.ok(tiers[index].maxDepth > tiers[index - 1].maxDepth);
    assert.ok(tiers[index].rate < tiers[index - 1].rate);
    assert.ok(tiers[index].cost > tiers[index - 1].cost);
  }
  assert.equal(BUILD.miner_mk3.maxDepth, WORLD_DEPTH);
  const restored = new Factory([
    { id: 'miner_mk3', x: -8, y: -2, dir: 1, output: ['copper'], progress: 0.6 },
    { id: 'crate', x: -6, y: -2, dir: -1 },
  ]);
  assert.equal(restored.at(-7, -1).id, 'miner_mk3');
  assert.equal(restored.at(-6, -2).id, 'crate');
  assert.deepEqual(restored.at(-8, -2).output, ['copper']);
});

test('advanced extraction needs a valid cable rank and legacy machines keep local power', () => {
  const world = new World('ranked-extraction');
  const factory = new Factory();
  const network = new PowerNetwork();
  const bag = { badger: 1, generator: 1, coal: 1, crusher: 1, copper: 1, bit_standard: 1 };
  const from = { x: -11, y: -1 };
  const to = { x: -7, y: -2 };
  assert.equal(world.set(to.x, 0, MAT.COPPER), true);
  assert.equal(factory.place('generator', from.x, from.y, 1, world, bag).ok, true);
  assert.equal(factory.place('badger', to.x, to.y, 1, world, bag).ok, true);
  assert.equal(factory.place('crusher', -10, -1, 1, world, bag).ok, true);
  assert.equal(factory.insert(from.x, from.y, 'coal', 1, bag).ok, true);
  assert.equal(factory.insert(-10, -1, 'copper', 1, bag).ok, true);
  const lowRank = network.connect('copper_cable', from, to, factory, world);
  assert.equal(lowRank.ok, true);
  advance(factory, world, 2, undefined, { network });
  assert.equal(world.get(to.x, 0), MAT.COPPER);
  assert.match(factory.at(to.x, to.y).status, /rank 2/);
  assert.deepEqual(factory.at(-10, -1).output, ['crushed_copper']);

  assert.equal(network.disconnect(lowRank.link), true);
  assert.equal(network.connect('reinforced_cable', from, to, factory, world).ok, true);
  advance(factory, world, 2, undefined, { network });
  assert.equal(world.get(to.x, 0), MAT.AIR);
  assert.ok(factory.at(to.x, to.y).output.includes('copper'));
});

test('a selective miner hauls the chosen exposed ore and stops at intervening material', () => {
  const world = new World('selective-extraction');
  const factory = new Factory();
  const network = new PowerNetwork();
  const bag = { selective_miner: 1, generator: 1, coal: 1, bit_reinforced: 1 };
  assert.ok(world.set(-8, 0, MAT.COPPER));
  assert.ok(world.set(-8, 1, MAT.DIRT));
  assert.ok(world.set(-7, 0, MAT.DIRT));
  assert.ok(world.set(-7, 1, MAT.IRON));
  const gen = factory.place('generator', -11, -1, 1, world, bag).object;
  const miner = factory.place('selective_miner', -8, -1, 1, world, bag).object;
  assert.ok(factory.insert(gen.x, gen.y, 'coal', 1, bag).ok);
  assert.ok(network.connect('reinforced_cable', gen, miner, factory, world).ok);

  assert.ok(factory.setOreFilter(miner.x, miner.y, 'iron').ok);
  advance(factory, world, 2, undefined, { network });
  assert.equal(gen.fuel, 0);
  assert.equal(world.get(-7, 0), MAT.DIRT);
  assert.equal(world.get(-7, 1), MAT.IRON);
  assert.equal(miner.status, 'Selected ore not exposed');
  assert.equal(factory.setOreFilter(miner.x, miner.y, 'dirt').ok, false);

  assert.ok(factory.setOreFilter(miner.x, miner.y, 'copper').ok);
  advance(factory, world, 2, undefined, { network });
  assert.equal(world.get(-8, 0), MAT.AIR);
  assert.equal(world.get(-8, 1), MAT.DIRT);
  assert.deepEqual(miner.output, ['copper']);
  assert.equal(new Factory(factory.snapshot()).at(miner.x, miner.y).ore, 'copper');
});

test('a mining drone flies an open route and returns one real ore across a reload', () => {
  const world = new World('drone-extraction');
  const factory = new Factory();
  const network = new PowerNetwork();
  const bag = { mining_drone: 1, generator: 1, coal: 1, crate: 1 };
  for (let x = -12; x < -4; x++) assert.ok(world.set(x, 20, MAT.AIR));
  assert.ok(world.set(-4, 20, MAT.COPPER));
  const gen = factory.place('generator', -11, 20, 1, world, bag).object;
  const dock = factory.place('mining_drone', -8, 20, 1, world, bag).object;
  assert.ok(factory.place('crate', -6, 20, 1, world, bag).ok);
  const permit = (x, y) => x === -4 && y === 20;
  advance(factory, world, 1, permit, { network });
  assert.equal(world.get(-4, 20), MAT.COPPER);
  assert.equal(dock.status, 'Needs power through rank 2 cable or better');

  assert.ok(factory.insert(gen.x, gen.y, 'coal', 1, bag).ok);
  assert.ok(network.connect('reinforced_cable', gen, dock, factory, world).ok);
  advance(factory, world, 1, permit, { network });
  const flight = droneFlight(dock);
  assert.equal(flight.phase, 'cutting');
  assert.ok(flight.x > (dock.x + BUILD.mining_drone.w) * TILE);
  assert.equal(world.get(-4, 20), MAT.COPPER);
  const snapshot = factory.snapshot();
  const restored = new Factory(snapshot);
  assert.deepEqual(droneFlight(restored.at(dock.x, dock.y)), flight);
  const invalid = structuredClone(snapshot);
  invalid.find(machine => machine.id === 'mining_drone').drone.target[0] += 3;
  assert.throws(() => validateFactorySnapshot(invalid), /drone sortie/i);
  advance(restored, world, 3, permit, { network });
  assert.equal(world.get(-4, 20), MAT.AIR);
  assert.deepEqual(restored.at(-6, 20).buffer, ['copper']);
  assert.ok(restored.at(gen.x, gen.y).fuel > 0);
  assert.equal(droneFlight(restored.at(dock.x, dock.y)), null);
});

test('a washer, smelter, and silo form a powered chain that preserves quantity', () => {
  const world = new World('washing-smelting');
  const factory = new Factory();
  const network = new PowerNetwork();
  const bag = { generator_mk2: 1, ore_washer: 1, industrial_smelter: 1, storage_silo: 1, cobalt: 1, coal: 1, dirt: 500 };
  const gen = factory.place('generator_mk2', -12, -1, 1, world, bag).object;
  const washer = factory.place('ore_washer', -10, -2, 1, world, bag).object;
  const smelter = factory.place('industrial_smelter', -8, -2, 1, world, bag).object;
  const silo = factory.place('storage_silo', -6, -2, 1, world, bag).object;
  assert.ok(network.connect('copper_cable', gen, washer, factory, world).ok);
  assert.ok(network.connect('reinforced_cable', gen, smelter, factory, world).ok);
  assert.ok(factory.insert(gen.x, gen.y, 'coal', 1, bag).ok);
  assert.ok(factory.insert(washer.x, washer.y, 'cobalt', 1, bag).ok);
  assert.equal(acceptsMaterial(smelter, 'washed_cobalt'), true);
  assert.equal(acceptsMaterial(smelter, 'cobalt'), false);
  assert.equal(factory.insert(silo.x, silo.y, 'dirt', 500, bag).count, 500);
  advance(factory, world, 4, undefined, { network });
  assert.equal(silo.buffer.length, 500);
  assert.deepEqual(smelter.output, ['cobalt_ingot']);
  assert.equal(factory.collect(silo.x, silo.y, bag).count, 500);
  advance(factory, world, 1, undefined, { network });
  assert.deepEqual(silo.buffer, ['cobalt_ingot']);
  assert.equal(factory.collect(silo.x, silo.y, bag).count, 1);
  assert.equal(bag.cobalt_ingot, 1);
  assert.equal(bag.cobalt, 0);
});

test('researched silo dispatch meters compatible stock and keeps items when a port fills', () => {
  const world = new World('silo-dispatch');
  const factory = new Factory([
    { id: 'storage_silo', x: -8, y: -2, dir: 1, buffer: ['dirt', 'crushed_copper', 'crushed_copper'] },
    { id: 'storage_silo', x: -5, y: -2, dir: -1, buffer: ['crushed_tin'] },
    { id: 'furnace', x: -6, y: -1, dir: 1, buffer: ['crushed_clay', 'crushed_clay', 'crushed_clay', 'crushed_clay'] },
  ]);
  assert.ok(factory.setSiloDispatch(-8, -2, true).ok);
  assert.ok(factory.setSiloDispatch(-5, -2, true).ok);
  assert.equal(factory.setSiloDispatch(-6, -1, true).ok, false);
  advance(factory, world, 1);
  assert.equal(factory.at(-6, -1).buffer.length, 4);

  const restored = new Factory(factory.snapshot());
  const left = restored.at(-8, -2);
  const right = restored.at(-5, -2);
  const target = restored.at(-6, -1);
  assert.equal(left.dispatch, true);
  restored.step(0.1, world, undefined, { siloDispatch: true });
  assert.equal(target.buffer.at(-1), 'crushed_copper');
  assert.equal(target.buffer.length, 5);
  assert.deepEqual(left.buffer, ['dirt', 'crushed_copper']);
  assert.deepEqual(right.buffer, ['crushed_tin']);
  assert.equal(right.status, 'Dispatch outlet blocked');
  target.buffer.shift();
  restored.step(0.1, world, undefined, { siloDispatch: true });
  assert.equal(target.buffer.at(-1), 'crushed_tin');
  assert.deepEqual(left.buffer, ['dirt', 'crushed_copper']);
  assert.ok(restored.setSiloDispatch(-8, -2, false).ok);
  target.buffer.shift();
  advance(restored, world, 1, undefined, { siloDispatch: true });
  assert.deepEqual(left.buffer, ['dirt', 'crushed_copper']);
  assert.throws(() => validateFactorySnapshot([{ id: 'storage_silo', x: 0, y: -2, dir: 1, dispatch: 1 }]), /dispatch/i);
});

test('an alloy foundry waits for a complete recipe, then consumes both ingredients', () => {
  const world = new World('alloy-pair');
  const factory = new Factory();
  const network = new PowerNetwork();
  const bag = { generator_mk2: 1, alloy_foundry: 1, copper_ingot: 1, tin_ingot: 1, coal: 1 };
  const gen = factory.place('generator_mk2', -12, -1, 1, world, bag).object;
  const foundry = factory.place('alloy_foundry', -8, -2, 1, world, bag).object;
  assert.ok(factory.insert(gen.x, gen.y, 'coal', 1, bag).ok);
  assert.ok(network.connect('reinforced_cable', gen, foundry, factory, world).ok);
  assert.ok(factory.insert(foundry.x, foundry.y, 'copper_ingot', 1, bag).ok);
  advance(factory, world, 2, undefined, { network });
  assert.equal(foundry.status, 'Waiting for two alloy ingredients');
  assert.deepEqual(foundry.buffer, ['copper_ingot']);
  assert.deepEqual(foundry.output, []);
  assert.equal(gen.fuel, 0);

  assert.ok(factory.insert(foundry.x, foundry.y, 'tin_ingot', 1, bag).ok);
  advance(factory, world, 2, undefined, { network });
  assert.deepEqual(foundry.buffer, []);
  assert.deepEqual(foundry.output, ['bronze_alloy']);
  const exchange = SHOPS.find(shop => shop.type === 'exchange');
  assert.ok(quoteSale(exchange, { bronze_alloy: 1 }, 0).credits > 0);
});

test('a powered maintenance station installs a spare from its own buffer exactly once', () => {
  const world = new World('automatic-maintenance');
  const factory = new Factory([
    { id: 'miner', x: -8, y: -1, dir: 1, bit: 'bit_standard', bitWear: DRILL_BITS.bit_standard.durability },
  ]);
  const network = new PowerNetwork();
  const bag = { generator: 1, maintenance_station: 1, coal: 1, bit_standard: 1 };
  const gen = factory.place('generator', -12, -1, 1, world, bag).object;
  const station = factory.place('maintenance_station', -10, -1, 1, world, bag).object;
  const miner = factory.at(-8, -1);
  assert.ok(factory.insert(station.x, station.y, 'bit_standard', 1, bag).ok);
  assert.equal(bag.bit_standard, 0);
  assert.ok(network.connect('copper_cable', gen, station, factory, world).ok);
  advance(factory, world, 2, undefined, { network });
  assert.equal(minerBitStatus(miner).remaining, 0);
  assert.deepEqual(station.buffer, ['bit_standard']);
  assert.ok(factory.insert(gen.x, gen.y, 'coal', 1, bag).ok);
  advance(factory, world, 2, undefined, { network });
  assert.ok(minerBitStatus(miner).remaining > 0);
  assert.deepEqual(station.buffer, []);
  advance(factory, world, 2, undefined, { network });
  assert.equal(bag.bit_standard, 0);
  assert.deepEqual(station.output, []);
  assert.deepEqual(new Factory(factory.snapshot()).snapshot(), factory.snapshot());
});

test('a researched service gantry can reach across two open tiles without passing through a wall', () => {
  const world = new World('maintenance-gantry');
  const factory = new Factory([
    { id: 'generator', x: -13, y: -1, dir: 1, buffer: ['coal'] },
    { id: 'maintenance_station', x: -11, y: -1, dir: 1, buffer: ['bit_standard'] },
    { id: 'miner', x: -7, y: -1, dir: 1, bit: 'bit_standard', bitWear: DRILL_BITS.bit_standard.durability },
  ]);
  const network = new PowerNetwork();
  const gen = factory.at(-13, -1);
  const station = factory.at(-11, -1);
  const miner = factory.at(-7, -1);
  assert.ok(network.connect('copper_cable', gen, station, factory, world).ok);
  advance(factory, world, 2, undefined, { network });
  assert.equal(minerBitStatus(miner).remaining, 0);

  assert.ok(world.set(-9, -1, MAT.BRICK));
  advance(factory, world, 2, undefined, { network, serviceGantry: true });
  assert.deepEqual(station.buffer, ['bit_standard']);
  assert.equal(gen.fuel, 0);
  assert.ok(world.set(-9, -1, MAT.AIR));

  advance(factory, world, 2, undefined, { network, serviceGantry: true });
  assert.ok(minerBitStatus(miner).remaining > 0);
  assert.equal(station.buffer.length, 0);
});

test('chargers and lifts reserve real power only when requested', () => {
  const world = new World('powered-devices');
  const factory = new Factory();
  const network = new PowerNetwork();
  const bag = { generator: 1, charge_small: 1, lift_personnel: 1, coal: 1 };
  const generator = factory.place('generator', -11, -1, 1, world, bag).object;
  const charger = factory.place('charge_small', -9, -1, 1, world, bag).object;
  const lift = factory.place('lift_personnel', -7, -1, 1, world, bag).object;
  assert.equal(BUILD[charger.id].minCable, CHARGERS[charger.id].rank);
  assert.equal(BUILD[lift.id].speed, LIFTS[lift.id].speed);
  assert.equal(BUILD.cargo_lift.kind, 'belt');
  assert.ok(factory.insert(generator.x, generator.y, 'coal', 1, bag).ok);
  assert.ok(network.connect('copper_cable', generator, charger, factory, world).ok);
  advance(factory, world, 1, undefined, { network });
  assert.equal(charger.status, 'Standby');
  assert.equal(lift.status, 'Standby');
  assert.equal(generator.fuel, 0);

  advance(factory, world, 1, undefined, { network, needsPower: machine => machine === charger || machine === lift });
  assert.equal(charger.powered, true);
  assert.equal(charger.status, 'Charging');
  assert.equal(lift.powered, false);
  assert.match(lift.status, /rank 1/);
  assert.ok(generator.fuel > 0);

  assert.ok(network.connect('copper_cable', generator, lift, factory, world).ok);
  advance(factory, world, 1, undefined, { network, needsPower: machine => machine === lift });
  assert.equal(charger.powered, false);
  assert.equal(lift.active, true);
  assert.equal(lift.status, 'Lift powered');
  assert.deepEqual(lift.output, []);
  assert.deepEqual(new Factory(factory.snapshot()).snapshot(), factory.snapshot());
});

test('all five elevator models use machine footprints and rails stay a station supply', () => {
  const expected = ['lift_personnel', 'lift_cargo', 'lift_industrial', 'lift_high_speed', 'lift_atlas'];
  assert.deepEqual(Object.keys(LIFTS), expected);
  const factory = new Factory();
  const world = new World('elevator-models');
  for (const [index, id] of expected.entries()) {
    const model = LIFTS[id];
    const kit = BUILD[id];
    assert.equal(kit.kind, 'lift');
    assert.equal(kit.minCable, model.rank);
    assert.equal(kit.w, model.w);
    assert.equal(kit.h, model.h);
    const x = index * 6 + 4;
    const bag = { [id]: 1 };
    const installed = factory.place(id, x, -1, 1, world, bag);
    assert.equal(installed.ok, true, id);
    assert.equal(factory.at(x + kit.w - 1, -1), installed.object);
  }
  assert.deepEqual(new Factory(factory.snapshot()).snapshot(), factory.snapshot());
  const bag = { lift_rail: 4 };
  assert.match(factory.place('lift_rail', 0, -1, 1, world, bag).reason, /elevator station/i);
  assert.equal(bag.lift_rail, 4);
  assert.equal(world.get(0, -1), MAT.AIR);
  assert.throws(() => validateFactorySnapshot([{ id: 'lift_rail', x: 0, y: -1, dir: 1 }]), /footprint/i);
});
