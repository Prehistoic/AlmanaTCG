import { describe, expect, it } from 'vitest';
import type { CardIndex, GameModule } from '../games/types';
import { cardTotals, coverAfterAdd, deckCoverId, limitTotals, sumQty, validateDeck } from './deck';

const sections = [
  { id: 'main', label: 'Main', min: 3, max: 4 },
  { id: 'side', label: 'Side', min: 0, max: 2 },
];

describe('validateDeck', () => {
  it('accepts a valid deck', () => {
    expect(validateDeck({ main: { a: 2, b: 1 } }, sections, 3).valid).toBe(true);
  });
  it('flags size and copy limit issues, counting across sections', () => {
    const r = validateDeck({ main: { a: 2 }, side: { a: 2 } }, sections, 3);
    expect(r.sectionIssues.main).toMatch(/at least 3/);
    expect(r.overLimit).toEqual(['a']);
    expect(r.valid).toBe(false);
  });
});

describe('validateDeck game rules', () => {
  it('is invalid when the game reports a rule issue', () => {
    const r = validateDeck({ main: { a: 3 } }, sections, 3, ['Too many inks']);
    expect(r.ruleIssues).toEqual(['Too many inks']);
    expect(r.valid).toBe(false);
  });
  it('has no rule issues by default', () => {
    expect(validateDeck({ main: { a: 3 } }, sections, 3).ruleIssues).toEqual([]);
  });
});

describe('quantity helpers', () => {
  it('sums a quantity record', () => {
    expect(sumQty({ a: 2, b: 3 })).toBe(5);
    expect(sumQty({})).toBe(0);
  });
  it('totals copies of each card across sections', () => {
    expect(cardTotals({ main: { a: 2, b: 1 }, side: { a: 1 } })).toEqual(
      new Map([
        ['a', 3],
        ['b', 1],
      ]),
    );
  });
});

describe('deckCoverId', () => {
  const card = (id: string, category: string) => ({ id, name: id, category });
  const index = {
    byId: new Map([
      ['b', card('b', 'Spell')],
      ['a', card('a', 'Monster')],
      ['c', card('c', 'Monster')],
    ]),
  } as unknown as CardIndex;
  const game = { sections: [{ id: 'main' }], categoryOrder: ['Monster', 'Spell'] } as GameModule;
  const deck = { main: { b: 1, c: 1, a: 1 }, side: { c: 1 } };
  it('uses the chosen card while it is in the deck', () => {
    expect(deckCoverId(deck, 'c', game, index)).toBe('c');
  });
  it('falls back to the first card shown in the main section', () => {
    expect(deckCoverId(deck, undefined, game, index)).toBe('a');
    expect(deckCoverId(deck, 'gone', game, index)).toBe('a');
    expect(deckCoverId({}, undefined, game, index)).toBeUndefined();
  });
});

describe('per-card copy limits', () => {
  const index = {
    byId: new Map([
      ['a', { id: 'a', copyLimit: 1 }],
      ['b', { id: 'b', copyLimit: 6 }],
      ['c', { id: 'c' }],
    ]),
  } as unknown as CardIndex;

  it('replaces the game limit for a card that has its own', () => {
    const r = validateDeck({ main: { a: 2, b: 5, c: 3 } }, sections, 3, [], index);
    expect(r.overLimit).toEqual(['a']);
  });
  it('uses the game limit when no index is given', () => {
    expect(validateDeck({ main: { a: 2 } }, sections, 3).overLimit).toEqual([]);
  });
});

describe('limit keys', () => {
  const index = {
    byId: new Map([
      ['p1', { id: 'p1', name: 'Pika', limitKey: 'pika' }],
      ['p2', { id: 'p2', name: 'Pika', limitKey: 'pika' }],
      ['x', { id: 'x', name: 'X', limitKey: 'x', copyLimit: 1 }],
      ['x2', { id: 'x2', name: 'X', limitKey: 'x', copyLimit: 1 }],
      ['c', { id: 'c', name: 'C' }],
    ]),
  } as unknown as CardIndex;

  it('counts cards sharing a key together, across sections', () => {
    const deck = { main: { p1: 2, c: 1 }, side: { p2: 2 } };
    expect([...limitTotals(deck, index)]).toEqual([
      ['key:pika', 4],
      ['id:c', 1],
    ]);
    expect(validateDeck(deck, sections, 4, [], index).overLimit).toEqual([]);
  });
  it('reports a group over the limit once, by card name', () => {
    expect(validateDeck({ main: { p1: 3, p2: 2 } }, sections, 4, [], index).overLimit).toEqual([
      'Pika',
    ]);
  });
  it('uses the own limit of the grouped cards', () => {
    expect(validateDeck({ main: { x: 1, x2: 1 } }, sections, 4, [], index).overLimit).toEqual([
      'X',
    ]);
  });
  it('keeps counting per id without a key or an index', () => {
    expect(validateDeck({ main: { c: 4 } }, sections, 3, [], index).overLimit).toEqual(['c']);
    expect(validateDeck({ main: { p1: 3, p2: 3 } }, sections, 4).overLimit).toEqual([]);
  });
});

describe('coverAfterAdd', () => {
  it('makes the first card of a deck its image', () => {
    expect(coverAfterAdd({}, undefined, 'a')).toBe('a');
  });
  it('keeps the image when other cards are added, even in first position', () => {
    expect(coverAfterAdd({ main: { b: 1 } }, 'b', 'a')).toBe('b');
  });
  it('takes the new card when the image left the deck', () => {
    expect(coverAfterAdd({ main: { c: 1 } }, 'b', 'a')).toBe('a');
  });
});
