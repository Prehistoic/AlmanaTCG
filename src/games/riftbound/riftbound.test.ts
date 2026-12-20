import { describe, expect, it } from 'vitest';
import { parseImport } from '../import';
import { buildIndex, type DeckSections } from '../types';
import { riftbound } from './index';
import { validateRiftbound } from './rules';
import {
  baseName,
  collapseCards,
  isApiCard,
  jpegUrl,
  syncRiftboundWith,
  toCard,
  versionOf,
} from './sync';

const PNG = 'https://cmsassets.rgpub.io/sanity/images/ds/live/abc-744x1039.png?accountingTag=RB';

const api = (
  name: string,
  type: string,
  domain: string[],
  extra: {
    supertype?: string;
    tags?: string[];
    energy?: number;
    might?: number;
    image?: string | null;
  } = {},
) => ({
  name,
  classification: { type, supertype: extra.supertype ?? null, rarity: 'Rare', domain },
  attributes: { energy: extra.energy ?? null, might: extra.might ?? null, power: null },
  text: { plain: `${name} text` },
  set: { set_id: 'UNL', label: 'Unleashed' },
  media: { image_url: extra.image === undefined ? PNG : extra.image },
  tags: extra.tags ?? [],
  metadata: { alternate_art: false, overnumbered: false, signature: false },
});

const printings = [
  api('Vi - Piltover Enforcer (Signature)', 'Legend', ['Fury', 'Order'], { tags: ['Vi'] }),
  api('Vi - Piltover Enforcer', 'Legend', ['Fury', 'Order'], { tags: ['Vi'] }),
  api('Vi - Peacekeeper', 'Unit', ['Order'], {
    supertype: 'Champion',
    tags: ['Vi', 'Piltover'],
    energy: 5,
    might: 4,
  }),
  api('Vi - Peacekeeper (Alternate Art)', 'Unit', ['Order'], {
    supertype: 'Champion',
    tags: ['Vi'],
  }),
  api('Vault Breaker', 'Spell', ['Fury'], { supertype: 'Signature', tags: ['Vi'], energy: 2 }),
  api('Pyke Hook', 'Spell', ['Chaos'], { supertype: 'Signature', tags: ['Pyke'], energy: 2 }),
  api('Rally', 'Spell', ['Colorless'], { energy: 1 }),
  api('Fury Rune', 'Rune', ['Fury'], { supertype: 'Basic' }),
  api('Order Rune', 'Rune', ['Order'], { supertype: 'Basic' }),
  api('Chaos Rune', 'Rune', ['Chaos'], { supertype: 'Basic' }),
  api('Star Spring', 'Battlefield', ['Colorless']),
  api('Recruit (271) // Buff', 'Unit', ['Fury'], { supertype: 'Token' }),
  api('Noimage', 'Gear', ['Fury'], { image: null }),
];

const cards = collapseCards(printings);
const index = buildIndex(cards);
const names = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 1]));

describe('parsing', () => {
  it('accepts valid records and rejects malformed ones', () => {
    expect(printings.every(isApiCard)).toBe(true);
    expect(isApiCard({ name: 'x' })).toBe(false);
    expect(isApiCard({ ...printings[0], tags: 'Vi' })).toBe(false);
    expect(isApiCard({ ...printings[0], attributes: { energy: 'a' } })).toBe(false);
    expect(isApiCard(null)).toBe(false);
  });

  it('strips variant suffixes from names', () => {
    expect(baseName('Vi - Peacekeeper (Alternate Art)')).toBe('Vi - Peacekeeper');
    expect(baseName('Ahri - Nine-Tailed Fox (Metal)')).toBe('Ahri - Nine-Tailed Fox');
    expect(baseName('Rally')).toBe('Rally');
  });

  it('collapses printings to one card per name, preferring the plain printing, and skips tokens', () => {
    expect(cards.map((c) => c.name)).toEqual([
      'Vi - Piltover Enforcer',
      'Vi - Peacekeeper',
      'Vault Breaker',
      'Pyke Hook',
      'Rally',
      'Fury Rune',
      'Order Rune',
      'Chaos Rune',
      'Star Spring',
      'Noimage',
    ]);
    expect(index.byId.get('Vi - Peacekeeper')?.subtypes).toEqual(['Vi', 'Piltover']);
  });

  it('maps fields, sections and copy limits', () => {
    expect(index.byId.get('Vi - Peacekeeper')).toMatchObject({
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
    expect(index.byId.get('Vi - Piltover Enforcer')).toMatchObject({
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

  it('builds a version from the sets', () => {
    expect(
      versionOf([
        { set_id: 'A', card_count: 3, published_on: '2026-01-01' },
        { set_id: 'B', card_count: 4, published_on: '2026-05-01' },
      ]),
    ).toBe('r1:2:7:2026-05-01');
  });
});

describe('sync', () => {
  const page = (items: unknown[], pages: number) =>
    new Response(JSON.stringify({ items, pages }), { status: 200 });

  it('reads the sets, then every page of cards', async () => {
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      if (url.endsWith('/sets')) return page([{ set_id: 'UNL', card_count: 5 }], 1);
      return url.includes('page=1') ? page(printings.slice(0, 5), 2) : page(printings.slice(5), 2);
    };
    const result = await syncRiftboundWith(fetchFn, 0);
    expect(urls).toEqual([
      'https://api.riftcodex.com/sets',
      'https://api.riftcodex.com/cards?size=100&page=1',
      'https://api.riftcodex.com/cards?size=100&page=2',
    ]);
    expect(result.cards).toHaveLength(cards.length);
    expect(result.version).toBe('r1:1:5:');
  });

  it('fetches the pages after the first a few at a time and keeps their order', async () => {
    const pages = 6;
    let running = 0;
    let peak = 0;
    const fetchFn = async (url: string) => {
      if (url.endsWith('/sets')) return page([{ set_id: 'UNL', card_count: 6 }], 1);
      const n = Number(/page=(\d+)/.exec(url)?.[1]);
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return page([api(`Card ${n}`, 'Unit', ['Fury'])], pages);
    };
    const result = await syncRiftboundWith(fetchFn, 0);
    expect(result.cards.map((c) => c.name).sort()).toEqual(
      Array.from({ length: pages }, (_, i) => `Card ${i + 1}`),
    );
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(4);
  });

  it('fails on an HTTP error or an unexpected payload', async () => {
    await expect(
      syncRiftboundWith(async () => new Response('', { status: 500 }), 0),
    ).rejects.toThrow(/500/);
    const bad = async (url: string) =>
      url.endsWith('/sets') ? page([], 1) : page([{ name: 'x' }], 1);
    await expect(syncRiftboundWith(bad, 0)).rejects.toThrow(/Unexpected/);
  });
});

describe('deck rules', () => {
  const deck = (over: Partial<DeckSections> = {}): DeckSections => ({
    legend: names(['Vi - Piltover Enforcer']),
    main: names(['Vi - Peacekeeper', 'Vault Breaker', 'Rally']),
    runes: names(['Fury Rune', 'Order Rune']),
    battlefields: names(['Star Spring']),
    ...over,
  });

  it('has the section sizes, side section and copy limit of the game', () => {
    expect(riftbound.sections.map((s) => [s.id, s.min, s.max])).toEqual([
      ['legend', 1, 1],
      ['main', 40, 999],
      ['runes', 12, 12],
      ['battlefields', 3, 3],
      ['side', 0, 8],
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
      deck({ main: names(['Vi - Peacekeeper', 'Pyke Hook']), runes: names(['Chaos Rune']) }),
      index,
    );
    expect(issues.some((i) => /outside.*domains: Pyke Hook/.test(i))).toBe(true);
    expect(issues.some((i) => /Runes outside.*Chaos Rune/.test(i))).toBe(true);
  });

  it('requires a Chosen Champion of the Legend', () => {
    expect(validateRiftbound(deck({ main: names(['Rally']) }), index)).toEqual([
      "The deck needs a Chosen Champion unit of Vi - Piltover Enforcer's champion",
    ]);
  });

  it('rejects signature cards of another champion', () => {
    const issues = validateRiftbound(
      deck({ main: names(['Vi - Peacekeeper', 'Pyke Hook']) }),
      index,
    );
    expect(issues.some((i) => /another champion: Pyke Hook/.test(i))).toBe(true);
  });

  it('allows at most three signature cards', () => {
    const issues = validateRiftbound(
      deck({ main: { 'Vi - Peacekeeper': 1, 'Vault Breaker': 4 } }),
      index,
    );
    expect(issues).toEqual(['At most 3 signature cards (found 4)']);
  });

  it('keeps a Legend out of the main deck, and says nothing without a Legend', () => {
    expect(
      validateRiftbound(
        deck({ main: names(['Vi - Piltover Enforcer', 'Vi - Peacekeeper']) }),
        index,
      ),
    ).toEqual(['A Legend belongs in the Legend section, not in the deck']);
    expect(validateRiftbound({ main: names(['Rally']) }, index)).toEqual([]);
  });
});

describe('text list format', () => {
  const format = riftbound.formats[0];

  it('round-trips a deck through export and import', () => {
    const original: DeckSections = {
      legend: { 'Vi - Piltover Enforcer': 1 },
      main: { 'Vi - Peacekeeper': 3, Rally: 2 },
      runes: { 'Fury Rune': 6, 'Order Rune': 6 },
      battlefields: { 'Star Spring': 1 },
      side: { 'Vault Breaker': 2 },
    };
    const text = format.export(original, index);
    expect(text).toContain('Rune Deck:\n6x Fury Rune');
    expect(format.import(text, index)).toEqual({ sections: original, unknown: [] });
  });

  it('puts headerless lines in each card default section', () => {
    const result = parseImport(riftbound, index, '1 Vi - Piltover Enforcer\n3 Rally\n6 Fury Rune');
    expect(result.sections).toEqual({
      legend: { 'Vi - Piltover Enforcer': 1 },
      main: { Rally: 3 },
      runes: { 'Fury Rune': 6 },
    });
  });

  it('resolves the import example', () => {
    const lines = (riftbound.importExample ?? '').split('\n').filter((l) => /^\d+x?\s+\S/.test(l));
    const ex = buildIndex(
      collapseCards([
        api('Vi - Piltover Enforcer', 'Legend', ['Fury', 'Order']),
        api('Vi - Peacekeeper', 'Unit', ['Order']),
        api('Fury Rune', 'Rune', ['Fury']),
        api('Order Rune', 'Rune', ['Order']),
      ]),
    );
    const result = parseImport(riftbound, ex, riftbound.importExample ?? '');
    expect(lines.length).toBe(4);
    expect(result.unknown).toEqual([]);
    expect(result.sections.runes).toEqual({ 'Fury Rune': 6, 'Order Rune': 6 });
    expect(result.sections.legend).toEqual({ 'Vi - Piltover Enforcer': 1 });
  });
});
