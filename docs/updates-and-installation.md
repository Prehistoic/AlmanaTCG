# Updates and installation

## What the user gets

Releases are on the [releases page](https://github.com/Prehistoic/AlmanaTCG/releases). Each release has:

- the Windows NSIS installer (`*-setup.exe`),
- the Linux AppImage, `.deb` and `.rpm`,
- the `.sig` signature files of the installer and the AppImage,
- `latest.json`, the update manifest.

Only the **Windows installer** and the **Linux AppImage** update themselves (they are the entries in `latest.json`, see `PLATFORMS` in `scripts/update-manifest.mjs`). The `.deb` and `.rpm` are updated by downloading the new release.

## The Tauri updater

- The app checks `https://github.com/Prehistoic/AlmanaTCG/releases/latest/download/latest.json` on startup and from About, "Check for updates" (`src/ui/updates.ts`). Being offline at startup is only logged.
- If a newer version exists, a dialog offers it. On "Install and restart" the app backs up the data, installs, and relaunches.
- Windows uses `installMode: passive` (a progress bar and no questions).
- The updater verifies each download against the public key in `src-tauri/tauri.conf.json`. A bundle that is not signed with the matching private key is refused.

## Signing keys

- The key pair is created with `npm run tauri signer generate`.
- The **public** key is in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).
- The **private** key and its password live only in the repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. They are never committed. If the private key is lost, installed apps cannot be updated automatically and users must download the new version by hand.

## Safety of the user's data

The data lives in the app's data folder (the SQLite file `almana.db`, written by the Tauri SQL plugin; the app identifier is `com.almanatcg.app`), outside the install directory, so an update never overwrites it.

`src/update/safety.ts` adds a safety net:

1. `backupBeforeUpdate` copies the saved state under the key `update-backup`. **No backup, no install**: if the copy cannot be made, the update is not installed and the user sees why.
2. The update is installed and the app relaunches.
3. Once the new version has started and read the data, `clearBackup` removes the copy.
4. If the new version cannot read the data, `restoreAfterFailedUpdate` puts the copy back. The unreadable data is kept under `state:failed-update`, never deleted, and the app says it restored the backup.
5. A failed install leaves the data and the backup in place.

### Data written by a newer version

If the saved data has a `version` higher than the one the app knows, `readSavedState` reports "written by a newer version" and the data is never opened or overwritten: the app asks the user to update. See [Data and storage](data-and-storage.md).

## Linux notes

The AppImage needs FUSE 2 and the system `webkit2gtk-4.1` and `gtk3`; the `.deb` and `.rpm` install those automatically.
