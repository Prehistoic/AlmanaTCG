# Changelog

All notable user-visible changes are listed here. Releases are published automatically from `main`
(see `.github/workflows/ci.yml`) with exactly the version of the `release/<version>` branch; their
notes are generated from the merged pull requests.

## Unreleased

## 1.4.1 - 2027-01-02

- Riftbound: the text import reads `Rune Pool:` as the Rune Deck. Until now this header was not recognised, so the runes that followed it ended up in the Battlefields section.

- Riftbound: every battlefield is now shown sideways (landscape) in search results, decks, thumbnails and dialogs. Some battlefields, such as Minefield and Emperor's Dais, have their picture stored upright with the art turned a quarter turn, so they showed up vertical and unreadable.

## 1.4.0 - 2027-01-02

- Riftbound: the sideboard holds up to 10 cards, not 8, as in the tournament rules since July 2026.

- Deck Builder (all games): the card information dialog has an "Add copies" button. It fills the search box with the name of the card (and clears the filters), closes the dialog and puts the focus in the search box, so another copy is one click away.

- Riftbound: the text import reads the lists players share, with the headers `Legend:`, `Champion:`, `MainDeck:`, `Battlefields:`, `Runes:` and `Sideboard:`. Until now `MainDeck:` was not recognised and the cards that followed ended up in the wrong section. Headers are read without spaces or case in every game, and the Riftbound export writes the same headers.

- Riftbound: the Chosen Champion has its own "Champion" box, next to the Legend. It takes exactly one Champion unit with the same main name as the Legend (a Kennen card for "Kennen, Heart of the Tempest"); it counts as the 40th card, so the main deck needs 39 cards. The deck no longer asks for a Chosen Champion in the main deck. A Riftbound deck saved before keeps its cards but has an empty Champion box, which shows as an error until one is chosen.

## 1.3.1 - 2027-01-02

- Riftbound: the deck builder now reports a card in the wrong section: a card that is not a Legend in the Legend section, a card that is not a rune in the Rune Deck, a card that is not a battlefield in the Battlefields section, or a Legend, rune or battlefield in the main deck or the sideboard. Dragging a card onto any section was already allowed, but only some of these cases showed an error, by chance.

- Deck Builder (all games): a left click on a card in the deck no longer adds a copy. It opens a dialog with a bigger picture and the same information as the preview box at the bottom right (name, type, owned, target, limit and text). The dialog closes with its Close button, a click outside it or Escape. Right-click still removes a copy; clicks on the search results still add.

- Riftbound: the cards now come from RiftHunt instead of Riftcodex, which had stopped at the Vendetta set, so the newest sets (Radiance and the later ones) are included. Card names change from the "Name - Title" form to "Name, Title", so a Riftbound deck or text list made before must be rebuilt. Sync Riftbound again to get the new cards.

## 1.3.0 - 2026-12-31

- Collection and Buy list: a "Row size" choice (50% to 150%, 100% by default) in the new Settings box scales the content of the rows (picture, text, rarity badges and buttons). Each screen keeps its own value, saved between sessions.

- Buy list: a button at the end of each row (all tabs) opens the card in the Collection. If you own the card, the Collection opens on the page that holds it, scrolled to its row and highlighted; if not, the "Add cards" search is filled with the card name so you can add it right away.

- Buy list: the lists are paginated like the Collection. A new "Settings" box, the last one of the left column, has a "Cards per page" choice (25, 50, 100 or 200) that is separate from the Collection's, and a pager under each tab goes back to the first page when the tab, the search, the scenario or the page size changes. "Export CSV" still exports the whole tab.

- Buy list: in the Missing and Upgrade tabs, the "Below target" column shows a rarity badge and a count for each rarity below the target, like "To sell" in the Surplus tab, instead of a single number with a tooltip.

- Buy list: the tooltip of a card name lists the decks one per line (`Used in:` followed by `- deck`), and a long list scrolls inside the tooltip.

## 1.2.0 - 2026-12-30

- Collection: changing the search in "Add cards" scrolls the results list back to the top, so the first result (the one Enter adds) is visible. Adding a card with +1 keeps the scroll position.

- Decks: an "Export…" button, next to "Import…", saves all the decks of the current game in one ZIP file. A dialog lets you choose the groups to export (shown only when the game has groups; all checked by default, with "All" and "None" buttons; decks without a group are always exported) and one export format for every deck, and shows how many decks will be exported; the button is disabled when there are none. The decks of a group are in a folder named after the group and the other decks are at the root of the ZIP; file and folder names come from the deck and group names, made safe and unique.

- Deck Builder: a green "New deck" button, to the left of "Save", opens an empty new deck, like "+ New deck" in the Decks screen. When the displayed deck has unsaved changes, the usual "Unsaved changes" confirmation appears first.

- Collection: an "Export CSV…" button, next to "Import CSV…", saves the collection of the current game as a CSV file with the columns of the import (Card, Rarity, Quantity and Target; only Card and Quantity for games without rarities), so it can be imported again. A dialog lists the categories and, for games with rarities, the rarities as checkboxes (all checked by default, with "All" and "None" buttons) and shows how many rows will be exported; the button is disabled when none match. The filters of the Collection screen do not apply to the export.

- Collection: a red "Delete collection" button, next to "Import CSV…", removes the whole collection of the current game, with the targets of its cards, after a confirmation that shows the game and how many cards and copies will be removed. Other games are not affected, and the button is disabled when the collection is empty.

- Buy list: a new "Surplus" tab lists the cards you own more copies of than the planned decks need (the current scenario and build mode), so you can see what you could sell. For games with rarities it shows the sellable copies per rarity, lowest rarities first: the best copies are kept for the need. For games without rarities it shows the number of surplus copies. A card that is in no enabled deck counts as all surplus. "Export CSV" exports the surplus list when this tab is displayed, as `buy-list-surplus.csv`.

- Buy list: a new "copies needed" stat, to the left of "copies to buy", shows the total number of copies the planned decks need. It follows the current scenario (enabled decks and build mode).

- Buy list: "Export CSV" exports the tab that is displayed (Missing, Upgrade or Complete) with the current scenario and build mode, and the file is named after the tab, for example `buy-list-upgrade.csv`. The search box does not filter the export.

- Deck Builder: picking several colours (or aspects, domains) in the search now shows the cards that have any of them; the "only" checkbox still limits the result to cards with exactly the chosen colours.

- Collection: removing the last copy of a card also removes its target rarity, so adding the card again makes the rarity you add its target. When saved data is opened, leftover targets of cards you do not own and quantities of 0 are cleaned up (a target set for a card you do not own is removed too). The data version is unchanged: older versions still read the cleaned data.

## 1.1.2 - 2026-12-29

- Desktop app: saving to the local database no longer runs several large writes at once (card lists are several MB), which made saves slow and could time out on a database lock.

- Collection: the card list is paginated. A "Settings" box under the filters sets the number of cards per page (25, 50, 100 or 200). Adding a card shows the page that holds it.

- Dropdown lists (such as the target rarity in the Collection) open in front of the page instead of inside the scrolling box, so every option is visible without scrolling.

- Collection: the first copy of a card you add makes the rarity you added it in its target rarity, instead of the game's default (common).

- Collection CSV import: an optional "Target" column sets the target rarity of a card, in games where rarity matters. The template includes it.

- Collection: adding a card scrolls the list to its row, and the row of the card changed last is highlighted.

## 1.1.1 - 2026-12-29

- One Piece Card Game tile: the hat is gone, and the skull and crossed bones are sized like the emblems of the other games.

- One Piece Card Game tile: the straw hat skull flag in gold on a dark background, like the other games.

- Deck builder, "Add to collection": adds the deck's copies to the collection as they are, on top of what you own, instead of topping up the missing ones.

- Buy list: a group whose count is set back to the global N follows it again, and its reset button is no longer left active.

- One Piece Card Game: card pictures show (they come from OPTCG Records, as the official site refuses to be embedded). Card data is downloaded again once.

## 1.1.0 - 2026-12-29

- One Piece Card Game support (OPTCG Records card data, one Leader and 50 cards, 4 copies per card number, colours shared with the Leader, text list import and export such as `4xOP01-006`). Collection and buy list count quantities per card number, as rarity belongs to the print.
- Flesh and Blood: Constructed and Silver Age formats, chosen per deck (existing decks stay Constructed). Young heroes are now in the card index. Banned, suspended and living legend checks are gone, and so is the "Not legal in Classic Constructed" message. Card data is downloaded again once to include the young heroes.
- Cards printed sideways (battlefields, bases, planes...) are no longer cropped in search results, decks and thumbnails.
- The deck image button in the deck builder is yellow, so it stands out from the other actions.
- Deck builder: "Add to collection" adds the cards of the deck (all sections) to the collection of the game after a confirmation that shows what will be added. Only missing copies are added, copies you already own count.
- Buy list: a search field above the card list filters it as you type, with a Clear button. Card search now ignores accents as well as case ("pokemon" finds "Pokémon").
- Deck builder: previous and next buttons move to the adjacent deck of the game, in the order of the deck list; unsaved changes are warned about first.
- Buy list, "N decks per group at once": each group can have its own number of decks (0 skips it), reset to the global N, with the total shown.
- Deck groups can be reordered, by dragging the ⋮⋮ handle of a group or with its up and down buttons. The order is saved and used everywhere groups are listed.
- A deck opens in the deck builder when you click it in the deck list (Enter or Space when focused); its buttons keep their own action.
- Export options show only the name of the data format (no more "(copy)" after Pokémon TCG Live and YDKE).
- Release versions are exactly the one committed in `package.json`, `tauri.conf.json` and `Cargo.toml` (no more CI run number appended); CI checks that the three agree and that a `release/<version>` branch carries its version. The earlier `v1.0.x` builds (up to v1.0.99) all correspond to 1.0.0; versions keep increasing from there (1.1.0 > 1.0.99).
- Magic: The Gathering, Digimon Card Game, Star Wars: Unlimited, Flesh and Blood, Riftbound and Pokémon TCG support (card data, deck rules, text list import and export).
- Card pictures that cannot be loaded fall back to the other .png/.jpg extension, then to the card name. Lorcana pictures now show on Linux (JPEG source instead of AVIF). The game tiles share one look. Lorcana: free-text cost filter, no set filter. The import box shows an example deck list for each game.
- Marvel Champions: the MarvelCDB text export (deck name, hero, `Packs:` line, `2x Card (Pack)` lines) can be imported.
- Windows: cards can be dragged in the deck builder again, and files can be dropped on the import dialogs.

## 1.0.0 - 2026-12-20

- Disney Lorcana support (Lorcast card data, text-list import and export, two-ink and 60-card rules).
- Marvel Champions: The Card Game support (MarvelCDB card data and JSON/text decklists, hero, signature card and aspect rules, per-card copy limits).
- Rarity is optional per game: games without rarities only track quantities in the collection, deck builder and buy list.

## 0.2.0 - 2026-12-20

- Saving a file (backup, deck export, buy list, CSV template) opens the system save dialog, starting in the downloads folder, instead of writing into the app's working directory.
- Yu-Gi-Oh! support with an auto-updating card database (YGOPRODeck), cached locally.
- Decks organised in groups; deck builder with filters, search, shortcuts and a chosen deck image.
- Import and export of YDK, YDKE and text lists, with deck name and group chosen on import.
- Collection with per-rarity copies, target rarity per card, filters and quick add.
- Collection import from CSV, with a downloadable template.
- Buy list for all decks, any N at once or N per group, with missing and below-target copies.
- JSON backup and restore.
- Automatic updates: signed releases, a check on startup and in About, data backed up before installing and restored if the new version cannot read it.
- Saved data that cannot be read (for example written by a newer version) is left untouched and the app says so, instead of starting empty and saving over it.
- Windows installer and Linux packages (AppImage, `.deb`, `.rpm`) built and published by CI on every merge to `main`.
