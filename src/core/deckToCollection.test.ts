import { describe, expect, it } from 'vitest';
import { cardTotals } from './deck';
import { addOwned } from './collectionCsv';
import { topUpCollection } from './deckToCollection';

const rarityFor = () => 'C';

describe('topUpCollection', () => {
  it('adds every card of the deck when nothing is owned', () => {
    const r = topUpCollection(
      new Map([
        ['a', 3],
        ['b', 1],
      ]),
      {},
      rarityFor,
    );
    expect(r.entries).toEqual([
      { cardId: 'a', rarity: 'C', qty: 3 },
      { cardId: 'b', rarity: 'C', qty: 1 },
    ]);
    expect(r).toMatchObject({ cards: 2, alreadyOwned: 0, toAdd: 2, copies: 4 });
  });

  it('only tops up what is missing, counting copies of any rarity', () => {
    const r = topUpCollection(
      new Map([
        ['a', 3],
        ['b', 2],
        ['c', 1],
      ]),
      { a: { C: 1, R: 1 }, b: { C: 2 }, c: { C: 5 } },
      rarityFor,
    );
    expect(r.entries).toEqual([{ cardId: 'a', rarity: 'C', qty: 1 }]);
    expect(r).toMatchObject({ cards: 3, alreadyOwned: 2, toAdd: 1, copies: 1 });
  });

  it('counts a card that is in several sections once, with the summed quantity', () => {
    const totals = cardTotals({ main: { a: 2 }, side: { a: 1 }, extra: { b: 1 } });
    const r = topUpCollection(totals, { a: { C: 1 } }, rarityFor);
    expect(r.entries).toEqual([
      { cardId: 'a', rarity: 'C', qty: 2 },
      { cardId: 'b', rarity: 'C', qty: 1 },
    ]);
  });

  it('uses the rarity chosen for each card', () => {
    const r = topUpCollection(new Map([['a', 1]]), {}, (id) => (id === 'a' ? 'SR' : 'C'));
    expect(r.entries[0].rarity).toBe('SR');
  });

  it('has nothing to add for an empty deck, and is idempotent once applied', () => {
    expect(topUpCollection(new Map(), {}, rarityFor)).toMatchObject({ cards: 0, copies: 0 });
    const totals = new Map([['a', 2]]);
    const first = topUpCollection(totals, {}, rarityFor);
    const owned = addOwned({}, first.entries);
    expect(topUpCollection(totals, owned, rarityFor)).toMatchObject({ toAdd: 0, alreadyOwned: 1 });
  });
});
