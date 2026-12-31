# Marvel Champions: The Card Game

Module: `src/games/marvelchampions/`. Game id: `marvelchampions`.

## Data source

- **MarvelCDB** public API: `https://marvelcdb.com/api/public/cards/` (every card, about 3 MB, one request per sync) and `https://marvelcdb.com/api/public/packs/` (a small list used as the database version).
- Terms (checked December 2026, recorded in `sync.ts`): the API is public and open to browsers; no rate limit, licence or hot-linking policy is documented. The information and artwork are copyrighted by Fantasy Flight Games and the site is not affiliated with them. The app makes one bulk request per sync, sends no credentials, loads card pictures from marvelcdb.com at the path the API gives (it does not copy them) and credits MarvelCDB.

### Mapping

- Kept: the player cards one builds a deck with (hero identity, ally, event, resource, support, upgrade, player side scheme) from the core, hero and aspect sets. Encounter, modular, leader, villain, special hero and campaign sets are left out.
- The alter-ego side of an identity is folded into the hero card; its code stays resolvable.
- `id` is the MarvelCDB `code` of the original printing. Reprints (`duplicate_of_code`) merge into the original and their codes go to `externalIds.marvelcdb`.
- Different cards that share a name (an ally named like a hero, the four "Wakanda Forever!" variants) stay separate with a distinct display name.
- Text is stripped of markup because the app shows plain text.

## Rarities

Not tracked.

## Deck rules

| Section | Size      |
| ------- | --------- |
| Hero    | exactly 1 |
| Deck    | 40 to 50  |

Three copies by default; a card with another limit carries its own `copyLimit`. `rules.ts` adds: one hero identity, only in the Hero section; all the hero's signature cards in their printed quantity; no card of another hero's set; at most one aspect besides basic cards (more when the hero says so).

Not checked: heroes with special deck options (such as Cyclops' X-Men allies) skip the aspect rule, and permanent cards count towards the deck size.

## Import and export

- **MarvelCDB JSON** (`.json`).
- **MarvelCDB text** (`.txt`): the "Text" export of MarvelCDB, with the deck name and hero before a `Packs:` line, then plural section headers and `2x Card (Pack)` lines.

## Filters

Type (primary), Aspect, Cost (text) and Pack.

## Known limitations

No licence is published for the data; see the terms above.

## Tests

`src/games/marvelchampions/marvelchampions.test.ts`. Run it with `npx vitest run src/games/marvelchampions`.

## Tile

The home tile is `public/games/marvelchampions.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
