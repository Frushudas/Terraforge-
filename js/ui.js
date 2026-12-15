const SVG_NS = 'http://www.w3.org/2000/svg';
const controlsMatch = '(pointer: coarse)';
const heldKeys = ['jump', 'mine'];
const STICK_DEAD_ZONE = 0.12;
const constructionIcons = { brick: 'block', platform: 'catwalk', light: 'lamp', machine: 'machinery', miner: 'machinery', scanner: 'radar', vehicle: 'rig', cargo_lift: 'lift', cargoLift: 'lift' };
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const worldDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function icon(name, fallback) {
  name = constructionIcons[name] ?? name;
  const iconName = document.getElementById(`icon-${name}`) ? name : fallback;
  const svg = document.createElementNS(SVG_NS, 'svg');
  const use = document.createElementNS(SVG_NS, 'use');
  svg.setAttribute('class', 'glyph');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#icon-${iconName}`);
  svg.append(use);
  return svg;
}

function text(node, value) {
  const next = String(value ?? '');
  if (node.textContent !== next) node.textContent = next;
}

function setColor(node, color) {
  if (color) node.style.color = color;
}

function publish(action, value, fields) {
  const detail = fields ? { action, value, fields } : { action, value };
  document.dispatchEvent(new CustomEvent('terra-action', { detail }));
}

export class UI {
  constructor() {
    this.shell = document.getElementById('game-shell');
    this.canvas = document.getElementById('game-canvas');
    this.layer = document.getElementById('dialog-layer');
    this.container = this.layer.querySelector('.game-dialog');
    this.elements = Object.fromEntries([
      'hud-credits', 'hud-research', 'hud-samples', 'hud-depth', 'hud-location', 'hud-area', 'hud-status', 'hud-tool',
      'hud-seed', 'pause-icon', 'context-hint', 'hint-key', 'hint-text', 'notice', 'hotbar',
      'touch-trade', 'touch-trade-label', 'touch-mine', 'touch-place', 'touch-place-label', 'touch-place-icon',
      'build-hud', 'build-selection', 'build-instruction', 'build-toggle', 'build-rotate', 'build-catalogue',
      'build-place', 'build-replace', 'build-remove',
      'field-tools', 'scan-action', 'scan-key', 'scan-timer', 'drill-energy', 'drill-energy-value', 'drill-wear', 'drill-wear-value',
      'objective-title', 'objective-description', 'objective-progress', 'progress-track', 'progress-fill',
      'progress-count', 'resource-list', 'dialog-subtitle', 'dialog-title', 'dialog-categories', 'dialog-content', 'dialog-actions',
      'mobile-objective', 'mobile-objective-title', 'mobile-objective-count', 'mobile-objective-description',
    ].map((id) => [id, document.getElementById(id)]));
    this.title = document.getElementById('title-screen');
    this.worldMenu = Object.fromEntries([
      'heading', 'message', 'selection', 'empty', 'worlds', 'new', 'import', 'rename', 'play',
      'editor', 'world-name', 'world-seed', 'seed-field', 'submit', 'cancel',
    ].map(key => [key, document.getElementById(`title-${key}`)]));
    this.titleWorlds = [];
    this.titleMode = 'list';
    this.titleLoading = true;
    this.researchReadout = this.shell.querySelector('.research-readout');
    this.held = Object.fromEntries(heldKeys.map((key) => [key, false]));
    this.pointers = new Map();
    this.axis = { x: 0, y: 0 };
    this.stick = this.shell.querySelector('#touch-joystick');
    this.stickPointer = null;
    this.controlMode = '';
    this.pauseButton = this.shell.querySelector('[data-action="pause"]');
    this.media = window.matchMedia(controlsMatch);

    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (button && !button.disabled) publish(button.dataset.action, button.dataset.value);
    });
    document.addEventListener('contextmenu', (event) => {
      if (this.shell.contains(event.target) && this.controlMode === 'mobile') event.preventDefault();
    });
    this.shell.querySelectorAll('[data-hold]').forEach((button) => {
      button.addEventListener('pointerdown', (event) => this.startHold(event, button));
      button.addEventListener('lostpointercapture', (event) => this.endHold(event.pointerId));
    });
    this.stick.addEventListener('pointerdown', (event) => this.startStick(event));
    this.stick.addEventListener('lostpointercapture', (event) => this.endStick(event.pointerId));
    document.addEventListener('pointermove', (event) => this.dragStick(event));
    const release = (event) => {
      this.endHold(event.pointerId);
      this.endStick(event.pointerId);
    };
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', release);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetHeld();
    });
    window.addEventListener('blur', () => this.resetHeld());
    this.layer.addEventListener('keydown', (event) => this.keepFocus(event));
    this.worldMenu.new.addEventListener('click', () => this.editTitle('create'));
    this.worldMenu.rename.addEventListener('click', () => this.editTitle('rename'));
    this.worldMenu.cancel.addEventListener('click', () => this.cancelTitleEditor());
    this.worldMenu.play.addEventListener('click', () => publish('world-play', this.titleSelected));
    this.worldMenu.editor.addEventListener('submit', event => this.submitTitleEditor(event));
    this.title.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.titleMode !== 'list' && !this.titleLoading) {
        event.preventDefault();
        event.stopPropagation();
        this.cancelTitleEditor();
      }
    });
  }

  get isOpen() {
    return !this.layer.hidden;
  }

  get isTitleOpen() {
    return !this.title.hidden;
  }

  titleScreen({ worlds = [], selected, error, loading = false } = {}) {
    const opening = !this.isTitleOpen || !this.titleInitialized;
    this.titleInitialized = true;
    this.titleWorlds = worlds;
    this.titleSelected = [selected, this.titleSelected, worlds[0]?.id]
      .find(id => worlds.some(world => world.id === id));
    this.titleLoading = loading;
    this.titleError = error;
    if (this.titleSubmitting && !loading) {
      this.titleSubmitting = false;
      if (!error) this.titleMode = 'list';
    }
    this.title.hidden = false;
    this.shell.dataset.title = 'true';
    this.shell.inert = true;
    this.shell.setAttribute('aria-hidden', 'true');
    this.renderTitle();
    if (opening) {
      this.resetHeld();
      this.worldMenu.heading.focus({ preventScroll: true });
    }
  }

  hideTitleScreen() {
    this.title.hidden = true;
    delete this.shell.dataset.title;
    this.titleMode = 'list';
    this.titleSubmitting = false;
    this.shell.inert = this.isOpen;
    if (!this.isOpen) this.shell.removeAttribute('aria-hidden');
  }

  editTitle(mode) {
    this.titleMode = mode;
    this.titleError = '';
    const selected = this.titleWorlds.find(world => world.id === this.titleSelected);
    this.worldMenu['world-name'].value = mode === 'rename' ? selected?.name ?? '' : '';
    this.worldMenu['world-seed'].value = '';
    this.renderTitle();
    this.worldMenu['world-name'].focus();
    if (mode === 'rename') this.worldMenu['world-name'].select();
  }

  cancelTitleEditor() {
    const trigger = this.titleMode === 'rename' ? this.worldMenu.rename : this.worldMenu.new;
    this.titleMode = 'list';
    this.titleError = '';
    this.renderTitle();
    trigger.focus({ preventScroll: true });
  }

  submitTitleEditor(event) {
    event.preventDefault();
    if (this.titleLoading || this.titleMode === 'list') return;
    const menu = this.worldMenu;
    menu['world-name'].value = menu['world-name'].value.trim();
    if (!menu.editor.reportValidity()) return;
    const { name, seed } = Object.fromEntries(new FormData(menu.editor));
    const creating = this.titleMode === 'create';
    this.titleSubmitting = true;
    this.titleLoading = true;
    this.titleError = '';
    this.renderTitle();
    if (creating) publish('world-create', undefined, { name, seed: seed.trim() });
    else publish('world-rename', this.titleSelected, { name });
  }

  renderTitle() {
    const menu = this.worldMenu;
    const listing = this.titleMode === 'list';
    const creating = this.titleMode === 'create';
    const busy = this.titleLoading;
    const hasWorlds = this.titleWorlds.length > 0;
    text(menu.heading, listing ? 'Worlds' : creating ? 'New world' : 'Rename world');
    text(menu.submit, creating ? 'Create world' : 'Rename world');
    const message = this.titleError || (busy ? (listing ? 'Loading worlds…' : 'Saving world…') : '');
    menu.message.hidden = !message;
    menu.message.setAttribute('role', this.titleError ? 'alert' : 'status');
    text(menu.message, message);
    menu.selection.hidden = !listing;
    menu.editor.hidden = listing;
    menu.new.hidden = !listing;
    menu['seed-field'].hidden = !creating;
    menu.empty.hidden = hasWorlds || busy;
    menu.rename.hidden = !hasWorlds;
    menu.play.hidden = !hasWorlds;
    for (const control of [menu.new, menu.import, menu.rename, menu.play, menu.submit, menu.cancel, menu['world-name']]) {
      control.disabled = busy;
    }
    menu['world-seed'].disabled = busy || !creating;
    if (listing) this.renderWorldList();
  }

  renderWorldList() {
    const list = this.worldMenu.worlds;
    const fingerprint = JSON.stringify([this.titleWorlds, this.titleSelected, this.titleLoading]);
    if (this.titleFingerprint === fingerprint) return;
    this.titleFingerprint = fingerprint;
    const focused = list.contains(document.activeElement) ? document.activeElement.dataset.worldId : undefined;
    const rows = this.titleWorlds.map(world => {
      const row = element('li');
      const button = element('button', 'world-option');
      button.type = 'button';
      button.disabled = this.titleLoading;
      button.dataset.worldId = world.id;
      button.setAttribute('aria-pressed', String(world.id === this.titleSelected));
      const info = element('span', 'world-option-info');
      info.append(element('strong', null, world.name));
      const played = world.lastPlayed && new Date(world.lastPlayed);
      if (played && Number.isFinite(played.getTime())) {
        const stamp = element('time', null, `Last played ${worldDate.format(played)}`);
        stamp.dateTime = played.toISOString();
        info.append(stamp);
      }
      if (world.seed !== undefined && world.seed !== '') info.append(element('span', 'world-seed', `Seed ${world.seed}`));
      button.append(icon('world', 'location'), info);
      button.addEventListener('click', () => {
        this.titleSelected = world.id;
        this.renderWorldList();
        publish('world-select', world.id);
      });
      row.append(button);
      return row;
    });
    list.replaceChildren(...rows);
    if (focused && !this.titleLoading) {
      rows.find(row => row.firstElementChild.dataset.worldId === focused)?.firstElementChild.focus({ preventScroll: true });
    }
  }

  startHold(event, button) {
    if (button.disabled || this.isOpen || this.isTitleOpen || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    const key = button.dataset.hold;
    this.pointers.set(event.pointerId, button);
    this.held[key] = true;
    button.classList.add('is-held');
    button.setPointerCapture?.(event.pointerId);
  }

  endHold(pointerId) {
    const button = this.pointers.get(pointerId);
    if (!button) return;
    this.pointers.delete(pointerId);
    if (![...this.pointers.values()].includes(button)) {
      this.held[button.dataset.hold] = false;
      button.classList.remove('is-held');
    }
  }

  startStick(event) {
    if (this.isOpen || this.isTitleOpen || this.stickPointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    this.stickPointer = event.pointerId;
    const bounds = this.stick.getBoundingClientRect();
    this.stickOrigin = {
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
      radius: Math.max(1, Math.min(bounds.width, bounds.height) * 0.29),
    };
    this.stick.classList.add('is-held');
    try { this.stick.setPointerCapture?.(event.pointerId); } catch { /* The pointer may already have ended. */ }
    this.dragStick(event);
  }

  dragStick(event) {
    if (this.stickPointer !== event.pointerId) return;
    const { x, y, radius } = this.stickOrigin;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const distance = Math.hypot(dx, dy);
    const directionX = distance > 0 ? dx / distance : 0;
    const directionY = distance > 0 ? dy / distance : 0;
    const length = Math.min(1, distance / radius);
    const power = Math.max(0, (length - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE));
    this.axis.x = power ? directionX * power : 0;
    this.axis.y = power ? directionY * power : 0;
    this.stick.style.setProperty('--joystick-x', `${directionX * length * radius}px`);
    this.stick.style.setProperty('--joystick-y', `${directionY * length * radius}px`);
  }

  endStick(pointerId) {
    if (this.stickPointer === null || this.stickPointer !== pointerId) return;
    this.stickPointer = null;
    if (this.stick.hasPointerCapture?.(pointerId)) this.stick.releasePointerCapture(pointerId);
    this.axis.x = 0;
    this.axis.y = 0;
    this.stick.style.removeProperty('--joystick-x');
    this.stick.style.removeProperty('--joystick-y');
    this.stick.classList.remove('is-held');
  }

  resetHeld(key) {
    if (!key) this.endStick(this.stickPointer);
    for (const [pointerId, button] of this.pointers) {
      if (key && key !== button.dataset.hold) continue;
      if (button.hasPointerCapture?.(pointerId)) button.releasePointerCapture(pointerId);
      this.endHold(pointerId);
    }
  }

  render(state = {}) {
    const els = this.elements;
    const controlMode = state.controls === 'pc' || state.controls === 'mobile'
      ? state.controls
      : this.media.matches ? 'mobile' : 'pc';
    if (this.controlMode !== controlMode) {
      this.resetHeld();
      this.controlMode = controlMode;
      this.shell.dataset.controls = controlMode;
    }

    if (state.credits !== undefined) text(els['hud-credits'], numberFormat.format(state.credits));
    const showResearch = Number.isFinite(state.researchPoints);
    this.researchReadout.hidden = !showResearch;
    if (showResearch) text(els['hud-research'], numberFormat.format(state.researchPoints));
    if (state.depth !== undefined) text(els['hud-depth'], typeof state.depth === 'number' ? `${numberFormat.format(state.depth)} m` : state.depth);
    if (state.samples !== undefined) text(els['hud-samples'], numberFormat.format(state.samples));
    if (state.seed !== undefined) text(els['hud-seed'], state.seed);
    if (state.location !== undefined) text(els['hud-location'], state.location);
    if (state.tool !== undefined) text(els['hud-tool'], state.tool);
    if (state.status !== undefined) text(els['hud-status'], state.status);
    if (state.area !== undefined || state.depth !== undefined) text(els['hud-area'], state.area ?? (Number(state.depth) > 0 ? 'Underground' : 'Surface'));

    const paused = Boolean(state.paused);
    if (this.paused !== paused) {
      this.paused = paused;
      const pauseLabel = paused ? 'Resume' : 'Pause';
      this.pauseButton.setAttribute('aria-label', pauseLabel);
      this.pauseButton.title = `${pauseLabel} (Esc)`;
      els['pause-icon'].setAttribute('href', paused ? '#icon-play' : '#icon-pause');
    }
    this.renderInstruments(state, paused);
    this.renderBuild(state, paused);
    this.renderHint(state.hint, paused ? null : state.nearbyShop);
    if (state.objective) this.renderObjective(state.objective);
    if (state.resources) this.renderResources(state.resources);
    if (state.hotbar) this.renderHotbar(state.hotbar, state.selected);
  }

  renderInstruments({ scanner, scanCooldown, drillEnergy, drillWear }, paused) {
    const els = this.elements;
    const ready = Boolean(scanner) && !paused;
    const hasBattery = Number.isFinite(drillEnergy) && !paused;
    const hasBit = Number.isFinite(drillWear) && !paused;
    const seconds = Number.isFinite(scanCooldown) ? Math.max(0, Math.ceil(scanCooldown)) : 0;
    const button = els['scan-action'];
    els['field-tools'].hidden = !ready && !hasBattery && !hasBit;
    button.hidden = !ready;
    button.disabled = !ready || seconds > 0;
    els['drill-energy'].hidden = !hasBattery;
    if (hasBattery) {
      const charge = Math.max(0, Math.min(100, Math.round(drillEnergy)));
      els['drill-energy'].classList.toggle('low', charge <= 15);
      if (els['drill-energy'].getAttribute('aria-valuenow') !== String(charge)) els['drill-energy'].setAttribute('aria-valuenow', charge);
      text(els['drill-energy-value'], `${charge}%`);
    }
    const meter = els['drill-wear'];
    meter.hidden = !hasBit;
    if (hasBit) {
      const remaining = Math.max(0, Math.min(100, Math.round(drillWear)));
      meter.classList.toggle('low', remaining <= 15);
      meter.setAttribute('aria-valuenow', remaining);
      text(els['drill-wear-value'], `${remaining}%`);
    }
    if (!ready) return;
    const name = typeof scanner === 'string' ? scanner : scanner.name;
    const label = name ? `Scan with ${name}` : 'Scan';
    const description = seconds > 0 ? `${label} available in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}` : label;
    if (button.getAttribute('aria-label') !== description) button.setAttribute('aria-label', description);
    if (button.title !== description) button.title = description;
    els['scan-key'].hidden = this.controlMode === 'mobile' || seconds > 0;
    els['scan-timer'].hidden = seconds === 0;
    text(els['scan-timer'], `${seconds}s`);
  }

  renderBuild({ buildMode, removeMode, replaceMode, buildLabel, cableMode }, paused) {
    const els = this.elements;
    const building = Boolean(buildMode);
    const operation = removeMode ? 'remove' : replaceMode ? 'replace' : 'place';
    const removing = operation === 'remove';
    const wiring = building && !removing && Boolean(cableMode);
    const showPlace = building && this.controlMode === 'mobile';
    const available = building && !paused;
    if (this.building !== building) {
      this.building = building;
      if (building) this.resetHeld('mine');
      els['build-toggle'].setAttribute('aria-pressed', building);
      els['touch-mine'].hidden = building;
      els['touch-mine'].disabled = building;
      this.shell.dataset.building = building;
    }
    els['build-hud'].hidden = !available;
    els['build-rotate'].disabled = !available || removing;
    els['build-catalogue'].disabled = !available;
    for (const mode of ['place', 'replace', 'remove']) {
      const button = els[`build-${mode}`];
      const pressed = String(building && mode === operation);
      button.disabled = !available;
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
    els['touch-place'].hidden = !showPlace;
    els['touch-place'].disabled = !showPlace || paused;
    if (!building) return;
    const label = operation[0].toUpperCase() + operation.slice(1);
    text(els['build-selection'], removing ? 'Removal mode' : buildLabel ?? 'Construction');
    text(els['build-instruction'], wiring ? 'Drag between power connectors' : showPlace ? `Tap terrain, then ${label}` : `Right-click to ${operation}`);
    text(els['touch-place-label'], label);
    const placeIcon = `#icon-${operation}`;
    if (els['touch-place-icon'].getAttribute('href') !== placeIcon) els['touch-place-icon'].setAttribute('href', placeIcon);
  }

  renderHint(hint, nearbyShop) {
    const els = this.elements;
    const name = typeof nearbyShop === 'string' ? nearbyShop : nearbyShop?.name;
    const showTrade = Boolean(nearbyShop) && this.controlMode === 'mobile';
    const tradeButton = els['touch-trade'];
    tradeButton.hidden = !showTrade;
    tradeButton.disabled = !showTrade;
    if (nearbyShop) {
      const actionLabel = nearbyShop.actionLabel ?? 'Trade';
      const description = nearbyShop.hint ?? (name ? `${actionLabel} at ${name}` : actionLabel);
      if (showTrade) {
        text(els['touch-trade-label'], actionLabel);
        if (tradeButton.getAttribute('aria-label') !== description) tradeButton.setAttribute('aria-label', description);
      }
      hint = { key: showTrade ? undefined : 'E', text: showTrade && name ? name : description };
    }
    els['context-hint'].classList.toggle('shop-hint', Boolean(nearbyShop));
    const label = typeof hint === 'object' && hint !== null ? hint.text : hint;
    const key = typeof hint === 'object' && hint !== null ? hint.key : undefined;
    els['context-hint'].hidden = !label;
    els['hint-key'].hidden = !key;
    text(els['hint-key'], key);
    text(els['hint-text'], label);
  }

  renderObjective({ title, description, progress, max }) {
    const els = this.elements;
    text(els['objective-title'], title);
    text(els['objective-description'], description);
    text(els['mobile-objective-title'], title);
    text(els['mobile-objective-description'], description);
    const measurable = Number.isFinite(progress) && max > 0;
    els['objective-progress'].hidden = !measurable;
    els['mobile-objective-count'].hidden = !measurable;
    els['mobile-objective'].hidden = !title;
    if (!measurable) return;
    const amount = Math.max(0, Math.min(progress, max));
    const value = `${amount} / ${max}`;
    els['progress-fill'].style.width = `${100 * amount / max}%`;
    els['progress-track'].setAttribute('aria-valuenow', amount);
    els['progress-track'].setAttribute('aria-valuemax', max);
    text(els['progress-count'], value);
    text(els['mobile-objective-count'], value);
  }

  renderResources(resources) {
    const visible = resources.slice(0, 5);
    const fingerprint = JSON.stringify(visible);
    if (this.resourceFingerprint === fingerprint) return;
    this.resourceFingerprint = fingerprint;
    const list = this.elements['resource-list'];
    if (!visible.length) {
      list.replaceChildren(element('p', 'empty-resource', 'Mine a deposit to fill your pack.'));
      return;
    }
    list.replaceChildren(...visible.map((resource) => {
      const row = element('div', 'resource-row');
      const mark = icon(resource.icon, 'ore');
      setColor(mark, resource.color);
      row.append(mark, element('span', null, resource.name), element('strong', null, resource.count));
      return row;
    }));
  }

  renderHotbar(hotbar, selected = 0) {
    const fingerprint = JSON.stringify([hotbar, selected]);
    if (this.hotbarFingerprint === fingerprint) return;
    this.hotbarFingerprint = fingerprint;
    const slots = [];
    const canSwitch = hotbar.filter(Boolean).length > 1;
    hotbar.forEach((item, index) => {
      if (!item) return;
      const slot = element(canSwitch ? 'button' : 'div', 'hotbar-slot');
      slot.dataset.equipped = index === selected;
      if (canSwitch) {
        slot.type = 'button';
        slot.setAttribute('aria-label', item.label);
        slot.setAttribute('aria-pressed', String(index === selected));
        slot.addEventListener('click', () => publish('hotbar', index));
      } else {
        slot.setAttribute('role', 'img');
        slot.setAttribute('aria-label', item.label);
      }
      slot.title = item.label;
      const glyph = icon(item.icon ?? item.id, 'pick');
      setColor(glyph, item.color);
      slot.append(glyph);
      if (canSwitch && index < 8) slot.append(element('span', 'hotbar-key', index + 1));
      if (item.count !== undefined) slot.append(element('span', 'hotbar-count', item.count));
      slots.push(slot);
    });
    this.elements.hotbar.dataset.compact = slots.length > 6;
    this.elements.hotbar.replaceChildren(...slots);
  }

  notice(message) {
    const node = this.elements.notice;
    clearTimeout(this.noticeTimeout);
    text(node, message);
    node.hidden = !message;
    if (message) this.noticeTimeout = setTimeout(() => { node.hidden = true; }, 3200);
  }

  dialog({ title, subtitle, body, categories = [], items = [], fields = [], actions = [] }) {
    const els = this.elements;
    const opening = !this.isOpen;
    const samePanel = !opening && els['dialog-title'].textContent === title;
    const activeCategory = categories.find(category => category.active);
    const categoryKey = activeCategory ? JSON.stringify([activeCategory.action, activeCategory.value]) : '';
    const scrollTop = samePanel && this.categoryKey === categoryKey ? els['dialog-content'].scrollTop : 0;
    this.categoryKey = categoryKey;
    const activeElement = document.activeElement;
    const activeCommand = samePanel ? activeElement?.dataset.dialogCommand : undefined;
    const activeField = samePanel && this.form?.contains(activeElement) ? activeElement : null;
    const previousFields = samePanel && this.form ? Object.fromEntries(new FormData(this.form)) : {};
    this.form = fields.length ? this.dialogForm(fields, previousFields) : null;
    this.submitCommands = new Map();
    if (opening) {
      this.previousFocus = document.activeElement;
      this.resetHeld();
    }
    text(els['dialog-title'], title);
    text(els['dialog-subtitle'], subtitle);
    const bodyParagraphs = (Array.isArray(body) ? body : [body]).filter(Boolean).map((paragraph) => element('p', null, paragraph));
    const content = [...bodyParagraphs];
    if (this.form) content.push(this.form);
    if (items.length) {
      const list = element('div', 'dialog-list');
      list.append(...items.map((item) => this.dialogItem(item)));
      content.push(list);
    }
    els['dialog-categories'].hidden = !categories.length;
    els['dialog-categories'].replaceChildren(...categories.map((category) => {
      const button = this.dialogButton({ ...category, primary: category.active });
      button.setAttribute('aria-pressed', Boolean(category.active));
      return button;
    }));
    els['dialog-content'].replaceChildren(...content);
    els['dialog-actions'].replaceChildren(...actions.map((action) => this.dialogButton(action)));
    this.layer.hidden = false;
    this.shell.inert = true;
    els['dialog-content'].scrollTop = scrollTop;
    const replacementField = activeField && this.form?.elements.namedItem(activeField.name);
    if (replacementField) {
      replacementField.focus({ preventScroll: true });
      if (activeField.selectionStart !== null) replacementField.setSelectionRange(activeField.selectionStart, activeField.selectionEnd);
    } else if (activeCommand) {
      const replacement = Array.from(this.container.querySelectorAll('.dialog-button:not(:disabled)'))
        .find(node => node.dataset.dialogCommand === activeCommand);
      (replacement ?? this.container).focus({ preventScroll: true });
    } else if (!samePanel || !this.container.contains(document.activeElement)) {
      this.container.focus({ preventScroll: true });
    }
    this.shell.setAttribute('aria-hidden', 'true');
  }

  dialogForm(fields, previousFields) {
    const form = element('form', 'dialog-form');
    form.id = 'dialog-form';
    for (const field of fields) {
      const label = element('label', 'dialog-field');
      label.append(element('span', null, field.label));
      const input = element(field.options ? 'select' : 'input');
      if (field.options) {
        for (const { value, label } of field.options) {
          const option = element('option', null, label);
          option.value = value;
          input.append(option);
        }
      } else {
        input.type = field.type ?? 'text';
        input.placeholder = field.placeholder ?? '';
        if (Number.isInteger(field.maxLength) && field.maxLength >= 0) input.maxLength = field.maxLength;
        input.setAttribute('autocapitalize', 'none');
        input.autocomplete = 'off';
        input.spellcheck = false;
      }
      input.name = field.name;
      input.value = field.value ?? previousFields[field.name] ?? '';
      input.required = Boolean(field.required);
      label.append(input);
      form.append(label);
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const command = this.submitCommands.get(event.submitter)
        ?? [...this.submitCommands.values()].find(option => !option.disabled);
      if (command) publish(command.action, command.value, Object.fromEntries(new FormData(form)));
    });
    return form;
  }

  dialogItem(item) {
    const row = element('div', 'dialog-item');
    const info = element('div', 'dialog-item-info');
    info.append(element('h3', null, item.name ?? item.label));
    if (item.description) info.append(element('p', null, item.description));
    if (item.preview || item.icon || item.color) {
      const preview = typeof item.preview === 'string' ? { icon: item.preview } : item.preview;
      const glyph = icon(preview?.icon ?? item.icon, 'ore');
      setColor(glyph, preview?.color ?? item.color);
      if (preview) {
        const frame = element('div', 'dialog-preview');
        setColor(frame, preview.color ?? item.color);
        frame.append(glyph);
        row.append(frame);
      } else {
        row.append(glyph);
      }
    }
    row.append(info);
    if (item.meta !== undefined) row.append(element('div', 'dialog-item-meta', item.meta));
    if (item.actions?.length) {
      const actions = element('div', 'dialog-item-actions');
      actions.append(...item.actions.map((action) => this.dialogButton(action)));
      row.append(actions);
    }
    return row;
  }

  dialogButton({ label, action, value, disabled = false, primary = false, submit = false }) {
    const node = element('button', primary ? 'dialog-button primary' : 'dialog-button', label);
    node.disabled = disabled;
    node.dataset.dialogCommand = JSON.stringify([action, value]);
    if (submit && this.form) {
      node.type = 'submit';
      node.setAttribute('form', this.form.id);
      this.submitCommands.set(node, { action, value, disabled });
    } else {
      node.type = 'button';
      node.addEventListener('click', () => publish(action, value));
    }
    return node;
  }

  close() {
    if (!this.isOpen) return;
    this.layer.hidden = true;
    this.shell.inert = this.isTitleOpen;
    if (!this.isTitleOpen) this.shell.removeAttribute('aria-hidden');
    this.previousFocus?.focus?.({ preventScroll: true });
    this.previousFocus = null;
  }

  keepFocus(event) {
    if (event.key !== 'Tab') return;
    const focusable = [...this.container.querySelectorAll('button:not(:disabled), input:not(:disabled):not([type=hidden])')];
    if (!focusable.length) return;
    event.preventDefault();
    const current = focusable.indexOf(document.activeElement);
    const start = current < 0 ? (event.shiftKey ? 0 : -1) : current;
    const direction = event.shiftKey ? -1 : 1;
    focusable[(start + direction + focusable.length) % focusable.length].focus();
  }
}
