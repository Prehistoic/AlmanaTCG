import { describe, expect, it } from 'vitest';
import { emptyState } from './model';
import { loadState, migrateRarities, readSavedState } from './migrate';

describe('migrateRarities', () => {
  it('maps legacy codes, merges copies and falls back for unknown ones', () => {
    const data = {
      ...emptyState(),
      owned: { yugioh: { Ash: { SP: 1, C: 2, PSCR: 1, ZZZ: 1 }, Maxx: { UR: 3 } } },
      targets: { yugioh: { Ash: 'PSCR', Maxx: 'UR' } },
    };
    const out = migrateRarities(data);
    expect(out.owned.yugioh.Ash).toEqual({ C: 4, SCR: 1 });
    expect(out.owned.yugioh.Maxx).toEqual({ UR: 3 });
    expect(out.targets.yugioh).toEqual({ Ash: 'SCR', Maxx: 'UR' });
  });
  it('leaves valid data untouched', () => {
    const data = { ...emptyState(), owned: { yugioh: { A: { GMR: 1 } } } };
    expect(migrateRarities(data).owned).toEqual(data.owned);
  });
});

describe('loadState', () => {
  it('rejects data that is not a saved state', () => {
    expect(loadState({ version: 2 })).toBeUndefined();
    expect(loadState(undefined)).toBeUndefined();
  });
  it('migrates the rarities of valid data', () => {
    const out = loadState({ ...emptyState(), owned: { yugioh: { Ash: { SP: 1 } } } });
    expect(out?.owned.yugioh.Ash).toEqual({ C: 1 });
  });
});

describe('readSavedState', () => {
  it('treats a missing state as a fresh start', () => {
    expect(readSavedState(undefined)).toEqual({ ok: true, data: emptyState() });
  });
  it('loads a valid state', () => {
    const data = { ...emptyState(), groups: [{ id: 'g', game: 'yugioh', name: 'G' }] };
    expect(readSavedState(data)).toEqual({ ok: true, data });
  });
  it('refuses data written by a newer version instead of treating it as empty', () => {
    const r = readSavedState({ version: 2, decks: [] });
    expect(r).toMatchObject({ ok: false });
    expect(!r.ok && r.reason).toMatch(/newer version/i);
  });
  it('refuses data that is not readable', () => {
    const r = readSavedState({ nonsense: true });
    expect(r).toMatchObject({ ok: false });
    expect(!r.ok && r.reason).toMatch(/not readable/i);
  });
});

describe('loadState settings', () => {
  it('gives saved data from before the settings existed the default page size', () => {
    const old: Record<string, unknown> = { ...emptyState() };
    delete old.settings;
    expect(loadState(old)?.settings.collectionPageSize).toBe(50);
  });
  it('keeps an offered page size and replaces anything else', () => {
    expect(loadState({ ...emptyState(), settings: { collectionPageSize: 100 } })?.settings).toEqual(
      {
        collectionPageSize: 100,
      },
    );
    for (const bad of [0, 7, -1, 'x', null, undefined])
      expect(
        loadState({ ...emptyState(), settings: { collectionPageSize: bad } })?.settings,
      ).toEqual({ collectionPageSize: 50 });
    expect(loadState({ ...emptyState(), settings: 'nope' })?.settings.collectionPageSize).toBe(50);
  });
});
