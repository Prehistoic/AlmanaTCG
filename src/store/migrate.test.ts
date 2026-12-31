import { describe, expect, it } from 'vitest';
import { emptyState } from './model';
import { cleanCollection, loadState, migrateRarities, readSavedState } from './migrate';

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

describe('cleanCollection', () => {
  it('removes targets of cards that are not owned and keeps the others', () => {
    const data = {
      ...emptyState(),
      owned: { swu: { a: { R: 1 } } },
      targets: { swu: { a: 'L', b: 'R' }, lorcana: { c: 'R' } },
    };
    const out = cleanCollection(data);
    expect(out.targets).toEqual({ swu: { a: 'L' }, lorcana: {} });
    expect(out.owned).toEqual(data.owned);
  });
  it('removes quantities of 0 or less and cards left without any', () => {
    const data = {
      ...emptyState(),
      owned: { swu: { a: { R: 0, C: 2 }, b: { R: 0 }, c: { R: -1 }, d: {} } },
      targets: { swu: { a: 'R', b: 'R' } },
    };
    const out = cleanCollection(data);
    expect(out.owned).toEqual({ swu: { a: { C: 2 } } });
    expect(out.targets).toEqual({ swu: { a: 'R' } });
  });
  it('leaves a clean state unchanged', () => {
    const data = {
      ...emptyState(),
      owned: { swu: { a: { R: 1 } } },
      targets: { swu: { a: 'R' } },
      groups: [{ id: 'g', game: 'swu', name: 'G' }],
    };
    expect(cleanCollection(data)).toEqual(data);
  });
  it('changes nothing on a second run', () => {
    const data = {
      ...emptyState(),
      owned: { swu: { a: { R: 0 }, b: { C: 1 } } },
      targets: { swu: { a: 'R', b: 'C', z: 'C' } },
    };
    const once = cleanCollection(data);
    expect(cleanCollection(once)).toEqual(once);
  });
  it('does not touch decks, groups or settings', () => {
    const data = {
      ...emptyState(),
      groups: [{ id: 'g', game: 'swu', name: 'G' }],
      owned: { swu: { a: { R: 0 } } },
    };
    const out = cleanCollection(data);
    expect(out.decks).toBe(data.decks);
    expect(out.groups).toBe(data.groups);
    expect(out.settings).toBe(data.settings);
  });
});

describe('loadState', () => {
  it('rejects data that is not a saved state', () => {
    expect(loadState({ version: 2 })).toBeUndefined();
    expect(loadState(undefined)).toBeUndefined();
  });
  it('cleans stale targets and zero quantities of valid data', () => {
    const out = loadState({
      ...emptyState(),
      owned: { swu: { a: { R: 0 } } },
      targets: { swu: { a: 'R' } },
    });
    expect(out?.owned.swu).toEqual({});
    expect(out?.targets.swu).toEqual({});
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
        rowScale: 100,
      },
    );
    for (const bad of [0, 7, -1, 'x', null, undefined])
      expect(
        loadState({ ...emptyState(), settings: { collectionPageSize: bad } })?.settings,
      ).toEqual({ collectionPageSize: 50, rowScale: 100 });
    expect(loadState({ ...emptyState(), settings: 'nope' })?.settings.collectionPageSize).toBe(50);
  });
  it('gives old data the default row size, and clamps or replaces any other value', () => {
    expect(
      loadState({ ...emptyState(), settings: { collectionPageSize: 25 } })?.settings.rowScale,
    ).toBe(100);
    const scaleOf = (rowScale: unknown) =>
      loadState({ ...emptyState(), settings: { collectionPageSize: 50, rowScale } })?.settings
        .rowScale;
    expect(scaleOf(150)).toBe(150);
    expect(scaleOf(50)).toBe(100);
    expect(scaleOf(500)).toBe(200);
    expect(scaleOf(137)).toBe(125);
    for (const bad of ['x', null, NaN, Infinity, {}]) expect(scaleOf(bad)).toBe(100);
  });
});
