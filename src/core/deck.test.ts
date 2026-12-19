import { describe, expect, it } from 'vitest';
import { validateDeck } from './deck';
import type { Card } from '../games/types';

const card = (id: string, limit: number): Card => ({
  id, name: id, category: '', typeLine: '', text: '', imageUrl: '', attrs: {}, passcodes: [], limit, section: 'main',
});
const sections = [{ id: 'main', label: 'Main', min: 3, max: 4 }, { id: 'side', label: 'Side', min: 0, max: 2 }];
const cards = new Map([['a', card('a', 2)], ['b', card('b', 3)]]);

describe('validateDeck', () => {
  it('accepts a valid deck', () => {
    expect(validateDeck({ main: { a: 2, b: 1 } }, sections, cards).valid).toBe(true);
  });
  it('flags size and copy limit issues, counting across sections', () => {
    const r = validateDeck({ main: { a: 2 }, side: { a: 1 } }, sections, cards);
    expect(r.sectionIssues.main).toMatch(/at least 3/);
    expect(r.overLimit).toEqual(['a']);
    expect(r.valid).toBe(false);
  });
});
