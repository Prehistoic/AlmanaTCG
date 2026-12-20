import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { filterMatcher } from '../search';
import { buildIndex, type CardIndex, type DeckSections, type GameModule } from '../types';
import { marvelchampions } from './index';
import { marvelJsonFormat } from './json';
import { parseCards, parseTraits, plainText, versionFromPacks } from './sync';

/** The deck report the app shows: generic checks, card limits and the game's own rules. */
const validateGameDeck = (deck: DeckSections, game: GameModule, index: CardIndex) =>
  validateDeck(deck, game.sections, game.copyLimit, game.validate?.(deck, index), index);

const raw = (code: string, name: string, type: string, faction: string, extra = {}) => ({
  code,
  name,
  type_code: type,
  faction_code: faction,
  pack_name: 'Core Set',
  deck_limit: 3,
  ...extra,
});

const fixture = [
  raw('01001a', 'Spider-Man', 'hero', 'hero', {
    card_set_code: 'spider_man',
    card_set_type_name_code: 'hero',
    linked_to_code: '01001b',
    deck_limit: 1,
  }),
  raw('01001b', 'Peter Parker', 'alter_ego', 'hero', { card_set_code: 'spider_man' }),
  raw('01003', 'Backflip', 'event', 'hero', {
    card_set_code: 'spider_man',
    card_set_type_name_code: 'hero',
    quantity: 2,
    deck_limit: 2,
    cost: 1,
    traits: 'Defense. Skill.',
    real_text: '<b>Interrupt</b>: Avoid it &amp; draw.',
  }),
  raw('01050', 'Hulk', 'ally', 'aggression', { subname: 'Bruce Banner', deck_limit: 1, cost: 2 }),
  raw('62020', 'Hulk', 'ally', 'basic', { subname: 'Bruce Banner', pack_name: 'Gamma' }),
  raw('10001a', 'Hulk', 'hero', 'hero', { card_set_code: 'hulk', card_set_type_name_code: 'hero' }),
  raw('01052', 'Chase Them Down', 'event', 'aggression', { cost: 1 }),
  raw('16041', 'Chase Them Down', 'event', 'aggression', {
    pack_name: 'Reissue',
    duplicate_of_code: '01052',
  }),
  raw('01060', 'Daredevil', 'ally', 'justice', { cost: 3 }),
  raw('01080', 'Energy Barrier', 'upgrade', 'protection'),
  raw('01090', 'Helicarrier', 'support', 'basic', { deck_limit: 2 }),
  raw('20001', 'Brute Force', 'event', 'campaign', { card_set_type_name_code: 'modular' }),
  raw('30001', 'Rhino', 'minion', 'campaign'),
  { code: 42, name: 'broken' },
  'junk',
];

const cards = parseCards(fixture);
const index = buildIndex(cards);
const byId = (id: string) => index.byId.get(id)!;

describe('parseCards', () => {
  it('keeps deck-building cards only and skips malformed entries', () => {
    expect(cards.map((c) => c.id).sort()).toEqual(
      ['01001a', '01003', '01050', '01052', '01060', '01080', '01090', '10001a', '62020'].sort(),
    );
  });
  it('rejects a payload that is not a list of cards', () => {
    expect(() => parseCards({})).toThrow();
    expect(() => parseCards([1, 'x'])).toThrow();
  });
  it('maps the card fields', () => {
    const c = byId('01003');
    expect(c).toMatchObject({
      category: 'Event',
      section: 'main',
      copyLimit: 2,
      subtypes: ['Defense', 'Skill'],
      text: 'Interrupt: Avoid it & draw.',
      imageUrl: 'https://marvelcdb.com/bundles/cards/01003.png',
    });
    expect(c.attrs).toMatchObject({
      category: 'Event',
      aspect: 'Hero',
      cost: '1',
      pack: 'Core Set',
      signature: '2',
      set: 'spider_man',
    });
    expect(byId('01001a').section).toBe('hero');
  });
  it('collapses reprints into the original and keeps every code resolvable', () => {
    expect(byId('01052').externalIds).toEqual({ marvelcdb: ['01052', '16041'] });
    expect(buildIndex(cards).byExternalId.get('marvelcdb:16041')?.id).toBe('01052');
    expect(index.byExternalId.get('marvelcdb:01001b')?.id).toBe('01001a');
  });
  it('gives cards sharing a name distinct names', () => {
    expect(byId('10001a').name).toBe('Hulk (Hero)');
    expect(byId('01050').name).toBe('Hulk (01050)');
    expect(byId('62020').name).toBe('Hulk (62020)');
    const names = cards.map((c) => c.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
  it('only trusts image paths under the card bundle', () => {
    const [c] = parseCards([
      raw('01050', 'Hulk', 'ally', 'aggression', { imagesrc: '//evil.example/x' }),
    ]);
    expect(c.imageUrl).toBe('https://marvelcdb.com/bundles/cards/01050.png');
    const [d] = parseCards([
      raw('01050', 'Hulk', 'ally', 'aggression', { imagesrc: '/bundles/cards/01050.png' }),
    ]);
    expect(d.imageUrl).toBe('https://marvelcdb.com/bundles/cards/01050.png');
  });
});

describe('helpers', () => {
  it('strips markup and splits traits', () => {
    expect(plainText('<i>a</i> &lt;b&gt;')).toBe('a <b>');
    expect(parseTraits('Avenger. Gamma.')).toEqual(['Avenger', 'Gamma']);
    expect(parseTraits(undefined)).toEqual([]);
  });
  it('derives a version from the packs', () => {
    expect(versionFromPacks([{ known: 10 }, { known: 5 }])).toBe('2.15');
    expect(() => versionFromPacks([])).toThrow();
    expect(() => versionFromPacks(['x'])).toThrow();
  });
});

describe('filters', () => {
  it('matches aspect, cost and subtype', () => {
    const pick = (f: Record<string, string>) => cards.filter(filterMatcher(f)).map((c) => c.id);
    expect(pick({ aspect: 'Justice' })).toEqual(['01060']);
    expect(pick({ category: 'Ally', cost: '2' })).toEqual(['01050']);
    expect(pick({ subtype: 'Skill' })).toEqual(['01003']);
  });
});

describe('text list', () => {
  const fmt = marvelchampions.formats.find((f) => f.id === 'text')!;
  const deck: DeckSections = {
    hero: { '01001a': 1 },
    main: { '01003': 2, '01050': 1, '10001a': 0 },
  };
  it('round-trips, with the hero in its own section', () => {
    const text = fmt.export(deck, index);
    expect(text).toContain('Hero:\n1x Spider-Man');
    expect(fmt.import(text, index).sections).toEqual({
      hero: { '01001a': 1 },
      main: { '01003': 2, '01050': 1 },
    });
  });
  it('reports unknown cards', () => {
    expect(fmt.import('1x Nope', index).unknown).toEqual(['1x Nope']);
  });
});

describe('MarvelCDB text export', () => {
  const fmt = marvelchampions.formats.find((f) => f.id === 'text')!;
  const text = [
    'My deck (red edition)',
    '',
    'Spider-Man',
    'Packs: Core Set',
    '',
    'Events',
    '2x Backflip (Spider-Man)',
    '3x Chase Them Down (Core Set)',
    '',
    'Allies',
    '1x Hulk (Core Set)',
    '1x Daredevil (Core Set)',
    '',
    'Supports',
    '2x Helicarrier (Core Set)',
    '',
  ].join('\n');
  it('reads the hero, the headers and the pack suffixes', () => {
    const r = fmt.import(text, index);
    expect(r.unknown).toEqual([]);
    expect(r.sections).toEqual({
      hero: { '01001a': 1 },
      main: { '01003': 2, '01052': 3, '01050': 1, '01060': 1, '01090': 2 },
    });
  });
  it('uses the header and the pack to tell same-named cards apart', () => {
    const r = fmt.import('Deck\n\nHulk\nPacks: Core Set\n\nAllies\n1x Hulk (Core Set)\n', index);
    expect(r.sections).toEqual({ hero: { '10001a': 1 }, main: { '01050': 1 } });
  });
  it('accepts CRLF line endings and reports what it cannot find', () => {
    const r = fmt.import(text.replace(/\n/g, '\r\n') + '1x Nope (Core Set)\n', index);
    expect(r.sections.hero).toEqual({ '01001a': 1 });
    expect(r.unknown).toEqual(['1x Nope (Core Set)']);
  });
  it('picks the hero of a shared name from the signature cards, and variants in turn', () => {
    const shared = buildIndex(
      parseCards([
        raw('a1', 'Twin', 'hero', 'hero', {
          card_set_code: 'one',
          card_set_type_name_code: 'hero',
        }),
        raw('b1', 'Twin', 'hero', 'hero', {
          card_set_code: 'two',
          card_set_type_name_code: 'hero',
        }),
        ...['a', 'b'].map((v) =>
          raw(`c1${v}`, 'Echo', 'event', 'hero', {
            card_set_code: 'two',
            card_set_type_name_code: 'hero',
          }),
        ),
      ]),
    );
    const r = fmt.import(
      'D\n\nTwin\nPacks: x\n\nEvents\n1x Echo (Core Set)\n1x Echo (Core Set)\n',
      shared,
    );
    expect(r.unknown).toEqual([]);
    expect(r.sections).toEqual({ hero: { b1: 1 }, main: { c1a: 1, c1b: 1 } });
  });
  it('reads names that carry their own quotes and brackets', () => {
    const quoted = buildIndex([
      ...cards,
      ...parseCards([raw('01091', '"Bring It!"', 'event', 'aggression', { pack_name: 'Drax' })]),
    ]);
    const r = fmt.import('D\n\nSpider-Man\nPacks: x\n\nEvents\n3x "Bring It!" (Drax)\n', quoted);
    expect(r.unknown).toEqual([]);
    expect(r.sections.main).toEqual({ '01091': 3 });
  });
  it('reports an unknown hero', () => {
    expect(fmt.import('Deck\n\nNobody\nPacks: x\n', index).unknown).toEqual(['Nobody']);
  });
  it('still reads a plain list', () => {
    expect(fmt.import('Main:\n3x Chase Them Down', index).sections).toEqual({
      main: { '01052': 3 },
    });
  });
});

describe('MarvelCDB JSON', () => {
  const json = JSON.stringify({
    hero_code: '01001a',
    slots: { '01003': 2, '16041': 1, '99999': 1 },
    meta: '{"aspect":"aggression"}',
  });
  it('is picked for JSON text and resolves any printing by code', () => {
    expect(marvelJsonFormat.detect?.(json)).toBe(true);
    expect(marvelJsonFormat.detect?.('1x Hulk')).toBe(false);
    const r = marvelJsonFormat.import(json, index);
    expect(r.sections).toEqual({ hero: { '01001a': 1 }, main: { '01003': 2, '01052': 1 } });
    expect(r.unknown).toEqual(['Unknown card code 99999']);
  });
  it('accepts a list with one deck', () => {
    expect(marvelJsonFormat.import(`[${json}]`, index).sections.hero).toEqual({ '01001a': 1 });
  });
  it('rejects bad input without throwing', () => {
    expect(marvelJsonFormat.import('{oops', index).unknown).toEqual(['Not valid JSON']);
    expect(marvelJsonFormat.import('{"a":1}', index).unknown).toHaveLength(1);
    expect(marvelJsonFormat.import('{"slots":{"01003":-1,"01050":"2"}}', index).sections).toEqual(
      {},
    );
  });
  it('round-trips and records the aspect', () => {
    const deck: DeckSections = { hero: { '01001a': 1 }, main: { '01003': 2, '01052': 1 } };
    const out = marvelJsonFormat.export(deck, index);
    expect(JSON.parse(out)).toMatchObject({
      hero_code: '01001a',
      slots: { '01003': 2, '01052': 1 },
      meta: '{"aspect":"aggression"}',
    });
    expect(marvelJsonFormat.import(out, index).sections).toEqual(deck);
  });
});

describe('deck rules', () => {
  const rules = (deck: DeckSections) => marvelchampions.validate?.(deck, index) ?? [];
  const signature = { '01003': 2 };
  it('accepts the signature cards of the hero plus one aspect and basic cards', () => {
    expect(
      rules({
        hero: { '01001a': 1 },
        main: { ...signature, '01050': 1, '01052': 3, '01090': 2, '62020': 1 },
      }),
    ).toEqual([]);
  });
  it('asks for the missing signature cards', () => {
    expect(rules({ hero: { '01001a': 1 }, main: { '01003': 1 } })[0]).toMatch(/1x Backflip/);
  });
  it('rejects a second aspect', () => {
    const issues = rules({ hero: { '01001a': 1 }, main: { ...signature, '01052': 1, '01060': 1 } });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/1 aspect/);
  });
  it('allows what the hero declares', () => {
    const two = parseCards([
      raw('a1', 'Duo', 'hero', 'hero', {
        card_set_code: 'duo',
        card_set_type_name_code: 'hero',
        deck_requirements: [{ aspects: 2 }],
      }),
      raw('b1', 'One', 'event', 'justice'),
      raw('b2', 'Two', 'event', 'protection'),
    ]);
    const i = buildIndex(two);
    expect(marvelchampions.validate?.({ hero: { a1: 1 }, main: { b1: 1, b2: 1 } }, i)).toEqual([]);
  });
  it('rejects the cards of another hero and a hero in the deck', () => {
    const issues = rules({
      hero: { '01001a': 1 },
      main: { ...signature, '10001a': 1 },
    });
    expect(issues.join('\n')).toMatch(/another hero/);
    expect(issues.join('\n')).toMatch(/Hero section/);
  });
  it('has no rule to check without a hero (the section size reports it)', () => {
    expect(rules({ main: { '01052': 1 } })).toEqual([]);
  });
  it('applies size and per-card copy limits through the generic validation', () => {
    const report = validateGameDeck(
      { hero: { '01001a': 1 }, main: { ...signature, '01050': 2 } },
      marvelchampions,
      index,
    );
    expect(report.overLimit).toEqual(['01050']);
    expect(report.sectionIssues.main).toMatch(/at least 40/);
    expect(report.valid).toBe(false);
  });
  it('accepts a legal deck of 40 cards', () => {
    const main: Record<string, number> = { ...signature, '01052': 3, '01090': 2 };
    const filler = Array.from({ length: 33 }, (_, n) => `f${n}`);
    const extra = parseCards(
      filler.map((id) => raw(id, `Filler ${id}`, 'event', 'basic', { deck_limit: 1 })),
    );
    const all = buildIndex([...cards, ...extra]);
    for (const id of filler) main[id] = 1;
    const report = validateGameDeck({ hero: { '01001a': 1 }, main }, marvelchampions, all);
    expect(report).toMatchObject({ ruleIssues: [], overLimit: [], sectionIssues: {}, valid: true });
  });
});

describe('module', () => {
  it('has no rarities and is registered after Yu-Gi-Oh!', async () => {
    expect(marvelchampions.rarities).toEqual([]);
    expect(marvelchampions.defaultTarget).toBe('');
    const { games } = await import('../registry');
    const ids = games.map((g) => g.id);
    expect(ids.indexOf('marvelchampions')).toBeGreaterThan(ids.indexOf('yugioh'));
    expect(ids.indexOf('yugioh')).toBe(0);
  });
});
