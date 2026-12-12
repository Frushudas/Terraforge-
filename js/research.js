const CODE_PREFIX = 'TF1';
const MAX_READING_REWARD = 60;
const NONCE_FORMAT = /^[0-9A-Za-z]{8}$/;
const CODE_FORMAT = /^TF1-[0-9A-Z]{2}-[0-9A-Z]{8}-[0-9A-F]{4}$/i;

function checksum(body) {
  let remainder = 0xffff;
  for (let index = 0; index < body.length; index++) {
    remainder ^= body.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit++) {
      const polynomial = remainder & 0x8000 ? 0x1021 : 0;
      remainder = ((remainder << 1) ^ polynomial) & 0xffff;
    }
  }
  return remainder.toString(16).padStart(4, '0').toUpperCase();
}

function normalizedInput(value) {
  return typeof value === 'string' ? value.replace(/\s/g, '') : '';
}

export function makeReadingCode(points, nonce) {
  if (!Number.isSafeInteger(points) || points < 1 || points > MAX_READING_REWARD) {
    throw new RangeError(`A reading reward must be a whole number from 1 to ${MAX_READING_REWARD}.`);
  }
  const identifier = normalizedInput(nonce);
  if (!NONCE_FORMAT.test(identifier)) throw new RangeError('A reading code needs an eight-character letters-and-numbers nonce.');
  const reward = points.toString(36).padStart(2, '0').toUpperCase();
  const body = `${CODE_PREFIX}-${reward}-${identifier.toUpperCase()}`;
  return `${body}-${checksum(body)}`;
}

export function decodeReadingCode(value) {
  const input = normalizedInput(value);
  if (!CODE_FORMAT.test(input)) return { ok: false, reason: 'Enter a Terraforge reading code in TF1-PP-NNNNNNNN-CCCC format.' };
  const code = input.toUpperCase();
  const [, reward, nonce, check] = code.split('-');
  const points = Number.parseInt(reward, 36);
  if (points < 1 || points > MAX_READING_REWARD) return { ok: false, reason: 'This reading code has an invalid point reward.' };
  if (check !== checksum(code.slice(0, -5))) return { ok: false, reason: 'This reading code has a mistyped checksum.' };
  return { ok: true, code, nonce, points };
}

export const RESEARCH_BRANCHES = Object.freeze({
  mining: 'Mining',
  industry: 'Industry',
  transportation: 'Transportation',
  exploration: 'Exploration',
  geological_engineering: 'Geological engineering',
  energy: 'Energy',
});

function technology(id, name, branch, description, cost, requires, unlocks) {
  return Object.freeze({
    id, name, branch, description, cost,
    requires: Object.freeze(requires),
    unlocks: Object.freeze(unlocks.map(([kind, item]) => Object.freeze({ kind, id: item }))),
  });
}

const definitions = [
  technology('deep_hand_tools', 'Deep hand tools', 'mining',
    'Work deeply buried titanium seams with a carbide-edged pick.', 6, [], [['pick', 'advanced']]),
  technology('powered_cutting', 'Powered cutting', 'mining',
    'Open platinum deposits with the electric hand drill.', 8, ['deep_hand_tools'], [['pick', 'electric']]),
  technology('heavy_excavation', 'Heavy excavation', 'mining',
    'Cut two cells by hand or bore a wider tunnel with an industrial excavator.', 12, ['powered_cutting'],
    [['pick', 'heavyDrill'], ['vehicle', 'industrial']]),
  technology('deep_excavation', 'Deep excavation', 'mining',
    'Reach crystal fields with a crawler rated for deep rock.', 18, ['heavy_excavation'], [['vehicle', 'deep']]),
  technology('mantle_excavation', 'Mantle excavation', 'mining',
    'Reach exotic formations with the geological drill or Earthbreaker.', 28, ['deep_excavation'],
    [['pick', 'geoDrill'], ['vehicle', 'earthbreaker']]),

  technology('percussion_mining', 'Percussion mining', 'industry',
    'Automate extraction from harder, deeper deposits with a percussion tap.', 9, [], [['build', 'miner_mk2']]),
  technology('bulk_processing', 'Bulk processing', 'industry',
    'Grind materials in larger batches with a roll crusher.', 11, ['percussion_mining'], [['build', 'crusher_mk2']]),
  technology('induction_smelting', 'Induction smelting', 'industry',
    'Fire crushed stock at higher throughput in an induction furnace.', 15, ['bulk_processing'], [['build', 'furnace_mk2']]),
  technology('geological_extraction', 'Geological extraction', 'industry',
    'Run an automated bore station inside the deepest formations.', 27, ['percussion_mining', 'deep_excavation'], [['build', 'miner_mk3']]),
  technology('advanced_refining', 'Advanced refining', 'industry',
    'Refine ingots, coke, and selected mineral products into higher-value stock.', 25,
    ['induction_smelting', 'industrial_power'], [['build', 'refinery']]),

  technology('fast_transport', 'Fast transport', 'transportation',
    'Move more material through an existing line with a fast conveyor.', 4, [], [['build', 'belt_fast']]),
  technology('freight_handling', 'Freight handling', 'transportation',
    'Feed parallel outputs with a splitter and stockpile materials in a freight bin.', 8, ['fast_transport'],
    [['build', 'splitter'], ['build', 'warehouse']]),
  technology('sorting_systems', 'Sorting systems', 'transportation',
    'Route raw and processed materials to separate conveyor lines.', 10, ['freight_handling'], [['build', 'sorter']]),
  technology('vertical_transport', 'Vertical transport', 'transportation',
    'Move materials between levels on a vertical conveyor.', 6, ['fast_transport'], [['build', 'belt_vertical']]),
  technology('industrial_lifting', 'Industrial lifting', 'transportation',
    'Transfer cargo vertically between workshops with a cargo lift.', 12, ['vertical_transport', 'freight_handling'], [['build', 'cargo_lift']]),

  technology('field_surveys', 'Field surveys', 'exploration',
    'Distinguish mineral signatures and light larger underground galleries.', 5, [], [['light', 'industrial'], ['scanner', 'portable']]),
  technology('cavity_mapping', 'Cavity mapping', 'exploration',
    'Detect open chambers using an advanced geological scanner.', 12, ['field_surveys'], [['scanner', 'advanced']]),
  technology('deep_lighting', 'Deep lighting', 'exploration',
    'Illuminate long routes using a deep survey lamp.', 13, ['field_surveys'], [['light', 'deep']]),
  technology('vehicle_radar', 'Vehicle radar', 'exploration',
    'Survey dense rock and larger voids from a compatible vehicle.', 20, ['cavity_mapping'], [['scanner', 'radar']]),
  technology('deep_radar', 'Deep radar', 'exploration',
    'Isolate dense mineral signatures from an Earthbreaker at greater range.', 30, ['vehicle_radar', 'mantle_excavation'], [['scanner', 'deep']]),

  technology('soft_rock_bracing', 'Soft rock bracing', 'geological_engineering',
    'Reinforce tunnels beyond the limits of timber bracing.', 6, [], [['build', 'reinforcement_2']]),
  technology('structural_lining', 'Structural lining', 'geological_engineering',
    'Protect larger areas in deeper rock with structural lining.', 14, ['soft_rock_bracing'], [['build', 'reinforcement_3']]),
  technology('hard_rock_anchors', 'Hard rock anchors', 'geological_engineering',
    'Stabilize industry in hard rock using anchored reinforcement.', 25, ['structural_lining'], [['build', 'reinforcement_4']]),
  technology('geological_stabilization', 'Geological stabilization', 'geological_engineering',
    'Reinforce the deepest rock inside the permanent stabilization limit.', 40, ['hard_rock_anchors'], [['build', 'reinforcement_5']]),

  technology('industrial_power', 'Industrial power', 'energy',
    'Supply more machines over a wider radius with an industrial generator.', 14, [], [['build', 'generator_mk2']]),
  technology('grid_storage', 'Grid storage', 'energy',
    'Store spare power for factories to keep running between fuel loads.', 12, ['industrial_power'], [['build', 'battery']]),
  technology('energy_efficiency', 'Energy efficiency', 'energy',
    'Run machinery longer on each unit of generator fuel.', 18, ['grid_storage'], [['passive', 'energy_efficiency']]),
];

export const TECHNOLOGIES = Object.freeze({
  __proto__: null,
  ...Object.fromEntries(definitions.map(definition => [definition.id, definition])),
});

const technologyByUnlock = new Map(definitions.flatMap(definition =>
  definition.unlocks.map(({ kind, id }) => [`${kind}:${id}`, definition])));

export function requiredTechnology(kind, id) {
  if (typeof kind !== 'string' || typeof id !== 'string') return null;
  return technologyByUnlock.get(`${kind}:${id}`) ?? null;
}

function validResearch(research) {
  return Number.isSafeInteger(research?.points) && research.points >= 0 &&
    Array.isArray(research.unlocked) && Array.isArray(research.redeemed);
}

const failure = (reason, research) => ({ ok: false, reason, research });

export function redeemReading(research, value) {
  if (!validResearch(research)) return failure('The research progress is invalid.', research);
  const decoded = decodeReadingCode(value);
  if (!decoded.ok) return failure(decoded.reason, research);
  for (const previousCode of research.redeemed) {
    const previous = decodeReadingCode(previousCode);
    if (!previous.ok) return failure('The reading code history is invalid.', research);
    if (previous.nonce === decoded.nonce) return failure('This reading code has already been redeemed.', research);
  }
  const points = research.points + decoded.points;
  if (!Number.isSafeInteger(points)) return failure('The research point balance would overflow.', research);
  return {
    ...decoded,
    research: { points, unlocked: research.unlocked.slice(), redeemed: [...research.redeemed, decoded.code] },
  };
}

export function unlockTechnology(research, id) {
  if (!validResearch(research)) return failure('The research progress is invalid.', research);
  const definition = typeof id === 'string' ? TECHNOLOGIES[id] : undefined;
  if (!definition) return failure('Unknown technology.', research);
  if (research.unlocked.includes(id)) return failure('This technology is already unlocked.', research);
  const missing = definition.requires.find(required => !research.unlocked.includes(required));
  if (missing) return failure(`Unlock ${TECHNOLOGIES[missing].name} first.`, research);
  if (research.points < definition.cost) return failure(`This technology requires ${definition.cost} Research Points.`, research);
  return {
    ok: true,
    technology: definition,
    research: { points: research.points - definition.cost, unlocked: [...research.unlocked, id], redeemed: research.redeemed.slice() },
  };
}
