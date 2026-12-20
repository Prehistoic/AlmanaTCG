import type { Card, CardIndex, DeckSections } from '../types';
import { DOMAIN_SEPARATOR } from './sync';

const COLORLESS = 'Colorless';
/** A deck may hold this many signature cards in total. */
const MAX_SIGNATURE = 3;

const cardsIn = (deck: DeckSections, section: string, index: CardIndex): [Card, number][] =>
  Object.entries(deck[section] ?? {}).flatMap(([id, qty]) => {
    const card = index.byId.get(id);
    return card && qty > 0 ? [[card, qty] as [Card, number]] : [];
  });

const domainsOf = (card: Card): string[] =>
  card.attrs.domain ? card.attrs.domain.split(DOMAIN_SEPARATOR) : [];

/**
 * Deck-building rules beyond the section sizes and the copy limits:
 * - one Champion Legend, in the Legend section only;
 * - domain identity: every card of the main deck and every rune is of the Legend's domains
 *   (Colorless cards go in any deck);
 * - a Chosen Champion: at least one Champion unit sharing a tag (its champion) with the Legend;
 * - signature cards belong to the Legend's champion, at most three in all.
 *
 * Not checked: how the Chosen Champion is set aside at the start of a game, and whether two
 * identical battlefields are allowed (the app limits each to one copy).
 */
export function validateRiftbound(deck: DeckSections, index: CardIndex): string[] {
  const issues: string[] = [];
  const misplaced = Object.keys(deck.main ?? {}).filter(
    (id) => index.byId.get(id)?.category === 'Legend',
  );
  if (misplaced.length) issues.push('A Legend belongs in the Legend section, not in the deck');
  const legend = cardsIn(deck, 'legend', index)[0]?.[0];
  if (!legend) return issues;

  const identity = new Set(domainsOf(legend));
  const outside = (cards: [Card, number][]): string[] =>
    cards.flatMap(([c]) =>
      domainsOf(c).some((d) => d !== COLORLESS && !identity.has(d)) ? [c.name] : [],
    );
  const main = cardsIn(deck, 'main', index);
  const offDomain = outside(main);
  if (offDomain.length) {
    issues.push(`Cards outside ${legend.name}'s domains: ${offDomain.join(', ')}`);
  }
  const offRunes = outside(cardsIn(deck, 'runes', index));
  if (offRunes.length) {
    issues.push(`Runes outside ${legend.name}'s domains: ${offRunes.join(', ')}`);
  }

  const tags = new Set(legend.subtypes);
  const shares = (c: Card) => c.subtypes.some((t) => tags.has(t));
  if (!main.some(([c]) => c.attrs.supertype === 'Champion' && c.category === 'Unit' && shares(c))) {
    issues.push(`The deck needs a Chosen Champion unit of ${legend.name}'s champion`);
  }

  const signature = main.filter(([c]) => c.attrs.supertype === 'Signature');
  const foreign = signature.filter(([c]) => !shares(c)).map(([c]) => c.name);
  if (foreign.length) issues.push(`Signature cards of another champion: ${foreign.join(', ')}`);
  const signatureCount = signature.reduce((n, [, qty]) => n + qty, 0);
  if (signatureCount > MAX_SIGNATURE) {
    issues.push(`At most ${MAX_SIGNATURE} signature cards (found ${signatureCount})`);
  }
  return issues;
}
