import { describe, expect, it } from 'vitest';
import type { DeckNeed } from './types';
import { computeBuyList, summarize, toCsv } from './buylist';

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
      missingCopies: 1,
      missingCards: 1,
      upgradeCopies: 4,
      upgradeCards: 1,
    });
    expect(toCsv(rows).split('\n')[0]).toContain('"Card"');
  });
});
