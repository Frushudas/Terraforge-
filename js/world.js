export const TILE = 24;
export const CHUNK_SIZE = 32;
export const WORLD_DEPTH = 1200;
export const WORLD_HALF_WIDTH = 4096;
export const REINFORCEMENT_LIMIT = WORLD_DEPTH / 4;
export const LEGACY_WORLD_GENERATION_VERSION = 1;
export const WORLD_GENERATION_VERSION = 2;

const DAY = 86_400_000;
const MAX_CALENDAR_DATE = 8_640_000_000_000_000;
const CACHED_CHUNKS = 96;
const TILE_COUNT = CHUNK_SIZE * CHUNK_SIZE;
const DEPOSIT_CELL = 8;

export const MAT = Object.freeze({
  AIR: 0,
  DIRT: 1,
  SAND: 2,
  CLAY: 3,
  SOFT_STONE: 4,
  LIMESTONE: 5,
  COAL: 6,
  COPPER: 7,
  IRON: 8,
  SILVER: 9,
  GOLD: 10,
  GRANITE: 11,
  QUARTZ: 12,
  TITANIUM: 13,
  PLATINUM: 14,
  CRYSTAL: 15,
  EXOTIC: 16,
  BRICK: 17,
  PLATFORM: 18,
  LADDER: 19,
  LIGHT: 20,
  BEDROCK: 21,
  BASALT: 22,
  GNEISS: 23,
  SLATE: 24,
  MANTLE_ROCK: 25,
  STONE_BLOCK: 26,
  CONCRETE_BLOCK: 27,
  STEEL_BLOCK: 28,
  GLASS_BLOCK: 29,
  WOOD_PLATFORM: 30,
  STONE_PLATFORM: 31,
  STEEL_CATWALK: 32,
  REINFORCED_WALL: 33,
  INDUSTRIAL_FLOOR: 34,
  SUPPORT_BEAM: 35,
  RAMP_RIGHT: 36,
  RAMP_LEFT: 37,
  DOOR_CLOSED: 38,
  DOOR_OPEN: 39,
  BACKGROUND_WALL: 40,
  TIN: 41,
  SULFUR: 42,
  ZINC: 43,
  NICKEL: 44,
  LEAD: 45,
  COBALT: 46,
  MANGANESE: 47,
  BAUXITE: 48,
  TUNGSTEN: 49,
  LITHIUM: 50,
  CHROMIUM: 51,
  URANIUM: 52,
  IRIDIUM: 53,
  DIAMOND: 54,
  RUBY: 55,
  SAPPHIRE: 56,
  EMERALD: 57,
  OSMIUM: 58,
  PALLADIUM: 59,
  NEODYMIUM: 60,
  VOIDSTONE: 61,
  AETHERIUM: 62,
  CRYONITE: 63,
  INFERNIUM: 64,
  GRAVITIUM: 65,
  CHRONIUM: 66,
  FRUSHUDIUM: 67,
  ABYSSAL_ROCK: 68,
});

export const AIR = MAT.AIR;

const PLATFORM_TILES = new Set([MAT.PLATFORM, MAT.WOOD_PLATFORM, MAT.STONE_PLATFORM, MAT.STEEL_CATWALK]);

export function isPlatform(tile) {
  return PLATFORM_TILES.has(tile);
}

function material(id, key, name, color, accent, hardness, time, value, description, solid = true) {
  return Object.freeze({
    id, key, name, color, accent, hardness, time, value, description, solid,
    resource: value > 0 ? key : null,
  });
}

export const MATERIALS = Object.freeze([
  material(MAT.AIR, 'air', 'Air', null, null, 0, 0, 0, 'Open space', false),
  material(MAT.DIRT, 'dirt', 'Dirt', '#604238', '#987052', 1, 0.32, 1, 'Loose surface soil'),
  material(MAT.SAND, 'sand', 'Sand', '#9c7549', '#dab47a', 1, 0.27, 1, 'Loose grains from shallow deposits'),
  material(MAT.CLAY, 'clay', 'Clay', '#714b4f', '#b77670', 1, 0.52, 2, 'Dense soil used in construction'),
  material(MAT.SOFT_STONE, 'soft_stone', 'Soft stone', '#4b4c52', '#767b80', 1, 0.68, 2, 'Common rock beneath the soil'),
  material(MAT.LIMESTONE, 'limestone', 'Limestone', '#686258', '#9d967e', 2, 1.05, 4, 'Layered sedimentary stone'),
  material(MAT.COAL, 'coal', 'Coal', '#45464c', '#22262d', 1, 0.74, 7, 'Dark seams and generator fuel'),
  material(MAT.COPPER, 'copper', 'Copper ore', '#4f4d53', '#f09360', 1, 0.88, 14, 'Orange ore found in shallow veins'),
  material(MAT.IRON, 'iron', 'Iron ore', '#57525c', '#c4a195', 2, 1.16, 23, 'Rust-colored ore for industry'),
  material(MAT.SILVER, 'silver', 'Silver ore', '#555768', '#d2e0e9', 3, 1.42, 42, 'Bright metal in narrow veins'),
  material(MAT.GOLD, 'gold', 'Gold ore', '#56515d', '#f2c56b', 4, 1.65, 75, 'Soft gold embedded in deep rock'),
  material(MAT.GRANITE, 'granite', 'Granite', '#545061', '#81758d', 3, 1.48, 6, 'Hard, coarse underground rock'),
  material(MAT.QUARTZ, 'quartz', 'Quartz', '#56536b', '#c8b7ef', 3, 1.35, 29, 'Pale crystalline veins'),
  material(MAT.TITANIUM, 'titanium', 'Titanium ore', '#3d435e', '#81bfdd', 5, 1.9, 110, 'Blue-gray ore from deep formations'),
  material(MAT.PLATINUM, 'platinum', 'Platinum ore', '#4a4767', '#d3bfe0', 6, 2.1, 165, 'Pale metal in deep inclusions'),
  material(MAT.CRYSTAL, 'crystal', 'Rare crystal', '#423b60', '#b88bec', 7, 2.4, 245, 'Violet crystals grown in deep veins'),
  material(MAT.EXOTIC, 'exotic', 'Exotic mineral', '#3c3858', '#79e9cc', 8, 2.65, 380, 'Iridescent inclusions near the world floor'),
  material(MAT.BRICK, 'brick', 'Structural block', '#5b5853', '#a69a86', 2, 0.72, 0, 'Solid construction block'),
  material(MAT.PLATFORM, 'platform', 'Platform', '#786048', '#baa37f', 1, 0.36, 0, 'Walkable construction platform', false),
  material(MAT.LADDER, 'ladder', 'Ladder', '#896b48', '#bd9866', 1, 0.32, 0, 'Climbable infrastructure', false),
  material(MAT.LIGHT, 'light', 'Work light', '#787066', '#ffe4a0', 1, 0.32, 0, 'Permanent underground lighting', false),
  material(MAT.BEDROCK, 'bedrock', 'Bedrock', '#282838', '#4e4b5c', Infinity, Infinity, 0, 'The world boundary'),
  material(MAT.BASALT, 'basalt', 'Basalt', '#454457', '#716a88', 4, 1.65, 7, 'Dense dark volcanic rock'),
  material(MAT.GNEISS, 'gneiss', 'Gneiss', '#494357', '#86788d', 5, 1.86, 9, 'Metamorphic rock with pale banding'),
  material(MAT.SLATE, 'slate', 'Pressure slate', '#3b4156', '#687e92', 6, 2.03, 12, 'Compressed rock from the deep pressure zone'),
  material(MAT.MANTLE_ROCK, 'mantle_rock', 'Mantle rock', '#403348', '#815f78', 7, 2.28, 16, 'Dense rock near the world floor'),
  material(MAT.STONE_BLOCK, 'stone_block', 'Stone block', '#62656c', '#9d9a8b', 2, 0.72, 0, 'A solid masonry block'),
  material(MAT.CONCRETE_BLOCK, 'concrete_block', 'Concrete block', '#787775', '#b1aea2', 3, 0.88, 0, 'A cast structural block'),
  material(MAT.STEEL_BLOCK, 'steel_block', 'Steel block', '#516675', '#a2b3bf', 4, 1.17, 0, 'A solid steel panel'),
  material(MAT.GLASS_BLOCK, 'glass_block', 'Glass block', '#527b87', '#b1d6db', 2, 0.48, 0, 'A transparent block that stops movement'),
  material(MAT.WOOD_PLATFORM, 'wood_platform', 'Wood platform', '#885e40', '#c19c6e', 1, 0.36, 0, 'A one-way timber platform', false),
  material(MAT.STONE_PLATFORM, 'stone_platform', 'Stone platform', '#5f646c', '#a0a4a8', 2, 0.51, 0, 'A one-way stone platform', false),
  material(MAT.STEEL_CATWALK, 'steel_catwalk', 'Steel catwalk', '#647781', '#a5b8bf', 3, 0.63, 0, 'A one-way steel walkway', false),
  material(MAT.REINFORCED_WALL, 'reinforced_wall', 'Reinforced wall', '#5c676c', '#b2ad91', 4, 1.2, 0, 'A solid reinforced construction wall'),
  material(MAT.INDUSTRIAL_FLOOR, 'industrial_floor', 'Industrial floor', '#535c62', '#c3a16a', 3, 0.9, 0, 'A solid factory floor'),
  material(MAT.SUPPORT_BEAM, 'support_beam', 'Support beam', '#62717a', '#b1a68d', 3, 0.66, 0, 'A passable support frame', false),
  material(MAT.RAMP_RIGHT, 'ramp_right', 'Right ramp', '#5b696e', '#a8b7b3', 3, 0.78, 0, 'A ramp that rises toward the right', false),
  material(MAT.RAMP_LEFT, 'ramp_left', 'Left ramp', '#5b696e', '#a8b7b3', 3, 0.78, 0, 'A ramp that rises toward the left', false),
  material(MAT.DOOR_CLOSED, 'door_closed', 'Closed door', '#596b70', '#a8ad97', 3, 0.74, 0, 'A closed industrial door'),
  material(MAT.DOOR_OPEN, 'door_open', 'Open door', '#596b70', '#a8ad97', 3, 0.74, 0, 'A passable industrial doorway', false),
  material(MAT.BACKGROUND_WALL, 'background_wall', 'Background wall', '#394451', '#64717b', 1, 0.32, 0, 'A wall behind the walkable foreground', false),
  material(MAT.TIN, 'tin', 'Tin ore', '#555052', '#b9bbc4', 1, 0.72, 10, 'Pale flecks in shallow rock'),
  material(MAT.SULFUR, 'sulfur', 'Sulfur', '#615943', '#e7cc58', 1, 0.66, 9, 'Yellow grains in shallow ground'),
  material(MAT.ZINC, 'zinc', 'Zinc ore', '#4b5358', '#95b9a2', 2, 0.94, 19, 'Green-gray metallic specks'),
  material(MAT.NICKEL, 'nickel', 'Nickel ore', '#4b515a', '#a2c2aa', 3, 1.22, 38, 'Pale green metallic inclusions'),
  material(MAT.LEAD, 'lead', 'Lead ore', '#545465', '#8584bb', 3, 1.15, 32, 'Dark blue-gray grains in mid-depth rock'),
  material(MAT.COBALT, 'cobalt', 'Cobalt ore', '#4e4e63', '#74a6e2', 4, 1.48, 62, 'Bright blue deposits in dense strata'),
  material(MAT.MANGANESE, 'manganese', 'Manganese ore', '#4e4b59', '#9786a7', 3, 1.32, 46, 'Violet-gray clusters in mid-depth rock'),
  material(MAT.BAUXITE, 'bauxite', 'Bauxite', '#5a4c47', '#d09068', 3, 1.28, 41, 'Reddish aluminum-bearing nodules'),
  material(MAT.TUNGSTEN, 'tungsten', 'Tungsten ore', '#404451', '#a2abb8', 6, 2.05, 174, 'Dense silver-gray grains in deep rock'),
  material(MAT.LITHIUM, 'lithium', 'Lithium-bearing mineral', '#4e5262', '#d2aeca', 5, 1.76, 126, 'Pale rose crystals in deep rock'),
  material(MAT.CHROMIUM, 'chromium', 'Chromium ore', '#414d5c', '#9daec0', 5, 1.88, 158, 'Steel-blue metallic bands'),
  material(MAT.URANIUM, 'uranium', 'Uranium ore', '#48533f', '#a8c976', 6, 2.12, 208, 'Muted green flecks in deep formations'),
  material(MAT.IRIDIUM, 'iridium', 'Iridium ore', '#4a425e', '#e1c0cf', 7, 2.36, 290, 'Dense pale rose metal in narrow deposits'),
  material(MAT.DIAMOND, 'diamond', 'Diamond', '#394353', '#dbf0ee', 8, 2.48, 630, 'Small clear crystals in pressure rock'),
  material(MAT.RUBY, 'ruby', 'Ruby', '#543b50', '#e46e86', 7, 2.28, 410, 'Red crystals in deep formations'),
  material(MAT.SAPPHIRE, 'sapphire', 'Sapphire', '#3e465f', '#7b9fee', 7, 2.33, 435, 'Blue crystals found under pressure'),
  material(MAT.EMERALD, 'emerald', 'Emerald', '#3d4d52', '#7bd3a5', 7, 2.3, 430, 'Green crystals in narrow pockets'),
  material(MAT.OSMIUM, 'osmium', 'Osmium ore', '#3f4054', '#91b5d6', 8, 2.5, 560, 'Dense blue-gray metal found at extreme depth'),
  material(MAT.PALLADIUM, 'palladium', 'Palladium ore', '#494355', '#e6cb99', 7, 2.4, 490, 'Pale metallic seams in pressure rock'),
  material(MAT.NEODYMIUM, 'neodymium', 'Neodymium ore', '#433e59', '#c2a8e7', 7, 2.38, 510, 'Lavender inclusions in dense host stone'),
  material(MAT.VOIDSTONE, 'voidstone', 'Voidstone', '#353145', '#9383ac', 8, 2.68, 2100, 'A dark deposit from near the world floor'),
  material(MAT.AETHERIUM, 'aetherium', 'Aetherium', '#374557', '#9ae0dc', 8, 2.72, 3650, 'Pale turquoise fragments in abyssal rock'),
  material(MAT.CRYONITE, 'cryonite', 'Cryonite', '#344658', '#a8d7f0', 8, 2.78, 5300, 'Ice-blue clusters that retain a faint glow'),
  material(MAT.INFERNIUM, 'infernium', 'Infernium', '#513847', '#e78267', 8, 2.86, 6800, 'Hot-orange nodes in the lowest rock'),
  material(MAT.GRAVITIUM, 'gravitium', 'Gravitium', '#413655', '#a29ae4', 8, 2.98, 9600, 'Dense violet nodules close to bedrock'),
  material(MAT.CHRONIUM, 'chronium', 'Chronium', '#493d52', '#e5c27d', 9, 3.13, 15500, 'Brilliant gold prisms at extreme pressure'),
  material(MAT.FRUSHUDIUM, 'frushudium', 'Frushudium', '#45374f', '#eea9cd', 9, 3.34, 42000, 'A scarce iridescent deposit above bedrock'),
  material(MAT.ABYSSAL_ROCK, 'abyssal_rock', 'Abyssal rock', '#372f47', '#6c637f', 8, 2.53, 26, 'Pressure-hardened host rock near bedrock'),
]);

const oreBands = [
  ['early', [
    [MAT.COAL, 'mineral', 3, 155, 22], [MAT.COPPER, 'metal', 4, 190, 28], [MAT.TIN, 'metal', 5, 200, 17],
    [MAT.IRON, 'metal', 15, 285, 20], [MAT.QUARTZ, 'gem', 30, 502, 17], [MAT.SULFUR, 'mineral', 9, 260, 12],
    [MAT.ZINC, 'metal', 21, 265, 15],
  ]],
  ['intermediate', [
    [MAT.SILVER, 'metal', 75, 420, 14], [MAT.GOLD, 'metal', 130, 680, 9], [MAT.NICKEL, 'metal', 100, 490, 12],
    [MAT.LEAD, 'metal', 65, 400, 16], [MAT.COBALT, 'metal', 145, 630, 11], [MAT.MANGANESE, 'metal', 110, 600, 10],
    [MAT.BAUXITE, 'metal', 82, 430, 12],
  ]],
  ['deep', [
    [MAT.PLATINUM, 'metal', 375, 940, 9], [MAT.TITANIUM, 'metal', 280, 920, 12], [MAT.TUNGSTEN, 'metal', 430, 970, 10],
    [MAT.LITHIUM, 'metal', 290, 790, 11], [MAT.CHROMIUM, 'metal', 360, 990, 10], [MAT.URANIUM, 'metal', 490, 1050, 5],
    [MAT.IRIDIUM, 'metal', 575, 1140, 4],
  ]],
  ['extreme', [
    [MAT.DIAMOND, 'gem', 625, 1170, 5], [MAT.RUBY, 'gem', 600, 1080, 7], [MAT.SAPPHIRE, 'gem', 630, 1130, 7],
    [MAT.EMERALD, 'gem', 610, 1110, 7], [MAT.OSMIUM, 'metal', 720, 1190, 4], [MAT.PALLADIUM, 'metal', 680, 1150, 6],
    [MAT.NEODYMIUM, 'metal', 680, 1160, 6], [MAT.CRYSTAL, 'gem', 705, 1210, 8],
  ]],
  ['endgame', [
    [MAT.VOIDSTONE, 'mineral', 865, 1210, 8], [MAT.AETHERIUM, 'mineral', 900, 1210, 7], [MAT.CRYONITE, 'mineral', 925, 1210, 6],
    [MAT.INFERNIUM, 'mineral', 955, 1210, 5], [MAT.GRAVITIUM, 'mineral', 995, 1210, 4], [MAT.CHRONIUM, 'mineral', 1030, 1210, 2.8],
    [MAT.FRUSHUDIUM, 'mineral', 1100, 1210, 1.4], [MAT.EXOTIC, 'mineral', 960, 1210, 3],
  ]],
];

const oreProfiles = oreBands.flatMap(([group, entries]) => entries.map(([id, kind, from, to, weight]) =>
  Object.freeze({ id, group, kind, from, to, weight })));
export const ORE_PROFILES = Object.freeze(Object.fromEntries(oreProfiles.map(profile => [profile.id, profile])));

const VEINS = [
  { id: MAT.EXOTIC, from: 970, to: WORLD_DEPTH, width: 7, height: 6, threshold: 0.88 },
  { id: MAT.CRYSTAL, from: 745, to: WORLD_DEPTH, width: 8, height: 7, threshold: 0.85 },
  { id: MAT.PLATINUM, from: 535, to: 1130, width: 8, height: 6, threshold: 0.83 },
  { id: MAT.TITANIUM, from: 360, to: 1000, width: 10, height: 7, threshold: 0.80 },
  { id: MAT.GOLD, from: 145, to: 690, width: 8, height: 5, threshold: 0.83 },
  { id: MAT.SILVER, from: 77, to: 430, width: 8, height: 5, threshold: 0.81 },
  { id: MAT.QUARTZ, from: 57, to: 655, width: 11, height: 5, threshold: 0.79 },
  { id: MAT.IRON, from: 16, to: 335, width: 10, height: 5, threshold: 0.77 },
  { id: MAT.COPPER, from: 4, to: 154, width: 9, height: 5, threshold: 0.76 },
  { id: MAT.COAL, from: 3, to: 125, width: 10, height: 5, threshold: 0.76 },
];

function hash(seed, x, y = 0) {
  let value = seed ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77);
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}

function seedNumber(seed) {
  if (Number.isFinite(seed)) return Math.trunc(seed) >>> 0;
  let value = 2166136261;
  for (const character of String(seed)) {
    value = Math.imul(value ^ character.codePointAt(0), 16777619);
  }
  return value >>> 0;
}

function mix(a, b, amount) {
  return a + (b - a) * amount;
}

function smooth(amount) {
  return amount * amount * (3 - 2 * amount);
}

function noise(seed, x, y = 0) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const ux = smooth(x - left);
  const uy = smooth(y - top);
  const topValue = mix(hash(seed, left, top), hash(seed, left + 1, top), ux);
  const bottomValue = mix(hash(seed, left, top + 1), hash(seed, left + 1, top + 1), ux);
  return mix(topValue, bottomValue, uy) / 0xffffffff;
}

function distanceFromTown(x) {
  const firstTown = Math.max(0, -12 - x, x - 60);
  const secondTown = Math.max(0, -78 - x, x + 53);
  return Math.min(firstTown, secondTown);
}

function underTown(x) {
  return (x > 9 && x <= 60) || (x >= -78 && x <= -53);
}

function validPosition(x, y) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= -WORLD_HALF_WIDTH &&
    x < WORLD_HALF_WIDTH && y < WORLD_DEPTH;
}

export function isForegroundEdit(id) {
  return Number.isInteger(id) && MATERIALS[id] !== undefined && id !== MAT.BEDROCK && id !== MAT.BACKGROUND_WALL;
}

function undergroundTile(seed, stableSeed, x, depth, scattered = false) {
  if (depth <= 2) {
    if (depth === 0 && distanceFromTown(x) < 10) return MAT.DIRT;
    const soil = noise(stableSeed + 151, x / 27, depth / 7);
    return soil > 0.73 ? MAT.SAND : MAT.DIRT;
  }

  // Keep the first field useful for every seed, then blend into the regular deposits.
  const firstCoal = ((x + 5.2) / 2.6) ** 2 + ((depth - 4.2) / 1.7) ** 2;
  const firstCopper = ((x - 3.4) / 3.1) ** 2 + ((depth - 5.2) / 1.8) ** 2;
  if (firstCoal < 1.2 && firstCoal < 0.83 + noise(seed + 152, x / 5, depth / 5) * 0.36) return MAT.COAL;
  if (firstCopper < 1.2 && firstCopper < 0.81 + noise(seed + 153, x / 5, depth / 5) * 0.36) return MAT.COPPER;

  if (depth >= 7) {
    const firstCavity = ((x + 4) / 5.5) ** 2 + ((depth - 10.3) / 2.4) ** 2;
    if (firstCavity < 1.23 && firstCavity < 0.73 + noise(seed + 157, x / 4, depth / 3) * 0.5) return MAT.AIR;
    const cave = noise(seed + 401, x / 23, depth / 16) * 0.75 + noise(seed + 403, x / 8, depth / 6) * 0.25;
    const passage = Math.abs(noise(seed + 409, x / 31, depth / 19) - 0.51);
    const wideCavern = cave > (depth < 14 ? 0.81 : 0.73);
    const narrowPassage = depth > 12 && cave > 0.52 && passage < 0.034;
    if (wideCavern || narrowPassage) return MAT.AIR;
  }

  if (!scattered) {
    for (const vein of VEINS) {
      if (depth < vein.from || depth > vein.to) continue;
      const fade = Math.max(0, (vein.from + 8 - depth) / 38, (depth - vein.to + 18) / 65);
      const shape = noise(seed + vein.id * 997, x / vein.width + depth * 0.026, depth / vein.height);
      const edge = noise(seed + vein.id * 787, x / 3, depth / 2.5);
      if ((shape * 0.88 + edge * 0.12) > vein.threshold + fade) return vein.id;
    }
  }

  const geology = noise(seed + 211, x / 34, depth / 27);
  const boundary = 8 + noise(stableSeed + 223, x / 23) * 5;
  if (depth < boundary) {
    if (geology > 0.72) return MAT.SAND;
    return geology < 0.3 ? MAT.CLAY : MAT.DIRT;
  }

  const pressureDepth = depth + (geology - 0.5) * 112 + (noise(seed + 227, x / 86, depth / 47) - 0.5) * 58;
  if (scattered && pressureDepth > 1070) return MAT.ABYSSAL_ROCK;
  if (pressureDepth > 940) return MAT.MANTLE_ROCK;
  if (pressureDepth > 650) return MAT.SLATE;
  if (pressureDepth > 400) return MAT.GNEISS;
  if (pressureDepth > 180) return MAT.BASALT;

  const hardRockDepth = 35 + (noise(seed + 229, x / 55, depth / 39) - 0.5) * 91;
  const softStoneDepth = 25 + (noise(seed + 233, x / 41, depth / 32) - 0.5) * 44;
  if (depth < softStoneDepth && geology < 0.68) return MAT.SOFT_STONE;
  if (depth >= hardRockDepth && (geology > 0.31 || depth > 160)) return MAT.GRANITE;
  return geology > 0.46 || depth > 36 ? MAT.LIMESTONE : MAT.SOFT_STONE;
}

const depositWeights = new Map();

function chooseOre(depth, seed) {
  if (!depositWeights.has(depth)) {
    let total = 0;
    const choices = [];
    for (const profile of oreProfiles) {
      const fade = Math.min(1, (depth - profile.from + 1) / 24, (profile.to - depth + 1) / 32);
      if (fade <= 0) continue;
      total += fade * profile.weight;
      choices.push({ profile, cutoff: total });
    }
    depositWeights.set(depth, { choices, total });
  }
  const { choices, total } = depositWeights.get(depth);
  const roll = seed / 0x100000000 * total;
  return choices.find(({ cutoff }) => cutoff > roll)?.profile ?? null;
}

function depositSize(seed) {
  const roll = seed % 100;
  const variation = seed >>> 8;
  if (roll < 45) return 1;
  if (roll < 80) return 2 + variation % 2;
  if (roll < 95) return 4 + variation % 3;
  if (roll < 99) return 7 + variation % 4;
  return 11 + variation % 8;
}

function collectDeposit(startX, startY, size, seed, allowed) {
  const frontier = [];
  const visited = new Set();
  const cells = [];
  const consider = (x, y) => {
    const index = y * CHUNK_SIZE + x;
    if (!allowed(x, y, index) || visited.has(index)) return;
    visited.add(index);
    frontier.push({ x, y, index });
  };
  consider(startX, startY);
  while (cells.length < size && frontier.length) {
    const point = hash(seed, cells.length, 931) % frontier.length;
    const [{ x, y, index }] = frontier.splice(point, 1);
    cells.push(index);
    if (cells.length === size) break;
    consider(x - 1, y);
    consider(x + 1, y);
    consider(x, y - 1);
    consider(x, y + 1);
  }
  return cells;
}

function scatterDeposits(chunk, seed, left, top, surfaces) {
  const interior = DEPOSIT_CELL - 2;
  if (top + CHUNK_SIZE <= Math.min(...surfaces) + 3) return;
  for (let row = 0; row < CHUNK_SIZE; row += DEPOSIT_CELL) {
    for (let column = 0; column < CHUNK_SIZE; column += DEPOSIT_CELL) {
      const origin = hash(seed + 913, (left + column) / DEPOSIT_CELL, (top + row) / DEPOSIT_CELL);
      if (origin % 100 >= 86) continue;
      const size = depositSize(hash(origin, 31));
      const offset = hash(origin, 43) % (interior * interior);
      for (let attempt = 0; attempt < 12; attempt++) {
        // A coprime stride samples each interior cell at most once while finding usable host rock.
        const candidate = (offset + attempt * 11) % (interior * interior);
        const x = column + 1 + candidate % interior;
        const y = row + 1 + Math.floor(candidate / interior);
        const profile = chooseOre(top + y - surfaces[x], hash(origin, 541));
        if (!profile) continue;
        const allowed = (cx, cy, index) => {
          if (cx <= column || cx >= column + DEPOSIT_CELL - 1 || cy <= row || cy >= row + DEPOSIT_CELL - 1) return false;
          const depth = top + cy - surfaces[cx];
          const tile = chunk[index];
          return depth >= profile.from && depth <= profile.to && depth > (underTown(left + cx) ? 5 : 2) &&
            tile !== MAT.BEDROCK && MATERIALS[tile].solid && !ORE_PROFILES[tile];
        };
        const deposit = collectDeposit(x, y, size, origin, allowed);
        if (deposit.length !== size) continue;
        for (const index of deposit) chunk[index] = profile.id;
        break;
      }
    }
  }
}

function loadChunkMap(saved, validValue) {
  const map = new Map();
  if (!Array.isArray(saved)) return map;
  for (const chunk of saved) {
    if (!Array.isArray(chunk) || !Array.isArray(chunk[1])) continue;
    const [key, entries] = chunk;
    if (typeof key !== 'string' || !/^-?\d+,-?\d+$/.test(key)) continue;
    const [cx, cy] = key.split(',').map(Number);
    const left = cx * CHUNK_SIZE;
    const top = cy * CHUNK_SIZE;
    if (key !== `${cx},${cy}` || !Number.isSafeInteger(left) || !Number.isSafeInteger(top)) continue;
    const values = new Map();
    for (const entry of entries) {
      if (!Array.isArray(entry)) continue;
      const [index, value] = entry;
      if (!Number.isInteger(index) || index < 0 || index >= TILE_COUNT) continue;
      const x = left + index % CHUNK_SIZE;
      const y = top + Math.floor(index / CHUNK_SIZE);
      if (validPosition(x, y) && validValue(value, x, y)) values.set(index, value);
    }
    if (values.size) map.set(key, values);
  }
  return map;
}

function snapshotMap(chunks) {
  return Array.from(chunks, ([key, entries]) => [key, Array.from(entries)]);
}

function chunkPosition(x, y) {
  const cx = Math.floor(x / CHUNK_SIZE);
  const cy = Math.floor(y / CHUNK_SIZE);
  return {
    key: `${cx},${cy}`,
    cx,
    cy,
    index: (y - cy * CHUNK_SIZE) * CHUNK_SIZE + x - cx * CHUNK_SIZE,
  };
}

function reinforcedTier(depth) {
  if (depth < 0 || depth > REINFORCEMENT_LIMIT) return Infinity;
  if (depth <= 22) return 1;
  if (depth <= 62) return 2;
  if (depth <= 115) return 3;
  if (depth <= 205) return 4;
  return 5;
}

export function isCalendarDate(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_CALENDAR_DATE;
}

export function validOreGenerationStart(value, version, generation) {
  if (!Number.isSafeInteger(value)) return false;
  if (version === WORLD_GENERATION_VERSION) return value === 0;
  return version === LEGACY_WORLD_GENERATION_VERSION && value >= 1 && value <= generation;
}

function earthquakeEvent(at, generation) {
  return Object.freeze({ type: 'earthquake', at, generation });
}

function loadEarthquakeHistory(state, generation) {
  const events = [];
  let latestAt = -1;
  let latestGeneration = 0;
  if (Array.isArray(state.events)) {
    for (const event of state.events) {
      if (event?.type !== 'earthquake' || !isCalendarDate(event.at) || event.at <= latestAt ||
          !Number.isSafeInteger(event.generation) || event.generation <= latestGeneration ||
          event.generation > generation) continue;
      events.push(earthquakeEvent(event.at, event.generation));
      latestAt = event.at;
      latestGeneration = event.generation;
    }
  }
  if (generation > latestGeneration && isCalendarDate(state.lastEarthquakeAt) && state.lastEarthquakeAt > latestAt) {
    events.push(earthquakeEvent(state.lastEarthquakeAt, generation));
  }
  return events;
}

export class World {
  constructor(seed = 'terraforge', state = {}, now = Date.now(), worldGenerationVersion) {
    state ??= {};
    const isNewWorld = state.seed === undefined || state.oreGenerationStart === 0;
    this.worldGenerationVersion = worldGenerationVersion ??
      (isNewWorld ? WORLD_GENERATION_VERSION : LEGACY_WORLD_GENERATION_VERSION);
    this.seed = state.seed ?? seed;
    this.numericSeed = seedNumber(this.seed);
    this.generation = Number.isSafeInteger(state.generation) ? Math.max(0, state.generation) : 0;
    this.oreGenerationStart = this.worldGenerationVersion === WORLD_GENERATION_VERSION ? 0 : null;
    if (validOreGenerationStart(state.oreGenerationStart, this.worldGenerationVersion, this.generation)) {
      this.oreGenerationStart = state.oreGenerationStart;
    }
    this.geologySeed = hash(this.numericSeed, this.generation, 201);
    this.events = loadEarthquakeHistory(state, this.generation);
    this.lastEarthquakeAt = this.events[this.events.length - 1]?.at ?? null;
    const calendarStart = this.lastEarthquakeAt ?? (isCalendarDate(now) ? now : Date.now());
    this.nextEarthquakeAt = isCalendarDate(state.nextEarthquakeAt) && state.nextEarthquakeAt > (this.lastEarthquakeAt ?? 0)
      ? state.nextEarthquakeAt
      : this.scheduleEarthquakeAfter(calendarStart);
    this.edits = loadChunkMap(state.edits, isForegroundEdit);
    this.background = loadChunkMap(state.background, id => id === MAT.BACKGROUND_WALL);
    this.reinforced = loadChunkMap(state.reinforced, (tier, x, y) =>
      Number.isInteger(tier) && tier <= 5 && this.reinforcementTier(x, y) <= tier);
    this.chunks = new Map();
  }

  surfaceY(x) {
    const distance = distanceFromTown(x);
    if (distance === 0) return 0;
    const influence = smooth(Math.min(distance / 20, 1));
    const hills = (noise(this.numericSeed + 97, x / 61) - 0.5) * 16;
    const detail = (noise(this.numericSeed + 131, x / 19) - 0.5) * 5;
    return Math.round((hills + detail) * influence);
  }

  depthAt(x, y) {
    return y - this.surfaceY(x);
  }

  isSurfaceProtected(x, y) {
    const depth = this.depthAt(x, y);
    return depth <= 2 || (underTown(x) && depth <= 5);
  }

  baseChunk(key, cx, cy) {
    if (key === this.lastChunkKey) return this.lastChunk;

    let chunk = this.chunks.get(key);
    if (chunk) {
      this.chunks.delete(key);
    } else {
      chunk = new Uint8Array(TILE_COUNT);
      const scattered = this.oreGenerationStart !== null;
      const surfaces = scattered ? new Int16Array(CHUNK_SIZE) : null;
      for (let column = 0; column < CHUNK_SIZE; column++) {
        const x = cx * CHUNK_SIZE + column;
        const surface = this.surfaceY(x);
        if (surfaces) surfaces[column] = surface;
        const townFoundation = underTown(x);
        const first = Math.max(0, (x === 2 ? Math.min(-1, surface) : surface) - cy * CHUNK_SIZE);
        for (let row = first; row < CHUNK_SIZE; row++) {
          const y = cy * CHUNK_SIZE + row;
          const depth = y - surface;
          const seed = townFoundation && depth <= 5 ? this.numericSeed : this.geologySeed;
          const newGeology = scattered && depth > (townFoundation ? 5 : 2);
          let id = y >= WORLD_DEPTH ? MAT.BEDROCK : undergroundTile(seed, this.numericSeed, x, depth, newGeology);
          if (x === 2 && y >= -1 && y <= 10) id = MAT.LADDER;
          if (x === 3 && y >= 8 && y <= 10) id = MAT.AIR;
          chunk[row * CHUNK_SIZE + column] = id;
        }
      }
      if (surfaces) scatterDeposits(chunk, this.geologySeed, cx * CHUNK_SIZE, cy * CHUNK_SIZE, surfaces);
    }
    this.chunks.set(key, chunk);
    this.lastChunkKey = key;
    this.lastChunk = chunk;
    this.trim();
    return chunk;
  }

  trim(maximum = CACHED_CHUNKS) {
    const limit = Number.isFinite(maximum) ? Math.max(0, Math.floor(maximum)) : CACHED_CHUNKS;
    while (this.chunks.size > limit) this.chunks.delete(this.chunks.keys().next().value);
  }

  get(x, y) {
    if (!validPosition(x, y)) return MAT.BEDROCK;
    const { key, cx, cy, index } = chunkPosition(x, y);
    return this.edits.get(key)?.get(index) ?? this.baseChunk(key, cx, cy)[index];
  }

  set(x, y, id) {
    if (!validPosition(x, y) || !isForegroundEdit(id)) return false;
    const { key, cx, cy, index } = chunkPosition(x, y);
    const base = this.baseChunk(key, cx, cy)[index];
    let entries = this.edits.get(key);
    if (id === base && !this.reinforced.get(key)?.has(index)) {
      entries?.delete(index);
      if (entries?.size === 0) this.edits.delete(key);
    } else {
      if (!entries) {
        entries = new Map();
        this.edits.set(key, entries);
      }
      entries.set(index, id);
    }
    return true;
  }

  getBackground(x, y) {
    if (!this.background.size || !validPosition(x, y)) return AIR;
    const { key, index } = chunkPosition(x, y);
    return this.background.get(key)?.get(index) ?? AIR;
  }

  setBackground(x, y, id) {
    if (!validPosition(x, y) || (id !== MAT.BACKGROUND_WALL && id !== AIR)) return false;
    const { key, index } = chunkPosition(x, y);
    let entries = this.background.get(key);
    if (id === AIR) {
      entries?.delete(index);
      if (entries?.size === 0) this.background.delete(key);
    } else {
      if (!entries) {
        entries = new Map();
        this.background.set(key, entries);
      }
      entries.set(index, id);
    }
    return true;
  }

  isSolid(x, y) {
    return MATERIALS[this.get(x, y)].solid;
  }

  isReinforced(x, y) {
    if (!validPosition(x, y)) return false;
    const { key, index } = chunkPosition(x, y);
    return this.reinforced.get(key)?.has(index) ?? false;
  }

  reinforcementTier(x, y) {
    if (!validPosition(x, y) || y > REINFORCEMENT_LIMIT) return Infinity;
    return reinforcedTier(this.depthAt(x, y));
  }

  reinforce(x, y, tier = 1) {
    if (!Number.isInteger(tier) || tier < 1 || tier > 5 || this.reinforcementTier(x, y) > tier) return false;
    const { key, index } = chunkPosition(x, y);
    let entries = this.reinforced.get(key);
    if (!entries) {
      entries = new Map();
      this.reinforced.set(key, entries);
    }
    const id = this.get(x, y);
    entries.set(index, Math.max(entries.get(index) ?? 0, tier));
    this.set(x, y, id);
    return true;
  }

  earthquakeInterval() {
    return (30 + hash(this.numericSeed, this.generation, 173) % 31) * DAY;
  }

  scheduleEarthquakeAfter(at) {
    const date = at + this.earthquakeInterval();
    return isCalendarDate(date) ? date : null;
  }

  #clearUnprotectedLayer(layer) {
    for (const [key, entries] of layer) {
      const [cx, cy] = key.split(',').map(Number);
      const protectedEntries = this.reinforced.get(key);
      for (const index of entries.keys()) {
        const x = cx * CHUNK_SIZE + index % CHUNK_SIZE;
        const y = cy * CHUNK_SIZE + Math.floor(index / CHUNK_SIZE);
        if (!protectedEntries?.has(index) && !this.isSurfaceProtected(x, y)) entries.delete(index);
      }
      if (!entries.size) layer.delete(key);
    }
  }

  #preserveLegacyReinforcement() {
    for (const [key, entries] of this.reinforced) {
      const [cx, cy] = key.split(',').map(Number);
      for (const index of entries.keys()) {
        if (this.edits.get(key)?.has(index)) continue;
        const x = cx * CHUNK_SIZE + index % CHUNK_SIZE;
        const y = cy * CHUNK_SIZE + Math.floor(index / CHUNK_SIZE);
        this.set(x, y, this.get(x, y));
      }
    }
  }

  quake(now = Date.now()) {
    const generation = this.generation + 1;
    if (!isCalendarDate(now) || now <= (this.lastEarthquakeAt ?? -1) || !Number.isSafeInteger(generation)) return null;
    if (this.oreGenerationStart === null) {
      this.#preserveLegacyReinforcement();
      this.oreGenerationStart = generation;
    }
    this.generation = generation;
    this.lastEarthquakeAt = now;
    this.nextEarthquakeAt = this.scheduleEarthquakeAfter(now);
    this.geologySeed = hash(this.numericSeed, generation, 201);
    this.chunks.clear();
    this.lastChunkKey = undefined;
    this.lastChunk = undefined;

    this.#clearUnprotectedLayer(this.edits);
    this.#clearUnprotectedLayer(this.background);

    const event = earthquakeEvent(now, generation);
    this.events.push(event);
    return event;
  }

  tickCalendar(now = Date.now(), onEvent) {
    if (!isCalendarDate(now)) return false;
    let changed = false;
    while (isCalendarDate(this.nextEarthquakeAt) && now >= this.nextEarthquakeAt) {
      const event = this.quake(this.nextEarthquakeAt);
      if (event === null) break;
      changed = true;
      onEvent?.(event);
    }
    return changed;
  }

  snapshot() {
    return {
      seed: this.seed,
      generation: this.generation,
      nextEarthquakeAt: this.nextEarthquakeAt,
      lastEarthquakeAt: this.lastEarthquakeAt,
      events: this.events.map(event => ({ ...event })),
      edits: snapshotMap(this.edits),
      reinforced: snapshotMap(this.reinforced),
      ...(this.background.size ? { background: snapshotMap(this.background) } : {}),
      ...(this.oreGenerationStart === null ? {} : { oreGenerationStart: this.oreGenerationStart }),
    };
  }
}
