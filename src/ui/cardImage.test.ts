import { describe, expect, it } from 'vitest';
import { alternateImageUrl } from './cardImage';

describe('alternateImageUrl', () => {
  it('swaps png and jpg, keeping the rest of the URL', () => {
    expect(alternateImageUrl('https://x.test/bundles/cards/61034.png')).toBe(
      'https://x.test/bundles/cards/61034.jpg',
    );
    expect(alternateImageUrl('https://x.test/a/b.jpg?v=2')).toBe('https://x.test/a/b.png?v=2');
  });
  it('has no alternative for other formats or an empty URL', () => {
    expect(alternateImageUrl('https://x.test/a.avif?1')).toBeUndefined();
    expect(alternateImageUrl('')).toBeUndefined();
  });
});
