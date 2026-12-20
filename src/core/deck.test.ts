import { describe, expect, it } from 'vitest';
import type { CardIndex, GameModule } from '../games/types';
import { cardTotals, deckCoverId, sumQty, validateDeck } from './deck';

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
