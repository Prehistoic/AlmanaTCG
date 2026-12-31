# Magic: The Gathering

Module: `src/games/mtg/`. Game id: `mtg`.

## Data source

- **Scryfall**: `https://api.scryfall.com` and the bulk files on `https://data.scryfall.io`.
- Terms (checked 2026-12, recorded in `sync.ts`): free to use without a key. Requests must send an `Accept` header and wait 50 to 100 ms between requests to `api.scryfall.com` (about 10 per second); excess requests get HTTP 429 and repeated abuse a ban. The data may not be paywalled or repackaged and card images may not be cropped or altered. Magic: The Gathering is a trademark of Wizards of the Coast; the app is unofficial.
- Strategy: `GET /bulk-data` (the version) lists the daily bulk files. The `oracle_cards` file (one entry per card name, about 25 MB gzipped) is streamed through a decompressor and parsed line by line, keeping only the fields the app needs. A webview without `DecompressionStream` falls back to paging through `/cards/search` (about 200 requests, 100 ms apart).

### Mapping

- Tokens, emblems, art cards, Vanguard, Planechase and Archenemy cards and the "host" and "augment" cards of the Unstable sets are skipped.
- Paper, Magic Online and Arena-only cards are kept.
- A multi-faced card is named `Front // Back`; its lower-cased front name is an external id, so lists that name only the front face still match.
- The picture is the "normal" JPEG (the front face for multi-faced cards), with the "small" one as fallback.

## Rarities

Not tracked.

## Deck rules

Two rulesets, chosen per deck:

| Ruleset     | Sections                            | Copies |
| ----------- | ----------------------------------- | ------ |
| Constructed | Main at least 60, Sideboard 0 to 15 | 4      |
| Commander   | Commander 1 to 2, Main 98 to 99     | 1      |

Basic lands and cards whose rules say "A deck can have any number of cards named ..." or "up to nine cards named ..." carry their own `copyLimit` (read from the card text in `rules.ts`). Not checked: format legality and banlists.

## Import and export

**MTG Arena / MTGO text** (`.txt`): `4 Card Name` lines. The export writes `Commander`, `Deck` and `Sideboard` blocks separated by a blank line; the import reads those headers, `SB:` prefixes, and a blank line after at least 60 main-deck cards starts the sideboard.

## Filters

Type (primary), Mana value (text), Color.

## Known limitations

- The bulk file is large the first time; later syncs happen only when Scryfall publishes a new one.
- No legality or banlist checks.

## Tests

`src/games/mtg/mtg.test.ts`. Run it with `npx vitest run src/games/mtg`.

## Tile

The home tile is `public/games/mtg.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
