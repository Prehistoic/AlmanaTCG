import type { BuildMode, CardId, DeckNeed } from './types';

function sumTopN(values: number[], n: number): number {
  return [...values]
    .sort((a, b) => b - a)
    .slice(0, n)
    .reduce((acc, v) => acc + v, 0);
}

function assertValidN(n: number): void {
  if (!Number.isInteger(n) || n < 1) {
    throw new RangeError(`n must be a positive integer, got ${n}`);
  }
}

/**
 * Copies of each card required so the given (already filtered) decks can be built
 * according to the mode.
 *
 * - all: every deck at once -> sum of quantities.
 * - any: any N decks at once -> per card, sum of its N largest per-deck quantities.
 * - perGroup: any N decks of each group at once -> per group the "any N" need, summed over
 *   groups. Decks without a group form their own group.
 *
 * Per-card maxima are independent across combinations, so computing them card by card
 * guarantees that every combination is buildable.
 */
export function computeNeeds(decks: readonly DeckNeed[], mode: BuildMode): Map<CardId, number> {
  if (mode.kind !== 'all') assertValidN(mode.n);

  const result = new Map<CardId, number>();
  const add = (card: CardId, qty: number) => result.set(card, (result.get(card) ?? 0) + qty);

  if (mode.kind === 'all') {
    for (const deck of decks) {
      for (const [card, qty] of Object.entries(deck.cards)) if (qty > 0) add(card, qty);
    }
    return result;
  }

  const buckets = new Map<string | null, DeckNeed[]>();
  if (mode.kind === 'any') {
    buckets.set(null, [...decks]);
  } else {
    for (const deck of decks) {
      const bucket = buckets.get(deck.groupId) ?? [];
      bucket.push(deck);
      buckets.set(deck.groupId, bucket);
    }
  }

  for (const bucket of buckets.values()) {
    const perCard = new Map<CardId, number[]>();
    for (const deck of bucket) {
      for (const [card, qty] of Object.entries(deck.cards)) {
        if (qty <= 0) continue;
        const qtys = perCard.get(card);
        if (qtys) qtys.push(qty);
        else perCard.set(card, [qty]);
      }
    }
    for (const [card, qtys] of perCard) add(card, sumTopN(qtys, mode.n));
  }
  return result;
}
