import { AIR, MAT, MATERIALS, TILE, World, isCalendarDate } from './world.js';
import { FieldAudio } from './audio.js';
import { DRILL_BITS, LIGHTS, SCANNERS, VEHICLES, cargoCount, createVehicle, installDrillBit, scanWorld, stepVehicle } from './equipment.js';
import { BUILD, Factory, constructionKitForTile, resourceInfo } from './industry.js';
import { Infrastructure } from './infrastructure.js';
import { bodyIsBlocked, clearLine, createPlayer, stepPlayer, tileOverlapsBody } from './player.js';
import { BATTERIES, CABLES, CHARGERS, LIFTS } from './power.js';
import { redeemReading, requiredTechnology, unlockTechnology } from './research.js';
import { GAME_VERSION, SAVE_VERSION } from './save.js';
import { FIELD_PICK, PICKS, SHOPS, districtAt, nearbyShop, pavedTile, quoteKits, quotePurchase, quoteSale, shopFootprint } from './town.js';

export const START_SEED = 'TF-0248';
export { FIELD_PICK, GAME_VERSION };
export const kitDefinition = id => Object.hasOwn(BUILD, id) ? BUILD[id] : Object.hasOwn(CABLES, id) ? CABLES[id] : null;
const RESCUE_COOLDOWN = 180;
const MAX_PARTICLES = 150;
const EFFICIENT_FACTORY = Object.freeze({ efficiency: 0.75 });
export const MAX_AWAY_FACTORY_SECONDS = 600;
const FACTORY_STEP_SECONDS = 0.1;
const START_KITS = Object.freeze({ ladder: 12, block: 10, platform: 6, lamp: 3, crate: 1, bit_standard: 1 });
const tileAt = value => Math.floor(value / TILE);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const count = value => Number.isSafeInteger(value) ? Math.max(0, value) : 0;
const increment = value => Math.min(Number.MAX_SAFE_INTEGER, value + 1);

export class Game {
  constructor(saved = {}, seed = START_SEED, now = Date.now()) {
    saved ??= {};
    this.world = new World(seed, saved.world, now, saved.worldGenerationVersion);
    this.player = createPlayer(saved.player);
    this.inventory = Object.create(null);
    for (const [key, amount] of Object.entries(saved.inventory ?? {})) {
      if ((resourceInfo(key) || kitDefinition(key) || Object.hasOwn(DRILL_BITS, key)) && count(amount)) this.inventory[key] = amount;
    }
    if (!saved.kitGranted) {
      for (const [id, quantity] of Object.entries(START_KITS)) {
        this.inventory[id] = Math.min(Number.MAX_SAFE_INTEGER, (this.inventory[id] ?? 0) + quantity);
      }
    }
    this.factory = new Factory(saved.factory);
    this.movementWorld = {
      isSolid: (x, y) => this.world.isSolid(x, y),
      get: (x, y) => this.world.get(x, y),
      set: (x, y, id) => this.world.set(x, y, id),
      floor: (...bounds) => this.infrastructure.liftFloor(this, ...bounds),
    };
    this.factoryElapsed = 0;
    this.factoryAwayAt = saved.factoryAwayAt ?? null;
    this.recovery = { ...saved.recovery };
    this.research = { points: saved.research?.points ?? 0, unlocked: [...(saved.research?.unlocked ?? [])],
      redeemed: [...(saved.research?.redeemed ?? [])] };
    this.quakeStrength = 0;
    this.eventNotice = '';
    this.vehicles = (saved.vehicles ?? []).filter(vehicle => VEHICLES[vehicle.id]).map(vehicle => ({
      ...createVehicle(vehicle.id, vehicle.x, vehicle.y), facing: vehicle.facing, cargo: { ...vehicle.cargo }, cell: vehicle.cell ?? null,
      ...(vehicle.bit ? { bit: vehicle.bit, bitWear: vehicle.bitWear } : {}),
    }));
    this.mounted = this.vehicles[saved.mounted] ? saved.mounted : null;
    this.gear = { light: 'basic', lights: ['basic'], scanner: null, scanners: [], energy: 100, ...saved.gear };
    this.gear.lights = [...this.gear.lights];
    this.gear.scanners = [...this.gear.scanners];
    this.infrastructure = new Infrastructure(saved.infrastructure);
    this.infrastructure.restoreLifts(this);
    this.scan = null;
    this.scanCooldown = 0;
    this.buildMode = false;
    this.removeMode = false;
    this.replaceMode = false;
    this.buildKit = 'ladder';
    this.buildDir = 1;
    this.credits = count(saved.credits);
    this.ownedPicks = [...new Set([FIELD_PICK.id, ...(saved.ownedPicks ?? []).filter(id => Object.hasOwn(PICKS, id))])];
    this.equippedPick = this.ownedPicks.includes(saved.equippedPick) ? saved.equippedPick : FIELD_PICK.id;
    if (!saved.infrastructure?.initialized) this.restoreLegacyBatteries();
    this.stats = { mined: count(saved.stats?.mined), copper: count(saved.stats?.copper),
      deepest: count(saved.stats?.deepest), sold: count(saved.stats?.sold),
      placed: count(saved.stats?.placed), machines: count(saved.stats?.machines) };
    this.settings = { controls: 'auto', sound: true, volume: 0.65, ...saved.settings };
    this.camera = { x: 0, y: 0, ready: false };
    this.target = null;
    this.aim = null;
    this.mining = null;
    this.time = 0;
    this.rescueWait = count(saved.rescueWait);
    this.particles = [];
    this.towns = SHOPS;
    this.audio = new FieldAudio(this.settings.sound, this.settings.volume);
    this.lastNoticeAt = -100;
    this.noticeText = '';
    this.footstepAt = 0;
    this.machineSoundAt = 0;
    if (!this.checkCalendar(now)) this.ensureSafePosition();
  }

  get depth() {
    const { x, y, width, height } = this.player;
    return Math.max(0, this.world.depthAt(tileAt(x + width * 0.5), tileAt(y + height - 1)));
  }

  get location() {
    return districtAt(this.player.x);
  }

  get nearbyShop() { return this.rig ? null : nearbyShop(this.player); }

  get rig() { return this.vehicles[this.mounted] ?? null; }

  get network() { return this.infrastructure.network; }

  get transit() { return this.infrastructure.transit; }

  get ridingLift() {
    const trip = this.transit;
    return this.rig ? Boolean(trip?.riders.includes(this.mounted)) : Boolean(trip?.passenger);
  }

  get cablePreview() { return this.infrastructure.cablePreview; }

  get cableMode() { return this.buildMode && Object.hasOwn(CABLES, this.buildKit); }

  get handBattery() { return this.infrastructure.cell(this.infrastructure.handCell); }

  get handheldCharge() {
    const cell = this.handBattery;
    return cell ? cell.charge / BATTERIES[cell.type].capacity * 100 : 0;
  }

  get lightRadius() { return Math.max(LIGHTS[this.gear.light]?.radius ?? 115, this.rig ? VEHICLES[this.rig.id].light : 0); }

  get nearbyRig() {
    if (this.rig) return this.rig;
    let best = null;
    let distance = 67;
    for (const rig of this.vehicles) {
      const gap = Math.hypot(rig.x + rig.width / 2 - this.player.x - this.player.width / 2,
        rig.y + rig.height / 2 - this.player.y - this.player.height / 2);
      if (gap >= distance) continue;
      const tx = tileAt(rig.x + rig.width / 2);
      const ty = tileAt(rig.y + rig.height / 2);
      if (!this.canReach(tx, ty)) continue;
      distance = gap;
      best = rig;
    }
    return best;
  }

  get nearbyMachine() {
    const accessible = machine => machine && (!this.rig || LIFTS[machine.id] || CHARGERS[machine.id]);
    const tx = tileAt(this.player.x + this.player.width / 2);
    const ty = tileAt(this.player.y + this.player.height / 2);
    if (this.target) {
      const { tx: x, ty: y } = this.target;
      const aimed = this.factory.at(x, y);
      if (accessible(aimed) && this.canReach(x, y, 4.5)) return aimed;
    }
    let closest = null;
    let distance = 3.2;
    for (let y = ty - 3; y <= ty + 3; y++) {
      for (let x = tx - 3; x <= tx + 3; x++) {
        const machine = this.factory.at(x, y);
        const offset = Math.hypot(x - tx, y - ty);
        if (!accessible(machine) || offset >= distance || !this.canReach(x, y, 4.5)) continue;
        closest = machine;
        distance = offset;
      }
    }
    return closest;
  }

  get nearbyDoor() {
    if (this.rig) return null;
    const doorAt = (x, y) => {
      const tile = this.world.get(x, y);
      return tile === MAT.DOOR_CLOSED || tile === MAT.DOOR_OPEN;
    };
    const aim = this.target;
    if (aim && doorAt(aim.tx, aim.ty) && this.canReach(aim.tx, aim.ty, 4)) return aim;
    const tx = tileAt(this.player.x + this.player.width / 2);
    const ty = tileAt(this.player.y + this.player.height / 2);
    for (const x of [tx, tx + this.player.facing, tx - this.player.facing]) {
      for (const y of [ty, ty + 1, ty - 1]) {
        if (doorAt(x, y) && this.canReach(x, y, 2)) return { tx: x, ty: y };
      }
    }
    return null;
  }

  toggleDoor(door) {
    const { tx, ty } = door;
    const tile = this.world.get(tx, ty);
    if (!this.canReach(tx, ty, 4) || (tile !== MAT.DOOR_OPEN && tile !== MAT.DOOR_CLOSED)) return false;
    const building = tile === MAT.DOOR_OPEN;
    const next = building ? MAT.DOOR_CLOSED : MAT.DOOR_OPEN;
    let top = ty;
    let bottom = ty;
    while (this.world.get(tx, top - 1) === tile) top--;
    while (this.world.get(tx, bottom + 1) === tile) bottom++;
    const bodies = building ? [this.player, ...this.vehicles] : [];
    for (let y = top; y <= bottom; y++) {
      if (bodies.some(body => tileOverlapsBody(body, tx, y))) {
        this.announce('Keep the doorway clear.');
        return false;
      }
    }
    for (let y = top; y <= bottom; y++) this.world.set(tx, y, next);
    this.audio.confirm();
    return true;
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

  kits() { return [...Object.values(BUILD), ...Object.values(CABLES)].filter(kit => this.inventory[kit.id] > 0); }

  snapshot() {
    return {
      version: SAVE_VERSION,
      gameVersion: GAME_VERSION,
      worldGenerationVersion: this.world.worldGenerationVersion,
      world: this.world.snapshot(),
      player: { x: this.player.x, y: this.player.y, facing: this.player.facing },
      inventory: { ...this.inventory },
      credits: this.credits,
      ownedPicks: this.ownedPicks.slice(),
      equippedPick: this.equippedPick,
      kitGranted: true,
      factory: this.factory.snapshot(),
      recovery: { ...this.recovery },
      infrastructure: this.infrastructure.snapshot(),
      ...(this.factoryAwayAt === null ? {} : { factoryAwayAt: this.factoryAwayAt }),
      research: { points: this.research.points, unlocked: this.research.unlocked.slice(), redeemed: this.research.redeemed.slice() },
      vehicles: this.vehicles.map(({ id, x, y, facing, cargo, cell, bit, bitWear }) =>
        ({ id, x, y, facing, cargo: { ...cargo }, cell, bit, bitWear })),
      mounted: this.mounted,
      gear: { ...this.gear, energy: this.handheldCharge, lights: this.gear.lights.slice(), scanners: this.gear.scanners.slice() },
      stats: { ...this.stats },
      settings: { ...this.settings },
      rescueWait: Math.ceil(this.rescueWait),
    };
  }

  pickup(material) {
    if (material.value <= 0 || !this.canCollect(material)) return;
    this.inventory[material.key] = increment(this.inventory[material.key] ?? 0);
    this.stats.mined = increment(this.stats.mined);
    if (material.id === MAT.COPPER) this.stats.copper = increment(this.stats.copper);
  }

  canCollect(material) { return (this.inventory[material.key] ?? 0) < Number.MAX_SAFE_INTEGER; }

  equipPick(id) {
    if (!this.ownedPicks.includes(id)) return false;
    this.equippedPick = id;
    this.mining = null;
    return true;
  }

  lockedTechnology(kind, id) {
    const technology = requiredTechnology(kind, id);
    return technology && !this.research.unlocked.includes(technology.id) ? technology : null;
  }

  redeemCode(code) {
    const result = redeemReading(this.research, code);
    if (result.ok) {
      this.research = result.research;
      this.audio.confirm();
    }
    return result;
  }

  researchTech(id) {
    if (!this.nearbyShop?.research) return { ok: false, reason: 'Visit the Research Center east of Rustwater.' };
    const result = unlockTechnology(this.research, id, this.inventory);
    if (result.ok) {
      this.research = result.research;
      for (const [key, amount] of result.materials) this.inventory[key] -= amount;
      this.audio.confirm();
    }
    return result;
  }

  researchGate(kind, id) {
    const technology = this.lockedTechnology(kind, id);
    return technology ? { ok: false, reason: `Unlock ${technology.name} in Research first.` } : null;
  }

  buyPick(id) {
    const result = quotePurchase(this.nearbyShop, id, this.credits, this.ownedPicks);
    if (!result.ok) return result;
    const locked = this.researchGate('pick', id);
    if (locked) return locked;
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
    const locked = this.researchGate('build', id);
    if (locked) return locked;
    this.credits = result.credits;
    this.inventory = result.inventory;
    this.audio.confirm();
    return result;
  }

  buyRig(id) {
    const shop = this.nearbyShop;
    if (!shop?.rigs?.includes(id) || this.rig) return { ok: false, reason: 'Visit Rig Works to order this vehicle.' };
    const model = VEHICLES[id];
    if (this.vehicles.some(rig => rig.id === id)) return { ok: false, reason: 'You already own this rig.' };
    if (this.credits < model.cost) return { ok: false, reason: 'More Credits are required for this rig.' };
    const locked = this.researchGate('vehicle', id);
    if (locked) return locked;
    for (let x = 1470; x + model.width <= 1930; x += 16) {
      if (this.vehicles.some(rig => rig.y < 24 && rig.y + rig.height > -96
        && x < rig.x + rig.width + 12 && x + model.width > rig.x - 12)) continue;
      const top = Math.min(...Array.from({ length: Math.ceil(model.width / TILE) + 1 },
        (_, offset) => this.world.surfaceY(tileAt(x) + offset)));
      const rig = createVehicle(id, x, top * TILE - model.height);
      if (bodyIsBlocked(this.world, rig)) continue;
      const cell = this.infrastructure.addCell(this.stockBattery(model.batteryTier).id);
      if (!cell) return { ok: false, reason: 'Battery inventory is full.' };
      rig.cell = cell.id;
      this.vehicles.push(rig);
      this.credits -= model.cost;
      this.audio.confirm();
      return { ok: true, model };
    }
    return { ok: false, reason: 'Move a parked rig to clear the yard east of Rig Works.' };
  }

  rigModel(rig) { return VEHICLES[rig.id]; }

  stockBattery(tier) { return Object.values(BATTERIES).find(cell => cell.kind === 'vehicle' && cell.tier >= tier); }

  restoreLegacyBatteries() {
    if (this.ownedPicks.some(id => PICKS[id].energy)) {
      const cell = this.infrastructure.addCell('small_battery', this.gear.energy / 100);
      this.infrastructure.handCell = cell?.id ?? null;
    }
    for (const rig of this.vehicles) {
      if (rig.cell) continue;
      const model = this.rigModel(rig);
      rig.cell = this.infrastructure.addCell(this.stockBattery(model.batteryTier).id)?.id ?? null;
    }
  }

  buyBattery(id) {
    const model = BATTERIES[id];
    if (!model || !this.nearbyShop?.batteries?.includes(id)) return { ok: false, reason: 'Visit Machine Parts Shop or Frame & Rail.' };
    if (this.credits < model.cost) return { ok: false, reason: 'More Credits are required for this battery.' };
    const cell = this.infrastructure.addCell(id);
    if (!cell) return { ok: false, reason: 'Battery inventory is full.' };
    this.credits -= model.cost;
    if (model.kind === 'small' && !this.handBattery) this.infrastructure.handCell = cell.id;
    this.audio.confirm();
    return { ok: true, model, cell };
  }

  buyPart(id) {
    const item = DRILL_BITS[id];
    if (!item || !this.nearbyShop?.parts?.includes(id)) return { ok: false, reason: 'Visit the Machine Parts Shop.' };
    const locked = this.researchGate('part', id);
    if (locked) return locked;
    if (this.credits < item.cost) return { ok: false, reason: 'More Credits are required for this part.' };
    const quantity = (this.inventory[id] ?? 0) + 1;
    if (!Number.isSafeInteger(quantity)) return { ok: false, reason: 'This part stack is full.' };
    this.credits -= item.cost;
    this.inventory[id] = quantity;
    this.audio.confirm();
    return { ok: true, item };
  }

  fitRigBit(rig, id) {
    if (!rig || this.nearbyRig !== rig) return { ok: false, reason: 'Move close to the rig.' };
    const result = installDrillBit(rig, id, this.inventory);
    if (result.ok) this.audio.confirm();
    return result;
  }

  buySurveyGear(kind, id) {
    const gear = kind === 'light' ? LIGHTS[id] : SCANNERS[id];
    const stock = kind === 'light' ? this.nearbyShop?.lamps : this.nearbyShop?.scanners;
    if (!gear || !stock?.includes(id)) return { ok: false, reason: 'Visit the Survey Station to buy this equipment.' };
    const owned = kind === 'light' ? this.gear.lights : this.gear.scanners;
    if (owned.includes(id)) return { ok: false, reason: 'You already own this device.' };
    if (this.credits < gear.cost) return { ok: false, reason: 'More Credits are required for this device.' };
    const locked = this.researchGate(kind, id);
    if (locked) return locked;
    this.credits -= gear.cost;
    owned.push(id);
    this.equipSurveyGear(kind, id);
    this.audio.confirm();
    return { ok: true, gear };
  }

  equipSurveyGear(kind, id) {
    if (kind === 'light' && this.gear.lights.includes(id)) {
      this.gear.light = id;
      return true;
    }
    if (kind === 'scanner' && this.gear.scanners.includes(id)) {
      this.gear.scanner = id;
      this.scan = null;
      return true;
    }
    return false;
  }

  scanTerrain() {
    const id = this.gear.scanner;
    const scanner = SCANNERS[id];
    if (!scanner) return { ok: false, reason: 'Equip a scanner from the Survey Station.' };
    if (this.scanCooldown > 0) return { ok: false, reason: 'The scanner is recharging.' };
    const mount = this.rig && VEHICLES[this.rig.id].scanner;
    if (scanner.mounted && (!mount || (id === 'deep' && mount !== 'deep'))) {
      return { ok: false, reason: 'Board a rig rated for this radar.' };
    }
    const x = this.player.x + this.player.width / 2;
    const y = this.player.y + this.player.height / 2;
    const marks = scanWorld(this.world, x, y, id, { calibrated: this.research.unlocked.includes('field_calibration') });
    this.scan = { x, y, marks, radius: scanner.radius * TILE, remaining: 6, maxTime: 6 };
    this.scanCooldown = 9;
    return { ok: true, marks };
  }

  syncRider() {
    const rig = this.rig;
    this.player.x = rig.x + (rig.width - this.player.width) / 2;
    this.player.y = rig.y + rig.height - this.player.height;
    this.player.facing = rig.facing;
  }

  board(rig) {
    if (this.rig || !rig || this.nearbyRig !== rig) return false;
    this.mounted = this.vehicles.indexOf(rig);
    this.buildMode = false;
    this.mining = null;
    this.syncRider();
    return true;
  }

  dismount() {
    const rig = this.rig;
    if (!rig) return false;
    const w = this.player.width;
    const h = this.player.height;
    for (const [x, y] of [[rig.x - w - 3, rig.y + rig.height - h],
      [rig.x + rig.width + 3, rig.y + rig.height - h], [rig.x + (rig.width - w) / 2, rig.y - h - 1]]) {
      const player = createPlayer({ x, y, facing: rig.facing });
      if (bodyIsBlocked(this.world, player)) continue;
      this.mounted = null;
      this.player = player;
      Object.assign(rig, { active: false, vx: 0, vy: 0, work: [] });
      return true;
    }
    this.announce('Clear an exit around the cab first.');
    return false;
  }

  unloadRig(rig) {
    if (!rig || this.nearbyRig !== rig || !cargoCount(rig)) return false;
    const cargo = Object.entries(rig.cargo);
    if (cargo.some(([key, amount]) => !Number.isSafeInteger((this.inventory[key] ?? 0) + amount))) return false;
    for (const [key, amount] of cargo) this.inventory[key] = (this.inventory[key] ?? 0) + amount;
    rig.cargo = {};
    return true;
  }

  drive(dt, input) {
    const rig = this.rig;
    this.player.mining = false;
    stepVehicle(rig, input, dt, this.movementWorld, {
      canCut: (x, y) => !pavedTile(x, y),
      useEnergy: amount => this.infrastructure.takeEnergy(rig.cell, amount),
      onBreak: (tx, ty, id) => {
        const material = MATERIALS[id];
        if (material.value > 0) this.stats.mined = increment(this.stats.mined);
        if (id === MAT.COPPER) this.stats.copper = increment(this.stats.copper);
        this.dust(tx, ty, material, 11);
        this.audio.hit(material, true);
      },
      onWork: (tx, ty, id) => {
        if (Math.random() < 0.045) this.dust(tx, ty, MATERIALS[id], 2);
      },
      onBlocked: reason => this.announce({
        cargo: 'Cargo full. Unload the rig to keep cutting.',
        hardness: 'This formation needs a stronger rig.',
        protected: 'Shop foundations are protected.',
        energy: 'Battery depleted. Swap the pack or use a charger.',
        bit: 'Drill bit worn out. Fit a replacement from the Machine Parts Shop.',
        'bit-hardness': 'Fit a harder drill bit for this formation.',
      }[reason]),
    });
    if (rig.active || Math.abs(rig.vx) > 2) this.audio.motor(rig.active);
    this.syncRider();
  }

  selectKit(id) {
    if (this.rig || !kitDefinition(id) || id === 'lift_rail') return false;
    this.buildKit = id;
    this.buildMode = true;
    this.removeMode = false;
    this.replaceMode = false;
    this.mining = null;
    return true;
  }

  get placedPreview() {
    if (!this.buildMode || !this.target || this.cableMode) return null;
    const { tx, ty } = this.target;
    const build = BUILD[this.buildKit];
    const object = !build.background && this.factory.at(tx, ty);
    const footprint = this.removeMode && object ? BUILD[object.id] : build;
    const preview = { tx: this.removeMode && object ? object.x : tx, ty: this.removeMode && object ? object.y : ty,
      targetX: tx, targetY: ty, w: footprint.w, h: footprint.h,
      id: footprint.id, dir: this.buildDir, removing: this.removeMode, replacing: this.replaceMode, valid: false };
    if (!this.canReach(tx, ty, 5.5, this.constructionSight)) return { ...preview, reason: 'Move closer to a clear placement site.' };
    if (this.removeMode) {
      const check = this.factory.removalPreview(tx, ty, this.world, { background: Boolean(build.background) });
      if (check.object && LIFTS[check.object.id] && this.transit?.x === check.object.x) {
        return { ...preview, reason: 'Finish the elevator trip before removing a station.' };
      }
      return { ...preview, valid: check.ok, object: check.object, reason: check.reason };
    }
    for (let dy = 0; dy < build.h; dy++) {
      for (let dx = 0; dx < build.w; dx++) {
        if (shopFootprint(tx + dx, ty + dy)) return { ...preview, reason: 'Keep shop entrances clear.' };
      }
    }
    const result = this.replaceMode
      ? this.factory.replacementPreview(this.buildKit, tx, ty, this.world, this.inventory, this.player, this.buildDir)
      : this.factory.preview(this.buildKit, tx, ty, this.buildDir, this.world, this.inventory, this.player,
        (x, y) => !pavedTile(x, y));
    return { ...preview, valid: result.ok, reason: result.reason, cells: result.cells };
  }

  placeOrRemove(confirmedObject = null) {
    const preview = this.placedPreview;
    if (!preview?.valid) return { ok: false, reason: preview?.reason || 'Aim at a tile to build.' };
    const { targetX, targetY } = preview;
    if (preview.object && preview.object !== confirmedObject) {
      return { ok: false, object: preview.object, reason: 'Confirm removal of this equipment.' };
    }
    const result = this.removeMode ? this.factory.remove(targetX, targetY, this.inventory, this.world, { background: Boolean(BUILD[this.buildKit].background) })
      : this.replaceMode ? this.factory.replaceTile(this.buildKit, targetX, targetY, this.world, this.inventory, this.player, this.buildDir)
      : this.factory.place(this.buildKit, targetX, targetY, this.buildDir, this.world, this.inventory, this.player,
        (x, y) => !pavedTile(x, y));
    if (result.ok) {
      if (this.removeMode) {
        this.infrastructure.clearOrphanLinks(this);
        this.infrastructure.pruneJobs(this);
      }
      if (!this.removeMode) {
        this.stats.placed = increment(this.stats.placed);
        if (result.object) this.stats.machines = increment(this.stats.machines);
        if (LIFTS[result.object?.id]) this.infrastructure.shaft(this, result.object);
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
    this.infrastructure.transit = null;
    if (this.rig) Object.assign(this.rig, { active: false, vx: 0, vy: 0, work: [] });
    this.mounted = null;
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

  ensureSafePosition() {
    let rigsMoved = 0;
    for (const rig of this.vehicles) {
      if (!bodyIsBlocked(this.world, rig)) continue;
      this.parkRecoveredRig(rig);
      rigsMoved++;
    }
    if (this.rig) this.syncRider();
    else if (bodyIsBlocked(this.world, this.player)) {
      this.resetPosition();
      return true;
    }
    if (rigsMoved) this.camera.ready = false;
    return rigsMoved > 0;
  }

  parkRecoveredRig(rig) {
    const clearOfOtherRigs = point => this.vehicles.every(other => other === rig
      || point.x >= other.x + other.width + 12 || point.x + point.width + 12 <= other.x
      || point.y >= other.y + other.height || point.y + point.height <= other.y);
    for (let x = 1260; x < 6080; x += 32) {
      if (x + rig.width > 1438 && x < 1600) continue;
      const tiles = Array.from({ length: Math.ceil(rig.width / TILE) + 1 },
        (_, offset) => this.world.surfaceY(tileAt(x) + offset));
      const y = Math.min(...tiles) * TILE - rig.height;
      const point = { x, y, width: rig.width, height: rig.height };
      if (bodyIsBlocked(this.world, point) || !clearOfOtherRigs(point)) continue;
      Object.assign(rig, { x, y, vx: 0, vy: 0, active: false, work: [] });
      return;
    }
    Object.assign(rig, { x: 1300, y: -5 * TILE - rig.height, vx: 0, vy: 0, active: false, work: [] });
  }

  checkCalendar(now = Date.now()) {
    let recovered = 0;
    let moved = false;
    const changed = this.world.tickCalendar(now, () => {
      recovered += this.factory.onQuake(this.world, this.recovery);
      this.infrastructure.clearOrphanLinks(this, this.recovery);
      moved = this.infrastructure.pruneJobs(this, this.recovery) || moved;
      moved = this.ensureSafePosition() || moved;
      if (moved) this.infrastructure.transit = null;
    });
    if (!changed) return false;
    this.quakeStrength = 1;
    this.scan = null;
    this.mining = null;
    const details = [];
    if (recovered) details.push(`${recovered} installation${recovered === 1 ? '' : 's'} sent to Recovery`);
    if (moved) details.push('crew or rigs moved to safe ground');
    this.eventNotice = `Earthquake · unreinforced terrain shifted${details.length ? `. ${details.join(' · ')}` : ''}.`;
    this.audio.rumble();
    this.announce(this.eventNotice);
    return true;
  }

  collectRecovery() {
    const entries = Object.entries(this.recovery);
    if (!entries.length || entries.some(([key, amount]) => !Number.isSafeInteger((this.inventory[key] ?? 0) + amount))) return false;
    for (const [key, amount] of entries) this.inventory[key] = (this.inventory[key] ?? 0) + amount;
    this.recovery = {};
    this.audio.confirm();
    return true;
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
      this.aim = null;
      return;
    }
    this.aim = { tx, ty, x: x - this.player.x - this.player.width / 2,
      y: y - this.player.y - this.player.height * 0.48 };
    this.target = { tx, ty, valid: this.canReach(tx, ty) };
  }

  findMiningTarget(input) {
    const preferred = this.aim;
    if (preferred && this.world.isSolid(preferred.tx, preferred.ty)
      && this.canReach(preferred.tx, preferred.ty)) return { ...preferred, valid: true };
    const dx = preferred?.x ?? (input.x || (Math.abs(input.y) > 0.45 ? 0 : this.player.facing));
    const dy = preferred?.y ?? (Math.abs(input.y) > 0.45 ? input.y : 0.43);
    const angle = Math.atan2(dy, dx);
    const originX = this.player.x + this.player.width * 0.5;
    const originY = this.player.y + this.player.height * 0.48;
    const reach = this.pick.reach * TILE;
    if (this.mining) {
      const { tx, ty, id } = this.mining;
      const towardX = (tx + 0.5) * TILE - originX;
      const towardY = (ty + 0.5) * TILE - originY;
      const direction = towardX * Math.cos(angle) + towardY * Math.sin(angle);
      if (direction > -TILE / 2 && this.world.get(tx, ty) === id && this.canReach(tx, ty)) return { tx, ty, valid: true };
    }
    for (const spread of [0, -0.15, 0.15, 0.32, -0.32, 0.62, -0.62]) {
      const stepX = Math.cos(angle + spread) * (TILE / 4);
      const stepY = Math.sin(angle + spread) * (TILE / 4);
      for (let distance = 1; distance * TILE / 4 <= reach; distance++) {
        const tx = tileAt(originX + stepX * distance);
        const ty = tileAt(originY + stepY * distance);
        if (!this.world.isSolid(tx, ty)) continue;
        if (this.canReach(tx, ty)) return { tx, ty, valid: true };
        break;
      }
    }
    return preferred ? { tx: preferred.tx, ty: preferred.ty, valid: false } : null;
  }

  constructionSight = { isSolid: (x, y) => this.world.isSolid(x, y) && !constructionKitForTile(this.world.get(x, y)) };

  canReach(tx, ty, reach = this.pick.reach, sight = this.world) {
    const { x, y, width, height } = this.player;
    const ox = x + width * 0.5;
    const oy = y + height * 0.48;
    return Math.hypot((tx + 0.5) * TILE - ox, (ty + 0.5) * TILE - oy) <= reach * TILE
      && clearLine(sight, ox, oy, tx, ty);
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
    if (!this.canCollect(material)) {
      this.announce('This material stack is full.');
      return;
    }
    if (this.pick.energy && !this.infrastructure.takeEnergy(this.infrastructure.handCell, dt * this.pick.energy)) {
      this.mining = null;
      this.announce('Fit a charged small battery.');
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
      this.widenCut(tx, ty, material);
    }
    this.mining = null;
  }

  widenCut(tx, ty, primary) {
    if (!(this.pick.width > 1)) return;
    const vertical = Math.abs((ty + 0.5) * TILE - this.player.y) > Math.abs((tx + 0.5) * TILE - this.player.x);
    for (const offset of this.pick.width === 3 ? [-1, 1] : [1]) {
      const x = tx + (vertical ? offset : 0);
      const y = ty + (vertical ? 0 : offset);
      const material = MATERIALS[this.world.get(x, y)];
      if (!material?.resource || !this.canCollect(material) || material.hardness > this.pick.hardness || material.time > primary.time
        || pavedTile(x, y) || !this.canReach(x, y) || !this.world.set(x, y, AIR)) continue;
      this.pickup(material);
      this.dust(x, y, material, 8);
    }
  }

  markFactoryDeparture(now = Date.now()) {
    if (this.settings.offlineFactory && this.factory.objects.length && isCalendarDate(now)) {
      this.factoryAwayAt ??= now;
    }
  }

  resumeFactory(now = Date.now()) {
    const since = this.factoryAwayAt;
    this.factoryAwayAt = null;
    if (!this.settings.offlineFactory || !this.factory.objects.length || since === null || !isCalendarDate(now)
      || (this.world.lastEarthquakeAt !== null && this.world.lastEarthquakeAt >= since)) return 0;
    const seconds = Math.min(MAX_AWAY_FACTORY_SECONDS, Math.max(0, (now - since) / 1000));
    const steps = Math.floor(seconds / FACTORY_STEP_SECONDS);
    for (let step = 0; step < steps; step++) {
      this.stepFactory(FACTORY_STEP_SECONDS, false);
    }
    return steps * FACTORY_STEP_SECONDS;
  }

  stepFactory(dt, attended = true) {
    const { unlocked } = this.research;
    this.factory.step(dt, this.world, (x, y) => !pavedTile(x, y), {
      ...(unlocked.includes('energy_efficiency') ? EFFICIENT_FACTORY : undefined),
      siloDispatch: unlocked.includes('silo_dispatch'),
      serviceGantry: unlocked.includes('service_gantry'),
      network: this.network, needsPower: machine => attended && this.infrastructure.needsPower(machine),
    });
    if (attended) this.infrastructure.transferCharge(this.factory, dt);
  }

  update(dt, input) {
    this.time += dt;
    this.quakeStrength = Math.max(0, this.quakeStrength - dt / 2);
    this.scanCooldown = Math.max(0, this.scanCooldown - dt);
    if (this.scan) {
      this.scan.remaining -= dt;
      if (this.scan.remaining <= 0) this.scan = null;
    }
    this.rescueWait = Math.max(0, this.rescueWait - dt);
    this.player.building = Math.max(0, (this.player.building ?? 0) - dt);
    if (this.infrastructure.advanceLift(this, dt)) this.player.mining = false;
    else if (this.rig) this.drive(dt, input);
    else {
      stepPlayer(this.movementWorld, this.player, input, dt);
      if (input.mine && !this.buildMode) this.target = this.findMiningTarget(input);
      this.mine(dt, input.mine && !this.buildMode);
    }
    if (this.factory.objects.length) {
      this.factoryElapsed += dt;
      if (this.factoryElapsed >= 0.08) {
        this.stepFactory(this.factoryElapsed);
        this.factoryElapsed = 0;
      }
      if (this.audio.enabled && this.time >= this.machineSoundAt) {
        this.machineSoundAt = this.time + 0.74;
        const x = this.player.x / TILE;
        const y = this.player.y / TILE;
        if (this.factory.objects.some(object => object.active && Math.hypot(x - object.x, y - object.y) < 6)) {
          this.audio.machine();
        }
      }
    }
    this.stats.deepest = Math.max(this.stats.deepest, this.depth);
    if (!this.rig && this.player.grounded && Math.abs(this.player.vx) > 40 && this.time >= this.footstepAt) {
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
