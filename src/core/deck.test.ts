import { describe, expect, it } from 'vitest';
import { validateDeck } from './deck';

const sections = [
  { id: 'main', label: 'Main', min: 3, max: 4 },
  { id: 'side', label: 'Side', min: 0, max: 2 },
];

describe('validateDeck', () => {
  it('accepts a valid deck', () => {
    expect(validateDeck({ main: { a: 2, b: 1 } }, sections, 3).valid).toBe(true);
  });
  it('flags size and copy limit issues, counting across sections', () => {
    const r = validateDeck({ main: { a: 2 }, side: { a: 2 } }, sections, 3);
    expect(r.sectionIssues.main).toMatch(/at least 3/);
    expect(r.overLimit).toEqual(['a']);
    expect(r.valid).toBe(false);
  });
});
