import { AIR, MAT, MATERIALS, TILE, World } from './world.js';
import { FieldAudio } from './audio.js';
import { BUILD, Factory, resourceInfo } from './industry.js';
import { bodyIsBlocked, clearLine, createPlayer, stepPlayer } from './player.js';
import { GAME_VERSION, SAVE_VERSION, WORLD_GENERATION_VERSION } from './save.js';
import { FIELD_PICK, PICKS, SHOPS, districtAt, nearbyShop, pavedTile, quoteKits, quotePurchase, quoteSale, shopFootprint } from './town.js';

export const START_SEED = 'TF-0248';
export { FIELD_PICK, GAME_VERSION };
const RESCUE_COOLDOWN = 180;
const MAX_PARTICLES = 150;
const START_KITS = Object.freeze({ ladder: 12, block: 10, platform: 6, lamp: 3, crate: 1 });
const BUILT_TILES = new Set([MAT.BRICK, MAT.PLATFORM, MAT.LADDER, MAT.LIGHT]);
const tileAt = value => Math.floor(value / TILE);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const count = value => Number.isSafeInteger(value) ? Math.max(0, value) : 0;

export class Game {
  constructor(saved = {}, seed = START_SEED) {
    saved ??= {};
    this.world = new World(seed, saved.world);
    this.player = createPlayer(saved.player);
    this.inventory = Object.create(null);
    for (const [key, amount] of Object.entries(saved.inventory ?? {})) {
      if ((resourceInfo(key) || Object.hasOwn(BUILD, key)) && count(amount)) this.inventory[key] = amount;
    }
    if (!saved.kitGranted) {
      for (const [id, quantity] of Object.entries(START_KITS)) {
        this.inventory[id] = Math.min(Number.MAX_SAFE_INTEGER, (this.inventory[id] ?? 0) + quantity);
      }
    }
    this.factory = new Factory(saved.factory);
    this.factoryElapsed = 0;
    this.buildMode = false;
    this.removeMode = false;
    this.buildKit = 'ladder';
    this.buildDir = 1;
    this.credits = count(saved.credits);
    this.ownedPicks = [...new Set([FIELD_PICK.id, ...(saved.ownedPicks ?? []).filter(id => Object.hasOwn(PICKS, id))])];
    this.equippedPick = this.ownedPicks.includes(saved.equippedPick) ? saved.equippedPick : FIELD_PICK.id;
    this.stats = { mined: count(saved.stats?.mined), copper: count(saved.stats?.copper),
      deepest: count(saved.stats?.deepest), sold: count(saved.stats?.sold),
      placed: count(saved.stats?.placed), machines: count(saved.stats?.machines) };
    this.settings = { controls: 'auto', sound: true, volume: 0.65, ...saved.settings };
    this.camera = { x: 0, y: 0, ready: false };
    this.target = null;
    this.mining = null;
    this.time = 0;
    this.rescueWait = count(saved.rescueWait);
    this.particles = [];
    this.towns = SHOPS;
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
    return districtAt(this.player.x);
  }

  get nearbyShop() { return nearbyShop(this.player); }

  get nearbyMachine() {
    const tx = tileAt(this.player.x + this.player.width / 2);
    const ty = tileAt(this.player.y + this.player.height / 2);
    if (this.target) {
      const { tx: x, ty: y } = this.target;
      const aimed = this.factory.at(x, y);
      if (aimed && this.canReach(x, y, 4.5)) return aimed;
    }
    let closest = null;
    let distance = 3.2;
    for (let y = ty - 3; y <= ty + 3; y++) {
      for (let x = tx - 3; x <= tx + 3; x++) {
        const machine = this.factory.at(x, y);
        const offset = Math.hypot(x - tx, y - ty);
        if (!machine || offset >= distance || !this.canReach(x, y, 4.5)) continue;
        closest = machine;
        distance = offset;
      }
    }
    return closest;
  }

  get pick() { return PICKS[this.equippedPick]; }

  get area() {
    if (!this.depth) return 'Surface';
    if (this.depth < 13) return 'The Shallows';
    if (this.depth < 28) return 'Copper Strata';
    return 'Lower Rock';
  }

  get sampleCount() { return this.resources().reduce((total, item) => total + item.count, 0); }

  resources() {
    return Object.entries(this.inventory).flatMap(([key, amount]) => {
      const material = resourceInfo(key);
      return amount > 0 && material ? [{ key, name: material.name, count: amount,
        color: material.accent ?? material.color, description: material.description ?? 'Processed material' }] : [];
    });
  }

  kits() { return Object.values(BUILD).filter(kit => this.inventory[kit.id] > 0); }

  snapshot() {
    return {
      version: SAVE_VERSION,
      gameVersion: GAME_VERSION,
      worldGenerationVersion: WORLD_GENERATION_VERSION,
      world: this.world.snapshot(),
      player: { x: this.player.x, y: this.player.y, facing: this.player.facing },
      inventory: { ...this.inventory },
      credits: this.credits,
      ownedPicks: this.ownedPicks.slice(),
      equippedPick: this.equippedPick,
      kitGranted: true,
      factory: this.factory.snapshot(),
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

  equipPick(id) {
    if (!this.ownedPicks.includes(id)) return false;
    this.equippedPick = id;
    this.mining = null;
    return true;
  }

  buyPick(id) {
    const result = quotePurchase(this.nearbyShop, id, this.credits, this.ownedPicks);
    if (!result.ok) return result;
    this.credits = result.credits;
    this.ownedPicks = result.ownedPicks;
    this.equipPick(id);
    this.audio.confirm();
    return result;
  }

  sellSamples(key, quantity) {
    const result = quoteSale(this.nearbyShop, this.inventory, this.credits, key, quantity);
    if (!result.ok) return result;
    this.inventory = result.inventory;
    this.credits = result.credits;
    this.stats.sold = Math.min(Number.MAX_SAFE_INTEGER, this.stats.sold + result.count);
    this.audio.confirm();
    return result;
  }

  buyKits(id, amount) {
    const result = quoteKits(this.nearbyShop, id, amount, this.credits, this.inventory);
    if (!result.ok) return result;
    this.credits = result.credits;
    this.inventory = result.inventory;
    this.audio.confirm();
    return result;
  }

  selectKit(id) {
    if (!Object.hasOwn(BUILD, id) || !this.inventory[id]) return false;
    this.buildKit = id;
    this.buildMode = true;
    this.removeMode = false;
    this.mining = null;
    return true;
  }

  get placedPreview() {
    if (!this.buildMode || !this.target) return null;
    const { tx, ty } = this.target;
    const build = BUILD[this.buildKit];
    const object = this.factory.at(tx, ty);
    const footprint = this.removeMode && object ? BUILD[object.id] : build;
    const preview = { tx: this.removeMode && object ? object.x : tx, ty: this.removeMode && object ? object.y : ty,
      targetX: tx, targetY: ty, w: footprint.w, h: footprint.h,
      id: footprint.id, dir: this.buildDir, removing: this.removeMode, valid: false };
    if (!this.canReach(tx, ty, 5.5)) return { ...preview, reason: 'Move closer to a clear placement site.' };
    if (this.removeMode) {
      const tile = this.world.get(tx, ty);
      const starterShaft = tile === MAT.LADDER && tx === 2 && ty >= -1 && ty <= 10;
      const valid = !starterShaft && (Boolean(object) || BUILT_TILES.has(tile));
      return { ...preview, valid, reason: starterShaft ? 'The shaft ladder is permanent.' : 'No construction here.' };
    }
    for (let dy = 0; dy < build.h; dy++) {
      for (let dx = 0; dx < build.w; dx++) {
        if (shopFootprint(tx + dx, ty + dy)) return { ...preview, reason: 'Keep shop entrances clear.' };
      }
    }
    const result = this.factory.preview(this.buildKit, tx, ty, this.buildDir, this.world, this.inventory, this.player,
      (x, y) => !pavedTile(x, y));
    return { ...preview, valid: result.ok, reason: result.reason, cells: result.cells };
  }

  placeOrRemove() {
    const preview = this.placedPreview;
    if (!preview?.valid) return { ok: false, reason: preview?.reason || 'Aim at a tile to build.' };
    const { targetX, targetY } = preview;
    const result = this.removeMode ? this.factory.remove(targetX, targetY, this.inventory, this.world)
      : this.factory.place(this.buildKit, targetX, targetY, this.buildDir, this.world, this.inventory, this.player,
        (x, y) => !pavedTile(x, y));
    if (result.ok) {
      if (!this.removeMode) {
        this.stats.placed++;
        if (result.object) this.stats.machines++;
      }
      this.player.building = 0.28;
      this.audio.confirm();
    }
    return result;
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
      if (resourceInfo(key)) this.inventory[key] -= Math.ceil(this.inventory[key] * 0.25);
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

  canReach(tx, ty, reach = this.pick.reach) {
    const { x, y, width, height } = this.player;
    const ox = x + width * 0.5;
    const oy = y + height * 0.48;
    return Math.hypot((tx + 0.5) * TILE - ox, (ty + 0.5) * TILE - oy) <= reach * TILE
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
    if (pavedTile(tx, ty)) {
      this.announce('Shop foundations are protected.');
      return;
    }
    if (material.hardness > this.pick.hardness) {
      this.mining = null;
      this.announce(id === MAT.BEDROCK ? 'Bedrock cannot be mined.'
        : `${material.name} needs a tier ${material.hardness} pickaxe.`);
      return;
    }
    if (this.mining?.tx !== tx || this.mining.ty !== ty || this.mining.id !== id) {
      this.mining = { tx, ty, id, progress: 0, nextDust: 0.18 };
    }
    this.player.mining = true;
    this.player.facing = (tx + 0.5) * TILE < this.player.x + this.player.width / 2 ? -1 : 1;
    this.mining.progress += dt * this.pick.speed / material.time;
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
    this.player.building = Math.max(0, (this.player.building ?? 0) - dt);
    this.mine(dt, input.mine && !this.buildMode);
    if (this.factory.objects.length) {
      this.factoryElapsed += dt;
      if (this.factoryElapsed >= 0.08) {
        this.factory.step(this.factoryElapsed, this.world, (x, y) => !pavedTile(x, y));
        this.factoryElapsed = 0;
      }
    }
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
    if (!this.stats.sold) return { title: 'Sell your first samples',
      description: 'Walk east to the Ore Exchange and sell the minerals you found.', progress: 0, max: 1 };
    if (!this.ownedPicks.includes('iron_pick')) return { title: 'Upgrade your pickaxe',
      description: 'Buy an iron pick at Rustwater Supply. It can cut limestone and iron ore.',
      progress: Math.min(this.credits, PICKS.iron_pick.cost), max: PICKS.iron_pick.cost };
    if (!this.stats.placed) return { title: 'Build your first access',
      description: 'Select a ladder or lamp from your pack. Use Build to place it in an open tile.',
      progress: 0, max: 1 };
    if (!this.stats.machines) return { title: 'Install a machine',
      description: 'Place a crate or buy a machine from Foundry Supply, east of Rustwater.',
      progress: 0, max: 1 };
    if (!this.ownedPicks.includes('steel_pick')) return { title: 'Find Highland Forge',
      description: 'Head west to Highland Junction for a steel pickaxe that can cut granite and quartz.',
      progress: Math.min(this.credits, PICKS.steel_pick.cost), max: PICKS.steel_pick.cost };
    return { title: 'Trace the lower caverns',
      description: 'Follow the vein into the shallow caves. Use the ladder to return to the surface.',
      progress: Math.min(this.stats.deepest, 10), max: 10 };
  }
}
