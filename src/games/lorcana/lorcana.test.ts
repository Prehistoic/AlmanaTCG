import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { filterMatcher, filterOptions, searchCards } from '../search';
import { findGame } from '../registry';
import { buildIndex, type Card, type DeckSections } from '../types';
import { lorcana } from '.';
import { inksOf } from './rules';

const mk = (name: string, ink: string, category = 'Character', cost = '3'): Card => ({
  id: name,
  name,
  category,
  typeLine: category,
  text: '',
  imageUrl: '',
  attrs: { category, ink, cost, inkwell: 'Inkable' },
  subtypes: [],
  section: 'main',
});
const cards = [
  mk('Elsa - Snow Queen', 'Amethyst'),
  mk('Mickey Mouse - Brave Little Tailor', 'Ruby', 'Character', '1'),
  mk('Let It Go', 'Amethyst / Sapphire', 'Action', '5'),
  mk('Dragon Fire', 'Emerald', 'Action', '2'),
  mk('Fire the Cannons!', 'Ruby', 'Action', '10'),
];
const index = buildIndex(cards);
const text = lorcana.formats[0];
const ruleIssues = (deck: DeckSections) => lorcana.validate?.(deck, index) ?? [];

describe('lorcana module', () => {
  it('is registered without rarity handling', () => {
    expect(findGame('lorcana')).toBe(lorcana);
    expect(lorcana.rarities).toEqual([]);
    expect(lorcana.defaultTarget).toBe('');
    expect(lorcana.filters.filter((f) => f.primary)).toHaveLength(1);
  });
});

describe('deck rules', () => {
  it('needs 60 cards and at most 4 copies', () => {
    const r = validateDeck({ main: { a: 5, b: 4 } }, lorcana.sections, lorcana.copyLimit);
    expect(r.sectionIssues.main).toMatch(/at least 60/);
    expect(r.overLimit).toEqual(['a']);
  });
  it('accepts two inks and counts a dual-ink card for both', () => {
    expect(ruleIssues({ main: { 'Elsa - Snow Queen': 4, 'Dragon Fire': 4 } })).toEqual([]);
    expect(inksOf({ main: { 'Let It Go': 1 } }, index)).toEqual(['Amethyst', 'Sapphire']);
  });
  it('rejects a third ink and marks the deck invalid', () => {
    const deck = { main: { 'Elsa - Snow Queen': 4, 'Dragon Fire': 4, 'Let It Go': 4 } };
    const r = validateDeck(deck, lorcana.sections, lorcana.copyLimit, ruleIssues(deck));
    expect(r.ruleIssues).toHaveLength(1);
    expect(r.ruleIssues[0]).toMatch(/at most 2 inks.*Amethyst, Emerald, Sapphire/);
    expect(r.valid).toBe(false);
  });
  it('ignores cards that are not in the deck or unknown', () => {
    expect(ruleIssues({ main: { 'Dragon Fire': 0, Nope: 4 } })).toEqual([]);
  });
});

describe('text list', () => {
  it('imports "4 Name - Version" lines and reports unknown cards', () => {
    const r = text.import(
      '4 Elsa - Snow Queen\n2x let it go\n1 Mickey Mouse - Brave Little Tailor\n3 Nope - Nothing',
      index,
    );
    expect(r.sections).toEqual({
      main: { 'Elsa - Snow Queen': 4, 'Let It Go': 2, 'Mickey Mouse - Brave Little Tailor': 1 },
    });
    expect(r.unknown).toEqual(['3 Nope - Nothing']);
  });
  it('round-trips through export', () => {
    const deck = { main: { 'Elsa - Snow Queen': 4, 'Dragon Fire': 3 } };
    expect(text.import(text.export(deck, index), index).sections).toEqual(deck);
  });
});

describe('filters', () => {
  it('filters by ink, type and cost and lists the options', () => {
    const match = filterMatcher({ ink: 'Ruby', category: 'Action' });
    expect(cards.filter(match).map((c) => c.name)).toEqual(['Fire the Cannons!']);
    expect(searchCards(cards, '', false, { cost: '2' }).map((c) => c.name)).toEqual([
      'Dragon Fire',
    ]);
    const options = filterOptions(
      cards,
      lorcana.filters.map(({ key: name }) => name),
    );
    expect(options.ink).toEqual(['Amethyst', 'Amethyst / Sapphire', 'Emerald', 'Ruby']);
    expect(options.cost).toEqual(['1', '2', '3', '5', '10']);
    expect(options.category).toEqual(['Action', 'Character']);
  });
});
