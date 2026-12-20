import type { Card, CardIndex, DeckSections } from '../types';

const ASPECTS = new Set(['Aggression', 'Justice', 'Leadership', 'Protection', 'Pool']);

const cardsIn = (deck: DeckSections, section: string, index: CardIndex): [Card, number][] =>
  Object.entries(deck[section] ?? {}).flatMap(([id, qty]) => {
    const card = index.byId.get(id);
    return card && qty > 0 ? [[card, qty] as [Card, number]] : [];
  });

/**
 * Deck-building rules beyond the 40-50 card size and the per-card copy limits:
 * - one hero identity, in the Hero section only;
 * - all the hero's signature cards, in their printed quantity;
 * - no card of another hero's set;
 * - at most one aspect besides basic cards (more when the hero says so).
 *
 * Not checked: heroes with special deck options (extra cards beyond their aspect, such as
 * Cyclops' X-Men allies) skip the aspect rule, and permanent cards count towards the deck size.
 */
export function validateMarvelDeck(deck: DeckSections, index: CardIndex): string[] {
  const issues: string[] = [];
  const heroes = cardsIn(deck, 'hero', index);
  const misplaced = Object.keys(deck.main ?? {}).filter(
    (id) => index.byId.get(id)?.category === 'Hero',
  );
  if (misplaced.length) issues.push('A hero belongs in the Hero section, not in the deck');
  const hero = heroes[0]?.[0];
  if (!hero) return issues;
  const set = hero.attrs.set;

  const missing: string[] = [];
  for (const card of index.byId.values()) {
    const needed = Number(card.attrs.signature);
    if (card.attrs.set !== set || !needed) continue;
    const have = Object.values(deck).reduce((n, s) => n + (s[card.id] ?? 0), 0);
    if (have < needed) missing.push(`${needed - have}x ${card.name}`);
  }
  if (missing.length) issues.push(`Missing ${hero.name} signature cards: ${missing.join(', ')}`);

  const aspects = new Set<string>();
  const foreign: string[] = [];
  for (const [card] of cardsIn(deck, 'main', index)) {
    if (card.attrs.aspect === 'Hero' && card.attrs.set !== set) foreign.push(card.name);
    else if (ASPECTS.has(card.attrs.aspect)) aspects.add(card.attrs.aspect);
  }
  if (foreign.length) issues.push(`Cards of another hero: ${foreign.join(', ')}`);
  const allowed = Number(hero.attrs.aspects ?? 1);
  if (!hero.attrs.options && aspects.size > allowed) {
    issues.push(
      `${hero.name} may use ${allowed} aspect${allowed === 1 ? '' : 's'}, the deck has ${aspects.size}: ${[...aspects].join(', ')}`,
    );
  }
  return issues;
}
