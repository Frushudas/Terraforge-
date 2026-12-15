import { DRILL_BITS, LIGHTS, SCANNERS, VEHICLES, defaultDrillBit } from './equipment.js';
import { BUILD, resourceInfo, validateFactorySnapshot } from './industry.js';
import { BATTERIES, CABLES, CHARGERS, LIFTS, PowerNetwork } from './power.js';
import { TECHNOLOGIES, decodeReadingCode, upgradeLegacyUnlocks } from './research.js';
import { PICKS } from './town.js';
import {
  CHUNK_SIZE, LEGACY_WORLD_GENERATION_VERSION, MAT, MATERIALS, REINFORCEMENT_LIMIT, TILE, WORLD_DEPTH,
  WORLD_GENERATION_VERSION, WORLD_HALF_WIDTH, isCalendarDate, isForegroundEdit, validOreGenerationStart,
} from './world.js';

export const SAVE_VERSION = 5;
export const GAME_VERSION = '1.2.0';
export { WORLD_GENERATION_VERSION };
export const SAVE_FILENAME = 'terraforge-save.json';

const LEGACY_KEY = 'terraforge.frontier.v1';
const OBJECT_STORE = 'worlds';
const MIGRATIONS = { 1: 'migration', 2: 'migration-v2', 3: 'migration-v3', 4: 'migration-v4' };
const MIGRATION_RECORDS = Object.values(MIGRATIONS);
const BACKUPS = {
  rolling: ['rolling'],
  displaced: ['displaced'],
  migration: ['migration-v4', 'migration-v3', 'migration-v2', 'migration'],
  'migration-v1': ['migration'],
  'migration-v2': ['migration-v2'],
  'migration-v3': ['migration-v3'],
  'migration-v4': ['migration-v4'],
};
const RECORDS = ['active', 'rolling', 'displaced', ...MIGRATION_RECORDS];
const WORLD_INDEX = 'world-index';
const LEGACY_WORLD = 'legacy';
const WORLD_NAME_LIMIT = 60;
const INSTALLATION_PATH = new URL('../', import.meta.url).pathname;
const CONTROLS = ['auto', 'pc', 'mobile'];
const RAW_CARGO = new Set(MATERIALS.flatMap(material => material.resource ? [material.resource] : []));
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

export class SaveError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SaveError';
    this.code = code;
  }
}

function invalid(field) {
  throw new SaveError('invalid-save', `The save has invalid ${field}.`);
}

function record(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(field);
  return value;
}

function count(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) invalid(field);
  return value;
}

function range(value, minimum, maximum, field) {
  if (!Number.isFinite(value) || value < minimum || value > maximum) invalid(field);
  return value;
}

function date(value, field) {
  if (value !== null && !isCalendarDate(value)) invalid(field);
  return value;
}

function quakeHistory(source, generation, lastEarthquakeAt) {
  if (source === undefined) {
    return generation > 0 && lastEarthquakeAt !== null
      ? [{ type: 'earthquake', at: lastEarthquakeAt, generation }] : [];
  }
  if (!Array.isArray(source)) invalid('earthquake history');
  let previousAt = -1;
  let previousGeneration = 0;
  const events = Array.from(source, entry => {
    const event = record(entry, 'earthquake event');
    if (event.type !== 'earthquake' || !isCalendarDate(event.at) || event.at <= previousAt ||
      !Number.isSafeInteger(event.generation) || event.generation <= previousGeneration || event.generation > generation) {
      invalid('earthquake history');
    }
    previousAt = event.at;
    previousGeneration = event.generation;
    return { type: 'earthquake', at: event.at, generation: event.generation };
  });
  if (events.length) {
    if (previousAt !== lastEarthquakeAt || previousGeneration !== generation) invalid('latest earthquake');
  } else if (generation > 0 && lastEarthquakeAt !== null) {
    invalid('earthquake history');
  }
  return events;
}

function chunkEdits(value, field, accepts) {
  if (!Array.isArray(value)) invalid(field);
  const visited = new Set();
  return Array.from(value, chunk => {
    if (!Array.isArray(chunk) || chunk.length !== 2) invalid(field);
    const [key, entries] = chunk;
    if (typeof key !== 'string' || !/^-?\d+,-?\d+$/.test(key) || !Array.isArray(entries) || visited.has(key)) {
      invalid(field);
    }
    const [cx, cy] = key.split(',').map(Number);
    if (!Number.isSafeInteger(cx) || !Number.isSafeInteger(cy * CHUNK_SIZE) || key !== `${cx},${cy}`) invalid(field);
    visited.add(key);
    const used = new Set();
    return [key, Array.from(entries, change => {
      if (!Array.isArray(change) || change.length !== 2) invalid(field);
      const [index, id] = change;
      if (!Number.isInteger(index) || index < 0 || index >= CHUNK_SIZE ** 2 || used.has(index)) invalid(field);
      const x = cx * CHUNK_SIZE + index % CHUNK_SIZE;
      const y = cy * CHUNK_SIZE + Math.floor(index / CHUNK_SIZE);
      if (x < -WORLD_HALF_WIDTH || x >= WORLD_HALF_WIDTH || y >= WORLD_DEPTH) invalid(field);
      if (!accepts(id, y)) invalid(field);
      used.add(index);
      return [index, id];
    })];
  });
}

function inventoryCounts(value) {
  const entries = Object.entries(record(value, 'inventory'));
  for (const [key, units] of entries) {
    if (!/^[a-z][A-Za-z0-9_]*$/.test(key) || own(Object.prototype, key) || key === 'prototype') invalid('inventory item identifiers');
    count(units, 'inventory item counts');
  }
  return Object.fromEntries(entries);
}

function recoveryCounts(value = {}) {
  const entries = Object.entries(record(value, 'recovery locker'));
  for (const [key, units] of entries) {
    if (!own(BUILD, key) && !own(CABLES, key) && !own(DRILL_BITS, key) && !resourceInfo(key)) invalid('recovery item identifier');
    count(units, 'recovery item count');
  }
  return Object.fromEntries(entries);
}

const validWorldSeed = seed => Number.isSafeInteger(seed) || (typeof seed === 'string' && Boolean(seed.trim()));

function validateFields(input, legacy) {
  const gameVersion = input.gameVersion ?? (legacy ? GAME_VERSION : undefined);
  if (typeof gameVersion !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)*$/.test(gameVersion)) invalid('game version');
  const worldVersion = input.worldGenerationVersion ?? (legacy ? LEGACY_WORLD_GENERATION_VERSION : undefined);
  if (Number.isSafeInteger(worldVersion) && worldVersion > WORLD_GENERATION_VERSION) {
    throw new SaveError('future-world-version', 'This world requires a newer Terraforge world generator.');
  }
  if (worldVersion !== LEGACY_WORLD_GENERATION_VERSION && worldVersion !== WORLD_GENERATION_VERSION) {
    invalid('world generation version');
  }
  const world = record(input.world, 'world data');
  const player = record(input.player, 'player data');
  const stats = record(input.stats ?? (legacy ? {} : undefined), 'field statistics');
  const settings = record(input.settings ?? (legacy ? {} : undefined), 'settings');
  if (!validWorldSeed(world.seed)) invalid('world seed');
  const generation = count(world.generation ?? (legacy ? 0 : undefined), 'world generation');
  const oreGenerationStart = world.oreGenerationStart === undefined && worldVersion === WORLD_GENERATION_VERSION
    ? 0
    : world.oreGenerationStart;
  if (oreGenerationStart !== undefined && !validOreGenerationStart(oreGenerationStart, worldVersion, generation)) {
    invalid('ore generation transition');
  }
  const nextEarthquakeAt = date(world.nextEarthquakeAt ?? null, 'next earthquake date');
  const lastEarthquakeAt = date(world.lastEarthquakeAt ?? null, 'last earthquake date');
  if (nextEarthquakeAt === 0) invalid('next earthquake date');
  if (nextEarthquakeAt !== null && lastEarthquakeAt !== null && nextEarthquakeAt <= lastEarthquakeAt) invalid('earthquake schedule');
  const mapFacing = player.facing ?? (legacy ? 1 : undefined);
  if (mapFacing !== -1 && mapFacing !== 1) invalid('player direction');
  const controls = settings.controls ?? (legacy ? 'auto' : undefined);
  const sound = settings.sound ?? (legacy ? true : undefined);
  const offlineFactory = settings.offlineFactory;
  const factoryAwayAt = date(input.factoryAwayAt ?? null, 'factory departure');
  const background = world.background === undefined ? [] :
    chunkEdits(world.background, 'background wall edits', id => id === MAT.BACKGROUND_WALL);
  if (!CONTROLS.includes(controls)) invalid('control mode');
  if (typeof sound !== 'boolean') invalid('sound setting');
  if (offlineFactory !== undefined && typeof offlineFactory !== 'boolean') invalid('offline factory setting');
  if (factoryAwayAt !== null && offlineFactory !== true) invalid('factory departure without offline production');
  return {
    gameVersion,
    worldGenerationVersion: worldVersion,
    world: {
      seed: world.seed,
      generation,
      nextEarthquakeAt,
      lastEarthquakeAt,
      events: quakeHistory(world.events, generation, lastEarthquakeAt),
      edits: chunkEdits(world.edits ?? (legacy ? [] : undefined), 'terrain edits', isForegroundEdit),
      reinforced: chunkEdits(world.reinforced ?? [], 'terrain reinforcement',
        (tier, y) => Number.isInteger(tier) && tier >= 1 && tier <= 5 && y <= REINFORCEMENT_LIMIT),
      ...(background.length ? { background } : {}),
      ...(oreGenerationStart === undefined ? {} : { oreGenerationStart }),
    },
    player: {
      x: range(player.x, -WORLD_HALF_WIDTH * TILE, WORLD_HALF_WIDTH * TILE, 'player horizontal position'),
      y: range(player.y, -Infinity, WORLD_DEPTH * TILE, 'player vertical position'),
      facing: mapFacing,
    },
    inventory: inventoryCounts(input.inventory),
    stats: {
      mined: count(stats.mined ?? (legacy ? 0 : undefined), 'mined-block count'),
      copper: count(stats.copper ?? 0, 'copper count'),
      deepest: count(stats.deepest ?? 0, 'recorded depth'),
      ...(own(stats, 'ores') ? { ores: count(stats.ores, 'ore count') } : {}),
    },
    settings: { controls, sound, volume: range(settings.volume ?? (legacy ? 0.65 : undefined), 0, 1, 'sound volume'),
      ...(offlineFactory === undefined ? {} : { offlineFactory }) },
    ...(factoryAwayAt === null ? {} : { factoryAwayAt }),
    rescueWait: range(input.rescueWait ?? 0, 0, Number.MAX_SAFE_INTEGER, 'recovery cooldown'),
  };
}

function ownedIds(source, registry, field) {
  if (!Array.isArray(source)) invalid(field);
  const ids = [...new Set(source)];
  if (ids.length !== source.length || ids.some(id => typeof id !== 'string' || !own(registry, id))) invalid(field);
  return ids;
}

function validateEconomy(input) {
  const { credits, equippedPick } = input;
  const ownedPicks = ownedIds(input.ownedPicks, PICKS, 'owned picks');
  if (!ownedPicks.includes('tool') || !ownedPicks.includes(equippedPick)) invalid('owned picks');
  const core = validateFields(input, false);
  return {
    ...core,
    credits: count(credits, 'credits'),
    equippedPick,
    ownedPicks,
    stats: { ...core.stats, sold: count(input.stats.sold, 'sold-sample count') },
  };
}

function validateVehicles(source = [], mounted = null, withCells = true) {
  if (!Array.isArray(source)) invalid('mining vehicles');
  if (mounted !== null && (!Number.isSafeInteger(mounted) || mounted < 0 || mounted >= source.length)) {
    invalid('mounted vehicle');
  }
  const vehicles = Array.from(source, entry => {
    const { id, x, y, facing, cargo, cell = null } = record(entry, 'mining vehicle');
    if (typeof id !== 'string' || !own(VEHICLES, id)) invalid('vehicle model');
    if (facing !== -1 && facing !== 1) invalid('vehicle direction');
    const { width, height, cargo: capacity, hardness } = VEHICLES[id];
    const hasBit = own(entry, 'bit');
    if (hasBit !== own(entry, 'bitWear')) invalid('vehicle drill bit');
    const bit = hasBit ? entry.bit : defaultDrillBit(hardness);
    if (typeof bit !== 'string' || !own(DRILL_BITS, bit)) invalid('vehicle drill bit');
    const bitWear = hasBit ? range(entry.bitWear, 0, DRILL_BITS[bit].durability, 'vehicle drill bit wear') : 0;
    const cargoEntries = Object.entries(record(cargo, 'vehicle cargo'));
    let loaded = 0;
    for (const [material, amount] of cargoEntries) {
      if (!RAW_CARGO.has(material)) invalid('vehicle cargo material');
      loaded += count(amount, 'vehicle cargo count');
      if (loaded > capacity) invalid('vehicle cargo capacity');
    }
    return {
      id,
      x: range(x, -WORLD_HALF_WIDTH * TILE, WORLD_HALF_WIDTH * TILE - width, 'vehicle horizontal position'),
      y: range(y, -Number.MAX_SAFE_INTEGER, WORLD_DEPTH * TILE - height, 'vehicle vertical position'),
      facing,
      cargo: Object.fromEntries(cargoEntries),
      cell: withCells && cell !== null ? cellSerial(cell, 'vehicle cell') : null,
      bit, bitWear,
    };
  });
  return { vehicles, mounted };
}

function validateGear(source = { light: 'basic', lights: ['basic'], scanner: null, scanners: [], energy: 100 }) {
  const gear = record(source, 'exploration gear');
  const lights = ownedIds(gear.lights, LIGHTS, 'owned lights');
  const scanners = ownedIds(gear.scanners, SCANNERS, 'owned scanners');
  if (!lights.includes('basic') || !lights.includes(gear.light)) invalid('equipped light');
  if (gear.scanner !== null && !scanners.includes(gear.scanner)) invalid('equipped scanner');
  return {
    light: gear.light, lights, scanner: gear.scanner, scanners,
    energy: range(gear.energy, 0, 100, 'drill energy'),
  };
}

function validateResearch(source = { points: 0, unlocked: [], redeemed: [] }) {
  const research = record(source, 'research');
  const points = count(research.points, 'research points');
  const unlocked = ownedIds(research.unlocked, TECHNOLOGIES, 'unlocked technologies');
  if (!Array.isArray(research.redeemed)) invalid('redeemed reading codes');
  const nonces = new Set();
  const redeemed = Array.from(research.redeemed, code => {
    if (typeof code !== 'string') invalid('redeemed reading code');
    const reading = decodeReadingCode(code);
    if (!reading.ok || code !== reading.code || nonces.has(reading.nonce)) invalid('redeemed reading code');
    nonces.add(reading.nonce);
    return code;
  });
  return { points, unlocked, redeemed };
}

function validateIndustrial(input, withCells = true) {
  const core = validateEconomy(input);
  if (typeof input.kitGranted !== 'boolean') invalid('construction kit status');
  let factory;
  try {
    factory = validateFactorySnapshot(input.factory);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    invalid('factory machines');
  }
  return {
    ...core,
    factory,
    kitGranted: input.kitGranted,
    ...validateVehicles(input.vehicles, input.mounted, withCells),
    gear: validateGear(input.gear),
    recovery: recoveryCounts(input.recovery),
    research: validateResearch(input.research),
    stats: {
      ...core.stats,
      placed: count(input.stats.placed, 'construction count'),
      machines: count(input.stats.machines, 'placed-machine count'),
    },
  };
}

function cellSerial(id, field) {
  if (!Number.isSafeInteger(id) || id < 1) invalid(field);
  return id;
}

function tilePoint(value, field) {
  const { x, y } = record(value, field);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < -WORLD_HALF_WIDTH ||
    x >= WORLD_HALF_WIDTH || y >= WORLD_DEPTH) invalid(field);
  return { x, y };
}

const tileKey = ({ x, y }) => `${x},${y}`;

function validateLinks(source, anchors) {
  let links;
  try {
    links = new PowerNetwork(source).snapshot();
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    invalid('power links');
  }
  if (links.some(({ from, to }) => !anchors.has(tileKey(from)) || !anchors.has(tileKey(to)))) {
    invalid('power link anchors');
  }
  return links;
}

function validateShafts(source, factory) {
  if (!Array.isArray(source)) invalid('lift shafts');
  const stationDepths = new Map();
  for (const { id, x, y } of factory) {
    if (!own(LIFTS, id)) continue;
    const key = `${id},${x}`;
    if (!stationDepths.has(key)) stationDepths.set(key, []);
    stationDepths.get(key).push(y);
  }
  const seen = new Set();
  return Array.from(source, entry => {
    const { id, x, topY, bottomY, floor } = record(entry, 'lift shaft');
    const model = typeof id === 'string' && own(LIFTS, id) ? LIFTS[id] : null;
    if (!model) invalid('lift shaft model');
    tilePoint({ x, y: topY }, 'lift shaft top');
    tilePoint({ x, y: bottomY }, 'lift shaft bottom');
    const key = `${id},${x}`;
    if (seen.has(key) || topY > bottomY || x + model.w > WORLD_HALF_WIDTH || bottomY + model.h > WORLD_DEPTH ||
      !stationDepths.get(key)?.some(y => y >= topY && y <= bottomY)) {
      invalid('lift shaft rails');
    }
    seen.add(key);
    return { id, x, topY, bottomY, floor: range(floor, (topY + model.h) * TILE, (bottomY + model.h) * TILE, 'lift platform position') };
  });
}

function validateTransit(source, anchors, shafts, vehicles, mounted) {
  if (source === null || source === undefined) return null;
  const { x, fromY, toY } = record(source, 'shaft trip');
  const from = tilePoint({ x, y: fromY }, 'shaft trip source');
  const to = tilePoint({ x, y: toY }, 'shaft trip destination');
  const lift = anchors.get(tileKey(from));
  if (fromY === toY || !own(LIFTS, lift) || lift !== anchors.get(tileKey(to))) invalid('shaft trip anchors');
  if (shafts && !shafts.some(({ id, x: shaftX, topY, bottomY }) =>
    id === lift && shaftX === x && topY <= Math.min(fromY, toY) && bottomY >= Math.max(fromY, toY))) {
    invalid('shaft trip rails');
  }
  const trip = { x, fromY, toY };
  for (const field of ['call', 'passenger', 'paused', 'align']) {
    if (!own(source, field)) continue;
    if (typeof source[field] !== 'boolean') invalid('shaft trip controls');
    trip[field] = source[field];
  }
  if (own(source, 'riders')) {
    if (!Array.isArray(source.riders)) invalid('shaft trip riders');
    const riders = new Set(source.riders);
    if (riders.size !== source.riders.length || [...riders].some(index =>
      !Number.isSafeInteger(index) || index < 0 || index >= vehicles.length)) invalid('shaft trip riders');
    trip.riders = [...riders];
  }
  const riders = trip.riders ?? (mounted === null ? [] : [mounted]);
  if (riders.some(index => VEHICLES[vehicles[index].id].width > LIFTS[lift].capacity)) invalid('shaft trip vehicle capacity');
  return trip;
}

function validateInfrastructure(source = {
  initialized: false, links: [], cells: [], handCell: null, charging: [], transit: null,
}, factory, vehicles, mounted) {
  const { initialized, links: sourceLinks, cells: sourceCells, handCell, charging: sourceCharging = [],
    shafts: sourceShafts, transit } =
    record(source, 'infrastructure');
  if (typeof initialized !== 'boolean') invalid('infrastructure initialization');
  if (!Array.isArray(sourceLinks)) invalid('power links');
  if (!Array.isArray(sourceCells)) invalid('battery cells');
  if (!Array.isArray(sourceCharging)) invalid('charging jobs');
  const anchors = new Map(factory.map(machine => [tileKey(machine), machine.id]));
  const links = validateLinks(sourceLinks, anchors);
  const shafts = sourceShafts === undefined ? undefined : validateShafts(sourceShafts, factory);
  const batteryModels = new Map();
  const cells = Array.from(sourceCells, value => {
    const { id, type, charge } = record(value, 'battery cell');
    cellSerial(id, 'battery serial');
    if (batteryModels.has(id) || typeof type !== 'string' || !own(BATTERIES, type)) invalid('battery cell');
    const model = BATTERIES[type];
    batteryModels.set(id, model);
    return { id, type, charge: range(charge, 0, model.capacity, 'battery charge') };
  });
  const assigned = new Set();
  const assign = (id, kind, tier, field) => {
    const model = batteryModels.get(id);
    if (!model || model.kind !== kind || !(model.tier >= tier) || assigned.has(id)) invalid(field);
    assigned.add(id);
  };
  if (handCell !== null) assign(handCell, 'small', 1, 'handheld battery assignment');
  for (const vehicle of vehicles) {
    if (vehicle.cell !== null) assign(vehicle.cell, 'vehicle', VEHICLES[vehicle.id].batteryTier, 'vehicle battery assignment');
  }
  const queued = new Set();
  const charging = Array.from(sourceCharging, value => {
    const { x, y } = tilePoint(value, 'charger position');
    const key = tileKey({ x, y });
    const model = CHARGERS[anchors.get(key)];
    if (!model || queued.has(key)) invalid('charger assignment');
    const { cell } = value;
    assign(cell, model.compatibility, 1, 'charging battery assignment');
    queued.add(key);
    return { x, y, cell };
  });
  return { initialized, links, cells, handCell, charging, ...(shafts === undefined ? {} : { shafts }),
    transit: validateTransit(transit, anchors, shafts, vehicles, mounted) };
}

function validateCurrent(input) {
  const core = validateIndustrial(input);
  return {
    version: SAVE_VERSION,
    ...core,
    infrastructure: validateInfrastructure(input.infrastructure, core.factory, core.vehicles, core.mounted),
  };
}

function validatePrevious(input, version) {
  if (version === 4) return validateIndustrial(input, false);
  if (version === 3) return validateEconomy(input);
  const core = validateFields(input, version === 1);
  return {
    ...core, credits: 0, equippedPick: 'tool', ownedPicks: ['tool'],
    stats: { ...core.stats, sold: 0 },
  };
}

function migrate(core, version) {
  const additions = version === 4 ? {
    research: { ...core.research, unlocked: upgradeLegacyUnlocks(core.research.unlocked) },
  } : {
    factory: [],
    kitGranted: false,
    stats: { ...core.stats, placed: 0, machines: 0 },
  };
  return validateCurrent({ ...core, ...additions, gameVersion: GAME_VERSION });
}

function saveVersion(value) {
  const save = record(value, 'data');
  if (!Number.isSafeInteger(save.version) || save.version < 1) invalid('save format version');
  if (save.version > SAVE_VERSION) {
    throw new SaveError('future-version', 'This save requires a newer version of Terraforge.');
  }
  return save.version;
}

export function validateSave(value) {
  const version = saveVersion(value);
  if (version === SAVE_VERSION) return validateCurrent(value);
  return migrate(validatePrevious(value, version), version);
}

function migrationBackup(raw, records) {
  const key = MIGRATIONS[raw.version];
  return key && records[key] === undefined ? { [key]: raw } : {};
}

function backupKeys(kind) {
  if (!own(BACKUPS, kind)) invalid('backup type');
  return BACKUPS[kind];
}

function findBackup(keys, records) {
  return keys.map(key => records[key]).find(value => value !== undefined);
}

function progressFingerprint(snapshot) {
  // Loading a world clears empty inventory stacks. A release-only write should also keep the previous recovery point.
  const inventory = Object.fromEntries(Object.entries(snapshot.inventory).filter(([, amount]) => amount > 0));
  return JSON.stringify({ ...snapshot, gameVersion: null, factoryAwayAt: null, inventory });
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new SaveError('invalid-json', 'The save file could not be read as JSON.');
  }
}

async function readSave(source) {
  if (typeof source?.text === 'function') {
    try { source = await source.text(); } catch { throw new SaveError('unreadable-file', 'The browser could not open this save file.'); }
  }
  return typeof source === 'string' ? parse(source.replace(/^\uFEFF/, '')) : source;
}

function worldName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > WORLD_NAME_LIMIT) {
    throw new SaveError('world-name', `Enter a world name from 1 to ${WORLD_NAME_LIMIT} characters.`);
  }
  return name;
}

function worldIndex(value = []) {
  if (!Array.isArray(value)) invalid('world list');
  const worlds = new Map();
  for (const entry of value) {
    const { id, name, createdAt, updatedAt, seed } = record(entry, 'world entry');
    if (typeof id !== 'string' || (id !== LEGACY_WORLD && !/^world-[a-z0-9-]+$/.test(id)) || worlds.has(id) ||
      typeof name !== 'string' || !name.trim() || name.length > WORLD_NAME_LIMIT ||
      !isCalendarDate(createdAt) || !isCalendarDate(updatedAt) || updatedAt < createdAt ||
      (seed !== undefined && !validWorldSeed(seed))) invalid('world entry');
    worlds.set(id, { id, name, createdAt, updatedAt, ...(seed === undefined ? {} : { seed }) });
  }
  return worlds;
}

function mergeWorldIndex(fallback, native) {
  return new Map([...worldIndex(fallback), ...worldIndex(native)]);
}

function worldEntry(worlds, id) {
  const entry = worlds.get(id);
  if (!entry) throw new SaveError('world-not-found', 'This saved world could not be found.');
  return entry;
}

function slotKey(id, key) {
  return id === LEGACY_WORLD ? key : `world:${id}:${key}`;
}

function updateWorldEntry(entry, snapshot) {
  const seed = snapshot?.world?.seed;
  return { ...entry, updatedAt: Math.max(entry.updatedAt, Date.now()), ...(validWorldSeed(seed) ? { seed } : {}) };
}

function storageError(error) {
  if (error instanceof SaveError) return error;
  if (error?.name === 'QuotaExceededError') return new SaveError('storage-full', 'There is not enough browser storage to save this world.');
  return new SaveError('storage-unavailable', 'Browser storage did not complete the save operation.');
}

function browserStorage(key) {
  try {
    return globalThis[key];
  } catch {
    return null;
  }
}

function openDatabase(indexedDB, name) {
  if (!indexedDB) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    let request;
    let blocked = false;
    try {
      request = indexedDB.open(name, 1);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => request.result.createObjectStore(OBJECT_STORE);
    request.onerror = () => {
      if (request.error?.name === 'VersionError') reject(storageError(request.error));
      else resolve(null);
    };
    request.onblocked = () => {
      blocked = true;
      reject(new SaveError('storage-blocked', 'Another open Terraforge tab is blocking save storage.'));
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (blocked) database.close();
      else resolve(database);
    };
  });
}

function runDatabase(database, select, decide) {
  return new Promise((resolve, reject) => {
    let transaction;
    let outcome;
    let decisionError;
    try {
      transaction = database.transaction(OBJECT_STORE, 'readwrite');
      const store = transaction.objectStore(OBJECT_STORE);
      const records = {};
      let remaining = select.length;
      for (const key of select) {
        const request = store.get(key);
        request.onsuccess = () => {
          records[key] = request.result;
          if (--remaining) return;
          try {
            outcome = decide(records);
            for (const [target, value] of Object.entries(outcome.write ?? {})) store.put(value, target);
          } catch (error) {
            decisionError = error;
            transaction.abort();
          }
        };
      }
      transaction.oncomplete = () => resolve(outcome);
      transaction.onabort = () => reject(storageError(decisionError ?? transaction.error));
    } catch (error) {
      transaction?.abort();
      reject(storageError(error));
    }
  });
}

export class SaveStore {
  #selectedWorldId = null;

  constructor({ indexedDB = browserStorage('indexedDB'), storage = browserStorage('localStorage'), scope = INSTALLATION_PATH } = {}) {
    this.storage = storage;
    this.localKey = `terraforge:${scope}:saves`;
    this.database = indexedDB;
    this.databaseName = `terraforge:${scope}`;
    this.opened = null;
    this.pending = Promise.resolve();
  }

  serial(work) {
    const task = this.pending.then(work);
    this.pending = task.catch(() => {});
    return task;
  }

  get selectedWorldId() { return this.#selectedWorldId; }

  listWorlds() {
    return this.serial(() => this.runWorlds(worlds => ({
      value: [...worlds.values()].sort((first, second) => second.updatedAt - first.updatedAt || first.name.localeCompare(second.name)),
    })));
  }

  selectWorld(id) {
    return this.serial(async () => {
      await this.runWorlds(worlds => ({ value: worldEntry(worlds, id) }));
      this.#selectedWorldId = id;
      return this.loadSlot(id);
    });
  }

  async createWorld(name, snapshot) {
    const title = worldName(name);
    const value = validateSave(snapshot);
    return this.serial(async () => {
      const entry = await this.runWorlds(worlds => {
        const now = Date.now();
        let id;
        do {
          id = `world-${globalThis.crypto?.randomUUID?.() ?? `${now.toString(36)}-${Math.random().toString(36).slice(2)}`}`;
        } while (worlds.has(id));
        const entry = { id, name: title, createdAt: now, updatedAt: now, seed: value.world.seed };
        worlds.set(id, entry);
        const records = { ...migrationBackup(snapshot, {}), active: value };
        return { value: entry, write: Object.fromEntries(Object.entries(records).map(([key, data]) => [slotKey(id, key), data])) };
      });
      this.#selectedWorldId = entry.id;
      return entry;
    });
  }

  async importWorld(name, source) {
    return this.createWorld(name, await readSave(source));
  }

  async renameWorld(id, name) {
    const title = worldName(name);
    return this.serial(() => this.runWorlds(worlds => {
      const previous = worldEntry(worlds, id);
      const entry = { ...previous, name: title, updatedAt: Math.max(previous.updatedAt, Date.now()) };
      worlds.set(id, entry);
      return { value: entry };
    }));
  }

  localRecords({ optional = false, recover = false } = {}) {
    let text;
    try {
      if (!this.storage && !optional) throw new SaveError('storage-unavailable', 'This browser has save storage disabled.');
      text = this.storage?.getItem(this.localKey);
    } catch (error) {
      if (optional) return {};
      throw storageError(error);
    }
    if (!text) return {};
    try {
      const envelope = record(parse(text), 'local save records');
      if (envelope.format !== 1) invalid('local save record version');
      return record(envelope.saves, 'local save records');
    } catch (error) {
      if (recover) return { displaced: text };
      throw error;
    }
  }

  legacySave({ optional = false, recover = false } = {}) {
    let text;
    try {
      text = this.storage?.getItem(LEGACY_KEY);
    } catch (error) {
      if (optional) return undefined;
      throw storageError(error);
    }
    if (!text) return undefined;
    try {
      return parse(text);
    } catch (error) {
      if (recover) return text;
      throw error;
    }
  }

  runWorlds(decide) {
    return this.runStorage([WORLD_INDEX, ...RECORDS], (native, indexed) => {
      const local = indexed ? this.localRecords({ optional: true, recover: true }) : {};
      const worlds = mergeWorldIndex(local[WORLD_INDEX], native[WORLD_INDEX]);
      const active = native.active ?? local.active ?? this.legacySave({ optional: true, recover: true });
      const legacyExists = active !== undefined || RECORDS.some(key => native[key] !== undefined || local[key] !== undefined);
      if (legacyExists && !worlds.has(LEGACY_WORLD)) {
        const now = Date.now();
        worlds.set(LEGACY_WORLD, updateWorldEntry({ id: LEGACY_WORLD, name: 'Legacy World', createdAt: now, updatedAt: now }, active));
      } else if (worlds.has(LEGACY_WORLD) && worlds.get(LEGACY_WORLD).seed === undefined && validWorldSeed(active?.world?.seed)) {
        worlds.set(LEGACY_WORLD, { ...worlds.get(LEGACY_WORLD), seed: active.world.seed });
      }
      const outcome = decide(worlds);
      const index = [...worlds.values()];
      if (JSON.stringify(native[WORLD_INDEX] ?? []) !== JSON.stringify(index)) {
        outcome.write = { ...outcome.write, [WORLD_INDEX]: index };
      }
      return outcome;
    }, { recover: true });
  }

  runNamed(slot, select, decide, recover) {
    return this.runStorage([WORLD_INDEX, ...select.map(key => slotKey(slot, key))], (native, indexed) => {
      const active = slotKey(slot, 'active');
      const fallback = indexed && native[active] === undefined ? this.localRecords({ optional: true, recover }) : {};
      const worlds = mergeWorldIndex(fallback[WORLD_INDEX], native[WORLD_INDEX]);
      const entry = worldEntry(worlds, slot);
      const records = {};
      const transferred = {};
      for (const key of RECORDS) {
        const scoped = slotKey(slot, key);
        if (fallback[scoped] !== undefined) transferred[scoped] = fallback[scoped];
        if (native[scoped] !== undefined) records[key] = native[scoped];
        else if (fallback[scoped] !== undefined) records[key] = fallback[scoped];
      }
      const outcome = decide(records, transferred[active] !== undefined);
      if (outcome.write) {
        worlds.set(slot, updateWorldEntry(entry, outcome.write.active));
        outcome.write = { ...transferred, ...Object.fromEntries(Object.entries(outcome.write).map(([key, data]) => [slotKey(slot, key), data])),
          [WORLD_INDEX]: [...worlds.values()] };
      }
      return outcome;
    }, { recover });
  }

  run(select, decide, { recover = false, slot = null } = {}) {
    if (slot && slot !== LEGACY_WORLD) return this.runNamed(slot, select, decide, recover);
    return this.runStorage(slot ? [WORLD_INDEX, ...select] : select, (native, indexed) => {
      const local = indexed && native.active === undefined ? this.localRecords({ optional: true, recover }) : {};
      const transferred = Object.fromEntries(RECORDS.filter(key => local[key] !== undefined).map(key => [key, local[key]]));
      const records = { ...transferred };
      for (const key of RECORDS) if (native[key] !== undefined) records[key] = native[key];
      if (records.active === undefined) records.active = this.legacySave({ optional: indexed, recover });
      const outcome = decide(records, transferred.active !== undefined);
      if (outcome.write && indexed) outcome.write = { ...transferred, ...outcome.write };
      if (outcome.write && slot) {
        const worlds = mergeWorldIndex(local[WORLD_INDEX], native[WORLD_INDEX]);
        const entry = worldEntry(worlds, slot);
        worlds.set(slot, updateWorldEntry(entry, outcome.write.active));
        outcome.write[WORLD_INDEX] = [...worlds.values()];
      }
      return outcome;
    }, { recover });
  }

  async runStorage(select, decide, { recover = false } = {}) {
    this.opened ??= openDatabase(this.database, this.databaseName);
    const database = await this.opened;
    const update = native => decide(native, Boolean(database));
    let outcome;
    if (database) {
      outcome = await runDatabase(database, select, update);
    } else {
      const locks = browserStorage('window')?.navigator?.locks;
      const commit = () => this.runLocal(update, recover);
      outcome = locks ? await locks.request(this.localKey, async () => commit()) : commit();
    }
    if (outcome.error) throw outcome.error;
    return outcome.value;
  }

  runLocal(update, recover) {
    const local = this.localRecords({ recover });
    const result = update(local);
    if (result.write) {
      try {
        this.storage.setItem(this.localKey, JSON.stringify({ format: 1, saves: { ...local, ...result.write } }));
      } catch (error) {
        throw storageError(error);
      }
    }
    return result;
  }

  load() {
    const slot = this.#selectedWorldId;
    return this.serial(() => this.loadSlot(slot));
  }

  loadSlot(slot) {
    return this.run(['active', ...MIGRATION_RECORDS], (records, transferred) => {
      if (records.active === undefined) return { value: null };
      const version = saveVersion(records.active);
      if (version === SAVE_VERSION) {
        const value = validateCurrent(records.active);
        return { value, write: transferred ? { active: value } : undefined };
      }
      const checked = validatePrevious(records.active, version);
      const write = migrationBackup(records.active, records);
      try {
        const value = migrate(checked, version);
        return { value, write: { ...write, active: value } };
      } catch (error) {
        return { error, write };
      }
    }, { slot });
  }

  async save(snapshot) {
    const slot = this.#selectedWorldId;
    const value = validateSave(snapshot);
    return this.serial(() => this.run(['active', ...MIGRATION_RECORDS], records => {
      const write = { active: value };
      if (records.active !== undefined) {
        const previous = validateSave(records.active);
        if (progressFingerprint(previous) !== progressFingerprint(value)) write.rolling = previous;
        Object.assign(write, migrationBackup(records.active, records));
      }
      return { value, write };
    }, { slot }));
  }

  import(source, { current } = {}) {
    const slot = this.#selectedWorldId;
    return this.serial(async () => {
      const raw = await readSave(source);
      const value = validateSave(raw);
      const live = current === undefined ? undefined : validateSave(current);
      return this.run(['active', ...MIGRATION_RECORDS], records => {
        const write = { active: value, ...migrationBackup(raw, records) };
        const displaced = live ?? records.active;
        if (displaced !== undefined) write.displaced = displaced;
        return { value, write };
      }, { slot, recover: true });
    });
  }

  backup(kind = 'rolling') {
    const slot = this.#selectedWorldId;
    return this.serial(() => {
      const keys = backupKeys(kind);
      return this.run(['active', ...keys], records => {
        const raw = findBackup(keys, records);
        return { value: raw === undefined ? null : validateSave(raw) };
      }, { slot });
    });
  }

  restoreBackup(kind = 'rolling', { current } = {}) {
    const slot = this.#selectedWorldId;
    return this.serial(() => {
      const keys = backupKeys(kind);
      const live = current === undefined ? undefined : validateSave(current);
      return this.run([...new Set(['active', ...keys, ...MIGRATION_RECORDS])], records => {
        const raw = findBackup(keys, records);
        if (raw === undefined) return { value: null };
        const value = validateSave(raw);
        const write = { active: value, ...migrationBackup(raw, records) };
        const displaced = live ?? records.active;
        if (displaced !== undefined) write.displaced = displaced;
        return { value, write };
      }, { slot });
    });
  }

  async export(snapshot) {
    const value = snapshot === undefined ? await this.load() : validateSave(snapshot);
    if (!value) throw new SaveError('no-save', 'There is no world to export.');
    return { filename: SAVE_FILENAME, text: JSON.stringify(value) };
  }
}
