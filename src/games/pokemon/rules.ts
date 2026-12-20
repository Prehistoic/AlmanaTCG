import type { Card, CardIndex, DeckSections } from '../types';

const cardsOf = (deck: DeckSections, index: CardIndex): [Card, number][] =>
  Object.values(deck).flatMap((section) =>
    Object.entries(section).flatMap(([id, qty]) => {
      const card = index.byId.get(id);
      return card && qty > 0 ? [[card, qty] as [Card, number]] : [];
    }),
  );

const countOf = (cards: readonly [Card, number][], subtype: string): number =>
  cards.reduce((n, [card, qty]) => (card.subtypes.includes(subtype) ? n + qty : n), 0);

/**
 * Deck rules beyond the 60-card size and the per-name copy limit (4, unlimited for basic Energy):
 * - at least one Basic Pokémon;
 * - at most one ACE SPEC card in the whole deck (not one per name);
 * - at most one Radiant Pokémon in the whole deck.
 *
 * Not checked: format legality (Standard/Expanded rotation and ban lists change too often to
 * hard-code; the Format filter shows it). The limit of 4 counts names, so different cards
 * sharing a name (such as the many Pikachu) share it, as they do in the game.
 */
export function validatePokemonDeck(deck: DeckSections, index: CardIndex): string[] {
  const cards = cardsOf(deck, index);
  if (cards.length === 0) return [];
  const issues: string[] = [];
  const basics = cards.filter(([c]) => c.category === 'Pokémon' && c.subtypes.includes('Basic'));
  if (basics.length === 0) issues.push('A deck needs at least one Basic Pokémon');
  const aceSpecs = countOf(cards, 'ACE SPEC');
  if (aceSpecs > 1) issues.push(`A deck may have only one ACE SPEC card (found ${aceSpecs})`);
  const radiants = countOf(cards, 'Radiant');
  if (radiants > 1) issues.push(`A deck may have only one Radiant Pokémon (found ${radiants})`);
  return issues;
}
