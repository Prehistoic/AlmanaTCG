# Security

The rules are in `.claude/rules/security.md`; this page explains how they are applied.

## Secrets

- Secrets are read from environment variables or the repository secrets only; never in code, tests, fixtures, docs or logs.
- An example environment file with placeholder values may be committed, never a real one.
- The only secrets of the project are the updater signing key and its password (see [Updates](updates-and-installation.md)); the docs name them and never show them.
- The secrets scan (betterleaks, `.betterleaks.toml`) runs in the CI and as `.claude/hooks/run-tool.sh secrets`. If a secret appears in a diff, stop and tell the maintainer.

## Checks

| Role             | Command                                                         |
| ---------------- | --------------------------------------------------------------- |
| Static analysis  | `npx --no-install eslint .` (includes `eslint-plugin-security`) |
| Dependency audit | `npm audit --audit-level=high`                                  |
| Secrets          | `betterleaks git . --config .betterleaks.toml`                  |

All three run in the CI `checks` job. A new dependency is reviewed first (licence, maintenance, advisories).

## Handling untrusted data

- Card data downloaded from a source, imported deck lists, CSV files and backup files are untrusted. Every field is validated, malformed entries are skipped and nothing is evaluated (no `eval`, no unsafe deserialisation).
- CSV import is limited to 2 MB (`MAX_CSV_BYTES`) and reports row errors instead of failing silently.
- Text from card data and deck names are rendered as text, never as HTML.
- TLS verification is never disabled.
- Logs never contain secrets or personal data.

## Reporting a vulnerability

See [SECURITY.md](../SECURITY.md).
