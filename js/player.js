import { MAT, TILE, WORLD_DEPTH, WORLD_HALF_WIDTH, isPlatform } from './world.js';

const EDGE = 0.001;
const GRAVITY = 845;
const MAX_FALL_SPEED = 510;
const WALK_SPEED = 146;
const RUN_SPEED = 205;
const CLIMB_SPEED = 118;

const tileAt = value => Math.floor(value / TILE);
const approach = (value, target, amount) =>
  value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);

export function createPlayer(saved = {}) {
  const inside = (value, fallback, min, max) => Number.isFinite(value)
    ? Math.max(min, Math.min(max, value)) : fallback;
  return {
    x: inside(saved.x, 100, -WORLD_HALF_WIDTH * TILE, (WORLD_HALF_WIDTH - 1) * TILE),
    y: inside(saved.y, -34, -TILE * 64, WORLD_DEPTH * TILE - 34),
    width: 15,
    height: 34,
    w: 15,
    h: 34,
    vx: 0,
    vy: 0,
    facing: saved.facing === -1 ? -1 : 1,
    grounded: false,
    climbing: false,
    coyote: 0,
    jumpBuffer: 0,
    walkPhase: 0,
    mining: false,
  };
}

export function tileOverlapsBody(body, tx, ty) {
  const left = tx * TILE;
  const top = ty * TILE;
  return body.x < left + TILE && body.x + body.width > left
    && body.y < top + TILE && body.y + body.height > top;
}

export function bodyIsBlocked(world, body) {
  for (let ty = tileAt(body.y + EDGE); ty <= tileAt(body.y + body.height - EDGE); ty++) {
    for (let tx = tileAt(body.x + EDGE); tx <= tileAt(body.x + body.width - EDGE); tx++) {
      if (world.isSolid(tx, ty)) return true;
    }
  }
  return false;
}

// Ramps use a one-way sloped surface so the underside of an elevated ramp remains clear.
export function rampSurface(world, x, width, foot, above, below) {
  let surface = Infinity;
  for (let ty = tileAt(foot - above - EDGE); ty <= tileAt(foot + below + EDGE); ty++) {
    for (let tx = tileAt(x + EDGE); tx <= tileAt(x + width - EDGE); tx++) {
      const tile = world.get(tx, ty);
      if (tile !== MAT.RAMP_RIGHT && tile !== MAT.RAMP_LEFT) continue;
      const start = tx * TILE;
      const highEdge = tile === MAT.RAMP_RIGHT
        ? Math.min(TILE, x + width - start) : Math.max(0, x - start);
      const y = ty * TILE + (tile === MAT.RAMP_RIGHT ? TILE - highEdge : highEdge);
      if (y >= foot - above - EDGE && y <= foot + below + EDGE) surface = Math.min(surface, y);
    }
  }
  return surface;
}

export function climbRamp(world, body, nextX) {
  if (!body.grounded || body.vy < 0 || nextX === body.x) return;
  const foot = body.y + body.height;
  const next = rampSurface(world, nextX, body.width, foot, Math.abs(nextX - body.x), 0);
  if (next < foot && !bodyIsBlocked(world, { ...body, x: nextX, y: next - body.height })) {
    body.y = next - body.height;
  }
}

function onLadder(world, player) {
  const tx = tileAt(player.x + player.width * 0.5);
  const top = tileAt(player.y + player.height * 0.3);
  const foot = tileAt(player.y + player.height - EDGE);
  return world.get(tx, top) === MAT.LADDER || world.get(tx, foot) === MAT.LADDER
    || world.get(tx, foot + 1) === MAT.LADDER;
}

function moveHorizontal(world, player, dt) {
  if (!player.vx) return;
  const movingRight = player.vx > 0;
  const next = player.x + player.vx * dt;
  climbRamp(world, player, next);
  const tx = tileAt(movingRight ? next + player.width - EDGE : next + EDGE);
  const top = tileAt(player.y + EDGE);
  const bottom = tileAt(player.y + player.height - EDGE);
  for (let ty = top; ty <= bottom; ty++) {
    if (!world.isSolid(tx, ty)) continue;
    player.x = movingRight ? tx * TILE - player.width : (tx + 1) * TILE;
    player.vx = 0;
    return;
  }
  player.x = next;
}

function moveVertical(world, player, dt, drop) {
  if (!player.vy) return;
  const wasGrounded = player.grounded;
  const descending = player.vy > 0;
  const next = player.y + player.vy * dt;
  const ty = tileAt(descending ? next + player.height : next + EDGE);
  const left = tileAt(player.x + EDGE);
  const right = tileAt(player.x + player.width - EDGE);
  player.grounded = false;
  const floor = descending
    ? world.floor?.(player.x, player.x + player.width, player.y + player.height, next + player.height)
    : null;
  if (descending) {
    if (Number.isFinite(floor) && floor <= ty * TILE + EDGE) {
      player.y = floor - player.height;
      player.grounded = true;
      player.vy = 0;
      return;
    }
  }
  for (let tx = left; tx <= right; tx++) {
    const tile = world.get(tx, ty);
    const platform = descending && !drop && isPlatform(tile)
      && player.y + player.height <= ty * TILE + EDGE;
    if (!platform && !world.isSolid(tx, ty)) continue;
    player.y = descending ? ty * TILE - player.height : (ty + 1) * TILE;
    player.grounded = descending;
    player.vy = 0;
    return;
  }
  if (descending) {
    const ramp = rampSurface(world, player.x, player.width, player.y + player.height, 0,
      next - player.y + (wasGrounded ? Math.abs(player.vx) * dt : 0));
    const surface = Math.min(ramp, floor ?? Infinity);
    if (Number.isFinite(surface)) {
      player.y = surface - player.height;
      player.grounded = true;
      player.vy = 0;
      return;
    }
  }
  player.y = next;
}

export function stepPlayer(world, player, input, dt) {
  player.jumpBuffer = input.jumpPressed ? 0.13 : Math.max(0, player.jumpBuffer - dt);
  player.coyote = player.grounded ? 0.10 : Math.max(0, player.coyote - dt);
  const ladder = onLadder(world, player);
  player.climbing = ladder && (Boolean(input.y) || player.climbing);
  if (input.x) player.facing = Math.sign(input.x);
  const speed = player.climbing ? 104 : input.run ? RUN_SPEED : WALK_SPEED;
  const acceleration = player.grounded || player.climbing ? 1540 : 970;
  player.vx = approach(player.vx, input.x * speed, acceleration * dt);
  if (player.jumpBuffer && (player.coyote || player.climbing)) {
    player.vy = -320;
    player.grounded = false;
    player.climbing = false;
    player.coyote = 0;
    player.jumpBuffer = 0;
  } else if (player.climbing) {
    player.vy = input.y * CLIMB_SPEED;
    if (player.vy) player.grounded = false;
  } else {
    player.vy = Math.min(player.vy + GRAVITY * dt, MAX_FALL_SPEED);
  }
  moveHorizontal(world, player, dt);
  moveVertical(world, player, dt, input.y > 0 || player.climbing);
  player.walkPhase = (player.walkPhase + (Math.abs(player.vx) + (player.climbing ? Math.abs(player.vy) : 0)) * dt * 0.095) % (2 * Math.PI);
}

export function clearLine(world, originX, originY, tx, ty, goalMustBeOpen = false) {
  const dx = (tx + 0.5) * TILE - originX;
  const dy = (ty + 0.5) * TILE - originY;
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const deltaX = TILE / Math.abs(dx);
  const deltaY = TILE / Math.abs(dy);
  let x = tileAt(originX);
  let y = tileAt(originY);
  let crossingX = dx ? ((x + Number(stepX > 0)) * TILE - originX) / dx : Infinity;
  let crossingY = dy ? ((y + Number(stepY > 0)) * TILE - originY) / dy : Infinity;
  while (x !== tx || y !== ty) {
    if (crossingX < crossingY) {
      x += stepX;
      crossingX += deltaX;
    } else if (crossingY < crossingX) {
      y += stepY;
      crossingY += deltaY;
    } else {
      if (world.isSolid(x + stepX, y) && world.isSolid(x, y + stepY)) return false;
      x += stepX;
      y += stepY;
      crossingX += deltaX;
      crossingY += deltaY;
    }
    if (x === tx && y === ty) break;
    if (world.isSolid(x, y)) return false;
  }
  return !goalMustBeOpen || !world.isSolid(tx, ty);
}
