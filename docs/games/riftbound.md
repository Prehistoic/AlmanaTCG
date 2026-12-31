# Riftbound

Module: `src/games/riftbound/`. Game id: `riftbound`.

## Data source

- **Riftcodex**: `https://api.riftcodex.com` (OpenAPI document at `/openapi.json`, version 0.2.0 when checked).
- Terms (checked 2026-12, recorded in `sync.ts`): free, no key or account; no terms of use or rate limits are published. It is a fan project; Riftbound and the card art belong to Riot Games and the app is unofficial. The API is community run and versioned 0.x, so every payload is validated.
- Strategy: `GET /cards?size=100&page=n` (100 is the maximum), about 15 requests for about 1,450 printings, fetched a few at a time with a short pause between batches. The version check is `GET /sets`.

### Mapping

- Every printing is its own record, with a suffix for variants ("(Alternate Art)", "(Overnumbered)", "(Signature)", "(Metal)") and the same name in each set it was reprinted in. They collapse to one card by name, preferring the plain printing. Tokens are skipped.
- A dual-domain card keeps both domains in `attrs.domain`.
- Pictures: the PNG on Riot's CDN is requested through Sanity's image pipeline as a 400 px JPEG (WebKitGTK shows it); the original PNG is the fallback.

## Rarities

Not tracked.

## Deck rules

| Section      | Size        |
| ------------ | ----------- |
| Legend       | exactly 1   |
| Main Deck    | at least 40 |
| Rune Deck    | exactly 12  |
| Battlefields | exactly 3   |
| Sideboard    | 0 to 8      |

Three copies. `rules.ts` adds: one Champion Legend, only in the Legend section; domain identity (every main-deck card and rune is of the Legend's domains; Colorless goes anywhere); a Chosen Champion (at least one Champion unit sharing a tag with the Legend); signature cards belong to the Legend's champion, at most three in all.

Not checked: how the Chosen Champion is set aside at the start of a game; the app allows each battlefield once.

## Import and export

Text list (`.txt`).

## Filters

Type (primary), Domain, Energy (text) and Might (text).

## Known limitations

Community API at version 0.x: it may change; the sync fails loudly.

## Tests

`src/games/riftbound/riftbound.test.ts`. Run it with `npx vitest run src/games/riftbound`.

## Tile

The home tile is `public/games/riftbound.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
