import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../storage/kv', () => ({
  getKV: () => ({ get: async () => undefined, set: async () => {}, remove: async () => {} }),
}));

import { emptyState } from './model';
import { useStore } from './store';

const state = () => useStore.getState().data;

beforeEach(() => {
  useStore.setState({
    data: {
      ...emptyState(),
      owned: { swu: { a: { C: 2 }, b: { R: 1 } }, ptcg: { x: { C: 1 } } },
      targets: { swu: { a: 'C', b: 'R' }, ptcg: { x: 'C' } },
    },
    dataError: undefined,
  });
});

describe('clearCollection', () => {
  it('removes every owned entry and every target of the game', () => {
    useStore.getState().clearCollection('swu');
    expect(state().owned.swu).toEqual({});
    expect(state().targets.swu).toEqual({});
  });

  it('leaves the other games alone', () => {
    useStore.getState().clearCollection('swu');
    expect(state().owned.ptcg).toEqual({ x: { C: 1 } });
    expect(state().targets.ptcg).toEqual({ x: 'C' });
  });

  it('removes targets of cards that are not owned', () => {
    useStore.getState().setTarget('swu', 'gone', 'R');
    useStore.getState().clearCollection('swu');
    expect(state().targets.swu).toEqual({});
  });
});
