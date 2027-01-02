import { describe, expect, it } from 'vitest';
import { parseImport } from '../import';
import { buildIndex, type DeckSections } from '../types';
import { riftbound } from './index';
import { mainName, validateRiftbound } from './rules';
import {
  baseName,
  checkRiftboundVersionWith,
  collapseCards,
  isApiCard,
  jpegUrl,
  readableText,
  syncRiftboundWith,
  toCard,
  versionOf,
} from './sync';

const PNG = 'https://cmsassets.rgpub.io/sanity/images/ds/live/abc-744x1039.png?accountingTag=RB';

const api = (
  name: string,
  type: string,
  domains: string[],
  extra: {
    supertype?: string;
    tags?: string[];
    energy?: number;
    might?: number;
    image?: string | null;
    variant?: string | null;
    text?: string | null;
  } = {},
) => ({
  name,
  type,
  supertype: extra.supertype ?? null,
  variant: extra.variant === undefined ? 'base' : extra.variant,
  domains,
  energy: extra.energy ?? null,
  might: extra.might ?? null,
  text: extra.text === undefined ? `${name} text` : extra.text,
  setName: 'Unleashed',
  tags: extra.tags ?? [],
  imgUrl: extra.image === undefined ? PNG : extra.image,
});

const printings = [
  api('Vi, Piltover Enforcer (Signature)', 'Legend', ['Fury', 'Order'], {
    tags: ['Vi'],
    variant: 'signature',
  }),
  api('Vi, Piltover Enforcer', 'Legend', ['Fury', 'Order'], { tags: ['Vi'] }),
  api('Vi, Peacekeeper', 'Unit', ['Order'], {
    supertype: 'Champion',
    tags: ['Vi', 'Piltover'],
    energy: 5,
    might: 4,
  }),
  api('Vi, Peacekeeper (Alternate Art)', 'Unit', ['Order'], {
    supertype: 'Champion',
    tags: ['Vi'],
    variant: 'alternate',
  }),
  api('Vault Breaker', 'Spell', ['Fury'], { supertype: 'Signature', tags: ['Vi'], energy: 2 }),
  api('Pyke Hook', 'Spell', ['Chaos'], { supertype: 'Signature', tags: ['Pyke'], energy: 2 }),
  api('Rally', 'Spell', ['Colorless'], { energy: 1 }),
  api('Fury Rune', 'Rune', ['Fury'], { supertype: 'Basic' }),
  api('Order Rune', 'Rune', ['Order'], { supertype: 'Basic' }),
  api('Chaos Rune', 'Rune', ['Chaos'], { supertype: 'Basic' }),
  api('Star Spring', 'Battlefield', ['Colorless']),
  api('Recruit (DE)', 'Unit', ['Fury'], { supertype: 'Token', variant: null }),
  api('Jinx, Loose Cannon', 'Unit', ['Fury'], { supertype: 'Champion', tags: ['Jinx'] }),
  api('Noimage', 'Gear', ['Fury'], { image: null, text: null }),
];

const cards = collapseCards(printings);
const index = buildIndex(cards);
const names = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 1]));

describe('parsing', () => {
  it('accepts valid records and rejects malformed ones', () => {
    expect(printings.every(isApiCard)).toBe(true);
    expect(isApiCard({ name: 'x' })).toBe(false);
    expect(isApiCard({ ...printings[0], tags: 'Vi' })).toBe(false);
    expect(isApiCard({ ...printings[0], energy: 'a' })).toBe(false);
    expect(isApiCard(null)).toBe(false);
  });

  it('strips variant suffixes from names', () => {
    expect(baseName('Vi, Peacekeeper (Alternate Art)')).toBe('Vi, Peacekeeper');
    expect(baseName('Ahri, Nine-Tailed Fox (Metal)')).toBe('Ahri, Nine-Tailed Fox');
    expect(baseName('Jinx, Loose Cannon (Heartsteel Overnumbered)')).toBe('Jinx, Loose Cannon');
    expect(baseName('Rally')).toBe('Rally');
  });

  it('collapses printings to one card per name, preferring the base printing, and skips tokens', () => {
    expect(cards.map((c) => c.name)).toEqual([
      'Vi, Piltover Enforcer',
      'Vi, Peacekeeper',
      'Vault Breaker',
      'Pyke Hook',
      'Rally',
      'Fury Rune',
      'Order Rune',
      'Chaos Rune',
      'Star Spring',
      'Jinx, Loose Cannon',
      'Noimage',
    ]);
    expect(index.byId.get('Vi, Peacekeeper')?.subtypes).toEqual(['Vi', 'Piltover']);
  });

  it('maps fields, sections and copy limits', () => {
    expect(index.byId.get('Vi, Peacekeeper')).toMatchObject({
      category: 'Unit',
      typeLine: 'Champion Unit',
      section: 'main',
      attrs: {
        category: 'Unit',
        domain: 'Order',
        supertype: 'Champion',
        cost: '5',
        might: '4',
        set: 'Unleashed',
      },
    });
    expect(index.byId.get('Vi, Piltover Enforcer')).toMatchObject({
      section: 'legend',
      copyLimit: 1,
      attrs: { domain: 'Fury / Order' },
    });
    expect(index.byId.get('Fury Rune')).toMatchObject({ section: 'runes', copyLimit: 12 });
    expect(index.byId.get('Star Spring')).toMatchObject({ section: 'battlefields', copyLimit: 1 });
    expect(index.byId.get('Rally')?.copyLimit).toBeUndefined();
  });

  it('serves a JPEG first and the original PNG as the fallback', () => {
    const c = toCard(printings[2])!;
    expect(c.imageUrl).toBe(
      'https://cmsassets.rgpub.io/sanity/images/ds/live/abc-744x1039.png?w=400&fm=jpg&q=80',
    );
    expect(c.imageFallbacks).toEqual([PNG]);
    expect(jpegUrl('https://example.com/a.png')).toBeUndefined();
    expect(index.byId.get('Noimage')?.imageUrl).toBe('');
  });

  it('keeps a base printing that has a suffix, and a variant with no base of its own', () => {
    const starter = api('Annie, Dark Child (Starter)', 'Legend', ['Fury'], { tags: ['Annie'] });
    const promo = api('Annie, Dark Child (Metal)', 'Legend', ['Fury'], { variant: null });
    const result = collapseCards([promo, starter]);
    expect(result.map((c) => c.name)).toEqual(['Annie, Dark Child']);
    expect(result[0].subtypes).toEqual(['Annie']);
    expect(collapseCards([promo]).map((c) => c.name)).toEqual(['Annie, Dark Child']);
  });

  it('makes the rules text symbols readable', () => {
    expect(
      readableText(':rb_exhaust:: Deal 2. Pay :rb_energy_1::rb_rune_fury: or :rb_rune_rainbow:'),
    ).toBe('(Exhaust): Deal 2. Pay (1)(Fury) or (Any)');
    expect(readableText('Has :rb_might: more')).toBe('Has (Might) more');
    expect(index.byId.get('Noimage')?.text).toBe('');
  });

  it('builds a version from the counts of sets and printings', () => {
    expect(versionOf(14, 1758)).toBe('r2:14:1758');
  });
});

describe('sync', () => {
  const bulk = (cardList: unknown[]) =>
    new Response(JSON.stringify({ sets: [{ id: 'UNL' }, { id: 'VEN' }], cards: cardList }), {
      status: 200,
    });

  it('downloads the bulk file once and builds the cards and the version', async () => {
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      return bulk(printings);
    };
    const result = await syncRiftboundWith(fetchFn);
    expect(urls).toEqual(['https://api.rifthunt.com/bulk/cards']);
    expect(result.cards).toHaveLength(cards.length);
    expect(result.version).toBe(`r2:2:${printings.length}`);
  });

  it('gives the same version from the bulk-data index as from the bulk file', async () => {
    const index = {
      data: [
        { type: 'all_prices', card_count: 9, set_count: 9 },
        { type: 'all_cards', card_count: printings.length, set_count: 2 },
      ],
    };
    const urls: string[] = [];
    const version = await checkRiftboundVersionWith(async (url) => {
      urls.push(url);
      return new Response(JSON.stringify(index), { status: 200 });
    });
    expect(urls).toEqual(['https://api.rifthunt.com/bulk-data']);
    expect(version).toBe((await syncRiftboundWith(async () => bulk(printings))).version);
    await expect(
      checkRiftboundVersionWith(async () => new Response('{"data":[]}', { status: 200 })),
    ).rejects.toThrow(/Unexpected/);
  });

  it('fails on an HTTP error, an unexpected payload or no cards', async () => {
    await expect(syncRiftboundWith(async () => new Response('', { status: 500 }))).rejects.toThrow(
      /500/,
    );
    await expect(syncRiftboundWith(async () => bulk([{ name: 'x' }]))).rejects.toThrow(
      /Unexpected/,
    );
    await expect(
      syncRiftboundWith(async () => new Response('{"cards":[]}', { status: 200 })),
    ).rejects.toThrow(/Unexpected/);
    await expect(syncRiftboundWith(async () => bulk([]))).rejects.toThrow(/no cards/);
  });
});

describe('deck rules', () => {
  const deck = (over: Partial<DeckSections> = {}): DeckSections => ({
    legend: names(['Vi, Piltover Enforcer']),
    champion: names(['Vi, Peacekeeper']),
    main: names(['Vi, Peacekeeper', 'Vault Breaker', 'Rally']),
    runes: names(['Fury Rune', 'Order Rune']),
    battlefields: names(['Star Spring']),
    ...over,
  });

  it('has the section sizes, side section and copy limit of the game', () => {
    expect(riftbound.sections.map((s) => [s.id, s.min, s.max])).toEqual([
      ['legend', 1, 1],
      ['champion', 1, 1],
      ['main', 39, 999],
      ['runes', 12, 12],
      ['battlefields', 3, 3],
      ['side', 0, 10],
    ]);
    expect(riftbound.sideSection).toBe('side');
    expect(riftbound.copyLimit).toBe(3);
    expect(riftbound.rarities).toEqual([]);
  });

  it('accepts a deck within the Legend domains', () => {
    expect(validateRiftbound(deck(), index)).toEqual([]);
  });

  it('rejects cards and runes outside the Legend domains, but not Colorless ones', () => {
    const issues = validateRiftbound(
      deck({ main: names(['Vi, Peacekeeper', 'Pyke Hook']), runes: names(['Chaos Rune']) }),
      index,
    );
    expect(issues.some((i) => /outside.*domains: Pyke Hook/.test(i))).toBe(true);
    expect(issues.some((i) => /Runes outside.*Chaos Rune/.test(i))).toBe(true);
  });

  it('takes the Chosen Champion from the Champion section, not from the main deck', () => {
    expect(validateRiftbound(deck({ champion: {}, main: names(['Rally']) }), index)).toEqual([]);
  });

  it('requires the Champion to share the main name of the Legend', () => {
    expect(validateRiftbound(deck({ champion: names(['Jinx, Loose Cannon']) }), index)).toEqual([
      'The Champion must be a Vi card: Jinx, Loose Cannon',
    ]);
    expect(mainName('Kennen, Heart of the Tempest')).toBe('Kennen');
    expect(mainName('Rally')).toBe('Rally');
  });

  it('accepts only a Champion unit in the Champion section', () => {
    expect(validateRiftbound(deck({ champion: names(['Rally']) }), index)).toEqual([
      'Only a Champion unit belongs in the Champion section: Rally',
    ]);
    expect(validateRiftbound(deck({ champion: names(['Vi, Piltover Enforcer']) }), index)).toEqual([
      'Only a Champion unit belongs in the Champion section: Vi, Piltover Enforcer',
    ]);
  });

  it('applies the domains of the Legend to the Champion too', () => {
    const issues = validateRiftbound(deck({ champion: names(['Jinx, Loose Cannon']) }), index);
    expect(issues.some((i) => /outside/.test(i))).toBe(false);
    const wrong = buildIndex(
      collapseCards([
        api('Vi, Piltover Enforcer', 'Legend', ['Order'], { tags: ['Vi'] }),
        api('Vi, Peacekeeper', 'Unit', ['Fury'], { supertype: 'Champion', tags: ['Vi'] }),
      ]),
    );
    expect(
      validateRiftbound(
        { legend: names(['Vi, Piltover Enforcer']), champion: names(['Vi, Peacekeeper']) },
        wrong,
      ),
    ).toEqual(["Cards outside Vi, Piltover Enforcer's domains: Vi, Peacekeeper"]);
  });

  it('rejects signature cards of another champion', () => {
    const issues = validateRiftbound(
      deck({ main: names(['Vi, Peacekeeper', 'Pyke Hook']) }),
      index,
    );
    expect(issues.some((i) => /another champion: Pyke Hook/.test(i))).toBe(true);
  });

  it('allows at most three signature cards', () => {
    const issues = validateRiftbound(
      deck({ main: { 'Vi, Peacekeeper': 1, 'Vault Breaker': 4 } }),
      index,
    );
    expect(issues).toEqual(['At most 3 signature cards (found 4)']);
  });

  it('keeps each kind of card in its own section', () => {
    const issues = (d: DeckSections) => validateRiftbound(d, index);
    expect(issues(deck({ legend: names(['Rally']) }))).toEqual([
      'Only a Legend belongs in the Legend section: Rally',
    ]);
    expect(issues(deck({ legend: names(['Vi, Piltover Enforcer', 'Vi, Peacekeeper']) }))).toEqual([
      'Only a Legend belongs in the Legend section: Vi, Peacekeeper',
    ]);
    expect(issues(deck({ runes: names(['Fury Rune', 'Vi, Piltover Enforcer']) }))).toEqual([
      'Only runes belong in the Rune Deck: Vi, Piltover Enforcer',
    ]);
    expect(issues(deck({ battlefields: names(['Star Spring', 'Rally']) }))).toEqual([
      'Only battlefields belong in the Battlefields section: Rally',
    ]);
    expect(issues(deck({ main: names(['Vi, Peacekeeper', 'Fury Rune', 'Star Spring']) }))).toEqual([
      'Runes and battlefields belong in their own sections, not in the deck: Fury Rune, Star Spring',
    ]);
    expect(issues(deck({ side: names(['Star Spring']) }))).toEqual([
      'Runes and battlefields belong in their own sections, not in the deck: Star Spring',
    ]);
    expect(issues(deck({ side: names(['Rally']) }))).toEqual([]);
  });

  it('keeps a Legend out of the main deck, and says nothing without a Legend', () => {
    expect(
      validateRiftbound(deck({ main: names(['Vi, Piltover Enforcer', 'Vi, Peacekeeper']) }), index),
    ).toEqual(['A Legend belongs in the Legend section, not in the deck']);
    expect(validateRiftbound({ main: names(['Rally']) }, index)).toEqual([]);
  });
});

describe('text list format', () => {
  const format = riftbound.formats[0];

  it('round-trips a deck through export and import', () => {
    const original: DeckSections = {
      legend: { 'Vi, Piltover Enforcer': 1 },
      champion: { 'Vi, Peacekeeper': 1 },
      main: { 'Vi, Peacekeeper': 2, Rally: 2 },
      runes: { 'Fury Rune': 6, 'Order Rune': 6 },
      battlefields: { 'Star Spring': 1 },
      side: { 'Vault Breaker': 2 },
    };
    const text = format.export(original, index);
    expect(text).toContain('Champion:\n1x Vi, Peacekeeper');
    expect(text).toContain('MainDeck:\n2x Vi, Peacekeeper');
    expect(text).toContain('Runes:\n6x Fury Rune');
    expect(format.import(text, index)).toEqual({ sections: original, unknown: [] });
  });

  it('puts headerless lines in each card default section', () => {
    const result = parseImport(riftbound, index, '1 Vi, Piltover Enforcer\n3 Rally\n6 Fury Rune');
    expect(result.sections).toEqual({
      legend: { 'Vi, Piltover Enforcer': 1 },
      main: { Rally: 3 },
      runes: { 'Fury Rune': 6 },
    });
  });

  it('resolves the import example', () => {
    const lines = (riftbound.importExample ?? '').split('\n').filter((l) => /^\d+x?\s+\S/.test(l));
    const result = parseImport(riftbound, index, riftbound.importExample ?? '');
    expect(lines.length).toBe(6);
    expect(result.unknown).toEqual([]);
    expect(result.sections).toEqual({
      legend: { 'Vi, Piltover Enforcer': 1 },
      champion: { 'Vi, Peacekeeper': 1 },
      main: { Rally: 3 },
      battlefields: { 'Star Spring': 1 },
      runes: { 'Fury Rune': 6, 'Order Rune': 6 },
    });
  });

  it('imports the list players share, with its section headers', () => {
    const list = [
      'Legend:',
      '1 Vi, Piltover Enforcer',
      '',
      'Champion:',
      '1 Vi, Peacekeeper',
      '',
      'MainDeck:',
      '3 Rally',
      '1 Vault Breaker',
      '',
      'Battlefields:',
      '1 Star Spring',
      '',
      'Runes:',
      '6 Fury Rune',
      '6 Order Rune',
      '',
      'Sideboard:',
      '2 Rally',
    ].join('\n');
    const result = parseImport(riftbound, index, list);
    expect(result.unknown).toEqual([]);
    expect(result.sections).toEqual({
      legend: { 'Vi, Piltover Enforcer': 1 },
      champion: { 'Vi, Peacekeeper': 1 },
      main: { Rally: 3, 'Vault Breaker': 1 },
      battlefields: { 'Star Spring': 1 },
      runes: { 'Fury Rune': 6, 'Order Rune': 6 },
      side: { Rally: 2 },
    });
  });

  it('reads "Rune Pool:" as the Rune Deck, as some list sites write it', () => {
    const list = [
      'Battlefields:',
      '1 Star Spring',
      '',
      'Rune Pool:',
      '6 Fury Rune',
      '6 Order Rune',
    ];
    const result = parseImport(riftbound, index, list.join('\n'));
    expect(result.unknown).toEqual([]);
    expect(result.sections).toEqual({
      battlefields: { 'Star Spring': 1 },
      runes: { 'Fury Rune': 6, 'Order Rune': 6 },
    });
  });
});
