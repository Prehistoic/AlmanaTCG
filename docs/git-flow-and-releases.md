# Git flow and releases

## Branches

| Branch              | Role                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| `main`              | Only receives merges from `release/*` branches. A release is created when that merge lands.     |
| `release/<version>` | The next release; its name carries the version. Feature branches merge into it by pull request. |
| `feature/<topic>`   | Work for one concern. Starts from the next `release/<version>` branch.                          |

Never commit directly to `main` or to a `release/*` branch. Check the branch with `git branch --show-current` before committing.

```mermaid
gitGraph
  commit id: "Release 1.2.0"
  branch release/1.3.0
  branch feature/topic
  commit id: "feat: topic"
  checkout release/1.3.0
  merge feature/topic
  commit id: "chore: release 1.3.0"
  checkout main
  merge release/1.3.0 id: "Release 1.3.0"
```

A release branch is deleted on GitHub after its merge: run `git fetch --prune` before basing a branch on it or opening a pull request.

## Commits

Conventional Commits: `type: short summary` with the type one of `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci` or `chore`. Use an imperative, lower-case summary under 72 characters, without a trailing period. Mark a breaking change with `!` after the type and explain it in the body. One concern per commit. Explain why in the body when the diff does not.

## Pull requests

- Open the pull request from `feature/<topic>` into the `release/<version>` branch.
- Before opening it, review the branch's changes against the release branch (the `code-simplifier` agent, or `/simplify`), apply the findings worth keeping and commit them as their own small commit.
- The CI must pass: see [CI/CD](ci-cd.md).

## Versions

Feature and fix branches never change the version or the released sections of the changelog: add entries under `Unreleased` only. Otherwise CI builds would report a release version.

## Preparing a release

1. Create `release/<version>` from `main` and merge the feature pull requests into it.
2. Its last commit bumps the version in `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml` (and `Cargo.lock`), and moves the `Unreleased` changelog entries under a heading `## <version> - <date>`.
3. Open the pull request from `release/<version>` into `main`. The CI checks that every manifest has the same version and that it matches the branch name (`scripts/check-version.mjs`).
4. The maintainer tests the build, then merges. Nobody else merges a release into `main`, because the merge publishes it.

Merging to `main` runs the build and publishes the GitHub release `v<version>` with the installers, the signatures and `latest.json`. See [CI/CD](ci-cd.md).

## The changelog

`CHANGELOG.md` lists user-visible changes only. New entries go under `## Unreleased`, one bullet per change, written for the user ("Buy list: ..."). At release time the entries move under the version heading. A change users cannot see (documentation, refactoring, tests) gets no entry. The release notes on GitHub are generated from the merged pull requests.
