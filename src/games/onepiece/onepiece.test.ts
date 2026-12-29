import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { parseImport } from '../import';
import { imageCandidates } from '../../ui/imageSources';
import { buildIndex, type DeckSections } from '../types';
import { onepiece } from './index';
import {
  checkOnePieceVersionWith,
  isApiCard,
  pictureUrl,
  syncOnePieceWith,
  toCard,
  toCards,
  versionOf,
  type ApiCard,
} from './sync';

const card = (id: string, extra: Partial<ApiCard> = {}): ApiCard => ({
  id,
  name: id,
  type: 'Character',
  colors: ['Red'],
  set: 'OP-01',
  cost: 3,
  life: null,
  power: 5000,
  counter: 1000,
  attributes: ['Slash'],
  traits: ['Straw Hat Crew'],
  effectText: '[On Play] Draw 1.\r\n',
  trigger: null,
  rarity: 'C',
  imageUrl: `https://en.onepiece-cardgame.com/images/cardlist/card/${id}.png`,
  ...extra,
});

const zoro = card('OP01-001', {
  name: 'Roronoa Zoro',
  type: 'Leader',
  cost: null,
  life: 5,
  counter: null,
  traits: ['Supernovas', 'Straw Hat Crew'],
});
const law = card('OP01-002', {
  name: 'Trafalgar Law',
  type: 'Leader',
  colors: ['Red', 'Green'],
  cost: null,
  life: 4,
});
const otama = card('OP01-006', { name: 'Otama', trigger: 'Add this card to your hand.' });
const greenCard = card('OP01-040', { name: 'Green One', colors: ['Green'] });
const blueCard = card('OP02-050', { name: 'Blue One', colors: ['Blue'] });
const event = card('OP01-026', { name: 'Gum-Gum Fire-Fist', type: 'Event', power: null });
const don = card('DON-001', { name: 'DON!!', type: 'DON', colors: [] });
const sameName = card('ST01-004', { name: 'Otama' });

const apiCards = [zoro, law, otama, greenCard, blueCard, event, don, sameName];
const cards = toCards(apiCards);
const index = buildIndex(cards);
const byId = (id: string) => cards.find((c) => c.id === id)!;
const report = (deck: DeckSections) =>
  validateDeck(
    deck,
    onepiece.sections,
    onepiece.copyLimit,
    onepiece.validate?.(deck, index),
    index,
  );

describe('toCard', () => {
  it('maps a character with its stats, trigger and picture', () => {
    const c = byId('OP01-040');
    expect(c).toMatchObject({
      id: 'OP01-040',
      category: 'Character',
      section: 'main',
      imageUrl: 'https://optcgrecords.com/images/cards/en/OP01-040.webp',
      imageFallbacks: ['https://en.onepiece-cardgame.com/images/cardlist/card/OP01-040.png'],
      attrs: { color: 'Green', cost: '3', power: '5000', attribute: 'Slash', set: 'OP-01' },
      subtypes: ['Straw Hat Crew'],
    });
    expect(c.text).toBe('[On Play] Draw 1.');
    expect(toCard(otama)?.text).toContain('[Trigger] Add this card to your hand.');
  });

  it('puts Leaders in their own section, with their colours joined', () => {
    expect(byId('OP01-001')).toMatchObject({ section: 'leader', category: 'Leader' });
    expect(byId('OP01-002').attrs.color).toBe('Red / Green');
    expect(byId('OP01-001').typeLine).toContain('5 life');
  });

  it('drops DON!! cards, which are not deck material', () => {
    expect(toCard(don)).toBeUndefined();
    expect(cards.map((c) => c.id)).not.toContain('DON-001');
  });

  it('builds the picture from the card number, with the official one as fallback', () => {
    expect(pictureUrl('OP01-006')).toBe('https://optcgrecords.com/images/cards/en/OP01-006.webp');
    expect(pictureUrl('../x')).toBeUndefined();
    expect(imageCandidates(byId('OP01-006'))).toEqual([
      'https://optcgrecords.com/images/cards/en/OP01-006.webp',
      'https://en.onepiece-cardgame.com/images/cardlist/card/OP01-006.png',
    ]);
  });

  it('ignores an official picture that is not an https image URL', () => {
    const c = toCard(card('OP01-009', { imageUrl: 'javascript:alert(1)' }));
    expect(c?.imageFallbacks).toEqual([]);
    expect(c?.imageUrl).toContain('optcgrecords.com');
  });

  it('tells apart names that several card numbers share', () => {
    expect(byId('OP01-006').name).toBe('Otama (OP01-006)');
    expect(byId('ST01-004').name).toBe('Otama (ST01-004)');
    expect(byId('OP01-040').name).toBe('Green One');
  });

  it('keeps one card per number', () => {
    expect(toCards([otama, otama])).toHaveLength(1);
  });
});

describe('isApiCard', () => {
  it('accepts a card and rejects malformed ones', () => {
    expect(isApiCard(otama)).toBe(true);
    expect(isApiCard({ ...otama, colors: 'Red' })).toBe(false);
    expect(isApiCard({ ...otama, cost: '3' })).toBe(false);
    expect(isApiCard({ ...otama, id: '' })).toBe(false);
    expect(isApiCard(null)).toBe(false);
  });
});

describe('deck rules', () => {
  const deck = (): DeckSections => ({
    leader: { 'OP01-001': 1 },
    main: { 'OP01-006': 4, 'OP01-026': 4, a: 42 },
  });

  it('asks for one Leader and exactly 50 cards', () => {
    expect(report({ main: { 'OP01-006': 4 } }).sectionIssues).toHaveProperty('leader');
    expect(
      report({ leader: { 'OP01-001': 1 }, main: { 'OP01-006': 4 } }).sectionIssues,
    ).toHaveProperty('main');
    expect(report(deck()).sectionIssues).toEqual({});
  });

  it('allows 4 copies of a card number, not 5', () => {
    expect(report({ ...deck(), main: { 'OP01-006': 5 } }).overLimit).toContain('OP01-006');
    expect(report(deck()).overLimit).not.toContain('OP01-006');
  });

  it('needs every card to share a colour with the Leader', () => {
    expect(onepiece.validate?.(deck(), index)).toEqual([]);
    const bad = { ...deck(), main: { 'OP01-006': 4, 'OP02-050': 1 } };
    expect(onepiece.validate?.(bad, index)?.join()).toMatch(/Roronoa Zoro: Blue One/);
    const law2 = { ...bad, leader: { 'OP01-002': 1 }, main: { 'OP01-040': 1, 'OP02-050': 1 } };
    expect(onepiece.validate?.(law2, index)?.join()).toMatch(/Blue One/);
    expect(onepiece.validate?.(law2, index)?.join()).not.toMatch(/Green One/);
  });

  it('keeps Leaders and other cards in their own sections', () => {
    expect(onepiece.validate?.({ leader: { 'OP01-006': 1 } }, index)?.join()).toMatch(
      /Only a Leader/,
    );
    expect(
      onepiece.validate?.({ leader: { 'OP01-001': 1 }, main: { 'OP01-002': 1 } }, index)?.join(),
    ).toMatch(/not in the deck/);
  });
});

describe('text list', () => {
  const text = '1xOP01-001\n4xOP01-006\n2 Gum-Gum Fire-Fist\n3 Green One (OP01-040)\n1x ZZ99-999';
  it('imports numbers, names and reports unknown cards', () => {
    const r = parseImport(onepiece, index, text);
    expect(r.sections).toEqual({
      leader: { 'OP01-001': 1 },
      main: { 'OP01-006': 4, 'OP01-026': 2, 'OP01-040': 3 },
    });
    expect(r.unknown).toEqual(['1x ZZ99-999']);
  });

  it('round-trips through the export', () => {
    const r = parseImport(onepiece, index, text);
    const out = onepiece.formats[0].export(r.sections, index);
    expect(out).toBe('1xOP01-001\n4xOP01-006\n2xOP01-026\n3xOP01-040');
    expect(parseImport(onepiece, index, out).sections).toEqual(r.sections);
  });

  it('resolves its own example', () => {
    const idx = buildIndex(toCards([zoro, otama, card('OP01-016')]));
    expect(parseImport(onepiece, idx, onepiece.importExample ?? '').unknown).toEqual([]);
  });
});

describe('sync', () => {
  const page = (data: unknown[], total: number) =>
    ({ ok: true, status: 200, json: async () => ({ data, meta: { total } }) }) as Response;

  it('reads every page and versions the data by its size', async () => {
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      return url.includes('page=1&') || url.endsWith('page=1')
        ? page([zoro, otama], 3)
        : page([greenCard, don], 3);
    };
    const r = await syncOnePieceWith(fetchFn);
    expect(urls).toHaveLength(2);
    expect(urls[0]).toContain('variant=none');
    expect(r.cards.map((c) => c.id)).toEqual(['OP01-001', 'OP01-006', 'OP01-040']);
    expect(r.version).toBe(versionOf(3));
  });

  it('rejects errors, rate limits and malformed data', async () => {
    const status = (n: number) => async () => ({ ok: false, status: n }) as Response;
    await expect(syncOnePieceWith(status(500))).rejects.toThrow(/500/);
    await expect(syncOnePieceWith(status(429))).rejects.toThrow(/rate limit/);
    await expect(syncOnePieceWith(async () => page([{ id: 1 }], 1))).rejects.toThrow(/Unexpected/);
    await expect(syncOnePieceWith(async () => page([], 0))).rejects.toThrow(/no cards/);
  });

  it('checks the version with one small request', async () => {
    const urls: string[] = [];
    const v = await checkOnePieceVersionWith(async (url) => {
      urls.push(url);
      return page([zoro], 3305);
    });
    expect(v).toBe(versionOf(3305));
    expect(urls[0]).toContain('limit=1');
  });
});
