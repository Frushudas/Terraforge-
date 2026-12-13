import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES } from '../js/equipment.js';
import { BUILD } from '../js/industry.js';
import { createPlayer } from '../js/player.js';
import { FIELD_PICK, PICKS, SHOPS, districtAt, nearbyShop, pavedTile, quoteKits, quotePurchase, quoteSale, unitPrice } from '../js/town.js';
import { MAT, MATERIALS, TILE, World } from '../js/world.js';

const shop = id => SHOPS.find(entry => entry.id === id);
const supply = shop('rustwater-outfitter');
const exchange = shop('rustwater-exchange');
const forge = shop('highland-outfitter');
const assay = shop('highland-exchange');

test('all shops have approachable surface doors in their own districts', () => {
  const world = new World('TF-0248');
  for (const shop of SHOPS) {
    const tx = Math.floor(shop.doorX / TILE);
    assert.equal(world.surfaceY(tx) * TILE, shop.y + shop.h);
    assert.equal(districtAt(shop.doorX), shop.district);
    assert.equal(pavedTile(tx, 0), true);
    assert.equal(pavedTile(tx, 2), false);
    assert.equal(nearbyShop(createPlayer({ x: shop.doorX - 7, y: -34 })), shop);
    assert.equal(nearbyShop(createPlayer({ x: shop.doorX - 7, y: 30 })), null);
  }
  assert.equal(nearbyShop(createPlayer()), null);
  assert.equal(nearbyShop(createPlayer({ x: exchange.doorX - 65 })), null);
  assert.equal(districtAt(-850), 'The Backcountry');
});

test('construction suppliers charge for real kits and reject unavailable stock', () => {
  const supplier = shop('rustwater-hardware');
  const pack = Object.freeze({ ladder: 2 });
  const order = quoteKits(supplier, 'ladder', 5, 23, pack);
  assert.equal(order.ok, true);
  assert.equal(order.credits, 3);
  assert.equal(order.inventory.ladder, 7);
  assert.equal(pack.ladder, 2);
  assert.equal(quoteKits(supply, 'ladder', 1, 23, pack).ok, false);
  assert.equal(quoteKits(supplier, 'miner', 1, 100, pack).ok, false);
});

test('Frame & Rail sells every structural kit at its registry price', () => {
  const supplier = shop('rustwater-hardware');
  for (const build of Object.values(BUILD).filter(item => item.tile || item.background)) {
    const order = quoteKits(supplier, build.id, 5, build.cost * 5, {});
    assert.equal(order.ok, true, build.id);
    assert.equal(order.item, build);
    assert.equal(order.inventory[build.id], 5);
    assert.equal(order.credits, 0);
  }
});

test('Rustwater stocks both early elevator tiers and Highland sells the larger models', () => {
  const hardware = shop('rustwater-hardware');
  const rustwater = shop('rustwater-machinery');
  const highland = shop('highland-machinery');
  for (const id of ['lift_personnel', 'lift_cargo']) {
    const budget = BUILD[id].cost * 2 + BUILD.lift_rail.cost * 24;
    assert.ok(budget < VEHICLES.mini.cost, id);
    assert.equal(quoteKits(rustwater, id, 1, budget, {}).ok, true);
    assert.equal(quoteKits(highland, id, 1, budget, {}).ok, false);
  }
  for (const id of ['lift_industrial', 'lift_high_speed', 'lift_atlas']) {
    const budget = BUILD[id].cost;
    assert.equal(quoteKits(highland, id, 1, budget, {}).ok, true);
    assert.equal(quoteKits(rustwater, id, 1, budget, {}).ok, false);
  }
  for (const supplier of [hardware, rustwater, highland]) {
    assert.equal(quoteKits(supplier, 'lift_rail', 5, BUILD.lift_rail.cost * 5, {}).ok, true);
  }
  assert.ok(BUILD.lift_cargo.capacity >= VEHICLES.mini.width);
  assert.ok(BUILD.lift_atlas.capacity >= VEHICLES.earthbreaker.width);
});

test('exchanges quote raw materials, retain other inventory, and pay exact totals', () => {
  const inventory = Object.freeze({ copper: 4, coal: 2, ladder: 3, iron_pick: 1 });
  const copper = MATERIALS[MAT.COPPER].value;
  const coal = MATERIALS[MAT.COAL].value;
  assert.equal(unitPrice(exchange, 'copper'), copper);
  assert.equal(unitPrice(assay, 'copper'), copper);
  assert.equal(unitPrice(supply, 'copper'), 0);
  assert.equal(unitPrice(exchange, 'ladder'), 0);

  const firstSale = quoteSale(exchange, inventory, 0, 'copper', 3);
  assert.equal(firstSale.ok, true);
  assert.equal(firstSale.earned, 3 * copper);
  assert.equal(firstSale.credits, 3 * copper);
  assert.equal(firstSale.count, 3);
  assert.deepEqual(firstSale.sales, [{ key: 'copper', name: 'Copper ore', count: 3, value: copper, earned: 3 * copper }]);
  assert.deepEqual(firstSale.inventory, { copper: 1, coal: 2, ladder: 3, iron_pick: 1 });
  assert.equal(inventory.copper, 4);

  const remaining = quoteSale(assay, firstSale.inventory, firstSale.credits);
  assert.equal(remaining.ok, true);
  assert.equal(remaining.credits, 4 * copper + 2 * coal);
  assert.deepEqual(remaining.inventory, { ladder: 3, iron_pick: 1 });
  assert.equal(quoteSale(exchange, remaining.inventory, remaining.credits).ok, false);
  assert.equal(quoteSale(supply, inventory, 0).ok, false);
  assert.equal(quoteSale(exchange, inventory, 0, 'copper', 5).ok, false);
  assert.equal(quoteSale(exchange, inventory, 0, 'copper', 0).ok, false);
  assert.equal(quoteSale(exchange, inventory, 0, 'copper', 1.5).ok, false);
  assert.equal(quoteSale(exchange, inventory, 0, 'iron_pick').ok, false);
  assert.equal(quoteSale(exchange, inventory, Number.MAX_SAFE_INTEGER).ok, false);
});

test('mined copper funds an iron pick and Highland stocks the steel upgrade', () => {
  const owned = Object.freeze([FIELD_PICK.id]);
  assert.equal(quotePurchase(supply, 'iron_pick', 0, owned).ok, false);
  assert.equal(quotePurchase(exchange, 'iron_pick', 99, owned).ok, false);
  assert.equal(quotePurchase({ ...supply, picks: ['steel_pick'] }, 'steel_pick', 999, owned).ok, false);
  const sale = quoteSale(exchange, { copper: 3 }, 0);
  const iron = quotePurchase(supply, 'iron_pick', sale.credits, owned);
  assert.equal(iron.ok, true);
  assert.equal(iron.item, PICKS.iron_pick);
  assert.equal(iron.credits, sale.credits - PICKS.iron_pick.cost);
  assert.deepEqual(iron.ownedPicks, ['tool', 'iron_pick']);
  assert.deepEqual(owned, ['tool']);
  assert.equal(quotePurchase(supply, 'iron_pick', 999, iron.ownedPicks).ok, false);

  const steel = quotePurchase(forge, 'steel_pick', PICKS.steel_pick.cost, iron.ownedPicks);
  assert.equal(steel.ok, true);
  assert.equal(steel.credits, 0);
  assert.deepEqual(steel.ownedPicks, ['tool', 'iron_pick', 'steel_pick']);
  for (const property of ['speed', 'hardness', 'reach']) {
    assert.ok(FIELD_PICK[property] < iron.item[property] && iron.item[property] < steel.item[property]);
  }
});
