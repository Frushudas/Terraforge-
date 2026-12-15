# Terraforge save format

Terraforge exports one world as `terraforge-save.json`. Import from the title screen to create a named slot or use **Pause → Import Save** to replace the current slot with its previous state kept as a recovery point.

## Schema 5

| Field | Contents |
| --- | --- |
| `version` | Portable save schema version, currently `5` |
| `gameVersion` | Game release that wrote the save |
| `worldGenerationVersion` | Original terrain algorithm, `1` for older worlds and `2` for new worlds |
| `world` | Seed, geological generation, sparse foreground and background edits, reinforcement, and earthquake dates |
| `player` | World position in pixels and facing direction |
| `inventory` | Item identifiers and stack counts |
| `stats` | Mining, depth, trading, and construction totals, including `placed` and `machines` |
| `credits` | Balance of Credits earned through trades |
| `ownedPicks` | Stable identifiers for the player's pickaxes |
| `equippedPick` | Identifier of the currently equipped pickaxe |
| `factory` | Placed machines, orientations, materials, process progress, fuel, drill wear, ore filters, drone sorties, and silo dispatch |
| `kitGranted` | Whether the world has received its one-time construction starter kit |
| `vehicles` | Purchased rigs with model identifiers, positions, facing, cargo, fitted cell serials, drill bits, and exact bit wear |
| `mounted` | Optional index into `vehicles`, or `null` when the player is on foot |
| `gear` | Equipped and owned lights and scanners, plus the handheld charge percentage |
| `infrastructure` | Cable links, battery cells, charger queue, lift rail spans, deck positions, and active trip occupants |
| `recovery` | Optional map of item identifiers to counts awaiting collection after a quake |
| `research` | Optional Research Point balance, unlocked technology identifiers, and redeemed reading-code history |
| `settings` | Control mode, audio toggle, volume, and optional offline production |
| `factoryAwayAt` | Optional departure time in Unix milliseconds for an opted-in world |
| `rescueWait` | Remaining recovery cooldown in active-game seconds |

Terrain edits use `["chunkX,chunkY", [[cellIndex, tileId], …]]`. Each chunk is 32 × 32 cells and its cell index is row-major. A saved tile identifier of `0` marks an excavated cell. The world seed and generation version recreate every untouched cell.

Reinforcement uses the same chunk and cell-index pairs with a bracing tier in place of the tile ID. Background walls use a separate sparse map. The saved `nextEarthquakeAt` and `lastEarthquakeAt` fields use Unix time in milliseconds. `world.events` records events for the journal. Legacy geology keeps its original version. At the first earthquake under the expanded generator, `world.oreGenerationStart` records when exposed ground switched to scattered deposits. Protected terrain retains its prior geology.

Offline production is disabled by default. An opted-in world consumes its saved departure time when reopened and advances the factory for at most 10 minutes using saved supplies, power, and capacity. Gameplay and battery charging resume when the world opens. An earthquake supersedes the saved departure. Portable imports start with their saved inventory and factory state.

Each battery has a positive serial, model, and charge. A cell can be fitted to one device or queued at one charger. Cable links record machine tile anchors. Lift shafts save rail extents and their deck height in world pixels. Active trips save their endpoints and carried bodies so they can resume after loading. Existing rigs and automatic miners receive a compatible bit once if their saved record predates drill wear.

## Storage and recovery

The game stores a named-world index and each world's progress in IndexedDB, with a local storage fallback. Each slot has a stable ID and its own recovery records. The previous single save appears as **Legacy World** with its original backups. Renaming a world changes its title in the index. Choose **Pause → Restore Backup** to recover the current world.

Browser saves belong to the site origin and the game's directory within it. Updates at the same Pages address reuse that save. To carry progress from a preview to the release address or to another device, export the world and import it at the destination.

## Migrations

The loader supports schemas 1–4. It keeps the original as a migration backup, preserves progress, and fills in fields added since that save was written. Deepworks retains existing licences and adds their corresponding split unlocks. On first load, existing powered drills and rigs receive matching batteries. The initialization flag prevents those packs from being added again on later loads. If validation fails, the loader keeps the saved data and opens the recovery menu. A save from a newer schema remains available for a compatible build.

When adding another version, keep the old validator, migrate a copy, and test that the new validator accepts the result. Add a fixture for each older supported schema and for a migration failure. Keep the generation version tied to the algorithm that created the original world so the same seed continues to reproduce untouched terrain.
