import { describe, expect, it } from 'vitest';
import { alternateImageUrl, imageCandidates, isLandscape, thumbnailUrl } from './imageSources';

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

describe('thumbnailUrl', () => {
  it('uses the small Scryfall picture', () => {
    expect(thumbnailUrl('https://cards.scryfall.io/normal/front/7/6/abc.jpg?178')).toBe(
      'https://cards.scryfall.io/small/front/7/6/abc.jpg?178',
    );
  });
  it("asks Riot's CDN for a narrower JPEG", () => {
    expect(
      thumbnailUrl('https://cmsassets.rgpub.io/sanity/images/x/abc-744x1039.png?w=400&fm=jpg&q=80'),
    ).toBe('https://cmsassets.rgpub.io/sanity/images/x/abc-744x1039.png?w=240&fm=jpg&q=80');
  });
  it('leaves other pictures alone', () => {
    expect(thumbnailUrl('https://x.test/a.jpg')).toBe('https://x.test/a.jpg');
  });
});

describe('imageCandidates for lists', () => {
  const card = { imageUrl: 'https://cards.scryfall.io/normal/front/a.jpg', imageFallbacks: ['f'] };
  it('tries the small picture first, then the full one', () => {
    expect(imageCandidates(card, false)).toEqual([
      'https://cards.scryfall.io/small/front/a.jpg',
      'https://cards.scryfall.io/normal/front/a.jpg',
      'f',
    ]);
  });
  it('keeps the full picture first for the preview', () => {
    expect(imageCandidates(card)[0]).toBe('https://cards.scryfall.io/normal/front/a.jpg');
  });
});

describe('isLandscape', () => {
  it('is true only for a picture wider than tall', () => {
    expect(isLandscape(680, 488)).toBe(true);
    expect(isLandscape(488, 680)).toBe(false);
    expect(isLandscape(500, 500)).toBe(false);
  });
  it('is false while the size is unknown', () => {
    expect(isLandscape(0, 0)).toBe(false);
  });
});
