# Terraforge changelog

## 1.2.0 · Industrial Expansion

- Opens at a world selection screen with named saves, per-world progress and backups, and import as a separate world. Previous saves appear as Legacy World.
- Balances research around 100 RP per chapter. Adds Copper Echo, Iron Trace, Signal Calibration, Silo Dispatch, and Service Gantry. Equipment licences identify the shop and Credits price.
- Expands construction with drag building, replacement, ramps, doors, and layered walls. Five powered elevators carry riders or rigs between stops.
- Adds scattered ore deposits, replaceable mining bits, the Machine Parts Shop, specialist rigs, selective miners, and mining drones.
- Adds processing and alloy lines, storage silos, maintenance, a Factory Monitor, and optional capped offline factory production.

## 1.1.0 · Deepworks

- Adds a touch joystick, assisted mining aim, revised mineral and equipment values, and an expanded research catalogue. Unlock licences at the new Research Center on Rustwater's east side.
- Adds removable batteries, wired power, charging stations, powered shaft lifts, seven mining rigs, and expanded automatic mining and refining equipment.
- Schema 5 keeps legacy saves and backups, migrates existing licences, and fits compatible batteries to previously owned powered equipment once.
- Chromium verified the 1.0 upgrade and offline relaunch with save, cargo, licence, and battery progress preserved.

## 1.0.0 · Stage 10 release

- Packages all ten development stages for deployment at a stable GitHub Pages address with a versioned offline app shell.
- The updated shell waits for the current game's tabs to close. Older saves migrate in place and keep a recovery copy.

## 0.9.0 · Stage 9 playtest

- Reading reward codes award Research Points offline. Saves carry redemption history across updates and transfers.
- The Research tree unlocks advanced equipment, automation, transport, sensing, reinforcement, and power. The Upgrade Catalogue shows requirements and where to buy gear.
- Chromium verified offline redemption, separate Research Point spending, and duplicate rejection after reloading the saved world.

## 0.8.0 · Stage 8 playtest

- Scheduled earthquakes regenerate exposed underground terrain while preserving reinforced cells and essential surface infrastructure. The next date derives from the world seed and is saved.
- Bracing protects eligible areas within the upper quarter of the world. The journal tracks geological events and helps locate equipment recovered after a quake.
- Chromium verified overdue events on offline load, reinforced terrain, salvage collection, and unchanged factory progress and Credits while away.

## 0.7.0 · Stage 7 playtest

- The Survey Station sells four lamp upgrades and five scanners. Pulse the equipped scanner for approximate mineral and cavity signals. Mounted radar requires a compatible deep rig.
- Highland Forge stocks advanced picks and powered drills. The battery regenerates during play, and heavy cutters excavate a wider face.
- Chromium verified gear purchases, increased illumination underground, scanner cooldown, and offline restoration of owned gear.

## 0.6.0 · Stage 6 playtest

- Rig Works in Rustwater offers six drivable mining rigs. Board in the world and cut horizontally or downward with progressive excavation and cargo collection.
- Park and unload cargo into the pack. Saves preserve each rig and the one currently mounted.
- Chromium verified the Mini Muncher purchase, desktop and emulated landscape iPad excavation in both directions, unloading, and offline restoration of a saved mounted rig and its cargo.

## 0.5.0 · Stage 5 playtest

- Foundry Supply sells taps, conveyors, crushers, furnaces, crates, and coal generators. Connect them to extract finite mineral deposits and turn raw material into more valuable products.
- Interact with machines to load stock and fuel, check bottlenecks, and collect output. Factory production pauses when the game loses focus, is paused or hidden, or receives no input for two minutes.
- Chromium verified fueling, processing, collection, pause, and offline recovery. Simulation tests covered production and backpressure.

## 0.4.0 · Stage 4 playtest

- Build on the surface or underground with placement previews, rotation, and removal. The starter kit contains blocks, platforms, ladders, lamps, and a storage crate.
- Frame & Rail in Rustwater stocks construction supplies and storage crates.
- Desktop and touch construction controls share the same placement rules. Schema 4 saves store placed machinery, kit status, and construction progress.
- Chromium verified desktop and emulated landscape iPad placement and reclamation, including persistence across an offline reload.

## 0.3.0 · Stage 3 playtest

- Rustwater Outpost and Highland Junction have physical storefronts. Approach an entrance and use E or the touch interaction control to trade.
- Sell minerals at the Ore Exchange or Junction Assay for Credits. Purchase better picks at Rustwater Supply and Highland Forge to reach harder deposits.
- Schema 3 saves include Credits, owned picks, the equipped pick, and sale progress. Earlier worlds migrate when loaded.

## 0.2.0 · Stage 2 playtest · 2026-12-10

- **Stage 1** adds a seeded, continuous chunked world with caves, slopes, and mineral deposits. It includes a following camera, physical movement and terrain collision, ladder climbing, desktop and touch controls, and local saves.
- **Stage 2** adds mining within reach and line of sight. Material hardness governs which tiles the field pick can cut and how long they take. Cracks, debris, sound, and character animation accompany excavation. Recovered material goes into the pack.
- A local app shell supports cached play and deployment to a GitHub Pages repository path.
- Chromium checks covered offline continuation from a saved position and simultaneous movement and mining in an emulated iPad landscape viewport.

## Development progress

Deepworks expands the systems introduced across the ten development stages.

## Known limits

Physical iPad and Safari Home Screen verification is pending.
