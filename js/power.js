import { WORLD_DEPTH, WORLD_HALF_WIDTH } from './world.js';

function registry(definitions) {
  return Object.freeze(Object.fromEntries(definitions.map(definition => [definition.id, Object.freeze(definition)])));
}

export const CABLES = registry([
  { id: 'copper_cable', name: 'Copper cable', description: 'Basic power cable for surface equipment and the first seams.',
    cost: 8, capacity: 6, maxDepth: 95, maxLength: 18, rank: 1, color: '#c88d5a' },
  { id: 'reinforced_cable', name: 'Reinforced cable', description: 'Protected insulation for longer industrial lines.',
    cost: 22, capacity: 12, maxDepth: 260, maxLength: 28, rank: 2, color: '#aeb7a7' },
  { id: 'highflow_cable', name: 'High-flow cable', description: 'Carries more power into the lower rock.',
    cost: 65, capacity: 24, maxDepth: 520, maxLength: 40, rank: 3, color: '#c9ae71' },
  { id: 'deepshield_cable', name: 'Deep-shield cable', description: 'A deep-rated run for higher-load machinery.',
    cost: 160, capacity: 38, maxDepth: 900, maxLength: 56, rank: 4, color: '#80a9bc' },
  { id: 'titan_cable', name: 'Titan cable', description: 'Connects high-load equipment down to the deepest service shafts.',
    cost: 420, capacity: 64, maxDepth: WORLD_DEPTH, maxLength: 80, rank: 5, color: '#c3a3db' },
]);

export const BATTERIES = registry([
  { id: 'small_battery', name: 'Small battery', kind: 'small', tier: 1, capacity: 100, cost: 150,
    description: 'A replaceable cell for handheld tools and survey equipment.' },
  { id: 'small_battery_plus', name: 'Small battery+', kind: 'small', tier: 2, capacity: 220, cost: 400,
    description: 'A higher-capacity cell for longer work between charges.' },
  { id: 'vehicle_battery', name: 'Vehicle battery', kind: 'vehicle', tier: 1, capacity: 900, cost: 1000,
    description: 'A removable pack for compact electric rigs.' },
  { id: 'vehicle_battery_plus', name: 'Vehicle battery+', kind: 'vehicle', tier: 2, capacity: 1750, cost: 2500,
    description: 'A larger pack for sustained excavation.' },
  { id: 'heavy_vehicle_battery', name: 'Heavy vehicle battery', kind: 'vehicle', tier: 3, capacity: 3300, cost: 6000,
    description: 'A high-capacity pack for heavy excavation vehicles.' },
]);

export const CHARGERS = registry([
  { id: 'charge_small', name: 'Small charger', description: 'Recharges a removable handheld battery.',
    cost: 130, power: 2, rank: 1, rate: 18, compatibility: 'small', w: 1, h: 1 },
  { id: 'charge_vehicle', name: 'Vehicle charger', description: 'Recharges a removable vehicle battery.',
    cost: 450, power: 4, rank: 2, rate: 65, compatibility: 'vehicle', w: 2, h: 1 },
  { id: 'charge_rapid', name: 'Rapid charger', description: 'Recharges vehicle batteries faster on a high-flow line.',
    cost: 1250, power: 5, rank: 3, rate: 120, compatibility: 'vehicle', w: 2, h: 1 },
  { id: 'charge_heavy', name: 'Heavy charger', description: 'Charges high-capacity packs during shorter stops.',
    cost: 3300, power: 7, rank: 4, rate: 230, compatibility: 'vehicle', w: 2, h: 2 },
  { id: 'charge_ultra', name: 'Ultra charger', description: 'Fastest vehicle charging for a Titan-rated power line.',
    cost: 7300, power: 9, rank: 5, rate: 400, compatibility: 'vehicle', w: 3, h: 2 },
]);

export const LIFTS = registry([
  { id: 'lift_personnel', name: 'Basic passenger elevator', description: 'Powered passenger service in a one-tile shaft.',
    cost: 105, power: 2, rank: 1, speed: 240, w: 1, h: 1, capacity: 0 },
  { id: 'lift_cargo', name: 'Light cargo elevator', description: 'Carries a miner or a Muncher MK I through a two-tile shaft.',
    cost: 420, power: 4, rank: 2, speed: 205, w: 2, h: 1, capacity: 42 },
  { id: 'lift_industrial', name: 'Industrial elevator', description: 'Carries mid-size rigs in a three-tile shaft.',
    cost: 1800, power: 5, rank: 3, speed: 215, w: 3, h: 1, capacity: 66 },
  { id: 'lift_high_speed', name: 'High-speed elevator', description: 'A faster four-tile platform rated for large rigs.',
    cost: 3300, power: 6, rank: 4, speed: 320, w: 4, h: 1, capacity: 88 },
  { id: 'lift_atlas', name: 'Heavy freight elevator', description: 'Carries the heaviest excavation rigs in a six-tile shaft.',
    cost: 5600, power: 8, rank: 5, speed: 180, w: 6, h: 1, capacity: 132 },
]);

const failure = reason => ({ ok: false, reason });
const keyOf = ({ x, y }) => `${x},${y}`;
const cableFor = id => (typeof id === 'string' && Object.hasOwn(CABLES, id) ? CABLES[id] : null);
const POWER_EPSILON = 1e-9;

function inWorld(point) {
  return Number.isSafeInteger(point?.x) && Number.isSafeInteger(point.y) &&
    point.x >= -WORLD_HALF_WIDTH && point.x < WORLD_HALF_WIDTH && point.y < WORLD_DEPTH;
}

function pairKey(first, second) {
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

function makeLink(id, from, to) {
  return Object.freeze({ id, from: Object.freeze({ x: from.x, y: from.y }), to: Object.freeze({ x: to.x, y: to.y }) });
}

function cableLength(from, to) {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

function cableDepth(world, from, to, length) {
  const steps = Math.ceil(length);
  let deepest = 0;
  for (let step = 0; step <= steps; step++) {
    const x = Math.round(from.x + (to.x - from.x) * step / steps);
    const y = Math.round(from.y + (to.y - from.y) * step / steps);
    const depth = world.depthAt(x, y);
    if (!Number.isFinite(depth)) return Infinity;
    deepest = Math.max(deepest, depth);
  }
  return Math.min(deepest, WORLD_DEPTH);
}

export class PowerNetwork {
  #pairs = new Map();
  #neighbors = new Map();
  #draw = new Map();

  constructor(links = []) {
    if (!Array.isArray(links)) throw new TypeError('Invalid cable network.');
    for (const raw of links) {
      const { id, from, to } = raw ?? {};
      const cable = cableFor(id);
      if (!cable || !inWorld(from) || !inWorld(to)) throw new TypeError('Invalid cable link.');
      const fromKey = keyOf(from);
      const toKey = keyOf(to);
      if (fromKey === toKey || this.#pairs.has(pairKey(fromKey, toKey)) || cableLength(from, to) > cable.maxLength) {
        throw new TypeError('Invalid cable run.');
      }
      this.#attach(makeLink(id, from, to), fromKey, toKey);
    }
  }

  #attach(link, from, to) {
    this.#pairs.set(pairKey(from, to), link);
    if (!this.#neighbors.has(from)) this.#neighbors.set(from, new Map());
    if (!this.#neighbors.has(to)) this.#neighbors.set(to, new Map());
    this.#neighbors.get(from).set(to, link);
    this.#neighbors.get(to).set(from, link);
  }

  get links() {
    return [...this.#pairs.values()];
  }

  preview(id, from, to, factory, world) {
    const cable = cableFor(id);
    if (!cable) return failure('Choose a cable type.');
    if (!inWorld(from) || !inWorld(to)) return failure('The cable anchors must be within the world.');
    if (typeof factory?.at !== 'function') return failure('Connect the cable to two installed machines.');
    const fromMachine = factory.at(from.x, from.y);
    const toMachine = factory.at(to.x, to.y);
    if (!inWorld(fromMachine) || !inWorld(toMachine)) return failure('Connect the cable to two installed machines.');
    const fromKey = keyOf(fromMachine);
    const toKey = keyOf(toMachine);
    if (fromKey === toKey) return failure('Choose two different machines.');
    if (this.#pairs.has(pairKey(fromKey, toKey))) return failure('These machines are already connected.');
    const length = cableLength(fromMachine, toMachine);
    if (length > cable.maxLength) return failure(`${cable.name} can span up to ${cable.maxLength} tiles.`);
    if (typeof world?.depthAt !== 'function' || cableDepth(world, fromMachine, toMachine, length) > cable.maxDepth) {
      return failure(`${cable.name} is rated down to ${cable.maxDepth} tiles.`);
    }
    return { ok: true, link: makeLink(id, fromMachine, toMachine) };
  }

  connect(id, from, to, factory, world) {
    const result = this.preview(id, from, to, factory, world);
    if (result.ok) this.#attach(result.link, keyOf(result.link.from), keyOf(result.link.to));
    return result;
  }

  disconnect(link) {
    if (!inWorld(link?.from) || !inWorld(link.to)) return false;
    const from = keyOf(link.from);
    const to = keyOf(link.to);
    const key = pairKey(from, to);
    const previous = this.#pairs.get(key);
    if (!previous || previous.id !== link.id) return false;
    this.#pairs.delete(key);
    this.#draw.delete(previous);
    for (const [anchor, neighbor] of [[from, to], [to, from]]) {
      const edges = this.#neighbors.get(anchor);
      edges.delete(neighbor);
      if (!edges.size) this.#neighbors.delete(anchor);
    }
    return true;
  }

  linksFor(machine) {
    if (!inWorld(machine)) return [];
    return [...(this.#neighbors.get(keyOf(machine))?.values() ?? [])];
  }

  snapshot() {
    return Array.from(this.#pairs.values(), ({ id, from, to }) => ({ id, from: { ...from }, to: { ...to } }));
  }

  beginTick() {
    this.#draw.clear();
  }

  utilization(link) { return (this.#draw.get(link) ?? 0) / (CABLES[link.id]?.capacity || 1); }

  tryPower(source, target, amount, minRank = 1) {
    if (!inWorld(source) || !inWorld(target) || !Number.isFinite(amount) || amount <= 0 ||
        !Number.isInteger(minRank) || minRank < 1) return false;
    const start = keyOf(source);
    const finish = keyOf(target);
    if (start === finish || !this.#neighbors.has(start) || !this.#neighbors.has(finish)) return false;

    const frontier = [start];
    const path = new Map([[start, null]]);
    for (let index = 0; index < frontier.length; index++) {
      const anchor = frontier[index];
      for (const [next, link] of this.#neighbors.get(anchor)) {
        if (path.has(next)) continue;
        const { capacity, rank } = CABLES[link.id];
        if (rank < minRank || amount > capacity - (this.#draw.get(link) ?? 0) + POWER_EPSILON) continue;
        path.set(next, { anchor, link });
        if (next === finish) {
          for (let end = finish; end !== start;) {
            const edge = path.get(end);
            this.#draw.set(edge.link, Math.min(CABLES[edge.link.id].capacity, (this.#draw.get(edge.link) ?? 0) + amount));
            end = edge.anchor;
          }
          return true;
        }
        frontier.push(next);
      }
    }
    return false;
  }
}
