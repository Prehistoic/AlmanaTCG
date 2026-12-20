import type { CardIndex, DeckSections } from '../types';
import { DEFAULT_COPIES, EGG_SECTION, EGG_TYPE, MAIN_SECTION } from './sync';

const quantities = (deck: DeckSections, id: string): number =>
  Object.values(deck).reduce((n, section) => n + (section[id] ?? 0), 0);

/**
 * Deck-building rules beyond the 50 main cards, the 0-5 Digi-Egg cards and the per-number copy
 * limits (4, or 50 for cards whose rules say so), which the sections and `copyLimit` cover:
 * - the Digi-Egg deck holds only Digi-Egg cards, and the main deck none;
 * - cards that share a limit with another card number ("no more than 4 total copies of this and
 *   [P-009]", the reprints in the starter decks) count together.
 *
 * Not checked: the banned and restricted card list is not in the data, and the color rule of a
 * pre-constructed deck does not exist in the constructed format.
 */
export function validateDigimon(deck: DeckSections, index: CardIndex): string[] {
  const issues: string[] = [];
  const wrong = (section: string, isEgg: boolean) =>
    Object.entries(deck[section] ?? {})
      .filter(([id, qty]) => qty > 0 && (index.byId.get(id)?.category === EGG_TYPE) === isEgg)
      .map(([id]) => index.byId.get(id)?.name ?? id);
  const strayInEgg = wrong(EGG_SECTION, false);
  if (strayInEgg.length) {
    issues.push(`Only Digi-Egg cards belong in the Digi-Egg deck: ${strayInEgg.join(', ')}`);
  }
  const strayInMain = wrong(MAIN_SECTION, true);
  if (strayInMain.length) {
    issues.push(`Digi-Egg cards belong in the Digi-Egg deck: ${strayInMain.join(', ')}`);
  }

  const reported = new Set<string>();
  for (const section of Object.values(deck)) {
    for (const [id, qty] of Object.entries(section)) {
      const card = index.byId.get(id);
      if (!card?.attrs.shares || qty <= 0) continue;
      const group = [id, ...card.attrs.shares.split(',')].sort();
      const key = group.join('+');
      if (reported.has(key)) continue;
      reported.add(key);
      const total = group.reduce((n, number) => n + quantities(deck, number), 0);
      if (total > DEFAULT_COPIES) {
        issues.push(
          `${group.join(' and ')} share a limit of ${DEFAULT_COPIES} copies (found ${total})`,
        );
      }
    }
  }
  return issues;
}
