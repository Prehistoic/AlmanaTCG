import { describe, expect, it } from 'vitest';
import { hasActiveFilters, searchCards } from './search';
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
