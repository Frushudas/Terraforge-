import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, MAX_AWAY_FACTORY_SECONDS } from '../js/game.js';
import { createVehicle, VEHICLES } from '../js/equipment.js';
import { clearLine } from '../js/player.js';
import { TECHNOLOGIES, makeReadingCode, requiredTechnology } from '../js/research.js';
import { sellersFor } from '../js/town.js';
import { MAT, TILE, World } from '../js/world.js';

const idle = { x: 0, y: 0, mine: false, run: false };

test('stacked door panels open together and do not close through the miner', () => {
  const game = new Game({ player: { x: 100, y: -34 }, inventory: { door: 2 } });
  assert.ok(game.factory.place('door', 5, -1, 1, game.world, game.inventory).ok);
  assert.ok(game.factory.place('door', 5, -2, 1, game.world, game.inventory).ok);
  game.setTarget(132, -12);
  assert.ok(game.toggleDoor(game.nearbyDoor));
  assert.equal(game.world.isSolid(5, -1), false);
  assert.equal(game.world.isSolid(5, -2), false);
  game.player.x = 125;
  assert.equal(game.toggleDoor(game.nearbyDoor), false);
  assert.equal(game.world.get(5, -1), MAT.DOOR_OPEN);
  game.player.x = 100;
  assert.ok(game.toggleDoor(game.nearbyDoor));
  assert.equal(game.world.get(5, -2), MAT.DOOR_CLOSED);
});
function advance(game, frames, input = idle) {
  for (let frame = 0; frame < frames; frame++) game.update(1 / 120, input);
}

test('the miner runs, jumps and lands on the surface', () => {
  const game = new Game();
  advance(game, 4);
  assert.equal(game.player.grounded, true);
  game.update(1 / 120, { ...idle, x: 1, jumpPressed: true });
  advance(game, 24, { ...idle, x: 1 });
  assert.ok(game.player.x > 115);
  assert.ok(game.player.y < -65);
  advance(game, 100);
  assert.equal(game.player.y + game.player.height, 0);
});

test('the starter ladder supports controlled descent and return to the surface', () => {
  const game = new Game();
  game.player.x = 53;
  advance(game, 140, { ...idle, y: 1 });
  assert.ok(game.depth >= 4);
  assert.equal(game.player.climbing, true);
  const before = game.player.y;
  advance(game, 30);
  assert.equal(game.player.y, before);
  advance(game, 155, { ...idle, y: -1 });
  assert.ok(game.player.y + game.player.height < 0);
});

test('one held mining input selects the near tile, then follows the same direction', () => {
  const game = new Game();
  const target = { x: 4.5 * TILE, y: 0.5 * TILE };
  game.setTarget(target.x, target.y + TILE);
  advance(game, 12, { ...idle, mine: true });
  assert.ok(game.mining.progress > 0 && game.mining.progress < 1);
  assert.equal(game.mining.ty, 0);
  assert.notEqual(game.world.get(4, 0), MAT.AIR);
  assert.notEqual(game.world.get(4, 1), MAT.AIR);
  advance(game, 33, { ...idle, mine: true });
  assert.equal(game.world.get(4, 0), MAT.AIR);
  assert.notEqual(game.world.get(4, 1), MAT.AIR);
  advance(game, 110, { ...idle, mine: true });
  assert.equal(game.world.get(4, 1), MAT.AIR);
  assert.ok(game.sampleCount >= 2);
  assert.ok(game.particles.length <= 150);
});

test('hardness and reach gates preserve blocks and sample counts', () => {
  const game = new Game();
  game.world.set(4, 0, MAT.GRANITE);
  game.setTarget(4.5 * TILE, 0.5 * TILE);
  advance(game, 260, { ...idle, mine: true });
  assert.equal(game.world.get(4, 0), MAT.GRANITE);
  assert.equal(game.sampleCount, 0);
  assert.match(game.noticeText, /granite/i);
  game.setTarget(10.5 * TILE, 0.5 * TILE);
  advance(game, 260, { ...idle, mine: true });
  assert.notEqual(game.world.get(10, 0), MAT.AIR);
  assert.equal(game.world.get(4, 0), MAT.GRANITE);
});

test('mining rays account for thin corner intersections between tiles', () => {
  const corner = { isSolid: (x, y) => x === 1 && y === 0 };
  assert.equal(clearLine(corner, 20, 18.8, 2, 2), false);
  assert.equal(clearLine(corner, 25, 30, 2, 2), true);
});

test('a full imported stack leaves the next resource in the terrain', () => {
  const game = new Game({ inventory: { dirt: Number.MAX_SAFE_INTEGER } });
  game.world.set(4, 0, MAT.DIRT);
  game.setTarget(4.5 * TILE, 0.5 * TILE);
  advance(game, 180, { ...idle, mine: true });
  assert.equal(game.world.get(4, 0), MAT.DIRT);
  assert.equal(game.inventory.dirt, Number.MAX_SAFE_INTEGER);
});

test('excavation, player position and sample stacks survive reload', () => {
  const game = new Game();
  game.setTarget(4.5 * TILE, 0.5 * TILE);
  advance(game, 120, { ...idle, mine: true });
  const copy = new Game(JSON.parse(JSON.stringify(game.snapshot())));
  assert.equal(copy.world.get(4, 0), MAT.AIR);
  assert.ok(copy.sampleCount > 0);
  assert.equal(copy.sampleCount, game.sampleCount);
  assert.equal(copy.player.x, game.player.x);
  assert.equal(copy.player.y, game.player.y);
  assert.equal(copy.stats.mined, game.stats.mined);
  assert.equal(copy.stats.deepest, game.stats.deepest);
  assert.equal(copy.time, 0);
});

test('recovering from a shaft restores the miner and leaves some samples behind', () => {
  const game = new Game();
  game.player.x = 53;
  advance(game, 185, { ...idle, y: 1 });
  game.inventory.copper = 8;
  assert.equal(game.rescue(), true);
  assert.equal(game.player.x, 100);
  assert.equal(game.sampleCount, 6);
  assert.equal(game.rescue(), false);
});

test('visiting shops turns copper into a durable upgrade that opens harder rock', () => {
  const game = new Game({ inventory: { copper: 3 } });
  assert.equal(game.sellSamples('copper').ok, false);
  game.player.x = 464;
  assert.equal(game.sellSamples('copper').earned, 42);
  assert.equal(game.sampleCount, 0);
  assert.equal(game.buyPick('iron_pick').ok, false);
  game.player.x = 263;
  assert.equal(game.buyPick('iron_pick').ok, true);
  assert.equal(game.credits, 2);
  assert.equal(game.buyPick('iron_pick').ok, false);
  const restored = new Game(game.snapshot());
  assert.equal(restored.pick.id, 'iron_pick');
  assert.equal(restored.stats.sold, 3);
  restored.player.x = 100;
  restored.world.set(4, 0, MAT.IRON);
  restored.setTarget(4.5 * TILE, 0.5 * TILE);
  advance(restored, 140, { ...idle, mine: true });
  assert.equal(restored.inventory.iron, 1);
});

test('construction is placed, persisted, and recovered without duplicating kits', () => {
  const game = new Game();
  const stock = game.inventory.ladder;
  assert.equal(game.selectKit('ladder'), true);
  game.setTarget(3.5 * TILE, -0.5 * TILE);
  assert.equal(game.placedPreview.valid, true);
  assert.equal(game.placeOrRemove().ok, true);
  assert.equal(game.world.get(3, -1), MAT.LADDER);
  assert.equal(game.inventory.ladder, stock - 1);
  assert.equal(game.placeOrRemove().ok, false);
  const restored = new Game(game.snapshot());
  assert.equal(restored.inventory.ladder, stock - 1);
  restored.buildMode = true;
  restored.removeMode = true;
  restored.setTarget(3.5 * TILE, -0.5 * TILE);
  assert.equal(restored.placeOrRemove().ok, true);
  assert.equal(restored.inventory.ladder, stock);
  restored.setTarget(2.5 * TILE, -0.5 * TILE);
  assert.equal(restored.placeOrRemove().ok, false);
});

test('building protects the player and places machine footprints', () => {
  const game = new Game();
  game.selectKit('block');
  game.setTarget(4.5 * TILE, -0.5 * TILE);
  assert.equal(game.placedPreview.valid, false);
  game.selectKit('crate');
  game.setTarget(6.5 * TILE, -0.5 * TILE);
  assert.equal(game.placeOrRemove().ok, true);
  assert.equal(game.factory.at(6, -1).id, 'crate');
  assert.equal(new Game(game.snapshot()).factory.at(6, -1).id, 'crate');
});

test('processing progresses only with active updates and processed output sells at the exchange', () => {
  const game = new Game({ inventory: { generator: 1, crusher: 1, crate: 1, copper: 2, coal: 1 } });
  for (const [id, x] of [['generator', 6], ['crusher', 7], ['crate', 8]]) {
    assert.equal(game.factory.place(id, x, -1, 1, game.world, game.inventory).ok, true);
  }
  game.factory.insert(6, -1, 'coal', 1, game.inventory);
  game.factory.insert(7, -1, 'copper', 2, game.inventory);
  const saved = new Game(game.snapshot());
  assert.equal(saved.factory.at(8, -1).buffer.length, 0);
  assert.equal(saved.credits, 0);
  advance(saved, 585);
  assert.equal(saved.factory.collect(8, -1, saved.inventory).count, 2);
  assert.equal(saved.resources()[0].key, 'crushed_copper');
  saved.player.x = 464;
  assert.ok(saved.sellSamples().earned > 28);
});

test('enabled offline production consumes real stock once and respects its time limit and earthquakes', () => {
  const now = 1_800_000_000_000;
  const game = new Game({ credits: 75, research: { points: 100 },
    inventory: { generator: 1, crusher: 1, crate: 1, copper: 4, coal: 1 } }, 'away-workshop', now);
  for (const [id, x] of [['generator', 6], ['crusher', 7], ['crate', 8]]) {
    assert.ok(game.factory.place(id, x, -1, 1, game.world, game.inventory).ok);
  }
  game.factory.insert(6, -1, 'coal', 1, game.inventory);
  game.factory.insert(7, -1, 'copper', 4, game.inventory);
  game.markFactoryDeparture(now);
  assert.equal(game.factoryAwayAt, null);
  game.settings.offlineFactory = true;
  game.markFactoryDeparture(now);
  game.markFactoryDeparture(now + 100);
  const original = game.snapshot();
  assert.equal(original.factoryAwayAt, now);
  const loaded = new Game(original, undefined, now + 60_000);
  assert.equal(loaded.factory.at(8, -1).buffer.length, 0);
  assert.equal(loaded.resumeFactory(now + 86_400_000), MAX_AWAY_FACTORY_SECONDS);
  assert.deepEqual(loaded.factory.at(8, -1).buffer, Array(4).fill('crushed_copper'));
  assert.equal(loaded.factory.at(7, -1).buffer.length, 0);
  assert.equal(loaded.factory.at(6, -1).buffer.length, 0);
  assert.equal(loaded.credits, 75);
  assert.equal(loaded.research.points, 100);
  assert.equal(loaded.resumeFactory(now + 86_400_000), 0);
  assert.equal(new Game(loaded.snapshot(), undefined, now + 86_400_000).factoryAwayAt, null);

  const quake = new Game(original, undefined, game.world.nextEarthquakeAt + 1);
  assert.equal(quake.resumeFactory(game.world.nextEarthquakeAt + 1), 0);
  assert.equal(quake.factory.at(8, -1).buffer.length, 0);
});
test('a purchased rig excavates, saves its cargo, and transfers it once', () => {
  const game = new Game({ credits: VEHICLES.mini.cost + 20 });
  assert.equal(game.buyRig('mini').ok, false);
  game.player.x = 1146;
  assert.equal(game.buyRig('mini').ok, true);
  assert.equal(game.credits, 20);
  const [rig] = game.vehicles;
  game.player.x = rig.x;
  game.player.y = rig.y + rig.height - game.player.height;
  assert.equal(game.board(rig), true);
  const cell = game.infrastructure.cell(rig.cell);
  const initialCharge = cell.charge;
  advance(game, 100, idle);
  assert.equal(cell.charge, initialCharge);
  advance(game, 170, { ...idle, y: 1, mine: true });
  assert.ok(cell.charge < initialCharge);
  const restored = new Game(game.snapshot());
  assert.equal(restored.rig.id, 'mini');
  assert.ok(Object.values(restored.rig.cargo).some(value => value > 0));
  assert.equal(restored.unloadRig(restored.rig), true);
  assert.equal(restored.unloadRig(restored.rig), false);
  assert.ok(restored.sampleCount > 0);
  assert.equal(restored.dismount(), true);
});

test('survey gear widens the headlamp and shows time-limited, approximate returns', () => {
  const game = new Game({ credits: 5000 });
  assert.equal(game.scanTerrain().ok, false);
  const radius = game.lightRadius;
  game.player.x = -186;
  assert.equal(game.buySurveyGear('light', 'improved').ok, true);
  assert.ok(game.lightRadius > radius);
  assert.equal(game.buySurveyGear('scanner', 'detector').ok, true);
  game.player.x = 100;
  const result = game.scanTerrain();
  assert.equal(result.ok, true);
  assert.ok(result.marks.length > 0);
  assert.equal(game.scanTerrain().ok, false);
  advance(game, 1090);
  assert.equal(game.scan, null);
  assert.equal(game.scanCooldown, 0);
  game.player.x = -186;
  assert.equal(game.buySurveyGear('scanner', 'radar').ok, false);
  for (let chapter = 1; chapter <= 5; chapter++) {
    assert.equal(game.redeemCode(makeReadingCode(100, `SURVEY0${chapter}`)).ok, true);
  }
  game.player.x = 1333;
  function study(id) {
    for (const required of TECHNOLOGIES[id].requires) study(required);
    if (!game.research.unlocked.includes(id)) assert.equal(game.researchTech(id).ok, true);
  }
  study(requiredTechnology('scanner', 'radar').id);
  game.player.x = -186;
  assert.equal(game.buySurveyGear('scanner', 'radar').ok, true);
  assert.match(game.scanTerrain().reason, /rated/);
  const restored = new Game(game.snapshot());
  assert.equal(restored.gear.light, 'improved');
  assert.equal(restored.gear.scanner, 'radar');
});

test('reading rewards persist and research unlocks paid equipment without converting Credits', () => {
  const game = new Game({ credits: 1500 });
  game.player.x = -1715;
  assert.match(game.buyPick('electric').reason, /Research/);
  const code = makeReadingCode(100, 'BOOK0015');
  assert.equal(game.redeemCode(makeReadingCode(100, 'BOOK0016')).ok, true);
  assert.equal(game.redeemCode(code).ok, true);
  assert.equal(game.credits, 1500);
  assert.match(game.researchTech('deep_hand_tools').reason, /Research Center/);
  game.player.x = 1333;
  assert.equal(game.researchTech('powered_cutting').ok, false);
  assert.equal(game.researchTech('deep_hand_tools').ok, true);
  assert.equal(game.researchTech('powered_cutting').ok, true);
  assert.equal(game.research.points, 25);
  game.player.x = -1715;
  assert.equal(game.buyPick('electric').ok, true);
  assert.equal(game.credits, 0);
  const restored = new Game(game.snapshot());
  assert.equal(restored.pick.id, 'electric');
  assert.equal(restored.redeemCode(code.toLowerCase()).ok, false);
  assert.equal(restored.research.points, 25);
});

test('dragged cable actively charges a depleted battery and removal recovers the cable', () => {
  const game = new Game({ inventory: { generator: 1, charge_small: 1, copper_cable: 1, coal: 1 } });
  assert.equal(game.factory.place('generator', 6, -1, 1, game.world, game.inventory).ok, true);
  assert.equal(game.factory.place('charge_small', 7, -1, 1, game.world, game.inventory).ok, true);
  game.factory.insert(6, -1, 'coal', 1, game.inventory);
  const charger = game.factory.at(7, -1);
  const cell = game.infrastructure.addCell('small_battery', 0);
  assert.equal(game.infrastructure.chargeRequest(game, charger, cell.id).ok, true);
  advance(game, 45);
  assert.equal(cell.charge, 0);
  game.selectKit('copper_cable');
  game.setTarget(6.5 * TILE, -0.5 * TILE);
  assert.equal(game.infrastructure.beginCable(game).ok, true);
  game.setTarget(7.5 * TILE, -0.5 * TILE);
  game.infrastructure.aimCable(game);
  assert.equal(game.cablePreview.valid, true);
  assert.equal(game.infrastructure.endCable(game).ok, true);
  assert.equal(game.world.get(6, -1), MAT.AIR);
  assert.equal(game.inventory.copper_cable, 0);
  advance(game, 120);
  assert.ok(cell.charge > 10);
  const restored = new Game(game.snapshot());
  assert.equal(restored.infrastructure.cell(cell.id).charge, cell.charge);
  restored.buildMode = true;
  restored.buildKit = 'copper_cable';
  restored.removeMode = true;
  restored.setTarget(6.5 * TILE, -0.5 * TILE);
  assert.equal(restored.infrastructure.beginCable(restored).ok, true);
  restored.setTarget(7.5 * TILE, -0.5 * TILE);
  restored.infrastructure.aimCable(restored);
  assert.equal(restored.infrastructure.endCable(restored).ok, true);
  assert.equal(restored.inventory.copper_cable, 1);
  assert.equal(restored.infrastructure.unplug(restored.factory.at(7, -1)), true);
  assert.equal(restored.infrastructure.install(restored, cell.id).ok, true);
  assert.ok(restored.handheldCharge > 10);
});

test('the heavy freight elevator carries the whole mounted rig to a selected station and holds it there', () => {
  const game = new Game({ inventory: { lift_atlas: 3, lift_rail: 12, generator_mk2: 1, coal: 1 } });
  for (let x = 20; x < 26; x++) for (let y = -8; y <= 9; y++) game.world.set(x, y, MAT.AIR);
  for (const y of [-3, 5, 9]) assert.equal(game.factory.place('lift_atlas', 20, y, 1, game.world, game.inventory).ok, true);
  assert.equal(game.factory.place('generator_mk2', 17, -3, 1, game.world, game.inventory).ok, true);
  game.factory.insert(17, -3, 'coal', 1, game.inventory);
  const generator = game.factory.at(17, -3);
  const origin = game.factory.at(20, -3);
  assert.equal(game.network.connect('titan_cable', generator, origin, game.factory, game.world).ok, true);
  const rig = createVehicle('earthbreaker', 20 * TILE + 17, -2 * TILE - VEHICLES.earthbreaker.height);
  rig.cell = game.infrastructure.addCell('heavy_vehicle_battery').id;
  rig.cargo = { copper: 4 };
  game.vehicles.push(rig);
  game.mounted = 0;
  game.syncRider();
  assert.equal(game.infrastructure.extendLift(game, origin, 9).ok, true);
  assert.deepEqual(game.infrastructure.liftStations(game, origin).map(station => station.y), [5, 9]);
  assert.equal(game.infrastructure.startLift(game, origin, 5).ok, true);
  advance(game, 30);
  assert.ok(rig.y > -2 * TILE - rig.height);
  const restored = new Game(game.snapshot());
  advance(restored, 220);
  assert.equal(restored.transit, null);
  assert.equal(restored.rig.y + restored.rig.height, 6 * TILE);
  assert.equal(restored.player.y + restored.player.height, 6 * TILE);
  assert.equal(restored.rig.cargo.copper, 4);
});

test('an overdue earthquake settles the terrain and recovers buried machines without production', () => {
  const now = 1_800_000_000_000;
  const game = new Game({ credits: 21, inventory: { crate: 2, copper: 4 } }, 'quake-test', now);
  const y = 21;
  const future = new World(game.world.seed, game.world.snapshot(), now);
  future.tickCalendar(game.world.nextEarthquakeAt);
  const x = Array.from({ length: 60 }, (_, i) => i + 19).find(tx =>
    future.isSolid(tx, y) && future.isSolid(tx, y + 1) && future.isSolid(tx + 1, y));
  assert.ok(Number.isInteger(x));
  game.world.set(x, y, MAT.AIR);
  game.world.set(x, y + 1, MAT.AIR);
  game.world.set(x + 1, y, MAT.AIR);
  game.world.reinforce(x + 1, y, 1);
  assert.equal(game.factory.place('crate', x, y, 1, game.world, game.inventory).ok, true);
  assert.equal(game.factory.place('crate', x + 1, y, 1, game.world, game.inventory).ok, true);
  game.factory.insert(x, y, 'copper', 2, game.inventory);
  game.player.x = x * TILE + 3;
  game.player.y = y * TILE + 1;
  const due = game.world.nextEarthquakeAt;
  const restored = new Game(game.snapshot(), undefined, due);
  assert.equal(restored.world.events.at(-1).at, due);
  assert.equal(restored.world.isSolid(x, y), true);
  assert.equal(restored.world.get(x + 1, y), MAT.AIR);
  assert.equal(restored.factory.at(x + 1, y).id, 'crate');
  assert.deepEqual(restored.recovery, { crate: 1, copper: 2 });
  assert.equal(restored.credits, 21);
  assert.equal(restored.depth, 0);
  assert.equal(restored.collectRecovery(), true);
  assert.equal(restored.collectRecovery(), false);
  assert.equal(restored.inventory.copper, 4);
});

test('every equipment licence opens a real shop purchase for Credits', () => {
  for (const technology of Object.values(TECHNOLOGIES)) {
    if (technology.legacy) continue;
    const { kind, id } = technology.unlocks[0];
    if (kind === 'passive') continue;
    const [shop] = sellersFor(kind, id);
    assert.ok(shop, `${technology.name} has no seller`);
    const game = new Game({ credits: 1_000_000_000, inventory: technology.samples,
      research: { points: technology.cost, unlocked: technology.requires } });
    const buy = {
      build: () => game.buyKits(id, 1),
      vehicle: () => game.buyRig(id),
      pick: () => game.buyPick(id),
      light: () => game.buySurveyGear(kind, id),
      scanner: () => game.buySurveyGear(kind, id),
      part: () => game.buyPart(id),
    };
    game.player.x = shop.doorX - game.player.width / 2;
    assert.equal(buy[kind]().ok, false, `${id} must be locked before research`);
    game.player.x = 1333;
    assert.equal(game.researchTech(technology.id).ok, true, technology.id);
    for (const key of Object.keys(technology.samples)) assert.equal(game.inventory[key], 0);
    assert.equal(game.credits, 1_000_000_000);
    game.player.x = shop.doorX - game.player.width / 2;
    const bought = buy[kind]();
    assert.equal(bought.ok, true, `${id} at ${shop.name}: ${bought.reason}`);
    assert.ok(game.credits < 1_000_000_000);
    assert.equal(game.research.points, 0);
  }
});
