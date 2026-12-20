import { describe, expect, it } from 'vitest';
import { parseImport } from '../import';
import { buildIndex, type Card, type DeckSections } from '../types';
import { digimon } from './index';
import { validateDigimon } from './rules';
import {
  checkDigimonVersionWith,
  copyLimitOf,
  isApiCard,
  sharedNumbersOf,
  syncDigimonWith,
  toCard,
  toCards,
  versionOf,
} from './sync';

const egg = {
  id: 'BT1-001',
  name: 'Yokomon',
  type: 'Digi-Egg',
  level: 2,
  play_cost: null,
  color: 'Red',
  color2: null,
  digi_type: 'Bulb',
  form: 'In-Training',
  main_effect: 'Inherited Effect [Your Turn] Gain 1 memory.',
  source_effect: '',
  date_added: '2025-01-01 00:00:00',
};
const agumon = {
  id: 'BT1-010',
  name: 'Agumon',
  type: 'Digimon',
  level: 3,
  play_cost: 3,
  color: 'Red',
  color2: null,
  digi_type: 'Reptile',
  digi_type2: 'NO DATA',
  form: 'Rookie',
  attribute: 'Vaccine',
  dp: 2000,
  main_effect: '[When Digivolving] Draw 1.\r\n',
  source_effect: 'Gets +1000 DP. ',
  date_added: '2025-01-02 00:00:00',
};
const agumon2 = { ...agumon, id: 'ST1-03', date_added: '2025-01-03 00:00:00' };
const dual = {
  ...agumon,
  id: 'BT27-103',
  name: 'Alphamon: Ouryuken',
  type: 'Dual',
  color: 'Black',
  color2: 'Yellow',
};
const eosmon = {
  ...agumon,
  id: 'BT6-085',
  name: 'Eosmon',
  main_effect:
    "(Rule) You can include up to 50 copies of cards with this card's card number in your deck.",
};
const rb = {
  ...agumon,
  id: 'RB1-004',
  name: 'Agumon',
  main_effect:
    '(Rule) Card Number: Also treated as [P-009]. A deck may not have more than 4 total copies of this and [P-009].',
};
const p9 = { ...agumon, id: 'P-009', name: 'Agumon' };
const bd = { ...agumon, id: 'BD02-05', name: 'Andromon' };
const all = [egg, agumon, agumon2, dual, eosmon, rb, p9, bd];

describe('API validation', () => {
  it('accepts cards and rejects malformed ones', () => {
    expect(all.every(isApiCard)).toBe(true);
    expect(isApiCard({ ...agumon, level: '3' })).toBe(false);
    expect(isApiCard({ ...agumon, name: '' })).toBe(false);
    expect(isApiCard({ ...agumon, main_effect: 5 })).toBe(false);
    expect(isApiCard(null)).toBe(false);
  });
});

describe('toCard', () => {
  it('maps a Digimon with the card number as its identity', () => {
    expect(toCard(agumon)).toEqual({
      id: 'BT1-010',
      name: 'Agumon',
      category: 'Digimon',
      typeLine: 'BT1-010 · Digimon · Lv.3 · Rookie · Vaccine · 2000 DP · Reptile',
      text: '[When Digivolving] Draw 1.\n\n[Digivolution Source] Gets +1000 DP.',
      imageUrl: 'https://world.digimoncard.com/images/cardlist/card/BT1-010.png',
      imageFallbacks: [],
      attrs: {
        category: 'Digimon',
        baseName: 'Agumon',
        color: 'Red',
        level: '3',
        cost: '3',
      },
      subtypes: ['Reptile'],
      section: 'main',
    });
  });

  it('puts Digi-Eggs in their own section, without a play cost', () => {
    const card = toCard(egg);
    expect(card.section).toBe('egg');
    expect(card.attrs.cost).toBeUndefined();
  });

  it('joins both colors of a dual card', () => {
    expect(toCard(dual).attrs.color).toBe('Black / Yellow');
  });

  it('reads the 50 copy rule and the shared limit', () => {
    expect(toCard(eosmon).copyLimit).toBe(50);
    expect(toCard(agumon).copyLimit).toBeUndefined();
    expect(toCard(rb).attrs.shares).toBe('P-009');
    expect(copyLimitOf('You can include up to 4 copies of')).toBe(4);
    expect(
      sharedNumbersOf(
        'A deck may not have more than 4 total copies of this and [P-009] and [P-010].',
      ),
    ).toEqual(['P-009', 'P-010']);
    expect(sharedNumbersOf('Draw 1.')).toEqual([]);
  });

  it('leaves cards the official list has no picture for without one', () => {
    expect(toCard(bd).imageUrl).toBe('');
  });
});

describe('toCards', () => {
  const cards = toCards([agumon2, agumon, egg, agumon]);

  it('collapses repeated numbers and orders oldest first', () => {
    expect(cards.map((c) => c.id)).toEqual(['BT1-001', 'BT1-010', 'ST1-03']);
  });

  it('makes names shared by several numbers unique', () => {
    expect(cards.map((c) => c.name)).toEqual(['Yokomon', 'Agumon (BT1-010)', 'Agumon (ST1-03)']);
    expect(cards[1].attrs.baseName).toBe('Agumon');
  });
});

describe('version and sync', () => {
  const respond =
    (body: unknown, status = 200) =>
    async () =>
      new Response(JSON.stringify(body), { status });

  it('changes with the card numbers, not their order', () => {
    expect(versionOf(['A-1', 'B-2'])).toBe(versionOf(['B-2', 'A-1']));
    expect(versionOf(['A-1', 'B-2'])).not.toBe(versionOf(['A-1', 'B-3']));
    expect(versionOf(['A-1'])).toMatch(/^r2:1:/);
  });

  it('syncs cards and reports the same version as the cheap check', async () => {
    const synced = await syncDigimonWith(respond([egg, agumon]));
    expect(synced.cards).toHaveLength(2);
    const cheap = await checkDigimonVersionWith(
      respond([
        { name: 'Yokomon', cardnumber: 'BT1-001' },
        { name: 'Agumon', cardnumber: 'BT1-010' },
      ]),
    );
    expect(cheap).toBe(synced.version);
  });

  it('fails on unexpected or empty responses and on rate limiting', async () => {
    await expect(syncDigimonWith(respond({ error: 'x' }))).rejects.toThrow('Unexpected');
    await expect(syncDigimonWith(respond([{ id: 1 }]))).rejects.toThrow('Unexpected');
    await expect(syncDigimonWith(respond([]))).rejects.toThrow('no cards');
    await expect(syncDigimonWith(respond([], 429))).rejects.toThrow('rate limit');
    await expect(syncDigimonWith(respond([], 500))).rejects.toThrow('500');
    await expect(checkDigimonVersionWith(respond([{ name: 'x' }]))).rejects.toThrow('Unexpected');
  });
});

describe('deck rules', () => {
  const cards = toCards(all.filter((c) => c.id !== 'ST1-03'));
  const index = buildIndex(cards);
  const count = (deck: DeckSections, id: string) => deck.main?.[id] ?? 0;

  it('has a 50-card main deck, a 0-5 Digi-Egg deck and a 4-copy limit', () => {
    expect(digimon.sections.map((s) => [s.id, s.min, s.max])).toEqual([
      ['egg', 0, 5],
      ['main', 50, 50],
    ]);
    expect(digimon.copyLimit).toBe(4);
    expect(index.byId.get('BT6-085')?.copyLimit).toBe(50);
    expect(count({ main: { 'BT6-085': 50 } }, 'BT6-085')).toBe(50);
  });

  it('accepts eggs in the egg deck and other cards in the main deck', () => {
    expect(validateDigimon({ egg: { 'BT1-001': 4 }, main: { 'BT1-010': 4 } }, index)).toEqual([]);
  });

  it('rejects misplaced cards', () => {
    const issues = validateDigimon({ egg: { 'BT1-010': 1 }, main: { 'BT1-001': 1 } }, index);
    expect(issues).toHaveLength(2);
    expect(issues).toEqual([
      'Only Digi-Egg cards belong in the Digi-Egg deck',
      'Digi-Egg cards belong in the Digi-Egg deck',
    ]);
  });

  it('counts cards that share a limit together, reporting the pair once', () => {
    const over = validateDigimon({ main: { 'RB1-004': 3, 'P-009': 2 } }, index);
    expect(over).toEqual(['P-009 and RB1-004 share a limit of 4 copies (found 5)']);
    expect(validateDigimon({ main: { 'RB1-004': 2, 'P-009': 2 } }, index)).toEqual([]);
  });
});

describe('text list', () => {
  const index = buildIndex(toCards([egg, agumon, agumon2, dual]));
  const names = Object.fromEntries([...index.byId].map(([id, c]) => [id, c.name]));

  it('imports by card number, by name and by displayed name', () => {
    const text = [
      'Exported from https://example.com',
      '// Digi-Egg Deck',
      '4 Yokomon BT1-001',
      '// Main Deck',
      '3x Agumon ST1-03',
      '2 Agumon',
      `1 ${names['BT1-010']}`,
      '1 Alphamon: Ouryuken [BT27-103]',
      '2 Nonexistent ZZ9-999',
    ].join('\n');
    const r = digimon.formats[0].import(text, index);
    expect(r.sections).toEqual({
      egg: { 'BT1-001': 4 },
      main: { 'ST1-03': 3, 'BT1-010': 3, 'BT27-103': 1 },
    });
    expect(r.unknown).toEqual(['2 Nonexistent ZZ9-999']);
  });

  it('sends cards to their default section without headers', () => {
    const r = digimon.formats[0].import('4 Yokomon\n4 Agumon BT1-010', index);
    expect(r.sections).toEqual({ egg: { 'BT1-001': 4 }, main: { 'BT1-010': 4 } });
  });

  it('round trips through export', () => {
    const deck: DeckSections = { egg: { 'BT1-001': 4 }, main: { 'BT1-010': 4, 'ST1-03': 2 } };
    const out = digimon.formats[0].export(deck, index);
    expect(out).toBe(
      '// Digi-Egg Deck\n4 Yokomon BT1-001\n\n// Main Deck\n4 Agumon BT1-010\n2 Agumon ST1-03\n',
    );
    expect(digimon.formats[0].import(out, index).sections).toEqual(deck);
  });

  it('resolves the import example', () => {
    const lines = (digimon.importExample ?? '').split('\n');
    const card = (id: string, name: string): Card => ({ ...toCard({ ...agumon, id, name }) });
    const idx = buildIndex([
      card('BT1-001', 'Yokomon'),
      card('BT1-010', 'Agumon'),
      card('BT1-015', 'Greymon'),
    ]);
    const r = parseImport(digimon, idx, lines.join('\n'));
    expect(r.unknown).toEqual([]);
    expect(Object.keys(r.sections.main ?? {}).sort()).toEqual(['BT1-001', 'BT1-010', 'BT1-015']);
  });
});

describe('digimon filters', () => {
  it('files DNA Digimon under Digimon, so there are four types', () => {
    expect(toCard(dual as never).category).toBe('Digimon');
    const type = digimon.filters.find((filter) => filter.key === 'category');
    expect(type?.options).toEqual(['Digi-Egg', 'Digimon', 'Option', 'Tamer']);
    expect(digimon.subcategories).toBe('none');
  });
  it('picks up to two colours with buttons', () => {
    const color = digimon.filters.find((filter) => filter.key === 'color');
    expect(color).toMatchObject({ kind: 'colors', max: 2 });
  });
});
