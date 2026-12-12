import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeReadingCode, makeReadingCode, redeemReading, RESEARCH_BRANCHES, requiredTechnology, TECHNOLOGIES, unlockTechnology,
} from '../js/research.js';

const emptyResearch = Object.freeze({ points: 0, unlocked: Object.freeze([]), redeemed: Object.freeze([]) });

test('reading code format matches independent CRC-16/CCITT-FALSE test vectors', () => {
  const examples = [
    [1, '00000000', 'TF1-01-00000000-B6D3'],
    [15, 'RUST0428', 'TF1-0F-RUST0428-8783'],
    [60, 'AB12CD34', 'TF1-1O-AB12CD34-5227'],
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
    'TF1-00-AB12CD34-035E', 'TF1-1P-AB12CD34-9000', 'TF1-0F-RUſT0428-8783',
  ]) {
    const result = decodeReadingCode(code);
    assert.equal(result.ok, false);
    assert.equal(typeof result.reason, 'string');
  }
  for (const points of [0, 61, 8.5, '8', Infinity]) {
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
  const reading = redeemReading(emptyResearch, makeReadingCode(16, 'RUST0430')).research;
  const calledTooSoon = unlockTechnology(reading, 'powered_cutting');
  assert.equal(calledTooSoon.ok, false);
  assert.match(calledTooSoon.reason, /Deep hand tools/);
  assert.equal(calledTooSoon.research, reading);
  assert.equal(unlockTechnology(emptyResearch, 'deep_hand_tools').ok, false);
  assert.equal(unlockTechnology(reading, '__proto__').ok, false);

  const first = unlockTechnology(reading, 'deep_hand_tools');
  assert.equal(first.ok, true);
  assert.equal(first.technology, TECHNOLOGIES.deep_hand_tools);
  assert.equal(first.research.points, 10);
  assert.equal(reading.points, 16);
  assert.deepEqual(first.research.redeemed, reading.redeemed);
  assert.notEqual(first.research.redeemed, reading.redeemed);
  assert.equal(unlockTechnology(first.research, 'deep_hand_tools').ok, false);

  const second = unlockTechnology(first.research, 'powered_cutting');
  assert.equal(second.ok, true);
  assert.equal(second.research.points, 2);
  assert.deepEqual(second.research.unlocked, ['deep_hand_tools', 'powered_cutting']);
  assert.deepEqual(first.research.unlocked, ['deep_hand_tools']);
});

test('all research branches have a reachable, unambiguous technology graph', () => {
  const definitions = Object.values(TECHNOLOGIES);
  const branches = new Set(definitions.map(({ branch }) => branch));
  assert.deepEqual(branches, new Set(Object.keys(RESEARCH_BRANCHES)));
  const unlocked = new Set();
  const targets = new Set();
  for (const definition of definitions) {
    assert.ok(Number.isSafeInteger(definition.cost) && definition.cost > 0);
    assert.ok(definition.description && definition.name && definition.unlocks.length);
    for (const requiredId of definition.requires) assert.ok(TECHNOLOGIES[requiredId]);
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
