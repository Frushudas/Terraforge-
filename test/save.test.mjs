import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DRILL_BITS, VEHICLES, defaultDrillBit } from '../js/equipment.js';
import { BATTERIES, CABLES, CHARGERS, LIFTS } from '../js/power.js';
import { makeReadingCode } from '../js/research.js';
import { GAME_VERSION, SAVE_FILENAME, SAVE_VERSION, SaveStore, validateSave } from '../js/save.js';
import { LEGACY_WORLD_GENERATION_VERSION, MAT, WORLD_GENERATION_VERSION, World } from '../js/world.js';

const LEGACY_KEY = 'terraforge.frontier.v1';

const starterGear = () => ({ light: 'basic', lights: ['basic'], scanner: null, scanners: [], energy: 100 });
const starterResearch = () => ({ points: 0, unlocked: [], redeemed: [] });
const starterInfra = () => ({ initialized: false, links: [], cells: [], handCell: null, charging: [], transit: null });
const freshBit = id => ({ bit: defaultDrillBit(VEHICLES[id].hardness), bitWear: 0 });

function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem(key, text) { data.set(key, text); },
  };
}

function openStore(storage = memoryStorage(), scope = '/test/') {
  return new SaveStore({ indexedDB: null, storage, scope });
}

function stageTwoSnapshot(seed = 'IT-0248') {
  const world = new World(seed, {}, Date.now(), LEGACY_WORLD_GENERATION_VERSION);
  world.set(4, 0, MAT.AIR);
  const savedWorld = world.snapshot();
  delete savedWorld.events;
  return {
    version: 2, gameVersion: '0.2.0', worldGenerationVersion: 1,
    world: savedWorld, player: { x: 104.25, y: -35, facing: -1 },
    inventory: { dirt: 8, copper: 4 }, stats: { mined: 12, copper: 4, deepest: 5 },
    settings: { controls: 'mobile', sound: false, volume: 0.4 }, rescueWait: 28,
  };
}

function stageThreeSnapshot(seed) {
  const stageTwo = stageTwoSnapshot(seed);
  return {
    ...stageTwo, version: 3, gameVersion: '0.3.0',
    credits: 81, equippedPick: 'iron_pick', ownedPicks: ['tool', 'iron_pick'],
    stats: { ...stageTwo.stats, sold: 7 },
  };
}

function stageFourSnapshot(seed) {
  const stageThree = stageThreeSnapshot(seed);
  const world = new World(stageThree.world.seed, stageThree.world);
  world.set(6, -2, MAT.PLATFORM);
  return {
    ...stageThree, version: 4, gameVersion: '1.0.0', world: { ...world.snapshot(), events: [] },
    kitGranted: true,
    factory: [{ id: 'crate', x: 7, y: -1, dir: 1, buffer: ['copper'], output: [], progress: 0, fuel: 0, drillDepth: 0, lane: 0 }],
    vehicles: [], mounted: null,
    gear: starterGear(),
    recovery: {},
    research: starterResearch(),
    inventory: { ...stageThree.inventory, platform: 3 },
    stats: { ...stageThree.stats, placed: 2, machines: 1 },
  };
}

function snapshot(seed) {
  return { ...stageFourSnapshot(seed), version: SAVE_VERSION, gameVersion: GAME_VERSION, infrastructure: starterInfra() };
}

test('world and preferences survive storage reload and a portable transfer', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  assert.equal(await store.load(), null);
  const state = snapshot();
  assert.deepEqual(await store.save(state), state);
  assert.deepEqual(await openStore(storage).load(), state);
  assert.equal(await openStore(storage, '/another-install/').load(), null);
  const portable = await store.export();
  assert.equal(portable.filename, SAVE_FILENAME);
  const restored = await openStore().import(new Blob([portable.text], { type: 'application/json' }));
  assert.deepEqual(restored, state);
  assert.equal(new World(restored.world.seed, restored.world).get(4, 0), MAT.AIR);
});

test('named worlds preserve the old active save and scope progress and backups to each slot', async () => {
  const storage = memoryStorage();
  const previous = openStore(storage);
  const original = snapshot('old-world');
  const progressed = { ...original, credits: original.credits + 75 };
  await previous.save(original);
  await previous.save(progressed);

  const store = openStore(storage);
  const [legacy] = await store.listWorlds();
  assert.equal(legacy.name, 'Legacy World');
  assert.equal(legacy.seed, 'old-world');
  assert.equal(store.selectedWorldId, null);
  assert.deepEqual(await store.selectWorld(legacy.id), progressed);
  assert.deepEqual(await store.backup(), original);

  const eastState = snapshot('east');
  const westState = snapshot('west');
  const east = await store.createWorld(' Eastern Dig ', eastState);
  const west = await store.createWorld('Western Dig', westState);
  assert.notEqual(west.id, east.id);
  assert.equal(east.seed, 'east');
  assert.equal(store.selectedWorldId, west.id);
  assert.equal(await store.backup(), null);
  await store.save({ ...westState, credits: 202 });
  assert.deepEqual(await store.backup(), westState);

  const changing = store.selectWorld(east.id);
  const lastWestSave = store.save({ ...westState, credits: 240 });
  assert.deepEqual(await changing, eastState);
  await lastWestSave;
  assert.equal(store.selectedWorldId, east.id);
  assert.deepEqual(await store.load(), eastState);
  assert.equal(await store.backup(), null);
  assert.equal((await store.renameWorld(east.id, 'East Prospect')).id, east.id);

  const reopened = openStore(storage);
  assert.deepEqual(new Set((await reopened.listWorlds()).map(({ name }) => name)), new Set(['Legacy World', 'East Prospect', 'Western Dig']));
  assert.equal((await reopened.selectWorld(west.id)).credits, 240);
  assert.equal((await reopened.backup()).credits, 202);
  assert.deepEqual(await reopened.selectWorld(legacy.id), progressed);
  assert.deepEqual(await reopened.backup(), original);
});

test('title imports create independent slots and keep old-format migration records', async () => {
  const store = openStore();
  assert.deepEqual(await store.listWorlds(), []);
  const old = stageTwoSnapshot('from-file');
  const imported = await store.importWorld('Imported Dig', new Blob([JSON.stringify(old)]));
  assert.equal(store.selectedWorldId, imported.id);
  const migrated = validateSave(old);
  assert.deepEqual(await store.load(), migrated);
  assert.deepEqual(await store.backup('migration-v2'), migrated);

  const coastal = snapshot('coastal');
  const second = await store.createWorld('Coastal Dig', coastal);
  await store.import(JSON.stringify(snapshot('replacement')));
  assert.deepEqual(await store.backup('displaced'), coastal);
  assert.equal((await store.load()).world.seed, 'replacement');
  assert.equal((await store.listWorlds()).find(world => world.id === second.id).seed, 'replacement');
  assert.deepEqual(await store.selectWorld(imported.id), migrated);
  assert.equal(await store.backup('displaced'), null);
  await assert.rejects(store.selectWorld('world-missing'), { code: 'world-not-found' });
  await assert.rejects(store.renameWorld('world-missing', 'Missing'), { code: 'world-not-found' });
  await assert.rejects(store.createWorld('   ', coastal), { code: 'world-name' });
  await assert.rejects(store.importWorld('Broken transfer', new Blob(['{'])), { code: 'invalid-json' });
  assert.equal(store.selectedWorldId, imported.id);
  assert.equal((await store.listWorlds()).length, 2);
  assert.equal((await store.selectWorld(second.id)).world.seed, 'replacement');
});

test('a corrupt named legacy world remains selectable for backup recovery', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const backup = snapshot('recoverable');
  storage.setItem(store.localKey, JSON.stringify({ format: 1, saves: { active: { version: 9999 }, rolling: backup } }));
  const [entry] = await store.listWorlds();
  await assert.rejects(store.selectWorld(entry.id), { code: 'future-version' });
  assert.equal(store.selectedWorldId, entry.id);
  assert.deepEqual(await store.restoreBackup(), backup);
  assert.deepEqual(await store.load(), backup);
  assert.equal(JSON.parse(storage.getItem(store.localKey)).saves.displaced.version, 9999);
});

test('construction layers round-trip and wrong-layer terrain IDs cannot replace a save', async () => {
  const plain = snapshot();
  assert.equal('background' in validateSave(plain).world, false);

  const world = new World(plain.world.seed, plain.world);
  assert.equal(world.set(-33, -2, MAT.DOOR_OPEN), true);
  assert.equal(world.setBackground(-33, -2, MAT.BACKGROUND_WALL), true);
  const store = openStore();
  const saved = await store.save({ ...plain, world: world.snapshot() });
  const portable = await store.export();
  const imported = await openStore().import(portable.text);
  assert.deepEqual(imported, saved);
  const restored = new World(imported.world.seed, imported.world);
  assert.equal(restored.get(-33, -2), MAT.DOOR_OPEN);
  assert.equal(restored.getBackground(-33, -2), MAT.BACKGROUND_WALL);

  for (const invalidLayers of [
    { background: [['0,0', [[0, MAT.STEEL_BLOCK]]]] },
    { background: [['0,0', [[0, MAT.AIR]]]] },
    { background: [['0,0', [[0, MAT.BACKGROUND_WALL], [0, MAT.BACKGROUND_WALL]]]] },
    { edits: [['0,0', [[0, MAT.BACKGROUND_WALL]]]] },
  ]) {
    await assert.rejects(store.import({ ...saved, world: { ...saved.world, ...invalidLayers } }), { code: 'invalid-save' });
    assert.deepEqual(await store.load(), saved);
  }
});

test('portable saves preserve both generator versions and a legacy world’s exact ore transition', async () => {
  const legacy = snapshot();
  const world = new World(legacy.world.seed, legacy.world, Date.now(), LEGACY_WORLD_GENERATION_VERSION);
  assert.equal(legacy.worldGenerationVersion, LEGACY_WORLD_GENERATION_VERSION);
  assert.equal('oreGenerationStart' in validateSave(legacy).world, false);
  assert.equal(world.tickCalendar(world.nextEarthquakeAt), true);
  const upgraded = { ...legacy, world: world.snapshot() };
  const store = openStore();
  await store.save(upgraded);
  const imported = await openStore().import((await store.export()).text);
  assert.equal(imported.worldGenerationVersion, LEGACY_WORLD_GENERATION_VERSION);
  assert.equal(imported.world.oreGenerationStart, 1);
  assert.equal(new World('unused', imported.world).oreGenerationStart, 1);

  const newWorld = new World('new generation');
  const fresh = { ...legacy, worldGenerationVersion: WORLD_GENERATION_VERSION, world: newWorld.snapshot() };
  assert.equal(validateSave(fresh).world.oreGenerationStart, 0);
  for (const [source, oreGenerationStart] of [[legacy, 0], [legacy, 1], [upgraded, 2], [fresh, 1], [fresh, null]]) {
    await assert.rejects(store.import({ ...source, world: { ...source.world, oreGenerationStart } }), { code: 'invalid-save' });
    assert.deepEqual(await store.load(), upgraded);
  }
});

test('legacy validation and migration retain the unmodified original save', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const legacy = stageTwoSnapshot();
  legacy.version = 1;
  legacy.factory = [{ marker: 'preserve historical fields in raw backup' }];
  delete legacy.gameVersion;
  delete legacy.worldGenerationVersion;
  delete legacy.settings.volume;
  storage.setItem(LEGACY_KEY, JSON.stringify(legacy));
  const current = await store.load();
  assert.equal(current.version, SAVE_VERSION);
  assert.equal(current.gameVersion, GAME_VERSION);
  assert.equal(current.settings.volume, 0.65);
  assert.deepEqual(current.world, { ...legacy.world, events: [] });
  assert.deepEqual(current.stats, { ...legacy.stats, sold: 0, placed: 0, machines: 0 });
  assert.deepEqual(await store.backup('migration'), current);
  assert.deepEqual(JSON.parse(storage.getItem(LEGACY_KEY)), legacy);
  const records = JSON.parse(storage.getItem(store.localKey)).saves;
  assert.deepEqual(records.migration, legacy);
  assert.deepEqual(records.active, current);
});

test('stage two upgrade preserves the world and every existing recovery point', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const original = stageTwoSnapshot('first-installation');
  original.version = 1;
  original.gameVersion = '0.1.0';
  const active = stageTwoSnapshot('stage-two');
  const rolling = stageTwoSnapshot('rolling');
  const displaced = stageTwoSnapshot('displaced');
  storage.setItem(store.localKey, JSON.stringify({
    format: 1, saves: { active, rolling, displaced, migration: original },
  }));

  const upgraded = await store.load();
  assert.deepEqual(upgraded, {
    ...active, version: SAVE_VERSION, gameVersion: GAME_VERSION,
    world: { ...active.world, events: [] },
    credits: 0, ownedPicks: ['tool'], equippedPick: 'tool',
    factory: [], kitGranted: false,
    vehicles: [], mounted: null,
    gear: starterGear(),
    recovery: {},
    research: starterResearch(),
    infrastructure: starterInfra(),
    stats: { ...active.stats, sold: 0, placed: 0, machines: 0 },
  });
  assert.equal(new World(upgraded.world.seed, upgraded.world).get(4, 0), MAT.AIR);
  let saved = JSON.parse(storage.getItem(store.localKey)).saves;
  assert.deepEqual(saved.migration, original);
  assert.deepEqual(saved['migration-v2'], active);
  assert.deepEqual(saved.displaced, displaced);
  assert.deepEqual(saved.rolling, rolling);

  await store.save({ ...upgraded, credits: 81 });
  assert.deepEqual(await store.backup('migration'), upgraded);
  assert.deepEqual(await store.backup('migration-v2'), upgraded);
  assert.deepEqual(await store.backup('migration-v1'), validateSave(original));
  assert.equal((await store.backup('displaced')).world.seed, 'displaced');
  assert.deepEqual(await store.restoreBackup('migration-v1'), validateSave(original));
  assert.equal((await store.backup('displaced')).credits, 81);
  saved = JSON.parse(storage.getItem(store.localKey)).saves;
  assert.deepEqual(saved.migration, original);
  assert.deepEqual(saved['migration-v2'], active);
});

test('a portable stage two import gets new economy defaults and retains the original', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const old = stageTwoSnapshot();
  const migrated = await store.import(JSON.stringify(old));
  assert.equal(migrated.credits, 0);
  assert.equal(migrated.equippedPick, 'tool');
  assert.deepEqual(migrated.ownedPicks, ['tool']);
  assert.deepEqual(migrated.inventory, old.inventory);
  assert.deepEqual(migrated.player, old.player);
  assert.deepEqual(JSON.parse(storage.getItem(store.localKey)).saves['migration-v2'], old);
});

test('stage three upgrade retains economy progress and existing migration backups', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const active = stageThreeSnapshot('stage-three');
  const migrationV2 = stageTwoSnapshot('stage-two');
  storage.setItem(store.localKey, JSON.stringify({
    format: 1, saves: { active, 'migration-v2': migrationV2 },
  }));
  const migrated = await store.load();
  assert.deepEqual(migrated, {
    ...active, version: SAVE_VERSION, gameVersion: GAME_VERSION,
    world: { ...active.world, events: [] },
    factory: [], kitGranted: false, vehicles: [], mounted: null,
    gear: starterGear(),
    recovery: {},
    research: starterResearch(),
    infrastructure: starterInfra(),
    stats: { ...active.stats, placed: 0, machines: 0 },
  });
  assert.deepEqual(await store.backup('migration'), migrated);
  assert.deepEqual(await store.backup('migration-v3'), migrated);
  assert.deepEqual(await store.backup('migration-v2'), validateSave(migrationV2));
  await store.save({ ...migrated, kitGranted: true });
  assert.equal((await store.load()).kitGranted, true);
  assert.equal((await store.backup('migration')).kitGranted, false);
  const records = JSON.parse(storage.getItem(store.localKey)).saves;
  assert.deepEqual(records['migration-v3'], active);
  assert.deepEqual(records['migration-v2'], migrationV2);
});

test('invalid imports and failed migration leave existing storage intact', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const current = snapshot();
  await store.save(current);
  const stored = storage.getItem(store.localKey);
  await assert.rejects(store.import('{invalid'), { code: 'invalid-json' });
  await assert.rejects(store.import({ ...current, version: 99 }), { code: 'future-version' });
  await assert.rejects(store.import({ ...current, worldGenerationVersion: 99 }), { code: 'future-world-version' });
  const damaged = snapshot();
  damaged.version = 1;
  damaged.world.edits = [['0,0', [[0, 250]]]];
  await assert.rejects(store.import(damaged), { code: 'invalid-save' });
  assert.equal(storage.getItem(store.localKey), stored);
  const legacyStorage = memoryStorage();
  const legacyText = JSON.stringify(damaged);
  legacyStorage.setItem(LEGACY_KEY, legacyText);
  const legacy = openStore(legacyStorage);
  await assert.rejects(legacy.load(), { code: 'invalid-save' });
  assert.equal(legacyStorage.getItem(LEGACY_KEY), legacyText);
  assert.equal(legacyStorage.getItem(legacy.localKey), null);

  damaged.version = 2;
  const damagedStageTwo = JSON.stringify({ format: 1, saves: { active: damaged } });
  legacyStorage.setItem(legacy.localKey, damagedStageTwo);
  await assert.rejects(legacy.load(), { code: 'invalid-save' });
  assert.equal(legacyStorage.getItem(legacy.localKey), damagedStageTwo);
});

test('stage three validation rejects invalid currency, ownership, or sold counts before storage changes', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const current = snapshot();
  await store.save(current);
  const stored = storage.getItem(store.localKey);
  for (const fields of [
    { credits: -1 }, { credits: 0.5 }, { credits: '81' }, { credits: undefined },
    { ownedPicks: ['iron_pick'] }, { ownedPicks: ['tool', 'tool', 'iron_pick'] },
    { ownedPicks: ['tool', 'iron_pick', 'constructor'] }, { ownedPicks: 'tool' },
    { equippedPick: 'steel_pick' }, { equippedPick: undefined },
    { stats: { ...current.stats, sold: -1 } }, { stats: { ...current.stats, sold: undefined } },
  ]) {
    await assert.rejects(store.import({ ...current, ...fields }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
});

test('validating factory footprints and stored contents protects the current construction save', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const current = snapshot();
  await store.save(current);
  const stored = storage.getItem(store.localKey);
  const [crate] = current.factory;
  for (const factory of [
    [{ ...crate, id: 'ladder' }], [{ ...crate, id: 'no_such_machine' }],
    [{ ...crate, x: -4097 }], [{ ...crate, x: 1.5 }], [{ ...crate, y: 1200 }],
    [{ ...crate, dir: 0 }], [{ ...crate, buffer: ['not_a_material'] }],
    [{ ...crate, progress: -1 }], [crate, { ...crate }],
  ]) {
    await assert.rejects(store.import({ ...current, factory }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
  const saved = await store.load();
  assert.deepEqual(saved.factory, current.factory);
  assert.equal(new World(saved.world.seed, saved.world).get(6, -2), MAT.PLATFORM);
  assert.deepEqual(saved.inventory, current.inventory);
  await assert.rejects(store.import({ ...current, kitGranted: null }), { code: 'invalid-save' });
  await assert.rejects(store.import({ ...current, stats: { ...current.stats, placed: -1 } }), { code: 'invalid-save' });
});

test('earlier schema four saves get an empty garage without changing their progress', () => {
  const old = stageFourSnapshot();
  old.gameVersion = '0.5.0';
  delete old.vehicles;
  delete old.mounted;
  delete old.gear;
  assert.deepEqual(validateSave(old), {
    ...old, version: SAVE_VERSION, gameVersion: GAME_VERSION, vehicles: [], mounted: null,
    gear: starterGear(), infrastructure: starterInfra(),
  });
});

test('older mounted worlds keep their rig and receive starter exploration gear', () => {
  const old = stageFourSnapshot();
  old.gameVersion = '0.6.0';
  old.vehicles = [{ id: 'mini', x: 52, y: -23, facing: 1, cargo: { copper: 8 } }];
  old.mounted = 0;
  delete old.gear;
  assert.deepEqual(validateSave(old), {
    ...old, version: SAVE_VERSION, gameVersion: GAME_VERSION, vehicles: [{ ...old.vehicles[0], cell: null, ...freshBit('mini') }],
    gear: starterGear(), infrastructure: starterInfra(),
  });
});

test('portable and local saves preserve upgraded light, mounted radar ownership, and drill charge', async () => {
  const store = openStore();
  const state = snapshot();
  state.vehicles = [{ id: 'deep', x: 60, y: -61, facing: 1, cargo: {}, cell: null, ...freshBit('deep') }];
  state.mounted = 0;
  state.gear = {
    light: 'industrial', lights: ['basic', 'industrial'],
    scanner: 'radar', scanners: ['portable', 'radar'], energy: 59.625,
  };
  await store.save(state);
  assert.deepEqual(await store.load(), state);
  assert.deepEqual(await openStore().import((await store.export()).text), state);
  assert.deepEqual(validateSave({ ...state, mounted: null }).gear, state.gear);
});

test('invalid exploration gear leaves the active save unchanged', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const state = snapshot();
  await store.save(state);
  const stored = storage.getItem(store.localKey);
  for (const fields of [
    { light: 'deep' }, { lights: ['basic', 'basic'] }, { lights: ['improved'] },
    { lights: ['basic', 'constructor'] }, { scanner: 'radar' }, { scanner: undefined },
    { scanners: [1] }, { scanners: ['invalid'] }, { scanners: ['portable', 'portable'] },
    { energy: -1 }, { energy: 100.01 }, { energy: Infinity }, { energy: '100' },
  ]) {
    await assert.rejects(store.import({ ...state, gear: { ...state.gear, ...fields } }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
});

test('a mounted vehicle and its full cargo survive local and portable saves', async () => {
  const store = openStore();
  const state = snapshot();
  state.vehicles = [
    { id: 'mini', x: 49.75, y: -23, facing: -1, cargo: { dirt: VEHICLES.mini.cargo - 8, copper: 8 }, cell: null, ...freshBit('mini') },
    { id: 'muncher', x: 311.25, y: -32, facing: 1, cargo: {}, cell: null, ...freshBit('muncher') },
  ];
  state.mounted = 0;
  await store.save(state);
  assert.deepEqual(await store.load(), state);
  assert.deepEqual(await openStore().import((await store.export()).text), state);
});

test('older rigs receive full compatible bits and new saves retain exact wear and broken bits', async () => {
  const state = snapshot('rig-bits');
  state.vehicles = Object.values(VEHICLES).map(({ id, height }, index) => ({
    id, x: index * 160, y: -height, facing: 1, cargo: {}, cell: null,
  }));
  const validated = validateSave(state);
  for (const [index, rig] of validated.vehicles.entries()) {
    assert.ok(DRILL_BITS[rig.bit].hardness >= VEHICLES[rig.id].hardness);
    assert.equal(rig.bitWear, 0);
    assert.equal('bit' in state.vehicles[index], false);
  }

  const carbide = DRILL_BITS.bit_carbide;
  const experimental = DRILL_BITS.bit_experimental;
  Object.assign(validated.vehicles[0], { bit: carbide.id, bitWear: carbide.durability / 2.5 });
  Object.assign(validated.vehicles[1], { bit: experimental.id, bitWear: experimental.durability });
  const store = openStore();
  assert.deepEqual(await store.save(validated), validated);
  assert.deepEqual(await openStore().import((await store.export()).text), validated);

  const [rig, ...remaining] = validated.vehicles;
  const [oldRig] = state.vehicles;
  for (const malformed of [
    { ...oldRig, bit: carbide.id }, { ...oldRig, bitWear: 0 }, { ...rig, bit: 'constructor' },
    { ...rig, bit: null }, { ...rig, bitWear: -0.01 }, { ...rig, bitWear: '1' },
    { ...rig, bitWear: carbide.durability + 0.01 }, { ...rig, bitWear: Infinity },
  ]) {
    await assert.rejects(store.import({ ...validated, vehicles: [malformed, ...remaining] }), { code: 'invalid-save' });
    assert.deepEqual(await store.load(), validated);
  }
});

test('pre-Stage-8 saves get an empty recovery locker and bootstrap the latest known quake', () => {
  const old = stageFourSnapshot();
  old.gameVersion = '0.7.0';
  delete old.world.events;
  delete old.recovery;
  assert.deepEqual(validateSave(old), {
    ...old, version: SAVE_VERSION, gameVersion: GAME_VERSION,
    world: { ...old.world, events: [] }, recovery: {}, infrastructure: starterInfra(),
  });

  old.world.generation = 4;
  old.world.lastEarthquakeAt = Date.UTC(2026, 0, 3);
  old.world.nextEarthquakeAt = Date.UTC(2026, 1, 4);
  assert.deepEqual(validateSave(old).world.events, [
    { type: 'earthquake', at: old.world.lastEarthquakeAt, generation: 4 },
  ]);
});

test('quake history, the schedule, and recovered kits and materials survive transfers', async () => {
  const store = openStore();
  const state = snapshot();
  state.world.events = [
    { type: 'earthquake', at: Date.UTC(2026, 0, 3), generation: 3 },
    { type: 'earthquake', at: Date.UTC(2026, 1, 4), generation: 4 },
  ];
  state.world.generation = 4;
  state.world.lastEarthquakeAt = Date.UTC(2026, 1, 4);
  state.world.nextEarthquakeAt = Date.UTC(2026, 2, 20);
  state.recovery = { crate: 1, copper: 4, copper_ingot: 2, copper_cable: 3 };
  await store.save(state);
  assert.deepEqual(await store.load(), state);
  assert.deepEqual(await openStore().import((await store.export()).text), state);
});

test('invalid earthquake records and recovered items cannot replace a save', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const state = snapshot();
  await store.save(state);
  const stored = storage.getItem(store.localKey);
  const first = { type: 'earthquake', at: Date.UTC(2026, 0, 3), generation: 1 };
  const last = { type: 'earthquake', at: Date.UTC(2026, 1, 4), generation: 2 };
  const world = { ...state.world, generation: 2, lastEarthquakeAt: last.at, nextEarthquakeAt: Date.UTC(2026, 2, 20) };
  for (const events of [
    null, {}, [], [last, first], [first, { ...last, at: first.at }], [first, { ...last, type: 'unknown' }],
    [{ ...first, at: -1 }, last], [{ ...first, at: 1.5 }, last], [{ ...first, generation: 0 }, last],
    [first, { ...last, generation: 1 }], [first, { ...last, generation: 3 }], [first],
  ]) {
    await assert.rejects(store.import({ ...state, world: { ...world, events } }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
  for (const recovery of [null, [], { not_a_real_item: 1 }, { copper: -1 }, { crate: 1.25 }, { steel_pick: 1 }]) {
    await assert.rejects(store.import({ ...state, recovery }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
});

test('pre-Stage-9 saves keep their world progress and gain an empty research ledger', () => {
  const old = stageFourSnapshot();
  old.gameVersion = '0.8.0';
  old.recovery = { crate: 1 };
  delete old.research;
  assert.deepEqual(validateSave(old), {
    ...old, version: SAVE_VERSION, gameVersion: GAME_VERSION, research: starterResearch(), infrastructure: starterInfra(),
  });
});

test('research ownership, points and redeemed codes survive storage and portable copies', async () => {
  const store = openStore();
  const state = snapshot();
  state.research = {
    points: 5,
    unlocked: ['deep_hand_tools', 'field_surveys'],
    redeemed: [makeReadingCode(7, 'BOOKA001'), makeReadingCode(4, 'BOOKB002')],
  };
  await store.save(state);
  assert.deepEqual(await store.load(), state);
  assert.deepEqual(await openStore().import((await store.export()).text), state);
  await store.save({ ...state, research: { ...state.research, points: 3 } });
  assert.deepEqual(await store.backup(), state);
  assert.deepEqual(await store.restoreBackup(), state);
});

test('malformed research and reused code nonces cannot replace a save', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const state = snapshot();
  await store.save(state);
  const stored = storage.getItem(store.localKey);
  const code = makeReadingCode(4, 'BOOKA001');
  const sameNonce = makeReadingCode(7, 'BOOKA001');
  assert.notEqual(code, sameNonce);
  for (const fields of [
    { points: -1 }, { points: 1.5 }, { points: '7' }, { points: Infinity },
    { unlocked: ['not_a_technology'] }, { unlocked: ['fast_transport', 'fast_transport'] },
    { unlocked: ['constructor'] }, { redeemed: ['not-a-code'] }, { redeemed: [code.toLowerCase()] },
    { redeemed: [code, code] }, { redeemed: [code, sameNonce] },
  ]) {
    await assert.rejects(store.import({ ...state, research: { ...state.research, ...fields } }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
});

test('invalid vehicle and cargo imports leave the current save unchanged', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const state = snapshot();
  await store.save(state);
  const stored = storage.getItem(store.localKey);
  const machine = { id: 'mini', x: 52, y: -23, facing: 1, cargo: { copper: 8 } };
  for (const fields of [
    { vehicles: null }, { vehicles: [{ ...machine, id: 'constructor' }] },
    { vehicles: [{ ...machine, x: Infinity }] }, { vehicles: [{ ...machine, x: 4096 * 24 }] },
    { vehicles: [{ ...machine, y: 1200 * 24 }] }, { vehicles: [{ ...machine, facing: 0 }] },
    { vehicles: [{ ...machine, cargo: { copper: 8, dirt: VEHICLES.mini.cargo - 7 } }] },
    { vehicles: [{ ...machine, cargo: { copper: -1 } }] },
    { vehicles: [{ ...machine, cargo: { copper_ingot: 1 } }] },
    { vehicles: [machine], mounted: 1 }, { vehicles: [machine], mounted: '0' }, { mounted: 0 },
  ]) {
    await assert.rejects(store.import({ ...state, ...fields }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
});

test('queued save commits and a failed write preserve active and rolling backups', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const first = snapshot('first');
  const second = snapshot('second');
  await Promise.all([store.save(first), store.save(second)]);
  assert.deepEqual(await store.load(), second);
  assert.deepEqual(await store.backup(), first);
  storage.setItem = () => { throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); };
  await assert.rejects(store.save(snapshot('third')), { code: 'storage-full' });
  assert.deepEqual(await store.load(), second);
  assert.deepEqual(await store.backup(), first);
});

test('release-only writes and empty-stack cleanup preserve the previous recovery point', async () => {
  const storage = memoryStorage();
  const stageNine = openStore(storage);
  const opening = snapshot('release-update');
  opening.gameVersion = '0.9.0';
  opening.vehicles = [{ id: 'mini', x: 52, y: -23, facing: 1, cargo: { copper: 8 }, cell: null, ...freshBit('mini') }];
  opening.research = { points: 3, unlocked: ['field_surveys'], redeemed: [makeReadingCode(8, 'BOOKA001')] };
  await stageNine.save(opening);
  const active = { ...opening, inventory: { ...opening.inventory, copper: 0 }, player: { ...opening.player, x: 113 } };
  await stageNine.save(active);

  const release = openStore(storage);
  const saved = await release.load();
  assert.deepEqual(saved, active);
  const inventory = { ...saved.inventory };
  delete inventory.copper;
  const updated = { ...saved, gameVersion: GAME_VERSION, inventory };
  await release.save(updated);
  await release.save(updated);
  assert.deepEqual(await release.load(), updated);
  assert.deepEqual(await release.backup(), opening);

  const fieldChange = { ...updated, credits: updated.credits + 1 };
  await release.save(fieldChange);
  assert.deepEqual(await release.backup(), updated);
  assert.deepEqual(await release.load(), fieldChange);
});

test('replacing a world preserves the displaced save independently of later autosaves', async () => {
  const store = openStore();
  const before = snapshot('original');
  await store.save(before);
  before.player.x += 8;
  const liveOptions = { current: before };
  await assert.rejects(store.import('{}', liveOptions), { code: 'invalid-save' });
  assert.notEqual((await store.load()).player.x, before.player.x);
  assert.equal(await store.backup(), null);
  const imported = await store.import(JSON.stringify(snapshot('replacement')), liveOptions);
  imported.player.x += 8;
  await store.save(imported);
  assert.equal((await store.backup()).world.seed, 'replacement');
  assert.deepEqual(await store.backup('displaced'), before);
  assert.deepEqual(await store.restoreBackup('displaced'), before);
  assert.deepEqual(await store.load(), before);
  assert.deepEqual(await store.backup('displaced'), imported);
});

test('terrain validation rejects invalid coordinates and duplicate edits', () => {
  for (const edits of [
    [['0,0', [[1024, MAT.AIR]]]],
    [['128,0', [[0, MAT.DIRT]]]],
    [['0,0', [[0, MAT.DIRT], [0, MAT.AIR]]]],
    [['0,0', [[0, MAT.BEDROCK]]]],
    [['0,0', [[0, MAT.DIRT]]], ['0,0', [[1, MAT.AIR]]]],
  ]) {
    const state = snapshot();
    state.world.edits = edits;
    assert.throws(() => validateSave(state), { code: 'invalid-save' });
  }
});

test('Deepworks migrates the former tool, rig, and research state while retaining the raw schema four save', async () => {
  const storage = memoryStorage();
  const store = openStore(storage);
  const active = stageFourSnapshot('before-deepworks');
  active.ownedPicks = ['tool', 'iron_pick', 'electric'];
  active.equippedPick = 'electric';
  active.vehicles = [{ id: 'deep', x: 65, y: -61, facing: 1, cargo: { copper: 4 } }];
  active.mounted = 0;
  active.gear.energy = 37.25;
  active.research = {
    points: 17,
    unlocked: ['heavy_excavation', 'mantle_excavation', 'freight_handling', 'field_surveys'],
    redeemed: [makeReadingCode(5, 'DEEPBOOK')],
  };
  const rolling = stageFourSnapshot('last-checkpoint');
  const older = stageThreeSnapshot('earlier-migration');
  storage.setItem(store.localKey, JSON.stringify({ format: 1, saves: { active, rolling, 'migration-v3': older } }));

  const migrated = await store.load();
  assert.deepEqual(migrated, {
    ...active, version: SAVE_VERSION, gameVersion: GAME_VERSION, infrastructure: starterInfra(),
    vehicles: [{ ...active.vehicles[0], cell: null, ...freshBit('deep') }],
    research: { ...active.research, unlocked: [
      ...active.research.unlocked, 'industrial_excavation', 'earthbreaker_licence', 'freight_storage', 'industrial_lighting',
    ] },
  });
  const persisted = JSON.parse(storage.getItem(store.localKey)).saves;
  assert.deepEqual(persisted['migration-v4'], active);
  assert.deepEqual(persisted['migration-v3'], older);
  assert.deepEqual(persisted.rolling, rolling);
  assert.deepEqual(await store.backup('migration'), migrated);
  assert.deepEqual(await store.backup('migration-v4'), migrated);
  assert.deepEqual(await store.backup('migration-v3'), validateSave(older));
  assert.deepEqual(await openStore().import(JSON.stringify(active)), migrated);
  assert.deepEqual(validateSave({ ...migrated, research: active.research }).research, active.research);
});

function poweredSnapshot() {
  const state = snapshot('deepworks-power');
  const machine = state.factory[0];
  state.factory.push(
    { ...machine, id: 'generator', x: 9, buffer: [], fuel: 23 },
    { ...machine, id: CHARGERS.charge_small.id, x: 10, buffer: [] },
    { ...machine, id: LIFTS.lift_atlas.id, x: 13, buffer: [] },
    { ...machine, id: LIFTS.lift_atlas.id, x: 13, y: 15, buffer: [] },
  );
  state.vehicles = [{ id: 'heavy', x: 49.75, y: -42, facing: -1, cargo: { dirt: 22 }, cell: 2, ...freshBit('heavy') }];
  state.mounted = 0;
  const world = new World(state.world.seed, state.world);
  for (let x = 13; x < 19; x++) for (let y = -1; y <= 15; y++) world.set(x, y, MAT.AIR);
  state.world = world.snapshot();
  state.infrastructure = {
    initialized: true,
    links: [{ id: CABLES.copper_cable.id, from: { x: 9, y: -1 }, to: { x: 10, y: -1 } }],
    cells: [
      { id: 1, type: BATTERIES.small_battery.id, charge: 15.625 },
      { id: 2, type: BATTERIES.vehicle_battery_plus.id, charge: 941.75 },
      { id: 3, type: BATTERIES.small_battery_plus.id, charge: 87.5 },
    ],
    handCell: 1,
    charging: [{ x: 10, y: -1, cell: 3 }],
    transit: { x: 13, fromY: -1, toY: 15 },
  };
  return state;
}

test('Deepworks infrastructure, exact battery charges, and shaft travel survive local and portable saves', async () => {
  const state = poweredSnapshot();
  const storage = memoryStorage();
  const store = openStore(storage);
  assert.deepEqual(await store.save(state), state);
  assert.deepEqual(await openStore(storage).load(), state);
  assert.deepEqual(await openStore().import((await store.export()).text), state);
});

test('lift rail extensions and the exact platform position survive save transfer', async () => {
  const state = poweredSnapshot();
  const shaft = { id: 'lift_atlas', x: 13, topY: -9, bottomY: 28, floor: 144.375 };
  state.infrastructure.shafts = [shaft];
  state.infrastructure.transit = null;
  const store = openStore();
  assert.deepEqual(await store.save(state), state);
  const portable = await store.export();
  assert.deepEqual((await openStore().import(portable.text)).infrastructure.shafts, [shaft]);
  assert.equal('shafts' in validateSave(poweredSnapshot()).infrastructure, false);

  for (const shafts of [
    null, [shaft, shaft], [{ ...shaft, id: 'constructor' }], [{ ...shaft, x: 12 }],
    [{ ...shaft, topY: 16 }], [{ ...shaft, bottomY: 1200 }], [{ ...shaft, bottomY: -10 }],
    [{ ...shaft, floor: 696.01 }], [{ ...shaft, floor: -192.01 }], [{ ...shaft, floor: Infinity }],
  ]) {
    const invalid = { ...state, infrastructure: { ...state.infrastructure, shafts } };
    await assert.rejects(store.import(invalid), { code: 'invalid-save' });
    assert.deepEqual(await store.load(), state);
  }
});

test('active lift trips preserve occupants and controls while rejecting invalid riders and stops', async () => {
  const state = poweredSnapshot();
  state.mounted = null;
  state.vehicles.push({ id: 'muncher', x: 320, y: 112.375, facing: 1, cargo: {}, cell: null, ...freshBit('muncher') });
  state.infrastructure.shafts = [{ id: 'lift_atlas', x: 13, topY: -9, bottomY: 28, floor: 144.375 }];
  state.infrastructure.transit = { x: 13, fromY: 15, toY: -1, call: true, riders: [1, 0],
    passenger: true, paused: true, align: false };
  const store = openStore();
  await store.save(state);
  const imported = await openStore().import((await store.export()).text);
  assert.deepEqual(imported.infrastructure, state.infrastructure);

  const { transit, shafts } = state.infrastructure;
  for (const fields of [
    { transit: { ...transit, riders: [0, 0] } }, { transit: { ...transit, riders: [2] } },
    { transit: { ...transit, riders: ['1'] } }, { transit: { ...transit, riders: null } },
    { transit: { ...transit, call: 'true' } }, { transit: { ...transit, passenger: 1 } },
    { transit: { ...transit, paused: null } }, { transit: { ...transit, align: 0 } },
    { transit: { ...transit, toY: 7 } }, { shafts: [] }, { shafts: [{ ...shafts[0], topY: 0 }] },
  ]) {
    await assert.rejects(store.import({ ...state, infrastructure: { ...state.infrastructure, ...fields } }), { code: 'invalid-save' });
    assert.deepEqual(await store.load(), state);
  }

  const narrow = 'lift_personnel';
  const factory = state.factory.map(machine => machine.id === 'lift_atlas' ? { ...machine, id: narrow } : machine);
  const infrastructure = { ...state.infrastructure, shafts: [{ ...shafts[0], id: narrow }] };
  await assert.rejects(store.import({ ...state, factory, infrastructure }), { code: 'invalid-save' });
  assert.deepEqual(await store.load(), state);
});

test('invalid Deepworks references and incompatible batteries cannot replace a save', async () => {
  const state = poweredSnapshot();
  const storage = memoryStorage();
  const store = openStore(storage);
  await store.save(state);
  const stored = storage.getItem(store.localKey);
  const [link] = state.infrastructure.links;
  const [hand, vehicle, queued] = state.infrastructure.cells;
  const [charge] = state.infrastructure.charging;
  const [rig] = state.vehicles;
  for (const fields of [
    { initialized: 'yes' }, { links: null }, { links: [{ ...link, id: 'constructor' }] },
    { links: [{ ...link, to: { x: 11, y: -1 } }] }, { links: [{ ...link, to: link.from }] },
    { links: [link, { ...link, from: link.to, to: link.from }] },
    { cells: [hand, hand, vehicle, queued] }, { cells: [{ ...hand, id: 0 }, vehicle, queued] },
    { cells: [{ ...hand, type: 'constructor' }, vehicle, queued] },
    { cells: [{ ...hand, charge: BATTERIES.small_battery.capacity + 0.1 }, vehicle, queued] },
    { cells: [hand, { ...vehicle, type: BATTERIES.vehicle_battery.id, charge: 800 }, queued] },
    { handCell: 99 }, { handCell: 2 }, { charging: null }, { charging: [charge, charge] },
    { charging: [{ ...charge, cell: 1 }] }, { charging: [{ ...charge, cell: 2 }] },
    { charging: [{ ...charge, x: 11 }] }, { transit: { x: 13, fromY: -1, toY: -1 } },
    { transit: { x: 12, fromY: -1, toY: 15 } }, { transit: { x: 13, fromY: -1, toY: 1200 } },
  ]) {
    await assert.rejects(store.import({ ...state, infrastructure: { ...state.infrastructure, ...fields } }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
  for (const vehicles of [[{ ...rig, cell: 0 }], [{ ...rig, cell: 1 }], [{ ...rig, cell: 999 }], [rig, { ...rig, x: 179 }]]) {
    await assert.rejects(store.import({ ...state, vehicles }), { code: 'invalid-save' });
    assert.equal(storage.getItem(store.localKey), stored);
  }
  const narrowLifts = state.factory.map(machine => machine.id === LIFTS.lift_atlas.id
    ? { ...machine, id: LIFTS.lift_personnel.id } : machine);
  await assert.rejects(store.import({ ...state, factory: narrowLifts }), { code: 'invalid-save' });
  assert.equal(storage.getItem(store.localKey), stored);
});

test('away factory settings and a valid departure survive portable saves', () => {
  const opening = snapshot('away-checkpoint');
  const at = 1_800_000_000_000;
  const enabled = { ...opening, settings: { ...opening.settings, offlineFactory: true }, factoryAwayAt: at };
  const validated = validateSave(enabled);
  assert.equal(validated.factoryAwayAt, at);
  assert.equal(validated.settings.offlineFactory, true);
  assert.throws(() => validateSave({ ...opening, factoryAwayAt: at }), /departure/);
  assert.throws(() => validateSave({ ...enabled, factoryAwayAt: 'tomorrow' }), /departure/);
});
