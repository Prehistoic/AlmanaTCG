import type { RarityCode } from './types';

export interface CardStatus {
  need: number;
  owned: number;
  /** Copies still to buy. */
  missing: number;
  /** Needed copies that are owned but below the target rarity. */
  belowTarget: number;
  /** Owned copies (capped at need) that are below target, by rarity, for tooltips. */
  belowTargetDetail: Record<RarityCode, number>;
}

/**
 * @param rarityOrder rarities from lowest to highest
 * @param owned copies owned per rarity
 * @param target baseline rarity; an owned rarity at or above it satisfies it
 */
export function computeCardStatus(
  need: number,
  owned: Readonly<Record<RarityCode, number>>,
  target: RarityCode,
  rarityOrder: readonly RarityCode[],
): CardStatus {
  const targetRank = rarityOrder.indexOf(target);
  if (targetRank < 0) throw new RangeError(`Unknown target rarity: ${target}`);
  for (const rarity of Object.keys(owned)) {
    if (!rarityOrder.includes(rarity)) throw new RangeError(`Unknown owned rarity: ${rarity}`);
  }

  // Highest rarities first, so the best copies fill the need.
  const ranked = rarityOrder
    .map((rarity, rank) => ({ rarity, rank, qty: owned[rarity] ?? 0 }))
    .filter((r) => r.qty > 0)
    .sort((a, b) => b.rank - a.rank);

  const ownedTotal = ranked.reduce((acc, r) => acc + r.qty, 0);
  let remaining = need;
  const belowTargetDetail: Record<RarityCode, number> = {};
  let belowTarget = 0;
  for (const r of ranked) {
    const used = Math.min(remaining, r.qty);
    remaining -= used;
    if (used > 0 && r.rank < targetRank) {
      belowTargetDetail[r.rarity] = used;
      belowTarget += used;
    }
  }
  return {
    need,
    owned: ownedTotal,
    missing: Math.max(0, need - ownedTotal),
    belowTarget,
    belowTargetDetail,
  };
}

export interface Surplus {
  /** Owned copies beyond the need. */
  surplus: number;
  /** The sellable copies per rarity. */
  byRarity: Record<RarityCode, number>;
}

/**
 * The copies that are not needed. As in computeCardStatus the best copies fill the need first, so
 * the surplus is the lowest rarities first; copies below the target that fill the need are kept.
 * @param rarityOrder rarities from lowest to highest
 */
export function computeSurplus(
  need: number,
  owned: Readonly<Record<RarityCode, number>>,
  rarityOrder: readonly RarityCode[],
): Surplus {
  for (const rarity of Object.keys(owned)) {
    if (!rarityOrder.includes(rarity)) throw new RangeError(`Unknown owned rarity: ${rarity}`);
  }
  let kept = need;
  const byRarity: Record<RarityCode, number> = {};
  let surplus = 0;
  for (const rarity of [...rarityOrder].reverse()) {
    const qty = owned[rarity] ?? 0;
    const keep = Math.min(kept, qty);
    kept -= keep;
    if (qty > keep) {
      byRarity[rarity] = qty - keep;
      surplus += qty - keep;
    }
  }
  return { surplus, byRarity };
}
