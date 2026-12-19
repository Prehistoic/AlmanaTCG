import { describe, expect, it } from 'vitest';
import { computeCardStatus } from './rarity';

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
