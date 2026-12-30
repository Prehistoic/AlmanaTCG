import { describe, expect, it } from 'vitest';
import { filterOptions, hasActiveFilters, searchCards, searchRows } from './search';
import type { Card } from './types';

const mk = (name: string, text: string, category = 'Monster'): Card => ({
  id: name,
  name,
  category,
  typeLine: '',
  text,
  imageUrl: '',
  attrs: { category },
  subtypes: [],
  section: 'main',
});
const cards = [mk('Ash Blossom', 'negate'), mk('Maxx C', 'draw'), mk('Ash Spell', 'x', 'Spell')];

describe('searchCards', () => {
  it('ranks name prefix matches before text matches', () => {
    expect(searchCards(cards, 'ash', true, {}).map((c) => c.name)).toEqual([
      'Ash Blossom',
      'Ash Spell',
    ]);
    expect(searchCards(cards, 'draw', true, {}).map((c) => c.name)).toEqual(['Maxx C']);
    expect(searchCards(cards, 'draw', false, {})).toEqual([]);
  });
  it('applies filters', () => {
    expect(searchCards(cards, 'ash', true, { category: 'Spell' }).map((c) => c.name)).toEqual([
      'Ash Spell',
    ]);
  });
});

describe('searchCards with variants', () => {
  const printings = [
    { ...mk('Pikachu', ''), id: 'a-2', variant: 'ABC 2' },
    { ...mk('Pikachu', ''), id: 'a-10', variant: 'ABC 10' },
    { ...mk('Pikachu', ''), id: 'b-1', variant: 'XYZ 1' },
  ];
  it('finds a printing by its code and orders printings of a name by it', () => {
    expect(searchCards(printings, 'pikachu abc', false, {}).map((c) => c.id)).toEqual([
      'a-2',
      'a-10',
    ]);
    expect(searchCards(printings, 'xyz 1', false, {}).map((c) => c.id)).toEqual(['b-1']);
  });
});

describe('hasActiveFilters', () => {
  it('ignores blank values', () => {
    expect(hasActiveFilters({ category: ' ', level: '' })).toBe(false);
    expect(hasActiveFilters({ category: 'Spell' })).toBe(true);
  });
});

describe('filter matching', () => {
  const card = (name: string, color: string, category = 'Instant'): Card => ({
    ...mk(name, ''),
    category,
    attrs: { category, color },
    subtypes: ['Elf', 'Warrior'],
  });
  const colored = [
    card('Bolt', 'Red'),
    card('Fire // Ice', 'Blue / Red'),
    card('Counterspell', 'Blue'),
    card('lower', 'Red', 'instant'),
  ];
  const names = (filters: Record<string, string>) =>
    searchCards(colored, '', false, filters).map((c) => c.name);

  it('ignores case', () => {
    expect(names({ category: 'INSTANT' })).toEqual([
      'Bolt',
      'Counterspell',
      'Fire // Ice',
      'lower',
    ]);
  });
  it('matches a card with any of the picked colours', () => {
    expect(names({ color: 'Red' })).toEqual(['Bolt', 'Fire // Ice', 'lower']);
    expect(names({ color: 'Red / Blue' })).toEqual([
      'Bolt',
      'Counterspell',
      'Fire // Ice',
      'lower',
    ]);
    expect(names({ color: 'Green' })).toEqual([]);
  });
  it('with the only flag, excludes combinations with other colours', () => {
    expect(names({ color: 'Red', 'color:only': '1' })).toEqual(['Bolt', 'lower']);
    expect(names({ color: 'Blue / Red', 'color:only': '1' })).toEqual(['Fire // Ice']);
    expect(names({ color: 'Blue', 'color:only': '1' })).toEqual(['Counterspell']);
    expect(names({ color: 'red', 'color:only': '' })).toEqual(['Bolt', 'Fire // Ice', 'lower']);
  });
  it('does not count the only flag alone as a filter', () => {
    expect(hasActiveFilters({ 'color:only': '1' })).toBe(false);
    expect(names({ 'color:only': '1' })).toHaveLength(4);
  });
  it('matches a subtype exactly or by part of its name', () => {
    expect(names({ subtype: 'elf' })).toHaveLength(4);
    expect(names({ subtype: 'Wa' })).toEqual([]);
    expect(names({ subtypeText: 'warr' })).toHaveLength(4);
  });
  it('lists one spelling of values that differ only by case', () => {
    expect(filterOptions(colored, ['category']).category).toEqual(['Instant']);
  });
});

describe('filter matching', () => {
  const card = (name: string, color: string, category = 'Instant'): Card => ({
    ...mk(name, ''),
    category,
    attrs: { category, color },
    subtypes: ['Elf', 'Warrior'],
  });
  const colored = [
    card('Bolt', 'Red'),
    card('Fire // Ice', 'Blue / Red'),
    card('Counterspell', 'Blue'),
    card('lower', 'Red', 'instant'),
  ];
  const names = (filters: Record<string, string>) =>
    searchCards(colored, '', false, filters).map((c) => c.name);

  it('ignores case', () => {
    expect(names({ category: 'INSTANT' })).toEqual([
      'Bolt',
      'Counterspell',
      'Fire // Ice',
      'lower',
    ]);
  });
  it('matches a card with any of the picked colours', () => {
    expect(names({ color: 'Red' })).toEqual(['Bolt', 'Fire // Ice', 'lower']);
    expect(names({ color: 'Red / Blue' })).toEqual([
      'Bolt',
      'Counterspell',
      'Fire // Ice',
      'lower',
    ]);
    expect(names({ color: 'Green' })).toEqual([]);
  });
  it('matches a subtype exactly or by part of its name', () => {
    expect(names({ subtype: 'elf' })).toHaveLength(4);
    expect(names({ subtype: 'Wa' })).toEqual([]);
    expect(names({ subtypeText: 'warr' })).toHaveLength(4);
  });
  it('lists one spelling of values that differ only by case', () => {
    expect(filterOptions(colored, ['category']).category).toEqual(['Instant']);
  });
});

describe('colour filter with several colours (One Piece)', () => {
  const op = (name: string, color: string): Card => ({ ...mk(name, ''), attrs: { color } });
  const list = [
    op('Blue card', 'Blue'),
    op('Yellow card', 'Yellow'),
    op('Blue Yellow card', 'Blue / Yellow'),
    op('Red card', 'Red'),
    op('Blue Red card', 'Blue / Red'),
  ];
  const names = (filters: Record<string, string>) =>
    searchCards(list, '', false, filters).map((c) => c.name);

  it('lists cards with any of Blue and Yellow', () => {
    expect(names({ color: 'Blue / Yellow' })).toEqual([
      'Blue card',
      'Blue Red card',
      'Blue Yellow card',
      'Yellow card',
    ]);
  });
  it('lists only Blue/Yellow cards with the only flag', () => {
    expect(names({ color: 'Blue / Yellow', 'color:only': '1' })).toEqual(['Blue Yellow card']);
  });
});

describe('result order', () => {
  it('lists results by rank, then by name, whatever the order of the card list', () => {
    const list = [mk('Zed Ash', 'x'), mk('Ash B', 'x'), mk('Ash A', 'x'), mk('Maxx', 'ash')];
    expect(searchCards(list, 'ash', true, {}).map((c) => c.name)).toEqual([
      'Ash A',
      'Ash B',
      'Zed Ash',
      'Maxx',
    ]);
    // The card list itself is not reordered.
    expect(list.map((c) => c.name)).toEqual(['Zed Ash', 'Ash B', 'Ash A', 'Maxx']);
  });
});

describe('accents', () => {
  const accented = [mk('Pokémon Center', 'x'), mk('Plain', 'résumé')];
  it('matches without regard to case or accents, in names and text', () => {
    expect(searchCards(accented, 'POKEMON', false, {}).map((c) => c.name)).toEqual([
      'Pokémon Center',
    ]);
    expect(searchCards(accented, 'pokémon', false, {}).map((c) => c.name)).toEqual([
      'Pokémon Center',
    ]);
    expect(searchCards(accented, 'resume', true, {}).map((c) => c.name)).toEqual(['Plain']);
  });
});

describe('searchRows', () => {
  const rows = [{ cardId: 'Maxx C' }, { cardId: 'Ash Spell' }, { cardId: 'Ash Blossom' }];
  it('keeps the rows whose card matches, in the order of the rows', () => {
    expect(searchRows(cards, rows, 'ash').map((r) => r.cardId)).toEqual([
      'Ash Spell',
      'Ash Blossom',
    ]);
  });
  it('returns every row for an empty search, and none when nothing matches', () => {
    expect(searchRows(cards, rows, '  ')).toEqual(rows);
    expect(searchRows(cards, rows, 'zzz')).toEqual([]);
  });
  it('ignores rows whose card is unknown', () => {
    expect(searchRows(cards, [{ cardId: 'gone' }], 'ash')).toEqual([]);
  });
});
