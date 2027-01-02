# Games

One page per game, all with the same sections: data source, mapping, rarities, deck rules, import and export, filters, known limitations, tests and tile.

| Game                 | Data source          | Rarity tracked | Page                                  |
| -------------------- | -------------------- | -------------- | ------------------------------------- |
| Yu-Gi-Oh!            | YGOPRODeck           | yes            | [yugioh](yugioh.md)                   |
| Disney Lorcana       | Lorcast              | no             | [lorcana](lorcana.md)                 |
| Marvel Champions     | MarvelCDB            | no             | [marvelchampions](marvelchampions.md) |
| Magic: The Gathering | Scryfall             | no             | [mtg](mtg.md)                         |
| Digimon Card Game    | digimoncard.io       | no             | [digimon](digimon.md)                 |
| Star Wars: Unlimited | SWU API              | yes            | [swu](swu.md)                         |
| Flesh and Blood      | the-fab-cube dataset | no             | [fab](fab.md)                         |
| Riftbound            | RiftHunt             | no             | [riftbound](riftbound.md)             |
| Pokémon TCG          | pokemon-tcg-data     | no             | [pokemon](pokemon.md)                 |
| One Piece Card Game  | OPTCG Records        | no             | [onepiece](onepiece.md)               |
| Cardfight!! Vanguard | none yet             | n/a            | see below                             |

## Cardfight!! Vanguard

Shown as "coming soon" on the home screen (`src/games/registry.ts`, tile `public/games/vanguard-soon.svg`). No card data source has been adopted. The unofficial vanguardcard.io JSON API exists, but it is unversioned and publishes no terms or licence, so building on it is the maintainer's decision. The module also needs its deck rules, formats and tests; see [Adding a game](../development.md#adding-a-game).

## Page template

Copy an existing page and keep its headings. Fill every section from the code, and write what is not checked or not known rather than leaving it out.
