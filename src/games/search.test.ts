import { describe, expect, it } from 'vitest';
import { filterOptions, hasActiveFilters, searchCards } from './search';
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
  it('needs every picked colour on the card', () => {
    expect(names({ color: 'Red' })).toEqual(['Bolt', 'Fire // Ice', 'lower']);
    expect(names({ color: 'Red / Blue' })).toEqual(['Fire // Ice']);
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
  it('needs every picked colour on the card', () => {
    expect(names({ color: 'Red' })).toEqual(['Bolt', 'Fire // Ice', 'lower']);
    expect(names({ color: 'Red / Blue' })).toEqual(['Fire // Ice']);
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
