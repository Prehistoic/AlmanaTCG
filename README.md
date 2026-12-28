<p align="center">
  <img src="public/logo.svg" alt="AlmanaTCG logo" width="96" />
</p>

<h1 align="center">AlmanaTCG</h1>

Desktop app (Tauri + React + TypeScript) to build decks for several trading card games, track the
cards you own (with their rarity where it matters), and see what you still need to buy.

Supported games: **Yu-Gi-Oh!** (YGOPRODeck), **Disney Lorcana** (Lorcast), **Marvel Champions: The
Card Game** (MarvelCDB), **Magic: The Gathering** (Scryfall), **Digimon Card Game** (digimoncard.io),
**Star Wars: Unlimited** (SWU-DB), **Flesh and Blood** (the-fab-cube community dataset),
**Riftbound** (Riftcodex), **Pokémon TCG** (pokemon-tcg-data) and **One Piece Card Game** (OPTCG
Records, one Leader and 50 cards, 4 copies per card number, colours matching the Leader). Rarity is only tracked for games
that declare rarities (Yu-Gi-Oh!, Star Wars: Unlimited); the others count quantities.
Flesh and Blood decks are built in **Constructed** (adult hero, at least 60 deck cards, at most 80 deck
and arena cards, 3 copies) or **Silver Age** (young hero, exactly 40 deck cards, at most 55 deck and
arena cards, 2 copies), chosen per deck. Banlists are not tracked.
Cardfight!! Vanguard appears as "coming soon" (no stable free card data source yet).

## Features

- **Games and decks**: game picker, per-game hub, decks organised in user-defined groups (drag decks
  between groups). A deck's picture is its first card, or the card you pick with "★ Deck image".
- **Deck Builder**: deck on the left, filters and results on the right. Click adds a copy,
  right-click removes (or adds, on results), shift-click sends to the side deck, drag and drop,
  keyboard shortcuts (`/` search, arrows, Enter or `+` add, `-` remove, Ctrl+S save). The toolbar has
  Save, Import, Export, Deck image, Clear and Delete.
- **Import and export**: YDK files, YDKE links (paste into the import dialog, or copy one from
  Export) and plain "3x Card Name" lists. When importing you choose the deck name and its group.
- **Collection**: three columns — filters, owned cards, add cards. Owned copies are tracked per
  rarity, with a target rarity per card (a higher owned rarity satisfies it); games where rarity
  does not matter (`rarities: []` in the game module) only track quantities. Click a card name to
  add another rarity of it. Filters match the deck builder's, plus name and rarity. **Import CSV**
  (columns `Card`, `Rarity`, `Quantity`; a template can be downloaded in the dialog) adds to the
  quantities you already own; rows that fail, such as unknown card names, are listed in the dialog.
- **Buy list**: build all decks, any N at once, or N per group; include or exclude groups and decks;
  missing copies and copies below target rarity (with tooltip detail); CSV export.
- **Backup**: export and restore all data as JSON from the home screen.
- **Card database**: downloaded on first use, checked for updates (at most every 10 minutes) when a
  game is reopened, refreshable with "Update cards".

## Architecture

- `src/core/` — pure logic with unit tests: need calculators (all / any N / N per group), rarity
  status, deck validation, quantity helpers and shared sorting.
- `src/games/` — one `GameModule` per game (`types.ts`, `registry.ts`, `yugioh/` and one folder per other game). A module declares its deck sections, rarities (none when rarity does not
  matter, and how pickers lay them out), an optional `validate` for game rules and per-card `copyLimit`, filters, import/export formats, card
  sync and the per-game rules the generic code relies on (`categoryOrder`, `sideSection`,
  `cardSchemaVersion`, a `primary` filter, format `detect`). Adding a game means writing a module and
  registering it; the UI and calculators do not change.
- `src/store/` — zustand store, persisted state model, rarity migration and the card cache.
- `src/storage/` — key-value storage: SQLite inside the Tauri shell, IndexedDB in a browser.
- `src/ui/` — screens and shared components (`Select`, `Dropdown`, dialogs, `GameShell`).
- `src-tauri/` — the Tauri shell (frameless window with a custom title bar, SQL plugin).

Saved data keeps working across versions: removed rarity codes are mapped, and cached cards written by
an older card schema are re-derived on load.

## Development

```
npm install
npm run tauri dev      # desktop app (data in SQLite)
npm run dev            # browser only (data in IndexedDB), http://localhost:1420
npm test               # unit tests
npm run lint            # eslint (+ security rules)
npm run format:check    # prettier
npm run typecheck       # tsc --noEmit
npm run tauri build    # production bundle
```

Linux needs the Tauri system dependencies (webkit2gtk-4.1, gtk3, ...).
The card database is downloaded on first use and cached locally; use "Update cards" to refresh.

## CI and releases

`.github/workflows/ci.yml` runs on every pull request and on every push to `main`:
lint and static analysis (eslint + eslint-plugin-security), prettier check, type check, tests,
`npm audit` and a secrets scan (betterleaks). These are the same checks as the clonk hooks in
`.claude/toolchain/typescript.tsv`.

On a push to `main`, once the checks pass, a Windows runner builds the NSIS installer and a Linux
runner (Ubuntu 22.04) builds the AppImage, `.deb` and `.rpm` packages. A GitHub release tagged
`v<version>` (the version in `package.json`, `tauri.conf.json` and `Cargo.toml`, set by the last
commit of the `release/<version>` branch) is then published with all of them attached. The installer is not code-signed, so Windows SmartScreen may warn on first run.

## Install

Download the latest build from the [releases page](https://github.com/Prehistoic/AlmanaTCG/releases).

- **Windows**: run the `*-setup.exe` installer.
- **Linux**: `chmod +x AlmanaTCG_*.AppImage && ./AlmanaTCG_*.AppImage`, or install the `.deb`
  (`sudo apt install ./AlmanaTCG_*.deb`) or the `.rpm` (`sudo dnf install ./AlmanaTCG-*.rpm`).
  Runtime dependencies: `webkit2gtk-4.1` and `gtk3` (installed automatically with the `.deb` and
  `.rpm`; the AppImage needs them on the system and FUSE 2 to run).

## Updates

Releases are signed. The app checks the latest release's `latest.json` on startup (and from
About → Check for updates), offers the new version and restarts after installing it. The updater
needs the repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
(created with `npm run tauri signer generate`); the public key is in `src-tauri/tauri.conf.json`.
The private key is never committed. Only the Windows installer and the Linux AppImage update
themselves; the `.deb` and `.rpm` packages are updated by downloading the new release.

Your data lives in the app's data folder (a SQLite file), outside the install directory, so an
update never overwrites it. Before installing, the app copies your data aside; the copy is removed
once the new version has started and read it. If the new version cannot read the data, the copy is
put back and the app says so. Data written by a newer version is never opened or overwritten.
