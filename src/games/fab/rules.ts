import { sumQty } from '../../core/deck';
import type { Card, CardIndex, DeckSections } from '../types';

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

/** What differs between the formats; banlists are deliberately not tracked. */
export interface FabFormat {
  name: string;
  /** Deck cards and arena cards together (the hero is not counted). */
  poolLimit: number;
  /** The kind of hero the format uses. */
  hero: 'Adult' | 'Young';
}

/** Classic Constructed: an adult hero, at least 60 deck cards, at most 80 deck and arena cards. */
export const CONSTRUCTED: FabFormat = { name: 'Constructed', poolLimit: 80, hero: 'Adult' };

/**
 * Silver Age (official rules, Tournament Rules and Policy 7.4, checked December 2026): a young
 * hero, exactly 40 deck cards, at most 55 deck and arena cards together, two copies of each card.
 * Its common/rare-only rarity restriction is not checked: rarity is not part of the card data.
 */
export const SILVER_AGE: FabFormat = { name: 'Silver Age', poolLimit: 55, hero: 'Young' };

/**
 * Rules of a format beyond the section sizes and the per-card copy limits (set by the ruleset):
 * - one hero, in the Hero section only, of the kind the format uses (adult or young);
 * - deck and arena cards together are within the format's pool limit;
 * - every card is Generic or its classes and talents all belong to the hero;
 * - hero Specialization cards only with that hero.
 *
 * Not checked: banned or suspended cards (banlists change too often to follow), Restricted cards,
 * hero-specific card text (such as Dash's items), and the equipment slots (the arena may hold
 * spare equipment and weapons for matchups).
 */
export const validateFabFormat =
  (format: FabFormat) =>
  (deck: DeckSections, index: CardIndex): string[] => {
    const issues: string[] = [];
    const misplaced = Object.keys(deck.main ?? {})
      .concat(Object.keys(deck.arena ?? {}))
      .filter((id) => index.byId.get(id)?.category === 'Hero');
    if (misplaced.length) issues.push('A hero belongs in the Hero section, not in the deck');

    const pool = sumQty(deck.main ?? {}) + sumQty(deck.arena ?? {});
    if (pool > format.poolLimit) {
      issues.push(`Deck and arena cards total ${pool}; at most ${format.poolLimit} are allowed`);
    }

    const hero = cardsIn(deck, 'hero', index)[0]?.[0];
    if (!hero) return issues;
    const young = hero.attrs.heroAge === 'Young';
    if (young !== (format.hero === 'Young')) {
      issues.push(
        `${format.name} uses ${format.hero === 'Young' ? 'a young' : 'an adult'} hero, and ${hero.name} is ${young ? 'young' : 'an adult'}`,
      );
    }

    const heroLineage = new Set(lineage(hero));
    const outsiders: string[] = [];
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
  };

export const validateFabDeck = validateFabFormat(CONSTRUCTED);
