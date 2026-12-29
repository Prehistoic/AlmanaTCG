import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../storage/kv', () => ({
  getKV: () => ({ get: async () => undefined, set: async () => {}, remove: async () => {} }),
}));

import { emptyState } from './model';
import { useStore } from './store';

const state = () => useStore.getState().data;

beforeEach(() => {
  useStore.setState({ data: emptyState(), dataError: undefined });
});

describe('addCopy', () => {
  it('makes the rarity of the first copy the target of the card', () => {
    useStore.getState().addCopy('swu', 'a', 'R');
    expect(state().owned.swu?.a).toEqual({ R: 1 });
    expect(state().targets.swu?.a).toBe('R');
  });

  it('keeps the target when more copies or other rarities are added', () => {
    const { addCopy } = useStore.getState();
    addCopy('swu', 'a', 'R');
    addCopy('swu', 'a', 'R');
    addCopy('swu', 'a', 'C');
    expect(state().owned.swu?.a).toEqual({ R: 2, C: 1 });
    expect(state().targets.swu?.a).toBe('R');
  });

  it('keeps a target the card already has', () => {
    const { setTarget, addCopy } = useStore.getState();
    setTarget('swu', 'a', 'L');
    addCopy('swu', 'a', 'R');
    expect(state().targets.swu?.a).toBe('L');
  });

  it('sets no target for a game without rarities', () => {
    useStore.getState().addCopy('lorcana', 'a', '');
    expect(state().owned.lorcana?.a).toEqual({ '': 1 });
    expect(state().targets.lorcana).toBeUndefined();
  });
});

describe('setCollectionPageSize', () => {
  it('stores an offered size and ignores any other', () => {
    useStore.getState().setCollectionPageSize(100);
    expect(state().settings.collectionPageSize).toBe(100);
    useStore.getState().setCollectionPageSize(13);
    expect(state().settings.collectionPageSize).toBe(50);
  });
});
