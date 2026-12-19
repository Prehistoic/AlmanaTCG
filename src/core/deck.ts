import type { DeckSections, SectionDef } from '../games/types';

export interface DeckReport {
  counts: Record<string, number>;
  /** Sections whose size is outside the allowed range. */
  sectionIssues: Record<string, string>;
  /** Cards exceeding their copy limit. */
  overLimit: string[];
  valid: boolean;
}

/** Sum of the values of a quantity record. */
export function sumQty(quantities: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const q of Object.values(quantities)) total += q;
  return total;
}

export function sectionCount(deck: DeckSections, section: string): number {
  return sumQty(deck[section] ?? {});
}

/** The card that illustrates a deck: the chosen one while it is in the deck, else the first of the main section. */
export function coverCardId(
  deck: DeckSections,
  chosen: string | undefined,
  mainSection: string,
): string | undefined {
  if (chosen && Object.values(deck).some((s) => (s[chosen] ?? 0) > 0)) return chosen;
  return Object.keys(deck[mainSection] ?? {})[0];
}

/** Copies of each card across all sections of a deck. */
export function cardTotals(deck: DeckSections): Map<string, number> {
  const totals = new Map<string, number>();
  for (const section of Object.values(deck)) {
    for (const [id, q] of Object.entries(section)) totals.set(id, (totals.get(id) ?? 0) + q);
  }
  return totals;
}

export function copiesOf(deck: DeckSections, cardId: string): number {
  return Object.values(deck).reduce((n, s) => n + (s[cardId] ?? 0), 0);
}

export function validateDeck(
  deck: DeckSections,
  sections: readonly SectionDef[],
  copyLimit: number,
): DeckReport {
  const counts: Record<string, number> = {};
  const sectionIssues: Record<string, string> = {};
  for (const s of sections) {
    const n = sectionCount(deck, s.id);
    counts[s.id] = n;
    if (n < s.min) sectionIssues[s.id] = `${s.label} needs at least ${s.min} cards`;
    else if (n > s.max) sectionIssues[s.id] = `${s.label} allows at most ${s.max} cards`;
  }
  const overLimit = [...cardTotals(deck)].filter(([, q]) => q > copyLimit).map(([id]) => id);
  return {
    counts,
    sectionIssues,
    overLimit,
    valid: Object.keys(sectionIssues).length === 0 && overLimit.length === 0,
  };
}
