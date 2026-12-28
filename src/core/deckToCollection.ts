import { sumQty } from './deck';
import type { OwnedEntry } from './collectionCsv';

export interface CollectionTopUp {
  /** Copies to add so the collection holds at least the deck quantities. */
  entries: OwnedEntry[];
  /** Different cards in the deck. */
  cards: number;
  /** Cards that are already owned in the quantity the deck needs. */
  alreadyOwned: number;
  /** Cards that need at least one more copy. */
  toAdd: number;
  /** Copies that would be added. */
  copies: number;
}

/**
 * Works out what to add to a collection so it holds at least the quantities of a deck: copies
 * already owned (in any rarity) count, only the missing ones are added, in the card's target
 * rarity. Adding the same deck twice therefore adds nothing the second time.
 */
export function topUpCollection(
  deckTotals: ReadonlyMap<string, number>,
  owned: Readonly<Record<string, Readonly<Record<string, number>>>>,
  rarityFor: (cardId: string) => string,
): CollectionTopUp {
  const entries: OwnedEntry[] = [];
  for (const [cardId, need] of deckTotals) {
    const missing = need - sumQty(owned[cardId] ?? {});
    if (need > 0 && missing > 0) entries.push({ cardId, rarity: rarityFor(cardId), qty: missing });
  }
  const cards = [...deckTotals.values()].filter((n) => n > 0).length;
  return {
    entries,
    cards,
    alreadyOwned: cards - entries.length,
    toAdd: entries.length,
    copies: entries.reduce((n, e) => n + e.qty, 0),
  };
}
