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
  mining: 'Pickaxes',
  handheld_drills: 'Handheld drills',
  mining_vehicles: 'Mining rigs',
  automated_mining: 'Automatic miners',
  industry: 'Industry',
  transportation: 'Conveyors and storage',
  exploration: 'Exploration',
  geological_engineering: 'Geological engineering',
  energy: 'Electricity',
  cables: 'Cables',
  charging: 'Charging',
  lift_systems: 'Lift systems',
});

function technology(id, name, branch, description, cost, requires, [kind, item], legacy = false) {
  return Object.freeze({
    id, name, branch, description, cost, legacy,
    requires: Object.freeze(requires),
    unlocks: Object.freeze([Object.freeze({ kind, id: item })]),
  });
}

const definitions = [
  technology('steel_pickmaking', 'Steel pickmaking', 'mining',
    'Work granite, silver, and quartz with a tempered pick.', 3, [], ['pick', 'steel_pick']),
  technology('industrial_pickmaking', 'Industrial pickmaking', 'mining',
    'Work harder rock and gold with a replaceable pick head.', 5, ['steel_pickmaking'], ['pick', 'industrial']),
  technology('deep_hand_tools', 'Deep hand tools', 'mining',
    'Work deeply buried titanium seams with a carbide-edged pick.', 6, [], ['pick', 'advanced']),

  technology('powered_cutting', 'Powered cutting', 'handheld_drills',
    'Open platinum deposits with the electric hand drill.', 8, ['deep_hand_tools'], ['pick', 'electric']),
  technology('heavy_excavation', 'Heavy hand drilling', 'handheld_drills',
    'Excavate a two-cell cut and work crystal formations by hand.', 12, ['powered_cutting'], ['pick', 'heavyDrill']),
  technology('mantle_excavation', 'Geological drilling', 'handheld_drills',
    'Work exotic formations with a wide, triple-head geological drill.', 28, ['heavy_excavation'], ['pick', 'geoDrill']),

  technology('heavy_rig_licence', 'Burrower licence', 'mining_vehicles',
    'Operate a braced crawler with an articulated cutter for diagonal tunnels.', 8, [], ['vehicle', 'heavy']),
  technology('industrial_excavation', 'Rockjaw rig licence', 'mining_vehicles',
    'Cut wider service tunnels through titanium strata.', 12, ['heavy_rig_licence'], ['vehicle', 'industrial']),
  technology('deep_excavation', 'Behemoth licence', 'mining_vehicles',
    'Reach crystal fields with a crawler rated for deep rock.', 18, ['industrial_excavation'], ['vehicle', 'deep']),
  technology('leviathan_licence', 'Leviathan rig licence', 'mining_vehicles',
    'Operate a deep crawler with an extended ore hopper for long excavation runs.', 24, ['deep_excavation'], ['vehicle', 'leviathan']),
  technology('earthbreaker_licence', 'Worldeater rig licence', 'mining_vehicles',
    'Use a cavern-scale rig to work exotic formations.', 30, ['leviathan_licence'], ['vehicle', 'earthbreaker']),

  technology('percussion_mining', 'Percussion mining', 'automated_mining',
    'Legacy licence for the Pebble MKII automatic miner.', 9, [], ['build', 'miner_mk2'], true),
  technology('burrow_licence', 'Burrow licence', 'automated_mining',
    'Expand automated extraction beyond the Pebble line.', 6, [], ['build', 'burrow']),
  technology('badger_licence', 'Badger licence', 'automated_mining',
    'Deploy the Badger for larger automated mining operations.', 9, ['burrow_licence'], ['build', 'badger']),
  technology('rockjaw_miner_licence', 'Rockjaw miner licence', 'automated_mining',
    'Use a heavier cutting head for tougher deposits.', 13, ['badger_licence', 'highflow_cabling'], ['build', 'rockjaw_miner']),
  technology('stonebreaker_licence', 'Stonebreaker licence', 'automated_mining',
    'Extend powered extraction into harder formations.', 18, ['rockjaw_miner_licence'], ['build', 'stonebreaker']),
  technology('leviathan_miner_licence', 'Leviathan miner licence', 'automated_mining',
    'Run a high-capacity extractor in deep industrial mines.', 24,
    ['stonebreaker_licence', 'deepshield_cabling'], ['build', 'leviathan_miner']),
  technology('abyss_licence', 'Abyss licence', 'automated_mining',
    'Extract from deeper rock with a high-demand industrial bore.', 32, ['leviathan_miner_licence', 'titan_cabling'], ['build', 'abyss']),
  technology('geological_extraction', 'Worldeater miner licence', 'automated_mining',
    'Run the Worldeater in the deepest formations.', 42, ['abyss_licence'], ['build', 'miner_mk3']),

  technology('bulk_processing', 'Bulk processing', 'industry',
    'Grind materials in larger batches with a roll crusher.', 11, [], ['build', 'crusher_mk2']),
  technology('induction_smelting', 'Induction smelting', 'industry',
    'Fire crushed stock at higher throughput in an induction furnace.', 15, ['bulk_processing'], ['build', 'furnace_mk2']),
  technology('advanced_refining', 'Advanced refining', 'industry',
    'Refine ingots, coke, and selected mineral products into higher-value stock.', 25,
    ['induction_smelting', 'industrial_power'], ['build', 'refinery']),

  technology('fast_transport', 'Fast transport', 'transportation',
    'Move more material through an existing line with a fast conveyor.', 4, [], ['build', 'belt_fast']),
  technology('freight_handling', 'Freight handling', 'transportation',
    'Feed parallel production lines through a conveyor splitter.', 8, ['fast_transport'], ['build', 'splitter']),
  technology('freight_storage', 'Freight storage', 'transportation',
    'Hold larger stockpiles in a freight bin.', 6, ['fast_transport'], ['build', 'warehouse']),
  technology('sorting_systems', 'Sorting systems', 'transportation',
    'Route raw and processed materials to separate conveyor lines.', 10, ['freight_handling'], ['build', 'sorter']),
  technology('vertical_transport', 'Vertical transport', 'transportation',
    'Move materials between levels on a vertical conveyor.', 6, ['fast_transport'], ['build', 'belt_vertical']),
  technology('industrial_lifting', 'Industrial lifting', 'transportation',
    'Transfer conveyor loads vertically between workshops.', 12,
    ['vertical_transport', 'freight_handling'], ['build', 'cargo_lift']),

  technology('field_surveys', 'Field surveys', 'exploration',
    'Distinguish mineral signatures using a portable geological scanner.', 5, [], ['scanner', 'portable']),
  technology('industrial_lighting', 'Industrial lighting', 'exploration',
    'Light larger underground galleries with an industrial floodlight.', 5, [], ['light', 'industrial']),
  technology('cavity_mapping', 'Cavity mapping', 'exploration',
    'Detect open chambers using an advanced geological scanner.', 12, ['field_surveys'], ['scanner', 'advanced']),
  technology('deep_lighting', 'Deep lighting', 'exploration',
    'Illuminate long routes using a deep survey lamp.', 13, ['industrial_lighting'], ['light', 'deep']),
  technology('vehicle_radar', 'Vehicle radar', 'exploration',
    'Survey dense rock and larger voids from a compatible vehicle.', 20, ['cavity_mapping'], ['scanner', 'radar']),
  technology('deep_radar', 'Deep radar', 'exploration',
    'Isolate dense mineral signatures from a deep-rated rig at greater range.', 30,
    ['vehicle_radar', 'earthbreaker_licence'], ['scanner', 'deep']),

  technology('soft_rock_bracing', 'Soft rock bracing', 'geological_engineering',
    'Reinforce tunnels beyond the limits of timber bracing.', 6, [], ['build', 'reinforcement_2']),
  technology('structural_lining', 'Structural lining', 'geological_engineering',
    'Protect larger areas in deeper rock with structural lining.', 14, ['soft_rock_bracing'], ['build', 'reinforcement_3']),
  technology('hard_rock_anchors', 'Hard rock anchors', 'geological_engineering',
    'Stabilize industry in hard rock using anchored reinforcement.', 25, ['structural_lining'], ['build', 'reinforcement_4']),
  technology('geological_stabilization', 'Geological stabilization', 'geological_engineering',
    'Reinforce the deepest rock inside the permanent stabilization limit.', 40, ['hard_rock_anchors'], ['build', 'reinforcement_5']),

  technology('industrial_power', 'Industrial power', 'energy',
    'Supply more machines using an industrial generator.', 14, [], ['build', 'generator_mk2']),
  technology('grid_storage', 'Grid storage', 'energy',
    'Store spare power for factories to keep running between fuel loads.', 12, ['industrial_power'], ['build', 'battery']),
  technology('energy_efficiency', 'Energy efficiency', 'energy',
    'Run machinery longer on each unit of generator fuel.', 18, ['grid_storage'], ['passive', 'energy_efficiency']),

  technology('highflow_cabling', 'High-Flow Cable licence', 'cables',
    'Carry higher loads through busy industrial circuits.', 6, [], ['build', 'highflow_cable']),
  technology('deepshield_cabling', 'Deep-Shield Cable licence', 'cables',
    'Keep high-capacity power connections viable deeper underground.', 12, ['highflow_cabling'], ['build', 'deepshield_cable']),
  technology('titan_cabling', 'Titan Cable licence', 'cables',
    'Carry the heaviest electrical loads over deep routes.', 22, ['deepshield_cabling'], ['build', 'titan_cable']),

  technology('small_charging', 'Small Charger licence', 'charging',
    'Set up a charging point for lower-demand equipment.', 4, [], ['build', 'charge_small']),
  technology('vehicle_charging', 'Vehicle Charger licence', 'charging',
    'Supply battery charge to electric mining rigs.', 7, ['small_charging'], ['build', 'charge_vehicle']),
  technology('rapid_charging', 'Rapid Charger licence', 'charging',
    'Refill compatible batteries faster using a higher-power grid.', 11,
    ['vehicle_charging', 'highflow_cabling'], ['build', 'charge_rapid']),
  technology('heavy_charging', 'Heavy Charger licence', 'charging',
    'Serve large mining batteries with an industrial charger.', 18, ['rapid_charging', 'deepshield_cabling'], ['build', 'charge_heavy']),
  technology('ultra_charging', 'Ultra Charger licence', 'charging',
    'Service the largest batteries at high charging throughput.', 30, ['heavy_charging', 'titan_cabling'], ['build', 'charge_ultra']),

  technology('personnel_lift_licence', 'Personnel Lift licence', 'lift_systems',
    'Travel through connected shaft stops in a personnel carriage.', 5, [], ['build', 'lift_personnel']),
  technology('cargo_lift_licence', 'Cargo lift platform licence', 'lift_systems',
    'Carry a miner and a compact rig through a wider shaft.', 11, ['personnel_lift_licence'], ['build', 'lift_cargo']),
  technology('atlas_lift_licence', 'Atlas Lift licence', 'lift_systems',
    'Carry deep excavation rigs in a wide powered shaft.', 25, ['cargo_lift_licence', 'titan_cabling'], ['build', 'lift_atlas']),
];

export const TECHNOLOGIES = Object.freeze({
  __proto__: null,
  ...Object.fromEntries(definitions.map(definition => [definition.id, definition])),
});

const technologyByUnlock = new Map(definitions.filter(definition => !definition.legacy).flatMap(definition =>
  definition.unlocks.map(({ kind, id }) => [`${kind}:${id}`, definition])));

const LEGACY_SPLITS = Object.freeze({
  __proto__: null,
  heavy_excavation: 'industrial_excavation',
  mantle_excavation: 'earthbreaker_licence',
  freight_handling: 'freight_storage',
  field_surveys: 'industrial_lighting',
});

export function upgradeLegacyUnlocks(unlocked) {
  const upgraded = new Set(unlocked);
  for (const id of unlocked) {
    if (LEGACY_SPLITS[id]) upgraded.add(LEGACY_SPLITS[id]);
  }
  return [...upgraded];
}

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
  if (!definition || definition.legacy) return failure('Unknown technology.', research);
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
