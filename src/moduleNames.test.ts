import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Every source file with its module path (no extension), relative to `src`. */
function modules(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? modules(join(dir, e.name), `${prefix}${e.name}/`)
      : [`${prefix}${e.name.replace(/\.(d\.)?[tj]sx?$/, '')}`],
  );
}

describe('module names', () => {
  it('stay distinct on a case-insensitive file system (Windows, macOS)', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const name of modules(join(__dirname))) {
      const key = name.toLowerCase();
      const other = seen.get(key);
      // The same name twice is a test next to its module or a .ts/.tsx pair, not a case clash.
      if (other !== undefined && other !== name) clashes.push(`${other} / ${name}`);
      seen.set(key, name);
    }
    expect(clashes).toEqual([]);
  });
});
