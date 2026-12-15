import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeReadingCode, makeReadingCode, redeemReading, RESEARCH_BRANCHES, requiredTechnology, TECHNOLOGIES,
  unlockTechnology, upgradeLegacyUnlocks,
} from '../js/research.js';

const emptyResearch = Object.freeze({ points: 0, unlocked: Object.freeze([]), redeemed: Object.freeze([]) });

test('reading code format matches independent CRC-16/CCITT-FALSE test vectors', () => {
  const examples = [
    [1, '00000000', 'TF1-01-00000000-B6D3'],
    [15, 'RUST0428', 'TF1-0F-RUST0428-8783'],
    [60, 'AB12CD34', 'TF1-1O-AB12CD34-5227'],
    [100, 'CHAP0001', 'TF1-2S-CHAP0001-E589'],
  ];
  for (const [points, nonce, code] of examples) {
    assert.equal(makeReadingCode(points, nonce), code);
    assert.deepEqual(decodeReadingCode(code), { ok: true, code, nonce, points });
  }
  assert.equal(makeReadingCode(15, '  rust0428 '), examples[1][2]);
  assert.deepEqual(decodeReadingCode('\n tf1 - 0f- rust 0428 -8783 \t'), {
    ok: true, code: examples[1][2], nonce: examples[1][1], points: examples[1][0],
  });
});

test('invalid format, transcription errors and out-of-range rewards are rejected', () => {
  for (const code of [
    null, 'TF2-0F-RUST0428-8783', 'TF1-0F-RUST0428-8784', 'TF1-0E-RUST0428-8783',
    'TF1-00-AB12CD34-035E', 'TF1-2T-AB12CD34-45CF', 'TF1-0F-RUſT0428-8783',
  ]) {
    const result = decodeReadingCode(code);
    assert.equal(result.ok, false);
    assert.equal(typeof result.reason, 'string');
  }
  for (const points of [0, 101, 8.5, '8', Infinity]) {
    assert.throws(() => makeReadingCode(points, 'RUST0428'), RangeError);
  }
  for (const nonce of ['SHORT', 'A-B1CD34', 'AB12CD34Z', 'ＡB12CD34', null]) {
    assert.throws(() => makeReadingCode(8, nonce), RangeError);
  }
});

test('redemption is pure, canonicalizes code history, rejects reused nonces and guards balances', () => {
  const canonical = 'TF1-0F-RUST0428-8783';
  const first = redeemReading(emptyResearch, canonical.toLowerCase());
  assert.equal(first.ok, true);
  assert.deepEqual(first.research, { points: 15, unlocked: [], redeemed: [canonical] });
  assert.equal(emptyResearch.points, 0);
  assert.equal(emptyResearch.redeemed.length, 0);
  assert.notEqual(first.research.unlocked, emptyResearch.unlocked);

  for (const input of [canonical, makeReadingCode(20, 'RUST0428')]) {
    const duplicate = redeemReading(first.research, input);
    assert.equal(duplicate.ok, false);
    assert.match(duplicate.reason, /already/);
    assert.equal(duplicate.research, first.research);
  }
  const second = redeemReading(first.research, makeReadingCode(3, 'RUST0429'));
  assert.equal(second.research.points, 18);
  assert.equal(second.research.redeemed.length, 2);
  assert.equal(first.research.redeemed.length, 1);

  const full = { ...emptyResearch, points: Number.MAX_SAFE_INTEGER };
  assert.equal(redeemReading(full, canonical).ok, false);
  assert.equal(redeemReading({ ...emptyResearch, points: -1 }, canonical).ok, false);
  assert.equal(redeemReading({ ...emptyResearch, redeemed: ['broken'] }, canonical).ok, false);
});

test('technology unlocks spend points once and leave the prior research and history intact', () => {
  const chapter = redeemReading(emptyResearch, makeReadingCode(100, 'RUST0430')).research;
  const reading = redeemReading(chapter, makeReadingCode(100, 'RUST0431')).research;
  const calledTooSoon = unlockTechnology(reading, 'powered_cutting');
  assert.equal(calledTooSoon.ok, false);
  assert.match(calledTooSoon.reason, /Deep hand tools/);
  assert.equal(calledTooSoon.research, reading);
  assert.equal(unlockTechnology(emptyResearch, 'deep_hand_tools').ok, false);
  assert.equal(unlockTechnology(reading, '__proto__').ok, false);

  const first = unlockTechnology(reading, 'deep_hand_tools');
  assert.equal(first.ok, true);
  assert.equal(first.technology, TECHNOLOGIES.deep_hand_tools);
  assert.equal(first.research.points, 125);
  assert.equal(reading.points, 200);
  assert.deepEqual(first.research.redeemed, reading.redeemed);
  assert.notEqual(first.research.redeemed, reading.redeemed);
  assert.equal(unlockTechnology(first.research, 'deep_hand_tools').ok, false);

  const second = unlockTechnology(first.research, 'powered_cutting');
  assert.equal(second.ok, true);
  assert.equal(second.research.points, 25);
  assert.deepEqual(second.research.unlocked, ['deep_hand_tools', 'powered_cutting']);
  assert.deepEqual(first.research.unlocked, ['deep_hand_tools']);
});

test('all research branches have a reachable, unambiguous technology graph', () => {
  const definitions = Object.values(TECHNOLOGIES).filter(({ legacy }) => !legacy);
  const branches = new Set(definitions.map(({ branch }) => branch));
  assert.deepEqual(branches, new Set(Object.keys(RESEARCH_BRANCHES)));
  const unlocked = new Set();
  const targets = new Set();
  for (const definition of definitions) {
    assert.ok(Number.isSafeInteger(definition.cost) && definition.cost > 0);
    assert.ok(definition.description && definition.name);
    assert.equal(definition.unlocks.length, 1);
    for (const requiredId of definition.requires) assert.equal(TECHNOLOGIES[requiredId]?.legacy, false);
    for (const { kind, id } of definition.unlocks) {
      assert.equal(requiredTechnology(kind, id), definition);
      assert.equal(targets.has(`${kind}:${id}`), false);
      targets.add(`${kind}:${id}`);
    }
  }
  while (unlocked.size < definitions.length) {
    const next = definitions.filter(({ id, requires }) => !unlocked.has(id) && requires.every(required => unlocked.has(required)));
    assert.ok(next.length, 'Technology prerequisites contain a cycle');
    for (const { id } of next) unlocked.add(id);
  }
  assert.equal(requiredTechnology('build', 'battery').id, 'grid_storage');
  assert.equal(requiredTechnology('build', 'sorter').id, 'sorting_systems');
  assert.equal(requiredTechnology('build', 'cargo_lift').id, 'industrial_lifting');
  assert.equal(requiredTechnology('build', 'refinery').id, 'advanced_refining');
  assert.equal(requiredTechnology('passive', 'energy_efficiency').id, 'energy_efficiency');
  for (const [kind, id] of [['pick', 'iron_pick'], ['vehicle', 'mini'], ['scanner', 'detector'], ['build', 'miner'], ['build', 'reinforcement']]) {
    assert.equal(requiredTechnology(kind, id), null);
  }
});

test('starter equipment stays open while each advanced model has a distinct licence', () => {
  const unlockedAtStart = [
    ['pick', 'tool'], ['pick', 'iron_pick'],
    ['vehicle', 'mini'], ['vehicle', 'muncher'],
    ['build', 'miner'], ['build', 'miner_mk2'],
    ['build', 'copper_cable'], ['build', 'reinforced_cable'],
  ];
  for (const [kind, id] of unlockedAtStart) assert.equal(requiredTechnology(kind, id), null, id);

  const groups = {
    pick: ['steel_pick', 'industrial', 'advanced', 'electric', 'heavyDrill', 'geoDrill'],
    vehicle: ['heavy', 'industrial', 'deep', 'earthbreaker', 'leviathan'],
    build: [
      'burrow', 'badger', 'rockjaw_miner', 'stonebreaker', 'leviathan_miner', 'abyss', 'miner_mk3',
      'highflow_cable', 'deepshield_cable', 'titan_cable',
      'charge_small', 'charge_vehicle', 'charge_rapid', 'charge_heavy', 'charge_ultra',
      'lift_personnel', 'lift_cargo', 'lift_atlas', 'cargo_lift',
    ],
  };
  const licences = new Set();
  for (const [kind, equipment] of Object.entries(groups)) {
    for (const id of equipment) {
      const definition = requiredTechnology(kind, id);
      assert.ok(definition, `${kind}:${id} must have a licence`);
      assert.deepEqual(definition.unlocks, [{ kind, id }]);
      assert.ok(!licences.has(definition.id), `${definition.id} is shared`);
      licences.add(definition.id);
    }
  }
});

test('new research unlocks one model and leaves adjacent categories locked', () => {
  const research = { ...emptyResearch, points: 200, unlocked: ['deep_hand_tools', 'powered_cutting'] };
  const result = unlockTechnology(research, 'heavy_excavation');
  assert.ok(result.ok);
  assert.equal(result.research.points, 50);
  assert.deepEqual(result.research.unlocked.slice(2), [requiredTechnology('pick', 'heavyDrill').id]);
  assert.ok(!result.research.unlocked.includes(requiredTechnology('vehicle', 'industrial').id));
  assert.equal(unlockTechnology(result.research, 'deep_excavation').ok, false);
  assert.equal(unlockTechnology(result.research, 'percussion_mining').ok, false);
});

test('migrating old bundled licences preserves every previously unlocked item exactly once', () => {
  const previous = Object.freeze([
    'deep_hand_tools', 'heavy_excavation', 'mantle_excavation', 'percussion_mining',
    'freight_handling', 'field_surveys', 'grid_storage',
  ]);
  const upgraded = upgradeLegacyUnlocks(previous);
  assert.deepEqual(upgraded.slice(0, previous.length), previous);
  assert.deepEqual(upgraded.slice(previous.length), [
    'industrial_excavation', 'earthbreaker_licence', 'freight_storage', 'industrial_lighting',
  ]);
  assert.deepEqual(upgradeLegacyUnlocks(upgraded), upgraded);
  for (const [kind, id] of [
    ['pick', 'heavyDrill'], ['vehicle', 'industrial'],
    ['pick', 'geoDrill'], ['vehicle', 'earthbreaker'], ['build', 'splitter'],
    ['build', 'warehouse'], ['scanner', 'portable'], ['light', 'industrial'],
  ]) {
    assert.ok(upgraded.includes(requiredTechnology(kind, id).id));
  }
  assert.equal(upgraded.includes('leviathan_licence'), false);
  assert.equal(TECHNOLOGIES.percussion_mining.legacy, true);
});

test('a chapter funds an early upgrade path and the deepest licence needs several chapters', () => {
  const reading = redeemReading(emptyResearch, 'TF1-2S-CHAP0001-E589');
  assert.equal(reading.research.points, 100);
  const passenger = unlockTechnology(reading.research, 'personnel_lift_licence');
  const cargo = unlockTechnology(passenger.research, 'cargo_lift_licence');
  assert.equal(cargo.research.points, 0);
  assert.equal(unlockTechnology(cargo.research, 'industrial_elevator_licence').ok, false);
  assert.ok(TECHNOLOGIES.geological_extraction.cost >= 300);
});

test('one chapter can start either surveying or production with independent licences', () => {
  const { research } = redeemReading(emptyResearch, 'TF1-2S-CHAP0001-E589');
  const survey = unlockTechnology(research, 'copper_resonance');
  const factory = unlockTechnology(research, 'ore_washing');
  assert.equal(survey.research.points, 50);
  assert.equal(factory.research.points, 45);
  assert.deepEqual(survey.research.unlocked, ['copper_resonance']);
  assert.deepEqual(factory.research.unlocked, ['ore_washing']);
  assert.equal(unlockTechnology(survey.research, 'iron_tracing').ok, false);
  assert.equal(unlockTechnology(factory.research, 'industrial_smelting').ok, false);
});
