import { describe, expect, it } from 'vitest';
import { computeCardStatus, computeSurplus } from './rarity';

const order = ['C', 'R', 'SR', 'UR', 'SCR'];

describe('computeCardStatus', () => {
  it('counts missing copies', () => {
    const s = computeCardStatus(3, { C: 1 }, 'C', order);
    expect(s).toMatchObject({ owned: 1, missing: 2, belowTarget: 0 });
  });

  it('higher rarity than target satisfies it', () => {
    const s = computeCardStatus(2, { SCR: 2 }, 'UR', order);
    expect(s).toMatchObject({ missing: 0, belowTarget: 0 });
  });

  it('reports owned copies below target, using best copies first', () => {
    const s = computeCardStatus(3, { C: 2, UR: 1 }, 'SR', order);
    expect(s.missing).toBe(0);
    expect(s.belowTarget).toBe(2);
    expect(s.belowTargetDetail).toEqual({ C: 2 });
  });

  it('only counts below-target copies that are actually needed', () => {
    const s = computeCardStatus(1, { C: 2, UR: 1 }, 'SR', order);
    expect(s).toMatchObject({ missing: 0, belowTarget: 0 });
  });

  it('mixes missing and below-target', () => {
    const s = computeCardStatus(3, { C: 1, R: 1 }, 'SR', order);
    expect(s).toMatchObject({ missing: 1, belowTarget: 2 });
    expect(s.belowTargetDetail).toEqual({ R: 1, C: 1 });
  });

  it('rejects unknown rarities', () => {
    expect(() => computeCardStatus(1, {}, 'ZZ', order)).toThrow(RangeError);
    expect(() => computeCardStatus(1, { ZZ: 1 }, 'C', order)).toThrow(RangeError);
  });
});

describe('computeSurplus', () => {
  it('sells the lowest rarities first and keeps the best copies for the need', () => {
    const s = computeSurplus(6, { UR: 6, C: 3, R: 1 }, order);
    expect(s).toEqual({ surplus: 4, byRarity: { C: 3, R: 1 } });
  });

  it('keeps lower copies that are needed to fill the need', () => {
    const s = computeSurplus(2, { UR: 1, R: 1, C: 2 }, order);
    expect(s).toEqual({ surplus: 2, byRarity: { C: 2 } });
  });

  it('splits a rarity between the need and the surplus', () => {
    expect(computeSurplus(4, { SR: 3, C: 3 }, order)).toEqual({ surplus: 2, byRarity: { C: 2 } });
    expect(computeSurplus(2, { SR: 5 }, order)).toEqual({ surplus: 3, byRarity: { SR: 3 } });
  });

  it('handles a single-rarity game', () => {
    expect(computeSurplus(6, { N: 10 }, ['N'])).toEqual({ surplus: 4, byRarity: { N: 4 } });
  });

  it('has no surplus when the need is covered exactly or not at all', () => {
    expect(computeSurplus(3, { C: 3 }, order)).toEqual({ surplus: 0, byRarity: {} });
    expect(computeSurplus(5, { C: 3 }, order)).toEqual({ surplus: 0, byRarity: {} });
  });

  it('treats a card outside the decks as all surplus', () => {
    expect(computeSurplus(0, { C: 2, UR: 1 }, order)).toEqual({
      surplus: 3,
      byRarity: { C: 2, UR: 1 },
    });
  });

  it('rejects unknown owned rarities', () => {
    expect(() => computeSurplus(1, { ZZ: 1 }, order)).toThrow(RangeError);
  });
});
