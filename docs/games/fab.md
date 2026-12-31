# Flesh and Blood

Module: `src/games/fab/` (`index.ts`, `sync.ts`, `rules.ts`, `fabrary.ts`). Game id: `fab`.

## Data source

- The community dataset **the-fab-cube/flesh-and-blood-cards** (`https://github.com/the-fab-cube/flesh-and-blood-cards`), file `json/english/card.json` from `raw.githubusercontent.com` (about 23 MB, 4,965 cards at the time of writing, one entry per name and pitch).
- The version is the SHA of the commit that last changed the file, read with one `api.github.com` call (unauthenticated: 60 requests per hour per IP). If that call fails, the `develop` branch is used without a version.
- Terms (checked December 2026, recorded in `sync.ts`): the repository has no licence file; its README says to "feel free to clone or fork the repo and generally use it for whatever projects you like". The card text and art belong to Legend Story Studios. Pictures are not copied: each card links to the large `.webp` the dataset gives.

### Mapping

- `id` is the name plus the pitch colour (`Wounded Bull (red)`), because each pitch has its own copy limit; a card without a pitch uses its bare name.
- Kept: every card except tokens, events, macros, demi-heroes and placeholders.
- A hero gets `heroAge` Young or Adult; the format of the deck decides which can be chosen.

## Rarities

Not tracked.

## Deck rules

Two rulesets, chosen per deck (`rules.ts` holds the constants):

| Ruleset             | Hero  | Deck        | Pool (deck + arena) | Copies |
| ------------------- | ----- | ----------- | ------------------- | ------ |
| Classic Constructed | adult | at least 60 | at most 80          | 3      |
| Silver Age          | young | exactly 40  | at most 55          | 2      |

Sections: Hero (1), Deck, and Equipment & weapons (arena). One hero, only in the Hero section, of the kind the format uses; deck and arena cards together stay within the pool limit.

Not checked: banlists, and Silver Age's common/rare-only restriction (rarity is not part of the data).

## Import and export

- **FaBrary text list** (`.txt`).
- **Text list** (`.txt`).

## Filters

Type (primary), Class, Talent, Pitch, Cost, Power and Defense (the last three are text).

## Known limitations

No banlist; cards without a picture show their name.

## Tests

`src/games/fab/fab.test.ts`. Run it with `npx vitest run src/games/fab`.

## Tile

The home tile is `public/games/fab.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
