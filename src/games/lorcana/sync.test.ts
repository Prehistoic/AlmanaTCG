import { describe, expect, it } from 'vitest';
import { cardKey, collapseCards, isApiCard, syncLorcanaWith, toCard, versionOf } from './sync';

const elsa = {
  name: 'Elsa',
  version: 'Snow Queen',
  type: ['Character'],
  ink: 'Amethyst',
  inks: ['Amethyst'],
  cost: 3,
  inkwell: true,
  text: 'Freeze.',
  classifications: ['Storyborn', 'Hero', 'Queen'],
  image_uris: { digital: { small: 'https://cards.lorcast.io/s.avif', normal: 'n' } },
  set: { name: 'The First Chapter' },
};
const song = {
  name: 'Let It Go',
  version: null,
  type: ['Action', 'Song'],
  ink: null,
  inks: ['Amethyst', 'Sapphire'],
  cost: 5,
  inkwell: false,
  text: 'Sing.',
  classifications: null,
};

describe('toCard', () => {
  it('maps a character with name and version as its identity', () => {
    expect(toCard(elsa)).toEqual({
      id: 'Elsa - Snow Queen',
      name: 'Elsa - Snow Queen',
      category: 'Character',
      typeLine: 'Character · Storyborn · Hero · Queen',
      text: 'Freeze.',
      imageUrl: 'https://cards.lorcast.io/s.avif',
      attrs: {
        category: 'Character',
        ink: 'Amethyst',
        inkwell: 'Inkable',
        cost: '3',
        set: 'The First Chapter',
      },
      subtypes: ['Storyborn', 'Hero', 'Queen'],
      section: 'main',
    });
  });
  it('uses the bare name without a version and keeps songs as actions', () => {
    const c = toCard(song)!;
    expect(c.id).toBe('Let It Go');
    expect(c).toMatchObject({ category: 'Action', subtypes: ['Song'], typeLine: 'Action - Song' });
    expect(c.attrs).toMatchObject({ ink: 'Amethyst / Sapphire', inkwell: 'Uninkable' });
    expect(c.imageUrl).toBe('');
  });
  it('falls back to the single ink field and skips cards without ink', () => {
    expect(toCard({ ...elsa, inks: null })!.attrs.ink).toBe('Amethyst');
    expect(toCard({ ...elsa, ink: null, inks: null })).toBeNull();
  });
  it('builds ids', () => {
    expect(cardKey('A', undefined)).toBe('A');
    expect(cardKey('A', 'B')).toBe('A - B');
  });
});

describe('collapseCards', () => {
  it('keeps the first printing of a card', () => {
    const reprint = { ...elsa, set: { name: 'Promo' }, text: 'Other' };
    const cards = collapseCards([elsa, reprint, { ...elsa, version: 'Other Version' }]);
    expect(cards.map((c) => c.id)).toEqual(['Elsa - Snow Queen', 'Elsa - Other Version']);
    expect(cards[0].attrs.set).toBe('The First Chapter');
  });
});

describe('payload validation', () => {
  it('accepts valid cards and rejects malformed ones', () => {
    expect(isApiCard(elsa)).toBe(true);
    expect(isApiCard(song)).toBe(true);
    expect(isApiCard({ ...elsa, type: 'Character' })).toBe(false);
    expect(isApiCard({ ...elsa, cost: '3' })).toBe(false);
    expect(isApiCard({ ...elsa, name: undefined })).toBe(false);
    expect(isApiCard(null)).toBe(false);
  });
});

describe('syncLorcanaWith', () => {
  const sets = [
    { code: '2', name: 'Second', released_at: '2023-11-17' },
    { code: '1', name: 'First', released_at: '2023-08-18' },
  ];
  const respond = (body: unknown, ok = true) =>
    Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) } as Response);

  it('fetches every set oldest first and returns collapsed cards and a version', async () => {
    const urls: string[] = [];
    const result = await syncLorcanaWith((url) => {
      urls.push(url);
      if (url.endsWith('/sets')) return respond({ results: sets });
      if (url.endsWith('/sets/1/cards')) return respond([elsa]);
      return respond([{ ...elsa, set: { name: 'Second' } }, song]);
    }, 0);
    expect(urls.slice(1)).toEqual([
      'https://api.lorcast.com/v0/sets/1/cards',
      'https://api.lorcast.com/v0/sets/2/cards',
    ]);
    expect(result.cards.map((c) => c.id)).toEqual(['Elsa - Snow Queen', 'Let It Go']);
    expect(result.cards[0].attrs.set).toBe('The First Chapter');
    expect(result.version).toBe('2:2023-11-17');
  });
  it('fails on unexpected payloads and HTTP errors', async () => {
    await expect(syncLorcanaWith(() => respond({ nope: 1 }), 0)).rejects.toThrow(/sets response/);
    await expect(syncLorcanaWith(() => respond({}, false), 0)).rejects.toThrow(/500/);
    await expect(
      syncLorcanaWith(
        (url) => (url.endsWith('/sets') ? respond({ results: sets }) : respond([{ name: 1 }])),
        0,
      ),
    ).rejects.toThrow(/cards response for set 1/);
  });
});

describe('versionOf', () => {
  it('combines the set count and the latest release date', () => {
    expect(versionOf([])).toBe('0:');
    expect(versionOf([{ code: 'a', name: 'A', released_at: '2024-01-01' }])).toBe('1:2024-01-01');
  });
});
