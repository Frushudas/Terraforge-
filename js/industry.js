import { AIR, MAT, MATERIALS, ORE_PROFILES, TILE, WORLD_DEPTH, WORLD_HALF_WIDTH } from './world.js';
import { DRILL_BITS, advanceDrillBit, defaultDrillBit, drillBitRemaining, installDrillBit } from './equipment.js';
import { CHARGERS, LIFTS } from './power.js';

const kit = (id, name, kind, color, cost, description, properties = {}) => Object.freeze({
  id, name, kind, color, cost, description, w: 1, h: 1, ...properties,
});

export const BUILD = Object.freeze(Object.fromEntries([
  kit('block', 'Foundry block', 'block', '#a8a4a1', 3, 'A solid structural tile.', { tile: MAT.BRICK, solid: true }),
  kit('stone_block', 'Stone block', 'block', '#9c9993', 5, 'A solid dressed-stone building block.', {
    tile: MAT.STONE_BLOCK, solid: true,
  }),
  kit('concrete_block', 'Concrete block', 'block', '#b2a898', 8, 'A solid cast block for buildings and mine entrances.', {
    tile: MAT.CONCRETE_BLOCK, solid: true,
  }),
  kit('steel_block', 'Steel block', 'block', '#8fa0ab', 16, 'A solid panel of riveted structural steel.', {
    tile: MAT.STEEL_BLOCK, solid: true,
  }),
  kit('glass_block', 'Glass block', 'block', '#91b7bb', 10, 'A solid window panel for an enclosed workshop.', {
    tile: MAT.GLASS_BLOCK, solid: true,
  }),
  kit('platform', 'Catwalk', 'platform', '#a9987c', 4, 'A walkable ledge with room to climb through.', { tile: MAT.PLATFORM }),
  kit('wood_platform', 'Wood platform', 'platform', '#b48f63', 3, 'A timber ledge you can jump through from below.', {
    tile: MAT.WOOD_PLATFORM,
  }),
  kit('stone_platform', 'Stone platform', 'platform', '#a5a198', 6, 'A dressed-stone ledge with a one-way walking surface.', {
    tile: MAT.STONE_PLATFORM,
  }),
  kit('steel_catwalk', 'Steel catwalk', 'platform', '#a0a9af', 12, 'A steel walkway with a one-way walking surface.', {
    tile: MAT.STEEL_CATWALK,
  }),
  kit('reinforced_wall', 'Reinforced wall', 'wall', '#88958f', 19, 'A solid wall faced with heavy steel ribs.', {
    tile: MAT.REINFORCED_WALL, solid: true,
  }),
  kit('industrial_floor', 'Industrial floor', 'floor', '#aaa594', 11, 'A solid, treaded deck for industrial rooms.', {
    tile: MAT.INDUSTRIAL_FLOOR, solid: true,
  }),
  kit('support_beam', 'Support beam', 'beam', '#948c73', 9, 'A beam for framing workshops and shafts.', {
    tile: MAT.SUPPORT_BEAM, solid: MATERIALS[MAT.SUPPORT_BEAM]?.solid,
  }),
  kit('vehicle_ramp', 'Vehicle ramp', 'ramp', '#b5a16e', 13, 'A sloped approach for walking and driving. Rotate to reverse the slope.', {
    tile: MAT.RAMP_RIGHT, reverseTile: MAT.RAMP_LEFT, solid: true, directional: true,
  }),
  kit('background_wall', 'Background wall', 'wall', '#756963', 2, 'A backing panel that shares a tile with foreground construction.', {
    background: MAT.BACKGROUND_WALL,
  }),
  kit('door', 'Workshop door', 'door', '#ad936a', 13, 'A solid framed door that opens when interacted with.', {
    tile: MAT.DOOR_CLOSED, variants: Object.freeze([MAT.DOOR_OPEN]), solid: true,
  }),
  kit('ladder', 'Ladder', 'ladder', '#d2ab67', 4, 'Climb a shaft with W and S.', { tile: MAT.LADDER }),
  kit('lamp', 'Work lamp', 'lamp', '#ffd466', 9, 'Mount a warm light in a tunnel.', { tile: MAT.LIGHT }),
  kit('miner', 'Pebble', 'miner', '#d5a064', 62, 'Samples shallow ground through a small drill head.', {
    rate: 1.15, capacity: 4, power: 1, hardness: 3, reach: 18, maxDepth: 160,
  }),
  kit('belt', 'Conveyor', 'belt', '#9c9b8a', 8, 'Carries one material at a time in its facing direction.', {
    rate: 0.34, capacity: 1, directional: true,
  }),
  kit('crusher', 'Jaw crusher', 'crusher', '#d7a07d', 49, 'Grinds raw material for sale or firing.', {
    rate: 1.05, capacity: 5, power: 1, stage: 'crushed',
  }),
  kit('furnace', 'Batch furnace', 'furnace', '#e69361', 72, 'Fires crushed material into a higher-value product.', {
    rate: 1.65, capacity: 5, power: 2, stage: 'fired',
  }),
  kit('crate', 'Storage crate', 'crate', '#b48f63', 24, 'Stores up to 20 items from a conveyor or machine.', {
    capacity: 20,
  }),
  kit('generator', 'Coal generator', 'generator', '#e7aa56', 55, 'Burns coal to supply up to four power within eight tiles.', {
    supply: 4, radius: 8, fuelSeconds: 100, capacity: 12,
  }),
  kit('reinforcement', 'Timber bracing', 'reinforcement', '#d2ab67', 18, 'Stabilizes a small area in shallow ground.', {
    tier: 1, radius: 1,
  }),
  kit('reinforcement_2', 'Steel bracing', 'reinforcement', '#aeb8bf', 36, 'Stabilizes deeper earth and soft rock.', {
    tier: 2, radius: 1, research: 6,
  }),
  kit('reinforcement_3', 'Structural lining', 'reinforcement', '#bbbd98', 67, 'Stabilizes moderately deep excavations.', {
    tier: 3, radius: 2, research: 14,
  }),
  kit('reinforcement_4', 'Rock anchors', 'reinforcement', '#d29d7e', 110, 'Stabilizes excavations in hard rock.', {
    tier: 4, radius: 2, research: 25,
  }),
  kit('reinforcement_5', 'Geological stabilizer', 'reinforcement', '#a6c5a6', 188, 'Stabilizes the deepest ground eligible for reinforcement.', {
    tier: 5, radius: 3, research: 40,
  }),
  kit('miner_mk2', 'Pebble MKII', 'miner', '#d7aa79', 210, 'A wider, faster extractor for harder deposits.', {
    w: 2, rate: 0.72, capacity: 8, power: 2, hardness: 5, reach: 30, maxDepth: 420, research: 9,
  }),
  kit('burrow', 'Burrow', 'miner', '#cda07d', 1_250, 'A narrow shaft rig with a longer bore and a copper feed.', {
    h: 2, rate: 0.69, capacity: 11, power: 2, hardness: 5, reach: 36, maxDepth: 500, minCable: 1,
  }),
  kit('badger', 'Badger', 'miner', '#bf9e86', 4_200, 'A twin-bore rig for platinum-bearing rock and mid-depth galleries.', {
    w: 2, h: 2, rate: 0.63, capacity: 14, power: 3, hardness: 6, reach: 42, maxDepth: 600, minCable: 2,
  }),
  kit('rockjaw_miner', 'Rockjaw', 'miner', '#bd8680', 16_000, 'A low-profile rig with three drilling columns for hard deposits.', {
    w: 3, rate: 0.54, capacity: 18, power: 4, hardness: 6, reach: 48, maxDepth: 720, minCable: 3,
  }),
  kit('stonebreaker', 'Stonebreaker', 'miner', '#ac98b7', 55_000, 'A multi-column rig that bores crystal-bearing rock.', {
    w: 3, h: 2, rate: 0.48, capacity: 22, power: 5, hardness: 7, reach: 56, maxDepth: 840, minCable: 3,
  }),
  kit('leviathan_miner', 'Leviathan', 'miner', '#88a4b8', 165_000, 'Four wide bore columns extend through deep pressure rock.', {
    w: 4, h: 2, rate: 0.42, capacity: 28, power: 6, hardness: 8, reach: 64, maxDepth: 960, minCable: 4,
  }),
  kit('abyss', 'Abyss', 'miner', '#a28bc2', 450_000, 'Draws from the deepest exotic veins through a shielded heavy bore.', {
    w: 3, h: 3, rate: 0.34, capacity: 34, power: 7, hardness: 8, reach: 72, maxDepth: 1100, minCable: 5,
  }),
  kit('miner_mk3', 'Worldeater', 'miner', '#e1be75', 1_800_000, 'A compact full-depth station for the deepest viable mineral seams.', {
    w: 2, h: 2, rate: 0.27, capacity: 42, power: 9, hardness: 9, reach: 84, maxDepth: 1200, minCable: 5,
  }),
  kit('belt_fast', 'Fast conveyor', 'belt', '#a7b3a5', 17, 'Moves items roughly twice as fast as a standard belt.', {
    rate: 0.16, capacity: 1, directional: true, research: 4,
  }),
  kit('belt_vertical', 'Vertical conveyor', 'belt', '#91b0a7', 22, 'Carries material upward or downward. Reverse to change direction.', {
    rate: 0.29, capacity: 1, directional: true, vertical: true, research: 5,
  }),
  kit('splitter', 'Belt splitter', 'belt', '#deb785', 32, 'Alternates incoming items between its two output lanes.', {
    h: 2, rate: 0.29, capacity: 1, directional: true, split: true, research: 8,
  }),
  kit('sorter', 'Material sorter', 'belt', '#9ecdac', 72, 'Sends raw stock through the upper outlet and processed stock through the lower outlet.', {
    h: 2, rate: 0.22, capacity: 1, directional: true, sort: true,
  }),
  kit('cargo_lift', 'Cargo lift', 'belt', '#92a0c4', 124, 'Uses two power units to carry cargo up or down a two-tile shaft.', {
    h: 2, rate: 0.26, capacity: 1, power: 2, directional: true, vertical: true,
  }),
  kit('crusher_mk2', 'Roll crusher', 'crusher', '#dba886', 188, 'High-throughput grinding with room for larger batches.', {
    w: 2, rate: 0.51, capacity: 12, power: 2, stage: 'crushed', research: 11,
  }),
  kit('furnace_mk2', 'Induction furnace', 'furnace', '#f3a268', 263, 'Fires crushed stock faster at higher power draw.', {
    w: 2, rate: 0.72, capacity: 12, power: 3, stage: 'fired', research: 15,
  }),
  kit('refinery', 'Pressure refinery', 'refinery', '#a8b7c8', 380, 'Refines ingots, coke, and selected mineral products into premium stock.', {
    w: 2, rate: 1.4, capacity: 10, power: 4, stage: 'refined',
  }),
  kit('warehouse', 'Freight bin', 'crate', '#a49d83', 124, 'A two-tile container that stores up to 100 items.', {
    w: 2, capacity: 100, research: 8,
  }),
  kit('generator_mk2', 'Industrial generator', 'generator', '#edb76b', 235, 'Supplies up to 9 power within twelve tiles.', {
    w: 2, supply: 9, radius: 12, fuelSeconds: 150, capacity: 24, research: 14,
  }),
  kit('battery', 'Grid battery', 'battery', '#9fb381', 116, 'Stores spare generator power and backs up nearby machines.', {
    capacity: 0, supply: 3, radius: 6, chargeRate: 2, chargeCapacity: 64,
  }),
  kit('lift_rail', 'Elevator rail', 'lift_rail', '#a7b3cd', 4, 'Extends an elevator shaft by one tile from an installed station.'),
  ...Object.values(CHARGERS).map(device => kit(device.id, device.name, 'charger', '#91bca5', device.cost, device.description,
    { ...device, minCable: device.rank, capacity: 0 })),
  ...Object.values(LIFTS).map(device => kit(device.id, device.name, 'lift', '#a7b3cd', device.cost, device.description,
    { ...device, minCable: device.rank })),
].map(definition => [definition.id, definition])));

const rawMaterials = new Map(MATERIALS.filter(material => material?.resource && material.value > 0)
  .map(material => [material.key, material]));
const metalNames = { bauxite: 'Aluminum', lithium: 'Lithium' };
const firedNames = {
  dirt: 'Compacted fill',
  sand: 'Cast glass',
  clay: 'Fired ceramic',
  soft_stone: 'Cast stone',
  limestone: 'Quicklime',
  granite: 'Sintered granite',
  coal: 'Coke',
  quartz: 'Fused quartz',
  crystal: 'Refined crystal',
  exotic: 'Purified deep mineral',
  sulfur: 'Sulfur concentrate',
  uranium: 'Uranium trade ingot',
};
const refinedNames = {
  coal: 'Graphite concentrate',
  quartz: 'Optical quartz',
  crystal: 'Crystal prism',
  exotic: 'Stabilized mineral',
  uranium: 'Sealed uranium specimen',
};
const refinedValues = {
  coal: 120,
  copper: 4_200,
  iron: 7_600,
  quartz: 12_000,
  silver: 14_600,
  gold: 27_500,
  titanium: 80_000,
  platinum: 160_000,
  crystal: 375_000,
  exotic: 625_000,
};
const refinedMultiplier = { early: 260, intermediate: 375, deep: 650, extreme: 1100, endgame: 350 };

function refinedProductName(key, name, profile) {
  if (refinedNames[key]) return refinedNames[key];
  if (!profile) return undefined;
  if (profile.kind === 'metal') return `${name} billet`;
  if (profile.kind === 'gem') return `Cut ${name.toLowerCase()}`;
  return `Refined ${name.toLowerCase()}`;
}

const products = Object.create(null);
for (const material of rawMaterials.values()) {
  const { id, key, name, color, accent, value } = material;
  const profile = ORE_PROFILES[id];
  const classifications = profile ? { group: profile.group, kind: profile.kind } : {};
  const crushed = `crushed_${key}`;
  const isMetal = profile?.kind === 'metal';
  const fired = isMetal ? `${key}_ingot` : `fired_${key}`;
  const productName = metalNames[key] ?? name.replace(/ ore$/, '');
  const refinedName = refinedProductName(key, productName, profile);
  const refined = refinedName && `refined_${key}`;
  const firedName = isMetal ? `${productName} ingot` : `Fired ${name.toLowerCase()}`;
  products[crushed] = Object.freeze({
    key: crushed, name: `Crushed ${name.toLowerCase()}`, color, accent,
    value: Math.max(value + 1, Math.ceil(value * 1.45)), source: key, next: fired, stage: 'crushed', ...classifications,
  });
  products[fired] = Object.freeze({
    key: fired, name: firedNames[key] ?? firedName,
    color: accent || color, value: Math.max(value + 2, Math.ceil(value * 2.45)), source: key, next: refined, stage: 'fired', ...classifications,
  });
  if (refined) {
    const refinedValue = refinedValues[key] ?? value * refinedMultiplier[profile.group];
    products[refined] = Object.freeze({
      key: refined, name: refinedName, color: accent || color, accent: '#e9e9c5',
      value: refinedValue, source: key, stage: 'refined', ...classifications,
    });
  }
}
export const RESOURCE_PRODUCTS = Object.freeze(products);
export const resourceInfo = key => rawMaterials.get(key) || RESOURCE_PRODUCTS[key];

const placedTiles = new Map(Object.values(BUILD).flatMap(build =>
  [build.tile, build.reverseTile, ...(build.variants ?? [])].filter(Number.isInteger).map(tile => [tile, build])));
const backingTiles = new Map(Object.values(BUILD).filter(build => build.background).map(build => [build.background, build]));
const tileForDirection = (build, dir) => dir < 0 && build.reverseTile ? build.reverseTile : build.tile;

export const constructionKitForTile = tile => placedTiles.get(tile);
const MAX_MACHINES = 15000;
const cellKey = (x, y) => `${x},${y}`;
const failure = reason => ({ ok: false, reason });
const success = result => ({ ok: true, ...result });
const unrestricted = () => true;
const standby = () => false;
const inBounds = (build, x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y) &&
  x >= -WORLD_HALF_WIDTH && x + build.w <= WORLD_HALF_WIDTH && y + build.h <= WORLD_DEPTH;
const isShaftLadder = (tile, x, y) => tile === MAT.LADDER && x === 2 && y >= -1 && y <= 10;
const stock = (inventory, key) => {
  const count = inventory?.[key];
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
};

function addItem(inventory, key, amount) {
  inventory[key] = stock(inventory, key) + amount;
}

function storeItems(inventory, items) {
  if (!inventory) return false;
  const updated = new Map();
  for (const key of items) {
    const count = (updated.get(key) ?? stock(inventory, key)) + 1;
    if (!Number.isSafeInteger(count)) return false;
    updated.set(key, count);
  }
  for (const [key, count] of updated) inventory[key] = count;
  return true;
}

function* machineItems(machines) {
  for (const { id, buffer, output, bit, bitWear } of machines) {
    yield id;
    yield* buffer;
    yield* output;
    if (bit && bitWear === 0) yield bit;
  }
}

function overlapsPlayer(build, x, y, player) {
  if (!player || (build.tile && !build.solid)) return false;
  const width = player.width ?? player.w;
  const height = player.height ?? player.h;
  return player.x < (x + build.w) * TILE && player.x + width > x * TILE &&
    player.y < (y + build.h) * TILE && player.y + height > y * TILE;
}

function makeObject(id, x, y, dir, saved = {}) {
  const object = {
    id, x, y, dir,
    buffer: Array.isArray(saved.buffer) ? saved.buffer.slice() : [],
    output: Array.isArray(saved.output) ? saved.output.slice() : [],
    progress: saved.progress || 0,
    fuel: saved.fuel ?? 0,
    drillDepth: saved.drillDepth || 0,
    lane: saved.lane || 0,
    active: false,
    powered: false,
    status: 'Installed',
  };
  if (BUILD[id].kind === 'miner') {
    object.bit = saved.bit ?? null;
    object.bitWear = saved.bitWear ?? 0;
    object.status = minerBitStatus(object).status ?? 'Installed';
  }
  return object;
}

function supportsInput(build, key) {
  if (build.kind === 'generator') return key === 'coal' || key === 'fired_coal';
  if (!resourceInfo(key)) return false;
  if (build.kind === 'crusher') return rawMaterials.has(key);
  const product = RESOURCE_PRODUCTS[key];
  if (build.kind === 'furnace') return product?.stage === 'crushed';
  if (build.kind === 'refinery') return product?.stage === 'fired' && Boolean(product.next);
  return build.kind === 'crate' || build.kind === 'belt';
}

function supportsOutput(build, key) {
  if (build.kind === 'miner') return rawMaterials.has(key);
  if (build.stage) return RESOURCE_PRODUCTS[key]?.stage === build.stage;
  return build.kind === 'belt' && Boolean(resourceInfo(key));
}

function storedFields({ id, x, y, dir, buffer, output, progress, fuel, drillDepth, lane, bit, bitWear }) {
  return { id, x, y, dir, buffer: buffer.slice(), output: output.slice(), progress, fuel, drillDepth, lane,
    ...(BUILD[id].kind === 'miner' ? { bit, bitWear } : {}) };
}

function validItems(items, capacity, accepts) {
  if (!Array.isArray(items) || items.length > capacity) return false;
  for (const key of items) {
    if (typeof key !== 'string' || !accepts(key)) return false;
  }
  return true;
}

function validateMinerBit(build, saved) {
  if (build.kind !== 'miner') {
    if (Object.hasOwn(saved, 'bit') || Object.hasOwn(saved, 'bitWear')) throw new TypeError('Invalid machine drill bit.');
    return {};
  }
  const { bit = defaultDrillBit(build.hardness), bitWear = 0 } = saved;
  const installed = bit === null || (typeof bit === 'string' && Object.hasOwn(DRILL_BITS, bit));
  if (!installed || !Number.isFinite(bitWear) || bitWear < 0 || bitWear > (DRILL_BITS[bit]?.durability ?? 0)) {
    throw new TypeError('Invalid machine drill bit.');
  }
  return { bit, bitWear };
}

export function minerBitStatus(machine) {
  if (BUILD[machine?.id]?.kind !== 'miner') return null;
  const bit = DRILL_BITS[machine.bit] ?? null;
  const remaining = bit ? drillBitRemaining(machine) : 0;
  let status = null;
  if (!bit) status = 'Needs drill bit';
  else if (remaining <= 0) status = 'Drill bit worn out';
  return { bit, remaining, status };
}

export function validateFactorySnapshot(snapshot) {
  if (!Array.isArray(snapshot) || snapshot.length > MAX_MACHINES) throw new TypeError('Invalid factory layout.');
  const occupied = new Set();
  return Array.from(snapshot, saved => {
    const build = Object.hasOwn(BUILD, saved?.id) && BUILD[saved.id];
    if (!build || build.tile || build.background || build.tier || build.kind === 'lift_rail' || !inBounds(build, saved.x, saved.y)) {
      throw new TypeError('Invalid machine footprint.');
    }
    const { id, x, y, dir, buffer = [], output = [], progress = 0, fuel = 0, drillDepth = 0, lane = 0 } = saved;
    const axis = build.vertical ? 2 : 1;
    const fuelLimit = build.chargeCapacity ?? (build.fuelSeconds ?? 0) * 1.8;
    if ((dir !== axis && dir !== -axis) ||
      !validItems(buffer, build.capacity, key => supportsInput(build, key)) ||
      !validItems(output, build.kind === 'belt' ? 1 - buffer.length : build.capacity, key => supportsOutput(build, key)) ||
      !Number.isFinite(progress) || progress < 0 || progress >= 1 ||
      !Number.isFinite(fuel) || fuel < 0 || fuel > fuelLimit ||
      !Number.isInteger(drillDepth) || drillDepth < 0 || drillDepth >= (build.reach ?? 1) ||
      !Number.isInteger(lane) || lane < 0 || lane > (build.split ? 1 : 0)) {
      throw new TypeError('Invalid machine state.');
    }
    for (let dy = 0; dy < build.h; dy++) {
      for (let dx = 0; dx < build.w; dx++) {
        const key = cellKey(x + dx, y + dy);
        if (occupied.has(key)) throw new TypeError('Overlapping machine footprints.');
        occupied.add(key);
      }
    }
    const drill = validateMinerBit(build, saved);
    return storedFields({ id, x, y, dir, buffer, output, progress, fuel, drillDepth, lane, ...drill });
  });
}

export function acceptsMaterial(object, key) {
  const build = Object.hasOwn(BUILD, object?.id) && BUILD[object.id];
  return Boolean(build && supportsInput(build, key));
}

function freeInputSlots(object, build) {
  return build.capacity - object.buffer.length - (build.kind === 'belt' ? object.output.length : 0);
}

function outputKey(build, input) {
  if (build.kind === 'crusher') return `crushed_${input}`;
  return RESOURCE_PRODUCTS[input]?.next;
}

function findDeposit(machine, build, world, canExcavate, bitHardness = build.hardness) {
  let blocked;
  for (let offset = 0; offset < build.w; offset++) {
    const x = machine.x + offset;
    const deepest = world.surfaceY(x) + build.maxDepth;
    for (let depth = 0; depth < build.reach; depth++) {
      const y = machine.y + build.h + depth;
      if (y > deepest) break;
      const material = MATERIALS[world.get(x, y)];
      if (!material?.solid) continue;
      if (!canExcavate(x, y)) {
        blocked ??= 'Protected ground';
        break;
      }
      if (!rawMaterials.has(material.key) || material.hardness > build.hardness) break;
      if (material.hardness > bitHardness) {
        blocked ??= 'Drill bit too soft';
        break;
      }
      return { x, y, depth, resource: material.key, hardness: material.hardness };
    }
  }
  return blocked ? { blocked } : null;
}

function reinforcementCells(build, x, y, world) {
  const cells = [];
  for (let dy = -build.radius; dy <= build.radius; dy++) {
    for (let dx = -build.radius; dx <= build.radius; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (world.reinforcementTier(tx, ty) <= build.tier && !world.isReinforced(tx, ty)) cells.push([tx, ty]);
    }
  }
  return cells;
}

function outlet(machine, build, lane) {
  const { x, y, dir } = machine;
  if (build.vertical) return [x, y + (dir === 2 ? -1 : build.h)];
  const side = dir === -1 ? x - 1 : x + build.w;
  return [side, build.split || build.sort ? y + lane : y + build.h - 1];
}

function inRange(source, target, radius) {
  const a = BUILD[source.id];
  const b = BUILD[target.id];
  return Math.hypot(source.x + a.w / 2 - target.x - b.w / 2,
    source.y + a.h / 2 - target.y - b.h / 2) <= radius;
}

function canSupply(supply, machine, draw, minCable, network) {
  if (supply.left < draw) return false;
  if (network?.tryPower(supply.machine, machine, draw, Math.max(1, minCable))) return true;
  return !minCable && inRange(supply.machine, machine, supply.build.radius);
}

function balanceBatteries(batteries, generators, seconds, network) {
  for (const { machine, build, left, limit } of batteries) {
    const draw = limit - left;
    if (draw > 0) {
      machine.fuel = Math.max(0, machine.fuel - draw * seconds);
      machine.status = 'Supplying backup power';
      machine.active = true;
      continue;
    }
    const chargeRate = Math.min(build.chargeRate, (build.chargeCapacity - machine.fuel) / seconds);
    if (chargeRate <= 0) continue;
    for (const generator of generators) {
      const power = Math.min(chargeRate, generator.left);
      if (power <= 0 || !canSupply(generator, machine, power, 0, network)) continue;
      generator.left -= power;
      machine.fuel = Math.min(build.chargeCapacity, machine.fuel + power * seconds);
      machine.status = 'Charging';
      machine.active = true;
      machine.powered = true;
      break;
    }
  }
}

function coalReserve(build, material) {
  if (!material) return 0;
  return build.fuelSeconds * (material === 'fired_coal' ? 1.8 : 1);
}

export class Factory {
  constructor(snapshot = []) {
    this.objects = [];
    this.cells = new Map();
    for (const saved of validateFactorySnapshot(snapshot)) {
      this.#add(makeObject(saved.id, saved.x, saved.y, saved.dir, saved));
    }
  }

  #add(object) {
    const build = BUILD[object.id];
    this.objects.push(object);
    for (let dy = 0; dy < build.h; dy++) {
      for (let dx = 0; dx < build.w; dx++) {
        this.cells.set(cellKey(object.x + dx, object.y + dy), object);
      }
    }
  }

  #discard(object) {
    const build = BUILD[object.id];
    this.objects.splice(this.objects.indexOf(object), 1);
    for (let dy = 0; dy < build.h; dy++) {
      for (let dx = 0; dx < build.w; dx++) {
        this.cells.delete(cellKey(object.x + dx, object.y + dy));
      }
    }
  }

  at(x, y) {
    return this.cells.get(cellKey(x, y));
  }

  preview(id, x, y, dir, world, inventory, player, canExcavate = unrestricted) {
    const build = Object.hasOwn(BUILD, id) && BUILD[id];
    if (!build || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return failure('Choose a grid cell.');
    if (!inBounds(build, x, y)) return failure('The footprint lies beyond the world boundary.');
    if (build.kind === 'lift_rail') return failure('Use an elevator station to extend the rail.');
    if (!stock(inventory, id)) return failure(`No ${build.name.toLowerCase()} in your pack.`);
    const facing = build.vertical ? (dir < 0 ? -2 : 2) : (dir < 0 ? -1 : 1);
    if (build.background) {
      if (world.getBackground(x, y) !== AIR) return failure('This cell already has a background wall.');
      return success({ build, dir: facing, layer: 'background', tile: build.background });
    }
    if (build.tier) {
      const needed = world.reinforcementTier(x, y);
      if (!Number.isFinite(needed)) return failure('This cell lies outside the reinforcement zone.');
      if (build.tier < needed) return failure(`Ground requires ${BUILD[`reinforcement_${needed}`]?.name || 'stronger bracing'}.`);
      const cells = reinforcementCells(build, x, y, world);
      if (!cells.length) return failure('This area is already stabilized.');
      return success({ build, dir: facing, cells });
    }
    if (!build.tile && this.objects.length >= MAX_MACHINES) return failure('The factory has reached its machine limit.');
    for (let dy = 0; dy < build.h; dy++) {
      for (let dx = 0; dx < build.w; dx++) {
        if (world.get(x + dx, y + dy) !== AIR || this.at(x + dx, y + dy)) return failure('The footprint is blocked.');
      }
    }
    if (overlapsPlayer(build, x, y, player)) return failure('Step clear of the footprint.');
    let deposit;
    if (build.kind === 'miner') {
      if (world.depthAt(x, y) > build.maxDepth) return failure('The drill cannot operate at this depth.');
      const foundation = MATERIALS[world.get(x, y + build.h)];
      if (!foundation?.solid || !rawMaterials.has(foundation.key)) return failure('Place the drill directly above natural ground.');
      deposit = findDeposit({ x, y }, build, world, canExcavate);
      if (deposit?.blocked) return failure('The drill cannot cut through protected ground.');
      if (!deposit) return failure('No drillable material beneath this footprint.');
    }
    return success({ build, dir: facing, tile: tileForDirection(build, facing), deposit });
  }

  place(id, x, y, dir, world, inventory, player, canExcavate = unrestricted) {
    const check = this.preview(id, x, y, dir, world, inventory, player, canExcavate);
    if (!check.ok) return check;
    const { build } = check;
    let object;
    if (build.tier) {
      for (const [tx, ty] of check.cells) world.reinforce(tx, ty, build.tier);
    } else if (build.background) {
      if (!world.setBackground(x, y, check.tile)) return failure('This cell cannot hold a background wall.');
    } else if (build.tile) {
      if (!world.set(x, y, check.tile)) return failure('This cell cannot hold construction.');
    } else {
      object = makeObject(id, x, y, check.dir);
      if (check.deposit) {
        const bit = Object.values(DRILL_BITS).find(item => item.hardness >= check.deposit.hardness && stock(inventory, item.id));
        if (bit) {
          installDrillBit(object, bit.id, inventory);
          object.status = 'Installed';
        }
      }
      this.#add(object);
    }
    addItem(inventory, id, -1);
    return success({ object, build, tile: check.tile });
  }

  replacementPreview(id, x, y, world, inventory, player, dir = 1) {
    const build = Object.hasOwn(BUILD, id) && BUILD[id];
    if (!build?.tile || build.w !== 1 || build.h !== 1) return failure('Select a construction tile to place.');
    if (!inBounds(build, x, y)) return failure('The tile lies beyond the world boundary.');
    const object = this.at(x, y);
    if (object) return { ...failure('Dismantle this machine before building here.'), important: true, object };
    const installedTile = world.get(x, y);
    if (isShaftLadder(installedTile, x, y)) return failure('The shaft ladder is permanent.');
    const previous = constructionKitForTile(installedTile);
    if (!previous) return failure('Aim at a construction tile to replace it.');
    const tile = tileForDirection(build, dir);
    const reorienting = previous === build && Boolean(build.reverseTile) && tile !== installedTile;
    if (previous === build && !reorienting) return failure('This tile already has that construction.');
    if (!reorienting && !stock(inventory, id)) return failure(`No ${build.name.toLowerCase()} in your pack.`);
    if (!reorienting && stock(inventory, previous.id) === Number.MAX_SAFE_INTEGER) return failure('Your pack cannot hold the recovered tile.');
    if (overlapsPlayer(build, x, y, player)) return failure('Step clear of the footprint.');
    return success({ build, previous, tile, reorienting });
  }

  replaceTile(id, x, y, world, inventory, player, dir = 1) {
    const check = this.replacementPreview(id, x, y, world, inventory, player, dir);
    if (!check.ok) return check;
    if (!world.set(x, y, check.tile)) return failure('This cell cannot hold construction.');
    if (!check.reorienting) {
      addItem(inventory, id, -1);
      addItem(inventory, check.previous.id, 1);
    }
    return check;
  }

  removalPreview(x, y, world, { background = false } = {}) {
    const backing = backingTiles.get(world?.getBackground?.(x, y));
    if (background) {
      return backing ? success({ build: backing, layer: 'background' }) : failure('No background wall here.');
    }
    const object = this.at(x, y);
    if (object) return success({ object, build: BUILD[object.id], layer: 'machine', important: true });
    const tile = world?.get(x, y);
    if (isShaftLadder(tile, x, y)) return failure('The shaft ladder is permanent.');
    const build = constructionKitForTile(tile);
    if (build) return success({ build, layer: 'foreground' });
    if (backing) return success({ build: backing, layer: 'background' });
    return failure('No construction to recover here.');
  }

  remove(x, y, inventory, world, options) {
    if (!inventory) return failure('Your pack is unavailable.');
    const check = this.removalPreview(x, y, world, options);
    if (!check.ok) return check;
    const { object, build, layer } = check;
    if (object) {
      if (!storeItems(inventory, machineItems([object]))) return failure('Your pack cannot hold the recovered items.');
      this.#discard(object);
      return success({ object, build, layer, count: 1 });
    }
    if (stock(inventory, build.id) === Number.MAX_SAFE_INTEGER) return failure('Your pack cannot hold another kit.');
    const removed = layer === 'background' ? world.setBackground(x, y, AIR) : world.set(x, y, AIR);
    if (!removed) return failure('No construction to recover here.');
    addItem(inventory, build.id, 1);
    return success({ build, layer, count: 1 });
  }

  collect(x, y, inventory) {
    const object = this.at(x, y);
    if (!object) return failure('No machine here.');
    const { kind } = BUILD[object.id];
    const stored = kind === 'crate' ? object.buffer : object.output;
    const count = stored.length;
    if (!count) return failure('Nothing ready for collection.');
    if (!storeItems(inventory, stored)) return failure('Your pack cannot hold the collected items.');
    stored.length = 0;
    return success({ object, count });
  }

  insert(x, y, material, count, inventory) {
    const object = this.at(x, y);
    if (!object) return failure('No machine here.');
    const build = BUILD[object.id];
    if (!supportsInput(build, material)) return failure(`${build.name} cannot use that material.`);
    const available = stock(inventory, material);
    if (!Number.isSafeInteger(count) || count < 1) return failure('Choose a positive item count.');
    const requested = count;
    const amount = Math.min(requested, available, freeInputSlots(object, build));
    if (!amount) return failure(available ? 'No input space available.' : 'No material in your pack.');
    for (let i = 0; i < amount; i++) object.buffer.push(material);
    addItem(inventory, material, -amount);
    return success({ object, count: amount });
  }

  replaceBit(x, y, id, inventory) {
    const object = this.at(x, y);
    if (BUILD[object?.id]?.kind !== 'miner') return failure('Aim at an automatic miner.');
    const spare = object.bitWear === 0 ? object.bit : null;
    if (spare === id) return failure('This drill bit is already fitted.');
    if (spare && stock(inventory, spare) === Number.MAX_SAFE_INTEGER) return failure('Your pack cannot hold the removed drill bit.');
    const result = installDrillBit(object, id, inventory);
    if (!result.ok) return result;
    if (spare) addItem(inventory, spare, 1);
    object.status = 'Installed';
    object.active = false;
    return success({ object, bit: result.bit });
  }

  onQuake(world, recoveryInventory) {
    const buriedMachines = [];
    const resurvey = [];
    for (const object of this.objects) {
      const build = BUILD[object.id];
      let buried = false;
      for (let dy = 0; dy < build.h && !buried; dy++) {
        for (let dx = 0; dx < build.w; dx++) {
          const material = MATERIALS[world.get(object.x + dx, object.y + dy)];
          if (material?.solid) buried = true;
        }
      }
      if (buried) {
        buriedMachines.push(object);
      } else if (build.kind === 'miner' && !world.isReinforced(object.x, object.y + build.h)) {
        resurvey.push(object);
      }
    }
    if (recoveryInventory !== undefined && !storeItems(recoveryInventory, machineItems(buriedMachines))) return 0;
    for (const object of buriedMachines) this.#discard(object);
    for (const object of resurvey) object.drillDepth = 0;
    return buriedMachines.length;
  }

  step(dt, world, canExcavate = unrestricted, { efficiency = 1, network, needsPower = standby } = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const seconds = Math.min(dt, 0.1);
    const fuelUse = Number.isFinite(efficiency) ? Math.min(1, Math.max(0.5, efficiency)) : 1;
    network?.beginTick();
    const generators = [];
    const batteries = [];
    for (const machine of this.objects) {
      const build = BUILD[machine.id];
      machine.active = false;
      machine.powered = !build.power;
      if (build.kind === 'battery') {
        const limit = Math.min(build.supply, machine.fuel / seconds);
        machine.status = machine.fuel > 0 ? 'Charge stored' : 'Needs charge';
        machine.powered = machine.fuel > 0;
        batteries.push({ machine, build, limit, left: limit });
        continue;
      }
      if (build.kind !== 'generator') continue;
      const available = machine.fuel + coalReserve(build, machine.buffer[0]);
      const limit = available > 0 ? Math.min(build.supply, available * build.supply / (seconds * fuelUse)) : 0;
      machine.status = limit >= 1 ? 'Ready' : 'Needs coal';
      if (limit > 0) generators.push({ machine, build, limit, left: limit });
    }
    const supplies = generators.concat(batteries);

    for (const machine of this.objects) {
      const build = BUILD[machine.id];
      if (build.kind === 'generator' || build.kind === 'battery') continue;
      if (build.kind === 'crate') {
        machine.status = machine.buffer.length >= build.capacity ? 'Storage full' : 'Ready';
        continue;
      }
      const belt = build.kind === 'belt';
      const source = build.kind === 'miner';
      const drill = source ? minerBitStatus(machine) : null;
      if (drill?.status) {
        machine.status = drill.status;
        continue;
      }
      const external = build.kind === 'charger' || build.kind === 'lift';
      if (external && !needsPower(machine)) {
        machine.status = 'Standby';
        continue;
      }
      const hasInput = source || external || machine.buffer.length > 0;
      const room = external || machine.output.length < (belt ? 1 : build.capacity);
      if (!hasInput || !room) {
        machine.status = room ? 'Waiting for input' : 'Output blocked';
        continue;
      }
      let deposit;
      if (source) {
        deposit = findDeposit(machine, build, world, canExcavate, drill.bit.hardness);
        if (!deposit || deposit.blocked) {
          machine.status = deposit?.blocked ?? 'Deposit exhausted';
          continue;
        }
      }
      if (build.power) {
        const minCable = build.minCable ?? 0;
        const requiresGenerator = CHARGERS[machine.id]?.compatibility === 'vehicle';
        const available = requiresGenerator ? generators : supplies;
        const supply = available.find(record => canSupply(record, machine, build.power, minCable, network));
        if (!supply) {
          machine.status = requiresGenerator ? `Needs generator and tier ${minCable}+ cable`
            : minCable ? `Needs power through rank ${minCable} cable or better` : 'Needs power';
          continue;
        }
        supply.left -= build.power;
        machine.powered = true;
      }
      machine.active = true;
      if (external) {
        machine.status = build.kind === 'charger' ? 'Charging' : 'Lift powered';
        continue;
      }
      machine.status = belt ? 'Transporting' : 'Working';
      machine.progress += seconds / build.rate;
      if (machine.progress < 1) continue;
      machine.progress -= 1;
      if (source) {
        if (world.set(deposit.x, deposit.y, AIR)) {
          machine.drillDepth = deposit.depth;
          machine.output.push(deposit.resource);
          advanceDrillBit(machine, deposit.hardness, 1);
          const bitStatus = minerBitStatus(machine).status;
          if (bitStatus) {
            machine.active = false;
            machine.progress = 0;
            machine.status = bitStatus;
          }
        }
      } else {
        const input = machine.buffer.shift();
        machine.output.push(belt ? input : outputKey(build, input));
      }
      if (belt && machine.output.length) machine.progress = 0;
    }

    const transfers = [];
    for (const source of this.objects) {
      if (!source.output.length) continue;
      const build = BUILD[source.id];
      const key = source.output[0];
      let lanes = [0];
      if (build.split) lanes = [source.lane, 1 - source.lane];
      if (build.sort) lanes = [rawMaterials.has(key) ? 0 : 1];
      for (const lane of lanes) {
        const target = this.at(...outlet(source, build, lane));
        const targetBuild = target && BUILD[target.id];
        if (!target || target === source || freeInputSlots(target, targetBuild) <= 0 || !supportsInput(targetBuild, key)) continue;
        transfers.push({ source, target, key, lane });
        break;
      }
    }
    for (const { source, target, key, lane } of transfers) {
      const targetBuild = BUILD[target.id];
      if (freeInputSlots(target, targetBuild) <= 0 || source.output[0] !== key) continue;
      source.output.shift();
      target.buffer.push(key);
      if (BUILD[source.id].split) source.lane = 1 - lane;
    }

    balanceBatteries(batteries, generators, seconds, network);
    for (const supply of generators) {
      const demand = supply.limit - supply.left;
      if (!demand) continue;
      const { machine, build } = supply;
      const spent = seconds * demand / build.supply * fuelUse;
      if (machine.fuel < spent && machine.buffer.length) machine.fuel += coalReserve(build, machine.buffer.shift());
      machine.active = true;
      machine.status = `${Math.round(demand * 10) / 10}/${build.supply} power`;
      machine.fuel = Math.max(0, machine.fuel - spent);
    }
  }

  snapshot() {
    return this.objects.map(storedFields);
  }
}
