import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { parseImport } from '../import';
import { buildIndex, type CardIndex, type DeckSections, type GameModule } from '../types';
import { swu } from './index';
import { swuJsonFormat } from './json';
import { createSwuTextFormat } from './text';
import { collapseCards, isApiCard, parsePage, syncSwuWith, versionOf } from './sync';

/** The deck report the app shows: generic checks, card limits and the game's own rules. */
const validateGameDeck = (deck: DeckSections, game: GameModule, index: CardIndex) =>
  validateDeck(deck, game.sections, game.copyLimit, game.validate?.(deck, index), index);

const printing = (set: string, number: string, name: string, extra = {}) => ({
  uuid: `${set}-${number}-${name}`,
  collector_number: `${set}_${number}`,
  set_code: set,
  name,
  type: 'Unit',
  variant_type: 'Standard',
  aspects: [],
  front_image_url: `https://cdn.starwarsunlimited.com//card_${set}_${number}.png`,
  ...extra,
});

const sets = [
  { code: 'SOR', name: 'Spark of Rebellion', total_cards: 991 },
  { code: 'JTL', name: 'Jump to Lightspeed', total_cards: 1130 },
  { code: 'SHD', name: 'Shadows of the Galaxy', total_cards: 998 },
  { code: 'P25', name: '2025 Promo', total_cards: 180 },
  // The weekly play sets have no card count.
  { code: 'SORP', name: 'Spark of Rebellion Weekly Play', total_cards: null },
];

const fixture = [
  printing('SOR', '005', 'Luke Skywalker', {
    subtitle: 'Faithful Friend',
    type: 'Leader',
    aspects: ['Vigilance', 'Heroism'],
    cost: 5,
    front_text: 'Action [Exhaust]: Give a Shield token.',
    epic_action: 'Epic Action: Deploy this leader.',
    back_text: 'On Attack: Give a Shield token.',
  }),
  printing('SOR', '029', "Administrator's Tower", {
    subtitle: 'Cloud City',
    type: 'Base',
    aspects: ['Cunning'],
  }),
  // The same card printed again later.
  printing('JTL', '150', 'Vanquish', { type: 'Event', aspects: ['Command'], cost: 5 }),
  printing('SOR', '120', 'Vanquish', { type: 'Event', aspects: ['Command'], cost: 5 }),
  printing('SHD', '010', 'Rebel Pathfinder', {
    aspects: ['Aggression', 'Heroism'],
    cost: 2,
    power: 2,
    hp: 3,
    traits: ['Rebel', 'Special Forces'],
    arena: 'Ground',
  }),
  printing('SOR', '215', 'Snapshot Reflexes', { type: 'Event', cost: 0 }),
  printing('SHD', '223', 'Snapshot Reflexes', { type: 'Upgrade', cost: 1 }),
  printing('JTL', 'T01', 'X-Wing', { type: 'Token Unit' }),
  printing('SOR', '300', 'Headhunter Squadron ', { cost: 3, subtitle: null }),
  // Other printings of Vanquish: a hyperspace one with a number of its own, a foil that shares the
  // standard number, and a promo whose number is another card's.
  printing('SOR', '400', 'Vanquish', {
    type: 'Event',
    variant_type: 'Hyperspace',
    variant_of_uuid: 'SOR-120-Vanquish',
  }),
  printing('SOR', '120', 'Vanquish', {
    uuid: 'foil',
    type: 'Event',
    variant_type: 'Standard Foil',
    variant_of_uuid: 'SOR-120-Vanquish',
  }),
  printing('SOR', '005', 'Vanquish', {
    uuid: 'promo',
    type: 'Event',
    variant_type: 'Weekly Play',
    variant_of_uuid: 'SOR-120-Vanquish',
  }),
  // A printing of an unknown card links nowhere.
  printing('P25', '001', 'Orphan', { variant_type: 'Showcase', variant_of_uuid: 'missing' }),
  { collector_number: 'SOR_999', name: 'broken' },
  'junk',
];

const page = (cards: unknown[], next: string | null = null) => ({
  cards,
  pagination: { limit: 500, total: cards.length, next_cursor: next },
});
const cards = collapseCards(parsePage(page(fixture)).cards);
const index = buildIndex(cards);
const byId = (id: string) => index.byId.get(id)!;

describe('card data', () => {
  it('keeps one card per title, builds its fields and skips tokens and broken entries', () => {
    expect(cards.map((c) => c.id).sort()).toEqual([
      "Administrator's Tower | Cloud City",
      'Headhunter Squadron',
      'Luke Skywalker | Faithful Friend',
      'Rebel Pathfinder',
      'Snapshot Reflexes (Event)',
      'Snapshot Reflexes (Upgrade)',
      'Vanquish',
    ]);
    const luke = byId('Luke Skywalker | Faithful Friend');
    expect(luke).toMatchObject({
      category: 'Leader',
      section: 'leader',
      attrs: { category: 'Leader', aspect: 'Vigilance / Heroism', cost: '5', set: 'SOR' },
    });
    expect(luke.text).toContain('Epic Action');
    expect(luke.text).toContain('Back: On Attack');
    expect(byId("Administrator's Tower | Cloud City").section).toBe('base');
    const pathfinder = byId('Rebel Pathfinder');
    expect(pathfinder.section).toBe('main');
    expect(pathfinder.subtypes).toEqual(['Rebel', 'Special Forces']);
    expect(pathfinder.typeLine).toBe('Unit · Aggression · Heroism · Ground · 2/3');
    expect(byId('Snapshot Reflexes (Event)').attrs.cost).toBe('0');
  });

  it('collapses reprints into the oldest printing and keeps every printing id resolvable', () => {
    const vanquish = byId('Vanquish');
    expect(vanquish.attrs.set).toBe('SOR');
    expect(vanquish.externalIds?.swudb).toEqual(['SOR_120', 'JTL_150', 'SOR_400']);
    expect(index.byExternalId.get('swudb:JTL_150')).toBe(vanquish);
    // The hyperspace number resolves to the card; a number of another card is not taken over.
    expect(index.byExternalId.get('swudb:SOR_400')).toBe(vanquish);
    expect(index.byExternalId.get('swudb:SOR_005')).toBe(byId('Luke Skywalker | Faithful Friend'));
    expect(index.byExternalId.has('swudb:P25_001')).toBe(false);
  });

  it('puts the main sets in release order before the others', () => {
    const early = printing('SHD', '001', 'Old Friend');
    const late = printing('P25', '001', 'Old Friend');
    const sameCard = collapseCards([late, early].map((p) => ({ ...p, subtitle: null })));
    expect(sameCard).toHaveLength(1);
    expect(sameCard[0].attrs.set).toBe('SHD');
  });

  it('uses the picture on the card CDN, without a fallback', () => {
    const pathfinder = byId('Rebel Pathfinder');
    expect(pathfinder.imageUrl).toBe('https://cdn.starwarsunlimited.com//card_SHD_010.png');
    expect(pathfinder.imageFallbacks).toBeUndefined();
  });

  it('does not trust pictures from other hosts', () => {
    const evil = printing('SOR', '1', 'Evil', { front_image_url: 'https://evil.example/a.png' });
    const [card] = collapseCards(parsePage(page([evil])).cards);
    expect(card.imageUrl).toBe('');
  });

  it('validates the API payload', () => {
    expect(() => parsePage([])).toThrow();
    expect(() => parsePage({ cards: 'x', pagination: {} })).toThrow();
    expect(() => parsePage({ cards: [] })).toThrow();
    expect(() => parsePage(page([], ''))).toThrow('cursor');
    expect(parsePage({ cards: [], pagination: {} }).next).toBeNull();
    expect(isApiCard(printing('SOR', '1', 'A', { cost: '3' }))).toBe(false);
    expect(isApiCard(printing('SOR', '1', 'A', { cost: null, subtitle: null }))).toBe(true);
  });

  it('turns sets into a version', () => {
    expect(versionOf(sets)).toBe('r2:5:3299');
  });
});

describe('titles shared with a token', () => {
  it('keeps the plain name of a card that only shares its title with a token', () => {
    const cards = collapseCards([
      printing('SOR', '10', 'Battle Droid'),
      printing('JTL', 'T02', 'Battle Droid', { type: 'Token Unit' }),
    ] as never);
    expect(cards.map((c) => c.name)).toEqual(['Battle Droid']);
  });
});

describe('sync', () => {
  const json = (body: unknown) => new Response(JSON.stringify(body));

  it('downloads the sets once, then the card pages by cursor until the last one', async () => {
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      if (url.endsWith('/sets')) return json({ sets });
      if (url.includes('after=c2')) return json(page([fixture[2]]));
      if (url.includes('after=c1')) return json(page([fixture[1]], 'c2'));
      return json(page([fixture[0]], 'c1'));
    };
    const result = await syncSwuWith(fetchFn);
    expect(urls).toEqual([
      'https://api.swuapi.com/sets',
      'https://api.swuapi.com/cards?limit=500&since=1970-01-01T00:00:00Z',
      'https://api.swuapi.com/cards?limit=500&since=1970-01-01T00:00:00Z&after=c1',
      'https://api.swuapi.com/cards?limit=500&since=1970-01-01T00:00:00Z&after=c2',
    ]);
    expect(result.cards).toHaveLength(3);
    expect(result.version).toBe('r2:5:3299');
  });

  it('fails when the cursor repeats instead of returning a partial catalogue', async () => {
    const stuck = async (url: string) =>
      url.endsWith('/sets') ? json({ sets }) : json(page([fixture[0]], 'same'));
    await expect(syncSwuWith(stuck)).rejects.toThrow('repeated a cursor');
  });

  it('fails on an error response, an unexpected payload or a cursor that never ends', async () => {
    await expect(syncSwuWith(async () => new Response('', { status: 500 }))).rejects.toThrow('500');
    await expect(syncSwuWith(async () => json({}))).rejects.toThrow();
    await expect(syncSwuWith(async () => json({ sets: [{ code: 'SOR' }] }))).rejects.toThrow();
    const endless = async (url: string) =>
      url.endsWith('/sets') ? json({ sets }) : json(page([fixture[0]], `c${Math.random()}`));
    await expect(syncSwuWith(endless)).rejects.toThrow('too many pages');
    const empty = async (url: string) => (url.endsWith('/sets') ? json({ sets }) : json(page([])));
    await expect(syncSwuWith(empty)).rejects.toThrow('no cards');
  });
});

describe('deck rules', () => {
  const filler = [...Array(20).keys()].map((i) => printing('SOR', String(500 + i), `Filler ${i}`));
  const big = buildIndex([...cards, ...collapseCards(parsePage(page(filler)).cards)]);
  /** 50 cards: 16 fillers in three copies and one in two. */
  const main = (): Record<string, number> => {
    const out: Record<string, number> = {};
    for (let i = 0; i < 17; i++) out[`Filler ${i}`] = i < 16 ? 3 : 2;
    return out;
  };
  const legal = (): DeckSections => ({
    leader: { 'Luke Skywalker | Faithful Friend': 1 },
    base: { "Administrator's Tower | Cloud City": 1 },
    main: main(),
  });

  it('accepts a leader, a base and 50 cards', () => {
    expect(validateGameDeck(legal(), swu, big).valid).toBe(true);
  });

  it('needs the leader, the base and 50 cards', () => {
    const report = validateGameDeck({ main: { 'Filler 0': 3 } }, swu, big);
    expect(report.valid).toBe(false);
    expect(Object.keys(report.sectionIssues).sort()).toEqual(['base', 'leader', 'main']);
  });

  it('allows at most 10 cards in the sideboard and 3 copies of a card across sections', () => {
    const deck = legal();
    deck.side = { 'Filler 0': 1, Vanquish: 11 };
    const report = validateGameDeck(deck, swu, big);
    expect(report.sectionIssues.side).toBeDefined();
    expect(report.overLimit).toEqual(['Filler 0', 'Vanquish']);
  });

  it('keeps leaders and bases in their own sections', () => {
    const deck = legal();
    deck.main = { ...deck.main, 'Luke Skywalker | Faithful Friend': 1 };
    deck.base = { Vanquish: 1 };
    const issues = swu.validate?.(deck, big) ?? [];
    expect(issues).toEqual([
      'Only bases belong in the Base section',
      'Leaders and bases cannot go in the main section',
    ]);
  });
  it('says so when a leader section holds something else, and for the sideboard', () => {
    const deck = legal();
    deck.leader = { Vanquish: 1 };
    deck.side = { 'Luke Skywalker | Faithful Friend': 1 };
    expect(swu.validate?.(deck, big)).toEqual([
      'Only leaders belong in the Leader section',
      'Leaders and bases cannot go in the side section',
    ]);
  });
});

describe('deck formats', () => {
  const deck: DeckSections = {
    leader: { 'Luke Skywalker | Faithful Friend': 1 },
    base: { "Administrator's Tower | Cloud City": 1 },
    main: { Vanquish: 3, 'Rebel Pathfinder': 2 },
    side: { 'Snapshot Reflexes (Event)': 1 },
  };
  const text = createSwuTextFormat(swu.sections);

  it('round-trips the text list', () => {
    const out = text.export(deck, index);
    expect(out).toContain('Leader:\n1x Luke Skywalker | Faithful Friend');
    expect(out).toContain('Sideboard:\n1x Snapshot Reflexes (Event)');
    expect(text.import(out, index)).toEqual({ sections: deck, unknown: [] });
  });

  it('reads Melee style lists: headers with counts, no "x", titles without subtitle', () => {
    const input = [
      'Leader (1)',
      '1 Luke Skywalker | Faithful Friend',
      'Deck (5)',
      '3 Vanquish',
      '2 Rebel Pathfinder',
      'Sideboard',
      '1 Snapshot Reflexes (Upgrade)',
      '2 Missing Card',
      "1 Administrator's Tower",
    ].join('\n');
    const result = text.import(input, index);
    expect(result.sections.leader).toEqual({ 'Luke Skywalker | Faithful Friend': 1 });
    expect(result.sections.main).toEqual({ Vanquish: 3, 'Rebel Pathfinder': 2 });
    expect(result.sections.side?.['Snapshot Reflexes (Upgrade)']).toBe(1);
    expect(result.unknown).toEqual(['2 Missing Card']);
    // The base has no subtitle in the list: it resolves by its name alone.
    expect(result.sections.side?.["Administrator's Tower | Cloud City"]).toBe(1);
  });

  it('does not guess between cards sharing a name', () => {
    expect(text.import('1 Snapshot Reflexes', index).unknown).toEqual(['1 Snapshot Reflexes']);
  });

  it('puts the cards of a list without headers in their default section', () => {
    const result = text.import('1 Luke Skywalker | Faithful Friend\n3 Vanquish', index);
    expect(result.sections).toEqual({
      leader: { 'Luke Skywalker | Faithful Friend': 1 },
      main: { Vanquish: 3 },
    });
  });

  it('round-trips the SWUDB JSON, resolving any printing id', () => {
    const out = swuJsonFormat.export(deck, index);
    const data = JSON.parse(out);
    expect(data.leader).toEqual({ id: 'SOR_005', count: 1 });
    expect(data.deck).toContainEqual({ id: 'SOR_120', count: 3 });
    expect(data.sideboard).toHaveLength(1);
    expect(swuJsonFormat.import(out, index)).toEqual({ sections: deck, unknown: [] });
    const reprint = JSON.stringify({ deck: [{ id: 'JTL_150', count: 2 }] });
    expect(swuJsonFormat.import(reprint, index).sections).toEqual({ main: { Vanquish: 2 } });
  });

  it('reports bad JSON entries instead of dropping them silently', () => {
    expect(swuJsonFormat.import('{oops', index).unknown).toEqual(['Not valid JSON']);
    expect(swuJsonFormat.import('{"x":1}', index).unknown).toHaveLength(1);
    const bad = JSON.stringify({
      leader: { id: 'XXX_001', count: 1 },
      deck: [{ id: 'SOR_120', count: 0 }, 'junk'],
    });
    expect(swuJsonFormat.import(bad, index).unknown).toEqual([
      'Unknown card id XXX_001',
      'Invalid quantity for SOR_120',
      'Invalid card entry',
    ]);
  });

  it('picks the JSON format by content and the text list otherwise', () => {
    expect(swuJsonFormat.detect?.('  {"deck": []}')).toBe(true);
    expect(parseImport(swu, index, '3 Vanquish').sections).toEqual({ main: { Vanquish: 3 } });
    const json = JSON.stringify({ deck: [{ id: 'SOR_120', count: 3 }] });
    expect(parseImport(swu, index, json).sections).toEqual({ main: { Vanquish: 3 } });
  });
});

describe('module', () => {
  it('has rarities, a text cost filter and one primary filter', () => {
    expect(swu.rarities.map((r) => r.name)).toEqual([
      'Common',
      'Uncommon',
      'Rare',
      'Legendary',
      'Special',
    ]);
    expect(swu.rarities.map((r) => r.code)).toContain(swu.defaultTarget);
    expect(swu.rarityRows?.flat().sort()).toEqual(swu.rarities.map((r) => r.code).sort());
    expect(swu.filters.find(({ key }) => key === 'cost')?.kind).toBe('text');
    expect(swu.filters.filter((f) => f.primary)).toHaveLength(1);
  });
});

describe('filters', () => {
  it('has no set filter and picks aspects with buttons', () => {
    expect(swu.filters.map((filter) => filter.key)).toEqual(['category', 'aspect', 'cost']);
    const aspect = swu.filters.find((filter) => filter.key === 'aspect');
    expect(aspect).toMatchObject({ kind: 'colors', max: 2 });
  });
  it('leaves the subcategory off for bases', () => {
    expect(swu.subcategoryExcludedFor).toEqual(['Base']);
  });
});
