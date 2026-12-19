import { describe, expect, it } from 'vitest';
import { forGame, groupDecks, type Deck, type Group } from './model';

const group = (id: string): Group => ({ id, game: 'g', name: id });
const deck = (id: string, groupId: string | null, game = 'g'): Deck => ({
  id,
  game,
  name: id,
  groupId,
  sections: {},
  updatedAt: 0,
});

describe('groupDecks', () => {
  it('returns nothing when there are no groups', () => {
    expect(groupDecks([], [deck('a', null)])).toEqual([]);
  });
  it('splits decks by group with an ungrouped bucket last', () => {
    const buckets = groupDecks([group('x'), group('y')], [deck('a', 'x'), deck('b', null)]);
    expect(buckets.map((b) => [b.group?.id ?? null, b.decks.map((d) => d.id)])).toEqual([
      ['x', ['a']],
      ['y', []],
      [null, ['b']],
    ]);
  });
});

describe('forGame', () => {
  it('keeps only the items of one game', () => {
    expect(forGame([deck('a', null), deck('b', null, 'other')], 'g').map((d) => d.id)).toEqual([
      'a',
    ]);
  });
});
