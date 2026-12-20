import type { CardIndex, DeckSections, GameModule, SectionDef } from '../games/types';
import { sortCards } from './sort';

export interface DeckReport {
  counts: Record<string, number>;
  /** Sections whose size is outside the allowed range. */
  sectionIssues: Record<string, string>;
  /** Cards exceeding their copy limit. */
  overLimit: string[];
  /** Broken game-specific rules (`GameModule.validate`). */
  ruleIssues: string[];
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

/**
 * The card that illustrates a deck: the chosen one while it is in the deck, else the first card
 * shown in the main section.
 */
export function deckCoverId(
  deck: DeckSections,
  chosen: string | undefined,
  game: GameModule,
  index: CardIndex,
  rules: { sections: readonly SectionDef[] } = game,
): string | undefined {
  if (chosen && Object.values(deck).some((s) => (s[chosen] ?? 0) > 0)) return chosen;
  const main = Object.keys(deck[rules.sections[0]?.id ?? ''] ?? {}).flatMap((id) => {
    const card = index.byId.get(id);
    return card ? [card] : [];
  });
  return sortCards(main, game.categoryOrder)[0]?.id;
}

/**
 * The deck image after a card is added: the first card put in a deck (or the first one after the
 * chosen image left the deck) becomes the image, and nothing else changes it.
 */
export function coverAfterAdd(
  deck: DeckSections,
  coverId: string | undefined,
  addedId: string,
): string {
  return coverId && copiesOf(deck, coverId) > 0 ? coverId : addedId;
}

/** Copies of each card across all sections of a deck. */
export function cardTotals(deck: DeckSections): Map<string, number> {
  const totals = new Map<string, number>();
  for (const section of Object.values(deck)) {
    for (const [id, q] of Object.entries(section)) totals.set(id, (totals.get(id) ?? 0) + q);
  }
  return totals;
}

/**
 * Copies across all sections, counted per limit group: cards sharing a `limitKey` (printings of
 * one card name) count together, the others alone under their id.
 */
export function limitTotals(deck: DeckSections, index?: CardIndex): Map<string, number> {
  const totals = new Map<string, number>();
  for (const [id, q] of cardTotals(deck)) {
    const key = limitGroup(index?.byId.get(id), id);
    totals.set(key, (totals.get(key) ?? 0) + q);
  }
  return totals;
}

/** The key under which a card's copies are counted against its limit. */
export const limitGroup = (card: { limitKey?: string } | undefined, id: string): string =>
  card?.limitKey ? `key:${card.limitKey}` : `id:${id}`;

export function copiesOf(deck: DeckSections, cardId: string): number {
  return Object.values(deck).reduce((n, s) => n + (s[cardId] ?? 0), 0);
}

/** Copies of a card allowed in a deck: its own limit when it has one, else the game's. */
export const cardLimit = (card: { copyLimit?: number } | undefined, gameLimit: number): number =>
  card?.copyLimit ?? gameLimit;

export function validateDeck(
  deck: DeckSections,
  sections: readonly SectionDef[],
  copyLimit: number,
  ruleIssues: readonly string[] = [],
  index?: CardIndex,
): DeckReport {
  const counts: Record<string, number> = {};
  const sectionIssues: Record<string, string> = {};
  for (const s of sections) {
    const n = sectionCount(deck, s.id);
    counts[s.id] = n;
    if (n < s.min) sectionIssues[s.id] = `${s.label} needs at least ${s.min} cards`;
    else if (n > s.max) sectionIssues[s.id] = `${s.label} allows at most ${s.max} cards`;
  }
  // A card may carry its own limit (Marvel Champions), which replaces the game's. Cards with a
  // limit key share their copies; such a group is reported by the name of its first card.
  const groups = new Map<string, { label: string; copies: number; limit: number }>();
  for (const [id, q] of cardTotals(deck)) {
    const card = index?.byId.get(id);
    const key = limitGroup(card, id);
    const group = groups.get(key) ?? {
      label: card?.limitKey ? card.name : id,
      copies: 0,
      limit: cardLimit(card, copyLimit),
    };
    group.copies += q;
    groups.set(key, group);
  }
  const overLimit = [...groups.values()].filter((g) => g.copies > g.limit).map((g) => g.label);
  return {
    counts,
    sectionIssues,
    overLimit,
    ruleIssues: [...ruleIssues],
    valid:
      Object.keys(sectionIssues).length === 0 && overLimit.length === 0 && ruleIssues.length === 0,
  };
}
