# User guide

This page describes each screen. For installation and updates, read the [README](../README.md).

## Home and the game hub

The home screen shows a tile per game; games that are not implemented yet are shown last as "coming soon". The menu has "Export backup" and "Restore backup…" (see [Data and storage](data-and-storage.md)) and About, where you can check for updates. Choosing a game opens its hub, with Decks, Deck Builder, Collection and Buy List.

## Decks

Decks are organised in groups you create; drag a deck to move it between groups. A deck's picture is its first card, or the card you pick with "★ Deck image".

- **Import…** reads a deck list in one of the formats of the game (see its page in [games](games/README.md)). You choose the deck name and its group.
- **Export…** saves all the decks of the game in one ZIP file. A dialog lets you choose the groups (shown only when the game has groups; decks without a group are always exported) and one export format for every deck. The decks of a group are in a folder named after the group.

## Deck Builder

The deck is on the left, the filters and results on the right. On the results, a click adds a copy, right-click adds one too and shift-click sends it to the side section. On a card in the deck, a click opens a dialog with the picture and the information of the card (the same as the box at the bottom right, with an "Add copies" button that searches for the card; it closes with its Close button, a click outside it or Escape) and right-click removes a copy; drag and drop works too. Keyboard: `/` searches, arrows move, Enter or `+` adds, `-` removes, `Ctrl+S` saves. The toolbar has New deck, Save, Import, Export, Deck image, Clear and Delete. A deck that breaks a rule shows a message for each broken rule.

## Collection

Three columns: filters and settings, the cards you own, and "Add cards".

- Owned copies are tracked per rarity, with a target rarity per card (a higher owned rarity satisfies it). Games where rarity does not matter only track quantities.
- Click a card name to put it in the add box, so you can add another rarity of it.
- The list is paginated. The **Settings** box sets the cards per page (25, 50, 100 or 200) and the **Row size** (50% to 150%, 100% by default). The Buy list has its own values; both are kept between sessions.
- **Import CSV…** adds to the quantities you already own; rows that fail are listed in the dialog. **Export CSV…** saves the collection in the same columns. **Delete collection** removes the whole collection of the game after a confirmation.

### Collection CSV

Columns: `Card`, `Rarity`, `Quantity` and `Target` for games with rarities; only `Card` and `Quantity` for the others. Only `Card` is required on import. A template can be downloaded in the import dialog, and the file is limited to 2 MB.

```
Card,Rarity,Quantity,Target
Ash Blossom & Joyous Spring,UR,2,UR
```

## Buy List

Shows what you still need for the decks you select.

- **Build mode**: all decks at once, any N at once, or N per group (with a number per group to override N).
- **Decks to include**: tick the decks or whole groups to plan.
- Tabs: **Missing**, **Upgrade** (games with rarities), **Complete** and **Surplus** (copies beyond what the planned decks need, so you can see what you could sell).
- For games with rarities, **Below target** shows a rarity badge and a count for each rarity below the target.
- Hovering a card name shows the decks that use it, one per line.
- The button at the end of each row opens the card in the Collection: on its row if you own it, or in the Add cards search if you do not.
- The lists are paginated. Its own Settings box (the last one of the left column) has the same Cards per page and Row size choices, separate from the Collection's.
- **Export CSV** saves the displayed tab (the whole tab, not just the page); the search box does not filter it.

### Buy list CSV

Columns of Missing, Upgrade and Complete: `Card`, `Need`, `Owned`, `Missing`, `Target rarity`, `Below target`, `Used in` (without the two rarity columns for games without rarities). Surplus: `Card`, `Need`, `Owned`, `Surplus`, and `Sellable by rarity` for games with rarities. The file is named after the tab, for example `buy-list-surplus.csv`.
