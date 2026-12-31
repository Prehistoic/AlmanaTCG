# Development guide

## Setup

Requirements: Node.js 22 (the version CI uses), npm, and for the desktop app the Rust toolchain and the Tauri system dependencies.

```
npm install
npm run dev            # browser only (data in IndexedDB), http://localhost:1420
npm run tauri dev      # desktop app (data in SQLite)
```

### Tauri system dependencies

- **Linux**: `webkit2gtk-4.1`, `gtk3` and the other packages listed in the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). The CI installs them on Ubuntu 22.04 (see the "Install the Linux system dependencies" step of `.github/workflows/ci.yml`).
- **Windows**: the Microsoft C++ Build Tools and WebView2, as in the Tauri prerequisites.

The browser mode needs none of these. The CI builds only Windows and Linux bundles.

## Commands

| Command                                   | What it does                     |
| ----------------------------------------- | -------------------------------- |
| `npm run dev`                             | Vite dev server in the browser.  |
| `npm run tauri dev`                       | The desktop app with hot reload. |
| `npm run tauri build`                     | A production bundle.             |
| `npm test`                                | Unit tests (Vitest).             |
| `npm run lint`                            | ESLint with the security rules.  |
| `npm run format` / `npm run format:check` | Prettier, write or check.        |
| `npm run typecheck`                       | `tsc --noEmit`.                  |
| `npm run build`                           | Type check, then `vite build`.   |

## Running the checks

The checks the CI runs are the ones `.claude/hooks/run-tool.sh` runs, by role:

```
.claude/hooks/run-tool.sh lint
.claude/hooks/run-tool.sh format
.claude/hooks/run-tool.sh typecheck
.claude/hooks/run-tool.sh test
.claude/hooks/run-tool.sh sast
.claude/hooks/run-tool.sh deps-audit
.claude/hooks/run-tool.sh secrets
```

A missing lint, format or test tool is skipped with a warning. A missing security tool is reported loudly and must not be ignored. Before opening a pull request, run lint, typecheck and tests, and `npx prettier --check .`.

## Testing

- A behaviour change comes with a test; a bug fix starts with a failing regression test.
- Tests are deterministic and isolated: no network, clock or shared state. Cards are built in code, not downloaded.
- Prefer unit tests (`src/core`, `src/games`, `src/store`); use component tests (`@testing-library/react` with jsdom, marked with `// @vitest-environment jsdom`) for the screens.
- UI tests that touch the store reset it in `afterEach` (`useStore.setState({ data: emptyState() })`).
- Run one file or folder with `npx vitest run src/games/lorcana`.
- Never weaken or delete a test to get green.

## TypeScript conventions

- `strict` stays on.
- No `any` and no unjustified `as`: take `unknown` and narrow it.
- Throw and catch typed errors, not strings.
- ES modules only.
- No `@ts-ignore`; use `@ts-expect-error` with a reason.

## Adding a game

1. Create `src/games/<id>/` with `index.ts` (the `GameModule`), `sync.ts` (the download, mapping and version check), `rules.ts` when the game has rules the generic checks cannot express, and a test file. Copy the closest existing game: `lorcana` for a simple one, `marvelchampions` for hero rules, `fab` for several rulesets.
2. In `sync.ts`, record in the header comment the source, its terms and rate limits (checked, with the date), the strategy, and how a record becomes a `Card`. Validate every field; skip malformed entries; make a surprise fail the sync.
3. Declare the sections, `copyLimit`, `filters`, `formats` (use `createTextListFormat` for a plain list) and rarities (an empty list when rarity does not matter).
4. Register the module in `src/games/registry.ts` (replace the `comingSoon` entry if there is one).
5. Add the tile `public/games/<id>.svg`: copy an existing tile (dark radial-gradient background, gold gradient emblem).
6. Write the tests: the mapping, the rules, the import and export, and the filters.
7. Add `docs/games/<id>.md` with the same sections as the other pages, and a row in `docs/games/README.md`, `docs/data-sources-and-attribution.md` and the README table.
8. Add an entry under `Unreleased` in `CHANGELOG.md`.

## Checking the documentation

Links between pages are relative. Check them before a pull request that changes the docs, for example with [lychee](https://github.com/lycheeverse/lychee) (`lychee --offline "docs/**/*.md" README.md`). The tool is not a project dependency and is not run in CI; review its licence and maintenance before adding it to the workflow.
