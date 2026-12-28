// Checks that the version is the same in every manifest, and that a release branch carries it.
// Usage: node scripts/check-version.mjs [branch name]
// Prints the version on success; exits with 1 and explains the problem otherwise.
import { readFileSync } from 'node:fs';
import { console } from 'node:console';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const SEMVER = /^\d+\.\d+\.\d+$/;

/** Version of the crate in a Cargo.toml: the first `version = "..."` of the `[package]` table. */
export function cargoVersion(toml) {
  const pkg = /^\[package\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(toml);
  const match = pkg && /^version\s*=\s*"([^"]+)"/m.exec(pkg[1]);
  return match ? match[1] : undefined;
}

/**
 * @param {{ versions: Record<string, string | undefined>, branch?: string }} input
 * @returns {string[]} the problems found; empty when everything is consistent
 */
export function versionProblems({ versions, branch }) {
  const problems = [];
  const entries = Object.entries(versions);
  for (const [file, version] of entries) {
    if (!version) problems.push(`${file} has no version`);
    else if (!SEMVER.test(version))
      problems.push(`${file} has the version "${version}", expected major.minor.patch`);
  }
  if (new Set(entries.map(([, v]) => v)).size > 1) {
    problems.push(`the manifests disagree: ${entries.map(([f, v]) => `${f}=${v}`).join(', ')}`);
  }
  const fromBranch = branch && /^release\/(.+)$/.exec(branch)?.[1];
  const [[, version]] = entries;
  if (fromBranch && fromBranch !== version) {
    problems.push(`the branch ${branch} is for ${fromBranch} but the manifests say ${version}`);
  }
  return problems;
}

function main() {
  const read = (file) => readFileSync(file, 'utf8');
  const versions = {
    'package.json': JSON.parse(read('package.json')).version,
    'src-tauri/tauri.conf.json': JSON.parse(read('src-tauri/tauri.conf.json')).version,
    'src-tauri/Cargo.toml': cargoVersion(read('src-tauri/Cargo.toml')),
  };
  const problems = versionProblems({ versions, branch: process.argv[2] });
  if (problems.length > 0) {
    for (const problem of problems) console.error(`error: ${problem}`);
    process.exit(1);
  }
  console.log(versions['package.json']);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
