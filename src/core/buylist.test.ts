import { describe, expect, it } from 'vitest';
import type { DeckNeed } from './types';
import { buyListCsvName, computeBuyList, rowsOfTab, summarize, toCsv } from './buylist';

const order = ['C', 'SR', 'UR'];
const decks: (DeckNeed & { name: string })[] = [
  { id: '1', name: 'A', groupId: null, cards: { x: 3, y: 2 } },
  { id: '2', name: 'B', groupId: null, cards: { x: 3 } },
];

describe('computeBuyList', () => {
  const rows = computeBuyList({
    decks,
    mode: { kind: 'all' },
    owned: { x: { C: 4, UR: 1 }, y: { C: 2 } },
    targets: { x: 'SR' },
    rarityOrder: order,
    defaultTarget: 'C',
  });
  it('computes missing, below target and used-in', () => {
    const x = rows.find((r) => r.cardId === 'x')!;
    expect(x).toMatchObject({ need: 6, owned: 5, missing: 1, belowTarget: 4, target: 'SR' });
    expect(x.usedIn).toEqual(['A', 'B']);
    const y = rows.find((r) => r.cardId === 'y')!;
    expect(y).toMatchObject({ missing: 0, belowTarget: 0, target: 'C' });
  });
  it('summarizes and exports csv', () => {
    expect(summarize(rows)).toEqual({
      neededCopies: 8,
      missingCopies: 1,
      missingCards: 1,
      upgradeCopies: 4,
      upgradeCards: 1,
    });
    expect(toCsv(rows).split('\n')[0]).toContain('"Card"');
  });
});

describe('toCsv without rarities', () => {
  it('leaves out the target and below-target columns', () => {
    const rows = computeBuyList({
      decks,
      mode: { kind: 'all' },
      owned: { x: { '': 4 } },
      targets: {},
      rarityOrder: [''],
      defaultTarget: '',
    });
    const x = rows.find((r) => r.cardId === 'x')!;
    expect(x).toMatchObject({ need: 6, owned: 4, missing: 2, belowTarget: 0 });
    const lines = toCsv(rows, false).split('\n');
    expect(lines[0]).toBe('"Card","Need","Owned","Missing","Used in"');
    expect(lines[1]).toBe('"x","6","4","2","A; B"');
  });
});

describe('buy list tabs', () => {
  const rows = computeBuyList({
    decks: [{ id: '1', name: 'A', groupId: null, cards: { m: 2, u: 1, c: 1 } }],
    mode: { kind: 'all' },
    owned: { m: { UR: 1 }, u: { C: 1 }, c: { C: 1 } },
    targets: { m: 'UR', u: 'SR', c: 'C' },
    rarityOrder: order,
    defaultTarget: 'C',
  });
  const ids = (tab: Parameters<typeof rowsOfTab>[1]) => rowsOfTab(rows, tab).map((r) => r.cardId);

  it('keeps the rows of each tab', () => {
    expect(ids('missing')).toEqual(['m']);
    expect(ids('upgrade')).toEqual(['u']);
    expect(ids('complete')).toEqual(['c']);
  });
  it('puts the tab in the csv file name', () => {
    expect(buyListCsvName('missing')).toBe('buy-list-missing.csv');
    expect(buyListCsvName('upgrade')).toBe('buy-list-upgrade.csv');
    expect(buyListCsvName('complete')).toBe('buy-list-complete.csv');
  });
});
