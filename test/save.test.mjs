import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeReadingCode } from '../js/research.js';
import { GAME_VERSION, SAVE_FILENAME, SAVE_VERSION, SaveStore, validateSave } from '../js/save.js';
import { MAT, World } from '../js/world.js';

const LEGACY_KEY = 'terraforge.frontier.v1';

const starterGear = () => ({ light: 'basic', lights: ['basic'], scanner: null, scanners: [], energy: 100 });
const starterResearch = () => ({ points: 0, unlocked: [], redeemed: [] });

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
  const world = new World(seed);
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

function snapshot(seed) {
  const stageThree = stageThreeSnapshot(seed);
  const world = new World(stageThree.world.seed, stageThree.world);
  world.set(6, -2, MAT.PLATFORM);
  return {
    ...stageThree, version: SAVE_VERSION, gameVersion: GAME_VERSION, world: { ...world.snapshot(), events: [] },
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
  const old = snapshot();
  old.gameVersion = '0.5.0';
  delete old.vehicles;
  delete old.mounted;
  delete old.gear;
  assert.deepEqual(validateSave(old), { ...old, vehicles: [], mounted: null, gear: starterGear() });
});

test('older mounted worlds keep their rig and receive starter exploration gear', () => {
  const old = snapshot();
  old.gameVersion = '0.6.0';
  old.vehicles = [{ id: 'mini', x: 52, y: -23, facing: 1, cargo: { copper: 8 } }];
  old.mounted = 0;
  delete old.gear;
  assert.deepEqual(validateSave(old), { ...old, gear: starterGear() });
});

test('portable and local saves preserve upgraded light, mounted radar ownership, and drill charge', async () => {
  const store = openStore();
  const state = snapshot();
  state.vehicles = [{ id: 'deep', x: 60, y: -61, facing: 1, cargo: {} }];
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
    { id: 'mini', x: 49.75, y: -23, facing: -1, cargo: { dirt: 52, copper: 8 } },
    { id: 'muncher', x: 311.25, y: -32, facing: 1, cargo: {} },
  ];
  state.mounted = 0;
  await store.save(state);
  assert.deepEqual(await store.load(), state);
  assert.deepEqual(await openStore().import((await store.export()).text), state);
});

test('pre-Stage-8 saves get an empty recovery locker and bootstrap the latest known quake', () => {
  const old = snapshot();
  old.gameVersion = '0.7.0';
  delete old.world.events;
  delete old.recovery;
  assert.deepEqual(validateSave(old), { ...old, world: { ...old.world, events: [] }, recovery: {} });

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
  state.recovery = { crate: 1, copper: 4, copper_ingot: 2 };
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
  const old = snapshot();
  old.gameVersion = '0.8.0';
  old.recovery = { crate: 1 };
  delete old.research;
  assert.deepEqual(validateSave(old), { ...old, research: starterResearch() });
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
    { vehicles: [{ ...machine, cargo: { copper: 8, dirt: 53 } }] },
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
  opening.vehicles = [{ id: 'mini', x: 52, y: -23, facing: 1, cargo: { copper: 8 } }];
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
