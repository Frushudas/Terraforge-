import { TILE, MAT, MATERIALS } from './world.js';

const OUTPOST_COLORS = ['#aa5747', '#713c34', '#e3b67d'];
const SHED_COLORS = ['#a97947', '#6b523d', '#e7bf73'];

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
  BEDROCK: ['#272c38', '#292e38', '#242b34', '#373b4a', '#1b2029'],
};

const ORE_COLORS = {
  COAL: ['#22262c', '#626b76'], COPPER: ['#bd765a', '#f0a477'],
  IRON: ['#ae7568', '#e9a98d'], SILVER: ['#9dafbc', '#d2e7ed'],
  GOLD: ['#c5a15b', '#fbe389'], QUARTZ: ['#bbb4b0', '#fae4da'],
  TITANIUM: ['#7583ac', '#a8bbfb'], PLATINUM: ['#97bdc3', '#d8fcf0'],
  CRYSTAL: ['#7d9ed9', '#a9ebe3'], EXOTIC: ['#a670be', '#ec9afa'],
};

const CRACK_PATHS = [
  [[11, 0], [10, 5], [14, 8], [11, 13], [15, 17], [13, 24]],
  [[14, 8], [19, 7], [24, 10]], [[11, 13], [7, 12], [4, 17], [0, 17]],
  [[15, 17], [20, 16], [24, 21]], [[10, 5], [4, 5], [0, 2]],
  [[4, 17], [6, 21], [4, 24]], [[19, 7], [18, 3], [20, 0]],
];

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

function makeTerrainSprite(id, variation) {
  const canvas = spriteCanvas(TILE);
  const ctx = canvas.getContext('2d');
  const key = MATERIALS[id]?.key?.toUpperCase().replace(/-/g, '_');
  const ore = ORE_COLORS[key];
  const palette = EARTH_COLORS[key] ?? (ore ? EARTH_COLORS.SOFT_STONE : EARTH_COLORS.DIRT);
  const rock = ore || (EARTH_COLORS[key] && key !== 'DIRT' && key !== 'SAND' && key !== 'CLAY');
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
  if (ore) {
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

function drawBuilding(ctx, building) {
  const { x, y, w, h, type } = building;
  const wide = type === 'shed' || type === 'vehicle';
  const [wall, shadow, trim] = wide ? SHED_COLORS : OUTPOST_COLORS;
  const bottom = y + h;
  const roofTop = y - (wide ? 8 : 13);
  const roofBottom = y + (wide ? 9 : 11);
  const roofInset = wide ? 16 : 20;

  rect(ctx, x - 7, bottom - 3, w + 14, 4, '#323832');
  rect(ctx, x, y, w, h, '#302f2c');
  rect(ctx, x + 3, y + 3, w - 6, h - 4, wall);
  rect(ctx, x + 3, y + 3, w - 6, 16, shadow);
  rect(ctx, x + w - 11, y + 9, 8, h - 10, shadow);
  rect(ctx, x + 3, bottom - 11, w - 6, 8, '#45443b');
  rect(ctx, x + 3, bottom - 9, w - 6, 2, '#5e5a48');
  for (let dy = y + 18; dy < bottom - 8; dy += 7) {
    rect(ctx, x + 4, dy, w - 8, 1, shadow);
    for (let dx = x + 7 + (dy % 3) * 5; dx < x + w - 6; dx += 19) {
      rect(ctx, dx, dy + 1, 1, 5, shadow);
    }
  }

  if (wide) {
    const doorX = x + 23;
    const doorW = w - 53;
    rect(ctx, doorX - 4, y + 39, doorW + 8, h - 40, '#42382e');
    rect(ctx, doorX, y + 42, doorW, h - 43, '#252d2c');
    rect(ctx, doorX + 4, y + 46, doorW - 8, 12, '#4d5145');
    for (let j = 0; j < 5; j++) rect(ctx, doorX + 5, y + 47 + j * 2, doorW - 10, 1, '#666354');
    for (let j = 1; j < 4; j++) rect(ctx, doorX + j * doorW / 4, y + 59, 2, h - 65, '#303b35');
    rect(ctx, doorX + 6, bottom - 19, doorW - 12, 4, '#594d3b');
    rect(ctx, doorX + 10, bottom - 18, doorW - 20, 1, '#8e7655');
    rect(ctx, doorX + doorW / 2 - 4, y + 62, 8, 2, '#ead08a');
    rect(ctx, doorX + doorW / 2 - 2, y + 64, 4, 2, '#ad8150');
    windowBay(ctx, x + w - 22, y + 47, 10, 20, false);
    for (let j = 0; j < 5; j++) {
      rect(ctx, doorX - 3, bottom - 5 - j * 4, 3, 2, '#c99557');
      rect(ctx, doorX + doorW, bottom - 5 - j * 4, 3, 2, '#c99557');
    }
  } else {
    const doorX = x + w / 2 - 10;
    rect(ctx, doorX - 3, bottom - 37, 26, 36, '#3e3931');
    rect(ctx, doorX, bottom - 34, 20, 32, '#564438');
    rect(ctx, doorX + 3, bottom - 31, 14, 12, '#745743');
    rect(ctx, doorX + 5, bottom - 29, 10, 8, '#ce9660');
    rect(ctx, doorX + 14, bottom - 15, 2, 2, trim);
    windowBay(ctx, x + 16, bottom - 38, 21, 19);
    windowBay(ctx, x + w - 38, bottom - 38, 19, 19);
    rect(ctx, x + 12, bottom - 14, 29, 3, '#4d493d');
    rect(ctx, x + w - 42, bottom - 14, 27, 3, '#4d493d');
    rect(ctx, doorX - 5, bottom - 3, 30, 2, '#908066');
  }

  const roof = [[x - 6, roofBottom - 2], [x + roofInset, roofTop], [x + w - roofInset, roofTop], [x + w + 6, roofBottom - 2], [x + w + 6, roofBottom + 3], [x - 6, roofBottom + 3]];
  polygon(ctx, roof, '#343631');
  polygon(ctx, [[x - 3, roofBottom - 3], [x + roofInset, roofTop + 2], [x + w - roofInset, roofTop + 2], [x + w + 3, roofBottom - 3]], wall);
  rect(ctx, x - 6, roofBottom + 1, w + 12, 2, '#302e28');
  rect(ctx, x - 4, roofBottom - 2, w + 8, 2, trim);
  for (let j = x + roofInset + 2; j < x + w - roofInset; j += 12) {
    const flare = (j - x - w * .5) * .18;
    stroke(ctx, [[j, roofTop + 2], [j + flare, roofBottom - 3]], shadow, 2);
  }

  const signWidth = Math.min(w - 26, wide ? 115 : 99);
  const signX = Math.floor(x + (w - signWidth) / 2);
  const signY = y + 17;
  rect(ctx, signX - 2, signY - 2, signWidth + 4, 17, '#353832');
  rect(ctx, signX, signY, signWidth, 13, shadow);
  rect(ctx, signX, signY, signWidth, 1, trim);
  rect(ctx, signX + 3, signY + 5, 2, 2, trim);
  rect(ctx, signX + signWidth - 5, signY + 5, 2, 2, trim);
  ctx.fillStyle = trim;
  ctx.textAlign = 'center';
  ctx.font = 'bold 9px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(wide ? 'DRILL SHED' : 'RUSTWATER', x + w / 2, signY + 7);

  const chimney = Math.floor(x + w * .78);
  rect(ctx, chimney, roofTop - 15, 7, 16, '#49483c');
  rect(ctx, chimney + 1, roofTop - 14, 3, 14, '#7b6e54');
  rect(ctx, chimney - 1, roofTop - 16, 9, 3, '#424238');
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

function drawInfrastructure(ctx, id, x, y, lights) {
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
    lights.push({ x: x + 12, y: y + 6, radius: 126, power: .92, warm: true });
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

function drawPlayer(ctx, player, action, clock) {
  const x = Math.round(player.x);
  const y = Math.round(player.y + (player.h ?? player.height ?? 30));
  const facing = player.facing < 0 ? -1 : 1;
  const walking = Math.abs(player.vx ?? 0) > 10 && player.grounded;
  const step = walking ? Math.sin(clock * 18) : 0;
  const bob = walking ? Math.round(Math.abs(step)) : 0;
  ctx.save();
  ctx.translate(x + (player.w ?? player.width ?? 18) / 2, y);
  ctx.scale(facing, 1);
  rect(ctx, -10, -2, 21, 2, 'rgba(24,28,26,.42)');
  rect(ctx, -6 + Math.round(step * 2), -9, 5, 7, '#4c4a49');
  rect(ctx, 1 - Math.round(step * 2), -9, 5, 7, '#655b52');
  rect(ctx, -7 + Math.round(step * 2), -3, 7, 3, '#2d3333');
  rect(ctx, 1 - Math.round(step * 2), -3, 8, 3, '#353d3b');
  rect(ctx, 3 - Math.round(step * 2), -3, 5, 1, '#817261');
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
    const swing = .5 + Math.sin(clock * 22) * .5;
    ctx.save();
    ctx.translate(4, -20);
    ctx.rotate(aim - 1.53 * swing);
    stroke(ctx, [[0, 0], [5, 1], [9, -1]], '#a77151', 4);
    rect(ctx, 7, -3, 4, 4, '#ddb58a');
    stroke(ctx, [[7, 1], [20, 0]], '#a8784f', 2);
    stroke(ctx, [[17, -5], [21, 0], [18, 5]], '#bbc3b6', 2);
    ctx.restore();
  } else {
    const hand = Math.round(step * 2);
    rect(ctx, 4, -21, 4, 9, '#ae7954');
    rect(ctx, 6 + hand, -15, 3, 4, '#d9a681');
    stroke(ctx, [[6 + hand, -12], [13 + hand, -16]], '#926649', 2);
    stroke(ctx, [[9 + hand, -20], [13 + hand, -16], [15 + hand, -12]], '#a2aba1', 2);
  }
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

function drawTarget(ctx, target, color, fill, w = 1, h = 1) {
  const tx = target.tx ?? target.x;
  const ty = target.ty ?? target.y;
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
  const x = tx * TILE;
  const y = ty * TILE;
  const width = w * TILE;
  const height = h * TILE;
  if (fill) rect(ctx, x + 1, y + 1, width - 2, height - 2, fill);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + .5, y + .5, width - 1, height - 1);
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + width - 1, y, -1, 1], [x, y + height - 1, 1, -1], [x + width - 1, y + height - 1, -1, -1]]) {
    rect(ctx, cx + Math.min(0, dx * 5), cy, 6, 2, color);
    rect(ctx, cx, cy + Math.min(0, dy * 5), 2, 6, color);
  }
}

function setCanvasSize(canvas, width, height, ratio) {
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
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
        if (ty >= ground && (id === MAT.AIR || id === MAT.LADDER || id === MAT.LIGHT || id === MAT.PLATFORM)) {
          ctx.drawImage(this.caves[Math.floor(variant * 4)], x, y);
          if (world.isSolid(tx, ty - 1)) rect(ctx, x, y, TILE, 3, 'rgba(21,24,30,.57)');
          if (world.isSolid(tx - 1, ty)) rect(ctx, x, y, 3, TILE, 'rgba(21,24,30,.44)');
        }
        if (id === MAT.AIR) continue;
        if (id === MAT.LADDER || id === MAT.LIGHT || id === MAT.PLATFORM) {
          drawInfrastructure(ctx, id, x, y, lights);
          continue;
        }
        ctx.drawImage(this.tile(id, Math.floor(variant * 6)), x, y);
        if (ty === ground && id !== MAT.BRICK && !world.isSolid(tx, ty - 1)) {
          drawSurfaceGrass(ctx, tx, ty, id);
        } else if (world.get(tx, ty - 1) === MAT.AIR) {
          rect(ctx, x, y, TILE, 1, 'rgba(187,157,126,.38)');
          rect(ctx, x + 3, y + 1, 8, 1, 'rgba(185,147,118,.2)');
        }
        if (world.get(tx + 1, ty) === MAT.AIR && ty > ground) rect(ctx, x + TILE - 1, y, 1, TILE, 'rgba(23,26,30,.6)');
        if (world.isReinforced?.(tx, ty)) {
          rect(ctx, x + 1, y + 1, 3, 1, '#a98e62');
          rect(ctx, x + 1, y + 1, 1, 3, '#a98e62');
          rect(ctx, x + 20, y + 22, 3, 1, '#a98e62');
          rect(ctx, x + 22, y + 20, 1, 2, '#a98e62');
        }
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
    const actor = game.player;
    const x = actor.x + (actor.w ?? actor.width ?? 18) / 2;
    const y = actor.y + (actor.h ?? actor.height ?? 30) * .28;
    const lightRadius = game.lightRadius ?? actor.lightRadius ?? 112;
    lights.push({ x, y, radius: lightRadius, power: .96, warm: true });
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
    const clock = game.tick ?? game.time ?? performance.now() / 1000;
    const bounds = { left: camera.x, right: camera.x + width, top: camera.y, bottom: camera.y + height };
    const surfaceY = game.world.surfaceY(Math.floor(game.player.x / TILE)) * TILE;
    const lights = [];
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = false;
    rect(ctx, 0, 0, width, height, '#27292f');
    drawSky(ctx, width, height, camera, surfaceY);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    if (camera.y < surfaceY + 42) {
      drawSurfaceProps(ctx, game.world, bounds.left, bounds.right);
      const buildings = game.towns ?? [];
      for (let i = 0; i < buildings.length - 1; i++) {
        const a = buildings[i];
        const b = buildings[i + 1];
        if (a.x + a.w > bounds.left - 100 && b.x < bounds.right + 100 && b.x - a.x < 260) drawPowerline(ctx, a, b);
      }
      for (const building of buildings) {
        if (building.x + building.w < bounds.left - 20 || building.x > bounds.right + 20) continue;
        drawBuilding(ctx, building);
      }
      if (bounds.left < 188 && bounds.right > 26) drawSurfaceSign(ctx, game.world, clock);
    }
    this.terrain(game.world, bounds, lights);
    drawCracks(ctx, game.mining);
    const action = game.player.mining ? game.mining : null;
    drawPlayer(ctx, game.player, action, clock);
    for (const particle of game.particles ?? []) {
      const size = particle.size ?? 3;
      ctx.globalAlpha = clamp(particle.alpha ?? (particle.life ?? 1) / (particle.maxLife ?? .5), 0, 1);
      rect(ctx, Math.round(particle.x), Math.round(particle.y), size, size, particle.color ?? '#c0a184');
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this.lighting(game, camera, lights, surfaceY);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    if (game.target && game.world.get(game.target.tx, game.target.ty) !== MAT.AIR) {
      const active = game.target.valid !== false;
      drawTarget(ctx, game.target, active ? '#e4be85' : '#8a8076', active ? 'rgba(224,182,124,.082)' : undefined);
    }
    ctx.restore();
  }
}
