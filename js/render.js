import { TILE, MAT, MATERIALS } from './world.js';
import { BUILD, droneFlight, resourceInfo } from './industry.js';
import { VEHICLES } from './equipment.js';
import { BATTERIES, CABLES } from './power.js';

const ROTATION = Math.PI * 2;

const SHOP_COLORS = {
  rustwater: {
    outfitter: { wall: '#aa5747', shadow: '#713c34', roof: '#aa5747', trim: '#f0cb8e' },
    exchange: { wall: '#a97947', shadow: '#6b523d', roof: '#a97947', trim: '#f0d286' },
    construction: { wall: '#967855', shadow: '#634f3e', roof: '#78674e', trim: '#ead0a1' },
    machinery: { wall: '#7e8981', shadow: '#4d5e59', roof: '#567477', trim: '#d8d1a5' },
    vehicle: { wall: '#b1874b', shadow: '#675139', roof: '#9b6b46', trim: '#f1cc7d' },
    technology: { wall: '#7f989a', shadow: '#4f686e', roof: '#536f80', trim: '#cde4cc' },
    research: { wall: '#847683', shadow: '#5e5263', roof: '#6f5c76', trim: '#ead4b0' },
  },
  highland: {
    outfitter: { wall: '#798789', shadow: '#525f64', roof: '#4e6f79', trim: '#d8d1af' },
    exchange: { wall: '#667f73', shadow: '#475f57', roof: '#49665d', trim: '#ddd4a5' },
  },
};

const EARTH_COLORS = {
  DIRT: ['#51443e', '#55463f', '#4b403c', '#615047', '#413833'],
  SAND: ['#7c6449', '#83694b', '#745d44', '#9c8155', '#65523e'],
  CLAY: ['#6c4a46', '#704c47', '#634542', '#8f5e54', '#503a37'],
  SOFT_STONE: ['#454952', '#4a4b54', '#43464d', '#595b64', '#3a3b44'],
  LIMESTONE: ['#66615b', '#6b6660', '#625d58', '#7f7970', '#514e4b'],
  GRANITE: ['#363a47', '#3d404c', '#333743', '#4a4d5c', '#262b36'],
  BASALT: ['#393744', '#3f394a', '#33343d', '#514752', '#2c2d37'],
  GNEISS: ['#494653', '#504951', '#424651', '#66606a', '#32333e'],
  SLATE: ['#313945', '#3b4150', '#343947', '#48576a', '#282c39'],
  MANTLE_ROCK: ['#483c47', '#4b3b4b', '#403642', '#664c57', '#332d37'],
  ABYSSAL_ROCK: ['#292b35', '#302e39', '#282b34', '#403d4b', '#20242d'],
  BEDROCK: ['#272c38', '#292e38', '#242b34', '#373b4a', '#1b2029'],
};

const ORE_COLORS = {
  COAL: ['#22262c', '#626b76'], COPPER: ['#bd765a', '#f0a477'],
  IRON: ['#ae7568', '#e9a98d'], SILVER: ['#9dafbc', '#d2e7ed'],
  GOLD: ['#c5a15b', '#fbe389'], QUARTZ: ['#bbb4b0', '#fae4da'],
  TITANIUM: ['#7583ac', '#a8bbfb'], PLATINUM: ['#97bdc3', '#d8fcf0'],
  CRYSTAL: ['#7d9ed9', '#a9ebe3'], EXOTIC: ['#a670be', '#ec9afa'],
};

const ORE_SHAPES = {
  clump: {
    silhouette: [[0, 3], [3, 0], [8, 1], [10, 4], [8, 9], [4, 10], [0, 8]],
    face: [[1, 3], [3, 1], [8, 2], [9, 4], [5, 6], [1, 5]],
  },
  sheet: {
    silhouette: [[0, 8], [5, 1], [10, 0], [9, 4], [4, 10], [1, 10]],
    face: [[1, 8], [6, 2], [9, 1], [8, 3], [3, 9]],
  },
  pebble: {
    silhouette: [[0, 5], [2, 1], [6, 0], [10, 3], [9, 8], [5, 10], [1, 8]],
    face: [[1, 5], [3, 2], [6, 1], [9, 4], [5, 5], [3, 6]],
  },
  needle: {
    silhouette: [[0, 8], [4, 2], [8, 0], [10, 5], [7, 9], [3, 10]],
    face: [[2, 8], [5, 3], [8, 1], [8, 5], [5, 9]],
  },
  facet: {
    silhouette: [[0, 4], [3, 0], [7, 0], [10, 4], [6, 10], [4, 10]],
    face: [[1, 4], [3, 1], [7, 1], [8, 4], [5, 8], [4, 4]],
  },
  vein: {
    silhouette: [[0, 6], [2, 4], [5, 5], [8, 0], [10, 2], [7, 8], [4, 8], [2, 10]],
    face: [[1, 6], [3, 5], [5, 6], [8, 1], [9, 2], [6, 7], [3, 7]],
  },
  prism: {
    silhouette: [[0, 4], [3, 1], [6, 0], [10, 3], [9, 7], [5, 10], [2, 9]],
    face: [[1, 4], [4, 2], [6, 1], [9, 3], [7, 5], [5, 9], [4, 5]],
  },
};

const ORE_CENTERS = [[6, 6], [17, 7], [12, 16], [20, 19], [4, 18], [11, 10]];

const ORE_FORMATIONS = {
  tin: ['sheet', 4, 7, 4],
  sulfur: ['clump', 3, 5, 6],
  zinc: ['pebble', 5, 4, 3],
  nickel: ['clump', 3, 7, 4],
  lead: ['pebble', 2, 9, 6],
  cobalt: ['vein', 3, 8, 4],
  manganese: ['needle', 4, 4, 6],
  bauxite: ['pebble', 5, 5, 4],
  tungsten: ['needle', 2, 5, 10],
  lithium: ['sheet', 3, 7, 4],
  chromium: ['sheet', 4, 6, 3],
  uranium: ['vein', 3, 6, 6],
  iridium: ['facet', 2, 5, 6],
  diamond: ['facet', 2, 8, 9],
  ruby: ['needle', 3, 5, 9],
  sapphire: ['facet', 2, 9, 7],
  emerald: ['needle', 2, 6, 10],
  osmium: ['pebble', 3, 8, 5],
  palladium: ['sheet', 3, 7, 5],
  neodymium: ['vein', 2, 9, 7],
  voidstone: ['prism', 2, 10, 9],
  aetherium: ['needle', 3, 6, 11],
  cryonite: ['facet', 2, 9, 10],
  infernium: ['vein', 2, 10, 8],
  gravitium: ['clump', 2, 10, 8],
  chronium: ['sheet', 3, 9, 6],
  frushudium: ['prism', 1, 13, 14],
};

const CRACK_PATHS = [
  [[11, 0], [10, 5], [14, 8], [11, 13], [15, 17], [13, 24]],
  [[14, 8], [19, 7], [24, 10]], [[11, 13], [7, 12], [4, 17], [0, 17]],
  [[15, 17], [20, 16], [24, 21]], [[10, 5], [4, 5], [0, 2]],
  [[4, 17], [6, 21], [4, 24]], [[19, 7], [18, 3], [20, 0]],
];

const PLACEMENT_STYLES = {
  build: { outline: '#a9d8ae', tint: 'rgba(115,188,128,.18)', opacity: .53 },
  replace: { outline: '#a7d6e5', tint: 'rgba(118,179,199,.20)', opacity: .47 },
  remove: { outline: '#f0ce84', tint: 'rgba(217,180,102,.24)', opacity: 0 },
  blocked: { outline: '#f29886', tint: 'rgba(216,102,88,.23)', opacity: .27 },
};

function hash(x, y = 0, salt = 0) {
  let value = Math.imul(x + 131, 0x85ebca6b) ^ Math.imul(y + 221, 0xc2b2ae35) ^ Math.imul(salt, 0x27d4eb2d);
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function path(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
}

function polygon(ctx, points, color) {
  path(ctx, points);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx, points, color, width = 1) {
  path(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function spriteCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

const PLATFORM_COLORS = {
  wood_platform: ['#9d754e', '#d2ab74', '#634d3d'],
  stone_platform: ['#778180', '#b4bdb2', '#515c5e'],
  steel_catwalk: ['#778889', '#b1c7bd', '#47585c'],
};

function drawDoorSprite(ctx, x, y, closed, top = true, bottom = true) {
  if (closed) {
    rect(ctx, x, y, TILE, TILE, '#4d5757');
    rect(ctx, x + 4, y, TILE - 8, TILE, '#73837f');
    if (top) {
      rect(ctx, x + 6, y + 6, TILE - 12, 5, '#394c51');
      rect(ctx, x + 7, y + 7, TILE - 14, 1, '#9fb4a6');
    }
    if (bottom) rect(ctx, x + 15, y + 14, 3, 2, '#d2b077');
  }
  rect(ctx, x, y, 3, TILE, '#526263');
  rect(ctx, x + TILE - 3, y, 3, TILE, '#526263');
  if (top) {
    rect(ctx, x, y, TILE, 3, '#627170');
    rect(ctx, x + 1, y + 1, TILE - 2, 1, '#9fae9c');
    rect(ctx, x + TILE - 3, y + 6, 2, 3, closed ? '#dcaa73' : '#a9cf9c');
  }
  if (bottom) rect(ctx, x + 1, y + TILE - 2, TILE - 2, 2, '#a28f71');
}

function drawConstructionSprite(ctx, key, variation) {
  const platform = PLATFORM_COLORS[key];
  if (platform) {
    const [main, edge, shadow] = platform;
    rect(ctx, 0, 0, TILE, 5, main);
    rect(ctx, 0, 0, TILE, 1, edge);
    rect(ctx, 0, 4, TILE, 2, shadow);
    for (let x = 2; x < TILE - 1; x += key === 'steel_catwalk' ? 4 : 7) {
      rect(ctx, x, 2, 1, 2, shadow);
      rect(ctx, x + 1, 5, 1, 3, shadow);
    }
    return true;
  }

  switch (key) {
    case 'stone_block':
      rect(ctx, 0, 0, TILE, TILE, '#59605e');
      polygon(ctx, [[2, 3], [9, 1], [21, 3], [23, 11], [20, 21], [10, 23], [2, 20]], '#777d75');
      stroke(ctx, [[2, 9], [4, 4], [11, 3], [20, 5]], '#a2a094');
      stroke(ctx, [[5, 20], [12, 21], [19, 18], [21, 12]], '#5a605b', 2);
      rect(ctx, 7 + variation, 12, 6, 1, '#656d65');
      break;
    case 'concrete_block':
      rect(ctx, 0, 0, TILE, TILE, '#575e5c');
      rect(ctx, 1, 1, TILE - 2, TILE - 2, '#a3a294');
      rect(ctx, 2, 2, TILE - 4, 1, '#ccbfaa');
      rect(ctx, 22, 3, 1, TILE - 5, '#817e71');
      rect(ctx, 2, 21, TILE - 4, 1, '#827f72');
      for (let i = 0; i < 10; i++) {
        const x = 4 + Math.floor(hash(i, variation, 121) * 16);
        const y = 4 + Math.floor(hash(i, variation, 122) * 16);
        rect(ctx, x, y, 1, 1, i % 2 ? '#929387' : '#b4b1a2');
      }
      break;
    case 'steel_block':
    case 'reinforced_wall': {
      const armored = key === 'reinforced_wall';
      rect(ctx, 0, 0, TILE, TILE, '#414d53');
      rect(ctx, 2, 2, TILE - 4, TILE - 4, armored ? '#64716d' : '#687e86');
      rect(ctx, 2, 2, TILE - 4, 1, '#aab6ad');
      rect(ctx, 21, 3, 1, TILE - 6, '#526267');
      if (armored) {
        stroke(ctx, [[4, 4], [20, 20]], '#435050', 4);
        stroke(ctx, [[4, 20], [20, 4]], '#435050', 4);
        rect(ctx, 9, 9, 6, 6, '#887854');
        rect(ctx, 10, 10, 4, 1, '#c2a678');
      } else {
        polygon(ctx, [[3, 12], [12, 3], [19, 3], [3, 19]], 'rgba(177,190,180,.21)');
      }
      for (const [x, y] of [[4, 4], [18, 4], [4, 18], [18, 18]]) {
        rect(ctx, x, y, 2, 2, '#b6b9a2');
      }
      break;
    }
    case 'glass_block':
      rect(ctx, 0, 0, TILE, TILE, 'rgba(104,161,167,.2)');
      rect(ctx, 0, 0, TILE, 2, '#94b8b2');
      rect(ctx, 0, 2, 1, TILE - 3, '#83a7a5');
      rect(ctx, TILE - 2, 2, 2, TILE - 3, '#5e7d83');
      rect(ctx, 0, TILE - 2, TILE, 2, '#687e84');
      polygon(ctx, [[2, 10], [10, 2], [15, 2], [2, 15]], 'rgba(188,220,210,.32)');
      polygon(ctx, [[10, 21], [21, 10], [21, 12], [12, 21]], 'rgba(193,221,214,.32)');
      break;
    case 'industrial_floor':
      rect(ctx, 0, 0, TILE, TILE, '#4d5656');
      rect(ctx, 0, 0, TILE, 5, '#87948a');
      rect(ctx, 0, 0, TILE, 1, '#c0c6ac');
      rect(ctx, 0, 5, TILE, 2, '#b2986d');
      for (let x = 2; x < TILE - 2; x += 5) {
        rect(ctx, x, 4, 2, 4, '#59584d');
        rect(ctx, x + 1, 11, 2, 8, '#687471');
      }
      rect(ctx, 0, 21, TILE, 2, '#394547');
      break;
    case 'support_beam':
      rect(ctx, 5, 0, 14, 3, '#788682');
      rect(ctx, 8, 2, 8, TILE - 4, '#536063');
      rect(ctx, 9, 2, 2, TILE - 4, '#9bae9e');
      rect(ctx, 14, 3, 2, TILE - 6, '#445253');
      rect(ctx, 5, TILE - 3, 14, 3, '#778480');
      rect(ctx, 7, 1, 2, 1, '#bbc0a5');
      rect(ctx, 15, TILE - 2, 2, 1, '#bbc0a5');
      break;
    case 'ramp_right':
    case 'ramp_left':
      ctx.save();
      if (key === 'ramp_left') {
        ctx.translate(TILE, 0);
        ctx.scale(-1, 1);
      }
      polygon(ctx, [[0, TILE], [TILE, 0], [TILE, TILE]], '#5b6969');
      polygon(ctx, [[9, 22], [21, 10], [21, 22]], '#455456');
      stroke(ctx, [[2, TILE - 1], [TILE - 1, 2]], '#c9aa74', 2);
      stroke(ctx, [[9, 21], [20, 10], [20, 21], [9, 21]], '#79867e');
      rect(ctx, 18, 16, 2, 2, '#b2a987');
      ctx.restore();
      break;
    case 'door_closed':
    case 'door_open':
      drawDoorSprite(ctx, 0, 0, key === 'door_closed');
      break;
    case 'background_wall':
      rect(ctx, 0, 0, TILE, TILE, '#3c4848');
      rect(ctx, 0, 0, TILE, 1, '#2b393b');
      rect(ctx, 0, 12, TILE, 1, '#2f3c3e');
      rect(ctx, 7, 1, 1, 11, '#334244');
      rect(ctx, 17, 13, 1, 11, '#334244');
      rect(ctx, 9, 2, 11, 1, '#4b5553');
      rect(ctx, 3, 14, 10, 1, '#4b5553');
      break;
    default:
      return false;
  }
  return true;
}

function shadeColor(color, brightness, lift = 0) {
  const hex = Number.parseInt(color.slice(1), 16);
  const channels = [16, 8, 0].map(shift => clamp(Math.round(((hex >> shift) & 255) * brightness + lift), 0, 255));
  return `rgb(${channels.join(',')})`;
}

function drawOreDeposit(ctx, material, profile, seed, variation) {
  const [shape, count, baseWidth, baseHeight] = profile;
  const { silhouette, face } = ORE_SHAPES[shape];
  const { accent, color } = material;
  const shadow = shadeColor(color, .64);
  const darkFace = shadeColor(accent, .66);
  const glint = shadeColor(accent, .87, 43);
  const faceCenter = face.reduce(([x, y], [px, py]) => [x + px / face.length, y + py / face.length], [0, 0]);
  for (let i = 0; i < count; i++) {
    const [centerX, centerY] = ORE_CENTERS[(i + variation) % ORE_CENTERS.length];
    const width = baseWidth + Math.floor(hash(i, 11, seed) * 3);
    const height = baseHeight + Math.floor(hash(i, 12, seed) * 2);
    const x = Math.round(clamp(centerX - width / 2 + hash(i, 13, seed) * 3 - 1, 1, TILE - width - 2));
    const y = Math.round(clamp(centerY - height / 2 + hash(i, 14, seed) * 3 - 1, 1, TILE - height - 2));
    const flip = hash(i, 15, seed) < .5;
    const scale = ([px, py]) => [x + width * (flip ? 10 - px : px) / 10, y + height * py / 10];
    polygon(ctx, silhouette.map(point => {
      const [px, py] = scale(point);
      return [px + 1, py + 1];
    }), shadow);
    polygon(ctx, silhouette.map(scale), darkFace);
    polygon(ctx, face.map(scale), accent);
    const [accentX, accentY] = scale(faceCenter);
    rect(ctx, Math.floor(accentX), Math.floor(accentY), 1, 1, accent);
    if (height >= 7) {
      const [glintX, glintY] = scale(face[1]);
      rect(ctx, Math.round(glintX), Math.round(glintY), 1, 1, glint);
    }
  }
}

function makeTerrainSprite(id, variation) {
  const canvas = spriteCanvas(TILE);
  const ctx = canvas.getContext('2d');
  const material = MATERIALS[id];
  if (drawConstructionSprite(ctx, material?.key, variation)) return canvas;
  const key = material?.key?.toUpperCase().replace(/-/g, '_');
  const ore = ORE_COLORS[key];
  const profile = ORE_FORMATIONS[material?.key];
  const palette = profile ? [.93, 1, .9, 1.16, .79].map(brightness => shadeColor(material.color, brightness))
    : EARTH_COLORS[key] ?? (ore ? EARTH_COLORS.SOFT_STONE : EARTH_COLORS.DIRT);
  const rock = profile || ore || (EARTH_COLORS[key] && key !== 'DIRT' && key !== 'SAND' && key !== 'CLAY');
  const fill = palette[variation % 3];
  const seed = id * 16 + variation;
  rect(ctx, 0, 0, TILE, TILE, fill);

  if (key === 'BRICK') {
    rect(ctx, 0, 0, TILE, TILE, '#352f31');
    const bricks = ['#79574a', '#8b6551', '#715248'];
    for (let r = 0; r < 3; r++) {
      for (let x = (r % 2) * 7 - 14; x < TILE; x += 14) {
        rect(ctx, x, r * 8, 13, 7, bricks[Math.floor(hash(x, r, seed) * 3)]);
        rect(ctx, x, r * 8, 13, 1, '#a2785c');
      }
    }
    return canvas;
  }
  if (rock) {
    const skew = Math.floor(hash(2, 1, seed) * 6);
    polygon(ctx, [[0, 6 + skew], [7, 2], [14, 4], [19, 2], [24, 4], [24, 9], [19, 7], [14, 9], [6, 7], [0, 11 + skew]], palette[3]);
    polygon(ctx, [[0, 17], [6, 15], [12, 19], [19, 13 + skew], [24, 16 + skew], [24, 21 + skew], [18, 19], [13, 23], [6, 18], [0, 22]], palette[4]);
  }
  for (let i = 0; i < (rock ? 7 : 12); i++) {
    const x = Math.floor(hash(i, 2, seed) * 23);
    const y = Math.floor(hash(i, 3, seed) * 23);
    const width = 1 + Math.floor(hash(i, 4, seed) * (rock ? 5 : 3));
    rect(ctx, x, y, width, i % 4 === 0 ? 2 : 1, i % 3 === 0 ? palette[3] : palette[4]);
  }
  if (profile) {
    drawOreDeposit(ctx, material, profile, seed, variation);
  } else if (ore) {
    for (let i = 0; i < 3 + variation % 2; i++) {
      const x = 4 + Math.floor(hash(i, 5, seed) * 17);
      const y = 3 + Math.floor(hash(i, 6, seed) * 18);
      const width = 2 + Math.floor(hash(i, 7, seed) * 4);
      const height = 2 + Math.floor(hash(i, 8, seed) * 4);
      polygon(ctx, [[x - 2, y], [x, y - 2], [x + width - 1, y - 2], [x + width, y], [x + width, y + height], [x + 1, y + height + 1]], palette[4]);
      polygon(ctx, [[x - 1, y], [x + 1, y - 1], [x + width - 1, y], [x + width - 1, y + height - 1], [x + 1, y + height]], ore[0]);
      rect(ctx, x + 1, y, Math.max(1, width - 2), 1, ore[1]);
      rect(ctx, x, y + 1, 1, 1, ore[1]);
    }
  }
  return canvas;
}

function makeVoidSprite(variation) {
  const canvas = spriteCanvas(TILE);
  const ctx = canvas.getContext('2d');
  const colors = ['#26292f', '#2a2a31', '#272a31', '#2b2c33'];
  rect(ctx, 0, 0, TILE, TILE, colors[variation]);
  for (let i = 0; i < 7; i++) {
    const x = Math.floor(hash(i, 9, variation) * 22);
    const y = Math.floor(hash(i, 10, variation) * 23);
    rect(ctx, x, y, 1 + i % 4, 1, i % 2 ? '#303038' : '#21242a');
  }
  return canvas;
}

function pine(ctx, x, y, height, color, light) {
  const w = height * 0.32;
  rect(ctx, x - Math.max(1, height / 30), y - height * 0.32, Math.max(2, height / 15), height * 0.32, color);
  polygon(ctx, [[x, y - height], [x + w * .5, y - height * .63], [x + w * .31, y - height * .68], [x + w * .72, y - height * .44], [x + w * .48, y - height * .47], [x + w, y - height * .16], [x - w, y - height * .16], [x - w * .53, y - height * .46], [x - w * .75, y - height * .42], [x - w * .33, y - height * .69], [x - w * .51, y - height * .64]], color);
  if (!light) return;
  polygon(ctx, [[x - 1, y - height + 5], [x - w * .35, y - height * .66], [x - w * .18, y - height * .68], [x - w * .61, y - height * .44], [x - w * .36, y - height * .5], [x - w * .81, y - height * .2], [x - w * .14, y - height * .23], [x + w * .18, y - height * .4], [x + w * .05, y - height * .66]], light);
}

function ridge(ctx, width, horizon, shift, spacing, heights, color, salt) {
  const first = Math.floor(shift / spacing) - 1;
  const last = Math.ceil((width + shift) / spacing) + 1;
  const points = [[-spacing, horizon + 48]];
  for (let i = first; i <= last; i++) {
    const x = i * spacing - shift;
    const peak = heights[0] + hash(i, 0, salt) * heights[1];
    const middle = heights[0] * .6 + hash(i, 1, salt) * heights[1] * .54;
    points.push([x, horizon - peak]);
    points.push([x + spacing * .19, horizon - peak * .92]);
    points.push([x + spacing * .43, horizon - middle]);
    points.push([x + spacing * .66, horizon - middle * .69]);
  }
  points.push([width + spacing, horizon + 48]);
  polygon(ctx, points, color);
}

function drawSky(ctx, width, height, camera, surfaceY) {
  const horizon = surfaceY - camera.y;
  if (horizon < -64) return;
  const sky = ctx.createLinearGradient(0, Math.min(-1, horizon - 335), 0, Math.max(1, horizon + 12));
  sky.addColorStop(0, '#29484d');
  sky.addColorStop(.4, '#466a69');
  sky.addColorStop(.82, '#83a095');
  sky.addColorStop(1, '#a9b5a0');
  rect(ctx, 0, 0, width, Math.min(height, horizon + 64), sky);

  const sunX = width * .73 - camera.x * .022;
  const sunY = horizon - Math.max(126, height * .26);
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 89);
  halo.addColorStop(0, 'rgba(238,222,171,.32)');
  halo.addColorStop(1, 'rgba(238,222,171,0)');
  rect(ctx, sunX - 89, sunY - 89, 178, 178, halo);
  polygon(ctx, [[-19,-12],[-12,-19],[12,-19],[19,-12],[21,0],[17,12],[10,18],[-10,18],[-17,12],[-21,0]].map(([x,y]) => [x + sunX, y + sunY]), '#ccd3b4');
  for (let i = 0; i < 12; i++) {
    const x = hash(i, 4, 47) * (width + 200) - 100 - camera.x * .031;
    const y = horizon - 112 - hash(i, 7, 43) * 132;
    const span = 15 + hash(i, 8, 40) * 90;
    rect(ctx, x, y, span, 2, 'rgba(222,221,183,.22)');
    rect(ctx, x + span * .22, y - 2, span * .56, 2, 'rgba(220,221,190,.15)');
    rect(ctx, x + span * .62, y + 3, span * .44, 1, 'rgba(220,221,190,.15)');
  }

  ridge(ctx, width, horizon, camera.x * .12, 133, [83, 75], '#667f78', 7);
  ridge(ctx, width, horizon, camera.x * .2, 174, [48, 62], '#506e68', 61);
  ridge(ctx, width, horizon, camera.x * .33, 143, [34, 30], '#405d58', 33);

  for (const layer of [{ parallax: .46, gap: 25, max: 47, color: '#42645a', y: -11 }, { parallax: .65, gap: 31, max: 56, color: '#344f49', y: 1 }]) {
    const offset = camera.x * layer.parallax;
    const first = Math.floor(offset / layer.gap) - 2;
    const last = Math.ceil((width + offset) / layer.gap) + 2;
    for (let i = first; i <= last; i++) {
      const x = i * layer.gap - offset + hash(i, 55) * layer.gap * .45;
      const h = 16 + hash(i, 218) * layer.max;
      pine(ctx, x, horizon + layer.y + hash(i, 2) * 13, h, layer.color);
    }
  }
  const haze = ctx.createLinearGradient(0, horizon - 35, 0, horizon + 18);
  haze.addColorStop(0, 'rgba(157,171,138,0)');
  haze.addColorStop(1, 'rgba(157,171,138,.25)');
  rect(ctx, 0, horizon - 35, width, 54, haze);
}

function drawSurfaceProps(ctx, world, left, right) {
  const start = Math.floor(left / TILE) - 7;
  const end = Math.ceil(right / TILE) + 7;
  for (let tx = start; tx < end; tx++) {
    const step = hash(tx, 15, 15);
    const y = world.surfaceY(tx) * TILE;
    if (world.get(tx, y / TILE) === MAT.AIR) continue;
    const x = tx * TILE;
    if ((tx < -2 || tx > 52) && tx % 4 === 0 && step > .53) {
      pine(ctx, x + 7, y, 56 + step * 29, '#283d36', '#405a43');
    }
    if (step < .46) {
      const tuft = 2 + Math.floor(hash(tx, 16, 15) * 7);
      rect(ctx, x + 5, y - tuft, 2, tuft, '#42583c');
      rect(ctx, x + 7, y - tuft - 2, 1, tuft + 2, '#57724b');
      rect(ctx, x + 8, y - tuft + 2, 3, tuft - 2, '#42583c');
      rect(ctx, x + 15, y - 3, 5, 3, '#526548');
    }
    if (step > .71) {
      rect(ctx, x + 15, y - 3, 6, 3, '#4d5446');
      rect(ctx, x + 16, y - 5, 4, 2, '#77806a');
    }
  }
}

function drawPowerline(ctx, a, b) {
  const heightA = a.y - 20;
  const heightB = b.y - 20;
  ctx.beginPath();
  ctx.moveTo(a.x + a.w - 6, heightA);
  ctx.quadraticCurveTo((a.x + a.w + b.x) * .5, Math.max(heightA, heightB) + 31, b.x + 6, heightB);
  ctx.strokeStyle = '#344b43';
  ctx.lineWidth = 1;
  ctx.stroke();
  rect(ctx, a.x + a.w - 8, heightA - 4, 4, 26, '#3c493f');
  rect(ctx, b.x + 4, heightB - 4, 4, 26, '#3c493f');
  rect(ctx, a.x + a.w - 12, heightA, 10, 2, '#49574a');
  rect(ctx, b.x + 1, heightB, 10, 2, '#49574a');
}

function windowBay(ctx, x, y, width, height, allLit = true) {
  rect(ctx, x - 3, y - 3, width + 6, height + 6, '#2b302e');
  rect(ctx, x - 2, y + height, width + 4, 2, '#9d7355');
  rect(ctx, x, y, width, height, allLit ? '#d69d64' : '#485a51');
  rect(ctx, x, y + 2, width, 3, allLit ? '#f0be7d' : '#61736a');
  if (allLit) polygon(ctx, [[x, y + height], [x, y + height * .74], [x + width * .81, y], [x + width, y], [x + width, y + height * .25], [x + width * .38, y + height]], '#e6ab72');
  rect(ctx, x + Math.floor(width / 2), y, 2, height, '#625044');
  rect(ctx, x, y + Math.floor(height / 2), width, 2, '#695344');
}

function drawShopDoor(ctx, center, bottom, wide, nearby, trim) {
  const width = wide ? 32 : 20;
  const height = wide ? 38 : 32;
  const left = Math.round(center - width / 2);
  const top = bottom - height - 2;
  rect(ctx, left - 3, top - 4, width + 6, height + 5, '#3e3931');
  rect(ctx, left, top, width, height, nearby ? '#726049' : '#564438');
  rect(ctx, left + 3, top + 3, width - 6, 12, '#745743');
  rect(ctx, left + 5, top + 5, width - 10, 8, nearby ? '#f0c27d' : '#ce9660');
  if (wide) rect(ctx, center - 1, top, 2, height, '#403b32');
  rect(ctx, wide ? center + 3 : left + width - 6, bottom - 15, 2, 2, trim);
  rect(ctx, left - 5, bottom - 3, width + 10, 2, nearby ? trim : '#908066');

  const lanternY = top - 10;
  rect(ctx, center - 4, lanternY, 8, 6, '#3d4238');
  rect(ctx, center - 2, lanternY + 1, 4, 3, nearby ? '#ffe4a8' : '#bd935b');
  if (!nearby) return;
  const glow = ctx.createRadialGradient(center, lanternY + 2, 1, center, lanternY + 2, 17);
  glow.addColorStop(0, 'rgba(255,215,146,.37)');
  glow.addColorStop(1, 'rgba(255,215,146,0)');
  rect(ctx, center - 17, lanternY - 15, 34, 34, glow);
}

function drawGarageDoor(ctx, center, bottom, nearby, trim) {
  const left = center - 38;
  const top = bottom - 51;
  rect(ctx, left - 4, top - 4, 84, 55, '#3c3a31');
  rect(ctx, left, top, 76, 51, '#343e3b');
  for (let dy = 0; dy < 46; dy += 7) {
    rect(ctx, left + 2, top + dy + 1, 72, 5, '#46504a');
    rect(ctx, left + 2, top + dy + 1, 72, 1, '#66685a');
  }
  rect(ctx, center - 4, top + 32, 8, 2, '#c6a579');
  rect(ctx, center - 6, top - 6, 12, 4, '#433f35');
  rect(ctx, center - 4, top - 5, 8, 2, nearby ? '#ffe4a8' : '#bd935b');
  for (let dy = 8; dy < 25; dy += 4) {
    rect(ctx, left - 3, bottom - dy, 3, 2, trim);
    rect(ctx, left + 76, bottom - dy, 3, 2, trim);
  }
  rect(ctx, left - 6, bottom - 3, 88, 2, nearby ? trim : '#908066');
}

function drawOreBays(ctx, x, w, center, bottom) {
  const bayWidth = Math.min(37, Math.floor(w * .24));
  for (const [left, mineral] of [[center - bayWidth - 26, '#c88c61'], [center + 26, '#b7c8b7']]) {
    windowBay(ctx, left, bottom - 42, bayWidth, 24);
    rect(ctx, left + 2, bottom - 24, bayWidth - 4, 5, '#776555');
    polygon(ctx, [[left + 6, bottom - 23], [left + 11, bottom - 32], [left + 16, bottom - 23]], mineral);
    polygon(ctx, [[left + 19, bottom - 23], [left + 23, bottom - 30], [left + 30, bottom - 23]], mineral);
    rect(ctx, left - 4, bottom - 15, bayWidth + 8, 3, '#4d493d');
  }
  rect(ctx, x + 5, bottom - 12, 4, 8, '#5e5a48');
  rect(ctx, x + w - 9, bottom - 12, 4, 8, '#5e5a48');
}

function drawShopRoof(ctx, x, y, w, exchange, highland, palette) {
  const roofTop = y - (highland ? 23 : exchange ? 8 : 13);
  const roofBottom = y + (exchange ? 9 : 11);
  const inset = highland ? Math.floor(w * .34) : exchange ? 16 : 20;
  polygon(ctx, [[x - 6, roofBottom - 2], [x + inset, roofTop], [x + w - inset, roofTop], [x + w + 6, roofBottom - 2], [x + w + 6, roofBottom + 3], [x - 6, roofBottom + 3]], '#343631');
  polygon(ctx, [[x - 3, roofBottom - 3], [x + inset, roofTop + 2], [x + w - inset, roofTop + 2], [x + w + 3, roofBottom - 3]], palette.roof);
  rect(ctx, x - 6, roofBottom + 1, w + 12, 2, '#302e28');
  rect(ctx, x - 4, roofBottom - 2, w + 8, 2, palette.trim);
  if (highland) {
    stroke(ctx, [[x + 7, roofBottom - 5], [x + inset + 3, roofTop + 5], [x + w - inset - 3, roofTop + 5], [x + w - 7, roofBottom - 5]], '#8b9b93', 1);
  }
  for (let j = x + inset + 2; j < x + w - inset; j += 12) {
    const flare = (j - x - w * .5) * (highland ? .6 : .18);
    stroke(ctx, [[j, roofTop + 2], [j + flare, roofBottom - 3]], palette.shadow, 2);
  }

  const chimney = Math.floor(x + w * (highland ? .68 : .78));
  const chimneyY = highland ? roofTop - 18 : roofTop - 15;
  const chimneyHeight = highland ? 31 : 16;
  rect(ctx, chimney, chimneyY, 7, chimneyHeight, '#49483c');
  rect(ctx, chimney + 1, chimneyY + 1, 3, chimneyHeight - 1, '#7b6e54');
  rect(ctx, chimney - 1, chimneyY - 1, 9, 3, '#424238');
}

function drawShop(ctx, shop, nearby) {
  const { x, y, w, h, type, doorX } = shop;
  const exchange = type === 'exchange';
  const garage = type === 'vehicle';
  const highland = shop.district === 'Highland Junction';
  const palette = (highland ? SHOP_COLORS.highland[type] : null) ?? SHOP_COLORS.rustwater[type];
  const { wall, shadow, trim } = palette;
  const bottom = y + h;
  const courseHeight = highland ? 10 : 7;
  const courseLength = highland ? 25 : 19;

  rect(ctx, x - 7, bottom - 3, w + 14, 4, '#323832');
  rect(ctx, x, y, w, h, '#302f2c');
  rect(ctx, x + 3, y + 3, w - 6, h - 4, wall);
  rect(ctx, x + 3, y + 3, w - 6, 16, shadow);
  rect(ctx, x + w - 11, y + 9, 8, h - 10, shadow);
  rect(ctx, x + 3, bottom - 11, w - 6, 8, '#45443b');
  rect(ctx, x + 3, bottom - 9, w - 6, 2, '#5e5a48');
  for (let dy = y + 18; dy < bottom - 8; dy += courseHeight) {
    rect(ctx, x + 4, dy, w - 8, 1, shadow);
    for (let dx = x + 7 + (dy % 3) * 5; dx < x + w - 6; dx += courseLength) {
      rect(ctx, dx, dy + 1, 1, courseHeight - 2, shadow);
      if (highland) rect(ctx, dx + 2, dy + 2, 8, 1, '#a2a69033');
    }
  }

  if (exchange) {
    drawOreBays(ctx, x, w, doorX, bottom);
  } else if (garage) {
    windowBay(ctx, x + 12, bottom - 44, 16, 20);
    windowBay(ctx, x + w - 28, bottom - 44, 16, 20);
  } else {
    const windowHeight = highland ? 28 : 19;
    windowBay(ctx, x + 18, bottom - 19 - windowHeight, highland ? 26 : 21, windowHeight);
    windowBay(ctx, x + w - (highland ? 48 : 38), bottom - 19 - windowHeight, highland ? 26 : 19, windowHeight);
    rect(ctx, x + 12, bottom - 14, 29, 3, '#4d493d');
    rect(ctx, x + w - 42, bottom - 14, 27, 3, '#4d493d');
  }
  if (garage) drawGarageDoor(ctx, doorX, bottom, nearby, trim);
  else drawShopDoor(ctx, doorX, bottom, exchange, nearby, trim);
  drawShopRoof(ctx, x, y, w, exchange || garage, highland, palette);

  const signWidth = Math.min(w - 24, shop.name.length * 6 + 22);
  const signX = Math.floor(x + (w - signWidth) / 2);
  const signY = y + 17;
  rect(ctx, signX - 2, signY - 2, signWidth + 4, 19, '#353832');
  rect(ctx, signX, signY, signWidth, 15, '#363b33');
  rect(ctx, signX, signY, signWidth, 1, trim);
  rect(ctx, signX + 3, signY + 6, 2, 2, trim);
  rect(ctx, signX + signWidth - 5, signY + 6, 2, 2, trim);
  ctx.fillStyle = trim;
  ctx.textAlign = 'center';
  ctx.font = 'bold 10px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(shop.name.toUpperCase(), x + w / 2, signY + 8, signWidth - 14);
}

function drawSurfaceSign(ctx, world, clock) {
  const x = 26;
  const bottom = world.surfaceY(Math.floor(x / TILE)) * TILE;
  rect(ctx, x + 8, bottom - 25, 4, 25, '#4c4a3b');
  rect(ctx, x + 9, bottom - 25, 1, 24, '#83694a');
  polygon(ctx, [[x, bottom - 32], [x + 20, bottom - 32], [x + 26, bottom - 27], [x + 20, bottom - 22], [x, bottom - 22]], '#363a31');
  polygon(ctx, [[x + 1, bottom - 31], [x + 19, bottom - 31], [x + 24, bottom - 27], [x + 19, bottom - 23], [x + 1, bottom - 23]], '#766147');
  rect(ctx, x + 4, bottom - 28, 12, 1, '#e1be7e');
  rect(ctx, x + 4, bottom - 26, 9, 1, '#b08b5c');

  const flagX = 162;
  const flagY = world.surfaceY(Math.floor(flagX / TILE)) * TILE;
  const wave = Math.sin(clock * 2.8) * 2;
  rect(ctx, flagX, flagY - 39, 2, 39, '#4b4d40');
  rect(ctx, flagX + 1, flagY - 39, 1, 39, '#9b8a62');
  rect(ctx, flagX - 1, flagY - 40, 4, 2, '#c0a76e');
  polygon(ctx, [[flagX + 2, flagY - 37], [flagX + 14, flagY - 36 + wave], [flagX + 24, flagY - 34], [flagX + 19, flagY - 30], [flagX + 24, flagY - 26], [flagX + 13, flagY - 27 + wave], [flagX + 2, flagY - 29]], '#9b564a');
  stroke(ctx, [[flagX + 3, flagY - 36], [flagX + 13, flagY - 35 + wave], [flagX + 22, flagY - 33]], '#c17858');
}

function drawSurfaceGrass(ctx, tx, ty, type) {
  const x = tx * TILE;
  const y = ty * TILE;
  if (type === MAT.SAND) {
    rect(ctx, x, y, TILE, 2, '#9b895e');
    rect(ctx, x, y + 2, TILE, 2, '#746049');
    return;
  }
  rect(ctx, x, y, TILE, 1, '#8d9b63');
  rect(ctx, x, y + 1, TILE, 2, '#61764c');
  rect(ctx, x, y + 3, TILE, 2, '#494f3b');
  for (let i = 0; i < 5; i++) {
    const dx = Math.floor(hash(tx, ty, i) * TILE);
    const h = Math.floor(hash(tx, i, 63) * 4) + 2;
    rect(ctx, x + dx, y + 3, 2, h, '#4a523d');
    if (h > 4) rect(ctx, x + dx, y, 1, 2, '#a3a568');
  }
}

function drawBracing(ctx, world, tx, ty, open) {
  const x = tx * TILE;
  const y = ty * TILE;
  const beam = open ? '#765f49' : '#695646';
  const edge = open ? '#baa27a' : '#a98e62';
  if (open) rect(ctx, x, y, TILE, TILE, 'rgba(117,107,79,.17)');

  if (!world.isReinforced(tx, ty - 1)) {
    rect(ctx, x, y, TILE, 3, beam);
    rect(ctx, x, y + 1, TILE, 1, edge);
  }
  if (!world.isReinforced(tx, ty + 1)) {
    rect(ctx, x, y + TILE - 3, TILE, 3, beam);
    rect(ctx, x, y + TILE - 2, TILE, 1, edge);
  }
  if (!world.isReinforced(tx - 1, ty)) {
    rect(ctx, x, y, 3, TILE, beam);
    rect(ctx, x + 1, y, 1, TILE, edge);
  }
  if (!world.isReinforced(tx + 1, ty)) {
    rect(ctx, x + TILE - 3, y, 3, TILE, beam);
    rect(ctx, x + TILE - 2, y, 1, TILE, edge);
  }

  rect(ctx, x + 2, y + 2, 4, 3, beam);
  rect(ctx, x + 3, y + 2, 2, 1, edge);
  rect(ctx, x + TILE - 6, y + TILE - 5, 4, 3, beam);
  rect(ctx, x + TILE - 5, y + TILE - 4, 2, 1, edge);
}

function drawInfrastructure(ctx, id, x, y, lights = null) {
  if (id === MAT.LADDER) {
    rect(ctx, x + 5, y, 3, 24, '#8e6949');
    rect(ctx, x + 16, y, 3, 24, '#8e6949');
    rect(ctx, x + 5, y, 1, 24, '#c09663');
    rect(ctx, x + 16, y, 1, 24, '#c09663');
    for (let i = 3; i < TILE; i += 6) {
      rect(ctx, x + 7, y + i, 11, 3, '#73543d');
      rect(ctx, x + 7, y + i, 11, 1, '#bb9365');
    }
  } else if (id === MAT.LIGHT) {
    rect(ctx, x + 10, y + 9, 5, 15, '#523b34');
    rect(ctx, x + 9, y + 7, 7, 4, '#a26545');
    rect(ctx, x + 10, y + 3, 5, 7, '#ec9c5e');
    rect(ctx, x + 11, y + 4, 3, 4, '#ffe4a3');
    lights?.push({ x: x + 12, y: y + 6, radius: 126, power: .92, warm: true });
  } else if (id === MAT.PLATFORM) {
    rect(ctx, x, y + 1, TILE, 4, '#ba9364');
    rect(ctx, x, y + 4, TILE, 2, '#73523f');
    rect(ctx, x, y, TILE, 1, '#ddba7b');
    for (let i = 0; i < TILE; i += 8) {
      rect(ctx, x + i, y + 1, 1, 3, '#765942');
      rect(ctx, x + i + 2, y + 6, 2, 3, '#65483d');
    }
  }
}

const usesInfrastructureSprite = id => id === MAT.LADDER || id === MAT.LIGHT || id === MAT.PLATFORM;

function drawDirection(ctx, x, y, dir, color) {
  const angle = dir === 2 ? -Math.PI / 2 : dir === -2 ? Math.PI / 2 : dir < 0 ? Math.PI : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  stroke(ctx, [[-3, 0], [3, 0]], color);
  stroke(ctx, [[1, -2], [4, 0], [1, 2]], color);
  ctx.restore();
}

function drawCable(ctx, link, bounds, color, weight, preview, utilization = 0) {
  if (!link.from || !link.to) return;
  const x1 = (link.from.x + .55) * TILE;
  const y1 = (link.from.y + .34) * TILE;
  const x2 = (link.to.x + .55) * TILE;
  const y2 = (link.to.y + .34) * TILE;
  const slack = Math.min(7, Math.abs(x2 - x1) / 30);
  if (Math.max(x1, x2) < bounds.left - 4 || Math.min(x1, x2) > bounds.right + 4
    || Math.max(y1, y2) + slack < bounds.top - 4 || Math.min(y1, y2) > bounds.bottom + 4) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + slack, x2, y2);
  ctx.strokeStyle = '#292b30';
  ctx.lineWidth = weight + 2;
  ctx.stroke();
  if (preview) ctx.setLineDash([6, 4]);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
  if (utilization > 0) {
    ctx.globalAlpha = .32 + .46 * clamp(utilization, 0, 1);
    ctx.setLineDash([4, 9]);
    ctx.strokeStyle = '#fff0bd';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const [x, y] of [[x1, y1], [x2, y2]]) {
    rect(ctx, x - 3, y - 3, 6, 6, '#2b3232');
    rect(ctx, x - 2, y - 2, 4, 4, color);
    if (utilization > 0) rect(ctx, x - 1, y - 1, 2, 2, '#fff0bd');
  }
  ctx.restore();
}

function drawCharger(ctx, machine, x, y, w, h, infrastructure) {
  const job = infrastructure?.charging?.find(entry => entry.x === machine.x && entry.y === machine.y);
  const cell = job && infrastructure.cell(job.cell);
  const model = cell && BATTERIES[cell.type];
  const center = x + w / 2;
  const bottom = y + h;
  const dockWidth = Math.min(30, w - 8);
  const active = machine.active;
  const lamp = active ? '#beeab1' : model ? '#dba668' : '#627573';
  rect(ctx, center - dockWidth / 2, bottom - 16, dockWidth, 10, '#394b4b');
  rect(ctx, center - dockWidth / 2 + 2, bottom - 8, dockWidth - 4, 2, '#b0bda6');
  rect(ctx, center - dockWidth / 2, bottom - 16, 2, 9, '#b4c6a9');
  rect(ctx, center + dockWidth / 2 - 2, bottom - 16, 2, 9, '#b4c6a9');
  rect(ctx, x + w - 7, y + 7, 3, 3, lamp);
  if (!model) return;
  const width = Math.min(14, dockWidth - 4);
  const bar = Math.round((width - 4) * clamp(cell.charge / model.capacity, 0, 1));
  rect(ctx, center - width / 2, bottom - 14, width, 6, '#788678');
  rect(ctx, center - width / 2 + 2, bottom - 12, width - 4, 2, '#4d5a50');
  rect(ctx, center - width / 2 + 2, bottom - 12, bar, 2, lamp);
}

function drawLiftStation(ctx, x, y, build, active) {
  const width = build.w * TILE;
  const height = build.h * TILE;
  rect(ctx, x + 1, y + 2, 4, height - 3, '#4f5c69');
  rect(ctx, x + width - 5, y + 2, 4, height - 3, '#4f5c69');
  rect(ctx, x + 3, y + 4, 1, height - 6, build.color);
  rect(ctx, x + width - 4, y + 4, 1, height - 6, build.color);
  rect(ctx, x + 2, y + 1, width - 4, 2, '#667887');
  rect(ctx, x + 2, y + height - 4, 4, 3, '#a79170');
  rect(ctx, x + width - 6, y + height - 4, 4, 3, '#a79170');
  rect(ctx, x + 5, y + 3, 4, 4, '#323d44');
  rect(ctx, x + 6, y + 4, 2, 2, active ? '#c1e39e' : '#9a8161');
}

function drawLiftRail(ctx, world, tx, x, top, bottom) {
  for (let ty = Math.floor(top / TILE); ty * TILE < bottom; ty++) {
    if (world.isSolid(tx, ty)) continue;
    const railTop = Math.max(top, ty * TILE);
    const railBottom = Math.min(bottom, (ty + 1) * TILE);
    rect(ctx, x, railTop, 3, railBottom - railTop, '#4d6170');
    rect(ctx, x + 1, railTop, 1, railBottom - railTop, '#81929f');
    const joint = ty * TILE + 8;
    if (joint >= railTop && joint + 2 < railBottom) rect(ctx, x, joint, 3, 2, '#a4aaa0');
  }
}

function drawLiftShafts(ctx, game, bounds) {
  const trip = game.transit;
  const powerStation = trip && game.factory?.at(trip.x, trip.call ? trip.toY : trip.fromY);
  for (const shaft of game.infrastructure?.shafts ?? []) {
    const build = BUILD[shaft.id];
    if (build?.kind !== 'lift') continue;
    const x = shaft.x * TILE;
    const width = build.w * TILE;
    if (x + width <= bounds.left || x >= bounds.right) continue;
    const top = Math.max(bounds.top, shaft.topY * TILE);
    const bottom = Math.min(bounds.bottom, (shaft.bottomY + build.h) * TILE);
    if (bottom > top) {
      drawLiftRail(ctx, game.world, shaft.x, x + 2, top, bottom);
      drawLiftRail(ctx, game.world, shaft.x + build.w - 1, x + width - 5, top, bottom);
    }
    const floor = shaft.floor;
    if (floor + 4 < bounds.top || floor > bounds.bottom) continue;
    rect(ctx, x, floor, width, 4, '#45535c');
    rect(ctx, x + 1, floor, width - 2, 1, build.color);
    for (let offset = 4; offset < width - 4; offset += 8) {
      rect(ctx, x + offset, floor + 2, 3, 1, '#cfb17d');
    }
    const traveling = powerStation?.id === shaft.id && trip.x === shaft.x && trip.fromY >= shaft.topY && trip.fromY <= shaft.bottomY;
    const powered = traveling && !trip.paused && powerStation.powered;
    rect(ctx, x + width - 5, floor + 2, 3, 1, powered ? '#c1e39e' : traveling ? '#ca9c64' : '#829390');
  }
}

function drawFreight(ctx, x, y, info) {
  rect(ctx, x, y + 1, 6, 5, '#263134');
  rect(ctx, x + 1, y, 4, 4, info?.accent ?? info?.color ?? '#dbb77b');
  rect(ctx, x + 2, y, 2, 1, '#eee5bd');
}

function drawCargoLift(ctx, machine, build, x, y, dir, position, item) {
  const height = build.h * TILE;
  rect(ctx, x + 3, y, 18, height, '#313c41');
  rect(ctx, x + 3, y, 2, height, build.color);
  rect(ctx, x + 19, y, 2, height, build.color);
  rect(ctx, x + 11, y + 1, 2, height - 2, '#728288');
  for (let ry = 5; ry < height - 3; ry += 7) {
    rect(ctx, x + 5, y + ry, 14, 1, '#52616b');
    rect(ctx, x + 3, y + ry, 1, 1, '#cad1ce');
    rect(ctx, x + 20, y + ry, 1, 1, '#cad1ce');
  }
  const cage = y + 3 + Math.round((height - 15) * (1 - position));
  rect(ctx, x + 5, cage, 14, 11, '#313a3e');
  rect(ctx, x + 5, cage, 14, 2, '#aeb8bf');
  rect(ctx, x + 5, cage + 8, 14, 3, build.color);
  rect(ctx, x + 6, cage + 1, 1, 9, '#95a6ad');
  rect(ctx, x + 17, cage + 1, 1, 9, '#95a6ad');
  if (item) drawFreight(ctx, x + 9, cage + 3, resourceInfo(item));
  rect(ctx, x + 8, y + 1, 2, 2, machine.active ? '#badfa7' : '#84786b');
  drawDirection(ctx, x + 22, y + height / 2, dir, '#ddd1a9');
}

function drawConveyor(ctx, machine, build, x, y, clock) {
  const vertical = Boolean(build.vertical);
  const dir = (machine.dir < 0 ? -1 : 1) * (vertical ? 2 : 1);
  const item = machine.output?.[0] ?? machine.buffer?.[0];
  const progress = machine.output?.length ? 1 : clamp(machine.progress ?? 0, 0, 1);
  const travel = dir > 0 ? progress : 1 - progress;
  if (vertical && build.h > 1) {
    drawCargoLift(ctx, machine, build, x, y, dir, travel, item);
    return;
  }
  const motion = machine.active ? clock * (10 + 3 / build.rate) : 0;
  if (vertical) {
    rect(ctx, x + 5, y, 14, TILE, '#263134');
    rect(ctx, x + 5, y, 2, TILE, build.color);
    rect(ctx, x + 17, y, 2, TILE, build.color);
    for (let i = 0; i < TILE; i += 4) {
      const offset = (i + Math.floor(motion) * -Math.sign(dir)) & 3;
      rect(ctx, x + 7, y + i + offset, 10, 1, '#485b60');
    }
    drawDirection(ctx, x + 22, y + 12, dir, '#ddd1a9');
  } else {
    for (let lane = 0; lane < build.h; lane++) {
      const track = y + lane * TILE + 16;
      rect(ctx, x, track - 1, TILE, 9, '#242c30');
      const rail = build.sort ? (lane ? '#90a9bd' : '#c6996c') : build.color;
      rect(ctx, x, track, TILE, 2, rail);
      rect(ctx, x, track + 6, TILE, 1, '#647479');
      for (let i = 0; i < TILE; i += 4) {
        const offset = (i + Math.floor(motion) * Math.sign(dir)) & 3;
        rect(ctx, x + i + offset, track + 2, 1, 4, '#576568');
      }
      drawDirection(ctx, x + 12, track + 3, dir, '#ddd1a9');
    }
    if (build.sort) {
      rect(ctx, x + 3, y + TILE, TILE - 6, 14, '#384744');
      rect(ctx, x + 4, y + TILE + 2, TILE - 8, 1, '#a7bba4');
      rect(ctx, x + 7, y + TILE + 6, 3, 4, '#c6996c');
      rect(ctx, x + 14, y + TILE + 6, 3, 4, '#90a9bd');
    }
  }
  if (!item) return;
  const info = resourceInfo(item);
  const lane = build.sort ? Number(Boolean(info?.stage)) : build.split ? (machine.lane ?? 0) : 0;
  const px = vertical ? x + 9 : x + Math.round(2 + 15 * travel);
  const py = vertical ? y + Math.round(2 + 15 * (1 - travel)) : y + 10 + lane * TILE;
  drawFreight(ctx, px, py, info);
}

function drawWarehouseSilo(ctx, machine, build, x, y, w, h) {
  const center = x + w / 2;
  const lip = y + 9;
  const scoop = y + h - 9;
  polygon(ctx, [[center - 14, lip], [center - 8, lip - 5], [center + 8, lip - 5], [center + 14, lip],
    [center + 14, scoop - 5], [center + 8, scoop], [center - 8, scoop], [center - 14, scoop - 5]], '#536467');
  rect(ctx, center - 11, lip + 1, 21, scoop - lip - 6, '#81918d');
  for (let band = lip + 4; band < scoop - 4; band += 7) {
    rect(ctx, center - 13, band, 26, 2, '#576b6d');
    rect(ctx, center - 11, band + 1, 23, 1, '#a3aba0');
  }
  const count = machine.buffer?.length ?? 0;
  const gauge = Math.ceil(16 * clamp(count / build.capacity, 0, 1));
  rect(ctx, center + 3, lip + 7, 5, 18, '#374747');
  rect(ctx, center + 4, lip + 24 - gauge, 3, gauge, gauge === 16 ? '#e2af80' : '#c1d3a8');
  rect(ctx, center - 5, scoop - 1, 10, 4, '#a0a698');
}

function drawWashingTrough(ctx, machine, x, y, width, clock) {
  const tray = x + 7;
  rect(ctx, tray, y + 7, width - 14, 11, '#354b50');
  rect(ctx, tray + 2, y + 9, width - 18, 6, machine.active ? '#548d94' : '#4a666a');
  rect(ctx, tray + 3, y + 14, width - 20, 2, '#84ab9f');
  for (let arm = 0; arm < 3; arm++) {
    const offset = arm * 9 + 3;
    rect(ctx, tray + offset, y + 4, 2, 6, '#a0b7ae');
    if (machine.active) {
      const drop = Math.floor(clock * 10 + arm * 1.7) % 4;
      rect(ctx, tray + offset + 2, y + 8 + drop, 1, 2, '#b7e5d5');
    }
  }
  const raw = machine.buffer?.[0];
  if (raw) drawFreight(ctx, machine.dir < 0 ? x + width - 13 : x + 7, y + 10, resourceInfo(raw));
}

function drawHotProcessor(ctx, machine, x, y, width, height, clock, foundry, lights) {
  const center = x + width / 2;
  const basin = y + Math.floor(height * .53);
  const pigment = machine.active ? '#c67b4e' : '#625953';
  const flow = machine.active ? '#f2b673' : '#9d8b72';
  for (const offset of foundry ? [-10, 10] : [0]) {
    const kettle = center + offset;
    polygon(ctx, [[kettle - 8, y + 9], [kettle + 8, y + 9], [kettle + 7, basin + 2],
      [kettle + 3, basin + 8], [kettle - 3, basin + 8], [kettle - 7, basin + 2]], '#444b4c');
    rect(ctx, kettle - 6, y + 9, 12, 3, '#928a79');
    rect(ctx, kettle - 5, basin - 5, 10, 7, pigment);
    if (machine.active) {
      const flameY = basin - 3 + Math.floor(Math.sin(clock * 16 + offset));
      rect(ctx, kettle - 3, flameY, 6, 3, flow);
      rect(ctx, kettle - 1, flameY - 2, 2, 4, '#eec28a');
    }
    stroke(ctx, [[kettle, basin + 6], [kettle, basin + 11], [center, basin + 11]], '#536366', 3);
  }
  rect(ctx, center - 12, basin + 11, 24, 4, '#464a48');
  const progress = clamp(machine.progress ?? 0, 0, 1);
  rect(ctx, center - 10, basin + 12, Math.round(20 * progress), 2, flow);
  const tallPipe = foundry ? 6 : 12;
  rect(ctx, x + width - 9, y + 2 - tallPipe / 3, 5, tallPipe, '#465458');
  rect(ctx, x + width - 8, y + 2 - tallPipe / 3, 2, tallPipe - 1, '#738479');
  if (machine.active) lights?.push({ x: center, y: basin, radius: 48, power: .32, warm: true });
}

function drawMaintenanceBench(ctx, machine, x, y, width, clock) {
  const center = x + width / 2;
  rect(ctx, x + 7, y + 8, width - 14, 10, '#48545f');
  rect(ctx, x + 9, y + 15, width - 18, 2, '#9ba8a7');
  if (machine.buffer?.length > 0) {
    polygon(ctx, [[x + 10, y + 13], [x + 14, y + 9], [x + 20, y + 9], [x + 17, y + 13]], '#c4b995');
    rect(ctx, x + 14, y + 10, 2, 3, '#78867f');
  }
  const swing = machine.active ? Math.round(Math.sin(clock * 10) * 4) : 0;
  stroke(ctx, [[center + 7, y + 15], [center + 9, y + 9], [center + swing, y + 8]], '#8b9b9f', 3);
  rect(ctx, center + swing - 2, y + 8, 4, 4, machine.active ? '#d2c294' : '#a9ada6');
  rect(ctx, center + swing - 1, y + 10, 2, 2, '#4e6067');
}

function drawFactoryObject(ctx, machine, build, clock, lights = null, infrastructure) {
  const x = machine.x * TILE;
  const y = machine.y * TILE;
  if (build.kind === 'belt') {
    drawConveyor(ctx, machine, build, x, y, clock);
    return;
  }
  if (build.kind === 'lift') {
    drawLiftStation(ctx, x, y, build, machine.active);
    return;
  }
  const w = build.w * TILE;
  const h = build.h * TILE;
  const top = y + 3;
  const bottom = y + h;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const working = machine.active;
  rect(ctx, x + 1, top, w - 2, h - 4, '#252d30');
  rect(ctx, x + 2, top + 2, w - 4, h - 8, build.color);
  rect(ctx, x + 4, top + 2, w - 8, 1, '#ead0a4');
  rect(ctx, x + 2, bottom - 5, w - 4, 3, '#4b5a59');
  rect(ctx, x + 4, bottom - 2, 3, 2, '#38464b');
  rect(ctx, x + w - 7, bottom - 2, 3, 2, '#38464b');
  rect(ctx, x + 4, top + 4, 2, 2, working ? '#e5c27d' : '#655e53');
  rect(ctx, x + w - 6, top + 4, 2, 2, working ? '#b0d7a2' : '#55534a');

  if (build.kind === 'drone') {
    rect(ctx, x + 7, top + 6, w - 14, h - 13, '#324349');
    rect(ctx, x + 9, top + 7, w - 18, 2, '#769591');
    rect(ctx, x + 9, bottom - 6, w - 18, 1, '#b8c5a5');
    rect(ctx, x + 7, top + 7, 3, h - 15, '#77918a');
    rect(ctx, x + w - 10, top + 7, 3, h - 15, '#77918a');
    if (machine.drone) rect(ctx, cx - 3, top + 5, 6, 2, working ? '#c1e39e' : '#bc9566');
  } else if (build.kind === 'charger') {
    drawCharger(ctx, machine, x, y, w, h, infrastructure);
  } else if (build.kind === 'miner') {
    rect(ctx, cx - 4, top - 2, 8, h - 6, '#415456');
    rect(ctx, cx - 2, top, 2, h - 7, '#899d94');
    const pitch = working ? Math.floor(clock * 21) % 4 : 0;
    polygon(ctx, [[cx - 6, bottom - 6], [cx + 6, bottom - 6], [cx + 4, bottom - 2], [cx, bottom], [cx - 4, bottom - 2]], '#697976');
    rect(ctx, cx - 3 + pitch, bottom - 6, 2, 5, '#d7ba82');
  } else if (build.kind === 'washer') {
    drawWashingTrough(ctx, machine, x, y, w, clock);
  } else if (build.kind === 'smelter' || build.kind === 'foundry') {
    drawHotProcessor(ctx, machine, x, y, w, h, clock, build.kind === 'foundry', lights);
  } else if (build.kind === 'maintenance') {
    drawMaintenanceBench(ctx, machine, x, y, w, clock);
  } else if (build.kind === 'crusher') {
    rect(ctx, cx - 7, cy - 3, 14, 11, '#2b3336');
    const jaw = working ? Math.floor(Math.sin(clock * 14) * 2) : 0;
    for (let i = 0; i < 4; i++) {
      rect(ctx, cx - 6 + i * 4, cy - 2, 2, 4 + jaw, '#c6a37a');
      rect(ctx, cx - 5 + i * 4, cy + 6 + jaw, 2, 2, '#8a8b7b');
    }
  } else if (build.kind === 'furnace') {
    rect(ctx, cx - 7, cy - 4, 14, 12, '#36383a');
    rect(ctx, cx - 5, cy - 2, 10, 8, working ? '#b25d43' : '#66534b');
    rect(ctx, x + w - 7, y, 4, 7, '#455052');
    if (working) {
      rect(ctx, cx - 3, cy - 1 + Math.floor(Math.sin(clock * 13)), 5, 6, '#ee9b56');
      rect(ctx, cx - 1, cy + 2, 2, 4, '#ffdc83');
      lights?.push({ x: cx, y: cy, radius: 42, power: .4, warm: true });
    }
  } else if (machine.id === 'storage_silo') {
    drawWarehouseSilo(ctx, machine, build, x, y, w, h);
  } else if (build.kind === 'crate') {
    rect(ctx, x + 4, top + 7, w - 8, h - 14, '#584d46');
    stroke(ctx, [[x + 4, bottom - 5], [x + w - 4, top + 6]], '#aa8564', 2);
    rect(ctx, cx - 3, cy - 2, 6, 3, '#b8a47e');
    if (machine.buffer?.length) rect(ctx, cx - 2, cy - 1, 4, 1, '#ebc57f');
  } else if (build.kind === 'generator') {
    rect(ctx, cx - 7, cy - 2, 14, 10, '#394449');
    for (let i = 0; i < 5; i++) rect(ctx, cx - 6 + i * 3, cy - 1, 1, 8, '#748484');
    rect(ctx, cx - 4, cy + 1, 8, 4, working ? '#bcb889' : '#687470');
    rect(ctx, x + w - 7, y + 1, 3, 6, '#4d5c5b');
  } else if (build.kind === 'battery') {
    const fillWidth = Math.round(12 * clamp((machine.fuel ?? 0) / build.chargeCapacity, 0, 1));
    rect(ctx, cx - 8, cy - 3, 16, 9, '#414d49');
    rect(ctx, cx - 6, cy - 1, 12, 4, '#637064');
    rect(ctx, cx - 6, cy - 1, fillWidth, 4, '#b8d195');
    rect(ctx, cx - 5, y + 1, 3, 4, '#8a725c');
    rect(ctx, cx + 2, y + 1, 3, 4, '#536063');
    if (working) {
      const supply = machine.status === 'Supplying backup power';
      const bright = supply || Math.floor(clock * 5) % 2 === 0;
      rect(ctx, cx - 1, cy + 5, 2, 2, bright ? (supply ? '#eec283' : '#bedaa1') : '#76775d');
    }
  } else if (build.kind === 'refinery') {
    const gaugeWidth = Math.round(20 * clamp(machine.progress ?? 0, 0, 1));
    rect(ctx, cx - 16, cy - 3, 32, 11, '#455760');
    rect(ctx, cx - 12, cy - 5, 24, 13, '#748c99');
    rect(ctx, cx - 10, cy - 3, 20, 2, '#afc1be');
    rect(ctx, cx - 10, cy + 1, 20, 4, '#44565e');
    rect(ctx, cx - 10, cy + 1, gaugeWidth, 4, working ? '#b4d7cc' : '#7b9b99');
    for (const end of [-14, 12]) {
      rect(ctx, cx + end, cy - 4, 3, 11, '#b2bdbe');
      rect(ctx, cx + end, cy - 8, 3, 3, '#4c626b');
    }
  }
  if ((build.kind === 'washer' || build.kind === 'smelter' || build.kind === 'foundry') && machine.output?.length) {
    const outlet = machine.dir < 0 ? x + 2 : x + w - 8;
    drawFreight(ctx, outlet, bottom - 10, resourceInfo(machine.output[0]));
  }
}

function drawMiningDrone(ctx, flight, active, clock) {
  const x = Math.round(flight.x);
  const y = Math.round(flight.y);
  const cutting = active && flight.phase === 'cutting';
  if (cutting) {
    stroke(ctx, [[x, y + 3], [flight.targetX, flight.targetY]], 'rgba(227,177,106,.64)', 2);
    const phase = clock * 14;
    for (let i = 0; i < 3; i++) {
      const angle = phase + i * ROTATION / 3;
      const reach = 2 + i * 2;
      rect(ctx, Math.round(flight.targetX + Math.cos(angle) * reach),
        Math.round(flight.targetY + Math.sin(angle) * reach), 1, 1, '#eec98c');
    }
  }
  polygon(ctx, [[x - 6, y - 3], [x + 5, y - 3], [x + 8, y], [x + 5, y + 3], [x - 5, y + 3], [x - 8, y]], '#27373c');
  rect(ctx, x - 5, y - 2, 10, 4, '#768f89');
  rect(ctx, x - 3, y - 2, 6, 1, '#c2cba8');
  rect(ctx, x - 2, y, 4, 2, cutting ? '#eecb8e' : '#b0dec7');
  const blade = active ? Math.floor(clock * 28) % 3 : 0;
  rect(ctx, x - 9 + blade, y - 4, 4, 1, '#a8ba9c');
  rect(ctx, x + 6 - blade, y - 4, 4, 1, '#a8ba9c');
  if (flight.cargo) {
    rect(ctx, x - 3, y + 3, 1, 4, '#677d76');
    rect(ctx, x + 2, y + 3, 1, 4, '#677d76');
    drawFreight(ctx, x - 3, y + 5, resourceInfo(flight.cargo));
  }
}

function drawPlayer(ctx, player, action, clock, tool) {
  const x = Math.round(player.x);
  const y = Math.round(player.y + (player.h ?? player.height ?? 30));
  const facing = player.facing < 0 ? -1 : 1;
  const walking = Math.abs(player.vx ?? 0) > 10 && player.grounded;
  const climbing = player.climbing;
  const drill = Boolean(tool?.energy);
  const step = walking || climbing ? Math.sin(player.walkPhase ?? clock * 18) : 0;
  const bob = walking ? Math.round(Math.abs(step)) : 0;
  ctx.save();
  ctx.translate(x + (player.w ?? player.width ?? 18) / 2, y);
  ctx.scale(facing, 1);
  rect(ctx, -10, -2, 21, 2, 'rgba(24,28,26,.42)');
  const stride = Math.round(step * 2);
  const leftLift = climbing ? 3 + stride : 0;
  const rightLift = climbing ? 3 - stride : 0;
  rect(ctx, -6 + stride, -9 - leftLift, 5, 7, '#4c4a49');
  rect(ctx, 1 - stride, -9 - rightLift, 5, 7, '#655b52');
  rect(ctx, -7 + stride, -3 - leftLift, 7, 3, '#2d3333');
  rect(ctx, 1 - stride, -3 - rightLift, 8, 3, '#353d3b');
  rect(ctx, 3 - stride, -3 - rightLift, 5, 1, '#817261');
  ctx.translate(0, -bob);
  rect(ctx, -7, -23, 5, 14, '#343c3c');
  rect(ctx, -7, -21, 2, 8, '#687164');
  rect(ctx, -4, -23, 11, 14, '#784f43');
  rect(ctx, -3, -21, 9, 11, '#976549');
  rect(ctx, 2, -21, 3, 9, '#b28254');
  rect(ctx, -2, -14, 8, 4, '#4e4a43');
  rect(ctx, 3, -13, 3, 2, '#dcab6e');
  rect(ctx, -4, -11, 11, 2, '#413c3a');
  rect(ctx, -5, -29, 11, 6, '#bd8763');
  rect(ctx, 1, -28, 6, 5, '#ebb985');
  rect(ctx, 5, -28, 2, 2, '#423b36');
  rect(ctx, -7, -30, 16, 3, '#ae7850');
  rect(ctx, -5, -34, 11, 4, '#d19a5e');
  rect(ctx, -3, -35, 7, 2, '#e5b16a');
  rect(ctx, -5, -31, 13, 1, '#ecc37f');
  rect(ctx, 7, -32, 3, 3, '#eed690');
  rect(ctx, -7, -27, 4, 3, '#605b4b');

  if (action) {
    const targetX = (action.tx + .5) * TILE;
    const targetY = (action.ty + .5) * TILE;
    const aim = Math.atan2(targetY - y + 20, Math.abs(targetX - x));
    const swing = drill ? Math.sin(clock * 62) * .035 : (.5 + Math.sin(clock * 22) * .5) * 1.53;
    ctx.save();
    ctx.translate(4, -20);
    ctx.rotate(aim - swing);
    stroke(ctx, [[0, 0], [5, 1], [9, -1]], '#a77151', 4);
    rect(ctx, 7, -3, 4, 4, '#ddb58a');
    if (drill) {
      drawHandDrill(ctx, 8, 0, tool.width, clock * 37);
    } else {
      stroke(ctx, [[7, 1], [20, 0]], '#a8784f', 2);
      stroke(ctx, [[17, -5], [21, 0], [18, 5]], '#bbc3b6', 2);
    }
    ctx.restore();
  } else if (player.building > 0) {
    stroke(ctx, [[3, -20], [9, -17], [12, -20]], '#a77151', 4);
    rect(ctx, 11, -22, 3, 4, '#dfb390');
    rect(ctx, 13, -24, 4, 5, '#a99572');
    rect(ctx, 13, -24, 4, 1, '#e3c587');
  } else if (climbing) {
    stroke(ctx, [[-3, -21], [-7, -25 - stride], [-7, -29 - stride]], '#a77151', 4);
    stroke(ctx, [[4, -20], [8, -25 + stride], [8, -29 + stride]], '#a77151', 4);
    rect(ctx, -8, -30 - stride, 3, 3, '#dfb390');
    rect(ctx, 7, -30 + stride, 3, 3, '#dfb390');
  } else {
    const hand = Math.round(step * 2);
    rect(ctx, 4, -21, 4, 9, '#ae7954');
    rect(ctx, 6 + hand, -15, 3, 4, '#d9a681');
    if (drill) {
      drawHandDrill(ctx, 7 + hand, -15, tool.width, 0);
    } else {
      stroke(ctx, [[6 + hand, -12], [13 + hand, -16]], '#926649', 2);
      stroke(ctx, [[9 + hand, -20], [13 + hand, -16], [15 + hand, -12]], '#a2aba1', 2);
    }
  }
  ctx.restore();
}

function drawCutter(ctx, length, radius, phase) {
  const shoulder = Math.floor(length * .44);
  polygon(ctx, [[-4, -radius], [shoulder, -radius], [length + 2, 0], [shoulder, radius], [-4, radius]], '#282f2f');
  polygon(ctx, [[-2, 1 - radius], [shoulder, 1 - radius], [length, 0], [shoulder, radius - 1], [-2, radius - 1]], '#747f78');
  rect(ctx, -4, 1 - radius, 3, radius * 2 - 2, '#c29164');
  const offset = (phase / ROTATION * 5 + 5) % 5;
  const start = -2 + offset;
  for (let x = start; x < length - 1; x += 5) {
    const edge = Math.min(radius - 1, (length - x) * .52);
    stroke(ctx, [[x, -edge], [Math.min(length, x + 3), edge]], '#c4c9ad');
  }
  rect(ctx, -1, 0, length, 1, 'rgba(217,222,193,.22)');
}

function drawHandDrill(ctx, x, y, width = 1, phase) {
  const casing = ['#b4a26b', '#a88d66', '#819f95'][width - 1] ?? '#b4a26b';
  rect(ctx, x, y - 3, 9, 6, '#2b3433');
  rect(ctx, x + 1, y - 2, 7, 4, casing);
  rect(ctx, x + 1, y + 2, 3, 3, '#4e4b40');
  rect(ctx, x + 2, y - 2, 2, 1, '#d9d5a5');
  if (width > 1) rect(ctx, x + 4, y - 4, 4, 2, '#757c68');
  ctx.save();
  ctx.translate(x + 10, y);
  drawCutter(ctx, 5 + width, width > 1 ? 3 : 2, phase);
  ctx.restore();
}

function drawBoreHead(ctx, length, radius, phase) {
  polygon(ctx, [[-7, -radius + 5], [length - 4, -radius], [length + 4, -radius + 4],
    [length + 4, radius - 4], [length - 4, radius], [-7, radius - 5]], '#3c4748');
  rect(ctx, -5, -radius + 6, length, 2, '#829094');
  rect(ctx, -4, radius - 8, length - 1, 2, '#596c71');
  rect(ctx, -5, -radius + 9, 3, radius * 2 - 18, '#b48f63');

  ctx.save();
  ctx.translate(length - 1, 0);
  ctx.scale(.51, 1);
  for (const [size, pigment] of [[radius, '#34434a'], [radius - 2, '#9ba6a2'], [radius - 5, '#46595e']]) {
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, ROTATION);
    ctx.fillStyle = pigment;
    ctx.fill();
  }
  for (let tooth = 0; tooth < 9; tooth++) {
    const angle = phase + tooth * ROTATION / 9;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const inner = tooth % 2 ? 5 : 8;
    stroke(ctx, [[cos * inner, sin * inner], [cos * (radius - 3), sin * (radius - 3)]], '#bac0ab', 2.4);
    rect(ctx, cos * (radius - 7) - 1.5, sin * (radius - 7) - 1.5, 3, 3, '#ceaa74');
  }
  rect(ctx, -3, -3, 6, 6, '#2d3e42');
  rect(ctx, -1, -1, 2, 2, '#d7c8a7');
  ctx.restore();
}

function drawLaserHead(ctx, length, height, active) {
  polygon(ctx, [[-7, -height], [length - 3, -height], [length + 1, -height + 3],
    [length + 1, height - 3], [length - 3, height], [-7, height]], '#43585a');
  rect(ctx, -4, 2 - height, length + 1, 2, '#9fb7aa');
  rect(ctx, -2, height - 4, length, 2, '#516b69');
  rect(ctx, length - 4, 3 - height, 3, height * 2 - 6, '#263c40');
  rect(ctx, length - 1, -3, 3, 6, active ? '#d2ffed' : '#779c92');
  rect(ctx, length, -2, 2, 4, active ? '#f5fff0' : '#a9c5af');
}

function drawLaserBeam(ctx, rig, mount, originX, originY, facing, length) {
  const target = rig.laserTarget;
  if (!rig.active || !rig.laserOn || !target) return;
  const end = [((target.tx + .5) * TILE - originX) * facing, (target.ty + .5) * TILE - originY];
  const forwardX = Math.cos(mount.angle);
  const forwardY = Math.sin(mount.angle);
  const projection = (end[0] - mount.x) * forwardX + (end[1] - mount.y) * forwardY;
  const muzzle = clamp(projection - 1, 0, length + 1);
  const start = [mount.x + forwardX * muzzle, mount.y + forwardY * muzzle];
  const intensity = .64 + Math.sin((rig.drillPhase ?? 0) * 2) * .17;
  stroke(ctx, [start, end], `rgba(119,239,210,${intensity * .36})`, 7);
  stroke(ctx, [start, end], `rgba(165,247,213,${intensity})`, 3);
  stroke(ctx, [start, end], '#ebffdf');
  rect(ctx, end[0] - 2, end[1] - 2, 4, 4, '#eaffbe');
  rect(ctx, end[0] - 5, end[1], 10, 1, '#b3e8b3');
  rect(ctx, end[0], end[1] - 4, 1, 8, '#b3e8b3');
}

function drawRig(ctx, rig, model, occupied) {
  const x = Math.round(rig.x);
  const y = Math.round(rig.y);
  const { width: w, height: h } = rig;
  const facing = rig.facing < 0 ? -1 : 1;
  const trackHeight = Math.max(7, Math.floor(h * .29));
  const trackTop = h - trackHeight;
  const wheel = Math.max(3, Math.floor(trackHeight * .42));
  const treadOffset = ((rig.trackPhase ?? 0) / ROTATION * 5 + 5) % 5;
  const longFrame = w >= 62;
  const armored = w >= 84;
  const cabX = Math.floor(w * (longFrame ? .32 : .24));
  const cabW = Math.floor(w * (armored ? .35 : .33));
  const cabH = Math.floor(h * (longFrame ? .48 : .45));
  const originX = x + (facing < 0 ? w : 0);
  ctx.save();
  ctx.translate(originX, y);
  ctx.scale(facing, 1);

  if (rig.grounded) rect(ctx, -2, h - 1, w + 4, 2, 'rgba(23,29,25,.48)');
  polygon(ctx, [[1, trackTop + 1], [4, trackTop - 2], [w - 5, trackTop - 2], [w - 1, trackTop + 1], [w - 1, h - 3], [w - 4, h], [4, h], [1, h - 3]], '#252c2a');
  rect(ctx, 4, trackTop + 1, w - 8, trackHeight - 3, '#4d5350');
  for (let px = 5; px < w - wheel - 4; px += wheel + 3) {
    rect(ctx, px, trackTop + 2, wheel, trackHeight - 4, '#69726a');
    rect(ctx, px + 1, trackTop + 3, Math.max(1, wheel - 2), 2, '#333e3c');
  }
  for (let px = 5; px < w - 4; px += 5) {
    rect(ctx, px + Math.round(treadOffset) - 2, trackTop - 1, 2, 2, '#838270');
    rect(ctx, px - Math.round(treadOffset) + 2, h - 2, 2, 2, '#777a6b');
  }

  const hood = Math.floor(h * .51);
  polygon(ctx, [[3, trackTop], [3, hood], [Math.floor(w * .24), Math.floor(h * .31)], [Math.floor(w * .68), Math.floor(h * .32)], [w - 4, hood], [w - 2, trackTop]], '#353b35');
  polygon(ctx, [[5, trackTop - 2], [5, hood + 1], [Math.floor(w * .25), Math.floor(h * .36)], [Math.floor(w * .68), Math.floor(h * .36)], [w - 6, hood + 1], [w - 5, trackTop - 2]], model.color);
  rect(ctx, 6, hood + 1, Math.max(6, Math.floor(w * .19)), 1, '#e8c68a');
  rect(ctx, 5, trackTop - 3, w - 10, 2, '#777358');
  for (let s = 0; s < (longFrame ? 4 : 2); s++) rect(ctx, 7 + s * 3, hood + 3, 1, Math.max(2, Math.floor(h * .08)), '#4f5045');

  const hopperY = Math.floor(h * .29);
  const hopperW = Math.max(6, cabX - 7);
  rect(ctx, 4, hopperY, hopperW, Math.floor(h * .22), '#46504a');
  const held = Object.keys(rig.cargo ?? {}).find(key => rig.cargo[key] > 0);
  if (held) {
    const ore = resourceInfo(held);
    polygon(ctx, [[5, hopperY], [8, hopperY - 3], [4 + hopperW - 2, hopperY - 2], [4 + hopperW, hopperY]], ore?.accent ?? ore?.color ?? '#d6ad70');
  }
  rect(ctx, 4, hopperY, hopperW, 2, '#b8a480');

  rect(ctx, cabX - 1, 1, cabW + 2, cabH, '#3c4948');
  rect(ctx, cabX + 1, 2, cabW - 2, cabH - 2, '#5e7d79');
  rect(ctx, cabX + 2, 3, cabW - 4, 1, '#a3b2a1');
  if (occupied) {
    const driverX = cabX + cabW - (armored ? 11 : 7);
    const driverY = Math.max(3, Math.floor(cabH * .38));
    rect(ctx, driverX, driverY, 5, 2, '#e2af6c');
    rect(ctx, driverX + 1, driverY + 2, 4, 3, '#cc9a71');
    if (cabH > 11) rect(ctx, driverX - 1, driverY + 5, 6, 3, '#a67152');
  }
  if (longFrame) rect(ctx, cabX + Math.floor(cabW * .34), 2, 2, cabH - 2, '#414f4b');
  rect(ctx, cabX - 2, 0, cabW + 4, 2, armored ? '#788c89' : '#9d8b63');
  if (armored) {
    const braceX = Math.floor(w * .69);
    stroke(ctx, [[braceX - 1, hood + 1], [braceX + 6, trackTop - 3], [w - 8, trackTop - 3]], '#465756', 3);
    rect(ctx, cabX - 8, 2, 3, Math.floor(h * .29), '#586664');
    rect(ctx, cabX - 9, 1, 5, 3, '#414e4d');
  }
  rect(ctx, w - 8, hood + 1, 4, 3, occupied ? '#fee2a4' : '#b5a47a');

  const faceDown = rig.drillDirection === 'down';
  const diagonal = rig.drillDiagonal;
  const boring = rig.id === 'tunnel_borer';
  const cuttingRadius = boring ? Math.floor(model.cutHeight * .42) : 0;
  const mount = {
    x: diagonal ? w - 5 : faceDown ? Math.floor(w * .66) : w - 3,
    y: boring ? h - model.cutHeight / 2 : diagonal ? Math.floor(h * .83) : faceDown ? h - 1 : Math.floor(h * .6),
    angle: diagonal ? Math.PI / 4 : faceDown ? Math.PI / 2 : 0,
  };
  const nose = Math.max(8, Math.floor(w * .21));
  const phase = rig.drillPhase ?? 0;
  if (model.laser) drawLaserBeam(ctx, rig, mount, originX, y, facing, nose * .72);
  if (boring) {
    stroke(ctx, [[w - 24, h * .53], [w - 10, mount.y + cuttingRadius * .45], [w - 3, mount.y]], '#3f5054', 7);
    stroke(ctx, [[w - 23, h * .52], [w - 9, mount.y + cuttingRadius * .43], [w - 3, mount.y]], '#849493', 2);
  }
  ctx.save();
  ctx.translate(mount.x, mount.y);
  if (mount.angle) ctx.rotate(mount.angle);
  if (model.laser) {
    drawLaserHead(ctx, nose * .72, Math.max(6, Math.floor(h * .14)), rig.active && rig.laserOn);
  } else if (boring) {
    drawBoreHead(ctx, nose * .68, cuttingRadius, phase);
  } else {
    drawCutter(ctx, nose, Math.max(4, Math.floor(h * .17)), phase);
  }
  ctx.restore();
  ctx.restore();
}

function drawCracks(ctx, target) {
  const progress = target?.progress ?? 0;
  if (progress <= 0) return;
  const x = (target.tx ?? target.x) * TILE;
  const y = (target.ty ?? target.y) * TILE;
  const steps = clamp(1 + Math.floor(progress * CRACK_PATHS.length), 1, CRACK_PATHS.length);
  for (let i = 0; i < steps; i++) {
    const points = CRACK_PATHS[i].map(([dx, dy], point) => [x + dx, y + dy + Number(point > 0) * (i > 0 ? 1 : 0)]);
    stroke(ctx, points, 'rgba(230,197,162,.42)', 3);
    stroke(ctx, points, 'rgba(23,25,29,.92)', 1.5);
  }
}

function drawTarget(ctx, target, color, fill, w = 1, h = 1, dashed = false) {
  const tx = target.tx ?? target.x;
  const ty = target.ty ?? target.y;
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
  const x = tx * TILE;
  const y = ty * TILE;
  const width = w * TILE;
  const height = h * TILE;
  if (fill) rect(ctx, x + 1, y + 1, width - 2, height - 2, fill);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + .5, y + .5, width - 1, height - 1);
  ctx.restore();
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + width - 1, y, -1, 1], [x, y + height - 1, 1, -1], [x + width - 1, y + height - 1, -1, -1]]) {
    rect(ctx, cx + Math.min(0, dx * 5), cy, 6, 2, color);
    rect(ctx, cx, cy + Math.min(0, dy * 5), 2, 6, color);
  }
}

function drawSurveySignal(ctx, mark, x, y, radius) {
  const color = mark.color ?? '#b7d5c7';
  if (mark.kind === 'void') {
    ctx.beginPath();
    ctx.setLineDash([4, 3]);
    ctx.ellipse(x, y, radius, radius * .67, 0, 0, ROTATION);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (mark.kind === 'crystal' || mark.kind === 'exotic') {
    stroke(ctx, [[x, y - radius], [x + radius * .7, y], [x, y + radius], [x - radius * .7, y], [x, y - radius]], color, 1.5);
    if (mark.kind === 'exotic') stroke(ctx, [[x - 3, y], [x, y - 5], [x + 3, y], [x, y + 5], [x - 3, y]], color);
  } else {
    const edge = Math.floor(radius * .72);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const px = x + dx * radius;
      const py = y + dy * edge;
      stroke(ctx, [[px, py - dy * 4], [px, py], [px - dx * 5, py]], color, 1.5);
    }
    rect(ctx, x - 1, y - 1, 2, 2, color);
  }
}

function drawSurvey(ctx, scan, bounds) {
  if (!(scan?.remaining > 0) || !(scan.radius > 0)) return;
  const { x, y, radius } = scan;
  const elapsed = Math.max(0, (scan.maxTime ?? 6) - scan.remaining);
  const sweep = radius * Math.min(1, .06 + elapsed * 1.8);
  const fade = clamp(scan.remaining / 1.2, 0, 1);
  ctx.save();
  if (sweep > 8) {
    ctx.globalAlpha = fade * (sweep < radius ? .85 : .3);
    const glow = ctx.createRadialGradient(x, y, Math.max(0, sweep - 12), x, y, sweep + 6);
    glow.addColorStop(0, 'rgba(125,215,198,0)');
    glow.addColorStop(.64, 'rgba(125,215,198,.34)');
    glow.addColorStop(1, 'rgba(125,215,198,0)');
    const left = Math.max(bounds.left, x - sweep - 6);
    const top = Math.max(bounds.top, y - sweep - 6);
    const right = Math.min(bounds.right, x + sweep + 6);
    const bottom = Math.min(bounds.bottom, y + sweep + 6);
    if (right > left && bottom > top) rect(ctx, left, top, right - left, bottom - top, glow);
  }

  for (const mark of scan.marks ?? []) {
    const px = mark.tx * TILE;
    const py = mark.ty * TILE;
    const certainty = clamp(mark.certainty ?? .5, 0, 1);
    const size = 10 + Math.round(7 * (1 - certainty));
    if (px + size < bounds.left || px - size > bounds.right || py + size < bounds.top || py - size > bounds.bottom) continue;
    if (sweep < radius && Math.hypot(px - x, py - y) > sweep + size) continue;
    ctx.globalAlpha = fade * (.48 + certainty * .44);
    drawSurveySignal(ctx, mark, px, py, size);
  }
  ctx.restore();
}

function drawQuakeDust(ctx, width, height, strength) {
  if (!(strength > 0)) return;
  const amount = clamp(strength, 0, 1);
  const middleX = width * .5;
  const middleY = height * .5;
  const dust = ctx.createRadialGradient(middleX, middleY, Math.min(width, height) * .19,
    middleX, middleY, Math.hypot(middleX, middleY));
  dust.addColorStop(0, 'rgba(190,148,106,0)');
  dust.addColorStop(.56, 'rgba(190,148,106,0)');
  dust.addColorStop(1, `rgba(190,148,106,${amount * .28})`);
  rect(ctx, 0, 0, width, height, dust);
}

function setCanvasSize(canvas, width, height, ratio) {
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
}

function factoryObjectsNear(factory, bounds) {
  if (!factory) return [];
  const left = Math.floor(bounds.left / TILE);
  const right = Math.floor(bounds.right / TILE);
  const top = Math.floor(bounds.top / TILE);
  const bottom = Math.floor(bounds.bottom / TILE);
  const cellsInView = (right - left + 1) * (bottom - top + 1);
  if (factory.objects.length <= cellsInView * 3) return factory.objects;

  const nearby = new Set();
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      const object = factory.at(tx, ty);
      if (object) nearby.add(object);
    }
  }
  return nearby;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.darkness = spriteCanvas(1);
    this.shade = this.darkness.getContext('2d');
    this.tiles = new Map();
    this.caves = [0, 1, 2, 3].map(makeVoidSprite);
    this.resize();
  }

  resize() {
    this.width = Math.max(1, this.canvas.clientWidth);
    this.height = Math.max(1, this.canvas.clientHeight);
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    setCanvasSize(this.canvas, this.width, this.height, this.ratio);
    setCanvasSize(this.darkness, this.width, this.height, this.ratio);
  }

  tile(id, variant) {
    if (!this.tiles.has(id)) this.tiles.set(id, [0, 1, 2, 3, 4, 5].map(i => makeTerrainSprite(id, i)));
    return this.tiles.get(id)[variant];
  }

  placement(preview, clock) {
    const ctx = this.ctx;
    const { tx, ty, id, valid, dir, removing, replacing, cells } = preview;
    const build = BUILD[id];
    const x = tx * TILE;
    const y = ty * TILE;
    const mode = removing ? 'remove' : replacing ? 'replace' : 'build';
    const { outline, tint, opacity } = PLACEMENT_STYLES[valid ? mode : 'blocked'];
    if (valid && cells?.length) {
      for (const [cellX, cellY] of cells) {
        rect(ctx, cellX * TILE + 1, cellY * TILE + 1, TILE - 2, TILE - 2, tint);
      }
    } else if (build && !removing && !build.tier) {
      ctx.save();
      ctx.globalAlpha = opacity;
      const tile = build.background ?? (dir < 0 ? build.reverseTile ?? build.tile : build.tile);
      if (usesInfrastructureSprite(tile)) {
        drawInfrastructure(ctx, tile, x, y);
      } else if (tile) {
        ctx.drawImage(this.tile(tile, 0), x, y);
      } else {
        drawFactoryObject(ctx, { x: tx, y: ty, dir }, build, clock);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = .3;
    for (let column = 1; column < preview.w; column++) {
      rect(ctx, x + column * TILE, y + 1, 1, preview.h * TILE - 2, outline);
    }
    for (let row = 1; row < preview.h; row++) {
      rect(ctx, x + 1, y + row * TILE, preview.w * TILE - 2, 1, outline);
    }
    ctx.restore();
    drawTarget(ctx, preview, outline, tint, preview.w, preview.h, Boolean(replacing));
  }

  terrain(world, bounds, lights) {
    const ctx = this.ctx;
    const { left, right, top, bottom } = bounds;
    const startX = Math.floor(left / TILE) - 1;
    const endX = Math.ceil(right / TILE) + 1;
    const startY = Math.floor(top / TILE) - 1;
    const endY = Math.ceil(bottom / TILE) + 1;
    for (let tx = startX; tx < endX; tx++) {
      const ground = world.surfaceY(tx);
      for (let ty = startY; ty < endY; ty++) {
        const x = tx * TILE;
        const y = ty * TILE;
        const id = world.get(tx, ty);
        const variant = hash(tx, ty);
        const material = MATERIALS[id];
        const open = !material?.solid;
        const braced = ty >= ground && world.isReinforced(tx, ty);
        if (open || id === MAT.GLASS_BLOCK) {
          if (ty >= ground) {
            ctx.drawImage(this.caves[Math.floor(variant * 4)], x, y);
            if (world.isSolid(tx, ty - 1)) rect(ctx, x, y, TILE, 3, 'rgba(21,24,30,.57)');
            if (world.isSolid(tx - 1, ty)) rect(ctx, x, y, 3, TILE, 'rgba(21,24,30,.44)');
          }
          const background = world.getBackground(tx, ty);
          if (background === MAT.BACKGROUND_WALL) ctx.drawImage(this.tile(background, 0), x, y);
          if (open && braced) drawBracing(ctx, world, tx, ty, true);
        }
        if (id === MAT.AIR) continue;
        if (usesInfrastructureSprite(id)) {
          drawInfrastructure(ctx, id, x, y, lights);
          continue;
        }
        if (id === MAT.DOOR_OPEN || id === MAT.DOOR_CLOSED) {
          drawDoorSprite(ctx, x, y, id === MAT.DOOR_CLOSED, world.get(tx, ty - 1) !== id, world.get(tx, ty + 1) !== id);
        } else {
          ctx.drawImage(this.tile(id, Math.floor(variant * 6)), x, y);
        }
        if (material?.resource) {
          if (ty === ground && !world.isSolid(tx, ty - 1)) {
            drawSurfaceGrass(ctx, tx, ty, id);
          } else if (world.get(tx, ty - 1) === MAT.AIR) {
            rect(ctx, x, y, TILE, 1, 'rgba(187,157,126,.38)');
            rect(ctx, x + 3, y + 1, 8, 1, 'rgba(185,147,118,.2)');
          }
          if (world.get(tx + 1, ty) === MAT.AIR && ty > ground) rect(ctx, x + TILE - 1, y, 1, TILE, 'rgba(23,26,30,.6)');
        }
        if (braced && !open) drawBracing(ctx, world, tx, ty, false);
      }
    }
  }

  lighting(game, camera, lights, surfaceY) {
    const ctx = this.ctx;
    const mask = this.shade;
    const { width, height, ratio } = this;
    if (camera.y + height < surfaceY) return;
    mask.setTransform(ratio, 0, 0, ratio, 0, 0);
    mask.globalCompositeOperation = 'source-over';
    mask.clearRect(0, 0, width, height);
    const surface = surfaceY - camera.y;
    const ambient = mask.createLinearGradient(0, surface - 9, 0, surface + 650);
    ambient.addColorStop(0, 'rgba(16,21,30,0)');
    ambient.addColorStop(.08, 'rgba(16,21,30,.08)');
    ambient.addColorStop(.24, 'rgba(16,21,30,.23)');
    ambient.addColorStop(.48, 'rgba(16,21,30,.48)');
    ambient.addColorStop(.75, 'rgba(15,21,31,.74)');
    ambient.addColorStop(1, 'rgba(13,17,26,.93)');
    rect(mask, 0, Math.max(0, surface - 9), width, height, ambient);
    const rig = game.rig;
    const rigLight = rig && Math.max(VEHICLES[rig.id]?.light ?? 0, game.lightRadius ?? 0);
    if (rigLight) {
      const down = rig.drillDirection === 'down';
      const x = rig.x + rig.width * (.5 + (down ? .13 : .4) * rig.facing);
      const y = rig.y + rig.height * (down ? .93 : .51);
      lights.push({ x, y, radius: rigLight, power: .98, warm: true });
    } else {
      const actor = game.player;
      const x = actor.x + (actor.w ?? actor.width ?? 18) / 2;
      const y = actor.y + (actor.h ?? actor.height ?? 30) * .28;
      const lightRadius = game.lightRadius ?? actor.lightRadius ?? 112;
      lights.push({ x, y, radius: lightRadius, power: .96, warm: true });
    }
    mask.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      const sx = light.x - camera.x;
      const sy = light.y - camera.y;
      const radius = light.radius;
      if (sx + radius < 0 || sx - radius > width || sy + radius < 0 || sy - radius > height) continue;
      const power = clamp(light.power ?? .9, 0, 1);
      const cut = mask.createRadialGradient(sx, sy, radius * .12, sx, sy, radius);
      cut.addColorStop(0, `rgba(0,0,0,${power})`);
      cut.addColorStop(.58, `rgba(0,0,0,${power * .63})`);
      cut.addColorStop(1, 'rgba(0,0,0,0)');
      rect(mask, sx - radius, sy - radius, radius * 2, radius * 2, cut);
    }
    mask.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.darkness, 0, 0, width, height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, Math.max(0, surface), width, height);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    for (const light of lights) {
      const sx = light.x - camera.x;
      const sy = light.y - camera.y;
      const radius = light.radius;
      if (!light.warm || sx + radius < 0 || sx - radius > width || sy + radius < 0 || sy - radius > height) continue;
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius * .75);
      glow.addColorStop(0, 'rgba(230,173,104,.14)');
      glow.addColorStop(.55, 'rgba(225,160,91,.07)');
      glow.addColorStop(1, 'rgba(225,160,91,0)');
      rect(ctx, sx - radius, sy - radius, radius * 2, radius * 2, glow);
    }
    ctx.restore();
  }

  draw(game) {
    const ctx = this.ctx;
    const { width, height, ratio } = this;
    const camera = game.camera;
    const rider = game.rig;
    const actor = rider ?? game.player;
    const clock = game.tick ?? game.time ?? performance.now() / 1000;
    const bounds = { left: camera.x, right: camera.x + width, top: camera.y, bottom: camera.y + height };
    const surfaceY = game.world.surfaceY(Math.floor((actor.x + actor.width / 2) / TILE)) * TILE;
    const lights = [];
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = false;
    rect(ctx, 0, 0, width, height, '#27292f');
    drawSky(ctx, width, height, camera, surfaceY);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    if (camera.y < surfaceY + 42) {
      drawSurfaceProps(ctx, game.world, bounds.left, bounds.right);
      const shops = game.towns ?? [];
      const nearby = game.nearbyShop;
      for (let i = 0; i < shops.length - 1; i++) {
        const a = shops[i];
        const b = shops[i + 1];
        const gap = b.x - (a.x + a.w);
        if (a.district === b.district && gap > 0 && gap < 120 && a.x + a.w > bounds.left - 100 && b.x < bounds.right + 100) drawPowerline(ctx, a, b);
      }
      for (const shop of shops) {
        if (!SHOP_COLORS.rustwater[shop.type] || shop.x + shop.w < bounds.left - 20 || shop.x > bounds.right + 20) continue;
        drawShop(ctx, shop, nearby?.id === shop.id);
      }
      if (bounds.left < 188 && bounds.right > 26) drawSurfaceSign(ctx, game.world, clock);
    }
    this.terrain(game.world, bounds, lights);
    drawLiftShafts(ctx, game, bounds);
    for (const object of factoryObjectsNear(game.factory, bounds)) {
      const build = BUILD[object.id];
      if (!build || object.x * TILE > bounds.right || (object.x + build.w) * TILE < bounds.left
        || object.y * TILE > bounds.bottom || (object.y + build.h) * TILE < bounds.top) continue;
      drawFactoryObject(ctx, object, build, clock, lights, game.infrastructure);
    }
    const network = game.network;
    for (const link of network?.links ?? []) {
      const cable = CABLES[link.id];
      if (cable) drawCable(ctx, link, bounds, cable.color, 1.5 + cable.rank * .28, false, network.utilization?.(link));
    }
    drawCracks(ctx, game.mining);
    for (const rig of game.vehicles ?? []) {
      const model = VEHICLES[rig.id];
      const target = rig.active && rig.laserOn && rig.laserTarget;
      const beamX = target ? (target.tx + .5) * TILE : rig.x;
      const beamY = target ? (target.ty + .5) * TILE : rig.y;
      const pad = rig.id === 'tunnel_borer' ? TILE * 2 : TILE;
      if (!model || Math.min(rig.x, beamX) > bounds.right + pad || Math.max(rig.x + rig.width, beamX) < bounds.left - pad
        || Math.min(rig.y, beamY) > bounds.bottom + pad || Math.max(rig.y + rig.height, beamY) < bounds.top - pad) continue;
      for (const work of rig.work ?? []) drawCracks(ctx, work);
      drawRig(ctx, rig, model, rig === rider);
      if (target) lights.push({ x: beamX, y: beamY, radius: 36, power: .55 });
    }
    const droneRange = (BUILD.mining_drone.reach + BUILD.mining_drone.w) * TILE;
    const nearbyDocks = factoryObjectsNear(game.factory, {
      left: bounds.left - droneRange, right: bounds.right + droneRange,
      top: bounds.top - droneRange, bottom: bounds.bottom + droneRange,
    });
    for (const machine of nearbyDocks) {
      if (!machine.drone || BUILD[machine.id]?.kind !== 'drone') continue;
      const flight = droneFlight(machine);
      if (!flight || flight.x < bounds.left - 16 || flight.x > bounds.right + 16
        || flight.y < bounds.top - 16 || flight.y > bounds.bottom + 16) continue;
      drawMiningDrone(ctx, flight, machine.active, clock);
    }
    if (!rider) {
      const action = game.player.mining ? game.mining : null;
      drawPlayer(ctx, game.player, action, clock, game.pick);
    }
    for (const particle of game.particles ?? []) {
      const size = particle.size ?? 3;
      ctx.globalAlpha = clamp(particle.alpha ?? (particle.life ?? 1) / (particle.maxLife ?? .5), 0, 1);
      rect(ctx, Math.round(particle.x), Math.round(particle.y), size, size, particle.color ?? '#c0a184');
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this.lighting(game, camera, lights, surfaceY);
    drawQuakeDust(ctx, width, height, game.quakeStrength);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    drawSurvey(ctx, game.scan, bounds);
    const preview = game.placedPreview;
    const cablePreview = game.cablePreview;
    if (cablePreview) {
      const color = cablePreview.valid ? (game.removeMode ? '#f0ce84' : '#a9d8ae') : '#f29886';
      drawCable(ctx, cablePreview, bounds, color, 2, true);
    } else if (preview) {
      this.placement(preview, clock);
    } else if (game.cableMode && game.target && game.factory?.at(game.target.tx, game.target.ty)) {
      const canConnect = game.canReach(game.target.tx, game.target.ty, 5.5);
      drawTarget(ctx, game.target, canConnect ? '#d9c38b' : '#8a8076');
    } else if (!rider && game.target && !game.buildMode && game.world.get(game.target.tx, game.target.ty) !== MAT.AIR) {
      const active = game.target.valid !== false;
      drawTarget(ctx, game.target, active ? '#e4be85' : '#8a8076', active ? 'rgba(224,182,124,.082)' : undefined);
    }
    ctx.restore();
  }
}
