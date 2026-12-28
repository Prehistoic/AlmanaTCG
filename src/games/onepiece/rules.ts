import { MULTI } from '../search';
import type { Card, CardIndex, DeckSections } from '../types';
import { LEADER_SECTION, LEADER_TYPE, MAIN_SECTION } from './sync';

const colorsOf = (card: Card): string[] => (card.attrs.color ? card.attrs.color.split(MULTI) : []);

const cardsIn = (deck: DeckSections, section: string, index: CardIndex): Card[] =>
  Object.entries(deck[section] ?? {}).flatMap(([id, qty]) => {
    const card = index.byId.get(id);
    return card && qty > 0 ? [card] : [];
  });

/**
 * Deck-building rules beyond one Leader, exactly 50 main-deck cards and 4 copies of a card number
 * (the sections and `copyLimit` cover those):
 * - the Leader section holds only a Leader, and the main deck none;
 * - every card of the main deck shares at least one colour with the Leader.
 *
 * Not checked: banned and restricted cards, banned pairs and rotation (they change often and are
 * not tracked), and cards that name another Leader in their text.
 */
export function validateOnePiece(deck: DeckSections, index: CardIndex): string[] {
  const issues: string[] = [];
  const leaders = cardsIn(deck, LEADER_SECTION, index);
  const main = cardsIn(deck, MAIN_SECTION, index);
  if (leaders.some((c) => c.category !== LEADER_TYPE)) {
    issues.push('Only a Leader belongs in the Leader section');
  }
  if (main.some((c) => c.category === LEADER_TYPE)) {
    issues.push('A Leader belongs in the Leader section, not in the deck');
  }
  const leader = leaders.find((c) => c.category === LEADER_TYPE);
  if (!leader) return issues;
  const allowed = new Set(colorsOf(leader));
  const outside = main
    .filter((c) => c.category !== LEADER_TYPE && !colorsOf(c).some((color) => allowed.has(color)))
    .map((c) => c.name);
  if (outside.length) {
    issues.push(`Cards that do not share a colour with ${leader.name}: ${outside.join(', ')}`);
  }
  return issues;
}
