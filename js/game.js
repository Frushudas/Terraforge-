import { AIR, MAT, MATERIALS, TILE, World } from './world.js';
import { FieldAudio } from './audio.js';
import { bodyIsBlocked, clearLine, createPlayer, stepPlayer } from './player.js';

export const START_SEED = 'TF-0248';
export const GAME_VERSION = '0.2.0';
export const FIELD_PICK = Object.freeze({ id: 'tool', name: 'Field Pick', hardness: 1, reach: 4.25 });
const RESCUE_COOLDOWN = 180;
const MAX_PARTICLES = 150;
const resourceByKey = new Map(MATERIALS.filter(material => material.value > 0).map(material => [material.key, material]));
const tileAt = value => Math.floor(value / TILE);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const count = value => Number.isSafeInteger(value) ? Math.max(0, value) : 0;

// The original site structures mark the trail to the shaft.
const WORKSITE = Object.freeze([
  { id: 'survey', name: 'Rustwater Survey', type: 'outpost', x: 195, y: -101, w: 150, h: 101 },
  { id: 'shed', name: 'Drill Shed', type: 'shed', x: 390, y: -110, w: 162, h: 110 },
]);

export class Game {
  constructor(saved = {}, seed = START_SEED) {
    saved ??= {};
    this.world = new World(seed, saved.world);
    this.player = createPlayer(saved.player);
    this.inventory = Object.create(null);
    for (const [key, amount] of Object.entries(saved.inventory ?? {})) {
      if (resourceByKey.has(key) && count(amount)) this.inventory[key] = amount;
    }
    this.stats = { mined: count(saved.stats?.mined), copper: count(saved.stats?.copper), deepest: count(saved.stats?.deepest) };
    this.settings = { controls: 'auto', sound: true, volume: 0.65, ...saved.settings };
    this.camera = { x: 0, y: 0, ready: false };
    this.target = null;
    this.mining = null;
    this.time = 0;
    this.rescueWait = count(saved.rescueWait);
    this.particles = [];
    this.towns = WORKSITE;
    this.lightRadius = 113;
    this.audio = new FieldAudio(this.settings.sound, this.settings.volume);
    this.lastNoticeAt = -100;
    this.noticeText = '';
    this.footstepAt = 0;
    if (bodyIsBlocked(this.world, this.player)) this.resetPosition();
  }

  get depth() {
    const { x, y, width, height } = this.player;
    return Math.max(0, this.world.depthAt(tileAt(x + width * 0.5), tileAt(y + height - 1)));
  }

  get location() {
    if (this.player.x < -312 || this.player.x > 1464) return 'The Backcountry';
    return 'Rustwater Outpost';
  }

  get area() {
    if (!this.depth) return 'Surface';
    if (this.depth < 13) return 'The Shallows';
    if (this.depth < 28) return 'Copper Strata';
    return 'Lower Rock';
  }

  get sampleCount() { return Object.values(this.inventory).reduce((total, held) => total + held, 0); }

  resources() {
    return Object.entries(this.inventory).filter(([, amount]) => amount > 0).map(([key, amount]) => {
      const material = resourceByKey.get(key);
      return { key, name: material.name, count: amount, color: material.accent, description: material.description };
    });
  }

  snapshot() {
    return {
      version: 2,
      gameVersion: GAME_VERSION,
      worldGenerationVersion: 1,
      world: this.world.snapshot(),
      player: { x: this.player.x, y: this.player.y, facing: this.player.facing },
      inventory: { ...this.inventory },
      stats: { ...this.stats },
      settings: { ...this.settings },
      rescueWait: Math.ceil(this.rescueWait),
    };
  }

  pickup(material) {
    if (material.value <= 0) return;
    this.inventory[material.key] = (this.inventory[material.key] ?? 0) + 1;
    this.stats.mined++;
    if (material.id === MAT.COPPER) this.stats.copper++;
  }

  announce(message) {
    if (this.noticeText === message && this.time - this.lastNoticeAt < 2.4) return;
    this.lastNoticeAt = this.time;
    this.noticeText = message;
    this.onNotice?.(message);
  }

  resetPosition() {
    const spawn = createPlayer();
    this.player = createPlayer({ x: spawn.x, y: -6 * TILE });
    for (const offset of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const x = spawn.x + offset * TILE;
      const tx = tileAt(x + spawn.width * 0.5);
      const floor = this.world.surfaceY(tx);
      if (!this.world.isSolid(tx, floor)) continue;
      const surfacePlayer = createPlayer({ x, y: floor * TILE - spawn.height });
      if (bodyIsBlocked(this.world, surfacePlayer)) continue;
      this.player = surfacePlayer;
      break;
    }
    this.camera.ready = false;
  }

  rescue() {
    if (this.depth < 2 || this.rescueWait > 0) return false;
    for (const key of Object.keys(this.inventory)) {
      this.inventory[key] -= Math.ceil(this.inventory[key] * 0.25);
    }
    this.resetPosition();
    this.rescueWait = RESCUE_COOLDOWN;
    this.announce('Recovered to the surface. Some loose samples were lost.');
    return true;
  }

  setTarget(x, y) {
    const tx = tileAt(x);
    const ty = tileAt(y);
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
      this.target = null;
      return;
    }
    this.target = { tx, ty, valid: this.canReach(tx, ty) };
  }

  canReach(tx, ty) {
    const { x, y, width, height } = this.player;
    const ox = x + width * 0.5;
    const oy = y + height * 0.48;
    return Math.hypot((tx + 0.5) * TILE - ox, (ty + 0.5) * TILE - oy) <= FIELD_PICK.reach * TILE
      && clearLine(this.world, ox, oy, tx, ty);
  }

  dust(tx, ty, material, amount) {
    const x = (tx + 0.5) * TILE;
    const y = (ty + 0.5) * TILE;
    for (let i = 0; i < amount && this.particles.length < MAX_PARTICLES; i++) {
      const life = 0.23 + Math.random() * 0.4;
      this.particles.push({ x: x + (Math.random() - 0.5) * TILE * 0.65,
        y: y + (Math.random() - 0.5) * TILE * 0.65, vx: (Math.random() - 0.5) * 112,
        vy: -18 - Math.random() * 98, life, maxLife: life, color: i % 3 ? material.accent : material.color,
        size: 1.4 + Math.random() * 3.2 });
    }
  }

  mine(dt, held) {
    this.player.mining = false;
    if (this.target) this.target.valid = this.canReach(this.target.tx, this.target.ty);
    if (!held || !this.target?.valid) {
      if (this.mining) {
        this.mining.progress -= dt * 1.3;
        if (this.mining.progress <= 0) this.mining = null;
      }
      return;
    }
    const { tx, ty } = this.target;
    const id = this.world.get(tx, ty);
    const material = MATERIALS[id];
    if (id === AIR || (material.value <= 0 && id !== MAT.BEDROCK)) {
      this.mining = null;
      return;
    }
    if (material.hardness > FIELD_PICK.hardness) {
      this.mining = null;
      this.announce(id === MAT.BEDROCK ? 'Bedrock cannot be mined.' : `The field pick is too soft for ${material.name.toLowerCase()}.`);
      return;
    }
    if (this.mining?.tx !== tx || this.mining.ty !== ty || this.mining.id !== id) {
      this.mining = { tx, ty, id, progress: 0, nextDust: 0.18 };
    }
    this.player.mining = true;
    this.player.facing = (tx + 0.5) * TILE < this.player.x + this.player.width / 2 ? -1 : 1;
    this.mining.progress += dt / material.time;
    if (this.mining.progress >= this.mining.nextDust && this.mining.progress < 1) {
      this.mining.nextDust += 0.23;
      this.dust(tx, ty, material, 3);
      this.audio.hit(material);
    }
    if (this.mining.progress < 1) return;
    if (this.world.set(tx, ty, AIR)) {
      this.pickup(material);
      this.dust(tx, ty, material, 13);
      this.audio.hit(material, true);
    }
    this.mining = null;
  }

  update(dt, input) {
    this.time += dt;
    this.rescueWait = Math.max(0, this.rescueWait - dt);
    stepPlayer(this.world, this.player, input, dt);
    this.mine(dt, input.mine);
    this.stats.deepest = Math.max(this.stats.deepest, this.depth);
    if (this.player.grounded && Math.abs(this.player.vx) > 40 && this.time >= this.footstepAt) {
      this.footstepAt = this.time + (input.run ? 0.23 : 0.31);
      this.audio.step();
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 275 * dt;
    }
  }

  follow(dt, width, height, touch) {
    if (!width || !height) return;
    const { x, y, width: playerWidth, height: playerHeight } = this.player;
    const foot = y + playerHeight;
    const horizontal = width * (touch ? 0.38 : 0.275);
    const vertical = height * (0.32 + clamp(foot / (TILE * 12), 0, 1) * 0.13);
    const wantedX = x + playerWidth * 0.5 - horizontal;
    const wantedY = foot - vertical;
    if (!this.camera.ready) {
      Object.assign(this.camera, { x: wantedX, y: wantedY, ready: true });
      return;
    }
    const ease = 1 - Math.exp(-Math.max(0, dt) * 4.7);
    this.camera.x += (wantedX - this.camera.x) * ease;
    this.camera.y += (wantedY - this.camera.y) * ease;
  }

  objective() {
    if (this.stats.mined < 6) return { title: 'Break new ground',
      description: 'Hold Mine on nearby terrain to collect six samples.', progress: this.stats.mined, max: 6 };
    if (this.stats.copper < 3) return { title: 'Follow the copper',
      description: 'Take the ladder below Rustwater and look for orange seams.', progress: this.stats.copper, max: 3 };
    return { title: 'Trace the lower caverns',
      description: 'Follow the vein into the shallow caves. Use the ladder to return to the surface.',
      progress: Math.min(this.stats.deepest, 10), max: 10 };
  }
}
