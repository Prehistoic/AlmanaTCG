import { describe, expect, it } from 'vitest';
import {
  adjacentDeck,
  deckOrder,
  defaultScenario,
  forGame,
  groupDecks,
  moveGroup,
  shiftGroup,
  toBuildMode,
  type Deck,
  type Group,
} from './model';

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

describe('moveGroup', () => {
  const ids = (gs: Group[]) => gs.map((g) => g.id);
  const abc = [group('a'), group('b'), group('c')];

  it('moves a group before a group that comes earlier', () => {
    expect(ids(moveGroup(abc, 'c', 'a'))).toEqual(['c', 'a', 'b']);
  });
  it('moves a group after a group that comes later', () => {
    expect(ids(moveGroup(abc, 'a', 'c'))).toEqual(['b', 'c', 'a']);
    expect(ids(moveGroup(abc, 'a', 'b'))).toEqual(['b', 'a', 'c']);
  });
  it('leaves the order alone for unknown ids, itself or another game', () => {
    const other: Group = { id: 'x', game: 'other', name: 'x' };
    expect(ids(moveGroup([...abc, other], 'a', 'x'))).toEqual(['a', 'b', 'c', 'x']);
    expect(ids(moveGroup(abc, 'a', 'a'))).toEqual(['a', 'b', 'c']);
    expect(ids(moveGroup(abc, 'a', 'zzz'))).toEqual(['a', 'b', 'c']);
  });
  it('does not mutate its input', () => {
    moveGroup(abc, 'c', 'a');
    expect(ids(abc)).toEqual(['a', 'b', 'c']);
  });
});

describe('shiftGroup', () => {
  const ids = (gs: Group[]) => gs.map((g) => g.id);
  it('moves a group one place among the groups of its game', () => {
    const other: Group = { id: 'x', game: 'other', name: 'x' };
    const list = [group('a'), other, group('b'), group('c')];
    expect(ids(shiftGroup(list, 'c', -1))).toEqual(['a', 'x', 'c', 'b']);
    expect(ids(shiftGroup(list, 'a', 1))).toEqual(['x', 'b', 'a', 'c']);
  });
  it('stops at the ends of the list', () => {
    const list = [group('a'), group('b')];
    expect(ids(shiftGroup(list, 'a', -1))).toEqual(['a', 'b']);
    expect(ids(shiftGroup(list, 'b', 1))).toEqual(['a', 'b']);
  });
});

describe('toBuildMode', () => {
  it('passes the per-group counts, dropping invalid ones', () => {
    const scenario = {
      ...defaultScenario(),
      mode: 'perGroup' as const,
      n: 2,
      groupCounts: { a: 3, b: 0, c: -1, d: 1.5 },
    };
    expect(toBuildMode(scenario)).toEqual({ kind: 'perGroup', n: 2, counts: { a: 3, b: 0 } });
  });
  it('keeps the other modes unchanged', () => {
    expect(toBuildMode({ ...defaultScenario(), mode: 'any', n: 3 })).toEqual({ kind: 'any', n: 3 });
    expect(toBuildMode(defaultScenario())).toEqual({ kind: 'all' });
  });
});

describe('deckOrder', () => {
  it('follows the deck list: group by group, ungrouped last', () => {
    const decks = [deck('a', null), deck('b', 'y'), deck('c', 'x'), deck('d', 'y')];
    expect(deckOrder([group('x'), group('y')], decks)).toEqual(['c', 'b', 'd', 'a']);
  });
  it('keeps the stored order when there are no groups', () => {
    expect(deckOrder([], [deck('a', null), deck('b', null)])).toEqual(['a', 'b']);
  });
});

describe('adjacentDeck', () => {
  const order = ['a', 'b', 'c'];
  it('finds the previous and next deck', () => {
    expect(adjacentDeck(order, 'b', -1)).toBe('a');
    expect(adjacentDeck(order, 'b', 1)).toBe('c');
  });
  it('is undefined at both ends and for an unknown deck', () => {
    expect(adjacentDeck(order, 'a', -1)).toBeUndefined();
    expect(adjacentDeck(order, 'c', 1)).toBeUndefined();
    expect(adjacentDeck(order, 'zzz', 1)).toBeUndefined();
  });
});
