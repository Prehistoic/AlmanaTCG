import { describe, expect, it } from 'vitest';
import { buildIndex, type Card, type GameModule } from '../games/types';
import {
  addOwned,
  applyTargets,
  collectionExportRows,
  collectionTemplateCsv,
  collectionToCsv,
  exportCategories,
  MAX_CSV_BYTES,
  parseCollectionCsv,
  parseCsv,
} from './collectionCsv';

const card = (name: string): Card => ({
  id: name,
  name,
  category: 'Monster',
  typeLine: '',
  text: '',
  imageUrl: '',
  attrs: {},
  subtypes: [],
  section: 'main',
});
const cards = [card('Dark Magician'), card('Pot of Greed'), card('Cat, The "Great"')];
const index = buildIndex(cards);
const game = {
  rarities: [
    { code: 'C', name: 'Common', color: '' },
    { code: 'SR', name: 'Super Rare', color: '' },
  ],
  legacyRarities: { SP: 'C' },
} as unknown as GameModule;

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, commas, CRLF, BOM and blank lines', () => {
    const rows = parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n\r\nlast,');
    expect(rows).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['last', ''],
    ]);
  });
  it('detects a semicolon delimiter from the header', () => {
    expect(parseCsv('Card;Rarity\nA;SR')).toEqual([
      ['Card', 'Rarity'],
      ['A', 'SR'],
    ]);
  });
});

describe('parseCollectionCsv', () => {
  it('imports well-formed rows, matching names case-insensitively and rarity by code or name', () => {
    const r = parseCollectionCsv(
      'Card,Rarity,Quantity\ndark magician,SR,2\nPot of Greed,Super Rare,1\n"Cat, The ""Great""",C,3',
      game,
      index,
    );
    expect(r.errors).toEqual([]);
    expect(r.entries).toEqual([
      { cardId: 'Dark Magician', rarity: 'SR', qty: 2 },
      { cardId: 'Pot of Greed', rarity: 'SR', qty: 1 },
      { cardId: 'Cat, The "Great"', rarity: 'C', qty: 3 },
    ]);
  });

  it('defaults a missing rarity to the lowest one and a missing quantity to 1', () => {
    const r = parseCollectionCsv(
      'Card,Rarity,Quantity\nDark Magician,,\nPot of Greed,,4',
      game,
      index,
    );
    expect(r.entries).toEqual([
      { cardId: 'Dark Magician', rarity: 'C', qty: 1 },
      { cardId: 'Pot of Greed', rarity: 'C', qty: 4 },
    ]);
  });

  it('works when the rarity and quantity columns are absent', () => {
    const r = parseCollectionCsv('Card\nDark Magician', game, index);
    expect(r.entries).toEqual([{ cardId: 'Dark Magician', rarity: 'C', qty: 1 }]);
  });

  it('maps legacy rarity codes', () => {
    const r = parseCollectionCsv('Card,Rarity\nDark Magician,SP', game, index);
    expect(r.entries[0]?.rarity).toBe('C');
  });

  it('reports unrecognised cards, keeps importing the others', () => {
    const r = parseCollectionCsv('Card,Rarity,Quantity\nNope,C,1\nDark Magician,C,1', game, index);
    expect(r.entries).toHaveLength(1);
    expect(r.errors).toEqual([{ row: 1, card: 'Nope', reason: 'Card not recognised' }]);
  });

  it('fails rows with a missing name, unknown rarity or invalid quantity', () => {
    const r = parseCollectionCsv(
      'Card,Rarity,Quantity\n,C,1\nDark Magician,XX,1\nDark Magician,C,0\nDark Magician,C,1.5\nDark Magician,C,abc\nDark Magician,C,100000',
      game,
      index,
    );
    expect(r.entries).toEqual([]);
    expect(r.errors.map((e) => e.row)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.errors[0]?.reason).toMatch(/name/i);
    expect(r.errors[1]?.reason).toMatch(/rarity/i);
    expect(r.errors[2]?.reason).toMatch(/quantity/i);
  });

  it('rejects a file without a Card column, an empty file and an oversized file', () => {
    expect(() => parseCollectionCsv('Name2,Rarity\nA,C', game, index)).toThrow(/Card/);
    expect(() => parseCollectionCsv('', game, index)).toThrow(/empty/i);
    expect(() => parseCollectionCsv('Card\n' + 'x'.repeat(MAX_CSV_BYTES), game, index)).toThrow(
      /too large/i,
    );
  });
});

describe('the Target column', () => {
  it('reads the target rarity by code or name; an empty cell gives none', () => {
    const r = parseCollectionCsv(
      'Card,Rarity,Quantity,Target\nDark Magician,C,1,SR\nPot of Greed,C,1,Super Rare\n"Cat, The ""Great""",C,1,',
      game,
      index,
    );
    expect(r.entries.map((e) => e.target)).toEqual(['SR', 'SR', undefined]);
  });

  it('works without a Rarity or Quantity column', () => {
    const r = parseCollectionCsv('Card,Target\nDark Magician,SR', game, index);
    expect(r.entries).toEqual([{ cardId: 'Dark Magician', rarity: 'C', qty: 1, target: 'SR' }]);
  });

  it('reports an unknown target and skips the row', () => {
    const r = parseCollectionCsv('Card,Target\nDark Magician,XX', game, index);
    expect(r.entries).toEqual([]);
    expect(r.errors[0]?.reason).toMatch(/target/i);
  });

  it('is ignored for a game without rarities', () => {
    const plain = { rarities: [] } as unknown as GameModule;
    const r = parseCollectionCsv('Card,Target\nDark Magician,SR', plain, index);
    expect(r.errors).toEqual([]);
    expect(r.entries[0]?.target).toBeUndefined();
  });
});

describe('applyTargets', () => {
  it('sets the given targets, keeps the others and lets the last row win', () => {
    const targets = { a: 'C', b: 'C' };
    const next = applyTargets(targets, [
      { cardId: 'a', rarity: 'C', qty: 1, target: 'R' },
      { cardId: 'a', rarity: 'C', qty: 1, target: 'SR' },
      { cardId: 'b', rarity: 'C', qty: 1 },
    ]);
    expect(next).toEqual({ a: 'SR', b: 'C' });
    expect(targets).toEqual({ a: 'C', b: 'C' });
  });
});

describe('collectionTemplateCsv', () => {
  it('has the header and an example row that parses back', () => {
    const csv = collectionTemplateCsv(game, cards);
    expect(csv.split('\n')[0]).toBe('Card,Rarity,Quantity,Target');
    const r = parseCollectionCsv(csv, game, index);
    expect(r.errors).toEqual([]);
    expect(r.entries).toHaveLength(1);
  });
});

describe('addOwned', () => {
  it('adds to existing quantities instead of overwriting, summing duplicates', () => {
    const owned = { 'Dark Magician': { C: 2 } };
    const next = addOwned(owned, [
      { cardId: 'Dark Magician', rarity: 'C', qty: 3 },
      { cardId: 'Dark Magician', rarity: 'SR', qty: 1 },
      { cardId: 'Pot of Greed', rarity: 'C', qty: 1 },
      { cardId: 'Pot of Greed', rarity: 'C', qty: 1 },
    ]);
    expect(next).toEqual({
      'Dark Magician': { C: 5, SR: 1 },
      'Pot of Greed': { C: 2 },
    });
    expect(owned).toEqual({ 'Dark Magician': { C: 2 } });
  });
});

describe('collectionTemplateCsv example', () => {
  it('skips cards whose name does not start with a letter or digit', () => {
    const csv = collectionTemplateCsv(game, [card('???'), card('Dark Magician')]);
    expect(csv.split('\n')[1]).toBe('Dark Magician,C,1,');
  });
});

describe('a game without rarities', () => {
  const plain = { rarities: [] } as unknown as GameModule;

  it('counts copies per card, ignoring any Rarity column', () => {
    const r = parseCollectionCsv(
      'Card,Rarity,Quantity\nDark Magician,SR,2\nPot of Greed,,1',
      plain,
      index,
    );
    expect(r.errors).toEqual([]);
    expect(r.entries).toEqual([
      { cardId: 'Dark Magician', rarity: '', qty: 2 },
      { cardId: 'Pot of Greed', rarity: '', qty: 1 },
    ]);
  });

  it('has a template without the Rarity column that parses back', () => {
    const csv = collectionTemplateCsv(plain, cards);
    expect(csv.split('\n')[0]).toBe('Card,Quantity');
    const r = parseCollectionCsv(csv, plain, index);
    expect(r.errors).toEqual([]);
    expect(r.entries).toHaveLength(1);
  });
});

describe('exporting the collection', () => {
  const withCategory = (name: string, category: string): Card => ({ ...card(name), category });
  const all = [
    withCategory('Dark Magician', 'Monster'),
    withCategory('Pot of Greed', 'Spell'),
    withCategory('Cat, The "Great"', 'Monster'),
    withCategory('Mirror Force', 'Trap'),
  ];
  const idx = buildIndex(all);
  const owned = {
    'Dark Magician': { C: 2, SR: 1 },
    'Pot of Greed': { SR: 3 },
    'Cat, The "Great"': { C: 1 },
    'Mirror Force': { C: 1 },
    Unknown: { C: 1 },
    Zero: { C: 0 },
  };
  const targets = { 'Dark Magician': 'SR', 'Pot of Greed': 'SR' };
  const everything = {
    categories: new Set(['Monster', 'Spell', 'Trap']),
    rarities: new Set(['C', 'SR']),
  };

  it('lists the categories of the owned cards, in the game order then alphabetically', () => {
    const ordered = { ...game, categoryOrder: ['Spell'] } as GameModule;
    expect(exportCategories(ordered, idx, owned)).toEqual(['Spell', 'Monster', 'Trap']);
    expect(exportCategories(game, idx, { 'Pot of Greed': { C: 1 } })).toEqual(['Spell']);
  });

  it('exports one row per card and rarity, sorted by name, with the target', () => {
    const rows = collectionExportRows(game, idx, owned, targets, everything);
    expect(rows).toEqual([
      { name: 'Cat, The "Great"', rarity: 'C', qty: 1 },
      { name: 'Dark Magician', rarity: 'C', qty: 2, target: 'SR' },
      { name: 'Dark Magician', rarity: 'SR', qty: 1, target: 'SR' },
      { name: 'Mirror Force', rarity: 'C', qty: 1 },
      { name: 'Pot of Greed', rarity: 'SR', qty: 3, target: 'SR' },
    ]);
  });

  it('keeps only the checked categories', () => {
    const rows = collectionExportRows(game, idx, owned, targets, {
      ...everything,
      categories: new Set(['Spell', 'Trap']),
    });
    expect(rows.map((r) => r.name)).toEqual(['Mirror Force', 'Pot of Greed']);
  });

  it('keeps only the checked rarities', () => {
    const rows = collectionExportRows(game, idx, owned, targets, {
      ...everything,
      rarities: new Set(['SR']),
    });
    expect(rows.map((r) => `${r.name}/${r.rarity}`)).toEqual([
      'Dark Magician/SR',
      'Pot of Greed/SR',
    ]);
  });

  it('exports nothing when no category or no rarity is checked', () => {
    expect(
      collectionExportRows(game, idx, owned, targets, { ...everything, categories: new Set() }),
    ).toEqual([]);
    expect(
      collectionExportRows(game, idx, owned, targets, { ...everything, rarities: new Set() }),
    ).toEqual([]);
  });

  it('writes the same columns as the import, quoting names', () => {
    const rows = collectionExportRows(game, idx, owned, targets, everything);
    expect(collectionToCsv(game, rows).split('\n').slice(0, 3)).toEqual([
      'Card,Rarity,Quantity,Target',
      '"Cat, The ""Great""",C,1,',
      'Dark Magician,C,2,SR',
    ]);
  });

  it('can be imported again, giving the same collection and targets', () => {
    const rows = collectionExportRows(game, idx, owned, targets, everything);
    const parsed = parseCollectionCsv(collectionToCsv(game, rows), game, idx);
    expect(parsed.errors).toEqual([]);
    expect(addOwned({}, parsed.entries)).toEqual({
      'Dark Magician': { C: 2, SR: 1 },
      'Pot of Greed': { SR: 3 },
      'Cat, The "Great"': { C: 1 },
      'Mirror Force': { C: 1 },
    });
    expect(applyTargets({}, parsed.entries)).toEqual(targets);
  });

  describe('in a game without rarities', () => {
    const plain = { rarities: [] } as unknown as GameModule;
    const plainOwned = { 'Dark Magician': { '': 2 }, 'Pot of Greed': { '': 1 } };

    it('ignores rarities, has no Rarity or Target column and round-trips', () => {
      const rows = collectionExportRows(plain, idx, plainOwned, targets, {
        categories: new Set(['Monster', 'Spell']),
        rarities: new Set(),
      });
      const csv = collectionToCsv(plain, rows);
      expect(csv).toBe('Card,Quantity\nDark Magician,2\nPot of Greed,1\n');
      const parsed = parseCollectionCsv(csv, plain, idx);
      expect(addOwned({}, parsed.entries)).toEqual(plainOwned);
    });
  });
});
