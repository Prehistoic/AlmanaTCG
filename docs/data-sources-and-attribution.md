# Data sources and attribution

AlmanaTCG is an unofficial fan tool. It is not affiliated with or endorsed by any publisher. The card names, texts and pictures belong to their owners; the app downloads them from the sources below and does not redistribute them. This page lists what each source says about its use, as recorded when the game module was written; the page of the game and the header comment of its `sync.ts` have the details and the date.

The project has no `LICENSE` file yet: the licence is the maintainer's decision.

| Game                 | Source                                      | Terms recorded in the code                                                                                                   |
| -------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Yu-Gi-Oh!            | YGOPRODeck API v7                           | Not recorded.                                                                                                                |
| Disney Lorcana       | Lorcast API v0                              | Free without a key; Ravensburger's Community Code Policy; may not be charged for; about 10 requests per second at most.      |
| Marvel Champions     | MarvelCDB public API                        | Public; no licence or rate limit published; artwork belongs to Fantasy Flight Games.                                         |
| Magic: The Gathering | Scryfall API and bulk files                 | Free without a key; 50 to 100 ms between requests; may not be paywalled or repackaged; images may not be cropped or altered. |
| Digimon Card Game    | digimoncard.io public API                   | Public without a key; 15 requests per window; fan database.                                                                  |
| Star Wars: Unlimited | SWU API                                     | No licence or terms published; 2000 requests per minute.                                                                     |
| Flesh and Blood      | the-fab-cube/flesh-and-blood-cards (GitHub) | No licence file; the README allows use "for whatever projects you like"; art belongs to Legend Story Studios.                |
| Riftbound            | Riftcodex API                               | No terms or limits published; fan project; art belongs to Riot Games.                                                        |
| Pokémon TCG          | PokemonTCG/pokemon-tcg-data (GitHub)        | MIT licence; images from images.pokemontcg.io and images.scrydex.com.                                                        |
| One Piece Card Game  | OPTCG Records API                           | MIT-licensed source; 120 requests per minute; text and pictures come from Bandai.                                            |

## Card images

Pictures are loaded from the sources' own servers (or from the CDNs they point to) and are not stored in the repository. The home tiles in `public/games/` are the project's own artwork.

## Trademarks

Yu-Gi-Oh!, Disney Lorcana, Marvel Champions, Magic: The Gathering, Digimon, Star Wars: Unlimited, Flesh and Blood, Riftbound, Pokémon and One Piece Card Game are trademarks of their respective owners.
