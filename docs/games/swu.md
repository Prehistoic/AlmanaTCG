# Star Wars: Unlimited

Module: `src/games/swu/`. Game id: `swu`.

## Data source

- **SWU API**: `https://api.swuapi.com` (documentation at `https://api.swuapi.com/docs`). It replaces SWU-DB's API, which sent no `Access-Control-Allow-Origin` header, so the browser engine of the app blocked every request.
- Terms (checked 2026-12, recorded in `sync.ts`): no key or sign-up for the card endpoints; the site publishes no licence or terms of use; the only limit is 2000 requests per minute. Star Wars: Unlimited is a trademark of Fantasy Flight Games / Lucasfilm; the app is unofficial and credits SWU API.
- Strategy: `GET /sets` (the version), then `GET /cards?limit=500&since=<epoch>` and `&after=<next_cursor>` until a page has no `next_cursor`. About 25 requests, never one per card. The API has no filter for the printing, so about 11,000 records (about 27 MB) are downloaded and reduced to a few fields as each page arrives.

### Mapping

- Only `variant_type` "Standard" printings become cards. Printings with the same name and subtitle collapse to the oldest one. Other printings link to their standard printing (`variant_of_uuid`) and their collector number resolves to the card, so a SWUDB deck that names a hyperspace card still imports.
- Tokens are skipped.
- Pictures are PNG files on the game's CDN; there is no JPEG fallback.

## Rarities

Tracked: C Common, U Uncommon, R Rare, L Legendary and S Special, in that order; default target `C`. The rarity of a printing is chosen in the collection, not in the deck.

## Deck rules

| Section   | Size        |
| --------- | ----------- |
| Leader    | exactly 1   |
| Base      | exactly 1   |
| Deck      | at least 50 |
| Sideboard | 0 to 10     |

Three copies. `rules.ts` adds: the Leader section holds leaders and the Base section bases; leaders and bases are not in the deck or the sideboard. Not checked: aspect penalties are legal to build with; the Twin Suns format (two leaders, 80 cards) is not supported.

## Import and export

- **SWUDB JSON** (`.json`).
- **Text list** (`.txt`): `3x Card Name | Subtitle` lines as SWUDB and Melee write them, optionally under `Leader`, `Base`, `Deck` and `Sideboard` headers. A title without subtitle resolves when only one card has that name.

## Filters

Type (primary), Aspect, Cost (text).

## Known limitations

No licence or terms are published for the API; the card list is large the first time.

## Tests

`src/games/swu/swu.test.ts`. Run it with `npx vitest run src/games/swu`.

## Tile

The home tile is `public/games/swu.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
