import { UNGROUPED, type BuildMode, type CardId, type DeckNeed } from './types';

function sumTopN(values: number[], n: number): number {
  return [...values]
    .sort((a, b) => b - a)
    .slice(0, n)
    .reduce((acc, v) => acc + v, 0);
}

function assertValidN(n: number, min = 1): void {
  if (!Number.isInteger(n) || n < min) {
    throw new RangeError(`n must be an integer of at least ${min}, got ${n}`);
  }
}

/** Number of decks to build in one group: its own count when set, the global one otherwise. */
export function groupCount(
  n: number,
  counts: Readonly<Record<string, number>> | undefined,
  groupId: string | null,
): number {
  const own =
    counts && Object.hasOwn(counts, groupId ?? UNGROUPED) ? counts[groupId ?? UNGROUPED] : n;
  return own ?? n;
}

/**
 * Copies of each card required so the given (already filtered) decks can be built
 * according to the mode.
 *
 * - all: every deck at once -> sum of quantities.
 * - any: any N decks at once -> per card, sum of its N largest per-deck quantities.
 * - perGroup: any N decks of each group at once -> per group the "any N" need, summed over
 *   groups. Decks without a group form their own group. A group can have its own N (0 skips it).
 *
 * Per-card maxima are independent across combinations, so computing them card by card
 * guarantees that every combination is buildable.
 */
export function computeNeeds(decks: readonly DeckNeed[], mode: BuildMode): Map<CardId, number> {
  if (mode.kind !== 'all') assertValidN(mode.n);
  if (mode.kind === 'perGroup') {
    for (const count of Object.values(mode.counts ?? {})) assertValidN(count, 0);
  }

  const result = new Map<CardId, number>();
  const add = (card: CardId, qty: number) => result.set(card, (result.get(card) ?? 0) + qty);

  if (mode.kind === 'all') {
    for (const deck of decks) {
      for (const [card, qty] of Object.entries(deck.cards)) if (qty > 0) add(card, qty);
    }
    return result;
  }

  const buckets = new Map<string | null, DeckNeed[]>();
  const sizeOf = (groupId: string | null) =>
    mode.kind === 'perGroup' ? groupCount(mode.n, mode.counts, groupId) : mode.n;
  if (mode.kind === 'any') {
    buckets.set(null, [...decks]);
  } else {
    for (const deck of decks) {
      const bucket = buckets.get(deck.groupId) ?? [];
      bucket.push(deck);
      buckets.set(deck.groupId, bucket);
    }
  }

  for (const [groupId, bucket] of buckets) {
    const size = sizeOf(groupId);
    if (size === 0) continue;
    const perCard = new Map<CardId, number[]>();
    for (const deck of bucket) {
      for (const [card, qty] of Object.entries(deck.cards)) {
        if (qty <= 0) continue;
        const qtys = perCard.get(card);
        if (qtys) qtys.push(qty);
        else perCard.set(card, [qty]);
      }
    }
    for (const [card, qtys] of perCard) add(card, sumTopN(qtys, size));
  }
  return result;
}

/** Number of decks that are built in per-group mode, given the enabled decks of each group. */
export function plannedDecks(
  enabledPerGroup: ReadonlyMap<string | null, number>,
  n: number,
  counts: Readonly<Record<string, number>> | undefined,
): number {
  let total = 0;
  for (const [groupId, enabled] of enabledPerGroup) {
    total += Math.min(enabled, groupCount(n, counts, groupId));
  }
  return total;
}
