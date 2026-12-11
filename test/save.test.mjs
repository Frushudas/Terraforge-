import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAME_VERSION, SAVE_FILENAME, SAVE_VERSION, SaveStore, validateSave } from '../js/save.js';
import { MAT, World } from '../js/world.js';

const LEGACY_KEY = 'terraforge.frontier.v1';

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

function snapshot(seed = 'IT-0248') {
  const world = new World(seed);
  world.set(4, 0, MAT.AIR);
  return {
    version: SAVE_VERSION, gameVersion: GAME_VERSION, worldGenerationVersion: 1,
    world: world.snapshot(), player: { x: 104.25, y: -35, facing: -1 },
    inventory: { dirt: 8, copper: 4 }, stats: { mined: 12, copper: 4, deepest: 5 },
    settings: { controls: 'mobile', sound: false, volume: 0.4 }, rescueWait: 28,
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
  const legacy = snapshot();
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
  assert.deepEqual(current.world, legacy.world);
  assert.deepEqual(current.stats, legacy.stats);
  assert.deepEqual(await store.backup('migration'), current);
  assert.deepEqual(JSON.parse(storage.getItem(LEGACY_KEY)), legacy);
  const records = JSON.parse(storage.getItem(store.localKey)).saves;
  assert.deepEqual(records.migration, legacy);
  assert.deepEqual(records.active, current);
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
