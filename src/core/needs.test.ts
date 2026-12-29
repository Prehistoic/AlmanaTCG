import { describe, expect, it } from 'vitest';
import { computeNeeds, groupCount, hasOwnCount, plannedDecks, withGroupCount } from './needs';
import { UNGROUPED, type DeckNeed } from './types';

const deck = (id: string, groupId: string | null, cards: Record<string, number>): DeckNeed => ({
  id,
  groupId,
  cards,
});

const decks = [
  deck('a1', 'A', { x: 3, y: 1 }),
  deck('a2', 'A', { x: 2, z: 3 }),
  deck('a3', 'A', { x: 1 }),
  deck('b1', 'B', { x: 3, z: 1 }),
  deck('b2', 'B', { y: 2 }),
];

describe('computeNeeds', () => {
  it('all: sums every deck', () => {
    const n = computeNeeds(decks, { kind: 'all' });
    expect(Object.fromEntries(n)).toEqual({ x: 9, y: 3, z: 4 });
  });

  it('any N: sums the N largest per-deck quantities per card', () => {
    const n = computeNeeds(decks, { kind: 'any', n: 2 });
    expect(Object.fromEntries(n)).toEqual({ x: 6, y: 3, z: 4 });
  });

  it('any N larger than deck count behaves like all', () => {
    expect(computeNeeds(decks, { kind: 'any', n: 99 })).toEqual(
      computeNeeds(decks, { kind: 'all' }),
    );
  });

  it('perGroup: top N inside each group, summed across groups', () => {
    const n = computeNeeds(decks, { kind: 'perGroup', n: 1 });
    // x: A->3, B->3 ; y: A->1, B->2 ; z: A->3, B->1
    expect(Object.fromEntries(n)).toEqual({ x: 6, y: 3, z: 4 });
    const n2 = computeNeeds(decks, { kind: 'perGroup', n: 2 });
    expect(Object.fromEntries(n2)).toEqual({ x: 5 + 3, y: 3, z: 4 });
  });

  it('perGroup treats ungrouped decks as one group', () => {
    const n = computeNeeds([deck('u1', null, { x: 2 }), deck('u2', null, { x: 3 })], {
      kind: 'perGroup',
      n: 1,
    });
    expect(n.get('x')).toBe(3);
  });

  it('perGroup: a group can override the global N, and 0 skips it', () => {
    const n = computeNeeds(decks, { kind: 'perGroup', n: 1, counts: { A: 2 } });
    expect(Object.fromEntries(n)).toEqual({ x: 8, y: 3, z: 4 });
    const skipped = computeNeeds(decks, { kind: 'perGroup', n: 1, counts: { A: 0 } });
    expect(Object.fromEntries(skipped)).toEqual({ x: 3, y: 2, z: 1 });
  });

  it('perGroup: overrides the ungrouped bucket with UNGROUPED', () => {
    const list = [deck('u1', null, { x: 2 }), deck('u2', null, { x: 3 })];
    expect(
      computeNeeds(list, { kind: 'perGroup', n: 1, counts: { [UNGROUPED]: 2 } }).get('x'),
    ).toBe(5);
  });

  it('ignores empty input and zero quantities', () => {
    expect(computeNeeds([], { kind: 'all' }).size).toBe(0);
    expect(computeNeeds([deck('d', null, { x: 0 })], { kind: 'any', n: 1 }).size).toBe(0);
  });

  it('rejects invalid per-group counts', () => {
    const bad = (counts: Record<string, number>) => () =>
      computeNeeds(decks, { kind: 'perGroup', n: 1, counts });
    expect(bad({ A: -1 })).toThrow(RangeError);
    expect(bad({ A: 1.5 })).toThrow(RangeError);
  });

  it('rejects invalid N', () => {
    expect(() => computeNeeds(decks, { kind: 'any', n: 0 })).toThrow(RangeError);
    expect(() => computeNeeds(decks, { kind: 'perGroup', n: 1.5 })).toThrow(RangeError);
  });
});

describe('groupCount', () => {
  it('uses the global count unless the group has its own', () => {
    expect(groupCount(2, undefined, 'A')).toBe(2);
    expect(groupCount(2, { B: 5 }, 'A')).toBe(2);
    expect(groupCount(2, { A: 5 }, 'A')).toBe(5);
    expect(groupCount(2, { A: 0 }, 'A')).toBe(0);
  });
  it('finds the ungrouped override', () => {
    expect(groupCount(2, { [UNGROUPED]: 4 }, null)).toBe(4);
  });
});

describe('plannedDecks', () => {
  const sizes = new Map<string | null, number>([
    ['A', 3],
    ['B', 1],
    [null, 2],
  ]);
  it('caps each group at its enabled decks', () => {
    expect(plannedDecks(sizes, 2, undefined)).toBe(2 + 1 + 2);
  });
  it('applies overrides and skips groups set to 0', () => {
    expect(plannedDecks(sizes, 2, { A: 3, B: 0, [UNGROUPED]: 1 })).toBe(3 + 0 + 1);
  });
});

describe('withGroupCount', () => {
  it('sets a count that differs from the global one', () => {
    expect(withGroupCount({ B: 1 }, 4, 'A', 6)).toEqual({ B: 1, A: 6 });
    expect(withGroupCount({ A: 6 }, 4, 'A', 5)).toEqual({ A: 5 });
  });
  it('drops the count when it goes back to the global one, or is cleared', () => {
    expect(withGroupCount({ A: 6, B: 1 }, 4, 'A', 4)).toEqual({ B: 1 });
    expect(withGroupCount({ A: 6 }, 4, 'A', undefined)).toEqual({});
  });
  it('keeps 0, which skips the group', () => {
    expect(withGroupCount(undefined, 4, 'A', 0)).toEqual({ A: 0 });
  });
});

describe('hasOwnCount', () => {
  it('is false when the group follows the global count, even through an equal stored value', () => {
    expect(hasOwnCount(4, undefined, 'A')).toBe(false);
    expect(hasOwnCount(4, { A: 4 }, 'A')).toBe(false);
    expect(hasOwnCount(4, { A: 5 }, 'A')).toBe(true);
    expect(hasOwnCount(4, { A: 0 }, 'A')).toBe(true);
  });
});
