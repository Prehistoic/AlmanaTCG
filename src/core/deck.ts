import type { Card, DeckSections, SectionDef } from '../games/types';

export interface DeckReport {
  counts: Record<string, number>;
  /** Sections whose size is outside the allowed range. */
  sectionIssues: Record<string, string>;
  /** Cards exceeding their copy limit. */
  overLimit: string[];
  valid: boolean;
}

export function sectionCount(deck: DeckSections, section: string): number {
  return Object.values(deck[section] ?? {}).reduce((n, q) => n + q, 0);
}

export function copiesOf(deck: DeckSections, cardId: string): number {
  return Object.values(deck).reduce((n, s) => n + (s[cardId] ?? 0), 0);
}

export function validateDeck(
  deck: DeckSections,
  sections: readonly SectionDef[],
  cards: ReadonlyMap<string, Card>,
): DeckReport {
  const counts: Record<string, number> = {};
  const sectionIssues: Record<string, string> = {};
  for (const s of sections) {
    const n = sectionCount(deck, s.id);
    counts[s.id] = n;
    if (n < s.min) sectionIssues[s.id] = `${s.label} needs at least ${s.min} cards`;
    else if (n > s.max) sectionIssues[s.id] = `${s.label} allows at most ${s.max} cards`;
  }
  const totals = new Map<string, number>();
  for (const section of Object.values(deck)) {
    for (const [id, q] of Object.entries(section)) totals.set(id, (totals.get(id) ?? 0) + q);
  }
  const overLimit = [...totals]
    .filter(([id, q]) => q > (cards.get(id)?.limit ?? 3))
    .map(([id]) => id);
  return {
    counts,
    sectionIssues,
    overLimit,
    valid: Object.keys(sectionIssues).length === 0 && overLimit.length === 0,
  };
}
