const CODE_PREFIX = 'TF1';
export const CHAPTER_RESEARCH_POINTS = 100;
const MAX_READING_REWARD = CHAPTER_RESEARCH_POINTS;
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
  mining: 'Mining Engineering',
  mining_vehicles: 'Vehicle Engineering',
  handheld_drills: 'Drill Engineering',
  energy: 'Battery Technology',
  charging: 'Charging Technology',
  cables: 'Electrical Engineering',
  civil: 'Civil Engineering',
  lift_systems: 'Vertical Transportation',
  exploration: 'Geological Surveying',
  geological_engineering: 'Seismic Engineering',
  robotics: 'Industrial Robotics',
  transportation: 'Industrial Logistics',
  industry: 'Mineral Processing',
  mechanical: 'Mechanical Engineering',
  maintenance: 'Automated Maintenance',
});

function technology(id, name, branch, description, cost, requires, [kind, item], { legacy = false, samples = {} } = {}) {
  return Object.freeze({
    id, name, branch, description, cost, legacy, samples: Object.freeze(samples),
    requires: Object.freeze(requires),
    unlocks: Object.freeze([Object.freeze({ kind, id: item })]),
  });
}

const definitions = [
  technology('steel_pickmaking', 'Steel pickmaking', 'mining',
    'Work granite, silver, and quartz with a tempered pick.', 50, [], ['pick', 'steel_pick']),
  technology('industrial_pickmaking', 'Industrial pickmaking', 'mining',
    'Work harder rock and gold with a replaceable pick head.', 65, ['steel_pickmaking'], ['pick', 'industrial']),
  technology('deep_hand_tools', 'Deep hand tools', 'mining',
    'Work deeply buried titanium seams with a carbide-edged pick.', 75, [], ['pick', 'advanced']),

  technology('powered_cutting', 'Powered cutting', 'handheld_drills',
    'Open platinum deposits with the electric hand drill.', 100, ['deep_hand_tools'], ['pick', 'electric']),
  technology('heavy_excavation', 'Heavy hand drilling', 'handheld_drills',
    'Excavate a two-cell cut and work crystal formations by hand.', 150, ['powered_cutting'], ['pick', 'heavyDrill']),
  technology('mantle_excavation', 'Geological drilling', 'handheld_drills',
    'Work exotic formations with a wide, triple-head geological drill.', 355, ['heavy_excavation'], ['pick', 'geoDrill']),

  technology('heavy_rig_licence', 'Heavy Miner licence', 'mining_vehicles',
    'Operate a braced crawler with an articulated cutter for diagonal tunnels.', 100, [], ['vehicle', 'heavy']),
  technology('industrial_excavation', 'Rockjaw rig licence', 'mining_vehicles',
    'Cut wider service tunnels through titanium strata.', 150, ['heavy_rig_licence'], ['vehicle', 'industrial']),
  technology('tunnel_boring', 'Tunnel Borer licence', 'mining_vehicles',
    'Clear wide horizontal service tunnels with a four-tile cutting head.', 190, ['industrial_excavation'], ['vehicle', 'tunnel_borer']),
  technology('laser_excavation', 'Laser Miner licence', 'mining_vehicles',
    'Cut the hardest deposits with a focused, high-draw beam.', 420, ['leviathan_licence', 'experimental_tooling'],
    ['vehicle', 'laser_miner'], { samples: { sapphire: 1, steel_alloy: 2 } }),
  technology('deep_excavation', 'Industrial Excavator licence', 'mining_vehicles',
    'Reach crystal fields with a crawler rated for deep rock.', 220, ['industrial_excavation'], ['vehicle', 'deep']),
  technology('leviathan_licence', 'Leviathan rig licence', 'mining_vehicles',
    'Operate a deep crawler with an extended ore hopper for long excavation runs.', 300, ['deep_excavation'], ['vehicle', 'leviathan']),
  technology('earthbreaker_licence', 'Worldeater rig licence', 'mining_vehicles',
    'Use a cavern-scale rig to work exotic formations.', 375, ['leviathan_licence'], ['vehicle', 'earthbreaker'], { samples: { iridium: 1 } }),

  technology('percussion_mining', 'Percussion mining', 'mining',
    'Legacy licence for the Pebble MKII automatic miner.', 110, [], ['build', 'miner_mk2'], { legacy: true }),
  technology('burrow_licence', 'Burrow licence', 'mining',
    'Expand automated extraction beyond the Pebble line.', 75, [], ['build', 'burrow']),
  technology('badger_licence', 'Badger licence', 'mining',
    'Deploy the Badger for larger automated mining operations.', 110, ['burrow_licence'], ['build', 'badger']),
  technology('rockjaw_miner_licence', 'Rockjaw miner licence', 'mining',
    'Use a heavier cutting head for tougher deposits.', 165, ['badger_licence', 'highflow_cabling'], ['build', 'rockjaw_miner']),
  technology('stonebreaker_licence', 'Stonebreaker licence', 'mining',
    'Extend powered extraction into harder formations.', 220, ['rockjaw_miner_licence'], ['build', 'stonebreaker']),
  technology('leviathan_miner_licence', 'Leviathan miner licence', 'mining',
    'Run a high-capacity extractor in deep industrial mines.', 300,
    ['stonebreaker_licence', 'deepshield_cabling'], ['build', 'leviathan_miner']),
  technology('abyss_licence', 'Abyss licence', 'mining',
    'Extract from deeper rock with a high-demand industrial bore.', 400, ['leviathan_miner_licence', 'titan_cabling'], ['build', 'abyss']),
  technology('geological_extraction', 'Worldeater miner licence', 'mining',
    'Run the Worldeater in the deepest formations.', 525, ['abyss_licence'], ['build', 'miner_mk3']),
  technology('selective_extraction', 'Selective extraction', 'mining',
    'Collect a nominated ore without drilling through surrounding deposits.', 175, ['badger_licence'], ['build', 'selective_miner']),
  technology('drone_extraction', 'Autonomous Mining Drone', 'robotics',
    'Send a drone to mine exposed deposits in nearby passages.', 260, ['selective_extraction', 'grid_storage'],
    ['build', 'mining_drone'], { samples: { cobalt: 1 } }),

  technology('bulk_processing', 'Bulk processing', 'industry',
    'Grind materials in larger batches with a roll crusher.', 135, [], ['build', 'crusher_mk2']),
  technology('induction_smelting', 'Induction smelting', 'industry',
    'Fire crushed stock at higher throughput in an induction furnace.', 190, ['bulk_processing'], ['build', 'furnace_mk2']),
  technology('advanced_refining', 'Advanced refining', 'industry',
    'Refine ingots, coke, and selected mineral products into higher-value stock.', 320,
    ['induction_smelting', 'industrial_power'], ['build', 'refinery']),
  technology('ore_washing', 'Ore washing', 'industry',
    'Wash raw ores before smelting or sale.', 55, [], ['build', 'ore_washer']),
  technology('industrial_smelting', 'Industrial smelting', 'industry',
    'Smelt washed or crushed ore into stock for refining and alloys.', 135,
    ['ore_washing', 'industrial_power'], ['build', 'industrial_smelter']),
  technology('alloy_casting', 'Alloy casting', 'industry',
    'Combine two ingredients to produce bronze, brass, or steel.', 175, ['industrial_smelting'], ['build', 'alloy_foundry']),

  technology('fast_transport', 'Fast transport', 'transportation',
    'Move more material through an existing line with a fast conveyor.', 55, [], ['build', 'belt_fast']),
  technology('freight_handling', 'Freight handling', 'transportation',
    'Feed parallel production lines through a conveyor splitter.', 100, ['fast_transport'], ['build', 'splitter']),
  technology('freight_storage', 'Freight storage', 'transportation',
    'Hold larger stockpiles in a freight bin.', 75, ['fast_transport'], ['build', 'warehouse']),
  technology('silo_storage', 'Silo storage', 'transportation',
    'Store 500 items in one worksite silo.', 110, ['freight_storage'], ['build', 'storage_silo']),
  technology('silo_dispatch', 'Silo Dispatch', 'transportation',
    'Feed compatible stock from a silo to the next machine through its lower outlet.', 140, ['silo_storage'],
    ['passive', 'silo_dispatch']),
  technology('sorting_systems', 'Sorting systems', 'transportation',
    'Route raw and processed materials to separate conveyor lines.', 125, ['freight_handling'], ['build', 'sorter']),
  technology('vertical_transport', 'Vertical transport', 'transportation',
    'Move materials between levels on a vertical conveyor.', 75, ['fast_transport'], ['build', 'belt_vertical']),
  technology('industrial_lifting', 'Industrial lifting', 'transportation',
    'Transfer conveyor loads vertically between workshops.', 150,
    ['vertical_transport', 'freight_handling'], ['build', 'cargo_lift']),

  technology('field_surveys', 'Field surveys', 'exploration',
    'Distinguish mineral signatures using a portable geological scanner.', 65, [], ['scanner', 'portable']),
  technology('copper_resonance', 'Copper Resonance', 'exploration',
    'Find nearby copper pockets with a dedicated short-range detector.', 50, [], ['scanner', 'copper_echo']),
  technology('iron_tracing', 'Iron Tracing', 'exploration',
    'Follow approximate iron signals for smelting and alloy work.', 55, [], ['scanner', 'iron_trace']),
  technology('field_calibration', 'Signal Calibration', 'exploration',
    'Sharpen specialist detector signals while keeping the same scan range.', 110, ['field_surveys'],
    ['passive', 'field_calibration']),
  technology('industrial_lighting', 'Industrial lighting', 'exploration',
    'Light larger underground galleries with an industrial floodlight.', 65, [], ['light', 'industrial']),
  technology('cavity_mapping', 'Cavity mapping', 'exploration',
    'Detect open chambers using an advanced geological scanner.', 150, ['field_surveys'], ['scanner', 'advanced']),
  technology('deep_lighting', 'Deep lighting', 'exploration',
    'Illuminate long routes using a deep survey lamp.', 165, ['industrial_lighting'], ['light', 'deep']),
  technology('vehicle_radar', 'Vehicle radar', 'exploration',
    'Survey dense rock and larger voids from a compatible vehicle.', 250, ['cavity_mapping'], ['scanner', 'radar']),
  technology('deep_radar', 'Deep radar', 'exploration',
    'Isolate dense mineral signatures from a deep-rated rig at greater range.', 375,
    ['vehicle_radar', 'earthbreaker_licence'], ['scanner', 'deep']),

  technology('soft_rock_bracing', 'Soft rock bracing', 'geological_engineering',
    'Reinforce tunnels beyond the limits of timber bracing.', 75, [], ['build', 'reinforcement_2']),
  technology('structural_lining', 'Structural lining', 'geological_engineering',
    'Protect larger areas in deeper rock with structural lining.', 175, ['soft_rock_bracing'], ['build', 'reinforcement_3']),
  technology('hard_rock_anchors', 'Hard rock anchors', 'geological_engineering',
    'Stabilize industry in hard rock using anchored reinforcement.', 320, ['structural_lining'], ['build', 'reinforcement_4']),
  technology('geological_stabilization', 'Geological stabilization', 'geological_engineering',
    'Reinforce the deepest rock inside the permanent stabilization limit.', 500, ['hard_rock_anchors'], ['build', 'reinforcement_5']),

  technology('industrial_power', 'Industrial power', 'cables',
    'Supply more machines using an industrial generator.', 175, [], ['build', 'generator_mk2']),
  technology('grid_storage', 'Grid storage', 'energy',
    'Store spare power for factories to keep running between fuel loads.', 150, ['industrial_power'], ['build', 'battery']),
  technology('energy_efficiency', 'Energy efficiency', 'maintenance',
    'Run machinery longer on each unit of generator fuel.', 220, ['grid_storage'], ['passive', 'energy_efficiency']),
  technology('automated_service', 'Automatic drill service', 'maintenance',
    'Replace worn bits in adjacent stationary miners using stored spares.', 195,
    ['carbide_tooling', 'industrial_power'], ['build', 'maintenance_station']),
  technology('service_gantry', 'Service Gantry', 'maintenance',
    'Reach miners across a clear maintenance aisle using the same spares and power.', 230, ['automated_service'],
    ['passive', 'service_gantry']),

  technology('highflow_cabling', 'High-Flow Cable licence', 'cables',
    'Carry higher loads through busy industrial circuits.', 75, [], ['build', 'highflow_cable']),
  technology('deepshield_cabling', 'Deep-Shield Cable licence', 'cables',
    'Keep high-capacity power connections viable deeper underground.', 150, ['highflow_cabling'], ['build', 'deepshield_cable']),
  technology('titan_cabling', 'Titan Cable licence', 'cables',
    'Carry the heaviest electrical loads over deep routes.', 275, ['deepshield_cabling'], ['build', 'titan_cable']),

  technology('small_charging', 'Small Charger licence', 'charging',
    'Set up a charging point for lower-demand equipment.', 55, [], ['build', 'charge_small']),
  technology('vehicle_charging', 'Vehicle Charger licence', 'charging',
    'Supply battery charge to electric mining rigs.', 85, ['small_charging'], ['build', 'charge_vehicle']),
  technology('rapid_charging', 'Rapid Charger licence', 'charging',
    'Refill compatible batteries faster using a higher-power grid.', 135,
    ['vehicle_charging', 'highflow_cabling'], ['build', 'charge_rapid']),
  technology('heavy_charging', 'Heavy Charger licence', 'charging',
    'Serve large mining batteries with an industrial charger.', 220, ['rapid_charging', 'deepshield_cabling'], ['build', 'charge_heavy']),
  technology('ultra_charging', 'Ultra Charger licence', 'charging',
    'Service the largest batteries at high charging throughput.', 375, ['heavy_charging', 'titan_cabling'], ['build', 'charge_ultra']),

  technology('industrial_foundations', 'Industrial foundations', 'civil',
    'Build durable floors for heavy worksites.', 55, [], ['build', 'industrial_floor']),
  technology('steel_structures', 'Steel structures', 'civil',
    'Buy load-bearing steel blocks for industrial buildings.', 85, ['industrial_foundations'], ['build', 'steel_block']),
  technology('carbide_tooling', 'Carbide tooling', 'mechanical',
    'Fit carbide cutting heads for rock rated up to hardness seven.', 100, [], ['part', 'bit_carbide']),
  technology('diamond_tooling', 'Diamond tooling', 'mechanical',
    'Fit long-lived diamond cutting heads for extreme-depth rock.', 220, ['carbide_tooling'], ['part', 'bit_diamond']),
  technology('experimental_tooling', 'Experimental tooling', 'mechanical',
    'Fit experimental heads capable of cutting hardness-nine deposits.', 350, ['diamond_tooling'], ['part', 'bit_experimental'],
    { samples: { diamond: 1 } }),

  technology('personnel_lift_licence', 'Basic passenger elevator', 'lift_systems',
    'Travel through connected shaft stops in a personnel carriage.', 45, [], ['build', 'lift_personnel']),
  technology('cargo_lift_licence', 'Light cargo elevator', 'lift_systems',
    'Carry a miner and a compact rig through a wider shaft.', 55, ['personnel_lift_licence'], ['build', 'lift_cargo']),
  technology('industrial_elevator_licence', 'Industrial elevator', 'lift_systems',
    'Move medium crawlers and parked equipment.', 150, ['cargo_lift_licence', 'highflow_cabling'], ['build', 'lift_industrial']),
  technology('high_speed_elevator_licence', 'High-speed elevator', 'lift_systems',
    'Reach deep galleries with a faster, wider platform.', 235, ['industrial_elevator_licence', 'deepshield_cabling'], ['build', 'lift_high_speed']),
  technology('atlas_lift_licence', 'Heavy freight elevator', 'lift_systems',
    'Carry deep excavation rigs in a wide powered shaft.', 320, ['high_speed_elevator_licence', 'titan_cabling'], ['build', 'lift_atlas']),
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

export function unlockTechnology(research, id, inventory = {}) {
  if (!validResearch(research)) return failure('The research progress is invalid.', research);
  const definition = typeof id === 'string' ? TECHNOLOGIES[id] : undefined;
  if (!definition || definition.legacy) return failure('Unknown technology.', research);
  if (research.unlocked.includes(id)) return failure('This technology is already unlocked.', research);
  const missing = definition.requires.find(required => !research.unlocked.includes(required));
  if (missing) return failure(`Unlock ${TECHNOLOGIES[missing].name} first.`, research);
  if (research.points < definition.cost) return failure(`This technology requires ${definition.cost} Research Points.`, research);
  const samples = Object.entries(definition.samples);
  if (samples.some(([key, amount]) => (inventory[key] ?? 0) < amount)) {
    return failure('Bring the required mineral samples to the Research Center.', research);
  }
  return {
    ok: true,
    technology: definition,
    materials: samples,
    research: { points: research.points - definition.cost, unlocked: [...research.unlocked, id], redeemed: research.redeemed.slice() },
  };
}
