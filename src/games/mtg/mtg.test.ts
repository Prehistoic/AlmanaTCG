import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../core/deck';
import { parseImport } from '../import';
import { buildIndex, type Card, type DeckSections } from '../types';
import { mtg } from '.';
import {
  canBeCommander,
  categoryOf,
  colorLabel,
  copyLimitOf,
  subtypesOf,
  UNLIMITED,
  validateCommander,
} from './rules';
import { checkMtgVersion, isApiCard, syncMtgWith, toCard, versionOf } from './sync';

const img = (kind: string) => ({
  small: `https://cards.scryfall.io/small/${kind}.jpg?1`,
  normal: `https://cards.scryfall.io/normal/${kind}.jpg?1`,
});
const bolt = {
  name: 'Lightning Bolt',
  layout: 'normal',
  type_line: 'Instant',
  cmc: 1,
  oracle_text: 'Lightning Bolt deals 3 damage to any target.',
  colors: ['R'],
  image_uris: img('bolt'),
};
const delver = {
  name: 'Delver of Secrets // Insectile Aberration',
  layout: 'transform',
  type_line: 'Creature — Human Wizard // Creature — Human Insect',
  cmc: 1,
  card_faces: [
    { oracle_text: 'Transform at upkeep.', colors: ['U'], image_uris: img('delver-front') },
    { oracle_text: 'Flying', colors: ['U'], image_uris: img('delver-back') },
  ],
};
const fireIce = {
  name: 'Fire // Ice',
  layout: 'split',
  type_line: 'Instant // Instant',
  cmc: 4,
  colors: ['R', 'U'],
  card_faces: [{ oracle_text: 'Fire.' }, { oracle_text: 'Ice.' }],
  image_uris: img('fire-ice'),
};
const mountain = {
  name: 'Mountain',
  layout: 'normal',
  type_line: 'Basic Land — Mountain',
  cmc: 0,
  oracle_text: '({T}: Add {R}.)',
  colors: [],
  image_uris: img('mountain'),
};
const rats = {
  name: 'Relentless Rats',
  layout: 'normal',
  type_line: 'Creature — Rat',
  cmc: 2,
  oracle_text: 'A deck can have any number of cards named Relentless Rats.',
  colors: ['B'],
  image_uris: img('rats'),
};
const token = { ...bolt, name: 'Goblin', layout: 'token', type_line: 'Token Creature — Goblin' };

describe('rules', () => {
  it('files a card under its strongest type', () => {
    expect(categoryOf('Artifact Creature — Golem')).toBe('Creature');
    expect(categoryOf('Legendary Planeswalker — Jace')).toBe('Planeswalker');
    expect(categoryOf('Kindred Instant — Elf')).toBe('Instant');
    expect(categoryOf('Basic Snow Land — Island')).toBe('Land');
    expect(categoryOf('Sorcery // Land')).toBe('Sorcery');
    expect(categoryOf('Conspiracy')).toBe('Conspiracy');
    expect(categoryOf('Artifact Land')).toBe('Land');
    expect(categoryOf('instant')).toBe('Instant');
  });
  it('lists the subtypes of every face once', () => {
    expect(subtypesOf('Creature — Human Wizard // Creature — Human Insect')).toEqual([
      'Human',
      'Wizard',
      'Insect',
    ]);
    expect(subtypesOf('Instant')).toEqual([]);
  });
  it('labels colours', () => {
    expect(colorLabel([])).toBe('Colorless');
    expect(colorLabel(['U', 'R'])).toBe('Blue / Red');
  });
  it('reads copy limits from type and rules text', () => {
    expect(copyLimitOf('Basic Land — Forest', '')).toBe(UNLIMITED);
    expect(copyLimitOf('Basic Snow Land — Forest', '')).toBe(UNLIMITED);
    expect(copyLimitOf('Creature', 'A deck can have any number of cards named X.')).toBe(UNLIMITED);
    expect(copyLimitOf('Creature', 'A deck can have up to nine cards named Nazgûl.')).toBe(9);
    expect(copyLimitOf('Creature', 'Search for up to three cards named X.')).toBeUndefined();
    expect(copyLimitOf('Land', '{T}: Add {C}.')).toBeUndefined();
  });
});

describe('toCard', () => {
  it('maps a single-faced card', () => {
    expect(toCard(bolt)).toEqual({
      id: 'Lightning Bolt',
      name: 'Lightning Bolt',
      category: 'Instant',
      typeLine: 'Instant',
      text: 'Lightning Bolt deals 3 damage to any target.',
      imageUrl: 'https://cards.scryfall.io/normal/bolt.jpg?1',
      imageFallbacks: ['https://cards.scryfall.io/small/bolt.jpg?1'],
      attrs: { category: 'Instant', color: 'Red', cost: '1' },
      subtypes: [],
      section: 'main',
    });
  });
  it('uses the front face for pictures and colour, and keeps the front name as external id', () => {
    const c = toCard(delver);
    expect(c).toMatchObject({
      id: 'Delver of Secrets // Insectile Aberration',
      category: 'Creature',
      text: 'Transform at upkeep.\n//\nFlying',
      imageUrl: 'https://cards.scryfall.io/normal/delver-front.jpg?1',
      attrs: { color: 'Blue', cost: '1' },
      externalIds: { face: ['delver of secrets'] },
    });
  });
  it('gives a split card both colours and no face id for its own halves', () => {
    const c = toCard(fireIce);
    expect(c?.attrs.color).toBe('Red / Blue');
    expect(c?.externalIds).toEqual({ face: ['fire'] });
  });
  it('lets basic lands and "any number" cards exceed four copies', () => {
    expect(toCard(mountain)).toMatchObject({ copyLimit: UNLIMITED, attrs: { color: 'Colorless' } });
    expect(toCard(rats)?.copyLimit).toBe(UNLIMITED);
    expect(toCard(bolt)?.copyLimit).toBeUndefined();
  });
  it('skips tokens and non-cards', () => {
    expect(toCard(token)).toBeNull();
    expect(toCard({ ...bolt, layout: 'normal', type_line: 'Card' })).toBeNull();
  });
  it('has no picture list when there is only one picture', () => {
    const c = toCard({ ...bolt, image_uris: { normal: 'https://x/n.jpg' } });
    expect(c?.imageUrl).toBe('https://x/n.jpg');
    expect(c?.imageFallbacks).toBeUndefined();
    expect(toCard({ ...bolt, image_uris: undefined })?.imageUrl).toBe('');
  });
});

describe('payload validation', () => {
  it('accepts valid cards and rejects malformed ones', () => {
    expect(isApiCard(bolt)).toBe(true);
    expect(isApiCard(delver)).toBe(true);
    expect(isApiCard({ ...bolt, name: '' })).toBe(false);
    expect(isApiCard({ ...bolt, cmc: '1' })).toBe(false);
    expect(isApiCard({ ...bolt, colors: 'R' })).toBe(false);
    expect(isApiCard({ ...bolt, card_faces: [1] })).toBe(false);
    expect(isApiCard(null)).toBe(false);
  });
});

describe('syncMtgWith', () => {
  const bulk = {
    data: [
      { type: 'default_cards', updated_at: '2026-01-02T00:00:00.000+00:00' },
      {
        type: 'oracle_cards',
        updated_at: '2026-01-01T10:00:00.000+00:00',
        jsonl_download_uri: 'https://data.scryfall.io/oracle.jsonl.gz',
      },
    ],
  };
  const lines = [bolt, delver, token, mountain, { ...bolt, text: 'duplicate' }]
    .map((c) => JSON.stringify(c))
    .join('\n');
  const json = (body: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(body), { status }));

  it('streams the gzipped oracle file into cards and a version', async () => {
    const urls: string[] = [];
    const result = await syncMtgWith((url) => {
      urls.push(url);
      if (url.endsWith('/bulk-data')) return json(bulk);
      return Promise.resolve(new Response(gzipSync(`${lines}\n`)));
    }, 0);
    expect(urls).toEqual([
      'https://api.scryfall.com/bulk-data',
      'https://data.scryfall.io/oracle.jsonl.gz',
    ]);
    expect(result.cards.map((c) => c.id)).toEqual([
      'Lightning Bolt',
      'Delver of Secrets // Insectile Aberration',
      'Mountain',
    ]);
    expect(result.version).toBe('r2:2026-01-01T10:00:00.000+00:00');
  });
  it('fails on unexpected payloads and HTTP errors', async () => {
    await expect(syncMtgWith(() => json({ nope: 1 }), 0)).rejects.toThrow(/bulk-data response/);
    await expect(syncMtgWith(() => json({ data: [] }), 0)).rejects.toThrow(/oracle_cards/);
    await expect(syncMtgWith(() => json({}, 503), 0)).rejects.toThrow(/503/);
    const bad = (body: string) => (url: string) =>
      url.endsWith('/bulk-data') ? json(bulk) : Promise.resolve(new Response(gzipSync(body)));
    await expect(syncMtgWith(bad('{"name":1}\n'), 0)).rejects.toThrow(/Unexpected Scryfall card/);
    await expect(syncMtgWith(bad('not json\n'), 0)).rejects.toThrow(/Unreadable line/);
    await expect(syncMtgWith(bad(`${JSON.stringify(token)}\n`), 0)).rejects.toThrow(/no cards/);
  });
  it('builds the version from the oracle file only', () => {
    expect(versionOf({ type: 'oracle_cards', updated_at: 'T' })).toBe('r2:T');
  });
  it('checks the version with the cheap bulk-data call', async () => {
    const real = globalThis.fetch;
    globalThis.fetch = () => json(bulk);
    try {
      await expect(checkMtgVersion()).resolves.toBe('r2:2026-01-01T10:00:00.000+00:00');
    } finally {
      globalThis.fetch = real;
    }
  });
});

describe('syncMtgWith without a decompressor', () => {
  it('pages through the search API', async () => {
    const real = globalThis.DecompressionStream;
    // @ts-expect-error simulating a webview that lacks DecompressionStream
    delete globalThis.DecompressionStream;
    const urls: string[] = [];
    try {
      const result = await syncMtgWith((url) => {
        urls.push(url);
        const body = url.endsWith('/bulk-data')
          ? { data: [{ type: 'oracle_cards', updated_at: 'T', jsonl_download_uri: 'x' }] }
          : url.includes('page=2')
            ? { has_more: false, data: [mountain] }
            : {
                has_more: true,
                next_page: 'https://api.scryfall.com/cards/search?page=2',
                data: [bolt],
              };
        return Promise.resolve(new Response(JSON.stringify(body)));
      }, 0);
      expect(result.cards.map((c) => c.id)).toEqual(['Lightning Bolt', 'Mountain']);
      expect(urls).toHaveLength(3);
      expect(urls[1]).toContain('/cards/search?q=');
    } finally {
      globalThis.DecompressionStream = real;
    }
  });
});

const cards = [bolt, delver, fireIce, mountain, rats].flatMap((c) => toCard(c) ?? []);
const index = buildIndex(cards);
const format = mtg.formats[0];
const FIRE = 'Fire // Ice';
const DELVER = 'Delver of Secrets // Insectile Aberration';

describe('module', () => {
  it('has no rarities, a 60-card main deck and a 15-card sideboard', () => {
    expect(mtg.rarities).toEqual([]);
    expect(mtg.defaultTarget).toBe('');
    expect(mtg.filters.filter((f) => f.primary)).toHaveLength(1);
    expect(mtg.sections.map((s) => [s.id, s.min, s.max])).toEqual([
      ['main', 60, 999],
      ['sideboard', 0, 15],
    ]);
    expect(mtg.sideSection).toBe('sideboard');
  });
  it('applies the four-copy limit across main deck and sideboard, except basics', () => {
    const deck: DeckSections = {
      main: { 'Lightning Bolt': 3, Mountain: 45, 'Relentless Rats': 12 },
      sideboard: { 'Lightning Bolt': 2 },
    };
    const r = validateDeck(deck, mtg.sections, mtg.copyLimit, [], index);
    expect(r.overLimit).toEqual(['Lightning Bolt']);
    expect(r.sectionIssues).toEqual({});
  });
  it('rejects a sideboard of 16 cards and a main deck of 59', () => {
    const r = validateDeck(
      { main: { Mountain: 59 }, sideboard: { Mountain: 16 } },
      mtg.sections,
      mtg.copyLimit,
      [],
      index,
    );
    expect(r.sectionIssues.main).toMatch(/at least 60/);
    expect(r.sectionIssues.sideboard).toMatch(/at most 15/);
  });
});

describe('Arena / MTGO text format', () => {
  const imp = (text: string) => parseImport(mtg, index, text);

  it('reads Arena lists with set suffixes and a Sideboard header', () => {
    const r = imp(
      'Deck\n4 Lightning Bolt (M10) 146\n20 Mountain (SLD) 1234\n\nSideboard\n2 Fire // Ice (DGM) 125',
    );
    expect(r.unknown).toEqual([]);
    expect(r.sections).toEqual({
      main: { 'Lightning Bolt': 4, Mountain: 20 },
      sideboard: { [FIRE]: 2 },
    });
  });
  it('matches a double-faced card by its front name, and ignores case and curly quotes', () => {
    expect(imp('3 delver of secrets').sections.main).toEqual({ [DELVER]: 3 });
    expect(imp('1x LIGHTNING BOLT').sections.main).toEqual({ 'Lightning Bolt': 1 });
  });
  it('reads SB: lines, a card count of 1 without a number and reports unknown cards', () => {
    const r = imp('SB: 2 Mountain\nLightning Bolt\n3 Black Lotus');
    expect(r.sections).toEqual({ sideboard: { Mountain: 2 }, main: { 'Lightning Bolt': 1 } });
    expect(r.unknown).toEqual(['3 Black Lotus']);
  });
  it('puts the cards after a blank line in the sideboard when the main deck has 60', () => {
    const r = imp('60 Mountain\n\n15 Lightning Bolt');
    expect(r.sections).toEqual({ main: { Mountain: 60 }, sideboard: { 'Lightning Bolt': 15 } });
    expect(imp('4 Lightning Bolt\n\n20 Mountain').sections).toEqual({
      main: { 'Lightning Bolt': 4, Mountain: 20 },
    });
  });
  it('round-trips through export', () => {
    const deck: DeckSections = {
      main: { 'Lightning Bolt': 4, [DELVER]: 2, Mountain: 54 },
      sideboard: { [FIRE]: 3 },
    };
    const text = format.export(deck, index);
    expect(text).toBe(`Deck\n4 Lightning Bolt\n2 ${DELVER}\n54 Mountain\n\nSideboard\n3 ${FIRE}\n`);
    expect(format.import(text, index)).toEqual({ sections: deck, unknown: [] });
  });
  it('resolves its own import example', () => {
    const lines = (mtg.importExample ?? '').split('\n').filter((l) => /^\d+\s/.test(l));
    const names = lines.map((l) => l.replace(/^\d+\s+/, ''));
    const known = buildIndex(
      names.map((name): Card => ({
        id: name,
        name,
        category: 'x',
        typeLine: '',
        text: '',
        imageUrl: '',
        attrs: {},
        subtypes: [],
        section: 'main',
      })),
    );
    const r = parseImport(mtg, known, mtg.importExample ?? '');
    expect(r.unknown).toEqual([]);
    expect(r.sections.sideboard).toEqual({ 'Smash to Smithereens': 2 });
    expect(r.sections.main?.Mountain).toBe(20);
  });
});

describe('rulesets', () => {
  const legend: Card = {
    id: 'Atraxa',
    name: 'Atraxa',
    category: 'Creature',
    typeLine: 'Legendary Creature — Phyrexian Angel',
    text: '',
    imageUrl: '',
    attrs: {},
    subtypes: [],
    section: 'main',
  };
  const index = buildIndex([legend, ...cards]);
  const commander = mtg.rulesets?.find((r) => r.id === 'commander');
  const constructed = mtg.rulesets?.find((r) => r.id === 'constructed');

  it('offers constructed and Commander, constructed first', () => {
    expect(mtg.rulesets?.map((r) => r.id)).toEqual(['constructed', 'commander']);
    expect(constructed?.copyLimit).toBe(4);
    expect(commander?.copyLimit).toBe(1);
    expect(commander?.sections.map((s) => s.id)).toEqual(['commander', 'main']);
  });
  it('knows which cards can lead a deck', () => {
    expect(canBeCommander(legend)).toBe(true);
    expect(canBeCommander(cards[0])).toBe(false);
    expect(canBeCommander({ ...cards[0], text: 'Atraxa can be your commander.' })).toBe(true);
  });
  it('needs 100 cards with a commander that may lead', () => {
    const bad = validateCommander(
      { commander: { 'Lightning Bolt': 1 }, main: { Mountain: 98 } },
      index,
    );
    expect(bad).toEqual([
      'A Commander deck has exactly 100 cards (found 99)',
      'A commander must be a legendary creature or say it can be your commander',
    ]);
    expect(validateCommander({ commander: { Atraxa: 1 }, main: { Mountain: 99 } }, index)).toEqual(
      [],
    );
  });
  it('recognises a Commander list and files its commander separately', () => {
    const text = 'Commander\n1 Atraxa\n\nDeck\n1 Lightning Bolt\n';
    expect(commander?.detect?.(text)).toBe(true);
    expect(constructed?.detect).toBeUndefined();
    expect(parseImport(mtg, index, text).sections).toEqual({
      commander: { Atraxa: 1 },
      main: { 'Lightning Bolt': 1 },
    });
  });
  it('takes a sideboard commander (MTGO) as the commander', () => {
    const adapted = commander?.adapt?.({ main: { Mountain: 99 }, sideboard: { Atraxa: 1 } });
    expect(adapted).toEqual({ main: { Mountain: 99 }, commander: { Atraxa: 1 } });
  });
  it('exports the commander section', () => {
    const text = mtg.formats[0].export({ commander: { Atraxa: 1 }, main: { Mountain: 2 } }, index);
    expect(text.startsWith('Commander\n1 Atraxa')).toBe(true);
  });
});
