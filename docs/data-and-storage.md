# Data and storage

## Where data lives

| Data                                                                | Key                   | Notes                                                             |
| ------------------------------------------------------------------- | --------------------- | ----------------------------------------------------------------- |
| User data (groups, decks, collection, targets, scenarios, settings) | `state`               | One `PersistedState` object.                                      |
| Card database of a game                                             | `cards:<game id>`     | The cards, the version and the sync time. Not part of the backup. |
| Safety copy before an update                                        | `update-backup`       | Removed once the new version starts.                              |
| Unreadable data kept after a restore                                | `state:failed-update` | See [Updates](updates-and-installation.md).                       |

The keys are in `src/store/migrate.ts`, `src/store/store.ts` and `src/update/safety.ts`.

## SQLite and IndexedDB

`src/storage/kv.ts` defines the small `KV` interface (`get`, `set`, `remove`). The implementation is chosen at startup:

- In the **Tauri shell**: SQLite (`src/storage/sqlite.ts`), the file `almana.db` in the app's data folder, table `kv(key, value)` with the value stored as JSON. Writes go through a queue so they never overlap.
- In a **browser** (`npm run dev`): IndexedDB, database `almana-tcg`, store `kv`.

The two hold the same keys and values; nothing in the app depends on which one is used.

## The persisted state

`PersistedState` (`src/store/model.ts`):

| Field             | Meaning                                                                                                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`         | The data version (currently `1`).                                                                                                                                                            |
| `groups`, `decks` | Deck groups and decks, each with its game id.                                                                                                                                                |
| `owned`           | game, card id, rarity, quantity.                                                                                                                                                             |
| `targets`         | game, card id, target rarity.                                                                                                                                                                |
| `scenarios`       | Per game: the buy list mode (all, any N, N per group), N, disabled decks, per-group counts.                                                                                                  |
| `settings`        | `collectionPageSize` and `buyListPageSize` (cards per page), `collectionRowScale` and `buyListRowScale` (row size in percent: 50, 75, 100, 125 or 150). Each list screen has its own values. |

## Versioning and migrations

- `loadState` validates stored or imported data, fills fields added since it was saved, maps removed rarity codes (`legacyRarities` of the game) and cleans the collection (quantities of 0, cards without a quantity, targets of cards that are not owned).
- `cleanSettings` makes every setting valid: a page size or row size that is not offered falls back to its default (50 cards, 100%), and a missing value gets the default. Old saved data therefore opens with the defaults.
- A new field is added with a default and a cleaning rule, without changing `version`, so older versions keep reading the data (they ignore the field).
- Data with a higher `version` is never opened or overwritten (see [Updates](updates-and-installation.md)).
- Cached cards carry the game's `cardSchemaVersion`; a different one is recomputed with `enrich` on load.

## Backup and restore

The menu has "Export backup", which saves all the user data as JSON (`almanatcg-backup.json`), and "Restore backup…", which replaces the current decks, groups and collection after a confirmation. The file must pass the same `loadState` validation, so a file that is not a backup is refused. Card databases are not in the backup: they are downloaded again.

Exports of the collection, the buy list, a deck and all decks are described in the [user guide](user-guide.md).
