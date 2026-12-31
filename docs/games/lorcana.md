# Disney Lorcana

Module: `src/games/lorcana/`. Game id: `lorcana`.

## Data source

- **Lorcast**, API v0: `https://api.lorcast.com/v0`.
- Terms (checked 2026-12, recorded in `sync.ts`): free to use without a key; Lorcast uses Disney Lorcana trademarks and copyrights under Ravensburger's Community Code Policy, may not be charged for, and is not endorsed by Disney or Ravensburger. The API is a beta ("subject to breaking changes"), so every payload is validated and anything unexpected fails the sync instead of corrupting the cache.
- Rate limit: about 10 requests per second at most; the code waits 100 ms between requests. Images live on `*.lorcast.io`, which has no limit.
- Strategy: `GET /sets` (the cheap version check), then `GET /sets/{code}/cards` once per set, oldest first.

### Mapping

- The same card appears in several printings (reprints, promos); they share a name and version, which is how the game identifies a card, so they collapse to one entry (the oldest printing).
- Cards without an ink (Illumineer's Quest cards) cannot go in a deck and are skipped.
- A dual-ink card keeps both inks in `attrs.ink`, separated by a fixed separator.
- Pictures: Lorcast serves only AVIF, which WebKitGTK (Linux) cannot show, so the JPEG from TCGplayer's image CDN comes first and the AVIF is the fallback. TCGplayer publishes no hotlinking terms for that CDN.

## Rarities

Not tracked: the collection counts quantities only.

## Deck rules

| Section | Size        |
| ------- | ----------- |
| Main    | at least 60 |

Four copies of a card. `rules.ts` adds: a deck uses at most two inks (a dual-ink card counts for both).

## Import and export

Text list only (`.txt`): `4x Card Name` lines.

## Filters

Type (primary), Ink, Cost (text) and Inkwell.

## Known limitations

- The Lorcast API is a beta and may change; the sync fails loudly rather than storing bad data.
- The ink rule counts the inks of the cards; set legality is not checked.

## Tests

`src/games/lorcana/lorcana.test.ts` (rules and formats), `sync.test.ts` (mapping of API records) and `filters.test.ts` (filters). Run them with `npx vitest run src/games/lorcana`.

## Tile

The home tile is `public/games/lorcana.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
