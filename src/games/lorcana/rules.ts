import type { CardIndex, DeckSections } from '../types';
import { INK_SEPARATOR } from './sync';

export const MAX_INKS = 2;

/** Inks used by the cards of a deck (a dual-ink card counts for both of its inks). */
export function inksOf(deck: DeckSections, index: CardIndex): string[] {
  const inks = new Set<string>();
  for (const section of Object.values(deck)) {
    for (const [id, qty] of Object.entries(section)) {
      if (qty <= 0) continue;
      const ink = index.byId.get(id)?.attrs.ink;
      if (ink) for (const i of ink.split(INK_SEPARATOR)) inks.add(i);
    }
  }
  return [...inks].sort();
}

/** A Lorcana deck may use at most two inks. */
export function validateLorcana(deck: DeckSections, index: CardIndex): string[] {
  const inks = inksOf(deck, index);
  return inks.length > MAX_INKS
    ? [`A deck may use at most ${MAX_INKS} inks (found ${inks.length}: ${inks.join(', ')})`]
    : [];
}
