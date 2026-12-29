import type { OwnedEntry } from './collectionCsv';

export interface CollectionAdd {
  /** The copies to add: every card of the deck, with its quantity over all sections. */
  entries: OwnedEntry[];
  /** Different cards in the deck. */
  cards: number;
  /** Copies in the deck. */
  copies: number;
}

/**
 * The copies a deck adds to a collection: its quantities as they are, in each card's rarity. What
 * is already owned is not looked at, so adding a deck twice adds its copies twice.
 */
export function deckCopies(
  deckTotals: ReadonlyMap<string, number>,
  rarityFor: (cardId: string) => string,
): CollectionAdd {
  const entries: OwnedEntry[] = [];
  for (const [cardId, qty] of deckTotals) {
    if (qty > 0) entries.push({ cardId, rarity: rarityFor(cardId), qty });
  }
  return { entries, cards: entries.length, copies: entries.reduce((n, e) => n + e.qty, 0) };
}
