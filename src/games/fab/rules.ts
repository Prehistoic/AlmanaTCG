import { sumQty } from '../../core/deck';
import type { Card, CardIndex, DeckSections } from '../types';

/** Classic Constructed: hero excluded, at most 80 arena cards (weapons, equipment) plus deck cards. */
export const POOL_LIMIT = 80;

const cardsIn = (deck: DeckSections, section: string, index: CardIndex): [Card, number][] =>
  Object.entries(deck[section] ?? {}).flatMap(([id, qty]) => {
    const card = index.byId.get(id);
    return card && qty > 0 ? [[card, qty] as [Card, number]] : [];
  });

const lineage = (card: Card): string[] => (card.attrs.lineage ? card.attrs.lineage.split(',') : []);

/** "Dromai or Fai" -> [Dromai, Fai]; compared with the first word(s) of the hero's name. */
const specializesIn = (hero: Card, specialization: string): boolean => {
  const first = hero.name.split(',')[0].trim().toLowerCase();
  return specialization.split(' or ').some((n) => n.trim().toLowerCase() === first);
};

/**
 * Classic Constructed rules beyond the section sizes (hero 1, deck at least 60) and the per-card
 * copy limits (3 per name and pitch, 1 for Legendary cards):
 * - one hero, in the Hero section only, and legal in Classic Constructed;
 * - deck and arena cards together are at most 80;
 * - no banned, suspended or living legend cards;
 * - every card is Generic or its classes and talents all belong to the hero;
 * - hero Specialization cards only with that hero.
 *
 * Not checked: Restricted cards, hero-specific card text (such as Dash's items), and the equipment
 * slots (the arena may hold spare equipment and weapons for matchups).
 */
export function validateFabDeck(deck: DeckSections, index: CardIndex): string[] {
  const issues: string[] = [];
  const misplaced = Object.keys(deck.main ?? {})
    .concat(Object.keys(deck.arena ?? {}))
    .filter((id) => index.byId.get(id)?.category === 'Hero');
  if (misplaced.length) issues.push('A hero belongs in the Hero section, not in the deck');

  const pool = sumQty(deck.main ?? {}) + sumQty(deck.arena ?? {});
  if (pool > POOL_LIMIT) {
    issues.push(`Deck and arena cards total ${pool}; at most ${POOL_LIMIT} are allowed`);
  }

  const banned: string[] = [];
  const outsiders: string[] = [];
  const hero = cardsIn(deck, 'hero', index)[0]?.[0];
  const heroLineage = new Set(hero ? lineage(hero) : []);
  for (const [card] of [
    ...cardsIn(deck, 'hero', index),
    ...cardsIn(deck, 'main', index),
    ...cardsIn(deck, 'arena', index),
  ]) {
    if (card.attrs.legality && card.attrs.legality !== 'Legal') {
      banned.push(`${card.name} (${card.attrs.legality})`);
    }
  }
  if (banned.length) issues.push(`Not legal in Classic Constructed: ${banned.join(', ')}`);
  if (!hero) return issues;

  for (const [card] of [...cardsIn(deck, 'main', index), ...cardsIn(deck, 'arena', index)]) {
    const own = lineage(card);
    const spec = card.attrs.specialization;
    if (own.some((t) => !heroLineage.has(t)) || (spec && !specializesIn(hero, spec))) {
      outsiders.push(card.name);
    }
  }
  if (outsiders.length) {
    issues.push(`Cards that ${hero.name} cannot use: ${[...new Set(outsiders)].join(', ')}`);
  }
  return issues;
}
