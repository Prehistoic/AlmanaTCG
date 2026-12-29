import { describe, expect, it } from 'vitest';
import { addOwned } from './collectionCsv';
import { cardTotals } from './deck';
import { deckCopies } from './deckToCollection';

const rarityFor = () => 'C';

describe('deckCopies', () => {
  it('adds every card of the deck with its quantity', () => {
    const r = deckCopies(
      new Map([
        ['a', 3],
        ['b', 1],
      ]),
      rarityFor,
    );
    expect(r.entries).toEqual([
      { cardId: 'a', rarity: 'C', qty: 3 },
      { cardId: 'b', rarity: 'C', qty: 1 },
    ]);
    expect(r).toMatchObject({ cards: 2, copies: 4 });
  });

  it('adds on top of owned copies, in any rarity', () => {
    const owned = addOwned(
      { a: { C: 1, R: 1 } },
      deckCopies(new Map([['a', 3]]), rarityFor).entries,
    );
    expect(owned.a).toEqual({ C: 4, R: 1 });
  });

  it('adds the deck again each time', () => {
    const entries = deckCopies(new Map([['a', 2]]), rarityFor).entries;
    expect(addOwned(addOwned({}, entries), entries).a).toEqual({ C: 4 });
  });

  it('sums a card that is in several sections', () => {
    const totals = cardTotals({ main: { a: 2 }, side: { a: 1 }, extra: { b: 1 } });
    expect(deckCopies(totals, rarityFor).entries).toEqual([
      { cardId: 'a', rarity: 'C', qty: 3 },
      { cardId: 'b', rarity: 'C', qty: 1 },
    ]);
  });

  it('uses the rarity chosen for each card', () => {
    const r = deckCopies(new Map([['a', 1]]), (id) => (id === 'a' ? 'SR' : 'C'));
    expect(r.entries[0].rarity).toBe('SR');
  });

  it('has nothing to add for an empty deck', () => {
    expect(deckCopies(new Map(), rarityFor)).toEqual({ entries: [], cards: 0, copies: 0 });
  });
});
