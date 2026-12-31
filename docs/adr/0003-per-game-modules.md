# 0003. One module per game

Status: accepted

## Context

The app supports many card games with different cards, rules, rarities and formats, and more are planned.

## Decision

Describe a game with a `GameModule` (`src/games/types.ts`) and register it in `src/games/registry.ts`. Generic code (deck builder, collection, buy list, calculators) reads the module and never branches on a game id.

## Consequences

Adding a game is writing one folder; the UI and the calculators do not change. A rule that does not fit the contract needs a new optional field on `GameModule`, not a special case in the UI.
