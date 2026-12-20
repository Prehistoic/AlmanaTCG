import type { Card, CardIndex, DeckSections } from '../types';

/** Stands for "any number of copies" (basic lands and cards such as Relentless Rats). */
export const UNLIMITED = 999;

const NUMBER_WORDS: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const ANY_NUMBER = /\bA deck can have any number of cards named\b/;
const UP_TO = /\bA deck can have up to (\w+) cards named\b/;

/**
 * Copies allowed in a deck when it differs from the usual four: basic lands and cards whose rules
 * say "A deck can have any number of cards named ..." or "... up to nine cards named ...".
 * Undefined when the usual limit applies.
 */
export function copyLimitOf(typeLine: string, text: string): number | undefined {
  if (/^Basic\b/.test(typeLine)) return UNLIMITED;
  if (ANY_NUMBER.test(text)) return UNLIMITED;
  const word = UP_TO.exec(text)?.[1].toLowerCase();
  return word ? NUMBER_WORDS[word] : undefined;
}

/**
 * The card types a card is filed under, strongest first: an Artifact Creature is a Creature and an
 * Artifact Land is a Land.
 */
export const CATEGORIES = [
  'Creature',
  'Land',
  'Planeswalker',
  'Battle',
  'Instant',
  'Sorcery',
  'Artifact',
  'Enchantment',
] as const;

/** Category of a card from the type line of its front face (the part before the dash). */
export function categoryOf(typeLine: string): string {
  const types = (typeLine.split(' // ')[0].split(' — ')[0] ?? '').split(/\s+/).filter(Boolean);
  const lower = types.map((t) => t.toLowerCase());
  const found = CATEGORIES.find((c) => lower.includes(c.toLowerCase()));
  return found ?? types.at(-1) ?? 'Other';
}

/** Creature types, land types and so on: everything after the dash of every face, once each. */
export function subtypesOf(typeLine: string): string[] {
  const out = new Set<string>();
  for (const face of typeLine.split(' // ')) {
    const dash = face.indexOf(' — ');
    if (dash >= 0) for (const s of face.slice(dash + 3).split(/\s+/)) if (s) out.add(s);
  }
  return [...out];
}

export const COLOR_NAMES: Record<string, string> = {
  W: 'White',
  U: 'Blue',
  B: 'Black',
  R: 'Red',
  G: 'Green',
};
export const COLOR_SEPARATOR = ' / ';

/** "Blue / Red" for a two-colour card, "Colorless" for none. */
export const colorLabel = (colors: readonly string[]): string =>
  colors.length === 0 ? 'Colorless' : colors.map((c) => COLOR_NAMES[c] ?? c).join(COLOR_SEPARATOR);

export const isBasicLand = (card: Card): boolean => card.copyLimit === UNLIMITED;

export const COMMANDER_SECTION = 'commander';
/** Cards in a Commander deck, the commander included. */
export const COMMANDER_DECK_SIZE = 100;

const sectionTotal = (deck: DeckSections, id: string): number =>
  Object.values(deck[id] ?? {}).reduce((n, q) => n + q, 0);

/** A legendary creature, or a card that says it can be a commander. */
export function canBeCommander(card: Card): boolean {
  const front = card.typeLine.split(' // ')[0];
  return (
    (/\bLegendary\b/i.test(front) && /\bCreature\b/i.test(front)) ||
    /can be your commander/i.test(card.text)
  );
}

/**
 * Commander rules beyond the section sizes and the one-copy limit: 100 cards in all (the commander
 * counts) and commanders that are allowed to lead a deck. Not checked: colour identity, which the
 * card data does not carry, and the banned list.
 */
export function validateCommander(deck: DeckSections, index: CardIndex): string[] {
  const issues: string[] = [];
  const commanders = sectionTotal(deck, COMMANDER_SECTION);
  const total = commanders + sectionTotal(deck, 'main');
  if (commanders > 0 && total !== COMMANDER_DECK_SIZE) {
    issues.push(`A Commander deck has exactly ${COMMANDER_DECK_SIZE} cards (found ${total})`);
  }
  const unfit = Object.keys(deck[COMMANDER_SECTION] ?? {}).some((id) => {
    const card = index.byId.get(id);
    return card ? !canBeCommander(card) : false;
  });
  if (unfit)
    issues.push('A commander must be a legendary creature or say it can be your commander');
  return issues;
}
