import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { parseImport } from '../import';
import { filterMatcher } from '../search';
import { buildIndex, externalKey, type DeckSections } from '../types';
import { pokemon } from './index';
import { plainFormat, ptcglFormat } from './ptcgl';
import {
  PTCGL_SCHEME,
  UNLIMITED,
  nameKey,
  printingCards,
  isApiCard,
  isApiSet,
  syncPokemonWith,
  versionOf,
  type ApiCard,
  type ApiSet,
} from './sync';

const set = (id: string, ptcgoCode: string | undefined, releaseDate: string): ApiSet => ({
  id,
  name: `Set ${id}`,
  releaseDate,
  updatedAt: `${releaseDate} 10:00:00`,
  ptcgoCode,
});
const legal = { unlimited: 'Legal', standard: 'Legal', expanded: 'Legal' };
const card = (
  id: string,
  name: string,
  supertype: string,
  extra: Partial<ApiCard> = {},
): ApiCard => ({
  id,
  name,
  supertype,
  number: id.split('-')[1],
  images: { small: `https://img.test/${id}.png`, large: `https://img.test/${id}_hires.png` },
  ...extra,
});

const old = set('base1', 'BS', '1999/01/09');
const mid = set('swsh1', 'SSH', '2020/02/07');
const recent = set('sv1', 'SVI', '2023/03/31');
const promo = set('svp', 'PR-SV', '2023/04/01');
const energySet = set('sve', 'SVE', '2023/03/31');

const printings = [
  {
    set: old,
    card: card('base1-1', 'Charmander', 'Pokémon', {
      subtypes: ['Basic'],
      hp: '50',
      types: ['Fire'],
    }),
  },
  {
    set: recent,
    card: card('sv1-26', 'Charmander', 'Pokémon', {
      subtypes: ['Basic'],
      hp: '70',
      types: ['Fire'],
      attacks: [{ name: 'Ember', cost: ['Fire'], damage: '30', text: 'Discard an Energy.' }],
      abilities: [{ name: 'Blaze', type: 'Ability', text: 'Burns.' }],
      regulationMark: 'G',
      legalities: legal,
    }),
  },
  {
    set: old,
    card: card('base1-4', 'Professor Oak', 'Trainer', {
      subtypes: ['Supporter'],
      rules: ['Draw 7.'],
      legalities: { unlimited: 'Legal' },
    }),
  },
  {
    set: recent,
    card: card('sv1-189', "Professor's Research", 'Trainer', {
      subtypes: ['Supporter'],
      rules: ['Discard your hand and draw 7 cards.'],
      legalities: legal,
    }),
  },
  {
    set: promo,
    card: card('svp-044', "Professor's Research", 'Trainer', {
      subtypes: ['Supporter'],
      legalities: legal,
    }),
  },
  {
    set: mid,
    card: card('swsh1-9', "Erika's Jigglypuff", 'Pokémon', {
      subtypes: ['Basic'],
      hp: '60',
      types: ['Colorless'],
    }),
  },
  {
    set: recent,
    card: card('sv1-200', "Erika's Jigglypuff", 'Trainer', { subtypes: ['Supporter'] }),
  },
  {
    set: mid,
    card: card('swsh1-100', 'Darkness Energy', 'Energy', {
      subtypes: ['Special'],
      rules: ['Provides Darkness.'],
    }),
  },
  { set: recent, card: card('sv1-257', 'Darkness Energy', 'Energy', { subtypes: ['Basic'] }) },
  { set: recent, card: card('sv1-258', 'Basic Fire Energy', 'Energy', { subtypes: ['Basic'] }) },
  { set: energySet, card: card('sve-2', 'Basic Fire Energy', 'Energy', { subtypes: ['Basic'] }) },
  {
    set: recent,
    card: card('sv1-300', 'Max Rod', 'Trainer', {
      subtypes: ['Item', 'ACE SPEC'],
      regulationMark: 'G',
      legalities: legal,
    }),
  },
  {
    set: recent,
    card: card('sv1-301', 'Prime Catcher', 'Trainer', { subtypes: ['Item', 'ACE SPEC'] }),
  },
  {
    set: mid,
    card: card('swsh1-20', 'Radiant Charizard', 'Pokémon', {
      subtypes: ['Basic', 'Radiant'],
      hp: '160',
      types: ['Fire'],
    }),
  },
  {
    set: mid,
    card: card('swsh1-21', 'Radiant Eternatus', 'Pokémon', {
      subtypes: ['Basic', 'Radiant'],
      hp: '130',
      types: ['Darkness'],
    }),
  },
  {
    set: mid,
    card: card('swsh1-30', 'Charmeleon', 'Pokémon', {
      subtypes: ['Stage 1'],
      hp: '90',
      types: ['Fire'],
    }),
  },
  {
    set: mid,
    card: card('swsh1-40', 'Prism Thing', 'Pokémon', {
      subtypes: ['Basic', 'Prism Star'],
      types: ['Fire'],
    }),
  },
  { set: mid, card: card('x-1', 'Odd', 'Unknown') },
];

const cards = printingCards(printings);
const index = buildIndex(cards);
const byId = (id: string) => {
  const found = index.byId.get(id);
  if (!found) throw new Error(`No card ${id}`);
  return found;
};

/** The deck report the app shows. */
const report = (deck: DeckSections) =>
  validateDeck(deck, pokemon.sections, pokemon.copyLimit, pokemon.validate?.(deck, index), index);

const FIRE = 'sv1-258';
/** 60 cards: the given ones (by printing id), completed with basic Fire Energy. */
const sixty = (extra: Record<string, number>): DeckSections => {
  const used = Object.values(extra).reduce((a, b) => a + b, 0);
  return { main: { [FIRE]: 60 - used, ...extra } };
};

describe('printingCards', () => {
  it('makes a card of every printing, with the dataset id and the plain name', () => {
    expect(cards.filter((c) => c.name === 'Charmander').map((c) => c.id)).toEqual([
      'base1-1',
      'sv1-26',
    ]);
    expect(cards.filter((c) => c.name === "Professor's Research").map((c) => c.id)).toEqual([
      'sv1-189',
      'svp-044',
    ]);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    expect(byId('sv1-26')).toMatchObject({
      id: 'sv1-26',
      name: 'Charmander',
      variant: 'SVI 26',
      category: 'Pokémon',
      typeLine: 'Basic · Pokémon · Fire · 70 HP',
      imageUrl: 'https://img.test/sv1-26.png',
      imageFallbacks: ['https://img.test/sv1-26_hires.png'],
      subtypes: ['Basic'],
      section: 'main',
      limitKey: 'charmander',
      attrs: { category: 'Pokémon', type: 'Fire', pref: '0' },
    });
    expect(byId('sv1-26').text).toBe(
      'Ability: Blaze - Burns.\nEmber 30 [Fire]: Discard an Energy.',
    );
  });

  it("keeps each printing's own picture and variant", () => {
    expect(byId('base1-1').imageUrl).toBe('https://img.test/base1-1.png');
    expect(byId('base1-1').variant).toBe('BS 1');
    expect(byId('svp-044').variant).toBe('PR-SV 044');
  });

  it('keeps one energy type per card, in the values the filter offers', () => {
    const type = pokemon.filters.find(({ key }) => key === 'type');
    expect(type).toMatchObject({ kind: 'colors', max: 1, independent: true });
    expect(type?.options).toContain(byId('sv1-26').attrs.type);
    expect(type?.options).toContain(byId('swsh1-9').attrs.type);
    expect(byId('sv1-189').attrs.type).toBeUndefined();
  });

  it('keeps every printing reachable by its set code and number', () => {
    expect(byId('sv1-189').externalIds?.[PTCGL_SCHEME]).toEqual(['SVI 189']);
    expect(byId('svp-044').externalIds?.[PTCGL_SCHEME]).toEqual(['PR-SV 44']);
    expect(index.byExternalId.get(externalKey(PTCGL_SCHEME, 'BS 1'))).toBe(byId('base1-1'));
  });

  it('gives printings of a name one limit key, and tells kinds sharing a name apart', () => {
    expect(byId('sv1-189').limitKey).toBe(byId('svp-044').limitKey);
    expect(byId('swsh1-9').limitKey).toBe("erika's jigglypuff");
    expect(byId('sv1-200').limitKey).toBe("erika's jigglypuff (trainer)");
    expect(byId('sv1-257').limitKey).toBe('darkness energy');
    expect(byId('swsh1-100').limitKey).toBe('darkness energy (special energy)');
    expect(byId('sv1-200').name).toBe("Erika's Jigglypuff");
  });

  it('sets copy limits: unlimited basic Energy, one ACE SPEC, Radiant or Prism Star', () => {
    expect(byId('sv1-258').copyLimit).toBe(UNLIMITED);
    expect(byId('sv1-300').copyLimit).toBe(1);
    expect(byId('swsh1-20').copyLimit).toBe(1);
    expect(byId('swsh1-40').copyLimit).toBe(1);
    expect(byId('sv1-26').copyLimit).toBeUndefined();
    expect(byId('swsh1-100').copyLimit).toBeUndefined();
  });

  it('skips unknown supertypes and uses the large picture when there is no small one', () => {
    expect(cards.some((c) => c.name === 'Odd')).toBe(false);
    const [c] = printingCards([
      { set: old, card: card('a-1', 'A', 'Pokémon', { images: { large: 'L' } }) },
    ]);
    expect(c.imageUrl).toBe('L');
    expect(c.imageFallbacks).toBeUndefined();
  });

  it('names a set without a TCG Live code by its id', () => {
    const [c] = printingCards([
      { set: set('xy1', undefined, '2014/02/05'), card: card('xy1-3', 'A', 'Pokémon') },
    ]);
    expect(c.variant).toBe('XY1 3');
    expect(c.externalIds).toBeUndefined();
  });
});

describe('API validation', () => {
  it('accepts cards and sets and rejects broken ones', () => {
    const good = printings[1].card;
    expect(isApiCard(good)).toBe(true);
    expect(isApiCard({ ...good, name: '' })).toBe(false);
    expect(isApiCard({ ...good, attacks: [{ cost: [] }] })).toBe(false);
    expect(isApiCard({ ...good, hp: 70 })).toBe(false);
    expect(isApiCard('junk')).toBe(false);
    expect(isApiSet(recent)).toBe(true);
    expect(isApiSet({ ...recent, id: '../x' })).toBe(false);
    expect(isApiSet({ ...recent, releaseDate: 5 })).toBe(false);
  });
});

describe('sync', () => {
  const sets = [recent, old];
  const files = (): Record<string, unknown> => ({
    '/sets/en.json': sets,
    '/cards/en/base1.json': [printings[0].card, printings[2].card],
    '/cards/en/sv1.json': [printings[1].card, printings[3].card],
  });
  const fetchFn = (data: Record<string, unknown>, calls: string[] = []) => {
    return (url: string) => {
      const path = url.replace(
        'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master',
        '',
      );
      calls.push(path);
      return Promise.resolve(
        path in data ? Response.json(data[path]) : new Response('', { status: 404 }),
      );
    };
  };

  it('downloads each set once and makes a card of every printing', async () => {
    const calls: string[] = [];
    const { cards: synced, version } = await syncPokemonWith(fetchFn(files(), calls), 0, 2);
    expect(calls.sort()).toEqual(['/cards/en/base1.json', '/cards/en/sv1.json', '/sets/en.json']);
    expect(synced.map((c) => c.id)).toEqual(['base1-1', 'base1-4', 'sv1-26', 'sv1-189']);
    expect(synced.find((c) => c.id === 'sv1-26')?.typeLine).toContain('70 HP');
    expect(version).toBe(versionOf(sets));
  });

  it('fails on a bad cards response instead of caching it', async () => {
    const data = { ...files(), '/cards/en/sv1.json': [{ nope: 1 }] };
    await expect(syncPokemonWith(fetchFn(data), 0, 1)).rejects.toThrow(/sv1/);
  });

  it('fails on a missing cards file', async () => {
    const data = files();
    delete data['/cards/en/sv1.json'];
    await expect(syncPokemonWith(fetchFn(data), 0, 1)).rejects.toThrow(/404/);
  });

  it('fails when the sets file is not a list of sets', async () => {
    const data = { ...files(), '/sets/en.json': { data: [] } };
    await expect(syncPokemonWith(fetchFn(data), 0, 1)).rejects.toThrow(/sets/);
  });

  it('versions by revision, set count and newest update', () => {
    expect(versionOf(sets)).toBe(`r2:2:${recent.updatedAt}`);
    expect(versionOf([...sets, set('new', 'NEW', '2024/01/01')])).not.toBe(versionOf(sets));
  });
});

describe('deck rules', () => {
  it('accepts exactly 60 cards with a Basic Pokémon and unlimited basic Energy', () => {
    expect(report(sixty({ 'sv1-26': 4, 'sv1-189': 4 })).valid).toBe(true);
  });

  it('rejects other sizes', () => {
    expect(report({ main: { 'sv1-26': 4 } }).sectionIssues.main).toMatch(/at least 60/);
    expect(report({ main: { [FIRE]: 61 } }).sectionIssues.main).toMatch(/at most 60/);
  });

  it('limits copies to 4 by name across printings, except basic Energy', () => {
    expect(report(sixty({ 'sv1-26': 5 })).overLimit).toEqual(['Charmander']);
    expect(report(sixty({ 'sv1-26': 4 })).overLimit).toEqual([]);
    expect(report(sixty({ 'sv1-26': 2, 'base1-1': 2 })).overLimit).toEqual([]);
    expect(report(sixty({ 'sv1-26': 3, 'base1-1': 2 })).overLimit).toEqual(['Charmander']);
    expect(report(sixty({ 'sv1-189': 2, 'svp-044': 2 })).overLimit).toEqual([]);
    expect(report(sixty({ 'sv1-189': 2, 'svp-044': 3 })).overLimit).toEqual([
      "Professor's Research",
    ]);
    expect(report(sixty({ 'sv1-258': 40, 'sve-2': 10 })).overLimit).toEqual([]);
    expect(report(sixty({ 'swsh1-100': 5, 'sv1-26': 1 })).overLimit).toEqual(['Darkness Energy']);
    // The Pokémon and the Trainer named alike are different cards.
    expect(report(sixty({ 'swsh1-9': 4, 'sv1-200': 4 })).overLimit).toEqual([]);
  });

  it('needs a Basic Pokémon', () => {
    expect(report(sixty({ 'swsh1-30': 4 })).ruleIssues).toEqual([
      'A deck needs at least one Basic Pokémon',
    ]);
    expect(report(sixty({ 'swsh1-20': 1 })).ruleIssues).toEqual([]);
    expect(pokemon.validate?.({}, index)).toEqual([]);
  });

  it('allows one ACE SPEC card in total', () => {
    expect(report(sixty({ 'sv1-26': 1, 'sv1-300': 1 })).valid).toBe(true);
    const r = report(sixty({ 'sv1-26': 1, 'sv1-300': 1, 'sv1-301': 1 }));
    expect(r.ruleIssues).toEqual(['A deck may have only one ACE SPEC card (found 2)']);
    expect(report(sixty({ 'sv1-26': 1, 'sv1-300': 2 })).overLimit).toEqual(['Max Rod']);
  });

  it('allows one Radiant Pokémon in total', () => {
    expect(report(sixty({ 'swsh1-20': 1 })).valid).toBe(true);
    const r = report(sixty({ 'swsh1-20': 1, 'swsh1-21': 1 }));
    expect(r.ruleIssues).toEqual(['A deck may have only one Radiant Pokémon (found 2)']);
  });
});

describe('Pokémon TCG Live format', () => {
  const live = `Pokémon: 5
4 Whatever SVI 26
1 Radiant Charizard SSH 20

Trainer: 4
4 Professor's Research SVI 189

Energy: 51
51 Basic {R} Energy SVE 2

Total Cards: 60
`;
  const deck: DeckSections = {
    main: { 'sv1-26': 4, 'swsh1-20': 1, 'sv1-189': 4, 'sve-2': 51 },
  };

  it('is the default format, without a detect hook', () => {
    expect(ptcglFormat.detect).toBeUndefined();
    expect(pokemon.formats[0]).toBe(ptcglFormat);
  });

  it('imports the exact printing by set code and number, ignoring headers and totals', () => {
    const r = ptcglFormat.import(live, index);
    expect(r.unknown).toEqual([]);
    expect(r.sections).toEqual(deck);
  });

  it('matches the set and number of an old printing and promo numbering', () => {
    const r = ptcglFormat.import('1 Anything BS 1\n2 Whatever PR-SV 044\n1 Other PR-SV 44', index);
    expect(r.sections.main).toEqual({ 'base1-1': 1, 'svp-044': 3 });
  });

  it('gives a name alone its representative printing', () => {
    const r = ptcglFormat.import(
      "4 Charmander\n3x Professor's Research\n1 Basic {R} Energy\n2 Erika's Jigglypuff (Trainer)",
      index,
    );
    // The newest of the best printings: not the old Charmander, the later of two promos and sets.
    expect(r.sections.main).toEqual({ 'sv1-26': 4, 'svp-044': 3, 'sve-2': 1, 'sv1-200': 2 });
    expect(r.unknown).toEqual([]);
  });

  it('falls back to the name when the set is unknown', () => {
    const r = ptcglFormat.import('4 Charmander XXX 99\n2 Missing Card', index);
    expect(r.sections.main).toEqual({ 'sv1-26': 4 });
    expect(r.unknown).toEqual(['2 Missing Card']);
  });

  it('prefers a regular Standard printing over a newer secret rare or non-Standard one', () => {
    const sized = { ...recent, printedTotal: 100 };
    const standard = { standard: 'Legal' };
    const nonStandard = { unlimited: 'Legal' };
    const idx = buildIndex(
      printingCards([
        { set: old, card: card('b-5', 'A', 'Pokémon', { legalities: nonStandard }) },
        { set: sized, card: card('sv1-5', 'A', 'Pokémon', { legalities: standard }) },
        { set: sized, card: card('sv1-150', 'A', 'Pokémon', { legalities: standard }) },
        { set: promo, card: card('svp-9', 'A', 'Pokémon', { legalities: nonStandard }) },
      ]),
    );
    expect(ptcglFormat.import('1 A', idx).sections.main).toEqual({ 'sv1-5': 1 });
    // The lookup is cached per index and ignores the case of the name.
    expect(ptcglFormat.import('2 a', idx).sections.main).toEqual({ 'sv1-5': 2 });
  });

  it('exports grouped by category with set codes and Energy symbols', () => {
    expect(ptcglFormat.export(deck, index)).toBe(`Pokémon: 5
4 Charmander SVI 26
1 Radiant Charizard SSH 20

Trainer: 4
4 Professor's Research SVI 189

Energy: 51
51 Basic {R} Energy SVE 2

Total Cards: 60
`);
  });

  it('round-trips an export to the same printings', () => {
    const mixed: DeckSections = { main: { 'sv1-26': 2, 'base1-1': 2, 'svp-044': 1, 'sv1-189': 3 } };
    expect(ptcglFormat.import(ptcglFormat.export(mixed, index), index)).toEqual({
      sections: mixed,
      unknown: [],
    });
    expect(ptcglFormat.import(ptcglFormat.export(deck, index), index)).toEqual({
      sections: deck,
      unknown: [],
    });
  });
});

describe('plain text format', () => {
  const plain = pokemon.formats.find((f) => f.id === 'plain');
  if (!plain) throw new Error('No plain text format');

  it('writes plain names, merging printings, and reads them as representative printings', () => {
    const deck: DeckSections = { main: { 'sv1-26': 1, 'base1-1': 2, 'sv1-200': 1, [FIRE]: 56 } };
    const text = plain.export(deck, index);
    expect(text).toBe(
      "Main:\n3x Charmander\n1x Erika's Jigglypuff (Trainer)\n56x Basic Fire Energy\n",
    );
    expect(plain.import(text, index)).toEqual({
      sections: { main: { 'sv1-26': 3, 'sv1-200': 1, 'sve-2': 56 } },
      unknown: [],
    });
    expect(parseImport(pokemon, index, text).sections).toEqual(plain.import(text, index).sections);
  });

  it('is a txt format', () => {
    expect(plainFormat(pokemon.sections).extension).toBe('txt');
  });
});

describe('module', () => {
  it('has the expected shape', () => {
    expect(pokemon).toMatchObject({
      id: 'pokemon',
      copyLimit: 4,
      rarities: [],
      defaultTarget: '',
      subcategories: 'none',
    });
    expect(pokemon.sections).toEqual([{ id: 'main', label: 'Main', min: 60, max: 60 }]);
    expect(pokemon.filters.map(({ key }) => key)).toEqual(['category', 'type']);
    expect(pokemon.filters.filter((f) => f.primary).map(({ key }) => key)).toEqual(['category']);
  });

  it('filters by attributes', () => {
    const ids = cards.filter(filterMatcher({ category: 'Pokémon', type: 'Fire' })).map((c) => c.id);
    expect(ids).toContain('sv1-26');
    expect(ids).toContain('base1-1');
    expect(ids).not.toContain('sv1-300');
  });

  it('has an import example that resolves against real card names', () => {
    const names = new Set(["Professor's Research", 'Charmander', 'Charizard ex', 'Fire Energy']);
    const idx = buildIndex(
      [...names].map((n) => ({
        ...byId('sv1-26'),
        id: n,
        name: n,
        limitKey: nameKey(n),
        externalIds: undefined,
      })),
    );
    const result = parseImport(pokemon, idx, pokemon.importExample ?? '');
    expect(result.unknown).toEqual([]);
    expect(Object.values(result.sections.main).reduce((a, b) => a + b, 0)).toBe(20);
  });
});

describe('promo numbers with a prefix', () => {
  it('can be found with or without the prefix', () => {
    const swshp = set('swshp', 'PR-SW', '2020/01/01');
    const idx = buildIndex(
      printingCards([{ set: swshp, card: card('swshp-SWSH230', 'Zacian', 'Pokémon') }]),
    );
    const lookup = (n: string) => idx.byExternalId.get(externalKey(PTCGL_SCHEME, n))?.id;
    expect(lookup('PR-SW SWSH230')).toBe('swshp-SWSH230');
    expect(lookup('PR-SW 230')).toBe('swshp-SWSH230');
  });
});
