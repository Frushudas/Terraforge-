import { AIR, MAT, MATERIALS, ORE_PROFILES, TILE, isPlatform } from './world.js';
import { climbRamp, rampSurface } from './player.js';

export const TOOLS = {
  basic: {
    id: 'basic', name: 'Field Pick', cost: 0, research: 0, hardness: 1, speed: 1, reach: 4.25, width: 1,
    description: 'A dependable hand pick for loose ground, soft stone, and shallow ore.',
  },
  iron: {
    id: 'iron', name: 'Iron Pickaxe', cost: 65, research: 0, hardness: 2, speed: 1.35, reach: 4.5, width: 1,
    description: 'A forged head that cuts through limestone and works iron deposits.',
  },
  steel: {
    id: 'steel', name: 'Steel Pickaxe', cost: 185, research: 0, hardness: 3, speed: 1.72, reach: 4.65, width: 1,
    description: 'Tempered steel opens granite, quartz, and silver veins.',
  },
  industrial: {
    id: 'industrial', name: 'Industrial Pickaxe', cost: 430, research: 0, hardness: 4, speed: 2.15, reach: 5, width: 1,
    description: 'A longer handle and replaceable head for hard rock and gold.',
  },
  advanced: {
    id: 'advanced', name: 'Deep Pickaxe', cost: 870, research: 0, hardness: 5, speed: 2.6, reach: 5.2, width: 1,
    description: 'A carbide edge designed to break deeply buried titanium seams.',
  },
  electric: {
    id: 'electric', name: 'Electric Hand Drill', cost: 1500, research: 8, hardness: 6, speed: 3.2, reach: 5.25, width: 1, energy: 2,
    description: 'A powered bit that opens platinum deposits.',
  },
  heavyDrill: {
    id: 'heavyDrill', name: 'Heavy Hand Drill', cost: 3000, research: 15, hardness: 7, speed: 3.75, reach: 5.55, width: 2, energy: 3,
    description: 'A wide cutter head works two cells and frees crystal formations.',
  },
  geoDrill: {
    id: 'geoDrill', name: 'Geological Drill', cost: 6300, research: 25, hardness: 8, speed: 4.4, reach: 6, width: 3, energy: 4,
    description: 'A triple cutting head for shaping tunnels in the deepest mineral formations.',
  },
};

export const DRILL_BITS = Object.freeze({
  bit_standard: Object.freeze({
    id: 'bit_standard', name: 'Standard drill bit', cost: 180, hardness: 3, durability: 360,
    description: 'A general-purpose steel cutter for soil, limestone, and granite.',
  }),
  bit_reinforced: Object.freeze({
    id: 'bit_reinforced', name: 'Reinforced drill bit', cost: 520, hardness: 5, durability: 940,
    description: 'An impact-rated tip for titanium and tougher rock.',
  }),
  bit_carbide: Object.freeze({
    id: 'bit_carbide', name: 'Advanced carbide drill bit', cost: 1600, hardness: 7, durability: 2150,
    description: 'A carbide cutting head for dense formations and crystal-bearing rock.',
  }),
  bit_diamond: Object.freeze({
    id: 'bit_diamond', name: 'Diamond drill bit', cost: 5600, hardness: 8, durability: 4500,
    description: 'Diamond segments hold their edge through the deepest host rock.',
  }),
  bit_experimental: Object.freeze({
    id: 'bit_experimental', name: 'Experimental drill bit', cost: 19000, hardness: 9, durability: 8600,
    description: 'A laboratory-built head capable of cutting Chronium and Frushudium.',
  }),
});

export function defaultDrillBit(hardness) {
  return Object.values(DRILL_BITS).find(bit => bit.hardness >= hardness)?.id ?? 'bit_experimental';
}

export function drillBitRemaining(equipment) {
  return Math.max(0, (DRILL_BITS[equipment?.bit]?.durability ?? 0) - (equipment?.bitWear ?? 0));
}

export function advanceDrillBit(equipment, hardness, progress) {
  const bit = DRILL_BITS[equipment.bit];
  if (!bit || !Number.isFinite(hardness) || hardness < 1 || hardness > bit.hardness || !(progress > 0)) return 0;
  const wearRate = 0.6 + hardness * (0.5 + hardness * 0.09);
  const remaining = drillBitRemaining(equipment);
  if (!(remaining > 0)) return 0;
  const capacity = remaining / wearRate;
  const applied = Math.min(progress, capacity);
  equipment.bitWear = applied === capacity ? bit.durability : (equipment.bitWear ?? 0) + applied * wearRate;
  return applied;
}

export function installDrillBit(equipment, id, inventory) {
  const bit = Object.hasOwn(DRILL_BITS, id) && DRILL_BITS[id];
  if (!equipment || !bit) return { ok: false, reason: 'Choose a compatible drill bit.' };
  const units = inventory?.[id];
  if (!Number.isSafeInteger(units) || units < 1) return { ok: false, reason: 'No replacement bit in the pack.' };
  inventory[id]--;
  Object.assign(equipment, { bit: id, bitWear: 0 });
  return { ok: true, bit };
}

export const VEHICLES = {
  mini: {
    id: 'mini', name: 'Mini Monster', cost: 150_000, research: 0, width: 42, height: 23, speed: 120, hardness: 2, cargo: 100,
    light: 140, drillSpeed: 2.3, driveEnergy: 0.9, cutEnergy: 1.7, batteryTier: 1, color: '#dfa954',
    description: 'A compact crawler with a two-direction cutter and a small ore hopper.',
  },
  muncher: {
    id: 'muncher', name: 'Twin-Head Miner', cost: 450_000, research: 0, width: 52, height: 32, speed: 128, hardness: 3, cargo: 220,
    light: 174, drillSpeed: 2.9, driveEnergy: 1.2, cutEnergy: 2.5, batteryTier: 1, color: '#cf9050',
    description: 'A taller crawler with a quartz-rated cutter and a larger hopper.',
  },
  heavy: {
    id: 'heavy', name: 'Heavy Miner', cost: 1_200_000, research: 0, width: 62, height: 42, speed: 140, hardness: 4, cargo: 440,
    light: 202, drillSpeed: 3.5, driveEnergy: 1.8, cutEnergy: 3.3, batteryTier: 2, diagonal: true, color: '#d78559',
    description: 'A braced mining rig with an articulated cutter for diagonal tunnels.',
  },
  industrial: {
    id: 'industrial', name: 'Rockjaw', cost: 3_500_000, research: 10, width: 72, height: 52, speed: 150, hardness: 5, cargo: 900,
    light: 234, drillSpeed: 4.1, driveEnergy: 2.2, cutEnergy: 4.7, batteryTier: 2, diagonal: true, color: '#75a9a0',
    description: 'A wide industrial cutter for service tunnels through titanium strata.',
  },
  tunnel_borer: {
    id: 'tunnel_borer', name: 'Tunnel Borer', cost: 6_800_000, research: 15, width: 94, height: 49, speed: 146,
    hardness: 6, cargo: 1250, light: 242, drillSpeed: 4.7, driveEnergy: 3.2, cutEnergy: 7.4, batteryTier: 2,
    horizontalOnly: true, cutHeight: 4 * TILE, cutReach: 0.94, color: '#b8a16b',
    description: 'A broad horizontal cutting head excavates four-tile service tunnels while leaving the floor intact.',
  },
  deep: {
    id: 'deep', name: 'Industrial Excavator', cost: 12_000_000, research: 18, width: 84, height: 61, speed: 164, hardness: 7, cargo: 1650,
    light: 274, drillSpeed: 4.8, driveEnergy: 3.1, cutEnergy: 6.2, batteryTier: 2, diagonal: true, color: '#73a2ba', scanner: 'radar',
    description: 'Deep-rated floodlights and cutters for crystal fields, with mounted radar support.',
  },
  leviathan: {
    id: 'leviathan', name: 'Leviathan', cost: 50_000_000, research: 24, width: 98, height: 69, speed: 178, hardness: 8, cargo: 2900,
    light: 312, drillSpeed: 5.5, driveEnergy: 3.8, cutEnergy: 8.5, batteryTier: 3, diagonal: true, color: '#8b94cd', scanner: 'radar',
    description: 'A deep crawler with a wide cutter and an extended ore hopper for long excavation runs.',
  },
  laser_miner: {
    id: 'laser_miner', name: 'Laser Miner', cost: 125_000_000, research: 35, width: 90, height: 55, speed: 158,
    hardness: 9, cargo: 1900, light: 315, drillSpeed: 17, driveEnergy: 4.4, cutEnergy: 18.8, batteryTier: 3,
    diagonal: true, cutReach: 2.2, laser: true, color: '#8faec7',
    description: 'A long-reach pulsed laser cuts one exposed cell at a time and draws heavy battery power.',
  },
  earthbreaker: {
    id: 'earthbreaker', name: 'Worldeater', cost: 250_000_000, research: 30, width: 110, height: 77, speed: 192, hardness: 9, cargo: 4700,
    light: 350, drillSpeed: 6.4, driveEnergy: 4.9, cutEnergy: 10.8, batteryTier: 3, diagonal: true, color: '#a29ac5', scanner: 'deep',
    description: 'A cavern-scale excavation rig built for exotic formations and deep radar.',
  },
};

export const LIGHTS = {
  basic: { id: 'basic', name: 'Field Headlamp', cost: 0, research: 0, radius: 115, description: 'A small pool of light for shallow routes.' },
  improved: { id: 'improved', name: 'Survey Headlamp', cost: 90, research: 0, radius: 165, description: 'A wider beam for surveying branching tunnels.' },
  portable: { id: 'portable', name: 'Portable Work Lamp', cost: 245, research: 0, radius: 212, description: 'A bright, diffuse lamp for work underground.' },
  industrial: { id: 'industrial', name: 'Industrial Floodlight', cost: 700, research: 5, radius: 260, description: 'An industrial lamp tuned for large galleries.' },
  deep: { id: 'deep', name: 'Deep Survey Lamp', cost: 1600, research: 13, radius: 310, description: 'A regulated field lamp for long expeditions in deep rock.' },
};

export const SCANNERS = {
  detector: { id: 'detector', name: 'Mineral Detector', cost: 310, research: 0, radius: 13, resolution: 5, minimum: 1, description: 'Marks approximate metallic deposits nearby.' },
  copper_echo: {
    id: 'copper_echo', name: 'Copper Echo', cost: 440, research: 50, radius: 20, resolution: 3, minimum: 1,
    ore: MAT.COPPER, maxMarkers: 8, description: 'Marks nearby copper pockets without interference from other deposits.',
  },
  iron_trace: {
    id: 'iron_trace', name: 'Iron Trace', cost: 620, research: 55, radius: 23, resolution: 4, minimum: 1,
    ore: MAT.IRON, maxMarkers: 8, description: 'Tracks iron deposits with a longer, coarser sweep for steel production.',
  },
  portable: { id: 'portable', name: 'Geological Scanner', cost: 800, research: 5, radius: 22, resolution: 4, minimum: 1, description: 'Distinguishes metal and mineral signatures over a wider radius.' },
  advanced: { id: 'advanced', name: 'Advanced Scanner', cost: 1850, research: 12, radius: 32, resolution: 3, cavities: true, minimum: 1, description: 'Finds nearby deposits and pockets of open ground.' },
  radar: { id: 'radar', name: 'Mounted Geological Radar', cost: 3650, research: 20, radius: 48, resolution: 3, cavities: true, mounted: true, minimum: 2, description: 'A vehicle-mounted survey array for dense rock and large voids.' },
  deep: { id: 'deep', name: 'Deep Geological Radar', cost: 6800, research: 30, radius: 68, resolution: 2, cavities: true, mounted: true, minimum: 3, description: 'A deep survey array that isolates high-density mineral signatures.' },
};

const EPSILON = 0.035;
const GRAVITY = 810;
const TAU = Math.PI * 2;

export function createVehicle(id, x, y) {
  const model = VEHICLES[id];
  if (!model) return null;
  return {
    id, x, y, width: model.width, height: model.height, vx: 0, vy: 0, facing: 1, grounded: false,
    bit: defaultDrillBit(model.hardness), bitWear: 0,
    cargo: {}, active: false, work: [], trackPhase: 0, drillPhase: 0, drillDirection: 'right', drillDiagonal: false, blockReason: '',
    ...(model.laser ? { laserPhase: 0, laserOn: false, laserTarget: null } : {}),
  };
}

export function cargoCount(vehicle) {
  return Object.values(vehicle.cargo).reduce((total, count) => total + count, 0);
}

function approach(current, target, amount) {
  return current + Math.min(Math.max(target - current, -amount), amount);
}

function tileRange(start, length) {
  return [Math.floor((start + EPSILON) / TILE), Math.floor((start + length - EPSILON) / TILE)];
}

function solidBox(world, x, y, width, height) {
  const [left, right] = tileRange(x, width);
  const [top, bottom] = tileRange(y, height);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (world.isSolid(tx, ty)) return true;
    }
  }
  return false;
}

// Sweep only the newly crossed strips, clipping the chassis precisely to a tile face.
function moveAxis(vehicle, world, axis, distance) {
  if (distance === 0) return false;
  const vertical = axis === 'y';
  const start = vehicle[axis];
  const extent = vertical ? vehicle.height : vehicle.width;
  const across = vertical ? vehicle.x : vehicle.y;
  const acrossExtent = vertical ? vehicle.width : vehicle.height;
  const [first, last] = tileRange(across, acrossExtent);
  const direction = Math.sign(distance);
  const edge = direction > 0 ? extent : 0;
  let strip = Math.floor((start + edge - direction * EPSILON) / TILE) + direction;
  const endStrip = Math.floor((start + edge + distance - direction * EPSILON) / TILE);

  while ((strip - endStrip) * direction <= 0) {
    for (let lane = first; lane <= last; lane++) {
      const tx = vertical ? lane : strip;
      const ty = vertical ? strip : lane;
      const deck = vertical && direction > 0 && isPlatform(world.get(tx, ty));
      if (world.isSolid(tx, ty) || deck) {
        vehicle[axis] = (strip + Number(direction < 0)) * TILE - edge;
        return true;
      }
    }
    strip += direction;
  }

  vehicle[axis] += distance;
  return false;
}

function cuttingFace(vehicle, model, world, drillDirection) {
  const vertical = drillDirection === 'down';
  const direction = drillDirection === 'left' ? -1 : 1;
  const front = vertical ? vehicle.y + vehicle.height : vehicle.x + (direction > 0 ? vehicle.width : 0);
  const face = front + direction * TILE * (model.cutReach ?? 0.64);
  const firstStrip = Math.floor((front + direction * EPSILON) / TILE);
  const lastStrip = Math.floor(face / TILE);
  // The head reaches above the one-tile Mini chassis, leaving a service passage a miner can walk through.
  const cutHeight = Math.max(vehicle.height, model.cutHeight ?? TILE * 1.5);
  const [first, last] = vertical ? tileRange(vehicle.x, vehicle.width)
    : tileRange(vehicle.y + vehicle.height - cutHeight, cutHeight);
  const cells = [];
  for (let lane = first; lane <= last; lane++) {
    for (let strip = firstStrip; (strip - lastStrip) * direction <= 0; strip += direction) {
      const tx = vertical ? lane : strip;
      const ty = vertical ? strip : lane;
      const materialId = world.get(tx, ty);
      if (!world.isSolid(tx, ty) && !(vertical && isPlatform(materialId))) continue;
      cells.push({ tx, ty, materialId });
      break;
    }
  }
  return cells;
}

function setBlockReason(vehicle, reason, hooks) {
  if (reason && reason !== vehicle.blockReason) hooks.onBlocked?.(reason);
  vehicle.blockReason = reason;
}

function prioritizeLaserFace(face, vehicle) {
  const down = vehicle.drillDirection === 'down';
  const forward = !down || vehicle.drillDiagonal;
  const x = vehicle.x + vehicle.width * (forward ? Number(vehicle.facing > 0) : 0.5);
  const y = vehicle.y + vehicle.height * (down ? 1 : 0.5);
  const previous = vehicle.work[0];
  const distance = cell => {
    if (previous?.tx === cell.tx && previous?.ty === cell.ty && previous.materialId === cell.materialId) return -1;
    return Math.hypot((cell.tx + 0.5) * TILE - x, (cell.ty + 0.5) * TILE - y);
  };
  face.sort((a, b) => distance(a) - distance(b));
}

function cut(vehicle, model, world, dt, hooks) {
  const face = cuttingFace(vehicle, model, world, vehicle.drillDirection);
  if (vehicle.drillDiagonal) {
    const side = cuttingFace(vehicle, model, world, vehicle.facing < 0 ? 'left' : 'right');
    for (const cell of side) {
      if (!face.some(({ tx, ty }) => tx === cell.tx && ty === cell.ty)) face.push(cell);
    }
  }
  if (model.laser) prioritizeLaserFace(face, vehicle);
  const next = [];
  const bit = DRILL_BITS[vehicle.bit];
  let loaded = cargoCount(vehicle);
  let reason = '';

  for (const cell of face) {
    const { tx, ty, materialId } = cell;
    if (hooks.canCut && !hooks.canCut(tx, ty)) {
      reason ||= 'protected';
      continue;
    }
    const material = MATERIALS[materialId];
    if (!material || material.hardness > model.hardness) {
      reason ||= 'hardness';
      continue;
    }
    if (material.hardness > bit.hardness) {
      reason ||= 'bit-hardness';
      continue;
    }
    const resource = material.resource === undefined ? material.key : material.resource;
    if (resource && loaded >= model.cargo) {
      reason ||= 'cargo';
      continue;
    }
    const previous = vehicle.work.find(entry => entry.tx === tx && entry.ty === ty && entry.materialId === materialId)?.progress ?? 0;
    if (model.laser) {
      vehicle.laserTarget = { ...cell, progress: previous };
      if (!vehicle.laserOn) {
        if (previous > 0) next.push(vehicle.laserTarget);
        break;
      }
    }
    const remaining = 1 - previous;
    const progress = advanceDrillBit(vehicle, material.hardness, Math.min(remaining, dt * model.drillSpeed / material.time));
    if (progress <= 0) {
      reason ||= 'bit';
      continue;
    }
    if (model.laser) vehicle.laserTarget.progress = previous + progress;
    if (progress < remaining) {
      next.push({ ...cell, progress: previous + progress });
      if (model.laser) break;
      continue;
    }
    if (!world.set(tx, ty, AIR)) {
      reason ||= 'protected';
      continue;
    }
    if (resource) {
      vehicle.cargo[resource] = (vehicle.cargo[resource] ?? 0) + 1;
      loaded++;
    }
    hooks.onBreak?.(tx, ty, materialId, 1);
    if (model.laser) break;
  }

  vehicle.work = next;
  setBlockReason(vehicle, reason, hooks);
  return face.length > 0;
}

function updateChassis(vehicle, model, input, dt, world, hooks) {
  const requestedSteer = Math.max(-1, Math.min(1, input.x || 0));
  const requestedCut = Boolean(input.mine);
  const readyCut = requestedCut && drillBitRemaining(vehicle) > 0;
  const requestedDescent = readyCut && !model.horizontalOnly && input.y > 0.2;
  const energyRate = (requestedSteer || requestedDescent ? model.driveEnergy : 0) + (readyCut ? model.cutEnergy : 0);
  const powered = energyRate === 0 || !hooks.useEnergy || hooks.useEnergy(energyRate * dt);
  const steer = powered ? requestedSteer : 0;
  const descending = powered && requestedDescent;
  vehicle.active = powered && readyCut;
  if (model.laser) {
    vehicle.laserTarget = null;
    vehicle.laserOn = vehicle.active && vehicle.laserPhase < 0.62;
    vehicle.laserPhase = vehicle.active ? (vehicle.laserPhase + dt / 0.125) % 1 : 0;
  }
  if (steer) vehicle.facing = Math.sign(steer);
  vehicle.drillDiagonal = Boolean(descending && model.diagonal && Math.abs(steer) > 0.2);
  vehicle.drillDirection = descending ? 'down' : vehicle.facing < 0 ? 'left' : 'right';
  if (!vehicle.active) {
    vehicle.work = [];
    setBlockReason(vehicle, powered ? (requestedCut ? 'bit' : '') : 'energy', hooks);
  }
  const cutting = vehicle.active && cut(vehicle, model, world, dt, hooks);
  const feedFactor = cutting ? 0.3 : 0.62;
  const driveFactor = cutting ? 0.35 : vehicle.active ? 0.68 : 1;
  const horizontalSpeed = model.speed * (vehicle.drillDiagonal ? feedFactor : descending ? 0.21 : driveFactor);
  const lastX = vehicle.x;
  const lastY = vehicle.y;

  vehicle.vx = powered ? approach(vehicle.vx, steer * horizontalSpeed, dt * (cutting ? 520 : 780)) : 0;
  climbRamp(world, vehicle, vehicle.x + vehicle.vx * dt);
  if (moveAxis(vehicle, world, 'x', vehicle.vx * dt)) {
    vehicle.vx = 0;
    const nextX = vehicle.x + vehicle.facing * 3;
    const upperY = vehicle.y - TILE - 1;
    if (vehicle.grounded && !vehicle.active && steer && !solidBox(world, nextX, upperY, vehicle.width, vehicle.height)) {
      vehicle.vy = -218;
      vehicle.grounded = false;
    }
  }

  if (descending) {
    vehicle.vy = approach(vehicle.vy, model.speed * feedFactor, 1000 * dt);
  } else {
    vehicle.vy = Math.min(430, vehicle.vy + GRAVITY * dt);
  }
  const down = vehicle.vy >= 0;
  const ramp = down ? rampSurface(world, vehicle.x, vehicle.width, vehicle.y + vehicle.height, 0,
    vehicle.vy * dt + (vehicle.grounded ? Math.abs(vehicle.vx) * dt : 0)) : Infinity;
  const deck = down ? world.floor?.(vehicle.x, vehicle.x + vehicle.width, vehicle.y + vehicle.height,
    vehicle.y + vehicle.height + vehicle.vy * dt) : null;
  const surface = Math.min(ramp, deck ?? Infinity);
  let hit = moveAxis(vehicle, world, 'y', vehicle.vy * dt);
  if (Number.isFinite(surface) && (!hit || surface <= vehicle.y + vehicle.height)) {
    vehicle.y = surface - vehicle.height;
    hit = true;
  }
  vehicle.grounded = hit && down;
  if (hit) vehicle.vy = 0;

  const traveled = Math.hypot(vehicle.x - lastX, vehicle.y - lastY);
  vehicle.trackPhase = (vehicle.trackPhase + traveled * 0.38 + Number(cutting) * dt * 13) % TAU;
  if (vehicle.active) vehicle.drillPhase = (vehicle.drillPhase + dt * (cutting ? 28 : 19)) % TAU;
}

export function stepVehicle(vehicle, input, dt, world, hooks = {}) {
  const model = VEHICLES[vehicle.id];
  if (!model || !Number.isFinite(dt) || dt <= 0) return;
  // Frame stalls never become a single large movement or excavation step.
  const elapsed = Math.min(dt, 0.05);
  const passes = Math.ceil(elapsed * 120);
  for (let i = 0; i < passes; i++) updateChassis(vehicle, model, input, elapsed / passes, world, hooks);
  const work = vehicle.work[0];
  if (work && (!model.laser || vehicle.laserOn)) hooks.onWork?.(work.tx, work.ty, work.materialId, work.progress);
}

const SIGNATURES = {
  [MAT.COPPER]: ['metal', '#e99863'], [MAT.IRON]: ['metal', '#d2ad97'], [MAT.SILVER]: ['metal', '#b8c5d6'],
  [MAT.GOLD]: ['metal', '#fac868'], [MAT.TITANIUM]: ['metal', '#91bcd5'], [MAT.PLATINUM]: ['metal', '#d2dce8'],
  [MAT.QUARTZ]: ['crystal', '#dccbdc'], [MAT.CRYSTAL]: ['crystal', '#ba9fed'], [MAT.EXOTIC]: ['exotic', '#e9a1d2'],
};

function addMarker(markers, scan, tx, ty, kind, color, distance) {
  const cellX = Math.floor(tx / scan.resolution);
  const cellY = Math.floor(ty / scan.resolution);
  const key = `${cellX},${cellY},${kind}`;
  const previous = markers.get(key);
  if (previous && previous.distance <= distance) return;
  const certainty = Math.min(1, Math.max(0.25, 1 - distance / (scan.radius * 1.25)) + (scan.certaintyBonus ?? 0));
  markers.set(key, {
    tx: cellX * scan.resolution + scan.resolution / 2,
    ty: cellY * scan.resolution + scan.resolution / 2,
    kind, category: kind, color, certainty, distance,
  });
}

/** Survey from a world-pixel position and return approximate signals in tile coordinates. */
export function scanWorld(world, px, py, scannerId, { calibrated = false } = {}) {
  const scanner = SCANNERS[scannerId];
  if (!scanner) return [];
  const scan = calibrated && scanner.ore !== undefined
    ? { ...scanner, resolution: scanner.resolution - 1, certaintyBonus: 0.08 }
    : scanner;
  const centerX = Math.floor(px / TILE);
  const centerY = Math.floor(py / TILE);
  const basic = scannerId === 'detector';
  const markers = new Map();
  for (let y = -scan.radius; y <= scan.radius; y++) {
    for (let x = -scan.radius; x <= scan.radius; x++) {
      const distance = Math.hypot(x, y);
      if (distance < 3 || distance > scan.radius) continue;
      const tx = centerX + x;
      const ty = centerY + y;
      const id = world.get(tx, ty);
      if (scan.ore !== undefined && id !== scan.ore) continue;
      const profile = ORE_PROFILES[id];
      const category = profile?.kind === 'gem' ? 'crystal' : profile?.group === 'endgame' ? 'exotic' : profile?.kind;
      const signature = SIGNATURES[id] ?? (profile && [category, MATERIALS[id].accent]);
      if (signature && (!basic || signature[0] === 'metal') && MATERIALS[id].hardness >= scan.minimum) {
        addMarker(markers, scan, tx, ty, signature[0], basic ? '#e5c074' : signature[1], distance);
      } else if (scan.cavities && id === AIR && ty > world.surfaceY(tx) + 5 && world.isSolid(tx, ty + 1)) {
        addMarker(markers, scan, tx, ty, 'void', '#8ccacc', distance);
      }
    }
  }
  return [...markers.values()].sort((a, b) => a.distance - b.distance).slice(0, scan.maxMarkers ?? 40);
}
