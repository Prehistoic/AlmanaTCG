import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { parseImport } from '../import';
import { buildIndex, type CardIndex, type DeckSections, type GameModule } from '../types';
import { swu } from './index';
import { swuJsonFormat } from './json';
import { createSwuTextFormat } from './text';
import { collapseCards, isApiCard, isoDate, parseSearch, syncSwuWith, versionOf } from './sync';

/** The deck report the app shows: generic checks, card limits and the game's own rules. */
const validateGameDeck = (deck: DeckSections, game: GameModule, index: CardIndex) =>
  validateDeck(deck, game.sections, game.copyLimit, game.validate?.(deck, index), index);

const printing = (set: string, number: string, name: string, extra = {}) => ({
  Set: set,
  Number: number,
  Name: name,
  Type: 'Unit',
  Aspects: [],
  Rarity: 'Common',
  FrontArt: `https://cdn.swu-db.com/images/cards/${set}/${number}.png`,
  ...extra,
});

const sets = [
  { setId: 'SOR', fullName: 'Spark of Rebellion', numberCards: 252, releaseDate: '3/8/24' },
  { setId: 'JTL', fullName: 'Jump To Lightspeed', numberCards: 262, releaseDate: '3/14/25' },
  { setId: 'SHD', fullName: 'Shadows of the Galaxy', numberCards: 262, releaseDate: '7/12/24' },
  { setId: 'P25', fullName: '2025 Promos', numberCards: 36 },
];

const fixture = [
  printing('SOR', '005', 'Luke Skywalker', {
    Subtitle: 'Faithful Friend',
    Type: 'Leader',
    Aspects: ['Vigilance', 'Heroism'],
    Cost: '5',
    Rarity: 'Legendary',
    FrontText: 'Action [Exhaust]: Give a Shield token.',
    EpicAction: 'Epic Action: Deploy this leader.',
    BackText: 'On Attack: Give a Shield token.',
  }),
  printing('SOR', '029', "Administrator's Tower", {
    Subtitle: 'Cloud City',
    Type: 'Base',
    Aspects: ['Cunning'],
  }),
  // The same card printed again later, in another rarity.
  printing('JTL', '150', 'Vanquish', {
    Type: 'Event',
    Aspects: ['Command'],
    Cost: '5',
    Rarity: 'Uncommon',
    tcgplayerId: '12345',
  }),
  printing('SOR', '120', 'Vanquish', { Type: 'Event', Aspects: ['Command'], Cost: '5' }),
  printing('SHD', '010', 'Rebel Pathfinder', {
    Aspects: ['Aggression', 'Heroism'],
    Cost: '2',
    Power: '2',
    HP: '3',
    Traits: ['REBEL', 'SPECIAL FORCES'],
    Arenas: ['Ground'],
    tcgplayerId: '777',
  }),
  printing('SOR', '215', 'Snapshot Reflexes', { Type: 'Event', Cost: '1' }),
  printing('SHD', '223', 'Snapshot Reflexes', { Type: 'Upgrade', Cost: '1' }),
  printing('JTL', 'T01', 'X-Wing', { Type: 'Token Unit' }),
  printing('SOR', '300', 'Headhunter Squadron ', { Cost: '3' }),
  { Set: 'SOR', Name: 'broken' },
  'junk',
];

const cards = collapseCards(parseSearch({ total_cards: fixture.length, data: fixture }), sets);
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
    expect(pathfinder.subtypes).toEqual(['Rebel', 'Special forces']);
    expect(pathfinder.typeLine).toBe('Unit · Aggression · Heroism · Ground · 2/3');
  });

  it('collapses reprints into the oldest printing and keeps every printing id resolvable', () => {
    const vanquish = byId('Vanquish');
    expect(vanquish.attrs.set).toBe('SOR');
    expect(vanquish.externalIds?.swudb).toEqual(['SOR_120', 'JTL_150']);
    expect(index.byExternalId.get('swudb:JTL_150')).toBe(vanquish);
  });

  it('uses the SWU-DB picture, with the TCGplayer JPEG as fallback when there is an id', () => {
    const pathfinder = byId('Rebel Pathfinder');
    expect(pathfinder.imageUrl).toBe('https://cdn.swu-db.com/images/cards/SHD/010.png');
    expect(pathfinder.imageFallbacks).toEqual([
      'https://product-images.tcgplayer.com/fit-in/437x610/777.jpg',
    ]);
    expect(byId('Vanquish').imageFallbacks).toBeUndefined();
  });

  it('does not trust pictures from other hosts', () => {
    const evil = printing('SOR', '1', 'Evil', { FrontArt: 'https://evil.example/a.png' });
    const [card] = collapseCards(parseSearch({ data: [evil] }), sets);
    expect(card.imageUrl).toBe('');
  });

  it('validates the API payload', () => {
    expect(() => parseSearch([])).toThrow();
    expect(() => parseSearch({ data: 'x' })).toThrow();
    expect(isApiCard(printing('SOR', '1', 'A', { Cost: 3 }))).toBe(false);
  });

  it('turns release dates into sortable text and sets into a version', () => {
    expect(isoDate('3/8/24')).toBe('2024-03-08');
    expect(isoDate(undefined)).toBe('');
    expect(versionOf(sets)).toBe('r1:4:812');
  });
});

describe('sync', () => {
  const json = (body: unknown) => new Response(JSON.stringify(body));

  it('downloads the sets once and one search per rarity', async () => {
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      return url.endsWith('/sets') ? json(sets) : json({ total_cards: 1, data: [fixture[0]] });
    };
    const result = await syncSwuWith(fetchFn, 0);
    expect(urls).toHaveLength(6);
    expect(urls.slice(1).map((u) => u.split('q=')[1])).toEqual(['r:c', 'r:u', 'r:r', 'r:l', 'r:s']);
    expect(result.cards).toHaveLength(1);
    expect(result.version).toBe('r1:4:812');
  });

  it('fails on an error response or an unexpected payload', async () => {
    await expect(syncSwuWith(async () => new Response('', { status: 500 }), 0)).rejects.toThrow(
      '500',
    );
    await expect(syncSwuWith(async () => json({}), 0)).rejects.toThrow();
  });
});

describe('deck rules', () => {
  const filler = [...Array(20).keys()].map((i) => printing('SOR', String(500 + i), `Filler ${i}`));
  const big = buildIndex([...cards, ...collapseCards(parseSearch({ data: filler }), sets)]);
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
    expect(issues).toHaveLength(2);
    expect(issues[0]).toContain('base section holds bases only');
    expect(issues[1]).toContain('Leaders and bases go in their own section');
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
