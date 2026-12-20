import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { parseImport } from '../import';
import { filterMatcher } from '../search';
import { buildIndex, type DeckSections } from '../types';
import { fab } from './index';
import { fabraryFormat } from './fabrary';
import { parseCards, versionFromCommits } from './sync';

const printing = (id: string, foiling = 'S', image: string | null = null) => ({
  id,
  foiling,
  image_url: image ?? `https://img.example.com/cards/large/${id}.webp`,
});

const raw = (name: string, types: string[], extra: Record<string, unknown> = {}) => ({
  name,
  pitch: '',
  cost: '',
  power: '',
  defense: '',
  types,
  card_keywords: [],
  functional_text_plain: '',
  cc_legal: true,
  cc_banned: false,
  cc_suspended: false,
  cc_living_legend: false,
  printings: [printing(name.replace(/\W/g, ''))],
  ...extra,
});

const fixture = [
  raw('Dorinthea Ironsong', ['Warrior', 'Hero']),
  raw('Kano, Dracai of Aether', ['Draconic', 'Wizard', 'Hero']),
  raw('Young Hero', ['Warrior', 'Hero', 'Young'], { cc_legal: false }),
  raw('Dawnblade', ['Warrior', 'Weapon', 'Sword', '2H'], { card_keywords: ['Legendary'] }),
  raw('Helm of Isen', ['Generic', 'Equipment', 'Head']),
  raw('Wounded Bull', ['Warrior', 'Action', 'Attack'], {
    pitch: '1',
    cost: '3',
    power: '6',
    defense: '3',
    functional_text_plain: 'Gets +1{p} if you have defended with {d}.',
    printings: [
      printing('WB-RF', 'R'),
      printing('WB', 'S'),
      { id: 'x', foiling: 'S', image_url: null },
    ],
  }),
  raw('Wounded Bull', ['Warrior', 'Action', 'Attack'], { pitch: '3', cost: '3' }),
  raw('Sink Below', ['Generic', 'Defense Reaction'], { pitch: '2' }),
  raw('Blazing Aether', ['Draconic', 'Wizard', 'Instant']),
  raw('Ignite', ['Wizard', 'Action'], { cc_banned: true }),
  raw('Rhinar Special', ['Brute', 'Action'], { card_keywords: ['Rhinar Specialization'] }),
  raw('Fire Token', ['Draconic', 'Token', 'Aura']),
  { name: '', types: ['Action'], cc_legal: true },
  'junk',
];

const cards = parseCards(fixture);
const index = buildIndex(cards);
const byName = (n: string) => cards.find((c) => c.name === n);
const report = (deck: DeckSections) =>
  validateDeck(deck, fab.sections, fab.copyLimit, fab.validate?.(deck, index), index);

describe('parseCards', () => {
  it('keeps Classic Constructed deck material and skips tokens, young heroes and junk', () => {
    expect(cards.map((c) => c.name)).toEqual([
      'Dorinthea Ironsong',
      'Kano, Dracai of Aether',
      'Dawnblade',
      'Helm of Isen',
      'Wounded Bull (red)',
      'Wounded Bull (blue)',
      'Sink Below (yellow)',
      'Blazing Aether',
      'Ignite',
      'Rhinar Special',
    ]);
  });

  it('gives each pitch variant its own id, and maps the card fields', () => {
    const c = byName('Wounded Bull (red)')!;
    expect(c).toMatchObject({
      id: 'Wounded Bull (red)',
      category: 'Attack Action',
      section: 'main',
      text: 'Gets +1power if you have defended with defense.',
      attrs: { class: 'Warrior', pitch: 'red', cost: '3', power: '6', defense: '3' },
    });
    expect(byName('Wounded Bull (blue)')?.id).not.toBe(c.id);
  });

  it('prefers the standard printing picture and keeps others as fallbacks', () => {
    const c = byName('Wounded Bull (red)')!;
    expect(c.imageUrl).toBe('https://img.example.com/cards/large/WB.webp');
    expect(c.imageFallbacks).toEqual(['https://img.example.com/cards/large/WB-RF.webp']);
  });

  it('routes cards to sections and gives Legendary cards one copy', () => {
    expect(byName('Dorinthea Ironsong')?.section).toBe('hero');
    expect(byName('Dawnblade')).toMatchObject({
      section: 'arena',
      category: 'Weapon',
      copyLimit: 1,
    });
    expect(byName('Helm of Isen')).toMatchObject({ section: 'arena', category: 'Equipment' });
    expect(byName('Sink Below (yellow)')?.attrs.class).toBe('Generic');
  });

  it('records legality, talents and specialisation', () => {
    expect(byName('Ignite')?.attrs.legality).toBe('Banned');
    expect(byName('Blazing Aether')?.attrs).toMatchObject({
      talent: 'Draconic',
      lineage: 'Wizard,Draconic',
    });
    expect(byName('Rhinar Special')?.attrs.specialization).toBe('Rhinar');
  });

  it('rejects data that is not a card list', () => {
    expect(() => parseCards({})).toThrow();
    expect(() => parseCards([])).toThrow();
  });

  it('supports the pitch and cost filters', () => {
    const match = filterMatcher({ pitch: 'red', class: 'Warrior' });
    expect(cards.filter(match).map((c) => c.name)).toEqual(['Wounded Bull (red)']);
  });
});

describe('versionFromCommits', () => {
  const sha = 'a'.repeat(40);
  it('reads the latest commit SHA', () => expect(versionFromCommits([{ sha }])).toBe(sha));
  it('rejects anything else', () => {
    expect(() => versionFromCommits([])).toThrow();
    expect(() => versionFromCommits([{ sha: 'x' }])).toThrow();
  });
});

describe('deck rules', () => {
  const legal = (): DeckSections => ({
    hero: { 'Dorinthea Ironsong': 1 },
    main: { 'Wounded Bull (red)': 3, 'Wounded Bull (blue)': 3, 'Sink Below (yellow)': 3 },
    arena: { Dawnblade: 1, 'Helm of Isen': 1 },
  });

  it('accepts a matching hero, class, generic and arena cards', () => {
    expect(fab.validate?.(legal(), index)).toEqual([]);
  });

  it('counts 3 copies per pitch variant, not per name', () => {
    expect(report({ ...legal(), main: { 'Wounded Bull (red)': 4 } }).overLimit.join()).toMatch(
      /Wounded Bull \(red\)/,
    );
    expect(
      fab.validate?.(
        { ...legal(), main: { 'Wounded Bull (red)': 3, 'Wounded Bull (blue)': 3 } },
        index,
      ),
    ).toEqual([]);
  });

  it('flags cards of another class or talent', () => {
    const deck = { ...legal(), main: { 'Blazing Aether': 1 } };
    expect(fab.validate?.(deck, index)?.join()).toMatch(
      /Dorinthea Ironsong cannot use: Blazing Aether/,
    );
    const kano = { ...deck, hero: { 'Kano, Dracai of Aether': 1 }, arena: {} };
    expect(fab.validate?.(kano, index)).toEqual([]);
  });

  it('flags specialization cards for another hero, banned cards and a misplaced hero', () => {
    expect(fab.validate?.({ ...legal(), main: { 'Rhinar Special': 1 } }, index)?.join()).toMatch(
      /Rhinar Special/,
    );
    expect(fab.validate?.({ ...legal(), main: { Ignite: 1 } }, index)?.join()).toMatch(
      /Ignite \(Banned\)/,
    );
    expect(
      fab.validate?.({ ...legal(), main: { 'Dorinthea Ironsong': 1 } }, index)?.join(),
    ).toMatch(/Hero section/);
  });

  it('limits deck and arena cards together to 80, and requires 60 deck cards', () => {
    const big = { ...legal(), main: { 'Wounded Bull (red)': 3 } };
    expect(report(big).sectionIssues).toHaveProperty('main');
    const pool = { ...legal(), main: { a: 70 }, arena: { b: 11 } };
    expect(fab.validate?.(pool, index)?.join()).toMatch(/total 81/);
  });
});

describe('formats', () => {
  it('round-trips a deck through the FaBrary text list', () => {
    const deck: DeckSections = {
      hero: { 'Dorinthea Ironsong': 1 },
      main: { 'Wounded Bull (red)': 3, 'Sink Below (yellow)': 2 },
      arena: { Dawnblade: 1 },
    };
    const text = fabraryFormat.export(deck, index);
    expect(text).toContain('Hero: Dorinthea Ironsong');
    expect(text).toContain('3x Wounded Bull (red)');
    const back = parseImport(fab, index, text);
    expect(back.unknown).toEqual([]);
    expect(back.sections).toEqual(deck);
  });

  it('imports pitch notations, "Weapons:" lines and reports unknown cards', () => {
    const text =
      'Name: Test\nFormat: Classic Constructed\nHero: Dorinthea Ironsong\nWeapons: Dawnblade\nDeck cards\n2 Wounded Bull (1)\n1x Wounded Bull (Blue)\n1x Nope (red)';
    const r = parseImport(fab, index, text);
    expect(r.sections).toEqual({
      hero: { 'Dorinthea Ironsong': 1 },
      arena: { Dawnblade: 1 },
      main: { 'Wounded Bull (red)': 2, 'Wounded Bull (blue)': 1 },
    });
    expect(r.unknown).toEqual(['1x Nope (red)']);
  });

  it('imports a plain text list', () => {
    const r = parseImport(fab, index, '3x Wounded Bull (red)\n1x Helm of Isen');
    expect(r.sections).toEqual({ main: { 'Wounded Bull (red)': 3 }, arena: { 'Helm of Isen': 1 } });
  });
});

describe('importExample', () => {
  it('resolves with the cards it names', () => {
    const names = ['Dorinthea Ironsong'].concat(
      (fab.importExample ?? '')
        .split('\n')
        .flatMap((l) => (/^\d+x?\s+/.test(l) ? [l.replace(/^\d+x?\s+/, '')] : [])),
    );
    const idx = buildIndex(names.map((n) => ({ ...cards[0], id: n, name: n, section: 'main' })));
    const r = parseImport(fab, idx, fab.importExample ?? '');
    expect(r.unknown).toEqual([]);
    expect(Object.values(r.sections).flatMap((s) => Object.keys(s))).toContain(
      'Wounded Bull (red)',
    );
  });
});
