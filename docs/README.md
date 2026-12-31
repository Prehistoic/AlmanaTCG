# AlmanaTCG documentation

Documentation for people who work on AlmanaTCG. If you only want to use the app, read the [README](../README.md) and the [user guide](user-guide.md).

## Using the app

- [User guide](user-guide.md): the screens, and the CSV formats for importing and exporting.
- [Troubleshooting and FAQ](troubleshooting.md)
- [Glossary](glossary.md)

## Understanding the code

- [Architecture](architecture.md): layers, data flow, the `GameModule` contract, the card cache.
- [Repository structure](repository-structure.md): a tour of the folders and key files.
- [Data and storage](data-and-storage.md): the persisted state, migrations, SQLite and IndexedDB, backups.
- [Architecture decision records](adr/README.md)

## Working on it

- [Development guide](development.md): setup, commands, checks, testing, how to add a game.
- [Git flow and releases](git-flow-and-releases.md): branches, commits, pull requests, the changelog.
- [CI/CD](ci-cd.md): the workflow jobs and the release publication.
- [Updates and installation](updates-and-installation.md): the updater, signing, the safety copy of the data.
- [Security](security.md): secrets, scans and how to report a vulnerability.

## Games

- [One page per game](games/README.md): data source, mapping, rarities, deck rules, formats, filters, limitations and tests.
- [Data sources and attribution](data-sources-and-attribution.md)

## Conventions for these docs

- One place for each topic: link to it instead of copying it.
- Every command, path and workflow job named here exists in the repository; check it when you write or change a page.
- Diagrams are Mermaid, so they stay in the repository as text and render on GitHub.
- No secrets, keys or personal data: name a secret, never show its value.
- Markdown is formatted by the project's Prettier setup (`npm run format`).
