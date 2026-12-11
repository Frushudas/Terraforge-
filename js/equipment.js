import { AIR, MAT, MATERIALS, TILE } from './world.js';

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

export const VEHICLES = {
  mini: {
    id: 'mini', name: 'Mini Muncher', cost: 180, research: 0, width: 42, height: 23, speed: 112, hardness: 2, cargo: 60,
    light: 140, drillSpeed: 2.2, color: '#dfa954',
    description: 'A compact crawler with a two-direction cutter and a small ore hopper.',
  },
  muncher: {
    id: 'muncher', name: 'Muncher', cost: 440, research: 0, width: 52, height: 32, speed: 118, hardness: 3, cargo: 130,
    light: 167, drillSpeed: 2.7, color: '#cf9050',
    description: 'A taller crawler for garage-sized drives, with a quartz-rated cutter.',
  },
  heavy: {
    id: 'heavy', name: 'Heavy Muncher', cost: 1010, research: 0, width: 62, height: 42, speed: 125, hardness: 4, cargo: 250,
    light: 193, drillSpeed: 3.2, color: '#d78559',
    description: 'A heavily braced frame and large hopper for working long gold-bearing drives.',
  },
  industrial: {
    id: 'industrial', name: 'Industrial Excavator', cost: 2100, research: 10, width: 72, height: 52, speed: 130, hardness: 5, cargo: 440,
    light: 220, drillSpeed: 3.7, color: '#75a9a0',
    description: 'A wide industrial cutter that carves service tunnels through titanium strata.',
  },
  deep: {
    id: 'deep', name: 'Deep Excavator', cost: 4450, research: 18, width: 84, height: 61, speed: 134, hardness: 7, cargo: 720,
    light: 260, drillSpeed: 4.2, color: '#73a2ba', scanner: 'radar',
    description: 'Deep-rated floodlights and cutters for crystal fields. Supports mounted radar.',
  },
  earthbreaker: {
    id: 'earthbreaker', name: 'Earthbreaker', cost: 9100, research: 30, width: 110, height: 77, speed: 140, hardness: 8, cargo: 1200,
    light: 300, drillSpeed: 4.9, color: '#a29ac5', scanner: 'deep',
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
    cargo: {}, active: false, work: [], trackPhase: 0, drillPhase: 0, drillDirection: 'right', blockReason: '',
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
      const deck = vertical && direction > 0 && world.get(tx, ty) === MAT.PLATFORM;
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

function cuttingFace(vehicle, world, drillDirection) {
  const vertical = drillDirection === 'down';
  const direction = drillDirection === 'left' ? -1 : 1;
  const front = vertical ? vehicle.y + vehicle.height : vehicle.x + (direction > 0 ? vehicle.width : 0);
  const face = front + direction * TILE * 0.64;
  const firstStrip = Math.floor((front + direction * EPSILON) / TILE);
  const lastStrip = Math.floor(face / TILE);
  // The head reaches above the one-tile Mini chassis, leaving a service passage a miner can walk through.
  const cutHeight = Math.max(vehicle.height, TILE * 1.5);
  const [first, last] = vertical ? tileRange(vehicle.x, vehicle.width)
    : tileRange(vehicle.y + vehicle.height - cutHeight, cutHeight);
  const cells = [];
  for (let lane = first; lane <= last; lane++) {
    for (let strip = firstStrip; (strip - lastStrip) * direction <= 0; strip += direction) {
      const tx = vertical ? lane : strip;
      const ty = vertical ? strip : lane;
      const materialId = world.get(tx, ty);
      if (!world.isSolid(tx, ty) && !(vertical && materialId === MAT.PLATFORM)) continue;
      cells.push({ tx, ty, materialId });
      break;
    }
  }
  return cells;
}

function cut(vehicle, model, world, dt, hooks) {
  const face = cuttingFace(vehicle, world, vehicle.drillDirection);
  const next = [];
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
    const resource = material.resource === undefined ? material.key : material.resource;
    if (resource && loaded >= model.cargo) {
      reason ||= 'cargo';
      continue;
    }
    const previous = vehicle.work.find(entry => entry.tx === tx && entry.ty === ty && entry.materialId === materialId);
    const progress = (previous?.progress ?? 0) + dt * model.drillSpeed / material.time;
    if (progress < 1) {
      next.push({ ...cell, progress });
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
  }

  vehicle.work = next;
  if (reason && reason !== vehicle.blockReason) hooks.onBlocked?.(reason);
  vehicle.blockReason = reason;
  return face.length > 0;
}

function updateChassis(vehicle, model, input, dt, world, hooks) {
  const steer = Math.max(-1, Math.min(1, input.x || 0));
  if (steer) vehicle.facing = Math.sign(steer);
  const descending = vehicle.active && input.y > 0.2;
  vehicle.drillDirection = descending ? 'down' : vehicle.facing < 0 ? 'left' : 'right';
  const cutting = vehicle.active && cut(vehicle, model, world, dt, hooks);
  const horizontalSpeed = model.speed * (descending ? 0.21 : cutting ? 0.35 : vehicle.active ? 0.68 : 1);
  const lastX = vehicle.x;
  const lastY = vehicle.y;

  vehicle.vx = approach(vehicle.vx, steer * horizontalSpeed, dt * (cutting ? 520 : 780));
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
    const feed = model.speed * (cutting ? 0.3 : 0.62);
    vehicle.vy = approach(vehicle.vy, feed, 1000 * dt);
  } else {
    vehicle.vy = Math.min(430, vehicle.vy + GRAVITY * dt);
  }
  const down = vehicle.vy >= 0;
  const hit = moveAxis(vehicle, world, 'y', vehicle.vy * dt);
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
  vehicle.active = Boolean(input.mine);
  if (!vehicle.active) {
    vehicle.work = [];
    vehicle.blockReason = '';
  }
  for (let i = 0; i < passes; i++) updateChassis(vehicle, model, input, elapsed / passes, world, hooks);
  const work = vehicle.work[0];
  if (work) hooks.onWork?.(work.tx, work.ty, work.materialId, work.progress);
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
  const certainty = Math.max(0.25, 1 - distance / (scan.radius * 1.25));
  markers.set(key, {
    tx: cellX * scan.resolution + scan.resolution / 2,
    ty: cellY * scan.resolution + scan.resolution / 2,
    kind, category: kind, color, certainty, distance,
  });
}

export function scanWorld(world, px, py, scannerId) {
  const scan = SCANNERS[scannerId];
  if (!scan) return [];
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
      const signature = SIGNATURES[id];
      if (signature && (!basic || signature[0] === 'metal') && MATERIALS[id].hardness >= scan.minimum) {
        addMarker(markers, scan, tx, ty, signature[0], basic ? '#e5c074' : signature[1], distance);
      } else if (scan.cavities && id === AIR && ty > world.surfaceY(tx) + 5 && world.isSolid(tx, ty + 1)) {
        addMarker(markers, scan, tx, ty, 'void', '#8ccacc', distance);
      }
    }
  }
  return [...markers.values()].sort((a, b) => a.distance - b.distance).slice(0, 40);
}
