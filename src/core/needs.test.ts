import { describe, expect, it } from 'vitest';
import { computeNeeds } from './needs';
import type { DeckNeed } from './types';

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

  it('ignores empty input and zero quantities', () => {
    expect(computeNeeds([], { kind: 'all' }).size).toBe(0);
    expect(computeNeeds([deck('d', null, { x: 0 })], { kind: 'any', n: 1 }).size).toBe(0);
  });

  it('rejects invalid N', () => {
    expect(() => computeNeeds(decks, { kind: 'any', n: 0 })).toThrow(RangeError);
    expect(() => computeNeeds(decks, { kind: 'perGroup', n: 1.5 })).toThrow(RangeError);
  });
});
