import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { parseImport } from '../import';
import { filterMatcher } from '../search';
import { buildIndex, externalKey, type DeckSections } from '../types';
import { pokemon } from './index';
import { ptcglFormat } from './ptcgl';
import {
  PTCGL_SCHEME,
  UNLIMITED,
  collapseCards,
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

const cards = collapseCards(printings);
const index = buildIndex(cards);
const byName = (n: string) => {
  const found = cards.find((c) => c.name === n);
  if (!found) throw new Error(`No card ${n}`);
  return found;
};

/** The deck report the app shows. */
const report = (deck: DeckSections) =>
  validateDeck(deck, pokemon.sections, pokemon.copyLimit, pokemon.validate?.(deck, index), index);

/** 60 cards: the given ones, completed with basic Fire Energy. */
const sixty = (extra: Record<string, number>): DeckSections => {
  const used = Object.values(extra).reduce((a, b) => a + b, 0);
  return { main: { 'Basic Fire Energy': 60 - used, ...extra } };
};

describe('collapseCards', () => {
  it('collapses printings by name and keeps the newest one', () => {
    expect(cards.filter((c) => c.name === 'Charmander')).toHaveLength(1);
    expect(byName('Charmander')).toMatchObject({
      id: 'Charmander',
      category: 'Pokémon',
      typeLine: 'Basic · Pokémon · Fire · 70 HP',
      imageUrl: 'https://img.test/sv1-26.png',
      imageFallbacks: ['https://img.test/sv1-26_hires.png'],
      subtypes: ['Basic'],
      section: 'main',
      attrs: {
        category: 'Pokémon',
        type: 'Fire',
        hp: '70',
        regulation: 'G',
        format: 'Standard',
        set: 'Set sv1',
      },
    });
    expect(byName('Charmander').text).toBe(
      'Ability: Blaze - Burns.\nEmber 30 [Fire]: Discard an Energy.',
    );
  });

  it('marks a card legal in Standard when any printing is, else Unlimited', () => {
    expect(byName('Professor Oak').attrs.format).toBe('Unlimited');
    expect(byName("Professor's Research").attrs.format).toBe('Standard');
  });

  it('keeps every printing reachable by set code and number', () => {
    const keys = byName("Professor's Research").externalIds?.[PTCGL_SCHEME];
    expect(keys).toEqual(expect.arrayContaining(['SVI 189', 'PR-SV 44']));
    expect(keys?.[0]).toBe('PR-SV 44');
    expect(index.byExternalId.get(externalKey(PTCGL_SCHEME, 'BS 1'))).toBe(byName('Charmander'));
  });

  it('tells cards of different kinds sharing a name apart', () => {
    expect(byName("Erika's Jigglypuff").category).toBe('Pokémon');
    expect(byName("Erika's Jigglypuff (Trainer)").category).toBe('Trainer');
    expect(byName('Darkness Energy').subtypes).toEqual(['Basic']);
    expect(byName('Darkness Energy (Special Energy)').subtypes).toEqual(['Special']);
  });

  it('sets copy limits: unlimited basic Energy, one ACE SPEC, Radiant or Prism Star', () => {
    expect(byName('Basic Fire Energy').copyLimit).toBe(UNLIMITED);
    expect(byName('Max Rod').copyLimit).toBe(1);
    expect(byName('Radiant Charizard').copyLimit).toBe(1);
    expect(byName('Prism Thing').copyLimit).toBe(1);
    expect(byName('Charmander').copyLimit).toBeUndefined();
    expect(byName('Darkness Energy (Special Energy)').copyLimit).toBeUndefined();
  });

  it('skips unknown supertypes and uses the large picture when there is no small one', () => {
    expect(cards.some((c) => c.name === 'Odd')).toBe(false);
    const [c] = collapseCards([
      { set: old, card: card('a-1', 'A', 'Pokémon', { images: { large: 'L' } }) },
    ]);
    expect(c.imageUrl).toBe('L');
    expect(c.imageFallbacks).toBeUndefined();
  });

  it('falls back to an older printing when the newest has no picture', () => {
    const [c] = collapseCards([
      { set: old, card: card('a-1', 'A', 'Pokémon') },
      { set: recent, card: card('a-2', 'A', 'Pokémon', { images: null }) },
    ]);
    expect(c.imageUrl).toBe('https://img.test/a-1.png');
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

  it('downloads each set once and collapses the printings, newest last', async () => {
    const calls: string[] = [];
    const { cards: synced, version } = await syncPokemonWith(fetchFn(files(), calls), 0, 2);
    expect(calls.sort()).toEqual(['/cards/en/base1.json', '/cards/en/sv1.json', '/sets/en.json']);
    expect(synced.map((c) => c.name).sort()).toEqual([
      'Charmander',
      'Professor Oak',
      "Professor's Research",
    ]);
    expect(synced.find((c) => c.name === 'Charmander')?.attrs.hp).toBe('70');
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
    expect(versionOf(sets)).toBe(`r1:2:${recent.updatedAt}`);
    expect(versionOf([...sets, set('new', 'NEW', '2024/01/01')])).not.toBe(versionOf(sets));
  });
});

describe('deck rules', () => {
  it('accepts exactly 60 cards with a Basic Pokémon and unlimited basic Energy', () => {
    expect(report(sixty({ Charmander: 4, "Professor's Research": 4 })).valid).toBe(true);
  });

  it('rejects other sizes', () => {
    expect(report({ main: { Charmander: 4 } }).sectionIssues.main).toMatch(/at least 60/);
    expect(report({ main: { 'Basic Fire Energy': 61 } }).sectionIssues.main).toMatch(/at most 60/);
  });

  it('limits copies to 4 by name, except basic Energy', () => {
    expect(report(sixty({ Charmander: 5 })).overLimit).toEqual(['Charmander']);
    expect(report(sixty({ Charmander: 4 })).overLimit).toEqual([]);
    expect(
      report(sixty({ 'Darkness Energy (Special Energy)': 5, Charmander: 1 })).overLimit,
    ).toEqual(['Darkness Energy (Special Energy)']);
  });

  it('needs a Basic Pokémon', () => {
    expect(report(sixty({ Charmeleon: 4 })).ruleIssues).toEqual([
      'A deck needs at least one Basic Pokémon',
    ]);
    expect(report(sixty({ 'Radiant Charizard': 1 })).ruleIssues).toEqual([]);
    expect(pokemon.validate?.({}, index)).toEqual([]);
  });

  it('allows one ACE SPEC card in total', () => {
    expect(report(sixty({ Charmander: 1, 'Max Rod': 1 })).valid).toBe(true);
    const r = report(sixty({ Charmander: 1, 'Max Rod': 1, 'Prime Catcher': 1 }));
    expect(r.ruleIssues).toEqual(['A deck may have only one ACE SPEC card (found 2)']);
    expect(report(sixty({ Charmander: 1, 'Max Rod': 2 })).overLimit).toEqual(['Max Rod']);
  });

  it('allows one Radiant Pokémon in total', () => {
    expect(report(sixty({ 'Radiant Charizard': 1 })).valid).toBe(true);
    const r = report(sixty({ 'Radiant Charizard': 1, 'Radiant Eternatus': 1 }));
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
    main: {
      Charmander: 4,
      'Radiant Charizard': 1,
      "Professor's Research": 4,
      'Basic Fire Energy': 51,
    },
  };

  it('is the default format, without a detect hook', () => {
    expect(ptcglFormat.detect).toBeUndefined();
    expect(pokemon.formats[0]).toBe(ptcglFormat);
  });

  it('imports by set code and number, ignoring headers and totals', () => {
    const r = ptcglFormat.import(live, index);
    expect(r.unknown).toEqual([]);
    expect(r.sections).toEqual(deck);
  });

  it('matches the set and number of an old printing and promo numbering', () => {
    const r = ptcglFormat.import('1 Anything BS 1\n2 Whatever PR-SV 044\n1 Other PR-SV 44', index);
    expect(r.sections.main).toEqual({ Charmander: 1, "Professor's Research": 3 });
  });

  it('falls back to the name when the set is unknown or absent', () => {
    const r = ptcglFormat.import(
      "4 Charmander XXX 99\n3x Professor's Research\n1 Basic {R} Energy SVE 9\n2 Missing Card",
      index,
    );
    expect(r.sections.main).toEqual({
      Charmander: 4,
      "Professor's Research": 3,
      'Basic Fire Energy': 1,
    });
    expect(r.unknown).toEqual(['2 Missing Card']);
  });

  it('exports grouped by category with set codes and Energy symbols', () => {
    expect(ptcglFormat.export(deck, index)).toBe(`Pokémon: 5
4 Charmander SVI 26
1 Radiant Charizard SSH 20

Trainer: 4
4 Professor's Research PR-SV 44

Energy: 51
51 Basic {R} Energy SVE 2

Total Cards: 60
`);
  });

  it('round-trips an export', () => {
    expect(ptcglFormat.import(ptcglFormat.export(deck, index), index)).toEqual({
      sections: deck,
      unknown: [],
    });
  });
});

describe('plain text format', () => {
  it('round-trips and is read by the default importer too', () => {
    const plain = pokemon.formats.find((f) => f.id === 'plain');
    if (!plain) throw new Error('No plain text format');
    const deck: DeckSections = { main: { Charmander: 4, 'Basic Fire Energy': 56 } };
    const text = plain.export(deck, index);
    expect(plain.import(text, index)).toEqual({ sections: deck, unknown: [] });
    expect(parseImport(pokemon, index, text)).toEqual({ sections: deck, unknown: [] });
  });
});

describe('module', () => {
  it('has the expected shape', () => {
    expect(pokemon).toMatchObject({ id: 'pokemon', copyLimit: 4, rarities: [], defaultTarget: '' });
    expect(pokemon.sections).toEqual([{ id: 'main', label: 'Main', min: 60, max: 60 }]);
    const kinds = Object.fromEntries(pokemon.filters.map((f) => [f.key, f.kind]));
    expect(kinds.hp).toBe('text');
  });

  it('filters by attributes', () => {
    const names = cards
      .filter(filterMatcher({ category: 'Pokémon', type: 'Fire' }))
      .map((c) => c.name);
    expect(names).toContain('Charmander');
    expect(names).not.toContain('Max Rod');
  });

  it('has an import example that resolves against real card names', () => {
    const names = new Set(["Professor's Research", 'Charmander', 'Charizard ex', 'Fire Energy']);
    const idx = buildIndex(
      [...names].map((n) => ({ ...byName('Charmander'), id: n, name: n, externalIds: undefined })),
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
      collapseCards([{ set: swshp, card: card('swshp-SWSH230', 'Zacian', 'Pokémon') }]),
    );
    const lookup = (n: string) => idx.byExternalId.get(externalKey(PTCGL_SCHEME, n))?.name;
    expect(lookup('PR-SW SWSH230')).toBe('Zacian');
    expect(lookup('PR-SW 230')).toBe('Zacian');
  });
});

describe('which printing represents a card', () => {
  const sized = { ...recent, printedTotal: 100 };
  const standard = { standard: 'Legal' };
  const nonStandard = { unlimited: 'Legal' };

  it('prefers a regular Standard printing over a newer secret rare or a non-Standard one', () => {
    const [c] = collapseCards([
      { set: old, card: card('b-5', 'A', 'Pokémon', { hp: '10', legalities: nonStandard }) },
      { set: sized, card: card('sv1-5', 'A', 'Pokémon', { hp: '20', legalities: standard }) },
      { set: sized, card: card('sv1-150', 'A', 'Pokémon', { hp: '30', legalities: standard }) },
      { set: promo, card: card('svp-9', 'A', 'Pokémon', { hp: '40', legalities: nonStandard }) },
    ]);
    expect(c.attrs.hp).toBe('20');
    expect(c.imageUrl).toBe('https://img.test/sv1-5.png');
  });
});
