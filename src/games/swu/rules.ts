import type { CardIndex, DeckSections } from '../types';

const SECTION_CATEGORY: Record<string, string> = { leader: 'Leader', base: 'Base' };

/**
 * Deck-building rules beyond the section sizes (1 leader, 1 base, at least 50 cards in the deck,
 * at most 10 in the sideboard) and the 3-copy limit, which the generic checks cover:
 * - the leader section holds leaders and the base section bases;
 * - leaders and bases are not in the deck or the sideboard.
 *
 * Not checked: aspect penalties are legal to build with, and the Twin Suns format (two leaders,
 * 80 cards) is not supported.
 */
export function validateSwuDeck(deck: DeckSections, index: CardIndex): string[] {
  const issues: string[] = [];
  for (const [section, cards] of Object.entries(deck)) {
    const wanted = SECTION_CATEGORY[section];
    const wrong = Object.keys(cards).filter((id) => {
      const category = index.byId.get(id)?.category;
      if (!category || (cards[id] ?? 0) <= 0) return false;
      return wanted ? category !== wanted : category === 'Leader' || category === 'Base';
    });
    if (!wrong.length) continue;
    issues.push(
      wanted
        ? `The ${section} section holds ${wanted.toLowerCase()}s only: ${wrong.join(', ')}`
        : `Leaders and bases go in their own section, not in the ${section} section: ${wrong.join(', ')}`,
    );
  }
  return issues;
}
