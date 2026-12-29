import { beforeEach, describe, expect, it, vi } from 'vitest';

const log: string[] = [];
let release: Array<() => void> = [];
let failNext = false;

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: {
    load: async () => ({
      execute: async (sql: string, params?: unknown[]) => {
        if (sql.startsWith('CREATE')) return;
        const key = String(params?.[0]);
        log.push(`start ${key}`);
        if (failNext && key === 'bad') {
          failNext = false;
          throw new Error('database is locked');
        }
        await new Promise<void>((resolve) => release.push(resolve));
        log.push(`end ${key}`);
      },
      select: async () => [],
    }),
  },
}));

import { SqliteKV } from './sqlite';

const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  log.length = 0;
  release = [];
  failNext = false;
});

describe('SqliteKV writes', () => {
  it('runs one write at a time, in the order they were asked for', async () => {
    const kv = new SqliteKV();
    const first = kv.set('cards:mtg', { big: true });
    const second = kv.set('state', {});
    await tick();
    expect(log).toEqual(['start cards:mtg']);
    release.shift()?.();
    await first;
    await tick();
    expect(log).toEqual(['start cards:mtg', 'end cards:mtg', 'start state']);
    release.shift()?.();
    await second;
    expect(log.at(-1)).toBe('end state');
  });

  it('reports a failed write to its caller and still runs the writes after it', async () => {
    const kv = new SqliteKV();
    failNext = true;
    const bad = kv.set('bad', 1);
    const good = kv.set('good', 2);
    await expect(bad).rejects.toThrow('database is locked');
    await tick();
    release.shift()?.();
    await expect(good).resolves.toBeUndefined();
  });
});
