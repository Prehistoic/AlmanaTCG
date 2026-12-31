# Digimon Card Game

Module: `src/games/digimon/`. Game id: `digimon`.

## Data source

- **digimoncard.io** public API: `https://digimoncard.io/api-public`.
- Terms (checked 2026-12, recorded in `sync.ts`): public, no key. The documentation page sits behind a Cloudflare challenge, so only what the API reports could be verified: responses carry `x-ratelimit-limit: 15` (15 requests per window). The data comes from a fan database; Digimon is a Bandai trademark and the app is unofficial.
- Strategy: one request, `GET /api-public/search?series=Digimon Card Game&sort=name`, returns every card (about 4.7k entries, 4.6 MB). `GET /api-public/getAllCards` (names and numbers only, about 200 KB) is the cheap version: the number of cards and a checksum of their numbers.

### Mapping

- `id` is the card number, because the game limits copies per number and reprints of a name each have their own number. A name shared by several numbers gets the number appended in brackets in lists.
- Parallel and alternate-art printings share the number of the card they reprint and are not listed separately.
- Pictures: the API has no image field, so the official card list of Bandai (`world.digimoncard.com/images/cardlist/card/<number>.png`) is used. BD promotional cards have no picture there and are left without one.

## Rarities

Not tracked.

## Deck rules

| Section  | Size       |
| -------- | ---------- |
| Digi-Egg | 0 to 5     |
| Main     | exactly 50 |

Four copies per card number (50 for cards whose rules say so). `rules.ts` adds: the Digi-Egg deck holds only Digi-Egg cards and the main deck none; cards that share a limit with another number ("no more than 4 total copies of this and [P-009]") count together.

Not checked: the banned and restricted list (not in the data).

## Import and export

Text list (`.txt`): `4 Agumon BT1-010` lines as exported by deck sites. Comment and `Exported from ...` lines are ignored, `// Digi-Egg Deck` style lines switch the section, and a card is found by its number first, then by its name (a name shared by several numbers gives the oldest card).

## Filters

Type (primary), Color, Level (text), Play cost (text).

## Known limitations

- 15 requests per window: the app makes one request per sync.
- A few cards have no picture.

## Tests

`src/games/digimon/digimon.test.ts`. Run it with `npx vitest run src/games/digimon`.

## Tile

The home tile is `public/games/digimon.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
