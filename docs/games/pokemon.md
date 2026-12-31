# Pokémon TCG

Module: `src/games/pokemon/` (`index.ts`, `sync.ts`, `rules.ts`, `ptcgl.ts`). Game id: `pokemon`.

## Data source

- The community dataset **pokemon-tcg-data** (`https://github.com/PokemonTCG/pokemon-tcg-data`, MIT licence), read from `raw.githubusercontent.com` on the master branch: `sets/en.json` and `cards/en/<set id>.json`. It is the data behind the Pokémon TCG API.
- Why not `api.pokemontcg.io`: the API is rate-limited and answered 502/500 for the first page when the module was written. The dataset needs no key and no pagination: 1 + 177 small requests for about 26 MB, once, then cached. No key is used anywhere.
- Pokémon and its card art are trademarks and copyrights of Nintendo, Creatures, GAME FREAK and The Pokémon Company; the app is unofficial. Pictures come from `images.pokemontcg.io` and `images.scrydex.com`, which the dataset links to.
- The version check downloads only the sets file; a full sync runs at most four requests at a time, only when the version changed.

### Mapping

- Every printing is its own card: `id` is the printing id (`sv1-189`), `name` the plain name and `variant` the code Pokémon TCG Live shows (`SVI 189`).
- A deck is limited per card name across printings, expressed by `limitKey`: the lower-cased name, with a "(kind)" suffix when different kinds share a name (a Pokémon and a Trainer "Erika's Jigglypuff", a basic and a special "Darkness Energy").
- Every printing is reachable by its set code and number (`externalIds.ptcgl`). A list that gives only a name gets the representative printing: the newest regular printing in a Standard-legal set; secret-rare art is not preferred.
- Pictures are PNG (`images.small`, with the large one as fallback).

## Rarities

Not tracked.

## Deck rules

| Section | Size       |
| ------- | ---------- |
| Main    | exactly 60 |

Four copies per name (unlimited basic Energy). `rules.ts` adds: at least one Basic Pokémon; at most one ACE SPEC card in the whole deck; at most one Radiant Pokémon in the whole deck.

Not checked: format legality (Standard or Expanded rotation and ban lists change too often to hard-code).

## Import and export

- **Pokémon TCG Live** (`.txt`): `4 Card Name SET 123` lines under Pokémon, Trainer and Energy headers.
- **Plain text** (`.txt`).

## Filters

Type (primary) and Energy type (one of the 11 types).

## Known limitations

- The same name in different sets shares one limit, as in the game.
- No format legality check.

## Tests

`src/games/pokemon/pokemon.test.ts`. Run it with `npx vitest run src/games/pokemon`.

## Tile

The home tile is `public/games/pokemon.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
