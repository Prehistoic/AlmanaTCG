# 0001. Tauri as the desktop shell

Status: accepted

## Context

The app must run as a desktop program on Windows and Linux, store data locally and update itself, with a small installer.

## Decision

Use Tauri 2 with a React and TypeScript front end. The Rust side is kept minimal: the window and the SQL, updater, dialog, filesystem, opener and process plugins.

## Consequences

The bundles are small and use the system web view (WebView2, WebKitGTK). Linux needs system dependencies, and WebKitGTK cannot show some formats (AVIF), so game modules pick picture URLs that work there. The front end also runs in a plain browser, which keeps development simple.
