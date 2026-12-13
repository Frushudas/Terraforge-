import { bodyIsBlocked } from './player.js';
import { BUILD } from './industry.js';
import { BATTERIES, CABLES, CHARGERS, LIFTS, PowerNetwork } from './power.js';
import { TILE, WORLD_DEPTH } from './world.js';

const failure = reason => ({ ok: false, reason });
const samePoint = (a, b) => a.x === b.x && a.y === b.y;
const tileAt = value => Math.floor(value / TILE);
const DECK_EDGE = 0.001;
const DECK_THICKNESS = 4;
const MIN_RAIL_ROW = -64;
const floorAt = (stationY, model) => (stationY + model.h) * TILE;
const onDeck = (body, shaft, model) => body.x >= shaft.x * TILE - DECK_EDGE &&
  body.x + body.width <= (shaft.x + model.w) * TILE + DECK_EDGE &&
  Math.abs(body.y + body.height - shaft.floor) < 1.5;
const withinRails = (shaft, y) => y >= shaft.topY && y <= shaft.bottomY;

function stationReach(game, station) {
  if (!LIFTS[station?.id] || game.factory.at(station.x, station.y) !== station) return false;
  for (let col = 0; col < LIFTS[station.id].w; col++) {
    if (game.canReach(station.x + col, station.y, 5)) return true;
  }
  return false;
}

function clearShaft(world, shaft, model, fromFloor, toFloor, height) {
  const top = tileAt(Math.min(fromFloor, toFloor) - height + DECK_EDGE);
  const bottom = tileAt(Math.max(fromFloor, toFloor) - DECK_EDGE);
  if (!Number.isSafeInteger(top) || !Number.isSafeInteger(bottom) || bottom - top > WORLD_DEPTH - MIN_RAIL_ROW + 4) return false;
  for (let y = top; y <= bottom; y++) {
    for (let x = shaft.x; x < shaft.x + model.w; x++) {
      if (world.isSolid(x, y)) return false;
    }
  }
  return true;
}

export class Infrastructure {
  constructor(saved = {}) {
    this.network = new PowerNetwork(saved.links ?? []);
    this.cells = (saved.cells ?? []).map(cell => ({ ...cell }));
    this.handCell = saved.handCell ?? null;
    this.charging = (saved.charging ?? []).map(job => ({ ...job }));
    this.transit = saved.transit ? { ...saved.transit } : null;
    if (Array.isArray(this.transit?.riders)) this.transit.riders = [...this.transit.riders];
    this.shafts = (saved.shafts ?? []).map(shaft => ({ ...shaft }));
    this.restoreLegacyRails = saved.shafts === undefined;
    this.drag = null;
    this.lastCellId = this.cells.reduce((highest, cell) => Math.max(highest, cell.id), 0);
  }

  snapshot() {
    return { initialized: true, links: this.network.snapshot(), cells: this.cells.map(cell => ({ ...cell })),
      handCell: this.handCell, charging: this.charging.map(job => ({ ...job })),
      shafts: this.shafts.map(shaft => ({ ...shaft })),
      transit: this.transit ? { ...this.transit, riders: [...(this.transit.riders ?? [])] } : null };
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
    const trip = this.transit;
    return Boolean(trip && !trip.paused && LIFTS[machine.id] && machine.x === trip.x &&
      machine.y === (trip.call ? trip.toY : trip.fromY));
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

  pruneJobs(game, recoveryBag = null) {
    this.charging = this.charging.filter(job => CHARGERS[game.factory.at(job.x, job.y)?.id]);
    const stations = game.factory.objects.filter(machine => LIFTS[machine.id]);
    let moved = false;
    this.shafts = this.shafts.filter(shaft => {
      if (stations.some(station => station.x === shaft.x && station.id === shaft.id && withinRails(shaft, station.y))) return true;
      if (recoveryBag) {
        const rails = shaft.bottomY - shaft.topY;
        const held = (recoveryBag.lift_rail ?? 0) + rails;
        if (rails > 0 && Number.isSafeInteger(held)) recoveryBag.lift_rail = held;
        const { riders, passenger } = this.liftOccupants(game, shaft);
        for (const index of riders) game.parkRecoveredRig(game.vehicles[index]);
        if (passenger && game.rig) game.syncRider();
        else if (passenger) game.resetPosition();
        moved ||= passenger || riders.length > 0;
      }
      return false;
    });
    const trip = this.transit;
    if (trip) {
      const from = game.factory.at(trip.x, trip.fromY);
      const to = game.factory.at(trip.x, trip.toY);
      if (!LIFTS[from?.id] || from.id !== to?.id) this.transit = null;
    }
    return moved;
  }

  restoreLifts(game) {
    if (this.restoreLegacyRails) {
      this.restoreLegacyRails = false;
      for (const station of game.factory.objects) {
        const model = LIFTS[station.id];
        if (!model) continue;
        const shaft = this.shaft(game, station);
        shaft.topY = Math.min(shaft.topY, station.y);
        shaft.bottomY = Math.max(shaft.bottomY, station.y);
        shaft.floor = floorAt(shaft.topY, model);
      }
    }
    const trip = this.transit;
    if (!trip || Array.isArray(trip.riders)) return;
    const from = game.factory.at(trip.x, trip.fromY);
    const model = LIFTS[from?.id];
    if (!model) { this.transit = null; return; }
    const shaft = this.shaft(game, from);
    const passenger = game.rig ?? game.player;
    shaft.floor = Math.min(floorAt(shaft.bottomY, model), Math.max(floorAt(shaft.topY, model), passenger.y + passenger.height));
    Object.assign(trip, { call: false, riders: game.rig ? [game.mounted] : [], passenger: true,
      paused: false, align: !onDeck(passenger, shaft, model) });
  }

  shaft(game, station) {
    const model = LIFTS[station?.id];
    if (!model || game.factory.at(station.x, station.y) !== station) return null;
    let shaft = this.shafts.find(item => item.id === station.id && item.x === station.x);
    if (!shaft) {
      shaft = { id: station.id, x: station.x, topY: station.y, bottomY: station.y, floor: floorAt(station.y, model) };
      this.shafts.push(shaft);
    }
    return shaft;
  }

  liftFloor(game, left, right, bottom, nextBottom) {
    let nearest = null;
    for (const shaft of this.shafts) {
      const { floor, x, id } = shaft;
      if (right <= x * TILE || left >= (x + LIFTS[id].w) * TILE ||
        floor < bottom - DECK_EDGE || floor > nextBottom + DECK_EDGE) continue;
      if (nearest === null || floor < nearest) nearest = floor;
    }
    return nearest;
  }

  liftDeckAt(game, tx, ty) {
    const floor = ty * TILE;
    return this.liftFloor(game, tx * TILE, (tx + 1) * TILE, floor, floor) !== null;
  }

  extendLift(game, station, toY) {
    if (!stationReach(game, station)) return failure('Move closer to the elevator controls.');
    const shaft = this.shaft(game, station);
    const model = LIFTS[shaft.id];
    if (!Number.isSafeInteger(toY) || toY < MIN_RAIL_ROW || toY + model.h > WORLD_DEPTH) {
      return failure('That rail endpoint lies outside the world.');
    }
    const topY = Math.min(shaft.topY, toY);
    const bottomY = Math.max(shaft.bottomY, toY);
    const count = (shaft.topY - topY) + (bottomY - shaft.bottomY);
    if (!count) return failure('Rails already reach there.');
    if (!Number.isSafeInteger(game.inventory.lift_rail) || game.inventory.lift_rail < count) {
      return failure(`You need ${count} rail kits to reach that row.`);
    }
    const oldEdge = toY < shaft.topY ? shaft.topY : shaft.bottomY;
    if (!clearShaft(game.world, shaft, model, floorAt(oldEdge, model), floorAt(toY, model), DECK_THICKNESS)) {
      return failure('Excavate a clear shaft before extending the rails.');
    }
    game.inventory.lift_rail -= count;
    Object.assign(shaft, { topY, bottomY });
    return { ok: true, shaft, count };
  }

  liftStations(game, from) {
    const shaft = this.shaft(game, from);
    if (!shaft) return [];
    return game.factory.objects.filter(to => to.id === from.id && to.x === from.x && to.y !== from.y && withinRails(shaft, to.y))
      .sort((a, b) => a.y - b.y);
  }

  liftOccupants(game, shaft) {
    const model = LIFTS[shaft.id];
    const riders = game.vehicles.flatMap((rig, index) => onDeck(rig, shaft, model) ? [index] : []);
    const overloaded = riders.some(index => game.vehicles[index].width > model.capacity);
    const passenger = game.rig ? riders.includes(game.mounted) : onDeck(game.player, shaft, model);
    return { riders, passenger, overloaded };
  }

  liftHeight(game, { riders, passenger }) {
    return Math.max(DECK_THICKNESS, passenger && !game.rig ? game.player.height : 0,
      ...riders.map(index => game.vehicles[index]?.height ?? 0));
  }

  liftPath(game, from, to) {
    const shaft = this.shaft(game, from);
    const model = LIFTS[from?.id];
    if (!shaft || !withinRails(shaft, from.y) || !to || to.id !== from.id || to.x !== from.x || !withinRails(shaft, to.y)) {
      return failure('Extend the rails to connect these stations.');
    }
    if (Math.abs(shaft.floor - floorAt(from.y, model)) > DECK_EDGE) return failure('Call the elevator to this station first.');
    const { riders, passenger, overloaded } = this.liftOccupants(game, shaft);
    if (overloaded || (game.rig && game.rig.width > model.capacity)) return failure('This elevator cannot carry the rig.');
    if (!passenger) return failure('Board the elevator deck before traveling.');
    if (!clearShaft(game.world, shaft, model, shaft.floor, floorAt(to.y, model), this.liftHeight(game, { riders, passenger }))) {
      return failure('Excavate a clear shaft between stations.');
    }
    return { ok: true, riders, passenger };
  }

  startLift(game, from, toY) {
    if (!stationReach(game, from)) return failure('Move closer to the elevator controls.');
    if (this.transit) return failure('An elevator trip is already in progress.');
    const to = this.liftStations(game, from).find(station => station.y === toY);
    if (!to) return failure('No connected station in this shaft.');
    const route = this.liftPath(game, from, to);
    if (!route.ok) return route;
    const { riders, passenger } = route;
    this.transit = { x: from.x, fromY: from.y, toY, call: false, riders, passenger, paused: false, align: false };
    return { ok: true };
  }

  callLift(game, to) {
    if (!stationReach(game, to)) return failure('Move closer to the elevator controls.');
    if (this.transit) return failure('An elevator trip is already in progress.');
    const shaft = this.shaft(game, to);
    const model = LIFTS[shaft.id];
    if (!withinRails(shaft, to.y)) return failure('Extend the rails to this station first.');
    if (Math.abs(shaft.floor - floorAt(to.y, model)) <= DECK_EDGE) return failure('The elevator is already at this station.');
    const from = this.liftStations(game, to).reduce((nearest, station) => !nearest ||
      Math.abs(floorAt(station.y, model) - shaft.floor) < Math.abs(floorAt(nearest.y, model) - shaft.floor) ? station : nearest, null);
    if (!from) return failure('Connect a second station first.');
    const { riders, passenger, overloaded } = this.liftOccupants(game, shaft);
    if (overloaded) return failure('A rig on the deck is too wide for this elevator.');
    if (!clearShaft(game.world, shaft, model, shaft.floor, floorAt(to.y, model), this.liftHeight(game, { riders, passenger }))) {
      return failure('Excavate a clear shaft between stations.');
    }
    this.transit = { x: to.x, fromY: from.y, toY: to.y, call: true, riders, passenger, paused: false, align: false };
    return { ok: true };
  }

  stopLift() {
    if (!this.transit || this.transit.paused) return failure('No moving elevator to pause.');
    this.transit.paused = true;
    return { ok: true };
  }

  resumeLift(game) {
    const trip = this.transit;
    if (!trip?.paused) return failure('No paused elevator to resume.');
    const shaft = this.shaft(game, game.factory.at(trip.x, trip.fromY));
    if (!shaft) return failure('The elevator station is missing.');
    if (!trip.align) {
      const { riders, passenger, overloaded } = this.liftOccupants(game, shaft);
      if (overloaded) return failure('A rig on the deck is too wide for this elevator.');
      Object.assign(trip, { riders, passenger });
    }
    trip.paused = false;
    return { ok: true };
  }

  cancelLift() {
    if (!this.transit) return failure('No active elevator trip.');
    this.transit = null;
    return { ok: true };
  }

  advanceLift(game, dt) {
    this.restoreLifts(game);
    const trip = this.transit;
    if (!trip || trip.paused) return false;
    const from = game.factory.at(trip.x, trip.fromY);
    const to = game.factory.at(trip.x, trip.toY);
    const model = LIFTS[from?.id];
    if (!model || to?.id !== from.id || from.y !== trip.fromY || to.y !== trip.toY) {
      this.cancelLift();
      return false;
    }
    const shaft = this.shaft(game, from);
    const actor = game.rig ?? game.player;
    const carriesActor = game.rig ? trip.riders.includes(game.mounted) : trip.passenger;
    if (!(trip.call ? to : from).powered) return carriesActor;
    if (trip.align) {
      const centeredX = shaft.x * TILE + (model.w * TILE - actor.width) / 2;
      const nextX = actor.x + Math.sign(centeredX - actor.x) * Math.min(110 * dt, Math.abs(centeredX - actor.x));
      if (bodyIsBlocked(game.world, { ...actor, x: nextX })) {
        this.stopLift();
        game.announce('Clear the elevator entrance before resuming.');
        return false;
      }
      Object.assign(actor, { x: nextX, vx: 0, vy: 0 });
      if (game.rig) game.syncRider();
      if (nextX !== centeredX) return carriesActor;
      trip.align = false;
    }
    const target = floorAt(to.y, model);
    const floor = shaft.floor + Math.sign(target - shaft.floor) * Math.min(model.speed * dt, Math.abs(target - shaft.floor));
    if (!clearShaft(game.world, shaft, model, shaft.floor, floor, this.liftHeight(game, trip))) {
      this.stopLift();
      game.announce('Elevator paused at a blocked shaft.');
      return false;
    }
    shaft.floor = floor;
    for (const index of trip.riders) {
      const rig = game.vehicles[index];
      if (rig) Object.assign(rig, { y: floor - rig.height, vx: 0, vy: 0, grounded: true, active: false, work: [] });
    }
    if (carriesActor && game.rig) game.syncRider();
    if (trip.passenger && !game.rig) Object.assign(game.player, { y: floor - game.player.height, vx: 0, vy: 0, grounded: true });
    if (floor === target) {
      this.cancelLift();
      game.announce('Elevator arrived.');
    }
    return carriesActor;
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
