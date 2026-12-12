# Terraforge save format

Terraforge exports `terraforge-save.json`. Open **Pause → Export Save** to download the current world, or **Pause → Import Save** to load it on another device. Import validates the file before replacing the active world and keeps the previous world as a recovery point.

## Schema 4

| Field | Contents |
| --- | --- |
| `version` | Portable save schema version, currently `4` |
| `gameVersion` | Game release that wrote the save |
| `worldGenerationVersion` | Algorithm for regenerating unchanged cells, currently `1` |
| `world` | Seed, geological generation, sparse terrain edits and reinforcement, and earthquake dates |
| `player` | World position in pixels and facing direction |
| `inventory` | Item identifiers and stack counts |
| `stats` | Mining, depth, trading, and construction totals, including `placed` and `machines` |
| `credits` | Balance of Credits earned through trades |
| `ownedPicks` | Stable identifiers for the player's pickaxes |
| `equippedPick` | Identifier of the currently equipped pickaxe |
| `factory` | Placed machines, orientations, buffered materials, process progress, and remaining fuel |
| `kitGranted` | Whether the world has received its one-time construction starter kit |
| `vehicles` | Optional list of purchased rigs with model identifiers, positions, facing, and cargo |
| `mounted` | Optional index into `vehicles`, or `null` when the player is on foot |
| `gear` | Optional equipment state. `light` and `scanner` identify equipped devices, `lights` and `scanners` list owned devices, and `energy` stores the handheld drill battery charge. |
| `recovery` | Optional map of item identifiers to counts awaiting collection after a quake |
| `research` | Optional Research Point balance, unlocked technology identifiers, and redeemed reading-code history |
| `settings` | Control mode, audio toggle, and volume |
| `rescueWait` | Remaining recovery cooldown in active-game seconds |

Terrain edits use `["chunkX,chunkY", [[cellIndex, tileId], …]]`. Each chunk is 32 × 32 cells and its cell index is row-major. A saved tile identifier of `0` marks an excavated cell. The world seed and generation version recreate every untouched cell.

Reinforcement uses the same chunk and cell-index pairs with a bracing tier in place of the tile ID. The saved `nextEarthquakeAt` and `lastEarthquakeAt` fields use Unix time in milliseconds. `world.events` records the recent geological events for the journal. Overdue events update the geological generation when the save loads.

Factory progress resumes from saved machine state during active play. The elapsed time between game sessions never advances production.

## Storage and recovery

The game stores saves in IndexedDB and falls back to local storage when IndexedDB is unavailable. A commit can hold the active world and separate recovery copies for the previous write, a replaced world, and the original pre-migration save. Choose **Pause → Restore Backup** to select a recovery point. Use a portable export before clearing browser site data.

Browser saves belong to the site origin and the game's directory within it. Updates at the same Pages address reuse that save. To carry progress from a preview to the release address or to another device, export the world and import it at the destination.

## Migrations

The loader supports schema 1, 2, and 3 saves. It validates the saved fields, keeps the original as a migration backup, and applies defaults for newer fields. Saves from before Stage 3 begin with zero Credits, zero samples sold, and the Field Pick owned and equipped. Saves from before Stage 4 begin with no placed machines or construction totals and receive the one-time kit. Saves written before Stage 6 begin with an empty rig list and the player on foot. Saves without Stage 7 equipment start with the original lamp and a full drill battery. If validation fails, the loader preserves the old data and opens the recovery menu. A save from an unsupported newer schema remains available for a compatible build.

When adding another version, keep the old validator, migrate a copy, and test that the new validator accepts the result. Add a fixture for each older supported schema and for a migration failure. Keep the generation version tied to the algorithm that created the original world so the same seed continues to reproduce untouched terrain.
