# AlmanaTCG

Desktop app (Tauri + React + TypeScript) to build decks for several trading card games, track the
cards you own with their rarity, and see what you still need to buy.

v1 supports **Yu-Gi-Oh!** (card data from YGOPRODeck, YDK and text-list import/export). Other games
(Magic, Digimon, Star Wars: Unlimited, Vanguard) appear as "coming soon"; adding one means writing a
`GameModule` in `src/games/<game>/` and registering it in `src/games/registry.ts`.

## Features

- Game picker, per-game hub, decks organised in user-defined groups (drag decks between groups).
- Deck builder: deck on the left, filters + results on the right; click/right-click/shift-click,
  drag-and-drop, keyboard shortcuts (`/` search, arrows, Enter/`+` add, `-` remove, Ctrl+S save).
- Collection with rarity badges and a target rarity per card (a higher owned rarity satisfies it).
- Buy list: build all decks, any N at once, or N per group; include/exclude groups and decks;
  missing copies and copies below target rarity (with tooltip detail); CSV export.
- Backup/restore of all data as JSON from the home screen.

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
The card database (~20 MB) is downloaded on first use and cached locally; use "Update cards" to refresh.

## CI and releases

`.github/workflows/ci.yml` runs on every pull request and on every push to `main`:
lint and static analysis (eslint + eslint-plugin-security), prettier check, type check, tests,
`npm audit` and a secrets scan (betterleaks). These are the same checks as the clonk hooks in
`.claude/toolchain/typescript.tsv`.

On a push to `main`, once the checks pass, a Windows runner builds the NSIS installer and publishes a
GitHub release tagged `v<major>.<minor>.<run number>` (major and minor come from `package.json`)
with the installer attached. The installer is not code-signed, so Windows SmartScreen may warn on first run.
