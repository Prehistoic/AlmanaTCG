// Builds the signed update manifest (latest.json) read by the Tauri updater.
// Usage: node scripts/update-manifest.mjs <version> <owner/repo> <bundles dir> <output file>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

/** Bundles the updater can install, and the platform key each one is published under. */
const PLATFORMS = [
  { key: 'windows-x86_64', matches: (name) => name.endsWith('-setup.exe') },
  { key: 'linux-x86_64', matches: (name) => name.endsWith('.AppImage') },
];

/**
 * @param {{ version: string, repo: string, files: { name: string, signature: string }[], date?: Date }} input
 */
export function buildManifest({ version, repo, files, date = new Date() }) {
  const platforms = {};
  for (const { key, matches } of PLATFORMS) {
    const file = files.find((f) => matches(f.name));
    if (!file) throw new Error(`No updatable bundle found for ${key}`);
    if (!file.signature.trim()) throw new Error(`The signature of ${file.name} is empty`);
    platforms[key] = {
      signature: file.signature.trim(),
      url: `https://github.com/${repo}/releases/download/v${version}/${file.name}`,
    };
  }
  return { version, notes: '', pub_date: date.toISOString(), platforms };
}

function main([version, repo, dir, out]) {
  if (!version || !repo || !dir || !out)
    throw new Error('Usage: <version> <owner/repo> <dir> <out>');
  // The bundles sit in one sub-folder per bundle type; each signed file has a sibling `<name>.sig`.
  const paths = readdirSync(dir, { recursive: true }).map(String);
  const files = paths
    .filter((path) => paths.includes(`${path}.sig`))
    .map((path) => ({
      name: basename(path),
      signature: readFileSync(join(dir, `${path}.sig`), 'utf8'),
    }));
  writeFileSync(out, JSON.stringify(buildManifest({ version, repo, files }), null, 2) + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
