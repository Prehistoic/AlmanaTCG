# One Piece Card Game

Module: `src/games/onepiece/`. Game id: `onepiece`.

## Data source

- The public JSON API of **OPTCG Records**: `https://optcgrecords.com/api/cards` (source: `https://github.com/BileulDevs/OPTCG-Records`, MIT licence), an unofficial fan database.
- Terms (checked 2026-12, recorded in `sync.ts`): read-only, no key or sign-up, open CORS, 120 requests per minute per IP (documented in `docs/api.md` of that repository). The card text and pictures come from Bandai's official card list; the One Piece Card Game is a Bandai trademark and the app is unofficial.
- Strategy: `GET /api/cards?variant=none&limit=100&page=N` lists base prints only, one per card number (about 3.3k), about 34 requests per sync. The version is the number of cards (`meta.total`) with a data revision, read with one tiny request. A page cap stops a faulty total from looping forever.

### Mapping

- Alternate arts and reprints share the number of the card they reprint and are not listed; `id` is the card number.
- Kept: Leaders, Characters, Events and Stages. DON!! cards (a separate fixed deck) and trophies are skipped.
- Pictures: the official list sends `cross-origin-resource-policy: same-site`, so a webview refuses it. OPTCG Records serves the same pictures as WebP files named after the card number; those come first, and the official PNG is the fallback.

## Rarities

Not tracked: rarity belongs to the print, not to the card number.

## Deck rules

| Section   | Size       |
| --------- | ---------- |
| Leader    | exactly 1  |
| Main deck | exactly 50 |

Four copies per card number. `rules.ts` adds: the Leader section holds only a Leader and the main deck none; every card of the main deck shares at least one colour with the Leader.

Not checked: banned and restricted cards, banned pairs, rotation, and cards that name another Leader in their text.

## Import and export

Text list (`.txt`): `4xOP01-006`, `4 Otama OP01-006` or `4 Otama`. A card is found by its number first, then by its name; a Leader goes to the Leader section and the others to the main deck, whatever headers say.

## Filters

Type (primary), Color, Cost (text), Power (text).

## Known limitations

No ban data; the community API may change.

## Tests

`src/games/onepiece/onepiece.test.ts`. Run it with `npx vitest run src/games/onepiece`.

## Tile

The home tile is `public/games/onepiece.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
