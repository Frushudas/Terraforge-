# Terraforge save format

Terraforge exports `terraforge-save.json`. Open **Pause → Export Save** to download the current world, or **Pause → Import Save** to load it on another device. Import validates the file before replacing the active world and keeps the previous world as a recovery point.

## Schema 3

| Field | Contents |
| --- | --- |
| `version` | Portable save schema version, currently `3` |
| `gameVersion` | Game release that wrote the save |
| `worldGenerationVersion` | Algorithm for regenerating unchanged cells, currently `1` |
| `world` | Seed, terrain generation metadata, and sparse tile edits |
| `player` | World position in pixels and facing direction |
| `inventory` | Item identifiers and stack counts |
| `stats` | Samples mined, copper mined, deepest position reached, and number of samples sold |
| `credits` | Balance of Credits earned through trades |
| `ownedPicks` | Stable identifiers for the player's pickaxes |
| `equippedPick` | Identifier of the currently equipped pickaxe |
| `settings` | Control mode, audio toggle, and volume |
| `rescueWait` | Remaining recovery cooldown in active-game seconds |

Terrain edits use `["chunkX,chunkY", [[cellIndex, tileId], …]]`. Each chunk is 32 × 32 cells and its cell index is row-major. A saved tile identifier of `0` marks an excavated cell. The world seed and generation version recreate every untouched cell.

## Storage and recovery

The game stores saves in IndexedDB and falls back to local storage when IndexedDB is unavailable. A commit can hold the active world and separate recovery copies for the previous write, a replaced world, and the original pre-migration save. Choose **Pause → Restore Backup** to select a recovery point. Use a portable export before clearing browser site data.

## Migrations

The loader supports schema 1 and 2 saves. It validates the saved fields, keeps the original as a migration backup, and applies defaults for newer fields. Stage 2 worlds start Stage 3 with zero Credits, zero samples sold, and the original Field Pick owned and equipped. If validation fails, the loader preserves the old data and opens the recovery menu. A save from an unsupported newer schema remains available for a compatible build.

When adding another version, keep the old validator, migrate a copy, and test that the new validator accepts the result. Add a fixture for each older supported schema and for a migration failure. Keep the generation version tied to the algorithm that created the original world so the same seed continues to reproduce untouched terrain.
