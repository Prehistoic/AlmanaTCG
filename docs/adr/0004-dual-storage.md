# 0004. SQLite in the app, IndexedDB in a browser

Status: accepted

## Context

User data must survive updates and be stored outside the install directory; development in a browser must work without the desktop shell.

## Decision

Define a small key-value interface (`src/storage/kv.ts`). Implement it with SQLite in the Tauri shell and with IndexedDB in a browser.

## Consequences

Both hold the same keys and JSON values. The desktop data is one file that is easy to back up. Features must only use the `KV` interface.
