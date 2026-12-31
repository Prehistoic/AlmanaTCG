# CI/CD

One workflow, `.github/workflows/ci.yml` ("CI and release"). It runs on every pull request and on every push to `main`. A newer run of the same pull request cancels the older one. The default permissions are read-only on the contents.

```mermaid
flowchart LR
  checks --> version
  version --> build
  build --> release
```

`version`, `build` and `release` run only on a push to `main`.

## Jobs

| Job       | Runs on                        | What it does                                                                                                                                                                                             |
| --------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checks`  | every pull request and push    | `npm ci`, ESLint (with the security rules), the Prettier check, `tsc --noEmit`, Vitest, the version check, `npm audit --audit-level=high`, and the secrets scan (betterleaks, with `.betterleaks.toml`). |
| `version` | push to `main`, after `checks` | Reads the release version with `scripts/check-version.mjs`.                                                                                                                                              |
| `build`   | after `version`                | A matrix: Windows (`windows-latest`, bundle `nsis`) and Linux (`ubuntu-22.04`, bundles `appimage,deb,rpm`). Builds with `npm run tauri build`, signing the updater artifacts.                            |
| `release` | after `version` and `build`    | Builds `latest.json` with `scripts/update-manifest.mjs`, then creates the release `v<version>` with the bundles and the manifest.                                                                        |

## The version check

`scripts/check-version.mjs` checks that the manifests have the same version and, on a pull request from a `release/<version>` branch, that the branch name carries it. Its tests are `scripts/check-version.test.mjs`.

## Secrets

Names only; values live in the repository secrets and never in the code:

- `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: sign the updater artifacts in the `build` job.
- `GITHUB_TOKEN`: the automatic token, used by the `release` job (the only job with write access to the contents).

## Pinning

Third-party actions are pinned to a commit SHA (with the version in a comment). The betterleaks version is set in the workflow `env` (`BETTERLEAKS_VERSION`).

## The installers

The Windows installer and the Linux packages are not code-signed, so Windows SmartScreen may warn on first run. The updater artifacts are signed with the Tauri key, which is a different thing: see [Updates and installation](updates-and-installation.md).
