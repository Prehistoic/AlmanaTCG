import { describe, expect, it } from 'vitest';
import { emptyState } from './model';
import { loadState, migrateRarities } from './migrate';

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
