import { bodyIsBlocked } from './player.js';
import { BUILD } from './industry.js';
import { BATTERIES, CABLES, CHARGERS, LIFTS, PowerNetwork } from './power.js';
import { TILE } from './world.js';

const failure = reason => ({ ok: false, reason });
const samePoint = (a, b) => a.x === b.x && a.y === b.y;
const tileAt = value => Math.floor(value / TILE);

export class Infrastructure {
  constructor(saved = {}) {
    this.network = new PowerNetwork(saved.links ?? []);
    this.cells = (saved.cells ?? []).map(cell => ({ ...cell }));
    this.handCell = saved.handCell ?? null;
    this.charging = (saved.charging ?? []).map(job => ({ ...job }));
    this.transit = saved.transit ? { ...saved.transit } : null;
    this.drag = null;
    this.lastCellId = this.cells.reduce((highest, cell) => Math.max(highest, cell.id), 0);
  }

  snapshot() {
    return { initialized: true, links: this.network.snapshot(), cells: this.cells.map(cell => ({ ...cell })),
      handCell: this.handCell, charging: this.charging.map(job => ({ ...job })),
      transit: this.transit ? { ...this.transit } : null };
  }

  cell(id) { return this.cells.find(cell => cell.id === id); }

  addCell(type, fraction = 1) {
    const model = BATTERIES[type];
    if (!model || !Number.isSafeInteger(this.lastCellId + 1)) return null;
    const cell = { id: ++this.lastCellId, type, charge: model.capacity * fraction };
    this.cells.push(cell);
    return cell;
  }

  needsPower(machine) {
    if (CHARGERS[machine.id]) return this.charging.some(job => job.x === machine.x && job.y === machine.y);
    return Boolean(this.transit && LIFTS[machine.id] && machine.x === this.transit.x && machine.y === this.transit.fromY);
  }

  detach(game, id) {
    if (this.handCell === id) this.handCell = null;
    for (const rig of game.vehicles) if (rig.cell === id) rig.cell = null;
  }

  install(game, id, rig = null) {
    const cell = this.cell(id);
    if (!cell) return failure('Battery unavailable.');
    if (this.charging.some(job => job.cell === id)) return failure('Remove this battery from its charger first.');
    const model = BATTERIES[cell.type];
    if (rig) {
      if (game.nearbyRig !== rig) return failure('Move closer to the rig.');
      if (model.kind !== 'vehicle' || model.tier < game.rigModel(rig).batteryTier) return failure('Battery tier is too low for this rig.');
    } else if (model.kind !== 'small') return failure('This battery is for vehicles.');
    if (game.vehicles.some(other => other !== rig && other.cell === id && other !== game.nearbyRig)) {
      return failure('This battery is installed in another rig.');
    }
    this.detach(game, id);
    if (rig) rig.cell = id;
    else this.handCell = id;
    return { ok: true, cell };
  }

  takeEnergy(id, amount) {
    const cell = this.cell(id);
    if (!cell || !Number.isFinite(amount) || amount <= 0 || cell.charge < amount) return false;
    cell.charge = Math.max(0, cell.charge - amount);
    return true;
  }

  chargeRequest(game, machine, id) {
    const charger = CHARGERS[machine?.id];
    const cell = this.cell(id);
    if (!charger || !cell || game.factory.at(machine.x, machine.y) !== machine
      || !game.canReach(machine.x, machine.y, 5)) return failure('Move closer to the charger.');
    const model = BATTERIES[cell.type];
    if (model.kind !== charger.compatibility) return failure('Battery and charger are incompatible.');
    if (cell.charge >= model.capacity) return failure('Battery is already full.');
    if (this.charging.some(job => job.cell === id || (job.x === machine.x && job.y === machine.y))) {
      return failure('The charger or battery is already in use.');
    }
    if (game.vehicles.some(rig => rig.cell === id && rig !== game.nearbyRig)) return failure('Bring the rig to the charger first.');
    this.detach(game, id);
    this.charging.push({ x: machine.x, y: machine.y, cell: id });
    return { ok: true, cell };
  }

  unplug(machine) {
    const job = this.charging.find(entry => samePoint(entry, machine));
    if (!job) return false;
    this.charging = this.charging.filter(entry => entry !== job);
    return true;
  }

  transferCharge(factory, dt) {
    this.charging = this.charging.filter(job => {
      const station = factory.at(job.x, job.y);
      const charger = CHARGERS[station?.id];
      const cell = this.cell(job.cell);
      if (!charger || !cell) return false;
      if (!station.powered) return true;
      cell.charge = Math.min(BATTERIES[cell.type].capacity, cell.charge + charger.rate * dt);
      return cell.charge < BATTERIES[cell.type].capacity;
    });
  }

  pruneJobs(game) {
    this.charging = this.charging.filter(job => CHARGERS[game.factory.at(job.x, job.y)?.id]);
    const trip = this.transit;
    if (!trip) return;
    const from = game.factory.at(trip.x, trip.fromY);
    const to = game.factory.at(trip.x, trip.toY);
    if (!LIFTS[from?.id] || from.id !== to?.id) this.transit = null;
  }

  liftStations(game, from) {
    if (!LIFTS[from?.id]) return [];
    return game.factory.objects.filter(to => to.id === from.id && to.x === from.x && to.y !== from.y)
      .sort((a, b) => a.y - b.y);
  }

  liftPath(game, from, to) {
    const model = LIFTS[from.id];
    const body = game.rig ?? game.player;
    const bottom = (stationY) => (stationY + model.h) * TILE;
    const x = from.x * TILE + (model.w * TILE - body.width) / 2;
    if (game.rig && body.width > model.capacity) return failure('This lift cannot carry the rig.');
    const top = Math.min(bottom(from.y), bottom(to.y)) - body.height;
    const floor = Math.max(bottom(from.y), bottom(to.y));
    for (let ty = tileAt(top + 0.1); ty <= tileAt(floor - 0.1); ty++) {
      for (let tx = from.x; tx < from.x + model.w; tx++) {
        if (game.world.isSolid(tx, ty)) return failure('Excavate a clear shaft between stations.');
      }
    }
    return { ok: true, x, y: bottom(to.y) - body.height };
  }

  startLift(game, from, toY) {
    if (!LIFTS[from?.id] || this.transit || !game.canReach(from.x, from.y, 5)) return failure('Move to an open lift station.');
    const to = this.liftStations(game, from).find(station => station.y === toY);
    if (!to) return failure('No matching station in this shaft.');
    const result = this.liftPath(game, from, to);
    if (!result.ok) return result;
    this.transit = { x: from.x, fromY: from.y, toY };
    return { ok: true };
  }

  advanceLift(game, dt) {
    const trip = this.transit;
    if (!trip) return false;
    const from = game.factory.at(trip.x, trip.fromY);
    const to = game.factory.at(trip.x, trip.toY);
    if (!from || !to || from.id !== to.id || !LIFTS[from.id]) {
      this.transit = null;
      return false;
    }
    if (!from.powered) return true;
    const model = LIFTS[from.id];
    const body = game.rig ?? game.player;
    const x = from.x * TILE + (model.w * TILE - body.width) / 2;
    const y = (to.y + model.h) * TILE - body.height;
    const approach = (value, target, distance) => value + Math.sign(target - value) * Math.min(distance, Math.abs(target - value));
    const nextX = approach(body.x, x, 110 * dt);
    const nextY = Math.abs(nextX - x) < 0.01 ? approach(body.y, y, model.speed * dt) : body.y;
    if (bodyIsBlocked(game.world, { ...body, x: nextX, y: nextY })) {
      this.transit = null;
      game.announce('Lift stopped at a blocked shaft.');
      return false;
    }
    Object.assign(body, { x: nextX, y: nextY, vx: 0, vy: 0 });
    if (game.rig) game.syncRider();
    if (nextY === y && nextX === x) {
      this.transit = null;
      game.announce('Lift arrived.');
    }
    return true;
  }

  clearOrphanLinks(game, bag = game.inventory) {
    for (const link of [...this.network.links]) {
      if (game.factory.at(link.from.x, link.from.y) && game.factory.at(link.to.x, link.to.y)) continue;
      const count = (bag[link.id] ?? 0) + 1;
      if (!Number.isSafeInteger(count)) continue;
      if (this.network.disconnect(link)) bag[link.id] = count;
    }
  }

  get cablePreview() { return this.drag; }

  beginCable(game) {
    const target = game.target;
    const machine = target && game.factory.at(target.tx, target.ty);
    if (!machine || !game.canReach(target.tx, target.ty, 5.5)) return failure('Start at a nearby machine connector.');
    const from = { x: machine.x, y: machine.y };
    this.drag = { from, to: from, valid: false, id: game.buildKit };
    return { ok: true };
  }

  aimCable(game) {
    if (!this.drag || !game.target) return;
    const { tx, ty } = game.target;
    const machine = game.factory.at(tx, ty);
    const to = machine ? { x: machine.x, y: machine.y } : { x: tx, y: ty };
    this.drag.to = to;
    this.drag.valid = game.removeMode ? Boolean(this.linkBetween(this.drag.from, to))
      : Boolean(game.inventory[this.drag.id] > 0) && this.checkCable(game, this.drag).ok;
  }

  linkBetween(from, to) {
    return this.network.linksFor(from).find(link => samePoint(link.from, to) || samePoint(link.to, to));
  }

  checkCable(game, { id, from, to }) {
    const result = this.network.preview(id, from, to, game.factory, game.world);
    if (!result.ok) return result;
    const a = BUILD[game.factory.at(from.x, from.y).id];
    const b = BUILD[game.factory.at(to.x, to.y).id];
    const required = a.kind === 'generator' ? b.minCable : b.kind === 'generator' ? a.minCable : 0;
    if (required > CABLES[id].rank) return failure(`This load requires tier ${required} cable or better.`);
    return result;
  }

  endCable(game) {
    const drag = this.drag;
    this.drag = null;
    if (!drag || samePoint(drag.from, drag.to)) return failure('Drag to a second machine connector.');
    const { id, from, to } = drag;
    if (game.removeMode) {
      const link = this.linkBetween(from, to);
      if (!link) return failure('No connection between these machines.');
      const refund = (game.inventory[link.id] ?? 0) + 1;
      if (!Number.isSafeInteger(refund)) return failure('Cable stack is full.');
      this.network.disconnect(link);
      game.inventory[link.id] = refund;
      return { ok: true };
    }
    if (!(game.inventory[id] > 0)) return failure('No cable in your pack.');
    const check = this.checkCable(game, drag);
    if (!check.ok) return check;
    const result = this.network.connect(id, from, to, game.factory, game.world);
    if (result.ok) game.inventory[id]--;
    return result;
  }
}
