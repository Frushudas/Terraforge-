import { Game, START_SEED, kitDefinition } from './game.js';
import { DRILL_BITS, LIGHTS, SCANNERS, VEHICLES, cargoCount, drillBitRemaining } from './equipment.js';
import { ALLOY_RECIPES, BUILD, acceptsMaterial, resourceInfo } from './industry.js';
import { BATTERIES, CABLES, CHARGERS, LIFTS } from './power.js';
import { Renderer } from './render.js';
import { CHAPTER_RESEARCH_POINTS, RESEARCH_BRANCHES, TECHNOLOGIES, requiredTechnology } from './research.js';
import { SaveStore } from './save.js';
import { PICKS, quoteSale, sellersFor, unitPrice } from './town.js';
import { UI } from './ui.js';
import { MATERIALS, ORE_PROFILES, TILE } from './world.js';

const STEP = 1 / 120;
const AUTOSAVE_INTERVAL = 6_000;
const INACTIVITY_LIMIT = 120_000;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const MOVEMENT_KEYS = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight',
  'ArrowUp', 'ArrowDown', 'Space', 'ShiftLeft', 'ShiftRight']);
const CHANGE_CONTROL = [ ['auto', 'Automatic'], ['pc', 'Keyboard & mouse'], ['mobile', 'Touch'] ];
const creditNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const ui = new UI();
const renderer = new Renderer(ui.canvas);
const store = new SaveStore();
const keys = new Set();
const targetPointer = { x: 0, y: 0, known: false, anchored: false, touch: null, mouse: null, cable: null, brush: null };
const importer = document.createElement('input');
importer.type = 'file';
importer.accept = '.json,application/json';
importer.hidden = true;
document.body.append(importer);

let game;
let panel = null;
let titleOpen = true;
let titleWorlds = [];
let titleSelected = null;
let titleError = '';
let worldBusy = false;
let active = !document.hidden;
let loadFailure = '';
let saveState = 'Local save';
let lastSnapshot = '';
let lastFrame = 0;
let lastTitleDraw = 0;
let lastHUD = 0;
let lastSave = 0;
let lastCalendarCheck = 0;
let jumpHeld = false;
let jumpQueued = false;
let accumulator = 0;
let dirtyFrame = true;
let changingWorld = false;
let shopFeedback = '';
let researchFeedback = '';
let redeemInput = '';
let catalogueFilter = 'Tools';
let researchFilter = 'mining';
let constructionFilter = 'Blocks';
let monitorFilter = 'All';
let pendingRemoval = null;
let interactingMachine = null;
let interactingRig = null;
let lastActivity = performance.now();
let idlePaused = false;
let releaseWaiting = false;
const UPDATE_NOTICE = 'Update ready. Save, close Terraforge, then reopen it.';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function clearInput() {
  if (targetPointer.brush?.changed) void saveField(true);
  keys.clear();
  jumpHeld = false;
  jumpQueued = false;
  targetPointer.mouse = null;
  targetPointer.touch = null;
  targetPointer.cable = null;
  targetPointer.brush = null;
  if (game) game.infrastructure.drag = null;
  ui.resetHeld();
}

function useGame(next) {
  game = next;
  game.onNotice = message => ui.notice(message);
  if (game.eventNotice) ui.notice(game.eventNotice);
  targetPointer.known = false;
  clearInput();
  dirtyFrame = true;
  renderHUD();
  game.follow(0, renderer.width, renderer.height, ui.controlMode === 'mobile');
}

function renderHUD() {
  const nearbyLadder = Math.abs(game.player.x + game.player.width / 2 - 60) < 33 && game.depth < 11;
  const shop = game.nearbyShop;
  const rig = game.nearbyRig;
  const machine = shop ? null : game.nearbyMachine;
  const slots = equippedSlots();
  const mountedCell = game.rig && game.infrastructure.cell(game.rig.cell);
  const mountedBit = game.rig && DRILL_BITS[game.rig.bit];
  ui.render({
    depth: game.depth,
    credits: game.credits,
    researchPoints: game.research.points,
    samples: game.sampleCount,
    seed: game.world.seed,
    location: game.location,
    area: game.area,
    tool: game.rig ? VEHICLES[game.rig.id].name : game.pick.name,
    objective: game.objective(),
    resources: game.resources(),
    hotbar: slots,
    selected: slots.findIndex(slot => slot.id === (game.buildMode ? game.buildKit : game.equippedPick)),
    buildMode: game.buildMode,
    removeMode: game.removeMode,
    replaceMode: game.replaceMode,
    buildLabel: kitDefinition(game.buildKit).name,
    cableMode: game.cableMode,
    scanner: SCANNERS[game.gear.scanner]?.name,
    scanCooldown: game.scanCooldown,
    drillEnergy: game.rig ? (mountedCell ? mountedCell.charge / BATTERIES[mountedCell.type].capacity * 100 : 0)
      : game.pick.energy ? game.handheldCharge : undefined,
    drillWear: mountedBit ? 100 * drillBitRemaining(game.rig) / mountedBit.durability : undefined,
    nearbyShop: game.ridingLift ? { name: game.transit.paused ? 'Elevator stopped' : 'Elevator in transit', actionLabel: game.transit.paused ? 'Resume' : 'Stop' }
      : shop ? { name: shop.name, actionLabel: shop.type === 'exchange' ? 'Trade' : shop.research ? 'Research' : 'Shop' }
        : machine && (!rig || LIFTS[machine.id] || CHARGERS[machine.id]) ? { name: BUILD[machine.id].name, actionLabel: 'Use' }
          : rig ? { name: VEHICLES[rig.id].name, actionLabel: game.rig ? 'Exit' : 'Rig' }
            : game.nearbyDoor ? { name: 'Door', actionLabel: 'Use' } : null,
    controls: game.settings.controls,
    status: saveState,
    paused: Boolean(panel),
    hint: nearbyLadder ? {
      key: ui.controlMode === 'mobile' ? '↑ ↓' : 'W / S', text: 'Shaft ladder',
    } : undefined,
  });
}

function equippedSlots() {
  if (!game.buildMode) return game.ownedPicks.map(id => ({ id, label: PICKS[id].name, icon: 'pick' }));
  const kits = game.kits().filter(kit => kit.id !== 'lift_rail');
  const selected = kitDefinition(game.buildKit);
  if (!kits.includes(selected)) kits.unshift(selected);
  return kits.slice(0, 8).map(kit => ({ id: kit.id, label: kit.name, icon: kit.kind ?? 'cable', count: game.inventory[kit.id] ?? 0 }));
}

async function saveField(quiet = false, force = false) {
  if (!game || titleOpen || loadFailure || changingWorld) return false;
  const snapshot = game.snapshot();
  const fingerprint = JSON.stringify(snapshot);
  if (!force && fingerprint === lastSnapshot) return true;
  try {
    await store.save(snapshot);
    lastSnapshot = fingerprint;
    saveState = 'Saved on this device';
    if (!quiet) ui.notice('World saved.');
    return true;
  } catch (error) {
    saveState = 'Save unavailable';
    if (!quiet) ui.notice(error.message || 'The world could not be saved.');
    return false;
  } finally {
    renderHUD();
  }
}

function button(label, action, options = {}) { return { label, action, ...options }; }
function done(label = 'Continue') { return button(label, 'close', { primary: true }); }

function pickRow(pick) {
  return {
    name: pick.name,
    description: `${pick.description} Tier ${pick.hardness} · ${pick.speed}× mining speed · ${pick.reach} tiles reach.`,
    icon: pick.energy ? 'drill' : 'pick',
  };
}

function gearRow(kind, item) {
  const isLight = kind === 'light';
  return { name: item.name, icon: isLight ? 'light' : 'radar',
    description: `${item.description} Range ${isLight ? Math.round(item.radius / 24) : item.radius} tiles.` };
}

function offerPrice(kind, item) {
  const lock = game.lockedTechnology(kind, item.id);
  return { locked: Boolean(lock), label: `${item.cost} Credits${lock ? ` · ${lock.name}` : ''}` };
}

function worksiteRow(kit) {
  const cable = CABLES[kit.id];
  const charger = CHARGERS[kit.id];
  const lift = LIFTS[kit.id];
  const stats = [];
  if (cable) stats.push(`Tier ${cable.rank} · ${cable.capacity} power · ${cable.maxLength} tiles span · ${cable.maxDepth} m depth. Drag between machine connectors.`);
  else {
    const footprint = kit.tier ? 1 + 2 * kit.radius : null;
    stats.push(footprint ? `${footprint}×${footprint} protection area` : `${kit.w}×${kit.h} tiles`);
    if (kit.power) stats.push(`${kit.power} power`);
    if (kit.minCable) stats.push(`Cable tier ${kit.minCable}`);
    if (kit.kind === 'miner') stats.push(`${kit.rate}s per extraction · ${kit.maxDepth} m depth. Place over rock and connect output.`);
    if (kit.selective) stats.push('Pick a target ore in the miner controls.');
    if (kit.kind === 'drone') stats.push(`${kit.reach}-tile range · ${kit.maxDepth} m depth. Give the drone an open route to exposed ore.`);
    if (charger) stats.push(`${charger.rate} energy/s. Connect a generator and load a ${charger.compatibility} battery.`);
    if (lift) stats.push(`${lift.speed} px/s · ${lift.capacity ? `rigs up to ${lift.capacity}px wide` : 'personnel only'}. Wire matching stations and extend rails in a clear shaft.`);
    if (kit.kind === 'generator') stats.push(`${kit.supply} power. Load coal and wire your machines.`);
    if (kit.kind === 'battery') stats.push('Wire to a generator to store surplus power.');
    if (['crusher', 'furnace', 'refinery', 'crate', 'washer', 'smelter', 'foundry', 'maintenance'].includes(kit.kind)) {
      stats.push('Load using Interact or connect a conveyor.');
    }
    if (kit.kind === 'maintenance') stats.push('Place beside a miner and stock compatible bits.');
    if (kit.kind === 'crate') stats.push(`Capacity ${kit.capacity} items`);
    if (kit.background) stats.push('Place behind foreground tiles.');
    else if (kit.kind === 'door') stats.push('Stack two panels for a doorway. Press Interact to open.');
    else if (kit.kind === 'ramp') stats.push('Rotate to change slope direction.');
    else if (kit.tile) stats.push('Place in an open tile.');
    if (kit.directional || kit.kind === 'belt') stats.push('Rotate toward the next machine.');
  }
  const icon = cable ? 'cable' : charger ? 'battery' : lift ? 'lift' : kit.kind;
  return { name: kit.name, icon, preview: { icon, color: kit.color }, description: [kit.description, ...stats].join(' · ') };
}

function cellRow(model, cell) {
  const charge = cell ? `${Math.floor(cell.charge)} / ${model.capacity} energy` : `${model.capacity} energy`;
  return { name: `${model.name}${cell ? ` #${cell.id}` : ''}`, icon: 'battery', preview: 'battery',
    description: `${model.description} ${model.kind === 'small' ? 'Handheld' : 'Vehicle'} tier ${model.tier} · ${charge}.` };
}

function bitRow(bit) {
  return { name: bit.name, icon: 'drill', preview: 'drill',
    description: `${bit.description} Hardness ${bit.hardness} · ${bit.durability} wear units.` };
}

function bitStatus(equipment) {
  const bit = DRILL_BITS[equipment.bit];
  return bit ? `${bit.name} · ${Math.ceil(drillBitRemaining(equipment))} / ${bit.durability} durability`
    : 'No drill bit installed.';
}

function bitEntries(action) {
  return Object.values(DRILL_BITS).filter(bit => game.inventory[bit.id] > 0).map(bit => ({
    ...bitRow(bit), meta: `×${game.inventory[bit.id]}`,
    actions: action ? [button('Fit bit', action, { value: bit.id })] : [],
  }));
}

function batteryOffers(shop) {
  return (shop.batteries ?? []).map(id => {
    const battery = BATTERIES[id];
    return { ...cellRow(battery), meta: `${battery.cost} Credits`,
      actions: [button('Buy battery', 'buy-battery', { value: id, disabled: game.credits < battery.cost })] };
  });
}

function shopSpec(shop) {
  if (!shop) return { title: 'Shop', body: 'Walk up to the shop door to trade.', actions: [done('Back to world')] };
  const dialog = { title: shop.name, subtitle: `${shop.district} · ${game.credits} Credits`, actions: [done('Back to world')] };
  if (shop.parts) {
    const items = shop.parts.map(id => {
      const bit = DRILL_BITS[id];
      const price = offerPrice('part', bit);
      return { ...bitRow(bit), meta: price.label,
        actions: [button(price.locked ? 'Research required' : 'Buy bit', 'buy-part',
          { value: id, disabled: price.locked || game.credits < bit.cost })] };
    });
    return { ...dialog, body: shopFeedback, items: [...items, ...batteryOffers(shop)] };
  }
  if (shop.lamps) {
    const offerings = [...shop.lamps.map(id => ['light', LIGHTS[id]]), ...shop.scanners.map(id => ['scanner', SCANNERS[id]])];
    return { ...dialog, body: shopFeedback || undefined, items: offerings.map(([kind, item]) => {
      const owned = (kind === 'light' ? game.gear.lights : game.gear.scanners).includes(item.id);
      const equipped = game.gear[kind] === item.id;
      const value = `${kind}/${item.id}`;
      const price = offerPrice(kind, item);
      return { ...gearRow(kind, item), meta: equipped ? 'Equipped' : owned ? 'Owned' : price.label,
        actions: equipped ? [] : owned ? [button('Equip', 'equip-survey', { value })]
          : [button(price.locked ? 'Research required' : `Buy for ${item.cost}`, 'buy-survey',
            { value, disabled: price.locked || game.credits < item.cost })] };
    }) };
  }
  if (shop.rigs) {
    return {
      ...dialog, body: shopFeedback || undefined,
      items: shop.rigs.map(id => {
        const model = VEHICLES[id];
        const owned = game.vehicles.some(rig => rig.id === id);
        const price = offerPrice('vehicle', model);
        return { name: model.name, icon: 'rig', preview: { icon: 'rig', color: model.color }, meta: owned ? 'Owned' : price.label,
          description: `${model.description} Tier ${model.hardness} · ${model.cargo} cargo slots · tier ${model.batteryTier} battery included. ${model.driveEnergy}/s driving · +${model.cutEnergy}/s cutting.`,
          actions: owned ? [] : [button(price.locked ? 'Research required' : `Buy for ${model.cost}`, 'buy-rig',
            { value: id, disabled: price.locked || game.credits < model.cost, primary: true })] };
      }),
    };
  }
  if (shop.kits) {
    const batteries = batteryOffers(shop);
    return {
      ...dialog,
      body: shopFeedback || undefined,
      items: [...shop.kits.map(id => {
        const kit = kitDefinition(id);
        const price = offerPrice('build', kit);
        return { ...worksiteRow(kit), meta: price.label,
          actions: price.locked ? [button('Research required', 'buy-kit', { disabled: true })]
            : [button('Buy 1', 'buy-kit', { value: id, disabled: game.credits < kit.cost, primary: true }),
              button('Buy 5', 'buy-kit-pack', { value: id, disabled: game.credits < kit.cost * 5 })] };
      }), ...batteries],
    };
  }
  if (shop.type === 'outfitter') {
    return {
      ...dialog,
      body: shopFeedback || undefined,
      items: shop.picks.map(id => {
        const pick = PICKS[id];
        const owned = game.ownedPicks.includes(id);
        const equipped = game.equippedPick === id;
        const price = offerPrice('pick', pick);
        const actions = owned ? (equipped ? [] : [button('Equip', 'equip-pick', { value: id })])
          : [button(price.locked ? 'Research required' : `Buy for ${pick.cost}`, 'buy-pick',
            { value: id, disabled: price.locked || game.credits < pick.cost, primary: true })];
        return { ...pickRow(pick), meta: equipped ? 'Equipped' : owned ? 'Owned' : price.label, actions };
      }),
    };
  }
  const offer = quoteSale(shop, game.inventory, game.credits);
  const items = game.resources().flatMap(material => {
    const price = unitPrice(shop, material.key);
    if (!price) return [];
    const actions = [button('Sell 1', 'sell-one', { value: material.key })];
    if (material.count > 1) actions.push(button('Sell stack', 'sell-stack', { value: material.key }));
    return [{ ...material, description: `${material.count} in pack · ${price} Credits each`,
      meta: `${price * material.count} Credits`, actions }];
  });
  if (offer.ok && items.length > 1) dialog.actions.unshift(button(`Sell all for ${offer.earned}`, 'sell-all'));
  return { ...dialog, body: shopFeedback || (!items.length ? 'Bring minerals or processed goods to sell here.' : undefined), items };
}

function machineSpec(machine) {
  const build = BUILD[machine.id];
  const charger = CHARGERS[machine.id];
  const lift = LIFTS[machine.id];
  if (charger) {
    const current = game.infrastructure.charging.find(job => job.x === machine.x && job.y === machine.y);
    const cell = current && game.infrastructure.cell(current.cell);
    const items = (cell ? [cell] : game.infrastructure.cells.filter(entry => BATTERIES[entry.type].kind === charger.compatibility))
      .map(entry => ({ ...cellRow(BATTERIES[entry.type], entry),
        actions: cell ? [button('Remove battery', 'unplug-battery')]
          : [button('Charge', 'charge-battery', { value: entry.id, disabled: entry.charge >= BATTERIES[entry.type].capacity })] }));
    return { title: build.name, subtitle: machine.status,
      body: [worksiteRow(build).description, shopFeedback || 'Charging advances while you play.'],
      items, actions: [done('Back to world')] };
  }
  if (lift) {
    const power = game.infrastructure;
    const shaft = power.shaft(game, machine);
    const atStation = Math.abs((machine.y + lift.h) * TILE - shaft.floor) < .02;
    const trip = power.transit?.x === shaft.x ? power.transit : null;
    const items = game.factory.objects.filter(station => station !== machine && station.id === machine.id && station.x === machine.x)
      .sort((a, b) => a.y - b.y).map(station => {
        const within = station.y >= shaft.topY && station.y <= shaft.bottomY;
        const route = within ? power.liftPath(game, machine, station) : null;
        const rails = Math.max(shaft.topY - station.y, station.y - shaft.bottomY, 0);
        const description = within ? route.reason : `Extend ${rails} tiles · ${game.inventory.lift_rail ?? 0} rails in pack`;
        return { name: `Station · ${game.world.depthAt(station.x, station.y)} m`, icon: 'lift', description,
          actions: within ? [button('Travel', 'lift-travel', { value: station.y, disabled: !atStation || !route.ok || Boolean(trip), primary: true })]
            : [button('Extend rails', 'lift-extend', { value: station.y, disabled: (game.inventory.lift_rail ?? 0) < rails || Boolean(trip) })] };
      });
    const actions = [];
    if (trip) actions.push(button(trip.paused ? 'Resume' : 'Stop', trip.paused ? 'lift-resume' : 'lift-stop'));
    else if (!atStation) actions.push(button('Call elevator', 'lift-call', { primary: true }));
    actions.push(done('Back to world'));
    return { title: build.name, subtitle: machine.status,
      body: [worksiteRow(build).description, shopFeedback,
        atStation ? 'Platform here' : trip ? (trip.paused ? 'Platform stopped' : 'Platform in transit') : 'Platform at another stop',
        !items.length ? 'Install another station directly above or below this one.' : ''],
      items, actions };
  }
  const count = build.kind === 'crate' ? machine.buffer.length : machine.output.length;
  const list = packets => {
    const stack = {};
    for (const key of packets) stack[key] = (stack[key] ?? 0) + 1;
    return Object.entries(stack).map(([key, amount]) => `${amount} × ${resourceInfo(key)?.name ?? DRILL_BITS[key]?.name ?? key}`).join(', ') || 'Empty';
  };
  const info = [worksiteRow(build).description];
  if (machine.id === 'storage_silo') {
    info.push(game.research.unlocked.includes('silo_dispatch')
      ? `Dispatch ${machine.dispatch ? 'on' : 'off'} · Output through the facing lower port`
      : 'Silo Dispatch research adds an automatic outlet.');
  }
  if (build.kind === 'miner') info.push(bitStatus(machine));
  if (build.selective) info.push(machine.ore ? `Filter · ${resourceInfo(machine.ore).name}` : 'Set an ore filter to start.');
  if (build.kind === 'foundry') {
    info.push(...ALLOY_RECIPES.map(recipe => `${recipe.name} · ${recipe.inputs.map(input => resourceInfo(input).name).join(' + ')}`));
  }
  if (machine.buffer.length) info.push(`${build.kind === 'crate' ? 'Storage' : 'Input'} · ${list(machine.buffer)}`);
  if (machine.output.length) info.push(`Output · ${list(machine.output)}`);
  if (build.kind === 'generator') info.push(`Fuel reserve · ${Math.ceil(machine.fuel)} seconds at full load`);
  if (build.kind === 'battery') info.push(`Stored energy · ${Math.floor(machine.fuel)} / ${build.chargeCapacity} power-seconds`);
  if (shopFeedback) info.push(shopFeedback);
  const spares = Object.values(DRILL_BITS).filter(bit => game.inventory[bit.id] > 0).map(bit =>
    ({ ...bitRow(bit), key: bit.id, count: game.inventory[bit.id] }));
  const items = [...game.resources(), ...spares].filter(item => acceptsMaterial(machine, item.key)).map(item => {
    const actions = [button('Load 1', 'load-one', { value: item.key })];
    if (item.count > 1) actions.push(button('Load stack', 'load-stack', { value: item.key }));
    return { ...item, meta: `×${item.count}`, actions };
  });
  if (build.kind === 'miner') items.unshift(...bitEntries('fit-machine-bit'));
  const actions = count ? [button(`Collect (${count})`, 'collect')] : [];
  if (machine.id === 'storage_silo' && game.research.unlocked.includes('silo_dispatch')) {
    actions.push(button(machine.dispatch ? 'Turn dispatch off' : 'Turn dispatch on', 'silo-dispatch'));
  }
  const fields = [];
  if (build.selective) {
    const ores = Object.values(ORE_PROFILES).map(ore => MATERIALS[ore.id]).filter(ore => ore.hardness <= build.hardness);
    fields.push({ name: 'ore', label: 'Target ore', value: machine.ore ?? '',
      options: [{ value: '', label: 'No target' }, ...ores.map(ore => ({ value: ore.key, label: ore.name }))] });
    actions.push(button('Set filter', 'miner-filter', { submit: true }));
  }
  actions.push(done('Back to world'));
  return { title: build.name, subtitle: machine.status, body: info, fields, items, actions };
}

function researchSpec() {
  const atCenter = Boolean(game.nearbyShop?.research);
  const branches = Object.entries(RESEARCH_BRANCHES);
  return {
    title: 'Research', subtitle: `${game.research.points} Research Points`,
    body: [researchFeedback, atCenter ? 'Unlock a licence here, then buy the equipment with Credits.'
      : 'Visit the Research Center east of Rustwater to unlock equipment.'],
    categories: branches.map(([value, label]) => ({ label, value, action: 'research-filter', active: value === researchFilter })),
    items: Object.values(TECHNOLOGIES).filter(tech => !tech.legacy && tech.branch === researchFilter).map(tech => {
      const completed = game.research.unlocked.includes(tech.id);
      const missing = tech.requires.filter(id => !game.research.unlocked.includes(id));
      const needs = missing.map(id => TECHNOLOGIES[id].name).join(', ');
      const samples = Object.entries(tech.samples);
      const lacksSamples = samples.some(([key, amount]) => (game.inventory[key] ?? 0) < amount);
      const sampleLabel = samples.map(([key, amount]) => `${amount} ${resourceInfo(key).name}`).join(', ');
      const { kind, id } = tech.unlocks[0];
      const goods = { pick: PICKS, vehicle: VEHICLES, build: BUILD, light: LIGHTS, scanner: SCANNERS, part: DRILL_BITS };
      const item = (kind === 'build' ? kitDefinition(id) : goods[kind]?.[id]);
      const store = sellersFor(kind, id).map(shop => shop.name).join(', ');
      const purchase = item && store ? `${item.name} · ${creditNumber.format(item.cost)} Credits · ${store}` : '';
      return {
        name: tech.name, description: [tech.description, needs ? `Requires ${needs}.` : '',
          sampleLabel ? `Samples ${sampleLabel}` : '', purchase].filter(Boolean).join(' · '),
        meta: completed ? (store ? 'Unlocked · Available to buy' : 'Unlocked · Active') : `${tech.cost} RP`, icon: 'research',
        actions: completed ? [] : [button('Unlock', 'unlock-tech', { value: tech.id,
          disabled: !atCenter || Boolean(missing.length) || lacksSamples || game.research.points < tech.cost, primary: true })],
      };
    }),
    actions: [button('Redeem Code', 'redeem'), button('Upgrade Catalogue', 'catalogue'), done('Back to world')],
  };
}

function catalogueSpec() {
  const machine = kit => !kit.tile && !kit.tier && !kit.background;
  const groups = {
    Tools: Object.values(PICKS).map(item => ['pick', item]),
    Rigs: Object.values(VEHICLES).map(item => ['vehicle', item]),
    Industry: Object.values(BUILD).filter(machine).map(item => ['build', item]),
    Construction: Object.values(BUILD).filter(kit => !machine(kit)).map(item => ['build', item]),
    Power: [...Object.values(CABLES).map(item => ['build', item]), ...Object.values(BATTERIES).map(item => ['battery', item])],
    Parts: Object.values(DRILL_BITS).map(item => ['part', item]),
    Survey: [...Object.values(LIGHTS).map(item => ['light', item]), ...Object.values(SCANNERS).map(item => ['scanner', item])],
  };
  const owned = {
    pick: id => game.ownedPicks.includes(id),
    vehicle: id => game.vehicles.some(rig => rig.id === id),
    build: id => Boolean(game.inventory[id]) || game.factory.objects.some(object => object.id === id),
    light: id => game.gear.lights.includes(id),
    scanner: id => game.gear.scanners.includes(id),
    battery: id => game.infrastructure.cells.some(cell => cell.type === id),
    part: id => Boolean(game.inventory[id]),
  };
  return {
    title: 'Upgrade Catalogue', subtitle: catalogueFilter,
    items: groups[catalogueFilter].map(([kind, item]) => {
      const tech = requiredTechnology(kind, item.id);
      const knows = !tech || game.research.unlocked.includes(tech.id);
      const status = owned[kind](item.id) ? 'Owned' : knows ? `${item.cost} Credits` : 'Research required';
      const specs = kind === 'vehicle' ? `Tier ${item.hardness} · ${item.cargo} cargo · battery tier ${item.batteryTier} · ${item.cost} Credits`
        : `${item.cost} Credits`;
      const row = kind === 'pick' ? pickRow(item) : kind === 'light' || kind === 'scanner' ? gearRow(kind, item)
        : kind === 'battery' ? cellRow(item) : kind === 'part' ? bitRow(item) : kind === 'build' ? worksiteRow(item)
          : { name: item.name, description: item.description, icon: 'rig', preview: { icon: 'rig', color: item.color } };
      const sellers = sellersFor(kind, item.id).map(shop => shop.name).join(', ');
      return { ...row, meta: status, description: [row.description, specs,
        tech ? `${tech.name} research · ${tech.cost} RP` : '', sellers].filter(Boolean).join(' · ') };
    }),
    actions: [...Object.keys(groups).map(value => button(value, 'catalogue-filter', { value, primary: value === catalogueFilter })),
      button('Research', 'research'), done('Back to world')],
  };
}

function batteryEntries(rig = null) {
  const power = game.infrastructure;
  return power.cells.flatMap(cell => {
    const model = BATTERIES[cell.type];
    if (rig && model.kind !== 'vehicle') return [];
    const charging = power.charging.some(job => job.cell === cell.id);
    const installed = model.kind === 'small' ? power.handCell === cell.id : game.vehicles.some(vehicle => vehicle.cell === cell.id);
    const canFit = model.kind === 'small' || (rig && model.tier >= game.rigModel(rig).batteryTier);
    const actions = !installed && !charging && canFit
      ? [button(model.kind === 'small' ? 'Fit to drill' : 'Fit to rig', 'fit-cell', { value: cell.id })] : [];
    return [{ ...cellRow(model, cell), meta: charging ? 'Charging' : installed ? 'Installed' : 'Spare', actions }];
  });
}

const constructionCategories = {
  Blocks: ['block', 'wall', 'beam', 'door'],
  Platforms: ['platform', 'floor'],
  Transportation: ['belt', 'lift', 'lift_rail', 'cargo_lift', 'ladder', 'ramp', 'sorter'],
  Utilities: ['lamp', 'generator', 'charger', 'battery', 'reinforcement', 'cable'],
  Machinery: [],
};

function constructionItems(ownedOnly = false) {
  return (ownedOnly ? game.kits() : [...Object.values(BUILD), ...Object.values(CABLES)]).filter(kit => {
    if (ownedOnly) return true;
    const category = Object.keys(constructionCategories).find(name => constructionCategories[name].includes(kit.kind ?? 'cable'));
    return (category ?? 'Machinery') === constructionFilter;
  }).map(kit => {
    const row = worksiteRow(kit);
    const licence = requiredTechnology('build', kit.id);
    const amount = game.inventory[kit.id] ?? 0;
    return { ...row, meta: amount ? `×${amount} in pack` : game.lockedTechnology('build', kit.id) ? 'Research locked' : 'Not in pack',
      description: `${row.description} · ${kit.cost} Credits${licence ? ` · ${licence.name} · ${licence.cost} RP` : ''}`,
      actions: kit.id === 'lift_rail' ? [] : [button('Select', 'select-kit', {
        value: kit.id, disabled: Boolean(game.rig) || (!amount && !kit.background),
      })] };
  });
}

function panelSpec(kind) {
  if (kind === 'shop') return shopSpec(game.nearbyShop);
  if (kind === 'machine' && interactingMachine) return machineSpec(interactingMachine);
  if (kind === 'research') return researchSpec();
  if (kind === 'catalogue') return catalogueSpec();
  if (kind === 'monitor') {
    const equipment = game.factory.objects;
    const nearby = game.nearbyMachine;
    const categories = ['All', 'Operating', 'Waiting'].map(label =>
      ({ label, value: label, action: 'monitor-filter', active: label === monitorFilter }));
    const items = equipment.slice().sort((a, b) => a.y - b.y || a.x - b.x)
      .filter(machine => monitorFilter === 'All' || machine.active === (monitorFilter === 'Operating'))
      .map(machine => {
        const build = BUILD[machine.id];
        const power = build.power ? ` · ${machine.powered ? 'Powered' : `Rated for ${build.power} power`}` : '';
        const description = `${game.world.depthAt(machine.x, machine.y)} m depth · column ${machine.x}${power}`;
        return { name: build.name, preview: { icon: build.kind, color: build.color }, description, meta: machine.status,
          actions: machine === nearby ? [button('Open', 'monitor-machine', { value: `${machine.x},${machine.y}` })] : [] };
      });
    return {
      title: 'Factory Monitor', subtitle: `${equipment.filter(machine => machine.active).length} operating · ${equipment.length} installed`,
      categories, items, body: items.length ? undefined : 'No equipment in this view.',
      actions: [button('Pause menu', 'pause-menu'), done('Back to world')],
    };
  }
  if (kind === 'construction') return {
    title: 'Construction', subtitle: 'Build from your pack',
    categories: Object.keys(constructionCategories).map(name => ({
      label: name, action: 'construction-filter', value: name, active: name === constructionFilter,
    })),
    items: constructionItems(), actions: [button('Upgrade Catalogue', 'catalogue'), done('Back to world')],
  };
  if (kind === 'remove-equipment') return {
    title: `Remove ${BUILD[pendingRemoval.object.id].name}?`,
    body: 'Connections will detach. Empty stored resources before removing equipment.',
    actions: [button('Remove', 'confirm-remove', { primary: true }), done('Cancel')],
  };
  if (kind === 'redeem') return {
    title: 'Redeem Code', subtitle: `${game.research.points} Research Points`,
    body: [researchFeedback, `One completed chapter from any book earns ${CHAPTER_RESEARCH_POINTS} RP.`],
    fields: [{ name: 'code', label: 'Reading reward code', type: 'text', placeholder: 'TF1-…', maxLength: 64,
      required: true, value: redeemInput }],
    actions: [button('Redeem', 'redeem-submit', { submit: true, primary: true }),
      button('Research', 'research'), done('Back to world')],
  };
  if (kind === 'geology') {
    const history = game.world.events.slice(-10).reverse();
    return {
      title: 'Geology', subtitle: 'Earthquake journal',
      body: [game.world.nextEarthquakeAt === null ? 'No event scheduled.' : `Next event · ${dateFormat.format(game.world.nextEarthquakeAt)}`,
        'Unreinforced rock regenerates every 30–60 days. Bracing works in the upper 25% of the world.'],
      items: history.map(event => ({ name: `Earthquake ${event.generation}`, meta: dateFormat.format(event.at) })),
      actions: [button('Recovery', 'recovery'), done('Back to world')],
    };
  }
  if (kind === 'recovery') {
    const items = Object.entries(game.recovery).map(([id, quantity]) => {
      const item = kitDefinition(id) ?? resourceInfo(id) ?? DRILL_BITS[id];
      return { name: item.name, meta: `×${quantity}`, icon: item.kind ?? 'ore', color: item.color };
    });
    return { title: 'Recovery', subtitle: 'Earthquake salvage',
      body: items.length ? 'Recovered machinery and its contents are ready to collect.' : 'No items to recover.',
      items, actions: [button('Recover all', 'collect-recovery', { disabled: !items.length }), done('Back to world')] };
  }
  if (kind === 'rig' && interactingRig) {
    const rig = interactingRig;
    const model = VEHICLES[rig.id];
    const actions = [button('Enter rig', 'board', { primary: true }), done('Back to world')];
    if (cargoCount(rig)) actions.unshift(button('Unload cargo', 'unload-rig'));
    const cell = game.infrastructure.cell(rig.cell);
    return { title: model.name, subtitle: `${cargoCount(rig)} / ${model.cargo} cargo`,
      body: [cell ? `Battery · ${Math.floor(cell.charge)} / ${BATTERIES[cell.type].capacity} energy` : 'Fit a compatible battery.', bitStatus(rig),
        'Hold Mine while steering. Hold Down and Mine to descend.', shopFeedback],
      items: [...bitEntries('fit-rig-bit'), ...batteryEntries(rig)], actions };
  }
  if (kind === 'inventory') {
    const resources = game.resources().sort((a, b) => b.count - a.count);
    const picks = game.ownedPicks.map(id => {
      const equipped = game.equippedPick === id;
      return { ...pickRow(PICKS[id]), meta: equipped ? 'Equipped' : 'Owned',
        actions: equipped ? [] : [button('Equip', 'equip-pick', { value: id })] };
    });
    const gear = [...game.gear.lights.map(id => ['light', LIGHTS[id]]), ...game.gear.scanners.map(id => ['scanner', SCANNERS[id]])]
      .map(([kind, item]) => {
        const equipped = game.gear[kind] === item.id;
        return { ...gearRow(kind, item), meta: equipped ? 'Equipped' : 'Owned',
          actions: equipped ? [] : [button('Equip', 'equip-survey', { value: `${kind}/${item.id}` })] };
      });
    return {
      title: 'Inventory', subtitle: `${game.sampleCount} samples · ${game.credits} Credits`,
      body: [shopFeedback, game.rig ? bitStatus(game.rig) : ''],
      items: [...picks, ...gear, ...batteryEntries(game.rig), ...bitEntries(game.rig ? 'fit-rig-bit' : undefined), ...constructionItems(true),
        ...resources.map(material => ({ ...material, meta: `×${material.count}` }))],
      actions: [...(game.rig ? [button('Exit rig', 'exit-rig')] : [button('Construction', 'construction')]),
        ...(game.rig && cargoCount(game.rig) ? [button('Unload cargo', 'unload-rig')] : []), done('Back to world')],
    };
  }
  if (kind === 'settings') {
    const percent = Math.round(game.settings.volume * 100);
    return {
      title: 'Settings', subtitle: 'Controls, audio, and production',
      items: [
        { name: 'Input layout', description: 'Switch the on-screen controls for your device.',
          actions: CHANGE_CONTROL.map(([value, label]) => button(label, 'control-mode', { value, primary: game.settings.controls === value })) },
        { name: 'Sound effects', meta: game.settings.sound ? `${percent}%` : 'Muted',
          actions: [button(game.settings.sound ? 'Mute' : 'Unmute', 'sound'), ...[0.25, 0.65, 1]
            .map(value => button(`${Math.round(value * 100)}%`, 'volume', { value, primary: game.settings.sound && value === game.settings.volume }))] },
        { name: 'Offline factory production', meta: game.settings.offlineFactory ? 'On' : 'Off',
          description: 'Run the factory for up to 10 minutes away using stored fuel and materials.',
          actions: [button(game.settings.offlineFactory ? 'Turn off' : 'Turn on', 'offline-factory')] },
      ],
      actions: [done()],
    };
  }
  if (kind === 'rescue') {
    return {
      title: 'Return to surface', subtitle: game.location,
      body: 'Emergency recovery returns you to Rustwater and leaves a quarter of each sample stack behind, rounded up.',
      actions: [button('Cancel', 'pause-menu'), button('Return to surface', 'rescue-confirm', { primary: true })],
    };
  }
  if (kind === 'load-recovery') {
    return {
      title: 'Recover a save', subtitle: 'Loading interrupted', body: loadFailure,
      actions: [button('Restore Backup', 'backup'), button('Import Save', 'import'), button('World Menu', 'world-menu')],
    };
  }
  return {
    title: 'Paused', subtitle: game.location,
    body: [idlePaused ? 'Paused after two minutes without input.' : '', releaseWaiting ? UPDATE_NOTICE : ''],
    items: [
      { name: 'World save', description: saveState,
        actions: [button('Save', 'save'), button('Export Save', 'export'), button('Import Save', 'import'), button('Restore Backup', 'backup')] },
      { name: 'Emergency recovery', description: game.rescueWait ? `Available in ${Math.ceil(game.rescueWait / 60)} min of play.`
        : 'Call for extraction when you are stuck underground.',
        actions: [button('Return to surface', 'rescue', { disabled: game.depth < 2 || game.rescueWait > 0 })] },
      { name: 'Research', description: `${game.research.points} RP`, actions: [
        button('Research', 'research'), button('Upgrade Catalogue', 'catalogue'), button('Redeem Code', 'redeem'),
      ] },
    ],
    actions: [button('Factory Monitor', 'monitor'), button('Geology', 'geology'), button('Recovery', 'recovery'),
      button('World Menu', 'world-menu'), button('Settings', 'settings'), done()],
  };
}

function openPanel(kind) {
  panel = loadFailure && kind !== 'load-recovery' ? 'load-recovery' : kind;
  clearInput();
  game.player.mining = false;
  accumulator = 0;
  dirtyFrame = true;
  ui.dialog(panelSpec(panel));
  renderHUD();
}

function closePanel() {
  if (loadFailure) {
    openPanel('load-recovery');
    return;
  }
  panel = null;
  shopFeedback = '';
  researchFeedback = '';
  redeemInput = '';
  interactingMachine = null;
  interactingRig = null;
  pendingRemoval = null;
  idlePaused = false;
  lastActivity = performance.now();
  clearInput();
  accumulator = 0;
  ui.close();
  renderHUD();
  dirtyFrame = true;
}

function interactAtShop() {
  if (!game.nearbyShop || panel) return false;
  shopFeedback = '';
  game.audio.unlock();
  openPanel(game.nearbyShop.research ? 'research' : 'shop');
  return true;
}

function useMachine(machine) {
  interactingMachine = machine;
  shopFeedback = '';
  game.audio.unlock();
  openPanel('machine');
  return true;
}

function interact() {
  if (panel) return false;
  if (game.ridingLift) {
    const power = game.infrastructure;
    const result = game.transit.paused ? power.resumeLift(game) : power.stopLift(game);
    game.announce(result.ok ? (game.transit?.paused ? 'Lift stopped.' : 'Lift resumed.') : result.reason);
    renderHUD();
    void saveField(true);
    return true;
  }
  const machine = game.nearbyMachine;
  if (game.rig) {
    if (machine && (LIFTS[machine.id] || CHARGERS[machine.id])) return useMachine(machine);
    if (game.dismount()) {
      clearInput();
      renderHUD();
      void saveField(true);
    }
    return true;
  }
  if (interactAtShop()) return true;
  if (game.nearbyRig) {
    interactingRig = game.nearbyRig;
    shopFeedback = '';
    openPanel('rig');
    return true;
  }
  const door = game.nearbyDoor;
  if (door && game.toggleDoor(door)) {
    void saveField(true);
    dirtyFrame = true;
    return true;
  }
  if (!machine) return false;
  return useMachine(machine);
}

function machineAction(command, value) {
  const machine = interactingMachine;
  if (panel !== 'machine' || !machine || game.factory.at(machine.x, machine.y) !== machine) return;
  if (command === 'silo-dispatch' && game.research.unlocked.includes('silo_dispatch')) {
    const result = game.factory.setSiloDispatch(machine.x, machine.y, !machine.dispatch);
    if (result.ok) void saveField(true);
    else shopFeedback = result.reason;
    ui.dialog(panelSpec(panel));
    return;
  }
  if (command === 'fit-machine-bit') {
    const result = game.factory.replaceBit(machine.x, machine.y, value, game.inventory);
    shopFeedback = result.ok ? 'Drill bit fitted.' : result.reason;
    if (result.ok) void saveField(true);
    ui.dialog(panelSpec(panel));
    renderHUD();
    return;
  }
  if (['lift-call', 'lift-extend', 'lift-stop', 'lift-resume'].includes(command)) {
    const power = game.infrastructure;
    const result = command === 'lift-call' ? power.callLift(game, machine)
      : command === 'lift-extend' ? power.extendLift(game, machine, Number(value))
        : command === 'lift-stop' ? power.stopLift(game) : power.resumeLift(game);
    shopFeedback = result.ok ? (command === 'lift-extend' ? 'Rails extended.' : 'Elevator control set.') : result.reason;
    if (result.ok) {
      if (command !== 'lift-extend') closePanel();
      void saveField(true);
    }
    if (panel === 'machine') ui.dialog(panelSpec(panel));
    renderHUD();
    return;
  }
  if (['charge-battery', 'unplug-battery', 'lift-travel'].includes(command)) {
    const power = game.infrastructure;
    const result = command === 'charge-battery' ? power.chargeRequest(game, machine, Number(value))
      : command === 'lift-travel' ? power.startLift(game, machine, Number(value))
        : { ok: power.unplug(machine), reason: 'No battery in this charger.' };
    shopFeedback = result.ok ? command === 'charge-battery' ? 'Battery queued.' : 'Battery removed.' : result.reason;
    if (result.ok) {
      if (command === 'lift-travel') closePanel();
      void saveField(true);
    }
    if (panel === 'machine') ui.dialog(machineSpec(machine));
    renderHUD();
    return;
  }
  const result = command === 'collect'
    ? game.factory.collect(machine.x, machine.y, game.inventory)
    : game.factory.insert(machine.x, machine.y, value, command === 'load-one' ? 1 : game.inventory[value], game.inventory);
  shopFeedback = result.ok ? `${result.count} ${command === 'collect' ? 'collected' : 'loaded'}.` : result.reason;
  if (result.ok) {
    game.audio.confirm();
    void saveField(true);
  }
  ui.dialog(machineSpec(machine));
  renderHUD();
}

function equip(id) {
  if (!game.equipPick(id)) return;
  game.buildMode = false;
  if (panel === 'inventory' || panel === 'shop') ui.dialog(panelSpec(panel));
  renderHUD();
  void saveField(true);
}

function pickSlot(index) {
  const slot = equippedSlots()[index];
  if (!slot) return;
  if (game.buildMode) game.selectKit(slot.id);
  else equip(slot.id);
  renderHUD();
}

function buildAction(command) {
  if (panel || game.rig) return;
  if (command === 'build') {
    game.buildMode = !game.buildMode;
    game.removeMode = false;
    game.replaceMode = false;
    game.mining = null;
    clearInput();
  } else if (command === 'rotate' && game.buildMode) {
    game.buildDir *= -1;
  } else if (['remove', 'replace', 'mode-place', 'mode-replace', 'mode-remove'].includes(command) && game.buildMode) {
    game.removeMode = command === 'mode-remove' || (command === 'remove' && !game.removeMode);
    game.replaceMode = !game.cableMode && (command === 'mode-replace' || (command === 'replace' && !game.replaceMode));
  } else if (command === 'place' && game.buildMode) {
    let result;
    if (game.cableMode) {
      if (game.cablePreview) {
        game.infrastructure.aimCable(game);
        result = game.infrastructure.endCable(game);
      } else result = game.infrastructure.beginCable(game);
    } else {
      result = game.placeOrRemove();
      if (result.object && !result.ok) {
        pendingRemoval = { object: result.object, target: { ...game.target } };
        openPanel('remove-equipment');
        return;
      }
    }
    if (result.ok) void saveField(true);
    else game.announce(result.reason);
  }
  renderHUD();
  dirtyFrame = true;
}

function scan() {
  if (panel) return;
  const result = game.scanTerrain();
  game.announce(result.ok ? (result.marks.length ? 'Survey signals marked.' : 'No significant returns in range.') : result.reason);
  renderHUD();
}

function settleTrade(result, message) {
  shopFeedback = result.ok ? message : result.reason;
  ui.dialog(panelSpec('shop'));
  renderHUD();
  if (result.ok) void saveField(true);
}

function explainFailure(error) {
  const message = error?.message || 'The requested save operation failed.';
  ui.dialog({ title: 'Save operation', subtitle: 'World save', body: message,
    actions: [button('Back', loadFailure ? 'load-recovery' : 'pause-menu', { primary: true })] });
}

async function exportSave() {
  try {
    const { filename, text } = await store.export(game.snapshot());
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  } catch (error) {
    explainFailure(error);
  }
}

async function replaceWorld(operation) {
  if (changingWorld) return;
  changingWorld = true;
  try {
    const snapshot = await operation();
    if (!snapshot) throw new Error('No backup is available.');
    const imported = new Game(snapshot);
    imported.factoryAwayAt = null;
    useGame(imported);
    lastSnapshot = JSON.stringify(snapshot);
    saveState = 'Saved on this device';
    loadFailure = '';
    closePanel();
    ui.notice(game.eventNotice || 'World loaded.');
  } catch (error) {
    explainFailure(error);
  } finally {
    changingWorld = false;
  }
  if (!panel) void saveField(true);
}

function drawWorldMenu() {
  ui.titleScreen({
    worlds: titleWorlds.map(world => ({ ...world, lastPlayed: world.updatedAt })),
    selected: titleSelected, error: titleError, loading: worldBusy,
  });
}

async function showWorldMenu() {
  if (worldBusy || changingWorld) return;
  worldBusy = true;
  try {
    if (!titleOpen && !loadFailure) {
      game.markFactoryDeparture();
      if (!await saveField(true)) {
        game.factoryAwayAt = null;
        game.announce('World could not be saved.');
        return;
      }
    }
    titleOpen = true;
    loadFailure = '';
    panel = null;
    titleError = '';
    ui.close();
    useGame(new Game({ settings: { sound: false } }, START_SEED));
    drawWorldMenu();
    titleWorlds = await store.listWorlds();
    if (!titleWorlds.some(world => world.id === titleSelected)) titleSelected = titleWorlds[0]?.id ?? null;
  } catch (error) {
    titleError = error.message || 'The world list could not be opened.';
  } finally {
    worldBusy = false;
    if (titleOpen) drawWorldMenu();
  }
}

async function enterWorld(snapshot) {
  if (!snapshot) throw new Error('This world has no saved progress.');
  const next = new Game(snapshot, START_SEED);
  const away = next.resumeFactory();
  lastSnapshot = JSON.stringify(snapshot);
  saveState = 'Saved on this device';
  loadFailure = '';
  titleOpen = false;
  active = !document.hidden;
  ui.hideTitleScreen();
  useGame(next);
  closePanel();
  const committed = await saveField(true);
  if (committed && away >= 1) ui.notice('Offline factory progress saved.');
}

async function titleAction(command, value, fields = {}, file) {
  if (!titleOpen || worldBusy) return;
  if (command === 'world-select') {
    titleSelected = value;
    return;
  }
  if (command === 'world-import' && !file) {
    importer.click();
    return;
  }
  if (!['world-create', 'world-play', 'world-rename', 'world-import'].includes(command)) return;
  worldBusy = true;
  titleError = '';
  drawWorldMenu();
  try {
    if (command === 'world-create') {
      const seed = fields.seed?.trim() || `TF-${globalThis.crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase()}`;
      const snapshot = new Game({}, seed).snapshot();
      const world = await store.createWorld(fields.name, snapshot);
      titleSelected = world.id;
      await enterWorld(snapshot);
    } else if (command === 'world-rename') {
      const world = await store.renameWorld(value, fields.name);
      titleWorlds = titleWorlds.map(previous => previous.id === world.id ? world : previous);
    } else if (command === 'world-import') {
      const name = file.name.replace(/\.json$/i, '').trim();
      const world = await store.importWorld(name && name !== 'terraforge-save' ? name.slice(0, 60) : 'Imported World', file);
      titleSelected = world.id;
      await enterWorld(await store.selectWorld(world.id));
    } else {
      titleSelected = value;
      await enterWorld(await store.selectWorld(value));
    }
  } catch (error) {
    if (command === 'world-play' && store.selectedWorldId === value) {
      loadFailure = error.message || 'This save could not be opened.';
      saveState = 'Recovery required';
      titleOpen = false;
      ui.hideTitleScreen();
      openPanel('load-recovery');
    } else titleError = error.message || 'The requested world change failed.';
  } finally {
    worldBusy = false;
    if (titleOpen) drawWorldMenu();
  }
}

async function action({ detail: { action: command, value, fields } }) {
  if (titleOpen) return titleAction(command, value, fields);
  if (!game || changingWorld || worldBusy) return;
  if (command === 'world-menu') return showWorldMenu();
  lastActivity = performance.now();
  if (command === 'close') closePanel();
  if (command === 'pause') panel === 'pause' ? closePanel() : openPanel('pause');
  if (command === 'pause-menu') openPanel('pause');
  if (['inventory', 'settings', 'rescue', 'load-recovery', 'geology', 'recovery'].includes(command)) openPanel(command);
  if (command === 'monitor') openPanel('monitor');
  if (command === 'monitor-filter' && panel === 'monitor' && ['All', 'Operating', 'Waiting'].includes(value)) {
    monitorFilter = value;
    ui.dialog(panelSpec(panel));
  }
  if (command === 'monitor-machine' && panel === 'monitor') {
    const machine = game.nearbyMachine;
    if (machine && `${machine.x},${machine.y}` === value) useMachine(machine);
  }
  if (command === 'offline-factory' && panel === 'settings') {
    game.settings.offlineFactory = !game.settings.offlineFactory;
    game.factoryAwayAt = null;
    ui.dialog(panelSpec(panel));
    void saveField(true);
  }
  if (['research', 'catalogue', 'redeem'].includes(command)) {
    researchFeedback = '';
    openPanel(command);
  }
  if (command === 'construction') openPanel('construction');
  if (command === 'miner-filter' && panel === 'machine' && interactingMachine) {
    const { x, y } = interactingMachine;
    const result = game.factory.setOreFilter(x, y, fields?.ore || null);
    shopFeedback = result.ok ? 'Filter saved.' : result.reason;
    if (result.ok) void saveField(true);
    ui.dialog(panelSpec(panel));
  }
  if (command === 'construction-filter' && panel === 'construction' && Object.hasOwn(constructionCategories, value)) {
    constructionFilter = value;
    ui.dialog(panelSpec(panel));
  }
  if (command === 'confirm-remove' && panel === 'remove-equipment' && pendingRemoval) {
    const { object, target } = pendingRemoval;
    closePanel();
    game.target = target;
    const result = game.placeOrRemove(object);
    if (result.ok) void saveField(true);
    else game.announce(result.reason);
  }
  if (command === 'research-filter' && panel === 'research' && Object.hasOwn(RESEARCH_BRANCHES, value)) {
    researchFilter = value;
    ui.dialog(researchSpec());
  }
  if (command === 'catalogue-filter' && panel === 'catalogue') {
    catalogueFilter = value;
    ui.dialog(catalogueSpec());
  }
  if (command === 'redeem-submit' && panel === 'redeem') {
    redeemInput = fields?.code ?? '';
    const before = game.research.points;
    const result = game.redeemCode(redeemInput);
    researchFeedback = result.ok ? `${game.research.points - before} Research Points added.` : result.reason;
    if (result.ok) {
      redeemInput = '';
      void saveField(true);
    }
    ui.dialog(panelSpec(panel));
    renderHUD();
  }
  if (command === 'unlock-tech' && panel === 'research') {
    const result = game.researchTech(value);
    researchFeedback = result.ok ? `${TECHNOLOGIES[value].name} unlocked.` : result.reason;
    if (result.ok) void saveField(true);
    ui.dialog(panelSpec(panel));
    renderHUD();
  }
  if (command === 'collect-recovery' && panel === 'recovery' && game.collectRecovery()) {
    ui.dialog(panelSpec(panel));
    renderHUD();
    void saveField(true);
  }
  if (command === 'interact') interact();
  if (command === 'scan') scan();
  if (command === 'board' && panel === 'rig' && game.board(interactingRig)) {
    closePanel();
    void saveField(true);
  }
  if (command === 'unload-rig' && (panel === 'rig' || panel === 'inventory') && game.unloadRig(game.rig ?? interactingRig)) {
    shopFeedback = 'Cargo moved to your pack.';
    ui.dialog(panelSpec(panel));
    renderHUD();
    void saveField(true);
  }
  if (command === 'exit-rig' && panel === 'inventory' && game.dismount()) {
    closePanel();
    void saveField(true);
  }
  if (command === 'fit-cell' && (panel === 'rig' || panel === 'inventory')) {
    const cell = game.infrastructure.cell(Number(value));
    if (cell) {
      const rig = BATTERIES[cell.type].kind === 'vehicle' ? game.rig ?? interactingRig : null;
      const result = game.infrastructure.install(game, cell.id, rig);
      shopFeedback = result.ok ? 'Battery fitted.' : result.reason;
      ui.dialog(panelSpec(panel));
      renderHUD();
      if (result.ok) void saveField(true);
    }
  }
  if (command === 'fit-rig-bit' && (panel === 'rig' || panel === 'inventory')) {
    const result = game.fitRigBit(game.rig ?? interactingRig, value);
    shopFeedback = result.ok ? 'Drill bit fitted.' : result.reason;
    ui.dialog(panelSpec(panel));
    renderHUD();
    if (result.ok) void saveField(true);
  }
  if (['collect', 'load-one', 'load-stack', 'charge-battery', 'unplug-battery', 'lift-travel',
    'lift-call', 'lift-extend', 'lift-stop', 'lift-resume', 'fit-machine-bit', 'silo-dispatch'].includes(command)) machineAction(command, value);
  if (command === 'hotbar' && !panel) {
    pickSlot(Number(value));
    ui.canvas.focus({ preventScroll: true });
    game.audio.unlock();
  }
  if (['build', 'rotate', 'remove', 'place', 'mode-place', 'mode-replace', 'mode-remove'].includes(command)) buildAction(command);
  if (command === 'select-kit' && (panel === 'inventory' || panel === 'construction') && game.selectKit(value)) closePanel();
  if (command === 'equip-pick' && (panel === 'inventory' || panel === 'shop')) equip(value);
  if (command === 'buy-pick' && panel === 'shop') {
    const result = game.buyPick(value);
    settleTrade(result, result.ok ? `${result.item.name} equipped.` : '');
  }
  if (command === 'buy-rig' && panel === 'shop') {
    const result = game.buyRig(value);
    settleTrade(result, result.ok ? `${result.model.name} delivered to the yard east of this shop.` : '');
  }
  if (command === 'buy-battery' && panel === 'shop') {
    const result = game.buyBattery(value);
    settleTrade(result, result.ok ? `${result.model.name} in your pack.` : '');
  }
  if (command === 'buy-part' && panel === 'shop') {
    const result = game.buyPart(value);
    settleTrade(result, result.ok ? `${result.item.name} in your pack.` : '');
  }
  if (command === 'buy-survey' && panel === 'shop') {
    const [kind, id] = value.split('/');
    const result = game.buySurveyGear(kind, id);
    settleTrade(result, result.ok ? `${result.gear.name} equipped.` : '');
  }
  if (command === 'equip-survey' && (panel === 'shop' || panel === 'inventory')) {
    const [kind, id] = value.split('/');
    if (game.equipSurveyGear(kind, id)) {
      ui.dialog(panelSpec(panel));
      renderHUD();
      void saveField(true);
    }
  }
  if (['buy-kit', 'buy-kit-pack'].includes(command) && panel === 'shop') {
    const result = game.buyKits(value, command === 'buy-kit' ? 1 : 5);
    settleTrade(result, result.ok ? `${result.amount} × ${result.item.name} in your pack.` : '');
  }
  if (['sell-one', 'sell-stack', 'sell-all'].includes(command) && panel === 'shop') {
    const result = game.sellSamples(command === 'sell-all' ? undefined : value, command === 'sell-one' ? 1 : undefined);
    settleTrade(result, result.ok ? `Received ${result.earned} Credits for ${result.count} sample${result.count === 1 ? '' : 's'}.` : '');
  }
  if (command === 'control-mode') {
    game.settings.controls = value;
    targetPointer.known = false;
    game.setTarget(NaN, NaN);
    game.camera.ready = false;
    game.follow(0, renderer.width, renderer.height, value === 'mobile');
    openPanel('settings');
    void saveField(true);
  }
  if (command === 'sound' || command === 'volume') {
    game.settings.sound = command === 'volume' || !game.settings.sound;
    if (command === 'volume') game.settings.volume = Number(value);
    game.audio.enabled = game.settings.sound;
    game.audio.volume = game.settings.volume;
    game.audio.unlock();
    game.audio.confirm();
    openPanel('settings');
    void saveField(true);
  }
  if (command === 'rescue-confirm') {
    if (game.rescue()) {
      closePanel();
      void saveField(true);
    }
  }
  if (command === 'save') {
    const saved = await saveField(true, true);
    ui.dialog({ title: 'Save', subtitle: game.location, body: saved ? 'World saved on this device.' : 'The world could not be saved.',
      actions: [button('Back', 'pause-menu'), done()] });
  }
  if (command === 'export') void exportSave();
  if (command === 'import') importer.click();
  if (command === 'backup') {
    ui.dialog({ title: 'Restore Backup', subtitle: 'World save', body: 'Choose a saved recovery point.',
      items: [
        { name: 'Previous save', description: 'The world before the last save.', actions: [button('Restore', 'restore', { value: 'rolling' })] },
        { name: 'Before replacement', description: 'The world before the last import or new world.', actions: [button('Restore', 'restore', { value: 'displaced' })] },
        { name: 'Before migration', description: 'The original save before its schema changed.', actions: [button('Restore', 'restore', { value: 'migration' })] },
      ], actions: [button('Cancel', loadFailure ? 'load-recovery' : 'pause-menu')] });
  }
  if (command === 'restore') void replaceWorld(() => store.restoreBackup(value, {
    current: loadFailure ? undefined : game.snapshot(),
  }));
}

document.addEventListener('terra-action', action);
importer.addEventListener('change', () => {
  const [file] = importer.files;
  importer.value = '';
  if (!file) return;
  if (titleOpen) {
    void titleAction('world-import', undefined, {}, file);
    return;
  }
  void replaceWorld(() => store.import(file, { current: loadFailure ? undefined : game.snapshot() }));
});

function held(...codes) { return codes.some(code => keys.has(code)); }

function keyDown(event) {
  if (!game || titleOpen || worldBusy || event.ctrlKey || event.metaKey || event.altKey) return;
  lastActivity = performance.now();
  const code = event.code;
  if (code === 'Escape') {
    event.preventDefault();
    if (event.repeat) return;
    if (panel) closePanel();
    else openPanel('pause');
    return;
  }
  if (panel) return;
  if (code === 'Tab' && !event.shiftKey) {
    event.preventDefault();
    if (!event.repeat) openPanel('inventory');
    return;
  }
  if (code === 'KeyE') {
    if (!event.repeat && interact()) event.preventDefault();
    return;
  }
  if (code === 'KeyQ') {
    if (!event.repeat) scan();
    return;
  }
  if (['KeyB', 'KeyR', 'KeyX', 'KeyV'].includes(code)) {
    if (!event.repeat) buildAction({ KeyB: 'build', KeyR: 'rotate', KeyX: 'remove', KeyV: 'replace' }[code]);
    event.preventDefault();
    return;
  }
  if (/^Digit[1-8]$/.test(code)) {
    if (!event.repeat) pickSlot(Number(code.at(-1)) - 1);
    return;
  }
  if (!MOVEMENT_KEYS.has(code)) return;
  event.preventDefault();
  game.audio.unlock();
  keys.add(code);
  if (code === 'Space' && !event.repeat) jumpQueued = true;
}

function pointAt(event) {
  lastActivity = performance.now();
  const rect = ui.canvas.getBoundingClientRect();
  targetPointer.x = (event.clientX - rect.left) * renderer.width / rect.width;
  targetPointer.y = (event.clientY - rect.top) * renderer.height / rect.height;
  targetPointer.known = true;
  targetPointer.anchored = false;
}

function syncTarget() {
  if (!targetPointer.known || targetPointer.anchored || !game.camera.ready) return;
  game.setTarget(game.camera.x + targetPointer.x, game.camera.y + targetPointer.y);
}

function paintTo(brush) {
  const end = game.target;
  if (!end || (brush.x === end.tx && brush.y === end.ty)) return;
  const dx = Math.abs(end.tx - brush.x);
  const dy = -Math.abs(end.ty - brush.y);
  // Only process a short sweep when the pointer leaves the viewport or a frame is skipped.
  if (dx - dy > 40) {
    brush.x = end.tx;
    brush.y = end.ty;
    return;
  }
  const sx = Math.sign(end.tx - brush.x);
  const sy = Math.sign(end.ty - brush.y);
  let error = dx + dy;
  while (true) {
    game.setTarget((brush.x + .5) * TILE, (brush.y + .5) * TILE);
    if (game.placeOrRemove().ok) brush.changed = true;
    if (brush.x === end.tx && brush.y === end.ty) break;
    const twice = 2 * error;
    if (twice >= dy) { error += dy; brush.x += sx; }
    if (twice <= dx) { error += dx; brush.y += sy; }
  }
  game.target = end;
  dirtyFrame = true;
}

function pointerDown(event) {
  if (!game || titleOpen || worldBusy || panel) return;
  if (game.cableMode && (event.button === 0 || event.button === 2)) {
    if (targetPointer.cable !== null) return;
    event.preventDefault();
    pointAt(event);
    syncTarget();
    const result = game.infrastructure.beginCable(game);
    if (!result.ok) {
      game.announce(result.reason);
      return;
    }
    targetPointer.cable = event.pointerId;
    try { ui.canvas.setPointerCapture(event.pointerId); } catch { /* The pointer may already have ended. */ }
    return;
  }
  const touch = event.pointerType === 'touch';
  if (game.buildMode && (event.button === 2 || (touch && event.button === 0))) {
    if (targetPointer.brush) return;
    event.preventDefault();
    pointAt(event);
    syncTarget();
    if (!game.target) return;
    const brush = { id: event.pointerId, x: game.target.tx, y: game.target.ty, changed: false };
    if (!touch) {
      const result = game.placeOrRemove();
      if (result.object && !result.ok) {
        buildAction('place');
        return;
      }
      if (!result.ok) game.announce(result.reason);
      brush.changed = result.ok;
    }
    targetPointer.brush = brush;
    game.audio.unlock();
    try { ui.canvas.setPointerCapture(event.pointerId); } catch { /* The pointer may already have ended. */ }
    dirtyFrame = true;
    return;
  }
  if (event.button > 0) return;
  event.preventDefault();
  if (touch && targetPointer.touch !== null) return;
  pointAt(event);
  const shop = game.nearbyShop;
  if (!touch && shop && Math.abs(game.camera.x + targetPointer.x - shop.doorX) <= 23) {
    const y = game.camera.y + targetPointer.y;
    const floor = shop.y + shop.h;
    if (y >= floor - 50 && y <= floor && interactAtShop()) return;
  }
  if (touch) targetPointer.touch = event.pointerId;
  else targetPointer.mouse = event.pointerId;
  game.audio.unlock();
  try { ui.canvas.setPointerCapture(event.pointerId); } catch { /* The pointer may already have ended. */ }
}

function pointerMove(event) {
  if (!game || titleOpen || panel) return;
  if (targetPointer.cable === event.pointerId) {
    pointAt(event);
    syncTarget();
    game.infrastructure.aimCable(game);
    return;
  }
  if (targetPointer.brush?.id === event.pointerId) {
    pointAt(event);
    syncTarget();
    paintTo(targetPointer.brush);
    return;
  }
  if (event.pointerType === 'touch' && targetPointer.touch !== event.pointerId) return;
  pointAt(event);
}

function endPointer(event) {
  if (targetPointer.cable === event.pointerId) {
    targetPointer.cable = null;
    if (event.type === 'pointerup' && game?.cableMode) {
      pointAt(event);
      syncTarget();
      game.infrastructure.aimCable(game);
      const result = game.infrastructure.endCable(game);
      if (result.ok) {
        game.audio.confirm();
        void saveField(true);
      } else game.announce(result.reason);
      renderHUD();
      dirtyFrame = true;
    } else if (game) game.infrastructure.drag = null;
    return;
  }
  if (targetPointer.brush?.id === event.pointerId) {
    const brush = targetPointer.brush;
    targetPointer.brush = null;
    if (event.type === 'pointerup') {
      pointAt(event);
      syncTarget();
      paintTo(brush);
    }
    if (event.pointerType === 'touch') targetPointer.anchored = true;
    if (brush.changed) void saveField(true);
    renderHUD();
    return;
  }
  if (targetPointer.touch === event.pointerId) {
    syncTarget();
    targetPointer.touch = null;
    targetPointer.anchored = true;
  }
  if (targetPointer.mouse === event.pointerId) targetPointer.mouse = null;
}

function inputForStep() {
  const touch = ui.held;
  const keyJump = held('Space') || touch.jump;
  jumpQueued ||= keyJump && !jumpHeld;
  jumpHeld = keyJump;
  const input = {
    x: (Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft'))) || ui.axis.x,
    y: (Number(held('KeyS', 'ArrowDown')) - Number(held('KeyW', 'ArrowUp'))) || ui.axis.y,
    run: held('ShiftLeft', 'ShiftRight'),
    mine: !game.buildMode && (targetPointer.mouse !== null || touch.mine),
    jumpPressed: jumpQueued,
  };
  if (input.mine || keyJump || input.x || input.y) game.audio.unlock();
  return input;
}

document.addEventListener('keydown', keyDown);
document.addEventListener('keyup', event => keys.delete(event.code));
document.addEventListener('pointerdown', event => {
  lastActivity = performance.now();
  const control = event.target.closest('[data-hold]');
  if (!control || panel) return;
  game?.audio.unlock();
  if (control.dataset.hold === 'jump') jumpQueued = true;
}, { capture: true });
ui.canvas.addEventListener('pointerdown', pointerDown);
ui.canvas.addEventListener('pointermove', pointerMove);
ui.canvas.addEventListener('pointerleave', event => {
  if (event.pointerType === 'touch' || targetPointer.mouse !== null || targetPointer.cable !== null || targetPointer.brush) return;
  targetPointer.known = false;
  if (game) game.setTarget(NaN, NaN);
});
ui.canvas.addEventListener('lostpointercapture', endPointer);
ui.canvas.addEventListener('contextmenu', event => event.preventDefault());
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);

function resize() {
  renderer.resize();
  if (game) {
    game.camera.ready = false;
    game.follow(0, renderer.width, renderer.height, ui.controlMode === 'mobile');
  }
  dirtyFrame = true;
}

window.addEventListener('resize', resize);
if ('ResizeObserver' in window) new ResizeObserver(resize).observe(ui.canvas);

function loseFocus(event) {
  active = false;
  if (!titleOpen && game && (document.hidden || event?.type === 'pagehide')) game.markFactoryDeparture();
  clearInput();
  accumulator = 0;
  if (game) game.player.mining = false;
  void saveField(true);
}

window.addEventListener('blur', loseFocus);
function regainFocus() {
  active = !document.hidden;
  lastActivity = performance.now();
  if (active && game?.factoryAwayAt != null) {
    game.factoryAwayAt = null;
    void saveField(true);
  }
}
window.addEventListener('focus', regainFocus);
window.addEventListener('pagehide', loseFocus);
window.addEventListener('pageshow', regainFocus);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus();
  else if (document.hasFocus()) regainFocus();
});

function frame(now) {
  const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0;
  lastFrame = now;
  if (titleOpen) {
    if (game && !document.hidden && (dirtyFrame || !reduceMotion.matches && now - lastTitleDraw >= 50)) {
      game.camera.x = 100 - renderer.width * .35 + (reduceMotion.matches ? 0 : 53 * Math.sin(now / 17000));
      game.camera.y = -renderer.height * .57;
      game.time = now / 1000;
      renderer.draw(game);
      dirtyFrame = false;
      lastTitleDraw = now;
    }
    requestAnimationFrame(frame);
    return;
  }
  if (!loadFailure && now - lastCalendarCheck >= 2000) {
    lastCalendarCheck = now;
    if (game.checkCalendar()) {
      if (panel === 'machine' && game.factory.at(interactingMachine.x, interactingMachine.y) !== interactingMachine) closePanel();
      else if (panel === 'geology' || panel === 'recovery') ui.dialog(panelSpec(panel));
      dirtyFrame = true;
      void saveField(true);
    }
  }
  if (!panel && active && game.factory.objects.length && now - lastActivity >= INACTIVITY_LIMIT) {
    idlePaused = true;
    openPanel('pause');
    void saveField(true);
  }
  if (!panel && active && !document.hidden) {
    const input = inputForStep();
    syncTarget();
    accumulator += delta;
    while (accumulator >= STEP) {
      game.update(STEP, input);
      input.jumpPressed = false;
      jumpQueued = false;
      accumulator -= STEP;
    }
    game.follow(delta, renderer.width, renderer.height, ui.controlMode === 'mobile');
    if (!input.mine || game.buildMode) syncTarget();
    dirtyFrame = true;
  }
  if (dirtyFrame) {
    renderer.draw(game);
    dirtyFrame = false;
  }
  if (now - lastHUD >= 120) {
    lastHUD = now;
    renderHUD();
  }
  if (now - lastSave >= AUTOSAVE_INTERVAL) {
    lastSave = now;
    if (!panel && active) void saveField(true);
  }
  requestAnimationFrame(frame);
}

void showWorldMenu();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url));
      const announceUpdate = () => {
        if (!navigator.serviceWorker.controller || releaseWaiting) return;
        releaseWaiting = true;
        if (panel === 'pause') ui.dialog(panelSpec(panel));
        else if (!titleOpen) ui.notice(UPDATE_NOTICE);
      };
      if (registration.waiting) announceUpdate();
      const watch = worker => worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') announceUpdate();
      });
      watch(registration.installing);
      registration.addEventListener('updatefound', () => watch(registration.installing));
    } catch {
      // A regular online session can still run when offline caching is unavailable.
    }
  });
}
