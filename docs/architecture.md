# Architecture

AlmanaTCG is a desktop app: a React + TypeScript front end in a Tauri shell. The same front end also runs in a plain browser (`npm run dev`), where the data lives in IndexedDB instead of SQLite.

## Layers

| Folder         | Role                                                                                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/`    | Pure logic with unit tests: need calculators (all decks, any N, N per group), rarity status, the buy list and surplus list, deck validation and export, collection CSV, sorting, ZIP writing. No UI, no storage. |
| `src/games/`   | One `GameModule` per game plus the shared code they use (search, import helpers, text-list format, the registry).                                                                                                |
| `src/store/`   | The zustand store, the persisted state model, migrations and the card cache.                                                                                                                                     |
| `src/storage/` | The key-value storage: SQLite in the Tauri shell, IndexedDB in a browser.                                                                                                                                        |
| `src/update/`  | The updater wrapper and the safety copy of the data around an update.                                                                                                                                            |
| `src/ui/`      | Screens and shared components.                                                                                                                                                                                   |
| `src-tauri/`   | The Tauri shell: a frameless window with a custom title bar, and the SQL, updater, dialog, filesystem, opener and process plugins.                                                                               |

```mermaid
flowchart TD
  UI[src/ui screens] --> Store[src/store zustand]
  UI --> Core[src/core pure logic]
  UI --> Games[src/games modules]
  Store --> Core
  Store --> Games
  Store --> Storage[src/storage KV]
  Storage --> SQLite[(SQLite almana.db)]
  Storage --> IDB[(IndexedDB)]
  Games --> Net[[Card data sources]]
```

## The `GameModule` contract

`src/games/types.ts` defines `GameModule`. A game is a module that declares:

- `id`, `name` and `image` (the home tile).
- `sections`: the deck sections with their minimum and maximum size, and `sideSection` (the section shift-click adds to).
- `copyLimit`, and a per-card `copyLimit` or `limitKey` on cards that differ.
- `validate`: game rules the generic checks cannot express, one message per broken rule.
- `rulesets`: variants of the deck rules chosen per deck (Magic constructed and Commander, Flesh and Blood formats).
- `rarities`, `rarityRows`, `legacyRarities` and `defaultTarget`: rarities from lowest to highest, or an empty list when the game only counts quantities.
- `filters`: the filters of the deck builder and the collection.
- `formats`: import and export formats.
- `syncCards` and `checkVersion`: download the full card list, and read a cheap remote version.
- `categoryOrder`, `cardSchemaVersion` and `enrich`: display order, and a way to recompute derived fields on cached cards.

Games that are not implemented are `ComingSoonGame` entries in `src/games/registry.ts`; the home screen shows them last. Adding a game means writing a module and registering it: the UI and the calculators do not change. See [Adding a game](development.md#adding-a-game).

## Data flow

```mermaid
sequenceDiagram
  participant U as Screen
  participant S as Store
  participant K as KV storage
  participant G as GameModule
  participant R as Remote source
  U->>S: loadCards(game)
  S->>K: get cards:game
  alt cache present
    K-->>S: cards and version
  else no cache
    S->>G: syncCards()
    G->>R: HTTP requests
    R-->>G: records
    G-->>S: cards and version
    S->>K: set cards:game
  end
  S-->>U: cards ready (index by id and name)
  U->>S: setOwned, saveDeck, setScenario...
  S->>K: set state
```

## State and persistence

All user data is one `PersistedState` object stored under the key `state`. It holds the groups, decks, owned quantities, target rarities, buy list scenarios and settings. The store saves it after changes and again when the window is hidden or closed. See [Data and storage](data-and-storage.md).

The card databases are stored separately, one entry per game (`cards:<game id>`), with the version they were downloaded at. They are not part of the backup.

## The card cache and sync

- The first time a game is opened, `syncCards` downloads the cards and the store caches them.
- When the game is reopened, `checkVersion` runs at most every 10 minutes; the cards are downloaded again only when the remote version changed, or when the user presses "Update cards".
- Cached cards written by an older `cardSchemaVersion` are recomputed with `enrich` on load, so a change in derived fields does not need a new download.
- Every sync treats the payload as untrusted: fields are checked, malformed entries are skipped and a surprise fails the sync instead of corrupting the cache. The per-game details are in [the game pages](games/README.md).

## The screens

`src/App.tsx` switches on the route kept in the store: home, hub (per game), decks, deck builder, collection and buy list. `GameShell` (in `src/ui/common.tsx`) wraps a game screen: it loads the cards, shows the loading and error states and the tabs, then renders the screen with the card index.

A screen that opens another one with a request (the Buy list's "Open in collection") puts it in the store (`collectionRequest`); the target screen takes it once when it opens.
