import { MATERIALS, TILE } from './world.js';
import { DRILL_BITS, LIGHTS, SCANNERS, TOOLS, VEHICLES } from './equipment.js';
import { BUILD, RESOURCE_PRODUCTS, resourceInfo } from './industry.js';
import { BATTERIES, CABLES } from './power.js';

export const FIELD_PICK = Object.freeze({
  id: 'tool', name: 'Field Pick', description: 'The starter pick for soil, shallow stone, and copper.',
  cost: 0, hardness: 1, reach: 4.25, speed: 1,
});

export const PICKS = Object.freeze({
  tool: FIELD_PICK,
  iron_pick: Object.freeze({
    id: 'iron_pick', name: 'Iron Pick', description: 'Cuts iron and limestone with a longer handle and a sharper head.',
    cost: 40, hardness: 2, reach: 4.65, speed: 1.37,
  }),
  steel_pick: Object.freeze({
    id: 'steel_pick', name: 'Steel Pick', description: 'Bites into granite, quartz, and silver-bearing rock.',
    cost: 165, hardness: 3, reach: 5.1, speed: 1.78,
  }),
  ...Object.fromEntries(['industrial', 'advanced', 'electric', 'heavyDrill', 'geoDrill'].map(id => [id, Object.freeze(TOOLS[id])])),
});

const structuralKits = Object.values(BUILD).filter(build => build.tile || build.background).map(build => build.id);

export const SHOPS = Object.freeze([
  Object.freeze({
    id: 'rustwater-survey', name: 'Survey Station', type: 'technology', district: 'Rustwater Outpost',
    x: -250, y: -90, w: 142, h: 90, doorX: -179,
    lamps: Object.freeze(Object.keys(LIGHTS).filter(id => id !== 'basic')), scanners: Object.freeze(Object.keys(SCANNERS)),
  }),
  Object.freeze({
    id: 'rustwater-parts', name: 'Machine Parts Shop', type: 'machinery', district: 'Rustwater Outpost',
    x: -94, y: -82, w: 120, h: 82, doorX: -34,
    parts: Object.freeze(Object.keys(DRILL_BITS)), batteries: Object.freeze(Object.keys(BATTERIES)),
  }),
  Object.freeze({
    id: 'rustwater-outfitter', name: 'Rustwater Supply', type: 'outfitter', district: 'Rustwater Outpost',
    x: 195, y: -101, w: 150, h: 101, doorX: 270, picks: Object.freeze(['iron_pick']),
  }),
  Object.freeze({
    id: 'rustwater-exchange', name: 'Ore Exchange', type: 'exchange', district: 'Rustwater Outpost',
    x: 390, y: -110, w: 162, h: 110, doorX: 471,
  }),
  Object.freeze({
    id: 'rustwater-hardware', name: 'Frame & Rail', type: 'construction', district: 'Rustwater Outpost',
    x: 620, y: -93, w: 158, h: 93, doorX: 699, kits: Object.freeze([...structuralKits, 'crate', 'lift_rail',
      'reinforcement', 'reinforcement_2', 'reinforcement_3', 'reinforcement_4', 'reinforcement_5', ...Object.keys(CABLES)]),
    batteries: Object.freeze(Object.keys(BATTERIES)),
  }),
  Object.freeze({
    id: 'rustwater-machinery', name: 'Foundry Supply', type: 'machinery', district: 'Rustwater Outpost',
    x: 840, y: -110, w: 178, h: 110, doorX: 929, kits: Object.freeze(['miner', 'belt', 'crusher', 'furnace', 'crate', 'generator',
      'belt_fast', 'belt_vertical', 'splitter', 'sorter', 'cargo_lift', 'ore_washer', 'storage_silo',
      'charge_small', 'charge_vehicle', 'charge_rapid', 'lift_personnel', 'lift_cargo', 'lift_rail']),
  }),
  Object.freeze({
    id: 'rustwater-rigs', name: 'Rig Works', type: 'vehicle', district: 'Rustwater Outpost',
    x: 1070, y: -108, w: 166, h: 108, doorX: 1153,
    rigs: Object.freeze(Object.keys(VEHICLES)),
  }),
  Object.freeze({
    id: 'rustwater-research', name: 'Research Center', type: 'research', district: 'Rustwater Outpost',
    x: 1254, y: -113, w: 172, h: 113, doorX: 1340, research: true,
  }),
  Object.freeze({
    id: 'highland-outfitter', name: 'Highland Forge', type: 'outfitter', district: 'Highland Junction',
    x: -1800, y: -118, w: 185, h: 118, doorX: -1708,
    picks: Object.freeze(['iron_pick', 'steel_pick', 'industrial', 'advanced', 'electric', 'heavyDrill', 'geoDrill']),
  }),
  Object.freeze({
    id: 'highland-exchange', name: 'Junction Assay', type: 'exchange', district: 'Highland Junction',
    x: -1540, y: -91, w: 161, h: 91, doorX: -1459,
  }),
  Object.freeze({
    id: 'highland-machinery', name: 'Mill Supply', type: 'machinery', district: 'Highland Junction',
    x: -1351, y: -97, w: 74, h: 97, doorX: -1314,
    kits: Object.freeze(['miner_mk2', 'burrow', 'badger', 'rockjaw_miner', 'stonebreaker', 'leviathan_miner', 'abyss', 'miner_mk3',
      'selective_miner', 'mining_drone', 'industrial_smelter', 'alloy_foundry', 'maintenance_station',
      'crusher_mk2', 'furnace_mk2', 'refinery', 'warehouse', 'generator_mk2', 'battery', 'charge_heavy', 'charge_ultra',
      'lift_industrial', 'lift_high_speed', 'lift_atlas', 'lift_rail']),
  }),
]);

const shopById = new Map(SHOPS.map(shop => [shop.id, shop]));
const STOCK_KEYS = Object.freeze({ pick: 'picks', vehicle: 'rigs', build: 'kits', light: 'lamps',
  scanner: 'scanners', battery: 'batteries', part: 'parts' });

export function sellersFor(kind, id) {
  const key = STOCK_KEYS[kind];
  return key ? SHOPS.filter(shop => shop[key]?.includes(id)) : [];
}
const tradeGoods = new Map([...MATERIALS.filter(material => material.value > 0).map(material => [material.key, material]),
  ...Object.entries(RESOURCE_PRODUCTS)]);
const registeredShop = shop => shopById.get(shop?.id);
const validCredits = credits => Number.isSafeInteger(credits) && credits >= 0;
const held = (inventory, key) => {
  const count = inventory?.[key];
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
};
const failure = reason => ({ ok: false, reason });

export function nearbyShop(player) {
  const { x, y, width = player?.w, height = player?.h } = player ?? {};
  if (![x, y, width, height].every(Number.isFinite)) return null;
  const center = x + width / 2;
  const foot = y + height;
  let nearest = null;
  let distance = 55;
  for (const shop of SHOPS) {
    const floor = shop.y + shop.h;
    if (foot < floor - 34 || foot > floor + 5) continue;
    const gap = Math.hypot(center - shop.doorX, foot - floor);
    if (gap <= distance) {
      nearest = shop;
      distance = gap;
    }
  }
  return nearest;
}

export function pavedTile(tx, ty) {
  if (ty !== 0 && ty !== 1) return false;
  const center = (tx + 0.5) * TILE;
  return SHOPS.some(shop => shop.x <= center && center <= shop.x + shop.w);
}

export function shopFootprint(tx, ty) {
  const left = tx * TILE;
  const top = ty * TILE;
  return SHOPS.some(shop => left < shop.x + shop.w && left + TILE > shop.x
    && top < shop.y + shop.h && top + TILE > shop.y);
}

export function districtAt(x) {
  if (x >= -312 && x <= 1464) return 'Rustwater Outpost';
  if (x >= -1872 && x < -1248) return 'Highland Junction';
  return 'The Backcountry';
}

export function unitPrice(shop, materialKey) {
  if (registeredShop(shop)?.type !== 'exchange') return 0;
  return resourceInfo(materialKey)?.value ?? 0;
}

export function quotePurchase(shop, id, credits, ownedPicks) {
  const outfitter = registeredShop(shop);
  if (outfitter?.type !== 'outfitter') return failure('Visit an outfitter to buy a pick.');
  if (!outfitter.picks.includes(id)) return failure('This outfitter does not stock that pick.');
  if (!Array.isArray(ownedPicks) || !validCredits(credits)) return failure('Equipment or credit balance is unavailable.');
  if (ownedPicks.includes(id)) return failure('You already own this pick.');
  const item = PICKS[id];
  if (credits < item.cost) return failure(`You need ${item.cost - credits} more Credits.`);
  return { ok: true, item, cost: item.cost, credits: credits - item.cost, ownedPicks: [...ownedPicks, id] };
}

export function quoteKits(shop, id, amount, credits, inventory) {
  const supplier = registeredShop(shop);
  const item = BUILD[id] ?? CABLES[id];
  if (!supplier?.kits?.includes(id) || !item) return failure('This shop does not carry that kit.');
  if (amount !== 1 && amount !== 5) return failure('Choose one kit or a pack of five.');
  const cost = item.cost * amount;
  if (!validCredits(credits) || credits < cost) return failure('More Credits are required for these supplies.');
  const count = held(inventory, id) + amount;
  if (!Number.isSafeInteger(count)) return failure('The stack is full.');
  return { ok: true, item, amount, credits: credits - cost, inventory: { ...inventory, [id]: count } };
}

export function quoteSale(shop, inventory, credits, key, quantity) {
  const exchange = registeredShop(shop);
  if (exchange?.type !== 'exchange') return failure('Visit an ore exchange to sell materials.');
  if (!validCredits(credits)) return failure('Credit balance is unavailable.');
  const sales = [];
  if (key !== undefined) {
    const value = unitPrice(exchange, key);
    if (!value) return failure('The exchange cannot buy that item.');
    const available = held(inventory, key);
    const count = quantity ?? available;
    if (!Number.isSafeInteger(count) || count < 1 || count > available) return failure('You do not carry that quantity.');
    sales.push({ key, name: resourceInfo(key).name, count, value, earned: count * value });
  } else {
    for (const [materialKey, material] of tradeGoods) {
      const count = held(inventory, materialKey);
      if (count) sales.push({ key: materialKey, name: material.name, count, value: material.value, earned: count * material.value });
    }
  }
  if (!sales.length) return failure('There are no raw materials in your pack.');

  const earned = sales.reduce((sum, line) => sum + line.earned, 0);
  if (!validCredits(credits + earned)) return failure('This sale would exceed the credit balance limit.');
  const nextInventory = { ...inventory };
  let count = 0;
  for (const line of sales) {
    count += line.count;
    const remaining = nextInventory[line.key] - line.count;
    if (remaining > 0) nextInventory[line.key] = remaining;
    else delete nextInventory[line.key];
  }
  return { ok: true, credits: credits + earned, inventory: nextInventory, earned, count, sales };
}
