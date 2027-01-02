<p align="center">
  <img src="public/logo.svg" alt="AlmanaTCG logo" width="96" />
</p>

<h1 align="center">AlmanaTCG</h1>

AlmanaTCG is a desktop app to build decks for several trading card games, keep track of the cards you own (with their rarity where it matters), and see what you still need to buy.

It runs on Windows and Linux. The current version is in the [changelog](CHANGELOG.md) and on the [releases page](https://github.com/Prehistoic/AlmanaTCG/releases). It is an unofficial fan tool, not affiliated with any publisher.

## What it does

- **Decks and Deck Builder**: decks organised in groups, with a builder that checks the rules of the game.
- **Import and export**: deck lists in the formats of each game, and all decks in one ZIP.
- **Collection**: the cards you own, per rarity where the game has it, with a target rarity per card; CSV import and export.
- **Buy list**: what is missing, what is below the target rarity and what is in surplus, for all your decks, any N of them, or N per group; CSV export.
- **Backup**: export and restore all your data as a JSON file.

The screens are described in the [user guide](docs/user-guide.md).

## Supported games

| Game                                              | Card data from       | Rarity tracked |
| ------------------------------------------------- | -------------------- | -------------- |
| [Yu-Gi-Oh!](docs/games/yugioh.md)                 | YGOPRODeck           | yes            |
| [Disney Lorcana](docs/games/lorcana.md)           | Lorcast              | no             |
| [Marvel Champions](docs/games/marvelchampions.md) | MarvelCDB            | no             |
| [Magic: The Gathering](docs/games/mtg.md)         | Scryfall             | no             |
| [Digimon Card Game](docs/games/digimon.md)        | digimoncard.io       | no             |
| [Star Wars: Unlimited](docs/games/swu.md)         | SWU API              | yes            |
| [Flesh and Blood](docs/games/fab.md)              | the-fab-cube dataset | no             |
| [Riftbound](docs/games/riftbound.md)              | RiftHunt             | no             |
| [Pokémon TCG](docs/games/pokemon.md)              | pokemon-tcg-data     | no             |
| [One Piece Card Game](docs/games/onepiece.md)     | OPTCG Records        | no             |
| Cardfight!! Vanguard                              | coming soon          |                |

Games without a tracked rarity count quantities only. See [data sources and attribution](docs/data-sources-and-attribution.md).

## Install

Download the latest build from the [releases page](https://github.com/Prehistoic/AlmanaTCG/releases).

- **Windows**: run the `*-setup.exe` installer. It is not code-signed, so Windows SmartScreen may warn on first run: choose "More info", then "Run anyway".
- **Linux**: `chmod +x AlmanaTCG_*.AppImage && ./AlmanaTCG_*.AppImage`, or install the `.deb` (`sudo apt install ./AlmanaTCG_*.deb`) or the `.rpm` (`sudo dnf install ./AlmanaTCG-*.rpm`). Runtime dependencies: `webkit2gtk-4.1` and `gtk3`, installed automatically with the `.deb` and `.rpm`; the AppImage needs them on the system, and FUSE 2 to run.

## Updates

The app checks for a new version on startup (and from About, "Check for updates"), offers it and restarts after installing it. Only the Windows installer and the Linux AppImage update themselves; for the `.deb` and `.rpm`, download the new release. Your data is kept, and the app backs it up before every update. Details: [updates and installation](docs/updates-and-installation.md).

## Your data

Decks, groups, collection and settings are stored in a SQLite file in the app's data folder, outside the install directory. Card databases are downloaded the first time you open a game and cached. To back up or move your data, use "Export backup" and "Restore backup…" in the menu. Details: [data and storage](docs/data-and-storage.md).

## Contributing and developing

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the [developer documentation](docs/README.md).

## More

- [Changelog](CHANGELOG.md)
- [Troubleshooting and FAQ](docs/troubleshooting.md)
- [Report a problem or suggest something](https://github.com/Prehistoic/AlmanaTCG/issues)
- [Security policy](SECURITY.md)
- Licence: not chosen yet (the maintainer's decision).
