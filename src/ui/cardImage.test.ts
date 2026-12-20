import { describe, expect, it } from 'vitest';
import { alternateImageUrl, imageCandidates } from './cardImage';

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

describe('imageCandidates', () => {
  it('tries the card URL, then its fallbacks', () => {
    expect(
      imageCandidates({ imageUrl: 'https://t/1.jpg', imageFallbacks: ['https://l/1.avif'] }),
    ).toEqual(['https://t/1.jpg', 'https://l/1.avif']);
  });
  it('tries the other png/jpg extension when there are no fallbacks', () => {
    expect(imageCandidates({ imageUrl: 'https://m/1.png' })).toEqual([
      'https://m/1.png',
      'https://m/1.jpg',
    ]);
  });
  it('has nothing to try without a URL', () => {
    expect(imageCandidates({ imageUrl: '' })).toEqual([]);
  });
});
