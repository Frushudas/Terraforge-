import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIR, CHUNK_SIZE, LEGACY_WORLD_GENERATION_VERSION, MAT, MATERIALS, ORE_PROFILES, REINFORCEMENT_LIMIT,
  WORLD_DEPTH, WORLD_GENERATION_VERSION, World, isPlatform,
} from '../js/world.js';

const START = 1_800_000_000_000;
const DAY = 86_400_000;

test('generation is repeatable across chunk boundaries and gives the starter field accessible ores', () => {
  const first = new World('TF-0248', {}, START);
  const second = new World('TF-0248', {}, START);
  const different = new World('pond-lantern', {}, START);
  let differentTiles = 0;
  for (let x = -CHUNK_SIZE - 3; x < CHUNK_SIZE + 3; x++) {
    for (let y = -2; y < 70; y++) {
      assert.equal(first.get(x, y), second.get(x, y));
      differentTiles += first.get(x, y) !== different.get(x, y);
    }
  }
  assert.ok(differentTiles > 500);
  assert.equal(first.surfaceY(4), 0);
  assert.equal(first.surfaceY(-60), 0);
  assert.equal(first.get(-5, 4), MAT.COAL);
  assert.equal(first.get(4, 5), MAT.COPPER);
  assert.equal(first.get(-4, 10), AIR);
  assert.equal(MATERIALS[first.get(4, 5)].hardness, 1);
});

test('deep strata get harder and generated chunks are bounded and excluded from saves', () => {
  const world = new World('TF-0248', {}, START);
  const hardnessAt = y => {
    const samples = Array.from({ length: 140 }, (_, i) => MATERIALS[world.get(7 * i, y)].hardness);
    return samples.reduce((sum, hardness) => sum + hardness, 0) / samples.length;
  };
  assert.ok(hardnessAt(1050) > hardnessAt(510));
  assert.ok(hardnessAt(510) > hardnessAt(110));
  for (let chunk = 0; chunk < 145; chunk++) world.get((chunk - 73) * CHUNK_SIZE, 85);
  assert.ok(world.chunks.size < 100);
  assert.deepEqual(world.snapshot().edits, []);
  assert.equal(world.get(0, WORLD_DEPTH), MAT.BEDROCK);
  assert.equal(world.set(0, WORLD_DEPTH, AIR), false);
  assert.equal(world.set(0, 0, MAT.BEDROCK), false);
});

test('sparse edits survive reload and disappear when reverted to natural geology', () => {
  const world = new World('TF-0248', {}, START);
  const initial = world.get(-33, 17);
  assert.equal(world.set(-33, 17, MAT.LADDER), true);
  assert.equal(world.isSolid(-33, 17), false);
  assert.equal(world.set(31, -1, MAT.BRICK), true);
  const save = JSON.parse(JSON.stringify(world.snapshot()));
  const reloaded = new World('another seed', save, START + 10 * DAY);
  assert.equal(reloaded.get(-33, 17), MAT.LADDER);
  assert.equal(reloaded.isSolid(31, -1), true);
  assert.equal(reloaded.nextEarthquakeAt, world.nextEarthquakeAt);
  reloaded.set(-33, 17, initial);
  assert.equal(reloaded.snapshot().edits.length, 1);
});

test('scheduled regeneration preserves surface, reinforcement and the saved calendar', () => {
  const world = new World('TF-0248', {}, START);
  const event = world.nextEarthquakeAt;
  assert.ok(event >= START + 30 * DAY && event <= START + 60 * DAY);
  world.set(3, 5, AIR);
  world.set(4, 5, AIR);
  world.set(20, 1, MAT.BRICK);
  assert.equal(world.reinforce(3, 5), true);
  assert.equal(world.reinforce(0, 110, 2), false);
  assert.equal(world.reinforce(0, REINFORCEMENT_LIMIT, 5), true);
  assert.equal(world.reinforce(0, REINFORCEMENT_LIMIT + 1, 5), false);
  assert.equal(world.tickCalendar(event - 1), false);

  const reloaded = new World('TF-0248', world.snapshot(), event + 160 * DAY);
  const now = event + 160 * DAY;
  assert.equal(world.tickCalendar(now), true);
  assert.equal(reloaded.tickCalendar(now), true);
  assert.equal(world.tickCalendar(now), false);
  assert.deepEqual(world.snapshot(), reloaded.snapshot());
  assert.equal(world.isReinforced(3, 5), true);
  assert.equal(world.get(3, 5), AIR);
  assert.equal(world.get(4, 5), MAT.COPPER);
  assert.equal(world.get(20, 1), MAT.BRICK);
  assert.ok(world.nextEarthquakeAt > now);
});

test('catching up processes every scheduled date in order and persists the exact history', () => {
  const live = new World('TF-0248', {}, START);
  const saved = live.snapshot();
  const expected = [];
  for (let generation = 1; generation <= 6; generation++) {
    const at = live.nextEarthquakeAt;
    expected.push({ type: 'earthquake', at, generation });
    assert.equal(live.tickCalendar(at - 1), false);
    assert.equal(live.tickCalendar(at), true);
    assert.ok(live.nextEarthquakeAt - at >= 30 * DAY);
    assert.ok(live.nextEarthquakeAt - at <= 60 * DAY);
  }

  const due = expected[expected.length - 1].at;
  const catchingUp = new World('unused', saved, due);
  const processed = [];
  assert.equal(catchingUp.tickCalendar(due, event => {
    assert.equal(catchingUp.generation, event.generation);
    assert.equal(catchingUp.lastEarthquakeAt, event.at);
    assert.deepEqual(catchingUp.events[catchingUp.events.length - 1], event);
    processed.push(event);
  }), true);
  assert.deepEqual(processed, expected);
  assert.deepEqual(catchingUp.snapshot(), live.snapshot());

  const reloaded = new World('unused', JSON.parse(JSON.stringify(catchingUp.snapshot())), due + 2 * DAY);
  assert.deepEqual(reloaded.events, expected);
  assert.equal(reloaded.tickCalendar(due, () => assert.fail('Processed an event twice')), false);
  assert.deepEqual(reloaded.snapshot(), catchingUp.snapshot());
});

test('older saves recover their known event and the calendar retains long histories', () => {
  const world = new World('TF-0248', {}, START);
  for (let n = 0; n < 3; n++) world.tickCalendar(world.nextEarthquakeAt);
  const current = world.snapshot();
  const { events, ...legacy } = current;
  const reloaded = new World('unused', legacy, current.lastEarthquakeAt);
  assert.deepEqual(reloaded.events, events.slice(-1));
  assert.equal(reloaded.nextEarthquakeAt, current.nextEarthquakeAt);
  assert.equal(reloaded.get(14, 127), world.get(14, 127));

  for (let n = 0; n < 750; n++) reloaded.tickCalendar(reloaded.nextEarthquakeAt);
  const longHistory = reloaded.snapshot();
  assert.equal(longHistory.events.length, 751);
  const restored = new World('unused', JSON.parse(JSON.stringify(longHistory)), longHistory.lastEarthquakeAt);
  assert.deepEqual(restored.snapshot(), longHistory);
});

test('invalid calendar values do not erase valid records or restart the schedule', () => {
  const world = new World('TF-0248', {}, START);
  world.tickCalendar(world.nextEarthquakeAt);
  world.tickCalendar(world.nextEarthquakeAt);
  const valid = world.snapshot();
  const restored = new World('unused', {
    ...valid,
    nextEarthquakeAt: valid.lastEarthquakeAt,
    events: [{ type: 'earthquake', at: Infinity, generation: 1 }, ...valid.events],
  }, START);
  assert.deepEqual(restored.snapshot(), valid);
  assert.equal(restored.tickCalendar(Number.MAX_SAFE_INTEGER), false);
  assert.equal(restored.quake(valid.lastEarthquakeAt), null);
  assert.deepEqual(restored.snapshot(), valid);
});

test('reinforcement also respects the local 25 percent cutoff in hills and restored saves', () => {
  const world = new World('TF-0248', {}, START);
  const x = Array.from({ length: 950 }, (_, i) => -100 - i).find(column => world.surfaceY(column) < 0);
  const y = REINFORCEMENT_LIMIT;
  assert.ok(Number.isInteger(x));
  assert.ok(world.depthAt(x, y) > REINFORCEMENT_LIMIT);
  assert.equal(world.reinforce(x, y, 5), false);
  const cx = Math.floor(x / CHUNK_SIZE);
  const cy = Math.floor(y / CHUNK_SIZE);
  const index = (y - cy * CHUNK_SIZE) * CHUNK_SIZE + x - cx * CHUNK_SIZE;
  const data = world.snapshot();
  data.reinforced = [[`${cx},${cy}`, [[index, 5]]]];
  data.edits = [[`${cx},${cy}`, [[index, MAT.LADDER]]]];
  const restored = new World('unused', data, START);
  assert.equal(restored.isReinforced(x, y), false);
  assert.equal(restored.get(x, y), MAT.LADDER);
  restored.tickCalendar(restored.nextEarthquakeAt);
  assert.notEqual(restored.get(x, y), MAT.LADDER);
});

test('construction tiles preserve prior IDs and separate solids, platforms and passable pieces', () => {
  const world = new World('TF-0248', {}, START);
  assert.equal(MAT.MANTLE_ROCK, 25);
  assert.equal(MAT.STONE_BLOCK, 26);
  const solids = [MAT.STONE_BLOCK, MAT.CONCRETE_BLOCK, MAT.STEEL_BLOCK, MAT.GLASS_BLOCK,
    MAT.REINFORCED_WALL, MAT.INDUSTRIAL_FLOOR, MAT.DOOR_CLOSED];
  const platforms = [MAT.PLATFORM, MAT.WOOD_PLATFORM, MAT.STONE_PLATFORM, MAT.STEEL_CATWALK];
  const passable = [MAT.SUPPORT_BEAM, MAT.RAMP_RIGHT, MAT.RAMP_LEFT, MAT.DOOR_OPEN];
  for (const [ids, solid, platform] of [[solids, true, false], [platforms, false, true], [passable, false, false]]) {
    for (const id of ids) {
      assert.equal(world.set(-33, -2, id), true);
      assert.equal(world.isSolid(-33, -2), solid);
      assert.equal(isPlatform(id), platform);
      assert.equal(MATERIALS[id].resource, null);
    }
  }
  assert.equal(world.get(-33, -2), MAT.DOOR_OPEN);
  const restored = new World('unused', JSON.parse(JSON.stringify(world.snapshot())), START);
  assert.equal(restored.get(-33, -2), MAT.DOOR_OPEN);
});

test('background wall edits share cells with foreground tiles without affecting collisions', () => {
  const world = new World('TF-0248', {}, START);
  assert.equal('background' in world.snapshot(), false);
  assert.equal(world.set(5, -2, MAT.BACKGROUND_WALL), false);
  assert.equal(world.setBackground(5, -2, MAT.STONE_BLOCK), false);
  assert.equal(world.setBackground(5, WORLD_DEPTH, MAT.BACKGROUND_WALL), false);
  assert.equal(world.setBackground(5, -2, MAT.BACKGROUND_WALL), true);
  assert.equal(world.get(5, -2), AIR);
  assert.equal(world.isSolid(5, -2), false);
  assert.equal(world.set(5, -2, MAT.STEEL_BLOCK), true);
  assert.equal(world.isSolid(5, -2), true);

  const restored = new World('unused', JSON.parse(JSON.stringify(world.snapshot())), START);
  assert.equal(restored.get(5, -2), MAT.STEEL_BLOCK);
  assert.equal(restored.getBackground(5, -2), MAT.BACKGROUND_WALL);
  assert.equal(restored.setBackground(5, -2, AIR), true);
  assert.equal(restored.getBackground(5, -2), AIR);
  assert.equal(restored.get(5, -2), MAT.STEEL_BLOCK);
  assert.equal('background' in restored.snapshot(), false);
});

test('earthquakes clear exposed background walls and preserve genuinely protected layers', () => {
  const world = new World('TF-0248', {}, START);
  for (const [x, y] of [[3, -1], [4, 15], [6, 15]]) {
    assert.equal(world.setBackground(x, y, MAT.BACKGROUND_WALL), true);
    assert.equal(world.set(x, y, MAT.REINFORCED_WALL), true);
  }
  assert.equal(world.isReinforced(4, 15), false);
  assert.equal(world.reinforce(6, 15), true);
  assert.equal(world.tickCalendar(world.nextEarthquakeAt), true);
  assert.equal(world.getBackground(4, 15), AIR);
  assert.notEqual(world.get(4, 15), MAT.REINFORCED_WALL);
  for (const [x, y] of [[3, -1], [6, 15]]) {
    assert.equal(world.getBackground(x, y), MAT.BACKGROUND_WALL);
    assert.equal(world.get(x, y), MAT.REINFORCED_WALL);
  }
});

test('new geology produces scattered deposits of all resource groups with depth-dependent rarity', () => {
  const world = new World('TF-0248', {}, START);
  const areaWidth = 384;
  const sample = new Uint8Array(areaWidth * WORLD_DEPTH);
  const found = new Set();
  let totalTiles = 0;
  for (let x = 0; x < areaWidth; x++) {
    for (let y = 0; y < WORLD_DEPTH; y++) {
      const id = world.get(x - areaWidth / 2, y);
      if (!ORE_PROFILES[id]) continue;
      sample[y * areaWidth + x] = id;
      found.add(id);
      totalTiles++;
    }
  }
  assert.equal(world.worldGenerationVersion, WORLD_GENERATION_VERSION);
  assert.equal(world.oreGenerationStart, 0);
  assert.equal(found.size, 37);
  assert.ok(totalTiles / sample.length > 0.02 && totalTiles / sample.length < 0.05);

  const sizes = [0, 0, 0, 0, 0];
  for (let index = 0; index < sample.length; index++) {
    const id = sample[index];
    if (!id) continue;
    const connected = [index];
    sample[index] = AIR;
    for (let current = 0; current < connected.length; current++) {
      const point = connected[current];
      const column = point % areaWidth;
      const neighbors = [column > 0 ? point - 1 : -1, column < areaWidth - 1 ? point + 1 : -1,
        point - areaWidth, point + areaWidth];
      for (const neighbor of neighbors) {
        if (sample[neighbor] !== id) continue;
        sample[neighbor] = AIR;
        connected.push(neighbor);
      }
    }
    const count = connected.length;
    sizes[count === 1 ? 0 : count <= 3 ? 1 : count <= 6 ? 2 : count <= 10 ? 3 : 4]++;
  }
  const deposits = sizes.reduce((sum, size) => sum + size, 0);
  for (const [index, desired] of [0.45, 0.35, 0.15, 0.04, 0.01].entries()) {
    assert.ok(Math.abs(sizes[index] / deposits - desired) < 0.023, `Deposit size bucket ${index}: ${sizes[index] / deposits}`);
  }
  assert.ok(MATERIALS[MAT.ABYSSAL_ROCK].hardness > MATERIALS[MAT.MANTLE_ROCK].hardness);
  assert.ok(MATERIALS[MAT.FRUSHUDIUM].hardness > MATERIALS[MAT.COPPER].hardness);
  assert.equal(world.chunks.size, 96);
});

test('legacy geology changes only at its next earthquake and persists its transition without losing protected cells', () => {
  const legacy = new World('TF-0248', {}, START, LEGACY_WORLD_GENERATION_VERSION);
  const due = legacy.nextEarthquakeAt;
  const oreAt = (world, column, row) => world.get(column * 3 - 120, row * 5 + 100);
  const sample = world => Array.from({ length: 84 * 212 }, (_, i) => oreAt(world, i % 84, Math.floor(i / 84)));
  const previous = sample(legacy);
  const stable = legacy.get(40, 4);
  const protectedOre = legacy.get(7, 18);
  assert.equal(legacy.reinforce(7, 18), true);
  const saved = legacy.snapshot();
  assert.equal('oreGenerationStart' in saved, false);

  // An older save can describe protected terrain without a corresponding explicit foreground edit.
  saved.edits = [];
  const reloaded = new World('unused', saved, due, LEGACY_WORLD_GENERATION_VERSION);
  assert.deepEqual(sample(reloaded), previous);
  assert.equal(reloaded.tickCalendar(due - 1), false);
  assert.equal(reloaded.tickCalendar(due), true);
  assert.equal(reloaded.oreGenerationStart, 1);
  assert.equal(reloaded.get(40, 4), stable);
  assert.equal(reloaded.get(7, 18), protectedOre);
  const current = sample(reloaded);
  assert.ok(current.some(id => id >= MAT.TIN && id <= MAT.FRUSHUDIUM));
  assert.notDeepEqual(current, previous);

  const transferred = new World('unused', JSON.parse(JSON.stringify(reloaded.snapshot())), due, LEGACY_WORLD_GENERATION_VERSION);
  assert.deepEqual(sample(transferred), current);
  assert.equal(transferred.worldGenerationVersion, LEGACY_WORLD_GENERATION_VERSION);
  assert.equal(transferred.oreGenerationStart, 1);
  assert.equal(transferred.get(7, 18), protectedOre);
});
