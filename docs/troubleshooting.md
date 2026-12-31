# Troubleshooting and FAQ

## An update fails

The data is never changed by a failed update. Check your connection and try again from About, "Check for updates". If it keeps failing, download the installer from the [releases page](https://github.com/Prehistoic/AlmanaTCG/releases). The `.deb` and `.rpm` packages do not update themselves: install the new package by hand.

## "Your saved data was written by a newer version"

The data was saved by a newer version than the one you run (for example after trying a newer build, then going back). The app does not open or overwrite it. Install the latest version.

## The app says it restored a backup after an update

The new version could not read the data, so the copy taken before the update was put back. The unreadable data is kept (it is not deleted). Please report the problem as an issue.

## Windows SmartScreen warns when I run the installer

The installer is not code-signed. Choose "More info", then "Run anyway". Updates inside the app are still verified with the project's update key.

## The AppImage does not start on Linux

It needs FUSE 2 and the system `webkit2gtk-4.1` and `gtk3`. The `.deb` and `.rpm` install the dependencies for you.

## The card pictures are missing

Some cards have no picture at their source (for example Digimon BD promos); they show their name. If all pictures are missing, check your connection: the pictures are loaded from the data source, not stored. See the page of the game in [docs/games](games/README.md).

## "Update cards" fails or is slow

The first download can be large (Magic, Star Wars: Unlimited and Pokémon are the biggest). The sources have rate limits; wait a little and try again. The error shown names the source.

## Where is my data, and how do I back it up?

See [Data and storage](data-and-storage.md). Use "Export backup" in the menu to save everything as a JSON file, and "Restore backup…" to load it.

## Why does the Buy list say "Nothing in this list"?

The list of the current tab is empty for the selected decks and build mode, or the search text matches nothing.
