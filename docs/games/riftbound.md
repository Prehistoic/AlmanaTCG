# Riftbound

Module: `src/games/riftbound/`. Game id: `riftbound`.

## Data source

- **RiftHunt**: `https://api.rifthunt.com` (documented at `https://rifthunt.com/api/`). It replaces Riftcodex, which stopped at the Vendetta set.
- Terms (checked 2027-01, recorded in `sync.ts`): free for any use, no key or account; it asks for bursts under about 10 requests per second and at most one bulk download a day. It is a fan project; Riftbound and the card art belong to Riot Games and the app is unofficial. The API is community run, so every payload is validated.
- Strategy: `GET /bulk/cards` returns every printing in one file (about 300 KB compressed), downloaded only when the user syncs. The version check is `GET /bulk-data` (the card and set counts).

### Mapping

- Every printing is its own record, flagged by `variant` and with a parenthesised suffix on the name ("(Alternate Art)", "(Metal)", "(Heartsteel Overnumbered)", ...), and the same name in each set it was reprinted in. The trailing parenthesis is stripped and the printings collapse to one card by name, preferring the `base` variant. Tokens are skipped.
- A dual-domain card keeps both domains in `attrs.domain`.
- The rules text has `:rb_*:` symbols, shown as `(1)`, `(Fury)`, `(Any)`, `(Might)` and `(Exhaust)`.
- Pictures: a PNG on Riot's CDN is requested through Sanity's image pipeline as a 400 px JPEG (WebKitGTK shows it); the original is the fallback. Pictures on other hosts are used as they are.
- Card names changed from Riftcodex's `Name - Title` to RiftHunt's `Name, Title`, so decks and text lists made from the old data no longer match.

## Rarities

Not tracked.

## Deck rules

| Section      | Size        |
| ------------ | ----------- |
| Legend       | exactly 1   |
| Champion     | exactly 1   |
| Main Deck    | at least 39 |
| Rune Deck    | exactly 12  |
| Battlefields | exactly 3   |
| Sideboard    | 0 to 8      |

Three copies. `rules.ts` adds: each kind of card in its own section (only a Legend in the Legend section, only runes in the Rune Deck, only battlefields in the Battlefields section, and none of them in the main deck or the sideboard); one Champion Legend, only in the Legend section; domain identity (every main-deck card and rune is of the Legend's domains; Colorless goes anywhere); the Chosen Champion in its own Champion section, next to the Legend: a Champion unit with the same main name as the Legend (the text before the comma: "Kennen" for "Kennen, Heart of the Tempest"); it counts as the 40th card of the deck, so the main deck needs 39, and it counts for the three copies like any other card; the domains of the Legend apply to it too; signature cards belong to the Legend's champion, at most three in all.

Not checked: the app allows each battlefield once. A Champion goes in its section by dragging it there; a click on the results adds it to the main deck.

## Import and export

Text list (`.txt`), with the headers `Legend:`, `Champion:`, `MainDeck:`, `Battlefields:`, `Runes:` and `Sideboard:` followed by `<count> <card name>` lines, as players share them. The import ignores spaces and case in the headers ("Main Deck" works too) and puts the cards that come before any header in the default section of the card; the export writes the same headers.

## Filters

Type (primary), Domain, Energy (text) and Might (text).

## Known limitations

Community API: it may change; the sync fails loudly.

## Tests

`src/games/riftbound/riftbound.test.ts`. Run it with `npx vitest run src/games/riftbound`.

## Tile

The home tile is `public/games/riftbound.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
