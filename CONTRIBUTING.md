# Contributing

Thank you for helping. The short version:

1. Read the [development guide](docs/development.md) to set up and run the checks.
2. Work on a `feature/<topic>` branch started from the next `release/<version>` branch, and open the pull request into it. See [Git flow and releases](docs/git-flow-and-releases.md).
3. Write [Conventional Commits](docs/git-flow-and-releases.md#commits), one concern per commit.
4. Add or update tests with every behaviour change, and run lint, type check, tests and `npx prettier --check .` before you open the pull request.
5. Add a line under `Unreleased` in `CHANGELOG.md` for every change users can see. Do not change the version.
6. Do not merge a release branch into `main`: the maintainer tests and merges it, because the merge publishes the release.

To add a game, follow [Adding a game](docs/development.md#adding-a-game). To report a security problem, read [SECURITY.md](SECURITY.md).

Ideas and problems are welcome as [issues](https://github.com/Prehistoic/AlmanaTCG/issues).
