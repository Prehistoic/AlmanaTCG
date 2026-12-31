# Yu-Gi-Oh!

Module: `src/games/yugioh/` (`index.ts`, `sync.ts`, `ydk.ts`, `ydke.ts`). Game id: `yugioh`.

## Data source

- **YGOPRODeck** API v7: `https://db.ygoprodeck.com/api/v7/cardinfo.php` (the whole card list in one request) and `https://db.ygoprodeck.com/api/v7/checkDBVer.php` (the database version, used to detect updates).
- Terms, rate limits and licence: not recorded in the code. Check the YGOPRODeck API guidelines before changing how often the app calls it. A sync is one bulk request, never one per card.
- Update frequency: when the game is reopened the version is checked (at most every 10 minutes); the cards are downloaded again only when it changed, or when you press "Update cards".

### Mapping

`toCard` in `sync.ts` turns an API record into a `Card`:

- `id` and `name` are the card name; one card has one entry whatever the number of printings.
- `category` is `Spell`, `Trap` or `Monster` (from `frameType`); `skill` and `token` frames are skipped.
- `typeLine` is the human readable type; `subtypes` are its words (`Pendulum Tuner Effect Monster` gives Pendulum, Tuner, Effect).
- `attrs` holds `category`, `race` (Type), `attribute` and `level` (the level, rank or link value).
- `externalIds.passcode` holds the passcodes of every artwork of the card, which YDK and YDKE use.
- `section` is `extra` for Fusion, Synchro, Xyz and Link frames, else `main`.
- The picture is the small image from the API, or the one built from the passcode.

## Rarities

Tracked. 15 codes, lowest first: C, SFR, R, PR, SR, GLR, UR, SCR, CR, PLSR, QCSR, STR, UTR, GR, GMR (names and colours in `rarities`). The default target is `C`. Old codes are mapped on load: `SP` becomes `C` and `PSCR` becomes `SCR` (`legacyRarities`).

## Deck rules

| Section | Size     |
| ------- | -------- |
| Main    | 40 to 60 |
| Extra   | 0 to 15  |
| Side    | 0 to 15  |

Three copies of a card (`copyLimit`), counted across the three sections. Shift-click adds to the side deck. Not checked: the forbidden and limited list.

## Import and export

- **YDK** (`.ydk`): `#main`, `#extra` and `!side` markers followed by one passcode per line, one line per copy.
- **YDKE** (`.ydke`): a `ydke://main!extra!side!` link; each part is the base64 of little-endian 32-bit passcodes. Paste it in the import box, or copy one from Export.
- **Text list** (`.txt`): `3x Card Name` lines with optional `Main:` or `Extra:` headers.

```
Main:
3x Ash Blossom & Joyous Spring
2x Called by the Grave
Extra:
1x Accesscode Talker
```

## Filters

Category (primary), Attribute, Type (the monster race, spell or trap kind), and Level / Rank (text).

## Known limitations

- No banlist.
- One card per name: the rarity of a printing is chosen in the collection, not in the deck.
- The picture comes from the API; a card without one shows its name.

## Tests

`src/games/formats.test.ts`, `src/games/import.test.ts` and `src/games/importExample.test.ts` cover the YDK, YDKE and text formats with Yu-Gi-Oh! data; `src/games/registry.test.ts` checks the module contract. There are no fixture files: the tests build their cards in code, with no network.

## Tile

The home tile is `public/games/yugioh.svg`: a dark radial-gradient background and a gold gradient emblem. Copy an existing tile when you change it; other colour schemes are not used.
